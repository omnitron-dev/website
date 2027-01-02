---
sidebar_position: 6
id: "es/omnitron/services-reference"
slug: "/es/docs/omnitron/services-reference"
title: "Referencia de servicios"
description: "Todos los servicios RPC expuestos por el daemon — nombres, métodos y roles."
locale: "es"
canonicalId: "omnitron/services-reference"
canonicalSha256: "96e25077d64ae1e5"
---

# Referencia de servicios {#services-reference}

Consulta el ID de servicio y el recuento de métodos públicos para el [código fuente indexado](../reference/api-index.mdx) a continuación. Los roles, las restricciones de transporte y los módulos habilitados determinan qué llamadas puede realizar un cliente. Un administrador local y un par inscrito utilizan servicios diferentes para revisar una transferencia de flujo. [Autenticación del daemon](./daemon.md#auth-flow)

Vuelve a comprobar esta página desde la raíz del repositorio del sitio web, reemplazando la ruta de ejemplo
por tu copia de trabajo del código fuente de Omni obtenida por separado:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

La comprobación lee cada clase de servicio y sus propios métodos `@Public` del daemon y del servicio de salud importado de Titan, y luego los compara con la tabla. Consulta las
[instrucciones de descarga del código fuente](../community/contributing.md#work-on-the-documentation).

## Índice rápido {#quick-index}

| Archivo | ID de servicio (Netron) | Métodos | Control de rol (típico) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | lectura del plano de control (estado); administrador local de Unix (dirección de control y publicación de Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (permisos efectivos) + admin (cuentas) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + sesión humana activa / CLI local de confianza |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (lectura + confirmaciones de lectura propias) + operator (mutación) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | mixto (5 allowAnonymous; 2 autenticados) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (lectura) + admin (mutación) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (historial) + operator (despliegue/reversión) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (suscripción, cancelación de suscripción, estadísticas) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Lecturas de viewer, inventario y bloqueos de ubicación de operator (`drainNode`/`resumeNode`), liberación sin conexión de admin |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Los operadores previsualizan grafos y envían propuestas de sala. Los administradores gestionan activaciones, entregas y confirmaciones de lectura. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | El administrador prepara, invita, revoca, entrega y comprueba el acuse de recibo del controlador receptor. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Identidad de servicio inscrita y admisión de transferencia para sondeo entre pares y acuse de recibo. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Inventario y observaciones de almacenamiento de viewer, control de contenedores de operator, admisión de almacenamiento del plano de control, acciones restringidas de host y puerta de enlace |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer para consultas de registros y estadísticas, `service_role` para `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 56 | Inventario de viewer, operaciones de paquetes de operator, reparación de admin, simulacros, transiciones del sistema y actualizaciones de pares de gestor de usuarios Linux |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Cada operación comprueba su identidad inscrita, firma o prueba específica de la ceremonia. [Recuperación de propietario](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + sesión humana activa / CLI local de confianza |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Lecturas y revisiones de detención de viewer; ciclo de vida, revisiones de inicio y comprobaciones de lanzamiento de operator; el administrador gestiona registros, revisiones de host/migración/ubicación, recargas locales de puerta de enlace, migraciones de lanzamiento preparadas, migraciones aditivas de PostgreSQL revisadas y protocolo de destinatario de credenciales de máquina |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventario de viewer, previsualización de pruebas, registros, compilación y atestación de operator, depuración y anulaciones de admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrador de instancia a través del socket Unix local privado. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Acciones de sala de operator, herramientas con alcance de turno y adaptadores conectados localmente. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Lecturas del plano de control, reparación restringida y operaciones de simulacro solo para máquinas |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (lectura); operator/admin (ingesta) |

La participación en el clúster se expone en controladores, workers y daemons independientes:

| Archivo | ID de servicio (Netron) | Métodos | Control de rol |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | lecturas autenticadas y renuncia del administrador |

Además del supervisor principal:

| Archivo | ID de servicio | Métodos | Control de rol |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | mixto — consulta [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

El daemon expone su fachada de métricas protegida por roles e importa el servicio de salud de Titan:

| Archivo | ID de servicio | Métodos | Control de rol |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Lecturas de viewer/plano de control (incluido `getStorageStatus`); `flush` de operator/plano de control; `cleanup` y `evictApp` de admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` y `ready` públicos; 5 métodos detallados requieren acceso de lectura del plano de control |

`OmnitronMetrics` requiere autorización para cada método. Usa `omnitron doctor` para comprobar qué métodos de diagnóstico expone un daemon concreto a una conexión no autenticada. Informa de la exposición observada como `auth.anonymous-surface`.

## Convención de nombres {#naming-convention}

La mayoría de los ID de servicio utilizan el formato PascalCase `Omnitron<Subsystem>` sin
sufijo de versión. `Health@1.0.0` es la excepción y no se va a
renombrar: el ID corresponde a la forma versionada propia de Netron, declarada por
`@omnitron-dev/titan-health` para cada aplicación que importa el
módulo, por lo que no corresponde a omnitron cambiarlo. Consúltalo incluyendo el
sufijo.

## Qué enumera `availableServices` {#what-availableservices-lists}

Cuando `query_interface` falla, el daemon registra los ID que sí posee.
Esa lista es un **superconjunto** de esta página: las aplicaciones gestionadas registran
sus propios servicios en el mismo registro de Netron. Una aplicación puede
registrar `TransformWorker` junto con los propios servicios del daemon.
Un nombre en esa lista no es prueba de que sea un servicio del daemon, y su ausencia
en esta página no es prueba de una omisión.

Consulta los servicios mediante el mecanismo estándar de interfaz de Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

La CLI y la aplicación web hacen exactamente esto internamente. Las interfaces de cliente
tipadas para los servicios del daemon se publican desde
`@omnitron-dev/omnitron/dto/services` (incluidas `IDaemonService`,
`IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`,
`IOmnitronInfraService`, `IOmnitronDeployService`, `IOmnitronNodesService`,
`IOmnitronReleaseService`, `IOmnitronPipelinesService`, `IOmnitronAlertsService`,
`IOmnitronFleetService`, `IOmnitronMetricsService`, `IOmnitronFlowsService`,
`IOmnitronStudioService`, `IOmnitronFilesService`, `ITelemetryResetService`,
entre otras); los servicios IPC internos y privados del daemon/guardián en sockets Unix
locales dedicados (`OmnitronBackendControl`, `OmnitronExecution`, `OmnitronSupervisor`,
`OmnitronPreservedDataOwner`) no están expuestos en el bus público del daemon.

## Resumen por servicio {#per-service-summary}

Cada subsección enumera los métodos que puedes invocar directamente. Para consultar los tipos completos de parámetros y retorno, consulta `src/services/<name>.rpc-service.ts` y los tipos de `src/shared/dto/` que importa.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Reglas de alerta y entrega para umbrales definidos por el operador (la métrica supera un valor, la aplicación falló N veces, etc.).

| Método | Efecto |
| ------ | ------ |
| `getRules()` | Todas las reglas de alerta |
| `createRule(...)` | Define una nueva regla |
| `updateRule({id, expectedRevision?, ...})` | Actualiza parcialmente una regla (`expectedRevision` opcional protege frente a ediciones concurrentes) |
| `deleteRule({id, expectedRevision?})` | Elimina una regla (`AlertRuleTarget` con `expectedRevision` opcional) |
| `getEvents({ruleId?, status?, limit?})` | Eventos de alertas disparadas |
| `acknowledgeAlert({alertId})` | Marca como reconocida (el usuario que reconoce se deriva de la sesión autenticada) |
| `getActiveAlerts({limit?, inboxFor?})` | Alertas activas sin resolver en este momento (pasa `inboxFor` para proyectar el estado de lectura por usuario) |
| `markNotificationsRead({inboxFor, ids})` | Persiste los recibos de lectura de la bandeja de alertas por usuario (`viewer`+) |
| `getSummary()` | Recuentos agregados (abiertas / reconocidas / resueltas) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Autenticación de usuarios, gestión de sesiones y emisión de JWT.

| Método | Efecto |
| ------ | ------ |
| `signIn(credentials)` | Inicia una sesión; devuelve JWT + id de sesión |
| `validateToken({token})` | Verifica un JWT; devuelve los claims |
| `validateSession({sessionId})` | Verifica un id de sesión |
| `refreshSession({sessionId})` | Renueva la expiración de la sesión |
| `signOut({sessionId})` | Cierra la sesión |
| `getActiveSessions()` | Lista las sesiones activas propias del invocador |
| `changePassword({oldPassword, newPassword})` | Cambio de contraseña de autoservicio |

`signIn`, `validateToken`, `validateSession`, `refreshSession` y
`signOut` son todos `allowAnonymous` (el id de sesión / token es la
credencial). `getActiveSessions` y `changePassword` son
`@Public({ auth: true })` — cualquier invocador autenticado, operando sobre
su propia identidad (sin restricción exclusiva para administradores).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Respaldo de bases de datos, restauración y programación.

| Método | Efecto |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Respaldo único de una base de datos |
| `createArtifactBackup({project, stack, kind, bucket?})` | Captura los `storage-objects` (bucket explícito) o `tor-keys` de un stack |
| `createAllBackups(...)` | Respalda todas las bases de datos registradas |
| `createFullBackup(...)` | Respaldo completo incluyendo estado ajeno a la base de datos |
| `listBackups({database?})` | Lista los respaldos disponibles |
| `restoreBackup({backupId, operationId?})` | Restaura a partir de un respaldo |
| `deleteBackup({backupId})` | Elimina un archivo de respaldo |
| `setSchedule({database, cron})` | Configura respaldos recurrentes |
| `getSchedule({database})` | Lee la programación actual |
| `listSchedules()` | Todas las programaciones configuradas |
| `getBackupStatus()` | Presupuesto efectivo de transferencia de bases de datos, resultados de programaciones, próximas ejecuciones y cobertura de stacks |
| `removeSchedule({database})` | Elimina una programación |
| `listOperations()` | Recibos pendientes de respaldo y restauración, incluidos los respaldos desconocidos revisados |
| `getOperation({id})` | Lee un recibo de operación retenido, o `null` si no existe |
| `cancelOperation({id, revision})` | Solicita la cancelación de la revisión exacta de operación revisada |
| `reconcileOperation({id, revision})` | Inspecciona la evidencia de ejecución retenida tras perderse la propiedad del backend; nunca vuelve a ejecutar el efecto |
| `acknowledgeUnknownBackup({id, revision, reason})` | Registra la decisión de un administrador de permitir un nuevo respaldo preservando el resultado desconocido y la restricción de restauración; disponible desde 0.4.13 |

Controlado mediante comandos `omnitron backup`. Las lecturas (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) requieren
`viewer`; toda mutación requiere `admin`.

Un ID de operación identifica un intento;
reutilizarlo no vuelve a ejecutar el respaldo ni la restauración. Lee el último recibo
antes de cancelar o conciliar: una revisión modificada es rechazada. La cancelación
puede devolver `cancelling` o `unknown` mientras la finalización no esté confirmada, y no
deshace las escrituras en base de datos ya aplicadas por una restauración. La conciliación observa el
recurso de ejecución registrado; no puede inferir éxito a partir de un proceso ausente ni
volver a ejecutar una operación no confirmada. La revisión administrativa registra el actor autenticado
y la revisión exacta; no certifica un archivo ni detiene un ejecutor. Consulta
[revisión de respaldo desconocido](./cli.md#backup-unknown-review) para la admisión en línea/sin conexión
y el requisito de runtime compatible.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Acceso de compatibilidad a registros heredados de operaciones por aplicación.

| Método | Efecto |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Rechaza: usa el flujo de trabajo de despliegue de release/stack |
| `rollback({app, deployedBy?})` | Rechaza antes de cualquier mutación; selecciona el release anterior mediante el flujo de trabajo de stack |
| `getHistory({app?, limit?})` | Registros retenidos de operaciones heredadas; las etiquetas no son evidencia de artefacto |
| `listDeployableApps()` | Lista vacía: no hay ningún ejecutor de artefactos por aplicación instalado |

Las etiquetas de estrategia históricas se conservan como solicitudes registradas, no como evidencia de un despliegue implementado.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Descubrimiento de destinos gestionados por Omnitron mediante Docker y SSH.

| Método | Efecto |
| ------ | ------ |
| `discoverContainers()` | Escanea Docker local |
| `discoverNodes({hosts})` | Escanea por SSH los hosts indicados |
| `scanAll()` | Escaneo combinado |

Usado por `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Bus de eventos entre procesos sobre Netron. La aplicación web se suscribe aquí para
actualizaciones de interfaz en vivo.

| Método | Efecto |
| ------ | ------ |
| `subscribe({channels, ...})` | Registra un suscriptor; devuelve `subscriberId` |
| `unsubscribe()` | Elimina la suscripción perteneciente a la conexión invocadora |
| `getStats()` | Recuento de suscriptores |

Los tres métodos admiten espectadores (`viewer`). La publicación es interna al daemon.

Las constantes de canal tipadas y las cargas útiles de eventos se exportan desde
`@omnitron-dev/omnitron/dto/events` (`APP_EVENTS`, `INFRA_EVENTS`,
`ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`,
`NODE_EVENTS`, `DAEMON_EVENTS` — incluido `DAEMON_EVENTS.INBOX_CHANGED` =
`'daemon.inbox_changed'` — `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` =
`'omnitron:event'`, además de los tipos `DaemonEvent<T>` y `EventChannel`):

```typescript
import {
  APP_EVENTS,
  ALERT_EVENTS,
  DAEMON_EVENT_TASK,
  type DaemonEvent,
  type EventChannel,
} from '@omnitron-dev/omnitron/dto/events';

const channels: EventChannel[] = [
  APP_EVENTS.STARTED,
  APP_EVENTS.CRASHED,
  ALERT_EVENTS.FIRED,
];

function handleDaemonEvent(event: DaemonEvent) {
  if (event.channel === ALERT_EVENTS.FIRED) {
    console.warn(`[${DAEMON_EVENT_TASK}]`, event.data);
  }
}
```

### `OmnitronFleet` — `fleet.rpc-service.ts` {#omnitronfleet--fleetrpc-servicets}

Operaciones de flota entre nodos: registrar nodos, drenar, asignar roles.

| Método | Efecto |
| ------ | ------ |
| `listNodes()` | Todos los nodos registrados |
| `getNode({nodeId})` | Inspecciona un nodo |
| `getSummary()` | Salud / recuentos agregados |
| `registerNode(registration)` | Añade un nodo a la flota |
| `removeNode({nodeId})` | Elimina |
| `setRole({nodeId, role})` | Promueve / degrada un nodo |
| `drainNode({nodeId})` | Coloca una retención de ubicación de endpoint (`{ success, drainRevision }`); los procesos en ejecución permanecen activos |
| `resumeNode({nodeId, drainRevision})` | Levanta una retención de ubicación cuando el nodo tiene un heartbeat reciente (`<= 30s`) y un `drainRevision` coincidente (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Levanta una retención de ubicación en un nodo sin conexión y lo marca como offline (`admin`) |

Las lecturas (`listNodes`, `getNode`, `getSummary`) requieren `viewer`;
las actualizaciones de inventario y retenciones de ubicación (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
requieren `operator`; `releaseOfflineNode` requiere `admin`. El planificador registra la vitalidad local frente a su propio registro.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Sondas de salud activas: ejecuta comprobaciones HTTP / TCP / BD bajo demanda.

| Método | Efecto |
| ------ | ------ |
| `checkApp({appName, port?})` | Sondea una aplicación |
| `checkApps()` | Sondea todas las aplicaciones |
| `checkInfrastructure()` | Sondea Postgres / Redis / etc. |
| `checkAll()` | Informe completo de salud de la plataforma |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inventario de infraestructura aprovisionada, control de contenedores e ingress propiedad del host.

| Método | Efecto |
| ------ | ------ |
| `getState()` | Estado completo de la infraestructura (contenedores, variables de entorno, redes) |
| `listContainers({owner?}?)` | Todos los contenedores gestionados (filtro `owner` opcional) |
| `getConnectionInfo({service, project?, stack?})` | Host / puerto / credenciales resueltos para un servicio lógico |
| `getContainerLogs({container, expectedContainerId?, tail?})` | Muestra las últimas líneas de los registros de un contenedor |
| `startContainer({container, expectedContainerId?})` | Inicia un contenedor gestionado (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | Detiene un contenedor gestionado (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Elimina un contenedor gestionado (`ManagedContainerTarget`) |
| `reviewStack` | Inspecciona la infraestructura de un stack existente para preservarla sin conciliarla |
| `provisionStack` / `inspectHostServices` | Concilia o inspecciona la infraestructura en el host que ejecuta la operación |
| `observeHostStartup` | Sondea unidades de host seleccionadas sin leer líneas de comandos, registros ni credenciales |
| `selectGatewayModule` | Verifica y selecciona el módulo Lua revisado en un gateway retenido bajo el stop destinatario |
| `configureHostIngress` / `getHostIngress` | Configura la propiedad de ingress o lee el estado configurado/observado |
| `checkHostIngress` / `validateHostIngress` | Inspecciona el cambio propuesto y valida las entradas de publicación |
| `applyHostIngress` / `removeHostIngress` | Publica o elimina el ingress de un propietario con comprobaciones de generación |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Restaura un propietario o revierte una toma de control usando la generación esperada |
| `recoverHostIngress` | Recupera una publicación de ingress interrumpida |
| `observeStorage` / `storageActivity` | Lee los márgenes de almacenamiento local, límites de montaje (`readyDecline?`) y reservas de lotes de almacenamiento activas/pausadas (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | Inspecciona, reserva, envía y liquida tickets acotados de lotes de almacenamiento del controlador (`CONTROL_PLANE_ROLES`); admite `observedSettlement: true`, vinculación `jobVersion` / `withdrawalDigest` (`outstandingVersionDigest`, `outstandingTopology`, `declined`, `recovered`), `settleStorage({ ticket, outcome, snapshot?, recovery? })` nuevo tras la escritura y retirada no reclamada mediante `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, ticket? })` |

Los usuarios con rol `viewer` pueden leer el inventario y los registros. Iniciar, detener y eliminar contenedores
requiere un operador o administrador. Los detalles de conexión, el aprovisionamiento, la inspección del host
y la selección de gateway admiten operadores, administradores y máquinas autenticadas.
La configuración de ingress, la reversión de toma de control y la recuperación requieren `admin`
o `service_role`. Una credencial de servicio otorga únicamente los métodos que la admiten.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integración con Kubernetes.

| Método | Efecto |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Listar pods |
| `getPod({name, namespace?})` | Un pod |
| `deletePod({name, namespace?})` | Eliminar pod |
| `getPodLogs({name, namespace?, tail?})` | Obtener últimas líneas de registros |
| `listDeployments({namespace?})` | Listar despliegues |
| `scaleDeployment({name, replicas, namespace?})` | Escalar |
| `restartDeployment({name, namespace?})` | Reinicio gradual |
| `listServices({namespace?})` | Listar servicios |
| `execInPod({pod, command, namespace?})` | Ejecutar comando en el pod |

Impulsado por `omnitron k8s ...`. Todos los métodos requieren `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Consulta y transmisión de registros.

| Método | Efecto |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtrar registros |
| `getLogStats()` | Estadísticas de tamaño y rotación de registros por aplicación |
| `getIngestionStats()` | Totales ingeridos / descartados y profundidad del búfer |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | Últimas `tail` entradas, de más antigua a más reciente (por defecto 100) |
| `readLocalLaunchLogs({handles, ...})` | Paginar filas de la base de datos `logs` locales del destinatario (`nodeId IS NULL`) para identificadores confirmados y ventana de lanzamiento (`service_role`) |

`omnitron logs` llama a `queryLogs` o `streamLogs`. Ten en cuenta que
el filtro de texto completo es `search`, no `grep`, y que `streamLogs`
funciona por sondeo: devuelve una página que termina en el momento actual y no mantiene una
suscripción abierta.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Usa `OmnitronNodes` para comprobar una máquina registrada, inspeccionar su historial de estado de salud o gestionar su software. Consulta [Entrega y recuperación en Linux](./cluster.md#linux-system-delivery) para conocer el orden de las operaciones.

| Categoría de métodos | Métodos |
| -------------------- | ------- |
| Inventario | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Comprobaciones | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Historial | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Varios | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Demonio remoto | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Malla y telemetría | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Reparación histórica (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Operaciones de paquetes | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Simulacro de entrega de alertas](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Recuperación de etapa pasiva | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Entrega y activación del sistema | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `completeSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `sealSystemPreparation`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`) |
| Actualizaciones de pares de gestión de usuarios (admin) | `inspectUserEnrollment`, `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| Actualizaciones | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Despliegue gestionado del backend | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` (que expone `preflightSelectionRevision` en `KernelRolloutTarget`) |

Incluye el mecanismo de barra de disponibilidad que utiliza la aplicación web para dibujar
barras de disponibilidad en verde, amarillo y rojo.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Automatización con Xec y shell, compartida por Console, CLI y MCP local. Desde Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` y los IDs de ejecución estables generados por el llamador comparten un único contrato de ejecución durable. Todos los métodos requieren `admin`; las sesiones humanas se revalidan en el límite del servicio. Las mutaciones deben registrar una intención de auditoría antes de surtir efecto.

| Método | Efecto |
| ------ | ------ |
| `createPipeline(definition)` | Definir un pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Reemplazar condicionalmente la definición revisada, preservando su ID y el historial de ejecuciones |
| `getPipeline({id, workspace?})` | Leer un pipeline, su revisión y la capacidad de actualización condicional |
| `listPipelines(query?)` | Listar las definiciones registradas (consulta opcional de paginación/filtro) |
| `listWorkspace({project, stack?, limit?})` | Devolver las definiciones y los resúmenes históricos de ejecución del espacio de trabajo seleccionado. Las definiciones usan sus destinos actuales y las ejecuciones usan los destinos registrados en la admisión. |
| `deletePipeline({id})` | Eliminar un pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Persistir una solicitud estable sin ejecutarla |
| `startRun({runId, expectedDigest, params?})` | Reclamar una vez la solicitud revisada o recuperar su recibo existente |
| `resumeRun({runId, expectedDigest, params?})` | Continuar desde el punto de control revisado, preservando el trabajo completado y bloqueando efectos inciertos |
| `reconcileRun({runId})` | Inspeccionar los recibos de lanzamiento remotos sin despacho, conservando la convergencia del destino o el resultado desconocido |
| `executePipeline({runId, id, expectedRevision, params?})` | Preparar e iniciar mediante el mismo contrato de ID de ejecución estable |
| `cancelRun({runId})` | Solicitar la cancelación y esperar a la ejecución en propiedad |
| `getRunStatus({runId})` | Una ejecución con salida acotada por paso y diagnósticos |
| `listRuns({pipelineId?, limit?})` | Resúmenes históricos acotados; excluye la salida de pasos y los parámetros |
| `inspectPhysicalRestore({project, stack, ...})` | Inspeccionar un ensayo de restauración física de PostgreSQL y su evidencia registrada |

Consulta [Automatización con Xec](./automation.md) para conocer los límites de ejecución, la revisión de revisiones, la cancelación y la recuperación ante fallos. Un paso de `kind: "release"` lleva un `PipelineReleaseTarget`: proyecto registrado, pila, aplicación, identidad del artefacto productor y entrada compilada relativa al paquete. El propietario residente verificado proporciona el ejecutable. Los registros por intento `PipelineReleaseExecution` mantienen la evidencia observada de instalación y propietario separada de la definición guardada. Consulta [pasos de lanzamiento fijados](./automation.md#execute-a-pinned-release). Un proceso hijo no es un entorno aislado para código de agente no confiable.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` es solo para administradores: captura declaraciones de bootstrap en procesos secundarios acotados y persiste la última instantánea exitosa. Devuelve `refreshed` y `failures` por aplicación, conservando los metadatos anteriores en caso de fallo. Las operaciones de visor `getTopology` y `getTopologyWorkspace` informan el origen de la declaración, la hora de captura y las advertencias de cobertura sin importar código de bootstrap. Consulta [cobertura de declaraciones](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` es una operación explícita de visor. Compara los hashes y recuentos de bytes de los archivos retenidos con el catálogo de versiones, informa los puntos de entrada instalados modificados y los metadatos de compilación del framework, y nunca crea recibos de lanzamiento. Su contraparte en el nodo, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, acepta claves canónicas de inventario del propietario y admite lectores humanos además de identidades de servicio de clúster autenticadas. Ambas son de solo lectura, acotadas y ausentes en el sondeo de estado. Consulta [evidencia de versión](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` es una operación de visor. Devuelve comprobaciones de requisitos previos con marca de tiempo, cambios planificados y cobertura explícita no verificada sin aprovisionar ni importar bootstraps de aplicaciones. Los nombres de configuración importados se resuelven al mismo ámbito de ejecución que Start; el informe conserva los nombres públicos del proyecto y del stack. Los lectores concurrentes comparten una inspección en curso. Consulta [preparación antes de iniciar](./console.md#stacks).

El registro de proyectos y stacks expone comprobaciones de versiones, operaciones de cuentas, propiedad de infraestructura y recibos de ciclo de vida por nodo.

| Categoría de método | Métodos |
| ------------------- | ------- |
| Proyectos | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Aplicaciones y topología del proyecto | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Espacio de trabajo de destino | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Inventario de stacks | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Ciclo de vida | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Propiedad de infraestructura | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Configuración del host | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Cuentas del stack | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Detención y reanudación de receptor | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Enrutamiento y traspaso de receptor | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Ubicación | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Preparación de versiones | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migración y recuperación | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Despliegue | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` y `migrateRelease` (solo para administradores) revisan y ejecutan migraciones de versiones locales preparadas contra enlaces de PostgreSQL retenidos con registros por programa (rechazados por `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (solo para administradores) vincula contadores de intentos de controlador de un solo uso para el envío reanudable de versiones, `checkRelease`/`deployReviewedRelease` aceptan `applicationChange` (`{ add }` o `{ returnOf }`) bajo `infrastructure: 'preserve'`, y `stackMaintenance` admite adicionalmente acciones de mantenimiento revisadas por pares de usuarios `'review' | 'hold' | 'verify' | 'release'` con `userHold` (devolviendo `UserMaintenanceReceipt` y `holdReview`).

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
es solo para administradores. Sin `review`, previsualiza una recarga de gateway de árbol de trabajo local
para un único cambio `lua/*.lua` entre dos commits de Git distintos de 40 caracteres
contra el checkout montado y el contenedor preservado (`operation: 'reload'` o
`'adopt'`). Pasar `retainedStop` (el UUID v4 en minúsculas de la detención
`--keep-infrastructure` completada actual en un stack local deshabilitado) revisa un gateway
de checkout en frío sin iniciar aplicaciones (`savedStart: null`,
`launch: 'separate-review-required'`). Pasar el resumen `review` SHA-256 de 64 caracteres
devuelto aplica esa transición exacta y audita
`project.infrastructure.reload-gateway` (incluido `retainedStop` cuando está presente)
sin registrar rutas locales, contenidos de archivos ni observaciones de workers.

`reviewGatewayPreparation` y `retryPublishedApplications` (ambas solo para administradores)
coordinan la recuperación revisada después de una carga directa de gateway rechazada.
`reviewGatewayPreparation` verifica ambos árboles de aplicaciones instaladas, el selector
directo, la generación en servicio y la evidencia de rechazo bajo una concesión de host, devolviendo
`{ gatewayReview }`. Pasar `gatewayReview` a `retryPublishedApplications`
realiza un único reintento solo estático sin reinstalar aplicaciones, cambiar
el selector ni recargar el gateway.

`updateProject({ name, path })` cambia la ubicación registrada mientras conserva el
nombre del proyecto, el historial de registro, la configuración de stacks habilitados y el espacio de nombres del área de trabajo.
El nombre base del directorio no es una solicitud de cambio de nombre. Detén los stacks en ejecución o en proceso de inicio antes
de mover un proyecto a otro directorio de versión. La configuración se recarga desde la
nueva ruta en el siguiente inicio. Una ruta rechazada deja el registro sin cambios.
Usa un directorio de versión inmutable para las actualizaciones; de lo contrario, un enlace simbólico mutable `current`
puede hacer que las definiciones de procesos y las identidades de paquetes instalados entren en desacuerdo.

Roles: todas las lecturas (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) requieren
`viewer`; `startStack`, `stopStack` y `resumeInstalledStack` requieren `operator`; el CRUD de proyectos
(`addProject`, `updateProject`, `removeProject`) y el CRUD de stacks
(`createStack`, `deleteStack`) requieren `admin`. Las mutaciones de destino (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) también requieren `admin`. Persisten la intención de destino,
no la configuración de despliegue ejecutable. Consulta el [contrato del espacio de trabajo](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` y
`stopStack({ project, stack, review?, keepInfrastructure? })` comparten el mismo modo booleano
estricto. Omitido o `false` elimina los contenedores del stack después de que se detienen las
aplicaciones; `true` los retiene junto con su propiedad. Las cadenas, los números y `null` no son
válidos. El modo forma parte del resumen de revisión, del plan del nodo y del permiso de clúster
firmado; cambiarlo invalida la revisión. Un recibo de retención confirmado registra
`keepInfrastructure: true`, `keptContainers` y una lista `removedContainers` vacía.
El campo público `stopOperation.keepInfrastructure` mantiene el modo seleccionado entre recargas
de página y de backend. La retención conserva la selección de versión, pero deshabilita el inicio
automático de aplicaciones, al igual que una detención completa. No añade una ruta de ejecución exclusiva
para administradores ni otorga a un visor permiso para mutar.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD de secretos cifrados.

| Método | Efecto |
| ------ | ------ |
| `get({key})` | Descifra y lee uno |
| `set({key, value})` | Cifra y almacena |
| `delete({key})` | Elimina |
| `list()` | Lista las claves (valores ocultos) |
| `generate({key, bytes?, encoding?})` | Genera y almacena un secreto aleatorio sin devolver su texto plano |
| `copy({from, to})` | Copia un secreto entre claves de bóveda sin exponer su texto plano |

Siempre restringido al rol `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Sincronización de estado entre daemons (de servicio a servicio, utilizada en
modo clúster).

| Método | Efecto |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Extrae los datos de sincronización pendientes |
| `issueAlertDrill()` | Encola un incidente de prueba marcado en el worker para el controlador autenticado |
| `inspectAlertDrill(ticket)` | Lee la evidencia del worker para el ticket original. Ambos métodos de simulacro requieren `service_role`. |
| `ackDrained({ids, receipt?})` | Confirma la recepción de lo que el llamador ha tomado de forma duradera |
| `getSyncStatus()` | Estado actual de sincronización |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Lee una página acotada de métricas históricas retenidas; identidad de administrador o de servicio |
| `acknowledgeReconciliation({proofs})` | Liquida la evidencia retenida frente a pruebas de base de datos vinculadas a la carga útil (solo identidad de servicio) |

`drainBuffer` y `readUnverifiedMetrics` aceptan administradores y máquinas autenticadas. Solo `service_role` puede confirmar la recepción de un lote vaciado o liquidar evidencia histórica. Los administradores inspeccionan y reparan registros mediante `OmnitronNodes.reconcileNodeMetrics` en el controlador. La inspección es el comportamiento predeterminado. Pasa `restore: true` para reparar. El controlador vincula cada lote a su conexión de nodo autenticada. Todos los roles de lectura de Console y la máquina autenticada pueden llamar a `getSyncStatus`.

La replicación en producción utiliza la conexión de malla autenticada del maestro para extraer
lotes de `drainBuffer` desde cada esclavo. El maestro ingiere un lote antes de llamar a
`ackDrained`; las entradas pendientes siguen disponibles para reintento hasta que se confirman.
Las entradas rechazadas permanecen pendientes. Las entradas descartadas permanentemente se registran como
errores y se confirman explícitamente.

Inspecciona las entradas pendientes, la última
confirmación, la accesibilidad del nodo y los registros de malla al diagnosticar la replicación.
Una lectura no disponible es desconocida, no una cola pendiente vacía.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inventario de host.

| Método | Efecto |
| ------ | ------ |
| `getSnapshot({ fresh?, section? }?)` | CPU del host, memoria, puntos de montaje, interfaces externas, contenedores y daemon en ejecución. Una lectura nueva espera una recopilación compartida cuando la instantánea en caché ha envejecido; pasa `{ fresh: true, section: 'disks' }` para obtener un `DiskSnapshot` ligero. |

La aplicación web utiliza esto para la tarjeta de información del host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Método | Rol | Efecto |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Estadísticas de retransmisión para lectores autorizados y pares de máquina en el maestro |
| `previewReset({ scope })` | `admin` | Previsualiza los tamaños de las tablas afectadas (`TelemetryResetPreview`) y emite un UUID de revisión de un solo uso válido durante 2 minutos |
| `resetHistory({ scope, review })` | `admin` | Verifica la revisión vinculada, trunca la(s) tabla(s) seleccionada(s) y confirma el recibo de auditoría `telemetry.reset` en una sola transacción (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Consulta el `TelemetryResetResult` confirmado (o `null`) tras perderse una respuesta de confirmación |

Los workers utilizan el protocolo autenticado `OmnitronSync` para la replicación
de registros y métricas; un controlador confirma los datos confirmados (consulta
[evidencia de replicación](./cluster.md)).

Las operaciones de restablecimiento requieren un controlador PostgreSQL con el
almacenamiento de auditoría habilitado (los workers/esclavos y los demonios
exclusivos de SQLite las rechazan). Cada revisión está vinculada al `userId`,
`sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) e identidad de base de
datos/tabla (`oid` y `pg_relation_filenode`) del llamador, caduca tras 120
segundos y se consume antes de que comience la ejecución en la base de datos.

Los DTO compartidos y los guardias de tipo en tiempo de ejecución se exportan desde
`@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`,
`TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`,
`TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`,
`isTelemetryReview`, `isTelemetryResetPreview` y `isTelemetryResetResult`.
Consulta [`omnitron telemetry reset`](./cli.md#telemetry-reset) y
[Restablecimiento del historial de telemetría](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Los controladores, workers y demonios independientes informan de su participación. Un controlador inscrito informa adicionalmente de su concesión (lease) de PostgreSQL.

| Método | Efecto |
| --- | --- |
| `getClusterState()` | Autoridad, motivo, época duradera, vigencia de la concesión, líder observado y recuento de pares |
| `stepDown()` | Degrada localmente y libera la época de este controlador |
| `isLeader()` | Indica si este nodo posee una concesión vigente confirmada |

Todas las lecturas requieren el rol viewer/operator/admin o una identidad de servicio
del plano de control. La degradación (`stepDown`) requiere un administrador. Los antiguos
métodos anónimos de voto y latido han sido eliminados. Una observación de concesión no
constituye una barrera (fence) para efectos remotos; consulta [coordinación del clúster](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Ingesta y consulta de trazas distribuidas.

| Método | Efecto |
| ------ | ------ |
| `ingestSpan(span)` | Envía un único span |
| `ingestBatch({spans})` | Envía varios |
| `getTrace({traceId})` | Una traza |
| `queryTraces(filter)` | Filtra por servicio / operación / duración / etiquetas / rango de tiempo |
| `getServiceMap()` | Topología derivada de llamadas entre servicios |

## Resumen de roles de autenticación {#auth-role-recap}

| Rol         | Miembros                           | Capacidad habitual |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Inspección de solo lectura |
| `operator`  | `operator`, `admin`                | Ciclo de vida y escalado |
| `admin`     | solo `admin`                       | Ejecución arbitraria, automatización, SSH, apagado, secretos, cambios de rol |
| anónimo     | cualquiera con acceso al socket    | `ping` y endpoints públicos de inicio de sesión/sesión |

Los métodos de un mismo servicio pueden variar en cuanto al rol:
- `OmnitronAuth.signIn` es anónimo;
  `OmnitronAuth.getActiveSessions` requiere cualquier llamador autenticado
  (`@Public({ auth: true })`) y opera sobre la propia identidad del llamador
  — no está restringido a administradores.
- `OmnitronProject.listProjects` es para viewer;
  `OmnitronProject.startStack` es para operator; `OmnitronProject.deleteStack`
  es para admin.

## Consulta de un servicio desde tu código {#querying-a-service-from-your-code}

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
import { createNullLogger } from '@omnitron-dev/titan/module/logger';
import type {
  IProjectRpcService,
  IOmnitronDeployService,
} from '@omnitron-dev/omnitron/dto/services';

// `Netron` takes a logger — pass your application's, or
// `createNullLogger()` to discard Netron's own output. `create` also
// starts it, which `connect` requires.
const netron = await Netron.create(createNullLogger());
const peer   = await netron.connect('unix://~/.omnitron/daemon.sock');

const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();

const deploy = await peer.queryInterface<IOmnitronDeployService>('OmnitronDeploy');
const legacyOperations = await deploy.getHistory({ app: 'sample/test/api', limit: 20 });
```

El mismo código funciona contra un demonio remoto cambiando la URL
(`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` también exporta auxiliares
compartidos del plano de control, incluidos `isLostRpcAcknowledgement` (que distingue
la pérdida ambigua de transporte de un rechazo RPC confirmado), `LONG_REQUEST_TIMEOUT`,
`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`,
`defaultProjectStarterNeeds`, `isProjectStarterNeeds` y
`projectStarterOptions`.

### Declaraciones de arranque de solo solicitud — `defineRequestOnly` {#define-request-only}

Cuando un artefacto de arranque sellado debe aceptar solicitudes en un desplazamiento de puerto
cambiado mientras difiere las tareas en segundo plano con efectos secundarios hasta una verificación explícita,
exporta su definición con `defineRequestOnly(input, spec)` desde
`@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Esta función
filtra los módulos exclusivos de segundo plano sin puertos de escucha ni topología expuesta,
aplica `spec.portOffset` y sella los hooks del ciclo de vida para que los lectores de metadatos y
los propietarios de procesos ordinarios no puedan iniciar accidentalmente workers diferidos.

## Antipatrones {#anti-patterns}

- **Llamar a métodos mutantes a través del plano TCP público sin
  RBAC.** Los métodos de nivel de operador cambian el estado de la aplicación; exponlos únicamente
  detrás de una autenticación adecuada.
- **Llamadas de larga duración por RPC.** Algunos métodos (despliegue, restauración
  de copias de seguridad) pueden ejecutarse durante minutos; prefiere patrones fire-and-forget
  (iniciar la ejecución y consultar el estado) en lugar de mantener una llamada RPC abierta durante mucho tiempo.
- **Enviar telemetría sin autenticar al demonio.** Los workers gestionados conservan las entradas de replicación en su buzón de salida (outbox). Supervisa la entrega mediante el nodo registrado y sus recibos de persistencia.
- **Tratar `OmnitronSync` como una API pública.** Es infraestructura interna de demonio a
  demonio. Su forma puede cambiar entre versiones sin
  previo aviso.

## Servicios de lanzamientos y auditoría {#release-and-audit-services}

`OmnitronRelease` proporciona `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` y
`deployments`. Los operadores pueden usar `previewTests` para inspeccionar una selección de pruebas en la
revisión del proyecto solicitada antes de iniciar una compilación. `prune` (solo administradores) acepta un
ámbito opcional `project`, protege las selecciones de pila activas (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease` y la evidencia de worker o
consumidor) junto con el historial de auditoría, rechaza el parámetro heredado `apply: true` y requiere
el resumen hexadecimal de 64 caracteres `review` devuelto por su vista previa antes de eliminar artefactos.
En el almacén privado de lanzamientos predeterminado del controlador (cuando `OMNITRON_RELEASES_DIR` no
está definido y no hay compilaciones activas o en cola), los despliegues de aplicaciones confirmados también
retiran automáticamente los archivos de aplicaciones obsoletos no referenciados, conservando
los destinos de reversión, las rutas de puerta de enlace `statics/`, la identidad del manifiesto y los registros de preparación
(registrando entradas de auditoría `release.retention.archived` o `release.retention.deferred`).
La ejecución de compilaciones y el estado de los artefactos son independientes del historial
de despliegues. Consulta [Lanzamientos y verificación](./releases.md) para ver el flujo de trabajo.

`OmnitronAudit` expone `available` y `list`, ambos restringidos a administradores.
Comprueba la disponibilidad antes de interpretar un resultado vacío como prueba de que no se realizó
ninguna operación. La pista de auditoría registra quién solicitó los cambios en el plano de control
y sus resultados.

## Administración de consola y SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Consulta [Acceso a la consola](./access.md) para conocer las transacciones, la auditoría y la revocación.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Consulta [Espacio de trabajo SSH](./terminal.md) para obtener información sobre la propiedad, la verificación de hosts y la E/S binaria acotada. Ambos servicios se registran en un maestro; no son API de gestión de usuarios de la aplicación.

## Métodos adicionales de servicios del demonio {#additional-daemon-service-methods}

| Servicio | Métodos públicos |
| --- | --- |
| `OmnitronBackend` (3) | `status`, `controlAddress`, `startConsole` |
| `OmnitronMetrics` (7) | `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus`, `flush`, `cleanup`, `evictApp` |
| `OmnitronOwnerRecovery` (9) | `enrollmentChallenge`, `enroll`, `begin`, `getChallenge`, `approve`, `claim`, `acknowledge`, `status`, `cancel` |
| `OmnitronRetainedBindings` (4) | `identity`, `approve`, `apply`, `revoke` |
| `OmnitronFlows` (13) | `catalog`, `preview`, `list`, `get`, `save`, `submitProposal`, `activate`, `deactivate`, `submit`, `history`, `retryDelivery`, `notifications`, `markNotificationsRead` |
| `OmnitronFlowReviews` (5) | `prepare`, `invite`, `revoke`, `incomingReceipt`, `deliver` |
| `OmnitronFlowReviewPeer` (2) | `probe`, `receive` |
| `OmnitronStudio` (18) | `workspace`, `thread`, `send`, `createTeam`, `configureTeam`, `addMember`, `retireMember`, `post`, `writeNote`, `flowProposal`, `teamTool`, `cancel`, `review`, `connectAdapter`, `nextTurn`, `heartbeat`, `finishTurn`, `disconnectAdapter` |


## Servicios del espacio de trabajo de archivos {#file-workspace-services}

| Archivo | ID de servicio | Métodos | Restricción de rol |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + sesión humana activa / CLI local de confianza |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | identidad de servicio de malla autenticada |

`OmnitronFiles` es la API de administrador exclusiva del maestro: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Cada llamada revalida la autoridad humana; las mutaciones y las lecturas de contenido requieren intención de auditoría.

`OmnitronFileNode.invoke` se ejecuta en cada nodo y acepta el protocolo de archivos tipado v1 solo para pares de servicio autenticados del plano de control. Implementa el acceso al sistema operativo, la preparación privada y los recibos de escritura duraderos. No es un proxy RPC de navegador ni de aplicación. Consulta [Espacio de trabajo de archivos](./files.md).


Las operaciones de detención, reanudación, enrutamiento y traspaso del destinatario en `OmnitronProject` aceptan únicamente una credencial de máquina autenticada.
`stopStack` y `resumeInstalledStack` las coordinan en nombre de un operador.
Los nodos verifican la propiedad y la admisión antes de aplicar un efecto. Sus recibos duraderos
están disponibles para el controlador después de una interrupción del transporte.

`OmnitronProject` también coordina las migraciones aditivas revisadas de PostgreSQL
a través de seis métodos (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), delegando la exclusión de escritores
(writer fencing) y la persistencia duradera de resultados al servicio independiente de socket Unix local
`OmnitronPreservedDataOwner` del destinatario (`serveMigrationDataOwner`
de `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` expone además
`markNotificationsRead` (e `inboxFor` en `notifications`) junto con
`OmnitronAlerts.markNotificationsRead` para sincronizar los recibos de lectura de la bandeja de entrada privada
a través de Netron (`daemon.inbox_changed`). Las mutaciones de contenedores en
`OmnitronInfra` aceptan `ManagedContainerTarget` (`expectedContainerId`) para que una
acción obsoleta no pueda actuar sobre un contenedor recreado. Consulta
[Migraciones aditivas revisadas de PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

## Véase también {#see-also}

- [Demonio](./daemon.md) — el servicio `OmnitronDaemon` y el modelo de autenticación
- [Arquitectura](./architecture.md) — dónde viven estos servicios
- [CLI](./cli.md) — la mayoría de los comandos corresponden directamente a un método aquí
- [Consola](./console.md) — la aplicación web utiliza los mismos servicios
