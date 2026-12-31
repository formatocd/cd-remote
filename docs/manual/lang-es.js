window.CD_MANUAL_LANGS = window.CD_MANUAL_LANGS || {};
window.CD_MANUAL_LANGS.es = {
  pageTitle: 'CD Remote — Manual de Usuario Completo (v1.9)',
  badge: 'Manual v1.9',
  tocTitle: 'Índice de contenidos',
  heroEyebrow: 'Guía completa de usuario · v1.9.0',
  heroTitle: 'Manual de Uso de CD Remote',
  heroSubtitle:
    'Aprende paso a paso a conectar con servidores remotos, transferir y editar archivos con seguridad, usar el terminal SSH/Local, gestionar múltiples bóvedas cifradas e importar tus sesiones desde FileZilla, WinSCP, OpenSSH, PuTTY, MobaXterm o Devolutions RDM — pensado tanto para principiantes como para usuarios avanzados.',
  searchPlaceholder: 'Buscar en el manual (ej. SFTP, multi-bóveda, editor, Ctrl+K, chmod, MSYS2)...',
  searchResults: 'Mostrando {{count}} secciones que coinciden con tu búsqueda.',
  printTooltip: 'Imprimir o guardar como PDF',
  themeTooltip: 'Cambiar entre tema claro y oscuro',
  footerText: 'CD Remote v1.9.0 · Totalmente gratuito (uso personal y comercial) · Licencia MIT',
  chapters: [
    {
      id: 'intro',
      title: 'Qué es CD Remote y conceptos básicos',
      html: `
        <p><strong>CD Remote</strong> es una aplicación de escritorio <strong>totalmente gratuita para uso personal y comercial</strong> y de código abierto (licencia MIT), disponible para <strong>Windows, macOS y Linux</strong>. Te permite <strong>transferir y editar archivos</strong> entre tu ordenador y servidores remotos, y <strong>administrar esos servidores o tu propio equipo mediante terminal de comandos</strong> desde una única ventana ligera construida con Rust y Tauri v2.</p>

        <div class="callout tip">
          <strong>100% local, sin nube y sin telemetría</strong>
          Tus carpetas, sesiones, contraseñas y claves SSH nunca salen de tu equipo. No necesitas crear ninguna cuenta online y la aplicación no recopila estadísticas ni analíticas.
        </div>

        <h3>¿Qué tráfico de red realiza CD Remote?</h3>
        <p>Además de las conexiones a servidores que tú mismo inicias (FTP, FTPS, SFTP o SSH), CD Remote solo realiza dos tipos de peticiones salientes transparentes y controladas:</p>
        <ul>
          <li><strong>Comprobación de actualizaciones:</strong> consulta <code>https://api.github.com/repos/formatocd/cd-remote/releases/latest</code> al iniciar (puedes desactivarla en <em>Ajustes → General → Actualizaciones</em>).</li>
          <li><strong>Terminal Linux integrada en Windows (MSYS2):</strong> estrictamente bajo demanda y solo si decides instalarla desde la aplicación, descarga el paquete oficial de MSYS2 desde GitHub verificando su huella criptográfica <code>SHA-256</code>.</li>
        </ul>

        <h3>¿Qué significan los protocolos soportados?</h3>
        <p>Si nunca has trabajado con servidores remotos, un <em>protocolo</em> es simplemente el "idioma" técnico que usan tu ordenador y el servidor para comunicarse:</p>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Protocolo</th><th>Puerto típico</th><th>¿Para qué sirve?</th><th>Nivel de seguridad</th></tr>
            </thead>
            <tbody>
              <tr><td><strong>SFTP</strong></td><td><code>22</code></td><td>Subir, descargar, renombrar y gestionar archivos en servidores Linux/Unix modernos.</td><td><strong>Alta</strong> (todo viaja cifrado sobre SSH + verificación de host). Recomendado.</td></tr>
              <tr><td><strong>FTP</strong></td><td><code>21</code></td><td>Transferencia clásica de archivos en servidores antiguos o redes internas aisladas.</td><td><strong>Baja</strong> (usuario, contraseña y archivos viajan sin cifrar).</td></tr>
              <tr><td><strong>FTPS Explícito</strong></td><td><code>21</code></td><td>FTP moderno que negocia cifrado TLS 1.2/1.3 justo al conectar (<code>AUTH TLS</code>).</td><td><strong>Alta</strong> (cifrado TLS + soporte opcional de certificado cliente mTLS).</td></tr>
              <tr><td><strong>FTPS Implícito</strong></td><td><code>990</code></td><td>Variante de FTPS que exige cifrado TLS desde el primer paquete.</td><td><strong>Alta</strong> (cifrado TLS).</td></tr>
              <tr><td><strong>SSH</strong></td><td><code>22</code></td><td>Abrir una consola interactiva remota para ejecutar comandos en el servidor.</td><td><strong>Alta</strong> (cifrado SSH + verificación de huella de host TOFU).</td></tr>
              <tr><td><strong>Terminal Local</strong></td><td>—</td><td>Abrir una consola en tu propio ordenador (MSYS2 Linux, WSL, PowerShell, CMD, Git Bash, Bash, Zsh, Fish).</td><td>Local (sin conexión de red).</td></tr>
            </tbody>
          </table>
        </div>

        <h3>Glosario rápido para principiantes</h3>
        <ul>
          <li><strong>Host / Servidor:</strong> dirección del equipo al que te conectas. Puede ser un nombre de dominio (ej. <code>servidor.ejemplo.com</code>) o una dirección IP (ej. <code>192.168.1.50</code>).</li>
          <li><strong>Puerto:</strong> número que identifica el servicio dentro del servidor (normalmente <code>22</code> para SSH/SFTP, <code>21</code> para FTP/FTPS Explícito y <code>990</code> para FTPS Implícito).</li>
          <li><strong>Modo Pasivo (PASV):</strong> opción de FTP/FTPS activada por defecto. Permite atravesar routers y cortafuegos domésticos o corporativos sin abrir puertos entrantes en tu PC.</li>
          <li><strong>Clave privada SSH:</strong> alternativa mucho más segura que una contraseña tradicional. Es un archivo de texto (formato OpenSSH o PEM) que demuestra tu identidad al servidor, y opcionalmente puede protegerse con una frase de paso (<em>passphrase</em>).</li>
          <li><strong>Bóveda cifrada:</strong> archivo SQLite local (<code>cd-remote.db</code> o <code>.cdrv</code>) donde CD Remote guarda tus carpetas, sesiones y credenciales cifradas con <strong>AES-256-GCM</strong>.</li>
          <li><strong>Huella de host (TOFU):</strong> identificador criptográfico único (<code>SHA-256</code>) que presenta cada servidor SSH/SFTP para confirmar que realmente estás conectando al equipo legítimo y no a un impostor.</li>
        </ul>
      `,
    },
    {
      id: 'install',
      title: 'Instalación y verificación de integridad',
      html: `
        <p>Descarga el instalador correspondiente a tu sistema operativo desde la <a href="https://github.com/formatocd/cd-remote/releases" target="_blank" rel="noopener noreferrer">página oficial de lanzamientos en GitHub</a> o desde <strong>formatocd.es/cd-remote</strong>.</p>

        <h3>Windows</h3>
        <ul>
          <li>Ejecuta el instalador NSIS (<code>CD-Remote-...-setup.exe</code>). El instalador es multiidioma (ES, EN, IT, FR, DE) y recordará el idioma elegido para el primer arranque de la app.</li>
          <li>Durante la instalación puedes marcar opcionalmente la casilla para instalar el entorno <strong>Terminal Linux (MSYS2 Bash)</strong> integrado (también podrás instalarlo o desinstalarlo más adelante desde dentro de la app).</li>
          <li><strong>Aviso de Windows SmartScreen:</strong> al tratarse de un proyecto open-source sin certificado comercial de firma, Windows puede mostrar una pantalla azul preventiva. Pulsa <em>Más información → Ejecutar de todas formas</em>.</li>
        </ul>

        <h3>macOS</h3>
        <ul>
          <li><strong>Opción recomendada (Homebrew Cask):</strong> evita el aviso de cuarentena de Gatekeeper en un solo comando:
            <pre><code>brew tap formatocd/tap &amp;&amp; brew install --cask --no-quarantine cd-remote</code></pre>
          </li>
          <li><strong>Instalador manual (<code>.dmg</code> universal para Apple Silicon e Intel):</strong> arrastra <strong>CD Remote</strong> a la carpeta <em>Aplicaciones</em>. Si Gatekeeper indica que la aplicación no está verificada, ejecuta en el Terminal:
            <pre><code>xattr -cr "/Applications/CD Remote.app"</code></pre>
            o permítela desde <em>Ajustes del Sistema → Privacidad y seguridad</em>.
          </li>
        </ul>

        <h3>Linux</h3>
        <ul>
          <li>Instala el paquete <code>.deb</code> (Debian/Ubuntu), <code>.rpm</code> (Fedora/openSUSE), <strong>Flatpak</strong> o descarga el binario portable <code>.AppImage</code> (dándole permiso de ejecución con <code>chmod +x CD-Remote-*.AppImage</code>).</li>
        </ul>

        <h3>Verificación criptográfica (<code>SHA256SUMS.txt</code>)</h3>
        <p>Desde la versión <code>v1.9.0</code>, cada lanzamiento incluye un archivo <code>SHA256SUMS.txt</code> con las sumas de comprobación de todos los instaladores para que puedas verificar que tu descarga no ha sido alterada:</p>
        <pre><code># Linux / macOS
sha256sum -c SHA256SUMS.txt --ignore-missing

# Windows (PowerShell)
Get-FileHash .\\CD-Remote-1.9.0-x64-setup.exe -Algorithm SHA256</code></pre>
      `,
    },
    {
      id: 'first-launch',
      title: 'Primer arranque y asistente inicial',
      html: `
        <p>La primera vez que abras CD Remote te guiará un asistente paso a paso (<strong>4 pasos</strong> si eliges Contraseña Maestra, o <strong>3 pasos</strong> si eliges Cifrado Transparente):</p>

        <ol>
          <li><strong>Paso 1 — Idioma:</strong> selecciona el idioma de la interfaz (English, Español, Italiano, Français o Deutsch). Si ya dispones de una bóveda portable (<code>.cdrv</code> o <code>.db</code>) de otro equipo, puedes pulsar directamente <strong>Abrir bóveda existente</strong> sin crear una nueva.</li>
          <li><strong>Paso 2 — Ubicación de la bóveda, origen y modo de seguridad:</strong>
            <ul>
              <li><strong>Ubicación de la bóveda:</strong> muestra la ruta predeterminada y permite pulsar <em>Cambiar ubicación</em> para guardar tu archivo portable (<code>.cdrv</code>) donde prefieras (por ejemplo, una carpeta sincronizada o una unidad USB).</li>
              <li><strong>Origen:</strong> elige entre crear una <strong>Nueva bóveda</strong> o inicializarla directamente <strong>Desde respaldo JSON</strong> seleccionando un archivo <code>.json</code> exportado previamente.</li>
              <li><strong>Modo A — Con Contraseña Maestra (recomendado):</strong> protege tu bóveda con una arquitectura <strong>DEK/KEK</strong>: deriva la clave en memoria con <strong>Argon2id</strong> y cifra todas tus credenciales con <strong>AES-256-GCM</strong>. Te pedirá la contraseña al iniciar y permite restaurar mediante clave de recuperación.</li>
              <li><strong>Modo B — Cifrado Transparente:</strong> genera una clave aleatoria de 256 bits almacenada localmente en el directorio de datos de tu usuario. No pide contraseña al arrancar y omite el paso 3.</li>
            </ul>
          </li>
          <li><strong>Paso 3 — Contraseña Maestra (solo Modo A):</strong> define y confirma tu contraseña maestra ayudándote del <strong>medidor visual de fortaleza</strong> (mínimo 4 caracteres; se recomienda una frase larga). Si inicializas desde un respaldo JSON cifrado, puedes marcar la casilla para reutilizar esa misma contraseña.</li>
          <li><strong>Paso 4 — Apariencia y Terminal:</strong> elige el tema de la aplicación (<em>Claro</em>, <em>Oscuro</em> o <em>Sistema</em>), si quieres activar <em>Copiar al seleccionar</em>, el esquema de colores del terminal (10 temas integrados), la fuente y su tamaño con una <strong>vista previa en vivo</strong>.</li>
        </ol>

        {{capture:setup-wizard-vault|Paso 2 del asistente inicial: selección de ubicación de la bóveda portable (.cdrv), origen (nueva o desde respaldo JSON) y modo de seguridad (Modo A vs. Modo B).}}

        <h3>Clave de recuperación de bóveda (160 bits) y Kit de emergencia</h3>
        <p>Al completar el asistente en <strong>Modo A (Contraseña Maestra)</strong>, CD Remote genera automáticamente una <strong>Clave de recuperación de 160 bits</strong> (8 grupos de 4 caracteres sin ambigüedad, formato <code>XXXX-XXXX-…</code>) que envuelve tu clave de datos en una ranura independiente. Se muestra <strong>una única vez</strong> con botones para <strong>Copiar clave</strong> y <strong>Guardar kit de emergencia (<code>.txt</code>)</strong>, más una casilla obligatoria de confirmación.</p>

        {{capture:setup-wizard-recovery|Modal de Clave de recuperación de bóveda recién generada: cópiala o guarda el kit de emergencia (.txt) en un lugar seguro sin conexión antes de continuar.}}

        <div class="callout warn">
          <strong>Guarda tu clave de recuperación fuera del equipo</strong>
          CD Remote no tiene cuentas en la nube ni botón de "enviar enlace por correo". Si olvidas tu contraseña maestra, tu <strong>Clave de recuperación</strong> (o el archivo <code>.txt</code> del kit de emergencia) es la única forma de restablecerla sin perder tus credenciales.
        </div>

        <div class="callout tip">
          <strong>¿Puedo cambiar entre Modo A y Modo B más adelante?</strong>
          Sí. Desde <em>Ajustes → Seguridad de la Bóveda</em> podrás migrar en cualquier momento entre Modo A y Modo B, cambiar tu contraseña maestra o regenerar tu clave de recuperación sin perder ningún dato.
        </div>
      `,
    },
    {
      id: 'interface',
      title: 'Recorrido por la interfaz y navegación rápida',
      html: `
        <p>Una vez desbloqueada tu bóveda, el espacio de trabajo principal se organiza en cuatro zonas muy claras:</p>

        {{capture:workspace-quick-connect|Espacio de trabajo principal de CD Remote: barra superior, barra de Conexión Rápida desplegada, árbol lateral de sesiones con carpetas de colores y Página de inicio con buscador y recientes.}}

        <ol>
          <li><strong>Barra superior (Toolbar):</strong>
            <ul>
              <li><strong>Panel lateral (<kbd>Ctrl</kbd>+<kbd>B</kbd>):</strong> muestra u oculta el árbol de sesiones (o el panel SFTP lateral cuando estás en un terminal SSH).</li>
              <li><strong>Conexión rápida y Command Palette (<kbd>Ctrl</kbd>+<kbd>K</kbd> / <kbd>Cmd</kbd>+<kbd>K</kbd>):</strong> despliega la barra de conexión inmediata o abre la paleta global de comandos.</li>
              <li><strong>Botones de paneles (contextuales en sesiones de transferencia):</strong> activan o ocultan el <em>Explorador Local</em> (<kbd>Ctrl</kbd>+<kbd>1</kbd>), la <em>Consola</em> (<kbd>Ctrl</kbd>+<kbd>2</kbd>) y la <em>Cola de Transferencias</em> (<kbd>Ctrl</kbd>+<kbd>3</kbd>).</li>
              <li><strong>Acciones a la derecha:</strong> <em>Gestor de Credenciales</em>, <em>Importar / Exportar</em>, <em>Ajustes</em>, <em>Bloquear Bóveda</em> (visible en Modo A) y <em>Ayuda / Acerca de</em> (con indicador si hay una nueva versión disponible).</li>
            </ul>
          </li>
          <li><strong>Barra de Conexión Rápida (Quick Connect):</strong> perfecta para acceder a un servidor puntual sin guardarlo previamente. Elige protocolo (<code>SFTP</code>, <code>FTP</code>, <code>FTPS Explícito</code>, <code>FTPS Implícito</code> o <code>SSH</code>), escribe host, usuario, contraseña y puerto, y pulsa <strong>Conectar</strong>.
            <ul>
              <li><strong>Historial reciente:</strong> recuerda tus últimas 15 conexiones rápidas (<strong>nunca guarda contraseñas</strong>). Haz clic en cualquier entrada para rellenar la barra al instante.</li>
              <li><strong>Guardar en el árbol:</strong> con un clic convierte los datos actuales en una sesión guardada permanente.</li>
            </ul>
          </li>
          <li><strong>Barra lateral izquierda (redimensionable entre 220 y 520 px):</strong> arrastra su borde derecho para ajustar el ancho. Su tamaño se recuerda entre sesiones.</li>
          <li><strong>Página de inicio (cuando no hay pestañas abiertas):</strong> muestra un <strong>buscador instantáneo</strong> por nombre o host y tarjetas de acceso directo a tus <strong>sesiones abiertas recientemente</strong>.</li>
        </ol>

        <h3>Command Palette (<kbd>Ctrl</kbd>+<kbd>K</kbd> / <kbd>Cmd</kbd>+<kbd>K</kbd>)</h3>
        <p>La <strong>Command Palette</strong> funciona desde cualquier lugar de la aplicación —<strong>incluso mientras escribes dentro de un terminal SSH o Local</strong>— y permite trabajar sin soltar el teclado. Desde ella puedes:</p>
        <ul>
          <li>Saltar al instante a cualquier <strong>pestaña abierta</strong>.</li>
          <li>Buscar y conectar a cualquier <strong>sesión guardada</strong> por nombre, host o carpeta.</li>
          <li>Ejecutar <strong>acciones rápidas</strong> (abrir Conexión Rápida, crear sesión SSH o de transferencia, alternar barra lateral, abrir Credenciales, Importar/Exportar, Ajustes o Bloquear Bóveda).</li>
        </ul>

        {{capture:command-palette|Command Palette (Ctrl+K): busca y salta al instante entre pestañas abiertas, sesiones guardadas y acciones rápidas desde el teclado.}}
      `,
    },
    {
      id: 'sessions',
      title: 'Organización de sesiones y carpetas',
      html: `
        <p>La barra lateral izquierda está diseñada para gestionar desde unos pocos servidores hasta <strong>cientos de sesiones con total fluidez</strong> gracias a su renderizado virtualizado.</p>

        <h3>Crear carpetas y sesiones</h3>
        <ul>
          <li><strong>Nueva carpeta:</strong> pulsa el icono de carpeta en la cabecera lateral o haz clic derecho sobre cualquier carpeta existente para crear una subcarpeta anidada.</li>
          <li><strong>Nueva sesión de transferencia (SFTP / FTP / FTPS):</strong> configura protocolo, host, puerto, modo de autenticación, directorio remoto inicial, directorio local inicial, <strong>Modo Pasivo (PASV)</strong> y la opción de aceptar certificados TLS autofirmados (manteniendo la verificación criptográfica del handshake TLS 1.2/1.3).</li>
          <li><strong>Nuevo terminal SSH / Terminal Local:</strong> crea conexiones <strong>SSH remotas</strong> (con directorio inicial opcional y ajuste de <em>keepalive</em> propio o heredado de Ajustes) o <strong>Terminales Locales</strong> (MSYS2 Linux, WSL, Git Bash, PowerShell, CMD, Bash, Zsh, Fish o ejecutable personalizado).</li>
          <li><strong>Colores personalizados de icono:</strong> tanto carpetas como sesiones admiten <strong>10 colores</strong> para diferenciar visualmente entornos (por ejemplo, rojo para Producción, ámbar para Preproducción, azul para Desarrollo).</li>
        </ul>

        {{capture:session-modal|Modal de creación y edición de sesiones: configuración de protocolo, servidor, rutas iniciales, color de icono y modo de autenticación.}}

        <h3>Búsqueda avanzada e indicadores en vivo</h3>
        <ul>
          <li><strong>Buscador del árbol:</strong> filtra en tiempo real por <strong>nombre de sesión, host, usuario, protocolo y ruta de carpeta</strong>, desplegando automáticamente la jerarquía coincidente.</li>
          <li><strong>Indicadores de sesiones activas:</strong> las sesiones abiertas muestran un punto de estado en vivo; si tienes varias pestañas de una misma sesión, aparece una insignia <code>×N</code>; y si una carpeta está plegada pero contiene sesiones activas, también muestra un indicador luminoso.</li>
        </ul>

        <h3>Mover, clonar y acciones en bloque</h3>
        <ul>
          <li><strong>Arrastrar y soltar (Drag &amp; Drop):</strong> arrastra sesiones o carpetas (de una en una o en grupo) para reordenarlas, meterlas en otra carpeta o llevarlas a la zona superior para moverlas a la raíz.</li>
          <li><strong>Selección múltiple:</strong> mantén pulsado <kbd>Ctrl</kbd> para elegir elementos individuales o <kbd>Shift</kbd> para seleccionar un rango continuo.</li>
          <li><strong>Menú contextual (clic derecho):</strong> incluye <em>Conectar</em>, <em>Duplicar pestaña</em> (si ya está abierta), <em>Editar</em>, <em>Clonar conexión</em> (o <em>Clonar sesiones seleccionadas</em> en bloque), <em>Mover a carpeta…</em>, <em>Color de icono</em> y <em>Eliminar</em>.</li>
          <li><strong>Borrado seguro de carpetas:</strong> al eliminar una carpeta puedes elegir si su contenido sube un nivel (opción por defecto, para no perder nada) o si deseas borrar también todas sus subcarpetas y sesiones.</li>
        </ul>
      `,
    },
    {
      id: 'credentials',
      title: 'Gestor de credenciales y autenticación',
      html: `
        <p>CD Remote separa con claridad la identidad de acceso de la definición del servidor, permitiéndote elegir el nivel de reutilización y seguridad adecuado para cada caso. Todos los secretos se cifran localmente con <strong>AES-256-GCM</strong> y nonce aleatorio único por registro.</p>

        {{capture:credentials-manager|Gestor de Credenciales reutilizables: administra usuarios, contraseñas, claves SSH, Agente SSH y certificados cliente desde un solo lugar.}}

        <h3>Los 3 modos de credencial en una sesión</h3>
        <ol>
          <li><strong>Credencial reutilizable (recomendado):</strong> créala una vez desde el icono de llave de la barra superior y vincúlala a todos los servidores que la compartan. Cuando rotes una contraseña o renueves una clave SSH en el gestor, <strong>todas las sesiones vinculadas se actualizarán automáticamente</strong>.</li>
          <li><strong>Manual (exclusiva de la sesión):</strong> define usuario y secreto solo para esa sesión. En autenticación por contraseña puedes desmarcar <em>«Guardar contraseña cifrada en la bóveda»</em> para recordar solo el usuario y escribir la contraseña cada vez. Si luego quieres reutilizarla en otros servidores, pulsa <strong>«Guardar como credencial reutilizable»</strong> para promoverla al gestor con un clic.</li>
          <li><strong>Sin credencial / Conexión anónima:</strong> al conectar se abrirá un diálogo temporal para introducir usuario y contraseña (sin guardarlos en disco), o podrás marcar <em>Conectar de forma anónima</em> en servidores FTP públicos.</li>
        </ol>

        <h3>Los 4 métodos de autenticación soportados</h3>
        <ul>
          <li><strong>Usuario y contraseña:</strong> autenticación estándar para FTP, FTPS, SFTP y SSH (en SSH/SFTP soporta tanto <code>keyboard-interactive</code> como <code>password</code>).</li>
          <li><strong>Clave privada SSH (OpenSSH / PEM):</strong> pega el contenido de la clave o cárgala desde archivo con <em>Cargar archivo de clave</em>, indicando opcionalmente su <em>passphrase</em>.</li>
          <li><strong>Agente SSH del sistema:</strong> delega la firma criptográfica al agente activo de tu sistema operativo sin almacenar claves privadas en la bóveda:
            <ul>
              <li><strong>Linux y macOS:</strong> usa automáticamente <code>SSH_AUTH_SOCK</code>.</li>
              <li><strong>Windows:</strong> conecta con el Named Pipe nativo de <strong>OpenSSH Authentication Agent</strong> (<code>\\\\.\\pipe\\openssh-ssh-agent</code>) y, si no está disponible, hace respaldo automático sobre <strong>Pageant</strong>.</li>
            </ul>
          </li>
          <li><strong>Certificado cliente TLS (mTLS para FTPS):</strong> pensado para servidores FTPS corporativos que exigen autenticación mutua. Admite certificado cliente PEM, clave privada PEM y contraseña FTP opcional, todo cifrado dentro de la bóveda.</li>
        </ul>

        <div class="callout">
          <strong>¿Usas claves <code>.ppk</code> de PuTTY?</strong>
          CD Remote utiliza el formato estándar OpenSSH / PEM. Si tienes una clave antigua <code>.ppk</code>, ábrela en <strong>PuTTYgen</strong> y elige <em>Conversions → Export OpenSSH key</em> antes de cargarla en CD Remote.
        </div>
      `,
    },
    {
      id: 'file-explorer',
      title: 'Explorador de archivos (FTP, FTPS y SFTP)',
      html: `
        <p>Al conectar a cualquier sesión <strong>SFTP</strong>, <strong>FTP</strong> o <strong>FTPS</strong> se abre un espacio de trabajo en doble panel diseñado para mover miles de archivos con la misma agilidad de teclado que los clientes clásicos.</p>

        {{capture:transfer-workspace|Espacio de trabajo de transferencia: Explorador Local (izquierda) y Explorador Remoto (derecha) con breadcrumbs, árbol de directorios, Consola (abajo izquierda) y Cola de transferencias (abajo derecha).}}

        <h3>Navegación en ambos paneles</h3>
        <ul>
          <li><strong>Barra de ruta (Breadcrumbs) e historial:</strong> haz clic en cualquier nivel de la ruta para saltar a él, edita la ruta directamente (ej. <code>/var/www/html</code>), retrocede o avanza con <kbd>Alt</kbd>+<kbd>←</kbd> / <kbd>Alt</kbd>+<kbd>→</kbd> y copia la ruta actual con un clic.</li>
          <li><strong>Árbol de directorios opcional:</strong> cada panel (Local y Remoto) incluye un botón para mostrar u ocultar un árbol lateral de carpetas.</li>
          <li><strong>Filtro rápido en tiempo real (<kbd>Ctrl</kbd>+<kbd>F</kbd>):</strong> filtra al instante la lista visible sin volver a consultar el servidor.</li>
          <li><strong>Archivos ocultos por panel:</strong> ocultos por defecto para mantener la vista despejada (detecta archivos que empiezan por <code>.</code> en Unix/remoto y el atributo <code>HIDDEN</code> en Windows). Usa el icono del ojo en cada panel para mostrarlos u ocultarlos.</li>
          <li><strong>Rutas de red UNC en Windows:</strong> el Explorador Local soporta rutas compartidas como <code>\\\\servidor\\recurso</code>.</li>
          <li><strong>Salto en 1 clic a SSH:</strong> en cualquier pestaña SFTP, el botón <strong>Abrir terminal SSH</strong> de la cabecera abre una consola SSH conectada al mismo servidor y situada en la carpeta remota actual.</li>
        </ul>

        <h3>Rendimiento y navegación por teclado estilo FileZilla</h3>
        <p>Las tablas virtualizadas muestran con fluidez directorios con <strong>más de 10.000 archivos</strong> y se pueden controlar por completo con el teclado:</p>
        <ul>
          <li><strong>Desplazamiento y selección:</strong> <kbd>↑</kbd>/<kbd>↓</kbd>, <kbd>Inicio</kbd>/<kbd>Fin</kbd>, <kbd>Shift</kbd>+<kbd>↑/↓</kbd> (selección en rango), <kbd>Ctrl</kbd>+<kbd>↑/↓</kbd> (mover foco sin perder la selección actual), <kbd>Ctrl</kbd>+<kbd>Espacio</kbd> (marcar/desmarcar elemento) y <kbd>Ctrl</kbd>+<kbd>A</kbd> (seleccionar todo).</li>
          <li><strong>Búsqueda al escribir (<em>type-ahead</em>):</strong> escribe las primeras letras de un archivo o carpeta para saltar directamente a él; pulsa la misma letra repetidamente para rotar entre coincidencias.</li>
          <li><strong>Acciones directas:</strong> <kbd>Intro</kbd> abre una carpeta o inicia la transferencia de los archivos seleccionados; <kbd>Retroceso</kbd> sube al directorio padre; <kbd>F5</kbd> actualiza; <kbd>F2</kbd> renombra; <kbd>Supr</kbd> elimina; <kbd>F6</kbd> <strong>mueve</strong> archivos/carpetas entre panel Local y Remoto (borrando el origen solo tras confirmar que la transferencia terminó sin errores).</li>
        </ul>

        <h3>Arrastrar y soltar, menú contextual y permisos POSIX (<code>chmod</code>)</h3>
        <ul>
          <li><strong>Drag &amp; Drop total:</strong> arrastra archivos o carpetas completas entre el panel Local y el Remoto, o suéltalos directamente <strong>desde el Explorador de Windows, Finder o tu gestor de archivos de Linux</strong> sobre el panel remoto.</li>
          <li><strong>Borrado recursivo seguro:</strong> al eliminar carpetas no vacías en SFTP/FTP/FTPS, CD Remote realiza un borrado recursivo controlado <strong>sin seguir enlaces simbólicos (symlinks)</strong> para evitar borrados accidentales fuera de la carpeta.</li>
          <li><strong>Propiedades y permisos POSIX (<kbd>Alt</kbd>+<kbd>Intro</kbd>):</strong> funciona tanto sobre un archivo individual como sobre una <strong>selección múltiple</strong>. Permite marcar visualmente permisos de Lectura, Escritura y Ejecución para Propietario, Grupo y Otros, o introducir directamente el modo octal (ej. <code>755</code> o <code>644</code>).</li>
        </ul>

        {{capture:chmod-modal|Ventana de Propiedades y permisos POSIX (Alt+Enter): modifica permisos individuales o en lote mediante casillas RWX o notación octal.}}
      `,
    },
    {
      id: 'remote-editor',
      title: 'Edición de archivos remotos (Modo Dual)',
      html: `
        <p>No necesitas descargar manualmente un archivo, editarlo y volver a subirlo. CD Remote ofrece <strong>dos modos complementarios de edición remota</strong> adaptados a cada flujo de trabajo:</p>

        <h3>1. Editor integrado (CodeMirror 6)</h3>
        <p>Haz <strong>doble clic</strong> sobre un archivo remoto (o clic derecho → <em>Editar / Previsualizar</em>) para abrirlo al instante dentro de la aplicación:</p>
        <ul>
          <li><strong>29 lenguajes con resaltado de sintaxis:</strong> autodetección por nombre o extensión + selector manual en la cabecera (<em>Plain Text, Shell/Bash, INI/Conf/Env, Nginx, TOML, Dockerfile, PowerShell, JSON, YAML, XML, HTML, CSS, JavaScript, JSX, TypeScript, TSX, PHP, Python, Rust, Go, SQL, Markdown, C, C++, Java, C#, Ruby, Lua y Diff/Patch</em>).</li>
          <li><strong>Funciones de edición:</strong> numeración de líneas, emparejamiento de corchetes, buscador integrado, botón para <strong>maximizar</strong> la ventana del editor y aviso si intentas cerrar con cambios sin guardar.</li>
          <li><strong>Guardado directo:</strong> pulsa <kbd>Ctrl</kbd>+<kbd>S</kbd> (o <kbd>Cmd</kbd>+<kbd>S</kbd> en macOS) para subir los cambios directamente al servidor.</li>
          <li><strong>Protecciones integradas:</strong> límite de seguridad de <strong>2 MiB</strong> y rechazo automático de archivos binarios (bytes NUL) o no válidos en UTF-8 para evitar corromper ficheros.</li>
        </ul>

        {{capture:remote-editor|Editor remoto integrado basado en CodeMirror 6 con resaltado de sintaxis para 29 lenguajes, selector manual y guardado directo al servidor con Ctrl+S.}}

        <h3>2. Abrir en editor externo (auto-subida al guardar)</h3>
        <p>Si prefieres trabajar con tu editor habitual (<strong>VS Code, Notepad++, Sublime Text, Vim</strong>, etc.), haz clic derecho sobre el archivo remoto y elige <strong>Abrir en editor externo</strong>:</p>
        <ol>
          <li>CD Remote descarga una copia temporal en un directorio de caché aislado y restringido a tu usuario (<code>cd-remote-edit</code>, permisos <code>0700</code>/<code>0600</code> en Unix).</li>
          <li>Abre el archivo con el comando configurado en <em>Ajustes → General → Editor externo</em> (o con el editor seguro predeterminado de tu SO: <code>notepad.exe</code> en Windows, <code>open -t</code> en macOS o <code>xdg-open</code> en Linux).</li>
          <li>Un vigilante en segundo plano calcula el hash <strong>SHA-256 en streaming</strong> cada segundo (con <em>debounce</em> de 300 ms): <strong>cada vez que guardas en tu editor externo, CD Remote sube automáticamente la nueva versión al servidor</strong> y limpia el archivo temporal al cerrar la sesión.</li>
        </ol>

        <div class="callout tip">
          <strong>Configuración flexible por equipo y límite de tamaño</strong>
          <ul>
            <li>El comando del editor externo se guarda <strong>por dispositivo</strong> en <code>vault_config.json</code> (no viaja dentro de la bóveda portable, así cada PC puede usar su propia ruta). Admite comillas y el marcador opcional <code>{file}</code> (ej. <code>code --wait "{file}"</code> o <code>wt vim {file}</code>).</li>
            <li>El tamaño máximo para edición externa es configurable entre <strong>1 y 100 MiB</strong> en <em>Ajustes → General</em> (por defecto <strong>10 MiB</strong>, con aviso de confirmación adicional para archivos mayores de 10 MiB).</li>
          </ul>
        </div>
      `,
    },
    {
      id: 'queue-console',
      title: 'Cola de transferencias, conflictos y consola',
      html: `
        <p>Debajo de los exploradores de archivos tienes dos paneles plegables que te dan control total sobre lo que ocurre en segundo plano: la <strong>Consola</strong> (<kbd>Ctrl</kbd>+<kbd>2</kbd>) y la <strong>Cola de Transferencias</strong> (<kbd>Ctrl</kbd>+<kbd>3</kbd>).</p>

        <h3>Cola de transferencias asíncrona</h3>
        <ul>
          <li><strong>Carpetas recursivas y progreso en vivo:</strong> gestiona archivos sueltos o carpetas completas (hasta 64 niveles y 50.000 elementos, omitiendo symlinks), mostrando dirección, progreso porcentual, velocidad actual y tiempo restante estimado (ETA). Las transferencias más recientes aparecen primero.</li>
          <li><strong>Pausa y reanudación a nivel de byte:</strong> pausa archivos grandes y reanúdalos exactamente donde se quedaron (mediante <em>seek</em> en SFTP o comando <code>REST</code> en FTP, con validación del tamaño en destino y respaldo automático si el servidor no lo soporta).</li>
          <li><strong>Estados claros e insignia de Mover:</strong> <code>En cola</code>, <code>Transfiriendo</code>, <code>Pausada</code>, <code>Conflicto</code>, <code>Completada</code>, <code>Omitida</code>, <code>Fallida</code> y <code>Cancelada</code>, además de una insignia <strong>Mover</strong> cuando la tarea proviene de <kbd>F6</kbd>.</li>
          <li><strong>Filtros, controles globales y teclado:</strong> filtra por <em>Todas</em>, <em>En curso</em>, <em>Completadas</em> y <em>Fallidas</em> (con botón <em>Reintentar</em>); pausa todo, reanuda todo, cancela todo o limpia finalizadas. Soporta navegación completa por teclado (<kbd>↑/↓</kbd>, <kbd>Shift</kbd>+<kbd>↑/↓</kbd>, <kbd>Inicio/Fin</kbd>, <kbd>Ctrl</kbd>+<kbd>A</kbd>, <kbd>Ctrl</kbd>+<kbd>Espacio</kbd>, <kbd>Supr</kbd>) y menú contextual con clic derecho.</li>
          <li><strong>Concurrencia y ancho de banda:</strong> configura de 1 a 20 transferencias simultáneas (defecto: 3) y límites globales de velocidad de subida/bajada en KB/s desde <em>Ajustes → General</em>.</li>
        </ul>

        <h3>Resolución de conflictos</h3>
        <p>Si el archivo de destino ya existe, CD Remote detiene esa entrada y muestra una ventana comparando el tamaño y la fecha de modificación de origen y destino con cuatro acciones:</p>

        {{capture:conflict-modal|Diálogo de resolución de conflictos: compara tamaño y fecha de origen y destino y elige entre Sobrescribir, Sobrescribir si es más reciente o distinto tamaño, Omitir o Renombrar automáticamente.}}

        <ul>
          <li><strong>Sobrescribir:</strong> reemplaza el archivo existente.</li>
          <li><strong>Sobrescribir si es más reciente o distinto tamaño:</strong> ideal para actualizar despliegues evitando reenviar archivos idénticos.</li>
          <li><strong>Omitir (Saltar):</strong> conserva intacto el archivo de destino y marca la tarea como <em>Omitida</em>.</li>
          <li><strong>Renombrar automáticamente:</strong> guarda el nuevo archivo añadiendo un sufijo numérico (ej. <code>informe (1).pdf</code>).</li>
          <li>Activa <strong>«Aplicar esta acción al resto de conflictos»</strong> si estás subiendo una carpeta grande y quieres aplicar la misma regla a todos los conflictos restantes.</li>
        </ul>

        <h3>Consola y registro de sesión (<kbd>Ctrl</kbd>+<kbd>2</kbd>)</h3>
        <ul>
          <li>Registra con marca de tiempo y colores cada comando, respuesta del servidor, evento informativo y error.</li>
          <li><strong>En FTP y FTPS:</strong> incluye una caja inferior con historial (<kbd>↑</kbd>/<kbd>↓</kbd>) para enviar <strong>comandos FTP en crudo</strong> (por ejemplo <code>SYST</code>, <code>FEAT</code>, <code>STAT</code> o <code>SITE CHMOD 755 script.sh</code>). Por seguridad, comandos sensibles como <code>PASS</code>, <code>ACCT</code> y <code>ADAT</code> se ocultan automáticamente del registro y del historial.</li>
          <li><strong>En SFTP:</strong> actúa como registro en vivo de la actividad SFTP (el envío de comandos FTP en crudo permanece deshabilitado al ser un protocolo binario sobre SSH).</li>
        </ul>
      `,
    },
    {
      id: 'ssh-terminal',
      title: 'Terminal SSH, Terminal Local y Panel SFTP',
      html: `
        <p>CD Remote integra un emulador de terminal moderno basado en <code>@xterm/xterm</code> con 5.000 líneas de historial, soporte completo ANSI/256 colores, enlaces <code>http/https</code> clicables y sincronización directa con SFTP.</p>

        {{capture:ssh-sftp-sidebar|Terminal SSH activo junto al Panel SFTP intercambiable en la barra lateral izquierda con la opción "Follow terminal folder" sincronizando la carpeta actual automáticamente.}}

        <h3>Funciones clave del terminal SSH y Local</h3>
        <ul>
          <li><strong>Copiar, pegar y protección multilínea:</strong> usa <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>C</kbd> / <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>V</kbd>, activa <em>Copiar al seleccionar</em> o configura el <strong>pegado con ratón</strong> en <em>Ajustes → Terminal SSH</em> (<strong>botón derecho</strong> por defecto, <strong>botón central</strong> o <strong>desactivado</strong>). Al pegar varias líneas aparece siempre un <strong>diálogo de confirmación con vista previa y contador de líneas</strong> para evitar ejecutar comandos por accidente.</li>
          <li><strong>Zoom por pestaña y búsqueda interna:</strong> ajusta el tamaño de fuente de cada terminal al vuelo con <kbd>Ctrl</kbd>+Rueda del ratón (<code>8–36 px</code>) y restáuralo con <kbd>Ctrl</kbd>+<kbd>0</kbd>. Pulsa <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>F</kbd> para buscar en todo el historial con soporte de mayúsculas/minúsculas (<code>Aa</code>), expresiones regulares (<code>.*</code>), <kbd>Intro</kbd> (siguiente) y <kbd>Shift</kbd>+<kbd>Intro</kbd> (anterior).</li>
          <li><strong>Grabación de logs limpios:</strong> el botón <strong>Log</strong> de la cabecera guarda toda la salida de la sesión en un archivo <code>.log</code>/<code>.txt</code> eliminando automáticamente las secuencias de escape ANSI para que el texto quede limpio y legible.</li>
          <li><strong>Keepalive y reconexión no destructiva (<kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>R</kbd>):</strong> configura un intervalo de <em>keepalive</em> SSH global (defecto <code>30 s</code>) o por sesión para evitar cortes por inactividad. Si la red cae, aparece un banner superior no destructivo que conserva todo tu historial: pulsa <strong>Reconectar</strong> (<kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>R</kbd> o <kbd>R</kbd>) para restablecer la sesión y resincronizar automáticamente el panel SFTP lateral (o <kbd>Intro</kbd> para cerrar la pestaña).</li>
          <li><strong>Compatibilidad con firewalls y appliances (ej. F5):</strong> negocia <code>keyboard-interactive</code> antes que <code>password</code>, muestra un modal interactivo ante avisos legales <code>(yes/no)</code> (recordando tu aceptación por <code>host:puerto</code> mientras el texto no cambie) e incluye algoritmos de respaldo de baja prioridad para equipos antiguos.</li>
        </ul>

        <h3>Panel SFTP integrado en la barra lateral</h3>
        <p>Mientras trabajas en un terminal SSH, pulsa <strong>Panel SFTP</strong> en la cabecera (o cambia la pestaña superior de la barra lateral de <em>Sesiones</em> a <em>SFTP</em>) para explorar los archivos del servidor sin salir de la consola:</p>
        <ul>
          <li><strong>Seguir carpeta del terminal (<em>Follow terminal folder</em>):</strong> cada vez que ejecutes <code>cd /otra/ruta</code> en el terminal, el explorador SFTP lateral cambiará automáticamente a esa carpeta (también cuenta con un botón manual de sincronización).</li>
          <li><strong>Acciones directas:</strong> arrastra archivos desde tu equipo para subirlos, descarga eligiendo carpeta local (recuerda tu última carpeta), edita con el editor integrado o externo, crea carpetas, renombra, cambia permisos (<code>chmod</code>), elimina o pulsa <strong>Abrir SFTP</strong> para lanzar una pestaña SFTP completa de doble panel en ese mismo directorio.</li>
        </ul>

        <h3>Terminal Local y Terminal Linux integrada (MSYS2 en Windows)</h3>
        <p>Al crear una sesión de <strong>Terminal Local</strong>, CD Remote detecta automáticamente los shells instalados en tu sistema:</p>
        <ul>
          <li><strong>Windows:</strong> distribuciones <strong>WSL</strong> (por defecto e individuales), <strong>Terminal Linux integrada (MSYS2 Bash)</strong>, Git Bash, PowerShell 7 (<code>pwsh</code>), Windows PowerShell, Símbolo del sistema (<code>cmd.exe</code>) o ruta de ejecutable personalizada.</li>
          <li><strong>Linux y macOS:</strong> tu <code>$SHELL</code> predeterminado, Bash, Zsh, Fish, <code>/bin/sh</code> o ruta personalizada.</li>
        </ul>
        <p>En Windows, si eliges <strong>Terminal Linux (MSYS2)</strong> y aún no está instalada, puedes instalarla directamente desde el modal de sesión mediante descarga HTTPS verificada por <strong>SHA-256</strong> o importando un archivo offline (<code>.sfx.exe</code>, <code>.zip</code>, <code>.tar.xz</code>, <code>.tar.zst</code>, <code>.tar.gz</code>). Tendrás <code>bash</code>, <code>curl</code>, <code>grep</code>, <code>awk</code>, <code>sed</code>, <code>tar</code> y alias cómodos (<code>ll</code>, <code>la</code>, colores) sin necesidad de configurar WSL, y también podrás desinstalarla en cualquier momento desde el mismo modal.</p>

        {{capture:msys2-local-terminal|Terminal Local en Windows con detección automática de shells y soporte integrado para el entorno Linux MSYS2 Bash.}}
      `,
    },
    {
      id: 'tabs-windows-split',
      title: 'Pestañas, ventanas independientes y Vista Dividida',
      html: `
        <p>CD Remote te permite trabajar con tantas sesiones simultáneas como necesites, combinando terminales SSH, terminales locales y sesiones SFTP/FTP en pestañas, vistas divididas o ventanas separadas para varios monitores.</p>

        <h3>Gestión avanzada de pestañas</h3>
        <ul>
          <li><strong>Cambiar y reordenar:</strong> usa <kbd>Ctrl</kbd>+<kbd>Tab</kbd> y <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Tab</kbd> (incluso con el foco dentro del terminal) o arrastra cualquier pestaña horizontalmente para recolocarla.</li>
          <li><strong>Menú contextual de pestaña (clic derecho):</strong> permite <em>Renombrar pestaña</em> (etiqueta temporal para distinguir dos consolas en el mismo servidor), <em>Duplicar pestaña</em> (<kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>D</kbd>), <em>Separar en nueva ventana</em>, <em>Cerrar pestaña</em> y <em>Cerrar otras pestañas</em>.</li>
          <li><strong>Control de duplicados y desbordamiento <code>+N</code>:</strong> en <em>Ajustes → General → Sesiones y pestañas</em> puedes definir qué ocurre al abrir una sesión que ya tiene pestaña abierta (<em>Preguntar</em>, <em>Activar existente</em> o <em>Abrir duplicado</em>), si pedir confirmación al pulsar <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>D</kbd> y si mostrar el desplegable <code>+N</code> cuando hay muchas pestañas abiertas.</li>
        </ul>

        <h3>Vista Dividida (Split View)</h3>
        <p>En la esquina superior derecha de la barra de pestañas puedes alternar entre <strong>Vista simple</strong>, <strong>Dividir lado a lado</strong> (horizontal) y <strong>Dividir arriba y abajo</strong> (vertical). Arrastra el separador central (entre 20% y 80%) para repartir el espacio a tu gusto; el panel con foco recibe los atajos y el Drag &amp; Drop del sistema operativo.</p>

        {{capture:split-view|Vista Dividida (Split View): combina un explorador SFTP y un terminal SSH (o dos terminales) lado a lado en la misma ventana con separador redimensionable.}}

        <h3>Ventanas independientes (Detach / Dock)</h3>
        <p>Ideal si trabajas con <strong>dos o más monitores</strong>:</p>
        <ul>
          <li><strong>Cómo separar una pestaña:</strong> haz clic derecho en la pestaña → <em>Separar en nueva ventana</em>, o simplemente <strong>arrastra la pestaña hacia abajo</strong> sacándola de la barra superior.</li>
          <li><strong>Estado vivo sin reconexiones:</strong> la ventana separada conserva intactas las conexiones SSH/PTY/SFTP/FTP activas, la captura del historial visible del terminal, el nivel de zoom de fuente, las rutas abiertas y su panel lateral SFTP.</li>
          <li><strong>Volver a acoplar:</strong> pulsa el botón <strong>Acoplar a la ventana principal (Dock to main window)</strong> en la barra superior de la ventana separada para devolverla como pestaña sin interrumpir la sesión.</li>
          <li><strong>Bloqueo sincronizado:</strong> si bloqueas la bóveda (Modo A), todas las ventanas independientes se bloquean de forma inmediata y sincronizada.</li>
        </ul>

        {{capture:detached-window|Pestaña desacoplada en ventana independiente manteniendo la sesión activa, con el botón "Dock to main window" para reacoplarla sin reconectar.}}
      `,
    },
    {
      id: 'import-export',
      title: 'Importar, exportar y migrar desde otros clientes',
      html: `
        <p>Desde el icono <strong>Importar / Exportar</strong> (<code>⇄</code>) de la barra superior puedes crear copias de seguridad cifradas portables, restaurar tu bóveda de forma guiada o migrar sesiones desde otros clientes populares.</p>

        <h3>1. Exportar respaldo cifrado de CD Remote (<code>.json</code>)</h3>
        <ol>
          <li>Abre la pestaña <strong>Exportar</strong>.</li>
          <li>Elige si deseas incluir <strong>nombres de usuario</strong> y si deseas incluir <strong>contraseñas, claves privadas SSH y certificados mTLS</strong>.</li>
          <li>Si incluyes secretos, define una <strong>contraseña dedicada de cifrado</strong> (independiente de tu contraseña maestra local, con medidor de fortaleza). Todos los secretos se cifran con <strong>Argon2id + AES-256-GCM</strong> antes de escribirse en el archivo <code>cd-remote-backup-YYYY-MM-DD.json</code>.</li>
        </ol>

        {{capture:backup-export|Pestaña Exportar: crea copias de seguridad en JSON eligiendo si incluir credenciales cifradas con una contraseña dedicada.}}

        <h3>2. Restauración guiada de un respaldo nativo (<code>.json</code>)</h3>
        <p>En la pestaña <strong>Importar</strong> selecciona tu archivo <code>.json</code> (hasta 50 MiB). Si está cifrado, introduce su contraseña de exportación. CD Remote te mostrará un <strong>resumen post-descifrado</strong> (cantidad de carpetas, credenciales, sesiones e indicador de cifrado) y te permitirá elegir el <strong>Modo de restauración</strong>:</p>
        <ul>
          <li><strong>Combinar con la bóveda actual (Merge):</strong> añade los elementos del respaldo con detección automática de conflictos y acciones individuales o masivas (<em>Importar como nuevo</em>, <em>Sobrescribir existente</em> u <em>Omitir</em>).</li>
          <li><strong>Reemplazar bóveda actual (Replace):</strong> sustituye atómicamente carpetas, credenciales y sesiones por el contenido del respaldo (requiere casilla de confirmación explícita), <strong>conservando intactos tu contraseña maestra, clave de recuperación, hosts conocidos y ajustes de la app</strong>.</li>
        </ul>

        {{capture:backup-restore-summary|Restauración guiada de backup JSON: resumen de elementos descifrados, selector de modo Combinar vs. Reemplazar bóveda y control de conflictos.}}

        <h3>3. Migrar desde FileZilla, WinSCP, OpenSSH, PuTTY, MobaXterm y Devolutions RDM</h3>
        <p>En la misma pestaña <strong>Importar</strong>, CD Remote detecta automáticamente archivos exportados desde <strong>6 clientes externos</strong>:</p>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Cliente origen</th><th>Archivo / Formato</th><th>Cómo exportarlo</th><th>Carpeta raíz por defecto</th></tr>
            </thead>
            <tbody>
              <tr><td><strong>FileZilla</strong></td><td><code>sitemanager.xml</code></td><td><em>Archivo → Exportar → Exportar entradas del Gestor de sitios</em></td><td><code>FileZilla_Import</code></td></tr>
              <tr><td><strong>WinSCP</strong></td><td><code>WinSCP.ini</code></td><td><em>Herramientas → Exportar/Hacer copia de seguridad de la configuración</em></td><td><code>WinSCP_Import</code></td></tr>
              <tr><td><strong>OpenSSH</strong></td><td><code>~/.ssh/config</code></td><td>Selecciona el archivo directamente (filtro <em>Todos los archivos</em>)</td><td><code>OpenSSH_Import</code></td></tr>
              <tr><td><strong>PuTTY</strong></td><td><code>.reg</code></td><td>Exporta <code>HKCU\\Software\\SimonTatham\\PuTTY\\Sessions</code> desde <code>regedit</code></td><td><code>PuTTY_Import</code></td></tr>
              <tr><td><strong>MobaXterm</strong></td><td><code>.mxtsessions</code></td><td>Clic derecho en el panel de sesiones → <em>Export sessions to file</em></td><td><code>MobaXterm_Import</code></td></tr>
              <tr><td><strong>Devolutions RDM</strong></td><td><code>.rdm</code> (XML sin cifrar) o <code>.json</code></td><td><em>Archivo → Exportar → Exportar lista (.rdm)</em> sin cifrado, o <em>Exportar como JSON</em></td><td><code>RDM_Import</code></td></tr>
            </tbody>
          </table>
        </div>

        {{capture:import-external-preview|Vista previa de importación externa: carpeta raíz editable, aviso de protocolos omitidos y asignación flexible de credenciales por conexión o en lote.}}

        <ol>
          <li><strong>Carpeta raíz editable:</strong> personaliza el nombre de la carpeta donde se agrupará toda la jerarquía importada.</li>
          <li><strong>Protocolos omitidos:</strong> las sesiones de protocolos que CD Remote no gestiona (como RDP, VNC, Telnet o Navegador Web) se descartan limpiamente y se listan en un desplegable informativo.</li>
          <li><strong>Asignación flexible de credenciales:</strong> por cada conexión puedes elegir <em>Exclusiva</em> (autocompleta el usuario importado si existía), <em>Reutilizable</em> (eligiendo una existente o pulsando <strong>+ Nueva credencial reutilizable</strong> al vuelo) o <em>Sin credencial</em>. También puedes seleccionar una credencial reutilizable en la barra superior y pulsar <strong>Aplicar a todas</strong> en un solo clic.</li>
          <li>Pulsa <strong>Aplicar importación</strong> para guardar todo en una única transacción segura.</li>
        </ol>
      `,
    },
    {
      id: 'vaults-settings-security',
      title: 'Bóvedas, seguridad, ajustes y Hosts Conocidos',
      html: `
        <p>Pulsa el icono de engranaje (<code>⚙</code>) de la barra superior para abrir <strong>Ajustes</strong>, organizados en tres pestañas pensadas para adaptar la app a tu forma de trabajar.</p>

        <h3>Pestaña General y Apariencia</h3>
        <ul>
          <li><strong>Tema visual e idioma:</strong> elige entre tema <em>Claro</em>, <em>Oscuro</em> o <em>Sistema</em> (sincronizado con tu SO) y cambia entre los 5 idiomas (ES, EN, IT, FR, DE) al instante sin reiniciar.</li>
          <li><strong>Transferencias:</strong> concurrencia máxima (<code>1–20</code>, defecto <code>3</code>) y límites globales de velocidad de subida y bajada en KB/s (<code>0</code> = sin límite).</li>
          <li><strong>Editor externo:</strong> ruta o comando personalizado (con botón de examinar y marcador <code>{file}</code>) y tamaño máximo permitido entre <code>1</code> y <code>100 MiB</code> (defecto <code>10 MiB</code>).</li>
          <li><strong>Sesiones y pestañas:</strong> acción ante sesión ya abierta (<em>Preguntar</em> / <em>Activar existente</em> / <em>Abrir duplicado</em>), confirmación para <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>D</kbd> y visibilidad del desplegable <code>+N</code>.</li>
          <li><strong>Actualizaciones:</strong> activa o desactiva la comprobación automática al arranque. También puedes comprobar manualmente y abrir la descarga desde <em>Ayuda / Acerca de</em>.</li>
        </ul>

        {{capture:light-mode|Interfaz de CD Remote en Modo Claro: todos los paneles, árboles y tablas se adaptan limpiamente a entornos muy iluminados.}}

        <h3>Pestaña Terminal SSH</h3>
        <ul>
          <li><strong>Fuente y tamaño:</strong> compatible con cualquier fuente monoespaciada o <em>Nerd Font</em> instalada (tamaño base <code>10–28 px</code>, defecto <code>13 px</code>).</li>
          <li><strong>Interacción:</strong> <em>Copiar al seleccionar</em> y <strong>Pegado con ratón</strong> (<em>Botón derecho</em>, <em>Botón central</em> o <em>Desactivado</em>).</li>
          <li><strong>SSH Keepalive:</strong> intervalo global en segundos (<code>0–3600 s</code>, defecto <code>30 s</code>; <code>0</code> desactiva el envío).</li>
          <li><strong>10 esquemas de color + Personalizado:</strong> Oscuro, Claro, Dracula, Monokai, Nord, Solarized Oscuro, Solarized Claro, Gruvbox Dark, Tokyo Night, Retro Verde o colores personalizados de fondo, texto y cursor — <strong>independientes del tema Claro/Oscuro de la aplicación</strong> y con vista previa en vivo.</li>
        </ul>

        {{capture:settings-terminal-themes|Ajustes → Terminal SSH: personaliza fuente, pegado con ratón, keepalive y elige entre 10 esquemas de color o colores propios con vista previa en vivo.}}

        <h3>Pestaña Seguridad de la Bóveda, Multi-bóveda y Hosts Conocidos</h3>
        <ul>
          <li><strong>Gestión Multi-bóveda (<code>.cdrv</code> / <code>.db</code>):</strong> CD Remote usa SQLite en modo de diario <code>DELETE</code> (archivo único seguro para sincronización en nube o memorias USB). Desde aquí puedes ver y copiar la ruta activa, <strong>Abrir bóveda…</strong>, crear una <strong>Nueva bóveda…</strong>, <strong>Mover bóveda…</strong> (con opción de eliminar el archivo anterior), volver a la bóveda por defecto o alternar entre tus últimas <strong>10 bóvedas recientes</strong>. Si una bóveda externa se movió o desconectó al arrancar, aparecerá una pantalla guiada para localizarla, abrir otra reciente o volver a la predeterminada.</li>
          <li><strong>Modo de seguridad y contraseña maestra:</strong> migra de forma segura entre <em>Modo A (Contraseña Maestra)</em> y <em>Modo B (Cifrado Transparente)</em>, o cambia tu contraseña maestra manteniendo tus credenciales cifradas y tu clave de recuperación válida. <em>(Si abres una bóveda externa en Modo B, la app mostrará un aviso informativo).</em></li>
          <li><strong>Clave de recuperación de bóveda:</strong> en Modo A puedes comprobar si está configurada, generarla por primera vez (en bóvedas antiguas) o <strong>regenerarla</strong> en cualquier momento introduciendo tu contraseña maestra (lo que invalida la clave anterior).</li>
        </ul>

        {{capture:settings-security-vault|Ajustes → Seguridad de la Bóveda: gestión multi-bóveda, cambio de modo o contraseña maestra, clave de recuperación y gestor de Hosts Conocidos.}}

        <h4>Cómo recuperar tu bóveda si olvidas la contraseña maestra</h4>
        <p>En la pantalla de desbloqueo pulsa <strong>«¿Olvidaste la contraseña? Recuperar con clave de recuperación»</strong>, pega tu clave de 160 bits o pulsa <em>Cargar desde archivo .txt</em> para leer tu kit de emergencia y define una contraseña maestra nueva. Recuperarás acceso completo a todas tus credenciales sin perder nada.</p>

        {{capture:unlock-recovery|Pantalla de desbloqueo de bóveda con acceso directo al flujo de recuperación mediante Clave de recuperación o archivo .txt de emergencia.}}

        <h4>Hosts Conocidos (SSH / SFTP — TOFU)</h4>
        <p>La primera vez que te conectas a un servidor SSH o SFTP, CD Remote muestra su tipo de clave y su huella criptográfica <code>SHA-256</code>. Al pulsar <strong>Confiar y conectar</strong>, la huella queda guardada en tu bóveda. Si en el futuro la clave del servidor cambia, aparecerá una <strong>alerta roja de seguridad</strong> para protegerte frente a ataques <em>man-in-the-middle</em>. Desde <em>Ajustes → Seguridad de la Bóveda → Hosts conocidos</em> puedes inspeccionar o eliminar entradas antiguas (por ejemplo, tras reinstalar un servidor).</p>

        {{capture:tofu-host-key|Verificación de clave de host SSH/SFTP (TOFU): comprueba la huella SHA-256 del servidor antes de confiar y conectar.}}
      `,
    },
    {
      id: 'shortcuts-faq',
      title: 'Atajos de teclado y solución de problemas',
      html: `
        <h3>Referencia completa de atajos de teclado</h3>
        <p>En macOS, los atajos globales como <kbd>Ctrl</kbd>+<kbd>K</kbd> y <kbd>Ctrl</kbd>+<kbd>S</kbd> admiten también <kbd>Cmd</kbd> (<kbd>⌘</kbd>).</p>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Ámbito</th><th>Atajo</th><th>Acción</th></tr>
            </thead>
            <tbody>
              <tr><td><strong>Global</strong></td><td><kbd>Ctrl</kbd>+<kbd>K</kbd> / <kbd>Cmd</kbd>+<kbd>K</kbd></td><td>Abrir la Command Palette (funciona incluso dentro del terminal)</td></tr>
              <tr><td><strong>Global</strong></td><td><kbd>Ctrl</kbd>+<kbd>B</kbd></td><td>Mostrar u ocultar la barra lateral (Sesiones / SFTP)</td></tr>
              <tr><td><strong>Global</strong></td><td><kbd>Ctrl</kbd>+<kbd>1</kbd> / <kbd>2</kbd> / <kbd>3</kbd></td><td>Mostrar u ocultar Explorador Local / Consola / Cola (en pestañas de transferencia)</td></tr>
              <tr><td><strong>Global</strong></td><td><kbd>Ctrl</kbd>+<kbd>Tab</kbd> / <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Tab</kbd></td><td>Cambiar a la pestaña siguiente / anterior (funciona dentro del terminal)</td></tr>
              <tr><td><strong>Global</strong></td><td><kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>D</kbd></td><td>Duplicar la pestaña activa (confirmación opcional en Ajustes)</td></tr>
              <tr><td><strong>Explorador</strong></td><td><kbd>Ctrl</kbd>+<kbd>F</kbd></td><td>Filtro rápido en tiempo real en el panel activo</td></tr>
              <tr><td><strong>Explorador</strong></td><td><kbd>Alt</kbd>+<kbd>←</kbd> / <kbd>Alt</kbd>+<kbd>→</kbd></td><td>Navegar atrás / adelante en el historial de directorios</td></tr>
              <tr><td><strong>Explorador</strong></td><td><kbd>↑/↓</kbd>, <kbd>Inicio/Fin</kbd>, <kbd>Shift</kbd>+<kbd>↑/↓</kbd></td><td>Desplazarse y seleccionar rangos en la tabla de archivos</td></tr>
              <tr><td><strong>Explorador</strong></td><td><kbd>Ctrl</kbd>+<kbd>↑/↓</kbd> y <kbd>Ctrl</kbd>+<kbd>Espacio</kbd></td><td>Mover foco sin perder selección y alternar selección (estilo FileZilla)</td></tr>
              <tr><td><strong>Explorador</strong></td><td><kbd>Ctrl</kbd>+<kbd>A</kbd> / <em>Escribir letras</em></td><td>Seleccionar todo / Búsqueda incremental al escribir (<em>type-ahead</em>)</td></tr>
              <tr><td><strong>Explorador</strong></td><td><kbd>Intro</kbd> / <kbd>Retroceso</kbd></td><td>Abrir carpeta o transferir archivo(s) / Subir a la carpeta padre</td></tr>
              <tr><td><strong>Explorador</strong></td><td><kbd>F6</kbd></td><td>Mover archivos o carpetas seleccionados entre panel Local y Remoto</td></tr>
              <tr><td><strong>Explorador</strong></td><td><kbd>Alt</kbd>+<kbd>Intro</kbd></td><td>Abrir Propiedades / permisos POSIX (<code>chmod</code>, individual o múltiple)</td></tr>
              <tr><td><strong>Explorador</strong></td><td><kbd>F2</kbd> / <kbd>Supr</kbd> / <kbd>F5</kbd></td><td>Renombrar / Eliminar / Actualizar directorio activo</td></tr>
              <tr><td><strong>Editor remoto</strong></td><td><kbd>Ctrl</kbd>+<kbd>S</kbd> / <kbd>Cmd</kbd>+<kbd>S</kbd></td><td>Guardar y subir archivo directamente al servidor</td></tr>
              <tr><td><strong>Cola</strong></td><td><kbd>↑/↓</kbd>, <kbd>Shift</kbd>+<kbd>↑/↓</kbd>, <kbd>Ctrl</kbd>+<kbd>A</kbd>, <kbd>Supr</kbd></td><td>Navegar, seleccionar en bloque y eliminar entradas de la cola</td></tr>
              <tr><td><strong>Terminal</strong></td><td><kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>C</kbd> / <kbd>V</kbd></td><td>Copiar / Pegar en el terminal SSH o Local</td></tr>
              <tr><td><strong>Terminal</strong></td><td><kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>F</kbd></td><td>Buscar en el terminal (<kbd>Intro</kbd> siguiente, <kbd>Shift</kbd>+<kbd>Intro</kbd> anterior)</td></tr>
              <tr><td><strong>Terminal</strong></td><td><kbd>Ctrl</kbd>+Rueda / <kbd>Ctrl</kbd>+<kbd>0</kbd></td><td>Zoom de fuente del terminal activo (8–36 px) / restablecer tamaño</td></tr>
              <tr><td><strong>Terminal SSH</strong></td><td><kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>R</kbd> (o <kbd>R</kbd> / <kbd>Intro</kbd>)</td><td>Reconectar pestaña SSH desconectada (<kbd>R</kbd> reconectar / <kbd>Intro</kbd> cerrar)</td></tr>
            </tbody>
          </table>
        </div>

        <h3>Solución de problemas frecuentes (FAQ)</h3>
        <ul>
          <li><strong>He olvidado mi contraseña maestra:</strong> en la pantalla de desbloqueo pulsa <em>«¿Olvidaste la contraseña? Recuperar con clave de recuperación»</em>, introduce tu clave de 160 bits o carga tu archivo <code>.txt</code> de emergencia y establece una contraseña nueva. Sin la clave de recuperación, las credenciales cifradas no pueden recuperarse por diseño criptográfico local.</li>
          <li><strong>«¡ATENCIÓN: La clave de host ha cambiado!» en SSH/SFTP:</strong> si has reinstalado el servidor o regenerado sus claves SSH, entra en <em>Ajustes → Seguridad de la Bóveda → Hosts conocidos</em>, elimina la entrada de ese servidor y vuelve a conectar. Si no esperabas cambios en el servidor, consúltalo con tu administrador antes de aceptar.</li>
          <li><strong>El servidor SSH muestra un aviso legal <code>(yes/no)</code> al conectar:</strong> algunos firewalls y appliances corporativos lo exigen. CD Remote lo muestra en una ventana interactiva y recuerda tu aceptación para ese <code>host:puerto</code> mientras el texto del aviso no cambie.</li>
          <li><strong>No se encuentra mi bóveda externa al iniciar:</strong> si guardaste tu archivo <code>.cdrv</code> en un disco externo o carpeta sincronizada que no está montada, el diálogo de bóveda no encontrada te permite localizar el archivo en su nueva ruta, cambiar a una bóveda reciente o usar la bóveda predeterminada.</li>
          <li><strong>Mi archivo <code>.rdm</code> de Devolutions RDM es rechazado:</strong> los archivos <code>.rdm</code> cifrados no son legibles por terceros. Vuelve a exportar desde RDM sin marcar la opción de cifrado o exporta en formato <code>.json</code>.</li>
          <li><strong>Tengo una clave privada de PuTTY (<code>.ppk</code>):</strong> ábrela con PuTTYgen y expórtala como clave OpenSSH (<em>Conversions → Export OpenSSH key</em>) para usarla en CD Remote.</li>
          <li><strong>Error al listar o descargar ciertos archivos en Windows:</strong> por seguridad, Windows bloquea nombres con caracteres de control, espacios o puntos finales, flujos alternativos NTFS (<code>:</code>) y nombres reservados de dispositivo (<code>CON</code>, <code>PRN</code>, <code>AUX</code>, <code>NUL</code>, <code>COM1–9</code>, <code>LPT1–9</code>). Renombra el archivo en remoto antes de descargarlo a Windows.</li>
          <li><strong>Error de certificado TLS al conectar por FTPS:</strong> si tu servidor interno usa un certificado autofirmado, edita la sesión y activa <em>Aceptar certificados TLS autofirmados / no confiables</em>.</li>
          <li><strong>La conexión FTP conecta pero falla al listar archivos:</strong> verifica que el <strong>Modo Pasivo (PASV)</strong> esté activado en la configuración de la sesión (es el valor recomendado tras routers y cortafuegos).</li>
        </ul>
      `,
    },
  ],
};
