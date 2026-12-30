use serde::Serialize;
use sha2::{Digest, Sha256};
use std::io::Read;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::Duration;
use tauri::{AppHandle, Emitter, State};
use uuid::Uuid;

use crate::error::{AppError, AppResult};
use crate::protocols::{BandwidthLimiter, TransferControl};
use crate::state::AppState;

pub const MAX_INLINE_EDIT_BYTES: u64 = 2 * 1024 * 1024; // 2 MiB
pub const DEFAULT_EXTERNAL_EDIT_MAX_MB: u32 = 10;
pub const MIN_EXTERNAL_EDIT_MAX_MB: u32 = 1;
pub const MAX_EXTERNAL_EDIT_MAX_MB: u32 = 100;

pub fn resolve_external_edit_max_bytes(configured_mb: u32) -> (u32, u64) {
    let clamped_mb = configured_mb.clamp(MIN_EXTERNAL_EDIT_MAX_MB, MAX_EXTERNAL_EDIT_MAX_MB);
    (clamped_mb, (clamped_mb as u64) * 1024 * 1024)
}

fn compute_file_sha256(path: &Path) -> std::io::Result<[u8; 32]> {
    let mut file = std::fs::File::open(path)?;
    let mut hasher = Sha256::new();
    let mut buf = [0u8; 64 * 1024];
    loop {
        let n = file.read(&mut buf)?;
        if n == 0 {
            break;
        }
        hasher.update(&buf[..n]);
    }
    Ok(hasher.finalize().into())
}

#[derive(Debug, Clone, Serialize)]
pub struct ExternalEditSessionInfo {
    pub edit_id: String,
    pub tab_id: String,
    pub remote_path: String,
    pub local_temp_path: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct ExternalEditSyncedEvent {
    pub edit_id: String,
    pub tab_id: String,
    pub remote_path: String,
    pub ok: bool,
    pub error: Option<String>,
}

pub struct ExternalEditHandle {
    pub tab_id: String,
    pub temp_path: PathBuf,
    pub cancel_flag: Arc<AtomicBool>,
}

impl ExternalEditHandle {
    pub fn stop_and_cleanup(&self) {
        self.cancel_flag.store(true, Ordering::Relaxed);
        let _ = std::fs::remove_file(&self.temp_path);
    }
}

/// Returns true if the byte slice appears to be binary (contains NUL bytes in the first 8 KiB).
pub fn looks_binary(bytes: &[u8]) -> bool {
    let sample_len = bytes.len().min(8192);
    bytes[..sample_len].contains(&0)
}

/// Sanitizes a remote file basename into a safe single filename component preserving extension.
pub fn sanitize_edit_filename(remote_path: &str) -> String {
    let raw = remote_path
        .trim_end_matches('/')
        .rsplit('/')
        .next()
        .unwrap_or("file.txt");
    let cleaned: String = raw
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_') {
                c
            } else {
                '_'
            }
        })
        .collect();
    let trimmed = cleaned.trim_matches('.').trim();
    if trimmed.is_empty() {
        "file.txt".to_string()
    } else {
        trimmed.chars().take(120).collect()
    }
}

fn ensure_temp_edit_dir(app_data_dir: &Path) -> AppResult<PathBuf> {
    let base = dirs::cache_dir().unwrap_or_else(std::env::temp_dir);
    let dir = base.join("cd-remote-edit");
    if let (Ok(canon_app), Ok(canon_base)) = (
        std::fs::canonicalize(app_data_dir),
        std::fs::canonicalize(&base),
    ) {
        if canon_base.starts_with(&canon_app) {
            return Err(AppError::Validation(
                "Temporary edit directory must not reside inside application vault directory"
                    .into(),
            ));
        }
    }
    if let Ok(meta) = std::fs::symlink_metadata(&dir) {
        if meta.file_type().is_symlink() || !meta.is_dir() {
            return Err(AppError::Validation(
                "Temporary edit directory is invalid or a symbolic link".into(),
            ));
        }
    } else {
        std::fs::create_dir_all(&dir)?;
    }
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        std::fs::set_permissions(&dir, std::fs::Permissions::from_mode(0o700))?;
    }
    Ok(dir)
}

fn precreate_restricted_temp_file(path: &Path) -> AppResult<()> {
    let mut opts = std::fs::OpenOptions::new();
    opts.write(true).create_new(true);
    #[cfg(unix)]
    {
        use std::os::unix::fs::OpenOptionsExt;
        opts.mode(0o600);
    }
    opts.open(path)?;
    Ok(())
}

fn set_restricted_file_perms(path: &Path) {
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = std::fs::set_permissions(path, std::fs::Permissions::from_mode(0o600));
    }
    #[cfg(not(unix))]
    {
        let _ = path;
    }
}

fn make_silent_control() -> TransferControl {
    TransferControl {
        cancel_flag: Arc::new(AtomicBool::new(false)),
        pause_flag: Arc::new(AtomicBool::new(false)),
        limiter: Arc::new(BandwidthLimiter::new(0)),
        on_progress: Arc::new(|_| {}),
    }
}

/// Splits a custom editor command line into `(program, args)` supporting double/single quotes
/// and optional `{file}` placeholder substitution without invoking a shell.
fn parse_editor_command(template: &str, file_path: &Path) -> AppResult<(String, Vec<String>)> {
    let trimmed = template.trim();
    if trimmed.is_empty() {
        return Err(AppError::Validation("External editor command is empty".into()));
    }
    let file_str = file_path.to_string_lossy().to_string();

    // If the user selected an executable path directly (e.g. "C:\Program Files\Notepad++\notepad++.exe"),
    // treat the entire string as the program path even if it contains spaces.
    if Path::new(trimmed).is_file() {
        return Ok((trimmed.to_string(), vec![file_str]));
    }

    let mut tokens: Vec<String> = Vec::new();
    let mut current = String::new();
    let mut quote: Option<char> = None;
    for ch in trimmed.chars() {
        match quote {
            Some(q) if ch == q => {
                quote = None;
            }
            Some(_) => current.push(ch),
            None if ch == '"' || ch == '\'' => {
                quote = Some(ch);
            }
            None if ch.is_whitespace() => {
                if !current.is_empty() {
                    tokens.push(std::mem::take(&mut current));
                }
            }
            None => current.push(ch),
        }
    }
    if !current.is_empty() {
        tokens.push(current);
    }

    if tokens.is_empty() {
        return Err(AppError::Validation("External editor command is empty".into()));
    }

    let program = tokens.remove(0);
    let mut replaced_placeholder = false;
    let mut args: Vec<String> = tokens
        .into_iter()
        .map(|arg| {
            if arg.contains("{file}") {
                replaced_placeholder = true;
                arg.replace("{file}", &file_str)
            } else {
                arg
            }
        })
        .collect();

    if !replaced_placeholder {
        args.push(file_str);
    }
    Ok((program, args))
}

fn open_in_external_editor(path: &Path, custom_command: Option<&str>) -> AppResult<()> {
    if let Some(cmd_str) = custom_command.map(str::trim).filter(|s| !s.is_empty()) {
        let (program, args) = parse_editor_command(cmd_str, path)?;
        std::process::Command::new(&program)
            .args(&args)
            .spawn()
            .map_err(|e| {
                AppError::Protocol(format!(
                    "Failed to launch external editor '{program}': {e}"
                ))
            })?;
        return Ok(());
    }

    #[cfg(windows)]
    {
        // Use notepad.exe directly instead of `cmd /C start` so downloaded remote files
        // (.bat, .cmd, .ps1, .vbs, .exe, etc.) are opened as text and never executed.
        std::process::Command::new("notepad.exe")
            .arg(path)
            .spawn()
            .map_err(|e| AppError::Protocol(format!("Failed to launch external editor: {e}")))?;
        Ok(())
    }
    #[cfg(target_os = "macos")]
    {
        // `-t` opens the file in the default plain-text editor instead of executing bundles/scripts.
        std::process::Command::new("open")
            .arg("-t")
            .arg(path)
            .spawn()
            .map_err(|e| AppError::Protocol(format!("Failed to launch external editor: {e}")))?;
        Ok(())
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        std::process::Command::new("xdg-open")
            .arg(path)
            .spawn()
            .map_err(|e| AppError::Protocol(format!("Failed to launch external editor: {e}")))?;
        Ok(())
    }
}

#[tauri::command]
pub async fn remote_read_text_file(
    state: State<'_, AppState>,
    tab_id: String,
    remote_path: String,
) -> AppResult<String> {
    let _ = state.get_master_key()?;
    let trimmed = remote_path.trim();
    if trimmed.is_empty() {
        return Err(AppError::Validation("Remote file path cannot be empty".into()));
    }

    let conn = state.get_connection(&tab_id).await?;
    let temp_dir = ensure_temp_edit_dir(&state.app_data_dir)?;
    let temp_path = temp_dir.join(format!("inline_{}.tmp", Uuid::new_v4()));
    precreate_restricted_temp_file(&temp_path)?;

    let result = async {
        let mut client = conn.lock().await;
        if let Some(info) = client.exists_info(trimmed).await? {
            if info.size > MAX_INLINE_EDIT_BYTES {
                return Err(AppError::Validation(format!(
                    "File is too large for the built-in editor ({} bytes; limit is 2 MiB)",
                    info.size
                )));
            }
        }
        client
            .download_file(trimmed, &temp_path, 0, make_silent_control())
            .await?;
        drop(client);

        set_restricted_file_perms(&temp_path);
        let meta = tokio::fs::metadata(&temp_path).await?;
        if meta.len() > MAX_INLINE_EDIT_BYTES {
            return Err(AppError::Validation(format!(
                "File is too large for the built-in editor ({} bytes; limit is 2 MiB)",
                meta.len()
            )));
        }

        let bytes = tokio::fs::read(&temp_path).await?;
        if looks_binary(&bytes) {
            return Err(AppError::Validation(
                "Binary file detected — cannot open in built-in text editor".into(),
            ));
        }
        String::from_utf8(bytes).map_err(|_| {
            AppError::Validation("File is not valid UTF-8 text and cannot be edited inline".into())
        })
    }
    .await;

    let _ = tokio::fs::remove_file(&temp_path).await;
    result
}

#[tauri::command]
pub async fn remote_write_text_file(
    state: State<'_, AppState>,
    tab_id: String,
    remote_path: String,
    content: String,
) -> AppResult<()> {
    let _ = state.get_master_key()?;
    let trimmed = remote_path.trim();
    if trimmed.is_empty() {
        return Err(AppError::Validation("Remote file path cannot be empty".into()));
    }
    if content.len() as u64 > MAX_INLINE_EDIT_BYTES {
        return Err(AppError::Validation(
            "Content exceeds 2 MiB limit for built-in editor".into(),
        ));
    }

    let conn = state.get_connection(&tab_id).await?;
    let temp_dir = ensure_temp_edit_dir(&state.app_data_dir)?;
    let temp_path = temp_dir.join(format!("save_{}.tmp", Uuid::new_v4()));
    precreate_restricted_temp_file(&temp_path)?;

    let write_res = async {
        tokio::fs::write(&temp_path, content.as_bytes()).await?;
        set_restricted_file_perms(&temp_path);
        let mut client = conn.lock().await;
        client
            .upload_file(&temp_path, trimmed, 0, make_silent_control())
            .await?;
        Ok::<(), AppError>(())
    }
    .await;

    let _ = tokio::fs::remove_file(&temp_path).await;
    write_res
}

#[tauri::command]
pub async fn remote_open_external(
    app: AppHandle,
    state: State<'_, AppState>,
    tab_id: String,
    remote_path: String,
) -> AppResult<ExternalEditSessionInfo> {
    let _ = state.get_master_key()?;
    let trimmed = remote_path.trim();
    if trimmed.is_empty() {
        return Err(AppError::Validation("Remote file path cannot be empty".into()));
    }

    let configured_mb = state
        .db_lock()
        .ok()
        .and_then(|conn| crate::db::load_app_config(&conn).ok())
        .map(|cfg| cfg.external_editor_max_size_mb)
        .unwrap_or(DEFAULT_EXTERNAL_EDIT_MAX_MB);
    let (max_external_mb, max_external_bytes) = resolve_external_edit_max_bytes(configured_mb);

    let conn = state.get_connection(&tab_id).await?;
    let temp_dir = ensure_temp_edit_dir(&state.app_data_dir)?;
    let edit_id = Uuid::new_v4().to_string();
    let safe_name = sanitize_edit_filename(trimmed);
    let temp_path = temp_dir.join(format!("{edit_id}_{safe_name}"));
    precreate_restricted_temp_file(&temp_path)?;

    {
        let mut client = conn.lock().await;
        if let Some(info) = client.exists_info(trimmed).await? {
            if info.size > max_external_bytes {
                return Err(AppError::Validation(format!(
                    "File exceeds {max_external_mb} MiB limit for external editing ({} bytes). You can adjust this limit in Settings → General → External Editor.",
                    info.size
                )));
            }
        }
        client
            .download_file(trimmed, &temp_path, 0, make_silent_control())
            .await?;
    }

    set_restricted_file_perms(&temp_path);
    let meta = tokio::fs::metadata(&temp_path).await?;
    if meta.len() > max_external_bytes {
        let _ = tokio::fs::remove_file(&temp_path).await;
        return Err(AppError::Validation(format!(
            "File exceeds {max_external_mb} MiB limit for external editing ({} bytes). You can adjust this limit in Settings → General → External Editor.",
            meta.len()
        )));
    }

    let hash_path = temp_path.clone();
    let initial_hash = tokio::task::spawn_blocking(move || compute_file_sha256(&hash_path))
        .await
        .map_err(|e| AppError::Protocol(format!("Failed to hash temporary file: {e}")))??;
    let initial_mtime = meta.modified().ok();
    let initial_len = meta.len();

    let custom_editor = crate::commands::vault::load_vault_config(&state.app_data_dir)
        .external_editor_command
        .unwrap_or_default();

    if let Err(e) = open_in_external_editor(&temp_path, Some(&custom_editor)) {
        let _ = tokio::fs::remove_file(&temp_path).await;
        return Err(e);
    }

    let cancel_flag = Arc::new(AtomicBool::new(false));
    state.external_edits.write().await.insert(
        edit_id.clone(),
        ExternalEditHandle {
            tab_id: tab_id.clone(),
            temp_path: temp_path.clone(),
            cancel_flag: cancel_flag.clone(),
        },
    );

    let info = ExternalEditSessionInfo {
        edit_id: edit_id.clone(),
        tab_id: tab_id.clone(),
        remote_path: trimmed.to_string(),
        local_temp_path: temp_path.to_string_lossy().to_string(),
    };

    // Background polling watcher (zero extra crates, stops on disconnect or app close)
    let connections = state.connections.clone();
    let external_edits = state.external_edits.clone();
    let watch_remote = trimmed.to_string();
    let watch_tab = tab_id;
    let watch_edit_id = edit_id;

    tauri::async_runtime::spawn(async move {
        let mut last_mtime = initial_mtime;
        let mut last_len = initial_len;
        let mut last_hash = initial_hash;

        loop {
            tokio::time::sleep(Duration::from_millis(1000)).await;

            if cancel_flag.load(Ordering::Relaxed) {
                break;
            }

            // Stop watching if the tab's remote connection was closed
            let conn_opt = { connections.read().await.get(&watch_tab).cloned() };
            let Some(conn_arc) = conn_opt else {
                break;
            };

            let Ok(sym_meta) = tokio::fs::symlink_metadata(&temp_path).await else {
                break;
            };
            if sym_meta.file_type().is_symlink() {
                break;
            }
            let curr_mtime = sym_meta.modified().ok();
            let curr_len = sym_meta.len();

            if curr_mtime == last_mtime && curr_len == last_len {
                continue;
            }

            // Brief debounce so editors finishing atomic/truncate writes complete cleanly
            tokio::time::sleep(Duration::from_millis(300)).await;
            if cancel_flag.load(Ordering::Relaxed) {
                break;
            }

            let Ok(sym_meta_after) = tokio::fs::symlink_metadata(&temp_path).await else {
                continue;
            };
            if sym_meta_after.file_type().is_symlink() {
                break;
            }
            let after_len = sym_meta_after.len();
            if after_len > max_external_bytes {
                let _ = app.emit(
                    "external-edit-synced",
                    ExternalEditSyncedEvent {
                        edit_id: watch_edit_id.clone(),
                        tab_id: watch_tab.clone(),
                        remote_path: watch_remote.clone(),
                        ok: false,
                        error: Some(format!(
                            "Edited file exceeds {max_external_mb} MiB upload limit"
                        )),
                    },
                );
                last_mtime = sym_meta_after.modified().ok().or(curr_mtime);
                last_len = after_len;
                continue;
            }

            let hash_path = temp_path.clone();
            let Ok(Ok(curr_hash)) =
                tokio::task::spawn_blocking(move || compute_file_sha256(&hash_path)).await
            else {
                continue;
            };
            if curr_hash == last_hash {
                last_mtime = sym_meta_after.modified().ok().or(curr_mtime);
                last_len = after_len;
                continue;
            }

            let upload_result = {
                let mut client = conn_arc.lock().await;
                client
                    .upload_file(&temp_path, &watch_remote, 0, make_silent_control())
                    .await
            };

            match upload_result {
                Ok(_) => {
                    last_mtime = tokio::fs::metadata(&temp_path)
                        .await
                        .ok()
                        .and_then(|m| m.modified().ok())
                        .or(curr_mtime);
                    last_len = after_len;
                    last_hash = curr_hash;
                    let _ = app.emit(
                        "external-edit-synced",
                        ExternalEditSyncedEvent {
                            edit_id: watch_edit_id.clone(),
                            tab_id: watch_tab.clone(),
                            remote_path: watch_remote.clone(),
                            ok: true,
                            error: None,
                        },
                    );
                }
                Err(e) => {
                    let _ = app.emit(
                        "external-edit-synced",
                        ExternalEditSyncedEvent {
                            edit_id: watch_edit_id.clone(),
                            tab_id: watch_tab.clone(),
                            remote_path: watch_remote.clone(),
                            ok: false,
                            error: Some(e.to_string()),
                        },
                    );
                }
            }
        }

        external_edits.write().await.remove(&watch_edit_id);
        let _ = tokio::fs::remove_file(&temp_path).await;
    });

    Ok(info)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn looks_binary_detects_nul_bytes_and_accepts_utf8_text() {
        assert!(!looks_binary(b""));
        assert!(!looks_binary(b"server {\n  listen 80;\n}\n"));
        assert!(!looks_binary("hola mundo ñáéíóú 🚀".as_bytes()));
        assert!(looks_binary(&[0x89, b'P', b'N', b'G', 0x0d, 0x0a, 0x1a, 0x0a, 0x00]));
        assert!(looks_binary(b"abc\0def"));
    }

    #[test]
    fn sanitize_edit_filename_strips_traversal_and_preserves_extension() {
        assert_eq!(sanitize_edit_filename("/etc/nginx/nginx.conf"), "nginx.conf");
        assert_eq!(sanitize_edit_filename("/a/b/my file (1).json"), "my_file__1_.json");
        assert_eq!(sanitize_edit_filename("../../../.."), "file.txt");
        assert_eq!(sanitize_edit_filename("/"), "file.txt");
    }

    #[test]
    fn parse_editor_command_supports_quotes_and_file_placeholder() {
        let file = Path::new("/tmp/test.conf");

        let (prog, args) = parse_editor_command("code --wait", file).unwrap();
        assert_eq!(prog, "code");
        assert_eq!(args, vec!["--wait", "/tmp/test.conf"]);

        let (prog, args) =
            parse_editor_command("\"C:\\Program Files\\Notepad++\\notepad++.exe\" -multiInst {file}", file)
                .unwrap();
        assert_eq!(prog, "C:\\Program Files\\Notepad++\\notepad++.exe");
        assert_eq!(args, vec!["-multiInst", "/tmp/test.conf"]);

        let (prog, args) = parse_editor_command("wt vim {file}", file).unwrap();
        assert_eq!(prog, "wt");
        assert_eq!(args, vec!["vim", "/tmp/test.conf"]);

        assert!(parse_editor_command("   ", file).is_err());
    }

    #[test]
    fn resolve_external_edit_max_bytes_clamps_to_safe_bounds() {
        assert_eq!(resolve_external_edit_max_bytes(0), (1, 1024 * 1024));
        assert_eq!(resolve_external_edit_max_bytes(10), (10, 10 * 1024 * 1024));
        assert_eq!(resolve_external_edit_max_bytes(50), (50, 50 * 1024 * 1024));
        assert_eq!(resolve_external_edit_max_bytes(500), (100, 100 * 1024 * 1024));
    }

    #[test]
    fn compute_file_sha256_detects_changes_without_loading_whole_file() {
        let dir = std::env::temp_dir().join(format!("cd_remote_editor_test_{}", Uuid::new_v4()));
        std::fs::create_dir_all(&dir).unwrap();
        let file = dir.join("sample.txt");
        std::fs::write(&file, b"hello world").unwrap();
        let h1 = compute_file_sha256(&file).unwrap();
        let h2 = compute_file_sha256(&file).unwrap();
        assert_eq!(h1, h2);
        std::fs::write(&file, b"hello world!").unwrap();
        let h3 = compute_file_sha256(&file).unwrap();
        assert_ne!(h1, h3);
        let _ = std::fs::remove_dir_all(&dir);
    }
}
