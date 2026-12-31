# Security Policy

## Supported Versions

Security fixes are applied to the latest minor release series of **CD Remote**:

| Version | Supported |
| ------- | --------- |
| `1.9.x` | Yes |
| `< 1.9.0` | No |

## Reporting a Vulnerability

If you discover a security vulnerability in **CD Remote**, please report it responsibly instead of opening a public issue:

1. **Preferred channel:** Submit a private report via [GitHub Security Advisories](https://github.com/formatocd/cd-remote/security/advisories/new).
2. **What to include:**
   - A clear description of the vulnerability and its potential impact.
   - Steps to reproduce or a minimal proof-of-concept.
   - Affected version(s) and operating system (Windows, macOS, or Linux).
3. **Response expectations:**
   - CD Remote is an open-source project maintained on a **best-effort basis** with no guaranteed SLA.
   - Valid reports will be reviewed and addressed as soon as reasonably possible, with coordinated disclosure once a fix is available.

---

## Security Architecture Overview

CD Remote is designed as a **100% local** desktop application with no cloud accounts and no telemetry. For full details on local/remote data flows, portable exports, retention, and deletion controls, see [PRIVACY.md](PRIVACY.md).

### Local Vault & Cryptography

- **Storage**: Vault data (`folders`, `sessions`, `credentials`, `known_hosts`, `app_config`) is stored locally in a single-file SQLite database (`rusqlite` bundled, `PRAGMA foreign_keys = ON`, `journal_mode = DELETE`).
- **Mode A — Master Password (DEK / KEK)**:
  - Sensitive credential secrets are encrypted at rest with **AES-256-GCM** using a random 256-bit **Data Encryption Key (DEK)** and unique 96-bit random nonces (`OsRng`) per encrypted record.
  - The DEK is wrapped using a **Key Encryption Key (KEK)** derived from the user's master password via **Argon2id** with a random 128-bit salt.
  - Key material in memory is zeroized on drop (`zeroize` / `ZeroizeOnDrop`).
  - An optional **160-bit Vault Recovery Key** (Base32) wraps the same DEK in an independent key slot, allowing master password recovery without losing stored credentials.
- **Mode B — Transparent Encryption**:
  - Uses a locally generated 256-bit DEK stored on disk (`<app_data_dir>/keys/<vault_id>.key`, with `0600` file / `0700` directory permissions on Unix) for zero-prompt startup.
- **Encrypted Portable Backups**:
  - Optional encrypted JSON exports derive a separate key from a dedicated export password (Argon2id + 128-bit salt) and re-encrypt each credential secret individually with AES-256-GCM. Folder and session metadata remain standard JSON unless excluded during export.

### Protocol & Transport Security

- **SSH & SFTP Host Key Verification (TOFU)**:
  - Server public keys are verified via SHA-256 fingerprints stored in the local `known_hosts` table.
  - Any mismatch against a previously trusted key for `(host, port)` triggers an explicit warning (preventing key-type confusion), and user-approved fingerprints are re-validated strictly on reconnect to prevent TOCTOU races.
- **FTPS (TLS)**:
  - Uses `rustls` with Mozilla root certificates (`webpki-roots`). Self-signed certificate acceptance is disabled by default and configurable per session.

### Outbound Network Activity

Aside from the remote servers you explicitly connect to, CD Remote only performs two optional outbound network operations:

1. **Update Check (`api.github.com`)**: Checks `https://api.github.com/repos/formatocd/cd-remote/releases/latest` on startup (enabled by default; can be disabled in **Settings → General → Updates**).
2. **Optional MSYS2 Linux Terminal on Windows (`github.com/msys2/msys2-installer`)**: Triggered strictly on demand by the user. Online downloads verify the upstream `.sha256` checksum in streaming mode before extraction. Offline archive import is also supported for air-gapped environments.

### Release Integrity

Pre-built binaries are not yet signed with a commercial code-signing certificate. Starting with `1.9.0`, every GitHub Release includes a `SHA256SUMS.txt` manifest so users and IT teams can verify installer integrity before execution.
