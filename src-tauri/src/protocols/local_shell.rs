use base64::{engine::general_purpose::STANDARD as B64, Engine};
use portable_pty::{native_pty_system, CommandBuilder, PtySize};
use std::collections::HashMap;
use std::io::{Read, Write};
use std::path::Path;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use tauri::{AppHandle, Emitter};
use tokio::sync::mpsc;
use tokio::sync::RwLock as AsyncRwLock;

#[cfg(windows)]
use crate::commands::linux_env::find_builtin_msys2;
use crate::error::{AppError, AppResult};
use crate::models::{LocalShellOption, SshClosedEvent, SshDataEvent};
use crate::protocols::ssh_terminal::{write_to_log_if_active, SshCommand, SshTerminalHandle};
use crate::state::SharedLogFile;

#[cfg(windows)]
fn decode_wsl_output(bytes: &[u8]) -> String {
    if bytes.len() >= 2 && bytes.iter().skip(1).step_by(2).any(|&b| b == 0) {
        let start = if bytes.starts_with(&[0xFF, 0xFE]) { 2 } else { 0 };
        let u16s: Vec<u16> = bytes[start..]
            .as_chunks::<2>()
            .0
            .iter()
            .map(|&c| u16::from_le_bytes(c))
            .collect();
        String::from_utf16_lossy(&u16s)
    } else {
        String::from_utf8_lossy(bytes).into_owned()
    }
}

#[cfg(windows)]
fn detect_wsl_distros() -> Option<Vec<String>> {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;

    let output = std::process::Command::new("wsl.exe")
        .args(["-l", "-q"])
        .creation_flags(CREATE_NO_WINDOW)
        .output()
        .ok()?;
    if !output.status.success() {
        return None;
    }
    let text = decode_wsl_output(&output.stdout);
    let distros: Vec<String> = text
        .lines()
        .map(|l| l.trim().trim_matches('\0').to_string())
        .filter(|l| {
            !l.is_empty()
                && !l.eq_ignore_ascii_case("docker-desktop")
                && !l.eq_ignore_ascii_case("docker-desktop-data")
        })
        .collect();
    if distros.is_empty() {
        None
    } else {
        Some(distros)
    }
}

#[cfg(windows)]
fn find_git_bash() -> Option<String> {
    let mut candidates = vec![
        r"C:\Program Files\Git\bin\bash.exe".to_string(),
        r"C:\Program Files\Git\usr\bin\bash.exe".to_string(),
        r"C:\Program Files (x86)\Git\bin\bash.exe".to_string(),
    ];
    if let Ok(local_app_data) = std::env::var("LOCALAPPDATA") {
        candidates.push(format!(r"{local_app_data}\Programs\Git\bin\bash.exe"));
    }
    candidates.into_iter().find(|p| Path::new(p).is_file())
}

#[cfg(windows)]
fn find_pwsh() -> Option<String> {
    let candidates = [
        r"C:\Program Files\PowerShell\7\pwsh.exe",
        r"C:\Program Files (x86)\PowerShell\7\pwsh.exe",
    ];
    candidates
        .iter()
        .find(|p| Path::new(p).is_file())
        .map(|s| s.to_string())
}

pub fn detect_local_shells() -> Vec<LocalShellOption> {
    #[cfg(windows)]
    {
        let mut shells = Vec::new();
        if let Some(distros) = detect_wsl_distros() {
            shells.push(LocalShellOption {
                id: "wsl".to_string(),
                label: "WSL (Default)".to_string(),
                command: "wsl.exe".to_string(),
                is_linux_like: true,
            });
            for distro in distros {
                shells.push(LocalShellOption {
                    id: format!("wsl:{distro}"),
                    label: format!("WSL — {distro}"),
                    command: format!("wsl.exe -d {distro}"),
                    is_linux_like: true,
                });
            }
        }
        if let Some(msys2_bash) = find_builtin_msys2() {
            shells.push(LocalShellOption {
                id: "msys2".to_string(),
                label: "Built-in Linux (MSYS2 Bash)".to_string(),
                command: msys2_bash.to_string_lossy().to_string(),
                is_linux_like: true,
            });
        }
        if let Some(git_bash) = find_git_bash() {
            shells.push(LocalShellOption {
                id: "git_bash".to_string(),
                label: "Git Bash".to_string(),
                command: git_bash,
                is_linux_like: true,
            });
        }
        if let Some(pwsh) = find_pwsh() {
            shells.push(LocalShellOption {
                id: "pwsh".to_string(),
                label: "PowerShell 7".to_string(),
                command: pwsh,
                is_linux_like: false,
            });
        }
        shells.push(LocalShellOption {
            id: "powershell".to_string(),
            label: "Windows PowerShell".to_string(),
            command: "powershell.exe".to_string(),
            is_linux_like: false,
        });
        shells.push(LocalShellOption {
            id: "cmd".to_string(),
            label: "Command Prompt (CMD)".to_string(),
            command: "cmd.exe".to_string(),
            is_linux_like: false,
        });
        shells
    }

    #[cfg(not(windows))]
    {
        let mut shells = Vec::new();
        let mut seen = std::collections::HashSet::new();

        if let Ok(env_shell) = std::env::var("SHELL") {
            let trimmed = env_shell.trim().to_string();
            if !trimmed.is_empty() && Path::new(&trimmed).is_file() && seen.insert(trimmed.clone()) {
                let name = Path::new(&trimmed)
                    .file_name()
                    .and_then(|n| n.to_str())
                    .unwrap_or("shell");
                shells.push(LocalShellOption {
                    id: trimmed.clone(),
                    label: format!("{name} (Default)"),
                    command: trimmed,
                    is_linux_like: true,
                });
            }
        }

        for (path, label) in [
            ("/bin/bash", "Bash"),
            ("/bin/zsh", "Zsh"),
            ("/usr/bin/zsh", "Zsh"),
            ("/usr/bin/fish", "Fish"),
            ("/bin/sh", "POSIX sh"),
        ] {
            if Path::new(path).is_file() && seen.insert(path.to_string()) {
                shells.push(LocalShellOption {
                    id: path.to_string(),
                    label: format!("{label} ({path})"),
                    command: path.to_string(),
                    is_linux_like: true,
                });
            }
        }

        shells
    }
}

fn resolve_shell_command(shell_id: &str) -> AppResult<(String, Vec<String>)> {
    let trimmed = shell_id.trim();

    #[cfg(windows)]
    {
        if trimmed.is_empty() || trimmed == "auto" {
            let detected = detect_local_shells();
            if let Some(best) = detected
                .iter()
                .find(|s| s.is_linux_like)
                .or_else(|| detected.first())
            {
                return resolve_shell_command(&best.id);
            }
            return Ok(("powershell.exe".to_string(), vec!["-NoLogo".to_string()]));
        }
        if trimmed == "wsl" {
            return Ok(("wsl.exe".to_string(), Vec::new()));
        }
        if let Some(distro) = trimmed.strip_prefix("wsl:") {
            let installed = detect_wsl_distros().unwrap_or_default();
            if !installed.iter().any(|d| d == distro) {
                return Err(AppError::Validation(format!(
                    "WSL distribution '{distro}' is not installed"
                )));
            }
            return Ok((
                "wsl.exe".to_string(),
                vec!["-d".to_string(), distro.to_string()],
            ));
        }
        if trimmed == "msys2" {
            let path = find_builtin_msys2().ok_or_else(|| {
                AppError::Validation(
                    "Built-in Linux (MSYS2) environment is not installed".into(),
                )
            })?;
            return Ok((
                path.to_string_lossy().to_string(),
                vec!["--login".to_string(), "-i".to_string()],
            ));
        }
        if trimmed == "git_bash" {
            let path = find_git_bash().unwrap_or_else(|| "bash.exe".to_string());
            return Ok((path, vec!["--login".to_string(), "-i".to_string()]));
        }
        if trimmed == "pwsh" {
            let path = find_pwsh().unwrap_or_else(|| "pwsh.exe".to_string());
            return Ok((path, vec!["-NoLogo".to_string()]));
        }
        if trimmed == "powershell" {
            return Ok(("powershell.exe".to_string(), vec!["-NoLogo".to_string()]));
        }
        if trimmed == "cmd" {
            return Ok(("cmd.exe".to_string(), Vec::new()));
        }
        let normalized_unc = trimmed.replace('\\', "/");
        if normalized_unc.starts_with("//") || normalized_unc.to_ascii_lowercase().starts_with("//?/unc/") {
            return Err(AppError::Validation(
                "Custom shell path cannot be a UNC network path".into(),
            ));
        }
        let custom_path = Path::new(trimmed);
        if !custom_path.is_absolute() || !custom_path.is_file() {
            return Err(AppError::Validation(
                "Custom shell must be an absolute path to an existing executable".into(),
            ));
        }
        Ok((trimmed.to_string(), Vec::new()))
    }

    #[cfg(not(windows))]
    {
        if trimmed.is_empty() || trimmed == "auto" {
            if let Ok(env_shell) = std::env::var("SHELL") {
                if !env_shell.trim().is_empty() && Path::new(env_shell.trim()).is_file() {
                    return Ok((env_shell.trim().to_string(), vec!["-l".to_string()]));
                }
            }
            if Path::new("/bin/bash").is_file() {
                return Ok(("/bin/bash".to_string(), vec!["-l".to_string()]));
            }
            return Ok(("/bin/sh".to_string(), Vec::new()));
        }
        let normalized_unc = trimmed.replace('\\', "/");
        if normalized_unc.starts_with("//") || normalized_unc.to_ascii_lowercase().starts_with("//?/unc/") {
            return Err(AppError::Validation(
                "Custom shell path cannot be a UNC network path".into(),
            ));
        }
        let custom_path = Path::new(trimmed);
        if !custom_path.is_absolute() || !custom_path.is_file() {
            return Err(AppError::Validation(
                "Custom shell must be an absolute path to an existing executable".into(),
            ));
        }
        Ok((trimmed.to_string(), Vec::new()))
    }
}

#[cfg(windows)]
fn ensure_msys2_default_aliases(bash_path: &Path) {
    // Expected layout: <msys_root>\usr\bin\bash.exe
    let Some(msys_root) = bash_path
        .parent()
        .and_then(|p| p.parent())
        .and_then(|p| p.parent())
    else {
        return;
    };
    let profile_d = msys_root.join("etc").join("profile.d");
    let (Ok(canon_root), Ok(canon_profile_d)) = (
        std::fs::canonicalize(msys_root),
        std::fs::canonicalize(&profile_d),
    ) else {
        return;
    };
    if !canon_profile_d.is_dir() || !canon_profile_d.starts_with(&canon_root) {
        return;
    }
    let alias_file = canon_profile_d.join("cd-remote-aliases.sh");
    if std::fs::symlink_metadata(&alias_file).is_ok() {
        return;
    }
    let script = "# Default Linux-style aliases provided by CD Remote\n\
alias ls='ls --color=auto'\n\
alias ll='ls -alF --color=auto'\n\
alias la='ls -A --color=auto'\n\
alias l='ls -CF --color=auto'\n\
alias grep='grep --color=auto'\n";
    if let Ok(mut file) = std::fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(&alias_file)
    {
        let _ = file.write_all(script.as_bytes());
    }
}

#[allow(clippy::too_many_arguments)]
pub fn spawn_local_shell(
    app: AppHandle,
    tab_id: String,
    shell_id: &str,
    initial_dir: Option<&str>,
    cols: u32,
    rows: u32,
    terminals_map: Arc<AsyncRwLock<HashMap<String, SshTerminalHandle>>>,
    log_files: Arc<AsyncRwLock<HashMap<String, SharedLogFile>>>,
    tokio_handle: tokio::runtime::Handle,
) -> AppResult<SshTerminalHandle> {
    let (program, args) = resolve_shell_command(shell_id)?;
    let pty_system = native_pty_system();

    let pair = pty_system
        .openpty(PtySize {
            rows: rows.clamp(5, 500) as u16,
            cols: cols.clamp(10, 500) as u16,
            pixel_width: 0,
            pixel_height: 0,
        })
        .map_err(|e| AppError::Protocol(format!("Failed to open local PTY: {e}")))?;

    let mut cmd = CommandBuilder::new(&program);
    for arg in &args {
        cmd.arg(arg);
    }
    cmd.env("TERM", "xterm-256color");
    cmd.env("COLORTERM", "truecolor");

    #[cfg(windows)]
    {
        let is_msys2 = shell_id.trim() == "msys2"
            || find_builtin_msys2()
                .map(|p| p.to_string_lossy().eq_ignore_ascii_case(&program))
                .unwrap_or(false);
        if is_msys2 {
            ensure_msys2_default_aliases(Path::new(&program));
            cmd.env("MSYSTEM", "MSYS");
            cmd.env("MSYS2_PATH_TYPE", "inherit");
            cmd.env("CHERE_INVOKING", "1");
        }
    }

    if let Some(dir) = initial_dir.map(str::trim).filter(|d| !d.is_empty()) {
        // Reject UNC paths (including mixed-slash variants like \/ or /\) to avoid unintended outbound SMB/NTLM connections
        if dir.replace('\\', "/").starts_with("//") {
            return Err(AppError::Validation(
                "Network UNC paths are not allowed as local shell initial directory".into(),
            ));
        }
        if Path::new(dir).is_dir() {
            cmd.cwd(dir);
        }
    } else if let Some(home) = dirs::home_dir() {
        cmd.cwd(home);
    }

    let mut child = pair
        .slave
        .spawn_command(cmd)
        .map_err(|e| AppError::Protocol(format!("Failed to launch '{program}': {e}")))?;

    // Drop slave handle in parent so EOF propagates when child exits
    drop(pair.slave);

    let mut reader = pair
        .master
        .try_clone_reader()
        .map_err(|e| AppError::Protocol(format!("Failed to clone PTY reader: {e}")))?;
    let mut writer = pair
        .master
        .take_writer()
        .map_err(|e| AppError::Protocol(format!("Failed to acquire PTY writer: {e}")))?;
    let master = pair.master;

    let mut killer = child.clone_killer();
    let (tx, mut rx) = mpsc::unbounded_channel::<SshCommand>();
    let tx_identity = tx.clone();
    let watcher_tx = tx.clone();
    let silent_close = Arc::new(AtomicBool::new(false));

    // Watcher thread: on Windows ConPTY (especially MSYS2/Cygwin bash), reader.read() can stay
    // blocked even after the shell process exits until the PTY master handle is dropped.
    // Waiting on the child process guarantees we close the PTY promptly when the user runs `exit`.
    std::thread::spawn(move || {
        let _ = child.wait();
        std::thread::sleep(std::time::Duration::from_millis(50));
        let _ = watcher_tx.send(SshCommand::Close { silent: false });
    });

    // Blocking reader thread: streams PTY output to frontend & active log file
    let reader_app = app.clone();
    let reader_tab_id = tab_id.clone();
    let reader_terminals = terminals_map.clone();
    let reader_logs = log_files.clone();
    let reader_silent = silent_close.clone();
    let reader_rt = tokio_handle;

    std::thread::spawn(move || {
        let mut buf = [0u8; 4096];
        loop {
            match reader.read(&mut buf) {
                Ok(0) => break,
                Ok(n) => {
                    let chunk = buf[..n].to_vec();
                    let _ = reader_app.emit(
                        "ssh-data",
                        SshDataEvent {
                            tab_id: reader_tab_id.clone(),
                            data_b64: B64.encode(&chunk),
                        },
                    );
                    // Only enter async log path when a log file is actually active for this tab
                    let has_log = reader_logs
                        .try_read()
                        .map(|g| g.contains_key(&reader_tab_id))
                        .unwrap_or(true);
                    if has_log {
                        reader_rt.block_on(write_to_log_if_active(
                            &reader_logs,
                            &reader_tab_id,
                            &chunk,
                        ));
                    }
                }
                Err(_) => break,
            }
        }

        if !reader_silent.load(Ordering::Relaxed) {
            let _ = reader_app.emit(
                "ssh-closed",
                SshClosedEvent {
                    tab_id: reader_tab_id.clone(),
                    reason: "Local shell exited".into(),
                },
            );
            reader_rt.block_on(async {
                let mut terms = reader_terminals.write().await;
                if let Some(current) = terms.get(&reader_tab_id) {
                    if current.tx.same_channel(&tx_identity) {
                        terms.remove(&reader_tab_id);
                    }
                }
                drop(terms);
                reader_logs.write().await.remove(&reader_tab_id);
            });
        }
    });

    // Blocking command thread: handles Write, Resize, and Close
    let cmd_silent = silent_close;
    std::thread::spawn(move || {
        while let Some(command) = rx.blocking_recv() {
            match command {
                SshCommand::Write(bytes) => {
                    if writer.write_all(&bytes).is_err() || writer.flush().is_err() {
                        break;
                    }
                }
                SshCommand::Resize { cols, rows } => {
                    let _ = master.resize(PtySize {
                        rows: rows.clamp(5, 500) as u16,
                        cols: cols.clamp(10, 500) as u16,
                        pixel_width: 0,
                        pixel_height: 0,
                    });
                }
                SshCommand::Close { silent } => {
                    if silent {
                        cmd_silent.store(true, Ordering::Relaxed);
                    }
                    let _ = killer.kill();
                    break;
                }
            }
        }
        let _ = killer.kill();
        drop(writer);
        drop(master);
    });

    Ok(SshTerminalHandle { tx })
}
