window.CD_MANUAL_LANGS = window.CD_MANUAL_LANGS || {};
window.CD_MANUAL_LANGS.de = {
  pageTitle: "CD Remote — Vollständiges Benutzerhandbuch",
  badge: "Handbuch v1.5",
  tocTitle: "Inhaltsverzeichnis",
  heroEyebrow: "Vollständige Benutzeranleitung",
  heroTitle: "CD Remote Benutzerhandbuch",
  heroSubtitle: "Schritt-für-Schritt-Anleitung für Serververbindungen, sichere Dateiübertragungen, das integrierte SSH-/Lokal-Terminal, den verschlüsselten Tresor sowie den Import aus MobaXterm und Devolutions RDM — auch ohne Vorkenntnisse.",
  searchPlaceholder: "Handbuch durchsuchen (z. B. SFTP, MobaXterm, chmod, SSH-Schlüssel)...",
  searchResults: "{{count}} passende Abschnitte werden angezeigt.",
  printTooltip: "Drucken oder als PDF speichern",
  themeTooltip: "Helles / dunkles Design umschalten",
  footerText: "CD Remote · MIT-Lizenz · Offizielles Benutzerhandbuch",
  chapters: [
    {
      id: "intro",
      title: "Einführung & Grundbegriffe",
      html: `
        <p><strong>CD Remote</strong> ist eine kostenlose Open-Source-Desktop-App (Windows, macOS und Linux) zum <strong>Übertragen von Dateien</strong> zwischen deinem Computer und entfernten Servern sowie zur <strong>Steuerung per integriertem SSH- und Lokal-Terminal</strong>. Alles läuft zu 100 % lokal ohne Cloud-Konto.</p>

        <h3>Unterstützte Protokolle</h3>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Protokoll</th><th>Standardport</th><th>Verwendungszweck</th><th>Sicherheit</th></tr>
            </thead>
            <tbody>
              <tr><td><strong>SFTP</strong></td><td><code>22</code></td><td>Dateien auf modernen Linux-/Unix-Servern hochladen, herunterladen und verwalten.</td><td><strong>Hoch</strong> (vollständig über SSH verschlüsselt). Empfohlen.</td></tr>
              <tr><td><strong>FTP</strong></td><td><code>21</code></td><td>Klassische Dateiübertragung auf älteren Servern oder internen Netzen.</td><td><strong>Niedrig</strong> (Daten und Passwörter unverschlüsselt).</td></tr>
              <tr><td><strong>FTPS Explizit</strong></td><td><code>21</code></td><td>Modernes FTP mit sofortiger TLS-Verschlüsselung nach dem Verbinden (<code>AUTH TLS</code>).</td><td><strong>Hoch</strong> (TLS-verschlüsselt).</td></tr>
              <tr><td><strong>FTPS Implizit</strong></td><td><code>990</code></td><td>FTPS-Variante mit TLS-Verschlüsselung ab dem ersten Paket.</td><td><strong>Hoch</strong> (TLS-verschlüsselt).</td></tr>
              <tr><td><strong>SSH</strong></td><td><code>22</code></td><td>Interaktive Remote-Kommandozeile zur Serververwaltung.</td><td><strong>Hoch</strong> (SSH + Host-Key-Prüfung).</td></tr>
              <tr><td><strong>Lokales Terminal</strong></td><td>—</td><td>Kommandozeile auf dem eigenen Rechner (WSL, PowerShell, CMD, Git Bash, Bash, Zsh, Fish).</td><td>Lokal (kein Netzwerk).</td></tr>
            </tbody>
          </table>
        </div>

        <h3>Kurzglossar für Einsteiger</h3>
        <ul>
          <li><strong>Host / Server:</strong> Adresse des Zielrechners als Domain (z. B. <code>server.beispiel.de</code>) oder IP-Adresse (z. B. <code>192.168.1.50</code>).</li>
          <li><strong>Port:</strong> Dienstnummer (<code>22</code> für SSH/SFTP, <code>21</code> für FTP/FTPS Explizit, <code>990</code> für FTPS Implizit).</li>
          <li><strong>Passivmodus (PASV):</strong> Bei FTP/FTPS standardmäßig aktiv für problemlose Verbindungen hinter Routern und Firewalls.</li>
          <li><strong>Privater SSH-Schlüssel:</strong> Sicherere Alternative zu Passwörtern (OpenSSH-/PEM-Format), optional mit Passphrase.</li>
          <li><strong>Verschlüsselter Tresor:</strong> Lokale SQLite-Datenbank (<code>cd-remote.db</code>) mit <strong>AES-256-GCM</strong>-Verschlüsselung.</li>
        </ul>
      `
    },
    {
      id: "install",
      title: "Installation & Erster Start",
      html: `
        <p>Lade das passende Installationspaket für dein Betriebssystem von der GitHub-Releases-Seite herunter.</p>
        <div class="callout">
          <strong>Hinweis zu nicht kommerziell signierten Paketen</strong>
          <ul>
            <li><strong>Windows:</strong> Bei SmartScreen auf <em>Weitere Informationen → Trotzdem ausführen</em> klicken.</li>
            <li><strong>macOS:</strong> Quarantäne mit <code>xattr -cr "/Applications/CD Remote.app"</code> entfernen oder in <em>Systemeinstellungen → Datenschutz &amp; Sicherheit</em> freigeben.</li>
            <li><strong>Linux:</strong> <code>.deb</code> / <code>.rpm</code> installieren oder <code>.AppImage</code> ausführbar machen.</li>
          </ul>
        </div>

        <h3>Einrichtungsassistent</h3>
        {{capture:setup|CD Remote Einrichtungsassistent: Wahl zwischen Modus A (Master-Passwort), Modus B (Transparente Verschlüsselung) oder Wiederherstellung aus JSON.}}
        <ol>
          <li><strong>Neuer Tresor:</strong> Wähle Sprache, Design und <strong>Sicherheitsmodus</strong>:
            <ul>
              <li><strong>Modus A — Mit Master-Passwort (empfohlen):</strong> Schlüsselableitung im Arbeitsspeicher per <strong>Argon2id</strong> und Verschlüsselung mit <strong>AES-256-GCM</strong>. Abfrage beim Start, jederzeit sperrbar.</li>
              <li><strong>Modus B — Transparente Verschlüsselung:</strong> Direkter Start ohne Passwortabfrage mittels lokal generiertem Schlüssel.</li>
            </ul>
          </li>
          <li><strong>Aus JSON-Backup:</strong> Stelle beim ersten Start direkt eine bestehende CD-Remote-<code>.json</code>-Sicherung wieder her.</li>
        </ol>
      `
    },
    {
      id: "interface",
      title: "Überblick über die Oberfläche",
      html: `
        {{capture:workspace|Hauptoberfläche von CD Remote: (1) Obere Werkzeugleiste, (2) Schnellverbindungsleiste, (3) Seitenleiste mit Sitzungen und (4) Startseite mit Suche und letzten Sitzungen.}}
        <ol>
          <li><strong>Obere Leiste:</strong> Seitenleiste (<kbd>Strg</kbd>+<kbd>B</kbd>), <em>Schnellverbindung</em>, Transfer-Panels (<kbd>Strg</kbd>+<kbd>1</kbd>/<kbd>2</kbd>/<kbd>3</kbd>) sowie <em>Zugangsdaten</em>, <em>Import / Export</em>, <em>Einstellungen</em>, <em>Tresor sperren</em> und <em>Hilfe</em>.</li>
          <li><strong>Schnellverbindungsleiste:</strong> Sofort verbinden mit <strong>Verlauf</strong> (ohne Passwörter) und Ein-Klick-Button <strong>Im Sitzungsbaum speichern</strong>.</li>
          <li><strong>Größenveränderbare Seitenleiste:</strong> Hierarchischer Baum deiner Ordner und gespeicherten Sitzungen.</li>
          <li><strong>Startseite:</strong> <strong>Sofortsuche</strong> nach Name oder Host sowie Karten für die <strong>zuletzt geöffneten Sitzungen</strong>.</li>
        </ol>
      `
    },
    {
      id: "sessions",
      title: "Sitzungen & Ordner organisieren",
      html: `
        <ul>
          <li><strong>Verschachtelte Ordner &amp; Farben:</strong> Organisiere Server in Unterordnern und vergib benutzerdefinierte Symbolfarben.</li>
          <li><strong>Neues SSH- / Lokal-Terminal:</strong> Erstelle Remote-SSH-Sitzungen oder lokale Shells (WSL, PowerShell, CMD, Git Bash, Bash, Zsh, Fish, eigener Pfad).</li>
          <li><strong>Neue Transfersitzung:</strong> SFTP, FTP, FTPS Explizit/Implizit mit Startverzeichnissen, Passivmodus und Option für selbstsignierte TLS-Zertifikate.</li>
          <li><strong>Drag &amp; Drop &amp; Mehrfachauswahl:</strong> Per Ziehen neu anordnen, mit <kbd>Strg</kbd> / <kbd>Umschalt</kbd> + Klick mehrere Einträge wählen und per Rechtsklick → <em>Duplizieren</em> kopieren.</li>
        </ul>
      `
    },
    {
      id: "credentials",
      title: "Zugangsdaten-Manager & Authentifizierung",
      html: `
        {{capture:credentials|Wiederverwendbare Zugangsdaten (links) und Authentifizierungsmodi pro Sitzung (rechts).}}
        <ul>
          <li><strong>Wiederverwendbare Zugangsdaten:</strong> Einmal anlegen und mehreren Servern zuweisen. Änderungen an Passwort oder SSH-Schlüssel gelten sofort für alle verknüpften Sitzungen.</li>
          <li><strong>Manuelle (exklusive) Zugangsdaten:</strong> Direkt in der Sitzung gespeichert und per <em>Als wiederverwendbare Zugangsdaten speichern</em> in den Tresor übernehmbar.</li>
          <li><strong>Keine Zugangsdaten / Anonym:</strong> Temporäre Abfrage beim Verbinden oder anonymer FTP-Zugang.</li>
          <li><strong>Methoden:</strong> Passwort, Privater SSH-Schlüssel (PEM / OpenSSH mit optionaler Passphrase) und System-SSH-Agent.</li>
        </ul>
      `
    },
    {
      id: "transfers",
      title: "Dateiübertragung (FTP, FTPS & SFTP)",
      html: `
        {{capture:transfer|Zweispaltiger Transfer-Arbeitsbereich: Lokaler Explorer, Remote-Explorer, Konsole und Transfer-Warteschlange.}}
        <ul>
          <li><strong>Komfortable Navigation:</strong> Klickbare/editierbare Pfadleiste, optionaler Verzeichnisbaum, Schalter für versteckte Dateien pro Bereich und virtualisierte Tabellen für 10.000+ Dateien.</li>
          <li><strong>Drag &amp; Drop:</strong> Dateien und Ordner zwischen Lokal und Remote oder direkt aus dem Dateimanager deines Betriebssystems ziehen.</li>
          <li><strong>Kontextmenü &amp; POSIX-Rechte (<code>chmod</code>):</strong> Hoch-/Herunterladen, Umbenennen (<kbd>F2</kbd>), Löschen (<kbd>Entf</kbd>), Pfad kopieren und Rechte visuell oder oktal bearbeiten.</li>
          <li><strong>SSH-Terminal öffnen:</strong> Ein Klick in einem SFTP-Tab öffnet sofort ein SSH-Terminal auf demselben Server.</li>
        </ul>
      `
    },
    {
      id: "queue",
      title: "Transfer-Warteschlange & Konfliktlösung",
      html: `
        <p>Die <strong>Transfer-Warteschlange</strong> verarbeitet rekursive Uploads und Downloads asynchron mit Live-Fortschritt, Geschwindigkeit, Restzeit (ETA) und <strong>bytegenauem Pausieren/Fortsetzen</strong> (SFTP-Seek / FTP <code>REST</code>).</p>
        {{capture:conflicts|Links: Konfliktlösung bei vorhandenen Zieldateien. Rechts: SSH-Host-Key-Prüfung (TOFU).}}
        <p>Existiert eine Zieldatei bereits, wähle <strong>Überschreiben</strong>, <strong>Überschreiben wenn neuer/andere Größe</strong>, <strong>Überspringen</strong> oder <strong>Automatisch umbenennen</strong> — optional für alle übrigen Konflikte.</p>
      `
    },
    {
      id: "console",
      title: "Konsole & Sitzungsprotokoll",
      html: `
        <p>Die <strong>Konsole / das Sitzungsprotokoll</strong> (<kbd>Strg</kbd>+<kbd>2</kbd>) dokumentiert alle Ereignisse. Bei <strong>FTP / FTPS</strong> kannst du direkte FTP-Befehle (<code>SYST</code>, <code>FEAT</code>, <code>SITE CHMOD 755 datei</code>) senden; bei <strong>SFTP</strong> werden die Live-Ereignisse protokolliert.</p>
      `
    },
    {
      id: "ssh-terminal",
      title: "SSH-Terminal, Lokales Terminal & SFTP-Seitenleiste",
      html: `
        {{capture:ssh|Integriertes SSH-Terminal mit umschaltbarer SFTP-Seitenleiste und automatischer Ordner-Synchronisation.}}
        <ul>
          <li><strong>Vollständiges PTY-Terminal:</strong> ANSI/256-Farben, automatische Erkennung von WSL, Git Bash, PowerShell, CMD, Bash, Zsh und Fish, Kopieren bei Auswahl, Bestätigung bei mehrzeiligem Einfügen und Sitzungs-Logging (Button <strong>Log</strong>).</li>
          <li><strong>Schnelles Wiederverbinden:</strong> Nach Trennung <kbd>R</kbd> drücken zum Neuverbinden oder <kbd>Enter</kbd> zum Schließen.</li>
          <li><strong>SSH ↔ SFTP Workflow:</strong> Schalte die <strong>SFTP-Seitenleiste</strong> mit <em>Terminal-Ordner folgen</em> ein (jedes <code>cd</code> synchronisiert den SFTP-Explorer) oder öffne mit <em>SFTP öffnen</em> einen vollständigen SFTP-Tab.</li>
        </ul>
      `
    },
    {
      id: "tabs-split",
      title: "Mehrere Tabs & Geteilte Ansicht (Split View)",
      html: `
        <p>Nutze beliebig viele Sitzungen gleichzeitig, sortiere Tabs per Drag &amp; Drop, dupliziere sie oder wechsle per <kbd>Strg</kbd>+<kbd>Tab</kbd>. Rechts in der Tab-Leiste wechselst du zwischen <strong>Einzelansicht</strong>, <strong>Nebeneinander teilen</strong> und <strong>Übereinander teilen</strong>.</p>
      `
    },
    {
      id: "import-export",
      title: "Import, Export & Migration (MobaXterm & Devolutions RDM)",
      html: `
        <p>Über <strong>Importieren / Exportieren</strong> (<code>⇄</code>) erstellst du portable JSON-Backups (mit eigenem Export-Passwort für Geheimnisse) oder importierst Sitzungen aus <strong>MobaXterm</strong> (<code>.mxtsessions</code>) und <strong>Devolutions RDM</strong> (unverschlüsseltes <code>.rdm</code>-XML und <code>.json</code>).</p>
        {{capture:import|Vorschau für externen Import (MobaXterm / Devolutions RDM) mit anpassbarem Stammordner, übersprungenen Protokollen und Zugangsdaten-Auswahl pro Verbindung.}}
        <ol>
          <li><strong>Import-Stammordner:</strong> Standardmäßig <code>MobaXterm_Import</code> oder <code>RDM_Import</code>, vor dem Speichern frei änderbar.</li>
          <li><strong>Übersprungene Protokolle:</strong> Nicht unterstützte Typen (RDP, VNC, Telnet usw.) werden sauber übersprungen und in einer klappbaren Liste angezeigt.</li>
          <li><strong>Zugangsdaten pro Verbindung:</strong> Wähle <strong>Exklusiv</strong> (Benutzername aus der Datei automatisch vorausgefüllt und editierbar), <strong>Wiederverwendbar</strong> (vorhanden oder direkt über <em>+ Neue wiederverwendbare Zugangsdaten</em> erstellt, auch per <em>Auf alle anwenden</em>) oder <strong>Keine Zugangsdaten</strong>.</li>
        </ol>
      `
    },
    {
      id: "settings-security",
      title: "Einstellungen, Anpassung & Bekannte Hosts (TOFU)",
      html: `
        {{capture:settings|Einstellungen von CD Remote: Allgemein, SSH-Terminal (10 Farbschemata + benutzerdefiniert) und Tresor-Sicherheit / Bekannte Hosts.}}
        <ul>
          <li><strong>Allgemein:</strong> Hell/Dunkel/System-Design, 5 Sprachen, maximale parallele Transfers und Bandbreitenlimits (KB/s).</li>
          <li><strong>SSH-Terminal:</strong> Schriftart (inkl. Nerd Fonts), Größe, Kopieren bei Auswahl sowie <strong>10 Farbschemata</strong> + eigene Farben.</li>
          <li><strong>Tresor-Sicherheit &amp; Bekannte Hosts:</strong> Wechsel zwischen Modus A und B, Änderung des Master-Passworts und Verwaltung gespeicherter <code>SHA-256</code>-Host-Keys (TOFU mit MITM-Warnung).</li>
        </ul>
      `
    },
    {
      id: "shortcuts-faq",
      title: "Tastenkürzel & Fehlerbehebung",
      html: `
        <div class="table-wrap">
          <table>
            <thead><tr><th>Tastenkürzel</th><th>Aktion</th></tr></thead>
            <tbody>
              <tr><td><kbd>Strg</kbd> + <kbd>B</kbd></td><td>Seitenleiste ein-/ausblenden (Sitzungen / SFTP)</td></tr>
              <tr><td><kbd>Strg</kbd> + <kbd>1</kbd> / <kbd>2</kbd> / <kbd>3</kbd></td><td>Lokaler Explorer / Konsole / Warteschlange umschalten</td></tr>
              <tr><td><kbd>Strg</kbd> + <kbd>Tab</kbd></td><td>Zum nächsten Tab wechseln (<kbd>Umschalt</kbd> für vorherigen)</td></tr>
              <tr><td><kbd>F2</kbd> / <kbd>Entf</kbd> / <kbd>F5</kbd> / <kbd>Backspace</kbd></td><td>Umbenennen / Löschen / Aktualisieren / Übergeordneter Ordner</td></tr>
              <tr><td><kbd>Strg</kbd> + <kbd>Umschalt</kbd> + <kbd>C</kbd> / <kbd>V</kbd></td><td>Kopieren / Einfügen im SSH- oder Lokal-Terminal</td></tr>
            </tbody>
          </table>
        </div>
        <h3>Häufige Probleme</h3>
        <ul>
          <li><strong>SSH-Host-Schlüssel hat sich geändert:</strong> Nach einer Server-Neuinstallation den alten Eintrag unter <em>Einstellungen → Tresor-Sicherheit → Bekannte Hosts</em> löschen und neu verbinden.</li>
          <li><strong>Der Server verlangt die Zustimmung zu einem Hinweis (SSH/SFTP):</strong> Manche Firewalls fordern dies bei der Anmeldung. CD Remote zeigt den Text an und merkt sich Ihre Zustimmung für diesen Server, solange er unverändert bleibt.</li>
          <li><strong>Selbstsigniertes TLS-Zertifikat (FTPS):</strong> In der Sitzung <em>Selbstsignierte TLS-Zertifikate akzeptieren</em> aktivieren.</li>
          <li><strong>FTP verbindet, listet aber keine Dateien:</strong> Sicherstellen, dass der <em>Passivmodus (PASV)</em> aktiviert ist.</li>
          <li><strong>PuTTY-/MobaXterm-Schlüssel im <code>.ppk</code>-Format:</strong> Mit PuTTYgen als OpenSSH-Schlüssel exportieren und dann in CD Remote laden.</li>
        </ul>
      `
    }
  ]
};
