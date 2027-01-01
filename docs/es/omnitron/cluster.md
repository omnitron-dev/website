---
sidebar_position: 9
id: "es/omnitron/cluster"
slug: "/es/docs/omnitron/cluster"
title: "Clúster + flota"
description: "Omnitron multinodo — elección de líder, replicación de estado y operaciones de flota."
locale: "es"
canonicalId: "omnitron/cluster"
canonicalSha256: "791bfb0bd6b2294b"
---

# Clúster + flota {#cluster-fleet}

Cuando ejecuta Omnitron en más de un nodo, dos subsistemas los
coordinan: **clúster** (elección de líder, consistencia del plano de
control) y **flota** (inventario de nodos, consultas entre nodos).

Esta página cubre ambos. Los operadores de un solo nodo pueden omitirla —
nada de esto se ejecuta sin `cluster.enabled: true` ni nodos de flota
registrados.

Verificado con `apps/omnitron/src/cluster/` y
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Para una introducción visual a la terminología de propietario, guardián,
topología de nodos y Console, comience con [la guía de arquitectura](./architecture.md).

## Dos roles, dos capas {#two-roles-two-layers}

| Capa | Concepto | ID de servicio |
| ---- | -------- | -------------- |
| Clúster | Líder / seguidor entre un conjunto pequeño de daemons | `OmnitronCluster` |
| Flota | Inventario de nodos, operaciones de flota entre nodos | `OmnitronFleet`, `OmnitronNodes` |
| Sincronización de estado | Replicación por lotes de daemon a daemon | `OmnitronSync` |

Un daemon en `role: master` es el plano de control. Un daemon en
`role: slave` se ejecuta de forma autónoma y se sincroniza de vuelta con el maestro mediante
`OmnitronSync`. La coordinación de clúster opcional observa al titular actual de la concesión de base de datos mediante
`OmnitronCluster`; no transfiere automáticamente la propiedad de la aplicación.

## Cuándo usar cada uno {#when-to-use-what}

| Configuración | Uso |
| ------------- | --- |
| Una sola máquina, sin necesidad de HA | Ninguno — `role: master` predeterminado, sin clúster |
| Múltiples máquinas, sin concepto de líder (cada daemon independiente) | Flota — registrar nodos, consultar entre ellos |
| Múltiples controladores que requieren una observación de autoridad compartida | Coordinación opcional mediante concesión en PostgreSQL; los efectos externos siguen requiriendo aislamiento del destinatario |
| Multirregión con bordes autónomos que sincronizan con un maestro central | Flota + patrón de roles maestro-esclavo (no se necesita clúster) |

## Coordinación con autoridad en PostgreSQL {#postgresql-authoritative-coordination}

`LeaderElection` ahora utiliza el proveedor opcional
`@omnitron-dev/titan-database/coordination`. Una fila en
`titan_database_leases` registra la identidad del controlador, una encarnación nueva para
cada ciclo de vida del proceso, una época decimal duradera y la expiración medida por PostgreSQL.
La migración `016_cluster_lease` crea esta tabla a través de la fachada de migración de Omnitron.
El proveedor no crea tablas durante el arranque.

Esto reemplaza la implementación anterior de elección entre pares. `requestVote` y
`leaderHeartbeat` ya no son métodos RPC. Un llamador remoto no puede anunciarse
como líder, cambiar un mandato ni suprimir elecciones. Todos los demás métodos RPC del clúster
requieren autoridad autenticada.

La adquisición y la renovación se confirman de forma síncrona. Los contendientes se serializan a través de la
misma fila de base de datos; liberar una concesión preserva la época en lugar de eliminarla.
Un nuevo propietario recibe una época mayor. Una concesión expirada no puede renovarse, y un propietario
anterior no puede liberar la concesión de su sucesor. Las cadenas decimales preservan épocas por encima
del rango de enteros seguros de JavaScript.

PostgreSQL proporciona [inserción consciente de conflictos](https://www.postgresql.org/docs/current/sql-insert.html),
[bloqueo de filas](https://www.postgresql.org/docs/current/explicit-locking.html) y
[el reloj de la base de datos](https://www.postgresql.org/docs/current/functions-datetime.html).
Todos los contendientes deben usar la misma base de datos con permiso de escritura. Su política de recuperación/conmutación por error
debe preservar las épocas confirmadas. Esto es coordinación respaldada por base de datos, no un
quórum Raft independiente ni un registro de comandos replicado de Omnitron.

### Autoridad y aislamiento de efectos {#authority-and-effect-fencing}

Un worker admite la detención de un stack gestionado solo después de verificar la firma Ed25519
del controlador y leer la concesión actual en el nodo primario de PostgreSQL con permiso de escritura. El
plan firmado vincula el clúster y el nodo inscritos, el proyecto y el stack de origen, la revisión
del propietario, las generaciones de la aplicación, los ID de contenedor inmutables y la expiración. El worker
recuerda la época aceptada más alta en su estado duradero. Vuelve a comprobar la autoridad
entre el apagado de la aplicación, el retiro de la infraestructura y la eliminación del contenedor.
Una concesión perdida puede dejar una detención parcial. Inspeccione el resultado por nodo y obtenga un plan
nuevo del líder actual antes de continuar. El trabajo admitido antes de una transferencia puede
finalizar. Un nodo inalcanzable permanece sin confirmar.

Utilice `PostgresLeaseStore.withLease` para efectos dentro de la misma transacción de PostgreSQL.
El protocolo del destinatario admite `stack.stop` y `stack.resume-installed`.
La recuperación vincula la última detención del nodo, las generaciones de la aplicación, la versión retenida, la configuración
de lanzamiento y la ubicación a una nueva operación firmada. Cada nodo comprueba la concesión
activa antes de abrir su propietario y antes de despachar cada lanzamiento. Un lanzamiento ya
admitido puede finalizar durante una transferencia de liderazgo. Los lanzamientos posteriores requieren autoridad
vigente. Un plan de recuperación tiene una ventana de admisión de cinco minutos. Los nuevos despliegues y el aprovisionamiento de infraestructura necesitan adaptadores de destinatario
separados. Consulte [Reanudar aplicaciones instaladas](./projects.md#resume-installed-applications). La conmutación por error con estado necesita además
una barrera aplicada por el servicio de datos. Consulte las [puertas de entrega](./release-readiness.md).

El controlador delimita la vigencia local desde **antes** de su solicitud a la base de datos, usando
tiempo monotónico y una guarda de expiración basada en reloj de pared para la suspensión del host. Una respuesta retrasada
no puede iniciar una nueva duración completa. Un fallo de base de datos, una renovación perdida o una confirmación
expirada convierten al controlador en seguidor. Las solicitudes pendientes no pueden revivirlo
tras un apagado o una renuncia solicitada por el operador.

### Inscribir un controlador o un worker {#enroll-a-controller-or-worker}

Aplique la migración `016_cluster_lease` de Omnitron a la base de datos de autoridad compartida.
Configure el entorno del servicio daemon con `OMNITRON_CLUSTER_DATABASE_URL`.
Otorgue a los controladores `SELECT`, `INSERT` y `UPDATE` en `titan_database_leases`.
Los workers solo requieren `SELECT`. Las conexiones remotas requieren `sslmode=verify-full`.
Utilice una política de conmutación por error de base de datos que preserve las escrituras de concesión confirmadas.

Establezca los siguientes campos en el archivo privado `$OMNITRON_HOME/config.json` de la instancia.
Utilice el mismo ID de clúster en todos los participantes y un ID de destinatario único y estable por
instalación. Fije el `nodeId` correspondiente de cada destino en su topología de stack. La dirección de un nodo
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

Los dos campos de temporización son opcionales. Cada concesión debe cubrir al menos tres intervalos
de latido. Los controladores también necesitan una identidad de flota local para la elección. La inscripción
duradera de un worker rechaza una configuración faltante o una identidad diferente al reiniciar.
Las flotas ordinarias de un solo controlador pueden usar el modo deshabilitado predeterminado.

## Servicio RPC `OmnitronCluster` {#omnitroncluster-rpc-service}

| Método | Autenticación | Efecto |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin o servicio del plano de control | Coordinación, motivo de autoridad, época, líder observado y vigencia de la concesión |
| `stepDown()` | administrador | Degradarse localmente, liberar esta época y esperar un intervalo de concesión antes de volver a competir |
| `isLeader()` | viewer/operator/admin o servicio del plano de control | Si este controlador tiene actualmente una concesión vigente confirmada |

```bash
omnitron cluster status
omnitron cluster step-down
```

El estado incluye `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` y
las operaciones de destinatario admitidas por este backend en `fencedOperations`.
Utilice `omnitron --json cluster status` en automatización. `participant` distingue entre un
controlador, un worker inscrito y un daemon independiente. Los workers informan su identidad
inscrita. Un par heredado sin el servicio de diagnóstico produce una participación desconocida
y un código de salida de CLI distinto de cero. La verificación previa de recuperación comprueba por separado las capacidades del propietario del proceso
y la evidencia retenida.
`term` es una cadena decimal de época, o `null` cuando no se ha observado autoridad.
Una observación expirada no tiene `leaderId`. Se ha eliminado el campo anterior `votedFor`.
La CLI informa la misma autoridad y los mismos motivos devueltos a los diagnósticos de nodo de Console.

Si no se puede confirmar la liberación de una concesión, la renuncia informa un fallo; el controlador
local permanece degradado y la concesión de base de datos expira normalmente. Nunca
afirma que otro controlador ya haya asumido el mando. El apagado del proceso también
invalida los resultados pendientes de adquisición o renovación antes de liberar la autoridad.

### Límite de actualización {#upgrade-boundary}

Prepare la expansión aditiva del esquema y conserve un artefacto de reversión verificado
antes de reemplazar un backend. Los procesos maestro/esclavo existentes no necesitan tener habilitada la coordinación
de clúster. No mezcle controladores heredados de elección entre pares y controladores de concesión
en un plano de control habilitado: deshabilite la elección heredada en todos
sus participantes antes de admitir el nuevo modo de coordinación. Este cambio por sí solo
ni transfiere cargas de trabajo en ejecución ni demuestra que una conmutación por error con estado sea segura.

## Sincronización de configuración — `ConfigSyncService` {#config-sync--configsyncservice}

El daemon crea un rastreador de hashes de configuración cuando el inicio del clúster tiene éxito en un controlador.
El rastreador expone utilidades de comparación y sincronización. La distribución automática
de archivos de ecosistema entre controladores no está conectada al inicio del daemon. Aprovisione
declaraciones revisadas en cada controlador de forma independiente.

## Servicio RPC `OmnitronFleet` — inventario de nodos {#omnitronfleet-rpc-service--node-inventory}

Distinto de los clústeres. Una flota es cualquier conjunto de nodos registrados;
no necesitan elección de líder.

| Método | Autenticación | Efecto |
| ------ | ------------- | ------ |
| `listNodes()` | viewer | Todos los nodos de flota registrados |
| `getNode({nodeId})` | viewer | Un nodo por ID |
| `getSummary()` | viewer | Salud agregada, conteos |
| `registerNode(registration)` | operator | Agregar un nodo a la flota |
| `removeNode({nodeId})` | operator | Eliminar |
| `setRole({nodeId, role})` | operator | Promover / degradar |
| `drainNode({nodeId})` | operator | Colocar una retención de ubicación en el endpoint (`{ success, drainRevision }`); los procesos en ejecución permanecen activos |
| `resumeNode({nodeId, drainRevision})` | operator | Borrar la retención de ubicación cuando el latido del nodo está vigente (`<= 30s`) y `drainRevision` coincide |
| `releaseOfflineNode({nodeId, drainRevision})` | admin | Borrar la retención de ubicación en un nodo desconectado y marcarlo como desconectado |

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

`FleetSummary` también informa `drainingNodes` junto con los conteos en línea/desconectados. El drenado coloca una retención de admisión en ese endpoint exacto (`host` sin distinción entre mayúsculas y minúsculas + `port`) para que las nuevas ubicaciones lo omitan mientras las cargas de trabajo en ejecución permanecen en línea hasta que se migren o detengan explícitamente.

### Disponibilidad de la flota {#fleet-liveness}

El planificador maestro actualiza su propia fila registrada en el intervalo de comprobación de salud configurado. La salud y la conectividad remotas provienen de comprobaciones contra nodos registrados y observaciones autenticadas de la malla. Un llamador no puede actualizar la disponibilidad de un nodo arbitrario proporcionando su ID.

El umbral de detección de desconexión de la flota está controlado por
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
- **Configuración de comprobación**: `getCheckConfig`, `setCheckConfig`
  (tiempos de espera de ping/SSH/omnitron).

### Barras de tiempo de actividad {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` devuelve
la salud histórica agrupada en segmentos de tiempo. La aplicación web utiliza
esto para las barras de disponibilidad verde/amarillo/rojo.

| Parámetro | Valor predeterminado (método RPC) |
| --------- | --------------------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 min por segmento) |

Cada segmento informa el tiempo de actividad de ping / omnitron como un porcentaje `0.0–1.0`. (El worker de monitorización de salud del daemon mantiene una ventana de retención más larga — `retentionDays: 90`, `uptimeIntervalMs:
86_400_000` — pero esos valores rigen el almacenamiento de comprobaciones, no la ventana predeterminada de este método).

## Sincronización de estado — servicio `OmnitronSync` {#state-sync--omnitronsync-service}

El mecanismo de replicación maestro-esclavo. Los esclavos recopilan localmente métricas, registros, trazas y eventos de alerta. El maestro extrae lotes a través de la conexión autenticada de Netron cada 15 segundos, los ingiere y luego acusa recibo de los ID aceptados, duplicados o descartados explícitamente. Las entradas fallidas permanecen pendientes.

| Método | Efecto |
| ------ | ------ |
| `drainBuffer({limit?})` | Lado del esclavo: extrae datos pendientes sin esperar a la sincronización periódica |
| `ackDrained({ids, receipt?})` | Libera ID de forma atómica y registra su resultado confirmado, descartado o no verificado |
| `getSyncStatus()` | Bytes y antigüedad medidos de la cola, historial duradero de recibos, progreso contiguo y pérdidas registradas |

Para el historial retenido, utilice `readUnverifiedMetrics` y `acknowledgeReconciliation` mediante la [reconciliación del controlador](#reconcile-historical-metric-receipts). Los métodos exclusivos para máquina `issueAlertDrill` y `inspectAlertDrill` proporcionan el lado del worker del [simulacro de entrega de alertas](./observability.md#alert-drill).

### Credenciales de conexión {#connection-credentials}

Para los nodos registrados, el controlador siempre abre un túnel SSH de Xec hacia el demonio y presenta su token portador únicamente al listener de loopback numérico. Un puerto TCP público accesible por sí solo únicamente permite una sonda de actividad. El marcador de malla integrado emite una credencial `service_role` de cinco minutos para cada nodo. Renueva esa credencial en el mismo par de Netron 30 segundos antes de su vencimiento, fusionando las llamadas concurrentes y las lecturas de latido. El túnel SSH y las operaciones en curso permanecen activos. El nodo verifica de forma independiente la identidad firmada y su vencimiento en cada invocación.

La renovación de credenciales tiene un plazo límite de diez segundos. Un fallo impide el envío de la operación en espera y vuelve a conectar con una credencial nueva; no repite una mutación de aplicación. Una firma rechazada borra el secreto de firma del nodo almacenado en caché, mientras que un tiempo de espera agotado de transporte no afirma que el secreto sea incorrecto. El estado de la malla expone `credentialExpiresAt`, `credentialRefreshedAt` y `lastCredentialError`, sin material de credenciales. La CLI y la Console distinguen una identidad vencida de una conexión autenticada saludable.

Actualice el maestro antes que los nodos al introducir el vencimiento de tokens por llamada: los maestros más antiguos no pueden renovar la identidad de un par admitido. Un marcador personalizado puede proporcionar `refreshCredential` y `expiresAt`; las credenciales no renovables requieren una nueva conexión después de su vencimiento. Una conexión simple sin autenticar puede sondear la actividad, pero no puede replicar.

La autenticación de malla requiere que el demonio remoto confirme un principal `service_role` con un vencimiento finito. Un ping demuestra accesibilidad. Leer una versión de lanzamiento para la admisión, sondear una bandeja de salida y emitir comandos requieren todos el par autenticado. Múltiples ID de nodo registrados que apunten a la misma dirección de demonio dejan esa dirección no disponible para el control hasta que el registro sea inequívoco.

Los despliegues de pilas utilizan el mismo host de demonio registrado, puerto e ID de nodo opcional que la malla. Un fallo en el registro o en el almacén de confianza detiene el despliegue antes del envío por SSH.

Para el arranque inicial por SSH, compare la huella digital observada del host con una copia de confianza independiente antes de aprobarla. La automatización utiliza el pin registrado para el host, el puerto SSH y el usuario exactos. Sin un pin, Xec requiere una entrada coincidente existente en el archivo `known_hosts` de la cuenta del controlador. Una máquina nueva necesita una decisión de confianza explícita antes de poder recibir credenciales. [Inspeccione y apruebe una clave de host.](./terminal.md#verify-the-host-before-connecting)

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
- Los esclavos almacenan en búfer las categorías de datos habilitadas en SQLite WAL local con `synchronous=FULL`. El presupuesto de bytes configurado puede desalojar las entradas no entregadas más antiguas; estas pérdidas se registran.
- La extracción del maestro se reanuda después de una reconexión autenticada; las entradas fallidas permanecen en el búfer.
- El reintento de conexión utiliza retroceso exponencial; los procesos de aplicación continúan de forma independiente.
- Lotes idempotentes — seguros para reintentar.
- Resolución de conflictos: la marca de tiempo del maestro prevalece para la configuración; los datos del esclavo son solo de adición.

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

### Lectura separada de conexión, cola pendiente y entrega {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` y los detalles del nodo en la Console utilizan la misma interpretación a través del punto de entrada seguro para navegador `@omnitron-dev/omnitron/sync-reading`:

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

Un canal RPC conectado demuestra accesibilidad, no replicación. Se requiere un estado reciente antes de que el maestro informe progreso. Una cola vacía está vaciada; un acuse de recibo reciente con una cola joven se mantiene al día. Los datos pendientes antiguos están poniéndose al día, y una cola sin un acuse de recibo reciente está atrasada. Las duraciones se miden en el nodo origen para que la desviación del reloj del host no invente retraso.

Los nodos nuevos informan bytes exactos de carga útil UTF-8. `bufferSize` cubre las cargas útiles pendientes; `retainedBufferSize` también incluye las entradas liberadas en espera de retención. Ninguno corresponde al tamaño en el sistema de archivos de SQLite, sus índices o WAL. Un singleton mantenido por disparadores transaccionales más búsquedas indexadas proporciona el estado sin escanear toda la cola en cada sondeo. Los esquemas heredados utilizan un respaldo medido.

El objeto opcional `evidence` sobrevive al reemplazo del demonio y a la retención normal:

| Campo | Significado |
| ----- | ----------- |
| `epoch`, `since`, `firstTrackedId` | Alcance del historial registrado; no se infiere ninguna garantía para datos anteriores |
| `producedThrough` | Secuencia local más alta generada en este búfer |
| `releasedThrough` | Secuencia contigua que ya no está pendiente; puede incluir descartes o desalojos |
| `committedThrough` | Recibos duraderos contiguos de carga útil desde `firstTrackedId`; se detiene en una entrada pendiente, no verificada o perdida |
| `committedRows` | Entradas confirmadas por una confirmación inicial en base de datos o una reconciliación posterior vinculada a la carga útil |
| `discardedRows` | Entradas rechazadas permanentemente que fueron liberadas tras registrar el rechazo |
| `unverifiedRows` | Entradas liberadas sin prueba duradera de carga útil |
| `evictedRows` | Entradas no entregadas eliminadas por límites del búfer local |
| `lastCommittedAt`, `lastLossAt` | Marcas de tiempo persistidas para confirmaciones aseguradas y pérdidas conocidas |
| `reconciliation` | Valores posteriores `verifiedRows`, `restoredRows`, `lastReconciledAt` y alcance de la prueba (`master` o `source`) |

Un recuento de `unverifiedRows` en cero cubre esta época registrada desde `firstTrackedId`. Las filas más antiguas en el búfer pueden tener `syncOutcome = NULL` porque su receptor es anterior a la contabilidad de recibos. Esa ausencia no establece ni persistencia ni pérdida; están fuera de esta frontera de reconciliación y no se certifican silenciosamente.

Estos campos de secuencia son cadenas de texto, preservando la precisión entera. La frontera anterior a la primera entrada rastreada significa que aún no se ha demostrado ningún recibo contiguo. Los contadores se aplican a la época de seguimiento indicada. Las pérdidas permanecen visibles incluso cuando la cola queda vacía; un reinicio o una pasada de retención no debe borrarlas.

El maestro persiste el resultado de cada recibo en la misma transacción que sus datos. Una respuesta perdida y un lote repetido conservan ese resultado: un descarte previo nunca se convierte en un duplicado confirmado. Si falla el registro de un descarte, el origen mantiene esa entrada pendiente. A partir de la migración `015_persistent_metrics`, las métricas se escriben mediante el adaptador PostgreSQL de Titan en esa misma transacción. Por lo tanto, los recibos exitosos demuestran que se confirmaron tanto la carga útil como su asiento en el libro mayor. Se conservan la marca de tiempo de medición original y el nodo origen autenticado.

En los demonios esclavos actualizados, el adaptador SQLite de Titan escribe el historial de gráficos y la bandeja de salida de replicación en una sola transacción. Un fallo al escribir en la bandeja de salida revierte ambas operaciones; los reintentos con los mismos ID de muestra no encolan duplicados. Esto reemplaza la marca de agua de sondeo que podía omitir muestras retrasadas. La retención de gráficos nunca elimina entradas de la bandeja de salida no entregadas.

Las `unverifiedRows` históricas no se promueven automáticamente tras una actualización. Un destino en memoria más antiguo puede haber recibido valores sin persistir sus muestras originales. Los nodos más antiguos pueden recibir nuevos recibos duraderos de inmediato, pero necesitan su propia actualización de backend para obtener la bandeja de salida local atómica. Los límites del búfer y los contadores de pérdidas conocidas siguen aplicándose; consulte [diagnósticos de persistencia de métricas](./observability.md#metric-persistence-and-confirmation).

### Reconciliar recibos históricos de métricas {#reconcile-historical-metric-receipts}

Use `omnitron --json node reconcile <node>` para inspeccionar las entradas de métricas retenidas y liberadas. Agregue `--restore` cuando tenga la intención de reparar el historial identificado. Las páginas están acotadas por entradas y bytes, fijan la época/frontera del origen y devuelven un cursor keyset. La recopilación y replicación normales continúan de forma independiente.

Una muestra coincide únicamente cuando coinciden el nombre de su métrica, aplicación, nodo origen, etiquetas, marca de tiempo original y valor. Los gráficos remuestreados no son muestras exactas del origen. Reutilizar una identidad con contenido diferente hace fallar la transacción. El historial faltante se restaura utilizando la misma identidad estable de muestra y el adaptador PostgreSQL de Titan que la ingesta normal. Restaurar un punto antiguo no reemplaza el último valor del gauge.

El diario `sync_reconciliations` del maestro registra una nueva prueba `present` o `restored`, hash de la carga útil, identidad de la muestra, época del origen, resultado original del libro mayor, ID del recibo y hora de verificación. Las muestras restauradas, las pruebas y los contadores de resumen se confirman juntos. Se conserva la afirmación original `sync_ingested`: una reparación hoy no demuestra que el receptor heredado confirmara los datos en su entrega original.

En el origen, la prueba debe coincidir con la carga útil inmutable aún retenida y con la época. Su diario, la disminución de `unverifiedRows` y el aumento de `committedRows` se confirman en una sola transacción SQLite WAL/FULL. El acuse de recibo reserva el escritor de SQLite antes de leer la instantánea del origen, de modo que la ingesta concurrente en vivo no pueda invalidar una actualización diferida de lectura a escritura. `syncOutcome` y `syncedAt` originales permanecen sin cambios. Las páginas repetidas y las respuestas perdidas no pueden contar ni restaurar una entrada dos veces. Reintente el mismo cursor después de un fallo; no se necesita reiniciar la cola ni restaurar la base de datos. Otras categorías, cargas útiles podadas, entradas rechazadas, contenido en conflicto y otra época no pueden certificarse mediante esta ruta de recuperación de métricas.

El diario opcional tiene su propio historial `sync_reconciliation_migrations` con suma de comprobación, utilizando el ejecutor público de migraciones de Omnitron a través de Titan/Kysera. Añade dos tablas y deja sin cambios el registro principal. Un worker revisado compilado con el mismo código puede reconciliar un nodo más antiguo junto con su demonio en ejecución, sin cambiar la propiedad de la aplicación ni las unidades de servicio. Fije y verifique el worker, utilice las dependencias nativas existentes del nodo y pruebe primero volver a abrir su base de datos con el entorno de ejecución anterior. La CLI normal usa RPC y nunca instala un worker de forma implícita.

La restauración respeta `monitoring.metrics.historyMaxAge`; los datos ya confirmados que falten tras la retención no se resucitan silenciosamente. Una prueba registra una confirmación pasada, no la retención indefinida de la carga útil ni la disponibilidad de réplicas o copias de seguridad. Los diarios de pruebas retienen hashes e identidades de forma independiente a la retención de gráficos y colas, sin cargas útiles completas. Mientras permanezca cualquier brecha histórica sin resolver o pérdida registrada, la frontera contigua es conservadora y puede mantenerse en su límite anterior. Avanza más allá de esa incertidumbre solo cuando todas las brechas quedan resueltas y no queda ninguna pérdida conocida. La CLI y la Console distinguen los recuentos verificados/restaurados del historial sin resolver; un diario de pruebas ilegible sigue siendo un error de diagnóstico explícito.

### Historial anterior a los recibos de entrega {#history-before-delivery-receipts}

Los datos anteriores a `firstTrackedId` no tienen prueba original de entrega duradera. El comando ordinario `node reconcile` permanece deliberadamente dentro de la frontera rastreada. Una auditoría independiente del historial retenido puede establecer qué existe ahora sin reescribir las afirmaciones originales ni retroceder esa frontera.

Siga este orden al recuperar el historial heredado:

1. Conserve instantáneas consistentes de SQLite en sus nodos de origen antes de que la retención de la cola elimine más evidencia. Haga un inventario de las instantáneas más antiguas y de las copias de seguridad de PostgreSQL; excluya las bases de datos de validación y los registros sintéticos de pruebas de humo.
2. Verifique las identidades de origen superpuestas frente a su contenido completo. Una las instantáneas repetidas mediante la secuencia original del búfer o el UUID del registro. Registre los hashes de los archivos de origen, los límites temporales exactos, los recuentos de filas y cualquier rango de secuencia faltante.
3. Inspeccione las páginas delimitadas frente al destino. Una métrica debe coincidir con su nombre original, valor, marca de tiempo y etiquetas normalizadas. Un indicador remuestreado no es una medición original. Los registros antiguos de SQLite conservaban milisegundos en lugar de su secuencia transmitida en microsegundos: compare con la precisión retenida, incluidos todos los campos estructurados y el número de registros iguales.
4. Restaure únicamente los registros elegibles faltantes. `reconcileHistoryPage` utiliza el adaptador de transacciones de PostgreSQL de Titan; las cargas útiles, las pruebas de página y los contadores de progreso se confirman junto con la configuración duradera de PostgreSQL. Mantenga explícitos el transporte autenticado, el entorno de ejecución nativo y los presupuestos de memoria y página en el trabajador de mantenimiento revisado. El daemon nunca instala ni ejecuta uno de forma implícita.
5. Repita una comparación de contenido de solo lectura después de la recuperación. Conserve las instantáneas y el informe de auditoría, incluida cualquier limitación de precisión o rango sin resolver.

Los archivos sin procesar pueden aportar eventos adicionales ausentes en las instantáneas de la base de datos. Conserve los archivos originales en su host, incluido un rango de bytes fijo para los archivos activos. Importe únicamente registros con una marca de tiempo absoluta confiable y una identidad de evento inequívoca. Compruebe tanto el contenido estructurado completo como la hora y el mensaje del evento existente antes de insertar: una discrepancia de metadatos es un caso explícito sin resolver, no un permiso para añadir un duplicado ni sobrescribir la fila antigua. Mantenga archivadas las líneas sin fecha y los registros multilínea incompletos; un recuento de líneas físicas no equivale a un recuento de eventos perdidos.

Una colisión de hora y mensaje solo puede resolverse con evidencia de identidad adicional. Por ejemplo, dos registros de ciclo de vida adyacentes pueden nombrar distintos valores de `workerId` en el mismo milisegundo. Compare las líneas originales, sus hashes y todos los campos almacenados antes de tratarlos como dos eventos. Un valor de metadatos diferente por sí solo no determina si el evento falta o si el mismo evento fue transformado.

Registre una recuperación revisada como un nuevo `HistoryManifest` con `resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (de `historyGapDigest`), `evidenceDigest` y una `explanation` concisa. La referencia debe coincidir con un origen ya verificado en el mismo nodo y categoría, con un recuento positivo conocido de brechas igual al recuento esperado del nuevo origen. El manifiesto original y las pruebas de página permanecen sin cambios. Los recuentos desconocidos, las huellas digitales modificadas, las recuperaciones en conflicto y los registros expirados no pueden cerrar una brecha. Solo la transacción final con todas las filas esperadas y la cadena de hashes correcta expone la prueba de recuperación independiente. Estas son operaciones de mantenimiento revisadas, no un nuevo RPC que acepte indicadores de resolución arbitrarios.

`sync_history_sources` almacena manifiestos inmutables y progreso; `sync_history_pages` almacena hashes de página ordenados y resultados de confirmación. Su historial de migración independiente con suma de verificación utiliza el ejecutor de Omnitron/Titan/Kysera. Las páginas forman una cadena de hashes cuyo resumen final y recuento total de filas deben coincidir con el manifiesto de origen. Una respuesta perdida puede volver a reproducir la misma página; datos modificados, una cadena rota o una identidad en conflicto hacen que la transacción falle. Una importación parcial permanece explícitamente parcial. La ingesta normal, los indicadores en vivo, los contadores de origen y la propiedad de las aplicaciones no se ven afectados.

Inspeccione la cobertura con `omnitron node check <node>` o expanda **Historial anterior a los recibos · cobertura y brechas** en los diagnósticos de nodo de la Console. Ambos leen el mismo DTO `history`: límites temporales de origen, filas comprobadas/esperadas, recuentos presentes/restaurados, hora de verificación, precisión de marca de tiempo retenida y brechas explícitas. Una brecha recuperada muestra su explicación, hora de verificación e ID de origen independiente bajo `resolved`; las brechas sin resolver permanecen visibles. Un rango de origen verificado no certifica el historial anterior. Un número desconocido de filas faltantes sigue siendo desconocido; una cola vacía no puede convertirlo en cero.

Respete la política de retención configurada durante la reparación. La recuperación de métricas rechaza puntos más allá de su horizonte de historial. Los registros faltantes fuera del horizonte de registros seleccionado se cuentan como `expiredRows` y permanecen en los archivos de origen conservados; no se reinsertan solo para volver a podarse. Las pruebas de confirmación describen una auditoría en un momento concreto, no la retención permanente de cada carga útil. Las copias de seguridad de la base de datos pueden demostrar de forma independiente los UUID de registros existentes y su contenido completo sin crear una segunda copia en la tabla activa.

### Paquetes nativos reproducibles de nodo {#reproducible-native-node-bundles}

Prepare las actualizaciones nativas del daemon junto a la versión en ejecución. Un paquete que incluye `package-lock.json` se instala con `npm ci --omit=dev`; el instalador rechaza cualquier cambio en ese bloqueo antes de publicar el directorio candidato. Los paquetes más antiguos sin bloqueo conservan su ruta de instalación, pero sus versiones de dependencias transitivas no quedan congeladas. Incluya y valide un bloqueo al preparar un despliegue repetible de flota.

La instalación y la activación están separadas. La instalación verifica el hash del archivo comprimido, lo instala en un directorio hermano limpio, ejecuta su CLI y registra el árbol de dependencias resultante. Reutilizar esa versión verifica su recibo completo de instalación. No repara una versión en ejecución en su lugar. Las dependencias nativas deben compilarse y probarse para el sistema operativo, la arquitectura y el entorno de ejecución de Node de destino; un entorno de ejecución congelado de macOS no es un paquete de Linux.

Un daemon que aún posee procesos de aplicación necesita un reinicio controlado para una actualización completa de nodo. Capture primero el inventario exacto de aplicaciones en ejecución y detenidas, la política de arranque del proyecto, la versión actual del framework, la unidad de servicio, el estado privado y la cola de replicación. Cada aplicación debe declarar si sus dependencias son independientes o proporcionar un contrato reversible de vinculación al framework. Verifique tanto la vinculación candidata como la restauración de la vinculación anterior en copias aisladas antes del mantenimiento. Conserve las versiones, credenciales y datos de la aplicación durante la reversión; nunca restaure una base de datos de replicación antigua sobre entradas recopiladas después de la copia de seguridad.

Antes de la activación, Omnitron lee las declaraciones de arranque en disco de las aplicaciones que estaban previamente en línea utilizando el lector aislado del candidato, el ejecutable de Node que da servicio, los argumentos de precarga, el directorio de trabajo y el entorno privado. Una lectura fallida rechaza la transición antes de que se detenga ningún proceso o se revincule ninguna dependencia; tanto la CLI como la Console reciben el mismo fallo de actualización. El entorno permanece en el nodo y no se escribe en el inventario ni en los recibos de recuperación. Las rutas de arranque idénticas se comprueban una sola vez, las aplicaciones desconectadas no se importan y las aplicaciones clásicas siguen cubiertas por sus contratos de vinculación y estado. La lectura tiene un plazo total de dos minutos. Esto valida el cargador frente a las vinculaciones actuales de la aplicación; no sustituye a la prueba de las vinculaciones candidatas en copias aisladas.

La lectura de una declaración no importa todos los módulos del trabajador. Antes de cambiar un entorno de ejecución de aplicación aislado o fijado, verifique su grafo físico completo de dependencias npm, así como los hashes de paquetes y los complementos nativos. Una dependencia declarada como `process`, `buffer` o `events` es un paquete npm aunque Node tenga un módulo integrado con el mismo nombre; un manifiesto que sustituye el módulo integrado puede superar una comprobación de hash y aun así fallar en una importación como `process/`. Conserve el verificador y la instantánea de dependencias de cada registro junto con sus artefactos, y rechace las instantáneas incompletas antes de detener las aplicaciones.

Actualice un nodo a la vez. Verifique el estado, la autenticación RPC y el progreso de replicación de cada aplicación que estaba en ejecución previamente antes de pasar al siguiente nodo. Un daemon en ejecución por sí solo no satisface esta comprobación. El [flujo de trabajo de traspaso del backend](./backend-handoff.md) pasa a estar disponible únicamente después de una transición de propietario residente preparada por separado; una actualización normal de paquete no cambia silenciosamente la propiedad del proceso ni la cuenta del sistema.

### Actualizaciones continuas y reemplazo de bases de datos {#rolling-upgrades-and-database-replacement}

Actualice el maestro y los nodos de forma independiente. Los nuevos maestros adjuntan un recibo versionado con `committedIds` y `discardedIds`; los nodos antiguos ignoran el campo adicional. Los nodos nuevos siguen aceptando confirmaciones antiguas, registrándolas como no verificadas. Un trabajador que solo envía datos mediante push a un receptor personalizado debe admitir pull autenticado antes de actualizar su controlador. Compruebe que haya un estado de malla reciente y un nuevo recibo antes de avanzar con el despliegue.

Los ID pendientes existentes permanecen sin cambios durante la migración de SQLite. Las entradas añadidas recientemente utilizan una época de búfer aleatoria persistente y una secuencia en la red. Por lo tanto, una nueva base de datos local no puede colisionar con los ID de la base de datos anterior en el libro mayor del maestro. Un recibo de otra época se rechaza. Restaurar una instantánea de base de datos no equivale a crear una base de datos nueva: restaure todo su estado de forma conjunta y coordine la reproducción con el maestro. No copie tablas ni restablezca secuencias manualmente.

La evidencia de SQLite utiliza el ejecutor público de migraciones de Omnitron, respaldado por Titan y Kysera. Los cambios de esquema y el historial de migraciones se confirman juntos. La migración es aditiva y no tiene reversión automática destructiva. Los maestros más antiguos pueden confirmar lotes de nodos nuevos, pero sus recibos permanecen sin verificar. Una vez que un nodo comienza a emitir ID calificados por época, revertir su binario a una versión anterior requiere un plan de compatibilidad explícito: un productor anterior volvería a usar ID numéricos y podría reenviar una entrada pendiente bajo una clave de libro mayor diferente. Las comprobaciones de compatibilidad del backend cubren tanto los registros de migración del maestro como los del nodo local. La migración del maestro `014_replication_receipts` marca los resultados históricos como no verificados porque los descartes anteriores no pueden inferirse de manera confiable. El libro mayor de deduplicación tiene una ventana de retención; no es un archivo ilimitado de entrega exactamente una vez.

## Entregar una actualización del sistema Linux {#linux-system-delivery}

Un host Linux registrado puede recibir un operador calificado y un plan de host mientras sus servicios actuales siguen ejecutándose. Trata la entrega y la activación como aprobaciones separadas. Use una cuenta de administrador y conserve los ID de bandeja de entrada, los resúmenes (*digests*) de manifiesto y las revisiones originales de cada host.

| Etapa | Comando | Evidencia que debe conservarse |
| --- | --- | --- |
| Identificar el host | `omnitron fleet rollout delivery-recipient <node>` | Registro administrativo fijado. Esto lee el registro del controlador sin contactar al nodo. |
| Admitir el archivo receptor | `omnitron fleet rollout import-receiver-catalog <directory>` | Revisión del catálogo local del archivo original y prueba de calificación independiente. |
| Vincular el receptor | `omnitron fleet rollout import-receiver <binding>` | ID de bandeja de entrada local y manifiesto para el destinatario seleccionado. |
| Instalar el receptor | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` devuelve un resumen (*digest*). `install` e `inspect` requieren ese resumen y el manifiesto original. La instalación no modifica la selección del entorno de ejecución. |
| Importar un operador o plan | `omnitron fleet rollout delivery-import <binding>` | Una bandeja de entrada local y un manifiesto separados para cada entrega. |
| Entregar las entradas | `omnitron fleet rollout delivery <operation> <inboxId>` | Conserve el resumen del destinatario obtenido de `review`. Úselo para `operator` o `plan` y para `inbox-status` o `inspect` posteriores. |
| Revisar el cambio | `omnitron fleet rollout system-transition prepare <inboxId>` | Use la bandeja de entrada de **plan**, su manifiesto, la revisión del destinatario y la revisión de selección nativa. Verifique las pilas devueltas y los recuentos de aplicaciones y contenedores antes de aprobar. |
| Observar un cambio directo | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|status` | Inspeccione las vistas previas del entorno de ejecución retenidas o reanude la observación tras una pérdida de SSH o del controlador sin detener cargas de trabajo ni volver a ejecutar `apply`. |

Estos son nombres de comandos. Use `--help` de la CLI fijada para ver las entradas requeridas. Solo el `apply` de la transición puede solicitar el cambio revisado. Tanto `apply` como `recover` requieren el resumen de preparación original en `--review`, además del resumen del destinatario en `--recipient-review`.

Para un reemplazo directo en frío y desatendido A→C de los tres roles en systemd de Linux (incluido systemd 249, usando argumentos literales de `systemd-run`), use `xec update deploy <policy>` o `xec update host-auto <policy>` cuando el candidato C anuncie `directPairRestartProtocol: 1` (calificado en Node `22.23.4` o `24.10.0` con dos recibos consecutivos de compilación nativa `[A, C]`, ensayando la reversión automática después de 3 comprobaciones no saludables durante al menos 30s). Use `xec host-client` para generar un lanzador `0700` que abandone los privilegios de root mediante `runuser` para la CLI seleccionada de la cuenta de servicio.

**Si se pierde una respuesta**, conserve la misma bandeja de entrada. Para una instalación de receptor, use `receiver inspect`. Para una entrega pasiva, compare `delivery inbox-status` con `delivery inspect`. Para una transición, verifique `system-transition status` / `observe` y los recibos originales de la instancia y del operador antes de considerar una recuperación. Enviar otra solicitud de aplicación (`apply`) puede interrumpir un cambio que ya está en curso.

### Dónde toma el control el host {#linux-host-operations}

En el destinatario, `omnitron service system-delivery` verifica el endpoint inscrito, la cuenta y la instancia física antes de recibir archivos. `omnitron service system-preview` lee ambas vistas previas del entorno de ejecución retenidas bajo la cuenta de servicio, y `omnitron service system-transition` (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`) supervisa una transición revisada de par systemd. La reconciliación del lado del host puede inspeccionar una operación interrumpida. El arranque hacia adelante tras un reemplazo externo requiere un resumen separado de `review-forward`. `omnitron service system-transition-worker` es un trabajador oculto iniciado por la maquinaria de transición. No lo invoque manualmente.

Consulte la [guía de actualización de hosts 0.4.46](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-UPGRADES.md), la [guía de despliegue](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/DEPLOYMENT.md) y la [guía de capacidad del clúster](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/CLUSTER-CAPACITY.md) para conocer las entradas de calificación, las condiciones de admisión, las políticas de capacidad de réplicas y los procedimientos de recuperación.

### Capacidad del clúster y admisión gradual {#cluster-capacity-and-rolling-admission}

Declare el campo opcional `capacity` (`StackCapacity`) en una pila dentro de `omnitron.config.ts` para calcular las réplicas requeridas (`serving + reserveNodes` a partir de las conexiones pico, las solicitudes pico por segundo y el margen de capacidad) y el costo mínimo opcional del host. Los despliegues graduales del clúster se pausan automáticamente si quedan menos de `required - 1` otros hosts listos (con observaciones de antigüedad `<= 30s`), priorizan al propietario de la migración seguido de las ranuras confirmadas como vacías o detenidas, y fijan la asignación de la base de datos Redis a nivel de pila antes de la selección por nodo. Inspeccione y prepare adiciones con `omnitron topology capacity <project> <stack> [--draft]`.

## Patrones multirregión {#multi-region-patterns}

Use un ID de clúster y una base de datos de autoridad distintos por cada región independiente. Un único plano de control entre regiones requiere que cada participante alcance el mismo primario escribible dentro de su presupuesto de concesión (*lease*). Los nodos administrados de forma independiente pueden usar el inventario y la replicación de la flota sin inscribirse en un clúster.

## Pérdida de conectividad y conmutación por error de la base de datos {#connectivity-loss-and-database-failover}

Un controlador particionado pierde su autoridad utilizable cuando falla la renovación o vence el plazo límite local. Un trabajador que no puede leer del primario autoritativo rechaza un nuevo efecto de detención. Una réplica en espera legible no puede autorizar una detención. Después de una recuperación de la base de datos, compare el historial de concesiones (*leases*) restaurado con las épocas aceptadas por los destinatarios. Una época anterior o una encarnación en conflicto en la misma época requiere reconciliación. Conserve los propietarios de aplicaciones existentes e inspeccione los recibos del nodo antes de reintentar una operación parcial.

## Operaciones {#operations}

| Objetivo | Comando |
| ---- | ------- |
| Comprobar el estado del clúster | `omnitron cluster status` |
| Liberar el liderazgo actual (administrador) | `omnitron cluster step-down` |
| Registrar un nodo | `omnitron node add --name N --host H ...` |
| Comprobar todos los nodos | `omnitron node check` |
| Listar miembros de la flota y retenciones | `omnitron fleet list` |
| Establecer una retención de ubicación (*drain*) | `omnitron fleet drain <member-id> [--apply]` |
| Reanudar un miembro drenado | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| Liberar un miembro drenado sin conexión (admin) | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| Conectividad por nodo | `omnitron node check <id>` |
| Simulacro de entrega de alertas | `omnitron node alert-drill <node> [--reconnect]` |
| Reconciliar métricas de trabajador | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Estado de la flota | `omnitron fleet status` |
| Salud de la flota | `omnitron fleet health` |
| Métricas de la flota | `omnitron fleet metrics` |

## Antipatrones {#anti-patterns}

- **Tratar a un líder observado como autorización para un efecto posterior.** Requiera
  una época vigente en la transacción de base de datos o en el destinatario remoto.
- **Bases de datos independientes para controladores en un mismo espacio de nombres de coordinación.** Todos
  los contendientes deben usar una única autoridad escribible cuya recuperación preserve las épocas.
- **Mezclar la votación heredada entre pares con concesiones (*leases*) de PostgreSQL.** Haga la transición de todos los participantes
  habilitados mediante un plan revisado antes de admitir trabajo coordinado.
- **Eliminar filas de concesión expiradas.** Esto reinicia las épocas de aislamiento (*fencing*); libere la propiedad
  sin eliminar su historial.
- **Esperas ilimitadas de grupo de conexiones (*pool*) o bloqueos.** Configure plazos límite finitos para la adquisición en el *pool*;
  las operaciones de concesión ya acotan las sentencias SQL y las esperas de bloqueo.
- **Tratar a `OmnitronSync` como una RPC de baja latencia.** Es replicación por lotes
  con una cadencia nominal de extracción desde el maestro de 15 s. Para coordinación entre demonios
  en tiempo real, use RPC directa hacia el servicio
  correspondiente.
- **Editar el archivo `data/daemon-state.db` de un esclavo esperando que se propague.**
  Los esclavos dependen de la configuración del maestro. Las ediciones se sobrescriben en
  la siguiente sincronización.

## Véase también {#see-also}

- [Arquitectura](./architecture.md#cluster-subsystem) — dónde
  encaja el clúster
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Referencia de servicios](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Demonio](./daemon.md#daemon-configuration) — campos de configuración del clúster
