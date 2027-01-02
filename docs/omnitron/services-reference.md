---
id: "omnitron/services-reference"
slug: "/docs/omnitron/services-reference"
sidebar_position: 6
title: Services reference
description: Every RPC service exposed by the daemon — names, methods, roles.
---

# Services reference

Look up the service id and public method count for the [indexed source](../reference/api-index.mdx) below. Roles, transport restrictions and enabled modules determine which calls a client can make. A local administrator and an enrolled peer use different services to review a flow transfer. [Daemon authentication](./daemon.md#auth-flow)

Re-check this page from the website repository root, replacing the sample path
with your separately obtained Omni source checkout:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

The check reads each service class and its own `@Public` methods from the daemon and the imported Titan health service, then compares them with the table. See the
[source checkout instructions](../community/contributing.md#work-on-the-documentation).

## Quick index {#quick-index}

| File | Service id (Netron) | Methods | Role gate (typical) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | control-plane read (status); local Unix admin (control address and Console publication) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (effective permissions) + admin (accounts) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + live human session / trusted local CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (read + own read receipts) + operator (mutate) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | mixed (5 allowAnonymous; 2 authenticated) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (read) + admin (mutate) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (history) + operator (deploy/rollback) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (subscribe, unsubscribe, stats) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Viewer reads, operator inventory & placement holds (`drainNode`/`resumeNode`), admin offline release |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operators preview graphs and submit room proposals. Administrators manage activations, deliveries and read receipts. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Administrator prepares, invites, revokes, delivers and checks the receiving controller’s receipt. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Enrolled service identity and transfer admission for peer probe and receipt. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 31 | Viewer inventory & storage observations, operator container control, control-plane storage admission, decline/recovery guards & commit acknowledgements, restricted host and gateway actions |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer for log queries and statistics, `service_role` for `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 59 | Viewer inventory, operator bundle operations, admin repair, drills, clean Linux initial installation, system transitions, preparation revalidation and Linux user-manager pair updates |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Each operation checks its enrolled identity, signature or ceremony-specific proof. [Owner recovery](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + live human session / trusted local CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Viewer reads and stop reviews; operator lifecycle, start reviews and release checks; administrator manages registrations, host/migration/placement reviews, local gateway reloads, prepared release migrations, reviewed additive PostgreSQL migrations and machine-credential recipient protocol |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Viewer inventory, operator test preview, logs, build and attestation, admin pruning and overrides |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Instance administrator over the private local Unix socket. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Operator room actions, turn-scoped tools and locally connected adapters. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Control-plane reads, restricted repair and machine-only drill operations |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (read); operator/admin (ingestion) |

Cluster participation is exposed on controllers, workers and standalone daemons:

| File | Service id (Netron) | Methods | Role gate |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | authenticated reads and administrator step-down |

Plus the core supervisor:

| File | Service id | Methods | Role gate |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | mixed — see [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

The daemon exposes its role-protected metrics facade and imports the Titan health service:

| File | Service id | Methods | Role gate |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Viewer/control-plane reads (including `getStorageStatus`); operator/control-plane `flush`; admin `cleanup` and `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | public `live` and `ready`, 5 detailed methods require control-plane read access |

`OmnitronMetrics` requires authorization for every method. Use `omnitron doctor` to check which diagnostic methods a particular daemon exposes to an unauthenticated connection. It reports observed exposure as `auth.anonymous-surface`.

## Naming convention {#naming-convention}

Most service ids use the `Omnitron<Subsystem>` PascalCase shape with no
version suffix. `Health@1.0.0` is the exception, and it is not going to
be renamed: the id is Netron's own versioned form, declared by
`@omnitron-dev/titan-health` for every application that imports the
module, so it is not omnitron's to change. Query it with the suffix
included.

## What `availableServices` lists {#what-availableservices-lists}

When a `query_interface` fails, the daemon logs the ids it does have.
That list is a **superset** of this page: managed applications register
their own services into the same Netron registry. An application can
register `TransformWorker` alongside the daemon's own services.
A name in that list is not evidence of a daemon service, and its absence
from this page is not evidence of a gap.

Query services via Netron's standard interface mechanism:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

The CLI and webapp do exactly this under the hood. Typed client
interfaces for the daemon services are published from
`@omnitron-dev/omnitron/dto/services` (including `IDaemonService`,
`IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`,
`IOmnitronInfraService`, `IOmnitronDeployService`, `IOmnitronNodesService`,
`IOmnitronReleaseService`, `IOmnitronPipelinesService`, `IOmnitronAlertsService`,
`IOmnitronFleetService`, `IOmnitronMetricsService`, `IOmnitronFlowsService`,
`IOmnitronStudioService`, `IOmnitronFilesService`, `ITelemetryResetService`,
and others); private internal daemon/guardian IPC services on dedicated local
Unix sockets (`OmnitronBackendControl`, `OmnitronExecution`, `OmnitronSupervisor`,
`OmnitronPreservedDataOwner`) are not exposed on the public daemon bus.

## Per-service summary {#per-service-summary}

Each subsection lists the methods you can call directly. For full
parameter and return types, refer to `src/services/<name>.rpc-service.ts`
and the `src/shared/dto/` types it imports.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Alert rules + delivery for operator-defined thresholds (metric
exceeds value, app crashed N times, etc.).

| Method | Effect |
| ------ | ------ |
| `getRules()` | All alert rules |
| `createRule(...)` | Define a new rule |
| `updateRule({id, expectedRevision?, ...})` | Patch a rule (optional `expectedRevision` guards concurrent edits) |
| `deleteRule({id, expectedRevision?})` | Remove a rule (`AlertRuleTarget` with optional `expectedRevision`) |
| `getEvents({ruleId?, status?, limit?})` | Fired-alert events |
| `acknowledgeAlert({alertId})` | Mark as acknowledged (acknowledger is derived from the authenticated session) |
| `getActiveAlerts({limit?, inboxFor?})` | Currently firing, unresolved alerts (pass `inboxFor` to project per-user read state) |
| `markNotificationsRead({inboxFor, ids})` | Persist per-user alert inbox read receipts (`viewer`+) |
| `getSummary()` | Aggregate counts (open / acknowledged / resolved) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

User authentication, session management, JWT issuance.

| Method | Effect |
| ------ | ------ |
| `signIn(credentials)` | Begin a session; returns JWT + session id |
| `validateToken({token})` | Verify a JWT; returns claims |
| `validateSession({sessionId})` | Verify a session id |
| `refreshSession({sessionId})` | Renew session expiry |
| `signOut({sessionId})` | Drop session |
| `getActiveSessions()` | List the caller's own active sessions |
| `changePassword({oldPassword, newPassword})` | Self-service password change |

`signIn`, `validateToken`, `validateSession`, `refreshSession`, and
`signOut` are all `allowAnonymous` (the session id / token is the
credential). `getActiveSessions` and `changePassword` are
`@Public({ auth: true })` — any authenticated caller, operating on
its own identity (not admin-gated).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Database backup, restore, scheduling.

| Method | Effect |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | One-shot backup of one database |
| `createArtifactBackup({project, stack, kind, bucket?})` | Capture one stack’s `storage-objects` (explicit bucket) or `tor-keys` |
| `createAllBackups(...)` | Back up every registered database |
| `createFullBackup(...)` | Full backup including non-database state |
| `listBackups({database?})` | List available backups |
| `restoreBackup({backupId, operationId?})` | Restore from a backup |
| `deleteBackup({backupId})` | Drop a backup file |
| `setSchedule({database, cron})` | Configure recurring backups |
| `getSchedule({database})` | Read current schedule |
| `listSchedules()` | Every configured schedule |
| `getBackupStatus()` | Effective database transfer budget, schedule outcomes, next runs and stack coverage |
| `removeSchedule({database})` | Drop a schedule |
| `listOperations()` | Pending backup and restore receipts, including reviewed unknown backups |
| `getOperation({id})` | Read a retained operation receipt, or `null` when absent |
| `cancelOperation({id, revision})` | Request cancellation of the exact reviewed operation revision |
| `reconcileOperation({id, revision})` | Inspect retained execution evidence after backend ownership was lost; never replay the effect |
| `acknowledgeUnknownBackup({id, revision, reason})` | Record an administrator’s decision to allow a new backup while preserving the unknown outcome and restore restriction; available from 0.4.13 |

Driven by `omnitron backup` commands. Reads (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) gate on
`viewer`; every mutation requires `admin`.

An operation ID identifies one attempt;
reusing it does not execute the backup or restore again. Read the latest receipt
before cancellation or reconciliation: a changed revision is refused. Cancellation
can return `cancelling` or `unknown` while completion is unconfirmed, and does not
undo database writes already applied by a restore. Reconciliation observes the
recorded execution resource; it cannot infer success from a missing process or
replay an unconfirmed operation. Administrative review records the authenticated actor
and exact revision; it does not certify an archive or stop an executor. See
[unknown backup review](./cli.md#backup-unknown-review) for online/offline admission
and the compatible-runtime requirement.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Compatibility access to legacy per-app operation records.

| Method | Effect |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Refuses: use the release/stack deployment workflow |
| `rollback({app, deployedBy?})` | Refuses before any mutation; select the previous release through the stack workflow |
| `getHistory({app?, limit?})` | Retained legacy operation records; labels are not artifact evidence |
| `listDeployableApps()` | Empty list: no per-app artifact executor is installed |

Historical strategy labels are retained as recorded requests, not evidence of an implemented rollout.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Discovery of Omnitron-managed targets across Docker and SSH.

| Method | Effect |
| ------ | ------ |
| `discoverContainers()` | Scan local Docker |
| `discoverNodes({hosts})` | SSH-scan given hosts |
| `scanAll()` | Combined scan |

Used by `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Cross-process event bus over Netron. Webapp subscribes here for
live UI updates.

| Method | Effect |
| ------ | ------ |
| `subscribe({channels, ...})` | Register a subscriber; returns `subscriberId` |
| `unsubscribe()` | Drop the subscription owned by the calling connection |
| `getStats()` | Subscriber count |

All three methods admit viewers. Publication is internal to the daemon.

Typed channel constants and event payloads are exported from
`@omnitron-dev/omnitron/dto/events` (`APP_EVENTS`, `INFRA_EVENTS`,
`ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`,
`NODE_EVENTS`, `DAEMON_EVENTS` — including `DAEMON_EVENTS.INBOX_CHANGED` =
`'daemon.inbox_changed'` — `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` =
`'omnitron:event'`, plus the `DaemonEvent<T>` and `EventChannel` types):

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

Cross-node fleet operations: register nodes, drain, set roles.

| Method | Effect |
| ------ | ------ |
| `listNodes()` | All registered nodes |
| `getNode({nodeId})` | Inspect one node |
| `getSummary()` | Aggregate health / counts |
| `registerNode(registration)` | Add a node to the fleet |
| `removeNode({nodeId})` | Remove |
| `setRole({nodeId, role})` | Promote / demote a node |
| `drainNode({nodeId})` | Place an endpoint placement hold (`{ success, drainRevision }`); running processes stay up |
| `resumeNode({nodeId, drainRevision})` | Clear a placement hold when the node has a fresh heartbeat (`<= 30s`) and matching `drainRevision` (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Clear a placement hold on an offline node and mark it offline (`admin`) |

Reads (`listNodes`, `getNode`, `getSummary`) gate on `viewer`;
inventory updates and placement holds (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
on `operator`; `releaseOfflineNode` requires `admin`. The scheduler records local liveness against its own registration.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Active health probes — runs HTTP / TCP / DB checks on demand.

| Method | Effect |
| ------ | ------ |
| `checkApp({appName, port?})` | Probe one app |
| `checkApps()` | Probe every app |
| `checkInfrastructure()` | Probe Postgres / Redis / etc. |
| `checkAll()` | Full platform health report |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Provisioned infrastructure inventory, container control and host-owned ingress.

| Method | Effect |
| ------ | ------ |
| `getState()` | Full infrastructure state (containers, env, networks) |
| `listContainers({owner?}?)` | All managed containers (optional `owner` filter) |
| `getConnectionInfo({service, project?, stack?})` | Resolved host / port / creds for a logical service |
| `getContainerLogs({container, expectedContainerId?, tail?})` | Tail one container's logs |
| `startContainer({container, expectedContainerId?})` | Start a managed container (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | Stop a managed container (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Remove a managed container (`ManagedContainerTarget`) |
| `reviewStack` | Inspect an existing stack infrastructure for preservation without reconciling it |
| `provisionStack` / `inspectHostServices` | Reconcile or inspect infrastructure on the executing host |
| `observeHostStartup` | Poll selected host units without reading command lines, logs or credentials |
| `selectGatewayModule` | Verify and select the reviewed Lua module on a retained gateway under the recipient stop |
| `configureHostIngress` / `getHostIngress` | Configure ingress ownership or read configured/observed state |
| `checkHostIngress` / `validateHostIngress` | Inspect the proposed change and validate publication inputs |
| `applyHostIngress` / `removeHostIngress` | Publish or remove an owner’s ingress with generation checks |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Restore an owner or reverse a takeover using the expected generation |
| `recoverHostIngress` | Recover an interrupted ingress publication |
| `observeStorage` / `storageActivity` | Read local storage margins, mount limits (`readyDecline?`, `commitReceipts?`) and active/paused storage batch reservations (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `guardStorageDecline` / `guardStorageRecovery` / `readStorageRecovery` / `reserveStorage` / `submitStorage` / `settleStorage` / `acknowledgeStorageCommit` | Inspect, guard unapproved declines or exclusive recovery sessions, reserve, submit, settle and acknowledge retained commit receipts for bounded controller storage batch tickets (`CONTROL_PLANE_ROLES`); `storageStatus(scope)` accepts optional `declineId`, `headroom`, `commitKey` and `commitSuccessor` (`StorageStatusRequest`) and reports `headroom`, `declineCheck`, `declineGuard`, `lastDeclineGuard`, `declineAfterMs`, `recoveryPermitDigest`, `recoveryAcquiredMs`, `outstandingRetainCommit` and `commitReceipt`; `guardStorageDecline` prevents a stale controller from accepting a second write after an unapproved decline; `guardStorageRecovery` / `readStorageRecovery` assign and release one successor recovery session per scope; `acknowledgeStorageCommit` releases a retained `retainCommit: true` settlement slot after local confirmation; supports `observedSettlement: true`, `jobVersion` / `withdrawalDigest` binding (`outstandingVersionDigest`, `outstandingTopology`, `declined`, `recovered`), fresh post-write `settleStorage({ ticket, outcome, snapshot?, recovery? })`, and unclaimed withdrawal via `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })` |

Viewers can read inventory and logs. Starting, stopping and removing containers
requires an operator or administrator. Connection details, provisioning, host
inspection and gateway selection admit operators, administrators and authenticated
machines. Ingress configuration, takeover rollback and recovery require `admin`
or `service_role`. A service credential grants only the methods that admit it.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes integration.

| Method | Effect |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | List pods |
| `getPod({name, namespace?})` | One pod |
| `deletePod({name, namespace?})` | Delete pod |
| `getPodLogs({name, namespace?, tail?})` | Tail logs |
| `listDeployments({namespace?})` | List deployments |
| `scaleDeployment({name, replicas, namespace?})` | Scale |
| `restartDeployment({name, namespace?})` | Rolling restart |
| `listServices({namespace?})` | List services |
| `execInPod({pod, command, namespace?})` | Run command in pod |

Driven by `omnitron k8s ...`. Every method requires `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Log query + streaming.

| Method | Effect |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filter logs |
| `getLogStats()` | Per-app log size + rotation stats |
| `getIngestionStats()` | Ingested / dropped totals and buffer depth |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | Last `tail` entries, oldest-first (default 100) |
| `readLocalLaunchLogs({handles, ...})` | Page recipient-local `logs` database rows (`nodeId IS NULL`) for confirmed handles and launch window (`service_role`) |

`omnitron logs` calls `queryLogs` or `streamLogs`. Note the
full-text filter is `search`, not `grep`, and `streamLogs` is a
poll — it returns a page ending at now, it does not hold a
subscription open.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Use `OmnitronNodes` to check a registered machine, inspect its health history or manage its software. See [Linux delivery and recovery](./cluster.md#linux-system-delivery) for the order of operations.

| Method category | Methods |
| --------------- | ------- |
| Inventory | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Checks | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| History | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Misc | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Remote daemon | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh and telemetry | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Historical repair (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Bundle operations | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Alert delivery drill](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Passive stage recovery | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Initial Linux installation (admin) | `installInitialNode({nodeId, id})`, `getInitialNodeInstall({nodeId})` (`InitialNodeInstall`; requires a clean controller build and audits `node.initial.<phase>`) |
| System delivery and activation | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `completeSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `sealSystemPreparation`, `revalidateSystemPreparation`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`) |
| User-manager pair updates (admin) | `inspectUserEnrollment`, `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| Upgrades | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Managed backend rollout | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` (exposing `preflightSelectionRevision` on `KernelRolloutTarget`) |

Includes the uptime-bar machinery the webapp uses to draw
green/yellow/red availability bars.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Xec and shell automation, shared by Console, CLI and local MCP. From Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` and stable caller-generated run IDs share one durable execution contract. All methods require `admin`; a human session is revalidated at the service boundary. Mutations must record an audit intent before taking effect.

| Method | Effect |
| ------ | ------ |
| `createPipeline(definition)` | Define a pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Conditionally replace the reviewed definition, preserving its ID and run history |
| `getPipeline({id, workspace?})` | Read one pipeline, its revision and conditional-update capability |
| `listPipelines(query?)` | List registered definitions (optional pagination/filter query) |
| `listWorkspace({project, stack?, limit?})` | Return the definitions and historical run summaries for the selected workspace. Definitions use their current targets and runs use the targets recorded at admission. |
| `deletePipeline({id})` | Drop a pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Persist a stable request without executing it |
| `startRun({runId, expectedDigest, params?})` | Claim the reviewed request once, or recover its existing receipt |
| `resumeRun({runId, expectedDigest, params?})` | Continue the reviewed checkpoint, preserving completed work and blocking uncertain effects |
| `reconcileRun({runId})` | Inspect remote launch receipts without dispatch, retaining target convergence or unknown outcome |
| `executePipeline({runId, id, expectedRevision, params?})` | Prepare and start through the same stable run-ID contract |
| `cancelRun({runId})` | Request cancellation and await the owned execution, returning `{ success, status?, unconfirmed? }` |
| `getRunStatus({runId})` | One run with bounded per-step output, `remoteOutcome?: 'completed' \| 'unconfirmed'` and diagnostics |
| `listRuns({pipelineId?, limit?})` | Bounded history summaries; excludes step output and parameters |
| `inspectPhysicalRestore({project, stack, ...})` | Inspect a physical PostgreSQL restore rehearsal and its recorded evidence |

See [Xec automation](./automation.md) for execution limits, revision review, cancellation and failure recovery. A `kind: "release"` step carries a `PipelineReleaseTarget`: registered project, stack, app, producer artifact identity and package-relative compiled entry. The verified resident owner supplies the executable. Per-attempt `PipelineReleaseExecution` records keep observed installation and owner evidence separate from the saved definition. See [pinned release steps](./automation.md#execute-a-pinned-release). A child process is not a sandbox for untrusted agent code.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` is admin-only: it captures bootstrap
declarations in bounded child processes and persists the last successful snapshot.
It returns `refreshed` and per-application `failures`, retaining previous metadata
on failure. Viewer `getTopology` and `getTopologyWorkspace` report declaration
source, capture time and coverage warnings without importing bootstrap code. See
[declaration coverage](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` is an explicit viewer operation. It compares retained archive hashes and byte counts with the release catalog, reports modified installed entry points and framework build metadata, and never creates launch receipts. Its node counterpart, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, accepts canonical owner inventory keys and admits human readers plus authenticated cluster service identities. Both are read-only, bounded, and absent from status polling. See [release evidence](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` is a viewer operation. It returns timestamped
prerequisite checks, planned changes and explicit unverified coverage without
provisioning or importing application bootstraps. Imported configuration names
resolve to the same runtime scope as Start; the report retains the public project
and stack names. Concurrent readers share an in-flight inspection. See
[readiness before start](./console.md#stacks).

The project and stack registry exposes release checks, account operations, infrastructure ownership and per-node lifecycle receipts.

| Method category | Methods |
| --------------- | ------- |
| Projects | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Project apps and topology | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Target workspace | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Stack inventory | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Lifecycle | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Infrastructure ownership | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Host configuration | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Stack accounts | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Recipient stop and resume | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Recipient routing and handoff | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Placement | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Release preparation | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migration and recovery | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Deployment | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` and `migrateRelease` (admin-only) review and run prepared local release migrations against retained PostgreSQL bindings with per-program ledgers (rejected by `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (admin-only) binds single-use controller attempt counters for resumable release dispatch, `checkRelease`/`deployReviewedRelease` accept `applicationChange` (`{ add }` or `{ returnOf }`) under `infrastructure: 'preserve'`, and `stackMaintenance` additionally supports reviewed user-pair maintenance actions `'review' | 'hold' | 'verify' | 'release'` with `userHold` (returning `UserMaintenanceReceipt` and `holdReview`).

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
is admin-only. Without `review`, it previews a local working-tree gateway reload
for a single `lua/*.lua` change between two distinct 40-character Git commits
against the mounted checkout and preserved container (`operation: 'reload'` or
`'adopt'`). Passing `retainedStop` (the lowercase v4 UUID of the current
completed `--keep-infrastructure` stop on a disabled local stack) reviews a cold
checkout gateway without launching applications (`savedStart: null`,
`launch: 'separate-review-required'`). Passing the returned 64-character SHA-256
`review` digest applies that exact transition and audits
`project.infrastructure.reload-gateway` (including `retainedStop` when present)
without recording local paths, file contents or worker observations.

`reviewGatewayPreparation` and `retryPublishedApplications` (both admin-only)
coordinate reviewed recovery after a refused direct gateway upload.
`reviewGatewayPreparation` verifies both installed application trees, the direct
selector, serving generation and refusal evidence under a host lease, returning
`{ gatewayReview }`. Passing `gatewayReview` to `retryPublishedApplications`
performs a single static-only retry without reinstalling applications, changing
the selector or reloading the gateway.

`updateProject({ name, path })` changes the registered location while preserving the
project name, registration history, enabled-stack settings and workspace namespace.
The directory basename is not a rename request. Stop running/starting stacks before
moving a project to another release directory. Configuration is reloaded from the
new path on the next start. A rejected path leaves the registration unchanged.
Use an immutable release directory for updates; a mutable `current` symlink can
otherwise make process definitions and installed package identities disagree.

Roles: all reads (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) gate on
`viewer`; `startStack`, `stopStack` and `resumeInstalledStack` on `operator`; project CRUD
(`addProject`, `updateProject`, `removeProject`) and stack CRUD
(`createStack`, `deleteStack`) on `admin`. Target mutations (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) also require `admin`. They persist target intent,
not executable deployment configuration. See the [workspace contract](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` and
`stopStack({ project, stack, review?, keepInfrastructure? })` share the same strict
boolean mode. Omitted or `false` removes the stack's containers after applications
stop; `true` retains them and their ownership. Strings, numbers and `null` are
invalid. The mode is part of the review digest, node plan and signed cluster
permit; switching it invalidates the review. A confirmed retention receipt records
`keepInfrastructure: true`, `keptContainers` and an empty `removedContainers` list.
Public `stopOperation.keepInfrastructure` carries the selected mode across page
and backend reloads. Retention preserves release selection but disables automatic
application startup, just like a full stop. It does not add an administrator-only
execution path or grant a viewer permission to mutate.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Encrypted secret CRUD.

| Method | Effect |
| ------ | ------ |
| `get({key})` | Decrypt and read one |
| `set({key, value})` | Encrypt and store |
| `delete({key})` | Remove |
| `list()` | List keys (values hidden) |
| `generate({key, bytes?, encoding?})` | Generate and store a random secret without returning its plaintext |
| `copy({from, to})` | Copy a secret between vault keys without exposing its plaintext |

Always gated by `admin` role.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Cross-daemon state synchronisation (service-to-service, used in
cluster mode).

| Method | Effect |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Pull pending sync data |
| `issueAlertDrill()` | Queue a marked test incident on the worker for the authenticated controller |
| `inspectAlertDrill(ticket)` | Read worker evidence for the original ticket. Both drill methods require `service_role`. |
| `ackDrained({ids, receipt?})` | Acknowledge what the caller has durably taken |
| `getSyncStatus()` | Current sync state |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Read a bounded page of retained historical metrics; admin or service identity |
| `acknowledgeReconciliation({proofs})` | Settle retained evidence against payload-bound database proofs (service identity only) |

`drainBuffer` and `readUnverifiedMetrics` accept administrators and authenticated machines. Only `service_role` can acknowledge a drained batch or settle historical evidence. Administrators inspect and repair records through `OmnitronNodes.reconcileNodeMetrics` on the controller. Inspection is the default. Pass `restore: true` for repair. The controller binds each batch to its authenticated node connection. All Console read roles and the authenticated machine can call `getSyncStatus`.

Production replication uses the master's authenticated mesh connection to pull
`drainBuffer` batches from each slave. The master ingests a batch before calling
`ackDrained`; pending entries remain available for retry until acknowledged.
Rejected entries remain pending. Permanently discarded entries are logged as
errors and acknowledged explicitly.

Inspect pending entries, the last
acknowledgement, node reachability and mesh logs when diagnosing replication.
An unavailable reading is unknown, not an empty backlog.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Host inventory.

| Method | Effect |
| ------ | ------ |
| `getSnapshot({ fresh?, section? }?)` | Host CPU, memory, mounts, external interfaces, containers and running daemon. A fresh read waits for one shared collection when the cached snapshot has aged; pass `{ fresh: true, section: 'disks' }` for a lightweight `DiskSnapshot`. |

The webapp uses this for the host-info card.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Method | Role | Effect |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Relay statistics for authorized readers and machine peers on the master |
| `previewReset({ scope })` | `admin` | Preview affected table sizes (`TelemetryResetPreview`) and issue a single-use review UUID valid for 2 minutes |
| `resetHistory({ scope, review })` | `admin` | Verify the bound review, truncate the selected table(s) and commit the `telemetry.reset` audit receipt in one transaction (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Look up the committed `TelemetryResetResult` (or `null`) after a lost confirmation reply |

Workers use the authenticated `OmnitronSync` protocol for log and metric
replication; a controller acknowledges committed data (see
[replication evidence](./cluster.md)).

The reset operations require a PostgreSQL controller with audit storage enabled
(workers/slaves and SQLite-only daemons reject them). Each review is bound to
the caller's `userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`), and
database/table identity (`oid` and `pg_relation_filenode`), expires after 120
seconds and is consumed before database execution begins.

Shared DTOs and runtime type guards are exported from
`@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`,
`TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`,
`TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`,
`isTelemetryReview`, `isTelemetryResetPreview` and `isTelemetryResetResult`.
See [`omnitron telemetry reset`](./cli.md#telemetry-reset) and
[Resetting telemetry history](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Controllers, workers and standalone daemons report their participation. An enrolled controller additionally reports its PostgreSQL lease.

| Method | Effect |
| --- | --- |
| `getClusterState()` | Authority, reason, durable epoch, lease freshness, observed leader and peer count |
| `stepDown()` | Demote locally and release this controller's epoch |
| `isLeader()` | Whether this node holds a confirmed fresh lease |

All reads require viewer/operator/admin or a control-plane service identity.
Step-down requires an administrator. The former
anonymous vote and heartbeat methods have been removed. A lease observation is
not a fence for remote effects; see [cluster coordination](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Distributed trace ingestion + query.

| Method | Effect |
| ------ | ------ |
| `ingestSpan(span)` | Push a single span |
| `ingestBatch({spans})` | Push many |
| `getTrace({traceId})` | One trace |
| `queryTraces(filter)` | Filter by service / operation / duration / tags / time range |
| `getServiceMap()` | Derived service-call topology |

## Auth role recap {#auth-role-recap}

| Role        | Members                            | Typical capability |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Read-only inspection |
| `operator`  | `operator`, `admin`                | Lifecycle + scale |
| `admin`     | `admin` only                       | Arbitrary execution, automation, SSH, shutdown, secrets, role changes |
| anonymous   | anyone with socket access          | `ping` and public sign-in/session endpoints |

Methods on the same service can vary in role:
- `OmnitronAuth.signIn` is anonymous;
  `OmnitronAuth.getActiveSessions` requires any authenticated caller
  (`@Public({ auth: true })`), operating on the caller's own identity
  — not admin-gated.
- `OmnitronProject.listProjects` is viewer;
  `OmnitronProject.startStack` is operator; `OmnitronProject.deleteStack`
  is admin.

## Querying a service from your code {#querying-a-service-from-your-code}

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

The same code works against a remote daemon by swapping the URL
(`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` also exports shared
control-plane helpers including `isLostRpcAcknowledgement` (distinguishing
ambiguous transport loss from confirmed RPC rejection), `LONG_REQUEST_TIMEOUT`,
`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`,
`defaultProjectStarterNeeds`, `isProjectStarterNeeds` and
`projectStarterOptions`.

### Request-only bootstrap declarations — `defineRequestOnly` {#define-request-only}

When a sealed bootstrap artifact must accept requests on a shifted port offset
while deferring side-effecting background tasks until explicit verification,
export its definition with `defineRequestOnly(input, spec)` from
`@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). It
filters out background-only modules without listener ports or exposed topology,
applies `spec.portOffset`, and seals lifecycle hooks so metadata readers and
ordinary process owners cannot accidentally start deferred workers.

## Anti-patterns {#anti-patterns}

- **Calling mutating methods over the public TCP plane without
  RBAC.** Operator-level methods change app state — expose only
  behind proper auth.
- **Long-running calls on RPC.** Some methods (deploy, backup
  restore) can run for minutes — prefer fire-and-forget patterns
  (start the run; poll status) over a long-held RPC.
- **Sending unauthenticated telemetry to the daemon.** Managed workers retain replication entries in their outbox. Monitor delivery through the registered node and its persistence receipts.
- **Treating `OmnitronSync` as a public API.** It's daemon-to-
  daemon plumbing. The shape may change between releases without
  notice.

## Release and audit services {#release-and-audit-services}

`OmnitronRelease` provides `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` and
`deployments`. Operators can use `previewTests` to inspect a test selection at the
requested project revision before starting a build; both `projectCommit` and
`testBase` accept full lowercase 40-character SHA-1 or 64-character SHA-256 Git
OIDs and must share the same object format. `prune` (admin-only) accepts an
optional `project` scope, protects active stack selections (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`, and worker or
consumer evidence) alongside audit history, rejects legacy `apply: true`, and requires
the 64-character hex `review` digest returned by its preview before deleting artifacts.
In the controller's default private release store (when `OMNITRON_RELEASES_DIR` is
unset and no builds are active or queued), confirmed application deployments also
automatically retire unreferenced obsolete application archives while preserving
rollback targets, `statics/` gateway paths, manifest identity and preparation logs
(recording `release.retention.archived` or `release.retention.deferred` audit
entries). Build execution and artifact state are separate from deployment
history. See [Releases and verification](./releases.md) for the workflow.

`OmnitronAudit` exposes `available` and `list`, both gated to administrators.
Check availability before interpreting an empty result as proof that no
operation took place. The audit trail records who requested control-plane
changes and their outcomes.

## Console administration and SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. See [Console access](./access.md) for transactions, audit and revocation.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. See [SSH workspace](./terminal.md) for ownership, host verification and bounded binary I/O. Both services are registered on a master; they are not application user-management APIs.

## Additional daemon service methods {#additional-daemon-service-methods}

| Service | Public methods |
| --- | --- |
| `OmnitronBackend` (3) | `status`, `controlAddress`, `startConsole` |
| `OmnitronMetrics` (7) | `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus`, `flush`, `cleanup`, `evictApp` |
| `OmnitronOwnerRecovery` (9) | `enrollmentChallenge`, `enroll`, `begin`, `getChallenge`, `approve`, `claim`, `acknowledge`, `status`, `cancel` |
| `OmnitronRetainedBindings` (4) | `identity`, `approve`, `apply`, `revoke` |
| `OmnitronFlows` (13) | `catalog`, `preview`, `list`, `get`, `save`, `submitProposal`, `activate`, `deactivate`, `submit`, `history`, `retryDelivery`, `notifications`, `markNotificationsRead` |
| `OmnitronFlowReviews` (5) | `prepare`, `invite`, `revoke`, `incomingReceipt`, `deliver` |
| `OmnitronFlowReviewPeer` (2) | `probe`, `receive` |
| `OmnitronStudio` (18) | `workspace`, `thread`, `send`, `createTeam`, `configureTeam`, `addMember`, `retireMember`, `post`, `writeNote`, `flowProposal`, `teamTool`, `cancel`, `review`, `connectAdapter`, `nextTurn`, `heartbeat`, `finishTurn`, `disconnectAdapter` |


## File workspace services {#file-workspace-services}

| File | Service id | Methods | Role gate |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + live human session / trusted local CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 2 | authenticated mesh service identity |

`OmnitronFiles` is the master-only administrator API: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Each call revalidates human authority; mutations and content reads require audit intent.

`OmnitronFileNode` runs on each node and exposes `invoke` (the v1 typed file protocol for OS access, private staging and durable write receipts) and `confirmArchiveRetirement` (slave-only receiver notice verifying retired transfer archives after confirmed release promotion) exclusively for authenticated control-plane service peers (`service_role`). It is not a browser or application RPC proxy. See [File workspace](./files.md).


The recipient stop, resume, routing and handoff operations in `OmnitronProject` accept only an authenticated machine credential.
`stopStack` and `resumeInstalledStack` coordinate them on behalf of an operator.
Nodes verify ownership and admission before applying an effect. Their durable
receipts are available to the controller after a transport interruption.

`OmnitronProject` also coordinates reviewed additive PostgreSQL migrations
through six methods (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), delegating writer
fencing and durable outcome persistence to the recipient's independent local
Unix-socket `OmnitronPreservedDataOwner` service (`serveMigrationDataOwner`
from `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` additionally
exposes `markNotificationsRead` (and `inboxFor` on `notifications`) alongside
`OmnitronAlerts.markNotificationsRead` to synchronize private inbox read
receipts over Netron (`daemon.inbox_changed`). Container mutations on
`OmnitronInfra` accept `ManagedContainerTarget` (`expectedContainerId`) so a
stale action cannot act on a recreated container. See
[Reviewed additive PostgreSQL migrations](./migrations.md#reviewed-additive-postgres-migrations).

## See also {#see-also}

- [Daemon](./daemon.md) — the `OmnitronDaemon` service + auth model
- [Architecture](./architecture.md) — where these services live
- [CLI](./cli.md) — most commands map directly to one method here
- [Console](./console.md) — webapp uses the same services
