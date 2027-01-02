---
sidebar_position: 9
id: "es/omnitron/cluster"
slug: "/es/docs/omnitron/cluster"
title: "Clúster + Flota"
description: "Omnitron multinodo: elección de líder, replicación de estado y operaciones de flota."
locale: "es"
canonicalId: "omnitron/cluster"
canonicalSha256: "e1a5b329822f7466"
---

# Clúster + flota {#cluster-fleet}

Cuando ejecutas Omnitron en más de un nodo, dos subsistemas los coordinan: **clúster** (elección de líder, consistencia del plano de control) y **flota** (inventario de nodos, consultas entre nodos).

Esta página cubre ambos. Los operadores de un solo nodo pueden omitirla: nada de esto se ejecuta sin `cluster.enabled: true` ni nodos de flota registrados.

Verificado con `apps/omnitron/src/cluster/` y `apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Para una introducción visual a la terminología de owner, guardian, topología de nodos y Console, comienza con [la guía de arquitectura](./architecture.md).

## Dos roles, dos capas {#two-roles-two-layers}

| Capa | Concepto | ID de servicio |
| ----- | ------- | ---------- |
| Clúster | Líder / seguidor entre un pequeño conjunto de daemons | `OmnitronCluster` |
| Flota | Inventario de nodos, operaciones de flota entre nodos | `OmnitronFleet`, `OmnitronNodes` |
| Sincronización de estado | Replicación por lotes de daemon a daemon | `OmnitronSync` |

Un daemon con `role: master` es el plano de control. Un daemon con `role: slave` se ejecuta de forma autónoma y se sincroniza de vuelta con el master mediante `OmnitronSync`. La coordinación opcional de clúster observa al titular actual del lease en la base de datos a través de `OmnitronCluster`; no transfiere automáticamente la propiedad de las aplicaciones.

## Cuándo usar cada uno {#when-to-use-what}

| Configuración | Qué usar |
| ----- | --- |
| Una sola máquina, sin necesidad de HA | Ninguno: `role: master` por defecto, sin clúster |
| Múltiples máquinas, sin concepto de líder (cada daemon independiente) | Flota: registrar nodos y consultar entre ellos |
| Múltiples controladores que requieren observación de autoridad compartida | Coordinación opcional mediante lease en PostgreSQL; los efectos externos siguen requiriendo fencing en el destinatario |
| Multirregión con nodos edge autónomos que sincronizan con un master central | Flota + patrón de roles master-slave (no requiere clúster) |

## Coordinación con autoridad en PostgreSQL {#postgresql-authoritative-coordination}

`LeaderElection` ahora utiliza el proveedor opcional `@omnitron-dev/titan-database/coordination`. Una fila en `titan_database_leases` registra la identidad del controlador, una encarnación nueva para cada ciclo de vida del proceso, un epoch decimal durable y la expiración medida por PostgreSQL. La migración `016_cluster_lease` crea esta tabla a través de la fachada de migraciones de Omnitron. El proveedor no crea tablas durante el arranque.

Esto reemplaza la implementación anterior de elección entre pares. `requestVote` y `leaderHeartbeat` ya no son métodos RPC. Un invocador remoto no puede anunciarse como líder, cambiar un término ni suprimir elecciones. Todos los métodos RPC de clúster restantes requieren autoridad autenticada.

La adquisición y la renovación se confirman de forma síncrona. Los contendientes se serializan a través de la misma fila de la base de datos; liberar un lease conserva el epoch en lugar de eliminarlo. Un nuevo titular recibe un epoch superior. Una concesión expirada no puede renovarse y un titular anterior no puede liberar el lease de su sucesor. Las cadenas decimales preservan epochs por encima del rango seguro de enteros de JavaScript.

PostgreSQL proporciona [inserción consciente de conflictos](https://www.postgresql.org/docs/current/sql-insert.html), [bloqueo de filas](https://www.postgresql.org/docs/current/explicit-locking.html) y [el reloj de la base de datos](https://www.postgresql.org/docs/current/functions-datetime.html). Todos los contendientes deben usar la misma base de datos escribible. Su política de recuperación/conmutación por error debe preservar los epochs confirmados. Esto es coordinación respaldada por base de datos, no un quórum Raft independiente ni un registro de comandos replicado de Omnitron.

### Autoridad y fencing de efectos {#authority-and-effect-fencing}

Un worker admite la detención de un stack gestionado únicamente después de verificar la firma Ed25519 del controlador y leer el lease actual en el primario escribible de PostgreSQL. El plan firmado vincula el clúster y el nodo inscritos, el proyecto y el stack de origen, la revisión del owner, las generaciones de aplicaciones, los IDs de contenedor inmutables y la expiración. El worker recuerda el epoch aceptado más alto en su estado durable. Vuelve a comprobar la autoridad entre el apagado de la aplicación, el retiro de la infraestructura y la eliminación del contenedor. La pérdida de un lease puede dejar una detención parcial. Inspecciona el resultado por nodo y obtén un plan nuevo del líder actual antes de continuar. El trabajo admitido antes de una transferencia puede finalizar. Un nodo inalcanzable permanece sin confirmar.

Usa `PostgresLeaseStore.withLease` para efectos dentro de la misma transacción de PostgreSQL. El protocolo del destinatario admite `stack.stop` y `stack.resume-installed`. La recuperación vincula la última detención del nodo, las generaciones de aplicaciones, el release retenido, la configuración de lanzamiento y la ubicación a una nueva operación firmada. Cada nodo verifica el lease activo antes de abrir su owner y antes de despachar cada lanzamiento. Un lanzamiento ya admitido puede finalizar durante una transferencia de liderazgo. Los lanzamientos posteriores requieren autoridad vigente. Un plan de recuperación tiene una ventana de admisión de cinco minutos. Los nuevos despliegues y el aprovisionamiento de infraestructura necesitan adaptadores de destinatario independientes. Consulta [Reanudar aplicaciones instaladas](./projects.md#resume-installed-applications). La conmutación por error con estado necesita adicionalmente un fence aplicado por el servicio de datos. Consulta las [puertas de entrega](./release-readiness.md).

El controlador acota la vigencia local desde **antes** de su solicitud a la base de datos, utilizando tiempo monotónico y una guarda de expiración por reloj de pared para suspensión del host (y comprobando `NodeLease.authorizeRenewal` antes de extender un lease). Una respuesta retrasada no puede iniciar un nuevo ciclo de vida completo. Un fallo de la base de datos, una renovación perdida o una confirmación expirada convierten al controlador en seguidor. Las solicitudes pendientes no pueden revivirlo tras un apagado o una renuncia solicitada por el operador.

### Inscribir un controlador o worker {#enroll-a-controller-or-worker}

Aplica la migración `016_cluster_lease` de Omnitron a la base de datos de autoridad compartida. Configura el entorno del servicio daemon con `OMNITRON_CLUSTER_DATABASE_URL`. Otorga a los controladores permisos `SELECT`, `INSERT` y `UPDATE` sobre `titan_database_leases`. Los workers solo requieren `SELECT`. Las conexiones remotas requieren `sslmode=verify-full`. Utiliza una política de conmutación por error de base de datos que preserve las escrituras de lease confirmadas.

Establece los siguientes campos en el archivo privado `$OMNITRON_HOME/config.json` de la instancia. Usa el mismo ID de clúster en todos los participantes y un ID de destinatario único y estable por instalación. Fija el `nodeId` coincidente de cada destino en la topología de su stack. La dirección de un nodo puede cambiar independientemente de la identidad que aceptó una asignación.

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

Los dos campos de temporización son opcionales. Cada lease debe cubrir al menos tres intervalos de heartbeat. Los controladores también necesitan una identidad de flota local para la elección. La inscripción durable de un worker rechaza una configuración faltante o una identidad diferente al reiniciar. Las flotas ordinarias de un solo controlador pueden usar el modo deshabilitado por defecto.

## Servicio RPC `OmnitronCluster` {#omnitroncluster-rpc-service}

| Método | Autorización | Efecto |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin o servicio del plano de control | Coordinación, motivo de autoridad, epoch, líder observado y vigencia del lease |
| `stepDown()` | administrador | Degradarse localmente, liberar este epoch y esperar un intervalo de lease antes de volver a competir |
| `isLeader()` | viewer/operator/admin o servicio del plano de control | Indica si este controlador tiene actualmente una concesión vigente confirmada |

```bash
omnitron cluster status
omnitron cluster step-down
```

El estado incluye `coordination: 'postgres-lease'`, `authority`, `reason`, `leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` y las operaciones de destinatario admitidas por este backend en `fencedOperations`. Usa `omnitron --json cluster status` en automatización. `participant` distingue entre controlador, worker inscrito y daemon independiente. Los workers informan su identidad inscrita. Un par heredado sin el servicio de diagnóstico produce una participación desconocida y un código de salida distinto de cero en la CLI. La comprobación previa de recuperación verifica por separado las capacidades del propietario del proceso y la evidencia retenida. `term` es una cadena decimal de epoch, o `null` cuando no se ha observado autoridad. Una observación expirada no tiene `leaderId`. El antiguo campo `votedFor` se ha eliminado. La CLI informa la misma autoridad y motivos que se devuelven al diagnóstico de nodos de Console.

Si no se puede confirmar la liberación de un lease, la renuncia informa un fallo; el controlador local permanece degradado y el lease de la base de datos expira normalmente. Nunca afirma que otro controlador ya ha asumido el control. El apagado del proceso también invalida los resultados pendientes de adquisición/renovación antes de liberar la autoridad.

### Límite de actualización {#upgrade-boundary}

Prepara la expansión aditiva del esquema y conserva un artefacto de reversión verificado antes de reemplazar un backend. Los procesos master/slave existentes no necesitan tener habilitada la coordinación de clúster. No mezcles controladores heredados de elección entre pares y controladores por lease en un plano de control habilitado: deshabilita la elección heredada en todos sus participantes antes de admitir el nuevo modo de coordinación. Este cambio por sí solo ni transfiere cargas de trabajo en ejecución ni demuestra que una conmutación por error con estado sea segura.

## Sincronización de configuración — `ConfigSyncService` {#config-sync--configsyncservice}

El daemon crea un rastreador de hashes de configuración cuando el arranque del clúster tiene éxito en un controlador. El rastreador expone utilidades de comparación y sincronización. La distribución automática de archivos de ecosistema entre controladores no está conectada al arranque del daemon. Aprovisiona las declaraciones revisadas en cada controlador de forma independiente.

## Servicio RPC `OmnitronFleet` — inventario de nodos {#omnitronfleet-rpc-service--node-inventory}

Distinto de los clústeres. Una flota es cualquier conjunto de nodos registrados; no necesitan elección de líder.

| Método | Autorización | Efecto |
| ------ | ---- | ------ |
| `listNodes()` | viewer | Todos los nodos de flota registrados |
| `getNode({nodeId})` | viewer | Un nodo por ID |
| `getSummary()` | viewer | Estado de salud agregado, conteos |
| `registerNode(registration)` | operator | Añadir un nodo a la flota |
| `removeNode({nodeId})` | operator | Eliminar |
| `setRole({nodeId, role})` | operator | Promover / degradar |
| `drainNode({nodeId})` | operator | Aplicar una retención de ubicación al endpoint (`{ success, drainRevision }`); los procesos en ejecución permanecen activos |
| `resumeNode({nodeId, drainRevision})` | operator | Quitar la retención de ubicación cuando el heartbeat del nodo es reciente (`<= 30s`) y `drainRevision` coincide |
| `releaseOfflineNode({nodeId, drainRevision})` | admin | Quitar la retención de ubicación en un nodo sin conexión y marcarlo como sin conexión |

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

`FleetSummary` también informa `drainingNodes` junto con los conteos en línea/sin conexión. El drenado aplica una retención de admisión sobre ese endpoint exacto (`host` sin distinción de mayúsculas/minúsculas + `port`) para que las nuevas ubicaciones lo omitan mientras las cargas de trabajo en ejecución permanecen en línea hasta que se migren o detengan explícitamente.

### Disponibilidad de la flota {#fleet-liveness}

El planificador master actualiza su propia fila registrada según el intervalo de comprobación de salud configurado. La salud y conectividad remotas provienen de comprobaciones contra los nodos registrados y de observaciones autenticadas de la malla. Un invocador no puede actualizar el estado de actividad de un nodo arbitrario proporcionando su ID.

El umbral de detección de desconexión de la flota está determinado por `DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs` (`90_000 ms` por defecto).

## `OmnitronNodes` — gestión extendida de nodos {#omnitronnodes--extended-node-management}

El servicio de flota mantiene el registro activo; `OmnitronNodes` mantiene el **inventario registrado** (nodos declarados, credenciales SSH, historial de salud). Se solapan, pero cumplen propósitos diferentes.

Categorías principales de métodos:

- **Inventario**: `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode`.
- **Conectividad**: `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck`.
- **Historial**: `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries`.
- **SSH**: `listSshKeys`.
- **Configuración de comprobaciones**: `getCheckConfig`, `setCheckConfig` (tiempos de espera de ping/SSH/omnitron).
- **Despliegue e inscripción en Linux (admin)**: `inspectUserEnrollment`, `completeSystemReceiver`, `sealSystemPreparation` junto con operaciones de entrega, vista previa, transición y emparejamiento de usuarios (56 métodos públicos en total).

### Barras de tiempo de actividad {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` devuelve la salud histórica agrupada en segmentos de tiempo. La aplicación web utiliza esto para las barras de disponibilidad verde/amarillo/rojo.

| Parámetro | Valor por defecto (método RPC) |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 min por segmento) |

Cada segmento informa el tiempo de actividad de ping / omnitron como un porcentaje `0.0–1.0`. (El worker de monitoreo de salud del daemon mantiene una ventana de retención más larga —`retentionDays: 90`, `uptimeIntervalMs: 86_400_000`—, pero estos parámetros rigen el almacenamiento de comprobaciones, no la ventana predeterminada de este método.)

## Sincronización de estado — servicio `OmnitronSync` {#state-sync--omnitronsync-service}

El mecanismo de replicación maestro-esclavo. Los esclavos recopilan localmente
métricas, registros, trazas y eventos de alerta. El maestro extrae lotes a través de la
conexión autenticada de Netron cada 15 segundos, los ingiere y luego confirma los ID
aceptados, duplicados o descartados explícitamente. Las entradas fallidas permanecen pendientes.

| Método | Efecto |
| ------ | ------ |
| `drainBuffer({limit?})` | Lado del esclavo: extraer datos pendientes sin esperar a la sincronización periódica |
| `ackDrained({ids, receipt?})` | Liberar ID de forma atómica y registrar su resultado confirmado, descartado o no verificado |
| `getSyncStatus()` | Bytes/antigüedad medidos de la cola, historial durable de recibos, progreso contiguo y pérdidas registradas |

Para el historial retenido, usa `readUnverifiedMetrics` y `acknowledgeReconciliation`
mediante la [reconciliación del controlador](#reconcile-historical-metric-receipts).
Los métodos exclusivos para máquina `issueAlertDrill` e `inspectAlertDrill` proporcionan el
lado del worker del [simulacro de entrega de alertas](./observability.md#alert-drill).

### Credenciales de conexión {#connection-credentials}

Para los nodos registrados, el controlador siempre abre un túnel SSH de Xec hacia el daemon y presenta su token portador únicamente ante el listener numérico de loopback. Un puerto TCP público accesible por sí solo únicamente permite una sonda de actividad. El marcador de malla integrado emite una credencial `service_role` de cinco minutos para cada nodo. Renueva esa credencial en el mismo peer de Netron 30 segundos antes de su vencimiento, consolidando llamadas concurrentes y lecturas de heartbeat. El túnel SSH y las operaciones en curso permanecen activos. El nodo verifica de forma independiente la identidad firmada y su vencimiento en cada invocación.

La renovación de credenciales tiene un plazo límite de diez segundos. Un fallo impide el envío de la operación en espera y vuelve a conectar con una credencial nueva; no vuelve a reproducir una mutación de la aplicación. Una firma rechazada borra el secreto de firma del nodo almacenado en caché, mientras que un tiempo de espera agotado de transporte no afirma que el secreto sea incorrecto. El estado de la malla expone `credentialExpiresAt`, `credentialRefreshedAt` y `lastCredentialError`, sin material de credenciales. La CLI y Console distinguen una identidad vencida de una conexión autenticada saludable.

Actualiza el maestro antes que los nodos al introducir el vencimiento de tokens por llamada: los maestros más antiguos no pueden renovar la identidad de un peer admitido. Un marcador personalizado puede proporcionar `refreshCredential` y `expiresAt`; las credenciales no renovables requieren una nueva conexión después del vencimiento. Una conexión simple sin autenticar puede sondear la actividad, pero no puede replicar.

La autenticación de malla requiere que el daemon remoto confirme un principal `service_role` con un vencimiento finito. Un ping demuestra accesibilidad. Leer una versión de lanzamiento para la admisión, consultar una bandeja de salida y emitir comandos requieren el peer autenticado. Múltiples ID de nodo registrados que apunten a la misma dirección de daemon dejan esa dirección no disponible para control hasta que el registro sea inequívoco.

Los despliegues de stacks utilizan el mismo host de daemon registrado, puerto e ID de nodo opcional que la malla. Un fallo en el registro o en el almacén de confianza detiene el despliegue antes del envío por SSH.

Para el arranque por SSH, compara la huella digital observada del host con una copia confiable independiente antes de aprobarla. La automatización utiliza el pin registrado para el host, el puerto SSH y el usuario exactos. Sin un pin, Xec requiere una entrada coincidente existente en el `known_hosts` de la cuenta del controlador. Una máquina nueva necesita una decisión explícita de confianza antes de poder recibir credenciales. [Inspeccionar y aprobar una clave de host.](./terminal.md#verify-the-host-before-connecting)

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
- Los esclavos almacenan en búfer las categorías de datos habilitadas en SQLite WAL local con `synchronous=FULL`. El presupuesto de bytes configurado puede desalojar las entradas no entregadas más antiguas; estas pérdidas quedan registradas.
- La extracción del maestro se reanuda tras una reconexión autenticada; las entradas fallidas permanecen en el búfer.
- El reintento de conexión utiliza retroceso exponencial; los procesos de aplicación continúan de forma independiente.
- Lotes idempotentes — seguros de reintentar.
- Resolución de conflictos: la marca de tiempo del maestro prevalece para la configuración; los datos
  del esclavo son solo de adición.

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
retiene datos hasta el presupuesto de búfer configurado. Cuando el maestro regresa, los datos
pendientes se drenan en los barridos posteriores; el estado también conserva evidencia de cualquier pérdida.

### Lectura separada de conexión, cola pendiente y entrega {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` y los detalles del nodo en Console utilizan la misma interpretación
a través del punto de entrada compatible con navegador `@omnitron-dev/omnitron/sync-reading`:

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

Un canal RPC conectado demuestra accesibilidad, no replicación. Se requiere un estado reciente
antes de que el maestro informe progreso. Una cola vacía está drenada; un acuse de recibo
reciente con una cola joven indica que está al día. Datos pendientes antiguos indican que se está poniendo al día,
y una cola sin un acuse de recibo reciente está atrasada. Las duraciones se miden
en el nodo de origen para que la desincronización de relojes entre hosts no invente retraso.

Los nodos nuevos informan bytes exactos de carga útil UTF-8. `bufferSize` cubre las cargas útiles pendientes;
`retainedBufferSize` también incluye entradas liberadas en espera de retención. Ninguno
representa el tamaño en el sistema de archivos de SQLite, sus índices o el WAL. Un singleton mantenido por
disparadores transaccionales junto con búsquedas indexadas suministra el estado sin escanear
toda la cola en cada consulta. Los esquemas heredados usan un mecanismo alternativo medido.

El objeto opcional `evidence` sobrevive al reemplazo del daemon y a la retención normal:

| Campo | Significado |
| ----- | ----------- |
| `epoch`, `since`, `firstTrackedId` | Alcance del historial registrado; no se infiere ninguna garantía para datos anteriores |
| `producedThrough` | Secuencia local más alta generada en este búfer |
| `releasedThrough` | Secuencia contigua que ya no está pendiente; puede incluir descartes o desalojos |
| `committedThrough` | Recibos de carga útil durables y contiguos desde `firstTrackedId`; se detiene en una entrada pendiente, no verificada o perdida |
| `committedRows` | Entradas confirmadas por una confirmación inicial en base de datos o una reconciliación posterior vinculada a la carga útil |
| `discardedRows` | Entradas rechazadas permanentemente liberadas tras registrar el rechazo |
| `unverifiedRows` | Entradas liberadas sin prueba durable de carga útil |
| `evictedRows` | Entradas no entregadas eliminadas por límites del búfer local |
| `lastCommittedAt`, `lastLossAt` | Marcas de tiempo persistidas para confirmaciones validadas y pérdidas conocidas |
| `reconciliation` | Valores posteriores `verifiedRows`, `restoredRows`, `lastReconciledAt` y alcance de la prueba (`master` o `source`) |

Un conteo de `unverifiedRows` igual a cero cubre este epoch registrado desde `firstTrackedId`.
Las filas más antiguas en el búfer pueden tener `syncOutcome = NULL` porque su receptor es anterior
a la contabilidad de recibos. Esa ausencia no establece ni persistencia ni pérdida;
están fuera de esta frontera de reconciliación y no se certifican silenciosamente.

Estos campos de secuencia son cadenas, preservando la precisión entera. La frontera
anterior a la primera entrada rastreada significa que aún no se ha probado ningún recibo contiguo.
Los contadores se aplican al epoch de seguimiento indicado. Las pérdidas permanecen visibles incluso cuando la
cola queda vacía; un reinicio o una pasada de retención no debe borrarlas.

El maestro persiste el resultado de cada recibo en la misma transacción que sus datos.
Una respuesta perdida y un lote repetido conservan ese resultado: un descarte previo nunca
se convierte en un duplicado confirmado. Si falla el registro de un descarte, el origen mantiene
esa entrada pendiente. A partir de la migración `015_persistent_metrics`, las métricas se
escriben mediante el adaptador PostgreSQL de Titan en esa misma transacción. Por lo tanto, los recibos
exitosos demuestran que tanto la carga útil como su entrada en el registro contable quedaron confirmadas. Se preservan la
marca de tiempo de medición original y el nodo de origen autenticado.

En los daemons esclavos actualizados, el adaptador SQLite de Titan escribe el historial de gráficos y la
bandeja de salida de replicación en una sola transacción. Una escritura fallida en la bandeja de salida revierte ambas operaciones;
los reintentos con los mismos ID de muestra no encolan duplicados. Esto reemplaza la
marca de agua de sondeo que podía omitir muestras retrasadas. La retención de gráficos nunca elimina
entradas de la bandeja de salida no entregadas.

Las `unverifiedRows` históricas no se promueven automáticamente tras una actualización. Un destino
en memoria anterior pudo haber recibido valores sin persistir sus muestras originales.
Los nodos más antiguos pueden recibir nuevos recibos durables de inmediato, pero necesitan su
propia actualización de backend para obtener la bandeja de salida local atómica. Los límites del búfer y los
contadores de pérdidas conocidas siguen aplicándose; consulta [diagnósticos de persistencia de métricas](./observability.md#metric-persistence-and-confirmation).

### Reconciliar recibos históricos de métricas {#reconcile-historical-metric-receipts}

Usa `omnitron --json node reconcile <node>` para inspeccionar las entradas de métricas retenidas y
liberadas. Agrega `--restore` cuando se pretenda reparar el historial identificado.
Las páginas están acotadas por entradas y bytes, fijan el epoch y la frontera de origen y devuelven
un cursor por conjunto de claves. La recopilación y la replicación normales continúan de forma independiente.

Una muestra coincide solo cuando su nombre de métrica, aplicación, nodo de origen, etiquetas,
marca de tiempo original y valor coinciden. Los gráficos remuestreados no son muestras de origen exactas.
Reutilizar una identidad con contenido diferente hace fallar la transacción. El historial faltante
se restaura usando la misma identidad de muestra estable y el adaptador PostgreSQL de Titan que la
ingesta normal. Restaurar un punto antiguo no reemplaza el último valor de tipo gauge.

El diario `sync_reconciliations` del maestro registra una nueva prueba `present` o `restored`,
el hash de carga útil, la identidad de muestra, el epoch de origen, el resultado original del registro contable,
el ID de recibo y la hora de verificación. Las muestras restauradas, las pruebas y los contadores de resumen
se confirman juntos. Se preserva la afirmación `sync_ingested` original: una reparación hoy
no demuestra que el receptor heredado confirmara los datos en su entrega original.

En el origen, la prueba debe coincidir con la carga útil inmutable aún retenida y el epoch.
Su diario, el decremento de `unverifiedRows` y el incremento de `committedRows`
se confirman en una sola transacción SQLite WAL/FULL. El acuse de recibo reserva el
escritor de SQLite antes de leer la instantánea de origen, de modo que la ingesta en vivo concurrente
no pueda invalidar una promoción diferida de lectura a escritura. Los valores originales de `syncOutcome` y `syncedAt`
permanecen sin cambios. Las páginas repetidas y las respuestas perdidas no pueden contar ni restaurar una entrada
dos veces. Vuelve a intentar el mismo cursor después de un fallo; no es necesario restablecer la cola ni restaurar la base de datos.
Otras categorías, cargas útiles podadas, entradas rechazadas, contenido en conflicto
y otro epoch no pueden certificarse mediante esta ruta de recuperación de métricas.

El diario opcional tiene su propio historial `sync_reconciliation_migrations`
con suma de verificación, utilizando el ejecutor público de migraciones de Omnitron a través de Titan/Kysera. Añade
dos tablas y deja intacto el registro principal. Un worker revisado compilado con el
mismo código puede reconciliar un nodo más antiguo junto a su daemon en ejecución, sin
cambiar la propiedad de la aplicación ni las unidades de servicio. Fija y verifica el worker, utiliza
las dependencias nativas existentes del nodo y prueba primero reabrir su base de datos con el
entorno de ejecución más antiguo. La CLI normal usa RPC y nunca instala un worker implícitamente.

La restauración respeta `monitoring.metrics.historyMaxAge`; los datos ya confirmados que faltan
después de la retención no se resucitan silenciosamente. Una prueba registra una confirmación pasada, no
la retención indefinida de la carga útil ni la disponibilidad de réplicas o copias de seguridad. Los diarios de pruebas retienen
hashes e identidades de forma independiente de la retención de gráficos y colas, sin cargas útiles
completas. Mientras permanezca cualquier brecha histórica sin resolver o pérdida registrada, la
frontera contigua es conservadora y puede mantenerse en su límite anterior. Solo
avanza más allá de esa incertidumbre cuando todas las brechas quedan resueltas y no resta ninguna pérdida conocida.
La CLI y Console distinguen los conteos verificados/restaurados del historial sin resolver;
un diario de pruebas ilegible sigue siendo un error de diagnóstico explícito.

### Historial previo a los recibos de entrega {#history-before-delivery-receipts}

Los datos anteriores a `firstTrackedId` no tienen una prueba original de entrega duradera. El comando ordinario `node reconcile` se mantiene deliberadamente dentro de la frontera rastreada. Una auditoría separada del historial retenido puede establecer qué existe ahora sin reescribir las afirmaciones originales ni retroceder esa frontera.

Usa este orden al recuperar el historial heredado:

1. Preserva instantáneas consistentes de SQLite en sus nodos de origen antes de que la retención de la cola elimine más evidencia. Inventaria las instantáneas más antiguas y las copias de seguridad de PostgreSQL; excluye las bases de datos de validación y los registros sintéticos de pruebas de humo.
2. Verifica las identidades de origen superpuestas frente a su contenido completo. Une las instantáneas repetidas mediante la secuencia de búfer original o el UUID del registro. Registra los hashes de los archivos de origen, los límites de tiempo exactos, los conteos de filas y cualquier rango de secuencia faltante.
3. Inspecciona las páginas acotadas frente al destino. Una métrica debe coincidir con su nombre original, valor, marca de tiempo y etiquetas normalizadas. Un indicador (*gauge*) remuestreado no es una medición original. Los registros antiguos de SQLite retenían milisegundos en lugar de su secuencia transmitida en microsegundos: compara con la precisión retenida, incluyendo todos los campos estructurados y el número de registros iguales.
4. Restaura solo los registros elegibles faltantes. `reconcileHistoryPage` utiliza el adaptador de transacciones de PostgreSQL de Titan; las cargas útiles, las pruebas de página y los contadores de progreso se confirman juntos con configuraciones duraderas de PostgreSQL. Mantén explícitos el transporte autenticado, el entorno de ejecución nativo y los presupuestos de memoria/página en el worker de mantenimiento revisado. El demonio nunca instala ni ejecuta uno de forma implícita.
5. Repite una comparación de contenido de solo lectura después de la recuperación. Preserva las instantáneas y el informe de auditoría, incluyendo cualquier rango sin resolver o limitación de precisión.

Los archivos sin procesar pueden aportar eventos adicionales ausentes en las instantáneas de la base de datos. Preserva los archivos originales en su host, incluido un rango de bytes fijo para los archivos activos. Importa únicamente registros con una marca de tiempo absoluta confiable y una identidad de evento inequívoca. Comprueba tanto el contenido estructurado completo como la hora y el mensaje del evento existente antes de insertar: una discrepancia en los metadatos es un caso explícito sin resolver, no un permiso para añadir un duplicado o sobrescribir la fila antigua. Mantén archivadas las líneas sin fecha y los registros multilínea incompletos; un conteo de líneas físicas no es un conteo de eventos perdidos.

Una colisión de hora/mensaje solo puede resolverse con evidencia de identidad adicional. Por ejemplo, dos registros de ciclo de vida adyacentes pueden nombrar distintos valores de `workerId` en el mismo milisegundo. Compara las líneas originales, sus hashes y todos los campos almacenados antes de tratarlos como dos eventos. Un valor de metadatos diferente por sí solo no establece si falta el evento o si el mismo evento fue transformado.

Registra una recuperación revisada como un nuevo `HistoryManifest` con `resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (de `historyGapDigest`), `evidenceDigest` y una `explanation` concisa. La referencia debe coincidir con un origen ya verificado en el mismo nodo y categoría, con un conteo de brechas positivo conocido igual al conteo esperado del nuevo origen. El manifiesto original y las pruebas de página permanecen sin cambios. Los conteos desconocidos, las huellas digitales modificadas, las recuperaciones en conflicto y los registros expirados no pueden cerrar una brecha. Solo la transacción final con cada fila esperada y la cadena de hashes correcta expone la prueba de recuperación separada. Estas son operaciones de mantenimiento revisadas, no un nuevo RPC que acepte indicadores de resolución arbitrarios.

`sync_history_sources` almacena manifiestos inmutables y el progreso; `sync_history_pages` almacena los hashes de página ordenados y los resultados de confirmación (*commit*). Su historial de migración separado con suma de verificación utiliza el ejecutor de Omnitron/Titan/Kysera. Las páginas forman una cadena de hashes cuyo resumen final y conteo total de filas deben coincidir con el manifiesto de origen. Una respuesta perdida puede reproducir la misma página; los datos modificados, una cadena rota o una identidad en conflicto hacen fallar la transacción. Una importación parcial permanece explícitamente parcial. La ingesta normal, los indicadores en vivo, los contadores de origen y la propiedad de las aplicaciones no se ven afectados.

Inspecciona la cobertura con `omnitron node check <node>` o expande **Historial previo a los recibos · cobertura y brechas** en los diagnósticos de nodo de Console. Ambos leen el mismo DTO `history`: límites de tiempo de origen, filas comprobadas/esperadas, conteos presentes/restaurados, tiempo de verificación, precisión de marca de tiempo retenida y brechas explícitas. Una brecha recuperada muestra su explicación, tiempo de verificación e ID de origen separado bajo `resolved`; las brechas sin resolver permanecen visibles. Un rango de origen verificado no certifica el historial anterior. Un número desconocido de filas faltantes sigue siendo desconocido; una cola vacía no puede convertirlo en cero.

Respeta la política de retención configurada durante la reparación. La recuperación de métricas rechaza los puntos más allá de su horizonte de historial. Los registros faltantes fuera del horizonte de registros seleccionado se contabilizan como `expiredRows` y permanecen en los archivos de origen preservados; no se reinsertan solo para volver a ser podados. Las pruebas de confirmación describen una auditoría en un momento particular, no una retención permanente de cada carga útil. Las copias de seguridad de la base de datos pueden demostrar de forma independiente los UUID de registro existentes y su contenido completo sin crear una segunda copia en la tabla activa.

### Paquetes de nodo nativos reproducibles {#reproducible-native-node-bundles}

Prepara las actualizaciones nativas del demonio junto a la versión en ejecución. Un paquete que incluye `package-lock.json` se instala con `npm ci --omit=dev`; el instalador rechaza cualquier cambio en ese archivo de bloqueo antes de publicar el directorio candidato. Los paquetes más antiguos sin un archivo de bloqueo conservan su ruta de instalación, pero sus versiones de dependencias transitivas no están congeladas. Incluye y valida un archivo de bloqueo al preparar un despliegue repetible de la flota.

La instalación y la activación están separadas. La instalación verifica el hash del archivo, instala en un directorio hermano limpio, ejecuta su CLI y registra el árbol de dependencias resultante. Reutilizar esa versión verifica su recibo de instalación completo. No repara una versión en ejecución en su lugar. Las dependencias nativas deben compilarse y probarse contra el sistema operativo, la arquitectura y el entorno de ejecución de Node del destino; un entorno de ejecución congelado de macOS no es un paquete de Linux.

Un demonio que todavía es propietario de procesos de aplicación necesita un reinicio controlado para una actualización completa del nodo. Captura primero el inventario exacto de aplicaciones en ejecución y detenidas, la política de arranque del proyecto, la versión actual del framework, la unidad de servicio, el estado privado y la cola de replicación. Cada aplicación debe declarar si sus dependencias son independientes o proporcionar un contrato reversible de vinculación de framework. Verifica tanto la vinculación candidata como la restauración de la vinculación anterior en copias aisladas antes del mantenimiento. Preserva las versiones de las aplicaciones, las credenciales y los datos durante la reversión; nunca restaures una base de datos de replicación antigua sobre entradas recopiladas después de la copia de seguridad.

Antes de la activación, Omnitron lee las declaraciones de arranque (*bootstrap*) en disco de las aplicaciones previamente en línea con el lector aislado del candidato, el ejecutable de Node de servicio, los argumentos de precarga, el directorio de trabajo y el entorno privado. Una lectura fallida rechaza la transición antes de que se detenga cualquier proceso o se revincule cualquier dependencia; la CLI y Console reciben el mismo fallo de actualización. El entorno permanece en el nodo y no se escribe en el inventario ni en los recibos de recuperación. Las rutas de arranque idénticas se comprueban una vez, las aplicaciones fuera de línea no se importan y las aplicaciones clásicas siguen cubiertas por sus contratos de vinculación y salud. La lectura tiene un plazo total de dos minutos. Esto valida el cargador frente a las vinculaciones de aplicación actuales; no sustituye a la prueba de las vinculaciones candidatas en copias aisladas.

Una lectura de declaración no importa cada módulo del worker. Antes de cambiar un entorno de ejecución de aplicación aislado o fijado, verifica su grafo físico completo de dependencias npm, así como los hashes de paquetes y los complementos nativos. Una dependencia declarada como `process`, `buffer` o `events` es un paquete npm aunque Node tenga un módulo integrado con el mismo nombre; un manifiesto que sustituya el módulo integrado puede pasar una comprobación de hash y aun así fallar en una importación como `process/`. Mantén el verificador y la instantánea de dependencias de cada registro junto con sus artefactos, y rechaza las instantáneas incompletas antes de detener las aplicaciones.

Actualiza un nodo a la vez. Verifica la salud, la autenticación RPC y el progreso de replicación de cada aplicación que estaba previamente en ejecución antes de pasar al siguiente nodo. Un demonio en ejecución por sí solo no satisface esta comprobación. El [flujo de trabajo de transferencia del backend](./backend-handoff.md) pasa a estar disponible únicamente después de una transición de propietario residente preparada por separado; una actualización normal de paquete no cambia silenciosamente la propiedad del proceso ni la cuenta del sistema.

### Actualizaciones graduales y reemplazo de bases de datos {#rolling-upgrades-and-database-replacement}

Actualiza el maestro y los nodos de forma independiente. Los maestros nuevos adjuntan un recibo versionado con `committedIds` y `discardedIds`; los nodos antiguos ignoran el campo adicional. Los nodos nuevos siguen aceptando acuses de recibo antiguos, registrándolos como no verificados. Un worker que solo envía mediante *push* a un receptor personalizado debe admitir la extracción (*pull*) autenticada antes de actualizar su controlador. Comprueba que haya un estado de malla reciente y un nuevo recibo antes de avanzar con el despliegue.

Los ID pendientes existentes permanecen sin cambios durante la migración de SQLite. Las entradas recién agregadas utilizan una época de búfer aleatoria persistente y una secuencia en el cable. Por lo tanto, una nueva base de datos local no puede colisionar con los ID de la base de datos anterior en el libro mayor del maestro. Se rechaza un recibo de otra época. Restaurar una instantánea de base de datos no equivale a crear una nueva base de datos: restaura todo su estado en conjunto y coordina la reproducción con el maestro. No copies tablas ni restablezcas secuencias manualmente.

La evidencia de SQLite utiliza el ejecutor de migraciones público de Omnitron, respaldado por Titan y Kysera. Los cambios de esquema y el historial de migraciones se confirman juntos. La migración es aditiva y no tiene una reversión automática destructiva. Los maestros más antiguos pueden acusar recibo de nuevos lotes de nodos, pero sus recibos permanecen sin verificar. Después de que un nodo comienza a emitir ID calificados por época, degradar su binario requiere un plan de compatibilidad explícito: un productor más antiguo volvería a los ID numéricos y podría reenviar una entrada pendiente bajo una clave de libro mayor diferente. Las comprobaciones de compatibilidad del backend cubren tanto el registro de migraciones del maestro como el del nodo local. La migración del maestro `014_replication_receipts` marca los resultados históricos como no verificados porque los descartes previos no se pueden inferir de forma fiable. El libro mayor de deduplicación tiene una ventana de retención; no es un archivo ilimitado de entrega exactamente una vez (*exactly-once*).

## Entregar una actualización del sistema Linux {#linux-system-delivery}

Un host Linux registrado puede recibir un operador calificado y un plan de host mientras sus servicios actuales siguen ejecutándose. Trata la entrega y la activación como aprobaciones separadas. Usa una cuenta de administrador y conserva los IDs de bandeja de entrada originales, los digests de manifiesto y las revisiones para cada host.

| Etapa | Comando | Evidencia a conservar |
| --- | --- | --- |
| Identificar el host | `omnitron fleet rollout delivery-recipient <node>` | Registro administrativo fijado. Esto lee el registro del controlador sin contactar al nodo. |
| Admitir el archivo receptor | `omnitron fleet rollout import-receiver-catalog <directory>` | Revisión del catálogo local del archivo original y prueba de calificación independiente. |
| Vincular el receptor | `omnitron fleet rollout import-receiver <binding>` | ID de bandeja de entrada local y manifiesto para el destinatario seleccionado. |
| Instalar el receptor | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` devuelve un digest. `install` e `inspect` requieren ese digest y el manifiesto original. Los presupuestos de volumen previos a la transferencia y posteriores al desempaquetado reservan `runtimeReserveBytes` (1/64 de capacidad, 1–8 GiB) más archivo, verificador, origen, copia y redondeo en `/root` y `/root/.omnitron-maintenance/runtime/releases`. Los rechazos de reserva previos a la copia confirmados registran `runtime-copy-refused` (`copy-refused.json`, auditoría `refused-before-copy`); una ranura vacía con resultado desconocido registra `passive-receiver-vacancy` (`replayAuthorized: false`). Usa `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> ...` con un inspector instalado independiente para completar un receptor pasivo sin resolver sin volver a ejecutar la instalación original. La instalación deja sin cambios la selección del runtime. |
| Importar un operador o plan | `omnitron fleet rollout delivery-import <binding>` | Una bandeja de entrada local y un manifiesto separados para cada entrega. |
| Entregar las entradas | `omnitron fleet rollout delivery <operation> <inboxId>` | Conserva el digest del destinatario obtenido de `review`. Úsalo para `operator` o `plan` y para `inbox-status` o `inspect` posteriores. La preparación del catálogo del kernel (`stageCatalogRuntime`) reutiliza el `runtime.tgz` conservado de un receptor pasivo verificado a través de stdin sin volver a subir bytes idénticos. |
| Revisar el cambio | `omnitron fleet rollout system-transition prepare <inboxId>` | Usa la bandeja de entrada de **plan**, su manifiesto, la revisión del destinatario y la revisión de selección nativa. Verifica los stacks devueltos y los conteos de aplicaciones y contenedores antes de aprobar. |
| Observar o sellar un cambio directo | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|observe-external\|status` / `system-seal <review\|seal\|observe> <inboxId>` | `system-preview` valida las vistas previas de runtime conservadas y el arranque de reversión guardado (`coldStackAdmissionProtocol: 1`, `runtimeRestartProtocol: 1`); `observe-prepare` expone un diagnóstico acotado `refusal-<hostReview>-<uuid>.json` en caso de fallo sin repetir la preparación; `observe-external --review <sha256>` reconcilia una instalación directa completada de forma independiente en un plan schema-5 no intentado usando el digest del recibo `runtime update status --journal` aceptado del host; `system-seal` (o `xec update seal-deploy`) sella una preparación directa sin confirmar mediante un operador verificado independiente sin iniciar un reemplazo. |
| Par user-manager de Linux | `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Inscripción de solo lectura (`user-enrollment`, `schema: 1`, `activationAuthorized: false`), colocación de un archivo de operador user-manager calificado (`xec host-operator --user-pair`), observación y entrega de un plan `userDeploymentPolicy` schema-1, y ejecución u observación del comando residente aprobado del par de usuario (`xec update deploy <policy>` con `kind: 'user'`). |

Estos son nombres de comandos. Usa `--help` de la CLI fijada para consultar las entradas requeridas. Solo `apply` de la transición puede solicitar el cambio revisado. Tanto `apply` como `recover` requieren el digest de preparación original en `--review`, además del digest del destinatario en `--recipient-review`.

Para el reemplazo directo en frío A→C desatendido de los tres roles en Linux systemd (incluido systemd 249, usando argumentos literales de `systemd-run`), usa `xec update deploy <policy>` o `xec update host-auto <policy>` cuando el candidato C anuncie `directPairRestartProtocol: 1` (calificado en Node `22.23.4` o `24.10.0` con dos recibos de compilación nativa consecutivos `[A, C]`, ensayando la reversión automática después de 3 comprobaciones no saludables durante al menos 30s). `xec update deploy` persiste `acceptedUnits` (huellas SHA-256 de unidades de owner/guardian) en `operation.json` para la siguiente inscripción de política, admite `releaseTrees` en la política para verificar las reubicaciones aprobadas del árbol de aplicaciones antes de la preparación, en la aceptación y en la reversión, y limpia únicamente los archivos `runtime.tgz` duplicados verificados de la bandeja de entrada después de una aceptación duradera (mientras que las instalaciones ordinarias de receptores sucesores con `receiverRetentionProtocol: 1` retiran únicamente el `source/` y `runtime.tgz` duplicados de la carga anterior bajo concesión cuando queda suficiente presupuesto de RPC, nunca en `inspect`). Antes de transferir artefactos grandes, inspecciona el uso de disco asignado del host con `pnpm exec xec host-usage --node-id <uuid> --fingerprint <pin> [--tree root|outside-service|outside-workers|producer|service-data|runtime]` (genera un Pipeline de solo lectura que verifica el pin SSH antes de ejecutar GNU `du` acotado con prioridad inactiva). Para hosts Linux user-manager (`kind: 'user'`), inspecciona el host inscrito en modo de solo lectura con `omnitron --json fleet rollout user-enrollment <file>`, registra el archivo de operador verificado bajo `$OMNITRON_HOME/user-pair-operators/<review>` con `xec host-operator <commit> ... --user-pair`, y ejecuta `xec update deploy <policy>` para la preparación de backend de revisión única, retención/verificación/liberación de gateway fijada por lanzamiento/destinatario (`omnitron stack maintenance --user-hold <hex>`), traspaso del par de usuario residente (`verifyManagedBoot`) y retiro posterior a la aceptación de como máximo una copia `.install-<token>` no publicada de un instalador muerto retirado previamente. Usa `xec update fetch <commit> ... --baseline-catalog <file>` para separar las descargas de archivos de los bloqueos de lectura contra un `NATIVE.json` revisado, `xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run | --review <digest> [--observe]]` para sellar una preparación directa sin confirmar sin volver a ejecutarla, `xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>]` para retirar una entrada obsoleta `pending: 'prepare'` en el diario local después de una instalación directa aceptada o una reubicación histórica verificada (nunca un apply incierto), y `xec host-client` para generar un lanzador `0700` que descarta los privilegios de root mediante `runuser` para la CLI seleccionada de la cuenta de servicio.

**Si se pierde una respuesta**, mantén la misma bandeja de entrada. Para una instalación de receptor, usa `receiver inspect`. Para una entrega pasiva, compara `delivery inbox-status` con `delivery inspect`. Para una transición, verifica `system-transition status` / `observe` y los recibos originales de instancia y operador antes de considerar la recuperación. Enviar otra solicitud de apply puede interrumpir un cambio que ya está en curso.

### Dónde asume el control el host {#linux-host-operations}

En el destinatario, `omnitron service system-delivery` verifica el endpoint inscrito, la cuenta y la instancia física antes de recibir archivos; `omnitron service receiver-completion` y `omnitron service receiver-retention` gestionan la finalización del receptor pasivo y la limpieza de cargas anteriores; `omnitron service system-preview` lee tanto las vistas previas de runtime conservadas como las comprobaciones de arranque de reversión guardadas bajo la cuenta de servicio; y `omnitron service system-transition` (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`) supervisa una transición revisada de par de systemd (con `omnitron service system-seal` oculto sellando preparaciones directas sin confirmar). Para hosts Linux user-manager, `omnitron service user-enrollment` (solo lectura), `omnitron service user-operator`, `user-pair-prepare`, `user-pair-import`, `user-pair` (`execute`, `observe`) y el worker oculto `omnitron service user-pair-maintenance` gestionan la inscripción de solo lectura, la colocación de operador con concesión, la vinculación de planes, las retenciones de gateway y la ejecución de un solo uso. La reconciliación del lado del host puede inspeccionar una operación interrumpida. El arranque hacia adelante después de un reemplazo externo requiere un digest `review-forward` separado. `omnitron service system-transition-worker` es un worker oculto iniciado por la maquinaria de transición. No lo invoques manualmente.

Consulta la [guía de actualización de host 0.4.48](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/HOST-UPGRADES.md), la [guía de finalización del receptor](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/docs/receiver-completion.md), la [guía de despliegue](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/DEPLOYMENT.md) y la [guía de capacidad del clúster](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/CLUSTER-CAPACITY.md) para consultar las entradas de calificación, las condiciones de admisión, las políticas de capacidad de réplicas y los procedimientos de recuperación.

### Capacidad del clúster y admisión gradual {#cluster-capacity-and-rolling-admission}

Declara `capacity` (`StackCapacity`) opcional en un stack en `omnitron.config.ts` para calcular las réplicas requeridas (`serving + reserveNodes` a partir de conexiones pico, solicitudes pico por segundo y margen de capacidad) y el costo mínimo opcional del host. Los despliegues graduales del clúster se pausan automáticamente si quedan menos de `required - 1` otros hosts listos (con observaciones de `<= 30s` de antigüedad), priorizan al propietario de la migración seguido por las ranuras vacías o detenidas confirmadas, y fijan la asignación de la base de datos Redis a nivel de stack antes de la selección por nodo. Inspecciona y prepara adiciones con `omnitron topology capacity <project> <stack> [--draft]`.

## Patrones multirregión {#multi-region-patterns}

Usa un ID de clúster y una base de datos de autoridad distintos por cada región independiente. Un único plano de control multirregión requiere que cada participante alcance el mismo primario escribible dentro de su presupuesto de concesión. Los nodos administrados de forma independiente pueden usar el inventario de flota y la replicación sin inscribirse en un clúster.

## Pérdida de conectividad y conmutación por error de la base de datos {#connectivity-loss-and-database-failover}

Un controlador particionado pierde su autoridad utilizable cuando falla la renovación o vence el plazo límite local. Un worker que no puede leer el primario autoritativo rechaza un nuevo efecto de detención. Una réplica en espera legible no puede autorizar una detención. Después de una recuperación de base de datos, compara el historial de concesiones restaurado con las épocas aceptadas por los destinatarios. Una época anterior o una encarnación en conflicto en la misma época requiere reconciliación. Conserva los propietarios de aplicaciones existentes e inspecciona los recibos del nodo antes de reintentar una operación parcial.

## Operaciones {#operations}

| Objetivo | Comando |
| ---- | ------- |
| Consultar estado del clúster | `omnitron cluster status` |
| Liberar liderazgo actual (administrador) | `omnitron cluster step-down` |
| Registrar un nodo | `omnitron node add --name N --host H ...` |
| Verificar todos los nodos | `omnitron node check` |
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

- **Tratar a un líder observado como autorización para un efecto posterior.** Exige
  una época vigente en la transacción de base de datos o en el destinatario remoto.
- **Bases de datos independientes para controladores en un mismo espacio de nombres de coordinación.** Todos
  los contendientes deben usar una única autoridad con permisos de escritura cuya recuperación preserve las épocas.
- **Mezclar votación entre pares heredada con concesiones de PostgreSQL.** Realiza
  la transición de todos los participantes habilitados mediante un plan revisado antes de admitir trabajo coordinado.
- **Eliminar filas de concesiones expiradas.** Esto restablece las épocas de fencing; libera
  la propiedad sin eliminar su historial.
- **Esperas ilimitadas de pool o bloqueos.** Configura plazos finitos de adquisición del pool;
  las operaciones de concesión ya acotan las sentencias SQL y las esperas de bloqueo.
- **Tratar `OmnitronSync` como un RPC de baja latencia.** Es replicación por
  lotes con una cadencia nominal de extracción del maestro de 15 s. Para la coordinación
  entre daemons en tiempo real, usa RPC directo hacia el servicio
  correspondiente.
- **Editar el archivo `data/daemon-state.db` de un esclavo y esperar que se propague.**
  Los esclavos se encuentran aguas abajo de la configuración del maestro. Las ediciones se sobrescriben en
  la siguiente sincronización.

## Véase también {#see-also}

- [Arquitectura](./architecture.md#cluster-subsystem) — dónde
  encaja el clúster
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Referencia de servicios](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — campos de configuración del clúster
