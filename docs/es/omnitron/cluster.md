---
sidebar_position: 9
id: "es/omnitron/cluster"
slug: "/es/docs/omnitron/cluster"
title: "Clúster + Flota"
description: "Omnitron multinodo: elección de líder, replicación de estado y operaciones de flota."
locale: "es"
canonicalId: "omnitron/cluster"
canonicalSha256: "9cab86cc1b6deed2"
---

# Clúster + flota {#cluster-fleet}

Cuando ejecutas Omnitron en más de un nodo, dos subsistemas los coordinan:
**cluster** (elección de líder, consistencia del plano de control) y **fleet**
(inventario de nodos, consultas entre nodos).

Esta página cubre ambos. Los operadores de un solo nodo pueden omitirla: nada de
esto se ejecuta sin `cluster.enabled: true` ni nodos de flota registrados.

Verificado respecto a `apps/omnitron/src/cluster/` y
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Para una introducción visual al owner, guardian, la topología de nodos y la
terminología de Console, comienza con [la guía de arquitectura](./architecture.md).

## Dos roles, dos capas {#two-roles-two-layers}

| Capa | Concepto | ID de servicio |
| ----- | ------- | ---------- |
| Clúster | Líder / seguidor entre un conjunto pequeño de daemons | `OmnitronCluster` |
| Flota | Inventario de nodos, operaciones de flota entre nodos | `OmnitronFleet`, `OmnitronNodes` |
| Sincronización de estado | Replicación por lotes de daemon a daemon | `OmnitronSync` |

Un daemon en `role: master` es el plano de control. Un daemon en `role: slave` se
ejecuta de forma autónoma y se sincroniza de vuelta con el maestro a través de
`OmnitronSync`. La coordinación de clúster opcional observa al titular actual del
arrendamiento de base de datos mediante `OmnitronCluster`; no transfiere
automáticamente la propiedad de la aplicación.

## Cuándo usar cada uno {#when-to-use-what}

| Configuración | Uso |
| ----- | --- |
| Máquina única, sin necesidad de HA | Ninguno: `role: master` predeterminado, sin clúster |
| Múltiples máquinas, sin concepto de líder (cada daemon independiente) | Flota: registrar nodos, consultar entre ellos |
| Múltiples controladores que requieren una observación de autoridad compartida | Coordinación opcional mediante arrendamiento en PostgreSQL; los efectos externos aún requieren cercado en el receptor |
| Multirregión con bordes autónomos sincronizándose con un maestro central | Flota + patrón de rol master-slave (no se necesita clúster) |

## Coordinación con autoridad en PostgreSQL {#postgresql-authoritative-coordination}

`LeaderElection` ahora usa el proveedor opcional
`@omnitron-dev/titan-database/coordination`. Una fila en `titan_database_leases`
registra la identidad del controlador, una encarnación nueva para cada ciclo de
vida del proceso, una época decimal duradera y la expiración medida por PostgreSQL.
La migración `016_cluster_lease` crea esta tabla mediante la fachada de migraciones
de Omnitron. El proveedor no crea tablas durante el arranque.

Esto reemplaza la implementación anterior de elección entre pares. `requestVote` y
`leaderHeartbeat` ya no son métodos RPC. Un llamador remoto no puede anunciarse
como líder, cambiar un término ni suprimir elecciones. Todos los métodos RPC de
clúster restantes requieren autoridad autenticada.

La adquisición y la renovación se confirman de forma síncrona. Los contendientes se
serializan a través de la misma fila de base de datos; liberar un arrendamiento
conserva la época en lugar de eliminarla. Un nuevo propietario recibe una época más
alta. Una concesión expirada no puede renovarse y un propietario anterior no puede
liberar el arrendamiento de su sucesor. Las cadenas decimales preservan épocas por
encima del rango entero seguro de JavaScript.

PostgreSQL proporciona
[inserción consciente de conflictos](https://www.postgresql.org/docs/current/sql-insert.html),
[bloqueo de filas](https://www.postgresql.org/docs/current/explicit-locking.html) y
[el reloj de la base de datos](https://www.postgresql.org/docs/current/functions-datetime.html).
Todos los contendientes deben usar la misma base de datos escribible. Su política
de recuperación/conmutación por error debe preservar las épocas confirmadas. Esto
es coordinación respaldada por base de datos, no un quórum Raft independiente ni un
registro de comandos replicado de Omnitron.

### Autoridad y cercado de efectos {#authority-and-effect-fencing}

Un worker admite la detención de un stack gestionado solo después de verificar la
firma Ed25519 del controlador y leer el arrendamiento actual en el primario
escribible de PostgreSQL. El plan firmado vincula el clúster y el nodo inscritos,
el proyecto y el stack de origen, la revisión del owner, las generaciones de la
aplicación, los ID de contenedor inmutables y la expiración. El worker recuerda la
época aceptada más alta en su estado duradero. Vuelve a comprobar la autoridad
entre el apagado de la aplicación, el retiro de la infraestructura y la eliminación
de contenedores. Un arrendamiento perdido puede dejar una detención parcial.
Inspecciona el resultado por nodo y obtén un plan nuevo del líder actual antes de
continuar. El trabajo admitido antes de una transferencia puede terminar. Un nodo
inalcanzable permanece sin confirmar.

Usa `PostgresLeaseStore.withLease` para efectos dentro de la misma transacción de
PostgreSQL. El protocolo de receptor admite `stack.stop` y
`stack.resume-installed`. La recuperación vincula la última detención del nodo, las
generaciones de la aplicación, la versión retenida, la configuración de lanzamiento
y la ubicación a una nueva operación firmada. Cada nodo comprueba el arrendamiento
activo antes de abrir su owner y antes de despachar cada lanzamiento. Un
lanzamiento ya admitido puede finalizar durante una transferencia de liderazgo. Los
lanzamientos posteriores requieren autoridad vigente. Un plan de recuperación tiene
una ventana de admisión de cinco minutos. Los nuevos despliegues y el
aprovisionamiento de infraestructura necesitan adaptadores de receptor
independientes. Consulta
[Reanudar aplicaciones instaladas](./projects.md#resume-installed-applications). La
conmutación por error con estado requiere además un cercado aplicado por el servicio
de datos. Consulta las [puertas de entrega](./release-readiness.md).

El controlador delimita la vigencia local desde **antes** de su solicitud a la base
de datos, usando tiempo monotónico y una guarda de expiración por reloj de pared
para la suspensión del host. Una respuesta retrasada no puede iniciar una nueva
duración completa. Un fallo de base de datos, una renovación perdida o una
confirmación expirada convierten al controlador en seguidor. Las solicitudes
pendientes no pueden revivirlo tras el apagado o una dimisión solicitada por el
operador.

### Inscribir un controlador o worker {#enroll-a-controller-or-worker}

Aplica la migración de Omnitron `016_cluster_lease` a la base de datos de autoridad
compartida. Configura el entorno del servicio del daemon con
`OMNITRON_CLUSTER_DATABASE_URL`. Otorga a los controladores `SELECT`, `INSERT` y
`UPDATE` sobre `titan_database_leases`. Los workers requieren únicamente `SELECT`.
Las conexiones remotas requieren `sslmode=verify-full`. Usa una política de
conmutación por error de base de datos que preserve las escrituras de arrendamiento
confirmadas.

Establece los siguientes campos en el archivo privado `$OMNITRON_HOME/config.json`
de la instancia. Usa el mismo ID de clúster en todos los participantes y un ID de
receptor único y estable por instalación. Fija el `nodeId` correspondiente de cada
destino en su topología de stack. La dirección de un nodo puede cambiar
independientemente de la identidad que aceptó una asignación.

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

Los dos campos de temporización son opcionales. Cada arrendamiento debe cubrir al
menos tres intervalos de latido. Los controladores también necesitan una identidad
de flota local para la elección. La inscripción duradera de un worker rechaza una
configuración faltante o una identidad diferente al reiniciar. Las flotas
ordinarias de un solo controlador pueden usar el modo deshabilitado predeterminado.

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
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` y las
operaciones de receptor admitidas por este backend en `fencedOperations`. Usa
`omnitron --json cluster status` en automatización. `participant` distingue entre un
controlador, un worker inscrito y un daemon independiente. Los workers informan su
identidad inscrita. Un par heredado sin el servicio de diagnóstico produce
participación desconocida y un código de salida de CLI distinto de cero. La
comprobación previa de recuperación verifica por separado las capacidades del owner
del proceso y la evidencia retenida.
`term` es una cadena de época decimal, o `null` cuando no se ha observado autoridad.
Una observación expirada no tiene `leaderId`. El antiguo campo `votedFor` se ha
eliminado. La CLI informa la misma autoridad y los mismos motivos que se devuelven
a los diagnósticos de nodo de Console.

Si no se puede confirmar la liberación de un arrendamiento, la dimisión informa un
fallo; el controlador local permanece degradado y el arrendamiento de base de datos
expira con normalidad. Nunca afirma que otro controlador ya ha tomado el relevo. El
apagado del proceso también invalida los resultados pendientes de
adquisición/renovación antes de liberar la autoridad.

### Límite de actualización {#upgrade-boundary}

Prepara la expansión aditiva del esquema y conserva un artefacto de reversión
verificado antes de reemplazar un backend. Los procesos master/slave existentes no
necesitan tener habilitada la coordinación de clúster. No mezcles controladores
heredados de elección entre pares y controladores de arrendamiento en un plano de
control habilitado: deshabilita la elección heredada en todos sus participantes
antes de admitir el nuevo modo de coordinación. Este cambio por sí solo ni
transfiere cargas de trabajo en ejecución ni demuestra que una conmutación por
error con estado sea segura.

## Sincronización de configuración: `ConfigSyncService` {#config-sync--configsyncservice}

El daemon crea un rastreador de hashes de configuración cuando el arranque del
clúster tiene éxito en un controlador. El rastreador expone asistentes de
comparación y sincronización. La distribución automática de archivos de ecosistema
entre controladores no está conectada al arranque del daemon. Aprovisiona las
declaraciones revisadas en cada controlador de forma independiente.

## Servicio RPC `OmnitronFleet`: inventario de nodos {#omnitronfleet-rpc-service--node-inventory}

Distinto de los clústeres. Una flota es cualquier conjunto de nodos registrados; no
necesitan elección de líder.

| Método | Autenticación | Efecto |
| ------ | ---- | ------ |
| `listNodes()` | viewer | Todos los nodos de flota registrados |
| `getNode({nodeId})` | viewer | Un nodo por ID |
| `getSummary()` | viewer | Salud agregada, recuentos |
| `registerNode(registration)` | operator | Agregar un nodo a la flota |
| `removeNode({nodeId})` | operator | Eliminar |
| `setRole({nodeId, role})` | operator | Promover / degradar |
| `drainNode({nodeId})` | operator | Drenar cargas de trabajo de este nodo |

### `FleetNode` {#fleetnode}

```typescript
interface FleetNode {
  id:       string;
  hostname: string;
  address:  string;
  role:     'master' | 'slave';
  status:   'online' | 'offline' | 'draining';
  lastSeen: number;
  // ... metadata (CPU/RAM snapshots, app counts)
}
```

### Vitalidad de la flota {#fleet-liveness}

El planificador maestro actualiza su propia fila registrada en el intervalo de
comprobación de salud configurado. La salud y la conectividad remotas provienen de
comprobaciones contra nodos registrados y observaciones autenticadas de la malla.
Un llamador no puede actualizar la vitalidad de un nodo arbitrario proporcionando su
ID.

El umbral de detección de desconexión de la flota está controlado por
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs` (`90_000 ms` de forma
predeterminada).

## `OmnitronNodes`: gestión extendida de nodos {#omnitronnodes--extended-node-management}

El servicio de flota mantiene el registro en vivo; `OmnitronNodes` mantiene el
**inventario registrado** (nodos declarados, credenciales SSH, historial de salud).
Se solapan, pero cumplen propósitos diferentes.

Categorías clave de métodos:

- **Inventario**: `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode`.
- **Conectividad**: `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck`.
- **Historial**: `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries`.
- **SSH**: `listSshKeys`.
- **Configuración de comprobación**: `getCheckConfig`, `setCheckConfig` (tiempos de
  espera de ping/SSH/omnitron).

### Barras de tiempo de actividad {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` devuelve el historial de salud
agrupado en segmentos de tiempo. La aplicación web usa esto para las barras de
disponibilidad verde/amarillo/rojo.

| Parámetro | Predeterminado (método RPC) |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 min por segmento) |

Cada segmento informa el tiempo de actividad de ping / omnitron como un porcentaje
de `0.0–1.0`. (El worker del monitor de salud del daemon mantiene una ventana de
retención más larga —`retentionDays: 90`, `uptimeIntervalMs: 86_400_000`—, pero
esos parámetros rigen el almacenamiento de comprobaciones, no la creación de
ventanas predeterminada de este método).

## Sincronización de estado — servicio `OmnitronSync` {#state-sync--omnitronsync-service}

El mecanismo de replicación maestro-esclavo. Los esclavos recopilan localmente métricas, registros, trazas y eventos de alerta. El maestro extrae lotes a través de la conexión autenticada de Netron cada 15 segundos, los ingiere y luego acusa recibo de los ID aceptados, duplicados o descartados explícitamente. Las entradas fallidas permanecen pendientes.

| Método | Efecto |
| ------ | ------ |
| `drainBuffer({limit?})` | Lado del esclavo: extraer datos pendientes sin esperar a la sincronización periódica |
| `ackDrained({ids, receipt?})` | Liberar ID de forma atómica y registrar su resultado confirmado, descartado o sin verificar |
| `getSyncStatus()` | Bytes y antigüedad medidos de la cola, historial duradero de recibos, progreso contiguo y pérdidas registradas |

Para el historial retenido, utiliza `readUnverifiedMetrics` y `acknowledgeReconciliation` mediante la [reconciliación del controlador](#reconcile-historical-metric-receipts). Los métodos exclusivos para máquinas `issueAlertDrill` e `inspectAlertDrill` proporcionan el lado del trabajador de la [prueba de entrega de alertas](./observability.md#alert-drill).

### Credenciales de conexión {#connection-credentials}

Para los nodos registrados, el controlador siempre abre un túnel SSH de Xec hacia el demonio y presenta su token portador únicamente al receptor de loopback numérico. Un puerto TCP público accesible por sí solo únicamente permite una sonda de actividad. El marcador integrado de la malla emite una credencial `service_role` de cinco minutos para cada nodo. Renueva dicha credencial en el mismo par de Netron 30 segundos antes de su vencimiento, fusionando las llamadas concurrentes y las lecturas de latido. El túnel SSH y las operaciones en curso permanecen intactos. El nodo verifica de forma independiente la identidad firmada y su vencimiento en cada invocación.

La renovación de credenciales tiene un plazo límite de diez segundos. Un fallo impide el envío de la operación en espera y vuelve a conectarse con una credencial nueva; no vuelve a ejecutar una mutación de aplicación. Una firma rechazada borra el secreto de firma del nodo en caché, mientras que un tiempo de espera agotado en el transporte no afirma que el secreto sea incorrecto. El estado de la malla expone `credentialExpiresAt`, `credentialRefreshedAt` y `lastCredentialError`, sin incluir material de credenciales. La CLI y Console distinguen una identidad caducada de una conexión autenticada saludable.

Actualiza el maestro antes que los nodos al introducir la expiración de tokens por llamada: los maestros antiguos no pueden renovar la identidad de un par admitido. Un marcador personalizado puede proporcionar `refreshCredential` y `expiresAt`; las credenciales no renovables requieren una nueva conexión tras expirar. Una conexión simple sin autenticar puede sondear la actividad, pero no puede replicar.

La autenticación de la malla requiere que el demonio remoto confirme un principal `service_role` con un vencimiento finito. Un ping demuestra accesibilidad. Leer una versión de lanzamiento para la admisión, sondear una bandeja de salida y emitir comandos requieren todos el par autenticado. Múltiples ID de nodo registrados que apunten a la misma dirección de demonio dejan esa dirección no disponible para el control hasta que el registro sea inequívoco.

Los despliegues de stacks utilizan el mismo host, puerto e ID de nodo opcional del demonio registrado que la malla. Un fallo del registro o del almacén de confianza detiene el despliegue antes del envío por SSH.

Para el arranque inicial por SSH, compara la huella digital observada del host con una copia confiable independiente antes de aprobarla. La automatización utiliza el pin registrado para el host, el puerto SSH y el usuario exactos. Sin un pin, Xec requiere una entrada coincidente existente en el archivo `known_hosts` de la cuenta del controlador. Una máquina nueva necesita una decisión de confianza explícita antes de poder recibir credenciales. [Inspeccionar y aprobar una clave de host.](./terminal.md#verify-the-host-before-connecting)

### Configuración de sincronización — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:  number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?: number;     // 1_000 entries when a drain request omits its limit
}
```

Diseñada para una replicación con **consistencia eventual**:
- Los esclavos almacenan en búfer las categorías de datos habilitadas en SQLite WAL local con `synchronous=FULL`. El presupuesto de bytes configurado puede expulsar las entradas no entregadas más antiguas; estas pérdidas quedan registradas.
- La extracción del maestro se reanuda tras una reconexión autenticada; las entradas fallidas permanecen en el búfer.
- El reintento de conexión utiliza retroceso exponencial; los procesos de aplicación continúan de forma independiente.
- Lotes idempotentes: seguros para reintentar.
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

### Lectura separada de conexión, cola pendiente y entrega {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` y los detalles del nodo en Console utilizan la misma interpretación. Un canal RPC conectado demuestra accesibilidad, no replicación. Se requiere un estado reciente antes de que el maestro informe progreso. Una cola vacía está vaciada; un acuse de recibo reciente con una cola joven está al día. Datos pendientes antiguos indican que se está poniendo al día, y una cola sin un acuse de recibo reciente está atrasada. Las duraciones se miden en el nodo de origen para que la desincronización del reloj del host no invente retrasos.

Los nodos nuevos informan los bytes exactos de la carga útil en UTF-8. `bufferSize` cubre las cargas útiles pendientes; `retainedBufferSize` incluye también las entradas liberadas en espera de retención. Ninguno corresponde al tamaño en el sistema de archivos de SQLite, sus índices o WAL. Un singleton mantenido mediante disparadores transaccionales junto con búsquedas indexadas proporciona el estado sin escanear toda la cola en cada sondeo. Los esquemas heredados utilizan un respaldo medido.

El objeto opcional `evidence` sobrevive al reemplazo del demonio y a la retención normal:

| Campo | Significado |
| ----- | ----------- |
| `epoch`, `since`, `firstTrackedId` | Alcance del historial registrado; no se infiere ninguna garantía para datos anteriores |
| `producedThrough` | Secuencia local más alta generada en este búfer |
| `releasedThrough` | Secuencia contigua que ya no está pendiente; puede incluir descartes o expulsiones |
| `committedThrough` | Recibos de carga útil duraderos contiguos desde `firstTrackedId`; se detiene en una entrada pendiente, sin verificar o perdida |
| `committedRows` | Entradas confirmadas por una confirmación inicial en base de datos o una reconciliación posterior vinculada a la carga útil |
| `discardedRows` | Entradas rechazadas permanentemente y liberadas tras registrar el rechazo |
| `unverifiedRows` | Entradas liberadas sin prueba duradera de carga útil |
| `evictedRows` | Entradas no entregadas eliminadas por los límites del búfer local |
| `lastCommittedAt`, `lastLossAt` | Marcas de tiempo persistidas para confirmaciones validadas y pérdidas conocidas |
| `reconciliation` | Datos posteriores `verifiedRows`, `restoredRows`, `lastReconciledAt` y alcance de la prueba (`master` o `source`) |

Un recuento de `unverifiedRows` igual a cero cubre este epoch registrado desde `firstTrackedId`. Las filas más antiguas en búfer pueden tener `syncOutcome = NULL` porque su receptor es anterior a la contabilidad de recibos. Esa ausencia no establece ni persistencia ni pérdida; están fuera de esta frontera de reconciliación y no se certifican silenciosamente.

Estos campos de secuencia son cadenas de texto, preservando la precisión entera. La frontera anterior a la primera entrada rastreada significa que aún no se ha demostrado ningún recibo contiguo. Los contadores se aplican al epoch de seguimiento indicado. Las pérdidas permanecen visibles incluso cuando la cola queda vacía; un reinicio o una pasada de retención no debe borrarlas.

El maestro persiste el resultado de cada recibo en la misma transacción que sus datos. Una respuesta perdida y un lote repetido conservan ese resultado: un descarte previo nunca se convierte en un duplicado confirmado. Si falla el registro de un descarte, el origen mantiene esa entrada pendiente. A partir de la migración `015_persistent_metrics`, las métricas se escriben a través del adaptador PostgreSQL de Titan en esa misma transacción. Por lo tanto, los recibos exitosos demuestran que tanto la carga útil como su entrada en el registro contable se confirmaron. Se conservan la marca de tiempo de medición original y el nodo de origen autenticado.

En los demonios esclavos actualizados, el adaptador SQLite de Titan escribe el historial de gráficos y la bandeja de salida de replicación en una sola transacción. Una escritura fallida en la bandeja de salida revierte ambas operaciones; los reintentos con los mismos ID de muestra no encolan duplicados. Esto reemplaza la marca de agua de sondeo que podía omitir muestras retrasadas. La retención de gráficos nunca elimina entradas de la bandeja de salida no entregadas.

Los `unverifiedRows` históricos no se promueven automáticamente mediante una actualización. Un destino antiguo en memoria pudo haber recibido valores sin persistir sus muestras originales. Los nodos más antiguos pueden recibir nuevos recibos duraderos de inmediato, pero necesitan su propia actualización de backend para obtener la bandeja de salida local atómica. Los límites del búfer y los contadores de pérdidas conocidas siguen aplicándose; consulta los [diagnósticos de persistencia de métricas](./observability.md#metric-persistence-and-confirmation).

### Reconciliar recibos históricos de métricas {#reconcile-historical-metric-receipts}

Utiliza `omnitron --json node reconcile <node>` para inspeccionar las entradas de métricas retenidas y liberadas. Agrega `--restore` cuando se pretenda reparar el historial identificado. Las páginas están acotadas por entradas y bytes, fijan el epoch y la frontera de origen y devuelven un cursor keyset. La recopilación y replicación normales continúan de forma independiente.

Una muestra coincide únicamente cuando coinciden su nombre de métrica, aplicación, nodo de origen, etiquetas, marca de tiempo original y valor. Los gráficos remuestreados no son muestras exactas de origen. Reutilizar una identidad con contenido diferente hace fallar la transacción. El historial faltante se restaura utilizando la misma identidad de muestra estable y el mismo adaptador PostgreSQL de Titan que la ingesta normal. Restaurar un punto antiguo no reemplaza el último valor gauge.

El diario `sync_reconciliations` del maestro registra una nueva prueba `present` o `restored`, el hash de la carga útil, la identidad de la muestra, el epoch de origen, el resultado original del registro contable, el ID del recibo y la hora de verificación. Las muestras restauradas, las pruebas y los contadores de resumen se confirman juntos. Se conserva la afirmación original `sync_ingested`: una reparación actual no demuestra que el receptor heredado confirmara los datos en su entrega original.

En el origen, la prueba debe coincidir con la carga útil inmutable aún retenida y el epoch. Su diario, el decremento de `unverifiedRows` y el incremento de `committedRows` se confirman en una sola transacción SQLite WAL/FULL. El acuse de recibo reserva el escritor de SQLite antes de leer la instantánea de origen, por lo que la ingesta concurrente en vivo no puede invalidar una actualización diferida de lectura a escritura. Los campos originales `syncOutcome` y `syncedAt` permanecen sin cambios. Las páginas repetidas y las respuestas perdidas no pueden contar ni restaurar una entrada dos veces. Reintenta el mismo cursor tras un fallo; no se necesita restablecer la cola ni restaurar la base de datos. Otras categorías, cargas útiles depuradas, entradas rechazadas, contenido en conflicto y otro epoch no pueden certificarse mediante esta ruta de recuperación de métricas.

El diario opcional tiene su propio historial `sync_reconciliation_migrations` verificado con suma de comprobación, utilizando el ejecutor público de migraciones de Omnitron a través de Titan/Kysera. Añade dos tablas y deja sin cambios el registro principal. Un worker revisado compilado con el mismo código puede reconciliar un nodo más antiguo junto con su demonio en ejecución, sin cambiar la propiedad de la aplicación ni las unidades de servicio. Fija y verifica el worker, utiliza las dependencias nativas existentes del nodo y prueba primero reabrir su base de datos con el tiempo de ejecución más antiguo. La CLI normal usa RPC y nunca instala un worker implícitamente.

La restauración respeta `monitoring.metrics.historyMaxAge`; los datos ya confirmados que faltan tras la retención no se resucitan silenciosamente. Una prueba registra una confirmación pasada, no la retención indefinida de la carga útil ni la disponibilidad de réplicas o copias de seguridad. Los diarios de pruebas retienen hashes e identidades de forma independiente de la retención de gráficos y colas, sin cargas útiles completas. Mientras permanezca cualquier brecha histórica sin resolver o pérdida registrada, la frontera contigua es conservadora y puede permanecer en su límite anterior. Solo avanza más allá de esa incertidumbre cuando todas las brechas quedan resueltas y no queda ninguna pérdida conocida. La CLI y Console distinguen los recuentos verificados/restaurados del historial sin resolver; un diario de pruebas ilegible sigue siendo un error de diagnóstico explícito.

### Historial previo a los recibos de entrega {#history-before-delivery-receipts}

Los datos anteriores a `firstTrackedId` no tienen una prueba original de entrega duradera. El comando ordinario `node reconcile` permanece deliberadamente dentro de la frontera rastreada. Una auditoría independiente del historial retenido puede establecer qué existe ahora sin reescribir las afirmaciones originales ni retroceder esa frontera.

Siga este orden al recuperar historial heredado:

1. Conserve instantáneas consistentes de SQLite en sus nodos de origen antes de que la retención de la cola elimine más evidencia. Inventaríe las instantáneas más antiguas y las copias de seguridad de PostgreSQL; excluya las bases de datos de validación y los registros sintéticos de pruebas de humo.
2. Verifique las identidades de origen superpuestas frente a su contenido completo. Una las instantáneas repetidas mediante la secuencia de búfer original o el UUID del registro. Registre los hashes de los archivos de origen, los límites temporales exactos, los conteos de filas y cualquier rango de secuencia faltante.
3. Inspeccione páginas acotadas frente al destino. Una métrica debe coincidir con su nombre original, valor, marca de tiempo y etiquetas normalizadas. Un indicador remuestreado no es una medición original. Los registros antiguos de SQLite retenían milisegundos en lugar de su secuencia transmitida en microsegundos: compare con la precisión retenida, incluidos todos los campos estructurados y el número de registros iguales.
4. Restaure únicamente los registros elegibles faltantes. `reconcileHistoryPage` utiliza el adaptador de transacciones de PostgreSQL de Titan; las cargas útiles, las pruebas de página y los contadores de progreso se confirman junto con la configuración duradera de PostgreSQL. Mantenga explícitos el transporte autenticado, el entorno de ejecución nativo y los presupuestos de memoria/página en el worker de mantenimiento revisado. El daemon nunca instala ni ejecuta uno de forma implícita.
5. Repita una comparación de contenido de solo lectura después de la recuperación. Conserve las instantáneas y el informe de auditoría, incluido cualquier rango sin resolver o limitación de precisión.

Los archivos sin procesar pueden aportar eventos adicionales ausentes en las instantáneas de la base de datos. Conserve los archivos originales en su host, incluido un rango fijo de bytes para los archivos activos. Importe únicamente registros con una marca de tiempo absoluta confiable y una identidad de evento inequívoca. Compruebe tanto el contenido estructurado completo como la hora y el mensaje del evento existente antes de insertar: una discrepancia de metadatos es un caso explícito sin resolver, no un permiso para añadir un duplicado o sobrescribir la fila antigua. Mantenga archivadas las líneas sin fecha y los registros multilínea incompletos; un conteo de líneas físicas no es un conteo de eventos perdidos.

Una colisión de hora/mensaje solo puede resolverse con evidencia adicional de identidad. Por ejemplo, dos registros de ciclo de vida adyacentes pueden nombrar valores de `workerId` diferentes en el mismo milisegundo. Compare las líneas originales, sus hashes y todos los campos almacenados antes de tratarlos como dos eventos. Un valor de metadatos diferente por sí solo no establece si el evento falta o si el mismo evento fue transformado.

Registre una recuperación revisada como un nuevo `HistoryManifest` con `resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (de `historyGapDigest`), `evidenceDigest` y una `explanation` concisa. La referencia debe coincidir con un origen ya verificado en el mismo nodo y categoría, con un conteo de brechas positivo conocido igual al conteo esperado del nuevo origen. El manifiesto original y las pruebas de página permanecen sin cambios. Los conteos desconocidos, las huellas digitales modificadas, las recuperaciones en conflicto y los registros expirados no pueden cerrar una brecha. Solo la transacción final con cada fila esperada y la cadena de hashes correcta expone la prueba de recuperación independiente. Estas son operaciones de mantenimiento revisadas, no una nueva RPC que acepte indicadores de resolución arbitrarios.

`sync_history_sources` almacena manifiestos inmutables y progreso; `sync_history_pages` almacena hashes de página ordenados y resultados de confirmación. Su historial de migraciones separado con suma de verificación utiliza el ejecutor de Omnitron/Titan/Kysera. Las páginas forman una cadena de hashes cuyo resumen final y conteo total de filas deben coincidir con el manifiesto de origen. Una respuesta perdida puede volver a reproducir la misma página; los datos modificados, una cadena rota o una identidad en conflicto hacen fallar la transacción. Una importación parcial permanece explícitamente parcial. La ingesta normal, los indicadores en vivo, los contadores de origen y la propiedad de las aplicaciones no se ven afectados.

Inspeccione la cobertura con `omnitron node check <node>` o expanda **Historial previo a los recibos · cobertura y brechas** en los diagnósticos de nodo de Console. Ambos leen el mismo DTO `history`: límites temporales de origen, filas comprobadas/esperadas, conteos presentes/restaurados, hora de verificación, precisión de marca de tiempo retenida y brechas explícitas. Una brecha recuperada muestra su explicación, hora de verificación e ID de origen independiente bajo `resolved`; las brechas sin resolver permanecen visibles. Un rango de origen verificado no certifica el historial anterior. Un número desconocido de filas faltantes sigue siendo desconocido; una cola vacía no puede convertirlo en cero.

Respete la política de retención configurada durante la reparación. La recuperación de métricas rechaza puntos más allá de su horizonte de historial. Los registros faltantes fuera del horizonte de registros seleccionado se cuentan como `expiredRows` y permanecen en los archivos de origen conservados; no se reinsertan solo para volver a podarse. Las pruebas de confirmación describen una auditoría en un momento particular, no la retención permanente de cada carga útil. Las copias de seguridad de la base de datos pueden demostrar de forma independiente los UUID de registro existentes y su contenido completo sin crear una segunda copia en la tabla activa.

### Paquetes nativos reproducibles de nodos {#reproducible-native-node-bundles}

Prepare las actualizaciones nativas del daemon junto a la versión en ejecución. Un paquete que incluye `package-lock.json` se instala con `npm ci --omit=dev`; el instalador rechaza cualquier cambio en ese archivo de bloqueo antes de publicar el directorio candidato. Los paquetes más antiguos sin bloqueo conservan su ruta de instalación, pero sus versiones de dependencias transitivas no están congeladas. Incluya y valide un archivo de bloqueo al preparar un despliegue repetible de la flota.

La instalación y la activación están separadas. La instalación verifica el hash del archivo, instala en un directorio hermano nuevo, ejecuta su CLI y registra el árbol de dependencias resultante. Reutilizar esa versión verifica su recibo de instalación completo. No repara una versión en ejecución en su sitio. Las dependencias nativas deben compilarse y probarse contra el sistema operativo, la arquitectura y el entorno de ejecución Node del destino; un entorno de ejecución congelado de macOS no es un paquete de Linux.

Un daemon que todavía posee procesos de aplicación necesita un reinicio controlado para una actualización completa del nodo. Capture primero el inventario exacto de aplicaciones en ejecución y detenidas, la política de arranque del proyecto, la versión actual del framework, la unidad de servicio, el estado privado y la cola de replicación. Cada aplicación debe declarar si sus dependencias son independientes o proporcionar un contrato reversible de vinculación de framework. Verifique tanto la vinculación candidata como la restauración de la vinculación anterior en copias aisladas antes del mantenimiento. Conserve las versiones de aplicaciones, las credenciales y los datos durante la reversión; nunca restaure una base de datos de replicación antigua sobre entradas recopiladas después de la copia de seguridad.

Antes de la activación, Omnitron lee en disco las declaraciones de arranque de las aplicaciones previamente en línea con el lector aislado del candidato, el ejecutable Node de servicio, los argumentos de precarga, el directorio de trabajo y el entorno privado. Una lectura fallida rechaza la transición antes de que se detenga cualquier proceso o se vuelva a vincular una dependencia; la CLI y Console reciben el mismo fallo de actualización. El entorno permanece en el nodo y no se escribe en el inventario ni en los recibos de recuperación. Las rutas de arranque idénticas se comprueban una sola vez, las aplicaciones fuera de línea no se importan y las aplicaciones clásicas siguen cubiertas por sus contratos de vinculación y salud. La lectura tiene un plazo total de dos minutos. Esto valida el cargador frente a las vinculaciones de aplicación actuales; no sustituye probar las vinculaciones candidatas en copias aisladas.

Una lectura de declaración no importa todos los módulos de worker. Antes de cambiar un entorno de ejecución de aplicación aislado o fijado, verifique su grafo completo de dependencias npm físicas, así como los hashes de paquetes y los complementos nativos. Una dependencia declarada como `process`, `buffer` o `events` es un paquete npm aunque Node tenga un módulo integrado con el mismo nombre; un manifiesto que sustituye el módulo integrado puede superar una comprobación de hash mientras falla en una importación como `process/`. Mantenga el verificador y la instantánea de dependencias de cada registro junto con sus artefactos, y rechace las instantáneas incompletas antes de detener las aplicaciones.

Actualice un nodo a la vez. Verifique la salud, la autenticación RPC y el progreso de replicación de cada aplicación que estaba en ejecución antes de pasar al siguiente nodo. Un daemon en ejecución por sí solo no satisface esta comprobación. El [flujo de trabajo de transferencia de backend](./backend-handoff.md) queda disponible solo después de una transición de propietario residente preparada por separado; una actualización normal de paquete no cambia silenciosamente la propiedad del proceso ni la cuenta del sistema.

### Actualizaciones continuas y reemplazo de bases de datos {#rolling-upgrades-and-database-replacement}

Actualice el maestro y los nodos de forma independiente. Los maestros nuevos adjuntan un recibo versionado con `committedIds` y `discardedIds`; los nodos antiguos ignoran el campo adicional. Los nodos nuevos siguen aceptando confirmaciones antiguas y las registran como no verificadas. Un worker que solo envía mediante push a un receptor personalizado debe admitir pull autenticado antes de actualizar su controlador. Compruebe que haya un estado de malla reciente y un recibo nuevo antes de avanzar con el despliegue.

Los ID pendientes existentes permanecen sin cambios durante la migración de SQLite. Las entradas añadidas recientemente utilizan una época de búfer aleatoria persistente y una secuencia en la red. Por lo tanto, una base de datos local nueva no puede colisionar con los ID de la base de datos anterior en el libro mayor del maestro. Se rechaza un recibo de otra época. Restaurar una instantánea de base de datos no equivale a crear una base de datos nueva: restaure todo su estado en conjunto y coordine la reproducción con el maestro. No copie tablas ni restablezca secuencias manualmente.

La evidencia en SQLite utiliza el ejecutor público de migraciones de Omnitron, respaldado por Titan y Kysera. Los cambios de esquema y el historial de migraciones se confirman juntos. La migración es aditiva y no tiene reversión automática destructiva. Los maestros más antiguos pueden confirmar lotes de nodos nuevos, pero sus recibos permanecen sin verificar. Después de que un nodo comienza a emitir ID calificados por época, degradar su binario requiere un plan de compatibilidad explícito: un productor más antiguo volvería a los ID numéricos y podría reenviar una entrada pendiente bajo una clave de libro mayor diferente. Las comprobaciones de compatibilidad del backend cubren los registros de migración tanto del maestro como del nodo local. La migración del maestro `014_replication_receipts` marca los resultados históricos como no verificados porque los descartes anteriores no pueden inferirse de manera confiable. El libro mayor de deduplicación tiene una ventana de retención; no es un archivo ilimitado de entrega exactamente una vez.

## Entregar una actualización del sistema Linux {#linux-system-delivery}

Un host Linux registrado puede recibir un operador calificado y un plan de host
mientras sus servicios actuales siguen en ejecución. Trate la entrega y la activación
como aprobaciones separadas. Utilice una cuenta de administrador y conserve los ID
de bandeja de entrada, los resúmenes de manifiesto y las revisiones originales de cada host.

| Etapa | Comando | Evidencia a conservar |
| --- | --- | --- |
| Identificar el host | `omnitron fleet rollout delivery-recipient <node>` | Registro administrativo fijado. Esto lee el registro del controlador sin contactar al nodo. |
| Admitir el archivo del receptor | `omnitron fleet rollout import-receiver-catalog <directory>` | Revisión del catálogo local del archivo original y prueba de calificación independiente. |
| Vincular el receptor | `omnitron fleet rollout import-receiver <binding>` | ID de bandeja de entrada local y manifiesto para el destinatario seleccionado. |
| Instalar el receptor | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` devuelve un resumen. `install` e `inspect` requieren ese resumen y el manifiesto original. La instalación deja sin cambios la selección de tiempo de ejecución. |
| Importar un operador o plan | `omnitron fleet rollout delivery-import <binding>` | Una bandeja de entrada local y un manifiesto independientes para cada entrega. |
| Entregar las entradas | `omnitron fleet rollout delivery <operation> <inboxId>` | Conserve el resumen del destinatario obtenido de `review`. Úselo para `operator` o `plan` y para `inbox-status` o `inspect` posteriores. |
| Revisar el cambio | `omnitron fleet rollout system-transition prepare <inboxId>` | Utilice la bandeja de entrada de **plan**, su manifiesto, la revisión del destinatario y la revisión de selección nativa. Verifique las pilas (stacks) devueltas y los recuentos de aplicaciones y contenedores antes de aprobar. |

Estos son nombres de comandos. Utilice `--help` en la CLI fijada para consultar las entradas requeridas.
Solo `apply` de la transición puede solicitar el cambio revisado. Tanto `apply`
como `recover` requieren el resumen de preparación original en `--review`, además
del resumen del destinatario en `--recipient-review`.

**Si se pierde una respuesta**, conserve la misma bandeja de entrada. Para una instalación de receptor, utilice
`receiver inspect`. Para una entrega pasiva, compare `delivery inbox-status`
con `delivery inspect`. Para una transición, verifique la instancia original y
los recibos del operador antes de considerar la recuperación. Enviar otra solicitud de aplicación
puede interrumpir un cambio que ya está en curso.

### Dónde toma el control el host {#linux-host-operations}

En el destinatario, `omnitron service system-delivery` verifica el endpoint
inscrito, la cuenta y la instancia física antes de recibir archivos.
`omnitron service system-transition` supervisa una transición de par de systemd
revisada. La conciliación del lado del host puede inspeccionar una operación interrumpida.
El arranque hacia adelante tras un reemplazo externo requiere un resumen `review-forward`
independiente. `omnitron service system-transition-worker` es un trabajador oculto
iniciado por la maquinaria de transición. No lo invoque manualmente.

Consulte la [guía de actualización de host 0.4.39](https://github.com/omnitron-dev/omni/blob/v0.4.39/apps/omnitron/HOST-UPGRADES.md)
para conocer las entradas de calificación, las condiciones de admisión y los procedimientos de recuperación.

## Patrones multirregión {#multi-region-patterns}

Utilice un ID de clúster y una base de datos de autoridad distintos por cada región independiente. Un
único plano de control entre regiones requiere que cada participante alcance el mismo
nodo primario con permiso de escritura dentro de su presupuesto de concesión (lease). Los nodos administrados de forma independiente pueden
usar el inventario y la replicación de la flota sin inscribirse en un clúster.

## Pérdida de conectividad y conmutación por error de la base de datos {#connectivity-loss-and-database-failover}

Un controlador particionado pierde su autoridad utilizable cuando falla la renovación o vence el
plazo límite local. Un trabajador que no puede leer el primario autoritativo
rechaza un nuevo efecto de detención. Un nodo en espera legible no puede autorizar una detención.
Después de una recuperación de la base de datos, compare el historial de concesiones restaurado con las épocas
aceptadas por los destinatarios. Una época anterior o una encarnación en conflicto en la misma
época requiere conciliación. Conserve los propietarios de aplicaciones existentes e inspeccione
los recibos del nodo antes de reintentar una operación parcial.

## Operaciones {#operations}

| Objetivo | Comando |
| -------- | ------- |
| Comprobar el estado del clúster | `omnitron cluster status` |
| Liberar el liderazgo actual (administrador) | `omnitron cluster step-down` |
| Registrar un nodo | `omnitron node add --name N --host H ...` |
| Comprobar todos los nodos | `omnitron node check` |
| Drenar un nodo | `omnitron --json` y luego `OmnitronFleet.drainNode` (aún sin atajo en la CLI) |
| Conectividad por nodo | `omnitron node check <id>` |
| Estado de la flota | `omnitron fleet status` |
| Salud de la flota | `omnitron fleet health` |
| Métricas de la flota | `omnitron fleet metrics` |

## Antipatrones {#anti-patterns}

- **Tratar un líder observado como autorización para un efecto posterior.** Exija
  una época actual en la transacción de base de datos o en el destinatario remoto.
- **Bases de datos independientes para controladores en un mismo espacio de nombres de coordinación.** Todos
  los contendientes deben usar una única autoridad con permiso de escritura cuya recuperación preserve las épocas.
- **Mezclar la votación heredada entre pares con concesiones de PostgreSQL.** Realice la transición de todos los participantes
  habilitados mediante un plan revisado antes de admitir trabajo coordinado.
- **Eliminar filas de concesiones vencidas.** Esto restablece las épocas de aislamiento (fencing); libere la propiedad
  sin eliminar su historial.
- **Esperas ilimitadas de grupo de conexiones o bloqueos.** Configure plazos límite finitos para la adquisición del grupo;
  las operaciones de concesión ya acotan las sentencias SQL y las esperas de bloqueo.
- **Tratar `OmnitronSync` como una RPC de baja latencia.** Es replicación por lotes
  con una cadencia nominal de extracción del maestro de 15 s. Para la coordinación en tiempo real
  entre demonios, utilice RPC directa al servicio correspondiente.
- **Editar el `state.json` de un esclavo esperando que se propague.**
  Los esclavos dependen de la configuración del maestro. Las ediciones se sobrescriben en
  la siguiente sincronización.

## Véase también {#see-also}

- [Arquitectura](./architecture.md#cluster-subsystem) — dónde
  encaja el clúster
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Referencia de servicios](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Demonio](./daemon.md#daemon-configuration) — campos de configuración del clúster
