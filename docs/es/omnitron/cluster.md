---
sidebar_position: 9
id: "es/omnitron/cluster"
slug: "/es/docs/omnitron/cluster"
title: "Clúster + Flota"
description: "Omnitron multinodo — elección de líder, replicación de estado y operaciones de flota."
locale: "es"
canonicalId: "omnitron/cluster"
canonicalSha256: "c206b30444f4423f"
---

# Clúster + flota {#cluster-fleet}

Cuando ejecutas Omnitron en más de un nodo, dos subsistemas
los coordinan: **cluster** (elección de líder, consistencia del plano
de control) y **fleet** (inventario de nodos, consultas entre nodos).

Esta página cubre ambos. Los operadores de un solo nodo pueden omitirla: nada de
esto se ejecuta sin `cluster.enabled: true` ni nodos de flota
registrados.

Verificado respecto a `apps/omnitron/src/cluster/` y
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Para una introducción visual al owner, guardian, topología de nodos y terminología
de Console, comienza con [la guía de arquitectura](./architecture.md).

## Dos roles, dos capas {#two-roles-two-layers}

| Capa | Concepto | ID de servicio |
| ----- | ------- | ---------- |
| Clúster | Líder / seguidor entre un pequeño conjunto de daemons | `OmnitronCluster` |
| Flota | Inventario de nodos, operaciones de flota entre nodos | `OmnitronFleet`, `OmnitronNodes` |
| Sincronización de estado | Replicación por lotes de daemon a daemon | `OmnitronSync` |

Un daemon en `role: master` es el plano de control. Un daemon en
`role: slave` se ejecuta de forma autónoma y se sincroniza de vuelta con el maestro mediante
`OmnitronSync`. La coordinación de clúster opcional observa al titular actual de la concesión de base de datos mediante
`OmnitronCluster`; no transfiere automáticamente la propiedad de las aplicaciones.

## Cuándo usar cada uno {#when-to-use-what}

| Configuración | Uso |
| ----- | --- |
| Una sola máquina, sin necesidad de HA | Ninguno — `role: master` por defecto, sin clúster |
| Múltiples máquinas, sin concepto de líder (cada daemon independiente) | Flota — registrar nodos, consultar entre ellos |
| Múltiples controladores que requieren una observación compartida de autoridad | Coordinación opcional mediante concesión en PostgreSQL; los efectos externos siguen requiriendo fencing en el destinatario |
| Multirregión con nodos perimetrales autónomos sincronizándose con un maestro central | Flota + patrón de rol master-slave (no se necesita clúster) |

## Coordinación con autoridad en PostgreSQL {#postgresql-authoritative-coordination}

`LeaderElection` ahora utiliza el proveedor opcional
`@omnitron-dev/titan-database/coordination`. Una fila en
`titan_database_leases` registra la identidad del controlador, una nueva encarnación para
cada ciclo de vida del proceso, una época decimal duradera y la expiración medida por PostgreSQL.
La migración `016_cluster_lease` crea esta tabla a través de la fachada de migraciones de Omnitron.
El proveedor no crea tablas durante el arranque.

Esto reemplaza la implementación anterior de elección entre pares. `requestVote` y
`leaderHeartbeat` ya no son métodos RPC. Un llamador remoto no puede anunciarse
como líder, cambiar un término ni suprimir elecciones. Todos los métodos RPC de clúster restantes
requieren autoridad autenticada.

La adquisición y la renovación se confirman de forma síncrona. Los contendientes se serializan a través de la
misma fila de la base de datos; liberar una concesión preserva la época en lugar de eliminarla.
Un nuevo propietario recibe una época superior. Una concesión expirada no puede renovarse, y un antiguo
propietario no puede liberar la concesión de su sucesor. Las cadenas decimales preservan épocas por encima del
rango seguro de enteros de JavaScript.

PostgreSQL proporciona [inserción con detección de conflictos](https://www.postgresql.org/docs/current/sql-insert.html),
[bloqueo de filas](https://www.postgresql.org/docs/current/explicit-locking.html) y
[el reloj de la base de datos](https://www.postgresql.org/docs/current/functions-datetime.html).
Todos los contendientes deben usar la misma base de datos con capacidad de escritura. Su política de recuperación/conmutación por error
debe preservar las épocas confirmadas. Esto es coordinación respaldada por base de datos, no un
quórum Raft independiente ni un registro de comandos replicado de Omnitron.

### Autoridad y fencing de efectos {#authority-and-effect-fencing}

Un worker admite la detención de una pila administrada solo después de verificar la firma Ed25519
del controlador y leer la concesión actual en el primario de PostgreSQL con capacidad de escritura. El
plan firmado vincula el clúster y el nodo inscritos, el proyecto y la pila de origen, la revisión del
owner, las generaciones de la aplicación, los ID de contenedor inmutables y la expiración. El worker
recuerda la época más alta aceptada en su estado duradero. Vuelve a comprobar la autoridad
entre el apagado de la aplicación, el retiro de la infraestructura y la eliminación del contenedor.
Una concesión perdida puede dejar una detención parcial. Inspecciona el resultado por nodo y obtén un plan
nuevo del líder actual antes de continuar. El trabajo admitido antes de una transferencia puede
finalizar. Un nodo inalcanzable permanece sin confirmar.

Usa `PostgresLeaseStore.withLease` para efectos dentro de la misma transacción de PostgreSQL.
El protocolo del destinatario admite `stack.stop` y `stack.resume-installed`.
La recuperación vincula la última detención del nodo, las generaciones de la aplicación, la versión retenida, la configuración de
lanzamiento y la ubicación a una nueva operación firmada. Cada nodo comprueba la concesión activa
antes de abrir su owner y antes de despachar cada lanzamiento. Un lanzamiento ya
admitido puede finalizar a través de una transferencia de liderazgo. Los lanzamientos posteriores requieren autoridad
vigente. Un plan de recuperación tiene una ventana de admisión de cinco minutos. Los nuevos despliegues y el aprovisionamiento de infraestructura necesitan adaptadores de destinatario
separados. Consulta [Reanudar aplicaciones instaladas](./projects.md#resume-installed-applications). La conmutación por error con estado requiere además
una barrera de fencing aplicada por el servicio de datos. Consulta las [puertas de entrega](./release-readiness.md).

El controlador acota la vigencia local desde **antes** de su solicitud a la base de datos, usando
tiempo monotónico y una guarda de expiración por reloj de pared para la suspensión del host (y comprobando
`NodeLease.authorizeRenewal` antes de extender una concesión). Una respuesta retrasada
no puede iniciar un nuevo ciclo de vida completo. Un fallo de la base de datos, una renovación perdida o una confirmación
expirada convierten al controlador en seguidor. Las solicitudes pendientes no pueden revivirlo
tras el apagado ni tras una renuncia solicitada por el operador.

### Inscribir un controlador o worker {#enroll-a-controller-or-worker}

Aplica la migración de Omnitron `016_cluster_lease` a la base de datos de autoridad compartida.
Configura el entorno del servicio daemon con `OMNITRON_CLUSTER_DATABASE_URL`.
Otorga a los controladores `SELECT`, `INSERT` y `UPDATE` en `titan_database_leases`.
Los workers solo requieren `SELECT`. Las conexiones remotas requieren `sslmode=verify-full`.
Usa una política de conmutación por error de la base de datos que preserve las escrituras de concesión confirmadas.

Establece los siguientes campos en el archivo privado `$OMNITRON_HOME/config.json` de la instancia.
Usa el mismo ID de clúster entre participantes y un ID de destinatario único y estable por
instalación. Fija el `nodeId` correspondiente de cada destino en su topología de pila. La dirección de un
nodo puede cambiar independientemente de la identidad que aceptó una asignación.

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

Los dos campos de temporización son opcionales. Cada concesión debe cubrir al menos tres intervalos de
latido. Los controladores también necesitan una identidad de flota local para la elección. La inscripción
duradera de un worker rechaza una configuración faltante o una identidad diferente al reiniciar.
Las flotas ordinarias de un solo controlador pueden usar el modo deshabilitado por defecto.

## Servicio RPC `OmnitronCluster` {#omnitroncluster-rpc-service}

| Método | Autenticación | Efecto |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin o servicio del plano de control | Coordinación, motivo de autoridad, época, líder observado y vigencia de la concesión |
| `stepDown()` | administrator | Degradarse localmente, liberar esta época y esperar un intervalo de concesión antes de volver a competir |
| `isLeader()` | viewer/operator/admin o servicio del plano de control | Si este controlador tiene actualmente una concesión vigente confirmada |

```bash
omnitron cluster status
omnitron cluster step-down
```

El estado incluye `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` y
las operaciones de destinatario admitidas por este backend en `fencedOperations`.
Usa `omnitron --json cluster status` en automatización. `participant` distingue entre un
controlador, un worker inscrito y un daemon independiente. Los workers informan su identidad
inscrita. Un par heredado sin el servicio de diagnósticos devuelve participación desconocida
y un código de salida de CLI distinto de cero. La comprobación previa de recuperación verifica las capacidades del propietario
del proceso y la evidencia retenida por separado.
`term` es una cadena de época decimal, o `null` cuando no se ha observado autoridad.
Una observación expirada no tiene `leaderId`. Se ha eliminado el antiguo campo `votedFor`.
La CLI informa la misma autoridad y los mismos motivos devueltos a los diagnósticos de nodo de Console.

Si no se puede confirmar la liberación de una concesión, la renuncia informa un fallo; el controlador
local permanece degradado y la concesión de la base de datos expira normalmente. Nunca
afirma que otro controlador ya haya asumido el control. El apagado del proceso también
invalida los resultados pendientes de adquisición/renovación antes de liberar la autoridad.

### Límite de actualización {#upgrade-boundary}

Prepara la expansión aditiva del esquema y conserva un artefacto de reversión verificado
antes de reemplazar un backend. Los procesos master/slave existentes no necesitan tener habilitada la
coordinación de clúster. No mezcles controladores heredados de elección entre pares y controladores de
concesión en un plano de control habilitado: deshabilita la elección heredada en todos sus
participantes antes de admitir el nuevo modo de coordinación. Este cambio por sí solo
no transfiere cargas de trabajo en ejecución ni demuestra que una conmutación por error con estado sea segura.

## Sincronización de configuración — `ConfigSyncService` {#config-sync--configsyncservice}

El daemon crea un rastreador de hashes de configuración cuando el arranque del clúster tiene éxito en un controlador.
El rastreador expone auxiliares de comparación y sincronización. La distribución automática
de archivos de ecosistema entre controladores no está conectada en el arranque del daemon. Aprovisiona
declaraciones revisadas en cada controlador de forma independiente.

## Servicio RPC `OmnitronFleet` — inventario de nodos {#omnitronfleet-rpc-service--node-inventory}

Distinto de los clústeres. Una flota es cualquier conjunto de nodos registrados;
no necesitan elección de líder.

| Método | Autenticación | Efecto |
| ------ | ---- | ------ |
| `listNodes()` | viewer | Todos los nodos de flota registrados |
| `getNode({nodeId})` | viewer | Un nodo por ID |
| `getSummary()` | viewer | Salud agregada, recuentos |
| `registerNode(registration)` | operator | Añadir un nodo a la flota |
| `removeNode({nodeId})` | operator | Eliminar |
| `setRole({nodeId, role})` | operator | Promover / degradar |
| `drainNode({nodeId})` | operator | Colocar una retención de ubicación en el endpoint (`{ success, drainRevision }`); los procesos en ejecución permanecen activos |
| `resumeNode({nodeId, drainRevision})` | operator | Limpiar la retención de ubicación cuando el latido del nodo es reciente (`<= 30s`) y `drainRevision` coincide |
| `releaseOfflineNode({nodeId, drainRevision})` | admin | Limpiar la retención de ubicación en un nodo sin conexión y marcarlo como sin conexión |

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

`FleetSummary` también informa `drainingNodes` junto con los recuentos en línea/sin conexión. El drenado coloca una retención de admisión en ese endpoint exacto (`host` sin distinción entre mayúsculas y minúsculas + `port`) para que las nuevas ubicaciones lo omitan mientras las cargas de trabajo en ejecución permanecen en línea hasta que se migren o detengan explícitamente.

### Disponibilidad de la flota {#fleet-liveness}

El planificador maestro actualiza su propia fila registrada en el intervalo de comprobación de salud configurado. La salud remota y la conectividad provienen de comprobaciones contra los nodos registrados y de observaciones autenticadas de la malla. Un llamador no puede actualizar la disponibilidad de un nodo arbitrario proporcionando su ID.

El umbral de detección de nodos sin conexión de la flota se rige por
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`
(`90_000 ms` por defecto).

## `OmnitronNodes` — gestión extendida de nodos {#omnitronnodes--extended-node-management}

El servicio de flota mantiene el registro en vivo; `OmnitronNodes` mantiene
el **inventario registrado** (nodos declarados, credenciales SSH,
historial de salud). Se solapan, pero cumplen propósitos diferentes.

Categorías de métodos clave:

- **Inventario**: `listNodes`, `getNode`, `addNode`,
  `updateNode`, `removeNode`.
- **Conectividad**: `checkNodeStatus`, `checkAllNodes`,
  `triggerNodeCheck`.
- **Historial**: `getCheckHistory`, `getUptimeBar`,
  `getNodeHealthSummaries`.
- **SSH**: `listSshKeys`.
- **Configuración de comprobación**: `getCheckConfig`, `setCheckConfig`
  (tiempos de espera de ping/SSH/omnitron).

### Barras de tiempo de actividad {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` devuelve
la salud histórica agrupada en segmentos de tiempo. La aplicación web usa
esto para las barras de disponibilidad verde/amarillo/rojo.

| Parámetro | Por defecto (método RPC) |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 min por segmento) |

Cada segmento informa el tiempo de actividad de ping / omnitron como un porcentaje `0.0–1.0`.
(El worker de monitorización de salud del daemon mantiene una ventana de retención
más larga — `retentionDays: 90`, `uptimeIntervalMs:
86_400_000` — pero esos parámetros rigen el almacenamiento de comprobaciones, no la ventana
por defecto de este método.)

## Sincronización de estado — servicio `OmnitronSync` {#state-sync--omnitronsync-service}

El mecanismo de replicación maestro-esclavo. Los esclavos recopilan localmente métricas, registros, trazas y eventos de alerta. El maestro extrae lotes a través de la conexión autenticada de Netron cada 15 segundos, los ingiere y luego confirma los ID aceptados, duplicados o descartados explícitamente. Las entradas fallidas permanecen pendientes.

| Método | Efecto |
| ------ | ------ |
| `drainBuffer({limit?})` | Lado del esclavo: extrae datos pendientes sin esperar a la sincronización periódica |
| `ackDrained({ids, receipt?})` | Libera atómicamente los ID y registra su resultado confirmado, descartado o no verificado |
| `getSyncStatus()` | Bytes/antigüedad medidos de la cola, historial duradero de recibos, progreso contiguo y pérdidas registradas |

Para el historial retenido, utiliza `readUnverifiedMetrics` y `acknowledgeReconciliation` mediante la [reconciliación del controlador](#reconcile-historical-metric-receipts). Los métodos exclusivos de máquina `issueAlertDrill` e `inspectAlertDrill` proporcionan el lado del worker del [simulacro de entrega de alertas](./observability.md#alert-drill).

### Credenciales de conexión {#connection-credentials}

Para los nodos registrados, el controlador siempre abre un túnel SSH de Xec hacia el demonio y presenta su token portador únicamente al listener numérico de loopback. Un puerto TCP público accesible por sí solo únicamente permite una sonda de actividad. El marcador de malla integrado emite una credencial `service_role` de cinco minutos para cada nodo. Renueva esa credencial en el mismo par de Netron 30 segundos antes de su expiración, fusionando las llamadas concurrentes y las lecturas de latido. El túnel SSH y las operaciones en ejecución permanecen activos. El nodo comprueba de forma independiente la identidad firmada y su expiración en cada invocación.

La renovación de credenciales tiene un plazo límite de diez segundos. Un fallo impide el envío de la operación en espera y reconecta con una credencial nueva; no vuelve a ejecutar una mutación de aplicación. Una firma rechazada borra el secreto de firma del nodo almacenado en caché, mientras que un tiempo de espera agotado de transporte no asume que el secreto sea incorrecto. El estado de la malla expone `credentialExpiresAt`, `credentialRefreshedAt` y `lastCredentialError`, sin material de credenciales. La CLI y Console distinguen una identidad expirada de una conexión autenticada saludable.

Actualiza el maestro antes que los nodos al introducir la expiración de tokens por llamada: los maestros más antiguos no pueden renovar la identidad de un par admitido. Un marcador personalizado puede proporcionar `refreshCredential` y `expiresAt`; las credenciales no renovables requieren una nueva conexión después de expirar. Una conexión simple sin autenticar puede sondear la actividad, pero no puede replicar.

La autenticación de la malla requiere que el demonio remoto confirme un principal `service_role` con una expiración finita. Un ping demuestra accesibilidad. Leer una versión de lanzamiento para la admisión, sondear una bandeja de salida y emitir comandos requieren todos el par autenticado. Múltiples ID de nodo registrados que apunten a la misma dirección de demonio dejan esa dirección no disponible para control hasta que el registro sea inequívoco.

Los despliegues de stacks utilizan el mismo host de demonio registrado, puerto e ID de nodo opcional que la malla. Un fallo del registro o del almacén de confianza detiene el despliegue antes del envío por SSH.

Para el arranque inicial por SSH, compara la huella digital observada del host con una copia confiable independiente antes de aprobarla. La automatización utiliza el pin registrado para el host, puerto SSH y usuario exactos. Sin un pin, Xec requiere una entrada coincidente existente en el archivo `known_hosts` de la cuenta del controlador. Una máquina nueva necesita una decisión de confianza explícita antes de poder recibir credenciales. [Inspeccionar y aprobar una clave de host.](./terminal.md#verify-the-host-before-connecting)

### Configuración de sincronización — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

Diseñado para replicación **eventualmente consistente**:
- Los esclavos almacenan en búfer las categorías de datos habilitadas en SQLite WAL local con `synchronous=FULL`. El presupuesto de bytes configurado puede desalojar las entradas no entregadas más antiguas; estas pérdidas quedan registradas.
- La extracción del maestro se reanuda tras una reconexión autenticada; las entradas fallidas permanecen en el búfer.
- El reintento de conexión utiliza retroceso exponencial; los procesos de aplicación continúan de forma independiente.
- Lotes idempotentes — seguros para reintentar.
- Resolución de conflictos: la marca de tiempo del maestro prevalece para la configuración; los datos del esclavo son únicamente de anexión (append-only).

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

Si el maestro está desconectado, las aplicaciones esclavas continúan de forma independiente. La replicación retiene los datos hasta el presupuesto de búfer configurado. Cuando el maestro regresa, los datos pendientes se drenan en los barridos posteriores; el estado también conserva evidencia de cualquier pérdida.

### Lectura independiente de conexión, acumulación y entrega {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` y los detalles del nodo en Console utilizan la misma interpretación a través del punto de entrada seguro para navegador `@omnitron-dev/omnitron/sync-reading`:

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

Un canal RPC conectado demuestra accesibilidad, no replicación. Se requiere un estado reciente antes de que el maestro informe progreso. Una cola vacía está drenada; una confirmación reciente con una cola joven está al día. Los datos pendientes antiguos están poniéndose al día, y una cola sin una confirmación reciente está atrasada. Las duraciones se miden en el nodo de origen para que la desviación del reloj del host no invente retrasos.

Los nodos nuevos informan bytes exactos de carga útil UTF-8. `bufferSize` cubre las cargas útiles pendientes; `retainedBufferSize` también incluye las entradas liberadas en espera de retención. Ninguno corresponde al tamaño en el sistema de archivos de SQLite, sus índices o WAL. Un singleton mantenido por disparadores transaccionales más búsquedas indexadas proporciona el estado sin escanear toda la cola en cada sondeo. Los esquemas heredados utilizan un respaldo medido.

El objeto opcional `evidence` sobrevive al reemplazo del demonio y a la retención normal:

| Campo | Significado |
| ----- | ----------- |
| `epoch`, `since`, `firstTrackedId` | Alcance del historial registrado; no se infiere ninguna garantía para datos anteriores |
| `producedThrough` | Secuencia local más alta generada en este búfer |
| `releasedThrough` | Secuencia contigua que ya no está pendiente; puede incluir descartes o desalojos |
| `committedThrough` | Recibos de carga útil duraderos contiguos desde `firstTrackedId`; se detiene en una entrada pendiente, no verificada o perdida |
| `committedRows` | Entradas confirmadas por una confirmación inicial en base de datos o una reconciliación posterior vinculada a la carga útil |
| `discardedRows` | Entradas rechazadas permanentemente y liberadas tras registrar el rechazo |
| `unverifiedRows` | Entradas liberadas sin prueba duradera de carga útil |
| `evictedRows` | Entradas no entregadas eliminadas por los límites locales del búfer |
| `lastCommittedAt`, `lastLossAt` | Marcas de tiempo persistidas para confirmaciones validadas y pérdidas conocidas |
| `reconciliation` | Valores posteriores `verifiedRows`, `restoredRows`, `lastReconciledAt` y alcance de la prueba (`master` o `source`) |

Un recuento de `unverifiedRows` igual a cero cubre esta época registrada desde `firstTrackedId`. Las filas más antiguas en el búfer pueden tener `syncOutcome = NULL` porque su receptor es anterior a la contabilidad de recibos. Esa ausencia no establece ni persistencia ni pérdida; están fuera de esta frontera de reconciliación y no se certifican silenciosamente.

Estos campos de secuencia son cadenas de texto, preservando la precisión entera. La frontera anterior a la primera entrada rastreada significa que aún no se ha demostrado ningún recibo contiguo. Los contadores se aplican a la época de seguimiento declarada. Las pérdidas permanecen visibles incluso cuando la cola queda vacía; un reinicio o una pasada de retención no debe borrarlas.

El maestro persiste el resultado de cada recibo en la misma transacción que sus datos. Una respuesta perdida y un lote repetido conservan ese resultado: un descarte previo nunca se convierte en un duplicado confirmado. Si falla el registro de un descarte, el origen mantiene esa entrada pendiente. A partir de la migración `015_persistent_metrics`, las métricas se escriben mediante el adaptador PostgreSQL de Titan en esa misma transacción. Por lo tanto, los recibos exitosos demuestran que tanto la carga útil como su entrada en el libro mayor se confirmaron. Se preservan la marca de tiempo de medición original y el nodo de origen autenticado.

En los demonios esclavos actualizados, el adaptador SQLite de Titan escribe el historial de gráficos y la bandeja de salida de replicación en una sola transacción. Una escritura fallida en la bandeja de salida revierte ambas operaciones; los reintentos con los mismos ID de muestra no encolan duplicados. Esto reemplaza la marca de agua de sondeo que podía omitir muestras retrasadas. La retención de gráficos nunca elimina entradas no entregadas de la bandeja de salida.

Los `unverifiedRows` históricos no se promueven automáticamente mediante una actualización. Un destino en memoria anterior puede haber recibido valores sin persistir sus muestras originales. Los nodos más antiguos pueden recibir nuevos recibos duraderos de inmediato, pero necesitan su propia actualización de backend para obtener la bandeja de salida local atómica. Los límites de búfer y los contadores de pérdida conocida siguen aplicándose; consulta [diagnósticos de persistencia de métricas](./observability.md#metric-persistence-and-confirmation).

### Reconciliar recibos históricos de métricas {#reconcile-historical-metric-receipts}

Usa `omnitron --json node reconcile <node>` para inspeccionar las entradas de métricas retenidas y liberadas. Agrega `--restore` cuando se pretenda reparar el historial identificado. Las páginas están acotadas por entradas y bytes, fijan la época/frontera de origen y devuelven un cursor por conjunto de claves. La recopilación normal y la replicación continúan de forma independiente.

Una muestra coincide únicamente cuando coinciden su nombre de métrica, aplicación, nodo de origen, etiquetas, marca de tiempo original y valor. Los gráficos remuestreados no son muestras de origen exactas. Reutilizar una identidad con contenido diferente hace fallar la transacción. El historial faltante se restaura utilizando la misma identidad de muestra estable y el adaptador PostgreSQL de Titan que la ingesta normal. Restaurar un punto antiguo no reemplaza el valor más reciente del indicador (gauge).

El diario `sync_reconciliations` del maestro registra una nueva prueba `present` o `restored`, el hash de la carga útil, la identidad de la muestra, la época de origen, el resultado original del libro mayor, el ID del recibo y la hora de verificación. Las muestras restauradas, las pruebas y los contadores de resumen se confirman juntos. La afirmación original `sync_ingested` se preserva: una reparación hoy no demuestra que el receptor heredado confirmara los datos en su entrega original.

En el origen, la prueba debe coincidir con la carga útil inmutable aún retenida y la época. Su diario, el decremento de `unverifiedRows` y el incremento de `committedRows` se confirman en una sola transacción SQLite WAL/FULL. La confirmación reserva el escritor de SQLite antes de leer la instantánea de origen, de modo que la ingesta en vivo concurrente no pueda invalidar una promoción diferida de lectura a escritura. `syncOutcome` y `syncedAt` originales permanecen sin cambios. Las páginas repetidas y las respuestas perdidas no pueden contar ni restaurar una entrada dos veces. Reintenta el mismo cursor después de un fallo; no se necesita restablecer la cola ni restaurar la base de datos. Otras categorías, cargas útiles podadas, entradas rechazadas, contenido en conflicto y otra época no pueden certificarse mediante esta ruta de recuperación de métricas.

El diario opcional tiene su propio historial `sync_reconciliation_migrations` con suma de comprobación, utilizando el ejecutor público de migraciones de Omnitron a través de Titan/Kysera. Agrega dos tablas y deja sin cambios el registro principal. Un worker revisado compilado con el mismo código puede reconciliar un nodo más antiguo junto con su demonio en ejecución, sin cambiar la propiedad de la aplicación ni las unidades de servicio. Fija y verifica el worker, utiliza las dependencias nativas existentes del nodo y prueba primero reabrir su base de datos con el entorno de ejecución más antiguo. La CLI normal utiliza RPC y nunca instala un worker implícitamente.

La restauración respeta `monitoring.metrics.historyMaxAge`; los datos ya confirmados que faltan tras la retención no se resucitan silenciosamente. Una prueba registra una confirmación pasada, no una retención indefinida de la carga útil ni la disponibilidad de réplicas o copias de seguridad. Los diarios de pruebas retienen hashes e identidades de forma independiente de la retención de gráficos y colas, sin cargas útiles completas. Mientras permanezca cualquier brecha histórica sin resolver o pérdida registrada, la frontera contigua es conservadora y puede mantenerse en su límite anterior. Solo avanza más allá de esa incertidumbre cuando todas las brechas se han resuelto y no queda ninguna pérdida conocida. La CLI y Console distinguen los recuentos verificados/restaurados del historial sin resolver; un diario de pruebas ilegible sigue siendo un error de diagnóstico explícito.

### Historial previo a los recibos de entrega {#history-before-delivery-receipts}

Los datos anteriores a `firstTrackedId` no cuentan con una prueba de entrega durable original. El comando ordinario `node reconcile` se mantiene deliberadamente dentro de la frontera rastreada. Una auditoría separada del historial retenido puede determinar qué existe actualmente sin reescribir las afirmaciones originales ni retroceder esa frontera.

Utilice este orden al recuperar historial heredado:

1. Preserve instantáneas SQLite consistentes en sus nodos de origen antes de que la retención de colas elimine más evidencia. Inventarie instantáneas anteriores y copias de seguridad de PostgreSQL; excluya las bases de datos de validación y los registros sintéticos de pruebas de humo.
2. Verifique las identidades de origen superpuestas comparándolas con su contenido completo. Una las instantáneas repetidas mediante la secuencia de búfer original o el UUID de registro. Registre los hashes de los archivos de origen, los límites temporales exactos, los conteos de filas y cualquier rango de secuencia faltante.
3. Inspeccione páginas acotadas frente al destino. Una métrica debe coincidir con su nombre original, valor, marca de tiempo y etiquetas normalizadas. Un medidor remuestreado no es una medición original. Los registros antiguos de SQLite retenían milisegundos en lugar de su secuencia de microsegundos transmitida: compare con la precisión retenida, incluidos todos los campos estructurados y el número de registros iguales.
4. Restaure únicamente los registros elegibles que falten. `reconcileHistoryPage` utiliza el adaptador de transacciones PostgreSQL de Titan; las cargas útiles, las pruebas de página y los contadores de progreso se confirman conjuntamente con la configuración durable de PostgreSQL. Mantenga explícitos el transporte autenticado, el entorno de ejecución nativo y los presupuestos de memoria/página en el trabajador de mantenimiento revisado. El daemon nunca instala ni ejecuta uno de forma implícita.
5. Repita una comparación de contenido de solo lectura después de la recuperación. Conserve las instantáneas y el informe de auditoría, incluida cualquier limitación de rango o precisión sin resolver.

Los archivos sin procesar pueden aportar eventos adicionales ausentes en las instantáneas de la base de datos. Conserve los archivos originales en su host, incluido un rango de bytes fijo para los archivos activos. Importe únicamente registros con una marca de tiempo absoluta confiable y una identidad de evento inequívoca. Compruebe tanto el contenido estructurado completo como la hora y el mensaje del evento existente antes de insertar: una discrepancia en los metadatos constituye un caso explícito sin resolver, no un permiso para añadir un duplicado ni sobrescribir la fila antigua. Mantenga archivadas las líneas sin fecha y los registros multilínea incompletos; un conteo de líneas físicas no es un conteo de eventos perdidos.

Una colisión de hora/mensaje solo puede resolverse con evidencia de identidad adicional. Por ejemplo, dos registros de ciclo de vida adyacentes pueden indicar distintos valores de `workerId` en el mismo milisegundo. Compare las líneas originales, sus hashes y todos los campos almacenados antes de tratarlos como dos eventos. Un valor de metadatos diferente por sí solo no determina si falta el evento o si el mismo evento fue transformado.

Registre una recuperación revisada como un nuevo `HistoryManifest` con `resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (de `historyGapDigest`), `evidenceDigest` y una `explanation` concisa. La referencia debe coincidir con una fuente ya verificada en el mismo nodo y categoría, con un conteo de brechas positivo conocido igual al conteo esperado de la nueva fuente. El manifiesto original y las pruebas de página permanecen sin cambios. Los conteos desconocidos, las huellas cambiadas, las recuperaciones en conflicto y los registros expirados no pueden cerrar una brecha. Únicamente la transacción final con todas las filas esperadas y la cadena de hashes correcta expone la prueba de recuperación separada. Estas son operaciones de mantenimiento revisadas, no un nuevo RPC que acepte indicadores de resolución arbitrarios.

`sync_history_sources` almacena manifiestos inmutables y progreso; `sync_history_pages` almacena hashes de página ordenados y resultados de confirmación. Su historial de migraciones separado y verificado mediante suma de comprobación utiliza el ejecutor de Omnitron/Titan/Kysera. Las páginas forman una cadena de hashes cuyo resumen final y conteo total de filas deben coincidir con el manifiesto de origen. Una respuesta perdida puede volver a reproducir la misma página; datos modificados, una cadena rota o una identidad en conflicto hacen fallar la transacción. Una importación parcial permanece explícitamente parcial. La ingesta normal, los medidores en vivo, los contadores de origen y la propiedad de las aplicaciones no se ven afectados.

Inspeccione la cobertura con `omnitron node check <node>` o expanda **Historial previo a los recibos · cobertura y brechas** en los diagnósticos del nodo de la Console. Ambos leen el mismo DTO `history`: límites temporales de origen, filas comprobadas/esperadas, conteos presentes/restaurados, hora de verificación, precisión de marca de tiempo retenida y brechas explícitas. Una brecha recuperada muestra su explicación, hora de verificación e ID de fuente separado bajo `resolved`; las brechas sin resolver permanecen visibles. Un rango de origen verificado no certifica el historial anterior. Un número desconocido de filas faltantes sigue siendo desconocido; una cola vacía no puede convertirlo en cero.

Respete la política de retención configurada durante la reparación. La recuperación de métricas rechaza puntos más allá de su horizonte de historial. Los registros faltantes fuera del horizonte de registros seleccionado se cuentan como `expiredRows` y permanecen en los archivos de origen preservados; no se reinsertan solo para volver a ser purgados. Las pruebas de confirmación describen una auditoría en un momento determinado, no la retención permanente de cada carga útil. Las copias de seguridad de la base de datos pueden demostrar de forma independiente los UUID de registro existentes y su contenido completo sin crear una segunda copia en la tabla activa.

### Paquetes de nodo nativos reproducibles {#reproducible-native-node-bundles}

Prepare las actualizaciones nativas del daemon junto a la versión en ejecución. Un paquete que incluya `package-lock.json` se instala con `npm ci --omit=dev`; el instalador rechaza cualquier cambio en ese bloqueo antes de publicar el directorio candidato. Los paquetes anteriores sin un archivo de bloqueo conservan su ruta de instalación, pero las versiones de sus dependencias transitivas no quedan congeladas. Incluya y valide un bloqueo al preparar un despliegue repetible de flota.

La instalación y la activación están separadas. La instalación verifica el hash del archivo, instala en un directorio hermano limpio, ejecuta su CLI y registra el árbol de dependencias resultante. Reutilizar esa versión verifica su recibo de instalación completo. No repara una versión en ejecución en el sitio. Las dependencias nativas deben compilarse y probarse frente al sistema operativo, la arquitectura y el entorno de ejecución de Node del destino; un entorno de ejecución congelado de macOS no es un paquete para Linux.

Un daemon que aún es propietario de procesos de aplicación necesita un reinicio controlado para una actualización completa del nodo. Capture primero el inventario exacto de aplicaciones en ejecución y detenidas, la política de arranque del proyecto, la versión actual del framework, la unidad de servicio, el estado privado y la cola de replicación. Cada aplicación debe declarar si sus dependencias son independientes o proporcionar un contrato reversible de vinculación del framework. Verifique tanto la vinculación candidata como la restauración de la vinculación anterior en copias aisladas antes del mantenimiento. Preserve las versiones de las aplicaciones, las credenciales y los datos durante la reversión; nunca restaure una base de datos de replicación antigua sobre entradas recopiladas después de la copia de seguridad.

Antes de la activación, Omnitron lee las declaraciones de arranque en disco de las aplicaciones previamente en línea utilizando el lector aislado del candidato, el ejecutable Node de servicio, los argumentos de precarga, el directorio de trabajo y el entorno privado. Una lectura fallida rechaza la transición antes de detener cualquier proceso o revincular cualquier dependencia; tanto la CLI como la Console reciben el mismo fallo de actualización. El entorno permanece en el nodo y no se escribe en el inventario ni en los recibos de recuperación. Las rutas de arranque idénticas se comprueban una sola vez, las aplicaciones sin conexión no se importan y las aplicaciones clásicas siguen cubiertas por sus contratos de vinculación y salud. La lectura tiene un plazo límite total de dos minutos. Esto valida el cargador frente a las vinculaciones actuales de las aplicaciones; no sustituye la prueba de las vinculaciones candidatas en copias aisladas.

Una lectura de declaración no importa todos los módulos del trabajador. Antes de cambiar un entorno de ejecución de aplicación aislado o fijado, verifique su grafo físico completo de dependencias npm, así como los hashes de los paquetes y los complementos nativos. Una dependencia declarada como `process`, `buffer` o `events` es un paquete npm aunque Node tenga un módulo integrado con el mismo nombre; un manifiesto que sustituye el módulo integrado puede superar una comprobación de hash y fallar en una importación como `process/`. Conserve el verificador y la instantánea de dependencias de cada registro junto con sus artefactos y rechace las instantáneas incompletas antes de detener las aplicaciones.

Actualice un nodo a la vez. Verifique la salud, la autenticación RPC y el progreso de replicación de cada aplicación que estaba en ejecución previamente antes de pasar al siguiente nodo. Un daemon en ejecución por sí solo no satisface esta comprobación. El [flujo de trabajo de traspaso del backend](./backend-handoff.md) queda disponible únicamente después de una transición de propietario residente preparada por separado; una actualización normal de paquete no cambia silenciosamente la propiedad del proceso ni la cuenta del sistema.

### Actualizaciones graduales y reemplazo de base de datos {#rolling-upgrades-and-database-replacement}

Actualice el maestro y los nodos de forma independiente. Los nuevos maestros adjuntan un recibo versionado con `committedIds` y `discardedIds`; los nodos antiguos ignoran el campo adicional. Los nodos nuevos siguen aceptando confirmaciones antiguas, registrándolas como no verificadas. Un trabajador que solo envía mediante push a un receptor personalizado debe admitir pull autenticado antes de actualizar su controlador. Compruebe si hay un estado de malla reciente y un nuevo recibo antes de avanzar en el despliegue.

Los ID pendientes existentes permanecen sin cambios durante la migración de SQLite. Las entradas recién agregadas utilizan una época de búfer aleatoria persistente y una secuencia en la red. Por lo tanto, una nueva base de datos local no puede colisionar con los ID de la base de datos anterior en el libro mayor del maestro. Un recibo de otra época es rechazado. Restaurar una instantánea de base de datos no equivale a crear una nueva base de datos: restaure todo su estado de forma conjunta y coordine la reproducción con el maestro. No copie tablas ni restablezca secuencias manualmente.

La evidencia de SQLite utiliza el ejecutor público de migraciones de Omnitron, respaldado por Titan y Kysera. Los cambios de esquema y el historial de migraciones se confirman juntos. La migración es aditiva y no tiene una reversión automática destructiva. Los maestros más antiguos pueden confirmar nuevos lotes de nodos, pero sus recibos permanecen sin verificar. Una vez que un nodo comienza a emitir ID calificados por época, degradar su binario requiere un plan de compatibilidad explícito: un productor anterior volvería a los ID numéricos y podría reenviar una entrada pendiente bajo una clave de libro mayor diferente. Las comprobaciones de compatibilidad del backend cubren tanto los registros de migración del maestro como los del nodo local. La migración del maestro `014_replication_receipts` marca los resultados históricos como no verificados porque los descartes anteriores no pueden inferirse de forma confiable. El libro mayor de deduplicación tiene una ventana de retención; no es un archivo ilimitado de entrega exactamente una vez.

## Entregar una actualización del sistema Linux {#linux-system-delivery}

Un host Linux registrado puede recibir un operador calificado y un plan de host
mientras sus servicios actuales siguen ejecutándose. Trata la entrega y la activación como
aprobaciones separadas. Usa una cuenta de administrador y conserva los ID de bandeja
de entrada, los resúmenes del manifiesto y las revisiones originales de cada host.

| Etapa | Comando | Evidencia a conservar |
| --- | --- | --- |
| Identificar el host | `omnitron fleet rollout delivery-recipient <node>` | Registro administrativo fijado. Esto lee el registro del controlador sin contactar al nodo. |
| Admitir el archivo del receptor | `omnitron fleet rollout import-receiver-catalog <directory>` | Revisión del catálogo local del archivo original y prueba de calificación independiente. |
| Vincular el receptor | `omnitron fleet rollout import-receiver <binding>` | ID de bandeja de entrada local y manifiesto para el destinatario seleccionado. |
| Instalar el receptor | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` devuelve un resumen. `install` e `inspect` requieren ese resumen y el manifiesto original. La instalación deja sin cambios la selección de entorno de ejecución. |
| Importar un operador o plan | `omnitron fleet rollout delivery-import <binding>` | Una bandeja de entrada local y un manifiesto separados para cada entrega. |
| Entregar las entradas | `omnitron fleet rollout delivery <operation> <inboxId>` | Conserva el resumen del destinatario de `review`. Úsalo para `operator` o `plan` y para `inbox-status` o `inspect` posteriores. |
| Revisar el cambio | `omnitron fleet rollout system-transition prepare <inboxId>` | Usa la bandeja de entrada del **plan**, su manifiesto, la revisión del destinatario y la revisión de selección nativa. Verifica los stacks devueltos y los recuentos de aplicaciones y contenedores antes de aprobar. |
| Observar un cambio directo | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|observe-external\|status` | Inspecciona las vistas previas de entorno de ejecución conservadas, reanuda la observación tras una pérdida de SSH o del controlador, o concilia una instalación directa completada de forma independiente en un plan schema-5 no intentado (`observe-external --review <sha256>` usando el resumen del recibo aceptado `runtime update status --journal` del host) sin detener cargas de trabajo ni reproducir `apply`. |
| Par de gestor de usuario Linux | `omnitron fleet rollout user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Coloca un archivo de operador de gestor de usuario calificado (`xec host-operator --user-pair`), observa y entrega un plan `userDeploymentPolicy` schema-1, y ejecuta u observa el comando de par de usuario residente aprobado (`xec update deploy <policy>` con `kind: 'user'`). |

Estos son nombres de comandos. Usa `--help` en la CLI fijada para ver las entradas requeridas.
Solo `apply` de la transición puede solicitar el cambio revisado. Tanto `apply`
como `recover` requieren el resumen de preparación original en `--review`, además
del resumen del destinatario en `--recipient-review`.

Para el reemplazo directo en frío A→C desatendido de los tres roles en systemd de Linux
(incluido systemd 249, usando argumentos literales de `systemd-run`), usa
`xec update deploy <policy>` o `xec update host-auto <policy>` cuando el candidato C
anuncia `directPairRestartProtocol: 1` (calificado en Node `22.23.4` o `24.10.0`
con dos recibos de compilación nativa consecutivos `[A, C]`, ensayando la reversión automática
después de 3 comprobaciones no saludables durante al menos 30s). Para hosts con gestor de usuario de Linux
(`kind: 'user'`), `xec host-operator <commit> ... --user-pair` registra el
archivo de operador de gestor de usuario verificado en `$OMNITRON_HOME/user-pair-operators/<review>`,
y `xec update deploy <policy>` dirige la preparación del backend de revisión única,
la retención/verificación/liberación de la puerta de enlace (`omnitron stack maintenance --user-hold <hex>`),
y el traspaso del par de usuario residente (donde `verifyManagedBoot` vuelve a comprobar los recibos
instalados, los ejecutables, la infraestructura y los árboles de lanzamiento a través de reinicios
residentes). Usa `xec update fetch <commit> ... --baseline-catalog <file>` para
separar las descargas de archivos de los bloqueos de lectura frente a un `NATIVE.json` revisado,
`xec update supersede-deploy <node-id> <request-id> --accepted <file>` para retirar
una entrada `pending: 'prepare'` obsoleta en el diario local después de una instalación directa
aceptada (nunca en un apply incierto), y `xec host-client` para generar un lanzador `0700`
que descarta los privilegios de root mediante `runuser` para la CLI seleccionada de la cuenta de servicio.

**Si se pierde una respuesta**, conserva la misma bandeja de entrada. Para una instalación de receptor, usa
`receiver inspect`. Para una entrega pasiva, compara `delivery inbox-status`
con `delivery inspect`. Para una transición, verifica `system-transition status` /
`observe` y los recibos originales de la instancia y del
operador antes de considerar la recuperación. Enviar otra solicitud de apply
puede interrumpir un cambio que ya está en curso.

### Dónde toma el control el host {#linux-host-operations}

En el destinatario, `omnitron service system-delivery` comprueba el endpoint
inscrito, la cuenta y la instancia física antes de recibir archivos.
`omnitron service system-preview` lee ambas vistas previas de entorno de ejecución conservadas bajo la
cuenta de servicio, y `omnitron service system-transition` (`prepare`, `apply`, `recover`,
`observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`,
`verify-forward`) supervisa una transición revisada de par systemd. Para hosts
con gestor de usuario de Linux, `omnitron service user-operator`, `user-pair-prepare`,
`user-pair-import`, `user-pair` (`execute`, `observe`) y el trabajador oculto
`omnitron service user-pair-maintenance` gestionan la colocación del operador en arrendamiento, la vinculación del plan,
las retenciones de puerta de enlace y la ejecución de un solo uso. La conciliación del lado del host puede inspeccionar una operación interrumpida.
El arranque hacia adelante tras un reemplazo externo requiere un resumen `review-forward`
separado. `omnitron service system-transition-worker` es un trabajador oculto
iniciado por la maquinaria de transición. No lo invoques manualmente.

Consulta la [guía de actualización de hosts 0.4.47](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/HOST-UPGRADES.md),
la [guía de despliegue](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/DEPLOYMENT.md) y la
[guía de capacidad del clúster](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/CLUSTER-CAPACITY.md)
para ver las entradas de calificación, las condiciones de admisión, las políticas de capacidad de réplicas y los procedimientos de recuperación.

### Capacidad del clúster y admisión progresiva {#cluster-capacity-and-rolling-admission}

Declara `capacity` opcional (`StackCapacity`) en un stack en `omnitron.config.ts` para
calcular las réplicas requeridas (`serving + reserveNodes` a partir de conexiones pico, solicitudes
pico por segundo y margen) y un costo mínimo de host opcional. Los despliegues progresivos
del clúster se pausan automáticamente si quedan menos de `required - 1` otros hosts listos
(con observaciones de antigüedad `<= 30s`), priorizan al propietario de la migración seguido de
ranuras vacías o detenidas confirmadas, y fijan la asignación de base de datos Redis a nivel de stack antes
de la selección por nodo. Inspecciona y prepara adiciones con
`omnitron topology capacity <project> <stack> [--draft]`.

## Patrones multirregión {#multi-region-patterns}

Usa un ID de clúster y una base de datos de autoridad distintos por cada región independiente. Un
único plano de control entre regiones requiere que cada participante alcance el mismo
primario escribible dentro de su presupuesto de arrendamiento. Los nodos administrados de forma independiente pueden
usar el inventario de flota y la replicación sin inscribirse en un clúster.

## Pérdida de conectividad y conmutación por error de la base de datos {#connectivity-loss-and-database-failover}

Un controlador particionado pierde su autoridad utilizable cuando falla la renovación o
vence el plazo local. Un trabajador que no puede leer el primario autoritativo
rechaza un nuevo efecto de detención. Una réplica en espera legible no puede autorizar una detención.
Después de una recuperación de la base de datos, compara el historial de arrendamientos restaurado con las épocas
aceptadas por los destinatarios. Una época anterior o una encarnación en conflicto en la misma
época requiere conciliación. Mantén a los propietarios de aplicaciones existentes e inspecciona
los recibos de los nodos antes de reintentar una operación parcial.

## Operaciones {#operations}

| Objetivo | Comando |
| ---- | ------- |
| Comprobar el estado del clúster | `omnitron cluster status` |
| Liberar el liderazgo actual (administrador) | `omnitron cluster step-down` |
| Registrar un nodo | `omnitron node add --name N --host H ...` |
| Comprobar todos los nodos | `omnitron node check` |
| Listar miembros de la flota y retenciones | `omnitron fleet list` |
| Establecer una retención de ubicación (drenaje) | `omnitron fleet drain <member-id> [--apply]` |
| Reanudar un miembro drenado | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| Liberar un miembro drenado sin conexión (admin) | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| Conectividad por nodo | `omnitron node check <id>` |
| Simulacro de entrega de alertas | `omnitron node alert-drill <node> [--reconnect]` |
| Conciliar métricas de trabajador | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Estado de la flota | `omnitron fleet status` |
| Salud de la flota | `omnitron fleet health` |
| Métricas de la flota | `omnitron fleet metrics` |

## Antipatrones {#anti-patterns}

- **Tratar a un líder observado como autorización para un efecto posterior.** Exige
  una época actual en la transacción de base de datos o en el destinatario remoto.
- **Bases de datos independientes para controladores en un mismo espacio de nombres de coordinación.** Todos
  los contendientes deben usar una única autoridad escribible cuya recuperación preserve las épocas.
- **Mezclar votación entre pares heredada con arrendamientos de PostgreSQL.** Realiza la transición de todos los participantes
  habilitados mediante un plan revisado antes de admitir trabajo coordinado.
- **Eliminar filas de arrendamiento expiradas.** Esto reinicia las épocas de aislamiento (fencing); libera la propiedad
  sin eliminar su historial.
- **Esperas ilimitadas de pool o bloqueo.** Configura plazos finitos de adquisición del pool;
  las operaciones de arrendamiento ya acotan las sentencias SQL y las esperas de bloqueo.
- **Tratar a `OmnitronSync` como RPC de baja latencia.** Es replicación
  por lotes con una cadencia nominal de extracción del maestro de 15 s. Para coordinación
  entre daemons en tiempo real, usa RPC directo al servicio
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
