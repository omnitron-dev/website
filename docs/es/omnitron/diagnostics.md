---
id: "es/omnitron/diagnostics"
slug: "/es/docs/omnitron/diagnostics"
title: "Diagnósticos operativos"
description: "Interpreta un hallazgo de diagnóstico, rastrea su evidencia y verifica la recuperación en la CLI o en Console."
locale: "es"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "3325f5d51a32fb31"
---

# Diagnósticos operativos {#operational-diagnostics}

Un diagnóstico debe indicar qué falló, qué se observó y qué puede restablecer el
servicio. Omnitron usa el mismo contrato de hallazgos en comandos, salud en
tiempo de ejecución y adaptadores de notificación. La captura no significa
recuperación, y la aceptación por parte del bróker no significa que una persona
haya recibido un mensaje.

`doctor` comprueba el esquema completo de la base de datos interna, incluida la
tabla `metrics_samples` de Titan. La comprobación de tipos habitual de las
pruebas verifica que la lista de tablas requeridas cubra tanto las tablas
heredadas de los módulos como las tablas propias de Omnitron. Una tabla de
métricas ausente es un hallazgo de base de datos, no un gráfico vacío saludable.

## Investigar un fallo {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

Los diagnósticos de nodo de Console muestran los mismos indicadores de salud que
la CLI. El indicador `runtime-diagnostics` conserva los fallos en tiempo de
ejecución sin resolver. Expande **Evidencia y recuperación** para ver las causas,
los recuentos de ocurrencias y los siguientes pasos; el enlace al registro
conserva el nodo seleccionado. Al cambiar de nodo se borran de inmediato las
lecturas del nodo anterior. El cuadro de diálogo muestra un estado de carga hasta
que el nodo seleccionado responde, y una solicitud más antigua no puede
sobrescribir una comprobación más reciente.

| Límite del fallo | Evidencia y respuesta |
| --- | --- |
| Proceso de la aplicación | Titan clasifica los errores operativos y controla el apagado; Omnitron supervisa el estado del proceso y captura los registros |
| Proceso del demonio | Los rechazos no manejados, las excepciones no capturadas y los fallos de arranque producen diagnósticos estructurados y censurados |
| Tareas programadas | La limpieza de sesiones, las métricas, la evaluación de alertas, el latido de la flota, la rotación de registros y la replicación conservan el estado de fallo hasta una ejecución exitosa |
| Dependencias de arranque | Las migraciones fallidas, el registro faltante del planificador, la telemetría, las trazas y la elección de líder permanecen visibles en la salud |
| Base de datos | El rechazo de consultas, las causas anidadas, los códigos del controlador, los fallos de transacción/reversión y la integridad de las migraciones siguen siendo distinguibles |
| Observadores de eventos | Los fallos asíncronos regulares y con comodines llegan al llamador; los fallos del observador del ciclo de vida de notificaciones degradan la salud sin reenviar mensajes ya entregados |
| Entrega de alertas | La bandeja de salida de alertas existente conserva las transiciones pendientes y registra los fallos de entrega, incluidos los consumidores ausentes |
| Transporte de notificaciones | El adaptador de diagnóstico distingue entre en cola, duplicado, consumidor no disponible y publicación fallida |

La salud en tiempo de ejecución es una proyección acotada de este proceso del
demonio, no un segundo almacén persistente de eventos. Conserva como máximo 100
códigos de diagnóstico activos y cuenta las repeticiones. El registro del demonio
es el registro persistente. Los registros desalojados se notifican como pérdida
de cobertura de la proyección; reiniciar borra el estado local del proceso, no el
registro. Los fallos no manejados no se declaran recuperados automáticamente.
Las tareas periódicas limpian su propio hallazgo solo después de su siguiente
ejecución exitosa.

El límite de emergencia de stderr utiliza escrituras síncronas nativas. Un disco
lleno, una tubería cerrada o un descriptor no escribible no pueden emitir un
error de flujo no manejado y terminar al propietario mientras informa de otro
fallo. Las escrituras fallidas conservan su recuento, el último error y la marca
de tiempo en la salud de `runtime-diagnostics`, incluso después de que se
resuelva el hallazgo original. Estos registros permanecen en memoria acotada;
un almacenamiento no disponible implica que no se guardan de forma durable. El
siguiente intento de salida exitoso borra el error de salida actual, mientras
que el recuento de fallos permanece. La salud del sumidero del registrador de
Titan y el diario de registros durable informan de sus propios fallos asíncronos
y confirmaciones de commit; aceptar una llamada de registro no demuestra
persistencia.

El monitor de procesos observa las excepciones sin reemplazar la política de
apagado de Titan. Una excepción fatal no se vuelve segura por registrarla. Un
estado saludable tampoco demuestra la corrección de la aplicación: registra
comprobaciones de salud de dominio y supervisa su cobertura. Los demonios
anteriores sin el indicador de tiempo de ejecución aparecen como cobertura no
examinada en `doctor`.

## Un host en ejecución con un disco fallido {#host-storage-health}

*Disponible a partir de Omnitron 0.4.15.*

Un servidor puede seguir respondiendo solicitudes después de perder un lado de un espejo de dos discos. El disco restante atiende lecturas y escrituras, pero otro fallo puede dejar la matriz fuera de línea. Un gráfico de espacio libre o una comprobación de salud de la aplicación exitosa no pueden indicar cuántas copias de los datos quedan.

Cada demonio de Linux lee su propio inventario de almacenamiento del kernel en cada intervalo de supervisión. La regla integrada **Almacenamiento de Linux degradado** abre una alerta crítica en el primer fallo confirmado. Para un espejo RAID1, estas tres observaciones pueden aparecer en el mismo incidente.

| Observación del kernel | Interpretación del operador |
| --- | --- |
| `md0` informa `degraded=1` y uno de dos miembros sincronizado | El espejo ha perdido redundancia. |
| `nvme1` informa `state=dead` | Linux ya no puede usar ese controlador. |
| `nvme1n1` informa `sectors=0` | El espacio de nombres no expone actualmente capacidad utilizable. |

Abre **Alertas** para identificar el nodo que informa. Con acceso de lectura del sistema, **Inspeccionar almacenamiento** te lleva directamente a la pestaña **Almacenamiento** de ese host. Usa `omnitron --json system --node <node-id>` para obtener los mismos datos a través de la malla autenticada. Un fallo del kernel identifica los dispositivos afectados. Un técnico de hardware puede usar esas observaciones para distinguir una unidad fallida de problemas con la ranura, el controlador o la fuente de alimentación.

Las muestras repetidas actualizan el mismo incidente. Un nodo desconectado, un dispositivo ilegible o un espejo que aún se está reconstruyendo no pueden confirmar la recuperación. Una vez que el demonio observa la restauración de los dispositivos afectados o de sus espejos asociados, registra una transición de resolución. El demonio de origen entrega las transiciones críticas a través de su sumidero de alertas configurado. El controlador muestra el incidente cuando el nodo se sincroniza. Actualiza primero el controlador y después los nodos supervisados. Los demonios anteriores pueden informar del espacio libre sin informar de la salud del hardware.

## Procesos, salud y requisitos previos de inicio {#process-health-and-start-prerequisites}

`stack list`, `stack status` y Console muestran el ciclo de vida del proceso por
separado de la salud de la aplicación. **En ejecución** significa que los
procesos esperados se observaron en línea; no demuestra que sus comprobaciones
de dominio hayan pasado. **Saludable**, **Advertencia de salud**,
**No saludable** y **Salud desconocida** describen esas comprobaciones. Una
aplicación detenida deliberadamente tiene una salud **Sin ejecutar**, en lugar
de un fallo de sonda inventado.

El detalle del stack conserva la aplicación, el nodo físico y las comprobaciones
fallidas o con advertencia. Una réplica saludable no puede ocultar una réplica
no observada en otro nodo. Las mediciones faltantes y las lecturas fallidas del
propietario o del nodo permanecen como desconocidas. Los lectores locales
concurrentes del stack comparten una observación del propietario, y un proceso
reemplazado durante esa lectura no puede heredar la salud del proceso anterior.
La CLI y Console usan la misma lectura.

**Requisitos previos de inicio** (`stack diagnose`) es una comprobación previa
independiente y de solo lectura: explica qué requeriría o cambiaría el inicio.
No inicia aplicaciones y no puede establecer la salud de un lanzamiento futuro.

## Propiedad de infraestructura del stack {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` y el diagnóstico de stack de Console
inspeccionan la autoridad de aprovisionamiento antes de comprobar los servicios
inferidos. Para la propiedad de infraestructura `controller` y `external`,
**Propiedad de la infraestructura** explica quién posee el aprovisionamiento y
las migraciones, y **Conexiones de la aplicación** permanece en **desconocido**
hasta que la accesibilidad del endpoint, las credenciales y el esquema se hayan
comprobado realmente. El nodo no crea bases de datos ni contenedores sustitutos
para poner esa lectura en verde. Las declaraciones de infraestructura en
conflicto o un enlace de origen de controlador ausente bloquean el diagnóstico
con un motivo de configuración. Consulta
[propiedad de la infraestructura](./infrastructure.md#infrastructure-ownership).

## Conexión RPC y replicación {#rpc-connection-and-replication}

Ejecuta `omnitron node check <id>` o abre **Nodos → Diagnósticos**. Ambos
utilizan la misma lectura de conexión. Una aplicación en ejecución, una máquina
accesible por SSH y una sesión RPC autenticada operativa son observaciones
independientes.

Las vistas de stack y lanzamiento informan **Inventario observado** o
**Inventario no disponible**. Esto último significa que el controlador no pudo
leer la propiedad de la aplicación; no demuestra que el host o el transporte
estén fuera de línea. La topología conserva ese nodo como **desconocido**, y
`stack status` informa de su inventario como **no observado**. Usa los
diagnósticos del nodo para distinguir un fallo de conexión de un propietario de
proceso no disponible; la replicación puede permanecer activa mientras el
inventario de la aplicación no esté disponible.

| Observación | Significado y siguiente paso |
| --- | --- |
| Conectado directamente / mediante SSH | Latido RPC reciente y una credencial de servicio verificada; comprueba la replicación por separado |
| Abriendo / autenticando | El establecimiento de la conexión está en curso |
| Desconectado / reintentando | Lee el error de transporte, el error de limpieza, la hora del siguiente reintento y el número de intento |
| Latido obsoleto | Se desconoce la accesibilidad actual; un ping antiguo exitoso no es salud actual |
| Poniéndose al día | La entrega está activa, pero la entrada pendiente más antigua tiene al menos 60 segundos |
| Entrega activa, antigüedad no disponible | Un nodo anterior informa de confirmaciones, pero no puede demostrar la antigüedad de la cola; actualízalo para verificar el retraso |
| Replicación atrasada | Hay entradas esperando y no ha llegado ninguna confirmación en 60 segundos |
| Replicación fallando | Inspecciona el error de lectura, ingesta o confirmación notificado; las entradas en cola permanecen pendientes |
| Replicación desconocida | No hay ninguna conexión autenticada reciente ni lectura de replicación fresca disponible |

El maestro normalmente extrae cada 15 segundos. **Sincronizado** significa una
cola vacía. **Al día** requiere tanto una confirmación reciente como que la
entrada pendiente más antigua tenga menos de 60 segundos. Una confirmación
reciente por sí sola no puede demostrarlo: un gran retraso antiguo aún puede
estar poniéndose al día. Los nodos anteriores sin evidencia de antigüedad de
cola muestran **entrega activa, antigüedad de cola no disponible**, en lugar de
un estado de sincronización en verde. El detalle del diagnóstico incluye
`oldestPendingAgeMs`, `lastSyncAgeMs` local del nodo (para evitar desfases de
reloj) y `deliveryRatePerSecond` en una ventana móvil de 60 segundos, incluido
el tiempo de inactividad. Solo contribuyen las filas recién confirmadas; las
confirmaciones duplicadas no actualizan el progreso. Los fallos de lectura de la
base de datos se propagan como no disponibles, nunca como una cola vacía. El
campo heredado `connected` del esclavo representa su canal push opcional y no es
evidencia sobre la replicación dirigida por el maestro. Una solicitud de estado
fallida se muestra como **no disponible**, con su motivo.

El retransmisor de telemetría opcional tiene su propia observación explícita. Un
controlador que usa un agregador de base de datos local informa **base de datos
local** sin requerir un transporte remoto. Un retransmisor detenido, un destino
faltante, un fallo de transporte o entradas descartadas permanecen visibles. Los
trabajadores informan **no aplicable** porque sus registros y métricas utilizan
la bandeja de salida de replicación durable; inspecciona arriba su evidencia de
confirmación. Esta es una respuesta explícita del nodo, nunca una inferencia a
partir de un error de servicio ausente. Los nodos anteriores sin este contrato,
los fallos de autenticación y las lecturas fallidas permanecen como
**no disponibles** con un motivo, sin contadores fabricados de pérdida cero.

Los eventos de desconexión de Netron y los fallos de latido activan la
reconexión con espera progresiva de 5 segundos a 2 minutos. La limpieza del par y
del túnel SSH se ejecuta de forma independiente y tiene un plazo combinado de
cinco segundos, de modo que un cierre atascado no pueda deshabilitar los
reintentos. Una conexión de reemplazo vuelve a autenticarse. `authenticated`
pasa a ser true solo después de que ese par acepte la credencial de servicio y
se restablece al desconectarse. Las respuestas del par anterior no pueden
sobrescribir su estado ni confirmar trabajo nuevo. Las operaciones RPC no se
reproducen implícitamente; solo las operaciones explícitamente reintentables e
idempotentes optan por el reintento.

`OmnitronNodes.getMeshStatus()` incluye `lastHeartbeat`, `lastError`,
`reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`,
`lastSyncStatusError`, `lastPullError` y `lastPullAt`. Estas marcas de tiempo
describen observaciones, no garantías entre sondeos. Console actualiza un cuadro
de diálogo de diagnóstico abierto cada cinco segundos y pausa las solicitudes
mientras está oculto u ocupado.

## Servicios clásicos y trabajo completado {#classic-services-and-completed-work}

Las aplicaciones iniciadas mediante `script` declaran `readiness` en su entrada
del ecosistema. Sin ella permanecen en estado `degraded` con `readiness_not_configured`:
`online` por sí solo no determina la preparación. Las aplicaciones con bootstrap nativo usan
`hooks.onHealthCheck`; las sondas HTTP opcionales pueden complementar ese veredicto.

```typescript
{
  name: 'service',
  script: './service.mjs',
  readiness: {
    intervalMs: 5_000,
    timeoutMs: 3_000,
    probes: [{
      name: 'service HTTP', type: 'http',
      url: 'http://127.0.0.1:4720/health',
      expect: { status: 'ok', revision: expectedRevision },
    }],
  },
}
```

Una sonda HTTP requiere el estado esperado (200 por defecto), rechaza las redirecciones
y, opcionalmente, compara campos JSON exactos de nivel superior. Esto verifica un contrato
declarado, no todas las operaciones de negocio. Usa `/` sin `expect` para un frontend;
usa campos de dominio para un servicio. Las respuestas están limitadas a 64 KiB; los diagnósticos
nunca incluyen cuerpos de respuesta ni cadenas de consulta de URL. Se rechazan las credenciales en la URL.

Para un worker clásico en segundo plano, declara una sonda `heartbeat`:

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

Informa **después de completar trabajo real**, no mediante un temporizador independiente de ese trabajo:

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

Los fallos deben publicar `unhealthy` con comprobaciones fallidas con nombre y una pista de recuperación.
Un informe inicial en estado `degraded` puede explicar que el primer ciclo aún está pendiente.
Espera cada escritura con `await`; el helper reemplaza atómicamente un archivo con modo 0600. No realiza ninguna operación
fuera del supervisor cuando no hay una ruta de informe configurada. No existe un heartbeat saludable
automático. Establece el límite de vigencia para cubrir el trabajo real más su intervalo normal
de inactividad; un informe ausente, obsoleto, malformado o con fecha futura hace que falle la preparación.

Omnitron pasa `OMNITRON_HEALTH_FILE` (resuelto respecto al `cwd` de la aplicación)
y un `OMNITRON_RUN_ID` nuevo a cada lanzamiento clásico. Los wrappers deben heredar estas
variables. Se rechaza un informe de un lanzamiento anterior. Otros lenguajes pueden
publicar atómicamente el mismo contrato JSON en UTF-8:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` es la hora Unix en milisegundos al finalizar; usa la hora real,
no este ejemplo. Los informes aceptan entre 1 y 32 comprobaciones con nombre y como máximo 64 KiB. Se rechazan
los enlaces simbólicos y los archivos especiales. Un fallo general no puede ocultarse mediante comprobaciones
superadas. Los workers con bootstrap usan el hook de salud de Titan en lugar de archivos de heartbeat.

Las mediciones se realizan bajo demanda por parte de los lectores de salud. Las lecturas concurrentes comparten una
sonda; los resultados se almacenan en caché durante `intervalMs` (5 segundos por defecto). Un cambio de
configuración o un nuevo lanzamiento invalida esa caché. Las transiciones de estado generan
eventos de registro del daemon `application.readiness.changed`. El comando `health` de la CLI, las sondas
`health-check` declaradas y la Console usan estas mismas mediciones. Después de añadir una
declaración de heartbeat, reinicia su worker para recibir las variables del canal.

### Versiones inmutables {#immutable-releases}

Un operador puede añadir preparación HTTP sin editar una versión instalada. En el archivo
`~/.omnitron/config.json` del nodo, `applicationReadiness` asigna nombres exactos calificados de aplicación
al mismo contrato de sonda. Por ejemplo:

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

Fusiona este campo en la configuración existente del daemon; no reemplaces otros
ajustes. Un reinicio controlado del daemon lo activa. Se rechazan los comodines y la inyección
de heartbeat. Esto actúa como respaldo cuando la aplicación no tiene una declaración de
preparación; una declaración propia de la aplicación tiene prioridad. La salud nativa del
dominio siempre se conserva. Una nueva versión de la aplicación debe declarar su propio
contrato, permitiendo retirar este respaldo del operador durante un despliegue normal.

## Estado de los contenedores e intención del stack {#container-state-and-stack-intent}

El indicador de Docker lee Docker y el registro de stacks locales. Los contenedores de un
stack local habilitado o en ejecución son obligatorios: los contenedores ausentes o detenidos hacen que falle
la salud. Los healthchecks en estado unhealthy o starting siguen siendo visibles. Un contenedor detenido limpiamente
de un stack local deshabilitado conocido se notifica como intencionadamente inactivo;
su antiguo healthcheck fallido no se trata como un fallo actual. Esto nunca
inicia, elimina ni vuelve a crear contenedores. Un contenedor detenido omitido del
**inventario actual del reconciliador** de su stack activo se notifica como retirado. Un nombre de
stack coincidente por sí solo no puede demostrar el retiro. Un contenedor retirado que sigue en ejecución
permanece como advertencia, y los contenedores obligatorios ausentes siguen fallando.

La propiedad desconocida es una advertencia, no una prueba de que un contenedor sea innecesario.
La configuración no cargada, los stacks no registrados y las lecturas fallidas del estado deseado permanecen
explícitos. Inspecciona la configuración del proyecto, el inicio del stack y los registros del contenedor antes
de cambiar la intención. La indisponibilidad de Docker hace que falle el indicador incluso cuando un estado en caché
del reconciliador indicaba preparación. Se conservan todos los motivos de fallo simultáneos.

## Preparación del dominio {#domain-readiness}

El estado del proceso y la preparación responden a preguntas diferentes. `online` significa que el
proceso supervisado está en ejecución. Un worker con un bucle de eventos operativo puede seguir siendo
incapaz de confirmar datos o completar su operación de negocio.

Implementa `hooks.onHealthCheck(app)` en el bootstrap y devuelve el contrato público
`AppHealthAnswer`:

```typescript
import type { AppHealthAnswer } from '@omnitron-dev/omnitron';

const report: AppHealthAnswer = {
  status: 'unhealthy',
  checks: [{
    name: 'ingestion',
    status: 'fail',
    message: 'source_stale: no committed observations in the required window. Check collector errors and queue write capacity.',
  }],
};
```

Nombra la dependencia o el flujo que ha fallado. Incluye el código de error estable, la condición
observada, el efecto sobre el servicio y la siguiente comprobación útil. Devuélvelos en
`checks[].message`; un objeto `details` privado no se reenvía como comprobaciones
de diagnóstico. El daemon antepone los nombres de aplicación/proceso y lleva los mismos
mensajes a `omnitron health <app>` y a la vista de salud de la aplicación en la Console.

- Comprueba el trabajo exitoso y su vigencia, no solo la conectividad. Redis puede responder
  `PING` mientras rechaza escrituras por OOM; un recopilador puede recibir eventos sin
  confirmar ninguno de ellos.
- Da cuenta de cada flujo obligatorio. Los resultados ausentes, los ciclos obsoletos y las respuestas
  ilegibles no deben pasar a saludable mediante una lista vacía o un estado por defecto.
- Conserva el veredicto de fallo de un worker al adaptar una estructura de salud anterior. No lo
  promociones porque el adaptador no pueda identificar la causa.
- Registra las transiciones de fallo y recuperación con el logger estructurado de Titan. Incluye
  la identidad del recurso y la evidencia, suprime las consultas saludables sin cambios y evita
  secretos y cargas útiles de solicitudes sin procesar.
- Restaura la salud solo después de que el trabajo requerido tenga éxito. Reconectar una fuente
  puede dejar una ventana de datos incompleta durante varios minutos; mantén esa explicación
  hasta que la ventana sea utilizable. No borres la evidencia de fallos ni inventes datos faltantes.

Para experimentos registrados, coloca los adaptadores de diagnóstico fuera de los artefactos inmutables
del worker. Verifica los artefactos fijados antes y después de la activación, y reinicia
únicamente el worker afectado. La recuperación operativa no debe crear silenciosamente una nueva
implementación bajo una identidad de experimento existente.

## Supervisar el mantenimiento con el mismo contrato de salud {#supervise-maintenance-with-the-same-health-contract}

Declara el mantenimiento de la infraestructura como una aplicación del ecosistema cuando necesite un
ciclo de vida independiente. Usa Titan Scheduler para los intervalos, la prevención de solapamientos y
el apagado. Devuelve comprobaciones con nombre mediante `onHealthCheck`, de modo que la CLI y la Console
informen la misma política, el último intento completado, la capacidad de la dependencia y la acción
de recuperación. Un tick del planificador por sí solo no demuestra que su operación haya tenido éxito.

Para una canalización de flujos duradera, una política de limpieza segura necesita tanto un límite de antigüedad
como la confirmación por parte de cada grupo de consumidores. Inspecciona las posiciones de los grupos y las entradas
pendientes de forma atómica con la eliminación; un límite calculado por una observación previa
puede haber quedado obsoleto. Rechaza la limpieza cuando falte el consumidor de diario obligatorio.
Limita el trabajo por ciclo y reintenta recalculando el límite tras una respuesta perdida.
Configura por defecto un componente de mantenimiento reutilizable en modo de observación; haz que la eliminación
activa sea una política de despliegue explícita.

La recuperación de capacidad debe seguir siendo posible cuando se rechazan las escrituras normales. Por
ejemplo, el recorte de flujo en línea adjunto a `XADD` no puede liberar memoria cuando Redis
rechaza toda la escritura con OOM. Prueba la limpieza independiente bajo ese fallo
real, así como con entradas pendientes, trabajo acumulado sin leer, múltiples consumidores y
creación de consumidores entre la observación y la ejecución. Un indicador de capacidad debe
leer el presupuesto de escritura y mantener el fallo hasta que se reanude el trabajo útil.

Registra las transiciones de estado y resúmenes acotados de trabajo, no cada consulta exitosa.
Muestra el modo de solo observación y la limpieza bloqueada como preparación degradada, con el
motivo por el que se retuvieron los datos. Mantén el mantenimiento separado de los artefactos
inmutables de la aplicación cuando cambiar la política operativa no deba modificar la implementación
registrada de un experimento. Documenta también los propios límites de retención del productor;
una protección de mantenimiento no puede prometer garantías más fuertes que toda la canalización.

## Un contrato independiente del transporte {#one-transport-independent-contract}

Importa desde `@omnitron-dev/omnitron/diagnostics`, o desde
`@omnitron-dev/titan/diagnostics` en una aplicación Titan independiente.

- `DiagnosticFinding`: `id` estable, gravedad, título, evidencia y remedio opcional.
- `DiagnosticEvent`: un hallazgo más `eventId`, marca de tiempo, origen, estado activado/resuelto
  e identificadores opcionales de correlación/recurso.
- `DiagnosticSink.deliver(event)`: devuelve un recibo de encolado/duplicado o rechaza.
- `describeError`: formateo acotado y seguro ante ciclos de causas anidadas, incluidos
  `AggregateError` y códigos de controladores de bases de datos. `describeError(error, 0, sensitiveValues)`
  también censura los valores de credenciales suministrados antes de truncar mensajes o causas anidadas;
  úsalo cuando un error de subproceso pueda incluir credenciales como argumentos posicionales.
- `sanitizeDiagnostic`: valida el contrato, aplica una lista blanca de campos, censura formas comunes
  de credenciales y acota texto y evidencia antes de la entrega.

Envía únicamente hechos operativos. La censura de credenciales es una defensa, no un permiso
para incluir cuerpos de solicitudes, datos personales, literales SQL ni metadatos arbitrarios.
El adaptador no reenvía trazas de pila sin procesar, encabezados ni objetos de carga útil.

## Adaptador opcional de notificaciones de Titan {#optional-titan-notification-adapter}

Las integraciones específicas de mensajería están separadas deliberadamente. El puente universal
usa un transporte `titan-notifications` configurado, su cola, política de reintentos y
DLQ. No crea ningún motor de entrega competidor y no envía nada hasta que se conecta
e invoca explícitamente.

```typescript
import { NotificationsModule } from '@omnitron-dev/titan-notifications';
import {
  DiagnosticNotificationsModule, DIAGNOSTIC_NOTIFICATION_SINK,
} from '@omnitron-dev/titan-notifications/diagnostics';

const diagnosticsModule = DiagnosticNotificationsModule.forRoot({
  notifications: NotificationsModule.forRoot({ redis: process.env.REDIS_URL! }),
  channel: 'diagnostics.operational',
});
// Import diagnosticsModule in your Titan module and inject
// DIAGNOSTIC_NOTIFICATION_SINK where diagnostics are published.
```

Registra un consumidor antes de publicar. Los mensajes usan el tipo
`operational.diagnostic` y metadatos `schemaVersion: 1`. El canal por defecto es
`diagnostics.operational`; los eventos críticos o de error solicitan prioridad urgente o alta.
La deduplicación usa la identidad del evento y la transición con una ventana de transporte de 24 horas.
Reutiliza la misma identidad entre reintentos. La entrega fuera de esa ventana puede
duplicarse, y los receptores deben seguir siendo idempotentes. Un recibo de encolado confirma
únicamente el bróker. La confirmación del consumidor, los reintentos y el manejo de la DLQ determinan
la entrega posterior; no se garantiza entrega exactamente una vez de extremo a extremo.

`DiagnosticDeliveryError` significa que no hay consumidor o que la publicación no fue confirmada. Un
flujo fallido rechaza todo el fan-out, incluso si otros flujos lo aceptaron.
Reintenta con la misma identidad de evento: los flujos confirmados deduplican el reintento,
mientras que los flujos fallidos pueden aceptarlo. Los fallos de Redis y las confirmaciones inválidas
nunca cuentan como duplicados. Las causas de transporte se conservan con censura de
credenciales, incluido cuando un observador de errores falla junto con la publicación. Esto permite
que un productor duradero existente conserve su registro pendiente hasta que todos los flujos
coincidentes confirmen el evento.

Las claves de deduplicación explícitas conservan la puntuación mediante codificación porcentual.
Al actualizar, las claves modificadas previamente mediante sustitución por guion bajo inician una nueva
ventana de deduplicación en el bróker. La idempotencia del consumidor debe cubrir los reintentos que crucen
ese límite de despliegue.

## Conectar la bandeja de salida de alertas existente de Omnitron {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` convierte la carga útil de
`monitoring.alertSink` en el contrato compartido. Llámalo desde el método expuesto
configurado como tu receptor de alertas. Conserva identidades estables entre reintentos y
produce identidades de evento separadas para activación y resolución.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

La bandeja de salida de alertas entrega actualmente transiciones críticas de alertas a los receptores
configurados. Este adaptador no reenvía automáticamente todas las líneas de registro ni los hallazgos
en tiempo de ejecución. Su marca de tiempo registra la recepción en el adaptador; la identidad original de la alerta
sigue estando disponible para correlación. El enrutamiento de mensajería, las credenciales,
la política de destinatarios y el escalado son responsabilidades del consumidor que deben añadirse por separado.

## Lista de verificación de inyección de fallos {#failure-injection-checklist}

Pruebe el acceso denegado, una base de datos inaccesible, un fallo de reversión,
un consumidor de alertas ausente, un manejador de eventos rechazado y la
recuperación tras cada fallo transitorio. Verifique la causa original, el estado
de salud y el código de salida, y luego compruebe que los reintentos no repitan
los efectos confirmados. [Garantías de migración](migrations.md) describe los
límites de transacción y suma de verificación utilizados por todas las capas del
framework.


## Agotamiento del almacenamiento y propiedad de ejecución {#storage-exhaustion-and-execution-ownership}

Una escritura de estado fallida en segundo plano se observa de inmediato y es
retenida por el propietario residente. No se convierte en un rechazo de promesa
no controlado. Las instantáneas del propietario informan las escrituras
pendientes, el recuento de escrituras fallidas y el error de persistencia actual;
`execution.state-persistence` pone el mismo hallazgo a disposición en el estado
de salud de la CLI y la Consola. Una instantánea **completa** o limpieza
posterior exitosa puede recuperar la durabilidad del estado actual. Hasta
entonces, el vaciado de estado del propietario se rechaza y no se puede
certificar un apagado limpio.

El indicador de salud `log-sinks` informa los fallos de destino del backend y
las brechas de bytes. `execution.log-sinks` informa la evidencia equivalente del
propietario residente. Los diarios saludables continúan recibiendo registros
cuando otro destino está lleno. Las escrituras posteriores exitosas no borran los
bytes anteriores no confirmados o descartados, y el texto de error de transporte
personalizado se excluye de la respuesta de salud. Inspeccione la capacidad del
receptor y los diarios retenidos antes de afirmar la integridad histórica.

Un código de salida cero del backend por sí solo no demuestra un apagado
intencional de la plataforma. Cuando el propietario desaparece, el supervisor
requiere un recibo `clean:true` que coincida con el PID del propietario
observado y el arranque actual del host antes de salir como detenido. Un recibo
sucio, ausente u obsoleto mantiene al guardián bloqueado con un motivo de
conciliación; nunca inicia otro propietario sobre procesos de aplicación
sobrevivientes. Si no se puede escribir el propio archivo de estado del
supervisor, su estado privado retiene ese fallo de persistencia en memoria.
