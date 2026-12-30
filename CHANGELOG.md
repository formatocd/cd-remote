# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.9.0] - 2026-12-30

### Added
- **Security Policy, Outbound Traffic Transparency & Release Checksums:**
  - Added [SECURITY.md](SECURITY.md) with responsible disclosure guidelines, supported versions, and a full technical overview of the local vault security architecture (SQLite, AES-256-GCM, Argon2id, DEK/KEK, recovery key, TOFU, and FTPS).
  - Documented all optional outbound network traffic (`api.github.com` update checks and on-demand Windows MSYS2 download/offline import), SHA-256 release integrity verification, and third-party open-source licenses in `README.md`.
  - Added an automated `generate-checksums` job in `.github/workflows/release.yml` to publish `SHA256SUMS.txt` alongside every GitHub Release.
- **High-Volume Session Tree Performance & Bulk Operations (40–100+ Sessions):**
  - Refactored `Sidebar.tsx` with O(N) precomputed tree maps, `@tanstack/react-virtual` virtualization, and `requestAnimationFrame`-throttled drag & drop (including multi-item drag & drop).
  - Upgraded sidebar search to filter instantaneously by **name, host, username, protocol, and folder path** while keeping the relevant folder hierarchy visible and auto-expanded.
  - Added live **active/open session indicators** (status dots and multi-tab `×N` badges on sessions, plus active dots on collapsed folders containing open tabs).
  - Added atomic transactional SQLite bulk commands (`bulk_move_tree_items`, `bulk_clone_sessions`, `bulk_delete_tree_items`, `bulk_update_icon_color`) and **Move to folder…** / **Clone selected sessions** actions.
- **Network Drop Resilience (SSH & SFTP Transfers):**
  - Added configurable **SSH keepalive interval** (global setting in **Settings → SSH Terminal**, default `30 s`, `0` = disabled, plus optional per-session override for SSH/SFTP sessions) applied to both `russh` terminal and SFTP connections with aligned `keepalive_max` and `inactivity_timeout`.
  - Added a non-destructive **quick-reconnect banner** on dropped SSH tabs with a **Reconnect** button and `Ctrl+Shift+R` shortcut, preserving terminal history, paired with automatic **SFTP sidebar reconnection and directory resynchronization** when SSH recovers.
  - Hardened SFTP transfer retry: failed transfers now preserve partial progress and validate the actual destination file size (`compute_safe_resume_offset`) before resuming to prevent gaps or partial file corruption.
- **Configurable External Editor File Size Limit:**
  - Added **Max file size for external editor (MiB)** under **Settings → General → External Editor** (`1–100 MiB`, default `10 MiB`), with a pre-open confirmation prompt for files above `10 MiB` while keeping the built-in CodeMirror 6 editor protected at `2 MiB`.
  - Replaced full-file in-memory comparison in the external editor file watcher with **streaming SHA-256 hashing** (`sha2`).
- **Guided Encrypted Backup Restoration & Automated Tests:**
  - Enhanced **Import / Export → Import** with a post-decryption **backup summary** (folders, sessions, credentials, encryption badge), bulk conflict resolution actions, and an explicit **Merge vs Replace current vault** mode selector (with mandatory confirmation checkbox and atomic SQLite replacement preserving master password, recovery key, known hosts, and settings).
  - Added automated roundtrip tests in `portability.rs` covering encrypted export → preview → merge & replace restoration with credential re-encryption.

### Fixed
- **Linux (WebKitGTK / Wayland) `<select>` and `<input type="number">` Dark-Mode Rendering:**
  - Synchronized `color-scheme` (`light` / `dark`) in `src/index.css` and normalized `<input type="number">` spinner appearance to eliminate white spinner boxes on WebKitGTK.
  - Built a reusable, accessible, portal-rendered `CustomSelect` component with full keyboard navigation and migrated all 23 `<select>` controls across the application for consistent rendering on Windows, macOS, and Linux.
- **UI & Settings Polish:**
  - Made local and remote file explorer error banners dismissible (`×`) and auto-cleared stale errors on retry; fixed numeric Settings inputs inserting a leading `0` when cleared during editing.

### Changed
- **Dependencies:** Updated compatible frontend (`@tanstack/react-virtual`) and Rust (`cargo update`) dependencies.

### Security
- **Pre-Release Audit Hardening:** Fixed private credential cloning in `bulk_clone_sessions_in_db` so cloned sessions always receive independent private credential rows; hardened `release.yml` checksum generation with NUL-delimited `xargs -0 -r sha256sum --`; enforced upfront `0o600` temp file creation (`precreate_restricted_temp_file`) across all remote editor commands; and added backup `app` identifier validation and keepalive clamping during import.

## [1.8.0] - 2026-12-28

### Added
- **FileZilla-Style Keyboard Shortcuts & File Explorer Navigation:**
  - Added full keyboard navigation and multi-selection across Local/Remote file explorers and the SSH SFTP sidebar: `Home`/`End` (and `Shift+Home`/`Shift+End`), `Shift+Up`/`Shift+Down`, `Ctrl+Up`/`Ctrl+Down` (focus movement without changing selection), `Ctrl+Space` (toggle item selection), `Ctrl+A`, and **type-ahead filename search** (typing jumps to matching prefixes; repeating the same letter cycles through matches).
  - **`Enter`** now transfers selected files (or opens a single selected folder), while **`F5`** remains Refresh.
  - **Cross-Pane Move (`F6`):** Transfers selected files or folders and safely deletes source files and empty source directories only after successful completion (with context menu entries and a `Move` badge in the queue).
  - **Multi-File Properties & Permissions (`Alt+Enter`):** Opens the Properties / POSIX `chmod` modal for single or multiple selected entries, focusing the octal input and confirming with `Enter`.
  - **Modal Keyboard Ergonomics:** `Enter` confirms deletion in `ConfirmDeleteModal`, `Escape` cancels/closes all file modals, and closing any modal automatically restores keyboard focus to the active file pane.
- **Detachable Tabs (Multi-Window):**
  - Detach any open SSH, local terminal, or SFTP/FTP tab into its own window via the tab right-click menu (**Detach to new window**) or by dragging the tab downward out of the tab bar — keeping live PTY sessions (with xterm buffer snapshot), SFTP/FTP connections, paths, and companion SFTP sidebars alive without reconnecting.
  - Added a **Dock to main window** button in detached windows to seamlessly re-attach tabs back to the main window.
- **Transfer Queue Enhancements:**
  - Added keyboard focus, navigation, multi-selection (`Up`/`Down`, `Shift+Up/Down`, `Home`/`End`, `Ctrl+A`, `Ctrl+Space`), **`Delete`** to remove selected transfers (`remove_transfers`), right-click context menu (pause, resume, retry, cancel, remove, clear finished), and newest-first display ordering.
- **Per-Terminal Font Zoom:**
  - Adjust font size per terminal tab (`8–36 px`) using **`Ctrl + Mouse Wheel`** without altering global settings or triggering WebView zoom, reset with **`Ctrl + 0`**, and preserve zoom across tab detach/re-attach.
- **MSYS2 Default Shell Aliases:**
  - Automatically creates `/etc/profile.d/cd-remote-aliases.sh` on first MSYS2 launch (if not already present) providing `ll`, `la`, `l`, `ls --color=auto`, and `grep --color=auto`.

### Changed
- **App Logo & Taskbar Icon:** Replaced the outer rounded-square background in `app-icon.svg` and `AppLogo.tsx` with a full-bleed circular badge and scaled inner transfer arrows so the icon renders larger and crisper in the OS taskbar, and regenerated all platform icon assets.
- **Dependencies:** Updated compatible frontend (`pnpm update`) and Rust (`cargo update`) packages, and upgraded `rusqlite` (`0.41`), `russh` (`0.65`), and `quick-xml` (`0.41`) to resolve all `cargo audit` security advisories.

### Fixed
- **Transfer Queue Conflict Skip & Partial File Cleanup:** Skipping a file during conflict resolution now records the transfer as **`Skipped`** instead of `100% Completed`, and cancelling an active upload or download now removes the partial destination file.
- **Multiline Paste in Local MSYS2 / ConPTY Terminals:** Normalized multiline paste line endings to LF (`\n`) (preserving Bracketed Paste sequences when active) for local shells so Windows ConPTY no longer emits extra empty prompts per line; prevented duplicate paste on `Ctrl+Shift+V`; ignored trailing newline in line count; and added `Escape` dismissal to the multiline paste modal.

### Security
- **Multi-Window & Move Hardening:** Enforced unlocked-vault checks (`get_master_key()`) and strict `detached-*` label validation on all detached-window commands; made detached payload claims one-shot and scrubbed `detached_tabs` and `attachState.runtimeAuth` on vault lock/shutdown with cross-window lock synchronization; enforced `validate_deletable_path`, `is_ancestor_of_protected_vault`, and top-level symlink protection on Move (`F6`) uploads; and hardened MSYS2 alias creation with canonical path containment and `create_new(true)`.

## [1.7.0] - 2026-12-17

### Added
- **Application Update Checker (#35):**
  - Automatically checks GitHub Releases (`formatocd/cd-remote`) on startup (configurable under **Settings → General → Updates**) and displays a subtle indicator badge on the Help/About button when a newer version is available.
  - Added a manual **Check for updates** button, live status feedback, and a direct **Download** link to the latest GitHub Release next to the version in the **About** modal.
- **Vault Recovery Key & Emergency Kit (#35):**
  - Migrated Master Password vault encryption to a **DEK/KEK (key wrapping)** architecture while remaining 100% backwards-compatible with existing v1.6.x vaults.
  - Setting up Master Password mode (new vault, JSON restore, or migration from Transparent mode) now generates a 160-bit alphanumeric **Recovery Key** (`XXXX-XXXX-…`, 8 blocks of 4 unambiguous characters) shown once with **Copy**, **Save emergency kit (`.txt`)**, and mandatory confirmation.
  - Added **Vault Recovery Key** management under **Settings → Vault Security** to generate a recovery key on existing vaults or regenerate (rotate) an active key.
  - Added a **Recover with recovery key** flow in the Unlock screen (supporting manual entry or loading the `.txt` emergency kit) to reset the master password without losing stored credentials.

### Fixed
- **Multiline paste in SSH and local terminals (#35):** Routed pasted text (both single-line and confirmed multiline paste) through `xterm.js`'s `term.paste()` so Windows CRLF (`\r\n`) line endings are normalized to `\r` (preventing extra blank lines) and **Bracketed Paste Mode** (`\x1b[200~`…`\x1b[201~`) is honored to prevent cascading auto-indentation in editors such as `vim` and `nano`.

### Changed
- **Dependencies:** Updated compatible frontend and Rust dependencies (`tauri 2.13.1`, `tauri-plugin-dialog 2.9.0`, `rustls 0.23.49`, `@tauri-apps/*`, `@codemirror/*`, `@tanstack/react-virtual`), and upgraded `i18next` (`27.x`), `react-i18next` (`18.x`), and `vitest` (`4.x`) to resolve all `pnpm audit` advisories.

### Security
- **Key Material & Update Check Hardening:** Constructed `MasterKey` buffers in-place and wrapped temporary passwords, recovery keys, and normalized inputs in `Zeroizing`; redacted `generated_recovery_key` in `SecurityStatus`'s `Debug` implementation and stripped it from frontend store state; enforced strict URL prefix/control-character validation and a 1 MiB response cap on update checks; and enforced `0o600` file permissions on Unix when overwriting backup/emergency kit files.

## [1.6.1] - 2026-12-17

### Fixed
- **Terminal last line cut off:** SSH and local terminals no longer calculate one row (or column) too many, which left the bottom line partially hidden when output filled the screen.

### Changed
- **Terminal bottom margin:** Halved the space below SSH and local terminals.

## [1.6.0] - 2026-12-16

### Added
- **Optional Built-in MSYS2 Linux Terminal on Windows (#29):**
  - Added an optional **Linux Terminal Environment (MSYS2)** page to the Windows NSIS installer (localized in EN, ES, IT, FR, DE) that downloads, verifies (SHA-256), extracts, and initializes a self-contained MSYS2 Bash environment (`bash`, `curl`, `grep`, `awk`, `sed`, `tar`, GNU coreutils) without requiring WSL or Git Bash.
  - Added a **Linux Terminal** option in the Local Terminal selector on Windows; selecting it before MSYS2 is installed displays an inline installer with live progress bar, SHA-256 verification, and offline archive import (`.sfx.exe`, `.zip`, `.tar.xz`, `.tar.zst`, `.tar.gz`), blocking session creation until installation completes and disappearing automatically once ready.
  - Automatic detection of the installed MSYS2 environment (`%LOCALAPPDATA%` or app installation directory) with `MSYSTEM=MSYS`, `MSYS2_PATH_TYPE=inherit`, and `CHERE_INVOKING=1` so initial directories work cleanly.
- **Session & Tab Management Improvements (#30):**
  - **Already-open session guard (configurable):** Opening a session that is already open (from the sessions tree, Command Palette, or Home recent sessions) now defaults to prompting whether to activate the existing tab or open a duplicate, and can be configured in **Settings → General → Sessions & Tabs** to *Ask*, *Activate existing tab*, or *Always open duplicate*.
  - **Sessions tree context menu:** Added **Duplicate tab** for sessions that already have an open tab, and renamed cloning a saved connection to **Clone connection** (using the standard creation modal title).
  - **Duplicate active tab shortcut (`Ctrl+Shift+D`):** Global shortcut (works even when focus is inside `xterm.js`) with a configurable confirmation prompt in Settings.
  - **Tab right-click context menu:** Right-click any open tab to **Rename tab** (temporary per-tab display label reflected in the tab bar and Command Palette), **Duplicate tab**, **Close tab**, or **Close other tabs**.
  - **Hidden tabs overflow dropdown (configurable):** Displays a `+N` dropdown button at the end of the tab bar whenever open tabs exceed the available width, listing off-screen tabs and smoothly scrolling selected tabs into view.
  - **Configurable terminal mouse paste:** Paste into SSH and local terminals using **Right-click** *(default)*, **Middle-click**, or **Disabled** under **Settings → SSH Terminal**, reusing the multiline paste confirmation guard.

### Fixed
- **Local Linux Terminal `exit` on Windows ConPTY:** Added a child-process watcher thread in `local_shell.rs` so typing `exit` in MSYS2 Bash closes the PTY master handle promptly and disconnects the session instead of hanging after printing `logout`.

### Security
- **MSYS2 Installer & Offline Import Hardening:** Enforced unlocked-vault checks on all `linux_env` IPC commands; enforced HTTPS-only (`https_only(true)` / `--proto =https --tlsv1.2`), connection/transfer timeouts, 4 KiB checksum and 256 MiB archive download caps; rejected UNC, relative, symlinked, vault-protected, and non-archive paths on offline import; verified extracted `bash.exe` is not a symlink and remains inside the extraction root; prevented symlink deletion on uninstall; and cleared `pendingDuplicateSession` (including transient auth) when locking the vault.

## [1.5.1] - 2026-12-10

### Fixed
- **SSH/SFTP password login on firewalls:** try `keyboard-interactive` first (as OpenSSH does), then the `password` method.
- **SSH/SFTP login notices:** servers that require accepting a notice (`yes/no`) now show it; the acceptance is remembered per server while the text is unchanged.
- **SSH/SFTP with older appliances (e.g. F5):** also offer `ecdh-sha2-nistp256/384/521` key exchange and `hmac-sha1`, at the lowest priority.

## [1.5.0] - 2026-12-09

### Added
- **Multi-Vault & Configurable Vault Location (`.cdrv`):** Create new vaults anywhere on disk, open existing `.cdrv`/`.db` vaults, move the active vault cleanly (with optional removal of the previous file), switch between recent vaults from Settings or the Unlock screen, and recover gracefully when a configured external vault is missing on startup. Mode B (Transparent) keys are now isolated per vault inside `app_data_dir/keys/<vault_id>.key` with seamless legacy `vault.key` fallback.
- **4-Step First-Launch Setup Wizard:** Guided onboarding split into Language, Vault location & security mode, Master Password (Mode A only), and Appearance & Terminal preferences (live theme, copy-on-select, terminal presets, font family/size, and live preview).
- **Remote File Editing (Dual Mode):** Built-in lightweight syntax-highlighted editor (CodeMirror 6) with `Ctrl+S` direct save, plus *Open in External Editor* with automatic change detection and upload on save.
- **Recursive Remote Delete & Explorer Productivity:** Safe recursive directory deletion for SFTP and FTP/FTPS (depth and entry caps, root/child symlink protection, explicit confirmation), create empty file (local and remote), copy path, back/forward directory history, and instant file table filter (`Ctrl+F`).
- **SSH Agent & FTPS Client Certificates (mTLS):** Native OS SSH Agent authentication (`SSH_AUTH_SOCK`, Windows OpenSSH Named Pipe / Pageant) for SSH and SFTP, plus encrypted client TLS certificate/key support (`AuthType::TlsCert`) for FTPS.
- **Terminal Search & Command Palette:** In-terminal search bar (`@xterm/addon-search`, `Ctrl+Shift+F`) and keyboard-first Command Palette (`Ctrl+K`) for switching tabs, launching saved sessions, and running quick actions.
- **Expanded External Importers:** Added auto-detected parsers for **FileZilla** (`sitemanager.xml`), **WinSCP** (`.ini`), **OpenSSH** (`~/.ssh/config`), and **PuTTY** (`.reg`), alongside MobaXterm and Devolutions RDM.
- **Password Strength Indicator:** Visual strength meter when setting Master Passwords and encrypted backup passwords.

### Security & Reliability
- **Single-File SQLite Journal Mode (`DELETE`):** Migrated vaults from WAL to atomic single-file `DELETE` mode (with automatic `wal_checkpoint(TRUNCATE)`) to prevent corruption in cloud-synced folders (OneDrive/Dropbox/Syncthing) and removable drives.
- **External Editor Hardening:** Replaced Windows `cmd /C start` with direct `notepad.exe` and macOS `open` with `open -t` to prevent accidental execution of downloaded remote scripts/executables; stored `external_editor_command` locally per device (`vault_config.json`) instead of inside portable vaults; moved temp edit directory to user cache with `0o700`/`0o600` upfront permissions and symlink guards in the file watcher.
- **Vault & Path Protection Hardening:** Extended `is_protected_vault_path` to cover active external vaults, nested non-existent paths, recursive deletion of parent directories, and transfer download targets; enforced unlocked-vault check on `update_app_config` (post-init) and `remove_recent_vault`; required `verification_hash` in Transparent mode; rejected UNC custom shell paths; added `MAX_BACKUP_FILE_BYTES` and moved Argon2id outside SQLite locks in `setup_from_json`; prevented UTF-8 byte-index panic in PuTTY importer; wrapped serialized secrets in `Zeroizing`; and omitted `PASS`/`ACCT`/`ADAT` from FTP console arrow-up history.

## [1.4.0] - 2026-12-05

### Added
- **External Session Importer (MobaXterm & Devolutions RDM):** Import connections directly from MobaXterm (`.mxtsessions`) and Devolutions Remote Desktop Manager (unencrypted `.rdm` XML and `.json`) inside the Import / Export modal. Includes automatic format detection, editable root import folder (`MobaXterm_Import` / `RDM_Import`), collapsible summary of skipped unsupported protocols (RDP, VNC, Telnet, etc.), inline reusable credential creation with one-click bulk apply, and per-connection credential assignment (Exclusive with auto-filled editable username, Reusable, or None).
- **Multilingual HTML User Manual (`docs/manual.html`):** Comprehensive 13-chapter user manual in all 5 supported languages (Spanish, English, Italian, French, and German) with live search, light/dark mode, print/PDF styling, and vector UI captures.

### Security & Reliability
- **Recursive Transfer DoS & Symlink Protection:** Enforced maximum recursion depth (64) and expanded item cap (50,000), skipped symlinks during recursive directory expansion, and switched remote directory creation to non-blocking `tokio::fs::create_dir_all`.
- **Consistent Path Guards (`app_data_dir` & Symlinks):** Blocked reading or writing inside `app_data_dir` (`vault.key`, `cd-remote.db`) and rejected symlinks in backup file I/O (`read_backup_file`, `write_backup_file`) and local filesystem mutations (`local_rename`, `local_delete`).
- **Windows Remote Filename & UNC Hardening:** Rejected Windows NTFS Alternate Data Streams (`:`), control characters, trailing dots/spaces, and reserved DOS device names (`CON`, `PRN`, `AUX`, `NUL`, `COM1`–`COM9`, `LPT1`–`LPT9`) on remote entries, plus mixed-slash UNC paths (`\/`, `/\`) in local shells.
- **Import IPC Bounds & Secret Zeroization:** Added 50 MiB IPC size cap and recursion depth guards on import commands, wrapped serialized credential payloads in `Zeroizing`, and redacted `Debug` output on secret-bearing structs.
- **React Lifecycle & Error Handling:** Cancelled `requestAnimationFrame` callbacks on unmount in `SshTerminalWorkspace`, added unmount guard in `SshSftpSidebarPanel`, and hardened `useAppStore` initialization and config normalization.

## [1.3.0] - 2026-12-02

### Added
- **Swappable SFTP Sidebar Panel:** Connected SSH terminals can toggle an integrated SFTP file browser directly in the left sidebar (switching cleanly between **Sessions** and **SFTP** with a resizable width handle). Opens on demand, preserves connections while switching views/tabs, supports OS drag-and-drop uploads, file picker uploads, folder-picker downloads (remembering the last destination), file actions (`mkdir`, `rename`, `delete`, `chmod`), mini active-transfer progress, and one-click pop-out to a full SFTP tab.
- **Follow Terminal Folder & Sync Button:** Automatic remote directory synchronization for SSH terminals using OSC 7, window title (`OSC 0/2`), and standard shell prompt fallback (including `~` and `~/...` expansion), paired with a manual **Sync with terminal** button.
- **Open SFTP Button in SSH Terminals:** Added an **Open SFTP** action button in connected SSH terminal status bars (mirroring **Open SSH Terminal** in SFTP tabs) to launch a full dual-pane SFTP tab reusing the active session's host, credentials, and detected directory.
- **Known Hosts Manager in Settings:** Added a **Known Hosts (SSH / SFTP)** section under **Settings → Vault Security** to inspect saved server host keys (`host:port`, key type, SHA-256 fingerprint) and delete individual or all entries with confirmation.

### Fixed
- **Auto-Close Cancelled Initial Connections:** Cancelling the host-key verification modal (`HostKeyModal`) or authentication prompt (`AuthPromptModal`) on a fresh SSH, SFTP, or FTP connection now automatically closes the empty tab (or SFTP sidebar panel) instead of leaving it stuck in a disconnected state.
- **Sidebar Lifecycle & Race Conditions:** Prevented `Ctrl + B` sidebar toggling from unmounting active SFTP sidebar connections, added request-ordering and unmount guards in `SshSftpSidebarPanel`, refreshed directory listings after partial multi-delete errors, debounced prompt-line fallback parsing, and added confirmation and error handling in `SettingsModal`.

### Security
- **Vault-Lock Enforcement on Remote & Transfer Commands:** Enforced an unlocked vault (`get_master_key()`) across all `remote_*` (SFTP/FTP) and `transfer` IPC commands, matching SSH and local filesystem commands.
- **SSH Initial `cd` & Terminal CWD Hardening:** Added `--` end-of-options separator in `build_initial_cd_command` (`cd -- '...'`) to prevent option injection on paths starting with `-`, and rejected control characters and `..` traversal segments in OSC 7 / title / prompt CWD parsers.
- **Plaintext Auth Scrubbing on Lock & Scoped OS Drop Target:** Cleared transient `runtimeAuth` / `transientAuth` passwords from Zustand store memory when locking the vault, and restricted `SshSftpSidebarPanel` OS drag-and-drop handling to drops inside the panel's bounding box (preventing accidental terminal drops and Split View double-uploads).

## [1.2.0] - 2026-11-28

### Added
- **Local Terminal Sessions (`local_shell`):** Create local terminal sessions directly from the SSH Session modal (Remote SSH vs. Local toggle), powered by `portable-pty`. Automatically detects WSL distributions, Git Bash, PowerShell 7, Windows PowerShell, and CMD on Windows (and `$SHELL`/Bash/Zsh/Fish on Linux/macOS), with an *"Automatic (Linux preferred)"* mode and optional custom shell path.
- **Independent Terminal Color Schemes:** Decoupled terminal colors from the app's Light/Dark theme. Added 10 built-in presets (*Dark (Zinc)*, *Light*, *Dracula*, *Monokai*, *Nord*, *Solarized Dark/Light*, *Gruvbox Dark*, *Tokyo Night*, *Retro Green*) plus a Custom mode (background, text, and cursor color pickers) with live preview in Settings.
- **Connections Tree Multi-Selection & Folder-Aware Creation:** Support for `Ctrl`/`Cmd` + click and `Shift` + click multi-selection in the sidebar tree with a bulk context menu (icon color, connect, delete). Selecting a single folder pre-selects it for the header creation buttons (*New Folder*, *New Transfer*, *New SSH*), while expanding/collapsing requires double-click or clicking the chevron.
- **Hidden Files Toggle in FTP/SFTP Explorers:** Hidden files and folders (dotfiles and Windows `FILE_ATTRIBUTE_HIDDEN` entries) are now hidden by default in both Local and Remote panels (list and directory tree), with an independent show/hide toggle button per panel and FTP `LIST -a` fallback.
- **Tab Switching Shortcut:** Added `Ctrl + Tab` / `Ctrl + Shift + Tab` to cycle through open tabs even when focus is inside an SSH or local terminal.

### Changed
- **Tabbed Settings Modal:** Reorganized Settings into three tabs: **General** (*Appearance & Language* + *Transfers*), **SSH Terminal**, and **Vault Security**.
- **Inactive Tab Contrast:** Improved text and background contrast of inactive tabs in both Light and Dark themes.
- **Build Chunking:** Raised Vite `chunkSizeWarningLimit` to accommodate `@xterm/xterm` alongside existing manual vendor chunks.

### Fixed
- **Split-View OS Drag & Drop:** Prevented duplicate uploads when two transfer tabs are visible side-by-side by restricting OS drag-and-drop handling to the focused pane.
- **Local PTY Lifecycle:** Fixed stale terminal removal race (`same_channel`), leaked log file handles on natural exit, unreaped child processes (`child.wait()`), and blocking PTY/WSL detection on async workers (`spawn_blocking`).

### Security
- **Vault-Lock Enforcement:** Required an unlocked vault across local shell, local filesystem, backup read, SSH logging/input, and known-hosts IPC commands.
- **Local Shell & Log Hardening:** Validated `wsl:<distro>` against installed distros, required absolute existing executable paths for custom shells, rejected UNC `initial_dir` paths (preventing NTLM leaks on Windows), and blocked `ssh_start_log` from overwriting symlinks or files inside `app_data_dir`.
- **FTP & Local FS Hardening:** Added `validate_ftp_arg` CRLF/NUL checks to `stat`, `exists_info`, `upload_file`, and `download_file`; expanded FTP log redaction to `PASS`/`ACCT`/`ADAT`; hardened `local_delete` against `.`, relative paths, and `\\?\UNC\` roots; normalized SSH `known_hosts` hostnames to lowercase; and enforced `0o600` on Unix backup files.

## [1.1.1] - 2026-11-25

### Added
- **Inline Quick Connect Bar:** Inline quick-connect bar below the toolbar with protocol selector (`SFTP`, `FTP`, `FTPS`, `SSH`), host, username, password, port, a wide recent-connections dropdown (persisted without passwords), and one-click *"Save to connections tree"* (`BookmarkPlus`) both on the bar and on each history entry.
- **Native Save/Open Dialogs for Backups:** Export now opens the native *"Save As..."* dialog (suggested filename `cd-remote-backup-YYYY-MM-DD.json`) and Import uses the native *"Open File..."* dialog.
- **Automated Test Suites:** Added Rust unit tests (`cargo test`) and frontend Vitest suites (`pnpm test`) covering security validators, cryptography, protocol parsers, path utilities, and tab lifecycle logic.

### Changed
- **Contextual FTP Panel Toggles:** The Local, Console, and Queue panel toggles (and `Ctrl+1/2/3` shortcuts) now appear only when the active/focused tab is a file transfer session (`FTP`, `FTPS`, or `SFTP`).
- **App Icon & Logo:** Removed the inner white circle from the application icon (`app-icon.svg`, regenerated desktop/installer icons) and in-app `AppLogo`.
- **Screen-Lock Behavior:** Locking the vault now overlays `<UnlockModal />` and clears vault metadata while preserving open tabs, SSH terminals, and active transfers so users return to their exact workspace upon unlocking.
- **Frontend Performance & Architecture:** Switched all Zustand consumers to targeted `useShallow` selectors, added safe `cancelled` cleanup guards on Tauri/DOM listeners, made xterm.js react to OS `"system"` theme changes, and consolidated shared pure utilities (`src/utils/{format,protocols,paths,storage}.ts`).

### Fixed
- **Connection & Transfer Lifecycle Leaks:** Prevented orphaned connections when closing a tab during an in-flight handshake or concurrent reconnect (per-tab generation tracking), canceled active/queued/conflicted transfers for closed tabs, fixed `WeakUnboundedSender` cleanup and log file closing in SSH sessions, and added graceful shutdown on application window close.
- **Console Panel Raw FTP Guard:** Fixed `ConsolePanel` evaluating the imported helper instead of the `ftpLike` boolean.

### Security
- **Strict Content Security Policy (CSP):** Enabled an explicit CSP in `tauri.conf.json` and added a 50 MiB limit on backup reads plus unlocked-vault enforcement on backup writes.
- **TLS & SSH Verification Hardening:** Restored real cryptographic TLS 1.2/1.3 handshake signature verification when `accept_invalid_certs` is enabled, eliminated SSH host-key TOCTOU by binding trust to the exact `expected_host_key_fingerprint`, and flagged `key_type` changes for existing hosts as mismatches.
- **Input & Protocol Hardening:** Blocked FTP CRLF/NUL injection, redacted `PASS` commands in raw FTP logs, filtered unsafe remote entry names (`..`, `/`, `\`) in FTP/SFTP listings and recursive downloads, hardened `local_delete` against roots/`..`/`\\?\`, restricted `WebLinksAddon` to `http:`/`https:`, added 30s connection timeouts, created `vault.key` and SSH logs with `0o600` on Unix, and wrapped decrypted secrets in `Zeroizing` with redacted `Debug`.

## [1.1.0] - 2026-11-24

### Added
- **Separated SSH & File Transfer Creation:** Distinct actions and modals for creating and quick-connecting SSH terminals vs. file transfer sessions (FTP, FTPS, SFTP).
- **Duplicate Session:** Right-click context menu option to duplicate any saved session with pre-filled configuration and independent private credential cloning.
- **Multiline Paste Confirmation:** Read-only confirmation dialog showing line count and full preview whenever pasting multiline text into an SSH terminal.
- **Manual SSH Terminal Logging:** Toolbar toggle in each SSH terminal to manually record clean plain-text output (ANSI sequences stripped) to a chosen `.log` file.
- **Two-Panel Split Workspace:** Side-by-side (horizontal) and top-and-bottom (vertical) resizable split screen for viewing any two open tabs simultaneously without disconnecting live sessions.
- **Drag-to-Reorder Tabs & Session Tree:** Pointer-based drag and drop to reorder open session tabs and reorder folders/sessions within the sidebar tree (keeping folders above sessions while supporting moving items across folders or to root).
- **Windows UNC Network Paths:** Support for navigating Windows network shares (`\\server\share\folder`) in the local file explorer, breadcrumb bar, and directory tree.
- **New Languages & Installer Language Selector:** Added full Italian (`it`), French (`fr`), and German (`de`) translations, enabled the NSIS installer language selector dialog, and automatically initialize the app language from the installer selection on first launch.

### Changed
- **Project Renamed to CD Remote:** Updated application branding, package names, identifiers (`com.formatocd.cd-remote`), and backup format (`cd-remote`) with automatic migration from existing `cd-connector.db` vaults and backward-compatible backup imports.
- **Solid Inverted Terminal Icon:** Replaced the outlined terminal icon with a custom solid inverted terminal badge across the sidebar, tabs, homepage, modals, and toolbars.
- **Windows Installer Packaging:** Configured `mainBinaryName` (`cd-remote`), custom NSIS default install directory (`%LOCALAPPDATA%\cd-remote`), and post-build bundle renaming (`pnpm build:release`) so installers display **CD Remote** while keeping space-free `cd-remote` filenames.

## [1.0.0] - 2026-03-01

### Added
- **Multi-Protocol Engine:** Native Rust support for **FTP**, **FTPS** (Explicit & Implicit via `rustls`), **SFTP** (`russh` + `russh-sftp`), and interactive **SSH Terminal** (`@xterm/xterm`) with TOFU host key verification (`known_hosts`).
- **Encrypted Local Vault:** SQLite storage with **Mode A (Master Password: Argon2id + AES-256-GCM)** and **Mode B (Transparent Encryption)**, transactional mode migration, and reusable/private credentials management.
- **Portable JSON Import/Export:** Granular export of folders, sessions, and optionally encrypted credentials with an interactive conflict-resolution import preview and first-launch restore wizard.
- **Modular Workspace & File Explorer:** Hierarchical session tree with folders and icon colors, multi-tab workspace, virtualized file tables, directory tree pane, editable breadcrumb bars, right-click context menus, and POSIX `chmod` modal.
- **Asynchronous Transfer Queue:** Recursive uploads/downloads with real-time progress, speed, ETA, byte-level pause/resume, bandwidth limits, conflict resolution modal, and bidirectional + OS drag-and-drop transfers.
- **Themes & Localization:** Light, Dark, and System themes with English and Spanish UI translations.

[Unreleased]: https://github.com/formatocd/cd-remote/compare/v1.6.1...HEAD
[1.6.1]: https://github.com/formatocd/cd-remote/compare/v1.6.0...v1.6.1
[1.6.0]: https://github.com/formatocd/cd-remote/compare/v1.5.1...v1.6.0
[1.5.1]: https://github.com/formatocd/cd-remote/compare/v1.5.0...v1.5.1
[1.5.0]: https://github.com/formatocd/cd-remote/compare/v1.4.0...v1.5.0
[1.4.0]: https://github.com/formatocd/cd-remote/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/formatocd/cd-remote/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/formatocd/cd-remote/compare/v1.1.1...v1.2.0
[1.1.1]: https://github.com/formatocd/cd-remote/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/formatocd/cd-remote/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/formatocd/cd-remote/releases/tag/v1.0.0
