---
sidebar_position: 6
id: "es/omnitron/services-reference"
slug: "/es/docs/omnitron/services-reference"
title: "Referencia de servicios"
description: "Todos los servicios RPC expuestos por el daemon: nombres, métodos y roles."
locale: "es"
canonicalId: "omnitron/services-reference"
canonicalSha256: "5b6e7f2c8810ebd0"
---

# Referencia de servicios {#services-reference}

Consulta a continuación el identificador de servicio y el recuento de métodos públicos para el [código fuente indexado](../reference/api-index.mdx). Los roles, las restricciones de transporte y los módulos habilitados determinan qué llamadas puede realizar un cliente. Un administrador local y un par inscrito utilizan servicios diferentes para revisar una transferencia de flujo. [Autenticación del daemon](./daemon.md#auth-flow)

Vuelve a verificar esta página desde la raíz del repositorio del sitio web, reemplazando la ruta de ejemplo
por tu copia local del código fuente de Omni obtenida por separado:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

La comprobación lee cada clase de servicio y sus propios métodos `@Public` del daemon y del servicio de salud importado de Titan, y luego los compara con la tabla. Consulta las
[instrucciones de obtención del código fuente](../community/contributing.md#work-on-the-documentation).

## Índice rápido {#quick-index}

| Archivo | Id. de servicio (Netron) | Métodos | Control de rol (típico) |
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
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Lecturas de viewer, inventario de operator y retenciones de ubicación (`drainNode`/`resumeNode`), liberación sin conexión de admin |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Los operadores previsualizan grafos y envían propuestas de sala. Los administradores gestionan activaciones, entregas y confirmaciones de lectura. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | El administrador prepara, invita, revoca, entrega y verifica la confirmación del controlador receptor. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Identidad de servicio inscrita y admisión de transferencia para sondeo y confirmación de par. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Inventario de viewer y observaciones de almacenamiento, control de contenedores de operator, admisión de almacenamiento del plano de control, acciones restringidas de host y puerta de enlace |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer para consultas de registros y estadísticas, `service_role` para `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 49 | Inventario de viewer, operaciones de paquetes de operator, reparación de admin, simulacros y transiciones del sistema |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Cada operación comprueba su identidad inscrita, firma o prueba específica de la ceremonia. [Recuperación del propietario](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + sesión humana activa / CLI local de confianza |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Lecturas y revisiones de viewer, inicios/detenciones de operator, el administrador gestiona registros, recargas locales de puerta de enlace, migraciones de lanzamiento preparadas, migraciones aditivas de PostgreSQL revisadas y el protocolo receptor de credenciales de máquina |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventario de viewer, previsualización de pruebas de operator, registros, compilación y atestación, poda y anulaciones de admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrador de instancia a través del socket Unix local privado. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Acciones de sala de operator, herramientas delimitadas por turno y adaptadores conectados localmente. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Lecturas del plano de control, reparación restringida y operaciones de simulacro solo para máquinas |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (lectura); operator/admin (ingesta) |

La participación en el clúster se expone en controladores, trabajadores y daemons independientes:

| Archivo | Id. de servicio (Netron) | Métodos | Control de rol |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | lecturas autenticadas y retirada de administrador |

Además del supervisor principal:

| Archivo | Id. de servicio | Métodos | Control de rol |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | mixto — consulta [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

El daemon expone su fachada de métricas protegida por roles e importa el servicio de salud de Titan:

| Archivo | Id. de servicio | Métodos | Control de rol |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Lecturas de viewer/plano de control (incluido `getStorageStatus`); `flush` de operator/plano de control; `cleanup` y `evictApp` de admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` y `ready` públicos, 5 métodos detallados requieren acceso de lectura del plano de control |

`OmnitronMetrics` requiere autorización para cada método. Usa `omnitron doctor` para comprobar qué métodos de diagnóstico expone un daemon en particular a una conexión no autenticada. Informa la exposición observada como `auth.anonymous-surface`.

## Convención de nomenclatura {#naming-convention}

La mayoría de los identificadores de servicio usan la forma PascalCase `Omnitron<Subsystem>` sin
sufijo de versión. `Health@1.0.0` es la excepción y no va a
cambiarse de nombre: el identificador es la forma versionada propia de Netron, declarada por
`@omnitron-dev/titan-health` para cada aplicación que importa el
módulo, por lo que no corresponde a Omnitron cambiarlo. Consúltalo con el sufijo
incluido.

## Qué enumera `availableServices` {#what-availableservices-lists}

Cuando una llamada a `query_interface` falla, el daemon registra los identificadores que sí tiene.
Esa lista es un **superconjunto** de esta página: las aplicaciones gestionadas registran
sus propios servicios en el mismo registro de Netron. Una aplicación puede
registrar `TransformWorker` junto con los propios servicios del daemon.
Un nombre en esa lista no es prueba de un servicio del daemon, y su ausencia
en esta página no es prueba de una omisión.

Consulta los servicios mediante el mecanismo de interfaz estándar de Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

La CLI y la aplicación web hacen exactamente esto internamente. Las interfaces
de cliente tipadas se publican desde la subruta `@omnitron-dev/omnitron/dto/services`
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); otros servicios pueden consultarse
sin tipado mediante `queryInterface(serviceId)`.

## Resumen por servicio {#per-service-summary}

Cada subsección enumera los métodos que puedes invocar directamente. Para ver los tipos
completos de parámetros y retorno, consulta `src/services/<name>.rpc-service.ts`
y los tipos de `src/shared/dto/` que importa.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Reglas de alerta y entrega para umbrales definidos por el operador (la métrica
supera un valor, la aplicación falló N veces, etc.).

| Método | Efecto |
| ------ | ------ |
| `getRules()` | Todas las reglas de alerta |
| `createRule(...)` | Define una nueva regla |
| `updateRule({id, expectedRevision?, ...})` | Modifica parcialmente una regla (`expectedRevision` opcional protege frente a ediciones concurrentes) |
| `deleteRule({id, expectedRevision?})` | Elimina una regla (`AlertRuleTarget` con `expectedRevision` opcional) |
| `getEvents({ruleId?, status?, limit?})` | Eventos de alertas activadas |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Marca como reconocida |
| `getActiveAlerts({limit?, inboxFor?})` | Alertas activas sin resolver actualmente (pasa `inboxFor` para proyectar el estado de lectura por usuario) |
| `markNotificationsRead({inboxFor, ids})` | Persiste las confirmaciones de lectura de la bandeja de alertas por usuario (`viewer`+) |
| `getSummary()` | Recuentos agregados (abiertas / reconocidas / resueltas) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Autenticación de usuarios, gestión de sesiones y emisión de JWT.

| Método | Efecto |
| ------ | ------ |
| `signIn(credentials)` | Inicia una sesión; devuelve JWT + identificador de sesión |
| `validateToken({token})` | Verifica un JWT; devuelve los claims |
| `validateSession({sessionId})` | Verifica un identificador de sesión |
| `refreshSession({sessionId})` | Renueva la expiración de la sesión |
| `signOut({sessionId})` | Cierra la sesión |
| `getActiveSessions()` | Lista las sesiones activas propias del llamante |
| `changePassword({oldPassword, newPassword})` | Cambio de contraseña de autoservicio |

`signIn`, `validateToken`, `validateSession`, `refreshSession` y
`signOut` son todos `allowAnonymous` (el identificador de sesión o token es la
credencial). `getActiveSessions` y `changePassword` son
`@Public({ auth: true })`: cualquier llamante autenticado, operando sobre
su propia identidad (no restringido a admin).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Copia de seguridad, restauración y programación de bases de datos.

| Método | Efecto |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Copia de seguridad puntual de una base de datos |
| `createArtifactBackup({project, stack, kind, bucket?})` | Captura `storage-objects` (bucket explícito) o `tor-keys` de un stack |
| `createAllBackups(...)` | Realiza una copia de seguridad de cada base de datos registrada |
| `createFullBackup(...)` | Copia de seguridad completa que incluye el estado que no pertenece a bases de datos |
| `listBackups({database?})` | Lista las copias de seguridad disponibles |
| `restoreBackup({backupId, operationId?})` | Restaura desde una copia de seguridad |
| `deleteBackup({backupId})` | Elimina un archivo de copia de seguridad |
| `setSchedule({database, cron})` | Configura copias de seguridad recurrentes |
| `getSchedule({database})` | Lee la programación actual |
| `listSchedules()` | Todas las programaciones configuradas |
| `getBackupStatus()` | Presupuesto efectivo de transferencia de bases de datos, resultados de programaciones, próximas ejecuciones y cobertura de stacks |
| `removeSchedule({database})` | Elimina una programación |
| `listOperations()` | Recibos pendientes de copias de seguridad y restauraciones, incluidas las copias de seguridad desconocidas revisadas |
| `getOperation({id})` | Lee un recibo de operación retenido, o `null` si no existe |
| `cancelOperation({id, revision})` | Solicita la cancelación de la revisión exacta de operación revisada |
| `reconcileOperation({id, revision})` | Inspecciona la evidencia de ejecución retenida tras perder la propiedad del backend; nunca vuelve a ejecutar el efecto |
| `acknowledgeUnknownBackup({id, revision, reason})` | Registra la decisión de un administrador de permitir una nueva copia de seguridad preservando el resultado desconocido y la restricción de restauración; disponible desde 0.4.13 |

Controlado por los comandos `omnitron backup`. Las lecturas (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) requieren
`viewer`; toda mutación requiere `admin`.

Un ID de operación identifica un único intento;
reutilizarlo no vuelve a ejecutar la copia de seguridad ni la restauración. Lee el último recibo
antes de cancelar o reconciliar: una revisión modificada es rechazada. La cancelación
puede devolver `cancelling` o `unknown` mientras no se confirme la finalización, y no
deshace las escrituras en base de datos ya aplicadas por una restauración. La reconciliación observa el
recurso de ejecución registrado; no puede inferir éxito a partir de un proceso ausente ni
reproducir una operación no confirmada. La revisión administrativa registra el actor autenticado
y la revisión exacta; no certifica un archivo ni detiene un ejecutor. Consulta
[revisión de copias de seguridad desconocidas](./cli.md#backup-unknown-review) para la admisión en línea o sin conexión
y el requisito de tiempo de ejecución compatible.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Acceso de compatibilidad a registros heredados de operaciones por aplicación.

| Método | Efecto |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Rechaza la operación: use el flujo de trabajo de despliegue de releases/stacks |
| `rollback({app, deployedBy?})` | Rechaza la operación antes de cualquier mutación; seleccione el release anterior mediante el flujo de trabajo del stack |
| `getHistory({app?, limit?})` | Registros heredados de operaciones conservados; las etiquetas no constituyen evidencia de artefactos |
| `listDeployableApps()` | Lista vacía: no hay ningún ejecutor de artefactos por aplicación instalado |

Las etiquetas históricas de estrategia se conservan como solicitudes registradas, no como evidencia de un despliegue implementado.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Descubrimiento de destinos gestionados por Omnitron en Docker y SSH.

| Método | Efecto |
| ------ | ------ |
| `discoverContainers()` | Escanear Docker local |
| `discoverNodes({hosts})` | Escanear por SSH los hosts indicados |
| `scanAll()` | Escaneo combinado |

Utilizado por `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Bus de eventos entre procesos sobre Netron. La aplicación web se suscribe aquí para
recibir actualizaciones en tiempo real de la interfaz.

| Método | Efecto |
| ------ | ------ |
| `subscribe({channels, ...})` | Registrar un suscriptor; devuelve `subscriberId` |
| `unsubscribe()` | Cancelar la suscripción perteneciente a la conexión llamante |
| `getStats()` | Recuento de suscriptores |

Los tres métodos admiten visualizadores. La publicación es interna al daemon.

Las constantes de canal tipadas y las cargas útiles de eventos se exportan desde
`@omnitron-dev/omnitron/dto/events` (`APP_EVENTS`, `INFRA_EVENTS`,
`ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`,
`NODE_EVENTS`, `DAEMON_EVENTS` —incluido `DAEMON_EVENTS.INBOX_CHANGED` =
`'daemon.inbox_changed'`—, `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` =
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

Operaciones de flota entre nodos: registrar nodos, drenar y establecer roles.

| Método | Efecto |
| ------ | ------ |
| `listNodes()` | Todos los nodos registrados |
| `getNode({nodeId})` | Inspeccionar un nodo |
| `getSummary()` | Estado agregado / recuentos |
| `registerNode(registration)` | Añadir un nodo a la flota |
| `removeNode({nodeId})` | Eliminar |
| `setRole({nodeId, role})` | Promover / degradar un nodo |
| `drainNode({nodeId})` | Establecer una retención de ubicación de endpoints (`{ success, drainRevision }`); los procesos en ejecución permanecen activos |
| `resumeNode({nodeId, drainRevision})` | Levantar una retención de ubicación cuando el nodo tiene un latido reciente (`<= 30s`) y un `drainRevision` coincidente (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Levantar una retención de ubicación en un nodo sin conexión y marcarlo como sin conexión (`admin`) |

Las lecturas (`listNodes`, `getNode`, `getSummary`) requieren `viewer`;
las actualizaciones de inventario y retenciones de ubicación (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
requieren `operator`; `releaseOfflineNode` requiere `admin`. El planificador registra la actividad local frente a su propio registro.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Sondas de estado activas: ejecuta comprobaciones HTTP / TCP / BD bajo demanda.

| Método | Efecto |
| ------ | ------ |
| `checkApp({appName, port?})` | Sondear una aplicación |
| `checkApps()` | Sondear todas las aplicaciones |
| `checkInfrastructure()` | Sondear Postgres / Redis / etc. |
| `checkAll()` | Informe completo de estado de la plataforma |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inventario de infraestructura aprovisionada, control de contenedores e ingress gestionado por el host.

| Método | Efecto |
| ------ | ------ |
| `getState()` | Estado completo de la infraestructura (contenedores, entorno, redes) |
| `listContainers()` | Todos los contenedores gestionados |
| `getConnectionInfo({service})` | Host / puerto / credenciales resueltos para un servicio lógico |
| `getContainerLogs({container, tail?})` | Seguir las últimas líneas de los registros de un contenedor |
| `startContainer({container, expectedContainerId?})` | Iniciar un contenedor gestionado (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?})` | Detener un contenedor gestionado (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Eliminar un contenedor gestionado (`ManagedContainerTarget`) |
| `reviewStack` | Inspeccionar la infraestructura de un stack existente para su preservación sin reconciliarla |
| `provisionStack` / `inspectHostServices` | Reconciliar o inspeccionar la infraestructura en el host de ejecución |
| `observeHostStartup` | Sondear unidades de host seleccionadas sin leer líneas de comandos, registros ni credenciales |
| `selectGatewayModule` | Verificar y seleccionar el módulo Lua revisado en una puerta de enlace retenida bajo la detención del receptor |
| `configureHostIngress` / `getHostIngress` | Configurar la propiedad del ingress o leer el estado configurado/observado |
| `checkHostIngress` / `validateHostIngress` | Inspeccionar el cambio propuesto y validar las entradas de publicación |
| `applyHostIngress` / `removeHostIngress` | Publicar o eliminar el ingress de un propietario con comprobaciones de generación |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Restaurar un propietario o revertir una toma de control usando la generación esperada |
| `recoverHostIngress` | Recuperar una publicación de ingress interrumpida |
| `observeStorage` / `storageActivity` | Leer márgenes de almacenamiento local, límites de montaje y reservas de lotes de almacenamiento activas/en pausa (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | Inspeccionar, reservar, enviar y liquidar tickets acotados de lotes de almacenamiento del controlador (`CONTROL_PLANE_ROLES`); admite `observedSettlement: true` en `StorageBatch`/`StorageReservation` y liquidación reciente posterior a la escritura mediante `settleStorage({ ticket, outcome, snapshot? })` |

Los visualizadores pueden leer el inventario y los registros. Iniciar, detener y eliminar contenedores
requiere un operador o administrador. Los detalles de conexión, el aprovisionamiento, la inspección
del host y la selección de puerta de enlace admiten operadores, administradores y máquinas
autenticadas. La configuración de ingress, la reversión de toma de control y la recuperación requieren `admin`
o `service_role`. Una credencial de servicio solo otorga acceso a los métodos que la admiten.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integración con Kubernetes.

| Método | Efecto |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Listar pods |
| `getPod({name, namespace?})` | Un pod |
| `deletePod({name, namespace?})` | Eliminar pod |
| `getPodLogs({name, namespace?, tail?})` | Seguir últimas líneas de registros |
| `listDeployments({namespace?})` | Listar despliegues |
| `scaleDeployment({name, replicas, namespace?})` | Escalar |
| `restartDeployment({name, namespace?})` | Reinicio progresivo |
| `listServices({namespace?})` | Listar servicios |
| `execInPod({pod, command, namespace?})` | Ejecutar comando en el pod |

Impulsado por `omnitron k8s ...`. Todos los métodos requieren `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Consulta y transmisión de registros.

| Método | Efecto |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtrar registros |
| `getLogStats()` | Tamaño de registros por aplicación + estadísticas de rotación |
| `getIngestionStats()` | Totales ingeridos / descartados y profundidad del búfer |
| `streamLogs({app?, level?, search?, tail?, since?})` | Últimas `tail` entradas, de más antigua a más reciente (100 por defecto) |
| `readLocalLaunchLogs({app, ...})` | Leer archivos locales de salida estándar/error de lanzamiento (`service_role`) |

`omnitron logs` invoca `queryLogs` o `streamLogs`. Tenga en cuenta que el
filtro de texto completo es `search`, no `grep`, y que `streamLogs` funciona por
sondeo: devuelve una página que termina en el momento actual y no mantiene abierta
una suscripción.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Use `OmnitronNodes` para comprobar una máquina registrada, inspeccionar su historial de estado o gestionar su software. Consulte [Entrega y recuperación en Linux](./cluster.md#linux-system-delivery) para conocer el orden de las operaciones.

| Categoría de métodos | Métodos |
| -------------------- | ------- |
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
| Entrega y activación del sistema | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`) |
| Actualizaciones | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Despliegue de backend gestionado | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Incluye la maquinaria de barras de tiempo de actividad que usa la aplicación web para dibujar
barras de disponibilidad verde/amarillo/rojo.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Automatización con Xec y shell, compartida por Console, la CLI y el MCP local. Desde Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` y los identificadores estables de ejecución generados por el llamante comparten un único contrato de ejecución duradero. Todos los métodos requieren `admin`; una sesión humana se revalida en el límite del servicio. Las mutaciones deben registrar una intención de auditoría antes de surtir efecto.

| Método | Efecto |
| ------ | ------ |
| `createPipeline(definition)` | Definir un pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Reemplazar condicionalmente la definición revisada, preservando su ID y su historial de ejecuciones |
| `getPipeline({id})` | Leer un pipeline, su revisión y su capacidad de actualización condicional |
| `listPipelines()` | Listar todas las definiciones registradas |
| `listWorkspace({project, stack?, limit?})` | Devolver las definiciones y los resúmenes históricos de ejecuciones para el espacio de trabajo seleccionado. Las definiciones usan sus destinos actuales y las ejecuciones usan los destinos registrados en el momento de la admisión. |
| `deletePipeline({id})` | Eliminar un pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Persistir una solicitud estable sin ejecutarla |
| `startRun({runId, expectedDigest, params?})` | Reclamar la solicitud revisada una vez o recuperar su recibo existente |
| `resumeRun({runId, expectedDigest, params?})` | Continuar el punto de control revisado, preservando el trabajo completado y bloqueando los efectos inciertos |
| `reconcileRun({runId})` | Inspeccionar recibos de lanzamiento remotos sin despacho, conservando la convergencia de destino o un resultado desconocido |
| `executePipeline({runId, id, expectedRevision, params?})` | Preparar e iniciar a través del mismo contrato estable de ID de ejecución |
| `cancelRun({runId})` | Solicitar cancelación y esperar la ejecución propia |
| `getRunStatus({runId})` | Una ejecución con salida acotada por paso y diagnósticos |
| `listRuns({pipelineId?, limit?})` | Resúmenes de historial acotados; excluye la salida de pasos y los parámetros |
| `inspectPhysicalRestore({project, stack, ...})` | Inspeccionar un ensayo de restauración física de PostgreSQL y sus evidencias registradas |

Consulte [Automatización con Xec](./automation.md) para conocer los límites de ejecución, la revisión de revisiones, la cancelación y la recuperación ante fallos. Un paso `kind: "release"` incluye un `PipelineReleaseTarget`: proyecto registrado, stack, aplicación, identidad del artefacto productor y punto de entrada compilado relativo al paquete. El propietario residente verificado proporciona el ejecutable. Los registros por intento `PipelineReleaseExecution` mantienen la evidencia observada de instalación y propietario separada de la definición guardada. Consulte [pasos de release fijado](./automation.md#execute-a-pinned-release). Un proceso hijo no es un entorno aislado para código de agente que no sea de confianza.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` es solo para administradores: captura declaraciones de arranque en procesos secundarios acotados y persiste la última instantánea exitosa. Devuelve `refreshed` y `failures` por aplicación, conservando los metadatos anteriores si falla. Las operaciones de visor `getTopology` y `getTopologyWorkspace` informan el origen de la declaración, el tiempo de captura y las advertencias de cobertura sin importar el código de arranque. Consulta [cobertura de declaraciones](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` es una operación explícita de visor. Compara los hashes de archivos retenidos y los recuentos de bytes con el catálogo de versiones, informa los puntos de entrada instalados modificados y los metadatos de compilación del framework, y nunca crea recibos de lanzamiento. Su contraparte de nodo, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, acepta claves canónicas de inventario de propietario y admite lectores humanos además de identidades de servicio de clúster autenticadas. Ambas son de solo lectura, acotadas y no forman parte del sondeo de estado. Consulta [evidencia de versión](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` es una operación de visor. Devuelve comprobaciones de requisitos previos con marca de tiempo, cambios planificados y cobertura explícita no verificada sin aprovisionar ni importar los arranques de la aplicación. Los nombres de configuración importados se resuelven al mismo ámbito de tiempo de ejecución que Start; el informe conserva los nombres públicos del proyecto y de la pila. Los lectores concurrentes comparten una inspección en curso. Consulta [preparación antes del inicio](./console.md#stacks).

El registro de proyectos y pilas expone comprobaciones de versiones, operaciones de cuenta, propiedad de la infraestructura y recibos de ciclo de vida por nodo.

| Categoría de métodos | Métodos |
| -------------------- | ------- |
| Proyectos | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Aplicaciones y topología del proyecto | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Espacio de trabajo de destino | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Inventario de pilas | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Ciclo de vida | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Propiedad de la infraestructura | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Configuración del host | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Cuentas de pila | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Detención y reanudación de destinatario | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Enrutamiento y traspaso de destinatario | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Ubicación | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Preparación de versiones | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migración y recuperación | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Despliegue | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` y `migrateRelease` (solo para administradores) revisan y ejecutan migraciones locales de versión preparadas contra enlaces de PostgreSQL retenidos con registros por programa (rechazados por `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (solo para administradores) vincula contadores de intentos de controlador de un solo uso para el envío reanudable de versiones, y `checkRelease`/`deployReviewedRelease` aceptan `applicationChange` (`{ add }` o `{ returnOf }`) bajo `infrastructure: 'preserve'`.

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
es solo para administradores. Sin `review`, previsualiza una recarga local de la
puerta de enlace del árbol de trabajo para un único cambio en `lua/*.lua` entre
dos commits de Git distintos de 40 caracteres frente al checkout montado y al
contenedor preservado (`operation: 'reload'` o `'adopt'`). Al pasar `retainedStop`
(el UUID v4 en minúsculas de la detención `--keep-infrastructure` completada actual
en una pila local deshabilitada), se revisa una puerta de enlace de checkout en
frío sin lanzar aplicaciones (`savedStart: null`, `launch: 'separate-review-required'`).
Al pasar el resumen SHA-256 `review` de 64 caracteres devuelto, se aplica
exactamente esa transición y se audita `project.infrastructure.reload-gateway`
(incluido `retainedStop` cuando está presente) sin registrar rutas locales,
contenidos de archivos ni observaciones del worker.

`reviewGatewayPreparation` y `retryPublishedApplications` (ambos solo para administradores)
coordinan la recuperación revisada tras una carga directa rechazada de la puerta de enlace.
`reviewGatewayPreparation` verifica ambos árboles de aplicaciones instalados, el selector
directo, la generación en servicio y la evidencia de rechazo bajo un arrendamiento de host,
devolviendo `{ gatewayReview }`. Pasar `gatewayReview` a `retryPublishedApplications`
realiza un único reintento solo estático sin reinstalar aplicaciones, cambiar el
selector ni recargar la puerta de enlace.

`updateProject({ name, path })` cambia la ubicación registrada conservando el
nombre del proyecto, el historial de registro, la configuración de pilas habilitadas
y el espacio de nombres del espacio de trabajo. El nombre base del directorio no
constituye una solicitud de cambio de nombre. Detén las pilas en ejecución o en inicio
antes de mover un proyecto a otro directorio de versión. La configuración se recarga
desde la nueva ruta en el próximo inicio. Una ruta rechazada deja el registro sin cambios.
Utiliza un directorio de versión inmutable para las actualizaciones; de lo contrario,
un enlace simbólico `current` mutable puede provocar discrepancias entre las
definiciones de proceso y las identidades de paquetes instalados.

Roles: todas las lecturas (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) están restringidas a
`viewer`; `startStack`, `stopStack` y `resumeInstalledStack` a `operator`; el CRUD de proyectos
(`addProject`, `updateProject`, `removeProject`) y el CRUD de pilas
(`createStack`, `deleteStack`) a `admin`. Las mutaciones de destino (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) también requieren `admin`. Persisten la intención de destino,
no la configuración de despliegue ejecutable. Consulta el [contrato del espacio de trabajo](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` y
`stopStack({ project, stack, review?, keepInfrastructure? })` comparten el mismo modo
booleano estricto. Si se omite o es `false`, se eliminan los contenedores de la pila
después de que se detengan las aplicaciones; si es `true`, se conservan junto con su
propiedad. Las cadenas, los números y `null` no son válidos. El modo forma parte del
resumen de revisión, del plan de nodo y del permiso de clúster firmado; cambiarlo
invalida la revisión. Un recibo de retención confirmado registra
`keepInfrastructure: true`, `keptContainers` y una lista `removedContainers` vacía.
El campo público `stopOperation.keepInfrastructure` conserva el modo seleccionado entre
recargas de página y de backend. La retención preserva la selección de versión, pero
deshabilita el inicio automático de aplicaciones, al igual que una detención completa. No
añade una ruta de ejecución exclusiva para administradores ni otorga permiso de mutación
a un visor.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD de secretos cifrados.

| Método | Efecto |
| ------ | ------ |
| `get({key})` | Descifrar y leer uno |
| `set({key, value})` | Cifrar y almacenar |
| `delete({key})` | Eliminar |
| `list()` | Listar claves (valores ocultos) |
| `generate({key, bytes?, encoding?})` | Generar y almacenar un secreto aleatorio sin devolver su texto plano |
| `copy({from, to})` | Copiar un secreto entre claves de bóveda sin exponer su texto plano |

Siempre restringido al rol `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Sincronización de estado entre daemons (de servicio a servicio, utilizada en
modo clúster).

| Método | Efecto |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Extraer datos de sincronización pendientes |
| `issueAlertDrill()` | Encolar un incidente de prueba marcado en el worker para el controlador autenticado |
| `inspectAlertDrill(ticket)` | Leer la evidencia del worker para el ticket original. Ambos métodos de simulacro requieren `service_role`. |
| `ackDrained({ids})` | Confirmar lo que el llamante ha tomado de forma duradera |
| `getSyncStatus()` | Estado actual de sincronización |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Leer una página acotada de métricas históricas retenidas; identidad de administrador o de servicio |
| `acknowledgeReconciliation({proofs})` | Liquidar evidencia retenida frente a pruebas de base de datos vinculadas a la carga útil (solo identidad de servicio) |

`drainBuffer` y `readUnverifiedMetrics` aceptan administradores y máquinas autenticadas. Solo `service_role` puede confirmar un lote vaciado o liquidar evidencia histórica. Los administradores inspeccionan y reparan registros a través de `OmnitronNodes.reconcileNodeMetrics` en el controlador. La inspección es el comportamiento predeterminado. Pasa `restore: true` para reparar. El controlador vincula cada lote a su conexión de nodo autenticada. Todos los roles de lectura de Console y la máquina autenticada pueden llamar a `getSyncStatus`.

La replicación de producción utiliza la conexión de malla autenticada del maestro para extraer
lotes de `drainBuffer` de cada esclavo. El maestro ingiere un lote antes de llamar a
`ackDrained`; las entradas pendientes permanecen disponibles para reintento hasta que se confirman.
Las entradas rechazadas permanecen pendientes. Las entradas descartadas de forma permanente se registran como
errores y se confirman explícitamente.

Inspecciona las entradas pendientes, la última confirmación, la accesibilidad del nodo y los
registros de malla al diagnosticar la replicación. Una lectura no disponible indica un estado
desconocido, no una cola pendiente vacía.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inventario del host.

| Método | Efecto |
| ------ | ------ |
| `getSnapshot({ fresh?, section? }?)` | CPU del host, memoria, montajes, interfaces externas, contenedores y daemon en ejecución. Una lectura nueva espera una recopilación compartida cuando la instantánea en caché ha caducado; pasa `{ fresh: true, section: 'disks' }` para obtener un `DiskSnapshot` ligero. |

La aplicación web utiliza esto para la tarjeta de información del host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Método | Rol | Efecto |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Estadísticas de retransmisión para lectores autorizados y pares máquina en el nodo maestro |
| `previewReset({ scope })` | `admin` | Previsualiza los tamaños de las tablas afectadas (`TelemetryResetPreview`) y emite un UUID de revisión de un solo uso válido durante 2 minutos |
| `resetHistory({ scope, review })` | `admin` | Verifica la revisión vinculada, trunca las tablas seleccionadas y confirma el recibo de auditoría `telemetry.reset` en una sola transacción (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Busca el `TelemetryResetResult` confirmado (o `null`) tras la pérdida de una respuesta de confirmación |

Los workers utilizan el protocolo autenticado `OmnitronSync` para la replicación de
registros y métricas; un controlador acusa recibo de los datos confirmados (consulta
[evidencia de replicación](./cluster.md)).

Las operaciones de restablecimiento requieren un controlador PostgreSQL con
almacenamiento de auditoría habilitado (los workers/esclavos y los daemons solo
con SQLite las rechazan). Cada revisión está vinculada al `userId`, `sessionId`,
`scope` (`'metrics' | 'logs' | 'both'`) y la identidad de la base de datos/tabla
(`oid` y `pg_relation_filenode`) del invocador, caduca tras 120 segundos y se
consume antes de que comience la ejecución en la base de datos.

Los DTO compartidos y las guardas de tipo en tiempo de ejecución se exportan desde
`@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`,
`TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`,
`TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`,
`isTelemetryReview`, `isTelemetryResetPreview` y `isTelemetryResetResult`.
Consulta [`omnitron telemetry reset`](./cli.md#telemetry-reset) y
[Restablecimiento del historial de telemetría](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Los controladores, workers y daemons independientes informan su participación. Un controlador inscrito informa adicionalmente su arrendamiento de PostgreSQL.

| Método | Efecto |
| --- | --- |
| `getClusterState()` | Autoridad, motivo, época durable, frescura del arrendamiento, líder observado y número de pares |
| `stepDown()` | Degradarse localmente y liberar la época de este controlador |
| `isLeader()` | Indica si este nodo mantiene un arrendamiento reciente confirmado |

Todas las lecturas requieren viewer/operator/admin o una identidad de servicio del
plano de control. La degradación requiere un administrador. Se han eliminado los
antiguos métodos anónimos de voto y latido. Una observación de arrendamiento no
constituye una barrera de exclusión para efectos remotos; consulta
[coordinación de clúster](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Ingesta y consulta de trazas distribuidas.

| Método | Efecto |
| ------ | ------ |
| `ingestSpan(span)` | Envía un único span |
| `ingestBatch({spans})` | Envía varios |
| `getTrace({traceId})` | Una traza |
| `queryTraces(filter)` | Filtra por servicio / operación / duración / etiquetas / rango temporal |
| `getServiceMap()` | Topología derivada de llamadas entre servicios |

## Resumen de roles de autenticación {#auth-role-recap}

| Rol         | Miembros                           | Capacidad típica |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Inspección de solo lectura |
| `operator`  | `operator`, `admin`                | Ciclo de vida + escalado |
| `admin`     | solo `admin`                       | Ejecución arbitraria, automatización, SSH, apagado, secretos, cambios de rol |
| anónimo     | cualquiera con acceso al socket    | `ping` y endpoints públicos de inicio de sesión/sesión |

Los métodos de un mismo servicio pueden variar en rol:
- `OmnitronAuth.signIn` es anónimo;
  `OmnitronAuth.getActiveSessions` requiere cualquier invocador autenticado
  (`@Public({ auth: true })`), operando sobre la propia identidad del invocador
  — no está restringido a administradores.
- `OmnitronProject.listProjects` es viewer;
  `OmnitronProject.startStack` es operator; `OmnitronProject.deleteStack`
  es admin.

## Consulta de un servicio desde tu código {#querying-a-service-from-your-code}

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
import { createNullLogger } from '@omnitron-dev/titan/module/logger';
import type {
  IProjectRpcService,
  IDaemonService,
} from '@omnitron-dev/omnitron/dto/services';

// `Netron` takes a logger — pass your application's, or
// `createNullLogger()` to discard Netron's own output. `create` also
// starts it, which `connect` requires.
const netron = await Netron.create(createNullLogger());
const peer   = await netron.connect('unix://~/.omnitron/daemon.sock');

const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();

// Services without a published interface are queried untyped:
const deploy = await peer.queryInterface('OmnitronDeploy');
const legacyOperations = await deploy.getHistory({ app: 'sample/test/api', limit: 20 });
```

El mismo código funciona contra un daemon remoto cambiando la URL
(`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` también exporta
auxiliares compartidos del plano de control, incluidos `isLostRpcAcknowledgement`
(que distingue la pérdida ambigua de transporte del rechazo RPC confirmado),
`LONG_REQUEST_TIMEOUT`, `FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`,
`runtimeRoleVersions`, `defaultProjectStarterNeeds`, `isProjectStarterNeeds` y
`projectStarterOptions`.

### Declaraciones de arranque de solo solicitud — `defineRequestOnly` {#define-request-only}

Cuando un artefacto de arranque sellado debe aceptar solicitudes en un
desplazamiento de puerto modificado mientras difiere las tareas en segundo plano
con efectos secundarios hasta una verificación explícita, exporta su definición
con `defineRequestOnly(input, spec)` desde `@omnitron-dev/omnitron`
(`RequestOnlyDefinition`, `RequestOnlySpec`). Filtra los módulos exclusivos de
segundo plano sin puertos de escucha ni topología expuesta, aplica
`spec.portOffset` y sella los hooks de ciclo de vida para que los lectores de
metadatos y los propietarios de procesos ordinarios no puedan iniciar
accidentalmente workers diferidos.

## Antipatrones {#anti-patterns}

- **Invocar métodos mutadores sobre el plano TCP público sin
  RBAC.** Los métodos de nivel de operador modifican el estado de la aplicación;
  exponlos únicamente detrás de una autenticación adecuada.
- **Llamadas de larga duración sobre RPC.** Algunos métodos (despliegue,
  restauración de copias de seguridad) pueden ejecutarse durante minutos;
  prefiere patrones de disparo y olvido (inicia la ejecución y consulta el estado
  periódicamente) en lugar de mantener una llamada RPC abierta durante mucho tiempo.
- **Enviar telemetría no autenticada al daemon.** Los workers gestionados retienen las entradas de replicación en su bandeja de salida. Supervisa la entrega mediante el nodo registrado y sus recibos de persistencia.
- **Tratar `OmnitronSync` como una API pública.** Es fontanería interna entre
  daemons. Su estructura puede cambiar entre versiones sin previo aviso.

## Servicios de versiones y auditoría {#release-and-audit-services}

`OmnitronRelease` proporciona `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` y
`deployments`. Los operadores pueden usar `previewTests` para inspeccionar una selección de pruebas en la revisión de proyecto solicitada antes de iniciar una compilación. `prune` (solo para administradores) acepta un ámbito `project` opcional, protege las selecciones de pila activas (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease` y la evidencia de workers o consumidores) junto con el historial de auditoría, rechaza el parámetro heredado `apply: true` y requiere el resumen hexadecimal `review` de 64 caracteres devuelto por su vista previa antes de eliminar artefactos. La ejecución de compilaciones y el estado de los artefactos son independientes del historial de despliegues. Consulta [Versiones y verificación](./releases.md) para ver el flujo de trabajo.

`OmnitronAudit` expone `available` y `list`, ambos restringidos a administradores.
Comprueba la disponibilidad antes de interpretar un resultado vacío como prueba de
que no tuvo lugar ninguna operación. El registro de auditoría documenta quién
solicitó cambios en el plano de control y sus resultados.

## Administración de Console y SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Consulta [Acceso a Console](./access.md) para ver transacciones, auditoría y revocación.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Consulta [Espacio de trabajo SSH](./terminal.md) para ver propiedad, verificación de hosts y E/S binaria acotada. Ambos servicios están registrados en un nodo maestro; no son APIs de gestión de usuarios de aplicación.

## Métodos adicionales de servicios del daemon {#additional-daemon-service-methods}

| Servicio | Métodos públicos |
| --- | --- |
| `OmnitronBackend` (3) | `status`, `controlAddress`, `startConsole` |
| `OmnitronMetrics` (7) | `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus`, `flush`, `cleanup`, `evictApp` |
| `OmnitronOwnerRecovery` (9) | `enrollmentChallenge`, `enroll`, `begin`, `getChallenge`, `approve`, `claim`, `acknowledge`, `status`, `cancel` |
| `OmnitronRetainedBindings` (4) | `identity`, `approve`, `apply`, `revoke` |
| `OmnitronFlows` (13) | `catalog`, `preview`, `list`, `get`, `save`, `submitProposal`, `activate`, `deactivate`, `submitEvent`, `history`, `retryDelivery`, `notifications`, `markNotificationsRead` |
| `OmnitronFlowReviews` (5) | `prepare`, `invite`, `revoke`, `incomingReceipt`, `deliver` |
| `OmnitronFlowReviewPeer` (2) | `probe`, `receive` |
| `OmnitronStudio` (18) | `list`, `thread`, `send`, `createTeam`, `configureTeam`, `addMember`, `retireMember`, `post`, `writeNote`, `flowProposal`, `teamTool`, `cancel`, `adapters`, `connectAdapter`, `nextTurn`, `heartbeat`, `finishTurn`, `disconnectAdapter` |


## Servicios de espacio de trabajo de archivos {#file-workspace-services}

| Archivo | ID de servicio | Métodos | Control de rol |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + sesión humana activa / CLI local de confianza |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | identidad de servicio de malla autenticada |

`OmnitronFiles` es la API de administración exclusiva del nodo maestro: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Cada llamada revalida la autoridad humana; las mutaciones y lecturas de contenido requieren intención de auditoría.

`OmnitronFileNode.invoke` se ejecuta en cada nodo y acepta el protocolo tipado de archivos v1 únicamente para pares de servicio autenticados del plano de control. Implementa acceso al sistema operativo, preparación privada y recibos de escritura durables. No es un proxy RPC para navegadores ni aplicaciones. Consulta [Espacio de trabajo de archivos](./files.md).


Las operaciones de detención, reanudación, enrutamiento y traspaso en el destinatario dentro de `OmnitronProject` aceptan únicamente una credencial de máquina autenticada.
`stopStack` y `resumeInstalledStack` las coordinan en nombre de un operador.
Los nodos verifican la propiedad y la admisión antes de aplicar un efecto. Sus
recibos durables están disponibles para el controlador después de una interrupción
de transporte.

`OmnitronProject` también coordina migraciones aditivas revisadas de PostgreSQL
mediante seis métodos (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), delegando la exclusión
de escritores y la persistencia durable de resultados al servicio local
independiente por socket Unix `OmnitronPreservedDataOwner` del destinatario
(`serveMigrationDataOwner` de `@omnitron-dev/omnitron/recovery-review`). Además,
`OmnitronFlows` expone `markNotificationsRead` (e `inboxFor` en `notifications`)
junto con `OmnitronAlerts.markNotificationsRead` para sincronizar recibos de
lectura de bandeja de entrada privada sobre Netron (`daemon.inbox_changed`). Las
mutaciones de contenedores en `OmnitronInfra` aceptan `ManagedContainerTarget`
(`expectedContainerId`) para que una acción obsoleta no pueda actuar sobre un
contenedor recreado. Consulta
[Migraciones aditivas revisadas de PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

## Véase también {#see-also}

- [Daemon](./daemon.md) — el servicio `OmnitronDaemon` + modelo de autenticación
- [Arquitectura](./architecture.md) — dónde residen estos servicios
- [CLI](./cli.md) — la mayoría de los comandos corresponden directamente a un método aquí
- [Console](./console.md) — la aplicación web utiliza los mismos servicios
