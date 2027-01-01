---
sidebar_position: 9
id: "es/omnitron/cluster"
slug: "/es/docs/omnitron/cluster"
title: "Clúster + Flota"
description: "Omnitron multinodo — elección de líder, replicación de estado y operaciones de flota."
locale: "es"
canonicalId: "omnitron/cluster"
canonicalSha256: "f98991fae5b2aa71"
---

# Clúster + flota {#cluster-fleet}

Cuando ejecutas Omnitron en más de un nodo, dos subsistemas los
coordinan: **clúster** (elección de líder, consistencia del plano de
control) y **flota** (inventario de nodos, consultas entre nodos).

Esta página cubre ambos. Los operadores de un solo nodo pueden omitirla —
nada de esto se ejecuta sin `cluster.enabled: true` ni nodos de flota
registrados.

Verificado con `apps/omnitron/src/cluster/` y
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Para una introducción visual a la terminología de propietario, guardián,
topología de nodos y Console, comienza con [la guía de arquitectura](./architecture.md).

## Dos roles, dos capas {#two-roles-two-layers}

| Capa | Concepto | ID de servicio |
| ----- | ------- | ---------- |
| Clúster | Líder / seguidor entre un conjunto reducido de daemons | `OmnitronCluster` |
| Flota | Inventario de nodos, operaciones de flota entre nodos | `OmnitronFleet`, `OmnitronNodes` |
| Sincronización de estado | Replicación por lotes de daemon a daemon | `OmnitronSync` |

Un daemon con `role: master` es el plano de control. Un daemon con
`role: slave` se ejecuta de forma autónoma y se sincroniza con el maestro mediante
`OmnitronSync`. La coordinación de clúster opcional observa al titular actual de la concesión en base de datos mediante
`OmnitronCluster`; no transfiere automáticamente la propiedad de las aplicaciones.

## Cuándo usar cada opción {#when-to-use-what}

| Configuración | Uso |
| ----- | --- |
| Máquina única, sin necesidad de HA | Ninguno — `role: master` predeterminado, sin clúster |
| Múltiples máquinas, sin concepto de líder (cada daemon independiente) | Flota — registrar nodos y consultar entre ellos |
| Múltiples controladores que requieren una observación de autoridad compartida | Coordinación opcional mediante concesión de PostgreSQL; los efectos externos siguen requiriendo aislamiento del destinatario |
| Multirregión con nodos perimetrales autónomos que se sincronizan con un maestro central | Flota + patrón de roles maestro-esclavo (no requiere clúster) |

## Coordinación con autoridad en PostgreSQL {#postgresql-authoritative-coordination}

`LeaderElection` ahora utiliza el proveedor opcional
`@omnitron-dev/titan-database/coordination`. Una fila en
`titan_database_leases` registra la identidad del controlador, una nueva encarnación por
cada ciclo de vida del proceso, una época decimal duradera y el vencimiento medido por PostgreSQL.
La migración `016_cluster_lease` crea esta tabla a través de la fachada de migraciones de Omnitron.
El proveedor no crea tablas durante el arranque.

Esto reemplaza la implementación anterior de elección entre pares. `requestVote` y
`leaderHeartbeat` ya no son métodos RPC. Un llamador remoto no puede anunciarse
como líder, cambiar un término ni suprimir elecciones. Todos los métodos RPC restantes del clúster
requieren autoridad autenticada.

La adquisición y la renovación realizan commit de forma síncrona. Los contendientes se serializan a través de la
misma fila de base de datos; liberar una concesión conserva la época en lugar de eliminarla.
Un nuevo propietario recibe una época superior. Una concesión expirada no puede renovarse, y un propietario
anterior no puede liberar la concesión de su sucesor. Las cadenas decimales preservan épocas por encima
del rango seguro de enteros de JavaScript.

PostgreSQL proporciona [inserción consciente de conflictos](https://www.postgresql.org/docs/current/sql-insert.html),
[bloqueo de filas](https://www.postgresql.org/docs/current/explicit-locking.html) y
[el reloj de la base de datos](https://www.postgresql.org/docs/current/functions-datetime.html).
Todos los contendientes deben usar la misma base de datos con permiso de escritura. Su política de recuperación/conmutación por error
debe preservar las épocas confirmadas. Se trata de coordinación respaldada por base de datos, no de un
cuórum Raft independiente ni de un registro replicado de comandos de Omnitron.

### Autoridad y aislamiento de efectos {#authority-and-effect-fencing}

Un worker admite la detención de un stack gestionado únicamente tras verificar la firma Ed25519
del controlador y leer la concesión actual en el primario escribible de PostgreSQL. El
plan firmado vincula el clúster y el nodo inscritos, el proyecto y stack de origen, la revisión del
propietario, las generaciones de aplicación, los ID de contenedor inmutables y el vencimiento. El worker
recuerda la época aceptada más alta en su estado duradero. Vuelve a comprobar la autoridad
entre el apagado de la aplicación, la retirada de infraestructura y la eliminación de contenedores.
Una concesión perdida puede dejar una detención parcial. Inspecciona el resultado por nodo y obtén un nuevo
plan del líder actual antes de continuar. El trabajo admitido antes de una transferencia puede
finalizar. Un nodo inalcanzable permanece sin confirmar.

Usa `PostgresLeaseStore.withLease` para efectos dentro de la misma transacción de PostgreSQL.
El protocolo del destinatario soporta `stack.stop` y `stack.resume-installed`.
La recuperación vincula la última detención del nodo, las generaciones de aplicación, la versión retenida, la configuración de
lanzamiento y la ubicación a una nueva operación firmada. Cada nodo verifica la concesión
activa antes de abrir su propietario y antes de despachar cada lanzamiento. Un lanzamiento ya
admitido puede completarse durante una transferencia de liderazgo. Los lanzamientos posteriores requieren autoridad
vigente. Un plan de recuperación tiene una ventana de admisión de cinco minutos. Los nuevos despliegues y el aprovisionamiento de infraestructura necesitan adaptadores de destinatario
separados. Consulta [Reanudar aplicaciones instaladas](./projects.md#resume-installed-applications). La conmutación por error con estado necesita además
una barrera aplicada por el servicio de datos. Consulta las [puertas de entrega](./release-readiness.md).

El controlador acota la vigencia local desde **antes** de su solicitud a la base de datos, utilizando
tiempo monotónico y una guarda de vencimiento basada en reloj de pared frente a suspensiones del host. Una respuesta tardía
no puede iniciar un nuevo ciclo de vida completo. Un fallo de la base de datos, una renovación perdida o una confirmación
expirada convierten al controlador en seguidor. Las solicitudes pendientes no pueden reactivarlo
tras el apagado ni tras una renuncia solicitada por un operador.

### Inscribir un controlador o worker {#enroll-a-controller-or-worker}

Aplica la migración `016_cluster_lease` de Omnitron en la base de datos de autoridad compartida.
Configura el entorno del servicio daemon con `OMNITRON_CLUSTER_DATABASE_URL`.
Otorga a los controladores `SELECT`, `INSERT` y `UPDATE` sobre `titan_database_leases`.
Los workers solo requieren `SELECT`. Las conexiones remotas requieren `sslmode=verify-full`.
Utiliza una política de conmutación por error de base de datos que preserve las escrituras de concesión confirmadas.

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

Los dos campos de temporización son opcionales. Cada concesión debe cubrir al menos tres intervalos de
latido (heartbeat). Los controladores también necesitan una identidad local de flota para la elección. La inscripción
duradera de un worker rechaza una configuración faltante o una identidad diferente al reiniciar.
Las flotas ordinarias de un solo controlador pueden usar el modo deshabilitado predeterminado.

## Servicio RPC `OmnitronCluster` {#omnitroncluster-rpc-service}

| Método | Autorización | Efecto |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin o servicio de plano de control | Coordinación, motivo de autoridad, época, líder observado y vigencia de la concesión |
| `stepDown()` | administrador | Degradarse localmente, liberar esta época y esperar un intervalo de concesión antes de volver a competir |
| `isLeader()` | viewer/operator/admin o servicio de plano de control | Si este controlador posee actualmente una concesión vigente confirmada |

```bash
omnitron cluster status
omnitron cluster step-down
```

El estado incluye `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` y
las operaciones de destinatario soportadas por este backend en `fencedOperations`.
Usa `omnitron --json cluster status` en automatización. `participant` distingue entre un
controlador, un worker inscrito y un daemon independiente. Los workers informan su identidad
inscrita. Un par heredado sin el servicio de diagnósticos devuelve participación desconocida
y un código de salida distinto de cero en la CLI. La comprobación previa de recuperación verifica por separado
las capacidades del propietario del proceso y la evidencia retenida.
`term` es una cadena decimal de época, o `null` cuando no se ha observado autoridad.
Una observación expirada no tiene `leaderId`. El antiguo campo `votedFor` se ha eliminado.
La CLI informa la misma autoridad y los mismos motivos devueltos al diagnóstico de nodos de Console.

Si no se puede confirmar la liberación de una concesión, la renuncia informa un fallo; el controlador
local permanece degradado y la concesión en base de datos expira normalmente. Nunca
afirma que otro controlador ya haya asumido el mando. El apagado del proceso también
invalida los resultados pendientes de adquisición/renovación antes de liberar la autoridad.

### Límite de actualización {#upgrade-boundary}

Prepara la expansión aditiva del esquema y conserva un artefacto de reversión verificado
antes de reemplazar un backend. Los procesos maestro/esclavo existentes no necesitan tener habilitada
la coordinación de clúster. No mezcles controladores heredados de elección entre pares y controladores
por concesión en un plano de control habilitado: deshabilita la elección heredada en todos
sus participantes antes de admitir el nuevo modo de coordinación. Este cambio por sí solo
no transfiere cargas de trabajo en ejecución ni garantiza la seguridad de una conmutación por error con estado.

## Sincronización de configuración — `ConfigSyncService` {#config-sync--configsyncservice}

El daemon crea un rastreador de hashes de configuración cuando el arranque del clúster tiene éxito en un controlador.
El rastreador expone utilidades de comparación y sincronización. La distribución automática
de archivos de ecosistema entre controladores no está integrada en el arranque del daemon. Aprovisiona
las declaraciones revisadas en cada controlador de forma independiente.

## Servicio RPC `OmnitronFleet` — inventario de nodos {#omnitronfleet-rpc-service--node-inventory}

Distinto de los clústeres. Una flota es cualquier conjunto de nodos registrados;
no necesitan elección de líder.

| Método | Autorización | Efecto |
| ------ | ---- | ------ |
| `listNodes()` | viewer | Todos los nodos de flota registrados |
| `getNode({nodeId})` | viewer | Un nodo por ID |
| `getSummary()` | viewer | Salud agregada y recuentos |
| `registerNode(registration)` | operator | Añadir un nodo a la flota |
| `removeNode({nodeId})` | operator | Eliminar |
| `setRole({nodeId, role})` | operator | Promover / degradar |
| `drainNode({nodeId})` | operator | Establecer una retención de ubicación en el endpoint (`{ success, drainRevision }`); los procesos en ejecución permanecen activos |
| `resumeNode({nodeId, drainRevision})` | operator | Borrar la retención de ubicación cuando el latido (heartbeat) del nodo es reciente (`<= 30s`) y `drainRevision` coincide |
| `releaseOfflineNode({nodeId, drainRevision})` | admin | Borrar la retención de ubicación en un nodo sin conexión y marcarlo como sin conexión |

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

`FleetSummary` también informa `drainingNodes` junto con los recuentos en línea/sin conexión. El drenado (draining) establece una retención de admisión sobre ese endpoint exacto (`host` sin distinguir mayúsculas/minúsculas + `port`), de modo que las nuevas ubicaciones lo omiten mientras las cargas de trabajo en ejecución permanecen en línea hasta que se migran o detienen explícitamente.

### Actividad de la flota {#fleet-liveness}

El planificador maestro actualiza su propia fila registrada según el intervalo de comprobación de salud configurado. La salud y la conectividad remotas provienen de comprobaciones contra nodos registrados y de observaciones autenticadas de la malla. Un llamador no puede actualizar la actividad de un nodo arbitrario proporcionando su ID.

El umbral de detección de desconexión de la flota está determinado por
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`
(`90_000 ms` de forma predeterminada).

## `OmnitronNodes` — gestión extendida de nodos {#omnitronnodes--extended-node-management}

El servicio de flota mantiene el registro en vivo; `OmnitronNodes` mantiene
el **inventario registrado** (nodos declarados, credenciales SSH,
historial de salud). Se solapan, pero cumplen propósitos diferentes.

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

### Barras de disponibilidad {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` devuelve
el historial de salud agrupado en segmentos de tiempo. La aplicación web lo utiliza
para las barras de disponibilidad verde/amarillo/rojo.

| Parámetro | Predeterminado (método RPC) |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 min por segmento) |

Cada segmento informa el tiempo de actividad de ping / omnitron como un porcentaje de `0.0–1.0`.
(El worker de monitorización de salud del daemon conserva una ventana de
retención más larga — `retentionDays: 90`, `uptimeIntervalMs:
86_400_000` — pero esos valores rigen el almacenamiento de comprobaciones, no la
ventana predeterminada de este método).

## Sincronización de estado — servicio `OmnitronSync` {#state-sync--omnitronsync-service}

El mecanismo de replicación maestro-esclavo. Los esclavos recopilan localmente
métricas, registros, trazas y eventos de alerta. El maestro extrae lotes a través de la
conexión Netron autenticada cada 15 segundos, los ingiere y luego confirma
los IDs aceptados, duplicados o descartados explícitamente. Las entradas fallidas permanecen pendientes.

| Método | Efecto |
| ------ | ------ |
| `drainBuffer({limit?})` | Lado del esclavo: extraer datos pendientes sin esperar a la sincronización periódica |
| `ackDrained({ids, receipt?})` | Liberar IDs atómicamente y registrar su resultado confirmado, descartado o no verificado |
| `getSyncStatus()` | Bytes/antigüedad medidos de la cola, historial de recibos duraderos, progreso contiguo y pérdidas registradas |

Para el historial retenido, utilice `readUnverifiedMetrics` y `acknowledgeReconciliation`
mediante la [reconciliación del controlador](#reconcile-historical-metric-receipts).
Los métodos solo para máquina `issueAlertDrill` e `inspectAlertDrill` proporcionan el
lado del worker del [simulacro de entrega de alertas](./observability.md#alert-drill).

### Credenciales de conexión {#connection-credentials}

Para los nodos registrados, el controlador siempre abre un túnel SSH de Xec hacia el daemon y presenta su token portador únicamente al listener de loopback numérico. Un puerto TCP público alcanzable por sí solo permite una sonda de actividad. El marcador de malla integrado emite una credencial `service_role` de cinco minutos para cada nodo. Renueva esa credencial en el mismo par Netron 30 segundos antes de su expiración, fusionando las llamadas concurrentes y las lecturas de heartbeat. El túnel SSH y las operaciones en ejecución permanecen activos. El nodo comprueba de forma independiente la identidad firmada y su expiración en cada invocación.

La renovación de credenciales tiene un plazo límite de diez segundos. Si falla, se impide el despacho de la operación en espera y se reconecta con una credencial nueva; no vuelve a ejecutar una mutación de aplicación. Una firma rechazada borra el secreto de firma del nodo en caché, mientras que un tiempo de espera agotado de transporte no asume que el secreto sea incorrecto. El estado de la malla expone `credentialExpiresAt`, `credentialRefreshedAt` y `lastCredentialError`, sin material de credenciales. La CLI y la Console distinguen una identidad expirada de una conexión autenticada saludable.

Actualice el maestro antes que los nodos al introducir la expiración de tokens por llamada: los maestros anteriores no pueden renovar la identidad de un par admitido. Un marcador personalizado puede proporcionar `refreshCredential` y `expiresAt`; las credenciales no renovables requieren una nueva conexión tras expirar. Una conexión simple sin autenticar puede sondear la actividad pero no puede replicar.

La autenticación de la malla requiere que el daemon remoto confirme un principal `service_role` con expiración finita. Un ping demuestra alcanzabilidad. Leer una versión de lanzamiento para admisión, sondear una bandeja de salida y emitir comandos requieren todos el par autenticado. Múltiples IDs de nodo registrados que apunten a la misma dirección de daemon dejan esa dirección no disponible para control hasta que el registro sea inequívoco.

Los despliegues de stacks utilizan el mismo host de daemon registrado, puerto e ID de nodo opcional que la malla. Un fallo del registro o del almacén de confianza detiene el despliegue antes del despacho por SSH.

Para el arranque inicial por SSH, compare la huella digital observada del host con una copia de confianza independiente antes de aprobarla. La automatización utiliza el pin registrado para el host, puerto SSH y usuario exactos. Sin un pin, Xec requiere una entrada coincidente existente en el archivo `known_hosts` de la cuenta del controlador. Una máquina nueva necesita una decisión explícita de confianza antes de poder recibir credenciales. [Inspeccione y apruebe una clave de host.](./terminal.md#verify-the-host-before-connecting)

### Configuración de sincronización — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

Diseñado para replicación con **consistencia eventual**:
- Los esclavos almacenan en búfer las categorías de datos habilitadas en SQLite local con WAL y `synchronous=FULL`. El presupuesto de bytes configurado puede desalojar las entradas más antiguas no entregadas; estas pérdidas quedan registradas.
- La extracción del maestro se reanuda tras una reconexión autenticada; las entradas fallidas permanecen en el búfer.
- El reintento de conexión utiliza retroceso exponencial; los procesos de aplicación continúan de forma independiente.
- Lotes idempotentes — seguros para reintentar.
- Resolución de conflictos: la marca de tiempo del maestro prevalece para la configuración; los datos del esclavo
  son solo de adición.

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

Si el maestro está fuera de línea, las aplicaciones esclavas continúan de forma independiente. La replicación
retiene los datos hasta el presupuesto de búfer configurado. Cuando el maestro vuelve, los datos
pendientes se drenan en los barridos posteriores; el estado también conserva evidencia de cualquier pérdida.

### Lectura independiente de conexión, cola pendiente y entrega {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` y los detalles del nodo en Console utilizan la misma interpretación
mediante el punto de entrada apto para navegador `@omnitron-dev/omnitron/sync-reading`:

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

Un canal RPC conectado demuestra alcanzabilidad, no replicación. Se requiere un estado
reciente antes de que el maestro informe progreso. Una cola vacía está drenada; una
confirmación reciente con una cola joven está al día. Los datos pendientes antiguos se están poniendo al día,
y una cola sin una confirmación reciente está atrasada. Las duraciones se miden
en el nodo de origen para que la desincronización de reloj del host no invente latencia.

Los nodos nuevos informan bytes exactos de carga útil UTF-8. `bufferSize` cubre las cargas útiles pendientes;
`retainedBufferSize` también incluye entradas liberadas en espera de retención. Ninguno
es el tamaño en el sistema de archivos de SQLite, sus índices o WAL. Un singleton mantenido por
disparadores transaccionales más búsquedas indexadas proporciona el estado sin escanear toda
la cola en cada sondeo. Los esquemas heredados utilizan una alternativa medida.

El objeto opcional `evidence` sobrevive al reemplazo del daemon y a la retención normal:

| Campo | Significado |
| ----- | ----------- |
| `epoch`, `since`, `firstTrackedId` | Alcance del historial registrado; no se infiere ninguna garantía para datos anteriores |
| `producedThrough` | Secuencia local más alta generada en este búfer |
| `releasedThrough` | Secuencia contigua que ya no está pendiente; puede incluir descartes o desalojos |
| `committedThrough` | Recibos duraderos de carga útil contiguos desde `firstTrackedId`; se detiene en una entrada pendiente, no verificada o perdida |
| `committedRows` | Entradas confirmadas por una confirmación inicial en base de datos o una reconciliación posterior vinculada a la carga útil |
| `discardedRows` | Entradas rechazadas permanentemente y liberadas tras registrar el rechazo |
| `unverifiedRows` | Entradas liberadas sin prueba duradera de carga útil |
| `evictedRows` | Entradas no entregadas eliminadas por los límites locales del búfer |
| `lastCommittedAt`, `lastLossAt` | Marcas de tiempo persistidas para confirmaciones validadas y pérdidas conocidas |
| `reconciliation` | `verifiedRows`, `restoredRows`, `lastReconciledAt` posteriores y alcance de la prueba (`master` o `source`) |

Un recuento de `unverifiedRows` igual a cero cubre este epoch registrado desde `firstTrackedId`.
Las filas en búfer más antiguas pueden tener `syncOutcome = NULL` porque su receptor es anterior
a la contabilidad de recibos. Esa ausencia no establece persistencia ni pérdida;
están fuera de esta frontera de reconciliación y no se certifican silenciosamente.

Estos campos de secuencia son cadenas de texto, preservando la precisión entera. La frontera
anterior a la primera entrada rastreada significa que aún no se ha demostrado ningún recibo contiguo.
Los contadores aplican al epoch de seguimiento indicado. Las pérdidas permanecen visibles incluso cuando la
cola se vacía; un reinicio o una pasada de retención no debe borrarlas.

El maestro persiste el resultado de cada recibo en la misma transacción que sus datos.
Una respuesta perdida y un lote repetido conservan ese resultado: un descarte previo nunca
se convierte en un duplicado confirmado. Si falla el registro de un descarte, el origen mantiene
esa entrada pendiente. A partir de la migración `015_persistent_metrics`, las métricas se
escriben mediante el adaptador PostgreSQL de Titan en esa misma transacción. Por lo tanto, los recibos
exitosos demuestran que tanto la carga útil como su entrada en el libro mayor se confirmaron. Se preservan la
marca de tiempo de medición original y el nodo de origen autenticado.

En los daemons esclavos actualizados, el adaptador SQLite de Titan escribe el historial de gráficos y la
bandeja de salida de replicación en una sola transacción. Una escritura fallida en la bandeja de salida revierte ambos;
los reintentos con los mismos IDs de muestra no encolan duplicados. Esto reemplaza la
marca de agua de sondeo que podía omitir muestras retrasadas. La retención de gráficos nunca elimina
entradas de la bandeja de salida no entregadas.

Las `unverifiedRows` históricas no se promueven automáticamente mediante una actualización. Un destino
en memoria anterior puede haber recibido valores sin persistir sus muestras
originales. Los nodos más antiguos pueden recibir nuevos recibos duraderos de inmediato, pero necesitan su
propia actualización de backend para obtener la bandeja de salida local atómica. Los límites del búfer y los contadores de pérdida conocidos continúan aplicándose; consulte [diagnósticos de persistencia de métricas](./observability.md#metric-persistence-and-confirmation).

### Reconciliación de recibos históricos de métricas {#reconcile-historical-metric-receipts}

Utilice `omnitron --json node reconcile <node>` para inspeccionar entradas de métricas retenidas y liberadas.
Agregue `--restore` cuando se pretenda reparar el historial identificado.
Las páginas están acotadas por entradas y bytes, fijan el epoch/frontera de origen y devuelven
un cursor de conjunto de claves. La recopilación normal y la replicación continúan de forma independiente.

Una muestra coincide únicamente cuando coinciden su nombre de métrica, aplicación, nodo de origen, etiquetas,
marca de tiempo original y valor. Los gráficos remuestreados no son muestras de origen exactas.
Reutilizar una identidad con contenido diferente hace fallar la transacción. El historial faltante
se restaura utilizando la misma identidad de muestra estable y el adaptador PostgreSQL de Titan que la
ingesta normal. Restaurar un punto antiguo no reemplaza el último valor del indicador (gauge).

El diario `sync_reconciliations` del maestro registra una nueva prueba `present` o `restored`,
hash de carga útil, identidad de muestra, epoch de origen, resultado original del libro mayor,
ID de recibo y hora de verificación. Las muestras restauradas, pruebas y contadores de resumen
se confirman juntos. Se preserva la afirmación `sync_ingested` original: una reparación hoy
no demuestra que el receptor heredado confirmara los datos en su entrega original.

En el origen, la prueba debe coincidir con la carga útil inmutable aún retenida y el epoch.
Su diario, la disminución de `unverifiedRows` y el aumento de `committedRows`
se confirman en una única transacción SQLite WAL/FULL. La confirmación reserva el
escritor de SQLite antes de leer la instantánea de origen, de modo que la ingesta en vivo concurrente
no pueda invalidar una promoción diferida de lectura a escritura. El `syncOutcome` original y `syncedAt`
permanecen sin cambios. Las páginas repetidas y las respuestas perdidas no pueden contar ni restaurar una entrada
dos veces. Reintente el mismo cursor tras un fallo; no se necesita reiniciar la cola ni restaurar la base de
datos. Otras categorías, cargas útiles podadas, entradas rechazadas, contenido en conflicto
y otro epoch no pueden certificarse por esta ruta de recuperación de métricas.

El diario opcional tiene su propio historial `sync_reconciliation_migrations` con suma de verificación,
utilizando el ejecutor de migraciones público de Omnitron a través de Titan/Kysera. Agrega
dos tablas y deja el registro principal sin cambios. Un worker revisado compilado con el
mismo código puede reconciliar un nodo antiguo junto a su daemon en ejecución, sin
cambiar la propiedad de la aplicación ni las unidades de servicio. Fije y verifique el worker, utilice
las dependencias nativas existentes del nodo y pruebe primero a reabrir su base de datos con el
entorno de ejecución anterior. La CLI normal utiliza RPC y nunca instala un worker implícitamente.

La restauración respeta `monitoring.metrics.historyMaxAge`; los datos ya confirmados que falten
después de la retención no se resucitan silenciosamente. Una prueba registra una confirmación pasada, no
retención indefinida de carga útil ni disponibilidad de réplica/copia de seguridad. Los diarios de prueba retienen
hashes e identidades independientemente de la retención de gráficos y cola, sin cargas útiles
completas. Mientras permanezca cualquier brecha histórica sin resolver o pérdida registrada, la
frontera contigua es conservadora y puede permanecer en su límite anterior. Solo
avanza más allá de esa incertidumbre cuando todas las brechas se resuelven y no queda ninguna pérdida
conocida. La CLI y la Console distinguen los recuentos verificados/restaurados del historial sin resolver;
un diario de prueba ilegible permanece como un error de diagnóstico explícito.

### Historial previo a los acuses de entrega {#history-before-delivery-receipts}

Los datos anteriores a `firstTrackedId` no tienen una prueba original de entrega duradera. El comando ordinario `node reconcile` se mantiene deliberadamente dentro de la frontera rastreada. Una auditoría separada del historial retenido puede establecer qué existe ahora sin reescribir las afirmaciones originales ni retroceder esa frontera.

Use este orden al recuperar el historial heredado:

1. Conserve instantáneas consistentes de SQLite en sus nodos de origen antes de que la retención de la cola elimine más evidencia. Inventarie las instantáneas más antiguas y las copias de seguridad de PostgreSQL; excluya las bases de datos de validación y los registros sintéticos de pruebas de humo.
2. Verifique las identidades de origen superpuestas frente a su contenido completo. Una las instantáneas repetidas mediante la secuencia original del búfer o el UUID del registro. Registre los hashes de los archivos de origen, los límites exactos de tiempo, los recuentos de filas y cualquier rango de secuencia faltante.
3. Inspeccione páginas acotadas frente al destino. Una métrica debe coincidir con su nombre original, valor, marca de tiempo y etiquetas normalizadas. Un indicador remuestreado no es una medición original. Los registros antiguos de SQLite retenían milisegundos en lugar de su secuencia transmitida en microsegundos: compare con la precisión retenida, incluidos todos los campos estructurados y el número de registros iguales.
4. Restaure únicamente los registros elegibles faltantes. `reconcileHistoryPage` utiliza el adaptador de transacciones de PostgreSQL de Titan; las cargas útiles, las pruebas de página y los contadores de progreso se confirman juntos con configuraciones duraderas de PostgreSQL. Mantenga explícitos el transporte autenticado, el entorno de ejecución nativo y los presupuestos de memoria y página en el worker de mantenimiento revisado. El demonio nunca instala ni ejecuta uno de forma implícita.
5. Repita una comparación de contenido de solo lectura después de la recuperación. Conserve las instantáneas y el informe de auditoría, incluida cualquier limitación de rango o precisión sin resolver.

Los archivos sin procesar pueden aportar eventos adicionales ausentes de las instantáneas de la base de datos. Conserve los archivos originales en su host, incluido un rango fijo de bytes para los archivos activos. Importe únicamente registros con una marca de tiempo absoluta confiable y una identidad de evento inequívoca. Compruebe tanto el contenido estructurado completo como la hora y el mensaje del evento existente antes de insertar: una discrepancia en los metadatos es un caso explícito sin resolver, no un permiso para añadir un duplicado o sobrescribir la fila antigua. Mantenga archivadas las líneas sin fecha y los registros multilínea incompletos; un recuento físico de líneas no es un recuento de eventos perdidos.

Una colisión de tiempo y mensaje solo puede resolverse con evidencia adicional de identidad. Por ejemplo, dos registros de ciclo de vida adyacentes pueden nombrar valores diferentes de `workerId` en el mismo milisegundo. Compare las líneas originales, sus hashes y todos los campos almacenados antes de tratarlos como dos eventos. Un valor de metadatos diferente por sí solo no establece si falta el evento o si se transformó el mismo evento.

Registre una recuperación revisada como un nuevo `HistoryManifest` con `resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (de `historyGapDigest`), `evidenceDigest` y una `explanation` concisa. La referencia debe coincidir con un origen ya verificado en el mismo nodo y categoría, con un recuento positivo conocido de brechas igual al recuento esperado del nuevo origen. El manifiesto original y las pruebas de página permanecen sin cambios. Los recuentos desconocidos, las huellas digitales modificadas, las recuperaciones en conflicto y los registros expirados no pueden cerrar una brecha. Solo la transacción final con cada fila esperada y la cadena de hashes correcta expone la prueba de recuperación separada. Estas son operaciones de mantenimiento revisadas, no un nuevo RPC que acepte indicadores de resolución arbitrarios.

`sync_history_sources` almacena manifiestos inmutables y progreso; `sync_history_pages` almacena hashes de páginas ordenados y resultados de confirmación. Su historial de migraciones separado y verificado con suma de comprobación utiliza el ejecutor de Omnitron/Titan/Kysera. Las páginas forman una cadena de hashes cuyo resumen final y recuento total de filas deben coincidir con el manifiesto de origen. Una respuesta perdida puede reproducir la misma página; los datos modificados, una cadena rota o una identidad en conflicto hacen fallar la transacción. Una importación parcial sigue siendo explícitamente parcial. La ingesta normal, los indicadores en vivo, los contadores de origen y la propiedad de las aplicaciones no se ven afectados.

Inspeccione la cobertura con `omnitron node check <node>` o expanda **Historial previo a los acuses · cobertura y brechas** en los diagnósticos de nodo de Console. Ambos leen el mismo DTO `history`: límites de tiempo de origen, filas comprobadas/esperadas, recuentos presentes/restaurados, tiempo de verificación, precisión de marca de tiempo retenida y brechas explícitas. Una brecha recuperada muestra su explicación, tiempo de verificación e ID de origen separado bajo `resolved`; las brechas sin resolver permanecen visibles. Un rango de origen verificado no certifica el historial anterior. Un número desconocido de filas faltantes permanece desconocido; una cola vacía no puede convertirlo en cero.

Respete la política de retención configurada durante la reparación. La recuperación de métricas rechaza los puntos más allá de su horizonte de historial. Los registros faltantes fuera del horizonte de registros seleccionado se cuentan como `expiredRows` y permanecen en los archivos de origen conservados; no se reinsertan solo para volver a podarse. Las pruebas de confirmación describen una auditoría en un momento particular, no la retención permanente de cada carga útil. Las copias de seguridad de la base de datos pueden demostrar de forma independiente los UUID de registros existentes y su contenido completo sin crear una segunda copia en la tabla activa.

### Paquetes nativos reproducibles de nodos {#reproducible-native-node-bundles}

Prepare las actualizaciones del demonio nativo junto a la versión en ejecución. Un paquete que incluye `package-lock.json` se instala con `npm ci --omit=dev`; el instalador rechaza cualquier cambio en ese bloqueo antes de publicar el directorio candidato. Los paquetes más antiguos sin un bloqueo conservan su ruta de instalación, pero sus versiones de dependencias transitivas no están congeladas. Incluya y valide un bloqueo al preparar un despliegue repetible de flota.

La instalación y la activación están separadas. La instalación verifica el hash del archivo, instala en un directorio hermano nuevo, ejecuta su CLI y registra el árbol de dependencias resultante. Reutilizar esa versión verifica su recibo de instalación completo. No repara una versión en ejecución en su lugar. Las dependencias nativas deben compilarse y probarse para el sistema operativo, la arquitectura y el entorno de ejecución de Node del destino; un entorno de ejecución congelado de macOS no es un paquete de Linux.

Un demonio que aún posee procesos de aplicación necesita un reinicio controlado para una actualización completa del nodo. Capture primero el inventario exacto de aplicaciones en ejecución y detenidas, la política de arranque del proyecto, la versión actual del framework, la unidad de servicio, el estado privado y la cola de replicación. Cada aplicación debe declarar si sus dependencias son independientes o proporcionar un contrato reversible de vinculación al framework. Verifique tanto la vinculación candidata como la restauración de la vinculación anterior en copias aisladas antes del mantenimiento. Conserve las versiones, credenciales y datos de las aplicaciones durante la reversión; nunca restaure una base de datos de replicación antigua sobre entradas recopiladas después de la copia de seguridad.

Antes de la activación, Omnitron lee en disco las declaraciones de arranque de las aplicaciones previamente en línea con el lector aislado del candidato, el ejecutable de Node que atiende, los argumentos de precarga, el directorio de trabajo y el entorno privado. Una lectura fallida rechaza la transición antes de que se detenga cualquier proceso o se vuelva a vincular alguna dependencia; la CLI y Console reciben el mismo fallo de actualización. El entorno permanece en el nodo y no se escribe en los recibos de inventario ni de recuperación. Las rutas de arranque idénticas se comprueban una vez, las aplicaciones fuera de línea no se importan y las aplicaciones clásicas permanecen cubiertas por sus contratos de vinculación y salud. La lectura tiene un plazo total de dos minutos. Esto valida el cargador frente a las vinculaciones actuales de las aplicaciones; no sustituye la prueba de las vinculaciones candidatas en copias aisladas.

Una lectura de declaración no importa todos los módulos de worker. Antes de cambiar un entorno de ejecución de aplicación aislado o fijado, verifique su grafo completo de dependencias físicas de npm, así como los hashes de paquetes y los complementos nativos. Una dependencia declarada como `process`, `buffer` o `events` es un paquete npm aunque Node tenga un módulo integrado con el mismo nombre; un manifiesto que sustituye el módulo integrado puede pasar una comprobación de hash mientras falla en una importación como `process/`. Conserve el verificador y la instantánea de dependencias de cada registro junto con sus artefactos y rechace las instantáneas incompletas antes de detener las aplicaciones.

Actualice un nodo a la vez. Verifique la salud, la autenticación RPC y el progreso de replicación de cada aplicación que estaba en ejecución previamente antes de pasar al siguiente nodo. Un demonio en ejecución por sí solo no satisface esta comprobación. El [flujo de trabajo de traspaso del backend](./backend-handoff.md) pasa a estar disponible solo después de una transición de propietario residente preparada por separado; una actualización normal de paquete no cambia silenciosamente la propiedad del proceso ni la cuenta del sistema.

### Actualizaciones graduales y reemplazo de base de datos {#rolling-upgrades-and-database-replacement}

Actualice el maestro y los nodos de forma independiente. Los nuevos maestros adjuntan un recibo versionado con `committedIds` y `discardedIds`; los nodos antiguos ignoran el campo adicional. Los nodos nuevos siguen aceptando confirmaciones antiguas, registrándolas como no verificadas. Un worker que solo envía mediante push a un receptor personalizado necesita admitir pull autenticado antes de actualizar su controlador. Compruebe que haya un estado de malla reciente y un nuevo recibo antes de avanzar en el despliegue.

Los ID pendientes existentes permanecen sin cambios durante la migración de SQLite. Las entradas recién agregadas utilizan una época de búfer aleatoria persistente y una secuencia en la red. Por lo tanto, una nueva base de datos local no puede colisionar con los ID de la base de datos anterior en el libro mayor del maestro. Se rechaza un recibo de otra época. Restaurar una instantánea de base de datos no equivale a crear una nueva base de datos: restaure todo su estado en conjunto y coordine la reproducción con el maestro. No copie tablas ni restablezca secuencias manualmente.

La evidencia de SQLite utiliza el ejecutor público de migraciones de Omnitron, respaldado por Titan y Kysera. Los cambios de esquema y el historial de migraciones se confirman juntos. La migración es aditiva y no tiene una reversión automática destructiva. Los maestros más antiguos pueden confirmar nuevos lotes de nodos, pero sus recibos permanecen sin verificar. Después de que un nodo comience a emitir ID calificados por época, degradar su binario requiere un plan de compatibilidad explícito: un productor más antiguo volvería a los ID numéricos y podría reenviar una entrada pendiente bajo una clave de libro mayor diferente. Las comprobaciones de compatibilidad del backend cubren tanto los registros de migración del maestro como los del nodo local. La migración del maestro `014_replication_receipts` marca los resultados históricos como no verificados porque los descartes anteriores no pueden inferirse de manera confiable. El libro mayor de deduplicación tiene una ventana de retención; no es un archivo ilimitado de entrega exactamente una vez.

## Entregar una actualización del sistema Linux {#linux-system-delivery}

Un host Linux registrado puede recibir un operador calificado y un plan de host
mientras sus servicios actuales siguen en ejecución. Trate la entrega y la activación como
aprobaciones independientes. Use una cuenta de administrador y conserve los
ID de bandeja de entrada originales, los digests del manifiesto y las revisiones para cada host.

| Etapa | Comando | Evidencia a conservar |
| --- | --- | --- |
| Identificar el host | `omnitron fleet rollout delivery-recipient <node>` | Registro administrativo fijado. Esto lee el registro del controlador sin contactar al nodo. |
| Admitir el archivo del receptor | `omnitron fleet rollout import-receiver-catalog <directory>` | Revisión del catálogo local del archivo original y prueba de calificación independiente. |
| Vincular el receptor | `omnitron fleet rollout import-receiver <binding>` | ID de bandeja de entrada local y manifiesto para el destinatario seleccionado. |
| Instalar el receptor | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` devuelve un digest. `install` e `inspect` requieren ese digest y el manifiesto original. La instalación deja sin cambios la selección de tiempo de ejecución. |
| Importar un operador o plan | `omnitron fleet rollout delivery-import <binding>` | Una bandeja de entrada local y un manifiesto independientes para cada entrega. |
| Entregar las entradas | `omnitron fleet rollout delivery <operation> <inboxId>` | Conserve el digest del destinatario obtenido de `review`. Úselo para `operator` o `plan` y para consultas posteriores con `inbox-status` o `inspect`. |
| Revisar el cambio | `omnitron fleet rollout system-transition prepare <inboxId>` | Use la bandeja de entrada del **plan**, su manifiesto, la revisión del destinatario y la revisión de selección nativa. Verifique los stacks devueltos y los recuentos de aplicaciones y contenedores antes de aprobar. |
| Observar un cambio directo | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|status` | Inspeccione las vistas previas de tiempo de ejecución retenidas o reanude la observación tras una pérdida de SSH o del controlador sin detener cargas de trabajo ni repetir `apply`. |

Estos son nombres de comandos. Use `--help` de la CLI fijada para ver las entradas obligatorias.
Solo el subcomando `apply` de la transición puede solicitar el cambio revisado. Tanto `apply`
como `recover` requieren el digest de preparación original en `--review`, además
del digest del destinatario en `--recipient-review`.

Para el reemplazo en frío directo y desatendido A→C de los tres roles en Linux systemd
(incluido systemd 249, usando argumentos literales de `systemd-run`), utilice
`xec update deploy <policy>` o `xec update host-auto <policy>` cuando el candidato C
anuncie `directPairRestartProtocol: 1` (calificado en Node `22.23.4` o `24.10.0`
con dos recibos consecutivos de compilación nativa `[A, C]`, ensayando la reversión automática
después de 3 comprobaciones en mal estado durante al menos 30 s). Use `xec host-client` para generar un
lanzador `0700` que elimine los privilegios de root mediante `runuser` para la CLI seleccionada de la cuenta de servicio.

**Si se pierde una respuesta**, conserve la misma bandeja de entrada. Para una instalación del receptor, use
`receiver inspect`. Para una entrega pasiva, compare `delivery inbox-status`
con `delivery inspect`. Para una transición, verifique `system-transition status` /
`observe` y los recibos originales de la instancia y del
operador antes de considerar una recuperación. Enviar otra solicitud de aplicación
puede interrumpir un cambio que ya está en curso.

### Dónde toma el control el host {#linux-host-operations}

En el destinatario, `omnitron service system-delivery` verifica el endpoint
registrado, la cuenta y la instancia física antes de recibir archivos.
`omnitron service system-preview` lee ambas vistas previas de tiempo de ejecución retenidas bajo la
cuenta de servicio, y `omnitron service system-transition` (`prepare`, `apply`,
`recover`, `observe-prepare`, `observe`) supervisa una transición revisada de pares
systemd. La conciliación del lado del host puede inspeccionar una operación interrumpida.
El arranque hacia adelante tras un reemplazo externo requiere un digest `review-forward`
independiente. `omnitron service system-transition-worker` es un worker oculto
lanzado por la maquinaria de transición. No lo invoque manualmente.

Consulte la [guía de actualización de hosts 0.4.46](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-UPGRADES.md),
la [guía de despliegue](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/DEPLOYMENT.md) y
la [guía de capacidad del clúster](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/CLUSTER-CAPACITY.md)
para ver las entradas de calificación, las condiciones de admisión, las políticas de capacidad de réplicas y los procedimientos de recuperación.

### Capacidad del clúster y admisión gradual {#cluster-capacity-and-rolling-admission}

Declare la propiedad opcional `capacity` (`StackCapacity`) en un stack en `omnitron.config.ts` para
calcular las réplicas requeridas (`serving + reserveNodes` a partir de conexiones pico, solicitudes
pico por segundo y margen de holgura) y el costo mínimo opcional del host. Los despliegues graduales
del clúster se pausan automáticamente si quedan menos de `required - 1` otros hosts listos
(con observaciones de antigüedad `<= 30s`), priorizan al propietario de la migración seguido de
ranuras confirmadas como vacías o detenidas, y fijan la asignación de bases de datos Redis para todo el stack antes
de la selección por nodo. Inspeccione y prepare incorporaciones con
`omnitron topology capacity <project> <stack> [--draft]`.

## Patrones multirregión {#multi-region-patterns}

Use un ID de clúster y una base de datos de autoridad distintos para cada región independiente. Un
único plano de control entre regiones requiere que cada participante alcance el mismo
nodo primario escribible dentro de su presupuesto de concesión (*lease*). Los nodos administrados de forma independiente pueden
usar el inventario de flota y la replicación sin inscribirse en un clúster.

## Pérdida de conectividad y conmutación por error de la base de datos {#connectivity-loss-and-database-failover}

Un controlador particionado pierde su autoridad utilizable cuando falla la renovación o vence el
plazo local. Un worker que no puede leer el nodo primario autoritativo
rechaza un nuevo efecto de detención. Una réplica en espera legible no puede autorizar una detención.
Después de una recuperación de la base de datos, compare el historial de concesiones restaurado con las épocas
aceptadas por los destinatarios. Una época anterior o una encarnación en conflicto en la misma
época requiere conciliación. Conserve los propietarios de aplicaciones existentes e inspeccione
los recibos del nodo antes de reintentar una operación parcial.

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
| Liberar un miembro drenado sin conexión (administrador) | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| Conectividad por nodo | `omnitron node check <id>` |
| Simulacro de entrega de alertas | `omnitron node alert-drill <node> [--reconnect]` |
| Conciliar métricas del worker | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Estado de la flota | `omnitron fleet status` |
| Salud de la flota | `omnitron fleet health` |
| Métricas de la flota | `omnitron fleet metrics` |

## Antipatrones {#anti-patterns}

- **Tratar a un líder observado como autorización para un efecto posterior.** Exija
  una época actual en la transacción de base de datos o en el destinatario remoto.
- **Bases de datos independientes para controladores en un mismo espacio de nombres de coordinación.** Todos
  los contendientes deben usar una única autoridad escribible cuya recuperación preserve las épocas.
- **Mezclar la votación heredada entre pares con concesiones de PostgreSQL.** Migre a todos los
  participantes habilitados mediante un plan revisado antes de admitir trabajo coordinado.
- **Eliminar filas de concesiones expiradas.** Esto restablece las épocas de aislamiento (*fencing*); libere la propiedad
  sin eliminar su historial.
- **Esperas ilimitadas de pool o bloqueo.** Configure plazos finitos de adquisición del pool;
  las operaciones de concesión ya acotan las sentencias SQL y las esperas de bloqueo.
- **Tratar `OmnitronSync` como RPC de baja latencia.** Es replicación por lotes
  con una cadencia nominal de extracción del maestro de 15 s. Para la coordinación
  entre daemons en tiempo real, use RPC directo hacia el servicio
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
