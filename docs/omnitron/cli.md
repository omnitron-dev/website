---
id: "omnitron/cli"
slug: "/docs/omnitron/cli"
sidebar_position: 3
title: CLI reference
description: Look up commands by task, inspect what a review authorizes and find the matching operator guide.
---

# CLI reference

`omnitron <command>` is the single binary. Management commands use Netron RPC
through `~/.omnitron/daemon.sock`. Local build, configuration and migration
commands execute in the CLI process; application migrations can run without a
running daemon.

Use `omnitron <group> <command> --help` to check the options in your installation. This page follows the [source revision in the API index](../reference/api-index.mdx). Some commands require a newer controller than the one in a published package.

## Check a running node {#check-a-running-node}

Start with read-only checks. Replace `edge` with a name from the list.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| What you want to know | Where to look |
| --- | --- |
| Which code issued the request? | The CLI version belongs to the machine running the command, even for a remote request. |
| Did the whole node update? | Compare the package and Git commit in each backend, owner and guardian row. A backend handoff can leave the other roles on an earlier build. |
| Is the observation fresh? | Check **Owner RPC**, the age of the observation and the owner epoch before interpreting process state. |
| Why does a running app have no PID? | A group can have several processes. Expand your terminal and read the indented process rows for their names, states and PIDs. A dash means no PID was supplied for that row. |
| Is the app ready to serve requests? | Use `omnitron stack status <project> <stack>` for health and release confirmation. An online process can still be waiting for a dependency. |

Older peers may omit a version or child processes. Treat `not reported` as missing evidence. For automation, request `omnitron --json remote status edge` and inspect the returned roles and application generations.

## Inspect one stack {#inspect-one-stack}

Choose a question and enter the names from `omnitron stack list`. This
builder only formats read-only commands. Names stay in your browser.
Run the resulting command yourself against the intended controller.

<StackInspection hydrate="visible" />

For example, start with a snapshot, then wait for two healthy observations
of the same processes. Change `reports` and `dev` to your project and stack.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Why wait twice?** A replacement can come online between observations.
The CLI checks the generation, PID and restart count of each process, along
with the release, launch and infrastructure evidence. A change of identity
starts a new pair of observations. A timeout leaves the stack untouched.

If a prerequisite is missing, [inspect the planned changes](#stack-management)
before deciding on a start. For a remote transfer, compare the operation
with the [deployment record](#trace-a-deployment). You can also
[check the same scope in Console](./console.md#workspace-and-stack-scope).

## Global options {#global-options}

| Option / Env                              | Effect                                                 |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | Machine-readable JSON; suppresses spinners and styling |
| `--version`                               | Print CLI version                                      |
| `--help`                                  | Per-command help                                       |

Commands that support `--json` return one `{ "ok": true, "data": ... }` result
on stdout; errors use `{ "ok": false, "error": ... }` on stderr. Machine output
is an explicit action contract. Unsupported commands reject the flag **before
loading or executing their action**, with exit `2`, code
`JSON_OUTPUT_UNSUPPORTED` and `outcome: "not-started"`; they do not perform the
operation and then complain about its output. This also applies to
`OMNITRON_OUTPUT=json`, nested commands and aliases.

A declared JSON command that returns without a result reports
`JSON_OUTPUT_CONTRACT_VIOLATION` and `outcome: "unknown"`. Its operation may have
completed: inspect state before retrying. Finite commands validate their output
and drain stdout and stderr before exiting, so large log exports remain complete
when piped into another process. Check both the JSON result and the exit status.

## Command index {#command-index}

| Group | Commands |
| ----- | -------- |
| **Daemon lifecycle** | `up`, `down`, `ping`, `kill` |
| **Backend installation and replacement** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Local runtime updates** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **OS supervision** | `service install`, `service uninstall`, `service status`, `service initialize-system-slave`, `service publish-initial-system-plan`, `service system-pair-initial`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service system-revalidate`, `service receiver-completion`, `service receiver-retention`, `service user-enrollment`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service user-pair-retention`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **Controller builds & releases** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Release admission** | `stack check-release <project> <stack> <id>` |
| **Development SDK** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Project** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topology** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **App lifecycle & watch** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Information & system** | `list` (alias `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Monitoring** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Scaling** | `scale` |
| **Diagnostics & storage** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **Database schema** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Remote** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Fleet** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, `fleet rollout system-seal`, `fleet rollout system-revalidate`, `fleet rollout receiver-completion`, `fleet rollout user-enrollment`, [Linux system delivery](./cluster.md#linux-system-delivery), [gateway staging](./releases.md#prepare-gateway) |
| **Cluster** | `cluster status`, `cluster step-down` |
| **Secrets** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **Deployment** | `deploy [project]`, `deploy build` |
| **Infrastructure & ingress** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **Pipelines** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run` (`--prepare`), `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **Backup** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Nodes** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Access & files** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH & Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Webapp** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Knowledge base** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Topology workspace {#topology-workspace}

`omnitron topology refresh <project> [stack]` explicitly captures bootstrap dependency
declarations in private SQLite without starting applications. It requires admin,
uses bounded separate reader processes and returns per-application failures while
retaining the last successful metadata. Graph reads remain available to viewers.
Refresh after application or dependency rebuilds; inspect source/capture times and
coverage warnings with `project topology` or `topology show`.

Use `omnitron topology refresh <project> <stack> --release <id>` to read the
declarations of a prepared candidate for an independently owned local stack.
The administrator can capture them while the previous release is running. See
[local release preparation](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` compares the stack's
declared `capacity` policy against configured, ready and planned replicas and
optionally stages eligible additions into the topology draft.

`omnitron topology show <project> <stack>` reads configured, desired and observed
placement. `export` writes portable JSON; `draft <project> <stack> <file>` saves a
revision-protected draft; `plan` validates it; `apply <project> <stack> <plan-id>`
accepts that target. Acceptance does not change executable configuration or run a
migration. See [topology review, permissions and limits](./topology.md).

## Database migrations {#database-migrations}

`omnitron migrate [status|verify|up|down]` uses `omnitron.migrations.ts` by
default. `--config` selects a configuration; `--daemon` explicitly selects the
daemon database. `up --dry-run` previews, `up --to NAME` selects a prefix, and
`down --steps N` rolls back a suffix. `verify` exits with 2 when integrity is
unknown or mismatched. Direct `up` and `down` require a standalone installation. For a clustered controller schema change, use the reviewed backend schema workflow. See [migration configuration and recovery](./migrations.md).

## Backend replacement {#backend-replacement}

`backend status --json` reports whether the running daemon supports resident
execution. `backend upgrade <sealed-dist> [--from-check <file>] --check` validates a candidate and
rollback artifact. Without `--check` it replaces only a resident-mode backend.
`backend abort <checkpoint>` cancels preparation before retirement;
`backend recover <checkpoint>` refuses to preempt an unrelated live backend; it can reconcile a verified successor when startup-selection publication was interrupted.
Pass `--check` (`omnitron --json backend recover <checkpoint> --check`) for a
read-only inspection of an interrupted activation while the public backend API is
unavailable; `--check` never grants control, writes receipts or starts a backend.
Executing a reviewed recovery (`--review <sha256>`) requires an explicit mode:
`--certified-source` (no checkpoint; for a managed macOS user installation whose
restored prepared source published a ready certificate and then exited under an
`unconfirmed` hold), `--current-state` (no checkpoint), or
`--certified-candidate` (which requires both a positional `<checkpoint>` and
either `--check` or `--review <sha256>`). Passing `--review` with a bare
positional `<checkpoint>` without `--certified-candidate` is rejected so an
inspection cannot accidentally execute recovery.

`omnitron backend install <sealed-runtime>` copies a verified release into permanent storage without activation (emitting `receiverRetentionProtocol: 1` for administrative receiver installs and `RuntimeCopyRefused` JSON with `kind: 'runtime-copy-refused'` when pre-copy reserve checks refuse before copying). `omnitron backend installation [--recovery] --json` reports its startup selection, unfinished activation, and (with `--recovery`) recovery records. `omnitron backend select <sha256>` selects an installed release only while the backend and execution owner are stopped. Running installations use `backend upgrade`; it commits the selection after readiness and preserves the rollback. The stable launcher is `$OMNITRON_HOME/runtime/bin/omnitron`.

The launcher follows the selected CLI while retaining the separate management bootstrap for recovery. If a previous update left the launcher on an older release, run `omnitron backend launcher --json` with the current CLI. This verifies the selected installed runtime and atomically refreshes the launcher under the installation lock. It does not select a different backend or restart services or applications, and refuses an unfinished activation. Routine help and version calls read the private selection without repeating full backend artifact admission; backend starts and transitions still verify the complete sealed runtime.

Before scheduling an owner restart, install the candidate, then run its CLI against the instance.

```sh
omnitron --json backend select <installed-sha256> --check [--check-return <selected-sha256>]
```

The result identifies the current and proposed releases and the migration scope;
passing `--check-return <selected-sha256>` (incompatible with `--schema-plan`)
verifies both deployment and return runtimes, bidirectional migrations and live
cold-start infrastructure previews in one read-only inspection (`returnCheck`).
Its JSON also reports `directPairRestartProtocol: 1` when direct cold A→C
replacement is supported and `infrastructure.ownerActions`
(`redeliver` / `inspect-receipt`) for user-service controller-managed apps that
need a fresh delivery or receipt check before an owner switch. You can run this check while applications are online. Selection repeats the checks under the installation lock after the backend and owner have stopped. An independently supervised worker with cluster coordination disabled compares its complete SQLite migration registry in both releases. Controllers, enrolled workers and installations without a proven managed role compare both registries. Changed worker migrations require a separate data transition. A successful cold-selection check does not establish live owner compatibility. Use `backend upgrade --check` for that decision.

Warm backend review requires `backendHandoffReviewProtocol: 1` on the controller
and guardian. `backend upgrade <sealed-dist> --check --json` reports the reviewed
controller, configuration digest and exact backup attempts. Applying can cancel
only those owned attempts through their journal revisions. The candidate still
validates the frozen checkpoint before retirement; review does not publish a
recovery certificate. Unknown outcomes and new backup attempts block the transition.
A standalone upgrade takes a fresh admission in that command; a separate `--check`
is inspection, not a persistent approval. Fleet and local-sync plans retain their
reviewed authority across calls.

For supported independent services, `omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` records a private transition plan. `omnitron backend guardian apply <plan> [--check]` validates or applies/resumes it while retaining the execution owner and application processes. The existing backend release is restored under the updated guardian.

`omnitron backend schema prepare <sealed-runtime>` reads the master database and saves a plan for explicitly reviewed compatible additions. `omnitron backend schema apply <plan>` applies or resumes it under the shared migration lock. After rollback, `prepare <sealed-runtime> --from-plan <applied-plan>` binds the same already-applied expansion to a corrected candidate, checking the original runtimes and exact database history. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` requires that exact applied plan for an upgrade or rollback between its two sealed releases. Legacy bridges, changed definitions, foreign databases and local node schema transitions are refused.

**From Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` admits a cold selection after an already-applied master expansion. It checks the private published receipt, original sealed releases, the actual database and complete migration history. A later candidate must have the exact same master and node migration tree as the plan’s target. The command only inspects the database; it neither applies migrations nor approves a new expansion. Actual selection still requires a stopped backend and owner. `--check` also performs the ordinary infrastructure review and can refuse while another operation remains unresolved.

Use the candidate's CLI for `backend upgrade --check`. It checks the owner's declared lifecycle contracts before draining or delegating; an incompatible owner requires a planned owner transition. `backend status --json` includes `execution.ownerCapabilities` when the backend reports them.

### Recover after an execution-owner crash {#recover-after-an-execution-owner-crash}

An unclean owner exit can leave application processes alive. A new owner cannot
adopt their native process handles, and ordinary startup refuses a same-boot
unclean receipt. Preserve the crash evidence and prepare a node-specific drain
and rollback before stopping surviving applications.

On macOS with launchd, or Linux with systemd system services,
`omnitron backend owner-reconcile prepare <worker-pids>` seals a private recovery
plan. Supply every
recorded pre-crash application, worker and descendant PID as a comma-separated
list, including non-Node processes. The plan binds process lifetimes, the host
boot, configured services, controller journal and unclean owner receipt. Linux
also records the configured cgroups; macOS records the launchd domain, native boot
session, observed descendants and their retained process groups. The command
writes only private plan/seal records; it does not open SQLite, stop services or
signal applications. Changed or legacy unsealed plans require a fresh preparation.

After the separately approved drain, `omnitron backend owner-reconcile acknowledge
<absolute-plan>` requires the old owner identities to be dead, both configured
services stopped, observed ownership groups empty, every recorded lifetime gone
and execution sockets absent from the kernel. Unknown or incomplete observations,
changed configuration, journal, boot session or plan refuse recovery. Only a proven
stale owner socket may be removed. The original unclean receipt is archived; it is
never changed to claim a clean shutdown.

On macOS, this proof covers the supplied identities, observed descendants and
retained process groups. Ordinary launchd users have no cgroup-equivalent
containment: an already detached and reparented process never recorded in that
cohort cannot be discovered reliably. Include independently recorded descendants
and audit the drain; do not treat an empty process-name search as evidence.
Native `ps`, `launchctl`, `sysctl` and `lsof` observations must all succeed.

The macOS boot fence uses `kern.bootsessionuuid`, shared with process-lifetime
inspection. Historical `kern.boottime` text can drift while the same kernel keeps
running; a changed timestamp never proves a reboot. A dirty legacy receipt needs
explicit reconciliation even when its text differs. A fresh plan binds the current
UUID while preserving the complete original receipt and its hash. Old plans based
on boot-time text must be prepared again. Genuinely clean legacy receipts remain
eligible for normal startup. Legacy or malformed log-writer identities stay
unconfirmed while their PID is alive; diagnostics explain the uncertainty and
recovery proceeds only after native death is established.

A compatible replacement owner consumes the acknowledgment once under a kernel
lock before starting applications. Linux uses `flock`; macOS uses its native
`lockf`. Node retains the locked file descriptor after the helper exits; process
death releases it without deleting a lock file or trusting a stale PID. A durable
consume record also prevents replay when final acknowledgment publication fails.
These private records protect against accidental races and interrupted recovery;
they are not attestations against another process with the same filesystem UID.

A failed startup requires a fresh plan and fresh native evidence. An older runtime
without this recovery contract can be restored only after a replacement has
completed a genuinely clean shutdown. Do not promise an unconditional old-binary
rollback after another owner crash. Automatic adoption of orphan processes is not
implemented.

See [requirements, first transition and recovery](./backend-handoff.md).

## Local runtime updates {#local-runtime-updates}

`omnitron runtime` owns native artifact verification. `omnitron runtime update`
owns a reviewed transition of local supervision, Console and the recorded stacks.

| Command | Result |
| --- | --- |
| `omnitron runtime verify <directory>` | Verify the sealed files, links, executable bits and host compatibility without executing the candidate |
| `omnitron runtime update prepare <runtime>` | Install the verified candidate and record the current installation, stack selections, infrastructure and recovery plan |
| `omnitron runtime update apply <digest>` | Recheck and apply that exact SHA-256 plan once |
| `omnitron runtime update status [digest]` | Read the durable receipt offline. Supplying a digest also checks the installed candidate. |
| `omnitron runtime update reconcile <digest>` | Accept a fully observed serving candidate without stopping, starting or replaying an operation |
| `omnitron runtime update recover <digest>` | Release interrupted admission before shutdown, or restore and inspect the previous installation after a process transition |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | Preview or resume applications deferred after a runtime update against its recorded plan digest |
| `omnitron runtime update reserve <directory>` | Preallocate the candidate Console container without stopping running services |
| `omnitron runtime update discard <directory>` | Release an unused Console container reservation recorded by this instance |

Set `OMNITRON_UPDATE_PROGRESS=1` to emit newline-delimited progress events on
stderr during `omnitron --json runtime update`. For an unchanged development
scope in a clean Omnitron checkout, `pnpm exec xec update local-auto --status`
inspects the current receipt and `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
previews or applies the next qualified commit through `local-sync` (waiting for
dirty registered consumer worktrees to become clean before preparing a pinned
local launch, reusing the verified installed runtime and matching prepared
plan from a preceding `--dry-run` when nothing changed, and — when an accepted
`scopedReview` stack advances to a new clean commit — verifying an independently
accepted `stack-reattest` handoff for that exact commit and fresh preserve
stop/start via `omnitron --json sdk status --project-dir <root> --stack <stack>`
before preparation and again before activation while still blocking uncommitted
changes or unapproved restarts). Set
`OMNITRON_DEV_BUILD_ENV` to allowlist additional compiler environment variables
in reusable local builds.

For progress during a local update, run `omnitron runtime update status`.
Agents can use `omnitron --json runtime update status --journal`
to read the receipt even while the daemon is down or the candidate is unavailable.
`receipt.phaseEnteredAt` records the first time the updater entered each phase.
For a verified executable path, request `omnitron --json runtime update status <digest>`.

Run Xec from a clean Omnitron checkout to prepare the update.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Review the returned scope, readiness conditions and recovery limitations before
applying it. `pnpm exec xec update local-sync --review <digest>` performs the
transition and may restart the listed applications. Inspect
`pnpm exec xec update local-sync --status` after an interrupted response; do not
repeat an uncertain operation. If the candidate already serves the reviewed
state, use `pnpm exec xec update local-sync --review <digest> --reconcile`.
Restoration uses `pnpm exec xec update local-sync --review <digest> --rollback`.
The cache directory must be private to the current user. Xec reuses a verified
runtime for the same commit and native Node producer; a changed checkout requires
a new preparation. In the development checkout, it also discovers the completed
local release build for that exact commit, platform, architecture and Node version.
The bytes are verified locally before use, without another build, archive copy or
CI request. An invalid selected artifact fails verification instead of silently
falling back to a different build. Preparation does not activate the runtime.

**From Omnitron 0.4.13:** host preparation retains its verified target's
process-local filesystem proof. Reuse checks every entry's identity, permissions,
ownership and change time without rereading the same contents. A changed file,
link or manifest invalidates that proof; restoring the old bytes cannot revive it.
A new process or a distinct copy verifies independently. A serialized path and
SHA-256 never authorize skipping verification.

Packaging copies up to four independent packages together. Installation flushes
up to 16 regular files together, then directories after their descendants. Each
phase waits for its admitted I/O before returning a failure, and installation
publishes only after verification and durability succeed. These bounds reduce
serial work without changing backup, live-state or rollback admission.

In Omnitron repository builds containing `1ffcb13c`, `local-stage` returns the
installation receipt as soon as the sealed runtime is installed. `local-sync`
returns the prepared plan for review. A separate process reclaims the temporary
build directory. Keep the same `OMNITRON_DEV_CACHE` when inspecting cleanup.

Run `pnpm exec xec update local-cleanup --status` to see each registered
workspace, its last removal attempt, any error, and `automatic` post-acceptance
cleanup worker status from `$OMNITRON_HOME/runtime/accepted-cleanup.json`
(`queued | started | deferred | complete`, also surfaced as `cleanup` in
`xec update local-sync --status` and `xec update local-auto --status`;
automatic retirement releases obsolete role references in
`runtime/local-updates/` only across an unbroken chain of accepted owner
handoffs), or
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`
to inspect and retire unreferenced installed runtimes under
`$OMNITRON_HOME/runtime/releases/` (protecting the 5 newest versions, recently
touched trees, and active/rollback/Docker references, reporting structured
retention reasons under `policy` / `reasons`, and retiring superseded Console
references after verification). After an interruption, run
`pnpm exec xec update local-cleanup` to resume. Clean local commits reuse a
verified frozen `node_modules` tree under `.runtime-build.lock` (working across
independent `pnpm exec` checkouts, refreshing patch versions on verified
workspace dependencies without a full reinstall, reporting install elapsed time
and changed cache input groups separately from verification, reusing sealed
workspace links for a single additive subpath export under strict nested
`verifyDepsBeforeRun=error`, failing fast before payload reads on missing links
or external hard links, and reading APFS clones in store write order on macOS),
and build-space checks detect macOS disk-image backing volumes automatically
(raise the 1/64 capacity floor, clamped to 1–8 GiB, with
`OMNITRON_DEV_CACHE_RESERVE_MIB`). Supporting Xec update subcommands also
include `xec update revalidate`, `xec update reattest`, `xec update deploy`
(supporting both Linux systemd and user-manager `kind: 'user'` policies),
`xec update host-auto`,
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run] [--review <digest>] [--observe]`
(seals an unconfirmed direct preparation via an independent verified operator),
`xec update revalidate-deploy <node-id> <request-id> --pins <file> --renewal <file> [--dry-run] [--review <digest>] [--observe]`
(renews a sealed preserved-stack launch selection once via an independent renewal
operator),
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>] [--dry-run] [--review <digest>]`
(retires a stale `pending: 'prepare'` journal entry after an accepted direct
install or verified historical relocation; never an uncertain apply),
`xec update fetch <commit> ... [--baseline-catalog <file>] [--native-archive <file>]`
(separates archive downloads from reader locks and reuses a private verified
GitHub Actions ZIP after a failed transfer),
`xec host-usage --node-id <uuid> --fingerprint <SHA256:...> [--tree root|outside-service|outside-workers|producer|service-data|runtime|capacity]`
(generates a read-only Pipeline measuring allocated Linux disk usage; `capacity`
emits a read-only `df` capacity and inode report for `/` and `/home` without
scanning file trees),
`xec host-operator <commit> ... [--user-pair] [--native-archive <file>]`
(registers a verified user-manager archive under `$OMNITRON_HOME/user-pair-operators/<review>`
with optional local ZIP reuse; writes download progress to `stderr` and the JSON
result to `stdout`),
`xec publish-initial-runtime <commit> (--previous <commit> --work <dir> | --source <dir> --artifact <sha256>) --reader-artifact <sha256> --linux-fs <tgz>`
(qualifies/resumes or imports a verified Linux x64 `v24.10.0` initial-install
distribution with pinned `@xec-sh/linux-fs` `0.13.10` into
`$OMNITRON_HOME/initial-node-catalog/<artifact>` for Console **Install Omnitron**),
and `xec release <version> --receive <run-id> --workspace <abs-dir> --prepared-commit <sha>`
(resumes an interrupted GitHub release preparation with bounded range downloads).
The worker checks the directory's
identity and the build lock before removal. The installed runtime and update
receipt remain available throughout cleanup.

Preparation is read-only with respect to running work. Its plan names the exact
locally owned backup attempts that applying the update may cancel. Restores,
unknown outcomes and operations without confirmed local ownership still block
admission; they are never treated as successful cancellation.

The prepared application's health remains the acceptance floor through final
verification. On `apply`, worse health is refused before admission or process
changes; the reviewed plan is not replaced with a weaker baseline. Improvement
alone preserves the digest. Other changes, including application generation,
configuration, roles and infrastructure, still require the existing checks.
Cold-start infrastructure previews validate retained project-checkout gateway
generations and label refusals with typed `issue` codes
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`), so an
unhealthy or unverified peer service is reported distinctly from the gateway
itself (and `probe-pending` on an unchanged live allocation can settle within
the post-start observation deadline).
This does not make a worker rotation compatible with an earlier plan. See
[implementation and activation boundaries](./backend-handoff.md#choose-the-update-mechanism).

The private restart snapshot retains its full integrity digest. Comparing its
restart intent excludes only project `loadedAt` timestamps, so reloading identical
definitions does not invalidate a plan. Configuration, launch order, environment,
release selections and owner/inventory identities remain bound.

Final acceptance observes roles, applications, health, source watches, retained
launch definitions, Console and native containers under one 15-minute deadline.
An explicitly pending startup or readiness observation can settle within that
budget. Changed intent or foreign ownership refuses immediately. A lost read or
expired observation records `recovery-required` without automatically retiring a
possibly healthy candidate. Inspect the receipt and reconcile the complete
serving state, or request recovery; neither operation repeats an uncertain start.

A CLI built with `af43c7e3` reports the expired budget in `details.timeoutMs`.
When a subsystem supplied a pending observation, `details.lastObservation`
identifies its stage, reason and any reported PID. The same reason appears in
`receipt.error` when you inspect the update offline. A `console` observation
can identify a pending Console publication. An `applications` observation can
name the application waiting for a new process generation.

Applying the reviewed digest first records `draining`. In builds containing
`d52ccdde`, a plan with `consolePublication` allocates the new nginx container
while the current Console and applications are serving. Its native ID, port,
configuration and mounted build must match the plan. The receipt records when
allocation started and finished in `consoleAllocation.target`. Once the old
Console releases its address, the controller starts that same container and reads
its build stamp over HTTP. A lost Docker reply is reconciled against the recorded ID.

On a macOS instance running `d52ccdde`, launchd can finish stopping the service
while its original nginx container still owns the Console name and port. In
that case the update reports `The canonical Console belongs to another
allocation` and holds application startup. The same error can block recovery
on this build. Inspect the original ID in `plan.consolePublication.containerId`,
the allocation receipt and the build served over HTTP before scheduling
operator-assisted recovery. Preserve the existing container and its configuration
until the serving identity has been established.

The coordinator built with `d1068168` verifies which container holds the
public name after supervised shutdown. It releases the reviewed predecessor
by its full Docker ID before starting the selected controller. If Docker loses
the reply, recovery observes that ID using the same retirement receipt. A
different container at the public name blocks the operation. Rechecking a ready
allocation preserves the time it first became ready.

On admission, the controller pauses new backups and can cancel the unfinished
attempts listed in the plan. An attempt that already finished is observed without
replaying it. The controller
then requires a fresh recovery certificate and unchanged restart intent
before stopping any process. A new backup attempt or changed active revision
requires a new review. The serving controller advertises
`runtimeRestartAdmissionProtocol: 1` for this admission contract.

The pause survives backend replacement: the new controller reads the same native
update receipt before restoring schedules and admitting backup effects. Saved
schedules resume after `accepted`, `rolled-back` or `aborted` is persisted, even
if the CLI response was lost. While held, a single scoped observer rechecks the
receipt after one second. It never clears unknown backup claims or rewrites the
operator's schedules. `omnitron backup schedules` reports the pause; its JSON
`admission` field includes the update digest/phase or an `unconfirmed` reason if
the evidence is missing or invalid.

If admission fails before shutdown, the update releases its own pause and records
`aborted`; applications continue without a rollback restart. A lost release
acknowledgement leaves `draining` in the receipt. Recovering that phase only
releases the same plan's admission, without stopping or restoring applications.
`omnitron backend status` continues to report all activity and recovery blockers.

The rollback backend must also support reviewed stack boot, unless every stack
already has the exact saved infrastructure-preservation review. Installing a new
candidate does not add this capability to the previous runtime. For an older
installation, first check a backend-only transition with
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
After that transition is reviewed and activated, prepare `local-sync` again.
The backend-only step preserves the owner and applications; the subsequent local
plan covers their restart and retains the upgraded backend for owner rollback.
See [backend handoff](./backend-handoff.md) for its scope and recovery contract.

Programmatic verifiers import `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` or
`runtimeDigestRecord` from `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` returns an `assertUnchanged()` check for a verified
filesystem snapshot (`RuntimeArtifact`) and accepts an optional `readDetails`
callback executed between digest verification and the final single-pass
freshness check. A changed snapshot invalidates the
proof; it is not a durable authorization to execute or activate.

## Trace a deployment {#trace-a-deployment}

Open **Projects → Deployments** and select the target stack. Match the release ID and recipient to the operation you are following. A completed transfer only confirms delivery. Check the launch and the health of each generation before closing the window.

| Stage | Command and evidence |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` writes a Pipeline definition for the chosen issuer and pinned project and framework commits. Review its output file before saving. |
| Inspect | `omnitron pipeline show <id>` reads a saved definition, including environment values. Keep the output private. Use `omnitron pipeline status <runId>` for an execution. |
| Verify the recovery copy | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` verifies the stopped PostgreSQL and MinIO copy on the registered nodes. |
| Rehearse a migration | `omnitron stack prepare-rehearsal <project> <stack> <release>` uses the physical verification run. Then `omnitron stack rehearse-migrations <project> <stack> <release>` runs the reviewed app registry on that private copy. |
| Test a return after writes | `omnitron stack plan-recovery <project> <stack> <release>` produces a definition bound to the return release, probe commit and QA node. Its QA step runs `omnitron pipeline qualify-recovery` with the pinned verifier and input. |
| Check admission | `omnitron stack check-release <project> <stack> <release>` reports whether the target accepts this release. Review its blockers before stopping anything. |

### Recover a lost reply {#recover-a-lost-reply}

First inspect the original run with `omnitron pipeline reconcile <runId>`. Reconciliation reads receipts. A missing reply alone cannot tell you whether the recipient already acted.

- For a selected release, **confirm the running generations** with `omnitron stack confirm-start <project> <stack>`. Supply the original `--release`, `--manifest` digest and `--node-id`. This checks the running applications without launching another copy.
- For a full stop, **confirm the original operation** with `omnitron stack confirm-stop <project> <stack>`. Match `--operation`, `--source-node` and `--source-host` to the reviewed stop.
- For an interrupted local update, `omnitron runtime update resume-apps <digest> <project> <stack>` previews applications skipped after a prerequisite failed. Verify the proposed list before supplying `--review`.

### Inspect an interrupted installation {#inspect-an-interrupted-installation}

For an interrupted passive stage, use `omnitron fleet rollout inspect-stage-fence <node>` with a qualified inspector. The corresponding Linux administrator command is `omnitron service inspect-stage-fence`. Retain the observation and verify the host and reboot evidence before using `omnitron fleet rollout recover-stage-fence` or its local counterpart `omnitron service recover-stage-fence`.

`omnitron service recover-installation` reviews a dead installer and its lease. Retire only the reviewed lease on the enrolled instance. The internal `omnitron fleet retain-bundles` step belongs to the managed workflow. Keep its receipt with the run.

## Daemon lifecycle {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Start the daemon in the background. Auto-detects
`omnitron.config.ts` at the current working directory or any
ancestor.

| Option                       | Effect                                                |
| ---------------------------- | ----------------------------------------------------- |
| `-c, --config <path>`        | Explicit path to `omnitron.config.ts`                 |
| `-p, --project <name>`       | Initial project name (default: auto-detect from CWD)  |
| `-f, --foreground`           | Run the daemon attached to the terminal or supervisor |
| `--no-infra`                 | Skip Docker infrastructure provisioning               |
| `--no-watch`                 | Disable file watching daemon-wide                     |
| `--master`                   | First-run: configure as master in a cluster          |
| `--slave [host:port]`        | First-run: configure as slave; optional master address |
| `--webapp` / `--no-webapp`   | Toggle automatic console UI start                     |

Foreground startup returns control to the daemon lifecycle, not to the CLI exit handler. The process continues serving RPC after initialization; Titan handles its shutdown. If the daemon is already running, another `up --foreground` reports that state and returns without starting a second controller.

### `omnitron down` {#omnitron-down}

Stop the daemon — gracefully stops every managed project, stack and
infrastructure container owned by this standalone installation. Emits text
output only (rejects `--json` and `OMNITRON_OUTPUT=json` with exit code `2`
before starting) and exits nonzero if shutdown fails or the daemon cannot be
reached.

### `omnitron release preflight`

Inspect build-tool availability, configured builder capacity, active and queued
jobs, and support for shared-store publication. Supports `--json` for CI or
pipeline gates.

### `omnitron release builds [project]` {#omnitron-release-builds}

List controller build jobs, optionally restricted to one registered `[project]`.
Supports `--json` for agent or CI clients.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Read a single build job by ID, including its gates, progress and last error.
Pass `--follow` to observe phase transitions until the job settles; supports
`--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Cancel one queued or executing build job by ID without disturbing slots held by
other projects. Supports `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Read the deployment admission decision for a local or remote stack using the
same read-only method as the Console deployment dialog. Supports `--json` and
exits nonzero on refusal.

| Option | Effect |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: review an application restart on the same owner and retained containers |
| `--add-application <name>` | With `--infrastructure preserve`, review adding one independent application (no startup dependencies or migrations) on a recipient supporting `stoppedStackReconciliation` |
| `--return-expansion <digest>` | With `--infrastructure preserve`, review returning from a single-application expansion (pass the resulting review to `stack start --deployment-review <digest>`) |
| `--prepared <digest>` | Recheck an exact prepared replacement source |
| `--recovery-release <id>` | Review a return release qualified for writes on the migrated schema |
| `--recovery-run <uuid>` | Native qualification run ID for the recovery release |
| `--recovery-probe <commit>` | Full Git commit of the qualified application recovery probe |
| `--first-write` | Inspect supervised applications and first-write admission for an additive migration |
| `--verify-run <uuid>` | Re-read a native closed physical copy during first-write inspection |

### `omnitron ping` {#omnitron-ping}

Probe whether the daemon answers on its socket. Exit code `0` means reachable;
nonzero means the daemon is down or unreachable. Emits text output only
(rejects `--json` and `OMNITRON_OUTPUT=json` with exit code `2`; use
`omnitron --json status` or `omnitron --json health` for structured liveness
checks).

### `omnitron kill` {#omnitron-kill}

Force-kill the local daemon process when `omnitron down` does not respond. Does
not perform graceful application draining; inspect running processes and owner
receipts afterward.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Register the platform's processes with the operating system. In resident mode,
the owner keeps applications running while the independent guardian supervises
the backend. In coupled mode, the daemon also owns application processes, so its
failure can interrupt them. OS supervision and application supervision have
separate responsibilities.

| Command | Effect |
| ------- | ------ |
| `omnitron service install` | Register OS supervision; resident mode requires a stopped backend and owner |
| `omnitron service install --prepare` | Prepare independent owner/backend service definitions without stopping processes |
| `omnitron service install --prepare --owner-runtime <sha256>` | Prepare an installed owner version separately from the selected guardian/backend |
| `omnitron service initialize-system-slave [review] [--check]` | Check (`--check`) or initialize only the resident slave policy (`config.json` with `executionHost.enabled: true`) of an empty Linux installation when both system and user systemd managers report both roles absent |
| `omnitron service publish-initial-system-plan [review] [--check]` | Check (`--check`) or publish the first private resident supervision record (`supervision.json` and `execution/`) on an empty Linux installation after `service install --scope system --prepare` |
| `omnitron service system-pair-initial <review\|install\|observe> --publication <base64url> [--review <digest>]` | Root operator command (in a clean environment without `OMNITRON_HOME`, `NODE_OPTIONS` or `NODE_PATH`) to review, install or observe the first stopped `/etc/systemd/system` unit pair; exits `1` on `partial` |
| `omnitron service publish-system-plan <previous-record> <target-record>` | The dedicated Linux service account publishes its checked supervision record and retains the predecessor. |
| `omnitron service system-pair <action>` | The host administrator reviews, installs or starts the dedicated systemd pair. Install and start require the exact review. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Reads both retained runtime previews under the dedicated Linux service identity. |
| `omnitron service system-transition <operation>` | Supervises a reviewed systemd pair transition (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`, `retire`); `--recovery-review` accepts the SHA-256 of a preceding `prepared.json` when replacing an incompatible refused direct operator, and `--retention <hex>` drives `retire` to remove a superseded runtime after a confirmed cold update (hidden `omnitron service system-seal` seals an unconfirmed direct preparation; hidden `omnitron service system-revalidate` renews or observes a sealed preserved-stack launch selection once). |
| `omnitron service receiver-completion --request <base64url>` | Completes an unresolved passive receiver installation from its retained verified source via an independent inspector without replaying upload. |
| `omnitron service receiver-retention --request <base64url>` | Retires only the verified duplicate `source/` and `runtime.tgz` from a prior passive receiver stage after an ordinary successor install. |
| `omnitron service user-enrollment --request <input>` | Read-only Linux user-manager enrollment inspection (`--json` required; issues no lease challenge or mutation). |
| `omnitron service user-operator <operation> --review <digest>` | Receives or inspects a qualified, inactive Linux user-manager operator (`inbox`, `place`, `inspect`) under the active Fleet lease. |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | Prepares a Linux user-manager proposal under the active Fleet lease without issuing any mutation. |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | Binds a verified operator and Fleet user plan on the enrolled host (or inspects the retained approval). |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | Executes once (`execute`) or observes (`observe`) the exact approved user-manager command under the active Fleet lease (hidden `omnitron service user-pair-maintenance --selector <hex>` handles reviewed gateway holds; hidden `omnitron service user-pair-retention --request <hex>` retires a superseded Linux user-scope runtime after a confirmed cold update). |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Inspect or recover a legacy passive staging fence during a Linux system delivery transition |
| `omnitron service recover-installation` | Inspect or recover an interrupted OS service installation |
| `omnitron service uninstall` | Stop the supervised daemon and remove the service |
| `omnitron service status` | Whether the OS is supervising, and what it reports |

Preparation defaults both roles to the selected sealed runtime. `--owner-runtime`
selects another already installed, verified owner by its full SHA-256. Its native
executable and declared capabilities must satisfy the selected backend. Install
with the same owner hash, selected backend hash and service scope after the reviewed
shutdown. Repeat `service install --prepare` while stopped to review different
installed roles. The saved plan must still belong to the same instance, execution
directory, scope and native services; its validated private environment is preserved
exactly, including secrets absent from the current shell. Invalid saved records
refuse preparation. Installation retains strict role matching under the runtime
operation lock and requires stopped processes and quiescent native services; a
missing PID alone is insufficient. It does not stop services, choose a fallback or
upgrade an old owner's capabilities automatically. Backend-only updates use `backend upgrade` and keep
the current owner.

| Platform | Scope (`--scope user\|system`) | What is written |
| -------- | ------------------------------ | --------------- |
| macOS | `user` (default for master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` in resident mode) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` in resident mode) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` in resident mode) |
| Linux | `system` (default for slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` in resident mode) |

**Restarts are crash-only**, so `up` and `down` keep meaning what
they meant. A graceful `omnitron down` exits 0 and stays down; a
crash or a `SIGKILL` exits abnormally and is respawned
(`KeepAlive={SuccessfulExit:false}` on launchd, `Restart=on-failure`
on systemd). Installing the service does not take `down` away from
you.

In coupled mode, the supervisor runs the same `daemon-entry.js` that `omnitron up`
forks — one daemon codepath with two launchers — and that entry
point holds a single-instance pid guard, so the two can never both
bind.

## Development SDK {#development-sdk}

From Omnitron 0.4.9, starting or restarting a source application refreshes
its existing esbuild contexts before launch. A repaired package installation is
resolved again even when application source files have not changed. CLI and RPC
report success only for confirmed online applications; inspect a failed or
in-progress launch before retrying.

| Command | Result |
| --- | --- |
| `omnitron sdk init` | Prepare the consumer workspace pnpm hook and distribution lockfile |
| `omnitron sdk dev [checkout]` | Select a local SDK and watch it; `--stack <name>` enables refresh of watched local applications; `--reuse-only <digest>` reuses a verified build without rebuilding |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Build the SDK, start a stopped local working tree on reviewed infrastructure and continue watching. Add `--no-watch` for a single run. |
| `omnitron sdk status [--stack <name>] [--explain]` | Verify imports and show the active source. For a stack, compare its SDK outputs and current owner generations with the recorded refresh receipts. `--explain` runs an offline diagnostic of local registry metadata, checkout revision/tree, lockfile/inputs, resolved SDK versions and `previous.identity` (`device-changed-without-uuid`; new macOS receipts bind APFS volume UUID + inode) without contacting the owner (`admission: "not-checked"`). Supports global `--json`. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Confirm one fresh `preserve` launch (or a change restricted to declared `staticCheckoutFiles`) on an unchanged accepted registry SDK without touching other stacks. Accepts full lowercase SHA-1 (40 hex) or SHA-256 (64 hex) consumer commit IDs matching the repository object format. |
| `omnitron sdk prepare [checkout] --check` | Find out whether the next development selection needs a recovery snapshot. Omit `--check` to retain it while consumers are serving. |
| `omnitron sdk reconcile --stack <name> --check` | Inspect a recorded SDK launch against the owner. Omit `--check` to confirm an acknowledged launch. |
| `omnitron sdk adopt --stack <name> --check` | With consumers stopped, review current files. `--review <digest>` accepts the reviewed state and keeps the earlier uncertain attempt in history. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Restore or prepare a reviewed frozen registry SDK transition with explicit rollback artifacts (verifying full SHA-1/SHA-256 consumer object IDs; on a first transition with no prior SDK receipt, can retain one exact committed `@omnitron-dev/prism` patch for rollback under `plan.before.rollbackPatch`; set `OMNITRON_SDK_INSPECTION_PNPM` to an absolute pnpm binary when inspecting a peer local project pinning a different pnpm) |
| `omnitron sdk vendored` | Restore the committed SDK archives and verify their lockfile integrity, installed files and transitive packages |
| `omnitron sdk recover [--stack <name>]` | Restore retained SDK bytes and dependency bindings without rebuilding or installing |

Each command accepts `--project-dir <path>`. The developer selection is machine-local.
The watcher runs in the foreground of `sdk dev`; saving the selection does not
create a background watcher. Keep that command running or resume it after exit.

`recover` requires a retained transition with verified file ownership and stopped
source applications. With `--stack`, it also checks the named local stack. It
refuses to overwrite unrelated edits or outputs whose ownership was not recorded
before an interrupted build or install. Recovery restores bytes and bindings; it
does not restart applications or certify their readiness. Inspect `sdk status`
and the reviewed stack state before resuming work.

From Omnitron 0.4.9, `sdk status` also verifies the current Turbo build
inputs, native Node producer and output digests. It reports a current build only
when they match the saved build checkpoint. Changed sources or dependencies, an
incomplete build or an older checkpoint require `sdk dev` to rebuild; inspection
never installs, builds or restarts applications.

For a stack running a confirmed registry SDK installation, `sdk status --stack`
also verifies new application generations produced by a chain of accepted
`local-sync` runtime updates (using the read-only `registrySdk` baseline
attached by `runtime update prepare` when a linked `registeredPath` resolves to
its physical `root` and serving generations, owner ID, retained stop ID and
inventory match across prepare, admit, restore and accept). `registrySdk` is
baseline evidence for `sdk status --stack` only — it never mutates installation
receipts or authorizes SDK selection, recovery, reconciliation or migration, and
cannot be issued by an aborted plan, rollback, plain stop/start,
`preservationRenewal` or changed checkout. During SDK retention, progress lines
report completed regular files, symbolic links and logical MiB at most once
every 2 seconds (and once at `verify`). Launch-review failures emit structured
`[<code>]` diagnostics (`native-probe-failed`, `infrastructure.preservation-blocked`,
`infrastructure-review-changed`, `infrastructure-review-unavailable`,
`infrastructure-review-invalid`, `infrastructure-review-required`), and checkout
verification names the affected `<project>/<stack>` while distinguishing
`SDK consumer` vs `SDK rollback checkout (--previous)` and uncommitted changes
vs a mismatched `scopedReview` commit.

SDK watching uses Xec Loader for filesystem observation. From Omnitron 0.4.9, the watched directories and shared files follow the Turbo task graph; Turbo inputs decide whether a change requires a build. Declare build inputs in Turbo, including generators and shared configuration. Unsupported or unbounded watch roots produce an explicit error. Atomic saves are detected, changes are coalesced, and edits made during a build are processed afterward. Generated output and installed dependencies do not trigger a rebuild loop. Cancellation closes the watchers and waits for the active build to settle.
See [local SDK development and registry deployments](./releases.md#local-sdk-development-and-registry-deployments).

## Project management {#project-management}

A *project* is one repository with many named stacks. Register the repository
once; subdirectory configurations contribute stacks to that owner. See
[projects and stacks](./projects.md) for composition and safe consolidation.

| Command | Effect |
| ------- | ------ |
| `omnitron project add <name> <path>` | Register a repository once |
| `omnitron project configuration list <project>` | List owned configuration sources |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Import every source stack; optional `--registration` preserves an older namespace |
| `omnitron project configuration detach <project> <name>` | Restore an imported source as a standalone registration without restarting applications |
| `omnitron project topology` (optional project, `--stack <name>`) | Configured dependencies and coverage warnings; supports global `--json` |
| `omnitron project list` (alias `proj list`) | List registered projects |
| `omnitron project remove <name>` | Unregister (does not delete files) |
| `omnitron project scan` | Scan app bootstraps and report their infrastructure requirements |

Aliases: `omnitron proj` works the same as `omnitron project`.

## Stack management {#stack-management}

A *stack* is a named environment within a project (typical
values: `dev`, `staging`, `prod`). Stacks scope deployments and
infrastructure to a subset of the project's apps.

| Command | Effect |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | All stacks across all projects (filter with `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Create a new stack (`-t, --type local\|remote\|cluster`, default `local`; `-a, --apps` comma-separated names or `all`, default `all`) |
| `omnitron stack delete <project> <stack>` | Drop a stack |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Per-app status within the stack (and optional remote deployment confirmation wait) |
| `omnitron stack progress <project> [stack]` | Latest remote transfer observation per stack, node and app, including its operation ID and any release ID |
| `omnitron stack diagnose <project> <stack>` | Read-only prerequisite checks and planned changes before start |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | Administrator preview or confirmation of [preserved container observations](#revalidate-local) (`--checkout-restart` bridges a previous local backend predating checkout gateway restart recovery). Leaves applications stopped or running as found. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Administrator preview or confirmation of a [local gateway Lua reload](#reload-local-gateway) on a running local working-tree stack with preserved containers (`--revalidate` checks after a Docker restart). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Review a local gateway change after a cold start without launching applications.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Fetch a missing release from the configured store, check target admission and stage archives on a local or remote stack |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Start the stack. An explicit release becomes the durable local selection. Later starts reuse it. With `--infrastructure preserve`, `--add-application` / `--return-expansion` apply or reverse a single-application expansion. |
| `omnitron stack start <project> <stack> --working-tree [--infrastructure preserve --review <digest> --wait-healthy <1-3600>]` | Start a stopped local stack from its registered source and clear its release selection. Release-only stacks refuse this option. After a confirmed `--keep-infrastructure` stop, passing `--infrastructure preserve --review <digest> --wait-healthy <seconds>` waits for two distinct healthy observations of the same acknowledged process generations (`stopOperationId` and `infrastructureReview` in `--json` output; incompatible with `--dry-run`, `--release`, `--prepared`, `--reinstall`, `--allow-dirty` and `--deployment-review`). On a lost reply or timeout, inspect `omnitron stack status <project> <stack> --json` before acting again. |
| `omnitron stack resume <project> <stack>` | Resume the retained release on the nodes in a confirmed cluster stop. Partial and unconfirmed results exit nonzero. Inspect each node in `--json` output. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Inspect every target with `--dry-run`. The default stops applications and containers, retaining volumes. Add `--keep-infrastructure` to stop applications while preserving containers and ownership. Use the same mode and digest for execution. |
| `omnitron stack runtime <project> <stack>` | Show runtime details (containers, ports) |

An applications-only maintenance stop also disables automatic application resume
and preserves the selected release. A backend or owner restart does not start it
again; use an explicit `stack start`. Both stop modes share the same permissions,
review, execution fence and per-node receipts. A legacy remote node that cannot
confirm retention blocks preparation instead of receiving a destructive fallback.
See [confirmed stack stops](./projects.md#confirmed-stack-stops).

### After a local Docker restart {#revalidate-local}

If the same containers are healthy again but their observed generation
changed, an administrator can review the evidence on the running backend.
This requires a registered local stack that owns its infrastructure, a
retained allocation and an existing preserve startup approval.

```bash
omnitron --json stack revalidate sample dev
```

Compare the project, stack, container IDs and changes in the preview.
Inspect `data.launch` before deciding whether to confirm.

| What changed? | `data.launch` | Effect of confirmation |
| --- | --- | --- |
| The approval still matches | `unchanged` | The saved launch approval remains current. |
| Only the native observation differs | `renew` | Omnitron renews the approval using that observation. |
| The previous launch cannot be reproduced from the new evidence | `separate-review-required` | Monitoring receives the new observation. The saved launch stays unchanged. |

If startup needs its own review, inspect it with
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

To confirm, pass the exact `data.digest` to
`omnitron stack revalidate sample dev --review <digest>`. This inspects the
containers again. A replacement container or changed owner, configuration
or ingress binding blocks confirmation. Neither step starts applications,
provisions containers, selects a release or runs migrations.

### Reload a local gateway Lua module {#reload-local-gateway}

On a running, independently owned local working-tree stack with a preserved
gateway container, an administrator can review and reload a single existing
`lua/*.lua` file (mode `0644`) changed between two distinct 40-character Git
commits without stopping applications or replacing the container.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Preview reads both commits from local Git objects, verifies that HEAD, the Git
index and the live mounted files match `--to`, validates the four read-only
gateway mounts (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`),
and returns `operation: "reload"` (or `"adopt"` when a previously confirmed
reload only awaits monitor reconciliation) together with a 64-character SHA-256
`digest`. Confirm with `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Reload tests the OpenResty configuration, records a private intent receipt under
`~/.omnitron/gateway-reloads/<container-id>/checkout.json`, sends one `HUP`
signal, waits for replacement workers under the same master, and renews the saved
start approval only when `launch` is `renew`. If the RPC acknowledgement is lost
during confirmation, the CLI exits nonzero with `outcome: "unknown"` and does not
retry automatically; inspect the stack and preview again before taking another
action.

For a disabled local stack, use `--retained-stop <uuid>` with the current completed `--keep-infrastructure` stop (a cold gateway stop where no active infrastructure monitor is running sets `coldGateway: true` in `stack stop --keep-infrastructure --dry-run` and requires independent inventory confirmation plus an explicit `--review <digest>`, recording `retainedGatewaySha256`). `--revalidate` and `--retained-stop` are mutually exclusive, and `--retained-stop` must be a lowercase v4 UUID. Check every retained container ID, start time and Lua hash. Keep the same commits and stop UUID when adding `--review <digest>`. Preview and confirmation report `savedStart: null` and `launch: "separate-review-required"`. Applications stay stopped. The gateway receipt does not authorize an SDK, backup or database migration.

### Restart with preserved infrastructure {#restart-with-preserved-infrastructure}

For a retained release, inspect the preservation start before execution:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

After the reviewed stop, use the returned digest for that exact start:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Preservation start rechecks release admission and native infrastructure evidence.
It skips provisioning, setup, migrations, static uploads and environment
provisioning; a mismatch refuses the start. A runtime or installed-path change
may invalidate the earlier digest, requiring a fresh review.

`stack stop --keep-infrastructure` durably selects preservation policy. A plain
start or autostart cannot silently replace it with reconciliation. Explicit
`--infrastructure reconcile` is a separately reviewed provisioning, setup and
migration operation. See [infrastructure ownership](./infrastructure.md#infrastructure-ownership)
for the responsibility boundary.

Before a first start or after changing an environment:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

The same report appears under **Stacks → Diagnose** in Console. JSON includes
`checkedAt`, `durationMs`, `status`, structured `checks` and explicit `deferred`
coverage. Exit code `0` means prerequisite checks passed, possibly with planned
creation/downloads; `1` means blockers were found; `2` means evidence is incomplete
or the request failed. A successful prerequisite check does not certify database
migrations or application startup. No provisioning or migration is performed.

Local Docker checks include declared container ownership, specification changes,
health, image and named-volume availability, bind mounts and host port conflicts.
Remote target-host checks remain explicitly incomplete; `infra inspect` and
`node check` provide complementary evidence. Project configuration is the daemon's
loaded configuration; reload it after editing project configuration files.

### Move a stopped stack to a reviewed node {#move-a-stopped-stack}

| Command | What it establishes |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Capture portable deployment declarations on the qualified build machine. |
| `omnitron stack review-host-bindings <project> <stack>` | Read the public host configuration and unit digests for the release and recipient. |
| `omnitron host-config attest <profile>` and `omnitron host-config receive <ticket>` | Attest an installed private configuration and authorize a short-lived passive installation on the Linux recipient. |
| `omnitron stack install-host-configs <project> <stack>` | Install the reviewed host configurations using the recipient’s ticket. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Check issued Monero mainnet subaddresses against a wallet using salted fingerprints read from standard input. |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Review a stopped stack’s release and recipient. Passing the returned digest to `--review` records that placement (confirm launches with `stack confirm-start --journal-run <ids...>`). |

A placement decision identifies the destination. Verify runtime health and application data after launch. [Release lifecycle](./releases.md)

## App lifecycle {#app-lifecycle}

`omnitron watch` controls source observation for one application. Use `omnitron watch status <app>` to inspect its registration (printing `Source build <state> · attempt <N> · accepted <N|none>` when present), `omnitron watch suspend <app>` to hold it while the process runs, and `omnitron watch resume <app> <receipt>` to restore that registration for future changes.

These commands accept an `[app]` argument. With no app, they
operate on **all** managed apps.

`start`, `stop` and `restart` emit text output only and reject `--json` and
`OMNITRON_OUTPUT=json` before starting an action. Use `omnitron list --json`
for a structured observation of the resulting application state.

| Command | Effect |
| ------- | ------ |
| `omnitron start [app]` | Start a named app through the running daemon. A fleet-wide start can also start a stopped daemon. |
| `omnitron stop [app] [-f]` | Stop the selected applications. Pass `--force` to request a forced stop. |
| `omnitron restart [app]` | Stop + start |
| `omnitron reload [app]` | Reload supervised children sequentially for a named bootstrap application, stopping on the first child failure, identity change or 30-second health timeout. Classic applications restart. The current bulk command invokes a full restart. |

Use a full application name such as `omnitron start project/test/api` or `omnitron stop project/test/api` to limit the request to one process group. An existing application uses its registered launch definition, including after a project reload. A short name shared by two stacks requires the operator to select the full name. When a registered handle is missing, start and restart accept a declaration from its matching project and stack. If a named start cannot reach the daemon, it exits with an error. Starting the daemon with `omnitron up` can also start its configured stacks. Use `omnitron stop all` to address every managed application. These operations require a responsive daemon. Always confirm the observed application state with `omnitron list --json` after an unavailable-daemon message or a dropped connection instead of retrying blindly. Use `omnitron down` for an explicit daemon shutdown.

A named `stop` controls the current process group; it does **not** persist an
application exclusion in an enabled stack. A later stack start or boot recovery
can start that application again. Do not use a successful stop receipt as a
promise that a port or workload identity stays available for a replacement.
`stack stop` records durable intent for the **whole stack**; it is not a substitute
for excluding one application while its siblings remain active. The
[scoped owner contract](./backend-handoff.md#owner-compatibility) provides the
lower-level fence, but the public per-application lifecycle does not yet expose
that guarantee.

## Information {#information}

| Command | Effect |
| ------- | ------ |
| `omnitron list` (alias `ls`) | One row per app, then one per topology process |
| `omnitron status` | Daemon-wide overview (apps, uptime, leader, infra) |
| `omnitron config [--json]` | Print the resolved ecosystem config |
| `omnitron init [--force]` | Write a starter in the current directory. Overwriting an existing configuration requires confirmation or explicit `--force`. |
| `omnitron init --existing --check` | Preview the framework declarations and configuration for an existing package or workspace. |
| `omnitron init --existing` | Write an empty application and stack configuration for registration. |

Cancelling the overwrite prompt with Ctrl+C preserves the existing configuration and exits with status `130`. Noninteractive replacement requires `--force`. From Omnitron 0.4.15, `--automation`, `--database` and `--service` select independent capabilities for a new [project starter](./projects.md#choose-a-project). For existing workspaces, follow the [registration walkthrough](./projects.md#bring-an-existing-project).

**Reading the child rows of `omnitron list`.** Each indented row is
one entry of the app's process topology, and two of its columns say
something a single number cannot.

A pool entry — one declaring `instances > 1` — runs several
processes and the row prints one of their pids, so it also prints
its live worker count: `transform (worker) ×2`. When that count has
drifted from what the topology declares it is shown as `×1/2` in
yellow; `doctor` reports the same drift as a finding.

`RST` shows `-`, not `0`, when nothing counts that row's restarts.
The supervisor keeps a restart count per child, and a pool is not a
supervisor child, so for a pool row the honest answer is that it is
not tracked. `0` would leave "never restarted" and "not counted"
looking identical.

`UPTIME` is the uptime of the process whose pid the row prints —
not the app's. A child that restarted an hour ago under an app that
has been up for a week reads one hour.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

The command uses the same bounded collectors as Console **System**. A named node is queried over the authenticated mesh. JSON includes the target, collection timing, completeness and the complete snapshot. Inspect `snapshot.unanswered` for per-collector failures. Exit code 1 indicates an unavailable, stale or partial reading, or a host clock too far ahead. The JSON still contains every successful measurement.

A stack start also exposes its outcome in JSON. `outcome: "confirmed"` requires a running stack, every reported application online and no missing infrastructure or nodes. A partial reply includes the affected resources and sets exit code 1. A transport timeout leaves the result unconfirmed. Inspect the stack and deployment history before repeating the request.

## Monitoring {#monitoring}

Resident mode uses independent owner and backend guardian services. See [backend replacement](./backend-handoff.md#independent-os-supervision) for preparation, crash recovery, system scope and owner-failure boundaries.

### `omnitron logs [app]` {#omnitron-logs-app}

Tail logs. Omit `[app]` to read the daemon's own log.

| Option | Effect |
| ------ | ------ |
| `-f, --follow` | Stream new entries |
| `-n, --lines <N>` | Show last N entries (default `50`) |
| `-l, --level <lvl>` | A minimum severity for `trace`, `debug`, `info`, `warn`, `error` or `fatal`. Use `unknown` or an application-defined level for an exact match. |
| `-g, --grep <pattern>` | Filter by message regex |
| `--file` | Read from log files (auto-fallback when daemon offline) |
| `--status` | Show local capture, durable queue and database commit status |
| `--node <name-or-id>` | Read replicated records from one registered remote node; never falls back to local files |

Use the full application handle for production diagnostics:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` resolves a node name or unique ID prefix through the registry and uses
the same `OmnitronLogs.streamLogs` contract as Console. `--node` and `--file`
are mutually exclusive. Omit `--node` for the local machine. JSON output records
the source and node; an empty result does not establish that no request occurred.

### `omnitron monit` {#omnitron-monit}

Interactive terminal dashboard showing live per-process status, CPU, RSS memory
and restart counts. Press `q` to quit; rejects `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Composite daemon and application health report from `titan-health` indicators.
Omit `[app]` for the full daemon summary; supports `--json` and exits nonzero
when the overall status is degraded or unhealthy.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Snapshot of current CPU, memory, latency, RPC counters and metrics storage
confirmation (`storage.status`). Supports `--json`.

| Option | Effect |
| --- | --- |
| `--local-postgres-waits` | Inspect aggregate waits, table counters, whole-database `databaseBytes`, relation sizes (`metrics_samples`, `logs`, `sync_ingested`) and `metrics_samples` index sizes/scans using the local control-plane PostgreSQL profile |

### `omnitron telemetry reset` {#telemetry-reset}

Administrators can reset metrics and operational logs separately in the CLI or Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Administrators can preview the size of the selected history with `--dry-run` (the default). `--scope` accepts `metrics`, `logs` or `both`. `--review` and `--receipt` require a lowercase v4 UUID and cannot be combined with each other or with `--dry-run`; duplicate `--scope`, `--review` or `--receipt` flags and excess positional arguments are rejected. A reset permanently deletes that history for all applications in the controller’s PostgreSQL database (`public.metrics_samples` and/or `public.logs`), including synchronized copies. Audit records, sync receipts, log files, backups and remote databases remain intact. Queued or new entries may appear after the reset.

Confirm once with `--review <uuid>` in the same session and scope within two minutes. Pre-start validation failures report `outcome: "not-started"`. If the confirmation response is lost, the CLI exits with status `1` and returns `{ scope, outcome: "unknown", receiptCommand }`; inspect `--receipt <uuid>` with the same scope rather than repeating the reset.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Checks application-reported health, declared readiness and HTTP/TCP availability.
A live process or HTTP 200 cannot override a failed application check. Without an
app name, includes every local application and declared stack infrastructure.

Use `omnitron --json health-check [app]` for the same structured report. Both
human and JSON modes exit with status 1 when any check is degraded or unhealthy;
JSON output retains the individual checks and their reasons.

### `omnitron discover` {#omnitron-discover}

Scan local Docker containers and registered SSH hosts through
`OmnitronDiscovery.scanAll` to surface Omnitron-managed processes and containers
not yet tracked in the registry. Useful when adopting an existing fleet.

## Scaling {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Resize one declared process pool in a running bootstrap application. The process
name is required; classic applications and singleton processes cannot be resized.
The count must be a positive safe integer. A fixed pool accepts 1 through its
configured `maxInstances` (the declared size when no maximum is configured).
An automatic pool retains its declared initial size as the minimum and uses its
configured maximum, or four times its initial size when omitted.

This changes runtime membership until restart. It does not rewrite the application
configuration; restart restores the declared size, and automatic scaling remains
active. The result reports the selected pool's observed count. For agents,
`omnitron --json scale <app> <count> --process <name>` returns the request,
observation, and `lifetime: "until-restart"`. If a dispatched request times out or
its outcome is unknown, inspect that pool before retrying.

The owner must advertise `processPoolResize@1`. An older owner refuses the request
without changing the application. Updating only the backend does not add this
capability to a running owner.

## Diagnostics {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

One pass over the whole installation, reporting problems with the
evidence that identifies them and the command that fixes them.

It reads the database directly rather than through the daemon,
because a daemon whose schema has gone missing still answers RPCs
perfectly well.

**What it examines.** Every finding's `id` begins with the area it
came from, so this table is the same list the output uses:

| Area | What it looks at |
| ---- | ---------------- |
| `daemon` | Whether it answers, how fast, whether it restarted recently, whether it is aggregating metrics |
| `app` | Managed apps and their sub-processes, and the ports they claim against the ports they answer on |
| `disk` | Free space on the instance filesystem and Linux RAID or NVMe health. [Inspect a storage alert](./diagnostics.md#host-storage-health). |
| `infra` | Infrastructure containers, their native probe freshness (`infra.health-probe`), storage/MinIO capacity margins and job policy coverage (`infra.minio-capacity`, `infra.storage-reserve`, `infra.storage-job`, `infra.volume-capacity`, `infra.volume-comparison`), their published ports, and containers detached from the stack |
| `db` | Reachability, the tables the daemon needs, pending migrations, and table size/bloat on `public.logs` and `public.metrics_samples` (including oldest-row age and guidance to preview `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Sources newer than their build output, sources never built, and a daemon older than the build it is running |
| `webapp` | Whether the console is being served and whether its proxy reaches the daemon |
| `logs` | One message dominating the day's errors; repetition dominating while no single message does; lines stored twice; an operation being retried without limit |
| `alerts` | Enabled alert rules whose expression can never fire |
| `metrics` | Whether any CPU or memory reading is arriving at all |
| `project` | Every registered project's config, read from the file rather than from the daemon |
| `auth` | Which RPC methods answer without credentials, and whether the daemon is reachable off this host |
| `doctor` | A check that failed on its own account, so a gap is never silent |

| Option | Effect |
| ------ | ------ |
| `--json` | Machine-readable output (see below) |
| `--volumes-only` | Inspect mounted volumes on demand (grouped by socket fingerprint, device and filesystem ID, detecting `capacityVaries`) |
| `--compare-volumes <file>` | Compare current mounted volume observations against a saved `--volumes-only` JSON snapshot |
| `--storage-job <file>` | Check a local `StorageJobPolicy` JSON (`<= 128 KiB`, caller-owned, no links/group/world writes; mutually exclusive with `--compare-volumes`) against `OmnitronInfra.observeStorage()` without reserving space or verifying writes (`data.jobCoverage`, `writeVerified: false`, finding `infra.storage-job` on incomplete coverage) |

Exit code is `1` when any finding has severity `error`, so it
works as a CI gate.

**What "no problems found" means.** A check that cannot run is
reported separately from one that ran and found nothing:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

An unreachable database takes five checks down with it and a
daemon that is not answering takes seven. Without that section a
silent gap and a clean result print identically, and they point an
operator in opposite directions.

In `--json` the same distinction is two fields:

```json
{
  "ok": false,
  "complete": false,
  "worst": "error",
  "findings": [ { "id": "db.unreachable", "severity": "error", "title": "…",
                  "evidence": ["…"], "remedy": "…" } ],
  "skipped":  [ { "id": "logs.*", "reason": "not checked: … — the database stopped answering" } ]
}
```

`ok` is "nothing was found"; `complete` is "everything was
looked at". A gate that reads only `ok` cannot tell a healthy
installation from an unexamined one.

Findings carry a stable `id` — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable` and so on. A `skipped` entry names the
id its check would have reported under, or `prefix.*` where a check
reports several.

`project.config-unloadable` is worth knowing about before you need
it: the daemon refuses to start against a config it cannot load,
rather than starting with no apps, so this finding is what a failed
`omnitron up` in that project's directory would have told you. The
check reads the files rather than asking the daemon, because a
daemon holding a config it loaded hours ago cannot tell you the
file has been edited since.

### `omnitron storage roots` {#omnitron-storage-roots}

Preview or save instance-local filesystem identities (`device` + `inode`) for
optional controller storage batch reservations (seedable via
`OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` and
`OMNITRON_STORAGE_SCRATCH_ROOT`):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Add `--native` to target the native local host directly. On a managed master
daemon with virtual roots configured, these roots also activate
[controller metrics reserve protection](./observability.md#virtual-host-reserve-protection).
See [Storage roots and batch reservations](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Deep diagnostics for an app — services exposed, memory
breakdown, pending requests.

| Option | Effect |
| ------ | ------ |
| `--graph` | Render live DI dependency graph instead of memory/services |
| `--format <mermaid|dot|json>` | Graph format (default `mermaid`) |
| `--focus <token>` | Restrict the graph to one token + its closure |
| `--direction <ancestors|descendants|both>` | Closure direction (default `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Invoke an RPC method on a managed app:

```bash
omnitron exec api users findById u_42
```

Arguments are parsed as JSON when they look like JSON, otherwise
strings.

### `omnitron env <app>` {#omnitron-env-app}

Show resolved environment variables for an application (after merging project,
stack and per-app overrides) with secret values redacted by default. Supports
`--json`.

| Option | Effect |
| --- | --- |
| `--reveal` | Show secret values in clear text (`admin` only; calls `OmnitronDaemon.revealEnv` and records an entry in the audit trail) |

## Remote daemons {#remote-daemons}

Use the same [role and process checks](#check-a-running-node) for local and remote nodes.

| Command | Effect |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Register a remote (default port `9700`) |
| `omnitron remote remove <alias>` | Unregister |
| `omnitron remote list` | List registered remotes |
| `omnitron remote status <alias\|uuid> [--health]` | Inspect running roles, owner observations and application processes by alias or exact registered node UUID (pass `--health` to include current daemon/app health with bounded failure codes) |

## Fleet operations {#fleet-operations}

Aggregate across all remotes (and the local daemon).

| Command | Effect |
| ------- | ------ |
| `omnitron fleet status` | Status across the fleet |
| `omnitron fleet health` | Health across the fleet |
| `omnitron fleet metrics` | Aggregated metrics across the fleet |
| `omnitron fleet list` | List fleet members with heartbeat freshness and active placement-hold revisions |
| `omnitron fleet drain <member-id> [--apply]` | Preview (default) or place an exact-endpoint placement hold; running processes stay up |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Preview or clear a placement hold when the member has a fresh heartbeat (`<= 30s`) and matching revision |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Preview or clear a placement hold on an offline member and mark it offline (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Verify a previously published local static asset pool against pinned request and receipt bytes |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | Observe a direct Linux system transition and saved rollback boot preview without stopping workloads |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Drive or inspect a Linux system transition (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `observe-external`, `status`); `observe-external` requires `--review <sha256>` from the host's accepted `runtime update status --journal` receipt digest to reconcile an independently completed direct install on an unattempted schema-5 plan |
| `omnitron fleet rollout system-seal <review\|seal\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> [--seal-review <sha256>]` | Seal an unconfirmed direct Linux preparation via an independent verified operator without starting a replacement |
| `omnitron fleet rollout system-revalidate <review\|apply\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> --seal-review <sha256> --renewal-inbox <uuid> --renewal-manifest <sha256> --renewal-recipient <sha256> [--revalidation-review <sha256>]` | Review, apply once or observe a single-use renewal of a sealed preserved-stack launch selection via an independent renewal operator |
| `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> --manifest <sha256> --review <sha256> --inspector <uuid> --inspector-manifest <sha256> --inspector-review <sha256> [--completion <sha256>]` | Complete or inspect an unresolved passive receiver installation using an independent installed inspector |
| `omnitron fleet rollout user-enrollment <file>` | Inspect an enrolled Linux user manager read-only before constructing a `userDeploymentPolicy` |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | Place or inspect a reviewed Linux user-manager operator archive without activation |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | Observe a registered Linux user manager and return a plan for separate approval |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | Deliver a reviewed user-manager plan to its registered recipient without applying it |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | Execute once (`execute`) or observe (`observe`) the exact approved user-manager command |

For a registered Linux system, follow [delivery and transition](./cluster.md#linux-system-delivery).
For application assets, see [gateway staging and publication](./releases.md#prepare-gateway).

## Cluster (leader election) {#cluster-leader-election}

| Command | Effect |
| ------- | ------ |
| `omnitron cluster status` | Confirmed authority, reason, lease freshness, epoch and recipient-fenced operations. Supports `--json` |
| `omnitron cluster step-down` | Release the current lease as an administrator |

Cluster operations require `cluster.enabled: true` in the
daemon config.

## Secrets (encrypted at rest) {#secrets-encrypted-at-rest}

| Command | Effect |
| ------- | ------ |
| `omnitron secret set <key>` | Store a secret using hidden terminal input or stdin |
| `omnitron secret set <key> --stdin` | Explicit stdin input for automation |
| `omnitron secret get <key>` | Read a decrypted secret |
| `omnitron secret list` | List all keys (values hidden) |
| `omnitron secret delete <key>` | Delete a secret |
| `omnitron secret sync-probe-netrc <name> --key <key>` | Atomically materialize or rotate `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` inside `0700`) from one vault JSON secret `{ "user", "password" }` for [bounded JSON-RPC health checks](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` connects to the selected active local controller,
performs one vault read, validates `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`) and
printable ASCII credential tokens (rejecting `"`, `#`, `\`, and `:` in `user`),
serializes concurrent writers via a `0700` `.{name}.pending` staging directory,
`fsync`s the file and parent directory, and atomically renames `health.netrc`
into place. It refuses symlinks, hardlinks, unmanaged files, wrong modes/UIDs or
size > 4096 bytes; an interrupted writer leaves `.{name}.pending` blocking new
syncs until the operator verifies exit and clears staging. Mount the parent
directory read-only into the container rather than binding the file directly.

The daemon stores an encrypted envelope in its SQLite state store; the former
`~/.omnitron/secrets.enc` is a legacy migration source. A running daemon owns
writes to the vault. A rejected RPC write never falls back to changing its files.

Omit the value to enter it without echo in a terminal, or feed it from a secure
source on stdin. Input is limited to 64 KiB; one final LF or CRLF is removed.
Empty input and conflicting positional/`--stdin` sources are refused. Positional
values remain compatible, but emit a warning because shell history and process
arguments can expose them. `secret get` deliberately prints the value; use it
only when that output is intended.

Keep references in project configuration, for example
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. References limit
which application receives the value. Do not put credentials in source files,
frontend bundles or command arguments. Encryption at rest does not remove the
need to protect the vault passphrase, state backups and the host account.

Remote deployment sends resolved configuration and migration environment through
Xec's SSH stdin channel, rather than embedding credentials in command arguments.
The existing deployment lease still fences those operations. Node configuration
is materialized in private files (0600) so applications can restart independently
of the controller; an administrator of that host can read it. Migration output
uses the common diagnostic redactor, but applications must still avoid printing
secret values themselves. Failed or interrupted migrations are not automatically
retried: inspect their ledger before deciding whether to run them again.

## Deployment {#deployment}

### Project deployment — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` executes either a registered single-step deployment
pipeline (checked against `OMNITRON_DEPLOYMENT_TARGET` — see
[Verify a deployment receipt](./releases.md#deployment-target)) or a native
reviewed immutable release replacement:

```bash
# Preview or run a registered project deployment workflow
omnitron deploy sample --stack prod --dry-run
omnitron deploy sample --stack prod --prepare --run-id <uuid>
omnitron deploy sample --stack prod --review <digest> --logs

# Prepare an issuer-built release for remote staging
omnitron deploy sample --stack prod --prepare \
  --build-run <id> --source <path> --release-root <path> [--file-transfer <id>]

# Native reviewed immutable release replacement (with optional additive-migration recovery pins)
omnitron deploy sample --stack prod --release <id> --dry-run
omnitron deploy sample --stack prod --release <id> --review <digest> \
  --wait-healthy 120 \
  [--recovery-release <id> --recovery-run <run-id> --recovery-probe <sha>]
```

You can also deploy or roll back a built release directly via
`omnitron stack start <project> <stack> --release <id>`. Returning to a previous
release uses the same reviewed workflow with the previous ID. For a local stack,
see [Pin a local stack](./releases.md#pin-a-local-stack).

`omnitron deploy app` and `omnitron rollback` are retained refusals: they exit
nonzero without changing applications because their former per-app path could
neither install a requested version nor restore an earlier artifact. The
corresponding RPC mutations refuse before database or process changes as well.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Build an application artifact without shipping or starting it. To build a release
with source commits, manifests and gates, use `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Show Tor hidden-service onion addresses for every Tor container on this machine,
or narrow to a single `[project]` and `[stack]`. Supports global `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infrastructure {#infrastructure}

Manage infrastructure containers (Postgres / Redis / MinIO /
custom) provisioned per app's `omnitronConfig.infrastructure`.

| Command | Effect |
| ------- | ------ |
| `omnitron infra up` | Provision and start all infra services |
| `omnitron infra down` | Remove containers owned by the current standalone configuration and preserve their volumes. The legacy `--volumes` option is rejected. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Inspect this host, or resolve a registered stack and show its local containers or remote per-node observations. [Reading the inventory](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | View logs for one or all infra services |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Open the local stack’s PostgreSQL shell or run SQL once. The command returns the client exit status. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Open the local stack’s Redis shell or execute a Redis command in the selected database. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | With `--stack`, review (`--dry-run`), execute (`--review` + `--request-id` after stopping apps with `--keep-infrastructure`) or inspect (`--status`) migrations through the registered stack owner (`OmnitronProject`); add `--release <id> --ledger <file>` for prepared local release migrations with per-program ledgers. Without `--stack` on a standalone ecosystem, run workspace `pnpm run migrate` scripts in dependency order. See [Database migrations](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Recreate owned containers using their existing volumes. |

Direct infrastructure mutations require a standalone installation. For projects declaring named stacks, use the project and stack lifecycle to provision or remove containers. An enrolled node requires admission through the cluster lifecycle protocol. Direct container operations verify ownership and use the observed Docker ID before removal.

## Pipelines (Xec automation) {#pipelines-xec-automation}

| Command | Effect |
| ------- | ------ |
| `omnitron pipeline check <file>` | Validate a JSON definition and its dependency graph offline |
| `omnitron pipeline list` | List all pipelines |
| `omnitron pipeline show <id>` | Inspect one definition and its current revision |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Create a JSON definition, or replace its reviewed revision without overwriting concurrent edits |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Persist a stable reviewed request without executing it |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Claim and start a prepared request once |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Continue a reviewed checkpoint without replaying completed work |
| `omnitron pipeline reconcile <runId>` | Inspect remote launch receipts without dispatching new work |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Read the current revision and submit it for execution |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Inspect steps, attempts, status, per-step `· remote command <unconfirmed\|completed>` outcome, remote-work warnings on `cancelling`/`cancelled`/`interrupted` runs, retained output and optional shell receipt verification |
| `omnitron pipeline cancel <runId>` | Request cancellation and await the owned execution (warns to verify remote work before retrying; prints `status` and warns about `unconfirmed` steps; on a lost or failed RPC reply, reads `getRunStatus` and emits `{ runId, outcome: 'unconfirmed', observedStatus }` with exit code `1`) |

All pipeline RPC methods require `admin`. Parameters are data, not source substitutions. Failed, cancelled and interrupted runs produce a nonzero status-command exit code. See [Xec automation](./automation.md) for definitions, limits and recovery behavior.

## Backups {#backups}

| Command | Effect |
| ------- | ------ |
| `omnitron backup create [database]` | Back up one database, or every locally provisioned stack database with no argument |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Capture the current object contents of one bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Capture one stack's onion identity |
| `omnitron backup full` | Visit stack databases, declared MinIO buckets, Tor keys and daemon state on this host |
| `omnitron backup list` | List backups with their ID, stack, target and bucket |
| `omnitron backup restore <id>` | Restore to the recorded origin |
| `omnitron backup schedule <target> <cron>` | Schedule one database, `all` databases, or a `full` pass |
| `omnitron backup schedules` | Show configured schedules, their latest outcome and next run |
| `omnitron backup unschedule <target>` | Remove a schedule |

To omit one local database from a recurring `all` or `full` pass, configure a
[scheduled database exclusion](./configuration.md#scheduled-database-exclusions)
on the daemon that owns its schedule. `omnitron backup schedules` identifies
databases available for manual backup only. Its JSON output includes the loaded
`scheduledDatabaseExclusions` and each pass's `excludedDatabases`. A manual
`omnitron backup create catalog/dev/cache` still captures the selected database.

Use the explicit project and stack for resource backups. Infrastructure retained
while application writers are stopped remains addressable. The daemon verifies
container ownership and uses its immutable ID. The archive index records the
project, stack and bucket; a restore refuses an unavailable origin instead of
choosing another stack. Legacy archives without origin metadata require exactly
one eligible local target. Legacy object archives refer to the `storage` bucket.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Creation and restore require an administrator. CLI and Console clients share the
`OmnitronBackups` Netron contract; `createArtifactBackup` accepts
`{ project, stack, kind: 'storage-objects', bucket }` or
`{ project, stack, kind: 'tor-keys' }`.

A `full` pass reports each target independently, including undeclared bucket
inventories and failures. It covers provisioned resources on the receiving daemon;
it does not automatically contact remote daemons. MinIO bucket inventory comes
from the stack's declared `buckets`. Explicit artifact capture can name another
bucket on that same provisioned service.

Object contents stream through the shared backup pipeline with bounded concurrency.
Each operation owns a private credential directory; credentials do not appear in
host command arguments. A snapshot is published only after transfer and archive
validation. Inventory changes during the copy, unsupported object names and names
that collide on a portable filesystem cause an explicit failure.

These object archives preserve current bytes, not S3 version history, policies,
object metadata or tags. A full pass is not an atomic snapshot across services.
Quiesce writers when application consistency is required. Restore overwrites the
archived keys, leaves other keys intact and requires an existing bucket. If restore
is interrupted, reconcile the destination before resuming writers.

Database dumps use a private staging file and one deadline for the local process,
compression, file writes and publication. The default database transfer budget is
30 minutes per dump or restore. Configure it on each daemon, as described in
[database backup policy](./configuration.md#database-backup-policy). The destination
is created exclusively; an existing file is never overwritten. File contents and
the containing directory are synchronized before a successful publication is acknowledged. If publication
or indexing cannot be confirmed, a complete destination is retained and the error
names the file and the uncertainty. Inspect that path and the backup index before
repeating the operation.

Historical `.meta.json` records are removed only after the SQLite index durably
confirms the same identity and metadata. A database error, conflicting record or
failed file removal retains the source for a later retry. This protects the index;
it does not verify that an archive can restore its application's data.

Failed requests, partial capture and an empty capture pass return a nonzero CLI
exit status. Restore and schedule mutations require a positive acknowledgement.
Read commands distinguish missing diagnostic data from an empty index and still
show uncovered stacks when no backups or schedules exist. A previously failed
scheduled pass remains a warning in an otherwise successful status query.

`omnitron backup schedules` reports the effective database transfer budget and
`databaseFreshness` (`source: 'postgres-index'`, partitioning inventoried local
PostgreSQL databases into `withinSchedule`, `overdue`, `missing`, `unscheduled`,
`excluded`, `unconfirmed`, plus `unreachableStacks` and `inventoryIncomplete`,
also included in `omnitron backup list`) beside
the schedules and their last outcomes; `--json` returns the same diagnostic data.
An expired budget is a failed operation, never a successful partial backup.
PostgreSQL restores ignore personal `psql` startup files and stop at the first SQL
error. Neither a SQL error nor a timeout rolls back statements already applied to
the target: the restore is not a single transaction. Keep writers stopped and
inspect the destination before deciding whether to restore again or recover
another way.

A local Docker client exiting does not prove that its in-container command has
stopped. The pipeline reports unresolved cleanup instead of claiming termination.
The database budget applies to each PostgreSQL dump or restore on this daemon;
S3 transfers and Tor archives have separate limits. Per-database overrides and
verified in-container exec termination are not implemented.

### Inspect and reconcile one operation {#backup-operation-recovery}

**Available from Omnitron 0.4.13.** These commands expose the existing
`OmnitronBackups` operation contract. They use the same receipts as the controller;
there is no separate CLI job registry.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` lists unfinished backup and restore attempts. With a full UUID it
reads that attempt, including its terminal history. Inspection is read-only.
Cancellation and reconciliation require an administrator and the exact revision
that was inspected. A stale revision fails without fetching a newer one and
repeating the action.

`reconcile` observes the same execution; it never repeats a dump or restore.
`cancel` asks the owner to stop that attempt and awaits its bounded confirmation.
A successful reconciliation can return a **failed** backup: that means its stopped
execution was confirmed, not that an archive was created. An unfinished or unknown
outcome returns a nonzero exit code and `BACKUP_OUTCOME_UNCONFIRMED`, with the full
receipt in the JSON error. An unreviewed attempt retains its resource claim. Neither command promotes
an incomplete archive or invents a container ID when its creation was not acknowledged.

In a backend built with `982499fb`, an expired database transfer carries the
code `BACKUP_DEADLINE_EXCEEDED`. Read its `state` before acting. A `failed`
receipt confirms that execution ended. An `unknown` receipt means the deadline
elapsed and execution still needs reconciliation. The operation UUID links the
receipt to the daemon diagnostic with the transfer phase and archive byte
count. On earlier builds, look up the matching scheduled pass or daemon error
when a receipt only reports `BACKUP_FAILED`.

### Review an unknown backup {#backup-unknown-review}

**Available from Omnitron 0.4.13.** When executor reconciliation cannot establish the
outcome of a database backup, an administrator can use `omnitron backup acknowledge`
to permit a new backup without claiming that the old one succeeded, failed or stopped:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

The command records the authenticated actor, reason, timestamp and reviewed
revision in the original receipt. Its state remains `unknown`; there is no
completion evidence or certified archive. Existing archives and unresolved staging
files remain intact. The old operation ID cannot run again. A **new** backup ID may
claim the database, while restore and other effects on that resource remain blocked
until native reconciliation confirms the old execution has stopped or is absent.
The controller refuses review while it still owns the attempt or is preparing a
runtime handoff. `backup operations` continues to show reviewed unknown attempts.

A zero exit status confirms only that the review was committed. After an interrupted
response, inspect the original receipt instead of repeating the decision with a
newer revision. Cancellation and reconciliation retain their own outcome checks.

For a controller predating this RPC, `--offline` uses the same operation journal.
It requires all managed services to be stopped through the normal lifecycle, the
recorded owner's clean shutdown and native process evidence, and a selected runtime
that supports backup review. The command does **not** stop services itself. Prepare
the maintenance window and rollback before this path; the normal online command
requires no shutdown on a capable controller.

Once a review is recorded, runtime selection, backend replacement and recovery
refuse a controller that cannot preserve its history and restore restriction.
Rollback must retain a compatible backend, even if application releases or the
execution owner return to their previous versions. This is an admission decision,
not a repair of the missing execution receipt.

Schedules persist across daemon restarts; they do not run while the daemon is down.
Active capture, restore and scheduled retention block backend handoff. Preparation
pauses schedule admission, and an aborted handoff re-arms persisted schedules.

Omnitron 0.4.9 also fences explicit `OmnitronBackups.deleteBackup`
operations. Archive removal is asynchronous, so large-file deletion does not stop
RPC or heartbeats. Restore and deletion of one archive are serialized; independent
archives remain independent. A deletion is acknowledged only after its files and
index entry are removed. On failure, inspect the reported ID before retrying:
files may already be absent while the index preserves unfinished cleanup.
Listing never finishes that deletion implicitly.

## Kubernetes {#kubernetes}

| Command | Effect |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | List Kubernetes pods |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Scale a deployment |

## Nodes (infrastructure machines) {#nodes-infrastructure-machines}

Register physical / virtual machines for fleet operations and
remote deploys. Different from `remote daemons` — nodes are SSH
targets that may or may not run a daemon.

| Command | Effect |
| ------- | ------ |
| `omnitron node list` (alias `ls`) | Registered nodes and last observed connectivity. `--json` returns full IDs in `data.nodes`. |
| `omnitron node add ...` | Register a node (see flags below) |
| `omnitron node update <id> ...` | Update a node |
| `omnitron node remove <id>` (alias `rm`) | Remove a node |
| `omnitron node check [id]` | Connectivity check (all nodes if omitted) |
| `omnitron node ssh-keys` | List available SSH keys from `~/.ssh/` |
| `omnitron node reconcile <node>` | Inspect historical unverified metrics; administrator only |
| `omnitron node alert-drill <node> [--reconnect]` | Queue and verify a [marked test incident](./observability.md#alert-drill) from one enrolled worker. Requires an administrator. |

Use `omnitron --json node list` for fleet automation. Each node includes its full ID, endpoints, runtime, tags and the most recent status. A null status means the controller has no observation yet. The same command works against older controllers.

Browser and CLI tooling that interprets raw node-check results can import
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` and the `OmnitronCheck` /
`OmnitronFinding` types from `@omnitron-dev/omnitron/node-check`. It classifies
every observation into `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`
so SSH timeouts or malformed output are never misread as `not-installed` or
`not-running`.

For SSH key authentication, the node registry keeps a file reference or an encrypted private key. Reading or editing a node shows **Keep stored key** for an inline key. Changing a node's host, port or SSH account requires an explicit credential choice. Existing inline keys move to the vault during startup. If the vault is unavailable, the original credential is retained for recovery and the controller reports the pending migration.

`node reconcile` is read-only unless `--restore` is supplied. It compares retained
source samples with PostgreSQL using the original timestamp, value and normalized
labels. Matching samples are reused; missing samples are restored through Titan's
durable storage transaction. The source accepts proof only after that commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` defaults to `1` and accepts `1..2000`; a page contains at most 256 entries
and 2 MiB. JSON output includes counts, unresolved source rows and a `continuation`
object. Resume its `after`, `through` and `epoch` using `--after`, `--through` and
`--epoch`. After a failed acknowledgement, retry the same cursor. Repeating a
completed repair makes no new samples.

The source must support the reconciliation protocol. An older node with no
unverified entries answers as a no-op. For an older node with gaps, prepare a
compatible update or a reviewed maintenance worker; the command does not silently
execute SSH code. See [historical reconciliation](./cluster.md#reconcile-historical-metric-receipts).

### `omnitron node add` flags {#omnitron-node-add-flags}

| Flag | Required | Default |
| ---- | -------- | ------- |
| `--name <name>` | yes | — |
| `--host <host>` | yes | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key` (or `password`) |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | Hidden terminal prompt, or read from a pipe |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

With `--ssh-secret-stdin`, an interactive terminal displays a masked prompt: **Enter**
submits the password or key passphrase, and **Ctrl+C** cancels without changing the node.
A pipe is read until EOF; one final LF/CRLF is removed, while spaces are preserved.
Input is limited to 64 KiB. Secrets are never command-line arguments.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

On `node update`, the secret belongs to the node's registered authentication method unless
`--ssh-auth` explicitly changes it. Thus an existing key-authenticated node receives a key
passphrase without needing to repeat `--ssh-auth key`.

## Webapp (console UI) {#webapp-console-ui}

| Command | Effect |
| ------- | ------ |
| `omnitron webapp build` | Build the React + Vite bundle |
| `omnitron webapp start [-f]` | Start Console and enable autostart; `-f, --force` explicitly replaces the container owned by this instance |
| `omnitron webapp stop` | Stop this instance’s Console and disable autostart |
| `omnitron webapp status` | Read the container’s state and published address |
| `omnitron webapp open` | Open Console, starting it temporarily if needed without changing autostart |

Omnitron 0.4.13 provides one Console lifecycle for CLI and daemon. Start uses
the serving daemon’s local administrator socket and its configured ports and
publication policy. Status and stop inspect Docker independently, so a failed
backend does not prevent stopping its Console. An active reviewed runtime update
reserves Console changes until its receipt reaches a terminal state.
These local lifecycle operations use native macOS/Linux locking.

All five commands support global `--json`. Build output includes `distPath` and
`durationMs`; the builder's subprocess output is captured. Start reports observed
`running`, `healthy`, `port`, `url` and `autoStart`; stop reports `stopped` and
`autoStart`. A null `autoStart` means no saved daemon configuration existed to
update. Open waits for the system browser launcher and reports `browserOpened`
and whether it started the Console first.

Lifecycle errors distinguish `outcome: "not-started"` (for example, the daemon
is absent), `"unknown"` (the container operation failed and may have made partial
changes), and `"applied"` (the Console action completed, but a subsequent step,
such as opening the system browser, failed). An applied
outcome is not a rollback. Inspect `omnitron --json webapp status` before retrying.


## Knowledge base (MCP) {#knowledge-base-mcp}

| Command | Effect |
| ------- | ------ |
| `omnitron kb mcp` | Start MCP stdio server for AI assistants |
| `omnitron kb index [--full]` | Reindex the knowledge base (`--watch` is accepted by the parser in `v0.4.51` but performs a one-shot reindex and exits) |
| `omnitron kb status` | KB index health and statistics |
| `omnitron kb query <question>` | Test a query against the KB |

## Exit codes {#exit-codes}

| Code | Meaning |
| ---- | ------- |
| `0`  | Success |
| `1`  | General failure (daemon unreachable, authorization/RPC error, config error, failed gate or blocker) |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`, `migrate verify` checksum mismatch, unavailable `OmnitronCluster` on `cluster status`, or incomplete `stack diagnose` / `release status` evidence |
| `130` | Interrupted by `Ctrl+C` (`SIGINT`) |

Combined with `--json` output, this is enough to drive any CI or
agent pipeline.

## Tips {#tips}

- **`omnitron --json status | jq ...`** — pipe to jq for any
  scriptable check.
- **`omnitron logs my-app -f --grep error`** — narrow follow on a
  hot pattern.
- **`omnitron exec my-app users findById '"u_42"'`** — note the
  quoted JSON string for the arg.
- **`omnitron status` before `up`** — checking what's already
  running prevents accidental double-start.
- **`omnitron --json`** in agent workflows — never parse the
  styled output; it's not stable.

## Releases {#releases}

`omnitron release` builds and verifies artifacts from project and runtime
commits. When invoking `omnitron release build <project> --issuer <node> --run-id <id>`,
`--run-id` is validated before resolving test baselines (invalid or empty IDs
fail immediately with `outcome: 'not-started'` and exit code `1`). See
[Releases and verification](./releases.md) for build, attestation,
artifact-store transfer and retention commands.

Use `omnitron release status <project>` to see current stack states, node
reachability and application counts beside their last recorded deployments.
`--json` carries the same evidence. Exit `2` signals an incomplete answer,
including an unreported current release identity; it must not be treated as
"nothing deployed". `release list` and `show` describe controller artifacts
and audit history, not a claim that those artifacts are currently running.

`omnitron release status <project> --inspect-installed` adds an explicit read-only
inspection of each stack's retained archives, bootstrap and reported framework
build. It does not restart applications or change their launch evidence. Archive
SHA-256 and byte count identify every matching catalog release; modifications,
ambiguous matches and unavailable node backends stay visible. JSON keeps these
results in `installed`, separate from verified launch receipts and audit history.
A matching bootstrap is a partial check, not proof of all installed or loaded code.
The operation is available to viewers and bounded by node, archive and time limits.

## Additional operational commands {#additional-operational-commands}

| Command | Behaviour and important options |
| --- | --- |
| `omnitron stack account <project> <stack>` | Runs the project's account tool on a remote stack. `--username` creates an account and stores its generated password in the vault; `--show` and `--census` inspect it. `--remove` requires the account id. The project supplies its role model and tool implementation. |
| `omnitron stack maintenance <project> <stack> [action]` | Queries the gateway maintenance lock directly by default (distinguishing transport, data-channel, command and JSON errors without reading container env). `on --minutes 15` sets a bounded lock and `off` releases it (separating stopped gateways from failed container inspects). Pass `--user-hold <hex>` with `--json` (forbidding `--minutes`, pinned strictly to the stack's selected remote release and enrolled recipient) for reviewed user-pair maintenance actions `review`, `hold`, `verify` and `release`. |
| `omnitron remote restart <alias> <app>` | Restarts the named application on a registered remote daemon. |
| `omnitron fleet rollout import <runtimes...>` | Admits sealed Linux builds under the controller account. Identical imports reuse the immutable catalog entry. |
| `omnitron fleet rollout builds` | Lists catalog commits, architectures, Node versions and digests. Supports `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Saves a batch and starts qualification. `--stage` distributes matching catalog builds. `--apply` submits the plan after every node qualifies. `--wait` follows qualification or activation. Use `--request-id <uuid>` for idempotent submission. |
| `omnitron fleet rollout apply <id>` | Starts the reviewed managed backend update in the planned order. |
| `omnitron fleet rollout status [id]` | Reads the saved plan (including `Selection revision at preflight <N>` / `preflightSelectionRevision`) and each server's result. Use `--wait` to follow it. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Checks an uncertain result against current node evidence (use `--superseded-by` when reconciling against a newer sealed commit). |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|receiver-completion\|delivery-import\|delivery\|delivery-recipient\|system-seal\|system-revalidate\|inspect-stage-fence\|recover-stage-fence` | Enrolled Linux system delivery, receiver admission/completion, preparation sealing, single-use launch-selection revalidation and passive stage-fence recovery commands. See [Linux system delivery](./cluster.md#linux-system-delivery). |
| `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Linux user-manager read-only enrollment, pair delivery, plan binding and single-use resident handoff commands. See [Linux system delivery](./cluster.md#linux-system-delivery). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Retains immutable static asset pools across releases on a remote node or locally (`--local`). See [Immutable static asset pools](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Local Unix-socket custodian workflow for bilateral Ed25519 + X25519 approval of legacy infrastructure bindings. See [Retained infrastructure bindings](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Inspect locally installed Agent Studio provider CLIs and adapter readiness. |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Connect a local subscription adapter to a project workspace or planning room. See [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Builds and installs Omnitron on registered nodes. Start with `--dry-run`; `--keep` controls retained versions. A dirty working tree requires `--allow-dirty`. |
| `omnitron secret generate <key>` | Generates a vault secret without printing its value. `--bytes` accepts 16–1024, default 32; `--encoding` accepts base64, base64url or hex. |
| `omnitron secret copy <from> <to>` | Copies a value between vault keys without printing it. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Generates a paired RPC password and bitcoind authentication value. Requires `--user-key` and `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Inspects remote host services without changing them. Optional repeatable selectors: `--unit`, `--path`, `--snap`, `--config`. Credential configuration keys are refused. |
| `omnitron audit` | Lists control-plane changes, newest first. Filter with `--action`, `--resource`, `--actor` and `--before`. Continue a page with `--before-id <entry-id>`; do not combine the two cursor options. `--limit` accepts 1–500, default 50. |

Account cleanup modes belong to the project's tool: `--leftovers` performs a
census, `--leftovers rehearse` previews removal in rolled-back transactions,
and `--leftovers apply` requests committed removal. Inspect the census and
project policy before applying cleanup.

Fleet plan receipts expose each target's `backupOperations`. The CLI and Console
show their IDs, revisions and resources before applying the plan. Completed
archives remain available. A finished attempt needs no cancellation; changed or
new active attempts require a new review. Automatic rollback carries no permission
to cancel backups started after planning.

## Fleet recovery and host ingress {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` asks the selected node to recover a
bundle activation from its receipt. Use the receipt produced by the relevant
operation; recovery is not a fresh release or a command to deploy arbitrary files.

`omnitron infra ingress` manages host-owned ingress independently of application
stacks. Manifest-driven operations use `expectedGeneration` for compare-and-swap
checks, so a stale plan cannot overwrite a newer owner state:

- `omnitron --json infra ingress configure <host.json>` — one-time immutable host proxy setup
- `omnitron --json infra ingress status` — read configured and observed generations, `ownerRevisions` and `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — read-only admission check (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — immutable staging + real `nginx -t` (`nativeConfigValidated: true`, returns `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — atomic symlink publication + loopback acknowledgement (supports `preparedOwnerRevision` and initial legacy `takeover`)
- `omnitron --json infra ingress remove <manifest.json>` — remove one `(project, stack, app)` owner
- `omnitron --json infra ingress restore <manifest.json>` — roll back one owner using `fromGeneration`, `expectedGeneration` and `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — roll back an initial sequence-1 legacy origin handoff before another tenant joins
- `omnitron --json infra ingress recover` — reconcile an interrupted publication or takeover journal

See [Host-owned public ingress](./infrastructure.md#host-owned-public-ingress) for manifest schemas and takeover prerequisites.

For a controlled maintenance window, preserve the owner's domains, TLS and
reserved ports and use `[{ "path": "/", "deny": 503 }]` for each route's locations.
Validate and apply before changing its services or static mounts. HTTPS returns
`503`, `Retry-After: 60` and `Cache-Control: no-store`; other owners keep their
routes. Retain the previous generation and maintenance owner revision for
`infra ingress restore`. Open traffic only after private readiness checks pass.
Restoring ingress changes routing, not application processes or data. Maintenance
persists across daemon restarts until an explicit publication or restoration.

## Console access and interactive SSH {#console-access-and-interactive-ssh}

`omnitron access` and `omnitron terminal` use the same services and policy as Console.

```bash
omnitron access show
omnitron access users
omnitron access create observer --role viewer --password-stdin
omnitron access role <id> operator --expect viewer
omnitron access revoke <id>
omnitron node ssh-key edge-1
omnitron node ssh edge-1
omnitron terminal list
omnitron terminal close <id>
```

See [Console access](./access.md) for password input, account pagination and atomic role changes. See [SSH workspace](./terminal.md) for independently verified host pins, session ownership and `Ctrl+]` disconnect.

| Command | Result |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Sign the reviewed enrollment on the offline commissioning host. Supply `--key-file` and `--output` to write the public signed enrollment. [Owner recovery](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Effective RPC permissions from the running daemon |
| `omnitron access users` | Safe account directory, with continuation cursor |
| `omnitron access create` | Create an account with a password read from a hidden prompt or stdin |
| `omnitron access role` | Compare-and-swap role change and session revocation |
| `omnitron access revoke` | Revoke an account's sessions |
| `omnitron node ssh-key` | Inspect or explicitly trust a host fingerprint |
| `omnitron node ssh` | Interactive shell through Xec |
| `omnitron terminal list` | List sessions owned by this caller |
| `omnitron terminal close` | Close an owned terminal |

## File workspace {#file-workspace}

`omnitron files` shares the audited Console file service. Commands include `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` and `upload-abort`. All support `--json`; checked mutations use an observed `--version`. For one directory, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` chooses an archive file or restored folder explicitly; `archive-formats --node <source> --to-node <destination>` probes the node pair. See [File workspace](./files.md) for flags, examples, ownership, limits and recovery.

Stack stop/status JSON includes a durable `stopOperation` with per-node confirmation.
A lost reply is unconfirmed, and CLI exits unsuccessfully until every required node
acknowledges the stop. See [confirmed stack stops](./projects.md#confirmed-stack-stops)
for retries, existing allocation bindings and upgrade prerequisites.

## See also {#see-also}

- [Architecture](./architecture.md) — what each component does
- [Daemon](./daemon.md) — what `up` / `down` actually do
- [Services reference](./services-reference.md) — the RPC surface every
  CLI command targets
- [Console](./console.md) — the GUI equivalent
