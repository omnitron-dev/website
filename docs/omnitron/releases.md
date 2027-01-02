---
id: "omnitron/releases"
slug: "/docs/omnitron/releases"
title: Releases and verification
description: Build from pinned project and runtime commits, verify artifacts, attest on a stack, and retain a recovery path.
---

# Releases and verification

`omnitron release` separates building an artifact from deploying it. A release
records the **project commit** and the **Omnitron commit** used to build its
applications. The build runs in clean clones and stores its gates, artifacts
and manifest.

## Local SDK development and registry deployments {#local-sdk-development-and-registry-deployments}

[Configure the registry](../getting-started/package-registry.md#project) for your workspace. Give the build runner a separate reader. Verify the pinned versions are available before creating a release.

Commit exact platform versions in your pnpm catalog and the resulting registry
lockfile. With a local framework checkout, `omnitron sdk init` prepares a small
pnpm hook for the consumer repository. Commit that hook and its updated lockfile.
Stop working-tree applications before switching their installed dependencies.
From the consumer workspace:

```sh
omnitron sdk dev /work/framework --stack dev
```

The command builds the selected packages and verifies their physical resolution
across workspace importers. A private profile under `.omnitron/dev-sdk` supplies
the local overrides and pnpm lock to normal installs, test commands and IDEs.
Keep the command running while editing the platform. It watches source changes,
waits for successful builds, then refreshes affected online applications whose
watch policy is enabled in the named local stack. A Vite frontend can serve the
selected packages' built modules through its normal HMR path. Omit `--stack`
to own application reload yourself. Use `--no-watch` to install the profile
separately. Resume with `omnitron sdk dev --stack dev`. The saved selection persists,
but the watcher is a foreground process: it stops when that command exits.

Changing the selection first retains the current dependency installation and
build outputs in `OMNITRON_DEV_CACHE`. This recovery copy is separate from
application database backups: it allows `sdk recover` to restore the exact
previous SDK bytes without a rebuild or another dependency resolution. Put the
cache on a development volume with enough space for the reported retained bytes.
An explicit one-shot rebuild or reviewed start also retains a recovery copy
when the selection is already active. A Turbo cache hit can still replace files
in the output directory.

For `node_modules` trees of `8 MiB` or more, dev and registry recovery snapshots
use **SDK recovery image format 1** — two private files (`data` as a sequential
stream and `index` recording per-page SHA-256 digests, file digests, modes,
timestamps, directories and symlinks). Restoring format-1 snapshots requires a
CLI that supports image format 1 (earlier directory snapshots remain readable).
`omnitron sdk dev --prepared` reads the live installation and recovery image
concurrently, `preflightRuntimeRegistrySdks` checks Git status upfront,
verifies up to three independent SDK roots concurrently
(`REGISTRY_PROJECT_CONCURRENCY = 3`) with cross-peer registration link rechecks
on every completion and before each new slot, shares deterministic parsed
archive evidence (`archiveScope`) across readers, and lets long directory walks
dynamically borrow idle worker threads at run boundaries (`>= 128` entries
remaining) as shorter checks finish.

From Omnitron 0.4.13, each SDK progress line names the next phase and
gives the duration of the completed phase alongside total elapsed time.
Inventory measures the selected files. Retention copies them and checks the
copies. Verification rechecks the original files and saves the recovery proof.
The reported MiB count covers dependencies and generated outputs.

File reads, input checks, receipt hashing, archive verification and independent
copies run with bounded concurrency (parallel sibling tree copies across shared
lanes, cancellable worker-thread hashing for nontrivial trees, and a shared file
descriptor budget during installed framework archive verification). Progress
lines report completed regular files, symbolic links and logical MiB at most
once every 2 seconds during `retain` and once at `verify` (covering logical
bytes including discarded cache candidates and cloned files, not physical disk
usage). The proof records content, modes and symbolic links in deterministic
order. If copying fails, all active writers finish before the private staging
directory is removed. Recovery refuses foreign edits or an interrupted write
whose ownership cannot be established. Stop source consumers before recovery; a
timeout is not proof that an old writer has stopped.

For an intentionally stopped working-tree stack, first confirm that its last
stop retained infrastructure. Obtain a fresh start review on that stopped
state, then give its digest to the SDK watcher:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
# Or wait for two distinct healthy observations of the same process generations:
omnitron stack start example dev --working-tree --infrastructure preserve --review <digest> --wait-healthy 120
```

The watcher builds the SDK and requests one start for that stop. The first
confirmed application generations establish the SDK receipts. If the reply is
lost, inspect the reported state before trying again. Applications that manage
their own HMR (`watch: false`) are reported separately. Add `--no-watch` for
a single reviewed start.

`omnitron --json sdk status` reports the active origin and verified import count.
Add `--explain` for an offline diagnostic comparing local registry metadata,
checkout revision/tree, lockfile/inputs, resolved SDK versions and
`previous.identity` (identifying older macOS receipts as
`device-changed-without-uuid` — new macOS receipts bind APFS volume UUID + inode
so remounts remain verifiable, and `verifyPreparedRegistryInputs` supports
migrating off older device-number receipts) without contacting the execution
owner (`admission: "not-checked"`).
Add `--stack dev` to check existing receipts against the owner's current
generations, including chains of accepted `local-sync` runtime updates verified
through the read-only `registrySdk` baseline recorded during reviewed local
runtime preparation (which resolves a linked `registeredPath` boundary to its
physical `root` and never mutates installation receipts or authorizes SDK
selection/recovery).
To confirm one fresh `preserve` launch (or a change limited to declared
`staticCheckoutFiles`) on an unchanged accepted registry SDK without touching
other stacks, run
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
(or `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`).
When a consumer checkout with an accepted `scopedReview` advances to a clean
commit, `xec update local-auto` can also verify an independently accepted
`stack-reattest` on the same owner via
`omnitron --json sdk status --project-dir <root> --stack <stack>` before
preparation and again before activation.
Consumer repository revisions in `sdk reattest` and SDK transitions accept full
lowercase Git object IDs in either **SHA-1 (40 hex)** or **SHA-256 (64 hex)**
matching `--show-object-format=storage` — abbreviated hashes and tags are
rejected, both checkouts in a transition or static review must use the same
consumer object format, and framework/runtime revisions (`--omni-commit`,
`--reader-commit`, `framework`) remain 40-character SHA-1.
When inspecting peer local projects that pin a different pnpm during
`sdk registry --prepare/--check/--review`, set `OMNITRON_SDK_INSPECTION_PNPM` to
an absolute pnpm executable path. On a **first** scoped registry transition
(`omnitron sdk registry --previous-registry-artifacts --stack <name>` with
`--prepare` or `--prepared --start-stopped` and no prior SDK launch receipt),
the planner can retain one exact committed `@omnitron-dev/prism@<semver>` patch
under `patches/<name>.patch` (regular Git blob `<= 1 MiB`, referenced by
`pnpm-workspace.yaml` and pinned by SHA-256 in the lockfile) for rollback after
strict in-memory verification of exact LF text replacements across up to 16
`dist/**/*.js` / `dist/**/*.d.ts` files (`<= 8 MiB` total); the verified patch
appears under `plan.before.rollbackPatch` (covered by the review digest), while
the candidate release must move to a different `@omnitron-dev/prism` version and
framework commit with **no** `@omnitron-dev/*` patches. See
[SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/SDK-REATTEST.md).
After stopping the applications that use the dev SDK, choose the command that matches the distribution in the project lockfile.

| Project distribution | Return from development | Verification |
| --- | --- | --- |
| npm packages | `omnitron sdk registry` | Installed versions and SHA-512 match the frozen registry lockfile. |
| Committed SDK archives | `omnitron sdk vendored` | Archive Git blobs, lockfile hashes, installed package files and transitive framework dependencies match. |

Set `omnitron.release.frameworkInput` in the root package manifest to `"registry"` or `"vendored"` to require that input for release builds. For a vendored release, supply the full framework revision with `--omni-commit` and the source repository for reproduction. The builder checks the archives before installing the project. Use `omnitron sdk recover` if a distribution switch was interrupted.

## Rebuilding an artifact {#rebuilding-an-artifact}

A targeted build resolves the same stack names as the daemon. It reads
`omnitron.stacks.json` from the registered directory in the clean checkout,
then applies declarations from the ecosystem file with precedence on name
collisions. Artifact selection, database migration programs and gateway
statics use that resolved map. An invalid stack file stops the build.

Register the directory containing the ecosystem configuration. The builder
clones the whole repository at the selected commit and reads this configuration
from its registered path. Starting there, it finds the nearest committed
`pnpm-lock.yaml` up to the repository root. That lockfile's directory owns
dependency installation, workspace builds and gates. A nested configuration can
share the monorepo lockfile. The manifest records its relative path in
`project.directory`.

Declare `@omnitron-dev/titan` as a runtime dependency of every bootstrap
application. During packaging, the builder resolves its public entry point
inside the installed application graph. A Titan dependency provided only by a
parent workspace fails this check before an archive is written.

Build from clean project and framework commits with the checked-in lockfiles and
their pinned package manager. Project commits across builds, workspace
resolution, test previews (`previewTests`), artifact inspection, recovery
qualification (`probeCommit`), remote placement and Console dialogs accept full
lowercase Git OIDs in either **SHA-1 (40 hex)** or **SHA-256 (64 hex)**
(`isGitOid` exported from `@omnitron-dev/omnitron/release-reading`), enforced
with `--no-replace-objects`, exact commit equality (so a 40-hex SHA-1 cannot
prefix-match a 64-hex SHA-256 commit), and matching object formats between
`projectCommit` and `testBase`; framework commits remain 40-character SHA-1. The build timestamp in a clean framework package is
the commit time; the release record records when the build actually ran. A source
export without Git metadata can supply `SOURCE_DATE_EPOCH` in whole Unix seconds
for the build stamp. CI compares the SHA-256 of two independently compiled and
packed archives and verifies that changing file contents or executable permission
changes the hash.

Equal archive hashes identify delivered bytes. They do not by themselves identify
a running process, or prove that native dependencies built for macOS will run on
Linux. Use the launch receipt and the destination's runtime when checking a stack.

### Choose build storage {#choose-build-storage}

The native builder, release catalog, artifact inspection and pruning use the
same `OMNITRON_RELEASES_DIR`. Without it, releases live in
`$OMNITRON_HOME/releases` (default: `~/.omnitron/releases`). Set this variable in
the environment of both the controller and CLI to put source checkouts,
installed build dependencies, logs and artifacts on a dedicated disk.

Create the directories on a mounted build disk first. For example:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

The release directory must be absolute and already exist. An unavailable disk
fails the operation; Omnitron does not create a replacement mount path or fall
back to the system disk. Temporary build outputs use a unique private directory
under the OS temporary root (`TMPDIR` on macOS/Linux, `TEMP`/`TMP` on Windows).
Each child receives that private directory; normal completion, failure and
cancellation remove it. Abrupt termination of the build process can leave
scratch data behind. Keep the temporary root short when tests create Unix
sockets. `--keep-source` retains source checkouts, but not temporary files.

Storage selection belongs to the host. Per-build environment overrides cannot
change these paths. Changing the directory does not migrate an existing catalog:
preserve its artifacts and registrations, and coordinate any relocation with
active builds and deployments. A running controller must receive the same
setting through its normal, reviewed activation.

### Qualify a separate working copy {#qualify-a-separate-working-copy}

Install dependencies in each checkout using the Node target and the pnpm version
pinned by the project. Keep `verifyDepsBeforeRun: error`. A symlink to another
checkout's entire `node_modules` also reuses that checkout's workspace state and
links; matching lockfiles alone do not make it this checkout's installation.
Share the package manager's [content-addressable store](https://pnpm.io/symlinked-node-modules-structure)
instead. On a fresh checkout, run the project's declared checks normally:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Use `--offline` for installation when the store already contains every required
package. A missing package is a failed prerequisite. Keep the lockfile, archive
integrity checks and allowed build scripts intact. Running an underlying test
binary directly can help diagnose a failure, but does not prove that the normal
package-manager entry point passed. Native dependencies must match the selected
Node, operating system and architecture.

Working-copy checks cover the files present during that run. For a release,
commit the intended source and use the existing builder. It creates fresh clones,
installs from the frozen lockfile and records the declared gates and artifacts.
For vendored framework archives, supply their full source revision and a local
repository containing it; the builder reproduces and verifies their bytes.
Reproduction executes the framework's declared `pnpm run build`, including any
auxiliary generation/declaration steps, with Turbo cache reads disabled. It does
not substitute a partial list of tasks. The result must match every committed
archive's SHA-512 before application installation or gates run.
A local Git repository is a supported source and does not require a push.

Current SDK package builds resolve the compiler from the workspace lockfile. For
a historical SDK, keep the build tools required by that revision on the isolated
builder’s `PATH`. If its build scripts call `npx`, include the npm CLI bundled
with the pinned Node.js distribution. Run the package’s declared build in the
same image, with the same `PATH` and network policy, before qualifying the full
release. The receipt for the full build identifies the resulting artifacts.

An isolated controller directory keeps qualification registrations and output out
of a running controller's registry. Create a fresh directory for the attempt,
leave its daemon stopped, and use the same directory for both commands:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Register the directory containing `omnitron.config.ts`, which can be nested in a
monorepo. Declare gates through `omnitron.release.gates` in the workspace's
`package.json` or its existing `scripts/gates.mjs` (which must be a regular Git
blob in the pinned commit), never both. Optional
`omnitron.release.gateTimeoutMinutes` maps declared `omnitron.release.gates`
names to whole-minute deadlines (`1..1440`, default `120` minutes, recorded in
each `GateOutcome.timeoutMs`). The builder verifies `package.json` gate names,
timeouts, `omnitronEsbuildRecovery` Git inputs and script bodies — and `scripts/gates.mjs` presence/type — against the
pinned Git commit after installation and before **every** gate script so
lifecycle hooks cannot alter gate policy post-checkout. With neither,
the manifest records `not-run`; an artifact is not evidence that tests passed.
`OMNITRON_HOME` isolates controller state, not test databases, application ports
or external services. Configure those separately for the project's checks.

### Keep package-manager resolution semantics {#keep-package-manager-resolution-semantics}

A checked release preserves the production dependency graph installed from its
frozen lockfile. Build reuse hashes the effective pnpm override rules, their
ordering and local override archive contents. Version-qualified files, aliases,
parent-specific selectors and dependency removals therefore participate in the
same build identity without being converted to another package manager's rules.
Changing archive bytes at the same path invalidates reuse; an identical checkout
at another temporary path does not. Local override archives must stay inside the
selected workspace and retain their verified bytes.

An npm-installable source bundle is a different output. Its supported override
forms are narrower. In particular, pnpm's `parent>child` targets an immediate
child, while an npm nested override also affects deeper descendants. Omnitron
refuses an unsupported conversion rather than broadening its effect.
Version-qualified local archives also require the checked release path:

```bash
omnitron release build <project>
```

This packages the verified installed graph for the selected target. It does not
relax source, lockfile, archive or runtime admission checks. See the native
[pnpm override semantics](https://pnpm.io/settings/dependency-resolution#overrides)
and [npm bundle override semantics](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Keep repository identity separate from credentials {#keep-repository-identity-separate-from-credentials}

Repository addresses become public build provenance in CLI, Console and exported
manifests. Use a Git credential helper or SSH agent for authentication. Release
builds reject remote URLs containing HTTP user information, passwords, query
parameters or fragments before cloning or recording those addresses. Ordinary
SSH usernames and local repository paths remain supported.

An existing unsafe or malformed manifest is reported as **invalid manifest**,
with a safe refusal reason; it is not presented as an unfinished build. The
catalog withholds its raw metadata, including embedded producer manifests.
Admission checks the same identities without changing their pinned bytes. Restore
a verified original manifest or create a new release with a credential-free
remote; editing a selected manifest invalidates its digest.

### Independent project operations {#independent-project-operations}

A project team can submit a controller build from the CLI or **Releases → Build** in Console. Both submit to the same Netron service. The returned job ID identifies the work across clients. Closing the client leaves the job under controller supervision.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Run `omnitron --json release preflight` to inspect installed tools, build slots and publication support. The Console build dialog reads the same capabilities and respects older controllers with one exclusive builder. Different projects can build simultaneously. A duplicate submission is refused with the existing job ID. Use that ID to follow or cancel the job. The controller starts up to two builds by default, or one on a single-CPU builder. Set `releaseBuildConcurrency` in the instance configuration to match CPU, memory, disk and test-service capacity. Further projects wait in submission order. Cancelling a queued job removes it before installation or execution. Each running job has its own source directory, logs, process groups and cancellation signal.

Queued and running jobs appear in the project's **Releases** view. The global workspace shows active jobs across projects. Operators can cancel one job. Viewers can inspect its progress. Environment overrides require administrator access. Job history retains environment names and omits their values. After a controller restart, a final manifest recovers the result. An incomplete job is identified as interrupted and is available for inspection. Use a new submission to retry it.

#### Deploy a qualified release {#deploy-a-qualified-release}

Build on a machine matching the execution target, including the Node executable, ABI and libc. The foreground `release build` entry point supports isolated CI builders without a working controller. A configured, shared S3-compatible release store carries qualified releases between a builder and a controller. The index is published after all bytes have arrived. Current writers address each payload by SHA-256 and commit a format 2 index using a conditional S3 PUT. Concurrent publishers with different builds under the same ID cannot overwrite the winning payload. Concurrent measurements of the same build merge against the current index. Readers verify each payload and the manifest before installing the release.

Upgrade the controllers that publish or pull from a shared store before enabling format 2 writes. Current readers also accept format 1. An unchanged legacy index stays in format 1. Updating its contents or issuing a repair publishes a verified format 2 snapshot. Already-installed applications use their local selection. The S3 endpoint must support conditional PUTs and strong ETags.

```bash
# On a controller running on the build target
omnitron --json release build example --for test --publish --detach
omnitron release job <job-id> --follow

# On the deployment controller
omnitron --json stack check-release example test <release-id>
omnitron --json stack prepare-release example test <release-id>
omnitron stack start example test --release <release-id>
omnitron stack progress example test
omnitron --json release status example
```

**Releases → Build a release** offers **Publish verified build to shared store** when the controller advertises a configured destination. Both clients submit the same job. Publication starts after all gates pass and the requested artifacts build. The final receipt includes the index SHA-256. If a controller loses the reply, inspect the job and use `release push <id>` to reconcile the completed build. An isolated builder can still run a foreground build and publish its checked directory with `release push` from a configured machine.

**Releases → Deploy** and the stack's release dialog accept a catalog selection or an exact release ID. The initial check is read-only. **Fetch and verify** transfers a missing release into the controller catalog and repeats target admission. Preparation also stages the installed archives for a local stack. Operators on different stacks requesting the same missing release share the download. An incomplete local directory stays intact for investigation. An explicit `stack start --release` can fetch from the configured store itself. Automatic resumption uses the installed selection.

During a start, the interactive CLI and Console display changing node and application observations for the selected project, stack and release. The dialog can open the stack while execution continues. A completed transfer or an unavailable progress feed does not settle the start. After deployment, inspect launch receipts and application readiness. Rollback uses the previous verified release through the same admission and start operations. Check database compatibility and retain a stack-specific recovery point when a migration changes persisted data.

Build slots and deployment leases protect different resources. On disjoint nodes, projects deploy independently. Immutable deployments wait up to five minutes for an identified writer on a shared node. Set `settings.deploymentLeaseWaitSeconds` from 0 to 1800 in the stack declaration. Zero reports contention immediately. `stack progress` and the Console deployment view show the occupied node and the stack holding it. Other acquired nodes are released while waiting. A new admission check precedes the first mutation after contention. An unresolved remote command requires inspection. All target nodes must be reachable to acquire their leases for an immutable deployment.

The control-plane design describes the ownership boundaries and failure scenarios for shared hosts. [Multi-project deployment audit and design](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Inspect migration provenance {#inspect-migration-provenance}

An application artifact records its owning Git package in
`artifacts[].packageSource`. The `migrations` map identifies tracked migration
files; `migrationPrograms` identifies the explicitly declared entry modules,
including registries whose filenames do not contain `migrations`.

Each declared entry records the source path, Git blob and SHA-256, plus the
compiled path and SHA-256 from the actual packed closure. The builder uses the
same database ownership and stack overrides as deployment. With `--for <stack>`,
it records that stack's declarations. Without a selected stack, it combines the
configured stacks and refuses conflicting bindings. It verifies physical files
and committed source bytes without evaluating application or migration code.

Program provenance does not prove which migrations ran in a database, nor does
it inventory every imported source file. A registry can change when adding a
migration; its fingerprint is separate from the immutable migration-file map.
The shared Kysera runner remains responsible for comparing applied migration
bodies with database history. Imported applications retain the producer's
records. Missing records in an older artifact mean **unknown**, and an empty
migration-file map does not prove the absence of migration programs.

### Inspect an archive without running it {#inspect-an-archive-without-running-it}

Use the public `@omnitron-dev/omnitron/release-archive` entry point when tooling
needs to inspect compiled modules, native binaries or static assets offline:

```ts
import { inspectReleaseArtifact } from '@omnitron-dev/omnitron/release-archive';

const inspected = await inspectReleaseArtifact(releaseId, 'api', {
  files: [
    { path: 'dist/native/service' },
    { path: 'dist/native/asset.json', includeContents: true },
  ],
});
if (inspected.manifestSha256 !== trustedManifestSha256) {
  throw new Error('Release differs from the trusted selection');
}
```

Obtain `trustedManifestSha256` from the reviewed release selection, independently
of the inspected store. The result includes the consumer artifact, its original
producer and target, verified closure, and each requested file's size and SHA-256.
The default store can be overridden with `releasesRoot`.

Inspection reuses release loading, bounded extraction and complete closure
verification. It accepts a target different from the inspection machine and
never imports application code, starts an owner or records an installation.
Requested files must be physical regular members. Hashing is streamed;
`includeContents` opts into at most 4 MiB per file and 16 MiB per request.
There may be up to 64 requested files, in addition to the launch entry. Private
scratch copies are removed on success and failure. The existing full-tree
verifier's resource limits still apply.

This proves integrity against the trusted manifest, not deployment permission,
passed release gates, application behavior or migration safety. A legacy archive
without a recorded compiled launch, closure or target is refused. The shared
loader verifies all archives in the selected release, so an absent or corrupt
sibling artifact also refuses inspection.

### Match the execution target {#match-the-execution-target}

A checked application archive contains its compiled code, production dependencies,
installed optional packages and resolved peers. Build it with the target operating
system, architecture, Node binary and libc. `omnitron release show <release>` and
**Releases → Built with** display the target. Older manifests display *Target not
recorded*. The JSON output also includes the Node executable digest.

The application owns its complete SDK and bootstrap adapter. Local and remote
installation preserve the same archived dependency graph: package bytes, peers,
optional dependencies and module identities remain those admitted by the build.
An independently updated owner supplies process supervision and the exact Node
executable; it does not replace the application's Titan or Omnitron packages.
The application SDK commit and owner commit are separate identities and may differ.

Both paths use the same bounded archive extraction and closure verification.
Before execution, they verify the archive digest and size, compiled launch entry,
private package graph, complete payload, target and allowed Node options. Checked
delivery runs offline, without installing dependencies or rebinding the graph.
A mismatch refuses the operation with its cause; rebuild for the required target
or repair the declared input instead of modifying an installed archive.

Remote admission and checked delivery use the same authenticated native owner
probe. It verifies the registered supervisor, live process, sealed runtime and
private Netron resident execution protocol 1. The probe measures the target with
the owner's actual Node executable, independently of the controller and SSH
login shell. Admission compares platform, architecture, Node version, native ABI,
executable SHA-256 and libc against each artifact's producer. A matching framework
commit cannot substitute for this evidence; different framework commits are valid.

The receiving backend supplies the extractor from its attested runtime; the
owner supplies the execution binding. Owner ID, PID and controller epoch are
checked before delivery, registration and start.
An unknown protocol, coupled daemon or changed grant refuses the operation.
These checks preserve the existing role and recipient-fencing requirements;
they are not a transaction across nodes. An older owner can run its application's
own compatible SDK without claiming newer launch-receipt capabilities.

The optional `NODE_OPTIONS=--max-old-space-size=<MiB>` setting must match the
value recorded in the archive. Additional module paths, loaders and preloads cannot
be attested. Release bootstrap verification inspects Git trees in bounded
batches, frozen application verification computes `treeSha256` in a single pass
(and classic launches skip redundant pre-introspection verification), and after
start the owner verifies the application entry point, runtime and installed file
tree. The launch receipt lets CLI and Console distinguish delivery history from
the release a process is actually running.

### Interpret a remote start after a lost reply {#remote-start-evidence}

An interrupted connection leaves two separate questions. Did the receiving node start the application? Can the controller confirm which release is running? Check the receiver’s launch receipt, the online application count and application health before repeating a start.

The controller can read the receiver’s scoped diagnostic after an SSH reply is lost. It distinguishes a pending result, a timeout, a lost daemon connection and a changed configuration. A partial start can include the number of online applications. Raw CLI output stays on the receiving node.

Provisioning can wait up to two minutes when the only unfinished checks are the first Docker health probes. It checks the same container identities and the complete provisioning result before application installation.

### Pin a local stack {#pin-a-local-stack}

A local stack can keep its application code separate from the developer checkout.
Its selected release identifies the archive and manifest used for future starts.
The registered project's configuration still supplies its working directories,
environment, data locations and infrastructure. A stack that has never selected
a release continues to start from its working tree.

Admission compares the configuration's source inputs with the release commit.
Relative imports may reach sibling configurations or shared files anywhere in the
same repository; those files and shipped configuration directories participate
in the check. A used symbolic link and its resolved target both participate:
changing only the link cannot silently select another configuration with identical
current bytes. Every used link must be tracked, including links in directory paths;
its resolved target must stay inside the same repository and cannot be an ignored
source input. The same rules cover links used by shipped configuration files.
Untracked or escaping links, ignored targets, imported code outside the repository,
and source inside a Git submodule without its own verified binding refuse admission.

An input-inventory error stops preparation; it does not silently reduce the set of
checked files. Ordinary ignored runtime files, such as machine-local secrets read
explicitly by configuration, remain runtime inputs whose bytes are not verified
against the release commit. This exception does not make ignored imported code or
a used symlink's ignored target admissible. A source receipt does not attest every
external file or service that trusted configuration code can read.

1. Build the project release for the local execution target. Each application
   needs a packaged entry and a complete production dependency graph. Bootstrap
   apps must resolve their own compatible Titan and Omnitron adapter. By default
   the packed bootstrap is `dist/bootstrap.js`. Set the app's `releaseEntry`
   to select a different compiled JavaScript file inside its package.
2. Run `omnitron --json stack prepare-release <project> <stack> <release>`.
   Preparation verifies the archives and stages them in a private directory.
   It can run while the stack serves traffic. A successful preparation can
   report `prepared: true`, `ok: false`, `state: "requires-stop"`. The files
   are ready, but active applications still use the previous code.
   For an independently owned local stack, `declarations: "refresh-required"`
   means the controller needs declarations from this specific candidate before
   it can review preservation. An administrator runs
   `omnitron topology refresh <project> <stack> --release <release>` while the
   current deployment serves. Inspect any per-application capture failures.
   Check admission again and run `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run` to review actual resources before
   scheduling the stop. A placement that requires a stop still reports that state.
3. Record the current selection from `omnitron --json stack status <project> <stack>`
   and agree on an application maintenance window. To keep databases and other
   stack containers running, review
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, then
   execute the same mode with `--review <digest>`. This stops the applications,
   disables automatic resume and preserves infrastructure ownership and the
   selected release. Confirm every stop receipt before proceeding. Omit
   `--keep-infrastructure` only when the reviewed plan includes container removal.
   Keep the previous release or working tree available for recovery.
4. Run `omnitron stack start <project> <stack> --release <release>`. Verify
   application readiness and source-specific health checks. A plain subsequent
   start, including controller recovery, selects the same manifest. Project
   reloads preserve the physical release entry.

The controller stores the selected ID and manifest SHA-256 in SQLite. The owner
keeps the applications fenced while their definitions change. If the owner loses
an acknowledgement during the switch, inspect the stack before issuing an explicit
start to finish the operation. Changed or missing release contents block launch.

Before testing controller crash recovery, check that
`execution.recovery.status` is `ready` for the new generation. Stopping or
starting an application invalidates the previous certificate. A crash before
the next certificate leaves the resident owner serving its applications and
the supervisor waiting for reconciliation. See [Recovery after a backend
crash](./backend-handoff.md#recovery-after-a-backend-crash).

To roll back, confirm the affected applications have stopped and run the same
start command with the previous release ID. If the original source was the
working tree, use `omnitron stack start <project> <stack> --working-tree`.
The choice affects later restarts. Database migrations, external writes and
events that arrived during downtime need their own compatibility and recovery
plan. A code rollback does not restore that data.

A local pin requires a connected independent execution owner on macOS or Linux
and the Node executable digest recorded at build time. An allocation owned by another controller
takes its release from that controller. A local gateway serving a mutable
working-tree static directory cannot use this release selection. An application
relying on a script or symlink outside the archive must package that dependency
before it can be pinned.

### Changing a local stack's applications {#changing-a-local-stacks-applications}

Use the same release preparation, reviewed stop and explicit start when a local
stack adds or removes applications. An unpinned development stack uses the same
owner contract with its registered configuration. The owner must advertise
`stoppedStackReconciliation@1`. CLI `stack prepare-release` and Console's release
admission show which retained registrations will be retired. An older owner
reports the required owner upgrade before the selected release changes.

1. Keep the previous configuration, release and data recovery plan. Prepare the
   new configuration and release, including complete producer archives for any
   imported applications. A shared worker's script hash alone does not pin the
   SDK it imports.
2. Review and complete a stop of the **entire old stack**. Its retained inventory
   includes applications already removed from the target configuration. Use
   `--keep-infrastructure` when its databases and other containers must remain.
3. Start the new release explicitly. The owner verifies the exact stopped
   generations, disposes obsolete source watches, updates retained definitions
   and retires registrations outside the target graph. It then admits the normal
   dependency-ordered startup. Logs, artifacts and infrastructure are preserved.
4. Verify each application's observed release and health. After a controller
   interruption, inspect the actual owner state and explicitly retry the selected
   start. Cold recovery reads the same SQLite selection. Boot and automatic resume
   never remove retained applications on their own.

For rollback, stop the current stack, restore the previous configuration and
explicitly select its previous release. Previously retired registrations are
created from those original sealed artifacts. A stale plan, unconfirmed process
exit, unfinished operation or failed durable write blocks the transition; it is
not treated as a successful removal.

For reversible single-application expansions on a recipient advertising
`stoppedStackReconciliation`, `omnitron stack check-release` and
`omnitron stack start` accept `--infrastructure preserve --add-application <name>`
(for one independent app with no startup dependencies or migrations) and
`--return-expansion <digest>` (with `--deployment-review`) to return cleanly.

A separate development stack can then provide HMR while a shared-services stack
keeps its sealed producer graph. Splitting an existing mixed stack still requires
one reviewed stop of all applications belonging to that old stack. This does not
provide persistent public per-application stop or source selection, and does not
make a whole-stack switch safe without reviewing the shared services it affects.

### Development mode and a selected release {#development-mode-and-a-selected-release}

A local stack can run either its registered working tree or a selected release.
A local host, a project checkout used as `cwd`, and `watch: true` do not imply
that the running code comes from that checkout. Inspect each application's
observed release identity and entry point. A packaged static web server does not
run Vite or provide HMR; editing the checkout cannot update that server.

The current persistent selection applies to the **whole stack**.
`stack start --working-tree` changes later launches for all its applications and
requires a reviewed stop of that stack. `project reread` preserves a selected
release. There is currently no durable per-application switch between working-tree
and release code. Do not replace an installed payload or redefine an owner entry
privately to simulate one: that bypasses selection and can be lost on recovery.

A reliable per-application transition requires the same persisted source selection
in startup, reread and diagnostics, together with an owner transition scoped to the
selected applications. It must preserve other process identities, survive a
controller interruption and retain the previous source for rollback. Until that
contract is implemented and qualified, a stack containing shared scientific or
production services must not be switched to development mode as a frontend fix.

### Use an application from another project {#use-an-application-from-another-project}

A consumer can pin one application from an independently built producer release.
The producer release must already exist in the controller release store. Obtain
its ID and exact `manifestSha256` with `omnitron --json release show <release-id>`;
Console shows the same digest under **Releases → Built with → Manifest SHA-256**.
Record both values in the consumer configuration:

```ts
{
  name: 'collector',
  releaseFrom: {
    release: producerReleaseId,
    manifestSha256: producerManifestSha256,
    app: 'feed',
  },
  env: { CAPTURE_MODE: 'continuous' },
}
```

Build the consumer through the ordinary `omnitron release build` command. It
checks the producer gates, archive size and digest, frozen entry, package source
and execution target. An old archive without those records cannot be imported.
A consumer alias changes the application name in its stack; it does not rebuild
the archive or replace the producer's SDK. The consumer carries the exact producer
manifest bytes and its archive, so it remains self-contained if the standalone
producer release is later removed from the store. Nested imports preserve every
producer reference and its independent gate results.

In **Releases → Artifacts**, expand an application's source to see its producer
repository and commit, SDK commit, target and manifest chain. CLI text and JSON
show the same per-application origin. The consumer's top-level source fields
still describe its own build. These are recorded build inputs; current launch
observations remain in **Deployment state**.

Imported applications currently use verified **local** release installation.
Prepare and select the consumer release as described above. The producer's Node
executable, ABI and platform must match the local execution owner, and its own
adapter and dependencies must remain inside the archive. Its default working
directory is the installed package. An explicit `cwd` can name external mutable
data, but must not reintroduce runtime code or dependencies from a development
checkout. A `releaseFrom` entry cannot also override `bootstrap`, `script`,
`releaseEntry`, `releaseRoot` or enable a watcher.

Preparation verifies code without executing the producer bootstrap. Prerequisite
and topology details remain unknown until its declaration is available through
the normal application lifecycle; an unresolved import is reported explicitly.
When replacing a selected release, migration checks compare the actual producer
package and its existing migration files. Missing previous provenance or changed
applied migrations block the update.

Remote deployment of an imported application is refused before provisioning or
registration changes. It needs producer-captured deployment declarations and a
compatible remote owner; a local import does not grant those capabilities.
Older local owners may run the verified package while reporting no launch
receipt. The selected release and inspected files remain useful evidence, but
neither is presented as a confirmed current process identity.

### Mount a release artifact in a local Docker service {#mount-a-release-artifact-in-a-local-docker-service}

Use `infrastructure.artifactVolumes` when a service such as a gateway needs
files shipped in an application artifact. For example, a gateway can serve the
`dist/public` directory of a pinned application named `web`:

```ts
infrastructure: {
  services: {
    gateway: { ports: {}, env: {}, docker: { image: gatewayImage } },
  },
  artifactVolumes: {
    website: { service: 'gateway', app: 'web', directory: 'dist/public', target: '/srv/site' },
  },
}
```

Declare `web` in `apps`. Set `enabled: false` when the gateway serves its
files and the stack should start no web process. The release builder includes
the referenced artifact, checks the mount declaration and records any declared
migration programs. Building the first consumer release requires no running
stack or existing consumer installation.

Before starting the stack, prepare and select the consumer release. Omnitron
verifies the installed payload and mounts its directory read-only at `target`.
Stack diagnosis in CLI and Console names the application, service and target
still awaiting selection. Topology can show the declared service before its
artifact is installed.

### Read the executing application's origin {#read-the-executing-applications-origin}

A packaged application can use the public `@omnitron-dev/omnitron/runtime` entry
point to associate its durable output with the bytes admitted for its launch.
The normal Omnitron bootstrap supplies `RUNTIME_CONTEXT` through Titan dependency
injection before eager providers initialize. This does not add a dependency on
Omnitron to Titan itself.

`InstalledRuntimeContext` has two explicit states:

| State | Meaning | Application behavior |
| --- | --- | --- |
| `verified` | The compiled entry, installed payload, SDK binding, Node executable and allowed options match the private installation receipt. | Record the producer and consumer identity with new output. |
| `unavailable` | Development or a legacy installation has no compatible origin contract. | Report unknown provenance or refuse an operation that requires it. |

Malformed metadata, a changed payload or a mismatched runtime throws
`RuntimeOriginVerificationError`. These failures never become an unavailable
context. Verified bootstrap children must load compiled modules from the same
checked installation. Working-tree development retains its ordinary loading path.

The verified context contains `producer` (`ArtifactIdentity`), `consumer`, `entry`,
`payloadSha256`, `executableSha256` and `observedAt`. Imported artifacts retain the
original producer's release, manifest, archive, project commit and SDK commit.
The consumer records the selected release and application alias separately.
Local preparation and remote receipt generation use the same origin mapping.
When a compatible owner verifies a consumer binding, CLI and Console group its
applications under that selected release and retain each original producer in the
expanded evidence. Different producers within one consumer release are therefore
not mistaken for conflicting deployments. Missing or malformed consumer evidence
never becomes a confirmed selection; legacy launch receipts retain their original
meaning.
Remote imports remain subject to the deployment restrictions described above.

`ownerAttestation` is explicitly `null`: startup payload verification is not a
process-owner launch receipt or continuous verification of running memory. An
older owner may execute the application while its launch identity remains
unreported. The application SDK cannot add unsupported owner capabilities.

For a standalone compiled script, call `verifyInstalledRuntime(new URL(import.meta.url))`
before starting work. This verifies the actual script entry; environment variables,
a source checkout's Git HEAD and a package version are not substitutes.
Browser DTOs can use `ArtifactIdentity`, `assertArtifactIdentity` and
`parseArtifactIdentity` from `@omnitron-dev/omnitron/runtime/identity` without
importing filesystem or process APIs. Parsing validates the six identity fields;
it does not admit an artifact or prove that a caller supplied truthful metadata.

For a data collector, commit an ingestion session with this context before opening
an external stream, and preserve that session identity through downstream processing.
Do not relabel historical rows or another producer's messages with the current
aggregator's runtime. Keep absent historical evidence explicit.

### Package a project-specific release {#package-a-project-specific-release}

Use the headless `@omnitron-dev/omnitron/release-archive` entry point when a
project adds its own signed manifest or native artifacts. Populate a fresh staging
directory with approved files, then generate the hashes before adding your manifest.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` rejects symlinks. The archive writer also supports internal
relative links for dependency graphs, sorts entries, preserves executable bits
and removes filesystem timestamps. Exclusive creation protects an existing release
when two builders finish at the same time.

## Build and inspect {#build-and-inspect}

Register the project and commit its `pnpm-lock.yaml`. The selected project
commit determines how the controller obtains the framework.

- **Package registry.** Declare `@omnitron-dev/omnitron` in a workspace importer.
  The controller resolves the project's registry configuration, checks the original
  archives against the lockfile's SHA-512 digests, verifies their common source
  commit and checks installed package files. A sibling Omnitron checkout is
  unnecessary. Archives must contain a full `gitHead`; older packages without
  that evidence cannot establish their framework commit. Registry credentials
  belong to the package manager configuration, not the release manifest.
- **Committed framework archives.** A workspace may pin local framework tarballs
  in Git. Supply the exact source commit with `--omni-commit <sha>`.
  The release builder independently builds that commit from the selected source,
  compares package contents with the archives, checks their lockfile SHA-512
  digests and verifies the installed package files. No hosting provider or branch
  name is mandatory. A manifest written by the consuming project cannot establish
  package origin by itself.
- **Linked checkout.** For framework development, point workspace links at a
  single Omnitron checkout. The controller builds the linked packages from its
  clean clone. Mixing linked and registry framework packages fails the build.

### Read the build result {#read-the-build-result}

A retained manifest means packaging finished; it does not mean the release passed
its checks. CLI and Console interpret the same recorded gate and artifact outcomes.
`release build` exits **0** only when every recorded check passed and no artifact
failed, **1** for a failed check or artifact, and **2** when checks are absent or
unfinished (including `--skip-gates`, timeouts and killed checks). A failure takes
precedence over unfinished checks. Signals and earlier build exceptions retain
their ordinary nonzero exit codes.

Console marks an unsuccessful build as failed, displays the specific gate or
artifact reason, and retains its release ID, manifest, logs and individual results
for diagnosis. Successful build checks do not authorize deployment: destination,
source, runtime, role and lifecycle admission still run when selecting the release.

### Choose an SDK source {#choose-an-sdk-source}

Repository location and trust are separate concerns. Omnitron uses Git rather
than a hosting provider's API to inspect source history. GitHub, GitLab, private
servers, mirrors and local repositories use the same contract. The official
package's repository is a default supplied by its metadata, not a platform
requirement.

Keep project defaults beside its existing release gates in the workspace
`package.json`:

```json
{
  "omnitron": {
    "framework": {
      "repository": "ssh://git@forge.example/platform/omni.git",
      "ref": "refs/heads/stable"
    },
    "release": {
      "gates": ["typecheck", "test"]
    }
  }
}
```

`repository` selects the actual SDK source. `ref` is optional: a full
`refs/heads/...` requires the exact commit to belong to that branch; a full
`refs/tags/...` requires it to match that tag. Omitting it does not imply `main`.
Configuration is read from the selected project commit. Selection follows one
order: a build override, committed `omnitron.framework`, then the locked
framework package's repository metadata. Legacy packages without repository
metadata use the builder package's declared repository. Linked development uses
its linked checkout unless an explicit source is selected. Invalid explicit
configuration fails instead of silently selecting another source.

A deliberate per-build override replaces that selection:

Through Console or RPC, selecting another SDK repository or supplying any
nonempty environment override requires a current administrator session and a
durable audit intent before the build starts. Source scripts and environment
settings for Git, package managers or interpreters can execute code as the
controller's OS user. The audit records environment variable names, never their
values. An empty environment object does not constitute an override.
Operators can still build registered projects using committed source settings
and the existing controller environment. The local CLI operates with the invoking
OS user's existing access; environment validation still applies.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Integrations and browser forms can validate the same request with the pure
`parseFrameworkSource` function from `@omnitron-dev/omnitron/release-source`.
It returns the `FrameworkSource` contract and rejects unknown fields, ambiguous
refs and credentials; it does not fetch code or grant permission to build.

The Console build dialog exposes the same options under **SDK source**. Ordinary
builds need no extra fields. CLI and Console report the selected repository, ref
and exact commit in build progress. Overrides are recorded with the build request, and
the resulting manifest retains the resolved repository, exact commit and any
required ref. Console disables overrides without current administrator access or
when an older controller does not report support; those controllers retain their
previous source-selection behavior.
Credentials must stay in Git's SSH agent or credential helper; URLs containing
passwords or HTTP tokens are rejected before logging the request.

Registry downloads use pnpm's own configuration, authentication and HTTP client.
The clean selected workspace supplies `pnpm-workspace.yaml` and `.npmrc`; user
configuration supplies credentials, including user-only `tokenHelper` commands.
Scope registries, TLS and proxy options follow the same precedence as the frozen
install. Download verification never executes package lifecycle or `.pnpmfile`
hooks. Original compressed bytes must match the committed SHA-512 before their
contents can establish package identity.

Run the controller in an ordinary environment without Git repository/object
redirects such as `GIT_DIR` or `GIT_OBJECT_DIRECTORY`. Source verification refuses
these overrides because they can change which repository is inspected. The
release executor inherits ambient environment keys. An internal registry request
that requires removing a key is refused before starting a worker; a partial
environment is not treated as an isolated process environment. Git credential
helpers and SSH configuration remain available.

### Build from local sources {#build-from-local-sources}

The registered project's local Git checkout supplies its selected commit; a
reachable project hosting service is not required to clone those local inputs.
Use a local SDK repository explicitly when its commit is available only on the
build machine:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

The builder still creates clean clones, performs the frozen install and declared
gates, and verifies archive contents. Prepared dependencies or an accessible
registry are required; choosing local Git does not make missing packages available.
For a fully offline build, prepare those dependencies and any gate fixtures first.

Source publication is a separate, build-time observation. A local repository
can be a valid build input without being remotely published. A network failure
or unavailable ancestry is **unverified**, not evidence that a commit is
unpublished. Cached remote-tracking branches alone do not establish publication.
The stack's `release.requireOnRemote` policy decides whether confirmed remote
publication is required for deployment. When omitted or `false`, publication is
not a prerequisite; a release must still satisfy every other requirement.
An explicit `true` remains enforced, including for imported producers. Source
overrides do not skip gates, checksum checks or that policy. These states never indicate where an application
is running. Offline use also requires that the selected sources, dependencies
and declared gates are available in that environment.

In Console, **Releases → Built with** and the CLI command `omnitron release show`
identify the framework source and package count. Use `--json` on the CLI to
inspect the recorded npm versions and integrity digests. On a remote stack, a
registry release requires a verified execution owner and compatible Node target.
Its application SDK remains the exact packed graph identified by the producer;
it does not have to share the owner's SDK commit. A backend upgrade alone can
leave an older owner in charge of the applications.

Release admission obtains native evidence through the same registered SSH
credentials, host verification and private Netron endpoint as installation. It
does not infer compatibility from the public daemon version or demand that an
application use the controller's SDK. The current remote managed-owner probe
supports Linux systemd installations; local installation verifies its resident
owner and native executable on the local host. A changed owner or controller
grant invalidates the proof. An unavailable owner, incomplete target or coupled
daemon produces a refusal before any migration or application restart. Repair
the stated condition and repeat the release check; changing a build stamp does
not establish compatibility.

Pin `--project-commit` to reproduce a build. For linked sources,
`--omni-commit` selects a revision. For registry packages it checks the exact
commit already pinned by their archives.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` includes the static bundle for that stack's gateway environment.
The deployment retains the build directories mounted by running and stopped
gateways, including older gateways that mount a build directly. A missing
`current-<project>-<stack>` link does not identify another build: the original
mount remains protected from retention cleanup. Existing browser tabs keep
access to their content-hashed assets when a newer build is published.

`--keep-source` retains the build clones after success. `--skip-gates` records
the gates as not run; it does not produce a verified release suitable for a
stack that requires those gates.

To run the workspace's existing checks as release gates, declare their script
names in the workspace `package.json`. For example, set
`"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`
when both scripts exist. Each runs through `pnpm run` in order with a per-gate
deadline (`1..1440` whole minutes; unlisted gates default to `120` minutes and
each `GateOutcome` records `timeoutMs`). Unknown gate names or out-of-range
timeouts fail both preview and build, and the builder re-verifies the Git-pinned
gate policy and script bodies before every gate. A failed or interrupted script
leaves each later gate marked `not-run`. Use one gate definition per workspace.
A project that supplies both this list (or `gateTimeoutMinutes`) and
`scripts/gates.mjs` fails validation.

Read the gate results and artifact list before deployment. The manifest
describes what was built; the daemon's audit trail describes which release
a stack took.

## Understand what is built and what is running {#understand-what-is-built-and-what-is-running}

A project owns multiple stacks. A release is a stored build that can be deployed
to several stacks; building or downloading it does not start any applications.
Keep these observations separate:

| Evidence | What it establishes |
| --- | --- |
| Release manifest | Source commits, build gates and packaged artifacts |
| Current stack inventory | Observed process state, application counts and node reachability |
| Last recorded deployment | The latest `stack.start` audit record for that stack |
| Attestation | What probes measured, on which stack and at what time |
| Git publication snapshot | The recorded source-publication result at build time; new builds query the declared origin |

In Console, select the project and open **Releases**. **Deployment state** lists
its stacks, placement, running/configured application counts and last recorded
deployment. The same view appears on release and stack details. Stack and release
links connect these views. The artifact list counts storage on the controller,
within the selected project filter. It is not a count of active deployments.
**High host load** records a build host's five-minute load average above its CPU
core count when checks finished; gate results remain separate.

For example, `dev: stopped, Apps 0/6` and `test: running, Apps 6/6` describe two
configured stacks with only the remote stack running. A historical release beside
`test` does not prove those processes still use that build after later updates.
Updated owners report verified launch receipts: the release ID, original manifest
SHA-256, artifact SHA-256, launch ID and verification time travel with each process
observation. Console shows **Launch release verified** only when every observed
running application has complete, consistent launch evidence. Missing peers,
legacy owners, conflicting manifests and mixed releases remain explicit. A receipt
identifies the artifact admitted at launch; it does not continuously inspect code
already loaded into memory. Never infer launch identity from the last audit record,
a directory name or a build-cache marker. An unreachable node or failed inventory
request remains unknown, not stopped or empty. Launch receipts trust the node,
its process owner and local filesystem; they are not signed remote attestations
against a compromised host or another process with the same OS-user privileges.

The owner also reports the application's current `generation`, independently of
its receipt's `launchId`. The shared reader requires these to match when the
owner supplies a generation. This covers thread workers, process pools and
worker-only applications that have no single main PID; `pid: null` does not mean
such an application stopped. A child replacement invalidates the current receipt.
For installed applications, automatic replacement repeats the original executable
and loader-environment verification before spawning. Once membership settles, the
owner checks the installed release again and confirms only the exact, live
supervisor children and pool workers observed throughout that check. A changed
file, failed admission, missing worker or concurrent stop keeps the reason
explicitly **unreported**. Normal worker recycling can therefore regain a verified
receipt without restarting the whole application. A partially completed resize
can confirm the actual members; readiness and the requested worker count remain
separate observations.

A stale or malformed generation cannot be rescued by a positive PID. Older
owners without a generation retain their PID-based reading; applications without
a main PID remain **unreported** until an updated owner can observe their launch.
A backend update alone cannot invent this missing evidence. For distributed
stacks, each physical replica carries its own generation and receipt; an aggregate
row never substitutes for an unavailable replica.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

This read-only command uses the same model as Console. Exit `0` means the available
observations resolve the report; `2` means incomplete evidence, including an
unreported current release or unavailable history/inventory; `1` means command
failure. JSON separates `inventory`, `history` and per-stack `runningRelease`.
The older `list` and `show` JSON retain `deployedOn` for compatibility and identify
its meaning with `deploymentEvidence: "audit-history"`.

When launch evidence is missing or an installation may have changed, use **Inspect
installed files** on the stack's Deployment state row, or `--inspect-installed` in
the CLI. This is an explicit, read-only operation available to viewers; it never
runs during status polling and never restarts applications. The node binds its
read to fresh owner observations of the process, start time and entry point,
then hashes retained archives and the current bootstrap. The controller matches
archive SHA-256 **and byte count** against every matching project manifest.

The result separates a retained base release from installed modifications. A
changed bootstrap or different reported framework build is **modified**. Reused
artifacts can match several releases: all candidates remain visible as ambiguous.
On frozen installations, `InstalledArtifactObservation` may also carry up to two
`retentionPins` (`{ releaseId, manifestSha256 }` from the private v2 receipt,
cleared on `changed-during-inspection`) as positive retention hints only — never
proof of loaded code and never permission to delete unpinned releases.
A matching bootstrap is only a partial installation check; other files and loaded
memory have not been proven. Disk observations never create launch receipts.
Missing archives, unsupported node backends, unavailable build stamps, catalog
errors and changes during inspection remain explicit, rather than becoming a
false match. JSON adds a separate `installed` collection without changing
`runningRelease`; modifications, ambiguity or incomplete inspection also exit `2`.

Inspection is bounded: one scan per node, at most 32 application handles, eight
archives per installation, 512 MiB per archive and 2 GiB of archive input per node.
Archive subprocesses have ten-second deadlines and bounded output; the node's
disk work has a 45-second deadline. A stack inspects at most 16 nodes with four
concurrent requests and reports any nodes excluded by the time budget. Larger
installations or missing sources require a separate integrity investigation. No
file paths, environment variables or archive contents are accepted from the viewer.

The neutral **History: test** label means a recorded deployment. **Git:
publication recorded** means the manifest recorded a positive source-publication
result. **Git: unpublished source** means it recorded a negative result, including
an explicitly local source. **Git: unverified** means the builder could not
establish publication. These labels describe source evidence, not execution on
localhost, artifact-store upload status or the current availability of a Git server.

New builds query the declared origin's current branches and tags. Cached remote
refs alone cannot establish publication. Older manifests retain the weaker
remote-tracking observation made by their builder; upgrading Console does not
strengthen or rewrite those receipts. Rebuild to obtain the new observation.
The existing `requireOnRemote` stack policy continues to evaluate the recorded
result so that an upgrade does not silently invalidate pinned releases or rollback.

Imported configurations retain their runtime namespace. Deployment status joins
that namespace to the canonical project/stack and chooses the newest record.
Conflicting records or invalid timestamps remain explicit uncertainty; no extra
project registration is needed.

The browser-safe `@omnitron-dev/omnitron/release-reading` entry point exports
`isGitOid`, `readReleaseDeploymentState`, `stackDeploymentHistory` and
`readSourcePublication` for other clients. It composes the existing stack and
audit APIs without provisioning, starting, stopping or deploying anything;
`preparationFromRun` and `deploymentConfirmed` reject issuer or deployment runs
whose steps report `remoteOutcome === 'unconfirmed'`.

## Dependency identity {#dependency-identity}

For local SDK development, run `omnitron sdk init` to install or upgrade the managed pnpm hook. Relative `file:` and `link:` overrides resolve from the consumer workspace in the development profile, including transitive dependencies. Use `omnitron sdk registry` for published packages or `omnitron sdk vendored` for committed archives.

The local bundle carries workspace packages and local `file:` archive overrides.
It asks pnpm for the effective overrides, validates each archive's package name,
and records its version and SHA-256 in `BUNDLE.json`. The destination installs
those same bytes. A missing archive or an archive outside its source workspace
fails the build instead of silently selecting the published package. The copy is
verified again before the bundle is completed; changing an archive during packing
fails the build. Archive contents, resolution configuration and lockfiles also
participate in the application build cache, including same-version replacements.

Direct dependencies and optional dependencies use the same override as transitive
consumers. Registry version overrides are retained too. Platform-specific binaries
are installed on the destination; a macOS `node_modules` tree is never copied to
Linux. After publishing a dependency to npm, update its version and lockfile,
remove its local archive override, and verify a clean install before deployment.

### Verify a dependency from the registry {#promoting-a-dependency-from-npm}

For a coordinated Xec or Kysera release, compare each exact version with the
publisher's saved SHA-512. An accepted upload, a distribution tag and a
downloadable tarball can become visible at different times. Download by package
name and exact version from a fresh cache to exercise the same index as an
install. If this read returns `ETARGET` after npm accepted the upload, keep the
original receipt and retry the read as the registry index updates.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Compare the SHA-512 of the downloaded bytes with both the registry integrity
and the preparation receipt (Omnitron 0.4.51 pins Xec `0.13.11` and Kysera
`0.10.8`). Once the whole batch matches, update the
manifests and lockfile together. Keep any minimum-release-age exception
scoped to an exact, verified package version. Run two builds from separate
clean checkouts with the same Node executable, pnpm version and target.
Compare the runtime, application archives and static assets, then test
admission of the resulting archives against the target runtime. Live release
registrations continue to refer to their original digests.

### Following a remote transfer {#following-a-remote-transfer}

Open **Deployments** in the project workspace or run
`omnitron --json stack progress <project> [stack]`. Each remote stack start
assigns one operation ID to provisioning and delivery across its nodes.
Expand **Transfer details** to copy that ID, the timestamp or the selected release.
Two stacks sharing a host and an application name have separate observations.
The latest report for each stack, node and application is kept in controller
memory. An earlier controller may supply reports without workspace identity.
Console keeps those behind an explicit control. Use **Audit** for recorded
starts and **Releases** for evidence of which artifact a process loaded.

## Validate linked source checkouts {#validate-linked-source-checkouts}

Development applications can share a sibling Omnitron checkout. The release
builder reproduces that relative layout with clean clones of pinned commits.
Application tooling can use the same validation through the Node-only
`@omnitron-dev/omnitron/source-layout` entry point:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

The planner rejects multiple external source roots, non-workspace targets and
layouts escaping the isolated build directory. Tooling must also check that the
installed links and package manifests exist. Published dependencies need no
sibling-checkout layout. Do not replace this validation with an allowed count of
links: adding a framework module does not change whether a layout is reproducible.

When verifying a patched predecessor lockfile during a first scoped registry
transition, `@omnitron-dev/omnitron/source-layout` also exports
`previousPrismLayout(lockfile, selector, digest)` (requiring an exact
`'@omnitron-dev/prism@<semver>'` selector and 64-hex SHA-256 digest matching the
lockfile's `patchedDependencies` and every Prism snapshot's `patch_hash`).
`readReleaseGraph` and `readFrameworkLayout` continue to reject all local
`@omnitron-dev/*` patches on candidate releases.

```typescript
import { previousPrismLayout } from '@omnitron-dev/omnitron/source-layout';

export function verifyPatchedPredecessor(
  lockfileText: string,
  selector: string,
  patchSha256: string,
) {
  return previousPrismLayout(lockfileText, selector, patchSha256);
}
```

## Verify the deployed system {#verify-the-deployed-system}

An attestation records what probes measured about a release on a named stack.
Build success alone does not establish that the deployed application works.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` stages the release's own probes on the stack's node and runs them
under its deployment lease. The project supplies its probe implementation.
The daemon records the results and the provenance of the probe sources.

To submit an already collected result instead:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Use one input mode: `--on-node` or `--from`. The daemon checks attestation
freshness against deployment history. A recorded probe failure remains a
failure; storing the result does not turn it into a passing gate.

## Move a release between machines {#move-a-release-between-machines}

Configure `releaseStore` in the daemon configuration and keep its credential
in the vault. The transfer commands use the artifact store:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

A pull checks the received release before making it available locally.
`--root <dir>` changes the local release root. `push --repair` rewrites objects
when a store was found damaged; it is an explicit repair operation.

### Private S3 on a build node

One S3 bucket can serve builders on different machines. Use its HTTPS endpoint when the builders can reach it directly. For a MinIO service bound to loopback, configure the builder on the storage host with its local endpoint. On other builders, add an SSH route to the same bucket in the daemon configuration. Omnitron uses Xec to open a private forwarding socket for each transfer. The CLI, build jobs and Console use the same configuration.

```json
{
  "releaseStore": {
    "endpoint": "http://127.0.0.1:9000",
    "bucket": "platform-releases",
    "accessKey": { "secret": "release.reader.id" },
    "secretKey": { "secret": "release.reader.secret" },
    "ssh": {
      "host": "storage.example.net",
      "port": 22,
      "username": "release-forward",
      "hostFingerprint": "<verified SHA256 host fingerprint>",
      "privateKey": { "secret": "release.forward.private-key" }
    }
  }
}
```

The SSH service account only needs local forwarding to the declared numeric loopback address and port. Restrict its key to that destination. Keep shell sessions, agent forwarding, PTYs and remote forwarding disabled. An encrypted private key can name a vault entry in `ssh.passphrase`. Before enabling the route, verify the SSH server fingerprint through the node registration or another trusted channel. The S3 key controls access independently. Scope a writer to its project's objects and grant readers only the access needed to fetch verified releases.

Run `omnitron release preflight` or open **Releases → Build a release** to see the configured destination. This inspection reads configuration. Confirm actual delivery by publishing a checked release, pulling it on another host and comparing the index SHA-256. A closed SSH route aborts the transfer. Repeating the operation checks the S3 index. Loopback endpoints on different machines address separate services unless the route is configured. Upgrade all participating clients before introducing the optional SSH configuration or writing format 2 indices to a shared bucket.

For a shared store, issue independent writer credentials for each project's prefix and read-only credentials to its consumers. Grant writers conditional PUT and GET on their project objects. Keep the administrative identity on the storage host. Validate access with a synthetic release before assigning a working profile. A reader must fail to write, a builder must fail to write into another project's prefix, and an anonymous GET of a known index must fail. Compare the actual index digest and archive bytes after a pull on each participating host and after an interrupted transfer.

A forwarding-only OpenSSH account can use `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` and `MaxSessions 0`. Disable Unix-socket and reverse forwarding, agent forwarding, X11 and PTY allocation for this account. Issue a separate key per node and make the authorized public keys readable by the account. Confirm the effective `sshd -T -C` policy and exercise an allowed and a refused destination. Keep SSH credentials and S3 credentials in their respective node vaults.

Check the S3 server's security support as well as its compatibility with conditional writes. The archived MinIO Community image from September 2025 accepts forged unsigned-trailer writes under the conditions documented in the vendor advisory. An isolated bucket and private network do not verify a request signature. [MinIO security advisory](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Retain recoverable artifacts {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Without `--yes`, prune reports what it would remove. Over RPC (`OmnitronRelease.prune`)
and in Console **Releases → Prune**, deletion requires the 64-character hex `review`
digest returned by the preview (legacy `apply: true` is rejected) and supports
per-project scoping. Applied pruning protects releases named by the latest
deployment records and active stack selections (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`, and worker
or consumer evidence). If that history is unavailable
or a recorded release has no identity, normal applied pruning refuses. This
protection does not attest current process identity; explicitly retain recovery
artifacts and investigate out-of-band deployments before deletion.

Retaining an artifact is only one part of recovery. A previous application
must still be compatible with the current schema. See
[Production readiness](../deployment/production-readiness.md).

### Post-confirmation archive retirement {#post-confirmation-archive-retirement}

In the controller's default daemon-private release store (skipped whenever
`OMNITRON_RELEASES_DIR` is set, builds are running or queued, audit is
unavailable, or any stack has unfinished operations, incomplete placement
evidence or unconfirmed application releases), a fresh confirmed deployment or
handoff automatically retires unreferenced obsolete application archives:

- **Protected sets:** retains the 5 newest complete builds per physical project
  (`project` + `omni` identity), active stack selections, launch confirmations,
  active deployment targets and rollback releases, worker/consumer releases,
  imported producer chains, checkouts with `src/`, and active `files:job:*`
  transfers.
- **Consumed grant release:** releases a consumed Files publication grant only
  after walking an unbroken confirmed deployment chain back at least two
  confirmed replacements (`depth >= 2`, preserving rollback) and verifying the
  single completed transfer job against the physical release directory inode.
- **Atomic detachment and recipient reclamation:** under the SQLite writer lock,
  rechecks ownership, atomically renames `<release>/artifacts` to
  `<release>/.retired-artifacts`, and unlinks only verified `.tar.gz` archives
  (isolating damaged or incomplete archives rather than erasing unverified
  bytes). The release directory, `statics/` gateway paths, `manifest.json` and
  preparation logs stay intact, installed worker trees are untouched, retired
  releases drop from deployable listings (`loadRelease` rejects with `'The
  release archives have been retired'`), and the outcome is audited as
  `release.retention.archived` or `release.retention.deferred`. After confirmed
  controller promotion retires an obsolete archive locally, the controller also
  notifies idle receiving slaves via `OmnitronFileNode.confirmArchiveRetirement`
  (when `OMNITRON_RELEASES_DIR` is unset) to safely detach and remove verified
  obsolete release archives and proven stopped installation trees via
  `O_NOFOLLOW` descriptor walks (auditing `release.retention.recipient-archived`
  or `release.retention.recipient-deferred`), revisiting up to 4 oldest deferred
  recipient cleanups on subsequent confirmed launches.

## Project tool integration {#project-tool-integration}

Application-specific probes and account tools belong to the application
repository. Omnitron supplies node transport, deployment coordination and
container addresses.

The container environment uses `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` and `<PROJECT>_GATEWAY_CONTAINER`. The namespace
comes from the registered project name, uppercased with punctuation replaced
by underscores. Values use the stack's actual container prefix. A project
named `sample` therefore receives `SAMPLE_PG_CONTAINER`, even if its
containers use a custom prefix.

This contract lets a private application remain an integration test bed
without making its identity part of the framework.

Operator-side TypeScript tools can import `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` and
`StackInfrastructureManager` from `@omnitron-dev/omnitron/operations`.
This is a server/CLI entry point: keep it out of browser bundles and let the
daemon retain transport credentials in its vault. The regular CLI and Console
pipelines remain the interface for running and tracking deployments.

### Verify a deployment receipt {#deployment-target}

A Pipeline can finish successfully after staging a build. To tell whether it
also activated the intended application, check the saved target and the
execution receipt separately. The helpers in
`@omnitron-dev/omnitron/deployment-target` answer three questions.

| Question | Check |
| --- | --- |
| Is this the intended route? | `registeredDeploymentTarget` reads `OMNITRON_DEPLOYMENT_TARGET` from one unconditional Xec step without retries or dependencies. The target binds project, stack, node ID, operator commit, revision and artifact digest. The node must match the step. |
| Was this the reviewed request? | `matchesDeploymentRequest` compares the run and Pipeline IDs, expected definition revision, target and optional review digest. A parameterized run cannot qualify. |
| Did it report activation? | `deploymentConfirmed` requires success for the run and the single Xec step, exit code zero and a final JSON line containing only `status: "confirmed"` and the matching `deployment`. |

Use `checkedDeploymentCatalog` on the first two results of scoped discovery.
It rejects unrelated rows from older controllers that ignore the scope.
A saved route grants no authority. For current process state, follow
[the running release](#understand-what-is-built-and-what-is-running).

## Command reference {#command-reference}

| Command | Purpose |
| --- | --- |
| `omnitron release build <project>` | Build pinned project and runtime commits |
| `omnitron release list` | List controller artifacts and recorded deployment history |
| `omnitron release status <project>` | Observe stack placement, process state and separate deployment history |
| `omnitron release show <id>` | Inspect commits, gates and artifacts |
| `omnitron release attest <id>` | Record probe results for a stack |
| `omnitron release push <id>` | Upload to the configured artifact store |
| `omnitron release pull <id>` | Fetch and verify a stored release |
| `omnitron release prune` | Preview or apply retention |

Use `--help` on a command for its complete option set.

## Prepare without damaging the running release {#prepare-without-damaging-the-running-release}

Remote application installation uses a separate directory identified by package
version and artifact digest. Reinstalling a package version does not clear the
currently running directory. Reopening an already-prepared remote publication
reuses its recorded application paths (both the primary
`directory`/`treeSha256` and managed-handoff `requestDirectory`/`requestTreeSha256`
plus `installationDigest`) and validates the full directory, account and pair
map **before** extracting or touching any application — refusing any changed
pair or directory mismatch rather than allocating extra UUID collision
directories. A failed transfer, archive validation or target check
leaves existing application files in place. Checked releases never install
packages on arrival. The explicit legacy development bundle path has separate
installation and engine checks; it is not a fallback for a rejected checked release.

The installation receipt records the unchanged application SDK and payload,
producer and consumer identities, exact execution target and physical owner
binding. Reusing another owner's receipt is refused even when its SDK bytes
match. Preparation does not evaluate an application module. An installed entry
must pass its receipt check before bootstrap introspection or script execution;
a missing or modified receipt cannot silently turn it into a development app.

For each node, all selected artifacts must install and migrate successfully before publishing new boot definitions. If one preparation fails, no candidate on that node is activated. Earlier successful migrations may already have committed: this is not a transaction across application databases. Use backward-compatible schema changes and verified database backups.

Publication preserves definitions of applications outside the selected deployment, updates the explicit host-upgrade contract's release paths while retaining its hooks, and writes private boot files through atomic file replacement. A private on-node registration snapshot supports restoring the previous configuration after a publication/registration failure. A multi-file publication can be interrupted; the host-upgrade preflight refuses inconsistent configuration. Configuration restoration does not by itself prove running processes were rolled back; inspect application health and the deployment outcome.

### Build ahead of the running checkout {#published-source}

Suppose a clean registered checkout needs to stay at revision A while its
published branch is ready for revision B. For one `xec update stack-auto`
operation, put a `publishedSource` object under `builder` in a separate
private policy. It takes exactly three fields.

| Field | Required evidence |
| --- | --- |
| `localCommit` | Full SHA of A. The checked-out branch, its local branch ref and HEAD must agree. |
| `commit` | Full SHA of B, a different commit descended from A. The local remote-tracking ref and the branch advertised by the remote must both point to B. |
| `remoteSha256` | Lowercase SHA-256 of the approved fetch URL, with no trailing newline. The remote must have one fetch URL and one identical push URL. |

The issuer builds a clean snapshot from the verified tracking ref, leaving
the registered checkout and its dependencies in place. A change to either
revision or the remote before dispatch blocks the update. Keep the same
policy for review, preparation, activation and reconciliation after a lost
reply. A later branch change cannot tell you whether a dispatched operation
ran. Inspect its receipt before making another decision.

This mode excludes `--watch`. Omit `publishedSource` to follow the local
branch. For a backend handoff, separately verify any
[historical mount receipts](./backend-handoff.md#historical-mounts).

### Selective tests, issuer builds and offline bundles {#selective-tests-and-issuer-builds}

- **Selective test preview and execution:** preview which test gates a build
  would run at a pinned revision before starting it:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (passing the returned `--test-scope <digest>` binds the build to that exact
  selection; note that shallow clones without `--test-base` history cannot prove
  an affected set). Projects implementing selective gates expose
  `scripts/gates.mjs --only=...`. Stacks importing producer artifacts can also
  enforce `release.requiredProducerGates` in `StackReleaseRequirements`.
- **Issuer builds and offline registry bundles:** delegate release building to
  an enrolled issuer node with `omnitron release build ... --issuer <node-id> --run-id <uuid>`
  (validating `--run-id` before resolving test baselines, draining the full
  stdout stream before validating issuer build receipts, and withholding
  `releaseBuild` whenever a remote step ends with `remoteOutcome === 'unconfirmed'`;
  or inspect the build plan with `omnitron release plan-build ... --capture-for --workflow --issuer ...`).
  For Linux x64 issuer builds without live registry access, supply a verified
  offline mirror via `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Offline web subtree and native `sourceStamp` verification:**
  `inspectReleaseArtifact` verifies both `subtree: { directory, manifestSha256, artifactSha256 }`
  for static web builds and `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`
  (`outputsSha256`) for native artifacts.
- **Vendored SDK adoption and rollback prep:** vendor a clean Omnitron revision
  with `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>`
  and adopt it via `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`.
  Before switching a consumer stack to a new registry SDK release, prepare its
  rollback snapshot with
  `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>`,
  then inspect the resulting prepared token with
  `omnitron sdk registry --prepared <token> [--start-stopped] --check`
  (`--prepare` and `--check` are mutually exclusive, and `--previous` requires
  `--registry-artifacts`).

### Immutable static asset pools {#immutable-static-asset-pools}

To prevent `ChunkLoadError` when users hold open tabs across frontend
deployments, retain prior hashed assets in the host's immutable asset pool at
`/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public`:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

Each request declares the `(project, stack, app)` owner and a complete-directory
SHA-256 manifest. Publication refuses URL collisions with different bytes,
records a durable pending manifest for crash recovery, and serves genuine `404`
responses with `Cache-Control: no-store` for absent assets (never an SPA HTML
fallback). Server-side deployment scripts can use `RemoteDeployer.carryPreviousBuildForward`
(owner-scoped), `immutableAssetsRoot(owner)`, `publishLocalAssets` and
`verifyLocalAssets` (`LocalAssetProof`) from
`@omnitron-dev/omnitron/operations`.

### Stage a gateway while the old site serves traffic {#prepare-gateway}

For a direct gateway, request staging during the **first** Files delivery.
From a built controller checkout with a reviewed application policy, stop
at preparation to inspect the result before switching.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Preparation verifies the candidate tree while the original site remains live.
An existing preparation keeps its original inputs. At activation, the
`preserve` transition checks the running infrastructure and the reviewed
source and target trees. A return also checks the selected generation.

If the release changes one existing OpenResty module, both peers must support
`--stage-gateway-lua`. Include it alongside `--stage-direct-gateway` on the
first preparation. Only one regular `lua/<name>.lua` file with mode `0644`
may change in the mounted tree. The directory must remain mounted read-only
in the same gateway container.

During the retained stop, the recipient verifies the mounted bytes, tests the
configuration and permits one reload after validation. It must observe stable
replacement workers under the same master. Gateway maintenance fencing uses
Redis Lua compare-and-set on deploy and notice keys, and both host upgrades and
application rollouts verify `/` and `/api/main/health` (requiring JSON
`status: "online"` and rejecting an SPA HTML fallback) under one gateway
generation and probe token. Application rollout dispatch uses
`OmnitronProject.dispatchReviewedRelease` (binding single-use controller attempt
counters so an interrupted dispatch can resume once safely, requiring 3 fresh
healthy observations at least 5 seconds apart and verifying `builder.sdk` and
worker pool handles); unattended Linux deployments can also be driven through
`pnpm exec xec update deploy <policy>`. If a reply is missing or workers
drift, keep both builds, the stop record and the recipient journal. Reconcile
the operation before another action. Do not repeat the reload.

If a direct gateway upload is refused before publication, the receiving CLI exits
with `GATEWAY_UPLOAD_REFUSED` and preserves the recipient journal without modifying
the live selector or running applications. Both the controller and the receiving
CLI can review a single static-only retry:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Omit `--stage-direct-gateway` and `--stage-gateway-lua` on review and retry; Xec
recovers the original staging inputs from the preparation journal. Review verifies
the original request, both installed application trees on the recipient, the live
selector and the refusal evidence (protocol 1 checks the single untouched rejected
upload matching archive size and SHA-256; protocol 2 verifies the typed refusal
seal). Retrying stages only the static tree without reinstalling applications,
switching the selector or reloading the gateway.

For a local working-tree stack with preserved containers, see
[`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) to review and
attest one local `lua/*.lua` change against Git commits and live mounted files.
After a cold boot on a disabled local stack with no active infrastructure
monitor, first review the retained containers with
`omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (which
marks `coldGateway: true` and requires an explicit `--review <digest>` to record
`retainedGatewaySha256`), then run
`omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`.
Confirming the cold gateway keeps applications stopped (`savedStart: null`,
`launch: "separate-review-required"`) and does not authorize a launch, SDK
update, backup or database migration.

`omnitron fleet publish-assets` separately retains immutable public assets.
Choose one node ID or `--local` and supply `--request` with the owner and
pinned source inventories. The receipt reports files added and reused.
This can keep old hashed chunks available to browsers across a switch.

The deployment protocol uses hidden recipient commands run as the enrolled
service account with private `0600` archive descriptors (`O_CREAT|O_EXCL|O_NOFOLLOW`,
512 MiB limit) and descriptor-identity checks before publication:
`omnitron fleet verify-published` verifies both installed application trees and
owner evidence, `omnitron fleet probe-static` checks the service account and
private lock directory, `omnitron fleet receive-static` streams and validates
the archive over stdin, `omnitron fleet review-static` inspects refusal evidence
read-only, `omnitron fleet select-static` checks or switches the direct selector,
and `omnitron fleet gateway-operation` handles an approved publication. Run the
reviewed deployment workflow instead of calling these workers manually. See the
[host upgrade guide](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/HOST-UPGRADES.md).

For additive PostgreSQL migrations that require staging a compatible same-SDK
return release (`xec recovery-handlers`), verifying historical registry
migration programs (`reviewRegistryCliRelease`) and coordinating an enrolled
PostgreSQL data owner (`xec migrate-release`), see
[Reviewed additive PostgreSQL migrations](./migrations.md#reviewed-additive-postgres-migrations).

### Verify the next daemon startup {#verify-daemon-startup}

Before a controlled daemon upgrade, Omnitron compares the serving inventory with the configuration that a fresh daemon would load from disk. Missing applications or stale release paths fail preflight before stopping the daemon. A forked daemon's actual Node executable is captured and reused for controlled restart, without changing the host's global Node link. Systemd upgrades preserve the captured unit's runtime binding. Application-specific health checks must pass after restoration.

New nodes without a runtime default to Node 22.23.4. Existing runtimes are not globally replaced by a deployment. Check application engine compatibility and use an explicitly scoped runtime or supervisor configuration when upgrading a host that runs other software.
