---
id: "es/omnitron/files"
slug: "/es/docs/omnitron/files"
title: "Espacio de trabajo de archivos"
description: "Navegue, edite y transfiera archivos entre nodos de Omnitron mediante el mismo contrato auditado de Console y CLI."
locale: "es"
canonicalId: "omnitron/files"
canonicalSha256: "22694c56932a3b14"
---

# Espacio de trabajo de archivos {#file-workspace}

Abra **Archivos** en Console. Los paneles **A** y **B** se abren ambos en el daemon local. Cada panel puede contener pestañas para ubicaciones locales y remotas. Abrir Archivos no contacta con ningún sistema de archivos remoto. Un nodo debe ejecutar un daemon de Omnitron compatible. Después de una actualización de nodo o un cambio de política, utilice el botón **Actualizar** del panel para recargar sus raíces disponibles y el listado de directorios. Los fallos de conexión y de permisos permanecen visibles hasta que un reintento tenga éxito; un nodo no disponible no se trata como un sistema de archivos vacío. Las operaciones de archivos utilizan la malla autenticada de Netron; no se requiere ningún servidor SFTP ni credenciales SSH almacenadas en el navegador.

**Local significa el host del daemon.** Subir y Descargar hacen referencia al equipo que ejecuta su navegador. Seleccionar un proyecto no restringe la autoridad sobre el sistema de archivos: este es un espacio de trabajo de administrador.

## Comenzar con una ubicación {#start-with-a-location}

1. Para trabajar de forma local, navegue directamente en cualquiera de los paneles. Para abrir otra ubicación, pulse **+** en ese panel y elija un nodo. Para comparar dos directorios en el mismo nodo, vuelva a elegir ese nodo. Escape cancela sin abrir ninguna pestaña ni leer el sistema de archivos remoto.
2. Un nodo que exporta una única área de archivos la abre directamente. El **Sistema de archivos** predeterminado es `/` en el host del daemon, dentro de sus permisos del sistema operativo. Si un nodo exporta varias áreas, elija una; las áreas de solo lectura están marcadas. La pestaña conserva su nodo, área e historial de directorios. Para cambiar de nodo o de área, abra otra pestaña. Si se revoca el acceso a un área, la pestaña lo informa y no cambia a un área diferente.
3. Abra un directorio mediante su nombre, Enter o Derecha. Cada listado que no sea raíz incluye **..**; pulsar Enter sobre él o Izquierda vuelve al directorio superior. La fila del directorio superior permanece disponible en directorios vacíos o filtrados y nunca es objeto de selección ni de mutación. Utilice las rutas de navegación, Atrás/Adelante, Superior o el editor de rutas para navegar. Cada panel admite ocho pestañas navegables de forma independiente.
4. Seleccione entradas con las casillas de verificación o Espacio; Shift+clic selecciona un rango. La barra de herramientas de navegación compacta mantiene visible la dirección de copia como **A → B** o **B → A**, con acciones de icono con nombre para Nueva carpeta, Subir y enfoque del panel. Copiar revisa el origen y el destino exactos antes de iniciar un trabajo del daemon.
5. Abra **Transferencias** para ver la fase, el progreso de archivos/bytes, la ruta actual, los fallos y Pausar/Reanudar/Cancelar. Para un directorio seleccionado, el diálogo de copia también ofrece Archivar y Empaquetar y restaurar. La cola distingue entre instantánea de origen, codificación, transferencia de bytes codificados, restauración y publicación; los bytes transferidos por sí solos no significan que el destino esté listo.

En ventanas estrechas, el selector A/B muestra un panel a la vez sin descartar el otro panel. En ventanas más anchas, arrastre el separador, o enfóquelo y pulse Izquierda/Derecha, para ajustar los anchos. Las listas se desplazan dentro del panel. Las páginas de directorio contienen hasta 200 entradas; **Cargar las siguientes 200 entradas** amplía la lista actual. El filtrado y la ordenación se aplican a las entradas cargadas; los directorios se ordenan primero. Las entradas ocultas están disponibles desde el menú del panel.

| Atajo, mientras el foco está dentro de un panel | Acción |
| --- | --- |
| Tab / Shift+Tab | Cambiar entre paneles de archivos, después de entrar desde el teclado o el puntero |
| Escape | Alternar entre la lista y las herramientas del panel; Tab en herramientas sigue los controles normales |
| F6 / Shift+F6 | Salir del panel hacia la región siguiente/anterior de Console |
| Enter / Espacio | Abrir / seleccionar la entrada enfocada |
| Izquierda / Derecha | Directorio superior / abrir el directorio enfocado |
| Arriba / Abajo | Mover el foco de fila |
| Alt+Izquierda / Alt+Derecha / Alt+Arriba | Atrás / adelante / superior |
| Ctrl/Command+L | Editar la ruta relativa a la raíz |
| F2 / F4 / F5 | Renombrar / editar / revisar copia al otro panel |
| Delete | Revisar el traslado de las entradas seleccionadas a la papelera |

La entrada por teclado desde la barra lateral llega al mismo destino de foco de lista que la entrada con puntero. Hacer clic en un campo o selector conserva el comportamiento nativo de entrada; los diálogos y el editor gestionan sus propias teclas. El cursor activo se muestra únicamente en su panel propietario, independientemente de los archivos seleccionados. Mantener pulsadas las teclas de navegación repite el movimiento por filas.

Los menús del panel también proporcionan Archivo nuevo, Nueva carpeta, Subir, Descargar y Restaurar desde la papelera. Los enlaces simbólicos se muestran pero no se siguen; navegue hasta la ruta de destino real. Los archivos especiales, sockets y dispositivos no se abren como contenido normal.

## Editar sin perder los cambios de otro escritor {#edit-without-losing-another-writers-change}

El editor se carga bajo demanda y admite archivos UTF-8 de hasta 1 MiB, ocho búferes, búsqueda/reemplazo, deshacer, números de línea y resaltado de JSON/JavaScript/TypeScript. Ctrl/Command+S guarda un búfer editable modificado. Los cambios de tema, ajuste de línea, etiqueta de lenguaje y solo lectura conservan la instancia de CodeMirror, el cursor y el historial de deshacer. El editor enfoca el documento activo, expone la línea/columna y la longitud de la selección, y ofrece un control de Ajuste de línea para líneas largas. F6 recorre pestañas, herramientas y documento dentro del diálogo; Escape puede minimizar el editor sin descartar los búferes. Los búferes permanecen en memoria cuando se minimiza el editor o cuando navega a otra sección de Console; una descarga de la página advierte sobre los búferes sin guardar. Se borran al cerrar sesión y no se almacenan en el almacenamiento del navegador.

Guardar requiere la versión devuelta por la lectura. Una versión obsoleta se rechaza, dejando el búfer intacto. **Guardar copia** crea un nombre de archivo diferente sin sobrescribir. **Recargar** requiere confirmación antes de reemplazar el búfer actual. Cerrar un búfer modificado requiere confirmación. Renombrar un archivo o su directorio superior dentro del espacio de trabajo actualiza las ubicaciones de los búferes abiertos sin perder el texto sin guardar; una versión ya obsoleta sigue siendo obsoleta. Se conservan el BOM UTF-8 y los finales de línea uniformes LF/CRLF/CR. Los finales de línea mixtos se previsualizan en modo de solo lectura. Los datos binarios y los archivos más grandes utilizan transferencias o descarga en su lugar.

Un archivo regular preparado en etapa intermedia se sincroniza antes de la publicación atómica. Los archivos de texto existentes conservan el propietario/grupo y los bits de permisos básicos. Las ACL, los atributos extendidos, el diseño disperso y las relaciones de enlaces duros no se conservan mediante el reemplazo o la copia de texto. Las comprobaciones de versión serializan las escrituras de Omnitron; no son una operación compare-and-swap del sistema operativo frente a procesos no relacionados. Evite editar un archivo de forma concurrente mediante otro programa con privilegios.

## Configurar el acceso por nodo {#configure-access-per-node}

La exportación predeterminada `/` no eleva el daemon a root. Los directorios y archivos ilegibles devuelven errores de permisos. Configure cada nodo de forma independiente en `~/.omnitron/config.json`, reinícielo mediante su despliegue controlado habitual e inspeccione **Archivos → Nodo → Raíz**. Fusione el campo `files` en el objeto JSON existente; conserve su configuración de rol, autenticación y transporte. Esta es la configuración del daemon, no un bloque `daemon` en el archivo `omnitron.config.ts` de un proyecto.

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
| `files.roots: [...]` | Reemplaza el valor predeterminado por exportaciones explícitas, hasta 32 raíces |
| `readOnly: true` en una raíz | Deniega edición, subidas, destino de copia, renombrado, papelera y restauración |
| `files.roots: []` o `files.enabled: false` | No exporta ningún directorio |

Los ID de raíz son identificadores estables de API; las etiquetas son de presentación. Las rutas deben ser absolutas. Las rutas de solicitud relativas a la raíz rechazan el recorrido de directorios, los nombres reservados de almacenamiento temporal, los caracteres de control y los componentes de enlaces simbólicos. Las raíces quedan fijadas a su ruta canónica e identidad de sistema de archivos durante todo el ciclo de vida del daemon. Cambiar un directorio fijado requiere una revisión de configuración y un reinicio. Estas comprobaciones restringen a los clientes de la API; no constituyen un entorno aislado del sistema operativo frente a un proceso local con privilegios que compita por reemplazar un directorio. Utilice identidades del sistema operativo o aislamiento de montajes para cargas de trabajo locales hostiles.

La seguridad estructural se aplica en cada nodo, independientemente de Console. La raíz exportada y los directorios críticos fijos del host (incluidos `/etc`, `/usr`, `/var`, `/System` y `/Users` en macOS, y sus alias o subdirectorios estructurales) no se pueden renombrar ni mover a la papelera. Añada `protectedPaths` a una raíz para entradas específicas de la aplicación, usando rutas relativas a la raíz. Una entrada protegida y sus ancestros no se pueden reubicar; los elementos secundarios ordinarios siguen siendo explorables, editables y renombrables según los permisos existentes de la raíz. Esto es una protección estructural, no un bloqueo general de escritura del sistema de archivos ni un entorno aislado del sistema operativo. Las rutas personalizadas se suman a las salvaguardas fijas.

Renombrar cambia un nombre dentro del mismo directorio superior. Tanto la interfaz de usuario como el nodo rechazan nombres vacíos o reservados, barras inclinadas, caracteres de control y nombres que superen los 255 bytes UTF-8. El formulario valida antes del envío; las solicitudes directas por API/CLI reciben las mismas comprobaciones en el nodo. `protectedPaths` devuelto con las raíces es una proyección informativa de la interfaz de usuario, no una autorización. Los nodos más antiguos necesitan una actualización del backend para aplicar la nueva política.

Las escrituras temporales y la papelera recuperable residen en un directorio privado `.omnitron-files` en el directorio superior del elemento, dentro del sistema de archivos de destino. El directorio debe pertenecer al usuario del daemon y tener el modo 0700. Está oculto en los listados y no se puede direccionar a través de la API. Esto permite una exportación de `/` sin requerir permiso de escritura en `/`, y evita problemas de renombrado atómico entre sistemas de archivos.

## Protocolo de transferencia y recuperación {#transfer-protocol-and-recovery}

`OmnitronFiles` es el servicio orientado a usuarios humanos compartido por Console y la CLI. Todos los métodos públicos requieren `admin`; las llamadas sensibles revalidan la sesión humana actual de forma independiente a la autorización de transporte en caché. Las lecturas de contenido y las intenciones de escritura se auditan. La persistencia obligatoria de la intención falla en modo cerrado. El contenido de los archivos y las cargas útiles de los fragmentos no se escriben en los detalles de auditoría.

`OmnitronFileNode` es el endpoint de malla autenticado. Requiere una identidad `service_role` firmada con un sujeto `mesh:` y acepta la unión tipada de solicitudes de archivo v1, nunca nombres de RPC arbitrarios ni comandos de shell. El par del plano de control delimita el espacio de nombres de la identidad del actor; los recibos de subida y la papelera pertenecen a ese actor. El nodo maestro resuelve los ID de nodo registrados mediante el `SlaveConnector` existente. Las credenciales de navegador humano no pueden invocar este endpoint interno. El transporte TCP de la flota transporta la identidad verificada del par al mismo contexto de invocación utilizado por los guardias de servicio y la auditoría; la ausencia de identidad falla en modo cerrado.

La admisión de subidas tiene una clave de idempotencia generada por el llamador, persistida antes de la solicitud remota de inicio para que una respuesta perdida no asigne otra sesión. Una copia primero crea un manifiesto acotado y luego transfiere un bloque verificado a la vez. El nodo receptor sincroniza los bytes antes de avanzar su acuse de recibo duradero. Las tramas duplicadas solo se aceptan cuando su contenido ya confirmado coincide. SHA-256 protege cada bloque; la confirmación registra el hash completo de destino. La publicación de archivos regulares utiliza un enlace sin sobrescritura desde el área de preparación privada, por lo que los archivos parciales no son visibles con su nombre final. Una respuesta de confirmación perdida se reconcilia con el inodo de destino y el recibo registrados, en lugar de repetirse ciegamente como una nueva copia.

El transporte actual utiliza tramas base64 de 256 KiB sobre el RPC de Netron existente. Proporciona memoria acotada y contrapresión explícita con aproximadamente un tercio de sobrecarga de codificación. Actualmente, los bytes entre nodos pasan a través del daemon coordinador, no del navegador. Los flujos binarios directos entre pares y los carriles de transferencia adaptativos paralelos son optimizaciones futuras del protocolo, no garantías actuales.

El coordinador persiste los manifiestos y el progreso en el almacén de estado existente del daemon. Los trabajos reiniciados quedan en estado **interrumpido** y requieren una acción explícita de reanudación. Los nuevos trabajos persisten su solicitud original, de modo que la reanudación explícita pueda reintentar la planificación interrumpida. Los trabajos heredados sin esa solicitud requieren una nueva copia. Un plan de archivo empaquetado ya guardado siempre reutiliza su instantánea inmutable admitida, en lugar de volver a capturar silenciosamente los archivos de origen modificados. La pausa surte efecto en el siguiente punto de control; el bloque en curso puede finalizar. La autoridad actual se vuelve a comprobar durante la planificación y entre bloques de transferencia. La cancelación elimina la preparación inacabada cuando se conoce su resultado; nunca revierte archivos ya publicados. Una confirmación ambigua debe reconciliarse antes de la cancelación.

En el modo ordinario **Archivos**, los archivos de destino existentes nunca se sobrescriben y los directorios existentes pueden recibir entradas copiadas adicionales. La copia es una operación por archivo, no una instantánea transaccional del árbol: los cambios en el origen hacen que falle la comprobación de versión de ese archivo, y los archivos completados anteriormente permanecen. Un cambio en el directorio de origen después de la creación del manifiesto no convierte al manifiesto en un espejo en vivo.

| Límite | Valor actual |
| --- | --- |
| Editor de texto | 1 MiB UTF-8, 8 búferes de navegador |
| Directorio | 10 000 entradas; 200 por página |
| Manifiesto de copia | 200 orígenes seleccionados, 10 000 entradas, 32 componentes de ruta |
| Carga útil de archivo / copia | 100 GiB |
| Trabajos simultáneos del coordinador | 4 |
| Preparación / restauración de empaquetados por nodo | 2 / 2 |
| Solicitudes simultáneas al nodo / escrituras sin finalizar | 32 / 32 |
| Trabajos retenidos | 100; los trabajos completados/cancelados con limpieza confirmada liberan espacio |
| Recibos de subida/papelera por nodo | 1 000 de cada tipo; las escrituras sin finalizar y la papelera sin restaurar nunca caducan automáticamente |
| Descarga portátil en navegador | 32 MiB; utilice la CLI para archivos más grandes |

El coordinador acusa recibo de los recibos finales solo después de persistir su siguiente cursor; esto libera capacidad de recibos sin eliminar los archivos publicados. Las subidas desde el navegador y la CLI confirman el recibo tras recibir una confirmación exitosa. Los recibos completados o abortados sin acuse pueden reclamarse después de 30 días cuando el diario está lleno. Los recibos de papelera restaurados pueden reclamarse cuando el registro está lleno. Alcanzar el límite sin registros reclamables falla de forma explícita; los archivos no se purgan silenciosamente. La restauración reconcilia un traslado que tuvo éxito antes de que fallara el acuse en su diario, utilizando la identidad original del sistema de archivos; un destino no relacionado sigue considerándose un conflicto. La papelera consume espacio en disco hasta que se restaura o la gestiona un administrador fuera del espacio de trabajo. La purga permanente y las cuotas de disco configurables aún no están implementadas. No utilice el espacio de trabajo como sistema de copias de seguridad.

El progreso de subida/descarga en el navegador pertenece a esa página; abandonarla o cerrarla puede interrumpir estas operaciones. Las transferencias de nodo a nodo pertenecen al daemon. Después de que una subida en el navegador pierda su respuesta de publicación, inspeccione el recibo mostrado antes de reintentar. No asuma que un error de red significa que no se publicó ningún archivo.

## Copiar un directorio mediante un archivo empaquetado {#copy-a-directory-through-an-archive}

Seleccione exactamente un directorio, elija el destino en el otro panel y abra Copiar.
El modo de salida es explícito:

| Modo | Resultado |
| --- | --- |
| **Archivos** | Copia recursiva ordinaria; cada archivo se publica por separado |
| **Archivo empaquetado** | Un nuevo archivo empaquetado en el destino, sin extracción |
| **Empaquetar y restaurar** | Un archivo empaquetado de origen transferido y verificado, y luego restaurado en una nueva carpeta de destino |

El selector de formato aparece tras una sonda de capacidades en los nodos elegidos. Los
adaptadores compatibles cubren TAR, TAR con gzip/bzip2/xz/Zstandard, ZIP y 7-Zip cuando los códecs
requeridos superan su sonda. La disponibilidad de empaquetado se comprueba en el origen;
la restauración también requiere el decodificador en el destino. La sonda actual de destino exige un par
codificador/decodificador local funcional; las instalaciones de solo decodificador no se anuncian. Actualmente, 7-Zip solo produce archivos empaquetados. Los formatos nunca se infieren a partir de
extensiones de archivo ni se muestran como disponibles simplemente porque exista un ejecutable.
El nombre de archivo elegido para el empaquetado debe terminar en la extensión del formato; una carpeta restaurada
utiliza un nombre simple validado. Las capacidades muestran su hora de observación y pueden
reintentarse tras un nodo no disponible; la copia ordinaria sigue estando disponible.

El origen crea una instantánea privada con un manifiesto acotado, verifica cada archivo
y vuelve a comprobar el árbol antes de codificar. Solo se aceptan archivos regulares y directorios:
nada de enlaces simbólicos, dispositivos, raíces exportadas ni árboles estructurales protegidos. Los límites
son 10 000 entradas, 32 componentes de ruta y 100 GiB tanto para los bytes de origen como para los bytes
codificados. El almacenamiento de la instantánea de origen y los datos codificados consumen disco hasta que finalizan o se
cancelan. La pausa detiene el trabajo del coordinador en los puntos de control; el trabajo de
instantánea o restauración ya admitido en un nodo puede finalizar. Las tareas nativas activas de empaquetado también bloquean el traspaso del backend; el apagado las cancela y las drena antes de liberar su diario. La cancelación solicita la limpieza y preserva
una publicación sin resolver para su recuperación explícita.

Los archivos empaquetados utilizan el recibo habitual de publicación atómica de archivos. Los directorios restaurados
utilizan una reserva exclusiva de destino e identidades registradas del sistema de archivos:
las entradas existentes nunca se reemplazan y la carpeta puede hacerse visible mientras se publica su
contenido verificado. Esto **no** es un renombrado atómico de árbol. La cola
marca la publicación incompleta; Reanudar reconcilia el mismo recibo en lugar de
iniciar otra copia. Los consumidores deben esperar al estado **completado** antes de usar esa
carpeta. Las utilidades de archivado solo emiten bytes; no eligen rutas del sistema de archivos ni
extraen entradas del archivo en directorios públicos. El manifiesto admitido determina las
rutas, longitudes y hashes. Los archivos restaurados conservan los bits de permiso básicos del manifiesto. La codificación portátil de archivos empaquetados preserva los bits de ejecución/grupo/otros mientras garantiza lectura del propietario para archivos y lectura/escritura/búsqueda del propietario para directorios; la propiedad, las ACL y los atributos extendidos no se transportan.

Si la copia o la cancelación ha finalizado pero no se puede confirmar la eliminación de la instantánea de origen o la limpieza del recibo de
destino, el resultado permanece como completado/cancelado con
**limpieza pendiente**. **Reintentar limpieza** (CLI `files resume`) reintenta únicamente esa limpieza. No repite
la transferencia ni sobrescribe el destino. Estos trabajos se retienen hasta que se confirma la limpieza.

## CLI {#cli}

`omnitron files` utiliza el mismo servicio. Todos los comandos admiten el modo global `--json`. La CLI local tiene la identidad de confianza del socket local; no hereda la cuenta del navegador, por lo que su propiedad de transferencias y papelera es independiente.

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

`files upload <path> --from <local-file> --root <id>` transmite fragmentos verificados en flujo continuo. `files download <path> --to <new-local-file> --root <id>` prepara localmente el archivo y rechaza la sobrescritura. Tras una subida ambigua, `files upload-status <id>`, `files upload-finish <id>` y `files upload-abort <id>` inspeccionan o reconcilian su recibo en el `--node` seleccionado. Finish no puede publicar datos incompletos; abort no puede descartar un recibo en confirmación sin resolver.

## Clientes de API tipados {#typed-api-clients}

El mismo servicio autenticado está disponible a través de `IOmnitronFilesService` desde
`@omnitron-dev/omnitron/dto/services`. Obtenga su proxy `OmnitronFiles` mediante su
conexión autenticada de Netron existente; las llamadas de usuario humano requieren la misma sesión de administrador
activa que Console. No llame directamente al endpoint interno de la malla.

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
y utilice `controlTransfer` para pausar, reanudar o cancelar. Espere al estado **completado** e
inspeccione `cleanupPending` por separado; `bytes === totalBytes` no confirma la
restauración ni la publicación. Las capacidades pueden cambiar después de la observación, por lo que la admisión
y la ejecución vuelven a validar el formato seleccionado.

| Contrato | Significado |
| --- | --- |
| `FileLocation` | Nodo registrado, raíz exportada y ruta relativa a la raíz |
| `FileRoot`, `FileEntry` | Política de raíz y metadatos/versión observados; los metadatos no otorgan autoridad |
| `FileDocument` | Contenido UTF-8 acotado, BOM y versión utilizada para guardados verificados |
| `FileArchiveCapabilities` | Formatos observados del nodo, modos de salida admitidos y limitaciones |
| `FileTransfer` | Fase duradera, progreso, evidencia de publicación, errores y estado de limpieza |

`FILE_ARCHIVE_FORMATS` enumera los formatos del protocolo; no garantiza que estén instalados
en un nodo. `fileNameError` y `fileStructureError` ofrecen validación orientativa en la interfaz de usuario;
el nodo aplica de forma independiente las comprobaciones de nombre, estructura y autorización.

## Referencias de diseño y puntos de extensión {#design-references-and-extension-points}

El modelo de interacción compara gestores representativos en entornos de escritorio, terminal y navegador; no pretende inventariar cada gestor de archivos.

| Referencia | Principio aplicado |
| --- | --- |
| [WinSCP Commander](https://winscp.net/eng/docs/ui_commander) y [cola de transferencias](https://winscp.net/eng/docs/ui_queue) | Paneles independientes, origen/destino explícitos, progreso en segundo plano |
| [Total Commander](https://www.ghisler.com/featurel.htm) | Operaciones de dos paneles y trabajo de servidor a servidor |
| [Midnight Commander](https://source.midnight-commander.org/man/mc.html) | Navegación productiva con teclado y edición integrada |
| [Yazi](https://yazi-rs.github.io/docs/quick-start/) | Pestañas, navegación rápida y detalle progresivo |
| [Directory Opus](https://docs.dopus.com/doku.php?id=basic_concepts:the_lister) | Claridad entre origen/destino y vistas independientes |
| [File Browser](https://github.com/filebrowser/filebrowser) y [Filestash](https://www.filestash.app/sftp-client.html) | Un espacio de trabajo en el navegador que combina navegación, transferencia y edición |
| [VS Code Remote SSH](https://code.visualstudio.com/docs/remote/ssh) | Identidad remota visible durante la edición |

Prism proporciona pestañas con controles de cierre individuales, áreas de visualización de tablas, cuadros de diálogo de confirmación, tema y diseño de la aplicación. MUI proporciona tablas, menús, rutas de navegación, cuadros de diálogo adaptables y controles accesibles. CodeMirror proporciona el motor de edición de código con carga diferida en lugar de un segundo editor de texto enriquecido. No se reconstruye ningún paquete compartido de Titan/Prism para añadir el espacio de trabajo.

El trabajo futuro se separa deliberadamente del contrato v1: transferencia binaria autenticada directa, conciliación persistente de cargas desde el navegador, comparación y sincronización de directorios, búsqueda recursiva indexada, retención y cuotas configurables de papelera, códecs de vista previa más completos y concesiones delegadas opcionales por raíz para agentes. El acceso de los agentes debe ser una atenuación explícita de la autoridad humana, no un token de administrador entregado a un SDK de proveedor. Consulte [arquitectura de agentes](./agents.md) y [acceso](./access.md).

Las instantáneas de archivo activas y las tareas de restauración bloquean el traspaso del backend hasta que se estabilizan. El apagado del daemon cancela y drena sus subprocesos antes de cerrar el almacén privado de preparación.
