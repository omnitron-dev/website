---
sidebar_position: 6
id: "es/omnitron/services-reference"
slug: "/es/docs/omnitron/services-reference"
title: "Referencia de servicios"
description: "Cada servicio RPC expuesto por el daemon — nombres, métodos y roles."
locale: "es"
canonicalId: "omnitron/services-reference"
canonicalSha256: "1d214e0941c95b19"
---

# Referencia de servicios {#services-reference}

Consulta el identificador de servicio y la cantidad de métodos públicos para el [código fuente indexado](../reference/api-index.mdx) a continuación. Los roles, las restricciones de transporte y los módulos habilitados determinan qué llamadas puede realizar un cliente. Un administrador local y un par inscrito utilizan servicios diferentes para revisar una transferencia de flujo. [Autenticación del daemon](./daemon.md#auth-flow)

Vuelve a verificar esta página desde la raíz del repositorio del sitio web, reemplazando la ruta de ejemplo
por tu copia del código fuente de Omni obtenida por separado:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

La verificación lee cada clase de servicio y sus propios métodos `@Public` desde el daemon y el servicio de salud importado de Titan, y luego los compara con la tabla. Consulta las
[instrucciones de descarga del código fuente](../community/contributing.md#work-on-the-documentation).

## Índice rápido {#quick-index}

| Archivo | ID de servicio (Netron) | Métodos | Control de rol (típico) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | lectura del plano de control (estado); administrador Unix local (dirección de control y publicación en Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (permisos efectivos) + admin (cuentas) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + sesión humana activa / CLI local de confianza |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (lectura + confirmaciones de lectura propias) + operator (mutación) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | mixto (5 allowAnonymous; 2 autenticados) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (lectura) + admin (mutación) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (historial) + operator (despliegue/reversión) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (suscripción, cancelación de suscripción y estadísticas) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Lecturas de viewer, inventario y retenciones de ubicación de operator (`drainNode`/`resumeNode`), liberación sin conexión de admin |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Los operadores previsualizan grafos y envían propuestas de sala. Los administradores gestionan activaciones, entregas y confirmaciones de lectura. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | El administrador prepara, invita, revoca, entrega y verifica la confirmación del controlador receptor. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Identidad de servicio inscrita y admisión de transferencia para sondeo entre pares y confirmación. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 31 | Inventario y observaciones de almacenamiento de viewer, control de contenedores de operator, admisión de almacenamiento del plano de control, guardas de rechazo/recuperación y confirmaciones de commit, acciones restringidas de host y puerta de enlace |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer para consultas de registros y estadísticas, `service_role` para `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 59 | Inventario de viewer, operaciones de paquetes de operator, reparación de admin, simulacros, instalación inicial limpia en Linux, transiciones del sistema, revalidación de preparación y actualizaciones de pares de gestor de usuarios de Linux |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Cada operación verifica su identidad inscrita, firma o prueba específica de la ceremonia. [Recuperación de propietario](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + sesión humana activa / CLI local de confianza |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Lecturas de viewer y revisiones de detención; ciclo de vida, revisiones de inicio y verificaciones de versión de operator; el administrador gestiona registros, revisiones de host/migración/ubicación, recargas locales de puerta de enlace, migraciones preparadas de versión, migraciones aditivas revisadas de PostgreSQL y protocolo de destinatario de credenciales de máquina |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventario de viewer, vista previa de pruebas, registros, compilación y atestación de operator, poda y anulaciones de admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrador de instancia a través del socket Unix local privado. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Acciones de sala de operator, herramientas con alcance de turno y adaptadores conectados localmente. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Lecturas del plano de control, reparación restringida y operaciones de simulacro exclusivas para máquinas |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (lectura); operator/admin (ingesta) |

La participación en el clúster se expone en controladores, workers y daemons independientes:

| Archivo | ID de servicio (Netron) | Métodos | Control de rol |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | lecturas autenticadas y renuncia de administrador |

Además del supervisor principal:

| Archivo | ID de servicio | Métodos | Control de rol |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | mixto — consulta [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

El daemon expone su fachada de métricas protegida por roles e importa el servicio de salud de Titan:

| Archivo | ID de servicio | Métodos | Control de rol |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Lecturas de viewer/plano de control (incluido `getStorageStatus`); `flush` de operator/plano de control; `cleanup` y `evictApp` de admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` y `ready` públicos; 5 métodos detallados requieren acceso de lectura del plano de control |

`OmnitronMetrics` requiere autorización para cada método. Usa `omnitron doctor` para verificar qué métodos de diagnóstico expone un daemon en particular a una conexión no autenticada. Informa la exposición observada como `auth.anonymous-surface`.

## Convención de nombres {#naming-convention}

La mayoría de los identificadores de servicio usan la forma PascalCase `Omnitron<Subsystem>` sin
sufijo de versión. `Health@1.0.0` es la excepción y no va a ser
renombrado: el identificador es la propia forma versionada de Netron, declarada por
`@omnitron-dev/titan-health` para cada aplicación que importa el
módulo, por lo que no le corresponde a omnitron cambiarlo. Consúltalo con el sufijo
incluido.

## Qué lista `availableServices` {#what-availableservices-lists}

Cuando falla una llamada a `query_interface`, el daemon registra los identificadores que sí tiene.
Esa lista es un **superconjunto** de esta página: las aplicaciones gestionadas registran
sus propios servicios en el mismo registro de Netron. Una aplicación puede
registrar `TransformWorker` junto con los servicios propios del daemon.
Un nombre en esa lista no es prueba de un servicio del daemon, y su ausencia
en esta página no es prueba de una omisión.

Consulta los servicios mediante el mecanismo de interfaz estándar de Netron:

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
entre otras); los servicios IPC privados internos del daemon y del guardian en sockets
Unix locales dedicados (`OmnitronBackendControl`, `OmnitronExecution`, `OmnitronSupervisor`,
`OmnitronPreservedDataOwner`) no están expuestos en el bus público del daemon.

## Resumen por servicio {#per-service-summary}

Cada subsección enumera los métodos que puedes invocar directamente. Para consultar los tipos completos de parámetros y retorno, consulta `src/services/<name>.rpc-service.ts` y los tipos de `src/shared/dto/` que importa.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Reglas de alerta y entrega para umbrales definidos por el operador (la métrica supera un valor, la aplicación se bloqueó N veces, etc.).

| Método | Efecto |
| ------ | ------ |
| `getRules()` | Todas las reglas de alerta |
| `createRule(...)` | Define una nueva regla |
| `updateRule({id, expectedRevision?, ...})` | Actualiza parcialmente una regla (`expectedRevision` opcional protege contra ediciones concurrentes) |
| `deleteRule({id, expectedRevision?})` | Elimina una regla (`AlertRuleTarget` con `expectedRevision` opcional) |
| `getEvents({ruleId?, status?, limit?})` | Eventos de alertas disparadas |
| `acknowledgeAlert({alertId})` | Marca como reconocida (el usuario que reconoce se deriva de la sesión autenticada) |
| `getActiveAlerts({limit?, inboxFor?})` | Alertas actualmente activas y sin resolver (pasa `inboxFor` para proyectar el estado de lectura por usuario) |
| `markNotificationsRead({inboxFor, ids})` | Persiste los recibos de lectura de la bandeja de entrada de alertas por usuario (`viewer`+) |
| `getSummary()` | Conteos agregados (abiertas / reconocidas / resueltas) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Autenticación de usuarios, gestión de sesiones y emisión de JWT.

| Método | Efecto |
| ------ | ------ |
| `signIn(credentials)` | Inicia una sesión; devuelve un JWT + id de sesión |
| `validateToken({token})` | Verifica un JWT; devuelve los claims |
| `validateSession({sessionId})` | Verifica un id de sesión |
| `refreshSession({sessionId})` | Renueva la expiración de la sesión |
| `signOut({sessionId})` | Cierra la sesión |
| `getActiveSessions()` | Lista las sesiones activas propias del llamador |
| `changePassword({oldPassword, newPassword})` | Cambio de contraseña de autoservicio |

`signIn`, `validateToken`, `validateSession`, `refreshSession` y
`signOut` son todos `allowAnonymous` (el id de sesión / token es la
credencial). `getActiveSessions` y `changePassword` son
`@Public({ auth: true })` — cualquier llamador autenticado, operando sobre
su propia identidad (no restringido a administradores).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Copia de seguridad, restauración y programación de bases de datos.

| Método | Efecto |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Copia de seguridad puntual de una base de datos |
| `createArtifactBackup({project, stack, kind, bucket?})` | Captura `storage-objects` (bucket explícito) o `tor-keys` de un stack |
| `createAllBackups(...)` | Crea copia de seguridad de cada base de datos registrada |
| `createFullBackup(...)` | Copia de seguridad completa incluyendo estado fuera de la base de datos |
| `listBackups({database?})` | Lista las copias de seguridad disponibles |
| `restoreBackup({backupId, operationId?})` | Restaura desde una copia de seguridad |
| `deleteBackup({backupId})` | Elimina un archivo de copia de seguridad |
| `setSchedule({database, cron})` | Configura copias de seguridad recurrentes |
| `getSchedule({database})` | Lee la programación actual |
| `listSchedules()` | Todas las programaciones configuradas |
| `getBackupStatus()` | Presupuesto efectivo de transferencia de base de datos, resultados de programación, próximas ejecuciones y cobertura de stacks |
| `removeSchedule({database})` | Elimina una programación |
| `listOperations()` | Recibos pendientes de copias de seguridad y restauraciones, incluidas copias de seguridad desconocidas revisadas |
| `getOperation({id})` | Lee un recibo de operación retenido, o `null` si está ausente |
| `cancelOperation({id, revision})` | Solicita la cancelación de la revisión exacta revisada de la operación |
| `reconcileOperation({id, revision})` | Inspecciona la evidencia de ejecución retenida tras perder la propiedad del backend; nunca vuelve a reproducir el efecto |
| `acknowledgeUnknownBackup({id, revision, reason})` | Registra la decisión de un administrador para permitir una nueva copia de seguridad preservando el resultado desconocido y la restricción de restauración; disponible desde 0.4.13 |

Impulsado por comandos `omnitron backup`. Las lecturas (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) requieren al menos
`viewer`; toda mutación requiere `admin`.

Un ID de operación identifica un intento;
reutilizarlo no ejecuta la copia de seguridad ni la restauración de nuevo. Lee el último recibo
antes de cancelar o reconciliar: una revisión cambiada es rechazada. La cancelación
puede devolver `cancelling` o `unknown` mientras la finalización no esté confirmada, y no
deshace escrituras en la base de datos ya aplicadas por una restauración. La reconciliación observa el
recurso de ejecución registrado; no puede inferir éxito a partir de un proceso ausente ni
volver a reproducir una operación no confirmada. La revisión administrativa registra el actor autenticado
y la revisión exacta; no certifica un archivo ni detiene un ejecutor. Consulta
[revisión de copias de seguridad desconocidas](./cli.md#backup-unknown-review) para la admisión en línea/sin conexión
y el requisito de runtime compatible.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Acceso de compatibilidad a registros de operaciones heredados por aplicación.

| Método | Efecto |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Rechaza: usa el flujo de trabajo de despliegue de release/stack |
| `rollback({app, deployedBy?})` | Rechaza antes de cualquier mutación; selecciona la release anterior mediante el flujo de trabajo de stack |
| `getHistory({app?, limit?})` | Registros de operaciones heredados retenidos; las etiquetas no son evidencia de artefactos |
| `listDeployableApps()` | Lista vacía: no hay ningún ejecutor de artefactos por aplicación instalado |

Las etiquetas de estrategia históricas se conservan como solicitudes registradas, no como evidencia de un despliegue implementado.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Descubrimiento de destinos gestionados por Omnitron a través de Docker y SSH.

| Método | Efecto |
| ------ | ------ |
| `discoverContainers()` | Escanea Docker local |
| `discoverNodes({hosts})` | Escanea por SSH los hosts indicados |
| `scanAll()` | Escaneo combinado |

Utilizado por `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Bus de eventos entre procesos sobre Netron. La aplicación web se suscribe aquí para
actualizaciones de interfaz en vivo.

| Método | Efecto |
| ------ | ------ |
| `subscribe({channels, ...})` | Registra un suscriptor; devuelve `subscriberId` |
| `unsubscribe()` | Elimina la suscripción perteneciente a la conexión llamadora |
| `getStats()` | Conteo de suscriptores |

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
| `getSummary()` | Salud y conteos agregados |
| `registerNode(registration)` | Añade un nodo a la flota |
| `removeNode({nodeId})` | Elimina |
| `setRole({nodeId, role})` | Promueve / degrada un nodo |
| `drainNode({nodeId})` | Coloca una retención de emplazamiento de endpoint (`{ success, drainRevision }`); los procesos en ejecución permanecen activos |
| `resumeNode({nodeId, drainRevision})` | Levanta una retención de emplazamiento cuando el nodo tiene un heartbeat reciente (`<= 30s`) y un `drainRevision` coincidente (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Levanta una retención de emplazamiento en un nodo sin conexión y lo marca como offline (`admin`) |

Las lecturas (`listNodes`, `getNode`, `getSummary`) requieren `viewer`;
las actualizaciones de inventario y retenciones de emplazamiento (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
requieren `operator`; `releaseOfflineNode` requiere `admin`. El planificador registra la actividad local frente a su propio registro.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Sondas de salud activas — ejecuta comprobaciones HTTP / TCP / BD bajo demanda.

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
| `getState()` | Estado completo de la infraestructura (contenedores, entorno, redes) |
| `listContainers({owner?}?)` | Todos los contenedores gestionados (filtro opcional `owner`) |
| `getConnectionInfo({service, project?, stack?})` | Host / puerto / credenciales resueltos para un servicio lógico |
| `getContainerLogs({container, expectedContainerId?, tail?})` | Obtiene las últimas líneas de los registros de un contenedor |
| `startContainer({container, expectedContainerId?})` | Inicia un contenedor gestionado (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | Detiene un contenedor gestionado (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Elimina un contenedor gestionado (`ManagedContainerTarget`) |
| `reviewStack` | Inspecciona la infraestructura de un stack existente para su preservación sin reconciliarlo |
| `provisionStack` / `inspectHostServices` | Reconcilia o inspecciona la infraestructura en el host ejecutor |
| `observeHostStartup` | Consulta unidades de host seleccionadas sin leer líneas de comandos, registros ni credenciales |
| `selectGatewayModule` | Verifica y selecciona el módulo Lua revisado en un gateway retenido bajo la parada del destinatario |
| `configureHostIngress` / `getHostIngress` | Configura la propiedad del ingress o lee el estado configurado/observado |
| `checkHostIngress` / `validateHostIngress` | Inspecciona el cambio propuesto y valida las entradas de publicación |
| `applyHostIngress` / `removeHostIngress` | Publica o elimina el ingress de un propietario con comprobaciones de generación |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Restaura un propietario o revierte una toma de control usando la generación esperada |
| `recoverHostIngress` | Recupera una publicación de ingress interrumpida |
| `observeStorage` / `storageActivity` | Lee márgenes de almacenamiento locales, límites de montaje (`readyDecline?`, `commitReceipts?`) y reservas de lotes de almacenamiento activas/pausadas (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `guardStorageDecline` / `guardStorageRecovery` / `readStorageRecovery` / `reserveStorage` / `submitStorage` / `settleStorage` / `acknowledgeStorageCommit` | Inspecciona, protege rechazos no aprobados o sesiones exclusivas de recuperación, reserva, envía, liquida y confirma recibos de commit retenidos para tickets acotados de lotes de almacenamiento del controlador (`CONTROL_PLANE_ROLES`); `storageStatus(scope)` acepta `declineId`, `headroom`, `commitKey` y `commitSuccessor` opcionales (`StorageStatusRequest`) e informa `headroom`, `declineCheck`, `declineGuard`, `lastDeclineGuard`, `declineAfterMs`, `recoveryPermitDigest`, `recoveryAcquiredMs`, `outstandingRetainCommit` y `commitReceipt`; `guardStorageDecline` impide que un controlador obsoleto acepte una segunda escritura tras un rechazo no aprobado; `guardStorageRecovery` / `readStorageRecovery` asignan y liberan una sesión de recuperación sucesora por ámbito; `acknowledgeStorageCommit` libera una ranura de liquidación `retainCommit: true` retenida tras la confirmación local; admite `observedSettlement: true`, vinculación `jobVersion` / `withdrawalDigest` (`outstandingVersionDigest`, `outstandingTopology`, `declined`, `recovered`), `settleStorage({ ticket, outcome, snapshot?, recovery? })` reciente posterior a la escritura y retiro no reclamado mediante `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })` |

Los espectadores (`viewer`) pueden leer el inventario y los registros. Iniciar, detener y eliminar contenedores
requiere un operador o administrador. Los detalles de conexión, el aprovisionamiento, la inspección del host
y la selección de gateway admiten operadores, administradores y máquinas autenticadas.
La configuración de ingress, la reversión de toma de control y la recuperación requieren `admin`
o `service_role`. Una credencial de servicio otorga únicamente los métodos que la admiten.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integración con Kubernetes.

| Método | Efecto |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Listar pods |
| `getPod({name, namespace?})` | Obtener un pod |
| `deletePod({name, namespace?})` | Eliminar pod |
| `getPodLogs({name, namespace?, tail?})` | Obtener las últimas líneas de logs |
| `listDeployments({namespace?})` | Listar deployments |
| `scaleDeployment({name, replicas, namespace?})` | Escalar |
| `restartDeployment({name, namespace?})` | Reinicio gradual |
| `listServices({namespace?})` | Listar servicios |
| `execInPod({pod, command, namespace?})` | Ejecutar comando en el pod |

Controlado por `omnitron k8s ...`. Todos los métodos requieren `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Consulta y streaming de logs.

| Método | Efecto |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtrar logs |
| `getLogStats()` | Tamaño de logs por aplicación y estadísticas de rotación |
| `getIngestionStats()` | Totales ingeridos/descartados y profundidad del búfer |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | Últimas `tail` entradas, de más antigua a más reciente (100 por defecto) |
| `readLocalLaunchLogs({handles, ...})` | Paginar filas de la base de datos `logs` locales al destinatario (`nodeId IS NULL`) para identificadores confirmados y ventana de lanzamiento (`service_role`) |

`omnitron logs` llama a `queryLogs` o `streamLogs`. Tenga en cuenta que
el filtro de texto completo es `search`, no `grep`, y `streamLogs` es un
sondeo (*poll*): devuelve una página que termina en el instante actual y no mantiene una
suscripción abierta.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Use `OmnitronNodes` para comprobar una máquina registrada, inspeccionar su historial de salud o gestionar su software. Consulte [Entrega y recuperación en Linux](./cluster.md#linux-system-delivery) para conocer el orden de las operaciones.

| Categoría de método | Métodos |
| --------------- | ------- |
| Inventario | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Comprobaciones | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Historial | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Varios | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Demonio remoto | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Malla y telemetría | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Reparación histórica (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Operaciones de paquete | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Simulacro de entrega de alertas](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Recuperación de etapa pasiva | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Instalación inicial de Linux (admin) | `installInitialNode({nodeId, id})`, `getInitialNodeInstall({nodeId})` (`InitialNodeInstall`; requiere una compilación limpia del controlador y audita `node.initial.<phase>`) |
| Entrega y activación del sistema | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `completeSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `sealSystemPreparation`, `revalidateSystemPreparation`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`) |
| Actualizaciones de pares de user-manager (admin) | `inspectUserEnrollment`, `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| Actualizaciones | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Despliegue de backend gestionado | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` (que expone `preflightSelectionRevision` en `KernelRolloutTarget`) |

Incluye la maquinaria de barra de disponibilidad que la aplicación web utiliza para dibujar
barras de disponibilidad verdes, amarillas y rojas.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Automatización de Xec y shell, compartida por Console, la CLI y el MCP local. Desde Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` y los IDs de ejecución estables generados por el invocador comparten un único contrato de ejecución durable. Todos los métodos requieren `admin`; una sesión humana se revalida en el límite del servicio. Las mutaciones deben registrar una intención de auditoría antes de surtir efecto.

| Método | Efecto |
| ------ | ------ |
| `createPipeline(definition)` | Definir un pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Reemplazar condicionalmente la definición revisada, preservando su ID y el historial de ejecuciones |
| `getPipeline({id, workspace?})` | Leer un pipeline, su revisión y la capacidad de actualización condicional |
| `listPipelines(query?)` | Listar definiciones registradas (consulta opcional de paginación/filtro) |
| `listWorkspace({project, stack?, limit?})` | Devolver las definiciones y los resúmenes históricos de ejecución para el espacio de trabajo seleccionado. Las definiciones usan sus destinos actuales y las ejecuciones usan los destinos registrados en la admisión. |
| `deletePipeline({id})` | Eliminar un pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Persistir una solicitud estable sin ejecutarla |
| `startRun({runId, expectedDigest, params?})` | Reclamar una sola vez la solicitud revisada o recuperar su recibo existente |
| `resumeRun({runId, expectedDigest, params?})` | Continuar el punto de control revisado, preservando el trabajo completado y bloqueando los efectos inciertos |
| `reconcileRun({runId})` | Inspeccionar los recibos de lanzamiento remoto sin despacho, conservando la convergencia del destino o el resultado desconocido |
| `executePipeline({runId, id, expectedRevision, params?})` | Preparar e iniciar mediante el mismo contrato de ID de ejecución estable |
| `cancelRun({runId})` | Solicitar la cancelación y esperar la ejecución en propiedad, devolviendo `{ success, status?, unconfirmed? }` |
| `getRunStatus({runId})` | Una ejecución con salida acotada por paso, `remoteOutcome?: 'completed' \| 'unconfirmed'` y diagnósticos |
| `listRuns({pipelineId?, limit?})` | Resúmenes de historial acotados; excluye la salida de los pasos y los parámetros |
| `inspectPhysicalRestore({project, stack, ...})` | Inspeccionar un ensayo de restauración física de PostgreSQL y su evidencia registrada |

Consulte [Automatización con Xec](./automation.md) para ver los límites de ejecución, la revisión de revisiones, la cancelación y la recuperación ante fallos. Un paso `kind: "release"` lleva un `PipelineReleaseTarget`: proyecto registrado, stack, aplicación, identidad del artefacto productor y entrada compilada relativa al paquete. El propietario residente verificado suministra el ejecutable. Los registros `PipelineReleaseExecution` por intento mantienen la evidencia de instalación observada y del propietario separada de la definición guardada. Consulte [pasos de lanzamiento fijados](./automation.md#execute-a-pinned-release). Un proceso hijo no es una zona de aislamiento para código de agente no confiable.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` es solo para administradores: captura las declaraciones de arranque en procesos secundarios acotados y persiste la última instantánea exitosa. Devuelve `refreshed` y `failures` por aplicación, conservando los metadatos anteriores en caso de fallo. Las operaciones de lector `getTopology` y `getTopologyWorkspace` informan la fuente de declaración, la hora de captura y las advertencias de cobertura sin importar código de arranque. Consulta [cobertura de declaraciones](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` es una operación explícita de lector. Compara los hashes de archivo y los conteos de bytes retenidos con el catálogo de versiones, informa los puntos de entrada instalados modificados y los metadatos de compilación del framework, y nunca crea recibos de lanzamiento. Su contraparte de nodo, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, acepta claves canónicas de inventario del propietario y admite lectores humanos además de identidades de servicio de clúster autenticadas. Ambas son de solo lectura, acotadas y están ausentes del sondeo de estado. Consulta [evidencia de versión](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` es una operación de lector. Devuelve comprobaciones de requisitos previos con marca de tiempo, cambios planificados y cobertura explícita no verificada sin aprovisionar ni importar arranques de aplicación. Los nombres de configuración importados se resuelven al mismo ámbito de ejecución que Start; el informe conserva los nombres públicos del proyecto y de la pila. Los lectores concurrentes comparten una inspección en curso. Consulta [preparación antes del inicio](./console.md#stacks).

El registro de proyectos y pilas expone comprobaciones de versiones, operaciones de cuenta, propiedad de infraestructura y recibos de ciclo de vida por nodo.

| Categoría de método | Métodos |
| --------------- | ------- |
| Proyectos | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Aplicaciones y topología del proyecto | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Espacio de trabajo de destino | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Inventario de pilas | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Ciclo de vida | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Propiedad de infraestructura | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Configuración del host | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Cuentas de pila | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Detención y reanudación del destinatario | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Enrutamiento y transferencia del destinatario | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Ubicación | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Preparación de versiones | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migración y recuperación | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Despliegue | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` y `migrateRelease` (solo para administradores) revisan y ejecutan migraciones de versión locales preparadas contra enlaces PostgreSQL retenidos con registros contables por programa (rechazados por `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (solo para administradores) vincula contadores de intentos de controlador de un solo uso para el despacho de versiones reanudable, `checkRelease`/`deployReviewedRelease` aceptan `applicationChange` (`{ add }` o `{ returnOf }`) bajo `infrastructure: 'preserve'`, y `stackMaintenance` admite adicionalmente acciones revisadas de mantenimiento de pares de usuarios `'review' | 'hold' | 'verify' | 'release'` con `userHold` (devolviendo `UserMaintenanceReceipt` y `holdReview`).

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` es solo para administradores. Sin `review`, previsualiza una recarga local de la puerta de enlace del árbol de trabajo para un único cambio de `lua/*.lua` entre dos confirmaciones Git distintas de 40 caracteres contra el checkout montado y el contenedor preservado (`operation: 'reload'` o `'adopt'`). Pasar `retainedStop` (el UUID v4 en minúsculas de la detención `--keep-infrastructure` completada actual en una pila local deshabilitada) revisa una puerta de enlace de checkout en frío sin iniciar aplicaciones (`savedStart: null`, `launch: 'separate-review-required'`). Pasar el resumen SHA-256 de 64 caracteres devuelto en `review` aplica esa transición exacta y audita `project.infrastructure.reload-gateway` (incluyendo `retainedStop` cuando está presente) sin registrar rutas locales, contenidos de archivos ni observaciones de trabajadores.

`reviewGatewayPreparation` y `retryPublishedApplications` (ambos solo para administradores) coordinan la recuperación revisada tras una carga directa de puerta de enlace rechazada. `reviewGatewayPreparation` verifica ambos árboles de aplicaciones instalados, el selector directo, la generación en servicio y la evidencia de rechazo bajo un arrendamiento de host, devolviendo `{ gatewayReview }`. Pasar `gatewayReview` a `retryPublishedApplications` realiza un único reintento únicamente estático sin reinstalar aplicaciones, cambiar el selector ni recargar la puerta de enlace.

`updateProject({ name, path })` cambia la ubicación registrada mientras conserva el nombre del proyecto, el historial de registro, la configuración de pilas habilitadas y el espacio de nombres del espacio de trabajo. El nombre base del directorio no es una solicitud de cambio de nombre. Detén las pilas en ejecución o en inicio antes de mover un proyecto a otro directorio de versión. La configuración se recarga desde la nueva ruta en el siguiente inicio. Una ruta rechazada deja el registro sin cambios. Utiliza un directorio de versión inmutable para las actualizaciones; de lo contrario, un enlace simbólico `current` mutable puede hacer que las definiciones de procesos y las identidades de paquetes instalados discrepen.

Roles: todas las lecturas (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) requieren `viewer`; `startStack`, `stopStack` y `resumeInstalledStack` requieren `operator`; las operaciones CRUD de proyecto (`addProject`, `updateProject`, `removeProject`) y CRUD de pila (`createStack`, `deleteStack`) requieren `admin`. Las mutaciones de destino (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) también requieren `admin`. Persisten la intención de destino, no una configuración de despliegue ejecutable. Consulta el [contrato del espacio de trabajo](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` y `stopStack({ project, stack, review?, keepInfrastructure? })` comparten el mismo modo booleano estricto. Omitido o `false` elimina los contenedores de la pila después de que las aplicaciones se detienen; `true` los retiene junto con su propiedad. Las cadenas, los números y `null` no son válidos. El modo forma parte del resumen de revisión, del plan de nodo y del permiso de clúster firmado; cambiarlo invalida la revisión. Un recibo de retención confirmado registra `keepInfrastructure: true`, `keptContainers` y una lista `removedContainers` vacía. La propiedad pública `stopOperation.keepInfrastructure` conserva el modo seleccionado entre recargas de página y de backend. La retención preserva la selección de versión pero deshabilita el inicio automático de aplicaciones, igual que una detención completa. No añade una ruta de ejecución exclusiva de administrador ni otorga permiso de mutación a un lector.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD de secretos cifrados.

| Método | Efecto |
| ------ | ------ |
| `get({key})` | Descifrar y leer uno |
| `set({key, value})` | Cifrar y almacenar |
| `delete({key})` | Eliminar |
| `list()` | Listar claves (valores ocultos) |
| `generate({key, bytes?, encoding?})` | Generar y almacenar un secreto aleatorio sin devolver su texto plano |
| `copy({from, to})` | Copiar un secreto entre claves del almacén sin exponer su texto plano |

Siempre restringido por el rol `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Sincronización de estado entre demonios (de servicio a servicio, utilizada en modo clúster).

| Método | Efecto |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Extraer datos de sincronización pendientes |
| `issueAlertDrill()` | Encolar un incidente de prueba marcado en el trabajador para el controlador autenticado |
| `inspectAlertDrill(ticket)` | Leer la evidencia del trabajador para el ticket original. Ambos métodos de simulacro requieren `service_role`. |
| `ackDrained({ids, receipt?})` | Confirmar lo que el llamador ha recibido de forma duradera |
| `getSyncStatus()` | Estado de sincronización actual |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Leer una página acotada de métricas históricas retenidas; identidad de administrador o de servicio |
| `acknowledgeReconciliation({proofs})` | Liquidar evidencia retenida frente a pruebas de base de datos vinculadas a la carga útil (solo identidad de servicio) |

`drainBuffer` y `readUnverifiedMetrics` aceptan administradores y máquinas autenticadas. Solo `service_role` puede confirmar un lote vaciado o liquidar evidencia histórica. Los administradores inspeccionan y reparan registros mediante `OmnitronNodes.reconcileNodeMetrics` en el controlador. La inspección es el comportamiento predeterminado. Pasa `restore: true` para reparar. El controlador vincula cada lote a su conexión de nodo autenticada. Todos los roles de lectura de Console y la máquina autenticada pueden llamar a `getSyncStatus`.

La replicación en producción utiliza la conexión de malla autenticada del maestro para extraer lotes de `drainBuffer` de cada esclavo. El maestro ingiere un lote antes de llamar a `ackDrained`; las entradas pendientes permanecen disponibles para reintento hasta que se confirman. Las entradas rechazadas permanecen pendientes. Las entradas descartadas permanentemente se registran como errores y se confirman explícitamente.

Inspecciona las entradas pendientes, la última confirmación, la accesibilidad del nodo y los registros de la malla al diagnosticar la replicación. Una lectura no disponible es desconocida, no una cola pendiente vacía.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inventario del host.

| Método | Efecto |
| ------ | ------ |
| `getSnapshot({ fresh?, section? }?)` | CPU del host, memoria, montajes, interfaces externas, contenedores y demonio en ejecución. Una lectura reciente espera una única recopilación compartida cuando la instantánea en caché ha envejecido; pasa `{ fresh: true, section: 'disks' }` para obtener un `DiskSnapshot` ligero. |

La aplicación web utiliza esto para la tarjeta de información del host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Método | Rol | Efecto |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Estadísticas de retransmisión para lectores autorizados y pares de máquina en el nodo maestro |
| `previewReset({ scope })` | `admin` | Previsualiza los tamaños de las tablas afectadas (`TelemetryResetPreview`) y emite un UUID de revisión de un solo uso válido durante 2 minutos |
| `resetHistory({ scope, review })` | `admin` | Verifica la revisión vinculada, trunca las tablas seleccionadas y confirma el recibo de auditoría `telemetry.reset` en una sola transacción (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Consulta el `TelemetryResetResult` confirmado (o `null`) tras perder una respuesta de confirmación |

Los workers usan el protocolo autenticado `OmnitronSync` para la replicación de logs y métricas; un controlador acusa recibo de los datos confirmados (consulta [evidencia de replicación](./cluster.md)).

Las operaciones de reinicio requieren un controlador PostgreSQL con el almacenamiento de auditoría habilitado (los workers/esclavos y los daemons que solo usan SQLite las rechazan). Cada revisión está vinculada al `userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) e identidad de base de datos/tabla (`oid` y `pg_relation_filenode`) del llamador, expira tras 120 segundos y se consume antes de que comience la ejecución en la base de datos.

Los DTO compartidos y las guardas de tipos en tiempo de ejecución se exportan desde `@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`, `TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`, `TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`, `isTelemetryReview`, `isTelemetryResetPreview` y `isTelemetryResetResult`. Consulta [`omnitron telemetry reset`](./cli.md#telemetry-reset) y [Reinicio del historial de telemetría](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Los controladores, workers y daemons independientes informan su participación. Un controlador inscrito informa además su lease de PostgreSQL.

| Método | Efecto |
| --- | --- |
| `getClusterState()` | Autoridad, motivo, epoch durable, frescura del lease, líder observado y conteo de pares |
| `stepDown()` | Degradarse localmente y liberar el epoch de este controlador |
| `isLeader()` | Si este nodo mantiene un lease fresco confirmado |

Todas las lecturas requieren viewer/operator/admin o una identidad de servicio del plano de control. La degradación requiere un administrador. Los anteriores métodos anónimos de voto y heartbeat se han eliminado. La observación de un lease no es una barrera de aislamiento para efectos remotos; consulta [coordinación de clúster](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Ingesta y consulta de trazas distribuidas.

| Método | Efecto |
| ------ | ------ |
| `ingestSpan(span)` | Envía un único span |
| `ingestBatch({spans})` | Envía múltiples spans |
| `getTrace({traceId})` | Una traza |
| `queryTraces(filter)` | Filtra por servicio / operación / duración / etiquetas / rango de tiempo |
| `getServiceMap()` | Topología derivada de llamadas entre servicios |

## Resumen de roles de autenticación {#auth-role-recap}

| Rol | Miembros | Capacidad típica |
| ----------- | ---------------------------------- | ------------------ |
| `viewer` | `viewer`, `operator`, `admin` | Inspección de solo lectura |
| `operator` | `operator`, `admin` | Ciclo de vida + escalado |
| `admin` | solo `admin` | Ejecución arbitraria, automatización, SSH, apagado, secretos, cambios de rol |
| anónimo | cualquiera con acceso al socket | `ping` y endpoints públicos de inicio de sesión/sesión |

Los métodos de un mismo servicio pueden variar en rol:
- `OmnitronAuth.signIn` es anónimo;
  `OmnitronAuth.getActiveSessions` requiere cualquier llamador autenticado
  (`@Public({ auth: true })`), operando sobre la propia identidad del llamador
  — no está restringido a admin.
- `OmnitronProject.listProjects` es para viewer;
  `OmnitronProject.startStack` es para operator; `OmnitronProject.deleteStack`
  es para admin.

## Consultar un servicio desde tu código {#querying-a-service-from-your-code}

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

El mismo código funciona contra un daemon remoto cambiando la URL (`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` también exporta auxiliares compartidos del plano de control, incluidos `isLostRpcAcknowledgement` (que distingue una pérdida ambigua de transporte de un rechazo RPC confirmado), `LONG_REQUEST_TIMEOUT`, `FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`, `defaultProjectStarterNeeds`, `isProjectStarterNeeds` y `projectStarterOptions`.

### Declaraciones de arranque de solo solicitudes — `defineRequestOnly` {#define-request-only}

Cuando un artefacto de arranque sellado debe aceptar solicitudes en un desplazamiento de puerto cambiado mientras difiere las tareas en segundo plano con efectos secundarios hasta una verificación explícita, exporta su definición con `defineRequestOnly(input, spec)` desde `@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Esta función filtra los módulos exclusivos de segundo plano sin puertos de escucha ni topología expuesta, aplica `spec.portOffset` y sella los hooks del ciclo de vida para que los lectores de metadatos y los propietarios de procesos ordinarios no puedan iniciar accidentalmente workers diferidos.

## Antipatrones {#anti-patterns}

- **Llamar a métodos mutantes a través del plano TCP público sin RBAC.** Los métodos de nivel operator modifican el estado de la aplicación — expónelos únicamente detrás de una autenticación adecuada.
- **Llamadas de larga duración en RPC.** Algunos métodos (despliegue, restauración de copias de seguridad) pueden ejecutarse durante minutos — prefiere patrones de disparo y olvido (iniciar la ejecución; consultar el estado periódicamente) frente a una RPC mantenida abierta mucho tiempo.
- **Enviar telemetría no autenticada al daemon.** Los workers gestionados conservan las entradas de replicación en su outbox. Supervisa la entrega a través del nodo registrado y sus recibos de persistencia.
- **Tratar `OmnitronSync` como una API pública.** Es infraestructura interna de daemon a daemon. Su forma puede cambiar entre versiones sin previo aviso.

## Servicios de lanzamientos y auditoría {#release-and-audit-services}

`OmnitronRelease` proporciona `preflight`, `list`, `get`, `getLog`, `builds`, `getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` y `deployments`. Los operadores pueden usar `previewTests` para inspeccionar una selección de pruebas en la revisión del proyecto solicitada antes de iniciar una compilación; tanto `projectCommit` como `testBase` aceptan OIDs de Git SHA-1 de 40 caracteres o SHA-256 de 64 caracteres en minúsculas completos y deben compartir el mismo formato de objeto. `prune` (solo admin) acepta un alcance opcional `project`, protege las selecciones activas de stack (`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`, y la evidencia de worker o consumidor) junto con el historial de auditoría, rechaza el parámetro heredado `apply: true` y requiere el resumen hexadecimal `review` de 64 caracteres devuelto por su previsualización antes de eliminar artefactos. En el almacén de lanzamientos privado predeterminado del controlador (cuando `OMNITRON_RELEASES_DIR` no está definido y no hay compilaciones activas ni en cola), los despliegues de aplicaciones confirmados también retiran automáticamente los archivos de aplicaciones obsoletos no referenciados, conservando los destinos de reversión, las rutas de gateway `statics/`, la identidad del manifiesto y los logs de preparación (registrando entradas de auditoría `release.retention.archived` o `release.retention.deferred`). La ejecución de compilaciones y el estado de los artefactos están separados del historial de despliegues. Consulta [Lanzamientos y verificación](./releases.md) para conocer el flujo de trabajo.

`OmnitronAudit` expone `available` y `list`, ambos restringidos a administradores. Comprueba la disponibilidad antes de interpretar un resultado vacío como prueba de que no se realizó ninguna operación. El registro de auditoría guarda quién solicitó los cambios del plano de control y sus resultados.

## Administración de Console y SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Consulta [Acceso a Console](./access.md) para conocer las transacciones, auditoría y revocación.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Consulta [Espacio de trabajo SSH](./terminal.md) para conocer la propiedad, verificación de hosts y E/S binaria acotada. Ambos servicios están registrados en un nodo maestro; no son APIs de gestión de usuarios de aplicación.

## Métodos adicionales de servicios del daemon {#additional-daemon-service-methods}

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

| Archivo | ID de servicio | Métodos | Control de rol |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + sesión humana activa / CLI local de confianza |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 2 | identidad de servicio de malla autenticada |

`OmnitronFiles` es la API de administrador exclusiva del nodo maestro: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Cada llamada revalida la autoridad humana; las mutaciones y lecturas de contenido requieren intención de auditoría.

`OmnitronFileNode` se ejecuta en cada nodo y expone `invoke` (el protocolo tipado de archivos v1 para acceso al sistema operativo, preparación privada y recibos de escritura durables) y `confirmArchiveRetirement` (aviso receptor exclusivo para esclavos que verifica archivos de transferencia retirados tras la promoción confirmada de un lanzamiento) exclusivamente para pares de servicio del plano de control autenticados (`service_role`). No es un proxy RPC de navegador ni de aplicación. Consulta [Espacio de trabajo de archivos](./files.md).


Las operaciones de detención, reanudación, enrutamiento y traspaso del receptor en `OmnitronProject` aceptan únicamente una credencial de máquina autenticada. `stopStack` y `resumeInstalledStack` las coordinan en nombre de un operador. Los nodos verifican la propiedad y la admisión antes de aplicar un efecto. Sus recibos durables quedan disponibles para el controlador tras una interrupción de transporte.

`OmnitronProject` también coordina migraciones aditivas de PostgreSQL revisadas mediante seis métodos (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`), delegando el aislamiento de escritores y la persistencia durable de resultados al servicio independiente de socket Unix local `OmnitronPreservedDataOwner` del receptor (`serveMigrationDataOwner` de `@omnitron-dev/omnitron/recovery-review`). Además, `OmnitronFlows` expone `markNotificationsRead` (y `inboxFor` en `notifications`) junto con `OmnitronAlerts.markNotificationsRead` para sincronizar recibos de lectura de bandeja de entrada privada a través de Netron (`daemon.inbox_changed`). Las mutaciones de contenedores en `OmnitronInfra` aceptan `ManagedContainerTarget` (`expectedContainerId`) para que una acción obsoleta no pueda actuar sobre un contenedor recreado. Consulta [Migraciones aditivas de PostgreSQL revisadas](./migrations.md#reviewed-additive-postgres-migrations).

## Véase también {#see-also}

- [Daemon](./daemon.md) — el servicio `OmnitronDaemon` + modelo de autenticación
- [Arquitectura](./architecture.md) — dónde residen estos servicios
- [CLI](./cli.md) — la mayoría de los comandos corresponden directamente a un método aquí
- [Console](./console.md) — la aplicación web usa los mismos servicios
