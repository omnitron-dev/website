---
id: "es/omnitron/releases"
slug: "/es/docs/omnitron/releases"
title: "Versiones y verificación"
description: "Compile a partir de commits fijados del proyecto y del entorno de ejecución, verifique artefactos, atestigüe en un stack y conserve una ruta de recuperación."
locale: "es"
canonicalId: "omnitron/releases"
canonicalSha256: "d2c0f743769c5519"
---

# Versiones y verificación {#releases-and-verification}

`omnitron release` separa la compilación de un artefacto de su despliegue. Una versión
registra el **commit del proyecto** y el **commit de Omnitron** utilizados para compilar sus
aplicaciones. La compilación se ejecuta en clones limpios y almacena sus gates, artefactos
y manifiesto.

## Desarrollo local del SDK y despliegues desde el registro {#local-sdk-development-and-registry-deployments}

[Configure el registro](../getting-started/package-registry.md#project) para su espacio de trabajo. Proporcione al ejecutor de compilación un lector independiente. Verifique que las versiones fijadas estén disponibles antes de crear una versión.

Confirme las versiones exactas de la plataforma en su catálogo de pnpm y el lockfile del registro
resultante. Con una copia local del framework, `omnitron sdk init` prepara un pequeño
hook de pnpm para el repositorio consumidor. Confirme ese hook y su lockfile actualizado.
Detenga las aplicaciones del árbol de trabajo antes de cambiar sus dependencias instaladas.
Desde el espacio de trabajo consumidor:

```sh
omnitron sdk dev /work/framework --stack dev
```

El comando compila los paquetes seleccionados y verifica su resolución física
entre los importadores del espacio de trabajo. Un perfil privado en `.omnitron/dev-sdk` proporciona
las anulaciones locales y el bloqueo de pnpm a las instalaciones normales, comandos de prueba e IDEs.
Mantenga el comando en ejecución mientras edita la plataforma. Observa los cambios en el código fuente,
espera a que las compilaciones tengan éxito y luego actualiza las aplicaciones en línea afectadas cuya
política de observación esté habilitada en el stack local indicado. Un frontend de Vite puede servir los
módulos compilados de los paquetes seleccionados mediante su ruta habitual de HMR. Omita `--stack`
para gestionar usted mismo la recarga de las aplicaciones. Use `--no-watch` para instalar el perfil
por separado. Reanude con `omnitron sdk dev --stack dev`. La selección guardada persiste,
pero el observador es un proceso en primer plano: se detiene cuando finaliza ese comando.

Al cambiar la selección, primero se conservan la instalación de dependencias actual y
los resultados de compilación en `OMNITRON_DEV_CACHE`. Esta copia de recuperación es independiente de
las copias de seguridad de la base de datos de la aplicación: permite que `sdk recover` restaure los
bytes exactos del SDK anterior sin necesidad de recompilar ni de volver a resolver las dependencias. Ubique la
caché en un volumen de desarrollo con espacio suficiente para los bytes retenidos reportados.
Una recompilación única explícita o un inicio revisado también conservan una copia de recuperación
cuando la selección ya está activa. Un acierto en la caché de Turbo aún puede reemplazar archivos
en el directorio de salida.

A partir de Omnitron 0.4.13, cada línea de progreso del SDK nombra la siguiente fase e
indica la duración de la fase completada junto con el tiempo total transcurrido.
El inventario mide los archivos seleccionados. La retención los copia y comprueba las
copias. La verificación vuelve a comprobar los archivos originales y guarda la prueba de recuperación.
El recuento en MiB reportado abarca las dependencias y las salidas generadas.

Las lecturas de archivos, las comprobaciones de entrada, el cálculo de hashes de recibos, la verificación de archivos y las
copias independientes se ejecutan con concurrencia acotada (copias paralelas de árboles hermanos a través de carriles
compartidos, cálculo de hashes cancelable en hilos de trabajo para árboles no triviales y un presupuesto compartido
de descriptores de archivo durante la verificación de archivos del framework instalado). Las líneas de progreso
informan los archivos regulares completados, los enlaces simbólicos y los MiB lógicos como máximo
una vez cada 2 segundos durante `retain` y una vez en `verify` (cubriendo bytes lógicos,
incluidos los candidatos de caché descartados y los archivos clonados, no el uso físico del disco).
La prueba registra el contenido, los modos y los enlaces simbólicos en orden determinista.
Si la copia falla, todos los escritores activos terminan antes de que se elimine el directorio privado de
preparación. La recuperación rechaza ediciones externas o una escritura interrumpida
cuya propiedad no pueda establecerse. Detenga los consumidores del código fuente antes de la recuperación; un
tiempo de espera agotado no es prueba de que un escritor anterior se haya detenido.

Para un stack de árbol de trabajo detenido intencionalmente, confirme primero que su última
detención conservó la infraestructura. Obtenga una revisión de inicio reciente sobre ese estado
detenido y luego pase su resumen (digest) al observador del SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

El observador compila el SDK y solicita un inicio para esa detención. Las primeras
generaciones de aplicación confirmadas establecen los recibos del SDK. Si se pierde la respuesta,
inspeccione el estado reportado antes de volver a intentarlo. Las aplicaciones que gestionan
su propio HMR (`watch: false`) se notifican por separado. Agregue `--no-watch` para
un único inicio revisado.

`omnitron --json sdk status` informa el origen activo y el recuento de importaciones verificadas.
Agregue `--stack dev` para comprobar los recibos existentes frente a las generaciones actuales
del propietario, incluidas las cadenas de actualizaciones aceptadas en tiempo de ejecución de `local-sync` verificadas
mediante la línea base de solo lectura `registrySdk` registrada durante la preparación local revisada
del entorno de ejecución (la cual resuelve un límite `registeredPath` enlazado a su
`root` físico y nunca muta recibos de instalación ni autoriza la selección o recuperación
del SDK).
Después de detener las aplicaciones que usan el SDK de desarrollo, elija el comando que coincida con la distribución en el lockfile del proyecto.

| Distribución del proyecto | Retorno desde desarrollo | Verificación |
| --- | --- | --- |
| Paquetes npm | `omnitron sdk registry` | Las versiones instaladas y los hashes SHA-512 coinciden con el lockfile congelado del registro. |
| Archivos SDK confirmados | `omnitron sdk vendored` | Los blobs de Git de los archivos, los hashes del lockfile, los archivos de paquetes instalados y las dependencias transitivas del framework coinciden. |

Establezca `omnitron.release.frameworkInput` en el manifiesto del paquete raíz a `"registry"` o `"vendored"` para exigir esa entrada en las compilaciones de versión. Para una versión con archivos propios, proporcione la revisión completa del framework con `--omni-commit` y el repositorio de origen para su reproducción. El compilador comprueba los archivos antes de instalar el proyecto. Use `omnitron sdk recover` si se interrumpió un cambio de distribución.

## Recompilación de un artefacto {#rebuilding-an-artifact}

Una compilación dirigida resuelve los mismos nombres de stack que el demonio. Lee
`omnitron.stacks.json` desde el directorio registrado en la copia limpia
y luego aplica las declaraciones del archivo de ecosistema con prioridad en caso de colisión
de nombres. La selección de artefactos, los programas de migración de bases de datos y los archivos estáticos
de la pasarela utilizan ese mapa resuelto. Un archivo de stack no válido detiene la compilación.

Registre el directorio que contiene la configuración del ecosistema. El compilador
clona todo el repositorio en el commit seleccionado y lee esta configuración
desde su ruta registrada. A partir de allí, busca el archivo `pnpm-lock.yaml` confirmado
más cercano subiendo hasta la raíz del repositorio. El directorio de ese lockfile es el propietario de la
instalación de dependencias, las compilaciones del espacio de trabajo y los gates. Una configuración anidada puede
compartir el lockfile del monorrepositorio. El manifiesto registra su ruta relativa en
`project.directory`.

Declare `@omnitron-dev/titan` como una dependencia en tiempo de ejecución de cada aplicación de
arranque. Durante el empaquetado, el compilador resuelve su punto de entrada público
dentro del grafo de la aplicación instalada. Una dependencia de Titan proporcionada únicamente por un
espacio de trabajo padre falla esta comprobación antes de que se escriba un archivo.

Compile a partir de commits limpios del proyecto y del framework con los lockfiles confirmados y
su gestor de paquetes fijado. La marca de tiempo de compilación en un paquete limpio del framework es
la hora del commit; el registro de la versión anota cuándo se ejecutó realmente la compilación. Una exportación
de código fuente sin metadatos de Git puede proporcionar `SOURCE_DATE_EPOCH` en segundos Unix enteros
para la marca de compilación. CI compara el SHA-256 de dos archivos compilados y
empaquetados de forma independiente y verifica que cambiar el contenido de los archivos o el permiso de ejecución
cambia el hash.

Los hashes de archivo iguales identifican los bytes entregados. Por sí solos no identifican
un proceso en ejecución ni demuestran que las dependencias nativas compiladas para macOS vayan a ejecutarse en
Linux. Utilice el recibo de lanzamiento y el entorno de ejecución del destino al comprobar un stack.

### Elección del almacenamiento de compilación {#choose-build-storage}

El compilador nativo, el catálogo de versiones, la inspección de artefactos y la limpieza utilizan el
mismo `OMNITRON_RELEASES_DIR`. Sin él, las versiones residen en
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

El directorio de versiones debe ser absoluto y existir previamente. Un disco no disponible
hace que la operación falle; Omnitron no crea una ruta de montaje de reemplazo ni recurre
al disco del sistema. Las salidas temporales de compilación utilizan un directorio privado único
bajo la raíz temporal del sistema operativo (`TMPDIR` en macOS/Linux, `TEMP`/`TMP` en Windows).
Cada proceso hijo recibe ese directorio privado; la finalización normal, el fallo y la
cancelación lo eliminan. Una terminación abrupta del proceso de compilación puede dejar
datos temporales residuales. Mantenga la raíz temporal corta cuando las pruebas creen sockets
Unix. `--keep-source` conserva las copias de código fuente, pero no los archivos temporales.

La selección del almacenamiento corresponde al host. Las anulaciones de entorno por compilación no pueden
cambiar estas rutas. Cambiar el directorio no migra un catálogo existente:
conserve sus artefactos y registros, y coordine cualquier reubicación con las
compilaciones y los despliegues activos. Un controlador en ejecución debe recibir la misma
configuración mediante su activación normal y revisada.

### Calificación de una copia de trabajo independiente {#qualify-a-separate-working-copy}

Instale las dependencias en cada copia de trabajo utilizando el destino de Node y la versión de pnpm
fijados por el proyecto. Mantenga `verifyDepsBeforeRun: error`. Un enlace simbólico al directorio
`node_modules` completo de otra copia de trabajo también reutiliza el estado del espacio de trabajo y
los enlaces de esa copia; los lockfiles coincidentes por sí solos no lo convierten en la instalación de esta copia.
Comparta en su lugar el [almacén direccionable por contenido](https://pnpm.io/symlinked-node-modules-structure)
del gestor de paquetes. En una copia recién descargada, ejecute normalmente las comprobaciones declaradas del proyecto:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Use `--offline` para la instalación cuando el almacén ya contenga todos los paquetes
necesarios. Un paquete faltante constituye un requisito previo fallido. Mantenga intactos el lockfile, las
comprobaciones de integridad de archivos y los scripts de compilación permitidos. Ejecutar directamente un binario de prueba
subyacente puede ayudar a diagnosticar un fallo, pero no demuestra que el punto de entrada normal
del gestor de paquetes haya pasado. Las dependencias nativas deben coincidir con la versión de Node, el sistema operativo y la arquitectura seleccionados.

Las comprobaciones de la copia de trabajo cubren los archivos presentes durante esa ejecución. Para una versión,
confirme el código fuente previsto y utilice el compilador existente. Este crea clones nuevos,
instala desde el lockfile congelado y registra los gates y artefactos declarados.
Para archivos del framework integrados en el repositorio, proporcione su revisión completa de origen y un repositorio local
que la contenga; el compilador reproduce y verifica sus bytes.
La reproducción ejecuta el `pnpm run build` declarado por el framework, incluidos todos los
pasos auxiliares de generación y declaración, con las lecturas de caché de Turbo deshabilitadas. No
sustituye una lista parcial de tareas. El resultado debe coincidir con el SHA-512 de cada archivo
confirmado antes de que se ejecuten la instalación de aplicaciones o los gates.
Un repositorio Git local es un origen admitido y no requiere un push.

Las compilaciones actuales de paquetes del SDK resuelven el compilador desde el lockfile del espacio de trabajo. Para
un SDK histórico, mantenga las herramientas de compilación requeridas por esa revisión en el
`PATH` del compilador aislado. Si sus scripts de compilación llaman a `npx`, incluya la CLI de npm incluida
con la distribución fijada de Node.js. Ejecute la compilación declarada del paquete en la
misma imagen, con el mismo `PATH` y la misma política de red, antes de calificar la versión
completa. El recibo de la compilación completa identifica los artefactos resultantes.

Un directorio de controlador aislado mantiene los registros y las salidas de calificación fuera
del registro de un controlador en ejecución. Cree un directorio nuevo para el intento,
deje su demonio detenido y utilice el mismo directorio para ambos comandos:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Registre el directorio que contiene `omnitron.config.ts`, el cual puede estar anidado en un
monorrepositorio. Declare los gates mediante `omnitron.release.gates` en el `package.json`
del espacio de trabajo o en su `scripts/gates.mjs` existente (que debe ser un blob regular de Git
en el commit fijado), nunca en ambos. El campo opcional
`omnitron.release.gateTimeoutMinutes` asigna los nombres declarados en `omnitron.release.gates`
a plazos límite en minutos enteros (`1..1440`, valor predeterminado `120` minutos, registrado en
cada `GateOutcome.timeoutMs`). El compilador verifica los nombres de los gates,
los tiempos de espera y los cuerpos de los scripts en `package.json` —y la presencia y tipo de `scripts/gates.mjs`— frente al
commit de Git fijado después de la instalación y antes de **cada** script de gate, de modo que
los hooks del ciclo de vida no puedan alterar la política de gates después de la extracción del código. Sin ninguno de los dos,
el manifiesto registra `not-run`; un artefacto no es prueba de que las pruebas hayan pasado.
`OMNITRON_HOME` aísla el estado del controlador, no las bases de datos de prueba, los puertos de aplicación
ni los servicios externos. Configúrelos por separado para las comprobaciones del proyecto.

### Mantener la semántica de resolución del gestor de paquetes {#keep-package-manager-resolution-semantics}

Una versión verificada conserva el grafo de dependencias de producción instalado a partir de su archivo de bloqueo congelado. La reutilización de compilaciones calcula el hash de las reglas de sobrescritura efectivas de pnpm, su orden y el contenido de los archivos de sobrescritura locales. Por lo tanto, los archivos calificados por versión, los alias, los selectores específicos del padre y las eliminaciones de dependencias participan en la misma identidad de compilación sin convertirse a las reglas de otro gestor de paquetes. Cambiar los bytes de un archivo en la misma ruta invalida la reutilización; una copia de trabajo idéntica en otra ruta temporal no lo hace. Los archivos de sobrescritura locales deben permanecer dentro del espacio de trabajo seleccionado y conservar sus bytes verificados.

Un paquete de código fuente instalable mediante npm es una salida diferente. Sus formas de sobrescritura admitidas son más limitadas. En particular, `parent>child` de pnpm apunta a un hijo directo, mientras que una sobrescritura anidada de npm también afecta a descendientes más profundos. Omnitron rechaza una conversión no admitida en lugar de ampliar su efecto. Los archivos locales calificados por versión también requieren la ruta de versión verificada:

```bash
omnitron release build <project>
```

Esto empaqueta el grafo instalado verificado para el destino seleccionado. No relaja las comprobaciones de origen, archivo de bloqueo, archivo o admisión en tiempo de ejecución. Consulta la [semántica de sobrescritura de pnpm](https://pnpm.io/settings/dependency-resolution#overrides) y la [semántica de sobrescritura de paquetes de npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides) nativas.

### Mantener la identidad del repositorio separada de las credenciales {#keep-repository-identity-separate-from-credentials}

Las direcciones de repositorio se convierten en procedencia pública de la compilación en la CLI, en Console y en los manifiestos exportados. Usa un asistente de credenciales de Git o un agente SSH para la autenticación. Las compilaciones de versiones rechazan las URL remotas que contienen información de usuario HTTP, contraseñas, parámetros de consulta o fragmentos antes de clonar o registrar esas direcciones. Los nombres de usuario SSH ordinarios y las rutas de repositorio locales siguen siendo compatibles.

Un manifiesto existente inseguro o mal formado se reporta como **manifiesto no válido**, con un motivo de rechazo seguro; no se presenta como una compilación sin terminar. El catálogo retiene sus metadatos sin procesar, incluidos los manifiestos del productor integrados. La admisión comprueba las mismas identidades sin cambiar sus bytes fijados. Restaura un manifiesto original verificado o crea una nueva versión con un remoto sin credenciales; editar un manifiesto seleccionado invalida su resumen criptográfico.

### Operaciones independientes por proyecto {#independent-project-operations}

Un equipo de proyecto puede enviar una compilación al controlador desde la CLI o desde **Versiones → Compilar** en Console. Ambos envían al mismo servicio de Netron. El ID de trabajo devuelto identifica la tarea entre clientes. Cerrar el cliente deja el trabajo bajo la supervisión del controlador.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Ejecuta `omnitron --json release preflight` para inspeccionar las herramientas instaladas, las ranuras de compilación y la compatibilidad de publicación. El diálogo de compilación de Console lee las mismas capacidades y respeta los controladores más antiguos con un único compilador exclusivo. Diferentes proyectos pueden compilar simultáneamente. Un envío duplicado se rechaza con el ID de trabajo existente. Usa ese ID para seguir o cancelar el trabajo. El controlador inicia hasta dos compilaciones de forma predeterminada, o una en un compilador de una sola CPU. Configura `releaseBuildConcurrency` en la configuración de la instancia para ajustarse a la capacidad de CPU, memoria, disco y servicios de prueba. Los proyectos adicionales esperan en orden de envío. Cancelar un trabajo en cola lo elimina antes de la instalación o ejecución. Cada trabajo en ejecución tiene su propio directorio de código fuente, registros, grupos de procesos y señal de cancelación.

Los trabajos en cola y en ejecución aparecen en la vista **Versiones** del proyecto. El espacio de trabajo global muestra los trabajos activos de todos los proyectos. Los operadores pueden cancelar un trabajo. Los lectores pueden inspeccionar su progreso. Las sobrescrituras de entorno requieren acceso de administrador. El historial de trabajos conserva los nombres de las variables de entorno y omite sus valores. Después de reiniciar un controlador, un manifiesto final recupera el resultado. Un trabajo incompleto se identifica como interrumpido y queda disponible para su inspección. Usa un nuevo envío para reintentarlo.

#### Desplegar una versión cualificada {#deploy-a-qualified-release}

Compila en una máquina que coincida con el destino de ejecución, incluidos el ejecutable de Node, la ABI y la libc. El punto de entrada en primer plano `release build` admite compiladores de CI aislados sin un controlador en funcionamiento. Un almacén de versiones compartido compatible con S3 configurado transporta las versiones cualificadas entre un compilador y un controlador. El índice se publica después de que hayan llegado todos los bytes. Los escritores actuales direccionan cada carga útil por SHA-256 y confirman un índice de formato 2 mediante un PUT condicional de S3. Los publicadores concurrentes con diferentes compilaciones bajo el mismo ID no pueden sobrescribir la carga útil ganadora. Las mediciones concurrentes de la misma compilación se fusionan con el índice actual. Los lectores verifican cada carga útil y el manifiesto antes de instalar la versión.

Actualiza los controladores que publican u obtienen datos de un almacén compartido antes de habilitar las escrituras de formato 2. Los lectores actuales también aceptan el formato 1. Un índice heredado sin cambios permanece en formato 1. Actualizar su contenido o emitir una reparación publica una instantánea verificada de formato 2. Las aplicaciones ya instaladas usan su selección local. El punto de conexión de S3 debe admitir operaciones PUT condicionales y ETag fuertes.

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

**Versiones → Compilar una versión** ofrece **Publicar compilación verificada en el almacén compartido** cuando el controlador anuncia un destino configurado. Ambos clientes envían el mismo trabajo. La publicación comienza después de que pasan todas las puertas de verificación y se compilan los artefactos solicitados. El recibo final incluye el SHA-256 del índice. Si un controlador pierde la respuesta, inspecciona el trabajo y usa `release push <id>` para reconciliar la compilación completada. Un compilador aislado aún puede ejecutar una compilación en primer plano y publicar su directorio verificado con `release push` desde una máquina configurada.

**Versiones → Desplegar** y el diálogo de versión de la pila aceptan una selección del catálogo o un ID de versión exacto. La comprobación inicial es de solo lectura. **Obtener y verificar** transfiere una versión faltante al catálogo del controlador y repite la admisión de destino. La preparación también prepara los archivos instalados para una pila local. Los operadores en diferentes pilas que solicitan la misma versión faltante comparten la descarga. Un directorio local incompleto permanece intacto para su investigación. Un comando explícito `stack start --release` puede obtener la versión directamente desde el almacén configurado. La reanudación automática usa la selección instalada.

Durante un inicio, la CLI interactiva y Console muestran observaciones cambiantes de nodos y aplicaciones para el proyecto, la pila y la versión seleccionados. El diálogo puede abrir la pila mientras la ejecución continúa. Una transferencia completada o un flujo de progreso no disponible no concluye el inicio. Después del despliegue, inspecciona los recibos de lanzamiento y la disponibilidad de la aplicación. La reversión utiliza la versión verificada anterior mediante las mismas operaciones de admisión e inicio. Comprueba la compatibilidad de la base de datos y conserva un punto de recuperación específico de la pila cuando una migración modifique datos persistidos.

Las ranuras de compilación y las concesiones de despliegue protegen recursos diferentes. En nodos disjuntos, los proyectos se despliegan de forma independiente. Los despliegues inmutables esperan hasta cinco minutos por un escritor identificado en un nodo compartido. Establece `settings.deploymentLeaseWaitSeconds` entre 0 y 1800 en la declaración de la pila. El valor cero informa de la contención de inmediato. `stack progress` y la vista de despliegue de Console muestran el nodo ocupado y la pila que lo retiene. Otros nodos adquiridos se liberan mientras se espera. Una nueva comprobación de admisión precede a la primera mutación después de la contención. Un comando remoto sin resolver requiere inspección. Todos los nodos de destino deben ser accesibles para adquirir sus concesiones en un despliegue inmutable.

El diseño del plano de control describe los límites de propiedad y los escenarios de fallo para hosts compartidos. [Auditoría y diseño de despliegue multiproyecto](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Inspeccionar la procedencia de las migraciones {#inspect-migration-provenance}

Un artefacto de aplicación registra su paquete Git propietario en `artifacts[].packageSource`. El mapa `migrations` identifica los archivos de migración rastreados; `migrationPrograms` identifica los módulos de entrada declarados explícitamente, incluidos los registros cuyos nombres de archivo no contienen `migrations`.

Cada entrada declarada registra la ruta de origen, el blob de Git y el SHA-256, además de la ruta compilada y el SHA-256 de la clausura empaquetada real. El compilador utiliza la misma propiedad de base de datos y sobrescrituras de pila que el despliegue. Con `--for <stack>`, registra las declaraciones de esa pila. Sin una pila seleccionada, combina las pilas configuradas y rechaza las vinculaciones en conflicto. Verifica archivos físicos y bytes de código fuente confirmados sin evaluar código de aplicación ni de migración.

La procedencia del programa no demuestra qué migraciones se ejecutaron en una base de datos, ni inventaría cada archivo de código fuente importado. Un registro puede cambiar al añadir una migración; su huella digital es independiente del mapa inmutable de archivos de migración. El ejecutor compartido de Kysera sigue siendo responsable de comparar los cuerpos de las migraciones aplicadas con el historial de la base de datos. Las aplicaciones importadas conservan los registros del productor. Los registros faltantes en un artefacto antiguo significan **desconocido**, y un mapa de archivos de migración vacío no demuestra la ausencia de programas de migración.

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

Obtén `trustedManifestSha256` a partir de la selección de versión revisada, de forma independiente al almacén inspeccionado. El resultado incluye el artefacto consumidor, su productor y destino originales, la clausura verificada y el tamaño y SHA-256 de cada archivo solicitado. El almacén predeterminado puede sobrescribirse con `releasesRoot`.

La inspección reutiliza la carga de versiones, la extracción acotada y la verificación completa de clausura. Acepta un destino diferente al de la máquina de inspección y nunca importa código de aplicación, inicia un propietario ni registra una instalación. Los archivos solicitados deben ser miembros regulares físicos. El cálculo de hash se realiza en flujo continuo; `includeContents` permite incluir como máximo 4 MiB por archivo y 16 MiB por solicitud. Puede haber hasta 64 archivos solicitados, además de la entrada de lanzamiento. Las copias temporales privadas se eliminan tanto en caso de éxito como de fallo. Siguen aplicándose los límites de recursos del verificador de árbol completo existente.

Esto demuestra la integridad frente al manifiesto de confianza, no el permiso de despliegue, la superación de puertas de verificación de versión, el comportamiento de la aplicación ni la seguridad de la migración. Se rechaza un archivo heredado sin un lanzamiento compilado, una clausura o un destino registrados. El cargador compartido verifica todos los archivos de la versión seleccionada, por lo que un artefacto hermano ausente o dañado también impide la inspección.

### Coincidir con el objetivo de ejecución {#match-the-execution-target}

Un archivo de aplicación verificado contiene su código compilado, dependencias de producción,
paquetes opcionales instalados y dependencias peer resueltas. Compílelo con el sistema operativo,
la arquitectura, el binario de Node y la biblioteca libc de destino. `omnitron release show <release>` y
**Releases → Compilado con** muestran el objetivo. Los manifiestos más antiguos muestran *Objetivo no
registrado*. La salida JSON también incluye el digest del ejecutable de Node.

La aplicación es propietaria de su SDK completo y de su adaptador de bootstrap. Tanto la instalación local
como la remota preservan el mismo grafo de dependencias archivado: los bytes de los paquetes, las dependencias peer,
las dependencias opcionales y las identidades de los módulos siguen siendo los admitidos por la compilación.
Un propietario actualizado de forma independiente proporciona la supervisión de procesos y el ejecutable exacto
de Node; no reemplaza los paquetes Titan u Omnitron de la aplicación.
El commit del SDK de la aplicación y el commit del propietario son identidades independientes y pueden diferir.

Ambas rutas utilizan la misma extracción acotada de archivos y verificación de cierre.
Antes de la ejecución, verifican el digest y el tamaño del archivo, el punto de entrada de lanzamiento compilado,
el grafo de paquetes privados, la carga útil completa, el objetivo y las opciones de Node permitidas. La entrega
verificada se ejecuta sin conexión, sin instalar dependencias ni volver a vincular el grafo.
Una discrepancia rechaza la operación indicando su causa; recompile para el objetivo requerido
o repare la entrada declarada en lugar de modificar un archivo instalado.

La admisión remota y la entrega verificada utilizan la misma sonda nativa autenticada del
propietario. Esta verifica el supervisor registrado, el proceso activo, el entorno de ejecución sellado y
el protocolo privado de ejecución residente de Netron 1. La sonda mide el objetivo con
el ejecutable real de Node del propietario, independientemente del controlador y de la shell de inicio de sesión
SSH. La admisión compara la plataforma, la arquitectura, la versión de Node, la ABI nativa,
el SHA-256 del ejecutable y libc con el productor de cada artefacto. Un commit del framework
coincidente no puede sustituir esta evidencia; distintos commits del framework son válidos.

El backend receptor proporciona el extractor desde su entorno de ejecución atestiguado; el
propietario proporciona el enlace de ejecución. El ID del propietario, el PID y la época del controlador se
comprueban antes de la entrega, el registro y el inicio.
Un protocolo desconocido, un demonio acoplado o una concesión modificada rechazan la operación.
Estas comprobaciones preservan los requisitos existentes de rol y aislamiento de destinatarios;
no constituyen una transacción entre nodos. Un propietario más antiguo puede ejecutar el SDK compatible propio
de su aplicación sin reclamar capacidades más recientes de recibo de lanzamiento.

La configuración opcional `NODE_OPTIONS=--max-old-space-size=<MiB>` debe coincidir con el
valor registrado en el archivo. No se pueden atestiguar rutas de módulos, cargadores ni precargas
adicionales. Después del inicio, el propietario verifica el punto de entrada de la aplicación, el entorno de ejecución y
el árbol de archivos instalado. El recibo de lanzamiento permite que la CLI y Console distingan el historial de entregas
del release que un proceso está ejecutando realmente.

### Interpretar un inicio remoto tras una respuesta perdida {#remote-start-evidence}

Una conexión interrumpida deja dos preguntas separadas. ¿Inició el nodo receptor la aplicación? ¿Puede el controlador confirmar qué release se está ejecutando? Compruebe el recibo de lanzamiento del receptor, el recuento de aplicaciones en línea y el estado de salud de la aplicación antes de repetir un inicio.

El controlador puede leer el diagnóstico acotado del receptor después de que se pierda una respuesta SSH. Distingue entre un resultado pendiente, un tiempo de espera agotado, una conexión perdida con el demonio y una configuración modificada. Un inicio parcial puede incluir el número de aplicaciones en línea. La salida sin procesar de la CLI permanece en el nodo receptor.

El aprovisionamiento puede esperar hasta dos minutos cuando las únicas comprobaciones sin terminar son las primeras sondas de salud de Docker. Verifica las mismas identidades de contenedores y el resultado completo del aprovisionamiento antes de la instalación de la aplicación.

### Fijar un stack local {#pin-a-local-stack}

Un stack local puede mantener el código de su aplicación separado de la copia de trabajo del desarrollador.
Su release seleccionado identifica el archivo y el manifiesto utilizados para futuros inicios.
La configuración del proyecto registrado sigue proporcionando sus directorios de trabajo,
entorno, ubicaciones de datos e infraestructura. Un stack que nunca ha seleccionado
un release continúa iniciándose desde su árbol de trabajo.

La admisión compara las entradas de origen de la configuración con el commit del release.
Las importaciones relativas pueden alcanzar configuraciones hermanas o archivos compartidos en cualquier lugar del
mismo repositorio; esos archivos y los directorios de configuración distribuidos participan
en la comprobación. Tanto un enlace simbólico utilizado como su destino resuelto participan:
cambiar únicamente el enlace no puede seleccionar silenciosamente otra configuración con bytes
actuales idénticos. Todo enlace utilizado debe estar rastreado, incluidos los enlaces en rutas de directorios;
su destino resuelto debe permanecer dentro del mismo repositorio y no puede ser una entrada de origen
ignorada. Las mismas reglas cubren los enlaces utilizados por los archivos de configuración distribuidos.
Los enlaces no rastreados o que salen del repositorio, los destinos ignorados, el código importado fuera del repositorio
y el código fuente dentro de un submódulo de Git sin su propio enlace verificado rechazan la admisión.

Un error en el inventario de entradas detiene la preparación; no reduce silenciosamente el conjunto de
archivos comprobados. Los archivos de tiempo de ejecución ignorados ordinarios, como los secretos locales de la máquina leídos
explícitamente por la configuración, siguen siendo entradas de tiempo de ejecución cuyos bytes no se verifican
frente al commit del release. Esta excepción no hace admisible el código importado ignorado ni
el destino ignorado de un enlace simbólico utilizado. Un recibo de origen no atestigua cada
archivo o servicio externo que el código de configuración de confianza pueda leer.

1. Compile el release del proyecto para el objetivo de ejecución local. Cada aplicación
   necesita un punto de entrada empaquetado y un grafo completo de dependencias de producción. Las aplicaciones
   bootstrap deben resolver su propio adaptador compatible de Titan y Omnitron. De forma predeterminada,
   el bootstrap empaquetado es `dist/bootstrap.js`. Configure `releaseEntry` en la aplicación
   para seleccionar un archivo JavaScript compilado diferente dentro de su paquete.
2. Ejecute `omnitron --json stack prepare-release <project> <stack> <release>`.
   La preparación verifica los archivos y los prepara en un directorio privado.
   Puede ejecutarse mientras el stack atiende tráfico. Una preparación exitosa puede
   informar `prepared: true`, `ok: false`, `state: "requires-stop"`. Los archivos
   están listos, pero las aplicaciones activas aún usan el código anterior.
   Para un stack local de propiedad independiente, `declarations: "refresh-required"`
   significa que el controlador necesita declaraciones de este candidato específico antes
   de poder revisar la preservación. Un administrador ejecuta
   `omnitron topology refresh <project> <stack> --release <release>` mientras el
   despliegue actual sigue atendiendo. Inspeccione cualquier fallo de captura por aplicación.
   Compruebe la admisión nuevamente y ejecute `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run` para revisar los recursos reales antes de
   programar la detención. Una ubicación que requiera una detención seguirá informando ese estado.
3. Registre la selección actual desde `omnitron --json stack status <project> <stack>`
   y acuerde una ventana de mantenimiento de la aplicación. Para mantener en ejecución las bases de datos y otros
   contenedores del stack, revise
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` y luego
   ejecute el mismo modo con `--review <digest>`. Esto detiene las aplicaciones,
   desactiva la reanudación automática y preserva la propiedad de la infraestructura y el
   release seleccionado. Confirme cada recibo de detención antes de continuar. Omita
   `--keep-infrastructure` solo cuando el plan revisado incluya la eliminación de contenedores.
   Mantenga el release anterior o el árbol de trabajo disponible para recuperación.
4. Ejecute `omnitron stack start <project> <stack> --release <release>`. Verifique
   la disponibilidad de las aplicaciones y las comprobaciones de salud específicas del origen. Un inicio posterior
   simple, incluida la recuperación del controlador, selecciona el mismo manifiesto. Las recargas
   del proyecto preservan la entrada física del release.

El controlador almacena el ID seleccionado y el SHA-256 del manifiesto en SQLite. El propietario
mantiene las aplicaciones aisladas mientras cambian sus definiciones. Si el propietario pierde
un acuse de recibo durante el cambio, inspeccione el stack antes de emitir un inicio explícito
para finalizar la operación. Los contenidos de release modificados o faltantes bloquean el lanzamiento.

Antes de probar la recuperación ante caídas del controlador, compruebe que
`execution.recovery.status` sea `ready` para la nueva generación. Detener o
iniciar una aplicación invalida el certificado anterior. Una caída antes del
siguiente certificado deja al propietario residente sirviendo sus aplicaciones y
al supervisor esperando la reconciliación. Consulte [Recuperación tras una caída del
backend](./backend-handoff.md#recovery-after-a-backend-crash).

Para revertir, confirme que las aplicaciones afectadas se hayan detenido y ejecute el mismo
comando de inicio con el ID del release anterior. Si el origen original era el
árbol de trabajo, utilice `omnitron stack start <project> <stack> --working-tree`.
La elección afecta a los reinicios posteriores. Las migraciones de bases de datos, las escrituras externas y
los eventos que llegaron durante el tiempo de inactividad necesitan su propio plan de compatibilidad y recuperación.
Una reversión de código no restaura esos datos.

Una fijación local requiere un propietario de ejecución independiente conectado en macOS o Linux
y el digest del ejecutable de Node registrado en el momento de la compilación. Una asignación que pertenece a otro controlador
toma su release de ese controlador. Un gateway local que sirve un directorio estático mutable del
árbol de trabajo no puede usar esta selección de release. Una aplicación
que depende de un script o enlace simbólico fuera del archivo debe empaquetar esa dependencia
antes de poder fijarse.

### Cambiar las aplicaciones de un stack local {#changing-a-local-stacks-applications}

Utilice la misma preparación de release, detención revisada e inicio explícito cuando un stack local agregue o elimine aplicaciones. Un stack de desarrollo no fijado usa el mismo contrato de propietario con su configuración registrada. El propietario debe anunciar `stoppedStackReconciliation@1`. El comando `stack prepare-release` de la CLI y la admisión de releases de Console muestran qué registros retenidos se retirarán. Un propietario más antiguo informa la actualización de propietario requerida antes de que cambie la release seleccionada.

1. Conserve la configuración anterior, la release y el plan de recuperación de datos. Prepare la nueva configuración y release, incluidos los archivos completos del productor para cualquier aplicación importada. El hash del script de un worker compartido por sí solo no fija el SDK que importa.
2. Revise y complete una detención de **todo el stack anterior**. Su inventario retenido incluye aplicaciones ya eliminadas de la configuración de destino. Use `--keep-infrastructure` cuando sus bases de datos y otros contenedores deban permanecer activos.
3. Inicie explícitamente la nueva release. El propietario verifica las generaciones detenidas exactas, descarta los observadores de origen obsoletos, actualiza las definiciones retenidas y retira los registros fuera del grafo de destino. Luego admite el inicio normal ordenado por dependencias. Los registros (logs), artefactos e infraestructura se conservan.
4. Verifique la release observada y el estado de salud de cada aplicación. Después de una interrupción del controlador, inspeccione el estado real del propietario y reintente explícitamente el inicio seleccionado. La recuperación en frío lee la misma selección de SQLite. El arranque y la reanudación automática nunca eliminan aplicaciones retenidas por sí solos.

Para revertir, detenga el stack actual, restaure la configuración anterior y seleccione explícitamente su release previa. Los registros retirados anteriormente se crean a partir de esos artefactos sellados originales. Un plan obsoleto, una salida de proceso no confirmada, una operación sin finalizar o una escritura durable fallida bloquean la transición; no se trata como una eliminación exitosa.

Un stack de desarrollo independiente puede entonces proporcionar HMR mientras que un stack de servicios compartidos mantiene su grafo de productor sellado. Dividir un stack mixto existente sigue requiriendo una detención revisada de todas las aplicaciones pertenecientes a ese stack anterior. Esto no proporciona una detención pública persistente ni una selección de origen por aplicación, y no hace seguro un cambio de todo el stack sin revisar los servicios compartidos a los que afecta.

### Modo de desarrollo y una release seleccionada {#development-mode-and-a-selected-release}

Un stack local puede ejecutar su árbol de trabajo registrado o una release seleccionada. Un host local, una copia de trabajo del proyecto usada como `cwd` y `watch: true` no implican que el código en ejecución provenga de esa copia de trabajo. Inspeccione la identidad de release observada y el punto de entrada de cada aplicación. Un servidor web estático empaquetado no ejecuta Vite ni proporciona HMR; editar la copia de trabajo no puede actualizar ese servidor.

La selección persistente actual se aplica a **todo el stack**. `stack start --working-tree` cambia los lanzamientos posteriores para todas sus aplicaciones y requiere una detención revisada de ese stack. `project reread` conserva una release seleccionada. Actualmente no existe un conmutador durable por aplicación entre el código del árbol de trabajo y el de la release. No reemplace una carga útil instalada ni redefina de forma privada una entrada del propietario para simular uno: eso omite la selección y puede perderse en la recuperación.

Una transición fiable por aplicación requiere la misma selección de origen persistida en el inicio, la relectura y los diagnósticos, junto con una transición del propietario limitada a las aplicaciones seleccionadas. Debe preservar otras identidades de proceso, sobrevivir a una interrupción del controlador y conservar el origen anterior para revertir cambios. Hasta que ese contrato se implemente y califique, un stack que contenga servicios científicos o de producción compartidos no debe cambiarse al modo de desarrollo como solución de frontend.

### Usar una aplicación de otro proyecto {#use-an-application-from-another-project}

Un consumidor puede fijar una aplicación desde una release de productor compilada de forma independiente. La release del productor ya debe existir en el almacén de releases del controlador. Obtenga su ID y su `manifestSha256` exacto con `omnitron --json release show <release-id>`; Console muestra el mismo digest en **Releases → Compilado con → SHA-256 del manifiesto**. Registre ambos valores en la configuración del consumidor:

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

Compile el consumidor mediante el comando habitual `omnitron release build`. Este verifica las compuertas del productor, el tamaño y el digest del archivo, la entrada congelada, el origen del paquete y el destino de ejecución. Un archivo antiguo sin esos registros no se puede importar. Un alias de consumidor cambia el nombre de la aplicación en su stack; no recompila el archivo ni reemplaza el SDK del productor. El consumidor transporta los bytes exactos del manifiesto del productor y su archivo, por lo que sigue siendo autocontenido si la release independiente del productor se elimina posteriormente del almacén. Las importaciones anidadas preservan cada referencia de productor y sus resultados de compuerta independientes.

En **Releases → Artefactos**, expanda el origen de una aplicación para ver su repositorio y commit de productor, el commit del SDK, el destino y la cadena de manifiestos. La salida de texto y JSON de la CLI muestran el mismo origen por aplicación. Los campos de origen de nivel superior del consumidor siguen describiendo su propia compilación. Estas son entradas de compilación registradas; las observaciones de lanzamiento actuales permanecen en **Estado del despliegue**.

Las aplicaciones importadas utilizan actualmente una instalación de release **local** verificada. Prepare y seleccione la release del consumidor como se describió anteriormente. El ejecutable de Node, la ABI y la plataforma del productor deben coincidir con el propietario de ejecución local, y su propio adaptador y dependencias deben permanecer dentro del archivo. Su directorio de trabajo predeterminado es el paquete instalado. Un `cwd` explícito puede señalar datos mutables externos, pero no debe reintroducir código en tiempo de ejecución ni dependencias de una copia de trabajo de desarrollo. Una entrada `releaseFrom` tampoco puede sobrescribir `bootstrap`, `script`, `releaseEntry`, `releaseRoot` ni habilitar un observador.

La preparación verifica el código sin ejecutar el arranque (bootstrap) del productor. Los detalles de prerrequisitos y topología permanecen desconocidos hasta que su declaración esté disponible a través del ciclo de vida normal de la aplicación; una importación sin resolver se informa explícitamente. Al reemplazar una release seleccionada, las comprobaciones de migración comparan el paquete real del productor y sus archivos de migración existentes. La ausencia de procedencia previa o cambios en migraciones ya aplicadas bloquean la actualización.

El despliegue remoto de una aplicación importada se rechaza antes de realizar cambios de aprovisionamiento o registro. Requiere declaraciones de despliegue capturadas por el productor y un propietario remoto compatible; una importación local no otorga esas capacidades. Los propietarios locales más antiguos pueden ejecutar el paquete verificado sin informar ningún recibo de lanzamiento. La release seleccionada y los archivos inspeccionados siguen siendo evidencia útil, pero ninguno se presenta como una identidad confirmada del proceso actual.

### Montar un artefacto de release en un servicio Docker local {#mount-a-release-artifact-in-a-local-docker-service}

Use `infrastructure.artifactVolumes` cuando un servicio, como una puerta de enlace (gateway), necesite archivos incluidos en un artefacto de aplicación. Por ejemplo, una puerta de enlace puede servir el directorio `dist/public` de una aplicación fijada llamada `web`:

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

Declare `web` en `apps`. Establezca `enabled: false` cuando la puerta de enlace sirva sus archivos y el stack no deba iniciar ningún proceso web. El compilador de releases incluye el artefacto referenciado, comprueba la declaración de montaje y registra cualquier programa de migración declarado. Compilar la primera release del consumidor no requiere ningún stack en ejecución ni una instalación de consumidor existente.

Antes de iniciar el stack, prepare y seleccione la release del consumidor. Omnitron verifica la carga útil instalada y monta su directorio en modo de solo lectura en `target`. El diagnóstico del stack en la CLI y Console indica la aplicación, el servicio y el destino que aún esperan selección. La topología puede mostrar el servicio declarado antes de que se instale su artefacto.

### Leer el origen de la aplicación en ejecución {#read-the-executing-applications-origin}

Una aplicación empaquetada puede usar el punto de entrada público `@omnitron-dev/omnitron/runtime` para asociar su salida durable con los bytes admitidos para su lanzamiento. El arranque normal de Omnitron proporciona `RUNTIME_CONTEXT` mediante la inyección de dependencias de Titan antes de que se inicialicen los proveedores tempranos (eager providers). Esto no agrega una dependencia de Omnitron al propio Titan.

`InstalledRuntimeContext` tiene dos estados explícitos:

| Estado | Significado | Comportamiento de la aplicación |
| --- | --- | --- |
| `verified` | La entrada compilada, la carga útil instalada, el enlace del SDK, el ejecutable de Node y las opciones permitidas coinciden con el recibo privado de instalación. | Registrar la identidad del productor y del consumidor junto con la nueva salida. |
| `unavailable` | El entorno de desarrollo o una instalación heredada no tiene un contrato de origen compatible. | Informar procedencia desconocida o rechazar una operación que la requiera. |

Los metadatos malformados, una carga útil modificada o un entorno de ejecución que no coincide lanzan `RuntimeOriginVerificationError`. Estos fallos nunca se convierten en un contexto no disponible (`unavailable`). Los procesos secundarios de arranque verificados deben cargar los módulos compilados desde la misma instalación comprobada. El desarrollo en árbol de trabajo mantiene su ruta de carga habitual.

El contexto verificado contiene `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` y `observedAt`. Los artefactos importados conservan la release, el manifiesto, el archivo, el commit del proyecto y el commit del SDK del productor original. El consumidor registra por separado la release seleccionada y el alias de la aplicación. La preparación local y la generación remota de recibos usan el mismo mapeo de origen. Cuando un propietario compatible verifica un enlace de consumidor, la CLI y Console agrupan sus aplicaciones bajo esa release seleccionada y conservan cada productor original en la evidencia expandida. Por lo tanto, los distintos productores dentro de una misma release de consumidor no se confunden con despliegues en conflicto. La evidencia de consumidor faltante o malformada nunca se convierte en una selección confirmada; los recibos de lanzamiento heredados mantienen su significado original.
Las importaciones remotas siguen sujetas a las restricciones de despliegue descritas anteriormente.

`ownerAttestation` es explícitamente `null`: la verificación de la carga útil en el inicio no es un recibo de lanzamiento del propietario del proceso ni una verificación continua de la memoria en ejecución. Un propietario más antiguo puede ejecutar la aplicación mientras su identidad de lanzamiento permanece sin informar. El SDK de la aplicación no puede agregar capacidades de propietario no admitidas.

Para un script compilado independiente, llame a `verifyInstalledRuntime(new URL(import.meta.url))` antes de comenzar el trabajo. Esto verifica la entrada real del script; las variables de entorno, el HEAD de Git de una copia de trabajo de origen y una versión de paquete no son sustitutos. Los DTO de navegador pueden usar `ArtifactIdentity`, `assertArtifactIdentity` y `parseArtifactIdentity` desde `@omnitron-dev/omnitron/runtime/identity` sin importar APIs del sistema de archivos ni de procesos. El análisis valida los seis campos de identidad; no admite un artefacto ni demuestra que quien realiza la llamada haya proporcionado metadatos veraces.

Para un recopilador de datos, confirme una sesión de ingesta con este contexto antes de abrir un flujo externo y preserve esa identidad de sesión durante todo el procesamiento posterior. No reetiquete filas históricas ni mensajes de otro productor con el entorno de ejecución del agregador actual. Mantenga explícita la evidencia histórica ausente.

### Empaquetar una release específica del proyecto {#package-a-project-specific-release}

Use el punto de entrada sin interfaz `@omnitron-dev/omnitron/release-archive` cuando un proyecto agregue su propio manifiesto firmado o artefactos nativos. Llene un directorio de preparación limpio con los archivos aprobados y luego genere los hashes antes de agregar su manifiesto.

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

Registre el proyecto y confirme su archivo `pnpm-lock.yaml` en Git. El commit seleccionado del proyecto determina cómo obtiene el controlador el framework.

- **Registro de paquetes.** Declare `@omnitron-dev/omnitron` en un importador del espacio de trabajo. El controlador resuelve la configuración de registro del proyecto, comprueba los archivos comprimidos originales frente a los resúmenes SHA-512 del archivo de bloqueo, verifica su commit de origen común y comprueba los archivos de paquete instalados. No es necesario contar con una copia de trabajo paralela de Omnitron. Los archivos comprimidos deben contener un campo `gitHead` completo; los paquetes antiguos sin esa evidencia no pueden establecer su commit del framework. Las credenciales del registro pertenecen a la configuración del gestor de paquetes, no al manifiesto de versión.
- **Archivos comprimidos del framework confirmados en el repositorio.** Un espacio de trabajo puede fijar archivos tar locales del framework en Git. Proporcione el commit de origen exacto con `--omni-commit <sha>`. El compilador de versiones compila de forma independiente ese commit a partir del origen seleccionado, compara el contenido de los paquetes con los archivos comprimidos, comprueba sus resúmenes SHA-512 del archivo de bloqueo y verifica los archivos de paquete instalados. No es obligatorio usar un proveedor de alojamiento ni un nombre de rama específicos. Un manifiesto escrito por el proyecto consumidor no puede establecer por sí solo el origen del paquete.
- **Copia de trabajo enlazada.** Para el desarrollo del framework, apunte los enlaces del espacio de trabajo a una única copia de trabajo de Omnitron. El controlador compila los paquetes enlazados a partir de su clon limpio. Mezclar paquetes del framework enlazados y de registro provoca un error en la compilación.

### Leer el resultado de la compilación {#read-the-build-result}

Un manifiesto retenido significa que el empaquetado finalizó; no significa que la versión haya superado sus comprobaciones. La CLI y Console interpretan los mismos resultados registrados de compuertas y artefactos. `release build` termina con código **0** únicamente cuando todas las comprobaciones registradas se superaron y ningún artefacto falló, **1** cuando falló una comprobación o un artefacto, y **2** cuando las comprobaciones están ausentes o sin finalizar (incluidos `--skip-gates`, tiempos de espera agotados y comprobaciones interrumpidas). Un fallo tiene prioridad sobre las comprobaciones sin finalizar. Las señales y las excepciones de compilación anteriores conservan sus códigos de salida habituales distintos de cero.

Console marca una compilación fallida como con errores, muestra el motivo específico de la compuerta o del artefacto y conserva su ID de versión, manifiesto, registros y resultados individuales para su diagnóstico. Superar las comprobaciones de compilación no autoriza el despliegue: la admisión de destino, origen, entorno de ejecución, rol y ciclo de vida sigue ejecutándose al seleccionar la versión.

### Elegir un origen del SDK {#choose-an-sdk-source}

La ubicación del repositorio y la confianza son aspectos independientes. Omnitron utiliza Git en lugar de la API de un proveedor de alojamiento para inspeccionar el historial de código fuente. GitHub, GitLab, servidores privados, réplicas y repositorios locales usan el mismo contrato. El repositorio del paquete oficial es un valor predeterminado proporcionado por sus metadatos, no un requisito de la plataforma.

Mantenga los valores predeterminados del proyecto junto a sus compuertas de versión existentes en el archivo `package.json` del espacio de trabajo:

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

`repository` selecciona el origen real del SDK. `ref` es opcional: un valor completo `refs/heads/...` exige que el commit exacto pertenezca a esa rama; un valor completo `refs/tags/...` exige que coincida con esa etiqueta. Omitirlo no implica `main`. La configuración se lee desde el commit seleccionado del proyecto. La selección sigue un único orden: una anulación de compilación, la clave `omnitron.framework` confirmada en Git y, por último, los metadatos de repositorio del paquete del framework bloqueado. Los paquetes heredados sin metadatos de repositorio usan el repositorio declarado por el paquete del compilador. El desarrollo enlazado utiliza su copia de trabajo enlazada salvo que se seleccione un origen explícito. Una configuración explícita no válida provoca un error en lugar de seleccionar otro origen de forma silenciosa.

Una anulación deliberada por compilación reemplaza esa selección:

A través de Console o RPC, seleccionar otro repositorio del SDK o proporcionar cualquier anulación de entorno no vacía requiere una sesión de administrador vigente y una intención de auditoría duradera antes de iniciar la compilación. Los scripts de origen y la configuración de entorno para Git, gestores de paquetes o intérpretes pueden ejecutar código como el usuario del sistema operativo del controlador. La auditoría registra los nombres de las variables de entorno, nunca sus valores. Un objeto de entorno vacío no constituye una anulación. Los operadores pueden seguir compilando proyectos registrados usando la configuración de origen confirmada y el entorno existente del controlador. La CLI local opera con el acceso existente del usuario del sistema operativo que la invoca; la validación del entorno sigue aplicándose.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Las integraciones y los formularios del navegador pueden validar la misma solicitud con la función pura `parseFrameworkSource` de `@omnitron-dev/omnitron/release-source`. Devuelve el contrato `FrameworkSource` y rechaza campos desconocidos, referencias ambiguas y credenciales; no obtiene código ni concede permiso para compilar.

El cuadro de diálogo de compilación de Console expone las mismas opciones en **Origen del SDK**. Las compilaciones ordinarias no necesitan campos adicionales. La CLI y Console informan el repositorio seleccionado, la referencia y el commit exacto en el progreso de la compilación. Las anulaciones se registran junto con la solicitud de compilación, y el manifiesto resultante conserva el repositorio resuelto, el commit exacto y cualquier referencia requerida. Console deshabilita las anulaciones si no hay acceso de administrador vigente o cuando un controlador antiguo no informa compatibilidad; esos controladores conservan su comportamiento anterior de selección de origen. Las credenciales deben permanecer en el agente SSH o en el asistente de credenciales de Git; las URL que contienen contraseñas o tokens HTTP se rechazan antes de registrar la solicitud.

Las descargas desde el registro utilizan la configuración, la autenticación y el cliente HTTP propios de pnpm. El espacio de trabajo limpio seleccionado proporciona `pnpm-workspace.yaml` y `.npmrc`; la configuración del usuario proporciona las credenciales, incluidos los comandos `tokenHelper` exclusivos del usuario. Los registros de ámbito, TLS y las opciones de proxy siguen la misma precedencia que la instalación congelada. La verificación de descargas nunca ejecuta hooks del ciclo de vida de paquetes ni `.pnpmfile`. Los bytes comprimidos originales deben coincidir con el SHA-512 confirmado en Git antes de que su contenido pueda establecer la identidad del paquete.

Ejecute el controlador en un entorno ordinario sin redirecciones de repositorio u objetos de Git como `GIT_DIR` o `GIT_OBJECT_DIRECTORY`. La verificación de origen rechaza estas anulaciones porque pueden cambiar qué repositorio se inspecciona. El ejecutor de versiones hereda las claves de entorno ambientales. Una solicitud de registro interna que requiera eliminar una clave se rechaza antes de iniciar un worker; un entorno parcial no se trata como un entorno de proceso aislado. Los asistentes de credenciales de Git y la configuración SSH siguen estando disponibles.

### Compilar desde orígenes locales {#build-from-local-sources}

La copia de trabajo local de Git del proyecto registrado proporciona su commit seleccionado; no se requiere un servicio de alojamiento de proyectos accesible para clonar esas entradas locales. Utilice explícitamente un repositorio local del SDK cuando su commit solo esté disponible en la máquina de compilación:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

El compilador sigue creando clones limpios, ejecutando la instalación congelada y las compuertas declaradas, y verificando el contenido de los archivos comprimidos. Se requieren dependencias preparadas o un registro accesible; elegir Git local no hace que los paquetes ausentes estén disponibles. Para una compilación completamente sin conexión, prepare primero esas dependencias y cualquier fixture de las compuertas.

La publicación de código fuente es una observación independiente realizada en tiempo de compilación. Un repositorio local puede ser una entrada de compilación válida sin estar publicado de forma remota. Un fallo de red o un historial de ascendencia no disponible queda como **sin verificar**, no como prueba de que un commit no esté publicado. Las ramas de seguimiento remoto en caché por sí solas no demuestran la publicación. La política `release.requireOnRemote` de la pila decide si se requiere una publicación remota confirmada para el despliegue. Cuando se omite o es `false`, la publicación no es un requisito previo; una versión igualmente debe cumplir todos los demás requisitos. Un valor explícito `true` sigue siendo obligatorio, incluso para los productores importados. Las anulaciones de origen no omiten las compuertas, las comprobaciones de suma de verificación ni esa política. Estos estados nunca indican dónde se está ejecutando una aplicación. El uso sin conexión también requiere que los orígenes seleccionados, las dependencias y las compuertas declaradas estén disponibles en ese entorno.

En Console, **Versiones → Compilado con** y el comando de la CLI `omnitron release show` identifican el origen del framework y la cantidad de paquetes. Use `--json` en la CLI para inspeccionar las versiones de npm registradas y los resúmenes de integridad. En una pila remota, una versión de registro requiere un propietario de ejecución verificado y un destino de Node compatible. El SDK de su aplicación sigue siendo el grafo empaquetado exacto identificado por el productor; no tiene que compartir el commit del SDK del propietario. Una actualización del backend por sí sola puede dejar a un propietario más antiguo a cargo de las aplicaciones.

La admisión de versiones obtiene evidencia nativa mediante las mismas credenciales SSH registradas, verificación de host y punto de conexión privado de Netron que la instalación. No infiere la compatibilidad a partir de la versión pública del demonio ni exige que una aplicación utilice el SDK del controlador. La sonda actual de propietario gestionado remoto admite instalaciones Linux con systemd; la instalación local verifica su propietario residente y su ejecutable nativo en el host local. Un cambio de propietario o de concesión del controlador invalida la prueba. Un propietario no disponible, un destino incompleto o un demonio acoplado producen un rechazo antes de cualquier migración o reinicio de la aplicación. Repare la condición indicada y repita la comprobación de la versión; cambiar una marca de compilación no establece compatibilidad.

Fije `--project-commit` para reproducir una compilación. Para orígenes enlazados, `--omni-commit` selecciona una revisión. Para paquetes de registro, comprueba el commit exacto ya fijado por sus archivos comprimidos.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` incluye el paquete estático para el entorno de puerta de enlace de esa pila. El despliegue conserva los directorios de compilación montados por puertas de enlace en ejecución y detenidas, incluidas las puertas de enlace más antiguas que montan una compilación directamente. Un enlace `current-<project>-<stack>` ausente no identifica otra compilación: el montaje original permanece protegido frente a la limpieza por retención. Las pestañas existentes del navegador conservan el acceso a sus recursos con hash de contenido cuando se publica una compilación más nueva.

`--keep-source` conserva los clones de compilación tras el éxito. `--skip-gates` registra las compuertas como no ejecutadas; no produce una versión verificada adecuada para una pila que requiera esas compuertas.

Para ejecutar las comprobaciones existentes del espacio de trabajo como compuertas de versión, declare los nombres de sus scripts en el archivo `package.json` del espacio de trabajo. Por ejemplo, establezca `"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}` cuando existan ambos scripts. Cada uno se ejecuta mediante `pnpm run` en orden con un plazo límite por compuerta (`1..1440` minutos enteros; las compuertas no listadas usan `120` minutos de forma predeterminada y cada `GateOutcome` registra `timeoutMs`). Los nombres de compuerta desconocidos o los tiempos de espera fuera de rango provocan un error tanto en la vista previa como en la compilación, y el compilador vuelve a verificar la política de compuertas fijada en Git y el cuerpo de los scripts antes de cada compuerta. Un script fallido o interrumpido deja cada compuerta posterior marcada como `not-run`. Utilice una única definición de compuertas por espacio de trabajo. Un proyecto que proporcione tanto esta lista (o `gateTimeoutMinutes`) como `scripts/gates.mjs` falla la validación.

Lea los resultados de las compuertas y la lista de artefactos antes del despliegue. El manifiesto describe qué se compiló; el registro de auditoría del demonio describe qué versión adoptó una pila.

## Comprender qué está compilado y qué está en ejecución {#understand-what-is-built-and-what-is-running}

Un proyecto posee múltiples stacks. Una release es una compilación almacenada que puede desplegarse en varios stacks; compilarla o descargarla no inicia ninguna aplicación. Mantén estas observaciones por separado:

| Evidencia | Qué establece |
| --- | --- |
| Manifiesto de release | Commits de origen, controles de compilación y artefactos empaquetados |
| Inventario actual del stack | Estado observado de los procesos, recuento de aplicaciones y accesibilidad de los nodos |
| Último despliegue registrado | El registro de auditoría `stack.start` más reciente para ese stack |
| Atestación | Qué midieron las sondas, en qué stack y en qué momento |
| Instantánea de publicación en Git | El resultado registrado de publicación del código fuente en el momento de la compilación; las nuevas compilaciones consultan el origen declarado |

En Console, selecciona el proyecto y abre **Releases**. **Deployment state** muestra sus stacks, su ubicación, los recuentos de aplicaciones en ejecución frente a las configuradas y el último despliegue registrado. La misma vista aparece en los detalles de la release y del stack. Los enlaces de stacks y releases conectan estas vistas. La lista de artefactos contabiliza el almacenamiento en el controlador, dentro del filtro del proyecto seleccionado. No es un recuento de despliegues activos. **High host load** registra cuando la carga promedio de cinco minutos de un host de compilación supera su número de núcleos de CPU al finalizar las comprobaciones; los resultados de los controles permanecen separados.

Por ejemplo, `dev: stopped, Apps 0/6` y `test: running, Apps 6/6` describen dos stacks configurados en los que solo el stack remoto está en ejecución. Una release histórica junto a `test` no demuestra que esos procesos sigan usando esa compilación después de actualizaciones posteriores. Los propietarios actualizados reportan recibos de lanzamiento verificados: el ID de release, el SHA-256 del manifiesto original, el SHA-256 del artefacto, el ID de lanzamiento y la hora de verificación viajan con cada observación de proceso. Console muestra **Launch release verified** únicamente cuando cada aplicación en ejecución observada cuenta con evidencia de lanzamiento completa y coherente. Los pares faltantes, los propietarios heredados, los manifiestos en conflicto y las releases mixtas permanecen explícitos. Un recibo identifica el artefacto admitido en el lanzamiento; no inspecciona de forma continua el código ya cargado en memoria. Nunca infieras la identidad de lanzamiento a partir del último registro de auditoría, el nombre de un directorio o un marcador de caché de compilación. Un nodo inalcanzable o una solicitud de inventario fallida permanece como desconocido, no como detenido ni vacío. Los recibos de lanzamiento confían en el nodo, en su propietario de procesos y en el sistema de archivos local; no son atestaciones remotas firmadas frente a un host comprometido ni frente a otro proceso con los mismos privilegios de usuario del sistema operativo.

El propietario también informa la `generation` actual de la aplicación, de forma independiente al `launchId` de su recibo. El lector compartido requiere que estos coincidan cuando el propietario suministra una generación. Esto abarca workers de hilos, pools de procesos y aplicaciones exclusivamente de workers que no tienen un único PID principal; `pid: null` no significa que dicha aplicación se haya detenido. El reemplazo de un proceso hijo invalida el recibo actual. En el caso de aplicaciones instaladas, el reemplazo automático repite la verificación original del ejecutable y del entorno del cargador antes de crear el proceso. Una vez que la membresía se estabiliza, el propietario vuelve a comprobar la release instalada y confirma únicamente los procesos hijos del supervisor y los workers del pool exactos y activos observados durante toda esa comprobación. Un archivo modificado, una admisión fallida, un worker faltante o una detención concurrente mantienen el motivo explícitamente como **unreported**. Por lo tanto, el reciclaje normal de workers puede recuperar un recibo verificado sin reiniciar toda la aplicación. Un redimensionamiento completado parcialmente puede confirmar los miembros reales; la disponibilidad y el número de workers solicitado siguen siendo observaciones separadas.

Una generación obsoleta o mal formada no puede rescatarse mediante un PID positivo. Los propietarios anteriores sin generación conservan su lectura basada en PID; las aplicaciones sin un PID principal permanecen como **unreported** hasta que un propietario actualizado pueda observar su lanzamiento. Una actualización del backend por sí sola no puede inventar esta evidencia faltante. En los stacks distribuidos, cada réplica física lleva su propia generación y recibo; una fila agregada nunca sustituye a una réplica no disponible.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Este comando de solo lectura utiliza el mismo modelo que Console. Un código de salida `0` significa que las observaciones disponibles resuelven el informe; `2` significa evidencia incompleta, incluida una release actual no reportada o historial/inventario no disponible; `1` significa fallo del comando. El formato JSON separa `inventory`, `history` y `runningRelease` por stack. El formato JSON anterior de `list` y `show` conserva `deployedOn` por compatibilidad e identifica su significado con `deploymentEvidence: "audit-history"`.

Cuando falte la evidencia de lanzamiento o una instalación pueda haber cambiado, utiliza **Inspect installed files** en la fila de Deployment state del stack, o `--inspect-installed` en la CLI. Se trata de una operación explícita de solo lectura disponible para quienes tienen permisos de visualización; nunca se ejecuta durante el sondeo de estado y nunca reinicia las aplicaciones. El nodo vincula su lectura a observaciones recientes del propietario sobre el proceso, la hora de inicio y el punto de entrada, y luego calcula el hash de los archivos comprimidos retenidos y del bootstrap actual. El controlador compara el SHA-256 **y el recuento de bytes** del archivo comprimido con cada manifiesto de proyecto coincidente.

El resultado separa una release base retenida de las modificaciones instaladas. Un bootstrap cambiado o una compilación de framework reportada diferente aparece como **modified**. Los artefactos reutilizados pueden coincidir con varias releases: todos los candidatos permanecen visibles como ambiguos. Un bootstrap coincidente es solo una comprobación parcial de la instalación; no se han verificado otros archivos ni la memoria cargada. Las observaciones en disco nunca crean recibos de lanzamiento. Los archivos comprimidos faltantes, los backends de nodo no compatibles, las marcas de compilación no disponibles, los errores de catálogo y los cambios ocurridos durante la inspección permanecen explícitos, en lugar de convertirse en una falsa coincidencia. El JSON añade una colección `installed` independiente sin modificar `runningRelease`; las modificaciones, la ambigüedad o una inspección incompleta también finalizan con código `2`.

La inspección está acotada: un escaneo por nodo, como máximo 32 manejadores de aplicación, ocho archivos comprimidos por instalación, 512 MiB por archivo y 2 GiB de entrada de archivos comprimidos por nodo. Los subprocesos de archivos tienen un límite de tiempo de diez segundos y salida acotada; el trabajo en disco del nodo tiene un límite de tiempo de 45 segundos. Un stack inspecciona como máximo 16 nodos con cuatro solicitudes simultáneas e informa de cualquier nodo excluido por el presupuesto de tiempo. Las instalaciones más grandes o las fuentes faltantes requieren una investigación de integridad aparte. No se aceptan rutas de archivos, variables de entorno ni contenidos de archivos comprimidos por parte del visor.

La etiqueta neutral **History: test** indica un despliegue registrado. **Git: publication recorded** significa que el manifiesto registró un resultado positivo de publicación del código fuente. **Git: unpublished source** significa que registró un resultado negativo, incluida una fuente explícitamente local. **Git: unverified** significa que el compilador no pudo establecer la publicación. Estas etiquetas describen evidencia del código fuente, no la ejecución en localhost, el estado de carga al almacén de artefactos ni la disponibilidad actual de un servidor Git.

Las nuevas compilaciones consultan las ramas y etiquetas actuales del origen declarado. Las referencias remotas en caché por sí solas no pueden establecer la publicación. Los manifiestos anteriores conservan la observación más débil de seguimiento remoto realizada por su compilador; actualizar Console no refuerza ni reescribe esos recibos. Vuelve a compilar para obtener la nueva observación. La política de stack existente `requireOnRemote` continúa evaluando el resultado registrado para que una actualización no invalide silenciosamente las releases fijadas ni el rollback.

Las configuraciones importadas conservan su espacio de nombres de ejecución. El estado de despliegue une ese espacio de nombres al proyecto/stack canónico y elige el registro más reciente. Los registros en conflicto o las marcas de tiempo no válidas permanecen como incertidumbre explícita; no se necesita ningún registro de proyecto adicional.

El punto de entrada seguro para navegador `@omnitron-dev/omnitron/release-reading` exporta `readReleaseDeploymentState`, `stackDeploymentHistory` y `readSourcePublication` para otros clientes. Compone las APIs existentes de stacks y auditoría sin aprovisionar, iniciar, detener ni desplegar nada.

## Identidad de dependencias {#dependency-identity}

Para el desarrollo local del SDK, ejecuta `omnitron sdk init` para instalar o actualizar el hook gestionado de pnpm. Las anulaciones relativas `file:` y `link:` se resuelven desde el espacio de trabajo consumidor en el perfil de desarrollo, incluidas las dependencias transitivas. Usa `omnitron sdk registry` para paquetes publicados u `omnitron sdk vendored` para archivos empaquetados confirmados en el repositorio.

El paquete local incluye paquetes del espacio de trabajo y anulaciones locales de archivos `file:`. Consulta a pnpm cuáles son las anulaciones efectivas, valida el nombre del paquete de cada archivo y registra su versión y SHA-256 en `BUNDLE.json`. El destino instala esos mismos bytes. Un archivo faltante o un archivo fuera de su espacio de trabajo de origen hace fallar la compilación en lugar de seleccionar silenciosamente el paquete publicado. La copia se vuelve a verificar antes de completar el paquete; modificar un archivo durante el empaquetado hace fallar la compilación. El contenido de los archivos, la configuración de resolución y los lockfiles también participan en la caché de compilación de la aplicación, incluidos los reemplazos con la misma versión.

Las dependencias directas y las dependencias opcionales utilizan la misma anulación que los consumidores transitivos. También se conservan las anulaciones de versión del registro. Los binarios específicos de la plataforma se instalan en el destino; un árbol `node_modules` de macOS nunca se copia a Linux. Después de publicar una dependencia en npm, actualiza su versión y su lockfile, elimina su anulación de archivo local y verifica una instalación limpia antes del despliegue.

### Verificar una dependencia desde el registro {#promoting-a-dependency-from-npm}

Para una release coordinada de Xec o Kysera, compara cada versión exacta con el SHA-512 guardado por el publicador. Una carga aceptada, una etiqueta de distribución y un tarball descargable pueden volverse visibles en momentos distintos. Descarga por nombre de paquete y versión exacta desde una caché limpia para ejercitar el mismo índice que una instalación. Si esta lectura devuelve `ETARGET` después de que npm haya aceptado la carga, conserva el recibo original y reintenta la lectura a medida que se actualiza el índice del registro.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.10'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Compara el SHA-512 de los bytes descargados tanto con la integridad del registro como con el recibo de preparación. Una vez que todo el lote coincida, actualiza los manifiestos y el lockfile juntos. Mantén cualquier excepción de antigüedad mínima de release acotada a una versión de paquete exacta y verificada. Ejecuta dos compilaciones desde copias de trabajo limpias y separadas con el mismo ejecutable de Node, la misma versión de pnpm y el mismo destino. Compara el entorno de ejecución, los archivos de aplicación y los activos estáticos, y luego prueba la admisión de los archivos resultantes frente al entorno de ejecución de destino. Los registros de releases activas siguen haciendo referencia a sus resúmenes originales.

### Seguir una transferencia remota {#following-a-remote-transfer}

Abre **Deployments** en el espacio de trabajo del proyecto o ejecuta `omnitron --json stack progress <project> [stack]`. Cada inicio remoto de stack asigna un único ID de operación al aprovisionamiento y la entrega en todos sus nodos. Expande **Transfer details** para copiar ese ID, la marca de tiempo o la release seleccionada. Dos stacks que comparten un host y un nombre de aplicación tienen observaciones separadas. El informe más reciente de cada stack, nodo y aplicación se mantiene en la memoria del controlador. Un controlador anterior puede proporcionar informes sin identidad de espacio de trabajo. Console los mantiene detrás de un control explícito. Usa **Audit** para los inicios registrados y **Releases** para obtener evidencia de qué artefacto cargó un proceso.

## Validar copias de trabajo de código fuente enlazadas {#validate-linked-source-checkouts}

Las aplicaciones en desarrollo pueden compartir una copia de trabajo hermana de Omnitron. El compilador de releases reproduce esa disposición relativa con clones limpios de commits fijados. Las herramientas de aplicación pueden utilizar la misma validación mediante el punto de entrada exclusivo para Node `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

El planificador rechaza múltiples raíces de origen externas, objetivos fuera del espacio de trabajo y disposiciones que escapen del directorio de compilación aislado. Las herramientas también deben comprobar que existan los enlaces instalados y los manifiestos de los paquetes. Las dependencias publicadas no necesitan una disposición de copia de trabajo hermana. No sustituyas esta validación por un recuento permitido de enlaces: añadir un módulo de framework no cambia si una disposición es reproducible.

## Verificar el sistema desplegado {#verify-the-deployed-system}

Una atestación registra lo que las sondas midieron sobre una versión en un stack específico.
El éxito de la compilación por sí solo no garantiza que la aplicación desplegada funcione.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` prepara las sondas propias de la versión en el nodo del stack y las ejecuta
bajo su concesión de despliegue. El proyecto proporciona su implementación de las sondas.
El daemon registra los resultados y la procedencia de los orígenes de las sondas.

Para enviar en su lugar un resultado ya recopilado:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Utilice un único modo de entrada: `--on-node` o `--from`. El daemon comprueba la vigencia
de la atestación frente al historial de despliegues. Un fallo de sonda registrado sigue siendo
un fallo; almacenar el resultado no lo convierte en una compuerta aprobada.

## Mover una versión entre máquinas {#move-a-release-between-machines}

Configure `releaseStore` en la configuración del daemon y guarde su credencial
en la bóveda. Los comandos de transferencia utilizan el almacén de artefactos:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Una operación pull verifica la versión recibida antes de dejarla disponible localmente.
`--root <dir>` cambia el directorio raíz local de versiones. `push --repair` reescribe objetos
cuando se detecta que un almacén está dañado; es una operación de reparación explícita.

### S3 privado en un nodo de compilación {#private-s3-on-a-build-node}

Un único bucket de S3 puede dar servicio a compiladores en distintas máquinas. Utilice su endpoint HTTPS cuando los compiladores puedan alcanzarlo directamente. Para un servicio MinIO enlazado a loopback, configure el compilador en el host de almacenamiento con su endpoint local. En otros compiladores, añada una ruta SSH hacia el mismo bucket en la configuración del daemon. Omnitron utiliza Xec para abrir un socket de reenvío privado para cada transferencia. La CLI, los trabajos de compilación y la Console utilizan la misma configuración.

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

La cuenta de servicio SSH solo necesita reenvío local hacia la dirección loopback numérica y el puerto declarados. Restrinja su clave a ese destino. Mantenga deshabilitadas las sesiones de shell, el reenvío de agente, los PTY y el reenvío remoto. Una clave privada cifrada puede hacer referencia a una entrada de la bóveda en `ssh.passphrase`. Antes de habilitar la ruta, verifique la huella digital del servidor SSH mediante el registro del nodo u otro canal de confianza. La clave de S3 controla el acceso de forma independiente. Limite a cada escritor a los objetos de su proyecto y otorgue a los lectores únicamente el acceso necesario para obtener versiones verificadas.

Ejecute `omnitron release preflight` o abra **Versiones → Compilar una versión** para ver el destino configurado. Esta inspección lee la configuración. Confirme la entrega real publicando una versión verificada, descargándola en otro host y comparando el SHA-256 del índice. Una ruta SSH cerrada aborta la transferencia. Repetir la operación comprueba el índice de S3. Los endpoints de loopback en máquinas distintas apuntan a servicios separados a menos que la ruta esté configurada. Actualice todos los clientes participantes antes de introducir la configuración SSH opcional o escribir índices de formato 2 en un bucket compartido.

Para un almacén compartido, emita credenciales de escritura independientes para el prefijo de cada proyecto y credenciales de solo lectura para sus consumidores. Otorgue a los escritores permisos condicionales de PUT y GET sobre los objetos de su proyecto. Mantenga la identidad administrativa en el host de almacenamiento. Valide el acceso con una versión sintética antes de asignar un perfil de trabajo. Un lector debe fallar al intentar escribir, un compilador debe fallar al intentar escribir en el prefijo de otro proyecto y una petición GET anónima de un índice conocido debe fallar. Compare el resumen real del índice y los bytes del archivo tras una descarga en cada host participante y después de una transferencia interrumpida.

Una cuenta de OpenSSH exclusivamente para reenvío puede usar `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` y `MaxSessions 0`. Deshabilite el reenvío de sockets Unix y el reenvío inverso, el reenvío de agente, X11 y la asignación de PTY para esta cuenta. Emita una clave independiente por nodo y haga que las claves públicas autorizadas sean legibles por la cuenta. Confirme la política efectiva con `sshd -T -C` y pruebe tanto un destino permitido como uno rechazado. Guarde las credenciales SSH y las credenciales S3 en las bóvedas de sus respectivos nodos.

Compruebe el soporte de seguridad del servidor S3, así como su compatibilidad con escrituras condicionales. La imagen archivada de MinIO Community de septiembre de 2025 acepta escrituras falsificadas con tráiler sin firmar bajo las condiciones documentadas en el aviso del proveedor. Un bucket aislado y una red privada no verifican la firma de una petición. [Aviso de seguridad de MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Conservar artefactos recuperables {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Sin `--yes`, la poda informa lo que eliminaría. La poda aplicada protege las
versiones nombradas por los registros de despliegue más recientes. Si ese historial no está disponible
o una versión registrada carece de identidad, la poda aplicada normal se rechaza. Esta
protección no atestigua la identidad actual del proceso; conserve explícitamente los artefactos
de recuperación e investigue los despliegues fuera de banda antes de eliminar.

Conservar un artefacto es solo una parte de la recuperación. Una aplicación anterior
debe seguir siendo compatible con el esquema actual. Consulte
[Preparación para producción](../deployment/production-readiness.md).

## Integración de herramientas del proyecto {#project-tool-integration}

Las sondas específicas de la aplicación y las herramientas de cuenta pertenecen al repositorio de la
aplicación. Omnitron proporciona el transporte entre nodos, la coordinación del despliegue y
las direcciones de los contenedores.

El entorno del contenedor utiliza `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` y `<PROJECT>_GATEWAY_CONTAINER`. El espacio de nombres
proviene del nombre registrado del proyecto, en mayúsculas y con los signos de puntuación reemplazados
por guiones bajos. Los valores utilizan el prefijo real de contenedor del stack. Por lo tanto, un proyecto
llamado `sample` recibe `SAMPLE_PG_CONTAINER`, incluso si sus
contenedores usan un prefijo personalizado.

Este contrato permite que una aplicación privada siga siendo un banco de pruebas de integración
sin convertir su identidad en parte del framework.

Las herramientas TypeScript del lado del operador pueden importar `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` y
`StackInfrastructureManager` desde `@omnitron-dev/omnitron/operations`.
Este es un punto de entrada de servidor/CLI: manténgalo fuera de los paquetes de navegador y deje que el
daemon conserve las credenciales de transporte en su bóveda. La CLI habitual y los pipelines de Console
siguen siendo la interfaz para ejecutar y hacer seguimiento de los despliegues.

### Verificar un recibo de despliegue {#deployment-target}

Un Pipeline puede finalizar con éxito tras preparar una compilación. Para saber si
también activó la aplicación prevista, compruebe por separado el destino guardado y el
recibo de ejecución. Los ayudantes en
`@omnitron-dev/omnitron/deployment-target` responden a tres preguntas.

| Pregunta | Comprobación |
| --- | --- |
| ¿Es esta la ruta prevista? | `registeredDeploymentTarget` lee `OMNITRON_DEPLOYMENT_TARGET` desde un único paso incondicional de Xec sin reintentos ni dependencias. El destino vincula proyecto, stack, ID de nodo, commit de operador, revisión y resumen del artefacto. El nodo debe coincidir con el paso. |
| ¿Fue esta la solicitud revisada? | `matchesDeploymentRequest` compara los ID de ejecución y de Pipeline, la revisión de definición esperada, el destino y el resumen de revisión opcional. Una ejecución parametrizada no puede calificar. |
| ¿Informó la activación? | `deploymentConfirmed` requiere el éxito de la ejecución y del único paso de Xec, código de salida cero y una línea JSON final que contenga únicamente `status: "confirmed"` y el `deployment` coincidente. |

Utilice `checkedDeploymentCatalog` en los dos primeros resultados del descubrimiento con ámbito.
Rechaza las filas no relacionadas de controladores más antiguos que ignoran el ámbito.
Una ruta guardada no otorga ninguna autoridad. Para conocer el estado actual del proceso, consulte
[la versión en ejecución](#understand-what-is-built-and-what-is-running).

## Referencia de comandos {#command-reference}

| Comando | Propósito |
| --- | --- |
| `omnitron release build <project>` | Compilar commits fijados del proyecto y del runtime |
| `omnitron release list` | Listar artefactos del controlador e historial de despliegues registrado |
| `omnitron release status <project>` | Observar la ubicación del stack, el estado del proceso y el historial de despliegues por separado |
| `omnitron release show <id>` | Inspeccionar commits, compuertas y artefactos |
| `omnitron release attest <id>` | Registrar resultados de sondas para un stack |
| `omnitron release push <id>` | Subir al almacén de artefactos configurado |
| `omnitron release pull <id>` | Obtener y verificar una versión almacenada |
| `omnitron release prune` | Previsualizar o aplicar la retención |

Utilice `--help` en un comando para ver su conjunto completo de opciones.

## Preparación sin dañar la versión en ejecución {#prepare-without-damaging-the-running-release}

La instalación remota de aplicaciones utiliza un directorio separado identificado por la versión del paquete y el resumen criptográfico (digest) del artefacto. Reinstalar una versión de paquete no borra el directorio que está actualmente en ejecución. Una transferencia fallida, una validación de archivo fallida o una comprobación de destino fallida dejan intactos los archivos existentes de la aplicación. Las versiones verificadas nunca instalan paquetes al llegar. La ruta explícita heredada para paquetes de desarrollo cuenta con comprobaciones independientes de instalación y de motor; no es una alternativa de respaldo para una versión verificada rechazada.

El recibo de instalación registra el SDK y la carga útil de la aplicación sin cambios, las identidades del productor y del consumidor, el destino de ejecución exacto y la vinculación al propietario físico. Se rechaza la reutilización del recibo de otro propietario incluso cuando los bytes de su SDK coinciden. La preparación no evalúa ningún módulo de aplicación. Una entrada instalada debe superar la comprobación de su recibo antes de la introspección de arranque (bootstrap) o de la ejecución de scripts; un recibo ausente o modificado no puede convertirla silenciosamente en una aplicación de desarrollo.

En cada nodo, todos los artefactos seleccionados deben instalarse y migrarse correctamente antes de publicar nuevas definiciones de arranque. Si falla una preparación, no se activa ningún candidato en ese nodo. Las migraciones exitosas anteriores pueden haber quedado ya confirmadas: esto no constituye una transacción distribuida entre bases de datos de aplicaciones. Utiliza cambios de esquema retrocompatibles y copias de seguridad verificadas de las bases de datos.

La publicación conserva las definiciones de las aplicaciones ajenas al despliegue seleccionado, actualiza las rutas de versión del contrato explícito de actualización del host manteniendo sus hooks y escribe los archivos privados de arranque mediante reemplazo atómico de archivos. Una instantánea privada de registro en el nodo permite restaurar la configuración anterior tras un fallo de publicación o registro. Una publicación multiarchivo puede verse interrumpida; la comprobación previa de actualización del host rechaza configuraciones inconsistentes. La restauración de la configuración no demuestra por sí sola que los procesos en ejecución hayan revertido su estado; inspecciona el estado de salud de la aplicación y el resultado del despliegue.

### Compilar por delante del checkout en ejecución {#published-source}

Supongamos que un checkout limpio registrado debe permanecer en la revisión A mientras su rama publicada está lista para la revisión B. Para una única operación `xec update stack-auto`, incluye un objeto `publishedSource` bajo `builder` en una política privada independiente. Acepta exactamente tres campos.

| Campo | Evidencia requerida |
| --- | --- |
| `localCommit` | SHA completo de A. La rama comprobada (checked-out), su referencia de rama local y HEAD deben coincidir. |
| `commit` | SHA completo de B, un commit diferente descendiente de A. La referencia local de seguimiento remoto y la rama anunciada por el remoto deben apuntar ambas a B. |
| `remoteSha256` | SHA-256 en minúsculas de la URL de obtención (fetch) aprobada, sin salto de línea final. El remoto debe tener una URL de obtención y una URL de envío (push) idéntica. |

El emisor compila una instantánea limpia a partir de la referencia de seguimiento verificada, dejando intactos el checkout registrado y sus dependencias. Un cambio en cualquiera de las revisiones o en el remoto antes del envío bloquea la actualización. Conserva la misma política para la revisión, la preparación, la activación y la conciliación tras una respuesta perdida. Un cambio posterior en la rama no puede indicar si una operación enviada llegó a ejecutarse. Inspecciona su recibo antes de tomar otra decisión.

Este modo excluye `--watch`. Omite `publishedSource` para seguir la rama local. Para una transferencia de backend, verifica por separado cualquier [recibo histórico de montaje](./backend-handoff.md#historical-mounts).

### Pruebas selectivas, compilaciones de emisor y paquetes sin conexión {#selective-tests-and-issuer-builds}

- **Vista previa y ejecución de pruebas selectivas:** previsualiza qué puertas de prueba ejecutaría una compilación en una revisión fijada antes de iniciarla:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (pasar el parámetro `--test-scope <digest>` devuelto vincula la compilación a esa selección exacta; ten en cuenta que los clones superficiales sin historial de `--test-base` no pueden demostrar un conjunto afectado). Los proyectos que implementan puertas selectivas exponen `scripts/gates.mjs --only=...`. Los stacks que importan artefactos de productores también pueden exigir `release.requiredProducerGates` en `StackReleaseRequirements`.
- **Compilaciones de emisor y paquetes de registro sin conexión:** delega la compilación de la versión a un nodo emisor inscrito con `omnitron release build ... --issuer <node-id> --run-id <uuid>`
  (o inspecciona el plan de compilación con `omnitron release plan-build ... --capture-for --workflow --issuer ...`).
  Para compilaciones de emisor en Linux x64 sin acceso en vivo al registro, proporciona un espejo sin conexión verificado mediante `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Verificación de subárbol web sin conexión y `sourceStamp` nativo:**
  `inspectReleaseArtifact` verifica tanto `subtree: { directory, manifestSha256, artifactSha256 }`
  para compilaciones web estáticas como `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`
  (`outputsSha256`) para artefactos nativos.
- **Adopción de SDK incorporado (vendored) y preparación para reversión:** incorpora una revisión limpia de Omnitron
  con `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>`
  y adóptala mediante `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`.
  Antes de cambiar un stack consumidor a una nueva versión de SDK en el registro, prepara su
  instantánea de reversión con `omnitron sdk registry --prepare <candidate> --previous <checkout> --check`.

### Grupos de activos estáticos inmutables {#immutable-static-asset-pools}

Para evitar `ChunkLoadError` cuando los usuarios mantienen pestañas abiertas entre despliegues del frontend, conserva los activos con hash anteriores en el grupo de activos inmutables del host en `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public`:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json
```

Cada solicitud declara el propietario `(project, stack, app)` y un manifiesto SHA-256 del directorio completo. La publicación rechaza colisiones de URL con bytes distintos, registra un manifiesto pendiente duradero para la recuperación tras fallos y sirve respuestas `404` genuinas con `Cache-Control: no-store` para los activos ausentes (nunca un respaldo HTML de SPA). Los scripts de despliegue del lado del servidor pueden usar `RemoteDeployer.carryPreviousBuildForward` (con ámbito de propietario), `immutableAssetsRoot(owner)` y `publishLocalAssets` de `@omnitron-dev/omnitron/operations`.

### Preparar un gateway mientras el sitio anterior atiende tráfico {#prepare-gateway}

Para un gateway directo, solicita la preparación durante la **primera** entrega de Files.
Desde un checkout de controlador compilado con una política de aplicación revisada, detente en la preparación para inspeccionar el resultado antes de realizar el cambio.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

La preparación verifica el árbol candidato mientras el sitio original permanece en vivo.
Una preparación existente conserva sus entradas originales. En la activación, la transición `preserve` comprueba la infraestructura en ejecución y los árboles de origen y destino revisados. Una vuelta atrás también comprueba la generación seleccionada.

Si la versión modifica un módulo OpenResty existente, ambos pares deben ser compatibles con `--stage-gateway-lua`. Inclúyelo junto con `--stage-direct-gateway` en la primera preparación. Solo puede cambiar un único archivo regular `lua/<name>.lua` con modo `0644` en el árbol montado. El directorio debe permanecer montado en modo de solo lectura en el mismo contenedor de gateway.

Durante la parada retenida, el destinatario verifica los bytes montados, prueba la configuración y permite una recarga tras la validación. Debe observar trabajadores de reemplazo estables bajo el mismo proceso maestro. Si falta una respuesta o los trabajadores divergen, conserva ambas compilaciones, el registro de parada y el diario del destinatario. Concilia la operación antes de realizar cualquier otra acción. No repitas la recarga.

Si una carga directa de gateway es rechazada antes de su publicación, la CLI receptora finaliza con `GATEWAY_UPLOAD_REFUSED` y conserva el diario del destinatario sin modificar el selector en vivo ni las aplicaciones en ejecución. Tanto el controlador como la CLI receptora pueden revisar un único reintento solo estático:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Omite `--stage-direct-gateway` y `--stage-gateway-lua` durante la revisión y el reintento; Xec recupera las entradas de preparación originales desde el diario de preparación. La revisión verifica la solicitud original, ambos árboles de aplicación instalados en el destinatario, el selector en vivo y la evidencia del rechazo (el protocolo 1 comprueba la única carga rechazada intacta que coincide en tamaño de archivo y SHA-256; el protocolo 2 verifica el sello de rechazo tipado). Reintentar prepara únicamente el árbol estático sin reinstalar aplicaciones, cambiar el selector ni recargar el gateway.

Para un stack local de árbol de trabajo con contenedores conservados, consulta [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) para revisar y atestiguar un cambio local `lua/*.lua` frente a los commits de Git y los archivos montados en vivo. Tras un arranque en frío en un stack local deshabilitado sin ningún monitor de infraestructura activo, primero revisa los contenedores retenidos con `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (que marca `coldGateway: true` y requiere un `--review <digest>` explícito para registrar `retainedGatewaySha256`), y después ejecuta `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`. Confirmar el gateway en frío mantiene las aplicaciones detenidas (`savedStart: null`, `launch: "separate-review-required"`) y no autoriza un lanzamiento, actualización de SDK, copia de seguridad ni migración de base de datos.

`omnitron fleet publish-assets` conserva por separado los activos públicos inmutables. Elige un ID de nodo o `--local` y proporciona `--request` con el propietario y los inventarios de origen fijados. El recibo informa de los archivos añadidos y reutilizados. Esto permite mantener disponibles los fragmentos (chunks) con hash antiguos para los navegadores durante una transición.

El protocolo de despliegue utiliza comandos receptores ocultos ejecutados como la cuenta de servicio inscrita con descriptores de archivo privados `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`, límite de 512 MiB) y comprobaciones de identidad del descriptor antes de la publicación:
`omnitron fleet verify-published` verifica ambos árboles de aplicación instalados y la evidencia del propietario, `omnitron fleet probe-static` comprueba la cuenta de servicio y el directorio de bloqueo privado, `omnitron fleet receive-static` transmite y valida el archivo por entrada estándar (stdin), `omnitron fleet review-static` inspecciona la evidencia del rechazo en modo de solo lectura, `omnitron fleet select-static` comprueba o cambia el selector directo y `omnitron fleet gateway-operation` gestiona una publicación aprobada. Ejecuta el flujo de trabajo de despliegue revisado en lugar de invocar manualmente estos trabajadores. Consulta la [guía de actualización del host](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/HOST-UPGRADES.md).

Para migraciones aditivas de PostgreSQL que requieran preparar una versión de retorno compatible con el mismo SDK (`xec recovery-handlers`), verificar programas históricos de migración del registro (`reviewRegistryCliRelease`) y coordinar un propietario de datos PostgreSQL inscrito (`xec migrate-release`), consulta [Migraciones aditivas revisadas de PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

### Verificar el siguiente inicio del daemon {#verify-daemon-startup}

Antes de una actualización controlada del daemon, Omnitron compara el inventario en servicio con la configuración que un daemon nuevo cargaría desde el disco. Las aplicaciones ausentes o las rutas de versión obsoletas fallan la comprobación previa antes de detener el daemon. El ejecutable real de Node de un daemon bifurcado (forked) se captura y se reutiliza para el reinicio controlado, sin cambiar el enlace global de Node del host. Las actualizaciones de systemd conservan la vinculación de tiempo de ejecución de la unidad capturada. Las comprobaciones de salud específicas de cada aplicación deben superarse tras la restauración.

Los nodos nuevos sin un entorno de ejecución usan por defecto Node 22.23.4. Los entornos de ejecución existentes no se reemplazan globalmente mediante un despliegue. Comprueba la compatibilidad de motor de la aplicación y utiliza una configuración de entorno de ejecución o de supervisor con ámbito explícito al actualizar un host que ejecute otro software.
