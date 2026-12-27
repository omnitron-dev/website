---
sidebar_position: 6
id: "es/omnitron/services-reference"
slug: "/es/docs/omnitron/services-reference"
title: "Referencia de servicios"
description: "Cada servicio RPC expuesto por el demonio: nombres, métodos y roles."
locale: "es"
canonicalId: "omnitron/services-reference"
canonicalSha256: "26d180535d4e0957"
---

# Referencia de servicios {#services-reference}

Consulte a continuación el ID de servicio y el recuento de métodos públicos para la [fuente indexada](../reference/api-index.mdx). Los roles, las restricciones de transporte y los módulos habilitados determinan qué llamadas puede realizar un cliente. Un administrador local y un par inscrito utilizan servicios diferentes para revisar una transferencia de flujo. [Autenticación del demonio](./daemon.md#auth-flow)

Vuelva a comprobar esta página desde la raíz del repositorio del sitio web, reemplazando la ruta de ejemplo
por su copia local del código fuente de Omni obtenida por separado:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

La comprobación lee cada clase de servicio y sus propios métodos `@Public` del demonio y del servicio de salud importado de Titan, y luego los compara con la tabla. Consulte las
[instrucciones de descarga del código fuente](../community/contributing.md#work-on-the-documentation).

## Índice rápido {#quick-index}

| Archivo | ID de servicio (Netron) | Métodos | Control de rol (típico) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | lectura del plano de control (estado); administrador Unix local (dirección de control y publicación de Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (permisos efectivos) + admin (cuentas) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + sesión humana activa / CLI local de confianza |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 8 | viewer (lectura) + operator (modificación) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | mixto (5 allowAnonymous; 2 autenticados) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (lectura) + admin (modificación) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (historial) + operator (despliegue/reversión) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (suscripción, cancelación de suscripción, estadísticas) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Lecturas de viewer y cambios de inventario de operator |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 12 | Los operadores previsualizan grafos y envían propuestas de sala. Los administradores gestionan las activaciones y entregas. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | El administrador prepara, invita, revoca, entrega y comprueba el recibo del controlador receptor. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Identidad de servicio inscrita y admisión de transferencia para sondeo y recibo entre pares. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Inventario para viewer, control de contenedores para operator, acciones restringidas de host y puerta de enlace |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer para consultas de registros y estadísticas, `service_role` para `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Inventario para viewer, operaciones de paquetes para operator, reparación, simulacros y transiciones del sistema para admin |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Cada operación comprueba su identidad inscrita, firma o prueba específica de ceremonia. [Recuperación de propietario](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + sesión humana activa / CLI local de confianza |
| `project.rpc-service.ts` | `OmnitronProject` | 80 | Lecturas y revisiones para viewer, inicios/detenciones para operator, el administrador gestiona registros y las credenciales de máquina ejecutan el protocolo de destinatario |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventario para viewer, vista previa de pruebas, registros, compilación y atestación para operator, poda y anulaciones para admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrador de instancia a través del socket Unix local privado. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Acciones de sala para operator, herramientas de ámbito de turno y adaptadores conectados localmente. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Lecturas del plano de control, reparación restringida y operaciones de simulacro exclusivas para máquinas |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 1 | Estadísticas de retransmisión autenticadas |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (lectura); operator/admin (ingesta) |

La participación en el clúster se expone en controladores, workers y demonios independientes:

| Archivo | ID de servicio (Netron) | Métodos | Control de rol |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | lecturas autenticadas y renuncia de administrador |

Además del supervisor principal:

| Archivo | ID de servicio | Métodos | Control de rol |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | mixto — consulte [Demonio](./daemon.md#rpc-surface--omnitrondaemon-service) |

El demonio expone su fachada de métricas protegida por roles e importa el servicio de salud de Titan:

| Archivo | ID de servicio | Métodos | Control de rol |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Lecturas de viewer/plano de control (incluido `getStorageStatus`); `flush` para operator/plano de control; `cleanup` y `evictApp` para admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` y `ready` públicos, 5 métodos detallados requieren acceso de lectura del plano de control |

`OmnitronMetrics` requiere autorización para cada método. Use `omnitron doctor` para comprobar qué métodos de diagnóstico expone un demonio en particular a una conexión no autenticada. Informa la exposición observada como `auth.anonymous-surface`.

## Convención de nomenclatura {#naming-convention}

La mayoría de los ID de servicio utilizan la forma PascalCase `Omnitron<Subsystem>` sin
sufijo de versión. `Health@1.0.0` es la excepción y no se va a
renombrar: el ID es la forma versionada propia de Netron, declarada por
`@omnitron-dev/titan-health` para cada aplicación que importa el
módulo, por lo que no corresponde a omnitron cambiarlo. Consúltelo con el sufijo
incluido.

## Qué enumera `availableServices` {#what-availableservices-lists}

Cuando falla una llamada a `query_interface`, el demonio registra los ID que sí tiene.
Esa lista es un **superconjunto** de esta página: las aplicaciones gestionadas registran
sus propios servicios en el mismo registro de Netron. Una aplicación puede
registrar `TransformWorker` junto con los propios servicios del demonio.
Un nombre en esa lista no es prueba de que sea un servicio del demonio, y su ausencia
en esta página no es prueba de una omisión.

Consulte los servicios mediante el mecanismo de interfaz estándar de Netron:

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

Cada subsección enumera los métodos a los que puede llamar directamente. Para consultar
los tipos completos de parámetros y retorno, consulte `src/services/<name>.rpc-service.ts`
y los tipos de `src/shared/dto/` que importa.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Reglas de alerta y envío para umbrales definidos por el operador (la métrica
supera un valor, la aplicación falló N veces, etc.).

| Método | Efecto |
| ------ | ------ |
| `getRules()` | Todas las reglas de alerta |
| `createRule(...)` | Definir una nueva regla |
| `updateRule({id, updates})` | Actualizar parcialmente una regla |
| `deleteRule({id})` | Eliminar una regla |
| `getEvents({ruleId?, status?, limit?})` | Eventos de alertas activadas |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Marcar como reconocida |
| `getActiveAlerts()` | Alertas actualmente activas sin resolver |
| `getSummary()` | Recuentos agregados (abiertas / reconocidas / resueltas) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Autenticación de usuarios, gestión de sesiones y emisión de JWT.

| Método | Efecto |
| ------ | ------ |
| `signIn(credentials)` | Iniciar una sesión; devuelve JWT + ID de sesión |
| `validateToken({token})` | Verificar un JWT; devuelve reclamaciones (claims) |
| `validateSession({sessionId})` | Verificar un ID de sesión |
| `refreshSession({sessionId})` | Renovar la expiración de la sesión |
| `signOut({sessionId})` | Cerrar la sesión |
| `getActiveSessions()` | Listar las sesiones activas propias del llamador |
| `changePassword({oldPassword, newPassword})` | Cambio de contraseña de autoservicio |

`signIn`, `validateToken`, `validateSession`, `refreshSession` y
`signOut` son todos `allowAnonymous` (el ID de sesión o token es la
credencial). `getActiveSessions` y `changePassword` son
`@Public({ auth: true })` — cualquier llamador autenticado, operando sobre
su propia identidad (sin restricción al rol admin).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Copia de seguridad, restauración y programación de bases de datos.

| Método | Efecto |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Copia de seguridad puntual de una base de datos |
| `createArtifactBackup({project, stack, kind, bucket?})` | Capturar `storage-objects` (bucket explícito) o `tor-keys` de un stack |
| `createAllBackups(...)` | Hacer copia de seguridad de cada base de datos registrada |
| `createFullBackup(...)` | Copia de seguridad completa incluyendo estado fuera de la base de datos |
| `listBackups({database?})` | Listar las copias de seguridad disponibles |
| `restoreBackup({backupId, operationId?})` | Restaurar desde una copia de seguridad |
| `deleteBackup({backupId})` | Eliminar un archivo de copia de seguridad |
| `setSchedule({database, cron})` | Configurar copias de seguridad recurrentes |
| `getSchedule({database})` | Leer la programación actual |
| `listSchedules()` | Todas las programaciones configuradas |
| `getBackupStatus()` | Presupuesto efectivo de transferencia de bases de datos, resultados de programación, próximas ejecuciones y cobertura de stacks |
| `removeSchedule({database})` | Eliminar una programación |
| `listOperations()` | Recibos pendientes de copia de seguridad y restauración, incluidas copias de seguridad desconocidas revisadas |
| `getOperation({id})` | Leer un recibo de operación retenido, o `null` si no existe |
| `cancelOperation({id, revision})` | Solicitar la cancelación de la revisión exacta de la operación revisada |
| `reconcileOperation({id, revision})` | Inspeccionar la evidencia de ejecución retenida tras perderse la propiedad del backend; nunca vuelve a ejecutar el efecto |
| `acknowledgeUnknownBackup({id, revision, reason})` | Registrar la decisión de un administrador de permitir una nueva copia de seguridad preservando el resultado desconocido y la restricción de restauración; disponible desde la versión 0.4.13 |

Controlado por los comandos `omnitron backup`. Las lecturas (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) requieren
`viewer`; cada mutación requiere `admin`.

Un ID de operación identifica un único intento;
reutilizarlo no vuelve a ejecutar la copia de seguridad ni la restauración. Lea el recibo más reciente
antes de cancelar o conciliar: una revisión modificada será rechazada. La cancelación
puede devolver `cancelling` o `unknown` mientras la finalización no esté confirmada, y no
deshace las escrituras en la base de datos ya aplicadas por una restauración. La conciliación observa el
recurso de ejecución registrado; no puede inferir el éxito a partir de un proceso ausente ni
volver a ejecutar una operación no confirmada. La revisión administrativa registra al actor autenticado
y la revisión exacta; no certifica un archivo ni detiene a un ejecutor. Consulte
[revisión de copias de seguridad desconocidas](./cli.md#backup-unknown-review) para conocer la admisión en línea/fuera de línea
y el requisito de entorno de ejecución compatible.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Acceso de compatibilidad a registros de operaciones heredados por aplicación.

| Método | Efecto |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Rechaza la operación: usa el flujo de trabajo de despliegue de release/stack |
| `rollback({app, deployedBy?})` | Rechaza la operación antes de cualquier mutación; selecciona el release anterior mediante el flujo de trabajo de stack |
| `getHistory({app?, limit?})` | Registros de operaciones heredados retenidos; las etiquetas no constituyen evidencia de artefactos |
| `listDeployableApps()` | Lista vacía: no hay ningún ejecutor de artefactos por aplicación instalado |

Las etiquetas de estrategia históricas se conservan como solicitudes registradas, no como evidencia de un despliegue implementado.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Descubrimiento de destinos gestionados por Omnitron en Docker y SSH.

| Método | Efecto |
| ------ | ------ |
| `discoverContainers()` | Escanea Docker local |
| `discoverNodes({hosts})` | Escanea por SSH los hosts indicados |
| `scanAll()` | Escaneo combinado |

Utilizado por `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Bus de eventos entre procesos sobre Netron. La aplicación web se suscribe aquí para
recibir actualizaciones de interfaz en vivo.

| Método | Efecto |
| ------ | ------ |
| `subscribe({channels, ...})` | Registra un suscriptor; devuelve `subscriberId` |
| `unsubscribe()` | Elimina la suscripción perteneciente a la conexión que realiza la llamada |
| `getStats()` | Recuento de suscriptores |

Los tres métodos admiten visualizadores. La publicación es interna al demonio.

### `OmnitronFleet` — `fleet.rpc-service.ts` {#omnitronfleet--fleetrpc-servicets}

Operaciones de flota entre nodos: registrar nodos, drenar y asignar roles.

| Método | Efecto |
| ------ | ------ |
| `listNodes()` | Todos los nodos registrados |
| `getNode({nodeId})` | Inspecciona un nodo |
| `getSummary()` | Estado de salud agregado / recuentos |
| `registerNode(registration)` | Añade un nodo a la flota |
| `removeNode({nodeId})` | Elimina un nodo |
| `setRole({nodeId, role})` | Promueve / degrada un nodo |
| `drainNode({nodeId})` | Drena las cargas de trabajo de un nodo |

Las lecturas (`listNodes`, `getNode`, `getSummary`) requieren `viewer`;
las mutaciones (`registerNode`, `removeNode`, `setRole`, `drainNode`)
requieren `operator`. El planificador registra la vitalidad local en su propio registro.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Sondas activas de estado de salud: ejecuta comprobaciones HTTP / TCP / BD bajo demanda.

| Método | Efecto |
| ------ | ------ |
| `checkApp({appName, port?})` | Sondea una aplicación |
| `checkApps()` | Sondea todas las aplicaciones |
| `checkInfrastructure()` | Sondea Postgres / Redis / etc. |
| `checkAll()` | Informe completo del estado de salud de la plataforma |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inventario de infraestructura aprovisionada, control de contenedores e ingress gestionado por el host.

| Método | Efecto |
| ------ | ------ |
| `getState()` | Estado completo de la infraestructura (contenedores, entorno, redes) |
| `listContainers()` | Todos los contenedores gestionados |
| `getConnectionInfo({service})` | Host / puerto / credenciales resueltos para un servicio lógico |
| `getContainerLogs({container, tail?})` | Muestra las últimas líneas de los registros de un contenedor |
| `startContainer({container})` | Inicia un contenedor gestionado |
| `stopContainer({container})` | Detiene un contenedor gestionado |
| `removeContainer({container})` | Elimina un contenedor gestionado |
| `reviewStack` | Inspecciona una infraestructura de stack existente para su preservación sin reconciliarla |
| `provisionStack` / `inspectHostServices` | Reconcilia o inspecciona la infraestructura en el host que ejecuta la operación |
| `observeHostStartup` | Sondea unidades de host seleccionadas sin leer líneas de comandos, registros ni credenciales |
| `selectGatewayModule` | Verifica y selecciona el módulo Lua revisado en un gateway retenido mientras el destinatario está detenido |
| `configureHostIngress` / `getHostIngress` | Configura la titularidad del ingress o lee el estado configurado/observado |
| `checkHostIngress` / `validateHostIngress` | Inspecciona el cambio propuesto y valida las entradas de publicación |
| `applyHostIngress` / `removeHostIngress` | Publica o elimina el ingress de un titular con comprobaciones de generación |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Restaura un titular o revierte una toma de control usando la generación esperada |
| `recoverHostIngress` | Recupera una publicación de ingress interrumpida |

Los visualizadores pueden leer el inventario y los registros. Iniciar, detener y eliminar contenedores
requiere un operador o administrador. Los detalles de conexión, el aprovisionamiento, la inspección
de hosts y la selección de gateway admiten operadores, administradores y máquinas
autenticadas. La configuración de ingress, la reversión de toma de control y la recuperación requieren `admin`
o `service_role`. Una credencial de servicio otorga únicamente los métodos que la admiten.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integración con Kubernetes.

| Método | Efecto |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Lista pods |
| `getPod({name, namespace?})` | Obtiene un pod |
| `deletePod({name, namespace?})` | Elimina un pod |
| `getPodLogs({name, namespace?, tail?})` | Muestra las últimas líneas de los registros |
| `listDeployments({namespace?})` | Lista deployments |
| `scaleDeployment({name, replicas, namespace?})` | Escala |
| `restartDeployment({name, namespace?})` | Reinicio gradual |
| `listServices({namespace?})` | Lista servicios |
| `execInPod({pod, command, namespace?})` | Ejecuta un comando en un pod |

Controlado por `omnitron k8s ...`. Todos los métodos requieren `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Consulta y transmisión de registros.

| Método | Efecto |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtra registros |
| `getLogStats()` | Tamaño de registros por aplicación y estadísticas de rotación |
| `getIngestionStats()` | Totales ingeridos / descartados y profundidad del búfer |
| `streamLogs({app?, level?, search?, tail?, since?})` | Últimas `tail` entradas, de la más antigua a la más reciente (100 por defecto) |

`omnitron logs` llama a `queryLogs` o `streamLogs`. Ten en cuenta que el
filtro de texto completo es `search`, no `grep`, y que `streamLogs` es un
sondeo: devuelve una página que termina en el momento actual y no mantiene una
suscripción abierta.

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
| Despliegue progresivo de backend gestionado | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Incluye la maquinaria de barra de disponibilidad que la aplicación web usa para dibujar
barras de disponibilidad en verde/amarillo/rojo.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Automatización de Xec y shell, compartida por Console, CLI y MCP local. Desde Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` y los IDs de ejecución estables generados por el llamador comparten un mismo contrato de ejecución durable. Todos los métodos requieren `admin`; las sesiones humanas se revalidan en la frontera del servicio. Las mutaciones deben registrar una intención de auditoría antes de surtir efecto.

| Método | Efecto |
| ------ | ------ |
| `createPipeline(definition)` | Define un pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Reemplaza condicionalmente la definición revisada, preservando su ID y su historial de ejecuciones |
| `getPipeline({id})` | Lee un pipeline, su revisión y su capacidad de actualización condicional |
| `listPipelines()` | Lista todas las definiciones registradas |
| `listWorkspace({project, stack?, limit?})` | Devuelve las definiciones y los resúmenes históricos de ejecuciones para el espacio de trabajo seleccionado. Las definiciones usan sus destinos actuales y las ejecuciones usan los destinos registrados en la admisión. |
| `deletePipeline({id})` | Elimina un pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Persiste una solicitud estable sin ejecutarla |
| `startRun({runId, expectedDigest, params?})` | Reclama una sola vez la solicitud revisada o recupera su recibo existente |
| `resumeRun({runId, expectedDigest, params?})` | Continúa desde el punto de control revisado, preservando el trabajo completado y bloqueando efectos inciertos |
| `reconcileRun({runId})` | Inspecciona recibos de lanzamiento remotos sin despacho, conservando la convergencia del destino o el resultado desconocido |
| `executePipeline({runId, id, expectedRevision, params?})` | Prepara e inicia a través del mismo contrato de ID de ejecución estable |
| `cancelRun({runId})` | Solicita la cancelación y espera a la ejecución bajo su titularidad |
| `getRunStatus({runId})` | Una ejecución con salida por paso acotada y diagnósticos |
| `listRuns({pipelineId?, limit?})` | Resúmenes de historial acotados; excluye la salida de los pasos y los parámetros |

Consulta [Automatización con Xec](./automation.md) para ver los límites de ejecución, la revisión de versiones, la cancelación y la recuperación ante fallos. Un paso `kind: "release"` lleva un `PipelineReleaseTarget`: proyecto registrado, stack, aplicación, identidad de artefacto productor y entrada compilada relativa al paquete. El titular residente verificado proporciona el ejecutable. Los registros `PipelineReleaseExecution` por intento mantienen la evidencia de instalación y titular observada separada de la definición guardada. Consulta [pasos de release fijados](./automation.md#execute-a-pinned-release). Un proceso hijo no es un entorno aislado para código de agente no confiable.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` es solo para administradores: captura las declaraciones de arranque en procesos hijos acotados y persiste la última instantánea exitosa. Devuelve `refreshed` y `failures` por aplicación, conservando los metadatos anteriores en caso de fallo. Las operaciones de visor `getTopology` y `getTopologyWorkspace` informan la fuente de declaración, la hora de captura y las advertencias de cobertura sin importar código de arranque. Consulta [cobertura de declaraciones](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` es una operación explícita de visor. Compara los hashes de archivos retenidos y los recuentos de bytes con el catálogo de versiones, informa los puntos de entrada instalados modificados y los metadatos de compilación del framework, y nunca crea recibos de lanzamiento. Su contraparte de nodo, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, acepta claves canónicas de inventario de propietario y admite lectores humanos además de identidades autenticadas de servicio de clúster. Ambas son de solo lectura, acotadas y están ausentes del sondeo de estado. Consulta [evidencia de versión](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` es una operación de visor. Devuelve comprobaciones de requisitos previos con marca de tiempo, cambios planificados y cobertura explícita no verificada sin aprovisionar ni importar arranques de aplicación. Los nombres de configuración importados se resuelven al mismo ámbito de ejecución que Start; el informe conserva los nombres públicos del proyecto y del stack. Los lectores concurrentes comparten una inspección en curso. Consulta [preparación antes del inicio](./console.md#stacks).

El registro de proyectos y stacks expone comprobaciones de versiones, operaciones de cuentas, propiedad de la infraestructura y recibos del ciclo de vida por nodo.

| Categoría de método | Métodos |
| ------------------- | ------- |
| Proyectos | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Aplicaciones y topología del proyecto | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Espacio de trabajo objetivo | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Inventario de stacks | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Ciclo de vida | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Propiedad de infraestructura | `refreshInfrastructureOwnership`, `revalidateStack`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Configuración del host | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Cuentas de stack | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Detención y reanudación de destinatario | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Enrutamiento y traspaso de destinatario | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Ubicación | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Preparación de versión | `prepareRemoteReleaseSource`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migración y recuperación | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations` |
| Despliegue | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`updateProject({ name, path })` cambia la ubicación registrada conservando el nombre del proyecto, el historial de registro, la configuración de stacks habilitados y el espacio de nombres del entorno de trabajo. El nombre base del directorio no es una solicitud de cambio de nombre. Detén los stacks en ejecución o en inicio antes de mover un proyecto a otro directorio de versión. La configuración se recarga desde la nueva ruta en el siguiente inicio. Una ruta rechazada deja el registro sin cambios. Utiliza un directorio de versión inmutable para las actualizaciones; de lo contrario, un enlace simbólico mutable `current` puede hacer que las definiciones de proceso y las identidades de paquetes instalados no coincidan.

Roles: todas las lecturas (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) requieren el rol `viewer`; `startStack`, `stopStack` y `resumeInstalledStack` requieren `operator`; el CRUD de proyectos (`addProject`, `updateProject`, `removeProject`) y el CRUD de stacks (`createStack`, `deleteStack`) requieren `admin`. Las mutaciones de objetivo (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) también requieren `admin`. Estas persisten la intención objetivo, no la configuración ejecutable de despliegue. Consulta el [contrato del espacio de trabajo](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` y `stopStack({ project, stack, review?, keepInfrastructure? })` comparten el mismo modo booleano estricto. Si se omite o es `false`, se eliminan los contenedores del stack después de detener las aplicaciones; `true` los conserva junto con su propiedad. Las cadenas, los números y `null` no son válidos. El modo forma parte del resumen de revisión, del plan de nodo y del permiso de clúster firmado; cambiarlo invalida la revisión. Un recibo de retención confirmado registra `keepInfrastructure: true`, `keptContainers` y una lista `removedContainers` vacía. El campo público `stopOperation.keepInfrastructure` mantiene el modo seleccionado entre recargas de página y del backend. La retención preserva la selección de versión, pero deshabilita el inicio automático de aplicaciones, igual que una detención completa. No añade una ruta de ejecución exclusiva para administradores ni otorga permiso de mutación a un visor.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD de secretos cifrados.

| Método | Efecto |
| ------ | ------ |
| `get({key})` | Descifrar y leer uno |
| `set({key, value})` | Cifrar y almacenar |
| `delete({key})` | Eliminar |
| `list()` | Listar claves (valores ocultos) |

Siempre restringido al rol `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Sincronización de estado entre demonios (servicio a servicio, usada en modo clúster).

| Método | Efecto |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Obtener datos de sincronización pendientes |
| `issueAlertDrill()` | Encolar un incidente de prueba marcado en el worker para el controlador autenticado |
| `inspectAlertDrill(ticket)` | Leer la evidencia del worker para el ticket original. Ambos métodos de simulacro requieren `service_role`. |
| `ackDrained({ids})` | Confirmar lo que el llamador ha tomado de forma durable |
| `getSyncStatus()` | Estado actual de sincronización |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Leer una página acotada de métricas históricas retenidas; identidad de administrador o servicio |
| `acknowledgeReconciliation({proofs})` | Liquidar la evidencia retenida frente a pruebas de base de datos vinculadas al payload (solo identidad de servicio) |

`drainBuffer` y `readUnverifiedMetrics` aceptan administradores y máquinas autenticadas. Solo `service_role` puede confirmar un lote drenado o liquidar evidencia histórica. Los administradores inspeccionan y reparan registros mediante `OmnitronNodes.reconcileNodeMetrics` en el controlador. La inspección es el comportamiento predeterminado. Pasa `restore: true` para reparar. El controlador vincula cada lote a su conexión de nodo autenticada. Todos los roles de lectura de Console y la máquina autenticada pueden llamar a `getSyncStatus`.

La replicación en producción utiliza la conexión de malla autenticada del maestro para extraer lotes de `drainBuffer` de cada esclavo. El maestro ingiere un lote antes de llamar a `ackDrained`; las entradas pendientes permanecen disponibles para reintento hasta que se confirman. Las entradas rechazadas permanecen pendientes. Las entradas descartadas permanentemente se registran como errores y se confirman explícitamente.

Inspecciona las entradas pendientes, la última confirmación, la accesibilidad del nodo y los registros de malla al diagnosticar la replicación. Una lectura no disponible es desconocida, no una cola pendiente vacía.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inventario del host.

| Método | Efecto |
| ------ | ------ |
| `getSnapshot({ fresh? }?)` | CPU del host, memoria, montajes, interfaces externas, contenedores y demonio en ejecución. Una lectura reciente espera a una recopilación compartida cuando la instantánea en caché ha envejecido. |

La aplicación web usa esto para la tarjeta de información del host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()` devuelve estadísticas de retransmisión a lectores autorizados y pares de máquina en el maestro. Los workers utilizan el protocolo autenticado `OmnitronSync` para la replicación de registros y métricas. Un controlador confirma los datos consolidados. Consulta [evidencia de replicación](./cluster.md).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Los controladores, los workers y los demonios independientes informan su participación. Un controlador inscrito informa además su arrendamiento de PostgreSQL.

| Método | Efecto |
| ------ | ------ |
| `getClusterState()` | Autoridad, motivo, época durable, vigencia del arrendamiento, líder observado y recuento de pares |
| `stepDown()` | Degradarse localmente y liberar la época de este controlador |
| `isLeader()` | Si este nodo mantiene un arrendamiento vigente confirmado |

Todas las lecturas requieren viewer/operator/admin o una identidad de servicio del plano de control. La degradación requiere un administrador. Los antiguos métodos anónimos de voto y latido han sido eliminados. La observación de un arrendamiento no constituye un cercado (*fence*) para efectos remotos; consulta [coordinación de clúster](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Ingestión + consulta de trazas distribuidas.

| Método | Efecto |
| ------ | ------ |
| `ingestSpan(span)` | Enviar un único span |
| `ingestBatch({spans})` | Enviar varios |
| `getTrace({traceId})` | Una traza |
| `queryTraces(filter)` | Filtrar por servicio / duración / estado / rango de tiempo |
| `getServiceMap()` | Topología derivada de llamadas entre servicios |

## Resumen de roles de autenticación {#auth-role-recap}

| Rol         | Miembros                           | Capacidad típica |
| ----------- | ---------------------------------- | ---------------- |
| `viewer`    | `viewer`, `operator`, `admin`      | Inspección de solo lectura |
| `operator`  | `operator`, `admin`                | Ciclo de vida + escalado |
| `admin`     | solo `admin`                       | Ejecución arbitraria, automatización, SSH, apagado, secretos, cambios de rol |
| anónimo     | cualquiera con acceso al socket    | `ping` y endpoints públicos de inicio de sesión/sesión |

Los métodos de un mismo servicio pueden variar en rol:
- `OmnitronAuth.signIn` es anónimo; `OmnitronAuth.getActiveSessions` requiere cualquier llamador autenticado (`@Public({ auth: true })`), operando sobre la propia identidad del llamador — no está restringido a administradores.
- `OmnitronProject.listProjects` es de visor; `OmnitronProject.startStack` es de operador; `OmnitronProject.deleteStack` es de administrador.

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

El mismo código funciona contra un demonio remoto cambiando la URL (`tcp://server:9700`).

## Antipatrones {#anti-patterns}

- **Llamar a métodos de mutación a través del plano TCP público sin RBAC.** Los métodos de nivel de operador cambian el estado de la aplicación; exponlos únicamente detrás de una autenticación adecuada.
- **Llamadas de larga duración en RPC.** Algunos métodos (despliegue, restauración de copias de seguridad) pueden ejecutarse durante minutos; prefiere patrones *fire-and-forget* (iniciar la ejecución y sondear el estado) frente a una llamada RPC mantenida abierta durante mucho tiempo.
- **Enviar telemetría no autenticada al demonio.** Los workers gestionados retienen las entradas de replicación en su buzón de salida (*outbox*). Supervisa la entrega mediante el nodo registrado y sus recibos de persistencia.
- **Tratar `OmnitronSync` como una API pública.** Es infraestructura interna de comunicación entre demonios. Su forma puede cambiar entre versiones sin previo aviso.

## Servicios de lanzamiento y auditoría {#release-and-audit-services}

`OmnitronRelease` proporciona `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` y
`deployments`. Los operadores pueden usar `previewTests` para inspeccionar una selección de pruebas en la
revisión del proyecto solicitada antes de iniciar una compilación. La ejecución de compilaciones y el estado de los artefactos están separados del historial de
despliegues. Consulta [Lanzamientos y verificación](./releases.md) para ver el flujo de trabajo.

`OmnitronAudit` expone `available` y `list`, ambos restringidos a administradores.
Comprueba la disponibilidad antes de interpretar un resultado vacío como prueba de que no
se realizó ninguna operación. El registro de auditoría guarda quién solicitó cambios en el
plano de control y sus resultados.

## Administración de Console y SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Consulta [Acceso a Console](./access.md) para obtener información sobre transacciones, auditoría y revocación.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Consulta [Espacio de trabajo SSH](./terminal.md) para conocer los detalles sobre propiedad, verificación de hosts y E/S binaria acotada. Ambos servicios están registrados en un maestro; no son APIs de gestión de usuarios de la aplicación.


## Servicios del espacio de trabajo de archivos {#file-workspace-services}

| Archivo | ID de servicio | Métodos | Restricción de rol |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | administrador + sesión humana activa / CLI local de confianza |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | identidad de servicio autenticada en la malla |

`OmnitronFiles` es la API de administración exclusiva del maestro: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Cada llamada revalida la autoridad humana; las mutaciones y las lecturas de contenido requieren intención de auditoría.

`OmnitronFileNode.invoke` se ejecuta en cada nodo y acepta el protocolo de archivos tipado v1 únicamente para pares de servicios autenticados del plano de control. Implementa el acceso al sistema operativo, la preparación privada y los recibos de escritura duraderos. No es un proxy RPC para navegadores ni para aplicaciones. Consulta [Espacio de trabajo de archivos](./files.md).


Las operaciones de detención, reanudación, enrutamiento y traspaso del destinatario en `OmnitronProject` solo aceptan una credencial de máquina autenticada.
`stopStack` y `resumeInstalledStack` las coordinan en nombre de un operador.
Los nodos verifican la propiedad y la admisión antes de aplicar un efecto. Sus recibos
duraderos están disponibles para el controlador después de una interrupción de transporte.

## Véase también {#see-also}

- [Daemon](./daemon.md) — el servicio `OmnitronDaemon` y el modelo de autenticación
- [Arquitectura](./architecture.md) — dónde residen estos servicios
- [CLI](./cli.md) — la mayoría de los comandos corresponden directamente a un método de esta referencia
- [Console](./console.md) — la aplicación web utiliza los mismos servicios
