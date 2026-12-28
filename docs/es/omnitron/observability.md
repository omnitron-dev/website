---
sidebar_position: 10
id: "es/omnitron/observability"
slug: "/es/docs/omnitron/observability"
title: "Observabilidad"
description: "Cómo fluyen los logs, métricas, trazas y señales de salud a través de Omnitron."
locale: "es"
canonicalId: "omnitron/observability"
canonicalSha256: "8f9a6feac3bbbfa7"
---

# Observabilidad {#observability}

Las aplicaciones supervisadas pueden emitir logs, métricas, trazas y señales de salud a través de Titan y Omnitron. Las señales disponibles dependen de los módulos de la aplicación, la instrumentación y el almacenamiento configurado. Un demonio en ejecución no implica una instrumentación completa. La configuración base no requiere un despliegue separado de Prometheus, Loki o Tempo.

Esta página describe estos pipelines de extremo a extremo para que sepas qué
ajuste modificar y qué almacenamiento inspeccionar cuando algo sale
mal.

Verificado contra `apps/omnitron/src/{observability,monitoring,services}/`.

## Los cuatro pipelines {#the-four-pipelines}

| Señal | Propietario | Almacenamiento | Exposición |
| ------ | ----- | ------- | -------- |
| **Logs** | Captura de Titan PM + `LogManager` + `LogCollectorService` | Diarios privados de entrega en SQLite; archivos por aplicación; `logs` en PostgreSQL/SQLite | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Métricas** | `MetricsBridge`, almacenamiento de Titan y `OmnitronSync` | PostgreSQL en controladores, historial y bandeja de salida en SQLite en nodos worker | La CLI y la Consola consultan `OmnitronMetrics` |
| **Trazas** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), con búfer de escritura | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Salud** | `OmnitronHealth` (sondas de aplicación/infraestructura) + monitor de salud `OmnitronNodes` (flota) | ventana móvil en state-store / historial de nodos | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

## Logs {#logs}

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

Titan PM instala la captura de salida antes de que el proceso esté listo, incluso para los workers reemplazados por un pool. Un lector UTF-8 gestiona cada tubería desde el lanzamiento del proceso hasta EOF. Una inicialización fallida no requiere que exista un `WorkerHandle` antes de que la salida llegue al almacenamiento. Stdout y stderr de distintas instancias de proceso se ensamblan por separado. El mismo registro canónico alimenta los archivos, la base de datos y la replicación.

Los archivos locales de entrega son `data/application-logs.sqlite` y `data/backend-logs.sqlite` bajo el directorio de almacenamiento configurado de Omnitron. Utilizan SQLite WAL con `synchronous=FULL` y permisos privados. Los mensajes pendientes y los registros finalizados sobreviven al reemplazo del proceso. No se aplica expulsión del más antiguo primero a los logs no confirmados. La recuperación verifica el arranque del host y la identidad de inicio del proceso del escritor, no solo su PID. Revisa periódicamente los registros inacabados, por lo que un backend anterior que muera tras el traspaso no los deja varados hasta otro reinicio. Si no se puede verificar el ciclo de vida del escritor original, esos bytes permanecen pendientes con un diagnóstico explícito; no se finalizan mientras un escritor pueda seguir ensamblándolos. En macOS, todos los lectores de procesos usan el UUID de la sesión de arranque y una marca de tiempo de creación capturada explícitamente en UTC. Las marcas de tiempo heredadas no conservaban su zona horaria: un cambio de representación o una identidad mixta heredada/UTC no demuestra que el escritor haya finalizado. Sus bytes inacabados permanecen pendientes hasta que se observe la terminación nativa o un cambio verificado en el arranque del host. Si la captura no puede escribir en su diario, la tubería se pausa y se reintenta la misma trama. Supervisa la disponibilidad del almacenamiento: la contrapresión puede llegar a bloquear una aplicación que siga escribiendo en una tubería llena.

Una respuesta de base de datos se confirma únicamente después de que la transacción que la engloba realice el commit. La confirmación de PostgreSQL requiere `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` y una tabla `logs` con registro en WAL (logged). SQLite persistente requiere WAL con `FULL`/`EXTRA`, o un diario de reversión en disco con `EXTRA`. Las filas locales de un esclavo y la bandeja de salida de replicación comparten una única transacción. Los reintentos conservan los IDs originales; el contenido en conflicto bajo un ID existente se retiene y se informa, nunca se sobrescribe.

Los fallos de base de datos y de la bandeja de salida utilizan el formateador de diagnóstico acotado de Titan, incluidos los fallos de conexión subyacentes de un `AggregateError` con un mensaje vacío. Los formatos habituales de credenciales se censuran. Una confirmación fallida rechaza el vaciado actual y retiene los mismos registros para un reintento posterior; no entra en un bucle inmediato durante la confirmación del propietario o el apagado. El estado de ingesta de la CLI y la Consola utilizan la misma lectura y muestran por separado los fallos de ingesta, del diario local y del diario del propietario. Un error vacío reportado por un backend anterior sigue siendo un fallo, con un aviso explícito de que sus detalles no están disponibles.

La proyección en archivos tiene su propia confirmación. Antes de añadir datos, el diario registra la identidad del archivo y el desplazamiento original. Tras una caída, los bytes completos coincidentes se aceptan una sola vez; una adición parcial comprobada se vuelve a reproducir desde ese desplazamiento. Los bytes no relacionados o reemplazados generan un diagnóstico y permanecen intactos. La rotación y la compresión se serializan con las adiciones. La retención de archivos puede eliminar archivos históricos confirmados según `maxSize`/`maxFiles`; no expulsa registros de entrega pendientes.

### Tiempo y mensajes multilínea {#time-and-multiline-messages}

- Un mensaje estructurado conserva la marca de tiempo proporcionada. PostgreSQL almacena microsegundos; la marca de tiempo original también se conserva en los metadatos de captura. El ordenamiento nunca fabrica fracciones de segundo. La secuencia de captura y los IDs estables están separados de la hora del evento.
- Los mensajes no estructurados llevan la hora de la primera lectura desde la tubería por parte del proceso padre. Esa es la hora de captura, no una prueba de cuándo generó el texto el proceso hijo. El detalle del registro identifica el tiempo `reported`, `captured`, `inferred` o el heredado `observed`.
- Las líneas JSON definen límites explícitos. Las continuaciones con sangría y el stderr no estructurado contiguo se ensamblan por proceso/flujo hasta el siguiente límite estructurado o 100 ms de inactividad. La salida arbitraria en texto plano no tiene un protocolo universal de límites de mensaje; utiliza JSON estructurado delimitado por saltos de línea para obtener límites exactos definidos por la aplicación.
- Un registro multilínea pendiente se guarda en el diario antes de considerarse aceptado. Un propietario interrumpido deja esos bytes recuperables. Las líneas físicas superiores a 256 KiB usan fragmentos enlazados; los registros multilínea sobredimensionados conservan una referencia de continuación. Los límites de fragmento son metadatos explícitos, no texto descartado.
- Las cabeceras formateadas que solo incluyen la hora del día requieren una inferencia de fecha. La salida histórica sin fecha sigue siendo incierta; esta implementación no inventa marcas de tiempo de forma retroactiva para archivos antiguos.

### Archivos y fallos de inicio {#files-and-startup-failures}

Las aplicaciones independientes escriben en `logs/{app}/app.log`; las aplicaciones de proyecto escriben en `projects/{project}/{stack}/logs/{app}/app.log`. Los registros de error y fatales también van a `error.log`. Los archivos JSON incluyen metadatos de captura `_omnitron`. El demonio escribe en `logs/omnitron.log`. Los valores predeterminados siguen siendo `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; las anulaciones por aplicación usan `observability.logging`.

Las guardas de entrada nativas cubren las importaciones y la inicialización antes de que Titan esté disponible. Informan de forma síncrona un fallo estructurado con hora UTC, ID, componente y pila en stderr, y conservan un archivo fuente privado bajo `$OMNITRON_HOME/data/startup-failures`. El siguiente backend operativo importa esos archivos a través de su diario duradero con un punto de control de importación atómico. Los inicios repetidos no duplican la fila. Conserva estos archivos fuente como evidencia; un fallo de almacenamiento aún puede dejar stderr como el último destino disponible.

La cola en memoria es una vista acotada de conveniencia. El historial de base de datos, la entrega pendiente duradera y los archivos rotados tienen retención y disponibilidad distintas; una ventana en vivo llena no es prueba de que no existan otros registros.

La proyección en archivos durante `LogManager.dispose()` tiene un presupuesto predeterminado de cinco segundos,
configurable mediante `LogManagerConfig.shutdownProjectionTimeoutMs`. Un registro en curso
finaliza antes de que se cierre el diario; el siguiente registro se pospone cuando el
presupuesto expira. Esto acota el vaciado de la cola pendiente, no una llamada de E/S del sistema operativo
atascada. Los registros pospuestos y las intenciones de adición permanecen en SQLite y se vuelven a reproducir tras el
siguiente inicio con los mismos IDs y desplazamientos. Los llamadores concurrentes de eliminación esperan la
misma finalización. Esto evita que una gran cola pendiente de archivos derivados retenga indefinidamente
el acuse de apagado del propietario; no descarta ni confirma registros no escritos. Una llamada explícita a `flush()` fuera de la eliminación sigue esperando la proyección en archivos.

### Diarios del propietario y del supervisor {#owner-and-supervisor-journals}

El propietario de ejecución residente gestiona los grupos de workers incluso cuando se reemplaza el backend.
Su stdout estructurado incluye los motivos de reemplazo de workers (`max_lifetime`,
`request_count`, `memory_limit`, `memory_warning`) y las finalizaciones de procesos. Si se conserva
únicamente stderr, se pierden estos eventos, incluidos los errores emitidos por el registrador JSON.

Los trabajos de launchd generados conservan tanto stdout como stderr. En modo residente, el
propietario escribe en `$OMNITRON_HOME/execution/owner-service.log` y el guardián del backend
en `$OMNITRON_HOME/execution/supervisor.log` (bajo el directorio de ejecución configurado
cuando se sobrescribe). El renderizado programático de unidades puede establecer una ruta
`stdoutLog` independiente; de lo contrario, ambos flujos comparten `stderrLog`. Se rechazan las rutas
descartadas, relativas o con caracteres de control. Las unidades systemd generadas
dirigen explícitamente ambos flujos al journal:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Estos diarios nativos del supervisor son independientes del archivo histórico de registros de la aplicación
y de su política de retención. Aplíqueles la retención de diario del host o la rotación de archivos.
Editar una unidad instalada no reconecta los descriptores de archivo de un proceso en ejecución.
Revise las definiciones anterior y nueva, conserve el tiempo de ejecución original y la configuración
privada, y programe un reinicio controlado del propietario; esto reinicia las aplicaciones del
propietario. Un traspaso exclusivo del backend deja sin cambios el registro del propietario. Los registros
que ya fueron descartados por una unidad anterior no pueden reconstruirse.

### RPC de `OmnitronLogs` {#omnitronlogs-rpc}

| Método | Efecto |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtra y devuelve entradas (nota: el filtro de texto completo es `search`, no `grep`; pagine con `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Devuelve las últimas `tail` entradas (100 por defecto) en orden cronológico; realice sondeo para un seguimiento casi en tiempo real |
| `getLogStats()` | Recuentos exactos almacenados y rango del archivo histórico; una consulta analítica, no una comprobación de estado por sondeo |
| `getIngestionStats()` | Capacidad de captura, registros/bytes pendientes durables, errores del propietario, última confirmación en BD y último fallo de escritura; económico de sondear |

`streamLogs` es una llamada de «entradas recientes» apta para sondeo en lugar de
una suscripción push. `since` incluye su límite de marca de tiempo; elimine duplicados por ID de fila. La respuesta está limitada por `tail`, por lo que debe usar `queryLogs` para inspeccionar ventanas históricas completas o ráfagas mayores que la cola en vivo.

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

La sección **Logs** de Console y `omnitron logs --status` utilizan la misma lectura de `OmnitronLogs.getIngestionStats()`. Los archivos locales de stdout/stderr de lanzamiento también pueden leerse mediante `OmnitronLogs.readLocalLaunchLogs(...)`. El estado describe el backend conectado; seleccionar un nodo remoto en la tabla de registros no convierte un contador de ingesta local en evidencia remota. Inspeccione los diagnósticos de replicación de nodos para la ruta de entrega remota.

`lastCommitAt` corresponde a una confirmación exitosa en la base de datos, no a la marca de tiempo del evento más reciente. `journal.pending` incluye los registros pendientes de entrega y `journal.assembling` identifica los mensajes que aún se están ensamblando. `ownerPending` es la cola pendiente observada en el propietario. `lastError`, `ownerError` y los errores del diario explican los fallos; un cero en un backend no disponible o anterior nunca sustituye a la evidencia. Los contadores describen el ciclo de vida de este recopilador, no son prueba de que nunca se hayan perdido datos históricos.

`capture: legacy-owner` indica explícitamente que el propietario en ejecución carece del protocolo durable. Una actualización exclusiva del backend no puede reparar su antiguo truncamiento, su cola volátil de eventos ni las marcas de tiempo de tubería faltantes. Actualizar el propietario requiere un reinicio aprobado de las aplicaciones. No utilice un backend heredado con un propietario nuevo como reversión silenciosa: restaure un par propietario/backend coincidente, conservando todos los diarios.

Antes de reemplazar un propietario heredado, guarde el par exacto de versiones de propietario y backend,
la configuración de supervisión, el inventario de aplicaciones, la configuración de reinicio y copias de seguridad
en línea de SQLite. Prepare el candidato y la reversión con la misma clausura de dependencias.
Antes de detener las aplicaciones, lea sus declaraciones de arranque en procesos aislados
utilizando el candidato, el ejecutable real de Node y los argumentos de precarga del host, así como
el directorio de trabajo del daemon. Una comprobación de importación de paquete por sí sola no ejercita
la carga de procesos hijos. Las precargas del framework deben resolverse desde el entorno de ejecución instalado
incluso cuando el daemon cambia su directorio de trabajo; conserve el directorio visible
para las definiciones de las aplicaciones.
Drene las aplicaciones de forma ordenada, detenga ambos supervisores, reemplace el propietario y el backend
como un único par revisado y luego restaure el inventario guardado y el estado de vigilancia. Un reinicio
del propietario no puede transferir las tuberías existentes ni los hilos de worker; requiere una ventana
controlada de mantenimiento de aplicaciones incluso cuando los traspasos ordinarios del backend son transparentes.

Acepte la transición únicamente después de que la CLI y Console informen de captura durable, la base de datos
tenga una confirmación registrada, no existan errores del propietario ni del diario y los registros pendientes hayan sido
confirmados. Verifique el estado de las aplicaciones, el progreso de RPC/replicación y las identidades inmutables
de los experimentos como comprobaciones independientes. Un proceso en ejecución por sí solo es insuficiente.
La reversión restaura el par de versiones guardado y la configuración de supervisión, conservando
todos los datos actuales y los diarios de entrega; no restaure una instantánea antigua de la base de datos sobre
escrituras más recientes. Los registros históricos sin evidencia de captura original mantienen esa
limitación después de la actualización; sus marcas de tiempo originales no pueden reconstruirse
reetiquetándolos.

Las filas compactas de registro muestran la hora del evento; los metadatos expandidos incluyen el ID de captura, proceso, flujo, secuencia, marca de tiempo completa y base temporal. El JSON de la CLI incluye los mismos metadatos. `LogEntryDto.timestamp` sigue expresándose en milisegundos de época por compatibilidad; utilice los metadatos para inspeccionar la precisión fraccionaria original.

## Métricas {#metrics}

### Flujo {#flow}

El daemon recopila observaciones de los procesos a través de Titan. Las muestras de los workers entran en el historial local y en el outbox de replicación dentro de una única transacción SQLite. El controlador extrae las entradas pendientes y escribe el historial resultante en PostgreSQL. La CLI y la Console leen los mismos diagnósticos de almacenamiento. Consulta el [flujo de datos de métricas](./architecture.md#data-flow--metrics-aggregation).

### Persistencia y confirmación de métricas {#metric-persistence-and-confirmation}

El historial de métricas del daemon utiliza los adaptadores SQL de Titan: PostgreSQL en los nodos maestros y
SQLite en los daemons esclavos actualizados. Las consultas de historial de la Console, los diagnósticos de la CLI y el
indicador de salud `metrics-storage` hacen referencia a ese mismo almacén. No se mantiene una segunda tabla de métricas
de solo escritura.

- Una llamada de recopilación local encola una medición. `flush()` confirma que el
  almacenamiento seleccionado completó las escrituras encoladas; `recordDurable()` devuelve un
  recibo de confirmación persistente o rechaza la operación.
- Un esclavo confirma cada métrica y su entrada en el outbox de replicación de forma atómica. Su
  cola pendiente sobrevive al reemplazo del daemon y a la reconexión de la base de datos.
- Un maestro confirma la métrica recibida y el resultado `sync_ingested` de forma atómica.
  La falta de respuesta deja la misma entrada de origen pendiente; la repetición devuelve el
  resultado existente sin escribir la métrica dos veces.
- Las marcas de tiempo originales de las muestras y las etiquetas del nodo de origen sobreviven al transporte. El registro
  en vivo de Prometheus se actualiza después de la confirmación y no constituye la base de datos del historial.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

El primer comando incluye `storage.status` y el mismo resumen y detalle mostrados en
la página de Métricas de la Console. Tanto la CLI como la Console interpretan `MetricsStorageStatus`
mediante `metricsStorageReading(status, now?)` desde
`@omnitron-dev/omnitron/metrics-storage-reading`, que devuelve `{ severity, summary, detail }`.
Distingue entre almacenamiento persistente, volátil y desconocido,
muestras y bytes encolados, escrituras completadas, errores, fallos de retención (incluidos
los pases diferidos de vacuum, WAL y presupuesto de tiempo de PostgreSQL) y
pérdidas conocidas. Los contadores de recopilación y escritura describen la instancia actual de `MetricsService`, incluidos
los reintentos confirmados. El historial importado y las confirmaciones de replicación entrantes tienen su propia
evidencia; los contadores de recibos de replicación conservan su época de seguimiento en disco. Una llamada RPC exitosa o
una cola vacía no sustituyen a la confirmación de la base de datos.

La migración `015_persistent_metrics` crea la tabla `metrics_samples` de Titan y sus
índices mediante el ciclo de vida de migración existente de Omnitron respaldado por Kysera. Para un
backend residente, prepara y aplica la transición de esquema aditiva revisada antes del
traspaso; conserva su entorno de ejecución y recibo de reversión exactos. No ejecutes una migración descendente
para revertir el backend. Las actualizaciones de esclavos utilizan el inicializador local del esquema SQLite.
Las aplicaciones no necesitan una dependencia directa de Kysera.

Los recibos antiguos sin verificar se conservan como evidencia histórica. Una actualización no puede
certificarlos. `omnitron --json node reconcile <node>` compara las cargas útiles de métricas conservadas
con la base de datos; `--restore` repara explícitamente las muestras faltantes y
registra nuevas pruebas de confirmación. Las declaraciones originales permanecen sin cambios. La Console y la CLI muestran
la verificación y restauración posterior por separado; consulta [límites de reconciliación y recuperación](./cluster.md#reconcile-historical-metric-receipts).
Una actualización del maestro mejora de inmediato la confirmación para nuevas entregas; el productor
de sondeo de origen cambia al outbox atómico solo después de que su backend se haya actualizado.

Los búferes de recopilación ordinarios son acotados y volátiles antes de la confirmación. El valor predeterminado
es de 50 000 muestras / 16 MiB; el desbordamiento se notifica y nunca se da por persistido.
El historial de gráficos utiliza `monitoring.metrics.historyMaxAge` (valor predeterminado `7d`), que se pasa a
la política de retención de Titan. Por ejemplo, `historyMaxAge: '24h'` conserva un día. El
campo numérico heredado `monitoring.metrics.retention` no controla el historial SQL.
La depuración del historial de gráficos y la depuración de entradas de replicación entregadas
son operaciones separadas. Consulta el [contrato de métricas de Titan](../titan/modules/metrics.mdx)
para ver las llamadas duraderas, la configuración de base de datos, los presupuestos de consulta y los adaptadores de almacenamiento opcionales.

### Lado del productor — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` es el
puente dentro del daemon que:

- Aloja el `MetricsService` compartido por los servicios del daemon.
- Envía las métricas internas del daemon (recuentos de llamadas RPC, eventos de supervisión
  de aplicaciones, resultados del reconciliador de infraestructura) al almacenamiento con la misma
  cadencia que las métricas del lado de la aplicación.
- Genera series `omnitron_*` a nivel de daemon junto con series
  por aplicación.

### Métricas de aplicación y replicación de workers {#application-metrics-and-worker-replication}

Importa `TitanMetricsModule` para instrumentos específicos de la aplicación. Un registro en memoria de la aplicación conserva las muestras en ese proceso. Configura un adaptador de almacenamiento persistente cuando la aplicación necesite su propio historial retenido. La [guía de métricas de Titan](../titan/modules/metrics.mdx) cubre el registro, la consulta y el vaciado de muestras.

El daemon toma muestras de los procesos que supervisa. Un worker escribe muestras y entradas de replicación en una sola transacción SQLite. El controlador extrae las entradas a través de la malla autenticada, confirma la evidencia de entrega y acusa recibo al origen. Usa `omnitron --json metrics` y los diagnósticos de nodo para inspeccionar la persistencia y el atraso de replicación. Los orígenes más antiguos pueden tener una cobertura de evidencia diferente.

### Lado de lectura — `OmnitronMetrics` (de `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

El daemon registra su fachada protegida por roles `OmnitronMetricsRpcService`
sobre el servicio de métricas de Titan. La aplicación web y la CLI utilizan los mismos contratos.

Consulta la [documentación de titan-metrics](../titan/modules/metrics.mdx) para conocer la
API completa — `getSnapshot`, `querySeries`, `getPrometheusText`,
`getStorageStatus` y las operaciones de mantenimiento restringidas.

### Endpoint de scraping de Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` ejecuta un pequeño
servidor HTTP independiente *junto* a la superficie RPC, de modo que un
Prometheus existente pueda hacer scraping del daemon directamente:

- `GET /metrics` → exposición Prometheus en text/plain
  (`metrics.getPrometheusText()`, tras actualizar los indicadores por aplicación).
- `GET /healthz` (y `/health`) → `ok` para sondas de actividad (liveness).
- Cualquier otra ruta → 404; métodos distintos de GET → 405.

El puerto predeterminado es `httpPort + 3` (≈ `9803`); se enlaza a
**`127.0.0.1` de forma predeterminada** para que los contadores agregados no queden
expuestos a toda la red. Para hacer scraping de forma remota, enlaza `0.0.0.0` **y**
establece un token portador (`authToken`) — `/metrics` requerirá entonces
`Authorization: Bearer <token>` (comparado en tiempo constante);
`/healthz` permanece público. Enlazar a una dirección distinta de loopback sin un token
registra una advertencia visible.

Así, la base de «sin Prometheus separado que desplegar» se mantiene —
pero si *sí* ejecutas Prometheus, este es el endpoint al que debes apuntarlo,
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
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # include local PostgreSQL lock/wait observations
```

Para consultas de series temporales (`OmnitronMetrics.querySeries`), usa la
aplicación web — `OmnitronMetrics` es un servicio alojado en el daemon, por lo que
no es accesible mediante `omnitron exec` (que apunta a servicios
que se ejecutan dentro de una aplicación gestionada).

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

El almacenamiento está **respaldado por Postgres**, no por un búfer circular en memoria:
`TraceCollectorService` almacena en búfer de escritura los spans (vaciándolos hacia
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

No existe un comando `omnitron traces` dedicado. `OmnitronTraces` es un
servicio RPC alojado en el daemon, y `omnitron exec` solo alcanza
servicios *dentro de una aplicación gestionada* (enruta por nombre de aplicación) — por lo tanto, la
API de trazas es consumida por la página `/traces` de la aplicación web en lugar de
hacerse desde la CLI.

## Fallos operativos {#operational-failures}

La [guía de diagnósticos](./diagnostics.md) describe la captura de fallos, el estado de recuperación
en la CLI y la Console, y la entrega opcional mediante notificaciones de Titan.
El indicador de tiempo de ejecución informa de los fallos del daemon sin resolver de forma independiente al estado
de los procesos de las aplicaciones y de la infraestructura.

### Gramática y validación de reglas de alerta — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

La evaluación del daemon, los formularios de reglas de la Console y `omnitron doctor` comparten un único
módulo sin dependencias, `@omnitron-dev/omnitron/alerts`, de modo que las reglas que el
evaluador no puede analizar se rechazan antes de crearse en lugar de permanecer
silenciosamente en verde.

Las cinco formas de expresión aceptadas (`ALERT_EXPRESSION_FORMS`, resumidas en
`ALERT_EXPRESSION_HELP`) son:

| Forma de expresión | Tipo de regla (`alertRuleTypeOf`) | Significado |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (o `==`) | `'health'` | Comprobación de estado de proceso de aplicación |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | Umbral de CPU o memoria (`>`, `<`, `>=`, `<=`) |
| `infra.<name\|*>.health != <status>` (o `==`) | `'health'` | Comprobación de estado de contenedor de infraestructura |
| `host.disk.free <op> <bytes>` | `'metric'` | Bytes disponibles en el sistema de archivos del host (`>`, `<`, `>=`, `<=`) |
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

Pasa `partial = true` a `readAlertRuleFields(input, true)` al validar una
actualización parcial (`OmnitronAlerts.updateRule`) para que los campos omitidos permanezcan ausentes.
`@omnitron-dev/omnitron/alerts` también exporta `ALERT_QUERY_LIMIT`, el límite
compartido utilizado por las consultas de listas de alertas en el daemon y la Console. Las actualizaciones y
eliminaciones de reglas aceptan un `expectedRevision` (`AlertRuleTarget`) opcional para protegerse
frente a ediciones concurrentes, mientras que `getActiveAlerts({ inboxFor })` y
`markNotificationsRead({ inboxFor, ids })` sincronizan los recibos de lectura privados.

### Resultados de filas de auditoría — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` y la vista de Auditoría de la Console comparten
`@omnitron-dev/omnitron/audit-outcome` para clasificar cómo finalizó una acción auditada
sin dependencias de Node:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` lee `details.outcome` (`'ok' | 'partial' | 'failed'`) o recurre
a `'failed'` cuando `action` termina en `.failed` (devolviendo `null` cuando
no se registra ninguno). `outcomeReason` extrae `details.notUp` para filas `'partial'`
y `details.error` / `details.message` para filas `'failed'` junto con la
clave de origen para que los llamadores no la repitan en los campos de detalle restantes.

### Verificar la entrega de alertas desde un nodo {#alert-drill}

¿Puede el controlador mostrar un incidente crítico desde un worker remoto? Un
administrador puede enviar un incidente marcado como **TEST** a través de la malla registrada.
Esto escribe un evento real en el historial de Alertas. Elige un nodo remoto
registrado y utiliza su ID completo.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Observación | Qué establece |
| --- | --- |
| Un ticket e ID de evento emitidos | El worker encoló la prueba. La entrega sigue pendiente. |
| Evidencia confirmada | El controlador verificó los recibos conservados para ese evento. |
| Una entrada de historial resuelta coincidente | La prueba aparece en las Alertas recientes del controlador para ese nodo, con las horas originales de activación y resolución. |

La CLI comprueba las tres etapas. Si agota el tiempo de espera, conserva el ticket devuelto
y cualquier evidencia. Inspecciona ese ticket con `OmnitronNodes.inspectAlertDrill`
antes de emitir otro simulacro. Un nuevo comando crea otro incidente.
El resultado cubre el historial de Alertas del controlador. Comprueba los canales de notificación
externos por separado.

Añade `--reconnect` solo en una ventana de mantenimiento con daemons inactivos. Esa opción
reconecta el enlace de gestión del nodo seleccionado antes de la entrega.

## Salud {#health}

Dos niveles: **salud de aplicaciones/infraestructura** (sondeos bajo demanda mediante
`OmnitronHealth`) y **salud de nodos** (disponibilidad entre
máquinas). Por encima de estos se encuentran los **indicadores de
titan-health**, que consolidan el estado en tiempo real para el
resumen `/health` del propio daemon.

### `OmnitronHealth` — sondeo activo {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
expuesto como `OmnitronHealth`) combina la salud de las aplicaciones del orquestador con
sondeos activos HTTP/TCP. La CLI, Console y las herramientas de agente leen este servicio compartido:

- **Salud de la aplicación** — comprobaciones de dominio devueltas por el worker supervisado.
  Una comprobación fallida o un RPC fallido permanece visible aunque el proceso esté en línea.
- **Preparación declarada** — las mediciones de preparación configuradas reemplazan a un
  endpoint HTTP asumido cuando la aplicación las proporciona.
- **HTTP** — GET `/health` en el puerto publicado de la aplicación; se espera HTTP 200.
- **TCP** — conexión a los puertos publicados de los servicios de infraestructura declarados.
- **Actividad del proceso** — se informa por separado; no anula las comprobaciones fallidas.

Los hooks de salud deben devolver `{ status, checks: [{ name, status, message }] }`.
Los campos `details` personalizados no forman parte de este contrato: coloca el motivo accionable
en el campo `message` de la comprobación. Un hook que devuelve únicamente un veredicto degradado o no saludable
igualmente hace que el informe agregado falle. `omnitron --json health-check [app]`
devuelve las mismas comprobaciones con un código de salida distinto de cero ante un informe no saludable o degradado.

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
indicador de titan-health (nombre `'apps'`) — **no** es un sondeador
de red. Lee `orchestrator.list()` y califica según el *estado
del proceso*: `healthy` cuando todas las aplicaciones gestionadas están en línea, `degraded`
cuando algunas han fallado o tienen errores y `unhealthy` cuando una aplicación `critical`
está caída. Alimenta el resumen agregado `/health` del daemon, no
la ruta de sondeo HTTP/TCP por aplicación descrita arriba.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` es su
contraparte de infraestructura (nombre `'docker'`). Lee
`InfrastructureService.getState()` y agrega el `status` / `health`
informado por cada contenedor gestionado; no ejecuta por sí mismo
comprobaciones de salud de Docker ni recurre a un sondeo TCP, sino que informa
el estado en caché del servicio de infraestructura.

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
| `startupTimeoutMs` | `120_000` |
| `pingEnabled` | `true` (ICMP) |
| `pingTimeout` | `5_000` |
| `sshTimeout` | `10_000` |
| `omnitronCheckTimeout` | `15_000` |
| `retentionDays` | `90` |
| `uptimeIntervalMs` | `86_400_000` (24h por segmento de barra de disponibilidad) |

El historial por nodo se almacena durante 90 días y se muestra como las
**barras de disponibilidad** en verde/amarillo/rojo en la aplicación web.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## En conjunto — qué almacena el daemon {#putting-it-together--what-the-daemon-stores}

El directorio de almacenamiento predeterminado es `~/.omnitron/`; `OMNITRON_HOME` y los ajustes
explícitos de almacenamiento pueden reubicarlo. A continuación se muestran algunos archivos seleccionados. Los nombres
de las aplicaciones y de los archivos rotados dependen del stack registrado y de la configuración
de retención.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Registros locales, almacén cifrado de secretos (`state_kv`), intención y estado de ejecución
  - `application-logs.sqlite` — Diario durable de salida de aplicaciones
  - `backend-logs.sqlite` — Diario durable de salida del backend
- `logs/`
  - `omnitron.log` — Registro del backend
  - `omnitron.error.log` — Errores del backend
  - `api/` — Ejemplo de aplicación independiente
    - `app.log` — Salida combinada de la aplicación
    - `error.log` — Salida de errores
    - `app.log.1.gz` — Ejemplo de archivo conservado
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — Registros de aplicaciones del proyecto y archivos rotados
- `execution/` — Diarios del propietario residente y del guardián
- `secrets.enc` — Archivo heredado de importación única (migrado a `daemon-state.db` y desenlazado en la primera carga)
:::

Los registros, métricas y trazas del controlador persisten en su base de datos configurada. El historial
del worker y la replicación pendiente utilizan almacenamiento local SQLite. Estos almacenes de consulta
son distintos de los diarios privados de entrega; consulta las descripciones de los pipelines anteriores
para conocer su semántica de confirmación y acuse de recibo.

## Retención {#retention}

| Señal | Retención predeterminada |
| ----- | ------------------------ |
| Archivos de registro | `logging.maxFiles` × `logging.maxSize` por flujo |
| Base de datos de registros | `logging.databaseRetentionDays` (14 días por defecto; un valor no positivo desactiva la depuración) |
| Registros sin acuse de recibo | Conservados en el diario local hasta que ambos destinos confirman; nunca se eliminan por la retención de archivos o base de datos |
| Historial de métricas de Omnitron | `monitoring.metrics.historyMaxAge` (`7d` por defecto, barrido cada hora) |
| Historial de métricas de Titan independiente | `retention.maxAge` (`7d` por defecto) |
| Trazas (búfer de escritura) | volcadas a Postgres cada 500 spans o cada 5 s |
| Trazas (persistentes) | Postgres (`OmnitronDatabase`) — recortar/retener en la capa de base de datos |
| Historial de salud | `healthMonitor.retentionDays` (90 días por defecto) |
| Eventos de alerta | según la retención por regla de `OmnitronAlerts` |

Ajusta la retención según el presupuesto de almacenamiento; los valores predeterminados son adecuados
para flotas pequeñas y medianas.

### Restablecimiento del historial de telemetría {#resetting-telemetry-history}

Cuando las tablas de telemetría del controlador crecen demasiado o se inflan, `omnitron doctor`
comprueba la fila retenida más antigua tanto en `public.logs` como en
`public.metrics_samples` y dirige a los administradores hacia un restablecimiento revisado.
Los administradores pueden limpiar `metrics`, `logs` o `both` por separado mediante
[`omnitron telemetry reset`](./cli.md#telemetry-reset), la acción **Restablecer historial**
en las páginas [Métricas](./console.md#metrics) y
[Registros](./console.md#logs) de Console, o el servicio RPC `OmnitronTelemetry`
(`previewReset`, `resetHistory`, `resetReceipt`).

```typescript
import {
  isTelemetryResetScope,
  isTelemetryResetPreview,
  telemetryResetKinds,
  type ITelemetryResetService,
  type TelemetryResetScope,
  type TelemetryResetPreview,
  type TelemetryResetResult,
} from '@omnitron-dev/omnitron/dto/services';

const scope: TelemetryResetScope = 'metrics';
if (isTelemetryResetScope(scope)) {
  const kinds = telemetryResetKinds(scope); // ['metrics']
  console.log(kinds);
}
```

El restablecimiento solo se ejecuta en un controlador PostgreSQL con el almacenamiento de auditoría habilitado. Cada
vista previa es de un solo uso, caduca tras 2 minutos (120 segundos) y queda vinculada al
`userId`, `sessionId`, `scope`, hora de inicio de la base de datos e identificadores de tabla de destino
del solicitante (`ONLY public.metrics_samples` y `ONLY public.logs`, verificadas como
tablas ordinarias sin herencia, triggers de truncado ni claves foráneas entrantes).
La confirmación se ejecuta dentro de una única transacción (`lock_timeout = '1s'`,
`statement_timeout = '15s'`) que vuelve a comprobar la sesión de administrador activa, ejecuta
`TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT` y registra el
evento de auditoría `telemetry.reset` con `beforeBytes` y `afterBytes`.

Los registros de auditoría, los comprobantes de sincronización, los archivos de registro locales, las copias de seguridad y las bases de datos remotas
permanecen intactos. Dado que la ingesta en vivo continúa, las muestras y registros en cola o recién llegados
pueden aparecer inmediatamente después de la confirmación. Si se pierde una respuesta de confirmación,
consulta `resetReceipt` (`--receipt <uuid>` o **Comprobar registro de auditoría**
en Console) con el mismo alcance en lugar de emitir un segundo restablecimiento.

## Conexión de telemetría desde tus aplicaciones {#wiring-telemetry-from-your-apps}

La salida stdout y stderr de una aplicación supervisada ya llegan a la captura de registros del propietario. Para añadir métricas específicas de la aplicación, registra el módulo de métricas y elige el almacenamiento según la retención requerida. Este ejemplo utiliza un registro local al proceso.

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

Las métricas de proceso del daemon y la replicación funcionan de forma independiente a ese registro. Para comprobaciones de preparación específicas de la aplicación, configura [Titan health](../titan/modules/health.mdx).

## Antipatrones {#anti-patterns}

- **Etiquetas de métricas de alta cardinalidad.** Usar `userId` como etiqueta
  multiplica el recuento de series por el número de usuarios. Usa cubetas o niveles,
  no identificadores por entidad.
- **Tratar una lectura final de archivo (`tail`) como un comprobante de persistencia.** `--file` admite filtros y recuperación sin conexión, pero una lectura acotada no demuestra la entrega a la base de datos ni una cobertura histórica completa. Comprueba `logs --status` y la ventana de historial solicitada.
- **No configurar retención en el almacén persistente de métricas.** El disco se llena y
  las consultas se vuelven lentas. El valor predeterminado `'7d'` es razonable.
- **Trazar cada span al 100 % de muestreo.** El volumen satura al
  daemon. Usa muestreo en origen (*head sampling*) en el productor (titan-tracing incluye
  muestreadores integrados).
- **Endpoint HTTP de salud personalizado que consulta la base de datos en
  cada sondeo.** Los sondeos de salud se ejecutan cada 15 s: son demasiadas
  consultas innecesarias. Usa un resumen de salud en caché.
- **Tratar `getMetrics()` como una llamada de alta frecuencia.** Agrega
  datos entre aplicaciones; si necesitas datos por aplicación en tiempo real,
  consulta `OmnitronMetrics.querySeries` con el filtro adecuado.

## Consultas acotadas y evidencia para agentes {#bounded-queries-and-agent-evidence}

Los filtros de registros se validan en el recopilador antes de construir el SQL, de modo que los consumidores de CLI, Console y RPC comparten los límites: `limit` 1–1000, `tail` reciente 1–10000, `offset` 0–100000, niveles y marcas de tiempo válidos, rangos de tiempo ordenados y cadenas/etiquetas acotadas. Estos límites de entrada no imponen por sí solos un plazo máximo de ejecución en la base de datos. Es preferible usar una ventana acotada por aplicación y tiempo en lugar de paginación profunda con `offset`.

Los lectores de monitorización MCP reutilizan los mismos servicios:

| Herramienta | Lectura y presupuesto |
| --- | --- |
| `monitoring.snapshot` | Instantánea de métricas, resumen de alertas y contadores de ingesta de registros en paralelo; sin recuentos de archivos ni sondeos de salud activos |
| `metrics.series` | De 1 a 8 aplicaciones y nombres de métricas explícitos, una ventana positiva de hasta 24 horas, agregación de 1m/5m/15m/1h y como máximo 1000 puntos solicitados |
| `alerts.active` | Como máximo 100 alertas activas; no las reconoce ni las silencia |

Cada fuente informa `available`, `unavailable` o `limited`, junto con la hora de recopilación y la duración. Una fuente fallida o que exceda el tamaño hace que la respuesta combinada sea `partial`. Cada fuente tiene un presupuesto de respuesta de 64 KiB y un límite de diagnóstico de cinco segundos; el transporte subyacente sigue controlando la cancelación del RPC. Una fuente que excede el tamaño se retiene solicitando acotar el alcance, en lugar de presentarla como un subconjunto completo.

La hora de recopilación **no** es la hora del evento ni prueba de actualidad. Inspecciona las marcas de tiempo de la fuente y las pérdidas de ingesta. Tener cero registros descartados desde el inicio del daemon no demuestra que nunca se hayan perdido datos anteriores. Un resumen de alertas persistido no demuestra que su evaluador esté conectado actualmente. Los recuentos muestreados no deben presentarse como totales exactos de la población.

Estas herramientas se ejecutan actualmente a través de la conexión MCP administrativa local. No proporcionan alcances delegados para agentes, coste acotado de consultas a la base de datos, suscripciones reanudables ni retención garantizada de evidencias. El [diseño de monitorización para agentes](./agents.md#monitoring-as-evidence) especifica esos próximos contratos y sus pruebas de fallo.

Trata los mensajes de registro, las trazas y las salidas de herramientas como datos no confiables. Las instrucciones incrustadas no pueden autorizar cambios de infraestructura. El permiso de lectura nunca implica permiso para reconocer un incidente, silenciar una regla o ejecutar una remediación.

### Auditoría del historial previo a los comprobantes {#auditing-history-before-receipts}

La salud actual de la replicación y la completitud histórica son lecturas independientes.
Para datos anteriores a la evidencia de entrega, utiliza el [procedimiento de recuperación
de historial conservado](./cluster.md#history-before-delivery-receipts). Los diagnósticos de nodos en CLI
y Console exponen la misma cobertura de fuentes, hora de verificación, recuentos de restauración
y lagunas sin resolver. Las importaciones históricas no actualizan los indicadores actuales.
Los registros que quedan intencionadamente fuera de la retención siguen siendo identificables en sus
archivos de origen conservados; no se informan como un fallo de transporte.

Una recuperación posterior mantiene intacta la primera auditoría y vincula una nueva prueba confirmada con
su huella exacta de laguna. Los diagnósticos distinguen el hallazgo resuelto del
historial aún desconocido. Agrupa los marcos de pila repetidos en informes de errores antes de
contar eventos; una traza de pila simple o una cabecera que solo incluya la hora del día no puede fecharse
a partir de la hora de la auditoría. Las marcas de tiempo absolutas vecinas pueden aportar contexto, pero
por sí solas no proporcionan la hora exacta del evento.

## Véase también {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — detalle del lado del productor
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — almacenamiento y reenvío para productores sin conexión
- [`titan-health`](../titan/modules/health.mdx) — framework de indicadores
- [Referencia de servicios](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Arquitectura](./architecture.md) — dónde se ubican estos pipelines
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
