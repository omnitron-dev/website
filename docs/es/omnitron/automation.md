---
id: "es/omnitron/automation"
slug: "/es/docs/omnitron/automation"
title: "Automatización con Xec"
description: "Crea, revisa, ejecuta e inspecciona pipelines acotados de Xec a través de Console y la CLI."
locale: "es"
canonicalId: "omnitron/automation"
canonicalSha256: "441c5a8af56832b5"
---

# Automatización con Xec {#xec-automation}

Usa **Pipelines** en Console para crear una automatización, revisar su código fuente y sus objetivos, ejecutarla con parámetros e inspeccionar cada paso. Las definiciones pertenecen al daemon. Desde la versión 0.4.13, al seleccionar un proyecto o stack se muestran las definiciones cuyos pasos de publicación o despliegue apuntan a él. Las ejecuciones utilizan los objetivos capturados en el momento de la admisión. El espacio de trabajo de Omnitron incluye definiciones exclusivamente de shell y ejecuciones anteriores sin objetivos registrados. El backend verifica la autorización del operador en cada operación. La CLI llama al mismo servicio `OmnitronPipelines`. Omnitron gestiona la autoridad, el estado persistente de la ejecución y la presentación; `@xec-sh/ops` gestiona el grafo de ejecución, los reintentos y la cancelación; `@xec-sh/core` gestiona la ejecución de procesos locales y por SSH.

Este ejecutor está destinado a administradores de confianza. Un proceso hijo independiente evita que un script bloquee el bucle de eventos de JavaScript del daemon, pero **no** aísla en un sandbox su sistema de archivos, su red ni sus privilegios del sistema operativo. No entregues a un agente no confiable el socket del daemon local ni este ejecutor. Consulta el [diseño de integración de agentes](./agents.md).

En Omnitron 0.4.15, el editor de dependencias de Console te permite conectar pasos de un pipeline y revisar sus predecesores con el teclado. Guarda las mismas aristas `dependsOn` que lee la CLI, y el servidor valida el grafo antes de guardarlo. Los criterios de aceptación para operaciones adicionales de flujo de trabajo y esperas duraderas se encuentran en el [contrato de ejecución de flujos de trabajo](./workflow-runtime.md).

Para eventos de espacio en disco, umbrales, notificaciones locales y asignación de una tarea a un miembro de Studio, abre **Flows**. Un flujo puede solicitar revisión o iniciar un pipeline de solo publicación ya aprobado. [Flujos de eventos](./flows.md)

## Primera automatización {#first-automation}

Guarda esto como `inspect.json`, reemplazando el directorio de trabajo por un directorio de proyecto existente:

```json
{
  "name": "inspect-runtime",
  "description": "Inspect a runtime before planning a change",
  "steps": [
    {
      "name": "runtime",
      "kind": "xec",
      "cwd": "/srv/projects/example",
      "timeout": 30000,
      "run": "const label: string = String(params.label ?? 'runtime'); console.log(label); await $target`node --version`;"
    }
  ]
}
```

```bash
omnitron pipeline save inspect.json
omnitron pipeline list
omnitron pipeline run <pipeline-id> --params-file parameters.json
omnitron pipeline status <run-id> --output
omnitron pipeline status <run-id> --json
omnitron pipeline cancel <run-id>
```

`parameters.json` contiene un objeto JSON, por ejemplo `{"label":"candidate"}`. Mantén los archivos de parámetros privados fuera del control de versiones. Los valores de los parámetros viajan como datos y se representan como `[provided]` en el historial de ejecuciones. Esto no hace seguro imprimir o copiar un secreto de forma deliberada.

Cada comando de pipeline admite la bandera global `--json` o `OMNITRON_OUTPUT=json`. Las solicitudes exitosas emiten un objeto `{ok: true, data: ...}` por stdout; los errores de solicitud emiten `{ok: false, error: ...}` por stderr. Una consulta de estado para una ejecución fallida, cancelada o interrumpida aun así devuelve su registro, con código de salida 1.

Para actualizar una automatización existente sin reemplazar su identidad ni su historial de ejecuciones, revisa primero su definición y `revision` en `omnitron --json pipeline list`, y luego ejecuta:

```bash
omnitron pipeline save inspect.json --id <pipeline-id> --expected-revision <reviewed-sha256>
```

La actualización compara esa revisión dentro de una transacción de base de datos. Si otro editor modificó la definición, el guardado falla sin sobrescribir su trabajo. Console envía la revisión cargada cuando se abrió su editor y conserva tu borrador si ocurre un conflicto. Vuelve a abrir la definición actual y reconcilia ambas ediciones antes de guardar de nuevo. Usa identificadores (ID) cuando los nombres sean ambiguos.

## Solicitudes duraderas {#durable-requests}

**Disponible desde Omnitron 0.4.13.**
Actualiza el controlador y sus clientes conjuntamente antes de usar estos comandos.
Los nuevos clientes requieren `prepareRun` y `startRun`; no recurren
silenciosamente al endpoint de ejecución no idempotente de un daemon anterior.

```bash
omnitron pipeline run <pipeline-id> --prepare --run-id <uuid-v4> --params-file parameters.json --json
omnitron pipeline start <run-id> --expected-digest <review-digest> --params-file parameters.json
omnitron pipeline status <run-id> --json
```

Usa `omnitron pipeline start` para admitir una solicitud guardada. Genera y conserva el
UUID antes del envío. La preparación guarda una solicitud en
`awaiting-review`, vinculada a la revisión de la definición y a un compromiso privado con clave
sobre sus parámetros. No ejecuta ningún comando ni ocupa ningún worker. Lee
`review.digest` de ese registro, revisa la definición y luego inicia el mismo ID
con ese digest y los mismos parámetros. Los valores de los parámetros se suministran de nuevo;
no se copian en el registro de admisión. Otro administrador puede aprobarla;
el recibo distingue `triggeredBy` de `startedBy`.

Console utiliza la misma secuencia: **Ejecutar → Preparar solicitud → Ejecutar automatización**.
Al cerrar el diálogo se conserva la solicitud pendiente en el historial. Vuelve a abrirla con
**Revisar solicitud**, o cancélala sin iniciar trabajo. MCP expone las mismas
operaciones `pipeline.prepare`, `pipeline.start` y `pipeline.status`. Estas
siguen siendo herramientas administrativas, no un sandbox para agentes no confiables.

Una actualización condicional en la base de datos reclama una solicitud una sola vez. Si se pierde una respuesta, consulta
su ID o repite `start` con el mismo digest y los mismos parámetros. Un recibo completado
sigue siendo recuperable tras reiniciar el daemon. Repetir una solicitud con
otro pipeline, revisión o conjunto de parámetros se rechaza. Una definición editada
invalida una revisión no iniciada; prepara una nueva solicitud para la nueva definición.

Los proyectos de publicación registrados tienen un límite de dos ejecuciones dentro del límite de ocho ejecuciones
del daemon. Los pipelines de shell y TypeScript sin ámbito comparten un cupo separado de dos ejecuciones.
Una revisión en espera no ocupa ningún espacio, por lo que otro proyecto puede finalizar de forma independiente.
El rechazo por capacidad deja la solicitud original en espera de revisión; no
crea un comando de reemplazo ni encola silenciosamente una tarea sin límite.

## Continuar un grafo interrumpido {#continue-an-interrupted-graph}

La rama `main` de desarrollo conserva de forma privada la definición exacta admitida. Modificar la
automatización editable no cambia una ejecución existente. Después de una interrupción:

```bash
omnitron pipeline status <run-id> --json
omnitron pipeline reconcile <run-id> --json
omnitron pipeline resume <run-id> --expected-digest <recovery-digest> --params-file parameters.json
```

`omnitron pipeline reconcile` inspecciona la evidencia del receptor; `omnitron pipeline resume` continúa un punto de control revisado.
`recovery` enumera los pasos `completed`, `pending` y `blocked`. Lee su
`digest` actual antes de reanudar. Los pasos confirmados nunca se vuelven a ejecutar. Los pasos sin un
registro de envío persistido continúan en el grafo de Xec existente. Las operaciones iniciadas de shell,
TypeScript y entrada compilada con efectos desconocidos bloquean la continuación;
no existe una operación insegura de «forzar éxito». La reconciliación es de solo lectura en el
receptor y actualiza únicamente la evidencia local. Proporciona los parámetros originales;
el compromiso privado guardado rechaza valores distintos. Repetir la misma reanudación
devuelve su recibo existente. Un punto de control obsoleto se rechaza.

Console expone **Inspeccionar recibos remotos** y **Continuar pasos restantes** en
los detalles de la ejecución. MCP usa `pipeline.reconcile` y `pipeline.resume` con las mismas
comprobaciones de revisión y autoridad. Esta es una recuperación por límites de paso, no la reanudación a mitad de camino de
pilas de JavaScript o scripts arbitrarios. El historial de definiciones no congela
un directorio de trabajo arbitrario. Los pasos de publicación sellados conservan su verificación independiente de
carga útil. La deduplicación finaliza cuando se elimina el historial terminal.

## Reconciliar un despliegue remoto {#reconcile-a-remote-deployment}

Un paso de despliegue invoca el ciclo de vida habitual de stack de ProjectService, incluidas
sus comprobaciones de publicación, bloqueos y transporte de nodos. Obtén el digest del manifiesto de publicación
y una revisión de preservación desde el flujo de trabajo normal del stack antes de guardar este paso:

```json
{
  "name": "deploy-test",
  "kind": "deploy",
  "target": {
    "project": "sample",
    "stack": "test",
    "releaseId": "candidate",
    "manifestSha256": "<64-character-manifest-sha256>",
    "review": "<64-character-stack-preservation-review>"
  }
}
```

Reemplaza ambos marcadores de posición de digest por valores revisados. El objetivo debe ser un stack remoto
o de clúster. Las anulaciones de shell, entorno, directorio de trabajo y reintentos están
prohibidas: el despliegue nativo gestiona esa mecánica. Usa el editor JSON avanzado
o `pipeline save`; el editor visual conserva el objetivo.

Antes del envío, la ejecución persiste su conjunto esperado de nodo/aplicación/artefacto.
Tras una respuesta perdida, la reconciliación lee recibos **verified-launch** recientes
de cada réplica esperada. Comprueba las publicaciones de productor y consumidor, el manifiesto,
el artefacto, la evidencia del árbol instalado y el estado de la aplicación en vivo. Las réplicas faltantes,
las ubicaciones modificadas, las cargas útiles alteradas y los nodos inaccesibles permanecen sin confirmar.
La publicación seleccionada y los archivos en disco por sí solos no pueden confirmar un despliegue en ejecución.

Una observación coincidente tiene base `observed-target`: la publicación deseada se está
ejecutando ahora, pero esto no demuestra qué solicitud provocó su lanzamiento ni que los efectos
de negocio arbitrarios hayan tenido éxito. La reconciliación nunca redespliega. Una vez que cada recibo
coincide, revisa el nuevo digest de recuperación y continúa con los pasos dependientes. La cancelación
detiene los pasos posteriores y espera a que una operación nativa ya enviada se estabilice;
no revierte el despliegue. El envío de outbox entre controladores, la reconciliación de conectores
arbitrarios y los efectos de negocio exactly-once quedan fuera del alcance.

## Pasos y objetivos {#steps-and-targets}

| Campo | Significado |
| --- | --- |
| `name` | Clave única del grafo, de 1 a 80 letras, dígitos, `_`, `.` o `-` |
| `kind` | `shell` de forma predeterminada; `xec` para TypeScript; `release` para una entrada compilada fijada; `deploy` para un stack remoto revisado |
| `run` | Código shell o script TypeScript; ausente para pasos `release`/`deploy` |
| `target` | Release: proyecto, stack, aplicación, artefacto y entrada; deploy: proyecto, stack, ID de publicación, manifiesto y revisión de preservación |
| `args` | Solo para pasos `release`: cadenas de argumentos literales |
| `cwd` | Directorio de trabajo existente; las importaciones de módulos se resuelven en relación con él |
| `nodeId` | ID de nodo registrado; su omisión o `local` selecciona la máquina local |
| `dependsOn` | Nombres de los pasos que deben completarse primero |
| `timeout` | Plazo límite del paso en milisegundos; cinco minutos de forma predeterminada, máximo 24 horas |
| `retries` | Intentos adicionales, de 0 a 5; úsalo solo con operaciones repetibles |
| `env` | Entradas explícitas de entorno |
| `condition` | Una expresión pequeña de parámetros, como `params.enabled` o `params.stage == 'test'` |

Un script de Xec recibe `params`, `$` para comandos locales y `$target` para el objetivo seleccionado. TypeScript se ejecuta en un proceso hijo local; seleccionar un nodo remoto no traslada ese intérprete al nodo. Usa `$target` para comandos remotos. El servidor resuelve las credenciales SSH desde el registro de nodos y el almacén (vault) y requiere una clave de host de confianza. El navegador nunca recibe credenciales.

Los pasos de shell reciben los parámetros como JSON en `OMNITRON_PARAMS`. La sustitución en el código fuente `{{parameter}}` es rechazada. Las condiciones no compatibles y los disparadores cron/webhook se rechazan en lugar de ignorarse en silencio; esta versión admite disparadores manuales. Xec valida el grafo completo de dependencias antes de que se ejecute cualquier paso.

Desde Omnitron 0.3.5 con Xec Ops 0.11.4, los pasos de shell por SSH reciben su entorno declarado y `OMNITRON_PARAMS`. Los callbacks locales aún pueden leer el entorno del controlador. Configura las credenciales y rutas en el nodo que las posee.

## Ejecutar una versión fijada {#execute-a-pinned-release}

Use `kind: 'release'` cuando una operación deba ejecutar un miembro compilado de una versión de aplicación instalada. La definición fija un artefacto productor y una entrada relativa al paquete. Omnitron verifica la instalación seleccionada y utiliza el Node del propietario de ejecución residente a través del ejecutor de Xec existente. La definición no contiene ninguna ruta de instalación física ni ruta del intérprete.

Un llamador que se ejecuta en su entrada de lanzamiento compilada y registrada puede obtener la identidad del productor a través de la API pública de tiempo de ejecución:

```ts
import { verifyInstalledRuntime } from '@omnitron-dev/omnitron/runtime';
import type { PipelineDef } from '@omnitron-dev/omnitron/dto/services';

const runtime = await verifyInstalledRuntime(new URL(import.meta.url));
if (runtime.state !== 'verified') throw Error(runtime.reason);
const definition: PipelineDef = {
  name: 'publish-results',
  steps: [{
    name: 'publish',
    kind: 'release',
    target: {
      project: 'sample', stack: 'tools', app: 'publisher',
      artifact: runtime.producer,
      entry: 'dist/publish.js',
    },
    cwd: '/srv/sample-output',
    args: ['--checked'],
    timeout: 180000,
    retries: 0,
  }],
};
```

`artifact` registra `releaseId`, `manifestSha256`, `artifactSha256`, `producerApp`, `projectCommit` y `frameworkCommit`. Un artefacto importado conserva su productor; la ejecución registra la versión consumidora seleccionada por separado. La entrada debe ser un miembro JavaScript compilado físico de la misma clausura verificada. Los argumentos son elementos literales de array; los parámetros permanecen como JSON en `OMNITRON_PARAMS`.

Prepare y seleccione la versión mediante el ciclo de vida ordinario de la pila antes de admitir el pipeline. La admisión vuelve a comprobar la instalación, la identidad de origen, la versión seleccionada, la declaración, el entorno y el enlace al propietario nativo antes de cada intento. No instala ni prepara un artefacto faltante, no aprovisiona infraestructura, no cambia la selección de versión ni inicia la aplicación. Este contrato admite pilas locales con propietarios independientes; se rechazan los objetivos de versión remotos. Mantiene al propietario admitido durante la ejecución. La verificación completa repetida puede ser costosa para clausuras grandes.

Utilice los comandos ordinarios de guardado y ejecución del pipeline o el editor JSON avanzado de Console. Al guardar se conservan el objetivo y los argumentos. Cambiar el propietario puede cambiar la instalación física verificada sin cambiar la definición lógica, el ID ni el historial; seleccionar un productor diferente requiere una actualización explícita revisada. Los detalles de la ejecución muestran por cada intento el artefacto, el árbol instalado, el ejecutable, el objetivo, el tiempo de vida del propietario nativo, el ID de proceso y la huella digital del entorno. Los valores del entorno no se copian en esa evidencia.

El paso de versión no puede establecer `PATH`, `NODE_OPTIONS` ni `NODE_PATH`. La aplicación verificada proporciona sus opciones de Node únicamente de recursos. Se rechazan los controles del cargador `LD_*` y `DYLD_*` heredados o declarados; las rutas de bibliotecas de Linux se derivan únicamente de la clausura verificada. `cwd` debe ser un directorio físico absoluto, y la salida de la aplicación debe ubicarse fuera de la instalación inmutable.

## Revisión y autoridad {#review-and-authority}

Cada método público del pipeline requiere `admin`. La invocación revalida la sesión humana, incluido el rol actual de su cuenta. Las mutaciones sensibles deben escribir una intención de auditoría antes de surtir efecto; un fallo al escribir la auditoría deniega la operación. El socket Unix exclusivo para el propietario sigue siendo una interfaz administrativa autorizada por el sistema operativo.

La revisión de la ejecución muestra el código fuente, el nombre y el ID del objetivo, el directorio de trabajo, las dependencias, los reintentos, la condición y el entorno. Expanda cada paso antes de admitirlo.

La definición lleva una `revision` SHA-256. Console envía la revisión mostrada para su revisión; la CLI obtiene la definición seleccionada inmediatamente antes de la admisión. Los llamadores directos de RPC y MCP deben proporcionar `expectedRevision` tanto para la ejecución como para las actualizaciones. Si el código fuente, los objetivos, el entorno u otros campos almacenados de la definición cambiaron, la admisión falla antes de insertar una ejecución. Esto es control de concurrencia optimista, no un flujo de trabajo de aprobación independiente entre varias personas.

El historial por paso registra un resumen criptográfico de la definición admitida, el ID del objetivo, el actor, los intentos, los tiempos, el resultado y stdout/stderr acotados. Las nuevas admisiones conservan de forma privada la definición serializada para la recuperación en los límites de paso. No archivan directorios de trabajo arbitrarios ni resuelven efectos externos desconocidos.

## Actualización de integraciones existentes {#upgrading-existing-integrations}

Revise las definiciones guardadas y sus llamadores al actualizar el contrato del pipeline:

- Los nombres de los pasos son identificadores estables de 1 a 80 letras, dígitos, guiones bajos, puntos o guiones. Actualice las referencias de dependencia al renombrar un paso.
- Los llamadores directos de RPC obtienen la definición y envían su `revision` como `expectedRevision`. Antes de actualizar, exija `conditionalUpdates: true` en esa respuesta; los demonios anteriores ignoran los campos adicionales de la solicitud y no pueden hacer cumplir una precondición de actualización. Un operador recurrente debe fijar la revisión revisada y detener el despacho tras un conflicto hasta que el operador revise el cambio; no debe aceptar automáticamente una definición más reciente.
- Reemplace la interpolación de código fuente por parámetros de datos y elimine los descriptores de disparadores no admitidos. Los planificadores externos existentes pueden seguir despachando ejecuciones manuales.
- Las nuevas integraciones vinculadas a versiones utilizan `kind: 'release'` y una identidad de artefacto productor. El propietario resuelve el ejecutable físico. Las definiciones de shell existentes que comparan rutas absolutas o valores de `PATH` generados necesitan un llamador revisado por separado y una actualización condicional explícita de la definición; este contrato del marco de trabajo no las reescribe automáticamente.

Valide las definiciones actualizadas antes de habilitar el despacho recurrente. Volver a registrar una definición es independiente de ejecutar sus pasos de despliegue o publicación.

Una aplicación recurrente fijada no fija automáticamente los programas lanzados por pasos de shell. Empaquete los puntos de entrada de ejecución única junto con la aplicación y use un objetivo de versión para esos miembros compilados. Mantenga separados los directorios de datos mutables. El despachador debe exigir el objetivo, los argumentos, el entorno y la revisión revisados. Pasar a otro productor requiere una actualización condicional explícita de la definición; no debe aceptar silenciosamente un pipeline modificado ni compilar un auxiliar desde una copia de trabajo de desarrollo durante una ejecución en producción.

## Progreso y fallos {#progress-and-failure}

Console muestra los estados individuales de cada paso, el tiempo transcurrido, el recuento de intentos, los códigos de salida y la salida. Abra una ejecución para ver los detalles; la tabla de historial obtiene resúmenes sin descargar la salida de cada ejecución. Una actualización fallida se muestra como datos obsoletos. En ventanas estrechas, los detalles utilizan todo el área de visualización y el código o la salida largos permanecen dentro de su área de desplazamiento.

`omnitron pipeline cancel <run-id>` primero registra `cancelling`, envía una señal al trabajo activo y espera a que el ejecutor finalice antes de devolver un estado terminal. Los pasos dependientes no se inician después de la cancelación. Un reinicio del demonio marca las ejecuciones sin finalizar como `interrupted`; nunca vuelve a reproducir operaciones automáticamente. Inspeccione los efectos externos antes de reintentar una ejecución interrumpida.

Los intentos de versión conservan evidencia de ejecución `prepared`, `started`, `completed` o `unconfirmed`. Si la ejecución comenzó pero su enlace o finalización duradera no pueden confirmarse, el intento queda como `unconfirmed` y se rechazan los reintentos automáticos. La recuperación marca los intentos sin finalizar en estado `prepared` o `started` como `unconfirmed`, mientras conserva los intentos completados. La ausencia de confirmación de inicio del proceso no demuestra que no se haya producido ningún efecto. Inspeccione los efectos antes de volver a ejecutar de forma explícita. La prueba del propietario es una observación, no un arrendamiento de proceso del sistema operativo ni una promesa de ejecución exactamente una vez.

Los grupos de procesos locales y los canales SSH de Xec participan en la cancelación. Un comando que desvincula deliberadamente un proceso remoto puede sobrevivir a su canal SSH; el cierre del canal no es prueba de que todos los efectos secundarios remotos se hayan detenido. Utilice trabajos gestionados de Omnitron o un playbook explícitamente reversible para servicios de larga duración.

## Propiedad de SSH y efectos inciertos {#ssh-ownership-and-uncertain-effects}

Omnitron es propietario de la autorización, las identidades de nodos de confianza, el estado duradero de las operaciones, la auditoría y la presentación. Xec es propietario de la autenticación SSH, la verificación de hosts, la reutilización de conexiones, los canales, SFTP, el reenvío y la cancelación. Las aplicaciones deben utilizar la API y los tipos públicos de Xec en lugar de importar su biblioteca de transporte o agregar un grupo de conexiones paralelo.

Xec 0.12 distingue `outcome-unknown` de un fallo de comando conocido: perder una respuesta después del despacho no demuestra si una operación se ejecutó o no. El límite de ejecución rechaza la reproducción automática y expone `recoverable: false`. Inspeccione el efecto remoto o concilie un recibo de operación antes de un reintento explícito. Una interrupción de SFTP puede dejar un destino parcial; los auxiliares de carga y descarga no son transacciones atómicas de despliegue. El modelo duradero de operaciones de Omnitron debe conservar esa distinción tanto en la CLI como en Console.

La [lista de verificación de lanzamiento](./release-readiness.md) distingue este candidato de código fuente verificado del comportamiento instalado en la flota. La publicación de dependencias y la activación coordinada siguen siendo pasos separados. Las aplicaciones existentes no necesitan una dependencia directa del transporte SSH.

## Límites de recursos {#resource-bounds}

| Recurso | Límite |
| --- | --- |
| Pasos por definición | 32 |
| Ejecuciones activas por demonio | 8 |
| Pasos concurrentes por ejecución | 4 |
| Código fuente por paso | 128 KiB |
| Parámetros | 64 valores JSON escalares, 16 KiB en total |
| stdout/stderr retenidos | 32 KiB por flujo y paso |
| Solicitud de historial | Como máximo 200 resúmenes |

La persistencia de la salida se regula y se espera de forma asíncrona, aplicando contrapresión en lugar de iniciar escrituras ilimitadas en la base de datos. El flujo SSH de Xec respeta la contrapresión de escritura y evita una segunda captura ilimitada. El historial informa explícitamente del truncamiento. Los valores conocidos de parámetros y credenciales y los bloques de claves privadas se censuran; la censura se realiza con el mejor esfuerzo y no sustituye al aislamiento de secretos.

El demonio expone contadores de ejecución con etiquetas acotadas e histogramas de duración a través de la ruta de métricas existente de Titan. El código, los parámetros de usuario y los ID de ejecución no son etiquetas de métricas. Consulte [Observabilidad](./observability.md) para consultar señales y [Acceso a Console](./access.md) para conocer los permisos efectivos.
