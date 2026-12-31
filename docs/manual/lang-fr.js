window.CD_MANUAL_LANGS = window.CD_MANUAL_LANGS || {};
window.CD_MANUAL_LANGS.fr = {
  pageTitle: 'CD Remote — Manuel Utilisateur Complet (v1.9)',
  badge: 'Manuel v1.9',
  tocTitle: 'Table des matières',
  heroEyebrow: 'Guide utilisateur complet · v1.9.0',
  heroTitle: 'Manuel d’Utilisation de CD Remote',
  heroSubtitle:
    'Apprenez étape par étape à vous connecter à des serveurs distants, transférer et éditer des fichiers en toute sécurité, utiliser le terminal SSH/Local, gérer plusieurs coffres chiffrés et migrer vos sessions depuis FileZilla, WinSCP, OpenSSH, PuTTY, MobaXterm ou Devolutions RDM — conçu pour les débutants comme pour les utilisateurs avancés.',
  searchPlaceholder: 'Rechercher dans le manuel (ex. SFTP, multi-coffre, éditeur, Ctrl+K, chmod, MSYS2)...',
  searchResults: 'Affichage de {{count}} sections correspondant à votre recherche.',
  printTooltip: 'Imprimer ou enregistrer en PDF',
  themeTooltip: 'Basculer entre le thème clair et sombre',
  footerText: 'CD Remote v1.9.0 · Totalement gratuit (usage personnel et commercial) · Licence MIT',
  chapters: [
    {
      id: 'intro',
      title: 'Qu’est-ce que CD Remote et concepts de base',
      html: `
        <p><strong>CD Remote</strong> est une application de bureau <strong>totalement gratuite pour un usage personnel et commercial</strong> et open-source (licence MIT), disponible pour <strong>Windows, macOS et Linux</strong>. Elle permet de <strong>transférer et éditer des fichiers</strong> entre votre ordinateur et des serveurs distants, ainsi que d’<strong>administrer ces serveurs ou votre machine via un terminal</strong> dans une seule application légère bâtie avec Rust et Tauri v2.</p>

        <div class="callout tip">
          <strong>100 % local, zéro cloud, zéro télémétrie</strong>
          Vos dossiers, sessions, mots de passe et clés SSH ne quittent jamais votre ordinateur. Aucun compte en ligne n’est requis et aucune donnée analytique n’est collectée.
        </div>

        <h3>Quel trafic réseau sortant effectue CD Remote ?</h3>
        <p>En dehors des connexions aux serveurs que vous initiez (FTP, FTPS, SFTP ou SSH), CD Remote n’effectue que deux requêtes sortantes transparentes et maîtrisées :</p>
        <ul>
          <li><strong>Vérification des mises à jour :</strong> interroge <code>https://api.github.com/repos/formatocd/cd-remote/releases/latest</code> au démarrage (désactivable dans <em>Paramètres → Général → Mises à jour</em>).</li>
          <li><strong>Terminal Linux intégré sous Windows (MSYS2) :</strong> strictement à la demande si vous choisissez de l’installer depuis l’application, télécharge l’archive officielle MSYS2 depuis GitHub en vérifiant sa somme <code>SHA-256</code>.</li>
        </ul>

        <h3>Les protocoles pris en charge</h3>
        <p>Si vous débutez avec les serveurs distants, un <em>protocole</em> est simplement le « langage » technique utilisé par votre ordinateur et le serveur pour communiquer :</p>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Protocole</th><th>Port usuel</th><th>À quoi il sert</th><th>Sécurité</th></tr>
            </thead>
            <tbody>
              <tr><td><strong>SFTP</strong></td><td><code>22</code></td><td>Envoyer, télécharger, renommer et gérer des fichiers sur les serveurs Linux/Unix modernes.</td><td><strong>Élevée</strong> (tout est chiffré via SSH + vérification d’hôte). Recommandé.</td></tr>
              <tr><td><strong>FTP</strong></td><td><code>21</code></td><td>Transfert classique sur d’anciens serveurs ou réseaux locaux isolés.</td><td><strong>Faible</strong> (identifiants et fichiers circulent en clair).</td></tr>
              <tr><td><strong>FTPS Explicite</strong></td><td><code>21</code></td><td>FTP moderne qui active le chiffrement TLS 1.2/1.3 dès la connexion (<code>AUTH TLS</code>).</td><td><strong>Élevée</strong> (chiffrement TLS + certificat client mTLS optionnel).</td></tr>
              <tr><td><strong>FTPS Implicite</strong></td><td><code>990</code></td><td>Variante FTPS exigeant TLS dès le premier paquet.</td><td><strong>Élevée</strong> (chiffrement TLS).</td></tr>
              <tr><td><strong>SSH</strong></td><td><code>22</code></td><td>Ouvrir un shell interactif distant pour exécuter des commandes sur le serveur.</td><td><strong>Élevée</strong> (chiffrement SSH + empreinte d’hôte TOFU).</td></tr>
              <tr><td><strong>Terminal Local</strong></td><td>—</td><td>Ouvrir une console sur votre propre PC (MSYS2 Linux, WSL, PowerShell, CMD, Git Bash, Bash, Zsh, Fish).</td><td>Local (sans réseau).</td></tr>
            </tbody>
          </table>
        </div>

        <h3>Glossaire rapide pour débutants</h3>
        <ul>
          <li><strong>Hôte / Serveur :</strong> adresse de la machine distante — nom de domaine (ex. <code>serveur.exemple.com</code>) ou adresse IP (ex. <code>192.168.1.50</code>).</li>
          <li><strong>Port :</strong> numéro identifiant le service sur le serveur (<code>22</code> pour SSH/SFTP, <code>21</code> pour FTP/FTPS Explicite, <code>990</code> pour FTPS Implicite).</li>
          <li><strong>Mode Passif (PASV) :</strong> option FTP/FTPS activée par défaut. Permet de traverser routeurs et pare-feu sans ouvrir de ports entrants sur votre PC.</li>
          <li><strong>Clé privée SSH :</strong> alternative bien plus sûre qu’un mot de passe. Fichier texte (OpenSSH ou PEM) prouvant votre identité au serveur, protégeable par une <em>passphrase</em>.</li>
          <li><strong>Coffre chiffré :</strong> base SQLite locale (<code>cd-remote.db</code> ou <code>.cdrv</code>) où CD Remote stocke dossiers, sessions et secrets chiffrés en <strong>AES-256-GCM</strong>.</li>
          <li><strong>Empreinte d’hôte (TOFU) :</strong> identifiant cryptographique unique (<code>SHA-256</code>) présenté par chaque serveur SSH/SFTP pour confirmer son authenticité.</li>
        </ul>
      `,
    },
    {
      id: 'install',
      title: 'Installation et vérification d’intégrité',
      html: `
        <p>Téléchargez l’installateur adapté à votre système depuis la <a href="https://github.com/formatocd/cd-remote/releases" target="_blank" rel="noopener noreferrer">page officielle des versions GitHub</a> ou depuis <strong>formatocd.es/cd-remote</strong>.</p>

        <h3>Windows</h3>
        <ul>
          <li>Exécutez l’installateur NSIS (<code>CD-Remote-...-setup.exe</code>). Il propose un sélecteur en 5 langues (EN, ES, IT, FR, DE) repris automatiquement au premier lancement.</li>
          <li>Vous pouvez cocher l’installation optionnelle du <strong>Terminal Linux intégré (MSYS2 Bash)</strong> (également installable ou désinstallable plus tard dans l’application).</li>
          <li><strong>Avertissement Windows SmartScreen :</strong> projet open-source sans certificat commercial. Cliquez sur <em>Informations complémentaires → Exécuter quand même</em>.</li>
        </ul>

        <h3>macOS</h3>
        <ul>
          <li><strong>Recommandé (Homebrew Cask) :</strong> évite l’alerte Gatekeeper en une seule commande :
            <pre><code>brew tap formatocd/tap &amp;&amp; brew install --cask --no-quarantine cd-remote</code></pre>
          </li>
          <li><strong>Installateur manuel (<code>.dmg</code> universel Apple Silicon &amp; Intel) :</strong> glissez <strong>CD Remote</strong> dans <em>Applications</em>. Si Gatekeeper bloque l’app, exécutez dans le Terminal :
            <pre><code>xattr -cr "/Applications/CD Remote.app"</code></pre>
            ou autorisez-la dans <em>Réglages Système → Confidentialité et sécurité</em>.
          </li>
        </ul>

        <h3>Linux</h3>
        <ul>
          <li>Installez le paquet <code>.deb</code> (Debian/Ubuntu), <code>.rpm</code> (Fedora/openSUSE), <strong>Flatpak</strong>, ou lancez l’<code>.AppImage</code> portable après l’avoir rendu exécutable (<code>chmod +x CD-Remote-*.AppImage</code>).</li>
        </ul>

        <h3>Vérification cryptographique (<code>SHA256SUMS.txt</code>)</h3>
        <p>Depuis la <code>v1.9.0</code>, chaque version fournit un fichier <code>SHA256SUMS.txt</code> permettant de vérifier l’intégrité de votre téléchargement :</p>
        <pre><code># Linux / macOS
sha256sum -c SHA256SUMS.txt --ignore-missing

# Windows (PowerShell)
Get-FileHash .\\CD-Remote-1.9.0-x64-setup.exe -Algorithm SHA256</code></pre>
      `,
    },
    {
      id: 'first-launch',
      title: 'Premier lancement et assistant de configuration',
      html: `
        <p>Au premier démarrage, un assistant guidé vous accompagne pas à pas (<strong>4 étapes</strong> avec Mot de passe maître, ou <strong>3 étapes</strong> avec Chiffrement transparent) :</p>

        <ol>
          <li><strong>Étape 1 — Langue :</strong> choisissez la langue de l’interface (English, Español, Italiano, Français ou Deutsch). Si vous possédez déjà un coffre portable (<code>.cdrv</code> ou <code>.db</code>), cliquez directement sur <strong>Ouvrir un coffre existant</strong>.</li>
          <li><strong>Étape 2 — Emplacement du coffre, origine et mode de sécurité :</strong>
            <ul>
              <li><strong>Emplacement du coffre :</strong> affiche le chemin par défaut et permet de cliquer sur <em>Changer l’emplacement</em> pour enregistrer votre coffre portable (<code>.cdrv</code>) où vous le souhaitez (dossier synchronisé, clé USB…).</li>
              <li><strong>Origine :</strong> créez un <strong>Nouveau coffre</strong> ou initialisez-le <strong>Depuis une sauvegarde JSON</strong> précédemment exportée.</li>
              <li><strong>Mode A — Mot de passe maître (recommandé) :</strong> architecture <strong>DEK/KEK</strong> : dérivation en mémoire par <strong>Argon2id</strong> et chiffrement <strong>AES-256-GCM</strong>. Demande le mot de passe au démarrage et prend en charge la clé de récupération.</li>
              <li><strong>Mode B — Chiffrement transparent :</strong> génère une clé aléatoire de 256 bits stockée localement dans votre dossier applicatif utilisateur. Démarrage sans invite (ignore l’étape 3).</li>
            </ul>
          </li>
          <li><strong>Étape 3 — Mot de passe maître (Mode A uniquement) :</strong> définissez et confirmez votre mot de passe grâce à l’<strong>indicateur de robustesse</strong> (4 caractères minimum ; une phrase longue est recommandée). Lors d’une restauration JSON chiffrée, vous pouvez réutiliser son mot de passe.</li>
          <li><strong>Étape 4 — Apparence et Terminal :</strong> choisissez le thème (<em>Clair</em>, <em>Sombre</em> ou <em>Système</em>), l’option <em>Copier à la sélection</em>, l’un des 10 thèmes de couleurs du terminal, la police et sa taille avec <strong>aperçu en direct</strong>.</li>
        </ol>

        {{capture:setup-wizard-vault|Étape 2 de l’assistant initial : choix de l’emplacement du coffre portable (.cdrv), origine (nouveau ou sauvegarde JSON) et mode de sécurité (Mode A vs Mode B).}}

        <h3>Clé de récupération 160 bits et Kit d’urgence</h3>
        <p>À la fin de l’assistant en <strong>Mode A</strong>, CD Remote génère automatiquement une <strong>Clé de récupération de 160 bits</strong> (8 groupes de 4 caractères sans ambiguïté, format <code>XXXX-XXXX-…</code>) enveloppant votre clé de données dans un emplacement indépendant. Elle est affichée <strong>une seule fois</strong> avec les boutons <strong>Copier la clé</strong> et <strong>Enregistrer le kit d’urgence (<code>.txt</code>)</strong>, ainsi qu’une case de confirmation obligatoire.</p>

        {{capture:setup-wizard-recovery|Fenêtre de la Clé de récupération nouvellement générée : copiez-la ou sauvegardez le kit d’urgence (.txt) hors ligne avant de continuer.}}

        <div class="callout warn">
          <strong>Conservez votre clé de récupération hors ligne</strong>
          CD Remote n’a aucun compte cloud ni lien de réinitialisation par e-mail. En cas d’oubli du mot de passe maître, votre <strong>Clé de récupération</strong> (ou le fichier <code>.txt</code>) est l’unique moyen d’en définir un nouveau sans perdre vos identifiants.
        </div>

        <div class="callout tip">
          <strong>Puis-je changer entre le Mode A et le Mode B plus tard ?</strong>
          Oui. Depuis <em>Paramètres → Sécurité du coffre</em>, vous pouvez basculer à tout moment entre Mode A et Mode B, modifier votre mot de passe maître ou régénérer votre clé de récupération sans perte de données.
        </div>
      `,
    },
    {
      id: 'interface',
      title: 'Tour de l’interface et navigation rapide',
      html: `
        <p>Une fois le coffre déverrouillé, l’espace de travail principal se compose de quatre zones claires :</p>

        {{capture:workspace-quick-connect|Espace de travail principal de CD Remote : barre d’outils supérieure, barre Connexion Rapide déployée, panneau latéral des sessions et Page d’accueil avec recherche et sessions récentes.}}

        <ol>
          <li><strong>Barre d’outils supérieure :</strong>
            <ul>
              <li><strong>Panneau latéral (<kbd>Ctrl</kbd>+<kbd>B</kbd>) :</strong> affiche ou masque l’arborescence des sessions (ou le panneau SFTP dans un terminal SSH).</li>
              <li><strong>Connexion rapide et Command Palette (<kbd>Ctrl</kbd>+<kbd>K</kbd> / <kbd>Cmd</kbd>+<kbd>K</kbd>) :</strong> déploie la barre de connexion immédiate ou ouvre la palette globale de commandes.</li>
              <li><strong>Boutons de panneaux (onglets de transfert) :</strong> affichent ou masquent l’<em>Explorateur Local</em> (<kbd>Ctrl</kbd>+<kbd>1</kbd>), la <em>Console</em> (<kbd>Ctrl</kbd>+<kbd>2</kbd>) et la <em>File de transferts</em> (<kbd>Ctrl</kbd>+<kbd>3</kbd>).</li>
              <li><strong>Actions à droite :</strong> <em>Gestionnaire d’identifiants</em>, <em>Importer / Exporter</em>, <em>Paramètres</em>, <em>Verrouiller le coffre</em> (Mode A) et <em>Aide / À propos</em> (avec indicateur de mise à jour disponible).</li>
            </ul>
          </li>
          <li><strong>Barre de Connexion Rapide (Quick Connect) :</strong> idéale pour un accès ponctuel sans enregistrer la session. Choisissez le protocole (<code>SFTP</code>, <code>FTP</code>, <code>FTPS Explicite</code>, <code>FTPS Implicite</code> ou <code>SSH</code>), saisissez hôte, utilisateur, mot de passe et port, puis cliquez sur <strong>Connecter</strong>.
            <ul>
              <li><strong>Historique récent :</strong> mémorise les 15 dernières connexions rapides (<strong>ne stocke jamais les mots de passe</strong>). Un clic remplit la barre instantanément.</li>
              <li><strong>Enregistrer dans l’arbre :</strong> transforme en un clic les champs saisis en session permanente.</li>
            </ul>
          </li>
          <li><strong>Barre latérale gauche (redimensionnable 220–520 px) :</strong> faites glisser son bord droit ; la largeur est mémorisée.</li>
          <li><strong>Page d’accueil interactive (quand aucun onglet n’est ouvert) :</strong> propose une <strong>recherche instantanée</strong> par nom ou hôte et des cartes d’accès rapide aux <strong>sessions récentes</strong>.</li>
        </ol>

        <h3>Command Palette (<kbd>Ctrl</kbd>+<kbd>K</kbd> / <kbd>Cmd</kbd>+<kbd>K</kbd>)</h3>
        <p>La <strong>Command Palette</strong> fonctionne partout —<strong>même en cours de saisie dans un terminal SSH ou Local</strong>— pour tout piloter au clavier :</p>
        <ul>
          <li>Basculer immédiatement vers n’importe quel <strong>onglet ouvert</strong>.</li>
          <li>Rechercher et ouvrir toute <strong>session enregistrée</strong> par nom, hôte ou dossier.</li>
          <li>Exécuter des <strong>actions rapides</strong> (Connexion rapide, Nouveau SSH, Nouveau transfert, Panneau latéral, Identifiants, Importer/Exporter, Paramètres, Verrouiller le coffre).</li>
        </ul>

        {{capture:command-palette|Command Palette (Ctrl+K) : recherchez et basculez instantanément entre onglets ouverts, sessions enregistrées et actions rapides au clavier.}}
      `,
    },
    {
      id: 'sessions',
      title: 'Organisation des sessions et dossiers',
      html: `
        <p>La barre latérale gauche gère avec fluidité quelques serveurs comme <strong>des centaines de sessions</strong> grâce au rendu virtualisé.</p>

        <h3>Créer des dossiers et des sessions</h3>
        <ul>
          <li><strong>Nouveau dossier :</strong> cliquez sur l’icône dossier ou faites un clic droit sur un dossier existant pour créer des sous-dossiers imbriqués.</li>
          <li><strong>Nouvelle session de transfert (SFTP / FTP / FTPS) :</strong> configurez protocole, hôte, port, authentification, dossiers distant et local initiaux, <strong>Mode Passif (PASV)</strong> et l’acceptation optionnelle de certificats TLS auto-signés (tout en préservant la vérification cryptographique TLS 1.2/1.3).</li>
          <li><strong>Nouveau terminal SSH / Local :</strong> créez des sessions <strong>SSH distantes</strong> (dossier initial optionnel et <em>keepalive</em> propre ou global) ou des <strong>Terminaux Locaux</strong> (MSYS2 Linux, WSL, Git Bash, PowerShell, CMD, Bash, Zsh, Fish ou exécutable personnalisé).</li>
          <li><strong>Couleurs d’icône personnalisées :</strong> <strong>10 couleurs</strong> disponibles sur les dossiers et sessions pour distinguer visuellement vos environnements (Production, Préprod, Dev…).</li>
        </ul>

        {{capture:session-modal|Fenêtre de création/édition de session : protocole, hôte, répertoires initiaux, couleur d’icône et mode d’authentification.}}

        <h3>Recherche avancée et indicateurs en direct</h3>
        <ul>
          <li><strong>Recherche dans l’arborescence :</strong> filtre en temps réel par <strong>nom, hôte, utilisateur, protocole et chemin de dossier</strong> en dépliant automatiquement les branches correspondantes.</li>
          <li><strong>Indicateurs de sessions actives :</strong> point d’état en direct sur les sessions ouvertes, badge <code>×N</code> si plusieurs onglets sont ouverts, et indicateur sur les dossiers repliés contenant des sessions actives.</li>
        </ul>

        <h3>Déplacer, cloner et actions groupées</h3>
        <ul>
          <li><strong>Glisser-déposer (Drag &amp; Drop) :</strong> déplacez sessions ou dossiers (seuls ou en sélection multiple) pour les réordonner, les imbriquer ou les ramener à la racine.</li>
          <li><strong>Sélection multiple :</strong> maintenez <kbd>Ctrl</kbd> pour des éléments isolés ou <kbd>Shift</kbd> pour une plage.</li>
          <li><strong>Menu contextuel (clic droit) :</strong> <em>Connecter</em>, <em>Dupliquer l’onglet</em> (si ouvert), <em>Modifier</em>, <em>Cloner la connexion</em> (ou <em>Cloner les sessions sélectionnées</em>), <em>Déplacer vers le dossier…</em>, <em>Couleur d’icône</em> et <em>Supprimer</em>.</li>
          <li><strong>Suppression sécurisée des dossiers :</strong> remontez le contenu au niveau supérieur (par défaut) ou supprimez aussi sous-dossiers et sessions.</li>
        </ul>
      `,
    },
    {
      id: 'credentials',
      title: 'Gestionnaire d’identifiants et authentification',
      html: `
        <p>CD Remote sépare proprement les identifiants de la définition des serveurs. Tous les secrets sont chiffrés localement en <strong>AES-256-GCM</strong> avec un nonce aléatoire unique par enregistrement.</p>

        {{capture:credentials-manager|Gestionnaire d’identifiants réutilisables : administrez utilisateurs, mots de passe, clés SSH, Agent SSH système et certificats client au même endroit.}}

        <h3>Les 3 modes d’identifiant par session</h3>
        <ol>
          <li><strong>Identifiant réutilisable (recommandé) :</strong> créez-le une fois depuis l’icône clé et associez-le à plusieurs serveurs. Lors d’une rotation de mot de passe ou de clé SSH, <strong>toutes les sessions liées sont mises à jour automatiquement</strong>.</li>
          <li><strong>Manuel (exclusif à la session) :</strong> identifiant privé dédié à une seule session. En mot de passe, vous pouvez décocher <em>« Enregistrer le mot de passe chiffré dans le coffre »</em> pour ne mémoriser que l’utilisateur. Cliquez sur <strong>« Enregistrer comme identifiant réutilisable »</strong> pour le promouvoir en un clic.</li>
          <li><strong>Sans identifiant / Anonyme :</strong> demande l’utilisateur et le mot de passe dans une boîte temporaire à la connexion (jamais enregistrés sur disque), ou autorise une <em>Connexion anonyme</em> en FTP public.</li>
        </ol>

        <h3>Les 4 méthodes d’authentification prises en charge</h3>
        <ul>
          <li><strong>Utilisateur et mot de passe :</strong> authentification standard FTP, FTPS, SFTP et SSH (en SSH/SFTP, gère <code>keyboard-interactive</code> et <code>password</code>).</li>
          <li><strong>Clé privée SSH (OpenSSH / PEM) :</strong> collez la clé ou cliquez sur <em>Charger un fichier de clé</em>, avec prise en charge de la <em>passphrase</em>.</li>
          <li><strong>Agent SSH du système :</strong> délègue la signature cryptographique à l’agent actif du système sans stocker de clé privée dans le coffre :
            <ul>
              <li><strong>Linux et macOS :</strong> utilise automatiquement <code>SSH_AUTH_SOCK</code>.</li>
              <li><strong>Windows :</strong> utilise le Named Pipe natif d’<strong>OpenSSH Authentication Agent</strong> (<code>\\\\.\\pipe\\openssh-ssh-agent</code>) avec repli automatique sur <strong>Pageant</strong>.</li>
            </ul>
          </li>
          <li><strong>Certificat client TLS (mTLS pour FTPS) :</strong> pour les serveurs FTPS exigeant une authentification mutuelle. Prend en charge certificat client PEM, clé privée PEM et mot de passe FTP optionnel, le tout chiffré dans le coffre.</li>
        </ul>

        <div class="callout">
          <strong>Vous utilisez des clés PuTTY <code>.ppk</code> ?</strong>
          CD Remote utilise le format standard OpenSSH / PEM. Ouvrez la clé <code>.ppk</code> dans <strong>PuTTYgen</strong> puis choisissez <em>Conversions → Export OpenSSH key</em> avant de la charger.
        </div>
      `,
    },
    {
      id: 'file-explorer',
      title: 'Explorateur de fichiers (FTP, FTPS et SFTP)',
      html: `
        <p>Toute session <strong>SFTP</strong>, <strong>FTP</strong> ou <strong>FTPS</strong> ouvre un espace à double panneau haute performance conçu pour travailler aussi vite au clavier qu’à la souris.</p>

        {{capture:transfer-workspace|Espace de transfert : Explorateur Local (gauche) et Distant (droite) avec fil d’Ariane, arborescence, Console (bas gauche) et File de transferts (bas droite).}}

        <h3>Navigation dans les deux panneaux</h3>
        <ul>
          <li><strong>Fil d’Ariane (Breadcrumbs) et historique :</strong> cliquez sur un segment pour y accéder, éditez le chemin directement (ex. <code>/var/www/html</code>), naviguez Précédent/Suivant avec <kbd>Alt</kbd>+<kbd>←</kbd> / <kbd>Alt</kbd>+<kbd>→</kbd> ou copiez le chemin en un clic.</li>
          <li><strong>Arborescence de dossiers optionnelle :</strong> chaque panneau (Local et Distant) dispose d’un bouton pour afficher ou masquer un arbre latéral.</li>
          <li><strong>Filtre rapide en direct (<kbd>Ctrl</kbd>+<kbd>F</kbd>) :</strong> filtre instantanément la vue sans réinterroger le serveur.</li>
          <li><strong>Fichiers cachés par panneau :</strong> masqués par défaut (gère les fichiers commençant par <code>.</code> sous Unix et l’attribut <code>HIDDEN</code> sous Windows). Cliquez sur l’icône œil pour les afficher.</li>
          <li><strong>Chemins réseau UNC sous Windows :</strong> l’Explorateur Local gère les partages tels que <code>\\\\serveur\\partage</code>.</li>
          <li><strong>Saut rapide vers SSH :</strong> dans tout onglet SFTP, le bouton <strong>Ouvrir le terminal SSH</strong> lance instantanément une console SSH sur le même serveur dans le dossier distant courant.</li>
        </ul>

        <h3>Performances et navigation clavier style FileZilla</h3>
        <p>Les tableaux virtualisés affichent sans ralentissement <strong>plus de 10 000 fichiers</strong> avec contrôle clavier complet :</p>
        <ul>
          <li><strong>Déplacement et sélection :</strong> <kbd>↑</kbd>/<kbd>↓</kbd>, <kbd>Début</kbd>/<kbd>Fin</kbd>, <kbd>Shift</kbd>+<kbd>↑/↓</kbd> (plage), <kbd>Ctrl</kbd>+<kbd>↑/↓</kbd> (déplacer le focus sans perdre la sélection), <kbd>Ctrl</kbd>+<kbd>Espace</kbd> (basculer l’élément) et <kbd>Ctrl</kbd>+<kbd>A</kbd> (tout sélectionner).</li>
          <li><strong>Recherche à la frappe (<em>type-ahead</em>) :</strong> tapez les premières lettres d’un nom pour y sauter directement ; répétez la lettre pour parcourir les correspondances.</li>
          <li><strong>Actions directes :</strong> <kbd>Entrée</kbd> ouvre un dossier ou transfère les fichiers sélectionnés ; <kbd>Retour arrière</kbd> remonte d’un niveau ; <kbd>F5</kbd> actualise ; <kbd>F2</kbd> renomme ; <kbd>Suppr</kbd> supprime ; <kbd>F6</kbd> <strong>déplace</strong> fichiers/dossiers entre Local et Distant (la source n’est supprimée qu’après réussite confirmée).</li>
        </ul>

        <h3>Glisser-déposer, menu contextuel et permissions POSIX (<code>chmod</code>)</h3>
        <ul>
          <li><strong>Drag &amp; Drop intégral :</strong> glissez fichiers ou dossiers complets entre Local et Distant, ou directement <strong>depuis l’Explorateur Windows, le Finder ou votre gestionnaire de fichiers Linux</strong> vers le panneau distant.</li>
          <li><strong>Suppression récursive sûre :</strong> supprime les dossiers distants non vides <strong>sans jamais suivre les liens symboliques (symlinks)</strong>.</li>
          <li><strong>Propriétés et permissions POSIX (<kbd>Alt</kbd>+<kbd>Entrée</kbd>) :</strong> fonctionne sur un fichier ou une <strong>sélection multiple</strong> via cases Lecture/Écriture/Exécution (Propriétaire, Groupe, Autres) ou notation octale (ex. <code>755</code>, <code>644</code>).</li>
        </ul>

        {{capture:chmod-modal|Fenêtre Propriétés et permissions POSIX (Alt+Enter) : modifiez les droits d’un ou plusieurs fichiers par cases RWX ou mode octal.}}
      `,
    },
    {
      id: 'remote-editor',
      title: 'Édition de fichiers distants (Mode Double)',
      html: `
        <p>Inutile de télécharger manuellement un fichier, de l’éditer puis de le renvoyer. CD Remote offre <strong>deux modes complémentaires d’édition distante</strong> :</p>

        <h3>1. Éditeur intégré (CodeMirror 6)</h3>
        <p><strong>Double-cliquez</strong> sur un fichier distant (ou clic droit → <em>Éditer / Prévisualiser</em>) pour l’ouvrir immédiatement dans l’application :</p>
        <ul>
          <li><strong>29 langages avec coloration syntaxique :</strong> détection automatique + sélecteur manuel dans l’en-tête (<em>Plain Text, Shell/Bash, INI/Conf/Env, Nginx, TOML, Dockerfile, PowerShell, JSON, YAML, XML, HTML, CSS, JavaScript, JSX, TypeScript, TSX, PHP, Python, Rust, Go, SQL, Markdown, C, C++, Java, C#, Ruby, Lua et Diff/Patch</em>).</li>
          <li><strong>Confort d’édition :</strong> numéros de ligne, correspondance des parenthèses, recherche intégrée, bouton <strong>agrandir</strong> et alerte en cas de modifications non enregistrées.</li>
          <li><strong>Enregistrement direct :</strong> appuyez sur <kbd>Ctrl</kbd>+<kbd>S</kbd> (ou <kbd>Cmd</kbd>+<kbd>S</kbd> sur macOS) pour renvoyer directement le fichier sur le serveur.</li>
          <li><strong>Gardes de sécurité :</strong> limite de <strong>2 Mio</strong> et rejet automatique des fichiers binaires (octets NUL) ou UTF-8 invalides.</li>
        </ul>

        {{capture:remote-editor|Éditeur distant intégré CodeMirror 6 avec coloration syntaxique pour 29 langages, sélecteur manuel et sauvegarde directe avec Ctrl+S.}}

        <h3>2. Ouvrir dans un éditeur externe (envoi auto à la sauvegarde)</h3>
        <p>Vous préférez <strong>VS Code, Notepad++, Sublime Text ou Vim</strong> ? Faites clic droit sur le fichier distant et choisissez <strong>Ouvrir dans l’éditeur externe</strong> :</p>
        <ol>
          <li>CD Remote télécharge une copie temporaire dans un dossier cache isolé réservé à votre utilisateur (<code>cd-remote-edit</code>, droits <code>0700</code>/<code>0600</code> sous Unix).</li>
          <li>Lance la commande configurée dans <em>Paramètres → Général → Éditeur externe</em> (ou l’éditeur sûr par défaut du système : <code>notepad.exe</code> sous Windows, <code>open -t</code> sous macOS, <code>xdg-open</code> sous Linux).</li>
          <li>Un observateur en arrière-plan calcule un hash <strong>SHA-256 en streaming</strong> chaque seconde (debounce 300 ms) : <strong>à chaque enregistrement dans votre éditeur externe, CD Remote renvoie automatiquement le fichier sur le serveur</strong> et nettoie la copie temporaire à la fermeture.</li>
        </ol>

        <div class="callout tip">
          <strong>Commande par appareil et limite configurable</strong>
          <ul>
            <li>La commande d’éditeur externe est stockée <strong>par appareil</strong> dans <code>vault_config.json</code> (elle ne voyage pas dans le coffre portable). Prend en charge les guillemets et le jeton <code>{file}</code> (ex. <code>code --wait "{file}"</code> ou <code>wt vim {file}</code>).</li>
            <li>La taille maximale est réglable entre <strong>1 et 100 Mio</strong> dans <em>Paramètres → Général</em> (par défaut <strong>10 Mio</strong>, avec confirmation supplémentaire au-delà de 10 Mio).</li>
          </ul>
        </div>
      `,
    },
    {
      id: 'queue-console',
      title: 'File de transferts, conflits et console',
      html: `
        <p>Sous les explorateurs figurent deux panneaux repliables pour garder un contrôle total en arrière-plan : la <strong>Console</strong> (<kbd>Ctrl</kbd>+<kbd>2</kbd>) et la <strong>File de transferts</strong> (<kbd>Ctrl</kbd>+<kbd>3</kbd>).</p>

        <h3>File de transferts asynchrone</h3>
        <ul>
          <li><strong>Dossiers récursifs et suivi en direct :</strong> gère fichiers isolés ou arborescences complètes (jusqu’à 64 niveaux et 50 000 éléments, en ignorant les symlinks) avec direction, progression, débit et temps restant estimé (ETA). Les plus récents apparaissent en haut.</li>
          <li><strong>Pause et reprise au niveau de l’octet :</strong> mettez en pause un gros fichier et reprenez exactement là où il s’est arrêté (SFTP seek ou FTP <code>REST</code> avec validation de taille et repli automatique).</li>
          <li><strong>États clairs et badge Déplacer :</strong> <code>En attente</code>, <code>En cours</code>, <code>En pause</code>, <code>Conflit</code>, <code>Terminé</code>, <code>Ignoré</code>, <code>Échoué</code> et <code>Annulé</code>, plus un badge <strong>Move</strong> pour les déplacements <kbd>F6</kbd>.</li>
          <li><strong>Filtres, actions globales et clavier :</strong> filtrez par <em>Tous</em>, <em>Actifs</em>, <em>Terminés</em>, <em>Échoués</em> (avec <em>Réessayer</em>) ; Tout mettre en pause, Tout reprendre, Tout annuler, Effacer terminés. Navigation clavier (<kbd>↑/↓</kbd>, <kbd>Shift</kbd>+<kbd>↑/↓</kbd>, <kbd>Début/Fin</kbd>, <kbd>Ctrl</kbd>+<kbd>A</kbd>, <kbd>Ctrl</kbd>+<kbd>Espace</kbd>, <kbd>Suppr</kbd>) et menu clic droit.</li>
          <li><strong>Concurrence et bande passante :</strong> réglez 1–20 transferts simultanés (défaut : 3) et les plafonds globaux d’envoi/téléchargement en Ko/s dans <em>Paramètres → Général</em>.</li>
        </ul>

        <h3>Résolution des conflits</h3>
        <p>Si le fichier de destination existe déjà, CD Remote compare taille et date de modification de la source et de la destination avec quatre options :</p>

        {{capture:conflict-modal|Fenêtre de résolution de conflits : comparez taille et date entre source et destination puis choisissez Écraser, Écraser si plus récent ou taille différente, Ignorer ou Renommer automatiquement.}}

        <ul>
          <li><strong>Écraser :</strong> remplace le fichier existant.</li>
          <li><strong>Écraser si plus récent ou taille différente :</strong> idéal pour synchroniser un déploiement sans renvoyer des fichiers identiques.</li>
          <li><strong>Ignorer :</strong> conserve le fichier existant et marque la tâche comme <em>Ignorée</em>.</li>
          <li><strong>Renommer automatiquement :</strong> ajoute un suffixe numérique (ex. <code>rapport (1).pdf</code>).</li>
          <li>Cochez <strong>« Appliquer cette action aux conflits restants »</strong> pour traiter toute la file sans nouvelle confirmation.</li>
        </ul>

        <h3>Console / Journal de session (<kbd>Ctrl</kbd>+<kbd>2</kbd>)</h3>
        <ul>
          <li>Journal horodaté et coloré de chaque commande, réponse du serveur, événement et erreur.</li>
          <li><strong>En FTP et FTPS :</strong> champ inférieur avec historique (<kbd>↑</kbd>/<kbd>↓</kbd>) pour envoyer des <strong>commandes FTP brutes</strong> (ex. <code>SYST</code>, <code>FEAT</code>, <code>STAT</code>, <code>SITE CHMOD 755 script.sh</code>). Les commandes sensibles (<code>PASS</code>, <code>ACCT</code>, <code>ADAT</code>) sont masquées automatiquement.</li>
          <li><strong>En SFTP :</strong> journal d’activité SFTP en temps réel (les commandes FTP brutes sont désactivées).</li>
        </ul>
      `,
    },
    {
      id: 'ssh-terminal',
      title: 'Terminal SSH, Terminal Local et Panneau SFTP',
      html: `
        <p>CD Remote embarque un émulateur de terminal complet basé sur <code>@xterm/xterm</code> avec 5 000 lignes d’historique, couleurs ANSI/256, liens <code>http/https</code> cliquables et intégration directe avec SFTP.</p>

        {{capture:ssh-sftp-sidebar|Terminal SSH actif accompagné du Panneau SFTP latéral à gauche avec l’option "Follow terminal folder" synchronisée automatiquement.}}

        <h3>Fonctionnalités clés du terminal SSH et Local</h3>
        <ul>
          <li><strong>Copier/coller intelligent et protection multiligne :</strong> utilisez <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>C</kbd> / <kbd>V</kbd>, activez <em>Copier à la sélection</em> ou réglez le <strong>collage à la souris</strong> dans <em>Paramètres → Terminal SSH</em> (<strong>Clic droit</strong> par défaut, <strong>Clic central</strong> ou <strong>Désactivé</strong>). Tout collage multiligne affiche une <strong>confirmation avec aperçu et nombre de lignes</strong>.</li>
          <li><strong>Zoom par onglet et recherche :</strong> ajustez la police à la volée avec <kbd>Ctrl</kbd>+Molette (<code>8–36 px</code>) et réinitialisez avec <kbd>Ctrl</kbd>+<kbd>0</kbd>. Appuyez sur <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>F</kbd> pour rechercher dans tout l’historique avec Casse (<code>Aa</code>), Regex (<code>.*</code>), <kbd>Entrée</kbd> (suivant) et <kbd>Shift</kbd>+<kbd>Entrée</kbd> (précédent).</li>
          <li><strong>Enregistrement de logs propres :</strong> le bouton <strong>Log</strong> enregistre la sortie en texte brut <code>.log</code>/<code>.txt</code> en supprimant automatiquement les séquences ANSI.</li>
          <li><strong>Keepalive et reconnexion non destructive (<kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>R</kbd>) :</strong> configurez le keepalive global (défaut <code>30 s</code>) ou par session. En cas de coupure, un bandeau conserve votre historique : cliquez sur <strong>Reconnecter</strong> (<kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>R</kbd> ou <kbd>R</kbd>) pour rétablir la session et resynchroniser le panneau SFTP (ou <kbd>Entrée</kbd> pour fermer).</li>
          <li><strong>Compatibilité pare-feu et appliances (ex. F5) :</strong> négocie <code>keyboard-interactive</code> avant <code>password</code>, affiche les bannières légales <code>(yes/no)</code> dans une fenêtre interactive (mémorisée par <code>hôte:port</code> tant que le texte ne change pas) et inclut des algorithmes de secours.</li>
        </ul>

        <h3>Panneau SFTP intégré dans la barre latérale</h3>
        <p>Dans tout terminal SSH connecté, cliquez sur <strong>Panneau SFTP</strong> (ou passez de l’onglet <em>Sessions</em> à <em>SFTP</em>) pour parcourir les fichiers distants à côté du shell :</p>
        <ul>
          <li><strong>Suivre le dossier du terminal (<em>Follow terminal folder</em>) :</strong> chaque <code>cd /autre/chemin</code> met automatiquement à jour l’explorateur SFTP latéral (synchronisation manuelle également disponible).</li>
          <li><strong>Actions rapides :</strong> déposez des fichiers depuis votre PC pour les envoyer, téléchargez vers un dossier local choisi, éditez via l’éditeur intégré ou externe, créez des dossiers, renommez, modifiez les droits (<code>chmod</code>), supprimez ou cliquez sur <strong>Ouvrir SFTP</strong> pour lancer un onglet SFTP complet.</li>
        </ul>

        <h3>Terminal Local et Terminal Linux intégré (MSYS2 sous Windows)</h3>
        <p>Lors de la création d’un <strong>Terminal Local</strong>, CD Remote détecte automatiquement vos shells installés :</p>
        <ul>
          <li><strong>Windows :</strong> distributions <strong>WSL</strong>, <strong>Terminal Linux intégré (MSYS2 Bash)</strong>, Git Bash, PowerShell 7 (<code>pwsh</code>), Windows PowerShell, Invite de commandes (<code>cmd.exe</code>) ou chemin personnalisé.</li>
          <li><strong>Linux et macOS :</strong> <code>$SHELL</code> par défaut, Bash, Zsh, Fish, <code>/bin/sh</code> ou chemin personnalisé.</li>
        </ul>
        <p>Sous Windows, en choisissant <strong>Terminal Linux (MSYS2)</strong>, vous pouvez l’installer directement depuis la fenêtre de session via téléchargement HTTPS vérifié par <strong>SHA-256</strong> ou import d’archive hors ligne (<code>.sfx.exe</code>, <code>.zip</code>, <code>.tar.xz</code>, <code>.tar.zst</code>, <code>.tar.gz</code>). Vous disposez de <code>bash</code>, <code>curl</code>, <code>grep</code>, <code>awk</code>, <code>sed</code>, <code>tar</code> et d’alias prêts à l’emploi (<code>ll</code>, <code>la</code>, couleurs) sans WSL, avec désinstallation possible depuis la même fenêtre.</p>

        {{capture:msys2-local-terminal|Terminal Local sous Windows avec détection automatique des shells et prise en charge intégrée de l’environnement Linux MSYS2 Bash.}}
      `,
    },
    {
      id: 'tabs-windows-split',
      title: 'Onglets, fenêtres détachables et Vue Scindée',
      html: `
        <p>Gardez autant de sessions ouvertes que nécessaire — en combinant SSH, terminaux locaux et SFTP/FTP — dans des onglets, des vues scindées ou des fenêtres indépendantes sur plusieurs écrans.</p>

        <h3>Gestion avancée des onglets</h3>
        <ul>
          <li><strong>Naviguer et réordonner :</strong> utilisez <kbd>Ctrl</kbd>+<kbd>Tab</kbd> / <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Tab</kbd> (même dans un terminal) ou faites glisser un onglet horizontalement.</li>
          <li><strong>Menu contextuel d’onglet (clic droit) :</strong> <em>Renommer l’onglet</em> (libellé temporaire), <em>Dupliquer l’onglet</em> (<kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>D</kbd>), <em>Détacher dans une nouvelle fenêtre</em>, <em>Fermer l’onglet</em> et <em>Fermer les autres onglets</em>.</li>
          <li><strong>Contrôle des doublons et menu <code>+N</code> :</strong> dans <em>Paramètres → Général → Sessions et onglets</em>, choisissez l’action si une session est déjà ouverte (<em>Demander</em>, <em>Activer l’existant</em> ou <em>Ouvrir un doublon</em>), la confirmation de <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>D</kbd> et le menu déroulant <code>+N</code>.</li>
        </ul>

        <h3>Vue Scindée (Split View)</h3>
        <p>À droite de la barre d’onglets, choisissez <strong>Vue simple</strong>, <strong>Scinder côte à côte</strong> (horizontal) ou <strong>Scinder haut/bas</strong> (vertical). Faites glisser le séparateur central (20 %–80 %) ; le panneau actif reçoit les raccourcis et le glisser-déposer système.</p>

        {{capture:split-view|Vue Scindée (Split View) : associez un explorateur SFTP et un terminal SSH (ou deux terminaux) côte à côte avec séparateur redimensionnable.}}

        <h3>Fenêtres indépendantes (Détacher / Rattacher)</h3>
        <p>Idéal pour les configurations <strong>multi-écrans</strong> :</p>
        <ul>
          <li><strong>Comment détacher un onglet :</strong> clic droit → <em>Détacher dans une nouvelle fenêtre</em>, ou <strong>glissez l’onglet vers le bas</strong> hors de la barre.</li>
          <li><strong>État vivant sans reconnexion :</strong> conserve actives les connexions SSH/PTY/SFTP/FTP, l’historique visible du terminal, le zoom de police par onglet, les répertoires ouverts et le panneau SFTP associé.</li>
          <li><strong>Rattacher à tout moment :</strong> cliquez sur <strong>Rattacher à la fenêtre principale (Dock to main window)</strong> pour replacer l’onglet sans interrompre la session.</li>
          <li><strong>Verrouillage synchronisé :</strong> verrouiller le coffre (Mode A) verrouille instantanément toutes les fenêtres détachées.</li>
        </ul>

        {{capture:detached-window|Onglet détaché dans une fenêtre indépendante conservant la session active, avec le bouton "Dock to main window" pour le rattacher sans reconnexion.}}
      `,
    },
    {
      id: 'import-export',
      title: 'Import, export et migration depuis d’autres clients',
      html: `
        <p>Depuis l’icône <strong>Importer / Exporter</strong> (<code>⇄</code>) de la barre supérieure, créez des sauvegardes chiffrées portables, restaurez votre coffre de manière guidée ou migrez depuis d’autres clients.</p>

        <h3>1. Exporter une sauvegarde chiffrée CD Remote (<code>.json</code>)</h3>
        <ol>
          <li>Ouvrez l’onglet <strong>Exporter</strong>.</li>
          <li>Choisissez d’inclure ou non les <strong>noms d’utilisateur</strong> ainsi que les <strong>mots de passe, clés privées SSH et certificats mTLS</strong>.</li>
          <li>En incluant des secrets, définissez un <strong>mot de passe dédié au chiffrement</strong> (indépendant du mot de passe maître local, avec indicateur de robustesse). Les secrets sont chiffrés en <strong>Argon2id + AES-256-GCM</strong> dans <code>cd-remote-backup-YYYY-MM-DD.json</code>.</li>
        </ol>

        {{capture:backup-export|Onglet Exporter : créez des sauvegardes JSON portables en chiffrant les identifiants avec un mot de passe dédié.}}

        <h3>2. Restauration guidée d’une sauvegarde native (<code>.json</code>)</h3>
        <p>Dans l’onglet <strong>Importer</strong>, sélectionnez votre fichier <code>.json</code> (jusqu’à 50 Mio) et saisissez son mot de passe si chiffré. CD Remote affiche un <strong>résumé après déchiffrement</strong> (dossiers, identifiants, sessions, badge de chiffrement) et propose deux <strong>Modes de restauration</strong> :</p>
        <ul>
          <li><strong>Fusionner avec le coffre actuel (Merge) :</strong> ajoute les éléments avec détection des conflits et actions individuelles ou groupées (<em>Importer comme nouveau</em>, <em>Écraser l’existant</em> ou <em>Ignorer</em>).</li>
          <li><strong>Remplacer le coffre actuel (Replace) :</strong> remplace atomiquement dossiers, identifiants et sessions (case de confirmation obligatoire), <strong>tout en conservant votre mot de passe maître, votre clé de récupération, vos hôtes connus et vos paramètres</strong>.</li>
        </ul>

        {{capture:backup-restore-summary|Restauration guidée JSON : résumé déchiffré, choix Fusionner vs Remplacer le coffre et résolution des conflits.}}

        <h3>3. Migrer depuis FileZilla, WinSCP, OpenSSH, PuTTY, MobaXterm et Devolutions RDM</h3>
        <p>Dans le même onglet <strong>Importer</strong>, CD Remote détecte automatiquement les exports de <strong>6 clients externes</strong> :</p>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Client source</th><th>Fichier / Format</th><th>Comment exporter</th><th>Dossier racine par défaut</th></tr>
            </thead>
            <tbody>
              <tr><td><strong>FileZilla</strong></td><td><code>sitemanager.xml</code></td><td><em>Fichier → Exporter → Exporter les entrées du Gestionnaire de sites</em></td><td><code>FileZilla_Import</code></td></tr>
              <tr><td><strong>WinSCP</strong></td><td><code>WinSCP.ini</code></td><td><em>Outils → Exporter/Sauvegarder la configuration</em></td><td><code>WinSCP_Import</code></td></tr>
              <tr><td><strong>OpenSSH</strong></td><td><code>~/.ssh/config</code></td><td>Sélectionnez directement le fichier (filtre <em>Tous les fichiers</em>)</td><td><code>OpenSSH_Import</code></td></tr>
              <tr><td><strong>PuTTY</strong></td><td><code>.reg</code></td><td>Exportez <code>HKCU\\Software\\SimonTatham\\PuTTY\\Sessions</code> depuis <code>regedit</code></td><td><code>PuTTY_Import</code></td></tr>
              <tr><td><strong>MobaXterm</strong></td><td><code>.mxtsessions</code></td><td>Clic droit dans le panneau sessions → <em>Export sessions to file</em></td><td><code>MobaXterm_Import</code></td></tr>
              <tr><td><strong>Devolutions RDM</strong></td><td><code>.rdm</code> XML non chiffré ou <code>.json</code></td><td><em>Fichier → Exporter → Exporter la liste (.rdm)</em> sans chiffrement, ou <em>Exporter en JSON</em></td><td><code>RDM_Import</code></td></tr>
            </tbody>
          </table>
        </div>

        {{capture:import-external-preview|Aperçu d’importation externe : dossier racine modifiable, avis des protocoles ignorés et attribution d’identifiants par connexion ou en masse.}}

        <ol>
          <li><strong>Dossier racine modifiable :</strong> renommez librement le dossier qui accueillera toute la hiérarchie importée.</li>
          <li><strong>Protocoles ignorés :</strong> les protocoles non gérés (RDP, VNC, Telnet, Navigateur Web) sont ignorés proprement et listés dans un résumé dépliable.</li>
          <li><strong>Attribution flexible des identifiants :</strong> par session, choisissez <em>Exclusif</em> (pré-remplit l’utilisateur importé), <em>Réutilisable</em> (existant ou créé à la volée avec <strong>+ Nouvel identifiant réutilisable</strong>) ou <em>Sans identifiant</em>, ou utilisez <strong>Appliquer à tous</strong> en un clic.</li>
          <li>Cliquez sur <strong>Appliquer l’importation</strong> pour tout enregistrer dans une seule transaction atomique.</li>
        </ol>
      `,
    },
    {
      id: 'vaults-settings-security',
      title: 'Coffres, sécurité, paramètres et Hôtes Connus',
      html: `
        <p>Cliquez sur l’icône d’engrenage (<code>⚙</code>) pour ouvrir les <strong>Paramètres</strong>, organisés en trois onglets.</p>

        <h3>Onglet Général et Apparence</h3>
        <ul>
          <li><strong>Thème et langue :</strong> <em>Clair</em>, <em>Sombre</em> ou <em>Système</em>, et changement instantané parmi les 5 langues (ES, EN, IT, FR, DE) sans redémarrer.</li>
          <li><strong>Transferts :</strong> concurrence maximale (<code>1–20</code>, défaut <code>3</code>) et limites globales en Ko/s (<code>0</code> = illimité).</li>
          <li><strong>Éditeur externe :</strong> commande personnalisée (avec jeton <code>{file}</code>) et taille maximale de <code>1</code> à <code>100 Mio</code> (défaut <code>10 Mio</code>).</li>
          <li><strong>Sessions et onglets :</strong> comportement si déjà ouvert (<em>Demander</em> / <em>Activer</em> / <em>Dupliquer</em>), confirmation <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>D</kbd> et menu <code>+N</code>.</li>
          <li><strong>Mises à jour :</strong> active/désactive la vérification automatique au démarrage (vérification manuelle dans <em>Aide / À propos</em>).</li>
        </ul>

        {{capture:light-mode|Interface de CD Remote en Mode Clair : panneaux, arborescences et tableaux s’adaptent proprement aux environnements lumineux.}}

        <h3>Onglet Terminal SSH</h3>
        <ul>
          <li><strong>Police et taille :</strong> toute police à chasse fixe ou <em>Nerd Font</em> (<code>10–28 px</code>, défaut <code>13 px</code>).</li>
          <li><strong>Interaction :</strong> <em>Copier à la sélection</em> et <strong>Collage à la souris</strong> (<em>Clic droit</em>, <em>Clic central</em> ou <em>Désactivé</em>).</li>
          <li><strong>SSH Keepalive :</strong> intervalle global en secondes (<code>0–3600 s</code>, défaut <code>30 s</code> ; <code>0</code> désactive).</li>
          <li><strong>10 thèmes de couleurs + Personnalisé :</strong> Sombre, Clair, Dracula, Monokai, Nord, Solarized Sombre/Clair, Gruvbox Dark, Tokyo Night, Rétro Vert ou couleurs personnalisées — <strong>indépendants du thème Clair/Sombre de l’application</strong>, avec aperçu en direct.</li>
        </ul>

        {{capture:settings-terminal-themes|Paramètres → Terminal SSH : police, collage souris, keepalive et 10 thèmes de couleurs ou couleurs personnalisées avec aperçu en direct.}}

        <h3>Onglet Sécurité du coffre, Multi-coffre et Hôtes Connus</h3>
        <ul>
          <li><strong>Gestion Multi-coffre (<code>.cdrv</code> / <code>.db</code>) :</strong> SQLite en mode <code>DELETE</code> (fichier unique sûr pour dossiers synchronisés ou clés USB). Copiez le chemin actif, <strong>Ouvrir un coffre…</strong>, <strong>Nouveau coffre…</strong>, <strong>Déplacer le coffre…</strong> (suppression optionnelle de l’ancien fichier), revenez au coffre par défaut ou choisissez parmi vos <strong>10 derniers coffres récents</strong>. Si un coffre externe est introuvable au démarrage, un assistant permet de le localiser ou d’en choisir un autre.</li>
          <li><strong>Mode de sécurité et mot de passe maître :</strong> basculez entre <em>Mode A</em> et <em>Mode B</em> ou modifiez votre mot de passe maître tout en conservant vos secrets chiffrés et votre clé de récupération valide.</li>
          <li><strong>Clé de récupération :</strong> vérifiez son statut, générez-en une sur d’anciens coffres ou <strong>régénérez-la</strong> avec votre mot de passe maître actuel (invalide l’ancienne clé).</li>
        </ul>

        {{capture:settings-security-vault|Paramètres → Sécurité du coffre : gestion multi-coffre, changement de mode ou de mot de passe maître, clé de récupération et Hôtes Connus.}}

        <h4>Récupérer votre coffre en cas d’oubli du mot de passe maître</h4>
        <p>Sur l’écran de déverrouillage, cliquez sur <strong>« Mot de passe oublié ? Récupérer avec la clé de récupération »</strong>, collez votre clé de 160 bits ou chargez le fichier <code>.txt</code> de votre kit d’urgence, puis définissez un nouveau mot de passe maître sans aucune perte de données.</p>

        {{capture:unlock-recovery|Écran de déverrouillage du coffre avec accès direct au processus de récupération par clé ou fichier .txt d’urgence.}}

        <h4>Hôtes Connus (SSH / SFTP — TOFU)</h4>
        <p>Lors de la première connexion SSH/SFTP, CD Remote affiche le type de clé et l’empreinte <code>SHA-256</code>. Cliquer sur <strong>Faire confiance et connecter</strong> l’enregistre dans votre coffre. Si la clé change ultérieurement, une <strong>alerte rouge de sécurité</strong> vous protège des attaques <em>man-in-the-middle</em>. Gérez ou supprimez ces empreintes dans <em>Paramètres → Sécurité du coffre → Hôtes connus</em>.</p>

        {{capture:tofu-host-key|Vérification de clé d’hôte SSH/SFTP (TOFU) : contrôlez l’empreinte SHA-256 du serveur avant de faire confiance et de vous connecter.}}
      `,
    },
    {
      id: 'shortcuts-faq',
      title: 'Raccourcis clavier et dépannage',
      html: `
        <h3>Référence complète des raccourcis clavier</h3>
        <p>Sur macOS, les raccourcis globaux tels que <kbd>Ctrl</kbd>+<kbd>K</kbd> et <kbd>Ctrl</kbd>+<kbd>S</kbd> fonctionnent aussi avec <kbd>Cmd</kbd> (<kbd>⌘</kbd>).</p>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Contexte</th><th>Raccourci</th><th>Action</th></tr>
            </thead>
            <tbody>
              <tr><td><strong>Global</strong></td><td><kbd>Ctrl</kbd>+<kbd>K</kbd> / <kbd>Cmd</kbd>+<kbd>K</kbd></td><td>Ouvrir la Command Palette (fonctionne dans le terminal)</td></tr>
              <tr><td><strong>Global</strong></td><td><kbd>Ctrl</kbd>+<kbd>B</kbd></td><td>Afficher/masquer le panneau latéral (Sessions / SFTP)</td></tr>
              <tr><td><strong>Global</strong></td><td><kbd>Ctrl</kbd>+<kbd>1</kbd> / <kbd>2</kbd> / <kbd>3</kbd></td><td>Afficher/masquer Explorateur Local / Console / File</td></tr>
              <tr><td><strong>Global</strong></td><td><kbd>Ctrl</kbd>+<kbd>Tab</kbd> / <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Tab</kbd></td><td>Onglet suivant / précédent (même dans le terminal)</td></tr>
              <tr><td><strong>Global</strong></td><td><kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>D</kbd></td><td>Dupliquer l’onglet actif (confirmation optionnelle)</td></tr>
              <tr><td><strong>Explorateur</strong></td><td><kbd>Ctrl</kbd>+<kbd>F</kbd></td><td>Filtre rapide en direct dans le panneau actif</td></tr>
              <tr><td><strong>Explorateur</strong></td><td><kbd>Alt</kbd>+<kbd>←</kbd> / <kbd>Alt</kbd>+<kbd>→</kbd></td><td>Précédent / Suivant dans l’historique des dossiers</td></tr>
              <tr><td><strong>Explorateur</strong></td><td><kbd>↑/↓</kbd>, <kbd>Début/Fin</kbd>, <kbd>Shift</kbd>+<kbd>↑/↓</kbd></td><td>Naviguer et sélectionner une plage</td></tr>
              <tr><td><strong>Explorateur</strong></td><td><kbd>Ctrl</kbd>+<kbd>↑/↓</kbd> et <kbd>Ctrl</kbd>+<kbd>Espace</kbd></td><td>Déplacer le focus sans perdre la sélection et basculer (style FileZilla)</td></tr>
              <tr><td><strong>Explorateur</strong></td><td><kbd>Ctrl</kbd>+<kbd>A</kbd> / <em>Taper des lettres</em></td><td>Tout sélectionner / Recherche à la frappe (<em>type-ahead</em>)</td></tr>
              <tr><td><strong>Explorateur</strong></td><td><kbd>Entrée</kbd> / <kbd>Retour arrière</kbd></td><td>Ouvrir le dossier ou transférer / Dossier parent</td></tr>
              <tr><td><strong>Explorateur</strong></td><td><kbd>F6</kbd></td><td>Déplacer fichiers/dossiers sélectionnés entre Local et Distant</td></tr>
              <tr><td><strong>Explorateur</strong></td><td><kbd>Alt</kbd>+<kbd>Entrée</kbd></td><td>Propriétés / permissions POSIX (<code>chmod</code>, simple ou multiple)</td></tr>
              <tr><td><strong>Explorateur</strong></td><td><kbd>F2</kbd> / <kbd>Suppr</kbd> / <kbd>F5</kbd></td><td>Renommer / Supprimer / Actualiser le dossier actif</td></tr>
              <tr><td><strong>Éditeur distant</strong></td><td><kbd>Ctrl</kbd>+<kbd>S</kbd> / <kbd>Cmd</kbd>+<kbd>S</kbd></td><td>Enregistrer et envoyer le fichier sur le serveur</td></tr>
              <tr><td><strong>File</strong></td><td><kbd>↑/↓</kbd>, <kbd>Shift</kbd>+<kbd>↑/↓</kbd>, <kbd>Ctrl</kbd>+<kbd>A</kbd>, <kbd>Suppr</kbd></td><td>Naviguer, sélectionner et retirer des entrées de la file</td></tr>
              <tr><td><strong>Terminal</strong></td><td><kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>C</kbd> / <kbd>V</kbd></td><td>Copier / Coller dans le terminal SSH ou Local</td></tr>
              <tr><td><strong>Terminal</strong></td><td><kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>F</kbd></td><td>Rechercher dans le terminal (<kbd>Entrée</kbd> suiv., <kbd>Shift</kbd>+<kbd>Entrée</kbd> préc.)</td></tr>
              <tr><td><strong>Terminal</strong></td><td><kbd>Ctrl</kbd>+Molette / <kbd>Ctrl</kbd>+<kbd>0</kbd></td><td>Zoom de police du terminal actif (8–36 px) / réinitialiser</td></tr>
              <tr><td><strong>Terminal SSH</strong></td><td><kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>R</kbd> (ou <kbd>R</kbd> / <kbd>Entrée</kbd>)</td><td>Reconnecter l’onglet SSH coupé (<kbd>R</kbd> reconnecter / <kbd>Entrée</kbd> fermer)</td></tr>
            </tbody>
          </table>
        </div>

        <h3>Questions fréquentes et dépannage (FAQ)</h3>
        <ul>
          <li><strong>J’ai oublié mon mot de passe maître :</strong> cliquez sur <em>« Mot de passe oublié ? Récupérer avec la clé de récupération »</em> sur l’écran de déverrouillage, saisissez la clé de 160 bits ou chargez le fichier <code>.txt</code>, puis définissez un nouveau mot de passe. Sans clé de récupération, les identifiants chiffrés sont irrécupérables par conception locale.</li>
          <li><strong>« ATTENTION : La clé d’hôte a changé ! » en SSH/SFTP :</strong> si le serveur a été réinstallé ou ses clés régénérées, ouvrez <em>Paramètres → Sécurité du coffre → Hôtes connus</em>, supprimez l’entrée et reconnectez-vous. Sinon, vérifiez auprès de votre administrateur.</li>
          <li><strong>Le serveur SSH affiche un avis légal <code>(yes/no)</code> :</strong> certains pare-feu d’entreprise l’exigent. CD Remote l’affiche dans une boîte interactive et mémorise votre acceptation par <code>hôte:port</code> tant que le texte reste identique.</li>
          <li><strong>Mon coffre externe est introuvable au démarrage :</strong> si le fichier <code>.cdrv</code> se trouve sur un lecteur débranché ou déplacé, l’assistant vous permet de le localiser, d’ouvrir un coffre récent ou de revenir au coffre par défaut.</li>
          <li><strong>Mon fichier <code>.rdm</code> Devolutions RDM est rejeté :</strong> les fichiers <code>.rdm</code> chiffrés ne sont pas lisibles par des tiers. Réexportez sans chiffrement ou en <code>.json</code>.</li>
          <li><strong>J’ai une clé privée PuTTY (<code>.ppk</code>) :</strong> ouvrez-la dans PuTTYgen puis exportez-la au format OpenSSH (<em>Conversions → Export OpenSSH key</em>).</li>
          <li><strong>Certains noms de fichiers distants échouent sous Windows :</strong> par sécurité, Windows bloque les caractères de contrôle, espaces/points finaux, flux NTFS (<code>:</code>) et noms réservés (<code>CON</code>, <code>PRN</code>, <code>AUX</code>, <code>NUL</code>, <code>COM1–9</code>, <code>LPT1–9</code>). Renommez le fichier à distance avant le téléchargement.</li>
          <li><strong>Erreur de certificat TLS en FTPS :</strong> si votre serveur interne utilise un certificat auto-signé, éditez la session et activez <em>Accepter les certificats TLS auto-signés / non approuvés</em>.</li>
          <li><strong>FTP se connecte mais échoue à lister les dossiers :</strong> vérifiez que le <strong>Mode Passif (PASV)</strong> est activé dans la session.</li>
        </ul>
      `,
    },
  ],
};
