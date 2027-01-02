---
sidebar_position: 6
id: "es/omnitron/services-reference"
slug: "/es/docs/omnitron/services-reference"
title: "Referencia de servicios"
description: "Todos los servicios RPC expuestos por el demonio — nombres, métodos y roles."
locale: "es"
canonicalId: "omnitron/services-reference"
canonicalSha256: "fed6ccf779dcd643"
---

# Referencia de servicios {#services-reference}

Consulta el ID de servicio y el recuento de métodos públicos para la [fuente indexada](../reference/api-index.mdx) a continuación. Los roles, las restricciones de transporte y los módulos habilitados determinan qué llamadas puede realizar un cliente. Un administrador local y un par inscrito utilizan servicios diferentes para revisar una transferencia de flujo. [Autenticación del demonio](./daemon.md#auth-flow)

Vuelve a comprobar esta página desde la raíz del repositorio del sitio web, reemplazando la ruta de ejemplo por tu copia local del código fuente de Omni obtenida por separado:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

La comprobación lee cada clase de servicio y sus propios métodos `@Public` desde el demonio y el servicio de salud de Titan importado, y luego los compara con la tabla. Consulta las
[instrucciones de descarga del código fuente](../community/contributing.md#work-on-the-documentation).

## Índice rápido {#quick-index}

| Archivo | ID de servicio (Netron) | Métodos | Control de rol (típico) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | lectura del plano de control (estado); administrador local de Unix (dirección de control y publicación de Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | lector (permisos efectivos) + administrador (cuentas) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | administrador + sesión humana activa / CLI local de confianza |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | lector (lectura + confirmaciones de lectura propias) + operador (mutación) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | administrador |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | mixto (5 allowAnonymous; 2 autenticados) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | lector (lectura) + administrador (mutación) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | lector (historial) + operador (despliegue/reversión) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | lector |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | lector (suscripción, cancelación de suscripción, estadísticas) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Lecturas de lector, inventario y retenciones de ubicación de operador (`drainNode`/`resumeNode`), liberación sin conexión de administrador |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Los operadores previsualizan grafos y envían propuestas de sala. Los administradores gestionan activaciones, entregas y confirmaciones de lectura. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | El administrador prepara, invita, revoca, entrega y comprueba la confirmación del controlador receptor. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Identidad de servicio inscrita y admisión de transferencia para sondeo y confirmación de pares. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | lector |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 28 | Inventario y observaciones de almacenamiento de lector, control de contenedores de operador, admisión de almacenamiento y protecciones de rechazo del plano de control, acciones restringidas de host y puerta de enlace |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | administrador |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | lector para consultas y estadísticas de registros, `service_role` para `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 57 | Inventario de lector, operaciones de paquetes de operador, reparación de administrador, simulacros, transiciones del sistema, revalidación de preparación y actualizaciones de pares de usuario-gestor de Linux |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Cada operación comprueba su identidad inscrita, firma o prueba específica de la ceremonia. [Recuperación del propietario](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | administrador + sesión humana activa / CLI local de confianza |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Lecturas y revisiones de detención de lector; ciclo de vida, revisiones de inicio y comprobaciones de versión de operador; el administrador gestiona registros, revisiones de host/migración/ubicación, recargas locales de puerta de enlace, migraciones de versión preparadas, migraciones aditivas revisadas de PostgreSQL y el protocolo de destinatario de credenciales de máquina |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventario de lector, previsualización de pruebas de operador, registros, compilación y atestación, poda y anulaciones de administrador |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrador de instancia a través del socket Unix local privado. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Acciones de sala de operador, herramientas de ámbito de turno y adaptadores conectados localmente. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | administrador |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Lecturas del plano de control, reparación restringida y operaciones de simulacro exclusivas para máquinas |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | lector |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | lector (lectura); operador/administrador (ingesta) |

La participación en el clúster se expone en controladores, workers y demonios independientes:

| Archivo | ID de servicio (Netron) | Métodos | Control de rol |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | lecturas autenticadas y renuncia de administrador |

Además del supervisor principal:

| Archivo | ID de servicio | Métodos | Control de rol |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | mixto — véase [Demonio](./daemon.md#rpc-surface--omnitrondaemon-service) |

El demonio expone su fachada de métricas protegida por rol e importa el servicio de salud de Titan:

| Archivo | ID de servicio | Métodos | Control de rol |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Lecturas de lector/plano de control (incluido `getStorageStatus`); `flush` de operador/plano de control; `cleanup` y `evictApp` de administrador |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` y `ready` públicos, 5 métodos detallados requieren acceso de lectura del plano de control |

`OmnitronMetrics` requiere autorización para cada método. Usa `omnitron doctor` para comprobar qué métodos de diagnóstico expone un demonio determinado a una conexión no autenticada. Informa la exposición observada como `auth.anonymous-surface`.

## Convención de nomenclatura {#naming-convention}

La mayoría de los ID de servicio usan la forma PascalCase `Omnitron<Subsystem>` sin
sufijo de versión. `Health@1.0.0` es la excepción y no se va a
renombrar: el ID es la forma versionada propia de Netron, declarada por
`@omnitron-dev/titan-health` para cada aplicación que importa el
módulo, por lo que no corresponde a omnitron cambiarlo. Consúltalo con el sufijo
incluido.

## Qué enumera `availableServices` {#what-availableservices-lists}

Cuando `query_interface` falla, el demonio registra los ID que sí tiene.
Esa lista es un **superconjunto** de esta página: las aplicaciones gestionadas registran
sus propios servicios en el mismo registro de Netron. Una aplicación puede
registrar `TransformWorker` junto con los servicios propios del demonio.
Un nombre en esa lista no es prueba de un servicio del demonio, y su ausencia
en esta página no es prueba de una omisión.

Consulta los servicios mediante el mecanismo de interfaz estándar de Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

La CLI y la aplicación web hacen exactamente esto internamente. Las interfaces
de cliente tipadas para los servicios del demonio se publican desde
`@omnitron-dev/omnitron/dto/services` (incluidas `IDaemonService`,
`IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`,
`IOmnitronInfraService`, `IOmnitronDeployService`, `IOmnitronNodesService`,
`IOmnitronReleaseService`, `IOmnitronPipelinesService`, `IOmnitronAlertsService`,
`IOmnitronFleetService`, `IOmnitronMetricsService`, `IOmnitronFlowsService`,
`IOmnitronStudioService`, `IOmnitronFilesService`, `ITelemetryResetService`,
entre otras); los servicios IPC internos y privados del demonio o guardián en sockets Unix
locales dedicados (`OmnitronBackendControl`, `OmnitronExecution`, `OmnitronSupervisor`,
`OmnitronPreservedDataOwner`) no están expuestos en el bus público del demonio.

## Resumen por servicio {#per-service-summary}

Cada subsección enumera los métodos a los que puedes llamar directamente. Para consultar los tipos completos de parámetros y retorno, consulta `src/services/<name>.rpc-service.ts` y los tipos de `src/shared/dto/` que importa.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Reglas de alerta y entrega para umbrales definidos por el operador (la métrica supera un valor, la aplicación falló N veces, etc.).

| Método | Efecto |
| ------ | ------ |
| `getRules()` | Todas las reglas de alerta |
| `createRule(...)` | Definir una nueva regla |
| `updateRule({id, expectedRevision?, ...})` | Actualizar parcialmente una regla (`expectedRevision` opcional protege contra ediciones concurrentes) |
| `deleteRule({id, expectedRevision?})` | Eliminar una regla (`AlertRuleTarget` con `expectedRevision` opcional) |
| `getEvents({ruleId?, status?, limit?})` | Eventos de alertas activadas |
| `acknowledgeAlert({alertId})` | Marcar como confirmada (quien confirma se obtiene de la sesión autenticada) |
| `getActiveAlerts({limit?, inboxFor?})` | Alertas actualmente activas y sin resolver (pasa `inboxFor` para proyectar el estado de lectura por usuario) |
| `markNotificationsRead({inboxFor, ids})` | Persistir los recibos de lectura de la bandeja de alertas por usuario (`viewer`+) |
| `getSummary()` | Conteos agregados (abiertas / confirmadas / resueltas) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Autenticación de usuarios, gestión de sesiones y emisión de JWT.

| Método | Efecto |
| ------ | ------ |
| `signIn(credentials)` | Iniciar una sesión; devuelve el JWT y el id de sesión |
| `validateToken({token})` | Verificar un JWT; devuelve los claims |
| `validateSession({sessionId})` | Verificar un id de sesión |
| `refreshSession({sessionId})` | Renovar la expiración de la sesión |
| `signOut({sessionId})` | Cerrar sesión |
| `getActiveSessions()` | Listar las sesiones activas propias del invocador |
| `changePassword({oldPassword, newPassword})` | Cambio de contraseña de autoservicio |

`signIn`, `validateToken`, `validateSession`, `refreshSession` y
`signOut` son todos `allowAnonymous` (el id de sesión o el token es la
credencial). `getActiveSessions` y `changePassword` son
`@Public({ auth: true })` — cualquier invocador autenticado, operando sobre
su propia identidad (sin restricción de administrador).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Copia de seguridad, restauración y programación de bases de datos.

| Método | Efecto |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Copia de seguridad puntual de una base de datos |
| `createArtifactBackup({project, stack, kind, bucket?})` | Capturar `storage-objects` (bucket explícito) o `tor-keys` de un stack |
| `createAllBackups(...)` | Hacer copia de seguridad de cada base de datos registrada |
| `createFullBackup(...)` | Copia de seguridad completa incluyendo el estado que no es de base de datos |
| `listBackups({database?})` | Listar las copias de seguridad disponibles |
| `restoreBackup({backupId, operationId?})` | Restaurar desde una copia de seguridad |
| `deleteBackup({backupId})` | Eliminar un archivo de copia de seguridad |
| `setSchedule({database, cron})` | Configurar copias de seguridad recurrentes |
| `getSchedule({database})` | Leer la programación actual |
| `listSchedules()` | Todas las programaciones configuradas |
| `getBackupStatus()` | Presupuesto efectivo de transferencia de bases de datos, resultados de programación, próximas ejecuciones y cobertura de stacks |
| `removeSchedule({database})` | Eliminar una programación |
| `listOperations()` | Recibos de copias de seguridad y restauraciones pendientes, incluidas las copias de seguridad desconocidas revisadas |
| `getOperation({id})` | Leer un recibo de operación retenido, o `null` cuando no existe |
| `cancelOperation({id, revision})` | Solicitar la cancelación de la revisión exacta de la operación revisada |
| `reconcileOperation({id, revision})` | Inspeccionar la evidencia de ejecución retenida tras perderse la propiedad del backend; nunca vuelve a ejecutar el efecto |
| `acknowledgeUnknownBackup({id, revision, reason})` | Registrar la decisión de un administrador de permitir una nueva copia de seguridad preservando el resultado desconocido y la restricción de restauración; disponible desde 0.4.13 |

Controlado mediante los comandos `omnitron backup`. Las lecturas (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) requieren
`viewer`; cada mutación requiere `admin`.

Un ID de operación identifica un intento;
reutilizarlo no vuelve a ejecutar la copia de seguridad ni la restauración. Lee el último recibo
antes de cancelar o reconciliar: si la revisión ha cambiado, se rechaza. La cancelación
puede devolver `cancelling` o `unknown` mientras la finalización no esté confirmada, y no
deshace las escrituras en base de datos ya aplicadas por una restauración. La reconciliación observa el
recurso de ejecución registrado; no puede inferir el éxito a partir de un proceso ausente ni
volver a reproducir una operación no confirmada. La revisión administrativa registra al actor autenticado
y la revisión exacta; no certifica un archivo ni detiene un ejecutor. Consulta
[revisión de copia de seguridad desconocida](./cli.md#backup-unknown-review) para conocer la admisión en línea/sin conexión
y el requisito de entorno de ejecución compatible.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Acceso de compatibilidad a registros heredados de operaciones por aplicación.

| Método | Efecto |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Rechaza la operación: usa el flujo de trabajo de despliegue de release/stack |
| `rollback({app, deployedBy?})` | Rechaza antes de cualquier mutación; selecciona la release anterior mediante el flujo de trabajo de stack |
| `getHistory({app?, limit?})` | Registros heredados de operaciones retenidos; las etiquetas no son evidencia de artefactos |
| `listDeployableApps()` | Lista vacía: no hay ningún ejecutor de artefactos por aplicación instalado |

Las etiquetas históricas de estrategia se conservan como solicitudes registradas, no como evidencia de un despliegue implementado.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Descubrimiento de destinos gestionados por Omnitron a través de Docker y SSH.

| Método | Efecto |
| ------ | ------ |
| `discoverContainers()` | Escanear Docker local |
| `discoverNodes({hosts})` | Escanear por SSH los hosts indicados |
| `scanAll()` | Escaneo combinado |

Utilizado por `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Bus de eventos entre procesos sobre Netron. La aplicación web se suscribe aquí para
recibir actualizaciones de la interfaz en vivo.

| Método | Efecto |
| ------ | ------ |
| `subscribe({channels, ...})` | Registrar un suscriptor; devuelve `subscriberId` |
| `unsubscribe()` | Eliminar la suscripción perteneciente a la conexión invocadora |
| `getStats()` | Número de suscriptores |

Los tres métodos admiten el rol viewer. La publicación es interna al demonio.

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
| `getNode({nodeId})` | Inspeccionar un nodo |
| `getSummary()` | Salud y conteos agregados |
| `registerNode(registration)` | Añadir un nodo a la flota |
| `removeNode({nodeId})` | Eliminar |
| `setRole({nodeId, role})` | Promover o degradar un nodo |
| `drainNode({nodeId})` | Establecer una retención de ubicación de endpoints (`{ success, drainRevision }`); los procesos en ejecución permanecen activos |
| `resumeNode({nodeId, drainRevision})` | Levantar una retención de ubicación cuando el nodo tiene un latido reciente (`<= 30s`) y un `drainRevision` coincidente (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Levantar una retención de ubicación en un nodo sin conexión y marcarlo como sin conexión (`admin`) |

Las lecturas (`listNodes`, `getNode`, `getSummary`) requieren `viewer`;
las actualizaciones de inventario y las retenciones de ubicación (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
requieren `operator`; `releaseOfflineNode` requiere `admin`. El planificador registra la actividad local frente a su propio registro.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Sondas de salud activas — ejecuta comprobaciones HTTP / TCP / BD bajo demanda.

| Método | Efecto |
| ------ | ------ |
| `checkApp({appName, port?})` | Sondear una aplicación |
| `checkApps()` | Sondear todas las aplicaciones |
| `checkInfrastructure()` | Sondear Postgres / Redis / etc. |
| `checkAll()` | Informe completo de salud de la plataforma |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inventario de infraestructura aprovisionada, control de contenedores e ingress gestionado por el host.

| Método | Efecto |
| ------ | ------ |
| `getState()` | Estado completo de la infraestructura (contenedores, entorno, redes) |
| `listContainers({owner?}?)` | Todos los contenedores gestionados (filtro `owner` opcional) |
| `getConnectionInfo({service, project?, stack?})` | Host / puerto / credenciales resueltos para un servicio lógico |
| `getContainerLogs({container, expectedContainerId?, tail?})` | Seguir los registros de un contenedor |
| `startContainer({container, expectedContainerId?})` | Iniciar un contenedor gestionado (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | Detener un contenedor gestionado (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Eliminar un contenedor gestionado (`ManagedContainerTarget`) |
| `reviewStack` | Inspeccionar una infraestructura de stack existente para su preservación sin reconciliarla |
| `provisionStack` / `inspectHostServices` | Reconciliar o inspeccionar la infraestructura en el host ejecutor |
| `observeHostStartup` | Sondear unidades de host seleccionadas sin leer líneas de comandos, registros ni credenciales |
| `selectGatewayModule` | Verificar y seleccionar el módulo Lua revisado en un gateway retenido bajo la parada del destinatario |
| `configureHostIngress` / `getHostIngress` | Configurar la propiedad del ingress o leer el estado configurado/observado |
| `checkHostIngress` / `validateHostIngress` | Inspeccionar el cambio propuesto y validar las entradas de publicación |
| `applyHostIngress` / `removeHostIngress` | Publicar o eliminar el ingress de un propietario con comprobaciones de generación |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Restaurar un propietario o revertir una toma de control usando la generación esperada |
| `recoverHostIngress` | Recuperar una publicación de ingress interrumpida |
| `observeStorage` / `storageActivity` | Leer los márgenes de almacenamiento local, límites de montaje (`readyDecline?`) y reservas de lotes de almacenamiento activas o en pausa (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `guardStorageDecline` / `reserveStorage` / `submitStorage` / `settleStorage` | Inspeccionar, proteger rechazos no aprobados, reservar, enviar y liquidar tickets de lotes de almacenamiento acotados del controlador (`CONTROL_PLANE_ROLES`); `storageStatus(scope)` acepta los IDs de instantánea opcionales `declineId` y `headroom` (`StorageStatusRequest`) e informa `headroom`, `declineCheck`, `declineGuard`, `lastDeclineGuard` y `declineAfterMs`; `guardStorageDecline` evita que un controlador obsoleto acepte una segunda escritura tras un rechazo no aprobado; admite `observedSettlement: true`, vinculación `jobVersion` / `withdrawalDigest` (`outstandingVersionDigest`, `outstandingTopology`, `declined`, `recovered`), `settleStorage({ ticket, outcome, snapshot?, recovery? })` reciente posterior a la escritura y retiro no reclamado mediante `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })` |

Los usuarios con rol viewer pueden leer el inventario y los registros. Iniciar, detener y eliminar contenedores
requiere un operador o administrador. Los detalles de conexión, el aprovisionamiento, la inspección
del host y la selección de gateway admiten operadores, administradores y máquinas autenticadas.
La configuración de ingress, la reversión de toma de control y la recuperación requieren `admin`
o `service_role`. Una credencial de servicio otorga únicamente los métodos que la admiten.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integración con Kubernetes.

| Método | Efecto |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Listar pods |
| `getPod({name, namespace?})` | Obtener un pod |
| `deletePod({name, namespace?})` | Eliminar pod |
| `getPodLogs({name, namespace?, tail?})` | Mostrar las últimas líneas de logs |
| `listDeployments({namespace?})` | Listar deployments |
| `scaleDeployment({name, replicas, namespace?})` | Escalar |
| `restartDeployment({name, namespace?})` | Reinicio gradual |
| `listServices({namespace?})` | Listar servicios |
| `execInPod({pod, command, namespace?})` | Ejecutar comando en pod |

Impulsado por `omnitron k8s ...`. Cada método requiere `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Consulta y transmisión de logs.

| Método | Efecto |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtrar logs |
| `getLogStats()` | Tamaño de log por aplicación y estadísticas de rotación |
| `getIngestionStats()` | Totales ingeridos / descartados y profundidad del búfer |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | Últimas `tail` entradas, de la más antigua a la más reciente (predeterminado 100) |
| `readLocalLaunchLogs({handles, ...})` | Paginar filas de la base de datos `logs` locales del destinatario (`nodeId IS NULL`) para identificadores confirmados y ventana de lanzamiento (`service_role`) |

`omnitron logs` llama a `queryLogs` o `streamLogs`. Ten en cuenta que
el filtro de texto completo es `search`, no `grep`, y `streamLogs` funciona por
sondeo: devuelve una página que termina en el momento actual y no mantiene una
suscripción abierta.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Usa `OmnitronNodes` para comprobar una máquina registrada, inspeccionar su historial de salud o gestionar su software. Consulta [Entrega y recuperación de Linux](./cluster.md#linux-system-delivery) para conocer el orden de las operaciones.

| Categoría de métodos | Métodos |
| --------------- | ------- |
| Inventario | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Comprobaciones | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Historial | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Varios | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Daemon remoto | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Malla y telemetría | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Reparación histórica (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Operaciones de paquetes | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Simulacro de entrega de alertas](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Recuperación de etapa pasiva | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Entrega y activación del sistema | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `completeSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `sealSystemPreparation`, `revalidateSystemPreparation`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`) |
| Actualizaciones de pares de gestor de usuarios (admin) | `inspectUserEnrollment`, `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| Actualizaciones | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Despliegue de backend gestionado | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` (exponiendo `preflightSelectionRevision` en `KernelRolloutTarget`) |

Incluye la maquinaria de barra de disponibilidad que la aplicación web utiliza para dibujar
barras de disponibilidad en verde/amarillo/rojo.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Automatización con Xec y shell, compartida por Console, CLI y MCP local. Desde Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` y los ID de ejecución estables generados por el llamador comparten un mismo contrato de ejecución duradera. Todos los métodos requieren `admin`; una sesión humana se revalida en el límite del servicio. Las mutaciones deben registrar una intención de auditoría antes de surtir efecto.

| Método | Efecto |
| ------ | ------ |
| `createPipeline(definition)` | Definir un pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Reemplazar condicionalmente la definición revisada, preservando su ID y su historial de ejecuciones |
| `getPipeline({id, workspace?})` | Leer un pipeline, su revisión y su capacidad de actualización condicional |
| `listPipelines(query?)` | Listar definiciones registradas (consulta opcional de paginación/filtro) |
| `listWorkspace({project, stack?, limit?})` | Devolver las definiciones y los resúmenes históricos de ejecución para el espacio de trabajo seleccionado. Las definiciones usan sus destinos actuales y las ejecuciones usan los destinos registrados en la admisión. |
| `deletePipeline({id})` | Eliminar un pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Persistir una solicitud estable sin ejecutarla |
| `startRun({runId, expectedDigest, params?})` | Reclamar la solicitud revisada una vez, o recuperar su recibo existente |
| `resumeRun({runId, expectedDigest, params?})` | Continuar el punto de control revisado, preservando el trabajo completado y bloqueando efectos inciertos |
| `reconcileRun({runId})` | Inspeccionar recibos de lanzamiento remotos sin despacho, conservando la convergencia de destino o un resultado desconocido |
| `executePipeline({runId, id, expectedRevision, params?})` | Preparar e iniciar mediante el mismo contrato estable de ID de ejecución |
| `cancelRun({runId})` | Solicitar cancelación y esperar la ejecución propia, devolviendo `{ success, status?, unconfirmed? }` |
| `getRunStatus({runId})` | Una ejecución con salida acotada por paso, `remoteOutcome?: 'completed' \| 'unconfirmed'` y diagnósticos |
| `listRuns({pipelineId?, limit?})` | Resúmenes de historial acotados; excluye la salida de pasos y los parámetros |
| `inspectPhysicalRestore({project, stack, ...})` | Inspeccionar un ensayo de restauración física de PostgreSQL y su evidencia registrada |

Consulta [Automatización con Xec](./automation.md) para conocer los límites de ejecución, la revisión de revisiones, la cancelación y la recuperación ante fallos. Un paso `kind: "release"` incluye un `PipelineReleaseTarget`: proyecto registrado, stack, aplicación, identidad del artefacto productor y entrada compilada relativa al paquete. El propietario residente verificado proporciona el ejecutable. Los registros `PipelineReleaseExecution` por intento mantienen la evidencia observada de instalación y del propietario separada de la definición guardada. Consulta [pasos de lanzamiento fijados](./automation.md#execute-a-pinned-release). Un proceso hijo no es un entorno aislado (sandbox) para código de agente no confiable.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` es exclusiva para administradores: captura declaraciones de arranque en procesos secundarios acotados y persiste la última instantánea exitosa. Devuelve `refreshed` y los `failures` por aplicación, conservando los metadatos anteriores si se produce un fallo. Las operaciones de lector `getTopology` y `getTopologyWorkspace` informan del origen de la declaración, la hora de captura y las advertencias de cobertura sin importar código de arranque. Consulta [cobertura de declaraciones](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` es una operación explícita de lector. Compara los hashes y los recuentos de bytes de los archivos retenidos con el catálogo de versiones, informa de los puntos de entrada instalados modificados y los metadatos de compilación del framework, y nunca crea recibos de lanzamiento. Su contraparte de nodo, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, acepta claves canónicas de inventario de propietario y admite tanto lectores humanos como identidades de servicio de clúster autenticadas. Ambas son de solo lectura, acotadas y están ausentes del sondeo de estado. Consulta [evidencia de la versión](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` es una operación de lector. Devuelve comprobaciones de requisitos previos con marca de tiempo, cambios planificados y cobertura explícita no verificada sin aprovisionar ni importar los arranques de las aplicaciones. Los nombres de configuración importados se resuelven al mismo ámbito de ejecución que el inicio; el informe conserva los nombres públicos del proyecto y de la pila. Los lectores concurrentes comparten una misma inspección en curso. Consulta [preparación previa al inicio](./console.md#stacks).

El registro de proyectos y pilas expone comprobaciones de versiones, operaciones de cuenta, propiedad de la infraestructura y recibos del ciclo de vida por nodo.

| Categoría de método | Métodos |
| ------------------- | ------- |
| Proyectos | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Aplicaciones y topología del proyecto | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Espacio de trabajo objetivo | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Inventario de pilas | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Ciclo de vida | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Propiedad de la infraestructura | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Configuración del host | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Cuentas de la pila | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Detención y reanudación de destinatarios | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Enrutamiento y traspaso de destinatarios | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Ubicación | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Preparación de versiones | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migración y recuperación | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Despliegue | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` y `migrateRelease` (solo para administradores) revisan y ejecutan migraciones de versiones locales preparadas contra enlaces de PostgreSQL retenidos con registros por programa (rechazados por `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (solo para administradores) vincula contadores de intentos de controlador de un solo uso para el envío reanudable de versiones, `checkRelease`/`deployReviewedRelease` aceptan `applicationChange` (`{ add }` o `{ returnOf }`) bajo `infrastructure: 'preserve'`, y `stackMaintenance` admite además acciones revisadas de mantenimiento por par de usuarios `'review' | 'hold' | 'verify' | 'release'` con `userHold` (devolviendo `UserMaintenanceReceipt` y `holdReview`).

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
es solo para administradores. Sin `review`, previsualiza una recarga de puerta de enlace
de árbol de trabajo local para un único cambio en `lua/*.lua` entre dos commits de Git
distintos de 40 caracteres frente a la copia de trabajo montada y el contenedor preservado
(`operation: 'reload'` o `'adopt'`). Pasar `retainedStop` (el UUID v4 en minúsculas de la
detención `--keep-infrastructure` completada actual en una pila local deshabilitada) revisa
una puerta de enlace de copia de trabajo en frío sin iniciar aplicaciones (`savedStart: null`,
`launch: 'separate-review-required'`). Pasar el resumen SHA-256 de 64 caracteres devuelto en
`review` aplica esa transición exacta y audita `project.infrastructure.reload-gateway`
(incluyendo `retainedStop` cuando está presente) sin registrar rutas locales, contenidos de
archivos ni observaciones de workers.

`reviewGatewayPreparation` y `retryPublishedApplications` (ambas solo para administradores)
coordinan la recuperación revisada tras un rechazo en la carga directa a la puerta de enlace.
`reviewGatewayPreparation` verifica ambos árboles de aplicaciones instaladas, el selector
directo, la generación en servicio y la evidencia del rechazo bajo un arrendamiento de host,
devolviendo `{ gatewayReview }`. Pasar `gatewayReview` a `retryPublishedApplications` realiza
un único reintento exclusivamente estático sin reinstalar aplicaciones, cambiar el selector
ni recargar la puerta de enlace.

`updateProject({ name, path })` cambia la ubicación registrada conservando el nombre del
proyecto, el historial de registro, la configuración de pilas habilitadas y el espacio de
nombres del área de trabajo. El nombre base del directorio no constituye una solicitud de
cambio de nombre. Detén las pilas en ejecución o en proceso de inicio antes de mover un
proyecto a otro directorio de versiones. La configuración se vuelve a cargar desde la nueva
ruta en el siguiente inicio. Una ruta rechazada deja el registro sin cambios. Utiliza un
directorio de versiones inmutable para las actualizaciones; de lo contrario, un enlace
simbólico `current` mutable puede hacer que las definiciones de procesos y las identidades de
paquetes instalados entren en desacuerdo.

Roles: todas las lecturas (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) requieren
`viewer`; `startStack`, `stopStack` y `resumeInstalledStack` requieren `operator`; las
operaciones CRUD de proyecto (`addProject`, `updateProject`, `removeProject`) y las
operaciones CRUD de pila (`createStack`, `deleteStack`) requieren `admin`. Las mutaciones de
objetivo (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) también requieren `admin`.
Estas persisten la intención objetivo, no la configuración de despliegue ejecutable. Consulta
el [contrato del espacio de trabajo](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` y
`stopStack({ project, stack, review?, keepInfrastructure? })` comparten el mismo modo booleano
estricto. Si se omite o es `false`, elimina los contenedores de la pila después de que se
detengan las aplicaciones; si es `true`, los conserva junto con su propiedad. Las cadenas,
los números y `null` no son válidos. El modo forma parte del resumen de revisión, del plan de
nodo y del permiso de clúster firmado; cambiarlo invalida la revisión. Un recibo de retención
confirmado registra `keepInfrastructure: true`, `keptContainers` y una lista
`removedContainers` vacía. La propiedad pública `stopOperation.keepInfrastructure` mantiene el
modo seleccionado entre recargas de página y del backend. La retención conserva la selección
de versión, pero deshabilita el inicio automático de aplicaciones, igual que una detención
completa. No añade una ruta de ejecución exclusiva para administradores ni otorga a un
`viewer` permiso para mutar.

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

Siempre restringido por el rol `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Sincronización de estado entre daemons (de servicio a servicio, utilizada en
modo clúster).

| Método | Efecto |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Extrae los datos de sincronización pendientes |
| `issueAlertDrill()` | Encola un incidente de prueba marcado en el worker para el controlador autenticado |
| `inspectAlertDrill(ticket)` | Lee la evidencia del worker para el ticket original. Ambos métodos de simulacro requieren `service_role`. |
| `ackDrained({ids, receipt?})` | Confirma la recepción de lo que el llamante ha tomado de forma duradera |
| `getSyncStatus()` | Estado actual de sincronización |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Lee una página acotada de métricas históricas retenidas; identidad de administrador o de servicio |
| `acknowledgeReconciliation({proofs})` | Liquida la evidencia retenida frente a pruebas de base de datos vinculadas a la carga útil (solo identidad de servicio) |

`drainBuffer` y `readUnverifiedMetrics` aceptan administradores y máquinas autenticadas. Solo `service_role` puede confirmar un lote drenado o liquidar evidencia histórica. Los administradores inspeccionan y reparan registros mediante `OmnitronNodes.reconcileNodeMetrics` en el controlador. La inspección es el comportamiento predeterminado. Pasa `restore: true` para reparar. El controlador vincula cada lote a su conexión de nodo autenticada. Todos los roles de lectura de Console y la máquina autenticada pueden llamar a `getSyncStatus`.

La replicación en producción utiliza la conexión de malla autenticada del maestro para extraer
lotes de `drainBuffer` de cada esclavo. El maestro ingiere un lote antes de llamar a
`ackDrained`; las entradas pendientes permanecen disponibles para reintento hasta que se
confirman. Las entradas rechazadas permanecen pendientes. Las entradas descartadas de forma
permanente se registran como errores y se confirman explícitamente.

Inspecciona las entradas pendientes, la última confirmación, la accesibilidad del nodo y los
registros de la malla al diagnosticar la replicación. Una lectura no disponible es desconocida,
no una cola pendiente vacía.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inventario del host.

| Método | Efecto |
| ------ | ------ |
| `getSnapshot({ fresh?, section? }?)` | CPU del host, memoria, puntos de montaje, interfaces externas, contenedores y daemon en ejecución. Una lectura nueva espera a una única recopilación compartida cuando la instantánea en caché ha envejecido; pasa `{ fresh: true, section: 'disks' }` para obtener un `DiskSnapshot` ligero. |

La aplicación web utiliza esto para la tarjeta de información del host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Método | Rol | Efecto |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Estadísticas de retransmisión para lectores autorizados y pares de máquina en el nodo maestro |
| `previewReset({ scope })` | `admin` | Previsualiza los tamaños de las tablas afectadas (`TelemetryResetPreview`) y emite un UUID de revisión de un solo uso válido durante 2 minutos |
| `resetHistory({ scope, review })` | `admin` | Verifica la revisión vinculada, trunca las tablas seleccionadas y confirma el recibo de auditoría `telemetry.reset` en una sola transacción (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Consulta el `TelemetryResetResult` confirmado (o `null`) tras la pérdida de una respuesta de confirmación |

Los workers utilizan el protocolo autenticado `OmnitronSync` para la replicación
de registros y métricas; un controlador acusa recibo de los datos confirmados
(consulta la [evidencia de replicación](./cluster.md)).

Las operaciones de restablecimiento requieren un controlador PostgreSQL con
almacenamiento de auditoría habilitado (los workers/esclavos y los daemons solo
con SQLite las rechazan). Cada revisión está vinculada al `userId`, `sessionId`,
`scope` (`'metrics' | 'logs' | 'both'`) e identidad de base de datos/tabla
(`oid` y `pg_relation_filenode`) del llamante, caduca después de 120 segundos y
se consume antes de que comience la ejecución en la base de datos.

Los DTO compartidos y las guardas de tipo en tiempo de ejecución se exportan
desde `@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`,
`TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`,
`TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`,
`isTelemetryReview`, `isTelemetryResetPreview` y `isTelemetryResetResult`.
Consulta [`omnitron telemetry reset`](./cli.md#telemetry-reset) y
[Restablecimiento del historial de telemetría](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Los controladores, workers y daemons independientes informan su participación. Un controlador inscrito informa adicionalmente su concesión (`lease`) de PostgreSQL.

| Método | Efecto |
| --- | --- |
| `getClusterState()` | Autoridad, motivo, época durable, frescura de la concesión, líder observado y número de pares |
| `stepDown()` | Degradarse localmente y liberar la época de este controlador |
| `isLeader()` | Indica si este nodo posee una concesión vigente confirmada |

Todas las lecturas requieren viewer/operator/admin o una identidad de servicio
del plano de control. La degradación voluntaria requiere un administrador. Los
antiguos métodos anónimos de votación y latido han sido eliminados. La
observación de una concesión no constituye una barrera para efectos remotos;
consulta [coordinación de clúster](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Ingestión + consulta de trazas distribuidas.

| Método | Efecto |
| ------ | ------ |
| `ingestSpan(span)` | Enviar un único span |
| `ingestBatch({spans})` | Enviar varios |
| `getTrace({traceId})` | Una traza |
| `queryTraces(filter)` | Filtrar por servicio / operación / duración / etiquetas / rango de tiempo |
| `getServiceMap()` | Topología derivada de llamadas entre servicios |

## Resumen de roles de autenticación {#auth-role-recap}

| Rol         | Miembros                           | Capacidad típica |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Inspección de solo lectura |
| `operator`  | `operator`, `admin`                | Ciclo de vida + escalado |
| `admin`     | solo `admin`                       | Ejecución arbitraria, automatización, SSH, apagado, secretos, cambios de rol |
| anónimo     | cualquiera con acceso al socket    | `ping` y endpoints públicos de inicio de sesión/sesión |

Los métodos del mismo servicio pueden variar en rol:
- `OmnitronAuth.signIn` es anónimo;
  `OmnitronAuth.getActiveSessions` requiere cualquier llamante autenticado
  (`@Public({ auth: true })`), operando sobre la propia identidad del llamante
  — no está restringido a administradores.
- `OmnitronProject.listProjects` es viewer;
  `OmnitronProject.startStack` es operator; `OmnitronProject.deleteStack`
  es admin.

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
(`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` también exporta
auxiliares compartidos del plano de control, incluidos
`isLostRpcAcknowledgement` (que distingue la pérdida ambigua de transporte del
rechazo RPC confirmado), `LONG_REQUEST_TIMEOUT`,
`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`,
`defaultProjectStarterNeeds`, `isProjectStarterNeeds` y
`projectStarterOptions`.

### Declaraciones de arranque solo para solicitudes — `defineRequestOnly` {#define-request-only}

Cuando un artefacto de arranque sellado debe aceptar solicitudes en un
desplazamiento de puerto distinto mientras pospone tareas en segundo plano con
efectos secundarios hasta una verificación explícita, exporta su definición con
`defineRequestOnly(input, spec)` desde `@omnitron-dev/omnitron`
(`RequestOnlyDefinition`, `RequestOnlySpec`). Esta función filtra los módulos
exclusivamente en segundo plano sin puertos de escucha ni topología expuesta,
aplica `spec.portOffset` y sella los hooks de ciclo de vida para que los lectores
de metadatos y los propietarios de procesos ordinarios no puedan iniciar
accidentalmente workers diferidos.

## Antipatrones {#anti-patterns}

- **Llamar a métodos mutantes a través del plano TCP público sin
  RBAC.** Los métodos de nivel operator cambian el estado de la aplicación —
  expónlos únicamente detrás de una autenticación adecuada.
- **Llamadas de larga duración por RPC.** Algunos métodos (despliegue,
  restauración de copias de seguridad) pueden tardar minutos — prefiere patrones
  de tipo fire-and-forget (iniciar la ejecución; consultar el estado) en lugar
  de mantener una llamada RPC abierta durante mucho tiempo.
- **Enviar telemetría sin autenticar al daemon.** Los workers gestionados conservan las entradas de replicación en su outbox. Supervisa la entrega a través del nodo registrado y sus recibos de persistencia.
- **Tratar `OmnitronSync` como una API pública.** Es infraestructura interna
  entre daemons. Su estructura puede cambiar entre versiones sin previo aviso.

## Servicios de lanzamientos y auditoría {#release-and-audit-services}

`OmnitronRelease` proporciona `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` y
`deployments`. Los operadores pueden usar `previewTests` para inspeccionar una
selección de pruebas en la revisión del proyecto solicitada antes de iniciar
una compilación; tanto `projectCommit` como `testBase` aceptan OID de Git en
minúsculas completos de 40 caracteres SHA-1 o 64 caracteres SHA-256 y deben
compartir el mismo formato de objeto. `prune` (solo para administradores) acepta
un ámbito `project` opcional, protege las selecciones de stack activas
(`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`
y la evidencia de workers o consumidores) junto con el historial de auditoría,
rechaza el parámetro heredado `apply: true` y requiere el resumen hexadecimal
`review` de 64 caracteres devuelto por su vista previa antes de eliminar
artefactos. En el almacén privado de lanzamientos predeterminado del controlador
(cuando `OMNITRON_RELEASES_DIR` no está definido y no hay compilaciones activas
ni en cola), los despliegues de aplicaciones confirmados también retiran
automáticamente los archivos de aplicaciones obsoletos no referenciados,
preservando los objetivos de reversión, las rutas de puerta de enlace `statics/`,
la identidad del manifiesto y los registros de preparación (registrando entradas
de auditoría `release.retention.archived` o `release.retention.deferred`). La
ejecución de compilaciones y el estado de los artefactos están separados del
historial de despliegues. Consulta [Lanzamientos y verificación](./releases.md)
para conocer el flujo de trabajo.

`OmnitronAudit` expone `available` y `list`, ambos restringidos a
administradores. Comprueba la disponibilidad antes de interpretar un resultado
vacío como prueba de que no tuvo lugar ninguna operación. El registro de
auditoría documenta quién solicitó cambios en el plano de control y sus
resultados.

## Administración de Console y SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Consulta [Acceso a Console](./access.md) para transacciones, auditoría y revocación.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Consulta [Espacio de trabajo SSH](./terminal.md) para propiedad, verificación de hosts y E/S binaria acotada. Ambos servicios se registran en un nodo maestro; no son API de gestión de usuarios de aplicaciones.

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

| Archivo | ID de servicio | Métodos | Restricción de rol |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + sesión humana activa / CLI local de confianza |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 2 | identidad de servicio en malla autenticada |

`OmnitronFiles` es la API de administrador exclusiva del nodo maestro: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Cada llamada revalida la autoridad humana; las mutaciones y lecturas de contenido requieren intención de auditoría.

`OmnitronFileNode` se ejecuta en cada nodo y expone `invoke` (el protocolo tipado de archivos v1 para acceso al SO, preparación privada y recibos de escritura durables) y `confirmArchiveRetirement` (aviso receptor solo para esclavos que verifica los archivos de transferencia retirados tras la promoción de un lanzamiento confirmado) exclusivamente para pares de servicio del plano de control autenticados (`service_role`). No es un proxy RPC de navegador o aplicación. Consulta [Espacio de trabajo de archivos](./files.md).


Las operaciones de detención, reanudación, enrutamiento y traspaso en el receptor de `OmnitronProject` aceptan únicamente una credencial de máquina autenticada.
`stopStack` y `resumeInstalledStack` las coordinan en nombre de un operador.
Los nodos verifican la propiedad y la admisión antes de aplicar un efecto. Sus
recibos durables están disponibles para el controlador tras una interrupción del
transporte.

`OmnitronProject` también coordina migraciones aditivas revisadas de PostgreSQL
mediante seis métodos (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), delegando el aislamiento
de escritura y la persistencia durable de resultados al servicio independiente
de socket Unix local `OmnitronPreservedDataOwner` del receptor
(`serveMigrationDataOwner` de `@omnitron-dev/omnitron/recovery-review`).
`OmnitronFlows` expone además `markNotificationsRead` (e `inboxFor` en
`notifications`) junto con `OmnitronAlerts.markNotificationsRead` para
sincronizar recibos de lectura de bandejas de entrada privadas a través de
Netron (`daemon.inbox_changed`). Las mutaciones de contenedores en
`OmnitronInfra` aceptan `ManagedContainerTarget` (`expectedContainerId`) para
que una acción obsoleta no pueda actuar sobre un contenedor recreado. Consulta
[Migraciones aditivas revisadas de PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

## Véase también {#see-also}

- [Daemon](./daemon.md) — el servicio `OmnitronDaemon` + modelo de autenticación
- [Arquitectura](./architecture.md) — dónde residen estos servicios
- [CLI](./cli.md) — la mayoría de los comandos corresponden directamente a un método aquí
- [Console](./console.md) — la aplicación web utiliza los mismos servicios
