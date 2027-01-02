---
id: "es/omnitron/releases"
slug: "/es/docs/omnitron/releases"
title: "Lanzamientos y verificación"
description: "Compila a partir de commits fijados del proyecto y del entorno de ejecución, verifica artefactos, realiza la atestación en una pila y conserva una ruta de recuperación."
locale: "es"
canonicalId: "omnitron/releases"
canonicalSha256: "4c7f32cea79de756"
---

# Lanzamientos y verificación {#releases-and-verification}

`omnitron release` separa la compilación de un artefacto de su despliegue. Un lanzamiento
registra el **commit del proyecto** y el **commit de Omnitron** utilizados para compilar sus
aplicaciones. La compilación se ejecuta en clones limpios y almacena sus compuertas de control, artefactos
y manifiesto.

## Desarrollo local del SDK y despliegues desde el registro {#local-sdk-development-and-registry-deployments}

[Configura el registro](../getting-started/package-registry.md#project) para tu espacio de trabajo. Proporciona al ejecutor de compilación un lector independiente. Verifica que las versiones fijadas estén disponibles antes de crear un lanzamiento.

Confirma las versiones exactas de la plataforma en tu catálogo de pnpm y el archivo de bloqueo del registro resultante. Con una copia de trabajo local del framework, `omnitron sdk init` prepara un pequeño hook de pnpm para el repositorio consumidor. Confirma ese hook y su archivo de bloqueo actualizado. Detén las aplicaciones del árbol de trabajo antes de cambiar sus dependencias instaladas. Desde el espacio de trabajo consumidor:

```sh
omnitron sdk dev /work/framework --stack dev
```

El comando compila los paquetes seleccionados y verifica su resolución física
entre los importadores del espacio de trabajo. Un perfil privado en `.omnitron/dev-sdk` suministra
las anulaciones locales y el bloqueo de pnpm a las instalaciones normales, comandos de prueba e IDEs.
Mantén el comando en ejecución mientras editas la plataforma. Observa los cambios en el código fuente,
espera a que las compilaciones tengan éxito y luego actualiza las aplicaciones en línea afectadas cuya
política de observación esté habilitada en la pila local indicada. Un frontend de Vite puede servir los
módulos compilados de los paquetes seleccionados a través de su ruta normal de HMR. Omite `--stack`
para gestionar tú mismo la recarga de aplicaciones. Usa `--no-watch` para instalar el perfil
por separado. Reanuda con `omnitron sdk dev --stack dev`. La selección guardada persiste,
pero el observador es un proceso en primer plano: se detiene cuando ese comando finaliza.

Al cambiar la selección, primero se conserva la instalación de dependencias actual y
las salidas de compilación en `OMNITRON_DEV_CACHE`. Esta copia de recuperación es independiente de
las copias de seguridad de la base de datos de la aplicación: permite que `sdk recover` restaure los
bytes exactos del SDK anterior sin volver a compilar ni resolver dependencias de nuevo. Coloca la
caché en un volumen de desarrollo con espacio suficiente para los bytes retenidos reportados.
Una recompilación explícita de una sola ejecución o un inicio revisado también conserva una copia de recuperación
cuando la selección ya está activa. Un acierto en la caché de Turbo aún puede reemplazar archivos
en el directorio de salida.

Para árboles de `node_modules` de `8 MiB` o más, las instantáneas de recuperación de desarrollo y registro
usan el **formato de imagen de recuperación del SDK 1**: dos archivos privados (`data` como un flujo
secuencial e `index` que registra resúmenes SHA-256 por página, resúmenes de archivo, modos,
marcas de tiempo, directorios y enlaces simbólicos). Restaurar instantáneas de formato 1 requiere una
CLI compatible con el formato de imagen 1 (las instantáneas de directorio anteriores siguen siendo legibles).
`omnitron sdk dev --prepared` lee la instalación activa y la imagen de recuperación
de forma concurrente, `preflightRuntimeRegistrySdks` comprueba el estado de Git de antemano,
verifica hasta tres raíces de SDK independientes de forma concurrente
(`REGISTRY_PROJECT_CONCURRENCY = 3`) con recomprobaciones de enlaces de registro entre pares
en cada finalización y antes de cada nueva ranura, comparte evidencia determinista de archivos
analizados (`archiveScope`) entre lectores y permite que los recorridos largos de directorios
tomen prestados dinámicamente hilos de trabajo inactivos en los límites de ejecución (`>= 128` entradas
restantes) a medida que terminan las comprobaciones más cortas.

A partir de Omnitron 0.4.13, cada línea de progreso del SDK nombra la siguiente fase e
indica la duración de la fase completada junto con el tiempo total transcurrido.
El inventario mide los archivos seleccionados. La retención los copia y comprueba las
copias. La verificación vuelve a comprobar los archivos originales y guarda la prueba de recuperación.
El conteo en MiB reportado cubre las dependencias y las salidas generadas.

Las lecturas de archivos, comprobaciones de entrada, cálculo de hashes de recibos, verificación de archivos y copias
independientes se ejecutan con concurrencia acotada (copias paralelas de árboles hermanos en carriles
compartidos, cálculo de hashes cancelable en hilos de trabajo para árboles no triviales y un presupuesto compartido de
descriptores de archivo durante la verificación de archivos del framework instalado). Las líneas de progreso
reportan archivos regulares completados, enlaces simbólicos y MiB lógicos como máximo
una vez cada 2 segundos durante `retain` y una vez en `verify` (cubriendo bytes lógicos,
incluidos candidatos de caché descartados y archivos clonados, no el uso físico de disco).
La prueba registra el contenido, los modos y los enlaces simbólicos en orden determinista.
Si la copia falla, todos los escritores activos terminan antes de que se elimine el directorio privado de preparación.
La recuperación rechaza ediciones externas o una escritura interrumpida cuya titularidad no pueda establecerse.
Detén los consumidores de origen antes de la recuperación; un tiempo de espera agotado no es prueba de que un escritor anterior se haya detenido.

Para una pila del árbol de trabajo detenida intencionalmente, confirma primero que su última
detención conservó la infraestructura. Obtén una revisión de inicio reciente sobre ese estado
detenido y luego pasa su resumen al observador del SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

El observador compila el SDK y solicita un inicio para esa detención. Las primeras
generaciones de aplicación confirmadas establecen los recibos del SDK. Si la respuesta se
pierde, inspecciona el estado reportado antes de volver a intentarlo. Las aplicaciones que gestionan
su propio HMR (`watch: false`) se reportan por separado. Agrega `--no-watch` para
un único inicio revisado.

`omnitron --json sdk status` reporta el origen activo y el recuento de importaciones verificadas.
Agrega `--explain` para obtener un diagnóstico sin conexión que compara los metadatos del registro local,
la revisión/árbol de la copia de trabajo, el archivo de bloqueo/entradas, las versiones resueltas del SDK y
`previous.identity` (identificando recibos anteriores de macOS como
`device-changed-without-uuid`: los nuevos recibos de macOS vinculan el UUID del volumen APFS + inodo
para que los remontajes sigan siendo verificables, y `verifyPreparedRegistryInputs` admite
migrar desde recibos anteriores basados en número de dispositivo) sin contactar al propietario de
ejecución (`admission: "not-checked"`).
Agrega `--stack dev` para comprobar los recibos existentes frente a las generaciones actuales del
propietario, incluidas las cadenas de actualizaciones del entorno de ejecución `local-sync` aceptadas y verificadas
mediante la línea base de solo lectura `registrySdk` registrada durante la preparación revisada del
entorno de ejecución local (que resuelve un límite `registeredPath` enlazado a su
`root` físico y nunca muta los recibos de instalación ni autoriza la selección/recuperación del SDK).
Para confirmar un nuevo lanzamiento `preserve` (o un cambio limitado a los
`staticCheckoutFiles` declarados) en un SDK de registro aceptado sin cambios y sin tocar
otras pilas, ejecuta
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
(o `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`).
Las revisiones de repositorios consumidores en `sdk reattest` y las transiciones del SDK aceptan IDs completos
de objeto de Git en minúsculas, ya sea en **SHA-1 (40 hex)** o **SHA-256 (64 hex)**
que coincidan con `--show-object-format=storage` — se rechazan los hashes abreviados y las etiquetas,
ambas copias de trabajo en una transición o revisión estática deben usar el mismo
formato de objeto del consumidor, y las revisiones del framework/entorno de ejecución (`--omni-commit`,
`--reader-commit`, `framework`) siguen siendo SHA-1 de 40 caracteres.
Al inspeccionar proyectos locales pares que fijan un pnpm diferente durante
`sdk registry --prepare/--check/--review`, establece `OMNITRON_SDK_INSPECTION_PNPM` en
una ruta absoluta a un ejecutable de pnpm. En una **primera** transición de registro con alcance
(`omnitron sdk registry --previous-registry-artifacts --stack <name>` con
`--prepare` o `--prepared --start-stopped` y sin recibo previo de lanzamiento del SDK),
el planificador puede conservar un parche exacto confirmado de `@omnitron-dev/prism@<semver>`
en `patches/<name>.patch` (blob regular de Git `<= 1 MiB`, referenciado por
`pnpm-workspace.yaml` y fijado por SHA-256 en el archivo de bloqueo) para reversión tras una
verificación estricta en memoria de reemplazos exactos de texto LF en hasta 16
archivos `dist/**/*.js` / `dist/**/*.d.ts` (`<= 8 MiB` en total); el parche verificado
aparece en `plan.before.rollbackPatch` (cubierto por el resumen de revisión), mientras que
el lanzamiento candidato debe pasar a una versión diferente de `@omnitron-dev/prism` y
commit del framework **sin** parches de `@omnitron-dev/*`. Consulta
[SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/SDK-REATTEST.md).
Después de detener las aplicaciones que usan el SDK de desarrollo, elige el comando que coincida con la distribución en el archivo de bloqueo del proyecto.

| Distribución del proyecto | Regreso desde desarrollo | Verificación |
| --- | --- | --- |
| Paquetes npm | `omnitron sdk registry` | Las versiones instaladas y los hashes SHA-512 coinciden con el archivo de bloqueo congelado del registro. |
| Archivos de SDK confirmados | `omnitron sdk vendored` | Los blobs de Git del archivo, los hashes del archivo de bloqueo, los archivos de paquetes instalados y las dependencias transitivas del framework coinciden. |

Establece `omnitron.release.frameworkInput` en el manifiesto del paquete raíz en `"registry"` o `"vendored"` para exigir esa entrada en las compilaciones de lanzamiento. Para un lanzamiento con dependencias integradas (vendored), proporciona la revisión completa del framework con `--omni-commit` y el repositorio de origen para su reproducción. El compilador comprueba los archivos antes de instalar el proyecto. Usa `omnitron sdk recover` si se interrumpió un cambio de distribución.

## Recompilación de un artefacto {#rebuilding-an-artifact}

Una compilación dirigida resuelve los mismos nombres de pila que el daemon. Lee
`omnitron.stacks.json` desde el directorio registrado en la copia de trabajo limpia y
luego aplica las declaraciones del archivo de ecosistema con prioridad en caso de
colisiones de nombres. La selección de artefactos, los programas de migración de base de datos y los archivos
estáticos de la puerta de enlace usan ese mapa resuelto. Un archivo de pilas no válido detiene la compilación.

Registra el directorio que contiene la configuración del ecosistema. El compilador
clona todo el repositorio en el commit seleccionado y lee esta configuración
desde su ruta registrada. A partir de ahí, busca el `pnpm-lock.yaml` confirmado
más cercano hasta la raíz del repositorio. El directorio de ese archivo de bloqueo gestiona
la instalación de dependencias, las compilaciones del espacio de trabajo y las compuertas de control. Una configuración anidada puede
compartir el archivo de bloqueo del monorrepositorio. El manifiesto registra su ruta relativa en
`project.directory`.

Declara `@omnitron-dev/titan` como dependencia en tiempo de ejecución de cada aplicación
de arranque. Durante el empaquetado, el compilador resuelve su punto de entrada público
dentro del grafo de la aplicación instalada. Una dependencia de Titan proporcionada únicamente por un
espacio de trabajo padre falla esta comprobación antes de escribir un archivo.

Compila a partir de commits limpios del proyecto y del framework con los archivos de bloqueo registrados y
su gestor de paquetes fijado. Los commits del proyecto en compilaciones, resolución de espacios de trabajo,
vistas previas de pruebas (`previewTests`), inspección de artefactos, calificación de recuperación
(`probeCommit`), ubicación remota y diálogos de Console aceptan OIDs completos de Git en minúsculas,
ya sea en **SHA-1 (40 hex)** o **SHA-256 (64 hex)**
(`isGitOid` exportado desde `@omnitron-dev/omnitron/release-reading`), aplicados
con `--no-replace-objects`, igualdad exacta de commit (de modo que un SHA-1 de 40 caracteres hexadecimales no pueda
coincidir por prefijo con un commit SHA-256 de 64 caracteres hexadecimales) y formatos de objeto coincidentes entre
`projectCommit` y `testBase`; los commits del framework siguen siendo SHA-1 de 40 caracteres. La marca de tiempo de compilación en un paquete limpio del framework es
la hora del commit; el registro del lanzamiento guarda cuándo se ejecutó realmente la compilación. Una exportación de código fuente
sin metadatos de Git puede proporcionar `SOURCE_DATE_EPOCH` en segundos Unix enteros
para la marca de compilación. CI compara el SHA-256 de dos archivos compilados y empaquetados
de forma independiente y verifica que cambiar el contenido de un archivo o el permiso de ejecución
cambia el hash.

Hashes de archivo iguales identifican los bytes entregados. Por sí mismos no identifican
un proceso en ejecución ni demuestran que las dependencias nativas compiladas para macOS vayan a ejecutarse en
Linux. Usa el recibo de lanzamiento y el entorno de ejecución del destino al comprobar una pila.

### Elegir el almacenamiento de compilación {#choose-build-storage}

El compilador nativo, el catálogo de versiones, la inspección de artefactos y la limpieza usan la
misma variable `OMNITRON_RELEASES_DIR`. Sin ella, las versiones residen en
`$OMNITRON_HOME/releases` (valor predeterminado: `~/.omnitron/releases`). Establece esta variable en
el entorno tanto del controlador como de la CLI para ubicar las copias de código fuente,
las dependencias de compilación instaladas, los registros y los artefactos en un disco dedicado.

Crea primero los directorios en un disco de compilación montado. Por ejemplo:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

El directorio de versiones debe ser absoluto y existir previamente. Si el disco no está disponible,
la operación falla; Omnitron no crea una ruta de montaje de reemplazo ni recurre
al disco del sistema. Las salidas temporales de compilación usan un directorio privado único
bajo la raíz temporal del sistema operativo (`TMPDIR` en macOS/Linux, `TEMP`/`TMP` en Windows).
Cada proceso hijo recibe ese directorio privado; la finalización normal, el fallo y
la cancelación lo eliminan. Una terminación abrupta del proceso de compilación puede dejar
datos temporales residuales. Mantén corta la ruta raíz temporal cuando las pruebas creen sockets
Unix. `--keep-source` conserva las copias de código fuente, pero no los archivos temporales.

La selección de almacenamiento corresponde al host. Las anulaciones de entorno por compilación no pueden
cambiar estas rutas. Cambiar el directorio no migra un catálogo existente:
conserva sus artefactos y registros, y coordina cualquier reubicación con
las compilaciones y despliegues activos. Un controlador en ejecución debe recibir la misma
configuración mediante su activación normal revisada.

### Calificar una copia de trabajo independiente {#qualify-a-separate-working-copy}

Instala las dependencias en cada copia de trabajo usando la versión objetivo de Node y la versión de pnpm
fijadas por el proyecto. Mantén `verifyDepsBeforeRun: error`. Un enlace simbólico al directorio `node_modules`
completo de otra copia de trabajo también reutiliza el estado del espacio de trabajo y los enlaces de esa copia;
que los archivos de bloqueo coincidan no convierte por sí solo esa instalación en la de esta copia.
En su lugar, comparte el [almacén direccionable por contenido](https://pnpm.io/symlinked-node-modules-structure)
del gestor de paquetes. En una copia de trabajo nueva, ejecuta normalmente las comprobaciones declaradas del proyecto:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Usa `--offline` para la instalación cuando el almacén ya contenga todos los paquetes
necesarios. Un paquete faltante constituye un requisito previo fallido. Mantén intactos el archivo de bloqueo,
las comprobaciones de integridad de archivos y los scripts de compilación permitidos. Ejecutar directamente un binario
de pruebas subyacente puede ayudar a diagnosticar un fallo, pero no demuestra que el punto de entrada
normal del gestor de paquetes haya pasado. Las dependencias nativas deben coincidir con la versión de
Node, el sistema operativo y la arquitectura seleccionados.

Las comprobaciones de la copia de trabajo cubren los archivos presentes durante esa ejecución. Para publicar una versión,
confirma el código fuente previsto y usa el compilador existente. Este crea clones limpios,
instala desde el archivo de bloqueo congelado y registra las compuertas y los artefactos declarados.
Para los archivos empaquetados de frameworks incluidos en el repositorio, proporciona su revisión de origen completa y un repositorio
local que la contenga; el compilador reproduce y verifica sus bytes.
La reproducción ejecuta el comando `pnpm run build` declarado por el framework, incluidos todos
los pasos auxiliares de generación o declaración, con las lecturas de caché de Turbo deshabilitadas. No
sustituye una lista parcial de tareas. El resultado debe coincidir con el SHA-512 de cada archivo
confirmado antes de que se ejecute la instalación de la aplicación o las compuertas.
Un repositorio Git local es una fuente compatible y no requiere un push.

Las compilaciones actuales de paquetes del SDK resuelven el compilador desde el archivo de bloqueo del espacio de trabajo. Para
un SDK histórico, mantén las herramientas de compilación requeridas por esa revisión en el `PATH` del
compilador aislado. Si sus scripts de compilación llaman a `npx`, incluye la CLI de npm integrada
con la distribución de Node.js fijada. Ejecuta la compilación declarada del paquete en la
misma imagen, con el mismo `PATH` y la misma política de red, antes de calificar la versión
completa. El comprobante de la compilación completa identifica los artefactos resultantes.

Un directorio de controlador aislado mantiene los registros de calificación y la salida fuera
del registro de un controlador en ejecución. Crea un directorio nuevo para el intento,
deja su demonio detenido y usa el mismo directorio para ambos comandos:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Registra el directorio que contiene `omnitron.config.ts`, que puede estar anidado en un
monorrepositorio. Declara las compuertas mediante `omnitron.release.gates` en el archivo
`package.json` del espacio de trabajo o mediante su archivo existente `scripts/gates.mjs` (que debe ser un blob
Git regular en el commit fijado), nunca ambos. La propiedad opcional
`omnitron.release.gateTimeoutMinutes` asigna los nombres declarados en `omnitron.release.gates`
a plazos en minutos enteros (`1..1440`, valor predeterminado `120` minutos, registrados en
cada `GateOutcome.timeoutMs`). El compilador verifica los nombres de compuerta de `package.json`,
los tiempos de espera, las entradas de Git de `omnitronEsbuildRecovery` y los cuerpos de los scripts —así como la presencia y el tipo de `scripts/gates.mjs`— frente al
commit de Git fijado después de la instalación y antes de **cada** script de compuerta, para que
los hooks del ciclo de vida no puedan alterar la política de compuertas después del checkout. Sin ninguno de los dos,
el manifiesto registra `not-run`; un artefacto no es prueba de que las pruebas hayan pasado.
`OMNITRON_HOME` aísla el estado del controlador, no las bases de datos de prueba, los puertos de la aplicación
ni los servicios externos. Configúralos por separado para las comprobaciones del proyecto.

### Mantener la semántica de resolución del gestor de paquetes {#keep-package-manager-resolution-semantics}

Una publicación verificada conserva el grafo de dependencias de producción instalado desde su lockfile congelado. La reutilización de compilaciones calcula el hash de las reglas efectivas de anulación de pnpm, su orden y el contenido de los archivos de anulación locales. Por lo tanto, los archivos calificados por versión, los alias, los selectores específicos de padre y las eliminaciones de dependencias participan en la misma identidad de compilación sin convertirse a las reglas de otro gestor de paquetes. Cambiar los bytes del archivo en la misma ruta invalida la reutilización; un checkout idéntico en otra ruta temporal no lo hace. Los archivos de anulación locales deben permanecer dentro del espacio de trabajo seleccionado y conservar sus bytes verificados.

Un paquete de código fuente instalable con npm es una salida diferente. Sus formas de anulación admitidas son más limitadas. En particular, `parent>child` en pnpm apunta a un hijo inmediato, mientras que una anulación anidada en npm también afecta a descendientes más profundos. Omnitron rechaza una conversión no admitida en lugar de ampliar su efecto. Los archivos locales calificados por versión también requieren la ruta de publicación verificada:

```bash
omnitron release build <project>
```

Esto empaqueta el grafo instalado verificado para el destino seleccionado. No relaja las comprobaciones de código fuente, lockfile, archivo ni admisión en tiempo de ejecución. Consulta la [semántica de anulaciones de pnpm](https://pnpm.io/settings/dependency-resolution#overrides) nativa y la [semántica de anulaciones de paquetes de npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Mantener la identidad del repositorio separada de las credenciales {#keep-repository-identity-separate-from-credentials}

Las direcciones de repositorio se convierten en procedencia pública de compilación en la CLI, en Console y en los manifiestos exportados. Usa un asistente de credenciales de Git o un agente SSH para la autenticación. Las compilaciones de publicación rechazan las URL remotas que contienen información de usuario HTTP, contraseñas, parámetros de consulta o fragmentos antes de clonar o registrar esas direcciones. Los nombres de usuario SSH habituales y las rutas de repositorio locales siguen siendo compatibles.

Un manifiesto existente inseguro o malformado se reporta como **invalid manifest**, con un motivo de rechazo seguro; no se presenta como una compilación sin terminar. El catálogo retiene sus metadatos sin procesar, incluidos los manifiestos de productor incrustados. La admisión comprueba las mismas identidades sin cambiar sus bytes fijados. Restaura un manifiesto original verificado o crea una nueva publicación con un remoto sin credenciales; editar un manifiesto seleccionado invalida su resumen criptográfico.

### Operaciones independientes por proyecto {#independent-project-operations}

Un equipo de proyecto puede enviar una compilación al controlador desde la CLI o desde **Releases → Build** en Console. Ambas opciones envían la solicitud al mismo servicio de Netron. El ID de trabajo devuelto identifica la tarea entre clientes. Si se cierra el cliente, el trabajo permanece bajo la supervisión del controlador.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Ejecuta `omnitron --json release preflight` para inspeccionar las herramientas instaladas, las ranuras de compilación y la compatibilidad con la publicación. El cuadro de diálogo de compilación de Console lee las mismas capacidades y respeta a los controladores más antiguos con un único compilador exclusivo. Diferentes proyectos pueden compilar simultáneamente. Un envío duplicado se rechaza indicando el ID del trabajo existente. Usa ese ID para seguir o cancelar el trabajo. De forma predeterminada, el controlador inicia hasta dos compilaciones, o una en un compilador de una sola CPU. Configura `releaseBuildConcurrency` en la configuración de la instancia para ajustarlo a la capacidad de CPU, memoria, disco y servicios de prueba. Los proyectos adicionales esperan en orden de envío. Cancelar un trabajo en cola lo elimina antes de la instalación o ejecución. Cada trabajo en ejecución tiene su propio directorio de código fuente, registros, grupos de procesos y señal de cancelación.

Los trabajos en cola y en ejecución aparecen en la vista **Releases** del proyecto. El espacio de trabajo global muestra los trabajos activos de todos los proyectos. Los operadores pueden cancelar un trabajo. Los observadores pueden inspeccionar su progreso. Las anulaciones de entorno requieren acceso de administrador. El historial de trabajos conserva los nombres de las variables de entorno y omite sus valores. Después de reiniciar el controlador, un manifiesto final recupera el resultado. Un trabajo incompleto se identifica como interrumpido y queda disponible para su inspección. Realiza un nuevo envío para reintentarlo.

#### Desplegar una publicación calificada {#deploy-a-qualified-release}

Compila en una máquina que coincida con el destino de ejecución, incluidos el ejecutable de Node, la ABI y libc. El punto de entrada en primer plano `release build` admite compiladores de CI aislados sin un controlador activo. Un almacén de publicaciones compatible con S3 configurado y compartido transporta las publicaciones calificadas entre un compilador y un controlador. El índice se publica después de que hayan llegado todos los bytes. Los escritores actuales direccionan cada carga útil mediante SHA-256 y confirman un índice de formato 2 utilizando un PUT condicional de S3. Los publicadores concurrentes con diferentes compilaciones bajo el mismo ID no pueden sobrescribir la carga útil ganadora. Las mediciones concurrentes de la misma compilación se fusionan con el índice actual. Los lectores verifican cada carga útil y el manifiesto antes de instalar la publicación.

Actualiza los controladores que publican o extraen de un almacén compartido antes de habilitar las escrituras de formato 2. Los lectores actuales también aceptan el formato 1. Un índice heredado sin cambios permanece en formato 1. Al actualizar su contenido o ejecutar una reparación, se publica una instantánea verificada de formato 2. Las aplicaciones ya instaladas utilizan su selección local. El endpoint de S3 debe admitir PUT condicionales y ETags fuertes.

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

**Releases → Build a release** ofrece **Publish verified build to shared store** cuando el controlador anuncia un destino configurado. Ambos clientes envían el mismo trabajo. La publicación comienza después de superar todas las puertas de verificación y compilar los artefactos solicitados. El recibo final incluye el SHA-256 del índice. Si un controlador pierde la respuesta, inspecciona el trabajo y usa `release push <id>` para reconciliar la compilación completada. Un compilador aislado aún puede ejecutar una compilación en primer plano y publicar su directorio verificado con `release push` desde una máquina configurada.

**Releases → Deploy** y el cuadro de diálogo de publicación del stack aceptan una selección del catálogo o un ID de publicación exacto. La comprobación inicial es de solo lectura. **Fetch and verify** transfiere una publicación faltante al catálogo del controlador y repite la admisión de destino. La preparación también organiza en etapa previa los archivos instalados para un stack local. Los operadores en diferentes stacks que solicitan la misma publicación faltante comparten la descarga. Un directorio local incompleto permanece intacto para su investigación. Un comando explícito `stack start --release` puede descargar directamente desde el almacén configurado. La reanudación automática utiliza la selección instalada.

Durante un inicio, la CLI interactiva y Console muestran las observaciones cambiantes de nodos y aplicaciones para el proyecto, stack y publicación seleccionados. El cuadro de diálogo puede abrir el stack mientras la ejecución continúa. Una transferencia completada o un flujo de progreso no disponible no concluyen el inicio. Después del despliegue, inspecciona los recibos de lanzamiento y la disponibilidad de la aplicación. La reversión utiliza la publicación verificada anterior mediante las mismas operaciones de admisión e inicio. Comprueba la compatibilidad de la base de datos y conserva un punto de recuperación específico del stack cuando una migración modifique datos persistentes.

Las ranuras de compilación y las concesiones de despliegue protegen recursos diferentes. En nodos disjuntos, los proyectos se despliegan de forma independiente. Los despliegues inmutables esperan hasta cinco minutos a un escritor identificado en un nodo compartido. Configura `settings.deploymentLeaseWaitSeconds` de 0 a 1800 en la declaración del stack. Cero informa la contención de inmediato. `stack progress` y la vista de despliegue de Console muestran el nodo ocupado y el stack que lo retiene. Otros nodos adquiridos se liberan durante la espera. Una nueva comprobación de admisión precede a la primera mutación después de la contención. Un comando remoto sin resolver requiere inspección. Todos los nodos de destino deben ser accesibles para adquirir sus concesiones en un despliegue inmutable.

El diseño del plano de control describe los límites de propiedad y los escenarios de fallo para hosts compartidos. [Auditoría y diseño de despliegue multiproyecto](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Inspeccionar la procedencia de las migraciones {#inspect-migration-provenance}

Un artefacto de aplicación registra su paquete Git propietario en `artifacts[].packageSource`. El mapa `migrations` identifica los archivos de migración rastreados; `migrationPrograms` identifica los módulos de entrada declarados explícitamente, incluidos los registros cuyos nombres de archivo no contienen `migrations`.

Cada entrada declarada registra la ruta de código fuente, el blob de Git y el SHA-256, además de la ruta compilada y el SHA-256 del cierre real empaquetado. El compilador utiliza la misma propiedad de base de datos y anulaciones de stack que el despliegue. Con `--for <stack>`, registra las declaraciones de ese stack. Sin un stack seleccionado, combina los stacks configurados y rechaza los enlaces conflictivos. Verifica los archivos físicos y los bytes de código fuente confirmados sin evaluar código de la aplicación ni de la migración.

La procedencia del programa no demuestra qué migraciones se ejecutaron en una base de datos ni inventaría cada archivo de código fuente importado. Un registro puede cambiar al añadir una migración; su huella digital es independiente del mapa inmutable de archivos de migración. El ejecutor compartido Kysera sigue siendo responsable de comparar los cuerpos de las migraciones aplicadas con el historial de la base de datos. Las aplicaciones importadas conservan los registros del productor. La ausencia de registros en un artefacto antiguo significa **desconocido**, y un mapa vacío de archivos de migración no demuestra la ausencia de programas de migración.

### Inspeccionar un archivo sin ejecutarlo {#inspect-an-archive-without-running-it}

Usa el punto de entrada público `@omnitron-dev/omnitron/release-archive` cuando las herramientas necesiten inspeccionar módulos compilados, binarios nativos o recursos estáticos sin conexión:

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

Obtén `trustedManifestSha256` a partir de la selección de publicación revisada, de forma independiente al almacén inspeccionado. El resultado incluye el artefacto consumidor, su productor y destino originales, el cierre verificado y el tamaño y SHA-256 de cada archivo solicitado. El almacén predeterminado se puede anular con `releasesRoot`.

La inspección reutiliza la carga de publicaciones, la extracción acotada y la verificación completa del cierre. Acepta un destino distinto al de la máquina de inspección y nunca importa código de la aplicación, inicia un propietario ni registra una instalación. Los archivos solicitados deben ser miembros regulares físicos. El cálculo del hash se realiza por flujo; `includeContents` habilita la inclusión de hasta 4 MiB por archivo y 16 MiB por solicitud. Puede haber hasta 64 archivos solicitados, además de la entrada de lanzamiento. Las copias temporales privadas se eliminan tanto en caso de éxito como de fallo. Se siguen aplicando los límites de recursos existentes del verificador de árbol completo.

Esto demuestra la integridad respecto al manifiesto de confianza, no el permiso de despliegue, la superación de las puertas de publicación, el comportamiento de la aplicación ni la seguridad de las migraciones. Un archivo heredado sin un lanzamiento compilado, cierre o destino registrados es rechazado. El cargador compartido verifica todos los archivos de la publicación seleccionada, por lo que un artefacto hermano ausente o corrupto también impide la inspección.

### Hacer coincidir el destino de ejecución {#match-the-execution-target}

Un archivo de aplicación verificado contiene su código compilado, sus dependencias de producción,
los paquetes opcionales instalados y las dependencias *peer* resueltas. Compílalo con el sistema operativo,
la arquitectura, el binario de Node y la libc de destino. `omnitron release show <release>` y
**Releases → Built with** muestran el destino. Los manifiestos más antiguos muestran *Target not
recorded*. La salida JSON también incluye el digest del ejecutable de Node.

La aplicación es propietaria de su SDK completo y de su adaptador de arranque. Tanto la instalación local como la remota
preservan el mismo grafo de dependencias archivado: los bytes de los paquetes, las dependencias *peer*,
las dependencias opcionales y las identidades de los módulos siguen siendo los admitidos por la compilación.
Un propietario actualizado de forma independiente proporciona la supervisión de procesos y el ejecutable exacto
de Node; no reemplaza los paquetes de Titan ni de Omnitron de la aplicación.
El commit del SDK de la aplicación y el commit del propietario son identidades separadas y pueden diferir.

Ambas rutas utilizan la misma extracción acotada de archivos y verificación de clausura.
Antes de la ejecución, verifican el digest y el tamaño del archivo, el punto de entrada compilado de lanzamiento,
el grafo de paquetes privados, la carga útil completa, el destino y las opciones de Node permitidas. La entrega verificada
se ejecuta sin conexión, sin instalar dependencias ni volver a enlazar el grafo.
Cualquier discrepancia rechaza la operación indicando su causa; vuelve a compilar para el destino requerido
o repara la entrada declarada en lugar de modificar un archivo instalado.

La admisión remota y la entrega verificada utilizan la misma sonda nativa autenticada
del propietario. Esta verifica el supervisor registrado, el proceso activo, el entorno de ejecución sellado y
el protocolo privado de ejecución residente 1 de Netron. La sonda mide el destino con
el ejecutable de Node real del propietario, de forma independiente al controlador y al shell de inicio de sesión
SSH. La admisión compara la plataforma, la arquitectura, la versión de Node, la ABI nativa,
el SHA-256 del ejecutable y la libc frente al productor de cada artefacto. Un commit de framework
coincidente no puede sustituir esta evidencia; distintos commits de framework son válidos.

El backend receptor proporciona el extractor desde su entorno de ejecución atestado; el
propietario proporciona el enlace de ejecución. El ID del propietario, el PID y la época del controlador se
comprueban antes de la entrega, el registro y el inicio.
Un protocolo desconocido, un daemon acoplado o una concesión modificada rechazan la operación.
Estas comprobaciones preservan los requisitos existentes de rol y de aislamiento del destinatario;
no constituyen una transacción entre nodos. Un propietario más antiguo puede ejecutar el propio
SDK compatible de su aplicación sin declarar capacidades más recientes de recibos de lanzamiento.

La configuración opcional `NODE_OPTIONS=--max-old-space-size=<MiB>` debe coincidir con el
valor registrado en el archivo. No se pueden atestar rutas de módulos, cargadores ni precargas
adicionales. La verificación de arranque del lanzamiento inspecciona los árboles de Git en lotes
acotados, la verificación de aplicaciones congeladas calcula `treeSha256` en una sola pasada
(y los lanzamientos clásicos omiten la verificación redundante previa a la introspección) y, tras
el inicio, el propietario verifica el punto de entrada de la aplicación, el entorno de ejecución y el árbol de archivos
instalado. El recibo de lanzamiento permite que la CLI y Console distingan el historial de entregas de
la release que un proceso está ejecutando realmente.

### Interpretar un inicio remoto tras una respuesta perdida {#remote-start-evidence}

Una conexión interrumpida deja dos preguntas independientes. ¿Inició el nodo receptor la aplicación? ¿Puede el controlador confirmar qué release está en ejecución? Comprueba el recibo de lanzamiento del receptor, el recuento de aplicaciones en línea y el estado de salud de las aplicaciones antes de repetir un inicio.

El controlador puede leer el diagnóstico acotado del receptor después de que se pierda una respuesta SSH. Distingue entre un resultado pendiente, un tiempo de espera agotado, una conexión perdida con el daemon y una configuración modificada. Un inicio parcial puede incluir la cantidad de aplicaciones en línea. La salida sin procesar de la CLI permanece en el nodo receptor.

El aprovisionamiento puede esperar hasta dos minutos cuando las únicas comprobaciones pendientes son las primeras sondas de salud de Docker. Verifica las mismas identidades de contenedor y el resultado completo del aprovisionamiento antes de instalar la aplicación.

### Fijar un stack local {#pin-a-local-stack}

Un stack local puede mantener el código de su aplicación separado de la copia de trabajo del desarrollador.
Su release seleccionada identifica el archivo y el manifiesto utilizados para futuros inicios.
La configuración del proyecto registrado sigue proporcionando sus directorios de trabajo,
el entorno, las ubicaciones de datos y la infraestructura. Un stack que nunca ha seleccionado
una release continúa iniciándose desde su árbol de trabajo.

La admisión compara las entradas de origen de la configuración con el commit de la release.
Las importaciones relativas pueden alcanzar configuraciones hermanas o archivos compartidos en cualquier lugar del
mismo repositorio; esos archivos y los directorios de configuración incluidos participan
en la comprobación. Tanto un enlace simbólico utilizado como su destino resuelto participan:
cambiar únicamente el enlace no puede seleccionar silenciosamente otra configuración con bytes actuales
idénticos. Todo enlace utilizado debe estar rastreado, incluidos los enlaces en rutas de directorios;
su destino resuelto debe permanecer dentro del mismo repositorio y no puede ser una entrada de origen
ignorada. Las mismas reglas cubren los enlaces utilizados por los archivos de configuración incluidos.
Los enlaces no rastreados o que escapan del repositorio, los destinos ignorados, el código importado fuera del repositorio
y el código fuente dentro de un submódulo de Git sin su propio enlace verificado rechazan la admisión.

Un error en el inventario de entradas detiene la preparación; no reduce silenciosamente el conjunto de
archivos comprobados. Los archivos de tiempo de ejecución ignorados ordinarios, como los secretos locales de la máquina leídos
explícitamente por la configuración, siguen siendo entradas de tiempo de ejecución cuyos bytes no se verifican
frente al commit de la release. Esta excepción no vuelve admisible el código importado ignorado ni
el destino ignorado de un enlace simbólico utilizado. Un recibo de origen no atesta todos los
archivos o servicios externos que el código de configuración de confianza puede leer.

1. Compila la release del proyecto para el destino de ejecución local. Cada aplicación
   necesita un punto de entrada empaquetado y un grafo completo de dependencias de producción. Las aplicaciones
   de arranque (*bootstrap*) deben resolver su propio adaptador compatible de Titan y Omnitron. De forma predeterminada,
   el arranque empaquetado es `dist/bootstrap.js`. Establece `releaseEntry` en la aplicación
   para seleccionar un archivo JavaScript compilado diferente dentro de su paquete.
2. Ejecuta `omnitron --json stack prepare-release <project> <stack> <release>`.
   La preparación verifica los archivos y los prepara en un directorio privado.
   Puede ejecutarse mientras el stack atiende tráfico. Una preparación exitosa puede
   informar `prepared: true`, `ok: false`, `state: "requires-stop"`. Los archivos
   están listos, pero las aplicaciones activas aún utilizan el código anterior.
   En el caso de un stack local con propietario independiente, `declarations: "refresh-required"`
   significa que el controlador necesita las declaraciones de este candidato específico antes
   de poder revisar la preservación. Un administrador ejecuta
   `omnitron topology refresh <project> <stack> --release <release>` mientras el
   despliegue actual atiende tráfico. Inspecciona cualquier fallo de captura por aplicación.
   Vuelve a comprobar la admisión y ejecuta `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run` para revisar los recursos reales antes
   de programar la detención. Una ubicación que requiera una detención seguirá informando ese estado.
3. Registra la selección actual desde `omnitron --json stack status <project> <stack>`
   y acuerda una ventana de mantenimiento de la aplicación. Para mantener en ejecución las bases de datos y otros
   contenedores del stack, revisa
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` y luego
   ejecuta el mismo modo con `--review <digest>`. Esto detiene las aplicaciones,
   deshabilita la reanudación automática y preserva la propiedad de la infraestructura y la
   release seleccionada. Confirma cada recibo de detención antes de continuar. Omite
   `--keep-infrastructure` únicamente cuando el plan revisado incluya la eliminación de contenedores.
   Mantén disponible la release anterior o el árbol de trabajo para una posible recuperación.
4. Ejecuta `omnitron stack start <project> <stack> --release <release>`. Verifica
   la disponibilidad de las aplicaciones y las comprobaciones de salud específicas del origen. Un inicio
   posterior simple, incluida la recuperación del controlador, selecciona el mismo manifiesto. Las recargas
   del proyecto preservan la entrada física de la release.

El controlador almacena el ID seleccionado y el SHA-256 del manifiesto en SQLite. El propietario
mantiene las aplicaciones aisladas mientras cambian sus definiciones. Si el propietario pierde
una confirmación durante el cambio, inspecciona el stack antes de emitir un inicio explícito
para finalizar la operación. Un contenido de release modificado o ausente bloquea el lanzamiento.

Antes de probar la recuperación tras una caída del controlador, comprueba que
`execution.recovery.status` sea `ready` para la nueva generación. Detener o
iniciar una aplicación invalida el certificado anterior. Una caída antes del
siguiente certificado deja al propietario residente sirviendo sus aplicaciones y
al supervisor esperando la reconciliación. Consulta [Recuperación tras una caída del
backend](./backend-handoff.md#recovery-after-a-backend-crash).

Para revertir, confirma que las aplicaciones afectadas se hayan detenido y ejecuta el mismo
comando de inicio con el ID de la release anterior. Si el origen original era el
árbol de trabajo, utiliza `omnitron stack start <project> <stack> --working-tree`.
Esta elección afecta a los reinicios posteriores. Las migraciones de bases de datos, las escrituras externas y
los eventos que llegaron durante el tiempo de inactividad necesitan su propio plan de compatibilidad y recuperación.
Una reversión de código no restaura esos datos.

Una fijación local requiere un propietario de ejecución independiente conectado en macOS o Linux
y el digest del ejecutable de Node registrado en el momento de la compilación. Una asignación perteneciente a otro controlador
toma su release de ese controlador. Una puerta de enlace (*gateway*) local que sirva un directorio estático
mutable del árbol de trabajo no puede utilizar esta selección de release. Una aplicación
que dependa de un script o enlace simbólico fuera del archivo debe empaquetar esa dependencia
antes de poder fijarse.

### Cambiar las aplicaciones de un stack local {#changing-a-local-stacks-applications}

Utiliza la misma preparación de release, detención revisada e inicio explícito cuando un stack local
agregue o elimine aplicaciones. Un stack de desarrollo no fijado utiliza el mismo
contrato de propietario con su configuración registrada. El propietario debe anunciar
`stoppedStackReconciliation@1`. `stack prepare-release` en la CLI y la admisión de releases de
Console muestran qué registros retenidos se retirarán. Un propietario más antiguo
informa la actualización de propietario requerida antes de que cambie la release seleccionada.

1. Conserva la configuración anterior, la release y el plan de recuperación de datos. Prepara la
   nueva configuración y release, incluidos los archivos completos de productor para cualquier
   aplicación importada. El hash del script de un worker compartido por sí solo no fija el
   SDK que importa.
2. Revisa y completa la detención de **todo el stack anterior**. Su inventario retenido
   incluye aplicaciones ya eliminadas de la configuración de destino. Utiliza
   `--keep-infrastructure` cuando sus bases de datos y otros contenedores deban permanecer activos.
3. Inicia la nueva release explícitamente. El propietario verifica las generaciones detenidas
   exactas, descarta los observadores de origen obsoletos, actualiza las definiciones retenidas
   y retira los registros fuera del grafo de destino. Luego admite el inicio normal
   ordenado por dependencias. Los registros, artefactos e infraestructura se preservan.
4. Verifica la release observada y el estado de salud de cada aplicación. Tras una interrupción
   del controlador, inspecciona el estado real del propietario y reintenta explícitamente el inicio
   seleccionado. La recuperación en frío lee la misma selección de SQLite. El arranque y la reanudación
   automática nunca eliminan aplicaciones retenidas por sí solos.

Para revertir, detén el stack actual, restaura la configuración anterior y
selecciona explícitamente su release anterior. Los registros retirados previamente se
crean a partir de esos artefactos sellados originales. Un plan obsoleto, una salida de proceso
no confirmada, una operación inconclusa o una escritura duradera fallida bloquean la transición; no se
trata como una eliminación exitosa.

Para expansiones reversibles de una sola aplicación en un receptor que anuncie
`stoppedStackReconciliation`, `omnitron stack check-release` y
`omnitron stack start` aceptan `--infrastructure preserve --add-application <name>`
(para una aplicación independiente sin dependencias de inicio ni migraciones) y
`--return-expansion <digest>` (con `--deployment-review`) para regresar limpiamente.

Un stack de desarrollo separado puede proporcionar entonces HMR mientras un stack de servicios compartidos
mantiene su grafo de productor sellado. Dividir un stack mixto existente sigue requiriendo
una detención revisada de todas las aplicaciones pertenecientes a ese stack anterior. Esto no
proporciona una detención o selección de origen pública persistente por aplicación, ni hace
seguro un cambio completo de stack sin revisar los servicios compartidos a los que afecta.

### Modo de desarrollo y una release seleccionada {#development-mode-and-a-selected-release}

Un stack local puede ejecutar su árbol de trabajo registrado o una release seleccionada.
Un host local, una copia de trabajo del proyecto usada como `cwd` y `watch: true` no implican
que el código en ejecución provenga de esa copia. Inspecciona la identidad de release
observada y el punto de entrada de cada aplicación. Un servidor web estático empaquetado no
ejecuta Vite ni proporciona HMR; editar la copia de trabajo no puede actualizar ese servidor.

La selección persistente actual se aplica a **todo el stack**.
`stack start --working-tree` cambia los inicios posteriores para todas sus aplicaciones y
requiere una detención revisada de ese stack. `project reread` conserva una release
seleccionada. Actualmente no existe un cambio duradero por aplicación entre el código del
árbol de trabajo y el de una release. No reemplaces un payload instalado ni redefinas de forma
privada una entrada de propietario para simular uno: eso omite la selección y puede perderse
durante la recuperación.

Una transición fiable por aplicación requiere la misma selección de origen persistida
en el inicio, la relectura (`reread`) y el diagnóstico, junto con una transición de propietario
limitada a las aplicaciones seleccionadas. Debe preservar otras identidades de proceso, sobrevivir
a una interrupción del controlador y conservar el origen anterior para poder revertir (`rollback`).
Hasta que ese contrato esté implementado y cualificado, un stack que contenga servicios científicos
compartidos o de producción no debe cambiarse al modo de desarrollo como corrección para el frontend.

### Usar una aplicación de otro proyecto {#use-an-application-from-another-project}

Un consumidor puede fijar una aplicación procedente de una release de productor compilada de
forma independiente. La release del productor ya debe existir en el almacén de releases del
controlador. Obtén su ID y su `manifestSha256` exacto con `omnitron --json release show <release-id>`;
Console muestra el mismo resumen (*digest*) en **Releases → Compilado con → Manifest SHA-256**.
Registra ambos valores en la configuración del consumidor:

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

Compila el consumidor mediante el comando habitual `omnitron release build`. Este
verifica las puertas (*gates*) del productor, el tamaño y resumen (*digest*) del archivo, la
entrada congelada, el origen del paquete y el destino de ejecución. No se puede importar un
archivo antiguo sin esos registros. Un alias de consumidor cambia el nombre de la aplicación en
su stack; no vuelve a compilar el archivo ni reemplaza el SDK del productor. El consumidor
transporta los bytes exactos del manifiesto del productor y su archivo, por lo que sigue siendo
autocontenido si la release independiente del productor se elimina posteriormente del almacén.
Las importaciones anidadas preservan cada referencia de productor y sus resultados independientes
de las puertas.

En **Releases → Artefactos**, expande el origen de una aplicación para ver el repositorio y
el commit de su productor, el commit del SDK, el destino y la cadena de manifiestos. La salida
de texto y JSON de la CLI muestran el mismo origen por aplicación. Los campos de origen de
nivel superior del consumidor siguen describiendo su propia compilación. Estas son entradas de
compilación registradas; las observaciones de lanzamiento actuales permanecen en
**Estado de despliegue**.

Actualmente, las aplicaciones importadas utilizan la instalación **local** verificada de
releases. Prepara y selecciona la release del consumidor como se describió anteriormente. El
ejecutable de Node, la ABI y la plataforma del productor deben coincidir con el propietario de
ejecución local, y su propio adaptador y dependencias deben permanecer dentro del archivo. Su
directorio de trabajo predeterminado es el paquete instalado. Un `cwd` explícito puede apuntar
a datos mutables externos, pero no debe reintroducir código de ejecución ni dependencias de una
copia de trabajo de desarrollo. Una entrada `releaseFrom` tampoco puede sobrescribir `bootstrap`,
`script`, `releaseEntry`, `releaseRoot` ni habilitar un observador (*watcher*).

La preparación verifica el código sin ejecutar el arranque (*bootstrap*) del productor. Los
detalles de requisitos previos y topología permanecen desconocidos hasta que su declaración está
disponible mediante el ciclo de vida normal de la aplicación; una importación sin resolver se
informa de forma explícita. Al reemplazar una release seleccionada, las comprobaciones de migración
comparan el paquete real del productor y sus archivos de migración existentes. La ausencia de
procedencia previa o cambios en migraciones ya aplicadas bloquean la actualización.

El despliegue remoto de una aplicación importada se rechaza antes de realizar cambios de
aprovisionamiento o registro. Requiere declaraciones de despliegue capturadas por el productor
y un propietario remoto compatible; una importación local no otorga esas capacidades. Los
propietarios locales más antiguos pueden ejecutar el paquete verificado sin informar un recibo
de lanzamiento. La release seleccionada y los archivos inspeccionados siguen siendo evidencia
útil, pero ninguno se presenta como una identidad de proceso actual confirmada.

### Montar un artefacto de release en un servicio Docker local {#mount-a-release-artifact-in-a-local-docker-service}

Usa `infrastructure.artifactVolumes` cuando un servicio, como un gateway, necesite
archivos incluidos en el artefacto de una aplicación. Por ejemplo, un gateway puede servir el
directorio `dist/public` de una aplicación fijada llamada `web`:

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

Declara `web` en `apps`. Establece `enabled: false` cuando el gateway sirva sus
archivos y el stack no deba iniciar ningún proceso web. El compilador de releases incluye
el artefacto referenciado, verifica la declaración de montaje y registra cualquier programa
de migración declarado. Compilar la primera release del consumidor no requiere un stack en
ejecución ni una instalación previa del consumidor.

Antes de iniciar el stack, prepara y selecciona la release del consumidor. Omnitron
verifica el payload instalado y monta su directorio en modo de solo lectura en `target`.
El diagnóstico del stack en la CLI y en Console indica la aplicación, el servicio y el destino
que aún esperan selección. La topología puede mostrar el servicio declarado antes de que su
artefacto esté instalado.

### Leer el origen de la aplicación en ejecución {#read-the-executing-applications-origin}

Una aplicación empaquetada puede usar el punto de entrada público `@omnitron-dev/omnitron/runtime`
para asociar su salida duradera con los bytes admitidos para su lanzamiento. El arranque normal
de Omnitron proporciona `RUNTIME_CONTEXT` mediante la inyección de dependencias de Titan antes
de que se inicialicen los proveedores tempranos (*eager providers*). Esto no añade una dependencia
de Omnitron en el propio Titan.

`InstalledRuntimeContext` tiene dos estados explícitos:

| Estado | Significado | Comportamiento de la aplicación |
| --- | --- | --- |
| `verified` | La entrada compilada, el payload instalado, el enlace del SDK, el ejecutable de Node y las opciones permitidas coinciden con el recibo privado de instalación. | Registra la identidad del productor y del consumidor junto con la nueva salida. |
| `unavailable` | El entorno de desarrollo o una instalación heredada no tiene un contrato de origen compatible. | Informa procedencia desconocida o rechaza una operación que la requiera. |

Los metadatos malformados, un payload modificado o un entorno de ejecución no coincidente lanzan
`RuntimeOriginVerificationError`. Estos fallos nunca se convierten en un contexto no disponible
(`unavailable`). Los procesos hijos verificados del arranque deben cargar módulos compilados desde
la misma instalación comprobada. El desarrollo sobre el árbol de trabajo conserva su ruta de
carga habitual.

El contexto verificado contiene `producer` (`ArtifactIdentity`), `consumer`, `entry`,
`payloadSha256`, `executableSha256` y `observedAt`. Los artefactos importados conservan la
release, el manifiesto, el archivo, el commit del proyecto y el commit del SDK del productor
original. El consumidor registra por separado la release seleccionada y el alias de la
aplicación. La preparación local y la generación de recibos remotos utilizan el mismo mapeo de
origen. Cuando un propietario compatible verifica un enlace de consumidor, la CLI y Console
agrupan sus aplicaciones bajo esa release seleccionada y conservan cada productor original en la
evidencia expandida. Por lo tanto, distintos productores dentro de una misma release de consumidor
no se confunden con despliegues en conflicto. La evidencia de consumidor ausente o malformada
nunca se convierte en una selección confirmada; los recibos de lanzamiento heredados mantienen su
significado original.
Las importaciones remotas siguen sujetas a las restricciones de despliegue descritas anteriormente.

`ownerAttestation` es explícitamente `null`: la verificación del payload en el inicio no es un
recibo de lanzamiento del propietario del proceso ni una verificación continua de la memoria en
ejecución. Un propietario más antiguo puede ejecutar la aplicación mientras su identidad de
lanzamiento permanece sin reportarse. El SDK de la aplicación no puede añadir capacidades de
propietario no soportadas.

Para un script compilado independiente, llama a `verifyInstalledRuntime(new URL(import.meta.url))`
antes de comenzar el trabajo. Esto verifica la entrada real del script; las variables de entorno,
el HEAD de Git de una copia de código fuente y la versión de un paquete no son sustitutos.
Los DTO de navegador pueden usar `ArtifactIdentity`, `assertArtifactIdentity` y
`parseArtifactIdentity` desde `@omnitron-dev/omnitron/runtime/identity` sin importar APIs del
sistema de archivos ni de procesos. El análisis (*parsing*) valida los seis campos de identidad;
no admite un artefacto ni demuestra que quien realiza la llamada proporcionó metadatos verídicos.

Para un recolector de datos, confirma una sesión de ingesta con este contexto antes de abrir
un flujo (*stream*) externo y preserva esa identidad de sesión durante el procesamiento posterior.
No reetiquetes filas históricas ni mensajes de otro productor con el tiempo de ejecución del
agregador actual. Mantén explícita la evidencia histórica ausente.

### Empaquetar una release específica del proyecto {#package-a-project-specific-release}

Usa el punto de entrada sin interfaz gráfica `@omnitron-dev/omnitron/release-archive` cuando un
proyecto añada su propio manifiesto firmado o artefactos nativos. Llena un directorio de
preparación limpio con los archivos aprobados y luego genera los hashes antes de añadir tu manifiesto.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` rechaza los enlaces simbólicos (*symlinks*). El escritor de archivos también
admite enlaces relativos internos para grafos de dependencias, ordena las entradas, conserva los
bits de ejecución y elimina las marcas de tiempo del sistema de archivos. La creación exclusiva
protege una release existente cuando dos compiladores finalizan al mismo tiempo.

## Compilar e inspeccionar {#build-and-inspect}

Registra el proyecto y confirma su `pnpm-lock.yaml` en Git. El commit de proyecto
seleccionado determina cómo obtiene el controlador el framework.

- **Registro de paquetes.** Declara `@omnitron-dev/omnitron` en un importador del espacio
  de trabajo. El controlador resuelve la configuración del registro del proyecto, comprueba
  los archivos originales frente a los resúmenes SHA-512 del archivo de bloqueo, verifica
  su commit de origen común y comprueba los archivos de paquete instalados. No es
  necesario contar con una copia de trabajo hermana de Omnitron. Los archivos deben
  contener un `gitHead` completo; los paquetes más antiguos sin esa evidencia no pueden
  establecer su commit del framework. Las credenciales del registro pertenecen a la
  configuración del gestor de paquetes, no al manifiesto de lanzamiento.
- **Archivos del framework confirmados en Git.** Un espacio de trabajo puede fijar
  archivos tar locales del framework en Git. Proporciona el commit de origen exacto con
  `--omni-commit <sha>`. El compilador de lanzamientos compila de forma independiente ese
  commit desde el origen seleccionado, compara el contenido de los paquetes con los
  archivos, comprueba sus resúmenes SHA-512 en el archivo de bloqueo y verifica los
  archivos de paquete instalados. No es obligatorio ningún proveedor de alojamiento ni
  nombre de rama. Un manifiesto escrito por el proyecto consumidor no puede establecer
  el origen del paquete por sí solo.
- **Copia de trabajo enlazada.** Para el desarrollo del framework, apunta los enlaces
  del espacio de trabajo a una única copia de trabajo de Omnitron. El controlador compila
  los paquetes enlazados desde su clon limpio. Mezclar paquetes del framework enlazados y
  del registro hace que la compilación falle.

### Leer el resultado de la compilación {#read-the-build-result}

Un manifiesto conservado significa que el empaquetado finalizó; no significa que el
lanzamiento haya superado sus comprobaciones. La CLI y Console interpretan los mismos
resultados registrados de puertas y artefactos. `release build` sale con código **0**
únicamente cuando todas las comprobaciones registradas se superaron y ningún artefacto
falló, **1** si falló una comprobación o un artefacto, y **2** cuando las comprobaciones
están ausentes o inconclusas (incluidos `--skip-gates`, tiempos de espera agotados y
comprobaciones terminadas forzosamente). Un fallo tiene prioridad sobre las
comprobaciones inconclusas. Las señales y las excepciones anteriores de compilación
conservan sus códigos de salida distintos de cero habituales.

Console marca una compilación fallida como con error, muestra el motivo específico de la
puerta o del artefacto y conserva su ID de lanzamiento, manifiesto, registros y
resultados individuales para el diagnóstico. Que las comprobaciones de compilación sean
exitosas no autoriza el despliegue: la admisión de destino, origen, entorno de ejecución,
rol y ciclo de vida sigue ejecutándose al seleccionar el lanzamiento.

### Elegir un origen del SDK {#choose-an-sdk-source}

La ubicación del repositorio y la confianza son aspectos independientes. Omnitron utiliza
Git en lugar de la API de un proveedor de alojamiento para inspeccionar el historial del
código fuente. GitHub, GitLab, servidores privados, réplicas y repositorios locales usan
el mismo contrato. El repositorio del paquete oficial es un valor predeterminado
proporcionado por sus metadatos, no un requisito de la plataforma.

Mantén los valores predeterminados del proyecto junto a sus puertas de lanzamiento
existentes en el `package.json` del espacio de trabajo:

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

`repository` selecciona el origen real del SDK. `ref` es opcional: un valor completo de
`refs/heads/...` exige que el commit exacto pertenezca a esa rama; un valor completo de
`refs/tags/...` exige que coincida con esa etiqueta. Omitirlo no implica `main`. La
configuración se lee desde el commit de proyecto seleccionado. La selección sigue un
único orden: una invalidación de compilación, el campo `omnitron.framework` confirmado
en Git y, por último, los metadatos de repositorio del paquete del framework bloqueado.
Los paquetes heredados sin metadatos de repositorio usan el repositorio declarado del
paquete compilador. El desarrollo enlazado usa su copia de trabajo enlazada a menos que
se seleccione un origen explícito. Una configuración explícita no válida falla en lugar
de seleccionar otro origen de forma silenciosa.

Una invalidación deliberada por compilación sustituye esa selección:

A través de Console o RPC, seleccionar otro repositorio del SDK o proporcionar cualquier
invalidación de entorno no vacía requiere una sesión de administrador activa y una
intención de auditoría duradera antes de que comience la compilación. Los scripts de
origen y los ajustes de entorno para Git, gestores de paquetes o intérpretes pueden
ejecutar código como el usuario del sistema operativo del controlador. La auditoría
registra los nombres de las variables de entorno, nunca sus valores. Un objeto de
entorno vacío no constituye una invalidación. Los operadores pueden seguir compilando
proyectos registrados usando la configuración de origen confirmada en Git y el entorno
actual del controlador. La CLI local opera con el acceso existente del usuario del
sistema operativo que la invoca; la validación del entorno sigue aplicándose.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Las integraciones y los formularios del navegador pueden validar la misma solicitud con
la función pura `parseFrameworkSource` de `@omnitron-dev/omnitron/release-source`.
Devuelve el contrato `FrameworkSource` y rechaza campos desconocidos, referencias
ambiguas y credenciales; no descarga código ni otorga permiso para compilar.

El cuadro de diálogo de compilación de Console expone las mismas opciones en
**SDK source**. Las compilaciones ordinarias no necesitan campos adicionales. La CLI y
Console informan del repositorio seleccionado, la referencia y el commit exacto en el
progreso de la compilación. Las invalidaciones se registran con la solicitud de
compilación, y el manifiesto resultante conserva el repositorio resuelto, el commit exacto
y cualquier referencia requerida. Console deshabilita las invalidaciones si no hay acceso
de administrador activo o cuando un controlador más antiguo no informa compatibilidad;
esos controladores conservan su comportamiento previo de selección de origen.
Las credenciales deben permanecer en el agente SSH de Git o en el asistente de
credenciales; las URL que contienen contraseñas o tokens HTTP se rechazan antes de
registrar la solicitud.

Las descargas del registro utilizan la configuración, autenticación y cliente HTTP
propios de pnpm. El espacio de trabajo limpio seleccionado aporta `pnpm-workspace.yaml`
y `.npmrc`; la configuración del usuario aporta las credenciales, incluidos los comandos
`tokenHelper` exclusivos del usuario. Los registros por ámbito, TLS y las opciones de
proxy siguen la misma precedencia que la instalación congelada. La verificación de
descargas nunca ejecuta hooks del ciclo de vida del paquete ni de `.pnpmfile`. Los bytes
comprimidos originales deben coincidir con el SHA-512 confirmado antes de que su
contenido pueda establecer la identidad del paquete.

Ejecuta el controlador en un entorno normal sin redirecciones de repositorio u objetos
de Git como `GIT_DIR` o `GIT_OBJECT_DIRECTORY`. La verificación de origen rechaza estas
invalidaciones porque pueden cambiar qué repositorio se inspecciona. El ejecutor de
lanzamientos hereda las claves del entorno ambiental. Una solicitud interna del registro
que requiera eliminar una clave se rechaza antes de iniciar un worker; un entorno
parcial no se trata como un entorno de proceso aislado. Los asistentes de credenciales de
Git y la configuración de SSH siguen estando disponibles.

### Compilar desde orígenes locales {#build-from-local-sources}

La copia de trabajo de Git local del proyecto registrado proporciona su commit
seleccionado; no se requiere un servicio de alojamiento de proyectos accesible para
clonar esas entradas locales. Usa explícitamente un repositorio del SDK local cuando su
commit solo esté disponible en la máquina de compilación:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

El compilador sigue creando clones limpios, realiza la instalación congelada y las
puertas declaradas, y verifica el contenido de los archivos. Se requieren dependencias
preparadas o un registro accesible; elegir Git local no hace que los paquetes faltantes
estén disponibles. Para una compilación completamente sin conexión, prepara primero esas
dependencias y cualquier fixture de las puertas.

La publicación del código fuente es una observación independiente en tiempo de
compilación. Un repositorio local puede ser una entrada de compilación válida sin estar
publicado de forma remota. Un fallo de red o una ascendencia no disponible figura como
**no verificado**, no como prueba de que un commit no está publicado. Las ramas de
seguimiento remoto en caché por sí solas no demuestran la publicación. La política
`release.requireOnRemote` de la pila decide si se requiere una publicación remota
confirmada para el despliegue. Cuando se omite o es `false`, la publicación no es un
requisito previo; aun así, un lanzamiento debe cumplir todos los demás requisitos. Un
valor explícito `true` sigue aplicándose, incluso para los productores importados. Las
invalidaciones de origen no omiten las puertas, las comprobaciones de suma de
verificación ni esa política. Estos estados nunca indican dónde se está ejecutando una
aplicación. El uso sin conexión también requiere que los orígenes seleccionados, las
dependencias y las puertas declaradas estén disponibles en ese entorno.

En Console, **Releases → Built with** y el comando de la CLI `omnitron release show`
identifican el origen del framework y el recuento de paquetes. Usa `--json` en la CLI
para inspeccionar las versiones de npm registradas y los resúmenes de integridad. En una
pila remota, un lanzamiento de registro requiere un propietario de ejecución verificado y
un destino Node compatible. Su SDK de aplicación sigue siendo el grafo empaquetado exacto
identificado por el productor; no tiene que compartir el commit del SDK del propietario.
Una actualización del backend por sí sola puede dejar a un propietario más antiguo a
cargo de las aplicaciones.

La admisión de lanzamientos obtiene evidencia nativa a través de las mismas credenciales
SSH registradas, verificación de host y punto de conexión privado de Netron que la
instalación. No infiere la compatibilidad a partir de la versión pública del demonio ni
exige que una aplicación use el SDK del controlador. La sonda actual de propietario
gestionado remoto es compatible con instalaciones systemd de Linux; la instalación local
verifica su propietario residente y su ejecutable nativo en el host local. Un cambio de
propietario o de concesión del controlador invalida la prueba. Un propietario no
disponible, un destino incompleto o un demonio acoplado producen un rechazo antes de
cualquier migración o reinicio de la aplicación. Repara la condición indicada y repite
la comprobación del lanzamiento; cambiar una marca de compilación no establece
compatibilidad.

Fija `--project-commit` para reproducir una compilación. Para orígenes enlazados,
`--omni-commit` selecciona una revisión. Para paquetes del registro, comprueba el
commit exacto ya fijado por sus archivos.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` incluye el paquete estático para el entorno de puerta de enlace de
esa pila. El despliegue conserva los directorios de compilación montados por puertas de
enlace en ejecución y detenidas, incluidas puertas de enlace más antiguas que montan
una compilación directamente. Un enlace `current-<project>-<stack>` faltante no
identifica otra compilación: el montaje original permanece protegido frente a la
limpieza de retención. Las pestañas del navegador existentes mantienen acceso a sus
activos con hash de contenido cuando se publica una compilación más reciente.

`--keep-source` conserva los clones de compilación tras completarse con éxito.
`--skip-gates` registra las puertas como no ejecutadas; no produce un lanzamiento
verificado adecuado para una pila que requiera esas puertas.

Para ejecutar las comprobaciones existentes del espacio de trabajo como puertas de
lanzamiento, declara los nombres de sus scripts en el `package.json` del espacio de
trabajo. Por ejemplo, establece
`"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`
cuando existan ambos scripts. Cada uno se ejecuta mediante `pnpm run` en orden con un
límite de tiempo por puerta (`1..1440` minutos enteros; las puertas no listadas tienen
un valor predeterminado de `120` minutos y cada `GateOutcome` registra `timeoutMs`). Los
nombres de puerta desconocidos o los tiempos de espera fuera de rango hacen que fallen
tanto la vista previa como la compilación, y el compilador vuelve a verificar la política
de puertas fijada en Git y los cuerpos de los scripts antes de cada puerta. Un script
fallido o interrumpido deja cada puerta posterior marcada como `not-run`. Usa una única
definición de puertas por espacio de trabajo. Un proyecto que proporcione tanto esta
lista (o `gateTimeoutMinutes`) como `scripts/gates.mjs` falla la validación.

Lee los resultados de las puertas y la lista de artefactos antes del despliegue. El
manifiesto describe lo que se compiló; el registro de auditoría del demonio describe qué
lanzamiento adoptó una pila.

## Comprender qué se compila y qué está en ejecución {#understand-what-is-built-and-what-is-running}

Un proyecto posee múltiples stacks. Una release es una compilación almacenada que puede desplegarse en varios stacks; compilarla o descargarla no inicia ninguna aplicación. Mantenga estas observaciones separadas:

| Evidencia | Qué establece |
| --- | --- |
| Manifiesto de release | Commits de origen, compuertas de compilación y artefactos empaquetados |
| Inventario actual del stack | Estado observado de los procesos, recuentos de aplicaciones y accesibilidad de los nodos |
| Último despliegue registrado | El registro de auditoría `stack.start` más reciente para ese stack |
| Atestación | Qué midieron las sondas, en qué stack y en qué momento |
| Instantánea de publicación en Git | El resultado registrado de publicación del código fuente en el momento de la compilación; las nuevas compilaciones consultan el origen declarado |

En Console, seleccione el proyecto y abra **Releases**. **Deployment state** lista sus stacks, ubicación, recuentos de aplicaciones en ejecución/configuradas y el último despliegue registrado. La misma vista aparece en los detalles de la release y del stack. Los enlaces de stack y release conectan estas vistas. La lista de artefactos contabiliza el almacenamiento en el controlador, dentro del filtro de proyecto seleccionado. No es un recuento de despliegues activos. **High host load** registra que el promedio de carga de cinco minutos de un host de compilación superó su número de núcleos de CPU cuando finalizaron las comprobaciones; los resultados de las compuertas permanecen separados.

Por ejemplo, `dev: stopped, Apps 0/6` y `test: running, Apps 6/6` describen dos stacks configurados en los que solo el stack remoto está en ejecución. Una release histórica junto a `test` no demuestra que esos procesos sigan usando esa compilación tras actualizaciones posteriores. Los propietarios actualizados reportan recibos de lanzamiento verificados: el ID de release, el SHA-256 del manifiesto original, el SHA-256 del artefacto, el ID de lanzamiento y la hora de verificación viajan con cada observación de proceso. Console muestra **Launch release verified** solo cuando cada aplicación en ejecución observada cuenta con evidencia de lanzamiento completa y coherente. Los pares faltantes, los propietarios heredados, los manifiestos en conflicto y las releases mixtas permanecen explícitos. Un recibo identifica el artefacto admitido en el lanzamiento; no inspecciona de forma continua el código ya cargado en memoria. Nunca infiera la identidad de lanzamiento a partir del último registro de auditoría, un nombre de directorio o un marcador de caché de compilación. Un nodo inaccesible o una solicitud de inventario fallida permanece en estado desconocido, no detenido ni vacío. Los recibos de lanzamiento confían en el nodo, su propietario de proceso y el sistema de archivos local; no son atestaciones remotas firmadas contra un host comprometido ni contra otro proceso con los mismos privilegios de usuario del sistema operativo.

El propietario también reporta la `generation` actual de la aplicación, de forma independiente del `launchId` de su recibo. El lector compartido requiere que estos coincidan cuando el propietario suministra una generación. Esto cubre trabajadores en hilos, grupos de procesos y aplicaciones solo de trabajadores que no tienen un único PID principal; `pid: null` no significa que dicha aplicación se haya detenido. Un reemplazo de proceso hijo invalida el recibo actual. Para las aplicaciones instaladas, el reemplazo automático repite la verificación original del ejecutable y del entorno del cargador antes de iniciar el proceso. Una vez que la membresía se estabiliza, el propietario comprueba de nuevo la release instalada y confirma únicamente los hijos exactos y activos del supervisor y los trabajadores del grupo observados durante esa comprobación. Un archivo modificado, una admisión fallida, un trabajador faltante o una detención concurrente mantiene el motivo explícitamente como **unreported**. Por lo tanto, el reciclaje normal de trabajadores puede recuperar un recibo verificado sin reiniciar toda la aplicación. Un redimensionamiento completado parcialmente puede confirmar los miembros reales; la disponibilidad y el número de trabajadores solicitado siguen siendo observaciones separadas.

Una generación obsoleta o malformada no puede rescatarse mediante un PID positivo. Los propietarios más antiguos sin generación conservan su lectura basada en PID; las aplicaciones sin un PID principal permanecen como **unreported** hasta que un propietario actualizado pueda observar su lanzamiento. Una actualización del backend por sí sola no puede inventar esta evidencia faltante. Para los stacks distribuidos, cada réplica física lleva su propia generación y recibo; una fila agregada nunca sustituye a una réplica no disponible.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Este comando de solo lectura utiliza el mismo modelo que Console. El código de salida `0` significa que las observaciones disponibles resuelven el informe; `2` significa evidencia incompleta, incluida una release actual no reportada o un historial/inventario no disponible; `1` significa fallo del comando. La salida JSON separa `inventory`, `history` y `runningRelease` por stack. Los formatos JSON anteriores de `list` y `show` conservan `deployedOn` por compatibilidad e identifican su significado con `deploymentEvidence: "audit-history"`.

Cuando falta evidencia de lanzamiento o una instalación puede haber cambiado, utilice **Inspect installed files** en la fila de Deployment state del stack, o `--inspect-installed` en la CLI. Esta es una operación explícita de solo lectura disponible para los visualizadores; nunca se ejecuta durante el sondeo de estado y nunca reinicia aplicaciones. El nodo vincula su lectura a observaciones recientes del propietario sobre el proceso, la hora de inicio y el punto de entrada, y luego calcula el hash de los archivos retenidos y del arranque actual. El controlador compara el SHA-256 del archivo **y el recuento de bytes** con cada manifiesto de proyecto coincidente.

El resultado separa una release base retenida de las modificaciones instaladas. Un arranque modificado o una compilación de framework reportada diferente es **modified**. Los artefactos reutilizados pueden coincidir con varias releases: todos los candidatos permanecen visibles como ambiguos. En instalaciones congeladas, `InstalledArtifactObservation` también puede incluir hasta dos `retentionPins` (`{ releaseId, manifestSha256 }` del recibo privado v2, borrados en `changed-during-inspection`) únicamente como indicios positivos de retención; nunca como prueba del código cargado ni como permiso para eliminar releases sin fijar. Un arranque coincidente es solo una comprobación parcial de la instalación; no se han verificado otros archivos ni la memoria cargada. Las observaciones en disco nunca crean recibos de lanzamiento. Los archivos faltantes, los backends de nodo no compatibles, las marcas de compilación no disponibles, los errores de catálogo y los cambios durante la inspección permanecen explícitos, en lugar de convertirse en una coincidencia falsa. La salida JSON añade una colección `installed` separada sin modificar `runningRelease`; las modificaciones, la ambigüedad o una inspección incompleta también terminan con código `2`.

La inspección está acotada: un escaneo por nodo, como máximo 32 manejadores de aplicación, ocho archivos por instalación, 512 MiB por archivo y 2 GiB de entrada de archivo por nodo. Los subprocesos de archivo tienen un límite de diez segundos y salida acotada; el trabajo en disco del nodo tiene un límite de 45 segundos. Un stack inspecciona como máximo 16 nodos con cuatro solicitudes concurrentes e informa de cualquier nodo excluido por el presupuesto de tiempo. Las instalaciones más grandes o las fuentes faltantes requieren una investigación de integridad separada. No se aceptan rutas de archivos, variables de entorno ni contenidos de archivos desde el visualizador.

La etiqueta neutral **History: test** indica un despliegue registrado. **Git: publication recorded** significa que el manifiesto registró un resultado positivo de publicación del código fuente. **Git: unpublished source** significa que registró un resultado negativo, incluida una fuente explícitamente local. **Git: unverified** significa que el compilador no pudo establecer la publicación. Estas etiquetas describen evidencia del código fuente, no la ejecución en localhost, el estado de carga al almacén de artefactos ni la disponibilidad actual de un servidor Git.

Las nuevas compilaciones consultan las ramas y etiquetas actuales del origen declarado. Las referencias remotas en caché por sí solas no pueden establecer la publicación. Los manifiestos más antiguos conservan la observación más débil de seguimiento remoto realizada por su compilador; actualizar Console no refuerza ni reescribe esos recibos. Vuelva a compilar para obtener la nueva observación. La política de stack existente `requireOnRemote` continúa evaluando el resultado registrado para que una actualización no invalide silenciosamente las releases fijadas ni la reversión.

Las configuraciones importadas conservan su espacio de nombres de tiempo de ejecución. El estado del despliegue une ese espacio de nombres al proyecto/stack canónico y elige el registro más reciente. Los registros en conflicto o las marcas de tiempo no válidas permanecen como incertidumbre explícita; no se necesita ningún registro de proyecto adicional.

El punto de entrada apto para navegadores `@omnitron-dev/omnitron/release-reading` exporta `isGitOid`, `readReleaseDeploymentState`, `stackDeploymentHistory` y `readSourcePublication` para otros clientes. Compone las APIs de stack y auditoría existentes sin aprovisionar, iniciar, detener ni desplegar nada; `preparationFromRun` y `deploymentConfirmed` rechazan ejecuciones de emisor o despliegue cuyos pasos reporten `remoteOutcome === 'unconfirmed'`.

## Identidad de dependencias {#dependency-identity}

Para el desarrollo local con el SDK, ejecute `omnitron sdk init` para instalar o actualizar el hook de pnpm gestionado. Las anulaciones relativas `file:` y `link:` se resuelven desde el espacio de trabajo consumidor en el perfil de desarrollo, incluidas las dependencias transitivas. Use `omnitron sdk registry` para paquetes publicados o `omnitron sdk vendored` para archivos confirmados en el repositorio.

El paquete local incluye paquetes del espacio de trabajo y anulaciones locales de archivos `file:`. Consulta a pnpm las anulaciones efectivas, valida el nombre del paquete de cada archivo y registra su versión y SHA-256 en `BUNDLE.json`. El destino instala esos mismos bytes. Un archivo faltante o un archivo fuera de su espacio de trabajo de origen hace fallar la compilación en lugar de seleccionar silenciosamente el paquete publicado. La copia se verifica nuevamente antes de completar el paquete; cambiar un archivo durante el empaquetado hace fallar la compilación. El contenido del archivo, la configuración de resolución y los archivos lockfile también participan en la caché de compilación de la aplicación, incluidos los reemplazos con la misma versión.

Las dependencias directas y las dependencias opcionales utilizan la misma anulación que los consumidores transitivos. También se conservan las anulaciones de versión del registro. Los binarios específicos de la plataforma se instalan en el destino; un árbol `node_modules` de macOS nunca se copia a Linux. Después de publicar una dependencia en npm, actualice su versión y lockfile, elimine su anulación de archivo local y verifique una instalación limpia antes del despliegue.

### Verificar una dependencia desde el registro {#promoting-a-dependency-from-npm}

Para una release coordinada de Xec o Kysera, compare cada versión exacta con el SHA-512 guardado del publicador. Una carga aceptada, una etiqueta de distribución y un tarball descargable pueden volverse visibles en momentos diferentes. Descargue por nombre de paquete y versión exacta desde una caché nueva para usar el mismo índice que una instalación. Si esta lectura devuelve `ETARGET` después de que npm aceptó la carga, conserve el recibo original y reintente la lectura a medida que se actualiza el índice del registro.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Compare el SHA-512 de los bytes descargados tanto con la integridad del registro como con el recibo de preparación (Omnitron 0.4.49 fija Xec `0.13.11` y Kysera `0.10.8`). Una vez que todo el lote coincida, actualice los manifiestos y el lockfile juntos. Mantenga cualquier excepción de antigüedad mínima de release limitada a una versión de paquete exacta y verificada. Ejecute dos compilaciones desde copias limpias separadas con el mismo ejecutable de Node, versión de pnpm y destino. Compare el runtime, los archivos de aplicación y los recursos estáticos, y luego pruebe la admisión de los archivos resultantes contra el runtime de destino. Los registros de release activos continúan haciendo referencia a sus resúmenes originales.

### Seguir una transferencia remota {#following-a-remote-transfer}

Abra **Deployments** en el espacio de trabajo del proyecto o ejecute `omnitron --json stack progress <project> [stack]`. Cada inicio remoto de stack asigna un ID de operación al aprovisionamiento y la entrega en todos sus nodos. Expanda **Transfer details** para copiar ese ID, la marca de tiempo o la release seleccionada. Dos stacks que comparten un host y un nombre de aplicación tienen observaciones separadas. El último informe para cada stack, nodo y aplicación se mantiene en la memoria del controlador. Un controlador anterior puede suministrar informes sin identidad de espacio de trabajo. Console los mantiene detrás de un control explícito. Use **Audit** para los inicios registrados y **Releases** para la evidencia de qué artefacto cargó un proceso.

## Validar checkouts de código fuente enlazados {#validate-linked-source-checkouts}

Las aplicaciones en desarrollo pueden compartir un checkout hermano de Omnitron. El
compilador de releases reproduce esa estructura relativa con clones limpios de commits
fijados. Las herramientas de la aplicación pueden usar la misma validación mediante el
punto de entrada exclusivo de Node `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

El planificador rechaza múltiples raíces de código fuente externas, destinos fuera del
espacio de trabajo y estructuras que salgan del directorio de compilación aislado. Las
herramientas también deben comprobar que existen los enlaces instalados y los manifiestos
de los paquetes. Las dependencias publicadas no necesitan una estructura de checkout
hermano. No reemplaces esta validación por un recuento permitido de enlaces: añadir un
módulo del framework no cambia si una estructura es reproducible.

Al verificar un lockfile predecesor parcheado durante una primera transición de registro
con ámbito, `@omnitron-dev/omnitron/source-layout` también exporta
`previousPrismLayout(lockfile, selector, digest)` (que requiere un selector exacto
`'@omnitron-dev/prism@<semver>'` y un resumen SHA-256 de 64 caracteres hexadecimales que
coincida con `patchedDependencies` del lockfile y con el `patch_hash` de cada instantánea
de Prism). `readReleaseGraph` y `readFrameworkLayout` siguen rechazando todos los parches
locales de `@omnitron-dev/*` en las releases candidatas.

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

Una atestación registra lo que las sondas midieron sobre una release en un stack
determinado. El éxito de la compilación por sí solo no garantiza que la aplicación
desplegada funcione.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` prepara las propias sondas de la release en el nodo del stack y las ejecuta
bajo su concesión de despliegue. El proyecto proporciona su implementación de sondas. El
daemon registra los resultados y la procedencia de las fuentes de las sondas.

Para enviar en su lugar un resultado ya recopilado:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Usa un único modo de entrada: `--on-node` o `--from`. El daemon comprueba la vigencia de
la atestación frente al historial de despliegues. Un fallo de sonda registrado sigue
siendo un fallo; almacenar el resultado no lo convierte en una puerta aprobada.

## Mover una release entre máquinas {#move-a-release-between-machines}

Configura `releaseStore` en la configuración del daemon y guarda su credencial en el
almacén de secretos (vault). Los comandos de transferencia utilizan el almacén de
artefactos:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Una descarga (`pull`) comprueba la release recibida antes de dejarla disponible
localmente. `--root <dir>` cambia la raíz local de releases. `push --repair` reescribe
objetos cuando se detecta que un almacén está dañado; es una operación de reparación
explícita.

### S3 privado en un nodo de compilación {#private-s3-on-a-build-node}

Un único bucket de S3 puede dar servicio a compiladores en distintas máquinas. Usa su
endpoint HTTPS cuando los compiladores puedan alcanzarlo directamente. Para un servicio
MinIO enlazado a loopback, configura el compilador en el host de almacenamiento con su
endpoint local. En otros compiladores, añade una ruta SSH al mismo bucket en la
configuración del daemon. Omnitron usa Xec para abrir un socket de reenvío privado para
cada transferencia. La CLI, los trabajos de compilación y Console utilizan la misma
configuración.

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

La cuenta de servicio SSH solo necesita reenvío local hacia la dirección loopback numérica
y el puerto declarados. Restringe su clave a ese destino. Mantén deshabilitadas las
sesiones de shell, el reenvío de agente, los PTY y el reenvío remoto. Una clave privada
cifrada puede indicar una entrada del almacén de secretos en `ssh.passphrase`. Antes de
habilitar la ruta, verifica la huella del servidor SSH mediante el registro del nodo u
otro canal de confianza. La clave de S3 controla el acceso de forma independiente. Limita
un escritor a los objetos de su proyecto y concede a los lectores únicamente el acceso
necesario para obtener releases verificadas.

Ejecuta `omnitron release preflight` o abre **Releases → Compilar una release** para ver
el destino configurado. Esta inspección lee la configuración. Confirma la entrega real
publicando una release comprobada, descargándola en otro host y comparando el SHA-256 del
índice. Una ruta SSH cerrada aborta la transferencia. Repetir la operación comprueba el
índice de S3. Los endpoints de loopback en distintas máquinas apuntan a servicios
separados a menos que la ruta esté configurada. Actualiza todos los clientes
participantes antes de introducir la configuración SSH opcional o escribir índices de
formato 2 en un bucket compartido.

Para un almacén compartido, emite credenciales independientes de escritura para el prefijo
de cada proyecto y credenciales de solo lectura para sus consumidores. Concede a los
escritores operaciones PUT y GET condicionales sobre los objetos de su proyecto. Mantén la
identidad administrativa en el host de almacenamiento. Valida el acceso con una release
sintética antes de asignar un perfil de trabajo. Un lector debe fallar al escribir, un
compilador debe fallar al escribir en el prefijo de otro proyecto y una petición GET
anónima de un índice conocido debe fallar. Compara el resumen real del índice y los bytes
del archivo tras una descarga en cada host participante y después de una transferencia
interrumpida.

Una cuenta de OpenSSH dedicada exclusivamente a reenvío puede usar
`AuthenticationMethods publickey`, `AllowTcpForwarding local`,
`PermitOpen 127.0.0.1:<s3-port>` y `MaxSessions 0`. Deshabilita el reenvío de sockets
Unix, el reenvío inverso, el reenvío de agente, X11 y la asignación de PTY para esta
cuenta. Emite una clave independiente por nodo y haz que las claves públicas autorizadas
sean legibles por la cuenta. Confirma la política efectiva de `sshd -T -C` y prueba un
destino permitido y uno rechazado. Guarda las credenciales SSH y las credenciales S3 en
los almacenes de secretos de sus respectivos nodos.

Comprueba el soporte de seguridad del servidor S3 así como su compatibilidad con
escrituras condicionales. La imagen archivada de MinIO Community de septiembre de 2025
acepta escrituras falsificadas con tráiler sin firmar bajo las condiciones documentadas en
el aviso del proveedor. Un bucket aislado y una red privada no verifican la firma de una
petición. [Aviso de seguridad de MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Conservar artefactos recuperables {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Sin `--yes`, `prune` informa de lo que eliminaría. Mediante RPC (`OmnitronRelease.prune`)
y en Console **Releases → Podar**, la eliminación requiere el resumen `review`
hexadecimal de 64 caracteres devuelto por la vista previa (el parámetro heredado
`apply: true` se rechaza) y admite ámbito por proyecto. La poda aplicada protege las
releases nombradas por los últimos registros de despliegue y las selecciones activas de
stack (`selectedRelease`, `launchConfirmation`,
`deploymentOperation.release`/`rollbackRelease`, y la evidencia de trabajadores o
consumidores). Si ese historial no está disponible o una release registrada carece de
identidad, la poda aplicada normal se rechaza. Esta protección no atesta la identidad
actual del proceso; conserva explícitamente los artefactos de recuperación e investiga
los despliegues fuera de banda antes de eliminar.

Conservar un artefacto es solo una parte de la recuperación. Una aplicación anterior
debe seguir siendo compatible con el esquema actual. Consulta
[Preparación para producción](../deployment/production-readiness.md).

### Retiro de archivos tras la confirmación {#post-confirmation-archive-retirement}

En el almacén de releases privado del daemon por defecto del controlador (omitido siempre
que `OMNITRON_RELEASES_DIR` esté definido, haya compilaciones en ejecución o en cola, la
auditoría no esté disponible o cualquier stack tenga operaciones sin terminar, evidencia de
ubicación incompleta o releases de aplicación sin confirmar), un nuevo despliegue
confirmado o traspaso retira automáticamente los archivos de aplicación obsoletos sin
referencias:

- **Conjuntos protegidos:** conserva las 5 compilaciones completas más recientes por
  proyecto físico (identidad `project` + `omni`), selecciones activas de stack,
  confirmaciones de lanzamiento, objetivos de despliegue activos y releases de rollback,
  releases de trabajadores/consumidores, cadenas de productores importadas, checkouts con
  `src/` y transferencias `files:job:*` activas.
- **Liberación de concesiones consumidas:** libera una concesión de publicación de Files
  consumida únicamente tras recorrer una cadena de despliegue confirmada e ininterrumpida
  de al menos dos reemplazos confirmados (`depth >= 2`, preservando el rollback) y
  verificar el único trabajo de transferencia completado frente al inodo físico del
  directorio de la release.
- **Desvinculación atómica y recuperación en destinatarios:** bajo el bloqueo de escritura
  de SQLite, vuelve a comprobar la propiedad, renombra atómicamente `<release>/artifacts`
  a `<release>/.retired-artifacts` y desenlaza únicamente archivos `.tar.gz` verificados
  (aislando los archivos dañados o incompletos en lugar de borrar bytes no verificados).
  El directorio de la release, las rutas de puerta de enlace `statics/`, `manifest.json` y
  los registros de preparación permanecen intactos, los árboles de trabajadores
  instalados no se tocan, las releases retiradas desaparecen de los listados desplegables
  (`loadRelease` rechaza con `'The release archives have been retired'`) y el resultado se
  audita como `release.retention.archived` o `release.retention.deferred`. Después de que
  una promoción confirmada del controlador retire localmente un archivo obsoleto, el
  controlador también notifica a los esclavos receptores inactivos mediante
  `OmnitronFileNode.confirmArchiveRetirement` (cuando `OMNITRON_RELEASES_DIR` no está
  definido) para desvincular y eliminar de forma segura los archivos de release obsoletos
  verificados y los árboles de instalación cuya detención esté demostrada mediante
  recorridos de descriptores `O_NOFOLLOW` (auditando
  `release.retention.recipient-archived` o `release.retention.recipient-deferred`),
  volviendo a revisar hasta 4 limpiezas diferidas más antiguas en lanzamientos confirmados
  posteriores.

## Integración de herramientas del proyecto {#project-tool-integration}

Las sondas específicas de la aplicación y las herramientas de cuentas pertenecen al
repositorio de la aplicación. Omnitron proporciona el transporte de nodos, la
coordinación de despliegues y las direcciones de contenedores.

El entorno de contenedores usa `<PROJECT>_PG_CONTAINER`, `<PROJECT>_REDIS_CONTAINER` y
`<PROJECT>_GATEWAY_CONTAINER`. El espacio de nombres proviene del nombre del proyecto
registrado, en mayúsculas y con los signos de puntuación reemplazados por guiones bajos.
Los valores usan el prefijo de contenedor real del stack. Por lo tanto, un proyecto
llamado `sample` recibe `SAMPLE_PG_CONTAINER`, incluso si sus contenedores usan un
prefijo personalizado.

Este contrato permite que una aplicación privada siga siendo un banco de pruebas de
integración sin hacer que su identidad forme parte del framework.

Las herramientas TypeScript del lado del operador pueden importar `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` y
`StackInfrastructureManager` desde `@omnitron-dev/omnitron/operations`. Este es un
punto de entrada de servidor/CLI: mantenlo fuera de los paquetes de navegador y deja que
el daemon conserve las credenciales de transporte en su almacén de secretos. La CLI
habitual y los pipelines de Console siguen siendo la interfaz para ejecutar y seguir los
despliegues.

### Verificar un recibo de despliegue {#deployment-target}

Un Pipeline puede finalizar con éxito tras preparar una compilación. Para saber si
también activó la aplicación prevista, comprueba por separado el objetivo guardado y el
recibo de ejecución. Los helpers de `@omnitron-dev/omnitron/deployment-target` responden a
tres preguntas.

| Pregunta | Comprobación |
| --- | --- |
| ¿Es esta la ruta prevista? | `registeredDeploymentTarget` lee `OMNITRON_DEPLOYMENT_TARGET` desde un único paso Xec incondicional sin reintentos ni dependencias. El objetivo vincula proyecto, stack, ID de nodo, commit del operador, revisión y resumen del artefacto. El nodo debe coincidir con el paso. |
| ¿Fue esta la solicitud revisada? | `matchesDeploymentRequest` compara los IDs de ejecución y Pipeline, la revisión de definición esperada, el objetivo y el resumen de revisión opcional. Una ejecución parametrizada no puede calificar. |
| ¿Informó de la activación? | `deploymentConfirmed` exige éxito tanto para la ejecución como para el único paso Xec, código de salida cero y una línea JSON final que contenga únicamente `status: "confirmed"` y el `deployment` coincidente. |

Usa `checkedDeploymentCatalog` en los dos primeros resultados del descubrimiento con
ámbito. Rechaza filas no relacionadas de controladores más antiguos que ignoran el
ámbito. Una ruta guardada no otorga ninguna autoridad. Para el estado actual del proceso,
consulta [la release en ejecución](#understand-what-is-built-and-what-is-running).

## Referencia de comandos {#command-reference}

| Comando | Propósito |
| --- | --- |
| `omnitron release build <project>` | Compilar commits fijados del proyecto y del runtime |
| `omnitron release list` | Listar artefactos del controlador e historial de despliegues registrado |
| `omnitron release status <project>` | Observar ubicación del stack, estado del proceso e historial de despliegues separado |
| `omnitron release show <id>` | Inspeccionar commits, puertas y artefactos |
| `omnitron release attest <id>` | Registrar resultados de sondas para un stack |
| `omnitron release push <id>` | Subir al almacén de artefactos configurado |
| `omnitron release pull <id>` | Obtener y verificar una release almacenada |
| `omnitron release prune` | Previsualizar o aplicar la retención |

Usa `--help` en cualquier comando para ver su conjunto completo de opciones.

## Preparación sin dañar la versión en ejecución {#prepare-without-damaging-the-running-release}

La instalación remota de aplicaciones utiliza un directorio separado identificado por la versión del paquete y el resumen criptográfico del artefacto. Reinstalar una versión de paquete no borra el directorio actualmente en ejecución. Reabrir una publicación remota ya preparada reutiliza sus rutas de aplicación registradas (tanto `directory`/`treeSha256` principal como `requestDirectory`/`requestTreeSha256` del traspaso gestionado más `installationDigest`) y valida el directorio completo, la cuenta y el mapa de pares **antes** de extraer o tocar cualquier aplicación, rechazando cualquier par modificado o discrepancia de directorio en lugar de asignar directorios adicionales por colisión de UUID. Una transferencia, validación de archivo o comprobación de destino fallida deja intactos los archivos de aplicación existentes. Las versiones verificadas nunca instalan paquetes al llegar. La ruta explícita del paquete de desarrollo heredado tiene comprobaciones separadas de instalación y motor; no es un respaldo para una versión verificada rechazada.

El recibo de instalación registra el SDK y la carga útil sin cambios de la aplicación, las identidades del productor y del consumidor, el destino de ejecución exacto y la vinculación del propietario físico. Se rechaza reutilizar el recibo de otro propietario incluso cuando sus bytes de SDK coincidan. La preparación no evalúa ningún módulo de aplicación. Una entrada instalada debe superar la comprobación de su recibo antes de la introspección de arranque o la ejecución de scripts; un recibo faltante o modificado no puede convertirla silenciosamente en una aplicación de desarrollo.

Para cada nodo, todos los artefactos seleccionados deben instalarse y migrar correctamente antes de publicar nuevas definiciones de arranque. Si falla una preparación, no se activa ningún candidato en ese nodo. Es posible que migraciones anteriores exitosas ya hayan confirmado sus cambios: esto no es una transacción entre bases de datos de aplicaciones. Utilice cambios de esquema retrocompatibles y copias de seguridad de bases de datos verificadas.

La publicación preserva las definiciones de las aplicaciones fuera del despliegue seleccionado, actualiza las rutas de versión del contrato explícito de actualización del host conservando sus hooks y escribe los archivos privados de arranque mediante reemplazo atómico de archivos. Una instantánea privada de registro en el nodo permite restaurar la configuración anterior tras un fallo de publicación o registro. Una publicación multiarchivo puede verse interrumpida; la comprobación previa de actualización del host rechaza configuraciones inconsistentes. La restauración de la configuración no demuestra por sí sola que los procesos en ejecución se hayan revertido; inspeccione el estado de las aplicaciones y el resultado del despliegue.

### Compilación por delante de la copia de trabajo en ejecución {#published-source}

Suponga que una copia de trabajo registrada limpia debe permanecer en la revisión A mientras su rama publicada está lista para la revisión B. Para una operación `xec update stack-auto`, incluya un objeto `publishedSource` bajo `builder` en una política privada independiente. Acepta exactamente tres campos.

| Campo | Evidencia requerida |
| --- | --- |
| `localCommit` | SHA completo de A. La rama extraída, su referencia de rama local y HEAD deben coincidir. |
| `commit` | SHA completo de B, un commit distinto descendiente de A. La referencia local de seguimiento remoto y la rama anunciada por el remoto deben apuntar ambas a B. |
| `remoteSha256` | SHA-256 en minúsculas de la URL de obtención aprobada, sin salto de línea final. El remoto debe tener una URL de obtención y una URL de envío idéntica. |

El emisor compila una instantánea limpia a partir de la referencia de seguimiento verificada, dejando intactas la copia de trabajo registrada y sus dependencias. Un cambio en cualquiera de las revisiones o en el remoto antes del envío bloquea la actualización. Conserve la misma política para la revisión, preparación, activación y conciliación tras una respuesta perdida. Un cambio posterior de rama no puede indicarle si una operación enviada llegó a ejecutarse. Inspeccione su recibo antes de tomar otra decisión.

Este modo excluye `--watch`. Omita `publishedSource` para seguir la rama local. Para un traspaso de backend, verifique por separado cualquier [recibo histórico de montaje](./backend-handoff.md#historical-mounts).

### Pruebas selectivas, compilaciones en emisor y paquetes sin conexión {#selective-tests-and-issuer-builds}

- **Vista previa y ejecución de pruebas selectivas:** previsualice qué puertas de prueba ejecutaría una compilación en una revisión fijada antes de iniciarla:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (pasar el `--test-scope <digest>` devuelto vincula la compilación a esa selección exacta; tenga en cuenta que los clones superficiales sin historial de `--test-base` no pueden demostrar un conjunto afectado). Los proyectos que implementan puertas selectivas exponen `scripts/gates.mjs --only=...`. Las pilas que importan artefactos de productor también pueden exigir `release.requiredProducerGates` en `StackReleaseRequirements`.
- **Compilaciones en emisor y paquetes de registro sin conexión:** delegue la compilación de versiones a un nodo emisor inscrito con `omnitron release build ... --issuer <node-id> --run-id <uuid>` (validando `--run-id` antes de resolver las líneas base de prueba, vaciando por completo el flujo stdout antes de validar los recibos de compilación del emisor y reteniendo `releaseBuild` siempre que un paso remoto termine con `remoteOutcome === 'unconfirmed'`; o inspeccione el plan de compilación con `omnitron release plan-build ... --capture-for --workflow --issuer ...`). Para compilaciones en emisor Linux x64 sin acceso directo al registro, proporcione un espejo sin conexión verificado mediante `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Verificación de subárbol web sin conexión y `sourceStamp` nativo:** `inspectReleaseArtifact` verifica tanto `subtree: { directory, manifestSha256, artifactSha256 }` para compilaciones web estáticas como `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }` (`outputsSha256`) para artefactos nativos.
- **Adopción de SDK integrado y preparación de reversión:** integre una revisión limpia de Omnitron con `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` y adóptela mediante `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`. Antes de cambiar una pila consumidora a una nueva versión del SDK de registro, prepare su instantánea de reversión con `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>` y, a continuación, inspeccione el token preparado resultante con `omnitron sdk registry --prepared <token> [--start-stopped] --check` (`--prepare` y `--check` son mutuamente excluyentes, y `--previous` requiere `--registry-artifacts`).

### Grupos inmutables de recursos estáticos {#immutable-static-asset-pools}

Para evitar `ChunkLoadError` cuando los usuarios mantienen pestañas abiertas entre despliegues de frontend, conserve los recursos con hash anteriores en el grupo inmutable de recursos del host en `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public`:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

Cada solicitud declara el propietario `(project, stack, app)` y un manifiesto SHA-256 del directorio completo. La publicación rechaza colisiones de URL con bytes distintos, registra un manifiesto pendiente persistente para la recuperación ante fallos y devuelve respuestas `404` auténticas con `Cache-Control: no-store` para los recursos ausentes (nunca un respaldo HTML de SPA). Los scripts de despliegue del lado del servidor pueden utilizar `RemoteDeployer.carryPreviousBuildForward` (con alcance de propietario), `immutableAssetsRoot(owner)`, `publishLocalAssets` y `verifyLocalAssets` (`LocalAssetProof`) de `@omnitron-dev/omnitron/operations`.

### Preparación de una puerta de enlace mientras el sitio anterior atiende tráfico {#prepare-gateway}

Para una puerta de enlace directa, solicite la preparación durante la **primera** entrega de archivos. Desde una copia de trabajo de controlador compilada con una política de aplicación revisada, deténgase en la preparación para inspeccionar el resultado antes de conmutar.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

La preparación verifica el árbol candidato mientras el sitio original permanece activo. Una preparación existente conserva sus entradas originales. En la activación, la transición `preserve` comprueba la infraestructura en ejecución y los árboles de origen y destino revisados. Un retorno también comprueba la generación seleccionada.

Si la versión modifica un módulo OpenResty existente, ambos pares deben ser compatibles con `--stage-gateway-lua`. Inclúyalo junto con `--stage-direct-gateway` en la primera preparación. Solo puede cambiar un archivo regular `lua/<name>.lua` con modo `0644` en el árbol montado. El directorio debe permanecer montado en modo de solo lectura en el mismo contenedor de puerta de enlace.

Durante la parada retenida, el receptor verifica los bytes montados, prueba la configuración y permite una recarga tras la validación. Debe observar trabajadores de reemplazo estables bajo el mismo proceso maestro. El aislamiento de mantenimiento de la puerta de enlace utiliza compare-and-set de Redis Lua en las claves de despliegue y aviso, y tanto las actualizaciones de host como los despliegues de aplicaciones verifican `/` y `/api/main/health` (exigiendo el JSON `status: "online"` y rechazando cualquier respaldo HTML de SPA) bajo una misma generación de puerta de enlace y token de sonda. El envío de despliegues de aplicaciones utiliza `OmnitronProject.dispatchReviewedRelease` (vinculando contadores de intento de controlador de un solo uso para que un envío interrumpido pueda reanudarse una vez de forma segura, exigiendo 3 observaciones saludables recientes separadas al menos 5 segundos y verificando `builder.sdk` y los manejadores del grupo de trabajadores); los despliegues desatendidos en Linux también pueden ejecutarse mediante `pnpm exec xec update deploy <policy>`. Si falta una respuesta o los trabajadores divergen, conserve ambas compilaciones, el registro de parada y el diario del receptor. Concilie la operación antes de realizar otra acción. No repita la recarga.

Si se rechaza una carga de puerta de enlace directa antes de la publicación, la CLI receptora finaliza con `GATEWAY_UPLOAD_REFUSED` y conserva el diario del receptor sin modificar el selector activo ni las aplicaciones en ejecución. Tanto el controlador como la CLI receptora pueden revisar un único reintento exclusivamente estático:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Omita `--stage-direct-gateway` y `--stage-gateway-lua` en la revisión y el reintento; Xec recupera las entradas originales de preparación desde el diario de preparación. La revisión verifica la solicitud original, ambos árboles de aplicación instalados en el receptor, el selector activo y la evidencia del rechazo (el protocolo 1 comprueba la única carga rechazada sin modificar que coincide en tamaño de archivo y SHA-256; el protocolo 2 verifica el sello de rechazo tipado). El reintento prepara únicamente el árbol estático sin reinstalar aplicaciones, cambiar el selector ni recargar la puerta de enlace.

Para una pila local de árbol de trabajo con contenedores conservados, consulte [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) para revisar y certificar un cambio local en `lua/*.lua` frente a los commits de Git y los archivos montados activos. Tras un arranque en frío en una pila local deshabilitada sin monitor de infraestructura activo, revise primero los contenedores retenidos con `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (que marca `coldGateway: true` y requiere un `--review <digest>` explícito para registrar `retainedGatewaySha256`) y luego ejecute `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`. Confirmar la puerta de enlace en frío mantiene las aplicaciones detenidas (`savedStart: null`, `launch: "separate-review-required"`) y no autoriza un inicio, actualización de SDK, copia de seguridad ni migración de base de datos.

`omnitron fleet publish-assets` conserva por separado recursos públicos inmutables. Elija un ID de nodo o `--local` y proporcione `--request` con el propietario y los inventarios de origen fijados. El recibo informa de los archivos añadidos y reutilizados. Esto permite mantener disponibles los fragmentos con hash antiguos para los navegadores durante un cambio.

El protocolo de despliegue utiliza comandos receptores ocultos ejecutados como la cuenta de servicio inscrita con descriptores de archivo privados `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`, límite de 512 MiB) y comprobaciones de identidad del descriptor antes de la publicación: `omnitron fleet verify-published` verifica ambos árboles de aplicación instalados y la evidencia del propietario, `omnitron fleet probe-static` comprueba la cuenta de servicio y el directorio de bloqueo privado, `omnitron fleet receive-static` transmite por flujo y valida el archivo a través de stdin, `omnitron fleet review-static` inspecciona la evidencia de rechazo en modo de solo lectura, `omnitron fleet select-static` comprueba o conmuta el selector directo y `omnitron fleet gateway-operation` gestiona una publicación aprobada. Ejecute el flujo de trabajo de despliegue revisado en lugar de invocar estos trabajadores manualmente. Consulte la [guía de actualización del host](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/HOST-UPGRADES.md).

Para migraciones aditivas de PostgreSQL que requieran preparar una versión de retorno compatible con el mismo SDK (`xec recovery-handlers`), verificar programas históricos de migración del registro (`reviewRegistryCliRelease`) y coordinar un propietario de datos PostgreSQL inscrito (`xec migrate-release`), consulte [Migraciones aditivas de PostgreSQL revisadas](./migrations.md#reviewed-additive-postgres-migrations).

### Verificar el siguiente inicio del daemon {#verify-daemon-startup}

Antes de una actualización controlada del daemon, Omnitron compara el inventario en servicio con la configuración que un nuevo daemon cargaría desde el disco. Las aplicaciones faltantes o las rutas de versión obsoletas hacen que falle la comprobación previa antes de detener el daemon. El ejecutable real de Node de un daemon bifurcado se captura y reutiliza para un reinicio controlado, sin modificar el enlace global de Node del host. Las actualizaciones de Systemd preservan la vinculación del entorno de ejecución capturada de la unidad. Las comprobaciones de estado específicas de la aplicación deben superarse después de la restauración.

Los nodos nuevos sin un entorno de ejecución usan Node 22.23.4 de forma predeterminada. Los entornos de ejecución existentes no se reemplazan de manera global mediante un despliegue. Verifica la compatibilidad del motor de la aplicación y utiliza una configuración de entorno de ejecución o de supervisor con alcance explícito al actualizar un host que ejecuta otro software.
