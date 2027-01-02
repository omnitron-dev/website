---
id: "omnitron/projects"
slug: "/docs/omnitron/projects"
title: Projects and stacks
description: Create or register Xec and Kysera projects, operate one-shot commands and supervise applications in named environments.
---

# Projects and stacks

Register a repository once. A project owns its applications and internal libraries;
a stack selects the applications, infrastructure and placement for one named environment.
`local`, `test`, `stage` and `prod` are ordinary stack names, not separate projects.
A stack can run on one machine or span several nodes, mixing processes, containers
and explicitly configured external services.

| Boundary | Owns | Does not imply |
| --- | --- | --- |
| Project | Repository, application definitions, internal libraries, stack configurations | One server or one environment |
| Stack | Application selection, service overrides, nodes, deployment policy | A new project or a copy of source code |
| Placement | A particular application/service on a physical node | Ownership of the whole stack |
| Service connection | A consumer's explicit destination and credentials | Permission to deploy or stop the provider |

Keep shared internal code in workspace packages. Fetch independently versioned libraries
from the [Omnitron package registry](../getting-started/package-registry.md) and lock their versions. A development checkout is an explicit
local override, not a production dependency on another repository's filesystem.

## Choose a project from its workload {#choose-a-project}

Omnitron 0.4.15 offers independent choices for automation, storage and supervision in **Projects → Create project**. Choose a job below to see the corresponding CLI command. Run each example in its own empty directory.

:::tabs{label="Choose a standalone project"}
:::tab{label="Xec" value="xec"}
Use Xec for an on-demand repository check. The starter has one runtime dependency, `@xec-sh/core`.

```bash
omnitron init --name repo-check --automation --service none
npm install
npm run automation
```

The command checks the generated programs with Node, prints the filenames and exits. Extend `starter-task.js` with the work your check should perform.
:::
:::tab{label="Kysera" value="kysera"}
Use Kysera when a script needs to store and retrieve data. SQLite lets you try the whole path on your machine.

```bash
omnitron init --name observations --database sqlite --service none
npm install
npm run data
```

The command creates `starter_events` in `starter.sqlite`, inserts one event through the Kysera executor and reads it back by its ID. For an existing PostgreSQL or MySQL database, select `--database postgresql` or `--database mysql` at creation and supply `PROJECT_OBSERVATIONS_DATABASE_URL` when running the command. Use a database where the example may create a table and write a row.
:::
:::tab{label="Xec + Kysera" value="xec-kysera"}
Combine them for a job that must leave a durable result, such as recording the outcome of a local check.

```bash
omnitron init --name weekly-report --automation --database sqlite --service none
npm install
npm run automation
```

Xec checks the programs and invokes the data command. The output includes the saved event ID. Each fresh invocation writes one row. The manifest includes Xec, the Kysera executor, Kysely and the SQLite driver. Add your report queries and schedule when the workload calls for them.
:::
:::

Each example runs to completion and declares zero stacks. If a process needs to stay online, select `--service node` for a plain worker or `--service titan` for Titan's application lifecycle. Omnitron then declares a `dev` stack and observes the worker's readiness. You can combine either service with the same automation and storage choices.

To operate the task through the controller, generate its definition in the project directory with `npm run --silent pipeline`. The generated README takes you through checking, saving, reviewing and starting that exact definition. Its run and output appear under **Pipelines** in the system workspace. The review pins the graph and working directory. Execution uses the source and dependencies present there when the run starts.

The [Studio interview](./studio.md#try-agent-studio) offers a guided way to choose the same capabilities and inspect their effects before creating files.

## Bring an existing Xec or Kysera project {#bring-an-existing-project}

From the repository or workspace member you want to manage, inspect the detected package declarations, generate the configuration, then register the directory.

```bash
omnitron init --existing --check
omnitron init --existing
omnitron project add reports "$PWD"
```

The preview reads package manifests and declared npm, Yarn or pnpm workspace members. The write adds only `omnitron.config.ts` with empty `apps` and `stacks`. Your existing scripts, dependencies, lockfile and database keep their current lifecycle. If the repository already has a configuration, review it and go directly to registration.

## Start with one configuration {#start-with-one-configuration}

Define the applications once in the root `omnitron.config.ts`, and describe environments
in its `stacks` map. Register the root, then use the same project identity everywhere:

```bash
omnitron project add sample /srv/projects/sample
omnitron stack list --project sample
omnitron stack status sample test
omnitron topology show sample prod
```

See [configuration](./configuration.md), [infrastructure overrides](./infrastructure.md#stack-level-overrides)
and [release admission](./releases.md). Promoting a release does not create another project.

## Compose configurations in a large repository {#compose-configurations-in-a-large-repository}

An independently maintained configuration directory inside the same repository can
contribute stacks to its owner. It remains a source of configuration, not another
workspace in the project menu. Every source stack gets an explicit, unique name in
the owning project:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --stack local=research
omnitron project configuration list sample
omnitron stack status sample research
```

Console exposes the same operation through **Projects → Import stacks**. The directory
must resolve inside the registered repository; symlinks cannot escape that boundary.
Map all configured and user-created source stacks. A name collision is refused.
The configuration is executable project code: importing it is an administrator operation.

A new `project add` for a directory already owned by a registered project is refused
with guidance to import its stacks. Project settings show configuration sources;
navigation remains **project → stack**.

## Consolidate an older registration without interrupting applications {#consolidate-an-older-registration-without-interrupting-applications}

If a repository subdirectory was previously registered as `sample-research`, attach
its existing runtime identity explicitly:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --registration sample-research --stack local=research
```

This atomically removes the separate catalogue project and assigns its configuration
to `sample`. It does not stop, restart or rename processes. Auto-start settings, secrets,
checkpoints, log/metric identities and existing experiment registrations retain their
original namespaces. CLI stack operations resolve public names to those namespaces.
`omnitron logs sample/research/api` resolves the same application as its former name.
Low-level process diagnostics may still display the retained runtime name.

Project-wide logs and metrics include owned configuration sources; selecting one
stack narrows them to that source. Console restores a saved selection of the former
registration inside the owning project. The infrastructure map uses the same ownership.

The RPC requires `expectedRevision`; CLI and Console supply the catalogue revision they
read. A concurrent change refuses the operation instead of overwriting it. Configuration
ownership and removal of the former project row commit together in SQLite with FULL
synchronous durability. Recovery and database backup enumeration include every source.

To undo just the ownership change, without reverting newer history:

```bash
omnitron project configuration detach sample research
```

This restores the former standalone registration and preserves its runtime state.
Do not restore an old complete daemon database over newer telemetry to undo an import.
An owner with imported configurations cannot be removed until they are detached.

## Reuse a service across project boundaries {#reuse-a-service-across-project-boundaries}

A consuming project does not import the provider's configuration or share its lifecycle.
Declare an external destination using a stack's `serviceOverrides.external`; bind
consumer credentials through the project's secret facilities. The provider remains
responsible for its deployment, data and availability. Stopping the consumer must not
stop that provider or remove its data. Use separate, least-privilege credentials for
each consuming stack, with an explicit API/protocol version and compatibility policy.

Today these connections are explicit endpoints. An external override disables local
provisioning of that service; the topology reports configuration evidence, not proof
of live traffic or health. Cross-project contract discovery, automatic provider
selection and consumer-aware rollout are future control-plane capabilities, not
permissions implied by an endpoint or a shared display name.

See the [topology workspace](./topology.md) and the
[resilient control-plane contract](./resilient-control-plane.md) for the distinction
between desired placement, observed state and admitted execution.


## Verify a standalone stack start {#verify-a-standalone-stack-start}

To keep a local stack on reviewed code while the developer checkout changes,
[prepare and select a local release](./releases.md#pin-a-local-stack). Record the
selection for each stack. Its working directories and persistent data remain
attached to the registered project.
A checkout path is not proof of development mode: inspect the running application's
release identity. See [development mode and a selected release](./releases.md#development-mode-and-a-selected-release)
for the current stack-wide selection boundary and HMR behavior.

Before starting a local stack, open **Stacks → Diagnose** or run
`omnitron stack diagnose sample local`. This read-only check shows who manages
each service and which prerequisites can be verified while the applications are stopped.

When you intend to start the stack, run `omnitron --json stack start sample local`.
Check the exit code, `data.outcome`, and the `data.online` and `data.total` counts.
A partial start returns exit code 1. If the connection drops, read the current
state before submitting another start.

```bash
omnitron stack status sample local
omnitron logs sample/local/api --lines 50
```

Open the stack’s **Applications** section in Console or read the **Apps** rows
in CLI status. **Process** and **Health** are separate columns: online processes
may have failed domain checks. The stack health summary identifies warnings,
failures and missing observations; detail retains the application and node.
**Start prerequisites** checks configuration and provisioning without starting
anything. See [process and health readings](./diagnostics.md#process-health-and-start-prerequisites).

Standalone deployments use the ordinary start workflow. On an enrolled HA
cluster, an operator recovering a previously stopped installation can
[resume its verified release](#resume-installed-applications).

## Confirmed stack stops {#confirmed-stack-stops}

In Console, choose **Review stop…** on a stack card or its detail page. The same
read-only inventory is available to viewers with
`omnitron --json stack stop <project> <stack> --dry-run`. Each row identifies the node, runtime registration,
applications and containers. An unavailable owner or a missing source binding
appears with its reason and prevents confirmation. Opening or closing the review
does not change automatic resume or create a stop operation.

Choose whether to stop **applications and infrastructure** (the default) or
**applications only**, retaining the stack's containers. For the latter, use
`--keep-infrastructure` in both review and execution:

```bash
omnitron --json stack stop example production --keep-infrastructure --dry-run
omnitron --json stack stop example production --keep-infrastructure --review <digest>
```

Operators can confirm the reviewed inventory in Console. For automation, pass
the returned `data.digest` to the same command with `--review <digest>`.
Local administrators preparing a cold runtime transition can also pass
`--for-runtime <artifact>` (retaining cold infrastructure and holding backups)
and `--backup-window-minutes <1-60>` (default `15`).
The digest binds the chosen mode as well as the application/resource inventory.
Changing the mode, process generation, allocation or resource list requires a fresh review.
A nonzero exit status and a null digest mean the full impact could not be verified.
After an uncertain network drop, inspect general, local, or `--keep-infrastructure`
stop state with `omnitron stack status <project> <stack>` (checking `stopOperation`).
For remote **full** stops (without `--keep-infrastructure`), confirm state with
`omnitron stack confirm-stop <project> <stack> --operation <uuid> --source-node <id> --source-host <host>`;
for selected immutable releases on enrolled recipients, confirm launches with
`omnitron stack confirm-start <project> <stack> --release <id> --manifest <sha256> --node-id <id>`
(see [CLI](./cli.md#recover-a-lost-reply)).

`omnitron stack stop <project> <stack>` prepares an ownership-checked plan on
**every participating node before sending any stop**. Each node records an operation
identity in its private SQLite journal, the current application generations, and
immutable Docker container IDs. Plans expire after ten minutes before execution.
Preparation does not stop applications or remove containers.

Once admitted, the controller durably disables automatic stack resume. The process
owner persists a separate execution fence before terminating anything. That fence
also rejects watcher restarts, scaling and automatic recovery starts. An explicit
new stack start may clear it only after the preceding stop is confirmed.

In the default mode, applications terminate before their infrastructure.
Infrastructure reconciliation and already admitted provisioning are drained before
graceful container removal. Docker volumes are retained. A failed process exit
prevents infrastructure removal on that node.

With `--keep-infrastructure`, application termination and its execution fence are
the same, but the existing containers, infrastructure ownership and remote target
inventory remain. The selected release is unchanged. Automatic application resume
is disabled in both modes: retaining containers does not enable applications again
after a backend or owner restart. Use an explicit stack start when maintenance is
complete. A stopped application stack can therefore have running infrastructure;
inspect `stack runtime` and infrastructure diagnostics separately. Other stacks
and node RPC connections remain available.

The node returns a durable receipt only after process termination, withdrawn RPC
services and the requested infrastructure outcome are confirmed: container absence
for a full stop, or the same retained container IDs for an applications-only stop.
A changed retained container inventory leaves the operation unconfirmed. Retrying an operation identity
reconciles its receipt; an old receipt cannot acknowledge a later application
generation. A timeout or lost connection remains **unconfirmed**. It does not mean
that the applications stopped, and it does not trigger a fallback that kills by
bare app name, port or directory.

```bash
omnitron stack stop example production --json
omnitron stack status example production --json
```

The response includes `stopOperation`: its identity, phase, committed intent,
per-node outcomes and diagnostic reasons. Console uses the same persisted state,
including after a page/backend reload. A failed stop retains the resources needed
for reconciliation; complete it before starting a new deployment. Every user stop
records success or failure in the audit trail.

### Resume installed applications {#resume-installed-applications}

After an operator confirms a signed stop, the elected controller can resume the same installed applications on their original nodes. Use **Resume installed apps** in Console or run:

```bash
omnitron --json stack resume example production
omnitron --json stack status example production
```

Each node must still be bound to the source stack and retain the stopped process generations and verified release artifacts. The stop must identify each node's exact operation and must have removed no containers. A changed placement, missing owner capability, older receipt without a node operation ID or missing installation prevents recovery. Review a new stop to replace an older receipt. Use deployment when an application needs a different release or configuration.

The process owner binds the application generation, launch configuration, manifest, archive and installed tree at verified launch. A backend upgrade alone cannot reconstruct this evidence for an old owner. Classic Node applications must acknowledge readiness over IPC within 30 seconds (for example, `process.send?.("ready")`).

Preparation checks every node before the first launch. Each owner resumes its applications in dependency order. A node confirms success only after observing all of them online. The result identifies the operation, individual nodes, observed applications, time and failure reason. A lost acknowledgement triggers a read of the node's durable receipt. The controller stops dispatching on the first uncertain target. CLI returns a nonzero exit code for a partial or unconfirmed result.

Use stack status to inspect the persisted `resumeOperation` after a disconnect. An observation describes the applications at that instant. For current health, inspect the stack's live placements and application diagnostics. After a partial start, inspect the affected nodes, then review and complete a fresh stop before another recovery attempt. Recovery leaves the previously disabled automatic startup policy in place.

### Existing allocations and rollout {#existing-allocations-and-rollout}

Generated node configurations carry `managedOrigin: { project, stack }` and
`infrastructureOwnership: 'controller'`. The source stack owns provisioning and
migrations; the generated local allocation uses explicit resolved connections and
starts applications without inventing another infrastructure stack. See
[infrastructure ownership](./infrastructure.md#infrastructure-ownership). Both
remote controller stop and a direct stop of that generated local stack use the
same source-bound protocol, including its infrastructure. Publication preserves
the binding and refuses to overwrite an allocation owned by another stack.
An existing unbound allocation requires an explicit, evidence-checked migration;
a new controller never guesses ownership from the project's name. Old owners and
nodes lacking this protocol must be upgraded before confirmed remote stop is
available. A recipient must explicitly confirm `keepInfrastructure: true` in its
inventory/plan and receipt for an applications-only stop. A legacy recipient that
ignores the field is refused during preparation, before any node is stopped; the
controller never silently substitutes a full stop. This is an activation
prerequisite, not an automatic compatibility mode.

The legacy `project/deployed/app` namespace still supports one source stack per
project on a node. Concurrent source stacks on the same node need the canonical
allocation model in [G09](./release-readiness.md); collision is refused meanwhile.
Deployment destinations are durably recorded before remote work begins. Stop merges
that journal with the current declaration and retains removed destinations across
controller restarts; obligations are cleared only after every receipt and a matching
journal revision. Even a change from a remote to a local declaration does not erase
remote obligations. Deployments made before this journal existed require an audited
initial inventory; unavailable historical sources remain explicit gaps.
Docker inventory must be readable on every participating node; an unavailable
Docker daemon is not interpreted as an empty inventory. For remote stacks on
Linux user-manager hosts, `omnitron stack maintenance --user-hold` pins strictly
to the stack's selected remote release and enrolled recipient (see
[Linux system delivery](./cluster.md#linux-system-delivery)), and confirmed
remote deployments in the controller's default private store automatically
retire unreferenced obsolete application archives once two replacements have
confirmed while preserving rollback (see
[post-confirmation archive retirement](./releases.md#post-confirmation-archive-retirement)).
These boundaries keep the full lifecycle gate open until allocation migration
and fleet acceptance pass.
