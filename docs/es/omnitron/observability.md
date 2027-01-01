---
sidebar_position: 10
id: "es/omnitron/observability"
slug: "/es/docs/omnitron/observability"
title: "Observabilidad"
description: "Cómo fluyen los logs, métricas, trazas y estado de salud a través de Omnitron."
locale: "es"
canonicalId: "omnitron/observability"
canonicalSha256: "a427b6977d7e6e9b"
---

# Observabilidad {#observability}

Las aplicaciones supervisadas pueden emitir logs, métricas, trazas y señales de salud a través de Titan y Omnitron. Las señales disponibles dependen de los módulos de la aplicación, la instrumentación y el almacenamiento configurado. Un daemon en ejecución no implica una instrumentación completa. La configuración base no requiere un despliegue separado de Prometheus, Loki o Tempo.

Esta página describe esos pipelines de extremo a extremo para que sepas qué
ajuste modificar y qué almacenamiento inspeccionar cuando algo sale
mal.

Verificado contra `apps/omnitron/src/{observability,monitoring,services}/`.

## Los cuatro pipelines {#the-four-pipelines}

| Señal | Propietario | Almacenamiento | Exposición |
| ----- | ----------- | -------------- | ---------- |
| **Logs** | Captura de Titan PM + `LogManager` + `LogCollectorService` | Diarios de entrega privados en SQLite; archivos por aplicación; `logs` en PostgreSQL/SQLite | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Métricas** | `MetricsBridge`, almacenamiento de Titan y `OmnitronSync` | PostgreSQL en controladores, historial SQLite y outbox en workers | La CLI y Console consultan `OmnitronMetrics` |
| **Trazas** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), con búfer de escritura | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Salud** | `OmnitronHealth` (sondas de aplicación/infraestructura) + monitor de salud de `OmnitronNodes` (flota) | ventana móvil en el almacén de estado / historial de nodos | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM instala la captura de salida antes de que el proceso esté listo, incluso para workers reemplazados por un pool. Un lector UTF-8 maneja cada pipe desde la creación del proceso hasta el EOF. Una inicialización fallida no requiere que exista un `WorkerHandle` antes de que la salida llegue al almacenamiento. Stdout y stderr de diferentes instancias de proceso se ensamblan por separado. El mismo registro canónico alimenta los archivos, la base de datos y la replicación.

Los archivos de entrega locales son `data/application-logs.sqlite` y `data/backend-logs.sqlite` bajo el directorio de almacenamiento de Omnitron configurado. Utilizan SQLite WAL con `synchronous=FULL` y permisos privados. Los mensajes pendientes y los registros finalizados sobreviven al reemplazo del proceso. No se aplica ningún desalojo por antigüedad (oldest-first) a los logs no confirmados. La recuperación comprueba el arranque del host y la identidad de inicio del proceso escritor, no solo su PID. Revisa periódicamente los registros inacabados, de modo que un backend anterior que muera después del traspaso no los deje varados hasta otro reinicio. Si no se puede verificar el tiempo de vida del escritor original, esos bytes permanecen pendientes con un diagnóstico explícito; no se finalizan mientras un escritor pueda seguir ensamblándolos. En macOS, todos los lectores de procesos utilizan el UUID de la sesión de arranque y una marca de tiempo de nacimiento capturada explícitamente en UTC. Las marcas de tiempo heredadas no conservaban su zona horaria: un cambio de representación o una identidad mixta heredada/UTC no demuestra que el escritor haya finalizado. Sus bytes inacabados permanecen pendientes hasta que se observe una muerte nativa o un cambio verificado de arranque del host. Si la captura no puede escribir su diario, el pipe se pausa y se reintenta la misma trama. Supervisa la disponibilidad del almacenamiento: la contrapresión puede terminar bloqueando una aplicación que siga escribiendo en un pipe lleno.

Una respuesta de base de datos se confirma únicamente después de que se complete (commit) la transacción envolvente. La confirmación de PostgreSQL requiere `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` y una tabla `logs` con registro (logged). SQLite persistente requiere WAL con `FULL`/`EXTRA`, o un diario de reversión en disco con `EXTRA`. Las filas locales de un esclavo y el outbox de replicación comparten una única transacción. Los reintentos conservan los ID originales; el contenido conflictivo bajo un ID existente se conserva y se informa, nunca se sobrescribe.

Los fallos de base de datos y de outbox utilizan el formateador de diagnóstico acotado de Titan, incluidos los fallos de conexión subyacentes de un `AggregateError` con un mensaje vacío. Se redactan (ocultan) las formas habituales de credenciales. Una confirmación fallida rechaza el drenaje actual y conserva los mismos registros para un reintento posterior; no entra en bucle inmediatamente durante la confirmación del propietario ni durante el apagado. El estado de ingesta de la CLI y Console utilizan la misma lectura y muestran por separado los fallos de ingesta, del diario local y del diario del propietario. Un error vacío informado por un backend anterior sigue siendo un fallo, con un aviso explícito de que sus detalles no están disponibles.

La proyección a archivos tiene su propia confirmación. Antes de anexar, el diario registra la identidad del archivo y el desplazamiento (offset) original. Tras un fallo, los bytes completos coincidentes se aceptan una vez; una anexión parcial demostrada se reproduce desde ese desplazamiento. Los bytes no relacionados o reemplazados generan un diagnóstico y permanecen intactos. La rotación y la compresión se serializan con las anexiones. La retención de archivos puede eliminar archivos históricos confirmados según `maxSize`/`maxFiles`; no desaloja registros de entrega pendientes.

### Tiempo y mensajes multilínea {#time-and-multiline-messages}

- Un mensaje estructurado conserva su marca de tiempo suministrada. PostgreSQL almacena microsegundos; la marca de tiempo original también sobrevive en los metadatos de captura. El ordenamiento nunca fabrica segundos fraccionarios. La secuencia de captura y los ID estables son independientes de la hora del evento.
- Los mensajes no estructurados llevan la hora de la primera lectura del pipe por parte del proceso padre. Eso es hora de captura, no prueba de cuándo el hijo generó el texto. El detalle del registro identifica el tiempo `reported`, `captured`, `inferred` o el heredado `observed`.
- Las líneas JSON definen límites explícitos. Las continuaciones con sangría y el stderr no estructurado contiguo se ensamblan por proceso/stream hasta el siguiente límite estructurado o 100 ms de tiempo inactivo. La salida de texto plano arbitraria no tiene un protocolo universal de límites de mensaje; utiliza JSON estructurado delimitado por saltos de línea para límites exactos definidos por la aplicación.
- Un registro multilínea pendiente se registra en el diario antes de considerarse aceptado. Un propietario interrumpido deja esos bytes recuperables. Las líneas físicas superiores a 256 KiB utilizan fragmentos enlazados; los registros multilínea de gran tamaño conservan una referencia de continuación. Los límites de fragmento son metadatos explícitos, no texto descartado.
- Los encabezados legibles (pretty) que solo muestran la hora del día requieren una inferencia de fecha. La salida histórica sin fecha sigue siendo incierta; esta implementación no inventa marcas de tiempo retroactivamente para archivos antiguos.

### Archivos y fallos de inicio {#files-and-startup-failures}

Las aplicaciones independientes escriben `logs/{app}/app.log`; las aplicaciones de proyecto escriben `projects/{project}/{stack}/logs/{app}/app.log`. Los registros de error y fatales también van a `error.log`. Los archivos JSON incluyen metadatos de captura `_omnitron`. El daemon escribe `logs/omnitron.log`. Los valores predeterminados siguen siendo `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; las anulaciones por aplicación utilizan `observability.logging`.

Las guardias de entrada nativas cubren las importaciones y la inicialización antes de que Titan esté disponible. Informan sincrónicamente un fallo estructurado con hora UTC, ID, componente y pila (stack) a stderr, y conservan un archivo fuente privado bajo `$OMNITRON_HOME/data/startup-failures`. El siguiente backend funcional importa esos archivos mediante su diario duradero con un punto de control de importación atómico. El inicio repetido no duplica la fila. Conserva estos archivos fuente como evidencia; un fallo de almacenamiento aún puede dejar stderr como el último destino disponible.

La vista de cola (tail) en memoria es una vista de conveniencia acotada. El historial en base de datos, la entrega pendiente duradera y los archivos rotados tienen retención y disponibilidad distintas; una ventana en vivo llena no es evidencia de que no existan otros registros.

La proyección a archivos durante `LogManager.dispose()` tiene un presupuesto predeterminado de cinco segundos,
configurable mediante `LogManagerConfig.shutdownProjectionTimeoutMs`. Un registro en curso
termina antes de que se cierre el diario; el siguiente registro se pospone cuando expira
el presupuesto. Esto acota el drenaje de la acumulación pendiente, no una llamada de E/S del sistema
operativo bloqueada. Los registros pospuestos y las intenciones de anexión permanecen en SQLite y se reproducen tras el
siguiente inicio con los mismos ID y desplazamientos. Los invocadores concurrentes de eliminación esperan la
misma finalización. Esto evita que una gran acumulación de archivos derivados retenga indefinidamente
el recibo de apagado del propietario; no descarta ni confirma registros no escritos. Una llamada explícita a `flush()` fuera de la eliminación sigue esperando la proyección a archivos.

### Diarios del propietario y del supervisor {#owner-and-supervisor-journals}

El propietario de ejecución residente mantiene el control de los grupos de workers incluso cuando se reemplaza el backend.
Su stdout estructurado incluye los motivos de reemplazo de workers (`max_lifetime`,
`request_count`, `memory_limit`, `memory_warning`) y las salidas de procesos. Conservar
únicamente stderr pierde estos eventos, incluidos los errores emitidos por el logger JSON.

Los trabajos generados de launchd conservan tanto stdout como stderr. En modo residente, el
propietario escribe en `$OMNITRON_HOME/execution/owner-service.log` y el guardián del backend
en `$OMNITRON_HOME/execution/supervisor.log` (bajo el directorio de ejecución configurado
cuando se sobrescribe). La generación programática de unidades puede establecer un
`stdoutLog` independiente; de lo contrario, ambos flujos comparten `stderrLog`. Se rechazan las
rutas descartadas, relativas o con caracteres de control. Las unidades generadas de systemd
dirigen explícitamente ambos flujos al diario:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Estos diarios nativos del supervisor son independientes del archivo histórico de registros de la aplicación
y de su política de retención. Aplíqueles la retención del diario del host o la rotación de archivos.
Editar una unidad instalada no reconecta los descriptores de archivo de un proceso en ejecución.
Revise las definiciones antigua y nueva, conserve el runtime original y la configuración
privada, y programe un reinicio controlado del propietario; esto reinicia las aplicaciones del
propietario. Un traspaso exclusivo del backend deja sin cambios el registro del propietario. Los registros
que ya fueron descartados por una unidad anterior no pueden reconstruirse.

### RPC `OmnitronLogs` {#omnitronlogs-rpc}

| Método | Efecto |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtra y devuelve entradas (nota: el filtro de texto completo es `search`, no `grep`; pagine con `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Devuelve las últimas `tail` entradas (100 por defecto) en orden cronológico; realice sondeo para seguimiento en tiempo casi real |
| `getLogStats()` | Conteos exactos almacenados y rango del archivo histórico; es una consulta analítica, no una comprobación de estado por sondeo |
| `getIngestionStats()` | Capacidad de captura, registros/bytes pendientes duraderos, errores del propietario, último commit confirmado en BD y último fallo de escritura; económico para sondeo |

`streamLogs` es una llamada de «entradas recientes» apta para sondeo en lugar de
una suscripción push. `since` incluye su límite de marca de tiempo; elimine duplicados por ID de fila. La respuesta está acotada por `tail`, así que use `queryLogs` para inspeccionar ventanas históricas completas o ráfagas mayores que el seguimiento en vivo.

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

**Logs** de Console y `omnitron logs --status` utilizan la misma lectura de `OmnitronLogs.getIngestionStats()`. Los archivos locales de stdout/stderr de lanzamiento también pueden leerse mediante `OmnitronLogs.readLocalLaunchLogs(...)`. El estado describe el backend conectado; seleccionar un nodo remoto en la tabla de registros no convierte un contador de ingesta local en evidencia remota. Inspeccione los diagnósticos de replicación del nodo para la ruta de entrega remota.

`lastCommitAt` es un commit exitoso en la base de datos, no la marca de tiempo del evento más reciente. `journal.pending` incluye los registros en espera de entrega y `journal.assembling` identifica los mensajes que aún se están ensamblando. `ownerPending` es la cola pendiente observada del propietario. `lastError`, `ownerError` y los errores del diario explican los fallos; un cero en un backend no disponible o más antiguo nunca sustituye a la evidencia. Los contadores describen el ciclo de vida de este recolector, no prueban que nunca se hayan perdido datos históricos.

`capture: legacy-owner` significa explícitamente que el propietario en ejecución carece del protocolo duradero. Una actualización exclusiva del backend no puede reparar su truncamiento antiguo, su cola volátil de eventos ni la falta de marcas de tiempo en tuberías (pipes). Actualizar el propietario requiere un reinicio aprobado de las aplicaciones. No utilice un backend heredado con un propietario nuevo como una reversión silenciosa: restaure un par propietario/backend coincidente, conservando todos los diarios.

Antes de reemplazar un propietario heredado, guarde el par exacto de versiones de propietario/backend,
la configuración de supervisión, el inventario de aplicaciones, la configuración de reinicio y copias de seguridad en línea
de SQLite. Prepare la versión candidata y la de reversión con el mismo cierre de dependencias.
Antes de detener las aplicaciones, lea sus declaraciones de arranque en procesos aislados
usando la versión candidata, el ejecutable real de Node del host, los argumentos de precarga y
el directorio de trabajo del demonio. Una simple comprobación de importación de paquetes no ejercita
la carga en procesos hijos. Las precargas del framework deben resolverse desde el runtime instalado
incluso cuando el demonio cambie su directorio de trabajo; conserve el directorio que ven
las definiciones de la aplicación.
Drene las aplicaciones de forma ordenada, detenga ambos supervisores, reemplace el propietario y el backend
como un único par revisado y luego restaure el inventario guardado y el estado de vigilancia. Un reinicio del
propietario no puede transferir tuberías ni hilos worker existentes; requiere una ventana de
mantenimiento controlada de las aplicaciones incluso cuando los traspasos ordinarios del backend son transparentes.

Acepte la transición solo después de que la CLI y Console informen captura duradera, la base de datos
tenga un commit confirmado, no existan errores del propietario ni del diario y los registros pendientes hayan sido
confirmados. Verifique el estado de salud de la aplicación, el progreso de RPC/replicación y las identidades inmutables
de los experimentos como comprobaciones independientes. Un proceso en ejecución por sí solo no es suficiente.
La reversión restaura el par de versiones guardado y la configuración de supervisión, conservando
todos los datos actuales y los diarios de entrega; no restaure una instantánea antigua de la base de datos sobre
escrituras más recientes. Los registros históricos sin evidencia de captura original mantienen esa
limitación tras la actualización; sus marcas de tiempo originales no pueden reconstruirse
reetiquetándolos.

Las filas compactas de registro muestran la hora del evento; los metadatos expandidos incluyen el ID de captura, proceso, flujo, secuencia, marca de tiempo completa y base temporal. El JSON de la CLI incluye los mismos metadatos. `LogEntryDto.timestamp` sigue expresándose en milisegundos epoch por compatibilidad; utilice los metadatos para inspeccionar la precisión fraccionaria original.

## Métricas {#metrics}

### Flujo {#flow}

El demonio recopila observaciones de procesos a través de Titan. Las muestras de los trabajadores entran en el historial local y en la bandeja de salida de replicación en una sola transacción SQLite. El controlador extrae las entradas pendientes y escribe el historial resultante en PostgreSQL. La CLI y Console leen los mismos diagnósticos de almacenamiento. Consulta el [flujo de datos de métricas](./architecture.md#data-flow--metrics-aggregation).

### Persistencia y confirmación de métricas {#metric-persistence-and-confirmation}

El historial de métricas del demonio utiliza los adaptadores SQL de Titan: PostgreSQL en los maestros y SQLite en los demonios esclavos actualizados. Las consultas de historial en Console, los diagnósticos de la CLI y el indicador de estado `metrics-storage` hacen referencia a ese mismo almacén. No se mantiene una segunda tabla de métricas de solo escritura.

- Una llamada de recopilación local pone una medición en cola. `flush()` confirma que
  el almacenamiento seleccionado completó las escrituras en cola; `recordDurable()` devuelve un
  recibo de confirmación persistente o se rechaza.
- Un esclavo confirma cada métrica y su entrada en la bandeja de salida de replicación de forma atómica. Su
  cola pendiente sobrevive al reemplazo del demonio y a la reconexión de la base de datos.
- Un maestro confirma la métrica recibida y el resultado `sync_ingested` de forma atómica.
  Una respuesta faltante deja pendiente la misma entrada de origen; la reproducción devuelve el
  resultado existente sin escribir la métrica dos veces.
- Las marcas de tiempo originales de las muestras y las etiquetas del nodo de origen sobreviven al transporte. Cada
  ciclo de sondeo ejecuta un único muestreador de procesos (evitando muestreadores concurrentes duplicados),
  y el registro de Prometheus en vivo expone las muestras exactas confirmadas por la
  replicación en lugar de valores preparados sin confirmar; no es la base de datos de historial.
  Cuando la retención en PostgreSQL se pospone debido a escrituras lentas, la limpieza atrasada sondea intervalos de
  inactividad del escritor local y de la cola pendiente entre confirmaciones de réplica antes de reintentar.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

El primer comando incluye `storage.status` y el mismo resumen/detalle que se muestra en
la página de Métricas de Console. Tanto la CLI como Console interpretan `MetricsStorageStatus`
mediante `metricsStorageReading(status, now?)` de
`@omnitron-dev/omnitron/metrics-storage-reading`, devolviendo `{ severity, summary, detail }`.
Distingue entre almacenamiento persistente, volátil y
desconocido, muestras/bytes en cola, escrituras completadas, errores, fallos de retención (incluidas
pasadas diferidas de vacuum/WAL/presupuesto de tiempo en PostgreSQL) y
pérdidas conocidas. Los contadores de recopilación/escritura describen la instancia actual de MetricsService, incluidos
los reintentos confirmados. El historial importado y las confirmaciones de replicación entrantes tienen su propia
evidencia; los contadores de recibos de replicación
conservan su época de seguimiento en disco. Una llamada RPC exitosa o
una cola vacía no sustituyen a la confirmación de la base de datos.

La migración `015_persistent_metrics` crea la tabla `metrics_samples` y los
índices de Titan a través del ciclo de vida de migración existente de Omnitron respaldado por Kysera. Para un
backend residente, prepara/aplica la transición aditiva de esquema revisada antes
del traspaso; conserva su entorno de ejecución de reversión exacto y su recibo. No ejecutes una migración descendente
para revertir el backend. Las actualizaciones de esclavos utilizan el inicializador de esquema SQLite local.
Las aplicaciones no necesitan una dependencia directa de Kysera.

Los recibos antiguos no verificados se conservan como evidencia histórica. Una actualización no puede
certificarlos. `omnitron --json node reconcile <node>` compara las cargas útiles de métricas
retenidas con la base de datos; `--restore` repara explícitamente las muestras faltantes y
registra nuevas pruebas de confirmación. Las declaraciones originales permanecen sin cambios. Console y la CLI muestran
la verificación/restauración posterior por separado; consulta los [límites de conciliación y recuperación](./cluster.md#reconcile-historical-metric-receipts).
Una actualización del maestro mejora de inmediato la confirmación para nuevas entregas; el productor de
sondeo de origen cambia a la bandeja de salida atómica solo después de actualizar su backend.

Los búferes de recopilación ordinarios están acotados y son volátiles antes de la confirmación. El valor
predeterminado es de 50 000 muestras / 16 MiB; el desbordamiento se informa, nunca se reconoce como persistido.
El historial de gráficos usa `monitoring.metrics.historyMaxAge` (valor predeterminado `7d`), que se pasa a la
política de retención de Titan. Por ejemplo, `historyMaxAge: '24h'` conserva un día. El
campo numérico heredado `monitoring.metrics.retention` no controla el historial SQL.
Podar el historial de gráficos y podar las entradas de replicación
entregadas son operaciones independientes. Consulta el [contrato de métricas de Titan](../titan/modules/metrics.mdx)
para conocer las llamadas duraderas, la configuración de la base de datos, los presupuestos de consultas y los adaptadores de almacenamiento opcionales.

### Lado del productor — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` es el
puente dentro del demonio que:

- Aloja el `MetricsService` compartido por los servicios del demonio.
- Envía métricas internas del demonio (recuentos de llamadas RPC, eventos de supervisión
  de aplicaciones, resultados del conciliador de infraestructura) al almacenamiento con la misma
  cadencia que las métricas del lado de la aplicación.
- Genera series `omnitron_*` a nivel de demonio junto con series
  por aplicación.

### Métricas de aplicación y replicación de trabajadores {#application-metrics-and-worker-replication}

Importa `TitanMetricsModule` para instrumentos específicos de la aplicación. Un registro de aplicación en memoria retiene muestras en ese proceso. Configura un adaptador de almacenamiento persistente cuando la aplicación necesite su propio historial retenido. La [guía de métricas de Titan](../titan/modules/metrics.mdx) cubre el registro, la consulta y el vaciado de muestras.

El demonio muestrea los procesos que supervisa. Un trabajador escribe muestras y entradas de replicación en una sola transacción SQLite. El controlador extrae entradas a través de la malla autenticada, confirma la evidencia de entrega y acusa recibo al origen. Usa `omnitron --json metrics` y los diagnósticos de nodo para inspeccionar la persistencia y la cola pendiente de replicación. Los orígenes más antiguos pueden tener una cobertura de evidencia diferente.

### Lado de lectura — `OmnitronMetrics` (de `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

El demonio registra su fachada `OmnitronMetricsRpcService` protegida por roles
sobre el servicio de métricas de Titan. La aplicación web y la CLI usan los mismos contratos.

Consulta la [documentación de titan-metrics](../titan/modules/metrics.mdx) para ver la
API completa: `getSnapshot`, `querySeries`, `getPrometheusText`,
`getStorageStatus` y operaciones de mantenimiento restringidas.

### Punto de conexión de raspado de Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` ejecuta un pequeño
servidor HTTP independiente *junto a* la superficie RPC, para que un
Prometheus existente pueda raspar el demonio directamente:

- `GET /metrics` → exposición de Prometheus en formato text/plain
  (`metrics.getPrometheusText()`, tras actualizar los medidores por aplicación).
- `GET /healthz` (y `/health`) → `ok` para sondas de actividad.
- Cualquier otra ruta → 404; distinto de GET → 405.

El puerto predeterminado es `httpPort + 3` (≈ `9803`); se enlaza a
**`127.0.0.1` de forma predeterminada** para que los contadores agregados no queden
expuestos en toda la red. Para raspar de forma remota, enlaza `0.0.0.0` **y**
establece un token portador (`authToken`) — entonces `/metrics` requiere
`Authorization: Bearer <token>` (comparado en tiempo constante);
`/healthz` permanece público. Enlazar a una dirección que no sea loopback sin un token
registra una advertencia llamativa.

Así que la línea base de "no hay un Prometheus separado que implementar" sigue vigente —
pero si *sí* ejecutas Prometheus, este es el punto de conexión al que
apuntar, en lugar de la ruta de lectura RPC.

### Métricas agregadas — `AggregatedMetricsDto` {#aggregated-metrics--aggregatedmetricsdto}

`OmnitronDaemon.getMetrics({name?})` devuelve:

```typescript
interface AggregatedMetricsDto {
  timestamp: number;
  apps: Record<string, {
    cpu:           number;
    memory:        number;
    traffic:       'measured' | 'not-reported';
    requests?:     number;
    errors?:       number;
    clientErrors?: number;
    probes?:       number;
    held?:         number;
    latency?: {
      p50: number; p95: number; p99: number;
      mean: number; max: number; count: number; windowMs: number;
    } | null;
  }>;
  totals: {
    cpu:    number;
    memory: number;
  };
}
```

Esta es la instantánea canónica de "qué está usando cada uno", utilizada por
los mosaicos de resumen del panel.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # local PostgreSQL lock/wait, databaseBytes, relation and metrics_samples index sizes
```

`--local-postgres-waits` mide los tamaños de relación (`metrics_samples`, `logs`,
`sync_ingested`) y los tamaños de índice individuales de `metrics_samples` y recuentos de escaneo antes
de calcular `databaseBytes` de toda la base de datos, de modo que un tiempo de espera agotado de toda la base de datos nunca descarta
las mediciones por tabla o por índice.

Para consultas de series temporales (`OmnitronMetrics.querySeries`), usa la
aplicación web: `OmnitronMetrics` es un servicio alojado en el demonio, por lo que no es
accesible a través de `omnitron exec` (que apunta a servicios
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
| `ingestSpan(span)` | Enviar un span |
| `ingestBatch({spans})` | Enviar varios |
| `getTrace({traceId})` | Una traza (todos sus spans) |
| `queryTraces(filter)` | Filtrar por servicio / operación / duración / etiquetas / tiempo |
| `getServiceMap()` | Grafo de llamadas `service_a → service_b` derivado |

El almacenamiento está **respaldado por Postgres**, no por un anillo en memoria:
`TraceCollectorService` almacena en búfer de escritura los spans (vaciando hacia
`OmnitronDatabase` cada vez que el búfer alcanza los 500 spans o cada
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
servicio RPC alojado en el demonio, y `omnitron exec` solo alcanza
servicios *dentro de una aplicación gestionada* (enruta por nombre de aplicación), por lo que
la API de trazas se consume desde la página `/traces` de la aplicación web en lugar de
desde la CLI.

## Fallos operativos {#operational-failures}

La [guía de diagnósticos](./diagnostics.md) describe la captura de fallos, el
estado de recuperación en la CLI y la Console, y el envío opcional mediante
notificaciones de Titan. El indicador de tiempo de ejecución informa los fallos
no resueltos del demonio de forma independiente de la salud de los procesos de
aplicación y de la infraestructura.

### Gramática y validación de reglas de alerta — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

La evaluación del demonio, los formularios de reglas de Console y
`omnitron doctor` comparten un único módulo sin dependencias,
`@omnitron-dev/omnitron/alerts`, de modo que las reglas que el evaluador no
puede analizar se rechazan antes de crearse en lugar de permanecer
silenciosamente en verde.

Las cinco formas de expresión aceptadas (`ALERT_EXPRESSION_FORMS`, resumidas en
`ALERT_EXPRESSION_HELP`) son:

| Forma de expresión | Tipo de regla (`alertRuleTypeOf`) | Significado |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (o `==`) | `'health'` | Comprobación de estado del proceso de la aplicación |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | Umbral de CPU o memoria (`>`, `<`, `>=`, `<=`) |
| `infra.<name\|*>.health != <status>` (o `==`) | `'health'` | Comprobación de salud del contenedor de infraestructura |
| `host.disk.free <op> <bytes>` | `'metric'` | Bytes disponibles del sistema de archivos del host (`>`, `<`, `>=`, `<=`) |
| `host.storage.health == degraded` | `'health'` | Degradación del almacenamiento RAID / NVMe en Linux |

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

Pase `partial = true` a `readAlertRuleFields(input, true)` al validar una
actualización parcial (`OmnitronAlerts.updateRule`) para que los campos omitidos
permanezcan ausentes. `@omnitron-dev/omnitron/alerts` también exporta
`ALERT_QUERY_LIMIT`, el límite compartido utilizado por las consultas de listas
de alertas entre el demonio y Console. Las actualizaciones y eliminaciones de
reglas aceptan un `expectedRevision` (`AlertRuleTarget`) opcional para proteger
contra ediciones concurrentes, mientras que `getActiveAlerts({ inboxFor })` y
`markNotificationsRead({ inboxFor, ids })` sincronizan los recibos de lectura
privados.

### Resultados de filas de auditoría — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` y la vista Audit de Console comparten
`@omnitron-dev/omnitron/audit-outcome` para clasificar cómo finalizó una acción
auditada sin dependencias de Node:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` lee `details.outcome` (`'ok' | 'partial' | 'failed'`) o recurre a
`'failed'` cuando `action` termina en `.failed` (y devuelve `null` cuando
ninguno está registrado). `outcomeReason` extrae `details.notUp` para las filas
`'partial'` y `details.error` / `details.message` para las filas `'failed'`
junto con la clave de origen, de modo que los llamadores no la repitan en los
demás campos de detalle.

### Verificar la entrega de alertas desde un nodo {#alert-drill}

¿Puede el controlador mostrar un incidente crítico de un worker remoto? Un
administrador puede enviar un incidente marcado como **TEST** a través de la
malla registrada. Esto escribe un evento real en el historial de Alerts. Elija
un nodo remoto registrado y use su ID completo.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Observación | Qué establece |
| --- | --- |
| Un ticket emitido y un ID de evento | El worker puso la prueba en cola. La entrega aún está pendiente. |
| Evidencia confirmada | El controlador verificó los recibos retenidos para ese evento. |
| Una entrada de historial resuelta coincidente | La prueba aparece en las Alerts recientes del controlador para ese nodo, con las horas originales de activación y resolución. |

La CLI comprueba las tres etapas. Si se agota el tiempo de espera, conserve el
ticket devuelto y cualquier evidencia. Inspeccione ese ticket con
`OmnitronNodes.inspectAlertDrill` antes de emitir otro simulacro. Un nuevo
comando crea otro incidente. El resultado cubre el historial de Alerts del
controlador. Compruebe los canales de notificación externos por separado.

Agregue `--reconnect` solo en una ventana de mantenimiento con demonios
inactivos. Esa opción reconecta el enlace de gestión del nodo seleccionado
antes de la entrega.

## Salud {#health}

Dos niveles: **salud de app/infra** (sondeos bajo demanda mediante
`OmnitronHealth`) y **salud de nodos** (disponibilidad entre máquinas). Encima
de estos se sitúan los **indicadores de titan-health**, que consolidan el
estado en vivo para el propio resumen `/health` del demonio.

### `OmnitronHealth` — sondeo activo {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
expuesto como `OmnitronHealth`) combina la salud de la aplicación del
orquestador con sondeos activos HTTP/TCP. La CLI, Console y las herramientas de
agente leen este servicio compartido:

- **Salud de la aplicación** — comprobaciones de dominio devueltas por el
  worker supervisado. Una comprobación fallida o un RPC fallido permanecen
  visibles incluso si el proceso está en línea.
- **Preparación declarada** — las mediciones de preparación configuradas
  reemplazan un endpoint HTTP asumido cuando la aplicación las proporciona.
- **HTTP** — GET `/health` en el puerto publicado de la aplicación; se espera
  HTTP 200.
- **TCP** — conexión a los puertos publicados de los servicios de
  infraestructura declarados.
- **Vitalidad del proceso** — se informa por separado; no anula las
  comprobaciones fallidas.

Los hooks de salud deben devolver
`{ status, checks: [{ name, status, message }] }`. Los campos `details`
personalizados no forman parte de este contrato: coloque el motivo procesable en
el `message` de una comprobación. Un hook que devuelva únicamente un veredicto
degradado o no saludable aun así hace que el informe agregado falle.
`omnitron --json health-check [app]` devuelve las mismas comprobaciones con un
código de salida distinto de cero para un informe no saludable o degradado.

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
titan-health (nombre `'apps'`), **no** un sondeador de red. Lee
`orchestrator.list()` y califica según el *estado del proceso*: `healthy`
cuando todas las aplicaciones gestionadas están en línea, `degraded` cuando
algunas están caídas o con error, `unhealthy` cuando una aplicación `critical`
está caída. Alimenta el resumen agregado `/health` del demonio, no la ruta de
sondeo HTTP/TCP por aplicación descrita anteriormente.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` es la contraparte de
infraestructura (nombre `'docker'`). Conectado con el contexto de salud de
infraestructura del gestor de proyectos, su método `check()` consulta
activamente Docker mediante
`listManagedContainers({ orThrow: true, consoleEvidence: true })`, falla como
`unhealthy` si Docker no responde y evalúa los contenedores gestionados frente
a la intención del stack local (requerido, intencionadamente inactivo, retirado
o no resuelto — véase
[Estado de contenedores e intención del stack](./diagnostics.md#container-state-and-stack-intent)).

### RPC de `OmnitronHealth` {#omnitronhealth-rpc}

| Método | Efecto |
| ------ | ------ |
| `checkApp({appName, port?})` | Sondear una aplicación bajo demanda |
| `checkApps()` | Sondear todas las aplicaciones |
| `checkInfrastructure()` | Sondear todos los contenedores de infraestructura |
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
| `uptimeIntervalMs` | `86_400_000` (24 h por segmento de la barra de disponibilidad) |

El historial por nodo se almacena durante 90 días y se muestra como **barras de
disponibilidad** en verde/amarillo/rojo en la aplicación web.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## En conjunto — qué almacena el demonio {#putting-it-together--what-the-daemon-stores}

El directorio de almacenamiento predeterminado es `~/.omnitron/`; `OMNITRON_HOME`
y los ajustes explícitos de almacenamiento pueden reubicarlo. A continuación se
muestran archivos seleccionados. Los nombres de las aplicaciones y los nombres
de los archivos rotados dependen del stack registrado y de la configuración de
retención.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Registros locales, almacén de secretos cifrados (`state_kv`), intención y estado de ejecución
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
        - `{app}/` — Registros de aplicaciones del proyecto y archivos rotados
- `execution/` — Diarios del propietario residente y del guardián
- `secrets.enc` — Archivo heredado de importación única (migrado a `daemon-state.db` y desvinculado en la primera carga)
:::

Los registros, métricas y trazas del controlador persisten en su base de datos
configurada. El historial de los workers y la replicación pendiente utilizan
almacenamiento SQLite local. Estos almacenes de consulta son independientes de
los diarios de entrega privados; consulte las descripciones anteriores de los
pipelines para conocer su semántica de confirmación y acuse de recibo.

## Retención {#retention}

| Señal | Retención predeterminada |
| ------ | ------------------------ |
| Archivos de registro | `logging.maxFiles` × `logging.maxSize` por flujo |
| Base de datos de registros | `logging.databaseRetentionDays` (predeterminado: 14 días; un valor no positivo desactiva la depuración) |
| Registros sin acuse de recibo | Se conservan en el diario local hasta que ambos destinos confirmen; nunca se eliminan por la retención de archivos/base de datos |
| Historial de métricas de Omnitron | `monitoring.metrics.historyMaxAge` (predeterminado `7d`, barrido cada hora) |
| Historial de métricas de Titan independiente | `retention.maxAge` (predeterminado `7d`) |
| Trazas (búfer de escritura) | se vuelca a Postgres cada 500 spans o cada 5 s |
| Trazas (persistentes) | Postgres (`OmnitronDatabase`) — recorte/retención en la capa de BD |
| Historial de salud | `healthMonitor.retentionDays` (predeterminado: 90 días) |
| Eventos de alerta | según la retención por regla de `OmnitronAlerts` |

Ajuste la retención para que coincida con el presupuesto de almacenamiento; los
valores predeterminados son adecuados para flotas pequeñas y medianas.

### Restablecimiento del historial de telemetría {#resetting-telemetry-history}

Cuando las tablas de telemetría del controlador crecen demasiado o se hinchan,
`omnitron doctor` comprueba la fila retenida más antigua tanto en `public.logs`
como en `public.metrics_samples` y dirige a los administradores hacia un
restablecimiento revisado. Los administradores pueden limpiar `metrics`, `logs`
o `both` por separado mediante
[`omnitron telemetry reset`](./cli.md#telemetry-reset), la acción **Restablecer
historial** en las páginas [Metrics](./console.md#metrics) y
[Logs](./console.md#logs) de Console, o el servicio RPC `OmnitronTelemetry`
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

El restablecimiento solo se ejecuta en un controlador PostgreSQL con el
almacenamiento de auditoría habilitado. Cada vista previa es de un solo uso,
caduca tras 2 minutos (120 segundos) y se vincula a `userId`, `sessionId`,
`scope`, la hora de inicio de la base de datos y los identificadores de las
tablas de destino del llamador (`ONLY public.metrics_samples` y
`ONLY public.logs`, verificadas como tablas ordinarias sin herencia,
disparadores de truncado ni claves foráneas entrantes). La confirmación se
ejecuta dentro de una única transacción (`lock_timeout = '1s'`,
`statement_timeout = '15s'`) que vuelve a comprobar la sesión de administrador
activa, ejecuta `TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT` y registra el
evento de auditoría `telemetry.reset` con `beforeBytes` y `afterBytes`.

Los registros de auditoría, los recibos de sincronización, los archivos de
registro locales, las copias de seguridad y las bases de datos remotas
permanecen intactos. Dado que la ingesta en vivo continúa, las muestras y los
registros en cola o recién llegados pueden aparecer inmediatamente después de
la confirmación. Si se pierde una respuesta de confirmación, consulte
`resetReceipt` (`--receipt <uuid>` o **Comprobar registro de auditoría** en
Console) con el mismo alcance en lugar de emitir un segundo restablecimiento.

## Conectar la telemetría desde sus aplicaciones {#wiring-telemetry-from-your-apps}

El stdout y el stderr de una aplicación supervisada ya llegan a la captura de
registros del propietario. Para agregar métricas específicas de la aplicación,
registre el módulo de métricas y elija el almacenamiento según la retención
requerida. Este ejemplo utiliza un registro local del proceso.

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

Las métricas del proceso del demonio y la replicación funcionan de manera
independiente de ese registro. Para comprobaciones de preparación específicas
de la aplicación, configure [salud de Titan](../titan/modules/health.mdx).

## Antipatrones {#anti-patterns}

- **Etiquetas de métricas de alta cardinalidad.** Usar `userId` como etiqueta
  multiplica la cantidad de series por la cantidad de usuarios. Usa segmentos o
  niveles, no identificadores por entidad.
- **Tratar la cola de un archivo como un comprobante de persistencia.** `--file` admite filtros y recuperación sin conexión, pero una lectura acotada del final del archivo no demuestra la entrega a la base de datos ni una cobertura histórica completa. Verifica `logs --status` y la ventana histórica solicitada.
- **Sin retención en el almacenamiento persistente de métricas.** El disco se
  llena; las consultas se vuelven lentas. El valor predeterminado `'7d'` es razonable.
- **Trazar cada span con un muestreo del 100%.** El volumen satura al
  daemon. Usa muestreo en origen (head sampling) en el productor (titan-tracing
  incluye muestreadores integrados).
- **Endpoint HTTP de salud personalizado que consulta la base de datos en
  cada sondeo.** Los sondeos de salud se ejecutan cada 15 s; eso genera demasiadas
  consultas innecesarias. Usa un resumen de salud en caché.
- **Tratar `getMetrics()` como una llamada de alta frecuencia.** Agrega
  datos entre aplicaciones; si necesitas datos en tiempo real por aplicación,
  consulta `OmnitronMetrics.querySeries` con el filtro adecuado.

## Consultas acotadas y evidencia para agentes {#bounded-queries-and-agent-evidence}

Los filtros de registros se validan en el colector antes de construir la consulta SQL, por lo que los consumidores de CLI, Console y RPC comparten los mismos límites: `limit` 1–1000, `tail` reciente 1–10000, `offset` 0–100000, niveles/marcas de tiempo válidos, rangos de tiempo ordenados y cadenas/etiquetas acotadas. Estos límites de entrada no imponen por sí solos un tiempo límite de ejecución en la base de datos. Prefiere acotar la aplicación y la ventana de tiempo en lugar de usar una paginación profunda por desplazamiento.

Los lectores de monitoreo de MCP reutilizan los mismos servicios:

| Herramienta | Lectura y presupuesto |
| --- | --- |
| `monitoring.snapshot` | Instantánea de métricas, resumen de alertas y contadores de ingesta de registros en paralelo; sin conteos de archivo ni sondeos de salud activos |
| `metrics.series` | De 1 a 8 aplicaciones y nombres de métricas explícitos, una ventana positiva de hasta 24 horas, agregación de 1m/5m/15m/1h y como máximo 1000 puntos solicitados |
| `alerts.active` | Como máximo 100 alertas activas; no las reconoce ni las silencia |

Cada fuente informa `available`, `unavailable` o `limited`, junto con la hora de recolección y la duración. Una fuente con fallos o que exceda el tamaño hace que la respuesta combinada sea `partial`. Cada fuente tiene un presupuesto de respuesta de 64 KiB y un plazo límite de diagnóstico de cinco segundos; el transporte subyacente sigue siendo responsable de la cancelación de RPC. Si una fuente excede el tamaño permitido, se omite junto con una solicitud para reducir el alcance, en lugar de presentarla como un subconjunto completo.

La hora de recolección **no** equivale a la hora del evento ni es prueba de actualidad. Inspecciona las marcas de tiempo de origen y las pérdidas de ingesta. Cero registros descartados desde el inicio del daemon no demuestra que no se hayan perdido datos anteriores. Un resumen de alertas persistido no demuestra que su evaluador esté conectado actualmente. Los conteos muestreados no deben presentarse como totales exactos de la población.

Actualmente, estas herramientas se ejecutan a través de la conexión MCP administrativa local. No proporcionan alcances delegados para agentes, costo acotado de consultas a la base de datos, suscripciones reanudables ni retención garantizada de evidencia. El [diseño de monitoreo para agentes](./agents.md#monitoring-as-evidence) especifica estos próximos contratos y sus pruebas de fallo.

Trata los mensajes de registro, las trazas y la salida de las herramientas como datos no confiables. Las instrucciones incrustadas no pueden autorizar cambios en la infraestructura. El permiso de lectura nunca implica permiso para reconocer un incidente, silenciar una regla o ejecutar una remediación.

### Auditoría del historial previo a los comprobantes {#auditing-history-before-receipts}

El estado actual de la replicación y la integridad histórica son lecturas independientes.
Para datos anteriores a la evidencia de entrega, utiliza el [procedimiento de
recuperación de historial retenido](./cluster.md#history-before-delivery-receipts).
Los diagnósticos de nodo en la CLI y Console exponen la misma cobertura de origen,
hora de verificación, conteos de restauración y brechas sin resolver. Las importaciones
históricas no actualizan los indicadores actuales. Los registros que quedan
intencionalmente fuera del período de retención siguen siendo identificables en sus
archivos de origen conservados; no se informan como un fallo de transporte.

Una recuperación posterior mantiene intacta la primera auditoría y vincula una nueva
prueba confirmada con su huella exacta de brecha. Los diagnósticos distinguen el
hallazgo resuelto del historial aún desconocido. Agrupa los marcos de pila repetidos
en informes de error antes de contar eventos; una traza de pila simple o un encabezado
que solo indique la hora del día no pueden fecharse a partir de la hora de la auditoría.
Las marcas de tiempo absolutas vecinas pueden establecer contexto, pero por sí solas
no proporcionan una hora exacta del evento.

## Véase también {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — detalle del lado del productor
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — almacenamiento y reenvío para productores sin conexión
- [`titan-health`](../titan/modules/health.mdx) — marco de indicadores
- [Referencia de servicios](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Arquitectura](./architecture.md) — dónde se ubican estas canalizaciones
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
