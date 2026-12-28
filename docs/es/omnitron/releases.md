---
id: "es/omnitron/releases"
slug: "/es/docs/omnitron/releases"
title: "Lanzamientos y verificación"
description: "Compila a partir de commits fijados del proyecto y del entorno de ejecución, verifica artefactos, realiza la atestación en una pila y conserva una ruta de recuperación."
locale: "es"
canonicalId: "omnitron/releases"
canonicalSha256: "27bfe82204c9fa07"
---

# Lanzamientos y verificación {#releases-and-verification}

`omnitron release` separa la compilación de un artefacto de su despliegue. Un
lanzamiento registra el **commit del proyecto** y el **commit de Omnitron**
utilizados para compilar sus aplicaciones. La compilación se ejecuta en clones
limpios y almacena sus compuertas, artefactos y manifiesto.

## Desarrollo local con el SDK y despliegues desde el registro {#local-sdk-development-and-registry-deployments}

[Configura el registro](../getting-started/package-registry.md#project) para tu espacio de trabajo. Proporciona al ejecutor de compilación un lector independiente. Verifica que las versiones fijadas estén disponibles antes de crear un lanzamiento.

Confirma las versiones exactas de la plataforma en tu catálogo de pnpm y el
archivo de bloqueo del registro resultante. Con una copia de trabajo local del
framework, `omnitron sdk init` prepara un pequeño hook de pnpm para el
repositorio consumidor. Confirma ese hook y su archivo de bloqueo actualizado.
Detén las aplicaciones del árbol de trabajo antes de cambiar sus dependencias
instaladas. Desde el espacio de trabajo consumidor:

```sh
omnitron sdk dev /work/framework --stack dev
```

El comando compila los paquetes seleccionados y verifica su resolución física
entre los importadores del espacio de trabajo. Un perfil privado en
`.omnitron/dev-sdk` proporciona las anulaciones locales y el bloqueo de pnpm a
las instalaciones normales, comandos de prueba e IDEs. Mantén el comando en
ejecución mientras editas la plataforma. Observa los cambios en el código
fuente, espera a que las compilaciones tengan éxito y luego actualiza las
aplicaciones en línea afectadas cuya política de observación esté habilitada en
la pila local nombrada. Un frontend de Vite puede servir los módulos compilados
de los paquetes seleccionados a través de su ruta normal de HMR. Omite `--stack`
para encargarte tú mismo de la recarga de la aplicación. Usa `--no-watch` para
instalar el perfil por separado. Reanuda con `omnitron sdk dev --stack dev`. La
selección guardada persiste, pero el observador es un proceso en primer plano: se
detiene cuando ese comando finaliza.

Al cambiar la selección, primero se conservan la instalación de dependencias
actual y las salidas de compilación en `OMNITRON_DEV_CACHE`. Esta copia de
recuperación es independiente de las copias de seguridad de bases de datos de la
aplicación: permite a `sdk recover` restaurar los bytes exactos del SDK anterior
sin volver a compilar ni realizar otra resolución de dependencias. Coloca la
caché en un volumen de desarrollo con espacio suficiente para los bytes
retenidos indicados. Una recompilación explícita única o un inicio revisado
también conserva una copia de recuperación cuando la selección ya está activa.
Un acierto en la caché de Turbo aún puede reemplazar archivos en el directorio
de salida.

A partir de Omnitron 0.4.13, cada línea de progreso del SDK nombra la siguiente
fase e indica la duración de la fase completada junto con el tiempo total
transcurrido. El inventario mide los archivos seleccionados. La retención los
copia y comprueba las copias. La verificación vuelve a comprobar los archivos
originales y guarda la prueba de recuperación. El recuento en MiB indicado cubre
las dependencias y las salidas generadas.

Las lecturas de archivos, las comprobaciones de entrada y las copias
independientes se ejecutan con concurrencia acotada. La prueba registra el
contenido, los modos y los enlaces simbólicos en orden determinista. Si la copia
falla, todos los escritores activos terminan antes de que se elimine el
directorio privado de preparación. La recuperación rechaza ediciones externas o
una escritura interrumpida cuya propiedad no pueda establecerse. Detén los
consumidores del código fuente antes de la recuperación; un tiempo de espera
agotado no es prueba de que un escritor anterior se haya detenido.

Para una pila en árbol de trabajo detenida intencionadamente, primero confirma
que su última detención conservó la infraestructura. Obtén una nueva revisión de
inicio sobre ese estado detenido y luego pasa su resumen al observador del SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

El observador compila el SDK y solicita un inicio para esa detención. Las
primeras generaciones de aplicaciones confirmadas establecen los recibos del
SDK. Si la respuesta se pierde, inspecciona el estado informado antes de
intentarlo de nuevo. Las aplicaciones que gestionan su propio HMR (`watch: false`)
se informan por separado. Añade `--no-watch` para un único inicio revisado.

`omnitron --json sdk status` informa el origen activo y el recuento de
importaciones verificadas. Añade `--stack dev` para comprobar los recibos
existentes frente a las generaciones actuales del propietario.
Después de detener las aplicaciones que usan el SDK de desarrollo, elige el comando que coincida con la distribución en el archivo de bloqueo del proyecto.

| Distribución del proyecto | Regreso desde desarrollo | Verificación |
| --- | --- | --- |
| Paquetes npm | `omnitron sdk registry` | Las versiones instaladas y el SHA-512 coinciden con el archivo de bloqueo del registro congelado. |
| Archivos SDK confirmados | `omnitron sdk vendored` | Los blobs de Git de los archivos, los hashes del archivo de bloqueo, los archivos de paquetes instalados y las dependencias transitivas del framework coinciden. |

Establece `omnitron.release.frameworkInput` en el manifiesto del paquete raíz en `"registry"` o `"vendored"` para exigir esa entrada en las compilaciones de lanzamiento. Para un lanzamiento vendored, proporciona la revisión completa del framework con `--omni-commit` y el repositorio de origen para la reproducción. El compilador comprueba los archivos antes de instalar el proyecto. Usa `omnitron sdk recover` si se interrumpió un cambio de distribución.

## Recompilar un artefacto {#rebuilding-an-artifact}

Una compilación dirigida resuelve los mismos nombres de pila que el demonio. Lee
`omnitron.stacks.json` desde el directorio registrado en la copia limpia y luego
aplica las declaraciones del archivo de ecosistema con precedencia en caso de
colisiones de nombres. La selección de artefactos, los programas de migración de
bases de datos y los archivos estáticos de la pasarela usan ese mapa resuelto.
Un archivo de pila no válido detiene la compilación.

Registra el directorio que contiene la configuración del ecosistema. El
compilador clona todo el repositorio en el commit seleccionado y lee esta
configuración desde su ruta registrada. A partir de ahí, busca el
`pnpm-lock.yaml` confirmado más cercano hacia la raíz del repositorio. El
directorio de ese archivo de bloqueo es propietario de la instalación de
dependencias, las compilaciones del espacio de trabajo y las compuertas. Una
configuración anidada puede compartir el archivo de bloqueo del monorepo. El
manifiesto registra su ruta relativa en `project.directory`.

Declara `@omnitron-dev/titan` como dependencia en tiempo de ejecución de cada
aplicación de arranque. Durante el empaquetado, el compilador resuelve su punto
de entrada público dentro del grafo de aplicaciones instalado. Una dependencia de
Titan proporcionada únicamente por un espacio de trabajo padre falla esta
comprobación antes de escribir un archivo.

Compila a partir de commits limpios del proyecto y del framework con los
archivos de bloqueo registrados y su gestor de paquetes fijado. La marca de
tiempo de compilación en un paquete limpio del framework es la hora del commit;
el registro de lanzamiento guarda cuándo se ejecutó realmente la compilación.
Una exportación de código fuente sin metadatos de Git puede proporcionar
`SOURCE_DATE_EPOCH` en segundos Unix enteros para la marca de compilación. CI
compara el SHA-256 de dos archivos compilados y empaquetados de forma
independiente y verifica que cambiar el contenido de un archivo o el permiso de
ejecución cambia el hash.

Los hashes de archivo iguales identifican los bytes entregados. Por sí solos no
identifican un proceso en ejecución ni demuestran que las dependencias nativas
compiladas para macOS se ejecutarán en Linux. Usa el recibo de lanzamiento y el
entorno de ejecución de destino al comprobar una pila.

### Elegir el almacenamiento de compilación {#choose-build-storage}

El compilador nativo, el catálogo de lanzamientos, la inspección de artefactos y
la poda utilizan el mismo `OMNITRON_RELEASES_DIR`. Sin él, los lanzamientos
residen en `$OMNITRON_HOME/releases` (por defecto: `~/.omnitron/releases`).
Establece esta variable en el entorno tanto del controlador como de la CLI para
colocar las copias de código fuente, las dependencias de compilación instaladas,
los registros y los artefactos en un disco dedicado.

Crea primero los directorios en un disco de compilación montado. Por ejemplo:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

El directorio de lanzamientos debe ser absoluto y existir previamente. Un disco
no disponible hace fallar la operación; Omnitron no crea una ruta de montaje de
reemplazo ni recurre al disco del sistema. Las salidas temporales de compilación
utilizan un directorio privado único bajo la raíz temporal del sistema
operativo (`TMPDIR` en macOS/Linux, `TEMP`/`TMP` en Windows). Cada proceso hijo
recibe ese directorio privado; la finalización normal, el fallo y la cancelación
lo eliminan. Una terminación abrupta del proceso de compilación puede dejar
datos temporales atrás. Mantén corta la ruta raíz temporal cuando las pruebas
creen sockets Unix. `--keep-source` conserva las copias de código fuente, pero
no los archivos temporales.

La selección de almacenamiento pertenece al host. Las anulaciones de entorno
por compilación no pueden cambiar estas rutas. Cambiar el directorio no migra un
catálogo existente: conserva sus artefactos y registros, y coordina cualquier
reubicación con las compilaciones y despliegues activos. Un controlador en
ejecución debe recibir la misma configuración mediante su activación normal y
revisada.

### Calificar una copia de trabajo independiente {#qualify-a-separate-working-copy}

Instala las dependencias en cada copia de trabajo usando la versión objetivo de
Node y la versión de pnpm fijadas por el proyecto. Mantén
`verifyDepsBeforeRun: error`. Un enlace simbólico al directorio `node_modules`
completo de otra copia de trabajo también reutiliza el estado y los enlaces del
espacio de trabajo de esa copia; los archivos de bloqueo coincidentes por sí
solos no la convierten en la instalación de esta copia de trabajo. Comparte en
su lugar el [almacén direccionable por contenido](https://pnpm.io/symlinked-node-modules-structure)
del gestor de paquetes. En una copia de trabajo nueva, ejecuta normalmente las
comprobaciones declaradas del proyecto:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Usa `--offline` para la instalación cuando el almacén ya contenga cada paquete
requerido. Un paquete faltante es un requisito previo fallido. Mantén intactos
el archivo de bloqueo, las comprobaciones de integridad de archivos y los scripts
de compilación permitidos. Ejecutar directamente un binario de prueba subyacente
puede ayudar a diagnosticar un fallo, pero no demuestra que el punto de entrada
normal del gestor de paquetes haya pasado. Las dependencias nativas deben
coincidir con el Node, el sistema operativo y la arquitectura seleccionados.

Las comprobaciones de la copia de trabajo cubren los archivos presentes durante
esa ejecución. Para un lanzamiento, confirma el código fuente previsto y utiliza
el compilador existente. Crea clones limpios, instala desde el archivo de
bloqueo congelado y registra las compuertas y los artefactos declarados. Para
archivos del framework vendored, proporciona su revisión de origen completa y un
repositorio local que la contenga; el compilador reproduce y verifica sus bytes.
La reproducción ejecuta el `pnpm run build` declarado del framework, incluidos
los pasos auxiliares de generación/declaración, con las lecturas de caché de
Turbo deshabilitadas. No lo sustituye por una lista parcial de tareas. El
resultado debe coincidir con el SHA-512 de cada archivo confirmado antes de que
se ejecute la instalación de la aplicación o las compuertas. Un repositorio Git
local es una fuente compatible y no requiere un push.

Las compilaciones actuales de paquetes del SDK resuelven el compilador desde el
archivo de bloqueo del espacio de trabajo. Para un SDK histórico, mantén las
herramientas de compilación requeridas por esa revisión en el `PATH` del
compilador aislado. Si sus scripts de compilación llaman a `npx`, incluye la
CLI de npm incluida con la distribución de Node.js fijada. Ejecuta la
compilación declarada del paquete en la misma imagen, con el mismo `PATH` y la
misma política de red, antes de calificar el lanzamiento completo. El recibo de
la compilación completa identifica los artefactos resultantes.

Un directorio de controlador aislado mantiene los registros y la salida de
calificación fuera del registro de un controlador en ejecución. Crea un
directorio nuevo para el intento, deja su demonio detenido y usa el mismo
directorio para ambos comandos:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Registra el directorio que contiene `omnitron.config.ts`, que puede estar
anidado en un monorepo. Declara las compuertas mediante `omnitron.release.gates`
en el `package.json` del espacio de trabajo o en su `scripts/gates.mjs`
existente, nunca en ambos. Sin ninguno de los dos, el manifiesto registra
`not-run`; un artefacto no es evidencia de que las pruebas hayan pasado.
`OMNITRON_HOME` aísla el estado del controlador, no las bases de datos de prueba,
los puertos de aplicación ni los servicios externos. Configúralos por separado
para las comprobaciones del proyecto.

### Mantener la semántica de resolución del gestor de paquetes {#keep-package-manager-resolution-semantics}

Una release verificada conserva el grafo de dependencias de producción instalado desde su
lockfile congelado. La reutilización de compilaciones calcula el hash de las reglas de override efectivas de pnpm, su
orden y el contenido de los archivos de override locales. Los archivos calificados por versión, los alias,
los selectores específicos de padre y las eliminaciones de dependencias participan por lo tanto en la
misma identidad de compilación sin convertirse a las reglas de otro gestor de paquetes.
Cambiar los bytes del archivo en la misma ruta invalida la reutilización; un checkout idéntico
en otra ruta temporal no lo hace. Los archivos de override locales deben permanecer dentro del
espacio de trabajo seleccionado y conservar sus bytes verificados.

Un paquete fuente instalable con npm es una salida diferente. Sus formas de override
compatibles son más restringidas. En particular, `parent>child` de pnpm apunta a un hijo
inmediato, mientras que un override anidado de npm también afecta a descendientes más profundos. Omnitron
rechaza una conversión no compatible en lugar de ampliar su efecto.
Los archivos locales calificados por versión también requieren la ruta de release verificada:

```bash
omnitron release build <project>
```

Esto empaqueta el grafo instalado verificado para el destino seleccionado. No
relaja las comprobaciones de origen, lockfile, archivo ni admisión en tiempo de ejecución. Consulta las
[semánticas nativas de override de pnpm](https://pnpm.io/settings/dependency-resolution#overrides)
y las [semánticas de override de paquetes npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Mantener la identidad del repositorio separada de las credenciales {#keep-repository-identity-separate-from-credentials}

Las direcciones de repositorio se convierten en procedencia pública de la compilación en la CLI, Console y los manifiestos
exportados. Usa un asistente de credenciales de Git o un agente SSH para la autenticación. Las compilaciones
de release rechazan las URL remotas que contienen información de usuario HTTP, contraseñas, parámetros
de consulta o fragmentos antes de clonar o registrar esas direcciones. Los nombres de usuario
SSH habituales y las rutas de repositorio locales siguen siendo compatibles.

Un manifiesto existente inseguro o mal formado se reporta como **manifiesto no válido**,
con un motivo de rechazo seguro; no se presenta como una compilación sin terminar. El
catálogo retiene sus metadatos sin procesar, incluidos los manifiestos de productor incrustados.
La admisión comprueba las mismas identidades sin modificar sus bytes fijados. Restaura
un manifiesto original verificado o crea una nueva release con un remoto sin
credenciales; editar un manifiesto seleccionado invalida su resumen.

### Operaciones independientes por proyecto {#independent-project-operations}

Un equipo de proyecto puede enviar una compilación de controlador desde la CLI o desde **Releases → Compilar** en Console. Ambos envían la solicitud al mismo servicio de Netron. El ID de trabajo devuelto identifica la tarea en todos los clientes. Cerrar el cliente deja el trabajo bajo la supervisión del controlador.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Ejecuta `omnitron --json release preflight` para inspeccionar las herramientas instaladas, las ranuras de compilación y el soporte de publicación. El diálogo de compilación de Console lee las mismas capacidades y respeta los controladores más antiguos con un único compilador exclusivo. Distintos proyectos pueden compilar simultáneamente. Un envío duplicado se rechaza indicando el ID del trabajo existente. Usa ese ID para seguir o cancelar el trabajo. El controlador inicia hasta dos compilaciones de forma predeterminada, o una en un compilador con una sola CPU. Configura `releaseBuildConcurrency` en la configuración de la instancia para ajustarse a la capacidad de CPU, memoria, disco y servicios de prueba. Los proyectos adicionales esperan por orden de envío. Cancelar un trabajo en cola lo elimina antes de la instalación o ejecución. Cada trabajo en ejecución tiene su propio directorio de origen, registros, grupos de procesos y señal de cancelación.

Los trabajos en cola y en ejecución aparecen en la vista **Releases** del proyecto. El espacio de trabajo global muestra los trabajos activos en todos los proyectos. Los operadores pueden cancelar un trabajo. Los lectores pueden inspeccionar su progreso. Los overrides de entorno requieren acceso de administrador. El historial de trabajos conserva los nombres de las variables de entorno y omite sus valores. Tras un reinicio del controlador, un manifiesto final recupera el resultado. Un trabajo incompleto se identifica como interrumpido y queda disponible para su inspección. Usa un nuevo envío para reintentarlo.

#### Desplegar una release calificada {#deploy-a-qualified-release}

Compila en una máquina que coincida con el destino de ejecución, incluidos el ejecutable de Node, la ABI y libc. El punto de entrada en primer plano `release build` admite compiladores de CI aislados sin un controlador en funcionamiento. Un almacén de releases compartido compatible con S3 y debidamente configurado transporta las releases calificadas entre un compilador y un controlador. El índice se publica después de que hayan llegado todos los bytes. Los escritores actuales direccionan cada carga útil por SHA-256 y confirman un índice de formato 2 mediante un PUT condicional de S3. Los publicadores concurrentes con compilaciones diferentes bajo el mismo ID no pueden sobrescribir la carga útil ganadora. Las mediciones concurrentes de la misma compilación se fusionan con el índice actual. Los lectores verifican cada carga útil y el manifiesto antes de instalar la release.

Actualiza los controladores que publican o descargan desde un almacén compartido antes de habilitar las escrituras en formato 2. Los lectores actuales también aceptan el formato 1. Un índice heredado sin cambios permanece en formato 1. Actualizar su contenido o emitir una reparación publica una instantánea verificada en formato 2. Las aplicaciones ya instaladas usan su selección local. El punto de conexión S3 debe admitir PUT condicionales y ETags fuertes.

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

**Releases → Compilar una release** ofrece **Publicar compilación verificada en el almacén compartido** cuando el controlador anuncia un destino configurado. Ambos clientes envían el mismo trabajo. La publicación comienza después de superar todas las puertas de verificación y compilar los artefactos solicitados. El recibo final incluye el SHA-256 del índice. Si un controlador pierde la respuesta, inspecciona el trabajo y usa `release push <id>` para conciliar la compilación completada. Un compilador aislado aún puede ejecutar una compilación en primer plano y publicar su directorio verificado con `release push` desde una máquina configurada.

**Releases → Desplegar** y el diálogo de releases del stack aceptan una selección del catálogo o un ID de release exacto. La comprobación inicial es de solo lectura. **Obtener y verificar** transfiere una release faltante al catálogo del controlador y repite la admisión del destino. La preparación también organiza en etapa previa los archivos instalados para un stack local. Los operadores en diferentes stacks que soliciten la misma release faltante comparten la descarga. Un directorio local incompleto permanece intacto para su investigación. Un `stack start --release` explícito puede descargar directamente desde el almacén configurado. La reanudación automática utiliza la selección instalada.

Durante un inicio, la CLI interactiva y Console muestran observaciones cambiantes de nodos y aplicaciones para el proyecto, el stack y la release seleccionados. El diálogo puede abrir el stack mientras la ejecución continúa. Una transferencia completada o un flujo de progreso no disponible no dan por concluido el inicio. Después del despliegue, inspecciona los recibos de lanzamiento y la disponibilidad de la aplicación. La reversión utiliza la release verificada anterior mediante las mismas operaciones de admisión e inicio. Comprueba la compatibilidad de la base de datos y conserva un punto de recuperación específico del stack cuando una migración modifique datos persistidos.

Las ranuras de compilación y las concesiones de despliegue protegen recursos distintos. En nodos disjuntos, los proyectos se despliegan de forma independiente. Los despliegues inmutables esperan hasta cinco minutos a un escritor identificado en un nodo compartido. Configura `settings.deploymentLeaseWaitSeconds` entre 0 y 1800 en la declaración del stack. Cero informa de la contención de inmediato. `stack progress` y la vista de despliegue de Console muestran el nodo ocupado y el stack que lo retiene. Los demás nodos adquiridos se liberan mientras se espera. Una nueva comprobación de admisión precede a la primera mutación tras la contención. Un comando remoto sin resolver requiere inspección. Todos los nodos de destino deben estar accesibles para adquirir sus concesiones en un despliegue inmutable.

El diseño del plano de control describe los límites de propiedad y los escenarios de fallo para hosts compartidos. [Auditoría y diseño de despliegue multiproyecto](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Inspeccionar la procedencia de las migraciones {#inspect-migration-provenance}

Un artefacto de aplicación registra su paquete Git propietario en
`artifacts[].packageSource`. El mapa `migrations` identifica los archivos de migración
rastreados; `migrationPrograms` identifica los módulos de entrada declarados explícitamente,
incluidos los registros cuyos nombres de archivo no contienen `migrations`.

Cada entrada declarada registra la ruta de origen, el blob de Git y el SHA-256, además de la
ruta compilada y el SHA-256 de la clausura empaquetada real. El compilador utiliza la
misma propiedad de base de datos y los mismos overrides de stack que el despliegue. Con `--for <stack>`,
registra las declaraciones de ese stack. Sin un stack seleccionado, combina los
stacks configurados y rechaza los enlaces en conflicto. Verifica los archivos físicos
y los bytes de origen confirmados sin evaluar el código de la aplicación ni de las migraciones.

La procedencia del programa no demuestra qué migraciones se ejecutaron en una base de datos, ni
inventaría cada archivo fuente importado. Un registro puede cambiar al añadir una
migración; su huella digital es independiente del mapa inmutable de archivos de migración.
El ejecutor compartido de Kysera sigue siendo responsable de comparar los cuerpos de las migraciones
aplicadas con el historial de la base de datos. Las aplicaciones importadas conservan los registros del
productor. Los registros faltantes en un artefacto anterior significan **desconocido**, y un
mapa de archivos de migración vacío no demuestra la ausencia de programas de migración.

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

Obtén `trustedManifestSha256` a partir de la selección de release revisada, de forma independiente
al almacén inspeccionado. El resultado incluye el artefacto consumidor, su
productor y destino originales, la clausura verificada y el tamaño y SHA-256 de cada archivo solicitado.
El almacén predeterminado se puede sobrescribir con `releasesRoot`.

La inspección reutiliza la carga de releases, la extracción acotada y la verificación completa de
clausura. Acepta un destino distinto al de la máquina de inspección y
nunca importa código de la aplicación, inicia un propietario ni registra una instalación.
Los archivos solicitados deben ser miembros regulares físicos. El cálculo del hash se realiza en flujo continuo;
`includeContents` habilita opcionalmente un máximo de 4 MiB por archivo y 16 MiB por solicitud.
Puede haber hasta 64 archivos solicitados, además de la entrada de lanzamiento. Las copias
temporales privadas se eliminan tanto en caso de éxito como de fallo. Los límites de recursos existentes del
verificador de árbol completo siguen aplicándose.

Esto demuestra la integridad frente al manifiesto de confianza, no el permiso de despliegue,
las puertas de release superadas, el comportamiento de la aplicación ni la seguridad de las migraciones. Un archivo heredado
sin un lanzamiento compilado, clausura o destino registrados es rechazado. El cargador
compartido verifica todos los archivos de la release seleccionada, por lo que un artefacto hermano ausente o corrupto
también rechaza la inspección.

### Coincidir con el destino de ejecución {#match-the-execution-target}

Un archivo de aplicación verificado contiene su código compilado, dependencias de producción,
paquetes opcionales instalados y dependencias peer resueltas. Compílalo con el sistema operativo,
la arquitectura, el binario de Node y la biblioteca libc de destino. `omnitron release show <release>` y
**Releases → Built with** muestran el destino. Los manifiestos más antiguos muestran *Target not
recorded*. La salida JSON también incluye el digest del ejecutable de Node.

La aplicación es propietaria de su SDK completo y de su adaptador de arranque. Tanto la instalación
local como la remota preservan el mismo grafo de dependencias archivado: los bytes de los paquetes,
las dependencias peer, las dependencias opcionales y las identidades de los módulos siguen siendo
los admitidos por la compilación. Un propietario actualizado de forma independiente proporciona la
supervisión de procesos y el ejecutable exacto de Node; no reemplaza los paquetes de Titan ni de
Omnitron de la aplicación. El commit del SDK de la aplicación y el commit del propietario son
identidades separadas y pueden diferir.

Ambas rutas utilizan la misma extracción acotada de archivos y verificación de clausura.
Antes de la ejecución, verifican el digest y el tamaño del archivo, el punto de entrada de
lanzamiento compilado, el grafo de paquetes privados, la carga útil completa, el destino y las
opciones de Node permitidas. La entrega verificada se ejecuta sin conexión, sin instalar dependencias
ni volver a enlazar el grafo. Una discrepancia rechaza la operación indicando su causa; vuelve a
compilar para el destino requerido o repara la entrada declarada en lugar de modificar un archivo
instalado.

La admisión remota y la entrega verificada utilizan la misma sonda nativa autenticada del
propietario. Esta verifica el supervisor registrado, el proceso activo, el entorno de ejecución
sellado y el protocolo privado de ejecución residente de Netron 1. La sonda mide el destino con el
ejecutable de Node real del propietario, de forma independiente del controlador y del shell de inicio
de sesión SSH. La admisión compara la plataforma, la arquitectura, la versión de Node, la ABI nativa,
el SHA-256 del ejecutable y la biblioteca libc con el productor de cada artefacto. Un commit de
framework coincidente no puede sustituir esta evidencia; los commits de framework distintos son válidos.

El backend receptor proporciona el extractor desde su entorno de ejecución atestiguado; el
propietario proporciona el enlace de ejecución. El ID del propietario, el PID y la época del
controlador se verifican antes de la entrega, el registro y el inicio.
Un protocolo desconocido, un demonio acoplado o una concesión modificada rechazan la operación.
Estas comprobaciones preservan los requisitos existentes de rol y aislamiento (fencing) de
destinatarios; no constituyen una transacción entre nodos. Un propietario más antiguo puede ejecutar
el SDK compatible propio de su aplicación sin reclamar capacidades más recientes de recibos de lanzamiento.

La configuración opcional `NODE_OPTIONS=--max-old-space-size=<MiB>` debe coincidir con el
valor registrado en el archivo. No se pueden atestiguar rutas de módulos adicionales, cargadores ni
precargas. Después del inicio, el propietario verifica el punto de entrada de la aplicación, el entorno
de ejecución y el árbol de archivos instalado. El recibo de lanzamiento permite que la CLI y Console
distingan el historial de entregas de la release que un proceso está ejecutando realmente.

### Interpretar un inicio remoto tras una respuesta perdida {#remote-start-evidence}

Una conexión interrumpida deja dos preguntas separadas. ¿Inició la aplicación el nodo receptor? ¿Puede confirmar el controlador qué release se está ejecutando? Verifica el recibo de lanzamiento del receptor, el recuento de aplicaciones en línea y el estado de salud de la aplicación antes de repetir un inicio.

El controlador puede leer el diagnóstico acotado del receptor después de que se pierda una respuesta SSH. Distingue entre un resultado pendiente, un tiempo de espera agotado, una conexión perdida con el demonio y una configuración modificada. Un inicio parcial puede incluir el número de aplicaciones en línea. La salida sin procesar de la CLI permanece en el nodo receptor.

El aprovisionamiento puede esperar hasta dos minutos cuando las únicas comprobaciones sin terminar son las primeras sondas de salud de Docker. Comprueba las mismas identidades de contenedor y el resultado completo del aprovisionamiento antes de la instalación de la aplicación.

### Fijar un stack local {#pin-a-local-stack}

Un stack local puede mantener el código de su aplicación separado de la copia de trabajo del desarrollador.
Su release seleccionada identifica el archivo y el manifiesto que se usarán en futuros inicios.
La configuración del proyecto registrado sigue proporcionando sus directorios de trabajo,
entorno, ubicaciones de datos e infraestructura. Un stack que nunca ha seleccionado una release
continúa iniciándose desde su árbol de trabajo.

La admisión compara las entradas de origen de la configuración con el commit de la release.
Las importaciones relativas pueden alcanzar configuraciones hermanas o archivos compartidos en
cualquier lugar del mismo repositorio; esos archivos y los directorios de configuración incluidos
participan en la comprobación. Un enlace simbólico utilizado y su destino resuelto participan ambos:
cambiar solo el enlace no puede seleccionar silenciosamente otra configuración con bytes actuales
idénticos. Cada enlace utilizado debe estar rastreado, incluidos los enlaces en rutas de directorios;
su destino resuelto debe permanecer dentro del mismo repositorio y no puede ser una entrada de origen
ignorada. Las mismas reglas cubren los enlaces utilizados por archivos de configuración incluidos.
Los enlaces no rastreados o que escapan del repositorio, los destinos ignorados, el código importado
fuera del repositorio y el código fuente dentro de un submódulo de Git sin su propio enlace verificado
rechazan la admisión.

Un error en el inventario de entradas detiene la preparación; no reduce silenciosamente el conjunto
de archivos comprobados. Los archivos de tiempo de ejecución ignorados ordinarios, como los secretos
locales de la máquina leídos explícitamente por la configuración, siguen siendo entradas de tiempo de
ejecución cuyos bytes no se verifican frente al commit de la release. Esta excepción no hace admisible
el código importado ignorado ni el destino ignorado de un enlace simbólico utilizado. Un recibo de
origen no atestigua todos los archivos o servicios externos que el código de configuración de confianza
pueda leer.

1. Compila la release del proyecto para el destino de ejecución local. Cada aplicación
   necesita un punto de entrada empaquetado y un grafo completo de dependencias de producción. Las
   aplicaciones de arranque (bootstrap) deben resolver su propio adaptador compatible de Titan y Omnitron.
   Por defecto, el arranque empaquetado es `dist/bootstrap.js`. Configura `releaseEntry` de la aplicación
   para seleccionar un archivo JavaScript compilado diferente dentro de su paquete.
2. Ejecuta `omnitron --json stack prepare-release <project> <stack> <release>`.
   La preparación verifica los archivos y los deja preparados en un directorio privado.
   Puede ejecutarse mientras el stack sirve tráfico. Una preparación exitosa puede
   informar `prepared: true`, `ok: false`, `state: "requires-stop"`. Los archivos
   están listos, pero las aplicaciones activas aún utilizan el código anterior.
   Para un stack local con propietario independiente, `declarations: "refresh-required"`
   significa que el controlador necesita declaraciones de este candidato específico antes
   de poder revisar la preservación. Un administrador ejecuta
   `omnitron topology refresh <project> <stack> --release <release>` mientras el
   despliegue actual sigue sirviendo tráfico. Inspecciona cualquier fallo de captura por aplicación.
   Vuelve a comprobar la admisión y ejecuta `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run` para revisar los recursos reales antes de
   programar la detención. Una ubicación que requiera una detención seguirá informando ese estado.
3. Registra la selección actual desde `omnitron --json stack status <project> <stack>`
   y acuerda una ventana de mantenimiento de la aplicación. Para mantener en ejecución las bases de datos y otros
   contenedores del stack, revisa
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` y luego
   ejecuta el mismo modo con `--review <digest>`. Esto detiene las aplicaciones,
   desactiva la reanudación automática y preserva la propiedad de la infraestructura y la
   release seleccionada. Confirma cada recibo de detención antes de continuar. Omite
   `--keep-infrastructure` únicamente cuando el plan revisado incluya la eliminación de contenedores.
   Mantén disponible la release anterior o el árbol de trabajo para recuperación.
4. Ejecuta `omnitron stack start <project> <stack> --release <release>`. Verifica
   la disponibilidad de la aplicación y las comprobaciones de salud específicas del origen. Un inicio
   posterior simple, incluida la recuperación del controlador, selecciona el mismo manifiesto. Las
   recargas del proyecto preservan la entrada física de la release.

El controlador almacena el ID seleccionado y el SHA-256 del manifiesto en SQLite. El propietario
mantiene las aplicaciones aisladas (fenced) mientras cambian sus definiciones. Si el propietario pierde
una confirmación durante el cambio, inspecciona el stack antes de emitir un inicio explícito para
finalizar la operación. Un contenido de release modificado o faltante bloquea el lanzamiento.

Antes de probar la recuperación ante fallos del controlador, comprueba que
`execution.recovery.status` sea `ready` para la nueva generación. Detener o
iniciar una aplicación invalida el certificado anterior. Un fallo antes del
siguiente certificado deja al propietario residente sirviendo sus aplicaciones y
al supervisor esperando la reconciliación. Consulta [Recuperación tras un fallo del
backend](./backend-handoff.md#recovery-after-a-backend-crash).

Para revertir, confirma que las aplicaciones afectadas se hayan detenido y ejecuta el mismo
comando de inicio con el ID de la release anterior. Si el origen original era el
árbol de trabajo, usa `omnitron stack start <project> <stack> --working-tree`.
La elección afecta a los reinicios posteriores. Las migraciones de bases de datos, las escrituras
externas y los eventos que llegaron durante el tiempo de inactividad necesitan su propio plan de
compatibilidad y recuperación. Una reversión de código no restaura esos datos.

Una fijación local requiere un propietario de ejecución independiente conectado en macOS o Linux
y el digest del ejecutable de Node registrado en el momento de la compilación. Una asignación propiedad de otro controlador
toma su release de ese controlador. Una puerta de enlace local que sirve un directorio estático
mutable del árbol de trabajo no puede usar esta selección de release. Una aplicación que
dependa de un script o enlace simbólico fuera del archivo debe empaquetar esa dependencia
antes de poder fijarse.

### Cambio de las aplicaciones de un stack local {#changing-a-local-stacks-applications}

Utilice la misma preparación de release, detención revisada e inicio explícito cuando un stack local agregue o elimine aplicaciones. Un stack de desarrollo no fijado utiliza el mismo contrato de propietario con su configuración registrada. El propietario debe anunciar `stoppedStackReconciliation@1`. La CLI `stack prepare-release` y la admisión de releases de Console muestran qué registros retenidos se retirarán. Un propietario anterior informa la actualización de propietario requerida antes de que cambie la release seleccionada.

1. Conserve la configuración, la release y el plan de recuperación de datos anteriores. Prepare la nueva configuración y release, incluidos los archivos completos del productor para cualquier aplicación importada. El hash del script de un worker compartido por sí solo no fija el SDK que importa.
2. Revise y complete la detención de **todo el stack anterior**. Su inventario retenido incluye aplicaciones ya eliminadas de la configuración objetivo. Utilice `--keep-infrastructure` cuando sus bases de datos y otros contenedores deban permanecer activos.
3. Inicie la nueva release de forma explícita. El propietario verifica las generaciones detenidas exactas, descarta los observadores de origen obsoletos, actualiza las definiciones retenidas y retira los registros fuera del grafo objetivo. Luego admite el inicio normal ordenado por dependencias. Los logs, artefactos e infraestructura se conservan.
4. Verifique la release observada y el estado de salud de cada aplicación. Después de una interrupción del controlador, inspeccione el estado real del propietario y reintente explícitamente el inicio seleccionado. La recuperación en frío lee la misma selección de SQLite. El arranque y la reanudación automática nunca eliminan aplicaciones retenidas por sí solos.

Para revertir (rollback), detenga el stack actual, restaure la configuración anterior y seleccione explícitamente su release anterior. Los registros previamente retirados se crean a partir de esos artefactos sellados originales. Un plan obsoleto, una salida de proceso no confirmada, una operación inacabada o una escritura durable fallida bloquean la transición; no se tratan como una eliminación exitosa.

Un stack de desarrollo separado puede entonces proporcionar HMR mientras un stack de servicios compartidos mantiene su grafo de productor sellado. Dividir un stack mixto existente sigue requiriendo una detención revisada de todas las aplicaciones que pertenecen a ese stack anterior. Esto no proporciona una detención persistente y pública por aplicación ni selección de origen, y no hace que un cambio de stack completo sea seguro sin revisar los servicios compartidos a los que afecta.

### Modo de desarrollo y una release seleccionada {#development-mode-and-a-selected-release}

Un stack local puede ejecutar su árbol de trabajo registrado o una release seleccionada. Un host local, una copia de trabajo (checkout) del proyecto usada como `cwd` y `watch: true` no implican que el código en ejecución provenga de esa copia de trabajo. Inspeccione la identidad de release observada y el punto de entrada de cada aplicación. Un servidor web estático empaquetado no ejecuta Vite ni proporciona HMR; editar la copia de trabajo no puede actualizar ese servidor.

La selección persistente actual se aplica a **todo el stack**.
`stack start --working-tree` cambia los lanzamientos posteriores para todas sus aplicaciones y requiere una detención revisada de ese stack. `project reread` conserva una release seleccionada. Actualmente no existe un cambio durable por aplicación entre el código del árbol de trabajo y el de una release. No reemplace una carga útil (payload) instalada ni redefina una entrada de propietario de forma privada para simularlo: eso omite la selección y puede perderse durante la recuperación.

Una transición confiable por aplicación requiere la misma selección de origen persistida en el inicio, la relectura y los diagnósticos, junto con una transición del propietario limitada a las aplicaciones seleccionadas. Debe preservar otras identidades de procesos, sobrevivir a una interrupción del controlador y conservar el origen anterior para la reversión. Hasta que ese contrato esté implementado y calificado, un stack que contenga servicios científicos o de producción compartidos no debe cambiarse al modo de desarrollo como una corrección de frontend.

### Usar una aplicación de otro proyecto {#use-an-application-from-another-project}

Un consumidor puede fijar una aplicación de una release de productor compilada de forma independiente. La release del productor ya debe existir en el almacén de releases del controlador. Obtenga su ID y su `manifestSha256` exacto con `omnitron --json release show <release-id>`; Console muestra el mismo resumen en **Releases → Built with → Manifest SHA-256**. Registre ambos valores en la configuración del consumidor:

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

Compile el consumidor mediante el comando habitual `omnitron release build`. Este verifica los controles (gates) del productor, el tamaño y el resumen del archivo, la entrada congelada, el origen del paquete y el objetivo de ejecución. Un archivo antiguo sin esos registros no puede importarse. Un alias de consumidor cambia el nombre de la aplicación en su stack; no recompila el archivo ni reemplaza el SDK del productor. El consumidor transporta los bytes exactos del manifiesto del productor y su archivo, por lo que sigue siendo autónomo si la release independiente del productor se elimina posteriormente del almacén. Las importaciones anidadas preservan cada referencia de productor y sus resultados independientes de control.

En **Releases → Artifacts**, expanda el origen de una aplicación para ver su repositorio y commit de productor, commit del SDK, objetivo y cadena de manifiestos. La salida en texto y JSON de la CLI muestran el mismo origen por aplicación. Los campos de origen de nivel superior del consumidor siguen describiendo su propia compilación. Estos son datos de entrada de compilación registrados; las observaciones de lanzamiento actuales permanecen en **Deployment state**.

Las aplicaciones importadas utilizan actualmente una instalación de release **local** verificada. Prepare y seleccione la release del consumidor como se describió anteriormente. El ejecutable de Node, la ABI y la plataforma del productor deben coincidir con el propietario de ejecución local, y su propio adaptador y dependencias deben permanecer dentro del archivo. Su directorio de trabajo predeterminado es el paquete instalado. Un `cwd` explícito puede nombrar datos mutables externos, pero no debe reintroducir código en tiempo de ejecución ni dependencias de una copia de trabajo de desarrollo. Una entrada `releaseFrom` tampoco puede sobrescribir `bootstrap`, `script`, `releaseEntry`, `releaseRoot` ni habilitar un observador.

La preparación verifica el código sin ejecutar el bootstrap del productor. Los detalles de requisitos previos y topología siguen siendo desconocidos hasta que su declaración esté disponible mediante el ciclo de vida normal de la aplicación; una importación sin resolver se informa explícitamente. Al reemplazar una release seleccionada, las comprobaciones de migración comparan el paquete real del productor y sus archivos de migración existentes. Una procedencia anterior faltante o migraciones aplicadas modificadas bloquean la actualización.

El despliegue remoto de una aplicación importada se rechaza antes de los cambios de aprovisionamiento o registro. Necesita declaraciones de despliegue capturadas por el productor y un propietario remoto compatible; una importación local no otorga esas capacidades. Los propietarios locales más antiguos pueden ejecutar el paquete verificado mientras informan que no hay recibo de lanzamiento. La release seleccionada y los archivos inspeccionados siguen siendo evidencia útil, pero ninguno se presenta como una identidad de proceso actual confirmada.

### Montar un artefacto de release en un servicio Docker local {#mount-a-release-artifact-in-a-local-docker-service}

Utilice `infrastructure.artifactVolumes` cuando un servicio, como un gateway, necesite archivos distribuidos en un artefacto de aplicación. Por ejemplo, un gateway puede servir el directorio `dist/public` de una aplicación fijada llamada `web`:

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

Declare `web` en `apps`. Establezca `enabled: false` cuando el gateway sirva sus archivos y el stack no deba iniciar ningún proceso web. El compilador de releases incluye el artefacto referenciado, comprueba la declaración de montaje y registra cualquier programa de migración declarado. Compilar la primera release del consumidor no requiere ningún stack en ejecución ni una instalación de consumidor existente.

Antes de iniciar el stack, prepare y seleccione la release del consumidor. Omnitron verifica la carga útil instalada y monta su directorio en modo de solo lectura en `target`. El diagnóstico del stack en la CLI y Console indica la aplicación, el servicio y el destino que aún esperan selección. La topología puede mostrar el servicio declarado antes de que su artefacto esté instalado.

### Leer el origen de la aplicación en ejecución {#read-the-executing-applications-origin}

Una aplicación empaquetada puede usar el punto de entrada público `@omnitron-dev/omnitron/runtime` para asociar su salida durable con los bytes admitidos para su lanzamiento. El bootstrap normal de Omnitron proporciona `RUNTIME_CONTEXT` mediante inyección de dependencias de Titan antes de que se inicialicen los proveedores eager. Esto no agrega una dependencia de Omnitron al propio Titan.

`InstalledRuntimeContext` tiene dos estados explícitos:

| Estado | Significado | Comportamiento de la aplicación |
| --- | --- | --- |
| `verified` | La entrada compilada, la carga útil instalada, el enlace del SDK, el ejecutable de Node y las opciones permitidas coinciden con el recibo de instalación privado. | Registrar la identidad del productor y del consumidor con la nueva salida. |
| `unavailable` | El desarrollo o una instalación heredada no tiene un contrato de origen compatible. | Informar procedencia desconocida o rechazar una operación que la requiera. |

Los metadatos malformados, una carga útil modificada o un tiempo de ejecución no coincidente lanzan `RuntimeOriginVerificationError`. Estos fallos nunca se convierten en un contexto no disponible. Los procesos hijos de bootstrap verificados deben cargar módulos compilados desde la misma instalación comprobada. El desarrollo en el árbol de trabajo conserva su ruta de carga habitual.

El contexto verificado contiene `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` y `observedAt`. Los artefactos importados conservan la release, el manifiesto, el archivo, el commit del proyecto y el commit del SDK del productor original. El consumidor registra por separado la release seleccionada y el alias de la aplicación. La preparación local y la generación remota de recibos utilizan el mismo mapeo de origen. Cuando un propietario compatible verifica un enlace de consumidor, la CLI y Console agrupan sus aplicaciones bajo esa release seleccionada y conservan cada productor original en la evidencia expandida. Por lo tanto, los distintos productores dentro de una misma release de consumidor no se confunden con despliegues en conflicto. La evidencia de consumidor faltante o malformada nunca se convierte en una selección confirmada; los recibos de lanzamiento heredados conservan su significado original.
Las importaciones remotas siguen sujetas a las restricciones de despliegue descritas anteriormente.

`ownerAttestation` es explícitamente `null`: la verificación de la carga útil en el inicio no es un recibo de lanzamiento del propietario del proceso ni una verificación continua de la memoria en ejecución. Un propietario anterior puede ejecutar la aplicación mientras su identidad de lanzamiento permanece sin informar. El SDK de la aplicación no puede agregar capacidades de propietario no soportadas.

Para un script compilado independiente, llame a `verifyInstalledRuntime(new URL(import.meta.url))` antes de comenzar el trabajo. Esto verifica la entrada real del script; las variables de entorno, el HEAD de Git de una copia de trabajo de origen y una versión de paquete no son sustitutos. Los DTO de navegador pueden usar `ArtifactIdentity`, `assertArtifactIdentity` y `parseArtifactIdentity` desde `@omnitron-dev/omnitron/runtime/identity` sin importar APIs del sistema de archivos o de procesos. El análisis sintáctico valida los seis campos de identidad; no admite un artefacto ni demuestra que un llamador haya proporcionado metadatos veraces.

Para un recopilador de datos, confirme una sesión de ingesta con este contexto antes de abrir un flujo externo y preserve esa identidad de sesión a lo largo del procesamiento posterior. No vuelva a etiquetar filas históricas ni mensajes de otro productor con el tiempo de ejecución actual del agregador. Mantenga explícita la evidencia histórica ausente.

### Empaquetar una release específica del proyecto {#package-a-project-specific-release}

Utilice el punto de entrada sin interfaz `@omnitron-dev/omnitron/release-archive` cuando un proyecto agregue su propio manifiesto firmado o artefactos nativos. Llene un directorio de preparación nuevo con los archivos aprobados y luego genere los hashes antes de agregar su manifiesto.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` rechaza los enlaces simbólicos. El escritor de archivos también admite enlaces relativos internos para grafos de dependencias, ordena las entradas, preserva los bits de ejecución y elimina las marcas de tiempo del sistema de archivos. La creación exclusiva protege una release existente cuando dos compiladores finalizan al mismo tiempo.

## Compilar e inspeccionar {#build-and-inspect}

Registra el proyecto y haz commit de su `pnpm-lock.yaml`. El commit del proyecto
seleccionado determina cómo obtiene el controlador el framework.

- **Registro de paquetes.** Declara `@omnitron-dev/omnitron` en un importador del workspace.
  El controlador resuelve la configuración del registro del proyecto, comprueba los archivos
  empaquetados originales frente a los resúmenes SHA-512 del archivo de bloqueo, verifica su commit
  de origen común y comprueba los archivos de paquete instalados. No es necesario contar con un checkout
  hermano de Omnitron. Los archivos empaquetados deben contener un `gitHead` completo; los paquetes más antiguos sin
  esa evidencia no pueden establecer su commit del framework. Las credenciales del registro
  pertenecen a la configuración del gestor de paquetes, no al manifiesto de la release.
- **Archivos empaquetados del framework confirmados.** Un workspace puede fijar tarballs locales del framework
  en Git. Proporciona el commit de origen exacto con `--omni-commit <sha>`.
  El compilador de releases compila de forma independiente ese commit desde el origen seleccionado,
  compara el contenido de los paquetes con los archivos empaquetados, comprueba sus resúmenes SHA-512
  del archivo de bloqueo y verifica los archivos de paquete instalados. No es obligatorio ningún proveedor de alojamiento ni nombre
  de rama. Un manifiesto escrito por el proyecto consumidor no puede establecer
  el origen del paquete por sí solo.
- **Checkout enlazado.** Para el desarrollo del framework, apunta los enlaces del workspace a un
  único checkout de Omnitron. El controlador compila los paquetes enlazados desde su
  clon limpio. Mezclar paquetes del framework enlazados y del registro hace que la compilación falle.

### Leer el resultado de la compilación {#read-the-build-result}

Un manifiesto retenido significa que el empaquetado terminó; no significa que la release haya superado
sus comprobaciones. La CLI y Console interpretan los mismos resultados registrados de gates y artefactos.
`release build` sale con **0** solo cuando cada comprobación registrada pasó y ningún artefacto
falló, con **1** por una comprobación o un artefacto fallido, y con **2** cuando faltan comprobaciones o
no han finalizado (incluidos `--skip-gates`, tiempos de espera agotados y comprobaciones terminadas a la fuerza). Un fallo tiene
precedencia sobre las comprobaciones sin finalizar. Las señales y las excepciones anteriores de la compilación conservan
sus códigos de salida habituales distintos de cero.

Console marca una compilación sin éxito como fallida, muestra el motivo específico de la gate o del
artefacto y conserva su ID de release, manifiesto, registros y resultados individuales
para el diagnóstico. Que las comprobaciones de compilación sean exitosas no autoriza el despliegue: la admisión de destino,
origen, tiempo de ejecución, rol y ciclo de vida sigue ejecutándose al seleccionar la release.

### Elegir un origen del SDK {#choose-an-sdk-source}

La ubicación del repositorio y la confianza son cuestiones independientes. Omnitron utiliza Git en lugar
de la API de un proveedor de alojamiento para inspeccionar el historial del origen. GitHub, GitLab, los servidores
privados, los espejos y los repositorios locales utilizan el mismo contrato. El repositorio del paquete
oficial es un valor predeterminado proporcionado por sus metadatos, no un requisito de la plataforma.

Mantén los valores predeterminados del proyecto junto a sus gates de release existentes en el `package.json`
del workspace:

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
orden: una sobrescritura de compilación, `omnitron.framework` confirmado y, por último, los metadatos del repositorio del paquete del framework
bloqueado. Los paquetes heredados sin metadatos de
repositorio utilizan el repositorio declarado del paquete compilador. El desarrollo enlazado utiliza
su checkout enlazado a menos que se seleccione un origen explícito. Una configuración explícita no válida
falla en lugar de seleccionar otro origen de forma silenciosa.

Una sobrescritura deliberada por compilación reemplaza esa selección:

A través de Console o RPC, seleccionar otro repositorio del SDK o proporcionar cualquier
sobrescritura de entorno no vacía requiere una sesión de administrador vigente y una
intención de auditoría duradera antes de que comience la compilación. Los scripts de origen y la configuración del entorno
para Git, los gestores de paquetes o los intérpretes pueden ejecutar código como el
usuario del sistema operativo del controlador. La auditoría registra los nombres de las variables de entorno, nunca sus
valores. Un objeto de entorno vacío no constituye una sobrescritura.
Los operadores aún pueden compilar proyectos registrados utilizando la configuración de origen confirmada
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
ambiguas y credenciales; no obtiene código ni otorga permiso para compilar.

El cuadro de diálogo de compilación de Console expone las mismas opciones bajo **Origen del SDK**. Las compilaciones
ordinarias no necesitan campos adicionales. La CLI y Console informan el repositorio seleccionado, la referencia
y el commit exacto en el progreso de la compilación. Las sobrescrituras se registran con la solicitud de compilación, y
el manifiesto resultante conserva el repositorio resuelto, el commit exacto y cualquier
referencia requerida. Console deshabilita las sobrescrituras sin acceso de administrador vigente o
cuando un controlador más antiguo no informa compatibilidad; esos controladores conservan su
comportamiento anterior de selección de origen.
Las credenciales deben permanecer en el agente SSH o en el asistente de credenciales de Git; las URL que contienen
contraseñas o tokens HTTP se rechazan antes de registrar la solicitud.

Las descargas del registro utilizan la configuración, la autenticación y el cliente HTTP propios de pnpm.
El workspace limpio seleccionado proporciona `pnpm-workspace.yaml` y `.npmrc`; la configuración
del usuario proporciona las credenciales, incluidos los comandos `tokenHelper` exclusivos del usuario.
Los registros de ámbito, TLS y las opciones de proxy siguen la misma precedencia que la instalación
congelada. La verificación de descargas nunca ejecuta hooks del ciclo de vida del paquete ni de `.pnpmfile`.
Los bytes comprimidos originales deben coincidir con el SHA-512 confirmado antes de que su
contenido pueda establecer la identidad del paquete.

Ejecuta el controlador en un entorno ordinario sin redirecciones de repositorio u objetos de Git
como `GIT_DIR` o `GIT_OBJECT_DIRECTORY`. La verificación de origen rechaza
estas sobrescrituras porque pueden cambiar qué repositorio se inspecciona. El
ejecutor de releases hereda las claves del entorno ambiente. Una solicitud de registro interno
que requiera eliminar una clave se rechaza antes de iniciar un worker; un entorno
parcial no se trata como un entorno de proceso aislado. Los asistentes de credenciales de Git
y la configuración SSH siguen estando disponibles.

### Compilar desde orígenes locales {#build-from-local-sources}

El checkout local de Git del proyecto registrado proporciona su commit seleccionado; no se requiere
un servicio de alojamiento de proyectos accesible para clonar esas entradas locales.
Usa un repositorio del SDK local explícitamente cuando su commit esté disponible solo en la
máquina de compilación:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

El compilador sigue creando clones limpios, realiza la instalación congelada y las
gates declaradas, y verifica el contenido de los archivos empaquetados. Se requieren dependencias preparadas o un registro
accesible; elegir Git local no hace que los paquetes faltantes estén disponibles.
Para una compilación completamente sin conexión, prepara primero esas dependencias y cualquier fixture de las gates.

La publicación del origen es una observación independiente en tiempo de compilación. Un repositorio local
puede ser una entrada de compilación válida sin estar publicado de forma remota. Un fallo de red
o una ascendencia no disponible queda como **no verificado**, no como evidencia de que un commit no esté
publicado. Las ramas de seguimiento remoto en caché por sí solas no establecen la publicación.
La política `release.requireOnRemote` del stack decide si se requiere una publicación remota confirmada
para el despliegue. Cuando se omite o es `false`, la publicación no es un
requisito previo; una release debe seguir cumpliendo todos los demás requisitos.
Un `true` explícito sigue aplicándose, incluso para productores importados. Las sobrescrituras de origen
no omiten las gates, las comprobaciones de suma de verificación ni esa política. Estos estados nunca indican dónde se
está ejecutando una aplicación. El uso sin conexión también requiere que los orígenes seleccionados, las dependencias
y las gates declaradas estén disponibles en ese entorno.

En Console, **Releases → Compilado con** y el comando de la CLI `omnitron release show`
identifican el origen del framework y el recuento de paquetes. Usa `--json` en la CLI para
inspeccionar las versiones de npm registradas y los resúmenes de integridad. En un stack remoto, una
release de registro requiere un propietario de ejecución verificado y un destino de Node compatible.
Su SDK de aplicación sigue siendo el grafo empaquetado exacto identificado por el productor;
no tiene que compartir el commit del SDK del propietario. Una actualización del backend por sí sola puede
dejar a un propietario más antiguo a cargo de las aplicaciones.

La admisión de la release obtiene evidencia nativa mediante las mismas credenciales SSH
registradas, la verificación de host y el endpoint privado de Netron que la instalación. No
infiere la compatibilidad a partir de la versión pública del daemon ni exige que una
aplicación utilice el SDK del controlador. La sonda remota actual del propietario gestionado
admite instalaciones de systemd en Linux; la instalación local verifica su propietario
residente y el ejecutable nativo en el host local. Un cambio de propietario o de concesión del controlador
invalida la prueba. Un propietario no disponible, un destino incompleto o un daemon
acoplado producen un rechazo antes de cualquier migración o reinicio de la aplicación. Repara
la condición indicada y repite la comprobación de la release; cambiar una marca de compilación no
establece la compatibilidad.

Fija `--project-commit` para reproducir una compilación. Para orígenes enlazados,
`--omni-commit` selecciona una revisión. Para paquetes del registro, comprueba el commit
exacto ya fijado por sus archivos empaquetados.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` incluye el paquete estático para el entorno de gateway de ese stack.
El despliegue conserva los directorios de compilación montados por gateways en ejecución y detenidos,
incluidos los gateways más antiguas que montan una compilación directamente. Un enlace
`current-<project>-<stack>` faltante no identifica otra compilación: el montaje
original permanece protegido de la limpieza de retención. Las pestañas existentes del navegador mantienen
el acceso a sus recursos con hash de contenido cuando se publica una compilación más nueva.

`--keep-source` conserva los clones de compilación tras el éxito. `--skip-gates` registra
las gates como no ejecutadas; no produce una release verificada adecuada para un
stack que requiera esas gates.

Para ejecutar las comprobaciones existentes del workspace como gates de release, declara sus nombres
de script en el `package.json` del workspace. Por ejemplo, establece
`"omnitron": {"release": {"gates": ["typecheck", "test"]}}` cuando existan ambos scripts.
Cada uno se ejecuta mediante `pnpm run` en orden. Un script fallido o interrumpido
deja cada gate posterior marcada como `not-run`. Usa una sola definición de gates por workspace.
Un proyecto que proporcione tanto esta lista como `scripts/gates.mjs` falla la validación.

Lee los resultados de las gates y la lista de artefactos antes del despliegue. El manifiesto
describe lo que se compiló; el registro de auditoría del daemon describe qué release
tomó un stack.

## Comprender qué está compilado y qué se está ejecutando {#understand-what-is-built-and-what-is-running}

Un proyecto posee múltiples stacks. Una versión es una compilación almacenada que se puede desplegar en varios stacks; compilarla o descargarla no inicia ninguna aplicación. Mantén estas observaciones separadas:

| Evidencia | Qué establece |
| --- | --- |
| Manifiesto de versión | Commits de origen, controles de compilación y artefactos empaquetados |
| Inventario actual del stack | Estado observado de los procesos, recuentos de aplicaciones y accesibilidad de los nodos |
| Último despliegue registrado | El registro de auditoría `stack.start` más reciente para ese stack |
| Atestación | Qué midieron las sondas, en qué stack y en qué momento |
| Instantánea de publicación en Git | El resultado registrado de publicación del código fuente en el momento de la compilación; las nuevas compilaciones consultan el origen declarado |

En Console, selecciona el proyecto y abre **Versiones**. **Estado de despliegue** enumera sus stacks, ubicación, recuentos de aplicaciones en ejecución/configuradas y el último despliegue registrado. La misma vista aparece en los detalles de versión y de stack. Los enlaces de stack y de versión conectan estas vistas. La lista de artefactos contabiliza el almacenamiento en el controlador, dentro del filtro de proyecto seleccionado. No es un recuento de despliegues activos. **Carga alta del host** registra un promedio de carga de cinco minutos de un host de compilación superior a su cantidad de núcleos de CPU cuando finalizaron las comprobaciones; los resultados de los controles permanecen separados.

Por ejemplo, `dev: stopped, Apps 0/6` y `test: running, Apps 6/6` describen dos stacks configurados en los que solo el stack remoto está en ejecución. Una versión histórica junto a `test` no demuestra que esos procesos sigan usando esa compilación después de actualizaciones posteriores. Los propietarios actualizados informan recibos de lanzamiento verificados: el ID de versión, el SHA-256 del manifiesto original, el SHA-256 del artefacto, el ID de lanzamiento y la hora de verificación viajan con cada observación de proceso. Console muestra **Versión de lanzamiento verificada** solo cuando cada aplicación observada en ejecución tiene evidencia de lanzamiento completa y coherente. Los pares faltantes, los propietarios heredados, los manifiestos en conflicto y las versiones mixtas permanecen explícitos. Un recibo identifica el artefacto admitido en el lanzamiento; no inspecciona de forma continua el código ya cargado en memoria. Nunca infieras la identidad del lanzamiento a partir del último registro de auditoría, de un nombre de directorio ni de un marcador de caché de compilación. Un nodo inaccesible o una solicitud de inventario fallida permanece como desconocido, no como detenido ni vacío. Los recibos de lanzamiento confían en el nodo, en su propietario de procesos y en el sistema de archivos local; no son atestaciones remotas firmadas contra un host comprometido ni contra otro proceso con los mismos privilegios de usuario del sistema operativo.

El propietario también informa la `generation` actual de la aplicación, independientemente del `launchId` de su recibo. El lector compartido requiere que coincidan cuando el propietario proporciona una generación. Esto cubre hilos de trabajo, grupos de procesos y aplicaciones de solo workers que no tienen un único PID principal; `pid: null` no significa que dicha aplicación se haya detenido. Un reemplazo de proceso hijo invalida el recibo actual. Para las aplicaciones instaladas, el reemplazo automático repite la verificación original del ejecutable y del entorno del cargador antes de iniciar el proceso. Una vez que la membresía se estabiliza, el propietario vuelve a comprobar la versión instalada y confirma únicamente los hijos supervisores y workers del grupo exactos y activos observados durante toda esa comprobación. Un archivo modificado, una admisión fallida, un worker faltante o una detención concurrente mantiene el motivo explícitamente como **no informado**. Por lo tanto, el reciclaje normal de workers puede recuperar un recibo verificado sin reiniciar toda la aplicación. Un redimensionamiento parcialmente completado puede confirmar los miembros reales; la disponibilidad y la cantidad solicitada de workers siguen siendo observaciones separadas.

Una generación obsoleta o con formato incorrecto no puede rescatarse mediante un PID positivo. Los propietarios anteriores sin una generación conservan su lectura basada en PID; las aplicaciones sin un PID principal permanecen como **no informadas** hasta que un propietario actualizado pueda observar su lanzamiento. Una actualización del backend por sí sola no puede inventar esta evidencia faltante. Para los stacks distribuidos, cada réplica física lleva su propia generación y recibo; una fila agregada nunca sustituye a una réplica no disponible.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Este comando de solo lectura utiliza el mismo modelo que Console. Un código de salida `0` significa que las observaciones disponibles resuelven el informe; `2` significa evidencia incompleta, incluida una versión actual no informada o un historial/inventario no disponible; `1` significa fallo del comando. El JSON separa `inventory`, `history` y `runningRelease` por stack. Los JSON anteriores de `list` y `show` conservan `deployedOn` por compatibilidad e identifican su significado con `deploymentEvidence: "audit-history"`.

Cuando falte evidencia de lanzamiento o una instalación pueda haber cambiado, utiliza **Inspeccionar archivos instalados** en la fila de Estado de despliegue del stack, o `--inspect-installed` en la CLI. Esta es una operación explícita de solo lectura disponible para los visores; nunca se ejecuta durante el sondeo de estado y nunca reinicia aplicaciones. El nodo vincula su lectura a observaciones recientes del propietario sobre el proceso, la hora de inicio y el punto de entrada, y luego calcula el hash de los archivos empaquetados retenidos y del bootstrap actual. El controlador compara el SHA-256 del archivo **y el recuento de bytes** con cada manifiesto de proyecto coincidente.

El resultado separa una versión base retenida de las modificaciones instaladas. Un bootstrap modificado o una compilación de framework informada diferente se marca como **modificado**. Los artefactos reutilizados pueden coincidir con varias versiones: todos los candidatos permanecen visibles como ambiguos. Un bootstrap coincidente es solo una comprobación parcial de la instalación; no se han verificado otros archivos ni la memoria cargada. Las observaciones en disco nunca crean recibos de lanzamiento. Los archivos empaquetados faltantes, backends de nodos no compatibles, marcas de compilación no disponibles, errores de catálogo y cambios durante la inspección permanecen explícitos, en lugar de convertirse en una coincidencia falsa. El JSON añade una colección `installed` separada sin cambiar `runningRelease`; las modificaciones, la ambigüedad o una inspección incompleta también salen con código `2`.

La inspección está acotada: un escaneo por nodo, como máximo 32 identificadores de aplicación, ocho archivos empaquetados por instalación, 512 MiB por archivo y 2 GiB de entrada de archivos por nodo. Los subprocesos de archivo tienen plazos límite de diez segundos y salida acotada; el trabajo en disco del nodo tiene un plazo límite de 45 segundos. Un stack inspecciona como máximo 16 nodos con cuatro solicitudes simultáneas e informa cualquier nodo excluido por el presupuesto de tiempo. Las instalaciones más grandes o los orígenes faltantes requieren una investigación de integridad separada. No se aceptan rutas de archivos, variables de entorno ni contenidos de archivos del visor.

La etiqueta neutral **Historial: test** indica un despliegue registrado. **Git: publicación registrada** indica que el manifiesto registró un resultado positivo de publicación del código fuente. **Git: origen no publicado** indica que registró un resultado negativo, incluido un origen explícitamente local. **Git: no verificado** indica que el compilador no pudo establecer la publicación. Estas etiquetas describen evidencia del código fuente, no la ejecución en localhost, el estado de carga al almacén de artefactos ni la disponibilidad actual de un servidor Git.

Las nuevas compilaciones consultan las ramas y etiquetas actuales del origen declarado. Las referencias remotas en caché por sí solas no pueden establecer la publicación. Los manifiestos más antiguos conservan la observación más débil de seguimiento remoto realizada por su compilador; actualizar Console no refuerza ni reescribe esos recibos. Vuelve a compilar para obtener la nueva observación. La política de stack `requireOnRemote` existente sigue evaluando el resultado registrado para que una actualización no invalide silenciosamente versiones fijadas ni la reversión.

Las configuraciones importadas conservan su espacio de nombres en tiempo de ejecución. El estado de despliegue une ese espacio de nombres al proyecto/stack canónico y elige el registro más reciente. Los registros en conflicto o las marcas de tiempo no válidas permanecen como incertidumbre explícita; no se necesita ningún registro adicional del proyecto.

El punto de entrada apto para navegadores `@omnitron-dev/omnitron/release-reading` exporta `readReleaseDeploymentState`, `stackDeploymentHistory` y `readSourcePublication` para otros clientes. Compone las APIs de stack y auditoría existentes sin aprovisionar, iniciar, detener ni desplegar nada.

## Identidad de las dependencias {#dependency-identity}

Para el desarrollo local del SDK, ejecuta `omnitron sdk init` para instalar o actualizar el hook gestionado de pnpm. Las anulaciones relativas `file:` y `link:` se resuelven desde el espacio de trabajo consumidor en el perfil de desarrollo, incluidas las dependencias transitivas. Usa `omnitron sdk registry` para paquetes publicados u `omnitron sdk vendored` para archivos empaquetados confirmados en el repositorio.

El paquete local contiene paquetes del espacio de trabajo y anulaciones de archivos locales `file:`. Solicita a pnpm las anulaciones efectivas, valida el nombre del paquete de cada archivo y registra su versión y SHA-256 en `BUNDLE.json`. El destino instala esos mismos bytes. Un archivo faltante o un archivo fuera de su espacio de trabajo de origen hace que la compilación falle en lugar de seleccionar silenciosamente el paquete publicado. La copia se verifica de nuevo antes de completar el paquete; modificar un archivo durante el empaquetado hace que la compilación falle. El contenido del archivo, la configuración de resolución y los archivos de bloqueo también participan en la caché de compilación de la aplicación, incluidos los reemplazos de la misma versión.

Las dependencias directas y las dependencias opcionales usan la misma anulación que los consumidores transitivos. Las anulaciones de versión del registro también se conservan. Los binarios específicos de la plataforma se instalan en el destino; un árbol `node_modules` de macOS nunca se copia a Linux. Después de publicar una dependencia en npm, actualiza su versión y el archivo de bloqueo, elimina su anulación de archivo local y verifica una instalación limpia antes del despliegue.

### Verificar una dependencia desde el registro {#promoting-a-dependency-from-npm}

Para una publicación coordinada de Xec o Kysera, compara cada versión exacta con el SHA-512 guardado del publicador. Una carga aceptada, una etiqueta de distribución y un tarball descargable pueden volverse visibles en momentos distintos. Descarga por nombre de paquete y versión exacta desde una caché limpia para ejercitar el mismo índice que una instalación. Si esta lectura devuelve `ETARGET` después de que npm haya aceptado la carga, conserva el recibo original y vuelve a intentar la lectura conforme se actualiza el índice del registro.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.10'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Compara el SHA-512 de los bytes descargados tanto con la integridad del registro como con el recibo de preparación. Una vez que todo el lote coincida, actualiza juntos los manifiestos y el archivo de bloqueo. Mantén cualquier excepción de antigüedad mínima de publicación limitada a una versión de paquete exacta y verificada. Ejecuta dos compilaciones desde copias de trabajo limpias y separadas con el mismo ejecutable de Node, versión de pnpm y destino. Compara el tiempo de ejecución, los archivos de la aplicación y los recursos estáticos, y luego prueba la admisión de los archivos resultantes frente al tiempo de ejecución de destino. Los registros de versiones activas siguen haciendo referencia a sus resúmenes originales.

### Seguir una transferencia remota {#following-a-remote-transfer}

Abre **Despliegues** en el espacio de trabajo del proyecto o ejecuta `omnitron --json stack progress <project> [stack]`. Cada inicio de stack remoto asigna un ID de operación al aprovisionamiento y la entrega entre sus nodos. Expande **Detalles de transferencia** para copiar ese ID, la marca de tiempo o la versión seleccionada. Dos stacks que comparten un host y un nombre de aplicación tienen observaciones separadas. El informe más reciente para cada stack, nodo y aplicación se conserva en la memoria del controlador. Un controlador anterior puede proporcionar informes sin identidad de espacio de trabajo. Console los mantiene detrás de un control explícito. Usa **Auditoría** para los inicios registrados y **Versiones** para la evidencia de qué artefacto cargó un proceso.

## Validar copias de trabajo de origen vinculadas {#validate-linked-source-checkouts}

Las aplicaciones de desarrollo pueden compartir una copia de trabajo paralela de Omnitron. El compilador de versiones reproduce esa disposición relativa con clones limpios de commits fijados. Las herramientas de la aplicación pueden usar la misma validación mediante el punto de entrada exclusivo para Node `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

El planificador rechaza múltiples raíces de origen externas, destinos fuera del espacio de trabajo y disposiciones que escapen del directorio de compilación aislado. Las herramientas también deben comprobar que los enlaces instalados y los manifiestos de paquete existan. Las dependencias publicadas no necesitan una disposición de copias de trabajo paralelas. No reemplaces esta validación con un recuento permitido de enlaces: añadir un módulo de framework no cambia si una disposición es reproducible.

## Verificar el sistema desplegado {#verify-the-deployed-system}

Una atestación registra lo que las sondas midieron sobre una versión en un stack con nombre.
El éxito de la compilación por sí solo no demuestra que la aplicación desplegada funcione.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` prepara las sondas propias de la versión en el nodo del stack y las ejecuta
bajo su concesión de despliegue. El proyecto proporciona la implementación de sus sondas.
El demonio registra los resultados y la procedencia de las fuentes de las sondas.

Para enviar en su lugar un resultado ya recopilado:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Use un único modo de entrada: `--on-node` o `--from`. El demonio comprueba la
vigencia de la atestación frente al historial de despliegues. Un fallo de sonda registrado sigue siendo un
fallo; almacenar el resultado no lo convierte en una puerta de verificación superada.

## Mover una versión entre máquinas {#move-a-release-between-machines}

Configure `releaseStore` en la configuración del demonio y guarde su credencial
en el almacén de secretos. Los comandos de transferencia usan el almacén de artefactos:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Una operación de extracción verifica la versión recibida antes de dejarla disponible localmente.
`--root <dir>` cambia la raíz de versiones local. `push --repair` reescribe los objetos
cuando se detecta que un almacén está dañado; es una operación de reparación explícita.

### S3 privado en un nodo de compilación {#private-s3-on-a-build-node}

Un mismo bucket S3 puede dar servicio a compiladores en distintas máquinas. Use su punto de conexión HTTPS cuando los compiladores puedan alcanzarlo directamente. Para un servicio MinIO vinculado a loopback, configure el compilador en el host de almacenamiento con su punto de conexión local. En otros compiladores, añada una ruta SSH hacia el mismo bucket en la configuración del demonio. Omnitron usa Xec para abrir un socket de reenvío privado para cada transferencia. La CLI, los trabajos de compilación y Console usan la misma configuración.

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

La cuenta de servicio SSH solo necesita reenvío local hacia la dirección loopback numérica y el puerto declarados. Restrinja su clave a ese destino. Mantenga deshabilitadas las sesiones de shell, el reenvío de agente, los PTY y el reenvío remoto. Una clave privada cifrada puede indicar una entrada del almacén de secretos en `ssh.passphrase`. Antes de habilitar la ruta, verifique la huella del servidor SSH a través del registro del nodo u otro canal de confianza. La clave S3 controla el acceso de forma independiente. Limite los permisos de un escritor a los objetos de su proyecto y conceda a los lectores únicamente el acceso necesario para obtener versiones verificadas.

Ejecute `omnitron release preflight` o abra **Releases → Build a release** para ver el destino configurado. Esta inspección lee la configuración. Confirme la entrega real publicando una versión verificada, descargándola en otro host y comparando el SHA-256 del índice. Una ruta SSH cerrada aborta la transferencia. Repetir la operación comprueba el índice S3. Los puntos de conexión loopback en máquinas distintas apuntan a servicios separados a menos que la ruta esté configurada. Actualice todos los clientes participantes antes de introducir la configuración SSH opcional o escribir índices de formato 2 en un bucket compartido.

Para un almacén compartido, emita credenciales de escritura independientes para el prefijo de cada proyecto y credenciales de solo lectura para sus consumidores. Conceda a los escritores permisos condicionales PUT y GET sobre los objetos de su proyecto. Mantenga la identidad administrativa en el host de almacenamiento. Valide el acceso con una versión sintética antes de asignar un perfil operativo. Un lector debe fallar al escribir, un compilador debe fallar al escribir en el prefijo de otro proyecto y un GET anónimo de un índice conocido debe fallar. Compare el resumen real del índice y los bytes del archivo tras una extracción en cada host participante y después de una transferencia interrumpida.

Una cuenta OpenSSH dedicada únicamente al reenvío puede usar `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` y `MaxSessions 0`. Deshabilite el reenvío de sockets Unix y el reenvío inverso, el reenvío de agente, X11 y la asignación de PTY para esta cuenta. Emita una clave distinta por nodo y haga que las claves públicas autorizadas sean legibles por la cuenta. Confirme la directiva efectiva `sshd -T -C` y pruebe tanto un destino permitido como uno denegado. Guarde las credenciales SSH y las credenciales S3 en sus respectivos almacenes de secretos del nodo.

Compruebe el soporte de seguridad del servidor S3, así como su compatibilidad con escrituras condicionales. La imagen archivada de MinIO Community de septiembre de 2025 acepta escrituras falsificadas con tráiler sin firmar bajo las condiciones documentadas en el aviso del proveedor. Un bucket aislado y una red privada no verifican la firma de una solicitud. [Aviso de seguridad de MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Conservar artefactos recuperables {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Sin `--yes`, la poda informa qué eliminaría. La poda aplicada protege
las versiones referenciadas por los registros de despliegue más recientes. Si ese historial no está disponible
o una versión registrada no tiene identidad, la poda aplicada normal se rechaza. Esta
protección no atestigua la identidad actual del proceso; conserve explícitamente los artefactos
de recuperación e investigue los despliegues fuera de banda antes de eliminar.

Conservar un artefacto es solo una parte de la recuperación. Una aplicación anterior
debe seguir siendo compatible con el esquema actual. Consulte
[Preparación para producción](../deployment/production-readiness.md).

## Integración de herramientas del proyecto {#project-tool-integration}

Las sondas específicas de la aplicación y las herramientas de cuenta pertenecen al repositorio
de la aplicación. Omnitron proporciona el transporte de nodos, la coordinación de despliegues y
las direcciones de los contenedores.

El entorno del contenedor usa `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` y `<PROJECT>_GATEWAY_CONTAINER`. El espacio de nombres
proviene del nombre de proyecto registrado, en mayúsculas y con los signos de puntuación reemplazados
por guiones bajos. Los valores usan el prefijo de contenedor real del stack. Un proyecto
llamado `sample` recibe por lo tanto `SAMPLE_PG_CONTAINER`, incluso si sus
contenedores usan un prefijo personalizado.

Este contrato permite que una aplicación privada siga siendo un banco de pruebas de integración
sin hacer que su identidad forme parte del framework.

Las herramientas TypeScript del lado del operador pueden importar `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` y
`StackInfrastructureManager` desde `@omnitron-dev/omnitron/operations`.
Este es un punto de entrada de servidor/CLI: manténgalo fuera de los paquetes del navegador y deje que el
demonio conserve las credenciales de transporte en su almacén de secretos. La CLI habitual y los pipelines
de Console siguen siendo la interfaz para ejecutar y hacer seguimiento de los despliegues.

### Verificar un comprobante de despliegue {#deployment-target}

Un Pipeline puede finalizar con éxito tras preparar una compilación. Para saber si
también activó la aplicación prevista, compruebe por separado el destino guardado y el
comprobante de ejecución. Los asistentes en
`@omnitron-dev/omnitron/deployment-target` responden a tres preguntas.

| Pregunta | Comprobación |
| --- | --- |
| ¿Es esta la ruta prevista? | `registeredDeploymentTarget` lee `OMNITRON_DEPLOYMENT_TARGET` desde un único paso de Xec incondicional sin reintentos ni dependencias. El destino vincula el proyecto, el stack, el ID de nodo, el commit del operador, la revisión y el resumen del artefacto. El nodo debe coincidir con el paso. |
| ¿Fue esta la solicitud revisada? | `matchesDeploymentRequest` compara los ID de ejecución y de Pipeline, la revisión de definición esperada, el destino y el resumen de revisión opcional. Una ejecución parametrizada no puede calificar. |
| ¿Informó la activación? | `deploymentConfirmed` requiere éxito para la ejecución y el único paso de Xec, código de salida cero y una línea JSON final que contenga únicamente `status: "confirmed"` y el `deployment` coincidente. |

Use `checkedDeploymentCatalog` en los dos primeros resultados del descubrimiento con ámbito.
Rechaza filas no relacionadas de controladores más antiguos que ignoran el ámbito.
Una ruta guardada no otorga autoridad. Para conocer el estado actual del proceso, siga
[la versión en ejecución](#understand-what-is-built-and-what-is-running).

## Referencia de comandos {#command-reference}

| Comando | Propósito |
| --- | --- |
| `omnitron release build <project>` | Compilar commits fijados del proyecto y del entorno de ejecución |
| `omnitron release list` | Listar artefactos del controlador e historial de despliegues registrado |
| `omnitron release status <project>` | Observar la ubicación del stack, el estado del proceso y el historial de despliegues separado |
| `omnitron release show <id>` | Inspeccionar commits, puertas de verificación y artefactos |
| `omnitron release attest <id>` | Registrar resultados de sondas para un stack |
| `omnitron release push <id>` | Subir al almacén de artefactos configurado |
| `omnitron release pull <id>` | Obtener y verificar una versión almacenada |
| `omnitron release prune` | Previsualizar o aplicar la retención |

Use `--help` en un comando para ver su conjunto completo de opciones.

## Preparar sin dañar la versión en ejecución {#prepare-without-damaging-the-running-release}

La instalación remota de aplicaciones utiliza un directorio separado identificado por la versión del paquete y el resumen criptográfico (digest) del artefacto. Reinstalar una versión del paquete no borra el directorio que se encuentra actualmente en ejecución. Si falla una transferencia, la validación del archivo o la comprobación del destino, los archivos de aplicación existentes permanecen intactos. Las versiones verificadas nunca instalan paquetes al llegar. La ruta heredada explícita para paquetes de desarrollo cuenta con comprobaciones de instalación y de motor independientes; no sirve como respaldo cuando se rechaza una versión verificada.

El recibo de instalación registra el SDK de la aplicación y la carga útil sin modificaciones, las identidades del productor y del consumidor, el destino de ejecución exacto y la vinculación con el propietario físico. Se rechaza reutilizar el recibo de otro propietario incluso cuando los bytes de su SDK coinciden. La preparación no evalúa ningún módulo de aplicación. Una entrada instalada debe superar la comprobación de su recibo antes de realizar la introspección de arranque o ejecutar scripts; un recibo faltante o modificado no puede convertirla silenciosamente en una aplicación de desarrollo.

En cada nodo, todos los artefactos seleccionados deben instalarse y migrarse correctamente antes de publicar nuevas definiciones de arranque. Si falla una preparación, no se activa ningún candidato en ese nodo. Es posible que migraciones anteriores exitosas ya hayan confirmado sus cambios: esto no constituye una transacción entre las bases de datos de las aplicaciones. Utilice cambios de esquema retrocompatibles y copias de seguridad verificadas de la base de datos.

La publicación conserva las definiciones de las aplicaciones ajenas al despliegue seleccionado, actualiza las rutas de versión del contrato explícito de actualización de host manteniendo sus hooks y escribe los archivos de arranque privados mediante reemplazo atómico de archivos. Una instantánea privada de registro en el nodo permite restaurar la configuración anterior tras un fallo de publicación o registro. Una publicación multiarchivo puede verse interrumpida; la comprobación previa a la actualización de host rechaza cualquier configuración inconsistente. Restaurar la configuración no demuestra por sí solo que se haya revertido el estado de los procesos en ejecución; inspeccione el estado de salud de la aplicación y el resultado del despliegue.

### Compilar por delante del checkout en ejecución {#published-source}

Suponga que un checkout limpio registrado debe permanecer en la revisión A mientras su rama publicada está lista para la revisión B. Para una operación `xec update stack-auto`, incluya un objeto `publishedSource` bajo `builder` en una política privada separada. Acepta exactamente tres campos.

| Campo | Evidencia requerida |
| --- | --- |
| `localCommit` | SHA completo de A. La rama en checkout, su referencia de rama local y HEAD deben coincidir. |
| `commit` | SHA completo de B, un commit diferente descendiente de A. Tanto la referencia local de seguimiento remoto como la rama anunciada por el remoto deben apuntar a B. |
| `remoteSha256` | SHA-256 en minúsculas de la URL de obtención (fetch) aprobada, sin salto de línea final. El remoto debe tener una única URL de obtención y una URL de envío (push) idéntica. |

El emisor compila una instantánea limpia a partir de la referencia de seguimiento verificada, dejando intactos el checkout registrado y sus dependencias. Cualquier cambio en cualquiera de las revisiones o en el remoto antes del envío bloquea la actualización. Conserve la misma política para la revisión, la preparación, la activación y la conciliación tras una respuesta perdida. Un cambio posterior en la rama no puede indicarle si una operación enviada llegó a ejecutarse. Inspeccione su recibo antes de tomar otra decisión.

Este modo excluye `--watch`. Omita `publishedSource` para seguir la rama local. Para un traspaso de backend, verifique por separado cualquier
[recibo de montaje histórico](./backend-handoff.md#historical-mounts).

### Pruebas selectivas, compilaciones en emisor y paquetes sin conexión {#selective-tests-and-issuer-builds}

- **Vista previa y ejecución de pruebas selectivas:** previsualice qué puertas de prueba ejecutaría una compilación en una revisión fijada antes de iniciarla:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (pasar el `--test-scope <digest>` devuelto vincula la compilación a esa selección exacta; tenga en cuenta que los clones superficiales sin historial de `--test-base` no pueden demostrar un conjunto afectado). Los proyectos que implementan puertas selectivas exponen
  `scripts/gates.mjs --only=...`. Los stacks que importan artefactos de productor también pueden
  exigir `release.requiredProducerGates` en `StackReleaseRequirements`.
- **Compilaciones en emisor y paquetes de registro sin conexión:** delegue la compilación de versiones a
  un nodo emisor inscrito mediante `omnitron release build ... --issuer <node-id> --run-id <uuid>`
  (o inspeccione el plan de compilación con `omnitron release plan-build ... --capture-for --workflow --issuer ...`).
  Para compilaciones en emisor Linux x64 sin acceso directo al registro en vivo, proporcione un espejo
  sin conexión verificado mediante `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Verificación de subárbol web sin conexión y `sourceStamp` nativo:**
  `inspectReleaseArtifact` verifica tanto `subtree: { directory, manifestSha256, artifactSha256 }`
  para compilaciones web estáticas como `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`
  (`outputsSha256`) para artefactos nativos.
- **Adopción de SDK integrado (vendored) y preparación para reversión:** integre una revisión limpia de Omnitron
  con `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>`
  y adóptela mediante `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`.
  Antes de cambiar un stack consumidor a una nueva versión del SDK en el registro, prepare su
  instantánea de reversión con `omnitron sdk registry --prepare <candidate> --previous <checkout> --check`.

### Grupos de recursos estáticos inmutables {#immutable-static-asset-pools}

Para evitar errores `ChunkLoadError` cuando los usuarios mantienen pestañas abiertas entre despliegues de frontend, conserve los recursos con hash anteriores en el grupo de recursos inmutables del host en
`/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public`:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json
```

Cada solicitud declara el propietario `(project, stack, app)` y un manifiesto SHA-256 del directorio completo. La publicación rechaza colisiones de URL con bytes distintos, registra un manifiesto pendiente persistente para recuperación ante fallos y sirve respuestas `404` genuinas con `Cache-Control: no-store` para recursos ausentes (nunca un respaldo HTML de SPA). Los scripts de despliegue del lado del servidor pueden utilizar `RemoteDeployer.carryPreviousBuildForward`
(con alcance de propietario), `immutableAssetsRoot(owner)` y `publishLocalAssets` de
`@omnitron-dev/omnitron/operations`.

### Preparar una puerta de enlace mientras el sitio anterior atiende tráfico {#prepare-gateway}

Para una puerta de enlace directa, solicite la preparación en escena (staging) durante la **primera** entrega de archivos.
Desde un checkout de controlador compilado con una política de aplicación revisada, deténgase
en la preparación para inspeccionar el resultado antes de realizar el cambio.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

La preparación verifica el árbol candidato mientras el sitio original permanece en vivo.
Una preparación existente conserva sus entradas originales. En la activación, la
transición `preserve` comprueba la infraestructura en ejecución y los árboles
de origen y destino revisados. Un retorno también comprueba la generación seleccionada.

Si la versión modifica un módulo OpenResty existente, ambos pares deben admitir
`--stage-gateway-lua`. Inclúyalo junto con `--stage-direct-gateway` en la
primera preparación. Solo puede cambiar un archivo regular `lua/<name>.lua` con modo `0644`
en el árbol montado. El directorio debe permanecer montado en modo de solo lectura
en el mismo contenedor de puerta de enlace.

Durante la detención retenida, el receptor verifica los bytes montados, prueba la
configuración y permite una recarga tras la validación. Debe observar procesos
trabajadores (workers) de reemplazo estables bajo el mismo proceso maestro. Si falta una respuesta o los trabajadores
divergen, conserve ambas compilaciones, el registro de detención y el diario del receptor. Concilie
la operación antes de realizar otra acción. No repita la recarga.

Si se rechaza una carga de puerta de enlace directa antes de la publicación, la CLI receptora finaliza
con `GATEWAY_UPLOAD_REFUSED` y conserva el diario del receptor sin modificar
el selector en vivo ni las aplicaciones en ejecución. Tanto el controlador como la CLI
receptora pueden revisar un único reintento únicamente estático:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Omita `--stage-direct-gateway` y `--stage-gateway-lua` en la revisión y el reintento; Xec
recupera las entradas originales de preparación desde el diario de preparación. La revisión verifica
la solicitud original, ambos árboles de aplicación instalados en el receptor, el selector en vivo
y la evidencia de rechazo (el protocolo 1 comprueba la única carga rechazada sin modificar
que coincide en tamaño de archivo y SHA-256; el protocolo 2 verifica el sello de rechazo
tipado). El reintento prepara únicamente el árbol estático sin reinstalar aplicaciones,
cambiar el selector ni recargar la puerta de enlace.

Para un stack local de árbol de trabajo con contenedores conservados, consulte
[`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) para revisar y
atestiguar un cambio local en `lua/*.lua` frente a los commits de Git y los archivos montados en vivo.
Tras un arranque en frío en un stack local deshabilitado sin monitor de infraestructura
activo, revise primero los contenedores retenidos con
`omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (lo que
marca `coldGateway: true` y requiere un `--review <digest>` explícito para registrar
`retainedGatewaySha256`), y luego ejecute
`omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`.
Confirmar la puerta de enlace en frío mantiene las aplicaciones detenidas (`savedStart: null`,
`launch: "separate-review-required"`) y no autoriza el lanzamiento, la actualización del SDK,
la copia de seguridad ni la migración de base de datos.

`omnitron fleet publish-assets` conserva por separado los recursos públicos inmutables.
Elija un ID de nodo o `--local` y proporcione `--request` con el propietario y
los inventarios de origen fijados. El recibo informa los archivos añadidos y reutilizados.
Esto permite mantener los fragmentos con hash antiguos disponibles para los navegadores durante un cambio.

El protocolo de despliegue utiliza comandos receptores ocultos ejecutados como la cuenta
de servicio inscrita, con descriptores de archivo privados `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`,
límite de 512 MiB) y comprobaciones de identidad del descriptor antes de la publicación:
`omnitron fleet verify-published` verifica ambos árboles de aplicación instalados y la
evidencia del propietario, `omnitron fleet probe-static` comprueba la cuenta de servicio y el
directorio de bloqueo privado, `omnitron fleet receive-static` transmite y valida
el archivo por stdin, `omnitron fleet review-static` inspecciona la evidencia de rechazo
en modo de solo lectura, `omnitron fleet select-static` comprueba o cambia el selector directo
y `omnitron fleet gateway-operation` gestiona una publicación aprobada. Ejecute el
flujo de trabajo de despliegue revisado en lugar de invocar estos trabajadores manualmente. Consulte la
[guía de actualización de host](https://github.com/omnitron-dev/omni/blob/v0.4.42/apps/omnitron/HOST-UPGRADES.md).

Para migraciones aditivas de PostgreSQL que requieran preparar una versión de retorno compatible
del mismo SDK (`xec recovery-handlers`), verificar programas históricos de migración del
registro (`reviewRegistryCliRelease`) y coordinar un propietario de datos PostgreSQL
inscrito (`xec migrate-release`), consulte
[Migraciones aditivas de PostgreSQL revisadas](./migrations.md#reviewed-additive-postgres-migrations).

### Verificar el próximo inicio del demonio {#verify-daemon-startup}

Antes de una actualización controlada del demonio, Omnitron compara el inventario en servicio con la configuración que un demonio nuevo cargaría desde el disco. Las aplicaciones faltantes o las rutas de versión obsoletas provocan el fallo de la comprobación previa antes de detener el demonio. El ejecutable real de Node de un demonio bifurcado se captura y se reutiliza para el reinicio controlado, sin cambiar el enlace global de Node del host. Las actualizaciones de Systemd conservan la vinculación de tiempo de ejecución de la unidad capturada. Las comprobaciones de salud específicas de la aplicación deben superarse después de la restauración.

Los nodos nuevos sin un entorno de ejecución utilizan Node 22.23.4 de forma predeterminada. Los entornos de ejecución existentes no se reemplazan globalmente mediante un despliegue. Compruebe la compatibilidad del motor de la aplicación y utilice un entorno de ejecución con alcance explícito o una configuración de supervisor al actualizar un host que ejecute otro software.
