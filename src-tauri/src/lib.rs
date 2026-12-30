mod commands;
mod crypto;
mod db;
mod error;
mod importers;
mod models;
mod protocols;
mod state;
mod transfer;

#[cfg(not(debug_assertions))]
use std::path::Path;
use tauri::Manager;

use state::AppState;

/// Migrates existing CD Connector database and vault key into the new CD Remote data directory
/// if `cd-remote.db` does not exist yet.
#[cfg(not(debug_assertions))]
fn migrate_legacy_data_if_needed(app_data_dir: &Path, db_path: &Path) {
    if db_path.exists() {
        return;
    }
    let Some(parent) = app_data_dir.parent() else {
        return;
    };
    let legacy_dir = parent.join("com.formatocd.cd-connector");
    let legacy_db = legacy_dir.join("cd-connector.db");
    if !legacy_db.exists() {
        return;
    }
    if std::fs::create_dir_all(app_data_dir).is_err() {
        return;
    }
    let _ = std::fs::copy(&legacy_db, db_path);
    for suffix in ["-wal", "-shm"] {
        let legacy_sidecar = legacy_dir.join(format!("cd-connector.db{suffix}"));
        if legacy_sidecar.exists() {
            let _ = std::fs::copy(&legacy_sidecar, app_data_dir.join(format!("cd-remote.db{suffix}")));
        }
    }
    let legacy_key = legacy_dir.join("vault.key");
    let new_key = app_data_dir.join("vault.key");
    if legacy_key.exists() && !new_key.exists() {
        let _ = std::fs::copy(&legacy_key, &new_key);
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let base_data_dir = app.path().app_data_dir()?;
            #[cfg(debug_assertions)]
            let app_data_dir = {
                if let (Some(parent), Some(dir_name)) =
                    (base_data_dir.parent(), base_data_dir.file_name().and_then(|n| n.to_str()))
                {
                    parent.join(format!("{dir_name}-dev"))
                } else {
                    base_data_dir.join("dev")
                }
            };
            #[cfg(not(debug_assertions))]
            let app_data_dir = base_data_dir;

            let default_db_path = commands::vault::default_vault_path(&app_data_dir);
            #[cfg(not(debug_assertions))]
            migrate_legacy_data_if_needed(&app_data_dir, &default_db_path);

            let active_vault_path = commands::vault::resolve_startup_vault_path(&app_data_dir);
            let is_default = commands::vault::is_same_path(&active_vault_path, &default_db_path);

            #[cfg(debug_assertions)]
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.set_title("CD Remote [DEV]");
            }

            let (conn, vault_missing) = if !is_default && !active_vault_path.is_file() {
                let mem = rusqlite::Connection::open_in_memory()?;
                (mem, true)
            } else {
                let c = db::init_db(&active_vault_path)?;
                let mut vcfg = commands::vault::load_vault_config(&app_data_dir);
                if vcfg.active_vault_path.is_none() {
                    vcfg.active_vault_path = Some(active_vault_path.to_string_lossy().to_string());
                }
                commands::vault::record_recent_vault(&mut vcfg, &active_vault_path);
                let _ = commands::vault::save_vault_config(&app_data_dir, &vcfg);
                (c, false)
            };

            let initial_config = if vault_missing {
                models::AppConfig::default()
            } else {
                db::load_app_config(&conn).unwrap_or_default()
            };

            app.manage(AppState::new(
                conn,
                app_data_dir,
                active_vault_path,
                vault_missing,
                &initial_config,
            ));
            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { .. } = event {
                let app = window.app_handle().clone();
                let state = app.state::<AppState>();
                let label = window.label().to_string();
                if label == "main" {
                    for (other_label, other_win) in app.webview_windows() {
                        if other_label != "main" {
                            let _ = other_win.destroy();
                        }
                    }
                    tauri::async_runtime::block_on(state.shutdown_all(&app));
                } else {
                    let is_reattaching = state
                        .reattaching_windows
                        .lock()
                        .unwrap_or_else(|e| e.into_inner())
                        .remove(&label);
                    state
                        .detached_tabs
                        .lock()
                        .unwrap_or_else(|e| e.into_inner())
                        .remove(&label);
                    let tab_id = state
                        .detached_window_tabs
                        .lock()
                        .unwrap_or_else(|e| e.into_inner())
                        .remove(&label);
                    if !is_reattaching {
                        if let Some(tid) = tab_id {
                            tauri::async_runtime::block_on(
                                state.disconnect_tab_resources(&app, &tid),
                            );
                        }
                    }
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            commands::security::get_security_status,
            commands::security::setup_security_mode,
            commands::security::unlock_vault,
            commands::security::lock_vault,
            commands::security::change_security_mode,
            commands::security::generate_recovery_key,
            commands::security::recover_vault_with_key,
            commands::vault::get_vault_info,
            commands::vault::create_vault,
            commands::vault::open_vault,
            commands::vault::move_vault,
            commands::vault::use_default_vault,
            commands::vault::remove_recent_vault,
            commands::credentials::list_credentials,
            commands::credentials::create_credential,
            commands::credentials::update_credential,
            commands::credentials::delete_credential,
            commands::sessions::list_folders,
            commands::sessions::create_folder,
            commands::sessions::update_folder,
            commands::sessions::delete_folder,
            commands::sessions::list_sessions,
            commands::sessions::create_session,
            commands::sessions::update_session,
            commands::sessions::delete_session,
            commands::sessions::mark_session_opened,
            commands::sessions::reorder_tree_items,
            commands::sessions::bulk_move_tree_items,
            commands::sessions::bulk_clone_sessions,
            commands::sessions::bulk_delete_tree_items,
            commands::sessions::bulk_update_icon_color,
            commands::config::get_app_config,
            commands::config::update_app_config,
            commands::updates::check_for_updates,
            commands::portability::export_data,
            commands::portability::write_backup_file,
            commands::portability::read_backup_file,
            commands::portability::preview_import,
            commands::portability::commit_import,
            commands::portability::preview_external_import,
            commands::portability::commit_external_import,
            commands::portability::inspect_export_bundle,
            commands::portability::setup_from_json,
            commands::local_fs::get_default_local_dir,
            commands::local_fs::local_list_roots,
            commands::local_fs::local_list_dir,
            commands::local_fs::local_mkdir,
            commands::local_fs::local_create_file,
            commands::local_fs::local_rename,
            commands::local_fs::local_delete,
            commands::local_fs::local_stat,
            commands::remote::connect_session,
            commands::remote::disconnect_session,
            commands::remote::remote_pwd,
            commands::remote::remote_list_dir,
            commands::remote::remote_mkdir,
            commands::remote::remote_create_file,
            commands::remote::remote_rename,
            commands::remote::remote_delete,
            commands::remote::remote_chmod,
            commands::remote::remote_stat,
            commands::remote::send_raw_command,
            commands::remote::list_known_hosts,
            commands::remote::delete_known_host,
            commands::editor::remote_read_text_file,
            commands::editor::remote_write_text_file,
            commands::editor::remote_open_external,
            commands::transfer::enqueue_transfers,
            commands::transfer::list_transfers,
            commands::transfer::pause_transfer,
            commands::transfer::resume_transfer,
            commands::transfer::retry_transfer,
            commands::transfer::cancel_transfer,
            commands::transfer::pause_all_transfers,
            commands::transfer::resume_all_transfers,
            commands::transfer::cancel_all_transfers,
            commands::transfer::clear_completed_transfers,
            commands::transfer::remove_transfers,
            commands::transfer::resolve_transfer_conflict,
            commands::ssh::list_local_shells,
            commands::ssh::local_shell_connect,
            commands::linux_env::get_linux_env_status,
            commands::linux_env::install_linux_env,
            commands::linux_env::import_linux_env_archive,
            commands::linux_env::uninstall_linux_env,
            commands::ssh::ssh_connect,
            commands::ssh::ssh_write,
            commands::ssh::ssh_disclaimer_respond,
            commands::ssh::ssh_resize,
            commands::ssh::ssh_disconnect,
            commands::ssh::ssh_start_log,
            commands::ssh::ssh_stop_log,
            commands::windows::detach_tab_to_window,
            commands::windows::take_detached_tab_payload,
            commands::windows::reattach_tab_to_main,
            commands::windows::close_detached_window,
        ])
        .run(tauri::generate_context!())
        .expect("Error while running CD Remote");
}
