---
sidebar_position: 6
id: "es/omnitron/services-reference"
slug: "/es/docs/omnitron/services-reference"
title: "Referencia de servicios"
description: "Cada servicio RPC expuesto por el daemon: nombres, métodos y roles."
locale: "es"
canonicalId: "omnitron/services-reference"
canonicalSha256: "a162dfba300fcc2b"
---

# Referencia de servicios {#services-reference}

Consulta a continuación el identificador de servicio y el recuento de métodos públicos del [código fuente indexado](../reference/api-index.mdx). Los roles, las restricciones de transporte y los módulos habilitados determinan qué llamadas puede realizar un cliente. Un administrador local y un par inscrito utilizan servicios diferentes para revisar una transferencia de flujo. [Autenticación del daemon](./daemon.md#auth-flow)

Vuelve a verificar esta página desde la raíz del repositorio del sitio web, reemplazando la ruta de ejemplo
por tu copia de trabajo del código fuente de Omni obtenida por separado:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

La comprobación lee cada clase de servicio y sus propios métodos `@Public` desde el daemon y el servicio de salud importado de Titan, y luego los compara con la tabla. Consulta las
[instrucciones de obtención del código fuente](../community/contributing.md#work-on-the-documentation).

## Índice rápido {#quick-index}

| Archivo | Id. de servicio (Netron) | Métodos | Control de acceso por rol (típico) |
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
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (suscribirse, cancelar suscripción, estadísticas) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Lecturas de viewer y cambios de inventario de operator |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Los operadores previsualizan grafos y envían propuestas de sala. Los administradores gestionan activaciones, entregas y confirmaciones de lectura. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | El administrador prepara, invita, revoca, entrega y verifica la confirmación de recepción del controlador receptor. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Identidad de servicio inscrita y admisión de transferencia para el sondeo y la confirmación de recepción del par. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Inventario de viewer, control de contenedores de operator, acciones restringidas de host y puerta de enlace |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer para consultas de registros y estadísticas, `service_role` para `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Inventario de viewer, operaciones de paquetes de operator, reparación, simulacros y transiciones del sistema de admin |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Cada operación comprueba su identidad inscrita, firma o prueba específica de la ceremonia. [Recuperación de propietario](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + sesión humana activa / CLI local de confianza |
| `project.rpc-service.ts` | `OmnitronProject` | 88 | Lecturas y revisiones de viewer, inicios/detenciones de operator; el administrador gestiona registros, recargas locales de puerta de enlace, migraciones aditivas de PostgreSQL revisadas y protocolo de destinatario de credenciales de máquina |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventario de viewer, vista previa de pruebas de operator, registros, compilación y atestación; depuración y anulaciones de admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrador de instancia a través del socket Unix local privado. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Acciones de sala de operator, herramientas con alcance de turno y adaptadores conectados localmente. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Lecturas del plano de control, reparación restringida y operaciones de simulacro solo para máquinas |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (lectura); operator/admin (ingesta) |

La participación en el clúster se expone en controladores, workers y daemons independientes:

| Archivo | Id. de servicio (Netron) | Métodos | Control de acceso por rol |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | lecturas autenticadas y renuncia del administrador |

Además del supervisor principal:

| Archivo | Id. de servicio | Métodos | Control de acceso por rol |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | mixto — consulta [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

El daemon expone su fachada de métricas protegida por roles e importa el servicio de salud de Titan:

| Archivo | Id. de servicio | Métodos | Control de acceso por rol |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Lecturas de viewer/plano de control (incluido `getStorageStatus`); `flush` de operator/plano de control; `cleanup` y `evictApp` de admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` y `ready` públicos; 5 métodos detallados requieren acceso de lectura del plano de control |

`OmnitronMetrics` requiere autorización para cada método. Usa `omnitron doctor` para comprobar qué métodos de diagnóstico expone un daemon concreto a una conexión no autenticada. Informa de la exposición observada como `auth.anonymous-surface`.

## Convención de nombres {#naming-convention}

La mayoría de los identificadores de servicio usan la forma PascalCase `Omnitron<Subsystem>` sin
sufijo de versión. `Health@1.0.0` es la excepción, y no va a
renombrarse: el identificador es la propia forma versionada de Netron, declarada por
`@omnitron-dev/titan-health` para cada aplicación que importa el
módulo, por lo que no corresponde a Omnitron cambiarlo. Consúltalo con el sufijo
incluido.

## Qué enumera `availableServices` {#what-availableservices-lists}

Cuando falla un `query_interface`, el daemon registra los identificadores que sí tiene.
Esa lista es un **superconjunto** de esta página: las aplicaciones gestionadas registran
sus propios servicios en el mismo registro de Netron. Una aplicación puede
registrar `TransformWorker` junto con los servicios propios del daemon.
Que un nombre aparezca en esa lista no es prueba de que sea un servicio del daemon, y su ausencia
en esta página no es prueba de una omisión.

Consulta los servicios mediante el mecanismo de interfaz estándar de Netron:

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

Cada subsección enumera los métodos a los que puedes llamar directamente. Para consultar los tipos completos
de parámetros y retorno, consulta `src/services/<name>.rpc-service.ts`
y los tipos de `src/shared/dto/` que importa.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Reglas de alerta y entrega para umbrales definidos por el operador (la métrica
supera un valor, la aplicación se bloqueó N veces, etc.).

| Método | Efecto |
| ------ | ------ |
| `getRules()` | Todas las reglas de alerta |
| `createRule(...)` | Definir una nueva regla |
| `updateRule({id, expectedRevision?, ...})` | Modificar parcialmente una regla (`expectedRevision` opcional protege frente a ediciones concurrentes) |
| `deleteRule({id, expectedRevision?})` | Eliminar una regla (`AlertRuleTarget` con `expectedRevision` opcional) |
| `getEvents({ruleId?, status?, limit?})` | Eventos de alertas disparadas |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Marcar como reconocida |
| `getActiveAlerts({limit?, inboxFor?})` | Alertas activas actualmente sin resolver (pasa `inboxFor` para proyectar el estado de lectura por usuario) |
| `markNotificationsRead({inboxFor, ids})` | Persistir confirmaciones de lectura de la bandeja de entrada de alertas por usuario (`viewer`+) |
| `getSummary()` | Recuentos agregados (abiertas / reconocidas / resueltas) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Autenticación de usuarios, gestión de sesiones y emisión de JWT.

| Método | Efecto |
| ------ | ------ |
| `signIn(credentials)` | Iniciar una sesión; devuelve el JWT y el identificador de sesión |
| `validateToken({token})` | Verificar un JWT; devuelve los claims |
| `validateSession({sessionId})` | Verificar un identificador de sesión |
| `refreshSession({sessionId})` | Renovar la expiración de la sesión |
| `signOut({sessionId})` | Cerrar la sesión |
| `getActiveSessions()` | Listar las propias sesiones activas del llamante |
| `changePassword({oldPassword, newPassword})` | Cambio de contraseña de autoservicio |

`signIn`, `validateToken`, `validateSession`, `refreshSession` y
`signOut` son todos `allowAnonymous` (el identificador de sesión o token es la
credencial). `getActiveSessions` y `changePassword` son
`@Public({ auth: true })`: cualquier llamante autenticado que opere sobre
su propia identidad (no restringido a admin).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Copias de seguridad, restauración y programación de bases de datos.

| Método | Efecto |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Copia de seguridad puntual de una base de datos |
| `createArtifactBackup({project, stack, kind, bucket?})` | Capturar `storage-objects` (bucket explícito) o `tor-keys` de un stack |
| `createAllBackups(...)` | Hacer copia de seguridad de todas las bases de datos registradas |
| `createFullBackup(...)` | Copia de seguridad completa incluyendo el estado ajeno a la base de datos |
| `listBackups({database?})` | Listar las copias de seguridad disponibles |
| `restoreBackup({backupId, operationId?})` | Restaurar desde una copia de seguridad |
| `deleteBackup({backupId})` | Eliminar un archivo de copia de seguridad |
| `setSchedule({database, cron})` | Configurar copias de seguridad recurrentes |
| `getSchedule({database})` | Leer la programación actual |
| `listSchedules()` | Todas las programaciones configuradas |
| `getBackupStatus()` | Presupuesto efectivo de transferencia de bases de datos, resultados de programación, próximas ejecuciones y cobertura de stacks |
| `removeSchedule({database})` | Eliminar una programación |
| `listOperations()` | Comprobantes pendientes de copia de seguridad y restauración, incluidas las copias desconocidas revisadas |
| `getOperation({id})` | Leer un comprobante de operación retenido, o `null` cuando no existe |
| `cancelOperation({id, revision})` | Solicitar la cancelación de la revisión exacta de operación revisada |
| `reconcileOperation({id, revision})` | Inspeccionar la evidencia de ejecución retenida tras perder la titularidad del backend; nunca volver a reproducir el efecto |
| `acknowledgeUnknownBackup({id, revision, reason})` | Registrar la decisión de un administrador de permitir una nueva copia de seguridad conservando el resultado desconocido y la restricción de restauración; disponible desde 0.4.13 |

Controlado por los comandos `omnitron backup`. Las lecturas (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) requieren
`viewer`; toda mutación requiere `admin`.

Un identificador de operación identifica un intento;
reutilizarlo no vuelve a ejecutar la copia de seguridad ni la restauración. Lee el último comprobante
antes de la cancelación o reconciliación: una revisión modificada es rechazada. La cancelación
puede devolver `cancelling` o `unknown` mientras la finalización no esté confirmada, y no
deshace las escrituras en la base de datos ya aplicadas por una restauración. La reconciliación observa el
recurso de ejecución registrado; no puede inferir el éxito a partir de un proceso ausente ni
volver a reproducir una operación no confirmada. La revisión administrativa registra al actor autenticado
y la revisión exacta; no certifica un archivo ni detiene a un ejecutor. Consulta
[revisión de copias de seguridad desconocidas](./cli.md#backup-unknown-review) para la admisión en línea o sin conexión
y el requisito de tiempo de ejecución compatible.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Acceso de compatibilidad a registros heredados de operaciones por aplicación.

| Método | Efecto |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Rechaza la operación: utiliza el flujo de trabajo de despliegue de release/stack |
| `rollback({app, deployedBy?})` | Rechaza antes de realizar cualquier mutación; selecciona la release anterior mediante el flujo de trabajo del stack |
| `getHistory({app?, limit?})` | Registros heredados de operaciones conservados; las etiquetas no constituyen evidencia de artefactos |
| `listDeployableApps()` | Lista vacía: no hay ningún ejecutor de artefactos por aplicación instalado |

Las etiquetas históricas de estrategia se conservan como solicitudes registradas, no como evidencia de un despliegue implementado.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Descubrimiento de destinos gestionados por Omnitron en Docker y SSH.

| Método | Efecto |
| ------ | ------ |
| `discoverContainers()` | Escanear Docker local |
| `discoverNodes({hosts})` | Escanear los hosts indicados por SSH |
| `scanAll()` | Escaneo combinado |

Utilizado por `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Bus de eventos entre procesos sobre Netron. La aplicación web se suscribe aquí para
recibir actualizaciones de interfaz en tiempo real.

| Método | Efecto |
| ------ | ------ |
| `subscribe({channels, ...})` | Registrar un suscriptor; devuelve `subscriberId` |
| `unsubscribe()` | Cancelar la suscripción perteneciente a la conexión que realiza la llamada |
| `getStats()` | Recuento de suscriptores |

Los tres métodos admiten visualizadores. La publicación es interna al daemon.

Las constantes tipadas de canal y las cargas útiles de eventos se exportan desde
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

Operaciones de flota entre nodos: registrar nodos, drenar, asignar roles.

| Método | Efecto |
| ------ | ------ |
| `listNodes()` | Todos los nodos registrados |
| `getNode({nodeId})` | Inspeccionar un nodo |
| `getSummary()` | Salud y recuentos agregados |
| `registerNode(registration)` | Añadir un nodo a la flota |
| `removeNode({nodeId})` | Eliminar |
| `setRole({nodeId, role})` | Promover / degradar un nodo |
| `drainNode({nodeId})` | Drenar cargas de trabajo de un nodo |

Las lecturas (`listNodes`, `getNode`, `getSummary`) requieren `viewer`;
las mutaciones (`registerNode`, `removeNode`, `setRole`, `drainNode`)
requieren `operator`. El planificador registra la actividad local frente a su propio registro.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Sondas de salud activas: ejecuta comprobaciones HTTP / TCP / DB bajo demanda.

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
| `getState()` | Estado completo de la infraestructura (contenedores, entorno, redes) |
| `listContainers()` | Todos los contenedores gestionados |
| `getConnectionInfo({service})` | Host, puerto y credenciales resueltos para un servicio lógico |
| `getContainerLogs({container, tail?})` | Seguir las últimas líneas de los registros de un contenedor |
| `startContainer({container, expectedContainerId?})` | Iniciar un contenedor gestionado (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?})` | Detener un contenedor gestionado (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Eliminar un contenedor gestionado (`ManagedContainerTarget`) |
| `reviewStack` | Inspeccionar la infraestructura de un stack existente para su preservación sin reconciliarla |
| `provisionStack` / `inspectHostServices` | Reconciliar o inspeccionar la infraestructura en el host de ejecución |
| `observeHostStartup` | Consultar periódicamente unidades del host seleccionadas sin leer líneas de comandos, registros ni credenciales |
| `selectGatewayModule` | Verificar y seleccionar el módulo Lua revisado en un gateway conservado bajo la parada del destinatario |
| `configureHostIngress` / `getHostIngress` | Configurar la propiedad del ingress o leer el estado configurado u observado |
| `checkHostIngress` / `validateHostIngress` | Inspeccionar el cambio propuesto y validar los datos de entrada de publicación |
| `applyHostIngress` / `removeHostIngress` | Publicar o eliminar el ingress de un propietario con comprobaciones de generación |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Restaurar un propietario o revertir una toma de control utilizando la generación esperada |
| `recoverHostIngress` | Recuperar una publicación de ingress interrumpida |

Los visualizadores pueden leer el inventario y los registros. Iniciar, detener y eliminar contenedores
requiere un operador o administrador. Los detalles de conexión, el aprovisionamiento, la inspección
del host y la selección de gateway admiten operadores, administradores y máquinas
autenticadas. La configuración de ingress, la reversión de toma de control y la recuperación requieren `admin`
o `service_role`. Una credencial de servicio otorga únicamente los métodos que la admiten.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integración con Kubernetes.

| Método | Efecto |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Listar pods |
| `getPod({name, namespace?})` | Obtener un pod |
| `deletePod({name, namespace?})` | Eliminar un pod |
| `getPodLogs({name, namespace?, tail?})` | Obtener las últimas líneas de los registros |
| `listDeployments({namespace?})` | Listar deployments |
| `scaleDeployment({name, replicas, namespace?})` | Escalar |
| `restartDeployment({name, namespace?})` | Reinicio gradual (rolling restart) |
| `listServices({namespace?})` | Listar servicios |
| `execInPod({pod, command, namespace?})` | Ejecutar un comando en un pod |

Controlado por `omnitron k8s ...`. Todos los métodos requieren `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Consulta y streaming de registros.

| Método | Efecto |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtrar registros |
| `getLogStats()` | Tamaño de registros y estadísticas de rotación por aplicación |
| `getIngestionStats()` | Totales ingeridos/descartados y profundidad del búfer |
| `streamLogs({app?, level?, search?, tail?, since?})` | Últimas `tail` entradas, de la más antigua a la más reciente (por defecto 100) |
| `readLocalLaunchLogs({app, ...})` | Leer archivos locales de inicio stdout/stderr (`service_role`) |

`omnitron logs` llama a `queryLogs` o `streamLogs`. Ten en cuenta que
el filtro de texto completo es `search`, no `grep`, y que `streamLogs` es una
consulta puntual (poll): devuelve una página que termina en el momento actual y no mantiene
una suscripción abierta.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Usa `OmnitronNodes` para comprobar una máquina registrada, inspeccionar su historial de salud o gestionar su software. Consulta [Entrega y recuperación en Linux](./cluster.md#linux-system-delivery) para conocer el orden de las operaciones.

| Categoría de método | Métodos |
| ------------------- | ------- |
| Inventario | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Comprobaciones | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Historial | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Varios | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Daemon remoto | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Malla y telemetría | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Reparación histórica (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Operaciones de paquetes (bundles) | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Simulacro de entrega de alertas](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Recuperación de etapa pasiva | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Entrega y activación del sistema | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Actualizaciones | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Despliegue gestionado del backend | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Incluye la lógica de la barra de disponibilidad que usa la aplicación web para dibujar
las barras de disponibilidad verdes/amarillas/rojas.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Automatización con Xec y shell, compartida por Console, la CLI y el servidor MCP local. A partir de Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` y los IDs de ejecución estables generados por el llamador comparten un mismo contrato de ejecución durable. Todos los métodos requieren `admin`; la sesión humana se revalida en la frontera del servicio. Las mutaciones deben registrar una intención de auditoría antes de surtir efecto.

| Método | Efecto |
| ------ | ------ |
| `createPipeline(definition)` | Definir un pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Reemplazar condicionalmente la definición revisada, conservando su ID y su historial de ejecuciones |
| `getPipeline({id})` | Leer un pipeline, su revisión y su capacidad de actualización condicional |
| `listPipelines()` | Listar todas las definiciones registradas |
| `listWorkspace({project, stack?, limit?})` | Devolver las definiciones y los resúmenes históricos de ejecución para el espacio de trabajo seleccionado. Las definiciones usan sus destinos actuales y las ejecuciones usan los destinos registrados en el momento de la admisión. |
| `deletePipeline({id})` | Eliminar un pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Persistir una solicitud estable sin ejecutarla |
| `startRun({runId, expectedDigest, params?})` | Reclamar la solicitud revisada una sola vez o recuperar su recibo existente |
| `resumeRun({runId, expectedDigest, params?})` | Continuar desde el punto de control revisado, preservando el trabajo completado y bloqueando efectos inciertos |
| `reconcileRun({runId})` | Inspeccionar recibos de lanzamiento remotos sin despacho, conservando la convergencia de destino o un resultado desconocido |
| `executePipeline({runId, id, expectedRevision, params?})` | Preparar e iniciar mediante el mismo contrato de ID de ejecución estable |
| `cancelRun({runId})` | Solicitar la cancelación y esperar la ejecución en propiedad |
| `getRunStatus({runId})` | Una ejecución con salida acotada por paso y diagnósticos |
| `listRuns({pipelineId?, limit?})` | Resúmenes históricos acotados; excluye la salida de los pasos y los parámetros |
| `inspectPhysicalRestore({project, stack, ...})` | Inspeccionar un ensayo de restauración física de PostgreSQL y su evidencia registrada |

Consulta [Automatización con Xec](./automation.md) para conocer los límites de ejecución, la revisión de revisiones, la cancelación y la recuperación ante fallos. Un paso `kind: "release"` incluye un `PipelineReleaseTarget`: proyecto registrado, stack, aplicación, identidad del artefacto productor y punto de entrada compilado relativo al paquete. El propietario residente verificado proporciona el ejecutable. Los registros `PipelineReleaseExecution` por intento mantienen la evidencia observada de instalación y propietario separada de la definición guardada. Consulta [pasos de release fijados](./automation.md#execute-a-pinned-release). Un proceso hijo no es un entorno aislado (sandbox) para código de agente no confiable.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` es exclusivo de administradores: captura declaraciones de arranque en procesos secundarios acotados y persiste la última instantánea exitosa. Devuelve `refreshed` y `failures` por aplicación, conservando los metadatos anteriores en caso de fallo. Para el rol viewer, `getTopology` y `getTopologyWorkspace` informan el origen de la declaración, la hora de captura y las advertencias de cobertura sin importar código de arranque. Consulta [cobertura de declaraciones](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` es una operación explícita del rol viewer. Compara los hashes y recuentos de bytes de los archivos conservados con el catálogo de versiones, informa los puntos de entrada instalados modificados y los metadatos de compilación del framework, y nunca crea recibos de lanzamiento. Su contraparte de nodo, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, acepta claves canónicas de inventario de propietarios y admite lectores humanos además de identidades de servicio de clúster autenticadas. Ambas son de solo lectura, acotadas y están ausentes del sondeo de estado. Consulta [evidencia de versión](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` es una operación del rol viewer. Devuelve comprobaciones de requisitos previos con marca de tiempo, cambios planificados y cobertura explícita no verificada sin aprovisionar ni importar los bootstraps de aplicación. Los nombres de configuración importados se resuelven al mismo ámbito de ejecución que Start; el informe conserva los nombres públicos del proyecto y de la pila. Los lectores concurrentes comparten una inspección en curso. Consulta [preparación antes del inicio](./console.md#stacks).

El registro de proyectos y pilas expone comprobaciones de versión, operaciones de cuentas, propiedad de infraestructura y recibos de ciclo de vida por nodo.

| Categoría de método | Métodos |
| ------------------- | ------- |
| Proyectos | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Aplicaciones de proyecto y topología | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Espacio de trabajo de destino | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Inventario de pilas | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Ciclo de vida | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Propiedad de infraestructura | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Configuración de host | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Cuentas de pila | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Detención y reanudación de destinatario | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Enrutamiento y traspaso de destinatario | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Ubicación | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Preparación de versiones | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migración y recuperación | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Despliegue | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
es exclusivo de administradores. Sin `review`, previsualiza una recarga local del gateway del árbol de trabajo
para un único cambio de `lua/*.lua` entre dos commits de Git distintos de 40 caracteres
frente al checkout montado y al contenedor preservado (`operation: 'reload'` o
`'adopt'`). Pasar `retainedStop` (el UUID v4 en minúsculas de la detención
`--keep-infrastructure` completada actual en una pila local deshabilitada) revisa un
gateway de checkout en frío sin lanzar aplicaciones (`savedStart: null`,
`launch: 'separate-review-required'`). Pasar el resumen `review` SHA-256 de 64 caracteres
devuelto aplica esa transición exacta y audita
`project.infrastructure.reload-gateway` (incluido `retainedStop` cuando está presente)
sin registrar rutas locales, contenidos de archivos ni observaciones del worker.

`reviewGatewayPreparation` y `retryPublishedApplications` (ambos exclusivos de administradores)
coordinan la recuperación revisada después de un rechazo de carga directa al gateway.
`reviewGatewayPreparation` verifica ambos árboles de aplicaciones instalados, el selector
directo, la generación en servicio y la evidencia de rechazo bajo un arrendamiento de host, devolviendo
`{ gatewayReview }`. Pasar `gatewayReview` a `retryPublishedApplications`
realiza un único reintento solo estático sin reinstalar aplicaciones, cambiar
el selector ni recargar el gateway.

`updateProject({ name, path })` cambia la ubicación registrada mientras conserva el
nombre del proyecto, el historial de registro, la configuración de pilas habilitadas y el espacio de nombres del espacio de trabajo.
El nombre base del directorio no es una solicitud de cambio de nombre. Detén las pilas en ejecución o iniciándose antes de
mover un proyecto a otro directorio de versión. La configuración se recarga desde la
nueva ruta en el próximo inicio. Una ruta rechazada deja el registro sin cambios.
Usa un directorio de versión inmutable para las actualizaciones; un enlace simbólico mutable `current` puede,
de lo contrario, hacer que las definiciones de procesos y las identidades de paquetes instalados discrepen.

Roles: todas las lecturas (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) requieren
`viewer`; `startStack`, `stopStack` y `resumeInstalledStack` requieren `operator`; el CRUD de proyectos
(`addProject`, `updateProject`, `removeProject`) y el CRUD de pilas
(`createStack`, `deleteStack`) requieren `admin`. Las mutaciones de destino (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) también requieren `admin`. Persisten la intención de destino,
no la configuración de despliegue ejecutable. Consulta el [contrato del espacio de trabajo](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` y
`stopStack({ project, stack, review?, keepInfrastructure? })` comparten el mismo modo
booleano estricto. Si se omite o es `false`, elimina los contenedores de la pila después de que las aplicaciones
se detengan; `true` los conserva junto con su propiedad. Las cadenas, los números y `null` no son
válidos. El modo forma parte del resumen de revisión, del plan de nodo y del permiso de clúster
firmado; cambiarlo invalida la revisión. Un recibo de retención confirmado registra
`keepInfrastructure: true`, `keptContainers` y una lista `removedContainers` vacía.
El campo público `stopOperation.keepInfrastructure` conserva el modo seleccionado entre recargas
de página y del backend. La retención preserva la selección de versión, pero deshabilita el inicio automático
de aplicaciones, al igual que una detención completa. No añade una ruta de ejecución
exclusiva para administradores ni otorga permiso de mutación a un rol viewer.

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

Siempre restringido por el rol `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Sincronización de estado entre daemons (de servicio a servicio, utilizada en
modo clúster).

| Método | Efecto |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Extraer datos de sincronización pendientes |
| `issueAlertDrill()` | Encolar un incidente de prueba marcado en el worker para el controlador autenticado |
| `inspectAlertDrill(ticket)` | Leer la evidencia del worker para el ticket original. Ambos métodos de simulacro requieren `service_role`. |
| `ackDrained({ids})` | Confirmar lo que el llamador ha tomado de forma duradera |
| `getSyncStatus()` | Estado de sincronización actual |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Leer una página acotada de métricas históricas retenidas; identidad de administrador o servicio |
| `acknowledgeReconciliation({proofs})` | Liquidar evidencia retenida contra pruebas de base de datos vinculadas a la carga útil (solo identidad de servicio) |

`drainBuffer` y `readUnverifiedMetrics` aceptan administradores y máquinas autenticadas. Solo `service_role` puede confirmar un lote drenado o liquidar evidencia histórica. Los administradores inspeccionan y reparan registros mediante `OmnitronNodes.reconcileNodeMetrics` en el controlador. La inspección es el comportamiento predeterminado. Pasa `restore: true` para reparar. El controlador vincula cada lote a su conexión de nodo autenticada. Todos los roles de lectura de Console y la máquina autenticada pueden llamar a `getSyncStatus`.

La replicación en producción utiliza la conexión de malla autenticada del maestro para extraer
lotes de `drainBuffer` de cada esclavo. El maestro ingiere un lote antes de llamar a
`ackDrained`; las entradas pendientes permanecen disponibles para reintentos hasta que se confirmen.
Las entradas rechazadas permanecen pendientes. Las entradas descartadas permanentemente se registran como
errores y se confirman explícitamente.

Inspecciona las entradas pendientes, la última
confirmación, la accesibilidad de los nodos y los registros de malla al diagnosticar la replicación.
Una lectura no disponible es un estado desconocido, no una cola pendiente vacía.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inventario del host.

| Método | Efecto |
| ------ | ------ |
| `getSnapshot({ fresh? }?)` | CPU, memoria, montajes, interfaces externas, contenedores y daemon en ejecución del host. Una lectura en fresco espera a una recopilación compartida cuando la instantánea en caché ha envejecido. |

La aplicación web usa esto para la tarjeta de información del host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Método | Rol | Efecto |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Estadísticas de retransmisión para lectores autorizados y pares de máquina en el maestro |
| `previewReset({ scope })` | `admin` | Previsualizar los tamaños de las tablas afectadas (`TelemetryResetPreview`) y emitir un UUID de revisión de un solo uso válido por 2 minutos |
| `resetHistory({ scope, review })` | `admin` | Verificar la revisión vinculada, truncar las tablas seleccionadas y confirmar el recibo de auditoría `telemetry.reset` en una sola transacción (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Consultar el `TelemetryResetResult` confirmado (o `null`) tras una respuesta de confirmación perdida |

Los workers utilizan el protocolo autenticado `OmnitronSync` para la replicación de
registros y métricas; un controlador acusa recibo de los datos confirmados (consulta
[evidencia de replicación](./cluster.md)).

Las operaciones de restablecimiento requieren un controlador PostgreSQL con el almacenamiento de auditoría habilitado
(los workers/esclavos y los daemons basados únicamente en SQLite las rechazan). Cada revisión está vinculada al
`userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) e
identidad de base de datos/tabla (`oid` y `pg_relation_filenode`) del llamador, caduca tras 120
segundos y se consume antes de que comience la ejecución en la base de datos.

Los DTO compartidos y los protectores de tipo en tiempo de ejecución se exportan desde
`@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`,
`TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`,
`TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`,
`isTelemetryReview`, `isTelemetryResetPreview` e `isTelemetryResetResult`.
Consulta [`omnitron telemetry reset`](./cli.md#telemetry-reset) y
[Restablecimiento del historial de telemetría](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Los controladores, workers y daemons independientes informan sobre su participación. Un controlador inscrito informa además sobre su concesión (*lease*) de PostgreSQL.

| Método | Efecto |
| --- | --- |
| `getClusterState()` | Autoridad, motivo, época durable, frescura de la concesión (*lease*), líder observado y recuento de pares |
| `stepDown()` | Degradar localmente y liberar la época de este controlador |
| `isLeader()` | Si este nodo mantiene una concesión (*lease*) fresca confirmada |

Todas las lecturas requieren viewer/operator/admin o una identidad de servicio del plano de control.
La degradación requiere un administrador. Se han eliminado los antiguos
métodos anónimos de votación y latido (*heartbeat*). La observación de una concesión (*lease*) no
constituye una barrera (*fence*) para efectos remotos; consulta [coordinación del clúster](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Ingesta y consulta de trazas distribuidas.

| Método | Efecto |
| ------ | ------ |
| `ingestSpan(span)` | Enviar un único span |
| `ingestBatch({spans})` | Enviar varios |
| `getTrace({traceId})` | Una traza |
| `queryTraces(filter)` | Filtrar por servicio / duración / estado / rango de tiempo |
| `getServiceMap()` | Topología derivada de llamadas entre servicios |

## Resumen de roles de autenticación {#auth-role-recap}

| Rol         | Miembros                           | Capacidad típica |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Inspección de solo lectura |
| `operator`  | `operator`, `admin`                | Ciclo de vida + escalado |
| `admin`     | Solo `admin`                       | Ejecución arbitraria, automatización, SSH, apagado, secretos, cambios de rol |
| anónimo     | cualquiera con acceso al socket    | `ping` y endpoints públicos de inicio de sesión/sesión |

Los métodos en un mismo servicio pueden variar en rol:
- `OmnitronAuth.signIn` es anónimo;
  `OmnitronAuth.getActiveSessions` requiere cualquier llamador autenticado
  (`@Public({ auth: true })`), operando sobre la propia identidad del llamador
  — no está restringido a administradores.
- `OmnitronProject.listProjects` es `viewer`;
  `OmnitronProject.startStack` es `operator`; `OmnitronProject.deleteStack`
  es `admin`.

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

Cuando un artefacto de arranque sellado debe aceptar solicitudes en un desplazamiento de puerto (*port offset*)
mientras difiere las tareas en segundo plano con efectos secundarios hasta su verificación explícita,
exporta su definición con `defineRequestOnly(input, spec)` desde
`@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Filtra
los módulos exclusivamente en segundo plano sin puertos de escucha ni topología expuesta,
aplica `spec.portOffset` y sella los hooks del ciclo de vida para que los lectores de metadatos y los
propietarios de procesos ordinarios no puedan iniciar accidentalmente workers diferidos.

## Antipatrones {#anti-patterns}

- **Llamar a métodos mutantes a través del plano TCP público sin
  RBAC.** Los métodos de nivel `operator` cambian el estado de la aplicación; exponlos únicamente
  detrás de una autenticación adecuada.
- **Llamadas de larga duración en RPC.** Algunos métodos (despliegue, restauración de copias de seguridad)
  pueden ejecutarse durante minutos; prefiere patrones *fire-and-forget*
  (iniciar la ejecución; consultar el estado) frente a una llamada RPC mantenida abierta durante mucho tiempo.
- **Enviar telemetría no autenticada al daemon.** Los workers gestionados conservan las entradas de replicación en su *outbox*. Supervisa la entrega a través del nodo registrado y sus recibos de persistencia.
- **Tratar `OmnitronSync` como una API pública.** Es infraestructura interna entre
  daemons. Su forma puede cambiar entre versiones sin previo
  aviso.

## Servicios de lanzamiento y auditoría {#release-and-audit-services}

`OmnitronRelease` proporciona `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` y
`deployments`. Los operadores pueden usar `previewTests` para inspeccionar una selección de pruebas en la
revisión de proyecto solicitada antes de iniciar una compilación. La ejecución de la compilación y el estado de los artefactos son independientes del historial de despliegues.
Consulta [Lanzamientos y verificación](./releases.md) para ver el flujo de trabajo.

`OmnitronAudit` expone `available` y `list`, ambos restringidos a administradores.
Comprueba la disponibilidad antes de interpretar un resultado vacío como prueba de que no se realizó ninguna
operación. El registro de auditoría documenta quién solicitó cambios en el plano de control
y sus resultados.

## Administración de Console y SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Consulta [Acceso a Console](./access.md) para transacciones, auditoría y revocación.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Consulta [Espacio de trabajo SSH](./terminal.md) para propiedad, verificación de hosts y E/S binaria acotada. Ambos servicios están registrados en un maestro; no son API de gestión de usuarios de aplicación.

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

| Archivo | ID de servicio | Métodos | Restricción de rol |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + sesión humana activa / CLI local de confianza |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | identidad de servicio de malla autenticada |

`OmnitronFiles` es la API de administrador exclusiva del maestro: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Cada llamada revalida la autoridad humana; las mutaciones y lecturas de contenido requieren intención de auditoría.

`OmnitronFileNode.invoke` se ejecuta en cada nodo y acepta el protocolo de archivos tipado v1 únicamente para pares de servicio del plano de control autenticados. Implementa acceso al sistema operativo, preparación privada (*staging*) y recibos de escritura durables. No es un proxy RPC de navegador o aplicación. Consulta [Espacio de trabajo de archivos](./files.md).


Las operaciones de detención, reanudación, enrutamiento y traspaso del destinatario en `OmnitronProject` aceptan únicamente una credencial de máquina autenticada.
`stopStack` y `resumeInstalledStack` las coordinan en nombre de un operador.
Los nodos verifican la propiedad y la admisión antes de aplicar un efecto. Sus recibos
durables están disponibles para el controlador tras una interrupción de transporte.

`OmnitronProject` también coordina migraciones aditivas revisadas de PostgreSQL
mediante seis métodos (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), delegando el cercado de escritores (*writer fencing*)
y la persistencia de resultados durables al servicio independiente en socket Unix local
`OmnitronPreservedDataOwner` del destinatario (`serveMigrationDataOwner`
desde `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` expone además
`markNotificationsRead` (y `inboxFor` en `notifications`) junto con
`OmnitronAlerts.markNotificationsRead` para sincronizar recibos de lectura de bandeja de entrada privada
sobre Netron (`daemon.inbox_changed`). Las mutaciones de contenedores en
`OmnitronInfra` aceptan `ManagedContainerTarget` (`expectedContainerId`) para que una
acción obsoleta no pueda actuar sobre un contenedor recreado. Consulta
[Migraciones aditivas revisadas de PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

## Véase también {#see-also}

- [Daemon](./daemon.md) — el servicio `OmnitronDaemon` + modelo de autenticación
- [Arquitectura](./architecture.md) — dónde residen estos servicios
- [CLI](./cli.md) — la mayoría de los comandos corresponden directamente a un método aquí
- [Console](./console.md) — la aplicación web utiliza los mismos servicios
