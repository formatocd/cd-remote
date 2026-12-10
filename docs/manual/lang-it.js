window.CD_MANUAL_LANGS = window.CD_MANUAL_LANGS || {};
window.CD_MANUAL_LANGS.it = {
  pageTitle: "CD Remote — Manuale Utente Completo",
  badge: "Manuale v1.5",
  tocTitle: "Indice dei contenuti",
  heroEyebrow: "Guida utente completa",
  heroTitle: "Manuale d'Uso di CD Remote",
  heroSubtitle: "Guida passo dopo passo per connettersi a server remoti, trasferire file in sicurezza, usare il terminale SSH/Locale, gestire il vault cifrato e importare sessioni da MobaXterm o Devolutions RDM — anche senza esperienza precedente.",
  searchPlaceholder: "Cerca nel manuale (es. SFTP, MobaXterm, chmod, chiave SSH)...",
  searchResults: "Visualizzate {{count}} sezioni corrispondenti alla ricerca.",
  printTooltip: "Stampa o salva come PDF",
  themeTooltip: "Cambia tema chiaro / scuro",
  footerText: "CD Remote · Licenza MIT · Manuale utente ufficiale",
  chapters: [
    {
      id: "intro",
      title: "Introduzione e concetti di base",
      html: `
        <p><strong>CD Remote</strong> è un'applicazione desktop gratuita e open-source (Windows, macOS e Linux) che permette di <strong>trasferire file</strong> tra il tuo computer e server remoti e di <strong>gestire server o il tuo PC tramite terminale</strong>. Funziona al 100% in locale, senza account cloud.</p>

        <h3>Protocolli supportati</h3>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Protocollo</th><th>Porta tipica</th><th>A cosa serve?</th><th>Sicurezza</th></tr>
            </thead>
            <tbody>
              <tr><td><strong>SFTP</strong></td><td><code>22</code></td><td>Caricare, scaricare e gestire file su server Linux/Unix moderni.</td><td><strong>Alta</strong> (tutto cifrato su SSH). Consigliato.</td></tr>
              <tr><td><strong>FTP</strong></td><td><code>21</code></td><td>Trasferimento classico su server datati o reti locali interne.</td><td><strong>Bassa</strong> (credenziali e file viaggiano in chiaro).</td></tr>
              <tr><td><strong>FTPS Esplicito</strong></td><td><code>21</code></td><td>FTP moderno che attiva la crittografia TLS subito dopo la connessione (<code>AUTH TLS</code>).</td><td><strong>Alta</strong> (cifrato TLS).</td></tr>
              <tr><td><strong>FTPS Implicito</strong></td><td><code>990</code></td><td>Variante FTPS che richiede TLS fin dal primo pacchetto.</td><td><strong>Alta</strong> (cifrato TLS).</td></tr>
              <tr><td><strong>SSH</strong></td><td><code>22</code></td><td>Aprire una console interattiva remota per eseguire comandi sul server.</td><td><strong>Alta</strong> (crittografia SSH + verifica chiave host).</td></tr>
              <tr><td><strong>Terminale Locale</strong></td><td>—</td><td>Aprire una shell sul proprio computer (WSL, PowerShell, CMD, Git Bash, Bash, Zsh, Fish).</td><td>Locale (senza rete).</td></tr>
            </tbody>
          </table>
        </div>

        <h3>Glossario rapido</h3>
        <ul>
          <li><strong>Host / Server:</strong> indirizzo del server remoto, come un dominio (es. <code>server.esempio.it</code>) o un indirizzo IP (es. <code>192.168.1.50</code>).</li>
          <li><strong>Porta:</strong> numero che identifica il servizio (<code>22</code> per SSH/SFTP, <code>21</code> per FTP/FTPS Esplicito, <code>990</code> per FTPS Implicito).</li>
          <li><strong>Modalità Passiva (PASV):</strong> attiva di default per FTP/FTPS per attraversare senza problemi router e firewall.</li>
          <li><strong>Chiave privata SSH:</strong> alternativa più sicura alla password (formato OpenSSH o PEM), opzionalmente protetta da <em>passphrase</em>.</li>
          <li><strong>Vault cifrato:</strong> database locale SQLite (<code>cd-remote.db</code>) con segreti cifrati mediante <strong>AES-256-GCM</strong>.</li>
        </ul>
      `
    },
    {
      id: "install",
      title: "Installazione e primo avvio",
      html: `
        <p>Scarica il programma di installazione per il tuo sistema operativo dalla pagina GitHub Releases.</p>
        <div class="callout">
          <strong>Nota sui binari non firmati</strong>
          <ul>
            <li><strong>Windows:</strong> in caso di avviso SmartScreen, clicca su <em>Ulteriori informazioni → Esegui comunque</em>.</li>
            <li><strong>macOS:</strong> rimuovi la quarantena con <code>xattr -cr "/Applications/CD Remote.app"</code> o consenti l'app in <em>Impostazioni di Sistema → Privacy e sicurezza</em>.</li>
            <li><strong>Linux:</strong> installa <code>.deb</code> / <code>.rpm</code> oppure rendi eseguibile il file <code>.AppImage</code>.</li>
          </ul>
        </div>

        <h3>Procedura guidata iniziale</h3>
        {{capture:setup|Procedura guidata iniziale di CD Remote: scelta tra Modalità A (Password Principale), Modalità B (Crittografia Trasparente) o ripristino da backup JSON.}}
        <ol>
          <li><strong>Nuovo vault:</strong> scegli lingua, tema e <strong>Modalità di Sicurezza</strong>:
            <ul>
              <li><strong>Modalità A — Con Password Principale (consigliata):</strong> deriva la chiave in memoria con <strong>Argon2id</strong> e cifra i segreti con <strong>AES-256-GCM</strong>. Richiede lo sblocco all'avvio e consente di bloccare la sessione in ogni momento.</li>
              <li><strong>Modalità B — Crittografia Trasparente:</strong> avvio immediato senza richiesta di password tramite una chiave locale ad alta entropia.</li>
            </ul>
          </li>
          <li><strong>Da backup JSON:</strong> seleziona un file <code>.json</code> di CD Remote già esistente per creare il database e importare tutto al primo avvio.</li>
        </ol>
      `
    },
    {
      id: "interface",
      title: "Panoramica dell'interfaccia",
      html: `
        {{capture:workspace|Spazio di lavoro principale: (1) Barra superiore, (2) Barra Connessione Rapida, (3) Barra laterale sessioni e (4) Pagina iniziale con ricerca e sessioni recenti.}}
        <ol>
          <li><strong>Barra superiore:</strong> mostra/nasconde la barra laterale (<kbd>Ctrl</kbd>+<kbd>B</kbd>), attiva la <em>Connessione Rapida</em>, gestisce i pannelli di trasferimento (<kbd>Ctrl</kbd>+<kbd>1</kbd>/<kbd>2</kbd>/<kbd>3</kbd>) e offre accesso rapido a <em>Credenziali</em>, <em>Importa / Esporta</em>, <em>Impostazioni</em>, <em>Blocca Vault</em> (Modalità A) e <em>Aiuto</em>.</li>
          <li><strong>Barra di Connessione Rapida:</strong> connettiti subito senza salvare la sessione. Include una <strong>cronologia recente</strong> (senza salvare password) e il pulsante <strong>Salva nell'albero</strong> con un clic.</li>
          <li><strong>Barra laterale ridimensionabile:</strong> ospita l'albero gerarchico delle cartelle e delle sessioni salvate.</li>
          <li><strong>Pagina iniziale:</strong> barra di <strong>ricerca istantanea</strong> per nome o host e schede delle <strong>ultime sessioni aperte</strong>.</li>
        </ol>
      `
    },
    {
      id: "sessions",
      title: "Organizzazione di sessioni e cartelle",
      html: `
        <ul>
          <li><strong>Cartelle nidificate:</strong> crea cartelle e sottocartelle e personalizza il <strong>colore dell'icona</strong> per distinguere gli ambienti (Produzione, Test, ecc.).</li>
          <li><strong>Nuovo terminale SSH / Locale:</strong> crea sessioni SSH remote o terminali locali (WSL, PowerShell, CMD, Git Bash, Bash, Zsh, Fish o percorso personalizzato).</li>
          <li><strong>Nuova sessione di trasferimento:</strong> SFTP, FTP, FTPS Esplicito o Implicito, con directory iniziali, modalità passiva e opzione per certificati TLS autofirmati.</li>
          <li><strong>Drag &amp; Drop e selezione multipla:</strong> trascina sessioni/cartelle per riordinarle, usa <kbd>Ctrl</kbd> / <kbd>Shift</kbd> + clic per azioni multiple e clic destro → <em>Duplica</em> per copiare una sessione.</li>
        </ul>
      `
    },
    {
      id: "credentials",
      title: "Gestore Credenziali e autenticazione",
      html: `
        {{capture:credentials|Gestore Credenziali riutilizzabili (sinistra) e selettore di autenticazione per singola sessione (destra).}}
        <ul>
          <li><strong>Credenziali riutilizzabili:</strong> creale una volta sola nel Gestore Credenziali e collegale a più server. Aggiornando password o chiave SSH si aggiornano automaticamente tutte le sessioni collegate.</li>
          <li><strong>Credenziali manuali (esclusive):</strong> inserite direttamente nella sessione; possono essere promosse a riutilizzabili in un clic tramite <em>Salva come credenziale riutilizzabile</em>.</li>
          <li><strong>Nessuna credenziale / Anonimo:</strong> richiede le credenziali al volo senza salvarle o consente l'accesso anonimo FTP.</li>
          <li><strong>Metodi supportati:</strong> Password, Chiave privata SSH (PEM / OpenSSH con passphrase opzionale) e Agente SSH di sistema.</li>
        </ul>
      `
    },
    {
      id: "transfers",
      title: "Trasferimento file (FTP, FTPS e SFTP)",
      html: `
        {{capture:transfer|Spazio di lavoro a doppio pannello: Esploratore Locale, Esploratore Remoto, Console di sessione e Coda di trasferimento.}}
        <ul>
          <li><strong>Navigazione rapida:</strong> barra percorso cliccabile e modificabile, albero delle directory opzionale, interruttore file nascosti per pannello e tabelle virtualizzate per oltre 10.000 file.</li>
          <li><strong>Drag &amp; Drop bidirezionale:</strong> trascina file e cartelle tra Locale e Remoto oppure direttamente dal gestore file del tuo sistema operativo.</li>
          <li><strong>Menu contestuale e permessi POSIX (<code>chmod</code>):</strong> carica, scarica, rinomina (<kbd>F2</kbd>), elimina (<kbd>Canc</kbd>), copia percorso e modifica visivamente i permessi (ottale o caselle Lettura/Scrittura/Esecuzione).</li>
          <li><strong>Apri terminale SSH:</strong> da qualsiasi scheda SFTP puoi aprire con un clic un terminale SSH sullo stesso server.</li>
        </ul>
      `
    },
    {
      id: "queue",
      title: "Coda di trasferimento e gestione conflitti",
      html: `
        <p>La <strong>Coda di Trasferimento</strong> gestisce upload e download ricorsivi in modo asincrono con avanzamento, velocità e tempo residuo (ETA) in tempo reale, oltre a <strong>pausa e ripresa a livello di byte</strong> (SFTP seek / FTP <code>REST</code>).</p>
        {{capture:conflicts|Sinistra: finestra di risoluzione conflitti file. Destra: verifica chiave host SSH (TOFU).}}
        <p>Se un file esiste già a destinazione, puoi scegliere tra <strong>Sovrascrivi</strong>, <strong>Sovrascrivi se più recente o dimensione diversa</strong>, <strong>Salta</strong> o <strong>Rinomina automaticamente</strong>, con l'opzione <em>Applica ai conflitti rimanenti</em>.</p>
      `
    },
    {
      id: "console",
      title: "Console e registro di sessione",
      html: `
        <p>Il pannello <strong>Console / Registro</strong> (<kbd>Ctrl</kbd>+<kbd>2</kbd>) registra ogni comando, risposta ed errore. Su <strong>FTP / FTPS</strong> consente di inviare comandi FTP grezzi (es. <code>SYST</code>, <code>FEAT</code>, <code>SITE CHMOD 755 file</code>); su <strong>SFTP</strong> mostra il registro live degli eventi.</p>
      `
    },
    {
      id: "ssh-terminal",
      title: "Terminale SSH, Terminale Locale e Pannello SFTP",
      html: `
        {{capture:ssh|Terminale SSH integrato con pannello laterale SFTP intercambiabile e sincronizzazione automatica della cartella corrente.}}
        <ul>
          <li><strong>Terminale PTY completo:</strong> colori ANSI/256, rilevamento automatico di WSL, Git Bash, PowerShell, CMD, Bash, Zsh e Fish, copia alla selezione, conferma incolla multilinea e registrazione log su file (pulsante <strong>Log</strong>).</li>
          <li><strong>Riconnessione rapida:</strong> in caso di disconnessione premi <kbd>R</kbd> per riconnetterti o <kbd>Invio</kbd> per chiudere la scheda.</li>
          <li><strong>Workflow SSH ↔ SFTP:</strong> attiva il <strong>Pannello SFTP</strong> nella barra laterale con l'opzione <em>Segui cartella del terminale</em> (ogni <code>cd</code> aggiorna il pannello SFTP) oppure clicca <em>Apri SFTP</em> per una scheda completa a doppio pannello.</li>
        </ul>
      `
    },
    {
      id: "tabs-split",
      title: "Schede multiple e Vista Divisa (Split View)",
      html: `
        <p>Apri più sessioni contemporaneamente, riordina le schede trascinandole, duplicane una con un clic o usa <kbd>Ctrl</kbd>+<kbd>Tab</kbd> per spostarti rapidamente. I pulsanti a destra della barra schede attivano la <strong>Vista Divisa</strong> (affiancata o sopra/sotto) con divisore ridimensionabile.</p>
      `
    },
    {
      id: "import-export",
      title: "Importa, esporta e migrazione (MobaXterm e Devolutions RDM)",
      html: `
        <p>Dall'icona <strong>Importa / Esporta</strong> (<code>⇄</code>) puoi creare backup JSON portabili (con segreti cifrati mediante password dedicata) oppure migrare le tue connessioni da <strong>MobaXterm</strong> (<code>.mxtsessions</code>) e <strong>Devolutions RDM</strong> (<code>.rdm</code> XML non cifrato e <code>.json</code>).</p>
        {{capture:import|Anteprima di importazione esterna (MobaXterm / Devolutions RDM) con cartella radice modificabile, protocolli saltati e assegnazione credenziali per ogni connessione.}}
        <ol>
          <li><strong>Cartella radice di importazione:</strong> preimpostata su <code>MobaXterm_Import</code> o <code>RDM_Import</code> e liberamente modificabile prima del salvataggio.</li>
          <li><strong>Protocolli non supportati:</strong> voci come RDP, VNC o Telnet vengono saltate in modo sicuro ed elencate nel riepilogo espandibile.</li>
          <li><strong>Credenziali per ogni connessione:</strong> scegli <strong>Esclusiva</strong> (con nome utente precompilato dal file e modificabile), <strong>Riutilizzabile</strong> (esistente nel vault o creata al volo con <em>+ Nuova credenziale riutilizzabile</em>, anche applicabile a tutte in un clic) o <strong>Nessuna credenziale</strong>.</li>
        </ol>
      `
    },
    {
      id: "settings-security",
      title: "Impostazioni, personalizzazione e Host Conosciuti (TOFU)",
      html: `
        {{capture:settings|Impostazioni di CD Remote: Generale, Terminale SSH (10 temi + personalizzato) e Sicurezza Vault / Host Conosciuti.}}
        <ul>
          <li><strong>Generale:</strong> tema Chiaro/Scuro/Sistema, 5 lingue, trasferimenti simultanei massimi e limiti di banda upload/download (KB/s).</li>
          <li><strong>Terminale SSH:</strong> font monospaziati/Nerd Fonts, dimensione, copia alla selezione e <strong>10 temi colore</strong> più colori personalizzati.</li>
          <li><strong>Sicurezza Vault e Host Conosciuti:</strong> migrazione tra Modalità A e B, cambio password principale e gestione delle impronte <code>SHA-256</code> dei server SSH/SFTP (TOFU con protezione MITM).</li>
        </ul>
      `
    },
    {
      id: "shortcuts-faq",
      title: "Scorciatoie da tastiera e risoluzione problemi",
      html: `
        <div class="table-wrap">
          <table>
            <thead><tr><th>Scorciatoia</th><th>Azione</th></tr></thead>
            <tbody>
              <tr><td><kbd>Ctrl</kbd> + <kbd>B</kbd></td><td>Mostra/Nascondi barra laterale (Sessioni / SFTP)</td></tr>
              <tr><td><kbd>Ctrl</kbd> + <kbd>1</kbd> / <kbd>2</kbd> / <kbd>3</kbd></td><td>Mostra/Nascondi Esploratore Locale / Console / Coda</td></tr>
              <tr><td><kbd>Ctrl</kbd> + <kbd>Tab</kbd></td><td>Passa alla scheda successiva (<kbd>Shift</kbd> per precedente)</td></tr>
              <tr><td><kbd>F2</kbd> / <kbd>Canc</kbd> / <kbd>F5</kbd> / <kbd>Backspace</kbd></td><td>Rinomina / Elimina / Aggiorna / Cartella superiore</td></tr>
              <tr><td><kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>C</kbd> / <kbd>V</kbd></td><td>Copia / Incolla nel terminale SSH o Locale</td></tr>
            </tbody>
          </table>
        </div>
        <h3>Problemi comuni</h3>
        <ul>
          <li><strong>Chiave host SSH cambiata:</strong> se il server è stato reinstallato, elimina la vecchia chiave in <em>Impostazioni → Sicurezza Vault → Host conosciuti</em> e riconnettiti.</li>
          <li><strong>Il server chiede di accettare un avviso (SSH/SFTP):</strong> alcuni firewall lo richiedono per accedere. CD Remote mostra il testo e ricorda il tuo consenso per quel server finché non cambia.</li>
          <li><strong>Certificato FTPS autofirmato:</strong> attiva <em>Accetta certificati TLS autofirmati</em> nelle impostazioni della sessione.</li>
          <li><strong>Timeout elenco file FTP:</strong> verifica che la <em>Modalità passiva (PASV)</em> sia attiva.</li>
          <li><strong>Chiave <code>.ppk</code> di PuTTY/MobaXterm:</strong> convertila in formato OpenSSH con PuTTYgen prima di caricarla.</li>
        </ul>
      `
    }
  ]
};
