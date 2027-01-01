---
id: "es/omnitron/diagnostics"
slug: "/es/docs/omnitron/diagnostics"
title: "Diagnósticos operativos"
description: "Interpreta un hallazgo de diagnóstico, rastrea su evidencia y verifica la recuperación en la CLI o en Console."
locale: "es"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "2a04a832d9f9ddf6"
---

# Diagnósticos operativos {#operational-diagnostics}

Un diagnóstico debe indicar qué falló, qué se observó y qué puede restablecer el servicio. Omnitron utiliza el mismo contrato de hallazgos en comandos, estado de salud en tiempo de ejecución y adaptadores de notificación. La captura no implica recuperación, y la aceptación por parte del bróker no significa que una persona haya recibido un mensaje.

`doctor` comprueba el esquema completo de la base de datos interna, incluida la tabla `metrics_samples` de Titan. La verificación de tipos habitual de las pruebas comprueba que la lista de tablas requeridas cubra tanto las tablas heredadas de módulos como las tablas propias de Omnitron. Una tabla de métricas ausente es un hallazgo de base de datos, no un gráfico vacío saludable.

## Investigar un fallo {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron --json doctor --volumes-only
omnitron --json doctor --compare-volumes baseline-volumes.json
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

`doctor --volumes-only` inspecciona los volúmenes montados del host bajo demanda (agrupando por huella de socket, dispositivo e ID de sistema de archivos, y marcando `capacityVaries`, `infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity` e `infra.health-probe`), mientras que `--compare-volumes <file>` compara una instantánea de volumen guardada (`infra.volume-comparison`).

Los diagnósticos de nodo de Console muestran los mismos indicadores de salud que la CLI. El indicador `runtime-diagnostics` retiene los fallos en tiempo de ejecución sin resolver. Expande **Evidencia y recuperación** para ver las causas, el recuento de ocurrencias y los siguientes pasos; el enlace al registro conserva el nodo seleccionado. Al cambiar de nodo, se borran de inmediato las lecturas del nodo anterior. El cuadro de diálogo muestra un estado de carga hasta que el nodo seleccionado responde, y una solicitud anterior no puede sobrescribir una comprobación más reciente.

| Límite de fallo | Evidencia y respuesta |
| --- | --- |
| Proceso de aplicación | Titan clasifica los errores operativos y controla el apagado; Omnitron supervisa el estado del proceso y captura los registros |
| Proceso del daemon | Los rechazos no controlados, las excepciones no capturadas y los fallos de inicio producen diagnósticos estructurados y censurados |
| Tareas programadas | La limpieza de sesiones, las métricas, la evaluación de alertas, el latido de la flota, la rotación de registros y la replicación retienen el estado de fallo hasta una ejecución exitosa |
| Dependencias de inicio | Las migraciones fallidas, el registro faltante del planificador, la telemetría, las trazas y la elección de líder permanecen visibles en el estado de salud |
| Base de datos | El rechazo de consultas, las causas anidadas, los códigos de controlador, los fallos de transacción/reversión y la integridad de las migraciones permanecen diferenciables |
| Observadores de eventos | Los fallos asíncronos regulares y con comodines llegan al llamador; los fallos en los observadores del ciclo de vida de notificaciones degradan la salud sin reenviar los mensajes ya entregados |
| Entrega de alertas | La bandeja de salida de alertas existente retiene las transiciones pendientes y registra los fallos de entrega, incluidos los consumidores ausentes |
| Transporte de notificaciones | El adaptador de diagnóstico distingue entre publicación en cola, duplicada, con consumidor no disponible y fallida |

La salud en tiempo de ejecución es una proyección acotada de este proceso daemon, no un segundo almacén de eventos persistente. Conserva como máximo 100 códigos de diagnóstico activos y cuenta las repeticiones. El registro del daemon es el registro persistente. Los registros desalojados se notifican como pérdida de cobertura de proyección; reiniciar borra el estado local del proceso, no el registro. Los fallos no controlados no se declaran recuperados automáticamente. Las tareas periódicas borran su propio hallazgo solo después de su siguiente ejecución exitosa.

El límite de emergencia de stderr utiliza escrituras síncronas nativas. Un disco lleno, una tubería cerrada o un descriptor no escribible no pueden emitir un error de flujo no controlado y terminar al propietario mientras está informando de otro fallo. Las escrituras fallidas retienen su recuento, el último error y la marca de tiempo en la salud de `runtime-diagnostics`, incluso después de que se resuelva el hallazgo original. Estos registros permanecen en memoria acotada; un almacenamiento no disponible significa que no se registran de forma duradera. El siguiente intento de salida exitoso borra el error de salida actual, mientras que el recuento de fallos permanece. La salud del receptor de registros de Titan y el diario de registros duradero informan sus propios fallos asíncronos y acuses de confirmación; aceptar una llamada de registro no demuestra persistencia.

El monitor de procesos observa las excepciones sin reemplazar la política de apagado de Titan. Una excepción fatal no se vuelve segura por registrarla. Un estado saludable tampoco demuestra la corrección de la aplicación: registra comprobaciones de salud de dominio y supervisa su cobertura. Los daemons más antiguos sin el indicador de tiempo de ejecución aparecen como cobertura sin examinar en `doctor`.

## Un host en ejecución con un disco fallido {#host-storage-health}

*Disponible desde Omnitron 0.4.15.*

Un servidor puede seguir respondiendo solicitudes tras perder un lado de un espejo de dos discos. El disco restante atiende lecturas y escrituras, pero otro fallo puede dejar la matriz fuera de línea. Un gráfico de espacio libre o una comprobación de salud exitosa de la aplicación no pueden indicarte cuántas copias de los datos quedan.

Cada daemon de Linux lee su propio inventario de almacenamiento del kernel en el intervalo de supervisión. La regla integrada **Almacenamiento Linux degradado** abre una alerta crítica ante el primer fallo confirmado. En un espejo RAID1, estas tres observaciones pueden aparecer en el mismo incidente.

| Observación del kernel | Interpretación del operador |
| --- | --- |
| `md0` informa `degraded=1` y uno de dos miembros sincronizados | El espejo ha perdido redundancia. |
| `nvme1` informa `state=dead` | Linux ya no puede usar ese controlador. |
| `nvme1n1` informa `sectors=0` | El espacio de nombres no expone actualmente capacidad utilizable. |

Abre **Alertas** para identificar el nodo que informa. Con acceso de lectura del sistema, **Inspeccionar almacenamiento** te lleva directamente a la pestaña **Almacenamiento** de ese host. Usa `omnitron --json system --node <node-id>` para obtener los mismos datos a través de la malla autenticada. Un fallo del kernel identifica los dispositivos afectados. Un técnico de hardware puede usar esas observaciones para distinguir una unidad fallida de problemas con la ranura, el controlador o la fuente de alimentación.

Las muestras repetidas actualizan el mismo incidente. Un nodo desconectado, un dispositivo ilegible o un espejo que aún se está reconstruyendo no pueden confirmar la recuperación. Una vez que el daemon observa la restauración de los dispositivos afectados o de sus espejos asociados, registra una transición de resolución. El daemon de origen entrega las transiciones críticas a través de su receptor de alertas configurado. El controlador muestra el incidente cuando el nodo se sincroniza. Actualiza primero el controlador y después los nodos supervisados. Los daemons más antiguos pueden informar el espacio libre sin informar la salud del hardware.

## Proceso, salud y requisitos previos de inicio {#process-health-and-start-prerequisites}

`stack list`, `stack status` y Console muestran el ciclo de vida del proceso por separado de la salud de la aplicación. **En ejecución** significa que los procesos esperados se observaron en línea; no demuestra que sus comprobaciones de dominio hayan pasado. **Saludable**, **Advertencia de salud**, **No saludable** y **Salud desconocida** describen esas comprobaciones. Una aplicación detenida deliberadamente tiene un estado de salud **Sin ejecutar**, en lugar de un fallo de sonda inventado.

El detalle del stack conserva la aplicación, el nodo físico y las comprobaciones fallidas o con advertencia. Una réplica saludable no puede ocultar una réplica no observada en otro nodo. Las mediciones faltantes y las lecturas fallidas de propietario/nodo permanecen como desconocidas. Los lectores locales concurrentes del stack comparten una observación de propietario, y un proceso reemplazado durante esa lectura no puede heredar la salud del proceso anterior. La CLI y Console usan la misma lectura mediante `stackHealthReading` y `healthLabel` de `@omnitron-dev/omnitron/stack-reading`.

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Requisitos previos de inicio** (`stack diagnose`) es una comprobación previa independiente de solo lectura: explica qué requeriría o cambiaría el inicio. No inicia aplicaciones y no puede establecer la salud de un lanzamiento futuro.

## Propiedad de la infraestructura del stack {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` y el diagnóstico de stack de Console inspeccionan la autoridad de aprovisionamiento antes de comprobar los servicios inferidos. Para la propiedad de infraestructura `controller` y `external`, **Propiedad de la infraestructura** explica quién posee el aprovisionamiento y las migraciones, y **Conexiones de la aplicación** permanece como **desconocido** hasta que se hayan comprobado realmente la accesibilidad del endpoint, las credenciales y el esquema. El nodo no crea bases de datos ni contenedores sustitutos para que esa lectura aparezca en verde. Las declaraciones de infraestructura en conflicto o un enlace de origen del controlador faltante bloquean el diagnóstico con un motivo de configuración. Consulta [propiedad de la infraestructura](./infrastructure.md#infrastructure-ownership).

## Conexión RPC y replicación {#rpc-connection-and-replication}

Ejecuta `omnitron node check <id>` o abre **Nodos → Diagnósticos**. Ambos utilizan la misma lectura de conexión. Una aplicación en ejecución, una máquina accesible por SSH y una sesión RPC autenticada en funcionamiento son observaciones independientes.

Las vistas de stacks y versiones informan **Inventario observado** o **Inventario no disponible**. Esto último significa que el controlador no pudo leer la propiedad de la aplicación; no demuestra que el host o el transporte estén desconectados. La topología conserva ese nodo como **desconocido**, y `stack status` informa su inventario como **no observado**. Usa el diagnóstico del nodo para distinguir un fallo de conexión de un propietario de proceso no disponible; la replicación puede permanecer activa mientras el inventario de la aplicación no esté disponible.

| Observación | Significado y siguiente paso |
| --- | --- |
| Conectado directamente / por SSH | Heartbeat RPC reciente y credencial de servicio verificada; comprueba la replicación por separado |
| Abriendo / autenticando | El establecimiento de la conexión está en curso |
| Desconectado / reintentando | Lee el error de transporte, el error de limpieza, la hora del próximo reintento y el número de intento |
| Heartbeat obsoleto | La accesibilidad actual es desconocida; un ping exitoso antiguo no indica el estado de salud actual |
| Poniéndose al día | La entrega está activa, pero la entrada pendiente más antigua tiene al menos 60 segundos |
| Entrega activa, antigüedad no disponible | Un nodo más antiguo informa confirmaciones, pero no puede demostrar la antigüedad de la cola; actualízalo para verificar el retraso |
| Replicación atrasada | Hay entradas esperando y no ha llegado ninguna confirmación en 60 segundos |
| Replicación con fallos | Inspecciona el error de lectura, ingesta o confirmación informado; las entradas en cola permanecen pendientes |
| Replicación desconocida | No hay ninguna conexión autenticada reciente ni una lectura de replicación actualizada disponible |

El nodo principal normalmente extrae datos cada 15 segundos. **En sincronía** significa una cola vacía. **Al día** requiere tanto una confirmación reciente como una entrada pendiente más antigua de menos de 60 segundos. Una confirmación reciente por sí sola no puede demostrar esto: un gran volumen atrasado de entradas antiguas puede seguir poniéndose al día. Los nodos más antiguos sin evidencia de antigüedad de la cola muestran **entrega activa, antigüedad de la cola no disponible**, en lugar de un estado de sincronización en verde. El detalle de diagnóstico incluye `oldestPendingAgeMs`, `lastSyncAgeMs` local del nodo (para evitar desfases de reloj) y `deliveryRatePerSecond` en una ventana móvil de 60 segundos, incluido el tiempo de inactividad. Solo contribuyen las filas recién confirmadas; las confirmaciones duplicadas no actualizan el progreso. Los fallos de lectura de la base de datos se propagan como no disponibles, nunca como una cola vacía. El campo heredado `connected` del nodo secundario representa su canal de envío opcional y no constituye evidencia sobre la replicación dirigida por el nodo principal. Una solicitud de estado fallida se muestra como **no disponible**, junto con su motivo.

El retransmisor de telemetría opcional tiene su propia observación explícita, interpretada de forma idéntica por la CLI y la Consola mediante `relayReading(data)` de `@omnitron-dev/omnitron/relay-reading`. Un controlador que usa un agregador de base de datos local informa **base de datos local** sin requerir un transporte remoto. Un retransmisor detenido, un destino faltante, un fallo de transporte o entradas descartadas permanecen visibles. Los workers informan **no aplicable** porque sus registros y métricas usan el buzón de salida de replicación durable; inspecciona su evidencia de confirmación más arriba. Esta es una respuesta explícita del nodo, nunca una inferencia a partir de un error de servicio faltante. Los nodos más antiguos sin este contrato, la autenticación fallida y las lecturas fallidas permanecen como **no disponible** con un motivo, sin contadores fabricados de pérdida cero.

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Los eventos de desconexión de Netron y los fallos de heartbeat activan la reconexión con retroceso de 5 segundos a 2 minutos. La limpieza del par y del túnel SSH se ejecutan de forma independiente y tienen un plazo combinado de cinco segundos, de modo que un cierre bloqueado no pueda deshabilitar los reintentos. Una conexión de reemplazo vuelve a autenticarse. `authenticated` pasa a ser verdadero solo después de que ese par acepte la credencial del servicio y se restablece al desconectarse. Las respuestas del par anterior no pueden sobrescribir su estado ni confirmar nuevo trabajo. Las operaciones RPC no se reproducen implícitamente; solo las operaciones idempotentes explícitamente reintentables optan por el reintento.

`OmnitronNodes.getMeshStatus()` incluye `lastHeartbeat`, `lastError`, `reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`, `lastSyncStatusError`, `lastPullError` y `lastPullAt`. Estas marcas de tiempo describen observaciones, no garantías entre sondeos. La Consola actualiza un cuadro de diálogo de diagnóstico abierto cada cinco segundos y pausa las solicitudes mientras está oculto u ocupado.

## Servicios clásicos y trabajo completado {#classic-services-and-completed-work}

Las aplicaciones iniciadas mediante `script` declaran `readiness` en su entrada de ecosistema. Sin ella permanecen como `degraded` con `readiness_not_configured`: `online` por sí solo no establece la preparación. Las aplicaciones nativas con arranque usan `hooks.onHealthCheck`; las sondas HTTP opcionales pueden complementar ese veredicto.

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

Una sonda HTTP requiere el estado esperado (200 por defecto), rechaza redirecciones y opcionalmente coincide con campos JSON exactos de nivel superior. Esto comprueba un contrato declarado, no todas las operaciones de negocio. Usa `/` sin `expect` para un frontend; usa campos de dominio para un servicio. Las respuestas están limitadas a 64 KiB; los diagnósticos nunca incluyen cuerpos de respuesta ni cadenas de consulta de URL. Se rechazan las credenciales en la URL.

Para un worker clásico en segundo plano, declara una sonda `heartbeat`:

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

Informa **después del trabajo real completado**, no mediante un temporizador independiente de ese trabajo:

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

Los fallos deben publicar `unhealthy` con comprobaciones fallidas con nombre y una sugerencia de recuperación. Un informe inicial `degraded` puede explicar que el primer ciclo aún está pendiente. Espera cada escritura; el asistente reemplaza de forma atómica un archivo con modo 0600. Es una operación nula fuera del supervisor cuando no hay ninguna ruta de informe configurada. No existe un heartbeat saludable automático. Establece el límite de frescura para cubrir el trabajo real más su intervalo normal de inactividad; un informe faltante, obsoleto, malformado o futuro hace fallar la preparación.

Omnitron pasa `OMNITRON_HEALTH_FILE` (resuelto respecto al `cwd` de la aplicación) y un nuevo `OMNITRON_RUN_ID` a cada inicio clásico. Los envoltorios deben heredar estas variables. Se rechaza un informe de un inicio anterior. Otros lenguajes pueden publicar de forma atómica el mismo contrato JSON UTF-8:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` es la hora Unix en milisegundos al finalizar; usa la hora real, no este ejemplo. Los informes aceptan entre 1 y 32 comprobaciones con nombre y como máximo 64 KiB. Se rechazan los enlaces simbólicos y los archivos especiales. Un fallo general no puede ocultarse mediante comprobaciones exitosas. Los workers con arranque usan el hook de salud de Titan en lugar de archivos de heartbeat.

Las mediciones se realizan bajo demanda por los lectores de salud. Las lecturas concurrentes comparten una sonda; los resultados se almacenan en caché durante `intervalMs` (5 segundos por defecto). Un cambio en la configuración o un nuevo inicio invalida esa caché. Las transiciones de estado producen eventos `application.readiness.changed` en el registro del daemon. El comando `health` de la CLI, las sondas declaradas `health-check` y la Consola utilizan estas mismas mediciones. Después de añadir una declaración de heartbeat, reinicia su worker para recibir las variables del canal.

### Versiones inmutables {#immutable-releases}

Un operador puede añadir preparación HTTP sin editar una versión instalada. En el archivo `~/.omnitron/config.json` del nodo, `applicationReadiness` asigna nombres calificados exactos de aplicaciones al mismo contrato de sonda. Por ejemplo:

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

Combina este campo en la configuración existente del daemon; no reemplaces otros ajustes. Un reinicio controlado del daemon lo activa. Se rechazan los comodines y la inyección de heartbeat. Esta es una alternativa de respaldo cuando la aplicación no tiene declaración de preparación; una declaración propia de la aplicación tiene prioridad. La salud de dominio nativa siempre se conserva. Una nueva versión de la aplicación debe declarar su propio contrato, lo que permite eliminar este respaldo del operador durante el despliegue normal.

## Estado de contenedores e intención del stack {#container-state-and-stack-intent}

El indicador de Docker lee Docker y el registro local de stacks. Los contenedores de un stack local habilitado o en ejecución son obligatorios: los contenedores faltantes o detenidos hacen fallar la salud. Las comprobaciones de salud en estado no saludable o iniciándose permanecen visibles. Un contenedor detenido limpiamente de un stack local conocido y deshabilitado se informa como intencionalmente inactivo; su antiguo healthcheck fallido no se trata como un fallo actual. Esto nunca inicia, elimina ni recrea contenedores. Un contenedor detenido omitido del **inventario actual del reconciliador** de su stack activo se informa como retirado. Un nombre de stack coincidente por sí solo no puede demostrar el retiro. Un contenedor retirado que sigue en ejecución permanece como una advertencia, y los contenedores obligatorios faltantes siguen fallando.

La propiedad desconocida es una advertencia, no una prueba de que un contenedor sea innecesario. La configuración sin cargar, los stacks no registrados y las lecturas fallidas del estado deseado permanecen explícitos. Inspecciona la configuración del proyecto, el inicio del stack y los registros de los contenedores antes de cambiar la intención. La falta de disponibilidad de Docker hace fallar el indicador incluso cuando un estado en caché del reconciliador afirmaba estar listo. Se conservan todos los motivos de fallo simultáneos.

## Preparación de dominio {#domain-readiness}

El estado del proceso y la preparación responden a preguntas diferentes. `online` significa que el proceso supervisado está en ejecución. Un worker con un bucle de eventos funcional puede seguir siendo incapaz de confirmar datos o completar su operación de negocio.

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

Nombra la dependencia o el flujo que falló. Incluye el código de error estable, la condición observada, el efecto sobre el servicio y la siguiente comprobación útil. Devuelve estos datos en `checks[].message`; un objeto privado `details` no se reenvía como comprobaciones de diagnóstico. El daemon antepone los nombres de aplicación/proceso y lleva los mismos mensajes a `omnitron health <app>` y a la vista de salud de aplicaciones de la Consola.

- Comprueba el trabajo exitoso y la frescura, no solo la conectividad. Redis puede responder a `PING` mientras rechaza escrituras por OOM; un recopilador puede recibir eventos sin confirmar ninguno de ellos.
- Ten en cuenta cada flujo requerido. Los resultados faltantes, los ciclos obsoletos y las respuestas ilegibles no deben pasar a saludables mediante una lista vacía o un estado predeterminado.
- Conserva el veredicto de fallo de un worker al adaptar un formato de salud anterior. No lo promuevas a saludable porque el adaptador no pueda identificar la causa.
- Registra las transiciones de fallo y recuperación con el registrador estructurado de Titan. Incluye la identidad del recurso y la evidencia, suprime los sondeos saludables sin cambios y evita secretos y cargas útiles de solicitud sin procesar.
- Restaura la salud solo después de que el trabajo requerido tenga éxito. Reconectar un origen puede dejar una ventana de datos incompleta durante varios minutos; conserva esa explicación hasta que la ventana sea utilizable. No borres la evidencia de fallos ni inventes datos faltantes.

Para agrupar comprobaciones de dominio ya completadas en un único `AppHealthAnswer` sin repetir sondas (conservando los fallos no críticos tolerados), usa `aggregateAppHealth(checks, { running, nonCritical })` exportado desde `@omnitron-dev/omnitron/health`.

Para verificar las tablas, columnas y claves externas de PostgreSQL requeridas durante el inicio sin incorporar el entorno de ejecución del daemon de Omnitron, importa el verificador de esquema independiente desde `@omnitron-dev/omnitron/readiness` (reexportado desde `@omnitron-dev/titan-database/readiness`):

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

Para experimentos registrados, coloca los adaptadores de diagnóstico fuera de los artefactos inmutables de los workers. Verifica los artefactos fijados antes y después de la activación, y reinicia únicamente el worker afectado. La recuperación operativa no debe crear silenciosamente una nueva implementación bajo una identidad de experimento existente.

## Supervisa el mantenimiento con el mismo contrato de salud {#supervise-maintenance-with-the-same-health-contract}

Declara el mantenimiento de la infraestructura como una aplicación del ecosistema cuando necesite un ciclo de vida independiente. Usa Titan Scheduler para los intervalos, la prevención de solapamientos y el apagado. Devuelve comprobaciones con nombre a través de `onHealthCheck`, de modo que la CLI y Console reporten la misma política, el último intento completado, la capacidad de las dependencias y la acción de recuperación. Un tick del planificador por sí solo no es prueba de que su operación haya tenido éxito.

Para un pipeline de flujos duradero, una política de limpieza segura necesita tanto un límite de antigüedad como el acuse de recibo de cada grupo de consumidores. Inspecciona las posiciones de los grupos y las entradas pendientes de forma atómica con la eliminación; un límite calculado por una observación previa puede estar ya obsoleto. Rechaza la limpieza cuando falte el consumidor de diario requerido. Acota el trabajo por ciclo y reintenta recalculando el límite tras una respuesta perdida. Configura por defecto un componente de mantenimiento reutilizable en modo de observación; haz de la eliminación activa una política de despliegue explícita.

La recuperación de capacidad debe seguir siendo posible cuando se rechazan las escrituras normales. Por ejemplo, el recorte de flujo en línea adjunto a `XADD` no puede liberar memoria cuando Redis rechaza toda la escritura con OOM. Prueba la limpieza independiente bajo ese fallo real, así como con entradas pendientes, trabajo pendiente sin leer, múltiples consumidores y creación de consumidores entre la observación y la ejecución. Un indicador de capacidad debe leer el presupuesto de escritura y conservar el fallo hasta que se reanude el trabajo útil.

Registra las transiciones de estado y los resúmenes de trabajo acotados, no cada sondeo exitoso. Muestra el modo de solo observación y la limpieza bloqueada como preparación degradada, con el motivo por el que se retuvieron los datos. Mantén el mantenimiento separado de los artefactos de aplicación inmutables cuando un cambio en la política operativa no deba alterar la implementación registrada de un experimento. Documenta también los límites de retención del propio productor; una guarda de mantenimiento no puede prometer garantías más sólidas que el pipeline completo.

## Un único contrato independiente del transporte {#one-transport-independent-contract}

Importa desde `@omnitron-dev/omnitron/diagnostics`, o desde `@omnitron-dev/titan/diagnostics` en una aplicación Titan independiente.

- `DiagnosticFinding`: `id` estable, severidad, título, evidencia y remedio opcional.
- `DiagnosticEvent`: un hallazgo más `eventId`, marca de tiempo, origen, estado activado/resuelto e identificadores opcionales de correlación o recurso.
- `DiagnosticSink.deliver(event)`: devuelve un recibo de encolado/duplicado o rechaza la entrega.
- `describeError`: formateo de causas anidadas acotado y seguro ante ciclos, incluyendo `AggregateError` y códigos de controladores de base de datos. `describeError(error, 0, sensitiveValues)` también censura los valores de credenciales suministrados antes de truncar los mensajes o las causas anidadas; úsalo cuando un error de subproceso pueda incluir credenciales como argumentos posicionales.
- `sanitizeDiagnostic`: valida el contrato, filtra campos según una lista de permitidos, censura formas comunes de credenciales y acota el texto y la evidencia antes de la entrega.

Envía únicamente hechos operativos. La censura de credenciales es una defensa, no un permiso para incluir cuerpos de solicitudes, datos personales, literales SQL o metadatos arbitrarios. El adaptador no reenvía trazas de pila sin procesar, cabeceras ni objetos de carga útil.

## Adaptador opcional de notificaciones de Titan {#optional-titan-notification-adapter}

Las integraciones específicas de mensajería están separadas deliberadamente. El puente universal utiliza un transporte `titan-notifications` configurado, su cola, su política de reintentos y su DLQ. No crea ningún motor de entrega competidor ni envía nada hasta que se conecta e invoca explícitamente.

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

Registra un consumidor antes de publicar. Los mensajes usan el tipo `operational.diagnostic` y los metadatos `schemaVersion: 1`. El canal predeterminado es `diagnostics.operational`; los eventos críticos y de error solicitan prioridad urgente/alta. La deduplicación usa la identidad del evento y la transición con una ventana de transporte de 24 horas. Reutiliza la misma identidad entre reintentos. La entrega fuera de esa ventana puede duplicarse y los receptores deben seguir siendo idempotentes. Un recibo de encolado acusa recibo únicamente al bróker. El acuse de recibo del consumidor, los reintentos y el manejo de la DLQ determinan la entrega posterior; no se afirma ninguna garantía de entrega exactamente una vez de extremo a extremo.

`DiagnosticDeliveryError` significa que no hay consumidor o que la publicación no está confirmada. Un flujo fallido rechaza toda la distribución múltiple, incluso si otros flujos la aceptaron. Reintenta con la misma identidad de evento: los flujos confirmados deduplican el reintento, mientras que los flujos fallidos pueden aceptarlo. Los fallos de Redis y los acuses de recibo inválidos nunca cuentan como duplicados. Las causas del transporte se conservan con censura de credenciales, incluido un observador de errores que falle junto con la publicación. Esto permite que un productor duradero existente conserve su registro pendiente hasta que todos los flujos coincidentes acusen recibo del evento.

Las claves de deduplicación explícitas conservan la puntuación mediante codificación porcentual. Al actualizar, las claves modificadas previamente mediante sustitución por guiones bajos inician una nueva ventana de deduplicación en el bróker. La idempotencia del consumidor debe cubrir los reintentos que crucen ese límite de despliegue.

## Conecta la bandeja de salida de alertas existente de Omnitron {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` convierte la carga útil de `monitoring.alertSink` al contrato compartido. Llámalo desde el método expuesto configurado como tu receptor de alertas. Conserva identidades estables entre reintentos y produce identidades de evento separadas para activación y resolución.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

La bandeja de salida de alertas entrega actualmente las transiciones de alertas críticas a los receptores configurados. Este adaptador no reenvía automáticamente todas las líneas de registro ni los hallazgos en tiempo de ejecución. Su marca de tiempo registra la recepción en el adaptador; la identidad original de la alerta sigue estando disponible para la correlación. El enrutamiento de mensajería, las credenciales, la política de destinatarios y el escalado son responsabilidades que el consumidor debe añadir por separado.

## Lista de verificación de inyección de fallos {#failure-injection-checklist}

Prueba el acceso denegado, una base de datos inaccesible, un fallo de reversión, la ausencia de un consumidor de alertas, un manejador de eventos rechazado y la recuperación tras cada fallo transitorio. Comprueba la causa original, el estado de salud y el código de salida, y luego verifica que los reintentos no repitan efectos ya confirmados. [Garantías de migración](migrations.md) describe los límites de transacciones y sumas de comprobación utilizados por todas las capas del framework.


## Agotamiento de almacenamiento y propiedad de ejecución {#storage-exhaustion-and-execution-ownership}

Una escritura de estado fallida en segundo plano se observa de inmediato y la retiene el propietario residente. No se convierte en un rechazo de promesa no controlado. Las instantáneas del propietario reportan las escrituras pendientes, el recuento de escrituras fallidas y el error de persistencia actual; `execution.state-persistence` pone el mismo hallazgo a disposición en la salud de la CLI y Console. Una instantánea **completa** o un borrado posterior con éxito puede recuperar la durabilidad del estado actual. Hasta entonces, el vaciado de estado del propietario rechaza la operación y no se puede certificar un apagado limpio.

El indicador de salud `log-sinks` reporta los fallos de destino del backend y las brechas de bytes. `execution.log-sinks` reporta la evidencia equivalente del propietario residente. Los diarios sanos siguen recibiendo registros cuando otro destino está lleno. Las escrituras posteriores exitosas no borran los bytes anteriores no confirmados o descartados, y el texto de error del transporte personalizado se excluye de la respuesta de salud. Inspecciona la capacidad de los receptores y los diarios retenidos antes de afirmar una completitud histórica.

Un código de salida cero del backend por sí solo no demuestra un apagado intencionado de la plataforma. Cuando el propietario desaparece, el supervisor requiere un recibo `clean:true` que coincida con el PID del propietario observado y el arranque actual del host antes de salir como detenido. Un recibo sucio, ausente u obsoleto mantiene al guardián bloqueado con un motivo de conciliación; nunca lanza otro propietario sobre procesos de aplicación supervivientes. Si no se puede escribir el propio archivo de estado del supervisor, su estado privado retiene ese fallo de persistencia en memoria.

En maestros gestionados con `storageRoots` virtuales, `ControllerMetricsStorage` protege las reservas del host difiriendo las escrituras de métricas en PostgreSQL por debajo de la marca de reserva `1/16` (manteniendo activos los barridos de retención) y limitando los indicadores periódicos repetidos (`sampledOut` frente a `droppedSamples`; consulta [protección de reservas de host virtual](./observability.md#virtual-host-reserve-protection)). Los planificadores por lotes de confianza respaldados por [`openStorageJournal`](./infrastructure.md#trusted-storage-jobs) lanzan `StorageJournalFullError` (`reason: 'limit' | 'storage'`) cuando se alcanza la cuota del diario o el límite de ranuras y concilian los envíos interrumpidos mediante `reconcile(id)` sin emitir nuevas reservas.
