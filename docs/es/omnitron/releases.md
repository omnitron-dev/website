---
id: "es/omnitron/releases"
slug: "/es/docs/omnitron/releases"
title: "Versiones y verificación"
description: "Compila a partir de commits fijados del proyecto y del entorno de ejecución, verifica los artefactos, realiza la atestación en un stack y conserva una ruta de recuperación."
locale: "es"
canonicalId: "omnitron/releases"
canonicalSha256: "e028a816d5103a3f"
---

# Versiones y verificación {#releases-and-verification}

`omnitron release` separa la compilación de un artefacto de su despliegue. Una versión
registra el **commit del proyecto** y el **commit de Omnitron** usados para compilar sus
aplicaciones. La compilación se ejecuta en clones limpios y almacena sus controles de validación, artefactos
y manifiesto.

## Desarrollo local del SDK y despliegues desde el registro {#local-sdk-development-and-registry-deployments}

[Configura el registro](../getting-started/package-registry.md#project) para tu espacio de trabajo. Asigna un lector independiente al ejecutor de compilación. Verifica que las versiones fijadas estén disponibles antes de crear una versión.

Confirma en el repositorio las versiones exactas de la plataforma en tu catálogo de pnpm y el archivo de bloqueo de registro resultante. Con una copia local del framework, `omnitron sdk init` prepara un pequeño
hook de pnpm para el repositorio consumidor. Confirma ese hook y su archivo de bloqueo actualizado.
Detén las aplicaciones del árbol de trabajo antes de cambiar sus dependencias instaladas.
Desde el espacio de trabajo consumidor:

```sh
omnitron sdk dev /work/framework --stack dev
```

El comando compila los paquetes seleccionados y verifica su resolución física
entre los importadores del espacio de trabajo. Un perfil privado en `.omnitron/dev-sdk` proporciona
las anulaciones locales y el bloqueo de pnpm para las instalaciones normales, los comandos de prueba y los IDE.
Mantén el comando en ejecución mientras editas la plataforma. Observa los cambios en el código fuente,
espera a que las compilaciones tengan éxito y luego actualiza las aplicaciones en línea afectadas cuya
política de observación esté habilitada en el stack local indicado. Un frontend de Vite puede servir los
módulos compilados de los paquetes seleccionados a través de su ruta normal de HMR. Omite `--stack`
para encargarte tú mismo de recargar las aplicaciones. Usa `--no-watch` para instalar el perfil
por separado. Reanuda con `omnitron sdk dev --stack dev`. La selección guardada persiste,
pero el observador es un proceso en primer plano: se detiene cuando ese comando finaliza.

Al cambiar la selección, primero se conserva la instalación de dependencias actual y
los resultados de compilación en `OMNITRON_DEV_CACHE`. Esta copia de recuperación es independiente de las
copias de seguridad de la base de datos de la aplicación: permite que `sdk recover` restaure los
bytes exactos del SDK anterior sin volver a compilar ni realizar otra resolución de dependencias. Ubica la
caché en un volumen de desarrollo con espacio suficiente para los bytes retenidos reportados.
Una recompilación explícita de una sola ejecución o un inicio revisado también conserva una copia de recuperación
cuando la selección ya está activa. Un acierto en la caché de Turbo aún puede reemplazar archivos
en el directorio de salida.

A partir de Omnitron 0.4.13, cada línea de progreso del SDK nombra la siguiente fase e
indica la duración de la fase completada junto con el tiempo total transcurrido.
El inventario mide los archivos seleccionados. La retención los copia y comprueba las
copias. La verificación vuelve a comprobar los archivos originales y guarda la prueba de recuperación.
El recuento de MiB reportado abarca dependencias y salidas generadas.

Las lecturas de archivos, las comprobaciones de entrada, el cálculo de hashes de recibos, la verificación de archivos empaquetados y las copias
independientes se ejecutan con concurrencia acotada (copias paralelas de árboles hermanos en carriles
compartidos, cálculo de hashes en hilos de trabajo cancelables para árboles no triviales y un presupuesto compartido
de descriptores de archivo durante la verificación de archivos empaquetados del framework instalado). Las líneas de progreso
reportan archivos regulares completados, enlaces simbólicos y MiB lógicos como máximo
una vez cada 2 segundos durante `retain` y una vez en `verify` (cubriendo bytes lógicos,
incluidos los candidatos de caché descartados y archivos clonados, no el uso físico en disco). La prueba registra el contenido, los modos y los enlaces simbólicos en orden
determinista. Si la copia falla, todos los escritores activos terminan antes de eliminar el directorio privado de preparación. La recuperación rechaza ediciones externas o una escritura interrumpida
cuya propiedad no pueda establecerse. Detén los consumidores del código fuente antes de recuperar; un
tiempo de espera agotado no es prueba de que un escritor anterior se haya detenido.

Para un stack del árbol de trabajo detenido intencionalmente, confirma primero que su última
detención retuvo la infraestructura. Obtén una revisión de inicio nueva sobre ese estado
detenido y luego pasa su resumen criptográfico al observador del SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

El observador compila el SDK y solicita un inicio para esa detención. Las primeras
generaciones confirmadas de la aplicación establecen los recibos del SDK. Si la respuesta se
pierde, inspecciona el estado reportado antes de intentarlo de nuevo. Las aplicaciones que gestionan
su propio HMR (`watch: false`) se reportan por separado. Agrega `--no-watch` para
un único inicio revisado.

`omnitron --json sdk status` reporta el origen activo y el recuento de importaciones verificadas.
Agrega `--explain` para obtener un diagnóstico sin conexión que compara los metadatos del registro local,
la revisión/árbol del checkout, el archivo de bloqueo/entradas, las versiones resueltas del SDK y
`previous.identity` (identificando los recibos antiguos de macOS como
`device-changed-without-uuid` — los recibos nuevos de macOS vinculan el UUID del volumen APFS + inodo
para que los remontajes sigan siendo verificables, y `verifyPreparedRegistryInputs` admite
migrar desde recibos antiguos basados en número de dispositivo) sin contactar al propietario de la
ejecución (`admission: "not-checked"`).
Agrega `--stack dev` para comprobar los recibos existentes frente a las generaciones actuales del
propietario, incluidas las cadenas de actualizaciones de tiempo de ejecución `local-sync` aceptadas y verificadas
a través de la línea base de solo lectura `registrySdk` registrada durante la preparación local revisada del
entorno de ejecución (que resuelve un límite `registeredPath` enlazado a su `root`
físico y nunca muta los recibos de instalación ni autoriza la selección/recuperación
del SDK).
Para confirmar un nuevo lanzamiento `preserve` (o un cambio limitado a los
`staticCheckoutFiles` declarados) en un SDK de registro aceptado y sin cambios sin afectar a
otros stacks, ejecuta
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
(o `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`).
Al inspeccionar proyectos locales pares que fijan una versión diferente de pnpm durante
`sdk registry --prepare/--check/--review`, establece `OMNITRON_SDK_INSPECTION_PNPM` en
una ruta absoluta del ejecutable de pnpm. Consulta
[SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/SDK-REATTEST.md).
Después de detener las aplicaciones que usan el SDK de desarrollo, elige el comando que coincida con la distribución en el archivo de bloqueo del proyecto.

| Distribución del proyecto | Retorno desde desarrollo | Verificación |
| --- | --- | --- |
| Paquetes npm | `omnitron sdk registry` | Las versiones instaladas y el SHA-512 coinciden con el archivo de bloqueo del registro congelado. |
| Archivos empaquetados del SDK confirmados | `omnitron sdk vendored` | Los blobs de Git de los archivos empaquetados, los hashes del archivo de bloqueo, los archivos de paquetes instalados y las dependencias transitivas del framework coinciden. |

Establece `omnitron.release.frameworkInput` en el manifiesto del paquete raíz como `"registry"` o `"vendored"` para exigir esa entrada en las compilaciones de versión. Para una versión vendored, proporciona la revisión completa del framework con `--omni-commit` y el repositorio de origen para su reproducción. El compilador comprueba los archivos empaquetados antes de instalar el proyecto. Usa `omnitron sdk recover` si se interrumpió un cambio de distribución.

## Recompilación de un artefacto {#rebuilding-an-artifact}

Una compilación dirigida resuelve los mismos nombres de stack que el daemon. Lee
`omnitron.stacks.json` del directorio registrado en el checkout limpio,
luego aplica las declaraciones del archivo de ecosistema con prioridad en las colisiones de
nombres. La selección de artefactos, los programas de migración de base de datos y los archivos estáticos de puerta de enlace
usan ese mapa resuelto. Un archivo de stack inválido detiene la compilación.

Registra el directorio que contiene la configuración del ecosistema. El compilador
clona todo el repositorio en el commit seleccionado y lee esta configuración
desde su ruta registrada. A partir de ahí, busca el `pnpm-lock.yaml` confirmado
más cercano hasta la raíz del repositorio. El directorio de ese archivo de bloqueo controla
la instalación de dependencias, las compilaciones del espacio de trabajo y los controles de validación. Una configuración anidada puede
compartir el archivo de bloqueo del monorepo. El manifiesto registra su ruta relativa en
`project.directory`.

Declara `@omnitron-dev/titan` como dependencia en tiempo de ejecución de cada aplicación de
arranque. Durante el empaquetado, el compilador resuelve su punto de entrada público
dentro del grafo de aplicaciones instalado. Una dependencia de Titan proporcionada únicamente por un
espacio de trabajo padre falla esta comprobación antes de que se escriba un archivo empaquetado.

Compila a partir de commits limpios del proyecto y del framework con los archivos de bloqueo confirmados y
su gestor de paquetes fijado. La marca de tiempo de compilación en un paquete limpio del framework es
la hora del commit; el registro de la versión almacena cuándo se ejecutó realmente la compilación. Una exportación de código fuente
sin metadatos de Git puede proporcionar `SOURCE_DATE_EPOCH` en segundos Unix enteros
para la marca de compilación. CI compara el SHA-256 de dos archivos empaquetados y compilados
de forma independiente y verifica que cambiar el contenido de un archivo o el permiso de ejecución
cambia el hash.

Hashes de archivo empaquetado iguales identifican los bytes entregados. Por sí solos no identifican
un proceso en ejecución ni prueban que las dependencias nativas compiladas para macOS se ejecutarán en
Linux. Usa el recibo de lanzamiento y el entorno de ejecución del destino al comprobar un stack.

### Elegir almacenamiento de compilación {#choose-build-storage}

El compilador nativo, el catálogo de versiones, la inspección de artefactos y la poda usan el
mismo `OMNITRON_RELEASES_DIR`. Sin él, las versiones viven en
`$OMNITRON_HOME/releases` (por defecto: `~/.omnitron/releases`). Establece esta variable en el
entorno tanto del controlador como de la CLI para ubicar checkouts de código fuente,
dependencias de compilación instaladas, registros y artefactos en un disco dedicado.

Crea primero los directorios en un disco de compilación montado. Por ejemplo:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

El directorio de versiones debe ser absoluto y existir previamente. Un disco no disponible
hace fallar la operación; Omnitron no crea una ruta de montaje de reemplazo ni recurre
al disco del sistema. Las salidas de compilación temporales usan un directorio privado único
bajo la raíz temporal del sistema operativo (`TMPDIR` en macOS/Linux, `TEMP`/`TMP` en Windows).
Cada proceso hijo recibe ese directorio privado; la finalización normal, los fallos y las
cancelaciones lo eliminan. La terminación abrupta del proceso de compilación puede dejar
datos temporales atrás. Mantén corta la raíz temporal cuando las pruebas creen sockets
Unix. `--keep-source` conserva los checkouts de código fuente, pero no los archivos temporales.

La selección de almacenamiento pertenece al host. Las anulaciones de entorno por compilación no pueden
cambiar estas rutas. Cambiar el directorio no migra un catálogo existente:
conserva sus artefactos y registros, y coordina cualquier reubicación con
las compilaciones y despliegues activos. Un controlador en ejecución debe recibir la misma
configuración mediante su activación normal y revisada.

### Calificar una copia de trabajo separada {#qualify-a-separate-working-copy}

Instala las dependencias en cada copia de trabajo usando la versión objetivo de Node y la versión de pnpm fijada por el proyecto. Mantén `verifyDepsBeforeRun: error`. Un enlace simbólico al directorio `node_modules` completo de otra copia de trabajo también reutiliza el estado del espacio de trabajo y los enlaces de esa copia; el simple hecho de que los archivos de bloqueo coincidan no la convierte en la instalación de esta copia de trabajo. En su lugar, comparte el [almacén direccionable por contenido](https://pnpm.io/symlinked-node-modules-structure) del gestor de paquetes. En una copia de trabajo limpia, ejecuta normalmente las comprobaciones declaradas del proyecto:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Usa `--offline` para la instalación cuando el almacén ya contenga todos los paquetes necesarios. Un paquete faltante constituye un prerrequisito fallido. Mantén intactos el archivo de bloqueo, las comprobaciones de integridad de los archivos comprimidos y los scripts de compilación permitidos. Ejecutar directamente un binario de pruebas subyacente puede ayudar a diagnosticar un fallo, pero no demuestra que el punto de entrada normal del gestor de paquetes haya pasado. Las dependencias nativas deben coincidir con la versión de Node, el sistema operativo y la arquitectura seleccionados.

Las comprobaciones de la copia de trabajo cubren los archivos presentes durante esa ejecución. Para una versión, haz commit del código fuente previsto y usa el compilador existente. Este crea clones limpios, instala desde el archivo de bloqueo congelado y registra las puertas de verificación (*gates*) y los artefactos declarados. Para los archivos comprimidos de frameworks incluidos en el repositorio (*vendored*), proporciona su revisión de origen completa y un repositorio local que la contenga; el compilador reproduce y verifica sus bytes. La reproducción ejecuta el `pnpm run build` declarado del framework, incluidos todos los pasos auxiliares de generación o declaración, con las lecturas de caché de Turbo deshabilitadas. No lo sustituye por una lista parcial de tareas. El resultado debe coincidir con el SHA-512 de cada archivo comprimido confirmado antes de que se ejecuten la instalación de la aplicación o las puertas de verificación.
Un repositorio Git local es una fuente compatible y no requiere un push.

Las compilaciones actuales de paquetes del SDK resuelven el compilador desde el archivo de bloqueo del espacio de trabajo. Para un SDK histórico, mantén las herramientas de compilación requeridas por esa revisión en el `PATH` del compilador aislado. Si sus scripts de compilación invocan `npx`, incluye la CLI de npm empaquetada con la distribución de Node.js fijada. Ejecuta la compilación declarada del paquete en la misma imagen, con el mismo `PATH` y la misma política de red, antes de calificar la versión completa. El recibo de la compilación completa identifica los artefactos resultantes.

Un directorio de controlador aislado mantiene los registros de calificación y la salida fuera del registro de un controlador en ejecución. Crea un directorio limpio para el intento, deja su demonio detenido y usa el mismo directorio para ambos comandos:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Registra el directorio que contiene `omnitron.config.ts`, el cual puede estar anidado en un monorrepositorio. Declara las puertas de verificación mediante `omnitron.release.gates` en el `package.json` del espacio de trabajo o en su archivo `scripts/gates.mjs` existente (que debe ser un blob regular de Git en el commit fijado), nunca en ambos. La propiedad opcional `omnitron.release.gateTimeoutMinutes` asigna los nombres declarados en `omnitron.release.gates` a plazos límite en minutos enteros (`1..1440`, valor predeterminado `120` minutos, registrado en cada `GateOutcome.timeoutMs`). El compilador verifica los nombres de las puertas en `package.json`, los tiempos límite, las entradas Git de `omnitronEsbuildRecovery` y los cuerpos de los scripts —así como la presencia y el tipo de `scripts/gates.mjs`— frente al commit de Git fijado después de la instalación y antes de **cada** script de puerta, de modo que los hooks de ciclo de vida no puedan alterar la política de puertas después del checkout. Si no se declara ninguno de los dos, el manifiesto registra `not-run`; un artefacto no es evidencia de que las pruebas hayan pasado. `OMNITRON_HOME` aísla el estado del controlador, no las bases de datos de prueba, los puertos de aplicación ni los servicios externos. Configúralos por separado para las comprobaciones del proyecto.

### Mantener la semántica de resolución del gestor de paquetes {#keep-package-manager-resolution-semantics}

Una versión verificada conserva el grafo de dependencias de producción instalado desde su archivo de bloqueo congelado. La reutilización de compilaciones calcula el hash de las reglas de sobrescritura (*overrides*) efectivas de pnpm, su orden y el contenido de los archivos comprimidos de sobrescritura locales. Por lo tanto, los archivos calificados por versión, los alias, los selectores específicos de padre y las eliminaciones de dependencias participan en la misma identidad de compilación sin convertirse a las reglas de otro gestor de paquetes. Cambiar los bytes del archivo comprimido en la misma ruta invalida la reutilización; una copia de trabajo idéntica en otra ruta temporal no lo hace. Los archivos comprimidos de sobrescritura locales deben permanecer dentro del espacio de trabajo seleccionado y conservar sus bytes verificados.

Un paquete fuente instalable con npm es una salida diferente. Sus formas de sobrescritura compatibles son más limitadas. En particular, `parent>child` de pnpm apunta a un hijo inmediato, mientras que una sobrescritura anidada de npm también afecta a descendientes más profundos. Omnitron rechaza una conversión no compatible en lugar de ampliar su efecto. Los archivos comprimidos locales calificados por versión también requieren la ruta de versión verificada:

```bash
omnitron release build <project>
```

Esto empaqueta el grafo instalado verificado para el objetivo seleccionado. No relaja las comprobaciones de código fuente, archivo de bloqueo, archivo comprimido ni admisión en tiempo de ejecución. Consulta la [semántica nativa de overrides de pnpm](https://pnpm.io/settings/dependency-resolution#overrides) y la [semántica de overrides de paquetes de npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Mantener la identidad del repositorio separada de las credenciales {#keep-repository-identity-separate-from-credentials}

Las direcciones de repositorio se convierten en procedencia pública de la compilación en la CLI, Console y los manifiestos exportados. Usa un asistente de credenciales de Git o un agente SSH para la autenticación. Las compilaciones de versión rechazan las URL remotas que contengan información de usuario HTTP, contraseñas, parámetros de consulta o fragmentos antes de clonar o registrar esas direcciones. Los nombres de usuario SSH habituales y las rutas de repositorio locales siguen siendo compatibles.

Un manifiesto existente inseguro o mal formado se informa como **manifiesto no válido**, con un motivo de rechazo seguro; no se presenta como una compilación sin terminar. El catálogo retiene sus metadatos sin procesar, incluidos los manifiestos de productor incrustados. La admisión comprueba las mismas identidades sin cambiar sus bytes fijados. Restaura un manifiesto original verificado o crea una nueva versión con un remoto libre de credenciales; editar un manifiesto seleccionado invalida su resumen criptográfico (*digest*).

### Operaciones independientes del proyecto {#independent-project-operations}

Un equipo de proyecto puede enviar una compilación al controlador desde la CLI o desde **Releases → Build** en Console. Ambos envían la solicitud al mismo servicio Netron. El ID de trabajo devuelto identifica la tarea entre clientes. Cerrar el cliente deja el trabajo bajo la supervisión del controlador.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Ejecuta `omnitron --json release preflight` para inspeccionar las herramientas instaladas, las ranuras de compilación y la compatibilidad con publicación. El cuadro de diálogo de compilación de Console lee las mismas capacidades y respeta los controladores más antiguos con un único compilador exclusivo. Diferentes proyectos pueden compilarse simultáneamente. Un envío duplicado se rechaza indicando el ID de trabajo existente. Usa ese ID para hacer seguimiento o cancelar el trabajo. El controlador inicia hasta dos compilaciones de forma predeterminada, o una en un compilador de una sola CPU. Configura `releaseBuildConcurrency` en la configuración de la instancia para ajustarlo a la capacidad de CPU, memoria, disco y servicios de prueba. Los proyectos adicionales esperan por orden de envío. Cancelar un trabajo en cola lo elimina antes de la instalación o ejecución. Cada trabajo en ejecución tiene su propio directorio de origen, registros, grupos de procesos y señal de cancelación.

Los trabajos en cola y en ejecución aparecen en la vista **Releases** del proyecto. El espacio de trabajo global muestra los trabajos activos entre proyectos. Los operadores pueden cancelar un trabajo. Los lectores (*viewers*) pueden inspeccionar su progreso. Las sobrescrituras de entorno requieren acceso de administrador. El historial de trabajos conserva los nombres de las variables de entorno y omite sus valores. Después de un reinicio del controlador, un manifiesto final recupera el resultado. Un trabajo incompleto se identifica como interrumpido y queda disponible para su inspección. Usa un nuevo envío para reintentarlo.

#### Desplegar una versión calificada {#deploy-a-qualified-release}

Compila en una máquina que coincida con el entorno de ejecución objetivo, incluidos el ejecutable de Node, la ABI y libc. El punto de entrada en primer plano `release build` admite compiladores de CI aislados sin un controlador en funcionamiento. Un almacén de versiones compartido compatible con S3 y configurado transporta las versiones calificadas entre un compilador y un controlador. El índice se publica después de que hayan llegado todos los bytes. Los escritores actuales direccionan cada carga útil por SHA-256 y confirman un índice de formato 2 mediante un PUT condicional de S3. Los publicadores concurrentes con compilaciones diferentes bajo el mismo ID no pueden sobrescribir la carga útil ganadora. Las mediciones concurrentes de la misma compilación se fusionan con el índice actual. Los lectores verifican cada carga útil y el manifiesto antes de instalar la versión.

Actualiza los controladores que publiquen o descarguen desde un almacén compartido antes de habilitar las escrituras de formato 2. Los lectores actuales también aceptan el formato 1. Un índice heredado sin cambios permanece en formato 1. Actualizar su contenido o emitir una reparación publica una instantánea verificada en formato 2. Las aplicaciones ya instaladas usan su selección local. El endpoint S3 debe admitir operaciones PUT condicionales y ETags fuertes.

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

**Releases → Build a release** ofrece **Publish verified build to shared store** cuando el controlador anuncia un destino configurado. Ambos clientes envían el mismo trabajo. La publicación comienza después de que pasen todas las puertas de verificación y se compilen los artefactos solicitados. El recibo final incluye el SHA-256 del índice. Si un controlador pierde la respuesta, inspecciona el trabajo y usa `release push <id>` para conciliar la compilación completada. Un compilador aislado aún puede ejecutar una compilación en primer plano y publicar su directorio verificado con `release push` desde una máquina configurada.

**Releases → Deploy** y el cuadro de diálogo de versiones del stack aceptan una selección del catálogo o un ID de versión exacto. La comprobación inicial es de solo lectura. **Fetch and verify** transfiere una versión faltante al catálogo del controlador y repite la admisión del objetivo. La preparación también deja listos (*stages*) los archivos comprimidos instalados para un stack local. Los operadores en diferentes stacks que soliciten la misma versión faltante comparten la descarga. Un directorio local incompleto permanece intacto para su investigación. Un `stack start --release` explícito puede descargar desde el propio almacén configurado. La reanudación automática utiliza la selección instalada.

Durante un inicio, la CLI interactiva y Console muestran las observaciones cambiantes de nodos y aplicaciones para el proyecto, stack y versión seleccionados. El cuadro de diálogo puede abrir el stack mientras la ejecución continúa. Una transferencia completada o un flujo de progreso no disponible no concluyen el inicio. Después del despliegue, inspecciona los recibos de lanzamiento y la disponibilidad de la aplicación. La reversión utiliza la versión verificada anterior mediante las mismas operaciones de admisión e inicio. Comprueba la compatibilidad de la base de datos y conserva un punto de recuperación específico del stack cuando una migración cambie los datos persistidos.

Las ranuras de compilación y las concesiones (*leases*) de despliegue protegen recursos diferentes. En nodos disjuntos, los proyectos se despliegan de forma independiente. Los despliegues inmutables esperan hasta cinco minutos por un escritor identificado en un nodo compartido. Configura `settings.deploymentLeaseWaitSeconds` de 0 a 1800 en la declaración del stack. Cero informa la contención de inmediato. `stack progress` y la vista de despliegue de Console muestran el nodo ocupado y el stack que lo retiene. Los demás nodos adquiridos se liberan mientras se espera. Una nueva comprobación de admisión precede a la primera mutación después de la contención. Un comando remoto sin resolver requiere inspección. Todos los nodos objetivo deben ser accesibles para adquirir sus concesiones en un despliegue inmutable.

El diseño del plano de control describe los límites de propiedad y los escenarios de fallo para hosts compartidos. [Auditoría y diseño de despliegue multiproyecto](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Inspeccionar la procedencia de las migraciones {#inspect-migration-provenance}

Un artefacto de aplicación registra su paquete Git propietario en
`artifacts[].packageSource`. El mapa `migrations` identifica los archivos de migración
rastreados; `migrationPrograms` identifica los módulos de entrada declarados
explícitamente, incluidos los registros cuyos nombres de archivo no contienen `migrations`.

Cada entrada declarada registra la ruta de origen, el blob de Git y el SHA-256,
además de la ruta compilada y el SHA-256 del cierre empaquetado real. El compilador
utiliza la misma propiedad de base de datos y las mismas anulaciones de stack que el
despliegue. Con `--for <stack>`, registra las declaraciones de ese stack. Sin un
stack seleccionado, combina los stacks configurados y rechaza los enlaces en
conflicto. Verifica archivos físicos y bytes de código fuente confirmados sin evaluar
el código de la aplicación ni de las migraciones.

La procedencia del programa no demuestra qué migraciones se ejecutaron en una base de
datos ni inventaria cada archivo fuente importado. Un registro puede cambiar al añadir
una migración; su huella digital es independiente del mapa inmutable de archivos de
migración. El ejecutor compartido de Kysera sigue siendo responsable de comparar los
cuerpos de migraciones aplicadas con el historial de la base de datos. Las
aplicaciones importadas conservan los registros del productor. Los registros ausentes
en un artefacto anterior significan **desconocido**, y un mapa de archivos de
migración vacío no demuestra la ausencia de programas de migración.

### Inspeccionar un archivo sin ejecutarlo {#inspect-an-archive-without-running-it}

Utilice el punto de entrada público `@omnitron-dev/omnitron/release-archive` cuando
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

Obtenga `trustedManifestSha256` de la selección de versión revisada, de forma
independiente del almacén inspeccionado. El resultado incluye el artefacto
consumidor, su productor y destino originales, el cierre verificado y el tamaño y
SHA-256 de cada archivo solicitado. El almacén predeterminado puede anularse con
`releasesRoot`.

La inspección reutiliza la carga de versiones, la extracción acotada y la verificación
completa del cierre. Acepta un destino distinto al de la máquina de inspección y
nunca importa código de aplicación, inicia un propietario ni registra una
instalación. Los archivos solicitados deben ser miembros físicos regulares. El
cálculo de hash se realiza por flujo continuo; `includeContents` habilita un máximo
de 4 MiB por archivo y 16 MiB por solicitud. Puede haber hasta 64 archivos solicitados,
además de la entrada de lanzamiento. Las copias temporales privadas se eliminan tanto
en caso de éxito como de fallo. Siguen aplicándose los límites de recursos existentes
del verificador de árbol completo.

Esto demuestra la integridad frente al manifiesto de confianza, no el permiso de
despliegue, las puertas de versión aprobadas, el comportamiento de la aplicación ni la
seguridad de las migraciones. Un archivo heredado sin un lanzamiento compilado, cierre
o destino registrados es rechazado. El cargador compartido verifica todos los archivos
en la versión seleccionada, por lo que un artefacto hermano ausente o corrupto también
impide la inspección.

### Hacer coincidir el destino de ejecución {#match-the-execution-target}

Un archivo de aplicación verificado contiene su código compilado, dependencias de
producción, paquetes opcionales instalados y dependencias peer resueltas. Compílelo
con el sistema operativo, la arquitectura, el binario de Node y la libc de destino.
`omnitron release show <release>` y **Releases → Built with** muestran el destino. Los
manifiestos más antiguos muestran *Target not recorded*. La salida JSON también incluye
el resumen criptográfico del ejecutable de Node.

La aplicación es propietaria de su SDK completo y de su adaptador de arranque. La
instalación local y la remota conservan el mismo grafo de dependencias archivado: los
bytes de los paquetes, las dependencias peer, las dependencias opcionales y las
identidades de los módulos siguen siendo los admitidos por la compilación. Un
propietario actualizado de forma independiente proporciona la supervisión de procesos
y el ejecutable exacto de Node; no reemplaza los paquetes de Titan ni de Omnitron de
la aplicación. El commit del SDK de la aplicación y el commit del propietario son
identidades separadas y pueden diferir.

Ambas rutas utilizan la misma extracción acotada de archivos y verificación del
cierre. Antes de la ejecución, verifican el resumen criptográfico y el tamaño del
archivo, la entrada de lanzamiento compilada, el grafo de paquetes privado, la carga
útil completa, el destino y las opciones de Node permitidas. La entrega verificada se
ejecuta sin conexión, sin instalar dependencias ni volver a enlazar el grafo. Una
discrepancia rechaza la operación indicando su causa; vuelva a compilar para el
destino requerido o repare la entrada declarada en lugar de modificar un archivo
instalado.

La admisión remota y la entrega verificada utilizan la misma sonda autenticada del
propietario nativo. Verifica el supervisor registrado, el proceso activo, el entorno
de ejecución sellado y el protocolo privado de ejecución residente 1 de Netron. La
sonda mide el destino con el ejecutable de Node real del propietario, de forma
independiente del controlador y de la shell de inicio de sesión SSH. La admisión
compara la plataforma, la arquitectura, la versión de Node, la ABI nativa, el SHA-256
del ejecutable y la libc frente al productor de cada artefacto. Un commit del
framework coincidente no puede sustituir esta evidencia; distintos commits del
framework son válidos.

El backend receptor proporciona el extractor desde su entorno de ejecución atestiguado;
el propietario proporciona el enlace de ejecución. El ID del propietario, el PID y la
época del controlador se comprueban antes de la entrega, el registro y el inicio. Un
protocolo desconocido, un daemon acoplado o una concesión modificada rechazan la
operación. Estas comprobaciones conservan los requisitos existentes de rol y
aislamiento de destinatario; no constituyen una transacción entre nodos. Un
propietario más antiguo puede ejecutar su propio SDK compatible de la aplicación sin
reclamar capacidades más recientes de recibo de lanzamiento.

La configuración opcional `NODE_OPTIONS=--max-old-space-size=<MiB>` debe coincidir con
el valor registrado en el archivo. No se pueden atestiguar rutas de módulos, cargadores
ni precargas adicionales. Tras el inicio, el propietario verifica el punto de entrada
de la aplicación, el entorno de ejecución y el árbol de archivos instalado. El recibo
de lanzamiento permite a la CLI y a Console distinguir el historial de entregas de la
versión que un proceso está ejecutando realmente.

### Interpretar un inicio remoto tras una respuesta perdida {#remote-start-evidence}

Una conexión interrumpida deja dos preguntas separadas. ¿Inició la aplicación el nodo receptor? ¿Puede el controlador confirmar qué versión está en ejecución? Compruebe el recibo de lanzamiento del receptor, el recuento de aplicaciones en línea y el estado de salud de la aplicación antes de repetir un inicio.

El controlador puede leer el diagnóstico delimitado del receptor tras perderse una respuesta SSH. Distingue un resultado pendiente, un tiempo de espera agotado, una conexión perdida con el daemon y una configuración modificada. Un inicio parcial puede incluir el número de aplicaciones en línea. La salida sin procesar de la CLI permanece en el nodo receptor.

El aprovisionamiento puede esperar hasta dos minutos cuando las únicas comprobaciones sin finalizar son las primeras sondas de salud de Docker. Comprueba las mismas identidades de contenedor y el resultado completo del aprovisionamiento antes de instalar la aplicación.

### Fijar un stack local {#pin-a-local-stack}

Un stack local puede mantener el código de su aplicación separado del checkout del
desarrollador. Su versión seleccionada identifica el archivo y el manifiesto
utilizados para futuros inicios. La configuración del proyecto registrado sigue
proporcionando sus directorios de trabajo, entorno, ubicaciones de datos e
infraestructura. Un stack que nunca ha seleccionado una versión continúa iniciándose
desde su árbol de trabajo.

La admisión compara las entradas de código fuente de la configuración con el commit de
la versión. Las importaciones relativas pueden alcanzar configuraciones hermanas o
archivos compartidos en cualquier lugar del mismo repositorio; esos archivos y los
directorios de configuración enviados participan en la comprobación. Un enlace
simbólico utilizado y su destino resuelto participan ambos: cambiar solo el enlace no
puede seleccionar silenciosamente otra configuración con bytes actuales idénticos. Todo
enlace utilizado debe estar rastreado, incluidos los enlaces en rutas de directorio; su
destino resuelto debe permanecer dentro del mismo repositorio y no puede ser una entrada
de código fuente ignorada. Las mismas reglas cubren los enlaces utilizados por los
archivos de configuración enviados. Los enlaces no rastreados o que escapan del
repositorio, los destinos ignorados, el código importado fuera del repositorio y el
código fuente dentro de un submódulo de Git sin su propio enlace verificado impiden la
admisión.

Un error de inventario de entradas detiene la preparación; no reduce silenciosamente el
conjunto de archivos comprobados. Los archivos de tiempo de ejecución ordinarios
ignorados, como los secretos locales de la máquina leídos explícitamente por la
configuración, siguen siendo entradas de tiempo de ejecución cuyos bytes no se
verifican frente al commit de la versión. Esta excepción no hace admisible el código
importado ignorado ni el destino ignorado de un enlace simbólico utilizado. Un recibo
de código fuente no atestigua cada archivo o servicio externo que el código de
configuración de confianza pueda leer.

1. Compile la versión del proyecto para el destino de ejecución local. Cada
   aplicación necesita una entrada empaquetada y un grafo completo de dependencias de
   producción. Las aplicaciones de arranque deben resolver su propio adaptador
   compatible de Titan y Omnitron. De forma predeterminada, el arranque empaquetado
   es `dist/bootstrap.js`. Establezca `releaseEntry` en la aplicación para seleccionar
   un archivo JavaScript compilado diferente dentro de su paquete.
2. Ejecute `omnitron --json stack prepare-release <project> <stack> <release>`. La
   preparación verifica los archivos y los prepara en un directorio privado. Puede
   ejecutarse mientras el stack atiende tráfico. Una preparación exitosa puede informar
   `prepared: true`, `ok: false`, `state: "requires-stop"`. Los archivos están listos,
   pero las aplicaciones activas siguen usando el código anterior. Para un stack local
   de propiedad independiente, `declarations: "refresh-required"` significa que el
   controlador necesita declaraciones de este candidato específico antes de poder
   revisar la preservación. Un administrador ejecuta
   `omnitron topology refresh <project> <stack> --release <release>` mientras el
   despliegue actual está en servicio. Inspeccione cualquier fallo de captura por
   aplicación. Vuelva a comprobar la admisión y ejecute
   `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run`
   para revisar los recursos reales antes de programar la detención. Una ubicación que
   requiere una detención sigue informando de ese estado.
3. Registre la selección actual desde `omnitron --json stack status <project> <stack>`
   y acuerde una ventana de mantenimiento para la aplicación. Para mantener en
   ejecución las bases de datos y otros contenedores del stack, revise
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` y luego
   ejecute el mismo modo con `--review <digest>`. Esto detiene las aplicaciones,
   deshabilita la reanudación automática y preserva la propiedad de la infraestructura y
   la versión seleccionada. Confirme cada recibo de detención antes de continuar. Omita
   `--keep-infrastructure` solo cuando el plan revisado incluya la eliminación de
   contenedores. Mantenga disponible la versión anterior o el árbol de trabajo para
   recuperación.
4. Ejecute `omnitron stack start <project> <stack> --release <release>`. Verifique la
   disponibilidad de la aplicación y las comprobaciones de salud específicas del
   origen. Un inicio posterior normal, incluida la recuperación del controlador,
   selecciona el mismo manifiesto. Las recargas del proyecto conservan la entrada física
   de la versión.

El controlador almacena el ID seleccionado y el SHA-256 del manifiesto en SQLite. El
propietario mantiene las aplicaciones aisladas mientras cambian sus definiciones. Si el
propietario pierde un acuse de recibo durante el cambio, inspeccione el stack antes de
emitir un inicio explícito para finalizar la operación. El contenido de la versión
modificado o ausente bloquea el lanzamiento.

Antes de probar la recuperación ante fallos del controlador, compruebe que
`execution.recovery.status` sea `ready` para la nueva generación. Detener o iniciar
una aplicación invalida el certificado anterior. Un fallo antes del siguiente
certificado deja al propietario residente atendiendo sus aplicaciones y al supervisor
esperando la reconciliación. Consulte [Recuperación tras un fallo del
backend](./backend-handoff.md#recovery-after-a-backend-crash).

Para revertir, confirme que las aplicaciones afectadas se hayan detenido y ejecute el
mismo comando de inicio con el ID de la versión anterior. Si el origen original era el
árbol de trabajo, utilice `omnitron stack start <project> <stack> --working-tree`. La
elección afecta a los reinicios posteriores. Las migraciones de base de datos, las
escrituras externas y los eventos que llegaron durante el tiempo de inactividad
necesitan su propio plan de compatibilidad y recuperación. Una reversión de código no
restaura esos datos.

Una fijación local requiere un propietario de ejecución independiente conectado en
macOS o Linux y el resumen criptográfico del ejecutable de Node registrado en el
momento de la compilación. Una asignación propiedad de otro controlador toma su versión
de ese controlador. Una puerta de enlace local que sirve un directorio estático
mutable del árbol de trabajo no puede usar esta selección de versión. Una aplicación
que dependa de un script o enlace simbólico fuera del archivo debe empaquetar esa
dependencia antes de poder fijarse.

### Cambiar las aplicaciones de un stack local {#changing-a-local-stacks-applications}

Usa la misma preparación de release, detención revisada e inicio explícito cuando un
stack local agrega o elimina aplicaciones. Un stack de desarrollo no fijado usa el mismo
contrato del propietario con su configuración registrada. El propietario debe anunciar
`stoppedStackReconciliation@1`. El comando `stack prepare-release` de la CLI y la admisión
de releases de Console muestran qué registros conservados se retirarán. Un propietario más antiguo
informa la actualización requerida del propietario antes de que cambie la release seleccionada.

1. Conserva la configuración anterior, la release y el plan de recuperación de datos. Prepara la
   nueva configuración y release, incluidos los archivos completos del productor para cualquier
   aplicación importada. El hash del script de un worker compartido por sí solo no fija el
   SDK que importa.
2. Revisa y completa una detención de **todo el stack anterior**. Su inventario conservado
   incluye aplicaciones ya eliminadas de la configuración de destino. Usa
   `--keep-infrastructure` cuando sus bases de datos y otros contenedores deban permanecer.
3. Inicia la nueva release explícitamente. El propietario verifica las generaciones exactas
   detenidas, descarta los observadores de código fuente obsoletos, actualiza las definiciones conservadas
   y retira los registros fuera del grafo de destino. Luego admite el inicio normal
   ordenado por dependencias. Los registros, los artefactos y la infraestructura se preservan.
4. Verifica la release observada y el estado de salud de cada aplicación. Después de una interrupción
   del controlador, inspecciona el estado real del propietario y reintenta explícitamente el inicio
   seleccionado. La recuperación en frío lee la misma selección de SQLite. El arranque y la reanudación
   automática nunca eliminan aplicaciones conservadas por sí mismos.

Para revertir, detén el stack actual, restaura la configuración anterior y
selecciona explícitamente su release previa. Los registros retirados anteriormente se
crean a partir de esos artefactos sellados originales. Un plan obsoleto, una salida de proceso
no confirmada, una operación sin terminar o una escritura durable fallida bloquean la transición;
no se trata como una eliminación exitosa.

Para expansiones reversibles de una sola aplicación en un destinatario que anuncie
`stoppedStackReconciliation`, `omnitron stack check-release` y
`omnitron stack start` aceptan `--infrastructure preserve --add-application <name>`
(para una aplicación independiente sin dependencias de inicio ni migraciones) y
`--return-expansion <digest>` (con `--deployment-review`) para volver de forma limpia.

Un stack de desarrollo separado puede entonces proporcionar HMR mientras un stack de servicios compartidos
mantiene su grafo sellado de productores. Dividir un stack mixto existente aún requiere
una detención revisada de todas las aplicaciones que pertenecen a ese stack anterior. Esto no
proporciona una detención pública persistente ni una selección de origen por aplicación, y tampoco
hace seguro cambiar todo el stack sin revisar los servicios compartidos a los que afecta.

### Modo de desarrollo y una release seleccionada {#development-mode-and-a-selected-release}

Un stack local puede ejecutar su árbol de trabajo registrado o una release seleccionada.
Un host local, un checkout de proyecto usado como `cwd` y `watch: true` no implican
que el código en ejecución provenga de ese checkout. Inspecciona la identidad de release
observada y el punto de entrada de cada aplicación. Un servidor web estático empaquetado no
ejecuta Vite ni proporciona HMR; editar el checkout no puede actualizar ese servidor.

La selección persistente actual se aplica a **todo el stack**.
`stack start --working-tree` cambia los lanzamientos posteriores de todas sus aplicaciones y
requiere una detención revisada de ese stack. `project reread` preserva una release
seleccionada. Actualmente no existe un cambio durable por aplicación entre el código del árbol de trabajo
y el código de una release. No reemplaces una carga útil instalada ni redefinas de forma privada una entrada del propietario
para simular uno: eso omite la selección y puede perderse en la recuperación.

Una transición confiable por aplicación requiere la misma selección de origen persistida
en el inicio, la relectura y los diagnósticos, junto con una transición del propietario acotada a las
aplicaciones seleccionadas. Debe preservar otras identidades de proceso, sobrevivir a una
interrupción del controlador y conservar el origen anterior para la reversión. Hasta que ese
contrato se implemente y califique, un stack que contenga servicios científicos compartidos o
de producción no debe cambiarse a modo de desarrollo como una solución rápida de frontend.

### Usar una aplicación de otro proyecto {#use-an-application-from-another-project}

Un consumidor puede fijar una aplicación desde una release de productor compilada de forma independiente.
La release del productor ya debe existir en el almacén de releases del controlador. Obtén
su ID y el valor exacto de `manifestSha256` con `omnitron --json release show <release-id>`;
Console muestra el mismo digest en **Releases → Built with → Manifest SHA-256**.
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
comprueba las puertas de verificación del productor, el tamaño y el digest del archivo, la entrada congelada, el origen del paquete
y el destino de ejecución. No se puede importar un archivo antiguo sin esos registros.
Un alias de consumidor cambia el nombre de la aplicación en su stack; no recompila
el archivo ni reemplaza el SDK del productor. El consumidor transporta los bytes exactos del manifiesto
del productor y su archivo, por lo que sigue siendo autocontenido si la release independiente
del productor se elimina posteriormente del almacén. Las importaciones anidadas preservan cada
referencia del productor y sus resultados independientes de las puertas de verificación.

En **Releases → Artifacts**, expande el origen de una aplicación para ver el repositorio
y commit de su productor, el commit del SDK, el destino y la cadena de manifiestos. La salida de texto y JSON de la CLI
muestran el mismo origen por aplicación. Los campos de origen de nivel superior del consumidor
siguen describiendo su propia compilación. Estas son entradas de compilación registradas; las observaciones
de lanzamiento actuales permanecen en **Deployment state**.

Las aplicaciones importadas utilizan actualmente la instalación de release **local** verificada.
Prepara y selecciona la release del consumidor como se describió anteriormente. El ejecutable de Node,
la ABI y la plataforma del productor deben coincidir con el propietario de ejecución local, y su propio
adaptador y dependencias deben permanecer dentro del archivo. Su directorio de trabajo predeterminado
es el paquete instalado. Un `cwd` explícito puede nombrar datos mutables externos,
pero no debe reintroducir código de tiempo de ejecución ni dependencias de un checkout de
desarrollo. Una entrada `releaseFrom` tampoco puede sobrescribir `bootstrap`, `script`,
`releaseEntry`, `releaseRoot` ni habilitar un observador.

La preparación verifica el código sin ejecutar el bootstrap del productor. Los detalles de prerrequisitos
y topología permanecen desconocidos hasta que su declaración esté disponible a través del
ciclo de vida normal de la aplicación; una importación sin resolver se informa explícitamente.
Al reemplazar una release seleccionada, las comprobaciones de migración comparan el paquete real del productor
y sus archivos de migración existentes. La ausencia de procedencia anterior o los cambios en las
migraciones aplicadas bloquean la actualización.

El despliegue remoto de una aplicación importada se rechaza antes de realizar cambios de aprovisionamiento o
registro. Necesita declaraciones de despliegue capturadas por el productor y un
propietario remoto compatible; una importación local no otorga esas capacidades.
Los propietarios locales más antiguos pueden ejecutar el paquete verificado sin informar ningún
recibo de lanzamiento. La release seleccionada y los archivos inspeccionados siguen siendo evidencia útil, pero
ninguno se presenta como una identidad confirmada del proceso actual.

### Montar un artefacto de release en un servicio Docker local {#mount-a-release-artifact-in-a-local-docker-service}

Usa `infrastructure.artifactVolumes` cuando un servicio, como un gateway, necesite
archivos incluidos en un artefacto de aplicación. Por ejemplo, un gateway puede servir el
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
el artefacto referenciado, comprueba la declaración de montaje y registra cualquier programa de
migración declarado. Compilar la primera release del consumidor no requiere ningún stack en ejecución
ni una instalación existente del consumidor.

Antes de iniciar el stack, prepara y selecciona la release del consumidor. Omnitron
verifica la carga útil instalada y monta su directorio en modo de solo lectura en `target`.
El diagnóstico del stack en la CLI y Console indica la aplicación, el servicio y el destino
que aún esperan selección. La topología puede mostrar el servicio declarado antes de que su
artefacto esté instalado.

### Leer el origen de la aplicación en ejecución {#read-the-executing-applications-origin}

Una aplicación empaquetada puede usar el punto de entrada público `@omnitron-dev/omnitron/runtime`
para asociar su salida durable con los bytes admitidos para su lanzamiento.
El bootstrap normal de Omnitron suministra `RUNTIME_CONTEXT` mediante la inyección de dependencias de Titan
antes de que se inicialicen los proveedores ansiosos. Esto no agrega una dependencia de
Omnitron en Titan mismo.

`InstalledRuntimeContext` tiene dos estados explícitos:

| Estado | Significado | Comportamiento de la aplicación |
| --- | --- | --- |
| `verified` | La entrada compilada, la carga útil instalada, la vinculación del SDK, el ejecutable de Node y las opciones permitidas coinciden con el recibo de instalación privado. | Registrar la identidad del productor y del consumidor junto con la nueva salida. |
| `unavailable` | El entorno de desarrollo o una instalación heredada no tiene un contrato de origen compatible. | Informar procedencia desconocida o rechazar una operación que la requiera. |

Los metadatos con formato incorrecto, una carga útil modificada o un entorno de ejecución que no coincida lanzan
`RuntimeOriginVerificationError`. Estos fallos nunca se convierten en un contexto no disponible.
Los procesos secundarios de bootstrap verificados deben cargar los módulos compilados desde la misma
instalación comprobada. El desarrollo sobre el árbol de trabajo conserva su ruta de carga habitual.

El contexto verificado contiene `producer` (`ArtifactIdentity`), `consumer`, `entry`,
`payloadSha256`, `executableSha256` y `observedAt`. Los artefactos importados conservan la
release, el manifiesto, el archivo, el commit del proyecto y el commit del SDK del productor original.
El consumidor registra por separado la release seleccionada y el alias de la aplicación.
La preparación local y la generación de recibos remotos utilizan la misma asignación de origen.
Cuando un propietario compatible verifica una vinculación de consumidor, la CLI y Console agrupan sus
aplicaciones bajo esa release seleccionada y conservan cada productor original en la
evidencia expandida. Por lo tanto, distintos productores dentro de una misma release de consumidor
no se confunden con despliegues en conflicto. La evidencia de consumidor faltante o mal formada
nunca se convierte en una selección confirmada; los recibos de lanzamiento heredados conservan su significado
original.
Las importaciones remotas siguen sujetas a las restricciones de despliegue descritas anteriormente.

`ownerAttestation` es explícitamente `null`: la verificación de la carga útil en el inicio no es un
recibo de lanzamiento del propietario del proceso ni una verificación continua de la memoria en ejecución. Un
propietario más antiguo puede ejecutar la aplicación mientras su identidad de lanzamiento permanece
sin informar. El SDK de la aplicación no puede agregar capacidades no soportadas por el propietario.

Para un script compilado independiente, llama a `verifyInstalledRuntime(new URL(import.meta.url))`
antes de comenzar el trabajo. Esto verifica la entrada real del script; las variables de entorno,
el HEAD de Git de un checkout de código fuente y la versión de un paquete no son sustitutos.
Los DTO de navegador pueden usar `ArtifactIdentity`, `assertArtifactIdentity` y
`parseArtifactIdentity` desde `@omnitron-dev/omnitron/runtime/identity` sin
importar APIs del sistema de archivos ni de procesos. El análisis valida los seis campos de identidad;
no admite un artefacto ni demuestra que quien realiza la llamada haya proporcionado metadatos veraces.

Para un recopilador de datos, confirma una sesión de ingesta con este contexto antes de abrir
un flujo externo y preserva esa identidad de sesión durante el procesamiento posterior.
No reetiquetes filas históricas ni mensajes de otro productor con el entorno de ejecución
del agregador actual. Mantén explícita la ausencia de evidencia histórica.

### Empaquetar una release específica del proyecto {#package-a-project-specific-release}

Usa el punto de entrada sin interfaz `@omnitron-dev/omnitron/release-archive` cuando un
proyecto agregue su propio manifiesto firmado o artefactos nativos. Llena un directorio de preparación
nuevo con los archivos aprobados y luego genera los hashes antes de agregar tu manifiesto.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` rechaza los enlaces simbólicos. El escritor de archivos también admite enlaces
relativos internos para grafos de dependencias, ordena las entradas, preserva los bits ejecutables
y elimina las marcas de tiempo del sistema de archivos. La creación exclusiva protege una release existente
cuando dos compiladores terminan al mismo tiempo.

## Compilar e inspeccionar {#build-and-inspect}

Registra el proyecto y haz commit de su `pnpm-lock.yaml`. El commit del proyecto seleccionado determina cómo el controlador obtiene el framework.

- **Registro de paquetes.** Declara `@omnitron-dev/omnitron` en un importador del workspace. El controlador resuelve la configuración del registro del proyecto, comprueba los archivos comprimidos originales frente a los resúmenes SHA-512 del lockfile, verifica su commit fuente común y comprueba los archivos de paquete instalados. No es necesario contar con una copia de trabajo paralela de Omnitron. Los archivos deben contener un `gitHead` completo; los paquetes más antiguos sin esa evidencia no pueden establecer el commit de su framework. Las credenciales del registro pertenecen a la configuración del gestor de paquetes, no al manifiesto de la release.
- **Archivos del framework confirmados en Git.** Un workspace puede fijar tarballs locales del framework en Git. Proporciona el commit fuente exacto con `--omni-commit <sha>`. El compilador de releases compila de forma independiente ese commit desde la fuente seleccionada, compara el contenido de los paquetes con los archivos comprimidos, comprueba sus resúmenes SHA-512 en el lockfile y verifica los archivos de paquete instalados. No es obligatorio ningún proveedor de alojamiento ni nombre de rama. Un manifiesto escrito por el proyecto consumidor no puede establecer por sí solo el origen del paquete.
- **Copia de trabajo enlazada.** Para el desarrollo del framework, apunta los enlaces del workspace a una única copia de trabajo de Omnitron. El controlador compila los paquetes enlazados desde su clon limpio. Mezclar paquetes del framework enlazados y del registro hace que la compilación falle.

### Leer el resultado de la compilación {#read-the-build-result}

Un manifiesto conservado significa que el empaquetado terminó; no significa que la release haya superado sus comprobaciones. La CLI y Console interpretan los mismos resultados registrados de compuertas y artefactos. `release build` sale con **0** solo cuando todas las comprobaciones registradas se aprobaron y ningún artefacto falló, **1** ante una comprobación o artefacto fallido, y **2** cuando las comprobaciones están ausentes o inconclusas (incluidos `--skip-gates`, tiempos de espera agotados y comprobaciones terminadas a la fuerza). Un fallo tiene prioridad sobre las comprobaciones inconclusas. Las señales y las excepciones tempranas de compilación conservan sus códigos de salida habituales distintos de cero.

Console marca una compilación fallida como con error, muestra el motivo específico de la compuerta o del artefacto y conserva su ID de release, manifiesto, registros y resultados individuales para el diagnóstico. Las comprobaciones de compilación exitosas no autorizan el despliegue: la admisión de destino, fuente, tiempo de ejecución, rol y ciclo de vida sigue ejecutándose al seleccionar la release.

### Elegir una fuente del SDK {#choose-an-sdk-source}

La ubicación del repositorio y la confianza son aspectos independientes. Omnitron utiliza Git en lugar de la API de un proveedor de alojamiento para inspeccionar el historial de código fuente. GitHub, GitLab, servidores privados, espejos y repositorios locales utilizan el mismo contrato. El repositorio del paquete oficial es un valor predeterminado proporcionado por sus metadatos, no un requisito de la plataforma.

Mantén los valores predeterminados del proyecto junto a sus compuertas de release existentes en el `package.json` del workspace:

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

`repository` selecciona la fuente real del SDK. `ref` es opcional: un `refs/heads/...` completo exige que el commit exacto pertenezca a esa rama; un `refs/tags/...` completo exige que coincida con esa etiqueta. Omitirlo no implica `main`. La configuración se lee desde el commit del proyecto seleccionado. La selección sigue un único orden: una anulación de compilación, el campo `omnitron.framework` confirmado en Git y, después, los metadatos de repositorio del paquete del framework bloqueado. Los paquetes heredados sin metadatos de repositorio utilizan el repositorio declarado del paquete compilador. El desarrollo enlazado utiliza su copia de trabajo enlazada a menos que se seleccione una fuente explícita. Una configuración explícita no válida falla en lugar de seleccionar otra fuente de forma silenciosa.

Una anulación deliberada por compilación reemplaza esa selección:

A través de Console o RPC, seleccionar otro repositorio del SDK o proporcionar cualquier anulación de entorno no vacía requiere una sesión de administrador vigente y una intención de auditoría persistente antes de que comience la compilación. Los scripts de código fuente y los ajustes de entorno para Git, gestores de paquetes o intérpretes pueden ejecutar código como el usuario del sistema operativo del controlador. La auditoría registra los nombres de las variables de entorno, nunca sus valores. Un objeto de entorno vacío no constituye una anulación. Los operadores pueden seguir compilando proyectos registrados utilizando la configuración de fuente confirmada en Git y el entorno existente del controlador. La CLI local opera con el acceso existente del usuario del sistema operativo que la invoca; la validación del entorno sigue aplicándose.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Las integraciones y los formularios del navegador pueden validar la misma solicitud con la función pura `parseFrameworkSource` de `@omnitron-dev/omnitron/release-source`. Devuelve el contrato `FrameworkSource` y rechaza campos desconocidos, referencias ambiguas y credenciales; no descarga código ni concede permiso para compilar.

El cuadro de diálogo de compilación de Console expone las mismas opciones bajo **SDK source**. Las compilaciones habituales no necesitan campos adicionales. La CLI y Console informan el repositorio seleccionado, la referencia y el commit exacto en el progreso de la compilación. Las anulaciones se registran con la solicitud de compilación, y el manifiesto resultante conserva el repositorio resuelto, el commit exacto y cualquier referencia requerida. Console desactiva las anulaciones sin acceso de administrador vigente o cuando un controlador más antiguo no informa soporte; esos controladores conservan su comportamiento anterior de selección de fuente. Las credenciales deben permanecer en el agente SSH o en el asistente de credenciales de Git; las URL que contienen contraseñas o tokens HTTP se rechazan antes de registrar la solicitud.

Las descargas desde el registro utilizan la propia configuración, autenticación y cliente HTTP de pnpm. El workspace limpio seleccionado proporciona `pnpm-workspace.yaml` y `.npmrc`; la configuración de usuario proporciona las credenciales, incluidos los comandos `tokenHelper` exclusivos del usuario. Los registros por ámbito, TLS y las opciones de proxy siguen la misma precedencia que la instalación congelada. La verificación de descargas nunca ejecuta hooks de ciclo de vida del paquete ni `.pnpmfile`. Los bytes comprimidos originales deben coincidir con el SHA-512 confirmado en Git antes de que su contenido pueda establecer la identidad del paquete.

Ejecuta el controlador en un entorno ordinario sin redirecciones de repositorio/objetos de Git como `GIT_DIR` o `GIT_OBJECT_DIRECTORY`. La verificación de fuentes rechaza estas anulaciones porque pueden cambiar qué repositorio se inspecciona. El ejecutor de releases hereda las claves del entorno ambiental. Una solicitud interna de registro que requiera eliminar una clave se rechaza antes de iniciar un worker; un entorno parcial no se trata como un entorno de proceso aislado. Los asistentes de credenciales de Git y la configuración SSH siguen estando disponibles.

### Compilar desde fuentes locales {#build-from-local-sources}

La copia de trabajo local de Git del proyecto registrado proporciona su commit seleccionado; no se requiere un servicio de alojamiento de proyectos accesible para clonar esas entradas locales. Utiliza explícitamente un repositorio local del SDK cuando su commit solo esté disponible en la máquina de compilación:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

El compilador sigue creando clones limpios, ejecutando la instalación congelada y las compuertas declaradas, y verificando el contenido de los archivos comprimidos. Se requieren dependencias preparadas o un registro accesible; elegir Git local no hace disponibles los paquetes faltantes. Para una compilación completamente sin conexión, prepara primero esas dependencias y cualquier fixture de compuerta.

La publicación de la fuente es una observación independiente en tiempo de compilación. Un repositorio local puede ser una entrada de compilación válida sin estar publicado de forma remota. Un fallo de red o una ascendencia no disponible se considera **sin verificar**, no una prueba de que un commit no esté publicado. Las ramas de seguimiento remoto en caché por sí solas no establecen la publicación. La política `release.requireOnRemote` del stack decide si la publicación remota confirmada es obligatoria para el despliegue. Cuando se omite o es `false`, la publicación no es un requisito previo; una release debe seguir cumpliendo todos los demás requisitos. Un `true` explícito sigue aplicándose, incluso para productores importados. Las anulaciones de fuente no omiten compuertas, comprobaciones de sumas de verificación ni esa política. Estos estados nunca indican dónde se está ejecutando una aplicación. El uso sin conexión también requiere que las fuentes seleccionadas, las dependencias y las compuertas declaradas estén disponibles en ese entorno.

En Console, **Releases → Built with** y el comando de la CLI `omnitron release show` identifican la fuente del framework y el recuento de paquetes. Usa `--json` en la CLI para inspeccionar las versiones de npm y los resúmenes de integridad registrados. En un stack remoto, una release de registro requiere un propietario de ejecución verificado y un destino de Node compatible. Su SDK de aplicación sigue siendo el grafo empaquetado exacto identificado por el productor; no tiene que compartir el commit del SDK del propietario. Una actualización únicamente del backend puede dejar a un propietario más antiguo a cargo de las aplicaciones.

La admisión de releases obtiene evidencia nativa a través de las mismas credenciales SSH registradas, verificación de host y endpoint privado de Netron que la instalación. No infiere la compatibilidad a partir de la versión pública del demonio ni exige que una aplicación utilice el SDK del controlador. La sonda actual de propietario gestionado remoto admite instalaciones systemd de Linux; la instalación local verifica su propietario residente y ejecutable nativo en el host local. Un cambio de propietario o de concesión del controlador invalida la prueba. Un propietario no disponible, un destino incompleto o un demonio acoplado producen un rechazo antes de cualquier migración o reinicio de la aplicación. Repara la condición indicada y repite la comprobación de la release; cambiar una marca de compilación no establece la compatibilidad.

Fija `--project-commit` para reproducir una compilación. Para fuentes enlazadas, `--omni-commit` selecciona una revisión. Para paquetes de registro, comprueba el commit exacto ya fijado por sus archivos comprimidos.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` incluye el paquete estático para el entorno de puerta de enlace de ese stack. El despliegue conserva los directorios de compilación montados por puertas de enlace en ejecución y detenidas, incluidas las puertas de enlace más antiguas que montan una compilación directamente. Un enlace `current-<project>-<stack>` ausente no identifica otra compilación: el montaje original permanece protegido frente a la limpieza de retención. Las pestañas existentes del navegador mantienen el acceso a sus recursos con hash de contenido cuando se publica una compilación más reciente.

`--keep-source` conserva los clones de compilación tras completarse con éxito. `--skip-gates` registra las compuertas como no ejecutadas; no produce una release verificada adecuada para un stack que requiera esas compuertas.

Para ejecutar las comprobaciones existentes del workspace como compuertas de release, declara los nombres de sus scripts en el `package.json` del workspace. Por ejemplo, establece `"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}` cuando existan ambos scripts. Cada uno se ejecuta mediante `pnpm run` en orden con un plazo límite por compuerta (`1..1440` minutos enteros; las compuertas no listadas usan `120` minutos por defecto y cada `GateOutcome` registra `timeoutMs`). Los nombres de compuerta desconocidos o los tiempos límite fuera de rango hacen fallar tanto la vista previa como la compilación, y el compilador vuelve a verificar la política de compuertas fijada en Git y los cuerpos de los scripts antes de cada compuerta. Un script fallido o interrumpido deja cada compuerta posterior marcada como `not-run`. Utiliza una única definición de compuertas por workspace. Un proyecto que proporcione tanto esta lista (o `gateTimeoutMinutes`) como `scripts/gates.mjs` falla la validación.

Lee los resultados de las compuertas y la lista de artefactos antes del despliegue. El manifiesto describe qué se compiló; el registro de auditoría del demonio describe qué release tomó un stack.

## Comprender qué está compilado y qué está en ejecución {#understand-what-is-built-and-what-is-running}

Un proyecto posee múltiples stacks. Una release es una compilación almacenada que puede desplegarse en varios stacks; compilarla o descargarla no inicia ninguna aplicación. Mantén estas observaciones separadas:

| Evidencia | Qué establece |
| --- | --- |
| Manifiesto de release | Commits de origen, controles de compilación y artefactos empaquetados |
| Inventario actual del stack | Estado observado de los procesos, recuentos de aplicaciones y accesibilidad de nodos |
| Último despliegue registrado | El registro de auditoría `stack.start` más reciente para ese stack |
| Atestación | Qué midieron las sondas, en qué stack y en qué momento |
| Instantánea de publicación en Git | El resultado registrado de publicación del código fuente en tiempo de compilación; las compilaciones nuevas consultan el origen declarado |

En Console, selecciona el proyecto y abre **Releases**. **Estado de despliegue** enumera sus stacks, ubicación, recuentos de aplicaciones en ejecución/configuradas y el último despliegue registrado. La misma vista aparece en los detalles de la release y del stack. Los enlaces de stack y de release conectan estas vistas. La lista de artefactos contabiliza el almacenamiento en el controlador, dentro del filtro de proyecto seleccionado. No es un recuento de despliegues activos. **Carga alta del host** registra si el promedio de carga de cinco minutos de un host de compilación superó su número de núcleos de CPU cuando finalizaron las comprobaciones; los resultados de los controles permanecen separados.

Por ejemplo, `dev: stopped, Apps 0/6` y `test: running, Apps 6/6` describen dos stacks configurados en los que solo el stack remoto está en ejecución. Una release histórica junto a `test` no demuestra que esos procesos sigan usando esa compilación tras actualizaciones posteriores. Los propietarios actualizados reportan recibos de lanzamiento verificados: el ID de la release, el SHA-256 del manifiesto original, el SHA-256 del artefacto, el ID de lanzamiento y la hora de verificación viajan con cada observación del proceso. Console muestra **Release de lanzamiento verificada** solo cuando cada aplicación observada en ejecución cuenta con evidencia de lanzamiento completa y consistente. Los pares ausentes, propietarios heredados, manifiestos en conflicto y releases mixtas permanecen explícitos. Un recibo identifica el artefacto admitido en el lanzamiento; no inspecciona de forma continua el código ya cargado en memoria. Nunca infieras la identidad de lanzamiento a partir del último registro de auditoría, un nombre de directorio o un marcador de caché de compilación. Un nodo inalcanzable o una solicitud de inventario fallida permanece como desconocida, no como detenida ni vacía. Los recibos de lanzamiento confían en el nodo, en su propietario de proceso y en el sistema de archivos local; no son atestaciones remotas firmadas contra un host comprometido ni contra otro proceso con los mismos privilegios de usuario del sistema operativo.

El propietario también reporta la `generation` actual de la aplicación, de forma independiente al `launchId` de su recibo. El lector compartido exige que ambos coincidan cuando el propietario proporciona una generación. Esto abarca workers de hilos, pools de procesos y aplicaciones solo de workers que no tienen un único PID principal; `pid: null` no significa que dicha aplicación se haya detenido. El reemplazo de un proceso hijo invalida el recibo actual. Para aplicaciones instaladas, el reemplazo automático repite la verificación original del ejecutable y del entorno del cargador antes de iniciar el proceso. Una vez que la membresía se estabiliza, el propietario vuelve a comprobar la release instalada y confirma únicamente los hijos exactos del supervisor y los workers del pool activos observados durante toda esa comprobación. Un archivo modificado, una admisión fallida, un worker ausente o una detención concurrente mantienen el motivo explícitamente como **sin reportar**. Por lo tanto, el reciclaje normal de workers puede recuperar un recibo verificado sin reiniciar toda la aplicación. Un redimensionamiento completado parcialmente puede confirmar los miembros reales; la disponibilidad y el número de workers solicitado siguen siendo observaciones separadas.

Una generación obsoleta o malformada no puede rescatarse mediante un PID positivo. Los propietarios más antiguos sin generación conservan su lectura basada en PID; las aplicaciones sin un PID principal permanecen como **sin reportar** hasta que un propietario actualizado pueda observar su lanzamiento. Una actualización del backend por sí sola no puede inventar esta evidencia faltante. En el caso de stacks distribuidos, cada réplica física lleva su propia generación y recibo; una fila agregada nunca sustituye a una réplica no disponible.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Este comando de solo lectura utiliza el mismo modelo que Console. El código de salida `0` significa que las observaciones disponibles resuelven el informe; `2` significa evidencia incompleta, incluida una release actual sin reportar o historial/inventario no disponible; `1` significa fallo del comando. El JSON separa `inventory`, `history` y `runningRelease` por stack. Los JSON anteriores de `list` y `show` conservan `deployedOn` por compatibilidad e identifican su significado con `deploymentEvidence: "audit-history"`.

Cuando falte la evidencia de lanzamiento o una instalación pueda haber cambiado, utiliza **Inspeccionar archivos instalados** en la fila de Estado de despliegue del stack, o `--inspect-installed` en la CLI. Esta es una operación explícita de solo lectura disponible para los visualizadores; nunca se ejecuta durante el sondeo de estado y nunca reinicia aplicaciones. El nodo vincula su lectura a observaciones recientes del propietario sobre el proceso, la hora de inicio y el punto de entrada, y luego calcula el hash de los archivos retenidos y del bootstrap actual. El controlador compara el SHA-256 del archivo **y el recuento de bytes** con cada manifiesto coincidente del proyecto.

El resultado separa una release base retenida de las modificaciones instaladas. Un bootstrap cambiado o una compilación del framework reportada diferente aparece como **modificado**. Los artefactos reutilizados pueden coincidir con varias releases: todos los candidatos permanecen visibles como ambiguos. Un bootstrap coincidente es solo una comprobación parcial de la instalación; no se han verificado otros archivos ni la memoria cargada. Las observaciones en disco nunca crean recibos de lanzamiento. Los archivos faltantes, los backends de nodo no compatibles, las marcas de compilación no disponibles, los errores de catálogo y los cambios durante la inspección permanecen explícitos, en lugar de convertirse en una falsa coincidencia. El JSON agrega una colección `installed` separada sin cambiar `runningRelease`; las modificaciones, la ambigüedad o una inspección incompleta también terminan con el código de salida `2`.

La inspección está acotada: un escaneo por nodo, como máximo 32 identificadores de aplicación, ocho archivos por instalación, 512 MiB por archivo y 2 GiB de entrada de archivos por nodo. Los subprocesos de archivos tienen un límite de diez segundos y salida acotada; el trabajo en disco del nodo tiene un límite de 45 segundos. Un stack inspecciona como máximo 16 nodos con cuatro solicitudes simultáneas e informa sobre cualquier nodo excluido por el presupuesto de tiempo. Las instalaciones más grandes o los orígenes faltantes requieren una investigación de integridad por separado. No se aceptan rutas de archivos, variables de entorno ni contenidos de archivos por parte del visualizador.

La etiqueta neutral **Historial: test** indica un despliegue registrado. **Git: publicación registrada** indica que el manifiesto registró un resultado positivo de publicación del código fuente. **Git: origen no publicado** indica que registró un resultado negativo, incluido un origen explícitamente local. **Git: sin verificar** indica que el compilador no pudo establecer la publicación. Estas etiquetas describen evidencia del código fuente, no la ejecución en localhost, el estado de carga al almacén de artefactos ni la disponibilidad actual de un servidor Git.

Las compilaciones nuevas consultan las ramas y etiquetas actuales del origen declarado. Las referencias remotas en caché por sí solas no pueden establecer la publicación. Los manifiestos más antiguos conservan la observación más débil de seguimiento remoto realizada por su compilador; actualizar Console no refuerza ni reescribe esos recibos. Vuelve a compilar para obtener la nueva observación. La política de stack existente `requireOnRemote` continúa evaluando el resultado registrado para que una actualización no invalide silenciosamente las releases fijadas ni el rollback.

Las configuraciones importadas conservan su espacio de nombres de tiempo de ejecución. El estado de despliegue une ese espacio de nombres al proyecto/stack canónico y elige el registro más reciente. Los registros en conflicto o las marcas de tiempo no válidas permanecen como incertidumbre explícita; no se necesita registrar ningún proyecto adicional.

El punto de entrada compatible con el navegador `@omnitron-dev/omnitron/release-reading` exporta `readReleaseDeploymentState`, `stackDeploymentHistory` y `readSourcePublication` para otros clientes. Compone las APIs existentes de stack y de auditoría sin aprovisionar, iniciar, detener ni desplegar nada.

## Identidad de dependencias {#dependency-identity}

Para el desarrollo local del SDK, ejecuta `omnitron sdk init` para instalar o actualizar el hook de pnpm administrado. Las anulaciones relativas `file:` y `link:` se resuelven desde el espacio de trabajo consumidor en el perfil de desarrollo, incluidas las dependencias transitivas. Usa `omnitron sdk registry` para paquetes publicados u `omnitron sdk vendored` para archivos confirmados en el repositorio.

El paquete local incluye paquetes del espacio de trabajo y anulaciones locales de archivos `file:`. Consulta a pnpm las anulaciones efectivas, valida el nombre del paquete de cada archivo y registra su versión y SHA-256 en `BUNDLE.json`. El destino instala esos mismos bytes. Un archivo faltante o un archivo fuera de su espacio de trabajo de origen hace fallar la compilación en lugar de seleccionar silenciosamente el paquete publicado. La copia se vuelve a verificar antes de completar el paquete; modificar un archivo durante el empaquetado hace fallar la compilación. El contenido de los archivos, la configuración de resolución y los lockfiles también participan en la caché de compilación de la aplicación, incluidos los reemplazos de la misma versión.

Las dependencias directas y las dependencias opcionales usan la misma anulación que los consumidores transitivos. También se conservan las anulaciones de versión del registro. Los binarios específicos de la plataforma se instalan en el destino; un árbol `node_modules` de macOS nunca se copia a Linux. Después de publicar una dependencia en npm, actualiza su versión y lockfile, elimina su anulación de archivo local y verifica una instalación limpia antes del despliegue.

### Verificar una dependencia desde el registro {#promoting-a-dependency-from-npm}

Para una publicación coordinada de Xec o Kysera, compara cada versión exacta con el SHA-512 guardado del publicador. Una carga aceptada, una etiqueta de distribución y un tarball descargable pueden hacerse visibles en momentos diferentes. Descarga por nombre de paquete y versión exacta desde una caché nueva para usar el mismo índice que una instalación. Si esta lectura devuelve `ETARGET` después de que npm haya aceptado la carga, conserva el recibo original y reintenta la lectura a medida que se actualiza el índice del registro.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Compara el SHA-512 de los bytes descargados tanto con la integridad del registro como con el recibo de preparación (Omnitron 0.4.45 fija Xec `0.13.11` y Kysera `0.10.8`). Una vez que todo el lote coincida, actualiza los manifiestos y el lockfile juntos. Mantén cualquier excepción de antigüedad mínima de release limitada a una versión exacta y verificada del paquete. Ejecuta dos compilaciones desde copias limpias separadas con el mismo ejecutable de Node, la misma versión de pnpm y el mismo destino. Compara el runtime, los archivos de aplicación y los recursos estáticos, y luego prueba la admisión de los archivos resultantes en el runtime de destino. Los registros de releases en vivo continúan refiriéndose a sus resúmenes originales.

### Seguimiento de una transferencia remota {#following-a-remote-transfer}

Abre **Despliegues** en el espacio de trabajo del proyecto o ejecuta `omnitron --json stack progress <project> [stack]`. Cada inicio remoto de stack asigna un ID de operación al aprovisionamiento y la entrega en sus nodos. Expande **Detalles de transferencia** para copiar ese ID, la marca de tiempo o la release seleccionada. Dos stacks que comparten un host y un nombre de aplicación tienen observaciones separadas. El informe más reciente para cada stack, nodo y aplicación se mantiene en la memoria del controlador. Un controlador anterior puede proporcionar informes sin identidad de espacio de trabajo. Console los mantiene detrás de un control explícito. Usa **Auditoría** para los inicios registrados y **Releases** para obtener evidencia de qué artefacto cargó un proceso.

## Validar copias de trabajo de origen vinculadas {#validate-linked-source-checkouts}

Las aplicaciones de desarrollo pueden compartir una copia de trabajo hermana de Omnitron. El compilador de releases reproduce esa disposición relativa con clones limpios de commits fijados. Las herramientas de la aplicación pueden usar la misma validación mediante el punto de entrada exclusivo de Node `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

El planificador rechaza múltiples raíces de origen externas, destinos fuera del espacio de trabajo y disposiciones que escapen del directorio de compilación aislado. Las herramientas también deben comprobar que los enlaces instalados y los manifiestos de paquete existan. Las dependencias publicadas no necesitan ninguna disposición de copia de trabajo hermana. No reemplaces esta validación por un recuento permitido de enlaces: agregar un módulo del framework no cambia si una disposición es reproducible.

## Verificar el sistema desplegado {#verify-the-deployed-system}

Una atestación registra lo que las sondas midieron sobre una versión en un stack específico.
El éxito de la compilación por sí solo no garantiza que la aplicación desplegada funcione.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` prepara las propias sondas de la versión en el nodo del stack y las ejecuta
bajo su concesión de despliegue. El proyecto proporciona su implementación de las sondas.
El daemon registra los resultados y la procedencia de los orígenes de las sondas.

Para enviar en su lugar un resultado ya recopilado:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Use un único modo de entrada: `--on-node` o `--from`. El daemon comprueba la vigencia
de la atestación frente al historial de despliegues. Un fallo de sonda registrado sigue
siendo un fallo; almacenar el resultado no lo convierte en una compuerta superada.

## Mover una versión entre máquinas {#move-a-release-between-machines}

Configure `releaseStore` en la configuración del daemon y guarde su credencial
en la bóveda. Los comandos de transferencia utilizan el almacén de artefactos:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Una operación `pull` verifica la versión recibida antes de hacerla disponible localmente.
`--root <dir>` cambia el directorio raíz local de versiones. `push --repair` reescribe los objetos
cuando se detecta que un almacén está dañado; es una operación explícita de reparación.

### S3 privado en un nodo de compilación {#private-s3-on-a-build-node}

Un único bucket S3 puede dar servicio a compiladores en distintas máquinas. Utilice su endpoint HTTPS cuando los compiladores puedan alcanzarlo directamente. Para un servicio MinIO vinculado a loopback, configure el compilador en el host de almacenamiento con su endpoint local. En otros compiladores, añada una ruta SSH al mismo bucket en la configuración del daemon. Omnitron utiliza Xec para abrir un socket de reenvío privado para cada transferencia. La CLI, los trabajos de compilación y Console utilizan la misma configuración.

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

La cuenta de servicio SSH solo necesita reenvío local hacia la dirección loopback numérica y el puerto declarados. Restrinja su clave a ese destino. Mantenga deshabilitadas las sesiones de shell, el reenvío de agente, los PTY y el reenvío remoto. Una clave privada cifrada puede hacer referencia a una entrada de la bóveda en `ssh.passphrase`. Antes de habilitar la ruta, verifique la huella digital del servidor SSH mediante el registro del nodo u otro canal de confianza. La clave S3 controla el acceso de forma independiente. Limite el alcance de un escritor a los objetos de su proyecto y conceda a los lectores únicamente el acceso necesario para obtener versiones verificadas.

Ejecute `omnitron release preflight` o abra **Releases → Build a release** para ver el destino configurado. Esta inspección lee la configuración. Confirme la entrega real publicando una versión verificada, descargándola mediante `pull` en otro host y comparando el SHA-256 del índice. Una ruta SSH cerrada aborta la transferencia. Repetir la operación comprueba el índice de S3. Los endpoints loopback en máquinas distintas apuntan a servicios independientes a menos que la ruta esté configurada. Actualice todos los clientes participantes antes de introducir la configuración SSH opcional o escribir índices de formato 2 en un bucket compartido.

Para un almacén compartido, emita credenciales de escritura independientes para el prefijo de cada proyecto y credenciales de solo lectura para sus consumidores. Conceda a los escritores permisos condicionales de PUT y GET sobre los objetos de su proyecto. Mantenga la identidad administrativa en el host de almacenamiento. Valide el acceso con una versión sintética antes de asignar un perfil de trabajo. Un lector debe fallar al escribir, un compilador debe fallar al escribir en el prefijo de otro proyecto y un GET anónimo de un índice conocido debe fallar. Compare el resumen real del índice y los bytes del archivo comprimido después de un pull en cada host participante y tras una transferencia interrumpida.

Una cuenta de OpenSSH exclusiva para reenvío puede usar `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` y `MaxSessions 0`. Deshabilite el reenvío de sockets Unix y el reenvío inverso, el reenvío de agente, X11 y la asignación de PTY para esta cuenta. Emita una clave independiente por nodo y haga que las claves públicas autorizadas sean legibles por la cuenta. Confirme la política efectiva de `sshd -T -C` y pruebe tanto un destino permitido como uno rechazado. Guarde las credenciales SSH y las credenciales S3 en las bóvedas de sus respectivos nodos.

Compruebe el soporte de seguridad del servidor S3, así como su compatibilidad con escrituras condicionales. La imagen archivada de MinIO Community de septiembre de 2025 acepta escrituras falsificadas con tráiler sin firmar bajo las condiciones documentadas en el aviso del proveedor. Un bucket aislado y una red privada no verifican la firma de una solicitud. [Aviso de seguridad de MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Conservar artefactos recuperables {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Sin `--yes`, `prune` informa qué eliminaría. A través de RPC (`OmnitronRelease.prune`)
y en Console **Releases → Prune**, la eliminación requiere el resumen hexadecimal `review`
de 64 caracteres devuelto por la vista previa (el parámetro heredado `apply: true` se rechaza)
y admite filtrado por proyecto. La depuración aplicada protege las versiones referenciadas
por los registros de despliegue más recientes y las selecciones activas del stack (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`, y la evidencia de workers
o consumidores). Si ese historial no está disponible
o una versión registrada carece de identidad, la depuración aplicada normal se rechaza. Esta
protección no atestigua la identidad del proceso actual; conserve explícitamente los artefactos
de recuperación e investigue los despliegues fuera de banda antes de eliminar.

Conservar un artefacto es solo una parte de la recuperación. Una aplicación anterior
debe seguir siendo compatible con el esquema actual. Consulte
[Preparación para producción](../deployment/production-readiness.md).

## Integración de herramientas del proyecto {#project-tool-integration}

Las sondas específicas de la aplicación y las herramientas de cuenta pertenecen al repositorio de la
aplicación. Omnitron proporciona el transporte de nodos, la coordinación de despliegues y las
direcciones de los contenedores.

El entorno de contenedores utiliza `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` y `<PROJECT>_GATEWAY_CONTAINER`. El espacio de nombres
proviene del nombre del proyecto registrado, en mayúsculas y con los signos de puntuación reemplazados
por guiones bajos. Los valores utilizan el prefijo de contenedor real del stack. Un proyecto
llamado `sample` recibe por lo tanto `SAMPLE_PG_CONTAINER`, incluso si sus
contenedores utilizan un prefijo personalizado.

Este contrato permite que una aplicación privada siga siendo un banco de pruebas de integración
sin convertir su identidad en parte del framework.

Las herramientas TypeScript del lado del operador pueden importar `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` y
`StackInfrastructureManager` desde `@omnitron-dev/omnitron/operations`.
Este es un punto de entrada para servidor/CLI: manténgalo fuera de los paquetes de navegador y deje que el
daemon conserve las credenciales de transporte en su bóveda. Los pipelines habituales de la CLI y de Console
siguen siendo la interfaz para ejecutar y hacer seguimiento de los despliegues.

### Verificar un recibo de despliegue {#deployment-target}

Un Pipeline puede finalizar correctamente después de preparar una compilación. Para saber si
también activó la aplicación prevista, compruebe por separado el destino guardado y el
recibo de ejecución. Las utilidades de
`@omnitron-dev/omnitron/deployment-target` responden a tres preguntas.

| Pregunta | Verificación |
| --- | --- |
| ¿Es esta la ruta prevista? | `registeredDeploymentTarget` lee `OMNITRON_DEPLOYMENT_TARGET` de un único paso Xec incondicional sin reintentos ni dependencias. El destino vincula proyecto, stack, ID de nodo, commit del operador, revisión y resumen del artefacto. El nodo debe coincidir con el paso. |
| ¿Fue esta la solicitud revisada? | `matchesDeploymentRequest` compara los ID de ejecución y Pipeline, la revisión de definición esperada, el destino y el resumen de revisión opcional. Una ejecución parametrizada no es válida. |
| ¿Informó la activación? | `deploymentConfirmed` requiere que tanto la ejecución como el único paso Xec finalicen con éxito, un código de salida cero y una línea JSON final que contenga únicamente `status: "confirmed"` y el campo `deployment` coincidente. |

Utilice `checkedDeploymentCatalog` sobre los dos primeros resultados del descubrimiento con ámbito.
Rechaza filas no relacionadas de controladores antiguos que ignoran el ámbito.
Una ruta guardada no otorga autoridad. Para conocer el estado actual del proceso, siga
[la versión en ejecución](#understand-what-is-built-and-what-is-running).

## Referencia de comandos {#command-reference}

| Comando | Propósito |
| --- | --- |
| `omnitron release build <project>` | Compilar los commits fijados del proyecto y del entorno de ejecución |
| `omnitron release list` | Listar los artefactos del controlador y el historial de despliegues registrado |
| `omnitron release status <project>` | Observar la ubicación del stack, el estado del proceso y el historial de despliegues por separado |
| `omnitron release show <id>` | Inspeccionar commits, compuertas y artefactos |
| `omnitron release attest <id>` | Registrar resultados de sondas para un stack |
| `omnitron release push <id>` | Subir al almacén de artefactos configurado |
| `omnitron release pull <id>` | Obtener y verificar una versión almacenada |
| `omnitron release prune` | Previsualizar o aplicar la retención |

Utilice `--help` en un comando para ver su conjunto completo de opciones.

## Preparar sin dañar la versión en ejecución {#prepare-without-damaging-the-running-release}

La instalación remota de aplicaciones utiliza un directorio separado identificado por la versión del paquete y el resumen del artefacto. Reinstalar una versión de un paquete no borra el directorio que se encuentra actualmente en ejecución. Una transferencia fallida, una validación de archivo o una comprobación de destino dejan intactos los archivos de la aplicación existentes. Las versiones verificadas nunca instalan paquetes al llegar. La ruta explícita del paquete de desarrollo heredado cuenta con comprobaciones de instalación y de motor independientes; no constituye un respaldo para una versión verificada rechazada.

El recibo de instalación registra el SDK y la carga útil sin modificar de la aplicación, las identidades del productor y del consumidor, el destino de ejecución exacto y la vinculación del propietario físico. Se rechaza reutilizar el recibo de otro propietario incluso cuando los bytes de su SDK coincidan. La preparación no evalúa un módulo de aplicación. Una entrada instalada debe superar la comprobación de su recibo antes de la introspección de arranque o la ejecución de scripts; un recibo faltante o modificado no puede convertirla silenciosamente en una aplicación de desarrollo.

Para cada nodo, todos los artefactos seleccionados deben instalarse y migrarse correctamente antes de publicar nuevas definiciones de arranque. Si falla una preparación, no se activa ningún candidato en ese nodo. Es posible que migraciones anteriores exitosas ya se hayan confirmado: esto no es una transacción entre bases de datos de aplicaciones. Utilice cambios de esquema retrocompatibles y copias de seguridad de bases de datos verificadas.

La publicación conserva las definiciones de las aplicaciones fuera del despliegue seleccionado, actualiza las rutas de versión del contrato explícito de actualización del host mientras mantiene sus hooks y escribe los archivos privados de arranque mediante el reemplazo atómico de archivos. Una instantánea privada de registro en el nodo permite restaurar la configuración anterior tras un fallo de publicación o registro. Una publicación de múltiples archivos puede interrumpirse; la verificación previa de actualización del host rechaza configuraciones inconsistentes. La restauración de la configuración no demuestra por sí sola que los procesos en ejecución se hayan revertido; inspeccione la salud de la aplicación y el resultado del despliegue.

### Compilar por delante de la copia de trabajo en ejecución {#published-source}

Suponga que una copia de trabajo registrada limpia debe permanecer en la revisión A mientras su rama publicada está lista para la revisión B. Para una operación `xec update stack-auto`, coloque un objeto `publishedSource` bajo `builder` en una política privada separada. Acepta exactamente tres campos.

| Campo | Evidencia requerida |
| --- | --- |
| `localCommit` | SHA completo de A. La rama activa en la copia de trabajo, su referencia de rama local y HEAD deben coincidir. |
| `commit` | SHA completo de B, un commit diferente descendiente de A. Tanto la referencia local de seguimiento remoto como la rama anunciada por el remoto deben apuntar a B. |
| `remoteSha256` | SHA-256 en minúsculas de la URL de obtención aprobada, sin salto de línea final. El remoto debe tener una URL de obtención y una URL de envío idéntica. |

El emisor compila una instantánea limpia a partir de la referencia de seguimiento verificada, dejando intactas la copia de trabajo registrada y sus dependencias. Un cambio en cualquiera de las revisiones o en el remoto antes del envío bloquea la actualización. Mantenga la misma política para la revisión, preparación, activación y conciliación después de una respuesta perdida. Un cambio posterior de rama no puede indicarle si una operación enviada se ejecutó. Inspeccione su recibo antes de tomar otra decisión.

Este modo excluye `--watch`. Omita `publishedSource` para seguir la rama local. Para un traspaso del backend, verifique por separado cualquier [recibo de montaje histórico](./backend-handoff.md#historical-mounts).

### Pruebas selectivas, compilaciones en emisor y paquetes sin conexión {#selective-tests-and-issuer-builds}

- **Vista previa y ejecución de pruebas selectivas:** previsualice qué compuertas de pruebas ejecutaría una compilación en una revisión fijada antes de iniciarla:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (pasar el `--test-scope <digest>` devuelto vincula la compilación a esa selección exacta; tenga en cuenta que los clones superficiales sin historial de `--test-base` no pueden demostrar un conjunto afectado). Los proyectos que implementan compuertas selectivas exponen `scripts/gates.mjs --only=...`. Los stacks que importan artefactos de productor también pueden exigir `release.requiredProducerGates` en `StackReleaseRequirements`.
- **Compilaciones en emisor y paquetes de registro sin conexión:** delegue la compilación de versiones a un nodo emisor inscrito con `omnitron release build ... --issuer <node-id> --run-id <uuid>`
  (o inspeccione el plan de compilación con `omnitron release plan-build ... --capture-for --workflow --issuer ...`).
  Para compilaciones en emisor Linux x64 sin acceso en vivo al registro, proporcione un espejo sin conexión verificado mediante `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Verificación sin conexión de subárbol web y `sourceStamp` nativo:**
  `inspectReleaseArtifact` verifica tanto `subtree: { directory, manifestSha256, artifactSha256 }`
  para compilaciones web estáticas como `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`
  (`outputsSha256`) para artefactos nativos.
- **Adopción de SDK integrado y preparación de reversión:** integre una revisión limpia de Omnitron con
  `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>`
  y adóptela mediante `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`.
  Antes de cambiar un stack consumidor a una nueva versión del SDK del registro, prepare su instantánea de reversión con `omnitron sdk registry --prepare <candidate> --previous <checkout> --check`.

### Grupos inmutables de activos estáticos {#immutable-static-asset-pools}

Para evitar `ChunkLoadError` cuando los usuarios mantienen pestañas abiertas entre despliegues del frontend, conserve los activos con hash anteriores en el grupo de activos inmutables del host en `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public`:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

Cada solicitud declara el propietario `(project, stack, app)` y un manifiesto SHA-256 del directorio completo. La publicación rechaza colisiones de URL con bytes diferentes, registra un manifiesto pendiente duradero para la recuperación ante fallos y sirve respuestas `404` genuinas con `Cache-Control: no-store` para activos ausentes (nunca un respaldo HTML de SPA). Los scripts de despliegue del lado del servidor pueden utilizar `RemoteDeployer.carryPreviousBuildForward` (con ámbito de propietario), `immutableAssetsRoot(owner)`, `publishLocalAssets` y `verifyLocalAssets` (`LocalAssetProof`) de `@omnitron-dev/omnitron/operations`.

### Preparar una puerta de enlace mientras el sitio anterior atiende tráfico {#prepare-gateway}

Para una puerta de enlace directa, solicite la preparación durante la **primera** entrega de Files.
Desde una copia de trabajo de controlador compilada con una política de aplicación revisada, deténgase en la preparación para inspeccionar el resultado antes de realizar el cambio.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

La preparación verifica el árbol candidato mientras el sitio original permanece en vivo.
Una preparación existente conserva sus entradas originales. En la activación, la transición `preserve` comprueba la infraestructura en ejecución y los árboles de origen y destino revisados. Un retorno también comprueba la generación seleccionada.

Si la versión modifica un módulo OpenResty existente, ambos pares deben admitir `--stage-gateway-lua`. Inclúyalo junto con `--stage-direct-gateway` en la primera preparación. Solo puede cambiar un archivo regular `lua/<name>.lua` con modo `0644` en el árbol montado. El directorio debe permanecer montado de solo lectura en el mismo contenedor de puerta de enlace.

Durante la parada retenida, el destinatario verifica los bytes montados, prueba la configuración y permite una recarga tras la validación. Debe observar trabajadores de reemplazo estables bajo el mismo proceso maestro. El cercado de mantenimiento de la puerta de enlace utiliza compare-and-set de Lua en Redis sobre las claves de despliegue y aviso, y tanto las actualizaciones de host como los despliegues de aplicaciones verifican `/` y `/api/main/health` (exigiendo JSON `status: "online"` y rechazando un respaldo HTML de SPA) bajo una generación de puerta de enlace y un token de sondeo. El envío del despliegue de aplicaciones utiliza `OmnitronProject.dispatchReviewedRelease` (vinculando contadores de intentos de un solo uso del controlador para que un envío interrumpido pueda reanudarse una vez de forma segura, exigiendo 3 observaciones saludables recientes separadas por al menos 5 segundos y verificando `builder.sdk` y los identificadores del grupo de trabajadores); los despliegues desatendidos en Linux también pueden ejecutarse mediante `pnpm exec xec update deploy <policy>`. Si falta una respuesta o los trabajadores se desvían, conserve ambas compilaciones, el registro de parada y el diario del destinatario. Concilie la operación antes de realizar otra acción. No repita la recarga.

Si una carga directa de puerta de enlace es rechazada antes de la publicación, la CLI receptora sale con `GATEWAY_UPLOAD_REFUSED` y conserva el diario del destinatario sin modificar el selector en vivo ni las aplicaciones en ejecución. Tanto el controlador como la CLI receptora pueden revisar un único reintento únicamente estático:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Omita `--stage-direct-gateway` y `--stage-gateway-lua` en la revisión y el reintento; Xec recupera las entradas de preparación originales del diario de preparación. La revisión verifica la solicitud original, ambos árboles de aplicación instalados en el destinatario, el selector en vivo y la evidencia de rechazo (el protocolo 1 comprueba la única carga rechazada sin modificar que coincida en tamaño de archivo y SHA-256; el protocolo 2 verifica el sello de rechazo tipado). El reintento prepara únicamente el árbol estático sin reinstalar aplicaciones, cambiar el selector ni recargar la puerta de enlace.

Para un stack de árbol de trabajo local con contenedores conservados, consulte [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) para revisar y certificar un cambio local de `lua/*.lua` frente a los commits de Git y los archivos montados en vivo. Tras un arranque en frío en un stack local deshabilitado sin monitor de infraestructura activo, revise primero los contenedores retenidos con `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (lo que marca `coldGateway: true` y requiere un `--review <digest>` explícito para registrar `retainedGatewaySha256`), y luego ejecute `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`. Confirmar la puerta de enlace en frío mantiene las aplicaciones detenidas (`savedStart: null`, `launch: "separate-review-required"`) y no autoriza un inicio, actualización de SDK, copia de seguridad ni migración de base de datos.

`omnitron fleet publish-assets` conserva por separado los activos públicos inmutables. Elija un ID de nodo o `--local` y proporcione `--request` con el propietario y los inventarios de origen fijados. El recibo informa los archivos añadidos y reutilizados. Esto puede mantener disponibles para los navegadores los fragmentos con hash antiguos entre cambios.

El protocolo de despliegue utiliza comandos receptores ocultos ejecutados como la cuenta de servicio inscrita con descriptores de archivo privados `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`, límite de 512 MiB) y comprobaciones de identidad de descriptor antes de la publicación: `omnitron fleet verify-published` verifica ambos árboles de aplicación instalados y la evidencia del propietario, `omnitron fleet probe-static` comprueba la cuenta de servicio y el directorio de bloqueo privado, `omnitron fleet receive-static` transmite y valida el archivo por stdin, `omnitron fleet review-static` inspecciona la evidencia de rechazo en modo de solo lectura, `omnitron fleet select-static` comprueba o cambia el selector directo, y `omnitron fleet gateway-operation` gestiona una publicación aprobada. Ejecute el flujo de trabajo de despliegue revisado en lugar de invocar estos procesos manualmente. Consulte la [guía de actualización del host](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/HOST-UPGRADES.md).

Para migraciones aditivas de PostgreSQL que requieren preparar una versión de retorno compatible del mismo SDK (`xec recovery-handlers`), verificar programas históricos de migración del registro (`reviewRegistryCliRelease`) y coordinar un propietario de datos PostgreSQL inscrito (`xec migrate-release`), consulte [Migraciones aditivas revisadas de PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

### Verificar el próximo inicio del demonio {#verify-daemon-startup}

Antes de una actualización controlada del demonio, Omnitron compara el inventario en servicio con la configuración que cargaría desde disco un demonio nuevo. Las aplicaciones faltantes o las rutas de versión obsoletas fallan la verificación previa antes de detener el demonio. El ejecutable real de Node de un demonio bifurcado se captura y reutiliza para el reinicio controlado, sin cambiar el enlace global de Node del host. Las actualizaciones de Systemd conservan la vinculación de tiempo de ejecución capturada de la unidad. Las comprobaciones de salud específicas de cada aplicación deben aprobarse tras la restauración.

Los nodos nuevos sin un entorno de ejecución usan Node 22.23.4 de forma predeterminada. Los entornos de ejecución existentes no son reemplazados globalmente por un despliegue. Compruebe la compatibilidad del motor de la aplicación y utilice un entorno de ejecución con ámbito explícito o una configuración de supervisor al actualizar un host que ejecute otro software.
