---
id: "community/contributing"
slug: "/docs/community/contributing"
sidebar_position: 1
title: Contributing
description: Set up the source or documentation repository and verify a focused change.
---

# Contributing

Omnitron maintains two public repositories:

| Repository | Contents |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | Runtime, packages, supervisor, CLI and web console |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | This documentation site |

Each repository has its own package manifest and lockfile. Choose their locations
independently. Documentation source checks take the path to a separately obtained
Omni checkout as an explicit argument; the website does not discover it from a
parent directory. Replace the sample absolute paths below with your own paths.

## Work on the runtime {#work-on-the-runtime}

Use the [runtime requirements](../getting-started/installation.md#prerequisites) for the packages you build and the pnpm version declared in the workspace `package.json`.
Docker is needed for tests that use external services. [Check package access](../getting-started/package-registry.md#access) before installing. The project routes platform packages and third-party dependencies through the Omnitron registry. Ordinary installs need no account.

```bash
OMNI_SOURCE_DIR="/absolute/path/to/omni-source"
git clone https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
cd "$OMNI_SOURCE_DIR"
pnpm install --frozen-lockfile
pnpm build
```

Run the relevant package checks before broad workspace checks:

```bash
pnpm -F @omnitron-dev/titan-cache test
pnpm -F @omnitron-dev/titan-cache typecheck
pnpm lint
pnpm fm:check
```

Omnitron's `pnpm -F @omnitron-dev/omnitron typecheck` checks the Node.js
implementation and every server test. `typecheck:tests` runs the latter check
on its own. Server fixtures retain the backend's strict settings, with the
module resolution used by Vitest. `pnpm -F @omnitron/console typecheck` checks
the browser implementation and all Console tests against the same Prism and
browser contracts. These commands run in the workspace CI typecheck job.
A test that executes successfully must also satisfy its current public types;
do not hide obsolete fixture fields or missing evidence behind casts.

Pass test paths directly to pnpm scripts, for example:

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

The root `pnpm test` runs the workspace suite. `pnpm test:ci` starts a dedicated
Compose project, runs that suite and removes its test resources on success or
failure. CI runs the complete suite in addition to focused release and security
gates; a passing focused gate does not substitute for the full run. For repeated
local tests, use `pnpm test:up` and `pnpm test:down` instead. Redis-backed suites
use real test infrastructure in CI too. `USE_MOCK_REDIS=true` is an explicit
unit-only mode; unavailable Redis does not silently select it. Read
[Testing](../testing/index.md) for the distinctions between unit,
integration and cross-runtime tests.

## Update dependencies together {#update-dependencies-together}

Update manifests and the lockfile in an isolated checkout, then build and test
before changing a running deployment. Use the package manager version pinned in
`package.json`; an older pnpm cannot read every lockfile produced by pnpm 12.
The workspace keeps resolution rules, patches and explicit lifecycle-script
permissions in `pnpm-workspace.yaml`.

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

Review major-version migrations and peer ranges. A transitive security override
across a major version needs compatibility checks for the actual consuming API;
changing its resolution alone does not establish compatibility. Keep package-manager
supply-chain checks and review version-specific exceptions. Run checks for the
affected runtime, browser and CLI paths.

The workspace uses the hoisted pnpm layout declared in `pnpm-workspace.yaml`
(pinning pnpm `12.31.0` in `package.json`, with root `workspaces` and `overrides`
for optional Bun compatibility).
It enables standard `bundledDependencies` archives for the KB extraction toolchain:
`ts-morph` and its dependency tree are packed from the tested lockfile. This keeps
the corrected glob implementation in the published package. Consumers choose their
own installation layout and do not need Omnitron's workspace overrides. Reinstall
with `pnpm install --frozen-lockfile` when changing the workspace layout; a local
package-manager configuration must not override the tracked layout.

The workspace installs the native TypeScript 7 compiler as `@typescript/native`
and the current compatible Compiler API as `typescript` through the
`@typescript/typescript6` npm alias. `tsc` uses the native compiler; ESLint and
API-based tooling use the compatibility package. Both are development tools,
not runtime requirements for applications.

`pnpm check:packages` packs every public workspace and verifies that all declared
exports, types, self-contained source maps and command entry points exist in the
archive (`pnpm exec xec check-packages --archives <inventory.json>` validates an
already-packed release inventory without repacking). CI runs it after
building. Add `--install-consumer /absolute/new/directory` to test the archives
in three independent installations. The CLI runtime and Lumen each use ordinary
`npm install`. The complete SDK installs from a fresh lockfile with `npm ci`.
Each installation verifies the archives and audits its production dependencies.
Release preparation requires that audit and the public runtime checks, including
TypeScript extraction and a SQLite journal write/read. An unavailable audit or a
reported vulnerability fails preparation; a clean workspace audit cannot substitute
for this consumer check.

When a library embeds a development dependency, list its exact name in
`package.json#tsup.noExternal` and use that list in the tsup build. The source
check accepts that build input; the archive check rejects a JavaScript import or
type declaration that would still require the package on a consumer's machine.

Netron React supplies both ESM and CommonJS declarations. The testing
package uses Node.js 22.12+ native `require(esm)` support for its CommonJS entry
conditions. Validate
consumer applications against the same package artifacts and ensure Titan
resolves to one instance per application. Preserve the previous lockfile,
artifacts and state snapshot for rollback. An immutable experiment that pins
an older runtime needs a separate registration for an upgraded environment;
replacing its recorded hashes changes the experiment rather than reproducing it.

The Omnitron workspace pins Xec in its root manifest. Package manifests and the committed lockfile identify each dependency and its integrity. The workspace configuration declares overrides and patches. Check the tagged release when reproducing older builds, including any archives recorded under `vendor/`. Run the dependency and package-consumer checks
when updating these inputs; do not add a second SSH transport to Omnitron.

Since Omnitron 0.4.13, backup recovery requires the Xec Core 0.13.2
execution-ownership contract. Release preparation checks both the declared
application dependency and the installed package before changing versions or
starting a build. Local isolated builds repeat that check after frozen install.
When updating that contract, publish the required Xec package and update the
lockfile before preparation; a missing contract fails explicitly. Existing sealed archives can still be inspected or published
without rebuilding them. The repository driver remains the pinned published CLI;
a locally built Xec binary is not a substitute for a required published runtime contract.

A consumer that develops against Omnitron source can use relative `link:`
dependencies into one checkout. Keep its manifests and workspace overrides in
agreement. The release builder reproduces that layout with clean Git clones and
checks that every framework link resolves into the selected clone. pnpm 12
lockfiles contain separate YAML documents for tooling and application packages;
release tooling reads the application importer graph across those documents.

## Work on the documentation {#work-on-the-documentation}

Clone the website into a directory you choose. An Omni checkout is not required
to install, preview or build the site with its released renderer:

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

The development server prints its local URL. Run the following checks from the
website repository root before submitting a change:

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

The production build rejects broken page links and anchors. Test search
against a production build with `pnpm serve`; the local search index is
generated during the build.

Source-inventory checks additionally need the Omni source revision recorded in
`src/data/api-index.json`. For a prose-only change, the following commands create
a separate source checkout at that revision. Run them from the website root and
choose an unused destination for `OMNI_SOURCE_DIR`; it need not share a parent
with the website:

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

These inventory checks do not require installing or building the Omni runtime.
For an existing source checkout, set `OMNI_SOURCE_DIR` to its absolute path and
verify its commit with `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD` before running
`pnpm check:source "$OMNI_SOURCE_DIR"` from the website root.

These checks compare inventories, CLI commands, package subpaths, defaults,
service names and catalog coverage with source. They also verify the generated
API index against that checkout's exact commit. They do not establish that every
documentation example runs; execute the examples you change.

When documenting newer public APIs, set `OMNI_SOURCE_DIR` to the clean, committed
platform checkout containing those changes. From the website root, run
`pnpm docs:api "$OMNI_SOURCE_DIR"` and review the generated index with the guide
changes. Push that exact Omni commit before pushing the website: CI checks it
out before verifying documentation,
and declaration links point to it. An unpublished source revision fails at
checkout with `upload-pack: not our ref`; push the reviewed source and rerun
the check without changing the pin. The site renderer and live examples still
use the released Lumen and Prism versions in the website lockfile.

## Write a useful page {#write-a-useful-page}

State the outcome and prerequisites first. Use complete file names for
runnable examples and label excerpts as excerpts. Explain configuration
defaults, errors, lifecycle behaviour and the next operational step where
they affect the reader.

- Use sentence case, explicit code languages and relative links.
- Keep third-party references relevant to actual dependencies or integrations.
- Use neutral example names and reserved example domains.
- Link to public source paths that a fresh checkout can resolve.
- Mark proposals **Design RFC** and distinguish them from shipped APIs.
- Add a page to `src/data/sidebars.json` so readers can discover it.

## Change the code {#change-the-code}

Follow the package's existing conventions and repository instructions. During
refactoring, remove superseded implementations, aliases and their callers in
the same change. Update public exports, tests and documentation together, and
document the migration when the public contract changes. For a bug fix, add a
regression test that exercises the failed behaviour.

Keep type-only imports explicit and use `.js` extensions for relative ESM
imports. Use the repository's lint and formatting configuration.

## Submit a change {#submit-a-change}

Open a focused pull request in the repository you changed. Describe the
problem, the resulting behaviour and the checks you actually ran. Link a
related documentation PR when the code and manual need to change together.

Use a descriptive conventional commit title, such as
`fix(titan-cache): invalidate tagged entries` or
`docs(netron): explain HTTP startup`.

## Release process {#release-process}

The repository uses Xec as its scripting engine. Run the checked-in recipes through
the pinned CLI installed by `pnpm install --frozen-lockfile`; `pnpm release` is the
same entry point as `pnpm exec xec release`. No temporary publisher or personal
shell setup is required.

The implementations live in `.xec/commands/`: `release`, `release-build`,
`check-packages`, `reproduce` and `update`. They register their options, arguments
and update subcommands directly with Xec; there is no second argument parser or alternate
release script. Use `pnpm exec xec release --help`,
`pnpm exec xec update --help`, or a specific subcommand's `--help`. Unknown options,
extra arguments and conflicting release operations fail before the action.

From a clean `main`, choose an unused stable `VERSION` and record the changes
under `## [Unreleased]` in `CHANGELOG.md`. Inspect the package inventory and plan.

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

The dry run checks remote tag and package availability without reserving the
version. For a complete release, the designated publisher runs the next
command on the operator host. **This pushes source and a tag, publishes
packages and creates the GitHub release.** It leaves running services alone.

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` requests Linux preparation on GitHub and waits for the required
source CI jobs on the exact commit. Xec verifies the sealed batch and the
tag before the local publisher can upload. The final `complete: true`
receipt follows archive, version, Git revision and release-note checks.
`--published` compares public registry metadata with the GitHub tag and
inventory independently of the local archives.

### Prepare locally {#prepare-a-release-locally}

For a separate local preparation and later publication, start with the exact
source commit.

```sh
pnpm exec xec release <version> --prepare
```

This command commits synchronized public versions, builds and checks the package
archives in an isolated source export, and creates a local annotated tag after
consumer acceptance. Publication uses those accepted archives. Independent build
comparison, CI and native transition/rollback belong to the separate runtime
qualification below; npm publication does not require that qualification or
activate an installation.

The producer builds and freezes its runtime once. Xec packs each public package
once, adds its exact source provenance, validates it (including self-contained
source maps inside the packed archives) and retains the resulting
immutable batch before consumer acceptance. Consumer checks read those same
archive bytes; they never pack a replacement. This contract requires published
Xec Ops. For Omnitron 0.4.51, the workspace and CLI pin compatible Xec
packages in `^0.13.11`. Keep the checked-in lockfile.

If acceptance fails, repeat `--prepare` from the same clean commit and inputs.
Xec verifies `producer.json` and every archive, then runs acceptance in a fresh
source-only snapshot. It installs verification tools but does not rebuild the
producer. The final `release.json` is written only after acceptance and cleanup
succeed. A changed input or damaged archive is an explicit refusal, not a cache
miss that silently starts another build.

Runtime qualification verifies the accepted first build and performs one further
build from a fresh checkout and frozen installation. Preparation and runtime
qualification therefore use two independent clean builds in total. Both use the
same commit, Node version,
platform, architecture, pinned pnpm and build policy, with build-cache reads
disabled. The environment is explicitly replaced rather than overlaid: required
system/tool/cache settings and public Vite inputs are selected; daemon authority
and ambient Turbo credentials are excluded. Receipts bind environment and
configuration digests, the frozen lockfile and the installed Xec driver closure
without recording credential values. `NODE_OPTIONS` may set resource and diagnostic
limits, but may not inject external loaders into the producer. Both producers run
pending dependency builds under the checked-in pnpm policy without restoring native side-effect caches. The sealed runtime, Console
and normalized package archives must match. Missing, changed or incompatible
preparation evidence stops qualification.
CI and native jobs still perform their own target-specific builds. The standalone
`pnpm check:reproducibility` gate performs two fresh builds when no preparation
is supplied.

Within each workspace build, `pnpm build` runs `scripts/ci/workspace-build.mjs`,
requesting `build` and `build:titan` in one Turbo graph and verifying planned
tasks and input hashes against `.turbo/runs/*.json`, so shared prerequisites run
once while their declared ordering remains enforced. `pnpm exec xec verify --ci --serial`
runs the verification suite with `--concurrency=1` and `--workspace-concurrency=1`
when isolating constrained builders. The full workspace test job completes that build before running
`pnpm test:ci --only` with `TURBO_FORCE=true`: every normal package test executes
without restoring cached results, and its build prerequisites are already present.
The ordinary developer command `pnpm test:ci` still builds prerequisites. These
changes remove duplicate work; elapsed release time depends on the completed
local and remote runs.

The CI reproducibility job installs this same frozen workspace before running
`pnpm check:reproducibility`, which invokes the pinned Xec engine. A fresh runner
does not depend on a globally installed Xec or another job’s build output.

Run runtime qualification for a managed installation's transition:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` pushes only the exact source branch for CI; omit it when Git
publication is handled separately. Independent build comparison, CI and native
transition/rollback run concurrently. `.xec/release-policy.mjs` selects the CI
executor and exact Node versions. This repository uses GitHub Actions; application
deployment does not require GitHub.

The qualification binds every result to the candidate commit, previous backend,
policy and build Node version. It requires all configured CI jobs and native transition
and rollback on every configured Node. These checks admit runtime updates; npm
acceptance alone does not satisfy them. A lost workflow dispatch response is
reconciled by its saved intent; repeating the command does not dispatch a duplicate.
A failed native run remains failed. Inspect it before explicitly retrying the
GitHub run; Xec observes its new attempt when qualification is resumed.

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

Preparation evidence is retained under
`.release-artifacts/qualification/<commit>/preparation/`: the runtime's `BUILD.json`
records production, while `PREPARATION.json`, `sdk/` and `sdk-inventory.json`
are finalized only after Xec has sealed the accepted batch. `BUILD.json` alone
is not consumer acceptance or publication authority. The qualification directory retains
`qualification.json` with each stage's evidence, plus the accepted independent
build's `QUALIFICATION.json`, runtime and SDK archives. On resume, completed
stages are reverified and reused. A partial build directory is not a completed
receipt. Repeating `--qualify` resumes this runtime qualification; it does not
publish the packages.

`pnpm exec xec release <version> --status` checks the accepted npm archives and
publication receipts without builds, workflow dispatches or receipt changes. It
reports publication readiness, not runtime activation readiness.

Native CI retains the actual tested Linux runtimes. Xec downloads them, verifies
their source, run, attempt, archive checksum and runtime digest, and extracts them
with Omnitron's archive validator. To use an external build volume, put the
release checkout, temporary directory and package manager caches on that volume.
On Unix, Xec requires `.release-artifacts` and its version directory to be real
directories owned by the release operator with mode `0700`. Finish from that
checkout with `origin` pointing to the project repository.

Package preparation exercises the CLI and Netron React together, the complete
public SDK and Lumen on its own. Lumen's SSR, MCP and browser checks use the
installed package and its optional dependencies. Inspect `release.json`, the
SHA-512 digests and `NOTES.md` under `.release-artifacts/<version>/<commit>/`.

Publish the sealed batch:

```sh
pnpm exec xec release <version> --finish --managed-registry
# Or finish an earlier prepared ancestor commit after main has advanced:
pnpm exec xec release <version> --finish --managed-registry --workspace <abs-dir> --prepared-commit <sha>
```

Publication verifies the accepted archive inventory, canonical producer and
acceptance receipts, source commit, recipe, policy and dependency lockfile. Missing
acceptance, incomplete cleanup or changed evidence prevents publication. It does
not repeat builds, consumer checks or runtime-tree hashing; the publishing process
may use a different Node version or environment from the recorded producer.

Only the managed publisher can upload the sealed archives. The GitHub
workflow downloads dependencies anonymously and cannot publish. The local
operator needs the successful source CI push for the exact revision on
`main`, even for a separately prepared batch.

### Registry access and recovery {#browser-approval-for-a-package-batch}

Keep the original version commit, annotated tag and `.release-artifacts/`
directory. Use `pnpm exec xec release "$VERSION" --status` to decide what
remains.

| Observation | Next step |
| --- | --- |
| `waiting-for-preparation` | Repeat the original `--ship --managed-registry` on the same commit to locate the recorded GitHub request. |
| `awaiting-acceptance` | Repeat `--prepare` for a local preparation. Xec reuses the sealed archives. |
| `prepared` | Use `--finish --managed-registry`. Xec checks the whole batch before pushing the tag. |
| `partial-publication` | Check the original upload receipts. After resolving any uncertainty, use `--resume --managed-registry` with the exact remote tag. |
| `registry-receipts-complete` | Verify `--published`. Recover the GitHub release separately if it is missing. |

An uncertain upload can already have succeeded. Confirm the stored version
with the registry operator before continuing. Keep the journal intact.
A second upload is unsafe as a test.

To recover a missing GitHub release, set `CHECKOUT` to the root of a clean
checkout of the original tag with its original archives, notes and receipts.
The current driver verifies the tag and downloaded archives and can create
the GitHub release. It cannot upload packages or change an existing release.

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### Correct an unsubmitted draft

If qualification finds a defect after local preparation, preserve the prepared
commit in a clean checkout of the same repository with its original archives.
Commit the fix on `main`, then run
`pnpm exec xec release <version> --supersede <old-checkout>` from `main`.
Xec verifies the old sealed artifacts, refuses any publication journal or remote
tag, and preserves the annotated object under `refs/release-attempts/` before
removing the old local tag with compare-and-swap. It never changes an npm version
or remote reference. Then repeat preparation on the new commit. A release that
was already submitted must resume its exact bytes or use a new version.

### Managed controller updates

Xec coordinates the update through Omnitron's existing lifecycle API. The daemon
owns role checks, immutable runtime pins, operation locks, progress and rollback.
Xec does not stop services over SSH or implement another process owner.

From the qualified checkout, prepare selected registered remote nodes for a
published release version:

```sh
pnpm exec xec update plan <version> --node test-controller --node production-controller
```

The recipe imports the retained native runtimes, stages matching variants and
returns the durable Omnitron plan. It does not activate them. Review that plan and
its impact before applying it (supplying `--release <version>` to match the
reviewed plan, plus `--managed-registry` when pulling from a managed registry):

```sh
pnpm exec xec update apply <plan-id> --release <version>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

To qualify a published version or fetch a commit runtime before planning, use
`pnpm exec xec update qualify <version>` or `pnpm exec xec update fetch <commit>`.

A blocked or uncertain operation retains its receipt and returns a nonzero exit
status with the controller’s reason. Migration incompatibility requires a separate
database transition; the recipe does not bypass that refusal.

Use `--request-id <uuid>` to reuse a known planning request. After a lost
activation response, inspect or reconcile that ID; never replay activation
blindly. An already qualified runtime from another builder can be supplied with
`--runtime <directory>`. `--cli <executable>` selects the fleet controller CLI.

For a completed local development batch, use the native local-sync command (or
`local-auto` when the local stack scope is unchanged):

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
pnpm exec xec update local-auto --commit <sha> --dry-run
pnpm exec xec update local-auto --commit <sha>
```

Preparation returns a review of supervision, Console and the exact local stack
selections. Applying the digest may restart those applications; review the scope
and recovery limitations first. After interruption, inspect status. If the
candidate already serves the reviewed state, use
`local-sync --review <sha256> --reconcile`; it observes full acceptance without
restarting anything. Request restoration with
`local-sync --review <sha256> --rollback` when needed. An expired acceptance
observation remains unconfirmed and does not itself authorize another restart. Set
`OMNITRON_DEV_CACHE` or use `--cache-dir` to retain verified builds between batches.
Status, reconciliation and recovery reuse retained evidence and do not start a build.
Supporting local commands include `local-stage` (stage candidate artifacts without
applying), `local-cleanup` (`--status` to inspect build caches, or `--installed --status`
and `--installed --review <sha256>` to retire unreferenced installed runtimes under
`$OMNITRON_HOME/runtime/releases/` while protecting the 5 newest versions, recently
touched trees, and active/rollback/Docker references), `revalidate` (run
`stack revalidate --checkout-restart` via a sealed `--reader-commit` CLI), `reattest`
(confirm one local project's preserve launch; both `reattest` and `local-auto`
accept full SHA-1 or SHA-256 consumer commits matching the repo object format
while `--reader-commit` and framework commits remain 40-char SHA-1, and
`local-auto` verifies any separately accepted `stack-reattest` `scopedReview`
handoff via `omnitron --json sdk status --project-dir <root> --stack <stack>`
before preparation and before activation), and
`local-sync --reserve-console` / `--discard-console` to manage Console container
reservations. Clean local commits reuse a verified frozen `node_modules` tree under
`.runtime-build.lock`, while build space checks sample free space every 2 seconds
(including automatic macOS disk-image backing-volume detection; raise the 1/64
capacity floor, clamped to 1–8 GiB, with `OMNITRON_DEV_CACHE_RESERVE_MIB`).

For unattended Linux deployments and direct cold A→C host system replacements,
use the unified deployment commands and launcher generator:

```sh
pnpm exec xec update deploy <policy> --dry-run
pnpm exec xec update deploy <policy> --review <sha256>
pnpm exec xec update host-auto <policy> --dry-run
pnpm exec xec host-client --account <name> --uid <number> --home <path> --output <file>
pnpm exec xec publish-initial-runtime <commit> --previous <prev> --work <0700-dir> --reader-artifact <sha256> --linux-fs <tgz>
pnpm exec xec publish-initial-runtime <commit> --source <sealed-dir> --artifact <sha256> --reader-artifact <sha256> --linux-fs <tgz>
```

`xec update deploy` handles `kind: 'platform'` (direct A→C Linux transitions),
`kind: 'owner'` (project-supplied `ownerAdapter` with host ingress maintenance),
and registered stack policies (`stackAuto`). `xec host-client` writes a `0700`
launcher that drops root via `runuser` to run the enrolled service account's CLI.
`xec publish-initial-runtime` qualifies/resumes or imports a verified Linux x64
`v24.10.0` initial-install distribution with pinned `@xec-sh/linux-fs` `0.13.10`
into `$OMNITRON_HOME/initial-node-catalog/<artifact>` for Console **Install Omnitron**.

For a backend-only transition, the separate commands below preserve the execution
owner. Xec runs the sealed candidate's own Node and CLI so admission checks
understand its requirements; `--cli` cannot substitute an older CLI for these
local check/apply operations:

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

These commands retain the execution owner. A required owner, guardian or schema
transition is reported by Omnitron and must follow its own reviewed plan; it is
never silently folded into a backend update. Updating the Console container is
also a separate service operation when required by its deployment configuration.

The CI rehearsal executes the release through the actual Xec CLI against a
loopback registry. It covers partial publication, delayed visibility, conflicting
digests and exact Git refs. Qualification tests cover failed and skipped jobs,
lost dispatch responses, resumed builds and incomplete evidence. Update tests
verify that planning cannot activate a backend and that uncertain activation is
not repeated.

## Report a problem {#report-a-problem}

Include package versions, Node.js version, operating system, expected
behaviour, observed behaviour and a minimal reproduction in a
[source issue](https://github.com/omnitron-dev/omni/issues/new).
Report documentation problems in the
[website repository](https://github.com/omnitron-dev/website/issues/new).
For security reports, follow the [security policy](./security.md).

Contributions use the project's MIT license.
