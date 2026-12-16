use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use tauri::{AppHandle, State};

use crate::error::AppResult;
#[cfg(not(windows))]
use crate::error::AppError;
use crate::state::AppState;

pub const MSYS2_VERSION: &str = "2025-12-13";
pub const MSYS2_ESTIMATED_SIZE_MB: u32 = 45;
#[cfg(windows)]
const MAX_SHA256_BYTES: usize = 4096;
#[cfg(windows)]
const MAX_MSYS2_ARCHIVE_BYTES: u64 = 256 * 1024 * 1024;
#[cfg(windows)]
const MSYS2_DOWNLOAD_URL: &str =
    "https://github.com/msys2/msys2-installer/releases/download/2025-12-13/msys2-base-x86_64-20251213.sfx.exe";
#[cfg(windows)]
const MSYS2_SHA256_URL: &str =
    "https://github.com/msys2/msys2-installer/releases/download/2025-12-13/msys2-base-x86_64-20251213.sfx.exe.sha256";
#[cfg(windows)]
const BUNDLE_DIR_NAME: &str = "com.formatocd.cd-remote";
#[cfg(windows)]
const LINUX_ENV_DIR_NAME: &str = "linux-env";
#[cfg(windows)]
const READY_MARKER_FILE: &str = ".cd-remote-ready";

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LinuxEnvStatus {
    pub is_windows: bool,
    pub installed: bool,
    pub install_path: Option<String>,
    pub can_uninstall: bool,
    pub version: String,
    pub estimated_size_mb: u32,
}

#[derive(Debug, Clone, Serialize)]
pub struct LinuxEnvProgressEvent {
    pub stage: String,
    pub downloaded_bytes: u64,
    pub total_bytes: Option<u64>,
    pub percent: Option<u8>,
    pub message: String,
}

/// Returns the user-writable `%LOCALAPPDATA%\com.formatocd.cd-remote\linux-env` directory on Windows.
#[cfg(windows)]
pub fn user_linux_env_dir() -> Option<PathBuf> {
    dirs::data_local_dir().map(|d| d.join(BUNDLE_DIR_NAME).join(LINUX_ENV_DIR_NAME))
}

#[cfg(not(windows))]
#[allow(dead_code)]
pub fn user_linux_env_dir() -> Option<PathBuf> {
    None
}

/// Returns the app-level `<exe_dir>\linux-env` directory (populated by the NSIS installer).
#[cfg(windows)]
fn app_linux_env_dir() -> Option<PathBuf> {
    std::env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(|dir| dir.join(LINUX_ENV_DIR_NAME)))
}

#[cfg(windows)]
fn locate_bash_in_dir(root: &std::path::Path) -> Option<PathBuf> {
    let nested = root.join("msys64").join("usr").join("bin").join("bash.exe");
    if nested.is_file() {
        return Some(nested);
    }
    let direct = root.join("usr").join("bin").join("bash.exe");
    if direct.is_file() {
        return Some(direct);
    }
    None
}

/// Finds the built-in MSYS2 `bash.exe` on Windows, checking user-level AppData first
/// and then the application installation directory.
#[cfg(windows)]
pub fn find_builtin_msys2() -> Option<PathBuf> {
    if let Some(user_dir) = user_linux_env_dir() {
        if let Some(bash) = locate_bash_in_dir(&user_dir) {
            return Some(bash);
        }
    }
    if let Some(app_dir) = app_linux_env_dir() {
        if let Some(bash) = locate_bash_in_dir(&app_dir) {
            return Some(bash);
        }
    }
    None
}

#[cfg(not(windows))]
#[allow(dead_code)]
pub fn find_builtin_msys2() -> Option<PathBuf> {
    None
}

fn build_status() -> LinuxEnvStatus {
    #[cfg(windows)]
    {
        let user_dir = user_linux_env_dir();
        let user_bash = user_dir.as_deref().and_then(locate_bash_in_dir);
        let app_bash = app_linux_env_dir().as_deref().and_then(locate_bash_in_dir);

        let (installed, install_path, can_uninstall) = if let Some(bash) = user_bash {
            let root = user_dir
                .as_ref()
                .map(|d| d.to_string_lossy().to_string())
                .unwrap_or_else(|| bash.to_string_lossy().to_string());
            (true, Some(root), true)
        } else if let Some(bash) = app_bash {
            let root = app_linux_env_dir()
                .map(|d| d.to_string_lossy().to_string())
                .unwrap_or_else(|| bash.to_string_lossy().to_string());
            (true, Some(root), false)
        } else {
            (false, None, false)
        };

        LinuxEnvStatus {
            is_windows: true,
            installed,
            install_path,
            can_uninstall,
            version: MSYS2_VERSION.to_string(),
            estimated_size_mb: MSYS2_ESTIMATED_SIZE_MB,
        }
    }

    #[cfg(not(windows))]
    {
        LinuxEnvStatus {
            is_windows: false,
            installed: false,
            install_path: None,
            can_uninstall: false,
            version: MSYS2_VERSION.to_string(),
            estimated_size_mb: MSYS2_ESTIMATED_SIZE_MB,
        }
    }
}

#[tauri::command]
pub async fn get_linux_env_status(state: State<'_, AppState>) -> AppResult<LinuxEnvStatus> {
    let _ = state.get_master_key()?;
    Ok(build_status())
}

#[cfg(windows)]
mod win_installer {
    use super::*;
    use crate::error::AppError;
    use futures_util::StreamExt;
    use sha2::{Digest, Sha256};
    use std::io::Write;
    use std::os::windows::process::CommandExt;
    use std::path::Path;
    use std::sync::atomic::{AtomicBool, Ordering};
    use tauri::Emitter;

    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    static INSTALL_IN_PROGRESS: AtomicBool = AtomicBool::new(false);

    struct InstallGuard;
    impl InstallGuard {
        fn acquire() -> AppResult<Self> {
            if INSTALL_IN_PROGRESS
                .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
                .is_err()
            {
                return Err(AppError::Validation(
                    "Linux environment installation is already in progress".into(),
                ));
            }
            Ok(Self)
        }
    }
    impl Drop for InstallGuard {
        fn drop(&mut self) {
            INSTALL_IN_PROGRESS.store(false, Ordering::SeqCst);
        }
    }

    fn emit_progress(
        app: &AppHandle,
        stage: &str,
        downloaded_bytes: u64,
        total_bytes: Option<u64>,
        percent: Option<u8>,
        message: impl Into<String>,
    ) {
        let _ = app.emit(
            "linux-env-progress",
            LinuxEnvProgressEvent {
                stage: stage.to_string(),
                downloaded_bytes,
                total_bytes,
                percent,
                message: message.into(),
            },
        );
    }

    fn parse_expected_sha256(text: &str) -> Option<String> {
        let token = text.split_whitespace().next()?.trim().to_ascii_lowercase();
        if token.len() == 64 && token.chars().all(|c| c.is_ascii_hexdigit()) {
            Some(token)
        } else {
            None
        }
    }

    fn finalize_installation(app: &AppHandle, tmp_dir: &Path, final_dir: &Path) -> AppResult<()> {
        let bash_path = locate_bash_in_dir(tmp_dir).ok_or_else(|| {
            AppError::Protocol(
                "Extracted archive does not contain a valid MSYS2 bash.exe (expected msys64\\usr\\bin\\bash.exe or usr\\bin\\bash.exe)".into(),
            )
        })?;
        let bash_meta = std::fs::symlink_metadata(&bash_path).map_err(|e| {
            AppError::Protocol(format!("Failed to inspect extracted bash.exe: {e}"))
        })?;
        if bash_meta.file_type().is_symlink() {
            return Err(AppError::Validation(
                "Refusing to execute symlinked bash.exe from archive".into(),
            ));
        }
        let canon_tmp = std::fs::canonicalize(tmp_dir).map_err(|e| {
            AppError::Protocol(format!("Failed to canonicalize extraction directory: {e}"))
        })?;
        let canon_bash = std::fs::canonicalize(&bash_path).map_err(|e| {
            AppError::Protocol(format!("Failed to canonicalize extracted bash.exe: {e}"))
        })?;
        if !canon_bash.starts_with(&canon_tmp) {
            return Err(AppError::Validation(
                "Extracted bash.exe escapes target extraction directory".into(),
            ));
        }

        emit_progress(
            app,
            "initializing",
            0,
            None,
            Some(92),
            "Initializing MSYS2 Linux environment...",
        );

        // Run a first-time login shell so MSYS2 populates /etc/profile, /dev, and skeleton files
        let init_status = std::process::Command::new(&bash_path)
            .args(["-lc", "true"])
            .env("MSYSTEM", "MSYS")
            .env("MSYS2_PATH_TYPE", "inherit")
            .creation_flags(CREATE_NO_WINDOW)
            .status();

        if let Err(err) = init_status {
            return Err(AppError::Protocol(format!(
                "Failed to initialize MSYS2 environment: {err}"
            )));
        }

        let marker_path = tmp_dir.join(READY_MARKER_FILE);
        let _ = std::fs::write(
            &marker_path,
            format!("version={MSYS2_VERSION}\n"),
        );

        if final_dir.exists() {
            std::fs::remove_dir_all(final_dir).map_err(|e| {
                AppError::Protocol(format!(
                    "Failed to replace previous Linux environment directory: {e}"
                ))
            })?;
        }
        if let Some(parent) = final_dir.parent() {
            std::fs::create_dir_all(parent).map_err(|e| {
                AppError::Protocol(format!("Failed to create target directory: {e}"))
            })?;
        }
        std::fs::rename(tmp_dir, final_dir).map_err(|e| {
            AppError::Protocol(format!(
                "Failed to move Linux environment into final location: {e}"
            ))
        })?;

        emit_progress(
            app,
            "done",
            0,
            None,
            Some(100),
            "MSYS2 Linux environment installed successfully.",
        );
        Ok(())
    }

    pub async fn install_online(app: AppHandle) -> AppResult<LinuxEnvStatus> {
        let _guard = InstallGuard::acquire()?;
        let final_dir = user_linux_env_dir().ok_or_else(|| {
            AppError::Protocol("Could not resolve %LOCALAPPDATA% directory".into())
        })?;
        let parent_dir = final_dir.parent().ok_or_else(|| {
            AppError::Protocol("Invalid Linux environment directory".into())
        })?;
        let tmp_dir = parent_dir.join("linux-env.tmp");
        let download_path = parent_dir.join("msys2-download.sfx.exe");

        let _ = std::fs::remove_dir_all(&tmp_dir);
        let _ = std::fs::remove_file(&download_path);
        std::fs::create_dir_all(&tmp_dir)
            .map_err(|e| AppError::Protocol(format!("Failed to create temp directory: {e}")))?;

        let result: AppResult<()> = async {
            emit_progress(
                &app,
                "downloading",
                0,
                None,
                Some(0),
                "Connecting to MSYS2 release server...",
            );

            let client = reqwest::Client::builder()
                .user_agent("cd-remote")
                .https_only(true)
                .connect_timeout(std::time::Duration::from_secs(30))
                .timeout(std::time::Duration::from_secs(600))
                .build()
                .map_err(|e| AppError::Protocol(format!("HTTP client error: {e}")))?;

            // Fetch official SHA-256 checksum sidecar first
            let sha_resp = client
                .get(MSYS2_SHA256_URL)
                .send()
                .await
                .map_err(|e| AppError::Protocol(format!("Failed to fetch SHA-256 checksum: {e}")))?;
            if !sha_resp.status().is_success() {
                return Err(AppError::Protocol(format!(
                    "Failed to fetch SHA-256 checksum (HTTP {})",
                    sha_resp.status()
                )));
            }
            if let Some(len) = sha_resp.content_length() {
                if len as usize > MAX_SHA256_BYTES {
                    return Err(AppError::Protocol(
                        "SHA-256 checksum response exceeded maximum allowed size".into(),
                    ));
                }
            }
            let sha_text = sha_resp
                .text()
                .await
                .map_err(|e| AppError::Protocol(format!("Failed to read SHA-256 checksum: {e}")))?;
            if sha_text.len() > MAX_SHA256_BYTES {
                return Err(AppError::Protocol(
                    "SHA-256 checksum response exceeded maximum allowed size".into(),
                ));
            }
            let expected_sha = parse_expected_sha256(&sha_text).ok_or_else(|| {
                AppError::Protocol("Invalid SHA-256 checksum format from server".into())
            })?;

            // Stream the MSYS2 self-extracting archive while hashing
            let resp = client
                .get(MSYS2_DOWNLOAD_URL)
                .send()
                .await
                .map_err(|e| AppError::Protocol(format!("Download failed: {e}")))?;
            if !resp.status().is_success() {
                return Err(AppError::Protocol(format!(
                    "Download failed with HTTP {}",
                    resp.status()
                )));
            }

            let total_bytes = resp.content_length();
            if let Some(total) = total_bytes {
                if total > MAX_MSYS2_ARCHIVE_BYTES {
                    return Err(AppError::Protocol(
                        "MSYS2 archive exceeds maximum allowed download size".into(),
                    ));
                }
            }
            let mut file = std::fs::File::create(&download_path)
                .map_err(|e| AppError::Protocol(format!("Failed to create temp archive: {e}")))?;
            let mut hasher = Sha256::new();
            let mut downloaded: u64 = 0;
            let mut last_percent: Option<u8> = None;

            let mut stream = resp.bytes_stream();
            while let Some(chunk) = stream.next().await {
                let bytes =
                    chunk.map_err(|e| AppError::Protocol(format!("Download stream error: {e}")))?;
                downloaded = downloaded.saturating_add(bytes.len() as u64);
                if downloaded > MAX_MSYS2_ARCHIVE_BYTES {
                    return Err(AppError::Protocol(
                        "MSYS2 archive exceeded maximum allowed download size".into(),
                    ));
                }
                file.write_all(&bytes)
                    .map_err(|e| AppError::Protocol(format!("Failed writing archive: {e}")))?;
                hasher.update(&bytes);

                let pct = total_bytes.map(|t| {
                    if t == 0 {
                        0
                    } else {
                        ((downloaded.saturating_mul(75)) / t).min(75) as u8
                    }
                });
                if pct != last_percent || total_bytes.is_none() {
                    last_percent = pct;
                    emit_progress(
                        &app,
                        "downloading",
                        downloaded,
                        total_bytes,
                        pct,
                        "Downloading MSYS2 Linux environment...",
                    );
                }
            }
            file.flush()
                .map_err(|e| AppError::Protocol(format!("Failed flushing archive: {e}")))?;
            drop(file);

            emit_progress(
                &app,
                "verifying",
                downloaded,
                total_bytes,
                Some(78),
                "Verifying SHA-256 checksum...",
            );

            let actual_sha = format!("{:x}", hasher.finalize());
            if actual_sha != expected_sha {
                return Err(AppError::Protocol(
                    "SHA-256 checksum mismatch for downloaded MSYS2 archive".into(),
                ));
            }

            emit_progress(
                &app,
                "extracting",
                downloaded,
                total_bytes,
                Some(82),
                "Extracting MSYS2 Linux environment...",
            );

            let app_clone = app.clone();
            let dl_clone = download_path.clone();
            let tmp_clone = tmp_dir.clone();
            let final_clone = final_dir.clone();

            tokio::task::spawn_blocking(move || -> AppResult<()> {
                let out_arg = format!("-o{}", tmp_clone.to_string_lossy());
                let status = std::process::Command::new(&dl_clone)
                    .args(["-y", &out_arg])
                    .creation_flags(CREATE_NO_WINDOW)
                    .status()
                    .map_err(|e| {
                        AppError::Protocol(format!("Failed to execute MSYS2 extractor: {e}"))
                    })?;

                if !status.success() {
                    return Err(AppError::Protocol(format!(
                        "MSYS2 archive extraction failed with exit code {:?}",
                        status.code()
                    )));
                }

                finalize_installation(&app_clone, &tmp_clone, &final_clone)
            })
            .await
            .map_err(|e| AppError::Protocol(format!("Extraction task failed: {e}")))??;

            Ok(())
        }
        .await;

        let _ = std::fs::remove_file(&download_path);
        if result.is_err() {
            let _ = std::fs::remove_dir_all(&tmp_dir);
            if let Err(ref e) = result {
                emit_progress(&app, "error", 0, None, None, e.to_string());
            }
        }
        result?;

        Ok(build_status())
    }

    pub async fn import_offline(
        app: AppHandle,
        state: &AppState,
        archive_path: String,
    ) -> AppResult<LinuxEnvStatus> {
        let _guard = InstallGuard::acquire()?;
        let trimmed = archive_path.trim().to_string();
        if trimmed.is_empty() {
            return Err(AppError::Validation("Archive path cannot be empty".into()));
        }
        let normalized_unc = trimmed.replace('\\', "/");
        if normalized_unc.starts_with("//")
            || normalized_unc.to_ascii_lowercase().starts_with("//?/unc/")
        {
            return Err(AppError::Validation(
                "UNC network paths are not allowed for offline import".into(),
            ));
        }
        let src_path = PathBuf::from(&trimmed);
        if !src_path.is_absolute() {
            return Err(AppError::Validation(
                "Archive path must be an absolute path".into(),
            ));
        }
        let meta = std::fs::symlink_metadata(&src_path).map_err(|_| {
            AppError::Validation("Selected archive file does not exist".into())
        })?;
        if meta.file_type().is_symlink() || !meta.is_file() {
            return Err(AppError::Validation(
                "Selected archive must be a regular local file".into(),
            ));
        }
        if state.is_protected_vault_path(&src_path) {
            return Err(AppError::Validation(
                "Refusing to import archive from protected application vault directory".into(),
            ));
        }

        let final_dir = user_linux_env_dir().ok_or_else(|| {
            AppError::Protocol("Could not resolve %LOCALAPPDATA% directory".into())
        })?;
        let parent_dir = final_dir.parent().ok_or_else(|| {
            AppError::Protocol("Invalid Linux environment directory".into())
        })?;
        let tmp_dir = parent_dir.join("linux-env.tmp");

        let _ = std::fs::remove_dir_all(&tmp_dir);
        std::fs::create_dir_all(&tmp_dir)
            .map_err(|e| AppError::Protocol(format!("Failed to create temp directory: {e}")))?;

        let app_clone = app.clone();
        let tmp_clone = tmp_dir.clone();
        let final_clone = final_dir.clone();

        let result = tokio::task::spawn_blocking(move || -> AppResult<()> {
            emit_progress(
                &app_clone,
                "extracting",
                0,
                None,
                Some(35),
                "Extracting local MSYS2 archive...",
            );

            let lower = src_path.to_string_lossy().to_ascii_lowercase();
            let status = if lower.ends_with(".sfx.exe") {
                let out_arg = format!("-o{}", tmp_clone.to_string_lossy());
                std::process::Command::new(&src_path)
                    .args(["-y", &out_arg])
                    .creation_flags(CREATE_NO_WINDOW)
                    .status()
                    .map_err(|e| {
                        AppError::Protocol(format!("Failed to execute self-extracting archive: {e}"))
                    })?
            } else if lower.ends_with(".zip")
                || lower.ends_with(".tar.xz")
                || lower.ends_with(".tar.zst")
                || lower.ends_with(".tar.gz")
                || lower.ends_with(".tgz")
                || lower.ends_with(".tar")
            {
                // Windows 10/11 built-in bsdtar supports .zip, .tar.xz, .tar.gz, .tar.zst
                std::process::Command::new("tar.exe")
                    .arg("-xf")
                    .arg(&src_path)
                    .arg("-C")
                    .arg(&tmp_clone)
                    .creation_flags(CREATE_NO_WINDOW)
                    .status()
                    .map_err(|e| {
                        AppError::Protocol(format!("Failed to extract archive with tar.exe: {e}"))
                    })?
            } else {
                return Err(AppError::Validation(
                    "Unsupported archive format (expected .sfx.exe, .zip, .tar.xz, .tar.zst, or .tar.gz)".into(),
                ));
            };

            if !status.success() {
                return Err(AppError::Protocol(format!(
                    "Archive extraction failed with exit code {:?}",
                    status.code()
                )));
            }

            finalize_installation(&app_clone, &tmp_clone, &final_clone)
        })
        .await
        .map_err(|e| AppError::Protocol(format!("Import task failed: {e}")))?;

        if let Err(ref e) = result {
            let _ = std::fs::remove_dir_all(&tmp_dir);
            emit_progress(&app, "error", 0, None, None, e.to_string());
        }
        result?;

        Ok(build_status())
    }

    pub async fn uninstall() -> AppResult<LinuxEnvStatus> {
        let _guard = InstallGuard::acquire()?;
        if let Some(dir) = user_linux_env_dir() {
            if let Ok(meta) = std::fs::symlink_metadata(&dir) {
                if meta.file_type().is_symlink() {
                    return Err(AppError::Validation(
                        "Refusing to delete symlinked Linux environment directory".into(),
                    ));
                }
                tokio::task::spawn_blocking(move || std::fs::remove_dir_all(&dir))
                    .await
                    .map_err(|e| AppError::Protocol(format!("Uninstall task failed: {e}")))?
                    .map_err(|e| {
                        AppError::Protocol(format!(
                            "Failed to remove Linux environment (close active MSYS2 tabs first): {e}"
                        ))
                    })?;
            }
        }
        Ok(build_status())
    }
}

#[tauri::command]
pub async fn install_linux_env(
    app: AppHandle,
    state: State<'_, AppState>,
) -> AppResult<LinuxEnvStatus> {
    let _ = state.get_master_key()?;
    #[cfg(windows)]
    {
        win_installer::install_online(app).await
    }
    #[cfg(not(windows))]
    {
        let _ = app;
        Err(AppError::Protocol(
            "Built-in Linux environment is only available on Windows".into(),
        ))
    }
}

#[tauri::command]
pub async fn import_linux_env_archive(
    app: AppHandle,
    state: State<'_, AppState>,
    archive_path: String,
) -> AppResult<LinuxEnvStatus> {
    let _ = state.get_master_key()?;
    #[cfg(windows)]
    {
        win_installer::import_offline(app, &state, archive_path).await
    }
    #[cfg(not(windows))]
    {
        let _ = (app, archive_path);
        Err(AppError::Protocol(
            "Built-in Linux environment is only available on Windows".into(),
        ))
    }
}

#[tauri::command]
pub async fn uninstall_linux_env(state: State<'_, AppState>) -> AppResult<LinuxEnvStatus> {
    let _ = state.get_master_key()?;
    #[cfg(windows)]
    {
        win_installer::uninstall().await
    }
    #[cfg(not(windows))]
    {
        Err(AppError::Protocol(
            "Built-in Linux environment is only available on Windows".into(),
        ))
    }
}
