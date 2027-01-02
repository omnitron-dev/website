---
id: "es/omnitron/releases"
slug: "/es/docs/omnitron/releases"
title: "Lanzamientos y verificación"
description: "Compila a partir de commits fijados del proyecto y del entorno de ejecución, verifica artefactos, atesta en un stack y conserva una ruta de recuperación."
locale: "es"
canonicalId: "omnitron/releases"
canonicalSha256: "99ea618b5987f3ed"
---

# Lanzamientos y verificación {#releases-and-verification}

`omnitron release` separa la compilación de un artefacto de su despliegue. Un lanzamiento registra el **commit del proyecto** y el **commit de Omnitron** utilizados para compilar sus aplicaciones. La compilación se ejecuta en clones limpios y almacena sus puertas de validación, artefactos y manifiesto.

## Desarrollo local del SDK y despliegues desde el registro {#local-sdk-development-and-registry-deployments}

[Configura el registro](../getting-started/package-registry.md#project) para tu espacio de trabajo. Proporciona al ejecutor de compilación un lector independiente. Verifica que las versiones fijadas estén disponibles antes de crear un lanzamiento.

Confirma en Git las versiones exactas de la plataforma en tu catálogo de pnpm y el archivo lockfile de registro resultante. Con una copia local del framework, `omnitron sdk init` prepara un pequeño hook de pnpm para el repositorio consumidor. Confirma ese hook y su archivo lockfile actualizado. Detén las aplicaciones del árbol de trabajo antes de cambiar sus dependencias instaladas. Desde el espacio de trabajo consumidor:

```sh
omnitron sdk dev /work/framework --stack dev
```

El comando compila los paquetes seleccionados y verifica su resolución física en todos los importadores del espacio de trabajo. Un perfil privado en `.omnitron/dev-sdk` proporciona las anulaciones locales y el bloqueo de pnpm a las instalaciones normales, comandos de prueba e IDE. Mantén el comando en ejecución mientras editas la plataforma. Observa los cambios en el código fuente, espera a que las compilaciones tengan éxito y luego actualiza las aplicaciones en línea afectadas cuya política de observación esté habilitada en el stack local indicado. Un frontend con Vite puede servir los módulos compilados de los paquetes seleccionados a través de su ruta normal de HMR. Omite `--stack` para gestionar tú mismo la recarga de las aplicaciones. Usa `--no-watch` para instalar el perfil por separado. Reanuda con `omnitron sdk dev --stack dev`. La selección guardada persiste, pero el observador es un proceso en primer plano: se detiene cuando ese comando finaliza.

Cambiar la selección primero conserva la instalación de dependencias actual y las salidas de compilación en `OMNITRON_DEV_CACHE`. Esta copia de recuperación es independiente de las copias de seguridad de la base de datos de la aplicación: permite que `sdk recover` restaure los bytes exactos del SDK anterior sin volver a compilar ni realizar otra resolución de dependencias. Coloca la caché en un volumen de desarrollo con espacio suficiente para los bytes retenidos informados. Una recompilación explícita única o un inicio revisado también conservan una copia de recuperación cuando la selección ya está activa. Un acierto en la caché de Turbo aún puede reemplazar archivos en el directorio de salida.

Para árboles `node_modules` de `8 MiB` o más, las instantáneas de recuperación de desarrollo y de registro usan el **formato de imagen de recuperación de SDK 1**: dos archivos privados (`data` como un flujo secuencial e `index` que registra resúmenes SHA-256 por página, resúmenes de archivos, modos, marcas de tiempo, directorios y enlaces simbólicos). Restaurar instantáneas de formato 1 requiere una CLI compatible con el formato de imagen 1 (las instantáneas de directorio anteriores siguen siendo legibles). `omnitron sdk dev --prepared` lee la instalación activa y la imagen de recuperación de forma concurrente; `preflightRuntimeRegistrySdks` comprueba el estado de Git desde el principio, verifica hasta tres raíces de SDK independientes de forma concurrente (`REGISTRY_PROJECT_CONCURRENCY = 3`) con recomprobaciones cruzadas de enlaces de registro entre pares al finalizar cada una y antes de cada nuevo espacio, comparte evidencia determinista de archivos analizados (`archiveScope`) entre lectores y permite que los recorridos largos de directorios tomen prestados dinámicamente hilos de trabajo inactivos en los límites de ejecución (`>= 128` entradas restantes) a medida que terminan las comprobaciones más cortas.

A partir de Omnitron 0.4.13, cada línea de progreso del SDK indica la siguiente fase y muestra la duración de la fase completada junto con el tiempo total transcurrido. El inventario mide los archivos seleccionados. La retención los copia y comprueba las copias. La verificación vuelve a comprobar los archivos originales y guarda la prueba de recuperación. El conteo de MiB informado cubre las dependencias y las salidas generadas.

Las lecturas de archivos, comprobaciones de entrada, cálculo de hashes de recibos, verificación de archivos comprimidos y copias independientes se ejecutan con concurrencia acotada (copias paralelas de árboles hermanos en carriles compartidos, cálculo de hashes cancelable en hilos de trabajo para árboles no triviales y un presupuesto compartido de descriptores de archivos durante la verificación de archivos del framework instalado). Las líneas de progreso informan los archivos regulares completados, los enlaces simbólicos y los MiB lógicos como máximo una vez cada 2 segundos durante `retain` y una vez en `verify` (cubriendo bytes lógicos, incluidos los candidatos de caché descartados y los archivos clonados, no el uso físico en disco). La prueba registra el contenido, los modos y los enlaces simbólicos en orden determinista. Si falla la copia, todos los escritores activos finalizan antes de eliminar el directorio privado de preparación. La recuperación rechaza ediciones externas o una escritura interrumpida cuya propiedad no pueda establecerse. Detén los consumidores de código fuente antes de la recuperación; un tiempo de espera agotado no es prueba de que un escritor anterior se haya detenido.

Para un stack del árbol de trabajo detenido intencionadamente, primero confirma que su última detención conservó la infraestructura. Obtén una revisión de inicio reciente sobre ese estado detenido y luego pasa su resumen al observador del SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

El observador compila el SDK y solicita un inicio para esa detención. Las primeras generaciones de aplicaciones confirmadas establecen los recibos del SDK. Si se pierde la respuesta, inspecciona el estado informado antes de volver a intentarlo. Las aplicaciones que gestionan su propio HMR (`watch: false`) se informan por separado. Añade `--no-watch` para un único inicio revisado.

`omnitron --json sdk status` informa el origen activo y el recuento de importaciones verificadas. Añade `--explain` para obtener un diagnóstico sin conexión que compara los metadatos locales del registro, la revisión y el árbol de la copia de trabajo, el lockfile y las entradas, las versiones del SDK resueltas y `previous.identity` (identificando recibos antiguos de macOS como `device-changed-without-uuid` — los nuevos recibos de macOS vinculan el UUID del volumen APFS + inodo para que los remontajes sigan siendo verificables, y `verifyPreparedRegistryInputs` admite migrar desde recibos antiguos basados en número de dispositivo) sin contactar al propietario de la ejecución (`admission: "not-checked"`).
Añade `--stack dev` para comprobar los recibos existentes frente a las generaciones actuales del propietario, incluidas cadenas de actualizaciones de entorno de ejecución `local-sync` aceptadas y verificadas mediante la línea base de solo lectura `registrySdk` registrada durante la preparación local revisada del entorno de ejecución (que resuelve un límite `registeredPath` enlazado a su `root` físico y nunca muta recibos de instalación ni autoriza la selección o recuperación del SDK).
Para confirmar un nuevo lanzamiento `preserve` (o un cambio limitado a los `staticCheckoutFiles` declarados) sobre un SDK de registro aceptado sin cambios y sin tocar otros stacks, ejecuta `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]` (o `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`).
Las revisiones de repositorios consumidores en `sdk reattest` y las transiciones del SDK aceptan IDs de objeto Git completos en minúsculas, ya sea en **SHA-1 (40 hex)** o **SHA-256 (64 hex)** que coincidan con `--show-object-format=storage` — se rechazan los hashes abreviados y las etiquetas, ambas copias de trabajo en una transición o revisión estática deben usar el mismo formato de objeto del consumidor, y las revisiones del framework/entorno de ejecución (`--omni-commit`, `--reader-commit`, `framework`) siguen siendo SHA-1 de 40 caracteres.
Al inspeccionar proyectos locales pares que fijan una versión diferente de pnpm durante `sdk registry --prepare/--check/--review`, establece `OMNITRON_SDK_INSPECTION_PNPM` en una ruta absoluta a un ejecutable de pnpm. En una **primera** transición de registro con alcance (`omnitron sdk registry --previous-registry-artifacts --stack <name>` con `--prepare` o `--prepared --start-stopped` y sin recibo previo de lanzamiento del SDK), el planificador puede conservar un parche exacto confirmado en Git de `@omnitron-dev/prism@<semver>` en `patches/<name>.patch` (blob regular de Git `<= 1 MiB`, referenciado por `pnpm-workspace.yaml` y fijado por SHA-256 en el lockfile) para reversión tras una verificación estricta en memoria de reemplazos exactos de texto LF en hasta 16 archivos `dist/**/*.js` / `dist/**/*.d.ts` (`<= 8 MiB` en total); el parche verificado aparece en `plan.before.rollbackPatch` (cubierto por el resumen de revisión), mientras que el lanzamiento candidato debe pasar a una versión diferente de `@omnitron-dev/prism` y a un commit del framework **sin** parches de `@omnitron-dev/*`. Consulta [SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/SDK-REATTEST.md).
Después de detener las aplicaciones que usan el SDK de desarrollo, elige el comando que corresponda con la distribución en el lockfile del proyecto.

| Distribución del proyecto | Regreso desde desarrollo | Verificación |
| --- | --- | --- |
| Paquetes npm | `omnitron sdk registry` | Las versiones instaladas y el SHA-512 coinciden con el lockfile de registro congelado. |
| Archivos comprimidos de SDK confirmados en Git | `omnitron sdk vendored` | Los blobs Git de los archivos, los hashes del lockfile, los archivos de paquetes instalados y las dependencias transitivas del framework coinciden. |

Establece `omnitron.release.frameworkInput` en el manifiesto raíz del paquete en `"registry"` o `"vendored"` para exigir esa entrada en las compilaciones de lanzamiento. Para un lanzamiento vendored, proporciona la revisión completa del framework con `--omni-commit` y el repositorio de código fuente para su reproducción. El compilador verifica los archivos comprimidos antes de instalar el proyecto. Usa `omnitron sdk recover` si se interrumpió un cambio de distribución.

## Recompilación de un artefacto {#rebuilding-an-artifact}

Una compilación dirigida resuelve los mismos nombres de stack que el demonio. Lee `omnitron.stacks.json` desde el directorio registrado en la copia limpia y luego aplica las declaraciones del archivo de ecosistema con prioridad en caso de colisión de nombres. La selección de artefactos, los programas de migración de base de datos y los archivos estáticos de la pasarela utilizan ese mapa resuelto. Un archivo de stacks inválido detiene la compilación.

Registra el directorio que contiene la configuración del ecosistema. El compilador clona todo el repositorio en el commit seleccionado y lee esta configuración desde su ruta registrada. A partir de ahí, busca el `pnpm-lock.yaml` confirmado más cercano subiendo hasta la raíz del repositorio. El directorio de ese lockfile gestiona la instalación de dependencias, las compilaciones del espacio de trabajo y las puertas de validación. Una configuración anidada puede compartir el lockfile del monorepo. El manifiesto registra su ruta relativa en `project.directory`.

Declara `@omnitron-dev/titan` como una dependencia de ejecución de cada aplicación de arranque. Durante el empaquetado, el compilador resuelve su punto de entrada público dentro del grafo de la aplicación instalada. Una dependencia de Titan proporcionada únicamente por un espacio de trabajo padre falla esta comprobación antes de escribir un archivo comprimido.

Compila a partir de commits limpios del proyecto y del framework con los lockfiles confirmados en el repositorio y su gestor de paquetes fijado. La marca de tiempo de compilación en un paquete limpio del framework es la hora del commit; el registro del lanzamiento guarda cuándo se ejecutó realmente la compilación. Una exportación de código fuente sin metadatos de Git puede proporcionar `SOURCE_DATE_EPOCH` en segundos Unix enteros para la marca de compilación. CI compara el SHA-256 de dos archivos comprimidos compilados y empaquetados de forma independiente y verifica que cambiar el contenido de un archivo o el permiso de ejecución cambia el hash.

Hashes de archivo iguales identifican los bytes entregados. Por sí solos no identifican un proceso en ejecución ni demuestran que las dependencias nativas compiladas para macOS vayan a ejecutarse en Linux. Usa el recibo de lanzamiento y el entorno de ejecución del destino al comprobar un stack.

### Elegir el almacenamiento de compilación {#choose-build-storage}

El compilador nativo, el catálogo de lanzamientos, la inspección de artefactos y la poda utilizan la misma variable `OMNITRON_RELEASES_DIR`. Sin ella, los lanzamientos se almacenan en `$OMNITRON_HOME/releases` (por defecto: `~/.omnitron/releases`). Establece esta variable en el entorno tanto del controlador como de la CLI para ubicar las copias de código fuente, las dependencias de compilación instaladas, los registros y los artefactos en un disco dedicado.

Crea primero los directorios en un disco de compilación montado. Por ejemplo:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

El directorio de lanzamientos debe ser absoluto y existir previamente. Un disco no disponible hace fallar la operación; Omnitron no crea una ruta de montaje de reemplazo ni recurre al disco del sistema. Las salidas temporales de compilación utilizan un directorio privado único bajo la raíz temporal del sistema operativo (`TMPDIR` en macOS/Linux, `TEMP`/`TMP` en Windows). Cada proceso hijo recibe ese directorio privado; la finalización normal, el fallo y la cancelación lo eliminan. La terminación abrupta del proceso de compilación puede dejar datos temporales residuales. Mantén corta la ruta raíz temporal cuando las pruebas creen sockets Unix. `--keep-source` conserva las copias de código fuente, pero no los archivos temporales.

La selección de almacenamiento pertenece al host. Las anulaciones de entorno por compilación no pueden cambiar estas rutas. Cambiar el directorio no migra un catálogo existente: conserva sus artefactos y registros, y coordina cualquier reubicación con las compilaciones y despliegues activos. Un controlador en ejecución debe recibir la misma configuración a través de su activación normal revisada.

### Calificar una copia de trabajo independiente {#qualify-a-separate-working-copy}

Instala las dependencias en cada copia de trabajo usando el objetivo de Node y la versión de pnpm fijada por el proyecto. Mantén `verifyDepsBeforeRun: error`. Un enlace simbólico al directorio `node_modules` completo de otra copia de trabajo también reutiliza el estado y los enlaces de ese espacio de trabajo; que los archivos de bloqueo coincidan no lo convierte por sí solo en la instalación de esta copia de trabajo. En su lugar, comparte el [almacén direccionable por contenido](https://pnpm.io/symlinked-node-modules-structure) del gestor de paquetes. En una copia de trabajo limpia, ejecuta normalmente las comprobaciones declaradas del proyecto:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Usa `--offline` para la instalación cuando el almacén ya contenga todos los paquetes necesarios. Un paquete faltante constituye un requisito previo fallido. Mantén intactos el archivo de bloqueo, las comprobaciones de integridad de los archivos y los scripts de compilación permitidos. Ejecutar directamente un binario de prueba subyacente puede ayudar a diagnosticar un fallo, pero no demuestra que el punto de entrada normal del gestor de paquetes haya pasado. Las dependencias nativas deben coincidir con el entorno Node, el sistema operativo y la arquitectura seleccionados.

Las comprobaciones en copias de trabajo cubren los archivos presentes durante esa ejecución. Para un lanzamiento, confirma en Git el código fuente previsto y usa el compilador existente. Este crea clones limpios, instala desde el archivo de bloqueo congelado y registra las compuertas y los artefactos declarados. Para los archivos de framework integrados (vendored), proporciona su revisión de código fuente completa y un repositorio local que la contenga; el compilador reproduce y verifica sus bytes. La reproducción ejecuta el `pnpm run build` declarado del framework, incluidos los pasos auxiliares de generación o declaración, con las lecturas de la caché de Turbo deshabilitadas. No lo sustituye por una lista parcial de tareas. El resultado debe coincidir con el SHA-512 de cada archivo confirmado antes de instalar la aplicación o ejecutar las compuertas. Un repositorio Git local es una fuente admitida y no requiere hacer push.

Las compilaciones actuales de paquetes del SDK resuelven el compilador desde el archivo de bloqueo del espacio de trabajo. Para un SDK histórico, mantén las herramientas de compilación requeridas por esa revisión en el `PATH` del compilador aislado. Si sus scripts de compilación invocan `npx`, incluye la CLI de npm incluida con la distribución de Node.js fijada. Ejecuta la compilación declarada del paquete en la misma imagen, con el mismo `PATH` y la misma política de red, antes de calificar el lanzamiento completo. El recibo de la compilación completa identifica los artefactos resultantes.

Un directorio de controlador aislado mantiene los registros y la salida de la calificación fuera del registro de un controlador en ejecución. Crea un directorio limpio para el intento, deja su daemon detenido y usa el mismo directorio para ambos comandos:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Registra el directorio que contiene `omnitron.config.ts`, el cual puede estar anidado en un monorepo. Declara las compuertas mediante `omnitron.release.gates` en el `package.json` del espacio de trabajo o en su `scripts/gates.mjs` existente (que debe ser un blob de Git regular en el commit fijado), nunca en ambos. El campo opcional `omnitron.release.gateTimeoutMinutes` asigna los nombres declarados en `omnitron.release.gates` a plazos en minutos enteros (`1..1440`, por defecto `120` minutos, registrados en cada `GateOutcome.timeoutMs`). El compilador verifica los nombres de compuerta de `package.json`, los tiempos límite, las entradas de Git `omnitronEsbuildRecovery` y los cuerpos de los scripts —así como la presencia y el tipo de `scripts/gates.mjs`— frente al commit de Git fijado después de la instalación y antes de **cada** script de compuerta, de modo que los hooks de ciclo de vida no puedan alterar la política de compuertas tras la extracción. Si no hay ninguno de los dos, el manifiesto registra `not-run`; un artefacto no es prueba de que las pruebas hayan pasado. `OMNITRON_HOME` aísla el estado del controlador, no las bases de datos de prueba, los puertos de la aplicación ni los servicios externos. Configúralos por separado para las comprobaciones del proyecto.

### Mantener la semántica de resolución del gestor de paquetes {#keep-package-manager-resolution-semantics}

Un lanzamiento verificado conserva el grafo de dependencias de producción instalado desde su archivo de bloqueo congelado. La reutilización de compilaciones calcula el hash de las reglas de anulación (override) efectivas de pnpm, su orden y el contenido de los archivos locales de anulación. Por lo tanto, los archivos con versión calificada, los alias, los selectores específicos de padre y las eliminaciones de dependencias participan en la misma identidad de compilación sin convertirse a las reglas de otro gestor de paquetes. Cambiar los bytes de un archivo en la misma ruta invalida la reutilización; una copia de trabajo idéntica en otra ruta temporal no lo hace. Los archivos locales de anulación deben permanecer dentro del espacio de trabajo seleccionado y conservar sus bytes verificados.

Un paquete fuente instalable con npm es una salida diferente. Sus formas de anulación admitidas son más limitadas. En particular, `parent>child` de pnpm apunta a un hijo inmediato, mientras que una anulación anidada de npm también afecta a descendientes más profundos. Omnitron rechaza una conversión no admitida en lugar de ampliar su efecto. Los archivos locales con versión calificada también requieren la ruta de lanzamiento verificado:

```bash
omnitron release build <project>
```

Esto empaqueta el grafo instalado y verificado para el objetivo seleccionado. No relaja las comprobaciones de código fuente, archivo de bloqueo, archivos ni admisión en tiempo de ejecución. Consulta la [semántica nativa de anulaciones de pnpm](https://pnpm.io/settings/dependency-resolution#overrides) y la [semántica de anulaciones de paquetes de npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Mantener la identidad del repositorio separada de las credenciales {#keep-repository-identity-separate-from-credentials}

Las direcciones de repositorio pasan a formar parte de la procedencia pública de compilación en la CLI, Console y los manifiestos exportados. Usa un asistente de credenciales de Git o un agente SSH para la autenticación. Las compilaciones de lanzamiento rechazan las URL remotas que contengan información de usuario HTTP, contraseñas, parámetros de consulta o fragmentos antes de clonar o registrar esas direcciones. Los nombres de usuario SSH habituales y las rutas de repositorio locales siguen siendo compatibles.

Un manifiesto existente inseguro o con formato incorrecto se informa como **manifiesto no válido**, con un motivo de rechazo seguro; no se presenta como una compilación sin terminar. El catálogo retiene sus metadatos sin procesar, incluidos los manifiestos de productor incrustados. La admisión comprueba las mismas identidades sin cambiar sus bytes fijados. Restaura un manifiesto original verificado o crea un nuevo lanzamiento con un remoto sin credenciales; editar un manifiesto seleccionado invalida su resumen (digest).

### Operaciones independientes por proyecto {#independent-project-operations}

Un equipo de proyecto puede enviar una compilación del controlador desde la CLI o desde **Lanzamientos → Compilar** en Console. Ambas opciones se envían al mismo servicio Netron. El ID de trabajo devuelto identifica el trabajo entre clientes. Cerrar el cliente deja el trabajo bajo supervisión del controlador.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Ejecuta `omnitron --json release preflight` para inspeccionar las herramientas instaladas, las ranuras de compilación y la compatibilidad con publicación. El diálogo de compilación de Console lee las mismas capacidades y respeta a los controladores más antiguos con un único compilador exclusivo. Diferentes proyectos pueden compilarse simultáneamente. Un envío duplicado se rechaza indicando el ID del trabajo existente. Usa ese ID para seguir o cancelar el trabajo. El controlador inicia hasta dos compilaciones por defecto, o una en un compilador con una sola CPU. Configura `releaseBuildConcurrency` en la configuración de la instancia para ajustarlo a la capacidad de CPU, memoria, disco y servicios de prueba. Los proyectos adicionales esperan en orden de envío. Cancelar un trabajo en cola lo elimina antes de la instalación o ejecución. Cada trabajo en ejecución tiene su propio directorio de código fuente, registros, grupos de procesos y señal de cancelación.

Los trabajos en cola y en ejecución aparecen en la vista **Lanzamientos** del proyecto. El espacio de trabajo global muestra los trabajos activos de todos los proyectos. Los operadores pueden cancelar un trabajo. Los observadores pueden inspeccionar su progreso. Las anulaciones de entorno requieren acceso de administrador. El historial de trabajos conserva los nombres de las variables de entorno y omite sus valores. Tras reiniciar el controlador, un manifiesto final recupera el resultado. Un trabajo incompleto se identifica como interrumpido y queda disponible para su inspección. Usa un nuevo envío para reintentarlo.

#### Desplegar un lanzamiento calificado {#deploy-a-qualified-release}

Compila en una máquina que coincida con el entorno de ejecución de destino, incluidos el ejecutable de Node, la ABI y libc. El punto de entrada en primer plano `release build` admite compiladores de CI aislados sin un controlador en funcionamiento. Un almacén de lanzamientos compartido compatible con S3 y configurado transporta los lanzamientos calificados entre un compilador y un controlador. El índice se publica después de que hayan llegado todos los bytes. Los escritores actuales direccionan cada carga útil por SHA-256 y confirman un índice de formato 2 mediante un PUT condicional de S3. Los publicadores concurrentes con compilaciones diferentes bajo el mismo ID no pueden sobrescribir la carga útil ganadora. Las mediciones concurrentes de la misma compilación se fusionan con el índice actual. Los lectores verifican cada carga útil y el manifiesto antes de instalar el lanzamiento.

Actualiza los controladores que publican o extraen desde un almacén compartido antes de habilitar las escrituras en formato 2. Los lectores actuales también aceptan el formato 1. Un índice heredado sin cambios permanece en formato 1. Actualizar su contenido o emitir una reparación publica una instantánea verificada en formato 2. Las aplicaciones ya instaladas usan su selección local. El punto de conexión S3 debe admitir operaciones PUT condicionales y ETags fuertes.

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

**Lanzamientos → Compilar un lanzamiento** ofrece **Publicar compilación verificada en el almacenamiento compartido** cuando el controlador anuncia un destino configurado. Ambos clientes envían el mismo trabajo. La publicación comienza después de que pasen todas las compuertas y se compilen los artefactos solicitados. El recibo final incluye el SHA-256 del índice. Si un controlador pierde la respuesta, inspecciona el trabajo y usa `release push <id>` para conciliar la compilación completada. Un compilador aislado aún puede ejecutar una compilación en primer plano y publicar su directorio verificado con `release push` desde una máquina configurada.

**Lanzamientos → Desplegar** y el diálogo de lanzamiento del stack aceptan una selección del catálogo o un ID de lanzamiento exacto. La comprobación inicial es de solo lectura. **Obtener y verificar** transfiere un lanzamiento faltante al catálogo del controlador y repite la admisión de destino. La preparación también prepara los archivos instalados para un stack local. Los operadores en distintos stacks que solicitan el mismo lanzamiento faltante comparten la descarga. Un directorio local incompleto permanece intacto para su investigación. Un `stack start --release` explícito puede obtenerlo directamente desde el almacén configurado. La reanudación automática usa la selección instalada.

Durante un inicio, la CLI interactiva y Console muestran las observaciones cambiantes de nodos y aplicaciones para el proyecto, el stack y el lanzamiento seleccionados. El diálogo puede abrir el stack mientras la ejecución continúa. Una transferencia completada o una fuente de progreso no disponible no da por finalizado el inicio. Después del despliegue, inspecciona los recibos de inicio y la disponibilidad de las aplicaciones. La reversión (rollback) utiliza el lanzamiento verificado anterior mediante las mismas operaciones de admisión e inicio. Comprueba la compatibilidad de la base de datos y conserva un punto de recuperación específico del stack cuando una migración cambie los datos persistidos.

Las ranuras de compilación y las concesiones de despliegue protegen recursos diferentes. En nodos disjuntos, los proyectos se despliegan de forma independiente. Los despliegues inmutables esperan hasta cinco minutos por un escritor identificado en un nodo compartido. Establece `settings.deploymentLeaseWaitSeconds` entre 0 y 1800 en la declaración del stack. Cero informa la contención de inmediato. `stack progress` y la vista de despliegue de Console muestran el nodo ocupado y el stack que lo retiene. Los demás nodos adquiridos se liberan durante la espera. Una nueva comprobación de admisión precede a la primera mutación tras la contención. Un comando remoto sin resolver requiere inspección. Todos los nodos de destino deben ser accesibles para adquirir sus concesiones en un despliegue inmutable.

El diseño del plano de control describe los límites de propiedad y los escenarios de fallo para los hosts compartidos. [Auditoría y diseño de despliegue multiproyecto](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Inspeccionar la procedencia de las migraciones {#inspect-migration-provenance}

Un artefacto de aplicación registra su paquete Git propietario en
`artifacts[].packageSource`. El mapa `migrations` identifica los archivos de
migración rastreados; `migrationPrograms` identifica los módulos de entrada
declarados explícitamente, incluidos los registros cuyos nombres de archivo no
contienen `migrations`.

Cada entrada declarada registra la ruta de origen, el blob de Git y el SHA-256,
además de la ruta compilada y el SHA-256 de la clausura empaquetada real. El
compilador utiliza la misma propiedad de base de datos y las mismas anulaciones
de stack que el despliegue. Con `--for <stack>`, registra las declaraciones de
ese stack. Sin un stack seleccionado, combina los stacks configurados y rechaza
los enlaces en conflicto. Verifica los archivos físicos y los bytes fuente
confirmados sin evaluar el código de la aplicación ni el de las migraciones.

La procedencia del programa no demuestra qué migraciones se ejecutaron en una
base de datos ni inventaría cada archivo fuente importado. Un registro puede
cambiar al añadir una migración; su huella digital es independiente del mapa
inmutable de archivos de migración. El ejecutor compartido de Kysera sigue siendo
responsable de comparar los cuerpos de las migraciones aplicadas con el
historial de la base de datos. Las aplicaciones importadas conservan los
registros del productor. La ausencia de registros en un artefacto anterior
significa **desconocido**, y un mapa de archivos de migración vacío no demuestra
la ausencia de programas de migración.

### Inspeccionar un archivo sin ejecutarlo {#inspect-an-archive-without-running-it}

Utilice el punto de entrada público `@omnitron-dev/omnitron/release-archive`
cuando las herramientas necesiten inspeccionar módulos compilados, binarios
nativos o recursos estáticos sin conexión:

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
consumidor, su productor y objetivo originales, la clausura verificada y el
tamaño y SHA-256 de cada archivo solicitado. El almacén predeterminado puede
anularse con `releasesRoot`.

La inspección reutiliza la carga de versiones, la extracción acotada y la
verificación completa de la clausura. Acepta un objetivo distinto al de la
máquina de inspección y nunca importa código de aplicación, inicia un propietario
ni registra una instalación. Los archivos solicitados deben ser miembros
regulares físicos. El cálculo de hash se realiza por flujo continuo;
`includeContents` permite incluir como máximo 4 MiB por archivo y 16 MiB por
solicitud. Puede haber hasta 64 archivos solicitados, además de la entrada de
lanzamiento. Las copias temporales privadas se eliminan tanto en caso de éxito
como de fallo. Los límites de recursos existentes del verificador de árbol
completo siguen aplicándose.

Esto demuestra la integridad frente al manifiesto de confianza, no el permiso de
despliegue, las puertas de versión superadas, el comportamiento de la aplicación
ni la seguridad de las migraciones. Un archivo heredado sin un lanzamiento
compilado, clausura u objetivo registrados es rechazado. El cargador compartido
verifica todos los archivos de la versión seleccionada, por lo que un artefacto
hermano ausente o corrupto también impide la inspección.

### Hacer coincidir el objetivo de ejecución {#match-the-execution-target}

Un archivo de aplicación verificado contiene su código compilado, dependencias
de producción, paquetes opcionales instalados y dependencias pares resueltas.
Compílelo con el sistema operativo, la arquitectura, el binario de Node y la
libc de destino. `omnitron release show <release>` y **Versiones → Compilado con**
muestran el objetivo. Los manifiestos más antiguos muestran *Target not
recorded*. La salida JSON también incluye el resumen criptográfico del ejecutable
de Node.

La aplicación es propietaria de su SDK completo y de su adaptador de arranque.
La instalación local y la remota conservan el mismo grafo de dependencias
archivado: los bytes de los paquetes, las dependencias pares, las dependencias
opcionales y las identidades de los módulos siguen siendo los admitidos por la
compilación. Un propietario actualizado de forma independiente proporciona la
supervisión de procesos y el ejecutable exacto de Node; no reemplaza los
paquetes de Titan u Omnitron de la aplicación. El commit del SDK de la aplicación
y el commit del propietario son identidades separadas y pueden diferir.

Ambas rutas utilizan la misma extracción acotada de archivos y verificación de
clausura. Antes de la ejecución, verifican el resumen criptográfico y el tamaño
del archivo, la entrada de lanzamiento compilada, el grafo de paquetes privado,
la carga útil completa, el objetivo y las opciones de Node permitidas. La entrega
verificada se ejecuta sin conexión, sin instalar dependencias ni volver a
enlazar el grafo. Una discrepancia rechaza la operación indicando su causa;
vuelva a compilar para el objetivo requerido o repare la entrada declarada en
lugar de modificar un archivo instalado.

La admisión remota y la entrega verificada utilizan la misma sonda autenticada
del propietario nativo. Verifica el supervisor registrado, el proceso activo, el
entorno de ejecución sellado y el protocolo privado de ejecución residente 1 de
Netron. La sonda mide el objetivo con el ejecutable de Node real del propietario,
de forma independiente del controlador y del shell de inicio de sesión SSH. La
admisión compara la plataforma, la arquitectura, la versión de Node, la ABI
nativa, el SHA-256 del ejecutable y la libc frente al productor de cada
artefacto. Un commit de framework coincidente no puede sustituir esta evidencia;
los distintos commits de framework son válidos.

El backend receptor proporciona el extractor desde su entorno de ejecución
atestiguado; el propietario proporciona el enlace de ejecución. El ID del
propietario, el PID y la época del controlador se comprueban antes de la entrega,
el registro y el inicio.
Un protocolo desconocido, un demonio acoplado o una concesión modificada rechazan la operación.
Estas comprobaciones conservan los requisitos existentes de rol y aislamiento de destinatarios;
no constituyen una transacción entre nodos. Un propietario más antiguo puede ejecutar el SDK
compatible propio de su aplicación sin reclamar capacidades más recientes de recibo de lanzamiento.

La configuración opcional `NODE_OPTIONS=--max-old-space-size=<MiB>` debe
coincidir con el valor registrado en el archivo. No se pueden atestiguar rutas
de módulos adicionales, cargadores ni precargas. La verificación de arranque de la
versión inspecciona los árboles de Git en lotes acotados, la verificación de
aplicaciones congeladas calcula `treeSha256` en una sola pasada (y los
lanzamientos clásicos omiten la verificación redundante previa a la
introspección) y, tras el inicio, el propietario verifica el punto de entrada de
la aplicación, el entorno de ejecución y el árbol de archivos instalado. El
recibo de lanzamiento permite que la CLI y Console distingan el historial de
entregas de la versión que un proceso está ejecutando realmente.

### Interpretar un inicio remoto tras una respuesta perdida {#remote-start-evidence}

Una conexión interrumpida deja dos preguntas independientes. ¿Inició el nodo receptor la aplicación? ¿Puede confirmar el controlador qué versión se está ejecutando? Compruebe el recibo de lanzamiento del receptor, el recuento de aplicaciones en línea y el estado de salud de la aplicación antes de repetir un inicio.

El controlador puede leer el diagnóstico acotado del receptor después de que se pierda una respuesta SSH. Distingue entre un resultado pendiente, un tiempo de espera agotado, una conexión perdida con el demonio y una configuración modificada. Un inicio parcial puede incluir el número de aplicaciones en línea. La salida sin procesar de la CLI permanece en el nodo receptor.

El aprovisionamiento puede esperar hasta dos minutos cuando las únicas comprobaciones sin finalizar son las primeras sondas de salud de Docker. Comprueba las mismas identidades de contenedor y el resultado completo del aprovisionamiento antes de la instalación de la aplicación.

### Fijar un stack local {#pin-a-local-stack}

Un stack local puede mantener el código de su aplicación separado de la copia
de trabajo del desarrollador. Su versión seleccionada identifica el archivo y el
manifiesto utilizados para futuros inicios. La configuración del proyecto
registrado sigue proporcionando sus directorios de trabajo, entorno, ubicaciones
de datos e infraestructura. Un stack que nunca haya seleccionado una versión
sigue iniciándose desde su árbol de trabajo.

La admisión compara las entradas fuente de la configuración con el commit de la
versión. Las importaciones relativas pueden alcanzar configuraciones hermanas o
archivos compartidos en cualquier lugar del mismo repositorio; esos archivos y
los directorios de configuración incluidos participan en la comprobación. Tanto
un enlace simbólico utilizado como su destino resuelto participan: cambiar solo
el enlace no puede seleccionar silenciosamente otra configuración con bytes
actuales idénticos. Todo enlace utilizado debe estar rastreado, incluidos los
enlaces en rutas de directorio; su destino resuelto debe permanecer dentro del
mismo repositorio y no puede ser una entrada fuente ignorada. Las mismas reglas
cubren los enlaces utilizados por los archivos de configuración incluidos. Los
enlaces no rastreados o que escapan del repositorio, los destinos ignorados, el
código importado fuera del repositorio y el código fuente dentro de un submódulo
de Git sin su propio enlace verificado rechazan la admisión.

Un error en el inventario de entradas detiene la preparación; no reduce de
forma silenciosa el conjunto de archivos comprobados. Los archivos de ejecución
ignorados habituales, como los secretos locales de la máquina leídos
explícitamente por la configuración, siguen siendo entradas de tiempo de
ejecución cuyos bytes no se verifican frente al commit de la versión. Esta
excepción no hace admisible el código importado ignorado ni el destino ignorado
de un enlace simbólico utilizado. Un recibo de origen no atestigua cada archivo
o servicio externo que el código de configuración de confianza pueda leer.

1. Compile la versión del proyecto para el objetivo de ejecución local. Cada
   aplicación necesita una entrada empaquetada y un grafo completo de
   dependencias de producción. Las aplicaciones de arranque deben resolver su
   propio adaptador compatible de Titan y Omnitron. De forma predeterminada, el
   arranque empaquetado es `dist/bootstrap.js`. Establezca `releaseEntry` de la
   aplicación para seleccionar un archivo JavaScript compilado diferente dentro
   de su paquete.
2. Ejecute `omnitron --json stack prepare-release <project> <stack> <release>`.
   La preparación verifica los archivos y los prepara en un directorio privado.
   Puede ejecutarse mientras el stack atiende tráfico. Una preparación exitosa
   puede informar `prepared: true`, `ok: false`, `state: "requires-stop"`. Los
   archivos están listos, pero las aplicaciones activas siguen usando el código
   anterior.
   Para un stack local de propiedad independiente, `declarations: "refresh-required"`
   significa que el controlador necesita declaraciones de este candidato
   específico antes de poder revisar la preservación. Un administrador ejecuta
   `omnitron topology refresh <project> <stack> --release <release>` mientras el
   despliegue actual está sirviendo. Inspeccione cualquier fallo de captura por
   aplicación. Compruebe la admisión de nuevo y ejecute `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run` para revisar los recursos reales antes
   de programar la detención. Una ubicación que requiera una detención seguirá
   informando ese estado.
3. Registre la selección actual de `omnitron --json stack status <project> <stack>`
   y acuerde una ventana de mantenimiento de la aplicación. Para mantener en
   ejecución las bases de datos y otros contenedores del stack, revise
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` y
   luego ejecute el mismo modo con `--review <digest>`. Esto detiene las
   aplicaciones, deshabilita la reanudación automática y conserva la propiedad
   de la infraestructura y la versión seleccionada. Confirme cada recibo de
   detención antes de continuar. Omita `--keep-infrastructure` solo cuando el
   plan revisado incluya la eliminación de contenedores. Mantenga disponible la
   versión anterior o el árbol de trabajo para la recuperación.
4. Ejecute `omnitron stack start <project> <stack> --release <release>`.
   Verifique la disponibilidad de la aplicación y las comprobaciones de salud
   específicas del origen. Un inicio posterior simple, incluida la recuperación
   del controlador, selecciona el mismo manifiesto. Las recargas de proyecto
   conservan la entrada física de la versión.

El controlador almacena el ID seleccionado y el SHA-256 del manifiesto en
SQLite. El propietario mantiene las aplicaciones aisladas mientras cambian sus
definiciones. Si el propietario pierde un acuse de recibo durante el cambio,
inspeccione el stack antes de emitir un inicio explícito para finalizar la
operación. Los contenidos de la versión modificados o ausentes bloquean el
lanzamiento.

Antes de probar la recuperación ante fallos del controlador, compruebe que
`execution.recovery.status` sea `ready` para la nueva generación. Detener o
iniciar una aplicación invalida el certificado anterior. Un fallo antes del
siguiente certificado deja al propietario residente sirviendo sus aplicaciones y
al supervisor esperando la reconciliación. Consulte [Recuperación tras un fallo
del backend](./backend-handoff.md#recovery-after-a-backend-crash).

Para revertir, confirme que las aplicaciones afectadas se hayan detenido y
ejecute el mismo comando de inicio con el ID de la versión anterior. Si el
origen original era el árbol de trabajo, utilice
`omnitron stack start <project> <stack> --working-tree`. La elección afecta a los
reinicios posteriores. Las migraciones de bases de datos, las escrituras externas
y los eventos que llegaron durante el tiempo de inactividad necesitan su propio
plan de compatibilidad y recuperación. Una reversión de código no restaura esos
datos.

Una fijación local requiere un propietario de ejecución independiente conectado
en macOS o Linux y el resumen criptográfico del ejecutable de Node registrado en
el momento de la compilación. Una asignación propiedad de otro controlador toma
su versión de ese controlador. Una puerta de enlace local que sirve un
directorio estático mutable del árbol de trabajo no puede usar esta selección
de versión. Una aplicación que dependa de un script o un enlace simbólico fuera
del archivo debe empaquetar esa dependencia antes de poder fijarse.

### Cambiar las aplicaciones de un stack local {#changing-a-local-stacks-applications}

Usa la misma preparación de release, detención revisada e inicio explícito cuando un stack local agrega o elimina aplicaciones. Un stack de desarrollo no fijado utiliza el mismo contrato de propietario con su configuración registrada. El propietario debe anunciar `stoppedStackReconciliation@1`. `stack prepare-release` en la CLI y la admisión de releases de Console muestran qué registros conservados se retirarán. Un propietario más antiguo informa la actualización de propietario requerida antes de que cambie el release seleccionado.

1. Conserva la configuración anterior, el release y el plan de recuperación de datos. Prepara la nueva configuración y el nuevo release, incluidos los archivos completos del productor para cualquier aplicación importada. El hash del script de un worker compartido por sí solo no fija el SDK que importa.
2. Revisa y completa la detención de **todo el stack anterior**. Su inventario conservado incluye aplicaciones que ya se eliminaron de la configuración de destino. Usa `--keep-infrastructure` cuando sus bases de datos y otros contenedores deban permanecer activos.
3. Inicia explícitamente el nuevo release. El propietario verifica las generaciones detenidas exactas, descarta los observadores de código fuente obsoletos, actualiza las definiciones conservadas y retira los registros fuera del grafo de destino. Luego admite el inicio normal ordenado por dependencias. Los registros, artefactos e infraestructura se conservan.
4. Verifica el release observado y el estado de salud de cada aplicación. Después de una interrupción del controlador, inspecciona el estado real del propietario y reintenta explícitamente el inicio seleccionado. La recuperación en frío lee la misma selección de SQLite. El arranque y la reanudación automática nunca eliminan por sí solos las aplicaciones conservadas.

Para revertir, detén el stack actual, restaura la configuración anterior y selecciona explícitamente su release previo. Los registros retirados anteriormente se recrean a partir de esos artefactos sellados originales. Un plan obsoleto, una salida de proceso no confirmada, una operación inconclusa o una escritura duradera fallida bloquean la transición; no se trata como una eliminación exitosa.

Para expansiones reversibles de una sola aplicación en un receptor que anuncie `stoppedStackReconciliation`, `omnitron stack check-release` y `omnitron stack start` aceptan `--infrastructure preserve --add-application <name>` (para una aplicación independiente sin dependencias de inicio ni migraciones) y `--return-expansion <digest>` (con `--deployment-review`) para volver de forma limpia.

Un stack de desarrollo independiente puede entonces proporcionar HMR mientras un stack de servicios compartidos mantiene su grafo de productor sellado. Dividir un stack mixto existente sigue requiriendo una detención revisada de todas las aplicaciones pertenecientes a ese stack anterior. Esto no proporciona una detención pública persistente ni selección de origen por aplicación, y no hace seguro el cambio de todo un stack sin revisar los servicios compartidos a los que afecta.

### Modo de desarrollo y un release seleccionado {#development-mode-and-a-selected-release}

Un stack local puede ejecutar su árbol de trabajo registrado o un release seleccionado. Un host local, una copia de trabajo del proyecto usada como `cwd` y `watch: true` no implican que el código en ejecución provenga de esa copia de trabajo. Inspecciona la identidad del release observado y el punto de entrada de cada aplicación. Un servidor web estático empaquetado no ejecuta Vite ni proporciona HMR; editar la copia de trabajo no puede actualizar ese servidor.

La selección persistente actual se aplica a **todo el stack**. `stack start --working-tree` cambia los lanzamientos posteriores de todas sus aplicaciones y requiere una detención revisada de ese stack. `project reread` conserva un release seleccionado. Actualmente no existe un cambio duradero por aplicación entre el código del árbol de trabajo y el de un release. No reemplaces una carga útil instalada ni redefinas de forma privada una entrada del propietario para simularlo: eso omite la selección y puede perderse durante la recuperación.

Una transición fiable por aplicación requiere la misma selección de origen persistida en el inicio, la relectura y los diagnósticos, junto con una transición del propietario acotada a las aplicaciones seleccionadas. Debe preservar otras identidades de proceso, sobrevivir a una interrupción del controlador y conservar el origen anterior para revertir cambios. Hasta que ese contrato esté implementado y cualificado, un stack que contenga servicios científicos compartidos o de producción no debe cambiarse al modo de desarrollo como solución temporal para el frontend.

### Usar una aplicación de otro proyecto {#use-an-application-from-another-project}

Un consumidor puede fijar una aplicación de un release de productor compilado de forma independiente. El release del productor ya debe existir en el almacén de releases del controlador. Obtén su ID y su `manifestSha256` exacto con `omnitron --json release show <release-id>`; Console muestra el mismo resumen criptográfico en **Releases → Built with → Manifest SHA-256**. Registra ambos valores en la configuración del consumidor:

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

Compila el consumidor mediante el comando habitual `omnitron release build`. Este verifica las compuertas del productor, el tamaño y el resumen del archivo, la entrada congelada, el origen del paquete y el destino de ejecución. Un archivo antiguo sin esos registros no se puede importar. Un alias de consumidor cambia el nombre de la aplicación en su stack; no recompila el archivo ni reemplaza el SDK del productor. El consumidor transporta los bytes exactos del manifiesto del productor y su archivo, por lo que sigue siendo autocontenido si el release independiente del productor se elimina posteriormente del almacén. Las importaciones anidadas conservan cada referencia del productor y sus resultados independientes de compuerta.

En **Releases → Artifacts**, expande el origen de una aplicación para ver su repositorio y commit del productor, el commit del SDK, el destino y la cadena de manifiestos. La salida de texto y JSON de la CLI muestran el mismo origen por aplicación. Los campos de origen de nivel superior del consumidor siguen describiendo su propia compilación. Estas son entradas de compilación registradas; las observaciones de lanzamiento actuales permanecen en **Deployment state**.

Actualmente, las aplicaciones importadas utilizan una instalación de release **local** verificada. Prepara y selecciona el release del consumidor como se describió anteriormente. El ejecutable de Node, la ABI y la plataforma del productor deben coincidir con el propietario de ejecución local, y su propio adaptador y dependencias deben permanecer dentro del archivo. Su directorio de trabajo predeterminado es el paquete instalado. Un `cwd` explícito puede señalar datos mutables externos, pero no debe reintroducir código de ejecución ni dependencias de una copia de trabajo de desarrollo. Una entrada `releaseFrom` tampoco puede sobrescribir `bootstrap`, `script`, `releaseEntry`, `releaseRoot` ni habilitar un observador.

La preparación verifica el código sin ejecutar el arranque del productor. Los detalles de prerrequisitos y topología permanecen desconocidos hasta que su declaración está disponible mediante el ciclo de vida normal de la aplicación; una importación sin resolver se informa explícitamente. Al reemplazar un release seleccionado, las comprobaciones de migración comparan el paquete real del productor y sus archivos de migración existentes. La falta de procedencia previa o cambios en migraciones ya aplicadas bloquean la actualización.

El despliegue remoto de una aplicación importada se rechaza antes de realizar cambios de aprovisionamiento o registro. Requiere declaraciones de despliegue capturadas por el productor y un propietario remoto compatible; una importación local no otorga esas capacidades. Los propietarios locales más antiguos pueden ejecutar el paquete verificado sin informar ningún recibo de lanzamiento. El release seleccionado y los archivos inspeccionados siguen siendo evidencia útil, pero ninguno se presenta como una identidad confirmada del proceso actual.

### Montar un artefacto de release en un servicio Docker local {#mount-a-release-artifact-in-a-local-docker-service}

Usa `infrastructure.artifactVolumes` cuando un servicio como una puerta de enlace necesite archivos incluidos en un artefacto de aplicación. Por ejemplo, una puerta de enlace puede servir el directorio `dist/public` de una aplicación fijada llamada `web`:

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

Declara `web` en `apps`. Establece `enabled: false` cuando la puerta de enlace sirva sus archivos y el stack no deba iniciar ningún proceso web. El compilador de releases incluye el artefacto referenciado, comprueba la declaración de montaje y registra cualquier programa de migración declarado. Compilar el primer release del consumidor no requiere ningún stack en ejecución ni una instalación de consumidor existente.

Antes de iniciar el stack, prepara y selecciona el release del consumidor. Omnitron verifica la carga útil instalada y monta su directorio en modo de solo lectura en `target`. El diagnóstico del stack en la CLI y Console indica la aplicación, el servicio y el destino que aún esperan selección. La topología puede mostrar el servicio declarado antes de que su artefacto esté instalado.

### Leer el origen de la aplicación en ejecución {#read-the-executing-applications-origin}

Una aplicación empaquetada puede usar el punto de entrada público `@omnitron-dev/omnitron/runtime` para asociar su salida duradera con los bytes admitidos para su lanzamiento. El arranque normal de Omnitron proporciona `RUNTIME_CONTEXT` mediante la inyección de dependencias de Titan antes de que se inicialicen los proveedores ansiosos. Esto no añade una dependencia de Omnitron al propio Titan.

`InstalledRuntimeContext` tiene dos estados explícitos:

| Estado | Significado | Comportamiento de la aplicación |
| --- | --- | --- |
| `verified` | La entrada compilada, la carga útil instalada, la vinculación del SDK, el ejecutable de Node y las opciones permitidas coinciden con el recibo de instalación privado. | Registra la identidad del productor y del consumidor junto con la nueva salida. |
| `unavailable` | El desarrollo o una instalación heredada no tiene un contrato de origen compatible. | Informa procedencia desconocida o rechaza una operación que la requiera. |

Los metadatos malformados, una carga útil modificada o un entorno de ejecución que no coincida lanzan `RuntimeOriginVerificationError`. Estos fallos nunca se convierten en un contexto no disponible. Los procesos secundarios de arranque verificados deben cargar los módulos compilados desde la misma instalación comprobada. El desarrollo en el árbol de trabajo conserva su ruta de carga habitual.

El contexto verificado contiene `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` y `observedAt`. Los artefactos importados conservan el release, el manifiesto, el archivo, el commit del proyecto y el commit del SDK del productor original. El consumidor registra por separado el release seleccionado y el alias de la aplicación. La preparación local y la generación de recibos remotos usan el mismo mapeo de origen. Cuando un propietario compatible verifica una vinculación de consumidor, la CLI y Console agrupan sus aplicaciones bajo ese release seleccionado y conservan cada productor original en la evidencia expandida. Por lo tanto, diferentes productores dentro de un mismo release de consumidor no se confunden con despliegues en conflicto. La evidencia de consumidor faltante o malformada nunca se convierte en una selección confirmada; los recibos de lanzamiento heredados conservan su significado original.
Las importaciones remotas siguen sujetas a las restricciones de despliegue descritas anteriormente.

`ownerAttestation` es explícitamente `null`: la verificación de la carga útil al inicio no es un recibo de lanzamiento del propietario del proceso ni una verificación continua de la memoria en ejecución. Un propietario más antiguo puede ejecutar la aplicación mientras su identidad de lanzamiento permanece sin informar. El SDK de la aplicación no puede añadir capacidades de propietario no admitidas.

Para un script compilado independiente, llama a `verifyInstalledRuntime(new URL(import.meta.url))` antes de comenzar a trabajar. Esto verifica la entrada real del script; las variables de entorno, el Git HEAD de una copia de trabajo de código fuente y la versión de un paquete no son sustitutos. Los DTO de navegador pueden usar `ArtifactIdentity`, `assertArtifactIdentity` y `parseArtifactIdentity` de `@omnitron-dev/omnitron/runtime/identity` sin importar APIs del sistema de archivos o de procesos. El análisis valida los seis campos de identidad; no admite un artefacto ni demuestra que quien llama haya proporcionado metadatos veraces.

Para un recopilador de datos, confirma una sesión de ingesta con este contexto antes de abrir un flujo externo y conserva esa identidad de sesión durante el procesamiento posterior. No reetiquetes filas históricas ni mensajes de otro productor con el entorno de ejecución del agregador actual. Mantén explícita la evidencia histórica ausente.

### Empaquetar un release específico del proyecto {#package-a-project-specific-release}

Usa el punto de entrada sin interfaz `@omnitron-dev/omnitron/release-archive` cuando un proyecto añada su propio manifiesto firmado o artefactos nativos. Llena un directorio de preparación nuevo con los archivos aprobados y luego genera los hashes antes de añadir tu manifiesto.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` rechaza los enlaces simbólicos. El escritor de archivos también admite enlaces relativos internos para grafos de dependencias, ordena las entradas, conserva los bits de ejecución y elimina las marcas de tiempo del sistema de archivos. La creación exclusiva protege un release existente cuando dos compiladores terminan al mismo tiempo.

## Compilar e inspeccionar {#build-and-inspect}

Registre el proyecto y confirme su archivo `pnpm-lock.yaml` en Git. El commit seleccionado del proyecto determina cómo obtiene el controlador el framework.

- **Registro de paquetes.** Declare `@omnitron-dev/omnitron` en un importador del workspace. El controlador resuelve la configuración del registro del proyecto, comprueba los archivos originales frente a los resúmenes SHA-512 del lockfile, verifica su commit fuente común y comprueba los archivos del paquete instalado. No es necesario contar con un checkout hermano de Omnitron. Los archivos deben contener un `gitHead` completo; los paquetes más antiguos sin esa evidencia no pueden establecer su commit del framework. Las credenciales del registro pertenecen a la configuración del gestor de paquetes, no al manifiesto de la release.
- **Archivos del framework confirmados en Git.** Un workspace puede fijar tarballs locales del framework en Git. Proporcione el commit fuente exacto con `--omni-commit <sha>`. El compilador de releases compila de forma independiente ese commit desde la fuente seleccionada, compara el contenido de los paquetes con los archivos, comprueba sus resúmenes SHA-512 en el lockfile y verifica los archivos del paquete instalado. No es obligatorio ningún proveedor de alojamiento ni nombre de rama. Un manifiesto escrito por el proyecto consumidor no puede establecer por sí solo el origen del paquete.
- **Checkout enlazado.** Para el desarrollo del framework, apunte los enlaces del workspace a un único checkout de Omnitron. El controlador compila los paquetes enlazados desde su clon limpio. Mezclar paquetes del framework enlazados y de registro hace que la compilación falle.

### Leer el resultado de la compilación {#read-the-build-result}

Un manifiesto conservado significa que el empaquetado finalizó; no significa que la release haya superado sus comprobaciones. La CLI y Console interpretan los mismos resultados registrados de compuertas y artefactos. `release build` finaliza con **0** únicamente cuando todas las comprobaciones registradas se superaron y ningún artefacto falló, **1** cuando falla una comprobación o un artefacto, y **2** cuando faltan comprobaciones o están inconclusas (incluyendo `--skip-gates`, tiempos de espera agotados y comprobaciones terminadas abruptamente). Un fallo tiene prioridad sobre las comprobaciones inconclusas. Las señales y las excepciones anteriores de la compilación conservan sus códigos de salida habituales distintos de cero.

Console marca una compilación sin éxito como fallida, muestra el motivo específico de la compuerta o del artefacto y conserva el ID de la release, el manifiesto, los registros y los resultados individuales para su diagnóstico. Superar las comprobaciones de compilación no autoriza el despliegue: la admisión de destino, fuente, entorno de ejecución, rol y ciclo de vida sigue ejecutándose al seleccionar la release.

### Elegir una fuente del SDK {#choose-an-sdk-source}

La ubicación del repositorio y la confianza son aspectos independientes. Omnitron utiliza Git en lugar de la API de un proveedor de alojamiento para inspeccionar el historial de código fuente. GitHub, GitLab, servidores privados, réplicas y repositorios locales utilizan el mismo contrato. El repositorio del paquete oficial es un valor predeterminado proporcionado por sus metadatos, no un requisito de la plataforma.

Mantenga los valores predeterminados del proyecto junto a sus compuertas de release existentes en el archivo `package.json` del workspace:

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

`repository` selecciona la fuente real del SDK. `ref` es opcional: una referencia completa `refs/heads/...` exige que el commit exacto pertenezca a esa rama; una referencia completa `refs/tags/...` exige que coincida con esa etiqueta. Omitirla no implica `main`. La configuración se lee desde el commit seleccionado del proyecto. La selección sigue un único orden: una anulación de compilación, `omnitron.framework` confirmado en Git y, después, los metadatos de repositorio del paquete del framework fijado en el lockfile. Los paquetes heredados sin metadatos de repositorio utilizan el repositorio declarado del paquete compilador. El desarrollo enlazado utiliza su checkout enlazado salvo que se seleccione una fuente explícita. Una configuración explícita no válida falla en lugar de seleccionar otra fuente de forma silenciosa.

Una anulación deliberada por compilación reemplaza esa selección:

A través de Console o RPC, seleccionar otro repositorio del SDK o proporcionar cualquier anulación de entorno no vacía requiere una sesión de administrador vigente y una intención de auditoría duradera antes de que comience la compilación. Los scripts de origen y la configuración de entorno para Git, gestores de paquetes o intérpretes pueden ejecutar código como el usuario del sistema operativo del controlador. La auditoría registra los nombres de las variables de entorno, nunca sus valores. Un objeto de entorno vacío no constituye una anulación. Los operadores pueden seguir compilando proyectos registrados usando la configuración de fuente confirmada en Git y el entorno existente del controlador. La CLI local opera con el acceso existente del usuario del sistema operativo que la invoca; la validación del entorno sigue aplicándose.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Las integraciones y los formularios del navegador pueden validar la misma solicitud con la función pura `parseFrameworkSource` de `@omnitron-dev/omnitron/release-source`. Devuelve el contrato `FrameworkSource` y rechaza campos desconocidos, referencias ambiguas y credenciales; no descarga código ni otorga permiso para compilar.

El cuadro de diálogo de compilación de Console expone las mismas opciones en **SDK source**. Las compilaciones ordinarias no necesitan campos adicionales. La CLI y Console informan del repositorio seleccionado, la referencia y el commit exacto en el progreso de la compilación. Las anulaciones se registran junto con la solicitud de compilación y el manifiesto resultante conserva el repositorio resuelto, el commit exacto y cualquier referencia requerida. Console deshabilita las anulaciones si no hay acceso de administrador vigente o cuando un controlador más antiguo no informa compatibilidad; esos controladores conservan su comportamiento anterior de selección de fuente. Las credenciales deben permanecer en el agente SSH o el asistente de credenciales de Git; las URL que contienen contraseñas o tokens HTTP se rechazan antes de registrar la solicitud.

Las descargas desde el registro utilizan la propia configuración, autenticación y cliente HTTP de pnpm. El workspace limpio seleccionado proporciona `pnpm-workspace.yaml` y `.npmrc`; la configuración de usuario proporciona las credenciales, incluidos los comandos `tokenHelper` exclusivos del usuario. Los registros por ámbito, TLS y opciones de proxy siguen la misma precedencia que la instalación congelada. La verificación de descarga nunca ejecuta hooks de ciclo de vida de paquetes ni de `.pnpmfile`. Los bytes comprimidos originales deben coincidir con el SHA-512 confirmado antes de que su contenido pueda establecer la identidad del paquete.

Ejecute el controlador en un entorno ordinario sin redirecciones de repositorio u objetos de Git como `GIT_DIR` o `GIT_OBJECT_DIRECTORY`. La verificación de fuente rechaza estas anulaciones porque pueden cambiar qué repositorio se inspecciona. El ejecutor de releases hereda las claves del entorno ambiental. Una solicitud de registro interno que requiera eliminar una clave se rechaza antes de iniciar un worker; un entorno parcial no se trata como un entorno de proceso aislado. Los asistentes de credenciales de Git y la configuración SSH siguen estando disponibles.

### Compilar desde fuentes locales {#build-from-local-sources}

El checkout de Git local del proyecto registrado proporciona su commit seleccionado; no se requiere un servicio de alojamiento de proyectos accesible para clonar esas entradas locales. Utilice un repositorio local del SDK explícitamente cuando su commit esté disponible solo en la máquina de compilación:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

El compilador sigue creando clones limpios, ejecutando la instalación congelada y las compuertas declaradas, y verificando el contenido de los archivos. Se requieren dependencias preparadas o un registro accesible; elegir Git local no hace que los paquetes faltantes estén disponibles. Para una compilación completamente sin conexión, prepare primero esas dependencias y cualquier fixture de las compuertas.

La publicación del código fuente es una observación independiente realizada en tiempo de compilación. Un repositorio local puede ser una entrada de compilación válida sin estar publicado de forma remota. Un fallo de red o una ascendencia no disponible figura como **sin verificar**, no como evidencia de que un commit no esté publicado. Las ramas de seguimiento remoto en caché por sí solas no demuestran la publicación. La política `release.requireOnRemote` de la pila decide si se requiere la publicación remota confirmada para el despliegue. Cuando se omite o es `false`, la publicación no es un requisito previo; una release debe seguir cumpliendo todos los demás requisitos. Un `true` explícito sigue aplicándose, incluso para los productores importados. Las anulaciones de fuente no omiten las compuertas, las comprobaciones de suma de verificación ni esa política. Estos estados nunca indican dónde se está ejecutando una aplicación. El uso sin conexión también requiere que las fuentes seleccionadas, las dependencias y las compuertas declaradas estén disponibles en ese entorno.

En Console, **Releases → Built with** y el comando de la CLI `omnitron release show` identifican la fuente del framework y el número de paquetes. Utilice `--json` en la CLI para inspeccionar las versiones npm registradas y los resúmenes de integridad. En una pila remota, una release de registro requiere un propietario de ejecución verificado y un destino Node compatible. Su SDK de aplicación sigue siendo el grafo empaquetado exacto identificado por el productor; no tiene que compartir el commit del SDK del propietario. Una actualización del backend por sí sola puede dejar a un propietario más antiguo a cargo de las aplicaciones.

La admisión de releases obtiene evidencia nativa a través de las mismas credenciales SSH registradas, verificación de host y punto de conexión privado de Netron que la instalación. No infiere compatibilidad a partir de la versión pública del daemon ni exige que una aplicación utilice el SDK del controlador. La sonda actual de propietario administrado remoto admite instalaciones Linux con systemd; la instalación local verifica su propietario residente y el ejecutable nativo en el host local. Un cambio de propietario o de concesión del controlador invalida la prueba. Un propietario no disponible, un destino incompleto o un daemon acoplado produce un rechazo antes de cualquier migración o reinicio de aplicación. Repare la condición indicada y repita la comprobación de la release; cambiar una marca de compilación no establece compatibilidad.

Fije `--project-commit` para reproducir una compilación. Para fuentes enlazadas, `--omni-commit` selecciona una revisión. Para paquetes de registro, comprueba el commit exacto ya fijado por sus archivos.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` incluye el paquete estático para el entorno de gateway de esa pila. El despliegue conserva los directorios de compilación montados por gateways en ejecución y detenidos, incluidos los gateways más antiguos que montan una compilación directamente. Un enlace `current-<project>-<stack>` ausente no identifica otra compilación: el montaje original permanece protegido frente a la limpieza de retención. Las pestañas existentes del navegador conservan el acceso a sus recursos con hash de contenido cuando se publica una compilación más reciente.

`--keep-source` conserva los clones de compilación tras finalizar con éxito. `--skip-gates` registra las compuertas como no ejecutadas; no produce una release verificada apta para una pila que requiera dichas compuertas.

Para ejecutar las comprobaciones existentes del workspace como compuertas de release, declare los nombres de sus scripts en el archivo `package.json` del workspace. Por ejemplo, establezca `"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}` cuando existan ambos scripts. Cada uno se ejecuta mediante `pnpm run` en orden con un plazo límite por compuerta (`1..1440` minutos enteros; las compuertas no listadas tienen un valor predeterminado de `120` minutos y cada `GateOutcome` registra `timeoutMs`). Los nombres de compuerta desconocidos o los tiempos de espera fuera de rango hacen que fallen tanto la vista previa como la compilación, y el compilador vuelve a verificar la política de compuertas fijada en Git y los cuerpos de los scripts antes de cada compuerta. Un script fallido o interrumpido deja cada compuerta posterior marcada como `not-run`. Utilice una definición de compuerta por workspace. Un proyecto que proporcione tanto esta lista (o `gateTimeoutMinutes`) como `scripts/gates.mjs` falla la validación.

Lea los resultados de las compuertas y la lista de artefactos antes del despliegue. El manifiesto describe lo que se compiló; el registro de auditoría del daemon describe qué release tomó una pila.

## Comprender qué está compilado y qué está en ejecución {#understand-what-is-built-and-what-is-running}

Un proyecto posee múltiples stacks. Un lanzamiento es una compilación almacenada que puede desplegarse
en varios stacks; compilarlo o descargarlo no inicia ninguna aplicación.
Mantenga estas observaciones separadas:

| Evidencia | Qué establece |
| --- | --- |
| Manifiesto del lanzamiento | Commits de origen, compuertas de compilación y artefactos empaquetados |
| Inventario actual del stack | Estado observado de los procesos, recuentos de aplicaciones y accesibilidad de los nodos |
| Último despliegue registrado | El registro de auditoría `stack.start` más reciente para ese stack |
| Atestación | Qué midieron las sondas, en qué stack y en qué momento |
| Instantánea de publicación en Git | El resultado de publicación de código fuente registrado en el momento de la compilación; las compilaciones nuevas consultan el origen declarado |

En Console, seleccione el proyecto y abra **Lanzamientos**. **Estado de despliegue** enumera
sus stacks, ubicación, recuentos de aplicaciones en ejecución/configuradas y el último despliegue
registrado. La misma vista aparece en los detalles del lanzamiento y del stack. Los enlaces de stack
y lanzamiento conectan estas vistas. La lista de artefactos contabiliza el almacenamiento en el controlador,
dentro del filtro del proyecto seleccionado. No es un recuento de despliegues activos.
**Carga alta del host** registra si el promedio de carga de cinco minutos de un host de compilación
superó su número de núcleos de CPU cuando finalizaron las comprobaciones; los resultados de las compuertas
permanecen separados.

Por ejemplo, `dev: stopped, Apps 0/6` y `test: running, Apps 6/6` describen dos
stacks configurados con solo el stack remoto en ejecución. Un lanzamiento histórico junto a
`test` no demuestra que esos procesos sigan usando esa compilación tras actualizaciones posteriores.
Los propietarios actualizados reportan recibos de lanzamiento verificados: el ID del lanzamiento, el SHA-256
del manifiesto original, el SHA-256 del artefacto, el ID de lanzamiento y la hora de verificación viajan
con cada observación de proceso. Console muestra **Lanzamiento de versión verificado** solo cuando cada
aplicación observada en ejecución cuenta con evidencia de lanzamiento completa y coherente. Los pares
faltantes, los propietarios heredados, los manifiestos en conflicto y los lanzamientos mixtos permanecen
explícitos. Un recibo identifica el artefacto admitido en el lanzamiento; no inspecciona de forma continua
el código ya cargado en memoria. Nunca infiera la identidad del lanzamiento a partir del último registro
de auditoría, un nombre de directorio o un marcador de caché de compilación. Un nodo inaccesible o una
solicitud de inventario fallida permanece en estado desconocido, no detenido ni vacío. Los recibos de
lanzamiento confían en el nodo, su propietario de proceso y el sistema de archivos local; no son atestaciones
remotas firmadas frente a un host comprometido u otro proceso con los mismos privilegios de usuario del
sistema operativo.

El propietario también reporta la `generation` actual de la aplicación, de forma independiente al
`launchId` de su recibo. El lector compartido exige que coincidan cuando el propietario suministra una
generación. Esto abarca workers de hilos, grupos de procesos y aplicaciones solo de workers que no
tienen un único PID principal; `pid: null` no significa que dicha aplicación se haya detenido. El
reemplazo de un hijo invalida el recibo actual. En las aplicaciones instaladas, el reemplazo automático
repite la verificación original del ejecutable y del entorno del cargador antes de iniciar el proceso.
Una vez que la membresía se estabiliza, el propietario vuelve a comprobar el lanzamiento instalado y
confirma únicamente los hijos exactos y activos del supervisor y los workers del grupo observados durante
esa comprobación. Un archivo modificado, una admisión fallida, un worker faltante o una detención
concurrente mantienen el motivo explícitamente como **sin reportar**. Por lo tanto, el reciclaje normal
de workers puede recuperar un recibo verificado sin reiniciar toda la aplicación. Un redimensionamiento
completado parcialmente puede confirmar los miembros reales; la disponibilidad y el recuento de workers
solicitado siguen siendo observaciones separadas.

Una generación obsoleta o mal formada no puede rescatarse mediante un PID positivo. Los propietarios
anteriores sin generación conservan su lectura basada en PID; las aplicaciones sin un PID principal
permanecen **sin reportar** hasta que un propietario actualizado pueda observar su lanzamiento. Una
actualización del backend por sí sola no puede inventar esta evidencia faltante. En los stacks
distribuidos, cada réplica física lleva su propia generación y su recibo; una fila agregada nunca
sustituye a una réplica no disponible.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Este comando de solo lectura utiliza el mismo modelo que Console. El código de salida `0` significa
que las observaciones disponibles resuelven el informe; `2` significa evidencia incompleta, incluido un
lanzamiento actual sin reportar o un historial/inventario no disponible; `1` significa fallo del comando.
El JSON separa `inventory`, `history` y `runningRelease` por stack. Los JSON anteriores de `list` y
`show` conservan `deployedOn` por compatibilidad e identifican su significado mediante
`deploymentEvidence: "audit-history"`.

Cuando falte evidencia de lanzamiento o una instalación pueda haber cambiado, utilice **Inspeccionar
archivos instalados** en la fila de Estado de despliegue del stack, o `--inspect-installed` en la CLI.
Esta es una operación explícita de solo lectura disponible para los lectores; nunca se ejecuta durante
el sondeo de estado y nunca reinicia las aplicaciones. El nodo vincula su lectura a observaciones
recientes del propietario sobre el proceso, la hora de inicio y el punto de entrada, y luego calcula el
hash de los archivos retenidos y del arranque actual. El controlador compara el SHA-256 del archivo
**y el recuento de bytes** con cada manifiesto de proyecto coincidente.

El resultado separa un lanzamiento base retenido de las modificaciones instaladas. Un arranque modificado
o una compilación de framework reportada diferente figura como **modificado**. Los artefactos
reutilizados pueden coincidir con varios lanzamientos: todos los candidatos permanecen visibles como
ambiguos. En instalaciones congeladas, `InstalledArtifactObservation` también puede incluir hasta dos
`retentionPins` (`{ releaseId, manifestSha256 }` procedentes del recibo privado v2, borrados en
`changed-during-inspection`) únicamente como sugerencias positivas de retención — nunca como prueba del
código cargado ni como permiso para eliminar lanzamientos no fijados. Un arranque coincidente es solo una
comprobación parcial de la instalación; no se han verificado otros archivos ni la memoria cargada. Las
observaciones en disco nunca crean recibos de lanzamiento. Los archivos faltantes, los backends de nodo
no compatibles, las marcas de compilación no disponibles, los errores de catálogo y los cambios durante la
inspección permanecen explícitos, en lugar de convertirse en una falsa coincidencia. El JSON añade una
colección `installed` separada sin modificar `runningRelease`; las modificaciones, la ambigüedad o una
inspección incompleta también finalizan con código de salida `2`.

La inspección está acotada: un escaneo por nodo, como máximo 32 manejadores de aplicación, ocho archivos
por instalación, 512 MiB por archivo y 2 GiB de entrada de archivos por nodo. Los subprocesos de archivo
tienen plazos límite de diez segundos y salida acotada; el trabajo en disco del nodo tiene un plazo límite
de 45 segundos. Un stack inspecciona como máximo 16 nodos con cuatro solicitudes concurrentes e informa de
cualquier nodo excluido por el presupuesto de tiempo. Las instalaciones más grandes o las fuentes faltantes
requieren una investigación de integridad por separado. No se aceptan rutas de archivo, variables de
entorno ni contenidos de archivo por parte del lector.

La etiqueta neutral **Historial: test** indica un despliegue registrado. **Git: publicación registrada**
significa que el manifiesto registró un resultado positivo de publicación del código fuente. **Git: fuente
sin publicar** significa que registró un resultado negativo, incluida una fuente explícitamente local.
**Git: sin verificar** significa que el compilador no pudo establecer la publicación. Estas etiquetas
describen evidencia del código fuente, no la ejecución en localhost, el estado de carga en el almacén de
artefactos ni la disponibilidad actual de un servidor Git.

Las nuevas compilaciones consultan las ramas y etiquetas actuales del origen declarado. Las referencias
remotas en caché por sí solas no pueden establecer la publicación. Los manifiestos anteriores conservan
la observación más débil de seguimiento remoto realizada por su compilador; actualizar Console no refuerza
ni reescribe esos recibos. Recompile para obtener la nueva observación. La política de stack
`requireOnRemote` existente continúa evaluando el resultado registrado para que una actualización no
invalide silenciosamente los lanzamientos fijados ni la reversión.

Las configuraciones importadas conservan su espacio de nombres de tiempo de ejecución. El estado de
despliegue une ese espacio de nombres al proyecto/stack canónico y elige el registro más reciente. Los
registros en conflicto o las marcas de tiempo no válidas permanecen como incertidumbre explícita; no se
necesita ningún registro de proyecto adicional.

El punto de entrada seguro para navegador `@omnitron-dev/omnitron/release-reading` exporta
`readReleaseDeploymentState`, `stackDeploymentHistory` y `readSourcePublication` para otros clientes.
Compone las API de stack y auditoría existentes sin aprovisionar, iniciar, detener ni desplegar nada.

## Identidad de dependencias {#dependency-identity}

Para el desarrollo local del SDK, ejecute `omnitron sdk init` para instalar o actualizar el hook gestionado de pnpm. Las anulaciones relativas `file:` y `link:` se resuelven desde el espacio de trabajo consumidor en el perfil de desarrollo, incluidas las dependencias transitivas. Utilice `omnitron sdk registry` para paquetes publicados o `omnitron sdk vendored` para archivos confirmados en el repositorio.

El paquete local incluye paquetes del espacio de trabajo y anulaciones locales de archivo `file:`. Consulta
a pnpm las anulaciones efectivas, valida el nombre del paquete de cada archivo y registra su versión y
SHA-256 en `BUNDLE.json`. El destino instala esos mismos bytes. Un archivo faltante o un archivo fuera de
su espacio de trabajo de origen hace fallar la compilación en lugar de seleccionar silenciosamente el
paquete publicado. La copia se verifica de nuevo antes de completar el paquete; modificar un archivo
durante el empaquetado hace fallar la compilación. El contenido de los archivos, la configuración de
resolución y los archivos de bloqueo también participan en la caché de compilación de la aplicación,
incluidos los reemplazos de la misma versión.

Las dependencias directas y opcionales utilizan la misma anulación que los consumidores transitivos.
También se conservan las anulaciones de versión del registro. Los binarios específicos de la plataforma se
instalan en el destino; un árbol `node_modules` de macOS nunca se copia a Linux. Después de publicar una
dependencia en npm, actualice su versión y archivo de bloqueo, elimine su anulación de archivo local y
verifique una instalación limpia antes del despliegue.

### Verificar una dependencia desde el registro {#promoting-a-dependency-from-npm}

Para un lanzamiento coordinado de Xec o Kysera, compare cada versión exacta con el SHA-512 guardado por
el publicador. Una carga aceptada, una etiqueta de distribución y un tarball descargable pueden volverse
visibles en momentos distintos. Descargue por nombre de paquete y versión exacta desde una caché nueva
para ejercitar el mismo índice que una instalación. Si esta lectura devuelve `ETARGET` después de que npm
haya aceptado la carga, conserve el recibo original y reintente la lectura a medida que se actualice el
índice del registro.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Compare el SHA-512 de los bytes descargados tanto con la integridad del registro como con el recibo de
preparación (Omnitron 0.4.48 fija Xec `0.13.11` y Kysera `0.10.8`). Una vez que todo el lote coincida,
actualice los manifiestos y el archivo de bloqueo conjuntamente. Mantenga cualquier excepción de antigüedad
mínima de lanzamiento acotada a una versión de paquete exacta y verificada. Ejecute dos compilaciones desde
copias limpias separadas con el mismo ejecutable de Node, versión de pnpm y destino. Compare el entorno de
ejecución, los archivos de aplicación y los recursos estáticos, y luego pruebe la admisión de los archivos
resultantes frente al entorno de ejecución de destino. Los registros de lanzamiento activos siguen haciendo
referencia a sus resúmenes originales.

### Seguir una transferencia remota {#following-a-remote-transfer}

Abra **Despliegues** en el espacio de trabajo del proyecto o ejecute
`omnitron --json stack progress <project> [stack]`. Cada inicio de stack remoto asigna un ID de operación
al aprovisionamiento y la entrega en todos sus nodos. Expanda **Detalles de transferencia** para copiar ese
ID, la marca de tiempo o el lanzamiento seleccionado. Dos stacks que comparten un host y un nombre de
aplicación tienen observaciones separadas. El informe más reciente de cada stack, nodo y aplicación se
mantiene en la memoria del controlador. Un controlador anterior puede suministrar informes sin identidad de
espacio de trabajo. Console los mantiene detrás de un control explícito. Utilice **Auditoría** para los
inicios registrados y **Lanzamientos** para obtener evidencia de qué artefacto cargó un proceso.

## Validar checkouts de código fuente enlazados {#validate-linked-source-checkouts}

Las aplicaciones en desarrollo pueden compartir un checkout hermano de Omnitron. El compilador de releases reproduce esa disposición relativa mediante clones limpios de los commits fijados. Las herramientas de la aplicación pueden usar la misma validación a través del punto de entrada exclusivo para Node `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

El planificador rechaza múltiples raíces de código fuente externas, destinos fuera del espacio de trabajo y disposiciones que salgan del directorio de compilación aislado. Las herramientas también deben verificar que existan los enlaces instalados y los manifiestos de paquete. Las dependencias publicadas no requieren una disposición de checkout hermano. No reemplaces esta validación por un límite en la cantidad permitida de enlaces: agregar un módulo del framework no cambia si una disposición es reproducible.

Al verificar un archivo de bloqueo predecesor parcheado durante una primera transición de registro con alcance, `@omnitron-dev/omnitron/source-layout` también exporta `previousPrismLayout(lockfile, selector, digest)` (que requiere un selector exacto `'@omnitron-dev/prism@<semver>'` y un resumen SHA-256 de 64 dígitos hexadecimales que coincida con `patchedDependencies` del archivo de bloqueo y con `patch_hash` de cada snapshot de Prism). `readReleaseGraph` y `readFrameworkLayout` siguen rechazando todos los parches locales de `@omnitron-dev/*` en releases candidatas.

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

Una atestación registra lo que midieron las sondas sobre una release en un stack específico. El éxito de la compilación por sí solo no garantiza que la aplicación desplegada funcione.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` prepara las propias sondas de la release en el nodo del stack y las ejecuta bajo su concesión de despliegue. El proyecto proporciona su implementación de sondas. El daemon registra los resultados y la procedencia de las fuentes de las sondas.

Para enviar en su lugar un resultado ya recopilado:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Usa un solo modo de entrada: `--on-node` o `--from`. El daemon comprueba la vigencia de la atestación frente al historial de despliegues. Un fallo de sonda registrado sigue siendo un fallo; almacenar el resultado no lo convierte en una puerta superada.

## Mover una release entre máquinas {#move-a-release-between-machines}

Configura `releaseStore` en la configuración del daemon y guarda su credencial en la bóveda. Los comandos de transferencia usan el almacén de artefactos:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Un pull verifica la release recibida antes de dejarla disponible localmente. `--root <dir>` cambia la raíz local de releases. `push --repair` reescribe los objetos cuando se detecta que un almacén está dañado; es una operación explícita de reparación.

### S3 privado en un nodo de compilación {#private-s3-on-a-build-node}

Un único bucket S3 puede dar servicio a compiladores en distintas máquinas. Usa su endpoint HTTPS cuando los compiladores puedan alcanzarlo directamente. Para un servicio MinIO enlazado a loopback, configura el compilador en el host de almacenamiento con su endpoint local. En los demás compiladores, agrega una ruta SSH al mismo bucket en la configuración del daemon. Omnitron usa Xec para abrir un socket de reenvío privado para cada transferencia. La CLI, los trabajos de compilación y Console usan la misma configuración.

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

La cuenta de servicio SSH solo necesita reenvío local hacia la dirección loopback numérica y el puerto declarados. Restringe su clave a ese destino. Mantén deshabilitadas las sesiones de shell, el reenvío de agente, los PTY y el reenvío remoto. Una clave privada cifrada puede indicar una entrada de la bóveda en `ssh.passphrase`. Antes de habilitar la ruta, verifica la huella del servidor SSH mediante el registro del nodo u otro canal de confianza. La clave S3 controla el acceso de forma independiente. Limita un escritor a los objetos de su proyecto y concede a los lectores únicamente el acceso necesario para obtener releases verificadas.

Ejecuta `omnitron release preflight` o abre **Releases → Build a release** para ver el destino configurado. Esta inspección lee la configuración. Confirma la entrega real publicando una release verificada, descargándola con pull en otro host y comparando el SHA-256 del índice. Una ruta SSH cerrada aborta la transferencia. Repetir la operación comprueba el índice S3. Los endpoints loopback en máquinas distintas apuntan a servicios separados a menos que la ruta esté configurada. Actualiza todos los clientes participantes antes de introducir la configuración SSH opcional o escribir índices de formato 2 en un bucket compartido.

Para un almacén compartido, emite credenciales de escritura independientes para el prefijo de cada proyecto y credenciales de solo lectura para sus consumidores. Concede a los escritores permisos de PUT condicional y GET sobre los objetos de su proyecto. Mantén la identidad administrativa en el host de almacenamiento. Valida el acceso con una release sintética antes de asignar un perfil operativo. Un lector debe fallar al intentar escribir, un compilador debe fallar al intentar escribir en el prefijo de otro proyecto y un GET anónimo de un índice conocido debe fallar. Compara el resumen real del índice y los bytes del archivo después de un pull en cada host participante y tras una transferencia interrumpida.

Una cuenta de OpenSSH dedicada solo a reenvío puede usar `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` y `MaxSessions 0`. Deshabilita el reenvío de sockets Unix y el reenvío inverso, el reenvío de agente, X11 y la asignación de PTY para esta cuenta. Emite una clave distinta por cada nodo y haz que las claves públicas autorizadas sean legibles por la cuenta. Confirma la política efectiva de `sshd -T -C` y prueba un destino permitido y uno rechazado. Guarda las credenciales SSH y las credenciales S3 en las bóvedas de sus respectivos nodos.

Verifica el soporte de seguridad del servidor S3 así como su compatibilidad con escrituras condicionales. La imagen archivada de MinIO Community de septiembre de 2025 acepta escrituras falsificadas con tráiler sin firmar bajo las condiciones documentadas en el aviso del fabricante. Un bucket aislado y una red privada no verifican la firma de una solicitud. [Aviso de seguridad de MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Conservar artefactos recuperables {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Sin `--yes`, la depuración informa qué eliminaría. A través de RPC (`OmnitronRelease.prune`) y en Console **Releases → Prune**, la eliminación requiere el resumen `review` hexadecimal de 64 caracteres devuelto por la vista previa (el parámetro heredado `apply: true` es rechazado) y admite filtrado por proyecto. La depuración aplicada protege las releases referenciadas por los registros de despliegue más recientes y las selecciones activas de stack (`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease` y evidencia de workers o consumidores). Si ese historial no está disponible o una release registrada carece de identidad, la depuración aplicada normal se rechaza. Esta protección no atestigua la identidad del proceso actual; conserva explícitamente los artefactos de recuperación e investiga los despliegues fuera de banda antes de eliminar.

Conservar un artefacto es solo una parte de la recuperación. Una aplicación anterior debe seguir siendo compatible con el esquema actual. Consulta [Preparación para producción](../deployment/production-readiness.md).

### Retiro de archivos tras la confirmación {#post-confirmation-archive-retirement}

En el almacén de releases privado del daemon predeterminado del controlador (se omite siempre que `OMNITRON_RELEASES_DIR` esté definido, haya compilaciones en ejecución o en cola, la auditoría no esté disponible o cualquier stack tenga operaciones inconclusas, evidencia de ubicación incompleta o releases de aplicación sin confirmar), un nuevo despliegue o traspaso confirmado retira automáticamente los archivos de aplicación obsoletos sin referencias:

- **Conjuntos protegidos:** conserva las 5 compilaciones completas más recientes por proyecto físico (identidad `project` + `omni`), las selecciones activas de stack, las confirmaciones de lanzamiento, los objetivos de despliegue activos y las releases de reversión, las releases de workers/consumidores, las cadenas de productores importadas, los checkouts con `src/` y las transferencias activas `files:job:*`.
- **Liberación de concesiones consumidas:** libera una concesión de publicación de Files consumida únicamente después de recorrer hacia atrás una cadena ininterrumpida de despliegues confirmados con al menos dos reemplazos confirmados (`depth >= 2`, preservando la reversión) y verificar el único trabajo de transferencia completado frente al inodo físico del directorio de la release.
- **Desvinculación atómica:** bajo el bloqueo de escritura de SQLite, vuelve a comprobar la propiedad, renombra atómicamente `<release>/artifacts` a `<release>/.retired-artifacts` y desvincula únicamente archivos `.tar.gz` verificados. El directorio de la release, las rutas de puerta de enlace `statics/`, `manifest.json` y los registros de preparación permanecen intactos, los árboles de workers instalados no se tocan, las releases retiradas desaparecen de los listados desplegables (`loadRelease` rechaza con `'The release archives have been retired'`) y el resultado se audita como `release.retention.archived` o `release.retention.deferred`.

## Integración de herramientas del proyecto {#project-tool-integration}

Las sondas específicas de la aplicación y las herramientas de cuentas pertenecen al repositorio de la aplicación. Omnitron proporciona el transporte de nodos, la coordinación de despliegues y las direcciones de contenedores.

El entorno de contenedores usa `<PROJECT>_PG_CONTAINER`, `<PROJECT>_REDIS_CONTAINER` y `<PROJECT>_GATEWAY_CONTAINER`. El espacio de nombres proviene del nombre del proyecto registrado, convertido a mayúsculas y con los signos de puntuación reemplazados por guiones bajos. Los valores usan el prefijo real de contenedores del stack. Por lo tanto, un proyecto llamado `sample` recibe `SAMPLE_PG_CONTAINER`, incluso si sus contenedores usan un prefijo personalizado.

Este contrato permite que una aplicación privada siga siendo un banco de pruebas de integración sin convertir su identidad en parte del framework.

Las herramientas de TypeScript del lado del operador pueden importar `createDaemonClient`, `ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` y `StackInfrastructureManager` desde `@omnitron-dev/omnitron/operations`. Este es un punto de entrada de servidor/CLI: mantenlo fuera de los paquetes del navegador y deja que el daemon conserve las credenciales de transporte en su bóveda. La CLI habitual y los pipelines de Console siguen siendo la interfaz para ejecutar y hacer seguimiento de los despliegues.

### Verificar un recibo de despliegue {#deployment-target}

Un Pipeline puede finalizar con éxito después de preparar una compilación. Para saber si también activó la aplicación prevista, comprueba por separado el objetivo guardado y el recibo de ejecución. Los asistentes en `@omnitron-dev/omnitron/deployment-target` responden tres preguntas.

| Pregunta | Comprobación |
| --- | --- |
| ¿Es esta la ruta prevista? | `registeredDeploymentTarget` lee `OMNITRON_DEPLOYMENT_TARGET` desde un único paso incondicional de Xec sin reintentos ni dependencias. El objetivo vincula el proyecto, el stack, el ID del nodo, el commit del operador, la revisión y el resumen del artefacto. El nodo debe coincidir con el paso. |
| ¿Fue esta la solicitud revisada? | `matchesDeploymentRequest` compara los IDs de ejecución y Pipeline, la revisión de definición esperada, el objetivo y un resumen de revisión opcional. Una ejecución parametrizada no puede calificar. |
| ¿Informó activación? | `deploymentConfirmed` exige éxito para la ejecución y el único paso de Xec, código de salida cero y una línea JSON final que contenga únicamente `status: "confirmed"` y el `deployment` coincidente. |

Usa `checkedDeploymentCatalog` en los dos primeros resultados del descubrimiento con alcance. Rechaza filas no relacionadas de controladores antiguos que ignoran el alcance. Una ruta guardada no otorga autoridad. Para el estado actual del proceso, consulta [la release en ejecución](#understand-what-is-built-and-what-is-running).

## Referencia de comandos {#command-reference}

| Comando | Propósito |
| --- | --- |
| `omnitron release build <project>` | Compila commits fijados del proyecto y del runtime |
| `omnitron release list` | Lista los artefactos del controlador y el historial de despliegues registrado |
| `omnitron release status <project>` | Observa la ubicación del stack, el estado del proceso y el historial de despliegues separado |
| `omnitron release show <id>` | Inspecciona commits, puertas y artefactos |
| `omnitron release attest <id>` | Registra los resultados de las sondas para un stack |
| `omnitron release push <id>` | Sube al almacén de artefactos configurado |
| `omnitron release pull <id>` | Obtiene y verifica una release almacenada |
| `omnitron release prune` | Previsualiza o aplica la retención |

Usa `--help` en un comando para ver su conjunto completo de opciones.

## Preparación sin dañar la versión en ejecución {#prepare-without-damaging-the-running-release}

La instalación remota de aplicaciones utiliza un directorio separado identificado por la versión del paquete y el resumen del artefacto. Reinstalar una versión de paquete no borra el directorio que se está ejecutando actualmente. Reabrir una publicación remota ya preparada reutiliza sus rutas de aplicación registradas (tanto `directory`/`treeSha256` principales como `requestDirectory`/`requestTreeSha256` de transferencia gestionada, además de `installationDigest`) y valida el mapa completo de directorios, cuentas y pares **antes** de extraer o tocar cualquier aplicación, rechazando cualquier par modificado o discrepancia de directorio en lugar de asignar directorios adicionales por colisión de UUID. Una transferencia, validación de archivo o comprobación de destino fallida deja intactos los archivos de aplicación existentes. Las versiones verificadas nunca instalan paquetes al llegar. La ruta explícita del paquete de desarrollo heredado tiene comprobaciones de instalación y motor independientes; no es un respaldo para una versión verificada rechazada.

El recibo de instalación registra el SDK y la carga útil sin cambios de la aplicación, las identidades del productor y del consumidor, el destino de ejecución exacto y la vinculación del propietario físico. Se rechaza reutilizar el recibo de otro propietario incluso cuando los bytes de su SDK coinciden. La preparación no evalúa ningún módulo de aplicación. Una entrada instalada debe superar la comprobación de su recibo antes de la introspección de arranque o la ejecución de scripts; un recibo faltante o modificado no puede convertirla silenciosamente en una aplicación de desarrollo.

Para cada nodo, todos los artefactos seleccionados deben instalarse y migrar correctamente antes de publicar las nuevas definiciones de arranque. Si falla una preparación, no se activa ningún candidato en ese nodo. Es posible que migraciones anteriores exitosas ya se hayan confirmado: esto no constituye una transacción entre bases de datos de aplicaciones. Utilice cambios de esquema compatibles hacia atrás y copias de seguridad de base de datos verificadas.

La publicación conserva las definiciones de las aplicaciones fuera del despliegue seleccionado, actualiza las rutas de versión del contrato explícito de actualización del host mientras mantiene sus hooks y escribe los archivos privados de arranque mediante reemplazo atómico de archivos. Una instantánea privada de registro en el nodo permite restaurar la configuración anterior tras un fallo de publicación o registro. Una publicación multiarchivo puede interrumpirse; la comprobación previa a la actualización del host rechaza configuraciones inconsistentes. La restauración de la configuración no demuestra por sí sola que los procesos en ejecución se hayan revertido; inspeccione el estado de salud de las aplicaciones y el resultado del despliegue.

### Compilación por delante de la copia de trabajo en ejecución {#published-source}

Suponga que una copia de trabajo registrada limpia debe permanecer en la revisión A mientras su rama publicada está lista para la revisión B. Para una operación `xec update stack-auto`, coloque un objeto `publishedSource` bajo `builder` en una política privada separada. Acepta exactamente tres campos.

| Campo | Evidencia requerida |
| --- | --- |
| `localCommit` | SHA completo de A. La rama extraída, su referencia de rama local y HEAD deben coincidir. |
| `commit` | SHA completo de B, un commit diferente descendiente de A. Tanto la referencia local de seguimiento remoto como la rama anunciada por el remoto deben apuntar a B. |
| `remoteSha256` | SHA-256 en minúsculas de la URL de obtención aprobada, sin salto de línea final. El remoto debe tener una URL de obtención y una URL de envío idéntica. |

El emisor compila una instantánea limpia a partir de la referencia de seguimiento verificada, dejando intactas la copia de trabajo registrada y sus dependencias. Un cambio en cualquiera de las revisiones o en el remoto antes del envío bloquea la actualización. Conserve la misma política para la revisión, la preparación, la activación y la reconciliación tras una respuesta perdida. Un cambio posterior en la rama no puede indicarle si una operación enviada llegó a ejecutarse. Inspeccione su recibo antes de tomar otra decisión.

Este modo excluye `--watch`. Omita `publishedSource` para seguir la rama local. Para una transferencia de backend, verifique por separado cualquier [recibo de montaje histórico](./backend-handoff.md#historical-mounts).

### Pruebas selectivas, compilaciones en emisor y paquetes sin conexión {#selective-tests-and-issuer-builds}

- **Vista previa y ejecución de pruebas selectivas:** obtenga una vista previa de qué puertas de prueba ejecutaría una compilación en una revisión fijada antes de iniciarla:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (pasar el `--test-scope <digest>` devuelto vincula la compilación a esa selección exacta; tenga en cuenta que los clones superficiales sin historial de `--test-base` no pueden demostrar un conjunto afectado). Los proyectos que implementan puertas selectivas exponen `scripts/gates.mjs --only=...`. Los stacks que importan artefactos de productor también pueden exigir `release.requiredProducerGates` en `StackReleaseRequirements`.
- **Compilaciones en emisor y paquetes de registro sin conexión:** delegue la compilación de la versión a un nodo emisor inscrito mediante `omnitron release build ... --issuer <node-id> --run-id <uuid>` (o inspeccione el plan de compilación con `omnitron release plan-build ... --capture-for --workflow --issuer ...`). Para compilaciones en emisor Linux x64 sin acceso en vivo al registro, proporcione una réplica verificada sin conexión mediante `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Verificación de subárbol web sin conexión y `sourceStamp` nativo:** `inspectReleaseArtifact` verifica tanto `subtree: { directory, manifestSha256, artifactSha256 }` para compilaciones web estáticas como `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }` (`outputsSha256`) para artefactos nativos.
- **Adopción de SDK integrado y preparación de reversión:** integre una revisión limpia de Omnitron con `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` y adóptela mediante `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`. Antes de cambiar un stack consumidor a una nueva versión del SDK de registro, prepare su instantánea de reversión con `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>`, y luego inspeccione el token preparado resultante con `omnitron sdk registry --prepared <token> [--start-stopped] --check` (`--prepare` y `--check` son mutuamente excluyentes, y `--previous` requiere `--registry-artifacts`).

### Grupos inmutables de recursos estáticos {#immutable-static-asset-pools}

Para evitar `ChunkLoadError` cuando los usuarios mantienen pestañas abiertas entre despliegues del frontend, conserve los recursos anteriores con hash en el grupo inmutable de recursos del host en `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public`:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

Cada solicitud declara el propietario `(project, stack, app)` y un manifiesto SHA-256 completo del directorio. La publicación rechaza colisiones de URL con bytes diferentes, registra un manifiesto pendiente persistente para recuperación ante fallos y sirve respuestas `404` genuinas con `Cache-Control: no-store` para los recursos ausentes (nunca un respaldo HTML de SPA). Los scripts de despliegue del lado del servidor pueden usar `RemoteDeployer.carryPreviousBuildForward` (con ámbito de propietario), `immutableAssetsRoot(owner)`, `publishLocalAssets` y `verifyLocalAssets` (`LocalAssetProof`) desde `@omnitron-dev/omnitron/operations`.

### Preparar una puerta de enlace mientras el sitio antiguo sirve tráfico {#prepare-gateway}

Para una puerta de enlace directa, solicite la preparación durante la **primera** entrega de Files. Desde una copia de trabajo compilada del controlador con una política de aplicación revisada, deténgase en la preparación para inspeccionar el resultado antes de conmutar.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

La preparación verifica el árbol candidato mientras el sitio original permanece en línea. Una preparación existente conserva sus entradas originales. En la activación, la transición `preserve` comprueba la infraestructura en ejecución y los árboles revisados de origen y destino. Un retorno también comprueba la generación seleccionada.

Si la versión modifica un módulo existente de OpenResty, ambos pares deben admitir `--stage-gateway-lua`. Inclúyalo junto con `--stage-direct-gateway` en la primera preparación. Solo puede cambiar un archivo regular `lua/<name>.lua` con modo `0644` en el árbol montado. El directorio debe permanecer montado en modo de solo lectura en el mismo contenedor de la puerta de enlace.

Durante la detención retenida, el receptor verifica los bytes montados, prueba la configuración y permite una recarga tras la validación. Debe observar trabajadores de reemplazo estables bajo el mismo proceso maestro. El aislamiento de mantenimiento de la puerta de enlace utiliza compare-and-set en Lua de Redis sobre las claves de despliegue y aviso, y tanto las actualizaciones del host como los despliegues de aplicaciones verifican `/` y `/api/main/health` (exigiendo el JSON `status: "online"` y rechazando un respaldo HTML de SPA) bajo una misma generación de puerta de enlace y un token de sondeo. El envío del despliegue de la aplicación utiliza `OmnitronProject.dispatchReviewedRelease` (vinculando contadores de intento de un solo uso del controlador para que un envío interrumpido pueda reanudarse una vez de forma segura, exigiendo 3 observaciones saludables recientes separadas por al menos 5 segundos y verificando `builder.sdk` y los manejadores del grupo de trabajadores); los despliegues desatendidos en Linux también pueden ejecutarse mediante `pnpm exec xec update deploy <policy>`. Si falta una respuesta o los trabajadores divergen, conserve ambas compilaciones, el registro de detención y el diario del receptor. Reconcilie la operación antes de realizar otra acción. No repita la recarga.

Si se rechaza una carga directa de la puerta de enlace antes de la publicación, la CLI receptora finaliza con `GATEWAY_UPLOAD_REFUSED` y conserva el diario del receptor sin modificar el selector en vivo ni las aplicaciones en ejecución. Tanto el controlador como la CLI receptora pueden revisar un único reintento exclusivamente estático:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Omita `--stage-direct-gateway` y `--stage-gateway-lua` en la revisión y el reintento; Xec recupera las entradas originales de preparación desde el diario de preparación. La revisión verifica la solicitud original, ambos árboles de aplicación instalados en el receptor, el selector en vivo y la evidencia de rechazo (el protocolo 1 comprueba la única carga rechazada sin modificar que coincide en tamaño de archivo y SHA-256; el protocolo 2 verifica el sello tipado de rechazo). El reintento prepara únicamente el árbol estático sin reinstalar aplicaciones, cambiar el selector ni recargar la puerta de enlace.

Para un stack local de árbol de trabajo con contenedores conservados, consulte [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) para revisar y atestiguar un cambio local en `lua/*.lua` frente a los commits de Git y los archivos montados en vivo. Tras un arranque en frío en un stack local deshabilitado sin monitor de infraestructura activo, revise primero los contenedores retenidos con `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (que marca `coldGateway: true` y requiere un `--review <digest>` explícito para registrar `retainedGatewaySha256`), y luego ejecute `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`. Confirmar la puerta de enlace en frío mantiene las aplicaciones detenidas (`savedStart: null`, `launch: "separate-review-required"`) y no autoriza un inicio, actualización de SDK, copia de seguridad ni migración de base de datos.

`omnitron fleet publish-assets` conserva por separado los recursos públicos inmutables. Elija un ID de nodo o `--local` y proporcione `--request` con el propietario y los inventarios de origen fijados. El recibo informa los archivos añadidos y reutilizados. Esto permite mantener disponibles para los navegadores los fragmentos antiguos con hash tras una conmutación.

El protocolo de despliegue utiliza comandos ocultos en el receptor ejecutados como la cuenta de servicio inscrita con descriptores de archivo privados `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`, límite de 512 MiB) y comprobaciones de identidad de descriptor antes de la publicación: `omnitron fleet verify-published` verifica ambos árboles de aplicación instalados y la evidencia del propietario, `omnitron fleet probe-static` comprueba la cuenta de servicio y el directorio de bloqueo privado, `omnitron fleet receive-static` transmite y valida el archivo por stdin, `omnitron fleet review-static` inspecciona la evidencia de rechazo en modo de solo lectura, `omnitron fleet select-static` comprueba o conmuta el selector directo y `omnitron fleet gateway-operation` gestiona una publicación aprobada. Ejecute el flujo de despliegue revisado en lugar de invocar estos procesos de trabajo manualmente. Consulte la [guía de actualización del host](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/HOST-UPGRADES.md).

Para migraciones aditivas de PostgreSQL que requieren preparar una versión de retorno compatible con el mismo SDK (`xec recovery-handlers`), verificar programas históricos de migración del registro (`reviewRegistryCliRelease`) y coordinar un propietario de datos PostgreSQL inscrito (`xec migrate-release`), consulte [Migraciones aditivas revisadas de PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

### Verificar el próximo inicio del daemon {#verify-daemon-startup}

Antes de una actualización controlada del daemon, Omnitron compara el inventario en servicio con la configuración que un daemon nuevo cargaría desde el disco. Las aplicaciones faltantes o las rutas de lanzamiento obsoletas fallan la verificación previa antes de detener el daemon. El ejecutable real de Node de un daemon bifurcado se captura y se reutiliza para el reinicio controlado, sin cambiar el enlace global de Node del host. Las actualizaciones de Systemd conservan la vinculación del entorno de ejecución capturada de la unidad. Las comprobaciones de estado específicas de cada aplicación deben superarse después de la restauración.

Los nodos nuevos sin un entorno de ejecución usan Node 22.23.4 de forma predeterminada. Un despliegue no reemplaza de manera global los entornos de ejecución existentes. Verifica la compatibilidad del motor de la aplicación y usa una configuración de entorno de ejecución o de supervisor con alcance explícito al actualizar un host que ejecuta otro software.
