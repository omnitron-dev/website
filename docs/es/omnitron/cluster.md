---
sidebar_position: 9
id: "es/omnitron/cluster"
slug: "/es/docs/omnitron/cluster"
title: "Clúster + Flota"
description: "Omnitron multinodo — elección de líder, replicación de estado y operaciones de flota."
locale: "es"
canonicalId: "omnitron/cluster"
canonicalSha256: "0362ccdfa3733a05"
---

# Clúster + flota {#cluster-fleet}

Cuando ejecutas Omnitron en más de un nodo, dos subsistemas los coordinan: **clúster** (elección de líder, consistencia del plano de control) y **flota** (inventario de nodos, consultas entre nodos).

Esta página cubre ambos. Los operadores de un solo nodo pueden omitirla: nada de esto se ejecuta sin `cluster.enabled: true` o nodos de flota registrados.

Verificado respecto a `apps/omnitron/src/cluster/` y
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Para una introducción visual al propietario (owner), el guardián (guardian), la topología de nodos y la terminología de Console, comienza con [la guía de arquitectura](./architecture.md).

## Dos roles, dos capas {#two-roles-two-layers}

| Capa | Concepto | ID del servicio |
| ---- | -------- | --------------- |
| Clúster | Líder / seguidor entre un conjunto pequeño de demonios | `OmnitronCluster` |
| Flota | Inventario de nodos, operaciones de flota entre nodos | `OmnitronFleet`, `OmnitronNodes` |
| Sincronización de estado | Replicación por lotes de demonio a demonio | `OmnitronSync` |

Un demonio en `role: master` es el plano de control. Un demonio en
`role: slave` se ejecuta de forma autónoma y se sincroniza de vuelta con el maestro mediante
`OmnitronSync`. La coordinación de clúster opcional observa al titular actual del arrendamiento de la base de datos mediante
`OmnitronCluster`; no transfiere automáticamente la propiedad de las aplicaciones.

## Cuándo usar cada uno {#when-to-use-what}

| Configuración | Uso |
| ------------- | --- |
| Una sola máquina, sin necesidad de HA | Ninguno — `role: master` predeterminado, sin clúster |
| Múltiples máquinas, sin concepto de líder (cada demonio independiente) | Flota — registra nodos y realiza consultas entre ellos |
| Múltiples controladores que requieren una observación de autoridad compartida | Coordinación opcional mediante arrendamiento en PostgreSQL; los efectos externos siguen requiriendo cercado (fencing) en el destinatario |
| Multirregión con nodos perimetrales autónomos que se sincronizan con un maestro central | Flota + patrón de roles maestro-esclavo (no se necesita clúster) |

## Coordinación autoritativa mediante PostgreSQL {#postgresql-authoritative-coordination}

`LeaderElection` ahora utiliza el proveedor opcional
`@omnitron-dev/titan-database/coordination`. Una fila en
`titan_database_leases` registra la identidad del controlador, una nueva encarnación para
cada ciclo de vida del proceso, una época decimal duradera y la expiración medida por PostgreSQL.
La migración `016_cluster_lease` crea esta tabla mediante la fachada de migraciones de Omnitron.
El proveedor no crea tablas durante el arranque.

Esto reemplaza la implementación anterior de elección entre pares. `requestVote` y
`leaderHeartbeat` ya no son métodos RPC. Un llamador remoto no puede anunciarse
como líder, cambiar un término ni suprimir elecciones. Todos los métodos RPC de clúster restantes
requieren autoridad autenticada.

La adquisición y la renovación se confirman de forma síncrona. Los contendientes se serializan a través de la
misma fila de la base de datos; liberar un arrendamiento preserva la época en lugar de eliminarla.
Un nuevo propietario recibe una época superior. Una concesión expirada no puede renovarse, y un
propietario anterior no puede liberar el arrendamiento de su sucesor. Las cadenas decimales preservan épocas por encima del
rango entero seguro de JavaScript.

PostgreSQL proporciona [inserción consciente de conflictos](https://www.postgresql.org/docs/current/sql-insert.html),
[bloqueo de filas](https://www.postgresql.org/docs/current/explicit-locking.html) y
[el reloj de la base de datos](https://www.postgresql.org/docs/current/functions-datetime.html).
Todos los contendientes deben usar la misma base de datos grabable. Su política de recuperación/conmutación por error
debe preservar las épocas confirmadas. Esta es una coordinación respaldada por base de datos, no un
quórum Raft independiente ni un registro de comandos replicado de Omnitron.

### Autoridad y cercado de efectos {#authority-and-effect-fencing}

Un trabajador admite la detención de un stack gestionado solo después de verificar la firma Ed25519
del controlador y leer el arrendamiento actual en el nodo primario grabable de PostgreSQL. El
plan firmado vincula el clúster y el nodo inscritos, el proyecto y el stack de origen, la revisión
del propietario, las generaciones de la aplicación, los IDs de contenedor inmutables y la expiración. El trabajador
recuerda la época aceptada más alta en su estado duradero. Vuelve a comprobar la autoridad
entre el apagado de la aplicación, el retiro de la infraestructura y la eliminación del contenedor.
Un arrendamiento perdido puede dejar una detención parcial. Inspecciona el resultado por nodo y obtén un plan
nuevo del líder actual antes de continuar. El trabajo admitido antes de una transferencia puede
finalizar. Un nodo inalcanzable permanece sin confirmar.

Usa `PostgresLeaseStore.withLease` para efectos dentro de la misma transacción de PostgreSQL.
El protocolo del destinatario admite `stack.stop` y `stack.resume-installed`.
La recuperación vincula la última detención del nodo, las generaciones de la aplicación, la versión retenida, la configuración
de lanzamiento y la ubicación a una nueva operación firmada. Cada nodo comprueba el arrendamiento
activo antes de abrir su propietario y antes de despachar cada lanzamiento. Un lanzamiento ya
admitido puede finalizar a través de una transferencia de liderazgo. Los lanzamientos posteriores requieren autoridad
vigente. Un plan de recuperación tiene una ventana de admisión de cinco minutos. Los nuevos despliegues y el aprovisionamiento de infraestructura necesitan adaptadores de destinatario
independientes. Consulta [Reanudar aplicaciones instaladas](./projects.md#resume-installed-applications). La conmutación por error con estado adicionalmente
necesita un cercado aplicado por el servicio de datos. Consulta las [puertas de entrega](./release-readiness.md).

El controlador acota la vigencia local desde **antes** de su solicitud a la base de datos, usando
tiempo monotónico y una guarda de expiración por reloj de pared para la suspensión del host (y comprobando
`NodeLease.authorizeRenewal` antes de extender un arrendamiento). Una respuesta retrasada
no puede iniciar un nuevo periodo de vida completo. Un fallo de la base de datos, una renovación perdida o una confirmación
expirada convierte al controlador en seguidor. Las solicitudes pendientes no pueden revivirlo
después de un apagado ni de una renuncia solicitada por el operador.

### Inscribir un controlador o un trabajador {#enroll-a-controller-or-worker}

Aplica la migración `016_cluster_lease` de Omnitron a la base de datos de autoridad compartida.
Configura el entorno del servicio del demonio con `OMNITRON_CLUSTER_DATABASE_URL`.
Otorga a los controladores `SELECT`, `INSERT` y `UPDATE` sobre `titan_database_leases`.
Los trabajadores solo requieren `SELECT`. Las conexiones remotas requieren `sslmode=verify-full`.
Usa una política de conmutación por error de base de datos que preserve las escrituras de arrendamiento confirmadas.

Establece los siguientes campos en el archivo privado `$OMNITRON_HOME/config.json` de la instancia.
Usa el mismo ID de clúster en todos los participantes y un ID de destinatario único y estable por
instalación. Fija el `nodeId` correspondiente de cada destino en su topología de stack. La dirección de un nodo
puede cambiar independientemente de la identidad que aceptó una asignación.

```json
{
  "cluster": {
    "enabled": true,
    "clusterId": "west",
    "recipientId": "edge-01",
    "discovery": "postgres",
    "leaseTtlMs": 15000,
    "heartbeatInterval": 2000
  }
}
```

Los dos campos de temporización son opcionales. Cada arrendamiento debe cubrir al menos tres intervalos
de latido (heartbeat). Los controladores también necesitan una identidad de flota local para la elección. La inscripción
duradera de un trabajador rechaza una configuración faltante o una identidad diferente al reiniciar.
Las flotas ordinarias de un solo controlador pueden usar el modo deshabilitado predeterminado.

## Servicio RPC `OmnitronCluster` {#omnitroncluster-rpc-service}

| Método | Autenticación | Efecto |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin o servicio del plano de control | Coordinación, motivo de autoridad, época, líder observado y vigencia del arrendamiento |
| `stepDown()` | administrador | Degradarse localmente, liberar esta época y esperar un intervalo de arrendamiento antes de volver a competir |
| `isLeader()` | viewer/operator/admin o servicio del plano de control | Si este controlador tiene actualmente una concesión vigente confirmada |

```bash
omnitron cluster status
omnitron cluster step-down
```

El estado incluye `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` y
las operaciones de destinatario admitidas por este backend en `fencedOperations`.
Usa `omnitron --json cluster status` en automatización. `participant` distingue entre un
controlador, un trabajador inscrito y un demonio independiente. Los trabajadores reportan su identidad
inscrita. Un par heredado sin el servicio de diagnóstico produce una participación desconocida
y un código de salida de CLI distinto de cero. La verificación previa de recuperación comprueba las capacidades
del propietario del proceso y la evidencia retenida por separado.
`term` es una cadena decimal de época, o `null` cuando no se ha observado autoridad.
Una observación expirada no tiene `leaderId`. Se ha eliminado el campo anterior `votedFor`.
La CLI informa la misma autoridad y los mismos motivos que se devuelven al diagnóstico de nodos de Console.

Si no se puede confirmar la liberación de un arrendamiento, la renuncia informa un fallo; el controlador
local permanece degradado y el arrendamiento de la base de datos expira con normalidad. Nunca
afirma que otro controlador ya haya asumido el control. El apagado del proceso también
invalida los resultados pendientes de adquisición o renovación antes de liberar la autoridad.

### Límite de actualización {#upgrade-boundary}

Prepara la expansión aditiva del esquema y conserva un artefacto de reversión (rollback) verificado
antes de reemplazar un backend. Los procesos maestro/esclavo existentes no necesitan tener habilitada la coordinación
de clúster. No mezcles controladores de elección entre pares heredada con controladores de arrendamiento
en un plano de control habilitado: deshabilita la elección heredada en todos sus
participantes antes de admitir el nuevo modo de coordinación. Este cambio por sí solo
no transfiere cargas de trabajo en ejecución ni demuestra que una conmutación por error con estado sea segura.

## Sincronización de configuración — `ConfigSyncService` {#config-sync--configsyncservice}

El demonio crea un rastreador de hashes de configuración cuando el arranque del clúster tiene éxito en un controlador.
El rastreador expone ayudas de comparación y sincronización. La distribución automática
de archivos de ecosistema entre controladores no está conectada en el arranque del demonio. Aprovisiona
las declaraciones revisadas en cada controlador de forma independiente.

## Servicio RPC `OmnitronFleet` — inventario de nodos {#omnitronfleet-rpc-service--node-inventory}

Distinto de los clústeres. Una flota es cualquier conjunto de nodos registrados;
no necesitan elección de líder.

| Método | Autenticación | Efecto |
| ------ | ------------- | ------ |
| `listNodes()` | viewer | Todos los nodos de flota registrados |
| `getNode({nodeId})` | viewer | Un nodo por ID |
| `getSummary()` | viewer | Salud agregada, recuentos |
| `registerNode(registration)` | operator | Añadir un nodo a la flota |
| `removeNode({nodeId})` | operator | Eliminar |
| `setRole({nodeId, role})` | operator | Promover / degradar |
| `drainNode({nodeId})` | operator | Colocar una retención de ubicación de punto final (`{ success, drainRevision }`); los procesos en ejecución permanecen activos |
| `resumeNode({nodeId, drainRevision})` | operator | Limpiar la retención de ubicación cuando el latido del nodo es reciente (`<= 30s`) y `drainRevision` coincide |
| `releaseOfflineNode({nodeId, drainRevision})` | admin | Limpiar la retención de ubicación en un nodo fuera de línea y marcarlo como fuera de línea |

### `FleetNode` {#fleetnode}

```typescript
interface FleetNode {
  id:             string;
  hostname:       string;
  address:        string;
  port:           number;
  role:           'leader' | 'follower' | 'candidate' | 'database' | 'cache' | 'gateway' | 'worker';
  status:         'online' | 'offline' | 'draining' | 'joining';
  lastHeartbeat:  string | null;
  heartbeatFresh: boolean;
  drainRevision:  string | null;
  metadata:       Record<string, unknown> | null;
  apps?:          string[];
  createdAt:      string;
}
```

`FleetSummary` también informa `drainingNodes` junto con los recuentos en línea y fuera de línea. El drenaje coloca una retención de admisión sobre ese punto final exacto (`host` sin distinguir mayúsculas y minúsculas + `port`), de modo que las nuevas ubicaciones lo omiten mientras las cargas de trabajo en ejecución permanecen en línea hasta que se migran o detienen explícitamente.

### Disponibilidad de la flota {#fleet-liveness}

El planificador maestro actualiza su propia fila registrada en el intervalo de comprobación de salud configurado. La salud y la conectividad remotas provienen de comprobaciones contra nodos registrados y observaciones autenticadas de la malla. Un llamador no puede actualizar la disponibilidad de un nodo arbitrario proporcionando su ID.

El umbral de detección de nodos fuera de línea de la flota está controlado por
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`
(`90_000 ms` de forma predeterminada).

## `OmnitronNodes` — gestión extendida de nodos {#omnitronnodes--extended-node-management}

El servicio de flota mantiene el registro activo; `OmnitronNodes` mantiene
el **inventario registrado** (nodos declarados, credenciales SSH,
historial de salud). Se superponen, pero cumplen propósitos diferentes.

Categorías clave de métodos:

- **Inventario**: `listNodes`, `getNode`, `addNode`,
  `updateNode`, `removeNode`.
- **Conectividad**: `checkNodeStatus`, `checkAllNodes`,
  `triggerNodeCheck`.
- **Historial**: `getCheckHistory`, `getUptimeBar`,
  `getNodeHealthSummaries`.
- **SSH**: `listSshKeys`.
- **Configuración de comprobaciones**: `getCheckConfig`, `setCheckConfig`
  (tiempos de espera de ping/SSH/omnitron).
- **Despliegue e inscripción en Linux (admin)**: `inspectUserEnrollment`,
  `completeSystemReceiver`, `sealSystemPreparation` junto con operaciones de entrega,
  vista previa, transición y pares de usuarios (56 métodos públicos en total).

### Barras de tiempo de actividad {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` devuelve
el historial de salud agrupado en segmentos de tiempo. La aplicación web usa
esto para las barras de disponibilidad verde/amarillo/rojo.

| Parámetro | Valor predeterminado (método RPC) |
| --------- | --------------------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 min por segmento) |

Cada segmento informa el tiempo de actividad de ping / omnitron como un
porcentaje de `0.0–1.0`. (El trabajador del monitor de salud del demonio mantiene una
ventana de retención más larga — `retentionDays: 90`, `uptimeIntervalMs:
86_400_000` —, pero esos valores rigen el almacenamiento de comprobaciones y no la
creación de ventanas predeterminada de este método).

## Sincronización de estado — servicio `OmnitronSync` {#state-sync--omnitronsync-service}

El mecanismo de replicación maestro-esclavo. Los esclavos recopilan localmente métricas, registros, trazas y eventos de alerta. El maestro extrae lotes a través de la conexión autenticada de Netron cada 15 segundos, los ingiere y luego confirma los ID aceptados, duplicados o descartados explícitamente. Las entradas fallidas permanecen pendientes.

| Método | Efecto |
| ------ | ------ |
| `drainBuffer({limit?})` | Lado esclavo: extrae los datos pendientes sin esperar a la sincronización periódica |
| `ackDrained({ids, receipt?})` | Libera ID de forma atómica y registra su resultado confirmado, descartado o no verificado |
| `getSyncStatus()` | Bytes/antigüedad medidos de la cola, historial duradero de recibos, progreso contiguo y pérdidas registradas |

Para el historial retenido, utiliza `readUnverifiedMetrics` y `acknowledgeReconciliation` mediante la [reconciliación del controlador](#reconcile-historical-metric-receipts). Los métodos exclusivos de máquina `issueAlertDrill` e `inspectAlertDrill` proporcionan el lado del worker del [simulacro de entrega de alertas](./observability.md#alert-drill).

### Credenciales de conexión {#connection-credentials}

Para los nodos registrados, el controlador siempre abre un túnel SSH de Xec hacia el daemon y presenta su token portador únicamente ante el listener numérico de loopback. Un puerto TCP público accesible por sí solo permite únicamente una sonda de actividad. El marcador de malla integrado emite una credencial `service_role` de cinco minutos para cada nodo. Renueva esa credencial en el mismo par de Netron 30 segundos antes de su expiración, fusionando llamadas concurrentes y lecturas de latido. El túnel SSH y las operaciones en curso permanecen activos. El nodo comprueba de forma independiente la identidad firmada y su expiración en cada invocación.

La renovación de credenciales tiene un plazo límite de diez segundos. Un fallo impide el envío de la operación en espera y vuelve a conectar con una credencial nueva; no vuelve a ejecutar una mutación de aplicación. Una firma rechazada borra el secreto de firma del nodo en caché, mientras que un tiempo de espera agotado en el transporte no da por incorrecto el secreto. El estado de la malla expone `credentialExpiresAt`, `credentialRefreshedAt` y `lastCredentialError`, sin material de credenciales. La CLI y la Console distinguen una identidad expirada de una conexión autenticada en buen estado.

Actualiza el maestro antes que los nodos al introducir la expiración de tokens por llamada: los maestros más antiguos no pueden renovar la identidad de un par admitido. Un marcador personalizado puede proporcionar `refreshCredential` y `expiresAt`; las credenciales no renovables requieren una nueva conexión tras expirar. Una conexión simple sin autenticar puede sondear la actividad, pero no puede replicar.

La autenticación de malla requiere que el daemon remoto confirme un principal `service_role` con una expiración finita. Un ping demuestra accesibilidad. Leer una versión de lanzamiento para admisión, consultar una bandeja de salida y emitir comandos requieren todos el par autenticado. Múltiples ID de nodo registrados que apunten a la misma dirección de daemon dejan esa dirección no disponible para control hasta que el registro sea inequívoco.

Los despliegues de stacks utilizan el mismo host de daemon registrado, puerto e ID de nodo opcional que la malla. Un fallo en el registro o en el almacén de confianza detiene el despliegue antes del envío por SSH.

Para el arranque por SSH, compara la huella digital observada del host con una copia confiable independiente antes de aprobarla. La automatización utiliza el pin registrado para el host, el puerto SSH y el usuario exactos. Sin un pin, Xec requiere una entrada coincidente existente en el archivo `known_hosts` de la cuenta del controlador. Una máquina nueva necesita una decisión de confianza explícita antes de poder recibir credenciales. [Inspeccionar y aprobar una clave de host.](./terminal.md#verify-the-host-before-connecting)

### Configuración de sincronización — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

Diseñado para una replicación **eventualmente consistente**:
- Los esclavos almacenan en búfer las categorías de datos habilitadas en SQLite WAL local con `synchronous=FULL`. El presupuesto de bytes configurado puede desalojar las entradas no entregadas más antiguas; estas pérdidas quedan registradas.
- La extracción del maestro se reanuda tras una reconexión autenticada; las entradas fallidas permanecen en el búfer.
- El reintento de conexión utiliza retroceso exponencial; los procesos de aplicación continúan de forma independiente.
- Lotes idempotentes — seguros para reintentar.
- Resolución de conflictos: la marca de tiempo del maestro prevalece para la configuración; los datos del esclavo son solo de anexión.

### Flujo de sincronización {#sync-flow}

```mermaid
sequenceDiagram
  participant Slave
  participant Buffer as Slave buffer
  participant Master

  loop continuously
    Slave->>Buffer: append metric/log/trace/alert
  end
  loop master heartbeat (15s default)
    Master->>Slave: drainBuffer({limit: 1000})
    Slave->>Buffer: read pending entries
    Slave-->>Master: batch (entries remain pending)
    Master->>Master: ingest with deduplication
    alt confirmed outcome
      Master->>Slave: ackDrained({ids, receipt})
      Slave->>Buffer: acknowledge confirmed IDs
    else failure
      Master->>Master: retain diagnostic cause<br/>retry later
    end
  end
```

Si el maestro está desconectado, las aplicaciones esclavas continúan de forma independiente. La replicación retiene los datos hasta el presupuesto de búfer configurado. Cuando el maestro regresa, los datos pendientes se vacían en los barridos posteriores; el estado también conserva evidencia de cualquier pérdida.

### Lectura separada de conexión, acumulación pendiente y entrega {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` y los detalles del nodo en Console utilizan la misma interpretación a través del punto de entrada compatible con el navegador `@omnitron-dev/omnitron/sync-reading`:

```typescript
import {
  PULL_OVERDUE_MS,
  syncFinding,
  inSync,
  syncSeverity,
  syncWords,
  syncProgressWords,
  historyWords,
  meshReading,
} from '@omnitron-dev/omnitron/sync-reading';
import type { IMeshNodeStatus } from '@omnitron-dev/omnitron/dto/services';

export function summarizeNodeSync(mesh: IMeshNodeStatus) {
  const reading = meshReading(mesh);
  const finding = mesh.syncStatus ? syncFinding(mesh.syncStatus) : null;
  return {
    overdueMs: PULL_OVERDUE_MS, // 60_000 ms (four missed default 15s sweeps)
    connection: reading.connection,
    replication: reading.replication,
    healthy: finding ? inSync(finding) : false,
    severity: finding ? syncSeverity(finding) : 'warning',
    summary: finding ? syncWords(finding) : reading.replication,
    frontier: finding?.evidence ? syncProgressWords(finding.evidence) : null,
    history: finding?.history?.map(historyWords) ?? [],
  };
}
```

Un canal RPC conectado demuestra accesibilidad, no replicación. Se requiere un estado reciente antes de que el maestro informe progreso. Una cola vacía está vaciada; una confirmación reciente con una cola joven se mantiene al día. Los datos pendientes antiguos se están poniendo al día, y una cola sin una confirmación reciente está atrasada. Las duraciones se miden en el nodo de origen para que el desfase de reloj del host no invente latencia.

Los nodos nuevos informan los bytes exactos de carga útil UTF-8. `bufferSize` cubre las cargas útiles pendientes; `retainedBufferSize` también incluye las entradas liberadas en espera de retención. Ninguno de los dos corresponde al tamaño en el sistema de archivos de SQLite, sus índices o WAL. Un singleton mantenido mediante disparadores transaccionales junto con búsquedas indexadas proporciona el estado sin escanear toda la cola en cada consulta. Los esquemas heredados utilizan una alternativa medida.

El objeto opcional `evidence` sobrevive al reemplazo del daemon y a la retención normal:

| Campo | Significado |
| ----- | ----------- |
| `epoch`, `since`, `firstTrackedId` | Alcance del historial registrado; no se infiere ninguna garantía para datos anteriores |
| `producedThrough` | Secuencia local más alta generada en este búfer |
| `releasedThrough` | Secuencia contigua que ya no está pendiente; puede incluir descartes o desalojos |
| `committedThrough` | Recibos duraderos contiguos de carga útil desde `firstTrackedId`; se detiene en una entrada pendiente, no verificada o perdida |
| `committedRows` | Entradas confirmadas por un commit inicial de base de datos o una reconciliación posterior vinculada a la carga útil |
| `discardedRows` | Entradas rechazadas permanentemente liberadas tras registrar el rechazo |
| `unverifiedRows` | Entradas liberadas sin prueba duradera de carga útil |
| `evictedRows` | Entradas no entregadas eliminadas por límites locales del búfer |
| `lastCommittedAt`, `lastLossAt` | Marcas de tiempo persistidas para commits confirmados y pérdidas conocidas |
| `reconciliation` | Valores posteriores `verifiedRows`, `restoredRows`, `lastReconciledAt` y alcance de la prueba (`master` o `source`) |

Un recuento de `unverifiedRows` igual a cero cubre esta época registrada desde `firstTrackedId`. Las filas más antiguas en el búfer pueden tener `syncOutcome = NULL` porque su receptor es anterior a la contabilidad de recibos. Esa ausencia no establece ni persistencia ni pérdida; están fuera de esta frontera de reconciliación y no se certifican silenciosamente.

Estos campos de secuencia son cadenas de texto, preservando la precisión entera. La frontera anterior a la primera entrada rastreada significa que aún no se ha demostrado ningún recibo contiguo. Los contadores se aplican a la época de seguimiento declarada. Las pérdidas permanecen visibles incluso cuando la cola queda vacía; un reinicio o una pasada de retención no debe borrarlas.

El maestro persiste el resultado de cada recibo en la misma transacción que sus datos. Una respuesta perdida y un lote repetido conservan ese resultado: un descarte previo nunca se convierte en un duplicado confirmado. Si el registro de un descarte falla, el origen mantiene esa entrada pendiente. A partir de la migración `015_persistent_metrics`, las métricas se escriben a través del adaptador de PostgreSQL de Titan en esa misma transacción. Por lo tanto, los recibos exitosos demuestran que tanto la carga útil como su entrada en el libro mayor se confirmaron. Se conservan la marca de tiempo de medición original y el nodo de origen autenticado.

En los daemons esclavos actualizados, el adaptador de SQLite de Titan escribe el historial de gráficos y la bandeja de salida de replicación en una sola transacción. Un fallo al escribir en la bandeja de salida revierte ambas operaciones; los reintentos con los mismos ID de muestra no encolan duplicados. Esto reemplaza la marca de agua de sondeo que podía omitir muestras retrasadas. La retención de gráficos nunca elimina entradas no entregadas de la bandeja de salida.

Los `unverifiedRows` históricos no se promueven automáticamente tras una actualización. Un destino en memoria más antiguo puede haber recibido valores sin persistir sus muestras originales. Los nodos más antiguos pueden recibir nuevos recibos duraderos de inmediato, pero necesitan su propia actualización de backend para obtener la bandeja de salida local atómica. Los límites del búfer y los contadores de pérdida conocida siguen aplicándose; consulta [diagnósticos de persistencia de métricas](./observability.md#metric-persistence-and-confirmation).

### Reconciliación de recibos históricos de métricas {#reconcile-historical-metric-receipts}

Utiliza `omnitron --json node reconcile <node>` para inspeccionar las entradas de métricas retenidas y liberadas. Añade `--restore` cuando se pretenda reparar el historial identificado. Las páginas están acotadas por entradas y bytes, fijan la época/frontera de origen y devuelven un cursor keyset. La recopilación y la replicación normales continúan de forma independiente.

Una muestra coincide únicamente cuando coinciden su nombre de métrica, aplicación, nodo de origen, etiquetas, marca de tiempo original y valor. Los gráficos remuestreados no son muestras exactas de origen. Reutilizar una identidad con contenido diferente hace fallar la transacción. El historial faltante se restaura utilizando la misma identidad de muestra estable y el adaptador de PostgreSQL de Titan que en la ingestión normal. Restaurar un punto antiguo no reemplaza el último valor del indicador (gauge).

El diario `sync_reconciliations` del maestro registra una nueva prueba `present` o `restored`, el hash de carga útil, la identidad de muestra, la época de origen, el resultado original del libro mayor, el ID de recibo y la hora de verificación. Las muestras restauradas, las pruebas y los contadores de resumen se confirman juntos. Se preserva la afirmación original `sync_ingested`: una reparación actual no demuestra que el receptor heredado confirmara los datos en su entrega original.

En el origen, la prueba debe coincidir con la carga útil inmutable aún retenida y la época. Su diario, el decremento de `unverifiedRows` y el incremento de `committedRows` se confirman en una única transacción SQLite WAL/FULL. La confirmación reserva el escritor de SQLite antes de leer la instantánea de origen, de modo que la ingestión en vivo concurrente no pueda invalidar una actualización diferida de lectura a escritura. `syncOutcome` y `syncedAt` originales permanecen sin cambios. Las páginas repetidas y las respuestas perdidas no pueden contar ni restaurar una entrada dos veces. Reintenta el mismo cursor tras un fallo; no se necesita reiniciar la cola ni restaurar la base de datos. Otras categorías, cargas útiles podadas, entradas rechazadas, contenido en conflicto y otra época no pueden certificarse mediante esta ruta de recuperación de métricas.

El diario opcional tiene su propio historial con suma de comprobación `sync_reconciliation_migrations`, utilizando el ejecutor público de migraciones de Omnitron a través de Titan/Kysera. Añade dos tablas y deja el registro principal sin cambios. Un worker revisado y compilado con el mismo código puede reconciliar un nodo más antiguo junto con su daemon en ejecución, sin cambiar la propiedad de la aplicación ni las unidades de servicio. Fija y verifica el worker, utiliza las dependencias nativas existentes del nodo y prueba primero reabrir su base de datos con el entorno de ejecución más antiguo. La CLI normal utiliza RPC y nunca instala un worker implícitamente.

La restauración respeta `monitoring.metrics.historyMaxAge`; los datos ya confirmados que falten tras la retención no se resucitan silenciosamente. Una prueba registra un commit pasado, no una retención indefinida de la carga útil ni la disponibilidad de réplicas o copias de seguridad. Los diarios de pruebas retienen hashes e identidades de forma independiente de la retención de gráficos y colas, sin cargas útiles completas. Mientras permanezca cualquier brecha histórica sin resolver o pérdida registrada, la frontera contigua es conservadora y puede mantenerse en su límite anterior. Avanza más allá de esa incertidumbre únicamente cuando todas las brechas quedan resueltas y no queda ninguna pérdida conocida. La CLI y la Console distinguen los recuentos verificados/restaurados del historial sin resolver; un diario de pruebas ilegible sigue siendo un error de diagnóstico explícito.

### Historial previo a los recibos de entrega {#history-before-delivery-receipts}

Los datos anteriores a `firstTrackedId` no tienen ninguna prueba original de entrega duradera. El comando normal `node reconcile` se mantiene deliberadamente dentro de la frontera rastreada. Una auditoría separada del historial retenido puede establecer qué existe ahora sin reescribir las afirmaciones originales ni retroceder esa frontera.

Utilice este orden al recuperar historial heredado:

1. Conserve instantáneas consistentes de SQLite en sus nodos de origen antes de que la retención de la cola elimine más evidencia. Haga un inventario de las instantáneas más antiguas y de las copias de seguridad de PostgreSQL; excluya las bases de datos de validación y los registros sintéticos de pruebas de humo.
2. Verifique las identidades de origen superpuestas comparando su contenido completo. Una las instantáneas repetidas mediante la secuencia original del búfer o el UUID del registro. Registre los hashes de los archivos de origen, los límites temporales exactos, los recuentos de filas y cualquier rango de secuencias faltante.
3. Inspeccione páginas acotadas frente al destino. Una métrica debe coincidir con su nombre original, valor, marca de tiempo y etiquetas normalizadas. Un indicador remuestreado no es una medición original. Los registros antiguos de SQLite conservaban milisegundos en lugar de su secuencia transmitida en microsegundos: compare con la precisión conservada, incluidos todos los campos estructurados y el número de registros iguales.
4. Restaure únicamente los registros elegibles que falten. `reconcileHistoryPage` utiliza el adaptador de transacciones de PostgreSQL de Titan; las cargas útiles, las pruebas de página y los contadores de progreso se confirman conjuntamente con configuraciones duraderas de PostgreSQL. Mantenga explícitos el transporte autenticado, el entorno de ejecución nativo y los presupuestos de memoria/página en el worker de mantenimiento revisado. El daemon nunca instala ni ejecuta uno implícitamente.
5. Repita una comparación de contenido de solo lectura después de la recuperación. Conserve las instantáneas y el informe de auditoría, incluido cualquier rango sin resolver o limitación de precisión.

Los archivos sin procesar pueden aportar eventos adicionales ausentes en las instantáneas de la base de datos. Conserve los archivos originales en su host, incluido un rango fijo de bytes para los archivos activos. Importe únicamente registros con una marca de tiempo absoluta fiable y una identidad de evento inequívoca. Compruebe tanto el contenido estructurado completo como la hora y el mensaje del evento existente antes de insertar: una discrepancia en los metadatos es un caso explícito sin resolver, no un permiso para añadir un duplicado ni sobrescribir la fila antigua. Mantenga archivadas las líneas sin fecha y los registros multilínea incompletos; un recuento de líneas físicas no es un recuento de eventos perdidos.

Una colisión de hora y mensaje solo puede resolverse con evidencia adicional de identidad. Por ejemplo, dos registros adyacentes del ciclo de vida pueden indicar valores diferentes de `workerId` en el mismo milisegundo. Compare las líneas originales, sus hashes y todos los campos almacenados antes de tratarlos como dos eventos. Un valor de metadatos diferente por sí solo no determina si el evento falta o si el mismo evento fue transformado.

Registre una recuperación revisada como un nuevo `HistoryManifest` con `resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (de `historyGapDigest`), `evidenceDigest` y una `explanation` concisa. La referencia debe coincidir con un origen ya verificado en el mismo nodo y categoría, con un recuento de brechas positivo conocido igual al recuento esperado del nuevo origen. El manifiesto original y las pruebas de página permanecen sin cambios. Los recuentos desconocidos, las huellas digitales modificadas, las recuperaciones en conflicto y los registros expirados no pueden cerrar una brecha. Solo la transacción final con todas las filas esperadas y la cadena de hashes correcta expone la prueba de recuperación independiente. Estas son operaciones de mantenimiento revisadas, no un nuevo RPC que acepte indicadores de resolución arbitrarios.

`sync_history_sources` almacena manifiestos inmutables y el progreso; `sync_history_pages` almacena los hashes ordenados de las páginas y los resultados de confirmación. Su historial independiente de migraciones con suma de comprobación utiliza el ejecutor de Omnitron/Titan/Kysera. Las páginas forman una cadena de hashes cuyo resumen final y recuento total de filas deben coincidir con el manifiesto de origen. Una respuesta perdida puede reproducir la misma página; unos datos modificados, una cadena rota o una identidad en conflicto hacen fallar la transacción. Una importación parcial permanece explícitamente parcial. La ingesta normal, los indicadores en vivo, los contadores de origen y la propiedad de las aplicaciones no se ven afectados.

Inspeccione la cobertura con `omnitron node check <node>` o expanda **Historial previo a los recibos · cobertura y brechas** en los diagnósticos del nodo de la Console. Ambos leen el mismo DTO `history`: límites temporales de origen, filas comprobadas/esperadas, recuentos presentes/restaurados, hora de verificación, precisión de marca de tiempo conservada y brechas explícitas. Una brecha recuperada muestra su explicación, hora de verificación e ID de origen independiente bajo `resolved`; las brechas sin resolver siguen siendo visibles. Un rango de origen verificado no certifica el historial anterior. Un número desconocido de filas faltantes sigue siendo desconocido; una cola vacía no puede convertirlo en cero.

Respete la política de retención configurada durante la reparación. La recuperación de métricas rechaza los puntos más allá de su horizonte histórico. Los registros faltantes fuera del horizonte de registros seleccionado se contabilizan como `expiredRows` y permanecen en los archivos de origen conservados; no se vuelven a insertar solo para ser podados de nuevo. Las pruebas de confirmación describen una auditoría en un momento determinado, no la retención permanente de cada carga útil. Las copias de seguridad de la base de datos pueden demostrar de forma independiente los UUID de registros existentes y su contenido completo sin crear una segunda copia en la tabla activa.

### Paquetes nativos reproducibles para nodos {#reproducible-native-node-bundles}

Prepare las actualizaciones nativas del daemon junto a la versión en ejecución. Un paquete que incluye `package-lock.json` se instala con `npm ci --omit=dev`; el instalador rechaza cualquier cambio en ese bloqueo antes de publicar el directorio candidato. Los paquetes más antiguos sin un archivo de bloqueo conservan su ruta de instalación, pero las versiones de sus dependencias transitivas no quedan congeladas. Incluya y valide un archivo de bloqueo al preparar un despliegue repetible en la flota.

La instalación y la activación están separadas. La instalación verifica el hash del archivo comprimido, se instala en un directorio hermano limpio, ejecuta su CLI y registra el árbol de dependencias resultante. Reutilizar esa versión verifica su recibo de instalación completo. No repara una versión en ejecución in situ. Las dependencias nativas deben compilarse y probarse según el sistema operativo, la arquitectura y el entorno de ejecución Node de destino; un entorno de ejecución congelado de macOS no es un paquete de Linux.

Un daemon que aún posee procesos de aplicación necesita un reinicio controlado para una actualización completa del nodo. Capture primero el inventario exacto de aplicaciones en ejecución y detenidas, la política de arranque del proyecto, la versión actual del framework, la unidad de servicio, el estado privado y la cola de replicación. Cada aplicación debe declarar si sus dependencias son independientes o proporcionar un contrato reversible de vinculación del framework. Verifique tanto la vinculación candidata como la restauración de la vinculación anterior en copias aisladas antes del mantenimiento. Conserve las versiones, credenciales y datos de las aplicaciones durante la reversión; nunca restaure una base de datos de replicación antigua sobre entradas recopiladas después de la copia de seguridad.

Antes de la activación, Omnitron lee en disco las declaraciones de arranque de las aplicaciones previamente en línea con el lector aislado del candidato, el ejecutable de Node en servicio, los argumentos de precarga, el directorio de trabajo y el entorno privado. Una lectura fallida rechaza la transición antes de detener cualquier proceso o revincular cualquier dependencia; la CLI y la Console reciben el mismo fallo de actualización. El entorno permanece en el nodo y no se escribe en el inventario ni en los recibos de recuperación. Las rutas de arranque idénticas se comprueban una sola vez, las aplicaciones fuera de línea no se importan y las aplicaciones clásicas siguen cubiertas por sus contratos de vinculación y salud. La lectura tiene un plazo total de dos minutos. Esto valida el cargador frente a las vinculaciones actuales de las aplicaciones; no sustituye la prueba de las vinculaciones candidatas en copias aisladas.

Una lectura de declaración no importa todos los módulos de worker. Antes de cambiar un entorno de ejecución de aplicación aislado o fijado, verifique su grafo completo de dependencias físicas de npm, así como los hashes de los paquetes y los complementos nativos. Una dependencia declarada como `process`, `buffer` o `events` es un paquete de npm aunque Node tenga un módulo integrado con el mismo nombre; un manifiesto que sustituye el módulo integrado puede superar una comprobación de hash mientras falla en una importación como `process/`. Conserve el verificador y la instantánea de dependencias de cada registro junto con sus artefactos, y rechace las instantáneas incompletas antes de detener las aplicaciones.

Actualice un nodo a la vez. Verifique la salud, la autenticación RPC y el progreso de replicación de cada aplicación que estaba en ejecución anteriormente antes de pasar al siguiente nodo. Un daemon en ejecución por sí solo no satisface esta comprobación. El [flujo de trabajo de traspaso del backend](./backend-handoff.md) solo está disponible después de una transición de propietario residente preparada por separado; una actualización normal de paquete no cambia silenciosamente la propiedad del proceso ni la cuenta del sistema.

### Actualizaciones graduales y reemplazo de bases de datos {#rolling-upgrades-and-database-replacement}

Actualice el maestro y los nodos de forma independiente. Los maestros nuevos adjuntan un recibo versionado con `committedIds` y `discardedIds`; los nodos antiguos ignoran el campo adicional. Los nodos nuevos siguen aceptando confirmaciones antiguas, registrándolas como no verificadas. Un worker que solo envía mediante push a un receptor personalizado debe admitir pull autenticado antes de actualizar su controlador. Compruebe que haya un estado de malla reciente y un nuevo recibo antes de avanzar con el despliegue.

Los IDs pendientes existentes permanecen sin cambios durante la migración de SQLite. Las entradas recién añadidas utilizan una época de búfer aleatoria persistente y una secuencia en la transmisión. Por lo tanto, una nueva base de datos local no puede colisionar con los IDs de la base de datos anterior en el libro mayor del maestro. Se rechaza un recibo procedente de otra época. Restaurar una instantánea de base de datos no equivale a crear una base de datos nueva: restaure todo su estado de forma conjunta y coordine la reproducción con el maestro. No copie tablas ni restablezca secuencias manualmente.

La evidencia de SQLite utiliza el ejecutor público de migraciones de Omnitron, respaldado por Titan y Kysera. Los cambios de esquema y el historial de migraciones se confirman conjuntamente. La migración es aditiva y no tiene una reversión automática destructiva. Los maestros más antiguos pueden confirmar nuevos lotes de nodos, pero sus recibos permanecen sin verificar. Una vez que un nodo comienza a emitir IDs calificados por época, degradar su binario requiere un plan explícito de compatibilidad: un productor más antiguo volvería a los IDs numéricos y podría reenviar una entrada pendiente bajo una clave diferente del libro mayor. Las comprobaciones de compatibilidad del backend cubren tanto los registros de migración del maestro como los del nodo local. La migración del maestro `014_replication_receipts` marca los resultados históricos como no verificados porque los descartes anteriores no pueden inferirse de manera fiable. El libro mayor de deduplicación tiene una ventana de retención; no es un archivo ilimitado de entrega exactamente una vez.

## Entregar una actualización del sistema Linux {#linux-system-delivery}

Un host Linux registrado puede recibir un operador calificado y un plan
de host mientras sus servicios actuales siguen ejecutándose. Trate la entrega
y la activación como aprobaciones separadas. Utilice una cuenta de administrador
y conserve los ID de bandeja de entrada originales, los resúmenes (digests) de
manifiesto y las revisiones de cada host.

| Etapa | Comando | Evidencia a conservar |
| --- | --- | --- |
| Identificar el host | `omnitron fleet rollout delivery-recipient <node>` | Registro administrativo fijado. Esto lee el registro del controlador sin contactar al nodo. |
| Admitir el archivo del receptor | `omnitron fleet rollout import-receiver-catalog <directory>` | Revisión del catálogo local del archivo original y prueba de calificación independiente. |
| Vincular el receptor | `omnitron fleet rollout import-receiver <binding>` | ID de bandeja de entrada local y manifiesto para el destinatario seleccionado. |
| Instalar el receptor | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` devuelve un resumen (digest). `install` e `inspect` requieren ese resumen y el manifiesto original. Los presupuestos de volumen previos a la transferencia y posteriores al desempaquetado reservan `runtimeReserveBytes` (1/64 de la capacidad, 1–8 GiB) más el archivo, el verificador, el origen, la copia y el redondeo en `/root` y `/root/.omnitron-maintenance/runtime/releases` (cuando existen lecturas completas de volumen, los rechazos por déficit adjuntan los faltantes exactos en bytes por rol). Los rechazos de reserva confirmados previos a la copia registran `runtime-copy-refused` (`copy-refused.json`, auditoría `refused-before-copy`); una ranura vacía con resultado desconocido registra `passive-receiver-vacancy` (`replayAuthorized: false`). Utilice `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> ...` con un inspector instalado independiente para completar un receptor pasivo sin resolver sin volver a reproducir la instalación original. Retirar una carga de receptor pasivo registra un recibo duradero `upload-retired.json` de modo que la preparación posterior del catálogo ejecute `verify-tree` solo en las ranuras retiradas antes de recurrir a la transferencia ordinaria del catálogo. La instalación deja la selección del tiempo de ejecución sin cambios. |
| Importar un operador o plan | `omnitron fleet rollout delivery-import <binding>` | Una bandeja de entrada local y un manifiesto separados para cada entrega. |
| Entregar las entradas | `omnitron fleet rollout delivery <operation> <inboxId>` | Conserve el resumen del destinatario obtenido de `review`. Úselo para `operator` o `plan` y para `inbox-status` o `inspect` posteriores. La preparación del catálogo del kernel (`stageCatalogRuntime`) reutiliza el `runtime.tgz` retenido de un receptor pasivo verificado a través de stdin sin volver a subir bytes idénticos. |
| Revisar el cambio | `omnitron fleet rollout system-transition prepare <inboxId>` | Utilice la bandeja de entrada del **plan**, su manifiesto, la revisión del destinatario y la revisión de selección nativa. Compruebe las pilas devueltas y los recuentos de aplicaciones y contenedores antes de aprobar. |
| Observar, sellar o revalidar un cambio directo | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|observe-external\|status` / `system-seal <review\|seal\|observe> <inboxId>` / `system-revalidate <review\|apply\|observe> <inboxId>` | `system-preview` valida las vistas previas de tiempo de ejecución retenidas y el arranque de reversión guardado (`coldStackAdmissionProtocol: 1`, `runtimeRestartProtocol: 1`); `observe-prepare` expone un único diagnóstico acotado `refusal-<hostReview>-<uuid>.json` en caso de fallo sin repetir la preparación; `observe-external --review <sha256>` concilia una instalación directa completada de forma independiente en un plan schema-5 no intentado utilizando el resumen de recibo `runtime update status --journal` aceptado del host; `system-seal` (o `xec update seal-deploy`) sella una preparación directa no confirmada mediante un operador verificado independiente sin iniciar un reemplazo; `system-revalidate` (o `xec update revalidate-deploy`) renueva una selección de lanzamiento sellada con pila preservada una vez mediante un operador de renovación independiente con entradas duraderas de intento/acuse/verificación (`node.system-transition.revalidate.<op>`). |
| Par de gestor de usuario de Linux | `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Inscripción de solo lectura (`user-enrollment`, `schema: 1`, `activationAuthorized: false`), colocación de un archivo de operador de gestor de usuario calificado (`xec host-operator --user-pair`), observación y entrega de un plan `userDeploymentPolicy` schema-1, y ejecución u observación del comando residente de par de usuario aprobado (`xec update deploy <policy>` con `kind: 'user'`). |

Estos son nombres de comandos. Utilice `--help` de la CLI fijada para consultar
las entradas requeridas. Solo `apply` de la transición puede solicitar el cambio
revisado. Tanto `apply` como `recover` requieren el resumen de preparación
original en `--review`, además del resumen del destinatario en `--recipient-review`.

### Poner en servicio un host Linux vacío como esclavo residente {#commission-empty-linux-slave}

Para un host systemd **Debian o Ubuntu x86-64** limpio con un endpoint SSH
`root` registrado (clave de host fijada y herramientas base de concesión `flock`,
`timeout`, `sync` — sin necesidad de Node, npm global ni copia del proyecto),
puede publicar una vez la distribución verificada de Linux x64 `v24.10.0` en
el controlador e instalar desde [Console → Nodos](./console.md#nodes):

1. En el controlador (ejecutándose bajo la versión de Node de un SDK nativo
   verificado de forma independiente en `$OMNITRON_HOME/runtime/releases/<readerArtifact>`,
   con el tarball fijado de `@xec-sh/linux-fs` `0.13.10`), califique y publique
   la versión exacta en `$OMNITRON_HOME/initial-node-catalog/<artifact>`
   (`inventory.json` y `verify-tree` con modo `0600` en un directorio `0700`;
   devuelve `activationAuthorized: false` y nunca contacta a un destino):

   ```sh
   # Qualify via CI, download (resumable with the same private 0700 --work dir), and publish:
   pnpm exec xec publish-initial-runtime "$COMMIT" \
     --previous "$PREVIOUS_COMMIT" --work "$PRIVATE_WORK_DIR" \
     --reader-artifact "$READER_SHA256" --linux-fs "$LINUX_FS_TGZ"

   # Or publish an already-qualified sealed Linux x64 runtime directory:
   pnpm exec xec publish-initial-runtime "$COMMIT" \
     --source "$SEALED_LINUX_DIR" --artifact "$LINUX_ARTIFACT_SHA256" \
     --reader-artifact "$READER_SHA256" --linux-fs "$LINUX_FS_TGZ"
   ```

2. Abra **Console → Nodos → Instalar Omnitron** en el nodo registrado y
   confirme. Bajo una concesión de despliegue Xec renovable, el controlador verifica
   el SO/arquitectura/systemd/reserva de disco y la ausencia de unidades Omnitron previas,
   instala los paquetes base faltantes mediante `apt-get`, crea la cuenta bloqueada
   `omnitron` con directorio personal `0700` `/var/lib/omnitron-node` y linger de systemd,
   transfiere y verifica el tiempo de ejecución mediante `bootstrapReceiver`, ejecuta la
   secuencia inicial de 3 pasos de par del sistema descrita a continuación, confirma los
   tres PID de rol (`ownerPid`, `guardianPid`, `backendPid`) y el estado de salud del
   demonio, inscribe `/root/.omnitron/bin/node` y `config.json` para actualizaciones
   gestionadas, habilita `omnitron-owner.service` y `omnitron-daemon.service` para el
   reinicio y limpia la preparación temporal mientras conserva el verificador.

Si Docker sin privilegios de root ya se está ejecutando para la cuenta de servicio
(`/run/user/<uid>/docker.sock`), la primera preparación del sistema fija su
`DOCKER_HOST` verificado dentro del registro privado de supervisión; si Docker
no está instalado en absoluto en un esclavo inicial intacto sin cargas de trabajo,
[`DockerHealthIndicator`](./observability.md#dockerhealthindicator) informa
`healthy` (`source: 'not-required'`) hasta que se introduzca Docker o una carga de trabajo.

Al poner en servicio un host Linux vacío manualmente (con ambos gestores de
systemd, de sistema y de usuario, informando que `omnitron-owner.service` y
`omnitron-daemon.service` están ausentes), ejecute directamente los tres pasos separados:

1. Bajo la cuenta de servicio dedicada sin privilegios de root (con `OMNITRON_HOME`
   igual a su `~/.omnitron`), inspeccione y escriba únicamente la política de
   esclavo residente (`config.json` con `executionHost.enabled: true`, rastreada
   por `runtime/initial-slave.json`):
   `omnitron --json service initialize-system-slave --check` seguido de
   `omnitron --json service initialize-system-slave <review>`.
2. Bajo la misma cuenta dedicada, prepare las unidades del sistema con
   `omnitron service install --scope system --prepare`, y luego publique el primer
   registro privado de supervisión (`supervision.json` y `execution/`, rastreado por
   `runtime/initial-supervision.json`):
   `omnitron --json service publish-initial-system-plan --check` seguido de
   `omnitron --json service publish-initial-system-plan <review>`.
3. Como administrador del host (`root`, utilizando un tiempo de ejecución verificado
   independiente en un entorno limpio con `HOME=/root` y sin `OMNITRON_HOME`,
   `NODE_OPTIONS` ni `NODE_PATH`), revise, instale u observe el par de unidades
   `/etc/systemd/system` detenido (escribiendo marcadores en `/var/lib/omnitron-system-pair`
   y saliendo con `1` en caso de `partial`):
   `omnitron --json service system-pair-initial <review|install|observe> --publication <base64url> [--review <digest>]`.

Para el reemplazo directo en frío desatendido A→C de los tres roles en Linux systemd
(incluido systemd 249, usando argumentos literales de `systemd-run`), utilice
`xec update deploy <policy>` o `xec update host-auto <policy>` cuando el candidato C
anuncie `directPairRestartProtocol: 1` (calificado en Node `22.23.4` o `24.10.0`
con dos recibos de compilación nativa consecutivos `[A, C]`, ensayando la reversión
automática después de 3 comprobaciones no saludables durante al menos 30s). `xec update deploy`
persiste `acceptedUnits` (huellas digitales SHA-256 de las unidades de propietario/guardián)
en `operation.json` para la siguiente inscripción de política, admite `releaseTrees` en la
política para verificar reubicaciones aprobadas del árbol de aplicaciones antes de la
preparación, en la aceptación y en la reversión, y limpia únicamente los archivos `runtime.tgz`
duplicados verificados de la bandeja de entrada tras una aceptación duradera (mientras que las
instalaciones ordinarias de receptores sucesores con `receiverRetentionProtocol: 1`
retiran únicamente el `source/` y `runtime.tgz` duplicados de la carga anterior bajo
concesión cuando queda suficiente presupuesto de RPC, nunca en `inspect`, y tras
actualizaciones en frío confirmadas de ámbito de sistema o usuario en Linux, el controlador
deriva automáticamente las aristas consecutivas de despliegue aceptadas y despacha una
concesión de retención separada — `service system-transition retire --retention <hex>` o
`service user-pair-retention --request <hex>` — verificando los cuatro almacenes SQLite
locales, los procesos activos y los artefactos actuales/de reversión/de arranque antes de
desacoplar y eliminar el tiempo de ejecución reemplazado y auditar
`node.runtime.retention`). Antes de transferir artefactos grandes, inspeccione el uso de
disco asignado del host con `pnpm exec xec host-usage --node-id <uuid> --fingerprint <pin> [--tree root|outside-service|outside-workers|producer|service-data|runtime|capacity]`
(genera un Pipeline de solo lectura que comprueba el pin SSH antes de ejecutar GNU
`du` acotado con prioridad inactiva, o capacidad/inodos `df` para `/` y `/home` con
`--tree capacity`). Para hosts de gestor de usuario en Linux (`kind: 'user'`), inspeccione
el host inscrito en modo de solo lectura con `omnitron --json fleet rollout user-enrollment <file>`,
registre el archivo de operador verificado en
`$OMNITRON_HOME/user-pair-operators/<review>` con
`xec host-operator <commit> ... --user-pair [--native-archive <file>]`, y ejecute
`xec update deploy <policy>` para la preparación del backend en una sola revisión,
retención/verificación/liberación del gateway fijada por versión/destinatario
(`omnitron stack maintenance --user-hold <hex>`), traspaso residente del par de usuario
(`verifyManagedBoot`), y retiro posterior a la aceptación de como máximo una copia
`.install-<token>` no publicada de un instalador muerto retirado previamente. Utilice
`xec update fetch <commit> ... [--baseline-catalog <file>] [--native-archive <file>]`
para separar las descargas de archivos de los bloqueos de lector frente a un `NATIVE.json`
revisado o reutilizar un ZIP privado verificado de GitHub Actions,
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run | --review <digest> [--observe]]`
para sellar una preparación directa no confirmada sin volver a reproducirla,
`xec update revalidate-deploy <node-id> <request-id> --pins <file> --renewal <file> [--dry-run | --review <digest> [--observe]]`
para renovar una selección de lanzamiento sellada con pila preservada una vez mediante un
operador de renovación independiente,
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>]`
para retirar una entrada `pending: 'prepare'` obsoleta en el diario local tras una
instalación directa aceptada o una reubicación histórica verificada (nunca un apply
incierto), y `xec host-client` para generar un lanzador `0700` que abandona root mediante
`runuser` para la CLI seleccionada de la cuenta de servicio.

**Si se pierde una respuesta**, conserve la misma bandeja de entrada. Para una
instalación de receptor, utilice `receiver inspect`. Para la entrega pasiva,
compare `delivery inbox-status` con `delivery inspect`. Para una transición,
compruebe `system-transition status` / `observe` y los recibos originales de la
instancia y del operador antes de considerar la recuperación. Enviar otra solicitud
de apply puede interrumpir un cambio que ya está en curso.

### Donde el host toma el control {#linux-host-operations}

En el destinatario, `omnitron service system-delivery` comprueba el
endpoint inscrito, la cuenta y la instancia física antes de recibir archivos;
`omnitron service receiver-completion` y `omnitron service receiver-retention`
gestionan la finalización pasiva del receptor y la limpieza de cargas previas;
`omnitron service system-preview` lee tanto las vistas previas de tiempo de ejecución
retenidas como las comprobaciones de arranque de reversión guardadas bajo la cuenta de
servicio; y `omnitron service system-transition` (`prepare`, `apply`, `recover`,
`observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`,
`verify-forward`, `retire` con `--retention <hex>`) supervisa una transición de par
systemd revisada (con el comando oculto `omnitron service system-seal` sellando
preparaciones directas no confirmadas y el comando oculto `omnitron service system-revalidate`
renovando una vez una selección de lanzamiento sellada de pila preservada). Para el
aprovisionamiento de hosts vacíos, la cuenta dedicada ejecuta `initialize-system-slave` y
`publish-initial-system-plan`, y el administrador root ejecuta
`system-pair-initial`. Para hosts con gestor de usuarios de Linux,
`omnitron service user-enrollment` (solo lectura), `omnitron service user-operator`,
`user-pair-prepare`, `user-pair-import`, `user-pair` (`execute`, `observe`),
el worker oculto `omnitron service user-pair-maintenance` y el worker oculto
`omnitron service user-pair-retention` gestionan la inscripción de solo lectura,
la ubicación de operadores con concesión (lease), la vinculación de planes, las retenciones de
puerta de enlace, la ejecución de un solo uso y el retiro de tiempos de ejecución
reemplazados. La reconciliación del lado del host puede inspeccionar una operación interrumpida.
El arranque hacia adelante tras un reemplazo externo requiere un resumen (digest) de
`review-forward` independiente. `omnitron service system-transition-worker` es un worker
oculto iniciado por la maquinaria de transición. No lo invoque manualmente.

Consulte la [guía de actualización de hosts de 0.4.51](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/HOST-UPGRADES.md),
la [guía de finalización del receptor](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/docs/receiver-completion.md),
la [guía de despliegue](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/DEPLOYMENT.md) y
la [guía de capacidad del clúster](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/CLUSTER-CAPACITY.md)
para conocer las entradas de calificación, las condiciones de admisión, las políticas de capacidad de réplicas y los procedimientos de recuperación.

### Capacidad del clúster y admisión progresiva {#cluster-capacity-and-rolling-admission}

Declare `capacity` (`StackCapacity`) de forma opcional en una pila dentro de `omnitron.config.ts` para
calcular las réplicas requeridas (`serving + reserveNodes` a partir de las conexiones pico, las
solicitudes pico por segundo y el margen) y el costo mínimo opcional del host. Los despliegues progresivos en clúster
se pausan automáticamente si quedan menos de `required - 1` otros hosts listos
(con observaciones de antigüedad `<= 30s`), priorizan al propietario de la migración seguido de
ranuras confirmadas como vacías o detenidas, y fijan la asignación de la base de datos Redis a nivel de pila antes de la
selección por nodo. Inspeccione y prepare adiciones con
`omnitron topology capacity <project> <stack> [--draft]`.

## Patrones multirregión {#multi-region-patterns}

Utilice un ID de clúster y una base de datos de autoridad distintos para cada región independiente. Un
único plano de control interregional requiere que cada participante alcance el mismo
primario grabable dentro de su presupuesto de concesión (lease). Los nodos administrados de forma independiente pueden
usar el inventario de flota y la replicación sin inscribirse en un clúster.

## Pérdida de conectividad y conmutación por error de la base de datos {#connectivity-loss-and-database-failover}

Un controlador particionado pierde su autoridad utilizable cuando falla la renovación o
vence el plazo límite local. Un worker que no puede leer el primario autorizado
rechaza un nuevo efecto de detención. Una réplica en espera legible no puede autorizar una detención.
Después de la recuperación de una base de datos, compare el historial de concesiones restaurado con las épocas
aceptadas por los destinatarios. Una época anterior o una encarnación en conflicto en la misma
época requiere reconciliación. Conserve los propietarios de aplicaciones existentes e inspeccione
los recibos de los nodos antes de reintentar una operación parcial.

## Operaciones {#operations}

| Objetivo | Comando |
| -------- | ------- |
| Comprobar el estado del clúster | `omnitron cluster status` |
| Liberar el liderazgo actual (administrador) | `omnitron cluster step-down` |
| Registrar un nodo | `omnitron node add --name N --host H ...` |
| Comprobar todos los nodos | `omnitron node check` |
| Listar miembros de la flota y retenciones | `omnitron fleet list` |
| Colocar una retención de ubicación (drenaje) | `omnitron fleet drain <member-id> [--apply]` |
| Reanudar un miembro drenado | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| Liberar un miembro drenado sin conexión (admin) | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| Conectividad por nodo | `omnitron node check <id>` |
| Simulacro de entrega de alertas | `omnitron node alert-drill <node> [--reconnect]` |
| Reconciliar métricas de workers | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Estado de la flota | `omnitron fleet status` |
| Salud de la flota | `omnitron fleet health` |
| Métricas de la flota | `omnitron fleet metrics` |

## Antipatrones {#anti-patterns}

- **Tratar a un líder observado como autorización para un efecto posterior.** Exija
  una época actual en la transacción de base de datos o en el destinatario remoto.
- **Bases de datos independientes para controladores en un mismo espacio de nombres de coordinación.** Todos
  los contendientes deben utilizar una única autoridad grabable cuya recuperación preserve las épocas.
- **Mezclar la votación heredada entre pares con concesiones de PostgreSQL.** Realice la transición de todos los
  participantes habilitados mediante un plan revisado antes de admitir trabajo coordinado.
- **Eliminar filas de concesiones expiradas.** Esto reinicia las épocas de aislamiento (fencing); libere la propiedad
  sin eliminar su historial.
- **Esperas ilimitadas de pool o bloqueos.** Configure plazos límite finitos de adquisición del pool;
  las operaciones de concesión ya acotan las sentencias SQL y las esperas de bloqueo.
- **Tratar `OmnitronSync` como RPC de baja latencia.** Es replicación por lotes
  con una cadencia nominal de extracción desde el maestro de 15 s. Para coordinación
  entre daemons en tiempo real, utilice RPC directo hacia el servicio
  correspondiente.
- **Editar `data/daemon-state.db` de un esclavo y esperar que se propague.**
  Los esclavos dependen de la configuración del maestro. Las ediciones se sobrescriben en la
  siguiente sincronización.

## Véase también {#see-also}

- [Arquitectura](./architecture.md#cluster-subsystem) — dónde
  encaja el clúster
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Referencia de servicios](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — campos de configuración del clúster
