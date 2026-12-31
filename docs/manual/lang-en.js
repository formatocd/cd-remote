window.CD_MANUAL_LANGS = window.CD_MANUAL_LANGS || {};
window.CD_MANUAL_LANGS.en = {
  pageTitle: 'CD Remote — Complete User Manual (v1.9)',
  badge: 'Manual v1.9',
  tocTitle: 'Table of Contents',
  heroEyebrow: 'Complete User Guide · v1.9.0',
  heroTitle: 'CD Remote User Manual',
  heroSubtitle:
    'Learn step by step how to connect to remote servers, securely transfer and edit files, use the SSH/Local terminal, manage multiple encrypted vaults, and migrate sessions from FileZilla, WinSCP, OpenSSH, PuTTY, MobaXterm, or Devolutions RDM — written for both beginners and power users.',
  searchPlaceholder: 'Search manual (e.g. SFTP, multi-vault, editor, Ctrl+K, chmod, MSYS2)...',
  searchResults: 'Showing {{count}} sections matching your search.',
  printTooltip: 'Print or save as PDF',
  themeTooltip: 'Switch between light and dark theme',
  footerText: 'CD Remote v1.9.0 · Completely free (personal & commercial use) · MIT License',
  chapters: [
    {
      id: 'intro',
      title: 'What Is CD Remote & Core Concepts',
      html: `
        <p><strong>CD Remote</strong> is a <strong>completely free for personal and commercial use</strong>, open-source (MIT License) desktop client for <strong>Windows, macOS, and Linux</strong>. It lets you <strong>transfer and edit files</strong> between your computer and remote servers, and <strong>manage those servers or your local machine via command-line terminal</strong> from a single lightweight app built with Rust and Tauri v2.</p>

        <div class="callout tip">
          <strong>100% local, zero cloud, zero telemetry</strong>
          Your folders, sessions, passwords, and SSH keys never leave your computer. No online account is required, and the app collects zero analytics or telemetry.
        </div>

        <h3>What outbound network traffic does CD Remote make?</h3>
        <p>Aside from the server connections you explicitly initiate (FTP, FTPS, SFTP, or SSH), CD Remote only performs two transparent, user-controlled outbound requests:</p>
        <ul>
          <li><strong>Update check:</strong> queries <code>https://api.github.com/repos/formatocd/cd-remote/releases/latest</code> on startup (can be disabled anytime in <em>Settings → General → Updates</em>).</li>
          <li><strong>Built-in Windows Linux Terminal (MSYS2):</strong> strictly on demand and only if you choose to install it from inside the app, downloads the official MSYS2 archive from GitHub and verifies its <code>SHA-256</code> checksum before extraction.</li>
        </ul>

        <h3>Supported protocols explained</h3>
        <p>If you are new to remote servers, a <em>protocol</em> is simply the communication language your computer and a server use to talk to each other:</p>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Protocol</th><th>Default Port</th><th>What it is used for</th><th>Security</th></tr>
            </thead>
            <tbody>
              <tr><td><strong>SFTP</strong></td><td><code>22</code></td><td>Upload, download, rename, and manage files on modern Linux/Unix servers.</td><td><strong>High</strong> (everything encrypted over SSH + host key check). Recommended.</td></tr>
              <tr><td><strong>FTP</strong></td><td><code>21</code></td><td>Legacy file transfer on older servers or isolated local networks.</td><td><strong>Low</strong> (credentials and files travel unencrypted).</td></tr>
              <tr><td><strong>FTPS Explicit</strong></td><td><code>21</code></td><td>Modern FTP that upgrades to TLS 1.2/1.3 encryption immediately after connecting (<code>AUTH TLS</code>).</td><td><strong>High</strong> (TLS encryption + optional mTLS client certificate).</td></tr>
              <tr><td><strong>FTPS Implicit</strong></td><td><code>990</code></td><td>FTPS variant that requires TLS encryption from the very first packet.</td><td><strong>High</strong> (TLS encryption).</td></tr>
              <tr><td><strong>SSH</strong></td><td><code>22</code></td><td>Open an interactive remote shell to run commands on a server.</td><td><strong>High</strong> (SSH encryption + TOFU host key verification).</td></tr>
              <tr><td><strong>Local Terminal</strong></td><td>—</td><td>Open a command prompt on your own computer (MSYS2 Linux, WSL, PowerShell, CMD, Git Bash, Bash, Zsh, Fish).</td><td>Local (no network).</td></tr>
            </tbody>
          </table>
        </div>

        <h3>Quick glossary for beginners</h3>
        <ul>
          <li><strong>Host / Server:</strong> address of the machine you connect to — either a domain name (e.g. <code>server.example.com</code>) or an IP address (e.g. <code>192.168.1.50</code>).</li>
          <li><strong>Port:</strong> numeric endpoint identifying the service on the server (typically <code>22</code> for SSH/SFTP, <code>21</code> for FTP/FTPS Explicit, and <code>990</code> for FTPS Implicit).</li>
          <li><strong>Passive Mode (PASV):</strong> FTP/FTPS option enabled by default. Lets connections pass cleanly through home and corporate routers/firewalls without opening inbound ports on your PC.</li>
          <li><strong>SSH Private Key:</strong> a much stronger alternative to passwords. It is a text file (OpenSSH or PEM format) proving your identity to the server, optionally protected by a <em>passphrase</em>.</li>
          <li><strong>Encrypted Vault:</strong> local SQLite database file (<code>cd-remote.db</code> or <code>.cdrv</code>) where CD Remote stores your folders, sessions, and credentials encrypted with <strong>AES-256-GCM</strong>.</li>
          <li><strong>Host Key Fingerprint (TOFU):</strong> unique cryptographic identifier (<code>SHA-256</code>) presented by every SSH/SFTP server so you can verify you are connecting to the genuine server and not an imposter.</li>
        </ul>
      `,
    },
    {
      id: 'install',
      title: 'Installation & Integrity Verification',
      html: `
        <p>Download the installer for your operating system from the <a href="https://github.com/formatocd/cd-remote/releases" target="_blank" rel="noopener noreferrer">official GitHub Releases page</a> or from <strong>formatocd.es/en/cd-remote</strong>.</p>

        <h3>Windows</h3>
        <ul>
          <li>Run the NSIS installer (<code>CD-Remote-...-setup.exe</code>). It includes a 5-language selector (EN, ES, IT, FR, DE) and carries your chosen language over to the app's first launch.</li>
          <li>During setup you can optionally enable the built-in <strong>Linux Terminal (MSYS2 Bash)</strong> environment (you can also install or uninstall it anytime later inside the app).</li>
          <li><strong>Windows SmartScreen notice:</strong> because this is an open-source project without a commercial code-signing certificate, Windows may display a warning screen. Click <em>More info → Run anyway</em>.</li>
        </ul>

        <h3>macOS</h3>
        <ul>
          <li><strong>Recommended (Homebrew Cask):</strong> avoids the Gatekeeper quarantine warning in one command:
            <pre><code>brew tap formatocd/tap &amp;&amp; brew install --cask --no-quarantine cd-remote</code></pre>
          </li>
          <li><strong>Manual installer (Universal <code>.dmg</code> for Apple Silicon &amp; Intel):</strong> drag <strong>CD Remote</strong> into <em>Applications</em>. If Gatekeeper blocks the app, run in Terminal:
            <pre><code>xattr -cr "/Applications/CD Remote.app"</code></pre>
            or allow it in <em>System Settings → Privacy &amp; Security</em>.
          </li>
        </ul>

        <h3>Linux</h3>
        <ul>
          <li>Install the <code>.deb</code> (Debian/Ubuntu), <code>.rpm</code> (Fedora/openSUSE), <strong>Flatpak</strong>, or run the portable <code>.AppImage</code> after marking it executable (<code>chmod +x CD-Remote-*.AppImage</code>).</li>
        </ul>

        <h3>Cryptographic verification (<code>SHA256SUMS.txt</code>)</h3>
        <p>Starting with <code>v1.9.0</code>, every release publishes a <code>SHA256SUMS.txt</code> file containing checksums for all installers so you can verify download integrity:</p>
        <pre><code># Linux / macOS
sha256sum -c SHA256SUMS.txt --ignore-missing

# Windows (PowerShell)
Get-FileHash .\\CD-Remote-1.9.0-x64-setup.exe -Algorithm SHA256</code></pre>
      `,
    },
    {
      id: 'first-launch',
      title: 'First Launch & Setup Wizard',
      html: `
        <p>The first time you open CD Remote, a guided Setup Wizard walks you through initial configuration (<strong>4 steps</strong> with a Master Password, or <strong>3 steps</strong> with Transparent Encryption):</p>

        <ol>
          <li><strong>Step 1 — Language:</strong> pick your interface language (English, Español, Italiano, Français, or Deutsch). If you already have a portable vault (<code>.cdrv</code> or <code>.db</code>) from another computer, click <strong>Open existing vault</strong> directly.</li>
          <li><strong>Step 2 — Vault Location, Source &amp; Security Mode:</strong>
            <ul>
              <li><strong>Vault location:</strong> displays the default path and lets you click <em>Change location</em> to store your portable vault (<code>.cdrv</code>) anywhere you prefer (for example, a synced folder or USB drive).</li>
              <li><strong>Source:</strong> choose between creating a <strong>New vault</strong> or initializing directly <strong>From JSON backup</strong> using a previously exported <code>.json</code> file.</li>
              <li><strong>Mode A — Master Password (recommended):</strong> protects your vault with a <strong>DEK/KEK</strong> key-wrapping architecture: derives the key in memory with <strong>Argon2id</strong> and encrypts all secrets with <strong>AES-256-GCM</strong>. Prompts for your password on startup and supports recovery-key reset.</li>
              <li><strong>Mode B — Transparent Encryption:</strong> generates a high-entropy 256-bit random key stored locally in your user app-data directory. Zero-prompt startup; skips Step 3.</li>
            </ul>
          </li>
          <li><strong>Step 3 — Master Password (Mode A only):</strong> set and confirm your master password with the live <strong>strength meter</strong> (minimum 4 characters; a long passphrase is recommended). If restoring from an encrypted JSON backup, you can check the option to reuse its export password.</li>
          <li><strong>Step 4 — Appearance &amp; Terminal:</strong> choose the app theme (<em>Light</em>, <em>Dark</em>, or <em>System</em>), toggle <em>Copy on select</em>, pick one of 10 built-in terminal color schemes, and choose font family and size with a <strong>live preview</strong>.</li>
        </ol>

        {{capture:setup-wizard-vault|Setup Wizard Step 2: choose your portable vault location (.cdrv), source (new vault or JSON backup), and security mode (Mode A vs. Mode B).}}

        <h3>160-Bit Vault Recovery Key &amp; Emergency Kit</h3>
        <p>When completing the wizard in <strong>Mode A (Master Password)</strong>, CD Remote automatically generates a <strong>160-bit Vault Recovery Key</strong> (8 groups of 4 unambiguous characters, <code>XXXX-XXXX-…</code>) that wraps your data key in an independent key slot. It is displayed <strong>once</strong> with buttons to <strong>Copy key</strong> and <strong>Save emergency kit (<code>.txt</code>)</strong>, plus a mandatory confirmation checkbox.</p>

        {{capture:setup-wizard-recovery|Newly generated Vault Recovery Key dialog: copy it or save the offline emergency kit (.txt) before entering the workspace.}}

        <div class="callout warn">
          <strong>Store your recovery key safely offline</strong>
          CD Remote has no cloud accounts and no "reset password by email" button. If you ever forget your master password, your <strong>Recovery Key</strong> (or saved <code>.txt</code> emergency kit) is the only way to reset it without losing your credentials.
        </div>

        <div class="callout tip">
          <strong>Can I switch between Mode A and Mode B later?</strong>
          Yes. From <em>Settings → Vault Security</em> you can migrate between Mode A and Mode B, change your master password, or rotate your recovery key anytime without losing any data.
        </div>
      `,
    },
    {
      id: 'interface',
      title: 'Interface Tour & Fast Navigation',
      html: `
        <p>Once your vault is unlocked, the main workspace is organized into four clean areas:</p>

        {{capture:workspace-quick-connect|CD Remote main workspace: top toolbar, expanded Quick Connect bar, color-coded sessions sidebar, and interactive Homepage with instant search and recent sessions.}}

        <ol>
          <li><strong>Top Toolbar:</strong>
            <ul>
              <li><strong>Sidebar toggle (<kbd>Ctrl</kbd>+<kbd>B</kbd>):</strong> shows or hides the sessions tree (or the SFTP panel when inside an SSH terminal).</li>
              <li><strong>Quick Connect &amp; Command Palette (<kbd>Ctrl</kbd>+<kbd>K</kbd> / <kbd>Cmd</kbd>+<kbd>K</kbd>):</strong> toggles the instant connection bar or opens the global Command Palette.</li>
              <li><strong>Transfer panel toggles (shown on transfer tabs):</strong> toggle the <em>Local Explorer</em> (<kbd>Ctrl</kbd>+<kbd>1</kbd>), <em>Console</em> (<kbd>Ctrl</kbd>+<kbd>2</kbd>), and <em>Transfer Queue</em> (<kbd>Ctrl</kbd>+<kbd>3</kbd>).</li>
              <li><strong>Right-side actions:</strong> <em>Credentials Manager</em>, <em>Import / Export</em>, <em>Settings</em>, <em>Lock Vault</em> (Mode A only), and <em>Help / About</em> (shows an update indicator when a newer release is available).</li>
            </ul>
          </li>
          <li><strong>Quick Connect Bar:</strong> ideal for one-off server connections without saving a session first. Pick a protocol (<code>SFTP</code>, <code>FTP</code>, <code>FTPS Explicit</code>, <code>FTPS Implicit</code>, or <code>SSH</code>), enter host, username, password, and port, and click <strong>Connect</strong>.
            <ul>
              <li><strong>Recent history:</strong> remembers your last 15 quick connections (<strong>never stores passwords</strong>). Click any entry to populate the bar instantly.</li>
              <li><strong>Save to tree:</strong> converts the current Quick Connect fields into a permanent saved session in one click.</li>
            </ul>
          </li>
          <li><strong>Left Sidebar (resizable 220–520 px):</strong> drag its right border to resize; your preferred width is persisted across launches.</li>
          <li><strong>Interactive Homepage (when no tabs are open):</strong> includes an <strong>instant search</strong> by name or host and quick-launch cards for your <strong>recently opened sessions</strong>.</li>
        </ol>

        <h3>Command Palette (<kbd>Ctrl</kbd>+<kbd>K</kbd> / <kbd>Cmd</kbd>+<kbd>K</kbd>)</h3>
        <p>The <strong>Command Palette</strong> works globally —<strong>even while typing inside an SSH or Local terminal</strong>— so you never have to leave the keyboard. Use it to:</p>
        <ul>
          <li>Jump immediately to any <strong>open tab</strong>.</li>
          <li>Search and connect to any <strong>saved session</strong> by name, host, or folder.</li>
          <li>Run <strong>quick actions</strong> (Quick Connect, New SSH, New Transfer, Toggle Sidebar, Credentials, Import/Export, Settings, or Lock Vault).</li>
        </ul>

        {{capture:command-palette|Command Palette (Ctrl+K): instantly search and switch between open tabs, saved sessions, and quick actions from the keyboard.}}
      `,
    },
    {
      id: 'sessions',
      title: 'Organizing Sessions & Folders',
      html: `
        <p>The left sidebar is built to handle anything from a handful of servers to <strong>hundreds of sessions smoothly</strong> thanks to virtualized rendering.</p>

        <h3>Creating folders and sessions</h3>
        <ul>
          <li><strong>New Folder:</strong> click the folder icon in the sidebar header or right-click any existing folder to create a nested subfolder.</li>
          <li><strong>New Transfer Session (SFTP / FTP / FTPS):</strong> configure protocol, host, port, authentication mode, initial remote directory, initial local directory, <strong>Passive Mode (PASV)</strong>, and optional acceptance of self-signed TLS certificates (preserving TLS 1.2/1.3 handshake signature verification).</li>
          <li><strong>New SSH / Local Terminal:</strong> create <strong>remote SSH</strong> sessions (with optional initial remote directory and per-session or global <em>keepalive</em>) or <strong>Local Terminals</strong> (MSYS2 Linux, WSL, Git Bash, PowerShell, CMD, Bash, Zsh, Fish, or custom executable path).</li>
          <li><strong>Custom icon colors:</strong> both folders and sessions support <strong>10 icon colors</strong> so you can visually distinguish environments (e.g., red for Production, amber for Staging, blue for Development).</li>
        </ul>

        {{capture:session-modal|Create/Edit Session modal: configure protocol, host, initial directories, icon color, and authentication mode.}}

        <h3>Advanced search &amp; live activity indicators</h3>
        <ul>
          <li><strong>Tree search:</strong> filters live by <strong>session name, host, username, protocol, and folder path</strong>, automatically expanding matching branches.</li>
          <li><strong>Live open-session indicators:</strong> active sessions display a live status dot; sessions opened in multiple tabs show a <code>×N</code> badge; collapsed folders containing active sessions also display an activity indicator.</li>
        </ul>

        <h3>Moving, cloning &amp; bulk actions</h3>
        <ul>
          <li><strong>Drag &amp; Drop:</strong> drag individual or multi-selected sessions and folders to reorder them, nest them inside folders, or drop them onto the root drop zone.</li>
          <li><strong>Multi-select:</strong> hold <kbd>Ctrl</kbd> to pick individual items or <kbd>Shift</kbd> to select a range.</li>
          <li><strong>Context menu (right-click):</strong> <em>Connect</em>, <em>Duplicate tab</em> (if already open), <em>Edit</em>, <em>Clone connection</em> (or bulk <em>Clone selected sessions</em>), <em>Move to folder…</em>, <em>Icon color</em>, and <em>Delete</em>.</li>
          <li><strong>Safe folder deletion:</strong> when deleting a folder you can choose whether its children move up one level (default, preventing accidental loss) or delete all nested subfolders and sessions as well.</li>
        </ul>
      `,
    },
    {
      id: 'credentials',
      title: 'Credentials Manager & Authentication',
      html: `
        <p>CD Remote cleanly separates authentication credentials from server definitions, giving you full flexibility across single servers and large fleets. All secrets are encrypted locally with <strong>AES-256-GCM</strong> and a unique random nonce per record.</p>

        {{capture:credentials-manager|Reusable Credentials Manager: manage usernames, passwords, SSH keys, System SSH Agent, and TLS client certificates in one place.}}

        <h3>3 session credential modes</h3>
        <ol>
          <li><strong>Reusable Credential (recommended):</strong> create it once from the top toolbar key icon and link it to any number of sessions. When you rotate a password or SSH key in the manager, <strong>every linked session updates automatically</strong>.</li>
          <li><strong>Manual (session-exclusive):</strong> store a private username/secret for that session only. For password auth, you can uncheck <em>"Save encrypted password in vault"</em> to remember only the username and prompt for the password on connect. Click <strong>"Save as reusable credential"</strong> anytime to promote it to the manager in one click.</li>
          <li><strong>No Credential / Anonymous:</strong> prompts for username and password in a temporary dialog on connect (never saved to disk), or lets you check <em>Connect anonymously</em> on public FTP servers.</li>
        </ol>

        <h3>4 supported authentication methods</h3>
        <ul>
          <li><strong>Username &amp; Password:</strong> classic auth for FTP, FTPS, SFTP, and SSH (SSH/SFTP supports both <code>keyboard-interactive</code> and <code>password</code>).</li>
          <li><strong>SSH Private Key (OpenSSH / PEM):</strong> paste the key or click <em>Load key file</em>, with optional <em>passphrase</em> support.</li>
          <li><strong>System SSH Agent:</strong> delegates SSH/SFTP signing to your operating system's active agent without storing private keys in the vault:
            <ul>
              <li><strong>Linux &amp; macOS:</strong> automatically uses <code>SSH_AUTH_SOCK</code>.</li>
              <li><strong>Windows:</strong> connects to the native <strong>OpenSSH Authentication Agent</strong> named pipe (<code>\\\\.\\pipe\\openssh-ssh-agent</code>) with automatic fallback to <strong>Pageant</strong>.</li>
            </ul>
          </li>
          <li><strong>TLS Client Certificate (mTLS for FTPS):</strong> for corporate FTPS servers requiring mutual TLS authentication. Supports PEM client certificate, PEM private key, and optional FTP password, all encrypted inside the vault.</li>
        </ul>

        <div class="callout">
          <strong>Using PuTTY <code>.ppk</code> keys?</strong>
          CD Remote uses standard OpenSSH / PEM private keys. If you have a legacy <code>.ppk</code> file, open it in <strong>PuTTYgen</strong> and choose <em>Conversions → Export OpenSSH key</em> before loading it into CD Remote.
        </div>
      `,
    },
    {
      id: 'file-explorer',
      title: 'File Explorer (FTP, FTPS & SFTP)',
      html: `
        <p>Opening any <strong>SFTP</strong>, <strong>FTP</strong>, or <strong>FTPS</strong> session launches a high-performance dual-pane workspace built for fast mouse and keyboard file management.</p>

        {{capture:transfer-workspace|File transfer workspace: Local Explorer (left) and Remote Explorer (right) with breadcrumbs, directory tree, Console (bottom-left), and Transfer Queue (bottom-right).}}

        <h3>Navigating both panes</h3>
        <ul>
          <li><strong>Breadcrumb Bar &amp; history:</strong> click any folder segment to jump directly, edit the path inline (e.g. <code>/var/www/html</code>), navigate Back/Forward with <kbd>Alt</kbd>+<kbd>←</kbd> / <kbd>Alt</kbd>+<kbd>→</kbd>, or copy the current path in one click.</li>
          <li><strong>Optional Directory Tree:</strong> each pane (Local and Remote) has a toggle button to show or hide a side folder tree.</li>
          <li><strong>Live Quick Filter (<kbd>Ctrl</kbd>+<kbd>F</kbd>):</strong> filters visible files and folders instantaneously without re-querying the server.</li>
          <li><strong>Per-pane hidden files:</strong> hidden by default for a clean view (handles Unix dotfiles and Windows <code>HIDDEN</code> attributes). Click the eye icon in either pane to show or hide them.</li>
          <li><strong>Windows UNC paths:</strong> Local Explorer supports network shares such as <code>\\\\server\\share</code>.</li>
          <li><strong>One-click SSH jump:</strong> on any SFTP tab, click <strong>Open SSH Terminal</strong> in the header to launch an SSH shell on the same server right in your current remote folder.</li>
        </ul>

        <h3>High performance &amp; FileZilla-style keyboard navigation</h3>
        <p>Virtualized tables handle directories with <strong>10,000+ files</strong> smoothly and support full keyboard control:</p>
        <ul>
          <li><strong>Movement &amp; selection:</strong> <kbd>↑</kbd>/<kbd>↓</kbd>, <kbd>Home</kbd>/<kbd>End</kbd>, <kbd>Shift</kbd>+<kbd>↑/↓</kbd> (range select), <kbd>Ctrl</kbd>+<kbd>↑/↓</kbd> (move focus without clearing selection), <kbd>Ctrl</kbd>+<kbd>Space</kbd> (toggle item), and <kbd>Ctrl</kbd>+<kbd>A</kbd> (select all).</li>
          <li><strong>Type-ahead search:</strong> start typing a filename to jump straight to it; press the same letter repeatedly to cycle through matches.</li>
          <li><strong>Direct actions:</strong> <kbd>Enter</kbd> opens a folder or transfers selected file(s); <kbd>Backspace</kbd> goes up one folder; <kbd>F5</kbd> refreshes; <kbd>F2</kbd> renames; <kbd>Delete</kbd> removes; <kbd>F6</kbd> <strong>moves</strong> selected files/folders across panes (removing source files only after the transfer succeeds).</li>
        </ul>

        <h3>Drag &amp; Drop, context menu &amp; POSIX permissions (<code>chmod</code>)</h3>
        <ul>
          <li><strong>Full Drag &amp; Drop:</strong> drag files or entire folders between Local and Remote panes, or drop them directly <strong>from Windows Explorer, Finder, or your Linux file manager</strong> into the remote pane.</li>
          <li><strong>Safe recursive delete:</strong> deleting non-empty remote folders over SFTP/FTP/FTPS performs a safe recursive traversal <strong>without following symlinks</strong> to prevent accidental out-of-tree deletion.</li>
          <li><strong>Properties &amp; POSIX permissions (<kbd>Alt</kbd>+<kbd>Enter</kbd>):</strong> works on single files or <strong>multi-selections</strong>. Toggle Read/Write/Execute checkboxes for Owner, Group, and Others or type an octal mode directly (e.g. <code>755</code> or <code>644</code>).</li>
        </ul>

        {{capture:chmod-modal|Properties & POSIX permissions modal (Alt+Enter): edit single or multi-file permissions visually with RWX checkboxes or octal notation.}}
      `,
    },
    {
      id: 'remote-editor',
      title: 'Dual-Mode Remote File Editing',
      html: `
        <p>You do not need to manually download a file, edit it, and re-upload it. CD Remote provides <strong>two complementary remote editing modes</strong>:</p>

        <h3>1. Built-in Editor (CodeMirror 6)</h3>
        <p><strong>Double-click</strong> any remote file (or right-click → <em>Edit / Preview</em>) to open it right inside the app:</p>
        <ul>
          <li><strong>29 languages with syntax highlighting:</strong> auto-detected by filename/extension plus a manual language picker in the header (<em>Plain Text, Shell/Bash, INI/Conf/Env, Nginx, TOML, Dockerfile, PowerShell, JSON, YAML, XML, HTML, CSS, JavaScript, JSX, TypeScript, TSX, PHP, Python, Rust, Go, SQL, Markdown, C, C++, Java, C#, Ruby, Lua, and Diff/Patch</em>).</li>
          <li><strong>Editor features:</strong> line numbers, bracket matching, in-editor search, <strong>maximize</strong> toggle, and an unsaved-changes confirmation guard.</li>
          <li><strong>Direct save:</strong> press <kbd>Ctrl</kbd>+<kbd>S</kbd> (or <kbd>Cmd</kbd>+<kbd>S</kbd> on macOS) to upload changes directly to the server.</li>
          <li><strong>Built-in safety guards:</strong> capped at <strong>2 MiB</strong> and automatically rejects binary (NUL bytes) or invalid UTF-8 files to prevent corruption.</li>
        </ul>

        {{capture:remote-editor|Built-in CodeMirror 6 remote editor with syntax highlighting for 29 languages, manual language switcher, and direct Ctrl+S server save.}}

        <h3>2. Open in External Editor (auto-upload on save)</h3>
        <p>Prefer editing in <strong>VS Code, Notepad++, Sublime Text, or Vim</strong>? Right-click the remote file and choose <strong>Open in External Editor</strong>:</p>
        <ol>
          <li>CD Remote downloads a temporary copy into a user-restricted cache folder (<code>cd-remote-edit</code>, <code>0700</code>/<code>0600</code> permissions on Unix).</li>
          <li>Launches your configured command from <em>Settings → General → External Editor</em> (or the safe OS default: <code>notepad.exe</code> on Windows, <code>open -t</code> on macOS, or <code>xdg-open</code> on Linux).</li>
          <li>A background watcher computes a <strong>streaming SHA-256 hash</strong> every second (with 300 ms debounce): <strong>every time you save in your external editor, CD Remote automatically uploads the updated file</strong> and cleans up the temporary copy when the session closes.</li>
        </ol>

        <div class="callout tip">
          <strong>Per-device command &amp; configurable size limit</strong>
          <ul>
            <li>The external editor command is saved <strong>per device</strong> in <code>vault_config.json</code> (never synced inside portable vaults so each computer keeps its own editor path). Supports quotes and the optional <code>{file}</code> placeholder (e.g. <code>code --wait "{file}"</code> or <code>wt vim {file}</code>).</li>
            <li>The maximum external edit file size is configurable from <strong>1 to 100 MiB</strong> in <em>Settings → General</em> (default <strong>10 MiB</strong>, with an extra confirmation prompt for files over 10 MiB).</li>
          </ul>
        </div>
      `,
    },
    {
      id: 'queue-console',
      title: 'Transfer Queue, Conflicts & Console',
      html: `
        <p>Below the file panes sit two collapsible panels giving you full visibility and control over background operations: the <strong>Console</strong> (<kbd>Ctrl</kbd>+<kbd>2</kbd>) and the <strong>Transfer Queue</strong> (<kbd>Ctrl</kbd>+<kbd>3</kbd>).</p>

        <h3>Asynchronous Transfer Queue</h3>
        <ul>
          <li><strong>Recursive directories &amp; live telemetry:</strong> handles single files or entire folder trees (up to 64 levels deep and 50,000 items, skipping symlinks), showing direction, progress bar, live speed, and ETA. Newest transfers appear at the top.</li>
          <li><strong>Byte-level pause &amp; resume:</strong> pause large transfers and resume from the exact byte offset (using SFTP seek or FTP <code>REST</code> with destination size validation and automatic fallback if unsupported).</li>
          <li><strong>Clear statuses &amp; Move badge:</strong> <code>Queued</code>, <code>Transferring</code>, <code>Paused</code>, <code>Conflict</code>, <code>Completed</code>, <code>Skipped</code>, <code>Failed</code>, and <code>Cancelled</code>, plus a <strong>Move</strong> badge for <kbd>F6</kbd> cross-pane moves.</li>
          <li><strong>Filters, bulk controls &amp; keyboard:</strong> filter by <em>All</em>, <em>Active</em>, <em>Completed</em>, or <em>Failed</em> (with <em>Retry</em>); Pause All, Resume All, Cancel All, or Clear Finished. Full keyboard navigation (<kbd>↑/↓</kbd>, <kbd>Shift</kbd>+<kbd>↑/↓</kbd>, <kbd>Home/End</kbd>, <kbd>Ctrl</kbd>+<kbd>A</kbd>, <kbd>Ctrl</kbd>+<kbd>Space</kbd>, <kbd>Delete</kbd>) and right-click context menu.</li>
          <li><strong>Concurrency &amp; throttling:</strong> configure 1–20 concurrent transfers (default: 3) and global upload/download limits in KB/s under <em>Settings → General</em>.</li>
        </ul>

        <h3>Conflict Resolution</h3>
        <p>When a file already exists at the destination, CD Remote pauses that item and compares source vs. destination size and modification date with four choices:</p>

        {{capture:conflict-modal|Conflict Resolution dialog: compare source and destination size/timestamp and choose Overwrite, Overwrite if newer or different size, Skip, or Auto-rename.}}

        <ul>
          <li><strong>Overwrite:</strong> replaces the existing file.</li>
          <li><strong>Overwrite if newer or different size:</strong> ideal for syncing deployments without re-uploading identical files.</li>
          <li><strong>Skip:</strong> leaves the destination untouched and marks the item as <em>Skipped</em>.</li>
          <li><strong>Auto-rename:</strong> saves the incoming file with a numeric suffix (e.g. <code>report (1).pdf</code>).</li>
          <li>Check <strong>"Apply this action to remaining conflicts"</strong> to apply the same rule across the rest of the queue.</li>
        </ul>

        <h3>Console / Session Log (<kbd>Ctrl</kbd>+<kbd>2</kbd>)</h3>
        <ul>
          <li>Displays timestamped, color-coded logs for every command, server reply, informational event, and error.</li>
          <li><strong>In FTP &amp; FTPS:</strong> includes a command input bar with <kbd>↑</kbd>/<kbd>↓</kbd> history to send <strong>raw FTP commands</strong> (such as <code>SYST</code>, <code>FEAT</code>, <code>STAT</code>, or <code>SITE CHMOD 755 script.sh</code>). Sensitive commands (<code>PASS</code>, <code>ACCT</code>, <code>ADAT</code>) are automatically redacted from logs and history.</li>
          <li><strong>In SFTP:</strong> acts as a live SFTP activity log (raw FTP command input is disabled since SFTP is a binary protocol over SSH).</li>
        </ul>
      `,
    },
    {
      id: 'ssh-terminal',
      title: 'SSH Terminal, Local Terminal & SFTP Sidebar',
      html: `
        <p>CD Remote includes a full-featured terminal emulator powered by <code>@xterm/xterm</code> with 5,000-line scrollback, full ANSI/256-color support, clickable <code>http/https</code> links, and seamless SFTP integration.</p>

        {{capture:ssh-sftp-sidebar|Active SSH terminal paired with the swappable SFTP sidebar panel on the left, with "Follow terminal folder" automatically synced to the shell directory.}}

        <h3>Core SSH &amp; Local terminal features</h3>
        <ul>
          <li><strong>Smart copy/paste &amp; multiline safety:</strong> use <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>C</kbd> / <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>V</kbd>, toggle <em>Copy on select</em>, or configure <strong>mouse paste</strong> in <em>Settings → SSH Terminal</em> (<strong>Right-click</strong> default, <strong>Middle-click</strong>, or <strong>Disabled</strong>). Pasting multiple lines always triggers a <strong>confirmation dialog with preview and line count</strong> to prevent accidental command execution.</li>
          <li><strong>Per-tab font zoom &amp; search:</strong> zoom any terminal on the fly with <kbd>Ctrl</kbd>+Mouse Wheel (<code>8–36 px</code>) and reset with <kbd>Ctrl</kbd>+<kbd>0</kbd>. Press <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>F</kbd> to search the entire scrollback with Match Case (<code>Aa</code>), Regex (<code>.*</code>), <kbd>Enter</kbd> (next), and <kbd>Shift</kbd>+<kbd>Enter</kbd> (previous).</li>
          <li><strong>Clean session logging:</strong> toggle the <strong>Log</strong> button in the terminal header to save session output to a plain-text <code>.log</code>/<code>.txt</code> file with ANSI escape codes automatically stripped.</li>
          <li><strong>Keepalive &amp; non-destructive reconnect (<kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>R</kbd>):</strong> configure global SSH keepalive (default <code>30 s</code>) or per-session intervals. If a connection drops, a non-destructive banner preserves your terminal output: click <strong>Reconnect</strong> (<kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>R</kbd> or <kbd>R</kbd>) to restore the session and automatically resync the SFTP sidebar (or press <kbd>Enter</kbd> to close the tab).</li>
          <li><strong>Firewall &amp; appliance compatibility (e.g. F5):</strong> tries <code>keyboard-interactive</code> before plain <code>password</code>, presents interactive <code>(yes/no)</code> login disclaimers in a modal (remembered per <code>host:port</code> while unchanged), and appends legacy fallback algorithms at lowest priority for older network appliances.</li>
        </ul>

        <h3>Integrated SFTP Sidebar Panel</h3>
        <p>Inside any connected SSH terminal, click <strong>SFTP Panel</strong> in the header (or switch the sidebar tab from <em>Sessions</em> to <em>SFTP</em>) to browse remote files alongside your shell:</p>
        <ul>
          <li><strong>Follow terminal folder:</strong> whenever you run <code>cd /another/path</code> in the SSH terminal, the SFTP sidebar automatically navigates there (a manual Sync button is also available).</li>
          <li><strong>Quick file actions:</strong> drag and drop files from your OS to upload, download to a chosen local folder (remembers your last folder), edit with the built-in or external editor, create folders, rename, change permissions (<code>chmod</code>), delete, or click <strong>Open SFTP</strong> to launch a full dual-pane SFTP tab at that directory.</li>
        </ul>

        <h3>Local Terminal &amp; Built-in Linux Terminal (MSYS2 on Windows)</h3>
        <p>When creating a <strong>Local Terminal</strong> session, CD Remote automatically detects installed shells on your machine:</p>
        <ul>
          <li><strong>Windows:</strong> <strong>WSL</strong> distributions (default &amp; individual), <strong>Built-in Linux Terminal (MSYS2 Bash)</strong>, Git Bash, PowerShell 7 (<code>pwsh</code>), Windows PowerShell, Command Prompt (<code>cmd.exe</code>), or a custom executable path.</li>
          <li><strong>Linux &amp; macOS:</strong> your default <code>$SHELL</code>, Bash, Zsh, Fish, <code>/bin/sh</code>, or a custom shell path.</li>
        </ul>
        <p>On Windows, if you pick <strong>Linux Terminal (MSYS2)</strong> and it is not installed yet, you can install it directly from the session modal via HTTPS download verified with <strong>SHA-256</strong> or by importing an offline archive (<code>.sfx.exe</code>, <code>.zip</code>, <code>.tar.xz</code>, <code>.tar.zst</code>, <code>.tar.gz</code>). You get <code>bash</code>, <code>curl</code>, <code>grep</code>, <code>awk</code>, <code>sed</code>, <code>tar</code>, and helpful aliases (<code>ll</code>, <code>la</code>, colored output) without configuring WSL — and you can uninstall it anytime from the same modal.</p>

        {{capture:msys2-local-terminal|Local Terminal on Windows with automatic shell detection and built-in MSYS2 Linux Bash support.}}
      `,
    },
    {
      id: 'tabs-windows-split',
      title: 'Tabs, Detachable Windows & Split View',
      html: `
        <p>Keep as many concurrent sessions open as you need — mixing SSH terminals, local shells, and SFTP/FTP tabs — and arrange them across tabs, split panes, or separate monitor windows.</p>

        <h3>Tab management</h3>
        <ul>
          <li><strong>Switch &amp; reorder:</strong> press <kbd>Ctrl</kbd>+<kbd>Tab</kbd> / <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Tab</kbd> (works even inside a terminal) or drag any tab horizontally to reorder it.</li>
          <li><strong>Tab context menu (right-click):</strong> <em>Rename tab</em> (temporary label to tell apart multiple consoles on the same host), <em>Duplicate tab</em> (<kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>D</kbd>), <em>Detach to new window</em>, <em>Close tab</em>, and <em>Close other tabs</em>.</li>
          <li><strong>Duplicate guard &amp; <code>+N</code> overflow:</strong> under <em>Settings → General → Sessions &amp; Tabs</em>, choose what happens when opening an already-open session (<em>Ask</em>, <em>Activate existing</em>, or <em>Always open duplicate</em>), toggle <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>D</kbd> confirmation, and toggle the <code>+N</code> hidden-tabs dropdown.</li>
        </ul>

        <h3>Split View</h3>
        <p>At the far right of the tab bar, switch between <strong>Single view</strong>, <strong>Split side by side</strong> (horizontal), and <strong>Split top and bottom</strong> (vertical). Drag the center divider (20%–80%) to resize panes; the focused pane receives keyboard shortcuts and OS drag-and-drop uploads.</p>

        {{capture:split-view|Split View: pair an SFTP file explorer with a live SSH terminal (or two terminals) side by side with a resizable divider.}}

        <h3>Detachable Windows (Multi-Window)</h3>
        <p>Designed for <strong>multi-monitor workflows</strong>:</p>
        <ul>
          <li><strong>How to detach:</strong> right-click a tab → <em>Detach to new window</em>, or simply <strong>drag the tab downward</strong> out of the tab bar.</li>
          <li><strong>Zero reconnects, live state preserved:</strong> the standalone window keeps live SSH/PTY/SFTP/FTP connections, the visible terminal buffer snapshot, custom per-tab font zoom, open directories, and its associated SFTP sidebar intact.</li>
          <li><strong>Re-dock anytime:</strong> click <strong>Dock to main window</strong> in the detached window's header to return the tab seamlessly without interrupting the session.</li>
          <li><strong>Synchronized vault lock:</strong> locking your vault (Mode A) immediately locks all detached windows in sync.</li>
        </ul>

        {{capture:detached-window|Detached tab running in its own standalone window with live session state and the "Dock to main window" button to re-attach seamlessly.}}
      `,
    },
    {
      id: 'import-export',
      title: 'Import, Export & Migration from Other Clients',
      html: `
        <p>Click the <strong>Import / Export</strong> icon (<code>⇄</code>) in the top toolbar to create portable encrypted backups, run guided vault restores, or migrate sessions from other clients.</p>

        <h3>1. Export an Encrypted CD Remote Backup (<code>.json</code>)</h3>
        <ol>
          <li>Open the <strong>Export</strong> tab.</li>
          <li>Choose whether to include <strong>usernames</strong> and whether to include <strong>passwords, SSH private keys, and mTLS certificates</strong>.</li>
          <li>When including secrets, set a <strong>dedicated export password</strong> (independent of your local master password, with a live strength meter). All secrets are encrypted with <strong>Argon2id + AES-256-GCM</strong> before writing <code>cd-remote-backup-YYYY-MM-DD.json</code>.</li>
        </ol>

        {{capture:backup-export|Export tab: create portable JSON backups and optionally encrypt all credentials with a dedicated export password.}}

        <h3>2. Guided Restore of a Native Backup (<code>.json</code>)</h3>
        <p>In the <strong>Import</strong> tab, select your <code>.json</code> file (up to 50 MiB) and enter its export password if encrypted. CD Remote displays a <strong>post-decryption backup summary</strong> (folders, credentials, sessions, and encryption badge) and lets you choose a <strong>Restore Mode</strong>:</p>
        <ul>
          <li><strong>Merge with current vault:</strong> adds items from the backup with automatic conflict detection and per-item or bulk actions (<em>Import as new</em>, <em>Overwrite existing</em>, or <em>Skip</em>).</li>
          <li><strong>Replace current vault:</strong> atomically replaces folders, credentials, and sessions with the backup contents (requires explicit confirmation checkbox), while <strong>preserving your master password, recovery key, known hosts, and app settings</strong>.</li>
        </ul>

        {{capture:backup-restore-summary|Guided JSON backup restore: decrypted summary, Merge vs. Replace current vault selector, and bulk conflict resolution.}}

        <h3>3. Migrate from FileZilla, WinSCP, OpenSSH, PuTTY, MobaXterm &amp; Devolutions RDM</h3>
        <p>In the same <strong>Import</strong> tab, CD Remote automatically detects files exported from <strong>6 external clients</strong>:</p>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Source Client</th><th>File / Format</th><th>How to export</th><th>Default Root Folder</th></tr>
            </thead>
            <tbody>
              <tr><td><strong>FileZilla</strong></td><td><code>sitemanager.xml</code></td><td><em>File → Export → Export Site Manager entries</em></td><td><code>FileZilla_Import</code></td></tr>
              <tr><td><strong>WinSCP</strong></td><td><code>WinSCP.ini</code></td><td><em>Tools → Export/Backup configuration</em></td><td><code>WinSCP_Import</code></td></tr>
              <tr><td><strong>OpenSSH</strong></td><td><code>~/.ssh/config</code></td><td>Select the file directly (<em>All files</em> filter)</td><td><code>OpenSSH_Import</code></td></tr>
              <tr><td><strong>PuTTY</strong></td><td><code>.reg</code></td><td>Export <code>HKCU\\Software\\SimonTatham\\PuTTY\\Sessions</code> from <code>regedit</code></td><td><code>PuTTY_Import</code></td></tr>
              <tr><td><strong>MobaXterm</strong></td><td><code>.mxtsessions</code></td><td>Right-click in sessions panel → <em>Export sessions to file</em></td><td><code>MobaXterm_Import</code></td></tr>
              <tr><td><strong>Devolutions RDM</strong></td><td>Unencrypted <code>.rdm</code> XML or <code>.json</code></td><td><em>File → Export → Export Session List (.rdm)</em> unencrypted, or <em>Export as JSON</em></td><td><code>RDM_Import</code></td></tr>
            </tbody>
          </table>
        </div>

        {{capture:import-external-preview|External import preview: editable root folder, collapsible skipped-protocols notice, and per-session or one-click bulk credential assignment.}}

        <ol>
          <li><strong>Editable root folder:</strong> rename the root folder that will hold the imported folder hierarchy.</li>
          <li><strong>Skipped protocols:</strong> unsupported protocols (such as RDP, VNC, Telnet, or Web Browser) are cleanly skipped and listed in a collapsible summary.</li>
          <li><strong>Flexible credential assignment:</strong> per connection, choose <em>Exclusive</em> (auto-fills imported usernames when present), <em>Reusable</em> (pick an existing one or click <strong>+ New reusable credential</strong> on the fly), or <em>No credential</em>. You can also pick a reusable credential in the top bar and click <strong>Apply to all</strong> in one click.</li>
          <li>Click <strong>Apply import</strong> to commit everything in a single atomic transaction.</li>
        </ol>
      `,
    },
    {
      id: 'vaults-settings-security',
      title: 'Vaults, Security, Settings & Known Hosts',
      html: `
        <p>Click the gear icon (<code>⚙</code>) in the top toolbar to open <strong>Settings</strong>, organized into three tabs.</p>

        <h3>General Tab &amp; Appearance</h3>
        <ul>
          <li><strong>Theme &amp; Language:</strong> choose <em>Light</em>, <em>Dark</em>, or <em>System</em> theme and switch between all 5 languages (EN, ES, IT, FR, DE) instantly without restarting.</li>
          <li><strong>Transfers:</strong> max concurrent transfers (<code>1–20</code>, default <code>3</code>) and global upload/download bandwidth caps in KB/s (<code>0</code> = unlimited).</li>
          <li><strong>External Editor:</strong> custom executable or command (with browse button and <code>{file}</code> placeholder) and max file size from <code>1</code> to <code>100 MiB</code> (default <code>10 MiB</code>).</li>
          <li><strong>Sessions &amp; Tabs:</strong> already-open session behavior (<em>Ask</em> / <em>Activate existing</em> / <em>Open duplicate</em>), <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>D</kbd> confirmation, and <code>+N</code> hidden-tabs dropdown.</li>
          <li><strong>Updates:</strong> toggle automatic startup update checks. You can also check manually and open the release download from <em>Help / About</em>.</li>
        </ul>

        {{capture:light-mode|CD Remote in Light Mode: all panels, trees, and tables adapt cleanly to bright environments.}}

        <h3>SSH Terminal Tab</h3>
        <ul>
          <li><strong>Font family &amp; size:</strong> supports any installed monospace font or <em>Nerd Font</em> (base size <code>10–28 px</code>, default <code>13 px</code>).</li>
          <li><strong>Interaction:</strong> <em>Copy on select</em> and <strong>Mouse paste</strong> (<em>Right-click</em>, <em>Middle-click</em>, or <em>Disabled</em>).</li>
          <li><strong>SSH Keepalive:</strong> global interval in seconds (<code>0–3600 s</code>, default <code>30 s</code>; <code>0</code> disables keepalive).</li>
          <li><strong>10 color presets + Custom:</strong> Dark, Light, Dracula, Monokai, Nord, Solarized Dark, Solarized Light, Gruvbox Dark, Tokyo Night, Retro Green, or custom background/foreground/cursor colors — <strong>completely independent of the app Light/Dark theme</strong>, with a live preview.</li>
        </ul>

        {{capture:settings-terminal-themes|Settings → SSH Terminal: customize font, mouse paste, keepalive, and pick from 10 color presets or custom colors with live preview.}}

        <h3>Vault Security Tab, Multi-Vault &amp; Known Hosts</h3>
        <ul>
          <li><strong>Multi-Vault Management (<code>.cdrv</code> / <code>.db</code>):</strong> CD Remote uses SQLite in <code>DELETE</code> journal mode (single self-contained file safe for cloud-sync folders and USB drives). View and copy the active path, <strong>Open vault…</strong>, create a <strong>New vault…</strong>, <strong>Move vault…</strong> (optionally deleting the previous file), switch back to the default vault, or pick from up to <strong>10 recent vaults</strong>. If an external vault is missing at startup, a guided recovery dialog lets you locate it, switch to a recent vault, or fall back to the default vault.</li>
          <li><strong>Security mode &amp; master password:</strong> migrate cleanly between <em>Mode A (Master Password)</em> and <em>Mode B (Transparent Encryption)</em>, or change your master password while keeping all secrets encrypted and your current recovery key valid. <em>(Opening an external Mode B vault displays a helpful notice.)</em></li>
          <li><strong>Vault Recovery Key:</strong> in Mode A, check status, generate a recovery key for older vaults, or <strong>regenerate</strong> it anytime with your current master password (invalidating the previous key).</li>
        </ul>

        {{capture:settings-security-vault|Settings → Vault Security: manage multiple vaults, switch security modes or master password, rotate your recovery key, and inspect Known Hosts.}}

        <h4>Recovering your vault if you forget the master password</h4>
        <p>On the Unlock screen, click <strong>"Forgot password? Recover with recovery key"</strong>, paste your 160-bit key or click <em>Load from .txt file</em> to read your emergency kit, and set a new master password. Full access to all credentials is restored with zero data loss.</p>

        {{capture:unlock-recovery|Vault Unlock screen with direct access to the Recovery Key reset flow (manual entry or .txt emergency kit import).}}

        <h4>Known Hosts (SSH / SFTP — TOFU)</h4>
        <p>The first time you connect to an SSH or SFTP server, CD Remote displays its key type and <code>SHA-256</code> fingerprint. Clicking <strong>Trust &amp; Connect</strong> saves it to your vault. If the server's key ever changes later, a <strong>red security warning</strong> alerts you against <em>man-in-the-middle</em> attacks. Manage or delete saved host keys anytime under <em>Settings → Vault Security → Known Hosts</em> (for example, after reinstalling a server).</p>

        {{capture:tofu-host-key|SSH/SFTP Host Key verification (TOFU): inspect the server's SHA-256 fingerprint before trusting and connecting.}}
      `,
    },
    {
      id: 'shortcuts-faq',
      title: 'Keyboard Shortcuts & Troubleshooting',
      html: `
        <h3>Complete keyboard shortcuts reference</h3>
        <p>On macOS, global shortcuts such as <kbd>Ctrl</kbd>+<kbd>K</kbd> and <kbd>Ctrl</kbd>+<kbd>S</kbd> also work with <kbd>Cmd</kbd> (<kbd>⌘</kbd>).</p>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Scope</th><th>Shortcut</th><th>Action</th></tr>
            </thead>
            <tbody>
              <tr><td><strong>Global</strong></td><td><kbd>Ctrl</kbd>+<kbd>K</kbd> / <kbd>Cmd</kbd>+<kbd>K</kbd></td><td>Open Command Palette (works even inside terminals)</td></tr>
              <tr><td><strong>Global</strong></td><td><kbd>Ctrl</kbd>+<kbd>B</kbd></td><td>Toggle left sidebar (Sessions / SFTP)</td></tr>
              <tr><td><strong>Global</strong></td><td><kbd>Ctrl</kbd>+<kbd>1</kbd> / <kbd>2</kbd> / <kbd>3</kbd></td><td>Toggle Local Explorer / Console / Transfer Queue (on transfer tabs)</td></tr>
              <tr><td><strong>Global</strong></td><td><kbd>Ctrl</kbd>+<kbd>Tab</kbd> / <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Tab</kbd></td><td>Switch to next / previous tab (works inside terminals)</td></tr>
              <tr><td><strong>Global</strong></td><td><kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>D</kbd></td><td>Duplicate active tab (optional confirmation in Settings)</td></tr>
              <tr><td><strong>Explorer</strong></td><td><kbd>Ctrl</kbd>+<kbd>F</kbd></td><td>Live quick filter in active file pane</td></tr>
              <tr><td><strong>Explorer</strong></td><td><kbd>Alt</kbd>+<kbd>←</kbd> / <kbd>Alt</kbd>+<kbd>→</kbd></td><td>Navigate Back / Forward in directory history</td></tr>
              <tr><td><strong>Explorer</strong></td><td><kbd>↑/↓</kbd>, <kbd>Home/End</kbd>, <kbd>Shift</kbd>+<kbd>↑/↓</kbd></td><td>Navigate and range-select files</td></tr>
              <tr><td><strong>Explorer</strong></td><td><kbd>Ctrl</kbd>+<kbd>↑/↓</kbd> &amp; <kbd>Ctrl</kbd>+<kbd>Space</kbd></td><td>Move focus without clearing selection &amp; toggle item (FileZilla-style)</td></tr>
              <tr><td><strong>Explorer</strong></td><td><kbd>Ctrl</kbd>+<kbd>A</kbd> / <em>Type letters</em></td><td>Select all / Type-ahead filename jump</td></tr>
              <tr><td><strong>Explorer</strong></td><td><kbd>Enter</kbd> / <kbd>Backspace</kbd></td><td>Open folder or transfer selected file(s) / Go to parent folder</td></tr>
              <tr><td><strong>Explorer</strong></td><td><kbd>F6</kbd></td><td>Move selected file(s)/folder(s) between Local and Remote panes</td></tr>
              <tr><td><strong>Explorer</strong></td><td><kbd>Alt</kbd>+<kbd>Enter</kbd></td><td>Open Properties / POSIX permissions (<code>chmod</code>, single or multi-select)</td></tr>
              <tr><td><strong>Explorer</strong></td><td><kbd>F2</kbd> / <kbd>Delete</kbd> / <kbd>F5</kbd></td><td>Rename / Delete / Refresh active directory</td></tr>
              <tr><td><strong>Remote Editor</strong></td><td><kbd>Ctrl</kbd>+<kbd>S</kbd> / <kbd>Cmd</kbd>+<kbd>S</kbd></td><td>Save and upload file directly to server</td></tr>
              <tr><td><strong>Queue</strong></td><td><kbd>↑/↓</kbd>, <kbd>Shift</kbd>+<kbd>↑/↓</kbd>, <kbd>Ctrl</kbd>+<kbd>A</kbd>, <kbd>Delete</kbd></td><td>Navigate, multi-select, and remove queue entries</td></tr>
              <tr><td><strong>Terminal</strong></td><td><kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>C</kbd> / <kbd>V</kbd></td><td>Copy / Paste in SSH or Local terminal</td></tr>
              <tr><td><strong>Terminal</strong></td><td><kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>F</kbd></td><td>Search terminal (<kbd>Enter</kbd> next, <kbd>Shift</kbd>+<kbd>Enter</kbd> previous)</td></tr>
              <tr><td><strong>Terminal</strong></td><td><kbd>Ctrl</kbd>+Wheel / <kbd>Ctrl</kbd>+<kbd>0</kbd></td><td>Per-tab terminal font zoom (8–36 px) / reset size</td></tr>
              <tr><td><strong>SSH Terminal</strong></td><td><kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>R</kbd> (or <kbd>R</kbd> / <kbd>Enter</kbd>)</td><td>Reconnect dropped SSH tab (<kbd>R</kbd> reconnect / <kbd>Enter</kbd> close)</td></tr>
            </tbody>
          </table>
        </div>

        <h3>Frequently Asked Questions &amp; Troubleshooting</h3>
        <ul>
          <li><strong>I forgot my master password:</strong> click <em>"Forgot password? Recover with recovery key"</em> on the Unlock screen, enter your 160-bit recovery key or load your <code>.txt</code> emergency kit, and set a new password. Without a recovery key, encrypted credentials cannot be recovered by local cryptographic design.</li>
          <li><strong>"WARNING: Host key has changed!" on SSH/SFTP:</strong> if you reinstalled the server or regenerated its SSH keys, open <em>Settings → Vault Security → Known Hosts</em>, remove that host entry, and reconnect. If you did not expect a key change, check with your administrator before trusting.</li>
          <li><strong>The SSH server displays a <code>(yes/no)</code> login notice:</strong> some corporate firewalls and appliances require accepting a legal banner. CD Remote displays it interactively and remembers your acceptance per <code>host:port</code> while the text remains unchanged.</li>
          <li><strong>My external vault file is missing at startup:</strong> if your <code>.cdrv</code> file is on a disconnected drive or moved folder, the missing-vault dialog lets you browse to its new path, switch to a recent vault, or fall back to the default vault.</li>
          <li><strong>Encrypted Devolutions <code>.rdm</code> file is rejected:</strong> encrypted <code>.rdm</code> files cannot be parsed by third-party tools. Export again from RDM without encryption or export as <code>.json</code>.</li>
          <li><strong>I have a PuTTY <code>.ppk</code> private key:</strong> open it in PuTTYgen and export it as an OpenSSH key (<em>Conversions → Export OpenSSH key</em>) before loading it into CD Remote.</li>
          <li><strong>Certain remote filenames fail to download on Windows:</strong> for safety, Windows blocks control characters, trailing spaces/dots, NTFS Alternate Data Streams (<code>:</code>), and reserved DOS device names (<code>CON</code>, <code>PRN</code>, <code>AUX</code>, <code>NUL</code>, <code>COM1–9</code>, <code>LPT1–9</code>). Rename the file remotely before downloading to Windows.</li>
          <li><strong>TLS certificate error on FTPS:</strong> if your internal server uses a self-signed certificate, edit the session and enable <em>Accept self-signed / untrusted TLS certificates</em>.</li>
          <li><strong>FTP connects but fails to list directories:</strong> ensure <strong>Passive Mode (PASV)</strong> is enabled in the session settings (recommended behind routers and firewalls).</li>
        </ul>
      `,
    },
  ],
};
