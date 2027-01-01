---
id: "es/omnitron/releases"
slug: "/es/docs/omnitron/releases"
title: "Lanzamientos y verificación"
description: "Compila a partir de commits fijados del proyecto y del entorno de ejecución, verifica artefactos, atestigua en una pila y conserva una ruta de recuperación."
locale: "es"
canonicalId: "omnitron/releases"
canonicalSha256: "be73707090a3aaf6"
---

# Lanzamientos y verificación {#releases-and-verification}

`omnitron release` separa la compilación de un artefacto de su despliegue. Un
lanzamiento registra el **commit del proyecto** y el **commit de Omnitron**
usados para compilar sus aplicaciones. La compilación se ejecuta en clones
limpios y almacena sus controles, artefactos y manifiesto.

## Desarrollo local del SDK y despliegues desde el registro {#local-sdk-development-and-registry-deployments}

[Configura el registro](../getting-started/package-registry.md#project) para tu espacio de trabajo. Proporciona al ejecutor de compilación un lector independiente. Verifica que las versiones fijadas estén disponibles antes de crear un lanzamiento.

Confirma las versiones exactas de la plataforma en tu catálogo de pnpm y el
archivo de bloqueo del registro resultante. Con una copia local del framework,
`omnitron sdk init` prepara un pequeño hook de pnpm para el repositorio
consumidor. Confirma ese hook y su archivo de bloqueo actualizado. Detén las
aplicaciones del árbol de trabajo antes de cambiar sus dependencias instaladas.
Desde el espacio de trabajo consumidor:

```sh
omnitron sdk dev /work/framework --stack dev
```

El comando compila los paquetes seleccionados y verifica su resolución física en
todos los importadores del espacio de trabajo. Un perfil privado en
`.omnitron/dev-sdk` proporciona las anulaciones locales y el bloqueo de pnpm a
las instalaciones normales, comandos de prueba e IDE. Mantén el comando en
ejecución mientras editas la plataforma. Observa los cambios en el código
fuente, espera a que las compilaciones tengan éxito y luego actualiza las
aplicaciones en línea afectadas cuya política de observación esté habilitada en
la pila local indicada. Un frontend de Vite puede servir los módulos compilados
de los paquetes seleccionados a través de su ruta normal de HMR. Omite `--stack`
para gestionar tú mismo la recarga de las aplicaciones. Usa `--no-watch` para
instalar el perfil por separado. Reanuda con `omnitron sdk dev --stack dev`. La
selección guardada persiste, pero el observador es un proceso en primer plano:
se detiene cuando ese comando finaliza.

Al cambiar la selección, primero se conservan la instalación de dependencias
actual y los resultados de compilación en `OMNITRON_DEV_CACHE`. Esta copia de
recuperación es independiente de las copias de seguridad de la base de datos de
la aplicación: permite que `sdk recover` restaure los bytes exactos del SDK
anterior sin volver a compilar ni resolver dependencias de nuevo. Coloca la
caché en un volumen de desarrollo con espacio suficiente para los bytes
retenidos informados. Una recompilación explícita de una sola ejecución o un
inicio revisado también conservan una copia de recuperación cuando la selección
ya está activa. Un acierto en la caché de Turbo aún puede reemplazar archivos
en el directorio de salida.

A partir de Omnitron 0.4.13, cada línea de progreso del SDK nombra la siguiente
fase e indica la duración de la fase completada junto con el tiempo total
transcurrido. El inventario mide los archivos seleccionados. La retención los
copia y comprueba las copias. La verificación vuelve a comprobar los archivos
originales y guarda la prueba de recuperación. El conteo de MiB informado abarca
las dependencias y los resultados generados.

Las lecturas de archivos, las comprobaciones de entrada, el cálculo de hashes de
recibos, la verificación de archivos empaquetados y las copias independientes se
ejecutan con concurrencia acotada (copias paralelas de árboles hermanos a través
de carriles compartidos, cálculo de hashes cancelable en hilos de trabajo para
árboles no triviales y un presupuesto compartido de descriptores de archivo
durante la verificación de archivos empaquetados del framework instalado). Las
líneas de progreso informan los archivos regulares completados, enlaces
simbólicos y MiB lógicos como máximo una vez cada 2 segundos durante `retain` y
una vez en `verify` (abarcando bytes lógicos, incluidos los candidatos de caché
descartados y los archivos clonados, no el uso físico en disco). La prueba
registra el contenido, los modos y los enlaces simbólicos en orden determinista.
Si la copia falla, todos los escritores activos terminan antes de que se elimine
el directorio de preparación privado. La recuperación rechaza modificaciones
externas o una escritura interrumpida cuya propiedad no pueda establecerse.
Detén los consumidores de origen antes de la recuperación; un tiempo de espera
agotado no es prueba de que un escritor anterior se haya detenido.

Para una pila del árbol de trabajo detenida intencionadamente, confirma primero
que su última detención conservó la infraestructura. Obtén una nueva revisión
de inicio sobre ese estado detenido y luego pasa su resumen al observador del
SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

El observador compila el SDK y solicita un inicio para esa detención. Las
primeras generaciones de aplicación confirmadas establecen los recibos del SDK.
Si se pierde la respuesta, inspecciona el estado informado antes de volver a
intentarlo. Las aplicaciones que gestionan su propio HMR (`watch: false`) se
informan por separado. Agrega `--no-watch` para un único inicio revisado.

`omnitron --json sdk status` informa el origen activo y el recuento de
importaciones verificadas. Agrega `--explain` para obtener un diagnóstico sin
conexión que compara los metadatos del registro local, la revisión/árbol de la
copia local, el archivo de bloqueo/entradas, las versiones resueltas del SDK y
`previous.identity` (identificando los recibos antiguos de macOS como
`device-changed-without-uuid` — los recibos nuevos de macOS vinculan el UUID del
volumen APFS + inodo para que los remontajes sigan siendo verificables, y
`verifyPreparedRegistryInputs` permite migrar desde recibos antiguos basados en
números de dispositivo) sin contactar al propietario de la ejecución
(`admission: "not-checked"`).
Agrega `--stack dev` para comprobar los recibos existentes frente a las
generaciones actuales del propietario, incluidas las cadenas de actualizaciones
del entorno de ejecución `local-sync` aceptadas y verificadas mediante la línea
base de solo lectura `registrySdk` registrada durante la preparación revisada
del entorno de ejecución local (la cual resuelve un límite `registeredPath`
enlazado a su `root` físico y nunca muta los recibos de instalación ni autoriza
la selección o recuperación del SDK).
Para confirmar un nuevo lanzamiento `preserve` (o un cambio limitado a los
`staticCheckoutFiles` declarados) sobre un SDK del registro aceptado y sin
cambios, sin tocar otras pilas, ejecuta
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
(o `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`).
Las revisiones del repositorio consumidor en `sdk reattest` y en las
transiciones del SDK aceptan identificadores de objeto Git completos en
minúsculas en formato **SHA-1 (40 hex)** o **SHA-256 (64 hex)** que coincidan
con `--show-object-format=storage` — los hashes abreviados y las etiquetas se
rechazan, ambas copias en una transición o revisión estática deben usar el
mismo formato de objeto del consumidor, y las revisiones del framework/entorno
de ejecución (`--omni-commit`, `--reader-commit`, `framework`) siguen siendo
SHA-1 de 40 caracteres.
Al inspeccionar proyectos locales pares que fijan una versión distinta de pnpm
durante `sdk registry --prepare/--check/--review`, establece
`OMNITRON_SDK_INSPECTION_PNPM` en una ruta absoluta al ejecutable de pnpm. En una
**primera** transición de registro con alcance
(`omnitron sdk registry --previous-registry-artifacts --stack <name>` con
`--prepare` o `--prepared --start-stopped` y sin recibo de lanzamiento del SDK
previo), el planificador puede retener un parche exacto confirmado de
`@omnitron-dev/prism@<semver>` en `patches/<name>.patch` (blob regular de Git
`<= 1 MiB`, referenciado por `pnpm-workspace.yaml` y fijado mediante SHA-256 en
el archivo de bloqueo) para reversión tras una verificación estricta en memoria
de reemplazos exactos de texto LF en hasta 16 archivos
`dist/**/*.js` / `dist/**/*.d.ts` (`<= 8 MiB` en total); el parche verificado
aparece en `plan.before.rollbackPatch` (cubierto por el resumen de revisión),
mientras que el lanzamiento candidato debe pasar a una versión distinta de
`@omnitron-dev/prism` y a un commit del framework **sin** parches de
`@omnitron-dev/*`. Consulta
[SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/SDK-REATTEST.md).
Después de detener las aplicaciones que usan el SDK de desarrollo, elige el comando que coincida con la distribución en el archivo de bloqueo del proyecto.

| Distribución del proyecto | Regreso desde desarrollo | Verificación |
| --- | --- | --- |
| Paquetes npm | `omnitron sdk registry` | Las versiones instaladas y los hashes SHA-512 coinciden con el archivo de bloqueo del registro congelado. |
| Archivos SDK confirmados | `omnitron sdk vendored` | Los blobs de Git del archivo, los hashes del archivo de bloqueo, los archivos de paquete instalados y las dependencias transitivas del framework coinciden. |

Establece `omnitron.release.frameworkInput` en el manifiesto del paquete raíz en `"registry"` o `"vendored"` para exigir esa entrada en las compilaciones de lanzamiento. Para un lanzamiento en modo vendored, proporciona la revisión completa del framework con `--omni-commit` y el repositorio de origen para la reproducción. El compilador comprueba los archivos antes de instalar el proyecto. Usa `omnitron sdk recover` si se interrumpió un cambio de distribución.

## Recompilación de un artefacto {#rebuilding-an-artifact}

Una compilación dirigida resuelve los mismos nombres de pila que el demonio. Lee
`omnitron.stacks.json` desde el directorio registrado en la copia limpia y
luego aplica las declaraciones del archivo del ecosistema con prioridad en caso
de colisión de nombres. La selección de artefactos, los programas de migración
de base de datos y los archivos estáticos de la pasarela usan ese mapa resuelto.
Un archivo de pilas no válido detiene la compilación.

Registra el directorio que contiene la configuración del ecosistema. El
compilador clona todo el repositorio en el commit seleccionado y lee esta
configuración desde su ruta registrada. A partir de ahí, busca el
`pnpm-lock.yaml` confirmado más cercano hasta la raíz del repositorio. El
directorio de ese archivo de bloqueo controla la instalación de dependencias, las
compilaciones del espacio de trabajo y los controles. Una configuración anidada
puede compartir el archivo de bloqueo del monorrepositorio. El manifiesto
registra su ruta relativa en `project.directory`.

Declara `@omnitron-dev/titan` como dependencia de ejecución de cada aplicación de
arranque. Durante el empaquetado, el compilador resuelve su punto de entrada
público dentro del grafo de la aplicación instalada. Una dependencia de Titan
proporcionada únicamente por un espacio de trabajo padre falla esta comprobación
antes de escribir el archivo empaquetado.

Compila a partir de commits limpios del proyecto y del framework con los
archivos de bloqueo confirmados y su gestor de paquetes fijado. La marca de
tiempo de compilación en un paquete limpio del framework es la hora del commit;
el registro del lanzamiento guarda cuándo se ejecutó realmente la compilación.
Una exportación de código fuente sin metadatos de Git puede proporcionar
`SOURCE_DATE_EPOCH` en segundos Unix enteros para la marca de tiempo de
compilación. CI compara el SHA-256 de dos archivos compilados y empaquetados de
forma independiente y verifica que modificar el contenido de un archivo o el
permiso de ejecución cambie el hash.

Hashes de archivo iguales identifican los bytes entregados. Por sí solos no
identifican un proceso en ejecución ni demuestran que dependencias nativas
compiladas para macOS vayan a ejecutarse en Linux. Usa el recibo de lanzamiento
y el entorno de ejecución del destino al comprobar una pila.

### Elección del almacenamiento de compilación {#choose-build-storage}

El compilador nativo, el catálogo de lanzamientos, la inspección de artefactos
y la depuración usan el mismo `OMNITRON_RELEASES_DIR`. Sin esta variable, los
lanzamientos residen en `$OMNITRON_HOME/releases` (valor predeterminado:
`~/.omnitron/releases`). Define esta variable en el entorno tanto del
controlador como de la CLI para ubicar las copias del código fuente, las
dependencias de compilación instaladas, los registros y los artefactos en un
disco dedicado.

Crea primero los directorios en un disco de compilación montado. Por ejemplo:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

El directorio de lanzamientos debe ser absoluto y existir previamente. Un disco
no disponible hace fallar la operación; Omnitron no crea una ruta de montaje
sustituta ni recurre al disco del sistema. Las salidas temporales de compilación
usan un directorio privado único bajo la raíz temporal del sistema operativo
(`TMPDIR` en macOS/Linux, `TEMP`/`TMP` en Windows). Cada proceso hijo recibe ese
directorio privado; la finalización normal, el fallo y la cancelación lo
eliminan. Una terminación abrupta del proceso de compilación puede dejar datos
temporales atrás. Mantén corta la ruta de la raíz temporal cuando las pruebas
creen sockets Unix. `--keep-source` conserva las copias del código fuente, pero
no los archivos temporales.

La selección del almacenamiento corresponde al host. Las anulaciones de entorno
por compilación no pueden cambiar estas rutas. Cambiar el directorio no migra un
catálogo existente: conserva sus artefactos y registros, y coordina cualquier
reubicación con las compilaciones y los despliegues activos. Un controlador en
ejecución debe recibir la misma configuración mediante su activación normal y
revisada.

### Calificar una copia de trabajo independiente {#qualify-a-separate-working-copy}

Instala las dependencias en cada copia de trabajo usando el destino de Node y la versión de pnpm fijados por el proyecto. Mantén `verifyDepsBeforeRun: error`. Un enlace simbólico al directorio `node_modules` completo de otra copia de trabajo también reutiliza el estado del espacio de trabajo y los enlaces de esa copia; que los archivos de bloqueo coincidan no hace por sí solo que esa instalación pertenezca a esta copia de trabajo. En su lugar, comparte el [almacén direccionable por contenido](https://pnpm.io/symlinked-node-modules-structure) del gestor de paquetes. En una copia de trabajo limpia, ejecuta normalmente las comprobaciones declaradas del proyecto:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Usa `--offline` para la instalación cuando el almacén ya contenga todos los paquetes necesarios. Un paquete faltante constituye un prerrequisito fallido. Mantén intactos el archivo de bloqueo, las comprobaciones de integridad de los archivos empaquetados y los scripts de compilación permitidos. Ejecutar directamente un binario de pruebas subyacente puede ayudar a diagnosticar un fallo, pero no demuestra que el punto de entrada normal del gestor de paquetes haya pasado. Las dependencias nativas deben coincidir con la versión de Node, el sistema operativo y la arquitectura seleccionados.

Las comprobaciones de la copia de trabajo cubren los archivos presentes durante esa ejecución. Para una versión, confirma el código fuente previsto y usa el compilador existente. Este crea clones limpios, instala desde el archivo de bloqueo congelado y registra las puertas de verificación y los artefactos declarados. Para los archivos de framework incluidos (*vendored*), proporciona su revisión de código completa y un repositorio local que la contenga; el compilador reproduce y verifica sus bytes. La reproducción ejecuta el `pnpm run build` declarado del framework, incluidos los pasos auxiliares de generación o declaración, con las lecturas de caché de Turbo deshabilitadas. No lo sustituye por una lista parcial de tareas. El resultado debe coincidir con el SHA-512 de cada archivo confirmado en el repositorio antes de instalar la aplicación o ejecutar las puertas de verificación. Un repositorio Git local es un origen compatible y no requiere un *push*.

Las compilaciones actuales de paquetes del SDK resuelven el compilador desde el archivo de bloqueo del espacio de trabajo. Para un SDK histórico, mantén en el `PATH` del compilador aislado las herramientas de compilación requeridas por esa revisión. Si sus scripts de compilación invocan `npx`, incluye la CLI de npm empaquetada con la distribución de Node.js fijada. Ejecuta la compilación declarada del paquete en la misma imagen, con el mismo `PATH` y la misma política de red, antes de calificar la versión completa. El comprobante de la compilación completa identifica los artefactos resultantes.

Un directorio de controlador aislado mantiene los registros y las salidas de calificación fuera del registro de un controlador en ejecución. Crea un directorio nuevo para el intento, deja su demonio detenido y usa el mismo directorio para ambos comandos:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Registra el directorio que contiene `omnitron.config.ts`, que puede estar anidado en un monorepo. Declara las puertas de verificación mediante `omnitron.release.gates` en el `package.json` del espacio de trabajo o en su `scripts/gates.mjs` existente (que debe ser un blob regular de Git en el commit fijado), nunca en ambos. El campo opcional `omnitron.release.gateTimeoutMinutes` asigna los nombres declarados en `omnitron.release.gates` a plazos en minutos enteros (`1..1440`, `120` minutos por defecto, registrados en cada `GateOutcome.timeoutMs`). El compilador verifica los nombres de las puertas de verificación en `package.json`, los tiempos de espera, las entradas de Git de `omnitronEsbuildRecovery` y los cuerpos de los scripts —así como la presencia y el tipo de `scripts/gates.mjs`— frente al commit de Git fijado después de la instalación y antes de **cada** script de puerta de verificación, de modo que los hooks de ciclo de vida no puedan alterar la política de puertas tras obtener la copia de trabajo. Si no existe ninguno de los dos, el manifiesto registra `not-run`; un artefacto no es prueba de que las pruebas hayan pasado. `OMNITRON_HOME` aísla el estado del controlador, no las bases de datos de prueba, los puertos de aplicación ni los servicios externos. Configúralos por separado para las comprobaciones del proyecto.

### Mantener la semántica de resolución del gestor de paquetes {#keep-package-manager-resolution-semantics}

Una versión verificada conserva el grafo de dependencias de producción instalado desde su archivo de bloqueo congelado. La reutilización de compilaciones calcula el hash de las reglas de sobrescritura (`overrides`) efectivas de pnpm, su orden y el contenido de los archivos locales de sobrescritura. Por lo tanto, los archivos con calificación de versión, los alias, los selectores específicos de paquete padre y las eliminaciones de dependencias participan en la misma identidad de compilación sin convertirse a las reglas de otro gestor de paquetes. Cambiar los bytes del archivo en la misma ruta invalida la reutilización; una copia de trabajo idéntica en otra ruta temporal no lo hace. Los archivos locales de sobrescritura deben permanecer dentro del espacio de trabajo seleccionado y conservar sus bytes verificados.

Un paquete de código fuente instalable con npm es un resultado distinto. Sus formas de sobrescritura compatibles son más restringidas. En concreto, `parent>child` en pnpm apunta a un hijo inmediato, mientras que una sobrescritura anidada en npm también afecta a descendientes más profundos. Omnitron rechaza una conversión no compatible en lugar de ampliar su alcance. Los archivos locales con calificación de versión también requieren la ruta de versión verificada:

```bash
omnitron release build <project>
```

Esto empaqueta el grafo instalado y verificado para el destino seleccionado. No relaja las comprobaciones de origen, archivo de bloqueo, archivos empaquetados ni admisión en tiempo de ejecución. Consulta la [semántica nativa de sobrescrituras de pnpm](https://pnpm.io/settings/dependency-resolution#overrides) y la [semántica de sobrescrituras de paquetes npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Mantener la identidad del repositorio separada de las credenciales {#keep-repository-identity-separate-from-credentials}

Las direcciones de repositorio pasan a formar parte de la procedencia pública de la compilación en la CLI, en Console y en los manifiestos exportados. Usa un asistente de credenciales de Git o un agente SSH para la autenticación. Las compilaciones de versión rechazan las URL remotas que contengan información de usuario HTTP, contraseñas, parámetros de consulta o fragmentos antes de clonar o registrar esas direcciones. Los nombres de usuario SSH habituales y las rutas de repositorio locales siguen siendo compatibles.

Un manifiesto existente no seguro o mal formado se notifica como **manifiesto inválido**, con un motivo de rechazo seguro; no se presenta como una compilación sin terminar. El catálogo retiene sus metadatos sin procesar, incluidos los manifiestos de productor incrustados. La admisión comprueba las mismas identidades sin modificar sus bytes fijados. Restaura un manifiesto original verificado o crea una nueva versión con un remoto sin credenciales; editar un manifiesto seleccionado invalida su resumen (*digest*).

### Operaciones independientes de proyecto {#independent-project-operations}

Un equipo de proyecto puede enviar una compilación de controlador desde la CLI o desde **Releases → Build** en Console. Ambos realizan el envío al mismo servicio de Netron. El ID de trabajo devuelto identifica la tarea en todos los clientes. Cerrar el cliente deja el trabajo bajo la supervisión del controlador.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Ejecuta `omnitron --json release preflight` para inspeccionar las herramientas instaladas, las ranuras de compilación y el soporte de publicación. El cuadro de diálogo de compilación de Console lee las mismas capacidades y respeta a los controladores antiguos con un único compilador exclusivo. Distintos proyectos pueden compilar simultáneamente. Un envío duplicado se rechaza indicando el ID del trabajo existente. Usa ese ID para seguir o cancelar el trabajo. El controlador inicia hasta dos compilaciones por defecto, o una en un compilador de una sola CPU. Configura `releaseBuildConcurrency` en la configuración de la instancia para ajustarlo a la capacidad de CPU, memoria, disco y servicios de prueba. Los proyectos adicionales esperan por orden de envío. Cancelar un trabajo en cola lo elimina antes de la instalación o ejecución. Cada trabajo en ejecución tiene su propio directorio de código fuente, registros, grupos de procesos y señal de cancelación.

Los trabajos en cola y en ejecución aparecen en la vista **Releases** del proyecto. El espacio de trabajo global muestra los trabajos activos de todos los proyectos. Los operadores pueden cancelar un trabajo. Los lectores pueden inspeccionar su progreso. Las sobrescrituras de entorno requieren acceso de administrador. El historial de trabajos conserva los nombres de las variables de entorno y omite sus valores. Tras reiniciar un controlador, un manifiesto final recupera el resultado. Un trabajo incompleto se identifica como interrumpido y queda disponible para su inspección. Usa un nuevo envío para reintentarlo.

#### Desplegar una versión calificada {#deploy-a-qualified-release}

Compila en una máquina que coincida con el destino de ejecución, incluidos el ejecutable de Node, la ABI y la biblioteca libc. El punto de entrada en primer plano `release build` admite compiladores de CI aislados sin un controlador en funcionamiento. Un almacén de versiones compartido y compatible con S3 ya configurado transporta las versiones calificadas entre un compilador y un controlador. El índice se publica después de que hayan llegado todos los bytes. Los escritores actuales direccionan cada carga útil por SHA-256 y confirman un índice de formato 2 mediante un PUT condicional de S3. Los publicadores concurrentes con compilaciones diferentes bajo el mismo ID no pueden sobrescribir la carga útil ganadora. Las mediciones concurrentes de la misma compilación se fusionan contra el índice actual. Los lectores verifican cada carga útil y el manifiesto antes de instalar la versión.

Actualiza los controladores que publican o descargan desde un almacén compartido antes de habilitar las escrituras de formato 2. Los lectores actuales también aceptan el formato 1. Un índice heredado sin cambios permanece en formato 1. Actualizar su contenido o ejecutar una reparación publica una instantánea verificada de formato 2. Las aplicaciones ya instaladas usan su selección local. El endpoint de S3 debe admitir PUT condicionales y ETag fuertes.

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

**Releases → Build a release** ofrece **Publish verified build to shared store** cuando el controlador anuncia un destino configurado. Ambos clientes envían el mismo trabajo. La publicación comienza después de que todas las puertas de verificación pasen y se compilen los artefactos solicitados. El comprobante final incluye el SHA-256 del índice. Si un controlador pierde la respuesta, inspecciona el trabajo y usa `release push <id>` para reconciliar la compilación completada. Un compilador aislado puede seguir ejecutando una compilación en primer plano y publicar su directorio verificado con `release push` desde una máquina configurada.

**Releases → Deploy** y el cuadro de diálogo de versión del stack aceptan una selección del catálogo o un ID de versión exacto. La comprobación inicial es de solo lectura. **Fetch and verify** transfiere una versión faltante al catálogo del controlador y repite la admisión del destino. La preparación también deja listos los archivos instalados para un stack local. Los operadores en distintos stacks que solicitan la misma versión faltante comparten la descarga. Un directorio local incompleto permanece intacto para su investigación. Un `stack start --release` explícito puede descargar directamente desde el almacén configurado. La reanudación automática utiliza la selección instalada.

Durante un inicio, la CLI interactiva y Console muestran las observaciones cambiantes de nodos y aplicaciones para el proyecto, stack y versión seleccionados. El cuadro de diálogo puede abrir el stack mientras la ejecución continúa. Una transferencia completada o un flujo de progreso no disponible no da por concluido el inicio. Después del despliegue, inspecciona los comprobantes de lanzamiento y la disponibilidad de la aplicación. La reversión (*rollback*) utiliza la versión verificada anterior mediante las mismas operaciones de admisión e inicio. Comprueba la compatibilidad de la base de datos y conserva un punto de recuperación específico del stack cuando una migración modifique datos persistentes.

Las ranuras de compilación y las concesiones de despliegue (*leases*) protegen recursos distintos. En nodos disjuntos, los proyectos se despliegan de forma independiente. Los despliegues inmutables esperan hasta cinco minutos por un escritor identificado en un nodo compartido. Configura `settings.deploymentLeaseWaitSeconds` de 0 a 1800 en la declaración del stack. Cero informa de la contención de inmediato. `stack progress` y la vista de despliegue de Console muestran el nodo ocupado y el stack que lo retiene. Los demás nodos adquiridos se liberan durante la espera. Una nueva comprobación de admisión precede a la primera mutación tras la contención. Un comando remoto sin resolver requiere inspección. Todos los nodos de destino deben ser accesibles para adquirir sus concesiones en un despliegue inmutable.

El diseño del plano de control describe los límites de propiedad y los escenarios de fallo para hosts compartidos. [Auditoría y diseño del despliegue multiproyecto](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Inspeccionar la procedencia de las migraciones {#inspect-migration-provenance}

Un artefacto de aplicación registra su paquete Git propietario en
`artifacts[].packageSource`. El mapa `migrations` identifica los archivos de
migración rastreados; `migrationPrograms` identifica los módulos de entrada
declarados explícitamente, incluidos los registros cuyos nombres de archivo no
contienen `migrations`.

Cada entrada declarada registra la ruta de origen, el blob de Git y el SHA-256,
además de la ruta compilada y el SHA-256 de la clausura empaquetada real. El
compilador utiliza la misma propiedad de base de datos y las mismas anulaciones
de pila que el despliegue. Con `--for <stack>`, registra las declaraciones de
esa pila. Sin una pila seleccionada, combina las pilas configuradas y rechaza
las vinculaciones conflictivas. Verifica los archivos físicos y los bytes de
origen confirmados sin evaluar el código de la aplicación ni el de las
migraciones.

La procedencia del programa no demuestra qué migraciones se ejecutaron en una
base de datos ni inventaría cada archivo de código fuente importado. Un registro
puede cambiar al añadir una migración; su huella digital es independiente del
mapa inmutable de archivos de migración. El ejecutor compartido de Kysera sigue
siendo responsable de comparar los cuerpos de las migraciones aplicadas con el
historial de la base de datos. Las aplicaciones importadas conservan los
registros del productor. La ausencia de registros en un artefacto anterior
significa **desconocido**, y un mapa vacío de archivos de migración no demuestra
la ausencia de programas de migración.

### Inspeccionar un archivo sin ejecutarlo {#inspect-an-archive-without-running-it}

Usa el punto de entrada público `@omnitron-dev/omnitron/release-archive` cuando
las herramientas necesiten inspeccionar módulos compilados, binarios nativos o
recursos estáticos sin conexión:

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

Obtén `trustedManifestSha256` de la selección de release revisada, de forma
independiente del almacén inspeccionado. El resultado incluye el artefacto
consumidor, su productor y destino originales, la clausura verificada, y el
tamaño y SHA-256 de cada archivo solicitado. El almacén predeterminado puede
anularse con `releasesRoot`.

La inspección reutiliza la carga de releases, la extracción acotada y la
verificación completa de la clausura. Acepta un destino distinto al de la
máquina de inspección y nunca importa código de la aplicación, inicia un
propietario ni registra una instalación. Los archivos solicitados deben ser
miembros regulares físicos. El cálculo de hash se realiza por flujo;
`includeContents` habilita como máximo 4 MiB por archivo y 16 MiB por solicitud.
Puede haber hasta 64 archivos solicitados, además de la entrada de lanzamiento.
Las copias temporales privadas se eliminan tanto en caso de éxito como de
fallo. Siguen aplicándose los límites de recursos del verificador de árbol
completo existente.

Esto demuestra la integridad frente al manifiesto de confianza, no el permiso de
despliegue, la superación de los controles de release, el comportamiento de la
aplicación ni la seguridad de las migraciones. Se rechaza un archivo heredado
sin un lanzamiento compilado, una clausura o un destino registrados. El cargador
compartido verifica todos los archivos de la release seleccionada, por lo que un
artefacto hermano ausente o dañado también impide la inspección.

### Hacer coincidir el destino de ejecución {#match-the-execution-target}

Un archivo de aplicación verificado contiene su código compilado, las
dependencias de producción, los paquetes opcionales instalados y los pares
resueltos. Compílalo con el sistema operativo, la arquitectura, el binario de
Node y la biblioteca libc de destino. `omnitron release show <release>` y
**Releases → Compilado con** muestran el destino. Los manifiestos anteriores
muestran *Destino no registrado*. La salida JSON también incluye el resumen
criptográfico del ejecutable de Node.

La aplicación es propietaria de su SDK completo y de su adaptador de bootstrap.
La instalación local y la remota conservan el mismo grafo de dependencias
archivado: los bytes de los paquetes, los pares, las dependencias opcionales y
las identidades de los módulos siguen siendo los admitidos por la compilación.
Un propietario actualizado de forma independiente proporciona la supervisión de
procesos y el ejecutable exacto de Node; no reemplaza los paquetes Titan u
Omnitron de la aplicación. El commit del SDK de la aplicación y el commit del
propietario son identidades independientes y pueden diferir.

Ambas rutas utilizan la misma extracción acotada de archivos y la misma
verificación de clausura. Antes de la ejecución, verifican el resumen
criptográfico y el tamaño del archivo, la entrada de lanzamiento compilada, el
grafo privado de paquetes, la carga útil completa, el destino y las opciones de
Node permitidas. La entrega verificada se ejecuta sin conexión, sin instalar
dependencias ni revincular el grafo. Una discrepancia rechaza la operación
indicando su causa; vuelve a compilar para el destino requerido o repara la
entrada declarada en lugar de modificar un archivo instalado.

La admisión remota y la entrega verificada utilizan la misma sonda autenticada
del propietario nativo. Esta verifica el supervisor registrado, el proceso
activo, el entorno de ejecución sellado y el protocolo privado de ejecución
residente 1 de Netron. La sonda mide el destino con el ejecutable real de Node
del propietario, de forma independiente del controlador y del shell de inicio de
sesión SSH. La admisión compara la plataforma, la arquitectura, la versión de
Node, la ABI nativa, el SHA-256 del ejecutable y libc frente al productor de
cada artefacto. Un commit coincidente del framework no puede sustituir esta
evidencia; distintos commits del framework son válidos.

El backend receptor proporciona el extractor desde su entorno de ejecución
atestiguado; el propietario proporciona la vinculación de ejecución. El ID del
propietario, el PID y la época del controlador se comprueban antes de la
entrega, el registro y el inicio. Un protocolo desconocido, un demonio acoplado
o una concesión modificada rechazan la operación. Estas comprobaciones preservan
los requisitos existentes de rol y aislamiento de destinatarios; no constituyen
una transacción entre nodos. Un propietario anterior puede ejecutar el propio SDK
compatible de su aplicación sin reclamar capacidades más recientes de recibo de
lanzamiento.

La configuración opcional `NODE_OPTIONS=--max-old-space-size=<MiB>` debe
coincidir con el valor registrado en el archivo. No se pueden atestiguar rutas de
módulos, cargadores ni precargas adicionales. Tras el inicio, el propietario
verifica el punto de entrada de la aplicación, el entorno de ejecución y el árbol
de archivos instalado. El recibo de lanzamiento permite a la CLI y a Console
distinguir el historial de entregas de la release que un proceso está
ejecutando realmente.

### Interpretar un inicio remoto tras perder una respuesta {#remote-start-evidence}

Una conexión interrumpida deja dos preguntas separadas. ¿Inició la aplicación el nodo receptor? ¿Puede el controlador confirmar qué release se está ejecutando? Comprueba el recibo de lanzamiento del receptor, el recuento de aplicaciones en línea y el estado de salud de la aplicación antes de repetir un inicio.

El controlador puede leer el diagnóstico acotado del receptor después de perder una respuesta SSH. Distingue entre un resultado pendiente, un tiempo de espera agotado, una conexión perdida con el demonio y una configuración modificada. Un inicio parcial puede incluir el número de aplicaciones en línea. La salida sin procesar de la CLI permanece en el nodo receptor.

El aprovisionamiento puede esperar hasta dos minutos cuando las únicas comprobaciones sin finalizar son las primeras sondas de salud de Docker. Comprueba las mismas identidades de contenedor y el resultado completo del aprovisionamiento antes de la instalación de la aplicación.

### Fijar una pila local {#pin-a-local-stack}

Una pila local puede mantener su código de aplicación separado de la copia de
trabajo del desarrollador. Su release seleccionada identifica el archivo y el
manifiesto utilizados para futuros inicios. La configuración del proyecto
registrado sigue proporcionando sus directorios de trabajo, el entorno, las
ubicaciones de datos y la infraestructura. Una pila que nunca haya seleccionado
una release continúa iniciándose desde su árbol de trabajo.

La admisión compara las entradas de origen de la configuración con el commit de
la release. Las importaciones relativas pueden alcanzar configuraciones hermanas
o archivos compartidos en cualquier lugar del mismo repositorio; esos archivos y
los directorios de configuración enviados participan en la comprobación. Un
enlace simbólico utilizado y su destino resuelto participan ambos: cambiar solo
el enlace no puede seleccionar silenciosamente otra configuración con bytes
actuales idénticos. Todo enlace utilizado debe estar rastreado, incluidos los
enlaces en rutas de directorios; su destino resuelto debe permanecer dentro del
mismo repositorio y no puede ser una entrada de origen ignorada. Las mismas
reglas cubren los enlaces utilizados por archivos de configuración enviados. Los
enlaces sin rastrear o que escapan del repositorio, los destinos ignorados, el
código importado fuera del repositorio y el código fuente dentro de un submódulo
de Git sin su propia vinculación verificada rechazan la admisión.

Un error en el inventario de entradas detiene la preparación; no reduce
silenciosamente el conjunto de archivos comprobados. Los archivos de tiempo de
ejecución ignorados ordinarios, como los secretos locales de la máquina leídos
explícitamente por la configuración, siguen siendo entradas de tiempo de
ejecución cuyos bytes no se verifican frente al commit de la release. Esta
excepción no hace admisible el código importado ignorado ni el destino ignorado
de un enlace simbólico utilizado. Un recibo de origen no atestigua cada archivo
o servicio externo que el código de configuración de confianza pueda leer.

1. Compila la release del proyecto para el destino de ejecución local. Cada
   aplicación necesita una entrada empaquetada y un grafo completo de
   dependencias de producción. Las aplicaciones de bootstrap deben resolver su
   propio adaptador compatible de Titan y Omnitron. De forma predeterminada, el
   bootstrap empaquetado es `dist/bootstrap.js`. Establece `releaseEntry` en la
   aplicación para seleccionar un archivo JavaScript compilado diferente dentro
   de su paquete.
2. Ejecuta `omnitron --json stack prepare-release <project> <stack> <release>`.
   La preparación verifica los archivos y los prepara en un directorio privado.
   Puede ejecutarse mientras la pila atiende tráfico. Una preparación exitosa
   puede informar `prepared: true`, `ok: false`, `state: "requires-stop"`. Los
   archivos están listos, pero las aplicaciones activas aún utilizan el código
   anterior. Para una pila local con propietario independiente,
   `declarations: "refresh-required"` significa que el controlador necesita las
   declaraciones de este candidato específico antes de poder revisar la
   preservación. Un administrador ejecuta
   `omnitron topology refresh <project> <stack> --release <release>` mientras el
   despliegue actual está sirviendo. Inspecciona cualquier fallo de captura por
   aplicación. Vuelve a comprobar la admisión y ejecuta
   `stack start <project> <stack> --release <release> --infrastructure preserve
   --dry-run` para revisar los recursos reales antes de programar la detención.
   Una ubicación que requiera detención seguirá informando ese estado.
3. Registra la selección actual de `omnitron --json stack status <project> <stack>`
   y acuerda una ventana de mantenimiento de la aplicación. Para mantener en
   ejecución las bases de datos y otros contenedores de la pila, revisa
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` y
   luego ejecuta el mismo modo con `--review <digest>`. Esto detiene las
   aplicaciones, desactiva la reanudación automática y preserva la propiedad de
   la infraestructura y la release seleccionada. Confirma cada recibo de
   detención antes de continuar. Omite `--keep-infrastructure` solo cuando el
   plan revisado incluya la eliminación de contenedores. Mantén disponible la
   release anterior o el árbol de trabajo para recuperación.
4. Ejecuta `omnitron stack start <project> <stack> --release <release>`. Verifica
   la disponibilidad de la aplicación y las comprobaciones de salud específicas
   del origen. Un inicio posterior simple, incluida la recuperación del
   controlador, selecciona el mismo manifiesto. Las recargas del proyecto
   preservan la entrada física de la release.

El controlador almacena el ID seleccionado y el SHA-256 del manifiesto en
SQLite. El propietario mantiene las aplicaciones aisladas mientras cambian sus
definiciones. Si el propietario pierde un acuse de recibo durante el cambio,
inspecciona la pila antes de emitir un inicio explícito para finalizar la
operación. Los contenidos de release modificados o ausentes bloquean el
lanzamiento.

Antes de probar la recuperación tras un fallo del controlador, comprueba que
`execution.recovery.status` sea `ready` para la nueva generación. Detener o
iniciar una aplicación invalida el certificado anterior. Un fallo antes del
siguiente certificado deja al propietario residente sirviendo sus aplicaciones y
al supervisor esperando la reconciliación. Consulta [Recuperación tras un fallo
del backend](./backend-handoff.md#recovery-after-a-backend-crash).

Para revertir, confirma que las aplicaciones afectadas se hayan detenido y
ejecuta el mismo comando de inicio con el ID de la release anterior. Si el
origen original era el árbol de trabajo, usa `omnitron stack start <project>
<stack> --working-tree`. La elección afecta a los reinicios posteriores. Las
migraciones de bases de datos, las escrituras externas y los eventos que
llegaron durante el tiempo de inactividad necesitan su propio plan de
compatibilidad y recuperación. Una reversión de código no restaura esos datos.

Una fijación local requiere un propietario de ejecución independiente conectado
en macOS o Linux y el resumen criptográfico del ejecutable de Node registrado en
el momento de la compilación. Una asignación propiedad de otro controlador toma
su release de ese controlador. Una puerta de enlace local que sirva un
directorio estático mutable del árbol de trabajo no puede usar esta selección
de release. Una aplicación que dependa de un script o enlace simbólico fuera del
archivo debe empaquetar esa dependencia antes de poder fijarse.

### Cambio de las aplicaciones de un stack local {#changing-a-local-stacks-applications}

Utilice la misma preparación de versiones, detención revisada y arranque explícito cuando un stack local añada o elimine aplicaciones. Un stack de desarrollo no fijado utiliza el mismo contrato del propietario con su configuración registrada. El propietario debe anunciar `stoppedStackReconciliation@1`. El comando `stack prepare-release` de la CLI y la admisión de versiones de Console muestran qué registros retenidos se retirarán. Un propietario más antiguo informa la actualización de propietario requerida antes de que cambie la versión seleccionada.

1. Conserve la configuración anterior, la versión y el plan de recuperación de datos. Prepare la nueva configuración y la nueva versión, incluidos los archivos completos del productor para cualquier aplicación importada. El hash del script de un worker compartido por sí solo no fija el SDK que importa.
2. Revise y complete una detención de **todo el stack anterior**. Su inventario retenido incluye aplicaciones ya eliminadas de la configuración de destino. Utilice `--keep-infrastructure` cuando sus bases de datos y otros contenedores deban permanecer activos.
3. Arranque la nueva versión de forma explícita. El propietario verifica las generaciones exactas detenidas, descarta los observadores de fuentes obsoletos, actualiza las definiciones retenidas y retira los registros fuera del grafo de destino. A continuación, admite el arranque normal ordenado por dependencias. Se conservan los registros, los artefactos y la infraestructura.
4. Verifique la versión observada y el estado de salud de cada aplicación. Tras una interrupción del controlador, inspeccione el estado real del propietario y reintente explícitamente el arranque seleccionado. La recuperación en frío lee la misma selección de SQLite. El inicio y la reanudación automática nunca eliminan aplicaciones retenidas por sí solos.

Para revertir cambios, detenga el stack actual, restaure la configuración anterior y seleccione explícitamente su versión previa. Los registros retirados anteriormente se crean a partir de esos artefactos sellados originales. Un plan obsoleto, una salida de proceso no confirmada, una operación sin finalizar o una escritura durable fallida bloquean la transición; no se trata como una eliminación exitosa.

Para expansiones reversibles de una sola aplicación en un destinatario que anuncie `stoppedStackReconciliation`, `omnitron stack check-release` y `omnitron stack start` aceptan `--infrastructure preserve --add-application <name>` (para una aplicación independiente sin dependencias de arranque ni migraciones) y `--return-expansion <digest>` (con `--deployment-review`) para regresar limpiamente.

De este modo, un stack de desarrollo independiente puede proporcionar HMR mientras un stack de servicios compartidos mantiene su grafo de productor sellado. Dividir un stack mixto existente sigue requiriendo una detención revisada de todas las aplicaciones que pertenecen a ese stack anterior. Esto no proporciona una detención persistente y pública por aplicación ni una selección de origen por aplicación, y no hace que un cambio de todo el stack sea seguro sin revisar los servicios compartidos a los que afecta.

### Modo de desarrollo y una versión seleccionada {#development-mode-and-a-selected-release}

Un stack local puede ejecutar su árbol de trabajo registrado o una versión seleccionada. Un host local, una copia de trabajo del proyecto usada como `cwd` y `watch: true` no implican que el código en ejecución provenga de esa copia de trabajo. Inspeccione la identidad de versión observada y el punto de entrada de cada aplicación. Un servidor web estático empaquetado no ejecuta Vite ni proporciona HMR; editar la copia de trabajo no puede actualizar ese servidor.

La selección persistente actual se aplica a **todo el stack**. `stack start --working-tree` cambia los lanzamientos posteriores para todas sus aplicaciones y requiere una detención revisada de ese stack. `project reread` conserva una versión seleccionada. Actualmente no existe un conmutador durable por aplicación entre el código del árbol de trabajo y el de una versión. No reemplace una carga útil instalada ni redefina de forma privada una entrada del propietario para simular uno: eso omite la selección y puede perderse durante la recuperación.

Una transición confiable por aplicación requiere la misma selección de origen persistida en el arranque, la relectura y los diagnósticos, junto con una transición del propietario limitada a las aplicaciones seleccionadas. Debe preservar las identidades de los demás procesos, sobrevivir a una interrupción del controlador y conservar el origen anterior para revertir cambios. Hasta que ese contrato esté implementado y calificado, un stack que contenga servicios científicos o de producción compartidos no debe cambiarse al modo de desarrollo como corrección del frontend.

### Usar una aplicación de otro proyecto {#use-an-application-from-another-project}

Un consumidor puede fijar una aplicación a partir de una versión de productor compilada de forma independiente. La versión del productor ya debe existir en el almacén de versiones del controlador. Obtenga su ID y el `manifestSha256` exacto con `omnitron --json release show <release-id>`; Console muestra el mismo resumen en **Releases → Built with → Manifest SHA-256**. Registre ambos valores en la configuración del consumidor:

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

Compile el consumidor mediante el comando habitual `omnitron release build`. Este verifica las puertas de validación del productor, el tamaño y el resumen del archivo, la entrada congelada, el origen del paquete y el destino de ejecución. Un archivo antiguo sin esos registros no puede importarse. Un alias de consumidor cambia el nombre de la aplicación en su stack; no recompila el archivo ni reemplaza el SDK del productor. El consumidor transporta los bytes exactos del manifiesto del productor y su archivo, por lo que sigue siendo autónomo si la versión independiente del productor se elimina posteriormente del almacén. Las importaciones anidadas conservan cada referencia de productor y sus resultados independientes de las puertas de validación.

En **Releases → Artifacts**, expanda el origen de una aplicación para ver su repositorio y commit del productor, el commit del SDK, el destino y la cadena de manifiestos. La salida de texto y JSON de la CLI muestran el mismo origen por aplicación. Los campos de origen de nivel superior del consumidor siguen describiendo su propia compilación. Estos son datos de compilación registrados; las observaciones del lanzamiento actual permanecen en **Deployment state**.

Las aplicaciones importadas utilizan actualmente una instalación de versión **local** verificada. Prepare y seleccione la versión del consumidor como se describió anteriormente. El ejecutable de Node, la ABI y la plataforma del productor deben coincidir con el propietario de ejecución local, y su propio adaptador y dependencias deben permanecer dentro del archivo. Su directorio de trabajo predeterminado es el paquete instalado. Un `cwd` explícito puede nombrar datos mutables externos, pero no debe reintroducir código de ejecución ni dependencias de una copia de trabajo de desarrollo. Una entrada `releaseFrom` tampoco puede sobrescribir `bootstrap`, `script`, `releaseEntry`, `releaseRoot` ni habilitar un observador.

La preparación verifica el código sin ejecutar el bootstrap del productor. Los detalles de prerrequisitos y topología permanecen desconocidos hasta que su declaración esté disponible mediante el ciclo de vida normal de la aplicación; una importación sin resolver se informa de forma explícita. Al reemplazar una versión seleccionada, las comprobaciones de migración comparan el paquete real del productor y sus archivos de migración existentes. La falta de procedencia previa o los cambios en las migraciones aplicadas bloquean la actualización.

El despliegue remoto de una aplicación importada se rechaza antes de realizar cambios de aprovisionamiento o registro. Requiere declaraciones de despliegue capturadas por el productor y un propietario remoto compatible; una importación local no otorga esas capacidades. Los propietarios locales más antiguos pueden ejecutar el paquete verificado sin emitir un recibo de lanzamiento. La versión seleccionada y los archivos inspeccionados siguen siendo evidencia útil, pero ninguno se presenta como una identidad de proceso actual confirmada.

### Montar un artefacto de versión en un servicio Docker local {#mount-a-release-artifact-in-a-local-docker-service}

Utilice `infrastructure.artifactVolumes` cuando un servicio como una puerta de enlace necesite archivos incluidos en un artefacto de aplicación. Por ejemplo, una puerta de enlace puede servir el directorio `dist/public` de una aplicación fijada llamada `web`:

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

Declare `web` en `apps`. Establezca `enabled: false` cuando la puerta de enlace sirva sus archivos y el stack no deba iniciar ningún proceso web. El compilador de versiones incluye el artefacto referenciado, comprueba la declaración de montaje y registra cualquier programa de migración declarado. Compilar la primera versión del consumidor no requiere ningún stack en ejecución ni una instalación previa del consumidor.

Antes de iniciar el stack, prepare y seleccione la versión del consumidor. Omnitron verifica la carga útil instalada y monta su directorio en modo de solo lectura en `target`. El diagnóstico del stack en la CLI y Console indica el nombre de la aplicación, el servicio y el destino que aún esperan selección. La topología puede mostrar el servicio declarado antes de que su artefacto esté instalado.

### Leer el origen de la aplicación en ejecución {#read-the-executing-applications-origin}

Una aplicación empaquetada puede utilizar el punto de entrada público `@omnitron-dev/omnitron/runtime` para asociar su salida durable con los bytes admitidos para su lanzamiento. El bootstrap normal de Omnitron proporciona `RUNTIME_CONTEXT` mediante la inyección de dependencias de Titan antes de que se inicialicen los proveedores tempranos. Esto no añade una dependencia de Omnitron al propio Titan.

`InstalledRuntimeContext` tiene dos estados explícitos:

| Estado | Significado | Comportamiento de la aplicación |
| --- | --- | --- |
| `verified` | La entrada compilada, la carga útil instalada, el enlace del SDK, el ejecutable de Node y las opciones permitidas coinciden con el recibo privado de instalación. | Registra la identidad del productor y del consumidor junto con la nueva salida. |
| `unavailable` | El entorno de desarrollo o una instalación heredada carece de un contrato de origen compatible. | Informa una procedencia desconocida o rechaza una operación que la requiera. |

Los metadatos malformados, una carga útil modificada o un entorno de ejecución que no coincide lanzan `RuntimeOriginVerificationError`. Estos fallos nunca se convierten en un contexto no disponible. Los procesos secundarios de bootstrap verificados deben cargar módulos compilados desde la misma instalación comprobada. El desarrollo en árbol de trabajo conserva su ruta de carga habitual.

El contexto verificado contiene `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` y `observedAt`. Los artefactos importados conservan la versión, el manifiesto, el archivo, el commit del proyecto y el commit del SDK del productor original. El consumidor registra la versión seleccionada y el alias de la aplicación por separado. La preparación local y la generación de recibos remotos utilizan la misma correspondencia de origen. Cuando un propietario compatible verifica un enlace de consumidor, la CLI y Console agrupan sus aplicaciones bajo esa versión seleccionada y conservan cada productor original en la evidencia expandida. Por lo tanto, los distintos productores dentro de una misma versión de consumidor no se confunden con despliegues en conflicto. La evidencia de consumidor faltante o malformada nunca se convierte en una selección confirmada; los recibos de lanzamiento heredados conservan su significado original.
Las importaciones remotas siguen sujetas a las restricciones de despliegue descritas anteriormente.

`ownerAttestation` es explícitamente `null`: la verificación de la carga útil en el arranque no es un recibo de lanzamiento del propietario del proceso ni una verificación continua de la memoria en ejecución. Un propietario más antiguo puede ejecutar la aplicación mientras su identidad de lanzamiento permanece sin informar. El SDK de la aplicación no puede añadir capacidades de propietario no admitidas.

Para un script compilado independiente, llame a `verifyInstalledRuntime(new URL(import.meta.url))` antes de comenzar el trabajo. Esto verifica la entrada real del script; las variables de entorno, el HEAD de Git de una copia de trabajo de código fuente y la versión de un paquete no son sustitutos. Los DTO del navegador pueden utilizar `ArtifactIdentity`, `assertArtifactIdentity` y `parseArtifactIdentity` desde `@omnitron-dev/omnitron/runtime/identity` sin importar APIs del sistema de archivos ni de procesos. El análisis valida los seis campos de identidad; no admite un artefacto ni demuestra que un invocador haya proporcionado metadatos veraces.

Para un recopilador de datos, confirme una sesión de ingesta con este contexto antes de abrir un flujo externo y preserve esa identidad de sesión a lo largo del procesamiento posterior. No reetiquete filas históricas ni mensajes de otro productor con el entorno de ejecución actual del agregador. Mantenga explícita la evidencia histórica ausente.

### Empaquetar una versión específica del proyecto {#package-a-project-specific-release}

Utilice el punto de entrada headless `@omnitron-dev/omnitron/release-archive` cuando un proyecto añada su propio manifiesto firmado o artefactos nativos. Llene un directorio de preparación limpio con los archivos aprobados y luego genere los hashes antes de añadir su manifiesto.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` rechaza los enlaces simbólicos. El escritor de archivos también admite enlaces relativos internos para grafos de dependencias, ordena las entradas, conserva los bits de ejecución y elimina las marcas de tiempo del sistema de archivos. La creación exclusiva protege una versión existente cuando dos compiladores finalizan al mismo tiempo.

## Compilar e inspeccionar {#build-and-inspect}

Registra el proyecto y confirma su `pnpm-lock.yaml` en el repositorio. El commit de proyecto seleccionado determina cómo obtiene el controlador el framework.

- **Registro de paquetes.** Declara `@omnitron-dev/omnitron` en un importador del espacio de trabajo. El controlador resuelve la configuración del registro del proyecto, comprueba los archivos comprimidos originales frente a los resúmenes SHA-512 del archivo de bloqueo, verifica su commit de origen común y comprueba los archivos de paquete instalados. No es necesaria una copia local hermana de Omnitron. Los archivos comprimidos deben contener un `gitHead` completo; los paquetes más antiguos sin esa evidencia no pueden establecer su commit del framework. Las credenciales del registro pertenecen a la configuración del gestor de paquetes, no al manifiesto de la release.
- **Archivos comprimidos del framework confirmados.** Un espacio de trabajo puede fijar tarballs locales del framework en Git. Proporciona el commit de origen exacto con `--omni-commit <sha>`. El compilador de releases compila de forma independiente ese commit desde el origen seleccionado, compara el contenido del paquete con los archivos comprimidos, comprueba sus resúmenes SHA-512 en el archivo de bloqueo y verifica los archivos de paquete instalados. No es obligatorio ningún proveedor de alojamiento ni nombre de rama. Un manifiesto escrito por el proyecto consumidor no puede establecer el origen del paquete por sí solo.
- **Copia local enlazada.** Para el desarrollo del framework, apunta los enlaces del espacio de trabajo a una única copia local de Omnitron. El controlador compila los paquetes enlazados desde su clon limpio. Mezclar paquetes del framework enlazados y de registro hace que la compilación falle.

### Leer el resultado de la compilación {#read-the-build-result}

Un manifiesto conservado significa que el empaquetado finalizó; no significa que la release haya superado sus comprobaciones. La CLI y Console interpretan los mismos resultados registrados de compuertas y artefactos. `release build` termina con código **0** únicamente cuando todas las comprobaciones registradas se han superado y ningún artefacto ha fallado, **1** si alguna comprobación o artefacto ha fallado, y **2** cuando faltan comprobaciones o están sin terminar (incluidos `--skip-gates`, tiempos de espera agotados y comprobaciones terminadas forzosamente). Un fallo tiene prioridad sobre las comprobaciones sin terminar. Las señales y las excepciones anteriores de compilación conservan sus códigos de salida distintos de cero habituales.

Console marca una compilación fallida como con error, muestra el motivo específico de la compuerta o del artefacto y conserva su ID de release, manifiesto, registros y resultados individuales para su diagnóstico. Que las comprobaciones de compilación sean exitosas no autoriza el despliegue: la admisión de destino, origen, entorno de ejecución, rol y ciclo de vida sigue ejecutándose al seleccionar la release.

### Elegir un origen del SDK {#choose-an-sdk-source}

La ubicación del repositorio y la confianza son cuestiones independientes. Omnitron utiliza Git en lugar de la API de un proveedor de alojamiento para inspeccionar el historial de origen. GitHub, GitLab, servidores privados, réplicas y repositorios locales usan el mismo contrato. El repositorio oficial del paquete es un valor predeterminado proporcionado por sus metadatos, no un requisito de la plataforma.

Mantén los valores predeterminados del proyecto junto a sus compuertas de release existentes en el `package.json` del espacio de trabajo:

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

`repository` selecciona el origen real del SDK. `ref` es opcional: un `refs/heads/...` completo exige que el commit exacto pertenezca a esa rama; un `refs/tags/...` completo exige que coincida con esa etiqueta. Omitirlo no implica `main`. La configuración se lee desde el commit de proyecto seleccionado. La selección sigue un orden único: una invalidación de compilación, el campo confirmado `omnitron.framework` y, por último, los metadatos del repositorio del paquete del framework bloqueado. Los paquetes heredados sin metadatos de repositorio usan el repositorio declarado por el paquete compilador. El desarrollo enlazado usa su copia local enlazada a menos que se seleccione un origen explícito. Una configuración explícita no válida falla en lugar de seleccionar otro origen en silencio.

Una invalidación deliberada por compilación reemplaza esa selección:

A través de Console o RPC, seleccionar otro repositorio del SDK o proporcionar cualquier invalidación de entorno no vacía requiere una sesión de administrador vigente y una intención de auditoría duradera antes de que comience la compilación. Los scripts de origen y los ajustes de entorno para Git, gestores de paquetes o intérpretes pueden ejecutar código como el usuario del sistema operativo del controlador. La auditoría registra los nombres de las variables de entorno, nunca sus valores. Un objeto de entorno vacío no constituye una invalidación. Los operadores pueden seguir compilando proyectos registrados usando la configuración de origen confirmada y el entorno existente del controlador. La CLI local opera con el acceso existente del usuario del sistema operativo que la invoca; la validación del entorno sigue aplicándose.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Las integraciones y los formularios del navegador pueden validar la misma solicitud con la función pura `parseFrameworkSource` de `@omnitron-dev/omnitron/release-source`. Devuelve el contrato `FrameworkSource` y rechaza campos desconocidos, referencias ambiguas y credenciales; no descarga código ni concede permiso para compilar.

El cuadro de diálogo de compilación de Console expone las mismas opciones bajo **SDK source**. Las compilaciones ordinarias no necesitan campos adicionales. La CLI y Console informan del repositorio seleccionado, la referencia y el commit exacto en el progreso de la compilación. Las invalidaciones se registran con la solicitud de compilación, y el manifiesto resultante conserva el repositorio resuelto, el commit exacto y cualquier referencia requerida. Console deshabilita las invalidaciones si no hay acceso de administrador vigente o cuando un controlador más antiguo no informa compatibilidad; esos controladores conservan su comportamiento previo de selección de origen. Las credenciales deben permanecer en el agente SSH o en el asistente de credenciales de Git; las URL que contienen contraseñas o tokens HTTP se rechazan antes de registrar la solicitud.

Las descargas del registro utilizan la propia configuración, autenticación y cliente HTTP de pnpm. El espacio de trabajo limpio seleccionado proporciona `pnpm-workspace.yaml` y `.npmrc`; la configuración del usuario proporciona las credenciales, incluidos los comandos `tokenHelper` exclusivos del usuario. Los registros de ámbito, TLS y las opciones de proxy siguen la misma precedencia que la instalación congelada. La verificación de descargas nunca ejecuta ganchos de ciclo de vida de paquetes ni `.pnpmfile`. Los bytes comprimidos originales deben coincidir con el SHA-512 confirmado antes de que su contenido pueda establecer la identidad del paquete.

Ejecuta el controlador en un entorno ordinario sin redirecciones de repositorio u objetos de Git como `GIT_DIR` o `GIT_OBJECT_DIRECTORY`. La verificación de origen rechaza estas invalidaciones porque pueden cambiar qué repositorio se inspecciona. El ejecutor de releases hereda las claves de entorno ambientales. Una solicitud interna de registro que requiera eliminar una clave se rechaza antes de iniciar un worker; un entorno parcial no se trata como un entorno de proceso aislado. Los asistentes de credenciales de Git y la configuración de SSH siguen disponibles.

### Compilar desde orígenes locales {#build-from-local-sources}

La copia local de Git del proyecto registrado proporciona su commit seleccionado; no se requiere un servicio de alojamiento de proyectos accesible para clonar esas entradas locales. Usa explícitamente un repositorio local del SDK cuando su commit solo esté disponible en la máquina de compilación:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

El compilador sigue creando clones limpios, ejecutando la instalación congelada y las compuertas declaradas, y verificando el contenido de los archivos comprimidos. Se requieren dependencias preparadas o un registro accesible; elegir Git local no hace que los paquetes ausentes estén disponibles. Para una compilación totalmente sin conexión, prepara primero esas dependencias y cualquier fixture de las compuertas.

La publicación de origen es una observación separada en tiempo de compilación. Un repositorio local puede ser una entrada de compilación válida sin haberse publicado de forma remota. Un fallo de red o una ascendencia no disponible figura como **sin verificar**, no como prueba de que un commit no esté publicado. Las ramas de seguimiento remoto en caché por sí solas no demuestran la publicación. La política `release.requireOnRemote` del stack decide si se requiere una publicación remota confirmada para el despliegue. Cuando se omite o es `false`, la publicación no es un requisito previo; una release debe seguir cumpliendo todos los demás requisitos. Un `true` explícito sigue aplicándose, incluso para los productores importados. Las invalidaciones de origen no omiten compuertas, comprobaciones de sumas de verificación ni esa política. Estos estados nunca indican dónde se está ejecutando una aplicación. El uso sin conexión también requiere que los orígenes seleccionados, las dependencias y las compuertas declaradas estén disponibles en ese entorno.

En Console, **Releases → Built with** y el comando de la CLI `omnitron release show` identifican el origen del framework y el número de paquetes. Usa `--json` en la CLI para inspeccionar las versiones de npm registradas y los resúmenes de integridad. En un stack remoto, una release de registro requiere un propietario de ejecución verificado y un destino Node compatible. Su SDK de aplicación sigue siendo el grafo empaquetado exacto identificado por el productor; no tiene que compartir el commit del SDK del propietario. Una actualización del backend por sí sola puede dejar a un propietario más antiguo a cargo de las aplicaciones.

La admisión de releases obtiene evidencia nativa a través de las mismas credenciales SSH registradas, verificación de host y endpoint privado de Netron que la instalación. No infiere la compatibilidad a partir de la versión pública del demonio ni exige que una aplicación use el SDK del controlador. La sonda actual de propietario gestionado remoto admite instalaciones systemd en Linux; la instalación local verifica su propietario residente y su ejecutable nativo en el host local. Un propietario o una concesión del controlador modificados invalidan la prueba. Un propietario no disponible, un destino incompleto o un demonio acoplado producen un rechazo antes de cualquier migración o reinicio de aplicación. Repara la condición indicada y repite la comprobación de la release; cambiar una marca de compilación no establece compatibilidad.

Fija `--project-commit` para reproducir una compilación. Para orígenes enlazados, `--omni-commit` selecciona una revisión. Para paquetes de registro comprueba el commit exacto ya fijado por sus archivos comprimidos.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` incluye el paquete estático para el entorno de puerta de enlace de ese stack. El despliegue conserva los directorios de compilación montados por puertas de enlace en ejecución y detenidas, incluidas las puertas de enlace más antiguas que montan una compilación directamente. Un enlace `current-<project>-<stack>` ausente no identifica otra compilación: el montaje original permanece protegido frente a la limpieza de retención. Las pestañas del navegador existentes mantienen el acceso a sus recursos con hash de contenido cuando se publica una compilación más reciente.

`--keep-source` conserva los clones de compilación tras el éxito. `--skip-gates` registra las compuertas como no ejecutadas; no produce una release verificada adecuada para un stack que requiera esas compuertas.

Para ejecutar las comprobaciones existentes del espacio de trabajo como compuertas de release, declara los nombres de sus scripts en el `package.json` del espacio de trabajo. Por ejemplo, establece `"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}` cuando existan ambos scripts. Cada uno se ejecuta mediante `pnpm run` en orden con un límite de tiempo por compuerta (`1..1440` minutos enteros; las compuertas no listadas tienen un valor predeterminado de `120` minutos y cada `GateOutcome` registra `timeoutMs`). Los nombres de compuerta desconocidos o los tiempos de espera fuera de rango hacen fallar tanto la vista previa como la compilación, y el compilador vuelve a verificar la política de compuertas fijada en Git y los cuerpos de los scripts antes de cada compuerta. Un script fallido o interrumpido deja cada compuerta posterior marcada como `not-run`. Usa una definición de compuerta por espacio de trabajo. Un proyecto que proporcione tanto esta lista (o `gateTimeoutMinutes`) como `scripts/gates.mjs` falla la validación.

Lee los resultados de las compuertas y la lista de artefactos antes del despliegue. El manifiesto describe qué se compiló; la pista de auditoría del demonio describe qué release tomó un stack.

## Comprender qué se ha compilado y qué se está ejecutando {#understand-what-is-built-and-what-is-running}

Un proyecto posee múltiples stacks. Un lanzamiento es una compilación almacenada que
puede desplegarse en varios stacks; compilarlo o descargarlo no inicia ninguna
aplicación. Mantén estas observaciones separadas:

| Evidencia | Qué establece |
| --- | --- |
| Manifiesto de lanzamiento | Commits de origen, compuertas de compilación y artefactos empaquetados |
| Inventario actual del stack | Estado observado de los procesos, recuentos de aplicaciones y accesibilidad de los nodos |
| Último despliegue registrado | El registro de auditoría `stack.start` más reciente para ese stack |
| Atestación | Qué midieron las sondas, en qué stack y en qué momento |
| Instantánea de publicación en Git | El resultado registrado de la publicación del código fuente en el momento de la compilación; las compilaciones nuevas consultan el origen declarado |

En Console, selecciona el proyecto y abre **Lanzamientos**. **Estado de despliegue**
enumera sus stacks, ubicación, recuentos de aplicaciones en ejecución/configuradas y el
último despliegue registrado. La misma vista aparece en los detalles del lanzamiento y del
stack. Los enlaces de stack y lanzamiento conectan estas vistas. La lista de artefactos
cuenta el almacenamiento en el controlador, dentro del filtro del proyecto seleccionado. No
es un recuento de despliegues activos. **Carga alta del host** registra un promedio de
carga de cinco minutos del host de compilación superior a su número de núcleos de CPU
cuando finalizaron las comprobaciones; los resultados de las compuertas permanecen
separados.

Por ejemplo, `dev: stopped, Apps 0/6` y `test: running, Apps 6/6` describen dos stacks
configurados con solo el stack remoto en ejecución. Un lanzamiento histórico junto a
`test` no demuestra que esos procesos sigan usando esa compilación tras actualizaciones
posteriores. Los propietarios actualizados reportan recibos de inicio verificados: el ID de
lanzamiento, el SHA-256 del manifiesto original, el SHA-256 del artefacto, el ID de inicio
y la hora de verificación acompañan a cada observación de proceso. Console muestra
**Lanzamiento de inicio verificado** solo cuando cada aplicación observada en ejecución
cuenta con evidencia de inicio completa y coherente. Los pares faltantes, los propietarios
heredados, los manifiestos en conflicto y los lanzamientos mixtos permanecen explícitos. Un
recibo identifica el artefacto admitido en el inicio; no inspecciona de forma continua el
código ya cargado en memoria. Nunca infieras la identidad de inicio a partir del último
registro de auditoría, un nombre de directorio o un marcador de caché de compilación. Un
nodo inaccesible o una solicitud de inventario fallida permanece en estado desconocido, no
detenido ni vacío. Los recibos de inicio confían en el nodo, su propietario de proceso y el
sistema de archivos local; no son atestaciones remotas firmadas frente a un host
comprometido u otro proceso con los mismos privilegios de usuario del sistema operativo.

El propietario también reporta la `generation` actual de la aplicación, de forma
independiente del `launchId` de su recibo. El lector compartido requiere que estos
coincidan cuando el propietario proporciona una generación. Esto cubre workers en hilos,
grupos de procesos y aplicaciones solo de workers que no tienen un único PID principal;
`pid: null` no significa que una aplicación de este tipo se haya detenido. El reemplazo de
un proceso hijo invalida el recibo actual. Para las aplicaciones instaladas, el reemplazo
automático repite la verificación original del ejecutable y del entorno del cargador antes
de iniciar el proceso. Una vez que la membresía se estabiliza, el propietario comprueba de
nuevo el lanzamiento instalado y confirma únicamente los hijos del supervisor y los workers
del grupo exactos y activos observados durante esa comprobación. Un archivo modificado, una
admisión fallida, un worker faltante o una detención concurrente mantienen el motivo
explícitamente como **no reportado**. Por lo tanto, el reciclaje normal de workers puede
recuperar un recibo verificado sin reiniciar toda la aplicación. Un redimensionamiento
completado parcialmente puede confirmar los miembros reales; la disponibilidad y el número
de workers solicitado siguen siendo observaciones separadas.

Una generación obsoleta o malformada no puede rescatarse mediante un PID positivo. Los
propietarios anteriores sin generación conservan su lectura basada en PID; las
aplicaciones sin un PID principal permanecen como **no reportadas** hasta que un
propietario actualizado pueda observar su inicio. Una actualización del backend por sí sola
no puede inventar esta evidencia faltante. En stacks distribuidos, cada réplica física
lleva su propia generación y recibo; una fila agregada nunca sustituye a una réplica no
disponible.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Este comando de solo lectura utiliza el mismo modelo que Console. Un código de salida `0`
significa que las observaciones disponibles resuelven el informe; `2` significa evidencia
incompleta, incluido un lanzamiento actual no reportado o historial/inventario no
disponibles; `1` significa fallo del comando. El formato JSON separa `inventory`, `history`
y `runningRelease` por stack. Los formatos JSON anteriores de `list` y `show` conservan
`deployedOn` por compatibilidad e identifican su significado con
`deploymentEvidence: "audit-history"`.

Cuando falta evidencia de inicio o una instalación puede haber cambiado, usa **Inspeccionar
archivos instalados** en la fila de Estado de despliegue del stack, o
`--inspect-installed` en la CLI. Esta es una operación explícita de solo lectura disponible
para observadores; nunca se ejecuta durante el sondeo de estado y nunca reinicia
aplicaciones. El nodo vincula su lectura a observaciones recientes del propietario sobre el
proceso, la hora de inicio y el punto de entrada, y luego calcula el hash de los archivos
comprimidos retenidos y del arranque actual. El controlador compara el SHA-256 del archivo
**y el recuento de bytes** con cada manifiesto de proyecto coincidente.

El resultado separa un lanzamiento base retenido de las modificaciones instaladas. Un
arranque cambiado o una compilación de framework reportada diferente se marca como
**modificado**. Los artefactos reutilizados pueden coincidir con varios lanzamientos: todos
los candidatos permanecen visibles como ambiguos. Un arranque coincidente es solo una
comprobación parcial de la instalación; otros archivos y la memoria cargada no han sido
verificados. Las observaciones en disco nunca crean recibos de inicio. Los archivos
comprimidos faltantes, los backends de nodo no compatibles, las marcas de compilación no
disponibles, los errores de catálogo y los cambios durante la inspección permanecen
explícitos, en lugar de convertirse en una falsa coincidencia. El JSON añade una colección
`installed` separada sin cambiar `runningRelease`; las modificaciones, la ambigüedad o una
inspección incompleta también devuelven el código de salida `2`.

La inspección está acotada: un escaneo por nodo, como máximo 32 identificadores de
aplicación, ocho archivos comprimidos por instalación, 512 MiB por archivo comprimido y
2 GiB de entrada de archivos comprimidos por nodo. Los subprocesos de archivos comprimidos
tienen plazos límite de diez segundos y salida acotada; el trabajo en disco del nodo tiene
un plazo límite de 45 segundos. Un stack inspecciona como máximo 16 nodos con cuatro
solicitudes concurrentes e informa de cualquier nodo excluido por el presupuesto de tiempo.
Las instalaciones más grandes o fuentes faltantes requieren una investigación de integridad
independiente. No se aceptan rutas de archivos, variables de entorno ni contenidos de
archivos comprimidos por parte del observador.

La etiqueta neutral **Historial: test** indica un despliegue registrado. **Git:
publicación registrada** indica que el manifiesto registró un resultado positivo de
publicación del código fuente. **Git: fuente no publicada** indica que registró un
resultado negativo, incluida una fuente explícitamente local. **Git: sin verificar** indica
que el compilador no pudo establecer la publicación. Estas etiquetas describen evidencia del
código fuente, no la ejecución en localhost, el estado de carga al almacén de artefactos ni
la disponibilidad actual de un servidor Git.

Las compilaciones nuevas consultan las ramas y etiquetas actuales del origen declarado. Las
referencias remotas en caché por sí solas no pueden establecer la publicación. Los
manifiestos anteriores conservan la observación más débil de seguimiento remoto realizada
por su compilador; actualizar Console no refuerza ni reescribe esos recibos. Vuelve a
compilar para obtener la nueva observación. La política de stack `requireOnRemote` existente
continúa evaluando el resultado registrado para que una actualización no invalide
silenciosamente los lanzamientos fijados ni la reversión.

Las configuraciones importadas conservan su espacio de nombres de tiempo de ejecución. El
estado de despliegue une ese espacio de nombres al proyecto/stack canónico y elige el
registro más reciente. Los registros en conflicto o las marcas de tiempo no válidas
permanecen como incertidumbre explícita; no se necesita ningún registro de proyecto
adicional.

El punto de entrada seguro para navegador `@omnitron-dev/omnitron/release-reading` exporta
`readReleaseDeploymentState`, `stackDeploymentHistory` y `readSourcePublication` para
otros clientes. Compone las APIs existentes de stack y auditoría sin aprovisionar, iniciar,
detener ni desplegar nada.

## Identidad de las dependencias {#dependency-identity}

Para el desarrollo local del SDK, ejecuta `omnitron sdk init` para instalar o actualizar el hook de pnpm administrado. Las anulaciones relativas `file:` y `link:` se resuelven desde el espacio de trabajo consumidor en el perfil de desarrollo, incluidas las dependencias transitivas. Usa `omnitron sdk registry` para paquetes publicados u `omnitron sdk vendored` para archivos comprimidos confirmados en el repositorio.

El paquete local transporta paquetes del espacio de trabajo y anulaciones locales de
archivos comprimidos `file:`. Solicita a pnpm las anulaciones efectivas, valida el nombre
del paquete de cada archivo comprimido y registra su versión y SHA-256 en `BUNDLE.json`.
El destino instala esos mismos bytes. Un archivo comprimido faltante o fuera de su espacio
de trabajo de origen hace fallar la compilación en lugar de seleccionar silenciosamente el
paquete publicado. La copia se verifica nuevamente antes de completar el paquete; modificar
un archivo comprimido durante el empaquetado hace fallar la compilación. El contenido de los
archivos comprimidos, la configuración de resolución y los archivos de bloqueo también
participan en la caché de compilación de la aplicación, incluidos los reemplazos de la
misma versión.

Las dependencias directas y las dependencias opcionales utilizan la misma anulación que los
consumidores transitivos. También se conservan las anulaciones de versión del registro. Los
binarios específicos de la plataforma se instalan en el destino; nunca se copia un árbol
`node_modules` de macOS a Linux. Después de publicar una dependencia en npm, actualiza su
versión y su archivo de bloqueo, elimina su anulación de archivo comprimido local y
verifica una instalación limpia antes del despliegue.

### Verificar una dependencia desde el registro {#promoting-a-dependency-from-npm}

Para un lanzamiento coordinado de Xec o Kysera, compara cada versión exacta con el
SHA-512 guardado del publicador. Una carga aceptada, una etiqueta de distribución y un
tarball descargable pueden volverse visibles en momentos distintos. Descarga por nombre de
paquete y versión exacta desde una caché limpia para usar el mismo índice que una
instalación. Si esta lectura devuelve `ETARGET` después de que npm haya aceptado la carga,
conserva el recibo original y reintenta la lectura a medida que se actualiza el índice del
registro.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Compara el SHA-512 de los bytes descargados tanto con la integridad del registro como con
el recibo de preparación (Omnitron 0.4.46 fija Xec `0.13.11` y Kysera `0.10.8`). Una vez
que todo el lote coincida, actualiza los manifiestos y el archivo de bloqueo juntos. Mantén
cualquier excepción de antigüedad mínima de lanzamiento acotada a una versión de paquete
exacta y verificada. Ejecuta dos compilaciones desde checkouts limpios independientes con el
mismo ejecutable de Node, la misma versión de pnpm y el mismo destino. Compara el entorno
de ejecución, los archivos comprimidos de la aplicación y los recursos estáticos, y luego
prueba la admisión de los archivos comprimidos resultantes frente al entorno de ejecución de
destino. Los registros de lanzamientos activos continúan haciendo referencia a sus
resúmenes criptográficos originales.

### Seguir una transferencia remota {#following-a-remote-transfer}

Abre **Despliegues** en el espacio de trabajo del proyecto o ejecuta
`omnitron --json stack progress <project> [stack]`. Cada inicio de stack remoto asigna un
ID de operación al aprovisionamiento y la entrega entre sus nodos. Expande **Detalles de
transferencia** para copiar ese ID, la marca de tiempo o el lanzamiento seleccionado. Dos
stacks que comparten un host y un nombre de aplicación tienen observaciones separadas. El
último informe de cada stack, nodo y aplicación se mantiene en la memoria del controlador.
Un controlador anterior puede proporcionar informes sin identidad de espacio de trabajo.
Console los mantiene detrás de un control explícito. Usa **Auditoría** para los inicios
registrados y **Lanzamientos** para obtener evidencia de qué artefacto cargó un proceso.

## Validar checkouts de código fuente enlazados {#validate-linked-source-checkouts}

Las aplicaciones en desarrollo pueden compartir un checkout hermano de Omnitron. El
compilador de lanzamientos reproduce esa disposición relativa con clones limpios de commits
fijados. Las herramientas de la aplicación pueden usar la misma validación a través del
punto de entrada exclusivo de Node `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

El planificador rechaza múltiples raíces de código fuente externas, destinos que no son del
espacio de trabajo y disposiciones que escapan del directorio de compilación aislado. Las
herramientas también deben comprobar que los enlaces instalados y los manifiestos de
paquete existan. Las dependencias publicadas no necesitan una disposición de checkout
hermano. No reemplaces esta validación por un recuento permitido de enlaces: añadir un
módulo de framework no cambia si una disposición es reproducible.

Al verificar un archivo de bloqueo predecesor parcheado durante una primera transición de
registro con ámbito, `@omnitron-dev/omnitron/source-layout` también exporta
`previousPrismLayout(lockfile, selector, digest)` (que requiere un selector exacto
`'@omnitron-dev/prism@<semver>'` y un resumen SHA-256 de 64 caracteres hexadecimales que
coincida con `patchedDependencies` del archivo de bloqueo y con `patch_hash` de cada
instantánea de Prism). `readReleaseGraph` y `readFrameworkLayout` continúan rechazando todos
los parches locales de `@omnitron-dev/*` en los lanzamientos candidatos.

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

Una atestación registra lo que las sondas midieron sobre un lanzamiento en un stack con nombre.
El éxito de la compilación por sí solo no demuestra que la aplicación desplegada funcione.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` prepara las propias sondas del lanzamiento en el nodo del stack y las ejecuta
bajo su concesión de despliegue. El proyecto proporciona su implementación de sondas.
El daemon registra los resultados y la procedencia de los orígenes de las sondas.

Para enviar en su lugar un resultado ya recopilado:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Use un único modo de entrada: `--on-node` o `--from`. El daemon comprueba la vigencia de la
atestación frente al historial de despliegues. Un fallo de sonda registrado sigue siendo un
fallo; almacenar el resultado no lo convierte en una puerta aprobada.

## Mover un lanzamiento entre máquinas {#move-a-release-between-machines}

Configure `releaseStore` en la configuración del daemon y guarde su credencial
en la bóveda. Los comandos de transferencia utilizan el almacén de artefactos:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Una operación pull comprueba el lanzamiento recibido antes de hacerlo disponible localmente.
`--root <dir>` cambia el directorio raíz local de lanzamientos. `push --repair` reescribe objetos
cuando se detectó que un almacén estaba dañado; es una operación de reparación explícita.

### S3 privado en un nodo de compilación {#private-s3-on-a-build-node}

Un único bucket S3 puede dar servicio a compiladores en distintas máquinas. Use su endpoint HTTPS cuando los compiladores puedan alcanzarlo directamente. Para un servicio MinIO enlazado a loopback, configure el compilador en el host de almacenamiento con su endpoint local. En otros compiladores, agregue una ruta SSH al mismo bucket en la configuración del daemon. Omnitron utiliza Xec para abrir un socket de reenvío privado para cada transferencia. La CLI, los trabajos de compilación y Console utilizan la misma configuración.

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

La cuenta de servicio SSH solo necesita reenvío local a la dirección loopback numérica y al puerto declarados. Restrinja su clave a ese destino. Mantenga deshabilitadas las sesiones de shell, el reenvío de agente, los PTY y el reenvío remoto. Una clave privada cifrada puede nombrar una entrada de la bóveda en `ssh.passphrase`. Antes de habilitar la ruta, verifique la huella del servidor SSH mediante el registro del nodo u otro canal de confianza. La clave S3 controla el acceso de forma independiente. Limite un escritor a los objetos de su proyecto y otorgue a los lectores únicamente el acceso necesario para obtener lanzamientos verificados.

Ejecute `omnitron release preflight` o abra **Releases → Build a release** para ver el destino configurado. Esta inspección lee la configuración. Confirme la entrega real publicando un lanzamiento verificado, descargándolo con pull en otro host y comparando el SHA-256 del índice. Una ruta SSH cerrada aborta la transferencia. Repetir la operación comprueba el índice S3. Los endpoints loopback en máquinas distintas apuntan a servicios separados salvo que la ruta esté configurada. Actualice todos los clientes participantes antes de introducir la configuración SSH opcional o de escribir índices de formato 2 en un bucket compartido.

Para un almacén compartido, emita credenciales de escritura independientes para el prefijo de cada proyecto y credenciales de solo lectura para sus consumidores. Otorgue a los escritores PUT condicional y GET sobre los objetos de su proyecto. Mantenga la identidad administrativa en el host de almacenamiento. Valide el acceso con un lanzamiento sintético antes de asignar un perfil operativo. Un lector debe fallar al escribir, un compilador debe fallar al escribir en el prefijo de otro proyecto y un GET anónimo de un índice conocido debe fallar. Compare el resumen real del índice y los bytes del archivo comprimido después de un pull en cada host participante y después de una transferencia interrumpida.

Una cuenta OpenSSH exclusiva para reenvío puede usar `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` y `MaxSessions 0`. Deshabilite el reenvío de sockets Unix e inverso, el reenvío de agente, X11 y la asignación de PTY para esta cuenta. Emita una clave separada por nodo y haga que las claves públicas autorizadas sean legibles por la cuenta. Confirme la política efectiva de `sshd -T -C` y pruebe un destino permitido y uno rechazado. Mantenga las credenciales SSH y las credenciales S3 en sus respectivas bóvedas de nodo.

Compruebe el soporte de seguridad del servidor S3 así como su compatibilidad con escrituras condicionales. La imagen archivada de MinIO Community de septiembre de 2025 acepta escrituras falsificadas con tráiler sin firmar bajo las condiciones documentadas en el aviso del proveedor. Un bucket aislado y una red privada no verifican la firma de una solicitud. [Aviso de seguridad de MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Conservar artefactos recuperables {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Sin `--yes`, prune informa qué eliminaría. Por RPC (`OmnitronRelease.prune`)
y en Console **Releases → Prune**, la eliminación requiere el resumen `review` hexadecimal de 64 caracteres
devuelto por la vista previa (el parámetro heredado `apply: true` se rechaza) y admite
filtrado por proyecto. La depuración aplicada protege los lanzamientos nombrados por los registros de despliegue
más recientes y las selecciones activas de stack (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`, y evidencia de trabajadores
o consumidores). Si ese historial no está disponible
o un lanzamiento registrado no tiene identidad, la depuración aplicada normal se rechaza. Esta
protección no atestigua la identidad del proceso actual; conserve explícitamente los artefactos de recuperación
e investigue los despliegues fuera de banda antes de eliminar.

Conservar un artefacto es solo una parte de la recuperación. Una aplicación anterior
aún debe ser compatible con el esquema actual. Consulte
[Preparación para producción](../deployment/production-readiness.md).

## Integración de herramientas del proyecto {#project-tool-integration}

Las sondas específicas de la aplicación y las herramientas de cuenta pertenecen al repositorio
de la aplicación. Omnitron proporciona el transporte de nodos, la coordinación de despliegues y
las direcciones de contenedores.

El entorno del contenedor utiliza `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` y `<PROJECT>_GATEWAY_CONTAINER`. El espacio de nombres
proviene del nombre del proyecto registrado, en mayúsculas y con los signos de puntuación reemplazados
por guiones bajos. Los valores utilizan el prefijo de contenedor real del stack. Por lo tanto, un proyecto
llamado `sample` recibe `SAMPLE_PG_CONTAINER`, incluso si sus
contenedores usan un prefijo personalizado.

Este contrato permite que una aplicación privada siga siendo un banco de pruebas de integración
sin hacer que su identidad forme parte del framework.

Las herramientas TypeScript del lado del operador pueden importar `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` y
`StackInfrastructureManager` desde `@omnitron-dev/omnitron/operations`.
Este es un punto de entrada de servidor/CLI: manténgalo fuera de los paquetes para navegador y deje que el
daemon conserve las credenciales de transporte en su bóveda. Los pipelines habituales de la CLI y de Console
siguen siendo la interfaz para ejecutar y rastrear despliegues.

### Verificar un recibo de despliegue {#deployment-target}

Un Pipeline puede finalizar con éxito después de preparar una compilación. Para saber si
también activó la aplicación prevista, compruebe por separado el destino guardado y el
recibo de ejecución. Las utilidades en
`@omnitron-dev/omnitron/deployment-target` responden tres preguntas.

| Pregunta | Comprobación |
| --- | --- |
| ¿Es esta la ruta prevista? | `registeredDeploymentTarget` lee `OMNITRON_DEPLOYMENT_TARGET` desde un paso Xec incondicional sin reintentos ni dependencias. El destino vincula proyecto, stack, ID de nodo, commit del operador, revisión y resumen del artefacto. El nodo debe coincidir con el paso. |
| ¿Fue esta la solicitud revisada? | `matchesDeploymentRequest` compara los ID de ejecución y de Pipeline, la revisión de definición esperada, el destino y el resumen de revisión opcional. Una ejecución parametrizada no puede calificar. |
| ¿Informó activación? | `deploymentConfirmed` requiere éxito para la ejecución y el único paso Xec, código de salida cero y una línea JSON final que contenga únicamente `status: "confirmed"` y el `deployment` coincidente. |

Use `checkedDeploymentCatalog` en los dos primeros resultados del descubrimiento con ámbito.
Rechaza filas no relacionadas de controladores más antiguos que ignoran el ámbito.
Una ruta guardada no otorga autoridad. Para conocer el estado actual del proceso, consulte
[el lanzamiento en ejecución](#understand-what-is-built-and-what-is-running).

## Referencia de comandos {#command-reference}

| Comando | Propósito |
| --- | --- |
| `omnitron release build <project>` | Compila commits fijados del proyecto y del entorno de ejecución |
| `omnitron release list` | Lista los artefactos del controlador y el historial de despliegues registrado |
| `omnitron release status <project>` | Observa la ubicación del stack, el estado del proceso y el historial de despliegues separado |
| `omnitron release show <id>` | Inspecciona commits, puertas y artefactos |
| `omnitron release attest <id>` | Registra resultados de sondas para un stack |
| `omnitron release push <id>` | Sube al almacén de artefactos configurado |
| `omnitron release pull <id>` | Obtiene y verifica un lanzamiento almacenado |
| `omnitron release prune` | Previsualiza o aplica la retención |

Use `--help` en un comando para ver su conjunto completo de opciones.

## Preparar sin dañar el lanzamiento en ejecución {#prepare-without-damaging-the-running-release}

La instalación remota de aplicaciones utiliza un directorio separado identificado por la versión
del paquete y el resumen del artefacto. Reinstalar una versión del paquete no borra el directorio
actualmente en ejecución. Una transferencia fallida, una validación de archivo fallida o una comprobación de destino fallida
dejan intactos los archivos existentes de la aplicación. Los lanzamientos verificados nunca instalan
paquetes al llegar. La ruta explícita heredada del paquete de desarrollo tiene comprobaciones separadas
de instalación y de motor; no es una alternativa de respaldo para un lanzamiento verificado rechazado.

El recibo de instalación registra el SDK de aplicación y la carga útil sin cambios,
las identidades de productor y consumidor, el destino de ejecución exacto y el enlace físico de propietario.
Se rechaza reutilizar el recibo de otro propietario incluso cuando sus bytes de SDK
coinciden. La preparación no evalúa ningún módulo de aplicación. Una entrada instalada
debe superar su comprobación de recibo antes de la introspección de arranque o la ejecución de scripts;
un recibo faltante o modificado no puede convertirla silenciosamente en una aplicación de desarrollo.

Para cada nodo, todos los artefactos seleccionados deben instalarse y migrar con éxito antes de publicar nuevas definiciones de arranque. Si una preparación falla, no se activa ningún candidato en ese nodo. Es posible que migraciones anteriores exitosas ya hayan realizado commit: esto no es una transacción entre bases de datos de aplicaciones. Utilice cambios de esquema retrocompatibles y copias de seguridad verificadas de la base de datos.

La publicación conserva las definiciones de aplicaciones fuera del despliegue seleccionado, actualiza las rutas de lanzamiento del contrato explícito de actualización de host manteniendo sus hooks y escribe archivos privados de arranque mediante reemplazo atómico de archivos. Una instantánea privada de registro en el nodo permite restaurar la configuración anterior tras un fallo de publicación o registro. Una publicación multiarchivo puede interrumpirse; la comprobación previa de actualización de host rechaza configuraciones inconsistentes. La restauración de la configuración no demuestra por sí sola que los procesos en ejecución hayan sido revertidos; inspeccione la salud de la aplicación y el resultado del despliegue.

### Compilar por delante del checkout en ejecución {#published-source}

Suponga que un checkout registrado limpio debe permanecer en la revisión A mientras su
rama publicada está lista para la revisión B. Para una operación `xec update stack-auto`,
coloque un objeto `publishedSource` bajo `builder` en una política privada
separada. Acepta exactamente tres campos.

| Campo | Evidencia requerida |
| --- | --- |
| `localCommit` | SHA completo de A. La rama en checkout, su referencia de rama local y HEAD deben coincidir. |
| `commit` | SHA completo de B, un commit diferente descendiente de A. La referencia de seguimiento remoto local y la rama anunciada por el remoto deben apuntar ambas a B. |
| `remoteSha256` | SHA-256 en minúsculas de la URL de obtención aprobada, sin salto de línea final. El remoto debe tener una URL de obtención y una URL de envío idéntica. |

El emisor compila una instantánea limpia a partir de la referencia de seguimiento verificada, dejando
intactos el checkout registrado y sus dependencias. Un cambio en cualquiera de las
revisiones o en el remoto antes del despacho bloquea la actualización. Mantenga la misma
política para la revisión, preparación, activación y conciliación tras una respuesta
perdida. Un cambio posterior de rama no puede indicarle si una operación despachada
se ejecutó. Inspeccione su recibo antes de tomar otra decisión.

Este modo excluye `--watch`. Omita `publishedSource` para seguir la rama local.
Para una transferencia de backend, verifique por separado cualquier
[recibo de montaje histórico](./backend-handoff.md#historical-mounts).

### Pruebas selectivas, compilaciones de emisor y paquetes sin conexión {#selective-tests-and-issuer-builds}

- **Vista previa y ejecución selectiva de pruebas:** previsualice qué puertas de prueba ejecutaría una compilación en una revisión fijada antes de iniciarla:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (al pasar el `--test-scope <digest>` devuelto se vincula la compilación a esa selección exacta; tenga en cuenta que los clones superficiales sin historial de `--test-base` no pueden demostrar un conjunto afectado). Los proyectos que implementan puertas selectivas exponen
  `scripts/gates.mjs --only=...`. Los stacks que importan artefactos de productor también pueden
  aplicar `release.requiredProducerGates` en `StackReleaseRequirements`.
- **Compilaciones de emisor y paquetes de registro sin conexión:** delegue la compilación de versiones a
  un nodo emisor inscrito con `omnitron release build ... --issuer <node-id> --run-id <uuid>`
  (o inspeccione el plan de compilación con `omnitron release plan-build ... --capture-for --workflow --issuer ...`).
  Para compilaciones de emisor en Linux x64 sin acceso en vivo al registro, proporcione un espejo
  sin conexión verificado mediante `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Verificación sin conexión de subárbol web y de `sourceStamp` nativo:**
  `inspectReleaseArtifact` verifica tanto `subtree: { directory, manifestSha256, artifactSha256 }`
  para compilaciones web estáticas como `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`
  (`outputsSha256`) para artefactos nativos.
- **Adopción del SDK integrado y preparación de reversión:** integre una revisión limpia de Omnitron
  con `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>`
  y adóptela mediante `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`.
  Antes de cambiar un stack consumidor a una nueva versión del SDK de registro, prepare su
  instantánea de reversión con
  `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>`,
  y luego inspeccione el token preparado resultante con
  `omnitron sdk registry --prepared <token> [--start-stopped] --check`
  (`--prepare` y `--check` son mutuamente excluyentes, y `--previous` requiere
  `--registry-artifacts`).

### Grupos de activos estáticos inmutables {#immutable-static-asset-pools}

Para evitar `ChunkLoadError` cuando los usuarios mantienen pestañas abiertas entre despliegues de frontend, conserve los activos anteriores con hash en el grupo de activos inmutables del host en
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
registra un manifiesto pendiente duradero para la recuperación ante fallos y sirve respuestas `404`
genuinas con `Cache-Control: no-store` para los activos ausentes (nunca un HTML
de respaldo de SPA). Los scripts de despliegue del lado del servidor pueden usar `RemoteDeployer.carryPreviousBuildForward`
(con ámbito de propietario), `immutableAssetsRoot(owner)`, `publishLocalAssets` y
`verifyLocalAssets` (`LocalAssetProof`) de
`@omnitron-dev/omnitron/operations`.

### Preparar un gateway mientras el sitio anterior atiende tráfico {#prepare-gateway}

Para un gateway directo, solicite la preparación durante la **primera** entrega de Files.
Desde una copia de trabajo compilada del controlador con una política de aplicación revisada, deténgase
en la preparación para inspeccionar el resultado antes de realizar el cambio.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

La preparación verifica el árbol candidato mientras el sitio original permanece en vivo.
Una preparación existente conserva sus entradas originales. En la activación, la
transición `preserve` comprueba la infraestructura en ejecución y los árboles
de origen y destino revisados. Un retorno también comprueba la generación seleccionada.

Si la versión cambia un módulo de OpenResty existente, ambos pares deben admitir
`--stage-gateway-lua`. Inclúyalo junto con `--stage-direct-gateway` en la
primera preparación. Solo puede cambiar un archivo regular `lua/<name>.lua` con modo `0644`
en el árbol montado. El directorio debe permanecer montado en modo de solo lectura
en el mismo contenedor de gateway.

Durante la detención retenida, el receptor verifica los bytes montados, prueba la
configuración y permite una recarga tras la validación. Debe observar trabajadores
de reemplazo estables bajo el mismo proceso maestro. El aislamiento de mantenimiento del gateway usa
compare-and-set en Redis Lua sobre las claves de despliegue y aviso, y tanto las actualizaciones de host como los
despliegues de aplicaciones verifican `/` y `/api/main/health` (exigiendo JSON
`status: "online"` y rechazando un HTML de respaldo de SPA) bajo una misma generación de gateway
y token de sonda. El envío de despliegue de aplicaciones usa
`OmnitronProject.dispatchReviewedRelease` (vinculando contadores de intento de controlador de un solo uso
para que un envío interrumpido pueda reanudarse una vez de forma segura, exigiendo 3 observaciones recientes
saludables con al menos 5 segundos de diferencia y verificando `builder.sdk` y los
identificadores del grupo de trabajadores); los despliegues desatendidos en Linux también pueden ejecutarse mediante
`pnpm exec xec update deploy <policy>`. Si falta una respuesta o los trabajadores
se desvían, conserve ambas compilaciones, el registro de detención y el diario del receptor. Reconcilie
la operación antes de realizar otra acción. No repita la recarga.

Si se rechaza una carga de gateway directo antes de la publicación, la CLI receptora finaliza
con `GATEWAY_UPLOAD_REFUSED` y conserva el diario del receptor sin modificar
el selector activo ni las aplicaciones en ejecución. Tanto el controlador como la CLI
receptora pueden revisar un único reintento exclusivo de archivos estáticos:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Omita `--stage-direct-gateway` y `--stage-gateway-lua` en la revisión y el reintento; Xec
recupera las entradas de preparación originales desde el diario de preparación. La revisión verifica
la solicitud original, ambos árboles de aplicación instalados en el receptor, el selector
activo y la evidencia de rechazo (el protocolo 1 comprueba la única carga rechazada intacta
que coincide en tamaño de archivo y SHA-256; el protocolo 2 verifica el sello de rechazo
tipado). El reintento prepara únicamente el árbol estático sin reinstalar aplicaciones,
cambiar el selector ni recargar el gateway.

Para un stack local de árbol de trabajo con contenedores preservados, consulte
[`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) para revisar y
certificar un cambio local de `lua/*.lua` frente a confirmaciones de Git y archivos montados activos.
Tras un arranque en frío en un stack local deshabilitado sin ningún monitor de infraestructura
activo, revise primero los contenedores retenidos con
`omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (que
marca `coldGateway: true` y requiere un `--review <digest>` explícito para registrar
`retainedGatewaySha256`) y luego ejecute
`omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`.
Confirmar el gateway en frío mantiene las aplicaciones detenidas (`savedStart: null`,
`launch: "separate-review-required"`) y no autoriza un lanzamiento, actualización de SDK,
copia de seguridad ni migración de base de datos.

`omnitron fleet publish-assets` conserva por separado los activos públicos inmutables.
Elija un ID de nodo o `--local` y proporcione `--request` con el propietario y los
inventarios de origen fijados. El recibo informa los archivos añadidos y reutilizados.
Esto permite mantener disponibles para los navegadores los fragmentos antiguos con hash tras un cambio.

El protocolo de despliegue utiliza comandos ocultos del receptor ejecutados como la cuenta
de servicio inscrita con descriptores de archivo privados `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`,
límite de 512 MiB) y comprobaciones de identidad de descriptor antes de la publicación:
`omnitron fleet verify-published` verifica ambos árboles de aplicación instalados y la
evidencia del propietario, `omnitron fleet probe-static` comprueba la cuenta de servicio y el
directorio de bloqueo privado, `omnitron fleet receive-static` transmite y valida
el archivo por stdin, `omnitron fleet review-static` inspecciona la evidencia de rechazo
en modo de solo lectura, `omnitron fleet select-static` comprueba o cambia el selector directo
y `omnitron fleet gateway-operation` gestiona una publicación aprobada. Ejecute el
flujo de trabajo de despliegue revisado en lugar de invocar estos procesos manualmente. Consulte la
[guía de actualización de hosts](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-UPGRADES.md).

Para las migraciones aditivas de PostgreSQL que requieren preparar una versión de retorno compatible
del mismo SDK (`xec recovery-handlers`), verificar programas históricos de migración del registro
(`reviewRegistryCliRelease`) y coordinar un propietario de datos de PostgreSQL inscrito
(`xec migrate-release`), consulte
[Migraciones aditivas de PostgreSQL revisadas](./migrations.md#reviewed-additive-postgres-migrations).

### Verificar el próximo inicio del daemon {#verify-daemon-startup}

Antes de una actualización controlada del daemon, Omnitron compara el inventario en servicio con la configuración que un daemon nuevo cargaría desde el disco. Las aplicaciones faltantes o las rutas de versión obsoletas fallan en la verificación previa antes de detener el daemon. El ejecutable real de Node de un daemon bifurcado se captura y se reutiliza para el reinicio controlado, sin cambiar el enlace global de Node del host. Las actualizaciones de systemd conservan la vinculación de tiempo de ejecución capturada de la unidad. Las comprobaciones de estado específicas de cada aplicación deben superarse después de la restauración.

Los nodos nuevos sin un entorno de ejecución usan Node 22.23.4 de forma predeterminada. Los entornos de ejecución existentes no se reemplazan globalmente mediante un despliegue. Verifique la compatibilidad del motor de la aplicación y utilice una configuración de entorno de ejecución o supervisor con ámbito explícito al actualizar un host que ejecuta otro software.
