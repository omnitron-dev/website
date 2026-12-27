---
id: "es/omnitron/releases"
slug: "/es/docs/omnitron/releases"
title: "Lanzamientos y verificación"
description: "Compila a partir de commits fijados del proyecto y del entorno de ejecución, verifica artefactos, realiza la atestación en un stack y conserva una ruta de recuperación."
locale: "es"
canonicalId: "omnitron/releases"
canonicalSha256: "c3fba497bf794aaa"
---

# Lanzamientos y verificación {#releases-and-verification}

`omnitron release` separa la compilación de un artefacto de su despliegue. Un lanzamiento
registra el **commit del proyecto** y el **commit de Omnitron** usados para compilar sus
aplicaciones. La compilación se ejecuta en clones limpios y almacena sus puertas de validación, artefactos
y manifiesto.

## Desarrollo local del SDK y despliegues desde el registro {#local-sdk-development-and-registry-deployments}

[Configura el registro](../getting-started/package-registry.md#project) para tu espacio de trabajo. Proporciona al ejecutor de compilación un lector independiente. Verifica que las versiones fijadas estén disponibles antes de crear un lanzamiento.

Confirma en Git las versiones exactas de la plataforma en tu catálogo de pnpm y el archivo de bloqueo del registro resultante. Con una copia de trabajo local del framework, `omnitron sdk init` prepara un pequeño
hook de pnpm para el repositorio consumidor. Haz commit de ese hook y de su archivo de bloqueo actualizado.
Detén las aplicaciones del árbol de trabajo antes de cambiar sus dependencias instaladas.
Desde el espacio de trabajo consumidor:

```sh
omnitron sdk dev /work/framework --stack dev
```

El comando compila los paquetes seleccionados y verifica su resolución física
entre los importadores del espacio de trabajo. Un perfil privado en `.omnitron/dev-sdk` proporciona
las anulaciones locales y el bloqueo de pnpm a las instalaciones normales, comandos de prueba e IDEs.
Mantén el comando en ejecución mientras editas la plataforma. Observa los cambios en el código fuente,
espera a que las compilaciones tengan éxito y luego actualiza las aplicaciones en línea afectadas cuya
política de observación esté habilitada en el stack local indicado. Un frontend de Vite puede servir los
módulos compilados de los paquetes seleccionados a través de su ruta normal de HMR. Omite `--stack`
para gestionar tú mismo la recarga de aplicaciones. Usa `--no-watch` para instalar el perfil
por separado. Reanuda con `omnitron sdk dev --stack dev`. La selección guardada persiste,
pero el observador es un proceso en primer plano: se detiene cuando ese comando finaliza.

Al cambiar la selección, primero se conserva la instalación de dependencias actual y
los resultados de compilación en `OMNITRON_DEV_CACHE`. Esta copia de recuperación es independiente de
las copias de seguridad de la base de datos de la aplicación: permite que `sdk recover` restaure los bytes
exactos del SDK anterior sin volver a compilar ni realizar otra resolución de dependencias. Coloca la
caché en un volumen de desarrollo con espacio suficiente para los bytes retenidos reportados.
Una recompilación explícita de una sola ejecución o un inicio revisado también conserva una copia de recuperación
cuando la selección ya está activa. Un acierto de caché de Turbo aún puede reemplazar archivos
en el directorio de salida.

A partir de Omnitron 0.4.13, cada línea de progreso del SDK nombra la siguiente fase e
indica la duración de la fase completada junto con el tiempo total transcurrido.
El inventario mide los archivos seleccionados. La retención los copia y comprueba las
copias. La verificación vuelve a comprobar los archivos originales y guarda la prueba de recuperación.
El recuento en MiB reportado cubre tanto las dependencias como las salidas generadas.

Las lecturas de archivos, las comprobaciones de entrada y las copias independientes se ejecutan con concurrencia acotada.
La prueba registra el contenido, los modos y los enlaces simbólicos en orden determinista.
Si la copia falla, todos los escritores activos finalizan antes de que se elimine el directorio privado de preparación.
La recuperación rechaza ediciones
externas o una escritura interrumpida cuya propiedad no pueda establecerse. Detén los consumidores
del código fuente antes de la recuperación; un tiempo de espera agotado no es prueba de que un escritor anterior se haya detenido.

Para un stack del árbol de trabajo detenido intencionadamente, confirma primero que su última
detención conservó la infraestructura. Obtén una nueva revisión de inicio sobre ese estado
detenido y luego pasa su resumen criptográfico al observador del SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

El observador compila el SDK y solicita un inicio para esa detención. Las primeras
generaciones confirmadas de la aplicación establecen los recibos del SDK. Si la respuesta se
pierde, inspecciona el estado reportado antes de volver a intentarlo. Las aplicaciones que gestionan
su propio HMR (`watch: false`) se reportan por separado. Añade `--no-watch` para
un único inicio revisado.

`omnitron --json sdk status` reporta el origen activo y el recuento de importaciones verificadas.
Añade `--stack dev` para comprobar los recibos existentes frente a las generaciones actuales
del propietario.
Después de detener las aplicaciones que usan el SDK de desarrollo, elige el comando que coincida con la distribución en el archivo de bloqueo del proyecto.

| Distribución del proyecto | Regreso desde desarrollo | Verificación |
| --- | --- | --- |
| Paquetes npm | `omnitron sdk registry` | Las versiones instaladas y los hashes SHA-512 coinciden con el archivo de bloqueo congelado del registro. |
| Archivos SDK confirmados en Git | `omnitron sdk vendored` | Los blobs Git de los archivos, los hashes del archivo de bloqueo, los archivos de paquete instalados y las dependencias transitivas del framework coinciden. |

Establece `omnitron.release.frameworkInput` en el manifiesto del paquete raíz en `"registry"` o `"vendored"` para exigir esa entrada en las compilaciones de lanzamiento. Para un lanzamiento con dependencias integradas (vendored), proporciona la revisión completa del framework con `--omni-commit` y el repositorio fuente para su reproducción. El compilador comprueba los archivos antes de instalar el proyecto. Usa `omnitron sdk recover` si se interrumpió un cambio de distribución.

## Recompilación de un artefacto {#rebuilding-an-artifact}

Una compilación dirigida resuelve los mismos nombres de stack que el demonio. Lee
`omnitron.stacks.json` desde el directorio registrado en la copia de trabajo limpia,
y luego aplica las declaraciones del archivo del ecosistema con precedencia en caso de colisiones
de nombres. La selección de artefactos, los programas de migración de base de datos y los archivos
estáticos del gateway utilizan ese mapa resuelto. Un archivo de stacks no válido detiene la compilación.

Registra el directorio que contiene la configuración del ecosistema. El compilador
clona todo el repositorio en el commit seleccionado y lee esta configuración
desde su ruta registrada. A partir de ahí, busca el `pnpm-lock.yaml` confirmado en Git más cercano
hasta la raíz del repositorio. El directorio de ese archivo de bloqueo controla
la instalación de dependencias, las compilaciones del espacio de trabajo y las puertas de validación. Una configuración anidada puede
compartir el archivo de bloqueo del monorrepositorio. El manifiesto registra su ruta relativa en
`project.directory`.

Declara `@omnitron-dev/titan` como dependencia en tiempo de ejecución de cada aplicación
de arranque. Durante el empaquetado, el compilador resuelve su punto de entrada público
dentro del grafo de la aplicación instalada. Una dependencia de Titan proporcionada únicamente por un
espacio de trabajo padre falla esta comprobación antes de escribir ningún archivo.

Compila a partir de commits limpios del proyecto y del framework con los archivos de bloqueo confirmados en Git y
su gestor de paquetes fijado. La marca de tiempo de compilación en un paquete limpio del framework es
la hora del commit; el registro del lanzamiento guarda cuándo se ejecutó realmente la compilación. Una exportación
del código fuente sin metadatos de Git puede proporcionar `SOURCE_DATE_EPOCH` en segundos Unix enteros
para la marca de compilación. CI compara el SHA-256 de dos archivos compilados y empaquetados de forma
independiente y verifica que cambiar el contenido del archivo o el permiso de ejecución
cambia el hash.

Hashes de archivo iguales identifican los bytes entregados. Por sí solos no identifican
un proceso en ejecución, ni prueban que las dependencias nativas compiladas para macOS se ejecutarán en
Linux. Usa el recibo de lanzamiento y el entorno de ejecución del destino al comprobar un stack.

### Elegir almacenamiento de compilación {#choose-build-storage}

El compilador nativo, el catálogo de lanzamientos, la inspección de artefactos y la depuración utilizan el
mismo `OMNITRON_RELEASES_DIR`. Sin él, los lanzamientos residen en
`$OMNITRON_HOME/releases` (por defecto: `~/.omnitron/releases`). Establece esta variable en
el entorno tanto del controlador como de la CLI para ubicar las copias de código fuente,
las dependencias de compilación instaladas, los registros y los artefactos en un disco dedicado.

Crea primero los directorios en un disco de compilación montado. Por ejemplo:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

El directorio de lanzamientos debe ser absoluto y existir previamente. Un disco no disponible
hace que la operación falle; Omnitron no crea una ruta de montaje de reemplazo ni recurre
al disco del sistema. Las salidas temporales de compilación usan un directorio privado único
bajo la raíz temporal del sistema operativo (`TMPDIR` en macOS/Linux, `TEMP`/`TMP` en Windows).
Cada proceso hijo recibe ese directorio privado; la finalización normal, el fallo y
la cancelación lo eliminan. La terminación abrupta del proceso de compilación puede dejar
datos temporales atrás. Mantén corta la ruta raíz temporal cuando las pruebas creen sockets
Unix. `--keep-source` conserva las copias del código fuente, pero no los archivos temporales.

La selección del almacenamiento pertenece al host. Las anulaciones de entorno por compilación no pueden
cambiar estas rutas. Cambiar el directorio no migra un catálogo existente:
conserva sus artefactos y registros, y coordina cualquier reubicación con
las compilaciones y los despliegues activos. Un controlador en ejecución debe recibir la misma
configuración a través de su activación normal y revisada.

### Cualificar una copia de trabajo independiente {#qualify-a-separate-working-copy}

Instala las dependencias en cada copia de trabajo usando el objetivo de Node y la versión de pnpm
fijados por el proyecto. Mantén `verifyDepsBeforeRun: error`. Un enlace simbólico al directorio
`node_modules` completo de otra copia de trabajo también reutiliza el estado del espacio de trabajo y los enlaces
de esa copia; los archivos de bloqueo coincidentes por sí solos no la convierten en la instalación de esta copia de trabajo.
Comparte en su lugar el [almacén direccionable por contenido](https://pnpm.io/symlinked-node-modules-structure)
del gestor de paquetes. En una copia de trabajo limpia, ejecuta normalmente las comprobaciones declaradas del proyecto:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Usa `--offline` para la instalación cuando el almacén ya contenga todos los paquetes
requeridos. Un paquete faltante constituye un requisito previo fallido. Mantén intactos el archivo de bloqueo,
las comprobaciones de integridad de archivos y los scripts de compilación permitidos. Ejecutar directamente un binario
de prueba subyacente puede ayudar a diagnosticar un fallo, pero no demuestra que el punto de entrada
normal del gestor de paquetes haya pasado. Las dependencias nativas deben coincidir con el
Node, sistema operativo y arquitectura seleccionados.

Las comprobaciones sobre la copia de trabajo cubren los archivos presentes durante esa ejecución. Para un lanzamiento,
confirma en Git el código fuente previsto y usa el compilador existente. Este crea clones nuevos,
instala desde el archivo de bloqueo congelado y registra las puertas de validación y los artefactos declarados.
Para archivos del framework integrados (vendored), proporciona su revisión fuente completa y un repositorio
local que la contenga; el compilador reproduce y verifica sus bytes.
La reproducción ejecuta el `pnpm run build` declarado del framework, incluidos todos los pasos
auxiliares de generación o declaración, con las lecturas de caché de Turbo deshabilitadas. No
sustituye una lista parcial de tareas. El resultado debe coincidir con el SHA-512 de cada archivo
confirmado en Git antes de que se ejecute la instalación de la aplicación o las puertas de validación.
Un repositorio Git local es una fuente admitida y no requiere hacer push.

Las compilaciones actuales de paquetes del SDK resuelven el compilador desde el archivo de bloqueo del espacio de trabajo. Para
un SDK histórico, mantén las herramientas de compilación requeridas por esa revisión en el `PATH` del
compilador aislado. Si sus scripts de compilación llaman a `npx`, incluye la CLI de npm empaquetada
con la distribución de Node.js fijada. Ejecuta la compilación declarada del paquete en la
misma imagen, con el mismo `PATH` y política de red, antes de cualificar el lanzamiento
completo. El recibo de la compilación completa identifica los artefactos resultantes.

Un directorio de controlador aislado mantiene los registros y la salida de cualificación fuera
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
monorrepositorio. Declara las puertas de validación mediante `omnitron.release.gates` en el
`package.json` del espacio de trabajo o en su `scripts/gates.mjs` existente, nunca en ambos. Sin ninguno de los dos,
el manifiesto registra `not-run`; un artefacto no es evidencia de que las pruebas hayan pasado.
`OMNITRON_HOME` aísla el estado del controlador, no las bases de datos de prueba, los puertos de aplicación
ni los servicios externos. Configúralos por separado para las comprobaciones del proyecto.

### Conservar la semántica de resolución del gestor de paquetes {#keep-package-manager-resolution-semantics}

Una versión verificada conserva el grafo de dependencias de producción instalado a partir de su lockfile congelado. La reutilización de compilaciones calcula el hash de las reglas de sobrescritura efectivas de pnpm, su orden y el contenido de los archivos locales de sobrescritura. Por lo tanto, los archivos calificados por versión, los alias, los selectores específicos de padre y las eliminaciones de dependencias participan en la misma identidad de compilación sin convertirse a las reglas de otro gestor de paquetes. Cambiar los bytes de un archivo en la misma ruta invalida la reutilización; un checkout idéntico en otra ruta temporal no lo hace. Los archivos locales de sobrescritura deben permanecer dentro del espacio de trabajo seleccionado y conservar sus bytes verificados.

Un paquete fuente instalable con npm es un resultado diferente. Sus formas de sobrescritura admitidas son más limitadas. En particular, `parent>child` de pnpm apunta a un hijo inmediato, mientras que una sobrescritura anidada de npm también afecta a descendientes más profundos. Omnitron rechaza una conversión no admitida en lugar de ampliar su efecto. Los archivos locales calificados por versión también requieren la ruta de versión verificada:

```bash
omnitron release build <project>
```

Esto empaqueta el grafo instalado verificado para el destino seleccionado. No relaja las comprobaciones de origen, lockfile, archivo ni admisión en tiempo de ejecución. Consulta la [semántica nativa de overrides de pnpm](https://pnpm.io/settings/dependency-resolution#overrides) y la [semántica de overrides de paquetes de npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Mantener la identidad del repositorio separada de las credenciales {#keep-repository-identity-separate-from-credentials}

Las direcciones de repositorio pasan a formar parte de la procedencia pública de compilación en la CLI, Console y los manifiestos exportados. Utiliza un asistente de credenciales de Git o un agente SSH para la autenticación. Las compilaciones de versiones rechazan las URL remotas que contienen información de usuario HTTP, contraseñas, parámetros de consulta o fragmentos antes de clonar o registrar esas direcciones. Los nombres de usuario SSH habituales y las rutas de repositorio locales siguen siendo compatibles.

Un manifiesto existente inseguro o mal formado se notifica como **manifiesto no válido**, con un motivo de rechazo seguro; no se presenta como una compilación sin terminar. El catálogo retiene sus metadatos sin procesar, incluidos los manifiestos de productor incrustados. La admisión comprueba las mismas identidades sin modificar sus bytes fijados. Restaura un manifiesto original verificado o crea una nueva versión con un remoto sin credenciales; editar un manifiesto seleccionado invalida su resumen criptográfico (digest).

### Operaciones independientes por proyecto {#independent-project-operations}

Un equipo de proyecto puede enviar una compilación del controlador desde la CLI o desde **Versiones → Compilar** en Console. Ambos envían la solicitud al mismo servicio Netron. El ID de trabajo devuelto identifica la tarea entre clientes. Al cerrar el cliente, el trabajo permanece bajo la supervisión del controlador.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Ejecuta `omnitron --json release preflight` para inspeccionar las herramientas instaladas, las ranuras de compilación y la compatibilidad con publicación. El cuadro de diálogo de compilación de Console lee las mismas capacidades y respeta los controladores más antiguos con un único compilador exclusivo. Distintos proyectos pueden compilarse simultáneamente. Un envío duplicado se rechaza indicando el ID de trabajo existente. Usa ese ID para seguir o cancelar el trabajo. De forma predeterminada, el controlador inicia hasta dos compilaciones, o una en un compilador con una sola CPU. Configura `releaseBuildConcurrency` en la configuración de la instancia para ajustarla a la capacidad de CPU, memoria, disco y servicios de prueba. Los proyectos adicionales esperan en orden de envío. Cancelar un trabajo en cola lo elimina antes de su instalación o ejecución. Cada trabajo en ejecución tiene su propio directorio de origen, registros, grupos de procesos y señal de cancelación.

Los trabajos en cola y en ejecución aparecen en la vista **Versiones** del proyecto. El espacio de trabajo global muestra los trabajos activos de todos los proyectos. Los operadores pueden cancelar un trabajo. Los observadores pueden inspeccionar su progreso. Las sobrescrituras de entorno requieren acceso de administrador. El historial de trabajos conserva los nombres de las variables de entorno y omite sus valores. Tras un reinicio del controlador, un manifiesto final recupera el resultado. Un trabajo incompleto se identifica como interrumpido y queda disponible para su inspección. Usa un nuevo envío para reintentarlo.

#### Desplegar una versión calificada {#deploy-a-qualified-release}

Compila en una máquina que coincida con el destino de ejecución, incluidos el ejecutable de Node, la ABI y libc. El punto de entrada en primer plano `release build` admite compiladores de CI aislados sin un controlador en funcionamiento. Un almacén de versiones compartido compatible con S3 y configurado transporta las versiones calificadas entre un compilador y un controlador. El índice se publica después de que hayan llegado todos los bytes. Los escritores actuales direccionan cada carga útil por SHA-256 y confirman un índice de formato 2 mediante un PUT condicional de S3. Los publicadores concurrentes con compilaciones diferentes bajo el mismo ID no pueden sobrescribir la carga útil ganadora. Las mediciones concurrentes de la misma compilación se fusionan contra el índice actual. Los lectores verifican cada carga útil y el manifiesto antes de instalar la versión.

Actualiza los controladores que publican o descargan desde un almacén compartido antes de habilitar las escrituras de formato 2. Los lectores actuales también aceptan el formato 1. Un índice heredado sin cambios permanece en formato 1. Actualizar su contenido o ejecutar una reparación publica una instantánea verificada en formato 2. Las aplicaciones ya instaladas usan su selección local. El endpoint S3 debe admitir operaciones PUT condicionales y ETags fuertes.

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

**Versiones → Compilar una versión** ofrece **Publicar compilación verificada en el almacén compartido** cuando el controlador anuncia un destino configurado. Ambos clientes envían el mismo trabajo. La publicación comienza después de superar todas las puertas de verificación y compilar los artefactos solicitados. El recibo final incluye el SHA-256 del índice. Si un controlador pierde la respuesta, inspecciona el trabajo y usa `release push <id>` para reconciliar la compilación completada. Un compilador aislado aún puede ejecutar una compilación en primer plano y publicar su directorio verificado con `release push` desde una máquina configurada.

**Versiones → Desplegar** y el cuadro de diálogo de versión del stack aceptan una selección del catálogo o un ID de versión exacto. La comprobación inicial es de solo lectura. **Obtener y verificar** transfiere una versión faltante al catálogo del controlador y repite la admisión de destino. La preparación también deja listos los archivos instalados para un stack local. Los operadores en diferentes stacks que solicitan la misma versión faltante comparten la descarga. Un directorio local incompleto permanece intacto para su investigación. Un comando explícito `stack start --release` puede descargar directamente desde el almacén configurado. La reanudación automática utiliza la selección instalada.

Durante un inicio, la CLI interactiva y Console muestran las observaciones cambiantes de nodos y aplicaciones para el proyecto, el stack y la versión seleccionados. El cuadro de diálogo puede abrir el stack mientras la ejecución continúa. Una transferencia completada o un flujo de progreso no disponible no da por concluido el inicio. Después del despliegue, inspecciona los recibos de lanzamiento y la disponibilidad de la aplicación. La reversión (rollback) utiliza la versión verificada anterior mediante las mismas operaciones de admisión e inicio. Comprueba la compatibilidad de la base de datos y conserva un punto de recuperación específico del stack cuando una migración modifica datos persistidos.

Las ranuras de compilación y los arrendamientos (leases) de despliegue protegen recursos distintos. En nodos disjuntos, los proyectos se despliegan de forma independiente. Los despliegues inmutables esperan hasta cinco minutos por un escritor identificado en un nodo compartido. Configura `settings.deploymentLeaseWaitSeconds` entre 0 y 1800 en la declaración del stack. Cero informa la contención de inmediato. `stack progress` y la vista de despliegue de Console muestran el nodo ocupado y el stack que lo retiene. Otros nodos adquiridos se liberan mientras se espera. Una nueva comprobación de admisión precede a la primera mutación tras la contención. Un comando remoto sin resolver requiere inspección. Todos los nodos de destino deben estar accesibles para adquirir sus arrendamientos en un despliegue inmutable.

El diseño del plano de control describe los límites de propiedad y los escenarios de fallo para hosts compartidos. [Auditoría y diseño de despliegue multiproyecto](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Inspeccionar la procedencia de las migraciones {#inspect-migration-provenance}

Un artefacto de aplicación registra su paquete Git propietario en `artifacts[].packageSource`. El mapa `migrations` identifica los archivos de migración rastreados; `migrationPrograms` identifica los módulos de entrada declarados explícitamente, incluidos los registros cuyos nombres de archivo no contienen `migrations`.

Cada entrada declarada registra la ruta de origen, el blob de Git y el SHA-256, además de la ruta compilada y el SHA-256 del cierre (closure) empaquetado real. El compilador utiliza la misma propiedad de base de datos y las mismas sobrescrituras de stack que el despliegue. Con `--for <stack>`, registra las declaraciones de ese stack. Sin un stack seleccionado, combina los stacks configurados y rechaza los enlaces en conflicto. Verifica archivos físicos y bytes de origen confirmados sin evaluar código de aplicación ni de migración.

La procedencia del programa no demuestra qué migraciones se ejecutaron en una base de datos, ni inventaría cada archivo de origen importado. Un registro puede cambiar al añadir una migración; su huella digital es independiente del mapa inmutable de archivos de migración. El ejecutor compartido de Kysera sigue siendo responsable de comparar los cuerpos de migración aplicados con el historial de la base de datos. Las aplicaciones importadas conservan los registros del productor. La ausencia de registros en un artefacto más antiguo significa **desconocido**, y un mapa de archivos de migración vacío no demuestra la ausencia de programas de migración.

### Inspeccionar un archivo sin ejecutarlo {#inspect-an-archive-without-running-it}

Utiliza el punto de entrada público `@omnitron-dev/omnitron/release-archive` cuando las herramientas necesiten inspeccionar módulos compilados, binarios nativos o recursos estáticos sin conexión:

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

Obtén `trustedManifestSha256` de la selección de versión revisada, de forma independiente al almacén inspeccionado. El resultado incluye el artefacto consumidor, su productor y destino originales, el cierre (closure) verificado y el tamaño y SHA-256 de cada archivo solicitado. El almacén predeterminado puede sobrescribirse con `releasesRoot`.

La inspección reutiliza la carga de la versión, la extracción acotada y la verificación completa del cierre (closure). Acepta un destino distinto al de la máquina de inspección y nunca importa código de la aplicación, inicia un propietario ni registra una instalación. Los archivos solicitados deben ser miembros regulares físicos. El cálculo del hash se realiza por flujo (streaming); `includeContents` permite incluir como máximo 4 MiB por archivo y 16 MiB por solicitud. Puede haber hasta 64 archivos solicitados, además de la entrada de lanzamiento. Las copias temporales privadas se eliminan tanto en caso de éxito como de fallo. Siguen aplicándose los límites de recursos existentes del verificador de árbol completo.

Esto demuestra la integridad frente al manifiesto de confianza, no el permiso de despliegue, la superación de puertas de versión, el comportamiento de la aplicación ni la seguridad de las migraciones. Se rechaza cualquier archivo heredado que no registre un lanzamiento compilado, un cierre o un destino. El cargador compartido verifica todos los archivos de la versión seleccionada, por lo que un artefacto hermano ausente o corrupto también provoca el rechazo de la inspección.

### Coincidir con el destino de ejecución {#match-the-execution-target}

Un archivo de aplicación verificado contiene su código compilado, sus dependencias de producción,
los paquetes opcionales instalados y las dependencias peer resueltas. Compílalo con el sistema operativo,
la arquitectura, el binario de Node y la libc de destino. `omnitron release show <release>` y
**Releases → Built with** muestran el destino. Los manifiestos más antiguos muestran *Target not
recorded*. La salida JSON también incluye el digest del ejecutable de Node.

La aplicación es dueña de su SDK completo y de su adaptador de arranque (bootstrap). Tanto la instalación local como la remota
preservan el mismo grafo de dependencias archivado: los bytes de los paquetes, las dependencias peer,
las dependencias opcionales y las identidades de los módulos siguen siendo los admitidos por la compilación.
Un propietario actualizado de forma independiente proporciona la supervisión de procesos y el ejecutable exacto de Node;
no reemplaza los paquetes de Titan ni de Omnitron de la aplicación.
El commit del SDK de la aplicación y el commit del propietario son identidades independientes y pueden diferir.

Ambas rutas utilizan la misma extracción acotada de archivos y verificación de cierre.
Antes de la ejecución, verifican el digest y el tamaño del archivo, el punto de entrada de lanzamiento compilado,
el grafo de paquetes privados, la carga útil completa, el destino y las opciones de Node permitidas. La entrega
verificada se ejecuta sin conexión, sin instalar dependencias ni volver a vincular el grafo.
Una discrepancia rechaza la operación indicando su causa; vuelve a compilar para el destino requerido
o repara la entrada declarada en lugar de modificar un archivo instalado.

La admisión remota y la entrega verificada utilizan la misma sonda autenticada del propietario nativo.
Esta verifica el supervisor registrado, el proceso activo, el entorno de ejecución sellado y el
protocolo privado de ejecución residente 1 de Netron. La sonda mide el destino con
el ejecutable real de Node del propietario, independientemente del controlador y del shell de inicio de sesión
SSH. La admisión compara la plataforma, la arquitectura, la versión de Node, la ABI nativa,
el SHA-256 del ejecutable y la libc con el productor de cada artefacto. Un commit coincidente del framework
no puede sustituir esta evidencia; distintos commits del framework son válidos.

El backend receptor proporciona el extractor desde su entorno de ejecución atestiguado; el
propietario proporciona el enlace de ejecución. El ID del propietario, el PID y la época del controlador se
comprueban antes de la entrega, el registro y el inicio.
Un protocolo desconocido, un daemon acoplado o una concesión modificada rechazan la operación.
Estas comprobaciones preservan los requisitos existentes de rol y aislamiento de destinatario (recipient-fencing);
no constituyen una transacción entre nodos. Un propietario más antiguo puede ejecutar el SDK compatible propio
de su aplicación sin reclamar capacidades más recientes de recibo de lanzamiento.

La configuración opcional `NODE_OPTIONS=--max-old-space-size=<MiB>` debe coincidir con el
valor registrado en el archivo. No se pueden atestiguar rutas de módulos adicionales, cargadores ni precargas.
Tras el inicio, el propietario verifica el punto de entrada de la aplicación, el entorno de ejecución y el
árbol de archivos instalado. El recibo de lanzamiento permite a la CLI y a Console distinguir el historial de entregas
de la versión que un proceso está ejecutando realmente.

### Interpretar un inicio remoto tras una respuesta perdida {#remote-start-evidence}

Una conexión interrumpida deja dos preguntas independientes. ¿Inició el nodo receptor la aplicación? ¿Puede el controlador confirmar qué versión está en ejecución? Comprueba el recibo de lanzamiento del receptor, el recuento de aplicaciones en línea y el estado de salud de la aplicación antes de repetir un inicio.

**Disponible en 0.4.16.** El controlador puede leer el diagnóstico acotado del receptor después de que se pierda una respuesta SSH. Distingue entre un resultado pendiente, un tiempo de espera agotado, una conexión perdida con el daemon y una configuración modificada. Un inicio parcial puede incluir el número de aplicaciones en línea. La salida sin procesar de la CLI permanece en el nodo receptor. [Implementación](https://github.com/omnitron-dev/omni/commit/bc75156d7ab224a21a0b126370b38d207a3a7e07)

En la misma revisión de código fuente, el aprovisionamiento puede esperar hasta dos minutos cuando las únicas comprobaciones pendientes son las primeras sondas de salud de Docker. Verifica las mismas identidades de contenedor y el resultado completo del aprovisionamiento antes de la instalación de la aplicación. [Cambio en el aprovisionamiento](https://github.com/omnitron-dev/omni/commit/f7966e3b)

### Fijar un stack local {#pin-a-local-stack}

Un stack local puede mantener el código de su aplicación separado de la copia de trabajo del desarrollador.
Su versión seleccionada identifica el archivo y el manifiesto utilizados para futuros inicios.
La configuración del proyecto registrado sigue proporcionando sus directorios de trabajo,
entorno, ubicaciones de datos e infraestructura. Un stack que nunca ha seleccionado
una versión continúa iniciándose desde su árbol de trabajo.

La admisión compara las entradas de código fuente de la configuración con el commit de la versión.
Las importaciones relativas pueden alcanzar configuraciones hermanas o archivos compartidos en cualquier lugar del
mismo repositorio; esos archivos y los directorios de configuración incluidos participan
en la comprobación. Un enlace simbólico utilizado y su destino resuelto participan ambos:
cambiar solo el enlace no puede seleccionar silenciosamente otra configuración con bytes actuales
idénticos. Cada enlace utilizado debe estar rastreado, incluidos los enlaces en rutas de directorios;
su destino resuelto debe permanecer dentro del mismo repositorio y no puede ser una entrada de código fuente
ignorada. Las mismas reglas cubren los enlaces utilizados por los archivos de configuración incluidos.
Los enlaces no rastreados o que escapan del repositorio, los destinos ignorados, el código importado fuera del repositorio
y el código fuente dentro de un submódulo de Git sin su propio enlace verificado rechazan la admisión.

Un error en el inventario de entradas detiene la preparación; no reduce silenciosamente el conjunto de
archivos comprobados. Los archivos de tiempo de ejecución ignorados habituales, como los secretos locales de máquina leídos
explícitamente por la configuración, siguen siendo entradas de tiempo de ejecución cuyos bytes no se verifican
frente al commit de la versión. Esta excepción no hace admisible el código importado ignorado ni
el destino ignorado de un enlace simbólico utilizado. Un recibo de código fuente no atestigua cada
archivo o servicio externo que el código de configuración de confianza pueda leer.

1. Compila la versión del proyecto para el destino de ejecución local. Cada aplicación
   necesita un punto de entrada empaquetado y un grafo completo de dependencias de producción. Las aplicaciones
   bootstrap deben resolver su propio adaptador compatible de Titan y Omnitron. De forma predeterminada,
   el bootstrap empaquetado es `dist/bootstrap.js`. Establece `releaseEntry` en la aplicación
   para seleccionar un archivo JavaScript compilado diferente dentro de su paquete.
2. Ejecuta `omnitron --json stack prepare-release <project> <stack> <release>`.
   La preparación verifica los archivos y los deja preparados en un directorio privado.
   Puede ejecutarse mientras el stack atiende tráfico. Una preparación exitosa puede
   informar `prepared: true`, `ok: false`, `state: "requires-stop"`. Los archivos
   están listos, pero las aplicaciones activas aún utilizan el código anterior.
   Para un stack local de propiedad independiente, `declarations: "refresh-required"`
   significa que el controlador necesita las declaraciones de este candidato específico antes
   de poder revisar la preservación. Un administrador ejecuta
   `omnitron topology refresh <project> <stack> --release <release>` mientras el
   despliegue actual atiende tráfico. Inspecciona cualquier fallo de captura por aplicación.
   Comprueba la admisión de nuevo y ejecuta `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run` para revisar los recursos reales antes de
   programar la detención. Una ubicación que requiera una detención seguirá informando ese estado.
3. Registra la selección actual desde `omnitron --json stack status <project> <stack>`
   y acuerda una ventana de mantenimiento de aplicaciones. Para mantener en ejecución las bases de datos y otros
   contenedores del stack, revisa
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` y luego
   ejecuta el mismo modo con `--review <digest>`. Esto detiene las aplicaciones,
   deshabilita la reanudación automática y preserva la propiedad de la infraestructura y la
   versión seleccionada. Confirma cada recibo de detención antes de continuar. Omite
   `--keep-infrastructure` solo cuando el plan revisado incluya la eliminación de contenedores.
   Mantén disponible la versión anterior o el árbol de trabajo para la recuperación.
4. Ejecuta `omnitron stack start <project> <stack> --release <release>`. Verifica
   la disponibilidad de la aplicación y las comprobaciones de salud específicas del código fuente. Un inicio posterior
   simple, incluida la recuperación del controlador, selecciona el mismo manifiesto. Las recargas del
   proyecto preservan la entrada física de la versión.

El controlador almacena el ID seleccionado y el SHA-256 del manifiesto en SQLite. El propietario
mantiene las aplicaciones aisladas (fenced) mientras cambian sus definiciones. Si el propietario pierde
una confirmación durante el cambio, inspecciona el stack antes de emitir un inicio explícito
para finalizar la operación. Los contenidos de la versión modificados o faltantes bloquean el lanzamiento.

Antes de probar la recuperación ante fallos del controlador, comprueba que
`execution.recovery.status` sea `ready` para la nueva generación. Detener o
iniciar una aplicación invalida el certificado anterior. Un fallo antes
del siguiente certificado deja al propietario residente sirviendo sus aplicaciones y
al supervisor esperando la reconciliación. Consulta [Recuperación tras un fallo del backend](./backend-handoff.md#recovery-after-a-backend-crash).

Para revertir (rollback), confirma que las aplicaciones afectadas se hayan detenido y ejecuta el mismo
comando de inicio con el ID de versión anterior. Si el origen original era el
árbol de trabajo, usa `omnitron stack start <project> <stack> --working-tree`.
La elección afecta a los reinicios posteriores. Las migraciones de bases de datos, las escrituras externas y
los eventos que llegaron durante el tiempo de inactividad necesitan su propio plan de compatibilidad y recuperación.
Una reversión de código no restaura esos datos.

Una fijación local requiere un propietario de ejecución independiente conectado en macOS o Linux
y el digest del ejecutable de Node registrado en tiempo de compilación. Una asignación propiedad de otro controlador
toma su versión de ese controlador. Una puerta de enlace (gateway) local que sirve un directorio estático
mutable del árbol de trabajo no puede usar esta selección de versión. Una aplicación
que dependa de un script o enlace simbólico fuera del archivo debe empaquetar esa dependencia
antes de poder fijarse.

### Cambiar las aplicaciones de un stack local {#changing-a-local-stacks-applications}

Use la misma preparación de lanzamiento, detención revisada e inicio explícito cuando un stack local agregue o elimine aplicaciones. Un stack de desarrollo no fijado utiliza el mismo contrato de propietario con su configuración registrada. El propietario debe anunciar `stoppedStackReconciliation@1`. El comando `stack prepare-release` de la CLI y la admisión de lanzamientos de Console muestran qué registros retenidos se retirarán. Un propietario más antiguo informa la actualización de propietario requerida antes de que cambie el lanzamiento seleccionado.

1. Conserve la configuración anterior, el lanzamiento y el plan de recuperación de datos. Prepare la nueva configuración y el nuevo lanzamiento, incluidos los archivos completos de productor para cualquier aplicación importada. El hash del script de un worker compartido por sí solo no fija el SDK que importa.
2. Revise y complete la detención de **todo el stack anterior**. Su inventario retenido incluye aplicaciones ya eliminadas de la configuración objetivo. Use `--keep-infrastructure` cuando sus bases de datos y otros contenedores deban permanecer.
3. Inicie el nuevo lanzamiento explícitamente. El propietario verifica las generaciones detenidas exactas, descarta las vigilancias de código fuente obsoletas, actualiza las definiciones retenidas y retira los registros fuera del grafo objetivo. Luego admite el inicio normal ordenado por dependencias. Los registros, artefactos e infraestructura se preservan.
4. Verifique el lanzamiento observado y el estado de salud de cada aplicación. Después de una interrupción del controlador, inspeccione el estado real del propietario y reintente explícitamente el inicio seleccionado. La recuperación en frío lee la misma selección de SQLite. El arranque y la reanudación automática nunca eliminan aplicaciones retenidas por sí solos.

Para revertir, detenga el stack actual, restaure la configuración anterior y seleccione explícitamente su lanzamiento previo. Los registros retirados previamente se crean a partir de esos artefactos sellados originales. Un plan obsoleto, una salida de proceso no confirmada, una operación sin finalizar o una escritura duradera fallida bloquean la transición; no se trata como una eliminación exitosa.

Un stack de desarrollo separado puede entonces proporcionar HMR mientras un stack de servicios compartidos mantiene su grafo de productor sellado. Dividir un stack mixto existente sigue requiriendo una detención revisada de todas las aplicaciones que pertenecen a ese stack anterior. Esto no proporciona una detención pública persistente por aplicación ni selección de origen por aplicación, y no hace seguro un cambio completo del stack sin revisar los servicios compartidos a los que afecta.

### Modo de desarrollo y un lanzamiento seleccionado {#development-mode-and-a-selected-release}

Un stack local puede ejecutar su árbol de trabajo registrado o un lanzamiento seleccionado. Un host local, una copia de trabajo del proyecto usada como `cwd` y `watch: true` no implican que el código en ejecución provenga de esa copia de trabajo. Inspeccione la identidad de lanzamiento observada y el punto de entrada de cada aplicación. Un servidor web estático empaquetado no ejecuta Vite ni proporciona HMR; editar la copia de trabajo no puede actualizar ese servidor.

La selección persistente actual se aplica a **todo el stack**. `stack start --working-tree` cambia los inicios posteriores para todas sus aplicaciones y requiere una detención revisada de ese stack. `project reread` preserva un lanzamiento seleccionado. Actualmente no existe un cambio duradero por aplicación entre el código del árbol de trabajo y el código de un lanzamiento. No reemplace una carga útil instalada ni redefina de forma privada una entrada de propietario para simular uno: eso omite la selección y puede perderse en la recuperación.

Una transición confiable por aplicación requiere la misma selección de origen persistida en el inicio, la relectura y los diagnósticos, junto con una transición de propietario limitada a las aplicaciones seleccionadas. Debe preservar otras identidades de proceso, sobrevivir a una interrupción del controlador y conservar el origen anterior para la reversión. Hasta que ese contrato esté implementado y calificado, un stack que contenga servicios científicos o de producción compartidos no debe cambiarse a modo de desarrollo como una corrección de frontend.

### Usar una aplicación de otro proyecto {#use-an-application-from-another-project}

Un consumidor puede fijar una aplicación de un lanzamiento productor compilado de forma independiente. El lanzamiento productor ya debe existir en el almacén de lanzamientos del controlador. Obtenga su ID y su `manifestSha256` exacto con `omnitron --json release show <release-id>`; Console muestra el mismo resumen en **Lanzamientos → Compilado con → SHA-256 del manifiesto**. Registre ambos valores en la configuración del consumidor:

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

Compile el consumidor mediante el comando habitual `omnitron release build`. Este verifica las compuertas de validación del productor, el tamaño y el resumen del archivo, la entrada congelada, el origen del paquete y el destino de ejecución. Un archivo antiguo sin esos registros no se puede importar. Un alias de consumidor cambia el nombre de la aplicación en su stack; no recompila el archivo ni reemplaza el SDK del productor. El consumidor transporta los bytes exactos del manifiesto del productor y su archivo, por lo que sigue siendo autónomo si el lanzamiento productor independiente se elimina posteriormente del almacén. Las importaciones anidadas preservan cada referencia de productor y sus resultados independientes de compuertas.

En **Lanzamientos → Artefactos**, expanda el origen de una aplicación para ver su repositorio y commit de productor, commit del SDK, destino y cadena de manifiestos. La salida de texto y JSON de la CLI muestran el mismo origen por aplicación. Los campos de origen de nivel superior del consumidor siguen describiendo su propia compilación. Estas son entradas de compilación registradas; las observaciones de inicio actuales permanecen en **Estado de despliegue**.

Las aplicaciones importadas utilizan actualmente la instalación de lanzamiento **local** verificada. Prepare y seleccione el lanzamiento consumidor como se describió anteriormente. El ejecutable de Node, la ABI y la plataforma del productor deben coincidir con el propietario de ejecución local, y su propio adaptador y dependencias deben permanecer dentro del archivo. Su directorio de trabajo predeterminado es el paquete instalado. Un `cwd` explícito puede nombrar datos mutables externos, pero no debe reintroducir código de ejecución ni dependencias de una copia de trabajo de desarrollo. Una entrada `releaseFrom` tampoco puede sobrescribir `bootstrap`, `script`, `releaseEntry`, `releaseRoot` ni habilitar un observador.

La preparación verifica el código sin ejecutar el arranque del productor. Los detalles de requisitos previos y topología permanecen desconocidos hasta que su declaración esté disponible a través del ciclo de vida normal de la aplicación; una importación sin resolver se informa explícitamente. Al reemplazar un lanzamiento seleccionado, las comprobaciones de migración comparan el paquete productor real y sus archivos de migración existentes. La falta de procedencia previa o cambios en migraciones aplicadas bloquean la actualización.

El despliegue remoto de una aplicación importada se rechaza antes de realizar cambios de aprovisionamiento o registro. Requiere declaraciones de despliegue capturadas por el productor y un propietario remoto compatible; una importación local no otorga esas capacidades. Los propietarios locales más antiguos pueden ejecutar el paquete verificado sin informar un recibo de inicio. El lanzamiento seleccionado y los archivos inspeccionados siguen siendo evidencia útil, pero ninguno se presenta como una identidad de proceso actual confirmada.

### Montar un artefacto de lanzamiento en un servicio Docker local {#mount-a-release-artifact-in-a-local-docker-service}

Use `infrastructure.artifactVolumes` cuando un servicio como una puerta de enlace necesite archivos incluidos en un artefacto de aplicación. Por ejemplo, una puerta de enlace puede servir el directorio `dist/public` de una aplicación fijada llamada `web`:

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

Declare `web` en `apps`. Establezca `enabled: false` cuando la puerta de enlace sirva sus archivos y el stack no deba iniciar ningún proceso web. El compilador de lanzamientos incluye el artefacto referenciado, verifica la declaración de montaje y registra cualquier programa de migración declarado. Compilar el primer lanzamiento consumidor no requiere ningún stack en ejecución ni una instalación de consumidor existente.

Antes de iniciar el stack, prepare y seleccione el lanzamiento consumidor. Omnitron verifica la carga útil instalada y monta su directorio de solo lectura en `target`. El diagnóstico del stack en la CLI y Console nombra la aplicación, el servicio y el destino que aún esperan selección. La topología puede mostrar el servicio declarado antes de que se instale su artefacto.

### Leer el origen de la aplicación en ejecución {#read-the-executing-applications-origin}

Una aplicación empaquetada puede usar el punto de entrada público `@omnitron-dev/omnitron/runtime` para asociar su salida duradera con los bytes admitidos para su inicio. El arranque normal de Omnitron proporciona `RUNTIME_CONTEXT` mediante la inyección de dependencias de Titan antes de que se inicialicen los proveedores ansiosos. Esto no añade a Titan una dependencia de Omnitron.

`InstalledRuntimeContext` tiene dos estados explícitos:

| Estado | Significado | Comportamiento de la aplicación |
| --- | --- | --- |
| `verified` | La entrada compilada, la carga útil instalada, la vinculación del SDK, el ejecutable de Node y las opciones permitidas coinciden con el recibo privado de instalación. | Registrar la identidad del productor y del consumidor junto con la nueva salida. |
| `unavailable` | El entorno de desarrollo o una instalación heredada no tiene un contrato de origen compatible. | Informar procedencia desconocida o rechazar una operación que la requiera. |

Los metadatos malformados, una carga útil modificada o un entorno de ejecución que no coincide lanzan `RuntimeOriginVerificationError`. Estos fallos nunca se convierten en un contexto no disponible. Los procesos hijos de arranque verificados deben cargar los módulos compilados desde la misma instalación comprobada. El desarrollo sobre el árbol de trabajo conserva su ruta de carga habitual.

El contexto verificado contiene `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` y `observedAt`. Los artefactos importados conservan el lanzamiento, manifiesto, archivo, commit de proyecto y commit de SDK del productor original. El consumidor registra por separado el lanzamiento seleccionado y el alias de la aplicación. La preparación local y la generación de recibos remotos utilizan el mismo mapeo de origen. Cuando un propietario compatible verifica una vinculación de consumidor, la CLI y Console agrupan sus aplicaciones bajo ese lanzamiento seleccionado y conservan cada productor original en la evidencia expandida. Por lo tanto, los distintos productores dentro de un mismo lanzamiento consumidor no se confunden con despliegues en conflicto. La evidencia de consumidor faltante o malformada nunca se convierte en una selección confirmada; los recibos de inicio heredados conservan su significado original.
Las importaciones remotas siguen sujetas a las restricciones de despliegue descritas anteriormente.

`ownerAttestation` es explícitamente `null`: la verificación de la carga útil al iniciar no es un recibo de inicio del propietario del proceso ni una verificación continua de la memoria en ejecución. Un propietario más antiguo puede ejecutar la aplicación mientras su identidad de inicio permanece sin informar. El SDK de la aplicación no puede añadir capacidades de propietario no admitidas.

Para un script compilado independiente, llame a `verifyInstalledRuntime(new URL(import.meta.url))` antes de comenzar el trabajo. Esto verifica la entrada real del script; las variables de entorno, el HEAD de Git de una copia de trabajo de origen y una versión de paquete no son sustitutos. Los DTO de navegador pueden usar `ArtifactIdentity`, `assertArtifactIdentity` y `parseArtifactIdentity` desde `@omnitron-dev/omnitron/runtime/identity` sin importar APIs del sistema de archivos ni de procesos. El análisis sintáctico valida los seis campos de identidad; no admite un artefacto ni demuestra que un invocador haya proporcionado metadatos veraces.

Para un recolector de datos, confirme una sesión de ingesta con este contexto antes de abrir un flujo externo y preserve esa identidad de sesión durante todo el procesamiento posterior. No reetiquete filas históricas ni mensajes de otro productor con el entorno de ejecución del agregador actual. Mantenga explícita la ausencia de evidencia histórica.

### Empaquetar un lanzamiento específico del proyecto {#package-a-project-specific-release}

Use el punto de entrada sin interfaz gráfica `@omnitron-dev/omnitron/release-archive` cuando un proyecto añada su propio manifiesto firmado o artefactos nativos. Llene un directorio temporal limpio con los archivos aprobados y luego genere los hashes antes de añadir su manifiesto.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` rechaza los enlaces simbólicos. El escritor de archivos también admite enlaces relativos internos para grafos de dependencias, ordena las entradas, preserva los bits de ejecución y elimina las marcas de tiempo del sistema de archivos. La creación exclusiva protege un lanzamiento existente cuando dos compiladores finalizan al mismo tiempo.

## Compilar e inspeccionar {#build-and-inspect}

Registre el proyecto y confirme su `pnpm-lock.yaml`. El commit del proyecto
seleccionado determina cómo obtiene el controlador el framework.

- **Registro de paquetes.** Declare `@omnitron-dev/omnitron` en un importador del espacio de trabajo.
  El controlador resuelve la configuración del registro del proyecto, comprueba los
  archivos originales frente a los resúmenes SHA-512 del lockfile, verifica su commit
  de origen común y comprueba los archivos de paquete instalados. No es necesaria
  una copia de trabajo paralela de Omnitron. Los archivos deben contener un `gitHead`
  completo; los paquetes más antiguos sin esa evidencia no pueden establecer su commit
  del framework. Las credenciales del registro pertenecen a la configuración del gestor
  de paquetes, no al manifiesto de la versión.
- **Archivos del framework confirmados en Git.** Un espacio de trabajo puede fijar archivos tar locales del framework
  en Git. Proporcione el commit de origen exacto con `--omni-commit <sha>`.
  El compilador de versiones compila ese commit de forma independiente a partir del origen seleccionado,
  compara el contenido de los paquetes con los archivos, comprueba sus resúmenes SHA-512
  del lockfile y verifica los archivos de paquete instalados. No es obligatorio ningún proveedor
  de alojamiento ni nombre de rama. Un manifiesto escrito por el proyecto consumidor no puede
  establecer el origen del paquete por sí solo.
- **Copia de trabajo enlazada.** Para el desarrollo del framework, apunte los enlaces del espacio de trabajo a una
  única copia de trabajo de Omnitron. El controlador compila los paquetes enlazados desde su
  clon limpio. Mezclar paquetes del framework enlazados y del registro hace que la compilación falle.

### Leer el resultado de la compilación {#read-the-build-result}

Un manifiesto conservado significa que el empaquetado finalizó; no significa que la versión haya superado
sus comprobaciones. La CLI y Console interpretan los mismos resultados registrados de compuertas y artefactos.
`release build` finaliza con **0** solo cuando todas las comprobaciones registradas se aprobaron y ningún artefacto
falló, **1** si falló una comprobación o un artefacto, y **2** cuando faltan comprobaciones o están
inacabadas (incluidos `--skip-gates`, tiempos de espera agotados y comprobaciones terminadas a la fuerza). Un fallo tiene
prioridad sobre las comprobaciones inacabadas. Las señales y las excepciones de compilación previas conservan
sus códigos de salida habituales distintos de cero.

Console marca una compilación fallida como con error, muestra el motivo específico de la compuerta o
del artefacto y conserva su ID de versión, manifiesto, registros y resultados individuales
para su diagnóstico. Las comprobaciones de compilación exitosas no autorizan el despliegue: la admisión de destino,
origen, entorno de ejecución, rol y ciclo de vida sigue ejecutándose al seleccionar la versión.

### Elegir un origen del SDK {#choose-an-sdk-source}

La ubicación del repositorio y la confianza son aspectos separados. Omnitron usa Git en lugar
de la API de un proveedor de alojamiento para inspeccionar el historial de código fuente. GitHub, GitLab, los servidores
privados, los espejos y los repositorios locales usan el mismo contrato. El repositorio del paquete
oficial es un valor predeterminado proporcionado por sus metadatos, no un requisito de la plataforma.

Mantenga los valores predeterminados del proyecto junto a sus compuertas de versión existentes en el
`package.json` del espacio de trabajo:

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

`repository` selecciona el origen real del SDK. `ref` es opcional: un
`refs/heads/...` completo exige que el commit exacto pertenezca a esa rama; un
`refs/tags/...` completo exige que coincida con esa etiqueta. Omitirlo no implica `main`.
La configuración se lee desde el commit del proyecto seleccionado. La selección sigue un
orden único: una anulación de compilación, `omnitron.framework` confirmado en Git y, después, los metadatos del repositorio
del paquete del framework fijado en el lockfile. Los paquetes heredados sin metadatos de
repositorio usan el repositorio declarado del paquete compilador. El desarrollo enlazado usa
su copia de trabajo enlazada a menos que se seleccione un origen explícito. Una configuración
explícita no válida falla en lugar de seleccionar otro origen de forma silenciosa.

Una anulación deliberada por compilación reemplaza esa selección:

Mediante Console o RPC, seleccionar otro repositorio del SDK o proporcionar cualquier
anulación de entorno no vacía requiere una sesión de administrador vigente y una
intención de auditoría duradera antes de que comience la compilación. Los scripts de origen y los ajustes
de entorno para Git, gestores de paquetes o intérpretes pueden ejecutar código como el
usuario del sistema operativo del controlador. La auditoría registra los nombres de las variables de entorno, nunca sus
valores. Un objeto de entorno vacío no constituye una anulación.
Los operadores pueden seguir compilando proyectos registrados usando la configuración de origen confirmada en Git
y el entorno existente del controlador. La CLI local opera con el acceso existente del
usuario del sistema operativo que la invoca; la validación del entorno sigue aplicándose.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Las integraciones y los formularios del navegador pueden validar la misma solicitud con la función
pura `parseFrameworkSource` de `@omnitron-dev/omnitron/release-source`.
Devuelve el contrato `FrameworkSource` y rechaza campos desconocidos, referencias
ambiguas y credenciales; no descarga código ni otorga permiso para compilar.

El diálogo de compilación de Console expone las mismas opciones bajo **Origen del SDK**. Las compilaciones
ordinarias no necesitan campos adicionales. La CLI y Console informan del repositorio, la referencia
y el commit exacto seleccionados en el progreso de la compilación. Las anulaciones se registran con la solicitud de compilación, y
el manifiesto resultante conserva el repositorio resuelto, el commit exacto y cualquier
referencia requerida. Console deshabilita las anulaciones sin acceso de administrador vigente o
cuando un controlador más antiguo no informa compatibilidad; esos controladores conservan su
comportamiento anterior de selección de origen.
Las credenciales deben permanecer en el agente SSH o en el asistente de credenciales de Git; las URL que contienen
contraseñas o tokens HTTP se rechazan antes de registrar la solicitud.

Las descargas del registro usan la propia configuración, autenticación y cliente HTTP de pnpm.
El espacio de trabajo limpio seleccionado proporciona `pnpm-workspace.yaml` y `.npmrc`; la configuración
del usuario proporciona credenciales, incluidos comandos `tokenHelper` exclusivos del usuario.
Los registros por ámbito, TLS y las opciones de proxy siguen la misma precedencia que la instalación
congelada. La verificación de descargas nunca ejecuta hooks del ciclo de vida del paquete ni de `.pnpmfile`.
Los bytes comprimidos originales deben coincidir con el SHA-512 confirmado antes de que su
contenido pueda establecer la identidad del paquete.

Ejecute el controlador en un entorno ordinario sin redirecciones de repositorio u objetos de Git
como `GIT_DIR` o `GIT_OBJECT_DIRECTORY`. La verificación de origen rechaza
estas anulaciones porque pueden cambiar qué repositorio se inspecciona. El
ejecutor de versiones hereda las claves del entorno ambiente. Una solicitud de registro interna
que requiera eliminar una clave se rechaza antes de iniciar un worker; un entorno
parcial no se trata como un entorno de proceso aislado. Los asistentes de credenciales de Git
y la configuración SSH siguen estando disponibles.

### Compilar desde orígenes locales {#build-from-local-sources}

La copia de trabajo local de Git del proyecto registrado proporciona su commit seleccionado; no
se requiere un servicio de alojamiento de proyectos accesible para clonar esas entradas locales.
Use un repositorio local del SDK explícitamente cuando su commit solo esté disponible en la
máquina de compilación:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

El compilador sigue creando clones limpios, realiza la instalación congelada y las compuertas
declaradas, y verifica el contenido de los archivos. Se requieren dependencias preparadas o un registro
accesible; elegir Git local no hace disponibles los paquetes que faltan.
Para una compilación totalmente sin conexión, prepare primero esas dependencias y cualquier fixture de compuerta.

La publicación del código fuente es una observación separada en tiempo de compilación. Un repositorio local
puede ser una entrada de compilación válida sin estar publicado remotamente. Un fallo de red
o una ascendencia no disponible se considera **no verificado**, no evidencia de que un commit no esté
publicado. Las ramas de seguimiento remoto en caché por sí solas no establecen la publicación.
La política `release.requireOnRemote` de la pila decide si la publicación remota confirmada
es obligatoria para el despliegue. Cuando se omite o es `false`, la publicación no es
un requisito previo; una versión debe seguir cumpliendo todos los demás requisitos.
Un `true` explícito sigue aplicándose, incluso para los productores importados. Las anulaciones de
origen no omiten las compuertas, las comprobaciones de suma de verificación ni esa política. Estos estados nunca indican dónde
se está ejecutando una aplicación. El uso sin conexión también requiere que los orígenes seleccionados, las dependencias
y las compuertas declaradas estén disponibles en ese entorno.

En Console, **Versiones → Compilado con** y el comando de la CLI `omnitron release show`
identifican el origen del framework y el recuento de paquetes. Use `--json` en la CLI para
inspeccionar las versiones de npm registradas y los resúmenes de integridad. En una pila remota, una
versión del registro requiere un propietario de ejecución verificado y un destino Node compatible.
Su SDK de aplicación sigue siendo el grafo empaquetado exacto identificado por el productor;
no tiene que compartir el commit del SDK del propietario. Una actualización del backend por sí sola puede
dejar a un propietario más antiguo a cargo de las aplicaciones.

La admisión de la versión obtiene evidencia nativa a través de las mismas credenciales SSH registradas,
verificación de host y punto de conexión privado de Netron que la instalación. No
infiere la compatibilidad a partir de la versión pública del daemon ni exige que una
aplicación use el SDK del controlador. La sonda actual del propietario gestionado remoto
admite instalaciones systemd en Linux; la instalación local verifica su propietario
residente y ejecutable nativo en el host local. Un cambio de propietario o de concesión del controlador
invalida la prueba. Un propietario no disponible, un destino incompleto o un daemon
acoplado producen un rechazo antes de cualquier migración o reinicio de aplicación. Repare
la condición indicada y repita la comprobación de la versión; cambiar una marca de compilación
no establece compatibilidad.

Fije `--project-commit` para reproducir una compilación. Para orígenes enlazados,
`--omni-commit` selecciona una revisión. Para paquetes del registro, comprueba el commit
exacto ya fijado por sus archivos.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` incluye el paquete estático para el entorno de puerta de enlace de esa pila.
El despliegue conserva los directorios de compilación montados por puertas de enlace en ejecución y detenidas,
incluidas las puertas de enlace más antiguas que montan una compilación directamente. Un enlace
`current-<project>-<stack>` faltante no identifica otra compilación: el montaje original
permanece protegido frente a la limpieza por retención. Las pestañas existentes del navegador mantienen
el acceso a sus recursos con hash de contenido cuando se publica una compilación más nueva.

`--keep-source` conserva los clones de compilación tras completarse con éxito. `--skip-gates` registra
las compuertas como no ejecutadas; no produce una versión verificada adecuada para una
pila que requiera esas compuertas.

Para ejecutar las comprobaciones existentes del espacio de trabajo como compuertas de versión, declare los nombres
de sus scripts en el `package.json` del espacio de trabajo. Por ejemplo, establezca
`"omnitron": {"release": {"gates": ["typecheck", "test"]}}` cuando ambos scripts
existan. Cada uno se ejecuta mediante `pnpm run` en orden. Un script fallido o interrumpido
deja cada compuerta posterior marcada como `not-run`. Use una definición de compuerta por espacio de trabajo.
Un proyecto que proporcione tanto esta lista como `scripts/gates.mjs` no supera la validación.

Lea los resultados de las compuertas y la lista de artefactos antes del despliegue. El manifiesto
describe qué se compiló; el registro de auditoría del daemon describe qué versión
tomó una pila.

## Comprender qué se ha compilado y qué se está ejecutando {#understand-what-is-built-and-what-is-running}

Un proyecto posee múltiples stacks. Una release es una compilación almacenada que puede desplegarse en varios stacks; compilarla o descargarla no inicia ninguna aplicación. Mantén estas observaciones separadas:

| Evidencia | Qué establece |
| --- | --- |
| Manifiesto de la release | Commits de origen, puertas de compilación y artefactos empaquetados |
| Inventario actual del stack | Estado observado de los procesos, recuentos de aplicaciones y accesibilidad de los nodos |
| Último despliegue registrado | El último registro de auditoría `stack.start` para ese stack |
| Atestación | Qué midieron las sondas, en qué stack y en qué momento |
| Instantánea de publicación en Git | El resultado de publicación del código fuente registrado en el momento de la compilación; las nuevas compilaciones consultan el origen declarado |

En Console, selecciona el proyecto y abre **Releases**. **Estado del despliegue** enumera sus stacks, ubicación, recuentos de aplicaciones en ejecución y configuradas, y el último despliegue registrado. La misma vista aparece en los detalles de la release y del stack. Los enlaces de stacks y releases conectan estas vistas. La lista de artefactos contabiliza el almacenamiento en el controlador dentro del filtro del proyecto seleccionado; no es un recuento de despliegues activos. **Carga alta del host** registra un promedio de carga de cinco minutos del host de compilación superior a su número de núcleos de CPU cuando finalizaron las comprobaciones; los resultados de las puertas permanecen separados.

Por ejemplo, `dev: stopped, Apps 0/6` y `test: running, Apps 6/6` describen dos stacks configurados con solo el stack remoto en ejecución. Una release histórica junto a `test` no demuestra que esos procesos sigan utilizando esa compilación tras actualizaciones posteriores. Los propietarios actualizados notifican recibos de inicio verificados: el ID de la release, el SHA-256 del manifiesto original, el SHA-256 del artefacto, el ID de inicio y la hora de verificación viajan con cada observación de proceso. Console muestra **Release de inicio verificada** solo cuando cada aplicación observada en ejecución cuenta con evidencia de inicio completa y coherente. Los pares ausentes, los propietarios heredados, los manifiestos en conflicto y las releases mixtas siguen siendo explícitos. Un recibo identifica el artefacto admitido en el inicio; no inspecciona de forma continua el código ya cargado en memoria. Nunca infieras la identidad de inicio a partir del último registro de auditoría, un nombre de directorio o un marcador de caché de compilación. Un nodo inalcanzable o una solicitud de inventario fallida permanece como desconocido, no como detenido o vacío. Los recibos de inicio confían en el nodo, en su propietario de procesos y en el sistema de archivos local; no son atestaciones remotas firmadas frente a un host comprometido ni frente a otro proceso con los mismos privilegios de usuario del sistema operativo.

El propietario también informa la `generation` actual de la aplicación, de forma independiente del `launchId` de su recibo. El lector compartido requiere que estos coincidan cuando el propietario proporciona una generación. Esto abarca trabajadores en hilos, grupos de procesos y aplicaciones solo de trabajadores que no tienen un único PID principal; `pid: null` no significa que dicha aplicación se haya detenido. El reemplazo de un hijo invalida el recibo actual. En el caso de las aplicaciones instaladas, el reemplazo automático repite la verificación original del ejecutable y del entorno de carga antes de generar el proceso. Una vez que la pertenencia se estabiliza, el propietario vuelve a comprobar la release instalada y confirma únicamente los hijos de supervisor y trabajadores de grupo activos y exactos observados durante esa comprobación. Un archivo modificado, una admisión fallida, un trabajador ausente o una detención concurrente mantienen el motivo explícitamente como **sin informar**. Por lo tanto, el reciclaje normal de trabajadores puede recuperar un recibo verificado sin reiniciar toda la aplicación. Un redimensionamiento completado parcialmente puede confirmar los miembros reales; la disponibilidad y el número de trabajadores solicitado siguen siendo observaciones separadas.

Una generación obsoleta o con formato incorrecto no puede rescatarse mediante un PID positivo. Los propietarios más antiguos sin generación conservan su lectura basada en PID; las aplicaciones sin un PID principal permanecen como **sin informar** hasta que un propietario actualizado pueda observar su inicio. Una actualización del backend por sí sola no puede inventar esta evidencia faltante. En los stacks distribuidos, cada réplica física lleva su propia generación y su propio recibo; una fila agregada nunca sustituye a una réplica no disponible.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Este comando de solo lectura utiliza el mismo modelo que Console. Un código de salida `0` significa que las observaciones disponibles resuelven el informe; `2` significa evidencia incompleta, incluida una release actual sin informar o un historial o inventario no disponibles; `1` significa fallo del comando. El formato JSON separa `inventory`, `history` y `runningRelease` por stack. Los formatos JSON anteriores de `list` y `show` conservan `deployedOn` por compatibilidad e identifican su significado mediante `deploymentEvidence: "audit-history"`.

Cuando falta evidencia de inicio o una instalación puede haber cambiado, usa **Inspeccionar archivos instalados** en la fila de estado del despliegue del stack, o `--inspect-installed` en la CLI. Se trata de una operación explícita de solo lectura disponible para los visores; nunca se ejecuta durante el sondeo de estado y nunca reinicia aplicaciones. El nodo vincula su lectura a observaciones recientes del propietario sobre el proceso, la hora de inicio y el punto de entrada, y luego calcula el hash de los archivos comprimidos conservados y del arranque actual. El controlador compara el SHA-256 **y el recuento de bytes** del archivo con cada manifiesto de proyecto coincidente.

El resultado separa una release base conservada de las modificaciones instaladas. Un arranque modificado o una compilación de framework notificada diferente se marca como **modificado**. Los artefactos reutilizados pueden coincidir con varias releases: todos los candidatos permanecen visibles como ambiguos. Un arranque coincidente es solo una comprobación parcial de la instalación; otros archivos y la memoria cargada no han sido verificados. Las observaciones en disco nunca crean recibos de inicio. Los archivos faltantes, los backends de nodo no compatibles, las marcas de compilación no disponibles, los errores de catálogo y los cambios durante la inspección permanecen explícitos, en lugar de convertirse en una falsa coincidencia. El JSON añade una colección `installed` separada sin modificar `runningRelease`; las modificaciones, la ambigüedad o una inspección incompleta también devuelven el código de salida `2`.

La inspección está acotada: un escaneo por nodo, como máximo 32 identificadores de aplicación, ocho archivos comprimidos por instalación, 512 MiB por archivo y 2 GiB de entrada de archivos por nodo. Los subprocesos de archivos tienen un límite de diez segundos y una salida acotada; el trabajo en disco del nodo tiene un límite de 45 segundos. Un stack inspecciona como máximo 16 nodos con cuatro solicitudes concurrentes e informa de cualquier nodo excluido por el presupuesto de tiempo. Las instalaciones más grandes o las fuentes faltantes requieren una investigación de integridad por separado. No se aceptan rutas de archivos, variables de entorno ni contenidos de archivos por parte del visor.

La etiqueta neutral **Historial: test** indica un despliegue registrado. **Git: publicación registrada** significa que el manifiesto registró un resultado positivo de publicación del código fuente. **Git: origen no publicado** significa que registró un resultado negativo, incluido un origen explícitamente local. **Git: sin verificar** significa que el compilador no pudo establecer la publicación. Estas etiquetas describen evidencia del código fuente, no la ejecución en localhost, el estado de carga en el almacén de artefactos ni la disponibilidad actual de un servidor Git.

Las nuevas compilaciones consultan las ramas y etiquetas actuales del origen declarado. Las referencias remotas en caché por sí solas no pueden establecer la publicación. Los manifiestos más antiguos conservan la observación más débil de seguimiento remoto realizada por su compilador; actualizar Console no refuerza ni reescribe esos recibos. Vuelve a compilar para obtener la nueva observación. La política de stack `requireOnRemote` existente sigue evaluando el resultado registrado para que una actualización no invalide silenciosamente las releases fijadas ni la reversión.

Las configuraciones importadas conservan su espacio de nombres de tiempo de ejecución. El estado del despliegue une ese espacio de nombres al proyecto/stack canónico y elige el registro más reciente. Los registros en conflicto o las marcas de tiempo no válidas permanecen como incertidumbre explícita; no se necesita ningún registro de proyecto adicional.

El punto de entrada compatible con el navegador `@omnitron-dev/omnitron/release-reading` exporta `readReleaseDeploymentState`, `stackDeploymentHistory` y `readSourcePublication` para otros clientes. Compone las API de stacks y auditoría existentes sin aprovisionar, iniciar, detener ni desplegar nada.

## Identidad de dependencias {#dependency-identity}

Para el desarrollo local del SDK, ejecuta `omnitron sdk init` para instalar o actualizar el hook de pnpm gestionado. Las anulaciones relativas `file:` y `link:` se resuelven desde el espacio de trabajo consumidor en el perfil de desarrollo, incluidas las dependencias transitivas. Usa `omnitron sdk registry` para paquetes publicados u `omnitron sdk vendored` para archivos confirmados en el repositorio.

El paquete local incluye paquetes del espacio de trabajo y anulaciones locales de archivos `file:`. Consulta a pnpm por las anulaciones efectivas, valida el nombre del paquete de cada archivo y registra su versión y SHA-256 en `BUNDLE.json`. El destino instala esos mismos bytes. Un archivo faltante o un archivo fuera de su espacio de trabajo de origen hace que la compilación falle en lugar de seleccionar silenciosamente el paquete publicado. La copia se vuelve a verificar antes de completar el paquete; modificar un archivo durante el empaquetado hace que la compilación falle. El contenido del archivo, la configuración de resolución y los lockfiles también participan en la caché de compilación de la aplicación, incluidos los reemplazos con la misma versión.

Las dependencias directas y las dependencias opcionales utilizan la misma anulación que los consumidores transitivos. También se conservan las anulaciones de versión del registro. Los binarios específicos de la plataforma se instalan en el destino; un árbol `node_modules` de macOS nunca se copia a Linux. Después de publicar una dependencia en npm, actualiza su versión y su lockfile, elimina su anulación de archivo local y verifica una instalación limpia antes del despliegue.

### Verificar una dependencia desde el registro {#promoting-a-dependency-from-npm}

Para una release coordinada de Xec o Kysera, compara cada versión exacta con el SHA-512 guardado por el publicador. Una carga aceptada, una etiqueta de distribución y un tarball descargable pueden volverse visibles en momentos distintos. Descarga por nombre de paquete y versión exacta desde una caché limpia para ejercitar el mismo índice que una instalación. Si esta lectura devuelve `ETARGET` después de que npm haya aceptado la carga, conserva el recibo original y vuelve a intentar la lectura a medida que se actualiza el índice del registro.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.3'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Compara el SHA-512 de los bytes descargados tanto con la integridad del registro como con el recibo de preparación. Una vez que todo el lote coincida, actualiza los manifiestos y el lockfile juntos. Mantén cualquier excepción de antigüedad mínima de release limitada a una versión de paquete exacta y verificada. Ejecuta dos compilaciones desde copias limpias separadas con el mismo ejecutable de Node, versión de pnpm y destino. Compara el tiempo de ejecución, los archivos de aplicación y los recursos estáticos, y luego prueba la admisión de los archivos resultantes frente al tiempo de ejecución de destino. Los registros de releases activas siguen haciendo referencia a sus resúmenes originales.

### Seguimiento de una transferencia remota {#following-a-remote-transfer}

Abre **Despliegues** en el espacio de trabajo del proyecto o ejecuta `omnitron --json stack progress <project> [stack]`. Cada inicio de stack remoto asigna un ID de operación al aprovisionamiento y a la entrega entre sus nodos. Expande **Detalles de la transferencia** para copiar ese ID, la marca de tiempo o la release seleccionada. Dos stacks que comparten un host y un nombre de aplicación tienen observaciones separadas. El último informe de cada stack, nodo y aplicación se conserva en la memoria del controlador. Un controlador anterior puede proporcionar informes sin identidad de espacio de trabajo; Console los mantiene detrás de un control explícito. Usa **Auditoría** para los inicios registrados y **Releases** para obtener evidencia de qué artefacto cargó un proceso.

## Validar copias de origen enlazadas {#validate-linked-source-checkouts}

Las aplicaciones de desarrollo pueden compartir una copia hermana de Omnitron. El compilador de releases reproduce esa disposición relativa mediante clones limpios de commits fijados. Las herramientas de aplicación pueden usar la misma validación a través del punto de entrada exclusivo de Node `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

El planificador rechaza múltiples raíces de origen externas, destinos fuera del espacio de trabajo y disposiciones que salgan del directorio de compilación aislado. Las herramientas también deben comprobar que los enlaces instalados y los manifiestos de paquete existan. Las dependencias publicadas no necesitan una disposición de copia hermana. No reemplaces esta validación por un recuento permitido de enlaces: añadir un módulo del framework no cambia si una disposición es reproducible.

## Verificar el sistema desplegado {#verify-the-deployed-system}

Una atestación registra lo que las sondas midieron sobre una versión en un stack con nombre.
El éxito de la compilación por sí solo no demuestra que la aplicación desplegada funcione.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` prepara las propias sondas de la versión en el nodo del stack y las ejecuta
bajo su concesión de despliegue. El proyecto proporciona su implementación de sondas.
El daemon registra los resultados y la procedencia de los orígenes de las sondas.

Para enviar en su lugar un resultado ya recopilado:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Use un único modo de entrada: `--on-node` o `--from`. El daemon comprueba la vigencia
de la atestación frente al historial de despliegues. Un fallo de sonda registrado sigue
siendo un fallo; almacenar el resultado no lo convierte en una compuerta aprobada.

## Mover una versión entre máquinas {#move-a-release-between-machines}

Configure `releaseStore` en la configuración del daemon y guarde su credencial
en la bóveda. Los comandos de transferencia utilizan el almacén de artefactos:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Un pull verifica la versión recibida antes de hacerla disponible localmente.
`--root <dir>` cambia la raíz local de versiones. `push --repair` reescribe objetos
cuando se detecta que un almacén está dañado; es una operación explícita de reparación.

### S3 privado en un nodo de compilación {#private-s3-on-a-build-node}

Un único bucket S3 puede dar servicio a compiladores en distintas máquinas. Use su endpoint HTTPS cuando los compiladores puedan alcanzarlo directamente. Para un servicio MinIO enlazado a loopback, configure el compilador en el host de almacenamiento con su endpoint local. En otros compiladores, agregue una ruta SSH al mismo bucket en la configuración del daemon. Omnitron usa Xec para abrir un socket de reenvío privado para cada transferencia. La CLI, los trabajos de compilación y Console utilizan la misma configuración.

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

La cuenta de servicio SSH solo necesita reenvío local hacia la dirección loopback numérica y el puerto declarados. Restrinja su clave a ese destino. Mantenga deshabilitadas las sesiones de shell, el reenvío de agente, los PTY y el reenvío remoto. Una clave privada cifrada puede indicar una entrada de la bóveda en `ssh.passphrase`. Antes de habilitar la ruta, verifique la huella digital del servidor SSH mediante el registro del nodo u otro canal de confianza. La clave S3 controla el acceso de forma independiente. Limite el alcance de un escritor a los objetos de su proyecto y conceda a los lectores únicamente el acceso necesario para obtener versiones verificadas.

Ejecute `omnitron release preflight` o abra **Releases → Build a release** para ver el destino configurado. Esta inspección lee la configuración. Confirme la entrega real publicando una versión verificada, descargándola en otro host y comparando el SHA-256 del índice. Una ruta SSH cerrada aborta la transferencia. Repetir la operación comprueba el índice S3. Los endpoints loopback en diferentes máquinas apuntan a servicios separados a menos que se configure la ruta. Actualice todos los clientes participantes antes de introducir la configuración SSH opcional o escribir índices en formato 2 en un bucket compartido.

Para un almacén compartido, emita credenciales de escritura independientes para el prefijo de cada proyecto y credenciales de solo lectura para sus consumidores. Conceda a los escritores permisos condicionales de PUT y GET sobre los objetos de su proyecto. Mantenga la identidad administrativa en el host de almacenamiento. Valide el acceso con una versión sintética antes de asignar un perfil de trabajo. Un lector debe fallar al escribir, un compilador debe fallar al escribir en el prefijo de otro proyecto y una petición GET anónima de un índice conocido debe fallar. Compare el resumen real del índice y los bytes del archivo comprimido tras un pull en cada host participante y después de una transferencia interrumpida.

Una cuenta de OpenSSH dedicada únicamente al reenvío puede usar `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` y `MaxSessions 0`. Deshabilite el reenvío de sockets Unix y el reenvío inverso, el reenvío de agente, X11 y la asignación de PTY para esta cuenta. Emita una clave separada por nodo y haga que las claves públicas autorizadas sean legibles para la cuenta. Confirme la política efectiva de `sshd -T -C` y pruebe un destino permitido y uno rechazado. Guarde las credenciales SSH y las credenciales S3 en las bóvedas de sus respectivos nodos.

Compruebe el soporte de seguridad del servidor S3, así como su compatibilidad con escrituras condicionales. La imagen archivada de MinIO Community de septiembre de 2025 acepta escrituras con tráiler sin firmar falsificado bajo las condiciones documentadas en el aviso del proveedor. Un bucket aislado y una red privada no verifican la firma de una solicitud. [Aviso de seguridad de MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Retener artefactos recuperables {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Sin `--yes`, prune informa lo que eliminaría. La poda aplicada protege las versiones
nombradas por los registros de despliegue más recientes. Si ese historial no está disponible
o una versión registrada carece de identidad, la poda aplicada normal se rechaza. Esta
protección no atestigua la identidad del proceso actual; retenga explícitamente los artefactos
de recuperación e investigue los despliegues fuera de banda antes de eliminarlos.

Retener un artefacto es solo una parte de la recuperación. Una aplicación anterior
debe seguir siendo compatible con el esquema actual. Consulte
[Preparación para producción](../deployment/production-readiness.md).

## Integración de herramientas del proyecto {#project-tool-integration}

Las sondas específicas de la aplicación y las herramientas de cuenta pertenecen al repositorio
de la aplicación. Omnitron proporciona el transporte de nodos, la coordinación de despliegues y las
direcciones de los contenedores.

El entorno del contenedor usa `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` y `<PROJECT>_GATEWAY_CONTAINER`. El espacio de nombres
proviene del nombre del proyecto registrado, en mayúsculas y con los signos de puntuación reemplazados
por guiones bajos. Los valores utilizan el prefijo de contenedor real del stack. Por lo tanto, un proyecto
llamado `sample` recibe `SAMPLE_PG_CONTAINER`, incluso si sus
contenedores usan un prefijo personalizado.

Este contrato permite que una aplicación privada siga siendo un banco de pruebas de integración
sin hacer que su identidad forme parte del framework.

Las herramientas de TypeScript del lado del operador pueden importar `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` y
`StackInfrastructureManager` desde `@omnitron-dev/omnitron/operations`.
Este es un punto de entrada de servidor/CLI: manténgalo fuera de los paquetes del navegador y deje que el
daemon conserve las credenciales de transporte en su bóveda. La CLI habitual y los pipelines de Console
siguen siendo la interfaz para ejecutar y hacer seguimiento de los despliegues.

### Verificar un recibo de despliegue {#deployment-target}

Un Pipeline puede finalizar correctamente después de preparar una compilación. Para saber si
también activó la aplicación prevista, compruebe por separado el destino guardado y el
recibo de ejecución. Los helpers en
`@omnitron-dev/omnitron/deployment-target` responden tres preguntas.

| Pregunta | Comprobación |
| --- | --- |
| ¿Es esta la ruta prevista? | `registeredDeploymentTarget` lee `OMNITRON_DEPLOYMENT_TARGET` desde un único paso de Xec incondicional, sin reintentos ni dependencias. El destino vincula proyecto, stack, ID de nodo, commit del operador, revisión y resumen del artefacto. El nodo debe coincidir con el paso. |
| ¿Fue esta la solicitud revisada? | `matchesDeploymentRequest` compara los ID de ejecución y de Pipeline, la revisión de definición esperada, el destino y el resumen de revisión opcional. Una ejecución parametrizada no puede calificar. |
| ¿Informó la activación? | `deploymentConfirmed` requiere éxito tanto para la ejecución como para el paso único de Xec, código de salida cero y una línea JSON final que contenga únicamente `status: "confirmed"` y el `deployment` correspondiente. |

Use `checkedDeploymentCatalog` en los dos primeros resultados del descubrimiento con alcance.
Rechaza filas no relacionadas de controladores más antiguos que ignoran el alcance.
Una ruta guardada no otorga ninguna autoridad. Para conocer el estado actual del proceso, consulte
[la versión en ejecución](#understand-what-is-built-and-what-is-running).

## Referencia de comandos {#command-reference}

| Comando | Propósito |
| --- | --- |
| `omnitron release build <project>` | Compilar commits fijados del proyecto y del runtime |
| `omnitron release list` | Listar artefactos del controlador e historial de despliegues registrado |
| `omnitron release status <project>` | Observar la ubicación en el stack, el estado del proceso y el historial de despliegues separado |
| `omnitron release show <id>` | Inspeccionar commits, compuertas y artefactos |
| `omnitron release attest <id>` | Registrar resultados de sondas para un stack |
| `omnitron release push <id>` | Subir al almacén de artefactos configurado |
| `omnitron release pull <id>` | Obtener y verificar una versión almacenada |
| `omnitron release prune` | Previsualizar o aplicar la retención |

Use `--help` en un comando para ver su conjunto completo de opciones.

## Preparación sin dañar la versión en ejecución {#prepare-without-damaging-the-running-release}

La instalación remota de aplicaciones utiliza un directorio separado identificado por la versión del paquete y el resumen criptográfico del artefacto. Reinstalar una versión de paquete no borra el directorio actualmente en ejecución. Una transferencia fallida, una validación de archivo fallida o una comprobación de destino fallida dejan los archivos de la aplicación existentes en su lugar. Las versiones verificadas nunca instalan paquetes al llegar. La ruta explícita heredada del paquete de desarrollo tiene comprobaciones de instalación y de motor independientes; no sirve como respaldo para una versión verificada rechazada.

El recibo de instalación registra el SDK y la carga útil de la aplicación sin cambios, las identidades del productor y del consumidor, el destino de ejecución exacto y la vinculación con el propietario físico. Se rechaza reutilizar el recibo de otro propietario incluso cuando los bytes de su SDK coincidan. La preparación no evalúa un módulo de aplicación. Una entrada instalada debe superar la comprobación de su recibo antes de la introspección de arranque o la ejecución de scripts; un recibo faltante o modificado no puede convertirla silenciosamente en una aplicación de desarrollo.

Para cada nodo, todos los artefactos seleccionados deben instalarse y migrarse correctamente antes de publicar las nuevas definiciones de arranque. Si falla una preparación, no se activa ningún candidato en ese nodo. Es posible que migraciones anteriores exitosas ya se hayan confirmado: esto no es una transacción entre bases de datos de aplicaciones. Utilice cambios de esquema compatibles con versiones anteriores y copias de seguridad verificadas de las bases de datos.

La publicación conserva las definiciones de aplicaciones fuera del despliegue seleccionado, actualiza las rutas de versión del contrato explícito de actualización de host manteniendo sus hooks, y escribe los archivos privados de arranque mediante reemplazo atómico de archivos. Una instantánea privada de registro en el nodo permite restaurar la configuración anterior tras un fallo de publicación o registro. Una publicación multiarchivo puede interrumpirse; la verificación previa de actualización de host rechaza configuraciones inconsistentes. La restauración de la configuración no demuestra por sí sola que los procesos en ejecución se hayan revertido; inspeccione el estado de salud de la aplicación y el resultado del despliegue.

### Compilar por delante de la copia de trabajo en ejecución {#published-source}

Suponga que una copia de trabajo registrada y limpia debe permanecer en la revisión A mientras su rama publicada está lista para la revisión B. Para una operación `xec update stack-auto`, coloque un objeto `publishedSource` bajo `builder` en una política privada separada. Acepta exactamente tres campos.

| Campo | Evidencia requerida |
| --- | --- |
| `localCommit` | SHA completo de A. La rama activa en la copia de trabajo, su referencia de rama local y HEAD deben coincidir. |
| `commit` | SHA completo de B, un commit diferente descendiente de A. La referencia local de seguimiento remoto y la rama anunciada por el repositorio remoto deben apuntar ambas a B. |
| `remoteSha256` | SHA-256 en minúsculas de la URL de obtención aprobada, sin salto de línea final. El repositorio remoto debe tener una URL de obtención y una URL de envío idéntica. |

El emisor compila una instantánea limpia a partir de la referencia de seguimiento verificada, dejando intactas la copia de trabajo registrada y sus dependencias. Un cambio en cualquiera de las revisiones o en el repositorio remoto antes del envío bloquea la actualización. Mantenga la misma política para la revisión, preparación, activación y conciliación tras una respuesta perdida. Un cambio posterior de rama no puede indicarle si una operación enviada se ejecutó. Inspeccione su recibo antes de tomar otra decisión.

Este modo excluye `--watch`. Omita `publishedSource` para seguir la rama local. Para una transferencia de backend, verifique por separado cualquier
[recibo de montaje histórico](./backend-handoff.md#historical-mounts).

### Preparar una pasarela mientras el sitio antiguo atiende tráfico {#prepare-gateway}

Para una pasarela directa, solicite la preparación temporal durante la **primera** entrega de Files.
Desde una copia de trabajo compilada del controlador con una política de aplicación revisada, deténgase en la preparación para inspeccionar el resultado antes de conmutar.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

La preparación verifica el árbol candidato mientras el sitio original permanece activo.
Una preparación existente conserva sus entradas originales. En la activación, la transición `preserve` comprueba la infraestructura en ejecución y los árboles de origen y destino revisados. Un retorno también comprueba la generación seleccionada.

Si la versión cambia un módulo de OpenResty existente, ambos pares deben admitir `--stage-gateway-lua`. Inclúyalo junto con `--stage-direct-gateway` en la primera preparación. Solo puede cambiar un archivo regular `lua/<name>.lua` con modo `0644` en el árbol montado. El directorio debe permanecer montado en modo de solo lectura en el mismo contenedor de pasarela.

Durante la detención retenida, el destinatario verifica los bytes montados, prueba la configuración y permite una recarga tras la validación. Debe observar workers de reemplazo estables bajo el mismo proceso maestro. Si falta una respuesta o los workers se desvían, conserve ambas compilaciones, el registro de detención y el registro del destinatario. Concilie la operación antes de realizar otra acción. No repita la recarga.

`omnitron fleet publish-assets` conserva por separado los activos públicos inmutables.
Elija un ID de nodo o `--local` y proporcione `--request` con el propietario y los inventarios de origen fijados. El recibo informa los archivos añadidos y reutilizados.
Esto permite mantener disponibles para los navegadores los fragmentos con hash antiguos durante un cambio.

El protocolo de despliegue utiliza tres comandos ocultos del destinatario. `omnitron fleet stage-static` verifica un árbol subido, `omnitron fleet select-static` comprueba o cambia el selector directo y `omnitron fleet gateway-operation` gestiona una publicación aprobada. Ejecute el flujo de trabajo de despliegue revisado en lugar de invocar estos workers manualmente. Consulte la [guía de actualización de host](https://github.com/omnitron-dev/omni/blob/v0.4.39/apps/omnitron/HOST-UPGRADES.md).

### Verificar el próximo inicio del daemon {#verify-daemon-startup}

Antes de una actualización controlada del daemon, Omnitron compara el inventario en servicio con la configuración que un daemon nuevo cargaría desde el disco. Las aplicaciones faltantes o las rutas de versión obsoletas hacen fallar la verificación previa antes de detener el daemon. El ejecutable real de Node de un daemon bifurcado se captura y reutiliza para el reinicio controlado, sin cambiar el enlace global de Node del host. Las actualizaciones mediante systemd conservan la vinculación de tiempo de ejecución capturada de la unidad. Las comprobaciones de salud específicas de la aplicación deben superarse tras la restauración.

Los nodos nuevos sin un entorno de ejecución utilizan Node 22.23.4 de forma predeterminada. Los entornos de ejecución existentes no se reemplazan globalmente durante un despliegue. Compruebe la compatibilidad del motor de la aplicación y utilice una configuración de entorno de ejecución o de supervisor con alcance explícito al actualizar un host que ejecuta otro software.
