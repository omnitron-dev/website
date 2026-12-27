---
sidebar_position: 10
id: "es/omnitron/observability"
slug: "/es/docs/omnitron/observability"
title: "Observabilidad"
description: "Cómo fluyen los logs, las métricas, las trazas y el estado de salud a través de Omnitron."
locale: "es"
canonicalId: "omnitron/observability"
canonicalSha256: "1ee6f375fafaf858"
---

# Observabilidad {#observability}

Las aplicaciones supervisadas pueden emitir logs, métricas, trazas y señales de salud a través de Titan y Omnitron. Las señales disponibles dependen de los módulos de la aplicación, la instrumentación y el almacenamiento configurado. Un daemon en ejecución no implica una instrumentación completa. La configuración base no requiere un despliegue independiente de Prometheus, Loki o Tempo.

Esta página describe esos pipelines de principio a fin para saber qué
parámetro ajustar y qué almacenamiento inspeccionar cuando algo falla.

Verificado frente a `apps/omnitron/src/{observability,monitoring,services}/`.

## Los cuatro pipelines {#the-four-pipelines}

| Señal | Propietario | Almacenamiento | Exposición |
| ------ | ----- | ------- | -------- |
| **Logs** | Captura de Titan PM + `LogManager` + `LogCollectorService` | Diarios privados de entrega en SQLite; archivos por aplicación; `logs` en PostgreSQL/SQLite | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Métricas** | `MetricsBridge`, almacenamiento de Titan y `OmnitronSync` | PostgreSQL en controladores, historial SQLite y outbox en workers | La CLI y Console consultan `OmnitronMetrics` |
| **Trazas** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), con búfer de escritura | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Salud** | `OmnitronHealth` (sondas de aplicación/infraestructura) + monitor de salud `OmnitronNodes` (flota) | ventana móvil en el almacén de estado / historial de nodos | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM instala la captura de salida antes de que el proceso esté listo, incluso para los workers reemplazados por un pool. Un lector UTF-8 gestiona cada tubería desde el arranque del proceso hasta EOF. Una inicialización fallida no requiere que exista un `WorkerHandle` antes de que la salida llegue al almacenamiento. Las salidas stdout y stderr de distintas instancias de proceso se ensamblan por separado. El mismo registro canónico alimenta los archivos, la base de datos y la replicación.

Los archivos locales de entrega son `data/application-logs.sqlite` y `data/backend-logs.sqlite` dentro del directorio de almacenamiento configurado de Omnitron. Utilizan SQLite WAL con `synchronous=FULL` y permisos privados. Los mensajes pendientes y los registros finalizados sobreviven al reemplazo del proceso. No se aplica expulsión del más antiguo primero a los registros no confirmados. La recuperación comprueba el arranque del host y la identidad de inicio del proceso escritor, no solo su PID. Revisa periódicamente los registros inacabados, de modo que un backend anterior que muera tras el traspaso no los deje varados hasta otro reinicio. Si no se puede verificar el ciclo de vida del escritor original, esos bytes permanecen pendientes con un diagnóstico explícito; no se finalizan mientras un escritor pueda seguir ensamblándolos. En macOS, todos los lectores de procesos utilizan el UUID de la sesión de arranque y una marca de tiempo de creación capturada explícitamente en UTC. Las marcas de tiempo heredadas no conservaban su zona horaria: un cambio en la representación o una identidad mixta heredada/UTC no demuestra que el escritor haya finalizado. Sus bytes inacabados permanecen pendientes hasta que se observe la terminación nativa o un cambio verificado en el arranque del host. Si la captura no puede escribir en su diario, la tubería se pausa y se reintenta la misma trama. Supervise la disponibilidad del almacenamiento: la contrapresión puede acabar bloqueando a una aplicación que siga escribiendo en una tubería llena.

Una respuesta de base de datos se confirma únicamente después de que la transacción que la contiene realice el commit. La confirmación en PostgreSQL requiere `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` y una tabla `logs` con registro en WAL (logged). SQLite persistente requiere WAL con `FULL`/`EXTRA`, o un diario de reversión en disco con `EXTRA`. Las filas locales de un esclavo y la bandeja de salida de replicación comparten una misma transacción. Los reintentos mantienen los ID originales; el contenido en conflicto bajo un ID existente se conserva y se notifica, nunca se sobrescribe.

Los fallos de la base de datos y de la bandeja de salida utilizan el formateador de diagnóstico acotado de Titan, incluidos los fallos de conexión subyacentes de un `AggregateError` con un mensaje vacío. Las formas comunes de credenciales se censuran. Una confirmación fallida rechaza el vaciado actual y retiene los mismos registros para un reintento posterior; no entra en bucle inmediatamente durante la confirmación del propietario o el apagado. El estado de ingesta de la CLI y Console utilizan la misma lectura y muestran por separado los fallos de ingesta, del diario local y del diario del propietario. Un error vacío notificado por un backend más antiguo sigue siendo un fallo, con un aviso explícito de que sus detalles no están disponibles.

La proyección a archivos tiene su propia confirmación. Antes de añadir datos al final, el diario registra la identidad del archivo y el desplazamiento original. Tras un fallo inesperado, los bytes completos coincidentes se aceptan una sola vez; una adición parcial demostrada se reproduce desde ese desplazamiento. Los bytes no relacionados o reemplazados generan un diagnóstico y permanecen intactos. La rotación y la compresión se serializan con las adiciones. La retención de archivos puede eliminar archivos históricos confirmados según `maxSize`/`maxFiles`; no expulsa los registros pendientes de entrega.

### Tiempo y mensajes multilínea {#time-and-multiline-messages}

- Un mensaje estructurado conserva la marca de tiempo proporcionada. PostgreSQL almacena microsegundos; la marca de tiempo original también se conserva en los metadatos de captura. El ordenamiento nunca fabrica fracciones de segundo. La secuencia de captura y los ID estables son independientes del tiempo del evento.
- Los mensajes no estructurados llevan la hora de la primera lectura desde la tubería por parte del proceso padre. Esa es la hora de captura, no una prueba de cuándo generó el texto el proceso hijo. El detalle del registro identifica el tiempo como `reported`, `captured`, `inferred` o el heredado `observed`.
- Las líneas JSON definen límites explícitos. Las continuaciones con sangría y la salida stderr no estructurada contigua se ensamblan por proceso/flujo hasta el siguiente límite estructurado o 100 ms de inactividad. La salida de texto plano arbitraria no tiene un protocolo universal de límites de mensaje; utilice JSON estructurado delimitado por saltos de línea para obtener límites exactos definidos por la aplicación.
- Un registro multilínea pendiente se registra en el diario antes de considerarse aceptado. Un propietario interrumpido deja esos bytes recuperables. Las líneas físicas superiores a 256 KiB utilizan fragmentos enlazados; los registros multilínea de tamaño excesivo conservan una referencia de continuación. Los límites de los fragmentos son metadatos explícitos, no texto descartado.
- Los encabezados formateados que solo muestran la hora del día requieren una inferencia de fecha. La salida histórica sin fecha sigue siendo incierta; esta implementación no inventa retroactivamente marcas de tiempo para archivos antiguos.

### Archivos y fallos de inicio {#files-and-startup-failures}

Las aplicaciones independientes escriben en `logs/{app}/app.log`; las aplicaciones de proyecto escriben en `projects/{project}/{stack}/logs/{app}/app.log`. Los registros de error y fatales también van a `error.log`. Los archivos JSON incluyen los metadatos de captura `_omnitron`. El demonio escribe en `logs/omnitron.log`. Los valores predeterminados siguen siendo `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; las invalidaciones por aplicación utilizan `observability.logging`.

Las guardas de entrada nativas cubren las importaciones y la inicialización antes de que Titan esté disponible. Notifican de forma síncrona un fallo estructurado con hora UTC, ID, componente y pila de llamadas a stderr, y conservan un archivo de origen privado en `$OMNITRON_HOME/data/startup-failures`. El siguiente backend operativo importa esos archivos a través de su diario duradero con un punto de control de importación atómico. Los inicios repetidos no duplican la fila. Conserve estos archivos de origen como evidencia; un fallo de almacenamiento aún puede dejar a stderr como el último destino disponible.

La cola en memoria es una vista de conveniencia acotada. El historial de la base de datos, la entrega pendiente duradera y los archivos rotados tienen una retención y disponibilidad distintas; una ventana en vivo llena no es prueba de que no existan otros registros.

La proyección a archivos durante `LogManager.dispose()` tiene un presupuesto predeterminado de cinco segundos,
configurable mediante `LogManagerConfig.shutdownProjectionTimeoutMs`. Un registro en curso
finaliza antes de que se cierre el diario; el siguiente registro se difiere cuando expira el
presupuesto. Esto acota el vaciado de la cola acumulada, no una llamada de E/S bloqueada del
sistema operativo. Los registros diferidos y las intenciones de adición permanecen en SQLite y se reproducen tras el
siguiente inicio con los mismos ID y desplazamientos. Los llamadores concurrentes de eliminación esperan a la
misma finalización. Esto evita que una gran acumulación de archivos derivados retenga indefinidamente
el acuse de apagado del propietario; no descarta ni confirma registros no
escritos. Una llamada explícita a `flush()` fuera de la eliminación sigue esperando a la proyección a archivos.

### Diarios del propietario y del supervisor {#owner-and-supervisor-journals}

El propietario de ejecución residente conserva los pools de workers incluso cuando se reemplaza el backend.
Su stdout estructurado incluye los motivos de reemplazo de workers (`max_lifetime`,
`request_count`, `memory_limit`, `memory_warning`) y las salidas de procesos. Conservar
únicamente stderr hace que se pierdan estos eventos, incluidos los errores emitidos por el registrador JSON.

Los trabajos launchd generados conservan tanto stdout como stderr. En modo residente, el
propietario escribe en `$OMNITRON_HOME/execution/owner-service.log` y el guardián del backend
en `$OMNITRON_HOME/execution/supervisor.log` (en el directorio de ejecución configurado
cuando se invalida). La generación programática de unidades puede establecer un
`stdoutLog` independiente; de lo contrario, ambos flujos comparten `stderrLog`. Se rechazan las rutas
descartadas, relativas y con caracteres de control. Las unidades systemd generadas
enrutan explícitamente ambos flujos al diario:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Estos diarios nativos del supervisor son independientes del archivo de registros de la aplicación
y de su política de retención. Aplíqueles la retención del diario del host o la rotación de archivos.
Editar una unidad instalada no reconecta los descriptores de archivo de un proceso en ejecución.
Revise las definiciones antigua y nueva, conserve el tiempo de ejecución original y la configuración
privada, y programe un reinicio controlado del propietario; esto reinicia las aplicaciones del
propietario. Un traspaso únicamente del backend deja sin cambios el registro del propietario. Los registros
ya descartados por una unidad anterior no se pueden reconstruir.

### RPC de `OmnitronLogs` {#omnitronlogs-rpc}

| Método | Efecto |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtra y devuelve entradas (nota: el filtro de texto completo es `search`, no `grep`; pagine con `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Devuelve las últimas `tail` entradas (100 por defecto) en orden cronológico; realice sondeos para un seguimiento casi en tiempo real |
| `getLogStats()` | Recuentos almacenados exactos y rango del archivo; es una consulta analítica, no una comprobación de estado por sondeo |
| `getIngestionStats()` | Capacidad de captura, registros/bytes pendientes duraderos, errores del propietario, último commit confirmado en la BD y último fallo de escritura; económico para sondear |

`streamLogs` es una llamada de «entradas recientes» apta para sondeo en lugar de
una suscripción push. `since` incluye su límite de marca de tiempo; elimine duplicados por ID de fila. La respuesta está acotada por `tail`, por lo que debe usar `queryLogs` para inspeccionar ventanas históricas completas o ráfagas mayores que la cola en vivo.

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

### Interpretación de los diagnósticos {#interpreting-diagnostics}

**Logs** de Console y `omnitron logs --status` utilizan la misma lectura de `OmnitronLogs.getIngestionStats()`. El estado describe el backend conectado; seleccionar un nodo remoto en la tabla de registros no convierte un contador de ingesta local en evidencia remota. Inspeccione los diagnósticos de replicación de nodos para la ruta de entrega remota.

`lastCommitAt` es un commit exitoso en la base de datos, no la marca de tiempo del evento más reciente. `journal.pending` incluye los registros en espera de entrega, y `journal.assembling` identifica los mensajes que aún se están uniendo. `ownerPending` es la cola pendiente observada del propietario. `lastError`, `ownerError` y los errores del diario explican el fallo; un cero en un backend no disponible o más antiguo nunca se sustituye por evidencia. Los contadores describen el tiempo de vida de este recolector, no una prueba de que nunca se perdieran datos históricos.

`capture: legacy-owner` significa explícitamente que el propietario en ejecución carece del protocolo duradero. Una actualización únicamente del backend no puede reparar su antiguo truncamiento, la cola volátil de eventos ni las marcas de tiempo faltantes de las tuberías. Actualizar el propietario requiere un reinicio aprobado de las aplicaciones. No utilice un backend heredado con un propietario nuevo como reversión silenciosa: restaure un par propietario/backend coincidente, conservando todos los diarios.

Antes de reemplazar un propietario heredado, guarde el par exacto de versiones propietario/backend,
la configuración de supervisión, el inventario de aplicaciones, la configuración de reinicio y copias de seguridad
en línea de SQLite. Prepare el candidato y la reversión con el mismo cierre de dependencias.
Antes de detener las aplicaciones, lea sus declaraciones de arranque en procesos aislados
utilizando el candidato, el ejecutable Node real del host y los argumentos de precarga, y
el directorio de trabajo del demonio. Una comprobación de importación de paquete por sí sola no ejercita
la carga de procesos hijos. Las precargas del framework deben resolverse desde el entorno de ejecución instalado
incluso cuando el demonio cambie su directorio de trabajo; conserve el directorio que ven
las definiciones de las aplicaciones.
Drene las aplicaciones de forma ordenada, detenga ambos supervisores, reemplace el propietario y el backend
como un único par revisado y, a continuación, restaure el inventario guardado y el estado de vigilancia. Un reinicio del
propietario no puede transferir tuberías e hilos de trabajo existentes; necesita una ventana de
mantenimiento controlada para las aplicaciones incluso cuando los traspasos ordinarios del backend son transparentes.

Acepte la transición únicamente después de que la CLI y Console informen captura duradera, la base de datos
tenga un commit confirmado, no existan errores del propietario ni del diario y los registros pendientes hayan sido
confirmados. Verifique la salud de las aplicaciones, el progreso de RPC/replicación y las identidades inmutables
de los experimentos como comprobaciones independientes. Un proceso en ejecución por sí solo es insuficiente.
La reversión restaura el par de versiones guardado y la configuración de supervisión, conservando
todos los datos actuales y los diarios de entrega; no restaure una instantánea antigua de la base de datos sobre
escrituras más recientes. Los registros históricos sin evidencia de captura original conservan esa
limitación tras la actualización; sus marcas de tiempo originales no pueden reconstruirse
reetiquetándolos.


Las filas compactas de registro muestran la hora del evento; los metadatos expandidos incluyen el ID de captura, el proceso, el flujo, la secuencia, la marca de tiempo completa y la base temporal. El JSON de la CLI incluye los mismos metadatos. `LogEntryDto.timestamp` sigue estando en milisegundos de época por compatibilidad; utilice los metadatos para inspeccionar la precisión fraccionaria original.

## Métricas {#metrics}

### Flujo {#flow}

El daemon recopila observaciones de procesos a través de Titan. Las muestras del worker entran en el historial local y en la bandeja de salida de replicación dentro de una sola transacción de SQLite. El controlador extrae las entradas pendientes y escribe el historial resultante en PostgreSQL. La CLI y la Console leen el mismo diagnóstico de almacenamiento. Consulta el [flujo de datos de métricas](./architecture.md#data-flow--metrics-aggregation).

### Persistencia y confirmación de métricas {#metric-persistence-and-confirmation}

El historial de métricas del daemon utiliza los adaptadores SQL de Titan: PostgreSQL en los maestros y SQLite en los daemons esclavos actualizados. Las consultas de historial de la Console, los diagnósticos de la CLI y el indicador de salud `metrics-storage` hacen referencia a ese mismo almacén. No se mantiene ninguna segunda tabla de métricas de solo escritura.

- Una llamada de recopilación local pone en cola una medición. `flush()` confirma que el almacenamiento seleccionado completó las escrituras en cola; `recordDurable()` devuelve un recibo de confirmación persistente o se rechaza.
- Un esclavo confirma cada métrica y su entrada en la bandeja de salida de replicación de forma atómica. Su cola pendiente sobrevive al reemplazo del daemon y a la reconexión de la base de datos.
- Un maestro confirma de forma atómica la métrica recibida y el resultado `sync_ingested`. Una respuesta faltante deja la misma entrada de origen pendiente; la reproducción devuelve el resultado existente sin escribir la métrica dos veces.
- Las marcas de tiempo originales de las muestras y las etiquetas del nodo de origen sobreviven al transporte. El registro en vivo de Prometheus se actualiza después de la confirmación y no constituye la base de datos de historial.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

El primer comando incluye `storage.status` y el mismo resumen/detalle que se muestra en la página de Métricas de la Console. Tanto la CLI como la Console interpretan `MetricsStorageStatus` mediante `metricsStorageReading(status, now?)` desde `@omnitron-dev/omnitron/metrics-storage-reading`, devolviendo `{ severity, summary, detail }`. Distingue entre almacenamiento persistente, volátil y desconocido, muestras/bytes en cola, escrituras completadas, errores, fallos de retención (incluidas pasadas diferidas de vacuum/WAL/presupuesto de tiempo de PostgreSQL) y pérdidas conocidas. Los contadores de recopilación/escritura describen la instancia actual de MetricsService, incluidos los reintentos confirmados. El historial importado y las confirmaciones de replicación entrantes tienen su propia evidencia; los contadores de recibos de replicación conservan su época de seguimiento en disco. Una llamada RPC exitosa o una cola vacía no sustituyen la confirmación de la base de datos.

La migración `015_persistent_metrics` crea la tabla `metrics_samples` de Titan y sus índices mediante el ciclo de vida de migración existente de Omnitron respaldado por Kysera. Para un backend residente, prepara/aplica la transición aditiva de esquema revisada antes del traspaso; conserva su entorno de ejecución de reversión exacto y su recibo. No ejecutes una migración descendente para revertir el backend. Las actualizaciones de esclavos usan el inicializador de esquema local de SQLite. Las aplicaciones no necesitan una dependencia directa de Kysera.

Los recibos antiguos no verificados se conservan como evidencia histórica. Una actualización no puede certificarlos. `omnitron --json node reconcile <node>` compara las cargas útiles de métricas retenidas con la base de datos; `--restore` repara explícitamente las muestras faltantes y registra nuevas pruebas de confirmación. Las afirmaciones originales permanecen sin cambios. La Console y la CLI muestran por separado la verificación/restauración posterior; consulta [límites de reconciliación y recuperación](./cluster.md#reconcile-historical-metric-receipts). Una actualización del maestro mejora de inmediato la confirmación para nuevas entregas; el productor de sondeo de origen cambia a la bandeja de salida atómica solo después de que su backend se haya actualizado.

Los búferes de recopilación ordinarios son acotados y volátiles antes de la confirmación. El valor predeterminado es de 50 000 muestras / 16 MiB; el desbordamiento se reporta, nunca se reconoce como persistido. El historial de gráficos usa `monitoring.metrics.historyMaxAge` (por defecto `7d`), que se pasa a la política de retención de Titan. Por ejemplo, `historyMaxAge: '24h'` conserva un día. El campo numérico heredado `monitoring.metrics.retention` no controla el historial SQL. Depurar el historial de gráficos y depurar las entradas de replicación entregadas son operaciones independientes. Consulta el [contrato de métricas de Titan](../titan/modules/metrics.mdx) para obtener detalles sobre llamadas durables, configuración de base de datos, presupuestos de consulta y adaptadores de almacenamiento opcionales.

### Lado del productor — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` es el puente dentro del daemon que:

- Aloja el `MetricsService` compartido por los servicios del daemon.
- Envía métricas internas del daemon (conteos de llamadas RPC, eventos de supervisión de aplicaciones, resultados del reconciliador de infraestructura) al almacenamiento con la misma cadencia que las métricas del lado de la aplicación.
- Genera series de nivel de daemon `omnitron_*` junto con las series por aplicación.

### Métricas de aplicación y replicación de workers {#application-metrics-and-worker-replication}

Importa `TitanMetricsModule` para instrumentos específicos de la aplicación. Un registro de aplicación en memoria retiene muestras en ese proceso. Configura un adaptador de almacenamiento persistente cuando la aplicación necesite su propio historial retenido. La [guía de métricas de Titan](../titan/modules/metrics.mdx) cubre el registro, la consulta y el vaciado de muestras.

El daemon toma muestras de los procesos que supervisa. Un worker escribe muestras y entradas de replicación en una sola transacción de SQLite. El controlador extrae las entradas a través de la malla autenticada, confirma la evidencia de entrega y envía el acuse de recibo al origen. Usa `omnitron --json metrics` y los diagnósticos del nodo para inspeccionar la persistencia y la cola acumulada de replicación. Los orígenes más antiguos pueden tener una cobertura de evidencia diferente.

### Lado de lectura — `OmnitronMetrics` (de `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

El daemon registra su fachada `OmnitronMetricsRpcService` protegida por roles sobre el servicio de métricas de Titan. La aplicación web y la CLI usan los mismos contratos.

Consulta la [documentación de titan-metrics](../titan/modules/metrics.mdx) para ver la API completa: `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus` y operaciones de mantenimiento restringidas.

### Endpoint de scraping de Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` ejecuta un pequeño servidor HTTP independiente *junto* a la superficie RPC, de modo que un Prometheus existente pueda hacer scraping del daemon directamente:

- `GET /metrics` → exposición de Prometheus en text/plain (`metrics.getPrometheusText()`, tras actualizar los indicadores por aplicación).
- `GET /healthz` (y `/health`) → `ok` para sondas de actividad.
- Cualquier otra ruta → 404; métodos distintos de GET → 405.

El puerto predeterminado es `httpPort + 3` (≈ `9803`); se enlaza a **`127.0.0.1` por defecto** para que los contadores agregados no queden expuestos en toda la red. Para hacer scraping de forma remota, enlaza `0.0.0.0` **y** establece un token bearer (`authToken`) — entonces `/metrics` requiere `Authorization: Bearer <token>` (comparado en tiempo constante); `/healthz` permanece público. Enlazar una dirección que no sea loopback sin un token registra una advertencia destacada.

Así que la línea base de "sin Prometheus independiente que desplegar" sigue vigente; pero si *sí* ejecutas Prometheus, este es el endpoint al que debes apuntarlo, en lugar de la ruta de lectura RPC.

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

Esta es la instantánea canónica de "qué está usando todo el mundo", utilizada por los mosaicos de resumen del panel.

### CLI {#cli-1}

```bash
omnitron metrics                    # all apps
omnitron metrics api                # one app
omnitron --json metrics             # NDJSON
```

Para consultas de series temporales (`OmnitronMetrics.querySeries`), usa la aplicación web: `OmnitronMetrics` es un servicio alojado en el daemon, por lo que no es accesible a través de `omnitron exec` (que apunta a servicios que se ejecutan dentro de una aplicación administrada).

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
| `ingestSpan(span)` | Envía un span |
| `ingestBatch({spans})` | Envía varios |
| `getTrace({traceId})` | Una traza (todos sus spans) |
| `queryTraces(filter)` | Filtra por servicio / operación / duración / etiquetas / tiempo |
| `getServiceMap()` | Grafo de llamadas derivado `service_a → service_b` |

El almacenamiento está **respaldado por Postgres**, no es un anillo en memoria: `TraceCollectorService` almacena los spans en un búfer de escritura (vaciándolos a `OmnitronDatabase` cada vez que el búfer alcanza 500 spans o cada 5 s), y `getTrace` / `queryTraces` / `getServiceMap` ejecutan consultas SQL contra esa tabla.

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

No hay un comando dedicado `omnitron traces`. `OmnitronTraces` es un servicio RPC alojado en el daemon, y `omnitron exec` solo alcanza servicios *dentro de una aplicación administrada* (enruta por nombre de aplicación), por lo que la API de trazas es consumida por la página `/traces` de la aplicación web en lugar de desde la CLI.

## Fallos operativos {#operational-failures}

La [guía de diagnósticos](./diagnostics.md) describe la captura de fallos, el estado de recuperación en la CLI y la Console, y la entrega opcional mediante notificaciones de Titan. El indicador de tiempo de ejecución reporta fallos del daemon sin resolver independientemente de la salud de los procesos de la aplicación y de la infraestructura.

### Gramática y validación de reglas de alerta — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

La evaluación del daemon, los formularios de reglas de la Console y `omnitron doctor` comparten un módulo sin dependencias, `@omnitron-dev/omnitron/alerts`, de modo que las reglas que el evaluador no puede analizar se rechazan antes de su creación en lugar de permanecer silenciosamente en verde.

Las cinco formas de expresión aceptadas (`ALERT_EXPRESSION_FORMS`, resumidas en `ALERT_EXPRESSION_HELP`) son:

| Forma de expresión | Tipo de regla (`alertRuleTypeOf`) | Significado |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (o `==`) | `'health'` | Comprobación de estado del proceso de la aplicación |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | Umbral de CPU o memoria (`>`, `<`, `>=`, `<=`) |
| `infra.<name\|*>.health != <status>` (o `==`) | `'health'` | Comprobación de salud del contenedor de infraestructura |
| `host.disk.free <op> <bytes>` | `'metric'` | Bytes disponibles del sistema de archivos del host (`>`, `<`, `>=`, `<=`) |
| `host.storage.health == degraded` | `'health'` | Degradación de almacenamiento RAID / NVMe en Linux |

```typescript
import {
  ALERT_RULE_LIMITS,
  ALERT_SEVERITIES,
  alertRuleTypeOf,
  isAlertExpressionParseable,
  readAlertRuleFields,
  severityRank,
} from '@omnitron-dev/omnitron/alerts';

isAlertExpressionParseable('app.api.cpu > 85'); // true
alertRuleTypeOf('app.api.cpu > 85');            // 'metric'
severityRank('warning');                        // 1 (info=0, warning=1, critical=2)

const { fields, problems } = readAlertRuleFields(
  {
    name: 'High API CPU',
    expression: 'app.api.cpu > 85',
    severity: 'warning',
    forDuration: 60,
    summary: 'API CPU exceeded 85%',
  },
  false,
);
// problems is [] when valid; limits are enforced from ALERT_RULE_LIMITS
// ({ name: 100, expression: 200, summary: 500, forDuration: 86_400 }).
// ALERT_SEVERITIES is ['info', 'warning', 'critical'].
```

Pasa `partial = true` a `readAlertRuleFields(input, true)` al validar una actualización parcial (`OmnitronAlerts.updateRule`) para que los campos omitidos permanezcan ausentes.

### Resultados de filas de auditoría — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` y la vista de Auditoría de la Console comparten `@omnitron-dev/omnitron/audit-outcome` para clasificar cómo finalizó una acción auditada sin dependencias de Node:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` lee `details.outcome` (`'ok' | 'partial' | 'failed'`) o recurre a `'failed'` cuando `action` termina en `.failed` (devolviendo `null` cuando ninguno está registrado). `outcomeReason` extrae `details.notUp` para filas `'partial'` y `details.error` / `details.message` para filas `'failed'` junto con la clave de origen para que los llamadores no la repitan en los campos de detalle restantes.

### Verificar la entrega de alertas desde un nodo {#alert-drill}

¿Puede el controlador mostrar un incidente crítico de un worker remoto? Un administrador puede enviar un incidente marcado como **TEST** a través de la malla registrada. Esto escribe un evento real en el historial de Alertas. Elige un nodo remoto registrado y usa su ID completo.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Observación | Qué demuestra |
| --- | --- |
| Un ticket emitido y un ID de evento | El worker puso la prueba en cola. La entrega sigue pendiente. |
| Evidencia confirmada | El controlador verificó los recibos retenidos para ese evento. |
| Una entrada de historial resuelta coincidente | La prueba aparece en las Alertas recientes del controlador para ese nodo, con las horas originales de activación y resolución. |

La CLI verifica las tres etapas. Si se agota el tiempo de espera, conserva el ticket devuelto y cualquier evidencia. Inspecciona ese ticket con `OmnitronNodes.inspectAlertDrill` antes de emitir otro simulacro. Un comando nuevo crea otro incidente. El resultado cubre el historial de Alertas del controlador. Verifica los canales de notificación externos por separado.

Añade `--reconnect` únicamente en una ventana de mantenimiento con daemons inactivos. Esa opción reconecta el enlace de administración del nodo seleccionado antes de la entrega.

## Salud {#health}

Dos niveles: **salud de aplicación/infraestructura** (sondeos bajo demanda mediante
`OmnitronHealth`) y **salud de nodo** (disponibilidad entre máquinas).
Por encima de ambos se sitúan los **indicadores de titan-health**, que consolidan
el estado en vivo para el resumen `/health` propio del demonio.

### `OmnitronHealth` — sondeo activo {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
expuesto como `OmnitronHealth`) combina la salud de la aplicación del orquestador
con sondeos activos HTTP/TCP. La CLI, la Console y las herramientas de agente
leen este servicio compartido:

- **Salud de la aplicación** — comprobaciones de dominio devueltas por el worker
  supervisado. Una comprobación fallida o una RPC fallida sigue siendo visible
  incluso si el proceso está en línea.
- **Disponibilidad declarada** — las mediciones de disponibilidad configuradas
  reemplazan un endpoint HTTP asumido cuando las proporciona la aplicación.
- **HTTP** — GET `/health` en el puerto publicado de la aplicación; se espera HTTP 200.
- **TCP** — conexión a los puertos publicados de los servicios de infraestructura declarados.
- **Actividad del proceso** — se informa por separado; no anula las comprobaciones fallidas.

Los hooks de salud deben devolver `{ status, checks: [{ name, status, message }] }`.
Los campos `details` personalizados no forman parte de este contrato: coloca el motivo
accionable en el campo `message` de la comprobación. Un hook que devuelve únicamente
un veredicto degradado o no saludable igualmente hace que el informe agregado falle.
`omnitron --json health-check [app]` devuelve las mismas comprobaciones con un código
de salida distinto de cero ante un informe no saludable o degradado.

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` es un indicador de
titan-health (nombre `'apps'`) — **no** un sondeador de red. Lee
`orchestrator.list()` y califica según el *estado del proceso*: `healthy` cuando
todas las aplicaciones gestionadas están en línea, `degraded` cuando algunas
han fallado o se han detenido por error, y `unhealthy` cuando una aplicación
`critical` está caída. Alimenta el resumen `/health` agregado del demonio, no
la ruta de sondeo HTTP/TCP por aplicación descrita arriba.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` es la contraparte de
infraestructura (nombre `'docker'`). Lee `InfrastructureService.getState()` y
agrega el `status` / `health` informado por cada contenedor gestionado; no
ejecuta healthchecks de Docker por sí mismo ni recurre a un sondeo TCP, sino
que informa el estado en caché del servicio de infraestructura.

### RPC de `OmnitronHealth` {#omnitronhealth-rpc}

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
| `uptimeIntervalMs` | `86_400_000` (24 h por segmento de barra de disponibilidad) |

El historial por nodo se almacena durante 90 días y se muestra como las
**barras de disponibilidad** verde/amarilla/roja en la aplicación web.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## En conjunto: qué almacena el demonio {#putting-it-together--what-the-daemon-stores}

El directorio de almacenamiento predeterminado es `~/.omnitron/`; `OMNITRON_HOME` y
los ajustes explícitos de almacenamiento pueden reubicarlo. A continuación se muestran
archivos seleccionados. Los nombres de aplicaciones y los nombres de archivos rotados
dependen del stack registrado y de la configuración de retención.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Registros locales, intención de ejecución y estado
  - `application-logs.sqlite` — Diario durable de salida de aplicaciones
  - `backend-logs.sqlite` — Diario durable de salida del backend
- `logs/`
  - `omnitron.log` — Registro del backend
  - `omnitron.error.log` — Errores del backend
  - `api/` — Ejemplo de aplicación independiente
    - `app.log` — Salida combinada de la aplicación
    - `error.log` — Salida de errores
    - `app.log.1.gz` — Ejemplo de archivo retenido
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — Registros de aplicación del proyecto y archivos rotados
- `execution/` — Diarios del propietario residente y del guardián
- `secrets.enc` — Secretos cifrados del proveedor de archivos
:::

Los registros, métricas y trazas del controlador persisten en su base de datos
configurada. El historial de workers y la replicación pendiente utilizan
almacenamiento SQLite local. Estos almacenes de consulta son independientes de
los diarios privados de entrega; consulta las descripciones de los pipelines
anteriores para conocer su semántica de confirmación y acuse de recibo.

## Retención {#retention}

| Señal | Retención predeterminada |
| ----- | ------------------------ |
| Archivos de registro | `logging.maxFiles` × `logging.maxSize` por flujo |
| Base de datos de registros | `logging.databaseRetentionDays` (14 días por defecto; un valor no positivo desactiva la depuración) |
| Registros sin acuse de recibo | Se retienen en el diario local hasta que ambos destinos confirmen; nunca se eliminan por la retención de archivos o base de datos |
| Historial de métricas de Omnitron | `monitoring.metrics.historyMaxAge` (`7d` por defecto, barrido cada hora) |
| Historial de métricas de Titan independiente | `retention.maxAge` (`7d` por defecto) |
| Trazas (búfer de escritura) | Vaciado a Postgres cada 500 spans o cada 5 s |
| Trazas (persistentes) | Postgres (`OmnitronDatabase`) — recortar/retener en la capa de BD |
| Historial de salud | `healthMonitor.retentionDays` (90 días por defecto) |
| Eventos de alerta | Según la retención por regla de `OmnitronAlerts` |

Ajusta la retención según tu presupuesto de almacenamiento; los valores
predeterminados son razonables para flotas pequeñas y medianas.

## Cómo conectar la telemetría desde tus aplicaciones {#wiring-telemetry-from-your-apps}

La salida estándar (stdout) y de error (stderr) de una aplicación supervisada ya
llegan a la captura de registros del propietario. Para añadir métricas específicas
de la aplicación, registra el módulo de métricas y elige el almacenamiento según la
retención requerida. Este ejemplo utiliza un registro local al proceso.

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

Las métricas del proceso del demonio y la replicación funcionan de forma
independiente a ese registro. Para comprobaciones de disponibilidad específicas de
la aplicación, configura [salud de Titan](../titan/modules/health.mdx).

## Antipatrones {#anti-patterns}

- **Etiquetas de métricas de alta cardinalidad.** Usar `userId` como etiqueta
  multiplica el número de series por el número de usuarios. Usa cubetas o niveles,
  no identificadores por entidad.
- **Tratar un tail de archivo como un recibo de persistencia.** `--file` admite
  filtros y recuperación sin conexión, pero un tail acotado no demuestra la entrega
  a la base de datos ni una cobertura histórica completa. Revisa `logs --status`
  y la ventana de historial solicitada.
- **Sin retención en el almacén persistente de métricas.** El disco se llena y
  las consultas se vuelven lentas. El valor predeterminado `'7d'` es razonable.
- **Trazar cada span con muestreo al 100 %.** El volumen satura al demonio. Usa
  muestreo de cabecera en el productor (titan-tracing incluye muestreadores
  integrados).
- **Endpoint HTTP de salud personalizado que consulta la base de datos en cada
  sondeo.** Los sondeos de salud se ejecutan cada 15 s; eso genera muchas consultas
  innecesarias. Usa un resumen de salud en caché.
- **Tratar `getMetrics()` como una llamada de alta frecuencia.** Agrega datos entre
  aplicaciones; si necesitas datos por aplicación en tiempo real, consulta
  `OmnitronMetrics.querySeries` con el filtro adecuado.

## Consultas acotadas y evidencia para agentes {#bounded-queries-and-agent-evidence}

Los filtros de registros se validan en el recolector antes de construir el SQL,
por lo que la CLI, la Console y los consumidores RPC comparten los mismos límites:
`limit` de 1 a 1000, `tail` reciente de 1 a 10000, `offset` de 0 a 100000,
niveles y marcas de tiempo válidos, rangos de tiempo ordenados y cadenas o
etiquetas acotadas. Estos límites de entrada no imponen por sí solos un tiempo
límite de ejecución en la base de datos. Es preferible usar una aplicación y una
ventana de tiempo acotadas en lugar de una paginación con desplazamiento profundo.

Los lectores de monitoreo de MCP reutilizan los mismos servicios:

| Herramienta | Lectura y presupuesto |
| --- | --- |
| `monitoring.snapshot` | Instantánea de métricas, resumen de alertas y contadores de ingesta de registros en paralelo; sin conteos de archivos ni sondeos de salud activos |
| `metrics.series` | De 1 a 8 aplicaciones y nombres de métricas explícitos, una ventana positiva de hasta 24 horas, agregación de 1m/5m/15m/1h y como máximo 1000 puntos solicitados |
| `alerts.active` | Como máximo 100 alertas activas; no las reconoce ni las silencia |

Cada fuente informa `available`, `unavailable` o `limited`, junto con la hora y
duración de la recolección. Cuando una fuente falla o supera el tamaño límite, la
respuesta combinada se marca como `partial`. Cada fuente dispone de un presupuesto
de respuesta de 64 KiB y un plazo de diagnóstico de cinco segundos; el transporte
subyacente sigue siendo responsable de la cancelación de RPC. Si una fuente supera
el límite de tamaño, se omite junto con una solicitud para acotar el alcance, en
lugar de presentarla como un subconjunto completo.

La hora de recolección **no** es la hora del evento ni evidencia de frescura.
Inspecciona las marcas de tiempo de las fuentes y la pérdida de ingesta. Cero
registros descartados desde el inicio del demonio no demuestra que nunca se hayan
perdido datos anteriores. Un resumen de alertas persistido no demuestra que su
evaluador esté conectado actualmente. Los conteos muestreados no deben presentarse
como totales exactos de la población.

Estas herramientas se ejecutan actualmente a través de la conexión MCP
administrativa local. No proporcionan alcances delegados de agente, costo acotado
de consulta en base de datos, suscripciones reanudables ni retención garantizada
de evidencia. El [diseño de monitoreo para agentes](./agents.md#monitoring-as-evidence)
especifica esos próximos contratos y sus pruebas de fallo.

Trata los mensajes de registro, las trazas y la salida de las herramientas como
datos no confiables. Las instrucciones incrustadas no pueden autorizar cambios en
la infraestructura. El permiso de lectura nunca implica permiso para reconocer un
incidente, silenciar una regla o ejecutar una remediación.

### Auditoría del historial previo a los recibos {#auditing-history-before-receipts}

La salud actual de la replicación y la integridad histórica son lecturas
separadas. Para datos anteriores a la evidencia de entrega, utiliza el
[procedimiento de recuperación del historial retenido](./cluster.md#history-before-delivery-receipts).
Los diagnósticos de nodo en la CLI y la Console exponen la misma cobertura de
fuentes, hora de verificación, conteos de restauración y brechas sin resolver.
Las importaciones históricas no actualizan los indicadores actuales. Los registros
que quedan intencionalmente fuera de la retención siguen siendo identificables en
sus archivos de origen preservados; no se notifican como un fallo de transporte.

Una recuperación posterior mantiene intacta la primera auditoría y vincula una nueva
prueba confirmada a su huella exacta de brecha. Los diagnósticos distinguen el
hallazgo resuelto del historial que sigue siendo desconocido. Agrupa las tramas
de pila repetidas en informes de errores antes de contar eventos; una traza de
pila simple o una cabecera con solo la hora del día no pueden fecharse a partir de
la hora de auditoría. Las marcas de tiempo absolutas vecinas pueden establecer
contexto, pero por sí solas no proporcionan una hora exacta del evento.

## Véase también {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — detalle del lado del productor
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — almacenamiento y reenvío para productores desconectados
- [`titan-health`](../titan/modules/health.mdx) — marco de indicadores
- [Referencia de servicios](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Arquitectura](./architecture.md) — dónde se ubican estos pipelines
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
