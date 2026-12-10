window.CD_MANUAL_LANGS = window.CD_MANUAL_LANGS || {};
window.CD_MANUAL_LANGS.es = {
  pageTitle: "CD Remote — Manual de Usuario Completo",
  badge: "Manual v1.5",
  tocTitle: "Índice de contenidos",
  heroEyebrow: "Guía completa de usuario",
  heroTitle: "Manual de Uso de CD Remote",
  heroSubtitle: "Aprende paso a paso a conectar con servidores remotos, transferir archivos con seguridad, usar el terminal SSH/Local, gestionar tu bóveda cifrada e importar tus sesiones desde MobaXterm o Devolutions RDM — sin necesidad de experiencia previa.",
  searchPlaceholder: "Buscar en el manual (ej. SFTP, MobaXterm, chmod, clave SSH)...",
  searchResults: "Mostrando {{count}} secciones que coinciden con tu búsqueda.",
  printTooltip: "Imprimir o guardar como PDF",
  themeTooltip: "Cambiar entre tema claro y oscuro",
  footerText: "CD Remote · Licencia MIT · Manual oficial de usuario",
  chapters: [
    {
      id: "intro",
      title: "Introducción y conceptos básicos",
      html: `
        <p><strong>CD Remote</strong> es una aplicación de escritorio gratuita y de código abierto (disponible para Windows, macOS y Linux) que te permite <strong>transferir archivos</strong> entre tu ordenador y servidores remotos, y <strong>controlar esos servidores o tu propio equipo mediante terminal de comandos</strong>. Funciona 100% en local: tus datos nunca salen de tu equipo ni requieren crear cuentas en la nube.</p>

        <h3>¿Qué significan los protocolos que soporta CD Remote?</h3>
        <p>Si nunca has usado una aplicación de este tipo, no te preocupes. Un <em>protocolo</em> es simplemente el "idioma" que usan tu ordenador y el servidor remoto para comunicarse:</p>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Protocolo</th><th>Puerto típico</th><th>¿Para qué sirve?</th><th>Seguridad</th></tr>
            </thead>
            <tbody>
              <tr><td><strong>SFTP</strong></td><td><code>22</code></td><td>Subir, descargar y gestionar archivos en servidores Linux/Unix modernos.</td><td><strong>Alta</strong> (todo viaja cifrado sobre SSH). Recomendado.</td></tr>
              <tr><td><strong>FTP</strong></td><td><code>21</code></td><td>Transferencia clásica de archivos en servidores antiguos o redes internas.</td><td><strong>Baja</strong> (usuario, contraseña y archivos viajan sin cifrar).</td></tr>
              <tr><td><strong>FTPS Explícito</strong></td><td><code>21</code></td><td>FTP moderno que activa cifrado TLS justo al conectar (<code>AUTH TLS</code>).</td><td><strong>Alta</strong> (cifrado TLS).</td></tr>
              <tr><td><strong>FTPS Implícito</strong></td><td><code>990</code></td><td>Variante de FTPS que exige cifrado TLS desde el primer paquete.</td><td><strong>Alta</strong> (cifrado TLS).</td></tr>
              <tr><td><strong>SSH</strong></td><td><code>22</code></td><td>Abrir una consola interactiva remota para ejecutar comandos en el servidor.</td><td><strong>Alta</strong> (cifrado SSH + verificación de clave de host).</td></tr>
              <tr><td><strong>Terminal Local</strong></td><td>—</td><td>Abrir una consola en tu propio ordenador (WSL, PowerShell, CMD, Git Bash, Bash, Zsh, Fish).</td><td>Local (sin red).</td></tr>
            </tbody>
          </table>
        </div>

        <h3>Glosario rápido para principiantes</h3>
        <ul>
          <li><strong>Host / Servidor:</strong> dirección del equipo al que conectas. Puede ser un dominio (ej. <code>servidor.ejemplo.com</code>) o una dirección IP (ej. <code>192.168.1.50</code>).</li>
          <li><strong>Puerto:</strong> número que identifica el servicio dentro del servidor (normalmente <code>22</code> para SSH/SFTP, <code>21</code> para FTP/FTPS Explícito y <code>990</code> para FTPS Implícito).</li>
          <li><strong>Modo Pasivo (PASV):</strong> opción de FTP/FTPS activada por defecto. Permite atravesar routers y cortafuegos domésticos o corporativos sin problemas.</li>
          <li><strong>Clave privada SSH:</strong> alternativa mucho más segura que una contraseña tradicional. Es un archivo de texto (formato OpenSSH o PEM) que demuestra tu identidad al servidor, y opcionalmente puede llevar una frase de paso (<em>passphrase</em>).</li>
          <li><strong>Bóveda cifrada:</strong> base de datos local (<code>cd-remote.db</code>) donde CD Remote guarda tus carpetas, sesiones y contraseñas cifradas con <strong>AES-256-GCM</strong>.</li>
        </ul>
      `
    },
    {
      id: "install",
      title: "Instalación y primer arranque",
      html: `
        <p>Descarga el instalador para tu sistema operativo desde la página de lanzamientos del proyecto.</p>
        <div class="callout">
          <strong>Aviso sobre instaladores sin firma comercial</strong>
          <ul>
            <li><strong>Windows:</strong> si aparece Windows SmartScreen, pulsa <em>Más información → Ejecutar de todas formas</em>.</li>
            <li><strong>macOS:</strong> si Gatekeeper bloquea la app, ejecuta <code>xattr -cr "/Applications/CD Remote.app"</code> en el Terminal o permítela en <em>Ajustes del Sistema → Privacidad y seguridad</em>.</li>
            <li><strong>Linux:</strong> instala el paquete <code>.deb</code>, <code>.rpm</code> o ejecuta el <code>.AppImage</code> con permiso de ejecución.</li>
          </ul>
        </div>

        <h3>Asistente de configuración inicial (Setup Wizard)</h3>
        <p>La primera vez que abras CD Remote aparecerá el asistente inicial con dos pestañas:</p>
        {{capture:setup|Asistente inicial de CD Remote: elección entre Modo A (Contraseña Maestra), Modo B (Cifrado Transparente) o restauración directa desde un respaldo JSON.}}

        <ol>
          <li><strong>Nueva bóveda:</strong> elige el idioma, el tema visual y el <strong>Modo de Seguridad</strong>:
            <ul>
              <li><strong>Modo A — Con Contraseña Maestra (recomendado):</strong> creas una contraseña (mínimo 4 caracteres; se recomienda una contraseña robusta). CD Remote deriva la clave en memoria mediante <strong>Argon2id</strong> y cifra tus secretos con <strong>AES-256-GCM</strong>. Te pedirá esta contraseña al iniciar y podrás bloquear la aplicación en cualquier momento con el icono del candado.</li>
              <li><strong>Modo B — Cifrado Transparente:</strong> no te pedirá contraseña al abrir la app. Genera automáticamente una clave aleatoria local. Es más cómodo en equipos personales, aunque cualquiera con acceso a tu sesión del sistema operativo podrá abrir la app.</li>
            </ul>
          </li>
          <li><strong>Desde respaldo JSON:</strong> si ya usabas CD Remote en otro ordenador, puedes seleccionar tu archivo de copia de seguridad <code>.json</code> aquí mismo para inicializar la bóveda y restaurar todas tus carpetas, credenciales y sesiones en un solo paso.</li>
        </ol>

        <div class="callout tip">
          <strong>¿Puedo cambiar de Modo A a Modo B (o viceversa) más adelante?</strong>
          Sí. Desde <em>Ajustes → Seguridad de la Bóveda</em> podrás migrar de un modo a otro o cambiar tu contraseña maestra en cualquier momento sin perder ningún dato.
        </div>
      `
    },
    {
      id: "interface",
      title: "Recorrido por la interfaz",
      html: `
        <p>Una vez desbloqueada la bóveda, verás el espacio de trabajo principal dividido en cuatro zonas claras:</p>
        {{capture:workspace|Vista principal de CD Remote: (1) Barra superior, (2) Barra de Conexión Rápida, (3) Barra lateral de sesiones y (4) Página de inicio con buscador y sesiones recientes.}}

        <ol>
          <li><strong>Barra superior (Toolbar):</strong>
            <ul>
              <li><strong>Panel lateral (<kbd>Ctrl</kbd>+<kbd>B</kbd>):</strong> muestra u oculta el árbol de sesiones (o el panel SFTP cuando estás en SSH).</li>
              <li><strong>Conexión rápida:</strong> muestra u oculta la barra de conexión inmediata.</li>
              <li><strong>Botones de paneles (solo visibles en pestañas de transferencia):</strong> activan o desactivan el <em>Panel Local</em> (<kbd>Ctrl</kbd>+<kbd>1</kbd>), la <em>Consola</em> (<kbd>Ctrl</kbd>+<kbd>2</kbd>) y la <em>Cola de Transferencias</em> (<kbd>Ctrl</kbd>+<kbd>3</kbd>).</li>
              <li><strong>Acciones a la derecha:</strong> <em>Gestor de Credenciales</em>, <em>Importar / Exportar</em>, <em>Ajustes</em>, <em>Bloquear Bóveda</em> (solo en Modo A) y <em>Ayuda / Acerca de</em>.</li>
            </ul>
          </li>
          <li><strong>Barra de Conexión Rápida:</strong> ideal para conectarte a un servidor puntual sin guardarlo antes. Elige protocolo, escribe servidor, usuario, contraseña y puerto, y pulsa <strong>Conectar</strong>.
            <ul>
              <li><strong>Historial reciente:</strong> recuerda tus últimas conexiones rápidas (<strong>nunca guarda las contraseñas</strong>). Haz clic en una entrada para rellenar la barra al instante.</li>
              <li><strong>Guardar en el árbol:</strong> con un clic convierte los datos actuales de la barra en una sesión guardada permanente.</li>
            </ul>
          </li>
          <li><strong>Barra lateral izquierda (redimensionable):</strong> arrastra su borde derecho para hacerla más ancha o estrecha. Contiene tu árbol de carpetas y sesiones.</li>
          <li><strong>Página de inicio (cuando no hay pestañas abiertas):</strong> incluye un <strong>buscador instantáneo</strong> por nombre o host y tarjetas de acceso directo a tus <strong>últimas sesiones abiertas</strong>.</li>
        </ol>
      `
    },
    {
      id: "sessions",
      title: "Organización de sesiones y carpetas",
      html: `
        <p>En la barra lateral izquierda puedes organizar tantos servidores como necesites con una estructura jerárquica de carpetas anidadas.</p>

        <h3>Crear carpetas y sesiones</h3>
        <ul>
          <li><strong>Nueva carpeta:</strong> pulsa el icono de carpeta en la cabecera lateral (o haz clic derecho sobre una carpeta para crear una subcarpeta dentro de ella).</li>
          <li><strong>Nuevo terminal SSH / Local:</strong> permite crear tanto sesiones <strong>SSH remotas</strong> como <strong>Terminales Locales</strong> (WSL, PowerShell, CMD, Git Bash, Bash, Zsh, Fish o cualquier ruta de ejecutable personalizado).</li>
          <li><strong>Nueva sesión de transferencia:</strong> crea sesiones <strong>SFTP</strong>, <strong>FTP</strong>, <strong>FTPS Explícito</strong> o <strong>FTPS Implícito</strong>. Puedes indicar el directorio remoto inicial, el directorio local inicial, el modo pasivo (PASV) y si deseas aceptar certificados TLS autofirmados.</li>
          <li><strong>Color personalizado de icono:</strong> tanto carpetas como sesiones permiten elegir un color para distinguir visualmente entornos (por ejemplo, rojo para Producción, azul para Pruebas).</li>
        </ul>

        <h3>Mover, duplicar y selección múltiple</h3>
        <ul>
          <li><strong>Arrastrar y soltar (Drag &amp; Drop):</strong> arrastra cualquier sesión o carpeta para reordenarla o soltarla dentro de otra carpeta (o sobre la zona <em>Soltar aquí para mover a la raíz</em>).</li>
          <li><strong>Selección múltiple:</strong> mantén pulsado <kbd>Ctrl</kbd> para seleccionar elementos sueltos o <kbd>Shift</kbd> para seleccionar un rango, y haz clic derecho para aplicar acciones en bloque (como eliminar o mover varios elementos).</li>
          <li><strong>Duplicar sesión:</strong> clic derecho → <em>Duplicar</em> crea una copia editable con toda la configuración y credenciales listas para ajustar.</li>
          <li><strong>Eliminar carpeta:</strong> al borrar una carpeta puedes elegir si su contenido sube al nivel superior (opción por defecto) o si deseas eliminar también todas sus subcarpetas y sesiones.</li>
        </ul>
      `
    },
    {
      id: "credentials",
      title: "Gestor de credenciales y autenticación",
      html: `
        <p>CD Remote ofrece dos formas muy flexibles de gestionar tus usuarios, contraseñas y claves SSH, todas cifradas localmente con <strong>AES-256-GCM</strong>:</p>
        {{capture:credentials|Gestor de credenciales reutilizables (izquierda) y selector de modo de autenticación dentro de una sesión (derecha).}}

        <h3>1. Credenciales reutilizables (Recomendado para equipos y varios servidores)</h3>
        <p>Se gestionan desde el botón de la llave en la barra superior. Si varios servidores comparten el mismo usuario o la misma clave SSH, créala una sola vez como <strong>credencial reutilizable</strong> y vincúlala a todas esas sesiones. Cuando cambies la contraseña o renueves la clave SSH en el gestor, <strong>todas las sesiones vinculadas se actualizarán automáticamente</strong>.</p>

        <h3>2. Credenciales manuales (exclusivas de una sesión)</h3>
        <p>Al crear o editar una sesión puedes elegir el modo <strong>Manual</strong> e introducir un usuario/contraseña o clave SSH exclusivos para esa sesión. Si más tarde decides aprovechar esa misma credencial en otros servidores, pulsa <strong>«Guardar como credencial reutilizable»</strong> y CD Remote la promoverá al gestor automáticamente.</p>

        <h3>3. Sin credencial / Conexión anónima</h3>
        <p>Si dejas una sesión en modo <strong>Sin credencial</strong>, CD Remote te pedirá el usuario y la contraseña en una ventana temporal cada vez que conectes (sin guardarlos en la bóveda), o te permitirá conectar como <strong>anónimo</strong> en servidores FTP públicos.</p>

        <h3>Métodos de autenticación soportados</h3>
        <ul>
          <li><strong>Usuario y contraseña:</strong> autenticación clásica. En modo manual puedes incluso desmarcar «Recordar contraseña» para guardar solo el usuario y escribir la contraseña al conectar.</li>
          <li><strong>Clave privada SSH (PEM / OpenSSH):</strong> puedes pegar la clave o pulsar <em>Cargar archivo de clave</em>. Si tu clave está protegida con <em>passphrase</em>, indícala en el campo correspondiente.</li>
          <li><strong>Agente SSH del sistema:</strong> delega la autenticación en el agente SSH activo de tu sistema operativo (OpenSSH Agent en Windows/macOS/Linux).</li>
        </ul>
      `
    },
    {
      id: "transfers",
      title: "Transferencia de archivos (FTP, FTPS y SFTP)",
      html: `
        <p>Al abrir una sesión FTP, FTPS o SFTP se muestra el espacio de trabajo de transferencia en doble panel:</p>
        {{capture:transfer|Espacio de trabajo de transferencia: Explorador Local (izquierda), Explorador Remoto (derecha), Consola de registro (abajo izquierda) y Cola de transferencias (abajo derecha).}}

        <h3>Navegación en Explorador Local y Remoto</h3>
        <ul>
          <li><strong>Barra de ruta (Breadcrumbs):</strong> haz clic en cualquier carpeta de la ruta para saltar a ella, o pulsa el icono de edición para escribir una ruta exacta directamente (ej. <code>/etc/nginx/sites-available</code>).</li>
          <li><strong>Árbol de directorios:</strong> botón opcional en cada panel para mostrar un árbol lateral de carpetas.</li>
          <li><strong>Archivos ocultos:</strong> ocultos por defecto para mantener la vista limpia (incluyendo archivos con atributo <code>HIDDEN</code> en Windows y archivos que empiezan por punto <code>.</code> en Linux/macOS). Pulsa el icono del ojo para mostrarlos u ocultarlos por panel.</li>
          <li><strong>Alto rendimiento:</strong> las tablas están virtualizadas para mostrar con total fluidez carpetas con más de 10.000 archivos.</li>
        </ul>

        <h3>Cómo subir, descargar y gestionar archivos</h3>
        <ul>
          <li><strong>Arrastrar y soltar (Drag &amp; Drop):</strong> arrastra archivos o carpetas completas desde el panel Local al Remoto para subir, del Remoto al Local para descargar, o directamente <strong>desde el Explorador de Windows / Finder / gestor de archivos de Linux</strong> hacia el panel remoto.</li>
          <li><strong>Menú contextual (clic derecho):</strong> incluye <em>Subir / Descargar</em>, <em>Abrir</em>, <em>Nueva carpeta</em>, <em>Renombrar</em> (<kbd>F2</kbd>), <em>Eliminar</em> (<kbd>Supr</kbd>), <em>Copiar ruta</em>, <em>Seleccionar todo</em> y <em>Propiedades / Permisos</em>.</li>
          <li><strong>Permisos POSIX (<code>chmod</code>):</strong> en servidores SFTP/FTP compatibles, abre <em>Propiedades / Permisos</em> para activar o desactivar visualmente permisos de Lectura, Escritura y Ejecución (Propietario, Grupo, Otros) o escribir el modo octal (ej. <code>755</code> o <code>644</code>).</li>
          <li><strong>Salto rápido a SSH:</strong> si estás en una pestaña SFTP, el botón <strong>Abrir terminal SSH</strong> en la cabecera abre al instante una consola SSH contra ese mismo servidor y directorio.</li>
        </ul>
      `
    },
    {
      id: "queue",
      title: "Cola de transferencias y conflictos",
      html: `
        <p>Todas las subidas y bajadas (incluidas carpetas recursivas completas) se gestionan de forma asíncrona en la <strong>Cola de Transferencias</strong> inferior.</p>

        <h3>Controles de la cola</h3>
        <ul>
          <li><strong>Información en tiempo real:</strong> muestra dirección (subida/bajada), barra de progreso, velocidad en directo y tiempo estimado restante (ETA).</li>
          <li><strong>Pausa y reanudación a nivel de byte:</strong> puedes pausar una transferencia grande y reanudarla después desde el punto exacto donde se quedó (usando SFTP seek o comando FTP <code>REST</code>, con respaldo automático si el servidor no lo soporta).</li>
          <li><strong>Controles globales y filtros:</strong> pausa todo, reanuda todo, cancela todo, limpia las finalizadas o filtra por <em>Todas</em>, <em>En curso</em>, <em>Completadas</em> y <em>Fallidas</em> (con botón <em>Reintentar</em>).</li>
        </ul>

        <h3>Resolución de conflictos</h3>
        <p>Cuando un archivo ya existe en el destino, CD Remote muestra una ventana comparando el tamaño y la fecha de origen y destino con cuatro opciones:</p>
        {{capture:conflicts|Izquierda: ventana de resolución de conflictos de archivos. Derecha: verificación de clave de host SSH (TOFU) con alerta de seguridad si la clave cambia.}}
        <ul>
          <li><strong>Sobrescribir:</strong> reemplaza el archivo existente.</li>
          <li><strong>Sobrescribir si es más reciente o distinto tamaño:</strong> ideal para sincronizar despliegues sin reenviar archivos idénticos.</li>
          <li><strong>Omitir (Saltar):</strong> mantiene el archivo actual sin cambios.</li>
          <li><strong>Renombrar automáticamente:</strong> guarda el nuevo archivo añadiendo un sufijo numérico (ej. <code>archivo (1).ext</code>).</li>
          <li>Marca <strong>«Aplicar esta acción al resto de conflictos»</strong> para no volver a confirmar durante el resto de la cola.</li>
        </ul>
      `
    },
    {
      id: "console",
      title: "Consola y registro de sesión",
      html: `
        <p>El panel de <strong>Consola / Registro de Sesión</strong> (<kbd>Ctrl</kbd>+<kbd>2</kbd>) registra cronológicamente cada evento de conexión, listado, transferencia y error con códigos de color.</p>
        <ul>
          <li><strong>En FTP y FTPS:</strong> dispone de un campo inferior para enviar <strong>comandos FTP en crudo</strong> directamente al servidor (por ejemplo <code>SYST</code>, <code>FEAT</code>, <code>STAT</code> o <code>SITE CHMOD 755 script.sh</code>) y ver la respuesta textual exacta del servidor.</li>
          <li><strong>En SFTP:</strong> dado que SFTP es un protocolo binario sobre SSH, el envío de comandos FTP en crudo está deshabilitado y el panel actúa como registro detallado de la actividad SFTP.</li>
        </ul>
      `
    },
    {
      id: "ssh-terminal",
      title: "Terminal SSH, Terminal Local y Panel SFTP integrado",
      html: `
        <p>CD Remote incorpora un emulador de terminal completo (basado en <code>@xterm/xterm</code>) con soporte de colores ANSI/256, enlaces clicables y total integración con SFTP.</p>
        {{capture:ssh|Terminal SSH integrado con el panel lateral SFTP activado y sincronización automática con la carpeta actual del terminal.}}

        <h3>Funciones del Terminal SSH y Local</h3>
        <ul>
          <li><strong>Terminal Local nativo:</strong> detecta automáticamente tus shells instalados (distribuciones <strong>WSL</strong>, Git Bash, PowerShell y CMD en Windows; <code>$SHELL</code>, Bash, Zsh y Fish en Linux/macOS) y admite rutas personalizadas.</li>
          <li><strong>Copiar y pegar inteligente:</strong> atajos <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>C</kbd> / <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>V</kbd>, opción configurable de <em>Copiar automáticamente al seleccionar</em>, y <strong>diálogo de confirmación al pegar múltiples líneas</strong> para evitar ejecutar comandos accidentales.</li>
          <li><strong>Grabación de logs de sesión:</strong> pulsa el botón <strong>Log</strong> en la cabecera del terminal para guardar toda la salida de la sesión en un archivo de texto plano; vuelve a pulsarlo para detener la grabación.</li>
          <li><strong>Reconexión rápida:</strong> si una sesión SSH se desconecta, pulsa <kbd>R</kbd> para reconectar al instante o <kbd>Intro</kbd> para cerrar la pestaña.</li>
        </ul>

        <h3>Flujo integrado SSH ↔ SFTP</h3>
        <ul>
          <li><strong>Panel SFTP intercambiable:</strong> en cualquier terminal SSH conectado, pulsa <strong>Panel SFTP</strong> (o cambia la pestaña superior de la barra lateral de <em>Sesiones</em> a <em>SFTP</em>) para explorar los archivos del servidor justo al lado de tu terminal.</li>
          <li><strong>Seguir carpeta del terminal:</strong> al activar esta casilla, cada vez que ejecutes <code>cd /otra/ruta</code> en tu terminal SSH, el explorador SFTP lateral se sincronizará automáticamente con esa carpeta (también puedes pulsar el botón de sincronización manual).</li>
          <li><strong>Acciones rápidas en el panel SFTP:</strong> suelta archivos desde tu ordenador para subirlos directamente a la carpeta actual, descarga eligiendo carpeta local, renombra, crea carpetas o abre una <strong>pestaña SFTP completa</strong> con un clic en <em>Abrir SFTP</em>.</li>
        </ul>
      `
    },
    {
      id: "tabs-split",
      title: "Pestañas múltiples y Vista Dividida (Split View)",
      html: `
        <p>Puedes mantener abiertas tantas sesiones simultáneas como necesites (mezclando terminales SSH, terminales locales y sesiones FTP/SFTP).</p>
        <ul>
          <li><strong>Cambiar entre pestañas:</strong> haz clic en cualquier pestaña o usa <kbd>Ctrl</kbd>+<kbd>Tab</kbd> y <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Tab</kbd> (funciona incluso escribiendo dentro de un terminal SSH).</li>
          <li><strong>Reordenar pestañas:</strong> arrastra una pestaña horizontalmente para cambiar su posición.</li>
          <li><strong>Duplicar pestaña:</strong> pasa el ratón sobre una pestaña y pulsa el icono de copiar para abrir una segunda conexión idéntica.</li>
          <li><strong>Vista Dividida (Split View):</strong> en el extremo derecho de la barra de pestañas elige entre <strong>Vista simple</strong>, <strong>Dividir lado a lado</strong> (horizontal) o <strong>Dividir arriba y abajo</strong> (vertical). Puedes arrastrar el separador central para ajustar el tamaño de cada panel y hacer clic en el panel 1 o 2 para enfocarlo.</li>
        </ul>
      `
    },
    {
      id: "import-export",
      title: "Importar, exportar y migrar (MobaXterm y Devolutions RDM)",
      html: `
        <p>Desde el icono <strong>Importar / Exportar</strong> (<code>⇄</code>) de la barra superior puedes crear copias de seguridad portables o migrar tus conexiones existentes desde otros clientes.</p>

        <h3>Exportar configuración de CD Remote (Respaldo JSON)</h3>
        <ol>
          <li>Abre la pestaña <strong>Exportar</strong>.</li>
          <li>Elige si deseas incluir <strong>nombres de usuario</strong> y si deseas incluir <strong>contraseñas y claves privadas SSH</strong>.</li>
          <li>Si incluyes secretos, introduce una <strong>contraseña dedicada de cifrado</strong> (independiente de tu contraseña maestra local). Todos los secretos se cifrarán con Argon2id + AES-256-GCM antes de guardarse en el archivo <code>.json</code>.</li>
        </ol>

        <h3>Importar un respaldo nativo de CD Remote (.json)</h3>
        <p>En la pestaña <strong>Importar</strong> selecciona tu archivo <code>.json</code>. Si está cifrado, introduce su contraseña de exportación. Verás una <strong>vista previa editable</strong> de todas las carpetas, credenciales y sesiones con detección automática de conflictos, permitiéndote elegir por cada elemento entre <em>Importar como nuevo</em>, <em>Sobrescribir existente</em> u <em>Omitir</em>.</p>

        <h3>Migrar desde MobaXterm (.mxtsessions) y Devolutions RDM (.rdm / .json)</h3>
        <p>CD Remote detecta automáticamente los archivos exportados desde <strong>MobaXterm</strong> (<code>.mxtsessions</code>) y <strong>Devolutions Remote Desktop Manager</strong> (<code>.rdm</code> XML sin cifrar y <code>.json</code>).</p>
        {{capture:import|Vista previa de importación externa (MobaXterm / Devolutions RDM) con carpeta raíz editable, aviso de protocolos omitidos, creación de credenciales reutilizables y configuración por conexión.}}

        <ol>
          <li><strong>Cómo exportar desde tu cliente anterior:</strong>
            <ul>
              <li><strong>MobaXterm:</strong> en el panel de sesiones, clic derecho → <em>Export sessions to file</em> (guarda un archivo <code>.mxtsessions</code>).</li>
              <li><strong>Devolutions RDM:</strong> menú <em>Archivo → Exportar → Exportar lista (.rdm)</em> (sin marcar cifrado) o <em>Exportar como JSON (.json)</em>.</li>
            </ul>
          </li>
          <li><strong>Carpeta raíz de importación:</strong> CD Remote creará una carpeta en la raíz de tu árbol llamada por defecto <code>MobaXterm_Import</code> o <code>RDM_Import</code> (puedes cambiarle el nombre libremente) y colocará dentro toda la jerarquía de subcarpetas original.</li>
          <li><strong>Protocolos omitidos:</strong> las sesiones de protocolos que CD Remote no gestiona (como RDP, VNC, Telnet o Navegador Web) se omiten limpiamente y se listan en un aviso desplegable para tu tranquilidad.</li>
          <li><strong>Asignación flexible de credenciales por conexión:</strong>
            <ul>
              <li><strong>Exclusiva:</strong> si el archivo importado traía un nombre de usuario, CD Remote lo selecciona y <strong>autocompleta el usuario</strong> automáticamente (puedes editarlo y añadir contraseña o clave SSH si quieres).</li>
              <li><strong>Reutilizable:</strong> elige cualquier credencial reutilizable que ya exista en tu bóveda o pulsa <strong>+ Nueva credencial reutilizable</strong> para crear una al vuelo y asignarla a una o varias conexiones.</li>
              <li><strong>Aplicar a todas:</strong> si importas muchos servidores que usan la misma credencial reutilizable, selecciónala en la barra superior y pulsa <strong>Aplicar a todas</strong> con un solo clic.</li>
              <li><strong>Sin credencial:</strong> deja la conexión sin credenciales guardadas para introducirlas al conectar.</li>
            </ul>
          </li>
          <li>Pulsa <strong>Aplicar importación</strong> para guardar todo en una única transacción segura.</li>
        </ol>
      `
    },
    {
      id: "settings-security",
      title: "Ajustes, personalización y Hosts Conocidos (TOFU)",
      html: `
        <p>Haz clic en el icono de engranaje (<code>⚙</code>) de la barra superior para abrir los ajustes divididos en tres pestañas:</p>
        {{capture:settings|Ventana de Ajustes con las pestañas General, Terminal SSH (fuentes y 10 esquemas de color) y Seguridad de la Bóveda / Hosts Conocidos.}}

        <h3>Pestaña General</h3>
        <ul>
          <li><strong>Tema visual:</strong> Claro, Oscuro o Sistema (se sincroniza con Windows/macOS/Linux).</li>
          <li><strong>Idioma:</strong> Español, English, Italiano, Français o Deutsch (cambio instantáneo sin reiniciar).</li>
          <li><strong>Transferencias:</strong> número máximo de transferencias simultáneas y límites globales de velocidad de subida y bajada en KB/s (<code>0</code> = sin límite).</li>
        </ul>

        <h3>Pestaña Terminal SSH</h3>
        <ul>
          <li><strong>Tipo y tamaño de fuente:</strong> compatible con cualquier fuente monoespaciada o <em>Nerd Font</em> instalada en tu equipo (por defecto <code>Cascadia Code, Consolas, monospace</code>).</li>
          <li><strong>Copiar al seleccionar:</strong> copia automáticamente cualquier texto que selecciones en el terminal.</li>
          <li><strong>Esquema de colores independiente:</strong> elige entre <strong>10 temas integrados</strong> (Oscuro, Claro, Dracula, Monokai, Nord, Solarized Oscuro/Claro, Gruvbox, Tokyo Night, Retro Verde) o define colores personalizados de fondo, texto y cursor (independiente del tema claro/oscuro de la app).</li>
        </ul>

        <h3>Pestaña Seguridad de la Bóveda y Hosts Conocidos</h3>
        <ul>
          <li><strong>Cambiar modo de seguridad o contraseña maestra:</strong> migra de Modo A a Modo B, activa la Contraseña Maestra si estabas en Modo B, o cambia tu contraseña maestra re-cifrando toda la base de datos de forma segura.</li>
          <li><strong>Hosts Conocidos (SSH / SFTP — TOFU):</strong> la primera vez que conectas a un servidor SSH o SFTP, CD Remote muestra su huella criptográfica <code>SHA-256</code> y la guarda al pulsar <em>Confiar y conectar</em>. Si en el futuro la clave del servidor cambia, verás una <strong>alerta roja de seguridad</strong> para protegerte frente a ataques <em>man-in-the-middle</em>. Desde esta pestaña puedes revisar o eliminar claves guardadas (por ejemplo, si has reinstalado un servidor).</li>
        </ul>
      `
    },
    {
      id: "shortcuts-faq",
      title: "Atajos de teclado y solución de problemas",
      html: `
        <h3>Atajos de teclado</h3>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Atajo</th><th>Acción</th></tr>
            </thead>
            <tbody>
              <tr><td><kbd>Ctrl</kbd> + <kbd>B</kbd></td><td>Mostrar u ocultar el panel lateral (Sesiones / SFTP)</td></tr>
              <tr><td><kbd>Ctrl</kbd> + <kbd>1</kbd></td><td>Mostrar u ocultar el Explorador Local (en sesiones de transferencia)</td></tr>
              <tr><td><kbd>Ctrl</kbd> + <kbd>2</kbd></td><td>Mostrar u ocultar la Consola / Registro de sesión</td></tr>
              <tr><td><kbd>Ctrl</kbd> + <kbd>3</kbd></td><td>Mostrar u ocultar la Cola de transferencias</td></tr>
              <tr><td><kbd>Ctrl</kbd> + <kbd>Tab</kbd> / <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>Tab</kbd></td><td>Cambiar a la pestaña siguiente / anterior (funciona incluso dentro del terminal)</td></tr>
              <tr><td><kbd>F2</kbd></td><td>Renombrar el archivo o carpeta seleccionado</td></tr>
              <tr><td><kbd>Supr</kbd> (Delete)</td><td>Eliminar archivos o carpetas seleccionados</td></tr>
              <tr><td><kbd>F5</kbd></td><td>Actualizar el directorio activo</td></tr>
              <tr><td><kbd>Retroceso</kbd> (Backspace)</td><td>Subir a la carpeta superior</td></tr>
              <tr><td><kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>C</kbd> / <kbd>V</kbd></td><td>Copiar / Pegar dentro del terminal SSH o Local</td></tr>
            </tbody>
          </table>
        </div>

        <h3>Solución de problemas frecuentes</h3>
        <ul>
          <li><strong>«¡ATENCIÓN: La clave de host ha cambiado!» al conectar por SSH/SFTP:</strong> si acabas de reinstalar el servidor o regenerar sus claves SSH, ve a <em>Ajustes → Seguridad de la Bóveda → Hosts conocidos</em>, elimina la entrada de ese host y vuelve a conectar. Si no has hecho cambios en el servidor, verifica con tu administrador antes de confiar.</li>
          <li><strong>El servidor pide aceptar un aviso (SSH/SFTP):</strong> algunos firewalls lo exigen para iniciar sesión. CD Remote muestra el texto y, cuando lo aceptas, lo recuerda para ese servidor mientras no cambie.</li>
          <li><strong>Error de certificado TLS al conectar por FTPS:</strong> muchos servidores FTPS internos usan certificados autofirmados. Edita la sesión y activa la casilla <em>Aceptar certificados TLS autofirmados / no confiables</em>.</li>
          <li><strong>En FTP conecta pero no lista archivos (timeout):</strong> comprueba que la opción <em>Modo pasivo (PASV)</em> esté activada en la sesión (es necesaria detrás de la mayoría de routers/NAT).</li>
          <li><strong>Mi clave SSH de MobaXterm/PuTTY es <code>.ppk</code>:</strong> CD Remote utiliza formato estándar OpenSSH/PEM. Puedes convertir tu archivo <code>.ppk</code> con PuTTYgen (<em>Conversions → Export OpenSSH key</em>) y cargarlo en tu credencial.</li>
          <li><strong>No se puede importar un archivo <code>.rdm</code> cifrado:</strong> desde Devolutions RDM vuelve a exportar la lista desmarcando la opción de cifrado (<code>.rdm</code> XML sin cifrar o <code>.json</code>).</li>
        </ul>
      `
    }
  ]
};
