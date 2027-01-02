---
id: "es/omnitron/files"
slug: "/es/docs/omnitron/files"
title: "Espacio de trabajo de archivos"
description: "Navega, edita y transfiere archivos entre nodos de Omnitron mediante el mismo contrato auditado de Console y CLI."
locale: "es"
canonicalId: "omnitron/files"
canonicalSha256: "6c07a0cf0c1b5f45"
---

# Espacio de trabajo de archivos {#file-workspace}

Abre **Archivos** en Console. Los paneles **A** y **B** se abren ambos en el daemon local. Cada panel puede contener pestañas para ubicaciones locales y remotas. Abrir Archivos no contacta con ningún sistema de archivos remoto. Un nodo debe ejecutar un daemon de Omnitron compatible. Tras una actualización de nodo o un cambio de política, usa el botón **Actualizar** del panel para recargar sus raíces disponibles y el listado de directorios. Los fallos de conexión y permisos permanecen visibles hasta que un reintento tenga éxito; un nodo no disponible no se trata como un sistema de archivos vacío. Las operaciones de archivos utilizan la malla autenticada de Netron; no se requiere ningún servidor SFTP ni credenciales SSH almacenadas en el navegador.

**Local significa el host del daemon.** Subir y Descargar se refieren al equipo que ejecuta tu navegador. Seleccionar un proyecto no restringe la autoridad sobre el sistema de archivos: este es un espacio de trabajo de administrador.

## Comienza con una ubicación {#start-with-a-location}

1. Para trabajar en local, navega de inmediato en cualquiera de los paneles. Para abrir otra ubicación, pulsa **+** en ese panel y elige un nodo. Para comparar dos directorios en el mismo nodo, vuelve a elegir ese nodo. Escape cancela sin abrir ninguna pestaña ni leer el sistema de archivos remoto.
2. Un nodo que exporta una única área de archivos la abre directamente. El **Sistema de archivos** predeterminado es `/` en el host del daemon, dentro de los permisos de su sistema operativo. Si un nodo exporta varias áreas, elige una; las áreas de solo lectura están marcadas. La pestaña conserva su historial de nodo, área y directorio. Para cambiar de nodo o de área, abre otra pestaña. Si se revoca el acceso a un área, la pestaña lo informa y no cambia a un área diferente.
3. Abre un directorio con su nombre, Enter o Right. Cada listado que no sea la raíz incluye **..**; pulsar Enter sobre él o Left vuelve al directorio padre. La fila del directorio padre permanece disponible en directorios vacíos o filtrados y nunca es un objetivo de selección ni de mutación. Usa las migas de pan de ruta, Atrás/Adelante, Padre o el editor de rutas para navegar. Cada panel admite ocho pestañas navegables de forma independiente.
4. Selecciona entradas con las casillas de verificación o con Space; Shift+clic selecciona un rango. La barra de herramientas de navegación compacta mantiene visible la dirección de copia como **A → B** o **B → A**, con acciones de icono con nombre para Nueva carpeta, Subir y enfoque del panel. Copiar revisa el origen y el destino exactos antes de iniciar un trabajo del daemon.
5. Abre **Transferencias** para ver la fase, el progreso de archivos/bytes, la ruta actual, los fallos y Pausar/Reanudar/Cancelar. Para un directorio seleccionado, el diálogo de copia también ofrece Archivar y Empaquetar y restaurar. La cola distingue entre instantánea de origen, codificación, transferencia de bytes codificados, restauración y publicación; los bytes transferidos por sí solos no significan que el destino esté listo.

En ventanas estrechas, el selector A/B muestra un panel a la vez sin descartar el otro panel. En ventanas más anchas, arrastra el separador, o enfócalo y pulsa Left/Right, para ajustar los anchos. Las listas se desplazan dentro del panel. Las páginas de directorio contienen hasta 200 entradas; **Cargar las siguientes 200 entradas** amplía la lista actual. El filtrado y la ordenación se aplican a las entradas cargadas; los directorios se ordenan primero. Las entradas ocultas están disponibles desde el menú del panel.

| Atajo, mientras el foco está dentro de un panel | Acción |
| --- | --- |
| Tab / Shift+Tab | Cambiar de panel de archivos, tras entrar desde teclado o puntero |
| Escape | Alternar entre la lista y las herramientas del panel; Tab en las herramientas sigue los controles normales |
| F6 / Shift+F6 | Salir del panel hacia la región siguiente/anterior de Console |
| Enter / Space | Abrir / seleccionar la entrada enfocada |
| Left / Right | Directorio padre / abrir el directorio enfocado |
| Up / Down | Mover el foco de fila |
| Alt+Left / Alt+Right / Alt+Up | Atrás / adelante / padre |
| Ctrl/Command+L | Editar la ruta relativa a la raíz |
| F2 / F4 / F5 | Renombrar / editar / revisar copia al otro panel |
| Delete | Revisar el envío de las entradas seleccionadas a la papelera |

La entrada por teclado desde la barra lateral aterriza en el mismo objetivo de foco de lista que la entrada por puntero. Hacer clic en un campo o selector mantiene el comportamiento nativo de entrada; los diálogos y el editor gestionan sus propias teclas. El cursor activo se muestra solo en el panel al que pertenece, independientemente de los archivos seleccionados. Mantener pulsadas las teclas de navegación repite el movimiento de fila.

Los menús de panel también proporcionan Nuevo archivo, Nueva carpeta, Subir, Descargar y Restaurar de la papelera. Los enlaces simbólicos se muestran pero no se siguen; navega hasta la ruta de destino real. Los archivos especiales, sockets y dispositivos no se abren como contenido regular.

## Edita sin perder los cambios de otro escritor {#edit-without-losing-another-writers-change}

El editor se carga bajo demanda y admite archivos UTF-8 de hasta 1 MiB, ocho búferes, buscar/reemplazar, deshacer, números de línea y resaltado de JSON/JavaScript/TypeScript. Ctrl/Command+S guarda un búfer editable modificado. Los cambios de tema, ajuste de línea, etiqueta de lenguaje y solo lectura conservan la instancia de CodeMirror, el cursor y el historial de deshacer. El editor enfoca el documento activo, expone línea/columna y longitud de la selección, y ofrece un control de Ajuste de línea para líneas largas. F6 recorre pestañas, herramientas y documento dentro del diálogo; Escape puede minimizar el editor sin descartar los búferes. Los búferes permanecen en memoria cuando el editor se minimiza o navegas a otra sección de Console; una descarga de página advierte sobre búferes sin guardar. Se limpian al cerrar sesión y no se almacenan en el almacenamiento del navegador.

Guardar requiere la versión devuelta por la lectura. Una versión obsoleta se rechaza, dejando el búfer intacto. **Guardar copia** crea un nombre de archivo diferente sin sobrescribir. **Recargar** requiere confirmación antes de reemplazar el búfer actual. Cerrar un búfer modificado requiere confirmación. Renombrar un archivo o su directorio padre dentro del espacio de trabajo actualiza las ubicaciones de los búferes abiertos sin perder el texto sin guardar; una versión que ya estaba obsoleta sigue siendo obsoleta. Se conservan el BOM de UTF-8 y los saltos de línea uniformes LF/CRLF/CR. Los saltos de línea mixtos se previsualizan en modo de solo lectura. Los datos binarios y los archivos más grandes usan transferencias o descarga en su lugar.

Un archivo regular preparado se sincroniza antes de su publicación atómica. Los archivos de texto existentes conservan propietario/grupo y bits básicos de permisos. Las ACL, los atributos extendidos, el diseño disperso y las relaciones de enlaces duros no se conservan mediante el reemplazo de texto ni la copia. Las comprobaciones de versión serializan las escrituras de Omnitron; no constituyen una operación atómica de comparación e intercambio del sistema operativo frente a procesos no relacionados. Evita editar un archivo concurrentemente mediante otro programa con privilegios.

## Configura el acceso por nodo {#configure-access-per-node}

La exportación predeterminada `/` no eleva el daemon a root. Los directorios y archivos ilegibles devuelven errores de permiso. Configura cada nodo de forma independiente en `~/.omnitron/config.json`, reinícialo mediante tu despliegue controlado habitual e inspecciona **Archivos → Nodo → Raíz**. Combina el campo `files` en el objeto JSON existente; conserva su rol y sus ajustes de autenticación y transporte. Esta es configuración del daemon, no un bloque `daemon` en el `omnitron.config.ts` de un proyecto.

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
| `files` omitido, o `files: { enabled: true }` | Acceso de administrador a la raíz del sistema de archivos `/` |
| `files.roots: [...]` | Reemplaza el valor predeterminado con exportaciones explícitas, hasta 32 raíces |
| `readOnly: true` en una raíz | Deniega edición, subidas, destino de copia, renombrado, papelera y restauración |
| `files.roots: []` o `files.enabled: false` | No exporta ningún directorio |

Los ID de raíz son identificadores de API estables; las etiquetas son de presentación. Las rutas deben ser absolutas. Las rutas de solicitud relativas a la raíz rechazan el recorrido transversal, los nombres reservados de preparación, los caracteres de control y los componentes de enlace simbólico. Las raíces quedan fijadas a su ruta canónica y a su identidad de sistema de archivos durante todo el ciclo de vida del daemon. Cambiar un directorio fijado requiere una revisión de configuración y un reinicio. Estas comprobaciones restringen a los clientes de la API; no forman un entorno aislado del sistema operativo frente a un proceso local con privilegios que compita por el reemplazo de directorios. Usa identidades del sistema operativo o aislamiento de montajes para cargas de trabajo locales hostiles.

La seguridad estructural se aplica en cada nodo, independientemente de Console. La raíz
exportada y los directorios críticos fijos del host (incluidos `/etc`, `/usr`, `/var`,
`/System` y `/Users` en macOS, y sus alias o subdirectorios estructurales) no pueden
renombrarse ni moverse a la papelera. Añade `protectedPaths` a una raíz para entradas
específicas de la aplicación, usando rutas relativas a la raíz. Una entrada protegida y
sus ancestros no pueden reubicarse; los hijos ordinarios siguen siendo navegables,
editables y renombrables según los permisos de raíz existentes. Esta es una protección
estructural, no un bloqueo general de escritura del sistema de archivos ni un entorno
aislado del sistema operativo. Las rutas personalizadas se suman a las salvaguardas fijas.

Renombrar cambia un nombre dentro del mismo directorio padre. Tanto la interfaz de usuario
como el nodo rechazan nombres vacíos o reservados, barras inclinadas, caracteres de
control y nombres que superen los 255 bytes UTF-8. El formulario valida antes del envío;
las solicitudes directas de API/CLI reciben las mismas comprobaciones del nodo.
`protectedPaths` devuelto con las raíces es una proyección informativa para la interfaz de
usuario, no una autorización. Los nodos antiguos necesitan una actualización del backend
para aplicar la nueva política.

Las escrituras temporales y la papelera recuperable residen en un directorio privado
`.omnitron-files` dentro del directorio padre del elemento, en el sistema de archivos de
destino. El directorio debe pertenecer al usuario del daemon y tener modo 0700. Está
oculto en los listados y no puede direccionarse a través de la API. Esto permite una
exportación `/` sin requerir permiso de escritura en `/`, y evita problemas de renombrado
atómico entre sistemas de archivos.

## Protocolo de transferencia y recuperación {#transfer-protocol-and-recovery}

`OmnitronFiles` es el servicio orientado a usuarios humanos compartido por Console y la CLI. Todos los métodos públicos requieren `admin`; las llamadas sensibles revalidan la sesión humana actual de forma independiente a la autorización de transporte en caché. Las lecturas de contenido y las intenciones de escritura se auditan. La persistencia de intención requerida falla de forma cerrada. El contenido de los archivos y las cargas útiles de los fragmentos no se escriben en los detalles de auditoría.

`OmnitronFileNode` es el punto de conexión autenticado de la malla. Requiere una identidad `service_role` firmada con un sujeto `mesh:` y acepta la unión tipada de solicitudes de archivo v1, nunca nombres RPC arbitrarios ni comandos de shell. El par del plano de control asigna un espacio de nombres a la identidad del actor; los recibos de carga y la papelera pertenecen a ese actor. El maestro resuelve los ID de nodo registrados mediante el `SlaveConnector` existente. Las credenciales humanas del navegador no pueden invocar este punto de conexión interno. El transporte TCP de la flota transporta la identidad verificada del par al mismo contexto de invocación utilizado por los guardias de servicio y la auditoría; si falta la identidad, falla de forma cerrada.

La admisión de carga tiene una clave de idempotencia generada por el llamador, persistida antes de la solicitud remota de inicio para que una respuesta perdida no asigne otra sesión. Una copia primero crea un manifiesto acotado y luego transfiere un bloque verificado a la vez. El nodo receptor sincroniza los bytes antes de avanzar su confirmación duradera. Las tramas duplicadas se aceptan solo cuando su contenido ya confirmado coincide. SHA-256 protege cada bloque; el commit registra el hash completo de destino. La publicación de archivos regulares utiliza un enlace sin sobrescritura desde un área de preparación privada, de modo que los archivos parciales no sean visibles bajo su nombre final. Una respuesta de commit perdida se concilia contra el inodo de destino y el recibo registrados, en lugar de repetirse a ciegas como una copia nueva.

Las transferencias de archivos ordinarias utilizan tramas base64 en serie de 256 KiB sobre el RPC existente de Netron (`capacity = 1`), lo que proporciona memoria acotada y contrapresión explícita con aproximadamente un tercio de sobrecarga de codificación. Las transferencias admitidas de archivadores inmutables locales negocian tramas base64 de hasta 2 MiB (encauzadas en paralelo hasta `min(6, floor(4 MiB / limit))` RPC en curso con retiro duradero ordenado) y reutilización de miembros TAR en el lado del receptor basada únicamente en resúmenes (*digest*) de hasta 8 MiB (`reuseArchiveChunk`). Actualmente, los bytes entre nodos pasan por el demonio coordinador, no por el navegador. Los flujos binarios directos entre pares siguen siendo optimizaciones futuras del protocolo, no garantías actuales.

El coordinador persiste los manifiestos y el progreso en el almacén de estado existente del demonio. Los trabajos reiniciados pasan a estar **interrumpidos** y requieren una acción explícita de Reanudar. Los trabajos nuevos persisten su solicitud original, de modo que Reanudar de forma explícita puede reintentar la planificación interrumpida. Los trabajos heredados sin esa solicitud requieren una copia nueva. Un plan de archivador ya guardado siempre reutiliza su instantánea inmutable admitida, en lugar de volver a capturar silenciosamente archivos de origen modificados. La pausa surte efecto en el siguiente punto de control; el bloque en curso puede finalizar. La autoridad actual se vuelve a comprobar durante la planificación y entre bloques de transferencia. Cancelar elimina el área de preparación sin terminar cuando se conoce su resultado; nunca revierte archivos ya publicados. Un commit ambiguo debe conciliarse antes de cancelar.

En el modo ordinario **Archivos**, los archivos de destino existentes nunca se sobrescriben y los directorios existentes pueden recibir entradas copiadas adicionales. La copia es una operación por archivo, no una instantánea transaccional del árbol: los cambios en el origen hacen que falle la comprobación de versión de su archivo, y los archivos completados anteriormente permanecen. Que un directorio de origen cambie después de crear el manifiesto no convierte el manifiesto en un espejo en vivo.

| Límite | Valor actual |
| --- | --- |
| Editor de texto | 1 MiB UTF-8, 8 búferes del navegador |
| Directorio | 10 000 entradas; 200 por página |
| Manifiesto de copia | 200 orígenes seleccionados, 10 000 entradas, 32 componentes de ruta |
| Carga útil de archivo / copia | 100 GiB |
| Trabajos simultáneos del coordinador | 4 |
| Preparación / restauración de archivadores por nodo | 2 / 2 |
| Solicitudes simultáneas al nodo / escrituras sin terminar | 32 / 32 |
| Trabajos retenidos | 100; los trabajos completados/cancelados con limpieza confirmada liberan espacio |
| Recibos de carga/papelera del nodo | 1000 cada uno; las escrituras sin terminar y la papelera sin restaurar nunca caducan automáticamente |
| Descarga portátil en el navegador | 32 MiB; use la CLI para archivos más grandes |

El coordinador confirma los recibos finales solo después de persistir su siguiente cursor; esto libera capacidad de recibos sin eliminar los archivos publicados. Las cargas desde el navegador y la CLI confirman tras recibir un commit exitoso. Los recibos completados/abortados no confirmados pueden reclamarse después de 30 días cuando el diario está lleno. Los recibos de papelera restaurados pueden reclamarse cuando está lleno. Alcanzar el límite sin registros reclamables falla explícitamente; los archivos no se purgan silenciosamente. La restauración concilia un movimiento que tuvo éxito antes de que fallara la confirmación de su diario, usando la identidad original del sistema de archivos; un destino no relacionado sigue siendo un conflicto. La papelera consume disco hasta que se restaura o la gestiona un administrador fuera del espacio de trabajo. La purga permanente y las cuotas de disco configurables aún no están implementadas. No utilice el espacio de trabajo como un sistema de copias de seguridad.

El progreso de carga/descarga en el navegador pertenece a esa página; salir de ella o cerrarla puede interrumpir estas operaciones, y desmontar el espacio de trabajo (incluso tras una revocación de acceso) cierra la admisión de transferencias de forma síncrona para que las promesas pendientes no emitan llamadas de seguimiento. El envío múltiple a la papelera informa el progreso parcial exacto (`Moved to trash: X of Y confirmed... Z not attempted`) si una entrada falla a mitad del lote. Las descargas del navegador leen y verifican el fragmento inicial incluso para archivos vacíos (de 0 bytes) con límites estrictos de EOF y tamaño. Las transferencias de nodo a nodo pertenecen al demonio. Después de que una carga del navegador pierda su respuesta de publicación, inspeccione el recibo mostrado antes de reintentar. No asuma que un error de red significa que no se publicó ningún archivo.

## Copiar un directorio mediante un archivador {#copy-a-directory-through-an-archive}

Seleccione exactamente un directorio, elija el destino del otro panel y abra Copiar.
El modo de salida es explícito:

| Modo | Resultado |
| --- | --- |
| **Archivos** | Copia recursiva ordinaria; cada archivo se publica por separado |
| **Archivador** | Un nuevo archivo empaquetado en el destino, sin extracción |
| **Empaquetar y restaurar** | Un archivador de origen transferido y verificado, y luego restaurado en una nueva carpeta de destino |

El selector de formato aparece después de un sondeo de capacidades en los nodos elegidos. Los adaptadores
compatibles cubren TAR, TAR con gzip/bzip2/xz/Zstandard, ZIP y 7-Zip cuando los
códecs requeridos superan su sondeo. La disponibilidad de archivado se comprueba en el origen;
la restauración requiere también el decodificador de destino. El sondeo actual de destino requiere un par codificador/decodificador local funcional; las instalaciones que solo tienen decodificador no se anuncian. Actualmente, 7-Zip solo produce archivos empaquetados. Los formatos nunca se infieren a partir de
extensiones de archivo ni se muestran como disponibles simplemente porque exista un ejecutable.
El nombre de archivo elegido para el archivador debe terminar en la extensión del formato; una carpeta restaurada
utiliza un nombre simple validado. Las capacidades muestran su hora de observación y pueden
reintentarse después de que un nodo no esté disponible; la copia ordinaria sigue estando disponible.

El origen crea una instantánea privada con un manifiesto acotado, verifica cada archivo
y vuelve a comprobar el árbol antes de codificar. Solo se aceptan archivos regulares y directorios:
no se admiten enlaces simbólicos, dispositivos, raíces exportadas ni árboles estructurales protegidos. Los límites
son 10 000 entradas, 32 componentes de ruta y 100 GiB cada uno para los bytes de origen y codificados.
El almacenamiento de la instantánea de origen y los datos codificados consumen disco hasta su finalización o
cancelación. Pausar detiene el trabajo del coordinador en los puntos de control; el trabajo de
instantánea/restauración ya admitido en un nodo puede finalizar. Las tareas nativas de archivado activas también bloquean el traspaso del backend; el apagado las cancela y las drena antes de liberar su diario. Cancelar solicita la limpieza y preserva
una publicación sin resolver para su recuperación explícita.

Los archivos empaquetados utilizan el recibo normal de publicación atómica de archivos. Los directorios restaurados
utilizan una reserva exclusiva de destino e identidades registradas del sistema de archivos:
las entradas existentes nunca se reemplazan y la carpeta puede volverse visible mientras se publica su
contenido verificado. Esto **no** es un cambio de nombre atómico de árbol. La cola
marca la publicación incompleta; Reanudar concilia el mismo recibo en lugar de
iniciar otra copia. Los consumidores deben esperar al estado **completado** antes de usar esa
carpeta. Las utilidades de archivado solo emiten bytes; no eligen rutas del sistema de archivos ni
extraen entradas de archivadores en directorios públicos. El manifiesto admitido determina
las rutas, longitudes y hashes. Los archivos restaurados conservan los bits de permisos básicos del manifiesto. La codificación portátil de archivadores preserva los bits de ejecución/grupo/otros mientras garantiza lectura para el propietario en archivos y lectura/escritura/búsqueda para el propietario en directorios; no se transportan la propiedad, las ACL ni los atributos extendidos.

Si la copia o la cancelación se han completado pero no se puede confirmar la eliminación de la instantánea de origen o la
limpieza del recibo de destino, el resultado permanece como completado/cancelado con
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

`files list --after <name> --revision <version>` solicita la siguiente página del directorio. `files save <path> --from <local-file> --version <version>` realiza un guardado verificado; `--version new` crea sin reemplazo. Una ejecución exitosa de `omnitron --json files save` devuelve los metadatos del archivo con su nueva revisión. Utilice esa revisión para la siguiente edición verificada. `files rename <path> --to <root-relative-path> --version <version>` y `files trash <path> --version <version>` requieren una versión observada explícita; el destino del cambio de nombre debe mantener el mismo directorio padre. Use `files trash-list --root <id>` y `files restore <trash-id> --node <id>` para la recuperación. `files mkdir <path> --root <id>` crea un directorio.

`files upload <path> --from <local-file> --root <id>` transmite fragmentos verificados en flujo (*streaming*). `files download <path> --to <new-local-file> --root <id>` prepara el archivo localmente y rechaza la sobrescritura. Tras una carga ambigua, `files upload-status <id>`, `files upload-finish <id>` y `files upload-abort <id>` inspeccionan o concilian su recibo en el `--node` seleccionado. Finalizar no puede publicar datos incompletos; abortar no puede descartar un recibo en proceso de commit sin resolver.

## Clientes de API tipados {#typed-api-clients}

El mismo servicio autenticado está disponible a través de `IOmnitronFilesService` desde
`@omnitron-dev/omnitron/dto/services`. Obtenga su proxy `OmnitronFiles` mediante su
conexión autenticada existente de Netron; las llamadas humanas requieren la misma sesión de administrador
activa que Console. No invoque directamente el punto de conexión interno de la malla.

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

El trabajo devuelto es un resultado de admisión, no un recibo de finalización. Lea `transfers`
y use `controlTransfer` para pausar, reanudar o cancelar. Espere a **completado** e
inspeccione `cleanupPending` por separado; `bytes === totalBytes` no confirma la
restauración ni la publicación. Las capacidades pueden cambiar después de la observación, por lo que la admisión
y la ejecución validan nuevamente el formato seleccionado.

| Contrato | Significado |
| --- | --- |
| `FileLocation` | Nodo registrado, raíz exportada y ruta relativa a la raíz |
| `FileRoot`, `FileEntry` | Política de la raíz y metadatos/versión observados; los metadatos no otorgan autoridad |
| `FileDocument` | Contenido UTF-8 acotado, BOM y versión utilizados para guardados verificados |
| `FileArchiveCapabilities` | Formatos observados del nodo, modos de salida admitidos y limitaciones |
| `FileTransfer` | Fase duradera, progreso, evidencia de publicación, errores y estado de limpieza |

`FILE_ARCHIVE_FORMATS` enumera los formatos del protocolo; no garantiza que estén instalados
en un nodo. `fileNameError` y `fileStructureError` admiten la validación informativa en la interfaz de usuario;
el nodo aplica de forma independiente las comprobaciones de nombre, estructura y autorización.

## Referencias de diseño y puntos de extensión {#design-references-and-extension-points}

El modelo de interacción compara gestores representativos en entornos de escritorio, terminal y navegador; no pretende inventariar todos los gestores de archivos.

| Referencia | Principio aplicado |
| --- | --- |
| [WinSCP Commander](https://winscp.net/eng/docs/ui_commander) y [cola de transferencias](https://winscp.net/eng/docs/ui_queue) | Paneles independientes, origen/destino explícitos, progreso en segundo plano |
| [Total Commander](https://www.ghisler.com/featurel.htm) | Operaciones de dos paneles y trabajo de servidor a servidor |
| [Midnight Commander](https://source.midnight-commander.org/man/mc.html) | Navegación productiva por teclado y edición integrada |
| [Yazi](https://yazi-rs.github.io/docs/quick-start/) | Pestañas, navegación rápida y detalle progresivo |
| [Directory Opus](https://docs.dopus.com/doku.php?id=basic_concepts:the_lister) | Claridad entre origen y destino y vistas independientes |
| [File Browser](https://github.com/filebrowser/filebrowser) y [Filestash](https://www.filestash.app/sftp-client.html) | Un espacio de trabajo en navegador que combina navegación, transferencia y edición |
| [VS Code Remote SSH](https://code.visualstudio.com/docs/remote/ssh) | Identidad remota visible durante la edición |

Prism proporciona pestañas con controles de cierre individuales, áreas de visualización de tablas, diálogos de confirmación, tema y diseño de la aplicación. MUI proporciona tablas, menús, rutas de navegación, diálogos responsivos y controles accesibles. CodeMirror proporciona el motor de edición de código con carga diferida en lugar de un segundo editor de texto enriquecido. No se recompila ningún paquete compartido de Titan/Prism para agregar el espacio de trabajo.

El trabajo futuro se separa deliberadamente del contrato v1: transferencia binaria autenticada directa, conciliación persistente de cargas desde el navegador, comparación/sincronización de directorios, búsqueda indexada recursiva, retención/cuotas configurables de papelera, códecs de vista previa más completos y concesiones delegadas opcionales por raíz para agentes. El acceso de los agentes debe ser una atenuación explícita de la autoridad humana, no un token de administrador entregado al SDK de un proveedor. Consulte [arquitectura de agentes](./agents.md) y [acceso](./access.md).

Las instantáneas de archivo activas y las tareas de restauración bloquean el traspaso del backend hasta que concluyen. El apagado del demonio cancela y drena sus subprocesos antes de cerrar el almacén privado de preparación.
