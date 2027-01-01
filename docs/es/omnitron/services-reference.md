---
sidebar_position: 6
id: "es/omnitron/services-reference"
slug: "/es/docs/omnitron/services-reference"
title: "Referencia de servicios"
description: "Todos los servicios RPC expuestos por el daemon — nombres, métodos y roles."
locale: "es"
canonicalId: "omnitron/services-reference"
canonicalSha256: "bca68d059464b655"
---

# Referencia de servicios {#services-reference}

Consulte a continuación el identificador de servicio y el recuento de métodos públicos del [código fuente indexado](../reference/api-index.mdx). Los roles, las restricciones de transporte y los módulos habilitados determinan qué llamadas puede realizar un cliente. Un administrador local y un par inscrito utilizan servicios diferentes para revisar una transferencia de flujo. [Autenticación del daemon](./daemon.md#auth-flow)

Vuelva a comprobar esta página desde la raíz del repositorio del sitio web, reemplazando la ruta de ejemplo
con su copia de trabajo del código fuente de Omni obtenida por separado:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

La comprobación lee cada clase de servicio y sus propios métodos `@Public` del daemon y del servicio de estado importado de Titan, y luego los compara con la tabla. Consulte las
[instrucciones de obtención del código fuente](../community/contributing.md#work-on-the-documentation).

## Índice rápido {#quick-index}

| Archivo | ID de servicio (Netron) | Métodos | Control de acceso por rol (típico) |
| ------- | ----------------------- | ------- | ---------------------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | lectura del plano de control (estado); administrador Unix local (dirección de control y publicación de Console) |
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
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | El administrador prepara, invita, revoca, entrega y verifica el acuse de recibo del controlador receptor. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Identidad de servicio inscrita y admisión de transferencia para sondeo y acuse de recibo entre pares. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | lector |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Inventario y observaciones de almacenamiento de lector, control de contenedores de operador, admisión de almacenamiento del plano de control, acciones restringidas de host y puerta de enlace |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | administrador |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | lector para consultas de registros y estadísticas, `service_role` para `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 49 | Inventario de lector, operaciones de paquetes de operador, reparación, simulacros y transiciones del sistema de administrador |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Cada operación verifica su identidad inscrita, firma o prueba específica de la ceremonia. [Recuperación de propietario](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | administrador + sesión humana activa / CLI local de confianza |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Lecturas y revisiones de lector, inicios/detenciones de operador, el administrador gestiona registros, recargas de puerta de enlace local, migraciones de versiones preparadas, migraciones aditivas de PostgreSQL revisadas y protocolo de destinatario de credenciales de máquina |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventario de lector, vista previa de pruebas de operador, registros, compilación y atestación, depuración y anulaciones de administrador |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrador de instancia sobre el socket Unix local privado. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Acciones de sala de operador, herramientas de ámbito de turno y adaptadores conectados localmente. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | administrador |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Lecturas del plano de control, reparación restringida y operaciones de simulacro exclusivas de máquina |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | lector |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | lector (lectura); operador/administrador (ingesta) |

La participación en el clúster se expone en controladores, workers y daemons independientes:

| Archivo | ID de servicio (Netron) | Métodos | Control de acceso por rol |
| ------- | ----------------------- | ------- | ------------------------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | lecturas autenticadas y renuncia de administrador |

Además del supervisor principal:

| Archivo | ID de servicio | Métodos | Control de acceso por rol |
| ------- | -------------- | ------- | ------------------------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | mixto — consulte [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

El daemon expone su fachada de métricas protegida por roles e importa el servicio de estado de Titan:

| Archivo | ID de servicio | Métodos | Control de acceso por rol |
| ------- | -------------- | ------- | ------------------------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Lecturas de lector/plano de control (incluido `getStorageStatus`); `flush` de operador/plano de control; `cleanup` y `evictApp` de administrador |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` y `ready` públicos, 5 métodos detallados requieren acceso de lectura del plano de control |

`OmnitronMetrics` requiere autorización para cada método. Use `omnitron doctor` para comprobar qué métodos de diagnóstico expone un daemon en particular a una conexión no autenticada. Informa la exposición observada como `auth.anonymous-surface`.

## Convención de nomenclatura {#naming-convention}

La mayoría de los identificadores de servicio utilizan el formato PascalCase `Omnitron<Subsystem>` sin
sufijo de versión. `Health@1.0.0` es la excepción y no se va a
renombrar: el identificador es la forma versionada propia de Netron, declarada por
`@omnitron-dev/titan-health` para cada aplicación que importa el
módulo, por lo que no le corresponde a omnitron cambiarlo. Consúltelo con el sufijo
incluido.

## Qué enumera `availableServices` {#what-availableservices-lists}

Cuando falla una llamada `query_interface`, el daemon registra los identificadores que sí tiene.
Esa lista es un **superconjunto** de esta página: las aplicaciones gestionadas registran
sus propios servicios en el mismo registro de Netron. Una aplicación puede
registrar `TransformWorker` junto con los servicios propios del daemon.
Que un nombre aparezca en esa lista no es prueba de que sea un servicio del daemon, y su ausencia
en esta página no indica una omisión.

Consulte los servicios mediante el mecanismo de interfaz estándar de Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

La CLI y la aplicación web hacen exactamente esto internamente. Las interfaces
de cliente tipadas se publican desde la subruta `@omnitron-dev/omnitron/dto/services`
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); los demás servicios se pueden consultar
sin tipado mediante `queryInterface(serviceId)`.

## Resumen por servicio {#per-service-summary}

Cada subsección enumera los métodos que puede invocar directamente. Para consultar
los tipos completos de parámetros y retorno, consulte `src/services/<name>.rpc-service.ts`
y los tipos de `src/shared/dto/` que importa.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Reglas de alerta y entrega para umbrales definidos por el operador (una métrica
supera un valor, una aplicación falló N veces, etc.).

| Método | Efecto |
| ------ | ------ |
| `getRules()` | Todas las reglas de alerta |
| `createRule(...)` | Define una nueva regla |
| `updateRule({id, expectedRevision?, ...})` | Modifica parcialmente una regla (`expectedRevision` opcional protege contra ediciones concurrentes) |
| `deleteRule({id, expectedRevision?})` | Elimina una regla (`AlertRuleTarget` con `expectedRevision` opcional) |
| `getEvents({ruleId?, status?, limit?})` | Eventos de alertas disparadas |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Marca como confirmada |
| `getActiveAlerts({limit?, inboxFor?})` | Alertas activas sin resolver actualmente (pase `inboxFor` para proyectar el estado de lectura por usuario) |
| `markNotificationsRead({inboxFor, ids})` | Persiste los acuses de lectura de la bandeja de entrada de alertas por usuario (`viewer`+) |
| `getSummary()` | Recuentos agregados (abiertas / confirmadas / resueltas) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Autenticación de usuarios, gestión de sesiones, emisión de JWT.

| Método | Efecto |
| ------ | ------ |
| `signIn(credentials)` | Inicia una sesión; devuelve el JWT y el identificador de sesión |
| `validateToken({token})` | Verifica un JWT; devuelve los claims |
| `validateSession({sessionId})` | Verifica un identificador de sesión |
| `refreshSession({sessionId})` | Renueva la expiración de la sesión |
| `signOut({sessionId})` | Cierra la sesión |
| `getActiveSessions()` | Enumera las sesiones activas propias del invocador |
| `changePassword({oldPassword, newPassword})` | Cambio de contraseña de autoservicio |

`signIn`, `validateToken`, `validateSession`, `refreshSession` y
`signOut` son todos `allowAnonymous` (el identificador de sesión o token es la
credencial). `getActiveSessions` y `changePassword` tienen
`@Public({ auth: true })` — cualquier invocador autenticado, operando sobre
su propia identidad (no restringido a administradores).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Copia de seguridad, restauración y programación de bases de datos.

| Método | Efecto |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Copia de seguridad puntual de una base de datos |
| `createArtifactBackup({project, stack, kind, bucket?})` | Captura los `storage-objects` (bucket explícito) o `tor-keys` de un stack |
| `createAllBackups(...)` | Crea copias de seguridad de todas las bases de datos registradas |
| `createFullBackup(...)` | Copia de seguridad completa incluyendo el estado no perteneciente a bases de datos |
| `listBackups({database?})` | Enumera las copias de seguridad disponibles |
| `restoreBackup({backupId, operationId?})` | Restaura a partir de una copia de seguridad |
| `deleteBackup({backupId})` | Elimina un archivo de copia de seguridad |
| `setSchedule({database, cron})` | Configura copias de seguridad recurrentes |
| `getSchedule({database})` | Lee la programación actual |
| `listSchedules()` | Todas las programaciones configuradas |
| `getBackupStatus()` | Presupuesto efectivo de transferencia de bases de datos, resultados de programaciones, próximas ejecuciones y cobertura de stacks |
| `removeSchedule({database})` | Elimina una programación |
| `listOperations()` | Recibos de copias de seguridad y restauraciones pendientes, incluidas las copias de seguridad desconocidas revisadas |
| `getOperation({id})` | Lee un recibo de operación retenido, o `null` cuando no existe |
| `cancelOperation({id, revision})` | Solicita la cancelación de la revisión exacta de operación revisada |
| `reconcileOperation({id, revision})` | Inspecciona la evidencia de ejecución retenida tras perder la titularidad del backend; nunca vuelve a reproducir el efecto |
| `acknowledgeUnknownBackup({id, revision, reason})` | Registra la decisión de un administrador de permitir una nueva copia de seguridad preservando el resultado desconocido y la restricción de restauración; disponible desde 0.4.13 |

Impulsado por los comandos `omnitron backup`. Las lecturas (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) requieren
`viewer`; toda mutación requiere `admin`.

Un identificador de operación identifica un único intento;
reutilizarlo no vuelve a ejecutar la copia de seguridad ni la restauración. Lea el último recibo
antes de cancelar o conciliar: si la revisión ha cambiado, se rechaza. La cancelación
puede devolver `cancelling` o `unknown` mientras la finalización no esté confirmada, y no
deshace las escrituras en base de datos ya aplicadas por una restauración. La conciliación observa el
recurso de ejecución registrado; no puede inferir el éxito a partir de un proceso ausente ni
volver a ejecutar una operación no confirmada. La revisión administrativa registra al actor autenticado
y la revisión exacta; no certifica un archivo ni detiene un ejecutor. Consulte
[revisión de copias de seguridad desconocidas](./cli.md#backup-unknown-review) para conocer la admisión en línea/sin conexión
y el requisito de entorno de ejecución compatible.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Acceso de compatibilidad a registros heredados de operaciones por aplicación.

| Método | Efecto |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Rechaza la operación: use el flujo de trabajo de despliegue de versiones/stacks |
| `rollback({app, deployedBy?})` | Rechaza antes de cualquier mutación; seleccione la versión anterior mediante el flujo de trabajo del stack |
| `getHistory({app?, limit?})` | Registros heredados de operaciones conservados; las etiquetas no constituyen evidencia de artefactos |
| `listDeployableApps()` | Lista vacía: no hay ningún ejecutor de artefactos por aplicación instalado |

Las etiquetas históricas de estrategia se conservan como solicitudes registradas, no como evidencia de un despliegue implementado.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Descubrimiento de objetivos gestionados por Omnitron en Docker y SSH.

| Método | Efecto |
| ------ | ------ |
| `discoverContainers()` | Escanear Docker local |
| `discoverNodes({hosts})` | Escanear por SSH los hosts indicados |
| `scanAll()` | Escaneo combinado |

Utilizado por `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Bus de eventos entre procesos sobre Netron. La aplicación web se suscribe aquí para
actualizaciones de interfaz en vivo.

| Método | Efecto |
| ------ | ------ |
| `subscribe({channels, ...})` | Registrar un suscriptor; devuelve `subscriberId` |
| `unsubscribe()` | Cancelar la suscripción perteneciente a la conexión que realiza la llamada |
| `getStats()` | Número de suscriptores |

Los tres métodos admiten visualizadores. La publicación es interna al daemon.

Las constantes tipadas de canal y las cargas útiles de eventos se exportan desde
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
| `getNode({nodeId})` | Inspeccionar un nodo |
| `getSummary()` | Estado de salud agregado / recuentos |
| `registerNode(registration)` | Añadir un nodo a la flota |
| `removeNode({nodeId})` | Eliminar |
| `setRole({nodeId, role})` | Promover / degradar un nodo |
| `drainNode({nodeId})` | Establecer una retención de asignación de endpoints (`{ success, drainRevision }`); los procesos en ejecución permanecen activos |
| `resumeNode({nodeId, drainRevision})` | Eliminar una retención de asignación cuando el nodo tiene un latido reciente (`<= 30s`) y un `drainRevision` coincidente (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Eliminar una retención de asignación en un nodo sin conexión y marcarlo como desconectado (`admin`) |

Las lecturas (`listNodes`, `getNode`, `getSummary`) requieren el rol `viewer`;
las actualizaciones de inventario y retenciones de asignación (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
requieren `operator`; `releaseOfflineNode` requiere `admin`. El planificador registra la actividad local en su propio registro.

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
| `getContainerLogs({container, tail?})` | Seguir las últimas líneas de los registros de un contenedor |
| `startContainer({container, expectedContainerId?})` | Iniciar un contenedor gestionado (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?})` | Detener un contenedor gestionado (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Eliminar un contenedor gestionado (`ManagedContainerTarget`) |
| `reviewStack` | Inspeccionar la infraestructura de un stack existente para su preservación sin reconciliarla |
| `provisionStack` / `inspectHostServices` | Reconciliar o inspeccionar la infraestructura en el host de ejecución |
| `observeHostStartup` | Sondear unidades de host seleccionadas sin leer líneas de comandos, registros ni credenciales |
| `selectGatewayModule` | Verificar y seleccionar el módulo Lua revisado en una puerta de enlace conservada bajo la parada del destinatario |
| `configureHostIngress` / `getHostIngress` | Configurar la propiedad del ingress o leer el estado configurado/observado |
| `checkHostIngress` / `validateHostIngress` | Inspeccionar el cambio propuesto y validar las entradas de publicación |
| `applyHostIngress` / `removeHostIngress` | Publicar o eliminar el ingress de un propietario con comprobaciones de generación |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Restaurar un propietario o revertir una toma de control utilizando la generación esperada |
| `recoverHostIngress` | Recuperar una publicación de ingress interrumpida |
| `observeStorage` / `storageActivity` | Leer los márgenes de almacenamiento local, límites de montaje y reservas de lotes de almacenamiento activas o en pausa (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | Inspeccionar, reservar, enviar y liquidar tickets acotados de lotes de almacenamiento del controlador (`CONTROL_PLANE_ROLES`) |

Los visualizadores pueden leer el inventario y los registros. Iniciar, detener y eliminar contenedores
requiere un operador o administrador. Los detalles de conexión, el aprovisionamiento, la inspección
del host y la selección de puerta de enlace admiten operadores, administradores y máquinas
autenticadas. La configuración de ingress, la reversión de toma de control y la recuperación requieren `admin`
o `service_role`. Una credencial de servicio otorga únicamente los métodos que la admiten.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integración con Kubernetes.

| Método | Efecto |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Listar pods |
| `getPod({name, namespace?})` | Obtener un pod |
| `deletePod({name, namespace?})` | Eliminar pod |
| `getPodLogs({name, namespace?, tail?})` | Seguir los registros |
| `listDeployments({namespace?})` | Listar deployments |
| `scaleDeployment({name, replicas, namespace?})` | Escalar |
| `restartDeployment({name, namespace?})` | Reinicio progresivo |
| `listServices({namespace?})` | Listar servicios |
| `execInPod({pod, command, namespace?})` | Ejecutar comando en un pod |

Controlado por `omnitron k8s ...`. Todos los métodos requieren `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Consulta y transmisión de registros.

| Método | Efecto |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtrar registros |
| `getLogStats()` | Tamaño de registros por aplicación + estadísticas de rotación |
| `getIngestionStats()` | Totales ingeridos / descartados y profundidad del búfer |
| `streamLogs({app?, level?, search?, tail?, since?})` | Últimas `tail` entradas, de la más antigua a la más reciente (100 por defecto) |
| `readLocalLaunchLogs({app, ...})` | Leer archivos locales de salida estándar/error estándar del lanzamiento (`service_role`) |

`omnitron logs` llama a `queryLogs` o `streamLogs`. Tenga en cuenta que el
filtro de texto completo es `search`, no `grep`, y que `streamLogs` es un
sondeo: devuelve una página que termina en el momento actual y no mantiene
abierta una suscripción.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Use `OmnitronNodes` para comprobar una máquina registrada, inspeccionar su historial de salud o gestionar su software. Consulte [Entrega y recuperación en Linux](./cluster.md#linux-system-delivery) para conocer el orden de las operaciones.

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
| Entrega y activación del sistema | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`) |
| Actualizaciones | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Despliegue gestionado del kernel | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Incluye el mecanismo de barras de tiempo de actividad que la aplicación web utiliza para dibujar
barras de disponibilidad verdes, amarillas y rojas.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Automatización con Xec y shell, compartida por Console, CLI y MCP local. Desde Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` y los IDs de ejecución estables generados por el llamador comparten un mismo contrato de ejecución duradero. Todos los métodos requieren `admin`; las sesiones humanas se revalidan en el límite del servicio. Las mutaciones deben registrar una intención de auditoría antes de surtir efecto.

| Método | Efecto |
| ------ | ------ |
| `createPipeline(definition)` | Definir un pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Reemplazar condicionalmente la definición revisada, preservando su ID y el historial de ejecuciones |
| `getPipeline({id})` | Leer un pipeline, su revisión y su capacidad de actualización condicional |
| `listPipelines()` | Listar todas las definiciones registradas |
| `listWorkspace({project, stack?, limit?})` | Devolver las definiciones y los resúmenes históricos de ejecuciones para el espacio de trabajo seleccionado. Las definiciones usan sus objetivos actuales y las ejecuciones usan los objetivos registrados en el momento de la admisión. |
| `deletePipeline({id})` | Eliminar un pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Persistir una solicitud estable sin ejecutarla |
| `startRun({runId, expectedDigest, params?})` | Reclamar la solicitud revisada una sola vez o recuperar su recibo existente |
| `resumeRun({runId, expectedDigest, params?})` | Continuar el punto de control revisado, preservando el trabajo completado y bloqueando efectos inciertos |
| `reconcileRun({runId})` | Inspeccionar recibos de lanzamiento remotos sin despacho, conservando la convergencia del objetivo o un resultado desconocido |
| `executePipeline({runId, id, expectedRevision, params?})` | Preparar e iniciar mediante el mismo contrato de ID de ejecución estable |
| `cancelRun({runId})` | Solicitar la cancelación y esperar a la ejecución en propiedad |
| `getRunStatus({runId})` | Una ejecución con salida acotada por paso y diagnósticos |
| `listRuns({pipelineId?, limit?})` | Resúmenes de historial acotados; excluye la salida por paso y los parámetros |
| `inspectPhysicalRestore({project, stack, ...})` | Inspeccionar un ensayo de restauración física de PostgreSQL y su evidencia registrada |

Consulte [Automatización con Xec](./automation.md) para conocer los límites de ejecución, la revisión de versiones, la cancelación y la recuperación ante fallos. Un paso `kind: "release"` lleva un `PipelineReleaseTarget`: proyecto registrado, stack, aplicación, identidad del artefacto productor y punto de entrada compilado relativo al paquete. El propietario residente verificado proporciona el ejecutable. Los registros `PipelineReleaseExecution` por intento mantienen la evidencia observada de la instalación y del propietario separada de la definición guardada. Consulte [pasos de versión fijada](./automation.md#execute-a-pinned-release). Un proceso hijo no es un entorno aislado para código de agente no confiable.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` es solo para administradores: captura las declaraciones de arranque en procesos secundarios acotados y persiste la última instantánea exitosa. Devuelve `refreshed` y `failures` por aplicación, conservando los metadatos anteriores en caso de fallo. Las operaciones de visor `getTopology` y `getTopologyWorkspace` informan el origen de la declaración, el momento de la captura y las advertencias de cobertura sin importar el código de arranque. Consulta [cobertura de declaraciones](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` es una operación explícita de visor. Compara los hashes y los conteos de bytes de los archivos conservados con el catálogo de versiones, informa los puntos de entrada instalados modificados y los metadatos de compilación del framework, y nunca crea recibos de lanzamiento. Su contraparte en el nodo, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, acepta claves canónicas de inventario del propietario y admite lectores humanos además de identidades de servicio de clúster autenticadas. Ambas son de solo lectura, acotadas y no forman parte del sondeo de estado. Consulta [evidencia de versión](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` es una operación de visor. Devuelve comprobaciones de requisitos previos con marca de tiempo, cambios planificados y cobertura explícitamente no verificada sin aprovisionar ni importar arranques de aplicación. Los nombres de configuración importados se resuelven al mismo ámbito de ejecución que Start; el informe conserva los nombres públicos del proyecto y de la pila. Los lectores concurrentes comparten una inspección en curso. Consulta [preparación antes del inicio](./console.md#stacks).

El registro de proyectos y pilas expone comprobaciones de versiones, operaciones de cuentas, propiedad de la infraestructura y recibos del ciclo de vida por nodo.

| Categoría de métodos | Métodos |
| -------------------- | ------- |
| Proyectos | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Aplicaciones y topología del proyecto | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Espacio de trabajo de destino | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Inventario de pilas | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Ciclo de vida | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Propiedad de la infraestructura | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Configuración del host | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Cuentas de la pila | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Detención y reanudación del destinatario | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Enrutamiento y traspaso del destinatario | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Ubicación | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Preparación de versiones | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migración y recuperación | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Despliegue | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` y `migrateRelease` (solo para administradores) revisan y ejecutan migraciones de versiones locales preparadas frente a enlaces de PostgreSQL conservados con libros de registro por programa (rechazados por `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (solo para administradores) vincula contadores de intentos del controlador de un solo uso para el envío reanudable de versiones, y `checkRelease`/`deployReviewedRelease` aceptan `applicationChange` (`{ add }` o `{ returnOf }`) bajo `infrastructure: 'preserve'`.

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
es solo para administradores. Sin `review`, previsualiza una recarga de puerta de enlace
del árbol de trabajo local para un único cambio de `lua/*.lua` entre dos commits de Git
distintos de 40 caracteres frente al checkout montado y el contenedor conservado
(`operation: 'reload'` o `'adopt'`). Al pasar `retainedStop` (el UUID v4 en minúsculas
de la detención `--keep-infrastructure` completada actual en una pila local
deshabilitada), se revisa una puerta de enlace de checkout en frío sin lanzar aplicaciones
(`savedStart: null`, `launch: 'separate-review-required'`). Al pasar el resumen
`review` SHA-256 de 64 caracteres devuelto, se aplica esa transición exacta y se audita
`project.infrastructure.reload-gateway` (incluido `retainedStop` cuando está presente)
sin registrar rutas locales, contenidos de archivos ni observaciones de workers.

`reviewGatewayPreparation` y `retryPublishedApplications` (ambas solo para administradores)
coordinan la recuperación revisada tras una carga directa rechazada en la puerta de enlace.
`reviewGatewayPreparation` verifica ambos árboles de aplicaciones instalados, el selector
directo, la generación en servicio y la evidencia de rechazo bajo una concesión del host,
devolviendo `{ gatewayReview }`. Pasar `gatewayReview` a `retryPublishedApplications`
realiza un único reintento solo estático sin reinstalar aplicaciones, cambiar el selector
ni recargar la puerta de enlace.

`updateProject({ name, path })` cambia la ubicación registrada conservando el nombre del
proyecto, el historial de registro, la configuración de pilas habilitadas y el espacio de
nombres del espacio de trabajo. El nombre base del directorio no es una solicitud de cambio
de nombre. Detén las pilas en ejecución o en inicio antes de mover un proyecto a otro
directorio de versión. La configuración se recarga desde la nueva ruta en el siguiente
inicio. Una ruta rechazada deja el registro sin cambios. Usa un directorio de versión
inmutable para las actualizaciones; de lo contrario, un enlace simbólico `current` mutable
puede hacer que las definiciones de procesos y las identidades de paquetes instalados
discrepen.

Roles: todas las lecturas (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) están restringidas a
`viewer`; `startStack`, `stopStack` y `resumeInstalledStack` a `operator`; el CRUD de proyectos
(`addProject`, `updateProject`, `removeProject`) y el CRUD de pilas
(`createStack`, `deleteStack`) a `admin`. Las mutaciones de destino (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) también requieren `admin`. Persisten la intención de
destino, no la configuración de despliegue ejecutable. Consulta el [contrato del espacio de trabajo](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` y
`stopStack({ project, stack, review?, keepInfrastructure? })` comparten el mismo modo
booleano estricto. Si se omite o es `false`, se eliminan los contenedores de la pila después
de detener las aplicaciones; si es `true`, se conservan los contenedores y su propiedad.
Las cadenas, los números y `null` no son válidos. El modo forma parte del resumen de
revisión, del plan de nodo y del permiso de clúster firmado; cambiarlo invalida la revisión.
Un recibo de retención confirmado registra `keepInfrastructure: true`, `keptContainers` y
una lista `removedContainers` vacía. La propiedad pública `stopOperation.keepInfrastructure`
mantiene el modo seleccionado entre recargas de página y del backend. La retención conserva
la selección de versión, pero deshabilita el inicio automático de aplicaciones, al igual que
una detención completa. No añade una ruta de ejecución exclusiva para administradores ni
otorga permiso de mutación a un visor.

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

Sincronización de estado entre daemons (de servicio a servicio, utilizada en modo clúster).

| Método | Efecto |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Extrae datos de sincronización pendientes |
| `issueAlertDrill()` | Encola un incidente de prueba marcado en el worker para el controlador autenticado |
| `inspectAlertDrill(ticket)` | Lee la evidencia del worker para el ticket original. Ambos métodos de simulacro requieren `service_role`. |
| `ackDrained({ids})` | Confirma lo que el llamador ha recibido de forma duradera |
| `getSyncStatus()` | Estado actual de sincronización |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Lee una página acotada de métricas históricas conservadas; identidad de administrador o de servicio |
| `acknowledgeReconciliation({proofs})` | Liquida la evidencia conservada frente a pruebas de base de datos vinculadas a la carga útil (solo identidad de servicio) |

`drainBuffer` y `readUnverifiedMetrics` aceptan administradores y máquinas autenticadas. Solo `service_role` puede confirmar un lote extraído o liquidar evidencia histórica. Los administradores inspeccionan y reparan registros mediante `OmnitronNodes.reconcileNodeMetrics` en el controlador. La inspección es el comportamiento predeterminado. Pasa `restore: true` para reparar. El controlador vincula cada lote a su conexión de nodo autenticada. Todos los roles de lectura de Console y la máquina autenticada pueden llamar a `getSyncStatus`.

La replicación en producción utiliza la conexión de malla autenticada del maestro para extraer
lotes de `drainBuffer` de cada esclavo. El maestro ingiere un lote antes de llamar a
`ackDrained`; las entradas pendientes permanecen disponibles para reintento hasta que se
confirman. Las entradas rechazadas permanecen pendientes. Las entradas descartadas
permanentemente se registran como errores y se confirman explícitamente.

Inspecciona las entradas pendientes, la última confirmación, la accesibilidad del nodo y
los registros de la malla al diagnosticar la replicación. Una lectura no disponible es
desconocida, no una cola pendiente vacía.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inventario del host.

| Método | Efecto |
| ------ | ------ |
| `getSnapshot({ fresh?, section? }?)` | CPU del host, memoria, puntos de montaje, interfaces externas, contenedores y daemon en ejecución. Una lectura nueva espera a una recopilación compartida cuando la instantánea en caché ha envejecido; pasa `{ fresh: true, section: 'disks' }` para obtener un `DiskSnapshot` ligero. |

La aplicación web utiliza esto para la tarjeta de información del host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Método | Rol | Efecto |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Estadísticas de retransmisión para lectores autorizados y pares de máquina en el maestro |
| `previewReset({ scope })` | `admin` | Previsualiza los tamaños de las tablas afectadas (`TelemetryResetPreview`) y emite un UUID de revisión de un solo uso válido durante 2 minutos |
| `resetHistory({ scope, review })` | `admin` | Verifica la revisión vinculada, trunca las tablas seleccionadas y confirma el recibo de auditoría `telemetry.reset` en una sola transacción (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Consulta el `TelemetryResetResult` confirmado (o `null`) tras una respuesta de confirmación perdida |

Los trabajadores utilizan el protocolo autenticado `OmnitronSync` para la replicación de registros y métricas; un controlador acusa recibo de los datos confirmados (consulta [evidencia de replicación](./cluster.md)).

Las operaciones de restablecimiento requieren un controlador PostgreSQL con el almacenamiento de auditoría habilitado (los trabajadores/esclavos y los demonios exclusivamente con SQLite las rechazan). Cada revisión está vinculada al `userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) e identidad de base de datos/tabla (`oid` y `pg_relation_filenode`) del llamante, caduca tras 120 segundos y se consume antes de que comience la ejecución en la base de datos.

Los DTO compartidos y los guardias de tipo en tiempo de ejecución se exportan desde `@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`, `TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`, `TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`, `isTelemetryReview`, `isTelemetryResetPreview` e `isTelemetryResetResult`. Consulta [`omnitron telemetry reset`](./cli.md#telemetry-reset) y [Restablecimiento del historial de telemetría](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Los controladores, trabajadores y demonios independientes informan sobre su participación. Un controlador inscrito informa además sobre su concesión (*lease*) de PostgreSQL.

| Método | Efecto |
| --- | --- |
| `getClusterState()` | Autoridad, motivo, época duradera, vigencia de la concesión, líder observado y recuento de pares |
| `stepDown()` | Degradarse localmente y liberar la época de este controlador |
| `isLeader()` | Indica si este nodo posee una concesión confirmada y vigente |

Todas las lecturas requieren viewer/operator/admin o una identidad de servicio del plano de control. La degradación (`stepDown`) requiere un administrador. Se han eliminado los antiguos métodos anónimos de votación y latido (*heartbeat*). La observación de una concesión no actúa como barrera (*fence*) para efectos remotos; consulta [coordinación de clúster](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Ingesta y consulta de trazas distribuidas.

| Método | Efecto |
| ------ | ------ |
| `ingestSpan(span)` | Envía un único *span* |
| `ingestBatch({spans})` | Envía varios *spans* |
| `getTrace({traceId})` | Obtiene una traza |
| `queryTraces(filter)` | Filtra por servicio / operación / duración / etiquetas / rango de tiempo |
| `getServiceMap()` | Topología derivada de llamadas entre servicios |

## Resumen de roles de autenticación {#auth-role-recap}

| Rol         | Miembros                           | Capacidad habitual |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Inspección de solo lectura |
| `operator`  | `operator`, `admin`                | Ciclo de vida + escalado |
| `admin`     | solo `admin`                       | Ejecución arbitraria, automatización, SSH, apagado, secretos, cambios de rol |
| anónimo     | cualquiera con acceso al socket    | `ping` y puntos finales públicos de inicio de sesión/sesión |

Los métodos de un mismo servicio pueden variar en cuanto a rol:
- `OmnitronAuth.signIn` es anónimo; `OmnitronAuth.getActiveSessions` requiere cualquier llamante autenticado (`@Public({ auth: true })`), operando sobre la propia identidad del llamante, sin estar restringido a administradores.
- `OmnitronProject.listProjects` es `viewer`; `OmnitronProject.startStack` es `operator`; `OmnitronProject.deleteStack` es `admin`.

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

El mismo código funciona contra un demonio remoto cambiando la URL (`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` también exporta utilidades compartidas del plano de control, incluidas `isLostRpcAcknowledgement` (que distingue la pérdida ambigua de transporte de un rechazo RPC confirmado), `LONG_REQUEST_TIMEOUT`, `FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`, `defaultProjectStarterNeeds`, `isProjectStarterNeeds` y `projectStarterOptions`.

### Declaraciones de arranque de solo solicitudes — `defineRequestOnly` {#define-request-only}

Cuando un artefacto de arranque sellado deba aceptar solicitudes en un desplazamiento de puerto ajustado mientras difiere las tareas en segundo plano con efectos secundarios hasta una verificación explícita, exporta su definición con `defineRequestOnly(input, spec)` desde `@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Filtra los módulos exclusivos de segundo plano sin puertos de escucha ni topología expuesta, aplica `spec.portOffset` y sella los ganchos de ciclo de vida para que los lectores de metadatos y los propietarios de procesos ordinarios no puedan iniciar accidentalmente trabajadores diferidos.

## Antipatrones {#anti-patterns}

- **Llamar a métodos mutantes a través del plano TCP público sin RBAC.** Los métodos de nivel de operador modifican el estado de la aplicación; exponlos únicamente tras la autenticación adecuada.
- **Llamadas de larga duración sobre RPC.** Algunos métodos (despliegue, restauración de copias de seguridad) pueden tardar minutos; prefiere patrones de disparo y olvido (*fire-and-forget*: iniciar la ejecución y consultar el estado) en lugar de mantener una RPC abierta durante mucho tiempo.
- **Enviar telemetría sin autenticar al demonio.** Los trabajadores gestionados retienen las entradas de replicación en su bandeja de salida (*outbox*). Supervisa la entrega a través del nodo registrado y sus recibos de persistencia.
- **Tratar `OmnitronSync` como una API pública.** Es infraestructura interna de demonio a demonio. Su forma puede cambiar entre versiones sin previo aviso.

## Servicios de publicación y auditoría {#release-and-audit-services}

`OmnitronRelease` proporciona `preflight`, `list`, `get`, `getLog`, `builds`, `getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` y `deployments`. Los operadores pueden usar `previewTests` para inspeccionar una selección de pruebas en la revisión del proyecto solicitada antes de iniciar una compilación. `prune` (solo administradores) acepta un ámbito `project` opcional, protege las selecciones activas de pilas (`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`, y la evidencia de trabajadores o consumidores) junto con el historial de auditoría, rechaza el antiguo `apply: true` y exige el resumen hexadecimal `review` de 64 caracteres devuelto por su vista previa antes de eliminar artefactos. La ejecución de compilaciones y el estado de los artefactos están separados del historial de despliegues. Consulta [Publicaciones y verificación](./releases.md) para ver el flujo de trabajo.

`OmnitronAudit` expone `available` y `list`, ambos restringidos a administradores. Comprueba la disponibilidad antes de interpretar un resultado vacío como prueba de que no tuvo lugar ninguna operación. El registro de auditoría documenta quién solicitó cambios en el plano de control y sus resultados.

## Administración de la consola y SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Consulta [Acceso a la consola](./access.md) para ver transacciones, auditoría y revocación.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Consulta [Espacio de trabajo SSH](./terminal.md) para conocer la propiedad, la verificación de hosts y la E/S binaria acotada. Ambos servicios se registran en un maestro; no son API de gestión de usuarios de aplicaciones.

## Métodos adicionales de servicios del demonio {#additional-daemon-service-methods}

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

| Archivo | ID de servicio | Métodos | Control de rol |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + sesión humana activa / CLI local de confianza |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | identidad de servicio autenticada en la malla |

`OmnitronFiles` es la API de administrador exclusiva del maestro: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Cada llamada revalida la autoridad humana; las mutaciones y lecturas de contenido requieren intención de auditoría.

`OmnitronFileNode.invoke` se ejecuta en cada nodo y acepta el protocolo de archivos tipado v1 únicamente para pares de servicios autenticados del plano de control. Implementa el acceso al sistema operativo, la preparación privada y recibos de escritura duraderos. No es un proxy RPC para navegadores ni aplicaciones. Consulta [Espacio de trabajo de archivos](./files.md).

Las operaciones de detención, reanudación, enrutamiento y traspaso en el destinatario dentro de `OmnitronProject` aceptan únicamente una credencial de máquina autenticada. `stopStack` y `resumeInstalledStack` las coordinan en nombre de un operador. Los nodos verifican la propiedad y la admisión antes de aplicar un efecto. Sus recibos duraderos quedan disponibles para el controlador tras una interrupción del transporte.

`OmnitronProject` también coordina migraciones aditivas revisadas de PostgreSQL mediante seis métodos (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`), delegando el aislamiento de escritores y la persistencia duradera de resultados al servicio local independiente por socket Unix del destinatario `OmnitronPreservedDataOwner` (`serveMigrationDataOwner` desde `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` expone además `markNotificationsRead` (e `inboxFor` en `notifications`) junto con `OmnitronAlerts.markNotificationsRead` para sincronizar los recibos de lectura de la bandeja de entrada privada sobre Netron (`daemon.inbox_changed`). Las mutaciones de contenedores en `OmnitronInfra` aceptan `ManagedContainerTarget` (`expectedContainerId`) de modo que una acción obsoleta no pueda actuar sobre un contenedor recreado. Consulta [Migraciones aditivas revisadas de PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

## Véase también {#see-also}

- [Demonio](./daemon.md) — el servicio `OmnitronDaemon` y el modelo de autenticación
- [Arquitectura](./architecture.md) — dónde residen estos servicios
- [CLI](./cli.md) — la mayoría de los comandos corresponden directamente a un método aquí descrito
- [Consola](./console.md) — la aplicación web utiliza los mismos servicios
