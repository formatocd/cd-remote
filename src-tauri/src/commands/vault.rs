use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, State};

use crate::crypto;
use crate::db;
use crate::error::{AppError, AppResult};
use crate::models::{RecentVaultEntry, SecurityMode, SecurityStatus, VaultInfo};
use crate::state::AppState;

const VAULT_CONFIG_FILE: &str = "vault_config.json";
const DEFAULT_VAULT_FILE: &str = "cd-remote.db";
const MAX_RECENT_VAULTS: usize = 10;

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct VaultConfigFile {
    pub active_vault_path: Option<String>,
    #[serde(default)]
    pub recent_vaults: Vec<String>,
    #[serde(default)]
    pub external_editor_command: Option<String>,
}

pub fn default_vault_path(app_data_dir: &Path) -> PathBuf {
    app_data_dir.join(DEFAULT_VAULT_FILE)
}

pub fn load_vault_config(app_data_dir: &Path) -> VaultConfigFile {
    let cfg_path = app_data_dir.join(VAULT_CONFIG_FILE);
    let Ok(raw) = fs::read_to_string(&cfg_path) else {
        return VaultConfigFile::default();
    };
    serde_json::from_str(&raw).unwrap_or_default()
}

pub fn save_vault_config(app_data_dir: &Path, cfg: &VaultConfigFile) -> AppResult<()> {
    fs::create_dir_all(app_data_dir)?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = fs::set_permissions(app_data_dir, fs::Permissions::from_mode(0o700));
    }
    let cfg_path = app_data_dir.join(VAULT_CONFIG_FILE);
    let json = serde_json::to_string_pretty(cfg)?;
    fs::write(&cfg_path, json)?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = fs::set_permissions(&cfg_path, fs::Permissions::from_mode(0o600));
    }
    Ok(())
}

pub fn resolve_startup_vault_path(app_data_dir: &Path) -> PathBuf {
    let cfg = load_vault_config(app_data_dir);
    match cfg.active_vault_path {
        Some(ref p) if !p.trim().is_empty() => PathBuf::from(p),
        _ => default_vault_path(app_data_dir),
    }
}

pub fn is_same_path(a: &Path, b: &Path) -> bool {
    if let (Ok(ca), Ok(cb)) = (fs::canonicalize(a), fs::canonicalize(b)) {
        return ca == cb;
    }
    #[cfg(windows)]
    {
        a.to_string_lossy()
            .replace('/', "\\")
            .eq_ignore_ascii_case(&b.to_string_lossy().replace('/', "\\"))
    }
    #[cfg(not(windows))]
    {
        a == b
    }
}

fn is_external_vault(app_data_dir: &Path, vault_path: &Path) -> bool {
    if let (Ok(ca), Ok(cv)) = (fs::canonicalize(app_data_dir), fs::canonicalize(vault_path)) {
        return !cv.starts_with(&ca);
    }
    if let (Ok(ca), Some(parent)) = (fs::canonicalize(app_data_dir), vault_path.parent()) {
        if let Ok(cp) = fs::canonicalize(parent) {
            return !cp.starts_with(&ca);
        }
    }
    !vault_path.starts_with(app_data_dir)
}

fn vault_display_name(path: &Path) -> String {
    path.file_stem()
        .or_else(|| path.file_name())
        .map(|s| s.to_string_lossy().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "cd-remote".to_string())
}

pub fn record_recent_vault(cfg: &mut VaultConfigFile, path: &Path) {
    let path_str = path.to_string_lossy().to_string();
    cfg.recent_vaults
        .retain(|existing| !is_same_path(Path::new(existing), path));
    cfg.recent_vaults.insert(0, path_str);
    cfg.recent_vaults.truncate(MAX_RECENT_VAULTS);
}

fn validate_vault_path_input(raw: &str) -> AppResult<PathBuf> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err(AppError::Validation("Vault file path cannot be empty".into()));
    }
    let path = PathBuf::from(trimmed);
    if !path.is_absolute() {
        return Err(AppError::Validation(
            "Vault file path must be an absolute path".into(),
        ));
    }
    if path
        .components()
        .any(|c| matches!(c, std::path::Component::ParentDir))
    {
        return Err(AppError::Validation(
            "Vault file path cannot contain '..' segments".into(),
        ));
    }
    if let Ok(meta) = fs::symlink_metadata(&path) {
        if meta.file_type().is_symlink() {
            return Err(AppError::Validation(
                "Refusing to use a symbolic link as a vault file".into(),
            ));
        }
        if meta.is_dir() {
            return Err(AppError::Validation(
                "Vault path points to a directory instead of a file".into(),
            ));
        }
    }
    Ok(path)
}

fn build_vault_info(state: &AppState) -> VaultInfo {
    let active = state.active_vault_path();
    let default = default_vault_path(&state.app_data_dir);
    let missing = state.is_vault_missing();
    let cfg = load_vault_config(&state.app_data_dir);

    let recent_vaults = cfg
        .recent_vaults
        .into_iter()
        .map(|p| {
            let pb = PathBuf::from(&p);
            RecentVaultEntry {
                name: vault_display_name(&pb),
                exists: pb.is_file(),
                is_default: is_same_path(&pb, &default),
                path: p,
            }
        })
        .collect();

    VaultInfo {
        active_path: active.to_string_lossy().to_string(),
        name: vault_display_name(&active),
        is_default: is_same_path(&active, &default),
        is_external: is_external_vault(&state.app_data_dir, &active),
        missing,
        default_path: default.to_string_lossy().to_string(),
        recent_vaults,
    }
}

fn apply_config_to_transfers(app: &AppHandle, state: &AppState, conn: &rusqlite::Connection) {
    let cfg = db::load_app_config(conn).unwrap_or_default();
    state.transfers.update_limits(
        app.clone(),
        state.connections.clone(),
        cfg.max_concurrent_transfers,
        cfg.upload_limit_kbps,
        cfg.download_limit_kbps,
    );
}

#[tauri::command]
pub fn get_vault_info(state: State<'_, AppState>) -> AppResult<VaultInfo> {
    Ok(build_vault_info(&state))
}

#[tauri::command]
pub async fn create_vault(
    app: AppHandle,
    state: State<'_, AppState>,
    path: String,
) -> AppResult<SecurityStatus> {
    let target = validate_vault_path_input(&path)?;
    let current = state.active_vault_path();
    if is_same_path(&target, &current) && !state.is_vault_missing() {
        return Err(AppError::Validation(
            "Target path is already the active vault".into(),
        ));
    }
    if target.exists() {
        return Err(AppError::Validation(
            "A file already exists at that path. Choose a different file name or open it instead."
                .into(),
        ));
    }

    // Initialize the new vault file first so if parent permissions fail we keep current vault intact
    let new_conn = db::init_db(&target)?;

    state.shutdown_all(&app).await;
    state.set_master_key(None)?;

    {
        let mut conn = state.db_lock()?;
        if !state.is_vault_missing() {
            db::checkpoint_and_prepare_close(&conn);
        }
        apply_config_to_transfers(&app, &state, &new_conn);
        *conn = new_conn;
    }

    state.set_active_vault_path(target.clone());
    state.set_vault_missing(false);

    let mut cfg = load_vault_config(&state.app_data_dir);
    cfg.active_vault_path = Some(target.to_string_lossy().to_string());
    record_recent_vault(&mut cfg, &target);
    save_vault_config(&state.app_data_dir, &cfg)?;

    Ok(SecurityStatus {
        initialized: false,
        mode: None,
        unlocked: false,
        vault_missing: false,
        has_recovery_key: false,
        generated_recovery_key: None,
    })
}

async fn open_vault_internal(
    app: &AppHandle,
    state: &AppState,
    target: PathBuf,
    allow_create_if_missing: bool,
) -> AppResult<SecurityStatus> {
    if !allow_create_if_missing {
        db::validate_existing_vault(&target)?;
    }

    let new_conn = db::init_db(&target)?;
    let mode = db::get_security_mode(&new_conn)?;
    let vault_id = db::get_or_create_vault_id(&new_conn)?;
    let has_recovery_key =
        db::get_config_value(&new_conn, crate::commands::security::KEY_WRAPPED_DEK_RECOVERY)?
            .is_some();

    // Pre-verify transparent key BEFORE shutting down the currently open vault
    let verified_transparent_key = if mode == Some(SecurityMode::Transparent) {
        let is_default = is_same_path(&target, &default_vault_path(&state.app_data_dir));
        let token = db::get_config_value(&new_conn, "verification_hash")?.ok_or_else(|| {
            AppError::Crypto("Missing verification token for transparent vault".into())
        })?;
        let key = crypto::load_transparent_key(&state.app_data_dir, &vault_id, is_default)?;
        if !crypto::verify_key(&key, &token)? {
            return Err(AppError::Crypto(
                "Local transparent key does not match this vault. Switch to Master Password mode on the original device.".into(),
            ));
        }
        Some(key)
    } else {
        None
    };

    state.shutdown_all(app).await;
    state.set_master_key(None)?;

    {
        let mut conn = state.db_lock()?;
        if !state.is_vault_missing() {
            db::checkpoint_and_prepare_close(&conn);
        }
        apply_config_to_transfers(app, state, &new_conn);
        *conn = new_conn;
    }

    state.set_active_vault_path(target.clone());
    state.set_vault_missing(false);

    let mut cfg = load_vault_config(&state.app_data_dir);
    cfg.active_vault_path = Some(target.to_string_lossy().to_string());
    record_recent_vault(&mut cfg, &target);
    save_vault_config(&state.app_data_dir, &cfg)?;

    let unlocked = if let Some(key) = verified_transparent_key {
        state.set_master_key(Some(key))?;
        true
    } else {
        false
    };

    Ok(SecurityStatus {
        initialized: mode.is_some(),
        mode,
        unlocked,
        vault_missing: false,
        has_recovery_key: mode == Some(SecurityMode::MasterPassword) && has_recovery_key,
        generated_recovery_key: None,
    })
}

#[tauri::command]
pub async fn open_vault(
    app: AppHandle,
    state: State<'_, AppState>,
    path: String,
) -> AppResult<SecurityStatus> {
    let target = validate_vault_path_input(&path)?;
    open_vault_internal(&app, &state, target, false).await
}

#[tauri::command]
pub async fn use_default_vault(
    app: AppHandle,
    state: State<'_, AppState>,
) -> AppResult<SecurityStatus> {
    let target = default_vault_path(&state.app_data_dir);
    let allow_create = !target.exists();
    open_vault_internal(&app, &state, target, allow_create).await
}

#[tauri::command]
pub fn move_vault(
    state: State<'_, AppState>,
    new_path: String,
    delete_old: bool,
) -> AppResult<VaultInfo> {
    let _ = state.get_master_key()?;
    if state.is_vault_missing() {
        return Err(AppError::NotFound("Active vault file is missing".into()));
    }

    let target = validate_vault_path_input(&new_path)?;
    let old_path = state.active_vault_path();
    if is_same_path(&target, &old_path) {
        return Err(AppError::Validation(
            "Destination path is the same as the current vault".into(),
        ));
    }
    if target.exists() {
        return Err(AppError::Validation(
            "A file already exists at the destination path".into(),
        ));
    }
    if let Some(parent) = target.parent() {
        fs::create_dir_all(parent)?;
    }

    {
        let mut conn = state.db_lock()?;
        db::checkpoint_and_prepare_close(&conn);
        fs::copy(&old_path, &target)?;
        if let Err(err) = db::validate_existing_vault(&target) {
            let _ = fs::remove_file(&target);
            return Err(err);
        }
        let new_conn = db::init_db(&target)?;
        *conn = new_conn;
    }

    state.set_active_vault_path(target.clone());

    let mut cfg = load_vault_config(&state.app_data_dir);
    cfg.active_vault_path = Some(target.to_string_lossy().to_string());
    if delete_old {
        cfg.recent_vaults
            .retain(|p| !is_same_path(Path::new(p), &old_path));
    }
    record_recent_vault(&mut cfg, &target);
    save_vault_config(&state.app_data_dir, &cfg)?;

    if delete_old {
        let _ = fs::remove_file(&old_path);
        let old_str = old_path.to_string_lossy();
        for suffix in ["-wal", "-shm", "-journal"] {
            let sidecar = PathBuf::from(format!("{old_str}{suffix}"));
            if sidecar.exists() {
                let _ = fs::remove_file(sidecar);
            }
        }
    }

    Ok(build_vault_info(&state))
}

#[tauri::command]
pub fn remove_recent_vault(state: State<'_, AppState>, path: String) -> AppResult<VaultInfo> {
    let _ = state.get_master_key()?;
    let target = PathBuf::from(path.trim());
    let mut cfg = load_vault_config(&state.app_data_dir);
    cfg.recent_vaults
        .retain(|existing| !is_same_path(Path::new(existing), &target));
    save_vault_config(&state.app_data_dir, &cfg)?;
    Ok(build_vault_info(&state))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn recent_vaults_deduplicates_and_caps() {
        let mut cfg = VaultConfigFile::default();
        for i in 0..15 {
            record_recent_vault(&mut cfg, Path::new(&format!("/tmp/vault-{i}.cdrv")));
        }
        assert_eq!(cfg.recent_vaults.len(), MAX_RECENT_VAULTS);
        assert_eq!(cfg.recent_vaults[0], "/tmp/vault-14.cdrv");

        record_recent_vault(&mut cfg, Path::new("/tmp/vault-10.cdrv"));
        assert_eq!(cfg.recent_vaults.len(), MAX_RECENT_VAULTS);
        assert_eq!(cfg.recent_vaults[0], "/tmp/vault-10.cdrv");
    }

    #[test]
    fn validate_vault_path_rejects_empty_and_relative() {
        assert!(validate_vault_path_input("").is_err());
        assert!(validate_vault_path_input("   ").is_err());
        assert!(validate_vault_path_input("relative/vault.cdrv").is_err());
    }
}
