---
id: "es/omnitron/releases"
slug: "/es/docs/omnitron/releases"
title: "Lanzamientos y verificación"
description: "Compila a partir de commits fijados del proyecto y del runtime, verifica artefactos, atestigua en un stack y conserva una ruta de recuperación."
locale: "es"
canonicalId: "omnitron/releases"
canonicalSha256: "5ddac7f63569c6ef"
---

# Lanzamientos y verificación {#releases-and-verification}

`omnitron release` separa la compilación de un artefacto de su despliegue. Un
lanzamiento registra el **commit del proyecto** y el **commit de Omnitron**
utilizados para compilar sus aplicaciones. La compilación se ejecuta en
clonaciones limpias y almacena sus puertas de validación, artefactos y
manifiesto.

## Desarrollo local de SDK y despliegues desde el registro {#local-sdk-development-and-registry-deployments}

[Configura el registro](../getting-started/package-registry.md#project) para tu espacio de trabajo. Proporciona al ejecutor de compilación un lector independiente. Verifica que las versiones fijadas estén disponibles antes de crear un lanzamiento.

Confirma en Git las versiones exactas de la plataforma en tu catálogo de pnpm y
el archivo de bloqueo resultante del registro. Con una copia local del
framework, `omnitron sdk init` prepara un pequeño hook de pnpm para el
repositorio consumidor. Confirma ese hook y su archivo de bloqueo actualizado.
Detén las aplicaciones del árbol de trabajo antes de cambiar sus dependencias
instaladas. Desde el espacio de trabajo consumidor:

```sh
omnitron sdk dev /work/framework --stack dev
```

El comando compila los paquetes seleccionados y verifica su resolución física
en todos los importadores del espacio de trabajo. Un perfil privado en
`.omnitron/dev-sdk` proporciona las anulaciones locales y el bloqueo de pnpm a
las instalaciones normales, comandos de prueba e IDEs. Mantén el comando en
ejecución mientras editas la plataforma. Observa los cambios en el código
fuente, espera a que las compilaciones tengan éxito y luego actualiza las
aplicaciones en línea afectadas cuya política de observación esté habilitada en
el stack local indicado. Un frontend de Vite puede servir los módulos
compilados de los paquetes seleccionados a través de su ruta normal de HMR.
Omite `--stack` para gestionar la recarga de la aplicación por tu cuenta. Usa
`--no-watch` para instalar el perfil por separado. Reanuda con
`omnitron sdk dev --stack dev`. La selección guardada persiste, pero el
observador es un proceso en primer plano: se detiene cuando ese comando finaliza.

Al cambiar la selección, primero se conservan la instalación de dependencias
actual y las salidas de compilación en `OMNITRON_DEV_CACHE`. Esta copia de
recuperación es independiente de las copias de seguridad de la base de datos de
la aplicación: permite que `sdk recover` restaure los bytes exactos del SDK
anterior sin recompilar ni volver a resolver dependencias. Coloca la caché en un
volumen de desarrollo con espacio suficiente para los bytes retenidos
reportados. Una recompilación explícita de una sola ejecución o un inicio
revisado también conserva una copia de recuperación cuando la selección ya está
activa. Un acierto de caché de Turbo aún puede reemplazar archivos en el
directorio de salida.

Para árboles de `node_modules` de `8 MiB` o más, las instantáneas de
recuperación de desarrollo y del registro utilizan el **formato de imagen de
recuperación de SDK 1**: dos archivos privados (`data` como un flujo secuencial e
`index` que registra resúmenes SHA-256 por página, resúmenes de archivo, modos,
marcas de tiempo, directorios y enlaces simbólicos). Restaurar instantáneas de
formato 1 requiere una CLI que soporte el formato de imagen 1 (las instantáneas
de directorio anteriores siguen siendo legibles). `omnitron sdk dev --prepared`
lee la instalación en vivo y la imagen de recuperación de forma concurrente, y
`preflightRuntimeRegistrySdks` comprueba el estado de Git por adelantado,
verifica hasta dos raíces de SDK de forma concurrente y comparte evidencia
determinista de archivos analizados (`archiveScope`) entre lectores.

A partir de Omnitron 0.4.13, cada línea de progreso del SDK nombra la siguiente
fase e indica la duración de la fase completada junto con el tiempo total
transcurrido. El inventario mide los archivos seleccionados. La retención los
copia y comprueba las copias. La verificación vuelve a comprobar los archivos
originales y guarda la prueba de recuperación. El recuento de MiB reportado
cubre dependencias y salidas generadas.

Las lecturas de archivos, comprobaciones de entrada, cálculo de hashes de
recibos, verificación de archivos empaquetados y copias independientes se
ejecutan con concurrencia acotada (copias paralelas de árboles hermanos en
carriles compartidos, cálculo de hashes cancelable en hilos de trabajo para
árboles no triviales y un presupuesto compartido de descriptores de archivo
durante la verificación de archivos del framework instalado). Las líneas de
progreso informan los archivos regulares completados, enlaces simbólicos y MiB
lógicos como máximo una vez cada 2 segundos durante `retain` y una vez en
`verify` (cubriendo bytes lógicos, incluidos candidatos de caché descartados y
archivos clonados, no el uso físico de disco). La prueba registra el contenido,
los modos y los enlaces simbólicos en orden determinista. Si la copia falla,
todos los escritores activos terminan antes de eliminar el directorio privado de
preparación. La recuperación rechaza ediciones externas o una escritura
interrumpida cuya propiedad no pueda establecerse. Detén los consumidores de
origen antes de la recuperación; un tiempo de espera agotado no es prueba de que
un escritor antiguo se haya detenido.

Para un stack del árbol de trabajo detenido intencionadamente, confirma primero
que su última detención conservó la infraestructura. Obtén una revisión de
inicio reciente sobre ese estado detenido y luego proporciona su resumen al
observador del SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

El observador compila el SDK y solicita un inicio para esa detención. Las
primeras generaciones de aplicación confirmadas establecen los recibos del SDK.
Si la respuesta se pierde, inspecciona el estado reportado antes de volver a
intentarlo. Las aplicaciones que gestionan su propio HMR (`watch: false`) se
informan por separado. Añade `--no-watch` para un único inicio revisado.

`omnitron --json sdk status` informa el origen activo y el recuento de
importaciones verificadas. Añade `--explain` para un diagnóstico sin conexión
que compara los metadatos locales del registro, la revisión/árbol de la copia de
trabajo, el archivo de bloqueo/entradas, las versiones de SDK resueltas y
`previous.identity` (identificando recibos antiguos de macOS como
`device-changed-without-uuid` — los nuevos recibos de macOS vinculan el UUID de
volumen APFS + inodo para que los remontajes sigan siendo verificables, y
`verifyPreparedRegistryInputs` admite migrar desde recibos antiguos basados en
número de dispositivo) sin contactar al propietario de la ejecución
(`admission: "not-checked"`).
Añade `--stack dev` para comprobar los recibos existentes frente a las
generaciones actuales del propietario, incluidas cadenas de actualizaciones de
runtime `local-sync` aceptadas y verificadas mediante la línea base de solo
lectura `registrySdk` registrada durante la preparación revisada del runtime
local (que resuelve un límite de `registeredPath` enlazado a su `root` físico y
nunca muta los recibos de instalación ni autoriza la selección/recuperación del
SDK).
Para confirmar un nuevo lanzamiento `preserve` (o un cambio limitado a los
`staticCheckoutFiles` declarados) en un SDK de registro aceptado sin cambios y
sin tocar otros stacks, ejecuta
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
(o `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`).
Las revisiones del repositorio consumidor en `sdk reattest` y las transiciones de
SDK aceptan identificadores completos de objetos Git en minúsculas, ya sea en
**SHA-1 (40 hex)** o **SHA-256 (64 hex)** que coincidan con
`--show-object-format=storage` — los hashes abreviados y las etiquetas se
rechazan, ambas copias de trabajo en una transición o revisión estática deben
usar el mismo formato de objeto del consumidor, y las revisiones del
framework/runtime (`--omni-commit`, `--reader-commit`, `framework`) siguen
siendo SHA-1 de 40 caracteres.
Al inspeccionar proyectos locales pares que fijan una versión diferente de pnpm
durante `sdk registry --prepare/--check/--review`, establece
`OMNITRON_SDK_INSPECTION_PNPM` en una ruta absoluta a un ejecutable de pnpm. En
una **primera** transición de registro con alcance
(`omnitron sdk registry --previous-registry-artifacts --stack <name>` con
`--prepare` o `--prepared --start-stopped` y sin recibo previo de lanzamiento
del SDK), el planificador puede conservar un parche exacto confirmado de
`@omnitron-dev/prism@<semver>` bajo `patches/<name>.patch` (blob regular de Git
`<= 1 MiB`, referenciado por `pnpm-workspace.yaml` y fijado por SHA-256 en el
archivo de bloqueo) para reversión tras una verificación estricta en memoria de
reemplazos de texto LF exactos en hasta 16 archivos `dist/**/*.js` /
`dist/**/*.d.ts` (`<= 8 MiB` en total); el parche verificado aparece bajo
`plan.before.rollbackPatch` (cubierto por el resumen de revisión), mientras que
el lanzamiento candidato debe pasar a una versión diferente de
`@omnitron-dev/prism` y a un commit del framework **sin** parches de
`@omnitron-dev/*`. Consulta
[SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/SDK-REATTEST.md).
Después de detener las aplicaciones que usan el SDK de desarrollo, elige el
comando que corresponda a la distribución en el archivo de bloqueo del proyecto.

| Distribución del proyecto | Volver desde desarrollo | Verificación |
| --- | --- | --- |
| Paquetes npm | `omnitron sdk registry` | Las versiones instaladas y el SHA-512 coinciden con el archivo de bloqueo congelado del registro. |
| Archivos de SDK confirmados | `omnitron sdk vendored` | Coinciden los blobs de Git del archivo, los hashes del archivo de bloqueo, los archivos de paquetes instalados y las dependencias transitivas del framework. |

Establece `omnitron.release.frameworkInput` en el manifiesto del paquete raíz en `"registry"` o `"vendored"` para exigir esa entrada en las compilaciones de lanzamiento. Para un lanzamiento en modo vendored, proporciona la revisión completa del framework con `--omni-commit` y el repositorio de origen para la reproducción. El compilador comprueba los archivos antes de instalar el proyecto. Usa `omnitron sdk recover` si se interrumpió un cambio de distribución.

## Recompilar un artefacto {#rebuilding-an-artifact}

Una compilación dirigida resuelve los mismos nombres de stack que el daemon. Lee
`omnitron.stacks.json` desde el directorio registrado en la copia de trabajo
limpia y luego aplica las declaraciones del archivo de ecosistema con precedencia
en caso de colisión de nombres. La selección de artefactos, los programas de
migración de base de datos y los archivos estáticos de la puerta de enlace
utilizan ese mapa resuelto. Un archivo de stacks inválido detiene la compilación.

Registra el directorio que contiene la configuración del ecosistema. El
compilador clona todo el repositorio en el commit seleccionado y lee esta
configuración desde su ruta registrada. A partir de ahí, busca el
`pnpm-lock.yaml` confirmado más cercano hacia la raíz del repositorio. El
directorio de ese archivo de bloqueo controla la instalación de dependencias,
las compilaciones del espacio de trabajo y las puertas de validación. Una
configuración anidada puede compartir el archivo de bloqueo del monorrepositorio.
El manifiesto registra su ruta relativa en `project.directory`.

Declara `@omnitron-dev/titan` como dependencia de tiempo de ejecución de cada
aplicación de arranque. Durante el empaquetado, el compilador resuelve su punto
de entrada público dentro del grafo de la aplicación instalada. Una dependencia
de Titan proporcionada únicamente por un espacio de trabajo padre falla esta
comprobación antes de que se escriba un archivo.

Compila a partir de commits limpios del proyecto y del framework con los
archivos de bloqueo confirmados y su gestor de paquetes fijado. La marca de
tiempo de compilación en un paquete limpio del framework es la hora del commit;
el registro del lanzamiento guarda cuándo se ejecutó realmente la compilación.
Una exportación de código fuente sin metadatos de Git puede proporcionar
`SOURCE_DATE_EPOCH` en segundos Unix enteros para la marca de compilación. CI
compara el SHA-256 de dos archivos compilados y empaquetados de forma
independiente y verifica que cambiar el contenido de un archivo o el permiso de
ejecución cambie el hash.

Unos hashes de archivo iguales identifican los bytes entregados. Por sí solos no
identifican un proceso en ejecución ni demuestran que las dependencias nativas
compiladas para macOS vayan a ejecutarse en Linux. Usa el recibo de lanzamiento
y el runtime del destino al comprobar un stack.

### Elegir almacenamiento de compilación {#choose-build-storage}

El compilador nativo, el catálogo de lanzamientos, la inspección de artefactos
y la limpieza utilizan el mismo `OMNITRON_RELEASES_DIR`. Sin él, los
lanzamientos residen en `$OMNITRON_HOME/releases` (por defecto:
`~/.omnitron/releases`). Establece esta variable en el entorno tanto del
controlador como de la CLI para ubicar las copias de código fuente, las
dependencias de compilación instaladas, los registros y los artefactos en un
disco dedicado.

Crea primero los directorios en un disco de compilación montado. Por ejemplo:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

El directorio de lanzamientos debe ser absoluto y existir previamente. Un disco no
disponible hace fallar la operación; Omnitron no crea una ruta de montaje de
reemplazo ni recurre al disco del sistema. Las salidas temporales de compilación
usan un directorio privado único bajo la raíz temporal del sistema operativo
(`TMPDIR` en macOS/Linux, `TEMP`/`TMP` en Windows). Cada proceso hijo recibe ese
directorio privado; la finalización normal, el fallo y la cancelación lo
eliminan. Una terminación abrupta del proceso de compilación puede dejar datos
temporales atrás. Mantén corta la ruta de la raíz temporal cuando las pruebas
creen sockets Unix. `--keep-source` conserva las copias de código fuente, pero
no los archivos temporales.

La selección de almacenamiento pertenece al host. Las anulaciones de entorno por
compilación no pueden cambiar estas rutas. Cambiar el directorio no migra un
catálogo existente: conserva sus artefactos y registros, y coordina cualquier
reubicación con las compilaciones y despliegues activos. Un controlador en
ejecución debe recibir la misma configuración mediante su activación normal y
revisada.

### Calificar una copia de trabajo separada {#qualify-a-separate-working-copy}

Instala las dependencias en cada copia extraída usando el objetivo de Node y la versión de pnpm
fijada por el proyecto. Mantén `verifyDepsBeforeRun: error`. Un enlace simbólico al directorio
`node_modules` completo de otra copia extraída también reutiliza el estado y los enlaces del espacio de trabajo de esa copia; los archivos de bloqueo coincidentes por sí solos no hacen que sea la instalación de esta copia.
En su lugar, comparte el [almacén direccionable por contenido](https://pnpm.io/symlinked-node-modules-structure) del gestor de paquetes.
En una copia extraída limpia, ejecuta normalmente las comprobaciones declaradas del proyecto:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Usa `--offline` para la instalación cuando el almacén ya contenga todos los paquetes
requeridos. Un paquete faltante constituye un requisito previo fallido. Mantén intactos el archivo de bloqueo,
las comprobaciones de integridad de archivos y los scripts de compilación permitidos. Ejecutar directamente un binario
de pruebas subyacente puede ayudar a diagnosticar un fallo, pero no demuestra que el punto de entrada
normal del gestor de paquetes haya pasado. Las dependencias nativas deben coincidir con la versión de
Node, el sistema operativo y la arquitectura seleccionados.

Las comprobaciones de la copia de trabajo cubren los archivos presentes durante esa ejecución. Para una versión,
confirma en Git el código fuente previsto y usa el compilador existente. Este crea clones limpios,
instala desde el archivo de bloqueo congelado y registra las puertas y los artefactos declarados.
Para los archivos empaquetados de frameworks incluidos en el repositorio (*vendored*), proporciona su revisión de origen completa y un repositorio
local que la contenga; el compilador reproduce y verifica sus bytes.
La reproducción ejecuta el `pnpm run build` declarado del framework, incluidos todos los
pasos auxiliares de generación y declaración, con las lecturas de caché de Turbo deshabilitadas. No
sustituye una lista parcial de tareas. El resultado debe coincidir con el SHA-512 de cada archivo
confirmado antes de que se ejecute la instalación de la aplicación o las puertas.
Un repositorio Git local es una fuente compatible y no requiere un *push*.

Las compilaciones actuales de paquetes del SDK resuelven el compilador desde el archivo de bloqueo del espacio de trabajo. Para
un SDK histórico, mantén las herramientas de compilación requeridas por esa revisión en el `PATH` del compilador
aislado. Si sus scripts de compilación invocan `npx`, incluye la CLI de npm integrada
con la distribución de Node.js fijada. Ejecuta la compilación declarada del paquete en la
misma imagen, con el mismo `PATH` y la misma política de red, antes de calificar la versión
completa. El recibo de la compilación completa identifica los artefactos resultantes.

Un directorio de controlador aislado mantiene los registros y las salidas de calificación fuera
del registro de un controlador en ejecución. Crea un directorio nuevo para el intento,
deja su demonio detenido y usa el mismo directorio para ambos comandos:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Registra el directorio que contiene `omnitron.config.ts`, el cual puede estar anidado en un
monorrepositorio. Declara las puertas mediante `omnitron.release.gates` en el `package.json` del espacio
de trabajo o en su archivo existente `scripts/gates.mjs` (que debe ser un blob regular de Git
en el commit fijado), nunca en ambos. El campo opcional
`omnitron.release.gateTimeoutMinutes` asigna los nombres declarados en `omnitron.release.gates`
a plazos límite en minutos enteros (`1..1440`, por defecto `120` minutos, registrados en
cada `GateOutcome.timeoutMs`). El compilador verifica los nombres de puerta en `package.json`,
los tiempos de espera, las entradas Git de `omnitronEsbuildRecovery` y los cuerpos de los scripts —así como la presencia y el tipo de `scripts/gates.mjs`— contra el
commit de Git fijado después de la instalación y antes de **cada** script de puerta, de modo que
los hooks de ciclo de vida no puedan alterar la política de puertas tras la extracción. Sin ninguno de los dos,
el manifiesto registra `not-run`; un artefacto no es prueba de que las pruebas hayan pasado.
`OMNITRON_HOME` aísla el estado del controlador, no las bases de datos de prueba, los puertos de aplicación
ni los servicios externos. Configúralos por separado para las comprobaciones del proyecto.

### Mantener la semántica de resolución del gestor de paquetes {#keep-package-manager-resolution-semantics}

Una versión verificada conserva el grafo de dependencias de producción instalado desde su
archivo de bloqueo congelado. La reutilización de compilaciones calcula el hash de las reglas de invalidación (*overrides*) efectivas de pnpm, su
ordenación y el contenido de los archivos de invalidación locales. Por lo tanto, los archivos con versión calificada, los alias,
los selectores específicos de padre y las eliminaciones de dependencias participan en la
misma identidad de compilación sin convertirse a las reglas de otro gestor de paquetes.
Cambiar los bytes del archivo en la misma ruta invalida la reutilización; una copia extraída idéntica
en otra ruta temporal no lo hace. Los archivos de invalidación locales deben permanecer dentro del
espacio de trabajo seleccionado y conservar sus bytes verificados.

Un paquete de código fuente instalable con npm es una salida diferente. Sus formas de invalidación
compatibles son más limitadas. En particular, `parent>child` de pnpm apunta a un hijo
inmediato, mientras que una invalidación anidada de npm también afecta a descendientes más profundos. Omnitron
rechaza una conversión no compatible en lugar de ampliar su efecto.
Los archivos locales con versión calificada también requieren la ruta de versión verificada:

```bash
omnitron release build <project>
```

Esto empaqueta el grafo instalado verificado para el objetivo seleccionado. No
relaja las comprobaciones de origen, archivo de bloqueo, archivo empaquetado ni admisión en tiempo de ejecución. Consulta la
[semántica nativa de invalidación de pnpm](https://pnpm.io/settings/dependency-resolution#overrides)
y la [semántica de invalidación de paquetes npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Mantener la identidad del repositorio separada de las credenciales {#keep-repository-identity-separate-from-credentials}

Las direcciones de repositorio pasan a ser procedencia pública de compilación en la CLI, Console y los manifiestos
exportados. Usa un asistente de credenciales de Git o un agente SSH para la autenticación. Las compilaciones
de versión rechazan URL remotas que contengan información de usuario HTTP, contraseñas, parámetros de
consulta o fragmentos antes de clonar o registrar esas direcciones. Los nombres de usuario SSH
habituales y las rutas de repositorio locales siguen siendo compatibles.

Un manifiesto existente inseguro o con formato incorrecto se informa como **invalid manifest**,
con un motivo de rechazo seguro; no se presenta como una compilación sin terminar. El
catálogo retiene sus metadatos sin procesar, incluidos los manifiestos de productor incrustados.
La admisión comprueba las mismas identidades sin cambiar sus bytes fijados. Restaura
un manifiesto original verificado o crea una nueva versión con un remoto sin
credenciales; editar un manifiesto seleccionado invalida su resumen (*digest*).

### Operaciones independientes de proyectos {#independent-project-operations}

Un equipo de proyecto puede enviar una compilación del controlador desde la CLI o desde **Releases → Build** en Console. Ambas opciones envían la solicitud al mismo servicio Netron. El ID de trabajo devuelto identifica la tarea entre clientes. Al cerrar el cliente, el trabajo permanece bajo la supervisión del controlador.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Ejecuta `omnitron --json release preflight` para inspeccionar las herramientas instaladas, las ranuras de compilación y la compatibilidad de publicación. El cuadro de diálogo de compilación de Console lee las mismas capacidades y respeta a los controladores más antiguos con un único compilador exclusivo. Diferentes proyectos pueden compilar simultáneamente. Un envío duplicado se rechaza indicando el ID de trabajo existente. Usa ese ID para seguir o cancelar el trabajo. El controlador inicia hasta dos compilaciones de forma predeterminada, o una en un compilador de una sola CPU. Configura `releaseBuildConcurrency` en la configuración de la instancia para ajustarlo a la capacidad de CPU, memoria, disco y servicios de prueba. Los proyectos adicionales esperan en orden de envío. Cancelar un trabajo en cola lo elimina antes de la instalación o ejecución. Cada trabajo en ejecución tiene su propio directorio de código fuente, registros, grupos de procesos y señal de cancelación.

Los trabajos en cola y en ejecución aparecen en la vista **Releases** del proyecto. El espacio de trabajo global muestra los trabajos activos entre proyectos. Los operadores pueden cancelar un trabajo. Los lectores (*viewers*) pueden inspeccionar su progreso. Las invalidaciones de entorno requieren acceso de administrador. El historial de trabajos conserva los nombres de las variables de entorno y omite sus valores. Tras un reinicio del controlador, un manifiesto final recupera el resultado. Un trabajo incompleto se identifica como interrumpido y queda disponible para inspección. Usa un nuevo envío para reintentarlo.

#### Desplegar una versión calificada {#deploy-a-qualified-release}

Compila en una máquina que coincida con el entorno objetivo de ejecución, incluidos el ejecutable de Node, la ABI y libc. El punto de entrada en primer plano `release build` admite compiladores aislados de CI sin un controlador en funcionamiento. Un almacén de versiones compartido compatible con S3 y configurado transporta las versiones calificadas entre un compilador y un controlador. El índice se publica después de que hayan llegado todos los bytes. Los escritores actuales direccionan cada carga útil por SHA-256 y confirman un índice de formato 2 mediante un PUT condicional de S3. Los publicadores concurrentes con compilaciones diferentes bajo el mismo ID no pueden sobrescribir la carga útil ganadora. Las mediciones concurrentes de la misma compilación se fusionan con el índice actual. Los lectores verifican cada carga útil y el manifiesto antes de instalar la versión.

Actualiza los controladores que publican o extraen desde un almacén compartido antes de habilitar las escrituras de formato 2. Los lectores actuales también aceptan el formato 1. Un índice heredado sin cambios permanece en formato 1. Actualizar su contenido o ejecutar una reparación publica una instantánea verificada en formato 2. Las aplicaciones ya instaladas utilizan su selección local. El punto de conexión S3 debe admitir operaciones PUT condicionales y ETags fuertes.

```bash
# On a controller running on the build target
omnitron --json release build example --for test --publish --detach
omnitron release job <job-id> --follow

# On the deployment controller
omnitron --json stack check-release example test <release-id>
omnitron --json stack prepare-release example test <release-id>
omnitron stack start example test --release <release-id>
omnitron stack progress example test
omnitron --json release status example
```

**Releases → Build a release** ofrece **Publish verified build to shared store** cuando el controlador anuncia un destino configurado. Ambos clientes envían el mismo trabajo. La publicación comienza después de que pasen todas las puertas y se compilen los artefactos solicitados. El recibo final incluye el SHA-256 del índice. Si un controlador pierde la respuesta, inspecciona el trabajo y usa `release push <id>` para conciliar la compilación completada. Un compilador aislado aún puede ejecutar una compilación en primer plano y publicar su directorio verificado con `release push` desde una máquina configurada.

**Releases → Deploy** y el cuadro de diálogo de versión del stack aceptan una selección del catálogo o un ID de versión exacto. La comprobación inicial es de solo lectura. **Fetch and verify** transfiere una versión faltante al catálogo del controlador y repite la admisión del objetivo. La preparación también prepara los archivos instalados para un stack local. Los operadores en diferentes stacks que solicitan la misma versión faltante comparten la descarga. Un directorio local incompleto permanece intacto para su investigación. Un `stack start --release` explícito puede obtener la versión desde el propio almacén configurado. La reanudación automática utiliza la selección instalada.

Durante un inicio, la CLI interactiva y Console muestran las observaciones cambiantes de nodos y aplicaciones para el proyecto, el stack y la versión seleccionados. El cuadro de diálogo puede abrir el stack mientras la ejecución continúa. Una transferencia completada o un flujo de progreso no disponible no dan por finalizado el inicio. Tras el despliegue, inspecciona los recibos de lanzamiento y la disponibilidad de la aplicación. La reversión (*rollback*) utiliza la versión verificada anterior mediante las mismas operaciones de admisión e inicio. Comprueba la compatibilidad de la base de datos y conserva un punto de recuperación específico del stack cuando una migración modifique datos persistentes.

Las ranuras de compilación y las concesiones (*leases*) de despliegue protegen recursos distintos. En nodos disjuntos, los proyectos se despliegan de forma independiente. Los despliegues inmutables esperan hasta cinco minutos por un escritor identificado en un nodo compartido. Establece `settings.deploymentLeaseWaitSeconds` entre 0 y 1800 en la declaración del stack. Cero informa de la contención de inmediato. `stack progress` y la vista de despliegue de Console muestran el nodo ocupado y el stack que lo retiene. Los demás nodos adquiridos se liberan mientras se espera. Una nueva comprobación de admisión precede a la primera mutación tras la contención. Un comando remoto sin resolver requiere inspección. Todos los nodos de destino deben estar accesibles para adquirir sus concesiones en un despliegue inmutable.

El diseño del plano de control describe los límites de propiedad y los escenarios de fallo para hosts compartidos. [Auditoría y diseño del despliegue multiproyecto](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Inspeccionar la procedencia de las migraciones {#inspect-migration-provenance}

Un artefacto de aplicación registra su paquete Git propietario en
`artifacts[].packageSource`. El mapa `migrations` identifica los archivos de migración
rastreados; `migrationPrograms` identifica los módulos de entrada declarados explícitamente,
incluidos los registros cuyos nombres de archivo no contienen `migrations`.

Cada entrada declarada registra la ruta de origen, el blob de Git y el SHA-256, además de la
ruta compilada y el SHA-256 del cierre empaquetado real. El compilador usa la
misma propiedad de base de datos y las mismas anulaciones de pila que el despliegue. Con `--for <stack>`,
registra las declaraciones de esa pila. Sin una pila seleccionada, combina las
pilas configuradas y rechaza los enlaces en conflicto. Verifica archivos físicos
y bytes de origen confirmados sin evaluar código de aplicación ni de migración.

La procedencia del programa no demuestra qué migraciones se ejecutaron en una base de datos, ni
inventaría cada archivo fuente importado. Un registro puede cambiar al añadir una
migración; su huella digital está separada del mapa inmutable de archivos de migración.
El ejecutor compartido de Kysera sigue siendo responsable de comparar los cuerpos de migración
aplicados con el historial de la base de datos. Las aplicaciones importadas conservan los registros del
productor. Los registros faltantes en un artefacto anterior significan **desconocido**, y un mapa de
archivos de migración vacío no demuestra la ausencia de programas de migración.

### Inspeccionar un archivo sin ejecutarlo {#inspect-an-archive-without-running-it}

Utilice el punto de entrada público `@omnitron-dev/omnitron/release-archive` cuando las herramientas
necesiten inspeccionar módulos compilados, binarios nativos o recursos estáticos sin conexión:

```ts
import { inspectReleaseArtifact } from '@omnitron-dev/omnitron/release-archive';

const inspected = await inspectReleaseArtifact(releaseId, 'api', {
  files: [
    { path: 'dist/native/service' },
    { path: 'dist/native/asset.json', includeContents: true },
  ],
});
if (inspected.manifestSha256 !== trustedManifestSha256) {
  throw new Error('Release differs from the trusted selection');
}
```

Obtenga `trustedManifestSha256` de la selección de versión revisada, de forma independiente
del almacén inspeccionado. El resultado incluye el artefacto consumidor, su productor
y destino originales, el cierre verificado y el tamaño y SHA-256 de cada archivo solicitado.
El almacén predeterminado puede anularse con `releasesRoot`.

La inspección reutiliza la carga de versiones, la extracción acotada y la verificación completa
del cierre. Acepta un destino distinto al de la máquina de inspección y
nunca importa código de aplicación, inicia un propietario ni registra una instalación.
Los archivos solicitados deben ser miembros regulares físicos. El cálculo de hash se realiza por flujo;
`includeContents` habilita un máximo de 4 MiB por archivo y 16 MiB por solicitud.
Puede haber hasta 64 archivos solicitados, además de la entrada de lanzamiento. Las copias
temporales privadas se eliminan tanto en caso de éxito como de fallo. Los límites de recursos existentes
del verificador de árbol completo siguen aplicándose.

Esto demuestra la integridad frente al manifiesto de confianza, no el permiso de despliegue,
las puertas de versión superadas, el comportamiento de la aplicación ni la seguridad de las migraciones. Un archivo heredado
sin un lanzamiento compilado, cierre o destino registrados es rechazado. El cargador
compartido verifica todos los archivos de la versión seleccionada, por lo que un artefacto hermano ausente o corrupto
también hace que se rechace la inspección.

### Hacer coincidir el destino de ejecución {#match-the-execution-target}

Un archivo de aplicación verificado contiene su código compilado, dependencias de producción,
paquetes opcionales instalados y dependencias pares resueltas. Compílelo con el sistema
operativo, la arquitectura, el binario de Node y la libc de destino. `omnitron release show <release>` y
**Releases → Built with** muestran el destino. Los manifiestos anteriores muestran *Target not
recorded*. La salida JSON también incluye el digest del ejecutable de Node.

La aplicación es propietaria de su SDK completo y de su adaptador de arranque. La instalación local y remota
conservan el mismo grafo de dependencias archivado: los bytes de los paquetes, las dependencias pares,
las dependencias opcionales y las identidades de los módulos siguen siendo los admitidos por la compilación.
Un propietario actualizado de forma independiente proporciona la supervisión de procesos y el ejecutable exacto
de Node; no reemplaza los paquetes Titan ni Omnitron de la aplicación.
El commit del SDK de la aplicación y el commit del propietario son identidades separadas y pueden diferir.

Ambas rutas utilizan la misma extracción acotada de archivos y verificación de cierre.
Antes de la ejecución, verifican el digest y el tamaño del archivo, la entrada de lanzamiento compilada,
el grafo privado de paquetes, la carga útil completa, el destino y las opciones de Node permitidas. La entrega
verificada se ejecuta sin conexión, sin instalar dependencias ni volver a enlazar el grafo.
Una discrepancia rechaza la operación indicando su causa; vuelva a compilar para el destino requerido
o repare la entrada declarada en lugar de modificar un archivo instalado.

La admisión remota y la entrega verificada utilizan la misma sonda autenticada de propietario
nativo. Verifica el supervisor registrado, el proceso activo, el entorno de ejecución sellado y
el protocolo privado de ejecución residente de Netron 1. La sonda mide el destino con
el ejecutable de Node real del propietario, de forma independiente del controlador y del shell
de inicio de sesión SSH. La admisión compara la plataforma, la arquitectura, la versión de Node, la ABI nativa,
el SHA-256 del ejecutable y la libc frente al productor de cada artefacto. Un commit coincidente del framework
no puede sustituir esta evidencia; distintos commits del framework son válidos.

El backend receptor proporciona el extractor desde su entorno de ejecución atestiguado; el
propietario proporciona el enlace de ejecución. El ID del propietario, el PID y la época del controlador se
comprueban antes de la entrega, el registro y el inicio.
Un protocolo desconocido, un demonio acoplado o una concesión modificada rechazan la operación.
Estas comprobaciones preservan los requisitos existentes de rol y aislamiento de destinatarios;
no constituyen una transacción entre nodos. Un propietario anterior puede ejecutar el propio SDK
compatible de su aplicación sin reclamar capacidades más recientes de recibo de lanzamiento.

La configuración opcional `NODE_OPTIONS=--max-old-space-size=<MiB>` debe coincidir con el
valor registrado en el archivo. No se pueden atestiguar rutas de módulos adicionales, cargadores ni precargas.
La verificación de arranque de la versión inspecciona los árboles de Git en lotes
acotados, la verificación de aplicaciones congeladas calcula `treeSha256` en una sola pasada
(y los lanzamientos clásicos omiten la verificación redundante previa a la introspección), y tras
el inicio el propietario verifica el punto de entrada de la aplicación, el entorno de ejecución y el árbol de archivos
instalado. El recibo de lanzamiento permite a la CLI y a Console distinguir el historial de entregas de
la versión que un proceso está ejecutando realmente.

### Interpretar un inicio remoto tras una respuesta perdida {#remote-start-evidence}

Una conexión interrumpida deja dos preguntas separadas. ¿Inició la aplicación el nodo receptor? ¿Puede el controlador confirmar qué versión se está ejecutando? Compruebe el recibo de lanzamiento del receptor, el recuento de aplicaciones en línea y el estado de salud de la aplicación antes de repetir un inicio.

El controlador puede leer el diagnóstico acotado del receptor tras perderse una respuesta SSH. Distingue entre un resultado pendiente, un tiempo de espera agotado, una conexión perdida con el demonio y una configuración modificada. Un inicio parcial puede incluir el número de aplicaciones en línea. La salida sin procesar de la CLI permanece en el nodo receptor.

El aprovisionamiento puede esperar hasta dos minutos cuando las únicas comprobaciones sin finalizar son las primeras sondas de salud de Docker. Comprueba las mismas identidades de contenedor y el resultado completo del aprovisionamiento antes de la instalación de la aplicación.

### Fijar una pila local {#pin-a-local-stack}

Una pila local puede mantener su código de aplicación separado de la copia de trabajo del desarrollador.
Su versión seleccionada identifica el archivo y el manifiesto utilizados para futuros inicios.
La configuración del proyecto registrado sigue proporcionando sus directorios de trabajo,
entorno, ubicaciones de datos e infraestructura. Una pila que nunca haya seleccionado
una versión continúa iniciándose desde su árbol de trabajo.

La admisión compara las entradas de origen de la configuración con el commit de la versión.
Las importaciones relativas pueden alcanzar configuraciones hermanas o archivos compartidos en cualquier lugar del
mismo repositorio; esos archivos y los directorios de configuración distribuidos participan
en la comprobación. Tanto un enlace simbólico utilizado como su destino resuelto participan:
cambiar solo el enlace no puede seleccionar silenciosamente otra configuración con bytes actuales
idénticos. Cada enlace utilizado debe estar rastreado, incluidos los enlaces en rutas de directorio;
su destino resuelto debe permanecer dentro del mismo repositorio y no puede ser una entrada de origen
ignorada. Las mismas reglas cubren los enlaces utilizados por los archivos de configuración distribuidos.
Los enlaces no rastreados o que escapan del repositorio, los destinos ignorados, el código importado fuera del repositorio
y el código fuente dentro de un submódulo de Git sin su propio enlace verificado rechazan la admisión.

Un error en el inventario de entradas detiene la preparación; no reduce silenciosamente el conjunto de
archivos comprobados. Los archivos de tiempo de ejecución ignorados ordinarios, como secretos locales de la máquina leídos
explícitamente por la configuración, siguen siendo entradas de tiempo de ejecución cuyos bytes no se verifican
frente al commit de la versión. Esta excepción no hace admisible el código importado ignorado ni
el destino ignorado de un enlace simbólico utilizado. Un recibo de origen no atestigua cada
archivo o servicio externo que el código de configuración de confianza pueda leer.

1. Compile la versión del proyecto para el destino de ejecución local. Cada aplicación
   necesita una entrada empaquetada y un grafo completo de dependencias de producción. Las aplicaciones
   con bootstrap deben resolver su propio adaptador compatible de Titan y Omnitron. De forma predeterminada,
   el bootstrap empaquetado es `dist/bootstrap.js`. Establezca `releaseEntry` en la aplicación
   para seleccionar un archivo JavaScript compilado diferente dentro de su paquete.
2. Ejecute `omnitron --json stack prepare-release <project> <stack> <release>`.
   La preparación verifica los archivos y los prepara en un directorio privado.
   Puede ejecutarse mientras la pila sirve tráfico. Una preparación exitosa puede
   informar `prepared: true`, `ok: false`, `state: "requires-stop"`. Los archivos
   están listos, pero las aplicaciones activas aún usan el código anterior.
   Para una pila local con propietario independiente, `declarations: "refresh-required"`
   significa que el controlador necesita las declaraciones de este candidato específico antes
   de poder revisar la preservación. Un administrador ejecuta
   `omnitron topology refresh <project> <stack> --release <release>` mientras el
   despliegue actual sigue sirviendo. Inspeccione cualquier fallo de captura por aplicación.
   Compruebe la admisión de nuevo y ejecute `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run` para revisar los recursos reales antes
   de programar la detención. Una ubicación que requiera una detención seguirá informando ese estado.
3. Registre la selección actual mediante `omnitron --json stack status <project> <stack>`
   y acuerde una ventana de mantenimiento de la aplicación. Para mantener en ejecución las bases de datos y otros
   contenedores de la pila, revise
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, y luego
   ejecute el mismo modo con `--review <digest>`. Esto detiene las aplicaciones,
   desactiva la reanudación automática y preserva la propiedad de la infraestructura y la
   versión seleccionada. Confirme cada recibo de detención antes de continuar. Omita
   `--keep-infrastructure` solo cuando el plan revisado incluya la eliminación de contenedores.
   Mantenga disponible la versión anterior o el árbol de trabajo para la recuperación.
4. Ejecute `omnitron stack start <project> <stack> --release <release>`. Verifique
   la disponibilidad de la aplicación y las comprobaciones de salud específicas del origen. Un inicio posterior
   simple, incluida la recuperación del controlador, selecciona el mismo manifiesto. Las recargas
   del proyecto preservan la entrada física de la versión.

El controlador almacena el ID seleccionado y el SHA-256 del manifiesto en SQLite. El propietario
mantiene las aplicaciones aisladas mientras cambian sus definiciones. Si el propietario pierde
una confirmación durante el cambio, inspeccione la pila antes de emitir un inicio explícito
para finalizar la operación. Un contenido de versión modificado o faltante bloquea el lanzamiento.

Antes de probar la recuperación tras una caída del controlador, compruebe que
`execution.recovery.status` sea `ready` para la nueva generación. Detener o
iniciar una aplicación invalida el certificado anterior. Una caída antes
del siguiente certificado deja al propietario residente sirviendo sus aplicaciones y
al supervisor esperando la reconciliación. Consulte [Recuperación tras una caída del backend](./backend-handoff.md#recovery-after-a-backend-crash).

Para revertir, confirme que las aplicaciones afectadas se hayan detenido y ejecute el mismo
comando de inicio con el ID de la versión anterior. Si el origen original era el
árbol de trabajo, utilice `omnitron stack start <project> <stack> --working-tree`.
Esta elección afecta a los reinicios posteriores. Las migraciones de bases de datos, las escrituras externas y
los eventos que llegaron durante el tiempo de inactividad necesitan su propio plan de compatibilidad y recuperación.
Una reversión de código no restaura esos datos.

Una fijación local requiere un propietario de ejecución independiente conectado en macOS o Linux
y el digest del ejecutable de Node registrado en el momento de la compilación. Una asignación propiedad de otro controlador
toma su versión de ese controlador. Una puerta de enlace local que sirve un directorio estático
mutable del árbol de trabajo no puede usar esta selección de versión. Una aplicación
que dependa de un script o enlace simbólico fuera del archivo debe empaquetar esa dependencia
antes de poder fijarse.

### Cambiar las aplicaciones de una pila local {#changing-a-local-stacks-applications}

Utiliza la misma preparación de versión, detención revisada e inicio explícito cuando una pila local agregue o elimine aplicaciones. Una pila de desarrollo sin fijar utiliza el mismo contrato de propietario con su configuración registrada. El propietario debe anunciar `stoppedStackReconciliation@1`. El comando `stack prepare-release` de la CLI y la admisión de versiones de Console muestran qué registros retenidos se retirarán. Un propietario anterior informa la actualización de propietario requerida antes de que cambie la versión seleccionada.

1. Conserva la configuración, la versión y el plan de recuperación de datos anteriores. Prepara la nueva configuración y la nueva versión, incluidos los archivos completos del productor para cualquier aplicación importada. El hash del script de un worker compartido por sí solo no fija el SDK que importa.
2. Revisa y completa la detención de **toda la pila anterior**. Su inventario retenido incluye las aplicaciones ya eliminadas de la configuración de destino. Utiliza `--keep-infrastructure` cuando sus bases de datos y otros contenedores deban permanecer.
3. Inicia la nueva versión explícitamente. El propietario verifica las generaciones detenidas exactas, descarta los observadores de origen obsoletos, actualiza las definiciones retenidas y retira los registros fuera del grafo de destino. Luego admite el inicio normal ordenado por dependencias. Los registros, los artefactos y la infraestructura se conservan.
4. Verifica la versión observada y el estado de salud de cada aplicación. Tras una interrupción del controlador, inspecciona el estado real del propietario y vuelve a intentar explícitamente el inicio seleccionado. La recuperación en frío lee la misma selección de SQLite. El arranque y la reanudación automática nunca eliminan aplicaciones retenidas por sí solos.

Para revertir el cambio, detén la pila actual, restaura la configuración anterior y selecciona explícitamente su versión previa. Los registros retirados previamente se crean a partir de esos artefactos sellados originales. Un plan obsoleto, una salida de proceso no confirmada, una operación sin finalizar o una escritura duradera fallida bloquean la transición; no se trata como una eliminación exitosa.

Para expansiones reversibles de una sola aplicación en un destinatario que anuncia `stoppedStackReconciliation`, `omnitron stack check-release` y `omnitron stack start` aceptan `--infrastructure preserve --add-application <name>` (para una aplicación independiente sin dependencias de inicio ni migraciones) y `--return-expansion <digest>` (con `--deployment-review`) para regresar limpiamente.

Una pila de desarrollo independiente puede entonces proporcionar HMR mientras una pila de servicios compartidos mantiene su grafo de productor sellado. Dividir una pila mixta existente sigue requiriendo una detención revisada de todas las aplicaciones pertenecientes a esa pila anterior. Esto no proporciona una detención ni una selección de origen persistente y pública por aplicación, y tampoco hace que un cambio de toda la pila sea seguro sin revisar los servicios compartidos a los que afecta.

### Modo de desarrollo y versión seleccionada {#development-mode-and-a-selected-release}

Una pila local puede ejecutar su árbol de trabajo registrado o una versión seleccionada. Un host local, una copia de trabajo del proyecto usada como `cwd` y `watch: true` no implican que el código en ejecución provenga de esa copia de trabajo. Inspecciona la identidad de versión observada y el punto de entrada de cada aplicación. Un servidor web estático empaquetado no ejecuta Vite ni proporciona HMR; editar la copia de trabajo no puede actualizar ese servidor.

La selección persistente actual se aplica a **toda la pila**. `stack start --working-tree` cambia los lanzamientos posteriores para todas sus aplicaciones y requiere una detención revisada de esa pila. `project reread` conserva una versión seleccionada. Actualmente no existe ningún cambio duradero por aplicación entre el código del árbol de trabajo y el de una versión. No reemplaces una carga útil instalada ni redefinas una entrada del propietario de forma privada para simular uno: eso omite la selección y puede perderse durante la recuperación.

Una transición fiable por aplicación requiere la misma selección de origen persistida en el inicio, la relectura y los diagnósticos, junto con una transición del propietario limitada a las aplicaciones seleccionadas. Debe preservar las identidades de otros procesos, sobrevivir a una interrupción del controlador y conservar el origen anterior para la reversión. Hasta que ese contrato esté implementado y calificado, una pila que contenga servicios científicos o de producción compartidos no debe cambiarse a modo de desarrollo como solución de frontend.

### Usar una aplicación de otro proyecto {#use-an-application-from-another-project}

Un consumidor puede fijar una aplicación desde una versión de productor compilada de forma independiente. La versión del productor ya debe existir en el almacén de versiones del controlador. Obtén su ID y el `manifestSha256` exacto con `omnitron --json release show <release-id>`; Console muestra el mismo resumen en **Releases → Built with → Manifest SHA-256**. Registra ambos valores en la configuración del consumidor:

```ts
{
  name: 'collector',
  releaseFrom: {
    release: producerReleaseId,
    manifestSha256: producerManifestSha256,
    app: 'feed',
  },
  env: { CAPTURE_MODE: 'continuous' },
}
```

Compila el consumidor mediante el comando habitual `omnitron release build`. Este comprueba las puertas del productor, el tamaño y resumen del archivo, la entrada congelada, el origen del paquete y el destino de ejecución. Un archivo antiguo sin esos registros no puede importarse. Un alias de consumidor cambia el nombre de la aplicación en su pila; no recompila el archivo ni reemplaza el SDK del productor. El consumidor transporta los bytes exactos del manifiesto del productor y su archivo, por lo que sigue siendo autónomo si la versión independiente del productor se elimina posteriormente del almacén. Las importaciones anidadas preservan cada referencia de productor y sus resultados de puerta independientes.

En **Releases → Artifacts**, expande el origen de una aplicación para ver el repositorio y el commit de su productor, el commit del SDK, el destino y la cadena de manifiestos. La salida de texto y JSON de la CLI muestran el mismo origen por aplicación. Los campos de origen de nivel superior del consumidor siguen describiendo su propia compilación. Estas son entradas de compilación registradas; las observaciones de lanzamiento actuales permanecen en **Deployment state**.

Actualmente, las aplicaciones importadas utilizan una instalación de versión **local** verificada. Prepara y selecciona la versión del consumidor como se describió anteriormente. El ejecutable de Node, la ABI y la plataforma del productor deben coincidir con el propietario de ejecución local, y su propio adaptador y dependencias deben permanecer dentro del archivo. Su directorio de trabajo predeterminado es el paquete instalado. Un `cwd` explícito puede designar datos mutables externos, pero no debe reintroducir código en tiempo de ejecución ni dependencias desde una copia de trabajo de desarrollo. Una entrada `releaseFrom` tampoco puede sobrescribir `bootstrap`, `script`, `releaseEntry`, `releaseRoot` ni habilitar un observador.

La preparación verifica el código sin ejecutar el arranque del productor. Los detalles de requisitos previos y topología siguen siendo desconocidos hasta que su declaración esté disponible a través del ciclo de vida normal de la aplicación; una importación sin resolver se informa explícitamente. Al reemplazar una versión seleccionada, las comprobaciones de migración comparan el paquete real del productor y sus archivos de migración existentes. La ausencia de procedencia previa o los cambios en migraciones ya aplicadas bloquean la actualización.

El despliegue remoto de una aplicación importada se rechaza antes de realizar cambios de aprovisionamiento o registro. Requiere declaraciones de despliegue capturadas por el productor y un propietario remoto compatible; una importación local no otorga esas capacidades. Los propietarios locales más antiguos pueden ejecutar el paquete verificado mientras informan que no hay recibo de lanzamiento. La versión seleccionada y los archivos inspeccionados siguen siendo evidencia útil, pero ninguno se presenta como una identidad de proceso actual confirmada.

### Montar un artefacto de versión en un servicio Docker local {#mount-a-release-artifact-in-a-local-docker-service}

Utiliza `infrastructure.artifactVolumes` cuando un servicio, como una puerta de enlace, necesite archivos distribuidos en un artefacto de aplicación. Por ejemplo, una puerta de enlace puede servir el directorio `dist/public` de una aplicación fijada llamada `web`:

```ts
infrastructure: {
  services: {
    gateway: { ports: {}, env: {}, docker: { image: gatewayImage } },
  },
  artifactVolumes: {
    website: { service: 'gateway', app: 'web', directory: 'dist/public', target: '/srv/site' },
  },
}
```

Declara `web` en `apps`. Establece `enabled: false` cuando la puerta de enlace sirva sus archivos y la pila no deba iniciar ningún proceso web. El compilador de versiones incluye el artefacto referenciado, comprueba la declaración de montaje y registra cualquier programa de migración declarado. Compilar la primera versión del consumidor no requiere una pila en ejecución ni una instalación existente del consumidor.

Antes de iniciar la pila, prepara y selecciona la versión del consumidor. Omnitron verifica la carga útil instalada y monta su directorio en modo de solo lectura en `target`. El diagnóstico de la pila en la CLI y en Console nombra la aplicación, el servicio y el destino que aún esperan selección. La topología puede mostrar el servicio declarado antes de que su artefacto esté instalado.

### Leer el origen de la aplicación en ejecución {#read-the-executing-applications-origin}

Una aplicación empaquetada puede usar el punto de entrada público `@omnitron-dev/omnitron/runtime` para asociar su salida duradera con los bytes admitidos para su lanzamiento. El arranque normal de Omnitron proporciona `RUNTIME_CONTEXT` mediante la inyección de dependencias de Titan antes de que se inicialicen los proveedores inmediatos. Esto no añade una dependencia de Omnitron al propio Titan.

`InstalledRuntimeContext` tiene dos estados explícitos:

| Estado | Significado | Comportamiento de la aplicación |
| --- | --- | --- |
| `verified` | La entrada compilada, la carga útil instalada, el enlace del SDK, el ejecutable de Node y las opciones permitidas coinciden con el recibo privado de instalación. | Registra la identidad del productor y del consumidor con la nueva salida. |
| `unavailable` | El desarrollo o una instalación heredada no tiene un contrato de origen compatible. | Informa una procedencia desconocida o rechaza una operación que la requiera. |

Los metadatos malformados, una carga útil alterada o un entorno de ejecución que no coincide lanzan `RuntimeOriginVerificationError`. Estos fallos nunca se convierten en un contexto no disponible. Los procesos hijos de arranque verificado deben cargar módulos compilados desde la misma instalación comprobada. El desarrollo en árbol de trabajo conserva su ruta de carga habitual.

El contexto verificado contiene `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` y `observedAt`. Los artefactos importados conservan la versión, el manifiesto, el archivo, el commit del proyecto y el commit del SDK del productor original. El consumidor registra por separado la versión seleccionada y el alias de la aplicación. La preparación local y la generación de recibos remotos utilizan el mismo mapeo de origen. Cuando un propietario compatible verifica un enlace de consumidor, la CLI y Console agrupan sus aplicaciones bajo esa versión seleccionada y conservan cada productor original en la evidencia expandida. Por lo tanto, distintos productores dentro de una misma versión de consumidor no se confunden con despliegues en conflicto. La evidencia de consumidor faltante o malformada nunca se convierte en una selección confirmada; los recibos de lanzamiento heredados conservan su significado original.
Las importaciones remotas siguen sujetas a las restricciones de despliegue descritas anteriormente.

`ownerAttestation` es explícitamente `null`: la verificación de la carga útil en el inicio no constituye un recibo de lanzamiento del propietario del proceso ni una verificación continua de la memoria en ejecución. Un propietario anterior puede ejecutar la aplicación mientras su identidad de lanzamiento permanece sin informar. El SDK de la aplicación no puede añadir capacidades de propietario no soportadas.

Para un script compilado independiente, llama a `verifyInstalledRuntime(new URL(import.meta.url))` antes de comenzar el trabajo. Esto verifica la entrada real del script; las variables de entorno, el Git HEAD de una copia de trabajo de origen y una versión de paquete no son sustitutos. Los DTO de navegador pueden usar `ArtifactIdentity`, `assertArtifactIdentity` y `parseArtifactIdentity` desde `@omnitron-dev/omnitron/runtime/identity` sin importar APIs del sistema de archivos ni de procesos. El análisis valida los seis campos de identidad; no admite un artefacto ni demuestra que quien llama haya proporcionado metadatos verídicos.

Para un recopilador de datos, confirma una sesión de ingesta con este contexto antes de abrir un flujo externo y preserva esa identidad de sesión a lo largo del procesamiento posterior. No vuelvas a etiquetar filas históricas ni mensajes de otro productor con el entorno de ejecución actual del agregador. Mantén explícita la ausencia de evidencia histórica.

### Empaquetar una versión específica del proyecto {#package-a-project-specific-release}

Utiliza el punto de entrada sin interfaz `@omnitron-dev/omnitron/release-archive` cuando un proyecto añada su propio manifiesto firmado o artefactos nativos. Llena un directorio de preparación limpio con los archivos aprobados y luego genera los hashes antes de añadir tu manifiesto.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` rechaza los enlaces simbólicos. El escritor de archivos también admite enlaces relativos internos para grafos de dependencias, ordena las entradas, preserva los bits ejecutables y elimina las marcas de tiempo del sistema de archivos. La creación exclusiva protege una versión existente cuando dos compiladores terminan al mismo tiempo.

## Compilar e inspeccionar {#build-and-inspect}

Registre el proyecto y haga commit de su `pnpm-lock.yaml`. El commit del proyecto
seleccionado determina cómo el controlador obtiene el framework.

- **Registro de paquetes.** Declare `@omnitron-dev/omnitron` en un importador del workspace.
  El controlador resuelve la configuración de registro del proyecto, comprueba los archivos
  originales frente a los resúmenes SHA-512 del lockfile, verifica su commit de origen común
  y comprueba los archivos de paquete instalados. No es necesario contar con una copia local
  paralela de Omnitron. Los archivos deben contener un `gitHead` completo; los paquetes más
  antiguos sin esa evidencia no pueden establecer su commit del framework. Las credenciales
  del registro pertenecen a la configuración del gestor de paquetes, no al manifiesto de la
  release.
- **Archivos del framework confirmados en Git.** Un workspace puede fijar tarballs locales
  del framework en Git. Proporcione el commit de origen exacto con `--omni-commit <sha>`.
  El compilador de releases compila de forma independiente ese commit desde la fuente
  seleccionada, compara el contenido de los paquetes con los archivos, comprueba sus
  resúmenes SHA-512 en el lockfile y verifica los archivos de paquete instalados. No es
  obligatorio ningún proveedor de alojamiento ni nombre de rama. Un manifiesto escrito por
  el proyecto consumidor no puede establecer por sí solo el origen del paquete.
- **Copia local enlazada.** Para el desarrollo del framework, apunte los enlaces del
  workspace a una única copia local de Omnitron. El controlador compila los paquetes
  enlazados desde su clon limpio. Mezclar paquetes del framework enlazados y de registro
  hace que la compilación falle.

### Leer el resultado de la compilación {#read-the-build-result}

Un manifiesto conservado significa que el empaquetado terminó; no significa que la release
haya superado sus comprobaciones. La CLI y Console interpretan los mismos resultados
registrados de puertas de validación y artefactos. `release build` devuelve **0** únicamente
cuando todas las comprobaciones registradas se aprobaron y ningún artefacto falló, **1**
cuando falla una comprobación o un artefacto, y **2** cuando las comprobaciones están ausentes
o inconclusas (incluidos `--skip-gates`, tiempos de espera agotados y comprobaciones terminadas
forzosamente). Un fallo tiene prioridad sobre las comprobaciones inconclusas. Las señales y las
excepciones de compilación anteriores conservan sus códigos de salida distintos de cero habituales.

Console marca una compilación sin éxito como fallida, muestra el motivo específico de la
puerta de validación o del artefacto, y conserva su ID de release, manifiesto, registros
y resultados individuales para el diagnóstico. Que las comprobaciones de compilación tengan
éxito no autoriza el despliegue: la admisión de destino, fuente, entorno de ejecución, rol y
ciclo de vida se sigue ejecutando al seleccionar la release.

### Elegir una fuente del SDK {#choose-an-sdk-source}

La ubicación del repositorio y la confianza son aspectos independientes. Omnitron utiliza Git
en lugar de la API de un proveedor de alojamiento para inspeccionar el historial de código
fuente. GitHub, GitLab, servidores privados, réplicas y repositorios locales utilizan el mismo
contrato. El repositorio del paquete oficial es un valor predeterminado proporcionado por sus
metadatos, no un requisito de la plataforma.

Mantenga los valores predeterminados del proyecto junto a sus puertas de validación de release
existentes en el `package.json` del workspace:

```json
{
  "omnitron": {
    "framework": {
      "repository": "ssh://git@forge.example/platform/omni.git",
      "ref": "refs/heads/stable"
    },
    "release": {
      "gates": ["typecheck", "test"]
    }
  }
}
```

`repository` selecciona la fuente real del SDK. `ref` es opcional: un `refs/heads/...`
completo exige que el commit exacto pertenezca a esa rama; un `refs/tags/...` completo exige
que coincida con esa etiqueta. Omitirlo no implica `main`. La configuración se lee desde el
commit del proyecto seleccionado. La selección sigue un único orden: una anulación de compilación,
el valor confirmado `omnitron.framework` y, por último, los metadatos del repositorio del
paquete del framework fijado en el lockfile. Los paquetes heredados sin metadatos de repositorio
utilizan el repositorio declarado del paquete compilador. El desarrollo enlazado utiliza su copia
local enlazada a menos que se seleccione una fuente explícita. Una configuración explícita no
válida falla en lugar de seleccionar silenciosamente otra fuente.

Una anulación deliberada por compilación reemplaza esa selección:

A través de Console o RPC, seleccionar otro repositorio del SDK o proporcionar cualquier
anulación de entorno no vacía requiere una sesión de administrador vigente y una intención
de auditoría duradera antes de que comience la compilación. Los scripts de origen y los ajustes
de entorno para Git, gestores de paquetes o intérpretes pueden ejecutar código como el usuario
del sistema operativo del controlador. La auditoría registra los nombres de las variables de
entorno, nunca sus valores. Un objeto de entorno vacío no constituye una anulación. Los
operadores pueden seguir compilando proyectos registrados usando la configuración de fuente
confirmada y el entorno existente del controlador. La CLI local opera con el acceso existente
del usuario del sistema operativo que la invoca; la validación del entorno se sigue aplicando.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Las integraciones y los formularios del navegador pueden validar la misma solicitud con la
función pura `parseFrameworkSource` de `@omnitron-dev/omnitron/release-source`. Esta devuelve
el contrato `FrameworkSource` y rechaza campos desconocidos, referencias ambiguas y credenciales;
no descarga código ni otorga permiso para compilar.

El cuadro de diálogo de compilación de Console expone las mismas opciones en **SDK source**.
Las compilaciones ordinarias no necesitan campos adicionales. La CLI y Console informan el
repositorio seleccionado, la referencia y el commit exacto en el progreso de la compilación.
Las anulaciones se registran junto con la solicitud de compilación y el manifiesto resultante
conserva el repositorio resuelto, el commit exacto y cualquier referencia requerida. Console
deshabilita las anulaciones si no hay acceso de administrador vigente o cuando un controlador más
antiguo no informa compatibilidad; esos controladores conservan su comportamiento anterior de
selección de fuentes.
Las credenciales deben permanecer en el agente SSH de Git o en el asistente de credenciales;
las URL que contienen contraseñas o tokens HTTP se rechazan antes de registrar la solicitud.

Las descargas del registro utilizan la propia configuración, autenticación y cliente HTTP de pnpm.
El workspace limpio seleccionado proporciona `pnpm-workspace.yaml` y `.npmrc`; la configuración
de usuario proporciona las credenciales, incluidos los comandos `tokenHelper` exclusivos del
usuario. Los registros por ámbito, las opciones TLS y las opciones de proxy siguen la misma
precedencia que la instalación congelada. La verificación de descargas nunca ejecuta hooks del
ciclo de vida del paquete ni de `.pnpmfile`. Los bytes comprimidos originales deben coincidir con
el SHA-512 confirmado antes de que su contenido pueda establecer la identidad del paquete.

Ejecute el controlador en un entorno ordinario sin redirecciones de repositorio u objetos de Git
como `GIT_DIR` o `GIT_OBJECT_DIRECTORY`. La verificación de fuentes rechaza estas anulaciones
porque pueden cambiar qué repositorio se inspecciona. El ejecutor de releases hereda las claves
del entorno ambiental. Una solicitud de registro interna que requiera eliminar una clave se rechaza
antes de iniciar un worker; un entorno parcial no se trata como un entorno de proceso aislado.
Los asistentes de credenciales de Git y la configuración SSH siguen estando disponibles.

### Compilar desde fuentes locales {#build-from-local-sources}

La copia local de Git del proyecto registrado proporciona su commit seleccionado; no se requiere
un servicio de alojamiento de proyectos accesible para clonar esas entradas locales. Utilice un
repositorio local del SDK explícitamente cuando su commit solo esté disponible en la máquina de
compilación:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

El compilador sigue creando clones limpios, ejecutando la instalación congelada y las puertas de
validación declaradas, y verificando el contenido de los archivos. Se requieren dependencias
preparadas o un registro accesible; elegir Git local no hace que los paquetes faltantes estén
disponibles. Para una compilación completamente sin conexión, prepare primero esas dependencias
y cualquier fixture de las puertas de validación.

La publicación de la fuente es una observación independiente en tiempo de compilación. Un
repositorio local puede ser una entrada de compilación válida sin estar publicado de forma remota.
Un fallo de red o una ascendencia no disponible se considera **unverified**, no evidencia de que
un commit no esté publicado. Las ramas de seguimiento remoto en caché por sí solas no establecen
la publicación. La política `release.requireOnRemote` del stack decide si se requiere una
publicación remota confirmada para el despliegue. Cuando se omite o es `false`, la publicación no
es un requisito previo; una release aún debe cumplir todos los demás requisitos. Un `true`
explícito sigue aplicándose, incluso para productores importados. Las anulaciones de fuente no
omiten puertas de validación, comprobaciones de suma de verificación ni esa política. Estos
estados nunca indican dónde se está ejecutando una aplicación. El uso sin conexión también requiere
que las fuentes seleccionadas, las dependencias y las puertas de validación declaradas estén
disponibles en ese entorno.

En Console, **Releases → Built with** y el comando de la CLI `omnitron release show` identifican
la fuente del framework y la cantidad de paquetes. Utilice `--json` en la CLI para inspeccionar
las versiones de npm registradas y los resúmenes de integridad. En un stack remoto, una release
de registro requiere un propietario de ejecución verificado y un destino de Node compatible. Su
SDK de aplicación sigue siendo el grafo empaquetado exacto identificado por el productor; no tiene
que compartir el commit del SDK del propietario. Una actualización del backend por sí sola puede
dejar a un propietario más antiguo a cargo de las aplicaciones.

La admisión de releases obtiene evidencia nativa a través de las mismas credenciales SSH registradas,
verificación de host y punto de conexión privado de Netron que la instalación. No infiere la
compatibilidad a partir de la versión pública del daemon ni exige que una aplicación utilice el SDK
del controlador. La sonda actual de propietario gestionado remoto admite instalaciones Linux systemd;
la instalación local verifica su propietario residente y su ejecutable nativo en el host local. Un
cambio de propietario o de concesión del controlador invalida la prueba. Un propietario no disponible,
un destino incompleto o un daemon acoplado producen un rechazo antes de cualquier migración o
reinicio de la aplicación. Repare la condición indicada y repita la comprobación de la release;
cambiar una marca de compilación no establece la compatibilidad.

Fije `--project-commit` para reproducir una compilación. Para fuentes enlazadas, `--omni-commit`
selecciona una revisión. Para paquetes de registro, comprueba el commit exacto que ya está fijado
por sus archivos.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` incluye el paquete estático para el entorno de gateway de ese stack. El despliegue
conserva los directorios de compilación montados por gateways en ejecución y detenidos, incluidos
los gateways más antiguos que montan una compilación directamente. Un enlace
`current-<project>-<stack>` ausente no identifica otra compilación: el montaje original permanece
protegido frente a la limpieza de retención. Las pestañas existentes del navegador conservan el
acceso a sus recursos con hash de contenido cuando se publica una nueva compilación.

`--keep-source` conserva los clones de compilación después de un resultado exitoso. `--skip-gates`
registra las puertas de validación como no ejecutadas; no produce una release verificada adecuada
para un stack que requiere esas puertas.

Para ejecutar las comprobaciones existentes del workspace como puertas de validación de release,
declare los nombres de sus scripts en el `package.json` del workspace. Por ejemplo, establezca
`"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`
cuando ambos scripts existan. Cada uno se ejecuta mediante `pnpm run` en orden con un plazo límite
por puerta de validación (`1..1440` minutos enteros; las puertas no listadas toman por defecto
`120` minutos y cada `GateOutcome` registra `timeoutMs`). Los nombres de puertas desconocidos o
los tiempos de espera fuera de rango hacen que fallen tanto la vista previa como la compilación, y
el compilador vuelve a verificar la política de puertas fijada en Git y los cuerpos de los scripts
antes de cada puerta. Un script fallido o interrumpido deja cada puerta posterior marcada como
`not-run`. Utilice una definición de puertas por workspace. Un proyecto que proporcione tanto esta
lista (o `gateTimeoutMinutes`) como `scripts/gates.mjs` falla la validación.

Lea los resultados de las puertas de validación y la lista de artefactos antes del despliegue. El
manifiesto describe qué se compiló; el registro de auditoría del daemon describe qué release tomó
un stack.

## Comprender qué está compilado y qué está en ejecución {#understand-what-is-built-and-what-is-running}

Un proyecto posee múltiples stacks. Una release es una compilación almacenada que
puede desplegarse en varios stacks; compilarla o descargarla no inicia ninguna
aplicación. Mantén estas observaciones separadas:

| Evidencia | Qué establece |
| --- | --- |
| Manifiesto de release | Commits de origen, compuertas de compilación y artefactos empaquetados |
| Inventario actual del stack | Estado observado de procesos, conteos de aplicaciones y accesibilidad de nodos |
| Último despliegue registrado | El registro de auditoría `stack.start` más reciente para ese stack |
| Atestación | Qué midieron las sondas, en qué stack y en qué momento |
| Instantánea de publicación en Git | El resultado registrado de publicación del código fuente en tiempo de compilación; las nuevas compilaciones consultan el origen declarado |

En Console, selecciona el proyecto y abre **Releases**. **Deployment state**
enumera sus stacks, la ubicación, los conteos de aplicaciones en
ejecución/configuradas y el último despliegue registrado. La misma vista aparece
en los detalles de la release y del stack. Los enlaces de stack y de release
conectan estas vistas. La lista de artefactos cuenta el almacenamiento en el
controlador, dentro del filtro de proyecto seleccionado. No es un conteo de
despliegues activos. **High host load** registra cuando la carga promedio de
cinco minutos de un host de compilación supera su cantidad de núcleos de CPU al
finalizar las comprobaciones; los resultados de las compuertas se mantienen
separados.

Por ejemplo, `dev: stopped, Apps 0/6` y `test: running, Apps 6/6` describen dos
stacks configurados en los que solo el stack remoto está en ejecución. Una release
histórica junto a `test` no demuestra que esos procesos sigan usando esa
compilación después de actualizaciones posteriores. Los propietarios actualizados
reportan recibos de lanzamiento verificados: el ID de release, el SHA-256 del
manifiesto original, el SHA-256 del artefacto, el ID de lanzamiento y la hora de
verificación viajan con cada observación de proceso. Console muestra **Launch
release verified** solo cuando cada aplicación observada en ejecución cuenta
con evidencia de lanzamiento completa y consistente. Los pares faltantes, los
propietarios heredados, los manifiestos en conflicto y las releases mixtas
permanecen explícitos. Un recibo identifica el artefacto admitido en el
lanzamiento; no inspecciona continuamente el código ya cargado en memoria. Nunca
infieras la identidad de lanzamiento a partir del último registro de auditoría,
un nombre de directorio o un marcador de caché de compilación. Un nodo
inaccesible o una solicitud de inventario fallida permanece en estado
desconocido, no detenido ni vacío. Los recibos de lanzamiento confían en el nodo,
su propietario de proceso y el sistema de archivos local; no son atestaciones
remotas firmadas contra un host comprometido ni contra otro proceso con los
mismos privilegios de usuario del sistema operativo.

El propietario también reporta la `generation` actual de la aplicación, de forma
independiente al `launchId` de su recibo. El lector compartido requiere que
coincidan cuando el propietario suministra una generación. Esto cubre workers de
hilos, pools de procesos y aplicaciones solo de workers que no tienen un único
PID principal; `pid: null` no significa que dicha aplicación se haya detenido. El
reemplazo de un hijo invalida el recibo actual. Para las aplicaciones instaladas,
el reemplazo automático repite la verificación original del ejecutable y del
entorno del cargador antes de generar el proceso. Una vez que la membresía se
estabiliza, el propietario vuelve a comprobar la release instalada y confirma
únicamente los hijos exactos y activos del supervisor y los workers del pool
observados durante esa comprobación. Un archivo modificado, una admisión
fallida, un worker faltante o una detención concurrente mantiene explícitamente
el motivo como **unreported**. Por lo tanto, el reciclaje normal de workers puede
recuperar un recibo verificado sin reiniciar toda la aplicación. Un
redimensionamiento completado parcialmente puede confirmar los miembros reales; la
disponibilidad (readiness) y el conteo de workers solicitado siguen siendo
observaciones separadas.

Una generación obsoleta o con formato incorrecto no puede rescatarse mediante un
PID positivo. Los propietarios anteriores sin generación conservan su lectura
basada en PID; las aplicaciones sin un PID principal permanecen como
**unreported** hasta que un propietario actualizado pueda observar su
lanzamiento. Una actualización del backend por sí sola no puede inventar esta
evidencia faltante. Para stacks distribuidos, cada réplica física lleva su
propia generación y recibo; una fila agregada nunca sustituye a una réplica no
disponible.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Este comando de solo lectura utiliza el mismo modelo que Console. Un código de
salida `0` significa que las observaciones disponibles resuelven el informe; `2`
significa evidencia incompleta, incluida una release actual no reportada o un
historial/inventario no disponible; `1` significa fallo del comando. El formato
JSON separa `inventory`, `history` y `runningRelease` por stack. Los formatos
JSON anteriores de `list` y `show` conservan `deployedOn` por compatibilidad e
identifican su significado con `deploymentEvidence: "audit-history"`.

Cuando falta evidencia de lanzamiento o una instalación puede haber cambiado, usa
**Inspect installed files** en la fila de Deployment state del stack, o
`--inspect-installed` en la CLI. Esta es una operación explícita de solo lectura
disponible para observadores; nunca se ejecuta durante el sondeo de estado y
nunca reinicia aplicaciones. El nodo vincula su lectura a observaciones recientes
del propietario sobre el proceso, la hora de inicio y el punto de entrada, y
luego calcula el hash de los archivos comprimidos retenidos y del bootstrap
actual. El controlador compara el SHA-256 **y el conteo de bytes** del archivo
comprimido contra cada manifiesto de proyecto coincidente.

El resultado separa una release base retenida de las modificaciones instaladas.
Un bootstrap alterado o una compilación de framework reportada diferente se
marca como **modified**. Los artefactos reutilizados pueden coincidir con
varias releases: todos los candidatos permanecen visibles como ambiguos. Un
bootstrap coincidente es solo una comprobación parcial de la instalación; no se
han verificado otros archivos ni la memoria cargada. Las observaciones en disco
nunca crean recibos de lanzamiento. Los archivos comprimidos faltantes, los
backends de nodo no soportados, las marcas de compilación no disponibles, los
errores de catálogo y los cambios durante la inspección permanecen explícitos,
en lugar de convertirse en una falsa coincidencia. El JSON añade una colección
`installed` separada sin cambiar `runningRelease`; las modificaciones, la
ambigüedad o una inspección incompleta también salen con código `2`.

La inspección está acotada: un escaneo por nodo, como máximo 32 manejadores de
aplicación, ocho archivos comprimidos por instalación, 512 MiB por archivo
comprimido y 2 GiB de entrada de archivos comprimidos por nodo. Los subprocesos
de archivos comprimidos tienen un límite de diez segundos y salida acotada; el
trabajo en disco del nodo tiene un límite de 45 segundos. Un stack inspecciona
como máximo 16 nodos con cuatro solicitudes concurrentes e informa cualquier
nodo excluido por el presupuesto de tiempo. Las instalaciones más grandes o
fuentes faltantes requieren una investigación de integridad por separado. No se
aceptan rutas de archivo, variables de entorno ni contenidos de archivos
comprimidos desde el observador.

La etiqueta neutral **History: test** significa un despliegue registrado.
**Git: publication recorded** significa que el manifiesto registró un resultado
positivo de publicación del código fuente. **Git: unpublished source** significa
que registró un resultado negativo, incluida una fuente explícitamente local.
**Git: unverified** significa que el compilador no pudo establecer la
publicación. Estas etiquetas describen evidencia del código fuente, no la
ejecución en localhost, el estado de carga al almacén de artefactos ni la
disponibilidad actual de un servidor Git.

Las nuevas compilaciones consultan las ramas y etiquetas actuales del origen
declarado. Las referencias remotas en caché por sí solas no pueden establecer la
publicación. Los manifiestos anteriores conservan la observación más débil de
seguimiento remoto realizada por su compilador; actualizar Console no refuerza
ni reescribe esos recibos. Vuelve a compilar para obtener la nueva observación.
La política de stack existente `requireOnRemote` sigue evaluando el resultado
registrado para que una actualización no invalide silenciosamente las releases
fijadas ni el rollback.

Las configuraciones importadas conservan su espacio de nombres en tiempo de
ejecución. El estado de despliegue une ese espacio de nombres al par canónico
proyecto/stack y elige el registro más reciente. Los registros en conflicto o
las marcas de tiempo no válidas permanecen como incertidumbre explícita; no se
necesita ningún registro adicional del proyecto.

El punto de entrada compatible con el navegador
`@omnitron-dev/omnitron/release-reading` exporta `readReleaseDeploymentState`,
`stackDeploymentHistory` y `readSourcePublication` para otros clientes. Compone
las APIs existentes de stack y auditoría sin aprovisionar, iniciar, detener ni
desplegar nada.

## Identidad de dependencias {#dependency-identity}

Para el desarrollo local del SDK, ejecuta `omnitron sdk init` para instalar o actualizar el hook de pnpm administrado. Las anulaciones relativas `file:` y `link:` se resuelven desde el espacio de trabajo consumidor en el perfil de desarrollo, incluidas las dependencias transitivas. Usa `omnitron sdk registry` para paquetes publicados u `omnitron sdk vendored` para archivos comprimidos incluidos en el repositorio.

El paquete local (bundle) transporta paquetes del espacio de trabajo y
anulaciones locales de archivos comprimidos `file:`. Consulta a pnpm las
anulaciones efectivas, valida el nombre del paquete de cada archivo comprimido y
registra su versión y SHA-256 en `BUNDLE.json`. El destino instala esos mismos
bytes. Un archivo comprimido faltante o fuera de su espacio de trabajo de
origen hace fallar la compilación en lugar de seleccionar silenciosamente el
paquete publicado. La copia se verifica de nuevo antes de completar el bundle;
cambiar un archivo comprimido durante el empaquetado hace fallar la compilación.
El contenido del archivo comprimido, la configuración de resolución y los
lockfiles también participan en la caché de compilación de la aplicación,
incluidos los reemplazos con la misma versión.

Las dependencias directas y las dependencias opcionales usan la misma anulación
que los consumidores transitivos. Las anulaciones de versión del registro
también se conservan. Los binarios específicos de la plataforma se instalan en
el destino; un árbol `node_modules` de macOS nunca se copia a Linux. Después de
publicar una dependencia en npm, actualiza su versión y lockfile, elimina su
anulación de archivo comprimido local y verifica una instalación limpia antes del
despliegue.

### Verificar una dependencia desde el registro {#promoting-a-dependency-from-npm}

Para una release coordinada de Xec o Kysera, compara cada versión exacta con el
SHA-512 guardado del publicador. Una carga aceptada, una etiqueta de
distribución y un tarball descargable pueden hacerse visibles en momentos
diferentes. Descarga por nombre de paquete y versión exacta desde una caché
nueva para ejercitar el mismo índice que una instalación. Si esta lectura
devuelve `ETARGET` después de que npm aceptó la carga, conserva el recibo
original y reintenta la lectura conforme se actualiza el índice del registro.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Compara el SHA-512 de los bytes descargados tanto con la integridad del
registro como con el recibo de preparación (Omnitron 0.4.47 fija Xec `0.13.11` y
Kysera `0.10.8`). Una vez que todo el lote coincida, actualiza los manifiestos y
el lockfile juntos. Mantén cualquier excepción de antigüedad mínima de release
acotada a una versión de paquete exacta y verificada. Ejecuta dos compilaciones
desde copias de trabajo limpias separadas con el mismo ejecutable de Node,
versión de pnpm y destino. Compara el runtime, los archivos comprimidos de la
aplicación y los recursos estáticos, y luego prueba la admisión de los archivos
comprimidos resultantes contra el runtime de destino. Los registros de releases
activas siguen haciendo referencia a sus resúmenes (digests) originales.

### Seguir una transferencia remota {#following-a-remote-transfer}

Abre **Deployments** en el espacio de trabajo del proyecto o ejecuta
`omnitron --json stack progress <project> [stack]`. Cada inicio remoto de stack
asigna un ID de operación al aprovisionamiento y la entrega en todos sus nodos.
Expande **Transfer details** para copiar ese ID, la marca de tiempo o la release
seleccionada. Dos stacks que comparten un host y un nombre de aplicación tienen
observaciones separadas. El último informe de cada stack, nodo y aplicación se
conserva en la memoria del controlador. Un controlador anterior puede
suministrar informes sin identidad de espacio de trabajo. Console los mantiene
detrás de un control explícito. Usa **Audit** para los inicios registrados y
**Releases** para obtener evidencia de qué artefacto cargó un proceso.

## Validar copias de trabajo enlazadas {#validate-linked-source-checkouts}

Las aplicaciones en desarrollo pueden compartir una copia de trabajo hermana de
Omnitron. El compilador de releases reproduce esa disposición relativa con
clones limpios de commits fijados. Las herramientas de aplicación pueden usar la
misma validación mediante el punto de entrada exclusivo de Node
`@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

El planificador rechaza múltiples raíces de origen externas, destinos fuera del
espacio de trabajo y disposiciones que escapen del directorio de compilación
aislado. Las herramientas también deben comprobar que los enlaces instalados y
los manifiestos de paquete existan. Las dependencias publicadas no necesitan una
disposición de copia de trabajo hermana. No reemplaces esta validación por un
conteo permitido de enlaces: añadir un módulo de framework no cambia si una
disposición es reproducible.

Al verificar un lockfile predecesor parcheado durante una primera transición de
registro con alcance (scoped), `@omnitron-dev/omnitron/source-layout` también
exporta `previousPrismLayout(lockfile, selector, digest)` (que requiere un
selector exacto `'@omnitron-dev/prism@<semver>'` y un resumen SHA-256 de 64
caracteres hexadecimales que coincida con `patchedDependencies` del lockfile y el
`patch_hash` de cada instantánea de Prism). `readReleaseGraph` y
`readFrameworkLayout` siguen rechazando todos los parches locales de
`@omnitron-dev/*` en las releases candidatas.

```typescript
import { previousPrismLayout } from '@omnitron-dev/omnitron/source-layout';

export function verifyPatchedPredecessor(
  lockfileText: string,
  selector: string,
  patchSha256: string,
) {
  return previousPrismLayout(lockfileText, selector, patchSha256);
}
```

## Verificar el sistema desplegado {#verify-the-deployed-system}

Una atestación registra lo que las sondas midieron sobre una versión en un stack con nombre.
El éxito de la compilación por sí solo no demuestra que la aplicación desplegada funcione.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` prepara las sondas propias de la versión en el nodo del stack y las ejecuta
bajo su concesión de despliegue. El proyecto proporciona la implementación de sus sondas.
El daemon registra los resultados y la procedencia de las fuentes de las sondas.

Para enviar en su lugar un resultado ya recopilado:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Usa un modo de entrada: `--on-node` o `--from`. El daemon comprueba la vigencia
de la atestación frente al historial de despliegues. Un fallo de sonda registrado sigue
siendo un fallo; almacenar el resultado no lo convierte en una compuerta superada.

## Mover una versión entre máquinas {#move-a-release-between-machines}

Configura `releaseStore` en la configuración del daemon y guarda su credencial
en la bóveda. Los comandos de transferencia usan el almacén de artefactos:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Una operación pull comprueba la versión recibida antes de dejarla disponible localmente.
`--root <dir>` cambia la raíz local de versiones. `push --repair` reescribe los objetos
cuando se detecta que un almacén está dañado; es una operación explícita de reparación.

### S3 privado en un nodo de compilación {#private-s3-on-a-build-node}

Un mismo bucket de S3 puede dar servicio a compiladores en distintas máquinas. Usa su endpoint HTTPS cuando los compiladores puedan alcanzarlo directamente. Para un servicio MinIO enlazado a loopback, configura el compilador en el host de almacenamiento con su endpoint local. En otros compiladores, añade una ruta SSH al mismo bucket en la configuración del daemon. Omnitron usa Xec para abrir un socket privado de reenvío para cada transferencia. La CLI, los trabajos de compilación y la Console usan la misma configuración.

```json
{
  "releaseStore": {
    "endpoint": "http://127.0.0.1:9000",
    "bucket": "platform-releases",
    "accessKey": { "secret": "release.reader.id" },
    "secretKey": { "secret": "release.reader.secret" },
    "ssh": {
      "host": "storage.example.net",
      "port": 22,
      "username": "release-forward",
      "hostFingerprint": "<verified SHA256 host fingerprint>",
      "privateKey": { "secret": "release.forward.private-key" }
    }
  }
}
```

La cuenta de servicio SSH solo necesita reenvío local hacia la dirección loopback numérica y el puerto declarados. Restringe su clave a ese destino. Mantén deshabilitadas las sesiones de shell, el reenvío de agente, los PTY y el reenvío remoto. Una clave privada cifrada puede indicar una entrada de la bóveda en `ssh.passphrase`. Antes de habilitar la ruta, verifica la huella del servidor SSH mediante el registro del nodo u otro canal de confianza. La clave de S3 controla el acceso de forma independiente. Limita un escritor a los objetos de su proyecto y concede a los lectores únicamente el acceso necesario para obtener versiones verificadas.

Ejecuta `omnitron release preflight` o abre **Releases → Build a release** para ver el destino configurado. Esta inspección lee la configuración. Confirma la entrega real publicando una versión verificada, descargándola en otro host y comparando el SHA-256 del índice. Una ruta SSH cerrada aborta la transferencia. Repetir la operación comprueba el índice de S3. Los endpoints de loopback en distintas máquinas apuntan a servicios separados a menos que la ruta esté configurada. Actualiza todos los clientes participantes antes de introducir la configuración SSH opcional o escribir índices de formato 2 en un bucket compartido.

Para un almacén compartido, emite credenciales de escritura independientes para el prefijo de cada proyecto y credenciales de solo lectura para sus consumidores. Concede a los escritores permisos condicionales de PUT y GET sobre los objetos de su proyecto. Mantén la identidad administrativa en el host de almacenamiento. Valida el acceso con una versión sintética antes de asignar un perfil operativo. Un lector debe fallar al escribir, un compilador debe fallar al escribir en el prefijo de otro proyecto y un GET anónimo de un índice conocido debe fallar. Compara el resumen real del índice y los bytes del archivo tras una operación pull en cada host participante y después de una transferencia interrumpida.

Una cuenta de OpenSSH dedicada solo al reenvío puede usar `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` y `MaxSessions 0`. Deshabilita el reenvío de sockets Unix y el reenvío inverso, el reenvío de agente, X11 y la asignación de PTY para esta cuenta. Emite una clave distinta por nodo y haz que las claves públicas autorizadas sean legibles para la cuenta. Confirma la política efectiva de `sshd -T -C` y prueba un destino permitido y otro rechazado. Guarda las credenciales SSH y las credenciales de S3 en las bóvedas de sus respectivos nodos.

Comprueba el soporte de seguridad del servidor S3, así como su compatibilidad con escrituras condicionales. La imagen archivada de MinIO Community de septiembre de 2025 acepta escrituras falsificadas con tráiler sin firmar bajo las condiciones documentadas en el aviso del proveedor. Un bucket aislado y una red privada no verifican la firma de una solicitud. [Aviso de seguridad de MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Conservar artefactos recuperables {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Sin `--yes`, prune informa de lo que eliminaría. Mediante RPC (`OmnitronRelease.prune`)
y en la Console **Releases → Prune**, el borrado requiere el resumen hexadecimal de 64 caracteres `review`
devuelto por la vista previa (el parámetro heredado `apply: true` es rechazado) y admite
un alcance por proyecto. La depuración aplicada protege las versiones nombradas por los registros
de despliegue más recientes y las selecciones activas del stack (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`, y la evidencia de workers
o consumidores). Si ese historial no está disponible
o una versión registrada carece de identidad, la depuración aplicada normal se rechaza. Esta
protección no atestigua la identidad del proceso actual; conserva explícitamente los artefactos
de recuperación e investiga los despliegues fuera de banda antes de eliminar.

Conservar un artefacto es solo una parte de la recuperación. Una aplicación anterior
debe seguir siendo compatible con el esquema actual. Consulta
[Preparación para producción](../deployment/production-readiness.md).

## Integración de herramientas del proyecto {#project-tool-integration}

Las sondas específicas de la aplicación y las herramientas de cuenta pertenecen al repositorio
de la aplicación. Omnitron proporciona el transporte de nodos, la coordinación de despliegues y
las direcciones de los contenedores.

El entorno del contenedor usa `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` y `<PROJECT>_GATEWAY_CONTAINER`. El espacio de nombres
proviene del nombre del proyecto registrado, en mayúsculas y con los signos de puntuación reemplazados
por guiones bajos. Los valores usan el prefijo de contenedor real del stack. Por lo tanto, un proyecto
llamado `sample` recibe `SAMPLE_PG_CONTAINER`, incluso si sus
contenedores usan un prefijo personalizado.

Este contrato permite que una aplicación privada siga siendo un banco de pruebas de integración
sin convertir su identidad en parte del framework.

Las herramientas TypeScript del lado del operador pueden importar `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` y
`StackInfrastructureManager` desde `@omnitron-dev/omnitron/operations`.
Este es un punto de entrada de servidor/CLI: mantenlo fuera de los paquetes del navegador y deja que el
daemon conserve las credenciales de transporte en su bóveda. Los pipelines habituales de la CLI y la Console
siguen siendo la interfaz para ejecutar y hacer seguimiento de los despliegues.

### Verificar un recibo de despliegue {#deployment-target}

Un Pipeline puede finalizar correctamente después de preparar una compilación. Para saber si
también activó la aplicación prevista, comprueba por separado el destino guardado y el
recibo de ejecución. Las utilidades auxiliares en
`@omnitron-dev/omnitron/deployment-target` responden a tres preguntas.

| Pregunta | Comprobación |
| --- | --- |
| ¿Es esta la ruta prevista? | `registeredDeploymentTarget` lee `OMNITRON_DEPLOYMENT_TARGET` desde un único paso Xec incondicional sin reintentos ni dependencias. El destino vincula el proyecto, el stack, el ID del nodo, el commit del operador, la revisión y el resumen del artefacto. El nodo debe coincidir con el paso. |
| ¿Era esta la solicitud revisada? | `matchesDeploymentRequest` compara los ID de ejecución y de Pipeline, la revisión de definición esperada, el destino y el resumen de revisión opcional. Una ejecución parametrizada no puede cualificar. |
| ¿Informó la activación? | `deploymentConfirmed` exige éxito para la ejecución y el paso único de Xec, código de salida cero y una línea JSON final que contenga únicamente `status: "confirmed"` y el `deployment` coincidente. |

Usa `checkedDeploymentCatalog` sobre los dos primeros resultados del descubrimiento con alcance.
Rechaza filas no relacionadas de controladores más antiguos que ignoran el alcance.
Una ruta guardada no otorga autoridad. Para conocer el estado actual del proceso, consulta
[la versión en ejecución](#understand-what-is-built-and-what-is-running).

## Referencia de comandos {#command-reference}

| Comando | Propósito |
| --- | --- |
| `omnitron release build <project>` | Compilar commits fijados del proyecto y del entorno de ejecución |
| `omnitron release list` | Listar artefactos del controlador e historial de despliegues registrado |
| `omnitron release status <project>` | Observar la ubicación en el stack, el estado del proceso y el historial de despliegues separado |
| `omnitron release show <id>` | Inspeccionar commits, compuertas y artefactos |
| `omnitron release attest <id>` | Registrar resultados de sondas para un stack |
| `omnitron release push <id>` | Subir al almacén de artefactos configurado |
| `omnitron release pull <id>` | Obtener y verificar una versión almacenada |
| `omnitron release prune` | Previsualizar o aplicar la retención |

Usa `--help` en un comando para ver su conjunto completo de opciones.

## Preparar sin dañar la versión en ejecución {#prepare-without-damaging-the-running-release}

La instalación remota de aplicaciones utiliza un directorio separado identificado por la versión del paquete
y el resumen del artefacto. Reinstalar una versión de paquete no borra el
directorio que está en ejecución actualmente. Una transferencia, validación de archivo o comprobación de destino fallida
deja intactos los archivos de la aplicación existentes. Las versiones verificadas nunca instalan
paquetes al llegar. La ruta explícita heredada de paquetes de desarrollo tiene comprobaciones separadas
de instalación y de motor; no es una alternativa de respaldo para una versión verificada rechazada.

El recibo de instalación registra el SDK y la carga útil sin cambios de la aplicación,
las identidades del productor y del consumidor, el destino exacto de ejecución y la vinculación del propietario
físico. Se rechaza reutilizar el recibo de otro propietario incluso cuando coinciden los bytes de su SDK.
La preparación no evalúa ningún módulo de aplicación. Una entrada instalada
debe superar la comprobación de su recibo antes de la introspección de arranque o la ejecución de scripts;
un recibo faltante o modificado no puede convertirla silenciosamente en una aplicación de desarrollo.

Para cada nodo, todos los artefactos seleccionados deben instalarse y migrar correctamente antes de publicar nuevas definiciones de arranque. Si falla una preparación, no se activa ningún candidato en ese nodo. Es posible que migraciones anteriores exitosas ya hayan confirmado sus cambios: esto no es una transacción entre bases de datos de aplicaciones. Utiliza cambios de esquema retrocompatibles y copias de seguridad de base de datos verificadas.

La publicación conserva las definiciones de las aplicaciones fuera del despliegue seleccionado, actualiza las rutas de versión del contrato explícito de actualización del host manteniendo sus hooks y escribe los archivos privados de arranque mediante reemplazo atómico de archivos. Una instantánea privada de registro en el nodo permite restaurar la configuración anterior tras un fallo de publicación o registro. Una publicación de múltiples archivos puede interrumpirse; la comprobación previa de actualización del host rechaza una configuración inconsistente. Restaurar la configuración no demuestra por sí solo que se hayan revertido los procesos en ejecución; inspecciona la salud de la aplicación y el resultado del despliegue.

### Compilar por delante de la copia de trabajo en ejecución {#published-source}

Supongamos que una copia de trabajo registrada limpia debe permanecer en la revisión A mientras su
rama publicada está lista para la revisión B. Para una operación `xec update stack-auto`,
coloca un objeto `publishedSource` bajo `builder` en una
política privada separada. Acepta exactamente tres campos.

| Campo | Evidencia requerida |
| --- | --- |
| `localCommit` | SHA completo de A. La rama activa en la copia de trabajo, su referencia de rama local y HEAD deben coincidir. |
| `commit` | SHA completo de B, un commit distinto descendiente de A. Tanto la referencia local de seguimiento remoto como la rama anunciada por el remoto deben apuntar a B. |
| `remoteSha256` | SHA-256 en minúsculas de la URL de obtención (fetch) aprobada, sin salto de línea final. El remoto debe tener una única URL de obtención y una URL de envío (push) idéntica. |

El emisor compila una instantánea limpia a partir de la referencia de seguimiento verificada, dejando
intactas la copia de trabajo registrada y sus dependencias. Un cambio en cualquiera de las
revisiones o en el remoto antes del envío bloquea la actualización. Mantén la misma
política para la revisión, preparación, activación y reconciliación tras una respuesta
perdida. Un cambio posterior en la rama no puede indicarte si una operación enviada
llegó a ejecutarse. Inspecciona su recibo antes de tomar otra decisión.

Este modo excluye `--watch`. Omite `publishedSource` para seguir la rama local.
Para un traspaso de backend, verifica por separado cualquier
[recibo histórico de montaje](./backend-handoff.md#historical-mounts).

### Pruebas selectivas, compilaciones de emisores y paquetes sin conexión {#selective-tests-and-issuer-builds}

- **Vista previa y ejecución de pruebas selectivas:** previsualiza qué puertas de prueba
  ejecutaría una compilación en una revisión fijada antes de iniciarla:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (al pasar el `--test-scope <digest>` devuelto se vincula la compilación a esa selección
  exacta; ten en cuenta que los clones superficiales sin historial de `--test-base` no pueden
  demostrar un conjunto afectado). Los proyectos que implementan puertas selectivas exponen
  `scripts/gates.mjs --only=...`. Los stacks que importan artefactos de productores también
  pueden exigir `release.requiredProducerGates` en `StackReleaseRequirements`.
- **Compilaciones de emisores y paquetes de registro sin conexión:** delega la compilación de versiones a
  un nodo emisor inscrito con `omnitron release build ... --issuer <node-id> --run-id <uuid>`
  (o inspecciona el plan de compilación con `omnitron release plan-build ... --capture-for --workflow --issuer ...`).
  Para compilaciones de emisores Linux x64 sin acceso en vivo al registro, proporciona un espejo
  sin conexión verificado mediante `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Verificación de subárbol web sin conexión y `sourceStamp` nativo:**
  `inspectReleaseArtifact` verifica tanto `subtree: { directory, manifestSha256, artifactSha256 }`
  para compilaciones web estáticas como `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`
  (`outputsSha256`) para artefactos nativos.
- **Adopción de SDK incorporado y preparación de reversión:** incorpora una revisión limpia de Omnitron
  con `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>`
  y adóptala mediante `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`.
  Antes de cambiar un stack consumidor a una nueva versión del SDK del registro, prepara su
  instantánea de reversión con
  `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>`,
  y luego inspecciona el token preparado resultante con
  `omnitron sdk registry --prepared <token> [--start-stopped] --check`
  (`--prepare` y `--check` son mutuamente excluyentes, y `--previous` requiere
  `--registry-artifacts`).

### Grupos de activos estáticos inmutables {#immutable-static-asset-pools}

Para evitar `ChunkLoadError` cuando los usuarios mantienen pestañas abiertas entre despliegues
de frontend, conserva los activos con hash anteriores en el grupo de activos inmutables del host en
`/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public`:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

Cada solicitud declara el propietario `(project, stack, app)` y un manifiesto SHA-256
del directorio completo. La publicación rechaza colisiones de URL con bytes diferentes,
registra un manifiesto pendiente durable para recuperación ante fallos y sirve respuestas `404`
genuinas con `Cache-Control: no-store` para activos ausentes (nunca un respaldo HTML de
SPA). Los scripts de despliegue del lado del servidor pueden usar `RemoteDeployer.carryPreviousBuildForward`
(con ámbito de propietario), `immutableAssetsRoot(owner)`, `publishLocalAssets` y
`verifyLocalAssets` (`LocalAssetProof`) de
`@omnitron-dev/omnitron/operations`.

### Preparar un gateway mientras el sitio anterior atiende tráfico {#prepare-gateway}

Para un gateway directo, solicita la preparación durante la **primera** entrega de Files.
Desde un checkout compilado del controlador con una política de aplicación revisada, detente
en la preparación para inspeccionar el resultado antes de realizar el cambio.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

La preparación verifica el árbol candidato mientras el sitio original permanece en línea.
Una preparación existente conserva sus entradas originales. En la activación, la
transición `preserve` comprueba la infraestructura en ejecución y los árboles de origen
y destino revisados. Un retorno también comprueba la generación seleccionada.

Si la versión modifica un módulo OpenResty existente, ambos pares deben admitir
`--stage-gateway-lua`. Inclúyelo junto con `--stage-direct-gateway` en la
primera preparación. Solo puede cambiar un archivo regular `lua/<name>.lua` con modo `0644`
en el árbol montado. El directorio debe permanecer montado en modo de solo lectura
en el mismo contenedor del gateway.

Durante la parada retenida, el destinatario verifica los bytes montados, prueba la
configuración y permite una recarga tras la validación. Debe observar workers de
reemplazo estables bajo el mismo proceso maestro. El cercado de mantenimiento del gateway utiliza
compare-and-set en Redis Lua sobre las claves de despliegue y aviso, y tanto las actualizaciones de host como
los despliegues de aplicaciones verifican `/` y `/api/main/health` (exigiendo el JSON
`status: "online"` y rechazando un respaldo HTML de SPA) bajo una misma generación de gateway
y un mismo token de sonda. El envío del despliegue de aplicaciones utiliza
`OmnitronProject.dispatchReviewedRelease` (vinculando contadores de intentos del controlador de un solo uso
para que un envío interrumpido pueda reanudarse una vez de forma segura, exigiendo 3
observaciones saludables recientes separadas por al menos 5 segundos y verificando `builder.sdk` y
los identificadores del grupo de workers); los despliegues desatendidos en Linux también pueden ejecutarse mediante
`pnpm exec xec update deploy <policy>`. Si falta una respuesta o los workers
se desvían, conserva ambas compilaciones, el registro de parada y el diario del destinatario. Reconcilia
la operación antes de realizar otra acción. No repitas la recarga.

Si se rechaza una carga directa del gateway antes de la publicación, la CLI receptora finaliza
con `GATEWAY_UPLOAD_REFUSED` y conserva el diario del destinatario sin modificar
el selector activo ni las aplicaciones en ejecución. Tanto el controlador como la CLI receptora
pueden revisar un único reintento solo estático:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Omite `--stage-direct-gateway` y `--stage-gateway-lua` en la revisión y el reintento; Xec
recupera las entradas originales de preparación desde el diario de preparación. La revisión verifica
la solicitud original, ambos árboles de aplicación instalados en el destinatario, el selector
activo y la evidencia del rechazo (el protocolo 1 comprueba la única carga rechazada intacta
que coincide con el tamaño del archivo y el SHA-256; el protocolo 2 verifica el sello de rechazo
tipado). El reintento prepara únicamente el árbol estático sin reinstalar aplicaciones,
cambiar el selector ni recargar el gateway.

Para un stack local de árbol de trabajo con contenedores conservados, consulta
[`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) para revisar y
atestar un cambio local de `lua/*.lua` frente a confirmaciones de Git y archivos montados activos.
Tras un arranque en frío en un stack local deshabilitado sin monitor de infraestructura
activo, revisa primero los contenedores retenidos con
`omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (lo cual
marca `coldGateway: true` y requiere un `--review <digest>` explícito para registrar
`retainedGatewaySha256`), y luego ejecuta
`omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`.
Confirmar el gateway en frío mantiene las aplicaciones detenidas (`savedStart: null`,
`launch: "separate-review-required"`) y no autoriza un lanzamiento, actualización de SDK,
respaldo ni migración de base de datos.

`omnitron fleet publish-assets` conserva por separado los activos públicos inmutables.
Elige un ID de nodo o `--local` y proporciona `--request` con el propietario y los
inventarios de origen fijados. El recibo informa los archivos añadidos y reutilizados.
Esto puede mantener disponibles los fragmentos con hash antiguos para los navegadores entre cambios.

El protocolo de despliegue utiliza comandos ocultos del destinatario ejecutados como la cuenta
de servicio inscrita con descriptores de archivo privados `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`,
límite de 512 MiB) y comprobaciones de identidad del descriptor antes de la publicación:
`omnitron fleet verify-published` verifica tanto ambos árboles de aplicación instalados como
la evidencia del propietario, `omnitron fleet probe-static` comprueba la cuenta de servicio y el
directorio de bloqueo privado, `omnitron fleet receive-static` transmite por flujo y valida
el archivo por stdin, `omnitron fleet review-static` inspecciona la evidencia del rechazo
en modo de solo lectura, `omnitron fleet select-static` comprueba o cambia el selector directo,
y `omnitron fleet gateway-operation` gestiona una publicación aprobada. Ejecuta el
flujo de trabajo de despliegue revisado en lugar de invocar estos workers manualmente. Consulta la
[guía de actualización de hosts](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/HOST-UPGRADES.md).

Para migraciones aditivas de PostgreSQL que requieren preparar una versión de retorno
compatible del mismo SDK (`xec recovery-handlers`), verificar programas históricos de
migración del registro (`reviewRegistryCliRelease`) y coordinar un propietario de datos de
PostgreSQL inscrito (`xec migrate-release`), consulta
[Migraciones aditivas revisadas de PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

### Verificar el próximo inicio del daemon {#verify-daemon-startup}

Antes de una actualización controlada del daemon, Omnitron compara el inventario en servicio con la configuración que un daemon nuevo cargaría desde el disco. Las aplicaciones faltantes o las rutas de versión obsoletas fallan en la comprobación previa antes de detener el daemon. El ejecutable real de Node de un daemon bifurcado se captura y se reutiliza para el reinicio controlado, sin cambiar el enlace global de Node del host. Las actualizaciones de systemd conservan la vinculación de entorno de ejecución capturada de la unidad. Las comprobaciones de estado específicas de la aplicación deben superarse después de la restauración.

Los nodos nuevos sin un entorno de ejecución usan por defecto Node 22.23.4. Los entornos de ejecución existentes no se reemplazan globalmente mediante un despliegue. Verifica la compatibilidad del motor de la aplicación y utiliza un entorno de ejecución o una configuración de supervisor con ámbito explícito al actualizar un host que ejecuta otro software.
