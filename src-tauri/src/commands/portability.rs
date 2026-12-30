use base64::{engine::general_purpose::STANDARD as B64, Engine};
use chrono::Utc;
use std::collections::{HashMap, HashSet};
use std::path::Path;
use tauri::State;
use uuid::Uuid;
use zeroize::Zeroizing;

use crate::crypto;
use crate::db;
use crate::error::{AppError, AppResult};
use crate::importers;
use crate::models::{
    AuthType, CredentialRow, CredentialSecretPayload, ExportBundle, ExportCredential,
    ExportFolder, ExportOptions, ExportSession, ExportSummary, ExternalImportCommitRequest,
    ExternalImportPreview, ExternalSessionCredentialChoice, Folder, ImportAction,
    ImportCommitRequest, ImportMode, ImportPreview, ImportPreviewCredential, ImportPreviewFolder,
    ImportPreviewSession, ImportResult, SecurityMode, SecurityStatus, Session,
};
use crate::state::AppState;

fn export_data_with_key(
    conn: &rusqlite::Connection,
    local_key: &crypto::MasterKey,
    options: &ExportOptions,
    export_key: Option<&crypto::MasterKey>,
    salt_b64: Option<String>,
    verification_token: Option<String>,
) -> AppResult<String> {
    let encrypted = options.include_secrets;

    let folders = db::list_folders(conn)?
        .into_iter()
        .map(|f| ExportFolder {
            id: f.id,
            parent_id: f.parent_id,
            name: f.name,
            sort_order: f.sort_order,
            icon_color: f.icon_color,
        })
        .collect();

    let mut credentials = Vec::new();
    for c in db::list_credential_rows(conn)? {
        let (encrypted_secret_b64, nonce_b64) = if let Some(ekey) = export_key {
            let plain = crypto::decrypt(local_key, &c.encrypted_secret, &c.nonce)?;
            let (ct, nonce) = crypto::encrypt(ekey, &plain)?;
            (Some(B64.encode(&ct)), Some(B64.encode(&nonce)))
        } else {
            (None, None)
        };

        credentials.push(ExportCredential {
            id: c.id,
            name: c.name,
            username: if options.include_usernames {
                c.username
            } else {
                String::new()
            },
            auth_type: c.auth_type,
            has_passphrase: if encrypted { c.has_passphrase } else { false },
            reusable: c.reusable,
            encrypted_secret_b64,
            nonce_b64,
        });
    }

    let sessions = db::list_sessions(conn)?
        .into_iter()
        .map(|s| ExportSession {
            id: s.id,
            folder_id: s.folder_id,
            credential_id: s.credential_id,
            name: s.name,
            protocol: s.protocol,
            host: s.host,
            port: s.port,
            remote_initial_path: s.remote_initial_path,
            local_initial_path: s.local_initial_path,
            passive_mode: s.passive_mode,
            accept_invalid_certs: s.accept_invalid_certs,
            sort_order: s.sort_order,
            icon_color: s.icon_color,
            ssh_keepalive_interval_secs: s.ssh_keepalive_interval_secs,
        })
        .collect();

    let bundle = ExportBundle {
        version: 1,
        app: "cd-remote".to_string(),
        exported_at: Utc::now().to_rfc3339(),
        encrypted,
        salt_b64,
        verification_token,
        folders,
        credentials,
        sessions,
    };

    Ok(serde_json::to_string_pretty(&bundle)?)
}

#[tauri::command]
pub fn export_data(state: State<'_, AppState>, options: ExportOptions) -> AppResult<String> {
    let local_key = state.get_master_key()?;

    // Perform Argon2id key derivation outside the SQLite mutex
    let encrypted = options.include_secrets;
    let (export_key, salt_b64, verification_token) = if encrypted {
        let pwd = options.export_password.as_deref().unwrap_or_default();
        if pwd.len() < 4 {
            return Err(AppError::Validation(
                "Export encryption password must be at least 4 characters long".into(),
            ));
        }
        let salt = crypto::generate_salt();
        let key = crypto::derive_key(pwd, &salt)?;
        let token = crypto::create_verification_token(&key)?;
        (Some(key), Some(B64.encode(salt)), Some(token))
    } else {
        (None, None, None)
    };

    let conn = state.db_lock()?;
    export_data_with_key(
        &conn,
        &local_key,
        &options,
        export_key.as_ref(),
        salt_b64,
        verification_token,
    )
}

fn derive_import_key(
    bundle: &ExportBundle,
    import_password: Option<&str>,
) -> AppResult<Option<crypto::MasterKey>> {
    if !bundle.encrypted {
        return Ok(None);
    }
    let password = import_password
        .filter(|s| !s.is_empty())
        .ok_or_else(|| AppError::Validation("IMPORT_PASSWORD_REQUIRED".into()))?;
    let salt_b64 = bundle
        .salt_b64
        .as_deref()
        .ok_or_else(|| AppError::Validation("Encrypted export is missing salt".into()))?;
    let verification = bundle
        .verification_token
        .as_deref()
        .ok_or_else(|| AppError::Validation("Encrypted export is missing verification token".into()))?;

    let salt = B64
        .decode(salt_b64)
        .map_err(|e| AppError::Crypto(format!("Invalid export salt: {e}")))?;
    let key = crypto::derive_key(password, &salt)?;
    if !crypto::verify_key(&key, verification)? {
        return Err(AppError::InvalidPassword);
    }
    Ok(Some(key))
}

fn preview_import_in_db(
    conn: &rusqlite::Connection,
    raw_json: &str,
    import_password: Option<&str>,
) -> AppResult<ImportPreview> {
    if raw_json.len() as u64 > MAX_BACKUP_FILE_BYTES {
        return Err(AppError::Validation(
            "Import payload exceeds maximum allowed size (50 MiB)".into(),
        ));
    }
    let bundle: ExportBundle = serde_json::from_str(raw_json)?;
    if bundle.app != "cd-remote" && bundle.app != "cd-connector" {
        return Err(AppError::Validation(
            "Unsupported backup format: unexpected app identifier".into(),
        ));
    }
    let _ = derive_import_key(&bundle, import_password)?;

    let existing_folders = db::list_folders(conn)?;
    let existing_creds = db::list_credential_rows(conn)?;
    let existing_sessions = db::list_sessions(conn)?;

    let folders = bundle
        .folders
        .into_iter()
        .map(|f| {
            let conflict_id = existing_folders
                .iter()
                .find(|ef| ef.id == f.id || ef.name.eq_ignore_ascii_case(&f.name))
                .map(|ef| ef.id.clone());
            let action = if conflict_id.is_some() {
                ImportAction::Overwrite
            } else {
                ImportAction::Import
            };
            ImportPreviewFolder {
                id: f.id,
                parent_id: f.parent_id,
                name: f.name,
                sort_order: f.sort_order,
                icon_color: f.icon_color,
                conflict_id,
                action,
            }
        })
        .collect();

    let credentials = bundle
        .credentials
        .into_iter()
        .map(|c| {
            let conflict_id = existing_creds
                .iter()
                .find(|ec| ec.id == c.id || ec.name.eq_ignore_ascii_case(&c.name))
                .map(|ec| ec.id.clone());
            let action = if conflict_id.is_some() {
                ImportAction::Overwrite
            } else {
                ImportAction::Import
            };
            ImportPreviewCredential {
                id: c.id,
                name: c.name,
                username: c.username,
                auth_type: c.auth_type,
                has_secret: c.encrypted_secret_b64.is_some() && c.nonce_b64.is_some(),
                has_passphrase: c.has_passphrase,
                reusable: c.reusable,
                conflict_id,
                action,
            }
        })
        .collect();

    let sessions = bundle
        .sessions
        .into_iter()
        .map(|s| {
            let conflict_id = existing_sessions
                .iter()
                .find(|es| {
                    es.id == s.id
                        || (es.name.eq_ignore_ascii_case(&s.name)
                            && es.host.eq_ignore_ascii_case(&s.host))
                })
                .map(|es| es.id.clone());
            let action = if conflict_id.is_some() {
                ImportAction::Overwrite
            } else {
                ImportAction::Import
            };
            ImportPreviewSession {
                id: s.id,
                folder_id: s.folder_id,
                credential_id: s.credential_id,
                name: s.name,
                protocol: s.protocol,
                host: s.host,
                port: s.port,
                remote_initial_path: s.remote_initial_path,
                local_initial_path: s.local_initial_path,
                passive_mode: s.passive_mode,
                accept_invalid_certs: s.accept_invalid_certs,
                sort_order: s.sort_order,
                icon_color: s.icon_color,
                ssh_keepalive_interval_secs: s.ssh_keepalive_interval_secs,
                conflict_id,
                action,
            }
        })
        .collect();

    Ok(ImportPreview {
        encrypted: bundle.encrypted,
        folders,
        credentials,
        sessions,
    })
}

#[tauri::command]
pub fn preview_import(
    state: State<'_, AppState>,
    raw_json: String,
    import_password: Option<String>,
) -> AppResult<ImportPreview> {
    let _ = state.get_master_key()?;
    let conn = state.db_lock()?;
    preview_import_in_db(&conn, &raw_json, import_password.as_deref())
}

fn commit_import_in_db(
    conn: &mut rusqlite::Connection,
    local_key: &crypto::MasterKey,
    request: ImportCommitRequest,
) -> AppResult<ImportResult> {
    if request.raw_json.len() as u64 > MAX_BACKUP_FILE_BYTES {
        return Err(AppError::Validation(
            "Import payload exceeds maximum allowed size (50 MiB)".into(),
        ));
    }
    let bundle: ExportBundle = serde_json::from_str(&request.raw_json)?;
    if bundle.app != "cd-remote" && bundle.app != "cd-connector" {
        return Err(AppError::Validation(
            "Unsupported backup format: unexpected app identifier".into(),
        ));
    }
    let import_key = derive_import_key(&bundle, request.import_password.as_deref())?;

    // Map original credential ID -> decrypted secret payload (if available in encrypted export)
    let mut decrypted_secrets: HashMap<String, CredentialSecretPayload> = HashMap::new();
    if let Some(ref ikey) = import_key {
        for c in &bundle.credentials {
            if let (Some(ct_b64), Some(nonce_b64)) = (&c.encrypted_secret_b64, &c.nonce_b64) {
                let ct = B64
                    .decode(ct_b64)
                    .map_err(|e| AppError::Crypto(format!("Invalid secret encoding: {e}")))?;
                let nonce = B64
                    .decode(nonce_b64)
                    .map_err(|e| AppError::Crypto(format!("Invalid nonce encoding: {e}")))?;
                let plain = crypto::decrypt(ikey, &ct, &nonce)?;
                let payload: CredentialSecretPayload = serde_json::from_slice(&plain)?;
                decrypted_secrets.insert(c.id.clone(), payload);
            }
        }
    }

    let is_replace = request.mode == ImportMode::Replace;

    let mut existing_folder_ids: HashSet<String> = if is_replace {
        HashSet::new()
    } else {
        db::list_folders(conn)?
            .into_iter()
            .map(|f| f.id)
            .collect()
    };
    let mut existing_cred_ids: HashSet<String> = if is_replace {
        HashSet::new()
    } else {
        db::list_credential_rows(conn)?
            .into_iter()
            .map(|c| c.id)
            .collect()
    };
    let mut existing_session_ids: HashSet<String> = if is_replace {
        HashSet::new()
    } else {
        db::list_sessions(conn)?
            .into_iter()
            .map(|s| s.id)
            .collect()
    };

    let tx = conn.transaction()?;

    if is_replace {
        // Atomically wipe existing vault items while preserving app_config (security/settings) and known_hosts
        tx.execute("DELETE FROM sessions", [])?;
        tx.execute("DELETE FROM folders", [])?;
        tx.execute("DELETE FROM credentials", [])?;
        existing_folder_ids.clear();
        existing_cred_ids.clear();
        existing_session_ids.clear();
    }

    // 1. Folders (resolve ID mapping and insert parents before children)
    let mut folder_id_map: HashMap<String, String> = HashMap::new();
    let mut folders_to_apply: Vec<ImportPreviewFolder> = Vec::new();
    for f in request.folders {
        if is_replace {
            folder_id_map.insert(f.id.clone(), f.id.clone());
            folders_to_apply.push(f);
            continue;
        }
        match f.action {
            ImportAction::Skip => {
                if let Some(cid) = f.conflict_id {
                    folder_id_map.insert(f.id, cid);
                }
            }
            ImportAction::Overwrite => {
                let target_id = f.conflict_id.clone().unwrap_or_else(|| f.id.clone());
                folder_id_map.insert(f.id.clone(), target_id);
                folders_to_apply.push(f);
            }
            ImportAction::Import => {
                let target_id = if existing_folder_ids.contains(&f.id) {
                    Uuid::new_v4().to_string()
                } else {
                    f.id.clone()
                };
                folder_id_map.insert(f.id.clone(), target_id);
                folders_to_apply.push(f);
            }
        }
    }

    let mut inserted_folders: HashSet<String> = existing_folder_ids.clone();
    let mut remaining = folders_to_apply;
    let mut folders_imported = 0usize;
    let max_passes = remaining.len() + 1;
    for _ in 0..max_passes {
        if remaining.is_empty() {
            break;
        }
        let mut next_remaining = Vec::new();
        for f in remaining {
            let mapped_parent = f
                .parent_id
                .as_ref()
                .and_then(|pid| folder_id_map.get(pid).cloned());
            let parent_ready = mapped_parent
                .as_ref()
                .map(|pid| inserted_folders.contains(pid))
                .unwrap_or(true);
            if !parent_ready {
                next_remaining.push(f);
                continue;
            }
            let target_id = folder_id_map.get(&f.id).cloned().unwrap_or(f.id);
            let folder = Folder {
                id: target_id.clone(),
                parent_id: mapped_parent,
                name: f.name.trim().to_string(),
                sort_order: f.sort_order,
                icon_color: f.icon_color,
            };
            if existing_folder_ids.contains(&target_id) {
                db::update_folder(&tx, &folder)?;
            } else {
                db::insert_folder(&tx, &folder)?;
            }
            inserted_folders.insert(target_id);
            folders_imported += 1;
        }
        remaining = next_remaining;
    }

    // 2. Credentials
    let mut cred_id_map: HashMap<String, String> = HashMap::new();
    let mut credentials_imported = 0usize;
    let now = Utc::now().to_rfc3339();

    for c in request.credentials {
        if !is_replace && c.action == ImportAction::Skip {
            if let Some(cid) = c.conflict_id {
                cred_id_map.insert(c.id, cid);
            }
            continue;
        }

        let target_id = if is_replace {
            c.id.clone()
        } else if c.action == ImportAction::Overwrite {
            c.conflict_id.clone().unwrap_or_else(|| c.id.clone())
        } else if existing_cred_ids.contains(&c.id) {
            Uuid::new_v4().to_string()
        } else {
            c.id.clone()
        };
        cred_id_map.insert(c.id.clone(), target_id.clone());

        let payload = decrypted_secrets
            .get(&c.id)
            .cloned()
            .unwrap_or_default();
        let serialized = Zeroizing::new(serde_json::to_vec(&payload)?);
        let (ct, nonce) = crypto::encrypt(local_key, &serialized)?;

        let row = CredentialRow {
            id: target_id.clone(),
            name: c.name.trim().to_string(),
            username: c.username.trim().to_string(),
            auth_type: c.auth_type,
            encrypted_secret: ct,
            nonce,
            has_passphrase: payload.passphrase.is_some(),
            reusable: c.reusable,
            created_at: now.clone(),
            updated_at: now.clone(),
        };
        if existing_cred_ids.contains(&target_id) {
            db::update_credential_row(&tx, &row)?;
        } else {
            db::insert_credential(&tx, &row)?;
        }
        credentials_imported += 1;
    }

    // 3. Sessions
    let mut sessions_imported = 0usize;
    for s in request.sessions {
        if !is_replace && s.action == ImportAction::Skip {
            continue;
        }
        let target_id = if is_replace {
            s.id.clone()
        } else if s.action == ImportAction::Overwrite {
            s.conflict_id.clone().unwrap_or_else(|| s.id.clone())
        } else if existing_session_ids.contains(&s.id) {
            Uuid::new_v4().to_string()
        } else {
            s.id.clone()
        };

        let mapped_folder = s
            .folder_id
            .as_ref()
            .and_then(|fid| folder_id_map.get(fid).cloned())
            .filter(|fid| inserted_folders.contains(fid));
        let mapped_cred = s
            .credential_id
            .as_ref()
            .and_then(|cid| cred_id_map.get(cid).cloned());

        let session = Session {
            id: target_id.clone(),
            folder_id: mapped_folder,
            credential_id: mapped_cred,
            name: s.name.trim().to_string(),
            protocol: s.protocol,
            host: s.host.trim().to_string(),
            port: s.port,
            remote_initial_path: s.remote_initial_path,
            local_initial_path: s.local_initial_path,
            passive_mode: s.passive_mode,
            accept_invalid_certs: s.accept_invalid_certs,
            sort_order: s.sort_order,
            icon_color: s.icon_color,
            last_opened_at: None,
            ssh_keepalive_interval_secs: s.ssh_keepalive_interval_secs.map(|v| v.min(3600)),
        };

        if existing_session_ids.contains(&target_id) {
            db::update_session(&tx, &session)?;
        } else {
            db::insert_session(&tx, &session)?;
        }
        sessions_imported += 1;
    }

    tx.commit()?;

    Ok(ImportResult {
        folders_imported,
        credentials_imported,
        sessions_imported,
    })
}

#[tauri::command]
pub fn commit_import(
    state: State<'_, AppState>,
    request: ImportCommitRequest,
) -> AppResult<ImportResult> {
    let local_key = state.get_master_key()?;
    let mut conn = state.db_lock()?;
    commit_import_in_db(&mut conn, &local_key, request)
}

#[tauri::command]
pub fn inspect_export_bundle(raw_json: String) -> AppResult<ExportSummary> {
    if raw_json.len() as u64 > MAX_BACKUP_FILE_BYTES {
        return Err(AppError::Validation(
            "Import payload exceeds maximum allowed size (50 MiB)".into(),
        ));
    }
    let bundle: ExportBundle = serde_json::from_str(&raw_json)?;
    if bundle.app != "cd-remote" && bundle.app != "cd-connector" {
        return Err(AppError::Validation(
            "Invalid backup file: not a CD Remote export".into(),
        ));
    }
    Ok(ExportSummary {
        encrypted: bundle.encrypted,
        exported_at: bundle.exported_at,
        folders_count: bundle.folders.len(),
        credentials_count: bundle.credentials.len(),
        sessions_count: bundle.sessions.len(),
    })
}

#[tauri::command]
pub fn setup_from_json(
    state: State<'_, AppState>,
    raw_json: String,
    import_password: Option<String>,
    mode: SecurityMode,
    master_password: Option<String>,
) -> AppResult<SecurityStatus> {
    if state.is_vault_missing() {
        return Err(AppError::NotFound("Active vault file is missing".into()));
    }
    if raw_json.len() as u64 > MAX_BACKUP_FILE_BYTES {
        return Err(AppError::Validation(
            "Import payload exceeds maximum allowed size (50 MiB)".into(),
        ));
    }
    {
        let conn = state.db_lock()?;
        if db::get_security_mode(&conn)?.is_some() {
            return Err(AppError::Validation(
                "Security mode is already initialized".into(),
            ));
        }
    }

    let bundle: ExportBundle = serde_json::from_str(&raw_json)?;
    if bundle.app != "cd-remote" && bundle.app != "cd-connector" {
        return Err(AppError::Validation(
            "Invalid backup file: not a CD Remote export".into(),
        ));
    }

    // 1. Validate & decrypt incoming secrets BEFORE modifying local DB
    let import_key = derive_import_key(&bundle, import_password.as_deref())?;
    let mut decrypted_secrets: HashMap<String, CredentialSecretPayload> = HashMap::new();
    if let Some(ref ikey) = import_key {
        for c in &bundle.credentials {
            if let (Some(ct_b64), Some(nonce_b64)) = (&c.encrypted_secret_b64, &c.nonce_b64) {
                let ct = B64
                    .decode(ct_b64)
                    .map_err(|e| AppError::Crypto(format!("Invalid secret encoding: {e}")))?;
                let nonce = B64
                    .decode(nonce_b64)
                    .map_err(|e| AppError::Crypto(format!("Invalid nonce encoding: {e}")))?;
                let plain = crypto::decrypt(ikey, &ct, &nonce)?;
                let payload: CredentialSecretPayload = serde_json::from_slice(&plain)?;
                decrypted_secrets.insert(c.id.clone(), payload);
            }
        }
    }

    // 2. Derive/generate local vault key OUTSIDE the SQLite lock
    let local_key = crypto::MasterKey::random();
    let (salt_b64, wrapped_pw, rec_slot) = match mode {
        SecurityMode::MasterPassword => {
            let pwd = master_password.unwrap_or_default();
            let (salt_b64, wrapped_pw) =
                crate::commands::security::create_password_slot(&local_key, &pwd)?;
            let rec_slot = crate::commands::security::create_recovery_slot(&local_key)?;
            (Some(salt_b64), Some(wrapped_pw), Some(rec_slot))
        }
        SecurityMode::Transparent => (None, None, None),
    };
    let verification = crypto::create_verification_token(&local_key)?;

    // 3. Transactionally initialize security config and populate DB from JSON
    let mut conn = state.db_lock()?;
    if db::get_security_mode(&conn)?.is_some() {
        return Err(AppError::Validation(
            "Security mode is already initialized".into(),
        ));
    }
    let tx = conn.transaction()?;

    db::set_config_value(&tx, "security_mode", mode.as_str())?;
    db::set_config_value(&tx, "verification_hash", &verification)?;
    if let Some(ref s) = salt_b64 {
        db::set_config_value(&tx, "salt", s)?;
    } else {
        db::delete_config_value(&tx, "salt")?;
    }
    if let Some(ref w) = wrapped_pw {
        db::set_config_value(&tx, crate::commands::security::KEY_WRAPPED_DEK_PW, w)?;
    } else {
        db::delete_config_value(&tx, crate::commands::security::KEY_WRAPPED_DEK_PW)?;
    }
    if let Some((_, ref rec_salt, ref wrapped_rec)) = rec_slot {
        db::set_config_value(&tx, crate::commands::security::KEY_RECOVERY_SALT, rec_salt)?;
        db::set_config_value(
            &tx,
            crate::commands::security::KEY_WRAPPED_DEK_RECOVERY,
            wrapped_rec,
        )?;
    } else {
        db::delete_config_value(&tx, crate::commands::security::KEY_RECOVERY_SALT)?;
        db::delete_config_value(&tx, crate::commands::security::KEY_WRAPPED_DEK_RECOVERY)?;
    }

    // Insert folders topologically (parents before children)
    let mut inserted_folders: HashSet<String> = HashSet::new();
    let mut remaining_folders = bundle.folders;
    let max_passes = remaining_folders.len() + 1;
    for _ in 0..max_passes {
        if remaining_folders.is_empty() {
            break;
        }
        let mut next_remaining = Vec::new();
        for f in remaining_folders {
            let parent_ready = f
                .parent_id
                .as_ref()
                .map(|pid| inserted_folders.contains(pid))
                .unwrap_or(true);
            if !parent_ready {
                next_remaining.push(f);
                continue;
            }
            let folder = Folder {
                id: f.id.clone(),
                parent_id: f.parent_id,
                name: f.name.trim().to_string(),
                sort_order: f.sort_order,
                icon_color: f.icon_color,
            };
            db::insert_folder(&tx, &folder)?;
            inserted_folders.insert(f.id);
        }
        remaining_folders = next_remaining;
    }

    // Insert credentials re-encrypted with local_key
    let now = Utc::now().to_rfc3339();
    let mut inserted_creds: HashSet<String> = HashSet::new();
    for c in bundle.credentials {
        let payload = decrypted_secrets.get(&c.id).cloned().unwrap_or_default();
        let serialized = Zeroizing::new(serde_json::to_vec(&payload)?);
        let (ct, nonce) = crypto::encrypt(&local_key, &serialized)?;
        let row = CredentialRow {
            id: c.id.clone(),
            name: c.name.trim().to_string(),
            username: c.username.trim().to_string(),
            auth_type: c.auth_type,
            encrypted_secret: ct,
            nonce,
            has_passphrase: payload.passphrase.is_some(),
            reusable: c.reusable,
            created_at: now.clone(),
            updated_at: now.clone(),
        };
        db::insert_credential(&tx, &row)?;
        inserted_creds.insert(c.id);
    }

    // Insert sessions
    for s in bundle.sessions {
        let session = Session {
            id: s.id,
            folder_id: s.folder_id.filter(|fid| inserted_folders.contains(fid)),
            credential_id: s.credential_id.filter(|cid| inserted_creds.contains(cid)),
            name: s.name.trim().to_string(),
            protocol: s.protocol,
            host: s.host.trim().to_string(),
            port: s.port,
            remote_initial_path: s.remote_initial_path,
            local_initial_path: s.local_initial_path,
            passive_mode: s.passive_mode,
            accept_invalid_certs: s.accept_invalid_certs,
            sort_order: s.sort_order,
            icon_color: s.icon_color,
            last_opened_at: None,
            ssh_keepalive_interval_secs: s.ssh_keepalive_interval_secs.map(|v| v.min(3600)),
        };
        db::insert_session(&tx, &session)?;
    }

    let vault_id = db::get_or_create_vault_id(&tx)?;
    if mode == SecurityMode::Transparent {
        crypto::save_transparent_key(&state.app_data_dir, &vault_id, &local_key)?;
    }

    tx.commit()?;
    state.set_master_key(Some(local_key))?;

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

const MAX_BACKUP_FILE_BYTES: u64 = 50 * 1024 * 1024; // 50 MiB

fn assert_safe_backup_path(state: &AppState, target: &Path) -> AppResult<()> {
    if let Ok(meta) = std::fs::symlink_metadata(target) {
        if meta.file_type().is_symlink() {
            return Err(AppError::Validation(
                "Refusing to access symbolic link as backup file".into(),
            ));
        }
    }
    if state.is_protected_vault_path(target) {
        return Err(AppError::Validation(
            "Refusing to access application vault or data directory".into(),
        ));
    }
    Ok(())
}

#[tauri::command]
pub fn write_backup_file(
    state: State<'_, AppState>,
    path: String,
    content: String,
) -> AppResult<()> {
    let _ = state.get_master_key()?;
    let trimmed = path.trim();
    if trimmed.is_empty() {
        return Err(AppError::Validation("Backup file path cannot be empty".into()));
    }
    assert_safe_backup_path(&state, Path::new(trimmed))?;
    #[cfg(unix)]
    {
        use std::io::Write;
        use std::os::unix::fs::{OpenOptionsExt, PermissionsExt};
        let mut f = std::fs::OpenOptions::new()
            .create(true)
            .write(true)
            .truncate(true)
            .mode(0o600)
            .open(trimmed)?;
        f.write_all(content.as_bytes())?;
        let _ = std::fs::set_permissions(trimmed, std::fs::Permissions::from_mode(0o600));
    }
    #[cfg(not(unix))]
    {
        std::fs::write(trimmed, content)?;
    }
    Ok(())
}

#[tauri::command]
pub fn read_backup_file(state: State<'_, AppState>, path: String) -> AppResult<String> {
    let _ = state.get_master_key()?;
    let trimmed = path.trim();
    if trimmed.is_empty() {
        return Err(AppError::Validation("Backup file path cannot be empty".into()));
    }
    assert_safe_backup_path(&state, Path::new(trimmed))?;
    let meta = std::fs::metadata(trimmed)?;
    if meta.len() > MAX_BACKUP_FILE_BYTES {
        return Err(AppError::Validation(
            "Backup file exceeds maximum allowed size (50 MiB)".into(),
        ));
    }
    Ok(std::fs::read_to_string(trimmed)?)
}

#[tauri::command]
pub fn preview_external_import(
    state: State<'_, AppState>,
    filename: String,
    content: String,
) -> AppResult<ExternalImportPreview> {
    let _ = state.get_master_key()?;
    if content.len() as u64 > MAX_BACKUP_FILE_BYTES {
        return Err(AppError::Validation(
            "Import file exceeds maximum allowed size (50 MiB)".into(),
        ));
    }
    importers::parse_external_import(&filename, &content)
}

#[tauri::command]
pub fn commit_external_import(
    state: State<'_, AppState>,
    request: ExternalImportCommitRequest,
) -> AppResult<ImportResult> {
    let local_key = state.get_master_key()?;
    let root_name = request.root_folder_name.trim();
    if root_name.is_empty() {
        return Err(AppError::Validation(
            "Root import folder name cannot be empty".into(),
        ));
    }

    let mut conn = state.db_lock()?;

    let existing_folders = db::list_folders(&conn)?;
    let existing_cred_ids: HashSet<String> = db::list_credential_rows(&conn)?
        .into_iter()
        .map(|c| c.id)
        .collect();

    let tx = conn.transaction()?;
    let mut folders_imported = 0usize;
    let mut credentials_imported = 0usize;
    let mut sessions_imported = 0usize;

    // Track (parent_id, lowercase_name) -> folder_id for reuse/merging
    let mut folder_lookup: HashMap<(Option<String>, String), String> = existing_folders
        .iter()
        .map(|f| ((f.parent_id.clone(), f.name.trim().to_lowercase()), f.id.clone()))
        .collect();

    // 1. Ensure root import folder exists at root (parent_id = None)
    let root_key = (None, root_name.to_lowercase());
    let root_folder_id = if let Some(existing_id) = folder_lookup.get(&root_key) {
        existing_id.clone()
    } else {
        let id = Uuid::new_v4().to_string();
        let next_sort = existing_folders
            .iter()
            .filter(|f| f.parent_id.is_none())
            .map(|f| f.sort_order)
            .max()
            .unwrap_or(-1)
            + 1;
        let root_folder = Folder {
            id: id.clone(),
            parent_id: None,
            name: root_name.to_string(),
            sort_order: next_sort,
            icon_color: None,
        };
        db::insert_folder(&tx, &root_folder)?;
        folder_lookup.insert(root_key, id.clone());
        folders_imported += 1;
        id
    };

    // 2. Ensure subfolders exist topologically underneath root_folder_id
    let mut folder_id_map: HashMap<String, String> = HashMap::new();
    let mut remaining = request.folders;
    let max_passes = remaining.len() + 1;
    for _ in 0..max_passes {
        if remaining.is_empty() {
            break;
        }
        let mut next_remaining = Vec::new();
        for f in remaining {
            let mapped_parent = match &f.parent_id {
                None => Some(root_folder_id.clone()),
                Some(pid) => match folder_id_map.get(pid) {
                    Some(mapped) => Some(mapped.clone()),
                    None => {
                        next_remaining.push(f);
                        continue;
                    }
                },
            };

            let clean_name = f.name.trim();
            if clean_name.is_empty() {
                continue;
            }

            let key = (mapped_parent.clone(), clean_name.to_lowercase());
            if let Some(existing_id) = folder_lookup.get(&key) {
                folder_id_map.insert(f.id, existing_id.clone());
            } else {
                let new_id = Uuid::new_v4().to_string();
                let folder = Folder {
                    id: new_id.clone(),
                    parent_id: mapped_parent,
                    name: clean_name.to_string(),
                    sort_order: f.sort_order,
                    icon_color: None,
                };
                db::insert_folder(&tx, &folder)?;
                folder_lookup.insert(key, new_id.clone());
                folder_id_map.insert(f.id, new_id);
                folders_imported += 1;
            }
        }
        remaining = next_remaining;
    }

    // 3. Create any newly defined reusable credentials from the import dialog
    let now = Utc::now().to_rfc3339();
    let mut new_cred_id_map: HashMap<String, String> = HashMap::new();
    for nc in request.new_reusable_credentials {
        let cred_name = nc.name.trim();
        if cred_name.is_empty() {
            return Err(AppError::Validation(
                "Reusable credential name cannot be empty".into(),
            ));
        }
        let payload = CredentialSecretPayload {
            password: nc.password.filter(|s| !s.is_empty()),
            private_key: nc.private_key.filter(|s| !s.trim().is_empty()),
            passphrase: nc.passphrase.filter(|s| !s.is_empty()),
            tls_cert: None,
            tls_key: None,
        };
        let serialized = Zeroizing::new(serde_json::to_vec(&payload)?);
        let (ct, nonce) = crypto::encrypt(&local_key, &serialized)?;
        let new_id = Uuid::new_v4().to_string();
        let row = CredentialRow {
            id: new_id.clone(),
            name: cred_name.to_string(),
            username: nc.username.trim().to_string(),
            auth_type: nc.auth_type,
            encrypted_secret: ct,
            nonce,
            has_passphrase: payload.passphrase.is_some(),
            reusable: true,
            created_at: now.clone(),
            updated_at: now.clone(),
        };
        db::insert_credential(&tx, &row)?;
        new_cred_id_map.insert(nc.temp_id, new_id);
        credentials_imported += 1;
    }

    // 4. Insert sessions and per-session exclusive credentials
    for s in request.sessions {
        if s.action == ImportAction::Skip {
            continue;
        }
        let session_name = s.name.trim();
        let host = s.host.trim();
        if session_name.is_empty() || host.is_empty() {
            continue;
        }

        let resolved_cred_id = match s.credential {
            ExternalSessionCredentialChoice::None => None,
            ExternalSessionCredentialChoice::ExistingReusable { credential_id } => {
                if !credential_id.is_empty() && existing_cred_ids.contains(&credential_id) {
                    Some(credential_id)
                } else {
                    None
                }
            }
            ExternalSessionCredentialChoice::NewReusable { temp_credential_id } => {
                new_cred_id_map.get(&temp_credential_id).cloned()
            }
            ExternalSessionCredentialChoice::Exclusive {
                username,
                auth_type,
                password,
                private_key,
                passphrase,
            } => {
                let clean_user = username.trim().to_string();
                let clean_pass = password.filter(|p| !p.is_empty());
                let clean_key = private_key.filter(|k| !k.trim().is_empty());
                let clean_passphrase = passphrase.filter(|p| !p.is_empty());

                if clean_user.is_empty()
                    && clean_pass.is_none()
                    && clean_key.is_none()
                    && auth_type != AuthType::SshAgent
                {
                    None
                } else {
                    let payload = CredentialSecretPayload {
                        password: clean_pass,
                        private_key: clean_key,
                        passphrase: clean_passphrase,
                        tls_cert: None,
                        tls_key: None,
                    };
                    let serialized = Zeroizing::new(serde_json::to_vec(&payload)?);
                    let (ct, nonce) = crypto::encrypt(&local_key, &serialized)?;
                    let cred_id = Uuid::new_v4().to_string();
                    let row = CredentialRow {
                        id: cred_id.clone(),
                        name: session_name.to_string(),
                        username: clean_user,
                        auth_type,
                        encrypted_secret: ct,
                        nonce,
                        has_passphrase: payload.passphrase.is_some(),
                        reusable: false,
                        created_at: now.clone(),
                        updated_at: now.clone(),
                    };
                    db::insert_credential(&tx, &row)?;
                    credentials_imported += 1;
                    Some(cred_id)
                }
            }
        };

        let mapped_folder = s
            .folder_id
            .as_ref()
            .and_then(|fid| folder_id_map.get(fid).cloned())
            .unwrap_or_else(|| root_folder_id.clone());

        let session = Session {
            id: Uuid::new_v4().to_string(),
            folder_id: Some(mapped_folder),
            credential_id: resolved_cred_id,
            name: session_name.to_string(),
            protocol: s.protocol,
            host: host.to_string(),
            port: s.port,
            remote_initial_path: s.remote_initial_path,
            local_initial_path: s.local_initial_path,
            passive_mode: s.passive_mode,
            accept_invalid_certs: s.accept_invalid_certs,
            sort_order: s.sort_order,
            icon_color: None,
            last_opened_at: None,
            ssh_keepalive_interval_secs: None,
        };
        db::insert_session(&tx, &session)?;
        sessions_imported += 1;
    }

    tx.commit()?;

    Ok(ImportResult {
        folders_imported,
        credentials_imported,
        sessions_imported,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::Protocol;

    fn setup_test_db() -> rusqlite::Connection {
        let dir = std::env::temp_dir().join(format!("cd_remote_portability_{}", Uuid::new_v4()));
        let db_path = dir.join("test.db");
        let conn = db::init_db(&db_path).expect("init_db");
        let _ = std::fs::remove_dir_all(&dir);
        conn
    }

    fn insert_test_credential(
        conn: &rusqlite::Connection,
        key: &crypto::MasterKey,
        id: &str,
        name: &str,
        username: &str,
        password: &str,
    ) {
        let payload = CredentialSecretPayload {
            password: Some(password.to_string()),
            private_key: None,
            passphrase: None,
            tls_cert: None,
            tls_key: None,
        };
        let bytes = serde_json::to_vec(&payload).unwrap();
        let (ct, nonce) = crypto::encrypt(key, &bytes).unwrap();
        let now = Utc::now().to_rfc3339();
        db::insert_credential(
            conn,
            &CredentialRow {
                id: id.to_string(),
                name: name.to_string(),
                username: username.to_string(),
                auth_type: AuthType::Password,
                encrypted_secret: ct,
                nonce,
                has_passphrase: false,
                reusable: true,
                created_at: now.clone(),
                updated_at: now,
            },
        )
        .unwrap();
    }

    fn decrypt_cred_password(
        conn: &rusqlite::Connection,
        key: &crypto::MasterKey,
        cred_id: &str,
    ) -> Option<String> {
        let row = db::list_credential_rows(conn)
            .unwrap()
            .into_iter()
            .find(|c| c.id == cred_id)?;
        let plain = crypto::decrypt(key, &row.encrypted_secret, &row.nonce).unwrap();
        let payload: CredentialSecretPayload = serde_json::from_slice(&plain).unwrap();
        payload.password.clone()
    }

    fn make_encrypted_export(
        conn: &rusqlite::Connection,
        local_key: &crypto::MasterKey,
        export_pwd: &str,
    ) -> String {
        let salt = crypto::generate_salt();
        let export_key = crypto::derive_key(export_pwd, &salt).unwrap();
        let token = crypto::create_verification_token(&export_key).unwrap();
        let opts = ExportOptions {
            include_usernames: true,
            include_secrets: true,
            export_password: Some(export_pwd.to_string()),
        };
        export_data_with_key(
            conn,
            local_key,
            &opts,
            Some(&export_key),
            Some(B64.encode(salt)),
            Some(token),
        )
        .unwrap()
    }

    #[test]
    fn encrypted_backup_full_cycle_merge_resolves_conflicts_and_reencrypts() {
        let src_conn = setup_test_db();
        let src_key = crypto::MasterKey::random();
        db::insert_folder(
            &src_conn,
            &Folder {
                id: "f-prod".into(),
                parent_id: None,
                name: "Production".into(),
                sort_order: 0,
                icon_color: Some("#10b981".into()),
            },
        )
        .unwrap();
        db::insert_folder(
            &src_conn,
            &Folder {
                id: "f-web".into(),
                parent_id: Some("f-prod".into()),
                name: "Web".into(),
                sort_order: 1,
                icon_color: None,
            },
        )
        .unwrap();
        insert_test_credential(&src_conn, &src_key, "c-deploy", "Deploy", "deploy", "s3cr3t!");
        db::insert_session(
            &src_conn,
            &Session {
                id: "s-app1".into(),
                folder_id: Some("f-web".into()),
                credential_id: Some("c-deploy".into()),
                name: "App 1".into(),
                protocol: Protocol::Ssh,
                host: "10.0.1.10".into(),
                port: 22,
                remote_initial_path: "/srv/app".into(),
                local_initial_path: String::new(),
                passive_mode: true,
                accept_invalid_certs: false,
                sort_order: 0,
                icon_color: None,
                last_opened_at: None,
                ssh_keepalive_interval_secs: Some(20),
            },
        )
        .unwrap();

        let backup_json = make_encrypted_export(&src_conn, &src_key, "export-pass-99");

        let mut dst_conn = setup_test_db();
        let dst_key = crypto::MasterKey::random();
        db::insert_folder(
            &dst_conn,
            &Folder {
                id: "f-existing".into(),
                parent_id: None,
                name: "Existing Only".into(),
                sort_order: 0,
                icon_color: None,
            },
        )
        .unwrap();
        db::insert_folder(
            &dst_conn,
            &Folder {
                id: "f-prod".into(),
                parent_id: None,
                name: "Production".into(),
                sort_order: 1,
                icon_color: None,
            },
        )
        .unwrap();
        insert_test_credential(&dst_conn, &dst_key, "c-old", "Old Cred", "old", "old-pass");

        // Missing or wrong password must fail
        assert!(preview_import_in_db(&dst_conn, &backup_json, None).is_err());
        assert!(preview_import_in_db(&dst_conn, &backup_json, Some("wrong-pass")).is_err());

        // Correct password -> preview detects conflict on f-prod
        let preview = preview_import_in_db(&dst_conn, &backup_json, Some("export-pass-99")).unwrap();
        assert!(preview.encrypted);
        assert_eq!(preview.folders.len(), 2);
        assert_eq!(preview.credentials.len(), 1);
        assert_eq!(preview.sessions.len(), 1);
        let prod_preview = preview.folders.iter().find(|f| f.id == "f-prod").unwrap();
        assert_eq!(prod_preview.conflict_id.as_deref(), Some("f-prod"));
        assert_eq!(prod_preview.action, ImportAction::Overwrite);

        // Commit in Merge mode
        let res = commit_import_in_db(
            &mut dst_conn,
            &dst_key,
            ImportCommitRequest {
                raw_json: backup_json,
                import_password: Some("export-pass-99".into()),
                mode: ImportMode::Merge,
                folders: preview.folders,
                credentials: preview.credentials,
                sessions: preview.sessions,
            },
        )
        .unwrap();
        assert_eq!(res.folders_imported, 2);
        assert_eq!(res.credentials_imported, 1);
        assert_eq!(res.sessions_imported, 1);

        let folders = db::list_folders(&dst_conn).unwrap();
        assert_eq!(folders.len(), 3);
        assert!(folders.iter().any(|f| f.id == "f-existing"));
        assert!(folders.iter().any(|f| f.id == "f-web" && f.parent_id.as_deref() == Some("f-prod")));

        assert_eq!(
            decrypt_cred_password(&dst_conn, &dst_key, "c-deploy").as_deref(),
            Some("s3cr3t!")
        );
        assert_eq!(
            decrypt_cred_password(&dst_conn, &dst_key, "c-old").as_deref(),
            Some("old-pass")
        );

        let sess = db::get_session(&dst_conn, "s-app1").unwrap().unwrap();
        assert_eq!(sess.ssh_keepalive_interval_secs, Some(20));
    }

    #[test]
    fn encrypted_backup_replace_mode_wipes_old_data_atomically_and_reencrypts() {
        let src_conn = setup_test_db();
        let src_key = crypto::MasterKey::random();
        db::insert_folder(
            &src_conn,
            &Folder {
                id: "f-backup".into(),
                parent_id: None,
                name: "Backup Folder".into(),
                sort_order: 0,
                icon_color: None,
            },
        )
        .unwrap();
        insert_test_credential(&src_conn, &src_key, "c-backup", "Backup Cred", "root", "topsecret");
        db::insert_session(
            &src_conn,
            &Session {
                id: "s-backup".into(),
                folder_id: Some("f-backup".into()),
                credential_id: Some("c-backup".into()),
                name: "Backup SSH".into(),
                protocol: Protocol::Ssh,
                host: "10.0.2.20".into(),
                port: 22,
                remote_initial_path: String::new(),
                local_initial_path: String::new(),
                passive_mode: true,
                accept_invalid_certs: false,
                sort_order: 0,
                icon_color: None,
                last_opened_at: None,
                ssh_keepalive_interval_secs: None,
            },
        )
        .unwrap();

        let backup_json = make_encrypted_export(&src_conn, &src_key, "restore-pass");

        let mut dst_conn = setup_test_db();
        let dst_key = crypto::MasterKey::random();
        db::insert_folder(
            &dst_conn,
            &Folder {
                id: "f-stale".into(),
                parent_id: None,
                name: "Stale Folder".into(),
                sort_order: 0,
                icon_color: None,
            },
        )
        .unwrap();
        insert_test_credential(&dst_conn, &dst_key, "c-stale", "Stale Cred", "stale", "stale");
        db::insert_session(
            &dst_conn,
            &Session {
                id: "s-stale".into(),
                folder_id: Some("f-stale".into()),
                credential_id: Some("c-stale".into()),
                name: "Stale Session".into(),
                protocol: Protocol::Sftp,
                host: "192.168.1.99".into(),
                port: 22,
                remote_initial_path: String::new(),
                local_initial_path: String::new(),
                passive_mode: true,
                accept_invalid_certs: false,
                sort_order: 0,
                icon_color: None,
                last_opened_at: None,
                ssh_keepalive_interval_secs: None,
            },
        )
        .unwrap();

        let preview = preview_import_in_db(&dst_conn, &backup_json, Some("restore-pass")).unwrap();

        // Wrong password in Replace mode must NOT wipe existing vault
        assert!(commit_import_in_db(
            &mut dst_conn,
            &dst_key,
            ImportCommitRequest {
                raw_json: backup_json.clone(),
                import_password: Some("bad-pass".into()),
                mode: ImportMode::Replace,
                folders: preview.folders.clone(),
                credentials: preview.credentials.clone(),
                sessions: preview.sessions.clone(),
            },
        )
        .is_err());
        assert_eq!(db::list_sessions(&dst_conn).unwrap().len(), 1);
        assert_eq!(db::list_sessions(&dst_conn).unwrap()[0].id, "s-stale");

        // Correct password in Replace mode replaces everything atomically
        let res = commit_import_in_db(
            &mut dst_conn,
            &dst_key,
            ImportCommitRequest {
                raw_json: backup_json,
                import_password: Some("restore-pass".into()),
                mode: ImportMode::Replace,
                folders: preview.folders,
                credentials: preview.credentials,
                sessions: preview.sessions,
            },
        )
        .unwrap();
        assert_eq!(res.folders_imported, 1);
        assert_eq!(res.credentials_imported, 1);
        assert_eq!(res.sessions_imported, 1);

        let folders = db::list_folders(&dst_conn).unwrap();
        let creds = db::list_credential_rows(&dst_conn).unwrap();
        let sessions = db::list_sessions(&dst_conn).unwrap();
        assert_eq!(folders.len(), 1);
        assert_eq!(folders[0].id, "f-backup");
        assert_eq!(creds.len(), 1);
        assert_eq!(creds[0].id, "c-backup");
        assert_eq!(sessions.len(), 1);
        assert_eq!(sessions[0].id, "s-backup");
        assert_eq!(
            decrypt_cred_password(&dst_conn, &dst_key, "c-backup").as_deref(),
            Some("topsecret")
        );
    }
}
