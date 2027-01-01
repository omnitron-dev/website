---
sidebar_position: 6
id: "es/omnitron/services-reference"
slug: "/es/docs/omnitron/services-reference"
title: "Referencia de servicios"
description: "Todos los servicios RPC expuestos por el daemon: nombres, métodos y roles."
locale: "es"
canonicalId: "omnitron/services-reference"
canonicalSha256: "72e342486d11c7d8"
---

# Referencia de servicios {#services-reference}

Consulte a continuación el identificador de servicio y el recuento de métodos públicos correspondientes al [código fuente indexado](../reference/api-index.mdx). Los roles, las restricciones de transporte y los módulos habilitados determinan qué llamadas puede realizar un cliente. Un administrador local y un par inscrito utilizan servicios diferentes para revisar una transferencia de flujo. [Autenticación del daemon](./daemon.md#auth-flow)

Vuelva a verificar esta página desde la raíz del repositorio del sitio web, reemplazando la ruta de ejemplo por su copia local del código fuente de Omni obtenida por separado:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

La comprobación lee cada clase de servicio y sus propios métodos `@Public` del daemon y del servicio de salud importado de Titan, y luego los compara con la tabla. Consulte las [instrucciones para obtener el código fuente](../community/contributing.md#work-on-the-documentation).

## Índice rápido {#quick-index}

| Archivo | Id de servicio (Netron) | Métodos | Control de rol (típico) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | lectura del plano de control (estado); administrador Unix local (dirección de control y publicación de Console) |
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
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Identidad de servicio inscrita y admisión de transferencia para sondeo y confirmación de pares. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Inventario y observaciones de almacenamiento de viewer, control de contenedores de operator, admisión de almacenamiento del plano de control, acciones restringidas de host y puerta de enlace |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer para consultas de registros y estadísticas, `service_role` para `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 49 | Inventario de viewer, operaciones de paquetes de operator, reparación de admin, simulacros y transiciones del sistema |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Cada operación comprueba su identidad inscrita, firma o prueba específica de la ceremonia. [Recuperación de propietario](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + sesión humana activa / CLI local de confianza |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Lecturas de viewer y revisiones de detención; ciclo de vida de operator, revisiones de inicio y comprobaciones de lanzamiento; el administrador gestiona registros, revisiones de host/migración/ubicación, recargas locales de puerta de enlace, migraciones de lanzamiento preparadas, migraciones aditivas de PostgreSQL revisadas y el protocolo de receptor de credenciales de máquina |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventario de viewer, vista previa de pruebas de operator, registros, compilación y atestación, depuración y anulaciones de admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrador de instancia a través del socket Unix local privado. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Acciones de sala de operator, herramientas con alcance por turno y adaptadores conectados localmente. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Lecturas del plano de control, reparación restringida y operaciones de simulacro exclusivas para máquinas |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (lectura); operator/admin (ingesta) |

La participación en el clúster se expone en controladores, workers y daemons independientes:

| Archivo | Id de servicio (Netron) | Métodos | Control de rol |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | lecturas autenticadas y retirada de administrador |

Además del supervisor principal:

| Archivo | Id de servicio | Métodos | Control de rol |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | mixto — véase [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

El daemon expone su fachada de métricas protegida por roles e importa el servicio de salud de Titan:

| Archivo | Id de servicio | Métodos | Control de rol |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Lecturas de viewer/plano de control (incluido `getStorageStatus`); `flush` de operator/plano de control; `cleanup` y `evictApp` de admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` y `ready` públicos; 5 métodos detallados requieren acceso de lectura del plano de control |

`OmnitronMetrics` requiere autorización para cada método. Use `omnitron doctor` para comprobar qué métodos de diagnóstico expone un daemon en particular a una conexión no autenticada. Informa la exposición observada como `auth.anonymous-surface`.

## Convención de nomenclatura {#naming-convention}

La mayoría de los identificadores de servicio utilizan la forma en PascalCase `Omnitron<Subsystem>` sin sufijo de versión. `Health@1.0.0` es la excepción y no se va a renombrar: el identificador es la propia forma versionada de Netron, declarada por `@omnitron-dev/titan-health` para cada aplicación que importa el módulo, por lo que no le corresponde a omnitron cambiarlo. Consúltelo con el sufijo incluido.

## Qué enumera `availableServices` {#what-availableservices-lists}

Cuando falla un `query_interface`, el daemon registra los identificadores que sí tiene. Esa lista es un **superconjunto** de esta página: las aplicaciones gestionadas registran sus propios servicios en el mismo registro de Netron. Una aplicación puede registrar `TransformWorker` junto con los servicios propios del daemon. Un nombre en esa lista no es evidencia de un servicio del daemon, y su ausencia en esta página no es evidencia de una omisión.

Consulte los servicios mediante el mecanismo de interfaz estándar de Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

La CLI y la aplicación web hacen exactamente esto internamente. Las interfaces de cliente tipadas para los servicios del daemon se publican desde `@omnitron-dev/omnitron/dto/services` (incluidas `IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`, `IOmnitronInfraService`, `IOmnitronDeployService`, `IOmnitronNodesService`, `IOmnitronReleaseService`, `IOmnitronPipelinesService`, `IOmnitronAlertsService`, `IOmnitronFleetService`, `IOmnitronMetricsService`, `IOmnitronFlowsService`, `IOmnitronStudioService`, `IOmnitronFilesService`, `ITelemetryResetService`, entre otras); los servicios IPC internos privados del daemon/guardián en sockets Unix locales dedicados (`OmnitronBackendControl`, `OmnitronExecution`, `OmnitronSupervisor`, `OmnitronPreservedDataOwner`) no se exponen en el bus público del daemon.

## Resumen por servicio {#per-service-summary}

Cada subsección enumera los métodos que puedes invocar directamente. Para consultar los tipos completos de parámetros y retorno, consulta `src/services/<name>.rpc-service.ts` y los tipos de `src/shared/dto/` que importa.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Reglas de alerta y entrega para umbrales definidos por el operador (la métrica supera un valor, la aplicación falló N veces, etc.).

| Método | Efecto |
| ------ | ------ |
| `getRules()` | Todas las reglas de alerta |
| `createRule(...)` | Definir una nueva regla |
| `updateRule({id, expectedRevision?, ...})` | Aplicar un parche a una regla (`expectedRevision` opcional protege frente a ediciones concurrentes) |
| `deleteRule({id, expectedRevision?})` | Eliminar una regla (`AlertRuleTarget` con `expectedRevision` opcional) |
| `getEvents({ruleId?, status?, limit?})` | Eventos de alertas disparadas |
| `acknowledgeAlert({alertId})` | Marcar como reconocida (quien reconoce se deriva de la sesión autenticada) |
| `getActiveAlerts({limit?, inboxFor?})` | Alertas actualmente activas y sin resolver (pasa `inboxFor` para proyectar el estado de lectura por usuario) |
| `markNotificationsRead({inboxFor, ids})` | Persistir recibos de lectura del buzón de alertas por usuario (`viewer`+) |
| `getSummary()` | Recuentos agregados (abiertas / reconocidas / resueltas) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Autenticación de usuarios, gestión de sesiones y emisión de JWT.

| Método | Efecto |
| ------ | ------ |
| `signIn(credentials)` | Iniciar una sesión; devuelve el JWT y el id de sesión |
| `validateToken({token})` | Verificar un JWT; devuelve los claims |
| `validateSession({sessionId})` | Verificar un id de sesión |
| `refreshSession({sessionId})` | Renovar el vencimiento de la sesión |
| `signOut({sessionId})` | Cerrar la sesión |
| `getActiveSessions()` | Listar las sesiones activas propias del llamante |
| `changePassword({oldPassword, newPassword})` | Cambio de contraseña de autoservicio |

`signIn`, `validateToken`, `validateSession`, `refreshSession` y
`signOut` son todos `allowAnonymous` (el id de sesión o el token constituye la
credencial). `getActiveSessions` y `changePassword` son
`@Public({ auth: true })`: cualquier llamante autenticado que opere sobre
su propia identidad (sin restricción de administrador).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Copias de seguridad, restauración y programación de bases de datos.

| Método | Efecto |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Copia de seguridad puntual de una base de datos |
| `createArtifactBackup({project, stack, kind, bucket?})` | Capturar `storage-objects` (bucket explícito) o `tor-keys` de una pila |
| `createAllBackups(...)` | Hacer copia de seguridad de cada base de datos registrada |
| `createFullBackup(...)` | Copia de seguridad completa, incluido el estado ajeno a las bases de datos |
| `listBackups({database?})` | Listar las copias de seguridad disponibles |
| `restoreBackup({backupId, operationId?})` | Restaurar a partir de una copia de seguridad |
| `deleteBackup({backupId})` | Eliminar un archivo de copia de seguridad |
| `setSchedule({database, cron})` | Configurar copias de seguridad recurrentes |
| `getSchedule({database})` | Leer la programación actual |
| `listSchedules()` | Todas las programaciones configuradas |
| `getBackupStatus()` | Presupuesto efectivo de transferencia de bases de datos, resultados de las programaciones, próximas ejecuciones y cobertura de pilas |
| `removeSchedule({database})` | Eliminar una programación |
| `listOperations()` | Recibos pendientes de copias de seguridad y restauraciones, incluidas las copias de seguridad desconocidas revisadas |
| `getOperation({id})` | Leer un recibo de operación retenido, o `null` cuando no existe |
| `cancelOperation({id, revision})` | Solicitar la cancelación de la revisión exacta revisada de la operación |
| `reconcileOperation({id, revision})` | Inspeccionar la evidencia de ejecución retenida tras perder la titularidad del backend; nunca vuelve a reproducir el efecto |
| `acknowledgeUnknownBackup({id, revision, reason})` | Registrar la decisión de un administrador de permitir una nueva copia de seguridad preservando el resultado desconocido y la restricción de restauración; disponible desde la versión 0.4.13 |

Impulsado por los comandos `omnitron backup`. Las lecturas (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) requieren
`viewer`; cada mutación requiere `admin`.

Un ID de operación identifica un intento;
reutilizarlo no ejecuta de nuevo la copia de seguridad ni la restauración. Lee el último recibo
antes de cancelar o reconciliar: una revisión modificada se rechaza. La cancelación
puede devolver `cancelling` o `unknown` mientras la finalización no esté confirmada, y no
deshace escrituras en la base de datos ya aplicadas por una restauración. La reconciliación observa el
recurso de ejecución registrado; no puede inferir el éxito a partir de un proceso ausente ni
volver a reproducir una operación no confirmada. La revisión administrativa registra el actor autenticado
y la revisión exacta; no certifica un archivo ni detiene un ejecutor. Consulta
[la revisión de copias de seguridad desconocidas](./cli.md#backup-unknown-review) para conocer la admisión en línea/fuera de línea
y el requisito de entorno de ejecución compatible.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Acceso de compatibilidad a registros heredados de operaciones por aplicación.

| Método | Efecto |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Rechaza la operación: usa el flujo de trabajo de despliegue de versiones/pilas |
| `rollback({app, deployedBy?})` | Rechaza antes de cualquier mutación; selecciona la versión anterior mediante el flujo de trabajo de pilas |
| `getHistory({app?, limit?})` | Registros heredados de operaciones retenidos; las etiquetas no constituyen evidencia de artefactos |
| `listDeployableApps()` | Lista vacía: no hay instalado ningún ejecutor de artefactos por aplicación |

Las etiquetas de estrategia históricas se conservan como solicitudes registradas, no como evidencia de un despliegue implementado.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Descubrimiento de objetivos gestionados por Omnitron a través de Docker y SSH.

| Método | Efecto |
| ------ | ------ |
| `discoverContainers()` | Escanear Docker local |
| `discoverNodes({hosts})` | Escanear por SSH los hosts indicados |
| `scanAll()` | Escaneo combinado |

Usado por `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Bus de eventos entre procesos sobre Netron. La aplicación web se suscribe aquí para recibir
actualizaciones de la interfaz en vivo.

| Método | Efecto |
| ------ | ------ |
| `subscribe({channels, ...})` | Registrar un suscriptor; devuelve `subscriberId` |
| `unsubscribe()` | Cancelar la suscripción perteneciente a la conexión llamante |
| `getStats()` | Número de suscriptores |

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

Operaciones de flota entre nodos: registrar nodos, drenar y asignar roles.

| Método | Efecto |
| ------ | ------ |
| `listNodes()` | Todos los nodos registrados |
| `getNode({nodeId})` | Inspeccionar un nodo |
| `getSummary()` | Estado de salud y recuentos agregados |
| `registerNode(registration)` | Añadir un nodo a la flota |
| `removeNode({nodeId})` | Eliminar |
| `setRole({nodeId, role})` | Promover o degradar un nodo |
| `drainNode({nodeId})` | Establecer una retención de ubicación de endpoints (`{ success, drainRevision }`); los procesos en ejecución permanecen activos |
| `resumeNode({nodeId, drainRevision})` | Levantar una retención de ubicación cuando el nodo tiene un latido reciente (`<= 30s`) y un `drainRevision` coincidente (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Levantar una retención de ubicación en un nodo sin conexión y marcarlo como desconectado (`admin`) |

Las lecturas (`listNodes`, `getNode`, `getSummary`) requieren `viewer`;
las actualizaciones de inventario y las retenciones de ubicación (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
requieren `operator`; `releaseOfflineNode` requiere `admin`. El planificador registra su actividad local frente a su propio registro.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Sondas de salud activas: ejecutan comprobaciones HTTP / TCP / BD bajo demanda.

| Método | Efecto |
| ------ | ------ |
| `checkApp({appName, port?})` | Sondear una aplicación |
| `checkApps()` | Sondear todas las aplicaciones |
| `checkInfrastructure()` | Sondear Postgres / Redis / etc. |
| `checkAll()` | Informe completo de salud de la plataforma |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inventario de infraestructura aprovisionada, control de contenedores y entrada gestionada por el host.

| Método | Efecto |
| ------ | ------ |
| `getState()` | Estado completo de la infraestructura (contenedores, variables de entorno, redes) |
| `listContainers({owner?}?)` | Todos los contenedores gestionados (filtro `owner` opcional) |
| `getConnectionInfo({service, project?, stack?})` | Host, puerto y credenciales resueltas para un servicio lógico |
| `getContainerLogs({container, expectedContainerId?, tail?})` | Seguir los registros de un contenedor |
| `startContainer({container, expectedContainerId?})` | Iniciar un contenedor gestionado (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | Detener un contenedor gestionado (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Eliminar un contenedor gestionado (`ManagedContainerTarget`) |
| `reviewStack` | Inspeccionar la infraestructura de una pila existente para su preservación sin reconciliarla |
| `provisionStack` / `inspectHostServices` | Reconciliar o inspeccionar la infraestructura en el host ejecutor |
| `observeHostStartup` | Sondear las unidades de host seleccionadas sin leer líneas de comandos, registros ni credenciales |
| `selectGatewayModule` | Verificar y seleccionar el módulo Lua revisado en una pasarela retenida bajo la parada del destinatario |
| `configureHostIngress` / `getHostIngress` | Configurar la titularidad de entrada o leer el estado configurado/observado |
| `checkHostIngress` / `validateHostIngress` | Inspeccionar el cambio propuesto y validar las entradas de publicación |
| `applyHostIngress` / `removeHostIngress` | Publicar o eliminar la entrada de un propietario con comprobaciones de generación |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Restaurar un propietario o revertir una toma de control usando la generación esperada |
| `recoverHostIngress` | Recuperar una publicación de entrada interrumpida |
| `observeStorage` / `storageActivity` | Leer los márgenes de almacenamiento local, los límites de montaje y las reservas de lotes de almacenamiento activas o en pausa (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | Inspeccionar, reservar, enviar y liquidar tiques acotados de lotes de almacenamiento del controlador (`CONTROL_PLANE_ROLES`); admite `observedSettlement: true` en `StorageBatch`/`StorageReservation` y liquidación reciente posterior a la escritura mediante `settleStorage({ ticket, outcome, snapshot? })` |

Los visualizadores pueden leer el inventario y los registros. Iniciar, detener y eliminar contenedores
requiere un operador o administrador. Los detalles de conexión, el aprovisionamiento, la inspección
del host y la selección de pasarela admiten operadores, administradores y máquinas
autenticadas. La configuración de entrada, la reversión de tomas de control y la recuperación requieren `admin`
o `service_role`. Una credencial de servicio concede únicamente los métodos que la admiten.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integración con Kubernetes.

| Método | Efecto |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Listar pods |
| `getPod({name, namespace?})` | Un pod |
| `deletePod({name, namespace?})` | Eliminar pod |
| `getPodLogs({name, namespace?, tail?})` | Consultar últimos registros |
| `listDeployments({namespace?})` | Listar despliegues |
| `scaleDeployment({name, replicas, namespace?})` | Escalar |
| `restartDeployment({name, namespace?})` | Reinicio gradual |
| `listServices({namespace?})` | Listar servicios |
| `execInPod({pod, command, namespace?})` | Ejecutar comando en el pod |

Controlado mediante `omnitron k8s ...`. Cada método requiere `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Consulta y transmisión de registros.

| Método | Efecto |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtrar registros |
| `getLogStats()` | Tamaño de registros por aplicación y estadísticas de rotación |
| `getIngestionStats()` | Totales ingeridos / descartados y profundidad del búfer |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | Últimas `tail` entradas, de la más antigua a la más reciente (100 por defecto) |
| `readLocalLaunchLogs({app, ...})` | Leer archivos locales de stdout/stderr de lanzamiento (`service_role`) |

`omnitron logs` llama a `queryLogs` o `streamLogs`. Tenga en cuenta que
el filtro de texto completo es `search`, no `grep`, y que `streamLogs` funciona
por sondeo: devuelve una página que termina en el momento actual y no mantiene
una suscripción abierta.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Utilice `OmnitronNodes` para comprobar una máquina registrada, inspeccionar su historial de salud o gestionar su software. Consulte [Entrega y recuperación en Linux](./cluster.md#linux-system-delivery) para conocer el orden de las operaciones.

| Categoría de métodos | Métodos |
| --------------- | ------- |
| Inventario | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Comprobaciones | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Historial | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Varios | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Demonio remoto | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Malla y telemetría | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Reparación histórica (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Operaciones de bundles | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Simulacro de entrega de alertas](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Recuperación de etapa pasiva | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Entrega y activación del sistema | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`) |
| Actualizaciones | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Despliegue gestionado del backend | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Incluye la maquinaria de barra de disponibilidad que la aplicación web utiliza
para dibujar barras de disponibilidad en verde, amarillo y rojo.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Automatización de Xec y shell, compartida por Console, CLI y el MCP local. A partir de Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` y los ID de ejecución estables generados por el llamador comparten un mismo contrato de ejecución duradera. Todos los métodos requieren `admin`; las sesiones humanas se revalidan en el límite del servicio. Las mutaciones deben registrar una intención de auditoría antes de surtir efecto.

| Método | Efecto |
| ------ | ------ |
| `createPipeline(definition)` | Definir un pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Reemplazar condicionalmente la definición revisada, conservando su ID y su historial de ejecuciones |
| `getPipeline({id, workspace?})` | Leer un pipeline, su revisión y la capacidad de actualización condicional |
| `listPipelines(query?)` | Listar definiciones registradas (consulta opcional de paginación/filtro) |
| `listWorkspace({project, stack?, limit?})` | Devolver las definiciones y los resúmenes históricos de ejecución para el espacio de trabajo seleccionado. Las definiciones usan sus objetivos actuales y las ejecuciones usan los objetivos registrados en el momento de la admisión. |
| `deletePipeline({id})` | Eliminar un pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Persistir una solicitud estable sin ejecutarla |
| `startRun({runId, expectedDigest, params?})` | Reclamar la solicitud revisada una vez o recuperar su recibo existente |
| `resumeRun({runId, expectedDigest, params?})` | Continuar desde el punto de control revisado, conservando el trabajo completado y bloqueando los efectos inciertos |
| `reconcileRun({runId})` | Inspeccionar los recibos de lanzamiento remotos sin realizar despacho, conservando la convergencia del objetivo o el resultado desconocido |
| `executePipeline({runId, id, expectedRevision, params?})` | Preparar e iniciar mediante el mismo contrato de ID de ejecución estable |
| `cancelRun({runId})` | Solicitar la cancelación y esperar la ejecución en propiedad |
| `getRunStatus({runId})` | Una ejecución con salida acotada por paso y diagnósticos |
| `listRuns({pipelineId?, limit?})` | Resúmenes históricos acotados; excluye la salida de los pasos y los parámetros |
| `inspectPhysicalRestore({project, stack, ...})` | Inspeccionar un ensayo de restauración física de PostgreSQL y su evidencia registrada |

Consulte [Automatización con Xec](./automation.md) para conocer los límites de ejecución, la revisión de revisiones, la cancelación y la recuperación ante fallos. Un paso `kind: "release"` contiene un `PipelineReleaseTarget`: proyecto registrado, stack, aplicación, identidad del artefacto productor y punto de entrada compilado relativo al paquete. El propietario residente verificado proporciona el ejecutable. Los registros `PipelineReleaseExecution` por intento mantienen la evidencia de la instalación y del propietario observada separada de la definición guardada. Consulte [pasos de lanzamiento fijados](./automation.md#execute-a-pinned-release). Un proceso hijo no constituye un entorno aislado (sandbox) para código de agente no confiable.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` es solo para administradores (`admin`): captura declaraciones de arranque en procesos secundarios acotados y persiste la última instantánea exitosa. Devuelve `refreshed` y `failures` por aplicación, conservando los metadatos anteriores en caso de fallo. Las operaciones de lector (`viewer`) `getTopology` y `getTopologyWorkspace` informan el origen de la declaración, la hora de captura y las advertencias de cobertura sin importar código de arranque. Consulta [cobertura de declaraciones](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` es una operación explícita para lectores (`viewer`). Compara los hashes de archivos retenidos y los recuentos de bytes con el catálogo de versiones, informa puntos de entrada instalados modificados y metadatos de compilación del framework, y nunca crea recibos de lanzamiento. Su contraparte en el nodo, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, acepta claves canónicas de inventario del propietario y admite lectores humanos además de identidades de servicio de clúster autenticadas. Ambas son de solo lectura, acotadas y ausentes del sondeo de estado. Consulta [evidencia de versión](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` es una operación para lectores (`viewer`). Devuelve comprobaciones de requisitos previos con marca de tiempo, cambios planificados y cobertura explícita no verificada sin aprovisionar ni importar arranques de aplicaciones. Los nombres de configuración importados se resuelven en el mismo ámbito de ejecución que Start; el informe conserva los nombres públicos del proyecto y del stack. Los lectores concurrentes comparten una inspección en curso. Consulta [preparación antes del inicio](./console.md#stacks).

El registro de proyectos y stacks expone comprobaciones de versiones, operaciones de cuentas, propiedad de la infraestructura y recibos del ciclo de vida por nodo.

| Categoría de método | Métodos |
| ------------------- | ------- |
| Proyectos | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Aplicaciones y topología del proyecto | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Espacio de trabajo de destino | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Inventario de stacks | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Ciclo de vida | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Propiedad de la infraestructura | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Configuración del host | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Cuentas del stack | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Detención y reanudación en el destinatario | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Enrutamiento y traspaso en el destinatario | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Ubicación | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Preparación de versiones | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migración y recuperación | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Despliegue | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` y `migrateRelease` (solo para administradores) revisan y ejecutan migraciones de versiones locales preparadas frente a enlaces de PostgreSQL retenidos con libros de registro por programa (rechazados por `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (solo para administradores) vincula contadores de intentos de un solo uso del controlador para el envío reanudable de versiones, y `checkRelease`/`deployReviewedRelease` aceptan `applicationChange` (`{ add }` o `{ returnOf }`) bajo `infrastructure: 'preserve'`.

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
es solo para administradores. Sin `review`, previsualiza una recarga de la puerta de enlace del árbol de trabajo local
para un único cambio de `lua/*.lua` entre dos commits de Git distintos de 40 caracteres
frente al checkout montado y el contenedor preservado (`operation: 'reload'` o
`'adopt'`). Pasar `retainedStop` (el UUID v4 en minúsculas de la detención
`--keep-infrastructure` completada actual en un stack local deshabilitado) revisa una puerta de enlace
de checkout en frío sin lanzar aplicaciones (`savedStart: null`,
`launch: 'separate-review-required'`). Pasar el resumen `review` SHA-256 de 64 caracteres devuelto
aplica esa transición exacta y audita
`project.infrastructure.reload-gateway` (incluido `retainedStop` cuando está presente)
sin registrar rutas locales, contenidos de archivos ni observaciones de workers.

`reviewGatewayPreparation` y `retryPublishedApplications` (ambas solo para administradores)
coordinan la recuperación revisada tras una carga directa rechazada de la puerta de enlace.
`reviewGatewayPreparation` verifica ambos árboles de aplicaciones instaladas, el selector
directo, la generación en servicio y la evidencia de rechazo bajo una concesión de host, devolviendo
`{ gatewayReview }`. Pasar `gatewayReview` a `retryPublishedApplications`
realiza un único reintento solo estático sin reinstalar aplicaciones, cambiar
el selector ni recargar la puerta de enlace.

`updateProject({ name, path })` cambia la ubicación registrada conservando el
nombre del proyecto, el historial de registro, la configuración de stacks habilitados y el espacio de nombres del espacio de trabajo.
El nombre base del directorio no es una solicitud de cambio de nombre. Detén los stacks en ejecución o en inicio antes
de mover un proyecto a otro directorio de versión. La configuración se recarga desde la
nueva ruta en el siguiente inicio. Una ruta rechazada deja el registro sin cambios.
Usa un directorio de versión inmutable para las actualizaciones; de lo contrario, un enlace simbólico mutable `current` puede
provocar que las definiciones de procesos y las identidades de paquetes instalados no coincidan.

Roles: todas las lecturas (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) requieren
`viewer`; `startStack`, `stopStack` y `resumeInstalledStack` requieren `operator`; las operaciones CRUD de proyecto
(`addProject`, `updateProject`, `removeProject`) y CRUD de stack
(`createStack`, `deleteStack`) requieren `admin`. Las mutaciones de destino (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) también requieren `admin`. Persisten la intención de destino,
no la configuración de despliegue ejecutable. Consulta el [contrato del espacio de trabajo](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` y
`stopStack({ project, stack, review?, keepInfrastructure? })` comparten el mismo modo booleano
estricto. Si se omite o es `false`, elimina los contenedores del stack después de que las aplicaciones
se detengan; `true` los conserva junto con su propiedad. Las cadenas, números y `null` no son
válidos. El modo forma parte del resumen de revisión, el plan del nodo y el permiso firmado del clúster;
cambiarlo invalida la revisión. Un recibo de retención confirmado registra
`keepInfrastructure: true`, `keptContainers` y una lista `removedContainers` vacía.
El campo público `stopOperation.keepInfrastructure` mantiene el modo seleccionado entre recargas
de página y de backend. La retención preserva la selección de versión, pero deshabilita el inicio automático
de aplicaciones, al igual que una detención completa. No añade una ruta de ejecución exclusiva para administradores
ni otorga permiso de mutación a un lector.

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

Sincronización de estado entre daemons (de servicio a servicio, utilizada en
modo clúster).

| Método | Efecto |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Extraer datos de sincronización pendientes |
| `issueAlertDrill()` | Encolar un incidente de prueba marcado en el worker para el controlador autenticado |
| `inspectAlertDrill(ticket)` | Leer evidencia del worker para el ticket original. Ambos métodos de simulacro requieren `service_role`. |
| `ackDrained({ids, receipt?})` | Confirmar lo que el llamador ha tomado de forma duradera |
| `getSyncStatus()` | Estado actual de sincronización |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Leer una página acotada de métricas históricas retenidas; identidad de administrador o de servicio |
| `acknowledgeReconciliation({proofs})` | Liquidar evidencia retenida frente a pruebas de base de datos vinculadas al payload (solo identidad de servicio) |

`drainBuffer` y `readUnverifiedMetrics` aceptan administradores y máquinas autenticadas. Solo `service_role` puede confirmar un lote extraído o liquidar evidencia histórica. Los administradores inspeccionan y reparan registros mediante `OmnitronNodes.reconcileNodeMetrics` en el controlador. La inspección es el comportamiento predeterminado. Pasa `restore: true` para reparar. El controlador vincula cada lote a su conexión de nodo autenticada. Todos los roles de lectura de Console y la máquina autenticada pueden llamar a `getSyncStatus`.

La replicación en producción utiliza la conexión de malla autenticada del maestro para extraer
lotes de `drainBuffer` desde cada esclavo. El maestro ingiere un lote antes de llamar a
`ackDrained`; las entradas pendientes permanecen disponibles para reintentos hasta ser confirmadas.
Las entradas rechazadas permanecen pendientes. Las entradas descartadas permanentemente se registran como
errores y se confirman explícitamente.

Inspecciona las entradas pendientes, la última
confirmación, la accesibilidad del nodo y los registros de la malla al diagnosticar la replicación.
Una lectura no disponible es desconocida, no una cola pendiente vacía.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inventario del host.

| Método | Efecto |
| ------ | ------ |
| `getSnapshot({ fresh?, section? }?)` | CPU del host, memoria, puntos de montaje, interfaces externas, contenedores y daemon en ejecución. Una lectura actualizada espera una única recolección compartida cuando la instantánea en caché ha envejecido; pasa `{ fresh: true, section: 'disks' }` para obtener un `DiskSnapshot` ligero. |

La aplicación web utiliza esto para la tarjeta de información del host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Método | Rol | Efecto |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Estadísticas de retransmisión para lectores autorizados y pares de máquina en el maestro |
| `previewReset({ scope })` | `admin` | Previsualiza los tamaños de las tablas afectadas (`TelemetryResetPreview`) y emite un UUID de revisión de un solo uso válido durante 2 minutos |
| `resetHistory({ scope, review })` | `admin` | Verifica la revisión vinculada, trunca la(s) tabla(s) seleccionada(s) y confirma el recibo de auditoría `telemetry.reset` en una sola transacción (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Busca el `TelemetryResetResult` confirmado (o `null`) tras la pérdida de una respuesta de confirmación |

Los trabajadores utilizan el protocolo autenticado `OmnitronSync` para la replicación de registros y métricas; un controlador acusa recibo de los datos confirmados (consulta [evidencia de replicación](./cluster.md)).

Las operaciones de restablecimiento requieren un controlador PostgreSQL con el almacenamiento de auditoría habilitado (los trabajadores/esclavos y los daemons solo con SQLite las rechazan). Cada revisión está vinculada al `userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) y a la identidad de base de datos/tabla (`oid` y `pg_relation_filenode`) del invocador, caduca tras 120 segundos y se consume antes de que comience la ejecución en la base de datos.

Los DTO compartidos y los guardias de tipo en tiempo de ejecución se exportan desde `@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`, `TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`, `TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`, `isTelemetryReview`, `isTelemetryResetPreview` y `isTelemetryResetResult`. Consulta [`omnitron telemetry reset`](./cli.md#telemetry-reset) y [Restablecimiento del historial de telemetría](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Los controladores, los trabajadores y los daemons independientes informan de su participación. Un controlador inscrito informa además de su concesión (lease) de PostgreSQL.

| Método | Efecto |
| --- | --- |
| `getClusterState()` | Autoridad, motivo, época durable, vigencia de la concesión, líder observado y recuento de pares |
| `stepDown()` | Degradarse localmente y liberar la época de este controlador |
| `isLeader()` | Si este nodo mantiene una concesión vigente confirmada |

Todas las lecturas requieren el rol viewer/operator/admin o una identidad de servicio del plano de control. La degradación requiere un administrador. Se han eliminado los antiguos métodos anónimos de votación y latido. Una observación de concesión no constituye una barrera (fence) para efectos remotos; consulta [coordinación del clúster](./cluster.md).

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

| Rol         | Miembros                           | Capacidad típica |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Inspección de solo lectura |
| `operator`  | `operator`, `admin`                | Ciclo de vida + escalado |
| `admin`     | solo `admin`                       | Ejecución arbitraria, automatización, SSH, apagado, secretos, cambios de rol |
| anónimo     | cualquiera con acceso al socket    | `ping` y endpoints públicos de inicio de sesión/sesión |

Los métodos en el mismo servicio pueden variar en rol:
- `OmnitronAuth.signIn` es anónimo;
  `OmnitronAuth.getActiveSessions` requiere cualquier invocador autenticado
  (`@Public({ auth: true })`), operando sobre la propia identidad del invocador
  — no está restringido a administradores.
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

El mismo código funciona contra un daemon remoto cambiando la URL (`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` también exporta utilidades compartidas del plano de control, entre ellas `isLostRpcAcknowledgement` (que distingue la pérdida ambigua de transporte de un rechazo RPC confirmado), `LONG_REQUEST_TIMEOUT`, `FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`, `defaultProjectStarterNeeds`, `isProjectStarterNeeds` y `projectStarterOptions`.

### Declaraciones de arranque solo para solicitudes — `defineRequestOnly` {#define-request-only}

Cuando un artefacto de arranque sellado debe aceptar solicitudes en un desplazamiento de puerto modificado mientras difiere las tareas en segundo plano con efectos secundarios hasta una verificación explícita, exporta su definición con `defineRequestOnly(input, spec)` desde `@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Filtra los módulos exclusivamente en segundo plano sin puertos de escucha ni topología expuesta, aplica `spec.portOffset` y sella los ganchos del ciclo de vida para que los lectores de metadatos y los propietarios de procesos ordinarios no puedan iniciar accidentalmente trabajadores diferidos.

## Antipatrones {#anti-patterns}

- **Invocar métodos mutantes sobre el plano TCP público sin RBAC.** Los métodos de nivel operator cambian el estado de la aplicación; exponlos solo detrás de la autenticación adecuada.
- **Llamadas de larga duración sobre RPC.** Algunos métodos (despliegue, restauración de copias de seguridad) pueden tardar minutos; prefiere patrones de disparar y olvidar (iniciar la ejecución y consultar el estado periódicamente) frente a una llamada RPC mantenida abierta.
- **Enviar telemetría sin autenticar al daemon.** Los trabajadores gestionados retienen las entradas de replicación en su bandeja de salida. Supervisa la entrega mediante el nodo registrado y sus recibos de persistencia.
- **Tratar `OmnitronSync` como una API pública.** Es infraestructura interna de daemon a daemon. Su forma puede cambiar entre versiones sin previo aviso.

## Servicios de lanzamientos y auditoría {#release-and-audit-services}

`OmnitronRelease` proporciona `preflight`, `list`, `get`, `getLog`, `builds`, `getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` y `deployments`. Los operadores pueden usar `previewTests` para inspeccionar una selección de pruebas en la revisión del proyecto solicitada antes de iniciar una compilación. `prune` (solo para administradores) acepta un ámbito opcional `project`, protege las selecciones activas de stacks (`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease` y evidencia de trabajadores o consumidores) junto con el historial de auditoría, rechaza el parámetro heredado `apply: true` y requiere el resumen hexadecimal `review` de 64 caracteres devuelto por su vista previa antes de eliminar artefactos. La ejecución de compilaciones y el estado de los artefactos están separados del historial de despliegues. Consulta [Lanzamientos y verificación](./releases.md) para conocer el flujo de trabajo.

`OmnitronAudit` expone `available` y `list`, ambos restringidos a administradores. Comprueba la disponibilidad antes de interpretar un resultado vacío como prueba de que no se realizó ninguna operación. El registro de auditoría documenta quién solicitó cambios en el plano de control y sus resultados.

## Administración de la consola y SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Consulta [Acceso a la consola](./access.md) para conocer las transacciones, la auditoría y la revocación.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Consulta [Espacio de trabajo SSH](./terminal.md) para la propiedad, la verificación de hosts y la E/S binaria acotada. Ambos servicios están registrados en un maestro; no son API de gestión de usuarios de la aplicación.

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
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | identidad de servicio autenticada en la malla |

`OmnitronFiles` es la API de administración exclusiva del maestro: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Cada llamada revalida la autoridad humana; las mutaciones y las lecturas de contenido requieren intención de auditoría.

`OmnitronFileNode.invoke` se ejecuta en cada nodo y acepta el protocolo de archivos tipado v1 únicamente para pares de servicio autenticados del plano de control. Implementa el acceso al sistema operativo, el almacenamiento provisional privado y los recibos de escritura durables. No es un proxy RPC para navegadores o aplicaciones. Consulta [Espacio de trabajo de archivos](./files.md).


Las operaciones de detención, reanudación, enrutamiento y traspaso en el destinatario en `OmnitronProject` aceptan únicamente una credencial de máquina autenticada. `stopStack` y `resumeInstalledStack` las coordinan en nombre de un operador. Los nodos verifican la propiedad y la admisión antes de aplicar un efecto. Sus recibos durables quedan disponibles para el controlador tras una interrupción del transporte.

`OmnitronProject` también coordina migraciones aditivas revisadas de PostgreSQL mediante seis métodos (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`), delegando el aislamiento de escritura (writer fencing) y la persistencia durable de resultados al servicio local independiente por socket Unix del destinatario `OmnitronPreservedDataOwner` (`serveMigrationDataOwner` de `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` expone además `markNotificationsRead` (e `inboxFor` en `notifications`) junto con `OmnitronAlerts.markNotificationsRead` para sincronizar los recibos de lectura de la bandeja de entrada privada a través de Netron (`daemon.inbox_changed`). Las mutaciones de contenedores en `OmnitronInfra` aceptan `ManagedContainerTarget` (`expectedContainerId`) para que una acción obsoleta no pueda actuar sobre un contenedor recreado. Consulta [Migraciones aditivas revisadas de PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

## Véase también {#see-also}

- [Daemon](./daemon.md) — el servicio `OmnitronDaemon` + modelo de autenticación
- [Arquitectura](./architecture.md) — dónde residen estos servicios
- [CLI](./cli.md) — la mayoría de los comandos corresponden directamente a un método aquí
- [Consola](./console.md) — la aplicación web utiliza los mismos servicios
