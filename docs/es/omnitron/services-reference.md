---
sidebar_position: 6
id: "es/omnitron/services-reference"
slug: "/es/docs/omnitron/services-reference"
title: "Referencia de servicios"
description: "Todos los servicios RPC expuestos por el daemon — nombres, métodos y roles."
locale: "es"
canonicalId: "omnitron/services-reference"
canonicalSha256: "36d60db48439cfe0"
---

# Referencia de servicios {#services-reference}

Consulta el ID de servicio y el recuento de métodos públicos para el [código fuente indexado](../reference/api-index.mdx) a continuación. Los roles, las restricciones de transporte y los módulos habilitados determinan qué llamadas puede realizar un cliente. Un administrador local y un par inscrito utilizan servicios diferentes para revisar una transferencia de flujo. [Autenticación del daemon](./daemon.md#auth-flow)

Vuelve a comprobar esta página desde la raíz del repositorio del sitio web, reemplazando la ruta de ejemplo
con tu copia local del código fuente de Omni obtenida por separado:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

La comprobación lee cada clase de servicio y sus propios métodos `@Public` desde el daemon y el servicio de salud de Titan importado, y luego los compara con la tabla. Consulta las
[instrucciones de descarga del código fuente](../community/contributing.md#work-on-the-documentation).

## Índice rápido {#quick-index}

| Archivo | ID de servicio (Netron) | Métodos | Control de rol (típico) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | lectura del plano de control (estado); administrador local de Unix (dirección de control y publicación de Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (permisos efectivos) + admin (cuentas) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + sesión humana en vivo / CLI local de confianza |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (lectura + recibos de lectura propios) + operator (mutación) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | mixto (5 allowAnonymous; 2 autenticados) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (lectura) + admin (mutación) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (historial) + operator (despliegue/reversión) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (suscripción, cancelación de suscripción, estadísticas) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Lecturas de viewer, inventario y retenciones de ubicación de operator (`drainNode`/`resumeNode`), liberación sin conexión de admin |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Los operadores previsualizan grafos y envían propuestas de sala. Los administradores gestionan activaciones, entregas y recibos de lectura. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | El administrador prepara, invita, revoca, entrega y verifica el recibo del controlador receptor. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Identidad de servicio inscrita y admisión de transferencia para sondeo y recibo entre pares. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Inventario y observaciones de almacenamiento de viewer, control de contenedores de operator, admisión de almacenamiento del plano de control, acciones restringidas de host y puerta de enlace |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer para consultas de registros y estadísticas, `service_role` para `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 53 | Inventario de viewer, operaciones de paquetes de operator, reparación de admin, simulacros, transiciones del sistema y actualizaciones de pares de gestores de usuarios de Linux |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Cada operación verifica su identidad inscrita, firma o prueba específica de ceremonia. [Recuperación del propietario](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + sesión humana en vivo / CLI local de confianza |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Lecturas de viewer y revisiones de detención; ciclo de vida, revisiones de inicio y comprobaciones de lanzamiento de operator; el administrador gestiona registros, revisiones de host/migración/ubicación, recargas locales de puerta de enlace, migraciones de lanzamiento preparadas, migraciones aditivas de PostgreSQL revisadas y protocolo de destinatario de credenciales de máquina |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventario de viewer, previsualización de pruebas, registros, compilación y atestación de operator, poda y anulaciones de admin |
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
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | lecturas autenticadas y renuncia de rol de administrador |

Además del supervisor principal:

| Archivo | ID de servicio | Métodos | Control de rol |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | mixto — consulta [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

El daemon expone su fachada de métricas protegida por roles e importa el servicio de salud de Titan:

| Archivo | ID de servicio | Métodos | Control de rol |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Lecturas de viewer/plano de control (incluido `getStorageStatus`); `flush` de operator/plano de control; `cleanup` y `evictApp` de admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` y `ready` públicos, 5 métodos detallados requieren acceso de lectura del plano de control |

`OmnitronMetrics` requiere autorización para cada método. Usa `omnitron doctor` para comprobar qué métodos de diagnóstico expone un daemon concreto a una conexión no autenticada. Informa la exposición observada como `auth.anonymous-surface`.

## Convención de nombres {#naming-convention}

La mayoría de los ID de servicio usan la forma PascalCase `Omnitron<Subsystem>` sin
sufijo de versión. `Health@1.0.0` es la excepción y no va a
renombrarse: el ID es la forma versionada propia de Netron, declarada por
`@omnitron-dev/titan-health` para cada aplicación que importa el
módulo, por lo que no le corresponde a omnitron cambiarlo. Consúltalo con el sufijo
incluido.

## Qué enumera `availableServices` {#what-availableservices-lists}

Cuando falla una llamada a `query_interface`, el daemon registra los ID que sí tiene.
Esa lista es un **superconjunto** de esta página: las aplicaciones gestionadas registran
sus propios servicios en el mismo registro de Netron. Una aplicación puede
registrar `TransformWorker` junto a los propios servicios del daemon.
Un nombre en esa lista no es prueba de que sea un servicio del daemon, y su ausencia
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
entre otras); los servicios IPC privados internos del daemon/guardian en sockets
Unix locales dedicados (`OmnitronBackendControl`, `OmnitronExecution`, `OmnitronSupervisor`,
`OmnitronPreservedDataOwner`) no están expuestos en el bus público del daemon.

## Resumen por servicio {#per-service-summary}

Cada subsección enumera los métodos que puedes llamar directamente. Para consultar los tipos completos de parámetros y de retorno, revisa `src/services/<name>.rpc-service.ts` y los tipos de `src/shared/dto/` que importa.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Reglas de alerta y entrega para umbrales definidos por el operador (la métrica supera un valor, la aplicación falló N veces, etc.).

| Método | Efecto |
| ------ | ------ |
| `getRules()` | Todas las reglas de alerta |
| `createRule(...)` | Define una nueva regla |
| `updateRule({id, expectedRevision?, ...})` | Actualiza parcialmente una regla (el parámetro opcional `expectedRevision` protege frente a ediciones concurrentes) |
| `deleteRule({id, expectedRevision?})` | Elimina una regla (`AlertRuleTarget` con `expectedRevision` opcional) |
| `getEvents({ruleId?, status?, limit?})` | Eventos de alertas activadas |
| `acknowledgeAlert({alertId})` | Marca como reconocida (el usuario que la reconoce se obtiene de la sesión autenticada) |
| `getActiveAlerts({limit?, inboxFor?})` | Alertas actualmente activas y sin resolver (pasa `inboxFor` para proyectar el estado de lectura por usuario) |
| `markNotificationsRead({inboxFor, ids})` | Persiste los acuses de lectura de la bandeja de alertas por usuario (`viewer`+) |
| `getSummary()` | Conteos agregados (abiertas / reconocidas / resueltas) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Autenticación de usuarios, gestión de sesiones y emisión de JWT.

| Método | Efecto |
| ------ | ------ |
| `signIn(credentials)` | Inicia una sesión; devuelve el JWT y el ID de sesión |
| `validateToken({token})` | Verifica un JWT; devuelve los claims |
| `validateSession({sessionId})` | Verifica un ID de sesión |
| `refreshSession({sessionId})` | Renueva la expiración de la sesión |
| `signOut({sessionId})` | Cierra la sesión |
| `getActiveSessions()` | Lista las sesiones activas propias del llamador |
| `changePassword({oldPassword, newPassword})` | Cambio de contraseña de autoservicio |

`signIn`, `validateToken`, `validateSession`, `refreshSession` y
`signOut` son todos `allowAnonymous` (el ID de sesión o el token es la
credencial). `getActiveSessions` y `changePassword` usan
`@Public({ auth: true })` — cualquier llamador autenticado, operando sobre
su propia identidad (sin restricción de administrador).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Copias de seguridad, restauración y programación de bases de datos.

| Método | Efecto |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Copia de seguridad puntual de una base de datos |
| `createArtifactBackup({project, stack, kind, bucket?})` | Captura los `storage-objects` (bucket explícito) o `tor-keys` de un stack |
| `createAllBackups(...)` | Realiza copias de seguridad de todas las bases de datos registradas |
| `createFullBackup(...)` | Copia de seguridad completa que incluye el estado no perteneciente a bases de datos |
| `listBackups({database?})` | Lista las copias de seguridad disponibles |
| `restoreBackup({backupId, operationId?})` | Restaura a partir de una copia de seguridad |
| `deleteBackup({backupId})` | Elimina un archivo de copia de seguridad |
| `setSchedule({database, cron})` | Configura copias de seguridad recurrentes |
| `getSchedule({database})` | Lee la programación actual |
| `listSchedules()` | Todas las programaciones configuradas |
| `getBackupStatus()` | Presupuesto efectivo de transferencia de bases de datos, resultados de programaciones, próximas ejecuciones y cobertura de stacks |
| `removeSchedule({database})` | Elimina una programación |
| `listOperations()` | Recibos de copias de seguridad y restauraciones pendientes, incluidas las copias desconocidas revisadas |
| `getOperation({id})` | Lee un recibo de operación retenido, o `null` cuando no existe |
| `cancelOperation({id, revision})` | Solicita la cancelación de la revisión exacta de la operación revisada |
| `reconcileOperation({id, revision})` | Inspecciona la evidencia de ejecución retenida tras perder la propiedad del backend; nunca vuelve a ejecutar el efecto |
| `acknowledgeUnknownBackup({id, revision, reason})` | Registra la decisión de un administrador de permitir una nueva copia de seguridad preservando el resultado desconocido y la restricción de restauración; disponible desde la 0.4.13 |

Controlado mediante los comandos de `omnitron backup`. Las lecturas (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) requieren
`viewer`; toda mutación requiere `admin`.

Un ID de operación identifica un intento;
reutilizarlo no vuelve a ejecutar la copia de seguridad ni la restauración. Lee el recibo más reciente
antes de cancelar o conciliar: si la revisión ha cambiado, se rechaza. La cancelación
puede devolver `cancelling` o `unknown` mientras la finalización no esté confirmada, y no
deshace las escrituras en la base de datos ya aplicadas por una restauración. La conciliación observa el
recurso de ejecución registrado; no puede inferir éxito a partir de un proceso ausente ni
volver a reproducir una operación no confirmada. La revisión administrativa registra el actor autenticado
y la revisión exacta; no certifica un archivo ni detiene un ejecutor. Consulta
[revisión de copias de seguridad desconocidas](./cli.md#backup-unknown-review) para ver la admisión en línea/fuera de línea
y el requisito de runtime compatible.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Acceso de compatibilidad a registros heredados de operaciones por aplicación.

| Método | Efecto |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Se rechaza: usa el flujo de trabajo de despliegue de lanzamientos/stacks |
| `rollback({app, deployedBy?})` | Se rechaza antes de cualquier mutación; selecciona el lanzamiento anterior mediante el flujo de trabajo del stack |
| `getHistory({app?, limit?})` | Registros heredados de operaciones retenidos; las etiquetas no constituyen evidencia de artefactos |
| `listDeployableApps()` | Lista vacía: no hay ningún ejecutor de artefactos por aplicación instalado |

Las etiquetas históricas de estrategia se conservan como solicitudes registradas, no como evidencia de un despliegue implementado.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Descubrimiento de destinos gestionados por Omnitron en Docker y SSH.

| Método | Efecto |
| ------ | ------ |
| `discoverContainers()` | Escanea el Docker local |
| `discoverNodes({hosts})` | Escanea por SSH los hosts indicados |
| `scanAll()` | Escaneo combinado |

Utilizado por `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Bus de eventos entre procesos sobre Netron. La aplicación web se suscribe aquí para
recibir actualizaciones en vivo de la interfaz.

| Método | Efecto |
| ------ | ------ |
| `subscribe({channels, ...})` | Registra un suscriptor; devuelve `subscriberId` |
| `unsubscribe()` | Elimina la suscripción perteneciente a la conexión llamadora |
| `getStats()` | Conteo de suscriptores |

Los tres métodos admiten lectores (viewers). La publicación es interna al demonio.

Las constantes de canales tipadas y las cargas útiles de eventos se exportan desde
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

Operaciones de flota entre nodos: registrar nodos, drenar y asignar roles.

| Método | Efecto |
| ------ | ------ |
| `listNodes()` | Todos los nodos registrados |
| `getNode({nodeId})` | Inspecciona un nodo |
| `getSummary()` | Estado agregado de salud / conteos |
| `registerNode(registration)` | Añade un nodo a la flota |
| `removeNode({nodeId})` | Elimina un nodo |
| `setRole({nodeId, role})` | Promueve / degrada un nodo |
| `drainNode({nodeId})` | Establece una retención de ubicación de endpoints (`{ success, drainRevision }`); los procesos en ejecución permanecen activos |
| `resumeNode({nodeId, drainRevision})` | Limpia una retención de ubicación cuando el nodo tiene un heartbeat reciente (`<= 30s`) y una `drainRevision` coincidente (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Limpia una retención de ubicación en un nodo desconectado y lo marca como fuera de línea (`admin`) |

Las lecturas (`listNodes`, `getNode`, `getSummary`) requieren `viewer`;
las actualizaciones de inventario y las retenciones de ubicación (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
requieren `operator`; `releaseOfflineNode` requiere `admin`. El planificador registra la actividad local respecto a su propio registro.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Sondas de salud activas: ejecuta comprobaciones HTTP / TCP / BD bajo demanda.

| Método | Efecto |
| ------ | ------ |
| `checkApp({appName, port?})` | Sondea una aplicación |
| `checkApps()` | Sondea todas las aplicaciones |
| `checkInfrastructure()` | Sondea Postgres / Redis / etc. |
| `checkAll()` | Informe completo de salud de la plataforma |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inventario de infraestructura aprovisionada, control de contenedores e ingress gestionado por el host.

| Método | Efecto |
| ------ | ------ |
| `getState()` | Estado completo de la infraestructura (contenedores, entorno, redes) |
| `listContainers({owner?}?)` | Todos los contenedores gestionados (filtro `owner` opcional) |
| `getConnectionInfo({service, project?, stack?})` | Host / puerto / credenciales resueltos para un servicio lógico |
| `getContainerLogs({container, expectedContainerId?, tail?})` | Muestra las últimas líneas de los registros de un contenedor |
| `startContainer({container, expectedContainerId?})` | Inicia un contenedor gestionado (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | Detiene un contenedor gestionado (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Elimina un contenedor gestionado (`ManagedContainerTarget`) |
| `reviewStack` | Inspecciona una infraestructura de stack existente para su preservación sin conciliarla |
| `provisionStack` / `inspectHostServices` | Concilia o inspecciona la infraestructura en el host ejecutor |
| `observeHostStartup` | Consulta las unidades del host seleccionadas sin leer líneas de comandos, registros ni credenciales |
| `selectGatewayModule` | Verifica y selecciona el módulo Lua revisado en un gateway retenido bajo la parada del destinatario |
| `configureHostIngress` / `getHostIngress` | Configura la propiedad del ingress o lee el estado configurado/observado |
| `checkHostIngress` / `validateHostIngress` | Inspecciona el cambio propuesto y valida las entradas de publicación |
| `applyHostIngress` / `removeHostIngress` | Publica o elimina el ingress de un propietario con comprobaciones de generación |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Restaura un propietario o revierte una toma de control usando la generación esperada |
| `recoverHostIngress` | Recupera una publicación de ingress interrumpida |
| `observeStorage` / `storageActivity` | Lee los márgenes de almacenamiento locales, límites de montaje (`readyDecline?`) y reservas de lotes de almacenamiento activas/en pausa (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | Inspecciona, reserva, envía y liquida tickets acotados de lotes de almacenamiento del controlador (`CONTROL_PLANE_ROLES`); admite `observedSettlement: true`, vinculación de `jobVersion` / `withdrawalDigest` (`outstandingVersionDigest`, `outstandingTopology`, `declined`, `recovered`), `settleStorage({ ticket, outcome, snapshot?, recovery? })` posterior a una escritura reciente y retiro no reclamado mediante `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, ticket? })` |

Los lectores pueden consultar el inventario y los registros. Iniciar, detener y eliminar contenedores
requiere un operador o administrador. Los detalles de conexión, el aprovisionamiento, la inspección del host
y la selección de gateway admiten operadores, administradores y máquinas autenticadas.
La configuración del ingress, la reversión de toma de control y la recuperación requieren `admin`
o `service_role`. Una credencial de servicio otorga únicamente los métodos que la admiten.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integración con Kubernetes.

| Método | Efecto |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Listar pods |
| `getPod({name, namespace?})` | Un pod |
| `deletePod({name, namespace?})` | Eliminar pod |
| `getPodLogs({name, namespace?, tail?})` | Últimas líneas de logs |
| `listDeployments({namespace?})` | Listar deployments |
| `scaleDeployment({name, replicas, namespace?})` | Escalar |
| `restartDeployment({name, namespace?})` | Reinicio progresivo |
| `listServices({namespace?})` | Listar servicios |
| `execInPod({pod, command, namespace?})` | Ejecutar comando en el pod |

Impulsado por `omnitron k8s ...`. Todos los métodos requieren `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Consulta y streaming de logs.

| Método | Efecto |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtrar logs |
| `getLogStats()` | Tamaño de logs por aplicación y estadísticas de rotación |
| `getIngestionStats()` | Totales ingeridos/descartados y profundidad del búfer |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | Últimas `tail` entradas, de la más antigua a la más reciente (100 por defecto) |
| `readLocalLaunchLogs({handles, ...})` | Paginar filas locales al destinatario de la base de datos `logs` (`nodeId IS NULL`) para handles confirmados y ventana de lanzamiento (`service_role`) |

`omnitron logs` llama a `queryLogs` o `streamLogs`. Tenga en cuenta que el
filtro de texto completo es `search`, no `grep`, y `streamLogs` es un
sondeo: devuelve una página que termina en el momento actual, no mantiene una
suscripción abierta.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Use `OmnitronNodes` para comprobar una máquina registrada, inspeccionar su historial de salud o gestionar su software. Consulte [Entrega y recuperación en Linux](./cluster.md#linux-system-delivery) para conocer el orden de las operaciones.

| Categoría de método | Métodos |
| ------------------- | ------- |
| Inventario | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Comprobaciones | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Historial | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Varios | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Daemon remoto | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Malla y telemetría | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Reparación histórica (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Operaciones de bundles | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Simulacro de entrega de alertas](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Recuperación pasiva de etapas | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Entrega y activación del sistema | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`) |
| Actualizaciones de pares del gestor de usuarios (admin) | `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| Actualizaciones | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Despliegue de backend gestionado | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` (exponiendo `preflightSelectionRevision` en `KernelRolloutTarget`) |

Incluye el mecanismo de barra de disponibilidad que la aplicación web utiliza para dibujar
barras de disponibilidad verde/amarillo/rojo.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Automatización con Xec y shell, compartida por Console, CLI y MCP local. A partir de Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` y los IDs de ejecución estables generados por el llamador comparten un único contrato de ejecución duradera. Todos los métodos requieren `admin`; una sesión humana se revalida en el límite del servicio. Las mutaciones deben registrar una intención de auditoría antes de surtir efecto.

| Método | Efecto |
| ------ | ------ |
| `createPipeline(definition)` | Definir un pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Reemplazar condicionalmente la definición revisada, conservando su ID y su historial de ejecuciones |
| `getPipeline({id, workspace?})` | Leer un pipeline, su revisión y su capacidad de actualización condicional |
| `listPipelines(query?)` | Listar definiciones registradas (consulta opcional de paginación/filtro) |
| `listWorkspace({project, stack?, limit?})` | Devolver las definiciones y los resúmenes históricos de ejecución para el espacio de trabajo seleccionado. Las definiciones usan sus destinos actuales y las ejecuciones usan los destinos registrados en la admisión. |
| `deletePipeline({id})` | Eliminar un pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Persistir una solicitud estable sin ejecutarla |
| `startRun({runId, expectedDigest, params?})` | Reclamar la solicitud revisada una sola vez o recuperar su recibo existente |
| `resumeRun({runId, expectedDigest, params?})` | Continuar el punto de control revisado, preservando el trabajo completado y bloqueando los efectos inciertos |
| `reconcileRun({runId})` | Inspeccionar los recibos de lanzamiento remotos sin despacho, conservando la convergencia del destino o el resultado desconocido |
| `executePipeline({runId, id, expectedRevision, params?})` | Preparar e iniciar a través del mismo contrato estable de ID de ejecución |
| `cancelRun({runId})` | Solicitar la cancelación y esperar a la ejecución en propiedad |
| `getRunStatus({runId})` | Una ejecución con salida por paso acotada y diagnósticos |
| `listRuns({pipelineId?, limit?})` | Resúmenes de historial acotados; excluye la salida de pasos y los parámetros |
| `inspectPhysicalRestore({project, stack, ...})` | Inspeccionar un ensayo de restauración física de PostgreSQL y su evidencia registrada |

Consulte [Automatización con Xec](./automation.md) para conocer los límites de ejecución, la revisión de revisiones, la cancelación y la recuperación ante fallos. Un paso `kind: "release"` lleva un `PipelineReleaseTarget`: proyecto registrado, stack, aplicación, identidad del artefacto productor y punto de entrada compilado relativo al paquete. El propietario residente verificado proporciona el ejecutable. Los registros `PipelineReleaseExecution` por intento mantienen la evidencia de instalación y del propietario observada separada de la definición guardada. Consulte [pasos de lanzamiento fijados](./automation.md#execute-a-pinned-release). Un proceso hijo no es un sandbox para código de agente no confiable.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` es solo para administradores: captura
declaraciones de arranque en procesos hijos acotados y persiste la última instantánea exitosa.
Devuelve `refreshed` y `failures` por aplicación, conservando los metadatos anteriores
en caso de fallo. Las operaciones de lector `getTopology` y `getTopologyWorkspace` informan el origen
de la declaración, la hora de captura y las advertencias de cobertura sin importar código de arranque. Consulta
[cobertura de declaraciones](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` es una operación explícita de lector. Compara los hashes de archivos retenidos y los recuentos de bytes con el catálogo de lanzamientos, informa los puntos de entrada instalados modificados y los metadatos de compilación del framework, y nunca crea recibos de inicio. Su contraparte de nodo, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, acepta claves canónicas de inventario del propietario y admite lectores humanos además de identidades de servicio de clúster autenticadas. Ambas son de solo lectura, acotadas y están ausentes del sondeo de estado. Consulta [evidencia de lanzamiento](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` es una operación de lector. Devuelve comprobaciones de
requisitos previos con marca de tiempo, cambios planificados y cobertura no verificada explícita sin
aprovisionar ni importar los arranques de la aplicación. Los nombres de configuración importados
se resuelven al mismo ámbito de tiempo de ejecución que Start; el informe conserva los nombres públicos del proyecto
y del stack. Los lectores concurrentes comparten una inspección en curso. Consulta
[preparación antes del inicio](./console.md#stacks).

El registro de proyectos y stacks expone comprobaciones de lanzamiento, operaciones de cuenta, propiedad de infraestructura y recibos de ciclo de vida por nodo.

| Categoría de métodos | Métodos |
| -------------------- | ------- |
| Proyectos | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Aplicaciones y topología del proyecto | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Espacio de trabajo objetivo | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Inventario de stacks | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Ciclo de vida | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Propiedad de infraestructura | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Configuración del host | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Cuentas del stack | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Detención y reanudación del receptor | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Enrutamiento y traspaso del receptor | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Ubicación | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Preparación de lanzamientos | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migración y recuperación | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Despliegue | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` y `migrateRelease` (solo para administradores) revisan y ejecutan migraciones de lanzamiento locales preparadas contra enlaces de PostgreSQL retenidos con libros de registro por programa (rechazados por `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (solo para administradores) vincula contadores de intentos del controlador de un solo uso para el envío reanudable de lanzamientos, `checkRelease`/`deployReviewedRelease` aceptan `applicationChange` (`{ add }` o `{ returnOf }`) bajo `infrastructure: 'preserve'`, y `stackMaintenance` admite adicionalmente acciones revisadas de mantenimiento de pares de usuarios `'review' | 'hold' | 'verify' | 'release'` con `userHold` (devolviendo `UserMaintenanceReceipt` y `holdReview`).

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
es solo para administradores. Sin `review`, previsualiza una recarga de gateway del árbol de trabajo local
para un único cambio `lua/*.lua` entre dos commits de Git distintos de 40 caracteres
frente al checkout montado y el contenedor preservado (`operation: 'reload'` o
`'adopt'`). Al pasar `retainedStop` (el UUID v4 en minúsculas de la detención
`--keep-infrastructure` completada actual en un stack local deshabilitado), revisa un
gateway de checkout en frío sin iniciar aplicaciones (`savedStart: null`,
`launch: 'separate-review-required'`). Al pasar el resumen `review` SHA-256 de 64 caracteres
devuelto, aplica esa transición exacta y audita
`project.infrastructure.reload-gateway` (incluido `retainedStop` cuando está presente)
sin registrar rutas locales, contenidos de archivos ni observaciones del worker.

`reviewGatewayPreparation` y `retryPublishedApplications` (ambas solo para administradores)
coordinan la recuperación revisada tras un rechazo en la carga directa del gateway.
`reviewGatewayPreparation` verifica ambos árboles de aplicaciones instalados, el selector
directo, la generación en servicio y la evidencia de rechazo bajo un arrendamiento de host, devolviendo
`{ gatewayReview }`. Pasar `gatewayReview` a `retryPublishedApplications`
realiza un único reintento exclusivamente estático sin reinstalar aplicaciones, cambiar
el selector ni recargar el gateway.

`updateProject({ name, path })` cambia la ubicación registrada conservando el
nombre del proyecto, el historial de registro, la configuración de stacks habilitados y el espacio de nombres del espacio de trabajo.
El nombre base del directorio no es una solicitud de cambio de nombre. Detén los stacks en ejecución o iniciándose antes
de mover un proyecto a otro directorio de lanzamiento. La configuración se recarga desde la
nueva ruta en el siguiente inicio. Una ruta rechazada deja el registro sin cambios.
Usa un directorio de lanzamiento inmutable para las actualizaciones; de lo contrario, un enlace simbólico `current` mutable puede
hacer que las definiciones de procesos y las identidades de paquetes instalados discrepen.

Roles: todas las lecturas (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) requieren
`viewer`; `startStack`, `stopStack` y `resumeInstalledStack` requieren `operator`; las operaciones CRUD de proyecto
(`addProject`, `updateProject`, `removeProject`) y las operaciones CRUD de stack
(`createStack`, `deleteStack`) requieren `admin`. Las mutaciones de objetivo (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) también requieren `admin`. Persisten la intención objetivo,
no la configuración de despliegue ejecutable. Consulta el [contrato del espacio de trabajo](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` y
`stopStack({ project, stack, review?, keepInfrastructure? })` comparten el mismo modo
booleano estricto. Si se omite o es `false`, elimina los contenedores del stack después de que las aplicaciones
se detengan; `true` los conserva junto con su propiedad. Las cadenas de texto, los números y `null` no son
válidos. El modo forma parte del resumen de revisión, del plan de nodo y del permiso firmado del clúster;
cambiarlo invalida la revisión. Un recibo de retención confirmado registra
`keepInfrastructure: true`, `keptContainers` y una lista `removedContainers` vacía.
La propiedad pública `stopOperation.keepInfrastructure` conserva el modo seleccionado entre recargas
de página y del backend. La retención preserva la selección de lanzamiento, pero deshabilita el inicio
automático de aplicaciones, al igual que una detención completa. No añade una ruta de ejecución exclusiva para
administradores ni otorga permiso de mutación a un lector.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD de secretos cifrados.

| Método | Efecto |
| ------ | ------ |
| `get({key})` | Descifra y lee uno |
| `set({key, value})` | Cifra y almacena |
| `delete({key})` | Elimina |
| `list()` | Lista claves (valores ocultos) |
| `generate({key, bytes?, encoding?})` | Genera y almacena un secreto aleatorio sin devolver su texto plano |
| `copy({from, to})` | Copia un secreto entre claves de bóveda sin exponer su texto plano |

Siempre restringido al rol `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Sincronización de estado entre daemons (de servicio a servicio, usada en
modo clúster).

| Método | Efecto |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Obtiene los datos de sincronización pendientes |
| `issueAlertDrill()` | Encola un incidente de prueba marcado en el worker para el controlador autenticado |
| `inspectAlertDrill(ticket)` | Lee la evidencia del worker para el ticket original. Ambos métodos de simulacro requieren `service_role`. |
| `ackDrained({ids, receipt?})` | Confirma lo que el llamador ha recibido de forma duradera |
| `getSyncStatus()` | Estado de sincronización actual |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Lee una página acotada de métricas históricas retenidas; identidad de administrador o de servicio |
| `acknowledgeReconciliation({proofs})` | Liquida la evidencia retenida frente a pruebas de base de datos vinculadas a la carga útil (solo identidad de servicio) |

`drainBuffer` y `readUnverifiedMetrics` aceptan administradores y máquinas autenticadas. Solo `service_role` puede confirmar un lote vaciado o liquidar evidencia histórica. Los administradores inspeccionan y reparan registros mediante `OmnitronNodes.reconcileNodeMetrics` en el controlador. La inspección es el comportamiento predeterminado. Pasa `restore: true` para reparar. El controlador vincula cada lote a su conexión de nodo autenticada. Todos los roles de lectura de Console y la máquina autenticada pueden llamar a `getSyncStatus`.

La replicación en producción utiliza la conexión de malla autenticada del maestro para obtener
lotes de `drainBuffer` de cada esclavo. El maestro ingiere un lote antes de llamar a
`ackDrained`; las entradas pendientes permanecen disponibles para reintento hasta que se confirman.
Las entradas rechazadas permanecen pendientes. Las entradas descartadas de forma permanente se registran como
errores y se confirman explícitamente.

Inspecciona las entradas pendientes, la última
confirmación, la accesibilidad del nodo y los registros de la malla al diagnosticar la replicación.
Una lectura no disponible es desconocida, no una cola pendiente vacía.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inventario del host.

| Método | Efecto |
| ------ | ------ |
| `getSnapshot({ fresh?, section? }?)` | CPU del host, memoria, puntos de montaje, interfaces externas, contenedores y daemon en ejecución. Una lectura nueva espera una única recolección compartida cuando la instantánea en caché ha expirado; pasa `{ fresh: true, section: 'disks' }` para obtener un `DiskSnapshot` ligero. |

La aplicación web utiliza esto para la tarjeta de información del host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Método | Rol | Efecto |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Estadísticas de retransmisión para lectores autorizados y pares máquina en el nodo maestro |
| `previewReset({ scope })` | `admin` | Previsualiza el tamaño de las tablas afectadas (`TelemetryResetPreview`) y emite un UUID de revisión de un solo uso válido durante 2 minutos |
| `resetHistory({ scope, review })` | `admin` | Verifica la revisión vinculada, trunca las tablas seleccionadas y confirma el recibo de auditoría `telemetry.reset` en una sola transacción (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Consulta el `TelemetryResetResult` confirmado (o `null`) tras perder una respuesta de confirmación |

Los trabajadores utilizan el protocolo autenticado `OmnitronSync` para la replicación de
registros y métricas; un controlador acusa recibo de los datos confirmados (consulta la
[evidencia de replicación](./cluster.md)).

Las operaciones de restablecimiento requieren un controlador PostgreSQL con almacenamiento de auditoría habilitado
(los trabajadores/esclavos y los daemons que solo usan SQLite las rechazan). Cada revisión está vinculada al
`userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) e identidad de
base de datos/tabla (`oid` y `pg_relation_filenode`) del llamador, expira tras 120
segundos y se consume antes de iniciar la ejecución en la base de datos.

Los DTO compartidos y las guardas de tipo en tiempo de ejecución se exportan desde
`@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`,
`TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`,
`TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`,
`isTelemetryReview`, `isTelemetryResetPreview` e `isTelemetryResetResult`.
Consulta [`omnitron telemetry reset`](./cli.md#telemetry-reset) y
[Restablecimiento del historial de telemetría](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Los controladores, trabajadores y daemons independientes informan su participación. Un controlador inscrito informa además su concesión (*lease*) de PostgreSQL.

| Método | Efecto |
| --- | --- |
| `getClusterState()` | Autoridad, motivo, época durable, vigencia de la concesión, líder observado y número de pares |
| `stepDown()` | Degradarse localmente y liberar la época de este controlador |
| `isLeader()` | Indica si este nodo posee una concesión vigente confirmada |

Todas las lecturas requieren el rol viewer/operator/admin o una identidad de servicio del plano de control.
La degradación requiere un administrador. Se han eliminado los antiguos
métodos anónimos de voto y latido (*heartbeat*). La observación de una concesión
no actúa como barrera (*fence*) para efectos remotos; consulta [coordinación del clúster](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Ingesta y consulta de trazas distribuidas.

| Método | Efecto |
| ------ | ------ |
| `ingestSpan(span)` | Enviar un único span |
| `ingestBatch({spans})` | Enviar varios |
| `getTrace({traceId})` | Obtener una traza |
| `queryTraces(filter)` | Filtrar por servicio / operación / duración / etiquetas / rango de tiempo |
| `getServiceMap()` | Topología derivada de llamadas entre servicios |

## Resumen de roles de autenticación {#auth-role-recap}

| Rol         | Miembros                           | Capacidad típica |
| ----------- | ---------------------------------- | ---------------- |
| `viewer`    | `viewer`, `operator`, `admin`      | Inspección de solo lectura |
| `operator`  | `operator`, `admin`                | Ciclo de vida + escalado |
| `admin`     | Solo `admin`                       | Ejecución arbitraria, automatización, SSH, apagado, secretos y cambios de rol |
| anónimo     | cualquiera con acceso al socket    | `ping` y endpoints públicos de inicio de sesión/sesión |

Los métodos de un mismo servicio pueden variar en cuanto al rol requerido:
- `OmnitronAuth.signIn` es anónimo;
  `OmnitronAuth.getActiveSessions` requiere cualquier llamador autenticado
  (`@Public({ auth: true })`), operando sobre la propia identidad del llamador
  — sin estar restringido a administradores.
- `OmnitronProject.listProjects` es de nivel viewer;
  `OmnitronProject.startStack` es de nivel operator; `OmnitronProject.deleteStack`
  es de nivel admin.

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

El mismo código funciona contra un daemon remoto cambiando la URL
(`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` también exporta auxiliares
compartidos del plano de control, incluidos `isLostRpcAcknowledgement` (que distingue una
pérdida ambigua de transporte de un rechazo RPC confirmado), `LONG_REQUEST_TIMEOUT`,
`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`,
`defaultProjectStarterNeeds`, `isProjectStarterNeeds` y
`projectStarterOptions`.

### Declaraciones de arranque de solo solicitud — `defineRequestOnly` {#define-request-only}

Cuando un artefacto de arranque sellado debe aceptar solicitudes en un desplazamiento de puerto ajustado
mientras difiere las tareas en segundo plano con efectos secundarios hasta una verificación explícita,
exporta su definición con `defineRequestOnly(input, spec)` desde
`@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Esto
filtra los módulos exclusivos de segundo plano sin puertos de escucha ni topología expuesta,
aplica `spec.portOffset` y sella los hooks del ciclo de vida para que los lectores de metadatos y los
propietarios de procesos habituales no puedan iniciar accidentalmente trabajadores diferidos.

## Antipatrones {#anti-patterns}

- **Llamar a métodos mutantes en el plano TCP público sin
  RBAC.** Los métodos de nivel operador modifican el estado de la aplicación — exponlos solo
  tras una autenticación adecuada.
- **Llamadas de larga duración por RPC.** Algunos métodos (despliegue, restauración de
  copias de seguridad) pueden ejecutarse durante minutos — prefiere patrones *fire-and-forget*
  (iniciar la ejecución; consultar el estado periódicamente) en lugar de mantener una llamada RPC abierta durante mucho tiempo.
- **Enviar telemetría sin autenticar al daemon.** Los trabajadores gestionados retienen las entradas de replicación en su buzón de salida (*outbox*). Supervisa la entrega mediante el nodo registrado y sus recibos de persistencia.
- **Tratar `OmnitronSync` como una API pública.** Es infraestructura interna entre
  daemons. Su forma puede cambiar entre versiones sin
  previo aviso.

## Servicios de lanzamientos y auditoría {#release-and-audit-services}

`OmnitronRelease` proporciona `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` y
`deployments`. Los operadores pueden usar `previewTests` para inspeccionar una selección de pruebas en la
revisión solicitada del proyecto antes de iniciar una compilación. `prune` (solo para administradores) acepta un
ámbito opcional `project`, protege las selecciones activas de pila (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease` y la evidencia de trabajadores o
consumidores) junto con el historial de auditoría, rechaza el parámetro heredado `apply: true` y requiere
el resumen hexadecimal `review` de 64 caracteres devuelto por su vista previa antes de eliminar artefactos. La ejecución de compilaciones y el estado de los artefactos están separados del historial de
despliegues. Consulta [Lanzamientos y verificación](./releases.md) para conocer el flujo de trabajo.

`OmnitronAudit` expone `available` y `list`, ambos restringidos a administradores.
Comprueba la disponibilidad antes de interpretar un resultado vacío como prueba de que no
se realizó ninguna operación. El registro de auditoría documenta quién solicitó cambios en el plano de control
y sus resultados.

## Administración de Console y SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Consulta [Acceso a Console](./access.md) para conocer las transacciones, la auditoría y la revocación.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Consulta [Espacio de trabajo SSH](./terminal.md) para obtener detalles sobre propiedad, verificación de hosts y E/S binaria acotada. Ambos servicios están registrados en un nodo maestro; no son APIs de gestión de usuarios de aplicaciones.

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
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | identidad de servicio de malla autenticada |

`OmnitronFiles` es la API de administración exclusiva del nodo maestro: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Cada llamada revalida la autoridad humana; las mutaciones y lecturas de contenido requieren intención de auditoría.

`OmnitronFileNode.invoke` se ejecuta en cada nodo y acepta el protocolo de archivos tipado v1 únicamente para pares de servicio autenticados del plano de control. Implementa acceso al sistema operativo, preparación privada (*staging*) y recibos de escritura durables. No es un proxy RPC para navegadores ni aplicaciones. Consulta [Espacio de trabajo de archivos](./files.md).


Las operaciones de detención, reanudación, enrutamiento y traspaso del destinatario en `OmnitronProject` aceptan únicamente una credencial de máquina autenticada.
`stopStack` y `resumeInstalledStack` las coordinan en nombre de un operador.
Los nodos verifican la propiedad y la admisión antes de aplicar un efecto. Sus recibos
durables quedan disponibles para el controlador tras una interrupción del transporte.

`OmnitronProject` también coordina migraciones aditivas de PostgreSQL revisadas
mediante seis métodos (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), delegando el aislamiento de
escritura (*writer fencing*) y la persistencia durable de resultados al servicio local independiente
de socket Unix `OmnitronPreservedDataOwner` del destinatario (`serveMigrationDataOwner`
de `@omnitron-dev/omnitron/recovery-review`). Además, `OmnitronFlows`
expone `markNotificationsRead` (e `inboxFor` en `notifications`) junto con
`OmnitronAlerts.markNotificationsRead` para sincronizar recibos de lectura de bandejas de entrada privadas
sobre Netron (`daemon.inbox_changed`). Las mutaciones de contenedores en
`OmnitronInfra` aceptan `ManagedContainerTarget` (`expectedContainerId`) para que una
acción obsoleta no pueda actuar sobre un contenedor recreado. Consulta
[Migraciones aditivas de PostgreSQL revisadas](./migrations.md#reviewed-additive-postgres-migrations).

## Véase también {#see-also}

- [Daemon](./daemon.md) — el servicio `OmnitronDaemon` + modelo de autenticación
- [Arquitectura](./architecture.md) — dónde residen estos servicios
- [CLI](./cli.md) — la mayoría de los comandos corresponden directamente a un método aquí descrito
- [Console](./console.md) — la aplicación web utiliza los mismos servicios
