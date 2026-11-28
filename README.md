# CD Remote

[![GitHub Release](https://img.shields.io/github/v/release/formatocd/cd-remote)](https://github.com/formatocd/cd-remote/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-indigo.svg)](LICENSE)
[![Built with Tauri v2](https://img.shields.io/badge/Tauri-v2-24C8DB?logo=tauri&logoColor=white)](https://tauri.app)
[![Rust](https://img.shields.io/badge/Rust-2021-orange?logo=rust&logoColor=white)](https://www.rust-lang.org)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev)

**CD Remote** is a modern, open-source cross-platform **file transfer, SSH, and local terminal client** for **Windows**, **macOS**, and **Linux**, developed by [formatocd](https://github.com/formatocd).

Built with **Rust**, **Tauri v2**, **React**, **TypeScript**, and **TailwindCSS**, CD Remote pairs a tiny ~4 MB installer and native Rust performance with a clean, modular interface and strong local encryption — no Electron bloat, no cloud accounts required.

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

## Why CD Remote?

| Feature | CD Remote | FileZilla | WinSCP | Termius |
| :--- | :---: | :---: | :---: | :---: |
| **Cross-Platform** (Win / macOS / Linux) | Yes | Yes | Windows only | Yes |
| **License** | MIT (Open Source) | GPLv2 (Free) / Pro | GPLv3 | Proprietary |
| **Architecture** | Rust + Tauri v2 | C++ (wxWidgets) | C++ (VCL) | Electron |
| **Integrated SSH & Local Terminal** | Yes (`@xterm/xterm` + Local PTY) | No | External (PuTTY) | Yes |
| **Protocols** | FTP, FTPS, SFTP, SSH, Local Shell | FTP, FTPS, SFTP | FTP, FTPS, SFTP, SCP, WebDAV | SSH, SFTP, Mosh |
| **Local Encrypted Vault** | Argon2id + AES-256-GCM | Optional Master Password | Optional Master Password | Cloud-centric |
| **100% Local / No Account Required** | Yes | Yes | Yes | Account required |
| **Portable Encrypted JSON Backup** | Yes (dedicated password) | Plain XML export | INI / Registry | Cloud sync (paid) |
| **Installer Size** | **~4 MB** | ~12 MB | ~11 MB | ~150+ MB |
| **Idle RAM (Windows)** | **~105 MB**\* | ~40 MB | ~30 MB | ~250+ MB |

<sub>*Measured on a Windows release build (Private Working Set at idle): <strong>4.4 MB</strong> for the native Rust core (<code>cd-remote.exe</code>) plus ~100 MB for the shared OS WebView2 runtime (no bundled Chromium/Electron binary).</sub>

---

## Download

Pre-built installers for **Windows**, **macOS**, and **Linux** are available on the [GitHub Releases](https://github.com/formatocd/cd-remote/releases) page.

> **Installation note:** Pre-built binaries are not yet signed with a commercial code-signing certificate. On Windows, click **More info → Run anyway** on the SmartScreen prompt; on macOS, remove the quarantine attribute with `xattr -cr "/Applications/CD Remote.app"` or allow it in **System Settings → Privacy & Security**.

---

## Features

- **Multi-Protocol Support**
  - **FTP** (plain), **FTPS** (Explicit `AUTH TLS` & Implicit `990` with `rustls`), **SFTP** (pure Rust via `russh` + `russh-sftp`), **SSH Terminal** (interactive PTY + `@xterm/xterm`), and **Local Terminal** (native PTY via `portable-pty` with auto-detection of WSL distros, Git Bash, PowerShell, CMD on Windows, and `$SHELL`/Bash/Zsh/Fish on Linux/macOS, plus custom shell paths).
  - Passive/Active mode for FTP and optional per-session self-signed TLS certificate acceptance for FTPS.
  - **TOFU Host Key Verification** (`known_hosts` stored in SQLite) with mismatch warnings for SFTP and SSH.
- **Encrypted Local Vault & Flexible Security**
  - **Mode A (Master Password):** Key derived via **Argon2id**, secrets encrypted with **AES-256-GCM**, master key kept strictly in volatile memory and securely wiped (`zeroize`).
  - **Mode B (Transparent Encryption):** Zero-prompt startup using a locally generated high-entropy key.
  - Seamless migration between Mode A and Mode B with transactional re-encryption.
  - **Reusable Credentials Manager** (password, SSH private key with optional passphrase, SSH agent) plus manual per-session credentials.
- **Portable Backup & Sharing**
  - Export folders, sessions, and credentials to JSON with granular control over whether to include usernames and/or encrypted secrets protected by a dedicated export password (independent of your local master password).
  - Interactive editable import preview with conflict detection, plus **restore directly from JSON** on first launch.
- **Modern Modular Workspace**
  - Interactive Homepage with Quick Connect, instant session/host search, and recently opened sessions.
  - Collapsible hierarchical session tree with nested folders, Drag & Drop organization, multi-selection (`Ctrl` / `Shift` + click) with bulk context menu actions, folder-aware creation, and customizable icon colors.
  - Multi-tab simultaneous sessions with split-screen view (side-by-side or top/bottom), resizable panels (`react-resizable-panels`), and independent toggleable Local Explorer, Directory Tree, Console, and Transfer Queue panels.
  - Virtualized file tables (`@tanstack/react-virtual`) capable of smoothly rendering 10,000+ entries, Material-style extension icons, Windows Explorer-style multi-selection, right-click context menus, editable breadcrumb bars, per-panel hidden files & folders toggle (hidden by default, including Windows `HIDDEN` attribute support), and interactive `chmod` modal.
  - Tabbed Settings (**General**, **SSH Terminal**, **Vault Security**), Light/Dark/System themes, and multi-language UI (**English**, **Spanish**, **Italian**, **French**, and **German**).
- **Asynchronous Transfer Queue & Drag & Drop**
  - Recursive directory uploads and downloads with real-time progress, speed, and ETA.
  - Byte-level pause & resume (SFTP seek and FTP `REST` with automatic fallback), configurable concurrency, and global upload/download bandwidth limits.
  - Conflict resolution modal (**Overwrite**, **Overwrite if newer or different size**, **Skip**, **Auto-rename**) with *"Apply to remaining conflicts"*.
  - Bidirectional internal Drag & Drop (Local ↔ Remote) and native OS-to-App Drag & Drop uploads.
- **Integrated SSH & Local Terminal Emulator**
  - Full ANSI/256-color PTY terminal (`@xterm/xterm`) with **independent terminal color schemes** (10 built-in presets including Dark, Light, Dracula, Monokai, Nord, Solarized, Gruvbox, Tokyo Night, Retro Green, plus custom background/text/cursor colors — decoupled from the app's Light/Dark theme).
  - Customizable font family (including Nerd Fonts), font size, copy-on-select toggle, multiline paste confirmation, session output logging to file, and one-click **"Open SSH Terminal"** from any active SFTP tab.

---

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Ctrl + B` | Toggle sessions sidebar |
| `Ctrl + 1` | Toggle local file explorer |
| `Ctrl + 2` | Toggle console / session log |
| `Ctrl + 3` | Toggle transfer queue |
| `Ctrl + Tab` / `Ctrl + Shift + Tab` | Switch between open tabs (next / previous) |
| `F2` | Rename selected file or folder |
| `Delete` | Delete selected file(s) or folder(s) |
| `F5` | Refresh active directory |
| `Backspace` | Navigate to parent directory |
| `Ctrl + Shift + C / V` | Copy / Paste in SSH / local terminal |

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

### Build Native Production Installers
```bash
pnpm build
pnpm tauri build
```

Generated installers will be placed under `src-tauri/target/release/bundle/`.

---

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.

---

## License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.  
Copyright © 2026 Carlos Durán (`formatocd`).