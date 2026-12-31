# Privacy Policy

**Effective date:** 2026-12-31  
**Product:** CD Remote (`com.formatocd.cd-remote`)  
**Developer:** Carlos Durán (`formatocd`)  
**Repository:** https://github.com/formatocd/cd-remote

CD Remote is an open-source, **100% local** desktop client for FTP, FTPS, SFTP, SSH, and local terminals. It requires no user account, operates without cloud synchronization, and collects **zero telemetry, analytics, or crash reports**.

This policy describes what data CD Remote stores locally, what data is transmitted over the network, how portable exports work, how long data is retained, and how you control or delete your data.

---

## 1. Data Collected by the Developer

**None.** The developer does not collect, receive, store, or sell any personal data, usage metrics, device identifiers, IP addresses, credentials, hostnames, or file contents from CD Remote.

The embedded WebView enforces a strict Content Security Policy (`connect-src 'self' ipc: http://ipc.localhost`) that blocks the frontend from making external network requests.

---

## 2. Local Data Storage

All application and session data is stored locally on your device. By default, CD Remote uses the operating system's standard application data directory (`<app_data_dir>`):

- **Windows:** `%APPDATA%\com.formatocd.cd-remote` (WebView2 runtime data and optional app-installed MSYS2 are stored under `%LOCALAPPDATA%\com.formatocd.cd-remote`)
- **macOS:** `~/Library/Application Support/com.formatocd.cd-remote`
- **Linux:** `$XDG_DATA_HOME/com.formatocd.cd-remote` (defaults to `~/.local/share/com.formatocd.cd-remote`)

### 2.1 Local Vault Database (`cd-remote.db` or user-chosen `.cdrv`/`.db`)

By default, your vault is stored in `<app_data_dir>/cd-remote.db` (you may also create, open, or move vaults to any custom location on disk). It contains:

- **Folders & Sessions:** Folder names, session names, protocol (`ftp`, `ftps_explicit`, `ftps_implicit`, `sftp`, `ssh`, `local_shell`), hostnames, ports, initial local/remote paths, per-session options (passive mode, self-signed TLS acceptance, SSH keepalive interval, icon color), and `last_opened_at` timestamps (used to display recent sessions on the Homepage).
- **Credentials:** Credential names, usernames, authentication type (`password`, `ssh_key`, `ssh_agent`, `tls_cert`), and **encrypted secrets** (passwords, SSH private keys, SSH key passphrases, and TLS client certificates/keys). Secrets are encrypted at rest with **AES-256-GCM** using a 256-bit Data Encryption Key (DEK):
  - **Mode A (Master Password):** The DEK is wrapped with a Key Encryption Key (KEK) derived from your master password via **Argon2id**. Key material in RAM is zeroized on drop. No encryption key is stored in plaintext on disk.
  - **Mode B (Transparent Encryption):** The 256-bit DEK is stored locally in `<app_data_dir>/keys/<vault_id>.key` (`0600` permissions on Unix) for zero-prompt startup. Switching from Mode B to Mode A deletes this local key file.
- **Known Hosts (`known_hosts`):** Host, port, key type, SHA-256 public key fingerprint, and `first_seen_at` timestamp for SSH/SFTP Trust-On-First-Use (TOFU) verification.
- **App Configuration (`app_config`):** Vault cryptographic metadata (mode, salts, wrapped DEK slots), UI and terminal preferences (theme, language, fonts, bandwidth limits, update-check preference), and previously accepted SSH login notices/banners (`ssh_disclaimer:<host>:<port>`) so unchanged banners are not re-prompted.

### 2.2 Device-Local Configuration & WebView Storage

- **`<app_data_dir>/vault_config.json`:** Stores the active vault path, a list of up to 10 recent local vault paths, and your device-local external editor command (`0600` permissions on Unix).
- **WebView `localStorage`:** Stores only three local UI keys:
  1. `cd-remote-quick-connect-history`: Up to 15 recent Quick Connect entries (protocol, host, port, username, and timestamp). **Passwords and secrets are never stored in Quick Connect history.**
  2. `cd-remote-show-quick-bar`: Quick Connect bar visibility toggle.
  3. `cd-remote-sidebar-width`: Sidebar width preference.

### 2.3 Temporary & User-Initiated Local Files

- **Temporary remote-editing files (`<OS cache_dir>/cd-remote-edit/`):** Created only when editing a remote file (`0700` directory / `0600` file permissions on Unix). Inline editor temp files are deleted immediately after reading or uploading; external editor temp files are automatically deleted when the session disconnects or the application closes.
- **Optional MSYS2 Linux Terminal (Windows only):** Stored under `%LOCALAPPDATA%\com.formatocd.cd-remote\linux-env\` (if installed from inside the app) or `<INSTDIR>\linux-env\` (if installed via the Windows installer). Temporary download files are deleted after installation or on error.
- **User-chosen local files:** Emergency Recovery Kits (`<vault>-recovery-key.txt`), manual plain-text terminal session logs (`.log`/`.txt`), and portable JSON backups are created **only** when explicitly initiated by you and saved strictly to the local path you choose.

---

## 3. Remote Data Flow & Outbound Network Activity

### 3.1 User-Selected Remote Servers (FTP / FTPS / SFTP / SSH)

When you connect to a remote server, CD Remote transmits your authentication credentials (password, SSH key authentication, or TLS client certificate), terminal input, directory listings, and transferred files **directly between your device and the remote server you selected**. No intermediary or developer-operated server is involved. The privacy and security practices of remote servers you connect to are governed by their respective operators.

### 3.2 Optional & Infrastructure Outbound Connections

Aside from remote servers you explicitly connect to, CD Remote only initiates outbound connections in the following cases:

1. **Update Checker (`api.github.com`):** Sends a `GET` request to `https://api.github.com/repos/formatocd/cd-remote/releases/latest` with headers `User-Agent: cd-remote/<version>` and `Accept: application/vnd.github+json` to check if a newer release is available. No personal data, account information, or unique device identifier is sent. Enabled by default on startup and can be disabled at any time in **Settings → General → Updates** (manual checks remain available in **About**).
2. **Optional MSYS2 Installer on Windows (`github.com/msys2/msys2-installer`):** Strictly **on demand** — never contacted unless you explicitly choose to install the optional MSYS2 Linux terminal on Windows. Downloads the pinned release archive and `.sha256` checksum over HTTPS and verifies the SHA-256 hash before extraction. Offline archive import is also supported with zero network activity.
3. **Windows NSIS Installer — WebView2 Runtime (`go.microsoft.com`):** At installation time on Windows only, if Microsoft Edge WebView2 Runtime is not already installed on the system, the installer downloads Microsoft's official WebView2 bootstrapper (`https://go.microsoft.com/fwlink/p/?LinkId=2124703`).
4. **User-Clicked External Links:** Clicking links in the **About** dialog opens the official GitHub repository or release pages (`https://github.com/formatocd/cd-remote`) in your default browser.

Requests to GitHub (`api.github.com`, `github.com`) and Microsoft (`go.microsoft.com`) are subject to [GitHub's Privacy Statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement) and [Microsoft's Privacy Statement](https://privacy.microsoft.com/) respectively (including standard network metadata such as your IP address).

---

## 4. Portable Exports & Backups

CD Remote lets you export folders, sessions, and credentials to a local JSON file (`cd-remote-backup-YYYY-MM-DD.json`) via **Settings / Import & Export**. Exports are strictly user-initiated and never uploaded anywhere by the app.

- **User-configurable options:**
  - **Include usernames** (enabled by default): When unchecked, usernames are exported as empty strings.
  - **Include secrets** (disabled by default): When enabled, you must set a dedicated export password (independent of your vault master password). Secrets (passwords, SSH private keys, passphrases, TLS client certificates/keys) are individually encrypted with **AES-256-GCM** using a key derived via **Argon2id** with a fresh random 128-bit salt. When disabled, secret fields are exported as `null`.
- **Plaintext metadata in JSON:** Folder names, session names, protocols, hostnames, ports, paths, session options, and credential metadata (name, auth type, and username if enabled) are stored as standard JSON so they can be inspected and edited in the import preview. `known_hosts`, `app_config`, and `last_opened_at` are not included in exports.
- **Your responsibility:** Once you save a portable backup, Emergency Recovery Kit (`.txt`), or manual terminal session log to disk, you are solely responsible for securing, storing, sharing, or deleting those files.

---

## 5. User Controls

You retain full local control over your data and network behavior:

- **Encryption Mode:** Choose between **Mode A (Master Password + optional 160-bit Recovery Key)** and **Mode B (Transparent Encryption)**, and migrate between modes at any time in **Settings → Vault Security**.
- **Update Checks:** Enable or disable automatic startup update checks in **Settings → General → Updates**.
- **Host Keys & Certificates:** Inspect and remove trusted SSH/SFTP host keys individually or all at once in **Settings → Vault Security → Known Hosts**, and control self-signed TLS certificate acceptance per FTPS session.
- **Export Scope:** Choose whether to include usernames and/or password-encrypted secrets on every JSON export.
- **Terminal Logging:** Plain-text session logging is disabled by default and only records while explicitly enabled by you in an active terminal tab.
- **External Vault Locations:** Create, open, or move vault files to any local directory you choose (with an optional prompt to delete the previous file when moving).

---

## 6. Retention & Deletion

CD Remote retains local data on your device indefinitely until you modify or delete it. You can delete data at any time:

- **Sessions & Folders:** Delete individual or multiple items from the sidebar. Deleting a session or folder automatically deletes any non-reusable credentials exclusively attached to it.
- **Reusable Credentials:** Delete individual credentials in the **Credentials Manager**.
- **Known Hosts:** Remove individual entries or click **Clear all** in **Settings → Vault Security**.
- **Quick Connect History:** Remove individual entries or click **Clear history** in the Quick Connect dropdown.
- **Recent Vault Paths:** Remove entries from the recent vaults list in **Settings → Vault Security**.
- **App-Installed MSYS2 (Windows):** Uninstall directly from the Local Terminal / MSYS2 configuration dialog.
- **Uninstallation & Complete Data Removal:**
  - **Windows (NSIS installer):** The uninstaller removes the program files (including installer-bundled MSYS2) and offers an opt-in **"Delete app data"** checkbox (unchecked by default to prevent accidental credential loss). Checking it removes `%APPDATA%\com.formatocd.cd-remote` and `%LOCALAPPDATA%\com.formatocd.cd-remote`. External vault files stored outside `<app_data_dir>` are never deleted automatically.
  - **Windows (MSI), macOS, and Linux:** Uninstalling the application preserves `<app_data_dir>` so your vaults are not lost. To permanently erase all local data, delete `<app_data_dir>` (see Section 2) and any external vault files, exported backups, recovery kits, or terminal logs you created.

---

## 7. Changes to This Policy & Contact

This policy is maintained in the public GitHub repository (`PRIVACY.md`) and any changes are tracked in Git commit history. For privacy questions or security reports, please open an issue at https://github.com/formatocd/cd-remote/issues or submit a private report via [GitHub Security Advisories](https://github.com/formatocd/cd-remote/security/advisories/new) (see [SECURITY.md](SECURITY.md)).
