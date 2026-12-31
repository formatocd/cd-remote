# CD Remote

[![GitHub Release](https://img.shields.io/github/v/release/formatocd/cd-remote)](https://github.com/formatocd/cd-remote/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-indigo.svg)](LICENSE)
[![Built with Tauri v2](https://img.shields.io/badge/Tauri-v2-24C8DB?logo=tauri&logoColor=white)](https://tauri.app)
[![Rust](https://img.shields.io/badge/Rust-2021-orange?logo=rust&logoColor=white)](https://www.rust-lang.org)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev)

**CD Remote** is a modern, open-source cross-platform **file transfer, SSH, and local terminal client** for **Windows**, **macOS**, and **Linux**, developed by [formatocd](https://github.com/formatocd).

Built with **Rust**, **Tauri v2**, **React**, **TypeScript**, and **TailwindCSS**, CD Remote pairs a tiny ~4 MB installer and native Rust performance with a clean, modular interface and strong local encryption — lightweight native footprint, 100% local, and no cloud accounts required.

<p align="center">
  <img src="https://cdn.jsdelivr.net/gh/formatocd/formatocd-assets@main/cd-remote/cd-remote-hero.webp" alt="CD Remote — Dual-pane SFTP file manager and integrated SSH terminal" width="880" />
</p>

---

## In Action

<p align="center">
  <img src="https://cdn.jsdelivr.net/gh/formatocd/formatocd-assets@main/cd-remote/cd-remote-sftp-and-ssh-transfer.gif" alt="CD Remote SFTP file transfer and one-click SSH terminal demo" width="880" />
</p>
<p align="center">
  <em>SFTP file transfers with live queue controls and one-click SSH terminal launch from an active session.</em>
</p>

---

## At a Glance

| Aspect | Details |
| :--- | :--- |
| **Cross-Platform** | Windows, macOS & Linux |
| **License** | MIT (Open Source) |
| **Architecture** | Rust + Tauri v2 |
| **Integrated SSH & Local Terminal** | Built-in (`@xterm/xterm` + Local PTY) with swappable SFTP sidebar |
| **Protocols** | FTP, FTPS, SFTP, SSH, Local Shell |
| **Local Encrypted Vault** | Argon2id + AES-256-GCM |
| **100% Local / No Account Required** | Yes |
| **Portable Encrypted JSON Backup** | Yes (dedicated password) |
| **Installer Size** | **~4 MB** |
| **Idle RAM (Windows)** | **~105 MB**\* |

<sub>*Measured on a Windows release build (Private Working Set at idle): <strong>4.4 MB</strong> for the native Rust core (<code>cd-remote.exe</code>) plus ~100 MB for the shared OS WebView2 runtime.</sub>

---

## Download

Pre-built installers for **Windows**, **macOS**, and **Linux** are available on the [GitHub Releases](https://github.com/formatocd/cd-remote/releases) page.

### macOS (Homebrew)

```bash
brew tap formatocd/tap
brew install --cask --no-quarantine cd-remote
```

> **Installation note:** Pre-built binaries are not yet signed with a commercial code-signing certificate. On Windows, click **More info → Run anyway** on the SmartScreen prompt; on macOS, installing via Homebrew with `--no-quarantine` avoids the Gatekeeper warning (for manual `.dmg` installs, run `xattr -cr "/Applications/CD Remote.app"` or allow it in **System Settings → Privacy & Security**).

---

## Security, Outbound Traffic & Verification

CD Remote is **100% local**, requires no cloud account, and collects **zero telemetry**. For vulnerability disclosure guidelines and full vault cryptography details (SQLite, AES-256-GCM, Argon2id, DEK/KEK, recovery key, and SSH TOFU), see [SECURITY.md](SECURITY.md). For full details on local/remote data flows, portable exports, retention, and deletion controls, see [PRIVACY.md](PRIVACY.md).

### Outbound Network Traffic

Aside from the remote servers you explicitly connect to, CD Remote only initiates outbound connections for two optional features:

- **Update Checker (`api.github.com`)**: Queries `https://api.github.com/repos/formatocd/cd-remote/releases/latest` to check whether a newer release is available. This check is **enabled by default** on startup and can be **disabled at any time** in **Settings → General → Updates** (manual checks remain available in **About**).
- **Optional MSYS2 Linux Terminal on Windows (`github.com/msys2/msys2-installer`)**: Strictly **on demand** — never downloaded unless you explicitly choose to install the built-in MSYS2 environment on Windows. Online downloads verify the installer's **SHA-256 checksum** in streaming mode against the upstream `.sha256` file before extraction. For restricted or air-gapped environments, **offline archive import** is also supported (verify the archive's SHA-256 checksum beforehand if obtained externally).

### Release Integrity Verification (SHA-256)

Until commercial code signing is introduced, every release publishes a `SHA256SUMS.txt` file alongside the installers so you can verify download integrity:

```powershell
# Windows (PowerShell)
Get-FileHash .\CD-Remote_1.9.0_x64-setup.exe -Algorithm SHA256
```

```bash
# macOS / Linux
shasum -a 256 CD-Remote_*    # macOS
sha256sum cd-remote_*        # Linux
```

Compare the resulting hash against the matching entry in `SHA256SUMS.txt` from the GitHub Release page.

---

## Features

- **Multi-Protocol Support**
  - **FTP** (plain), **FTPS** (Explicit `AUTH TLS` & Implicit `990` with `rustls`), **SFTP** (pure Rust via `russh` + `russh-sftp`), **SSH Terminal** (interactive PTY + `@xterm/xterm`), and **Local Terminal** (native PTY via `portable-pty` with an optional built-in **MSYS2 Linux Terminal** on Windows—installable via the Windows setup wizard or on demand with SHA-256 verification and offline archive import—plus auto-detection of WSL distros, Git Bash, PowerShell, CMD on Windows, and `$SHELL`/Bash/Zsh/Fish on Linux/macOS, plus custom shell paths).
  - Passive/Active mode for FTP and optional per-session self-signed TLS certificate acceptance for FTPS.
  - **TOFU Host Key Verification** (`known_hosts` stored in SQLite) with mismatch warnings for SFTP and SSH, plus a **Known Hosts Manager** under **Settings → Vault Security** to inspect and remove saved host keys.
  - **Firewall & Appliance Compatibility** for SSH and SFTP: `keyboard-interactive` login, login notices that must be accepted (`yes/no`, remembered per server while unchanged), and NIST ECDH key exchange / `hmac-sha1` for older devices.
- **Encrypted Local Vault & Flexible Security**
  - **Mode A (Master Password):** Key wrapping (**DEK/KEK**) with **Argon2id** + **AES-256-GCM**, master key kept strictly in volatile memory and securely wiped (`zeroize`), plus a 160-bit **Vault Recovery Key** with downloadable `.txt` emergency kit to reset a forgotten master password without losing credentials (and generate/rotate support for existing vaults in **Settings → Vault Security**).
  - **Mode B (Transparent Encryption):** Zero-prompt startup using a locally generated high-entropy key.
  - Seamless migration between Mode A and Mode B with transactional re-encryption.
  - **Reusable Credentials Manager** (password and SSH private key with optional passphrase) plus manual per-session credentials.
- **Portable Backup & Sharing**
  - Export folders, sessions, and credentials to JSON with granular control over whether to include usernames and/or encrypted secrets protected by a dedicated export password (independent of your local master password).
  - Interactive editable import preview with conflict detection, plus **restore directly from JSON** on first launch.
- **Modern Modular Workspace**
  - Inline **Quick Connect Bar** with protocol selector, recent-connections history (without storing passwords), and one-click save to the connections tree, paired with an interactive Homepage featuring instant search and recently opened sessions.
  - Resizable, collapsible left sidebar with a hierarchical session tree (nested folders, Drag & Drop organization, `Ctrl` / `Shift` + click multi-selection with bulk context menu actions, folder-aware creation, and customizable icon colors) that swaps cleanly into an integrated **SFTP file browser** when working in an SSH terminal.
  - Multi-tab simultaneous sessions with split-screen view (side-by-side or top/bottom), **detachable tabs into separate windows** (via right-click menu or dragging a tab out of the tab bar, with one-click dock back to the main window while keeping live SSH/SFTP/FTP sessions and SFTP sidebars connected), configurable already-open session handling (ask, focus existing, or open duplicate), tab right-click context menu (temporary rename, duplicate, detach, close, close others), `Ctrl+Shift+D` tab duplication shortcut, configurable hidden-tabs overflow dropdown, resizable panels (`react-resizable-panels`), and independent toggleable Local Explorer, Directory Tree, Console, and Transfer Queue panels.
  - Virtualized file tables (`@tanstack/react-virtual`) capable of smoothly rendering 10,000+ entries, extension-based file icons, FileZilla-style keyboard navigation & multi-selection (`Home`/`End`, `Shift+Up/Down`, `Ctrl+Up/Down`, `Ctrl+Space`, `Ctrl+A`, type-ahead filename search, `Enter` to transfer, `F6` to move), right-click context menus, editable breadcrumb bars, per-panel hidden files & folders toggle (hidden by default, including Windows `HIDDEN` attribute support), and interactive single/multi-file `chmod` modal (`Alt+Enter`).
  - Tabbed Settings (**General**, **SSH Terminal**, **Vault Security**), Light/Dark/System themes, multi-language UI (**English**, **Spanish**, **Italian**, **French**, and **German**), and built-in **update checker** (automatic check on startup with a toggle in Settings, plus manual check and direct release download link in the **About** modal).
- **Asynchronous Transfer Queue & Drag & Drop**
  - Recursive directory uploads and downloads with real-time progress, speed, and ETA.
  - Byte-level pause & resume (SFTP seek and FTP `REST` with automatic fallback), configurable concurrency, and global upload/download bandwidth limits.
  - Conflict resolution modal (**Overwrite**, **Overwrite if newer or different size**, **Skip**, **Auto-rename**) with *"Apply to remaining conflicts"*.
  - Bidirectional internal Drag & Drop (Local ↔ Remote) and native OS-to-App Drag & Drop uploads.
- **Integrated SSH & Local Terminal Emulator**
  - Full ANSI/256-color PTY terminal (`@xterm/xterm`) with **independent terminal color schemes** (10 built-in presets including Dark, Light, Dracula, Monokai, Nord, Solarized, Gruvbox, Tokyo Night, Retro Green, plus custom background/text/cursor colors — decoupled from the app's Light/Dark theme).
  - Customizable font family (including Nerd Fonts), font size with per-terminal zoom (`Ctrl + Mouse Wheel` and `Ctrl + 0` to reset), copy-on-select toggle, configurable mouse paste (right-click by default, middle-click, or disabled), multiline paste confirmation with CRLF/ConPTY normalization and Bracketed Paste Mode, in-terminal search (`Ctrl+Shift+F`), and manual plain-text session logging to file.
  - Seamless SSH ↔ SFTP workflow: one-click **"Open SSH Terminal"** from any active SFTP tab, one-click **"Open SFTP"** (full dual-pane tab) from any connected SSH terminal, and an on-demand **swappable SFTP sidebar panel** with automatic **"Follow terminal folder"** synchronization (OSC 7, window title, and prompt fallback), manual sync button, OS drag-and-drop uploads, folder-picker downloads, and file operations.

---

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Ctrl + K` | Open Command Palette |
| `Ctrl + B` | Toggle left sidebar (Sessions / SFTP) |
| `Ctrl + 1` | Toggle local file explorer |
| `Ctrl + 2` | Toggle console / session log |
| `Ctrl + 3` | Toggle transfer queue |
| `Ctrl + Tab` / `Ctrl + Shift + Tab` | Switch between open tabs (next / previous) |
| `Ctrl + Shift + D` | Duplicate active tab (optional confirmation) |
| `Ctrl + F` | Quick filter in file explorer |
| `Ctrl + Shift + F` | Search in SSH / local terminal |
| `Home` / `End` | Jump to first / last item in file explorer or transfer queue |
| `Shift + Up / Down` | Range multi-selection in file explorer or transfer queue |
| `Ctrl + Space` | Toggle item selection in file explorer or transfer queue |
| `Ctrl + A` | Select all items in file explorer or transfer queue |
| `Enter` | Open selected folder, or transfer selected file(s) |
| `F6` | Move selected file(s) or folder(s) across panes |
| `Alt + Enter` | Properties / POSIX permissions (`chmod`, supports multi-selection) |
| `F2` | Rename selected file or folder |
| `Delete` | Delete selected file(s), folder(s), or transfer queue item(s) |
| `F5` | Refresh active directory |
| `Backspace` | Navigate to parent directory |
| `Ctrl + Shift + C / V` | Copy / Paste in SSH / local terminal |
| `Ctrl + Mouse Wheel` / `Ctrl + 0` | Zoom terminal font size in/out / reset to default |

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Backend / Core** | Rust, `tokio`, `suppaftp` (`rustls`), `russh`, `russh-sftp`, `portable-pty` |
| **Desktop Shell** | Tauri v2 |
| **Frontend** | React 19, TypeScript, TailwindCSS v4, Zustand, i18next, `@tanstack/react-virtual`, `react-resizable-panels`, `@xterm/xterm` |
| **Database** | SQLite (`rusqlite` bundled) |
| **Cryptography** | Argon2id (`argon2`), AES-256-GCM (`aes-gcm`), `zeroize` |

---

## Development & Building from Source

### Prerequisites
- [Rust](https://www.rust-lang.org/tools/install) (stable toolchain)
- [Node.js](https://nodejs.org/) (v20+) and [pnpm](https://pnpm.io/) (v10+)
- Platform-specific Tauri v2 prerequisites (see [Tauri Prerequisites](https://v2.tauri.app/start/prerequisites/))

### Run in Development Mode
```bash
pnpm install
pnpm tauri dev
```

### Run Tests
```bash
pnpm test
cd src-tauri && cargo test
```

### Build Native Production Installers
```bash
pnpm build:release
```

`tauri.conf.json` runs the frontend build (`pnpm build`) automatically before bundling. Generated installers will be placed under `src-tauri/target/release/bundle/`.

---

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.

---

## License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.  
Copyright © 2026 Carlos Durán (`formatocd`).

### Third-Party Licenses

CD Remote bundles open-source libraries under permissive licenses (primarily MIT, Apache-2.0, BSD, and ISC), including Tauri, Rust crates (`russh`, `russh-sftp`, `suppaftp`, `rustls`, `rusqlite`, `argon2`, `aes-gcm`, `portable-pty`), and frontend packages (React, `@xterm/xterm`, CodeMirror 6, `@tanstack/react-virtual`, TailwindCSS, Lucide). Each dependency retains its original copyright and license notice in its respective package metadata (`package.json` / `Cargo.toml`). On Windows, the optional user-installed MSYS2 environment is distributed separately under its own upstream open-source licenses.