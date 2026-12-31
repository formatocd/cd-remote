window.CD_MANUAL_LANGS = window.CD_MANUAL_LANGS || {};
window.CD_MANUAL_LANGS.it = {
  pageTitle: 'CD Remote — Manuale Utente Completo (v1.9)',
  badge: 'Manuale v1.9',
  tocTitle: 'Indice dei contenuti',
  heroEyebrow: 'Guida completa utente · v1.9.0',
  heroTitle: 'Manuale d’Uso di CD Remote',
  heroSubtitle:
    'Impara passo dopo passo a connetterti a server remoti, trasferire e modificare file in sicurezza, usare il terminale SSH/Locale, gestire più vault cifrati e migrare sessioni da FileZilla, WinSCP, OpenSSH, PuTTY, MobaXterm o Devolutions RDM — pensato sia per principianti che per utenti esperti.',
  searchPlaceholder: 'Cerca nel manuale (es. SFTP, multi-vault, editor, Ctrl+K, chmod, MSYS2)...',
  searchResults: 'Visualizzazione di {{count}} sezioni corrispondenti alla ricerca.',
  printTooltip: 'Stampa o salva come PDF',
  themeTooltip: 'Passa tra tema chiaro e scuro',
  footerText: 'CD Remote v1.9.0 · Completamente gratuito (uso personale e commerciale) · Licenza MIT',
  chapters: [
    {
      id: 'intro',
      title: 'Cos’è CD Remote e concetti base',
      html: `
        <p><strong>CD Remote</strong> è un’applicazione desktop <strong>completamente gratuita per uso personale e commerciale</strong> e open-source (licenza MIT), disponibile per <strong>Windows, macOS e Linux</strong>. Ti permette di <strong>trasferire e modificare file</strong> tra il tuo computer e server remoti, e di <strong>amministrare quei server o il tuo PC tramite terminale</strong> da un’unica app leggera costruita con Rust e Tauri v2.</p>

        <div class="callout tip">
          <strong>100% locale, zero cloud, zero telemetria</strong>
          Le tue cartelle, sessioni, password e chiavi SSH non lasciano mai il tuo computer. Non serve alcun account online e l’app non raccoglie statistiche né telemetria.
        </div>

        <h3>Quale traffico di rete in uscita effettua CD Remote?</h3>
        <p>Oltre alle connessioni ai server avviate direttamente da te (FTP, FTPS, SFTP o SSH), CD Remote esegue solo due richieste in uscita trasparenti e controllabili:</p>
        <ul>
          <li><strong>Controllo aggiornamenti:</strong> interroga <code>https://api.github.com/repos/formatocd/cd-remote/releases/latest</code> all’avvio (disattivabile in <em>Impostazioni → Generale → Aggiornamenti</em>).</li>
          <li><strong>Terminale Linux integrato su Windows (MSYS2):</strong> esclusivamente su richiesta se scegli di installarlo dall’app, scarica il pacchetto ufficiale MSYS2 da GitHub verificandone l’impronta <code>SHA-256</code>.</li>
        </ul>

        <h3>I protocolli supportati</h3>
        <p>Se sei alle prime armi con i server remoti, un <em>protocollo</em> è semplicemente il "linguaggio" tecnico usato dal tuo computer e dal server per comunicare:</p>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Protocollo</th><th>Porta tipica</th><th>A cosa serve</th><th>Sicurezza</th></tr>
            </thead>
            <tbody>
              <tr><td><strong>SFTP</strong></td><td><code>22</code></td><td>Caricare, scaricare, rinominare e gestire file su server Linux/Unix moderni.</td><td><strong>Alta</strong> (tutto cifrato su SSH + verifica host). Consigliato.</td></tr>
              <tr><td><strong>FTP</strong></td><td><code>21</code></td><td>Trasferimento classico su server datati o reti locali isolate.</td><td><strong>Bassa</strong> (credenziali e file viaggiano in chiaro).</td></tr>
              <tr><td><strong>FTPS Esplicito</strong></td><td><code>21</code></td><td>FTP moderno che attiva la cifratura TLS 1.2/1.3 subito dopo la connessione (<code>AUTH TLS</code>).</td><td><strong>Alta</strong> (cifratura TLS + certificato client mTLS opzionale).</td></tr>
              <tr><td><strong>FTPS Implicito</strong></td><td><code>990</code></td><td>Variante FTPS che richiede cifratura TLS fin dal primo pacchetto.</td><td><strong>Alta</strong> (cifratura TLS).</td></tr>
              <tr><td><strong>SSH</strong></td><td><code>22</code></td><td>Aprire una shell interattiva remota per eseguire comandi sul server.</td><td><strong>Alta</strong> (cifratura SSH + verifica impronta host TOFU).</td></tr>
              <tr><td><strong>Terminale Locale</strong></td><td>—</td><td>Aprire una console sul tuo computer (MSYS2 Linux, WSL, PowerShell, CMD, Git Bash, Bash, Zsh, Fish).</td><td>Locale (nessuna rete).</td></tr>
            </tbody>
          </table>
        </div>

        <h3>Glossario rapido per principianti</h3>
        <ul>
          <li><strong>Host / Server:</strong> indirizzo della macchina a cui ti connetti — un dominio (es. <code>server.esempio.com</code>) o un indirizzo IP (es. <code>192.168.1.50</code>).</li>
          <li><strong>Porta:</strong> numero che identifica il servizio sul server (<code>22</code> per SSH/SFTP, <code>21</code> per FTP/FTPS Esplicito, <code>990</code> per FTPS Implicito).</li>
          <li><strong>Modalità Passiva (PASV):</strong> opzione FTP/FTPS attiva di default. Permette di attraversare router e firewall domestici o aziendali senza aprire porte in ingresso sul PC.</li>
          <li><strong>Chiave privata SSH:</strong> alternativa molto più sicura rispetto a una password. È un file di testo (OpenSSH o PEM) che dimostra la tua identità al server, proteggibile con una <em>passphrase</em>.</li>
          <li><strong>Vault cifrato:</strong> database SQLite locale (<code>cd-remote.db</code> o <code>.cdrv</code>) dove CD Remote salva cartelle, sessioni e credenziali cifrate con <strong>AES-256-GCM</strong>.</li>
          <li><strong>Impronta host (TOFU):</strong> identificativo crittografico univoco (<code>SHA-256</code>) presentato da ogni server SSH/SFTP per confermare che ti stai connettendo al server autentico.</li>
        </ul>
      `,
    },
    {
      id: 'install',
      title: 'Installazione e verifica di integrità',
      html: `
        <p>Scarica il pacchetto per il tuo sistema operativo dalla <a href="https://github.com/formatocd/cd-remote/releases" target="_blank" rel="noopener noreferrer">pagina ufficiale delle release su GitHub</a> o da <strong>formatocd.es/cd-remote</strong>.</p>

        <h3>Windows</h3>
        <ul>
          <li>Avvia il programma di installazione NSIS (<code>CD-Remote-...-setup.exe</code>). È multilingua (EN, ES, IT, FR, DE) e trasmette la lingua scelta al primo avvio dell’app.</li>
          <li>Durante il setup puoi selezionare opzionalmente l’ambiente integrato <strong>Terminale Linux (MSYS2 Bash)</strong> (installabile o disinstallabile anche in seguito dall’app).</li>
          <li><strong>Avviso Windows SmartScreen:</strong> essendo un progetto open-source senza certificato commerciale, Windows può mostrare un avviso preventivo. Fai clic su <em>Ulteriori informazioni → Esegui comunque</em>.</li>
        </ul>

        <h3>macOS</h3>
        <ul>
          <li><strong>Consigliato (Homebrew Cask):</strong> evita il blocco di quarantena Gatekeeper in un solo comando:
            <pre><code>brew tap formatocd/tap &amp;&amp; brew install --cask --no-quarantine cd-remote</code></pre>
          </li>
          <li><strong>Installazione manuale (<code>.dmg</code> universale Apple Silicon e Intel):</strong> trascina <strong>CD Remote</strong> in <em>Applicazioni</em>. Se Gatekeeper blocca l’app, esegui nel Terminale:
            <pre><code>xattr -cr "/Applications/CD Remote.app"</code></pre>
            oppure autorizzala in <em>Impostazioni di Sistema → Privacy e sicurezza</em>.
          </li>
        </ul>

        <h3>Linux</h3>
        <ul>
          <li>Installa il pacchetto <code>.deb</code> (Debian/Ubuntu), <code>.rpm</code> (Fedora/openSUSE), <strong>Flatpak</strong>, oppure esegui l’<code>.AppImage</code> portatile dopo averlo reso eseguibile (<code>chmod +x CD-Remote-*.AppImage</code>).</li>
        </ul>

        <h3>Verifica crittografica (<code>SHA256SUMS.txt</code>)</h3>
        <p>Dalla versione <code>v1.9.0</code> ogni release include un file <code>SHA256SUMS.txt</code> con i checksum di tutti gli installer per verificare l’integrità del download:</p>
        <pre><code># Linux / macOS
sha256sum -c SHA256SUMS.txt --ignore-missing

# Windows (PowerShell)
Get-FileHash .\\CD-Remote-1.9.0-x64-setup.exe -Algorithm SHA256</code></pre>
      `,
    },
    {
      id: 'first-launch',
      title: 'Primo avvio e procedura guidata',
      html: `
        <p>Al primo avvio di CD Remote una procedura guidata ti accompagna nella configurazione iniziale (<strong>4 passaggi</strong> con Password Principale, oppure <strong>3 passaggi</strong> con Cifratura Trasparente):</p>

        <ol>
          <li><strong>Passo 1 — Lingua:</strong> scegli la lingua dell’interfaccia (English, Español, Italiano, Français o Deutsch). Se possiedi già un vault portatile (<code>.cdrv</code> o <code>.db</code>), puoi cliccare direttamente su <strong>Apri vault esistente</strong>.</li>
          <li><strong>Passo 2 — Posizione del vault, origine e modalità di sicurezza:</strong>
            <ul>
              <li><strong>Posizione del vault:</strong> mostra il percorso predefinito e consente di cliccare <em>Cambia posizione</em> per salvare il vault portatile (<code>.cdrv</code>) dove preferisci (es. cartella sincronizzata o chiavetta USB).</li>
              <li><strong>Origine:</strong> scegli tra creare un <strong>Nuovo vault</strong> o inizializzarlo <strong>Da backup JSON</strong> selezionando un file <code>.json</code> esportato in precedenza.</li>
              <li><strong>Modalità A — Password Principale (consigliata):</strong> protegge il vault con architettura <strong>DEK/KEK</strong>: deriva la chiave in memoria con <strong>Argon2id</strong> e cifra tutti i segreti con <strong>AES-256-GCM</strong>. Richiede la password all’avvio e supporta il ripristino tramite chiave di recupero.</li>
              <li><strong>Modalità B — Cifratura Trasparente:</strong> genera una chiave casuale a 256 bit salvata localmente nella cartella dati utente. Avvio immediato senza password (salta il passo 3).</li>
            </ul>
          </li>
          <li><strong>Passo 3 — Password Principale (solo Modalità A):</strong> imposta e conferma la password aiutandoti con l’<strong>indicatore di sicurezza</strong> (minimo 4 caratteri; consigliata una passphrase lunga). Se ripristini da un JSON cifrato puoi riutilizzarne la password.</li>
          <li><strong>Passo 4 — Aspetto e Terminale:</strong> scegli il tema dell’app (<em>Chiaro</em>, <em>Scuro</em> o <em>Sistema</em>), <em>Copia alla selezione</em>, uno dei 10 temi colore del terminale, font e dimensione con <strong>anteprima dal vivo</strong>.</li>
        </ol>

        {{capture:setup-wizard-vault|Passo 2 della procedura guidata: scelta della posizione del vault portatile (.cdrv), origine (nuovo o da backup JSON) e modalità di sicurezza (Modalità A vs. Modalità B).}}

        <h3>Chiave di recupero a 160 bit e Kit di emergenza</h3>
        <p>Al termine del wizard in <strong>Modalità A</strong>, CD Remote genera automaticamente una <strong>Chiave di recupero del vault a 160 bit</strong> (8 gruppi di 4 caratteri non ambigui, formato <code>XXXX-XXXX-…</code>) che avvolge la chiave dati in uno slot indipendente. Viene mostrata <strong>una sola volta</strong> con pulsanti per <strong>Copiare la chiave</strong> e <strong>Salvare il kit di emergenza (<code>.txt</code>)</strong>, più una casella di conferma obbligatoria.</p>

        {{capture:setup-wizard-recovery|Finestra della Chiave di recupero appena generata: copiala o salva il kit di emergenza (.txt) offline in un luogo sicuro prima di proseguire.}}

        <div class="callout warn">
          <strong>Conserva la chiave di recupero offline</strong>
          CD Remote non ha account cloud né email di recupero. Se dimentichi la password principale, la <strong>Chiave di recupero</strong> (o il file <code>.txt</code> del kit di emergenza) è l’unico modo per reimpostarla senza perdere le credenziali.
        </div>

        <div class="callout tip">
          <strong>Posso passare tra Modalità A e Modalità B in seguito?</strong>
          Sì. Da <em>Impostazioni → Sicurezza del Vault</em> puoi migrare in qualsiasi momento tra Modalità A e B, cambiare password principale o rigenerare la chiave di recupero senza perdere alcun dato.
        </div>
      `,
    },
    {
      id: 'interface',
      title: 'Panoramica dell’interfaccia e navigazione rapida',
      html: `
        <p>Una volta sbloccato il vault, lo spazio di lavoro principale è suddiviso in quattro aree chiare:</p>

        {{capture:workspace-quick-connect|Spazio di lavoro principale di CD Remote: barra superiore, barra Quick Connect aperta, sidebar sessioni con cartelle colorate e Homepage con ricerca e sessioni recenti.}}

        <ol>
          <li><strong>Barra superiore (Toolbar):</strong>
            <ul>
              <li><strong>Pannello laterale (<kbd>Ctrl</kbd>+<kbd>B</kbd>):</strong> mostra o nasconde l’albero delle sessioni (o il pannello SFTP quando sei in un terminale SSH).</li>
              <li><strong>Connessione Rapida e Command Palette (<kbd>Ctrl</kbd>+<kbd>K</kbd> / <kbd>Cmd</kbd>+<kbd>K</kbd>):</strong> apre la barra di connessione immediata o la palette globale dei comandi.</li>
              <li><strong>Pulsanti pannelli (visibili nelle schede di trasferimento):</strong> attivano o nascondono <em>Esploratore Locale</em> (<kbd>Ctrl</kbd>+<kbd>1</kbd>), <em>Console</em> (<kbd>Ctrl</kbd>+<kbd>2</kbd>) e <em>Coda Trasferimenti</em> (<kbd>Ctrl</kbd>+<kbd>3</kbd>).</li>
              <li><strong>Azioni a destra:</strong> <em>Gestore Credenziali</em>, <em>Importa / Esporta</em>, <em>Impostazioni</em>, <em>Blocca Vault</em> (solo Modalità A) e <em>Aiuto / Info</em> (con indicatore di aggiornamento se è disponibile una nuova release).</li>
            </ul>
          </li>
          <li><strong>Barra di Connessione Rapida (Quick Connect):</strong> ideale per connessioni estemporanee senza salvare la sessione. Scegli protocollo (<code>SFTP</code>, <code>FTP</code>, <code>FTPS Esplicito</code>, <code>FTPS Implicito</code> o <code>SSH</code>), inserisci host, utente, password e porta, quindi premi <strong>Connetti</strong>.
            <ul>
              <li><strong>Cronologia recente:</strong> ricorda le ultime 15 connessioni rapide (<strong>non salva mai le password</strong>). Clicca una voce per compilare subito i campi.</li>
              <li><strong>Salva nell’albero:</strong> trasforma con un clic i dati inseriti in una sessione salvata permanente.</li>
            </ul>
          </li>
          <li><strong>Barra laterale sinistra (ridimensionabile 220–520 px):</strong> trascina il bordo destro per regolarne la larghezza (memorizzata tra i riavvii).</li>
          <li><strong>Homepage interattiva (quando non ci sono schede aperte):</strong> offre una <strong>ricerca istantanea</strong> per nome o host e schede di accesso rapido alle <strong>sessioni aperte di recente</strong>.</li>
        </ol>

        <h3>Command Palette (<kbd>Ctrl</kbd>+<kbd>K</kbd> / <kbd>Cmd</kbd>+<kbd>K</kbd>)</h3>
        <p>La <strong>Command Palette</strong> funziona ovunque nell’app —<strong>anche mentre scrivi dentro un terminale SSH o Locale</strong>— per lavorare senza staccare le mani dalla tastiera:</p>
        <ul>
          <li>Passa subito a qualsiasi <strong>scheda aperta</strong>.</li>
          <li>Cerca e avvia qualsiasi <strong>sessione salvata</strong> per nome, host o cartella.</li>
          <li>Esegui <strong>azioni rapide</strong> (Quick Connect, Nuova SSH, Nuovo trasferimento, Barra laterale, Credenziali, Importa/Esporta, Impostazioni, Blocca Vault).</li>
        </ul>

        {{capture:command-palette|Command Palette (Ctrl+K): cerca e passa istantaneamente tra schede aperte, sessioni salvate e azioni rapide da tastiera.}}
      `,
    },
    {
      id: 'sessions',
      title: 'Organizzazione di sessioni e cartelle',
      html: `
        <p>La barra laterale sinistra gestisce con fluidità da pochi server fino a <strong>centinaia di sessioni</strong> grazie al rendering virtualizzato.</p>

        <h3>Creare cartelle e sessioni</h3>
        <ul>
          <li><strong>Nuova cartella:</strong> clicca l’icona cartella nell’intestazione o fai clic destro su una cartella esistente per creare sottocartelle annidate.</li>
          <li><strong>Nuova sessione di trasferimento (SFTP / FTP / FTPS):</strong> imposta protocollo, host, porta, autenticazione, directory remota/locale iniziale, <strong>Modalità Passiva (PASV)</strong> e l’opzione per accettare certificati TLS autofirmati (mantenendo la verifica crittografica TLS 1.2/1.3).</li>
          <li><strong>Nuovo terminale SSH / Locale:</strong> crea sessioni <strong>SSH remote</strong> (con directory iniziale opzionale e <em>keepalive</em> dedicato o globale) oppure <strong>Terminali Locali</strong> (MSYS2 Linux, WSL, Git Bash, PowerShell, CMD, Bash, Zsh, Fish o eseguibile personalizzato).</li>
          <li><strong>Colori icona personalizzati:</strong> sia cartelle che sessioni supportano <strong>10 colori</strong> per distinguere a colpo d’occhio gli ambienti (es. rosso Produzione, ambra Staging, blu Sviluppo).</li>
        </ul>

        {{capture:session-modal|Finestra di creazione/modifica sessione: protocollo, host, directory iniziali, colore icona e modalità di autenticazione.}}

        <h3>Ricerca avanzata e indicatori live</h3>
        <ul>
          <li><strong>Ricerca nell’albero:</strong> filtra in tempo reale per <strong>nome sessione, host, utente, protocollo e percorso cartella</strong>, espandendo automaticamente i rami corrispondenti.</li>
          <li><strong>Indicatori di sessione attiva:</strong> le sessioni aperte mostrano un pallino di stato; con più schede della stessa sessione appare il badge <code>×N</code>; anche le cartelle chiuse segnalano la presenza di sessioni attive.</li>
        </ul>

        <h3>Spostare, clonare e azioni multiple</h3>
        <ul>
          <li><strong>Drag &amp; Drop:</strong> trascina sessioni o cartelle (singole o selezionate in blocco) per riordinarle, inserirle in altre cartelle o riportarle alla radice.</li>
          <li><strong>Selezione multipla:</strong> tieni premuto <kbd>Ctrl</kbd> per selezioni singole o <kbd>Shift</kbd> per un intervallo.</li>
          <li><strong>Menu contestuale (clic destro):</strong> <em>Connetti</em>, <em>Duplica scheda</em> (se aperta), <em>Modifica</em>, <em>Clona connessione</em> (o <em>Clona sessioni selezionate</em>), <em>Sposta nella cartella…</em>, <em>Colore icona</em> ed <em>Elimina</em>.</li>
          <li><strong>Eliminazione sicura cartelle:</strong> puoi scegliere di spostare il contenuto al livello superiore (default) oppure eliminare anche tutte le sottocartelle e sessioni.</li>
        </ul>
      `,
    },
    {
      id: 'credentials',
      title: 'Gestore credenziali e autenticazione',
      html: `
        <p>CD Remote separa in modo pulito le credenziali di accesso dalle definizioni dei server. Tutti i segreti sono cifrati localmente con <strong>AES-256-GCM</strong> e nonce casuale univoco per record.</p>

        {{capture:credentials-manager|Gestore Credenziali riutilizzabili: gestisci utenti, password, chiavi SSH, SSH Agent di sistema e certificati client in un unico posto.}}

        <h3>Le 3 modalità di credenziale</h3>
        <ol>
          <li><strong>Credenziale riutilizzabile (consigliata):</strong> creala una volta dal pulsante chiave nella toolbar e collegala a più sessioni. Quando aggiorni password o chiave SSH nel gestore, <strong>tutte le sessioni collegate si aggiornano automaticamente</strong>.</li>
          <li><strong>Manuale (esclusiva della sessione):</strong> credenziale privata per la singola sessione. Con password puoi deselezionare <em>«Salva password cifrata nel vault»</em> per ricordare solo l’utente. Clicca <strong>«Salva come credenziale riutilizzabile»</strong> per promuoverla nel gestore con un clic.</li>
          <li><strong>Nessuna credenziale / Anonimo:</strong> chiede utente e password in una finestra temporanea alla connessione (mai salvati su disco), oppure consente <em>Connessione anonima</em> su server FTP pubblici.</li>
        </ol>

        <h3>I 4 metodi di autenticazione supportati</h3>
        <ul>
          <li><strong>Utente e password:</strong> autenticazione classica per FTP, FTPS, SFTP e SSH (su SSH/SFTP supporta sia <code>keyboard-interactive</code> sia <code>password</code>).</li>
          <li><strong>Chiave privata SSH (OpenSSH / PEM):</strong> incolla la chiave o clicca <em>Carica file chiave</em>, con supporto opzionale per la <em>passphrase</em>.</li>
          <li><strong>Agente SSH di sistema:</strong> delega la firma crittografica all’agente attivo del sistema operativo senza salvare chiavi private nel vault:
            <ul>
              <li><strong>Linux e macOS:</strong> utilizza automaticamente <code>SSH_AUTH_SOCK</code>.</li>
              <li><strong>Windows:</strong> si collega al Named Pipe nativo di <strong>OpenSSH Authentication Agent</strong> (<code>\\\\.\\pipe\\openssh-ssh-agent</code>) con fallback automatico su <strong>Pageant</strong>.</li>
            </ul>
          </li>
          <li><strong>Certificato client TLS (mTLS per FTPS):</strong> per server FTPS aziendali con autenticazione reciproca. Supporta certificato client PEM, chiave privata PEM e password FTP opzionale, tutto cifrato nel vault.</li>
        </ul>

        <div class="callout">
          <strong>Usi chiavi PuTTY <code>.ppk</code>?</strong>
          CD Remote utilizza il formato standard OpenSSH / PEM. Apri il file <code>.ppk</code> in <strong>PuTTYgen</strong> e scegli <em>Conversions → Export OpenSSH key</em> prima di caricarlo.
        </div>
      `,
    },
    {
      id: 'file-explorer',
      title: 'Esploratore di file (FTP, FTPS e SFTP)',
      html: `
        <p>Aprendo una sessione <strong>SFTP</strong>, <strong>FTP</strong> o <strong>FTPS</strong> ottieni un ambiente a doppio pannello ad alte prestazioni pensato per lavorare rapidamente sia con mouse che da tastiera.</p>

        {{capture:transfer-workspace|Spazio di trasferimento file: Esploratore Locale (sinistra) e Remoto (destra) con breadcrumbs, albero directory, Console (in basso a sinistra) e Coda trasferimenti (in basso a destra).}}

        <h3>Navigazione nei due pannelli</h3>
        <ul>
          <li><strong>Barra percorso (Breadcrumbs) e cronologia:</strong> clicca qualsiasi livello per saltarci subito, modifica il percorso a mano (es. <code>/var/www/html</code>), naviga Indietro/Avanti con <kbd>Alt</kbd>+<kbd>←</kbd> / <kbd>Alt</kbd>+<kbd>→</kbd> o copia il percorso con un clic.</li>
          <li><strong>Albero directory opzionale:</strong> ogni pannello (Locale e Remoto) ha un pulsante per mostrare o nascondere l’albero laterale delle cartelle.</li>
          <li><strong>Filtro rapido live (<kbd>Ctrl</kbd>+<kbd>F</kbd>):</strong> filtra all’istante file e cartelle visibili senza ricaricare la directory remota.</li>
          <li><strong>File nascosti per pannello:</strong> nascosti per default (rileva i file con punto <code>.</code> su Unix e l’attributo <code>HIDDEN</code> su Windows). Usa l’icona occhio per mostrarli o nasconderli.</li>
          <li><strong>Percorsi UNC su Windows:</strong> l’Esploratore Locale supporta percorsi di rete come <code>\\\\server\\condivisione</code>.</li>
          <li><strong>Salto rapido a SSH:</strong> in ogni scheda SFTP, il pulsante <strong>Apri terminale SSH</strong> apre subito una console SSH sullo stesso server nella cartella remota corrente.</li>
        </ul>

        <h3>Prestazioni e navigazione tastiera stile FileZilla</h3>
        <p>Le tabelle virtualizzate gestiscono fluidamente oltre <strong>10.000 file</strong> con controllo completo da tastiera:</p>
        <ul>
          <li><strong>Movimento e selezione:</strong> <kbd>↑</kbd>/<kbd>↓</kbd>, <kbd>Home</kbd>/<kbd>Fine</kbd>, <kbd>Shift</kbd>+<kbd>↑/↓</kbd> (selezione intervallo), <kbd>Ctrl</kbd>+<kbd>↑/↓</kbd> (sposta focus senza perdere selezione), <kbd>Ctrl</kbd>+<kbd>Spazio</kbd> (attiva/disattiva voce) e <kbd>Ctrl</kbd>+<kbd>A</kbd> (seleziona tutto).</li>
          <li><strong>Ricerca digitando (<em>type-ahead</em>):</strong> digita le prime lettere del nome per saltarci subito; ripeti la lettera per scorrere i risultati.</li>
          <li><strong>Azioni dirette:</strong> <kbd>Invio</kbd> apre cartelle o trasferisce i file selezionati; <kbd>Backspace</kbd> sale alla cartella padre; <kbd>F5</kbd> aggiorna; <kbd>F2</kbd> rinomina; <kbd>Canc</kbd> elimina; <kbd>F6</kbd> <strong>sposta</strong> file/cartelle tra Locale e Remoto (eliminando l’origine solo dopo conferma del trasferimento).</li>
        </ul>

        <h3>Drag &amp; Drop, menu contestuale e permessi POSIX (<code>chmod</code>)</h3>
        <ul>
          <li><strong>Drag &amp; Drop completo:</strong> trascina file o cartelle intere tra Locale e Remoto oppure direttamente <strong>da Esplora File, Finder o file manager Linux</strong> nel pannello remoto.</li>
          <li><strong>Eliminazione ricorsiva sicura:</strong> elimina cartelle remote non vuote <strong>senza seguire i collegamenti simbolici (symlink)</strong>.</li>
          <li><strong>Proprietà e permessi POSIX (<kbd>Alt</kbd>+<kbd>Invio</kbd>):</strong> funziona sia su file singoli sia su <strong>selezioni multiple</strong> con caselle Lettura/Scrittura/Esecuzione (Proprietario, Gruppo, Altri) o valore ottale (es. <code>755</code>, <code>644</code>).</li>
        </ul>

        {{capture:chmod-modal|Finestra Proprietà e permessi POSIX (Alt+Enter): modifica permessi singoli o multipli con caselle RWX o notazione ottale.}}
      `,
    },
    {
      id: 'remote-editor',
      title: 'Modifica file remoti (Modalità Doppia)',
      html: `
        <p>Non serve scaricare manualmente un file, modificarlo e ricaricarlo. CD Remote offre <strong>due modalità complementari di modifica remota</strong>:</p>

        <h3>1. Editor integrato (CodeMirror 6)</h3>
        <p>Fai <strong>doppio clic</strong> su un file remoto (o clic destro → <em>Modifica / Anteprima</em>) per aprirlo subito nell’app:</p>
        <ul>
          <li><strong>29 linguaggi con evidenziazione sintassi:</strong> rilevamento automatico + selettore manuale nell’intestazione (<em>Plain Text, Shell/Bash, INI/Conf/Env, Nginx, TOML, Dockerfile, PowerShell, JSON, YAML, XML, HTML, CSS, JavaScript, JSX, TypeScript, TSX, PHP, Python, Rust, Go, SQL, Markdown, C, C++, Java, C#, Ruby, Lua e Diff/Patch</em>).</li>
          <li><strong>Funzioni editor:</strong> numeri di riga, corrispondenza parentesi, ricerca interna, pulsante <strong>massimizza</strong> e avviso di modifiche non salvate.</li>
          <li><strong>Salvataggio diretto:</strong> premi <kbd>Ctrl</kbd>+<kbd>S</kbd> (o <kbd>Cmd</kbd>+<kbd>S</kbd> su macOS) per salvare direttamente sul server.</li>
          <li><strong>Protezioni integrate:</strong> limite di <strong>2 MiB</strong> e rifiuto automatico di file binari (byte NUL) o UTF-8 non validi.</li>
        </ul>

        {{capture:remote-editor|Editor remoto integrato CodeMirror 6 con evidenziazione per 29 linguaggi, selettore manuale e salvataggio diretto con Ctrl+S.}}

        <h3>2. Apri in editor esterno (caricamento automatico al salvataggio)</h3>
        <p>Preferisci usare <strong>VS Code, Notepad++, Sublime Text o Vim</strong>? Fai clic destro sul file remoto e scegli <strong>Apri in editor esterno</strong>:</p>
        <ol>
          <li>CD Remote scarica una copia temporanea in una cache riservata al tuo utente (<code>cd-remote-edit</code>, permessi <code>0700</code>/<code>0600</code> su Unix).</li>
          <li>Avvia il comando configurato in <em>Impostazioni → Generale → Editor esterno</em> (o l’editor sicuro di default del sistema: <code>notepad.exe</code> su Windows, <code>open -t</code> su macOS, <code>xdg-open</code> su Linux).</li>
          <li>Un watcher in background calcola l’hash <strong>SHA-256 in streaming</strong> ogni secondo (debounce 300 ms): <strong>a ogni salvataggio nel tuo editor esterno, CD Remote carica automaticamente il file aggiornato sul server</strong> e ripulisce la copia temporanea alla chiusura.</li>
        </ol>

        <div class="callout tip">
          <strong>Comando per dispositivo e limite configurabile</strong>
          <ul>
            <li>Il comando dell’editor esterno è salvato <strong>per dispositivo</strong> in <code>vault_config.json</code> (non viaggia nel vault portatile). Supporta virgolette e il segnaposto <code>{file}</code> (es. <code>code --wait "{file}"</code> o <code>wt vim {file}</code>).</li>
            <li>La dimensione massima è configurabile tra <strong>1 e 100 MiB</strong> in <em>Impostazioni → Generale</em> (default <strong>10 MiB</strong>, con conferma extra oltre i 10 MiB).</li>
          </ul>
        </div>
      `,
    },
    {
      id: 'queue-console',
      title: 'Coda trasferimenti, conflitti e console',
      html: `
        <p>Sotto gli esploratori trovi due pannelli attivabili/disattivabili per controllare tutto ciò che accade in background: la <strong>Console</strong> (<kbd>Ctrl</kbd>+<kbd>2</kbd>) e la <strong>Coda Trasferimenti</strong> (<kbd>Ctrl</kbd>+<kbd>3</kbd>).</p>

        <h3>Coda di trasferimento asincrona</h3>
        <ul>
          <li><strong>Cartelle ricorsive e stato live:</strong> gestisce file singoli o intere cartelle (fino a 64 livelli e 50.000 elementi, saltando i symlink), mostrando direzione, barra di avanzamento, velocità e tempo stimato (ETA). I più recenti compaiono in alto.</li>
          <li><strong>Pausa e ripresa a livello di byte:</strong> metti in pausa file grandi e riprendi dal punto esatto (SFTP seek o FTP <code>REST</code> con verifica dimensione e fallback automatico).</li>
          <li><strong>Stati chiari e badge Sposta:</strong> <code>In coda</code>, <code>In trasferimento</code>, <code>In pausa</code>, <code>Conflitto</code>, <code>Completato</code>, <code>Saltato</code>, <code>Fallito</code> e <code>Annullato</code>, più badge <strong>Move</strong> per gli spostamenti <kbd>F6</kbd>.</li>
          <li><strong>Filtri, controlli globali e tastiera:</strong> filtra per <em>Tutti</em>, <em>Attivi</em>, <em>Completati</em>, <em>Falliti</em> (con <em>Riprova</em>); Metti in pausa tutto, Riprendi tutto, Annulla tutto, Pulisci completati. Navigazione tastiera (<kbd>↑/↓</kbd>, <kbd>Shift</kbd>+<kbd>↑/↓</kbd>, <kbd>Home/Fine</kbd>, <kbd>Ctrl</kbd>+<kbd>A</kbd>, <kbd>Ctrl</kbd>+<kbd>Spazio</kbd>, <kbd>Canc</kbd>) e menu clic destro.</li>
          <li><strong>Concorrenza e banda:</strong> configura 1–20 trasferimenti simultanei (default: 3) e limiti globali di upload/download in KB/s in <em>Impostazioni → Generale</em>.</li>
        </ul>

        <h3>Risoluzione dei conflitti</h3>
        <p>Se un file esiste già nella destinazione, CD Remote confronta dimensione e data di origine e destinazione offrendo quattro scelte:</p>

        {{capture:conflict-modal|Finestra di risoluzione conflitti: confronta dimensione e data tra origine e destinazione e scegli tra Sovrascrivi, Sovrascrivi se più recente o dimensione diversa, Salta o Rinomina automaticamente.}}

        <ul>
          <li><strong>Sovrascrivi:</strong> sostituisce il file esistente.</li>
          <li><strong>Sovrascrivi se più recente o dimensione diversa:</strong> ideale per aggiornare deploy evitando di ricaricare file identici.</li>
          <li><strong>Salta:</strong> mantiene il file esistente e contrassegna l’elemento come <em>Saltato</em>.</li>
          <li><strong>Rinomina automaticamente:</strong> aggiunge un suffisso numerico (es. <code>report (1).pdf</code>).</li>
          <li>Seleziona <strong>«Applica questa azione ai conflitti rimanenti»</strong> per non confermare ogni volta.</li>
        </ul>

        <h3>Console / Registro di sessione (<kbd>Ctrl</kbd>+<kbd>2</kbd>)</h3>
        <ul>
          <li>Mostra con timestamp e colori ogni comando, risposta del server, evento informativo ed errore.</li>
          <li><strong>In FTP e FTPS:</strong> barra inferiore con cronologia (<kbd>↑</kbd>/<kbd>↓</kbd>) per inviare <strong>comandi FTP raw</strong> (es. <code>SYST</code>, <code>FEAT</code>, <code>STAT</code>, <code>SITE CHMOD 755 script.sh</code>). Comandi sensibili come <code>PASS</code>, <code>ACCT</code> e <code>ADAT</code> vengono oscurati automaticamente.</li>
          <li><strong>In SFTP:</strong> funge da log live dell’attività SFTP (i comandi FTP raw sono disattivati).</li>
        </ul>
      `,
    },
    {
      id: 'ssh-terminal',
      title: 'Terminale SSH, Terminale Locale e Pannello SFTP',
      html: `
        <p>CD Remote integra un emulatore di terminale completo basato su <code>@xterm/xterm</code> con 5.000 righe di cronologia, colori ANSI/256, link <code>http/https</code> cliccabili e integrazione diretta con SFTP.</p>

        {{capture:ssh-sftp-sidebar|Terminale SSH attivo affiancato dal Pannello SFTP intercambiabile nella barra laterale sinistra con "Follow terminal folder" sincronizzato alla directory corrente.}}

        <h3>Funzioni chiave del terminale SSH e Locale</h3>
        <ul>
          <li><strong>Copia/incolla intelligente e sicurezza multiriga:</strong> usa <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>C</kbd> / <kbd>V</kbd>, attiva <em>Copia alla selezione</em> o configura l’<strong>incolla con il mouse</strong> in <em>Impostazioni → Terminale SSH</em> (<strong>Tasto destro</strong> default, <strong>Tasto centrale</strong> o <strong>Disattivato</strong>). Incollare più righe mostra sempre una <strong>conferma con anteprima e conteggio righe</strong>.</li>
          <li><strong>Zoom per scheda e ricerca:</strong> regola il font al volo con <kbd>Ctrl</kbd>+Rotella (<code>8–36 px</code>) e ripristina con <kbd>Ctrl</kbd>+<kbd>0</kbd>. Premi <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>F</kbd> per cercare in tutta la cronologia con Maiuscole/minuscole (<code>Aa</code>), Regex (<code>.*</code>), <kbd>Invio</kbd> (successivo) e <kbd>Shift</kbd>+<kbd>Invio</kbd> (precedente).</li>
          <li><strong>Registrazione log puliti:</strong> il pulsante <strong>Log</strong> salva l’output della sessione in un file <code>.log</code>/<code>.txt</code> rimuovendo automaticamente i codici ANSI.</li>
          <li><strong>Keepalive e riconnessione non distruttiva (<kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>R</kbd>):</strong> imposta keepalive globale (default <code>30 s</code>) o per sessione. Se la connessione cade, un banner conserva la cronologia: premi <strong>Riconnetti</strong> (<kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>R</kbd> o <kbd>R</kbd>) per ristabilire sessione e risincronizzare il pannello SFTP (o <kbd>Invio</kbd> per chiudere).</li>
          <li><strong>Compatibilità firewall e appliance (es. F5):</strong> prova <code>keyboard-interactive</code> prima di <code>password</code>, mostra i banner legali <code>(yes/no)</code> in una finestra interattiva (ricordata per <code>host:porta</code> se invariata) e supporta algoritmi legacy di riserva.</li>
        </ul>

        <h3>Pannello SFTP integrato nella barra laterale</h3>
        <p>In ogni terminale SSH connesso clicca <strong>Pannello SFTP</strong> (o passa dalla scheda <em>Sessioni</em> a <em>SFTP</em>) per esplorare i file del server accanto alla shell:</p>
        <ul>
          <li><strong>Segui cartella del terminale (<em>Follow terminal folder</em>):</strong> ogni <code>cd /altro/percorso</code> aggiorna automaticamente l’esploratore SFTP laterale (disponibile anche sincronizzazione manuale).</li>
          <li><strong>Azioni dirette:</strong> trascina file dal PC per caricarli, scarica scegliendo la cartella locale, modifica con editor integrato o esterno, crea cartelle, rinomina, cambia permessi (<code>chmod</code>), elimina o clicca <strong>Apri SFTP</strong> per una scheda completa a doppio pannello.</li>
        </ul>

        <h3>Terminale Locale e Terminale Linux integrato (MSYS2 su Windows)</h3>
        <p>Creando un <strong>Terminale Locale</strong>, CD Remote rileva automaticamente le shell installate:</p>
        <ul>
          <li><strong>Windows:</strong> distribuzioni <strong>WSL</strong>, <strong>Terminale Linux integrato (MSYS2 Bash)</strong>, Git Bash, PowerShell 7 (<code>pwsh</code>), Windows PowerShell, Prompt dei comandi (<code>cmd.exe</code>) o percorso personalizzato.</li>
          <li><strong>Linux e macOS:</strong> <code>$SHELL</code> predefinita, Bash, Zsh, Fish, <code>/bin/sh</code> o percorso personalizzato.</li>
        </ul>
        <p>Su Windows, scegliendo <strong>Terminale Linux (MSYS2)</strong> puoi installarlo direttamente dal modal di sessione tramite download HTTPS verificato con <strong>SHA-256</strong> oppure importando un archivio offline (<code>.sfx.exe</code>, <code>.zip</code>, <code>.tar.xz</code>, <code>.tar.zst</code>, <code>.tar.gz</code>). Avrai <code>bash</code>, <code>curl</code>, <code>grep</code>, <code>awk</code>, <code>sed</code>, <code>tar</code> e alias pronti (<code>ll</code>, <code>la</code>, colori) senza configurare WSL, con possibilità di disinstallazione dallo stesso modal.</p>

        {{capture:msys2-local-terminal|Terminale Locale su Windows con rilevamento automatico delle shell e supporto integrato per l’ambiente Linux MSYS2 Bash.}}
      `,
    },
    {
      id: 'tabs-windows-split',
      title: 'Schede, finestre indipendenti e Vista Divisa',
      html: `
        <p>Mantieni aperte tutte le sessioni simultanee che ti servono — combinando SSH, terminali locali e SFTP/FTP — organizzandole in schede, viste divise o finestre separate su più monitor.</p>

        <h3>Gestione avanzata delle schede</h3>
        <ul>
          <li><strong>Cambiare e riordinare:</strong> usa <kbd>Ctrl</kbd>+<kbd>Tab</kbd> / <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Tab</kbd> (anche dentro il terminale) o trascina una scheda orizzontalmente.</li>
          <li><strong>Menu contestuale scheda (clic destro):</strong> <em>Rinomina scheda</em> (etichetta temporanea), <em>Duplica scheda</em> (<kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>D</kbd>), <em>Separa in nuova finestra</em>, <em>Chiudi scheda</em> e <em>Chiudi altre schede</em>.</li>
          <li><strong>Controllo duplicati e menu <code>+N</code>:</strong> in <em>Impostazioni → Generale → Sessioni e schede</em> scegli cosa fare all’apertura di una sessione già attiva (<em>Chiedi</em>, <em>Attiva esistente</em> o <em>Apri duplicato</em>), conferma per <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>D</kbd> e menu a discesa <code>+N</code>.</li>
        </ul>

        <h3>Vista Divisa (Split View)</h3>
        <p>A destra della barra schede scegli tra <strong>Vista singola</strong>, <strong>Dividi fianco a fianco</strong> (orizzontale) e <strong>Dividi sopra e sotto</strong> (verticale). Trascina il divisore centrale (20%–80%) per ridimensionare i pannelli; il pannello attivo riceve scorciatoie e Drag &amp; Drop dal sistema operativo.</p>

        {{capture:split-view|Vista Divisa (Split View): combina un esploratore SFTP e un terminale SSH (o due terminali) fianco a fianco con divisore ridimensionabile.}}

        <h3>Finestre indipendenti (Detach / Dock)</h3>
        <p>Ideale per lavorare con <strong>più monitor</strong>:</p>
        <ul>
          <li><strong>Come separare una scheda:</strong> clic destro sulla scheda → <em>Separa in nuova finestra</em>, oppure <strong>trascina la scheda verso il basso</strong> fuori dalla barra.</li>
          <li><strong>Stato vivo senza riconnessioni:</strong> mantiene attive le connessioni SSH/PTY/SFTP/FTP, la cronologia visibile del terminale, lo zoom font personalizzato, i percorsi aperti e il pannello SFTP associato.</li>
          <li><strong>Riagganciare:</strong> premi <strong>Aggancia alla finestra principale (Dock to main window)</strong> per riportare la scheda nella finestra principale senza interruzioni.</li>
          <li><strong>Blocco sincronizzato:</strong> bloccando il vault (Modalità A), tutte le finestre separate si bloccano istantaneamente.</li>
        </ul>

        {{capture:detached-window|Scheda separata in finestra indipendente con sessione attiva e pulsante "Dock to main window" per riagganciarla senza riconnettere.}}
      `,
    },
    {
      id: 'import-export',
      title: 'Importazione, esportazione e migrazione da altri client',
      html: `
        <p>Dall’icona <strong>Importa / Esporta</strong> (<code>⇄</code>) nella barra superiore puoi creare backup cifrati portatili, ripristinare il vault in modo guidato o migrare da altri client.</p>

        <h3>1. Esportare un backup cifrato di CD Remote (<code>.json</code>)</h3>
        <ol>
          <li>Apri la scheda <strong>Esporta</strong>.</li>
          <li>Scegli se includere <strong>nomi utente</strong> e se includere <strong>password, chiavi private SSH e certificati mTLS</strong>.</li>
          <li>Includendo i segreti, imposta una <strong>password di cifratura dedicata</strong> (indipendente dalla password principale locale, con indicatore di sicurezza). I segreti vengono cifrati con <strong>Argon2id + AES-256-GCM</strong> nel file <code>cd-remote-backup-YYYY-MM-DD.json</code>.</li>
        </ol>

        {{capture:backup-export|Scheda Esporta: crea backup JSON portatili scegliendo di cifrare le credenziali con una password dedicata.}}

        <h3>2. Ripristino guidato di un backup nativo (<code>.json</code>)</h3>
        <p>Nella scheda <strong>Importa</strong> seleziona il file <code>.json</code> (fino a 50 MiB) e inserisci la password se cifrato. CD Remote mostra un <strong>riepilogo post-decifratura</strong> (cartelle, credenziali, sessioni, badge cifratura) e consente di scegliere la <strong>Modalità di ripristino</strong>:</p>
        <ul>
          <li><strong>Unisci al vault attuale (Merge):</strong> integra gli elementi con rilevamento conflitti e azioni singole o in blocco (<em>Importa come nuovo</em>, <em>Sovrascrivi esistente</em> o <em>Salta</em>).</li>
          <li><strong>Sostituisci vault attuale (Replace):</strong> sostituisce atomicamente cartelle, credenziali e sessioni (con casella di conferma obbligatoria), <strong>preservando password principale, chiave di recupero, host conosciuti e impostazioni</strong>.</li>
        </ul>

        {{capture:backup-restore-summary|Ripristino guidato backup JSON: riepilogo decifrato, selettore Unisci vs. Sostituisci vault e gestione conflitti.}}

        <h3>3. Migrare da FileZilla, WinSCP, OpenSSH, PuTTY, MobaXterm e Devolutions RDM</h3>
        <p>Nella stessa scheda <strong>Importa</strong>, CD Remote rileva automaticamente i file esportati da <strong>6 client esterni</strong>:</p>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Client di origine</th><th>File / Formato</th><th>Come esportare</th><th>Cartella radice predefinita</th></tr>
            </thead>
            <tbody>
              <tr><td><strong>FileZilla</strong></td><td><code>sitemanager.xml</code></td><td><em>File → Esporta → Esporta voci Gestore siti</em></td><td><code>FileZilla_Import</code></td></tr>
              <tr><td><strong>WinSCP</strong></td><td><code>WinSCP.ini</code></td><td><em>Strumenti → Esporta/Backup configurazione</em></td><td><code>WinSCP_Import</code></td></tr>
              <tr><td><strong>OpenSSH</strong></td><td><code>~/.ssh/config</code></td><td>Seleziona direttamente il file (filtro <em>Tutti i file</em>)</td><td><code>OpenSSH_Import</code></td></tr>
              <tr><td><strong>PuTTY</strong></td><td><code>.reg</code></td><td>Esporta <code>HKCU\\Software\\SimonTatham\\PuTTY\\Sessions</code> da <code>regedit</code></td><td><code>PuTTY_Import</code></td></tr>
              <tr><td><strong>MobaXterm</strong></td><td><code>.mxtsessions</code></td><td>Clic destro nel pannello sessioni → <em>Export sessions to file</em></td><td><code>MobaXterm_Import</code></td></tr>
              <tr><td><strong>Devolutions RDM</strong></td><td><code>.rdm</code> XML non cifrato o <code>.json</code></td><td><em>File → Esporta → Esporta lista (.rdm)</em> non cifrato, oppure <em>Esporta come JSON</em></td><td><code>RDM_Import</code></td></tr>
            </tbody>
          </table>
        </div>

        {{capture:import-external-preview|Anteprima importazione esterna: cartella radice modificabile, avviso protocolli omessi e assegnazione credenziali singola o massiva.}}

        <ol>
          <li><strong>Cartella radice modificabile:</strong> personalizza il nome della cartella che conterrà tutta la gerarchia importata.</li>
          <li><strong>Protocolli omessi:</strong> i protocolli non gestiti (RDP, VNC, Telnet, Browser Web) vengono saltati in modo pulito ed elencati in un avviso espandibile.</li>
          <li><strong>Assegnazione flessibile credenziali:</strong> scegli per ogni sessione <em>Esclusiva</em> (precompila l’utente se presente), <em>Riutilizzabile</em> (esistente o creata al volo con <strong>+ Nuova credenziale riutilizzabile</strong>) o <em>Nessuna credenziale</em>, oppure usa <strong>Applica a tutte</strong> con un clic.</li>
          <li>Premi <strong>Applica importazione</strong> per salvare tutto in un’unica transazione sicura.</li>
        </ol>
      `,
    },
    {
      id: 'vaults-settings-security',
      title: 'Vault, sicurezza, impostazioni e Host Conosciuti',
      html: `
        <p>Clicca l’icona ingranaggio (<code>⚙</code>) nella toolbar per aprire le <strong>Impostazioni</strong>, divise in tre schede.</p>

        <h3>Scheda Generale e Aspetto</h3>
        <ul>
          <li><strong>Tema e lingua:</strong> scegli <em>Chiaro</em>, <em>Scuro</em> o <em>Sistema</em> e cambia tra le 5 lingue (ES, EN, IT, FR, DE) all’istante senza riavviare.</li>
          <li><strong>Trasferimenti:</strong> concorrenza massima (<code>1–20</code>, default <code>3</code>) e limiti globali di upload/download in KB/s (<code>0</code> = illimitato).</li>
          <li><strong>Editor esterno:</strong> percorso o comando personalizzato (con segnaposto <code>{file}</code>) e dimensione massima tra <code>1</code> e <code>100 MiB</code> (default <code>10 MiB</code>).</li>
          <li><strong>Sessioni e schede:</strong> comportamento per sessioni già aperte (<em>Chiedi</em> / <em>Attiva esistente</em> / <em>Apri duplicato</em>), conferma per <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>D</kbd> e menu <code>+N</code>.</li>
          <li><strong>Aggiornamenti:</strong> attiva/disattiva il controllo automatico all’avvio (controllo manuale disponibile in <em>Aiuto / Info</em>).</li>
        </ul>

        {{capture:light-mode|Interfaccia di CD Remote in Modalità Chiara: pannelli, alberi e tabelle si adattano in modo nitido agli ambienti luminosi.}}

        <h3>Scheda Terminale SSH</h3>
        <ul>
          <li><strong>Font e dimensione:</strong> supporta qualsiasi font monospaziato o <em>Nerd Font</em> (<code>10–28 px</code>, default <code>13 px</code>).</li>
          <li><strong>Interazione:</strong> <em>Copia alla selezione</em> e <strong>Incolla con mouse</strong> (<em>Tasto destro</em>, <em>Tasto centrale</em> o <em>Disattivato</em>).</li>
          <li><strong>SSH Keepalive:</strong> intervallo globale in secondi (<code>0–3600 s</code>, default <code>30 s</code>; <code>0</code> disattiva).</li>
          <li><strong>10 temi colore + Personalizzato:</strong> Scuro, Chiaro, Dracula, Monokai, Nord, Solarized Scuro/Chiaro, Gruvbox Dark, Tokyo Night, Retro Verde o colori personalizzati — <strong>indipendenti dal tema Chiaro/Scuro dell’app</strong> e con anteprima live.</li>
        </ul>

        {{capture:settings-terminal-themes|Impostazioni → Terminale SSH: personalizza font, incolla con mouse, keepalive e scegli tra 10 temi colore o colori personalizzati con anteprima live.}}

        <h3>Scheda Sicurezza del Vault, Multi-Vault e Host Conosciuti</h3>
        <ul>
          <li><strong>Gestione Multi-Vault (<code>.cdrv</code> / <code>.db</code>):</strong> SQLite in modalità <code>DELETE</code> (file singolo sicuro per cartelle sincronizzate o USB). Copia il percorso attivo, <strong>Apri vault…</strong>, <strong>Nuovo vault…</strong>, <strong>Sposta vault…</strong> (con eliminazione opzionale del vecchio file), torna al vault predefinito o scegli tra gli ultimi <strong>10 vault recenti</strong>. Se un vault esterno manca all’avvio, una finestra guidata aiuta a ritrovarlo o cambiare vault.</li>
          <li><strong>Modalità di sicurezza e password principale:</strong> migra tra <em>Modalità A</em> e <em>Modalità B</em> o cambia la password principale mantenendo cifrati tutti i segreti e valida la chiave di recupero.</li>
          <li><strong>Chiave di recupero:</strong> verifica lo stato, generala per vault più vecchi o <strong>rigenerala</strong> inserendo la password principale attuale (invalidando la precedente).</li>
        </ul>

        {{capture:settings-security-vault|Impostazioni → Sicurezza del Vault: gestione multi-vault, cambio modalità o password principale, chiave di recupero e gestione Host Conosciuti.}}

        <h4>Come recuperare il vault se dimentichi la password principale</h4>
        <p>Nella schermata di sblocco clicca <strong>«Password dimenticata? Recupera con chiave di recupero»</strong>, incolla la chiave a 160 bit o carica il file <code>.txt</code> del kit di emergenza e imposta una nuova password principale senza perdere alcun dato.</p>

        {{capture:unlock-recovery|Schermata di sblocco del vault con accesso diretto al ripristino tramite Chiave di recupero o file .txt di emergenza.}}

        <h4>Host Conosciuti (SSH / SFTP — TOFU)</h4>
        <p>Alla prima connessione SSH/SFTP, CD Remote mostra tipo di chiave e impronta <code>SHA-256</code>. Cliccando <strong>Fidati e connetti</strong> l’impronta viene salvata. Se la chiave cambia in futuro appare un <strong>avviso rosso di sicurezza</strong> contro attacchi <em>man-in-the-middle</em>. Puoi gestire o rimuovere le chiavi salvate in <em>Impostazioni → Sicurezza del Vault → Host conosciuti</em>.</p>

        {{capture:tofu-host-key|Verifica chiave host SSH/SFTP (TOFU): controlla l’impronta SHA-256 del server prima di fidarti e connetterti.}}
      `,
    },
    {
      id: 'shortcuts-faq',
      title: 'Scorciatoie da tastiera e risoluzione problemi',
      html: `
        <h3>Riferimento completo scorciatoie da tastiera</h3>
        <p>Su macOS, le scorciatoie globali come <kbd>Ctrl</kbd>+<kbd>K</kbd> e <kbd>Ctrl</kbd>+<kbd>S</kbd> funzionano anche con <kbd>Cmd</kbd> (<kbd>⌘</kbd>).</p>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Ambito</th><th>Scorciatoia</th><th>Azione</th></tr>
            </thead>
            <tbody>
              <tr><td><strong>Globale</strong></td><td><kbd>Ctrl</kbd>+<kbd>K</kbd> / <kbd>Cmd</kbd>+<kbd>K</kbd></td><td>Apri Command Palette (funziona anche nel terminale)</td></tr>
              <tr><td><strong>Globale</strong></td><td><kbd>Ctrl</kbd>+<kbd>B</kbd></td><td>Mostra/nascondi barra laterale (Sessioni / SFTP)</td></tr>
              <tr><td><strong>Globale</strong></td><td><kbd>Ctrl</kbd>+<kbd>1</kbd> / <kbd>2</kbd> / <kbd>3</kbd></td><td>Mostra/nascondi Esploratore Locale / Console / Coda</td></tr>
              <tr><td><strong>Globale</strong></td><td><kbd>Ctrl</kbd>+<kbd>Tab</kbd> / <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Tab</kbd></td><td>Scheda successiva / precedente (anche nel terminale)</td></tr>
              <tr><td><strong>Globale</strong></td><td><kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>D</kbd></td><td>Duplica scheda attiva (conferma opzionale in Impostazioni)</td></tr>
              <tr><td><strong>Esploratore</strong></td><td><kbd>Ctrl</kbd>+<kbd>F</kbd></td><td>Filtro rapido live nel pannello attivo</td></tr>
              <tr><td><strong>Esploratore</strong></td><td><kbd>Alt</kbd>+<kbd>←</kbd> / <kbd>Alt</kbd>+<kbd>→</kbd></td><td>Indietro / Avanti nella cronologia directory</td></tr>
              <tr><td><strong>Esploratore</strong></td><td><kbd>↑/↓</kbd>, <kbd>Home/Fine</kbd>, <kbd>Shift</kbd>+<kbd>↑/↓</kbd></td><td>Navigazione e selezione intervalli</td></tr>
              <tr><td><strong>Esploratore</strong></td><td><kbd>Ctrl</kbd>+<kbd>↑/↓</kbd> e <kbd>Ctrl</kbd>+<kbd>Spazio</kbd></td><td>Sposta focus senza perdere selezione e seleziona elemento (stile FileZilla)</td></tr>
              <tr><td><strong>Esploratore</strong></td><td><kbd>Ctrl</kbd>+<kbd>A</kbd> / <em>Digita lettere</em></td><td>Seleziona tutto / Ricerca incrementale digitando (<em>type-ahead</em>)</td></tr>
              <tr><td><strong>Esploratore</strong></td><td><kbd>Invio</kbd> / <kbd>Backspace</kbd></td><td>Apri cartella o trasferisci file / Cartella padre</td></tr>
              <tr><td><strong>Esploratore</strong></td><td><kbd>F6</kbd></td><td>Sposta file/cartelle selezionati tra Locale e Remoto</td></tr>
              <tr><td><strong>Esploratore</strong></td><td><kbd>Alt</kbd>+<kbd>Invio</kbd></td><td>Proprietà / permessi POSIX (<code>chmod</code>, singolo o multiplo)</td></tr>
              <tr><td><strong>Esploratore</strong></td><td><kbd>F2</kbd> / <kbd>Canc</kbd> / <kbd>F5</kbd></td><td>Rinomina / Elimina / Aggiorna directory attiva</td></tr>
              <tr><td><strong>Editor remoto</strong></td><td><kbd>Ctrl</kbd>+<kbd>S</kbd> / <kbd>Cmd</kbd>+<kbd>S</kbd></td><td>Salva e carica file direttamente sul server</td></tr>
              <tr><td><strong>Coda</strong></td><td><kbd>↑/↓</kbd>, <kbd>Shift</kbd>+<kbd>↑/↓</kbd>, <kbd>Ctrl</kbd>+<kbd>A</kbd>, <kbd>Canc</kbd></td><td>Naviga, seleziona e rimuovi voci dalla coda</td></tr>
              <tr><td><strong>Terminale</strong></td><td><kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>C</kbd> / <kbd>V</kbd></td><td>Copia / Incolla nel terminale SSH o Locale</td></tr>
              <tr><td><strong>Terminale</strong></td><td><kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>F</kbd></td><td>Cerca nel terminale (<kbd>Invio</kbd> succ., <kbd>Shift</kbd>+<kbd>Invio</kbd> prec.)</td></tr>
              <tr><td><strong>Terminale</strong></td><td><kbd>Ctrl</kbd>+Rotella / <kbd>Ctrl</kbd>+<kbd>0</kbd></td><td>Zoom font del terminale attivo (8–36 px) / ripristina dimensione</td></tr>
              <tr><td><strong>Terminale SSH</strong></td><td><kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>R</kbd> (o <kbd>R</kbd> / <kbd>Invio</kbd>)</td><td>Riconnetti scheda SSH disconnessa (<kbd>R</kbd> riconnetti / <kbd>Invio</kbd> chiudi)</td></tr>
            </tbody>
          </table>
        </div>

        <h3>Domande frequenti e risoluzione problemi (FAQ)</h3>
        <ul>
          <li><strong>Ho dimenticato la password principale:</strong> nella schermata di sblocco clicca <em>«Password dimenticata? Recupera con chiave di recupero»</em>, inserisci la chiave a 160 bit o carica il file <code>.txt</code> e scegli una nuova password. Senza chiave di recupero le credenziali cifrate non sono recuperabili per design crittografico locale.</li>
          <li><strong>«ATTENZIONE: La chiave host è cambiata!» su SSH/SFTP:</strong> se hai reinstallato il server o rigenerato le chiavi SSH, apri <em>Impostazioni → Sicurezza del Vault → Host conosciuti</em>, rimuovi la voce e riconnettiti. Altrimenti verifica con l’amministratore prima di fidarti.</li>
          <li><strong>Il server SSH mostra un avviso <code>(yes/no)</code>:</strong> alcuni firewall e appliance aziendali lo richiedono. CD Remote lo mostra in modo interattivo e ricorda l’accettazione per <code>host:porta</code> finché il testo resta invariato.</li>
          <li><strong>Il vault esterno non viene trovato all’avvio:</strong> se il file <code>.cdrv</code> si trova su un’unità scollegata o spostata, la finestra guidata ti permette di indicare il nuovo percorso, passare a un vault recente o usare quello predefinito.</li>
          <li><strong>Il file <code>.rdm</code> di Devolutions RDM viene rifiutato:</strong> i file <code>.rdm</code> cifrati non sono leggibili da terze parti. Riesporta da RDM senza cifratura o in formato <code>.json</code>.</li>
          <li><strong>Ho una chiave privata PuTTY (<code>.ppk</code>):</strong> aprila in PuTTYgen ed esportala in formato OpenSSH (<em>Conversions → Export OpenSSH key</em>).</li>
          <li><strong>Errore nello scaricare alcuni file su Windows:</strong> per sicurezza Windows blocca caratteri di controllo, spazi/punti finali, NTFS Alternate Data Streams (<code>:</code>) e nomi riservati (<code>CON</code>, <code>PRN</code>, <code>AUX</code>, <code>NUL</code>, <code>COM1–9</code>, <code>LPT1–9</code>). Rinomina il file sul server prima di scaricarlo.</li>
          <li><strong>Errore certificato TLS su FTPS:</strong> se il server interno usa un certificato autofirmato, modifica la sessione e abilita <em>Accetta certificati TLS autofirmati / non attendibili</em>.</li>
          <li><strong>FTP si connette ma non elenca le cartelle:</strong> assicurati che la <strong>Modalità Passiva (PASV)</strong> sia attiva nella sessione.</li>
        </ul>
      `,
    },
  ],
};
