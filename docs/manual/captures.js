window.CD_MANUAL_CAPTURES = {
  setup: `<svg viewBox="0 0 860 420" xmlns="http://www.w3.org/2000/svg" font-family="Segoe UI, Inter, sans-serif">
  <rect width="860" height="420" rx="12" fill="#09090b"/>
  <rect x="180" y="24" width="500" height="372" rx="16" fill="#18181b" stroke="#27272a" stroke-width="1.5"/>
  <rect x="408" y="42" width="44" height="44" rx="12" fill="#4f46e5"/>
  <path d="M420 56l9 8-9 8" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
  <line x1="431" y1="72" x2="442" y2="72" stroke="#c7d2fe" stroke-width="2.5" stroke-linecap="round"/>
  <text x="430" y="108" fill="#f4f4f5" font-size="16" font-weight="700" text-anchor="middle">Welcome to CD Remote</text>
  <text x="430" y="126" fill="#a1a1aa" font-size="11" text-anchor="middle">Create a local encrypted vault or restore from JSON backup</text>
  <!-- Tabs -->
  <rect x="210" y="142" width="440" height="32" rx="8" fill="#09090b" stroke="#27272a"/>
  <rect x="214" y="146" width="214" height="24" rx="6" fill="#4f46e5"/>
  <text x="321" y="162" fill="#fff" font-size="11.5" font-weight="600" text-anchor="middle">New Vault</text>
  <text x="539" y="162" fill="#a1a1aa" font-size="11.5" font-weight="500" text-anchor="middle">From JSON Backup</text>
  <!-- Mode A -->
  <rect x="210" y="186" width="440" height="72" rx="10" fill="#1e1b4b" stroke="#6366f1" stroke-width="1.8"/>
  <circle cx="230" cy="208" r="7" fill="#4f46e5" stroke="#a5b4fc" stroke-width="2"/>
  <circle cx="230" cy="208" r="3" fill="#fff"/>
  <text x="248" y="212" fill="#e0e7ff" font-size="12.5" font-weight="700">Mode A — Master Password (Argon2id + AES-256-GCM)</text>
  <text x="248" y="230" fill="#a5b4fc" font-size="10.5">Maximum security. Key lives only in RAM. Prompts on startup.</text>
  <text x="248" y="245" fill="#a5b4fc" font-size="10.5">Supports encrypted credential export.</text>
  <!-- Mode B -->
  <rect x="210" y="268" width="440" height="58" rx="10" fill="#111115" stroke="#27272a"/>
  <circle cx="230" cy="290" r="7" fill="none" stroke="#52525b" stroke-width="2"/>
  <text x="248" y="294" fill="#e4e4e7" font-size="12.5" font-weight="600">Mode B — Transparent Encryption</text>
  <text x="248" y="312" fill="#a1a1aa" font-size="10.5">Zero-prompt startup using a local high-entropy key.</text>
  <!-- Password input + button -->
  <rect x="210" y="338" width="295" height="36" rx="8" fill="#09090b" stroke="#3f3f46"/>
  <text x="224" y="360" fill="#71717a" font-size="12">••••••••••••</text>
  <rect x="515" y="338" width="135" height="36" rx="8" fill="#4f46e5"/>
  <text x="582" y="360" fill="#fff" font-size="12" font-weight="600" text-anchor="middle">Get Started</text>
</svg>`,

  workspace: `<svg viewBox="0 0 860 470" xmlns="http://www.w3.org/2000/svg" font-family="Segoe UI, Inter, sans-serif">
  <rect width="860" height="470" rx="12" fill="#09090b" stroke="#27272a"/>
  <!-- Top Toolbar -->
  <rect x="1" y="1" width="858" height="42" rx="11" fill="#18181b"/>
  <line x1="0" y1="43" x2="860" y2="43" stroke="#27272a"/>
  <rect x="12" y="9" width="28" height="24" rx="6" fill="#312e81"/>
  <rect x="18" y="14" width="16" height="14" rx="2" fill="none" stroke="#a5b4fc" stroke-width="1.5"/>
  <line x1="23" y1="14" x2="23" y2="28" stroke="#a5b4fc" stroke-width="1.5"/>
  <rect x="48" y="9" width="112" height="24" rx="6" fill="#312e81"/>
  <text x="104" y="25" fill="#c7d2fe" font-size="11" font-weight="600" text-anchor="middle">⚡ Quick Connect</text>
  <!-- Right toolbar icons -->
  <rect x="692" y="9" width="26" height="24" rx="6" fill="#27272a"/>
  <text x="705" y="25" fill="#d4d4d8" font-size="12" text-anchor="middle">🔑</text>
  <rect x="724" y="9" width="26" height="24" rx="6" fill="#27272a"/>
  <text x="737" y="25" fill="#d4d4d8" font-size="12" text-anchor="middle">⇄</text>
  <rect x="756" y="9" width="26" height="24" rx="6" fill="#27272a"/>
  <text x="769" y="25" fill="#d4d4d8" font-size="12" text-anchor="middle">⚙</text>
  <rect x="788" y="9" width="26" height="24" rx="6" fill="#451a03"/>
  <text x="801" y="25" fill="#fbbf24" font-size="12" text-anchor="middle">🔒</text>
  <rect x="820" y="9" width="26" height="24" rx="6" fill="#27272a"/>
  <text x="833" y="25" fill="#d4d4d8" font-size="12" text-anchor="middle">?</text>
  <!-- Quick Connect Bar -->
  <rect x="1" y="44" width="858" height="38" fill="#111115"/>
  <line x1="0" y1="82" x2="860" y2="82" stroke="#27272a"/>
  <rect x="12" y="51" width="76" height="24" rx="6" fill="#09090b" stroke="#3f3f46"/>
  <text x="50" y="67" fill="#e4e4e7" font-size="11" text-anchor="middle">SFTP ▾</text>
  <rect x="96" y="51" width="185" height="24" rx="6" fill="#09090b" stroke="#3f3f46"/>
  <text x="106" y="67" fill="#a1a1aa" font-size="11" font-family="Consolas, monospace">prod.example.com</text>
  <rect x="289" y="51" width="115" height="24" rx="6" fill="#09090b" stroke="#3f3f46"/>
  <text x="299" y="67" fill="#a1a1aa" font-size="11" font-family="Consolas, monospace">deploy</text>
  <rect x="412" y="51" width="115" height="24" rx="6" fill="#09090b" stroke="#3f3f46"/>
  <text x="422" y="67" fill="#71717a" font-size="11">••••••••</text>
  <rect x="535" y="51" width="52" height="24" rx="6" fill="#09090b" stroke="#3f3f46"/>
  <text x="561" y="67" fill="#e4e4e7" font-size="11" font-family="Consolas, monospace" text-anchor="middle">22</text>
  <rect x="596" y="51" width="94" height="24" rx="6" fill="#4f46e5"/>
  <text x="643" y="67" fill="#fff" font-size="11" font-weight="600" text-anchor="middle">Connect</text>
  <rect x="698" y="51" width="74" height="24" rx="6" fill="#27272a"/>
  <text x="735" y="67" fill="#d4d4d8" font-size="10.5" text-anchor="middle">💾 Save</text>
  <rect x="780" y="51" width="66" height="24" rx="6" fill="#27272a"/>
  <text x="813" y="67" fill="#d4d4d8" font-size="10.5" text-anchor="middle">🕒 Hist.</text>
  <!-- Left Sidebar -->
  <rect x="1" y="83" width="235" height="386" fill="#111115"/>
  <line x1="236" y1="83" x2="236" y2="470" stroke="#27272a"/>
  <text x="16" y="106" fill="#a1a1aa" font-size="11" font-weight="700">SESSIONS</text>
  <rect x="148" y="91" width="24" height="22" rx="5" fill="#27272a"/>
  <text x="160" y="106" fill="#d4d4d8" font-size="11" text-anchor="middle">📁+</text>
  <rect x="176" y="91" width="24" height="22" rx="5" fill="#27272a"/>
  <text x="188" y="106" fill="#a855f7" font-size="11" text-anchor="middle">&gt;_</text>
  <rect x="204" y="91" width="24" height="22" rx="5" fill="#27272a"/>
  <text x="216" y="106" fill="#38bdf8" font-size="11" text-anchor="middle">⇄</text>
  <!-- Folder tree -->
  <text x="16" y="138" fill="#e4e4e7" font-size="12">▾ 📁 Production</text>
  <rect x="18" y="148" width="206" height="26" rx="6" fill="#1e1b4b"/>
  <text x="32" y="165" fill="#c084fc" font-size="11.5" font-weight="600">&gt;_ Web-01 (SSH)</text>
  <text x="32" y="191" fill="#38bdf8" font-size="11.5">⇄ Assets SFTP</text>
  <text x="32" y="215" fill="#38bdf8" font-size="11.5">⇄ Backup FTPS</text>
  <text x="16" y="246" fill="#e4e4e7" font-size="12">▾ 📁 MobaXterm_Import</text>
  <text x="32" y="270" fill="#c084fc" font-size="11.5">&gt;_ DB-Primary (SSH)</text>
  <text x="32" y="294" fill="#10b981" font-size="11.5">&gt;_ Local WSL Ubuntu</text>
  <!-- Main Homepage Area -->
  <text x="548" y="145" fill="#f4f4f5" font-size="20" font-weight="700" text-anchor="middle">CD Remote</text>
  <rect x="330" y="165" width="436" height="38" rx="10" fill="#18181b" stroke="#3f3f46"/>
  <text x="348" y="188" fill="#71717a" font-size="12">🔍 Search sessions by name or host...</text>
  <text x="330" y="232" fill="#a1a1aa" font-size="11" font-weight="700">RECENTLY OPENED SESSIONS</text>
  <!-- Recent cards -->
  <rect x="330" y="246" width="210" height="68" rx="10" fill="#18181b" stroke="#27272a"/>
  <text x="346" y="272" fill="#c084fc" font-size="12.5" font-weight="600">&gt;_ Web-01</text>
  <text x="346" y="292" fill="#71717a" font-size="10.5" font-family="Consolas, monospace">ssh://10.0.1.12:22</text>
  <rect x="556" y="246" width="210" height="68" rx="10" fill="#18181b" stroke="#27272a"/>
  <text x="572" y="272" fill="#38bdf8" font-size="12.5" font-weight="600">⇄ Assets SFTP</text>
  <text x="572" y="292" fill="#71717a" font-size="10.5" font-family="Consolas, monospace">sftp://cdn.site.com:22</text>
  <!-- Callout Badges -->
  <circle cx="104" cy="21" r="10" fill="#ef4444"/><text x="104" y="25" fill="#fff" font-size="10" font-weight="700" text-anchor="middle">1</text>
  <circle cx="643" cy="63" r="10" fill="#ef4444"/><text x="643" y="67" fill="#fff" font-size="10" font-weight="700" text-anchor="middle">2</text>
  <circle cx="120" cy="102" r="10" fill="#ef4444"/><text x="120" y="106" fill="#fff" font-size="10" font-weight="700" text-anchor="middle">3</text>
  <circle cx="750" cy="184" r="10" fill="#ef4444"/><text x="750" y="188" fill="#fff" font-size="10" font-weight="700" text-anchor="middle">4</text>
</svg>`,

  transfer: `<svg viewBox="0 0 860 480" xmlns="http://www.w3.org/2000/svg" font-family="Segoe UI, Inter, sans-serif">
  <rect width="860" height="480" rx="12" fill="#09090b" stroke="#27272a"/>
  <!-- Session Status Bar -->
  <rect x="1" y="1" width="858" height="36" rx="11" fill="#18181b"/>
  <circle cx="20" cy="19" r="5" fill="#10b981"/>
  <text x="32" y="23" fill="#e4e4e7" font-size="11.5" font-weight="600">Connected · sftp://prod.example.com:22</text>
  <rect x="625" y="7" width="128" height="24" rx="6" fill="#312e81"/>
  <text x="689" y="23" fill="#c7d2fe" font-size="10.5" font-weight="600" text-anchor="middle">&gt;_ Open SSH Terminal</text>
  <rect x="760" y="7" width="86" height="24" rx="6" fill="#27272a"/>
  <text x="803" y="23" fill="#f87171" font-size="10.5" font-weight="600" text-anchor="middle">Disconnect</text>
  <!-- Dual Panes -->
  <!-- Local Explorer -->
  <rect x="10" y="46" width="415" height="236" rx="8" fill="#111115" stroke="#27272a"/>
  <rect x="11" y="47" width="413" height="30" rx="7" fill="#18181b"/>
  <text x="22" y="66" fill="#a1a1aa" font-size="11" font-weight="700">LOCAL EXPLORER</text>
  <rect x="145" y="52" width="215" height="20" rx="5" fill="#09090b" stroke="#3f3f46"/>
  <text x="153" y="66" fill="#d4d4d8" font-size="10.5" font-family="Consolas, monospace">C:\Projects\webapp\dist</text>
  <text x="392" y="66" fill="#a1a1aa" font-size="10.5">👁 ↻</text>
  <text x="22" y="96" fill="#71717a" font-size="10" font-weight="700">NAME</text>
  <text x="275" y="96" fill="#71717a" font-size="10" font-weight="700">SIZE</text>
  <text x="345" y="96" fill="#71717a" font-size="10" font-weight="700">MODIFIED</text>
  <line x1="11" y1="103" x2="424" y2="103" stroke="#27272a"/>
  <text x="22" y="123" fill="#e4e4e7" font-size="11.5">📁 assets/</text><text x="275" y="123" fill="#71717a" font-size="11">—</text>
  <rect x="14" y="132" width="407" height="24" rx="4" fill="#1e1b4b"/>
  <text x="22" y="148" fill="#e0e7ff" font-size="11.5">📄 index.html</text><text x="275" y="148" fill="#a5b4fc" font-size="11">4.2 KB</text>
  <text x="22" y="174" fill="#e4e4e7" font-size="11.5">📄 bundle.js</text><text x="275" y="174" fill="#a1a1aa" font-size="11">1.84 MB</text>
  <text x="22" y="198" fill="#e4e4e7" font-size="11.5">📄 styles.css</text><text x="275" y="198" fill="#a1a1aa" font-size="11">86.1 KB</text>
  <text x="22" y="268" fill="#71717a" font-size="10.5">4 items · 1 selected · Drag &amp; Drop ↔</text>
  <!-- Remote Explorer -->
  <rect x="435" y="46" width="415" height="236" rx="8" fill="#111115" stroke="#27272a"/>
  <rect x="436" y="47" width="413" height="30" rx="7" fill="#18181b"/>
  <text x="447" y="66" fill="#38bdf8" font-size="11" font-weight="700">REMOTE EXPLORER</text>
  <rect x="575" y="52" width="210" height="20" rx="5" fill="#09090b" stroke="#3f3f46"/>
  <text x="583" y="66" fill="#d4d4d8" font-size="10.5" font-family="Consolas, monospace">/var/www/html</text>
  <text x="815" y="66" fill="#a1a1aa" font-size="10.5">👁 ↻</text>
  <text x="447" y="96" fill="#71717a" font-size="10" font-weight="700">NAME</text>
  <text x="665" y="96" fill="#71717a" font-size="10" font-weight="700">SIZE</text>
  <text x="735" y="96" fill="#71717a" font-size="10" font-weight="700">PERMS</text>
  <line x1="436" y1="103" x2="849" y2="103" stroke="#27272a"/>
  <text x="447" y="123" fill="#e4e4e7" font-size="11.5">📁 uploads/</text><text x="665" y="123" fill="#71717a" font-size="11">—</text><text x="735" y="123" fill="#a1a1aa" font-size="10.5" font-family="Consolas, monospace">drwxr-xr-x</text>
  <text x="447" y="148" fill="#e4e4e7" font-size="11.5">📄 nginx.conf</text><text x="665" y="148" fill="#a1a1aa" font-size="11">2.1 KB</text><text x="735" y="148" fill="#a1a1aa" font-size="10.5" font-family="Consolas, monospace">-rw-r--r--</text>
  <text x="447" y="174" fill="#e4e4e7" font-size="11.5">📄 release.tar.gz</text><text x="665" y="174" fill="#a1a1aa" font-size="11">42.6 MB</text><text x="735" y="174" fill="#a1a1aa" font-size="10.5" font-family="Consolas, monospace">-rw-r-----</text>
  <!-- Bottom: Console & Transfer Queue -->
  <rect x="10" y="292" width="320" height="178" rx="8" fill="#111115" stroke="#27272a"/>
  <text x="22" y="312" fill="#a1a1aa" font-size="10.5" font-weight="700">CONSOLE / SESSION LOG</text>
  <text x="22" y="334" fill="#34d399" font-size="10.5" font-family="Consolas, monospace">[12:01:02] Connected to prod.example.com</text>
  <text x="22" y="352" fill="#93c5fd" font-size="10.5" font-family="Consolas, monospace">[12:01:03] SFTP subsystem initialized</text>
  <text x="22" y="370" fill="#a1a1aa" font-size="10.5" font-family="Consolas, monospace">[12:01:04] LIST /var/www/html (3 items)</text>
  <text x="22" y="388" fill="#c084fc" font-size="10.5" font-family="Consolas, monospace">[12:01:15] UPLOAD bundle.js → /var/www/html</text>
  <!-- Transfer Queue -->
  <rect x="340" y="292" width="510" height="178" rx="8" fill="#111115" stroke="#27272a"/>
  <text x="354" y="312" fill="#a1a1aa" font-size="10.5" font-weight="700">TRANSFER QUEUE</text>
  <rect x="650" y="298" width="58" height="20" rx="5" fill="#27272a"/><text x="679" y="312" fill="#e4e4e7" font-size="10" text-anchor="middle">⏸ Pause</text>
  <rect x="714" y="298" width="60" height="20" rx="5" fill="#27272a"/><text x="744" y="312" fill="#e4e4e7" font-size="10" text-anchor="middle">▶ Resume</text>
  <rect x="780" y="298" width="58" height="20" rx="5" fill="#27272a"/><text x="809" y="312" fill="#e4e4e7" font-size="10" text-anchor="middle">Clear</text>
  <!-- Progress rows -->
  <text x="354" y="344" fill="#e4e4e7" font-size="11.5">⬆ bundle.js</text>
  <rect x="468" y="334" width="180" height="10" rx="5" fill="#27272a"/>
  <rect x="468" y="334" width="126" height="10" rx="5" fill="#6366f1"/>
  <text x="658" y="344" fill="#a5b4fc" font-size="10.5" font-family="Consolas, monospace">70% · 4.2 MB/s · 2s</text>
  <text x="354" y="376" fill="#e4e4e7" font-size="11.5">⬇ release.tar.gz</text>
  <rect x="468" y="366" width="180" height="10" rx="5" fill="#27272a"/>
  <rect x="468" y="366" width="76" height="10" rx="5" fill="#f59e0b"/>
  <text x="658" y="376" fill="#fcd34d" font-size="10.5">Paused (byte-resume)</text>
  <text x="354" y="408" fill="#a1a1aa" font-size="11.5">⬆ index.html</text>
  <rect x="468" y="398" width="180" height="10" rx="5" fill="#10b981"/>
  <text x="658" y="408" fill="#6ee7b7" font-size="10.5">Completed</text>
</svg>`,

  ssh: `<svg viewBox="0 0 860 450" xmlns="http://www.w3.org/2000/svg" font-family="Segoe UI, Inter, sans-serif">
  <rect width="860" height="450" rx="12" fill="#09090b" stroke="#27272a"/>
  <!-- Left SFTP Sidebar (Swappable) -->
  <rect x="1" y="1" width="250" height="448" rx="11" fill="#111115"/>
  <line x1="251" y1="0" x2="251" y2="450" stroke="#27272a"/>
  <!-- Mode Toggle: Sessions | SFTP -->
  <rect x="10" y="10" width="230" height="28" rx="7" fill="#18181b" stroke="#27272a"/>
  <text x="68" y="28" fill="#a1a1aa" font-size="11" font-weight="600" text-anchor="middle">Sessions</text>
  <rect x="126" y="13" width="111" height="22" rx="5" fill="#0284c7"/>
  <text x="181" y="28" fill="#fff" font-size="11" font-weight="700" text-anchor="middle">SFTP</text>
  <!-- Follow terminal checkbox -->
  <rect x="10" y="48" width="230" height="26" rx="6" fill="#0c4a6e" fill-opacity="0.35" stroke="#0369a1"/>
  <text x="20" y="65" fill="#7dd3fc" font-size="10.5" font-weight="600">☑ Follow terminal folder</text>
  <text x="220" y="65" fill="#7dd3fc" font-size="11">↻</text>
  <rect x="10" y="82" width="230" height="24" rx="5" fill="#09090b" stroke="#3f3f46"/>
  <text x="18" y="98" fill="#d4d4d8" font-size="10.5" font-family="Consolas, monospace">/var/www/app</text>
  <text x="16" y="128" fill="#e4e4e7" font-size="11.5">📁 config/</text>
  <text x="16" y="152" fill="#e4e4e7" font-size="11.5">📁 logs/</text>
  <text x="16" y="176" fill="#e4e4e7" font-size="11.5">📄 docker-compose.yml</text>
  <text x="16" y="200" fill="#e4e4e7" font-size="11.5">📄 .env.production</text>
  <text x="16" y="432" fill="#71717a" font-size="10">Drop local files here to upload</text>
  <!-- Right: SSH Terminal Header + xterm -->
  <rect x="252" y="1" width="607" height="36" fill="#18181b"/>
  <line x1="252" y1="37" x2="860" y2="37" stroke="#27272a"/>
  <circle cx="270" cy="19" r="5" fill="#10b981"/>
  <text x="282" y="23" fill="#e4e4e7" font-size="11.5" font-weight="600">Web-01 · deploy@10.0.1.12:22</text>
  <rect x="572" y="7" width="84" height="22" rx="5" fill="#0284c7"/>
  <text x="614" y="22" fill="#fff" font-size="10.5" font-weight="600" text-anchor="middle">SFTP Panel</text>
  <rect x="662" y="7" width="76" height="22" rx="5" fill="#27272a"/>
  <text x="700" y="22" fill="#d4d4d8" font-size="10.5" text-anchor="middle">Open SFTP</text>
  <rect x="744" y="7" width="54" height="22" rx="5" fill="#7f1d1d"/>
  <text x="771" y="22" fill="#fca5a5" font-size="10.5" font-weight="600" text-anchor="middle">● Log</text>
  <rect x="804" y="7" width="46" height="22" rx="5" fill="#27272a"/>
  <text x="827" y="22" fill="#d4d4d8" font-size="10.5" text-anchor="middle">Split</text>
  <!-- Terminal output -->
  <rect x="252" y="38" width="607" height="411" fill="#09090b"/>
  <text x="270" y="68" fill="#10b981" font-size="12.5" font-family="Cascadia Code, Consolas, monospace">deploy@web-01</text>
  <text x="372" y="68" fill="#e4e4e7" font-size="12.5" font-family="Cascadia Code, Consolas, monospace">:</text>
  <text x="380" y="68" fill="#60a5fa" font-size="12.5" font-family="Cascadia Code, Consolas, monospace">/var/www/app</text>
  <text x="476" y="68" fill="#e4e4e7" font-size="12.5" font-family="Cascadia Code, Consolas, monospace">$ docker compose ps</text>
  <text x="270" y="96" fill="#a1a1aa" font-size="11.5" font-family="Cascadia Code, Consolas, monospace">NAME            STATUS          PORTS</text>
  <text x="270" y="118" fill="#e4e4e7" font-size="11.5" font-family="Cascadia Code, Consolas, monospace">app-nginx-1     Up 14 days      0.0.0.0:443-&gt;443/tcp</text>
  <text x="270" y="140" fill="#e4e4e7" font-size="11.5" font-family="Cascadia Code, Consolas, monospace">app-api-1       Up 14 days      8080/tcp</text>
  <text x="270" y="176" fill="#10b981" font-size="12.5" font-family="Cascadia Code, Consolas, monospace">deploy@web-01</text>
  <text x="372" y="176" fill="#e4e4e7" font-size="12.5" font-family="Cascadia Code, Consolas, monospace">:</text>
  <text x="380" y="176" fill="#60a5fa" font-size="12.5" font-family="Cascadia Code, Consolas, monospace">/var/www/app</text>
  <text x="476" y="176" fill="#e4e4e7" font-size="12.5" font-family="Cascadia Code, Consolas, monospace">$ tail -f logs/access.log</text>
  <rect x="668" y="163" width="8" height="16" fill="#818cf8"/>
</svg>`,

  credentials: `<svg viewBox="0 0 860 390" xmlns="http://www.w3.org/2000/svg" font-family="Segoe UI, Inter, sans-serif">
  <rect width="860" height="390" rx="12" fill="#09090b" stroke="#27272a"/>
  <!-- Left: Reusable Credentials Vault -->
  <rect x="18" y="18" width="404" height="354" rx="12" fill="#18181b" stroke="#27272a"/>
  <text x="36" y="46" fill="#f4f4f5" font-size="14" font-weight="700">🔑 Credentials Manager (Reusable)</text>
  <text x="36" y="64" fill="#a1a1aa" font-size="10.5">Encrypted with AES-256-GCM · Shared across multiple sessions</text>
  <rect x="36" y="80" width="368" height="62" rx="9" fill="#111115" stroke="#3f3f46"/>
  <text x="50" y="103" fill="#e4e4e7" font-size="12" font-weight="600">Prod Deploy Key</text>
  <text x="50" y="122" fill="#a1a1aa" font-size="10.5" font-family="Consolas, monospace">deploy · SSH Private Key (Passphrase)</text>
  <rect x="315" y="96" width="76" height="22" rx="5" fill="#064e3b"/><text x="353" y="111" fill="#6ee7b7" font-size="10" text-anchor="middle">Encrypted</text>
  <rect x="36" y="152" width="368" height="62" rx="9" fill="#111115" stroke="#3f3f46"/>
  <text x="50" y="175" fill="#e4e4e7" font-size="12" font-weight="600">FTP Staging Admin</text>
  <text x="50" y="194" fill="#a1a1aa" font-size="10.5" font-family="Consolas, monospace">ftpadmin · Username &amp; Password</text>
  <rect x="315" y="168" width="76" height="22" rx="5" fill="#064e3b"/><text x="353" y="183" fill="#6ee7b7" font-size="10" text-anchor="middle">Encrypted</text>
  <rect x="36" y="224" width="368" height="62" rx="9" fill="#111115" stroke="#3f3f46"/>
  <text x="50" y="247" fill="#e4e4e7" font-size="12" font-weight="600">System SSH Agent</text>
  <text x="50" y="266" fill="#a1a1aa" font-size="10.5" font-family="Consolas, monospace">ubuntu · OS SSH Agent</text>
  <rect x="36" y="316" width="150" height="34" rx="8" fill="#4f46e5"/>
  <text x="111" y="337" fill="#fff" font-size="11.5" font-weight="600" text-anchor="middle">+ New Credential</text>
  <!-- Right: Per-Session Auth Selector -->
  <rect x="438" y="18" width="404" height="354" rx="12" fill="#18181b" stroke="#27272a"/>
  <text x="456" y="46" fill="#f4f4f5" font-size="14" font-weight="700">Session Authentication Modes</text>
  <rect x="456" y="64" width="368" height="32" rx="8" fill="#09090b" stroke="#27272a"/>
  <rect x="460" y="68" width="118" height="24" rx="6" fill="#4f46e5"/>
  <text x="519" y="84" fill="#fff" font-size="11" font-weight="600" text-anchor="middle">Manual (Exclusive)</text>
  <text x="640" y="84" fill="#a1a1aa" font-size="11" text-anchor="middle">Reusable</text>
  <text x="760" y="84" fill="#a1a1aa" font-size="11" text-anchor="middle">None</text>
  <text x="456" y="122" fill="#a1a1aa" font-size="11">Username</text>
  <rect x="456" y="130" width="368" height="32" rx="7" fill="#09090b" stroke="#3f3f46"/>
  <text x="468" y="150" fill="#e4e4e7" font-size="11.5" font-family="Consolas, monospace">root</text>
  <text x="456" y="184" fill="#a1a1aa" font-size="11">Password / SSH Private Key</text>
  <rect x="456" y="192" width="368" height="32" rx="7" fill="#09090b" stroke="#3f3f46"/>
  <text x="468" y="212" fill="#71717a" font-size="11.5">••••••••••••</text>
  <rect x="456" y="242" width="368" height="44" rx="8" fill="#1e1b4b" stroke="#4f46e5"/>
  <text x="470" y="268" fill="#c7d2fe" font-size="11" font-weight="600">⬆ Save as reusable credential (promote to Vault)</text>
  <text x="456" y="314" fill="#a1a1aa" font-size="10.5">Tip: Reusable credentials update every linked session</text>
  <text x="456" y="330" fill="#a1a1aa" font-size="10.5">automatically when you rotate a password or SSH key.</text>
</svg>`,

  import: `<svg viewBox="0 0 860 470" xmlns="http://www.w3.org/2000/svg" font-family="Segoe UI, Inter, sans-serif">
  <rect width="860" height="470" rx="12" fill="#09090b" stroke="#27272a"/>
  <rect x="18" y="14" width="824" height="442" rx="14" fill="#18181b" stroke="#27272a"/>
  <text x="36" y="42" fill="#f4f4f5" font-size="14.5" font-weight="700">⇄ Import / Export Configuration — External Import Preview</text>
  <!-- Root folder banner -->
  <rect x="36" y="58" width="788" height="68" rx="10" fill="#111115" stroke="#27272a"/>
  <rect x="50" y="68" width="110" height="20" rx="5" fill="#312e81"/>
  <text x="105" y="82" fill="#c7d2fe" font-size="10.5" font-weight="700" text-anchor="middle">Devolutions RDM</text>
  <text x="172" y="82" fill="#a1a1aa" font-size="11">Sessions: 3/3 · Folders: 3</text>
  <text x="50" y="110" fill="#d4d4d8" font-size="11.5" font-weight="600">📁 Root import folder:</text>
  <rect x="195" y="93" width="320" height="24" rx="6" fill="#09090b" stroke="#6366f1"/>
  <text x="205" y="109" fill="#f4f4f5" font-size="11.5" font-family="Consolas, monospace">RDM_Import</text>
  <!-- Skipped banner -->
  <rect x="36" y="136" width="788" height="30" rx="8" fill="#451a03" fill-opacity="0.45" stroke="#92400e"/>
  <text x="50" y="155" fill="#fcd34d" font-size="11" font-weight="600">⚠ 2 entries skipped (unsupported protocol: RDP, VNC) ▸</text>
  <!-- Reusable toolbar -->
  <rect x="36" y="176" width="788" height="42" rx="9" fill="#111115" stroke="#27272a"/>
  <rect x="48" y="185" width="174" height="24" rx="6" fill="#1e1b4b" stroke="#4f46e5"/>
  <text x="135" y="201" fill="#c7d2fe" font-size="10.5" font-weight="600" text-anchor="middle">+ New reusable credential</text>
  <text x="412" y="201" fill="#a1a1aa" font-size="10.5">Apply reusable to all:</text>
  <rect x="530" y="185" width="184" height="24" rx="6" fill="#09090b" stroke="#3f3f46"/>
  <text x="540" y="201" fill="#e4e4e7" font-size="10.5">[New] Infra Key (devops) ▾</text>
  <rect x="722" y="185" width="90" height="24" rx="6" fill="#27272a"/>
  <text x="767" y="201" fill="#e4e4e7" font-size="10.5" font-weight="600" text-anchor="middle">Apply to all</text>
  <!-- Session Row 1 (Exclusive) -->
  <rect x="36" y="228" width="788" height="82" rx="10" fill="#111115" stroke="#27272a"/>
  <rect x="48" y="238" width="106" height="20" rx="4" fill="#27272a"/><text x="101" y="252" fill="#d4d4d8" font-size="10" text-anchor="middle">📁 Prod / Linux</text>
  <rect x="162" y="237" width="170" height="22" rx="5" fill="#09090b" stroke="#3f3f46"/><text x="170" y="252" fill="#f4f4f5" font-size="11">App Node 01</text>
  <rect x="340" y="237" width="66" height="22" rx="5" fill="#09090b" stroke="#3f3f46"/><text x="373" y="252" fill="#c084fc" font-size="10.5" text-anchor="middle">SSH ▾</text>
  <rect x="414" y="237" width="160" height="22" rx="5" fill="#09090b" stroke="#3f3f46"/><text x="422" y="252" fill="#d4d4d8" font-size="10.5" font-family="Consolas, monospace">192.168.10.20</text>
  <rect x="582" y="237" width="52" height="22" rx="5" fill="#09090b" stroke="#3f3f46"/><text x="608" y="252" fill="#d4d4d8" font-size="10.5" text-anchor="middle">2222</text>
  <rect x="706" y="237" width="106" height="22" rx="5" fill="#09090b" stroke="#3f3f46"/><text x="759" y="252" fill="#6ee7b7" font-size="10.5" text-anchor="middle">Import ▾</text>
  <line x1="48" y1="268" x2="812" y2="268" stroke="#27272a"/>
  <text x="50" y="292" fill="#a1a1aa" font-size="11">🔑</text>
  <rect x="70" y="276" width="104" height="22" rx="5" fill="#09090b" stroke="#6366f1"/><text x="122" y="291" fill="#e0e7ff" font-size="10.5" text-anchor="middle">Exclusive ▾</text>
  <rect x="182" y="276" width="128" height="22" rx="5" fill="#09090b" stroke="#3f3f46"/><text x="190" y="291" fill="#e4e4e7" font-size="10.5" font-family="Consolas, monospace">devops</text>
  <rect x="318" y="276" width="136" height="22" rx="5" fill="#09090b" stroke="#3f3f46"/><text x="386" y="291" fill="#d4d4d8" font-size="10.5" text-anchor="middle">Password ▾</text>
  <rect x="462" y="276" width="180" height="22" rx="5" fill="#09090b" stroke="#3f3f46"/><text x="470" y="291" fill="#71717a" font-size="10.5">Optional password...</text>
  <!-- Session Row 2 (Reusable) -->
  <rect x="36" y="318" width="788" height="82" rx="10" fill="#111115" stroke="#27272a"/>
  <rect x="48" y="328" width="106" height="20" rx="4" fill="#27272a"/><text x="101" y="342" fill="#d4d4d8" font-size="10" text-anchor="middle">📁 Storage</text>
  <rect x="162" y="327" width="170" height="22" rx="5" fill="#09090b" stroke="#3f3f46"/><text x="170" y="342" fill="#f4f4f5" font-size="11">Backup FTPS</text>
  <rect x="340" y="327" width="66" height="22" rx="5" fill="#09090b" stroke="#3f3f46"/><text x="373" y="342" fill="#38bdf8" font-size="10" text-anchor="middle">FTPS ▾</text>
  <rect x="414" y="327" width="160" height="22" rx="5" fill="#09090b" stroke="#3f3f46"/><text x="422" y="342" fill="#d4d4d8" font-size="10.5" font-family="Consolas, monospace">files.internal</text>
  <rect x="582" y="327" width="52" height="22" rx="5" fill="#09090b" stroke="#3f3f46"/><text x="608" y="342" fill="#d4d4d8" font-size="10.5" text-anchor="middle">21</text>
  <rect x="706" y="327" width="106" height="22" rx="5" fill="#09090b" stroke="#3f3f46"/><text x="759" y="342" fill="#6ee7b7" font-size="10.5" text-anchor="middle">Import ▾</text>
  <line x1="48" y1="358" x2="812" y2="358" stroke="#27272a"/>
  <text x="50" y="382" fill="#a1a1aa" font-size="11">🔑</text>
  <rect x="70" y="366" width="104" height="22" rx="5" fill="#09090b" stroke="#10b981"/><text x="122" y="381" fill="#6ee7b7" font-size="10.5" text-anchor="middle">Reusable ▾</text>
  <rect x="182" y="366" width="320" height="22" rx="5" fill="#09090b" stroke="#3f3f46"/><text x="192" y="381" fill="#e4e4e7" font-size="10.5">[New] Infra Key (devops) ▾</text>
  <!-- Apply button -->
  <rect x="692" y="412" width="132" height="32" rx="8" fill="#4f46e5"/>
  <text x="758" y="432" fill="#fff" font-size="12" font-weight="600" text-anchor="middle">Apply Import</text>
</svg>`,

  conflicts: `<svg viewBox="0 0 860 360" xmlns="http://www.w3.org/2000/svg" font-family="Segoe UI, Inter, sans-serif">
  <rect width="860" height="360" rx="12" fill="#09090b" stroke="#27272a"/>
  <!-- Left: Transfer Conflict Modal -->
  <rect x="18" y="18" width="404" height="324" rx="12" fill="#18181b" stroke="#27272a"/>
  <text x="36" y="46" fill="#f4f4f5" font-size="13.5" font-weight="700">⚠ Destination File Already Exists</text>
  <text x="36" y="66" fill="#a1a1aa" font-size="11">"bundle.js" already exists at /var/www/html</text>
  <rect x="36" y="80" width="178" height="58" rx="8" fill="#111115" stroke="#27272a"/>
  <text x="48" y="100" fill="#a1a1aa" font-size="10" font-weight="700">SOURCE</text>
  <text x="48" y="118" fill="#e4e4e7" font-size="11">1.84 MB · Today 12:04</text>
  <rect x="226" y="80" width="178" height="58" rx="8" fill="#111115" stroke="#27272a"/>
  <text x="238" y="100" fill="#a1a1aa" font-size="10" font-weight="700">DESTINATION</text>
  <text x="238" y="118" fill="#e4e4e7" font-size="11">1.79 MB · Yesterday</text>
  <rect x="36" y="152" width="368" height="30" rx="7" fill="#4f46e5"/><text x="220" y="171" fill="#fff" font-size="11.5" font-weight="600" text-anchor="middle">Overwrite</text>
  <rect x="36" y="188" width="368" height="30" rx="7" fill="#27272a"/><text x="220" y="207" fill="#e4e4e7" font-size="11" text-anchor="middle">Overwrite if newer or different size</text>
  <rect x="36" y="224" width="178" height="30" rx="7" fill="#27272a"/><text x="125" y="243" fill="#e4e4e7" font-size="11" text-anchor="middle">Skip</text>
  <rect x="226" y="224" width="178" height="30" rx="7" fill="#27272a"/><text x="315" y="243" fill="#e4e4e7" font-size="11" text-anchor="middle">Auto-rename</text>
  <text x="36" y="284" fill="#a1a1aa" font-size="11">☑ Apply this action to remaining conflicts</text>
  <!-- Right: SSH Host Key Verification (TOFU) -->
  <rect x="438" y="18" width="404" height="324" rx="12" fill="#18181b" stroke="#27272a"/>
  <text x="456" y="46" fill="#fcd34d" font-size="13.5" font-weight="700">🛡 Verify SSH Host Key (TOFU)</text>
  <text x="456" y="66" fill="#a1a1aa" font-size="11">First time connecting to prod.example.com:22</text>
  <rect x="456" y="84" width="368" height="106" rx="9" fill="#111115" stroke="#3f3f46"/>
  <text x="470" y="106" fill="#a1a1aa" font-size="10" font-weight="700">KEY ALGORITHM</text>
  <text x="470" y="123" fill="#e4e4e7" font-size="11.5" font-family="Consolas, monospace">ssh-ed25519</text>
  <text x="470" y="148" fill="#a1a1aa" font-size="10" font-weight="700">SHA-256 FINGERPRINT</text>
  <text x="470" y="166" fill="#93c5fd" font-size="11" font-family="Consolas, monospace">SHA256:k8X2vP9mQ1rT4nL7wB3yZ0cJ5hF6aD...</text>
  <rect x="456" y="204" width="368" height="62" rx="8" fill="#450a0a" fill-opacity="0.55" stroke="#991b1b"/>
  <text x="470" y="224" fill="#fca5a5" font-size="10.5" font-weight="700">Mismatch Protection:</text>
  <text x="470" y="241" fill="#fecaca" font-size="10.5">If a saved server's key ever changes, CD Remote warns</text>
  <text x="470" y="256" fill="#fecaca" font-size="10.5">you before connecting to prevent MITM attacks.</text>
  <rect x="572" y="286" width="110" height="34" rx="8" fill="#27272a"/><text x="627" y="307" fill="#e4e4e7" font-size="11.5" text-anchor="middle">Cancel</text>
  <rect x="692" y="286" width="132" height="34" rx="8" fill="#4f46e5"/><text x="758" y="307" fill="#fff" font-size="11.5" font-weight="600" text-anchor="middle">Trust &amp; Connect</text>
</svg>`,

  settings: `<svg viewBox="0 0 860 390" xmlns="http://www.w3.org/2000/svg" font-family="Segoe UI, Inter, sans-serif">
  <rect width="860" height="390" rx="12" fill="#09090b" stroke="#27272a"/>
  <rect x="18" y="16" width="824" height="358" rx="14" fill="#18181b" stroke="#27272a"/>
  <text x="38" y="44" fill="#f4f4f5" font-size="15" font-weight="700">⚙ Settings</text>
  <!-- Tabs -->
  <line x1="18" y1="84" x2="842" y2="84" stroke="#27272a"/>
  <text x="58" y="72" fill="#a1a1aa" font-size="12" font-weight="600">General</text>
  <text x="155" y="72" fill="#818cf8" font-size="12" font-weight="700">SSH Terminal</text>
  <rect x="145" y="81" width="96" height="3" fill="#6366f1"/>
  <text x="275" y="72" fill="#a1a1aa" font-size="12" font-weight="600">Vault Security &amp; Known Hosts</text>
  <!-- Left column: Font & Theme -->
  <text x="38" y="114" fill="#a1a1aa" font-size="11">Font family (Monospace / Nerd Font)</text>
  <rect x="38" y="122" width="370" height="32" rx="7" fill="#09090b" stroke="#3f3f46"/>
  <text x="50" y="142" fill="#e4e4e7" font-size="11" font-family="Consolas, monospace">Cascadia Code, Consolas, monospace</text>
  <text x="38" y="176" fill="#a1a1aa" font-size="11">Terminal Color Scheme (10 presets + Custom)</text>
  <rect x="38" y="186" width="86" height="36" rx="7" fill="#282a36" stroke="#6366f1" stroke-width="1.8"/><text x="81" y="208" fill="#f8f8f2" font-size="10.5" text-anchor="middle">Dracula</text>
  <rect x="132" y="186" width="86" height="36" rx="7" fill="#2e3440" stroke="#3f3f46"/><text x="175" y="208" fill="#d8dee9" font-size="10.5" text-anchor="middle">Nord</text>
  <rect x="226" y="186" width="86" height="36" rx="7" fill="#282828" stroke="#3f3f46"/><text x="269" y="208" fill="#ebdbb2" font-size="10.5" text-anchor="middle">Gruvbox</text>
  <rect x="320" y="186" width="88" height="36" rx="7" fill="#1a1b26" stroke="#3f3f46"/><text x="364" y="208" fill="#a9b1d6" font-size="10.5" text-anchor="middle">Tokyo Night</text>
  <text x="38" y="252" fill="#e4e4e7" font-size="11.5">☑ Automatically copy selected text to clipboard</text>
  <!-- Right column: General & Security summary -->
  <rect x="436" y="102" width="384" height="248" rx="10" fill="#111115" stroke="#27272a"/>
  <text x="454" y="128" fill="#f4f4f5" font-size="12.5" font-weight="700">Other Tabs Overview</text>
  <text x="454" y="156" fill="#818cf8" font-size="11.5" font-weight="600">• General:</text>
  <text x="466" y="174" fill="#a1a1aa" font-size="11">Light / Dark / System theme · 5 Languages (ES/EN/IT/FR/DE)</text>
  <text x="466" y="191" fill="#a1a1aa" font-size="11">Max concurrent transfers · Upload / Download KB/s limits</text>
  <text x="454" y="224" fill="#34d399" font-size="11.5" font-weight="600">• Vault Security:</text>
  <text x="466" y="242" fill="#a1a1aa" font-size="11">Migrate seamlessly between Mode A and Mode B</text>
  <text x="466" y="259" fill="#a1a1aa" font-size="11">Change master password (transactional re-encryption)</text>
  <text x="466" y="276" fill="#a1a1aa" font-size="11">Inspect or remove trusted SSH/SFTP Known Hosts</text>
</svg>`
};
