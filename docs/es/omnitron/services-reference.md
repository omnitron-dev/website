---
sidebar_position: 6
id: "es/omnitron/services-reference"
slug: "/es/docs/omnitron/services-reference"
title: "Referencia de servicios"
description: "Todos los servicios RPC expuestos por el daemon: nombres, métodos y roles."
locale: "es"
canonicalId: "omnitron/services-reference"
canonicalSha256: "ecea13d294b35ed3"
---

# Referencia de servicios {#services-reference}

Consulta el identificador de servicio y el recuento de métodos públicos para el [código fuente indexado](../reference/api-index.mdx) a continuación. Los roles, las restricciones de transporte y los módulos habilitados determinan qué llamadas puede realizar un cliente. Un administrador local y un par inscrito utilizan servicios diferentes para revisar una transferencia de flujo. [Autenticación del daemon](./daemon.md#auth-flow)

Vuelve a comprobar esta página desde la raíz del repositorio del sitio web, reemplazando la ruta de ejemplo
por tu copia del código fuente de Omni obtenida por separado:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

La comprobación lee cada clase de servicio y sus propios métodos `@Public` del daemon y del servicio de salud importado de Titan, y luego los compara con la tabla. Consulta las
[instrucciones para obtener el código fuente](../community/contributing.md#work-on-the-documentation).

## Índice rápido {#quick-index}

| Archivo | ID de servicio (Netron) | Métodos | Control de rol (típico) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | lectura del plano de control (estado); administrador Unix local (dirección de control y publicación de Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | `viewer` (permisos efectivos) + `admin` (cuentas) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | `admin` + sesión humana activa / CLI local de confianza |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | `viewer` (lectura + acuses de recibo propios) + `operator` (modificación) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | `admin` |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | mixto (5 `allowAnonymous`; 2 autenticados) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | `viewer` (lectura) + `admin` (modificación) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | `viewer` (historial) + `operator` (despliegue/reversión) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | `viewer` |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | `viewer` (suscripción, cancelación de suscripción y estadísticas) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Lecturas de `viewer` y cambios de inventario de `operator` |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Los operadores previsualizan grafos y envían propuestas de sala. Los administradores gestionan activaciones, entregas y acuses de recibo de lectura. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | El administrador prepara, invita, revoca, entrega y comprueba el recibo del controlador receptor. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Identidad de servicio inscrita y admisión de transferencia para sondeo de par y recibo. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | `viewer` |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Inventario de `viewer`, control de contenedores de `operator`, acciones restringidas de host y puerta de enlace |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | `admin` |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | `viewer` para consultas de registros y estadísticas, `service_role` para `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Inventario de `viewer`, operaciones de paquete de `operator`, reparación de `admin`, simulacros y transiciones del sistema |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Cada operación comprueba su identidad inscrita, firma o prueba específica de la ceremonia. [Recuperación de propietario](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | `admin` + sesión humana activa / CLI local de confianza |
| `project.rpc-service.ts` | `OmnitronProject` | 88 | Lecturas y revisiones de `viewer`, inicios/detenciones de `operator`, el administrador gestiona registros, recargas locales de puerta de enlace, migraciones aditivas de PostgreSQL revisadas y protocolo de destinatario de credenciales de máquina |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventario de `viewer`, previsualización de pruebas de `operator`, registros, compilación y atestación, poda y anulaciones de `admin` |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrador de instancia a través del socket Unix local privado. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Acciones de sala de `operator`, herramientas de ámbito de turno y adaptadores conectados localmente. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | `admin` |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Lecturas del plano de control, reparación restringida y operaciones de simulacro solo para máquinas |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | `viewer` |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | `viewer` (lectura); `operator`/`admin` (ingesta) |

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
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Lecturas de `viewer`/plano de control (incluido `getStorageStatus`); `flush` de `operator`/plano de control; `cleanup` y `evictApp` de `admin` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` y `ready` públicos, 5 métodos detallados requieren acceso de lectura del plano de control |

`OmnitronMetrics` requiere autorización para cada método. Usa `omnitron doctor` para comprobar qué métodos de diagnóstico expone un daemon concreto a una conexión no autenticada. Informa la exposición observada como `auth.anonymous-surface`.

## Convención de nombres {#naming-convention}

La mayoría de los identificadores de servicio usan la forma PascalCase `Omnitron<Subsystem>` sin
sufijo de versión. `Health@1.0.0` es la excepción, y no se va a
renombrar: el identificador es la propia forma versionada de Netron, declarada por
`@omnitron-dev/titan-health` para cada aplicación que importa el
módulo, por lo que no corresponde a omnitron cambiarlo. Consúltalo con el sufijo
incluido.

## Qué enumera `availableServices` {#what-availableservices-lists}

Cuando un `query_interface` falla, el daemon registra los identificadores que sí tiene.
Esa lista es un **superconjunto** de esta página: las aplicaciones gestionadas registran
sus propios servicios en el mismo registro de Netron. Una aplicación puede
registrar `TransformWorker` junto con los servicios propios del daemon.
Un nombre en esa lista no es evidencia de un servicio del daemon, y su ausencia
en esta página no es evidencia de una omisión.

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

Cada subsección enumera los métodos que puedes llamar directamente. Para ver los tipos
completos de parámetros y retorno, consulta `src/services/<name>.rpc-service.ts`
y los tipos de `src/shared/dto/` que importa.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Reglas de alerta y entrega para umbrales definidos por el operador (una métrica
supera un valor, una aplicación se bloqueó N veces, etc.).

| Método | Efecto |
| ------ | ------ |
| `getRules()` | Todas las reglas de alerta |
| `createRule(...)` | Define una nueva regla |
| `updateRule({id, expectedRevision?, ...})` | Actualiza parcialmente una regla (`expectedRevision` opcional protege frente a ediciones concurrentes) |
| `deleteRule({id, expectedRevision?})` | Elimina una regla (`AlertRuleTarget` con `expectedRevision` opcional) |
| `getEvents({ruleId?, status?, limit?})` | Eventos de alertas disparadas |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Marca como reconocida |
| `getActiveAlerts({limit?, inboxFor?})` | Alertas activas sin resolver (pasa `inboxFor` para proyectar el estado de lectura por usuario) |
| `markNotificationsRead({inboxFor, ids})` | Persiste los acuses de recibo de lectura de la bandeja de alertas por usuario (`viewer`+) |
| `getSummary()` | Recuentos agregados (abiertas / reconocidas / resueltas) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Autenticación de usuarios, gestión de sesiones y emisión de JWT.

| Método | Efecto |
| ------ | ------ |
| `signIn(credentials)` | Inicia una sesión; devuelve JWT + ID de sesión |
| `validateToken({token})` | Verifica un JWT; devuelve los claims |
| `validateSession({sessionId})` | Verifica un ID de sesión |
| `refreshSession({sessionId})` | Renueva la expiración de la sesión |
| `signOut({sessionId})` | Cierra la sesión |
| `getActiveSessions()` | Lista las sesiones activas del propio solicitante |
| `changePassword({oldPassword, newPassword})` | Cambio de contraseña de autoservicio |

`signIn`, `validateToken`, `validateSession`, `refreshSession` y
`signOut` son todos `allowAnonymous` (el ID de sesión o token es la
credencial). `getActiveSessions` y `changePassword` son
`@Public({ auth: true })`: cualquier llamador autenticado, operando sobre
su propia identidad (no restringido a administradores).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Copia de seguridad, restauración y programación de bases de datos.

| Método | Efecto |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Copia de seguridad puntual de una base de datos |
| `createArtifactBackup({project, stack, kind, bucket?})` | Captura `storage-objects` (bucket explícito) o `tor-keys` de un stack |
| `createAllBackups(...)` | Realiza una copia de seguridad de cada base de datos registrada |
| `createFullBackup(...)` | Copia de seguridad completa que incluye estado ajeno a la base de datos |
| `listBackups({database?})` | Lista las copias de seguridad disponibles |
| `restoreBackup({backupId, operationId?})` | Restaura desde una copia de seguridad |
| `deleteBackup({backupId})` | Elimina un archivo de copia de seguridad |
| `setSchedule({database, cron})` | Configura copias de seguridad recurrentes |
| `getSchedule({database})` | Lee la programación actual |
| `listSchedules()` | Todas las programaciones configuradas |
| `getBackupStatus()` | Presupuesto efectivo de transferencia de bases de datos, resultados de programaciones, próximas ejecuciones y cobertura de stacks |
| `removeSchedule({database})` | Elimina una programación |
| `listOperations()` | Recibos de copias de seguridad y restauraciones pendientes, incluidas las copias de seguridad desconocidas revisadas |
| `getOperation({id})` | Lee un recibo de operación retenido, o `null` si está ausente |
| `cancelOperation({id, revision})` | Solicita la cancelación de la revisión exacta de operación revisada |
| `reconcileOperation({id, revision})` | Inspecciona la evidencia de ejecución retenida tras perder la propiedad del backend; nunca vuelve a ejecutar el efecto |
| `acknowledgeUnknownBackup({id, revision, reason})` | Registra la decisión de un administrador de permitir una nueva copia de seguridad preservando el resultado desconocido y la restricción de restauración; disponible desde 0.4.13 |

Controlado por los comandos `omnitron backup`. Las lecturas (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) requieren el rol
`viewer`; toda mutación requiere `admin`.

Un ID de operación identifica un intento;
reutilizarlo no vuelve a ejecutar la copia de seguridad ni la restauración. Lee el último recibo
antes de cancelar o reconciliar: una revisión cambiada es rechazada. La cancelación
puede devolver `cancelling` o `unknown` mientras la finalización no esté confirmada, y no
deshace las escrituras en base de datos ya aplicadas por una restauración. La reconciliación observa el
recurso de ejecución registrado; no puede inferir éxito a partir de un proceso ausente ni
volver a ejecutar una operación no confirmada. La revisión administrativa registra al actor autenticado
y la revisión exacta; no certifica un archivo ni detiene un ejecutor. Consulta
[revisión de copias de seguridad desconocidas](./cli.md#backup-unknown-review) para ver la admisión en línea/fuera de línea
y el requisito de entorno de ejecución compatible.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Acceso de compatibilidad a registros de operaciones heredados por aplicación.

| Método | Efecto |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Rechaza la operación: usa el flujo de trabajo de despliegue de release/stack |
| `rollback({app, deployedBy?})` | Rechaza antes de cualquier mutación; selecciona la release anterior mediante el flujo de trabajo de stack |
| `getHistory({app?, limit?})` | Registros de operaciones heredados conservados; las etiquetas no constituyen evidencia de artefactos |
| `listDeployableApps()` | Lista vacía: no hay ningún ejecutor de artefactos por aplicación instalado |

Las etiquetas de estrategia históricas se conservan como solicitudes registradas, no como evidencia de un despliegue implementado.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Descubrimiento de destinos gestionados por Omnitron en Docker y SSH.

| Método | Efecto |
| ------ | ------ |
| `discoverContainers()` | Escanear Docker local |
| `discoverNodes({hosts})` | Escanear por SSH los hosts indicados |
| `scanAll()` | Escaneo combinado |

Utilizado por `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Bus de eventos entre procesos sobre Netron. La aplicación web se suscribe aquí para recibir actualizaciones de la interfaz en tiempo real.

| Método | Efecto |
| ------ | ------ |
| `subscribe({channels, ...})` | Registrar un suscriptor; devuelve `subscriberId` |
| `unsubscribe()` | Cancelar la suscripción perteneciente a la conexión llamante |
| `getStats()` | Recuento de suscriptores |

Los tres métodos admiten espectadores. La publicación es interna al demonio.

Las constantes de canal tipadas y las cargas útiles de eventos se exportan desde `@omnitron-dev/omnitron/dto/events` (`APP_EVENTS`, `INFRA_EVENTS`, `ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`, `NODE_EVENTS`, `DAEMON_EVENTS` — incluido `DAEMON_EVENTS.INBOX_CHANGED` = `'daemon.inbox_changed'` — `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` = `'omnitron:event'`, además de los tipos `DaemonEvent<T>` y `EventChannel`):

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

Operaciones de flota entre nodos: registrar nodos, drenar cargas y asignar roles.

| Método | Efecto |
| ------ | ------ |
| `listNodes()` | Todos los nodos registrados |
| `getNode({nodeId})` | Inspeccionar un nodo |
| `getSummary()` | Salud agregada / recuentos |
| `registerNode(registration)` | Añadir un nodo a la flota |
| `removeNode({nodeId})` | Eliminar |
| `setRole({nodeId, role})` | Promover / degradar un nodo |
| `drainNode({nodeId})` | Drenar las cargas de trabajo de un nodo |

Las lecturas (`listNodes`, `getNode`, `getSummary`) requieren el rol `viewer`; las mutaciones (`registerNode`, `removeNode`, `setRole`, `drainNode`) requieren `operator`. El planificador registra la actividad local frente a su propio registro.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Sondas de salud activas: ejecuta comprobaciones HTTP / TCP / BD bajo demanda.

| Método | Efecto |
| ------ | ------ |
| `checkApp({appName, port?})` | Sondear una aplicación |
| `checkApps()` | Sondear todas las aplicaciones |
| `checkInfrastructure()` | Sondear Postgres / Redis / etc. |
| `checkAll()` | Informe completo de salud de la plataforma |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inventario de infraestructura aprovisionada, control de contenedores e ingress propiedad del host.

| Método | Efecto |
| ------ | ------ |
| `getState()` | Estado completo de la infraestructura (contenedores, variables de entorno, redes) |
| `listContainers()` | Todos los contenedores gestionados |
| `getConnectionInfo({service})` | Host / puerto / credenciales resueltos para un servicio lógico |
| `getContainerLogs({container, tail?})` | Obtener las últimas líneas de los logs de un contenedor |
| `startContainer({container, expectedContainerId?})` | Iniciar un contenedor gestionado (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?})` | Detener un contenedor gestionado (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Eliminar un contenedor gestionado (`ManagedContainerTarget`) |
| `reviewStack` | Inspeccionar la infraestructura de un stack existente para su preservación sin reconciliarla |
| `provisionStack` / `inspectHostServices` | Reconciliar o inspeccionar la infraestructura en el host de ejecución |
| `observeHostStartup` | Consultar las unidades de host seleccionadas sin leer líneas de comandos, logs ni credenciales |
| `selectGatewayModule` | Verificar y seleccionar el módulo Lua revisado en una puerta de enlace retenida bajo la detención del receptor |
| `configureHostIngress` / `getHostIngress` | Configurar la propiedad del ingress o leer el estado configurado/observado |
| `checkHostIngress` / `validateHostIngress` | Inspeccionar el cambio propuesto y validar las entradas de publicación |
| `applyHostIngress` / `removeHostIngress` | Publicar o eliminar el ingress de un propietario con comprobaciones de generación |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Restaurar un propietario o revertir una toma de control usando la generación esperada |
| `recoverHostIngress` | Recuperar una publicación de ingress interrumpida |

Los espectadores pueden leer el inventario y los logs. Iniciar, detener y eliminar contenedores requiere un operador o administrador. Los detalles de conexión, el aprovisionamiento, la inspección del host y la selección de la puerta de enlace admiten operadores, administradores y máquinas autenticadas. La configuración de ingress, la reversión de tomas de control y la recuperación requieren `admin` o `service_role`. Una credencial de servicio concede acceso únicamente a los métodos que la admiten.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integración con Kubernetes.

| Método | Efecto |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Listar pods |
| `getPod({name, namespace?})` | Un pod |
| `deletePod({name, namespace?})` | Eliminar pod |
| `getPodLogs({name, namespace?, tail?})` | Obtener últimas líneas de logs |
| `listDeployments({namespace?})` | Listar deployments |
| `scaleDeployment({name, replicas, namespace?})` | Escalar |
| `restartDeployment({name, namespace?})` | Reinicio gradual |
| `listServices({namespace?})` | Listar servicios |
| `execInPod({pod, command, namespace?})` | Ejecutar comando en el pod |

Controlado por `omnitron k8s ...`. Todos los métodos requieren `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Consulta y transmisión continua de logs.

| Método | Efecto |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtrar logs |
| `getLogStats()` | Estadísticas de tamaño y rotación de logs por aplicación |
| `getIngestionStats()` | Totales de ingesta / descartes y profundidad del búfer |
| `streamLogs({app?, level?, search?, tail?, since?})` | Últimas `tail` entradas, de la más antigua a la más reciente (100 por defecto) |
| `readLocalLaunchLogs({app, ...})` | Leer archivos locales de inicio stdout/stderr (`service_role`) |

`omnitron logs` invoca `queryLogs` o `streamLogs`. Ten en cuenta que el filtro de texto completo es `search`, no `grep`, y que `streamLogs` realiza un sondeo: devuelve una página que termina en el momento actual y no mantiene una suscripción abierta.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Usa `OmnitronNodes` para comprobar una máquina registrada, inspeccionar su historial de salud o gestionar su software. Consulta [Entrega y recuperación en Linux](./cluster.md#linux-system-delivery) para ver el orden de las operaciones.

| Categoría de método | Métodos |
| ------------------- | ------- |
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
| Entrega y activación del sistema | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Actualizaciones | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Despliegue gestionado del backend | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Incluye la lógica de la barra de disponibilidad que la aplicación web utiliza para dibujar barras de disponibilidad en verde/amarillo/rojo.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Automatización de Xec y shell, compartida por Console, la CLI y el MCP local. A partir de Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` y los ID de ejecución estables generados por el llamante comparten un único contrato de ejecución duradero. Todos los métodos requieren `admin`; una sesión humana se revalida en el límite del servicio. Las mutaciones deben registrar una intención de auditoría antes de surtir efecto.

| Método | Efecto |
| ------ | ------ |
| `createPipeline(definition)` | Definir un pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Reemplazar condicionalmente la definición revisada, preservando su ID y su historial de ejecuciones |
| `getPipeline({id})` | Leer un pipeline, su revisión y su capacidad de actualización condicional |
| `listPipelines()` | Listar todas las definiciones registradas |
| `listWorkspace({project, stack?, limit?})` | Devolver las definiciones y los resúmenes de ejecuciones históricas del espacio de trabajo seleccionado. Las definiciones utilizan sus destinos actuales y las ejecuciones utilizan los destinos registrados en el momento de la admisión. |
| `deletePipeline({id})` | Eliminar un pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Persistir una solicitud estable sin ejecutarla |
| `startRun({runId, expectedDigest, params?})` | Reclamar la solicitud revisada una sola vez o recuperar su recibo existente |
| `resumeRun({runId, expectedDigest, params?})` | Continuar el punto de control revisado, preservando el trabajo completado y bloqueando los efectos inciertos |
| `reconcileRun({runId})` | Inspeccionar recibos de lanzamiento remotos sin despacho, conservando la convergencia del destino o el resultado desconocido |
| `executePipeline({runId, id, expectedRevision, params?})` | Preparar e iniciar mediante el mismo contrato de ID de ejecución estable |
| `cancelRun({runId})` | Solicitar cancelación y esperar la ejecución en propiedad |
| `getRunStatus({runId})` | Una ejecución con salida acotada por paso y diagnósticos |
| `listRuns({pipelineId?, limit?})` | Resúmenes de historial acotados; excluye la salida de pasos y los parámetros |
| `inspectPhysicalRestore({project, stack, ...})` | Inspeccionar un ensayo de restauración física de PostgreSQL y sus evidencias registradas |

Consulta [Automatización con Xec](./automation.md) para conocer los límites de ejecución, la revisión de versiones, la cancelación y la recuperación ante fallos. Un paso `kind: "release"` incluye un `PipelineReleaseTarget`: proyecto registrado, stack, aplicación, identidad del artefacto productor y punto de entrada compilado relativo al paquete. El propietario residente verificado proporciona el ejecutable. Los registros `PipelineReleaseExecution` por intento mantienen la evidencia observada de la instalación y del propietario separada de la definición guardada. Consulta [pasos de release fijados](./automation.md#execute-a-pinned-release). Un proceso hijo no constituye un entorno aislado (sandbox) para código de agentes que no sea de confianza.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` es exclusiva para administradores: captura las declaraciones de arranque en procesos hijos acotados y persiste la última instantánea exitosa. Devuelve `refreshed` y `failures` por aplicación, conservando los metadatos anteriores en caso de fallo. Las operaciones de lector `getTopology` y `getTopologyWorkspace` informan el origen de la declaración, la hora de captura y las advertencias de cobertura sin importar el código de arranque. Consulte [cobertura de declaraciones](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` es una operación explícita de lector. Compara los hashes de archivos conservados y los conteos de bytes con el catálogo de versiones, informa los puntos de entrada instalados modificados y los metadatos de compilación del framework, y nunca crea recibos de lanzamiento. Su contraparte de nodo, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, acepta claves canónicas del inventario de propietarios y admite lectores humanos además de identidades de servicio de clúster autenticadas. Ambas son de solo lectura, acotadas y están ausentes del sondeo de estado. Consulte [evidencia de versión](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` es una operación de lector. Devuelve comprobaciones de requisitos previos con marca de tiempo, cambios planificados y cobertura explícita no verificada sin aprovisionar ni importar los arranques de aplicación. Los nombres de configuración importados se resuelven en el mismo ámbito de tiempo de ejecución que Start; el informe conserva los nombres públicos del proyecto y del stack. Los lectores concurrentes comparten una inspección en curso. Consulte [preparación antes del inicio](./console.md#stacks).

El registro de proyectos y stacks expone comprobaciones de versiones, operaciones de cuentas, propiedad de infraestructura y recibos de ciclo de vida por nodo.

| Categoría de método | Métodos |
| ------------------- | ------- |
| Proyectos | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Aplicaciones de proyecto y topología | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Espacio de trabajo de destino | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Inventario de stacks | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Ciclo de vida | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Propiedad de infraestructura | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Configuración de host | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Cuentas de stack | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Detención y reanudación de destinatario | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Enrutamiento y transferencia de destinatario | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Ubicación | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Preparación de versiones | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migración y recuperación | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Despliegue | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
es exclusiva para administradores. Sin `review`, previsualiza una recarga local de puerta de enlace en el árbol de trabajo
para un único cambio `lua/*.lua` entre dos commits de Git distintos de 40 caracteres
contra el checkout montado y el contenedor conservado (`operation: 'reload'` o
`'adopt'`). Pasar `retainedStop` (el UUID v4 en minúsculas de la detención
`--keep-infrastructure` completada actual en un stack local deshabilitado) revisa una puerta de enlace de
checkout en frío sin lanzar aplicaciones (`savedStart: null`,
`launch: 'separate-review-required'`). Pasar el resumen `review` SHA-256 de 64 caracteres
devuelto aplica esa transición exacta y audita
`project.infrastructure.reload-gateway` (incluido `retainedStop` cuando está presente)
sin registrar rutas locales, contenidos de archivos ni observaciones del worker.

`reviewGatewayPreparation` y `retryPublishedApplications` (ambas exclusivas para administradores)
coordinan la recuperación revisada tras una carga directa rechazada en la puerta de enlace.
`reviewGatewayPreparation` verifica ambos árboles de aplicación instalados, el selector
directo, la generación en servicio y la evidencia de rechazo bajo un arrendamiento de host, devolviendo
`{ gatewayReview }`. Pasar `gatewayReview` a `retryPublishedApplications`
realiza un único reintento solo estático sin reinstalar aplicaciones, cambiar
el selector ni recargar la puerta de enlace.

`updateProject({ name, path })` cambia la ubicación registrada conservando el
nombre del proyecto, el historial de registro, la configuración de stacks habilitados y el espacio de nombres del espacio de trabajo.
El nombre base del directorio no constituye una solicitud de cambio de nombre. Detenga los stacks en ejecución o en inicio antes de
mover un proyecto a otro directorio de versión. La configuración se recarga desde la
nueva ruta en el siguiente inicio. Una ruta rechazada deja el registro sin cambios.
Utilice un directorio de versión inmutable para las actualizaciones; de lo contrario, un enlace simbólico `current` mutable puede
hacer que las definiciones de proceso y las identidades de paquetes instalados discrepen.

Roles: todas las lecturas (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) requieren
`viewer`; `startStack`, `stopStack` y `resumeInstalledStack` requieren `operator`; las operaciones CRUD de proyecto
(`addProject`, `updateProject`, `removeProject`) y CRUD de stack
(`createStack`, `deleteStack`) requieren `admin`. Las mutaciones de destino (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) también requieren `admin`. Persisten la intención de destino,
no la configuración de despliegue ejecutable. Consulte el [contrato del espacio de trabajo](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` y
`stopStack({ project, stack, review?, keepInfrastructure? })` comparten el mismo modo
booleano estricto. Si se omite o es `false`, se eliminan los contenedores del stack después de que las aplicaciones
se detengan; `true` los conserva junto con su propiedad. Las cadenas, los números y `null` no son
válidos. El modo forma parte del resumen de revisión, del plan del nodo y del permiso firmado del
clúster; cambiarlo invalida la revisión. Un recibo de retención confirmado registra
`keepInfrastructure: true`, `keptContainers` y una lista `removedContainers` vacía.
La propiedad pública `stopOperation.keepInfrastructure` conserva el modo seleccionado entre recargas de página
y del backend. La retención preserva la selección de versión pero deshabilita el inicio automático
de aplicaciones, al igual que una detención completa. No agrega una ruta de ejecución exclusiva para
administradores ni otorga permisos de mutación a un lector.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Operaciones CRUD de secretos cifrados.

| Método | Efecto |
| ------ | ------ |
| `get({key})` | Descifra y lee uno |
| `set({key, value})` | Cifra y almacena |
| `delete({key})` | Elimina |
| `list()` | Lista claves (valores ocultos) |
| `generate({key, bytes?, encoding?})` | Genera y almacena un secreto aleatorio sin devolver su texto plano |
| `copy({from, to})` | Copia un secreto entre claves de bóveda sin exponer su texto plano |

Siempre protegido por el rol `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Sincronización de estado entre demonios (servicio a servicio, utilizada en
modo clúster).

| Método | Efecto |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Extrae datos de sincronización pendientes |
| `issueAlertDrill()` | Pone en cola un incidente de prueba marcado en el worker para el controlador autenticado |
| `inspectAlertDrill(ticket)` | Lee la evidencia del worker para el ticket original. Ambos métodos de simulacro requieren `service_role`. |
| `ackDrained({ids})` | Confirma la recepción de lo que el llamador ha tomado de forma duradera |
| `getSyncStatus()` | Estado actual de sincronización |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Lee una página acotada de métricas históricas conservadas; identidad de administrador o servicio |
| `acknowledgeReconciliation({proofs})` | Liquida la evidencia conservada contra pruebas de base de datos vinculadas a la carga útil (solo identidad de servicio) |

`drainBuffer` y `readUnverifiedMetrics` aceptan administradores y máquinas autenticadas. Solo `service_role` puede confirmar un lote vaciado o liquidar evidencia histórica. Los administradores inspeccionan y reparan registros a través de `OmnitronNodes.reconcileNodeMetrics` en el controlador. La inspección es el comportamiento predeterminado. Pase `restore: true` para reparar. El controlador vincula cada lote a su conexión de nodo autenticada. Todos los roles de lectura de Console y la máquina autenticada pueden llamar a `getSyncStatus`.

La replicación en producción utiliza la conexión de malla autenticada del maestro para extraer
lotes de `drainBuffer` de cada esclavo. El maestro ingiere un lote antes de llamar a
`ackDrained`; las entradas pendientes permanecen disponibles para reintento hasta ser confirmadas.
Las entradas rechazadas permanecen pendientes. Las entradas descartadas permanentemente se registran como
errores y se confirman explícitamente.

Inspeccione las entradas pendientes, la última
confirmación, la accesibilidad del nodo y los registros de malla al diagnosticar la replicación.
Una lectura no disponible es desconocida, no una cola pendiente vacía.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inventario del host.

| Método | Efecto |
| ------ | ------ |
| `getSnapshot({ fresh? }?)` | CPU del host, memoria, montajes, interfaces externas, contenedores y demonio en ejecución. Una lectura reciente espera una recopilación compartida cuando la instantánea en caché ha expirado. |

La aplicación web utiliza esto para la tarjeta de información del host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Método | Rol | Efecto |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Estadísticas de retransmisión para lectores autorizados y pares de máquina en el maestro |
| `previewReset({ scope })` | `admin` | Previsualizar los tamaños de las tablas afectadas (`TelemetryResetPreview`) y emitir un UUID de revisión de un solo uso válido durante 2 minutos |
| `resetHistory({ scope, review })` | `admin` | Verificar la revisión vinculada, truncar las tablas seleccionadas y confirmar el recibo de auditoría `telemetry.reset` en una sola transacción (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Consultar el `TelemetryResetResult` confirmado (o `null`) tras perder una respuesta de confirmación |

Los workers utilizan el protocolo autenticado `OmnitronSync` para la replicación
de logs y métricas; un controlador acusa recibo de los datos confirmados (consulta
[evidencia de replicación](./cluster.md)).

Las operaciones de restablecimiento requieren un controlador PostgreSQL con el
almacenamiento de auditoría habilitado (los workers/esclavos y los daemons solo con
SQLite las rechazan). Cada revisión está vinculada al `userId`, `sessionId`, `scope`
(`'metrics' | 'logs' | 'both'`) e identidad de la base de datos/tabla (`oid` y
`pg_relation_filenode`) del llamador, caduca tras 120 segundos y se consume antes de
que comience la ejecución en la base de datos.

Los DTO compartidos y los type guards en tiempo de ejecución se exportan desde
`@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`,
`TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`,
`TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`,
`isTelemetryReview`, `isTelemetryResetPreview` y `isTelemetryResetResult`.
Consulta [`omnitron telemetry reset`](./cli.md#telemetry-reset) y
[Restablecimiento del historial de telemetría](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Los controladores, workers y daemons independientes informan su participación. Un controlador inscrito informa adicionalmente su lease de PostgreSQL.

| Método | Efecto |
| --- | --- |
| `getClusterState()` | Autoridad, motivo, epoch duradero, vigencia del lease, líder observado y número de pares |
| `stepDown()` | Degradarse localmente y liberar el epoch de este controlador |
| `isLeader()` | Indica si este nodo mantiene un lease vigente confirmado |

Todas las lecturas requieren viewer/operator/admin o una identidad de servicio del plano de control.
La degradación (`stepDown`) requiere un administrador. Los anteriores métodos
anónimos de votación y heartbeat han sido eliminados. La observación de un lease
no constituye un mecanismo de fencing para efectos remotos; consulta [coordinación de clúster](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Ingestión y consulta de trazas distribuidas.

| Método | Efecto |
| ------ | ------ |
| `ingestSpan(span)` | Enviar un único span |
| `ingestBatch({spans})` | Enviar varios spans |
| `getTrace({traceId})` | Obtener una traza |
| `queryTraces(filter)` | Filtrar por servicio / operación / duración / etiquetas / rango de tiempo |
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
  `OmnitronAuth.getActiveSessions` requiere cualquier llamador autenticado
  (`@Public({ auth: true })`), operando sobre la propia identidad del llamador
  — no está restringido a administradores.
- `OmnitronProject.listProjects` es de nivel viewer;
  `OmnitronProject.startStack` es de nivel operator; `OmnitronProject.deleteStack`
  es de nivel admin.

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
(`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` también exporta
utilidades compartidas del plano de control, entre ellas `isLostRpcAcknowledgement`
(que distingue una pérdida ambigua de transporte de un rechazo RPC confirmado),
`LONG_REQUEST_TIMEOUT`, `FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`,
`runtimeRoleVersions`, `defaultProjectStarterNeeds`, `isProjectStarterNeeds` y
`projectStarterOptions`.

### Declaraciones de arranque de solo solicitud — `defineRequestOnly` {#define-request-only}

Cuando un artefacto de arranque sellado debe aceptar solicitudes en un desplazamiento
de puerto cambiado mientras difiere tareas en segundo plano con efectos secundarios
hasta una verificación explícita, exporta su definición con
`defineRequestOnly(input, spec)` desde `@omnitron-dev/omnitron`
(`RequestOnlyDefinition`, `RequestOnlySpec`). Filtra los módulos exclusivamente en
segundo plano sin puertos de escucha ni topología expuesta, aplica `spec.portOffset`
y sella los hooks del ciclo de vida para que los lectores de metadatos y los
propietarios de procesos ordinarios no puedan iniciar accidentalmente workers diferidos.

## Antipatrones {#anti-patterns}

- **Llamar a métodos mutantes a través del plano TCP público sin RBAC.**
  Los métodos de nivel operator modifican el estado de la aplicación — exponlos
  únicamente detrás de la autenticación adecuada.
- **Llamadas de larga duración sobre RPC.** Algunos métodos (despliegue,
  restauración de copias de seguridad) pueden tardar minutos — prefiere patrones
  fire-and-forget (iniciar la ejecución; consultar el estado periódicamente) en
  lugar de mantener una llamada RPC abierta durante mucho tiempo.
- **Enviar telemetría no autenticada al daemon.** Los workers gestionados
  retienen las entradas de replicación en su outbox. Supervisa la entrega a través
  del nodo registrado y sus recibos de persistencia.
- **Tratar `OmnitronSync` como una API pública.** Es fontanería interna entre
  daemons. Su estructura puede cambiar entre versiones sin previo aviso.

## Servicios de lanzamientos y auditoría {#release-and-audit-services}

`OmnitronRelease` proporciona `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` y
`deployments`. Los operadores pueden usar `previewTests` para inspeccionar una
selección de pruebas en la revisión de proyecto solicitada antes de iniciar una
compilación. La ejecución de compilaciones y el estado de los artefactos están
separados del historial de despliegues. Consulta
[Lanzamientos y verificación](./releases.md) para ver el flujo de trabajo.

`OmnitronAudit` expone `available` y `list`, ambos restringidos a administradores.
Comprueba la disponibilidad antes de interpretar un resultado vacío como prueba de
que no se realizó ninguna operación. El registro de auditoría guarda quién solicitó
cambios en el plano de control y sus resultados.

## Administración de consola y SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Consulta [Acceso a la consola](./access.md) para transacciones, auditoría y revocación.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Consulta [Espacio de trabajo SSH](./terminal.md) para propiedad, verificación de hosts y E/S binaria acotada. Ambos servicios están registrados en un maestro; no son APIs de gestión de usuarios de aplicaciones.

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

`OmnitronFileNode.invoke` se ejecuta en cada nodo y acepta el protocolo de archivos tipado v1 únicamente para pares de servicio del plano de control autenticados. Implementa acceso al SO, preparación privada (staging) y recibos de escritura duraderos. No es un proxy RPC de navegador o de aplicación. Consulta [Espacio de trabajo de archivos](./files.md).


Las operaciones de detención, reanudación, enrutamiento y traspaso del destinatario en `OmnitronProject` aceptan únicamente una credencial de máquina autenticada.
`stopStack` y `resumeInstalledStack` las coordinan en nombre de un operador.
Los nodos verifican la propiedad y la admisión antes de aplicar un efecto. Sus recibos
duraderos quedan disponibles para el controlador tras una interrupción del transporte.

`OmnitronProject` también coordina migraciones aditivas revisadas de PostgreSQL
a través de seis métodos (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), delegando el fencing de
escritores y la persistencia duradera de resultados al servicio independiente de
socket Unix local `OmnitronPreservedDataOwner` del destinatario (`serveMigrationDataOwner`
desde `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` expone adicionalmente
`markNotificationsRead` (e `inboxFor` en `notifications`) junto con
`OmnitronAlerts.markNotificationsRead` para sincronizar los recibos de lectura de
bandejas de entrada privadas a través de Netron (`daemon.inbox_changed`). Las mutaciones
de contenedores en `OmnitronInfra` aceptan `ManagedContainerTarget` (`expectedContainerId`)
de modo que una acción obsoleta no pueda actuar sobre un contenedor recreado. Consulta
[Migraciones aditivas revisadas de PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

## Véase también {#see-also}

- [Daemon](./daemon.md) — el servicio `OmnitronDaemon` + el modelo de autenticación
- [Arquitectura](./architecture.md) — dónde viven estos servicios
- [CLI](./cli.md) — la mayoría de los comandos mapean directamente a un método de aquí
- [Consola](./console.md) — la aplicación web usa los mismos servicios
