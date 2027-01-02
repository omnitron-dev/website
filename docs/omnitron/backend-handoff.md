---
id: "omnitron/backend-handoff"
slug: "/docs/omnitron/backend-handoff"
title: Backend replacement
description: Replace a control plane while a resident owner retains application processes.
---

# Backend replacement

Resident execution separates the backend from the process that owns applications. `omnitron backend upgrade` replaces the backend while the resident owner keeps application PIDs, pools, local topology routes, watchers and disk log capture. CLI and Console requests pause during replacement and reconnect afterwards; this is not uninterrupted control-plane availability.

Resident execution is opt-in on POSIX. It supports unmanaged operation and separate OS services for the execution owner and backend guardian. A legacy single-service layout is refused: detaching a child does not establish independent service ownership. Replacing the owner or its Node runtime still requires an application maintenance window.

For a visual introduction to the owner, guardian, node topology and Console
terminology, start with [the architecture guide](./architecture.md).

## Choose the update mechanism {#choose-the-update-mechanism}

| Purpose | Entry point | Boundary |
| --- | --- | --- |
| Update local supervision, Console and recorded stacks | `runtime update prepare` / `apply` | Reviews the complete local plan and may restart its listed applications; see [local runtime updates](./cli.md#local-runtime-updates). |
| Replace the local resident backend | `backend upgrade <sealed-dist>` through its local supervisor | Keeps the owner and application processes. The fleet cannot update its initiating controller. |
| Replace remote managed backends | `fleet rollout` or Console **Nodes → Managed backend updates** | Uses sealed builds and one shared, durable receipt across CLI and Console. |
| Bootstrap an older independent guardian | Native `backend guardian prepare` and reviewed `apply` | A separate, qualified window before using `kernelHandoff@1`. Retains the selected backend and owner. |
| Replace a coupled host's workspace bundle | `fleet upgrade` or Console **Advanced · workspace source bundle upgrades** | Uses the legacy host/app contract and can restart applications. Independently supervised hosts require the managed backend path. |

The first transition from a coupled daemon to an independent owner still requires
an application maintenance window. Neither a fleet plan nor a guardian update
transfers application ownership to a new owner process.

For a local runtime update, each application's health recorded by `prepare` remains
the acceptance floor through `apply` and final acceptance; rollback runtime
artifact verification overlaps with consumer SDK and source-watch reviews so
retained artifacts stay verified without serializing inspection. Rechecking worse health
refuses the update before admission or process changes and leaves the reviewed
plan intact. Better health alone does not change the review digest. Generation,
configuration, runtime-role and infrastructure checks still apply; a worker
rotation can still invalidate the reviewed generation or inventory.

Final acceptance covers all roles, application readiness, source watches, retained
launches, Console and native infrastructure under a single observation deadline.
Transient startup readiness differs from conflicting ownership and an unknown
result. A timed-out or lost observation preserves the unconfirmed receipt; use
`runtime update reconcile <digest>` to accept a fully observed serving candidate
without another restart. See [local runtime updates](./cli.md#local-runtime-updates)
for the recovery decision and commands.

Native service installation returns before backend RPC is ready. During the
reviewed startup observation, JSON `status` reports `DAEMON_UNAVAILABLE` and a
structured absence (`stopped`, `stale`, `silent`, or `unknown`). The first three
remain pending within the shared deadline; unknown transport failures and
conflicting identities stop acceptance. Missing RPC is never treated as success
or permission to start another owner.

On current `main`, cold startup owns Console creation through the same lifecycle
service as explicit CLI commands. The reviewed plan selects the target Console
for an update and the exact previous Console for restoration, including when the
temporary recovery backend has another version. A previously disabled Console
stays disabled. Runtime update observes this result instead of launching a
competing `webapp start`. Warm backend handoffs retain the serving Console.
When recovery needs Console assets from a different release, the cold starter
must advertise `coldConsoleProtocol: 1`. Recovery verifies that capability and the
retained Console artifact before stopping the candidate; an older unsupported
starter leaves the receipt and processes available for inspection.

Recovery must also work when the backend never became ready. `xec update local-stage`
builds and installs a sealed repair CLI without selecting it or requiring a serving
backend. This CLI can recover an older exact receipt without activating its own runtime. On
macOS, a narrow recovery path independently verifies an empty, idle, unclaimed
candidate owner, its guardian, the selected artifact and native process evidence.
It records that retiring owner before stopping its services, then uses the
original plan's restoration. A living backend, application, worker, pending
operation or unknown process identity refuses this path. The receipt is never
edited manually, and the normal serving-backend recovery checks remain in place.

Local update backup admission follows the durable native receipt across backend
replacement and restoration. Schedules resume after a terminal receipt is
persisted, without a separate release notification. Unknown backup operations
retain their resource claims; a finished runtime update does not resolve them.

Verify that the executing update tool implements this contract and inspect the
independently observed runtime roles;
preparing or installing an artifact alone does not activate it.

## Owner compatibility {#owner-compatibility}

A compatible RPC envelope does not imply compatible lifecycle behavior. A sealed
backend declares the owner contracts it requires; the owner advertises the
contracts it implements. The current `stackControl@1` contract includes durable
stack intent, admission fences and confirmed process termination.
Stack stop and launch admission cover the same complete stack prefix, including
retained applications with legacy nested names. Watch and recovery cannot restart
such an application while its parent stack is fenced.

The optional `executionScopes@1` owner contract reuses that durable mechanism for
`{ project, stack, application? }`. The private Netron operations
`inspectExecution`, `stopExecution` and `enableExecution` bind an application stop
to its launch generation and parent stack revision. A child fence survives an
owner restart; enabling the parent cannot clear it. Resuming the child requires
its observed intent revision. Installed-stack recovery refuses a separately
fenced child before launching any process. Older owners are refused before RPC
or recovery-state changes.

This contract is an owner primitive. The public named `stop` operation still
controls current execution without committing this durable child fence; it must
not be used to promise exclusion after boot recovery. There is also no Console or
CLI selector for switching one application between its working tree and a release.
Activating it requires an owner transition, independently of a backend update.
Before downgrading the owner, reconcile child fences explicitly: a legacy owner
does not understand them.

The optional `stoppedStackReconciliation@1` contract allows an explicit local
stack start to reconcile a stopped stack's complete application graph, whether
its source is a selected release or the registered development configuration. The
owner validates the current parent revision, every retained generation and the
absence of live process handles. It revokes obsolete source watches and retires
only registrations absent from the selected graph. Logs, release archives,
infrastructure and other stacks remain intact. Stop and reconciliation share
one in-flight execution boundary; a parallel start cannot reopen the stack.

The controller commits its existing SQLite release selection behind the durable
stop fence. A failed write, lost reply or watcher failure leaves the stack fenced
for inspection and explicit retry or rollback. Automatic boot/resume never
retires retained registrations. This contract is optional for backend handoff;
older owners continue supporting unchanged stack membership and refuse a graph
change before the controller changes the selection. Updating the owner itself
still needs an application maintenance window. See
[changing a local stack's applications](./releases.md#changing-a-local-stacks-applications).

Run the **candidate's CLI** with `backend upgrade <sealed-dist> --check` before
planning activation. It validates the selected instance's owner identity and
contracts before delegating to a guardian or draining the backend. The check runs
again before preparing a handoff, and the candidate independently verifies its
owner before acquiring control. An older owner with no capability declaration
cannot satisfy a new requirement. A version mismatch is also refused; a larger
version number is not assumed to be backward compatible.

`backend status --json` exposes `execution.ownerCapabilities`. An absent field
means the backend does not report these contracts; an empty object means its
owner advertised none. `handoffSupported: true` describes the transfer mechanism,
not compatibility with every future backend. If a required contract is absent,
keep the current backend running and prepare a controlled owner transition with
application inventory, readiness budgets and rollback. Never bypass the refusal
by replacing the active files or changing an advertised capability.

Candidate preflight has a 30-second deadline. Failures preserve a structured
`BACKEND_PREFLIGHT_*` code with the runtime hash, child PID, elapsed time, last
reported load phase, exit status and bounded stderr. CLI JSON retains the same
error details carried over Netron. A load-progress message is diagnostic only:
admission still requires a successful protocol response. A timeout with phase
`not-reported` means no valid progress was received; it does not establish a
particular cause or justify activating the candidate.

A warm update requires `backendHandoffReviewProtocol: 1` on the serving backend
and its guardian. `--check --json` returns a read-only admission containing the
controller identity, effective configuration digest and exact backup attempts.
It can inspect a known owned backup while recovery is `pending`; it does not
publish a ready certificate, cancel work or authorize retirement. Unknown
outcomes, restores and foreign operations still block the review.

A standalone `backend upgrade` is an immediate operation: it obtains a fresh
admission in that invocation. A separate `--check` is inspection, not a saved
approval. Fleet and local-sync plans retain their reviewed admission across calls.

Applying the admission uses the backup operation journal's compare-and-set
revision checks. A completed reviewed attempt is observed without replay. A new
attempt or changed active revision requires a fresh plan. After drain, the
controller freezes its checkpoint and compares the registry, effective definitions,
resolved infrastructure declarations and native IDs, execution environment, owner
grant and application inventory with the review.
The candidate checks native infrastructure against that exact frozen checkpoint
before retirement. A lost prepare acknowledgement is not retried: inspect the
original ticket and checkpoint before continuing.

## First transition {#first-transition}

Run `omnitron backend status --json` before planning an update. `mode: coupled` means the backend directly owns its workers. Those live forks and threads cannot be transferred to another parent without changing their lifecycle. **The first transition requires one controlled application restart.** The upgrade command refuses a legacy daemon before draining or stopping anything.

During an approved maintenance window, preserve the current configuration, project registrations, running inventory and previous build. Merge the following into the existing daemon configuration; do not replace its authentication or access settings:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

The directory must belong to the daemon user, have mode `0700`, and be short enough for Unix socket paths (the longest generated socket must fit within 100 bytes). Checkpoints and sockets use `0600`. Configuration must be serializable; executable hooks belong in application bootstrap modules.

Start from a sealed backend artifact and verify application health, readiness, child PIDs, pool membership and registered runtime integrity. Application bootstrap workers use their application's installed Omnitron adapter and Titan instance, preserving DI identity independently of the backend's dependency tree (class module entries also receive the exact loaded `RootModule` constructor in `afterCreate(app, RootModule)`, and trusted owners attach dedicated single-claim storage executors via `@omnitron-dev/omnitron/storage-bootstrap`). An incompatible or missing adapter is refused with an explicit error.

## Build and seal {#build-and-seal}

Build and test in a separate checkout or staging directory. Never rebuild dependencies underneath a live application. The source tree must be clean and the backend must contain a valid `BUILD.json`.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

The freezer copies the installed runtime dependency closure and the current Node executable into a new tree owned by the instance account (copying numbered packages with 4-way concurrency while preserving the Node 22 binary and refusing to merge into an existing root directory), rewrites package links inside the artifact, and records file hashes in `RUNTIME.json`. It performs no install scripts, package upgrades or network operations. Optional `package=compiled-package-directory` arguments select explicitly built workspace packages; their versions must match the installed graph. Keep the current sealed artifact for rollback. If the package includes Console, its complete output must be present at `webapp/dist/index.html`; a partial `webapp` directory is rejected. Headless packages omit the directory. Include the frontend before sealing rather than modifying an installed artifact.

Use the artifact's Node executable and CLI when starting that release:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Permanent installation and cold start {#permanent-installation-and-cold-start}

`backend upgrade` installs both the candidate and rollback into the instance's permanent store before draining the backend. Each directory is addressed by its complete SHA-256 under `$OMNITRON_HOME/runtime/releases/`. Copying never moves or rewrites a running release. The copied Node executable, backend and dependency closure are revalidated before publication and execution; an existing directory with different contents is refused.

The startup selector is stored transactionally in `runtime/state.db`, using the existing daemon state store with full SQLite durability. It records the current release, previous release, selector revision and a separately pinned launcher release. An exclusive installation lease prevents concurrent upgraders or selectors; a dead installer's lease can be recovered. Cold startup shares that lease until the daemon has initialized, closing the version-selection/PID-file race.

After the first successful upgrade, use the stable entry point:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

For a different `OMNITRON_HOME`, the launcher lives in that instance's `runtime/bin` directory and retains the instance path. It follows the selected release and uses that release's own Node. The normal detached and foreground startup paths also honor the selector. A missing, modified or incompatible selected artifact is an error, never an implicit fallback to a source checkout.

Foreground startup releases the installation lease after initialization while keeping the daemon process running. A launcher that forwards to the selected runtime waits for that process and preserves its exit status. The native CLI qualification covers detached startup, installed foreground startup and forwarding from another runtime, including RPC shutdown and a repeated invocation against an already running daemon.

To prepare an installation while the backend and execution owner are stopped:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` only copies and verifies. `select` refuses a running backend or owner, an unfinished activation and an incompatible migration transition. Use `upgrade` for a running resident installation. Selecting a release does not replay an old handoff checkpoint: a normal cold start reads the current project registry and configuration. A living owner with existing applications still requires validated recovery rather than startup reconciliation.

The activation intent is durable before retirement; the selector commits only after public readiness and application identity checks. If the coordinator dies or publication fails, the unfinished activation blocks cold startup. `backend recover` can verify and acknowledge an already-ready successor without launching a second controller; otherwise it restores the verified rollback after proving the backend is absent and the owner inventory is unchanged. Administrative diagnostics and recovery remain accessible through the stable launcher during this state. After a successful activation, the proven management release becomes the recovery bootstrap; a failed candidate cannot replace it. A later legacy rollback retains that capable management release.

`execution/active-backend.json` remains a diagnostic receipt. The installation database is the startup selector. There is no automatic release deletion: retain the selected, rollback and launcher releases, and every artifact still used by an owner or application. In particular, installing a permanent backend does not relocate an already-running owner from its original artifact.

## Replace the backend {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` validates both candidate and rollback artifacts without draining requests.
Whenever preserved infrastructure is present (including retained project-checkout
gateway generations), replacement verifies **both** candidate and rollback
adoption before delegating to an existing guardian and again against the frozen
checkpoint before retirement, distinguishing container vs. peer refusals via
typed issue codes (`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`). During
post-start acceptance on an unchanged, fully matched running allocation,
`probe-pending` (stale or failed native probe on a still-healthy generation)
defers acceptance within the observation deadline rather than failing
immediately. `omnitron backend select <sha256> --check`
additionally supports `--check-return <selected-sha256>` (incompatible with
`--schema-plan`) to verify deployment and return runtimes, bidirectional
migrations and live cold-start infrastructure previews in one read-only
inspection (`returnCheck`), and reports `directPairRestartProtocol: 1` when
direct cold A→C replacement is supported and `infrastructure.ownerActions`
(`redeliver` / `inspect-receipt`) for user-service controller-managed apps that
need a fresh delivery or receipt inspection before an owner switch.
`omnitron --json backend install` reports `receiverRetentionProtocol: 1` on
administrative receiver installs and emits `RuntimeCopyRefused`
(`kind: 'runtime-copy-refused'`) when pre-copy reserve checks refuse before
copying. Activation repeats validation before retirement. Changed database migration files are refused by default. A compatible master schema expansion requires the separate, exact plan described below. A replacement also inspects the existing migration journal through Omnitron’s shared Kysera runner before opening public ingress. Pending, changed or unapproved unknown migrations refuse readiness; this check never creates history or applies migrations. Legacy records without checksums remain explicitly unverified by `omnitron migrate verify --daemon`. Applying a migration separately does not bypass the artifact compatibility check.

The replacement proceeds through these boundaries:

1. Reject active SSH sessions, file transfers, pipelines and release builds. Drain admitted RPC calls, property operations, Netron tasks and infrastructure reconciliation through their replies.
2. Verify and install candidate/rollback artifacts; validate native container identity and specifications. Capture project ownership, retry backoff, monitoring configuration and application identities in a private checkpoint.
3. Pause metric polling and alert evaluation. Finish collecting any requested child samples and persist the accepted batch. Wait for alert work already in flight to settle. Once these steps succeed, record the new controller grant before allowing its first mutation. The owner checks the epoch on writes and acknowledgements.
4. Retire only backend services. The owner continues running applications and capturing logs.
5. Start the candidate and adopt existing infrastructure. Open public RPC and resume metric polling once the candidate is ready.
6. Verify public readiness, owner identity, epoch, application PIDs, start times and restart counts. Only then complete retirement.

**If the handoff times out before retirement.** The serving backend resumes polling.
Check `omnitron --json backend installation` for an unfinished activation and
`omnitron --json status` for the owner and application generations.
`omnitron --json metrics` shows the last committed write, queued samples and
the count dropped in this process.

A serving backend built from `0f4b697b` or a descendant reports what it was
waiting for at the 30-second deadline. For example, `child metric sampling` identifies an
outstanding pull, `metric storage flush` identifies persistence, and
`writing the firing delivery receipt` identifies a database write after an alert
was sent. `pendingSamples` and `writing` show the metric queue at that instant.
Metric persistence can finish while a notification is still being delivered.
Older builds reported a single metric timeout for all of these waits.

A pool can replace a worker after the handoff under its normal recycling policy. Compare the inventory captured at transfer time first. For a later PID change, match the worker ID in the owner log to its recycling reason (for example, `max_lifetime`) and its exit code.

A failed candidate is stopped and the previous artifact is started under a fresh epoch. Rollback does not reuse an old grant. A failure to prove identity or inventory preservation stops automatic recovery rather than guessing which processes to kill or relaunch.

A service that failed before creating a container can transfer its failed state when native Docker inspection confirms that the container is absent. The checkpoint binds that absence separately from the desired service and its error; the candidate verifies it again and preserves the failure. An unavailable Docker daemon is not evidence of absence. A missing previously observed container, changed container identity/specification or legacy checkpoint without this evidence still refuses transfer. Handoff does not repair infrastructure or turn a failed service healthy.

### Verify an earlier mount receipt {#historical-mounts}

Some older backends recorded mounts in the order returned by Docker.
During handoff the candidate checks each retained container once. If the
canonical comparison differs, the candidate can compare the complete
earlier receipt against the same observations in their original order.
It cannot mix comparison formats across services or try alternate orderings.

After a match the monitor uses canonical comparisons. It keeps the original
approval for recovery and checks the resources again on return. If required
evidence is missing, handoff stops. A changed gateway file needs a separate
[reviewed configuration update](./releases.md#prepare-gateway). A running
container alone cannot prove which configuration its workers loaded.

## Recovery after a backend crash {#recovery-after-a-backend-crash}

A sealed resident backend maintains a private recovery journal beside the owner socket, in `execution/recovery.db`. It reuses the daemon SQLite store with `synchronous=FULL`. Before changing ownership bookkeeping, it durably invalidates the previous certificate; a failed write refuses the mutation. The last snapshot remains available privately for diagnosis but is never accepted as a current recovery certificate.

Every five seconds, a quiet backend reads its owner, project registry and infrastructure bookkeeping without draining ingress, provisioning containers or pausing applications. It publishes only a stable generation with no unfinished execution mutation or lifecycle operation. Active SSH sessions, transfers, pipelines and builds prevent certification. Unchanged snapshots are not rewritten. `execution.recovery` reports `pending`, `ready` or `unavailable` with the reason; a pending operation is not an application health failure.

Run `omnitron backend recover` without a checkpoint to restore a crashed backend from its current certificate. It refuses a live controller, an unfinished activation, an unverified or different selected artifact, an externally changed project registry, a changed owner/controller grant or any difference in the recorded application inventory. Infrastructure adoption checks actual container specifications before public readiness. Recovery obtains a fresh fenced grant and uses the same validated replacement path as a planned update; it never replays application startup or migrations.

A crash during a mutation can leave recovery uncertified. A changed process inventory, including an application restart after the certificate, also requires reconciliation rather than automatic adoption. Use the reported reason and private journal to investigate; do not stop a living owner to make the check pass. If recovery itself is interrupted after preparing its grant, the runtime installation records the explicit handoff checkpoint for `omnitron backend recover /absolute/private/handoff-ID.json`.

Additional targeted recovery and upgrade controls:

- **Certified-candidate rollback:** if a candidate backend already published its
  own recovery certificate before a final inventory check failed, preview and
  apply rollback with
  `omnitron backend recover <checkpoint> --certified-candidate --check` and
  `--review <sha256>`.
- **Cold current-state recovery:** after a reviewed writer exits under an
  `unconfirmed` hold, inspect `omnitron backend installation --recovery`
  (`userServiceBinding`) and review recovery with
  `omnitron backend recover --current-state --check` followed by
  `--review <digest>`.
- **Guardian checkpoint & pre-checked upgrade:** prepare a guardian replacement
  from an existing recovery checkpoint with
  `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>`,
  or execute an upgrade bound to a saved check file with
  `omnitron backend upgrade <dist> --from-check <file>`.
- **Progress reporting, revalidation & automated local sync:** set
  `OMNITRON_UPDATE_PROGRESS=1` to stream newline-delimited progress events on
  stderr during `omnitron --json runtime update`. For an unchanged local
  development scope, use `pnpm exec xec update local-auto --status` and
  `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` (waits up to 60s
  on each side for transient `pending` recovery certificates with
  `code: 'execution-busy'` during shutdown/startup; reuses a verified installed
  runtime and matching prepared plan from a preceding `--dry-run`, verifies any
  separately accepted `stack-reattest` (`scopedReview`) handoff for a changed
  clean consumer commit via `omnitron --json sdk status --project-dir <root> --stack <stack>`
  before preparation and again before activation, builds the
  controller incrementally via Turbo while resolving the controller verifier
  from its own package, honors `OMNITRON_DEV_BUILD_ENV` for explicitly
  allowlisted compiler environment variables, and after acceptance hands cleanup
  to a detached background worker recorded in `runtime/accepted-cleanup.json`
  while releasing obsolete role references in `runtime/local-updates/` only
  across an unbroken chain of accepted owner handoffs, reporting structured
  retention reasons under `policy` / `reasons` and retiring superseded Console
  references after verification),
  `pnpm exec xec update revalidate <project> <stack> --reader-commit <sha>`
  (`stack revalidate --checkout-restart`) when bridging a prior local backend
  that predates checkout gateway restart recovery, or
  `pnpm exec xec update deploy` / `pnpm exec xec host-update --direct` for host
  upgrades (including Linux user-manager `kind: 'user'` resident handoffs staged
  with `xec host-operator --user-pair`, where `verifyManagedBoot` re-proves
  installed receipts, executables, infrastructure and release trees across
  resident restarts; after confirmed Linux system- or user-scope cold updates,
  the controller automatically dispatches a separate retention lease to retire
  superseded runtimes after verifying all four local SQLite stores and auditing
  `node.runtime.retention`).
- **Studio and Flows rollback compatibility:** before rolling a controller back
  to an older sealed release, check `shared/controller-journal-formats.json`
  (`studioProviders: 1`) and drain or fence active Studio team turns, concurrent
  adapter sessions and peer flow transfers; an older controller that predates a
  journal format cannot safely reopen newer room or flow transfer records.

The journal does not itself install an OS supervisor or promise recovery from owner/host failure. The unmanaged mode still needs an operator or external controller to invoke recovery after proving the backend is dead.

## Independent OS supervision {#independent-os-supervision}

With `executionHost.enabled`, `omnitron service install --prepare` writes a reviewable plan under `runtime/supervision-plan` without stopping processes or loading OS services. The plan contains the private runtime configuration and both service definitions. For a living backend, preparation requires its current recovery certificate and takes the environment from that process. It waits up to 15 seconds for a pending certificate, releasing the installation lease between attempts so the publisher can make progress. Every attempt repeats admission checks; the certificate must match both the current backend PID and selected runtime. An expired wait reports the concrete refusal and publishes no partial plan. This wait never stops processes or bypasses recovery validation. Installation retains the prepared environment across the pause instead of replacing it with the installing shell’s values. An active unmanaged owner cannot change OS service ownership in place: complete a controlled initial shutdown before `omnitron service install`. Installation refuses a running backend or owner instead of stopping them implicitly.

The default plan pins both roles to the selected runtime. To prepare a different
installed owner, use `omnitron service install --prepare --owner-runtime <sha256>`.
The ordinary artifact verifier checks its sealed bytes, native compatibility and
execution capabilities against the selected backend. The plan records both hashes
and renders each role from its own executable; installation requires the same owner
and selected backend hashes and service scope. This permits an explicitly qualified
recovery combination without editing generated service files. It does not establish application or data-schema
compatibility: qualify those separately, including any source-watch limitations.

After stopping the instance, repeat `omnitron service install --prepare` to
review a different installed owner or newly selected backend. Preparation validates
the saved plan's structure, instance, execution directory, service scope and native
role identities. It copies the saved private environment exactly, including its
secrets, even when the preparing shell has no corresponding variables. An invalid
saved record is refused; preparation does not replace it with shell defaults.
Review the new plan before installing. Installation still refuses changed owner
or backend selections until an explicit preparation has recorded those bindings.

Preparation and installation share the runtime operation lock. Installation also
requires launchd jobs to be unloaded, or systemd units to be inactive with no queued
job, and rechecks process evidence before writing active files. Unknown OS query
results refuse installation. For a planned owner window, first require a ready
recovery certificate, a ready guardian with no pending operation, and a settled
runtime selection; a certificate can become ready before a handoff finishes.

For an owner maintenance window, review and stop each application stack with
`stack stop <project> <stack> --keep-infrastructure --dry-run`, then execute the
same mode with its review digest. This retains databases, caches, other stack
containers, ownership and selected releases while durably disabling application
resume and fencing watcher/recovery starts. Confirm process exit and every
per-node receipt before shutting down native owner services. Do not substitute a
full stack stop when the plan requires infrastructure to remain available.
Retained containers alone do not prove application or data-schema recovery safety;
qualify the exact releases and domain recovery separately. After the new owner is
verified, explicitly start the reviewed releases and check their health. A backend
or owner restart must not silently undo the maintenance stop.

The owner runs in `dev.omnitron.owner` on macOS or `omnitron-owner.service` on Linux. The existing daemon service runs a guardian, which owns all backend generations. It uses the same replacement and certified recovery functions as the CLI. CLI upgrades and recovery delegate through its private Unix socket, so a shell-launched successor cannot escape OS supervision. The selected backend’s private control identity determines its instance home before supervisor lookup; a custom public socket is never redirected to the invoking shell’s default instance. Recovery obtains the instance from the validated checkpoint or certified journal and checks its execution directory. A guardian refuses another instance’s upgrade or recovery. No public HTTP endpoint exposes this socket.

A periodic guardian health inspection does not represent an operator operation. One command can reserve admission while that read-only inspection finishes, for at most ten seconds. A second command, active recovery or shutdown is refused. Admission repeats isolation checks before starting work. A timed-out command is never executed later, and `operationPending` includes the reserved command. The correction lives in the guardian: replacing only the backend cannot update an older guardian's admission behavior.

Before accepting the managed owner, the backend verifies native launchd/systemd main PIDs, its guardian parent and, on Linux, separate owner/backend cgroups. Configuration or environment flags alone cannot establish isolation. Service entry points verify their pinned artifact before importing the runtime. Backend candidates remain in the guardian's process group; the owner and application processes remain in their separate service.

If a backend dies, the guardian restores it only from a certified checkpoint or a recorded interrupted activation. If the guardian dies, the OS restarts it and the same ownership checks apply. Recovery retries use bounded backoff and preserve the reason when state cannot be proved. `omnitron service status` reads guardian diagnostics even while the backend is unavailable; private `execution/supervisor.log`, `supervisor-state.json` and `backend-startup.log` provide the underlying evidence. A living unverified backend is never duplicated or killed automatically.

The owner service deliberately does not restart after a crash on the same host boot. Some classic applications use separate process groups, so a fresh owner cannot assume all of its predecessor's processes disappeared. A durable receipt distinguishes clean shutdown, a new host boot and uncertain ownership. Reconcile the surviving processes before owner recovery; changing the receipt alone is not reconciliation. Normal `omnitron down` stops both services and applications, and `omnitron up` starts them again. Backend-only OS restarts retain applications when a certified checkpoint is available.

For system scope, prepare as the non-root instance owner with `omnitron service install --scope system --prepare`, then have an administrator install the reviewed unit files at their reported paths. System units name that account explicitly. Do not prepare the application runtime as root or copy secrets into unit environment directives. The private supervision record retains required runtime environment values; unit definitions carry only the instance path.

### Migrating an existing Linux node {#migrating-an-existing-linux-node}

A coupled daemon owns its application processes. Its first transition to independent system services requires a controlled application restart. Subsequent **backend** replacements retain the owner, application PIDs and runtime dependency bindings. Replacing the owner itself still requires a maintenance window.

Prepare a sealed copy using the Node executable and installed dependencies of that node. Before stopping anything, validate its application bootstrap readers, operational health, private socket permissions, native supervisor identity and saved environment. Save the old configuration, unit definitions, project registrations and online SQLite backups; prepare the new owner/backend units and a concrete rollback procedure alongside the running installation.

An owner replacement also requires cold application recovery checks in both
directions. Run ordinary release admission against the actual project
registrations, configuration inputs and selected archives for the candidate and
rollback. A running application's retained launch handle does not prove that a
fresh owner can load its release after those inputs change. Successful backend
handoff checks alone do not qualify that recovery. Resolve declaration drift
before the window; do not bypass digest verification during recovery.

Bootstrap children and pools use the application's declared `cwd`, falling back
to its project directory. Persistent files belong there or in an explicitly
configured data directory, never in the sealed owner runtime. Validate this
boundary with real child processes; an unchanged package hash does not excuse
unexpected writes to an installed runtime tree.

Preserve the existing instance account, home and application dependency bindings. Changing a root-owned legacy installation to another account is a separate migration: it can affect application files, credentials and container access. The automatic `service install --prepare` flow continues to require a non-root account for new system installations. An administrator-reviewed migration of an existing root-owned instance must explicitly retain that identity and private control paths; it does not authorize a second daemon or shared sockets.

During the approved window, disable file watching, stop applications gracefully, verify their processes have exited, and then retire the old daemon. Enable resident execution, select the sealed runtime and install the two independently supervised services. Start the owner before the backend. Confirm the original application inventory, operational health, ready recovery certificate, separate native cgroups and durable log delivery before proceeding to another node.

Plan process startup and domain readiness separately. A stream processor can be
online while it reconstructs a complete observation window; a healthy connection
or running PID is not evidence that its outputs are usable. Set the acceptance
budget from the workload's real data requirements, startup latency and sampling
cadence. For example, a five-minute input window can require a further full minute
at the boundary. A generic four-minute health timeout would force a needless
rollback and create a second gap in that input.

Record the latest pending check, its reason and elapsed waiting time. A later
successful connection replaces an earlier socket error in the diagnosis; do not
report that stale error when domain health is the actual blocker. Preserve the
original health result and withhold dependent outputs until it passes. Never
fabricate completeness, replay a missed forecast, or repeatedly restart a healthy
collector to clear a data-window warning. Include the same readiness requirements
in rollback verification. If runtime restoration has succeeded but data readiness
is pending, report those states separately and verify recovery before closing the
maintenance record.

Rollback restores service ownership, configuration and the retained runtime. It must first prove that the new owner and its application processes have stopped. Keep newly written logs, replication acknowledgments and application data: do not restore a pre-transition SQLite snapshot over them. Retain the failed transition's runtime and execution journals for diagnosis.

Remote application deployment recognizes a settled, sealed managed backend through its selected runtime, native guardian parent and separate owner/backend cgroups. A stale selection or mismatched process is refused. The coupled `fleet upgrade` workflow refuses an independently supervised node before stopping or rebinding any application. Use `fleet rollout` for registered remote managed backends and `backend upgrade <sealed-runtime>/packages/0/dist` for the local supervisor. Keep framework bundles still referenced by applications.

## Checksum metadata on existing migrations {#checksum-metadata-on-existing-migrations}

Adding a declared checksum to an existing procedural migration does not change
its schema operation. The shared compatibility check used by cold selection and
backend replacement admits this change only when all migration files and
folders are unchanged and the registry's executable syntax is identical after
removing those literal checksum properties. Names, order, imported `up`/`down`
bindings and SQL migration references must remain unchanged. Dynamic entries,
changed bodies, hooks, extra statements and replacement of an already declared
checksum are refused. Inspection parses the registries without importing them or
executing migration code.

An older guardian still compares the complete registry byte for byte. The
candidate CLI explains this limitation before draining anything. Use the
[existing guardian transition](#updating-the-guardian) to install a guardian with
`migrationChecksumMetadata: 1`, retaining the selected backend, execution owner
and application processes. Then repeat `backend upgrade --check` and the
reviewed backend transition. This does not require an owner replacement; other
owner capability changes remain a separate maintenance operation.

No migration-history rows are rewritten or adopted by this compatibility check.
Historical null checksums stay unknown, including their original execution times.
Rollback to an older registry may remove checksum declarations, but never removes
recorded checksums from the database. That older runtime may be unable to verify
those declarations; it must not be reported as fresh integrity proof. Changed
SQL/schema still requires the separate schema plan below.

## Compatible schema expansion {#compatible-schema-expansion}

Schema changes and backend replacement are separate operations. `omnitron backend schema prepare` reads the running master’s database and saves a private plan; `omnitron backend schema apply` applies or resumes that plan under the same Kysera advisory lock as normal Omnitron migrations.

If the active launcher predates these commands, invoke the verified candidate directly: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Installing an artifact alone does not select it or update the running launcher. After successful backend activation, the stable launcher uses the selected release.

Before preparing, activate a compatibility bridge that supports schema expansion protocol 1 while retaining the existing migration registry. For independent services, update the guardian to a release that understands schema plans. Both steps preserve the execution owner and application processes. A legacy backend without the compatibility protocol is refused.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

Preparation installs the sealed candidate without selecting or running it as the backend. From Omnitron 0.4.13, it uses the same fresh ownership review as backend handoff: a known, locally owned backup may continue while the database is inspected. This review neither cancels the backup nor certifies recovery. Applying the schema still requires a current idle recovery certificate; no DDL is authorized by preparation alone. The plan identifies both complete runtime hashes, the instance, the actual PostgreSQL database and schema identity, unchanged migration bodies, the ordered registry, exact new checksums, current history and retained owner. It contains no database password. Only migrations explicitly declared as backward-compatible expansions in the candidate’s reviewed policy qualify. A new filename alone is insufficient. The published 0.4.13 policy covers replication receipt outcomes, metric history, cluster leases and nullable pipeline admission records. Each candidate declares its supported expansions in `schema-expansion-policy.ts`. A runtime rollback keeps additive columns and their data. It must not run a destructive down migration to erase reviewed requests or recovery history. Qualify the retained rollback runtime against the expanded schema and its public DTO projection.

Apply verifies the live instance and selection again. It durably publishes the exact compatibility receipt **before** executing DDL, then checks the history again on Kysera’s locked connection. Database lock acquisition is bounded to five seconds per lock and individual statements to sixty seconds; a blocked database produces an error, not an unbounded schema wait. A coordinator interruption can leave an approved plan: rerun the same `apply` command. Committed additions are recognized by their recorded checksums and are not replayed. Unrelated history changes, drift, missing definitions or a different database stop the operation.

The daemon journal now stores new content checksums through Kysera’s nullable checksum column. Existing names, timestamps and unknown legacy checksums remain unchanged; this does not attest old source retroactively. Read-only inspection never creates the column. During migration setup, Kysera adds it while holding its existing lock. The deployed journal and lock identity are retained.

A compatibility runtime accepts future migration history only when a private receipt matches its own immutable artifact, original migration bodies, database identity and every observed future checksum. This also supports a cold restart after a migration commits but the coordinator dies before marking the plan complete. Unknown or checksum-less future rows are refused. A compatibility runtime cannot roll back migrations it does not own.

In builds containing `d52ccdde`, the **Linux storage degraded** alert adds
PostgreSQL migration `018_host_storage_alert` on the master and migration
`002_host_storage_alert` on SQLite nodes. Before expansion, run a compatible
backend that can distinguish locally generated alerts from events received from
an authenticated node. Omnitron verifies the retained writer and the exact
migration body. A previous event whose origin cannot be established stays in
history as unverified. The master binds the new schema to both sealed runtimes
in its local receipt. A SQLite node applies its migration at startup and can
return to that compatible backend with its local history intact.
[Host storage diagnostics](./diagnostics.md#host-storage-health)

To return to the retained bridge, use `backend upgrade <bridge-dist> --schema-plan <same-plan>`. The schema stays expanded. Both upgrade and rollback revalidate the applied plan and database; `--schema-plan` is not a general compatibility override. Keep its plan, receipt, receipt index and both sealed releases for as long as rollback remains required.

From Omnitron 0.4.13, a stopped managed instance can select an installed runtime using the same applied evidence:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

The database is inspected through the private managed environment. The original rollback binary stays pinned; a corrected candidate must retain the target’s complete master and node migration tree. Published approval, database identity, registry order, checksums and history are revalidated. Inspection uses read-only PostgreSQL sessions. No DDL or new approval is implied. The normal stopped-service requirement and infrastructure review still apply. Other persisted formats, such as a reviewed unknown backup, can independently forbid an older backend even when its SQL schema is compatible.

After an application-level rollback, the additive schema may already be committed.
For a corrected candidate with **identical migration definitions**, prepare a new
binding from the retained, applied plan:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

Preparation verifies the original sealed runtimes, database identity, registry
order, migration bodies, checksums and complete execution history. It retains the
original baseline; legacy unknown checksums remain unknown. Applying the new
binding takes the same migration lock and performs no DDL when the reviewed
expansion is already complete. An unfinished plan must be resumed first; a new
migration, changed history or foreign rollback runtime is refused. The original
plan and receipt remain available for audit and rollback.

This workflow currently covers master PostgreSQL expansions. Local node SQLite transitions, destructive schema changes, order changes and edits to deployed migration bodies need a separate rollout. No public Console endpoint can execute schema plans or local artifacts.

## Updating the guardian {#updating-the-guardian}

`omnitron backend guardian` manages the guardian independently of the backend selection and execution owner. For supported user services and qualified root-owned Linux system services, `omnitron backend guardian prepare` saves a plan and `omnitron backend guardian apply` applies or resumes it:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Pass the sealed runtime root to `guardian prepare`, not its `packages/0/dist`
subdirectory. That compiled directory is the input to `backend upgrade`; the
guardian installer resolves its own files from the runtime manifest. Reviewed
rollback uses each role's recorded artifact when these releases differ.

Use a management runtime that provides `--check`. It reads the prepared plan and
rechecks the selected backend, owner, inventory, pending operations, native unit
and Linux stop boundary without starting the transition. Review `phase: prepared`
and `checked: true` before approval. A completed plan returns its earlier receipt
with `checked: false`, which is not a fresh readiness check. Apply performs the
checks again under the installation lease.

After reviewing the current evidence, apply the same plan separately.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

If the installed launcher predates these commands, invoke the candidate's `node` executable and `packages/0/dist/cli/omnitron.js` directly. Preparation verifies and installs the sealed management runtime, records the loaded unit file and current owner/application identities, and saves a private plan. It does not stop services. The record contains the original supervision configuration and unit for recovery; do not publish its contents.

The serving backend supplies its public socket path through its authenticated
private control service. Reading this configuration does not require a recovery
certificate. With `backupHandoffProtocol: 1`, the plan also records the exact
locally owned backup attempts that the transition may cancel. Preparation and
`--check` only inspect these operations. Restores, unknown outcomes and operations
without confirmed local ownership remain blockers.

Apply passes the reviewed references to the ordinary backend handoff. Before
preparing, and again against the frozen checkpoint before retiring the old
guardian, the transition revalidates the selected backend artifact and adoption
contract. An attempt
that already finished is observed without replay; a new or changed active attempt
requires a new plan. After draining the approved backups, the backend obtains its
strict checkpoint and records an activation intent. Only then does Omnitron stop
the guardian's native OS job, replace its unit and private configuration, and
start the new guardian. The existing backend release is restored with a fresh
controller epoch. The owner and application processes remain in their separate
job. CLI and Console requests pause while backend control is restored.

If the preparation reply is lost, the plan remains `preparing` with a persisted
SHA-256 `prepareBinding` pinning plan ID, runtime hash, PID, selection revision,
controller grant and configuration digests (cleared on abort). Continuing the
same plan must observe its original controller ticket and matching binding; it
never repeats an unacknowledged preparation or infers success from a missing
reply.

A pool can recycle a worker while a plan awaits review. If the read-only check
refuses a changed inventory before retirement, prepare a fresh plan and review its
new PID and inventory evidence. Preserve the old receipt. A change after the
transition started requires inspection of its original phase and checkpoint.

The plan is resumable: run the same `apply` command after a coordinator interruption. It refuses changed units, a different owner, changed application inventory or a conflicting activation. A completed plan returns its original receipt without starting another process; use `omnitron backend status` for current state. To return to a previous guardian, prepare a new plan for its retained sealed runtime. No database migration is performed, and backend candidate compatibility checks remain in effect.

Guardian replacement supports user launchd/systemd services and root-owned Linux
system services with a loaded, independently stoppable unit. For system scope,
preparation checks the installed unit, its executable, stop propagation, hooks
and drop-ins. Apply rechecks these properties and preserves the unit's account,
environment and working directory. Prepare and review a separate guardian plan
for installations that predate the fenced fleet handoff. Updating the execution owner's runtime still requires an application maintenance window.

On Linux, the complete guardian cgroup must contain only the recorded guardian
and backend, with no occupied descendants. A refusal reports the relative group
and expected/observed PIDs separately from frozen or ambiguous group state.
A health inspection can briefly start another process in the root group.
During preparation and at the post-drain stop-boundary check in
`applySupervisorTransition`, Omnitron can wait up to 1.5 seconds between full
inspections when both original processes are present (`observeServiceFence`
with a `revalidate` callback). It verifies the same process lifetimes and
revalidates owner inventory, boot record, transition plan, selection and
activation after the transient child exits before stopping the guardian unit
(never repeating prepare, activation or retirement). If the refusal persists,
inspect the reported PIDs. A missing process, an occupied descendant or an
ambiguous group state fails inspection. Review and apply check the current scope
immediately, including the check before stopping the unit.

The kernel defines `cgroup.procs` as an unordered process set and can repeat a PID
during a read. The reader normalizes ordering and repeated entries while retaining
strict rejection of additional or missing processes. Process lifetimes, executable
identities and cgroup membership are independently checked twice; normalization
does not waive those checks. See the [Linux cgroup v2 interface](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

The recovery checkpoint monitor retries a busy snapshot once after 250 ms. This
avoids repeatedly sampling a short metrics drain at the same phase of a shared
five-second period. A busy owner is never certified: controller generation,
in-flight operations and ownership revision must still agree. Persistently busy
state remains `pending`, and stopping the monitor cancels the scheduled retry.

## Owner shutdown boundaries {#owner-shutdown-boundaries}

An owner update is a separate maintenance operation from a backend handoff.
Drain applications through the private owner control service, verify their PIDs
have exited, request graceful owner shutdown, and wait for its durable clean
receipt before unloading or replacing the native service. A timeout is a failed
transition; do not start a second owner or continue to the next host.

New systemd owner units use `SendSIGKILL=no` while retaining their cgroup and
`Restart=no`. A stop timeout leaves unresolved processes for explicit recovery;
it does not authorize a forced kill. Existing installed units retain their old
settings until a reviewed unit update. launchd retains its finite OS timeout:
complete the private graceful shutdown before unloading its job, rather than
setting an infinite system shutdown timeout.

The owner logs shutdown stages (`watchers`, `applications`, `processes`, `state`,
`logs`, `rpc`, `storage`, `complete`). Application-stop errors do not skip the final
process-manager termination attempt. Any failed application stop, manager drain,
termination or persistence step prevents a clean receipt; repeated shutdown calls
retain that failed result. Native PID lifetimes and empty process groups must still
be verified independently. Public application `stopAll` leaves the manager usable;
only the owner/lifecycle performs its terminal shutdown. Preserve an unclean receipt and the native journal. Recovery requires
proof about the recorded owner lifetime, stopped application inventory and empty
OS process groups; changing a receipt alone is never proof. Retain that evidence
and the original receipt when recording an explicit reconciliation.

Explicit crash reconciliation supports launchd on macOS and systemd system
services on Linux. The CLI seals the native observation before a separately
approved drain, then verifies it again before issuing a one-use acknowledgment.
Preparation requires all recorded previous owner identities to be proven gone
and no live owner socket. A surviving backend/guardian and its socket remain in
the sealed inventory; they do not prevent preparing a reviewable plan. They must
be stopped, together with all recorded application processes and sockets, before
acknowledgment. Preparation never authorizes a drain or starts a new owner.
The replacement owner checks the same evidence under an inherited-descriptor
kernel lock (`lockf` on macOS, `flock` on Linux). Helper exit leaves the lock held
by Node; process death releases it without stale lock-file deletion. The original
unclean receipt stays intact, and a durable consumption record prevents replay
across interrupted acknowledgment publication.

macOS evidence binds the launchd domain and boot-session UUID, PID birth identities,
observed descendants, retained process groups and execution-directory Unix sockets.
It includes non-Node workers. The host and process-lifetime fences share the stable
`kern.bootsessionuuid`; changing legacy `kern.boottime` text is never evidence of a
reboot. A dirty legacy receipt is preserved and can be bound to the current UUID
only by explicit sealed reconciliation. Clean legacy shutdown receipts remain
valid for ordinary startup; log assembly retains incomparable live legacy writers.
Process births are collected in UTC through one shared identity contract for log
recovery, native owner evidence and rollout coordination. A legacy local-time
identity remains ambiguous while its PID is alive; changing the observer timezone
cannot prove process death or release an update fence. New macOS recovery plans
use protocol 2, so earlier recovery tools refuse them instead of misinterpreting
the UTC identity. Use the current recovery tool and owner for such a plan; a
legacy owner requires a separately reviewed compatible recovery procedure.
Rollout journals retain a null legacy birth field alongside the canonical lifetime
so older backends conservatively retain a live writer during rollback.
Unlike Linux cgroups, process groups cannot reveal
an unrecorded process that detached and reparented before observation. Supply the
complete recorded cohort and independently audit the drain; incomplete native
observations refuse recovery. Recovery never signals processes or adopts their
handles. See the [CLI recovery procedure](./cli.md#recover-after-an-execution-owner-crash).

## Changing owner log routing {#changing-owner-log-routing}

A launchd unit generated by current Omnitron retains structured stdout together
with stderr; systemd uses the native journal. See
[owner and supervisor journals](./observability.md#owner-and-supervisor-journals)
for paths and retention boundaries. Previously generated launchd units may still
contain `StandardOutPath=/dev/null`.

For a logging-only correction, retain the exact owner runtime, Node executable,
arguments, environment and restart policy. Back up the installed unit and change
only its stdout destination. Prepare the rollback before unloading the job:
changing a plist on disk alone does not repair the live owner's stdout.
Stop the backend and owner gracefully, verify the clean owner shutdown receipt,
reload the corrected job, then restore the backend and the exact application
inventory. Confirm new JSON records and stderr reach the destination. If startup
or application health fails, stop the candidate jobs gracefully and reload the
saved unit with the same pinned runtime. Preserve databases and experiment data;
do not restore a stale database snapshot over new writes. An uncertain owner
shutdown requires reconciliation, not an automatic second owner.

## Long-lived RPC clients {#long-lived-rpc-clients}

The backend also reconnects to the resident execution owner after a broken private socket. Every connection rechecks socket ownership and permissions, then verifies the owner identity before sending retained event cursors, acknowledgments or mutations. A different owner is never adopted automatically. Observation polling uses its own transport with a four-second request deadline; a slow monitoring request cannot accumulate abandoned polls or interrupt a long-running application operation. An acknowledgment failure raises a separate diagnostic from an observation failure. Both resolve after the corresponding operation succeeds.

Concurrent observation requests share the same pending operation. Activating replay waits for that operation, including persistence and acknowledgment, instead of returning early because a periodic poll is already running. A failed write or acknowledgment still leaves records in the owner journal and raises the delivery diagnostic; completion of an observation alone is not proof of durable delivery.

The clients returned by `createDaemonClient()` and the fleet TCP client reconnect on the next call after a backend disconnect. Service handles obtained with `client.service(name)` remain usable: each call resolves the service against the current connection. Netron still owns discovery, serialization, remote properties and stream transport.

Repeated or concurrent `Netron.connect(address)` calls share one persistent peer on that instance. An explicit replacement cancels an obsolete scheduled reconnect. Separate principals or independently owned connections require separate Netron instances with unique IDs.

Binary transport handshakes have a bounded lifetime. Disconnect rejects an unfinished connection immediately; stopping Netron cancels pending handshakes and reconnect timers. A late disconnect from a previous connection cannot remove a replacement peer with the same identity.

An invocation already sent when the connection fails is rejected immediately with `TransportLostError`, including its `pendingPacketId`. This is an unknown outcome, not a request timeout. **It is never replayed automatically:** a missing response does not prove that a mutation was not committed. Inspect the operation ID or current state before deciding whether to dispatch again. Live streams and references owned by the old connection must be reopened by their consumer.

During an orderly handoff, new requests and tasks receive an explicit `SHUTTING_DOWN` refusal while admitted work drains. A forced disconnect can still leave a reply unavailable. Persisted log and metric delivery is a separate protocol: journals/outboxes retain the original IDs until a database commit is confirmed, so lost acknowledgments can be replayed safely. See [capture, persistence and replay](./observability.md#capture-persistence-and-replay). Generic RPC calls, live streams and arbitrary event handlers do not acquire durable delivery from a transport reconnect.

Update long-running consumers to this client before relying on backend replacement. Updating the backend cannot replace client code already loaded in another process; older consumers that retain a raw service proxy need a separate controlled restart with the updated dependency. Pin that dependency independently of the backend, especially for applications with registered runtime integrity checks.

## Short-lived socket probes {#short-lived-socket-probes}

Titan PM checks old Unix socket files before considering removal. A live connection remains open until the first server greeting, EOF or a bounded 250 ms deadline; only an explicit `ECONNREFUSED` on an old, unowned path permits removal. This avoids closing immediately before a retained application sends its greeting during backend startup.

Netron also cancels an unsent greeting when the connection closes and observes the write result. An expected pre-handshake close is a debug event; a write failure on an open connection is an error with `connectionId`, transport and `phase: handshake`. Do not suppress all transport write errors: a failed application RPC requires its own delivery assessment.

## Interrupted operation {#interrupted-operation}

Check the original command's error and the private execution directory before taking action. Never print or publish checkpoint contents: they include resolved configuration and environment variables.

| State | Action |
| --- | --- |
| Need read-only status while public RPC is down | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` reports phase, `previousAdoptionChecked` and `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` or `unconfirmed`) without mutating state |
| Prepared, original backend has not retired | `omnitron backend abort /absolute/private/handoff-ID.json` resumes it |
| Backend retired or candidate failed; no backend is alive | `omnitron backend recover /absolute/private/handoff-ID.json` restores the previous artifact with a fresh epoch |
| Successor is ready, but selection publication was interrupted | `backend recover` validates its artifact, owner, epoch and inventory, then acknowledges that existing process |
| Managed macOS user `prepared` hold after restored source published `ready` and exited | `omnitron --json backend recover --certified-source --check`, then `--review <sha256>` to archive the unconfirmed hold and authorize same-release continuation |
| Backend marker belongs to an unrelated live process or the original active backend | Recovery refuses takeover; inspect it or abort a preparation that has not retired |
| Owner died, inventory changed or checkpoint is stale | Automatic recovery is refused; reconcile actual application state before planning maintenance |
| Journal commit is uncertain | Recovery reads the durable grant before preparing another epoch |

Recovery checkpoints describe a particular replacement, not a continuously updated backup of project state. They must not be replayed after unrelated configuration or application changes.

For managed macOS user installations where the previous backend exited while the
owner remained in `prepared`, prepared-source recovery requires a replacement
guardian advertising `preparedSourceRecoveryProtocol: 1`. Guardian replacement
verifies both the exited PID and unloaded launchd supervision between `bootout`
and `bootstrap`, and records `started` before `bootstrap` so resuming an
interrupted step never issues duplicate `bootout` or `bootstrap` calls. Under a
durable hold, the guardian cancels only the exact original uncommitted ticket and
requests one replacement ticket with its persisted `controllerId` rather than
retrying a lost acknowledgement.

When verifying recovered infrastructure on a `preparedSource` handoff, a frozen
timed-out Docker health probe (`exitCode: -1`) may be superseded by a later
passing probe (`exitCode: 0`) only for the identical container ID, `startedAt`,
running/healthy state and strictly advancing timestamps. `omnitron backend
installation --recovery` separates environment checks from writer checks and
reports exact `stateMismatch` categories (`readiness`, `probe-identity`,
`probe-time`, `state` or `missing`). During `--certified-source` continuation,
worker pool rotation is permitted only when application membership, generations,
watches and worker counts match and native infrastructure adoption re-verifies.

## Diagnostics and access {#diagnostics-and-access}

`omnitron status --json` includes `execution`; `omnitron backend status --json` reports the owner PID/identity, controller epoch, phase, observation age and blockers. A missing owner connection makes application state unknown. The backend does not infer that applications stopped from a control-channel failure. `execution.connection` reports `connected`, `unavailable` or `owner-changed`, the last successful observation timestamp and a concrete error. An observation older than five seconds is unavailable even before a failed request returns. `omnitron backend status` uses the independent control-status endpoint if application inventory cannot be read. Console Settings → General shows the same connection information and independent-supervision guardian PID; its status bar labels retained application counts as stale and checks backend reachability independently.

When both the owner and backend contain `df0cf685`, routine status polls and
handoff checks exchange process identities, health and event cursors. A request
for an application's recent output reads its tail on demand. During a rolling
upgrade, an older peer continues to use the full inventory. The ordinary
`omnitron logs` command still reads captured records, including retained history.

The owner's bounded live observation buffer retains 10,000 events. It is not the durable log archive. Updated owner/backend pairs capture full application records in a private SQLite journal, then confirm exact IDs and content only after database commit and file projection. `capture: legacy-owner` identifies the older volatile path, whose live log messages can be truncated to 4,096 characters; a backend-only update cannot repair it. Unacknowledged live observations may replay after replacement, and buffer overflow remains a visible diagnostic. Use [ingestion status](./observability.md#interpreting-diagnostics) and replication receipts to assess durable delivery independently of the live buffer.

Human viewer, operator and administrator roles, plus the explicit mesh observer identity, can read backend status. Artifact activation requires the local administrator Unix socket. HTTP administrators cannot obtain that private control address. Netron enforces the method policy for the caller’s identity. The local CLI uses the OS-authorized administrator identity on the Unix socket. Console uses the signed-in account on HTTP and WebSocket. Executable artifact paths are accepted only through the local administrative interface.

Local application topology stays in the owner. Public backend transports reconnect across an update. Direct external consumers of application services exposed on the daemon's former Netron transport are not automatically forwarded to the owner; validate those integrations before enabling resident execution.

`OMNITRON_HOME=/absolute/instance` selects an isolated daemon state directory for tests or a separately configured instance. Console containers have an instance-specific name and ownership label; the default instance retains `omnitron-nginx`. A legacy container must prove ownership through its configuration mount before it can be replaced or stopped. Shutdown of an instance without Console enabled never removes a Console container. Application paths and stack infrastructure are not remapped; distinct listeners and infrastructure configuration are still required. Do not change the shell's `HOME` to isolate a daemon.

## Upgrade a fleet of managed backends {#upgrade-a-fleet-of-managed-backends}

A standalone controller can distribute and activate an Omnitron backend on up to
128 registered remote Linux servers with independent systemd supervision. All
targets must have a pinned SSH host key, a healthy execution owner and a guardian
advertising `kernelHandoff@1`. The controller updates servers in the requested
order and verifies each handoff before contacting the next server for activation.
Application processes stay with their existing owner.

Fleet planning runs the candidate's ordinary `backend upgrade --check` on each
node. CLI, Console and a local upgrade therefore use the same owner contracts,
attested database scope and migration compatibility rules. A standalone worker
checks its SQLite registry; a controller or enrolled worker also checks the
PostgreSQL registry. Compatible checksum metadata requires a guardian that can
verify it. Actual schema changes still require the separate database transition;
the fleet does not apply migrations or bypass a guardian refusal. The supervisor
revalidates the candidate and live identities when applying the reviewed plan.

For an older guardian, qualify its transition on native Linux before the maintenance
window. Run the repository fixture on an isolated native host or use the
**Qualify a managed backend handoff** workflow with the full serving and candidate
commits and exact target Node version. GitHub and npm publication are not required
for qualification from verified local sources. The result must identify the exact
artifacts and runtime roles being tested; a container-only test does not qualify
native service supervision. The test starts an application, replaces the guardian,
verifies owner identity and exercises a backend update and rollback while checking
application requests and logs.
The full native scenario upgrades the guardian first, then verifies backend replacement and rollback under that guardian, crash recovery, and guardian rollback with an interrupted coordinator. The separate `--backend-only` scenario deliberately retains the original guardian and qualifies only that narrower operation.

The same native fixture also qualifies an execution-owner replacement with
`--owner-roundtrip`. It verifies that the reviewed footprint contains exactly its
private counter application and no owned containers, then uses the ordinary
digest-bound stack stop. The same operation works with the retained old backend
and the candidate; this fixture does not qualify the separate infrastructure
retention extension. It confirms the old owner’s clean shutdown, selects the candidate
through the public CLI, and restarts unique test OS services. The stack must stay
stopped until an explicit start. The fixture repeats the sequence for rollback,
compares the existing migration journal exactly, and checks that every recorded
test process has exited. The producer journal is compared with durable SQLite
log rows across both owner changes: timestamps and multiline text must match,
with no losses or duplicates. Each private Linux owner/guardian service is bounded
to 2 GiB of memory, one CPU and 128 tasks, including its descendants.
This scenario requires an application pause in a real
installation; a successful backend handoff does not qualify owner replacement.

The execution owner, guardian and serving backend can use three different
runtimes. Observe each role independently and qualify the exact combination with
`--initial-guardian` and `--initial-backend`; both default to the owner artifact
when omitted. Rollback restores each original role. For example, from the
repository root:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

To exercise a development stack and a pinned application release through the
same owner replacement, add `--application-sdk <installed-package>` and
`--application-sdk-commit <full-sha>` to the command. Take the SHA from the
reviewed application release. Before creating services, the fixture verifies the
installed package name, clean build stamp and commit. The result records the
application framework commit alongside the execution owner's commit and artifact
hash. This supports an application SDK released independently of the controller.

Use sealed disposable artifacts built for the host and its exact Node version.
The fixture uses private application data and unique launchd/systemd jobs. Linux
requires permission to create its isolated system services. The native GitHub
qualification includes owner replacement and rollback with the selected previous
and candidate versions; a separately versioned serving owner still needs its
exact role combination checked before activation.

For a project that needs a MASTER controller, use the same fixture with
`--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root
--master-config /absolute/private-config.json`. This is a separate mode from
`--owner-roundtrip` and `--backend-only`. The JSON file must be owned, regular,
0600 and contain explicit `port` and `httpPort` values. Prepare a separate
loopback PostgreSQL database and pass its URL as `OMNITRON_DATABASE_URL`.
The scenario exports `managedMasterScenario(context)`, uses `context.createClient()`
for public services, registers its child PIDs with `context.track(...)`, and returns
`{ success: true }` only after its assertions pass. The common fixture owns the
native owner/guardian lifecycle and cleanup; the scenario must not launch another
anonymous daemon or duplicate migrations. External database/store fixtures remain
the caller's responsibility. An explicit Unix `DOCKER_HOST` is forwarded to the
native runtime with competing Docker context/TLS selectors cleared.

Fixture OS unit files are created exclusively and tracked by identity, contents
and permissions. A checked guardian plan authorizes only its exact replacement;
cleanup refuses a substituted file. This protects unrelated services even when
setup or the transition is interrupted. These are isolated qualification tools,
not an alternative production activation path.

A failed availability probe records its transition phase, separate HTTP and owner-RPC results and durations, returned process identities, and the observer’s event-loop delay. Inspect `availability-probe-failed` in the run output and `probe-failures.jsonl` in the retained fixture directory. The application also reports slow writes of the fixture’s expected-log evidence. `availability-final` and the retained `availability-summary.json` keep the probe counts even when a later phase fails. The interrupted coordinator keeps its stdout, stderr and terminal error in `coordinator-result.json`; its 180-second checkpoint budget includes full artifact verification. A child failure is reported immediately rather than retried as readiness. HTTP and RPC probe deadlines remain unchanged. An availability failure still rejects qualification even when the lifecycle transitions succeed; complete log retention is a separate check.
Use the [guardian transition procedure](#updating-the-guardian) for the
one-time installation. Fleet handoff starts only after the guardian supports the
protocol. The first management runtime must be installed through a separately
qualified native path, rather than asking an older guardian to perform an
unsupported fleet handoff.

### Publish the batch to the controller {#publish-the-batch-to-the-controller}

Build and qualify the same clean Git commit for each distinct Linux architecture
and exact Node version in the fleet. Import the sealed directories under the
controller's daemon account. A release pipeline can perform this step once per
variant. Several servers can reuse one build.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

The private catalog records the source commit, target platform and Node version,
runtime SHA-256, compressed archive SHA-256 and byte count. A repeated import of
the same build is safe. A different runtime for the same commit and target
requires resolving the build discrepancy. The publisher can admit foreign
architectures without executing the contained Node binary. Only the local
publisher can supply filesystem paths.

The receiving node validates archive entries before extraction and restores each validated regular file's permissions before verifying the sealed runtime hash. Executable bits remain identical even when the service uses `umask 077`; the receiver does not change the process-wide mask. Special mode bits, group/other-writable entries, links outside the validated archive structure and ownership changes are refused. Distribution neither changes the selected runtime nor starts a backend.

### Distribute, review and activate {#distribute-review-and-activate}

For a canary followed by production, substitute the actual 40-character commit
and registered node names. With no node arguments the controller selects all
registered remote nodes in name order. The local controller has its own handoff
procedure.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

For a qualified batch in a scheduled window, distribution, qualification and
activation can be requested from one command.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

With `--stage`, the controller matches each serving runtime to an exact catalog
variant, transfers it over the enrolled SSH connection and asks the receiving
installation to verify and store it. Staging preserves the active selection.
Omit `--stage` to inspect builds already installed through
`omnitron backend install <runtime>`. A single blocked target prevents activation
of the entire plan. A successful plan records the exact rollback artifact,
candidate, current selection revision (`preflightSelectionRevision`, printed by
`fleet rollout status` and shown in Console **Owner and rollback details**),
backend PID, owner and application inventory.
It also binds the effective configuration digest and exact backup operation IDs
and revisions. CLI and Console show those cancellation permissions before apply;
completed backup archives are retained. If an unattempted schema-5 Linux system
transition was completed independently by a direct install, reconcile it with
`fleet rollout system-transition observe-external <inboxId> --review <sha256>`
and retire a stale `pending: 'prepare'` journal entry with
`pnpm exec xec update supersede-deploy <node-id> <request-id> --accepted <file>`.

In Console, open **Nodes → Managed backend updates → Plan update**. Choose a catalog
commit and select the servers in canary order, or explicitly choose **All
registered remote nodes**. An empty selection does not authorize the whole fleet.
Enable **Stage from controller catalog** if distribution is required. Review the
per-server results and choose **Apply reviewed plan**. The Nodes URL's `?rollout=<plan-id>` and `fleet rollout status
<plan-id>` refer to the same persisted operation. CLI and Console show the overall
batch state and each target's outcome. If preparation is blocked, inspect the affected target in Console or its `data.targets[].reason` in `omnitron --json fleet rollout status <plan-id>`. The reason describes the failing check. For example, if the guardian reports an operation in progress, inspect that operation before preparing a fresh plan. The original receipt remains available under its ID.

The advanced workspace source bundle panel
reports a separate legacy operation.
After each successful handoff, the controller checks application readiness and
owner identity and continues to the next server. If your acceptance procedure
also requires a replication watermark to advance, a public transaction to
succeed or an operator to inspect the result, use one plan for the canary.
Complete that check before submitting a second plan for the remaining servers.
Administrative sessions can prepare, start and reconcile a rollout. Read access
lets operators and viewers follow progress. Each server operation rechecks the
initiating administrator's authority.

A healthy pool rotation can change a PID or inventory digest after qualification.
If dispatch has not started, create a new plan and review its fresh identities.
Keep the original receipt for audit. A stale refusal is not evidence that an
activation happened or that rollback ran. After dispatch, inspect the original
ID. Follow an operation that is still running and reconcile an uncertain outcome
before creating another plan.

Automatic recovery follows the successor's proven controller grant and preserves
the reviewed configuration. Its cancellation list is empty: rollback cannot cancel
backups started after the original review. A new active attempt must finish before
rollback can drain. Historical plans without reviewed backup admission remain
readable, but cannot be activated; prepare a new plan for the current protocol.

### Reverse an accepted node {#reverse-an-accepted-node}

Reverse a successfully accepted, healthy target with a new plan ID. Name exactly
one node and use its previous full source commit. Its retained runtime is already
installed, so omit `--stage`.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Inspect the JSON before applying. Confirm exactly one ready target and unchanged
owner identity and PID. Its `previous` must match the accepted runtime. Its
`candidate` must match the full SHA-256 saved for that node in the forward receipt.
JSON exposes complete hashes.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

If readiness has degraded, stop further updates and inspect selection, owner and
inventory. Reconcile an uncertain receipt first. Reconciliation observes the
outcome without reversing it. A refused reverse plan requires a separately
reviewed fenced recovery procedure.

### Follow a batch or recover an interrupted handoff {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

Planning returns an ID while qualification continues. With `--apply` the CLI
waits for qualification before submitting the reviewed identity. Use `--json`
for automation and `--request-id <uuid>` when a caller needs idempotent planning.
The same ID binds the requested commit, node selection and staging choice.
Closing a client after submission leaves accepted work on the controller.

On activation failure the controller stops dispatching later nodes and records
the observed outcome. Before dispatch, a refusal leaves the incumbent in place.
A `failed` target can describe an unchanged original runtime, PID and selection
revision. A `rolled-back` target requires evidence of activation followed by return
to the pinned previous runtime. Merely seeing the previous artifact does not
prove a rollback.

A confirmed candidate with failed readiness can be handed back when the guardian
still verifies ownership. Previously successful nodes retain their accepted
versions. A batch can therefore be `failed` while an earlier target is
`succeeded` and later targets were never dispatched. CLI and Console retain these
per-target outcomes, including the authoritative reconciliation result while a
follow-up read is unavailable.

A post-dispatch `uncertain` receipt blocks a new rollout until reconciliation
checks live evidence. Reconciliation observes the node without replaying the
handoff or repairing an unhealthy application. If identity cannot be proven, the
operation stays uncertain. After reviewing a terminal result, create a new plan
for any remaining nodes.

Elected multi-controller clusters require recipient-side fencing across leaders;
this workflow refuses dispatch in that configuration. Upgrading the execution
owner, changing Node versions or applying schema changes each requires a
separately qualified transition. The local Console container follows its
controller's publication procedure.

### Service unit file preservation {#service-unit-file-preservation}

Systemd recovery preserves the reviewed service file's owner and permission bits,
including under a restrictive process umask. It writes an exclusive temporary
regular file, flushes it, rechecks the original identity and content, and then
atomically replaces the file and flushes its directory. A symlink at either path
or a concurrent change refuses the replacement rather than following the link.
