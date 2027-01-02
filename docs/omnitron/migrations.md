---
id: "omnitron/migrations"
slug: "/docs/omnitron/migrations"
title: Database migrations
description: "Define, inspect and execute database migrations through the shared Omnitron API and CLI."
---

# Database migrations

Use `@omnitron-dev/omnitron/migration` for migration definitions, execution and
inspection. `omnitron migrate` uses that same API. Applications do not need a
separate Kysera dependency or a second migration CLI.

## Start with one configuration {#start-with-one-configuration}

Install Omnitron and the driver your application uses. This PostgreSQL example
borrows a pool through a narrow adapter; it does not initialize Titan DI or start
the daemon.

```typescript title="omnitron.migrations.ts"
import { Pool } from 'pg';
import {
  defineMigrationConfig, defineSqlMigration, createPostgresMigrationDatabase,
} from '@omnitron-dev/omnitron/migration';
import { describeError } from '@omnitron-dev/omnitron/diagnostics';

export default defineMigrationConfig({
  name: 'application',
  migrations: [
    defineSqlMigration('001_widgets',
      'CREATE TABLE widgets (id integer PRIMARY KEY, label text NOT NULL)',
      'DROP TABLE widgets'),
  ],
  async connect() {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1,
      connectionTimeoutMillis: 5_000 });
    pool.on('error', error => console.error(describeError(error)));
    const db = createPostgresMigrationDatabase(pool);
    return { db, close: async () => { try { await db.destroy(); } finally { await pool.end(); } } };
  },
});
```

```bash
omnitron migrate status
omnitron migrate up --dry-run
omnitron migrate up
omnitron --json migrate verify
omnitron migrate down --steps 1
```

`--config path/to/config.ts` selects another configuration. The default command
is `status`; inspection never applies migrations. `--daemon` explicitly selects
the daemon's registry and database. It cannot be combined with `--config`.
`--to NAME` applies an inclusive prefix; `--steps N` is valid only for `down`.
Invalid or conflicting arguments fail before opening a database.

`verify` exits with 2 for changed definitions, missing files **or unknown
checksums**. A successful operation exits with 0; other failures use a nonzero
exit code and include the cause and recovery guidance. JSON output uses the
normal Omnitron `{ ok, data }` / `{ ok: false, error, diagnostic }` contract.

Direct CLI migration writes require standalone lifecycle authority. On an enrolled controller, use the [backend schema plan](./cli.md#backend-replacement) for daemon schema changes. For a standalone ecosystem that provides package migration scripts, `omnitron infra migrate --dry-run` lists the resolved packages in dependency order.

## Guarantees and limits {#guarantees-and-limits}

| Mechanism | Behavior |
| --- | --- |
| Execution | Kysera owns the single engine, including CLI and Titan compatibility APIs |
| PostgreSQL locking | One pinned connection holds the advisory lock and executes migrations; a one-connection pool works |
| Default atomicity | Each migration body, history row and checksum commit together |
| Batch atomicity | `transactionMode: 'batch'` commits the whole operation together; requires transactions and stopping on errors |
| Inspection | `status`, `inspect` and dry runs do not create tables or adopt history |
| Integrity | SQL definitions have content digests; arbitrary callbacks must provide a stable `checksum` |
| Rollback | Missing definitions or missing `down` handlers reject the entire plan before any rollback |
| Retry | No blind retry after an ambiguous connection failure; inspect durable history first |
| Cleanup | Commands close their owned connections and preserve both operation and cleanup failures |

New daemon PostgreSQL and local SQLite migration executions record checksums through
that same engine. The older procedural daemon definitions carry declared SHA-256
source digests, checked against their immutable source files in CI; transpilation
and installation paths do not change them. New SQL definitions use
`defineSqlMigration` to derive their digest directly from the SQL.

A fresh database must pass `omnitron --json migrate up --daemon` followed by
`omnitron --json migrate verify --daemon`. Older journal rows without checksums
remain `unverified`: neither inspection nor another `up` invents historical
integrity or replaces recorded execution times. Existing migration bodies and
history are not rewritten by adding a checksum declaration. Updating a daemon
with these declarations requires a guardian that supports the
[checked metadata transition](./backend-handoff.md#checksum-metadata-on-existing-migrations).
The candidate CLI reports an older guardian before changing lifecycle state;
this is separate from applying a schema migration or adopting historical hashes.

PostgreSQL and SQLite support transactional schema changes. MySQL DDL can commit
implicitly, so batch mode refuses MySQL. SQLite has no cross-process advisory
lock: concurrent writers can fail with a busy error. Serialize deployments and
handle that failure explicitly. A process that owns a driver pool must observe
its asynchronous error events as well as rejected query promises.

Batch mode takes a root database handle, not a caller-owned transaction. Plugin
completion hooks run after the batch commits. `MigrationHookError.applied` means
the database change committed even though its observer failed: do not rerun the
migration body to repair an observer.

## Adopt an existing application {#adopt-an-existing-application}

Preserve the deployed journal, version names, checksum encoding and lock
identity. Do not create a second journal or infer execution from tables existing.

```typescript
import { createMigrationRunner, createMigrationHistory } from '@omnitron-dev/omnitron/migration';

const runner = createMigrationRunner(db, migrations, {
  advisoryLockKey: 'application.schema',
  history: createMigrationHistory({
    tableName: 'schema_migrations', keyColumn: 'version', keyType: 'integer',
    executedAtColumn: 'applied_at', checksumTable: 'schema_migration_checksums',
  }),
});
```

Text lock identities use PostgreSQL `hashtext`, compatible with applications
that previously used `pg_advisory_xact_lock(hashtext(...))`. Keep the identity
unchanged during a rolling deployment. New applications use an inline checksum
and a monotonic `execution_order`; existing journals must opt into their actual
layout. The adapter refuses a requested ordering column that does not exist.
PostgreSQL history lookup follows the connection’s `search_path`; an explicit
`schema` pins the journal to that schema. A configured checksum sidecar is created
only on writes; inspection never creates it. Custom `MigrationHistory` methods support existing storage constraints without
reimplementing execution, transactions or locking.

A checksum-less historical row is **unverified**, not proof of unchanged source.
After reviewing the applied artifacts, use the runner's explicit
`adoptChecksums()` or `baseline(names)` APIs. Both take the migration lock;
neither overwrites an existing digest. A baseline records execution without
running the migration body, so it requires evidence that the schema already
matches.

`createHardenedRunner` and `runMigrationCli` preserve the previous Titan journal,
lock and function-source checksum format for existing deployments. Its
trust-on-first-use and rollback-drift behavior remain compatibility policies;
new applications should use `createMigrationRunner`. Legacy error constructors
are exported as `LegacyMigrationLockError` and `LegacyMigrationChecksumError`.

## Stack-owned migrations {#stack-owned-migrations}

A database dependency does not authorize schema changes. Declare one migration
owner by its application alias; the database name and package directory can differ:

```typescript
apps: [{ name: 'api-service', cwd: 'apps/api', bootstrap: 'src/bootstrap.ts' }],
infrastructure: {
  services: {
    postgres: {
      preset: 'postgres',
      config: {
        databases: {
          api: {
            migrate: [
              {
                app: 'api-service',
                config: 'src/database/portal.migrations.ts',
                releaseConfig: 'dist/database/portal.migrations.js',
              },
              {
                app: 'api-service',
                config: 'src/database/market.migrations.ts',
                releaseConfig: 'dist/database/market.migrations.js',
              },
            ],
          },
        },
      },
    },
  },
}
```

A single binding can be an object instead of an array. The `MigrationBinding` type
is exported from `@omnitron-dev/omnitron`. Each module exports the existing
`defineMigrationConfig` shown above. Its history adapter, checksum encoding and
lock remain independent; the array specifies execution order, not a merged journal.

`config` is relative to the application's declared `cwd`. The ordinary package
build must emit `releaseConfig` inside its compiled payload. Selected local releases
and remote deployments use that exact member of the verified artifact. Missing,
changed or escaping members refuse execution; an imported alias keeps its producer's
package. There is no fallback to a source checkout or another migrator.

The same normalized plan drives local startup, remote deployment and diagnosis.
Before provisioning, the local stack validates ownership, paths and resolved
connection destinations. Before the first migration connection, every config is
imported and its definitions are resolved in an isolated child. Definition factories
must only load definitions; `connect()` owns connection creation. Execution then uses
`executeMigrationOperation` from the application's own SDK. SQL and connection
callbacks can still fail at runtime; preflight is not proof that a migration will
succeed.

A config receives the complete resolved `DATABASE_URL`, including TLS and session
options. The database path must match the declared database. Query options cannot
replace the URL's host, port, database or credentials. Conflicting owners of the same
resolved destination refuse the plan. Managed vault resolution remains part of the
stack's existing environment contract; secrets never travel as command arguments.

Migration preparation validates `settings.appEnv` against every application in the
stack before selecting migration owners. Non-migrating applications may have their
own environment overrides; an unknown application name still refuses the plan.
Each selected migrator receives only its own resolved application environment,
including managed secrets, rather than the environment of other stack members.

All requested programs are prepared before executing any. A failed migration blocks
candidate application activation, and an interrupted migration is never retried
automatically. Previously committed registries remain committed: there is no global
transaction across registries or databases. Use compatible schema changes, backups,
and `status`/`verify` before deciding how to resume.

Explicit migration owners on remote stacks must occupy one unambiguous node, processed
before consumers. Several owners spread over different nodes are refused before
provisioning: the current deployment path has no global migration barrier. A replicated
application is not silently reduced to an arbitrary migration owner.

### Existing scripts {#existing-scripts}

`migrate: true` preserves the conventional `src/database/migrate.ts` →
`dist/database/migrate.js` program, with the database name as its application alias.
For this compatibility spelling, an omitted/root `cwd` retains `apps/<database>`;
another declared `cwd` takes precedence. The script receives `DATABASE_URL` and the
original producer's app-prefixed connection fields. This legacy contract cannot
preserve URL query options and refuses them rather than dropping TLS or routing
settings. `migrationDir`, which never controlled execution, is refused with a remedy
to declare an explicit binding.

Absent or false opt-in means no migration. Remote nodes no longer infer permission
from `DATABASE_URL` or the presence of a conventional script. Legacy boolean bindings
describe each node's local database; use an explicit owner for a shared database.
Non-owning node allocations never provision or migrate their controller's services.

### Preview and diagnosis {#preview-and-diagnosis}

For a registered stack, migrations run through the daemon's `OmnitronProject`
review and execution contract (`reviewStackMigrations`, `migrateStack`,
`getStackMigration`):

```bash
# 1. Inspect resolved owners, migration bindings and review digest without DB writes:
omnitron --json infra migrate --stack sample/dev --dry-run

# 2. Stop applications while keeping database infrastructure online:
omnitron --json stack stop sample dev --keep-infrastructure --dry-run
omnitron --json stack stop sample dev --keep-infrastructure --review <stop-digest>

# 3. Execute that exact reviewed plan with a fresh operation UUID:
omnitron --json infra migrate --stack sample/dev \
  --review <migration-digest> \
  --request-id <operation-uuid>

# 4. Inspect an existing operation receipt without executing or releasing it:
omnitron --json infra migrate --stack sample/dev --status <operation-uuid>

# 5. Review and execute prepared local release migrations with a per-program ledger:
omnitron --json infra migrate --stack sample/dev --release <release-id> --ledger migration-ledger.json --dry-run
omnitron --json infra migrate --stack sample/dev --release <release-id> --ledger migration-ledger.json \
  --review <migration-digest> --request-id <operation-uuid>
```

Adding `--release <id> --ledger <file>` (ordered JSON array up to 512 KiB per
migration program) routes through `OmnitronProject.reviewReleaseMigrations` and
`migrateRelease`, validating each program ledger against retained PostgreSQL
bindings, reviewing at most one read-only gateway mount change
(`gatewayTransition`, `activationAuthorized: false`), reporting active resource
conflicts *before* application shutdown (and rechecking immediately before
execution), and admitting reviewed unknown-dump bypass only on a provably retired
PostgreSQL container (`retiredBackup`).

A bare `omnitron infra migrate --stack <project>/<stack>` without `--dry-run`,
`--status`, or both `--review <sha256>` and `--request-id <uuid>` is refused
before opening any database connection. Reusing an existing `--request-id` never
replays a migration; inspect its state with `--status <uuid>` instead. Optional
`[app]` narrows the review or execution to one application alias. `--status`
exits nonzero whenever the receipt's `state` is not `succeeded`.

Without `--stack`, on a standalone ecosystem with no registered stack migration
policy, `omnitron infra migrate [app] [--dry-run]` resolves workspace packages
with a `migrate` script and runs `pnpm run migrate` once per package in
dependency order. An explicit `migrate: false` policy never falls through to
workspace scripts.

Console and CLI stack diagnosis show owners and program availability without executing
configs or opening a database connection. Database access, schema compatibility and
migration completion remain separate evidence. Runtime workers should inspect their
required schema through the read-only runner API instead of applying DDL at startup.

## Check a return release before the first write {#post-write-recovery}

Suppose a new release adds a column and starts writing it. The previously
running application may no longer understand the stored rows. Review three
issued releases before scheduling a rehearsal.

| Role | Question |
| --- | --- |
| `incumbent` | Which release currently serves traffic? |
| `candidate` | Which migration files does the proposed release add? |
| `recovery` | Which return release can preserve that history after writes begin? |

The server-side entry point `@omnitron-dev/omnitron/recovery-review` reads
local Git sources, manifests and archives. This helper returns the migration
paths to examine in QA.

```typescript
import {
  reviewPostWriteRecovery,
  type RecoveryReviewRequest,
} from '@omnitron-dev/omnitron/recovery-review';

export async function migrationsToRehearse(input: RecoveryReviewRequest) {
  const review = await reviewPostWriteRecovery(input);
  return review.addedMigrations;
}
```

Supply `registeredRoot` as the absolute physical configuration directory
and `apps` as the complete list of artifact aliases, including static payloads.
Each role needs its own `release`, `manifestSha256`, `storeRoot` and
`sourceRoot`. Use the issued manifest bytes and a clean source checkout
with the same configuration prefix as the registered project.

A mismatch can identify unrecorded files, absent sources or changed checksums.
Retain the original inventories and investigate the affected role.
`reviewHistoricalMigrationScope` can explain the historical producer boundary
for a supported packer. It grants no permission to deploy.

The same `@omnitron-dev/omnitron/recovery-review` entry point also exports the
handler-recovery and transcript verification helpers used during offline
qualification:

- `prepareHandlerRecovery(request)` and `stageHandlerRecoveryInputs(request, staging)`
  validate and stage handler-change inputs across the three roles.
- `reviewHandlerRecovery(request, proof)` checks the staged recovery plan
  against captured replay evidence (`HandlerReplayEvidence`).
- `reviewEsbuildInputs(request)` validates pinned esbuild profile inputs
  (`EsbuildProfile`, `EsbuildPins`) across release artifacts.
- `verifyRecoveryTranscript(input)` verifies a recorded recovery transcript
  against expected qualification outcomes (`RecoveryQualificationExpected`).

A successful source review still leaves a data compatibility question.
Run the recovery qualification Pipeline in isolated QA, exercise the new
writes and check the return release against those rows. Keep the successful
run ID and probe commit (`probeCommit` accepts full lowercase 40-character SHA-1
or 64-character SHA-256 Git OIDs in both Console and `reviewedDeploymentRecovery`).
See the [release evidence requirements](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/README.md#check-three-issued-releases-offline).

## Reviewed additive PostgreSQL migrations and data owner {#reviewed-additive-postgres-migrations}

Ordinary `preserve` and `seamless` deployment checks reject additions to
migration history. To apply a reviewed additive PostgreSQL migration across an
immutable active release **A** (incumbent), a prepared candidate **B** and a
distinct prepared return release **C** (sharing B's migration history and
static files while able to serve data written by B), use `pnpm exec xec migrate-release`
together with an independently installed PostgreSQL data owner on the recipient.

### Prerequisites {#reviewed-additive-prerequisites}

- Separate application and migration database logins with external control over
  all writers.
- A verified restore point and audit storage on the controller.
- Isolated full and interrupted QA rehearsal evidence (including replay) produced
  by a reviewed Pipeline definition and checked before enrollment.
- Existing deployments keep their current migration policy until explicitly
  enrolled; the CLI cannot register a data owner on a host.

### Operator workflow {#reviewed-additive-workflow}

1. **Stage a same-SDK return release (when needed):** use
   `pnpm exec xec recovery-handlers --dry-run` (then `--review <digest>`) to
   stage reviewed TypeScript handler replacements against commit B into a
   private Git ref (`refs/omnitron/recovery/handlers-<review>`), export with
   `xec recovery-export`, and issue with `xec recovery-issue`. Verify incumbent
   historical migration programs independently with `reviewRegistryCliRelease`
   from `@omnitron-dev/omnitron/recovery-review`.
2. **Qualify the release set:** `pnpm exec xec migrate-release plan` writes a
   manual Pipeline definition for releases A, B and C and the protocol-3 probe
   commit (add `--approval` and `--approval-sha256` consistently across `plan`,
   `enrollment`, `review` and `apply` when using a handler delta).
3. **Export and compare enrollment inputs:** after the QA Pipeline succeeds,
   `pnpm exec xec migrate-release enrollment` exports the qualification digest
   and owner fingerprint (`deploymentAuthorized: false`) before binding the
   host's data owner.
4. **Review and apply:** run `pnpm exec xec migrate-release review`, inspect the
   returned `digest`, then execute `pnpm exec xec migrate-release apply` with
   `--review <digest>` and a fresh lowercase `--operation-id <uuid>`.

| Disposition | Meaning |
| --- | --- |
| `accepted` | Candidate B passed verification and stable readiness (`3` consecutive healthy windows). |
| `returned` | Incumbent A resumed on the original verified schema, or return release C passed verification on the advanced schema. |
| `cancelled` | Initial writer fence was refused with proof of no change. |
| `held` | No proven next action exists; preserve the reservation and inspect via `xec migrate-release status --operation-id <uuid>`. |

### Data owner API — `@omnitron-dev/omnitron/recovery-review` {#data-owner-api}

`@omnitron-dev/omnitron/recovery-review` exports the host-side PostgreSQL data
owner primitives used by enrolled recipients (`OmnitronPreservedDataOwner` over
a private `0600` Unix socket under `$OMNITRON_HOME/migration-owner/owner.sock`):

| Export | Responsibility |
| --- | --- |
| `createPostgresDataOwner` / `serveMigrationDataOwner` | Bind an approved `MigrationContext` (`qualification`, `layout`), operation UUID, `MigrationDataHost` and `PostgresMigrationStore` to the local authenticated Netron owner socket |
| `PostgresMigrationFence` / `readPostgresMigrationBarrier` | Fence PostgreSQL writer roles across databases and read barrier state |
| `PostgresMigrationStore` / `observePostgresMigration` | Persist durable command receipts, verify monthly partitions and observe physical schema/history state |
| `createPreservedMigrationRunner` / `migrationReviewDigest` | Execute reviewed preserved-migration transitions and compute canonical SHA-256 review digests |
| `reviewRegistryCliRelease` | Verify historical registry-issued migration programs against source, SDK and lockfile pins (`RegistryCliReleaseRequest`) |

See the [installed data owner contract](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/PRESERVED-MIGRATIONS.md)
for failure modes, reconciliation rules and recovery boundaries.

## Programmatic use and responsibility boundaries {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` is the CLI's reusable operation
layer. It owns connection cleanup and returns integrity information. Direct
runners expose `up`, `upTo`, `down`, `reset`, `inspect`, `baseline` and
`adoptChecksums`. `createMigrationRunnerWithPlugins` adds lifecycle hooks without
changing the execution engine. Use `migrationSqlClient(db)` for parameterized SQL
on the runner's current connection. `loadMigrationFiles(directory)` shares the
Node file loader with the compatibility CLI and preserves explicit exported
checksums. `migrationLockKey(databaseName)` reproduces that CLI’s historical lock
identity for startup hooks; keep the same identity across all entry points.

Kysera remains independently installable and owns persistence mechanisms.
Titan adds DI, connection lifecycle and ambient transaction context. Omnitron
adds operational defaults, commands and diagnostics. Applications own schema
changes and domain-specific data transformations. The Console consumes RPC
results; it has no migration engine and never owns database credentials.

For recovery and notification delivery, see [Operational diagnostics](diagnostics.md).
