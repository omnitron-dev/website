---
sidebar_position: 6
id: "es/omnitron/services-reference"
slug: "/es/docs/omnitron/services-reference"
title: "Referencia de servicios"
description: "Todos los servicios RPC expuestos por el demonio: nombres, métodos y roles."
locale: "es"
canonicalId: "omnitron/services-reference"
canonicalSha256: "6779cee7f73337f9"
---

# Referencia de servicios {#services-reference}

Consulta a continuación el ID de servicio y el recuento de métodos públicos para la [fuente indexada](../reference/api-index.mdx). Los roles, las restricciones de transporte y los módulos habilitados determinan qué llamadas puede realizar un cliente. Un administrador local y un par inscrito utilizan servicios diferentes para revisar una transferencia de flujo. [Autenticación del demonio](./daemon.md#auth-flow)

Vuelve a comprobar esta página desde la raíz del repositorio del sitio web, reemplazando la ruta de ejemplo
por tu copia de trabajo del código fuente de Omni obtenida por separado:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

La comprobación lee cada clase de servicio y sus propios métodos `@Public` del demonio y del servicio de estado de Titan importado, y luego los compara con la tabla. Consulta las
[instrucciones para obtener el código fuente](../community/contributing.md#work-on-the-documentation).

## Índice rápido {#quick-index}

| Archivo | ID de servicio (Netron) | Métodos | Control de rol (típico) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | lectura del plano de control (estado); administrador local de Unix (dirección de control y publicación de Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (permisos efectivos) + admin (cuentas) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + sesión humana en vivo / CLI local de confianza |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (lectura + confirmaciones de lectura propias) + operator (mutación) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | mixto (5 allowAnonymous; 2 autenticados) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (lectura) + admin (mutación) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (historial) + operator (despliegue/reversión) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (suscripción, cancelación de suscripción, estadísticas) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Lecturas de viewer y cambios de inventario de operator |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Los operadores previsualizan grafos y envían propuestas de sala. Los administradores gestionan activaciones, entregas y confirmaciones de lectura. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | El administrador prepara, invita, revoca, entrega y verifica la confirmación del controlador receptor. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Identidad de servicio inscrita y admisión de transferencia para sondeo y confirmación de pares. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Inventario de viewer, control de contenedores de operator, acciones restringidas de host y puerta de enlace |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer para consultas de registros y estadísticas, `service_role` para `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Inventario de viewer, operaciones de paquetes de operator, reparación de admin, simulacros y transiciones del sistema |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Cada operación verifica su identidad inscrita, firma o prueba específica de la ceremonia. [Recuperación de propietario](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + sesión humana en vivo / CLI local de confianza |
| `project.rpc-service.ts` | `OmnitronProject` | 88 | Lecturas y revisiones de viewer, inicios/detenciones de operator, el administrador gestiona registros, recargas de puerta de enlace local, migraciones aditivas de PostgreSQL revisadas y protocolo de destinatario de credenciales de máquina |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventario de viewer, vista previa de pruebas de operator, registros, compilación y atestación, poda y anulaciones de admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrador de instancia a través del socket Unix local privado. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Acciones de sala de operator, herramientas con alcance de turno y adaptadores conectados localmente. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Lecturas del plano de control, reparación restringida y operaciones de simulacro exclusivas para máquinas |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (lectura); operator/admin (ingesta) |

La participación en el clúster se expone en controladores, workers y demonios independientes:

| Archivo | ID de servicio (Netron) | Métodos | Control de rol |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | lecturas autenticadas y renuncia del administrador |

Además del supervisor principal:

| Archivo | ID de servicio | Métodos | Control de rol |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | mixto — consulta [Demonio](./daemon.md#rpc-surface--omnitrondaemon-service) |

El demonio expone su fachada de métricas protegida por rol e importa el servicio de estado de Titan:

| Archivo | ID de servicio | Métodos | Control de rol |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Lecturas de viewer/plano de control (incluido `getStorageStatus`); `flush` de operator/plano de control; `cleanup` y `evictApp` de admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` y `ready` públicos; 5 métodos detallados requieren acceso de lectura del plano de control |

`OmnitronMetrics` requiere autorización para todos los métodos. Usa `omnitron doctor` para comprobar qué métodos de diagnóstico expone un demonio en particular a una conexión no autenticada. Informa la exposición observada como `auth.anonymous-surface`.

## Convención de nombres {#naming-convention}

La mayoría de los ID de servicio usan el formato PascalCase `Omnitron<Subsystem>` sin
sufijo de versión. `Health@1.0.0` es la excepción, y no se va a
renombrar: el ID es la forma versionada propia de Netron, declarada por
`@omnitron-dev/titan-health` para cada aplicación que importa el
módulo, por lo que no corresponde a omnitron cambiarlo. Consúltalo con el sufijo
incluido.

## Qué enumera `availableServices` {#what-availableservices-lists}

Cuando `query_interface` falla, el demonio registra los ID que sí tiene.
Esa lista es un **superconjunto** de esta página: las aplicaciones gestionadas registran
sus propios servicios en el mismo registro de Netron. Una aplicación puede
registrar `TransformWorker` junto con los propios servicios del demonio.
Un nombre en esa lista no es evidencia de un servicio del demonio, y su ausencia
en esta página no es evidencia de una omisión.

Consulta los servicios mediante el mecanismo estándar de interfaces de Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

La CLI y la aplicación web hacen exactamente esto internamente. Las interfaces de cliente
tipadas se publican desde la subruta `@omnitron-dev/omnitron/dto/services`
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
| `updateRule({id, expectedRevision?, ...})` | Actualiza parcialmente una regla (`expectedRevision` opcional protege contra ediciones concurrentes) |
| `deleteRule({id, expectedRevision?})` | Elimina una regla (`AlertRuleTarget` con `expectedRevision` opcional) |
| `getEvents({ruleId?, status?, limit?})` | Eventos de alertas disparadas |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Marca como reconocida |
| `getActiveAlerts({limit?, inboxFor?})` | Alertas activas sin resolver actualmente (pasa `inboxFor` para proyectar el estado de lectura por usuario) |
| `markNotificationsRead({inboxFor, ids})` | Persiste las confirmaciones de lectura de la bandeja de entrada de alertas por usuario (`viewer`+) |
| `getSummary()` | Recuentos agregados (abiertas / reconocidas / resueltas) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Autenticación de usuarios, gestión de sesiones y emisión de JWT.

| Método | Efecto |
| ------ | ------ |
| `signIn(credentials)` | Inicia una sesión; devuelve el JWT y el ID de sesión |
| `validateToken({token})` | Verifica un JWT; devuelve los claims |
| `validateSession({sessionId})` | Verifica un ID de sesión |
| `refreshSession({sessionId})` | Renueva la expiración de la sesión |
| `signOut({sessionId})` | Cierra la sesión |
| `getActiveSessions()` | Lista las sesiones activas propias del llamante |
| `changePassword({oldPassword, newPassword})` | Cambio de contraseña de autoservicio |

`signIn`, `validateToken`, `validateSession`, `refreshSession` y
`signOut` son todos `allowAnonymous` (el ID de sesión o token es la
credencial). `getActiveSessions` y `changePassword` son
`@Public({ auth: true })` — cualquier llamante autenticado, operando sobre
su propia identidad (sin restricción de administrador).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Copia de seguridad, restauración y programación de bases de datos.

| Método | Efecto |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Copia de seguridad puntual de una base de datos |
| `createArtifactBackup({project, stack, kind, bucket?})` | Captura `storage-objects` (bucket explícito) o `tor-keys` de un stack |
| `createAllBackups(...)` | Realiza una copia de seguridad de cada base de datos registrada |
| `createFullBackup(...)` | Copia de seguridad completa que incluye el estado fuera de la base de datos |
| `listBackups({database?})` | Lista las copias de seguridad disponibles |
| `restoreBackup({backupId, operationId?})` | Restaura a partir de una copia de seguridad |
| `deleteBackup({backupId})` | Elimina un archivo de copia de seguridad |
| `setSchedule({database, cron})` | Configura copias de seguridad recurrentes |
| `getSchedule({database})` | Lee la programación actual |
| `listSchedules()` | Todas las programaciones configuradas |
| `getBackupStatus()` | Presupuesto efectivo de transferencia de base de datos, resultados de programación, próximas ejecuciones y cobertura de stacks |
| `removeSchedule({database})` | Elimina una programación |
| `listOperations()` | Recibos pendientes de copia de seguridad y restauración, incluidas las copias de seguridad desconocidas revisadas |
| `getOperation({id})` | Lee un recibo de operación retenido, o `null` cuando está ausente |
| `cancelOperation({id, revision})` | Solicita la cancelación de la revisión exacta de la operación revisada |
| `reconcileOperation({id, revision})` | Inspecciona la evidencia de ejecución retenida tras perder la propiedad del backend; nunca vuelve a ejecutar el efecto |
| `acknowledgeUnknownBackup({id, revision, reason})` | Registra la decisión de un administrador de permitir una nueva copia de seguridad preservando el resultado desconocido y la restricción de restauración; disponible desde la versión 0.4.13 |

Controlado por comandos `omnitron backup`. Las lecturas (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) requieren
`viewer`; cada mutación requiere `admin`.

Un ID de operación identifica un intento;
reutilizarlo no vuelve a ejecutar la copia de seguridad ni la restauración. Lee el último recibo
antes de cancelar o reconciliar: una revisión modificada se rechaza. La cancelación
puede devolver `cancelling` o `unknown` mientras la finalización no esté confirmada, y no
deshace las escrituras en la base de datos ya aplicadas por una restauración. La reconciliación observa el
recurso de ejecución registrado; no puede inferir el éxito a partir de un proceso ausente ni
volver a ejecutar una operación no confirmada. La revisión administrativa registra al actor autenticado
y la revisión exacta; no certifica un archivo ni detiene a un ejecutor. Consulta
[revisión de copias de seguridad desconocidas](./cli.md#backup-unknown-review) para la admisión en línea/fuera de línea
y el requisito de entorno de ejecución compatible.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Acceso de compatibilidad a registros heredados de operaciones por aplicación.

| Método | Efecto |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Se rechaza: utilice el flujo de trabajo de despliegue de release/stack |
| `rollback({app, deployedBy?})` | Se rechaza antes de cualquier mutación; seleccione la release anterior mediante el flujo de trabajo del stack |
| `getHistory({app?, limit?})` | Registros heredados de operaciones conservados; las etiquetas no constituyen evidencia de artefactos |
| `listDeployableApps()` | Lista vacía: no hay instalado ningún ejecutor de artefactos por aplicación |

Las etiquetas históricas de estrategia se conservan como solicitudes registradas, no como evidencia de un despliegue implementado.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Descubrimiento de objetivos gestionados por Omnitron en Docker y SSH.

| Método | Efecto |
| ------ | ------ |
| `discoverContainers()` | Escanea el Docker local |
| `discoverNodes({hosts})` | Escanea mediante SSH los hosts indicados |
| `scanAll()` | Escaneo combinado |

Utilizado por `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Bus de eventos entre procesos sobre Netron. La aplicación web se suscribe aquí para recibir actualizaciones de la interfaz en tiempo real.

| Método | Efecto |
| ------ | ------ |
| `subscribe({channels, ...})` | Registra un suscriptor; devuelve `subscriberId` |
| `unsubscribe()` | Elimina la suscripción perteneciente a la conexión llamante |
| `getStats()` | Recuento de suscriptores |

Los tres métodos admiten visualizadores. La publicación es interna al daemon.

Las constantes de canal tipadas y las cargas útiles de eventos se exportan desde `@omnitron-dev/omnitron/dto/events` (`APP_EVENTS`, `INFRA_EVENTS`, `ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`, `NODE_EVENTS`, `DAEMON_EVENTS` —incluido `DAEMON_EVENTS.INBOX_CHANGED` = `'daemon.inbox_changed'`—, `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` = `'omnitron:event'`, además de los tipos `DaemonEvent<T>` y `EventChannel`):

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
| `getSummary()` | Estado de salud / recuentos agregados |
| `registerNode(registration)` | Añadir un nodo a la flota |
| `removeNode({nodeId})` | Eliminar |
| `setRole({nodeId, role})` | Promover / degradar un nodo |
| `drainNode({nodeId})` | Drenar cargas de trabajo de un nodo |

Las lecturas (`listNodes`, `getNode`, `getSummary`) requieren `viewer`; las mutaciones (`registerNode`, `removeNode`, `setRole`, `drainNode`) requieren `operator`. El planificador registra su disponibilidad local en su propio registro.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Sondas de salud activas: ejecuta comprobaciones HTTP / TCP / BD bajo demanda.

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
| `listContainers()` | Todos los contenedores gestionados |
| `getConnectionInfo({service})` | Host / puerto / credenciales resueltos para un servicio lógico |
| `getContainerLogs({container, tail?})` | Mostrar las últimas líneas de los registros de un contenedor |
| `startContainer({container, expectedContainerId?})` | Iniciar un contenedor gestionado (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?})` | Detener un contenedor gestionado (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Eliminar un contenedor gestionado (`ManagedContainerTarget`) |
| `reviewStack` | Inspeccionar la infraestructura de un stack existente para preservarla sin reconciliarla |
| `provisionStack` / `inspectHostServices` | Reconciliar o inspeccionar la infraestructura en el host de ejecución |
| `observeHostStartup` | Sondear unidades de host seleccionadas sin leer líneas de comando, registros ni credenciales |
| `selectGatewayModule` | Verificar y seleccionar el módulo Lua revisado en un gateway retenido bajo la detención del receptor |
| `configureHostIngress` / `getHostIngress` | Configurar la titularidad del ingress o leer el estado configurado/observado |
| `checkHostIngress` / `validateHostIngress` | Inspeccionar el cambio propuesto y validar las entradas de publicación |
| `applyHostIngress` / `removeHostIngress` | Publicar o eliminar el ingress de un propietario con comprobaciones de generación |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Restaurar un propietario o revertir una toma de control utilizando la generación esperada |
| `recoverHostIngress` | Recuperar una publicación de ingress interrumpida |

Los visualizadores pueden leer el inventario y los registros. Iniciar, detener y eliminar contenedores requiere un operador o administrador. Los detalles de conexión, el aprovisionamiento, la inspección del host y la selección de gateway admiten operadores, administradores y máquinas autenticadas. La configuración de ingress, la reversión de toma de control y la recuperación requieren `admin` o `service_role`. Una credencial de servicio otorga únicamente los métodos que la admiten.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integración con Kubernetes.

| Método | Efecto |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Listar pods |
| `getPod({name, namespace?})` | Un pod |
| `deletePod({name, namespace?})` | Eliminar pod |
| `getPodLogs({name, namespace?, tail?})` | Mostrar las últimas líneas de los registros |
| `listDeployments({namespace?})` | Listar despliegues |
| `scaleDeployment({name, replicas, namespace?})` | Escalar |
| `restartDeployment({name, namespace?})` | Reinicio progresivo (rolling restart) |
| `listServices({namespace?})` | Listar servicios |
| `execInPod({pod, command, namespace?})` | Ejecutar comando en el pod |

Controlado mediante `omnitron k8s ...`. Todos los métodos requieren `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Consulta y streaming de registros.

| Método | Efecto |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtrar registros |
| `getLogStats()` | Tamaño de registros y estadísticas de rotación por aplicación |
| `getIngestionStats()` | Totales ingeridos / descartados y profundidad del búfer |
| `streamLogs({app?, level?, search?, tail?, since?})` | Últimas `tail` entradas, de más antigua a más reciente (100 por defecto) |
| `readLocalLaunchLogs({app, ...})` | Leer archivos locales de inicio stdout/stderr (`service_role`) |

`omnitron logs` llama a `queryLogs` o `streamLogs`. Tenga en cuenta que el filtro de texto completo es `search`, no `grep`, y que `streamLogs` funciona por sondeo: devuelve una página que finaliza en el instante actual y no mantiene una suscripción abierta.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Utilice `OmnitronNodes` para comprobar una máquina registrada, inspeccionar su historial de salud o gestionar su software. Consulte [Entrega y recuperación en Linux](./cluster.md#linux-system-delivery) para conocer el orden de las operaciones.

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
| Recuperación de etapa pasiva | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Entrega y activación del sistema | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Actualizaciones | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Despliegue de backend gestionado | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Incluye la lógica de la barra de disponibilidad que utiliza la aplicación web para dibujar barras de disponibilidad en verde, amarillo y rojo.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Automatización de Xec y shell, compartida por Console, CLI y el MCP local. A partir de Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` y los IDs de ejecución estables generados por el llamante comparten un único contrato de ejecución duradero. Todos los métodos requieren `admin`; las sesiones humanas se revalidan en el límite del servicio. Las mutaciones deben registrar una intención de auditoría antes de surtir efecto.

| Método | Efecto |
| ------ | ------ |
| `createPipeline(definition)` | Definir un pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Reemplazar condicionalmente la definición revisada, preservando su ID y el historial de ejecuciones |
| `getPipeline({id})` | Leer un pipeline, su revisión y su capacidad de actualización condicional |
| `listPipelines()` | Listar todas las definiciones registradas |
| `listWorkspace({project, stack?, limit?})` | Devolver las definiciones y los resúmenes históricos de ejecución para el espacio de trabajo seleccionado. Las definiciones usan sus objetivos actuales y las ejecuciones usan los objetivos registrados en el momento de la admisión. |
| `deletePipeline({id})` | Eliminar un pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Persistir una solicitud estable sin ejecutarla |
| `startRun({runId, expectedDigest, params?})` | Reclamar una sola vez la solicitud revisada, o recuperar su recibo existente |
| `resumeRun({runId, expectedDigest, params?})` | Continuar el punto de control revisado, preservando el trabajo completado y bloqueando efectos inciertos |
| `reconcileRun({runId})` | Inspeccionar los recibos de lanzamiento remotos sin despacho, manteniendo la convergencia del objetivo o el resultado desconocido |
| `executePipeline({runId, id, expectedRevision, params?})` | Preparar e iniciar mediante el mismo contrato de ID de ejecución estable |
| `cancelRun({runId})` | Solicitar la cancelación y esperar la ejecución en propiedad |
| `getRunStatus({runId})` | Una ejecución con salida acotada por paso y diagnósticos |
| `listRuns({pipelineId?, limit?})` | Resúmenes de historial acotados; excluye la salida de pasos y los parámetros |
| `inspectPhysicalRestore({project, stack, ...})` | Inspeccionar un simulacro de restauración física de PostgreSQL y sus evidencias registradas |

Consulte [Automatización con Xec](./automation.md) para obtener información sobre límites de ejecución, examen de revisiones, cancelación y recuperación ante fallos. Un paso `kind: "release"` contiene un `PipelineReleaseTarget`: proyecto registrado, stack, aplicación, identidad del artefacto productor y punto de entrada compilado relativo al paquete. El propietario residente verificado proporciona el ejecutable. Los registros por intento de `PipelineReleaseExecution` mantienen la evidencia observada de instalación y propietario separada de la definición guardada. Consulte [pasos de release fijados](./automation.md#execute-a-pinned-release). Un proceso hijo no es un sandbox para código de agentes no confiable.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` es solo para administradores: captura declaraciones de arranque en procesos secundarios acotados y persiste la última instantánea exitosa. Devuelve `refreshed` y `failures` por aplicación, conservando los metadatos anteriores en caso de fallo. Las lecturas `getTopology` y `getTopologyWorkspace` de rol `viewer` informan el origen de la declaración, la hora de captura y las advertencias de cobertura sin importar código de arranque. Consulta [cobertura de declaraciones](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` es una operación explícita de rol `viewer`. Compara los hashes de archivos conservados y los conteos de bytes con el catálogo de versiones, informa los puntos de entrada instalados modificados y los metadatos de compilación del framework, y nunca crea recibos de lanzamiento. Su contraparte de nodo, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, acepta claves canónicas del inventario de propiedad y admite lectores humanos además de identidades de servicio de clúster autenticadas. Ambas son de solo lectura, acotadas y están ausentes del sondeo de estado. Consulta [evidencia de versión](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` es una operación de rol `viewer`. Devuelve comprobaciones de requisitos previos con marca de tiempo, cambios planificados y cobertura explícita no verificada sin aprovisionar ni importar arranques de aplicación. Los nombres de configuración importados se resuelven al mismo ámbito de ejecución que Start; el informe conserva los nombres públicos del proyecto y del stack. Los lectores concurrentes comparten una inspección en curso. Consulta [preparación antes de iniciar](./console.md#stacks).

El registro de proyectos y stacks expone comprobaciones de versión, operaciones de cuenta, propiedad de infraestructura y recibos de ciclo de vida por nodo.

| Categoría de método | Métodos |
| ------------------- | ------- |
| Proyectos | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Aplicaciones de proyecto y topología | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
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
| Migración y recuperación | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Despliegue | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, review? })`
es solo para administradores. Sin `review`, previsualiza una recarga local del gateway del árbol de trabajo
para un único cambio en `lua/*.lua` entre dos commits de Git distintos de 40 caracteres
contra el checkout montado y el contenedor conservado (`operation: 'reload'` o
`'adopt'`). Al pasar el resumen SHA-256 `review` de 64 caracteres devuelto, se aplica
esa transición exacta y se audita `project.infrastructure.reload-gateway` sin
registrar rutas locales, contenidos de archivos ni observaciones de workers.

`reviewGatewayPreparation` y `retryPublishedApplications` (ambos solo para administradores)
coordinan la recuperación revisada tras una carga directa al gateway rechazada.
`reviewGatewayPreparation` verifica ambos árboles de aplicaciones instalados, el selector
directo, la generación en servicio y la evidencia de rechazo bajo un arrendamiento de host, y devuelve
`{ gatewayReview }`. Al pasar `gatewayReview` a `retryPublishedApplications`
se realiza un único reintento solo estático sin reinstalar aplicaciones, cambiar
el selector ni recargar el gateway.

`updateProject({ name, path })` cambia la ubicación registrada mientras conserva el
nombre del proyecto, el historial de registro, la configuración de stacks habilitados y el espacio de nombres del espacio de trabajo.
El nombre base del directorio no es una solicitud de cambio de nombre. Detén los stacks en ejecución o en inicio antes
de mover un proyecto a otro directorio de versión. La configuración se recarga desde la
nueva ruta en el siguiente inicio. Una ruta rechazada deja el registro sin cambios.
Usa un directorio de versión inmutable para las actualizaciones; de lo contrario, un enlace simbólico `current` mutable
puede hacer que las definiciones de proceso y las identidades de paquetes instalados no coincidan.

Roles: todas las lecturas (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) requieren
`viewer`; `startStack`, `stopStack` y `resumeInstalledStack` requieren `operator`; las operaciones CRUD de proyecto
(`addProject`, `updateProject`, `removeProject`) y CRUD de stack
(`createStack`, `deleteStack`) requieren `admin`. Las mutaciones de destino (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) también requieren `admin`. Persisten la intención de destino,
no una configuración de despliegue ejecutable. Consulta el [contrato del espacio de trabajo](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` y
`stopStack({ project, stack, review?, keepInfrastructure? })` comparten el mismo modo booleano
estricto. Omitido o `false` elimina los contenedores del stack después de detener las aplicaciones;
`true` los conserva junto con su propiedad. Las cadenas, los números y `null` no son válidos.
El modo forma parte del resumen de revisión, el plan de nodo y el permiso firmado del clúster;
cambiarlo invalida la revisión. Un recibo de retención confirmado registra
`keepInfrastructure: true`, `keptContainers` y una lista `removedContainers` vacía.
El campo público `stopOperation.keepInfrastructure` conserva el modo seleccionado entre recargas de página
y del backend. La retención preserva la selección de versión pero deshabilita el inicio automático de
aplicaciones, al igual que una detención completa. No añade una ruta de ejecución exclusiva de
administrador ni otorga permiso de mutación a un rol `viewer`.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD de secretos cifrados.

| Método | Efecto |
| ------ | ------ |
| `get({key})` | Descifra y lee uno |
| `set({key, value})` | Cifra y almacena |
| `delete({key})` | Elimina |
| `list()` | Lista las claves (valores ocultos) |
| `generate({key, bytes?, encoding?})` | Genera y almacena un secreto aleatorio sin devolver su texto plano |
| `copy({from, to})` | Copia un secreto entre claves del almacén sin exponer su texto plano |

Siempre restringido al rol `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Sincronización de estado entre daemons (de servicio a servicio, utilizada en modo
clúster).

| Método | Efecto |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Extrae los datos de sincronización pendientes |
| `issueAlertDrill()` | Encola un incidente de prueba marcado en el worker para el controlador autenticado |
| `inspectAlertDrill(ticket)` | Lee la evidencia del worker correspondiente al ticket original. Ambos métodos de simulacro requieren `service_role`. |
| `ackDrained({ids})` | Confirma lo que el llamador ha recibido de forma duradera |
| `getSyncStatus()` | Estado actual de sincronización |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Lee una página acotada de métricas históricas retenidas; identidad de administrador o de servicio |
| `acknowledgeReconciliation({proofs})` | Liquida la evidencia retenida frente a pruebas de base de datos vinculadas a la carga útil (solo identidad de servicio) |

`drainBuffer` y `readUnverifiedMetrics` aceptan administradores y máquinas autenticadas. Solo `service_role` puede confirmar un lote drenado o liquidar evidencia histórica. Los administradores inspeccionan y reparan registros mediante `OmnitronNodes.reconcileNodeMetrics` en el controlador. La inspección es el comportamiento predeterminado. Pasa `restore: true` para reparar. El controlador vincula cada lote a su conexión de nodo autenticada. Todos los roles de lectura de Console y la máquina autenticada pueden llamar a `getSyncStatus`.

La replicación en producción utiliza la conexión de malla autenticada del maestro para extraer
lotes de `drainBuffer` desde cada esclavo. El maestro ingiere un lote antes de llamar a
`ackDrained`; las entradas pendientes permanecen disponibles para reintento hasta su confirmación.
Las entradas rechazadas permanecen pendientes. Las entradas descartadas permanentemente se registran como
errores y se confirman explícitamente.

Inspecciona las entradas pendientes, la última
confirmación, la accesibilidad del nodo y los registros de malla al diagnosticar la replicación.
Una lectura no disponible es desconocida, no una lista pendiente vacía.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inventario del host.

| Método | Efecto |
| ------ | ------ |
| `getSnapshot({ fresh? }?)` | CPU del host, memoria, puntos de montaje, interfaces externas, contenedores y daemon en ejecución. Una lectura nueva espera una única recopilación compartida cuando la instantánea en caché ha envejecido. |

La aplicación web utiliza esto para la tarjeta de información del host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()` devuelve estadísticas de retransmisión a lectores autorizados y pares de máquina en el maestro. Los workers utilizan el protocolo autenticado `OmnitronSync` para la replicación de registros y métricas. Un controlador confirma los datos consolidados. Consulta [evidencia de replicación](./cluster.md).

Los administradores revisan las tablas afectadas con `previewReset({ scope })` y confirman con `resetHistory({ scope, review })`. El controlador guarda el comprobante en la misma transacción. Puede consultarse con `resetReceipt({ scope, review })`. [`omnitron telemetry reset`](./cli.md#telemetry-reset)

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Los controladores, workers y daemons independientes informan su participación. Un controlador inscrito informa además su arrendamiento de PostgreSQL.

| Método | Efecto |
| --- | --- |
| `getClusterState()` | Autoridad, motivo, época duradera, vigencia del arrendamiento, líder observado y número de pares |
| `stepDown()` | Degrada localmente y libera la época de este controlador |
| `isLeader()` | Si este nodo mantiene un arrendamiento vigente confirmado |

Todas las lecturas requieren viewer/operator/admin o una identidad de servicio del plano de control.
La degradación requiere un administrador. Los antiguos
métodos anónimos de voto y latido han sido eliminados. Una observación de arrendamiento
no es una barrera para efectos remotos; consulta [coordinación del clúster](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Ingestión y consulta de trazas distribuidas.

| Método | Efecto |
| ------ | ------ |
| `ingestSpan(span)` | Envía un único span |
| `ingestBatch({spans})` | Envía varios |
| `getTrace({traceId})` | Una traza |
| `queryTraces(filter)` | Filtra por servicio / duración / estado / intervalo de tiempo |
| `getServiceMap()` | Topología derivada de llamadas entre servicios |

## Resumen de roles de autenticación {#auth-role-recap}

| Rol         | Miembros                           | Capacidad típica |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Inspección de solo lectura |
| `operator`  | `operator`, `admin`                | Ciclo de vida y escalado |
| `admin`     | solo `admin`                       | Ejecución arbitraria, automatización, SSH, apagado, secretos y cambios de rol |
| anónimo     | cualquiera con acceso al socket    | `ping` y endpoints públicos de inicio de sesión/sesión |

Los métodos de un mismo servicio pueden variar en rol:
- `OmnitronAuth.signIn` es anónimo;
  `OmnitronAuth.getActiveSessions` requiere cualquier invocador autenticado
  (`@Public({ auth: true })`), operando sobre la propia identidad del invocador
  — sin restricción de administrador.
- `OmnitronProject.listProjects` corresponde a viewer;
  `OmnitronProject.startStack` corresponde a operator; `OmnitronProject.deleteStack`
  corresponde a admin.

## Consultar un servicio desde tu código {#querying-a-service-from-your-code}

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
(`tcp://server:9700`).

### Declaraciones de arranque solo para solicitudes — `defineRequestOnly` {#define-request-only}

Cuando un artefacto de arranque sellado debe aceptar solicitudes en un desplazamiento de puerto distinto
mientras difiere tareas en segundo plano con efectos secundarios hasta una verificación explícita,
exporta su definición con `defineRequestOnly(input, spec)` desde
`@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Filtra
los módulos exclusivos de segundo plano sin puertos de escucha ni topología expuesta,
aplica `spec.portOffset` y sella los hooks de ciclo de vida para que los lectores de metadatos y
los propietarios de procesos ordinarios no puedan iniciar accidentalmente workers diferidos.

## Antipatrones {#anti-patterns}

- **Invocar métodos de mutación a través del plano TCP público sin
  RBAC.** Los métodos de nivel operator cambian el estado de la aplicación — exponlos únicamente
  detrás de una autenticación adecuada.
- **Llamadas de larga duración sobre RPC.** Algunos métodos (despliegue, restauración de copias
  de seguridad) pueden ejecutarse durante minutos — prioriza patrones fire-and-forget
  (iniciar la ejecución y consultar el estado periódicamente) frente a una llamada RPC mantenida abierta.
- **Enviar telemetría sin autenticar al daemon.** Los workers gestionados conservan las entradas de replicación en su outbox. Supervisa la entrega a través del nodo registrado y sus recibos de persistencia.
- **Tratar `OmnitronSync` como una API pública.** Es infraestructura interna de comunicación
  entre daemons. Su estructura puede cambiar entre versiones sin previo
  aviso.

## Servicios de lanzamiento y auditoría {#release-and-audit-services}

`OmnitronRelease` proporciona `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` y
`deployments`. Los operadores pueden usar `previewTests` para inspeccionar una selección de pruebas en la
revisión de proyecto solicitada antes de iniciar una compilación. La ejecución de la compilación y el estado de los artefactos son independientes del historial de
despliegues. Consulta [Lanzamientos y verificación](./releases.md) para conocer el flujo de trabajo.

`OmnitronAudit` expone `available` y `list`, ambos restringidos a administradores.
Comprueba la disponibilidad antes de interpretar un resultado vacío como prueba de que no
ocurrió ninguna operación. El registro de auditoría documenta quién solicitó cambios en el plano de control
y sus resultados.

## Administración de Console y SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Consulta [Acceso a Console](./access.md) para obtener información sobre transacciones, auditoría y revocación.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Consulta [Espacio de trabajo SSH](./terminal.md) para obtener información sobre propiedad, verificación de hosts y E/S binaria acotada. Ambos servicios se registran en un maestro; no son APIs de gestión de usuarios de aplicación.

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


## Servicios del espacio de trabajo de archivos {#file-workspace-services}

| Archivo | ID de servicio | Métodos | Restricción de rol |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + sesión humana activa / CLI local de confianza |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | identidad de servicio de malla autenticada |

`OmnitronFiles` es la API de administrador exclusiva del maestro: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Cada llamada revalida la autoridad humana; las mutaciones y lecturas de contenido requieren intención de auditoría.

`OmnitronFileNode.invoke` se ejecuta en cada nodo y acepta el protocolo de archivos tipado v1 únicamente para pares de servicio del plano de control autenticados. Implementa acceso al sistema operativo, staging privado y recibos de escritura duraderos. No es un proxy RPC para navegador ni para aplicaciones. Consulta [Espacio de trabajo de archivos](./files.md).


Las operaciones de detención, reanudación, enrutamiento y traspaso del destinatario en `OmnitronProject` aceptan únicamente una credencial de máquina autenticada.
`stopStack` y `resumeInstalledStack` las coordinan en nombre de un operador.
Los nodos verifican la propiedad y la admisión antes de aplicar un efecto. Sus recibos
duraderos quedan disponibles para el controlador tras una interrupción del transporte.

`OmnitronProject` también coordina migraciones aditivas revisadas de PostgreSQL
mediante seis métodos (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), delegando el aislamiento
de escritores y la persistencia duradera de resultados al servicio local independiente
por socket Unix `OmnitronPreservedDataOwner` del destinatario (`serveMigrationDataOwner`
desde `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` expone además
`markNotificationsRead` (e `inboxFor` en `notifications`) junto con
`OmnitronAlerts.markNotificationsRead` para sincronizar recibos de lectura de bandeja
de entrada privada a través de Netron (`daemon.inbox_changed`). Las mutaciones de contenedores en
`OmnitronInfra` aceptan `ManagedContainerTarget` (`expectedContainerId`) para que una
acción obsoleta no pueda actuar sobre un contenedor recreado. Consulta
[Migraciones aditivas revisadas de PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

## Véase también {#see-also}

- [Daemon](./daemon.md) — el servicio `OmnitronDaemon` y el modelo de autenticación
- [Arquitectura](./architecture.md) — dónde residen estos servicios
- [CLI](./cli.md) — la mayoría de los comandos se corresponden directamente con un método de aquí
- [Console](./console.md) — la aplicación web utiliza los mismos servicios
