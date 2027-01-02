---
id: "es/omnitron/diagnostics"
slug: "/es/docs/omnitron/diagnostics"
title: "Diagnóstico operativo"
description: "Interpreta un hallazgo de diagnóstico, rastrea su evidencia y verifica la recuperación en la CLI o en Console."
locale: "es"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "3512aef3388b9cb2"
---

# Diagnóstico operativo {#operational-diagnostics}

Un diagnóstico debe indicar qué falló, qué se observó y qué puede restaurar el servicio. Omnitron utiliza el mismo contrato de hallazgos en los comandos, el estado de salud en tiempo de ejecución y los adaptadores de notificación. La captura no significa recuperación, y la aceptación por parte del bróker no significa que una persona haya recibido un mensaje.

`doctor` comprueba el esquema completo de la base de datos interna, incluida la tabla `metrics_samples` de Titan. La comprobación normal de tipos de prueba verifica que la lista de tablas requeridas cubra tanto las tablas heredadas de los módulos como las tablas propias de Omnitron. Una tabla de métricas ausente es un hallazgo de base de datos, no un gráfico vacío saludable.

## Investigar un fallo {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron --json doctor --volumes-only
omnitron --json doctor --compare-volumes baseline-volumes.json
omnitron --json doctor --storage-job policy.json
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

`doctor --volumes-only` inspecciona bajo demanda los volúmenes montados del host (agrupando por huella digital de socket, dispositivo e ID de sistema de archivos, y marcando `capacityVaries`, `infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity` e `infra.health-probe`), `--compare-volumes <file>` compara las diferencias frente a una instantánea de volumen guardada (`infra.volume-comparison`), y `--storage-job <file>` (mutuamente excluyente con `--compare-volumes`) verifica un JSON local de `StorageJobPolicy` contra una lectura de `OmnitronInfra.observeStorage()` sin reservar espacio ni verificar escrituras (`data.jobCoverage`, `writeVerified: false`, hallazgo `infra.storage-job` en caso de cobertura incompleta; `data.complete` sigue reflejando únicamente las comprobaciones integradas).

Los diagnósticos de nodo de Console muestran los mismos indicadores de salud que la CLI. El indicador `runtime-diagnostics` conserva los fallos en tiempo de ejecución no resueltos. Expande **Evidencia y recuperación** para ver las causas, el recuento de ocurrencias y los siguientes pasos; el enlace al registro conserva el nodo seleccionado. Cambiar de nodo borra inmediatamente las lecturas del nodo anterior. El cuadro de diálogo muestra un estado de carga hasta que el nodo seleccionado responde, y una solicitud anterior no puede sobrescribir una comprobación más reciente.

| Límite de fallo | Evidencia y respuesta |
| --- | --- |
| Proceso de aplicación | Titan clasifica los errores operativos y controla el cierre; Omnitron supervisa el estado del proceso y captura los registros |
| Proceso del daemon | Las promesas rechazadas sin controlador, las excepciones no capturadas y los fallos de inicio producen diagnósticos estructurados y censurados |
| Tareas programadas | La limpieza de sesiones, las métricas, la evaluación de alertas, el latido de la flota, la rotación de registros y la replicación conservan el estado de fallo hasta que se complete una ejecución exitosa |
| Dependencias de inicio | Las migraciones fallidas, el registro faltante del planificador, la telemetría, las trazas y la elección de líder permanecen visibles en el estado de salud |
| Base de datos | El rechazo de consultas, las causas anidadas, los códigos del controlador, los fallos de transacción o reversión y la integridad de las migraciones siguen siendo diferenciables |
| Observadores de eventos | Los fallos asíncronos regulares y con comodines llegan al invocador; los fallos en los observadores del ciclo de vida de notificaciones degradan la salud sin reenviar los mensajes ya entregados |
| Entrega de alertas | La bandeja de salida de alertas existente conserva las transiciones pendientes y registra los fallos de entrega, incluidos los consumidores ausentes |
| Transporte de notificaciones | El adaptador de diagnóstico distingue entre publicación en cola, duplicada, consumidor no disponible y publicación fallida |

La salud en tiempo de ejecución es una proyección acotada de este proceso del daemon, no un segundo almacén de eventos persistente. Mantiene como máximo 100 códigos de diagnóstico activos y cuenta las repeticiones. El registro del daemon es el registro persistente. Los registros expulsados se notifican como cobertura de proyección perdida; reiniciar borra el estado local del proceso, no el registro. Los fallos no controlados no se declaran recuperados automáticamente. Las tareas periódicas borran su propio hallazgo solo después de su siguiente ejecución exitosa.

El límite de emergencia de stderr utiliza escrituras síncronas nativas. Un disco lleno, una tubería cerrada o un descriptor no grabable no pueden emitir un error de flujo no controlado ni terminar el proceso propietario mientras este informa de otro fallo. Las escrituras fallidas conservan su recuento, el último error y la marca de tiempo en el estado de salud de `runtime-diagnostics`, incluso después de que se resuelva el hallazgo original. Estos registros permanecen en memoria acotada; un almacenamiento no disponible significa que no se registran de forma duradera. El siguiente intento de salida exitoso borra el error de salida actual, mientras que el recuento de fallos permanece. La salud del receptor de registros de Titan y el diario de registros duradero informan de sus propios fallos asíncronos y confirmaciones de escritura; aceptar una llamada de registro no demuestra persistencia.

El monitor de procesos observa las excepciones sin reemplazar la política de cierre de Titan. Una excepción fatal no se vuelve segura por registrarla. Un estado saludable tampoco demuestra la corrección de la aplicación: registra comprobaciones de salud de dominio y supervisa su cobertura. Los daemons más antiguos sin el indicador en tiempo de ejecución aparecen como cobertura no examinada en `doctor`.

## Un host en ejecución con un disco averiado {#host-storage-health}

*Disponible desde Omnitron 0.4.15.*

Un servidor puede seguir respondiendo solicitudes después de perder un lado de un espejo de dos discos. El disco restante atiende lecturas y escrituras, pero otro fallo puede dejar la matriz fuera de línea. Un gráfico de espacio libre o una comprobación exitosa de salud de la aplicación no pueden indicarte cuántas copias de los datos quedan.

Cada daemon de Linux lee su propio inventario de almacenamiento del kernel en cada intervalo de supervisión. La regla integrada **Almacenamiento Linux degradado** abre una alerta crítica ante el primer fallo confirmado. Para un espejo RAID1, estas tres observaciones pueden aparecer en el mismo incidente.

| Observación del kernel | Interpretación del operador |
| --- | --- |
| `md0` informa `degraded=1` y uno de dos miembros sincronizado | El espejo ha perdido redundancia. |
| `nvme1` informa `state=dead` | Linux ya no puede usar ese controlador. |
| `nvme1n1` informa `sectors=0` | El espacio de nombres no expone actualmente ninguna capacidad utilizable. |

Abre **Alertas** para identificar el nodo que informa. Con acceso de lectura del sistema, **Inspeccionar almacenamiento** te lleva directamente a la pestaña **Almacenamiento** de ese host. Usa `omnitron --json system --node <node-id>` para obtener los mismos datos a través de la malla autenticada. Un fallo del kernel identifica los dispositivos afectados. Un técnico de hardware puede usar esas observaciones para distinguir una unidad averiada de problemas con la ranura, el controlador o la fuente de alimentación.

Las muestras repetidas actualizan el mismo incidente. Un nodo desconectado, un dispositivo ilegible o un espejo que aún se está reconstruyendo no pueden confirmar la recuperación. Una vez que el daemon observa la restauración de los dispositivos afectados o de sus espejos asociados, registra una transición de resolución. El daemon de origen entrega las transiciones críticas a través de su receptor de alertas configurado. El controlador muestra el incidente cuando el nodo se sincroniza. Actualiza primero el controlador y después los nodos supervisados. Los daemons más antiguos pueden informar del espacio libre sin informar de la salud del hardware.

## Proceso, salud y requisitos previos de inicio {#process-health-and-start-prerequisites}

`stack list`, `stack status` y Console muestran el ciclo de vida del proceso por separado de la salud de la aplicación. **En ejecución** significa que los procesos esperados se observaron en línea; no demuestra que sus comprobaciones de dominio hayan pasado. **Saludable**, **Advertencia de salud**, **No saludable** y **Salud desconocida** describen esas comprobaciones. Una aplicación detenida deliberadamente tiene un estado de salud **No en ejecución**, en lugar de un fallo de sondeo inventado.

El detalle del stack conserva la aplicación, el nodo físico y las comprobaciones fallidas o con advertencias. Una réplica saludable no puede ocultar una réplica no observada en otro nodo. Las mediciones faltantes y las lecturas fallidas del propietario o del nodo permanecen como desconocidas. Los lectores locales concurrentes del stack comparten una única observación del propietario, y un proceso reemplazado durante esa lectura no puede heredar la salud del proceso anterior. La CLI y Console utilizan la misma lectura mediante `stackHealthReading` y `healthLabel` de `@omnitron-dev/omnitron/stack-reading`.

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Requisitos previos de inicio** (`stack diagnose`) es una verificación previa independiente y de solo lectura: explica qué requeriría o cambiaría el inicio. No inicia aplicaciones y no puede establecer la salud de un lanzamiento futuro.

## Propiedad de la infraestructura del stack {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` y el diagnóstico de stack de Console inspeccionan la autoridad de aprovisionamiento antes de comprobar los servicios inferidos. Para la propiedad de infraestructura `controller` y `external`, **Propiedad de la infraestructura** explica quién posee el aprovisionamiento y las migraciones, y **Conexiones de la aplicación** permanece en **desconocido** hasta que se hayan comprobado realmente la accesibilidad del endpoint, las credenciales y el esquema. El nodo no crea bases de datos ni contenedores sustitutos para que esa lectura aparezca en verde. Las declaraciones de infraestructura en conflicto o un enlace de origen del controlador faltante bloquean el diagnóstico con un motivo de configuración. Consulta [propiedad de la infraestructura](./infrastructure.md#infrastructure-ownership).

## Conexión RPC y replicación {#rpc-connection-and-replication}

Ejecuta `omnitron node check <id>` o abre **Nodos → Diagnósticos**. Ambos utilizan la misma lectura de conexión. Una aplicación en ejecución, una máquina accesible por SSH y una sesión RPC autenticada funcional son observaciones independientes.

Las vistas de stack y de versiones informan **Inventario observado** o **Inventario no disponible**. Esto último significa que el controlador no pudo leer la propiedad de la aplicación; no demuestra que el host o el transporte estén desconectados. La topología conserva ese nodo como **desconocido**, y `stack status` informa su inventario como **no observado**. Utiliza el diagnóstico del nodo para distinguir un fallo de conexión de un propietario de proceso no disponible; la replicación puede permanecer activa mientras el inventario de aplicaciones no está disponible.

| Observación | Significado y siguiente paso |
| --- | --- |
| Conectado directamente / mediante SSH | Latido RPC reciente y credencial de servicio verificada; comprueba la replicación por separado |
| Abriendo / autenticando | El establecimiento de la conexión está en curso |
| Desconectado / reintentando | Lee el error de transporte, el error de limpieza, la hora del próximo reintento y el número de intento |
| Latido obsoleto | Se desconoce la accesibilidad actual; un ping exitoso antiguo no indica el estado de salud actual |
| Poniéndose al día | La entrega está activa, pero la entrada pendiente más antigua tiene al menos 60 segundos |
| Entrega activa, antigüedad no disponible | Un nodo más antiguo informa confirmaciones pero no puede demostrar la antigüedad de la cola; actualízalo para verificar el retraso |
| Replicación retrasada | Hay entradas en espera y no ha llegado ninguna confirmación durante 60 segundos |
| Replicación con fallos | Inspecciona el error de lectura, ingesta o confirmación informado; las entradas en cola permanecen pendientes |
| Replicación desconocida | No hay ninguna conexión autenticada reciente ni una lectura de replicación actualizada disponible |

El maestro normalmente extrae datos cada 15 segundos. **Sincronizado** significa una cola vacía. **Al día** requiere tanto una confirmación reciente como una entrada pendiente más antigua de menos de 60 segundos. Una confirmación reciente por sí sola no puede demostrar esto: una gran acumulación antigua aún puede estar poniéndose al día. Los nodos más antiguos sin evidencia de antigüedad de la cola muestran **entrega activa, antigüedad de la cola no disponible**, en lugar de un estado de sincronización en verde. El detalle de diagnóstico incluye `oldestPendingAgeMs`, `lastSyncAgeMs` local del nodo (para evitar desfases de reloj) y `deliveryRatePerSecond` en una ventana móvil de 60 segundos, incluido el tiempo de inactividad. Solo contribuyen las filas recién confirmadas; las confirmaciones duplicadas no actualizan el progreso. Los fallos de lectura de la base de datos se propagan como no disponibles, nunca como una cola vacía. El campo heredado `connected` del esclavo representa su canal de envío opcional y no es evidencia sobre la replicación dirigida por el maestro. Una solicitud de estado fallida se muestra como **no disponible**, junto con su motivo.

El retransmisor de telemetría opcional tiene su propia observación explícita, interpretada de forma idéntica por la CLI y Console mediante `relayReading(data)` de `@omnitron-dev/omnitron/relay-reading`. Un controlador que utiliza un agregador de base de datos local informa **base de datos local** sin requerir un transporte remoto. Un retransmisor detenido, un destino faltante, un fallo de transporte o entradas descartadas permanecen visibles. Los workers informan **no aplicable** porque sus registros y métricas utilizan la bandeja de salida de replicación duradera; inspecciona su evidencia de confirmación más arriba. Esta es una respuesta explícita del nodo, nunca una inferencia a partir de un error de servicio faltante. Los nodos más antiguos sin este contrato, la autenticación fallida y las lecturas fallidas permanecen **no disponibles** con un motivo, sin contadores fabricados de cero pérdidas.

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Los eventos de desconexión de Netron y los fallos de latido activan la reconexión con espera progresiva de 5 segundos a 2 minutos. La limpieza de pares y de túneles SSH se ejecuta de forma independiente y tiene un plazo combinado de cinco segundos, de modo que un cierre bloqueado no puede desactivar los reintentos. Una conexión de reemplazo vuelve a autenticarse. `authenticated` pasa a ser verdadero solo después de que ese par acepta la credencial de servicio, y se restablece al desconectarse. Las respuestas del par anterior no pueden sobrescribir su estado ni confirmar nuevo trabajo. Las operaciones RPC no se reproducen implícitamente; solo las operaciones explícitamente reintentables e idempotentes optan por el reintento.

`OmnitronNodes.getMeshStatus()` incluye `lastHeartbeat`, `lastError`, `reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`, `lastSyncStatusError`, `lastPullError` y `lastPullAt`. Estas marcas de tiempo describen observaciones, no garantías entre sondeos. Console actualiza un diálogo de diagnóstico abierto cada cinco segundos y pausa las solicitudes mientras está oculto u ocupado.

## Servicios clásicos y trabajo completado {#classic-services-and-completed-work}

Las aplicaciones iniciadas mediante `script` declaran `readiness` en su entrada del ecosistema. Sin ella permanecen en `degraded` con `readiness_not_configured`: `online` por sí solo no establece la preparación. Las aplicaciones con arranque nativo utilizan `hooks.onHealthCheck`; los sondeos HTTP opcionales pueden complementar ese veredicto.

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

Un sondeo HTTP requiere el estado esperado (200 por defecto), rechaza redirecciones y opcionalmente compara campos JSON de nivel superior exactos. Esto comprueba un contrato declarado, no todas las operaciones de negocio. Usa `/` sin `expect` para un frontend; usa campos de dominio para un servicio. Las respuestas están limitadas a 64 KiB; los diagnósticos nunca incluyen cuerpos de respuesta ni cadenas de consulta de URL. Se rechazan las credenciales en la URL.

Para un worker clásico en segundo plano, declara un sondeo `heartbeat`:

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

Los fallos deben publicar `unhealthy` con las comprobaciones fallidas identificadas por nombre y una sugerencia de recuperación. Un informe inicial `degraded` puede explicar que el primer ciclo aún está pendiente. Espera cada escritura; el ayudante reemplaza de forma atómica un archivo con modo 0600. Es una operación nula fuera del supervisor cuando no hay una ruta de informe configurada. No existe un latido saludable automático. Establece el límite de frescura para cubrir el trabajo real más su intervalo normal de inactividad; un informe faltante, obsoleto, malformado o con marca de tiempo futura hace que falle la preparación.

Omnitron pasa `OMNITRON_HEALTH_FILE` (resuelto respecto al `cwd` de la aplicación) y un nuevo `OMNITRON_RUN_ID` a cada inicio clásico. Los envoltorios deben heredar estas variables. Se rechaza un informe de un inicio anterior. Otros lenguajes pueden publicar de forma atómica el mismo contrato JSON UTF-8:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` es el tiempo Unix en milisegundos al completarse; usa la hora real, no este ejemplo. Los informes aceptan de 1 a 32 comprobaciones con nombre y como máximo 64 KiB. Se rechazan los enlaces simbólicos y los archivos especiales. Un fallo general no puede ocultarse mediante comprobaciones exitosas. Los workers con arranque nativo usan el hook de salud de Titan en lugar de archivos de latido.

Las mediciones se ejecutan bajo demanda por los lectores de salud. Las lecturas concurrentes comparten un sondeo; los resultados se almacenan en caché durante `intervalMs` (5 segundos por defecto). Un cambio en la configuración o un nuevo inicio invalida esa caché. Las transiciones de estado producen eventos de registro del daemon `application.readiness.changed`. El comando `health` de la CLI, los sondeos `health-check` declarados y Console utilizan estas mismas mediciones. Después de añadir una declaración de latido, reinicia su worker para recibir las variables del canal.

### Versiones inmutables {#immutable-releases}

Un operador puede añadir preparación HTTP sin editar una versión instalada. En el archivo `~/.omnitron/config.json` del nodo, `applicationReadiness` asigna nombres de aplicaciones calificados exactos al mismo contrato de sondeo. Por ejemplo:

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

Combina este campo en la configuración existente del daemon; no reemplaces otros ajustes. Un reinicio controlado del daemon lo activa. Se rechazan los comodines y la inyección de latidos. Este es un respaldo cuando la aplicación no tiene una declaración de preparación; una declaración propia de la aplicación tiene prioridad. La salud nativa del dominio siempre se conserva. Una nueva versión de la aplicación debe declarar su propio contrato, permitiendo eliminar este respaldo del operador durante el despliegue normal.

## Estado de los contenedores e intención del stack {#container-state-and-stack-intent}

El indicador de Docker lee Docker y el registro local de stacks. Los contenedores de un stack local habilitado o en ejecución son obligatorios: los contenedores faltantes o detenidos hacen fallar la salud. Las comprobaciones de salud en estado no saludable o iniciándose permanecen visibles. Un contenedor detenido limpiamente de un stack local conocido y deshabilitado se informa como intencionalmente inactivo; su antigua comprobación de salud fallida no se trata como un fallo actual. Esto nunca inicia, elimina ni recrea contenedores. Un contenedor detenido omitido del **inventario actual del reconciliador** de su stack activo se informa como retirado. Un nombre de stack coincidente por sí solo no puede demostrar el retiro. Un contenedor retirado que sigue en ejecución sigue siendo una advertencia, y los contenedores obligatorios faltantes siguen fallando.

La propiedad desconocida es una advertencia, no una prueba de que un contenedor sea innecesario. La configuración no cargada, los stacks no registrados y las lecturas fallidas del estado deseado permanecen explícitos. Inspecciona la configuración del proyecto, el inicio del stack y los registros del contenedor antes de cambiar la intención. La falta de disponibilidad de Docker hace fallar el indicador incluso cuando un estado en caché del reconciliador afirmaba preparación. Se conservan todos los motivos de fallo simultáneos.

## Preparación del dominio {#domain-readiness}

El estado del proceso y la preparación responden a preguntas diferentes. `online` significa que el proceso supervisado está en ejecución. Un worker con un bucle de eventos funcional aún puede ser incapaz de confirmar datos o completar su operación de negocio.

Implementa `hooks.onHealthCheck(app)` en el arranque y devuelve el contrato público `AppHealthAnswer`:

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

Nombra la dependencia o el flujo que ha fallado. Incluye el código de error estable, la condición observada, el efecto sobre el servicio y la siguiente comprobación útil. Devuélvelos en `checks[].message`; un objeto `details` privado no se reenvía como comprobaciones de diagnóstico. El daemon antepone los nombres de aplicación/proceso y lleva los mismos mensajes a `omnitron health <app>` y a la vista de salud de aplicaciones de Console.

- Sondea el trabajo completado con éxito y la frescura, no solo la conectividad. Redis puede responder a `PING` mientras rechaza escrituras con OOM; un recopilador puede recibir eventos sin confirmar ninguno de ellos.
- Ten en cuenta cada flujo requerido. Los resultados faltantes, los ciclos obsoletos y las respuestas ilegibles no deben pasar a saludables mediante una lista vacía o un estado por defecto.
- Conserva el veredicto de fallo de un worker al adaptar un formato de salud anterior. No lo promuevas porque el adaptador no pueda identificar la causa.
- Registra las transiciones de fallo y recuperación con el logger estructurado de Titan. Incluye la identidad del recurso y la evidencia, suprime los sondeos saludables sin cambios y evita secretos y cargas útiles de solicitud sin procesar.
- Restablece la salud solo después de que el trabajo requerido tenga éxito. Reconectar una fuente puede dejar una ventana de datos incompleta durante varios minutos; conserva esa explicación hasta que la ventana sea utilizable. No borres la evidencia del fallo ni inventes datos faltantes.

Para consolidar comprobaciones de dominio ya completadas en un único `AppHealthAnswer` sin repetir sondeos (conservando los fallos no críticos tolerados), utiliza `aggregateAppHealth(checks, { running, nonCritical })` exportado desde `@omnitron-dev/omnitron/health`.

Para verificar tablas, columnas y claves foráneas de PostgreSQL requeridas durante el inicio sin incorporar el entorno de ejecución del daemon de Omnitron, importa el verificador de esquema independiente desde `@omnitron-dev/omnitron/readiness` (reexportado desde `@omnitron-dev/titan-database/readiness`):

```typescript
import {
  requirePostgresSchema,
  requiredColumn,
  nullableColumn,
  SchemaReadinessError,
  type PostgresSchemaRequirement,
} from '@omnitron-dev/omnitron/readiness';

type Pool = Parameters<typeof requirePostgresSchema>[0];

const schema: PostgresSchemaRequirement = {
  name: 'orders-service',
  tables: {
    orders: {
      columns: {
        id: requiredColumn('uuid'),
        settled_at: nullableColumn('timestamptz'),
      },
    },
  },
};

export async function assertSchema(pool: Pool) {
  try {
    await requirePostgresSchema(pool, schema);
  } catch (err) {
    if (err instanceof SchemaReadinessError) throw err;
    throw err;
  }
}
```

Para experimentos registrados, coloca los adaptadores de diagnóstico fuera de los artefactos inmutables del worker. Verifica los artefactos fijados antes y después de la activación, y reinicia únicamente el worker afectado. La recuperación operativa no debe crear silenciosamente una nueva implementación bajo una identidad de experimento existente.

## Supervisar el mantenimiento con el mismo contrato de salud {#supervise-maintenance-with-the-same-health-contract}

Declare el mantenimiento de infraestructura como una aplicación del ecosistema cuando necesite un ciclo de vida independiente. Use Titan Scheduler para intervalos, prevención de solapamientos y apagado. Devuelva comprobaciones con nombre mediante `onHealthCheck`, de modo que la CLI y Console informen la misma política, el último intento completado, la capacidad de las dependencias y la acción de recuperación. Un tick del planificador por sí solo no prueba que su operación haya tenido éxito.

Para un pipeline de flujos duraderos, una política de limpieza segura necesita tanto un límite de antigüedad como el acuse de recibo de cada grupo de consumidores. Inspeccione las posiciones de los grupos y las entradas pendientes de forma atómica junto con la eliminación; un límite calculado por una observación previa puede estar ya obsoleto. Rechace la limpieza cuando falte el consumidor de diario requerido. Limite el trabajo por ciclo y reintente recalculando el límite tras una respuesta perdida. Configure de forma predeterminada cualquier componente de mantenimiento reutilizable en modo de observación; haga de la eliminación activa una política de despliegue explícita.

La recuperación de capacidad debe seguir siendo posible cuando se rechazan las escrituras normales. Por ejemplo, el recorte de flujo en línea adjunto a `XADD` no puede liberar memoria cuando Redis rechaza la escritura completa con OOM. Pruebe la limpieza independiente bajo ese fallo real, así como con entradas pendientes, trabajo atrasado sin leer, múltiples consumidores y creación de consumidores entre la observación y la ejecución. Un indicador de capacidad debe leer el presupuesto de escritura y conservar el fallo hasta que se reanude el trabajo útil.

Registre las transiciones de estado y resúmenes acotados de trabajo, no cada sondeo exitoso. Muestre el modo de solo observación y la limpieza bloqueada como disponibilidad degradada, con el motivo por el cual se retuvieron los datos. Mantenga el mantenimiento separado de los artefactos de aplicación inmutables cuando cambiar la política operativa no deba alterar la implementación registrada de un experimento. Documente también los límites de retención propios del productor; una protección de mantenimiento no puede prometer garantías más sólidas que las de todo el pipeline.

## Un contrato independiente del transporte {#one-transport-independent-contract}

Importe desde `@omnitron-dev/omnitron/diagnostics`, o desde `@omnitron-dev/titan/diagnostics` en una aplicación Titan independiente.

- `DiagnosticFinding`: `id` estable, gravedad, título, evidencia y remedio opcional.
- `DiagnosticEvent`: un hallazgo más `eventId`, marca de tiempo, origen, estado activado/resuelto e identificadores opcionales de correlación o recurso.
- `DiagnosticSink.deliver(event)`: devuelve un recibo en cola/duplicado o rechaza.
- `describeError`: formateo acotado y seguro frente a ciclos de causas anidadas, incluidos `AggregateError` y códigos de controladores de bases de datos. `describeError(error, 0, sensitiveValues)` también censura los valores de credenciales suministrados antes de truncar mensajes o causas anidadas; úselo cuando el error de un subproceso pueda incluir credenciales como argumentos posicionales.
- `sanitizeDiagnostic`: valida el contrato, aplica listas de campos permitidos, censura formas habituales de credenciales y acota el texto y la evidencia antes de la entrega.

Envíe únicamente hechos operativos. La censura de credenciales es una defensa, no un permiso para incluir cuerpos de solicitud, datos personales, literales SQL ni metadatos arbitrarios. El adaptador no reenvía trazas de pila sin procesar, encabezados ni objetos de carga útil.

## Adaptador opcional de notificaciones de Titan {#optional-titan-notification-adapter}

Las integraciones específicas de mensajería están deliberadamente separadas. El puente universal utiliza un transporte `titan-notifications` configurado, su cola, política de reintentos y DLQ. No crea ningún motor de entrega competidor y no envía nada hasta que se conecta e invoca explícitamente.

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

Registre un consumidor antes de publicar. Los mensajes usan el tipo `operational.diagnostic` y los metadatos `schemaVersion: 1`. El canal predeterminado es `diagnostics.operational`; los eventos críticos o de error solicitan prioridad urgente o alta. La deduplicación usa la identidad del evento y la transición con una ventana de transporte de 24 horas. Reutilice la misma identidad entre reintentos. La entrega fuera de esa ventana puede duplicarse y los receptores deben seguir siendo idempotentes. Un recibo en cola confirma únicamente la recepción por parte del broker. El acuse de recibo del consumidor, los reintentos y el manejo de la DLQ determinan la entrega posterior; no se garantiza entrega exactamente una vez de extremo a extremo.

`DiagnosticDeliveryError` significa que no hay consumidor o que la publicación no fue confirmada. Un flujo fallido rechaza todo el fan-out, incluso si otros flujos lo aceptaron. Reintente con la misma identidad de evento: los flujos confirmados deduplican el reintento, mientras que los flujos fallidos pueden aceptarlo. Los fallos de Redis y los acuses de recibo inválidos nunca cuentan como duplicados. Las causas del transporte se conservan con censura de credenciales, incluido el fallo de un observador de errores junto con la publicación. Esto permite que un productor duradero existente conserve su registro pendiente hasta que todos los flujos coincidentes acusen recibo del evento.

Las claves de deduplicación explícitas conservan la puntuación mediante codificación porcentual. Al actualizar, las claves modificadas previamente mediante sustitución por guion bajo inician una nueva ventana de deduplicación en el broker. La idempotencia del consumidor debe cubrir los reintentos que crucen ese límite de despliegue.

## Conectar el outbox de alertas existente de Omnitron {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` convierte la carga útil de `monitoring.alertSink` al contrato compartido. Llámelo desde el método expuesto configurado como su receptor de alertas. Conserva identidades estables entre reintentos y produce identidades de evento separadas para activación y resolución.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

El outbox de alertas entrega actualmente las transiciones de alertas críticas a los receptores configurados. Este adaptador no reenvía automáticamente todas las líneas de registro ni todos los hallazgos en tiempo de ejecución. Su marca de tiempo registra la recepción en el adaptador; la identidad original de la alerta sigue disponible para correlación. El enrutamiento de mensajería, las credenciales, la política de destinatarios y el escalado son responsabilidades que el consumidor debe añadir por separado.

## Lista de verificación de inyección de fallos {#failure-injection-checklist}

Pruebe el acceso denegado, una base de datos inaccesible, un fallo de reversión, la ausencia de un consumidor de alertas, un manejador de eventos rechazado y la recuperación tras cada fallo transitorio. Compruebe la causa original, el estado de salud y el código de salida, y luego verifique que los reintentos no repitan efectos ya confirmados. [Garantías de migración](migrations.md) describe los límites de transacción y suma de comprobación utilizados por todas las capas del framework.


## Agotamiento de almacenamiento y propiedad de la ejecución {#storage-exhaustion-and-execution-ownership}

Una escritura de estado en segundo plano fallida se observa de inmediato y queda retenida por el propietario residente. No se convierte en un rechazo de promesa no manejado. Las instantáneas del propietario informan las escrituras pendientes, el recuento de escrituras fallidas y el error de persistencia actual; `execution.state-persistence` pone el mismo hallazgo a disposición en la salud de la CLI y Console. Una instantánea **completa** posterior exitosa o una limpieza puede recuperar la durabilidad del estado actual. Hasta entonces, el vaciado de estado del propietario rechaza y no puede certificarse un apagado limpio.

El indicador de salud `log-sinks` informa los fallos de destino del backend y las brechas de bytes. `execution.log-sinks` informa la evidencia equivalente del propietario residente. Los diarios sanos siguen recibiendo registros cuando otro destino está lleno. Las escrituras posteriores exitosas no borran bytes anteriores sin confirmar o descartados, y el texto de error de transporte personalizado se excluye de la respuesta de salud. Inspeccione la capacidad del receptor y los diarios retenidos antes de afirmar la integridad histórica.

Un código de salida cero del backend por sí solo no demuestra un apagado intencionado de la plataforma. Cuando el propietario ha desaparecido, el supervisor requiere un recibo `clean:true` que coincida con el PID del propietario observado y el arranque actual del host antes de salir como detenido. Un recibo sucio, ausente u obsoleto mantiene al guardián bloqueado con un motivo de reconciliación; nunca lanza otro propietario sobre procesos de aplicación supervivientes. Si el propio archivo de estado del supervisor no puede escribirse, su estado privado retiene ese fallo de persistencia en memoria.

En maestros gestionados con `storageRoots` virtuales, `ControllerMetricsStorage` protege las reservas del host aplazando las escrituras de métricas en PostgreSQL por debajo de la marca de reserva de `1/16` (manteniendo activos los barridos de retención) y limitando las métricas periódicas repetidas (`sampledOut` frente a `droppedSamples`; véase [protección de reservas en hosts virtuales](./observability.md#virtual-host-reserve-protection)). Los planificadores por lotes de confianza respaldados por [`openStorageJournal`](./infrastructure.md#trusted-storage-jobs) lanzan `StorageJournalFullError` (`reason: 'limit' | 'storage'`) cuando se alcanza la cuota del diario o el límite de ranuras, conservan las reservas versionadas listas ante rechazos de capacidad hasta su retirada verificada mediante `declineReady`, exponen `recoverCommitted` (con asignación opcional de sesión receptora exclusiva mediante `guardStorageRecovery` / `readStorageRecovery` y `storageRecoveryDigest`), recibos de confirmación opcionales `retainCommit: true` (`readCommitted` y `acknowledgeStorageCommit` compartiendo 256 ranuras de controlador), además de `readObligation` y `readClaim` de solo lectura (para aprobaciones `storage-job/2` con evidencia) en `TrustedJournal`, reconcilian envíos interrumpidos mediante `reconcile(id)` en el identificador `bindStorageJob(...)` sin emitir nuevas reservas, y adjuntan workers de confianza dedicados mediante `@omnitron-dev/omnitron/storage-bootstrap`.
