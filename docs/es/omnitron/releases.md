---
id: "es/omnitron/releases"
slug: "/es/docs/omnitron/releases"
title: "Versiones y verificación"
description: "Compila a partir de commits fijados del proyecto y del runtime, verifica los artefactos, realiza la atestación en una pila y conserva una ruta de recuperación."
locale: "es"
canonicalId: "omnitron/releases"
canonicalSha256: "5f0f087436352d88"
---

# Versiones y verificación {#releases-and-verification}

`omnitron release` separa la compilación de un artefacto de su despliegue. Una versión registra el **commit del proyecto** y el **commit de Omnitron** utilizados para compilar sus aplicaciones. La compilación se ejecuta en clones limpios y almacena sus compuertas, artefactos y manifiesto.

## Desarrollo local del SDK y despliegues desde el registro {#local-sdk-development-and-registry-deployments}

[Configura el registro](../getting-started/package-registry.md#project) para tu espacio de trabajo. Proporciona un lector independiente al ejecutor de compilación. Verifica que las versiones fijadas estén disponibles antes de crear una versión.

Confirma en Git las versiones exactas de la plataforma en tu catálogo de pnpm y el lockfile del registro resultante. Con un checkout local del framework, `omnitron sdk init` prepara un pequeño hook de pnpm para el repositorio consumidor. Confirma ese hook y su lockfile actualizado. Detén las aplicaciones del árbol de trabajo antes de cambiar sus dependencias instaladas. Desde el espacio de trabajo consumidor:

```sh
omnitron sdk dev /work/framework --stack dev
```

El comando compila los paquetes seleccionados y verifica su resolución física en todos los importadores del espacio de trabajo. Un perfil privado en `.omnitron/dev-sdk` proporciona las anulaciones locales y el bloqueo de pnpm a las instalaciones normales, comandos de prueba e IDEs. Mantén el comando en ejecución mientras editas la plataforma. Observa los cambios en el código fuente, espera a que las compilaciones tengan éxito y luego actualiza las aplicaciones en línea afectadas cuya política de observación esté habilitada en la pila local nombrada. Un frontend de Vite puede servir los módulos compilados de los paquetes seleccionados a través de su ruta normal de HMR. Omite `--stack` para encargarte tú mismo de la recarga de las aplicaciones. Usa `--no-watch` para instalar el perfil por separado. Reanuda con `omnitron sdk dev --stack dev`. La selección guardada persiste, pero el observador es un proceso en primer plano: se detiene cuando ese comando finaliza.

Al cambiar la selección, primero se conservan la instalación de dependencias actual y las salidas de compilación en `OMNITRON_DEV_CACHE`. Esta copia de recuperación es independiente de las copias de seguridad de las bases de datos de aplicaciones: permite que `sdk recover` restaure los bytes exactos del SDK anterior sin volver a compilar ni realizar otra resolución de dependencias. Ubica la caché en un volumen de desarrollo con espacio suficiente para los bytes conservados reportados. Una recompilación puntual explícita o un inicio revisado también conservan una copia de recuperación cuando la selección ya está activa. Un acierto en la caché de Turbo aún puede reemplazar archivos en el directorio de salida.

A partir de Omnitron 0.4.13, cada línea de progreso del SDK indica la siguiente fase y muestra la duración de la fase completada junto con el tiempo total transcurrido. El inventario mide los archivos seleccionados. La retención los copia y comprueba las copias. La verificación vuelve a comprobar los archivos originales y guarda la prueba de recuperación. El conteo en MiB reportado abarca las dependencias y las salidas generadas.

Las lecturas de archivos, las comprobaciones de entrada y las copias independientes se ejecutan con concurrencia acotada. La prueba registra el contenido, los modos y los enlaces simbólicos en orden determinista. Si la copia falla, todos los escritores activos finalizan antes de que se elimine el directorio privado de preparación. La recuperación rechaza ediciones externas o una escritura interrumpida cuya propiedad no pueda establecerse. Detén los consumidores del código fuente antes de la recuperación; un tiempo de espera agotado no es prueba de que un escritor anterior se haya detenido.

Para una pila del árbol de trabajo detenida intencionalmente, confirma primero que su última detención conservó la infraestructura. Obtén una revisión de inicio nueva sobre ese estado detenido y luego proporciona su digest al observador del SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

El observador compila el SDK y solicita un inicio para esa detención. Las primeras generaciones confirmadas de aplicaciones establecen los recibos del SDK. Si la respuesta se pierde, inspecciona el estado reportado antes de volver a intentarlo. Las aplicaciones que gestionan su propio HMR (`watch: false`) se reportan por separado. Agrega `--no-watch` para un único inicio revisado.

`omnitron --json sdk status` reporta el origen activo y el conteo de importaciones verificadas. Agrega `--stack dev` para comprobar los recibos existentes frente a las generaciones actuales del propietario. Después de detener las aplicaciones que usan el SDK de desarrollo, elige el comando que corresponda a la distribución en el lockfile del proyecto.

| Distribución del proyecto | Retorno desde desarrollo | Verificación |
| --- | --- | --- |
| Paquetes npm | `omnitron sdk registry` | Las versiones instaladas y el SHA-512 coinciden con el lockfile congelado del registro. |
| Archivos del SDK incluidos (vendored) | `omnitron sdk vendored` | Los blobs de Git de los archivos, los hashes del lockfile, los archivos de paquetes instalados y las dependencias transitivas del framework coinciden. |

Establece `omnitron.release.frameworkInput` en el manifiesto del paquete raíz como `"registry"` o `"vendored"` para exigir esa entrada en las compilaciones de versión. Para una versión vendored, proporciona la revisión completa del framework con `--omni-commit` y el repositorio de origen para la reproducción. El compilador comprueba los archivos antes de instalar el proyecto. Usa `omnitron sdk recover` si un cambio de distribución se vio interrumpido.

## Recompilación de un artefacto {#rebuilding-an-artifact}

Una compilación dirigida resuelve los mismos nombres de pila que el demonio. Lee `omnitron.stacks.json` desde el directorio registrado en el checkout limpio y luego aplica las declaraciones del archivo de ecosistema con precedencia en caso de colisiones de nombres. La selección de artefactos, los programas de migración de bases de datos y los archivos estáticos de la pasarela utilizan ese mapa resuelto. Un archivo de pilas no válido detiene la compilación.

Registra el directorio que contiene la configuración del ecosistema. El compilador clona todo el repositorio en el commit seleccionado y lee esta configuración desde su ruta registrada. A partir de ahí, busca el `pnpm-lock.yaml` confirmado más cercano hasta la raíz del repositorio. El directorio de ese lockfile es propietario de la instalación de dependencias, las compilaciones del espacio de trabajo y las compuertas. Una configuración anidada puede compartir el lockfile del monorepo. El manifiesto registra su ruta relativa en `project.directory`.

Declara `@omnitron-dev/titan` como dependencia de tiempo de ejecución de cada aplicación de arranque. Durante el empaquetado, el compilador resuelve su punto de entrada público dentro del grafo de aplicaciones instalado. Una dependencia de Titan proporcionada únicamente por un espacio de trabajo padre falla esta comprobación antes de que se escriba un archivo.

Compila a partir de commits limpios del proyecto y del framework con los lockfiles confirmados y su gestor de paquetes fijado. La marca de tiempo de compilación en un paquete limpio del framework es la hora del commit; el registro de versión guarda cuándo se ejecutó realmente la compilación. Una exportación de código fuente sin metadatos de Git puede proporcionar `SOURCE_DATE_EPOCH` en segundos Unix enteros para la marca de compilación. CI compara el SHA-256 de dos archivos compilados y empaquetados de forma independiente y verifica que cambiar el contenido de los archivos o el permiso de ejecución cambia el hash.

Los hashes de archivo iguales identifican los bytes entregados. Por sí solos no identifican un proceso en ejecución ni demuestran que las dependencias nativas compiladas para macOS vayan a ejecutarse en Linux. Usa el recibo de lanzamiento y el entorno de ejecución del destino al comprobar una pila.

### Elección del almacenamiento de compilación {#choose-build-storage}

El compilador nativo, el catálogo de versiones, la inspección de artefactos y la poda utilizan el mismo `OMNITRON_RELEASES_DIR`. Sin él, las versiones residen en `$OMNITRON_HOME/releases` (por defecto: `~/.omnitron/releases`). Establece esta variable en el entorno tanto del controlador como de la CLI para ubicar los checkouts de código fuente, las dependencias de compilación instaladas, los registros y los artefactos en un disco dedicado.

Crea primero los directorios en un disco de compilación montado. Por ejemplo:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

El directorio de versiones debe ser absoluto y existir previamente. Un disco no disponible hace que la operación falle; Omnitron no crea una ruta de montaje de reemplazo ni recurre al disco del sistema. Las salidas temporales de compilación utilizan un directorio privado único bajo la raíz temporal del sistema operativo (`TMPDIR` en macOS/Linux, `TEMP`/`TMP` en Windows). Cada proceso hijo recibe ese directorio privado; la finalización normal, el fallo y la cancelación lo eliminan. La terminación abrupta del proceso de compilación puede dejar datos temporales atrás. Mantén corta la ruta raíz temporal cuando las pruebas creen sockets Unix. `--keep-source` conserva los checkouts de código fuente, pero no los archivos temporales.

La selección del almacenamiento pertenece al host. Las anulaciones de entorno por compilación no pueden cambiar estas rutas. Cambiar el directorio no migra un catálogo existente: conserva sus artefactos y registros, y coordina cualquier reubicación con las compilaciones y despliegues activos. Un controlador en ejecución debe recibir el mismo ajuste a través de su activación normal y revisada.

### Calificación de una copia de trabajo independiente {#qualify-a-separate-working-copy}

Instala las dependencias en cada checkout utilizando el objetivo de Node y la versión de pnpm fijada por el proyecto. Mantén `verifyDepsBeforeRun: error`. Un enlace simbólico al `node_modules` completo de otro checkout también reutiliza el estado y los enlaces del espacio de trabajo de ese checkout; los lockfiles coincidentes por sí solos no lo convierten en la instalación de este checkout. En su lugar, comparte el [almacén direccionable por contenido](https://pnpm.io/symlinked-node-modules-structure) del gestor de paquetes. En un checkout limpio, ejecuta las comprobaciones declaradas del proyecto normalmente:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Usa `--offline` para la instalación cuando el almacén ya contenga cada paquete requerido. Un paquete faltante es un prerrequisito fallido. Mantén intactos el lockfile, las comprobaciones de integridad de los archivos y los scripts de compilación permitidos. Ejecutar directamente un binario de prueba subyacente puede ayudar a diagnosticar un fallo, pero no demuestra que el punto de entrada normal del gestor de paquetes haya pasado. Las dependencias nativas deben coincidir con el Node, el sistema operativo y la arquitectura seleccionados.

Las comprobaciones de copia de trabajo cubren los archivos presentes durante esa ejecución. Para una versión, confirma el código fuente previsto y usa el compilador existente. Crea clones frescos, instala desde el lockfile congelado y registra las compuertas y artefactos declarados. Para archivos del framework integrados (vendored), proporciona su revisión de origen completa y un repositorio local que la contenga; el compilador reproduce y verifica sus bytes. La reproducción ejecuta el `pnpm run build` declarado por el framework, incluidos los pasos auxiliares de generación y declaración, con las lecturas de caché de Turbo deshabilitadas. No sustituye una lista parcial de tareas. El resultado debe coincidir con el SHA-512 de cada archivo confirmado antes de que se ejecuten la instalación de aplicaciones o las compuertas. Un repositorio Git local es un origen compatible y no requiere un push.

Las compilaciones actuales de paquetes del SDK resuelven el compilador desde el lockfile del espacio de trabajo. Para un SDK histórico, mantén las herramientas de compilación requeridas por esa revisión en el `PATH` del compilador aislado. Si sus scripts de compilación llaman a `npx`, incluye la CLI de npm incluida con la distribución de Node.js fijada. Ejecuta la compilación declarada del paquete en la misma imagen, con el mismo `PATH` y política de red, antes de calificar la versión completa. El recibo de la compilación completa identifica los artefactos resultantes.

Un directorio de controlador aislado mantiene los registros de calificación y la salida fuera del registro de un controlador en ejecución. Crea un directorio nuevo para el intento, deja su demonio detenido y usa el mismo directorio para ambos comandos:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Registra el directorio que contiene `omnitron.config.ts`, que puede estar anidado en un monorepo. Declara las compuertas mediante `omnitron.release.gates` en el `package.json` del espacio de trabajo o su `scripts/gates.mjs` existente, nunca ambos. Sin ninguno de los dos, el manifiesto registra `not-run`; un artefacto no es evidencia de que las pruebas hayan pasado. `OMNITRON_HOME` aísla el estado del controlador, no las bases de datos de prueba, los puertos de aplicación ni los servicios externos. Configura esos por separado para las comprobaciones del proyecto.

### Mantener la semántica de resolución del gestor de paquetes {#keep-package-manager-resolution-semantics}

Una versión verificada conserva el grafo de dependencias de producción instalado desde su
lockfile congelado. La reutilización de compilaciones calcula el hash de las reglas de sobrescritura efectivas de pnpm, su
orden y el contenido de los archivos de sobrescritura locales. Por lo tanto, los archivos con versión calificada, los alias,
los selectores específicos de padre y las eliminaciones de dependencias participan en la
misma identidad de compilación sin convertirse a las reglas de otro gestor de paquetes.
Cambiar los bytes del archivo en la misma ruta invalida la reutilización; un checkout idéntico
en otra ruta temporal no lo hace. Los archivos de sobrescritura locales deben permanecer dentro del
espacio de trabajo seleccionado y conservar sus bytes verificados.

Un paquete fuente instalable con npm es una salida diferente. Sus formas de sobrescritura
compatibles son más limitadas. En particular, `parent>child` de pnpm apunta a un hijo
inmediato, mientras que una sobrescritura anidada de npm también afecta a descendientes más profundos. Omnitron
rechaza una conversión no compatible en lugar de ampliar su efecto.
Los archivos locales con versión calificada también requieren la ruta de versión verificada:

```bash
omnitron release build <project>
```

Esto empaqueta el grafo instalado verificado para el destino seleccionado. No
relaja las comprobaciones de código fuente, lockfile, archivo o admisión en tiempo de ejecución. Consulta la
[semántica nativa de sobrescrituras de pnpm](https://pnpm.io/settings/dependency-resolution#overrides)
y la [semántica de sobrescrituras de paquetes de npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Mantener la identidad del repositorio separada de las credenciales {#keep-repository-identity-separate-from-credentials}

Las direcciones de repositorio pasan a ser procedencia pública de compilación en la CLI, Console y los manifiestos
exportados. Usa un asistente de credenciales de Git o un agente SSH para la autenticación. Las compilaciones
de versiones rechazan las URL remotas que contienen información de usuario HTTP, contraseñas, parámetros
de consulta o fragmentos antes de clonar o registrar esas direcciones. Los nombres de usuario
SSH habituales y las rutas de repositorio locales siguen siendo compatibles.

Un manifiesto existente inseguro o mal formado se informa como **manifiesto no válido**,
con un motivo de rechazo seguro; no se presenta como una compilación sin terminar. El
catálogo retiene sus metadatos sin procesar, incluidos los manifiestos de productor incrustados.
La admisión comprueba las mismas identidades sin cambiar sus bytes fijados. Restaura
un manifiesto original verificado o crea una nueva versión con un remoto sin
credenciales; editar un manifiesto seleccionado invalida su resumen.

### Operaciones independientes por proyecto {#independent-project-operations}

Un equipo de proyecto puede enviar una compilación al controlador desde la CLI o desde **Versiones → Compilar** en Console. Ambas vías envían la solicitud al mismo servicio Netron. El ID de trabajo devuelto identifica la tarea entre clientes. Cerrar el cliente deja el trabajo bajo la supervisión del controlador.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Ejecuta `omnitron --json release preflight` para inspeccionar las herramientas instaladas, las ranuras de compilación y el soporte de publicación. El cuadro de diálogo de compilación de Console lee las mismas capacidades y respeta los controladores más antiguos con un único compilador exclusivo. Distintos proyectos pueden compilar simultáneamente. Un envío duplicado se rechaza indicando el ID de trabajo existente. Usa ese ID para seguir o cancelar el trabajo. El controlador inicia hasta dos compilaciones de forma predeterminada, o una en un compilador de una sola CPU. Configura `releaseBuildConcurrency` en la configuración de la instancia para ajustarse a la capacidad de CPU, memoria, disco y servicios de prueba. Los proyectos adicionales esperan en orden de envío. Cancelar un trabajo en cola lo elimina antes de su instalación o ejecución. Cada trabajo en ejecución tiene su propio directorio de código fuente, registros, grupos de procesos y señal de cancelación.

Los trabajos en cola y en ejecución aparecen en la vista **Versiones** del proyecto. El espacio de trabajo global muestra los trabajos activos de todos los proyectos. Los operadores pueden cancelar un trabajo. Los lectores pueden inspeccionar su progreso. Las sobrescrituras de entorno requieren acceso de administrador. El historial de trabajos conserva los nombres de las variables de entorno y omite sus valores. Tras reiniciar el controlador, un manifiesto final recupera el resultado. Un trabajo incompleto se identifica como interrumpido y queda disponible para su inspección. Usa un nuevo envío para reintentarlo.

#### Desplegar una versión calificada {#deploy-a-qualified-release}

Compila en una máquina que coincida con el destino de ejecución, incluidos el ejecutable de Node, la ABI y libc. El punto de entrada en primer plano `release build` admite compiladores de CI aislados sin un controlador en funcionamiento. Un almacén de versiones compartido compatible con S3 y configurado transporta las versiones calificadas entre un compilador y un controlador. El índice se publica después de que hayan llegado todos los bytes. Los escritores actuales direccionan cada carga útil por SHA-256 y confirman un índice de formato 2 mediante un PUT condicional de S3. Los publicadores concurrentes con compilaciones distintas bajo el mismo ID no pueden sobrescribir la carga útil ganadora. Las mediciones concurrentes de la misma compilación se fusionan contra el índice actual. Los lectores verifican cada carga útil y el manifiesto antes de instalar la versión.

Actualiza los controladores que publican o extraen desde un almacén compartido antes de habilitar las escrituras de formato 2. Los lectores actuales también aceptan el formato 1. Un índice heredado sin cambios permanece en formato 1. Actualizar su contenido o emitir una reparación publica una instantánea verificada de formato 2. Las aplicaciones ya instaladas usan su selección local. El endpoint de S3 debe admitir PUT condicionales y ETags fuertes.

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

**Versiones → Compilar una versión** ofrece **Publicar compilación verificada en el almacén compartido** cuando el controlador anuncia un destino configurado. Ambos clientes envían el mismo trabajo. La publicación comienza después de que se superan todas las puertas de verificación y se compilan los artefactos solicitados. El recibo final incluye el SHA-256 del índice. Si un controlador pierde la respuesta, inspecciona el trabajo y usa `release push <id>` para reconciliar la compilación completada. Un compilador aislado aún puede ejecutar una compilación en primer plano y publicar su directorio verificado con `release push` desde una máquina configurada.

**Versiones → Desplegar** y el cuadro de diálogo de versión del stack aceptan una selección del catálogo o un ID de versión exacto. La comprobación inicial es de solo lectura. **Obtener y verificar** transfiere una versión faltante al catálogo del controlador y repite la admisión de destino. La preparación también organiza en etapa previa los archivos instalados para un stack local. Los operadores en diferentes stacks que solicitan la misma versión faltante comparten la descarga. Un directorio local incompleto permanece intacto para su investigación. Un `stack start --release` explícito puede obtener la versión desde el propio almacén configurado. La reanudación automática utiliza la selección instalada.

Durante un inicio, la CLI interactiva y Console muestran las observaciones cambiantes de nodos y aplicaciones para el proyecto, el stack y la versión seleccionados. El cuadro de diálogo puede abrir el stack mientras la ejecución continúa. Una transferencia completada o un flujo de progreso no disponible no dan por concluido el inicio. Después del despliegue, inspecciona los recibos de lanzamiento y la disponibilidad de la aplicación. La reversión utiliza la versión verificada anterior mediante las mismas operaciones de admisión e inicio. Comprueba la compatibilidad de la base de datos y conserva un punto de recuperación específico del stack cuando una migración modifica datos persistidos.

Las ranuras de compilación y los arrendamientos de despliegue protegen recursos distintos. En nodos disjuntos, los proyectos se despliegan de forma independiente. Los despliegues inmutables esperan hasta cinco minutos por un escritor identificado en un nodo compartido. Configura `settings.deploymentLeaseWaitSeconds` de 0 a 1800 en la declaración del stack. Cero informa la contención de inmediato. `stack progress` y la vista de despliegue de Console muestran el nodo ocupado y el stack que lo retiene. Los demás nodos adquiridos se liberan durante la espera. Una nueva comprobación de admisión precede a la primera mutación tras la contención. Un comando remoto sin resolver requiere inspección. Todos los nodos de destino deben ser accesibles para adquirir sus arrendamientos en un despliegue inmutable.

El diseño del plano de control describe los límites de propiedad y los escenarios de fallo para hosts compartidos. [Auditoría y diseño de despliegue multiproyecto](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Inspeccionar la procedencia de las migraciones {#inspect-migration-provenance}

Un artefacto de aplicación registra su paquete Git propietario en
`artifacts[].packageSource`. El mapa `migrations` identifica los archivos de migración
rastreados; `migrationPrograms` identifica los módulos de entrada declarados explícitamente,
incluidos los registros cuyos nombres de archivo no contienen `migrations`.

Cada entrada declarada registra la ruta de origen, el blob de Git y el SHA-256, además de la
ruta compilada y el SHA-256 del cierre empaquetado real. El compilador utiliza la
misma propiedad de base de datos y sobrescrituras de stack que el despliegue. Con `--for <stack>`,
registra las declaraciones de ese stack. Sin un stack seleccionado, combina los
stacks configurados y rechaza los enlaces en conflicto. Verifica los archivos físicos
y los bytes de origen confirmados sin evaluar el código de la aplicación ni de las migraciones.

La procedencia del programa no demuestra qué migraciones se ejecutaron en una base de datos, ni
inventaría cada archivo de origen importado. Un registro puede cambiar al añadir una
migración; su huella digital está separada del mapa inmutable de archivos de migración.
El ejecutor compartido de Kysera sigue siendo responsable de comparar los cuerpos de las migraciones
aplicadas con el historial de la base de datos. Las aplicaciones importadas conservan los registros
del productor. Los registros faltantes en un artefacto antiguo significan **desconocido**, y un mapa
vacío de archivos de migración no demuestra la ausencia de programas de migración.

### Inspeccionar un archivo sin ejecutarlo {#inspect-an-archive-without-running-it}

Usa el punto de entrada público `@omnitron-dev/omnitron/release-archive` cuando las herramientas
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

Obtén `trustedManifestSha256` de la selección de versión revisada, de forma independiente
del almacén inspeccionado. El resultado incluye el artefacto consumidor, su productor y
destino originales, el cierre verificado, y el tamaño y SHA-256 de cada archivo solicitado.
El almacén predeterminado se puede sobrescribir con `releasesRoot`.

La inspección reutiliza la carga de versiones, la extracción acotada y la verificación completa
del cierre. Acepta un destino distinto al de la máquina de inspección y
nunca importa código de aplicación, inicia un propietario ni registra una instalación.
Los archivos solicitados deben ser miembros físicos regulares. El cálculo de hash se realiza por flujo;
`includeContents` habilita como máximo 4 MiB por archivo y 16 MiB por solicitud.
Puede haber hasta 64 archivos solicitados, además de la entrada de lanzamiento. Las copias
temporales privadas se eliminan tanto en caso de éxito como de fallo. Se siguen aplicando los límites de recursos
existentes del verificador de árbol completo.

Esto demuestra la integridad frente al manifiesto de confianza, pero no el permiso de despliegue,
las puertas de versión superadas, el comportamiento de la aplicación ni la seguridad de las migraciones. Un archivo heredado
sin lanzamiento compilado, cierre o destino registrados se rechaza. El cargador
compartido verifica todos los archivos de la versión seleccionada, por lo que un artefacto hermano
ausente o dañado también impide la inspección.

### Hacer coincidir el objetivo de ejecución {#match-the-execution-target}

Un archivo de aplicación verificado contiene su código compilado, dependencias de producción,
paquetes opcionales instalados y dependencias peer resueltas. Compílelo con el sistema
operativo, la arquitectura, el binario de Node y la libc de destino. `omnitron release show <release>` y
**Releases → Built with** muestran el objetivo. Los manifiestos más antiguos muestran *Target not
recorded*. La salida JSON también incluye el digest del ejecutable de Node.

La aplicación es propietaria de su SDK completo y su adaptador de arranque (bootstrap). Tanto la instalación local como la remota
preservan el mismo grafo de dependencias archivado: los bytes de los paquetes, las dependencias peer,
las dependencias opcionales y las identidades de los módulos siguen siendo los admitidos por la compilación.
Un propietario actualizado de forma independiente proporciona la supervisión de procesos y el ejecutable
exacto de Node; no reemplaza los paquetes de Titan ni de Omnitron de la aplicación.
El commit del SDK de la aplicación y el commit del propietario son identidades independientes y pueden diferir.

Ambas rutas utilizan la misma extracción acotada del archivo y verificación de clausura.
Antes de la ejecución, verifican el digest y el tamaño del archivo, el punto de entrada compilado de lanzamiento,
el grafo de paquetes privados, la carga útil completa, el objetivo y las opciones de Node permitidas. La entrega
verificada se ejecuta sin conexión, sin instalar dependencias ni volver a enlazar el grafo.
Una discrepancia rechaza la operación indicando su causa; recompile para el objetivo requerido
o repare la entrada declarada en lugar de modificar un archivo instalado.

La admisión remota y la entrega verificada utilizan la misma sonda nativa autenticada del
propietario. Esta verifica el supervisor registrado, el proceso activo, el entorno de ejecución sellado y
el protocolo privado de ejecución residente 1 de Netron. La sonda mide el objetivo con
el ejecutable de Node real del propietario, de forma independiente del controlador y del shell de inicio
de sesión SSH. La admisión compara la plataforma, la arquitectura, la versión de Node, la ABI nativa,
el SHA-256 del ejecutable y la libc con el productor de cada artefacto. Un commit de framework coincidente
no puede sustituir esta evidencia; los commits de framework diferentes son válidos.

El backend receptor proporciona el extractor desde su entorno de ejecución atestiguado; el
propietario proporciona el enlace de ejecución. El ID del propietario, el PID y la época del controlador se
comprueban antes de la entrega, el registro y el inicio.
Un protocolo desconocido, un demonio acoplado o una concesión modificada rechazan la operación.
Estas comprobaciones preservan los requisitos existentes de rol y aislamiento de destinatarios (recipient-fencing);
no constituyen una transacción entre nodos. Un propietario más antiguo puede ejecutar el SDK compatible
propio de su aplicación sin reclamar capacidades más recientes de recibo de lanzamiento.

La configuración opcional `NODE_OPTIONS=--max-old-space-size=<MiB>` debe coincidir con el
valor registrado en el archivo. No se pueden atestiguar rutas de módulos, cargadores ni precargas
adicionales. Tras el inicio, el propietario verifica el punto de entrada de la aplicación, el entorno de ejecución y
el árbol de archivos instalado. El recibo de lanzamiento permite que la CLI y Console distingan el historial
de entregas de la versión que un proceso está ejecutando realmente.

### Interpretar un inicio remoto tras una respuesta perdida {#remote-start-evidence}

Una conexión interrumpida deja dos preguntas separadas. ¿Inició la aplicación el nodo receptor? ¿Puede el controlador confirmar qué versión se está ejecutando? Compruebe el recibo de lanzamiento del receptor, el recuento de aplicaciones en línea y el estado de salud de la aplicación antes de repetir un inicio.

El controlador puede leer el diagnóstico delimitado del receptor después de que se pierda una respuesta SSH. Distingue entre un resultado pendiente, un tiempo de espera agotado, una conexión perdida con el demonio y una configuración modificada. Un inicio parcial puede incluir el número de aplicaciones en línea. La salida CLI sin procesar permanece en el nodo receptor.

El aprovisionamiento puede esperar hasta dos minutos cuando las únicas comprobaciones sin finalizar son las primeras sondas de salud de Docker. Comprueba las mismas identidades de contenedor y el resultado completo del aprovisionamiento antes de la instalación de la aplicación.

### Fijar una pila local {#pin-a-local-stack}

Una pila local puede mantener el código de su aplicación separado de la copia de trabajo del desarrollador.
Su versión seleccionada identifica el archivo y el manifiesto utilizados para futuros inicios.
La configuración del proyecto registrado sigue proporcionando sus directorios de trabajo,
entorno, ubicaciones de datos e infraestructura. Una pila que nunca ha seleccionado
una versión continúa iniciándose desde su árbol de trabajo.

La admisión compara las entradas de código fuente de la configuración con el commit de la versión.
Las importaciones relativas pueden alcanzar configuraciones hermanas o archivos compartidos en cualquier lugar
del mismo repositorio; esos archivos y los directorios de configuración incluidos participan
en la comprobación. Tanto un enlace simbólico utilizado como su destino resuelto participan:
cambiar únicamente el enlace no puede seleccionar silenciosamente otra configuración con bytes actuales
idénticos. Todo enlace utilizado debe estar rastreado, incluidos los enlaces en rutas de directorios;
su destino resuelto debe permanecer dentro del mismo repositorio y no puede ser una entrada fuente
ignorada. Las mismas reglas cubren los enlaces utilizados por los archivos de configuración incluidos.
Los enlaces no rastreados o que escapan del repositorio, los destinos ignorados, el código importado fuera del repositorio
y el código fuente dentro de un submódulo de Git sin su propio enlace verificado rechazan la admisión.

Un error en el inventario de entradas detiene la preparación; no reduce silenciosamente el conjunto de
archivos comprobados. Los archivos de tiempo de ejecución ignorados ordinarios, como los secretos locales de la máquina
leídos explícitamente por la configuración, siguen siendo entradas de tiempo de ejecución cuyos bytes no se verifican
frente al commit de la versión. Esta excepción no hace admisibles el código importado ignorado ni
el destino ignorado de un enlace simbólico utilizado. Un recibo de código fuente no atestigua todos los
archivos o servicios externos que el código de configuración de confianza pueda leer.

1. Compile la versión del proyecto para el objetivo de ejecución local. Cada aplicación
   necesita una entrada empaquetada y un grafo completo de dependencias de producción. Las aplicaciones
   de arranque (bootstrap) deben resolver su propio adaptador compatible de Titan y Omnitron. De forma predeterminada,
   el bootstrap empaquetado es `dist/bootstrap.js`. Establezca el parámetro `releaseEntry` de la aplicación
   para seleccionar un archivo JavaScript compilado diferente dentro de su paquete.
2. Ejecute `omnitron --json stack prepare-release <project> <stack> <release>`.
   La preparación verifica los archivos y los prepara en un directorio privado.
   Puede ejecutarse mientras la pila sirve tráfico. Una preparación exitosa puede
   informar `prepared: true`, `ok: false`, `state: "requires-stop"`. Los archivos
   están listos, pero las aplicaciones activas aún utilizan el código anterior.
   Para una pila local con propietario independiente, `declarations: "refresh-required"`
   significa que el controlador necesita las declaraciones de este candidato específico antes
   de poder revisar la preservación. Un administrador ejecuta
   `omnitron topology refresh <project> <stack> --release <release>` mientras el
   despliegue actual sigue sirviendo tráfico. Inspeccione cualquier fallo de captura por aplicación.
   Compruebe de nuevo la admisión y ejecute `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run` para revisar los recursos reales antes de
   programar la detención. Una ubicación que requiera una detención seguirá informando ese estado.
3. Registre la selección actual mediante `omnitron --json stack status <project> <stack>`
   y acuerde una ventana de mantenimiento de la aplicación. Para mantener en ejecución las bases de datos y otros
   contenedores de la pila, revise
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` y luego
   ejecute el mismo modo con `--review <digest>`. Esto detiene las aplicaciones,
   deshabilita la reanudación automática y preserva la propiedad de la infraestructura y la
   versión seleccionada. Confirme cada recibo de detención antes de continuar. Omita
   `--keep-infrastructure` únicamente cuando el plan revisado incluya la eliminación de contenedores.
   Mantenga disponible la versión anterior o el árbol de trabajo para la recuperación.
4. Ejecute `omnitron stack start <project> <stack> --release <release>`. Verifique
   la disponibilidad de la aplicación y las comprobaciones de salud específicas del origen. Un inicio posterior
   simple, incluida la recuperación del controlador, selecciona el mismo manifiesto. Las recargas
   del proyecto preservan la entrada física de la versión.

El controlador almacena el ID seleccionado y el SHA-256 del manifiesto en SQLite. El propietario
mantiene las aplicaciones aisladas (fenced) mientras cambian sus definiciones. Si el propietario pierde
un acuse de recibo durante el cambio, inspeccione la pila antes de emitir un inicio explícito
para finalizar la operación. Los contenidos de la versión modificados o faltantes bloquean el lanzamiento.

Antes de probar la recuperación ante fallos del controlador, compruebe que
`execution.recovery.status` sea `ready` para la nueva generación. Detener o
iniciar una aplicación invalida el certificado anterior. Un fallo antes del
siguiente certificado deja al propietario residente sirviendo sus aplicaciones y
al supervisor esperando la reconciliación. Consulte [Recuperación tras un fallo
del backend](./backend-handoff.md#recovery-after-a-backend-crash).

Para revertir, confirme que las aplicaciones afectadas se hayan detenido y ejecute el mismo
comando de inicio con el ID de la versión anterior. Si el origen original era el
árbol de trabajo, utilice `omnitron stack start <project> <stack> --working-tree`.
La elección afecta a los reinicios posteriores. Las migraciones de bases de datos, las escrituras externas y
los eventos que llegaron durante el tiempo de inactividad necesitan su propio plan de compatibilidad y recuperación.
Una reversión de código no restaura esos datos.

Una fijación local requiere un propietario de ejecución independiente conectado en macOS o Linux
y el digest del ejecutable de Node registrado en el momento de la compilación. Una asignación propiedad de otro controlador
toma su versión de ese controlador. Una puerta de enlace (gateway) local que sirve un directorio
estático mutable del árbol de trabajo no puede utilizar esta selección de versión. Una aplicación
que dependa de un script o enlace simbólico fuera del archivo debe empaquetar esa dependencia
antes de poder ser fijada.

### Cambiar las aplicaciones de un stack local {#changing-a-local-stacks-applications}

Utiliza la misma preparación de lanzamiento, detención revisada e inicio explícito cuando un stack local añade o elimina aplicaciones. Un stack de desarrollo no fijado usa el mismo contrato de propietario con su configuración registrada. El propietario debe anunciar `stoppedStackReconciliation@1`. El comando de CLI `stack prepare-release` y la admisión de lanzamientos de Console muestran qué registros retenidos se retirarán. Un propietario anterior informa sobre la actualización de propietario requerida antes de que cambie el lanzamiento seleccionado.

1. Conserva la configuración anterior, el lanzamiento y el plan de recuperación de datos. Prepara la nueva configuración y el lanzamiento, incluidos los archivos completos del productor para cualquier aplicación importada. El hash del script de un worker compartido por sí solo no fija el SDK que importa.
2. Revisa y completa una detención de **todo el stack anterior**. Su inventario retenido incluye aplicaciones ya eliminadas de la configuración de destino. Usa `--keep-infrastructure` cuando sus bases de datos y otros contenedores deban permanecer activos.
3. Inicia el nuevo lanzamiento explícitamente. El propietario verifica las generaciones detenidas exactas, descarta los observadores de código fuente obsoletos, actualiza las definiciones retenidas y retira los registros fuera del grafo de destino. Luego admite el inicio normal ordenado por dependencias. Los registros, artefactos e infraestructura se conservan.
4. Verifica el lanzamiento observado y el estado de salud de cada aplicación. Después de una interrupción del controlador, inspecciona el estado real del propietario y reintenta explícitamente el inicio seleccionado. La recuperación en frío lee la misma selección de SQLite. El arranque y la reanudación automática nunca eliminan aplicaciones retenidas por sí solos.

Para revertir, detén el stack actual, restaura la configuración anterior y selecciona explícitamente su lanzamiento previo. Los registros retirados anteriormente se crean a partir de esos artefactos sellados originales. Un plan obsoleto, una salida de proceso no confirmada, una operación sin terminar o una escritura duradera fallida bloquean la transición; no se tratan como una eliminación exitosa.

Un stack de desarrollo separado puede proporcionar HMR mientras un stack de servicios compartidos mantiene su grafo sellado de productores. Dividir un stack mixto existente sigue requiriendo una detención revisada de todas las aplicaciones que pertenecen a ese stack anterior. Esto no proporciona una detención pública persistente ni una selección de origen por aplicación, y tampoco hace que un cambio de todo el stack sea seguro sin revisar los servicios compartidos a los que afecta.

### Modo de desarrollo y lanzamiento seleccionado {#development-mode-and-a-selected-release}

Un stack local puede ejecutar su árbol de trabajo registrado o un lanzamiento seleccionado. Un host local, una copia de trabajo del proyecto usada como `cwd` y `watch: true` no implican que el código en ejecución provenga de esa copia de trabajo. Inspecciona la identidad del lanzamiento observado y el punto de entrada de cada aplicación. Un servidor web estático empaquetado no ejecuta Vite ni proporciona HMR; editar la copia de trabajo no puede actualizar ese servidor.

La selección persistente actual se aplica a **todo el stack**. `stack start --working-tree` cambia los lanzamientos posteriores para todas sus aplicaciones y requiere una detención revisada de ese stack. `project reread` conserva un lanzamiento seleccionado. Actualmente no existe un cambio duradero por aplicación entre el código del árbol de trabajo y el de un lanzamiento. No reemplaces una carga útil instalada ni redefinas una entrada del propietario de forma privada para simularlo: eso elude la selección y puede perderse en una recuperación.

Una transición confiable por aplicación requiere la misma selección de origen persistida en el inicio, la relectura y los diagnósticos, junto con una transición del propietario limitada a las aplicaciones seleccionadas. Debe conservar otras identidades de proceso, sobrevivir a una interrupción del controlador y retener el origen anterior para revertir. Hasta que ese contrato esté implementado y calificado, un stack que contenga servicios científicos o de producción compartidos no debe cambiarse al modo de desarrollo como una solución para el frontend.

### Usar una aplicación de otro proyecto {#use-an-application-from-another-project}

Un consumidor puede fijar una aplicación desde un lanzamiento de productor compilado de forma independiente. El lanzamiento del productor ya debe existir en el almacén de lanzamientos del controlador. Obtén su ID y el `manifestSha256` exacto con `omnitron --json release show <release-id>`; Console muestra el mismo resumen en **Releases → Built with → Manifest SHA-256**. Registra ambos valores en la configuración del consumidor:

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

Compila el consumidor mediante el comando habitual `omnitron release build`. Este verifica las compuertas del productor, el tamaño y el resumen del archivo, la entrada congelada, el origen del paquete y el destino de ejecución. Un archivo antiguo sin esos registros no se puede importar. Un alias de consumidor cambia el nombre de la aplicación en su stack; no recompila el archivo ni reemplaza el SDK del productor. El consumidor transporta los bytes exactos del manifiesto del productor y su archivo, por lo que sigue siendo autónomo si el lanzamiento independiente del productor se elimina más adelante del almacén. Las importaciones anidadas conservan cada referencia de productor y sus resultados de compuerta independientes.

En **Releases → Artifacts**, expande el origen de una aplicación para ver el repositorio y el commit de su productor, el commit del SDK, el destino y la cadena de manifiestos. El texto de la CLI y el JSON muestran el mismo origen por aplicación. Los campos de origen de nivel superior del consumidor siguen describiendo su propia compilación. Estas son entradas de compilación registradas; las observaciones actuales de lanzamiento permanecen en **Deployment state**.

Las aplicaciones importadas utilizan actualmente una instalación de lanzamiento **local** verificada. Prepara y selecciona el lanzamiento del consumidor como se describió anteriormente. El ejecutable de Node, la ABI y la plataforma del productor deben coincidir con el propietario de ejecución local, y su propio adaptador y dependencias deben permanecer dentro del archivo. Su directorio de trabajo predeterminado es el paquete instalado. Un `cwd` explícito puede nombrar datos mutables externos, pero no debe reintroducir código de tiempo de ejecución ni dependencias de una copia de trabajo de desarrollo. Una entrada `releaseFrom` tampoco puede sobrescribir `bootstrap`, `script`, `releaseEntry`, `releaseRoot` ni habilitar un observador.

La preparación verifica el código sin ejecutar el arranque del productor. Los detalles de los requisitos previos y la topología permanecen desconocidos hasta que su declaración esté disponible a través del ciclo de vida normal de la aplicación; una importación sin resolver se informa explícitamente. Al reemplazar un lanzamiento seleccionado, las comprobaciones de migración comparan el paquete real del productor y sus archivos de migración existentes. La falta de procedencia previa o cambios en las migraciones aplicadas bloquean la actualización.

El despliegue remoto de una aplicación importada se rechaza antes de realizar cambios de aprovisionamiento o registro. Requiere declaraciones de despliegue capturadas por el productor y un propietario remoto compatible; una importación local no otorga esas capacidades. Los propietarios locales anteriores pueden ejecutar el paquete verificado sin informar un recibo de lanzamiento. El lanzamiento seleccionado y los archivos inspeccionados siguen siendo evidencia útil, pero ninguno se presenta como una identidad confirmada del proceso actual.

### Montar un artefacto de lanzamiento en un servicio Docker local {#mount-a-release-artifact-in-a-local-docker-service}

Usa `infrastructure.artifactVolumes` cuando un servicio, como una puerta de enlace, necesite archivos incluidos en un artefacto de aplicación. Por ejemplo, una puerta de enlace puede servir el directorio `dist/public` de una aplicación fijada llamada `web`:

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

Declara `web` en `apps`. Establece `enabled: false` cuando la puerta de enlace sirva sus archivos y el stack no deba iniciar ningún proceso web. El compilador de lanzamientos incluye el artefacto referenciado, verifica la declaración de montaje y registra cualquier programa de migración declarado. Compilar el primer lanzamiento del consumidor no requiere ningún stack en ejecución ni una instalación existente del consumidor.

Antes de iniciar el stack, prepara y selecciona el lanzamiento del consumidor. Omnitron verifica la carga útil instalada y monta su directorio en modo de solo lectura en `target`. El diagnóstico del stack en la CLI y en Console indica el nombre de la aplicación, el servicio y el destino que aún esperan selección. La topología puede mostrar el servicio declarado antes de que se instale su artefacto.

### Leer el origen de la aplicación en ejecución {#read-the-executing-applications-origin}

Una aplicación empaquetada puede usar el punto de entrada público `@omnitron-dev/omnitron/runtime` para asociar su salida duradera con los bytes admitidos para su lanzamiento. El arranque normal de Omnitron proporciona `RUNTIME_CONTEXT` mediante la inyección de dependencias de Titan antes de que se inicialicen los proveedores tempranos. Esto no añade una dependencia de Omnitron al propio Titan.

`InstalledRuntimeContext` tiene dos estados explícitos:

| Estado | Significado | Comportamiento de la aplicación |
| --- | --- | --- |
| `verified` | La entrada compilada, la carga útil instalada, el enlace del SDK, el ejecutable de Node y las opciones permitidas coinciden con el recibo privado de instalación. | Registra la identidad del productor y del consumidor junto con la nueva salida. |
| `unavailable` | El entorno de desarrollo o una instalación heredada no tiene un contrato de origen compatible. | Informa procedencia desconocida o rechaza una operación que la requiera. |

Los metadatos malformados, una carga útil modificada o un entorno de ejecución que no coincide lanzan `RuntimeOriginVerificationError`. Estos fallos nunca se convierten en un contexto no disponible. Los procesos secundarios de arranque verificados deben cargar los módulos compilados desde la misma instalación comprobada. El desarrollo en el árbol de trabajo conserva su ruta de carga habitual.

El contexto verificado contiene `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` y `observedAt`. Los artefactos importados conservan el lanzamiento, manifiesto, archivo, commit del proyecto y commit del SDK del productor original. El consumidor registra por separado el lanzamiento seleccionado y el alias de la aplicación. La preparación local y la generación remota de recibos utilizan el mismo mapeo de origen. Cuando un propietario compatible verifica un enlace de consumidor, la CLI y Console agrupan sus aplicaciones bajo ese lanzamiento seleccionado y conservan a cada productor original en la evidencia expandida. Por lo tanto, diferentes productores dentro de un mismo lanzamiento de consumidor no se confunden con despliegues en conflicto. La evidencia de consumidor faltante o malformada nunca se convierte en una selección confirmada; los recibos de lanzamiento heredados conservan su significado original.
Las importaciones remotas siguen sujetas a las restricciones de despliegue descritas anteriormente.

`ownerAttestation` es explícitamente `null`: la verificación de la carga útil en el arranque no es un recibo de lanzamiento del propietario del proceso ni una verificación continua de la memoria en ejecución. Un propietario anterior puede ejecutar la aplicación mientras su identidad de lanzamiento permanece sin reportar. El SDK de la aplicación no puede añadir capacidades de propietario no soportadas.

Para un script compilado independiente, llama a `verifyInstalledRuntime(new URL(import.meta.url))` antes de comenzar el trabajo. Esto verifica la entrada real del script; las variables de entorno, el Git HEAD de una copia de trabajo y una versión de paquete no son sustitutos. Los DTO de navegador pueden usar `ArtifactIdentity`, `assertArtifactIdentity` y `parseArtifactIdentity` desde `@omnitron-dev/omnitron/runtime/identity` sin importar APIs del sistema de archivos o de procesos. El análisis valida los seis campos de identidad; no admite un artefacto ni demuestra que un llamador haya proporcionado metadatos veraces.

Para un recopilador de datos, confirma una sesión de ingesta con este contexto antes de abrir un flujo externo y conserva esa identidad de sesión durante todo el procesamiento posterior. No reetiquetes filas históricas ni mensajes de otro productor con el entorno de ejecución actual del agregador. Mantén explícita la evidencia histórica ausente.

### Empaquetar un lanzamiento específico del proyecto {#package-a-project-specific-release}

Usa el punto de entrada sin interfaz `@omnitron-dev/omnitron/release-archive` cuando un proyecto añada su propio manifiesto firmado o artefactos nativos. Llena un directorio de preparación limpio con los archivos aprobados y luego genera los hashes antes de añadir tu manifiesto.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` rechaza los enlaces simbólicos. El escritor de archivos también admite enlaces relativos internos para grafos de dependencias, ordena las entradas, conserva los bits de ejecución y elimina las marcas de tiempo del sistema de archivos. La creación exclusiva protege un lanzamiento existente cuando dos compiladores terminan al mismo tiempo.

## Compilar e inspeccionar {#build-and-inspect}

Registra el proyecto y haz commit de su `pnpm-lock.yaml`. El commit del proyecto
seleccionado determina cómo obtiene el controlador el framework.

- **Registro de paquetes.** Declara `@omnitron-dev/omnitron` en un importador del espacio de trabajo.
  El controlador resuelve la configuración de registro del proyecto, comprueba los
  archivos originales frente a los resúmenes SHA-512 del archivo de bloqueo, verifica su commit
  de origen común y comprueba los archivos del paquete instalados. No es necesaria una copia local
  hermana de Omnitron. Los archivos deben contener un `gitHead` completo; los paquetes más antiguos sin
  esa evidencia no pueden establecer su commit del framework. Las credenciales del registro
  pertenecen a la configuración del gestor de paquetes, no al manifiesto de lanzamiento.
- **Archivos del framework confirmados en Git.** Un espacio de trabajo puede fijar tarballs locales del framework
  en Git. Proporciona el commit de origen exacto con `--omni-commit <sha>`.
  El compilador de lanzamientos compila de forma independiente ese commit desde la fuente seleccionada,
  compara el contenido de los paquetes con los archivos, comprueba los resúmenes SHA-512 del archivo de bloqueo
  y verifica los archivos de paquete instalados. No es obligatorio ningún proveedor de alojamiento ni nombre
  de rama. Un manifiesto escrito por el proyecto consumidor no puede establecer por sí solo
  el origen del paquete.
- **Checkout enlazado.** Para el desarrollo del framework, apunta los enlaces del espacio de trabajo a un
  único checkout de Omnitron. El controlador compila los paquetes enlazados desde su
  clon limpio. Mezclar paquetes del framework enlazados y de registro hace fallar la compilación.

### Leer el resultado de la compilación {#read-the-build-result}

Un manifiesto conservado significa que el empaquetado finalizó; no significa que el lanzamiento haya superado
sus comprobaciones. La CLI y la Consola interpretan los mismos resultados registrados de compuertas y artefactos.
`release build` sale con **0** solo cuando todas las comprobaciones registradas se superaron y ningún artefacto
falló, **1** ante una comprobación o artefacto fallido, y **2** cuando las comprobaciones están ausentes o
sin finalizar (incluidos `--skip-gates`, tiempos de espera agotados y comprobaciones terminadas por señal). Un fallo tiene
prioridad sobre las comprobaciones sin finalizar. Las señales y las excepciones de compilación anteriores conservan
sus códigos de salida habituales distintos de cero.

La Consola marca una compilación sin éxito como fallida, muestra el motivo específico de la compuerta o
del artefacto y conserva su ID de lanzamiento, manifiesto, registros y resultados individuales
para su diagnóstico. Las comprobaciones de compilación exitosas no autorizan el despliegue: la admisión de destino,
fuente, tiempo de ejecución, rol y ciclo de vida sigue ejecutándose al seleccionar el lanzamiento.

### Elegir una fuente de SDK {#choose-an-sdk-source}

La ubicación del repositorio y la confianza son aspectos independientes. Omnitron utiliza Git en lugar
de la API de un proveedor de alojamiento para inspeccionar el historial de origen. GitHub, GitLab, servidores
privados, réplicas y repositorios locales utilizan el mismo contrato. El repositorio del paquete
oficial es un valor predeterminado proporcionado por sus metadatos, no un requisito de
la plataforma.

Mantén los valores predeterminados del proyecto junto a sus compuertas de lanzamiento existentes en el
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

`repository` selecciona la fuente real del SDK. `ref` es opcional: una referencia completa
`refs/heads/...` exige que el commit exacto pertenezca a esa rama; una referencia completa
`refs/tags/...` exige que coincida con esa etiqueta. Omitirla no implica `main`.
La configuración se lee desde el commit del proyecto seleccionado. La selección sigue un único
orden: una anulación de compilación, `omnitron.framework` confirmado en Git y, después, los metadatos
del repositorio del paquete del framework bloqueado. Los paquetes heredados sin metadatos de
repositorio utilizan el repositorio declarado del paquete compilador. El desarrollo enlazado utiliza
su checkout enlazado a menos que se seleccione una fuente explícita. Una configuración explícita
inválida falla en lugar de seleccionar silenciosamente otra fuente.

Una anulación deliberada por compilación reemplaza esa selección:

A través de la Consola o de RPC, seleccionar otro repositorio del SDK o proporcionar cualquier
anulación de entorno no vacía requiere una sesión de administrador vigente y una
intención de auditoría duradera antes de que comience la compilación. Los scripts de origen y los ajustes
de entorno para Git, gestores de paquetes o intérpretes pueden ejecutar código como el
usuario del sistema operativo del controlador. La auditoría registra los nombres de las variables de entorno, nunca sus
valores. Un objeto de entorno vacío no constituye una anulación.
Los operadores pueden seguir compilando proyectos registrados utilizando la configuración de origen confirmada en Git
y el entorno existente del controlador. La CLI local opera con el acceso existente del usuario del sistema operativo
que la invoca; la validación del entorno sigue aplicándose.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Las integraciones y los formularios del navegador pueden validar la misma solicitud con la función pura
`parseFrameworkSource` de `@omnitron-dev/omnitron/release-source`.
Devuelve el contrato `FrameworkSource` y rechaza campos desconocidos, referencias
ambiguas y credenciales; no obtiene código ni concede permiso para compilar.

El cuadro de diálogo de compilación de la Consola expone las mismas opciones bajo **Fuente del SDK**. Las compilaciones
ordinarias no necesitan campos adicionales. La CLI y la Consola informan el repositorio seleccionado, la referencia
y el commit exacto en el progreso de la compilación. Las anulaciones se registran junto con la solicitud de compilación, y
el manifiesto resultante conserva el repositorio resuelto, el commit exacto y cualquier
referencia requerida. La Consola deshabilita las anulaciones si no se dispone de acceso de administrador vigente o
cuando un controlador más antiguo no informa compatibilidad; esos controladores conservan su
comportamiento previo de selección de fuente.
Las credenciales deben permanecer en el agente SSH o en el asistente de credenciales de Git; las URL que contengan
contraseñas o tokens HTTP se rechazan antes de registrar la solicitud.

Las descargas del registro utilizan la propia configuración, autenticación y cliente HTTP de pnpm.
El espacio de trabajo limpio seleccionado proporciona `pnpm-workspace.yaml` y `.npmrc`; la configuración
del usuario proporciona las credenciales, incluidos los comandos `tokenHelper` exclusivos del usuario.
Los registros de ámbito, TLS y opciones de proxy siguen la misma precedencia que la instalación
congelada. La verificación de descargas nunca ejecuta hooks del ciclo de vida de los paquetes ni de `.pnpmfile`.
Los bytes comprimidos originales deben coincidir con el SHA-512 confirmado antes de que su
contenido pueda establecer la identidad del paquete.

Ejecuta el controlador en un entorno ordinario sin redirecciones de repositorio u objetos de Git
como `GIT_DIR` o `GIT_OBJECT_DIRECTORY`. La verificación de fuentes rechaza
estas anulaciones porque pueden cambiar qué repositorio se inspecciona. El
ejecutor de lanzamientos hereda las claves del entorno ambiental. Una solicitud de registro interna
que requiera eliminar una clave se rechaza antes de iniciar un trabajador; un entorno
parcial no se trata como un entorno de proceso aislado. Los asistentes de credenciales de Git
y la configuración SSH siguen estando disponibles.

### Compilar desde fuentes locales {#build-from-local-sources}

El checkout local de Git del proyecto registrado proporciona su commit seleccionado; no se requiere un
servicio de alojamiento de proyectos accesible para clonar esas entradas locales.
Usa un repositorio de SDK local de forma explícita cuando su commit solo esté disponible en la
máquina de compilación:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

El compilador sigue creando clones limpios, ejecutando la instalación congelada y las compuertas
declaradas, y verificando el contenido de los archivos. Se requieren dependencias preparadas o un registro
accesible; elegir Git local no hace disponibles los paquetes faltantes.
Para una compilación completamente sin conexión, prepara primero esas dependencias y cualquier fixture de compuerta.

La publicación de fuentes es una observación independiente en tiempo de compilación. Un repositorio local
puede ser una entrada de compilación válida sin estar publicado de forma remota. Un fallo de red
o una ascendencia no disponible queda como **sin verificar**, no es evidencia de que un commit no esté
publicado. Las ramas de seguimiento remoto en caché por sí solas no establecen la publicación.
La política `release.requireOnRemote` de la pila decide si se requiere una publicación remota
confirmada para el despliegue. Cuando se omite o es `false`, la publicación no es un
requisito previo; un lanzamiento debe seguir cumpliendo todos los demás requisitos.
Un valor explícito `true` sigue aplicándose, incluso para los productores importados. Las anulaciones
de fuente no omiten las compuertas, las comprobaciones de suma de verificación ni esa política. Estos estados nunca indican dónde se está
ejecutando una aplicación. El uso sin conexión también requiere que las fuentes seleccionadas, las dependencias
y las compuertas declaradas estén disponibles en ese entorno.

En la Consola, **Lanzamientos → Compilado con** y el comando de la CLI `omnitron release show`
identifican la fuente del framework y el recuento de paquetes. Usa `--json` en la CLI para
inspeccionar las versiones de npm registradas y los resúmenes de integridad. En una pila remota, un
lanzamiento de registro requiere un propietario de ejecución verificado y un destino de Node compatible.
Su SDK de aplicación sigue siendo el grafo empaquetado exacto identificado por el productor;
no tiene que compartir el commit del SDK del propietario. Una actualización del backend por sí sola puede
dejar a un propietario más antiguo a cargo de las aplicaciones.

La admisión de lanzamientos obtiene evidencia nativa a través de las mismas credenciales SSH registradas,
verificación de host y endpoint privado de Netron que la instalación. No
infiere la compatibilidad a partir de la versión pública del demonio ni exige que una
aplicación utilice el SDK del controlador. La sonda actual de propietario gestionado remoto
admite instalaciones de systemd en Linux; la instalación local verifica su propietario
residente y su ejecutable nativo en el host local. Un cambio de propietario o de concesión
del controlador invalida la prueba. Un propietario no disponible, un destino incompleto o un
demonio acoplado produce un rechazo antes de cualquier migración o reinicio de aplicación. Repara
la condición indicada y repite la comprobación del lanzamiento; cambiar una marca de compilación no
establece compatibilidad.

Fija `--project-commit` para reproducir una compilación. Para fuentes enlazadas,
`--omni-commit` selecciona una revisión. Para paquetes de registro, comprueba el commit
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
`current-<project>-<stack>` faltante no identifica otra compilación: el montaje
original permanece protegido contra la limpieza por retención. Las pestañas del navegador existentes mantienen
el acceso a sus recursos con hash de contenido cuando se publica una compilación más reciente.

`--keep-source` conserva los clones de compilación tras un resultado exitoso. `--skip-gates` registra
las compuertas como no ejecutadas; no produce un lanzamiento verificado apto para una
pila que requiera esas compuertas.

Para ejecutar las comprobaciones existentes del espacio de trabajo como compuertas de lanzamiento, declara los nombres
de sus scripts en el `package.json` del espacio de trabajo. Por ejemplo, establece
`"omnitron": {"release": {"gates": ["typecheck", "test"]}}` cuando ambos scripts
existan. Cada uno se ejecuta mediante `pnpm run` en orden. Un script fallido o interrumpido
deja cada compuerta posterior marcada como `not-run`. Usa una sola definición de compuerta por espacio de trabajo.
Un proyecto que proporcione tanto esta lista como `scripts/gates.mjs` falla la validación.

Lee los resultados de las compuertas y la lista de artefactos antes del despliegue. El manifiesto
describe qué se compiló; el registro de auditoría del demonio describe qué lanzamiento
tomó una pila.

## Comprender qué se compila y qué está en ejecución {#understand-what-is-built-and-what-is-running}

Un proyecto posee múltiples stacks. Una release es una compilación almacenada que puede desplegarse en varios stacks; compilarla o descargarla no inicia ninguna aplicación. Mantenga estas observaciones por separado:

| Evidencia | Qué establece |
| --- | --- |
| Manifiesto de release | Commits de origen, puertas de compilación y artefactos empaquetados |
| Inventario actual del stack | Estado observado de procesos, recuentos de aplicaciones y accesibilidad de nodos |
| Último despliegue registrado | El registro de auditoría `stack.start` más reciente para ese stack |
| Atestación | Qué midieron las sondas, en qué stack y en qué momento |
| Instantánea de publicación en Git | El resultado registrado de publicación del código fuente en tiempo de compilación; las nuevas compilaciones consultan el origen declarado |

En Console, seleccione el proyecto y abra **Releases**. **Deployment state** enumera sus stacks, ubicación, recuentos de aplicaciones en ejecución/configuradas y el último despliegue registrado. La misma vista aparece en los detalles de la release y del stack. Los enlaces de stack y release conectan estas vistas. La lista de artefactos contabiliza el almacenamiento en el controlador dentro del filtro de proyecto seleccionado. No es un recuento de despliegues activos. **High host load** registra cuando el promedio de carga de cinco minutos de un host de compilación supera su número de núcleos de CPU al finalizar las comprobaciones; los resultados de las puertas permanecen separados.

Por ejemplo, `dev: stopped, Apps 0/6` y `test: running, Apps 6/6` describen dos stacks configurados en los que solo el stack remoto está en ejecución. Una release histórica junto a `test` no demuestra que esos procesos sigan usando esa compilación tras actualizaciones posteriores. Los propietarios actualizados informan recibos de lanzamiento verificados: el ID de release, el SHA-256 del manifiesto original, el SHA-256 del artefacto, el ID de lanzamiento y la hora de verificación acompañan a cada observación de proceso. Console muestra **Launch release verified** únicamente cuando cada aplicación en ejecución observada cuenta con evidencia de lanzamiento completa y coherente. Los pares ausentes, propietarios heredados, manifiestos en conflicto y releases mixtas permanecen explícitos. Un recibo identifica el artefacto admitido en el lanzamiento; no inspecciona de forma continua el código ya cargado en memoria. Nunca infiera la identidad de lanzamiento a partir del último registro de auditoría, un nombre de directorio o un marcador de caché de compilación. Un nodo inaccesible o una solicitud de inventario fallida permanece en estado desconocido, no detenido ni vacío. Los recibos de lanzamiento confían en el nodo, en su propietario de proceso y en el sistema de archivos local; no son atestaciones remotas firmadas frente a un host comprometido ni frente a otro proceso con los mismos privilegios de usuario del sistema operativo.

El propietario también informa la `generation` actual de la aplicación, de forma independiente al `launchId` de su recibo. El lector compartido exige que ambos coincidan cuando el propietario suministra una generación. Esto abarca workers en hilos, grupos de procesos y aplicaciones exclusivas de workers que carecen de un único PID principal; `pid: null` no significa que dicha aplicación se haya detenido. El reemplazo de un proceso hijo invalida el recibo actual. En aplicaciones instaladas, el reemplazo automático repite la verificación original del ejecutable y del entorno del cargador antes de iniciar el proceso. Una vez estabilizada la membresía, el propietario vuelve a comprobar la release instalada y confirma únicamente los hijos del supervisor y los workers del grupo exactos y activos observados durante toda esa comprobación. Un archivo modificado, una admisión fallida, un worker ausente o una detención concurrente mantienen el motivo explícitamente como **unreported**. Por lo tanto, el reciclaje normal de workers puede recuperar un recibo verificado sin reiniciar toda la aplicación. Un redimensionamiento completado parcialmente puede confirmar los miembros reales; la disponibilidad y el recuento de workers solicitado permanecen como observaciones separadas.

Una generación obsoleta o malformada no puede rescatarse mediante un PID positivo. Los propietarios anteriores sin generación conservan su lectura basada en PID; las aplicaciones sin un PID principal permanecen como **unreported** hasta que un propietario actualizado pueda observar su lanzamiento. Una actualización exclusiva del backend no puede inventar esta evidencia faltante. En stacks distribuidos, cada réplica física mantiene su propia generación y recibo; una fila agregada nunca sustituye a una réplica no disponible.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Este comando de solo lectura utiliza el mismo modelo que Console. El código de salida `0` indica que las observaciones disponibles resuelven el informe; `2` indica evidencia incompleta, incluida una release actual no reportada o un historial/inventario no disponible; `1` indica un fallo del comando. La salida JSON separa `inventory`, `history` y `runningRelease` por stack. Los formatos JSON anteriores de `list` y `show` conservan `deployedOn` por compatibilidad e identifican su significado mediante `deploymentEvidence: "audit-history"`.

Cuando falte evidencia de lanzamiento o una instalación pueda haber cambiado, utilice **Inspect installed files** en la fila Deployment state del stack, o `--inspect-installed` en la CLI. Esta es una operación explícita de solo lectura disponible para observadores; nunca se ejecuta durante el sondeo de estado ni reinicia aplicaciones. El nodo vincula su lectura a observaciones recientes del propietario sobre el proceso, la hora de inicio y el punto de entrada, y luego calcula los hashes de los archivos retenidos y del bootstrap actual. El controlador compara el SHA-256 del archivo **y el recuento de bytes** con cada manifiesto de proyecto coincidente.

El resultado separa una release base retenida de las modificaciones instaladas. Un bootstrap alterado o una compilación de framework reportada diferente figura como **modified**. Los artefactos reutilizados pueden coincidir con varias releases: todos los candidatos permanecen visibles como ambiguos. Un bootstrap coincidente es solo una comprobación parcial de la instalación; no se han verificado otros archivos ni la memoria cargada. Las observaciones en disco nunca crean recibos de lanzamiento. Los archivos faltantes, backends de nodo no compatibles, marcas de compilación no disponibles, errores de catálogo y cambios ocurridos durante la inspección permanecen explícitos, en lugar de convertirse en una falsa coincidencia. La salida JSON añade una colección `installed` independiente sin modificar `runningRelease`; las modificaciones, la ambigüedad o una inspección incompleta también devuelven el código de salida `2`.

La inspección está acotada: un escaneo por nodo, un máximo de 32 identificadores de aplicación, ocho archivos por instalación, 512 MiB por archivo y 2 GiB de entrada de archivos por nodo. Los subprocesos de archivo tienen un límite de diez segundos y salida acotada; el trabajo en disco del nodo tiene un límite de 45 segundos. Un stack inspecciona como máximo 16 nodos con cuatro solicitudes concurrentes e informa de los nodos excluidos por el presupuesto de tiempo. Las instalaciones más grandes o las fuentes faltantes requieren una investigación de integridad independiente. No se aceptan rutas de archivo, variables de entorno ni contenidos de archivo del observador.

La etiqueta neutral **History: test** indica un despliegue registrado. **Git: publication recorded** indica que el manifiesto registró un resultado positivo de publicación del código fuente. **Git: unpublished source** indica que registró un resultado negativo, incluida una fuente explícitamente local. **Git: unverified** indica que el compilador no pudo establecer la publicación. Estas etiquetas describen evidencia del código fuente, no la ejecución en localhost, el estado de carga en el almacén de artefactos ni la disponibilidad actual de un servidor Git.

Las nuevas compilaciones consultan las ramas y etiquetas actuales del origen declarado. Las referencias remotas en caché por sí solas no pueden establecer la publicación. Los manifiestos anteriores conservan la observación más débil de seguimiento remoto realizada por su compilador; actualizar Console no refuerza ni reescribe esos recibos. Vuelva a compilar para obtener la nueva observación. La política de stack `requireOnRemote` existente continúa evaluando el resultado registrado para que una actualización no invalide silenciosamente las releases fijadas ni la reversión.

Las configuraciones importadas conservan su espacio de nombres de ejecución. El estado de despliegue une ese espacio de nombres con el proyecto/stack canónico y elige el registro más reciente. Los registros en conflicto o las marcas de tiempo no válidas permanecen como incertidumbre explícita; no se requiere ningún registro adicional del proyecto.

El punto de entrada compatible con el navegador `@omnitron-dev/omnitron/release-reading` exporta `readReleaseDeploymentState`, `stackDeploymentHistory` y `readSourcePublication` para otros clientes. Compone las API de stack y auditoría existentes sin aprovisionar, iniciar, detener ni desplegar nada.

## Identidad de dependencias {#dependency-identity}

Para el desarrollo local con el SDK, ejecute `omnitron sdk init` para instalar o actualizar el hook de pnpm administrado. Las anulaciones relativas `file:` y `link:` se resuelven desde el espacio de trabajo consumidor en el perfil de desarrollo, incluidas las dependencias transitivas. Utilice `omnitron sdk registry` para paquetes publicados o `omnitron sdk vendored` para archivos confirmados en el repositorio.

El paquete local incluye los paquetes del espacio de trabajo y las anulaciones locales de archivos `file:`. Consulta a pnpm por las anulaciones efectivas, valida el nombre del paquete de cada archivo y registra su versión y SHA-256 en `BUNDLE.json`. El destino instala esos mismos bytes. Un archivo ausente o un archivo fuera de su espacio de trabajo de origen hace fallar la compilación en lugar de seleccionar silenciosamente el paquete publicado. La copia se vuelve a verificar antes de completar el paquete; modificar un archivo durante el empaquetado hace fallar la compilación. El contenido del archivo, la configuración de resolución y los archivos de bloqueo también participan en la caché de compilación de la aplicación, incluidos los reemplazos con la misma versión.

Las dependencias directas y las dependencias opcionales utilizan la misma anulación que los consumidores transitivos. También se conservan las anulaciones de versión del registro. Los binarios específicos de plataforma se instalan en el destino; un árbol `node_modules` de macOS nunca se copia a Linux. Después de publicar una dependencia en npm, actualice su versión y archivo de bloqueo, elimine su anulación de archivo local y verifique una instalación limpia antes del despliegue.

### Verificar una dependencia desde el registro {#promoting-a-dependency-from-npm}

Para una release coordinada de Xec o Kysera, compare cada versión exacta con el SHA-512 guardado por el publicador. Una carga aceptada, una etiqueta de distribución y un tarball descargable pueden hacerse visibles en momentos distintos. Descargue por nombre de paquete y versión exacta desde una caché nueva para ejercitar el mismo índice que una instalación. Si esta lectura devuelve `ETARGET` después de que npm haya aceptado la carga, conserve el recibo original y reintente la lectura a medida que se actualice el índice del registro.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.10'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Compare el SHA-512 de los bytes descargados tanto con la integridad del registro como con el recibo de preparación. Una vez que todo el lote coincida, actualice los manifiestos y el archivo de bloqueo conjuntamente. Mantenga cualquier excepción de antigüedad mínima de release acotada a una versión de paquete exacta y verificada. Ejecute dos compilaciones desde copias limpias independientes con el mismo ejecutable de Node, versión de pnpm y destino. Compare el runtime, los archivos de aplicación y los recursos estáticos, y luego pruebe la admisión de los archivos resultantes frente al runtime de destino. Los registros de releases activas siguen haciendo referencia a sus resúmenes originales.

### Seguir una transferencia remota {#following-a-remote-transfer}

Abra **Deployments** en el espacio de trabajo del proyecto o ejecute `omnitron --json stack progress <project> [stack]`. Cada inicio de stack remoto asigna un ID de operación al aprovisionamiento y la entrega entre sus nodos. Expanda **Transfer details** para copiar ese ID, la marca de tiempo o la release seleccionada. Dos stacks que comparten un host y un nombre de aplicación tienen observaciones independientes. El último informe de cada stack, nodo y aplicación se mantiene en la memoria del controlador. Un controlador anterior puede proporcionar informes sin identidad de espacio de trabajo. Console los mantiene detrás de un control explícito. Utilice **Audit** para consultar los inicios registrados y **Releases** para obtener evidencia de qué artefacto cargó un proceso.

## Validar copias de código fuente vinculadas {#validate-linked-source-checkouts}

Las aplicaciones en desarrollo pueden compartir una copia hermana de Omnitron. El compilador de releases reproduce esa disposición relativa mediante clones limpios de commits fijados. Las herramientas de aplicación pueden usar la misma validación a través del punto de entrada exclusivo de Node `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

El planificador rechaza múltiples raíces de origen externas, destinos fuera del espacio de trabajo y disposiciones que escapen del directorio de compilación aislado. Las herramientas también deben comprobar que los enlaces instalados y los manifiestos de paquete existan. Las dependencias publicadas no necesitan una disposición de copia hermana. No sustituya esta validación por un recuento permitido de enlaces: añadir un módulo de framework no cambia si una disposición es reproducible.

## Verificar el sistema desplegado {#verify-the-deployed-system}

Una atestación registra lo que las sondas midieron sobre un release en un stack con nombre.
El éxito de la compilación por sí solo no garantiza que la aplicación desplegada funcione.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` prepara las sondas propias del release en el nodo del stack y las ejecuta
bajo su concesión (*lease*) de despliegue. El proyecto proporciona su implementación de sondas.
El daemon registra los resultados y la procedencia de las fuentes de las sondas.

Para enviar en su lugar un resultado ya recopilado:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Usa un solo modo de entrada: `--on-node` o `--from`. El daemon comprueba la vigencia de la
atestación frente al historial de despliegues. Un fallo registrado en una sonda sigue siendo un
fallo; almacenar el resultado no lo convierte en una compuerta aprobada.

## Mover un release entre máquinas {#move-a-release-between-machines}

Configura `releaseStore` en la configuración del daemon y guarda su credencial
en la bóveda. Los comandos de transferencia usan el almacén de artefactos:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Una operación `pull` verifica el release recibido antes de hacerlo disponible localmente.
`--root <dir>` cambia el directorio raíz local de releases. `push --repair` reescribe objetos
cuando se detecta que un almacén está dañado; es una operación explícita de reparación.

### S3 privado en un nodo de compilación {#private-s3-on-a-build-node}

Un mismo bucket S3 puede dar servicio a compiladores (*builders*) en diferentes máquinas. Usa su endpoint HTTPS cuando los compiladores puedan alcanzarlo directamente. Para un servicio MinIO enlazado a *loopback*, configura el compilador en el host de almacenamiento con su endpoint local. En los demás compiladores, añade una ruta SSH hacia el mismo bucket en la configuración del daemon. Omnitron usa Xec para abrir un socket de reenvío privado para cada transferencia. La CLI, los trabajos de compilación y la Console usan la misma configuración.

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

La cuenta de servicio SSH solo necesita reenvío local hacia la dirección *loopback* numérica y el puerto declarados. Restringe su clave a ese destino. Mantén deshabilitadas las sesiones de shell, el reenvío de agente, los PTY y el reenvío remoto. Una clave privada cifrada puede indicar el nombre de una entrada de la bóveda en `ssh.passphrase`. Antes de habilitar la ruta, verifica la huella digital (*fingerprint*) del servidor SSH mediante el registro del nodo u otro canal de confianza. La clave S3 controla el acceso de forma independiente. Limita el alcance de cada escritor a los objetos de su proyecto y concede a los lectores únicamente el acceso necesario para obtener releases verificados.

Ejecuta `omnitron release preflight` o abre **Releases → Compilar un release** para ver el destino configurado. Esta inspección lee la configuración. Confirma la entrega real publicando un release verificado, descargándolo con `pull` en otro host y comparando el SHA-256 del índice. Una ruta SSH cerrada aborta la transferencia. Repetir la operación comprueba el índice en S3. Los endpoints de *loopback* en máquinas distintas apuntan a servicios separados a menos que la ruta esté configurada. Actualiza todos los clientes participantes antes de introducir la configuración SSH opcional o de escribir índices de formato 2 en un bucket compartido.

Para un almacén compartido, emite credenciales de escritura independientes para el prefijo de cada proyecto y credenciales de solo lectura para sus consumidores. Concede a los escritores permisos de PUT condicional y GET sobre los objetos de su proyecto. Mantén la identidad administrativa en el host de almacenamiento. Valida el acceso con un release sintético antes de asignar un perfil operativo. Un lector debe fallar al intentar escribir, un compilador debe fallar al intentar escribir en el prefijo de otro proyecto y un GET anónimo de un índice conocido debe fallar. Compara el resumen (*digest*) real del índice y los bytes del archivo comprimido tras un `pull` en cada host participante y después de una transferencia interrumpida.

Una cuenta OpenSSH exclusiva para reenvío puede usar `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` y `MaxSessions 0`. Deshabilita el reenvío de sockets Unix y el reenvío inverso, el reenvío de agente, X11 y la asignación de PTY para esta cuenta. Emite una clave independiente por nodo y haz que las claves públicas autorizadas sean legibles por la cuenta. Confirma la política efectiva con `sshd -T -C` y prueba tanto un destino permitido como uno rechazado. Guarda las credenciales SSH y las credenciales S3 en las bóvedas de sus respectivos nodos.

Comprueba el soporte de seguridad del servidor S3, así como su compatibilidad con escrituras condicionales. La imagen archivada de MinIO Community de septiembre de 2025 acepta escrituras falsificadas con tráileres sin firmar bajo las condiciones documentadas en el aviso del proveedor. Un bucket aislado y una red privada no verifican la firma de una petición. [Aviso de seguridad de MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Conservar artefactos recuperables {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Sin `--yes`, la limpieza (`prune`) informa qué eliminaría. Cuando se aplica la limpieza,
se protegen los releases nombrados por los registros de despliegue más recientes. Si ese historial no está disponible
o un release registrado carece de identidad, la limpieza aplicada normal se rechaza. Esta
protección no atestigua la identidad del proceso actual; conserva explícitamente los artefactos de recuperación
e investiga los despliegues fuera de banda antes de eliminar.

Conservar un artefacto es solo una parte de la recuperación. Una aplicación anterior
debe seguir siendo compatible con el esquema actual. Consulta
[Preparación para producción](../deployment/production-readiness.md).

## Integración de herramientas del proyecto {#project-tool-integration}

Las sondas específicas de la aplicación y las herramientas de cuenta pertenecen al repositorio
de la aplicación. Omnitron proporciona el transporte entre nodos, la coordinación de despliegues y
las direcciones de los contenedores.

El entorno del contenedor usa `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` y `<PROJECT>_GATEWAY_CONTAINER`. El espacio de nombres
proviene del nombre del proyecto registrado, convertido a mayúsculas y con los signos de puntuación reemplazados
por guiones bajos. Los valores usan el prefijo real de los contenedores del stack. Por lo tanto, un proyecto
llamado `sample` recibe `SAMPLE_PG_CONTAINER`, incluso si sus
contenedores usan un prefijo personalizado.

Este contrato permite que una aplicación privada siga siendo un banco de pruebas de integración
sin convertir su identidad en parte del framework.

Las herramientas TypeScript del lado del operador pueden importar `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` y
`StackInfrastructureManager` desde `@omnitron-dev/omnitron/operations`.
Este es un punto de entrada de servidor/CLI: mantenlo fuera de los paquetes (*bundles*) del navegador y deja que el
daemon conserve las credenciales de transporte en su bóveda. Los pipelines habituales de la CLI y la Console
siguen siendo la interfaz para ejecutar y hacer seguimiento de los despliegues.

### Verificar un recibo de despliegue {#deployment-target}

Un Pipeline puede finalizar correctamente tras preparar una compilación. Para saber si
también activó la aplicación prevista, comprueba por separado el destino guardado y el
recibo de ejecución. Las utilidades de
`@omnitron-dev/omnitron/deployment-target` responden a tres preguntas.

| Pregunta | Comprobación |
| --- | --- |
| ¿Es esta la ruta prevista? | `registeredDeploymentTarget` lee `OMNITRON_DEPLOYMENT_TARGET` de un único paso Xec incondicional sin reintentos ni dependencias. El destino vincula proyecto, stack, ID de nodo, commit del operador, revisión y resumen (*digest*) del artefacto. El nodo debe coincidir con el paso. |
| ¿Fue esta la solicitud revisada? | `matchesDeploymentRequest` compara los ID de ejecución y de Pipeline, la revisión de definición esperada, el destino y el resumen de revisión opcional. Una ejecución parametrizada no puede calificar. |
| ¿Informó de la activación? | `deploymentConfirmed` exige éxito para la ejecución y el único paso Xec, código de salida cero y una línea JSON final que contenga únicamente `status: "confirmed"` y el `deployment` coincidente. |

Usa `checkedDeploymentCatalog` sobre los dos primeros resultados del descubrimiento con alcance definido.
Rechaza filas no relacionadas de controladores más antiguos que ignoran el alcance.
Una ruta guardada no otorga autoridad. Para el estado actual del proceso, consulta
[el release en ejecución](#understand-what-is-built-and-what-is-running).

## Referencia de comandos {#command-reference}

| Comando | Propósito |
| --- | --- |
| `omnitron release build <project>` | Compilar commits fijados del proyecto y del runtime |
| `omnitron release list` | Listar los artefactos del controlador y el historial de despliegues registrado |
| `omnitron release status <project>` | Observar la ubicación en el stack, el estado del proceso y el historial de despliegues por separado |
| `omnitron release show <id>` | Inspeccionar commits, compuertas y artefactos |
| `omnitron release attest <id>` | Registrar los resultados de las sondas para un stack |
| `omnitron release push <id>` | Subir al almacén de artefactos configurado |
| `omnitron release pull <id>` | Obtener y verificar un release almacenado |
| `omnitron release prune` | Previsualizar o aplicar la retención |

Usa `--help` en cualquier comando para ver su conjunto completo de opciones.

## Preparar sin dañar la versión en ejecución {#prepare-without-damaging-the-running-release}

La instalación remota de aplicaciones utiliza un directorio separado identificado por la versión del paquete y el resumen del artefacto. Reinstalar una versión de paquete no borra el directorio que se encuentra actualmente en ejecución. Una transferencia fallida, una validación de archivo fallida o una comprobación de destino fallida deja intactos los archivos de aplicación existentes. Las versiones verificadas nunca instalan paquetes al llegar. La ruta explícita del paquete de desarrollo heredado tiene comprobaciones de instalación y de motor independientes; no es un respaldo para una versión verificada rechazada.

El recibo de instalación registra el SDK y la carga útil de la aplicación sin cambios, las identidades de productor y consumidor, el destino exacto de ejecución y la vinculación del propietario físico. Se rechaza reutilizar el recibo de otro propietario incluso cuando los bytes de su SDK coinciden. La preparación no evalúa ningún módulo de aplicación. Una entrada instalada debe superar la comprobación de su recibo antes de la introspección de arranque o la ejecución de scripts; un recibo faltante o modificado no puede convertirla silenciosamente en una aplicación de desarrollo.

Para cada nodo, todos los artefactos seleccionados deben instalarse y migrar correctamente antes de publicar nuevas definiciones de arranque. Si falla una preparación, no se activa ningún candidato en ese nodo. Es posible que migraciones anteriores exitosas ya hayan realizado confirmaciones: esto no es una transacción entre bases de datos de aplicaciones. Utilice cambios de esquema retrocompatibles y copias de seguridad verificadas de la base de datos.

La publicación conserva las definiciones de las aplicaciones fuera del despliegue seleccionado, actualiza las rutas de versión del contrato explícito de actualización de host manteniendo sus hooks y escribe archivos privados de arranque mediante reemplazo atómico de archivos. Una instantánea privada de registro en el nodo permite restaurar la configuración anterior tras un fallo de publicación o registro. Una publicación multiarchivo puede interrumpirse; la verificación previa de actualización de host rechaza configuraciones inconsistentes. La restauración de la configuración no demuestra por sí sola que los procesos en ejecución hayan revertido su estado; inspeccione el estado de salud de la aplicación y el resultado del despliegue.

### Compilar por delante de la copia de trabajo en ejecución {#published-source}

Suponga que una copia de trabajo registrada limpia debe permanecer en la revisión A mientras su rama publicada está lista para la revisión B. Para una operación `xec update stack-auto`, coloque un objeto `publishedSource` bajo `builder` en una política privada separada. Acepta exactamente tres campos.

| Campo | Evidencia requerida |
| --- | --- |
| `localCommit` | SHA completo de A. La rama extraída, su referencia de rama local y HEAD deben coincidir. |
| `commit` | SHA completo de B, un commit distinto descendiente de A. Tanto la referencia local de seguimiento remoto como la rama anunciada por el remoto deben apuntar a B. |
| `remoteSha256` | SHA-256 en minúsculas de la URL de obtención (fetch) aprobada, sin salto de línea final. El remoto debe tener una única URL de obtención y una única URL de envío (push) idéntica. |

El emisor compila una instantánea limpia a partir de la referencia de seguimiento verificada, dejando intactas la copia de trabajo registrada y sus dependencias. Cualquier cambio en cualquiera de las revisiones o en el remoto antes del envío bloquea la actualización. Mantenga la misma política para la revisión, preparación, activación y conciliación tras una respuesta perdida. Un cambio posterior en la rama no puede indicarle si una operación enviada llegó a ejecutarse. Inspeccione su recibo antes de tomar otra decisión.

Este modo excluye `--watch`. Omita `publishedSource` para seguir la rama local. Para una transferencia de backend, verifique por separado cualquier [recibo de montaje histórico](./backend-handoff.md#historical-mounts).

### Pruebas selectivas, compilaciones de emisor y paquetes sin conexión {#selective-tests-and-issuer-builds}

- **Vista previa y ejecución de pruebas selectivas:** previsualice qué puertas de prueba ejecutaría una compilación en una revisión fijada antes de iniciarla:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (pasar el parámetro devuelto `--test-scope <digest>` vincula la compilación a esa selección exacta; tenga en cuenta que los clones superficiales sin historial de `--test-base` no pueden demostrar un conjunto afectado). Los proyectos que implementan puertas selectivas exponen
  `scripts/gates.mjs --only=...`. Los stacks que importan artefactos de productor también pueden exigir
  `release.requiredProducerGates` en `StackReleaseRequirements`.
- **Compilaciones de emisor y paquetes de registro sin conexión:** delegue la compilación de versiones a
  un nodo emisor inscrito mediante `omnitron release build ... --issuer <node-id> --run-id <uuid>`
  (o inspeccione el plan de compilación con `omnitron release plan-build ... --capture-for --workflow --issuer ...`).
  Para compilaciones de emisor en Linux x64 sin acceso en vivo al registro, proporcione un espejo sin conexión verificado mediante `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Verificación de subárbol web sin conexión y `sourceStamp` nativo:**
  `inspectReleaseArtifact` verifica tanto `subtree: { directory, manifestSha256, artifactSha256 }`
  para compilaciones web estáticas como `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`
  (`outputsSha256`) para artefactos nativos.
- **Adopción de SDK integrado (vendored) y preparación de reversión:** integre una revisión limpia de Omnitron
  con `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>`
  y adóptela mediante `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`.
  Antes de cambiar un stack consumidor a una nueva versión del SDK de registro, prepare su instantánea de reversión con `omnitron sdk registry --prepare <candidate> --previous <checkout> --check`.

### Grupos de activos estáticos inmutables {#immutable-static-asset-pools}

Para evitar errores `ChunkLoadError` cuando los usuarios mantienen pestañas abiertas entre despliegues de frontend, conserve los activos con hash anteriores en el grupo de activos inmutables del host en `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public`:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json
```

Cada solicitud declara el propietario `(project, stack, app)` y un manifiesto SHA-256 del directorio completo. La publicación rechaza colisiones de URL con bytes diferentes, registra un manifiesto pendiente durable para recuperación ante fallos y sirve respuestas `404` genuinas con `Cache-Control: no-store` para activos ausentes (nunca un respaldo HTML de SPA). Los scripts de despliegue del lado del servidor pueden utilizar `RemoteDeployer.carryPreviousBuildForward` (con ámbito de propietario), `immutableAssetsRoot(owner)` y `publishLocalAssets` de `@omnitron-dev/omnitron/operations`.

### Preparar una puerta de enlace mientras el sitio anterior atiende tráfico {#prepare-gateway}

Para una puerta de enlace directa, solicite la preparación durante la **primera** entrega de Files. Desde una copia de trabajo compilada del controlador con una política de aplicación revisada, deténgase en la preparación para inspeccionar el resultado antes de realizar el cambio.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

La preparación verifica el árbol candidato mientras el sitio original permanece activo. Una preparación existente conserva sus entradas originales. En la activación, la transición `preserve` comprueba la infraestructura en ejecución y los árboles de origen y destino revisados. Un retorno también comprueba la generación seleccionada.

Si la versión modifica un módulo OpenResty existente, ambos pares deben admitir `--stage-gateway-lua`. Inclúyalo junto con `--stage-direct-gateway` en la primera preparación. Solo puede cambiar un único archivo regular `lua/<name>.lua` con modo `0644` en el árbol montado. El directorio debe permanecer montado en modo de solo lectura en el mismo contenedor de puerta de enlace.

Durante la detención retenida, el destinatario verifica los bytes montados, prueba la configuración y permite una recarga tras la validación. Debe observar trabajadores de reemplazo estables bajo el mismo proceso maestro. Si falta una respuesta o los trabajadores divergen, conserve ambas compilaciones, el registro de detención y el diario del destinatario. Concilie la operación antes de realizar otra acción. No repita la recarga.

Si una carga de puerta de enlace directa es rechazada antes de la publicación, la CLI receptora finaliza con `GATEWAY_UPLOAD_REFUSED` y conserva el diario del destinatario sin modificar el selector activo ni las aplicaciones en ejecución. Tanto el controlador como la CLI receptora pueden revisar un único reintento exclusivamente estático:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Omita `--stage-direct-gateway` y `--stage-gateway-lua` en la revisión y el reintento; Xec recupera las entradas originales de preparación desde el diario de preparación. La revisión verifica la solicitud original, ambos árboles de aplicación instalados en el destinatario, el selector activo y la evidencia de rechazo (el protocolo 1 comprueba la única carga rechazada sin modificar que coincide en tamaño de archivo y SHA-256; el protocolo 2 verifica el sello tipado de rechazo). El reintento prepara únicamente el árbol estático sin reinstalar aplicaciones, cambiar el selector ni recargar la puerta de enlace.

Para un stack en árbol de trabajo local con contenedores conservados, consulte [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) para revisar y atestiguar un cambio local en `lua/*.lua` frente a los commits de Git y los archivos montados en vivo.

`omnitron fleet publish-assets` conserva por separado los activos públicos inmutables. Elija un ID de nodo o `--local` y proporcione `--request` con el propietario y los inventarios de origen fijados. El recibo informa los archivos añadidos y reutilizados. Esto permite mantener disponibles los fragmentos con hash antiguos para los navegadores durante un cambio.

El protocolo de despliegue utiliza comandos ocultos de destinatario ejecutados como la cuenta de servicio inscrita con descriptores de archivo privados `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`, límite de 512 MiB) y comprobaciones de identidad del descriptor antes de la publicación: `omnitron fleet verify-published` verifica tanto los árboles de aplicación instalados como la evidencia del propietario, `omnitron fleet probe-static` comprueba la cuenta de servicio y el directorio de bloqueo privado, `omnitron fleet receive-static` transmite y valida el archivo por entrada estándar, `omnitron fleet review-static` inspecciona en modo de solo lectura la evidencia de rechazo, `omnitron fleet select-static` comprueba o cambia el selector directo y `omnitron fleet gateway-operation` gestiona una publicación aprobada. Ejecute el flujo de trabajo de despliegue revisado en lugar de invocar estos procesos manualmente. Consulte la [guía de actualización de host](https://github.com/omnitron-dev/omni/blob/v0.4.42/apps/omnitron/HOST-UPGRADES.md).

Para migraciones aditivas de PostgreSQL que requieren preparar una versión de retorno compatible del mismo SDK (`xec recovery-handlers`), verificar programas históricos de migración del registro (`reviewRegistryCliRelease`) y coordinar un propietario de datos PostgreSQL inscrito (`xec migrate-release`), consulte [Migraciones aditivas revisadas de PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

### Verificar el próximo inicio del daemon {#verify-daemon-startup}

Antes de una actualización controlada del daemon, Omnitron compara el inventario en servicio con la configuración que cargaría desde disco un daemon nuevo. Las aplicaciones faltantes o las rutas de versión obsoletas provocan un fallo en la verificación previa antes de detener el daemon. El ejecutable de Node real de un daemon bifurcado se captura y se reutiliza para el reinicio controlado, sin cambiar el enlace global de Node del host. Las actualizaciones de Systemd conservan la vinculación de tiempo de ejecución capturada de la unidad. Las comprobaciones de salud específicas de la aplicación deben aprobarse tras la restauración.

Los nodos nuevos sin un entorno de ejecución usan por defecto Node 22.23.4. Los entornos de ejecución existentes no se reemplazan globalmente mediante un despliegue. Compruebe la compatibilidad del motor de la aplicación y utilice una configuración de entorno de ejecución o supervisor con ámbito explícito al actualizar un host que ejecute otro software.
