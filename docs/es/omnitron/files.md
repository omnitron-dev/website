---
id: "es/omnitron/files"
slug: "/es/docs/omnitron/files"
title: "Espacio de trabajo de archivos"
description: "Navega, edita y transfiere archivos entre nodos de Omnitron mediante el mismo contrato auditado de Console y CLI."
locale: "es"
canonicalId: "omnitron/files"
canonicalSha256: "6e49e64f20ff2a74"
---

# Espacio de trabajo de archivos {#file-workspace}

Abre **Files** en Console. Tanto el panel **A** como el panel **B** se abren en el demonio local. Cada panel puede contener pestañas para ubicaciones locales y remotas. Abrir Files no contacta con ningún sistema de archivos remoto. Un nodo debe ejecutar un demonio de Omnitron compatible. Tras una actualización de nodo o un cambio de política, usa el botón **Refresh** del panel para recargar sus raíces disponibles y el listado de directorios. Los fallos de conexión y permisos permanecen visibles hasta un reintento exitoso; un nodo no disponible no se trata como un sistema de archivos vacío. Las operaciones de archivos utilizan la malla autenticada de Netron; no se requiere ningún servidor SFTP ni credenciales SSH almacenadas en el navegador.

**Local se refiere al host del demonio.** Upload y Download hacen referencia al equipo que ejecuta tu navegador. Seleccionar un proyecto no restringe la autoridad sobre el sistema de archivos: este es un espacio de trabajo de administrador.

## Comenzar con una ubicación {#start-with-a-location}

1. Para trabajar en local, navega directamente en cualquiera de los dos paneles. Para abrir otra ubicación, pulsa **+** en ese panel y elige un nodo. Para comparar dos directorios en el mismo nodo, vuelve a elegir ese nodo. Escape cancela la acción sin abrir una pestaña ni leer el sistema de archivos remoto.
2. Un nodo que exporta un único espacio de archivos lo abre directamente. El valor predeterminado de **Filesystem** es `/` en el host del demonio, dentro de sus permisos de sistema operativo. Si un nodo exporta varios espacios, elige uno; los espacios de solo lectura están marcados. La pestaña conserva su nodo, espacio e historial de directorios. Para cambiar de nodo o de espacio, abre otra pestaña. Si se revoca el acceso a un espacio, la pestaña lo informa y no cambia a un espacio diferente.
3. Abre un directorio mediante su nombre, Enter o Right. Cada listado que no sea la raíz incluye **..**; pulsar Enter sobre él o Left vuelve al directorio superior. La fila superior permanece disponible en directorios vacíos o filtrados y nunca es objetivo de selección ni de modificación. Usa las migas de pan de ruta, Back/Forward, Parent o el editor de rutas para navegar. Cada panel admite ocho pestañas navegables de forma independiente.
4. Selecciona entradas con las casillas de verificación o Space; Shift+click selecciona un rango. La barra de herramientas de navegación compacta mantiene visible la dirección de copia como **A → B** o **B → A**, con acciones de icono etiquetadas para New folder, Upload y el foco del panel. Copy revisa el origen y el destino exactos antes de iniciar un trabajo del demonio.
5. Abre **Transfers** para consultar la fase, el progreso de archivos y bytes, la ruta actual, los fallos y las acciones Pause/Resume/Cancel. Para un directorio seleccionado, el diálogo de copia también ofrece Archive y Pack & restore. La cola distingue entre instantánea de origen, codificación, transferencia de bytes codificados, restauración y publicación; los bytes transferidos por sí solos no indican que el destino esté listo.

En ventanas estrechas, el selector A/B muestra un panel a la vez sin descartar el otro panel. En ventanas más anchas, arrastra el separador, o enfócalo y pulsa Left/Right, para ajustar los anchos. Las listas se desplazan dentro del panel. Las páginas de directorio contienen hasta 200 entradas; **Load next 200 entries** amplía la lista actual. El filtrado y la ordenación se aplican a las entradas cargadas; los directorios se ordenan primero. Las entradas ocultas están disponibles desde el menú del panel.

| Atajo, con el foco dentro de un panel | Acción |
| --- | --- |
| Tab / Shift+Tab | Cambiar entre paneles de archivos, tras entrar desde el teclado o el puntero |
| Escape | Alternar entre la lista y las herramientas del panel; Tab en las herramientas sigue los controles normales |
| F6 / Shift+F6 | Salir del panel hacia la región siguiente o anterior de Console |
| Enter / Space | Abrir / seleccionar la entrada enfocada |
| Left / Right | Directorio superior / abrir el directorio enfocado |
| Up / Down | Mover el foco de fila |
| Alt+Left / Alt+Right / Alt+Up | Atrás / adelante / superior |
| Ctrl/Command+L | Editar la ruta relativa a la raíz |
| F2 / F4 / F5 | Renombrar / editar / revisar copia hacia el otro panel |
| Delete | Revisar el traslado de las entradas seleccionadas a la papelera |

La entrada por teclado desde la barra lateral llega al mismo destino de foco de lista que la entrada por puntero. Hacer clic en un campo o selector conserva el comportamiento nativo de entrada; los diálogos y el editor gestionan sus propias teclas. El cursor activo se muestra únicamente en su panel propietario, independientemente de los archivos seleccionados. Mantener pulsadas las teclas de navegación repite el movimiento por filas.

Los menús del panel también proporcionan New file, New folder, Upload, Download y Restore from trash. Los enlaces simbólicos se muestran pero no se siguen; navega hasta la ruta de destino real. Los archivos especiales, sockets y dispositivos no se abren como contenido regular.

## Editar sin perder el cambio de otro escritor {#edit-without-losing-another-writers-change}

El editor se carga bajo demanda y admite archivos UTF-8 de hasta 1 MiB, ocho búferes, búsqueda/reemplazo, deshacer, números de línea y resaltado para JSON/JavaScript/TypeScript. Ctrl/Command+S guarda un búfer modificable con cambios. Los cambios de tema, ajuste de línea, etiqueta de lenguaje y modo de solo lectura conservan la instancia de CodeMirror, el cursor y el historial de deshacer. El editor enfoca el documento activo, expone la línea/columna y la longitud de selección, y ofrece un control Wrap para líneas largas. F6 recorre pestañas, herramientas y documento dentro del diálogo; Escape permite minimizar el editor sin descartar los búferes. Los búferes permanecen en memoria cuando se minimiza el editor o navegas a otra sección de Console; al descargar la página se advierte sobre los búferes sin guardar. Se borran al cerrar sesión y no se almacenan en el almacenamiento del navegador.

Guardar requiere la versión devuelta por la lectura. Una versión obsoleta se rechaza, dejando el búfer intacto. **Save copy** crea un nombre de archivo diferente sin sobrescribir. **Reload** requiere confirmación antes de reemplazar el búfer actual. Cerrar un búfer modificado requiere confirmación. Renombrar un archivo o su directorio superior dentro del espacio de trabajo actualiza las ubicaciones de los búferes abiertos sin perder el texto sin guardar; una versión ya obsoleta sigue siendo obsoleta. Se conservan el BOM UTF-8 y los finales de línea uniformes LF/CRLF/CR. Los finales de línea mixtos se previsualizan en solo lectura. Los datos binarios y los archivos de mayor tamaño utilizan transferencias/descargas en su lugar.

Un archivo regular preparado se sincroniza antes de la publicación atómica. Los archivos de texto existentes conservan el propietario/grupo y los bits básicos de permisos. Las ACL, los atributos extendidos, el diseño disperso y las relaciones de enlaces duros no se conservan mediante el reemplazo o la copia de texto. Las comprobaciones de versión serializan las escrituras de Omnitron; no son una operación compare-and-swap del sistema operativo frente a procesos no relacionados. Evita editar un archivo de forma concurrente mediante otro programa con privilegios.

## Configurar el acceso por nodo {#configure-access-per-node}

La exportación predeterminada de `/` no eleva el demonio a root. Los directorios y archivos ilegibles devuelven errores de permisos. Configura cada nodo de forma independiente en `~/.omnitron/config.json`, reinícialo mediante tu despliegue controlado habitual e inspecciona **Files → Node → Root**. Combina el campo `files` en el objeto JSON existente; conserva su rol y sus ajustes de autenticación y transporte. Esta es configuración del demonio, no un bloque `daemon` en el `omnitron.config.ts` de un proyecto.

```json
{
  "files": {
    "enabled": true,
    "roots": [
      { "id": "projects", "label": "Projects", "path": "/srv/projects", "protectedPaths": ["production/shared-data"] },
      { "id": "logs", "label": "Logs", "path": "/var/log", "readOnly": true }
    ]
  }
}
```

| Configuración | Efecto |
| --- | --- |
| `files` omitido, o `files: { enabled: true }` | Acceso de administrador a la raíz `/` del sistema de archivos |
| `files.roots: [...]` | Reemplaza el valor predeterminado por exportaciones explícitas, hasta 32 raíces |
| `readOnly: true` en una raíz | Deniega edición, cargas, destino de copia, renombrado, papelera y restauración |
| `files.roots: []` o `files.enabled: false` | No exporta ningún directorio |

Los ID de raíz son identificadores estables de API; las etiquetas son de presentación. Las rutas deben ser absolutas. Las rutas de solicitud relativas a la raíz rechazan recorridos ascendentes, nombres reservados de preparación, caracteres de control y componentes de enlace simbólico. Las raíces quedan fijadas a su ruta canónica e identidad de sistema de archivos durante todo el ciclo de vida del demonio. Cambiar un directorio fijado requiere una revisión de configuración y un reinicio. Estas comprobaciones restringen a los clientes de la API; no forman un sandbox del sistema operativo frente a un proceso local con privilegios que compita reemplazando directorios. Usa identidades del sistema operativo o aislamiento de montajes para cargas de trabajo locales hostiles.

La seguridad estructural se aplica en cada nodo, independientemente de Console. La raíz exportada y los directorios críticos fijos del host (incluidos `/etc`, `/usr`, `/var`, `/System` y `/Users` en macOS, y sus alias o subdirectorios estructurales) no se pueden renombrar ni mover a la papelera. Añade `protectedPaths` a una raíz para entradas específicas de la aplicación, usando rutas relativas a la raíz. Una entrada protegida y sus ancestros no se pueden reubicar; los hijos ordinarios siguen pudiendo explorarse, editarse y renombrarse según los permisos existentes de la raíz. Esto es una protección estructural, no un bloqueo general de escritura del sistema de archivos ni un sandbox del sistema operativo. Las rutas personalizadas se suman a las salvaguardas fijas.

Renombrar cambia un nombre dentro del mismo directorio superior. Tanto la interfaz de usuario como el nodo rechazan nombres vacíos o reservados, barras, caracteres de control y nombres que superen los 255 bytes UTF-8. El formulario valida antes del envío; las solicitudes directas por API/CLI reciben las mismas comprobaciones en el nodo. El campo `protectedPaths` devuelto con las raíces es una proyección consultiva para la interfaz de usuario, no autorización. Los nodos más antiguos necesitan una actualización del backend para aplicar la nueva política.

Las escrituras temporales y la papelera recuperable residen en un directorio privado `.omnitron-files` dentro del directorio superior del elemento, en el sistema de archivos de destino. El directorio debe pertenecer al usuario del demonio y tener modo 0700. Permanece oculto en los listados y no puede direccionarse a través de la API. Esto permite una exportación de `/` sin requerir permiso de escritura en `/`, y evita problemas de renombrado atómico entre sistemas de archivos.

## Protocolo de transferencia y recuperación {#transfer-protocol-and-recovery}

`OmnitronFiles` es el servicio orientado a usuarios humanos compartido por Console y la CLI. Todos los métodos públicos requieren `admin`; las llamadas sensibles revalidan la sesión humana actual independientemente de la autorización de transporte en caché. Las lecturas de contenido y las intenciones de escritura se auditan. La persistencia obligatoria de intenciones falla de forma cerrada. Los contenidos de los archivos y las cargas útiles de los fragmentos no se escriben en los detalles de auditoría.

`OmnitronFileNode` es el endpoint de malla autenticado. Requiere una identidad `service_role` firmada con un sujeto `mesh:` y expone `invoke` (la unión tipada de solicitudes de archivo v1, nunca nombres RPC arbitrarios ni comandos de shell) y `confirmArchiveRetirement` (aviso de receptor exclusivo para nodos esclavos que verifica los archivos empaquetados de transferencia retirados tras la promoción confirmada de una versión del controlador). El par del plano de control asigna el espacio de nombres a la identidad del actor; los recibos de subida y la papelera pertenecen a ese actor. El maestro resuelve los IDs de nodo registrados mediante el `SlaveConnector` existente. Las credenciales humanas de navegador no pueden invocar este endpoint de malla. El transporte TCP de la flota transporta la identidad verificada del par al mismo contexto de invocación utilizado por los guardias de servicio y la auditoría; la falta de identidad falla de forma cerrada.

La admisión de subidas cuenta con una clave de idempotencia generada por el llamador, persistida antes de la solicitud remota de inicio para que una respuesta perdida no asigne otra sesión. Una copia primero crea un manifiesto acotado y luego transfiere un bloque verificado a la vez. El nodo receptor sincroniza los bytes antes de avanzar su acuse de recibo duradero. Las tramas duplicadas se aceptan únicamente cuando sus contenidos ya confirmados coinciden. SHA-256 protege cada bloque; la operación de commit registra el hash completo del destino. La publicación de archivos regulares utiliza un enlace sin sobrescritura desde el área de preparación privada, de modo que los archivos parciales no son visibles bajo su nombre final. Una respuesta de commit perdida se concilia frente al inodo de destino y el recibo registrados, en lugar de repetirse ciegamente como una nueva copia.

Las transferencias ordinarias de archivos utilizan tramas base64 en serie de 256 KiB sobre el RPC de Netron existente (`capacity = 1`), lo que proporciona memoria acotada y contrapresión explícita con aproximadamente un tercio de sobrecarga por codificación. Las transferencias locales inmutables de archivos empaquetados admitidas negocian tramas base64 de hasta 2 MiB (encadenadas en pipeline hasta `min(6, floor(4 MiB / limit))` RPCs en curso con retiro duradero ordenado) y reutilización de miembros TAR en el lado del receptor basada únicamente en resúmenes criptográficos de hasta 8 MiB (`reuseArchiveChunk`). Actualmente, los bytes entre nodos pasan a través del daemon coordinador, no del navegador. Los flujos binarios directos entre pares siguen siendo optimizaciones futuras del protocolo, no garantías actuales.

El coordinador persiste los manifiestos y el progreso en el almacén de estado existente del daemon. Los trabajos reiniciados pasan a estado **interrumpido** y requieren una reanudación explícita. Los trabajos nuevos persisten su solicitud original, de modo que una reanudación explícita puede reintentar la planificación interrumpida. Los trabajos heredados sin esa solicitud requieren una nueva copia. Un plan de archivo empaquetado ya guardado siempre reutiliza su instantánea inmutable admitida, en lugar de recapturar silenciosamente archivos de origen modificados. La pausa surte efecto en el siguiente punto de control; el bloque en curso puede finalizar. La autoridad actual se vuelve a comprobar durante la planificación y entre bloques de transferencia. La cancelación elimina el área de preparación inconclusa cuando se conoce su resultado; nunca revierte archivos ya publicados. Un commit ambiguo debe conciliarse antes de la cancelación.

En el modo ordinario **Archivos**, los archivos de destino existentes nunca se sobrescriben y los directorios existentes pueden recibir entradas copiadas adicionales. La copia es una operación por archivo, no una instantánea transaccional del árbol: los cambios en el origen hacen que falle la comprobación de versión de su archivo correspondiente, y los archivos completados anteriormente permanecen. Que un directorio de origen cambie después de crear el manifiesto no convierte al manifiesto en un espejo en vivo.

| Límite | Valor actual |
| --- | --- |
| Editor de texto | 1 MiB UTF-8, 8 búferes de navegador |
| Directorio | 10,000 entradas; 200 por página |
| Manifiesto de copia | 200 orígenes seleccionados, 10,000 entradas, 32 componentes de ruta |
| Carga útil de archivo / copia | 100 GiB |
| Trabajos simultáneos del coordinador | 4 |
| Preparación / restauración de archivos empaquetados por nodo | 2 / 2 |
| Solicitudes simultáneas por nodo / escrituras inconclusas | 32 / 32 |
| Trabajos retenidos | 100; los trabajos completados o cancelados con limpieza confirmada liberan espacio (los recibos pendientes de transferencia de directorios se conservan entre desalojos) |
| Recibos de subida/papelera por nodo | 1,000 de cada tipo; las escrituras inconclusas y la papelera sin restaurar nunca expiran automáticamente |
| Descarga portátil en el navegador | 32 MiB; use la CLI para archivos más grandes |

El coordinador acusa recibo de los recibos finales solo después de persistir su siguiente cursor; esto libera capacidad de recibos sin eliminar los archivos publicados. Las subidas desde el navegador y la CLI confirman el acuse de recibo tras recibir un commit exitoso. Los recibos completados o abortados sin acuse de recibo pueden reclamarse después de 30 días cuando el diario está lleno. Los recibos de papelera restaurados pueden reclamarse cuando está lleno. Alcanzar el límite sin registros reclamables falla de forma explícita; los archivos no se purgan silenciosamente. La restauración concilia un traslado que tuvo éxito antes de que fallara el acuse de recibo en el diario, utilizando la identidad original del sistema de archivos; un destino no relacionado sigue considerándose un conflicto. La papelera consume espacio en disco hasta que se restaura o la gestiona un administrador fuera del espacio de trabajo. La purga permanente y las cuotas de disco configurables aún no están implementadas. No utilice el espacio de trabajo como sistema de copias de seguridad.

El progreso de subida y descarga en el navegador pertenece a esa página; abandonarla o cerrarla puede interrumpir estas operaciones, y desmontar el espacio de trabajo (incluso tras la revocación de acceso) cierra la admisión de transferencias de forma síncrona para que las promesas pendientes no emitan llamadas de seguimiento. El envío múltiple a la papelera informa el progreso parcial exacto (`Moved to trash: X of Y confirmed... Z not attempted`) si una entrada falla a mitad del lote. Las descargas del navegador leen y verifican el fragmento inicial incluso para archivos vacíos (0 bytes) con límites estrictos de EOF y tamaño. Las transferencias de nodo a nodo pertenecen al daemon. Después de que una subida desde el navegador pierda su respuesta de publicación, inspeccione el recibo mostrado antes de reintentar. No asuma que un error de red significa que no se publicó ningún archivo.

## Copiar un directorio mediante un archivo empaquetado {#copy-a-directory-through-an-archive}

Seleccione exactamente un directorio, elija el destino del otro panel y abra Copiar.
El modo de salida es explícito:

| Modo | Resultado |
| --- | --- |
| **Archivos** | Copia recursiva ordinaria; cada archivo se publica por separado |
| **Archivo empaquetado** | Un nuevo archivo empaquetado en el destino, sin extracción |
| **Empaquetar y restaurar** | Un archivo empaquetado de origen transferido y verificado, y luego restaurado en una nueva carpeta de destino |

El selector de formato aparece tras un sondeo de capacidades en los nodos elegidos. Los
adaptadores admitidos cubren TAR, TAR con gzip/bzip2/xz/Zstandard, ZIP y 7-Zip cuando los
códecs requeridos superan su sondeo. La disponibilidad de archivado se comprueba en el origen;
la restauración requiere también el decodificador de destino. El sondeo de destino actual requiere un par local funcional de codificador/decodificador; las instalaciones de solo decodificador no se anuncian. Actualmente, 7-Zip solo produce archivos empaquetados. Los formatos nunca se infieren a partir de
las extensiones de archivo ni se muestran como disponibles simplemente porque exista un ejecutable.
El nombre de archivo empaquetado elegido debe terminar con la extensión del formato; una carpeta restaurada
utiliza un nombre simple validado. Las capacidades muestran su hora de observación y pueden
reintentarse cuando un nodo no está disponible; la copia ordinaria sigue estando disponible.

El origen crea una instantánea privada con un manifiesto acotado, verifica cada archivo
y vuelve a comprobar el árbol antes de codificar. Solo se aceptan archivos regulares y directorios:
sin enlaces simbólicos, dispositivos, raíces exportadas ni árboles estructurales protegidos. Los límites
son 10,000 entradas, 32 componentes de ruta y 100 GiB tanto para los bytes de origen como para los
codificados. El almacenamiento de la instantánea de origen y los datos codificados consumen disco hasta la finalización o
cancelación. La pausa detiene el trabajo del coordinador en los puntos de control; el trabajo de instantánea/restauración ya admitido
en un nodo puede finalizar. Las tareas nativas activas de empaquetado también bloquean el traspaso del backend; el apagado las cancela y las drena antes de liberar su diario. La cancelación solicita la limpieza y conserva
una publicación sin resolver para su recuperación explícita.

Los archivos empaquetados utilizan el recibo normal de publicación atómica de archivos. Los directorios restaurados
utilizan una reserva exclusiva de destino e identidades del sistema de archivos registradas:
las entradas existentes nunca se reemplazan y la carpeta puede hacerse visible mientras se publican sus
contenidos verificados. Esto **no** es un renombrado atómico de árbol. Las subidas confirmadas de
directorios por malla en `~/.omnitron/releases/<release>` (cuando
`OMNITRON_RELEASES_DIR` no está definido) también registran recibos privados de publicación física
(`files:release-ack:<uploadId>`) para que el controlador pueda notificar posteriormente a los esclavos inactivos mediante
`OmnitronFileNode.confirmArchiveRetirement` y así reclamar de forma segura los archivos empaquetados de versiones reemplazadas
tras la promoción confirmada. La cola
marca la publicación incompleta; Reanudar concilia el mismo recibo en lugar de
iniciar otra copia. Los consumidores deben esperar a **completado** antes de usar esa
carpeta. Las utilidades de empaquetado solo emiten bytes; no eligen rutas del sistema de archivos ni
extraen entradas del archivo empaquetado en directorios públicos. El manifiesto admitido determina las
rutas, longitudes y hashes. Los archivos restaurados conservan los bits de permisos básicos del manifiesto. La codificación portátil de archivos empaquetados preserva los bits de ejecución/grupo/otros mientras garantiza la lectura del propietario para los archivos y lectura/escritura/búsqueda del propietario para los directorios; la propiedad, las ACL y los atributos extendidos no se transportan.

Si la copia o la cancelación han finalizado pero no se puede confirmar la eliminación de la instantánea de origen o la limpieza del
recibo de destino, el resultado permanece como completado/cancelado con
**limpieza pendiente**. **Reintentar limpieza** (CLI `files resume`) reintenta únicamente esa limpieza. No repite
la transferencia ni sobrescribe el destino. Dichos trabajos se retienen hasta que se confirme la limpieza.

## CLI {#cli}

`omnitron files` utiliza el mismo servicio. Todos los comandos admiten el modo global `--json`. La CLI local tiene la identidad de socket local de confianza; no hereda la cuenta del navegador, por lo que su propiedad de transferencias y papelera es independiente.

```bash
omnitron --json files roots --node local
omnitron --json files list srv --node local --root system
omnitron --json files stat srv/project/config.json --root system
omnitron --json files read srv/project/config.json --root system
omnitron --json files copy srv/project --root system \
  --to-node <registered-node-id> --to-root system --to-path srv/staging
omnitron --json files archive-formats --node <source-node> --to-node <destination-node>
omnitron --json files copy srv/project --node <source-node> --root system \
  --to-node <destination-node> --to-root system --to-path srv/staging \
  --archive-format tar.gz --archive-output archive --archive-name project.tar.gz
omnitron --json files copy srv/project --node <source-node> --root system \
  --to-node <destination-node> --to-root system --to-path srv/staging \
  --archive-format tar.gz --archive-output directory --archive-name restored-project
omnitron --json files transfers
omnitron --json files pause <transfer-id>
omnitron --json files resume <transfer-id>
omnitron --json files cancel <transfer-id>
```

`files list --after <name> --revision <version>` solicita la siguiente página del directorio. `files save <path> --from <local-file> --version <version>` realiza un guardado verificado; `--version new` crea sin reemplazo. Un `omnitron --json files save` exitoso devuelve los metadatos del archivo con su nueva revisión. Utilice esa revisión para la siguiente edición verificada. `files rename <path> --to <root-relative-path> --version <version>` y `files trash <path> --version <version>` requieren una versión observada explícita; el destino del renombrado debe conservar el mismo directorio padre. Utilice `files trash-list --root <id>` y `files restore <trash-id> --node <id>` para la recuperación. `files mkdir <path> --root <id>` crea un directorio.

`files upload <path> --from <local-file> --root <id>` transmite fragmentos verificados. `files download <path> --to <new-local-file> --root <id>` prepara localmente y rechaza la sobrescritura. Tras una subida ambigua, `files upload-status <id>`, `files upload-finish <id>` y `files upload-abort <id>` inspeccionan/concilian su recibo en el `--node` seleccionado. Finalizar no puede publicar datos incompletos; abortar no puede descartar un recibo en estado de commit sin resolver.

## Clientes de API tipados {#typed-api-clients}

El mismo servicio autenticado está disponible a través de `IOmnitronFilesService` desde
`@omnitron-dev/omnitron/dto/services`. Obtén su proxy `OmnitronFiles` mediante tu
conexión autenticada de Netron existente; las llamadas humanas requieren la misma sesión
de administración activa que Console. No llames directamente al endpoint interno de la malla.

```typescript
import type {
  IOmnitronFilesService,
  FileLocation,
  FileArchiveFormat,
  FileArchiveOptions,
  FileTransfer,
} from '@omnitron-dev/omnitron/dto/services';

async function copyFolder(
  files: IOmnitronFilesService,
  source: FileLocation,
  destination: FileLocation,
  format: FileArchiveFormat,
  name: string,
  output: FileArchiveOptions['output'],
): Promise<FileTransfer> {
  const entry = await files.stat(source);
  if (entry.kind !== 'directory') throw new Error('Select one directory');
  const capabilities = await files.archiveFormats({
    nodeId: source.nodeId, destinationNodeId: destination.nodeId,
  });
  if (!capabilities.formats.some(item => item.format === format && item.outputs.includes(output))) {
    throw new Error('The selected node pair does not support this format and output');
  }
  return files.copy({
    sources: [{ ...source, version: entry.version }],
    destination,
    archive: { format, name, output },
  });
}
```

El trabajo devuelto es un resultado de admisión, no un comprobante de finalización. Lee `transfers`
y usa `controlTransfer` para pausar, reanudar o cancelar. Espera a **completed** e
inspecciona `cleanupPending` por separado; `bytes === totalBytes` no confirma
la restauración ni la publicación. Las capacidades pueden cambiar después de la observación, por lo que la admisión
y la ejecución vuelven a validar el formato seleccionado.

| Contrato | Significado |
| --- | --- |
| `FileLocation` | Nodo registrado, raíz exportada y ruta relativa a la raíz |
| `FileRoot`, `FileEntry` | Política de la raíz y metadatos/versión observados; los metadatos no otorgan autoridad |
| `FileDocument` | Contenido UTF-8 acotado, BOM y versión utilizados para guardados verificados |
| `FileArchiveCapabilities` | Formatos de nodo observados, modos de salida admitidos y limitaciones |
| `FileTransfer` | Fase duradera, progreso, evidencia de publicación, errores y estado de limpieza |

`FILE_ARCHIVE_FORMATS` enumera los formatos del protocolo; no garantiza que estén instalados
en un nodo. `fileNameError` y `fileStructureError` respaldan la validación orientativa en la interfaz de usuario;
el nodo aplica de forma independiente las comprobaciones de nombre, estructura y autorización.

## Referencias de diseño y puntos de extensión {#design-references-and-extension-points}

El modelo de interacción compara gestores representativos de entornos de escritorio, terminal y navegador; no pretende inventariar todos los gestores de archivos.

| Referencia | Principio aplicado |
| --- | --- |
| [WinSCP Commander](https://winscp.net/eng/docs/ui_commander) y [cola de transferencias](https://winscp.net/eng/docs/ui_queue) | Paneles independientes, origen/destino explícitos, progreso en segundo plano |
| [Total Commander](https://www.ghisler.com/featurel.htm) | Operaciones en dos paneles y trabajo de servidor a servidor |
| [Midnight Commander](https://source.midnight-commander.org/man/mc.html) | Navegación productiva por teclado y edición integrada |
| [Yazi](https://yazi-rs.github.io/docs/quick-start/) | Pestañas, navegación rápida y detalle progresivo |
| [Directory Opus](https://docs.dopus.com/doku.php?id=basic_concepts:the_lister) | Claridad de origen/destino y vistas independientes |
| [File Browser](https://github.com/filebrowser/filebrowser) y [Filestash](https://www.filestash.app/sftp-client.html) | Un espacio de trabajo en navegador que combina navegación, transferencia y edición |
| [VS Code Remote SSH](https://code.visualstudio.com/docs/remote/ssh) | Identidad remota visible durante la edición |

Prism proporciona pestañas con controles de cierre individuales, viewports de tabla, diálogos de confirmación, tema y disposición de la aplicación. MUI proporciona tablas, menús, rutas de navegación, diálogos adaptables y controles accesibles. CodeMirror proporciona el motor de edición de código con carga diferida en lugar de un segundo editor de texto enriquecido. No se reconstruye ningún paquete compartido de Titan/Prism para agregar el espacio de trabajo.

El trabajo futuro se separa deliberadamente del contrato de la v1: transferencia binaria autenticada directa, conciliación persistente de cargas desde el navegador, comparación y sincronización de directorios, búsqueda recursiva indexada, retención y cuotas configurables de papelera, códecs de vista previa más completos y concesiones delegadas opcionales por raíz para agentes. El acceso de los agentes debe ser una atenuación explícita de la autoridad humana, no un token de administración entregado al SDK de un proveedor. Consulta [arquitectura de agentes](./agents.md) y [acceso](./access.md).

Las instantáneas de archivos comprimidos activas y las tareas de restauración bloquean el traspaso del backend hasta que se estabilizan. El apagado del daemon cancela y drena sus subprocesos antes de cerrar el almacén privado de preparación.
