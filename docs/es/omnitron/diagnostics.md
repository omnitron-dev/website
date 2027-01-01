---
id: "es/omnitron/diagnostics"
slug: "/es/docs/omnitron/diagnostics"
title: "Diagnóstico operativo"
description: "Interprete un hallazgo de diagnóstico, rastree su evidencia y verifique la recuperación en la CLI o en Console."
locale: "es"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "761f281fdd0d671c"
---

# Diagnóstico operativo {#operational-diagnostics}

Un diagnóstico debe indicar qué falló, qué se observó y qué puede restaurar el
servicio. Omnitron utiliza el mismo contrato de hallazgos en los comandos, el
estado de salud en tiempo de ejecución y los adaptadores de notificación. La
captura no significa recuperación, y la aceptación por parte del bróker no
significa que una persona haya recibido el mensaje.

`doctor` comprueba el esquema completo de la base de datos interna, incluida la
tabla `metrics_samples` de Titan. La comprobación de tipos de prueba normal
verifica que la lista de tablas requeridas cubra tanto las tablas heredadas de
los módulos como las tablas propias de Omnitron. Una tabla de métricas faltante
es un hallazgo de base de datos, no un gráfico vacío y saludable.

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

`doctor --volumes-only` inspecciona bajo demanda los volúmenes montados en el
host (agrupando por huella digital de socket, dispositivo e ID de sistema de
archivos, y marcando `capacityVaries`, `infra.minio-capacity`,
`infra.storage-reserve`, `infra.volume-capacity` e `infra.health-probe`),
mientras que `--compare-volumes <file>` compara las diferencias respecto a una
instantánea de volúmenes guardada (`infra.volume-comparison`).

Los diagnósticos de nodos de Console muestran los mismos indicadores de salud
que la CLI. El indicador `runtime-diagnostics` conserva los fallos en tiempo de
ejecución sin resolver. Expanda **Evidencia y recuperación** para ver las causas,
el número de ocurrencias y los siguientes pasos; el enlace de registro conserva
el nodo seleccionado. Al cambiar de nodo se borran de inmediato las lecturas del
nodo anterior. El diálogo muestra un estado de carga hasta que el nodo
seleccionado responde, y una solicitud anterior no puede sobrescribir una
comprobación más reciente.

| Límite de fallo | Evidencia y respuesta |
| --- | --- |
| Proceso de la aplicación | Titan clasifica los errores operativos y controla el apagado; Omnitron supervisa el estado del proceso y captura los registros |
| Proceso del demonio | Los rechazos no manejados, las excepciones no capturadas y los fallos de inicio producen diagnósticos estructurados y redactados |
| Trabajo programado | La limpieza de sesiones, las métricas, la evaluación de alertas, el latido de la flota, la rotación de registros y la replicación conservan el estado de fallo hasta que se complete una ejecución exitosa |
| Dependencias de inicio | Las migraciones fallidas, el registro faltante del planificador, la telemetría, las trazas y la elección de líder permanecen visibles en el estado de salud |
| Base de datos | El rechazo de consultas, las causas anidadas, los códigos del controlador, los fallos de transacción/reversión y la integridad de las migraciones siguen siendo distinguibles |
| Observadores de eventos | Los fallos asíncronos regulares y con comodines llegan al llamador; los fallos de observadores del ciclo de vida de notificaciones degradan la salud sin reenviar los mensajes ya entregados |
| Entrega de alertas | La bandeja de salida de alertas existente conserva las transiciones pendientes y registra los fallos de entrega, incluidos los consumidores ausentes |
| Transporte de notificaciones | El adaptador de diagnóstico distingue entre publicación en cola, duplicada, consumidor no disponible y publicación fallida |

La salud en tiempo de ejecución es una proyección acotada de este proceso
demonio, no un segundo almacén de eventos persistente. Conserva como máximo 100
códigos de diagnóstico activos y cuenta las repeticiones. El registro del
demonio es el registro persistente. Los registros desalojados se notifican como
pérdida de cobertura de proyección; el reinicio borra el estado local del
proceso, no el registro. Los fallos no manejados no se declaran recuperados
automáticamente. Los trabajos periódicos borran su propio hallazgo solo después
de su siguiente ejecución exitosa.

El límite de emergencia de stderr utiliza escrituras síncronas nativas. Un disco
lleno, una tubería cerrada o un descriptor no escribible no puede emitir un error
de flujo no manejado y terminar al propietario mientras informa de otro fallo.
Las escrituras fallidas conservan su recuento, el último error y la marca de
tiempo en el estado de salud de `runtime-diagnostics`, incluso después de que se
resuelva el hallazgo original. Estos registros permanecen en memoria acotada; el
almacenamiento no disponible significa que no se registran de forma duradera. El
siguiente intento de salida exitoso borra el error de salida actual, mientras que
el recuento de fallos permanece. La salud del receptor del registrador de Titan y
el diario de registros duradero informan de sus propios fallos asíncronos y
confirmaciones de escritura; aceptar una llamada de registro no demuestra
persistencia.

El monitor de procesos observa las excepciones sin reemplazar la política de
apagado de Titan. Una excepción fatal no se vuelve segura por registrarla. Un
estado saludable tampoco demuestra la corrección de la aplicación: registre
comprobaciones de salud del dominio y supervise su cobertura. Los demonios más
antiguos sin el indicador de tiempo de ejecución aparecen como cobertura no
examinada en `doctor`.

## Un host en ejecución con un disco fallido {#host-storage-health}

*Disponible desde Omnitron 0.4.15.*

Un servidor puede seguir respondiendo solicitudes después de perder un lado de un espejo de dos discos. El disco restante atiende lecturas y escrituras, pero otro fallo puede dejar la matriz fuera de línea. Un gráfico de espacio libre o una comprobación de salud exitosa de la aplicación no pueden indicarle cuántas copias de los datos quedan.

Cada demonio de Linux lee su propio inventario de almacenamiento del kernel en el intervalo de supervisión. La regla integrada **Almacenamiento Linux degradado** abre una alerta crítica en el primer fallo confirmado. Para un espejo RAID1, estas tres observaciones pueden aparecer en el mismo incidente.

| Observación del kernel | Interpretación del operador |
| --- | --- |
| `md0` informa `degraded=1` y uno de dos miembros sincronizados | El espejo ha perdido redundancia. |
| `nvme1` informa `state=dead` | Linux ya no puede utilizar ese controlador. |
| `nvme1n1` informa `sectors=0` | El espacio de nombres actualmente no expone capacidad utilizable. |

Abra **Alertas** para identificar el nodo que informa. Con acceso de lectura del sistema, **Inspeccionar almacenamiento** lo lleva directamente a la pestaña **Almacenamiento** de ese host. Utilice `omnitron --json system --node <node-id>` para obtener los mismos datos a través de la malla autenticada. Un fallo del kernel identifica los dispositivos afectados. Un técnico de hardware puede usar esas observaciones para distinguir una unidad fallida de problemas con la ranura, el controlador o la fuente de alimentación.

Las muestras repetidas actualizan el mismo incidente. Un nodo desconectado, un dispositivo ilegible o un espejo que aún se está reconstruyendo no pueden confirmar la recuperación. Una vez que el demonio observa la restauración de los dispositivos afectados o sus espejos asociados, registra una transición resuelta. El demonio de origen entrega las transiciones críticas a través de su receptor de alertas configurado. El controlador muestra el incidente cuando el nodo se sincroniza. Actualice primero el controlador y después los nodos supervisados. Los demonios más antiguos pueden informar sobre el espacio libre sin informar sobre el estado de salud del hardware.

## Proceso, salud y requisitos previos de inicio {#process-health-and-start-prerequisites}

`stack list`, `stack status` y Console muestran el ciclo de vida del proceso
separado de la salud de la aplicación. **En ejecución** significa que los
procesos esperados se observaron en línea; no demuestra que hayan pasado sus
comprobaciones de dominio. **Saludable**, **Advertencia de salud**,
**No saludable** y **Salud desconocida** describen esas comprobaciones. Una
aplicación detenida deliberadamente tiene un estado de salud
**No en ejecución**, en lugar de un fallo de sonda inventado.

El detalle del stack conserva la aplicación, el nodo físico y las
comprobaciones fallidas o con advertencia. Una réplica saludable no puede ocultar
una réplica no observada en otro nodo. Las mediciones faltantes y las lecturas
fallidas del propietario o del nodo permanecen como desconocidas. Los lectores
locales concurrentes del stack comparten una observación del propietario, y un
proceso reemplazado durante esa lectura no puede heredar la salud del proceso
anterior. La CLI y Console utilizan la misma lectura mediante
`stackHealthReading` y `healthLabel` desde `@omnitron-dev/omnitron/stack-reading`.

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Requisitos previos de inicio** (`stack diagnose`) es una comprobación previa
independiente y de solo lectura: explica qué requeriría o cambiaría el inicio.
No inicia aplicaciones y no puede establecer la salud de un lanzamiento futuro.

## Propiedad de la infraestructura del stack {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` y el diagnóstico de stack de Console
inspeccionan la autoridad de aprovisionamiento antes de comprobar los servicios
inferidos. Para la propiedad de infraestructura `controller` y `external`,
**Propiedad de la infraestructura** explica quién posee el aprovisionamiento y
las migraciones, y **Conexiones de la aplicación** permanece como
**desconocido** hasta que se hayan comprobado realmente la accesibilidad del
endpoint, las credenciales y el esquema. El nodo no crea bases de datos o
contenedores sustitutos para que esa lectura aparezca en verde. Las
declaraciones de infraestructura en conflicto o un enlace de origen del
controlador faltante bloquean el diagnóstico con un motivo de configuración.
Consulte [propiedad de la infraestructura](./infrastructure.md#infrastructure-ownership).

## Conexión RPC y replicación {#rpc-connection-and-replication}

Ejecute `omnitron node check <id>` o abra **Nodos → Diagnósticos**. Ambos utilizan la
misma lectura de conexión. Una aplicación en ejecución, una máquina accesible por SSH y una
sesión RPC autenticada en funcionamiento son observaciones independientes.

Las vistas de pila y de versión informan **Inventario observado** o **Inventario no disponible**.
Esto último significa que el controlador no pudo leer la propiedad de la aplicación; no
demuestra que el host o el transporte estén fuera de línea. La topología conserva ese nodo como
**desconocido**, y `stack status` informa su inventario como **no observado**. Utilice los
diagnósticos de nodo para distinguir un fallo de conexión de un propietario de proceso no
disponible; la replicación puede permanecer activa mientras el inventario de aplicaciones no esté disponible.

| Observación | Significado y siguiente paso |
| --- | --- |
| Conectado directamente / mediante SSH | Latido RPC reciente y una credencial de servicio verificada; compruebe la replicación por separado |
| Abriendo / autenticando | El establecimiento de la conexión está en curso |
| Desconectado / reintentando | Lea el error de transporte, el error de limpieza, la hora del próximo reintento y el número de intento |
| Latido obsoleto | Se desconoce la accesibilidad actual; un ping exitoso antiguo no indica el estado de salud actual |
| Poniéndose al día | La entrega está activa, pero la entrada pendiente más antigua tiene al menos 60 segundos |
| Entrega activa, antigüedad no disponible | Un nodo más antiguo informa confirmaciones, pero no puede demostrar la antigüedad de la cola; actualícelo para verificar el retraso |
| Replicación atrasada | Hay entradas en espera y no ha llegado ninguna confirmación durante 60 segundos |
| Replicación con fallos | Inspeccione el error informado de lectura, ingesta o confirmación; las entradas en cola permanecen pendientes |
| Replicación desconocida | No hay disponible ninguna conexión autenticada reciente ni una lectura de replicación actualizada |

El maestro normalmente extrae datos cada 15 segundos. **En sincronía** significa una cola vacía.
**Al día** requiere tanto una confirmación reciente como una entrada pendiente más antigua
menor a 60 segundos. Una confirmación reciente por sí sola no puede demostrar esto: un gran
acumulado antiguo puede seguir poniéndose al día. Los nodos más antiguos sin evidencia de
antigüedad de cola muestran **entrega activa, antigüedad de cola no disponible**, en lugar de un estado de sincronización en verde.
El detalle de diagnóstico incluye `oldestPendingAgeMs`, `lastSyncAgeMs` local del nodo
(para evitar desfases de reloj) y `deliveryRatePerSecond` en una ventana móvil de 60 segundos,
incluyendo el tiempo de inactividad. Solo las filas recién confirmadas contribuyen; las confirmaciones
duplicadas no actualizan el progreso. Los fallos de lectura de la base de datos se propagan como
no disponibles, nunca como una cola vacía. El campo heredado `connected` del esclavo
representa su canal de envío opcional y no es evidencia sobre la replicación dirigida por el maestro.
Una solicitud de estado fallida se muestra como **no disponible**, con su motivo.

El retransmisor de telemetría opcional tiene su propia observación explícita, interpretada
de forma idéntica por la CLI y Console mediante `relayReading(data)` de
`@omnitron-dev/omnitron/relay-reading`. Un controlador que utiliza
un agregador de base de datos local informa **base de datos local** sin requerir un transporte
remoto. Un retransmisor detenido, un destino faltante, un fallo de transporte o entradas descartadas
permanecen visibles. Los workers informan **no aplicable** porque sus registros y
métricas utilizan el buzón de salida de replicación duradero; inspeccione su evidencia de confirmación
más arriba. Esta es una respuesta explícita del nodo, nunca una inferencia a partir de un error de servicio
faltante. Los nodos más antiguos sin este contrato, las autenticaciones fallidas y las lecturas fallidas
permanecen como **no disponible** con un motivo, sin contadores fabricados de pérdida cero.

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Los eventos de desconexión de Netron y los fallos de latido activan la reconexión con retroceso exponencial
de 5 segundos a 2 minutos. La limpieza de pares y de túneles SSH se ejecuta de forma independiente y
tiene un plazo combinado de cinco segundos, de modo que un cierre bloqueado no pueda deshabilitar los reintentos.
Una conexión de reemplazo vuelve a autenticarse. `authenticated` pasa a ser verdadero solo
después de que ese par acepta la credencial de servicio y se restablece al desconectarse. Las respuestas del par anterior no pueden
sobrescribir su estado ni confirmar nuevo trabajo. Las operaciones RPC no se reproducen
implícitamente; solo las operaciones explícitamente reintentables e idempotentes optan por el reintento.

`OmnitronNodes.getMeshStatus()` incluye `lastHeartbeat`, `lastError`,
`reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`,
`lastSyncStatusError`, `lastPullError` y `lastPullAt`. Estas marcas de tiempo describen
observaciones, no garantías entre sondeos. Console actualiza un diálogo de diagnóstico abierto
cada cinco segundos y pausa las solicitudes mientras está oculto u ocupado.

## Servicios clásicos y trabajo completado {#classic-services-and-completed-work}

Las aplicaciones iniciadas mediante `script` declaran `readiness` en su entrada de ecosistema.
Sin ella permanecen en `degraded` con `readiness_not_configured`:
`online` por sí solo no establece la preparación. Las aplicaciones de arranque nativo utilizan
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

Una sonda HTTP requiere el estado esperado (200 por defecto), rechaza redirecciones
y opcionalmente coincide con campos JSON exactos de nivel superior. Esto comprueba un contrato
declarado, no todas las operaciones de negocio. Utilice `/` sin `expect` para un frontend;
utilice campos de dominio para un servicio. Las respuestas están limitadas a 64 KiB; los diagnósticos
nunca incluyen cuerpos de respuesta ni cadenas de consulta de URL. Se rechazan las credenciales en la URL.

Para un worker clásico en segundo plano, declare una sonda `heartbeat`:

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

Informe **después de completar trabajo real**, no mediante un temporizador independiente de ese trabajo:

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

Los fallos deben publicar `unhealthy` con comprobaciones fallidas con nombre y una pista de recuperación.
Un informe inicial `degraded` puede explicar que el primer ciclo aún está pendiente.
Espere cada escritura; el asistente reemplaza atómicamente un archivo con modo 0600. No realiza ninguna operación
fuera del supervisor cuando no hay una ruta de informe configurada. No existe un latido
saludable automático. Establezca el límite de vigencia para cubrir el trabajo real más su intervalo
normal de inactividad; un informe faltante, obsoleto, malformado o futuro hace fallar la preparación.

Omnitron pasa `OMNITRON_HEALTH_FILE` (resuelto respecto al `cwd` de la aplicación)
y un nuevo `OMNITRON_RUN_ID` a cada lanzamiento clásico. Los envoltorios deben heredar estas
variables. Se rechaza un informe de un lanzamiento anterior. Otros lenguajes pueden
publicar atómicamente el mismo contrato JSON UTF-8:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` es el tiempo Unix en milisegundos al finalizar; utilice la hora real,
no este ejemplo. Los informes aceptan de 1 a 32 comprobaciones con nombre y como máximo 64 KiB. Se rechazan
los enlaces simbólicos y los archivos especiales. Un fallo general no puede ocultarse mediante comprobaciones
aprobadas. Los workers de arranque nativo utilizan el hook de salud de Titan en lugar de archivos de latido.

Las mediciones son impulsadas por demanda por los lectores de salud. Las lecturas concurrentes comparten una
sonda; los resultados se almacenan en caché durante `intervalMs` (5 segundos por defecto). Una configuración
cambiada o un lanzamiento invalidan esa caché. Las transiciones de estado producen
eventos de registro del daemon `application.readiness.changed`. La CLI `health`, las sondas declaradas
`health-check` y Console utilizan estas mismas mediciones. Después de añadir una
declaración de latido, reinicie su worker para recibir las variables de canal.

### Versiones inmutables {#immutable-releases}

Un operador puede añadir preparación HTTP sin editar una versión instalada. En el archivo
`~/.omnitron/config.json` del nodo, `applicationReadiness` asigna nombres de aplicación exactos calificados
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

Fusione este campo en la configuración existente del daemon; no reemplace otros
ajustes. Un reinicio controlado del daemon lo activa. Se rechazan los comodines y la inyección de
latidos. Esta es una alternativa de respaldo cuando la aplicación no tiene una declaración de
preparación; una declaración propia de la aplicación tiene prioridad. La salud nativa del dominio
siempre se conserva. Una nueva versión de la aplicación debe declarar su propio
contrato, permitiendo eliminar esta alternativa del operador durante el despliegue normal.

## Estado de los contenedores e intención de la pila {#container-state-and-stack-intent}

El indicador de Docker lee Docker y el registro de pilas local. Los contenedores de una
pila local habilitada o en ejecución son obligatorios: los contenedores faltantes o detenidos hacen fallar
la salud. Las comprobaciones de salud con estado no saludable o iniciándose permanecen visibles. Un contenedor
detenido limpiamente de una pila local conocida y deshabilitada se informa como inactivo intencionalmente;
su antigua comprobación de salud fallida no se trata como un fallo actual. Esto nunca
inicia, elimina ni recrea contenedores. Un contenedor detenido omitido del **inventario actual del conciliador**
de su pila activa se informa como retirado. Un nombre de pila coincidente
por sí solo no puede demostrar el retiro. Un contenedor retirado que sigue ejecutándose
permanece como advertencia, y los contenedores obligatorios faltantes siguen fallando.

Una propiedad desconocida es una advertencia, no una prueba de que un contenedor sea innecesario.
La configuración sin cargar, las pilas sin registrar y las lecturas fallidas del estado deseado permanecen
explícitas. Inspeccione la configuración del proyecto, el inicio de la pila y los registros del contenedor antes de
cambiar la intención. La indisponibilidad de Docker hace fallar el indicador incluso cuando un estado en caché
del conciliador indicaba preparación. Se conservan todos los motivos de fallo simultáneos.

## Preparación del dominio {#domain-readiness}

El estado del proceso y la preparación responden a preguntas diferentes. `online` significa que el
proceso supervisado está en ejecución. Un worker con un bucle de eventos funcional aún puede ser
incapaz de confirmar datos o completar su operación de negocio.

Implemente `hooks.onHealthCheck(app)` en el arranque y devuelva el contrato público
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

Nombre la dependencia o el flujo fallido. Incluya el código de error estable, la condición
observada, el efecto sobre el servicio y la siguiente comprobación útil. Devuelva esto en
`checks[].message`; un objeto `details` privado no se reenvía como comprobaciones de
diagnóstico. El daemon antepone los nombres de aplicación/proceso y lleva los mismos
mensajes a `omnitron health <app>` y a la vista de salud de aplicaciones de Console.

- Sondee el trabajo exitoso y la vigencia, no solo la conectividad. Redis puede responder
  `PING` mientras rechaza escrituras con OOM; un recopilador puede recibir eventos sin
  confirmar ninguno de ellos.
- Contabilice cada flujo obligatorio. Los resultados faltantes, los ciclos obsoletos y las respuestas
  ilegibles no deben volverse saludables mediante una lista vacía o un estado predeterminado.
- Conserve el veredicto de fallo de un worker al adaptar una forma de salud anterior. No lo
  promueva porque el adaptador no pueda identificar la causa.
- Registre las transiciones de fallo y recuperación con el registrador estructurado de Titan. Incluya
  la identidad del recurso y la evidencia, suprima los sondeos saludables sin cambios y evite
  secretos y cargas útiles de solicitud sin procesar.
- Restaure la salud solo después de que el trabajo obligatorio tenga éxito. Reconectar una fuente
  puede dejar una ventana de datos incompleta durante varios minutos; conserve esa explicación
  hasta que la ventana sea utilizable. No borre la evidencia de fallo ni invente datos faltantes.

Para agrupar comprobaciones de dominio ya completadas en un único `AppHealthAnswer` sin
repetir sondas (conservando los fallos no críticos tolerados), utilice
`aggregateAppHealth(checks, { running, nonCritical })` exportado desde
`@omnitron-dev/omnitron/health`.

Para verificar las tablas, columnas y claves foráneas obligatorias de PostgreSQL durante el inicio
sin incorporar el entorno de ejecución del daemon de Omnitron, importe el comprobador de esquema
independiente desde `@omnitron-dev/omnitron/readiness` (reexportado desde
`@omnitron-dev/titan-database/readiness`):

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

Para experimentos registrados, coloque los adaptadores de diagnóstico fuera de los artefactos de worker
inmutables. Verifique los artefactos fijados antes y después de la activación, y reinicie
únicamente el worker afectado. La recuperación operativa no debe crear silenciosamente una nueva
implementación bajo una identidad de experimento existente.

## Supervisa el mantenimiento con el mismo contrato de salud {#supervise-maintenance-with-the-same-health-contract}

Declara el mantenimiento de infraestructura como una aplicación del ecosistema cuando necesite un ciclo de vida independiente. Usa Titan Scheduler para los intervalos, la prevención de solapamientos y el apagado. Devuelve comprobaciones con nombre mediante `onHealthCheck`, de modo que la CLI y Console informen la misma política, el último intento completado, la capacidad de las dependencias y la acción de recuperación. Un tick del planificador por sí solo no demuestra que su operación haya tenido éxito.

Para un pipeline de streams duraderos, una política de limpieza segura necesita tanto un límite de antigüedad como el acuse de recibo por parte de cada grupo de consumidores. Inspecciona las posiciones de los grupos y las entradas pendientes de forma atómica junto con la eliminación; un límite calculado a partir de una observación previa puede estar ya obsoleto. Rechaza la limpieza cuando falte el consumidor de diario requerido. Limita el trabajo por ciclo y reintenta recalculando el límite tras una respuesta perdida. Configura por defecto cualquier componente de mantenimiento reutilizable en modo de observación; convierte la eliminación activa en una política de despliegue explícita.

La recuperación de capacidad debe seguir siendo posible cuando se rechazan las escrituras normales. Por ejemplo, el recorte de stream en línea adjunto a `XADD` no puede liberar memoria cuando Redis rechaza la escritura completa con OOM. Prueba la limpieza independiente bajo ese fallo real, así como con entradas pendientes, trabajo acumulado sin leer, múltiples consumidores y creación de consumidores entre la observación y la ejecución. Un indicador de capacidad debe leer el presupuesto de escritura y conservar el fallo hasta que se reanude el trabajo útil.

Registra las transiciones de estado y resúmenes acotados de trabajo, no cada sondeo exitoso. Muestra el modo de solo observación y la limpieza bloqueada como preparación degradada, junto con el motivo por el cual se retuvieron los datos. Mantén el mantenimiento separado de los artefactos inmutables de la aplicación cuando cambiar la política operativa no deba alterar la implementación registrada de un experimento. Documenta también los propios límites de retención del productor; un resguardo de mantenimiento no puede prometer garantías más sólidas que las de todo el pipeline.

## Un único contrato independiente del transporte {#one-transport-independent-contract}

Importa desde `@omnitron-dev/omnitron/diagnostics`, o desde `@omnitron-dev/titan/diagnostics` en una aplicación Titan independiente.

- `DiagnosticFinding`: `id` estable, gravedad, título, evidencia y solución opcional.
- `DiagnosticEvent`: un hallazgo más `eventId`, marca de tiempo, origen, estado activado/resuelto e identificadores opcionales de correlación o recurso.
- `DiagnosticSink.deliver(event)`: devuelve un recibo en cola o duplicado, o rechaza la entrega.
- `describeError`: formato acotado y seguro frente a ciclos para causas anidadas, incluidos `AggregateError` y códigos de controladores de bases de datos. `describeError(error, 0, sensitiveValues)` también censura los valores de credenciales proporcionados antes de truncar mensajes o causas anidadas; úsalo cuando un error de subproceso pueda incluir credenciales como argumentos posicionales.
- `sanitizeDiagnostic`: valida el contrato, aplica una lista de campos permitidos, censura formas comunes de credenciales y acota el texto y la evidencia antes de la entrega.

Envía únicamente hechos operativos. La censura de credenciales es una defensa, no un permiso para incluir cuerpos de solicitud, datos personales, literales SQL o metadatos arbitrarios. El adaptador no reenvía pilas sin procesar, cabeceras ni objetos de carga útil.

## Adaptador opcional de notificaciones de Titan {#optional-titan-notification-adapter}

Las integraciones específicas de mensajería están separadas deliberadamente. El puente universal utiliza un transporte `titan-notifications` configurado, su cola, política de reintentos y DLQ. No crea ningún motor de entrega paralelo ni envía nada hasta que se conecta e invoca explícitamente.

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

Registra un consumidor antes de publicar. Los mensajes usan el tipo `operational.diagnostic` y los metadatos `schemaVersion: 1`. El canal predeterminado es `diagnostics.operational`; los eventos críticos o de error solicitan prioridad urgente o alta. La deduplicación utiliza la identidad del evento y la transición con una ventana de transporte de 24 horas. Reutiliza la misma identidad en todos los reintentos. La entrega fuera de esa ventana puede duplicarse y los receptores deben seguir siendo idempotentes. Un recibo en cola solo confirma la recepción por parte del bróker. El acuse de recibo del consumidor, los reintentos y la gestión de DLQ determinan la entrega posterior; no se garantiza una entrega exactamente una vez de extremo a extremo.

`DiagnosticDeliveryError` significa que no hay ningún consumidor o que la publicación no está confirmada. Un stream fallido rechaza todo el fan-out, incluso si otros streams lo aceptaron. Reintenta con la misma identidad de evento: los streams confirmados deduplican el reintento, mientras que los streams fallidos pueden aceptarlo. Los fallos de Redis y los acuses de recibo no válidos nunca cuentan como duplicados. Las causas del transporte se conservan con censura de credenciales, incluido un observador de errores que falle junto con la publicación. Esto permite que un productor duradero existente conserve su registro pendiente hasta que todos los streams coincidentes acusen recibo del evento.

Las claves explícitas de deduplicación conservan la puntuación mediante codificación porcentual. Al actualizar, las claves modificadas previamente mediante sustitución por guiones bajos inician una nueva ventana de deduplicación en el bróker. La idempotencia del consumidor debe cubrir los reintentos que crucen ese límite de despliegue.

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

Actualmente, la bandeja de salida de alertas entrega las transiciones de alertas críticas a los receptores configurados. Este adaptador no reenvía automáticamente todas las líneas de registro ni los hallazgos en tiempo de ejecución. Su marca de tiempo registra la recepción en el adaptador; la identidad de la alerta original sigue disponible para su correlación. El enrutamiento de mensajería, las credenciales, la política de destinatarios y el escalado son responsabilidades del consumidor que deben añadirse por separado.

## Lista de comprobación para inyección de fallos {#failure-injection-checklist}

Prueba el acceso denegado, una base de datos inaccesible, un fallo de reversión, la ausencia de un consumidor de alertas, un manejador de eventos rechazado y la recuperación tras cada fallo transitorio. Comprueba la causa original, el estado de salud y el código de salida, y luego verifica que los reintentos no repitan efectos ya confirmados. [Garantías de migración](migrations.md) describe los límites de transacción y suma de comprobación utilizados por todas las capas del framework.


## Agotamiento del almacenamiento y propiedad de la ejecución {#storage-exhaustion-and-execution-ownership}

Una escritura de estado fallida en segundo plano se observa de inmediato y la retiene el propietario residente. No se convierte en un rechazo de promesa no controlado. Las instantáneas del propietario informan las escrituras pendientes, el recuento de escrituras fallidas y el error de persistencia actual; `execution.state-persistence` pone el mismo hallazgo a disposición del estado de salud en la CLI y Console. Una instantánea **completa** o limpieza posterior exitosa puede recuperar la durabilidad del estado actual. Hasta entonces, el vaciado de estado del propietario rechaza la operación y no se puede certificar un apagado limpio.

El indicador de salud `log-sinks` informa los fallos de destino del backend y las brechas de bytes. `execution.log-sinks` informa la evidencia equivalente del propietario residente. Los diarios sanos siguen recibiendo registros cuando otro destino está lleno. Las escrituras posteriores exitosas no borran los bytes anteriores no confirmados o descartados, y el texto personalizado de errores de transporte se excluye de la respuesta de salud. Inspecciona la capacidad de los receptores y los diarios retenidos antes de afirmar que el historial está completo.

Un código de salida cero del backend por sí solo no demuestra un apagado intencionado de la plataforma. Cuando el propietario ha desaparecido, el supervisor exige un recibo `clean:true` que coincida con el PID del propietario observado y el arranque actual del host antes de salir como detenido. Un recibo sucio, ausente u obsoleto mantiene al guardián bloqueado con un motivo de conciliación; nunca lanza otro propietario sobre procesos de aplicación supervivientes. Si no se puede escribir el propio archivo de estado del supervisor, su estado privado conserva ese fallo de persistencia en memoria.
