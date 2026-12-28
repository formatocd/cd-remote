use base64::{engine::general_purpose::STANDARD as B64, Engine};
use tauri::{AppHandle, Emitter, State};
use zeroize::Zeroizing;

use crate::crypto::{self, MasterKey};
use crate::db;
use crate::error::{AppError, AppResult};
use crate::models::{SecurityMode, SecurityStatus};
use crate::state::AppState;

pub(crate) const KEY_WRAPPED_DEK_PW: &str = "wrapped_dek_pw";
pub(crate) const KEY_RECOVERY_SALT: &str = "recovery_salt";
pub(crate) const KEY_WRAPPED_DEK_RECOVERY: &str = "wrapped_dek_recovery";

pub(crate) fn create_password_slot(dek: &MasterKey, password: &str) -> AppResult<(String, String)> {
    if password.len() < 4 {
        return Err(AppError::Validation(
            "Master password must be at least 4 characters long".into(),
        ));
    }
    let salt = crypto::generate_salt();
    let kek = crypto::derive_key(password, &salt)?;
    let wrapped = crypto::wrap_key(&kek, dek)?;
    Ok((B64.encode(salt), wrapped))
}

pub(crate) fn create_recovery_slot(dek: &MasterKey) -> AppResult<(String, String, String)> {
    let recovery_key = crypto::generate_recovery_key();
    let normalized = crypto::normalize_recovery_key(&recovery_key);
    let recovery_salt = crypto::generate_salt();
    let kek = crypto::derive_key(&normalized, &recovery_salt)?;
    let wrapped = crypto::wrap_key(&kek, dek)?;
    Ok((recovery_key, B64.encode(recovery_salt), wrapped))
}

fn resolve_dek_from_password(
    password: &str,
    salt_b64: &str,
    wrapped_dek_pw: Option<&str>,
    verification: &str,
) -> AppResult<MasterKey> {
    let salt = B64
        .decode(salt_b64)
        .map_err(|e| AppError::Crypto(format!("Invalid salt encoding: {e}")))?;
    let pw_key = crypto::derive_key(password, &salt)?;

    let dek = if let Some(wrapped) = wrapped_dek_pw {
        crypto::unwrap_key(&pw_key, wrapped)?
    } else {
        pw_key
    };

    if !crypto::verify_key(&dek, verification)? {
        return Err(AppError::InvalidPassword);
    }

    Ok(dek)
}

#[tauri::command]
pub fn get_security_status(state: State<'_, AppState>) -> AppResult<SecurityStatus> {
    if state.is_vault_missing() {
        return Ok(SecurityStatus {
            initialized: false,
            mode: None,
            unlocked: false,
            vault_missing: true,
            has_recovery_key: false,
            generated_recovery_key: None,
        });
    }

    let (mode, verification_token, vault_id, has_recovery_key) = {
        let conn = state.db_lock()?;
        let mode = db::get_security_mode(&conn)?;
        let vault_id = db::get_or_create_vault_id(&conn)?;
        let token = if mode == Some(SecurityMode::Transparent) && !state.is_unlocked() {
            db::get_config_value(&conn, "verification_hash")?
        } else {
            None
        };
        let has_recovery_key = db::get_config_value(&conn, KEY_WRAPPED_DEK_RECOVERY)?.is_some();
        (mode, token, vault_id, has_recovery_key)
    };

    match mode {
        None => Ok(SecurityStatus {
            initialized: false,
            mode: None,
            unlocked: false,
            vault_missing: false,
            has_recovery_key: false,
            generated_recovery_key: None,
        }),
        Some(SecurityMode::Transparent) => {
            if !state.is_unlocked() {
                let is_default = crate::commands::vault::is_same_path(
                    &state.active_vault_path(),
                    &crate::commands::vault::default_vault_path(&state.app_data_dir),
                );
                let token = verification_token.ok_or_else(|| {
                    AppError::Crypto("Missing verification token for transparent vault".into())
                })?;
                let key = crypto::load_transparent_key(&state.app_data_dir, &vault_id, is_default)?;
                if !crypto::verify_key(&key, &token)? {
                    return Err(AppError::Crypto(
                        "Transparent vault key verification failed".into(),
                    ));
                }
                state.set_master_key(Some(key))?;
            }
            Ok(SecurityStatus {
                initialized: true,
                mode: Some(SecurityMode::Transparent),
                unlocked: true,
                vault_missing: false,
                has_recovery_key: false,
                generated_recovery_key: None,
            })
        }
        Some(SecurityMode::MasterPassword) => Ok(SecurityStatus {
            initialized: true,
            mode: Some(SecurityMode::MasterPassword),
            unlocked: state.is_unlocked(),
            vault_missing: false,
            has_recovery_key,
            generated_recovery_key: None,
        }),
    }
}

#[tauri::command]
pub fn setup_security_mode(
    state: State<'_, AppState>,
    mode: SecurityMode,
    master_password: Option<String>,
) -> AppResult<SecurityStatus> {
    let vault_id = {
        let conn = state.db_lock()?;
        if db::get_security_mode(&conn)?.is_some() {
            return Err(AppError::Validation(
                "Security mode is already initialized. Use change_security_mode instead.".into(),
            ));
        }
        db::get_or_create_vault_id(&conn)?
    };

    // Derive/generate keys and perform disk I/O outside the SQLite lock
    let (dek, salt_b64, wrapped_pw, rec_slot, verification) = match mode {
        SecurityMode::MasterPassword => {
            let password = Zeroizing::new(master_password.unwrap_or_default());
            let dek = MasterKey::random();
            let (salt_b64, wrapped_pw) = create_password_slot(&dek, &password)?;
            let (recovery_key, rec_salt_b64, wrapped_rec) = create_recovery_slot(&dek)?;
            let verification = crypto::create_verification_token(&dek)?;
            (
                dek,
                Some(salt_b64),
                Some(wrapped_pw),
                Some((recovery_key, rec_salt_b64, wrapped_rec)),
                verification,
            )
        }
        SecurityMode::Transparent => {
            let dek = MasterKey::random();
            let verification = crypto::create_verification_token(&dek)?;
            crypto::save_transparent_key(&state.app_data_dir, &vault_id, &dek)?;
            (dek, None, None, None, verification)
        }
    };

    {
        let mut conn = state.db_lock()?;
        if db::get_security_mode(&conn)?.is_some() {
            return Err(AppError::Validation(
                "Security mode is already initialized. Use change_security_mode instead.".into(),
            ));
        }
        let tx = conn.transaction()?;
        db::set_config_value(&tx, "security_mode", mode.as_str())?;
        if let Some(ref salt) = salt_b64 {
            db::set_config_value(&tx, "salt", salt)?;
        } else {
            db::delete_config_value(&tx, "salt")?;
        }
        if let Some(ref wrapped) = wrapped_pw {
            db::set_config_value(&tx, KEY_WRAPPED_DEK_PW, wrapped)?;
        } else {
            db::delete_config_value(&tx, KEY_WRAPPED_DEK_PW)?;
        }
        if let Some((_, ref rec_salt, ref wrapped_rec)) = rec_slot {
            db::set_config_value(&tx, KEY_RECOVERY_SALT, rec_salt)?;
            db::set_config_value(&tx, KEY_WRAPPED_DEK_RECOVERY, wrapped_rec)?;
        } else {
            db::delete_config_value(&tx, KEY_RECOVERY_SALT)?;
            db::delete_config_value(&tx, KEY_WRAPPED_DEK_RECOVERY)?;
        }
        db::set_config_value(&tx, "verification_hash", &verification)?;
        tx.commit()?;
    }

    state.set_master_key(Some(dek))?;

    let generated_recovery_key = rec_slot.map(|(rk, _, _)| rk);
    let has_recovery_key = generated_recovery_key.is_some();

    Ok(SecurityStatus {
        initialized: true,
        mode: Some(mode),
        unlocked: true,
        vault_missing: false,
        has_recovery_key,
        generated_recovery_key,
    })
}

#[tauri::command]
pub fn unlock_vault(state: State<'_, AppState>, password: String) -> AppResult<SecurityStatus> {
    let password = Zeroizing::new(password);
    let (salt_b64, wrapped_pw, verification, has_recovery_key) = {
        let conn = state.db_lock()?;

        let mode = db::get_security_mode(&conn)?.ok_or(AppError::SecurityNotInitialized)?;
        if mode != SecurityMode::MasterPassword {
            return Err(AppError::Validation(
                "Vault does not use master password mode".into(),
            ));
        }

        let salt_b64 = db::get_config_value(&conn, "salt")?
            .ok_or_else(|| AppError::Crypto("Missing salt in configuration".into()))?;
        let wrapped_pw = db::get_config_value(&conn, KEY_WRAPPED_DEK_PW)?;
        let verification = db::get_config_value(&conn, "verification_hash")?
            .ok_or_else(|| AppError::Crypto("Missing verification token".into()))?;
        let has_recovery_key = db::get_config_value(&conn, KEY_WRAPPED_DEK_RECOVERY)?.is_some();
        (salt_b64, wrapped_pw, verification, has_recovery_key)
    };

    let dek = resolve_dek_from_password(
        &password,
        &salt_b64,
        wrapped_pw.as_deref(),
        &verification,
    )?;

    state.set_master_key(Some(dek))?;
    Ok(SecurityStatus {
        initialized: true,
        mode: Some(SecurityMode::MasterPassword),
        unlocked: true,
        vault_missing: false,
        has_recovery_key,
        generated_recovery_key: None,
    })
}

#[tauri::command]
pub fn lock_vault(app: AppHandle, state: State<'_, AppState>) -> AppResult<SecurityStatus> {
    let (mode, has_recovery_key) = {
        let conn = state.db_lock()?;
        let mode = db::get_security_mode(&conn)?;
        let has_recovery_key = db::get_config_value(&conn, KEY_WRAPPED_DEK_RECOVERY)?.is_some();
        (mode, has_recovery_key)
    };
    if mode == Some(SecurityMode::MasterPassword) {
        state.set_master_key(None)?;
        state
            .detached_tabs
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .clear();
    }
    let status = SecurityStatus {
        initialized: mode.is_some(),
        mode,
        unlocked: state.is_unlocked(),
        vault_missing: false,
        has_recovery_key: mode == Some(SecurityMode::MasterPassword) && has_recovery_key,
        generated_recovery_key: None,
    };
    let _ = app.emit("security-status-updated", &status);
    Ok(status)
}

#[tauri::command]
pub fn change_security_mode(
    state: State<'_, AppState>,
    target_mode: SecurityMode,
    current_password: Option<String>,
    new_password: Option<String>,
) -> AppResult<SecurityStatus> {
    let current_password = current_password.map(Zeroizing::new);
    let new_password = new_password.map(Zeroizing::new);
    let old_dek = state.get_master_key()?;

    // Read current security metadata under a short lock before running Argon2id
    let (current_mode, current_salt_b64, current_wrapped_pw, current_verification, existing_has_recovery) = {
        let conn = state.db_lock()?;
        let current_mode =
            db::get_security_mode(&conn)?.ok_or(AppError::SecurityNotInitialized)?;
        let existing_has_recovery =
            db::get_config_value(&conn, KEY_WRAPPED_DEK_RECOVERY)?.is_some();
        let (salt_b64, wrapped_pw, verification) = if current_mode == SecurityMode::MasterPassword {
            let s = db::get_config_value(&conn, "salt")?
                .ok_or_else(|| AppError::Crypto("Missing salt".into()))?;
            let w = db::get_config_value(&conn, KEY_WRAPPED_DEK_PW)?;
            let v = db::get_config_value(&conn, "verification_hash")?
                .ok_or_else(|| AppError::Crypto("Missing verification token".into()))?;
            (Some(s), w, Some(v))
        } else {
            (None, None, None)
        };
        (current_mode, salt_b64, wrapped_pw, verification, existing_has_recovery)
    };

    if current_mode == SecurityMode::MasterPassword {
        let pwd = current_password.as_deref().ok_or(AppError::InvalidPassword)?;
        let _ = resolve_dek_from_password(
            pwd,
            current_salt_b64.as_deref().unwrap_or_default(),
            current_wrapped_pw.as_deref(),
            current_verification.as_deref().unwrap_or_default(),
        )?;
    }

    // Fast path: MasterPassword -> MasterPassword keeps the existing DEK (and preserves any saved recovery key)
    if current_mode == SecurityMode::MasterPassword && target_mode == SecurityMode::MasterPassword {
        let pwd = new_password.as_deref().map(String::as_str).unwrap_or_default();
        let (new_salt_b64, new_wrapped_pw) = create_password_slot(&old_dek, pwd)?;
        let new_verification = crypto::create_verification_token(&old_dek)?;

        let mut conn = state.db_lock()?;
        let tx = conn.transaction()?;
        db::set_config_value(&tx, "salt", &new_salt_b64)?;
        db::set_config_value(&tx, KEY_WRAPPED_DEK_PW, &new_wrapped_pw)?;
        db::set_config_value(&tx, "verification_hash", &new_verification)?;
        tx.commit()?;

        return Ok(SecurityStatus {
            initialized: true,
            mode: Some(SecurityMode::MasterPassword),
            unlocked: true,
            vault_missing: false,
            has_recovery_key: existing_has_recovery,
            generated_recovery_key: None,
        });
    }

    // Mode switch (Transparent <-> MasterPassword): rotate DEK and re-encrypt all credentials
    let new_dek = MasterKey::random();
    let (new_salt_b64, new_wrapped_pw, new_rec_slot) = match target_mode {
        SecurityMode::MasterPassword => {
            let pwd = new_password.as_deref().map(String::as_str).unwrap_or_default();
            let (salt_b64, wrapped_pw) = create_password_slot(&new_dek, pwd)?;
            let rec_slot = create_recovery_slot(&new_dek)?;
            (Some(salt_b64), Some(wrapped_pw), Some(rec_slot))
        }
        SecurityMode::Transparent => (None, None, None),
    };
    let new_verification = crypto::create_verification_token(&new_dek)?;

    let vault_id = {
        let mut conn = state.db_lock()?;
        let vault_id = db::get_or_create_vault_id(&conn)?;
        let rows = db::list_credential_rows(&conn)?;

        let tx = conn.transaction()?;
        for mut row in rows {
            let plaintext = crypto::decrypt(&old_dek, &row.encrypted_secret, &row.nonce)?;
            let (new_ct, new_nonce) = crypto::encrypt(&new_dek, &plaintext)?;
            row.encrypted_secret = new_ct;
            row.nonce = new_nonce;
            db::update_credential_row(&tx, &row)?;
        }

        db::set_config_value(&tx, "security_mode", target_mode.as_str())?;
        db::set_config_value(&tx, "verification_hash", &new_verification)?;
        if let Some(ref salt_b64) = new_salt_b64 {
            db::set_config_value(&tx, "salt", salt_b64)?;
        } else {
            db::delete_config_value(&tx, "salt")?;
        }
        if let Some(ref wrapped_pw) = new_wrapped_pw {
            db::set_config_value(&tx, KEY_WRAPPED_DEK_PW, wrapped_pw)?;
        } else {
            db::delete_config_value(&tx, KEY_WRAPPED_DEK_PW)?;
        }
        if let Some((_, ref rec_salt, ref wrapped_rec)) = new_rec_slot {
            db::set_config_value(&tx, KEY_RECOVERY_SALT, rec_salt)?;
            db::set_config_value(&tx, KEY_WRAPPED_DEK_RECOVERY, wrapped_rec)?;
        } else {
            db::delete_config_value(&tx, KEY_RECOVERY_SALT)?;
            db::delete_config_value(&tx, KEY_WRAPPED_DEK_RECOVERY)?;
        }

        if target_mode == SecurityMode::Transparent {
            crypto::save_transparent_key(&state.app_data_dir, &vault_id, &new_dek)?;
        }
        tx.commit()?;
        vault_id
    };

    if target_mode == SecurityMode::MasterPassword {
        let is_default = crate::commands::vault::is_same_path(
            &state.active_vault_path(),
            &crate::commands::vault::default_vault_path(&state.app_data_dir),
        );
        let _ = crypto::remove_transparent_key(&state.app_data_dir, &vault_id, is_default);
    }

    state.set_master_key(Some(new_dek))?;

    let generated_recovery_key = new_rec_slot.map(|(rk, _, _)| rk);
    let has_recovery_key = generated_recovery_key.is_some();

    Ok(SecurityStatus {
        initialized: true,
        mode: Some(target_mode),
        unlocked: true,
        vault_missing: false,
        has_recovery_key,
        generated_recovery_key,
    })
}

#[tauri::command]
pub fn generate_recovery_key(
    state: State<'_, AppState>,
    current_password: String,
) -> AppResult<SecurityStatus> {
    let current_password = Zeroizing::new(current_password);
    let dek = state.get_master_key()?;

    let (salt_b64, wrapped_pw, verification) = {
        let conn = state.db_lock()?;
        let mode = db::get_security_mode(&conn)?.ok_or(AppError::SecurityNotInitialized)?;
        if mode != SecurityMode::MasterPassword {
            return Err(AppError::Validation(
                "Recovery keys are only available in Master Password mode".into(),
            ));
        }
        let salt_b64 = db::get_config_value(&conn, "salt")?
            .ok_or_else(|| AppError::Crypto("Missing salt".into()))?;
        let wrapped_pw = db::get_config_value(&conn, KEY_WRAPPED_DEK_PW)?;
        let verification = db::get_config_value(&conn, "verification_hash")?
            .ok_or_else(|| AppError::Crypto("Missing verification token".into()))?;
        (salt_b64, wrapped_pw, verification)
    };

    // Verify current password before generating/rotating the recovery key
    let _ = resolve_dek_from_password(
        &current_password,
        &salt_b64,
        wrapped_pw.as_deref(),
        &verification,
    )?;

    // If this is a legacy v1.6.0 vault without wrapped_dek_pw, upgrade it seamlessly
    let upgraded_pw_slot = if wrapped_pw.is_none() {
        Some(create_password_slot(&dek, &current_password)?)
    } else {
        None
    };

    let (recovery_key, rec_salt_b64, wrapped_rec) = create_recovery_slot(&dek)?;

    {
        let mut conn = state.db_lock()?;
        let tx = conn.transaction()?;
        if let Some((ref new_salt, ref new_wrapped_pw)) = upgraded_pw_slot {
            db::set_config_value(&tx, "salt", new_salt)?;
            db::set_config_value(&tx, KEY_WRAPPED_DEK_PW, new_wrapped_pw)?;
        }
        db::set_config_value(&tx, KEY_RECOVERY_SALT, &rec_salt_b64)?;
        db::set_config_value(&tx, KEY_WRAPPED_DEK_RECOVERY, &wrapped_rec)?;
        tx.commit()?;
    }

    Ok(SecurityStatus {
        initialized: true,
        mode: Some(SecurityMode::MasterPassword),
        unlocked: true,
        vault_missing: false,
        has_recovery_key: true,
        generated_recovery_key: Some(recovery_key),
    })
}

#[tauri::command]
pub fn recover_vault_with_key(
    state: State<'_, AppState>,
    recovery_key: String,
    new_password: String,
) -> AppResult<SecurityStatus> {
    let recovery_key = Zeroizing::new(recovery_key);
    let new_password = Zeroizing::new(new_password);
    if new_password.len() < 4 {
        return Err(AppError::Validation(
            "New master password must be at least 4 characters long".into(),
        ));
    }

    let (rec_salt_b64, wrapped_rec, verification) = {
        let conn = state.db_lock()?;
        let mode = db::get_security_mode(&conn)?.ok_or(AppError::SecurityNotInitialized)?;
        if mode != SecurityMode::MasterPassword {
            return Err(AppError::Validation(
                "Vault does not use master password mode".into(),
            ));
        }
        let rec_salt_b64 = db::get_config_value(&conn, KEY_RECOVERY_SALT)?.ok_or_else(|| {
            AppError::Validation("This vault does not have a recovery key configured".into())
        })?;
        let wrapped_rec =
            db::get_config_value(&conn, KEY_WRAPPED_DEK_RECOVERY)?.ok_or_else(|| {
                AppError::Validation("This vault does not have a recovery key configured".into())
            })?;
        let verification = db::get_config_value(&conn, "verification_hash")?
            .ok_or_else(|| AppError::Crypto("Missing verification token".into()))?;
        (rec_salt_b64, wrapped_rec, verification)
    };

    let normalized = crypto::normalize_recovery_key(&recovery_key);
    if normalized.is_empty() {
        return Err(AppError::InvalidPassword);
    }

    let rec_salt = B64
        .decode(&rec_salt_b64)
        .map_err(|e| AppError::Crypto(format!("Invalid recovery salt encoding: {e}")))?;
    let kek_rec = crypto::derive_key(&normalized, &rec_salt)?;
    let dek = crypto::unwrap_key(&kek_rec, &wrapped_rec)?;

    if !crypto::verify_key(&dek, &verification)? {
        return Err(AppError::InvalidPassword);
    }

    let (new_salt_b64, new_wrapped_pw) = create_password_slot(&dek, &new_password)?;

    {
        let mut conn = state.db_lock()?;
        let tx = conn.transaction()?;
        db::set_config_value(&tx, "salt", &new_salt_b64)?;
        db::set_config_value(&tx, KEY_WRAPPED_DEK_PW, &new_wrapped_pw)?;
        tx.commit()?;
    }

    state.set_master_key(Some(dek))?;

    Ok(SecurityStatus {
        initialized: true,
        mode: Some(SecurityMode::MasterPassword),
        unlocked: true,
        vault_missing: false,
        has_recovery_key: true,
        generated_recovery_key: None,
    })
}
