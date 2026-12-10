window.CD_MANUAL_LANGS = window.CD_MANUAL_LANGS || {};
window.CD_MANUAL_LANGS.en = {
  pageTitle: "CD Remote — Complete User Manual",
  badge: "Manual v1.5",
  tocTitle: "Table of Contents",
  heroEyebrow: "Complete User Guide",
  heroTitle: "CD Remote User Manual",
  heroSubtitle: "A step-by-step guide to connecting to remote servers, transferring files securely, using the integrated SSH/Local terminal, managing your encrypted vault, and importing sessions from MobaXterm or Devolutions RDM — no prior experience required.",
  searchPlaceholder: "Search the manual (e.g. SFTP, MobaXterm, chmod, SSH key)...",
  searchResults: "Showing {{count}} matching sections.",
  printTooltip: "Print or Save as PDF",
  themeTooltip: "Toggle Light / Dark theme",
  footerText: "CD Remote · MIT License · Official User Manual",
  chapters: [
    {
      id: "intro",
      title: "Introduction & Core Concepts",
      html: `
        <p><strong>CD Remote</strong> is a free, open-source desktop client for Windows, macOS, and Linux that lets you <strong>transfer files</strong> between your computer and remote servers, and <strong>control remote or local machines via an integrated terminal</strong>. It runs 100% locally with no cloud accounts required.</p>

        <h3>Understanding Supported Protocols</h3>
        <p>If you are new to remote clients, a <em>protocol</em> is simply the communication language spoken between your computer and the server:</p>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Protocol</th><th>Default Port</th><th>What is it for?</th><th>Security</th></tr>
            </thead>
            <tbody>
              <tr><td><strong>SFTP</strong></td><td><code>22</code></td><td>Upload, download, and manage files on modern Linux/Unix servers.</td><td><strong>High</strong> (fully encrypted over SSH). Recommended.</td></tr>
              <tr><td><strong>FTP</strong></td><td><code>21</code></td><td>Classic file transfer on legacy servers or trusted internal networks.</td><td><strong>Low</strong> (credentials and data travel unencrypted).</td></tr>
              <tr><td><strong>FTPS Explicit</strong></td><td><code>21</code></td><td>Modern FTP that upgrades the connection to TLS immediately (<code>AUTH TLS</code>).</td><td><strong>High</strong> (TLS encrypted).</td></tr>
              <tr><td><strong>FTPS Implicit</strong></td><td><code>990</code></td><td>FTPS variant requiring TLS encryption from the very first packet.</td><td><strong>High</strong> (TLS encrypted).</td></tr>
              <tr><td><strong>SSH</strong></td><td><code>22</code></td><td>Open an interactive remote command-line terminal on a server.</td><td><strong>High</strong> (SSH encryption + host key verification).</td></tr>
              <tr><td><strong>Local Terminal</strong></td><td>—</td><td>Open a command shell on your own machine (WSL, PowerShell, CMD, Git Bash, Bash, Zsh, Fish).</td><td>Local (no network).</td></tr>
            </tbody>
          </table>
        </div>

        <h3>Quick Beginner Glossary</h3>
        <ul>
          <li><strong>Host / Server:</strong> the address of the machine you connect to — either a domain name (e.g. <code>server.example.com</code>) or an IP address (e.g. <code>192.168.1.50</code>).</li>
          <li><strong>Port:</strong> a number identifying the service on the server (typically <code>22</code> for SSH/SFTP, <code>21</code> for FTP/FTPS Explicit, and <code>990</code> for FTPS Implicit).</li>
          <li><strong>Passive Mode (PASV):</strong> enabled by default for FTP/FTPS; allows connections to work smoothly behind home or corporate routers and firewalls.</li>
          <li><strong>SSH Private Key:</strong> a much stronger alternative to passwords. It is a key file (OpenSSH or PEM format) proving your identity, optionally protected by a passphrase.</li>
          <li><strong>Encrypted Vault:</strong> the local SQLite database (<code>cd-remote.db</code>) storing your folders, sessions, and credentials encrypted with <strong>AES-256-GCM</strong>.</li>
        </ul>
      `
    },
    {
      id: "install",
      title: "Installation & First Launch",
      html: `
        <p>Download the installer for your operating system from the project's GitHub Releases page.</p>
        <div class="callout">
          <strong>Unsigned Installer Note</strong>
          <ul>
            <li><strong>Windows:</strong> if SmartScreen appears, click <em>More info → Run anyway</em>.</li>
            <li><strong>macOS:</strong> remove the quarantine flag with <code>xattr -cr "/Applications/CD Remote.app"</code> or allow it in <em>System Settings → Privacy &amp; Security</em>.</li>
            <li><strong>Linux:</strong> install the <code>.deb</code> or <code>.rpm</code> package, or make the <code>.AppImage</code> executable.</li>
          </ul>
        </div>

        <h3>Initial Setup Wizard</h3>
        <p>On first launch, CD Remote displays the Setup Wizard with two tabs:</p>
        {{capture:setup|CD Remote Setup Wizard: choose Mode A (Master Password), Mode B (Transparent Encryption), or restore directly from a JSON backup.}}

        <ol>
          <li><strong>New Vault:</strong> pick your language, theme, and <strong>Security Mode</strong>:
            <ul>
              <li><strong>Mode A — Master Password (recommended):</strong> choose a master password (min. 4 characters; a strong password is advised). CD Remote derives an in-memory key via <strong>Argon2id</strong> and encrypts secrets with <strong>AES-256-GCM</strong>. You unlock the vault on startup and can lock it anytime via the lock icon.</li>
              <li><strong>Mode B — Transparent Encryption:</strong> zero-prompt startup using a locally generated high-entropy key. Convenient on personal machines, though anyone logged into your OS account can open the app.</li>
            </ul>
          </li>
          <li><strong>From JSON Backup:</strong> migrate from another device by selecting your CD Remote <code>.json</code> backup file right on first launch to initialize the vault and restore folders, credentials, and sessions in one step.</li>
        </ol>

        <div class="callout tip">
          <strong>Can I switch between Mode A and Mode B later?</strong>
          Yes! Open <em>Settings → Vault Security</em> anytime to migrate between modes or change your master password without losing any data.
        </div>
      `
    },
    {
      id: "interface",
      title: "Interface Tour",
      html: `
        <p>Once unlocked, the main window is organized into four clean areas:</p>
        {{capture:workspace|Main CD Remote workspace: (1) Top Toolbar, (2) Quick Connect Bar, (3) Left Sessions Sidebar, and (4) Homepage with instant search and recent sessions.}}

        <ol>
          <li><strong>Top Toolbar:</strong>
            <ul>
              <li><strong>Toggle Sidebar (<kbd>Ctrl</kbd>+<kbd>B</kbd>):</strong> show/hide the sessions tree (or SFTP sidebar while in SSH).</li>
              <li><strong>Quick Connect:</strong> toggle the inline Quick Connect Bar.</li>
              <li><strong>Panel Toggles (visible on transfer tabs):</strong> independently toggle the <em>Local Explorer</em> (<kbd>Ctrl</kbd>+<kbd>1</kbd>), <em>Console</em> (<kbd>Ctrl</kbd>+<kbd>2</kbd>), and <em>Transfer Queue</em> (<kbd>Ctrl</kbd>+<kbd>3</kbd>).</li>
              <li><strong>Right Actions:</strong> <em>Credentials Manager</em>, <em>Import / Export</em>, <em>Settings</em>, <em>Lock Vault</em> (Mode A only), and <em>Help / About</em>.</li>
            </ul>
          </li>
          <li><strong>Quick Connect Bar:</strong> connect immediately without saving a session first. Select protocol, host, username, password, and port, then click <strong>Connect</strong>.
            <ul>
              <li><strong>Recent History:</strong> remembers recent quick connections (<strong>passwords are never stored</strong>). Click any item to pre-fill the bar.</li>
              <li><strong>Save to Tree:</strong> one-click save turns the bar's fields into a permanent saved session.</li>
            </ul>
          </li>
          <li><strong>Resizable Left Sidebar:</strong> drag its right divider to resize. Houses your hierarchical folders and saved sessions.</li>
          <li><strong>Interactive Homepage (when no tabs are open):</strong> features an <strong>instant search bar</strong> (by name or host) and quick-launch cards for your <strong>recently opened sessions</strong>.</li>
        </ol>
      `
    },
    {
      id: "sessions",
      title: "Organizing Sessions & Folders",
      html: `
        <p>Keep all your servers tidy using nested folders inside the left sidebar.</p>

        <h3>Creating Folders &amp; Sessions</h3>
        <ul>
          <li><strong>New Folder:</strong> click the folder icon in the sidebar header (or right-click an existing folder to create a subfolder).</li>
          <li><strong>New SSH / Local Terminal:</strong> create either a remote <strong>SSH</strong> session or a <strong>Local Terminal</strong> (WSL, PowerShell, CMD, Git Bash, Bash, Zsh, Fish, or custom shell path).</li>
          <li><strong>New Transfer Session:</strong> create <strong>SFTP</strong>, <strong>FTP</strong>, <strong>FTPS Explicit</strong>, or <strong>FTPS Implicit</strong> sessions with optional initial remote/local directories, passive mode (PASV), and self-signed TLS certificate acceptance.</li>
          <li><strong>Custom Icon Colors:</strong> assign distinct colors to folders and sessions to visually separate environments (e.g. red for Production, blue for Staging).</li>
        </ul>

        <h3>Drag &amp; Drop, Multi-Selection &amp; Duplication</h3>
        <ul>
          <li><strong>Drag &amp; Drop:</strong> drag sessions or folders to reorder them, drop them into another folder, or drop them on <em>Drop here to move to root</em>.</li>
          <li><strong>Multi-Selection:</strong> hold <kbd>Ctrl</kbd> for individual picks or <kbd>Shift</kbd> for a range, then right-click for bulk actions.</li>
          <li><strong>Duplicate Session:</strong> right-click → <em>Duplicate</em> creates an editable copy with all settings ready to tweak.</li>
          <li><strong>Deleting Folders:</strong> by default, child items move up one level; optionally check <em>Delete all nested subfolders and sessions</em> to remove everything inside.</li>
        </ul>
      `
    },
    {
      id: "credentials",
      title: "Credentials Manager & Authentication",
      html: `
        <p>CD Remote supports two flexible ways to store usernames, passwords, and SSH keys — all encrypted locally with <strong>AES-256-GCM</strong>:</p>
        {{capture:credentials|Reusable Credentials Manager (left) and per-session Authentication Mode selector (right).}}

        <h3>1. Reusable Credentials (Recommended for multiple servers)</h3>
        <p>Click the key icon in the top toolbar to manage reusable credentials. Link one credential to as many sessions as you want: when you rotate a password or SSH key in the Credentials Manager, <strong>every linked session updates automatically</strong>.</p>

        <h3>2. Manual (Exclusive) Per-Session Credentials</h3>
        <p>Inside any session, select <strong>Manual</strong> to enter credentials dedicated to that single server. If you later want to reuse them elsewhere, click <strong>"Save as reusable credential"</strong> to promote them to the vault in one click.</p>

        <h3>3. No Credential / Anonymous Access</h3>
        <p>Selecting <strong>None</strong> prompts you for temporary credentials on connect (never saved to disk) or lets you connect <strong>anonymously</strong> to public FTP servers.</p>

        <h3>Supported Authentication Methods</h3>
        <ul>
          <li><strong>Username &amp; Password:</strong> standard login. In manual mode you can uncheck "Remember password" to store only the username.</li>
          <li><strong>SSH Private Key (PEM / OpenSSH):</strong> paste the key or click <em>Load key file</em>, with optional passphrase support.</li>
          <li><strong>System SSH Agent:</strong> delegates authentication to your OS SSH agent.</li>
        </ul>
      `
    },
    {
      id: "transfers",
      title: "File Transfers (FTP, FTPS & SFTP)",
      html: `
        <p>Opening an FTP, FTPS, or SFTP session launches the dual-pane transfer workspace:</p>
        {{capture:transfer|Dual-pane transfer workspace: Local Explorer (left), Remote Explorer (right), Session Console (bottom left), and Transfer Queue (bottom right).}}

        <h3>Navigating Local &amp; Remote Explorers</h3>
        <ul>
          <li><strong>Editable Breadcrumb Bar:</strong> click any path segment to jump there, or click the edit icon to type an exact path (e.g. <code>/var/www/html</code>).</li>
          <li><strong>Directory Tree:</strong> optional toggle per pane to show a collapsible folder tree.</li>
          <li><strong>Hidden Files:</strong> hidden by default (including Windows <code>HIDDEN</code> attributes and Unix dot-files). Click the eye icon to toggle per pane.</li>
          <li><strong>High Performance:</strong> virtualized file tables smoothly render 10,000+ entries.</li>
        </ul>

        <h3>Uploading, Downloading &amp; File Operations</h3>
        <ul>
          <li><strong>Drag &amp; Drop:</strong> drag files or entire folders between Local and Remote panes, or drag directly <strong>from your OS file manager</strong> (Windows Explorer / macOS Finder / Linux) onto the remote pane to upload.</li>
          <li><strong>Right-Click Context Menu:</strong> <em>Upload / Download</em>, <em>Open</em>, <em>New Folder</em>, <em>Rename</em> (<kbd>F2</kbd>), <em>Delete</em> (<kbd>Delete</kbd>), <em>Copy path</em>, <em>Select all</em>, and <em>Properties / Permissions</em>.</li>
          <li><strong>POSIX Permissions (<code>chmod</code>):</strong> toggle Read/Write/Execute checkboxes for Owner, Group, and Others, or enter an octal mode (e.g. <code>755</code>, <code>644</code>).</li>
          <li><strong>One-Click SSH Jump:</strong> on any SFTP tab, click <strong>Open SSH Terminal</strong> in the header to open an SSH console on the same server.</li>
        </ul>
      `
    },
    {
      id: "queue",
      title: "Transfer Queue & Conflict Resolution",
      html: `
        <p>All uploads and downloads (including recursive directories) run asynchronously in the bottom <strong>Transfer Queue</strong>.</p>

        <h3>Queue Controls</h3>
        <ul>
          <li><strong>Live Telemetry:</strong> real-time progress bar, transfer speed, and ETA.</li>
          <li><strong>Byte-Level Pause &amp; Resume:</strong> pause large transfers and resume right where they left off (via SFTP seek or FTP <code>REST</code>, with automatic fallback).</li>
          <li><strong>Bulk Controls &amp; Filters:</strong> pause all, resume all, cancel all, clear finished, retry failed items, and filter by <em>All</em>, <em>Active</em>, <em>Completed</em>, or <em>Failed</em>.</li>
        </ul>

        <h3>File Conflict Resolution</h3>
        <p>When a target file already exists, CD Remote compares source and destination size and modification dates:</p>
        {{capture:conflicts|Left: Transfer Conflict Resolution modal. Right: SSH Host Key Verification (TOFU) with mismatch protection.}}
        <ul>
          <li><strong>Overwrite:</strong> replace the existing file.</li>
          <li><strong>Overwrite if newer or different size:</strong> ideal for incremental deployments.</li>
          <li><strong>Skip:</strong> leave the destination file untouched.</li>
          <li><strong>Auto-rename:</strong> save the incoming file as <code>file (1).ext</code>.</li>
          <li>Check <strong>"Apply this action to remaining conflicts"</strong> to handle the rest of the queue automatically.</li>
        </ul>
      `
    },
    {
      id: "console",
      title: "Console & Session Log",
      html: `
        <p>The <strong>Console / Session Log</strong> panel (<kbd>Ctrl</kbd>+<kbd>2</kbd>) shows a timestamped, color-coded log of every connection event, command, response, and error.</p>
        <ul>
          <li><strong>FTP &amp; FTPS:</strong> includes an input bar to send <strong>raw FTP commands</strong> (such as <code>SYST</code>, <code>FEAT</code>, <code>STAT</code>, or <code>SITE CHMOD 755 file</code>) directly to the server.</li>
          <li><strong>SFTP:</strong> because SFTP is a binary protocol over SSH, raw FTP commands are disabled and the console displays live SFTP session events.</li>
        </ul>
      `
    },
    {
      id: "ssh-terminal",
      title: "SSH Terminal, Local Terminal & SFTP Sidebar",
      html: `
        <p>CD Remote includes a full ANSI/256-color PTY terminal emulator powered by <code>@xterm/xterm</code> with seamless SFTP integration.</p>
        {{capture:ssh|Integrated SSH Terminal paired with the swappable SFTP sidebar and automatic "Follow terminal folder" synchronization.}}

        <h3>Terminal Features</h3>
        <ul>
          <li><strong>Native Local Shells:</strong> automatically detects installed <strong>WSL</strong> distros, Git Bash, PowerShell, and CMD on Windows; <code>$SHELL</code>, Bash, Zsh, and Fish on Linux/macOS — plus custom shell paths.</li>
          <li><strong>Smart Copy &amp; Paste:</strong> <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>C</kbd> / <kbd>V</kbd>, optional <em>Copy on select</em>, and a <strong>multiline paste confirmation modal</strong> to prevent accidental command execution.</li>
          <li><strong>Session Logging:</strong> click <strong>Log</strong> in the terminal header to record all terminal output to a plain-text file; click again to stop.</li>
          <li><strong>Quick Reconnect:</strong> if disconnected, press <kbd>R</kbd> to reconnect immediately or <kbd>Enter</kbd> to close the tab.</li>
        </ul>

        <h3>Seamless SSH ↔ SFTP Workflow</h3>
        <ul>
          <li><strong>Swappable SFTP Sidebar:</strong> from any connected SSH tab, click <strong>SFTP Panel</strong> (or switch the sidebar header from <em>Sessions</em> to <em>SFTP</em>) to browse remote files right beside your terminal.</li>
          <li><strong>Follow Terminal Folder:</strong> enable this checkbox so every <code>cd</code> command in your SSH terminal automatically updates the SFTP sidebar directory (manual sync button also included).</li>
          <li><strong>Quick File Actions:</strong> drag &amp; drop local files to upload, pick a destination folder to download, rename/delete/mkdir, or click <strong>Open SFTP</strong> for a full dual-pane SFTP tab.</li>
        </ul>
      `
    },
    {
      id: "tabs-split",
      title: "Multi-Tab & Split View",
      html: `
        <p>Run as many simultaneous sessions as you need, mixing SSH terminals, local shells, and FTP/SFTP workspaces.</p>
        <ul>
          <li><strong>Switch Tabs:</strong> click any tab or press <kbd>Ctrl</kbd>+<kbd>Tab</kbd> / <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Tab</kbd> (works even while focused inside an SSH terminal).</li>
          <li><strong>Reorder &amp; Duplicate:</strong> drag tabs horizontally to reorder them, or click the duplicate icon on a tab to open a second identical session.</li>
          <li><strong>Split View:</strong> use the layout buttons on the right of the tab bar to toggle <strong>Single view</strong>, <strong>Split side by side</strong>, or <strong>Split top and bottom</strong>. Drag the divider to resize panes.</li>
        </ul>
      `
    },
    {
      id: "import-export",
      title: "Import, Export & Migration (MobaXterm & Devolutions RDM)",
      html: `
        <p>Open <strong>Import / Export</strong> (<code>⇄</code>) from the top toolbar to back up your configuration or migrate sessions from other tools.</p>

        <h3>Exporting a CD Remote Backup (.json)</h3>
        <ol>
          <li>Open the <strong>Export</strong> tab.</li>
          <li>Choose whether to include <strong>usernames</strong> and <strong>encrypted passwords / SSH keys</strong>.</li>
          <li>If including secrets, set a <strong>dedicated export password</strong> (independent of your local master password). Secrets are encrypted with Argon2id + AES-256-GCM.</li>
        </ol>

        <h3>Importing a CD Remote Backup (.json)</h3>
        <p>Select your <code>.json</code> backup in the <strong>Import</strong> tab. Enter the export password if encrypted, then review the editable preview and choose <em>Import as new</em>, <em>Overwrite existing</em>, or <em>Skip</em> per item.</p>

        <h3>Migrating from MobaXterm (.mxtsessions) &amp; Devolutions RDM (.rdm / .json)</h3>
        <p>CD Remote automatically detects exports from <strong>MobaXterm</strong> (<code>.mxtsessions</code>) and <strong>Devolutions RDM</strong> (unencrypted <code>.rdm</code> XML and <code>.json</code>).</p>
        {{capture:import|External Import Preview (MobaXterm / Devolutions RDM): editable root folder, skipped protocols notice, inline reusable credential creation, and per-session credential assignment.}}

        <ol>
          <li><strong>Exporting from your previous client:</strong>
            <ul>
              <li><strong>MobaXterm:</strong> right-click your sessions tree → <em>Export sessions to file</em> (<code>.mxtsessions</code>).</li>
              <li><strong>Devolutions RDM:</strong> <em>File → Export → Export Session List (.rdm)</em> (unencrypted) or <em>Export as JSON (.json)</em>.</li>
            </ul>
          </li>
          <li><strong>Root Import Folder:</strong> CD Remote places all imported folders and connections inside a dedicated root folder named <code>MobaXterm_Import</code> or <code>RDM_Import</code> by default — you can rename it before importing.</li>
          <li><strong>Skipped Protocols:</strong> unsupported connection types (RDP, VNC, Telnet, Web Browser, etc.) are safely skipped and listed in a collapsible summary.</li>
          <li><strong>Per-Connection Credential Assignment:</strong>
            <ul>
              <li><strong>Exclusive:</strong> automatically selected and pre-filled whenever a <code>username</code> is detected in the source file; you can edit the username and optionally add a password or SSH key.</li>
              <li><strong>Reusable:</strong> assign any existing reusable credential from your vault, or click <strong>+ New reusable credential</strong> to create one on the fly.</li>
              <li><strong>Apply to All:</strong> assign a single reusable credential to every detected connection in one click.</li>
              <li><strong>No credential:</strong> leave empty to be prompted on connect.</li>
            </ul>
          </li>
          <li>Click <strong>Apply Import</strong> to commit everything in a single atomic transaction.</li>
        </ol>
      `
    },
    {
      id: "settings-security",
      title: "Settings, Customization & Known Hosts (TOFU)",
      html: `
        <p>Click the gear icon (<code>⚙</code>) in the top toolbar to configure CD Remote across three tabs:</p>
        {{capture:settings|Settings modal featuring General, SSH Terminal (fonts & 10 color schemes), and Vault Security / Known Hosts Manager.}}

        <h3>General Tab</h3>
        <ul>
          <li><strong>Theme:</strong> Light, Dark, or System.</li>
          <li><strong>Language:</strong> English, Spanish, Italian, French, or German (applies instantly).</li>
          <li><strong>Transfers:</strong> max concurrent transfers and global upload/download bandwidth limits in KB/s (<code>0</code> = unlimited).</li>
        </ul>

        <h3>SSH Terminal Tab</h3>
        <ul>
          <li><strong>Font Family &amp; Size:</strong> use any installed monospace or Nerd Font.</li>
          <li><strong>Copy on Select:</strong> automatically copy highlighted terminal text to the clipboard.</li>
          <li><strong>Independent Color Schemes:</strong> choose from <strong>10 built-in presets</strong> (Dark, Light, Dracula, Monokai, Nord, Solarized Dark/Light, Gruvbox, Tokyo Night, Retro Green) or define custom background, text, and cursor colors.</li>
        </ul>

        <h3>Vault Security &amp; Known Hosts Tab</h3>
        <ul>
          <li><strong>Security Mode Migration:</strong> switch seamlessly between Mode A and Mode B or rotate your master password with full transactional re-encryption.</li>
          <li><strong>Known Hosts (TOFU):</strong> on first SSH/SFTP connection, CD Remote displays the server's <code>SHA-256</code> fingerprint and saves it when you click <em>Trust &amp; Connect</em>. If a server's key ever changes, a red security warning alerts you to possible MITM attacks. Inspect or remove saved keys here anytime.</li>
        </ul>
      `
    },
    {
      id: "shortcuts-faq",
      title: "Keyboard Shortcuts & Troubleshooting",
      html: `
        <h3>Keyboard Shortcuts</h3>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Shortcut</th><th>Action</th></tr>
            </thead>
            <tbody>
              <tr><td><kbd>Ctrl</kbd> + <kbd>B</kbd></td><td>Toggle left sidebar (Sessions / SFTP)</td></tr>
              <tr><td><kbd>Ctrl</kbd> + <kbd>1</kbd></td><td>Toggle Local Explorer (on transfer tabs)</td></tr>
              <tr><td><kbd>Ctrl</kbd> + <kbd>2</kbd></td><td>Toggle Console / Session Log</td></tr>
              <tr><td><kbd>Ctrl</kbd> + <kbd>3</kbd></td><td>Toggle Transfer Queue</td></tr>
              <tr><td><kbd>Ctrl</kbd> + <kbd>Tab</kbd> / <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>Tab</kbd></td><td>Switch to next / previous open tab (works inside SSH terminals)</td></tr>
              <tr><td><kbd>F2</kbd></td><td>Rename selected file or folder</td></tr>
              <tr><td><kbd>Delete</kbd></td><td>Delete selected file(s) or folder(s)</td></tr>
              <tr><td><kbd>F5</kbd></td><td>Refresh active directory</td></tr>
              <tr><td><kbd>Backspace</kbd></td><td>Navigate to parent directory</td></tr>
              <tr><td><kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>C</kbd> / <kbd>V</kbd></td><td>Copy / Paste in SSH or Local terminal</td></tr>
            </tbody>
          </table>
        </div>

        <h3>Common Troubleshooting</h3>
        <ul>
          <li><strong>"WARNING: Host key has changed!" on SSH/SFTP:</strong> if you reinstalled the server or regenerated SSH host keys, go to <em>Settings → Vault Security → Known Hosts</em>, delete the old entry, and reconnect. Otherwise, verify with your administrator before trusting.</li>
          <li><strong>The server asks you to accept a notice (SSH/SFTP):</strong> some firewalls require it before logging in. CD Remote shows the text and, once you accept it, remembers it for that server until the text changes.</li>
          <li><strong>TLS certificate error on FTPS:</strong> edit the session and enable <em>Accept self-signed / untrusted TLS certificates</em> for internal servers using self-signed certs.</li>
          <li><strong>FTP connects but fails to list files (timeout):</strong> ensure <em>Passive mode (PASV)</em> is enabled in the session settings.</li>
          <li><strong>My PuTTY / MobaXterm SSH key is <code>.ppk</code>:</strong> convert it to OpenSSH format using PuTTYgen (<em>Conversions → Export OpenSSH key</em>), then load it into your CD Remote credential.</li>
          <li><strong>Encrypted <code>.rdm</code> file rejected:</strong> re-export from Devolutions RDM without encryption (plain <code>.rdm</code> XML or <code>.json</code>).</li>
        </ul>
      `
    }
  ]
};
