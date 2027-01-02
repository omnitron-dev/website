---
id: "omnitron/configuration"
slug: "/docs/omnitron/configuration"
sidebar_position: 7
title: Configuration
description: Every field of omnitron.config.ts, defineEcosystem(), defineSystem().
---

# Configuration

One repository is one [project with many stacks](./projects.md). Use the root
configuration for shared application definitions; additional configurations can
contribute named stacks without creating additional projects.

Omnitron is driven by two files:

| File | Purpose | Imports |
| ---- | ------- | ------- |
| `omnitron.config.ts` (repo root) | **Ecosystem** — what apps exist, stacks, infrastructure | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (per-app) | **System** — what processes the app runs | `defineSystem({ ... })` |

The ecosystem exports data or a factory as `default`; the bootstrap exports its
system definition. The ecosystem loader checks the selected project directory for
`omnitron.config.ts`, then `.js`, then `.mjs`. An explicit file can be selected with
`loadEcosystemConfigFile`. The daemon reads each app's bootstrap at launch.

Verified against `apps/omnitron/src/config/` (types.ts, define-ecosystem.ts,
define-system.ts, defaults.ts).

## `defineEcosystem(config)` — `omnitron.config.ts` {#defineecosystemconfig--omnitronconfigts}

```typescript
import { fileURLToPath } from 'node:url';
import { defineEcosystem } from '@omnitron-dev/omnitron';

export default defineEcosystem({
  project: 'my-monorepo',
  apps: [{
    name: 'api',
    cwd: fileURLToPath(new URL('./apps/api/', import.meta.url)),
    bootstrap: fileURLToPath(new URL('./apps/api/dist/bootstrap.js', import.meta.url)),
  }],
});
```

The supervisor, monitoring and logging use their defaults when their configuration sections are omitted.

### Factories and fresh configuration reads {#factories-and-fresh-configuration-reads}

An async factory can separate build inputs from runtime secrets:

```typescript
import { readFile } from 'node:fs/promises';
import { defineEcosystem } from '@omnitron-dev/omnitron';
import type { EcosystemPhase } from '@omnitron-dev/omnitron/config';
import { selectedApplication } from './selected-registration.js';

export default async ({ phase }: { phase: EcosystemPhase }) => defineEcosystem({
  apps: [{
    name: 'api',
    ...selectedApplication,
    ...(phase === 'runtime' && {
      env: { API_TOKEN: (await readFile(new URL('./.local/api-token', import.meta.url), 'utf8')).trim() },
    }),
  }],
});
```

`runtime` is the default phase. The ordinary release builder supplies `release`;
it does not need to read the example's token. The example's selected application
must still declare a bootstrap, script or exact release reference. Build inputs
and imported registrations participate in [source admission](./releases.md).

Every read evaluates the actual file and its full native import graph in a new,
short-lived process. Changing a transitive import takes effect on the next reload;
there is no retained ESM or CommonJS cache from an earlier selection. TypeScript,
`import.meta.url`, `createRequire`, the invoking working directory and the current
environment preserve their normal meanings. Relative app paths are subsequently
anchored to the configuration directory; an explicit absolute `cwd` is retained.

The factory returns plain declarative objects, arrays and finite primitive values.
Optional `undefined` values are preserved. Functions inside the result, accessors,
class instances, cycles, symbols and bigint values are refused rather than silently
removed or coerced. Put executable lifecycle hooks in `defineSystem`, not in the
ecosystem result. A factory must not start services or rely on changing the
controller's `process.env`: its process exits after the read. Configuration remains
trusted executable code with filesystem and network access; this isolation controls
freshness and lifetime, not permissions.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` defaults to 60 seconds and accepts a positive value
up to ten minutes. Definition and ecosystem reads use the same child lifecycle:
the caller waits for the result and process exit, a deadline kills the reader, and
parent disconnection ends a pending asynchronous read. Output is private and
limited to 1 MiB; the returned data is limited to 16 MiB. Failures retain a bounded,
credential-redacted reason and cause. Import output does not contaminate CLI JSON.

### Top-level fields — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Field          | Type                                                       | Required | Default                              |
| -------------- | ---------------------------------------------------------- | :------: | ------------------------------------ |
| `project`      | `string`                                                   |          | —                                    |
| `apps`         | `IEcosystemAppEntry[]`                                     |    ✓     | —                                    |
| `stacks`       | `Record<StackName, IStackConfig>`                          |          | —                                    |
| `infrastructure` | `InfrastructureConfig`                                   |          | —                                    |
| `gateway`      | `{ port?, configDir?, image? }`                            |          | port `8080`, image `openresty/openresty:alpine` |
| `supervision`  | `{ strategy, maxRestarts, window, backoff }`               |          | one_for_one / 5 / 60 000 ms / expo (optional in `defineEcosystem`, populated on resolved `IEcosystemConfig`) |
| `monitoring`   | `{ healthCheck, metrics }`                                 |          | 15 s / 5 s (optional in `defineEcosystem`, populated on resolved `IEcosystemConfig`) |
| `logging`      | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |          | info / 50 MB / 10 / true / 14 days (optional in `defineEcosystem`, populated on resolved `IEcosystemConfig`) |

`StackName` is `'dev' | 'test' | 'staging' | 'prod' | string`.

### `IEcosystemAppEntry` {#iecosystemappentry}

Each entry in `apps[]`:

```typescript
interface IEcosystemAppEntry {
  name:           string;
  bootstrap?:     string;      // bootstrap mode (preferred)
  script?:        string;      // classic mode (legacy)
  releaseFrom?:   ReleaseArtifactReference; // { readonly release: string; readonly manifestSha256: string; readonly app: string }
  releaseEntry?:  string;      // compiled entry path inside an installed release artifact
  requestOnlyEntry?: string;   // compiled request-only entry for shifted-port migration verification
  releaseRoot?:   string;      // physical root directory marking an installed release boundary
  enabled?:       boolean;     // default true
  critical?:      boolean;     // daemon shuts down if this crashes past maxRestarts
  dependsOn?:     string[];    // start order
  env?:           Record<string, string>;
  cwd?:           string;      // auto-stamped to project dir
  restartPolicy?: IRestartPolicy; // supports afterExhaustion: 'manual' | 'retry'
  startupTimeout?: number;
  watch?:         string | IWatchConfig | false;
  staticCheckoutFiles?: string[]; // exact cwd-relative tracked static browser assets on classic watch:false apps eligible for sdk reattest
  readiness?:     AppReadinessConfig;
  internalServices?: InternalServicePlan; // owner-generated internal-group launch pins; forbidden in project input
}
```

| Field           | Purpose                                                                   |
| --------------- | ------------------------------------------------------------------------- |
| `name`          | Unique app id — used by every CLI command                                 |
| `bootstrap`     | Source or compiled bootstrap path, relative to `cwd` or absolute                |
| `script`        | Path to a classic `main.ts` (legacy single-process apps)                 |
| `enabled`       | `false` skips during `startAll`                                          |
| `critical`      | Crashing past `maxRestarts` brings the **daemon** down                   |
| `dependsOn`     | Wait until these apps report healthy before starting this one            |
| `env`           | App-level env merged over process env                                    |
| `cwd`           | Base for relative paths; auto-stamped to the config's directory          |
| `restartPolicy` | Per-app override of ecosystem `supervision` (including `afterExhaustion: 'manual' \| 'retry'`) |
| `releaseFrom`   | `ReleaseArtifactReference` (`{ release, manifestSha256, app }`) importing a verified producer release artifact |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | Compiled entry point, request-only verification entry and installed boundary root for release-backed apps |
| `startupTimeout`| Max ms for ready handshake before treated as failed (defaults: `60_000` ms for bootstrap children, `30_000` ms for classic `script` apps) |
| `watch`         | Dev-mode file watching: string=directory; full config; or `false`        |
| `staticCheckoutFiles` | Exact cwd-relative tracked static browser assets (`.css`, `.png`, `.jpg`/`.jpeg`, `.webp`, `.gif`, `.ico`, `.woff`, `.woff2`) on classic `watch: false` apps eligible for checkout-only `omnitron sdk reattest` |
| `internalServices` | Owner-generated `InternalServicePlan` carrying pinned isolated-network container and endpoint metadata for installed workers; rejected if supplied in project configuration |

An ecosystem entry describes one application. Declare replica counts on the
individual `defineSystem` process entries with `processes[].instances`; a classic
`script` entry starts one process. There is no application-wide `instances`
override. A non-unit multiplier in an existing configuration is rejected before
lifecycle changes instead of silently starting fewer processes than requested.
Runtime pool resizing uses `omnitron scale <app> <count> --process <pool>` and does
not rewrite the declared topology.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` contains 1–16 uniquely named checks. `intervalMs` (1–300 seconds,
default 5 seconds) bounds result reuse; `timeoutMs` (100 ms–10 seconds, default
3 seconds) bounds each HTTP check. HTTP probes declare `url`, optional successful
`expectedStatus`, and optional `expect` with 1–16 exact JSON scalar fields.
One heartbeat probe per classic application declares `file` relative to `cwd`
and `maxAgeMs` (1 second–24 hours). Combine multiple domain checks in that report.
Bootstrap applications report completed work through `hooks.onHealthCheck`.
See [readiness and heartbeat examples](./diagnostics.md#classic-services-and-completed-work).

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

The filesystem watcher compares whole path segments: `['test']` excludes a test
directory; `['test/**']` is not a glob and matches no segment. Defaults include
`node_modules`, `dist`, `.git` and test directories. Bootstrap source changes use
the compiler's import graph, including workspace libraries. See the
[development recipe](./recipes.md) for both watcher modes.

Watch is an application policy within a shared owner. Installed releases are
excluded from both watchers and source compilation, even when other applications
use development mode. Their `releaseRoot` marks the installed execution boundary;
launch receipts and integrity checks still authenticate its files. Do not add
`releaseRoot` to a source entry to bypass release admission.

`watch: false` suppresses automatic rebuilding and restarting for a source entry;
an explicit restart still compiles its current TypeScript sources. Disabling watch
awaits watcher disposal and cancels queued automatic restarts. Enabling it
reconciles changes made while it was disabled, without requiring another edit.

If an application is explicitly redefined while a restart is already stopping it,
the earlier restart request is cancelled, including an identical redefinition.
The application remains stopped with its current definition; inspect it and start
it explicitly. Disabling global watch alone lets an already admitted restart
finish when the application's definition is unchanged.

Stopping and resuming an installed stack retains its verified release independently
of this watch policy. These guarantees require an updated execution owner; updating
only the controller cannot change the watcher already loaded in an older owner.

### `IStackConfig` {#istackconfig}

A stack scopes an environment within a project. Boot and automatic recovery
admit enabled stacks independently: local Docker availability does not gate
remote attachment or stacks using external infrastructure. Provisioning failures
remain attached to the affected stack, which retries with its own exponential
backoff from one to fifteen minutes. Running and degraded stacks stay under
application supervision; recovery does not restart them wholesale.

```typescript
interface IStackConfig {
  infrastructureOwnership?: 'stack' | 'controller' | 'external';
  managedOrigin?:      { project: string; stack: string };
  managedServiceGroups?: ReadonlyArray<{ app: string; service: string; group: string }>; // controller-generated allocation metadata for isolated internal groups
  installedHandoff?:   ManagedHandoff;
  type:               'local' | 'remote' | 'cluster';
  watch?:             boolean;
  nodes?:             IStackNode[];
  infrastructure?:    Partial<InfrastructureConfig>;
  settings?:          IStackSettings;
  apps?:              string[] | 'all';
  portRange?:         { start: number; end: number };
  serviceOverrides?:  Record<string, IServiceOverride>;
  capacity?:          StackCapacity; // opt-in shared traffic & replica reserve budget
  release?:           StackReleaseRequirements;
}
```

| Field             | Effect                                                                              |
| ----------------- | ----------------------------------------------------------------------------------- |
| `type`            | `local` — single host; `remote` — single remote host; `cluster` — multi-node       |
| `infrastructureOwnership` | `stack` (default) owns provisioning/migrations; `controller` is a generated non-owning node allocation; `external` uses explicitly configured existing services |
| `managedOrigin`   | Required source project/stack binding for `controller` allocations; never inferred from a project basename |
| `managedServiceGroups` | Controller-generated `{ app, service, group }` bindings propagated to node allocations for [isolated internal service groups](./infrastructure.md#isolated-internal-service-groups) |
| `watch`           | Default `true` for managed source apps; disable explicitly when required                                        |
| `nodes`           | For `remote`/`cluster`: list of `IStackNode` participants                          |
| `infrastructure`  | Per-stack override of ecosystem `infrastructure`                                   |
| `settings`        | Container prefix, port offsets, env, log level                                     |
| `apps`            | `'all'` or explicit list — which ecosystem apps run in this stack                  |
| `portRange`       | Auto-allocate ports for stack services within this window                          |
| `serviceOverrides`| Per-service override of declared infrastructure (`external`, `docker`, `bareMetal`, `startupTimeout`, `critical: true`, `internalProbeAuth: 'basic' \| 'digest'`, `disabled`) |
| `capacity`        | Opt-in `StackCapacity` (`apps`, `peakConnections`, `peakRequestsPerSecond`, `connectionsPerNode`, `requestsPerSecondPerNode`, `headroomPercent`, `reserveNodes`, optional `monthlyCostPerHost`) used by `omnitron topology capacity` and rolling-deployment pause admission |
| `release`         | `StackReleaseRequirements`: `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote`, `verifiedOn`, `attest?: { provision?: boolean }` |
| `installedHandoff`| Recipient-local verified release installation pointers (never supplied over handoff RPC) |

Non-owning modes apply only to local application allocations. They retain explicit application connection settings, reject stack-level infrastructure declarations and `serviceOverrides`, and ignore ecosystem infrastructure defaults that may belong to other stacks. Requirement discovery does not authorize a node to create replacement services or run their migrations. See [infrastructure ownership](./infrastructure.md#infrastructure-ownership).

### `IStackNode` {#istacknode}

```typescript
interface IStackNode {
  nodeId?: string;                                 // registered node ID; required for clustered lifecycle effects
  host:    string;
  port?:   number;                                 // daemon port; default 9700
  role:    'app' | 'database' | 'cache' | 'gateway' | 'worker' | 'master';
  apps?:   string[];                               // default 'all'
  ssh?:    { user?; privateKey?; port? };
  label?:  string;
}
```

Each remote node runs its own omnitron daemon (typically as a
**slave**). The master daemon coordinates state replication via
the `OmnitronSync` service.

### `IStackSettings` {#istacksettings}

```typescript
type StackEnvValue = string | { readonly secret: string };

interface IStackSettings {
  redisDbOffset?:              number;   // stack gets non-overlapping Redis DB range
  containerPrefix?:            string;   // default `${project}-${stack}`
  env?:                        Record<string, StackEnvValue>;
  appEnv?:                     Record<string, Record<string, StackEnvValue>>; // per-app env/secret overrides
  logLevel?:                   'fatal'|'error'|'warn'|'info'|'debug'|'trace';
  portOffsets?:                { postgres?, redis?, minio? };
  deploymentLeaseWaitSeconds?: number;
  maintenance?:                { noticeSeconds?: number; etaSeconds?: number; disabled?: boolean };
}
```

Port offsets let you run `dev` and `staging` stacks side-by-side
on the same host:

```typescript
stacks: {
  dev:     { type: 'local', settings: { redisDbOffset: 0,  portOffsets: { postgres: 0,  redis: 0,  minio: 0 } } },
  staging: { type: 'local', settings: { redisDbOffset: 5,  portOffsets: { postgres: 10, redis: 10, minio: 10 } } },
}
```

### `supervision` — restart policy {#supervision--restart-policy}

```typescript
supervision: {
  strategy:     'one_for_one' | 'one_for_all' | 'rest_for_one';
  maxRestarts:  number;
  window:       number;            // ms
  backoff:      IBackoffOptions;   // from titan-pm
}
```

| Strategy        | Behaviour                                                          |
| --------------- | ------------------------------------------------------------------ |
| `one_for_one`   | Restart only the crashed app; others continue                      |
| `one_for_all`   | Restart all apps when one crashes (atomic stack restart)           |
| `rest_for_one`  | Restart the crashed app + every app started after it (cascade fix) |

Defaults: `one_for_one` / `5` restarts / `60 000` ms window /
exponential backoff `{ initial: 1 000, max: 30 000, factor: 2 }`.

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
  // alertSink?: { app: string; service: string; method: string; host?: string }
}
```

| Field                     | Effect                                          |
| ------------------------- | ----------------------------------------------- |
| `healthCheck.interval`    | How often probes run (default 15 s)             |
| `healthCheck.timeout`     | Per-probe deadline (default 5 s)                |
| `metrics.interval`        | Sample cadence (default 5 s)                    |
| `metrics.historyMaxAge`   | Persistent history duration (`7d` by default); Titan validates the duration. On managed masters with virtual `storageRoots`, `ControllerMetricsStorage` protects host reserves and adapts archive cadence ([observability](./observability.md#virtual-host-reserve-protection)) |
| `metrics.retention`       | Legacy numeric setting; does not control the persistent store |
| `alertSink`               | Optional Netron delivery target `{ app, service, method, host? }` for daemon alerts |

### `logging` {#logging}

```typescript
logging: {
  level:    'info',            // fatal | error | warn | info | debug | trace
  maxSize:  '50mb',            // per-app file size threshold
  maxFiles: 10,                // rotated files to keep
  compress: true,              // gzip rotated files
  databaseRetentionDays: 14,   // age limit for rows in the `logs` table
}
```

`maxSize` and `maxFiles` bound the rotated **files** on disk.
`databaseRetentionDays` bounds the **table** — a different store with a
different failure mode, and until it existed the table had no bound at all: the
development host reached 13 GB of `logs`. Two weeks is long enough to
investigate an incident from the weekend and short enough that the table stops
being the largest thing on the disk.

Retention deletes rows; it does not shrink the file. Postgres keeps the freed
pages inside the table and reuses them, so a table that has been large stays
large on disk — `doctor` reports that separately as `db.bloated` and tells you
to reclaim it with `VACUUM FULL` or `pg_repack`. A `logs` table far bigger than
its live row count means retention is working and the space is simply not being
returned.

The daemon turns retention **off** when the key is absent from the config it
receives — a wrong default chosen inside the collector would delete history
nobody asked it to delete. Configs loaded the normal way carry the default
above; one assembled by hand does not.

Per-app overrides live in `IAppDefinition.observability.logging`
(see `defineSystem` below).

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

When configured, Omnitron provisions an OpenResty/Lua gateway
container per stack — reverse proxy, maintenance mode (driven
from Redis), rate limiting, future PoW captcha.

## `defineSystem(definition)` — per-app `bootstrap.ts` {#definesystemdefinition--per-app-bootstrapts}

```typescript
import { defineSystem } from '@omnitron-dev/omnitron';

export default defineSystem({
  name:    'api',
  version: '1.0.0',
  processes: [
    {
      name:   'http',
      module: './modules/http.module.js',
      transports: { http: { port: 3000 } },
      health:     { enabled: true },
    },
    {
      name:   'worker',
      module: './modules/worker.module.js',
      instances: 3,
      scaling: { strategy: 'auto', maxInstances: 10, targetCPU: 70 },
    },
  ],
  observability: { metrics: true, logging: { level: 'info' } },
});
```

### Top-level fields — `IAppDefinition` {#top-level-fields--iappdefinition}

| Field            | Type                                                                                                                                | Required |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------- | :------: |
| `name`           | `string`                                                                                                                            |    ✓     |
| `version`        | `string`                                                                                                                            |    ✓     |
| `processes`      | `IProcessEntry[]` — must contain ≥ 1                                                                                                |    ✓     |
| `requires`       | `IAppRequirements` *(deprecated; use `omnitronConfig.infrastructure` in `config/default.json`)*                                    |          |
| `auth`           | App-level auth manager / JWT config                                                                                                 |          |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |          |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                       |          |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                              |          |
| `omnitronConfig` | `OmnitronAppConfig` — declarative infra (database, redis, s3, custom services)                                                      |          |
| `env`            | `Record<string, string>`                                                                                                            |          |
| `cwd`            | `string`                                                                                                                            |          |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                  |          |

### `IProcessEntry` — the heart of `defineSystem` {#iprocessentry--the-heart-of-definesystem}

Each entry becomes exactly one fork (or a pool of N forks when
`instances > 1`).

```typescript
interface IProcessEntry {
  name:            string;
  module:          string;     // path to the @Module file
  critical?:       boolean;
  instances?:      number;     // > 1 = PM pool with load balancing
  topology?:       { expose?: boolean; access?: string[] };
  transports?:     { http?: IHttpTransportConfig; websocket?: IWebSocketTransportConfig };
  rateLimit?:      ProcessRateLimit; // shared HTTP + WS TransportRequestLimiter per worker
  auth?:           IAppDefinition['auth'] | false;
  health?:         { enabled?, interval?, timeout?, retries? };
  startupTimeout?: number;     // default 60_000 for bootstrap children (30_000 for classic script apps)
  scaling?:        { strategy?, maxInstances?, targetCPU?, targetMemory?, queueThreshold?, cooldownPeriod? };
  restartPolicy?:  IRestartPolicy;
  env?:            Record<string, string>;
  customRoutes?:   Array<{ method, pattern, handler }>;
  activation?:     'after-ready'; // defers activation via hooks.prepare until all workers & probes pass (single-instance only)
  hooks?:          /* same shape as IAppDefinition.hooks, plus prepare?: (app, signal) => Promise<PreparedOperation> */;
  observability?:  { metrics?, logging? };
}
```

#### Topology — cross-process service mesh {#topology--cross-process-service-mesh}

```typescript
processes: [
  // Worker exposes its @Service to other processes:
  { name: 'aggregator', module: './aggregator.module.js',
    topology: { expose: true } },

  // Consumer injects proxies to specific sibling services:
  { name: 'gateway', module: './gateway.module.js',
    topology: { access: ['AggregatorService'] } },
]
```

- `expose: true` — Omnitron auto-discovers `@Service` metadata
  from this process and registers a proxy in the application's private
  Netron context. Pools use load-balanced dispatch; singletons follow their
  current child process.
- `access: [...]` — list of Netron service names this process
  needs. Bootstrap injects proxies into DI under
  `createToken('topology:{ServiceName}')`.

Service names resolve within one application launch. Identical names in another
project or stack are independent; duplicate providers inside one application fail
startup. See [application service isolation](./topology.md#application-service-isolation).

`access` declares injected sibling proxies. Processes in one application share
its private service namespace. It does not create OS isolation or per-method
authorization between those siblings.

#### Transports {#transports}

```typescript
interface IHttpTransportConfig {
  port: number;
  host?: string;
  cors?: any;
  // ...
}

interface IWebSocketTransportConfig {
  port: number;
  host?: string;
  path?: string;
  // ...
}
```

Set `transports.http.port` or `.websocket.port` to expose Netron
on those protocols from this specific process.

#### Scaling (pool mode, `instances > 1`) {#scaling-pool-mode-instances--1}

```typescript
scaling: {
  strategy:        'auto' | 'fixed',
  maxInstances:    10,         // default: instances * 4
  targetCPU:       70,         // default: 70 (% per instance)
  targetMemory:    80,         // default: 80 (% heap)
  queueThreshold:  100,        // default: 10 pending RPC calls before scale-up
  cooldownPeriod:  60_000,     // default: 30_000 ms
}
```

`auto` strategy uses `titan-pm` autoscaler — the orchestrator
adds / removes workers based on the targets (defaulting to
`maxInstances: instances * 4`, `targetCPU: 70`, `targetMemory: 80`,
`queueThreshold: 10`, and `cooldownPeriod: 30_000` when omitted). `fixed` keeps
the declared `instances` count regardless of load.

#### Per-process auth {#per-process-auth}

```typescript
processes: [
  // Inherit app-level auth:
  { name: 'http', module: './http.js' },

  // Override:
  { name: 'metrics', module: './metrics.js', auth: false },  // explicitly no auth
  { name: 'admin',   module: './admin.js',
    auth: { jwt: { enabled: true, tokenCacheTtl: 60 } } },
]
```

`auth: false` explicitly disables; omitted inherits the app's
auth.

### `OmnitronAppConfig` — declarative infrastructure (per-app `config/default.json`) {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

Lives in `config/default.json` under the `omnitron` key (not in
`bootstrap.ts`):

```json
{
  "omnitron": {
    "database": true,
    "redis":    true,
    "s3":       { "bucket": "uploads", "quota": "10gb" },
    "services": {
      "discovery":     true,
      "notifications": true
    },
    "infrastructure": {
      "search": {
        "type": "daemon",
        "ports": { "http": 9200 },
        "env":   { "SEARCH_URL": "http://${host}:${port:http}" },
        "docker": { "image": "elasticsearch:8.11.0" }
      }
    }
  }
}
```

| Field             | Type                                                          |
| ----------------- | ------------------------------------------------------------- |
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }` (`dedicated` is not read; every app gets its own database in the stack's shared PostgreSQL container) |
| `redis`           | `boolean \| { prefix?, dedicated? }` (`dedicated` is not read; every app shares the stack's Redis container with an assigned DB index) |
| `s3`              | `boolean \| { bucket?, quota? }`                              |
| `services`        | `{ discovery?, notifications?, pricing? }`                    |
| `infrastructure`  | `Record<string, IServiceRequirement>` — custom containers     |

`services` switches on shared capabilities the daemon wires for you rather
than infrastructure it provisions:

| Flag | What it wires |
| ---- | ------------- |
| `discovery` | Registers the app with service discovery |
| `notifications` | Connects the app to the notifications Redis database |
| `pricing` | Injects `pricingRedis` — host, port, password and the **pricing app's own Redis database index** — so this app can read price data at the source instead of asking over RPC |

`pricing` is the one worth knowing exists: it is cross-app by design, the
database index is allocated by the daemon rather than written by you, and
nothing else gives an app a connection into another app's Redis.

Omnitron reads these, provisions missing infrastructure, and
injects resolved env vars (`DATABASE_URL`, `REDIS_URL`,
`SEARCH_URL`) into the app at startup. The app never hardcodes
infrastructure addresses.

→ Full reference: [Infrastructure](./infrastructure.md).

### Lifecycle hooks {#lifecycle-hooks}

App- and process-level `hooks` carry the same shape:

```typescript
hooks: {
  beforeCreate?: () => Promise<void>;
  afterCreate?:  (app: any, RootModule?: ModuleConstructor) => Promise<void>;
  beforeStart?:  (app: any) => Promise<void>;
  prepare?:      (app: any, signal: AbortSignal) => Promise<PreparedOperation>; // required when activation: 'after-ready'
  afterStart?:   (app: any) => Promise<void>;
  beforeStop?:   (app: any) => Promise<void>;
  afterStop?:    () => Promise<void>;
  onHealthCheck?: (app: any) => Promise<{
    status: 'healthy' | 'degraded' | 'unhealthy';
    checks?: Array<{ name: string; status: 'pass' | 'warn' | 'fail'; message?: string }>;
  }>;
}
```

Process-level hooks override app-level. For class module entries (including
named exports), `afterCreate(app, RootModule)` receives the exact loaded
`ModuleConstructor` passed to `Application.create` so worker-local bindings and
[`@omnitron-dev/omnitron/storage-bootstrap`](./infrastructure.md#storage-roots-and-batch-reservations)
share class identity without double-bundle mismatches (absent for factory or
namespace fallbacks; existing single-argument `afterCreate(app)` hooks remain
compatible). Use `beforeStart` for
schema sanity checks, `prepare` (with `activation: 'after-ready'` on single-instance
processes, in place of `afterStart`) to gate activation on verified worker and probe
readiness (when any process declares `activation`, default `shutdown.timeout`
becomes `15_000` ms / `PREPARED_SHUTDOWN_MS`), `afterStart` for cache priming,
`onHealthCheck` to surface custom checks to the health probe. Installed
bootstrap workers assigned to an isolated service group also receive
`observeInternalGroup?: (group: string) => Promise<RuntimeInternalGroupObservation>`
on the verified `InstalledRuntimeContext` (`RUNTIME_CONTEXT` from
`@omnitron-dev/omnitron/runtime`), returning pinned service status and
`workersReady: boolean` so background jobs can gate on confirmed peer workers. Return named
`checks` with actionable `message` values: arbitrary fields such as `details`
are not part of the process health contract. The daemon preserves check names
and messages for both CLI and Console. See [domain readiness](./diagnostics.md#domain-readiness).

### Custom routes {#custom-routes}

```typescript
processes: [{
  name: 'http',
  module: './http.module.js',
  transports: { http: { port: 3000 } },
  customRoutes: [
    { method: 'GET', pattern: '/healthz',
      handler: async () => new Response('ok', { status: 200 }) },
    { method: 'POST', pattern: '/webhooks/github',
      handler: async (req) => handleGithub(req) },
  ],
}]
```

Custom routes sit alongside the Netron-exposed services on the
same HTTP transport.

## Daemon config — `IDaemonConfig` (not project-config) {#daemon-config--idaemonconfig-not-project-config}

The daemon's own config — paths, ports, role, cluster, secrets,
health-monitor — is **not** in `omnitron.config.ts`. Defaults
are baked in (see [Daemon / config defaults](./daemon.md#daemon-configuration)).
Persist supported instance policy in `~/.omnitron/config.json` (or the selected
`OMNITRON_HOME`). CLI flags and environment variables override only the settings
they explicitly expose. These are startup settings, not live mutations.

```typescript
interface IDaemonConfig {
  socketPath:  string;     // ~/.omnitron/daemon.sock
  port:        number;     // TCP, default 9700
  host:        string;     // bind address; effectiveBindHost() defaults to 127.0.0.1 on master, 0.0.0.0 on slave when omitted
  advertiseHost?: string;  // advertised cluster host when different from bind address
  httpPort:    number;     // default 9800
  consoleBindHost?: string; // bind address for Console HTTP/WS listener
  pidFile:     string;     // ~/.omnitron/daemon.pid
  stateFile:   string;     // ~/.omnitron/state.json (legacy import path; live state is data/daemon-state.db)
  logDir:      string;     // ~/.omnitron/logs
  role:        'master' | 'slave';
  master?:     { host: string; port: number };
  sync?:       ISyncConfig;
  cluster?:    { enabled, discovery?: 'postgres' | 'redis' | 'static', clusterId?, recipientId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  wsMaxPayload?: number;   // max inbound WebSocket frame size in bytes (default 8 MiB)
  ownerRecovery?: { authorityFile: string }; // path to mode-0600 commissioned owner-recovery authority JSON (master only)
  requestRateLimit?: { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled?, whitelist?: string[] };
  httpRateLimit?:    { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled?, whitelist?: string[] }; // legacy alias
  releaseBuildConcurrency?: number;
  executionHost?:    { enabled: boolean; directory?: string }; // resident execution owner toggle and state dir
  files?:            { enabled?: boolean; roots?: Array<{ id: string; label: string; path: string; readOnly?: boolean; protectedPaths?: string[] }> };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, startupTimeoutMs?, ...retentionDays? }; // intervalMs defaults to 60 000 ms in DEFAULT_DAEMON_CONFIG
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
  terminal?: Partial<TerminalPolicy>; // programmatic IDaemonConfig startup policy
}
```

Three additional instance-level settings are stored in `SavedDaemonConfig`
(`~/.omnitron/config.json`) rather than on `IDaemonConfig` itself: `webapp?: boolean`
(whether to start the Console server automatically), `releaseStore?: ReleaseStoreConfig`
(S3-compatible artifact store `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`),
and `storageRoots?: StorageRootPolicy` (instance-local filesystem identities saved by
`omnitron storage roots`, initially seedable via `OMNITRON_STORAGE_VM_ROOT`,
`OMNITRON_STORAGE_BACKING_ROOT` and `OMNITRON_STORAGE_SCRATCH_ROOT`, never merged
into RPC-visible daemon settings, and also activating
[`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection) on
managed masters when configured in virtual mode).

### Database backup policy {#database-backup-policy}

Merge this field into the daemon's existing `config.json`, preserving its other
settings and private file permissions:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

The value is a positive integer in milliseconds, at most `86400000` (24 hours).
Omission selects 30 minutes. The same budget covers each local or Docker
PostgreSQL dump and restore, including streams, compression and durable file
publication. Invalid values refuse startup before backup RPC and schedules become
available. S3 object transfers and Tor archives do not use this setting.

Load a changed policy through a planned restart or a reviewed
[backend replacement](./backend-handoff.md). Read the effective
`databaseTimeoutMs` and the last scheduled pass with
`omnitron backup schedules --json`. The deadline includes time spent writing a
growing archive. At expiry, the diagnostic reports the phase and archive bytes
processed. For a gzip dump this count is compressed bytes. PostgreSQL reports
uncompressed transfer progress separately. Confirm that storage has room for
the whole archive when increasing the budget. SQL applied before a restore
expires can remain in the database. See [backup and restore](./cli.md#backups).

#### Exclude local databases from scheduled dumps {#scheduled-database-exclusions}

The 0.4.13 source adds `backups.scheduledDatabaseExclusions` to the daemon's
`config.json`. Set it to a list of exact
`project/stack/database` targets. An entry naming `project/stack` covers every
PostgreSQL database in that stack on this host. For example, a developer can
exclude a reproducible cache and a scratch environment while the existing hourly
schedule continues to protect the other databases.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

An omitted or empty list includes every eligible database. The daemon applies
the policy at startup to scheduled `all`, `full` and single-database passes.
Control-plane, daemon-state and other resource backups keep their normal scope.
After a reviewed restart or backend replacement, `omnitron backup schedules --json`
shows the loaded exclusions, the reachable databases they cover, and exclusions
recorded by each pass. Manual backup and restore still use the recorded database
origin. Scheduled rotation keeps archives belonging to an excluded database. It
also preserves older archives when their recorded origin could match an exclusion.
Other databases keep their normal rotation.

## Runtime DTOs (returned by RPC) {#runtime-dtos-returned-by-rpc}

These shapes appear in `omnitron status` JSON output and in
webapp data.

### `ProcessInfoDto` {#processinfodto}

```typescript
interface ProcessInfoDto {
  name:       string;
  pid:        number | null;
  status:     'stopped' | 'starting' | 'online' | 'stopping' | 'errored' | 'crashed';
  cpu:        number;
  memory:     number;
  uptime:     number;
  restarts:   number;
  instances:  number;
  port:       number | null;
  mode:       'classic' | 'bootstrap';
  critical:   boolean;
  workspace?: RuntimeStackScope | null; // { project: string; stack: string } | null
  release?:   unknown;
  generation?: string;
  watch?:      SourceWatchReading;   // build state, attempt, accepted & sanitized issue
  processes?: SubProcessInfoDto[];   // bootstrap mode
}
```

### `DaemonStatusDto` {#daemonstatusdto}

```typescript
interface DaemonStatusDto {
  version:      string;
  pid:          number;
  uptime:       number;
  apps:         ProcessInfoDto[];
  totalCpu:     number;
  totalMemory:  number;
  daemonMemory?: number;
  appsMemory?:   number;
  execution?:   unknown;
  build?:       unknown;
}
```

### `AggregatedMetricsDto`, `AggregatedHealthDto`, `LogEntryDto`, `AppDiagnosticsDto` {#aggregatedmetricsdto-aggregatedhealthdto-logentrydto-appdiagnosticsdto}

Defined in `src/config/types.ts` — refer there for exact field
shapes (`AggregatedHealthDto.apps[name]` also includes optional `observedAt`). The CLI and webapp consume them directly through the
typed `DaemonClient`.

## Validation {#validation}

`defineSystem()` validates synchronously at module load using `validateProcessTopology`
(also exported from `@omnitron-dev/omnitron` and `@omnitron-dev/omnitron/config`):

| Check                                         | Throws                                          |
| --------------------------------------------- | ----------------------------------------------- |
| `name` missing or non-string                  | `DefineSystemError`                             |
| `processes` empty                             | `DefineSystemError('At least one process must be defined')` |
| Non-plain or non-enumerable process descriptors | `DefineSystemError` (`validateProcessTopology`) |
| Process without `name`                        | `DefineSystemError('Every process must have a name')` |
| Process without `module`                      | `DefineSystemError('Process X must have a module path')` |
| Duplicate process name                        | `DefineSystemError('Duplicate process name X')` |
| HTTP port not integer 1–65535                 | `DefineSystemError('Process X has invalid HTTP port N')` |
| WebSocket port not integer 1–65535            | `DefineSystemError('Process X has invalid WebSocket port N')` |
| Fixed HTTP/WS port with `instances > 1` or overlapping bind addresses (`0.0.0.0`, `[::]`, canonicalized IPv6) | `DefineSystemError` (`validateProcessTopology`) |
| Invalid auto-scaling bounds (must satisfy `2 <= instances <= maxInstances`) | `DefineSystemError` (`validateProcessTopology`) |
| `activation: 'after-ready'` with `instances > 1`, missing `hooks.prepare` or combined with `afterStart` | `DefineSystemError` (`validateProcessTopology`) |
| `rateLimit` on a process with no HTTP/WS port or non-serializable policy | `DefineSystemError` (`validateRateLimits`) |

Invalid configs fail at `import('bootstrap.js')` — the daemon
surfaces the error and marks the app `errored`.

## Loader behaviour {#loader-behaviour}

`loadEcosystemConfig(cwd)` in `loader.ts` checks `omnitron.config.ts`,
`omnitron.config.js` and `omnitron.config.mjs` **directly inside `cwd`** — it
does not walk parent directories. When running `omnitron up`, resolution checks:

1. Explicit `--config <path>`.
2. Explicit `--project <name>` in the project registry.
3. Registered project matching `cwd` (`omnitron.config.ts` directly in `cwd`).
4. First registered project, then `loadEcosystemConfig(cwd)`.

User-defined stacks saved in `omnitron.stacks.json` in the project directory are
merged beneath declarations from `omnitron.config.ts` (`config.stacks` takes
precedence on name collisions). `@omnitron-dev/omnitron/config` also exports
`createOmnitronConfigSchema(z)` (Zod validator for the `omnitron` block in
`config/default.json`), `loadEcosystemConfigSafe`, `ECOSYSTEM_CONFIG_NOT_FOUND`,
`DEFAULT_ECOSYSTEM`, `DEFAULT_PORTS`, `CLI_VERSION` and `DAEMON_SERVICE_ID`.

`cwd` on `IEcosystemAppEntry` is auto-stamped to the directory of
the config that declared the app — relative paths inside the app
entry resolve against the project root, not the daemon's working
directory. Manual override is rarely needed.

## Recommended layout {#recommended-layout}

:::filetree{title="my-monorepo/"}
- `omnitron.config.ts` — defineEcosystem({...})
- `apps/`
  - `api/`
    - `src/bootstrap.ts` — defineSystem({...})
    - `src/modules/http.module.ts`
    - `src/modules/worker.module.ts`
    - `config/default.json` — OmnitronAppConfig
    - `dist/bootstrap.js` — compiled artefact
  - `ingest/`
- `infra/`
  - `nginx/` — gateway configs (referenced by ecosystem.gateway)
- `package.json`
:::

## Anti-patterns {#anti-patterns}

- **Putting secrets in `omnitron.config.ts`.** The file is
  committed. Use `omnitron secret set` and read via `process.env`
  inside the app.
- **Mixing `bootstrap` and `script` on the same app.** Pick one:
  `bootstrap` for new code, `script` only for legacy classic
  apps.
- **Hardcoding port numbers across stacks.** Use `portOffsets` so
  dev / staging can coexist on one host.
- **`instances > 1` without `topology.expose`.** Pool workers
  are invisible to siblings without `expose`. Either add it or
  drop the pool.
- **`critical: true` everywhere.** Then any exhausted restart loop marks the
  app `crashed` and escalates its supervisor (retiring sibling children under
  `one_for_all` / `rest_for_one`, without killing the daemon or unrelated
  apps). Reserve `critical` for processes or apps whose absence truly
  invalidates the stack.
- **Hand-editing `config/default.json` to add infrastructure**
  instead of using `OmnitronAppConfig`. The schema is
  validated — declarative is the right path.

## Interactive SSH policy {#interactive-ssh-policy}

`IDaemonConfig.terminal` accepts `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` and `disconnectTimeoutMs` when constructing or starting a daemon programmatically (`DaemonStartOptions`). It is not read from `omnitron.config.ts`. See the [SSH policy table and defaults](./terminal.md#session-lifetime-and-limits).


## File workspace exports {#file-workspace-exports}

`files` in `~/.omnitron/config.json` configures administrator file access per node; it is not a project ecosystem setting. Omission exposes the `/` filesystem within daemon OS permissions. Set `enabled: false` or `roots: []` to disable exports. An explicit `roots` array replaces the default with `{ id, label, path, readOnly?, protectedPaths? }` entries (up to 128 root-relative protected paths per root). See [File workspace](./files.md#configure-access-per-node) for configuration examples and boundaries.

## See also {#see-also}

- [Architecture](./architecture.md) — what these configs drive
- [Daemon](./daemon.md) — own config and lifecycle
- [Orchestrator](./orchestrator.md) — what `defineSystem` becomes
  at launch
- [Infrastructure](./infrastructure.md) — `OmnitronAppConfig` deep dive
- [CLI](./cli.md) — commands that read this config
