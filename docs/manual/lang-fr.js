window.CD_MANUAL_LANGS = window.CD_MANUAL_LANGS || {};
window.CD_MANUAL_LANGS.fr = {
  pageTitle: "CD Remote — Manuel d'Utilisation Complet",
  badge: "Manuel v1.5",
  tocTitle: "Table des matières",
  heroEyebrow: "Guide utilisateur complet",
  heroTitle: "Manuel d'Utilisation de CD Remote",
  heroSubtitle: "Guide pas à pas pour se connecter à des serveurs distants, transférer des fichiers en toute sécurité, utiliser le terminal SSH/Local, gérer votre coffre chiffré et importer vos sessions depuis MobaXterm ou Devolutions RDM — aucune expérience préalable requise.",
  searchPlaceholder: "Rechercher dans le manuel (ex. SFTP, MobaXterm, chmod, clé SSH)...",
  searchResults: "{{count}} sections correspondent à votre recherche.",
  printTooltip: "Imprimer ou enregistrer en PDF",
  themeTooltip: "Basculer thème clair / sombre",
  footerText: "CD Remote · Licence MIT · Manuel utilisateur officiel",
  chapters: [
    {
      id: "intro",
      title: "Introduction et notions de base",
      html: `
        <p><strong>CD Remote</strong> est une application open-source multiplateforme (Windows, macOS, Linux) permettant de <strong>transférer des fichiers</strong> vers et depuis des serveurs distants et d'<strong>ouvrir des terminaux SSH ou locaux</strong>. Tout fonctionne 100 % en local, sans compte cloud.</p>

        <h3>Protocoles pris en charge</h3>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Protocole</th><th>Port par défaut</th><th>Usage</th><th>Sécurité</th></tr>
            </thead>
            <tbody>
              <tr><td><strong>SFTP</strong></td><td><code>22</code></td><td>Transférer et gérer des fichiers sur des serveurs Linux/Unix modernes.</td><td><strong>Élevée</strong> (chiffré sur SSH). Recommandé.</td></tr>
              <tr><td><strong>FTP</strong></td><td><code>21</code></td><td>Transfert classique sur serveurs anciens ou réseaux internes.</td><td><strong>Faible</strong> (données et mots de passe en clair).</td></tr>
              <tr><td><strong>FTPS Explicite</strong></td><td><code>21</code></td><td>FTP sécurisé passant en TLS dès la connexion (<code>AUTH TLS</code>).</td><td><strong>Élevée</strong> (chiffré TLS).</td></tr>
              <tr><td><strong>FTPS Implicite</strong></td><td><code>990</code></td><td>Variante FTPS chiffrée en TLS dès le premier paquet.</td><td><strong>Élevée</strong> (chiffré TLS).</td></tr>
              <tr><td><strong>SSH</strong></td><td><code>22</code></td><td>Console interactive distante pour administrer un serveur.</td><td><strong>Élevée</strong> (SSH + vérification de clé d'hôte).</td></tr>
              <tr><td><strong>Terminal Local</strong></td><td>—</td><td>Shell sur votre propre ordinateur (WSL, PowerShell, CMD, Git Bash, Bash, Zsh, Fish).</td><td>Local (hors réseau).</td></tr>
            </tbody>
          </table>
        </div>

        <h3>Glossaire rapide</h3>
        <ul>
          <li><strong>Hôte / Serveur :</strong> nom de domaine (ex. <code>serveur.exemple.fr</code>) ou adresse IP (ex. <code>192.168.1.50</code>).</li>
          <li><strong>Port :</strong> numéro du service (<code>22</code> pour SSH/SFTP, <code>21</code> pour FTP/FTPS Explicite, <code>990</code> pour FTPS Implicite).</li>
          <li><strong>Mode Passif (PASV) :</strong> activé par défaut en FTP/FTPS pour traverser les routeurs et pare-feu.</li>
          <li><strong>Clé privée SSH :</strong> fichier d'authentification (OpenSSH / PEM) plus sûr qu'un mot de passe, avec phrase secrète (<em>passphrase</em>) optionnelle.</li>
          <li><strong>Coffre chiffré :</strong> base SQLite locale (<code>cd-remote.db</code>) protégeant vos secrets en <strong>AES-256-GCM</strong>.</li>
        </ul>
      `
    },
    {
      id: "install",
      title: "Installation et premier lancement",
      html: `
        <p>Téléchargez l'installateur correspondant à votre système depuis la page GitHub Releases.</p>
        <div class="callout">
          <strong>Remarque sur les binaires non signés</strong>
          <ul>
            <li><strong>Windows :</strong> sur l'écran SmartScreen, cliquez sur <em>Informations complémentaires → Exécuter quand même</em>.</li>
            <li><strong>macOS :</strong> exécutez <code>xattr -cr "/Applications/CD Remote.app"</code> ou autorisez l'app dans <em>Réglages Système → Confidentialité et sécurité</em>.</li>
            <li><strong>Linux :</strong> installez le paquet <code>.deb</code> / <code>.rpm</code> ou rendez le fichier <code>.AppImage</code> exécutable.</li>
          </ul>
        </div>

        <h3>Assistant de configuration initiale</h3>
        {{capture:setup|Assistant de démarrage de CD Remote : choix entre Mode A (Mot de passe principal), Mode B (Chiffrement transparent) ou restauration depuis JSON.}}
        <ol>
          <li><strong>Nouveau coffre :</strong> choisissez la langue, le thème et le <strong>Mode de Sécurité</strong> :
            <ul>
              <li><strong>Mode A — Mot de passe principal (recommandé) :</strong> dérivation de clé en mémoire via <strong>Argon2id</strong> et chiffrement <strong>AES-256-GCM</strong>. Demandé au démarrage, verrouillable à tout moment.</li>
              <li><strong>Mode B — Chiffrement transparent :</strong> démarrage direct sans mot de passe grâce à une clé locale aléatoire.</li>
            </ul>
          </li>
          <li><strong>Depuis une sauvegarde JSON :</strong> importez directement une sauvegarde CD Remote <code>.json</code> dès le premier lancement.</li>
        </ol>
      `
    },
    {
      id: "interface",
      title: "Visite guidée de l'interface",
      html: `
        {{capture:workspace|Espace de travail principal : (1) Barre d'outils, (2) Barre de Connexion Rapide, (3) Barre latérale des sessions et (4) Page d'accueil avec recherche et sessions récentes.}}
        <ol>
          <li><strong>Barre d'outils supérieure :</strong> affiche/masque la barre latérale (<kbd>Ctrl</kbd>+<kbd>B</kbd>), la <em>Connexion Rapide</em>, les panneaux de transfert (<kbd>Ctrl</kbd>+<kbd>1</kbd>/<kbd>2</kbd>/<kbd>3</kbd>) et donne accès aux <em>Identifiants</em>, <em>Importer / Exporter</em>, <em>Paramètres</em>, <em>Verrouiller le coffre</em> et <em>Aide</em>.</li>
          <li><strong>Barre de Connexion Rapide :</strong> connexion immédiate avec <strong>historique récent</strong> (sans mots de passe) et bouton <strong>Enregistrer dans l'arbre</strong> en un clic.</li>
          <li><strong>Barre latérale redimensionnable :</strong> contient l'arborescence de vos dossiers et sessions.</li>
          <li><strong>Page d'accueil :</strong> <strong>recherche instantanée</strong> par nom ou hôte et accès rapide aux <strong>dernières sessions ouvertes</strong>.</li>
        </ol>
      `
    },
    {
      id: "sessions",
      title: "Organisation des sessions et dossiers",
      html: `
        <ul>
          <li><strong>Dossiers imbriqués et couleurs :</strong> créez autant de sous-dossiers que souhaité et attribuez des couleurs d'icônes par environnement.</li>
          <li><strong>Nouveau terminal SSH / Local :</strong> sessions SSH distantes ou shells locaux (WSL, PowerShell, CMD, Git Bash, Bash, Zsh, Fish, chemin personnalisé).</li>
          <li><strong>Nouvelle session de transfert :</strong> SFTP, FTP, FTPS Explicite/Implicite avec répertoires initiaux, mode passif et acceptation optionnelle des certificats TLS auto-signés.</li>
          <li><strong>Glisser-déposer et sélection multiple :</strong> réorganisez par glisser-déposer, utilisez <kbd>Ctrl</kbd> / <kbd>Shift</kbd> + clic pour les actions groupées et clic droit → <em>Dupliquer</em> pour copier une session.</li>
        </ul>
      `
    },
    {
      id: "credentials",
      title: "Gestionnaire d'identifiants et authentification",
      html: `
        {{capture:credentials|Gestionnaire d'identifiants réutilisables (gauche) et modes d'authentification par session (droite).}}
        <ul>
          <li><strong>Identifiants réutilisables :</strong> partagés entre plusieurs sessions. Mettre à jour un mot de passe ou une clé SSH met automatiquement à jour toutes les sessions liées.</li>
          <li><strong>Identifiants manuels (exclusifs) :</strong> propres à une session, avec bouton <em>Enregistrer comme identifiant réutilisable</em> pour les promouvoir vers le coffre.</li>
          <li><strong>Aucun identifiant / Anonyme :</strong> saisie temporaire à la connexion ou connexion FTP anonyme.</li>
          <li><strong>Méthodes prises en charge :</strong> Mot de passe, Clé privée SSH (PEM / OpenSSH avec passphrase optionnelle) et Agent SSH système.</li>
        </ul>
      `
    },
    {
      id: "transfers",
      title: "Transfert de fichiers (FTP, FTPS et SFTP)",
      html: `
        {{capture:transfer|Espace de transfert double panneau : Explorateur Local, Explorateur Distant, Console et File de transferts.}}
        <ul>
          <li><strong>Navigation fluide :</strong> fil d'Ariane cliquable et éditable, arborescence optionnelle, affichage/masquage des fichiers cachés par panneau et tableaux virtualisés (10 000+ entrées).</li>
          <li><strong>Glisser-déposer bidirectionnel :</strong> entre Local et Distant ou directement depuis votre explorateur de fichiers système.</li>
          <li><strong>Menu contextuel et permissions POSIX (<code>chmod</code>) :</strong> téléverser, télécharger, renommer (<kbd>F2</kbd>), supprimer (<kbd>Suppr</kbd>), copier le chemin et modifier les permissions (cases ou mode octal).</li>
          <li><strong>Ouvrir le terminal SSH :</strong> bouton direct depuis un onglet SFTP vers un terminal SSH sur le même serveur.</li>
        </ul>
      `
    },
    {
      id: "queue",
      title: "File de transferts et gestion des conflits",
      html: `
        <p>La <strong>File de transferts</strong> exécute les envois et téléchargements récursifs de façon asynchrone avec progression, vitesse, temps restant (ETA) et <strong>pause/reprise au niveau de l'octet</strong> (SFTP seek / FTP <code>REST</code>).</p>
        {{capture:conflicts|Gauche : résolution de conflit de fichier. Droite : vérification de clé d'hôte SSH (TOFU).}}
        <p>En cas de fichier déjà présent, choisissez <strong>Écraser</strong>, <strong>Écraser si plus récent ou taille différente</strong>, <strong>Ignorer</strong> ou <strong>Renommer automatiquement</strong>, avec option <em>Appliquer aux conflits restants</em>.</p>
      `
    },
    {
      id: "console",
      title: "Console et journal de session",
      html: `
        <p>La <strong>Console / Journal</strong> (<kbd>Ctrl</kbd>+<kbd>2</kbd>) affiche chaque événement en direct. En <strong>FTP / FTPS</strong>, vous pouvez envoyer des commandes FTP brutes (<code>SYST</code>, <code>FEAT</code>, <code>SITE CHMOD 755 fichier</code>) ; en <strong>SFTP</strong>, elle affiche le journal détaillé des opérations.</p>
      `
    },
    {
      id: "ssh-terminal",
      title: "Terminal SSH, Terminal Local et Panneau SFTP intégré",
      html: `
        {{capture:ssh|Terminal SSH intégré avec panneau latéral SFTP interchangeable et suivi automatique du dossier courant.}}
        <ul>
          <li><strong>Terminal PTY complet :</strong> couleurs ANSI/256, détection automatique de WSL, Git Bash, PowerShell, CMD, Bash, Zsh et Fish, copie à la sélection, confirmation de collage multiligne et enregistrement de log (bouton <strong>Log</strong>).</li>
          <li><strong>Reconnexion rapide :</strong> appuyez sur <kbd>R</kbd> pour reconnecter ou <kbd>Entrée</kbd> pour fermer un onglet déconnecté.</li>
          <li><strong>Flux SSH ↔ SFTP :</strong> activez le <strong>Panneau SFTP</strong> latéral avec <em>Suivre le dossier du terminal</em> (chaque <code>cd</code> synchronise le panneau SFTP) ou cliquez sur <em>Ouvrir SFTP</em> pour un onglet complet.</li>
        </ul>
      `
    },
    {
      id: "tabs-split",
      title: "Multi-onglets et Vue Divisée (Split View)",
      html: `
        <p>Ouvrez plusieurs sessions simultanément, réordonnez les onglets par glisser-déposer, dupliquez-les ou basculez avec <kbd>Ctrl</kbd>+<kbd>Tab</kbd>. Les boutons à droite de la barre d'onglets activent la <strong>Vue Divisée</strong> (côte à côte ou haut/bas) avec séparateur redimensionnable.</p>
      `
    },
    {
      id: "import-export",
      title: "Importer, exporter et migrer (MobaXterm et Devolutions RDM)",
      html: `
        <p>Depuis l'icône <strong>Importer / Exporter</strong> (<code>⇄</code>), sauvegardez votre configuration en JSON (avec secrets chiffrés par mot de passe dédié) ou importez vos connexions depuis <strong>MobaXterm</strong> (<code>.mxtsessions</code>) et <strong>Devolutions RDM</strong> (<code>.rdm</code> XML non chiffré et <code>.json</code>).</p>
        {{capture:import|Aperçu d'importation externe (MobaXterm / Devolutions RDM) : dossier racine modifiable, protocoles ignorés et choix des identifiants par connexion.}}
        <ol>
          <li><strong>Dossier racine d'importation :</strong> nommé par défaut <code>MobaXterm_Import</code> ou <code>RDM_Import</code> et modifiable librement.</li>
          <li><strong>Protocoles ignorés :</strong> les connexions non prises en charge (RDP, VNC, Telnet, etc.) sont ignorées proprement et listées dans un résumé dépliable.</li>
          <li><strong>Identifiants par connexion :</strong> choisissez <strong>Exclusif</strong> (nom d'utilisateur pré-rempli depuis le fichier et modifiable), <strong>Réutilisable</strong> (existant ou créé à la volée via <em>+ Nouvel identifiant réutilisable</em>, avec option <em>Appliquer à toutes</em>) ou <strong>Aucun identifiant</strong>.</li>
        </ol>
      `
    },
    {
      id: "settings-security",
      title: "Paramètres, personnalisation et Hôtes Connus (TOFU)",
      html: `
        {{capture:settings|Paramètres de CD Remote : Général, Terminal SSH (10 thèmes + personnalisé) et Sécurité du coffre / Hôtes connus.}}
        <ul>
          <li><strong>Général :</strong> thème Clair/Sombre/Système, 5 langues, transferts simultanés max et limites de bande passante (Ko/s).</li>
          <li><strong>Terminal SSH :</strong> police (Nerd Fonts prises en charge), taille, copie à la sélection et <strong>10 thèmes de couleurs</strong> + couleurs personnalisées.</li>
          <li><strong>Sécurité et Hôtes connus :</strong> migration Mode A ↔ Mode B, changement du mot de passe principal et gestion des empreintes <code>SHA-256</code> SSH/SFTP (TOFU avec alerte anti-MITM).</li>
        </ul>
      `
    },
    {
      id: "shortcuts-faq",
      title: "Raccourcis clavier et dépannage",
      html: `
        <div class="table-wrap">
          <table>
            <thead><tr><th>Raccourci</th><th>Action</th></tr></thead>
            <tbody>
              <tr><td><kbd>Ctrl</kbd> + <kbd>B</kbd></td><td>Afficher/Masquer la barre latérale (Sessions / SFTP)</td></tr>
              <tr><td><kbd>Ctrl</kbd> + <kbd>1</kbd> / <kbd>2</kbd> / <kbd>3</kbd></td><td>Afficher/Masquer Explorateur Local / Console / File</td></tr>
              <tr><td><kbd>Ctrl</kbd> + <kbd>Tab</kbd></td><td>Onglet suivant (<kbd>Shift</kbd> pour précédent)</td></tr>
              <tr><td><kbd>F2</kbd> / <kbd>Suppr</kbd> / <kbd>F5</kbd> / <kbd>Retour</kbd></td><td>Renommer / Supprimer / Actualiser / Dossier parent</td></tr>
              <tr><td><kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>C</kbd> / <kbd>V</kbd></td><td>Copier / Coller dans le terminal SSH ou Local</td></tr>
            </tbody>
          </table>
        </div>
        <h3>Dépannage courant</h3>
        <ul>
          <li><strong>Clé d'hôte SSH modifiée :</strong> après une réinstallation du serveur, supprimez l'ancienne entrée dans <em>Paramètres → Sécurité → Hôtes connus</em> puis reconnectez-vous.</li>
          <li><strong>Le serveur demande d’accepter un avis (SSH/SFTP) :</strong> certains pare-feu l’exigent à la connexion. CD Remote affiche le texte et mémorise votre accord pour ce serveur tant qu’il ne change pas.</li>
          <li><strong>Certificat TLS auto-signé (FTPS) :</strong> activez <em>Accepter les certificats TLS auto-signés</em> dans la session.</li>
          <li><strong>Délai dépassé lors du listage FTP :</strong> vérifiez que le <em>Mode passif (PASV)</em> est activé.</li>
          <li><strong>Clé <code>.ppk</code> PuTTY/MobaXterm :</strong> convertissez-la au format OpenSSH avec PuTTYgen avant de l'importer.</li>
        </ul>
      `
    }
  ]
};
