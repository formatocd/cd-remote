use tauri::{AppHandle, Emitter, State};

use crate::db;
use crate::error::{AppError, AppResult};
use crate::models::AppConfig;
use crate::state::AppState;

#[tauri::command]
pub fn get_app_config(state: State<'_, AppState>) -> AppResult<AppConfig> {
    let device_editor = crate::commands::vault::load_vault_config(&state.app_data_dir)
        .external_editor_command
        .unwrap_or_default();
    if state.is_vault_missing() {
        return Ok(AppConfig {
            external_editor_command: device_editor,
            ..Default::default()
        });
    }
    let conn = state.db_lock()?;
    let mut cfg = db::load_app_config(&conn)?;
    cfg.external_editor_command = device_editor;
    Ok(cfg)
}

fn normalize_app_config(mut config: AppConfig) -> AppResult<AppConfig> {
    if config.max_concurrent_transfers == 0 {
        return Err(AppError::Validation(
            "max_concurrent_transfers must be at least 1".into(),
        ));
    }
    config.max_concurrent_transfers = config.max_concurrent_transfers.min(20);
    config.terminal_font_size = config.terminal_font_size.clamp(10, 28);
    config.ssh_keepalive_interval_secs = config.ssh_keepalive_interval_secs.min(3600);
    config.external_editor_max_size_mb = config.external_editor_max_size_mb.clamp(1, 100);
    if !matches!(
        config.duplicate_session_action.as_str(),
        "ask" | "focus" | "duplicate"
    ) {
        config.duplicate_session_action = "ask".to_string();
    }
    if !matches!(
        config.terminal_mouse_paste.as_str(),
        "right" | "middle" | "disabled"
    ) {
        config.terminal_mouse_paste = "right".to_string();
    }
    Ok(config)
}

#[tauri::command]
pub fn update_app_config(
    app: AppHandle,
    state: State<'_, AppState>,
    config: AppConfig,
) -> AppResult<AppConfig> {
    if state.is_vault_missing() {
        return Err(AppError::NotFound("Active vault file is missing".into()));
    }
    let normalized = normalize_app_config(config)?;
    let device_editor = normalized.external_editor_command.trim().to_string();

    {
        let conn = state.db_lock()?;
        // Allow pre-initialization preferences (SetupWizard), but require unlocked vault once initialized.
        if db::get_security_mode(&conn)?.is_some() {
            let _ = state.get_master_key()?;
        }
        let mut vault_db_cfg = normalized.clone();
        // Never persist device-local executable command inside portable vault SQLite files.
        vault_db_cfg.external_editor_command = String::new();
        db::save_app_config(&conn, &vault_db_cfg)?;
    }

    let mut vcfg = crate::commands::vault::load_vault_config(&state.app_data_dir);
    vcfg.external_editor_command = if device_editor.is_empty() {
        None
    } else {
        Some(device_editor.clone())
    };
    crate::commands::vault::save_vault_config(&state.app_data_dir, &vcfg)?;

    state.transfers.update_limits(
        app.clone(),
        state.connections.clone(),
        normalized.max_concurrent_transfers,
        normalized.upload_limit_kbps,
        normalized.download_limit_kbps,
    );
    let mut out = normalized;
    out.external_editor_command = device_editor;
    let _ = app.emit("app-config-updated", &out);
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normalize_app_config_rejects_zero_concurrency_and_clamps_bounds() {
        let cfg = AppConfig {
            max_concurrent_transfers: 0,
            ..Default::default()
        };
        assert!(normalize_app_config(cfg).is_err());

        let cfg = AppConfig {
            max_concurrent_transfers: 99,
            terminal_font_size: 50,
            ..Default::default()
        };
        let out = normalize_app_config(cfg).unwrap();
        assert_eq!(out.max_concurrent_transfers, 20);
        assert_eq!(out.terminal_font_size, 28);
    }
}
