---
id: "es/omnitron/releases"
slug: "/es/docs/omnitron/releases"
title: "Lanzamientos y verificación"
description: "Compile a partir de commits fijados del proyecto y del entorno de ejecución, verifique los artefactos, realice la atestación en una pila y conserve una ruta de recuperación."
locale: "es"
canonicalId: "omnitron/releases"
canonicalSha256: "833598c43be96c95"
---

# Lanzamientos y verificación {#releases-and-verification}

`omnitron release` separa la compilación de un artefacto de su despliegue. Un lanzamiento
registra el **commit del proyecto** y el **commit de Omnitron** utilizados para compilar sus
aplicaciones. La compilación se ejecuta en clones limpios y almacena sus compuertas, artefactos
y manifiesto.

## Desarrollo local del SDK y despliegues desde el registro {#local-sdk-development-and-registry-deployments}

[Configure el registro](../getting-started/package-registry.md#project) para su espacio de trabajo. Proporcione al ejecutor de compilación un lector independiente. Verifique que las versiones fijadas estén disponibles antes de crear un lanzamiento.

Confirme las versiones exactas de la plataforma en su catálogo de pnpm y el archivo de bloqueo
del registro resultante. Con una copia local del framework, `omnitron sdk init` prepara un pequeño
hook de pnpm para el repositorio consumidor. Confirme ese hook y su archivo de bloqueo actualizado.
Detenga las aplicaciones del árbol de trabajo antes de cambiar sus dependencias instaladas.
Desde el espacio de trabajo consumidor:

```sh
omnitron sdk dev /work/framework --stack dev
```

El comando compila los paquetes seleccionados y verifica su resolución física
entre los importadores del espacio de trabajo. Un perfil privado bajo `.omnitron/dev-sdk` proporciona
las anulaciones locales y el bloqueo de pnpm a las instalaciones normales, comandos de prueba e IDEs.
Mantenga el comando en ejecución mientras edita la plataforma. Observa los cambios en el código fuente,
espera a que las compilaciones tengan éxito y luego actualiza las aplicaciones en línea afectadas cuya
política de observación esté habilitada en la pila local especificada. Un frontend de Vite puede servir los
módulos compilados de los paquetes seleccionados a través de su ruta HMR habitual. Omita `--stack`
para gestionar usted mismo la recarga de la aplicación. Use `--no-watch` para instalar el perfil
por separado. Reanude con `omnitron sdk dev --stack dev`. La selección guardada persiste,
pero el observador es un proceso en primer plano: se detiene cuando finaliza ese comando.

Al cambiar la selección, primero se conservan la instalación de dependencias actual y
los resultados de compilación en `OMNITRON_DEV_CACHE`. Esta copia de recuperación es independiente de
las copias de seguridad de la base de datos de la aplicación: permite que `sdk recover` restaure los bytes
exactos del SDK anterior sin volver a compilar ni realizar otra resolución de dependencias. Ubique la
caché en un volumen de desarrollo con espacio suficiente para los bytes retenidos informados.
Una recompilación explícita de una sola ejecución o un inicio revisado también conserva una copia de recuperación
cuando la selección ya está activa. Un acierto en la caché de Turbo aún puede reemplazar archivos
en el directorio de salida.

A partir de Omnitron 0.4.13, cada línea de progreso del SDK indica la siguiente fase y
muestra la duración de la fase completada junto con el tiempo total transcurrido.
El inventario mide los archivos seleccionados. La retención los copia y comprueba las
copias. La verificación vuelve a comprobar los archivos originales y guarda la prueba de recuperación.
El recuento en MiB informado cubre las dependencias y los resultados generados.

Las lecturas de archivos, las comprobaciones de entrada y las copias independientes se ejecutan con concurrencia acotada.
La prueba registra el contenido, los modos y los enlaces simbólicos en orden determinista.
Si la copia falla, todos los escritores activos terminan antes de que se elimine el directorio
privado de preparación. La recuperación rechaza ediciones
externas o una escritura interrumpida cuya propiedad no pueda establecerse. Detenga los consumidores
del código fuente antes de la recuperación; un tiempo de espera agotado no es prueba de que un escritor anterior se haya detenido.

Para una pila de árbol de trabajo detenida intencionalmente, confirme primero que su última
detención conservó la infraestructura. Obtenga una revisión de inicio reciente sobre ese estado
detenido y luego proporcione su digest al observador del SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

El observador compila el SDK y solicita un inicio para esa detención. Las primeras
generaciones de aplicación confirmadas establecen los recibos del SDK. Si la respuesta se
pierde, inspeccione el estado informado antes de volver a intentarlo. Las aplicaciones que gestionan
su propio HMR (`watch: false`) se informan por separado. Agregue `--no-watch` para
un único inicio revisado.

`omnitron --json sdk status` informa el origen activo y el recuento de importaciones verificadas.
Agregue `--stack dev` para comprobar los recibos existentes frente a las generaciones actuales
del propietario.
Después de detener las aplicaciones que usan el SDK de desarrollo, elija el comando que coincida con la distribución en el archivo de bloqueo del proyecto.

| Distribución del proyecto | Regreso desde desarrollo | Verificación |
| --- | --- | --- |
| Paquetes npm | `omnitron sdk registry` | Las versiones instaladas y el SHA-512 coinciden con el archivo de bloqueo congelado del registro. |
| Archivos de SDK confirmados | `omnitron sdk vendored` | Los blobs de Git del archivo, los hashes del archivo de bloqueo, los archivos de paquetes instalados y las dependencias transitivas del framework coinciden. |

Establezca `omnitron.release.frameworkInput` en el manifiesto del paquete raíz en `"registry"` o `"vendored"` para exigir esa entrada en las compilaciones de lanzamiento. Para un lanzamiento de tipo vendored, proporcione la revisión completa del framework con `--omni-commit` y el repositorio de código fuente para su reproducción. El compilador comprueba los archivos antes de instalar el proyecto. Use `omnitron sdk recover` si se interrumpió un cambio de distribución.

## Recompilación de un artefacto {#rebuilding-an-artifact}

Una compilación dirigida resuelve los mismos nombres de pila que el demonio. Lee
`omnitron.stacks.json` del directorio registrado en la copia limpia
y luego aplica las declaraciones del archivo de ecosistema con prioridad en caso de colisiones
de nombres. La selección de artefactos, los programas de migración de bases de datos y los archivos estáticos
de la puerta de enlace usan ese mapa resuelto. Un archivo de pila no válido detiene la compilación.

Registre el directorio que contiene la configuración del ecosistema. El compilador
clona todo el repositorio en el commit seleccionado y lee esta configuración
desde su ruta registrada. A partir de allí, busca el archivo `pnpm-lock.yaml` confirmado
más cercano hacia la raíz del repositorio. El directorio de ese archivo de bloqueo es propietario de
la instalación de dependencias, las compilaciones del espacio de trabajo y las compuertas. Una configuración anidada puede
compartir el archivo de bloqueo del monorrepositorio. El manifiesto registra su ruta relativa en
`project.directory`.

Declare `@omnitron-dev/titan` como dependencia en tiempo de ejecución de cada aplicación
de arranque. Durante el empaquetado, el compilador resuelve su punto de entrada público
dentro del grafo de la aplicación instalada. Una dependencia de Titan proporcionada únicamente por un
espacio de trabajo padre falla esta comprobación antes de que se escriba un archivo.

Compile a partir de commits limpios del proyecto y del framework con los archivos de bloqueo confirmados y
su gestor de paquetes fijado. La marca de tiempo de compilación en un paquete limpio del framework es
la hora del commit; el registro de lanzamiento registra cuándo se ejecutó realmente la compilación. Una exportación
de código fuente sin metadatos de Git puede proporcionar `SOURCE_DATE_EPOCH` en segundos Unix enteros
para la marca de compilación. CI compara el SHA-256 de dos archivos compilados y empaquetados
de forma independiente y verifica que cambiar el contenido del archivo o el permiso de ejecución
cambia el hash.

Los hashes de archivo iguales identifican los bytes entregados. No identifican por sí mismos
un proceso en ejecución, ni prueban que las dependencias nativas compiladas para macOS se ejecutarán en
Linux. Use el recibo de inicio y el entorno de ejecución del destino al comprobar una pila.

### Elegir el almacenamiento de compilación {#choose-build-storage}

El compilador nativo, el catálogo de lanzamientos, la inspección de artefactos y la depuración usan el
mismo `OMNITRON_RELEASES_DIR`. Sin él, los lanzamientos residen en
`$OMNITRON_HOME/releases` (valor predeterminado: `~/.omnitron/releases`). Establezca esta variable en
el entorno tanto del controlador como de la CLI para ubicar las copias de código fuente,
las dependencias de compilación instaladas, los registros y los artefactos en un disco dedicado.

Cree primero los directorios en un disco de compilación montado. Por ejemplo:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

El directorio de lanzamientos debe ser absoluto y ya existir. Un disco no disponible
hace que la operación falle; Omnitron no crea una ruta de montaje de reemplazo ni recurre
al disco del sistema. Los resultados temporales de compilación usan un directorio privado único
bajo la raíz temporal del sistema operativo (`TMPDIR` en macOS/Linux, `TEMP`/`TMP` en Windows).
Cada proceso hijo recibe ese directorio privado; la finalización normal, el fallo y la
cancelación lo eliminan. La terminación abrupta del proceso de compilación puede dejar
datos temporales residuales. Mantenga corta la ruta raíz temporal cuando las pruebas creen sockets
Unix. `--keep-source` conserva las copias del código fuente, pero no los archivos temporales.

La selección de almacenamiento pertenece al host. Las anulaciones de entorno por compilación no pueden
cambiar estas rutas. Cambiar el directorio no migra un catálogo existente:
conserve sus artefactos y registros, y coordine cualquier reubicación con
las compilaciones y despliegues activos. Un controlador en ejecución debe recibir la misma
configuración a través de su activación normal revisada.

### Calificar una copia de trabajo independiente {#qualify-a-separate-working-copy}

Instale las dependencias en cada copia utilizando el destino de Node y la versión de pnpm
fijados por el proyecto. Mantenga `verifyDepsBeforeRun: error`. Un enlace simbólico al `node_modules`
completo de otra copia también reutiliza el estado y los enlaces del espacio de trabajo de esa copia;
los archivos de bloqueo coincidentes por sí solos no la convierten en la instalación de esta copia.
En su lugar, comparta el [almacén direccionable por contenido](https://pnpm.io/symlinked-node-modules-structure)
del gestor de paquetes. En una copia recién descargada, ejecute las comprobaciones declaradas del proyecto con normalidad:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Use `--offline` para la instalación cuando el almacén ya contenga cada paquete
requerido. Un paquete faltante es un requisito previo fallido. Mantenga intactos el archivo de bloqueo, las comprobaciones
de integridad de los archivos y los scripts de compilación permitidos. Ejecutar directamente un binario
de prueba subyacente puede ayudar a diagnosticar un fallo, pero no demuestra que el punto de entrada
normal del gestor de paquetes haya pasado. Las dependencias nativas deben coincidir con la versión de
Node, el sistema operativo y la arquitectura seleccionados.

Las comprobaciones de la copia de trabajo cubren los archivos presentes durante esa ejecución. Para un lanzamiento,
confirme el código fuente previsto y use el compilador existente. Este crea clones limpios,
instala desde el archivo de bloqueo congelado y registra las compuertas y artefactos declarados.
Para los archivos del framework en formato vendored, proporcione su revisión completa de origen y un repositorio
local que la contenga; el compilador reproduce y verifica sus bytes.
La reproducción ejecuta el comando `pnpm run build` declarado del framework, incluidos los
pasos auxiliares de generación/declaración, con las lecturas de caché de Turbo deshabilitadas. No
sustituye una lista parcial de tareas. El resultado debe coincidir con el SHA-512 de cada archivo
confirmado antes de ejecutar la instalación de la aplicación o las compuertas.
Un repositorio Git local es un origen admitido y no requiere un push.

Las compilaciones actuales de paquetes del SDK resuelven el compilador desde el archivo de bloqueo del espacio de trabajo. Para
un SDK histórico, mantenga las herramientas de compilación requeridas por esa revisión en el `PATH` del
compilador aislado. Si sus scripts de compilación llaman a `npx`, incluya la CLI de npm incluida
con la distribución de Node.js fijada. Ejecute la compilación declarada del paquete en la
misma imagen, con el mismo `PATH` y la misma política de red, antes de calificar el lanzamiento
completo. El recibo de la compilación completa identifica los artefactos resultantes.

Un directorio de controlador aislado mantiene los registros de calificación y la salida fuera
del registro de un controlador en ejecución. Cree un directorio nuevo para el intento,
deje su demonio detenido y use el mismo directorio para ambos comandos:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Registre el directorio que contiene `omnitron.config.ts`, que puede estar anidado en un
monorrepositorio. Declare las compuertas mediante `omnitron.release.gates` en el `package.json` del
espacio de trabajo o en su archivo `scripts/gates.mjs` existente, nunca en ambos. Sin ninguno de los dos,
el manifiesto registra `not-run`; un artefacto no es evidencia de que las pruebas hayan pasado.
`OMNITRON_HOME` aísla el estado del controlador, no las bases de datos de prueba, los puertos de aplicación
ni los servicios externos. Configúrelos por separado para las comprobaciones del proyecto.

### Mantener la semántica de resolución del gestor de paquetes {#keep-package-manager-resolution-semantics}

Una versión verificada conserva el grafo de dependencias de producción instalado a partir de su lockfile congelado. La reutilización de compilaciones calcula el hash de las reglas de override efectivas de pnpm, su orden y el contenido de los archivos locales de override. Por lo tanto, los archivos calificados por versión, los alias, los selectores específicos de padre y las eliminaciones de dependencias participan en la misma identidad de compilación sin convertirse a las reglas de otro gestor de paquetes. Cambiar los bytes del archivo en la misma ruta invalida la reutilización; una copia de trabajo idéntica en otra ruta temporal no lo hace. Los archivos locales de override deben permanecer dentro del espacio de trabajo seleccionado y conservar sus bytes verificados.

Un paquete de código fuente instalable con npm es un resultado diferente. Sus formas de override admitidas son más limitadas. En particular, `parent>child` de pnpm apunta a un hijo inmediato, mientras que un override anidado de npm también afecta a descendientes más profundos. Omnitron rechaza una conversión no admitida en lugar de ampliar su efecto. Los archivos locales calificados por versión también requieren la ruta de versión verificada:

```bash
omnitron release build <project>
```

Esto empaqueta el grafo instalado verificado para el destino seleccionado. No relaja las comprobaciones de origen, lockfile, archivo o admisión en tiempo de ejecución. Consulta la [semántica nativa de overrides de pnpm](https://pnpm.io/settings/dependency-resolution#overrides) y la [semántica de overrides de paquetes de npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Mantener la identidad del repositorio separada de las credenciales {#keep-repository-identity-separate-from-credentials}

Las direcciones de repositorio pasan a formar parte de la procedencia pública de compilación en la CLI, en Console y en los manifiestos exportados. Usa un asistente de credenciales de Git o un agente SSH para la autenticación. Las compilaciones de versiones rechazan las URL remotas que contienen información de usuario HTTP, contraseñas, parámetros de consulta o fragmentos antes de clonar o registrar esas direcciones. Los nombres de usuario SSH habituales y las rutas de repositorio locales siguen siendo compatibles.

Un manifiesto existente inseguro o mal formado se reporta como **manifiesto no válido**, con un motivo de rechazo seguro; no se presenta como una compilación inacabada. El catálogo retiene sus metadatos sin procesar, incluidos los manifiestos de productor incrustados. La admisión comprueba las mismas identidades sin modificar sus bytes fijados. Restaura un manifiesto original verificado o crea una nueva versión con un remoto sin credenciales; editar un manifiesto seleccionado invalida su resumen criptográfico.

### Operaciones independientes por proyecto {#independent-project-operations}

Un equipo de proyecto puede enviar una compilación al controlador desde la CLI o desde **Releases → Build** en Console. Ambos envían la solicitud al mismo servicio Netron. El ID de trabajo devuelto identifica la tarea en todos los clientes. Cerrar el cliente deja el trabajo bajo la supervisión del controlador.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Ejecuta `omnitron --json release preflight` para inspeccionar las herramientas instaladas, las ranuras de compilación y la compatibilidad con publicación. El diálogo de compilación de Console lee las mismas capacidades y respeta a los controladores más antiguos con un único compilador exclusivo. Distintos proyectos pueden compilarse simultáneamente. Un envío duplicado se rechaza indicando el ID del trabajo existente. Usa ese ID para seguir o cancelar el trabajo. El controlador inicia hasta dos compilaciones de forma predeterminada, o una en un compilador de una sola CPU. Configura `releaseBuildConcurrency` en la configuración de la instancia para ajustarlo a la capacidad de CPU, memoria, disco y servicios de prueba. Los proyectos adicionales esperan en orden de envío. Cancelar un trabajo en cola lo elimina antes de la instalación o ejecución. Cada trabajo en ejecución tiene su propio directorio de código fuente, registros, grupos de procesos y señal de cancelación.

Los trabajos en cola y en ejecución aparecen en la vista **Releases** del proyecto. El espacio de trabajo global muestra los trabajos activos de todos los proyectos. Los operadores pueden cancelar un trabajo. Los observadores pueden inspeccionar su progreso. Las sobrescrituras de entorno requieren acceso de administrador. El historial de trabajos conserva los nombres de las variables de entorno y omite sus valores. Tras un reinicio del controlador, un manifiesto final recupera el resultado. Un trabajo incompleto se identifica como interrumpido y queda disponible para su inspección. Usa un nuevo envío para reintentarlo.

#### Desplegar una versión calificada {#deploy-a-qualified-release}

Compila en una máquina que coincida con el destino de ejecución, incluidos el ejecutable de Node, la ABI y la biblioteca libc. El punto de entrada en primer plano `release build` admite compiladores de CI aislados sin un controlador en funcionamiento. Un almacén de versiones compartido y compatible con S3 debidamente configurado transporta las versiones calificadas entre un compilador y un controlador. El índice se publica una vez que han llegado todos los bytes. Los escritores actuales direccionan cada carga útil mediante SHA-256 y confirman un índice de formato 2 usando un PUT condicional de S3. Los publicadores concurrentes con compilaciones distintas bajo el mismo ID no pueden sobrescribir la carga útil ganadora. Las mediciones concurrentes de la misma compilación se fusionan con el índice actual. Los lectores verifican cada carga útil y el manifiesto antes de instalar la versión.

Actualiza los controladores que publican o descargan desde un almacén compartido antes de habilitar las escrituras en formato 2. Los lectores actuales también aceptan el formato 1. Un índice heredado sin cambios permanece en formato 1. Actualizar su contenido o emitir una reparación publica una instantánea verificada en formato 2. Las aplicaciones ya instaladas utilizan su selección local. El endpoint de S3 debe admitir PUT condicionales y ETag fuertes.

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

**Releases → Build a release** ofrece **Publish verified build to shared store** cuando el controlador anuncia un destino configurado. Ambos clientes envían el mismo trabajo. La publicación comienza una vez que pasan todas las puertas de verificación y se compilan los artefactos solicitados. El recibo final incluye el SHA-256 del índice. Si un controlador pierde la respuesta, inspecciona el trabajo y usa `release push <id>` para reconciliar la compilación completada. Un compilador aislado puede seguir ejecutando una compilación en primer plano y publicar su directorio verificado con `release push` desde una máquina configurada.

**Releases → Deploy** y el diálogo de versión de la pila aceptan una selección del catálogo o un ID de versión exacto. La comprobación inicial es de solo lectura. **Fetch and verify** transfiere una versión faltante al catálogo del controlador y repite la admisión de destino. La preparación también deja listos los archivos instalados para una pila local. Los operadores de distintas pilas que solicitan la misma versión faltante comparten la descarga. Un directorio local incompleto permanece intacto para su investigación. Un `stack start --release` explícito puede descargar directamente desde el almacén configurado. La reanudación automática utiliza la selección instalada.

Durante un inicio, la CLI interactiva y Console muestran las observaciones cambiantes de nodos y aplicaciones para el proyecto, la pila y la versión seleccionados. El diálogo puede abrir la pila mientras la ejecución continúa. Una transferencia completada o un flujo de progreso no disponible no da por finalizado el inicio. Tras el despliegue, inspecciona los recibos de lanzamiento y la disponibilidad de las aplicaciones. La reversión utiliza la versión verificada anterior mediante las mismas operaciones de admisión e inicio. Comprueba la compatibilidad de la base de datos y conserva un punto de recuperación específico de la pila cuando una migración modifique datos persistidos.

Las ranuras de compilación y las concesiones de despliegue protegen recursos distintos. En nodos disjuntos, los proyectos se despliegan de forma independiente. Los despliegues inmutables esperan hasta cinco minutos a un escritor identificado en un nodo compartido. Configura `settings.deploymentLeaseWaitSeconds` de 0 a 1800 en la declaración de la pila. Cero informa la contención de inmediato. `stack progress` y la vista de despliegue de Console muestran el nodo ocupado y la pila que lo retiene. Los demás nodos adquiridos se liberan durante la espera. Una nueva comprobación de admisión precede a la primera mutación tras la contención. Un comando remoto sin resolver requiere inspección. Todos los nodos de destino deben ser accesibles para adquirir sus concesiones en un despliegue inmutable.

El diseño del plano de control describe los límites de propiedad y los escenarios de fallo para hosts compartidos. [Auditoría y diseño de despliegue multiproyecto](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Inspeccionar la procedencia de las migraciones {#inspect-migration-provenance}

Un artefacto de aplicación registra su paquete Git propietario en `artifacts[].packageSource`. El mapa `migrations` identifica los archivos de migración rastreados; `migrationPrograms` identifica los módulos de entrada declarados explícitamente, incluidos los registros cuyos nombres de archivo no contienen `migrations`.

Cada entrada declarada registra la ruta de origen, el blob de Git y el SHA-256, además de la ruta compilada y el SHA-256 del cierre empaquetado real. El compilador utiliza la misma propiedad de base de datos y sobrescrituras de pila que el despliegue. Con `--for <stack>`, registra las declaraciones de esa pila. Sin una pila seleccionada, combina las pilas configuradas y rechaza las vinculaciones conflictivas. Verifica los archivos físicos y los bytes de código fuente confirmados sin evaluar el código de la aplicación ni de las migraciones.

La procedencia del programa no demuestra qué migraciones se ejecutaron en una base de datos ni inventaria cada archivo de código fuente importado. Un registro puede cambiar al añadir una migración; su huella digital es independiente del mapa inmutable de archivos de migración. El ejecutor compartido Kysera sigue siendo responsable de comparar los cuerpos de las migraciones aplicadas con el historial de la base de datos. Las aplicaciones importadas conservan los registros del productor. La ausencia de registros en un artefacto antiguo significa **desconocido**, y un mapa de archivos de migración vacío no demuestra la ausencia de programas de migración.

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

Obtén `trustedManifestSha256` de la selección de versión revisada, de forma independiente al almacén inspeccionado. El resultado incluye el artefacto consumidor, su productor y destino originales, el cierre verificado, y el tamaño y SHA-256 de cada archivo solicitado. El almacén predeterminado se puede sobrescribir con `releasesRoot`.

La inspección reutiliza la carga de versiones, la extracción acotada y la verificación completa del cierre. Acepta un destino diferente al de la máquina de inspección y nunca importa código de la aplicación, inicia un propietario ni registra una instalación. Los archivos solicitados deben ser miembros regulares físicos. El cálculo de hash se realiza en flujo continuo; `includeContents` habilita como máximo 4 MiB por archivo y 16 MiB por solicitud. Puede haber hasta 64 archivos solicitados, además de la entrada de lanzamiento. Las copias temporales privadas se eliminan tanto en caso de éxito como de fallo. Siguen aplicándose los límites de recursos del verificador de árbol completo existente.

Esto demuestra la integridad frente al manifiesto de confianza, no el permiso de despliegue, las puertas de versión superadas, el comportamiento de la aplicación ni la seguridad de las migraciones. Se rechaza un archivo heredado sin lanzamiento compilado, cierre o destino registrados. El cargador compartido verifica todos los archivos de la versión seleccionada, por lo que un artefacto hermano ausente o dañado también provoca el rechazo de la inspección.

### Hacer coincidir el destino de ejecución {#match-the-execution-target}

Un archivo de aplicación verificado contiene su código compilado, dependencias de producción,
paquetes opcionales instalados y dependencias peer resueltas. Compílalo con el sistema operativo,
la arquitectura, el binario de Node y la biblioteca libc de destino. `omnitron release show <release>` y
**Releases → Built with** muestran el destino. Los manifiestos anteriores muestran *Target not
recorded*. La salida JSON también incluye el digest del ejecutable de Node.

La aplicación es propietaria de su SDK completo y de su adaptador de arranque. Tanto la instalación
local como la remota preservan el mismo grafo de dependencias archivado: los bytes de los paquetes,
las dependencias peer, las dependencias opcionales y las identidades de los módulos siguen siendo los
admitidos por la compilación. Un propietario actualizado de forma independiente proporciona la supervisión
de procesos y el ejecutable exacto de Node; no reemplaza los paquetes Titan ni Omnitron de la aplicación.
El commit del SDK de la aplicación y el commit del propietario son identidades separadas y pueden diferir.

Ambas rutas utilizan la misma extracción acotada de archivos y verificación de cierre.
Antes de la ejecución, verifican el digest y el tamaño del archivo, el punto de entrada de lanzamiento
compilado, el grafo de paquetes privado, la carga útil completa, el destino y las opciones de Node permitidas.
La entrega verificada se ejecuta sin conexión, sin instalar dependencias ni volver a enlazar el grafo.
Una discrepancia rechaza la operación indicando su causa; vuelve a compilar para el destino requerido
o repara la entrada declarada en lugar de modificar un archivo instalado.

La admisión remota y la entrega verificada utilizan la misma sonda autenticada de propietario nativo.
Esta verifica el supervisor registrado, el proceso activo, el entorno de ejecución sellado y el
protocolo privado de ejecución residente Netron 1. La sonda mide el destino con el ejecutable real
de Node del propietario, independientemente del controlador y del shell de inicio de sesión SSH.
La admisión compara la plataforma, la arquitectura, la versión de Node, la ABI nativa, el SHA-256
del ejecutable y la biblioteca libc frente al productor de cada artefacto. Un commit de framework
coincidente no puede sustituir esta evidencia; son válidos commits de framework diferentes.

El backend receptor proporciona el extractor desde su entorno de ejecución atestiguado; el propietario
proporciona el enlace de ejecución. El ID del propietario, el PID y la época del controlador se comprueban
antes de la entrega, el registro y el inicio.
Un protocolo desconocido, un demonio acoplado o una concesión modificada rechazan la operación.
Estas comprobaciones preservan los requisitos existentes de rol y aislamiento del destinatario;
no constituyen una transacción entre nodos. Un propietario anterior puede ejecutar el propio SDK
compatible de su aplicación sin reclamar capacidades más recientes de recibo de lanzamiento.

La configuración opcional `NODE_OPTIONS=--max-old-space-size=<MiB>` debe coincidir con el
valor registrado en el archivo. No se pueden atestiguar rutas de módulos, cargadores ni precargas
adicionales. Tras el inicio, el propietario verifica el punto de entrada de la aplicación, el entorno de
ejecución y el árbol de archivos instalado. El recibo de lanzamiento permite que la CLI y Console distingan
el historial de entregas de la versión que un proceso está ejecutando realmente.

### Interpretar un inicio remoto tras una respuesta perdida {#remote-start-evidence}

Una conexión interrumpida deja dos preguntas independientes. ¿Inició el nodo receptor la aplicación? ¿Puede el controlador confirmar qué versión está en ejecución? Comprueba el recibo de lanzamiento del receptor, el recuento de aplicaciones en línea y el estado de salud de la aplicación antes de repetir un inicio.

El controlador puede leer el diagnóstico acotado del receptor tras perderse una respuesta SSH. Distingue entre un resultado pendiente, un tiempo de espera agotado, una conexión perdida con el demonio y una configuración modificada. Un inicio parcial puede incluir el número de aplicaciones en línea. La salida sin procesar de la CLI permanece en el nodo receptor.

El aprovisionamiento puede esperar hasta dos minutos cuando las únicas comprobaciones sin finalizar son las primeras sondas de salud de Docker. Comprueba las mismas identidades de contenedor y el resultado completo del aprovisionamiento antes de la instalación de la aplicación.

### Fijar un stack local {#pin-a-local-stack}

Un stack local puede mantener el código de su aplicación separado de la copia de trabajo del desarrollador.
Su versión seleccionada identifica el archivo y el manifiesto utilizados para futuros inicios.
La configuración del proyecto registrado sigue proporcionando sus directorios de trabajo,
entorno, ubicaciones de datos e infraestructura. Un stack que nunca ha seleccionado
una versión continúa iniciándose desde su árbol de trabajo.

La admisión compara las entradas de origen de la configuración con el commit de la versión.
Las importaciones relativas pueden alcanzar configuraciones hermanas o archivos compartidos en cualquier lugar
del mismo repositorio; esos archivos y los directorios de configuración incluidos participan
en la comprobación. Tanto un enlace simbólico utilizado como su destino resuelto participan:
cambiar únicamente el enlace no puede seleccionar silenciosamente otra configuración con bytes actuales
idénticos. Todo enlace utilizado debe estar rastreado, incluidos los enlaces en rutas de directorios;
su destino resuelto debe permanecer dentro del mismo repositorio y no puede ser una entrada de origen
ignorada. Las mismas reglas cubren los enlaces utilizados por los archivos de configuración incluidos.
Los enlaces no rastreados o que escapan del repositorio, los destinos ignorados, el código importado fuera
del repositorio y el código fuente dentro de un submódulo de Git sin su propio enlace verificado rechazan la admisión.

Un error de inventario de entradas detiene la preparación; no reduce silenciosamente el conjunto de
archivos comprobados. Los archivos de tiempo de ejecución ignorados ordinarios, como los secretos locales de la máquina
leídos explícitamente por la configuración, siguen siendo entradas de tiempo de ejecución cuyos bytes no se verifican
frente al commit de la versión. Esta excepción no hace admisible el código importado ignorado ni
el destino ignorado de un enlace simbólico utilizado. Un recibo de origen no atestigua cada archivo
o servicio externo que el código de configuración de confianza pueda leer.

1. Compila la versión del proyecto para el destino de ejecución local. Cada aplicación
   necesita una entrada empaquetada y un grafo completo de dependencias de producción. Las aplicaciones
   de arranque deben resolver su propio adaptador compatible de Titan y Omnitron. De forma predeterminada,
   el archivo de arranque empaquetado es `dist/bootstrap.js`. Establece `releaseEntry` en la aplicación
   para seleccionar un archivo JavaScript compilado diferente dentro de su paquete.
2. Ejecuta `omnitron --json stack prepare-release <project> <stack> <release>`.
   La preparación verifica los archivos y los prepara en un directorio privado.
   Puede ejecutarse mientras el stack atiende tráfico. Una preparación exitosa puede
   informar `prepared: true`, `ok: false`, `state: "requires-stop"`. Los archivos
   están listos, pero las aplicaciones activas siguen usando el código anterior.
   Para un stack local con propietario independiente, `declarations: "refresh-required"`
   significa que el controlador necesita las declaraciones de este candidato específico antes
   de poder revisar la preservación. Un administrador ejecuta
   `omnitron topology refresh <project> <stack> --release <release>` mientras el
   despliegue actual está en servicio. Inspecciona cualquier fallo de captura por aplicación.
   Comprueba la admisión nuevamente y ejecuta `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run` para revisar los recursos reales antes de
   programar la detención. Una ubicación que requiera una detención seguirá informando ese estado.
3. Registra la selección actual de `omnitron --json stack status <project> <stack>`
   y acuerda una ventana de mantenimiento de aplicaciones. Para mantener en ejecución las bases de datos y otros
   contenedores del stack, revisa
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` y luego
   ejecuta el mismo modo con `--review <digest>`. Esto detiene las aplicaciones,
   desactiva la reanudación automática y preserva la propiedad de la infraestructura y la
   versión seleccionada. Confirma cada recibo de detención antes de continuar. Omite
   `--keep-infrastructure` solo cuando el plan revisado incluya la eliminación de contenedores.
   Mantén disponible la versión anterior o el árbol de trabajo para la recuperación.
4. Ejecuta `omnitron stack start <project> <stack> --release <release>`. Verifica
   la disponibilidad de las aplicaciones y las comprobaciones de salud específicas del origen. Un inicio posterior
   simple, incluida la recuperación del controlador, selecciona el mismo manifiesto. Las recargas del proyecto
   preservan la entrada física de la versión.

El controlador almacena el ID seleccionado y el SHA-256 del manifiesto en SQLite. El propietario
mantiene las aplicaciones aisladas mientras cambian sus definiciones. Si el propietario pierde
una confirmación durante el cambio, inspecciona el stack antes de emitir un inicio explícito
para finalizar la operación. Los contenidos de la versión modificados o ausentes bloquean el lanzamiento.

Antes de probar la recuperación tras fallo del controlador, comprueba que
`execution.recovery.status` sea `ready` para la nueva generación. Detener o
iniciar una aplicación invalida el certificado anterior. Un fallo antes
del siguiente certificado deja al propietario residente atendiendo sus aplicaciones y
al supervisor esperando la reconciliación. Consulta [Recuperación tras un fallo del
backend](./backend-handoff.md#recovery-after-a-backend-crash).

Para revertir, confirma que las aplicaciones afectadas se han detenido y ejecuta el mismo
comando de inicio con el ID de versión anterior. Si el origen original era el
árbol de trabajo, usa `omnitron stack start <project> <stack> --working-tree`.
La elección afecta a los reinicios posteriores. Las migraciones de base de datos, las escrituras externas y
los eventos que llegaron durante el tiempo de inactividad necesitan su propio plan de compatibilidad y
recuperación. Una reversión de código no restaura esos datos.

Un fijado local requiere un propietario de ejecución independiente conectado en macOS o Linux
y el digest del ejecutable de Node registrado en el momento de la compilación. Una asignación propiedad de otro controlador
toma su versión de ese controlador. Una puerta de enlace local que sirva un directorio
estático mutable del árbol de trabajo no puede usar esta selección de versión. Una aplicación
que dependa de un script o enlace simbólico fuera del archivo debe empaquetar esa dependencia
antes de poder fijarse.

### Cambiar las aplicaciones de una pila local {#changing-a-local-stacks-applications}

Utiliza la misma preparación de lanzamiento, detención revisada e inicio explícito cuando una pila local agregue o elimine aplicaciones. Una pila de desarrollo no fijada usa el mismo contrato de propietario con su configuración registrada. El propietario debe anunciar `stoppedStackReconciliation@1`. La CLI `stack prepare-release` y la admisión de lanzamientos de Console muestran qué registros conservados se retirarán. Un propietario más antiguo informa la actualización de propietario requerida antes de que cambie el lanzamiento seleccionado.

1. Conserva la configuración anterior, el lanzamiento y el plan de recuperación de datos. Prepara la nueva configuración y el nuevo lanzamiento, incluidos los archivos de productor completos para cualquier aplicación importada. El hash del script de un worker compartido por sí solo no fija el SDK que importa.
2. Revisa y completa la detención de **toda la pila anterior**. Su inventario conservado incluye aplicaciones que ya se eliminaron de la configuración de destino. Usa `--keep-infrastructure` cuando sus bases de datos y otros contenedores deban permanecer.
3. Inicia el nuevo lanzamiento explícitamente. El propietario verifica las generaciones exactas detenidas, descarta las vigilancias de código fuente obsoletas, actualiza las definiciones conservadas y retira los registros fuera del grafo de destino. Luego admite el inicio normal ordenado por dependencias. Se conservan los registros, los artefactos y la infraestructura.
4. Verifica el lanzamiento observado y el estado de salud de cada aplicación. Después de una interrupción del controlador, inspecciona el estado real del propietario y reintenta explícitamente el inicio seleccionado. La recuperación en frío lee la misma selección de SQLite. El arranque y la reanudación automática nunca eliminan aplicaciones conservadas por sí solos.

Para revertir cambios, detén la pila actual, restaura la configuración anterior y selecciona explícitamente su lanzamiento previo. Los registros retirados anteriormente se crean a partir de esos artefactos sellados originales. Un plan obsoleto, una salida de proceso no confirmada, una operación inconclusa o una escritura duradera fallida bloquean la transición; no se trata como una eliminación exitosa.

Una pila de desarrollo separada puede entonces proporcionar HMR mientras una pila de servicios compartidos mantiene su grafo de productor sellado. Dividir una pila mixta existente aún requiere una detención revisada de todas las aplicaciones que pertenecen a esa pila anterior. Esto no proporciona una detención o selección de código fuente pública persistente por aplicación, y tampoco hace seguro un cambio de toda la pila sin revisar los servicios compartidos a los que afecta.

### Modo de desarrollo y un lanzamiento seleccionado {#development-mode-and-a-selected-release}

Una pila local puede ejecutar su árbol de trabajo registrado o un lanzamiento seleccionado. Un host local, una copia de trabajo del proyecto usada como `cwd` y `watch: true` no implican que el código en ejecución provenga de esa copia de trabajo. Inspecciona la identidad de lanzamiento observada y el punto de entrada de cada aplicación. Un servidor web estático empaquetado no ejecuta Vite ni proporciona HMR; editar la copia de trabajo no puede actualizar ese servidor.

La selección persistente actual se aplica a **toda la pila**. `stack start --working-tree` cambia los inicios posteriores para todas sus aplicaciones y requiere una detención revisada de esa pila. `project reread` conserva un lanzamiento seleccionado. Actualmente no existe un cambio duradero por aplicación entre código de árbol de trabajo y código de lanzamiento. No reemplaces una carga útil instalada ni redefinas una entrada de propietario de forma privada para simular uno: eso omite la selección y puede perderse en la recuperación.

Una transición confiable por aplicación requiere la misma selección de origen persistida en el inicio, la relectura y los diagnósticos, junto con una transición de propietario acotada a las aplicaciones seleccionadas. Debe preservar otras identidades de proceso, sobrevivir a una interrupción del controlador y conservar el origen anterior para revertir cambios. Hasta que ese contrato se implemente y califique, una pila que contenga servicios científicos compartidos o de producción no debe cambiarse al modo de desarrollo como una solución para el frontend.

### Usar una aplicación de otro proyecto {#use-an-application-from-another-project}

Un consumidor puede fijar una aplicación desde un lanzamiento de productor compilado de forma independiente. El lanzamiento de productor ya debe existir en el almacén de lanzamientos del controlador. Obtén su ID y el valor exacto de `manifestSha256` con `omnitron --json release show <release-id>`; Console muestra el mismo resumen bajo **Lanzamientos → Compilado con → SHA-256 del manifiesto**. Registra ambos valores en la configuración del consumidor:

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

Compila el consumidor mediante el comando habitual `omnitron release build`. Este verifica las compuertas del productor, el tamaño y el resumen del archivo, la entrada congelada, el origen del paquete y el destino de ejecución. Un archivo antiguo sin esos registros no puede importarse. Un alias de consumidor cambia el nombre de la aplicación en su pila; no recompila el archivo ni reemplaza el SDK del productor. El consumidor transporta los bytes exactos del manifiesto del productor y su archivo, por lo que sigue siendo autocontenido si el lanzamiento de productor independiente se elimina posteriormente del almacén. Las importaciones anidadas preservan cada referencia de productor y sus resultados independientes de compuerta.

En **Lanzamientos → Artefactos**, expande el origen de una aplicación para ver su repositorio y commit de productor, commit del SDK, destino y cadena de manifiesto. La salida en texto y JSON de la CLI muestra el mismo origen por aplicación. Los campos de origen de nivel superior del consumidor siguen describiendo su propia compilación. Estas son entradas de compilación registradas; las observaciones de inicio actuales permanecen en **Estado de despliegue**.

Las aplicaciones importadas utilizan actualmente una instalación de lanzamiento **local** verificada. Prepara y selecciona el lanzamiento del consumidor como se describió anteriormente. El ejecutable de Node, la ABI y la plataforma del productor deben coincidir con el propietario de ejecución local, y su propio adaptador y dependencias deben permanecer dentro del archivo. Su directorio de trabajo predeterminado es el paquete instalado. Un `cwd` explícito puede nombrar datos mutables externos, pero no debe reintroducir código de tiempo de ejecución ni dependencias de una copia de trabajo de desarrollo. Una entrada `releaseFrom` tampoco puede sobrescribir `bootstrap`, `script`, `releaseEntry`, `releaseRoot` ni habilitar un observador.

La preparación verifica el código sin ejecutar el arranque del productor. Los detalles de prerrequisitos y topología permanecen desconocidos hasta que su declaración esté disponible a través del ciclo de vida normal de la aplicación; una importación sin resolver se informa explícitamente. Al reemplazar un lanzamiento seleccionado, las comprobaciones de migración comparan el paquete real del productor y sus archivos de migración existentes. La falta de procedencia previa o cambios en migraciones ya aplicadas bloquean la actualización.

El despliegue remoto de una aplicación importada se rechaza antes de realizar cambios de aprovisionamiento o registro. Requiere declaraciones de despliegue capturadas por el productor y un propietario remoto compatible; una importación local no otorga esas capacidades. Los propietarios locales más antiguos pueden ejecutar el paquete verificado sin informar un recibo de inicio. El lanzamiento seleccionado y los archivos inspeccionados siguen siendo evidencia útil, pero ninguno se presenta como una identidad de proceso actual confirmada.

### Montar un artefacto de lanzamiento en un servicio Docker local {#mount-a-release-artifact-in-a-local-docker-service}

Usa `infrastructure.artifactVolumes` cuando un servicio como un gateway necesite archivos incluidos en un artefacto de aplicación. Por ejemplo, un gateway puede servir el directorio `dist/public` de una aplicación fijada llamada `web`:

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

Declara `web` en `apps`. Establece `enabled: false` cuando el gateway sirva sus archivos y la pila no deba iniciar ningún proceso web. El generador de lanzamientos incluye el artefacto referenciado, verifica la declaración de montaje y registra cualquier programa de migración declarado. Compilar el primer lanzamiento del consumidor no requiere una pila en ejecución ni una instalación previa del consumidor.

Antes de iniciar la pila, prepara y selecciona el lanzamiento del consumidor. Omnitron verifica la carga útil instalada y monta su directorio en modo de solo lectura en `target`. El diagnóstico de la pila en la CLI y en Console nombra la aplicación, el servicio y el destino que aún esperan selección. La topología puede mostrar el servicio declarado antes de que su artefacto esté instalado.

### Leer el origen de la aplicación en ejecución {#read-the-executing-applications-origin}

Una aplicación empaquetada puede usar el punto de entrada público `@omnitron-dev/omnitron/runtime` para asociar su salida duradera con los bytes admitidos para su inicio. El arranque normal de Omnitron suministra `RUNTIME_CONTEXT` mediante la inyección de dependencias de Titan antes de que se inicialicen los proveedores de inicialización temprana. Esto no agrega una dependencia de Omnitron al propio Titan.

`InstalledRuntimeContext` tiene dos estados explícitos:

| Estado | Significado | Comportamiento de la aplicación |
| --- | --- | --- |
| `verified` | La entrada compilada, la carga útil instalada, el enlace del SDK, el ejecutable de Node y las opciones permitidas coinciden con el recibo privado de instalación. | Registra la identidad del productor y del consumidor junto con la nueva salida. |
| `unavailable` | El entorno de desarrollo o una instalación heredada no tiene un contrato de origen compatible. | Informa una procedencia desconocida o rechaza una operación que la requiera. |

Metadatos malformados, una carga útil modificada o un entorno de ejecución que no coincide lanzan `RuntimeOriginVerificationError`. Estos fallos nunca se convierten en un contexto no disponible. Los procesos hijos con arranque verificado deben cargar módulos compilados desde la misma instalación comprobada. El desarrollo en árbol de trabajo conserva su ruta de carga habitual.

El contexto verificado contiene `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` y `observedAt`. Los artefactos importados conservan el lanzamiento, el manifiesto, el archivo, el commit del proyecto y el commit del SDK del productor original. El consumidor registra por separado el lanzamiento seleccionado y el alias de la aplicación. La preparación local y la generación remota de recibos utilizan el mismo mapeo de origen. Cuando un propietario compatible verifica un enlace de consumidor, la CLI y Console agrupan sus aplicaciones bajo ese lanzamiento seleccionado y conservan cada productor original en la evidencia expandida. Por lo tanto, distintos productores dentro de un mismo lanzamiento de consumidor no se confunden con despliegues en conflicto. La evidencia de consumidor faltante o malformada nunca se convierte en una selección confirmada; los recibos de inicio heredados conservan su significado original.
Las importaciones remotas siguen sujetas a las restricciones de despliegue descritas anteriormente.

`ownerAttestation` es explícitamente `null`: la verificación de la carga útil en el inicio no es un recibo de inicio del propietario de procesos ni una verificación continua de la memoria en ejecución. Un propietario más antiguo puede ejecutar la aplicación mientras su identidad de inicio permanece sin reportarse. El SDK de la aplicación no puede agregar capacidades de propietario no soportadas.

Para un script compilado independiente, llama a `verifyInstalledRuntime(new URL(import.meta.url))` antes de comenzar el trabajo. Esto verifica la entrada real del script; las variables de entorno, el Git HEAD de una copia de trabajo del código fuente y la versión de un paquete no son sustitutos. Los DTO de navegador pueden usar `ArtifactIdentity`, `assertArtifactIdentity` y `parseArtifactIdentity` desde `@omnitron-dev/omnitron/runtime/identity` sin importar APIs del sistema de archivos ni de procesos. El análisis valida los seis campos de identidad; no admite un artefacto ni demuestra que un invocador haya proporcionado metadatos veraces.

Para un recopilador de datos, confirma una sesión de ingesta con este contexto antes de abrir un flujo externo y conserva esa identidad de sesión durante todo el procesamiento posterior. No reetiquetes filas históricas ni mensajes de otro productor con el entorno de ejecución del agregador actual. Mantén explícita la ausencia de evidencia histórica.

### Empaquetar un lanzamiento específico del proyecto {#package-a-project-specific-release}

Usa el punto de entrada sin interfaz gráfica `@omnitron-dev/omnitron/release-archive` cuando un proyecto agregue su propio manifiesto firmado o artefactos nativos. Llena un directorio de preparación limpio con los archivos aprobados y luego genera los hashes antes de agregar tu manifiesto.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` rechaza los enlaces simbólicos. El escritor de archivos también soporta enlaces relativos internos para grafos de dependencias, ordena las entradas, conserva los bits de ejecución y elimina las marcas de tiempo del sistema de archivos. La creación exclusiva protege un lanzamiento existente cuando dos compiladores terminan al mismo tiempo.

## Compilar e inspeccionar {#build-and-inspect}

Registra el proyecto y haz commit de su `pnpm-lock.yaml`. El commit del proyecto
seleccionado determina cómo obtiene el controlador el framework.

- **Registro de paquetes.** Declara `@omnitron-dev/omnitron` en un importador del espacio de trabajo.
  El controlador resuelve la configuración de registro del proyecto, comprueba los
  archivos comprimidos originales frente a los resúmenes SHA-512 del archivo de bloqueo, verifica su commit
  de origen común y comprueba los archivos del paquete instalado. No es necesaria una copia
  local paralela de Omnitron. Los archivos comprimidos deben contener un `gitHead` completo; los paquetes más antiguos sin
  esa evidencia no pueden establecer su commit del framework. Las credenciales del registro
  pertenecen a la configuración del gestor de paquetes, no al manifiesto del lanzamiento.
- **Archivos comprimidos del framework confirmados en Git.** Un espacio de trabajo puede fijar archivos tarball locales del framework
  en Git. Proporciona el commit de origen exacto con `--omni-commit <sha>`.
  El compilador de lanzamientos compila de forma independiente ese commit desde el origen seleccionado,
  compara el contenido de los paquetes con los archivos comprimidos, comprueba sus resúmenes SHA-512
  del archivo de bloqueo y verifica los archivos del paquete instalado. No es obligatorio ningún proveedor de alojamiento ni nombre
  de rama. Un manifiesto escrito por el proyecto consumidor no puede establecer
  el origen del paquete por sí solo.
- **Copia de trabajo enlazada.** Para el desarrollo del framework, apunta los enlaces del espacio de trabajo a una
  única copia de trabajo de Omnitron. El controlador compila los paquetes enlazados desde su
  clon limpio. Mezclar paquetes del framework enlazados y del registro hace que la compilación falle.

### Leer el resultado de la compilación {#read-the-build-result}

Un manifiesto conservado significa que el empaquetado finalizó; no significa que el lanzamiento haya superado
sus comprobaciones. La CLI y Console interpretan los mismos resultados registrados de las puertas de validación y de los artefactos.
`release build` finaliza con **0** solo cuando cada comprobación registrada pasó y ningún artefacto
falló, con **1** cuando falla una comprobación o un artefacto, y con **2** cuando las comprobaciones están ausentes o
sin terminar (incluidos `--skip-gates`, tiempos de espera agotados y comprobaciones terminadas a la fuerza). Un fallo tiene
prioridad sobre las comprobaciones sin terminar. Las señales y las excepciones anteriores de la compilación conservan
sus códigos de salida distintos de cero habituales.

Console marca una compilación sin éxito como fallida, muestra el motivo específico de la puerta de validación o
del artefacto y conserva su ID de lanzamiento, manifiesto, registros y resultados individuales
para su diagnóstico. Superar las comprobaciones de compilación no autoriza el despliegue: la admisión de destino,
origen, entorno de ejecución, rol y ciclo de vida sigue ejecutándose al seleccionar el lanzamiento.

### Elegir un origen del SDK {#choose-an-sdk-source}

La ubicación del repositorio y la confianza son aspectos independientes. Omnitron utiliza Git en lugar
de la API de un proveedor de alojamiento para inspeccionar el historial del código fuente. GitHub, GitLab, servidores
privados, réplicas y repositorios locales usan el mismo contrato. El repositorio del paquete
oficial es un valor predeterminado proporcionado por sus metadatos, no un requisito de la
plataforma.

Mantén los valores predeterminados del proyecto junto a sus puertas de validación de lanzamiento existentes en el archivo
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

`repository` selecciona el origen real del SDK. `ref` es opcional: una referencia completa
`refs/heads/...` requiere que el commit exacto pertenezca a esa rama; una referencia completa
`refs/tags/...` requiere que coincida con esa etiqueta. Omitirla no implica `main`.
La configuración se lee del commit del proyecto seleccionado. La selección sigue un único
orden: una anulación de compilación, `omnitron.framework` confirmado en Git y, luego, los metadatos del repositorio
del paquete del framework bloqueado. Los paquetes heredados sin metadatos de
repositorio usan el repositorio declarado del paquete compilador. El desarrollo enlazado usa
su copia de trabajo enlazada a menos que se seleccione un origen explícito. Una configuración explícita no válida
falla en lugar de seleccionar otro origen de forma silenciosa.

Una anulación deliberada por compilación reemplaza esa selección:

A través de Console o RPC, seleccionar otro repositorio del SDK o proporcionar cualquier
anulación de entorno no vacía requiere una sesión de administrador vigente y una
intención de auditoría duradera antes de que comience la compilación. Los scripts de origen y los ajustes
de entorno para Git, gestores de paquetes o intérpretes pueden ejecutar código como el
usuario del sistema operativo del controlador. La auditoría registra los nombres de las variables de entorno, nunca sus
valores. Un objeto de entorno vacío no constituye una anulación.
Los operadores pueden seguir compilando proyectos registrados usando la configuración de origen confirmada en Git
y el entorno existente del controlador. La CLI local opera con el acceso existente del usuario del
sistema operativo que la invoca; la validación del entorno sigue aplicándose.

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

El cuadro de diálogo de compilación de Console expone las mismas opciones en **Origen del SDK**. Las compilaciones
ordinarias no necesitan campos adicionales. La CLI y Console informan el repositorio seleccionado, la referencia
y el commit exacto en el progreso de la compilación. Las anulaciones se registran junto con la solicitud de compilación, y
el manifiesto resultante conserva el repositorio resuelto, el commit exacto y cualquier
referencia requerida. Console deshabilita las anulaciones sin acceso de administrador vigente o
cuando un controlador anterior no informa compatibilidad; esos controladores conservan su
comportamiento anterior de selección de origen.
Las credenciales deben permanecer en el agente SSH de Git o en el asistente de credenciales; las URL que contienen
contraseñas o tokens HTTP se rechazan antes de registrar la solicitud.

Las descargas del registro utilizan la propia configuración, autenticación y cliente HTTP de pnpm.
El espacio de trabajo limpio seleccionado proporciona `pnpm-workspace.yaml` y `.npmrc`; la configuración
del usuario proporciona las credenciales, incluidos los comandos `tokenHelper` exclusivos del usuario.
Los registros por ámbito, TLS y las opciones de proxy siguen la misma precedencia que la instalación
congelada. La verificación de descargas nunca ejecuta hooks del ciclo de vida del paquete ni de `.pnpmfile`.
Los bytes comprimidos originales deben coincidir con el SHA-512 confirmado en Git antes de que su
contenido pueda establecer la identidad del paquete.

Ejecuta el controlador en un entorno normal sin redirecciones de repositorio u objetos
de Git como `GIT_DIR` o `GIT_OBJECT_DIRECTORY`. La verificación de origen rechaza
estas anulaciones porque pueden cambiar qué repositorio se inspecciona. El
ejecutor de lanzamientos hereda las claves del entorno ambiente. Una solicitud interna del registro
que requiera eliminar una clave se rechaza antes de iniciar un worker; un entorno
parcial no se trata como un entorno de proceso aislado. Los asistentes de credenciales de Git
y la configuración SSH siguen estando disponibles.

### Compilar desde orígenes locales {#build-from-local-sources}

La copia de trabajo local de Git del proyecto registrado proporciona su commit seleccionado; no se
requiere un servicio de alojamiento de proyectos accesible para clonar esas entradas locales.
Usa explícitamente un repositorio del SDK local cuando su commit esté disponible solo en la
máquina de compilación:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

El compilador sigue creando clones limpios, realizando la instalación congelada y las puertas de validación
declaradas, y verificando el contenido de los archivos comprimidos. Se requieren dependencias preparadas o un registro
accesible; elegir Git local no hace que los paquetes faltantes estén disponibles.
Para una compilación totalmente sin conexión, prepara primero esas dependencias y cualquier fixture de las puertas de validación.

La publicación del código fuente es una observación independiente en tiempo de compilación. Un repositorio local
puede ser una entrada de compilación válida sin estar publicado de forma remota. Un fallo de red
o un historial de ascendencia no disponible queda **sin verificar**, no es evidencia de que un commit no
esté publicado. Las ramas de seguimiento remoto en caché por sí solas no establecen la publicación.
La política `release.requireOnRemote` del stack decide si se requiere la publicación remota
confirmada para el despliegue. Cuando se omite o es `false`, la publicación no
es un requisito previo; un lanzamiento debe seguir cumpliendo todos los demás requisitos.
Un valor explícito `true` sigue siendo obligatorio, incluso para los productores importados. Las anulaciones
de origen no omiten las puertas de validación, las comprobaciones de suma de verificación ni esa política. Estos estados nunca indican dónde se está
ejecutando una aplicación. El uso sin conexión también requiere que los orígenes seleccionados, las dependencias
y las puertas de validación declaradas estén disponibles en ese entorno.

En Console, **Lanzamientos → Compilado con** y el comando de la CLI `omnitron release show`
identifican el origen del framework y el recuento de paquetes. Usa `--json` en la CLI para
inspeccionar las versiones de npm registradas y los resúmenes de integridad. En un stack remoto, un
lanzamiento desde registro requiere un propietario de ejecución verificado y un destino Node compatible.
Su SDK de aplicación sigue siendo el grafo empaquetado exacto identificado por el productor;
no tiene que compartir el commit del SDK del propietario. Una actualización solo del backend puede
dejar a un propietario anterior a cargo de las aplicaciones.

La admisión del lanzamiento obtiene evidencia nativa a través de las mismas credenciales SSH
registradas, verificación de host y punto final privado de Netron que la instalación. No
infiere la compatibilidad a partir de la versión pública del demonio ni exige que una
aplicación utilice el SDK del controlador. La sonda actual de propietario gestionado remoto
admite instalaciones Linux con systemd; la instalación local verifica su propietario
residente y su ejecutable nativo en el host local. Un cambio de propietario o de concesión del
controlador invalida la prueba. Un propietario no disponible, un destino incompleto o un demonio
acoplado produce un rechazo antes de cualquier migración o reinicio de aplicación. Repara
la condición indicada y repite la comprobación del lanzamiento; cambiar una marca de compilación
no establece compatibilidad.

Fija `--project-commit` para reproducir una compilación. Para orígenes enlazados,
`--omni-commit` selecciona una revisión. Para paquetes del registro comprueba el commit
exacto ya fijado por sus archivos comprimidos.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` incluye el paquete estático para el entorno de puerta de enlace de ese stack.
El despliegue conserva los directorios de compilación montados por puertas de enlace en ejecución y detenidas,
incluidas las puertas de enlace anteriores que montan una compilación directamente. Un enlace
`current-<project>-<stack>` faltante no identifica otra compilación: el montaje original
permanece protegido frente a la limpieza por retención. Las pestañas del navegador existentes mantienen el
acceso a sus recursos con hash de contenido cuando se publica una compilación más reciente.

`--keep-source` conserva los clones de compilación tras un resultado exitoso. `--skip-gates` registra
las puertas de validación como no ejecutadas; no produce un lanzamiento verificado adecuado para un
stack que requiera esas puertas de validación.

Para ejecutar las comprobaciones existentes del espacio de trabajo como puertas de validación de lanzamiento, declara sus nombres
de script en el archivo `package.json` del espacio de trabajo. Por ejemplo, establece
`"omnitron": {"release": {"gates": ["typecheck", "test"]}}` cuando ambos scripts
existan. Cada uno se ejecuta mediante `pnpm run` en orden. Un script fallido o interrumpido
deja cada puerta de validación posterior marcada como `not-run`. Usa una única definición de puertas de validación por espacio de trabajo.
Un proyecto que proporcione tanto esta lista como `scripts/gates.mjs` falla la validación.

Lee los resultados de las puertas de validación y la lista de artefactos antes del despliegue. El manifiesto
describe qué se compiló; el registro de auditoría del demonio describe qué lanzamiento
tomó un stack.

## Comprender qué se compila y qué está en ejecución {#understand-what-is-built-and-what-is-running}

Un proyecto posee múltiples stacks. Una release es una compilación almacenada que puede desplegarse en varios stacks; compilarla o descargarla no inicia ninguna aplicación. Mantén estas observaciones por separado:

| Evidencia | Qué establece |
| --- | --- |
| Manifiesto de la release | Commits de origen, puertas de compilación y artefactos empaquetados |
| Inventario actual del stack | Estado observado de los procesos, recuento de aplicaciones y accesibilidad de los nodos |
| Último despliegue registrado | El registro de auditoría `stack.start` más reciente para ese stack |
| Atestación | Qué midieron las sondas, en qué stack y en qué momento |
| Instantánea de publicación en Git | El resultado de publicación del código fuente registrado en el momento de la compilación; las nuevas compilaciones consultan el origen declarado |

En Console, selecciona el proyecto y abre **Releases**. **Estado de despliegue** enumera sus stacks, la ubicación, los recuentos de aplicaciones en ejecución/configuradas y el último despliegue registrado. La misma vista aparece en los detalles de la release y del stack. Los enlaces de stack y release conectan estas vistas. La lista de artefactos cuenta el almacenamiento en el controlador, dentro del filtro de proyecto seleccionado. No es un recuento de despliegues activos. **Carga elevada del host** registra un promedio de carga de cinco minutos de un host de compilación superior a su número de núcleos de CPU cuando finalizaron las comprobaciones; los resultados de las puertas permanecen separados.

Por ejemplo, `dev: stopped, Apps 0/6` y `test: running, Apps 6/6` describen dos stacks configurados en los que solo el stack remoto está en ejecución. Una release histórica junto a `test` no demuestra que esos procesos sigan utilizando esa compilación tras actualizaciones posteriores. Los propietarios actualizados informan recibos de lanzamiento verificados: el ID de la release, el SHA-256 del manifiesto original, el SHA-256 del artefacto, el ID de lanzamiento y la hora de verificación acompañan a cada observación de proceso. Console muestra **Release de lanzamiento verificada** solo cuando cada aplicación en ejecución observada cuenta con evidencia de lanzamiento completa y coherente. Los pares faltantes, los propietarios heredados, los manifiestos en conflicto y las releases mixtas permanecen explícitos. Un recibo identifica el artefacto admitido en el lanzamiento; no inspecciona de forma continua el código ya cargado en memoria. Nunca infieras la identidad de lanzamiento a partir del último registro de auditoría, un nombre de directorio o un marcador de caché de compilación. Un nodo inaccesible o una solicitud de inventario fallida permanece como desconocido, no como detenido ni vacío. Los recibos de lanzamiento confían en el nodo, en su propietario de proceso y en el sistema de archivos local; no son atestaciones remotas firmadas frente a un host comprometido u otro proceso con los mismos privilegios de usuario del sistema operativo.

El propietario también informa la `generation` actual de la aplicación, de forma independiente del `launchId` de su recibo. El lector compartido exige que coincidan cuando el propietario proporciona una generación. Esto abarca trabajadores de hilos, grupos de procesos y aplicaciones exclusivamente de trabajadores que no tienen un único PID principal; `pid: null` no significa que dicha aplicación se haya detenido. El reemplazo de un proceso hijo invalida el recibo actual. Para las aplicaciones instaladas, el reemplazo automático repite la verificación original del ejecutable y del entorno del cargador antes de iniciar el proceso. Una vez que la membresía se estabiliza, el propietario vuelve a comprobar la release instalada y confirma únicamente los hijos del supervisor y los trabajadores del grupo exactos y activos observados durante toda esa comprobación. Un archivo modificado, una admisión fallida, un trabajador faltante o una detención concurrente mantienen el motivo explícitamente como **sin informar**. Por lo tanto, el reciclaje normal de trabajadores puede recuperar un recibo verificado sin reiniciar toda la aplicación. Un redimensionamiento completado parcialmente puede confirmar los miembros reales; la disponibilidad y el recuento de trabajadores solicitado siguen siendo observaciones separadas.

Una generación obsoleta o con formato incorrecto no puede rescatarse mediante un PID positivo. Los propietarios más antiguos sin una generación conservan su lectura basada en PID; las aplicaciones sin un PID principal permanecen como **sin informar** hasta que un propietario actualizado pueda observar su lanzamiento. Una actualización del backend por sí sola no puede inventar esta evidencia faltante. En los stacks distribuidos, cada réplica física lleva su propia generación y recibo; una fila agregada nunca sustituye a una réplica no disponible.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Este comando de solo lectura utiliza el mismo modelo que Console. El código de salida `0` significa que las observaciones disponibles resuelven el informe; `2` significa evidencia incompleta, incluida una release actual sin informar o historial/inventario no disponible; `1` significa fallo del comando. La salida JSON separa `inventory`, `history` y `runningRelease` por stack. Las salidas JSON anteriores de `list` y `show` conservan `deployedOn` por compatibilidad e identifican su significado con `deploymentEvidence: "audit-history"`.

Cuando falte la evidencia de lanzamiento o una instalación pueda haber cambiado, usa **Inspeccionar archivos instalados** en la fila de Estado de despliegue del stack, o `--inspect-installed` en la CLI. Esta es una operación explícita de solo lectura disponible para los visores; nunca se ejecuta durante el sondeo de estado y nunca reinicia aplicaciones. El nodo vincula su lectura a observaciones recientes del propietario sobre el proceso, la hora de inicio y el punto de entrada, y luego calcula el hash de los archivos retenidos y del arranque actual. El controlador compara el SHA-256 **y el recuento de bytes** del archivo con cada manifiesto de proyecto coincidente.

El resultado separa una release base retenida de las modificaciones instaladas. Un arranque modificado o una compilación de framework informada diferente se marca como **modificado**. Los artefactos reutilizados pueden coincidir con varias releases: todos los candidatos permanecen visibles como ambiguos. Un arranque coincidente es solo una comprobación parcial de la instalación; no se han verificado otros archivos ni la memoria cargada. Las observaciones en disco nunca crean recibos de lanzamiento. Los archivos faltantes, los backends de nodo no compatibles, las marcas de compilación no disponibles, los errores de catálogo y los cambios durante la inspección permanecen explícitos, en lugar de convertirse en una falsa coincidencia. La salida JSON añade una colección `installed` separada sin cambiar `runningRelease`; las modificaciones, la ambigüedad o una inspección incompleta también devuelven el código de salida `2`.

La inspección está acotada: un escaneo por nodo, como máximo 32 manejadores de aplicación, ocho archivos por instalación, 512 MiB por archivo y 2 GiB de entrada de archivos por nodo. Los subprocesos de archivos tienen un límite de tiempo de diez segundos y salida acotada; el trabajo en disco del nodo tiene un límite de tiempo de 45 segundos. Un stack inspecciona como máximo 16 nodos con cuatro solicitudes concurrentes e informa de cualquier nodo excluido por el presupuesto de tiempo. Las instalaciones más grandes o las fuentes faltantes requieren una investigación de integridad aparte. No se aceptan rutas de archivo, variables de entorno ni contenidos de archivo del visor.

La etiqueta neutra **Historial: test** indica un despliegue registrado. **Git: publicación registrada** indica que el manifiesto registró un resultado positivo de publicación del código fuente. **Git: fuente no publicada** indica que registró un resultado negativo, incluida una fuente explícitamente local. **Git: sin verificar** indica que el compilador no pudo establecer la publicación. Estas etiquetas describen evidencia del código fuente, no la ejecución en localhost, el estado de carga al almacén de artefactos ni la disponibilidad actual de un servidor Git.

Las nuevas compilaciones consultan las ramas y etiquetas actuales del origen declarado. Las referencias remotas en caché por sí solas no pueden establecer la publicación. Los manifiestos más antiguos conservan la observación más débil de seguimiento remoto realizada por su compilador; actualizar Console no refuerza ni reescribe esos recibos. Vuelve a compilar para obtener la nueva observación. La política de stack `requireOnRemote` existente continúa evaluando el resultado registrado para que una actualización no invalide silenciosamente las releases fijadas ni el rollback.

Las configuraciones importadas conservan su espacio de nombres en tiempo de ejecución. El estado de despliegue une ese espacio de nombres al proyecto/stack canónico y elige el registro más reciente. Los registros en conflicto o las marcas de tiempo no válidas permanecen como incertidumbre explícita; no se necesita registrar proyectos adicionales.

El punto de entrada apto para navegadores `@omnitron-dev/omnitron/release-reading` exporta `readReleaseDeploymentState`, `stackDeploymentHistory` y `readSourcePublication` para otros clientes. Compone las API existentes de stack y auditoría sin aprovisionar, iniciar, detener ni desplegar nada.

## Identidad de las dependencias {#dependency-identity}

Para el desarrollo local del SDK, ejecuta `omnitron sdk init` para instalar o actualizar el hook gestionado de pnpm. Las anulaciones relativas `file:` y `link:` se resuelven desde el espacio de trabajo consumidor en el perfil de desarrollo, incluidas las dependencias transitivas. Usa `omnitron sdk registry` para paquetes publicados u `omnitron sdk vendored` para archivos confirmados en el repositorio.

El paquete local incluye paquetes del espacio de trabajo y anulaciones locales de archivos `file:`. Solicita a pnpm las anulaciones efectivas, valida el nombre de paquete de cada archivo y registra su versión y SHA-256 en `BUNDLE.json`. El destino instala esos mismos bytes. Un archivo faltante o un archivo fuera de su espacio de trabajo de origen hace fallar la compilación en lugar de seleccionar silenciosamente el paquete publicado. La copia se vuelve a verificar antes de completar el paquete; cambiar un archivo durante el empaquetado hace fallar la compilación. El contenido de los archivos, la configuración de resolución y los lockfiles también participan en la caché de compilación de la aplicación, incluidos los reemplazos con la misma versión.

Las dependencias directas y las dependencias opcionales utilizan la misma anulación que los consumidores transitivos. También se conservan las anulaciones de versión del registro. Los binarios específicos de la plataforma se instalan en el destino; un árbol `node_modules` de macOS nunca se copia a Linux. Después de publicar una dependencia en npm, actualiza su versión y su lockfile, elimina su anulación de archivo local y verifica una instalación limpia antes del despliegue.

### Verificar una dependencia desde el registro {#promoting-a-dependency-from-npm}

Para una release coordinada de Xec o Kysera, compara cada versión exacta con el SHA-512 guardado por el publicador. Una carga aceptada, una etiqueta de distribución y un tarball descargable pueden hacerse visibles en momentos diferentes. Descarga por nombre de paquete y versión exacta desde una caché limpia para ejercitar el mismo índice que una instalación. Si esta lectura devuelve `ETARGET` después de que npm aceptara la carga, conserva el recibo original y reintenta la lectura a medida que se actualiza el índice del registro.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.3'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Compara el SHA-512 de los bytes descargados tanto con la integridad del registro como con el recibo de preparación. Una vez que todo el lote coincida, actualiza juntos los manifiestos y el lockfile. Mantén cualquier excepción de antigüedad mínima de release acotada a una versión de paquete exacta y verificada. Ejecuta dos compilaciones desde copias limpias separadas con el mismo ejecutable de Node, la misma versión de pnpm y el mismo destino. Compara el runtime, los archivos de aplicación y los recursos estáticos, y luego prueba la admisión de los archivos resultantes frente al runtime de destino. Los registros de releases activas siguen haciendo referencia a sus resúmenes criptográficos originales.

### Seguir una transferencia remota {#following-a-remote-transfer}

Abre **Despliegues** en el espacio de trabajo del proyecto o ejecuta `omnitron --json stack progress <project> [stack]`. Cada inicio de stack remoto asigna un ID de operación al aprovisionamiento y la entrega en todos sus nodos. Expande **Detalles de la transferencia** para copiar ese ID, la marca de tiempo o la release seleccionada. Dos stacks que comparten un host y un nombre de aplicación tienen observaciones separadas. El último informe para cada stack, nodo y aplicación se mantiene en la memoria del controlador. Un controlador anterior puede proporcionar informes sin identidad de espacio de trabajo. Console los mantiene detrás de un control explícito. Usa **Auditoría** para los inicios registrados y **Releases** para obtener evidencia de qué artefacto cargó un proceso.

## Validar copias de código fuente enlazadas {#validate-linked-source-checkouts}

Las aplicaciones de desarrollo pueden compartir una copia local hermana de Omnitron. El compilador de releases reproduce esa disposición relativa con clones limpios de commits fijados. Las herramientas de aplicación pueden usar la misma validación mediante el punto de entrada exclusivo de Node `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

El planificador rechaza múltiples raíces de código fuente externas, destinos fuera del espacio de trabajo y disposiciones que escapen del directorio de compilación aislado. Las herramientas también deben comprobar que existan los enlaces instalados y los manifiestos de paquete. Las dependencias publicadas no necesitan una disposición de copias locales hermanas. No reemplaces esta validación por un recuento permitido de enlaces: añadir un módulo de framework no cambia si una disposición es reproducible.

## Verificar el sistema desplegado {#verify-the-deployed-system}

Una atestación registra lo que las sondas midieron sobre una versión en un stack específico.
El éxito de la compilación por sí solo no demuestra que la aplicación desplegada funcione.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` prepara las propias sondas de la versión en el nodo del stack y las ejecuta
bajo su concesión de despliegue. El proyecto proporciona la implementación de sus sondas.
El daemon registra los resultados y la procedencia de los orígenes de las sondas.

Para enviar en su lugar un resultado ya recopilado:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Utiliza un único modo de entrada: `--on-node` o `--from`. El daemon comprueba la vigencia
de la atestación frente al historial de despliegues. Un fallo de sonda registrado sigue
siendo un fallo; almacenar el resultado no lo convierte en una puerta aprobada.

## Mover una versión entre máquinas {#move-a-release-between-machines}

Configura `releaseStore` en la configuración del daemon y guarda su credencial
en la bóveda. Los comandos de transferencia utilizan el almacén de artefactos:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Un `pull` verifica la versión recibida antes de hacerla disponible localmente.
`--root <dir>` cambia el directorio raíz local de versiones. `push --repair` reescribe objetos
cuando se detecta que un almacén está dañado; es una operación de reparación explícita.

### S3 privado en un nodo de compilación {#private-s3-on-a-build-node}

Un único bucket de S3 puede dar servicio a compiladores en distintas máquinas. Usa su endpoint HTTPS cuando los compiladores puedan alcanzarlo directamente. Para un servicio MinIO vinculado a loopback, configura el compilador en el host de almacenamiento con su endpoint local. En otros compiladores, añade una ruta SSH hacia el mismo bucket en la configuración del daemon. Omnitron utiliza Xec para abrir un socket de reenvío privado para cada transferencia. La CLI, los trabajos de compilación y Console usan la misma configuración.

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

La cuenta de servicio SSH solo necesita reenvío local hacia la dirección loopback numérica y el puerto declarados. Restringe su clave a ese destino. Mantén deshabilitadas las sesiones de shell, el reenvío de agente, los PTY y el reenvío remoto. Una clave privada cifrada puede indicar una entrada de la bóveda en `ssh.passphrase`. Antes de habilitar la ruta, verifica la huella digital del servidor SSH mediante el registro del nodo u otro canal de confianza. La clave de S3 controla el acceso de forma independiente. Limita un escritor a los objetos de su proyecto y concede a los lectores únicamente el acceso necesario para obtener versiones verificadas.

Ejecuta `omnitron release preflight` o abre **Releases → Build a release** para ver el destino configurado. Esta inspección lee la configuración. Confirma la entrega real publicando una versión verificada, descargándola en otro host y comparando el SHA-256 del índice. Una ruta SSH cerrada aborta la transferencia. Repetir la operación comprueba el índice de S3. Los endpoints loopback en distintas máquinas apuntan a servicios separados a menos que se configure la ruta. Actualiza todos los clientes participantes antes de introducir la configuración SSH opcional o escribir índices de formato 2 en un bucket compartido.

Para un almacén compartido, emite credenciales de escritura independientes para el prefijo de cada proyecto y credenciales de solo lectura para sus consumidores. Concede a los escritores permisos de PUT condicional y GET sobre los objetos de su proyecto. Mantén la identidad administrativa en el host de almacenamiento. Valida el acceso con una versión sintética antes de asignar un perfil de trabajo. Un lector debe fallar al intentar escribir, un compilador debe fallar al intentar escribir en el prefijo de otro proyecto y un GET anónimo de un índice conocido debe fallar. Compara el resumen real del índice y los bytes del archivo comprimido después de un pull en cada host participante y después de una transferencia interrumpida.

Una cuenta OpenSSH exclusiva para reenvío puede usar `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` y `MaxSessions 0`. Deshabilita el reenvío de sockets Unix y el reenvío inverso, el reenvío de agente, X11 y la asignación de PTY para esta cuenta. Emite una clave distinta por nodo y haz que las claves públicas autorizadas sean legibles por la cuenta. Confirma la política efectiva con `sshd -T -C` y prueba un destino permitido y otro rechazado. Guarda las credenciales SSH y las credenciales S3 en las bóvedas de sus respectivos nodos.

Comprueba el soporte de seguridad del servidor S3, así como su compatibilidad con escrituras condicionales. La imagen archivada de MinIO Community de septiembre de 2025 acepta escrituras falsificadas con tráiler sin firmar bajo las condiciones documentadas en el aviso del proveedor. Un bucket aislado y una red privada no verifican la firma de una solicitud. [Aviso de seguridad de MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Conservar artefactos recuperables {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Sin `--yes`, prune informa qué eliminaría. La depuración aplicada protege las
versiones referenciadas por los registros de despliegue más recientes. Si ese historial no está disponible
o una versión registrada carece de identidad, la depuración aplicada normal se rechaza. Esta
protección no atestigua la identidad del proceso actual; conserva explícitamente los artefactos
de recuperación e investiga los despliegues fuera de banda antes de eliminarlos.

Conservar un artefacto es solo una parte de la recuperación. Una aplicación anterior
aún debe ser compatible con el esquema actual. Consulta
[Preparación para producción](../deployment/production-readiness.md).

## Integración de herramientas del proyecto {#project-tool-integration}

Las sondas y herramientas de cuenta específicas de la aplicación pertenecen al repositorio de la
aplicación. Omnitron proporciona el transporte entre nodos, la coordinación de despliegues y las
direcciones de los contenedores.

El entorno del contenedor utiliza `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` y `<PROJECT>_GATEWAY_CONTAINER`. El espacio de nombres
proviene del nombre del proyecto registrado, en mayúsculas y con los signos de puntuación reemplazados
por guiones bajos. Los valores utilizan el prefijo real de contenedores del stack. Un proyecto
llamado `sample` recibe por tanto `SAMPLE_PG_CONTAINER`, incluso si sus
contenedores usan un prefijo personalizado.

Este contrato permite que una aplicación privada siga siendo un banco de pruebas de integración
sin convertir su identidad en parte del framework.

Las herramientas TypeScript del lado del operador pueden importar `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` y
`StackInfrastructureManager` desde `@omnitron-dev/omnitron/operations`.
Este es un punto de entrada de servidor/CLI: mantenlo fuera de los paquetes de navegador y deja que el
daemon conserve las credenciales de transporte en su bóveda. La CLI habitual y los pipelines de Console
siguen siendo la interfaz para ejecutar y supervisar despliegues.

### Verificar un recibo de despliegue {#deployment-target}

Un Pipeline puede finalizar correctamente tras preparar una compilación. Para saber si también
activó la aplicación prevista, comprueba por separado el destino guardado y el
recibo de ejecución. Las utilidades en
`@omnitron-dev/omnitron/deployment-target` responden tres preguntas.

| Pregunta | Comprobación |
| --- | --- |
| ¿Es esta la ruta prevista? | `registeredDeploymentTarget` lee `OMNITRON_DEPLOYMENT_TARGET` desde un único paso incondicional de Xec sin reintentos ni dependencias. El destino vincula proyecto, stack, ID de nodo, commit del operador, revisión y resumen del artefacto. El nodo debe coincidir con el paso. |
| ¿Fue esta la solicitud revisada? | `matchesDeploymentRequest` compara los ID de ejecución y Pipeline, la revisión de definición esperada, el destino y el resumen de revisión opcional. Una ejecución parametrizada no puede calificar. |
| ¿Informó la activación? | `deploymentConfirmed` requiere éxito para la ejecución y para el único paso de Xec, código de salida cero y una línea JSON final que contenga únicamente `status: "confirmed"` y el `deployment` coincidente. |

Usa `checkedDeploymentCatalog` sobre los dos primeros resultados del descubrimiento con ámbito.
Rechaza las filas no relacionadas de controladores antiguos que ignoran el ámbito.
Una ruta guardada no otorga autoridad alguna. Para el estado actual del proceso, consulta
[la versión en ejecución](#understand-what-is-built-and-what-is-running).

## Referencia de comandos {#command-reference}

| Comando | Propósito |
| --- | --- |
| `omnitron release build <project>` | Compilar commits fijados del proyecto y del runtime |
| `omnitron release list` | Listar artefactos del controlador e historial de despliegues registrado |
| `omnitron release status <project>` | Observar la ubicación del stack, el estado del proceso y el historial de despliegues separado |
| `omnitron release show <id>` | Inspeccionar commits, puertas y artefactos |
| `omnitron release attest <id>` | Registrar resultados de sondas para un stack |
| `omnitron release push <id>` | Subir al almacén de artefactos configurado |
| `omnitron release pull <id>` | Obtener y verificar una versión almacenada |
| `omnitron release prune` | Previsualizar o aplicar la retención |

Usa `--help` en un comando para ver su conjunto completo de opciones.

## Preparación sin dañar la versión en ejecución {#prepare-without-damaging-the-running-release}

La instalación remota de aplicaciones utiliza un directorio separado identificado por la versión del paquete y el resumen del artefacto. Reinstalar una versión de paquete no borra el directorio actualmente en ejecución. Una transferencia fallida, una validación de archivo fallida o una comprobación de destino fallida dejan intactos los archivos de la aplicación existentes. Las versiones verificadas nunca instalan paquetes al llegar. La ruta explícita de paquete de desarrollo heredada tiene comprobaciones de instalación y motor independientes; no constituye una alternativa de respaldo para una versión verificada rechazada.

El recibo de instalación registra el SDK y la carga útil sin modificar de la aplicación, las identidades del productor y del consumidor, el destino de ejecución exacto y la vinculación del propietario físico. Se rechaza la reutilización del recibo de otro propietario incluso cuando sus bytes de SDK coinciden. La preparación no evalúa ningún módulo de aplicación. Una entrada instalada debe superar la comprobación de su recibo antes de la introspección de arranque o la ejecución de scripts; un recibo faltante o modificado no puede convertirla silenciosamente en una aplicación de desarrollo.

Para cada nodo, todos los artefactos seleccionados deben instalarse y migrar correctamente antes de publicar nuevas definiciones de arranque. Si falla una preparación, no se activa ningún candidato en ese nodo. Es posible que migraciones anteriores exitosas ya se hayan confirmado: esto no es una transacción entre bases de datos de aplicaciones. Utilice cambios de esquema retrocompatibles y copias de seguridad de bases de datos verificadas.

La publicación conserva las definiciones de las aplicaciones ajenas al despliegue seleccionado, actualiza las rutas de versión del contrato explícito de actualización de host manteniendo sus hooks y escribe los archivos privados de arranque mediante reemplazo atómico de archivos. Una instantánea privada de registro en el nodo permite restaurar la configuración anterior tras un fallo de publicación o registro. Una publicación multiarchivo puede interrumpirse; la comprobación previa a la actualización del host rechaza una configuración inconsistente. La restauración de la configuración no demuestra por sí sola que los procesos en ejecución se hayan revertido; inspeccione el estado de salud de la aplicación y el resultado del despliegue.

### Compilar por delante de la copia de trabajo en ejecución {#published-source}

Suponga que una copia de trabajo registrada limpia debe permanecer en la revisión A mientras su rama publicada está lista para la revisión B. Para una operación `xec update stack-auto`, coloque un objeto `publishedSource` bajo `builder` en una política privada separada. Acepta exactamente tres campos.

| Campo | Evidencia requerida |
| --- | --- |
| `localCommit` | SHA completo de A. La rama extraída, su referencia de rama local y HEAD deben coincidir. |
| `commit` | SHA completo de B, un commit diferente descendiente de A. Tanto la referencia local de seguimiento remoto como la rama anunciada por el remoto deben apuntar a B. |
| `remoteSha256` | SHA-256 en minúsculas de la URL de obtención aprobada, sin salto de línea final. El remoto debe tener una URL de obtención y una URL de envío idéntica. |

El emisor compila una instantánea limpia a partir de la referencia de seguimiento verificada, dejando intactas la copia de trabajo registrada y sus dependencias. Un cambio en cualquiera de las revisiones o en el remoto antes del envío bloquea la actualización. Mantenga la misma política para la revisión, preparación, activación y conciliación tras una respuesta perdida. Un cambio posterior en la rama no puede indicarle si una operación enviada llegó a ejecutarse. Inspeccione su recibo antes de tomar otra decisión.

Este modo excluye `--watch`. Omita `publishedSource` para seguir la rama local. Para un traspaso de backend, verifique por separado cualquier [recibo de montaje histórico](./backend-handoff.md#historical-mounts).

### Preparar una puerta de enlace mientras el sitio anterior atiende tráfico {#prepare-gateway}

Para una puerta de enlace directa, solicite la preparación de entorno durante la **primera** entrega de Files. Desde una copia de trabajo de controlador compilada con una política de aplicación revisada, deténgase en la preparación para inspeccionar el resultado antes de conmutar.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

La preparación verifica el árbol candidato mientras el sitio original permanece activo. Una preparación existente conserva sus entradas originales. En la activación, la transición `preserve` comprueba la infraestructura en ejecución y los árboles de origen y destino revisados. Un retorno también comprueba la generación seleccionada.

Si la versión modifica un módulo existente de OpenResty, ambos pares deben admitir `--stage-gateway-lua`. Inclúyalo junto con `--stage-direct-gateway` en la primera preparación. Solo puede cambiar un archivo regular `lua/<name>.lua` con modo `0644` en el árbol montado. El directorio debe permanecer montado de solo lectura en el mismo contenedor de puerta de enlace.

Durante la detención retenida, el destinatario verifica los bytes montados, prueba la configuración y permite una recarga tras la validación. Debe observar trabajadores de reemplazo estables bajo el mismo proceso maestro. Si falta una respuesta o los trabajadores divergen, conserve ambas compilaciones, el registro de detención y el diario del destinatario. Concilie la operación antes de realizar otra acción. No repita la recarga.

Si se rechaza una carga de puerta de enlace directa antes de la publicación, la CLI receptora finaliza con `GATEWAY_UPLOAD_REFUSED` y conserva el diario del destinatario sin modificar el selector activo ni las aplicaciones en ejecución. Tanto el controlador como la CLI receptora pueden revisar un único reintento solo estático:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Omita `--stage-direct-gateway` y `--stage-gateway-lua` en la revisión y el reintento; Xec recupera las entradas de preparación originales del diario de preparación. La revisión verifica la solicitud original, ambos árboles de aplicación instalados en el destinatario, el selector activo y la evidencia de rechazo (el protocolo 1 comprueba la única carga rechazada intacta que coincide en tamaño de archivo y SHA-256; el protocolo 2 verifica el sello de rechazo tipado). El reintento prepara únicamente el árbol estático sin reinstalar aplicaciones, cambiar el selector ni recargar la puerta de enlace.

Para una pila de árbol de trabajo local con contenedores conservados, consulte [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) para revisar y atestiguar un cambio local en `lua/*.lua` frente a los commits de Git y los archivos montados activos.

`omnitron fleet publish-assets` retiene por separado los activos públicos inmutables. Elija un ID de nodo o `--local` y proporcione `--request` con los inventarios del propietario y de origen fijado. El recibo informa los archivos añadidos y reutilizados. Esto permite mantener disponibles para los navegadores los fragmentos antiguos con hash tras una conmutación.

El protocolo de despliegue utiliza comandos de destinatario ocultos ejecutados como la cuenta de servicio inscrita con descriptores de archivo privados `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`, límite de 512 MiB) y comprobaciones de identidad del descriptor antes de la publicación: `omnitron fleet verify-published` verifica ambos árboles de aplicación instalados y la evidencia del propietario, `omnitron fleet probe-static` comprueba la cuenta de servicio y el directorio de bloqueo privado, `omnitron fleet receive-static` transmite y valida el archivo por stdin, `omnitron fleet review-static` inspecciona la evidencia de rechazo en modo de solo lectura, `omnitron fleet select-static` comprueba o cambia el selector directo, y `omnitron fleet gateway-operation` gestiona una publicación aprobada. Ejecute el flujo de trabajo de despliegue revisado en lugar de invocar estos trabajadores manualmente. Consulte la [guía de actualización de host](https://github.com/omnitron-dev/omni/blob/v0.4.41/apps/omnitron/HOST-UPGRADES.md).

Para migraciones aditivas de PostgreSQL que requieren preparar una versión de retorno compatible con el mismo SDK (`xec recovery-handlers`), verificar programas históricos de migración del registro (`reviewRegistryCliRelease`) y coordinar un propietario de datos PostgreSQL inscrito (`xec migrate-release`), consulte [Migraciones aditivas de PostgreSQL revisadas](./migrations.md#reviewed-additive-postgres-migrations).

### Verificar el próximo inicio del demonio {#verify-daemon-startup}

Antes de una actualización controlada del demonio, Omnitron compara el inventario en servicio con la configuración que un demonio nuevo cargaría desde el disco. Las aplicaciones faltantes o las rutas de versión obsoletas provocan el fallo de la comprobación previa antes de detener el demonio. El ejecutable Node real de un demonio bifurcado se captura y se reutiliza para el reinicio controlado, sin cambiar el enlace global de Node del host. Las actualizaciones de systemd conservan la vinculación de tiempo de ejecución capturada de la unidad. Las comprobaciones de salud específicas de la aplicación deben superarse después de la restauración.

Los nodos nuevos sin un entorno de ejecución utilizan Node 22.23.4 de forma predeterminada. Los entornos de ejecución existentes no se reemplazan globalmente mediante un despliegue. Compruebe la compatibilidad del motor de la aplicación y utilice una configuración de entorno de ejecución o supervisor con ámbito explícito al actualizar un host que ejecuta otro software.
