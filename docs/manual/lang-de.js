window.CD_MANUAL_LANGS = window.CD_MANUAL_LANGS || {};
window.CD_MANUAL_LANGS.de = {
  pageTitle: 'CD Remote — Vollständiges Benutzerhandbuch (v1.9)',
  badge: 'Handbuch v1.9',
  tocTitle: 'Inhaltsverzeichnis',
  heroEyebrow: 'Vollständiges Benutzerhandbuch · v1.9.0',
  heroTitle: 'CD Remote Benutzerhandbuch',
  heroSubtitle:
    'Lernen Sie Schritt für Schritt, sich mit Remote-Servern zu verbinden, Dateien sicher zu übertragen und zu bearbeiten, das SSH-/Lokale Terminal zu nutzen, mehrere verschlüsselte Tresore zu verwalten und Sitzungen aus FileZilla, WinSCP, OpenSSH, PuTTY, MobaXterm oder Devolutions RDM zu migrieren — für Einsteiger wie für Profis.',
  searchPlaceholder: 'Im Handbuch suchen (z. B. SFTP, Multi-Tresor, Editor, Strg+K, chmod, MSYS2)...',
  searchResults: '{{count}} passende Abschnitte werden angezeigt.',
  printTooltip: 'Drucken oder als PDF speichern',
  themeTooltip: 'Zwischen hellem und dunklem Design wechseln',
  footerText: 'CD Remote v1.9.0 · Völlig kostenlos (privat & kommerziell) · MIT-Lizenz',
  chapters: [
    {
      id: 'intro',
      title: 'Was ist CD Remote & Grundbegriffe',
      html: `
        <p><strong>CD Remote</strong> ist eine <strong>für private und kommerzielle Nutzung völlig kostenlose</strong> Open-Source-Desktop-Anwendung (MIT-Lizenz) für <strong>Windows, macOS und Linux</strong>. Sie ermöglicht das <strong>Übertragen und Bearbeiten von Dateien</strong> zwischen Ihrem Computer und entfernten Servern sowie die <strong>Verwaltung über ein integriertes SSH- und lokales Terminal</strong> — leichtgewichtig entwickelt mit Rust und Tauri v2.</p>

        <div class="callout tip">
          <strong>100 % lokal, keine Cloud, keine Telemetrie</strong>
          Ihre Ordner, Sitzungen, Passwörter und SSH-Schlüssel verlassen niemals Ihren Rechner. Kein Online-Konto erforderlich, keinerlei Analysen oder Telemetrie.
        </div>

        <h3>Welchen ausgehenden Netzwerkverkehr erzeugt CD Remote?</h3>
        <p>Neben den von Ihnen selbst gestarteten Serververbindungen (FTP, FTPS, SFTP oder SSH) führt CD Remote nur zwei transparente, kontrollierbare Anfragen aus:</p>
        <ul>
          <li><strong>Update-Prüfung:</strong> fragt beim Start <code>https://api.github.com/repos/formatocd/cd-remote/releases/latest</code> ab (deaktivierbar unter <em>Einstellungen → Allgemein → Updates</em>).</li>
          <li><strong>Integriertes Windows-Linux-Terminal (MSYS2):</strong> ausschließlich auf Wunsch bei Installation aus der App, lädt das offizielle MSYS2-Paket von GitHub herunter und prüft dessen <code>SHA-256</code>-Prüfsumme.</li>
        </ul>

        <h3>Unterstützte Protokolle im Überblick</h3>
        <p>Für Einsteiger: Ein <em>Protokoll</em> ist einfach die technische „Sprache“, über die Ihr Computer und der Server miteinander kommunizieren:</p>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Protokoll</th><th>Standard-Port</th><th>Verwendungszweck</th><th>Sicherheit</th></tr>
            </thead>
            <tbody>
              <tr><td><strong>SFTP</strong></td><td><code>22</code></td><td>Dateien auf modernen Linux/Unix-Servern hochladen, herunterladen und verwalten.</td><td><strong>Hoch</strong> (vollständig über SSH verschlüsselt + Host-Key-Prüfung). Empfohlen.</td></tr>
              <tr><td><strong>FTP</strong></td><td><code>21</code></td><td>Klassische Dateiübertragung auf älteren Servern oder isolierten lokalen Netzen.</td><td><strong>Niedrig</strong> (Zugangsdaten und Dateien unverschlüsselt).</td></tr>
              <tr><td><strong>FTPS Explizit</strong></td><td><code>21</code></td><td>Modernes FTP mit TLS 1.2/1.3-Verschlüsselung direkt nach dem Verbinden (<code>AUTH TLS</code>).</td><td><strong>Hoch</strong> (TLS-Verschlüsselung + optionales mTLS-Client-Zertifikat).</td></tr>
              <tr><td><strong>FTPS Implizit</strong></td><td><code>990</code></td><td>FTPS-Variante mit TLS-Verschlüsselung ab dem ersten Paket.</td><td><strong>Hoch</strong> (TLS-Verschlüsselung).</td></tr>
              <tr><td><strong>SSH</strong></td><td><code>22</code></td><td>Interaktive Remote-Konsole zur Ausführung von Befehlen auf dem Server.</td><td><strong>Hoch</strong> (SSH-Verschlüsselung + TOFU-Host-Key-Prüfung).</td></tr>
              <tr><td><strong>Lokales Terminal</strong></td><td>—</td><td>Konsole auf dem eigenen PC (MSYS2 Linux, WSL, PowerShell, CMD, Git Bash, Bash, Zsh, Fish).</td><td>Lokal (kein Netzwerk).</td></tr>
            </tbody>
          </table>
        </div>

        <h3>Kurzglossar für Einsteiger</h3>
        <ul>
          <li><strong>Host / Server:</strong> Adresse des Zielrechners — Domainname (z. B. <code>server.beispiel.de</code>) oder IP-Adresse (z. B. <code>192.168.1.50</code>).</li>
          <li><strong>Port:</strong> Nummer des Dienstes auf dem Server (<code>22</code> für SSH/SFTP, <code>21</code> für FTP/FTPS Explizit, <code>990</code> für FTPS Implizit).</li>
          <li><strong>Passiver Modus (PASV):</strong> standardmäßig aktive FTP/FTPS-Option für problemlose Verbindungen hinter Routern und Firewalls ohne eingehende Portfreigaben.</li>
          <li><strong>Privater SSH-Schlüssel:</strong> deutlich sicherere Alternative zu Passwörtern. Textdatei (OpenSSH oder PEM), optional geschützt durch eine <em>Passphrase</em>.</li>
          <li><strong>Verschlüsselter Tresor:</strong> lokale SQLite-Datei (<code>cd-remote.db</code> oder <code>.cdrv</code>), in der Ordner, Sitzungen und Geheimnisse mit <strong>AES-256-GCM</strong> gespeichert werden.</li>
          <li><strong>Host-Fingerabdruck (TOFU):</strong> eindeutige kryptografische <code>SHA-256</code>-Kennung jedes SSH/SFTP-Servers zum Schutz vor Manipulation.</li>
        </ul>
      `,
    },
    {
      id: 'install',
      title: 'Installation & Integritätsprüfung',
      html: `
        <p>Laden Sie den Installer für Ihr Betriebssystem von der <a href="https://github.com/formatocd/cd-remote/releases" target="_blank" rel="noopener noreferrer">offiziellen GitHub-Release-Seite</a> oder von <strong>formatocd.es/en/cd-remote</strong> herunter.</p>

        <h3>Windows</h3>
        <ul>
          <li>Starten Sie den NSIS-Installer (<code>CD-Remote-...-setup.exe</code>). Er unterstützt 5 Sprachen (EN, ES, IT, FR, DE) und übernimmt die gewählte Sprache für den ersten App-Start.</li>
          <li>Optional können Sie direkt das integrierte <strong>Linux-Terminal (MSYS2 Bash)</strong> mitinstallieren (auch später in der App installier- und deinstallierbar).</li>
          <li><strong>Windows SmartScreen-Hinweis:</strong> Da es sich um ein Open-Source-Projekt ohne kommerzielles Zertifikat handelt, klicken Sie ggf. auf <em>Weitere Informationen → Trotzdem ausführen</em>.</li>
        </ul>

        <h3>macOS</h3>
        <ul>
          <li><strong>Empfohlen (Homebrew Cask):</strong> vermeidet die Gatekeeper-Quarantäne in einem Befehl:
            <pre><code>brew tap formatocd/tap &amp;&amp; brew install --cask --no-quarantine cd-remote</code></pre>
          </li>
          <li><strong>Manuelle Installation (Universal-<code>.dmg</code> für Apple Silicon &amp; Intel):</strong> ziehen Sie <strong>CD Remote</strong> in <em>Programme</em>. Falls Gatekeeper blockiert, führen Sie im Terminal aus:
            <pre><code>xattr -cr "/Applications/CD Remote.app"</code></pre>
            oder erlauben Sie die App unter <em>Systemeinstellungen → Datenschutz &amp; Sicherheit</em>.
          </li>
        </ul>

        <h3>Linux</h3>
        <ul>
          <li>Installieren Sie <code>.deb</code> (Debian/Ubuntu), <code>.rpm</code> (Fedora/openSUSE), <strong>Flatpak</strong> oder starten Sie das portable <code>.AppImage</code> nach <code>chmod +x CD-Remote-*.AppImage</code>.</li>
        </ul>

        <h3>Kryptografische Prüfung (<code>SHA256SUMS.txt</code>)</h3>
        <p>Seit <code>v1.9.0</code> enthält jedes Release eine <code>SHA256SUMS.txt</code>-Datei zur Überprüfung der Download-Integrität:</p>
        <pre><code># Linux / macOS
sha256sum -c SHA256SUMS.txt --ignore-missing

# Windows (PowerShell)
Get-FileHash .\\CD-Remote-1.9.0-x64-setup.exe -Algorithm SHA256</code></pre>
      `,
    },
    {
      id: 'first-launch',
      title: 'Erster Start & Einrichtungsassistent',
      html: `
        <p>Beim ersten Start führt Sie ein Assistent durch die Ersteinrichtung (<strong>4 Schritte</strong> mit Master-Passwort oder <strong>3 Schritte</strong> mit Transparenter Verschlüsselung):</p>

        <ol>
          <li><strong>Schritt 1 — Sprache:</strong> wählen Sie die Sprache (English, Español, Italiano, Français oder Deutsch). Besitzen Sie bereits einen portablen Tresor (<code>.cdrv</code> oder <code>.db</code>), klicken Sie direkt auf <strong>Vorhandenen Tresor öffnen</strong>.</li>
          <li><strong>Schritt 2 — Tresor-Speicherort, Quelle &amp; Sicherheitsmodus:</strong>
            <ul>
              <li><strong>Speicherort:</strong> zeigt den Standardpfad und erlaubt über <em>Speicherort ändern</em> das Speichern Ihrer <code>.cdrv</code>-Datei an jedem beliebigen Ort (z. B. synchronisierter Ordner oder USB-Stick).</li>
              <li><strong>Quelle:</strong> erstellen Sie einen <strong>Neuen Tresor</strong> oder initialisieren Sie direkt <strong>Aus JSON-Backup</strong>.</li>
              <li><strong>Modus A — Master-Passwort (empfohlen):</strong> <strong>DEK/KEK</strong>-Architektur mit <strong>Argon2id</strong>-Schlüsselableitung im Arbeitsspeicher und <strong>AES-256-GCM</strong>-Verschlüsselung. Fragt beim Start das Passwort ab und unterstützt den Wiederherstellungsschlüssel.</li>
              <li><strong>Modus B — Transparente Verschlüsselung:</strong> erzeugt einen lokalen 256-Bit-Zufallsschlüssel im Benutzerdatenverzeichnis. Startet ohne Passwortabfrage (überspringt Schritt 3).</li>
            </ul>
          </li>
          <li><strong>Schritt 3 — Master-Passwort (nur Modus A):</strong> legen Sie Ihr Master-Passwort mithilfe der <strong>Stärkeanzeige</strong> fest (mind. 4 Zeichen; lange Passphrase empfohlen). Bei verschlüsselten JSON-Backups kann dessen Passwort übernommen werden.</li>
          <li><strong>Schritt 4 — Erscheinungsbild &amp; Terminal:</strong> wählen Sie App-Design (<em>Hell</em>, <em>Dunkel</em>, <em>System</em>), <em>Bei Auswahl kopieren</em>, eines von 10 Terminal-Farbschemata sowie Schriftart und -größe mit <strong>Live-Vorschau</strong>.</li>
        </ol>

        {{capture:setup-wizard-vault|Einrichtungsassistent Schritt 2: Wahl des Tresor-Speicherorts (.cdrv), der Quelle (neu oder JSON-Backup) und des Sicherheitsmodus (Modus A vs. Modus B).}}

        <h3>160-Bit-Wiederherstellungsschlüssel &amp; Notfall-Kit</h3>
        <p>Nach Abschluss in <strong>Modus A</strong> generiert CD Remote automatisch einen <strong>160-Bit-Wiederherstellungsschlüssel</strong> (8 Gruppen à 4 eindeutige Zeichen, <code>XXXX-XXXX-…</code>), der den Datenschlüssel in einem unabhängigen Slot absichert. Er wird <strong>einmalig</strong> mit Optionen zum <strong>Kopieren</strong> und <strong>Notfall-Kit speichern (<code>.txt</code>)</strong> sowie einer Pflicht-Bestätigung angezeigt.</p>

        {{capture:setup-wizard-recovery|Neu erzeugter Tresor-Wiederherstellungsschlüssel: kopieren oder als Offline-Notfall-Kit (.txt) sicher verwahren, bevor Sie fortfahren.}}

        <div class="callout warn">
          <strong>Wiederherstellungsschlüssel offline aufbewahren</strong>
          CD Remote hat kein Cloud-Konto und keinen E-Mail-Reset. Falls Sie Ihr Master-Passwort vergessen, ist der <strong>Wiederherstellungsschlüssel</strong> (oder die <code>.txt</code>-Datei) der einzige Weg zum Zurücksetzen ohne Datenverlust.
        </div>

        <div class="callout tip">
          <strong>Kann ich später zwischen Modus A und Modus B wechseln?</strong>
          Ja. Unter <em>Einstellungen → Tresorsicherheit</em> können Sie jederzeit verlustfrei zwischen Modus A und B wechseln, das Master-Passwort ändern oder den Wiederherstellungsschlüssel neu generieren.
        </div>
      `,
    },
    {
      id: 'interface',
      title: 'Oberfläche & schnelle Navigation',
      html: `
        <p>Nach dem Entsperren des Tresors gliedert sich der Hauptarbeitsbereich in vier übersichtliche Zonen:</p>

        {{capture:workspace-quick-connect|Hauptarbeitsbereich von CD Remote: obere Werkzeugleiste, geöffnete Quick-Connect-Leiste, farbcodierte Sitzungs-Seitenleiste und Startseite mit Suche und letzten Sitzungen.}}

        <ol>
          <li><strong>Obere Werkzeugleiste (Toolbar):</strong>
            <ul>
              <li><strong>Seitenleiste (<kbd>Strg</kbd>+<kbd>B</kbd>):</strong> blendet den Sitzungsbaum (oder das SFTP-Panel im SSH-Terminal) ein/aus.</li>
              <li><strong>Quick Connect &amp; Command Palette (<kbd>Strg</kbd>+<kbd>K</kbd> / <kbd>Cmd</kbd>+<kbd>K</kbd>):</strong> öffnet die Schnellverbindungsleiste oder die globale Befehlspalette.</li>
              <li><strong>Panel-Schalter (in Transfer-Tabs):</strong> schalten <em>Lokalen Explorer</em> (<kbd>Strg</kbd>+<kbd>1</kbd>), <em>Konsole</em> (<kbd>Strg</kbd>+<kbd>2</kbd>) und <em>Übertragungswarteschlange</em> (<kbd>Strg</kbd>+<kbd>3</kbd>) um.</li>
              <li><strong>Aktionen rechts:</strong> <em>Zugangsdaten-Manager</em>, <em>Import / Export</em>, <em>Einstellungen</em>, <em>Tresor sperren</em> (Modus A) und <em>Hilfe / Über</em> (mit Update-Hinweis bei neuer Version).</li>
            </ul>
          </li>
          <li><strong>Quick-Connect-Leiste:</strong> ideal für spontane Verbindungen ohne vorheriges Speichern. Protokoll wählen (<code>SFTP</code>, <code>FTP</code>, <code>FTPS Explizit</code>, <code>FTPS Implizit</code> oder <code>SSH</code>), Host, Benutzer, Passwort und Port eingeben und <strong>Verbinden</strong> klicken.
            <ul>
              <li><strong>Verlauf:</strong> merkt sich die letzten 15 Schnellverbindungen (<strong>speichert niemals Passwörter</strong>). Ein Klick füllt alle Felder aus.</li>
              <li><strong>Im Baum speichern:</strong> verwandelt die aktuelle Eingabe mit einem Klick in eine dauerhafte Sitzung.</li>
            </ul>
          </li>
          <li><strong>Linke Seitenleiste (220–520 px breit):</strong> durch Ziehen am rechten Rand anpassbar (Breite wird gespeichert).</li>
          <li><strong>Interaktive Startseite (ohne offene Tabs):</strong> bietet <strong>Sofortsuche</strong> nach Name oder Host sowie Direktkarten für <strong>zuletzt geöffnete Sitzungen</strong>.</li>
        </ol>

        <h3>Command Palette (<kbd>Strg</kbd>+<kbd>K</kbd> / <kbd>Cmd</kbd>+<kbd>K</kbd>)</h3>
        <p>Die <strong>Command Palette</strong> funktioniert überall —<strong>auch beim Tippen im SSH- oder lokalen Terminal</strong>— für blitzschnelle Tastaturbedienung:</p>
        <ul>
          <li>Direkt zu jedem <strong>offenen Tab</strong> wechseln.</li>
          <li>Jede <strong>gespeicherte Sitzung</strong> nach Name, Host oder Ordner suchen und starten.</li>
          <li><strong>Schnellaktionen</strong> ausführen (Quick Connect, Neue SSH, Neuer Transfer, Seitenleiste, Zugangsdaten, Import/Export, Einstellungen, Tresor sperren).</li>
        </ul>

        {{capture:command-palette|Command Palette (Strg+K): offene Tabs, gespeicherte Sitzungen und Schnellaktionen blitzschnell per Tastatur finden.}}
      `,
    },
    {
      id: 'sessions',
      title: 'Sitzungen & Ordner organisieren',
      html: `
        <p>Die linke Seitenleiste verwaltet dank virtualisiertem Rendering sowohl wenige Server als auch <strong>Hunderte von Sitzungen flüssig</strong>.</p>

        <h3>Ordner und Sitzungen anlegen</h3>
        <ul>
          <li><strong>Neuer Ordner:</strong> Ordnersymbol in der Kopfzeile anklicken oder Rechtsklick auf einen bestehenden Ordner für verschachtelte Unterordner.</li>
          <li><strong>Neue Transfer-Sitzung (SFTP / FTP / FTPS):</strong> Protokoll, Host, Port, Authentifizierung, Startverzeichnisse (lokal/remote), <strong>Passiver Modus (PASV)</strong> sowie optionales Akzeptieren selbstsignierter TLS-Zertifikate (TLS 1.2/1.3-Signaturprüfung bleibt erhalten).</li>
          <li><strong>Neues SSH- / Lokales Terminal:</strong> erstellt <strong>Remote-SSH</strong>-Sitzungen (optionales Startverzeichnis und eigenes oder globales <em>Keepalive</em>) oder <strong>Lokale Terminals</strong> (MSYS2 Linux, WSL, Git Bash, PowerShell, CMD, Bash, Zsh, Fish oder benutzerdefinierter Pfad).</li>
          <li><strong>Benutzerdefinierte Symbolfarben:</strong> <strong>10 Farben</strong> für Ordner und Sitzungen zur klaren visuellen Trennung von Umgebungen (z. B. Rot für Produktion, Gelb für Staging, Blau für Entwicklung).</li>
        </ul>

        {{capture:session-modal|Sitzungsdialog: Protokoll, Host, Startverzeichnisse, Symbolfarbe und Authentifizierungsmodus festlegen.}}

        <h3>Erweiterte Suche &amp; Live-Indikatoren</h3>
        <ul>
          <li><strong>Baumsuche:</strong> filtert in Echtzeit nach <strong>Sitzungsname, Host, Benutzername, Protokoll und Ordnerpfad</strong> und klappt Trefferzweige automatisch auf.</li>
          <li><strong>Live-Statusanzeigen:</strong> aktive Sitzungen zeigen einen Statuspunkt, mehrfach geöffnete Sitzungen ein <code>×N</code>-Badge, und zugeklappte Ordner signalisieren aktive Sitzungen darin.</li>
        </ul>

        <h3>Verschieben, Klonen &amp; Sammelaktionen</h3>
        <ul>
          <li><strong>Drag &amp; Drop:</strong> Sitzungen oder Ordner (einzeln oder mehrfach markiert) neu anordnen, verschachteln oder auf die Stammebene ziehen.</li>
          <li><strong>Mehrfachauswahl:</strong> <kbd>Strg</kbd> für einzelne Einträge, <kbd>Umschalt</kbd> für Bereiche.</li>
          <li><strong>Kontextmenü (Rechtsklick):</strong> <em>Verbinden</em>, <em>Tab duplizieren</em> (falls offen), <em>Bearbeiten</em>, <em>Verbindung klonen</em> (oder <em>Ausgewählte Sitzungen klonen</em>), <em>In Ordner verschieben…</em>, <em>Symbolfarbe</em> und <em>Löschen</em>.</li>
          <li><strong>Sicheres Ordnerlöschen:</strong> wahlweise Inhalte eine Ebene nach oben verschieben (Standard) oder alle Unterordner und Sitzungen mitlöschen.</li>
        </ul>
      `,
    },
    {
      id: 'credentials',
      title: 'Zugangsdaten-Manager & Authentifizierung',
      html: `
        <p>CD Remote trennt Anmeldedaten sauber von Serverdefinitionen. Alle Geheimnisse werden lokal mit <strong>AES-256-GCM</strong> und einzigartigem zufälligem Nonce pro Eintrag verschlüsselt.</p>

        {{capture:credentials-manager|Manager für wiederverwendbare Zugangsdaten: Benutzer, Passwörter, SSH-Schlüssel, System-SSH-Agent und Client-Zertifikate zentral verwalten.}}

        <h3>3 Zugangsdaten-Modi pro Sitzung</h3>
        <ol>
          <li><strong>Wiederverwendbare Zugangsdaten (empfohlen):</strong> einmal über das Schlüsselsymbol anlegen und beliebig vielen Sitzungen zuweisen. Bei Änderung im Manager <strong>werden alle verknüpften Sitzungen automatisch aktualisiert</strong>.</li>
          <li><strong>Manuell (sitzungsexklusiv):</strong> private Zugangsdaten nur für diese Sitzung. Bei Passwort-Auth lässt sich <em>„Verschlüsseltes Passwort im Tresor speichern“</em> abwählen, um nur den Benutzernamen zu merken. Per Klick auf <strong>„Als wiederverwendbare Zugangsdaten speichern“</strong> jederzeit übernehmbar.</li>
          <li><strong>Ohne Zugangsdaten / Anonym:</strong> fragt Benutzername und Passwort temporär beim Verbinden ab (nicht gespeichert) oder erlaubt <em>Anonyme Verbindung</em> bei öffentlichen FTP-Servern.</li>
        </ol>

        <h3>4 unterstützte Authentifizierungsmethoden</h3>
        <ul>
          <li><strong>Benutzername &amp; Passwort:</strong> Standard für FTP, FTPS, SFTP und SSH (bei SSH/SFTP werden <code>keyboard-interactive</code> und <code>password</code> unterstützt).</li>
          <li><strong>Privater SSH-Schlüssel (OpenSSH / PEM):</strong> einfügen oder über <em>Schlüsseldatei laden</em> importieren, inkl. optionaler <em>Passphrase</em>.</li>
          <li><strong>System-SSH-Agent:</strong> delegiert die Signatur an den aktiven Agenten des Betriebssystems, ohne private Schlüssel im Tresor abzulegen:
            <ul>
              <li><strong>Linux &amp; macOS:</strong> nutzt automatisch <code>SSH_AUTH_SOCK</code>.</li>
              <li><strong>Windows:</strong> verbindet mit der nativen Named Pipe des <strong>OpenSSH Authentication Agent</strong> (<code>\\\\.\\pipe\\openssh-ssh-agent</code>) mit automatischem Fallback auf <strong>Pageant</strong>.</li>
            </ul>
          </li>
          <li><strong>TLS-Client-Zertifikat (mTLS für FTPS):</strong> für Firmen-FTPS-Server mit gegenseitiger TLS-Authentifizierung. Unterstützt PEM-Client-Zertifikat, PEM-Privatschlüssel und optionales FTP-Passwort — alles im Tresor verschlüsselt.</li>
        </ul>

        <div class="callout">
          <strong>Nutzen Sie PuTTY-<code>.ppk</code>-Schlüssel?</strong>
          CD Remote verwendet das Standardformat OpenSSH / PEM. Öffnen Sie die <code>.ppk</code>-Datei in <strong>PuTTYgen</strong> und wählen Sie <em>Conversions → Export OpenSSH key</em>.
        </div>
      `,
    },
    {
      id: 'file-explorer',
      title: 'Datei-Explorer (FTP, FTPS & SFTP)',
      html: `
        <p>Jede <strong>SFTP</strong>-, <strong>FTP</strong>- oder <strong>FTPS</strong>-Sitzung öffnet eine schnelle Zweifenster-Ansicht für effiziente Maus- und Tastaturbedienung.</p>

        {{capture:transfer-workspace|Transfer-Arbeitsbereich: Lokaler Explorer (links) und Remote-Explorer (rechts) mit Breadcrumbs, Verzeichnisbaum, Konsole (unten links) und Warteschlange (unten rechts).}}

        <h3>Navigation in beiden Bereichen</h3>
        <ul>
          <li><strong>Pfadleiste (Breadcrumbs) &amp; Verlauf:</strong> auf jedes Segment klicken, Pfad direkt bearbeiten (z. B. <code>/var/www/html</code>), mit <kbd>Alt</kbd>+<kbd>←</kbd> / <kbd>Alt</kbd>+<kbd>→</kbd> vor-/zurückblättern oder Pfad kopieren.</li>
          <li><strong>Optionaler Verzeichnisbaum:</strong> jeder Bereich (Lokal &amp; Remote) lässt sich um einen seitlichen Ordnerbaum erweitern.</li>
          <li><strong>Live-Schnellfilter (<kbd>Strg</kbd>+<kbd>F</kbd>):</strong> filtert sichtbare Dateien sofort ohne erneute Serverabfrage.</li>
          <li><strong>Versteckte Dateien pro Bereich:</strong> standardmäßig ausgeblendet (erkennt Unix-Punktdateien und Windows-<code>HIDDEN</code>-Attribute). Über das Augensymbol umschaltbar.</li>
          <li><strong>Windows-UNC-Pfade:</strong> der Lokale Explorer unterstützt Netzwerkfreigaben wie <code>\\\\server\\freigabe</code>.</li>
          <li><strong>1-Klick-Wechsel zu SSH:</strong> in jedem SFTP-Tab öffnet <strong>SSH-Terminal öffnen</strong> sofort eine SSH-Shell im aktuellen Remote-Ordner.</li>
        </ul>

        <h3>Hohe Leistung &amp; FileZilla-Tastaturnavigation</h3>
        <p>Virtualisierte Tabellen verarbeiten <strong>über 10.000 Dateien</strong> flüssig und lassen sich komplett per Tastatur steuern:</p>
        <ul>
          <li><strong>Navigation &amp; Auswahl:</strong> <kbd>↑</kbd>/<kbd>↓</kbd>, <kbd>Pos1</kbd>/<kbd>Ende</kbd>, <kbd>Umschalt</kbd>+<kbd>↑/↓</kbd> (Bereich), <kbd>Strg</kbd>+<kbd>↑/↓</kbd> (Fokus bewegen ohne Auswahl zu verlieren), <kbd>Strg</kbd>+<kbd>Leertaste</kbd> (Eintrag umschalten) und <kbd>Strg</kbd>+<kbd>A</kbd> (Alles auswählen).</li>
          <li><strong>Schnellsuche beim Tippen (<em>Type-ahead</em>):</strong> Anfangsbuchstaben tippen, um direkt dorthin zu springen; erneutes Tippen wechselt zwischen Treffern.</li>
          <li><strong>Direktaktionen:</strong> <kbd>Eingabe</kbd> öffnet Ordner oder überträgt Dateien; <kbd>Rücktaste</kbd> eine Ebene hoch; <kbd>F5</kbd> aktualisieren; <kbd>F2</kbd> umbenennen; <kbd>Entf</kbd> löschen; <kbd>F6</kbd> <strong>verschiebt</strong> Dateien/Ordner zwischen Lokal und Remote (Quelle wird erst nach erfolgreichem Transfer gelöscht).</li>
        </ul>

        <h3>Drag &amp; Drop, Kontextmenü &amp; POSIX-Rechte (<code>chmod</code>)</h3>
        <ul>
          <li><strong>Vollständiges Drag &amp; Drop:</strong> Dateien oder ganze Ordner zwischen Lokal und Remote ziehen oder direkt <strong>aus Windows Explorer, Finder oder Linux-Dateimanager</strong> ins Remote-Fenster ablegen.</li>
          <li><strong>Sicheres rekursives Löschen:</strong> löscht nicht leere Remote-Ordner <strong>ohne Symlinks zu folgen</strong>.</li>
          <li><strong>Eigenschaften &amp; POSIX-Berechtigungen (<kbd>Alt</kbd>+<kbd>Eingabe</kbd>):</strong> funktioniert für Einzeldateien und <strong>Mehrfachauswahl</strong> per RWX-Checkboxen (Besitzer, Gruppe, Andere) oder Oktalwert (z. B. <code>755</code>, <code>644</code>).</li>
        </ul>

        {{capture:chmod-modal|Eigenschaften & POSIX-Rechte (Alt+Enter): Einzel- oder Mehrfach-Berechtigungen visuell per RWX-Feldern oder Oktalzahl ändern.}}
      `,
    },
    {
      id: 'remote-editor',
      title: 'Remote-Dateibearbeitung (Dual-Modus)',
      html: `
        <p>Kein manuelles Herunterladen, Bearbeiten und Wiederhochladen nötig. CD Remote bietet <strong>zwei sich ergänzende Remote-Editiermodi</strong>:</p>

        <h3>1. Integrierter Editor (CodeMirror 6)</h3>
        <p><strong>Doppelklick</strong> auf eine Remote-Datei (oder Rechtsklick → <em>Bearbeiten / Vorschau</em>) öffnet sie direkt in der App:</p>
        <ul>
          <li><strong>29 Sprachen mit Syntax-Highlighting:</strong> automatische Erkennung + manuelle Auswahl in der Kopfzeile (<em>Plain Text, Shell/Bash, INI/Conf/Env, Nginx, TOML, Dockerfile, PowerShell, JSON, YAML, XML, HTML, CSS, JavaScript, JSX, TypeScript, TSX, PHP, Python, Rust, Go, SQL, Markdown, C, C++, Java, C#, Ruby, Lua und Diff/Patch</em>).</li>
          <li><strong>Editor-Komfort:</strong> Zeilennummern, Klammerhervorhebung, interne Suche, <strong>Maximieren</strong>-Schaltfläche und Warnung bei ungespeicherten Änderungen.</li>
          <li><strong>Direktes Speichern:</strong> <kbd>Strg</kbd>+<kbd>S</kbd> (bzw. <kbd>Cmd</kbd>+<kbd>S</kbd> unter macOS) lädt Änderungen direkt auf den Server hoch.</li>
          <li><strong>Schutzmechanismen:</strong> Limit von <strong>2 MiB</strong> sowie automatische Ablehnung von Binärdateien (NUL-Bytes) oder ungültigem UTF-8.</li>
        </ul>

        {{capture:remote-editor|Integrierter CodeMirror-6-Editor mit Syntax-Highlighting für 29 Sprachen, Sprachwahl und direktem Server-Speichern per Strg+S.}}

        <h3>2. In externem Editor öffnen (Auto-Upload beim Speichern)</h3>
        <p>Sie arbeiten lieber mit <strong>VS Code, Notepad++, Sublime Text oder Vim</strong>? Rechtsklick auf die Remote-Datei → <strong>In externem Editor öffnen</strong>:</p>
        <ol>
          <li>CD Remote lädt eine temporäre Kopie in einen benutzerbeschränkten Cache-Ordner (<code>cd-remote-edit</code>, Rechte <code>0700</code>/<code>0600</code> unter Unix).</li>
          <li>Startet den unter <em>Einstellungen → Allgemein → Externer Editor</em> hinterlegten Befehl (oder den sicheren OS-Standard: <code>notepad.exe</code> unter Windows, <code>open -t</code> unter macOS, <code>xdg-open</code> unter Linux).</li>
          <li>Ein Hintergrund-Watcher prüft jede Sekunde per <strong>Streaming-SHA-256</strong> (300 ms Debounce): <strong>Bei jedem Speichern im externen Editor lädt CD Remote die Datei automatisch hoch</strong> und entfernt die temporäre Datei beim Schließen.</li>
        </ol>

        <div class="callout tip">
          <strong>Gerätespezifischer Befehl &amp; einstellbares Größenlimit</strong>
          <ul>
            <li>Der Editor-Befehl wird <strong>pro Gerät</strong> in <code>vault_config.json</code> gespeichert (wandert nicht im portablen Tresor mit). Unterstützt Anführungszeichen und <code>{file}</code> (z. B. <code>code --wait "{file}"</code> oder <code>wt vim {file}</code>).</li>
            <li>Das Größenlimit ist zwischen <strong>1 und 100 MiB</strong> konfigurierbar (Standard <strong>10 MiB</strong>, mit Zusatzbestätigung ab 10 MiB).</li>
          </ul>
        </div>
      `,
    },
    {
      id: 'queue-console',
      title: 'Warteschlange, Konflikte & Konsole',
      html: `
        <p>Unterhalb der Datei-Explorer liegen zwei einklappbare Panels für volle Kontrolle im Hintergrund: die <strong>Konsole</strong> (<kbd>Strg</kbd>+<kbd>2</kbd>) und die <strong>Übertragungswarteschlange</strong> (<kbd>Strg</kbd>+<kbd>3</kbd>).</p>

        <h3>Asynchrone Übertragungswarteschlange</h3>
        <ul>
          <li><strong>Rekursive Ordner &amp; Live-Daten:</strong> verarbeitet Einzeldateien oder ganze Ordnerbäume (bis 64 Ebenen / 50.000 Einträge, ohne Symlinks) mit Richtung, Fortschritt, Geschwindigkeit und Restzeit (ETA). Neueste Transfers stehen oben.</li>
          <li><strong>Byte-genaues Pausieren &amp; Fortsetzen:</strong> pausieren und exakt an der unterbrochenen Stelle fortsetzen (SFTP-Seek oder FTP <code>REST</code> mit Größenprüfung und automatischem Fallback).</li>
          <li><strong>Klare Status &amp; Verschieben-Badge:</strong> <code>Wartend</code>, <code>Überträgt</code>, <code>Pausiert</code>, <code>Konflikt</code>, <code>Abgeschlossen</code>, <code>Übersprungen</code>, <code>Fehlgeschlagen</code> und <code>Abgebrochen</code>, plus <strong>Move</strong>-Badge bei <kbd>F6</kbd>.</li>
          <li><strong>Filter, Sammelsteuerung &amp; Tastatur:</strong> Filter nach <em>Alle</em>, <em>Aktiv</em>, <em>Abgeschlossen</em>, <em>Fehlgeschlagen</em> (mit <em>Wiederholen</em>); Alle pausieren/fortsetzen/abbrechen/bereinigen. Tastaturnavigation (<kbd>↑/↓</kbd>, <kbd>Umschalt</kbd>+<kbd>↑/↓</kbd>, <kbd>Pos1/Ende</kbd>, <kbd>Strg</kbd>+<kbd>A</kbd>, <kbd>Strg</kbd>+<kbd>Leertaste</kbd>, <kbd>Entf</kbd>) und Rechtsklickmenü.</li>
          <li><strong>Parallelität &amp; Bandbreite:</strong> 1–20 gleichzeitige Transfers (Standard: 3) und globale Upload-/Download-Limits in KB/s unter <em>Einstellungen → Allgemein</em>.</li>
        </ul>

        <h3>Konfliktlösung</h3>
        <p>Existiert eine Zieldatei bereits, vergleicht CD Remote Größe und Änderungsdatum von Quelle und Ziel und bietet vier Aktionen:</p>

        {{capture:conflict-modal|Konfliktlösungsdialog: Größe und Zeitstempel vergleichen und zwischen Überschreiben, Überschreiben falls neuer/andere Größe, Überspringen oder Automatisch umbenennen wählen.}}

        <ul>
          <li><strong>Überschreiben:</strong> ersetzt die vorhandene Datei.</li>
          <li><strong>Überschreiben, wenn neuer oder andere Größe:</strong> ideal für Deployments ohne erneutes Hochladen identischer Dateien.</li>
          <li><strong>Überspringen:</strong> belässt die Zieldatei unverändert (Status <em>Übersprungen</em>).</li>
          <li><strong>Automatisch umbenennen:</strong> hängt eine Nummer an (z. B. <code>bericht (1).pdf</code>).</li>
          <li>Aktivieren Sie <strong>„Diese Aktion auf alle übrigen Konflikte anwenden“</strong> für große Ordner.</li>
        </ul>

        <h3>Konsole / Sitzungsprotokoll (<kbd>Strg</kbd>+<kbd>2</kbd>)</h3>
        <ul>
          <li>Zeitgestempeltes, farbiges Protokoll aller Befehle, Serverantworten, Hinweise und Fehler.</li>
          <li><strong>Bei FTP &amp; FTPS:</strong> Eingabefeld mit Verlauf (<kbd>↑</kbd>/<kbd>↓</kbd>) für <strong>rohe FTP-Befehle</strong> (z. B. <code>SYST</code>, <code>FEAT</code>, <code>STAT</code>, <code>SITE CHMOD 755 script.sh</code>). Sensible Befehle (<code>PASS</code>, <code>ACCT</code>, <code>ADAT</code>) werden automatisch geschwärzt.</li>
          <li><strong>Bei SFTP:</strong> Live-Protokoll der SFTP-Aktivität (rohe FTP-Befehle sind deaktiviert).</li>
        </ul>
      `,
    },
    {
      id: 'ssh-terminal',
      title: 'SSH-Terminal, Lokales Terminal & SFTP-Seitenleiste',
      html: `
        <p>CD Remote enthält einen vollwertigen Terminal-Emulator auf Basis von <code>@xterm/xterm</code> mit 5.000 Zeilen Verlauf, ANSI/256-Farben, anklickbaren <code>http/https</code>-Links und direkter SFTP-Integration.</p>

        {{capture:ssh-sftp-sidebar|Aktives SSH-Terminal neben der umschaltbaren SFTP-Seitenleiste links mit automatisch synchronisiertem "Follow terminal folder".}}

        <h3>Kernfunktionen von SSH- und lokalem Terminal</h3>
        <ul>
          <li><strong>Smartes Kopieren/Einfügen &amp; Mehrzeilenschutz:</strong> <kbd>Strg</kbd>+<kbd>Umschalt</kbd>+<kbd>C</kbd> / <kbd>V</kbd>, <em>Bei Auswahl kopieren</em> und konfigurierbares <strong>Maus-Einfügen</strong> unter <em>Einstellungen → SSH-Terminal</em> (<strong>Rechtsklick</strong> Standard, <strong>Mittelklick</strong> oder <strong>Deaktiviert</strong>). Mehrzeiliges Einfügen zeigt immer einen <strong>Bestätigungsdialog mit Vorschau und Zeilenzahl</strong>.</li>
          <li><strong>Tab-Zoom &amp; Suche:</strong> Schriftgröße pro Tab per <kbd>Strg</kbd>+Mausrad (<code>8–36 px</code>) anpassen und mit <kbd>Strg</kbd>+<kbd>0</kbd> zurücksetzen. <kbd>Strg</kbd>+<kbd>Umschalt</kbd>+<kbd>F</kbd> durchsucht den gesamten Verlauf mit Groß-/Kleinschreibung (<code>Aa</code>), Regex (<code>.*</code>), <kbd>Eingabe</kbd> (vor) und <kbd>Umschalt</kbd>+<kbd>Eingabe</kbd> (zurück).</li>
          <li><strong>Saubere Sitzungs-Logs:</strong> der Button <strong>Log</strong> speichert die Ausgabe als Klartext-<code>.log</code>/<code>.txt</code> ohne ANSI-Steuerzeichen.</li>
          <li><strong>Keepalive &amp; verlustfreies Wiederverbinden (<kbd>Strg</kbd>+<kbd>Umschalt</kbd>+<kbd>R</kbd>):</strong> globales Keepalive (Standard <code>30 s</code>) oder pro Sitzung. Bei Verbindungsabbruch bleibt der Verlauf erhalten: <strong>Wiederverbinden</strong> (<kbd>Strg</kbd>+<kbd>Umschalt</kbd>+<kbd>R</kbd> oder <kbd>R</kbd>) stellt SSH und SFTP-Seitenleiste automatisch wieder her (<kbd>Eingabe</kbd> schließt den Tab).</li>
          <li><strong>Firewall- &amp; Appliance-Kompatibilität (z. B. F5):</strong> nutzt <code>keyboard-interactive</code> vor <code>password</code>, zeigt rechtliche <code>(yes/no)</code>-Hinweise interaktiv an (pro <code>Host:Port</code> gemerkt, solange unverändert) und unterstützt Legacy-Fallback-Algorithmen.</li>
        </ul>

        <h3>Integrierte SFTP-Seitenleiste</h3>
        <p>Klicken Sie in jedem verbundenen SSH-Terminal auf <strong>SFTP-Panel</strong> (oder wechseln Sie links von <em>Sitzungen</em> zu <em>SFTP</em>), um Dateien direkt neben der Shell zu verwalten:</p>
        <ul>
          <li><strong>Terminal-Ordner folgen (<em>Follow terminal folder</em>):</strong> jedes <code>cd /anderer/pfad</code> aktualisiert die SFTP-Seitenleiste automatisch (manuelle Synchronisierung ebenfalls vorhanden).</li>
          <li><strong>Direktaktionen:</strong> Dateien vom PC hineinziehen, in gewählten lokalen Ordner herunterladen, intern oder extern bearbeiten, Ordner anlegen, umbenennen, <code>chmod</code>, löschen oder per <strong>SFTP öffnen</strong> einen vollständigen Zweifenster-Tab öffnen.</li>
        </ul>

        <h3>Lokales Terminal &amp; integriertes Linux-Terminal (MSYS2 unter Windows)</h3>
        <p>Beim Erstellen eines <strong>Lokalen Terminals</strong> erkennt CD Remote installierte Shells automatisch:</p>
        <ul>
          <li><strong>Windows:</strong> <strong>WSL</strong>-Distributionen, <strong>Integriertes Linux-Terminal (MSYS2 Bash)</strong>, Git Bash, PowerShell 7 (<code>pwsh</code>), Windows PowerShell, Eingabeaufforderung (<code>cmd.exe</code>) oder eigener Pfad.</li>
          <li><strong>Linux &amp; macOS:</strong> Standard-<code>$SHELL</code>, Bash, Zsh, Fish, <code>/bin/sh</code> oder eigener Pfad.</li>
        </ul>
        <p>Unter Windows können Sie <strong>Linux-Terminal (MSYS2)</strong> direkt im Sitzungsdialog per <strong>SHA-256</strong>-geprüftem HTTPS-Download oder Offline-Archiv (<code>.sfx.exe</code>, <code>.zip</code>, <code>.tar.xz</code>, <code>.tar.zst</code>, <code>.tar.gz</code>) installieren. Sie erhalten <code>bash</code>, <code>curl</code>, <code>grep</code>, <code>awk</code>, <code>sed</code>, <code>tar</code> und fertige Aliase (<code>ll</code>, <code>la</code>, Farben) ohne WSL — und können es im selben Dialog wieder deinstallieren.</p>

        {{capture:msys2-local-terminal|Lokales Terminal unter Windows mit automatischer Shell-Erkennung und integriertem MSYS2-Linux-Bash-Support.}}
      `,
    },
    {
      id: 'tabs-windows-split',
      title: 'Tabs, abkoppelbare Fenster & Geteilte Ansicht',
      html: `
        <p>Halten Sie beliebig viele Sitzungen gleichzeitig offen — SSH, lokale Terminals und SFTP/FTP — und ordnen Sie sie in Tabs, geteilten Ansichten oder separaten Fenstern auf mehreren Monitoren an.</p>

        <h3>Erweiterte Tab-Verwaltung</h3>
        <ul>
          <li><strong>Wechseln &amp; Sortieren:</strong> <kbd>Strg</kbd>+<kbd>Tab</kbd> / <kbd>Strg</kbd>+<kbd>Umschalt</kbd>+<kbd>Tab</kbd> (auch im Terminal) oder Tabs horizontal verschieben.</li>
          <li><strong>Tab-Kontextmenü (Rechtsklick):</strong> <em>Tab umbenennen</em> (temporäre Bezeichnung), <em>Tab duplizieren</em> (<kbd>Strg</kbd>+<kbd>Umschalt</kbd>+<kbd>D</kbd>), <em>In neues Fenster lösen</em>, <em>Tab schließen</em> und <em>Andere Tabs schließen</em>.</li>
          <li><strong>Duplikatschutz &amp; <code>+N</code>-Menü:</strong> unter <em>Einstellungen → Allgemein → Sitzungen &amp; Tabs</em> Verhalten bei bereits offenen Sitzungen (<em>Fragen</em>, <em>Vorhandenen aktivieren</em>, <em>Duplikat öffnen</em>), <kbd>Strg</kbd>+<kbd>Umschalt</kbd>+<kbd>D</kbd>-Bestätigung und <code>+N</code>-Ausklappmenü festlegen.</li>
        </ul>

        <h3>Geteilte Ansicht (Split View)</h3>
        <p>Rechts in der Tab-Leiste zwischen <strong>Einzelansicht</strong>, <strong>Nebeneinander teilen</strong> (horizontal) und <strong>Übereinander teilen</strong> (vertikal) wählen. Der mittlere Trenner ist von 20 %–80 % verschiebbar; der aktive Bereich erhält Tastenkürzel und OS-Drag-&amp;-Drop.</p>

        {{capture:split-view|Geteilte Ansicht (Split View): SFTP-Datei-Explorer und Live-SSH-Terminal (oder zwei Terminals) nebeneinander mit verschiebbarem Trenner.}}

        <h3>Abkoppelbare Fenster (Detach / Dock)</h3>
        <p>Perfekt für <strong>Multi-Monitor-Arbeitsplätze</strong>:</p>
        <ul>
          <li><strong>Tab abkoppeln:</strong> Rechtsklick auf den Tab → <em>In neues Fenster lösen</em> oder den Tab einfach <strong>nach unten aus der Leiste ziehen</strong>.</li>
          <li><strong>Lebender Zustand ohne Neuverbindung:</strong> laufende SSH-/PTY-/SFTP-/FTP-Verbindungen, sichtbarer Terminalverlauf, Tab-Zoom, offene Ordner und SFTP-Seitenleiste bleiben vollständig erhalten.</li>
          <li><strong>Wieder andocken:</strong> <strong>An Hauptfenster andocken (Dock to main window)</strong> holt den Tab unterbrechungsfrei zurück.</li>
          <li><strong>Synchronisierte Sperre:</strong> beim Sperren des Tresors (Modus A) werden alle separaten Fenster sofort mitgesperrt.</li>
        </ul>

        {{capture:detached-window|Abgekoppelter Tab im eigenen Fenster mit aktiver Sitzung und Button "Dock to main window" zum nahtlosen Wiederandocken.}}
      `,
    },
    {
      id: 'import-export',
      title: 'Import, Export & Migration von anderen Clients',
      html: `
        <p>Über das Symbol <strong>Import / Export</strong> (<code>⇄</code>) erstellen Sie verschlüsselte Backups, führen geführte Wiederherstellungen durch oder migrieren Sitzungen aus anderen Clients.</p>

        <h3>1. Verschlüsseltes CD-Remote-Backup exportieren (<code>.json</code>)</h3>
        <ol>
          <li>Öffnen Sie den Tab <strong>Exportieren</strong>.</li>
          <li>Wählen Sie, ob <strong>Benutzernamen</strong> sowie <strong>Passwörter, private SSH-Schlüssel und mTLS-Zertifikate</strong> enthalten sein sollen.</li>
          <li>Bei eingeschlossenen Geheimnissen legen Sie ein <strong>eigenes Export-Passwort</strong> fest (unabhängig vom lokalen Master-Passwort, mit Stärkeanzeige). Alle Geheimnisse werden mit <strong>Argon2id + AES-256-GCM</strong> in <code>cd-remote-backup-YYYY-MM-DD.json</code> verschlüsselt.</li>
        </ol>

        {{capture:backup-export|Export-Tab: portable JSON-Backups erstellen und Zugangsdaten optional mit eigenem Passwort verschlüsseln.}}

        <h3>2. Geführte Wiederherstellung eines nativen Backups (<code>.json</code>)</h3>
        <p>Wählen Sie im Tab <strong>Importieren</strong> Ihre <code>.json</code>-Datei (bis 50 MiB) und geben Sie ggf. das Export-Passwort ein. CD Remote zeigt eine <strong>Zusammenfassung nach der Entschlüsselung</strong> (Ordner, Zugangsdaten, Sitzungen, Verschlüsselungs-Badge) und zwei <strong>Wiederherstellungsmodi</strong>:</p>
        <ul>
          <li><strong>Mit aktuellem Tresor zusammenführen (Merge):</strong> fügt Einträge mit automatischer Konflikterkennung und Einzel- oder Sammelaktionen hinzu (<em>Als neu importieren</em>, <em>Vorhandene überschreiben</em>, <em>Überspringen</em>).</li>
          <li><strong>Aktuellen Tresor ersetzen (Replace):</strong> ersetzt Ordner, Zugangsdaten und Sitzungen atomar (mit Pflicht-Bestätigung), <strong>während Master-Passwort, Wiederherstellungsschlüssel, bekannte Hosts und App-Einstellungen erhalten bleiben</strong>.</li>
        </ul>

        {{capture:backup-restore-summary|Geführte JSON-Wiederherstellung: entschlüsselte Übersicht, Auswahl Zusammenführen vs. Tresor ersetzen und Konfliktlösung.}}

        <h3>3. Migration von FileZilla, WinSCP, OpenSSH, PuTTY, MobaXterm &amp; Devolutions RDM</h3>
        <p>Im selben Tab <strong>Importieren</strong> erkennt CD Remote automatisch Exporte von <strong>6 externen Clients</strong>:</p>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Quell-Client</th><th>Datei / Format</th><th>So exportieren Sie</th><th>Standard-Stammordner</th></tr>
            </thead>
            <tbody>
              <tr><td><strong>FileZilla</strong></td><td><code>sitemanager.xml</code></td><td><em>Datei → Exportieren → Servermanager-Einträge exportieren</em></td><td><code>FileZilla_Import</code></td></tr>
              <tr><td><strong>WinSCP</strong></td><td><code>WinSCP.ini</code></td><td><em>Extras → Konfiguration exportieren/sichern</em></td><td><code>WinSCP_Import</code></td></tr>
              <tr><td><strong>OpenSSH</strong></td><td><code>~/.ssh/config</code></td><td>Datei direkt auswählen (Filter <em>Alle Dateien</em>)</td><td><code>OpenSSH_Import</code></td></tr>
              <tr><td><strong>PuTTY</strong></td><td><code>.reg</code></td><td><code>HKCU\\Software\\SimonTatham\\PuTTY\\Sessions</code> aus <code>regedit</code> exportieren</td><td><code>PuTTY_Import</code></td></tr>
              <tr><td><strong>MobaXterm</strong></td><td><code>.mxtsessions</code></td><td>Rechtsklick im Sitzungsbereich → <em>Export sessions to file</em></td><td><code>MobaXterm_Import</code></td></tr>
              <tr><td><strong>Devolutions RDM</strong></td><td>Unverschlüsselte <code>.rdm</code>-XML oder <code>.json</code></td><td><em>Datei → Exportieren → Liste (.rdm)</em> unverschlüsselt oder <em>Als JSON exportieren</em></td><td><code>RDM_Import</code></td></tr>
            </tbody>
          </table>
        </div>

        {{capture:import-external-preview|Vorschau für externen Import: bearbeitbarer Stammordner, Hinweis auf übersprungene Protokolle und flexible Zugangsdaten-Zuweisung.}}

        <ol>
          <li><strong>Bearbeitbarer Stammordner:</strong> benennen Sie den Zielordner für die importierte Hierarchie frei um.</li>
          <li><strong>Übersprungene Protokolle:</strong> nicht unterstützte Protokolle (RDP, VNC, Telnet, Webbrowser) werden sauber übersprungen und in einer klappbaren Liste angezeigt.</li>
          <li><strong>Flexible Zugangsdaten-Zuweisung:</strong> pro Verbindung <em>Exklusiv</em> (übernimmt vorhandene Benutzernamen), <em>Wiederverwendbar</em> (vorhandene wählen oder per <strong>+ Neue wiederverwendbare Zugangsdaten</strong> direkt anlegen) oder <em>Keine Zugangsdaten</em> — oder per <strong>Auf alle anwenden</strong> mit einem Klick.</li>
          <li><strong>Import anwenden</strong> speichert alles in einer einzigen atomaren Transaktion.</li>
        </ol>
      `,
    },
    {
      id: 'vaults-settings-security',
      title: 'Tresore, Sicherheit, Einstellungen & Bekannte Hosts',
      html: `
        <p>Klicken Sie auf das Zahnradsymbol (<code>⚙</code>) für die <strong>Einstellungen</strong> in drei Reitern.</p>

        <h3>Reiter Allgemein &amp; Erscheinungsbild</h3>
        <ul>
          <li><strong>Design &amp; Sprache:</strong> <em>Hell</em>, <em>Dunkel</em> oder <em>System</em> sowie sofortiger Wechsel zwischen allen 5 Sprachen (ES, EN, IT, FR, DE) ohne Neustart.</li>
          <li><strong>Übertragungen:</strong> max. gleichzeitige Transfers (<code>1–20</code>, Standard <code>3</code>) und globale Geschwindigkeitslimits in KB/s (<code>0</code> = unbegrenzt).</li>
          <li><strong>Externer Editor:</strong> eigener Befehl (mit <code>{file}</code>-Platzhalter) und max. Dateigröße <code>1–100 MiB</code> (Standard <code>10 MiB</code>).</li>
          <li><strong>Sitzungen &amp; Tabs:</strong> Verhalten bei bereits offenen Sitzungen (<em>Fragen</em> / <em>Aktivieren</em> / <em>Duplizieren</em>), <kbd>Strg</kbd>+<kbd>Umschalt</kbd>+<kbd>D</kbd>-Bestätigung und <code>+N</code>-Menü.</li>
          <li><strong>Updates:</strong> automatische Startprüfung umschalten (manuelle Prüfung unter <em>Hilfe / Über</em>).</li>
        </ul>

        {{capture:light-mode|CD Remote im hellen Design (Light Mode): alle Panels, Bäume und Tabellen passen sich hellen Umgebungen sauber an.}}

        <h3>Reiter SSH-Terminal</h3>
        <ul>
          <li><strong>Schriftart &amp; -größe:</strong> beliebige Monospace-Schrift oder <em>Nerd Font</em> (<code>10–28 px</code>, Standard <code>13 px</code>).</li>
          <li><strong>Interaktion:</strong> <em>Bei Auswahl kopieren</em> und <strong>Maus-Einfügen</strong> (<em>Rechtsklick</em>, <em>Mittelklick</em> oder <em>Deaktiviert</em>).</li>
          <li><strong>SSH-Keepalive:</strong> globales Intervall in Sekunden (<code>0–3600 s</code>, Standard <code>30 s</code>; <code>0</code> deaktiviert).</li>
          <li><strong>10 Farbschemata + Benutzerdefiniert:</strong> Dunkel, Hell, Dracula, Monokai, Nord, Solarized Dunkel/Hell, Gruvbox Dark, Tokyo Night, Retro Grün oder eigene Farben — <strong>unabhängig vom Hell/Dunkel-Design der App</strong> mit Live-Vorschau.</li>
        </ul>

        {{capture:settings-terminal-themes|Einstellungen → SSH-Terminal: Schriftart, Maus-Einfügen, Keepalive und 10 Farbschemata oder eigene Farben mit Live-Vorschau.}}

        <h3>Reiter Tresorsicherheit, Multi-Tresor &amp; Bekannte Hosts</h3>
        <ul>
          <li><strong>Multi-Tresor-Verwaltung (<code>.cdrv</code> / <code>.db</code>):</strong> SQLite im <code>DELETE</code>-Modus (einzelne Datei, sicher für Cloud-Sync und USB-Sticks). Pfad kopieren, <strong>Tresor öffnen…</strong>, <strong>Neuer Tresor…</strong>, <strong>Tresor verschieben…</strong> (optional alte Datei löschen), Standard-Tresor nutzen oder aus bis zu <strong>10 letzten Tresoren</strong> wählen. Fehlt ein externer Tresor beim Start, hilft ein geführter Dialog beim Wiederfinden oder Wechseln.</li>
          <li><strong>Sicherheitsmodus &amp; Master-Passwort:</strong> verlustfrei zwischen <em>Modus A</em> und <em>Modus B</em> wechseln oder das Master-Passwort ändern (Zugangsdaten bleiben verschlüsselt, Wiederherstellungsschlüssel bleibt gültig).</li>
          <li><strong>Wiederherstellungsschlüssel:</strong> Status prüfen, für ältere Tresore erzeugen oder jederzeit mit dem aktuellen Master-Passwort <strong>neu generieren</strong> (macht den alten Schlüssel ungültig).</li>
        </ul>

        {{capture:settings-security-vault|Einstellungen → Tresorsicherheit: Multi-Tresor-Verwaltung, Sicherheitsmodus oder Master-Passwort ändern, Wiederherstellungsschlüssel und Bekannte Hosts.}}

        <h4>Tresor bei vergessenem Master-Passwort wiederherstellen</h4>
        <p>Klicken Sie im Entsperrbildschirm auf <strong>„Passwort vergessen? Mit Wiederherstellungsschlüssel wiederherstellen“</strong>, fügen Sie Ihren 160-Bit-Schlüssel ein oder laden Sie das <code>.txt</code>-Notfall-Kit und vergeben Sie ein neues Master-Passwort ohne Datenverlust.</p>

        {{capture:unlock-recovery|Entsperrbildschirm mit direktem Zugang zur Wiederherstellung per Wiederherstellungsschlüssel oder .txt-Notfall-Kit.}}

        <h4>Bekannte Hosts (SSH / SFTP — TOFU)</h4>
        <p>Beim ersten Verbinden zu einem SSH-/SFTP-Server zeigt CD Remote Schlüsseltyp und <code>SHA-256</code>-Fingerabdruck an. <strong>Vertrauen &amp; verbinden</strong> speichert ihn im Tresor. Ändert sich der Schlüssel später, schützt eine <strong>rote Sicherheitswarnung</strong> vor <em>Man-in-the-Middle</em>-Angriffen. Gespeicherte Hosts verwalten oder löschen Sie unter <em>Einstellungen → Tresorsicherheit → Bekannte Hosts</em>.</p>

        {{capture:tofu-host-key|SSH/SFTP-Host-Key-Prüfung (TOFU): prüfen Sie den SHA-256-Fingerabdruck des Servers vor dem Vertrauen und Verbinden.}}
      `,
    },
    {
      id: 'shortcuts-faq',
      title: 'Tastenkürzel & Fehlerbehebung',
      html: `
        <h3>Vollständige Tastenkürzel-Übersicht</h3>
        <p>Unter macOS funktionieren globale Kürzel wie <kbd>Strg</kbd>+<kbd>K</kbd> und <kbd>Strg</kbd>+<kbd>S</kbd> ebenfalls mit <kbd>Cmd</kbd> (<kbd>⌘</kbd>).</p>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Bereich</th><th>Tastenkürzel</th><th>Aktion</th></tr>
            </thead>
            <tbody>
              <tr><td><strong>Global</strong></td><td><kbd>Strg</kbd>+<kbd>K</kbd> / <kbd>Cmd</kbd>+<kbd>K</kbd></td><td>Command Palette öffnen (auch im Terminal)</td></tr>
              <tr><td><strong>Global</strong></td><td><kbd>Strg</kbd>+<kbd>B</kbd></td><td>Seitenleiste ein-/ausblenden (Sitzungen / SFTP)</td></tr>
              <tr><td><strong>Global</strong></td><td><kbd>Strg</kbd>+<kbd>1</kbd> / <kbd>2</kbd> / <kbd>3</kbd></td><td>Lokaler Explorer / Konsole / Warteschlange umschalten</td></tr>
              <tr><td><strong>Global</strong></td><td><kbd>Strg</kbd>+<kbd>Tab</kbd> / <kbd>Strg</kbd>+<kbd>Umschalt</kbd>+<kbd>Tab</kbd></td><td>Nächster / vorheriger Tab (auch im Terminal)</td></tr>
              <tr><td><strong>Global</strong></td><td><kbd>Strg</kbd>+<kbd>Umschalt</kbd>+<kbd>D</kbd></td><td>Aktiven Tab duplizieren (Bestätigung optional)</td></tr>
              <tr><td><strong>Explorer</strong></td><td><kbd>Strg</kbd>+<kbd>F</kbd></td><td>Live-Schnellfilter im aktiven Dateibereich</td></tr>
              <tr><td><strong>Explorer</strong></td><td><kbd>Alt</kbd>+<kbd>←</kbd> / <kbd>Alt</kbd>+<kbd>→</kbd></td><td>Zurück / Vorwärts im Ordnerverlauf</td></tr>
              <tr><td><strong>Explorer</strong></td><td><kbd>↑/↓</kbd>, <kbd>Pos1/Ende</kbd>, <kbd>Umschalt</kbd>+<kbd>↑/↓</kbd></td><td>Navigieren und Bereiche auswählen</td></tr>
              <tr><td><strong>Explorer</strong></td><td><kbd>Strg</kbd>+<kbd>↑/↓</kbd> &amp; <kbd>Strg</kbd>+<kbd>Leertaste</kbd></td><td>Fokus ohne Auswahlverlust bewegen &amp; Eintrag umschalten (FileZilla-Stil)</td></tr>
              <tr><td><strong>Explorer</strong></td><td><kbd>Strg</kbd>+<kbd>A</kbd> / <em>Buchstaben tippen</em></td><td>Alles auswählen / Type-ahead-Dateisuche</td></tr>
              <tr><td><strong>Explorer</strong></td><td><kbd>Eingabe</kbd> / <kbd>Rücktaste</kbd></td><td>Ordner öffnen oder Datei(en) übertragen / Übergeordneter Ordner</td></tr>
              <tr><td><strong>Explorer</strong></td><td><kbd>F6</kbd></td><td>Markierte Dateien/Ordner zwischen Lokal und Remote verschieben</td></tr>
              <tr><td><strong>Explorer</strong></td><td><kbd>Alt</kbd>+<kbd>Eingabe</kbd></td><td>Eigenschaften / POSIX-Rechte (<code>chmod</code>, einzeln oder mehrfach)</td></tr>
              <tr><td><strong>Explorer</strong></td><td><kbd>F2</kbd> / <kbd>Entf</kbd> / <kbd>F5</kbd></td><td>Umbenennen / Löschen / Aktives Verzeichnis aktualisieren</td></tr>
              <tr><td><strong>Remote-Editor</strong></td><td><kbd>Strg</kbd>+<kbd>S</kbd> / <kbd>Cmd</kbd>+<kbd>S</kbd></td><td>Datei direkt auf dem Server speichern</td></tr>
              <tr><td><strong>Warteschlange</strong></td><td><kbd>↑/↓</kbd>, <kbd>Umschalt</kbd>+<kbd>↑/↓</kbd>, <kbd>Strg</kbd>+<kbd>A</kbd>, <kbd>Entf</kbd></td><td>Navigieren, markieren und Einträge entfernen</td></tr>
              <tr><td><strong>Terminal</strong></td><td><kbd>Strg</kbd>+<kbd>Umschalt</kbd>+<kbd>C</kbd> / <kbd>V</kbd></td><td>Kopieren / Einfügen im SSH- oder lokalen Terminal</td></tr>
              <tr><td><strong>Terminal</strong></td><td><kbd>Strg</kbd>+<kbd>Umschalt</kbd>+<kbd>F</kbd></td><td>Im Terminal suchen (<kbd>Eingabe</kbd> weiter, <kbd>Umschalt</kbd>+<kbd>Eingabe</kbd> zurück)</td></tr>
              <tr><td><strong>Terminal</strong></td><td><kbd>Strg</kbd>+Mausrad / <kbd>Strg</kbd>+<kbd>0</kbd></td><td>Schriftzoom des aktiven Terminals (8–36 px) / zurücksetzen</td></tr>
              <tr><td><strong>SSH-Terminal</strong></td><td><kbd>Strg</kbd>+<kbd>Umschalt</kbd>+<kbd>R</kbd> (oder <kbd>R</kbd> / <kbd>Eingabe</kbd>)</td><td>Getrennten SSH-Tab wiederverbinden (<kbd>R</kbd> verbinden / <kbd>Eingabe</kbd> schließen)</td></tr>
            </tbody>
          </table>
        </div>

        <h3>Häufige Fragen &amp; Fehlerbehebung (FAQ)</h3>
        <ul>
          <li><strong>Master-Passwort vergessen:</strong> klicken Sie im Entsperrbildschirm auf <em>„Passwort vergessen? Mit Wiederherstellungsschlüssel wiederherstellen“</em>, geben Sie Ihren 160-Bit-Schlüssel ein oder laden Sie das <code>.txt</code>-Kit und vergeben Sie ein neues Passwort. Ohne Wiederherstellungsschlüssel sind verschlüsselte Daten lokal nicht wiederherstellbar.</li>
          <li><strong>„WARNUNG: Host-Schlüssel hat sich geändert!“ bei SSH/SFTP:</strong> falls der Server neu installiert oder Schlüssel erneuert wurden, entfernen Sie den Eintrag unter <em>Einstellungen → Tresorsicherheit → Bekannte Hosts</em> und verbinden Sie neu. Andernfalls vorab mit dem Administrator klären.</li>
          <li><strong>Der SSH-Server zeigt einen <code>(yes/no)</code>-Hinweis:</strong> manche Firewalls und Appliances verlangen eine Bestätigung. CD Remote zeigt den Text interaktiv an und merkt sich Ihre Zustimmung pro <code>Host:Port</code>, solange er unverändert bleibt.</li>
          <li><strong>Externer Tresor beim Start nicht gefunden:</strong> liegt Ihre <code>.cdrv</code>-Datei auf einem getrennten Laufwerk oder verschobenen Ordner, können Sie sie im geführten Dialog neu auswählen, zu einem letzten Tresor wechseln oder den Standard-Tresor nutzen.</li>
          <li><strong>Verschlüsselte Devolutions-<code>.rdm</code>-Datei wird abgelehnt:</strong> verschlüsselte <code>.rdm</code>-Dateien können von Drittprogrammen nicht gelesen werden. Exportieren Sie erneut unverschlüsselt oder als <code>.json</code>.</li>
          <li><strong>Ich habe einen PuTTY-Privatschlüssel (<code>.ppk</code>):</strong> öffnen Sie ihn in PuTTYgen und exportieren Sie ihn als OpenSSH-Schlüssel (<em>Conversions → Export OpenSSH key</em>).</li>
          <li><strong>Bestimmte Remote-Dateinamen lassen sich unter Windows nicht herunterladen:</strong> aus Sicherheitsgründen blockiert Windows Steuerzeichen, abschließende Leerzeichen/Punkte, NTFS Alternate Data Streams (<code>:</code>) und reservierte Gerätenamen (<code>CON</code>, <code>PRN</code>, <code>AUX</code>, <code>NUL</code>, <code>COM1–9</code>, <code>LPT1–9</code>). Benennen Sie die Datei vorab auf dem Server um.</li>
          <li><strong>TLS-Zertifikatsfehler bei FTPS:</strong> bei selbstsignierten internen Zertifikaten in den Sitzungseinstellungen <em>Selbstsignierte / nicht vertrauenswürdige TLS-Zertifikate akzeptieren</em> aktivieren.</li>
          <li><strong>FTP verbindet, listet aber keine Ordner:</strong> stellen Sie sicher, dass der <strong>Passive Modus (PASV)</strong> in der Sitzung aktiviert ist.</li>
        </ul>
      `,
    },
  ],
};
