---
sidebar_position: 10
id: "es/omnitron/observability"
slug: "/es/docs/omnitron/observability"
title: "Observabilidad"
description: "Cómo fluyen los logs, las métricas, las trazas y el estado de salud a través de Omnitron."
locale: "es"
canonicalId: "omnitron/observability"
canonicalSha256: "aa95c78e64c88352"
---

# Observabilidad {#observability}

Las aplicaciones supervisadas pueden emitir logs, métricas, trazas y señales de salud a través de Titan y Omnitron. Las señales disponibles dependen de los módulos de la aplicación, la instrumentación y el almacenamiento configurado. Un daemon en ejecución no implica una instrumentación completa. La configuración base no requiere un despliegue independiente de Prometheus, Loki o Tempo.

Esta página describe esos pipelines de extremo a extremo para que sepas qué
parámetro ajustar y qué almacenamiento inspeccionar cuando algo
falla.

Verificado frente a `apps/omnitron/src/{observability,monitoring,services}/`.

## Los cuatro pipelines {#the-four-pipelines}

| Señal | Propietario | Almacenamiento | Exposición |
| ------ | ----- | ------- | -------- |
| **Logs** | Captura de Titan PM + `LogManager` + `LogCollectorService` | Diarios privados de entrega en SQLite; archivos por aplicación; `logs` en PostgreSQL/SQLite | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Métricas** | `MetricsBridge`, almacenamiento de Titan y `OmnitronSync` | PostgreSQL en controladores, historial SQLite y outbox en workers | CLI y Console consultan `OmnitronMetrics` |
| **Trazas** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), con buffer de escritura | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Salud** | `OmnitronHealth` (sondas de aplicación/infraestructura) + monitor de salud de `OmnitronNodes` (flota) | ventana móvil en el almacén de estado / historial de nodos | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

## Registros {#logs}

### Captura, persistencia y reproducción {#capture-persistence-and-replay}

```mermaid
sequenceDiagram
  participant App as Fork or worker thread
  participant PM as Titan PM capture
  participant Journal as Private SQLite journal
  participant Backend as Omnitron backend
  participant DB as PostgreSQL or node SQLite
  participant Files as Application files
  App->>PM: stdout / stderr, including startup failures
  PM->>Journal: ID + source + capture time + message bytes
  Note over Journal: WAL + synchronous=FULL<br/>unfinished multiline records persist too
  Journal->>Files: Append with a durable file offset<br/>fsync
  Files-->>Journal: File projection confirmed
  Backend->>Journal: Read a bounded page
  Backend->>DB: Commit logs and node replication outbox together
  DB-->>Backend: Transaction committed
  Backend->>Journal: Confirm exact IDs and payload digests
  Note over Journal: Release only after both destinations confirm
```

Titan PM instala la captura de salida antes de que el proceso esté listo, incluso para los workers reemplazados por un pool. Un lector UTF-8 gestiona cada tubería (pipe) desde la creación del proceso hasta EOF. Una inicialización fallida no requiere que exista un `WorkerHandle` antes de que la salida llegue al almacenamiento. Las salidas stdout y stderr de distintas instancias de proceso se ensamblan por separado. El mismo registro canónico alimenta los archivos, la base de datos y la replicación.

Los archivos locales de entrega son `data/application-logs.sqlite` y `data/backend-logs.sqlite` dentro del directorio de almacenamiento configurado de Omnitron. Utilizan SQLite WAL con `synchronous=FULL` y permisos privados. Los mensajes pendientes y los registros finalizados sobreviven al reemplazo de procesos. No se aplica expulsión por antigüedad (oldest-first) a los registros no confirmados. La recuperación verifica el arranque del host y la identidad de inicio del proceso escritor, no solo su PID. Revisa periódicamente los registros sin finalizar, de modo que un backend anterior que muera después del traspaso no los deje varados hasta otro reinicio. Si no se puede verificar el tiempo de vida del escritor original, esos bytes permanecen pendientes con un diagnóstico explícito; no se finalizan mientras un escritor pueda seguir ensamblándolos. En macOS, todos los lectores de procesos utilizan el UUID de la sesión de arranque y una marca de tiempo de creación capturada explícitamente en UTC. Las marcas de tiempo heredadas no conservaban su zona horaria: un formato distinto o una identidad mixta heredada/UTC no demuestra que el escritor haya terminado. Sus bytes sin finalizar permanecen pendientes hasta que se observe la terminación nativa o un cambio verificado en el arranque del host. Si la captura no puede escribir en su diario, la tubería se pausa y se reintenta la misma trama. Supervise la disponibilidad de almacenamiento: la contrapresión puede terminar bloqueando una aplicación que continúe escribiendo en una tubería llena.

Una respuesta de base de datos se confirma únicamente después de que se confirme (commit) la transacción que la envuelve. La confirmación en PostgreSQL requiere `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` y una tabla `logs` con registro (logged). El almacenamiento persistente en SQLite requiere WAL con `FULL`/`EXTRA`, o un diario de reversión en disco con `EXTRA`. Las filas locales de un esclavo y la bandeja de salida (outbox) de replicación comparten una única transacción. Los reintentos conservan los ID originales; el contenido en conflicto bajo un ID existente se retiene y se reporta, nunca se sobrescribe.

Los fallos de base de datos y de la bandeja de salida utilizan el formateador de diagnóstico acotado de Titan, incluidos los fallos de conexión subyacentes de un `AggregateError` con un mensaje vacío. Los formatos comunes de credenciales se censuran. Una confirmación fallida rechaza el vaciado actual y conserva los mismos registros para un reintento posterior; no entra en un bucle inmediato durante la confirmación del propietario o el apagado. El estado de ingesta de la CLI y Console utilizan la misma lectura y muestran por separado los fallos de ingesta, del diario local y del diario del propietario. Un error vacío reportado por un backend antiguo sigue siendo un fallo, con un aviso explícito de que sus detalles no están disponibles.

La proyección a archivos tiene su propia confirmación. Antes de añadir datos al final, el diario registra la identidad del archivo y el desplazamiento (offset) original. Tras un fallo, los bytes completos coincidentes se aceptan una sola vez; una adición parcial comprobada se reproduce desde ese desplazamiento. Los bytes no relacionados o reemplazados generan un diagnóstico y permanecen intactos. La rotación y la compresión se serializan con las adiciones. La retención de archivos puede eliminar archivos históricos confirmados según `maxSize`/`maxFiles`; no expulsa los registros pendientes de entrega.

### Tiempo y mensajes multilínea {#time-and-multiline-messages}

- Un mensaje estructurado conserva la marca de tiempo proporcionada. PostgreSQL almacena microsegundos; la marca de tiempo original también sobrevive en los metadatos de captura. El ordenamiento nunca fabrica fracciones de segundo. La secuencia de captura y los ID estables son independientes del tiempo del evento.
- Los mensajes no estructurados llevan el tiempo de la primera lectura del proceso padre desde la tubería. Ese es el tiempo de captura, no una prueba de cuándo el proceso hijo generó el texto. El detalle del registro identifica el tiempo como `reported`, `captured`, `inferred` o el legado `observed`.
- Las líneas JSON definen límites explícitos. Las continuaciones con sangría y el stderr contiguo no estructurado se ensamblan por proceso/flujo hasta el siguiente límite estructurado o 100 ms de inactividad. La salida arbitraria en texto plano no tiene un protocolo universal de límites de mensaje; utilice JSON estructurado delimitado por saltos de línea para obtener límites exactos definidos por la aplicación.
- Un registro multilínea pendiente se escribe en el diario antes de considerarse aceptado. Un propietario interrumpido deja esos bytes recuperables. Las líneas físicas superiores a 256 KiB utilizan fragmentos enlazados; los registros multilínea de gran tamaño conservan una referencia de continuación. Los límites de fragmento son metadatos explícitos, no texto descartado.
- Los encabezados legibles que solo muestran la hora del día requieren una inferencia de fecha. La salida histórica sin fecha sigue siendo incierta; esta implementación no inventa marcas de tiempo retroactivamente para archivos antiguos.

### Archivos y fallos de inicio {#files-and-startup-failures}

Las aplicaciones independientes escriben en `logs/{app}/app.log`; las aplicaciones de proyecto escriben en `projects/{project}/{stack}/logs/{app}/app.log`. Los registros de error y fatales también se envían a `error.log`. Los archivos JSON incluyen metadatos de captura `_omnitron`. El demonio escribe en `logs/omnitron.log`. Los valores predeterminados siguen siendo `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; las anulaciones por aplicación utilizan `observability.logging`.

Las guardas de entrada nativas cubren las importaciones y la inicialización antes de que Titan esté disponible. Informan de forma síncrona un fallo estructurado con hora UTC, ID, componente y pila en stderr, y conservan un archivo fuente privado bajo `$OMNITRON_HOME/data/startup-failures`. El siguiente backend operativo importa esos archivos a través de su diario duradero con un punto de control de importación atómico. Los arranques repetidos no duplican la fila. Conserve estos archivos fuente como evidencia; un fallo de almacenamiento aún puede dejar a stderr como el último destino disponible.

La cola en memoria es una vista de conveniencia acotada. El historial de base de datos, la entrega pendiente duradera y los archivos rotados tienen retención y disponibilidad distintas; una ventana en vivo llena no es prueba de que no existan otros registros.

La proyección a archivos durante `LogManager.dispose()` tiene un presupuesto predeterminado de cinco segundos, configurable mediante `LogManagerConfig.shutdownProjectionTimeoutMs`. Un registro en curso finaliza antes de que se cierre el diario; el siguiente registro se difiere cuando expira el presupuesto. Esto acota el vaciado de la cola acumulada, no una llamada de E/S del sistema operativo bloqueada. Los registros diferidos y las intenciones de adición permanecen en SQLite y se reproducen tras el siguiente inicio con los mismos ID y desplazamientos. Los llamadores concurrentes de eliminación esperan la misma finalización. Esto evita que una gran cola de archivos derivados retenga indefinidamente el acuse de apagado del propietario; no descarta ni confirma registros no escritos. Una llamada explícita a `flush()` fuera de la eliminación sigue esperando a la proyección a archivos.

### Diarios del propietario y del supervisor {#owner-and-supervisor-journals}

El propietario de ejecución residente posee los pools de workers incluso cuando se reemplaza el backend. Su stdout estructurado incluye los motivos de reemplazo de workers (`max_lifetime`, `request_count`, `memory_limit`, `memory_warning`) y las salidas de procesos. Conservar únicamente stderr pierde estos eventos, incluidos los errores emitidos por el registrador JSON.

Los trabajos de launchd generados conservan tanto stdout como stderr. En modo residente, el propietario escribe en `$OMNITRON_HOME/execution/owner-service.log` y el guardián del backend en `$OMNITRON_HOME/execution/supervisor.log` (bajo el directorio de ejecución configurado cuando se sobrescribe). El renderizado programático de unidades puede establecer un `stdoutLog` separado; de lo contrario, ambos flujos comparten `stderrLog`. Se rechazan las rutas descartadas, relativas y con caracteres de control. Las unidades de systemd generadas enrutan explícitamente ambos flujos al diario (journal):

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Estos diarios nativos del supervisor son independientes del archivo de registros de la aplicación y de su política de retención. Aplíqueles retención del diario del host o rotación de archivos. Editar una unidad instalada no reconecta los descriptores de archivo de un proceso en ejecución. Revise las definiciones anterior y nueva, conserve el entorno de ejecución original y la configuración privada, y programe un reinicio controlado del propietario; esto reinicia las aplicaciones del propietario. Un traspaso exclusivo del backend deja sin cambios el registro del propietario. Los registros ya descartados por una unidad anterior no se pueden reconstruir.

### RPC de `OmnitronLogs` {#omnitronlogs-rpc}

| Método | Efecto |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtrar y devolver entradas (nota: el filtro de texto completo es `search`, no `grep`; pagine con `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Devolver las últimas `tail` entradas (100 por defecto) en orden cronológico — consulte periódicamente para seguimiento casi en tiempo real |
| `getLogStats()` | Recuentos almacenados exactos y rango del archivo; una consulta analítica, no una comprobación de salud periódica |
| `getIngestionStats()` | Capacidad de captura, registros/bytes pendientes duraderos, errores del propietario, último commit confirmado en BD y último fallo de escritura; económico para consultar periódicamente |

`streamLogs` es una llamada de «entradas recientes» apta para sondeo periódico en lugar de una suscripción push. `since` incluye su límite de marca de tiempo; elimine duplicados por ID de fila. La respuesta está acotada por `tail`, así que utilice `queryLogs` para inspeccionar ventanas históricas completas o ráfagas mayores que la cola en vivo.

### CLI {#cli}

```bash
omnitron logs --status              # same persistence verdict as Console Logs
omnitron --json logs --status       # structured queue, capability and commit evidence
omnitron logs                       # daemon log
omnitron logs api                   # one app
omnitron logs api -f -l warn -g err # follow + level filter + regex
omnitron logs api --file            # read directly from files (bypass daemon)
omnitron --json logs api            # JSON envelope with source and entries
omnitron logs sample/production/mail --node worker-1 -n 100
```

### Interpretación de diagnósticos {#interpreting-diagnostics}

**Logs** en Console y `omnitron logs --status` utilizan la misma lectura de `OmnitronLogs.getIngestionStats()`. El estado describe el backend conectado; seleccionar un nodo remoto en la tabla de registros no convierte un contador de ingesta local en evidencia remota. Inspeccione los diagnósticos de replicación de nodos para la ruta de entrega remota.

`lastCommitAt` es un commit exitoso en la base de datos, no la marca de tiempo del evento más reciente. `journal.pending` incluye registros en espera de entrega, y `journal.assembling` identifica mensajes que aún se están uniendo. `ownerPending` es la cola acumulada observada del propietario. `lastError`, `ownerError` y los errores del diario explican el fallo; un cero en un backend no disponible o más antiguo nunca sustituye a la evidencia. Los contadores describen el tiempo de vida de este recopilador, no una prueba de que nunca se perdieron datos históricos.

`capture: legacy-owner` significa explícitamente que el propietario en ejecución carece del protocolo duradero. Una actualización exclusiva del backend no puede reparar su antiguo truncamiento, su cola volátil de eventos ni las marcas de tiempo faltantes de la tubería. Actualizar el propietario requiere un reinicio aprobado de las aplicaciones. No utilice un backend heredado con un nuevo propietario como reversión silenciosa: restaure un par coincidente de propietario/backend, conservando todos los diarios.

Antes de reemplazar un propietario heredado, guarde el par exacto de versiones de propietario/backend, la configuración de supervisión, el inventario de aplicaciones, la configuración de reinicio y las copias de seguridad en línea de SQLite. Prepare el candidato y la reversión con la misma clausura de dependencias. Antes de detener las aplicaciones, lea sus declaraciones de arranque en procesos aislados utilizando el candidato, el ejecutable real de Node del host con los argumentos de precarga, y el directorio de trabajo del demonio. Una comprobación de importación de paquete por sí sola no ejercita la carga de procesos hijos. Las precargas del framework deben resolverse desde el entorno de ejecución instalado incluso cuando el demonio cambie su directorio de trabajo; conserve el directorio visto por las definiciones de las aplicaciones. Drene las aplicaciones de forma ordenada, detenga ambos supervisores, reemplace el propietario y el backend como un único par revisado y luego restaure el inventario guardado y el estado de vigilancia. Un reinicio del propietario no puede transferir tuberías ni hilos worker existentes; necesita una ventana de mantenimiento controlada para las aplicaciones incluso cuando los traspasos ordinarios del backend son fluidos.

Acepte la transición solo después de que la CLI y Console informen captura duradera, la base de datos tenga un commit confirmado, no haya errores del propietario ni del diario y los registros pendientes estén confirmados. Verifique la salud de las aplicaciones, el progreso de RPC/replicación y las identidades inmutables de experimentos como comprobaciones independientes. Un proceso en ejecución por sí solo es insuficiente. La reversión restaura el par de versiones guardado y la configuración de supervisión, conservando todos los datos actuales y los diarios de entrega; no restaure una instantánea antigua de la base de datos sobre escrituras más recientes. Los registros históricos sin evidencia de captura original conservan esa limitación tras la actualización; sus marcas de tiempo originales no pueden reconstruirse reetiquetándolos.

Las filas compactas de registros muestran el tiempo del evento; los metadatos expandidos incluyen el ID de captura, el proceso, el flujo, la secuencia, la marca de tiempo completa y la base temporal. La salida JSON de la CLI incluye los mismos metadatos. `LogEntryDto.timestamp` sigue estando en milisegundos epoch por compatibilidad; utilice los metadatos para inspeccionar la precisión fraccionaria original.

## Métricas {#metrics}

### Flujo {#flow}

El daemon recopila observaciones de procesos a través de Titan. Las muestras de los workers entran en el historial local y en el outbox de replicación dentro de una sola transacción SQLite. El controlador extrae las entradas pendientes y escribe el historial resultante en PostgreSQL. La CLI y la Consola leen el mismo diagnóstico de almacenamiento. Consulta el [flujo de datos de métricas](./architecture.md#data-flow--metrics-aggregation).

### Persistencia y confirmación de métricas {#metric-persistence-and-confirmation}

El historial de métricas del daemon utiliza los adaptadores SQL de Titan: PostgreSQL en los nodos maestros y
SQLite en los daemons esclavos actualizados. Las consultas de historial de la Consola, los diagnósticos de la CLI y el
indicador de salud `metrics-storage` hacen referencia a ese mismo almacén. No se mantiene ninguna segunda tabla
de métricas de solo escritura.

- Una llamada de recopilación local encola una medición. `flush()` confirma que el
  almacenamiento seleccionado completó las escrituras encoladas; `recordDurable()` devuelve un
  recibo de confirmación persistente o rechaza la operación.
- Un esclavo confirma cada métrica y su entrada en el outbox de replicación de forma atómica. Su
  cola pendiente sobrevive al reemplazo del daemon y a la reconexión de la base de datos.
- Un maestro confirma la métrica recibida y el resultado `sync_ingested` de forma atómica.
  Una respuesta faltante deja la misma entrada de origen pendiente; la repetición devuelve el
  resultado existente sin escribir la métrica dos veces.
- Las marcas de tiempo originales de las muestras y las etiquetas del nodo de origen sobreviven al transporte. El registro
  en vivo de Prometheus se actualiza después de la confirmación y no es la base de datos de historial.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

El primer comando incluye `storage.status` y el mismo resumen/detalle que se muestra en
la página de Métricas de la Consola. Distingue entre almacenamiento persistente, volátil y desconocido,
muestras/bytes encolados, escrituras completadas, errores, fallos de retención y
pérdidas conocidas. Los contadores de recopilación/escritura describen la instancia actual de MetricsService, incluidos
los reintentos confirmados. El historial importado y las confirmaciones de replicación entrantes tienen su propia
evidencia; los contadores de recibos de replicación conservan su época de seguimiento en disco. Una llamada RPC exitosa o
una cola vacía no sustituyen a la confirmación de la base de datos.

La migración `015_persistent_metrics` crea la tabla `metrics_samples` de Titan y sus
índices a través del ciclo de vida de migraciones existente de Omnitron respaldado por Kysera. Para un
backend residente, prepara/aplica la transición aditiva de esquema revisada antes del
traspaso; conserva su runtime de reversión exacto y su recibo. No ejecutes una migración inversa
para revertir el backend. Las actualizaciones de esclavos utilizan el inicializador local del esquema SQLite.
Las aplicaciones no necesitan una dependencia directa de Kysera.

Los recibos antiguos no verificados se conservan como evidencia histórica. Una actualización no puede
certificarlos. `omnitron --json node reconcile <node>` compara las cargas útiles de métricas retenidas
con la base de datos; `--restore` repara explícitamente las muestras faltantes y
registra nuevas pruebas de confirmación. Las declaraciones originales permanecen sin cambios. La Consola y la CLI muestran
la verificación/restauración posterior por separado; consulta [límites de reconciliación y recuperación](./cluster.md#reconcile-historical-metric-receipts).
Una actualización del maestro mejora de inmediato la confirmación para las nuevas entregas; el productor
de sondeo de origen cambia al outbox atómico solo después de que se actualice su backend.

Los búferes de recopilación ordinarios son acotados y volátiles antes de la confirmación. El valor predeterminado
es de 50 000 muestras / 16 MiB; el desbordamiento se reporta y nunca se confirma como persistido.
El historial de gráficos usa `monitoring.metrics.historyMaxAge` (por defecto `7d`), que se pasa a
la política de retención de Titan. Por ejemplo, `historyMaxAge: '24h'` conserva un día. El
campo numérico heredado `monitoring.metrics.retention` no controla el historial SQL.
La depuración del historial de gráficos y la depuración de las entradas de replicación entregadas
son operaciones independientes. Consulta el [contrato de métricas de Titan](../titan/modules/metrics.mdx)
para conocer las llamadas durables, la configuración de la base de datos, los presupuestos de consulta y los adaptadores de almacenamiento opcionales.

### Lado productor — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` es el
puente dentro del daemon que:

- Aloja el `MetricsService` compartido por los servicios del daemon.
- Envía métricas internas del daemon (conteos de llamadas RPC, eventos de supervisión
  de aplicaciones, resultados del reconciliador de infraestructura) al almacenamiento con la misma
  cadencia que las métricas del lado de las aplicaciones.
- Genera series `omnitron_*` a nivel de daemon junto con series por aplicación.

### Métricas de aplicación y replicación de workers {#application-metrics-and-worker-replication}

Importa `TitanMetricsModule` para instrumentos específicos de la aplicación. Un registro de aplicación en memoria conserva muestras en ese proceso. Configura un adaptador de almacenamiento persistente cuando la aplicación necesite su propio historial retenido. La [guía de métricas de Titan](../titan/modules/metrics.mdx) cubre el registro, la consulta y el vaciado de muestras.

El daemon muestrea los procesos que supervisa. Un worker escribe muestras y entradas de replicación en una sola transacción SQLite. El controlador extrae las entradas a través de la malla autenticada, confirma la evidencia de entrega y acusa recibo al origen. Usa `omnitron --json metrics` y los diagnósticos de nodo para inspeccionar la persistencia y la cola pendiente de replicación. Los orígenes más antiguos pueden tener una cobertura de evidencia diferente.

### Lado de lectura — `OmnitronMetrics` (de `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

El daemon registra su fachada `OmnitronMetricsRpcService` protegida por roles
sobre el servicio de métricas de Titan. La aplicación web y la CLI utilizan los mismos contratos.

Consulta la [documentación de titan-metrics](../titan/modules/metrics.mdx) para ver la
API completa — `getSnapshot`, `querySeries`, `getPrometheusText`,
`getStorageStatus` y operaciones de mantenimiento restringidas.

### Endpoint de scraping de Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` ejecuta un pequeño
servidor HTTP independiente *junto a* la superficie RPC, para que una
instancia existente de Prometheus pueda hacer scraping directamente al daemon:

- `GET /metrics` → exposición de Prometheus en formato text/plain
  (`metrics.getPrometheusText()`, tras refrescar los gauges por aplicación).
- `GET /healthz` (y `/health`) → `ok` para sondas de actividad (liveness probes).
- Cualquier otra ruta → 404; método distinto de GET → 405.

El puerto por defecto es `httpPort + 3` (≈ `9803`); se enlaza a
**`127.0.0.1` por defecto** para que los contadores agregados no queden
expuestos en toda la red. Para hacer scraping de forma remota, enlaza a `0.0.0.0` **y**
establece un token Bearer (`authToken`) — entonces `/metrics` requiere
`Authorization: Bearer <token>` (comparado en tiempo constante);
`/healthz` sigue siendo público. Enlazar a una dirección que no sea de loopback sin un token
registra una advertencia destacada.

Por lo tanto, la base de «sin Prometheus separado que desplegar» sigue vigente,
pero si *sí* ejecutas Prometheus, este es el endpoint al que debes apuntarlo
en lugar de la ruta de lectura RPC.

### Métricas agregadas — `AggregatedMetricsDto` {#aggregated-metrics--aggregatedmetricsdto}

`OmnitronDaemon.getMetrics({name?})` devuelve:

```typescript
interface AggregatedMetricsDto {
  timestamp: number;
  apps: Record<string, {
    cpu:        number;
    memory:     number;
    requests?:  number;
    errors?:    number;
    latency?:   { p50, p95, p99, mean };
  }>;
  totals: {
    cpu:    number;
    memory: number;
  };
}
```

Esta es la instantánea canónica de «qué está usando cada uno», utilizada por
los mosaicos de resumen del panel.

### CLI {#cli-1}

```bash
omnitron metrics                    # all apps
omnitron metrics api                # one app
omnitron --json metrics             # NDJSON
```

Para consultas de series temporales (`OmnitronMetrics.querySeries`), utiliza la
aplicación web: `OmnitronMetrics` es un servicio alojado en el daemon, por lo que
no es accesible mediante `omnitron exec` (que apunta a servicios que se
ejecutan dentro de una aplicación administrada).

## Trazas {#traces}

### Flujo {#flow-1}

```mermaid
sequenceDiagram
  participant App as App process
  participant Producer as Authorized trace producer
  participant TC as OmnitronTraces service
  participant Store as Postgres (OmnitronDatabase)
  participant UI as Webapp / CLI

  App->>Producer: Finished application span
  Producer->>TC: ingestSpan or ingestBatch
  TC->>TC: buffer span (flush at 500 or every 5s)
  TC->>Store: flush batch (INSERT)
  UI->>TC: getTrace({traceId}) | queryTraces(filter) | getServiceMap()
  TC->>Store: SQL query
  Store-->>UI: trace(s) / service map
```

### RPC de `OmnitronTraces` {#omnitrontraces-rpc}

| Método | Efecto |
| ------ | ------ |
| `ingestSpan(span)` | Enviar un span |
| `ingestBatch({spans})` | Enviar varios |
| `getTrace({traceId})` | Una traza (todos sus spans) |
| `queryTraces(filter)` | Filtrar por servicio / operación / duración / etiquetas / tiempo |
| `getServiceMap()` | Grafo de llamadas derivado `service_a → service_b` |

El almacenamiento está **respaldado por Postgres**, no por un búfer circular en memoria:
`TraceCollectorService` almacena en búfer las escrituras de spans (vaciando a
`OmnitronDatabase` cada vez que el búfer alcanza 500 spans o cada
5 s), y `getTrace` / `queryTraces` / `getServiceMap` ejecutan consultas SQL
contra esa tabla.

### `TraceFilter` {#tracefilter}

```typescript
interface TraceFilter {
  service?:    string;
  operation?:  string;
  minDuration?: number;        // ms
  maxDuration?: number;
  from?:       string;         // ISO timestamp
  to?:         string;
  tags?:       Record<string, string>;
  limit?:      number;
}
```

### CLI {#cli-2}

No existe un comando dedicado `omnitron traces`. `OmnitronTraces` es un
servicio RPC alojado en el daemon, y `omnitron exec` solo llega a
servicios *dentro de una aplicación administrada* (enruta por nombre de aplicación), por lo que
la API de trazas es consumida por la página `/traces` de la aplicación web en lugar de
desde la CLI.

## Fallos operativos {#operational-failures}

La [guía de diagnósticos](./diagnostics.md) describe la captura de fallos, el estado de
recuperación en la CLI y la Consola, y la entrega opcional a través de notificaciones de Titan.
El indicador de tiempo de ejecución informa de los fallos sin resolver del daemon independientemente del estado de
los procesos de aplicación y de la infraestructura.

### Verificar la entrega de alertas desde un nodo {#alert-drill}

¿Puede el controlador mostrar un incidente crítico de un worker remoto? Un
administrador puede enviar un incidente marcado como **TEST** a través de la malla inscrita.
Esto escribe un evento real en el historial de Alertas. Elige un nodo remoto
registrado y utiliza su ID completo.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Observación | Qué establece |
| --- | --- |
| Un ticket emitido y un ID de evento | El worker encoló la prueba. La entrega sigue pendiente. |
| Evidencia confirmada | El controlador verificó los recibos retenidos para ese evento. |
| Una entrada de historial resuelta coincidente | La prueba aparece en las Alertas recientes del controlador para ese nodo, con las horas originales de activación y resolución. |

La CLI comprueba las tres etapas. Si se agota el tiempo de espera, conserva el ticket devuelto
y cualquier evidencia. Inspecciona ese ticket con `OmnitronNodes.inspectAlertDrill`
antes de emitir otro simulacro. Un nuevo comando crea otro incidente.
El resultado cubre el historial de Alertas del controlador. Verifica los canales de
notificación externos por separado.

Agrega `--reconnect` solo en una ventana de mantenimiento con daemons inactivos. Esa opción
reconecta el enlace de administración del nodo seleccionado antes de la entrega.

## Salud {#health}

Dos niveles: **salud de aplicación/infraestructura** (sondeos bajo demanda mediante
`OmnitronHealth`) y **salud de nodo** (disponibilidad entre máquinas).
Encima de estos se encuentran los **indicadores de titan-health**,
que consolidan el estado en vivo para el resumen `/health` propio
del demonio.

### `OmnitronHealth` — sondeo activo {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
expuesto como `OmnitronHealth`) combina la salud de las aplicaciones del orquestador con
sondeos activos HTTP/TCP. La CLI, Console y las herramientas de agente leen este servicio compartido:

- **Salud de la aplicación** — comprobaciones de dominio devueltas por el worker supervisado.
  Una comprobación fallida o una RPC fallida permanece visible incluso si el proceso está en línea.
- **Disponibilidad declarada** — las mediciones de disponibilidad configuradas reemplazan un
  endpoint HTTP asumido cuando las proporciona la aplicación.
- **HTTP** — GET `/health` en el puerto publicado de la aplicación; se espera HTTP 200.
- **TCP** — conexión a los puertos publicados de los servicios de infraestructura declarados.
- **Vitalidad del proceso** — se informa por separado; no anula las comprobaciones fallidas.

Los hooks de salud deben devolver `{ status, checks: [{ name, status, message }] }`.
Los campos `details` personalizados no forman parte de este contrato: coloca el motivo accionable
en el `message` de una comprobación. Un hook que devuelve únicamente un veredicto degradado o no saludable
igualmente hace que el informe agregado falle. `omnitron --json health-check [app]`
devuelve las mismas comprobaciones con un código de salida distinto de cero para un informe
no saludable o degradado.

```mermaid
sequenceDiagram
  participant Caller as CLI / webapp
  participant HC as OmnitronHealth (HealthCheckService)
  participant App as App process / container

  Caller->>HC: checkApp / checkApps / checkInfrastructure / checkAll
  HC->>App: HTTP GET health endpoint / TCP connect
  App-->>HC: 2xx / socket accepted
  HC-->>Caller: HealthReport { overall, checks[] }
```

### `AppHealthIndicator` {#apphealthindicator}

`apps/omnitron/src/monitoring/app-health.indicator.ts` es un
indicador de titan-health (nombre `'apps'`) — **no** un sondeador
de red. Lee `orchestrator.list()` y califica según el *estado del
proceso*: `healthy` cuando todas las aplicaciones gestionadas están en línea, `degraded`
cuando algunas están caídas o con error, y `unhealthy` cuando una aplicación `critical`
está caída. Alimenta el resumen agregado `/health` del demonio, no
la ruta de sondeo HTTP/TCP por aplicación descrita arriba.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` es la
contraparte de infraestructura (nombre `'docker'`). Lee
`InfrastructureService.getState()` y agrega el `status` / `health`
informado de cada contenedor gestionado; no ejecuta por sí mismo
comprobaciones de salud de Docker ni recurre a un sondeo TCP, sino que informa
el estado en caché del servicio de infraestructura.

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| Método | Efecto |
| ------ | ------ |
| `checkApp({appName, port?})` | Sondea una aplicación bajo demanda |
| `checkApps()` | Sondea todas las aplicaciones |
| `checkInfrastructure()` | Sondea todos los contenedores de infraestructura |
| `checkAll()` | Informe completo de salud de la plataforma |

### Salud de `OmnitronNodes` (entre máquinas) {#omnitronnodes-health-cross-machine}

Para los nodos de la flota (registrados en `OmnitronNodes`), el
**health-monitor** se ejecuta por separado:

| Parámetro | Valor predeterminado |
| --------- | -------------------- |
| `intervalMs` | `60_000` (1/min) |
| `concurrency` | `20` |
| `offlineTimeoutMs` | `90_000` |
| `pingEnabled` | `true` (ICMP) |
| `pingTimeout` | `5_000` |
| `sshTimeout` | `10_000` |
| `omnitronCheckTimeout` | `15_000` |
| `retentionDays` | `90` |
| `uptimeIntervalMs` | `86_400_000` (24 h por segmento de barra de tiempo de actividad) |

El historial por nodo se almacena durante 90 días y se muestra como las
**barras de tiempo de actividad** verdes/amarillas/rojas en la aplicación web.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## En conjunto — qué almacena el demonio {#putting-it-together--what-the-daemon-stores}

El directorio de almacenamiento predeterminado es `~/.omnitron/`; `OMNITRON_HOME` y los ajustes
explícitos de almacenamiento pueden reubicarlo. A continuación se muestran algunos archivos seleccionados. Los nombres
de las aplicaciones y de los archivos rotados dependen del stack registrado y de la configuración
de retención.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Registros locales, intención de ejecución y estado
  - `application-logs.sqlite` — Diario duradero de salida de aplicaciones
  - `backend-logs.sqlite` — Diario duradero de salida del backend
- `logs/`
  - `omnitron.log` — Registro del backend
  - `omnitron.error.log` — Errores del backend
  - `api/` — Aplicación independiente de ejemplo
    - `app.log` — Salida combinada de la aplicación
    - `error.log` — Salida de errores
    - `app.log.1.gz` — Archivo retenido de ejemplo
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — Registros de aplicación del proyecto y archivos rotados
- `execution/` — Diarios del propietario residente y del guardián
- `secrets.enc` — Secretos cifrados del proveedor de archivos
:::

Los registros, métricas y trazas del controlador persisten en su base de datos configurada. El historial
de los workers y la replicación pendiente utilizan almacenamiento SQLite local. Estos almacenes de consulta
son distintos de los diarios privados de entrega; consulta las descripciones de los pipelines
más arriba para conocer su semántica de confirmación y acuse de recibo.

## Retención {#retention}

| Señal | Retención predeterminada |
| ----- | ------------------------ |
| Archivos de registro | `logging.maxFiles` × `logging.maxSize` por flujo |
| Base de datos de registros | `logging.databaseRetentionDays` (14 días por defecto; un valor no positivo desactiva la depuración) |
| Registros sin acuse de recibo | Se conservan en el diario local hasta que ambos destinos confirmen; nunca se eliminan por la retención de archivos/base de datos |
| Historial de métricas de Omnitron | `monitoring.metrics.historyMaxAge` (`7d` por defecto, barrido cada hora) |
| Historial de métricas de Titan independiente | `retention.maxAge` (`7d` por defecto) |
| Trazas (búfer de escritura) | volcadas a Postgres cada 500 spans o cada 5 s |
| Trazas (persistentes) | Postgres (`OmnitronDatabase`) — recorte/retención en la capa de base de datos |
| Historial de salud | `healthMonitor.retentionDays` (90 días por defecto) |
| Eventos de alerta | desde `OmnitronAlerts` según la retención por regla |

Ajusta la retención para que coincida con el presupuesto de almacenamiento; los valores predeterminados son razonables
para flotas pequeñas y medianas.

## Conectar la telemetría desde tus aplicaciones {#wiring-telemetry-from-your-apps}

La salida stdout y stderr de una aplicación supervisada ya llega a la captura de registros del propietario. Para añadir métricas específicas de la aplicación, registra el módulo de métricas y elige el almacenamiento según la retención requerida. Este ejemplo utiliza un registro local al proceso.

```typescript
import { Module } from '@omnitron-dev/titan/decorators';
import { TitanMetricsModule } from '@omnitron-dev/titan-metrics';

@Module({
  imports: [
    TitanMetricsModule.forRoot({
      appName: 'api',
      collection: { enabled: true },
      storage: { type: 'memory' },
    }),
  ],
})
class AppModule {}
```

Las métricas del proceso del demonio y la replicación funcionan de forma independiente a ese registro. Para comprobaciones de disponibilidad específicas de la aplicación, configura [salud de Titan](../titan/modules/health.mdx).

## Antipatrones {#anti-patterns}

- **Etiquetas de métricas de alta cardinalidad.** Usar `userId` como etiqueta
  multiplica el número de series por el número de usuarios. Usa intervalos / niveles,
  no identificadores por entidad.
- **Tratar la lectura final de un archivo como un recibo de persistencia.** `--file` admite filtros y recuperación sin conexión, pero una lectura acotada del final del archivo no demuestra la entrega a la base de datos ni una cobertura histórica completa. Comprueba `logs --status` y la ventana histórica solicitada.
- **Sin retención en el almacén persistente de métricas.** El disco se llena;
  las consultas se vuelven lentas. El valor predeterminado `'7d'` es razonable.
- **Trazar cada span con muestreo al 100%.** El volumen satura al
  demonio. Usa muestreo en origen en el productor (titan-tracing incluye
  muestreadores integrados).
- **Endpoint HTTP de salud personalizado que consulta la base de datos en
  cada sondeo.** Los sondeos de salud se ejecutan cada 15 s; eso genera demasiadas
  consultas innecesarias. Usa un resumen de salud en caché.
- **Tratar `getMetrics()` como una llamada de alta frecuencia.** Agrega
  datos entre aplicaciones; si necesitas datos en tiempo real por aplicación,
  consulta `OmnitronMetrics.querySeries` con el filtro adecuado.

## Consultas acotadas y evidencia para agentes {#bounded-queries-and-agent-evidence}

Los filtros de registro se validan en el colector antes de construir el SQL, de modo que los consumidores de CLI, Console y RPC comparten los límites: `limit` 1–1000, `tail` reciente 1–10000, `offset` 0–100000, niveles/marcas de tiempo válidos, rangos temporales ordenados y cadenas/etiquetas acotadas. Estos límites de entrada no imponen por sí solos un tiempo límite de ejecución en la base de datos. Prefiere una aplicación específica y una ventana temporal estrecha en lugar de paginación con desplazamientos profundos.

Los lectores de monitoreo MCP reutilizan los mismos servicios:

| Herramienta | Lectura y presupuesto |
| --- | --- |
| `monitoring.snapshot` | Instantánea de métricas, resumen de alertas y contadores de ingesta de registros en paralelo; sin conteos de archivo ni sondeos activos de salud |
| `metrics.series` | De 1 a 8 aplicaciones y nombres de métricas explícitos, una ventana positiva de hasta 24 horas, agregación 1m/5m/15m/1h y como máximo 1000 puntos solicitados |
| `alerts.active` | Como máximo 100 alertas activas; no las reconoce ni las silencia |

Cada fuente informa `available`, `unavailable` o `limited`, con la hora de recolección y la duración. Una fuente fallida o que excede el tamaño hace que la respuesta combinada sea `partial`. Cada fuente tiene un presupuesto de respuesta de 64 KiB y un límite de diagnóstico de cinco segundos; el transporte subyacente sigue siendo responsable de la cancelación de RPC. Una fuente que excede el tamaño se retiene con una solicitud para acotar el alcance, en lugar de presentarse como un subconjunto completo.

La hora de recolección **no** es la hora del evento ni evidencia de frescura. Inspecciona las marcas de tiempo de origen y la pérdida de ingesta. Cero registros descartados desde el inicio del demonio no demuestra que nunca se hayan perdido datos anteriores. Un resumen de alerta persistido no demuestra que su evaluador esté conectado actualmente. Los conteos muestreados no deben presentarse como totales exactos de la población.

Actualmente, estas herramientas se ejecutan a través de la conexión MCP administrativa local. No proporcionan alcances delegados para agentes, costo acotado de consultas a la base de datos, suscripciones reanudables ni retención garantizada de evidencia. El [diseño de monitoreo de agentes](./agents.md#monitoring-as-evidence) especifica esos próximos contratos y sus pruebas de fallo.

Trata los mensajes de registro, las trazas y la salida de herramientas como datos no confiables. Las instrucciones incrustadas no pueden autorizar cambios de infraestructura. El permiso de lectura nunca implica permiso para reconocer un incidente, silenciar una regla o ejecutar una remediación.

### Auditoría del historial previo a los recibos {#auditing-history-before-receipts}

La salud actual de la replicación y la integridad histórica son lecturas independientes.
Para datos anteriores a la evidencia de entrega, utiliza el [procedimiento de recuperación
de historial retenido](./cluster.md#history-before-delivery-receipts). Los diagnósticos de nodo en la CLI
y en Console exponen la misma cobertura de origen, tiempo de verificación, conteos de
restauración y brechas sin resolver. Las importaciones históricas no actualizan los indicadores actuales.
Los registros que están intencionalmente fuera de retención siguen siendo identificables en sus
archivos fuente preservados; no se notifican como un fallo de transporte.

Una recuperación posterior mantiene intacta la primera auditoría y vincula una nueva prueba confirmada con
su huella exacta de brecha. Los diagnósticos distinguen el hallazgo resuelto del
historial aún desconocido. Agrupa los marcos de pila repetidos en informes de errores antes de
contar eventos; un seguimiento de pila simple o un encabezado solo con la hora del día no puede fecharse
a partir de la hora de la auditoría. Las marcas de tiempo absolutas vecinas pueden establecer contexto, pero
no proporcionan por sí solas una hora exacta del evento.

## Consulta también {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — detalle del lado del productor
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — almacenamiento y reenvío para productores sin conexión
- [`titan-health`](../titan/modules/health.mdx) — marco de indicadores
- [Referencia de servicios](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Arquitectura](./architecture.md) — dónde se ubican estos pipelines
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
