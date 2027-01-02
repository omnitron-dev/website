---
id: "omnitron/infrastructure"
slug: "/docs/omnitron/infrastructure"
sidebar_position: 8
title: Infrastructure
description: Declarative provisioning of Postgres / Redis / S3 / custom containers.
---

# Infrastructure

Omnitron treats infrastructure as **declarative dependencies of
your apps**. An app declares what it needs (a Postgres database,
a Redis instance, a custom blockchain daemon, anything). The
owning stack provisions missing services, resolves connection parameters and
injects them at app startup. A node allocation or externally managed stack uses
explicit connection settings without provisioning another copy of those services.

Use the [topology workspace](./topology.md) to inspect placements and bindings.
Cross-node repair, resource-aware placement and data recovery follow the
[control-plane design](./resilient-control-plane.md); provisioning a container alone
does not implement those guarantees.

Verified against `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — orchestrator service
- `service-resolver.ts` — picks the right provider per stack
- `container-runtime.ts` — Docker provider
- `stack-infra-manager.ts` — per-stack lifecycle
- `server-registry.ts` — bare-metal connection registry
- `config-normalizer.ts` — schema validation
- `host-ingress.service.ts` — Shared host ingress lifecycle
- `host-ingress-config.ts` — Host gateway configuration
- `infrastructure-gate.ts` — readiness barrier (block app start until deps healthy)
- `phantom-endpoint-janitor.ts` — Clean up dead resolutions
- `presets/` — built-in presets (postgres, redis, minio, openresty, tor)
- `runtime/` — Provider runtime contracts
- `types.ts` — public types
:::

## Two layers of declaration {#two-layers-of-declaration}

| Layer | What you declare | Where |
| ----- | ---------------- | ----- |
| **Ecosystem** | What services exist for the whole project | `omnitron.config.ts` → `infrastructure: { ... }` |
| **App** | What this specific app needs | `config/default.json` → `omnitron: { ... }` |

The ecosystem layer says "we run Postgres at port 5432 with these
databases"; the app layer says "I need access to the `main`
database with these env vars". The resolver wires the two
together.

## Infrastructure ownership {#infrastructure-ownership}

Dependency discovery answers what an application needs. It does not grant every
node permission to provision that dependency or run its migrations. A stack's
`infrastructureOwnership` declares that responsibility:

| Mode | Responsibility |
| --- | --- |
| `stack` (default) | The stack merges discovered requirements with infrastructure declarations, provisions services and owns their migrations |
| `controller` | A generated local node allocation starts applications using controller-supplied connection settings; its `managedOrigin` identifies the source project/stack |
| `external` | The stack starts applications against explicitly configured existing services; an external operator owns provisioning and migrations |

Generated allocations include both fields together:

```typescript
stacks: {
  deployed: {
    type: 'local',
    apps: ['api'],
    infrastructureOwnership: 'controller',
    managedOrigin: { project: 'sample', stack: 'test' },
  },
}
```

The controller remains responsible for the source stack's infrastructure. Restarting
its node allocation must not reinterpret application requirements as new
`sample/deployed` containers, substitute default database/Redis endpoints or rerun
migrations. The generated allocation retains resolved application configuration
and its explicit source binding. This governs Omnitron's provisioning and migration
stages; application-owned startup hooks still follow the application's own
configuration and must respect the same ownership policy.

Non-owning modes apply only to local application allocations, not the controller's
remote/cluster stack. They reject stack-level infrastructure declarations and
`serviceOverrides`, and ignore ecosystem defaults belonging to other stacks;
supply application connections explicitly. An owning
stack can still use per-service external overrides when only some dependencies
are external. Ownership diagnostics distinguish these cases from an unavailable
Docker daemon. External readiness remains **unknown** until endpoint reachability,
credentials and schema are verified by appropriate checks; skipping provisioning
is not proof that a database is ready.

An ownership refresh can release obsolete in-process monitors when a stack becomes
non-owning. It does not stop or remove containers, alter volumes or run migrations.
A legacy allocation with `managedOrigin` but no explicit ownership mode fails
closed until migrated. An older unbound generated configuration cannot be identified
from its name; it needs an audited source binding and compatible runtime. The new
generator does not retroactively fix running nodes.

A maintenance stop with `--keep-infrastructure` also retains a durable
preservation policy. The reviewed preservation start rechecks existing native
resources without provisioning or rerunning setup and migrations. Plain starts
and autostart cannot bypass that policy. Follow the [preservation start review](./cli.md#restart-with-preserved-infrastructure)
when resuming the retained release; choose separately reviewed reconciliation
only when those changes are intended.

## Readiness includes required service setup {#readiness-includes-required-service-setup}

A running container, a successful native health probe, and completed service setup
are separate facts. Omnitron retains all three. A preset with `postProvision` must
finish successfully before the infrastructure becomes ready. PostgreSQL database
creation and required extensions, and MinIO bucket creation with anonymous access
disabled, are required setup. Partial success does not allow the stack to report
ready; the diagnostic identifies the failed declaration.

Use `omnitron infra status --stack <project>/<stack>` or `omnitron stack status
<project> <stack>` to see the setup state and reason. Console shows the same evidence
in Containers and stack infrastructure. The Docker health column remains the native
probe result; it can say `healthy` beside a failed setup. `pending` means setup has
not completed, `ready` confirms completion for the observed container generation,
and `failed` includes its reason. An absent setup observation is **not verified**;
an older daemon or a native-only listing cannot prove setup succeeded. When the
local daemon is unavailable, the unscoped `infra status` labels native-only data.

Without `--stack`, the inventory covers this machine. With `--stack example/dev`,
the controller resolves the public project and stack, then selects local containers
by their registered ownership labels. For a remote or cluster stack the answer
comes from its nodes. A node that reports zero services is identified separately
from one that did not report its inventory. Incomplete per-node coverage returns
a nonzero exit code and preserves rows from responding nodes. If the controller
cannot resolve the requested stack, the command reports the failure.

Failed setup is retried with bounded backoff while native health permits it. This
does not restart an otherwise healthy container. New container identity, restart
time or changed setup declarations invalidate the previous confirmation. Backend
handoff preserves observations; native polling cannot erase a failed setup. An
older backend does not enforce these new setup diagnostics after rollback.

Custom preset hooks must be idempotent and throw on any required step failure.
PostgreSQL extensions must exist in the selected image. MinIO setup retries restore
`anonymous=none` even for a bucket created by an older configuration. Setup errors
use Titan diagnostics and redact known service credentials before limiting text.
An infrastructure readiness result does not attest application schema migrations,
external services or end-to-end application health; those have separate checks.

The native regression check `node test/runtime/preset-readiness.mjs dist` (from
`apps/omnitron` after building) requires cached PostgreSQL and MinIO preset images.
It creates only private containers with no network or published ports, bounded
CPU/memory and memory-backed data, and removes those exact containers afterward.

## Ecosystem layer — `InfrastructureConfig` {#ecosystem-layer--infrastructureconfig}

```typescript
// omnitron.config.ts
export default defineEcosystem({
  // ...
  infrastructure: {
    services: {
      db:      { preset: 'postgres', config: { databases: { main: {}, ledger: {} } } },
      cache:   { preset: 'redis' },
      storage: { preset: 'minio', config: { buckets: ['uploads'] } },
      gateway: { preset: 'openresty', config: { configDir: './infra/nginx' } },
    },
  },
});
```

Two forms supported per entry:

- **Preset shorthand** — `{ preset: 'postgres', config?: {...} }`. The
  preset registry expands to a full `IServiceRequirement`.
- **Full requirement** — direct `IServiceRequirement` object for
  custom services.

### Built-in presets {#built-in-presets}

| Preset | Type | Default ports | Notes |
| ------ | ---- | ------------- | ----- |
| `postgres` | database | `5432` | Configurable extensions, databases, version |
| `redis` | cache | `6379` | Configurable maxmemory policy |
| `minio` | storage | `9000` (API), `9001` (console) | Buckets, quota, public/private |
| `openresty` | gateway | `8080` | Mounts `configDir`, hot-reloadable Lua |
| `tor` | daemon | configurable | Hidden service support |

Presets are versioned: bumping the omnitron version may change
preset defaults, but each project pins its own ecosystem config.

### Legacy shape {#legacy-shape}

```typescript
infrastructure: {
  postgres:   { ... },
  redis:      { ... },
  minio:      { ... },
  gateway:    { ... },
  tor:        { ... },
  containers: { my-service: { ... } },
}
```

Still works for backward compatibility, but the unified
`services: { ... }` map is the canonical form going forward.

## App layer — `OmnitronAppConfig` {#app-layer--omnitronappconfig}

In each app's `config/default.json`:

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

The resolver merges this with the ecosystem-level declaration
and produces the per-app env injection.

### Shorthand booleans {#shorthand-booleans}

| Declaration | Effect |
| ----------- | ------ |
| `"database": true` | Auto-create one database for this app in the shared Postgres; inject `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Dialect hint (the preset architecture supports alternatives; only `postgres` ships built-in today) |
| `"redis": true` | Auto-assign a Redis DB index in the shared Redis container; inject `REDIS_URL` |
| `"s3": true` | Default bucket on the shared MinIO (built from the shipped MinIO Dockerfile unless pinned via `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Named bucket with quota |

`database.dedicated` and `redis.dedicated` exist on the TypeScript interface for future compatibility but are **not read** by the resolver — every app in a stack shares one PostgreSQL container (separate databases) and one Redis container (separate DB indexes). Use a separate stack or an explicit `serviceOverrides.external` host when an app requires an isolated server.

### Custom infrastructure {#custom-infrastructure}

For apps that need infrastructure beyond the presets, declare a
full `IServiceRequirement` under `infrastructure: { <name>: {...} }`.

## `IServiceRequirement` — the universal shape {#iservicerequirement--the-universal-shape}

```typescript
interface IServiceRequirement {
  description?: string;
  type?: 'database' | 'cache' | 'daemon' | 'gateway' | 'storage' | 'sidecar' | 'tool';

  // Named ports this service exposes
  ports: Record<string, number>;

  // Env vars to inject INTO THE APP (not the service container)
  env: Record<string, string>;

  // Optional health check definition
  healthCheck?: IServiceHealthCheck;

  // Other services this service depends on
  dependsOn?: string[];

  // Secrets injected via ${secret:name} templates
  secrets?: Record<string, string | SecretRef>;

  // Docker provisioning (dev/test)
  docker?: IDockerServiceConfig;

  // Bare-metal provisioning (prod)
  bareMetal?: IBareMetalServiceConfig;

  version?:        string;
  networkMode?:    string;       // 'regtest' | 'testnet' | 'mainnet' | custom
  critical?:       boolean;      // default true; app blocks on this
  startupTimeout?: number;       // default 120 000
}
```

### Env variable templating {#env-variable-templating}

The `env` values support three template placeholders:

| Template | Resolves to |
| -------- | ----------- |
| `${host}` | Provisioner-resolved hostname / IP |
| `${port:<name>}` | Resolved port for the named port |
| `${secret:<name>}` | Decrypted secret value at runtime |

Example:

```json
{
  "infrastructure": {
    "search": {
      "type": "daemon",
      "ports": { "http": 9200 },
      "env": {
        "SEARCH_URL":      "http://${host}:${port:http}",
        "SEARCH_API_KEY":  "${secret:searchApiKey}"
      },
      "docker": { "image": "elasticsearch:8.11.0" }
    }
  }
}
```

The app receives a literal `SEARCH_URL=http://localhost:9200` and
`SEARCH_API_KEY=<decrypted value>` at startup.

### Network modes {#network-modes}

`networkMode` lets one declaration provision differently per
environment:

```json
{
  "ledger-daemon": {
    "type": "daemon",
    "ports": { "rpc": 18443 },
    "env":   { "LEDGER_URL": "http://${host}:${port:rpc}" },
    "docker": {
      "variants": {
        "regtest": { "image": "ledger:latest", "command": ["--regtest"] },
        "testnet": { "image": "ledger:latest", "command": ["--testnet"] },
        "mainnet": { "image": "ledger:latest", "command": ["--mainnet"] }
      }
    }
  }
}
```

Set `networkMode` at the stack level or via env var; the
resolver picks the matching variant. When a stack override switches
`networkMode` on a service that already declares a default `networkMode`, a
declared variant for the active provisioner (`docker` or `bareMetal`) is
required, and every command or template field present on the base block
(`command`/`entrypoint` for Docker; `unitTemplate`/`configTemplate`/`installCommand`
for bare-metal) must be explicitly supplied by the variant or override rather
than silently inheriting the original network's command.

## Provisioning flow {#provisioning-flow}

```mermaid
sequenceDiagram
  participant A as App declaration
  participant E as Ecosystem config
  participant R as Resolver
  participant CR as Container runtime
  participant SR as Server registry
  participant G as Infrastructure gate
  participant App as App process

  A->>R: merge app + ecosystem declarations
  E->>R: stack-level overrides
  R->>R: pick provider per service (docker vs bare-metal)
  alt provider = docker
    R->>CR: provision container
    CR->>CR: pull image, create network, start container
    CR-->>R: ContainerState
  else provider = bare-metal
    R->>SR: connect to declared server
    SR-->>R: connection info
  end
  R->>R: build env map (resolve ${host} / ${port:name} / ${secret:name})
  R->>G: signal service ready
  G->>App: release start gate
  App->>App: receives env, connects to infrastructure
```

The **infrastructure gate** (`infrastructure-gate.ts`) blocks app
start until every `critical: true` service is healthy. Non-critical
services are best-effort.

## Stack-level overrides {#stack-level-overrides}

```typescript
stacks: {
  dev: {
    type: 'local',
    serviceOverrides: {
      // All apps using 'search' connect to a dev cluster:
      search: { external: { host: '10.0.1.5', ports: { http: 9200 } } },
    },
  },
  prod: {
    type: 'cluster',
    serviceOverrides: {
      // Use specific image in prod:
      search: { docker: { image: 'elasticsearch:8.11.0-secured' } },
    },
  },
}
```

`IServiceOverride` shape:

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — disable provisioning, point at an
  existing server.
- `docker: { ... }` — override the Docker config.
- `bareMetal: { ... }` — override the bare-metal config.
- `startupTimeout?: number` — override startup readiness deadline (ms).
- `critical?: true` — promote an optional service to required for this stack; an app-scoped override (`app/service`) cannot relax a shared `critical: true`.
- `internalProbeAuth?: 'basic' | 'digest'` — force [bounded JSON-RPC health probes](#bounded-jsonrpc-probes) with a dedicated read-only `probe-netrc` volume mounted at `/run/probe/health.netrc` (`boundedProbe: true`, `requireResult: true`, `resultProfile: 'strict-v1'`, no inline `jsonrpc.auth`). App-scoped overrides cannot alter a shared `internalProbeAuth`.
- `disabled: true` — skip this service entirely for this stack.

Overrides can also be app-scoped using `<appName>/<serviceName>`
keys:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Docker provider {#docker-provider}

Docker is the default for `dev` / `test` stacks. The provider:

1. Pulls the image (if not local).
2. Creates the container network if missing.
3. Starts the container with declared ports / volumes / env.
4. Polls Docker's healthcheck until healthy (or `startupTimeout`).
5. Reports `ContainerState` to the resolver.

Container lifecycle is reconciled — the provider periodically
verifies declared services match running containers. Drifted
containers are restarted; orphaned ones are removed.

### `IDockerServiceConfig` {#idockerserviceconfig}

```typescript
interface IDockerNetworkConfig {
  name:      string;
  driver?:   string;
  subnet?:   string;
  gateway?:  string;
  internal?: true;     // stack-local isolated rootless bridge `omni-internal-<sha256>`
}

interface IDockerServiceConfig {
  image?:        string;                              // required unless `build` given
  build?:        { context: string; dockerfile?: string; args?: Record<string,string>; tag?: string };
  portMappings?: Record<string, number>;              // host-port overrides, keyed by port name
  publishPorts?: readonly string[];                   // explicit distinct named ports published on loopback (for internal networks)
  bindHost?:     string;                              // default '127.0.0.1'
  environment?:  Record<string, string>;              // env for the SERVICE container
  volumes?:      Record<string, string | IVolumeMount>; // name → mount path | full spec
  command?:      string[];
  entrypoint?:   string[];
  user?:         string;
  healthCheck?:  ContainerHealthCheck;
  resources?:    ResourceLimits;
  restart?:      string;                              // default 'unless-stopped' ('no' required/default for internal groups)
  shmSize?:      string;
  network?:      string | IDockerNetworkConfig;
  extraHosts?:   string[];                            // e.g. 'host.docker.internal:host-gateway' (forbidden on internal groups)
  labels?:       Record<string, string>;
  variants?:     Record<string, Partial<IDockerServiceConfig>>;   // for networkMode
}
```

Note `volumes` is a **map** (`name → path | spec`), not an array,
and container env is `environment` (not `env`). There is no
`privileged` / `capabilities` field.

#### Isolated internal service groups {#isolated-internal-service-groups}

Setting `docker.network: { name: '<group>', internal: true }` opts a service
into a stack-local isolated Docker bridge named
`omni-internal-<sha256([project, stack, group])>` with ownership labels
(`omnitron.network-group`, `omnitron.network-id`). Ordinary networks and
abbreviated Docker network IDs are rejected from joining an internal group.
Internal services enforce strict hardening:

- **No unattended restarts or privilege escalation:** `restart` defaults to and
  requires `'no'` (and preserved exit-255 unattended restart is disabled),
  `critical` cannot be `false`, `extraHosts`, `docker.sock` mounts, host
  namespaces and privilege escalations are forbidden, and published listeners
  are loopback-only (`127.0.0.1`).
- **Explicit port publication (`publishPorts`):** restrict loopback listeners to
  a non-empty list of distinct named ports. Application env templates
  `${port:<name>}` may reference only published ports, container health checks
  continue using internal container ports, and app-scoped overrides cannot drop
  or extend a shared `publishPorts` list.
- **Rootless private volume pinning:** new named volumes allocate only on a
  local rootless Docker engine (`name=rootless`) from empty `_data` directories,
  record `omnitron.volume-owner`, a fresh UUIDv4 `omnitron.volume-creation`, and
  a SHA-256 `omnitron.internal-volumes` receipt carried forward only across
  verified predecessor recreations.
- **Worker observation:** the controller propagates `managedServiceGroups` to
  node allocations, pins container, process and endpoint identities before launch,
  forces supervised processes in that app to `critical: true`, and exposes
  `RUNTIME_CONTEXT.observeInternalGroup(group)` (returning `workersReady: true`
  only when all workers and their launch release are confirmed online). See
  [Orchestrator — internal service observation](./orchestrator.md#internal-service-group-observation).

### Container resource limits {#container-resource-limits}

`docker.resources` applies to service containers and Docker applications through
the same allocator:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Memory sizes use Docker's binary units. A positive RAM limit or reservation
must be at least 6 MiB; a reservation cannot exceed a nonzero hard limit. The
reservation is a soft target, not a hard cap. Zero memory or CPU removes that
limit; it does not configure swap. CPU values must be finite, nonnegative and
exactly representable in nano CPUs. A zero shared-memory size selects Docker's
default. Top-level `docker.shmSize`, when present, overrides
`docker.resources.shmSize`.

Validation runs before creating networks, volumes or containers. After creation,
Omnitron checks the actual Docker `HostConfig`, including CPU-quota overrides;
a desired-spec label alone is not proof that the limits are enforced. The same
observation participates in infrastructure reconciliation and handoff adoption.

**Existing deployments:** earlier versions could retain resource declarations
without passing them to Docker. Reconciliation now reports those containers as
requiring recreation, including stateful services. Inspect the plan, named
volumes, image pins and actual limits before a maintenance window. A backend
handoff must reject mismatched infrastructure instead of silently accepting it;
replacement container IDs are expected when recreation is required. Existing
named volumes are reused, but container replacement interrupts the service.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Named volumes are created on demand and survive container
restarts. Bind mounts read from host paths verbatim.

## Bare-metal provider {#bare-metal-provider}

For `prod` stacks (or wherever you don't want Docker), declare
bare-metal provisioning hints. These tell Omnitron how to
install / locate / validate the service on the target host:

```typescript
{
  type: 'database',
  ports: { tcp: 5432 },
  env: { DATABASE_URL: 'postgres://${secret:db_user}:${secret:db_pass}@${host}:${port:tcp}/main' },
  bareMetal: {
    systemdUnit:     'postgresql',
    dataDir:         '/var/lib/postgresql/data',
    validateCommand: 'pg_isready',
  },
  secrets: {
    db_user: { secret: 'db_user' },
    db_pass: { secret: 'db_pass' },
  },
}
```

For an external host you don't manage, prefer a stack
`serviceOverride` with `external: { host, ports }` (see below) —
that disables provisioning and just wires up the connection.

### `IBareMetalServiceConfig` {#ibaremetalserviceconfig}

```typescript
interface IBareMetalServiceConfig {
  apt?:             { latest: string[]; repository?: string };
  binaryRelease?: {
    name:        string;
    version:     string;
    executables: string[];
    archives:    Record<string, { url: string; sha256: string; directory?: string }>;
  };
  installCommand?:  string;   // install the service executable
  systemdUnit?:     string;   // systemd service name
  configFile?:      string;   // config path on the target machine
  configTemplate?:  string;   // template (uses ${...} syntax)
  dataDir?:         string;   // data dir; omnitron ensures it exists
  user?:            string;   // user to run the service as
  bindAddress?:     string;   // bind address for remote/cluster stacks
  validateCommand?: string;   // check whether the service is installed
  variants?:        Record<string, Partial<IBareMetalServiceConfig>>; // per networkMode
}
```

There is no service-discovery layer here (no `consul` / `k8s`
provider) — bare-metal config describes install + on-disk layout.
Live external endpoints are wired via `serviceOverrides.external`.

### Tracking host packages {#tracking-host-packages}

Declare host dependencies under the bare-metal variant that consumes them. For example, a service that uses a system Tor proxy can track the stable release for the host distribution.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

The optional HTTPS repository selects its `<VERSION_CODENAME>/main` binary channel. Configure it on the node with a scoped `Signed-By` key. Without a repository, the host's APT policy selects the candidate. A systemd dependency such as `Requires=tor@default.service` orders services and carries no package version constraint.

`omnitron infra inspect <project>/<stack>` reads local indices and reports installed and candidate versions, package holds and source mismatches. Administrators can read the same evidence under **Stacks → Diagnose → Inspect hosts** in Console. Stack provisioning refreshes package lists in an unprivileged private `0700` APT state directory before resolving versions. The preview lists any new transitive dependencies. Provisioning checks the selection again and refuses removals, downgrades, changes to other installed packages or a changed dependency set. Package maintainer scripts can restart services, so review a live upgrade in a maintenance window. Package checks run on inspection and provisioning. Configure scheduled patch maintenance on the host when you need updates between deployments.

For bare-metal services shipped as verified archives instead of distribution packages, declare `binaryRelease` (`name`, `version`, `executables`, and per-architecture `archives[arch]` with `url`, `sha256` and optional `directory`). Provisioning verifies the archive digest and extracts executables under `/opt/omnitron/binaries/<name>/<version>` using the host's Python 3.9+ verifier.

The Docker `tor` preset has a separate package lifecycle. Its Alpine 3.24 entrypoint resolves Tor from the stable branch at startup, including when the container already has a package installed. Running processes keep their current binaries until restarted. Inspect the system proxy and the onion gateway independently.

## Container state {#container-state}

The `OmnitronInfra` RPC service exposes:

```typescript
interface ContainerState {
  name:        string;
  image:       string;
  status:      'not_found' | 'created' | 'running' | 'paused' | 'restarting' | 'exited' | 'dead';
  containerId?: string;
  ports?:      Record<string, number>;
  health?:     'healthy' | 'unhealthy' | 'starting' | 'none';
  healthCheckDeclared?: boolean;
  healthCheck?: {
    completedAt:    string;
    exitCode:       number;
    startedAt?:     string;
    failingStreak?: number;
    retries?:       number;
    maxAgeMs?:      number;
  };
  startedAt?:  string;
  internalNetwork?: { group: string; id: string };
  error?:      string;
}

interface InfrastructureState {
  services:        Record<string, ContainerState>;
  ready:           boolean;
  lastReconciled?: string;
}
```

`omnitron infra status` / `omnitron infra ps` print this.

Health is a current Docker probe only while the container is `running`. A stopped,
paused or restarting container reports its lifecycle status and `health: none`;
Docker's saved probe from its previous run is not reused as a current verdict.
`startedAt` and `healthCheck` (`{ completedAt, exitCode }`) are populated on
`IStackInfraStatus['services'][name]` only when the container is `running`,
`exitCode` is a safe integer, and nanosecond-precision comparison confirms
`completedAt >= startedAt` — probes from an earlier container incarnation are
dropped even within the same millisecond. `healthCheck` is diagnostic metadata
for the last completed native probe (distinct from aggregate `health`, and it
can repeat across polls while no newer probe has completed). Preservation
admission and `doctor` (`infra.health-probe`) enforce fresh native probes:
Docker's aggregate `healthy` string no longer suffices if the latest completed
probe for the current `(containerId, startedAt)` is missing, stale (older than
60 seconds by default or `interval + timeout`) or failed (`exitCode !== 0` or
`failingStreak > 0`); preservation preflight reports `probe-pending` when a stale
or failed probe sits on an otherwise healthy unchanged container generation
(allowing post-start acceptance to wait within its observation deadline) and
blocks with `probe-unverified` when probe evidence cannot be established.
Exit failures, OOM kills and their reasons remain available in `error`. The same
reading feeds CLI, Console (**Not ready**) and topology.

After a local Docker daemon restart, retained `always`/`unless-stopped` containers
that exited with code `255` are recovered automatically when a sibling restarted
within two minutes, and a reloaded checkout gateway verifies its mounted trees
and Lua bytes against replacement workers (use `omnitron stack revalidate --checkout-restart`
or `xec update revalidate` to bridge older backends).

## Reconcile loop {#reconcile-loop}

A periodic reconciler runs inside the daemon:

```mermaid
flowchart LR
  T((tick)) --> Read[Read declared services]
  Read --> List[List actual containers]
  List --> Diff[Diff declared vs actual]
  Diff --> Decide{action}
  Decide -- missing --> Create[Create + start]
  Decide -- stopped --> Start[Start it again]
  Decide -- changed-spec --> Recreate[Stop + remove + create]
  Decide -- unhealthy --> Confirm{Fresh failures + elapsed grace?}
  Confirm -- no --> Wait[Keep container and report reason]
  Confirm -- yes --> Delay{Recovery backoff elapsed?}
  Delay -- no --> Wait
  Delay -- yes --> Verify{Same incarnation still failing?}
  Verify -- no --> Wait
  Verify -- yes --> Rebuild[Remove + create under service lock]
  Decide -- restarting --> Yield[Yield to Docker]
  Decide -- ok --> NoOp[Skip]
  Create --> Update[Update state]
  Start --> Update
  Recreate --> Update
  Rebuild --> Update
```

The reconciler runs every 30 s, plus on demand (`omnitron infra up` /
`infra down`).

### Applying changed declarations {#applying-changed-declarations}

After rereading a project's configuration, starting its stopped or failed stack
resolves the current infrastructure declaration again. The local manager and
receiving node apply this plan through the same provisioning path. An existing
observer is reused; its first declaration is not a permanent cache. Starting an
already running stack remains idempotent and does not deploy configuration changes.

A changed image, environment, mount, command or native health check goes through
normal specification reconciliation. Only affected containers are recreated;
unchanged services keep their native identities. Named volumes remain in place.
Changing database or bucket setup invalidates its previous readiness result even
if the container specification is unchanged, and required setup must succeed again.
Container replacement can interrupt the affected service: plan that interruption
and verify data/schema compatibility before applying a changed declaration.

The complete candidate is resolved before replacing the previous definition.
Earlier health sweeps, native reconciliation and endpoint cleanup drain first.
Concurrent provisioning, stop, ownership refresh or backend handoff cannot silently
acknowledge a conflicting operation for the same stack. A failed retry retains the
observer and the accepted desired state for diagnosis and retry. Invalid resolution
leaves the previous definition intact.

Removing a declaration releases its observer; it does **not** delete that
container or its data. Explicit removal still requires the ordinary reviewed stop
path for the resources owned by the stack. Monitoring-only ownership refresh also
remains separate: it cannot change the specification of a retained container.

Run `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
from `apps/omnitron` after building to exercise native reconfiguration, idempotent
retry and reviewed stop/start with a retained volume sentinel. The fixture uses
two isolated containers from cached `alpine:3.24`, publishes no ports, and removes
only its own containers and temporary volume after verification.

### A container you stopped comes back {#a-container-you-stopped-comes-back}

This is the branch operators meet first and it is easy to mistake for
something else. **A declared service that is not running is started again
within one tick** — up to 30 seconds after you stopped it, `docker stop`
looks undone. The daemon logs `Service not running — auto-restarting`.

It is worth knowing before you try to reproduce an outage against
infrastructure: `docker stop sample-dev-redis` lasts only until the next
reconciliation tick, rather than holding the service down. The container's own `RestartCount`
stays `0` — Docker did not do it — while `StartedAt` moves, which is how you
tell this apart from a Docker restart policy. To hold a service down, stop it
through `omnitron infra down` (which is a declared intent, not a drift the
reconciler corrects), or run a throwaway container the daemon does not manage.

### When it stops trying {#when-it-stops-trying}

A failed restart enters exponential backoff: 30 seconds, doubling to a ceiling
of 15 minutes. Recovery of a running **unhealthy** container uses the same delay
and counts every recreation attempt, including a successful creation whose new
container has not become healthy. `starting`, unknown health and a successful
create call do not establish recovery. A running container observed as `healthy`
(or declaring no native probe), with no failed required setup, clears the delay.
Backoff remains visible in the daemon's diagnostic log.

Unhealthy recovery requires all of the following:

- Different completed, failed Docker probes for the same full container ID and
  `StartedAt`; rereading one cached result does not count as another failure.
- At least 60 seconds since the first valid observation of that unhealthy
  incarnation, with a new failure at or after the deadline.
- A last probe no older than 60 seconds, not dated in the future or before the
  current container start. Missing or invalid native evidence leaves the
  container in place and logs why recovery is waiting.
- An expired retry delay and a fresh native inspection immediately before
  removal. A recovered, restarted or replaced container cancels that decision.

Docker's own `restarting` state is left to its native restart policy. Automatic
health recovery and ordinary provisioning use the same per-container mutation
lock, and both drain before monitoring ownership is handed off. Only the exact
native ID with matching Omnitron allocation labels can be removed. Probe command
output is excluded from `healthCheck`; the metadata contains only completion
time and exit code, so command output cannot leak through this diagnostic field.

Backend handoff retains native failure evidence and retry delays. Importing an
older snapshot starts a new confirmation window: historical poll counts cannot
prove distinct failures. A rollback to an older backend restores that version's
recovery policy; it does not retain the newer safety guarantees.

To verify Docker's real probe timestamps and elapsed grace, run
`node test/runtime/native-health-recovery.mjs dist` from `apps/omnitron` after
building. It uses a cached `alpine:3.24` image in one disposable container with
0.25 CPU, 32 MiB memory, no network, ports or volumes. It observes actual failure
and recovery for at least 60 seconds, then removes only its own container.

## Phantom endpoint janitor {#phantom-endpoint-janitor}

Apps that crash or are removed leave behind stale env injections
in the state store. The phantom janitor sweeps these:

- Endpoints referenced only by removed apps → marked phantom.
- Phantom endpoints older than the retention window are dropped
  from the state store.
- Underlying Docker containers are not removed unless explicitly
  requested (operator might want to keep data around).

## Secrets in infrastructure {#secrets-in-infrastructure}

Declared via `secrets` per service:

```json
{
  "secrets": {
    "db_password": { "secret": "production_db_password" },
    "api_key":     { "secret": "search_api_key" }
  },
  "env": {
    "DB_PASS": "${secret:db_password}",
    "API_KEY": "${secret:api_key}"
  }
}
```

The string before `:` is the logical name used in templates; the
`{ secret: 'X' }` refers to a key in the daemon's encrypted
secret store (`omnitron secret set X ...`). Secrets are resolved
**at injection time** — never written to disk.

## Health checks per service {#health-checks-per-service}

A health check is a single discriminated `{ type, target }` pair,
not a set of nested probe blocks:

```typescript
interface IServiceHealthCheck {
  type:    'http' | 'tcp' | 'command' | 'jsonrpc';
  target:  string;        // http: URL path · tcp: port name · command: shell cmd · jsonrpc: method
  interval?:    string;   // default '30s'
  timeout?:     string;   // default '10s'
  retries?:     number;   // default 5
  startPeriod?: string;   // grace before first check; default '30s'
  jsonrpc?: {
    port: string;
    method: string;
    path?: string;
    auth?: { type?: 'digest' | 'basic'; user: string; password: string } | { type: 'cookie'; file: string };
    report?: string[];               // fields surfaced by `omnitron infra inspect`
    boundedProbe?: boolean;          // opt-in: exec curl budgeted inside Docker timeout
    requireResult?: boolean;         // requires boundedProbe + curl 8.4+ + jq
    resultProfile?: 'strict-v1';     // opt-in: process-group watchdog + streaming jq duplicate-field rejection
    probeNetrcFile?: string;         // absolute container path to read-only localhost netrc
    probeNetrcAuth?: 'basic' | 'digest';
  };
}
```

```json
{ "healthCheck": { "type": "command", "target": "pg_isready -U postgres", "interval": "5s", "retries": 10 } }
{ "healthCheck": { "type": "tcp",  "target": "tcp" } }
{ "healthCheck": { "type": "http", "target": "/healthz", "timeout": "10s" } }
```

Four probe types — `http`, `tcp`, `command`, and `jsonrpc` (for JSON-RPC 2.0
daemons and RPC nodes). The infrastructure gate uses these to decide when to
release the start gate for dependent apps.

### Bounded JSON-RPC probes and private probe accounts {#bounded-jsonrpc-probes}

JSON-RPC health checks keep their existing `CMD-SHELL` command and
`containerSpecHash` unless you opt into `boundedProbe: true` (an explicit
`docker.healthCheck` always takes precedence). Toggling `boundedProbe` changes
the immutable Docker health check and requires reviewed container replacement in
both directions (`--infrastructure preserve` refuses spec mismatches):

- **Budgeted timeouts & safe `curl` flags:** Requires outer Docker `timeout >= 2ms`
  (default `'10s'`). Omnitron budgets total transfer time at 80% of the Docker
  timeout and connect timeout at half of that up to `2s` (min `1ms`; e.g., `10s`
  → `2s` connect, `8s` `--max-time`) and runs `curl -q -sf --globoff --noproxy '*'`
  (disabling `.curlrc`, proxies and URL globbing). Without `requireResult`, it
  replaces the outer shell with `exec curl ... --output /dev/null`.
- **Strict JSON-RPC 2.0 validation (`requireResult: true`):** Requires
  `boundedProbe: true`, `curl` 8.4+ and `jq` inside the container. Caps response
  size at `--max-filesize 65536` (64 KiB) and verifies curl exit `0`, HTTP `200`,
  and a single JSON-RPC 2.0 object (`jsonrpc == "2.0"`, `id == "health"`, no
  `error` field, `has("result")`, `.result != null` — `false` and `0` are valid —
  and finite numbers). Missing `jq` fails the probe; body and parse errors are
  discarded so probe output cannot leak.
- **Strict streaming profile (`resultProfile: 'strict-v1'`):** Opt-in hardening
  requiring `boundedProbe: true`, `requireResult: true`, outer Docker
  `timeout >= 1s`, POSIX `/bin/sh`, `curl` 8.4+, `jq` 1.7+ (`--stream`), GNU
  coreutils `timeout` (process-group signalling without `--foreground`), and a
  container init that reaps exited descendants. `curl` receives 70% of the
  Docker timeout (`--max-filesize 65536`), an independent `LC_ALL=C timeout
  --signal=KILL` watchdog at 80% terminates the entire process group (including
  a stalled `jq` parser), and `jq -ne --stream` rejects duplicate top-level
  envelope fields (including escaped spellings and disjoint object values),
  nesting depth `> 64`, and non-finite/NaN numbers before `jq` can collapse
  them. Omitting `resultProfile` preserves existing generated commands
  byte-for-byte.
- **Vault-provisioned probe credentials (`probeNetrcFile` / `probeNetrcAuth` / `internalProbeAuth`):**
  Provision or rotate credentials with
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest),
  which writes `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` in a
  `0700` directory). Mount the **parent directory** read-only (`readonly: true`,
  never a direct file bind, which pins the old inode across atomic rotations) in
  `docker.volumes`, then set `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true`, and omit inline
  `auth`. On isolated service groups, setting stack override
  `internalProbeAuth: 'basic' | 'digest'` automatically enforces
  `boundedProbe: true`, `requireResult: true`, `resultProfile: 'strict-v1'`, and
  a dedicated read-only `probe-netrc` volume mounted at `/run/probe/health.netrc`
  (populated from the pinned local `health.netrc` inode after container creation
  without writing credentials into digests or receipts; inline `jsonrpc.auth` is
  forbidden). Cookie-authenticated daemons require a custom `command` or `docker.healthCheck`.

## API gateway integration {#api-gateway-integration}

When `gateway` is configured (preset or custom), Omnitron
materialises an OpenResty config from your `configDir` plus
auto-generated upstream maps (rendered by `gateway-render.ts` and
`presets/gateway-openresty.ts`).

```mermaid
flowchart LR
  Apps[Per-app HTTP ports]
  Apps --> Upstream[Generated upstream map]
  ConfigDir[Operator-written nginx config<br/>references upstreams by name]
  Upstream --> Mount[Mount into OpenResty container]
  ConfigDir --> Mount
  Mount --> Gateway[OpenResty / Lua]
  Gateway --> Browser
```

This means your app process can move ports and the operator-
written nginx config doesn't change — the generated upstream map
always points at the current location. Set `GATEWAY_UPSTREAM_TRANSPORT=unix`
when routing to local Unix domain sockets; Omnitron only opens conditional
host TCP firewall rules when TCP upstreams require them.

## Host-owned public ingress {#host-owned-public-ingress}

For multi-tenant production Linux hosts, `OmnitronInfra` owns one public
OpenResty container independently of application stacks and daemon restarts.
It carries dedicated `omnitron.host-ingress.*` labels and deliberately omits
`omnitron.managed`, project and stack labels so stack teardowns and ordinary
`infra down` never select it. State and private immutable certificate snapshots
live in `~/.omnitron/host-ingress` (back up with restrictive permissions);
publication uses `--pull never` against an image pinned by `@sha256:...` digest,
a Linux `flock` lock, and bounded container limits (`1` worker, `1` CPU,
`256 MiB` RAM, `64` PIDs, `64 MiB` tmpfs).

Configure the host once (settings are immutable after configuration; the
control listener binds only to `127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` specifies `image` (`openresty/openresty@sha256:...`), `httpPort`,
`httpsPort`, `controlPort`, `certificateRoot`, and `proxyPolicy`
(`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }`
or `{ "mode": "direct", "trustedCidrs": [] }`). Unknown HTTP hosts and unknown
TLS SNI are rejected.

Applications publish routes through compare-and-swap generations keyed by the
full `(project, stack, app)` owner tuple (`expectedGeneration: null` only on
the first publication; upstreams are restricted to literal `127.0.0.1` or
`::1`; `maxBodyBytes` defaults to `16 MiB` with `1–128 MiB` bounds):

| Command | Effect |
| ------- | ------ |
| `omnitron --json infra ingress status` | Read-only status: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Read-only admission check (ownership, reserved ports, schema, cert SAN/key match; reports `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Immutable staging + real `nginx -t` without mutating `current` (`nativeConfigValidated: true`, returns `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Atomic symlink publication + loopback generation acknowledgement (supports `preparedOwnerRevision` and initial legacy `takeover`) |
| `omnitron --json infra ingress remove <manifest>` | Remove one `(project, stack, app)` owner while keeping other tenants intact |
| `omnitron --json infra ingress restore <manifest>` | Roll back one owner to `fromGeneration` guarded by `expectedGeneration` + `expectedOwnerRevision` without affecting other tenants |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Roll back the initial sequence-1 legacy origin handoff before any second tenant joins |
| `omnitron --json infra ingress recover` | Complete or roll back an interrupted publication or takeover journal after a crash |

To place one tenant into maintenance during a deployment without disturbing
other tenants, preserve its domains, TLS and `reservedPorts` and replace its
locations with `[{ "path": "/", "deny": 503 }]` (serves `503`, `Retry-After: 60`,
`Cache-Control: no-store`). For initial migration from an app-owned host-network
origin, supply a `takeover` descriptor (`containerId`, `containerName`,
`expectedLabels`, and pinned leaf DER `certificateSha256` probe) on the first
`validate`/`apply`; `stack start --infrastructure preserve --dry-run` tracks
the verified predecessor under `retainedIngress`. A full `stack stop` can now
finish removing the original project after its routes have been withdrawn,
verifying the later serving generation, active host proxy and retired
predecessor identity while blocking automatic recreation during an incomplete
stop. See [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/HOST-INGRESS.md).

## Storage roots and batch reservations {#storage-roots-and-batch-reservations}

Long-running jobs that grow local volumes or MinIO object storage can coordinate
capacity through controller-owned SQLite reservations instead of racing for free
disk space. Save the instance-local filesystem identities (`device` + `inode`)
for VM images, backing storage and scratch directories with
`omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)`
(initial values may be seeded via `OMNITRON_STORAGE_VM_ROOT`,
`OMNITRON_STORAGE_BACKING_ROOT` and `OMNITRON_STORAGE_SCRATCH_ROOT`, persisted
under `SavedDaemonConfig.storageRoots` and never exposed in RPC daemon settings).
On a managed master daemon with virtual storage roots configured, these same
roots also activate [controller metrics reserve protection](./observability.md#metric-persistence-and-confirmation).

Three public subpaths expose the shared admission, budget and trusted-worker
attachment helpers:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`,
  `bindStorageJob`, `openStorageJournal`, `readStorageHeadroom`,
  `storageTopology`, `storageSuccessor`, `storageRecoveryDigest`,
  `StorageJournalFullError`, plus types
  `StorageHeadroom`, `StoragePeak`, `StoragePeakHeadroom`,
  `StorageDeclineGuard`, `StorageDeclineGuardRequest`, `StorageDeclineRelease`,
  `StorageUnapprovedDecline`, `StorageDeclineOptions`, `StorageRecoveryOptions`,
  `StorageRecoveryPermit`, `StorageRecoveryReceipt`, `StorageRecoveryGuardRequest`,
  `StorageCommitReceipt`, `StorageCommitReadOptions`,
  `StorageJobKey`, `StorageRecovery`, `StorageObligation`) — reserves
  peak growth across shared devices, per-mount limits and VM/backing/scratch
  roots (accounting for `2x` growth on `minio-data`), submits each batch against
  a fresh observation (`OmnitronInfra.observeStorage`, `storageStatus`,
  `guardStorageDecline`, `guardStorageRecovery`, `readStorageRecovery`,
  `reserveStorage`, `submitStorage`, `settleStorage`,
  `acknowledgeStorageCommit`),
  and keeps outstanding tickets across controller restarts. Pass
  `observedSettlement: true` on `StorageBatch` to require exact deep ticket
  equality (`isDeepStrictEqual`) on `submitStorage`/`settleStorage`, full
  rechecking of **every** active hold before dispatch (failing if any hold
  mutated while the fresh observation ran), and a fresh post-write observation
  (`settleStorage({ ticket, outcome, snapshot })`) matching the current owner
  and topology before releasing capacity (if a legacy controller omits
  `observedSettlement: true` on the returned lease, `runStorageBatch` cancels
  the unsubmitted reservation and returns `{ state: 'reconcile', batch }`
  instead of falling back to an unprotected write). Call
  `readStorageHeadroom(authority, policy, observation)` (optionally passing a
  4th `peak: StoragePeak` argument) to compute passive owner-checked baseline
  headroom (`StorageHeadroom`) or combined planned-peak headroom
  (`StoragePeakHeadroom`, including `requiredBytes`, `deficitBytes` and
  `fitsPeak`) using the exact same pool budget model as admission without
  refreshing inventory or reserving space (`storageStatus({ ...scope, headroom: snapshotId })`
  binds `StorageStatus.headroom` against the owner-retained snapshot and live
  hold baseline). Use `storageTopology(snapshot)` and
  `storageSuccessor(previous, successor)` to inspect topology keys and validate
  newer execution epochs across instance switches. Versioned batches send 64-hex
  `jobVersion` and `withdrawalDigest` on `reserveStorage` (requiring
  `snapshot.readyDecline === true` when `withdrawalDigest` is set) and verify
  `outstandingVersionDigest`, `withdrawalDigest`, and `outstandingTopology` via
  `storageStatus` after both `reserveStorage` and `submitStorage` before
  claiming/executing or settling; when `withdrawalDigest` is set, capacity
  refusals (`paused_capacity` including `insufficient` / `expired`), missing
  `observedSettlement: true` on the returned lease, or pre-dispatch ticket
  expiry retain the reservation and return `{ state: 'reconcile', batch }` until
  `declineReady` verifies withdrawal and advances the revision.
  Before runtime restart preparation, rollback hold, or backend handoff,
  `OmnitronDaemon` calls `StorageAdmission.assertDrained()` and refuses handoff
  while any storage hold, active decline or recovery guard, or unacknowledged
  `retainCommit` settlement (`commits.pending`) remains unsettled. After a lost
  reply, reconcile via `OmnitronInfra.storageStatus` before settling or
  submitting again.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`,
  `minioHeadroom`, `storageMargin`, `RuntimeCopyRefused`) — computes the
  per-filesystem reserve (1/64 capacity clamped to 1–8 GiB) and MinIO write
  headroom (1% floor plus 1 GiB for unknown-size parts or `2x` for known-size
  parts), and exposes `RuntimeCopyRefused` (`kind: 'runtime-copy-refused'`)
  emitted by `omnitron --json backend install` when reserve checks refuse before
  creating a copy. Console **Containers → Check space** and
  `omnitron doctor --volumes-only` read these same margins.
- **`@omnitron-dev/omnitron/storage-bootstrap`** (`startStorageBootstrap`,
  `StorageBootstrapOptions<Approval>`, `StorageExecutor<Approval>`) — spawns a
  **new** dedicated single-instance installed `BootstrapProcess` inside the
  trusted owner process and attaches one single-claim `StorageExecutor` to the
  installed Titan instance without joining an existing worker or discovering
  executors from worker exports or config. Validates a strict 9-key options
  object (`bootstrapPath` as the original active entry, `processName`, optional
  `definitionName` when a release alias differs from `defineSystem().name`,
  exact `root` constructor, live-verified `InstalledRuntimeContext` with
  `entry.mode === 'bootstrap'`, single-claim `executor`, non-nullish `approval`,
  optional `recoveryId`, and a `current()` liveness/lease check invoked at every
  startup boundary). Rejects standby, `requestOnly`, `activation: 'after-ready'`,
  `portOffset`, `bundledModulePath`, multi-instance pools or a missing
  `afterCreate` hook. Runs `executor.prepareAttachment(app, root, approval,
  recoveryId)` before `afterCreate(app, ModuleClass)`, always invokes `cancel()`
  in `finally` and awaits `attached` when `{ staged: true }`, keeps the executor
  open only on confirmed `attached === true`, and guarantees idempotent
  single-close teardown on refusal, failure or `shutdown()`.

### Trusted storage jobs and bounded local journal {#trusted-storage-jobs}

For trusted schedulers that must survive worker crashes without double-executing
or releasing reserved capacity prematurely, pair `openStorageJournal` with
`bindStorageJob` (see
[storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/docs/storage-jobs.md)):

- **Policy pinning (`StorageJobPolicy`) & coverage preflight (`doctor --storage-job`)**:
  pins `project`, `stack`, `job`, `expectedOwner`, up to `32` unique
  `(service, role)` destinations (`role` in `'postgres-data' | 'postgres-wal' |
  'minio-data'`, 64-hex `containerId`, `startedAt`, absolute `mount`, positive
  `maxBytes`), and optional `maxScratchBytes`. Any `'postgres-data'` pin requires
  a matching `'postgres-wal'` pin for the same `service` (and vice versa). Run
  `omnitron --json doctor --storage-job <policy.json>` (`<= 128 KiB`, owned by
  the caller, no links or group/world writes; mutually exclusive with
  `--compare-volumes`) to verify policy coverage against one
  `OmnitronInfra.observeStorage()` call without reserving space or sending writes
  (`data.jobCoverage` with 1-based destination ordinals, `'scratch'`,
  `writeVerified: false`, and finding `infra.storage-job` on incomplete coverage).
- **Runtime and filesystem invariants (`openStorageJournal`)**: loads
  `node:sqlite` lazily and requires **POSIX + `node:sqlite` with
  `enableDefensive` and `StatementSync.prototype.iterate`** (tested baseline:
  **Node.js 24.13.0**). The journal path must be a symlink-free canonical path
  inside a `0700` directory owned by `process.getuid()`, with a `0600`
  single-link file (`umask 077` recommended) and a stable 32-byte
  `integrityKey` stored outside SQLite (zeroed on `close()`). Pass
  `create: true` **once** during provisioning and omit it on ordinary starts.
  All metadata and per-slot records are fixed-width padded and HMAC-SHA256
  sealed so terminal updates never grow the database at capacity and no
  plaintext business IDs, owners, mounts or hashes appear on disk.
- **Bounded capacity (`StorageJournalFullError`)**: `maxEntries` defaults to
  `1024` lifetime IDs (including settled and rolled-back entries).
  `store.capacity()` reports `{ limit, used, remaining, maxDatabaseBytes,
  settlementReserveBytes, quotaBytes }` — at `maxEntries = 1024`,
  `maxDatabaseBytes` is `8.25 MiB` (`(maxEntries + 32) * 8192`),
  `settlementReserveBytes` is `17.5 MiB` (`2 * maxDatabaseBytes + 1 MiB`), and
  `quotaBytes` is `25.75 MiB`. Exhausting the ID budget or filesystem quota
  throws `StorageJournalFullError` (`code: 'STORAGE_JOURNAL_FULL'`,
  `reason: 'limit' | 'storage'`).
- **Execution, withdrawal, and fenced recovery**: call `store.approve(approval)`
  only for a previously unseen authorized operation, persist the returned
  `StorageJobKey`, and run `jobs.run(key.id)`. `run(id)` uses
  `observedSettlement: true`, verifies the current owner, persisted job version,
  withdrawal proof, and storage topology before execution, and returns
  `{ state: 'reconcile', batch }` on any uncertain outcome. After a restart,
  reopen the journal without `create: true`, verify
  `store.matchesApproval(reconstructed, savedKey)`, and call
  `jobs.reconcile(savedKey.id)` — `reconcile` never reserves, submits or
  executes new work and never calls `approve()`.
  - **`StorageApproval.evidence` & read-only obligation/claim lookup**: attach
    optional `evidence: { proofSha256, review }` (both lowercase 64-hex SHA-256)
    to bind approvals to schema `'storage-job/2'` (`+192` reserved slot bytes,
    required verbatim in `matchesApproval`; legacy approvals remain
    `'storage-job/1'`). Use `store.readObligation(id, authority)` (`authority`:
    `storageStatus` + `observeStorage`) to inspect an unresolved evidenced
    `StorageObligation` (including expired-but-outstanding reservations) without
    issuing, claiming, submitting or settling, and `store.readClaim(key,
    approval)` for a local `{ deadlineMs, dispatched }` snapshot even after the
    owner closes the ticket (expiry never erases a claim, and neither value
    proves application commit).
  - **Pre-approval decline guards (`OmnitronInfra.guardStorageDecline` & `TrustedJournal.declineUnapproved`):**
    when rejecting a candidate before `approve()` is committed, acquire a
    durable namespace exclusion via `guardStorageDecline` (`StorageDeclineGuard`,
    bound to `attemptId`, `guardId`, `owner`, `revision`, `versionDigest`,
    `topology` and SHA-256 `guardBinding`), blocking `reserve`, `submit`,
    `declineReady` and owner handoff until released with
    `result: 'declined-unapproved' | 'approval-won'` and `receiptDigest` (or
    reclaimed under `recovery: { successor, fenceDigest }`). In the local
    journal, `store.unapprovedKey(input)`, `store.declineUnapproved(input)`
    (writing terminal `'storage-job/declined-unapproved/1'` in the same journal
    slot to compete atomically with `approve()`) and
    `store.readUnapprovedDecline(input)` record and confirm pre-approval
    declines across lost replies.
  - **`store.declineReady(options: StorageDeclineOptions)`**: atomically
    transitions an unclaimed `'ready'` entry to `'withdrawn'` (`StorageJobEntry['state']`),
    checks `storageStatus({ ...scope, declineId })` (`declineCheck: { id, released, sampledAfterMs }`),
    requires the withdrawal observation's `measuredAt` to be strictly greater
    than `sampledAfterMs` (owner clock), binds any prior `approval-won` guard
    via `release?: Readonly<StorageDeclineRelease>`, submits
    `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })`,
    and returns `true` only after confirming the controller recorded `declined`
    at `revision + 1` with no application receipt (`StorageJobJournal.withdrawalDigest?`
    supplies the proof digest). A missing acknowledgement keeps the obligation open.
  - **`store.recoverCommitted(options: StorageRecoveryOptions)` & exclusive recovery session assignment (`guardStorageRecovery` / `readStorageRecovery`)**: emergency
    single-attempt settlement for a proven committed, expired, submitted,
    versioned job after an unexpected owner loss under a strictly newer
    `successor` execution grant (higher epoch and identical root policy digest).
    Requires `readFence(key)` returning a `StorageRecovery`
    (`outcome: 'committed'`, `successor`, 64-hex `fenceDigest`, plus
    `permitDigest` when a recovery session was assigned), two fresh
    observations after ticket expiry under `successor`, unchanged storage
    topology, and records a durable `minimumEpoch` floor in the ledger. When the
    receiving session is created during recovery, persist a fresh UUIDv4 and
    full `StorageRecoveryPermit` (including lowercase SHA-256 `effectDigest` and
    full-precision `sessionDigest`) before calling
    `OmnitronInfra.guardStorageRecovery({ action: 'acquire', permit })`, confirm
    `state: 'assigned'` and `storageRecoveryDigest(permit)` via
    `readStorageRecovery(permit)`, bind `permitDigest` in `readFence(key)` and
    pass `permit` to `store.recoverCommitted` (requiring an observation strictly
    later than `recoveryAcquiredMs`), confirm `state: 'settled'`, persist at the
    receiver, and then release with `{ action: 'release', permit, recovery,
    snapshot }` using a fresh post-settlement observation until
    `readStorageRecovery(permit)` reports `state: 'released'`. While a recovery
    guard is active, admission, decline guards, `declineReady` (`declineCheck`
    is withheld) and owner handoff stay blocked, and concurrent recovery readers
    stay passive.
  - **Retained commit receipts (`retainCommit: true`, `store.readCommitted`, `acknowledgeStorageCommit`)**:
    opt in on a **new** journal by setting `retainCommit: true` on both
    `StorageJobPolicy` and `openStorageJournal` (changes the policy seal and job
    version; requires `snapshot.commitReceipts === true` and
    `StorageApproval.evidence` with `proofSha256` + `review`). The controller
    reserves 1 of **256** shared commit slots across in-flight retained holds
    and unacknowledged settlements (`paused_capacity` with `reason: 'busy'`,
    `resource: 'commit limit'` when full, without eviction; rollback or
    cancellation frees the slot while an ordinary commit replaces it atomically
    with the settlement digest and blocks `assertDrained()` until acknowledged).
    Even after a later batch starts or after an owner crash (with an explicit
    `successor` grant), `store.readCommitted({ key, approval, authority,
    successor? })` performs two passive exact-key `storageStatus` checks (without
    mutating the latest capacity sample) plus two independent `readReceipt`
    checks and returns `{ key, outcome: 'committed', settledRevision,
    successor?, proofSha256, review }`. Commit the local application transaction
    first, then call `authority.acknowledgeStorageCommit(receipt)` serially
    (repeating only the last exact ACK per scope after a lost reply).

```ts
import { createHash } from 'node:crypto';
import {
  bindStorageJob,
  openStorageJournal,
  StorageJournalFullError,
  type StorageApproval,
  type StorageJobKey,
  type StorageJobPolicy,
  type StorageJobReceipt,
} from '@omnitron-dev/omnitron/storage-batch';
import type { IOmnitronInfraService } from '@omnitron-dev/omnitron/dto/services';

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

export async function runApprovedStorageJob(
  infra: IOmnitronInfraService,
  policy: StorageJobPolicy,
  integrityKey: Uint8Array,
  executeOnce: (key: Readonly<StorageJobKey>, expiresAt: string) => Promise<void>,
  readReceipt: (key: Readonly<StorageJobKey>) => Promise<StorageJobReceipt | undefined>,
) {
  const store = openStorageJournal({
    file: '/var/lib/scheduler/storage-journal.sqlite',
    integrityKey,
    policy,
    maxEntries: 1024,
    execute: executeOnce,
    readReceipt,
  });

  try {
    const jobs = bindStorageJob(infra, policy, store.journal);
    const approval: StorageApproval = {
      id: 'page-0042',
      revision: 0,
      subjectHash: sha256('svc:catalog-sync'),
      sourceHash: sha256('snapshot-2027-01-01'),
      cursorHash: sha256('cursor-0041'),
      intentHash: sha256('sync-pages:42'),
      scratchBytes: 16 * 1024 * 1024,
      volumes: policy.destinations.map(({ maxBytes, ...pin }) => ({
        ...pin,
        bytes: Math.min(maxBytes, 64 * 1024 * 1024),
      })),
    };

    const key = store.approve(approval);
    const result = await jobs.run(key.id);
    return result.state === 'reconcile'
      ? await jobs.reconcile(key.id)
      : result;
  } catch (error) {
    if (error instanceof StorageJournalFullError) {
      throw new Error(`Storage journal full (${error.reason})`, { cause: error });
    }
    throw error;
  } finally {
    store.close();
  }
}
```

## Retained infrastructure bindings {#retained-infrastructure-bindings}

When migrating a stack off legacy host-owned infrastructure (`postgres`,
`minio`, `nominatim`), `OmnitronRetainedBindings` (`omnitron retained-bindings`)
runs over the local Unix socket as an explicit custodian protocol using
bilateral Ed25519 + X25519 ECDH-ES/A256GCM sealing:

| Command | Effect |
| ------- | ------ |
| `omnitron retained-bindings identity` | Print the custodian public key identity for bilateral sealing |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Approve a reviewed legacy binding ticket against its exact declaration digest |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Seal or apply an approved binding capsule to a new output file |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Revoke a previously approved binding ticket |

## CLI surface {#cli-surface}

| Command | Effect |
| ------- | ------ |
| `omnitron infra up` | Provision all infrastructure |
| `omnitron infra down` | Stop and remove owned standalone containers by their observed Docker IDs. Their volumes are retained. The legacy `--volumes` flag returns an error. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Local host inventory or the selected stack's observed containers and setup |
| `omnitron infra logs [service] [-f] [-n N]` | Tail container logs |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Open the local stack’s PostgreSQL shell or run SQL once. The command returns the client exit status. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Open the local stack’s Redis shell or execute a Redis command in the selected database. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Review, execute or inspect migrations for a registered stack (including prepared local release migrations with `--release --ledger`) or run standalone workspace migration scripts in dependency order. See [Database migrations](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Recreate owned standalone containers and reuse their existing volumes. |

When several stacks have the same service on one host, select the owning stack explicitly. The CLI matches the project and stack labels and opens the inspected container by ID. A missing scoped application database ends the command with an error. For a remote stack, open a terminal on its node and run the command there.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Full reference: [CLI / Infrastructure](./cli.md#infrastructure).

## Failure modes {#failure-modes}

| Symptom | Cause | Fix |
| ------- | ----- | --- |
| App stuck "waiting for infrastructure" | Critical service unhealthy or timing out | `omnitron infra status` to check; bump `startupTimeout` |
| `omnitron infra up` reports port collision | Two stacks competing for the same port | Use `portOffsets` in stack settings |
| Reconciler keeps recreating a container | Image changed but cache stale | `docker pull` or `omnitron infra reset` |
| Phantom env vars in app | Old service declaration not cleaned | Phantom janitor handles automatically; rerun after retention window |
| Health check passes but app can't connect | Network firewall / Docker network mismatch | Verify the container is on the right network; check `omnitron infra logs <service>` |

## Anti-patterns {#anti-patterns}

- **Hardcoding `DATABASE_URL` in app code.** The whole point of
  the subsystem is to inject it. Read `process.env.DATABASE_URL`.
- **Skipping `critical: true` on essential services.** Without it,
  the app starts before the database is ready and crashes
  hard. Default is `true`; leave it.
- **Sharing a `redis` instance between dev and staging without DB
  offsets.** Keyspaces collide. Use `portOffsets` and
  `redisDbOffset`.
- **Using container reset to clear a database.** Reset retains named volumes. Use the database’s own reviewed maintenance procedure to change its contents.
- **Embedding secrets in env templates as literals.** Use the
  `${secret:X}` template; the daemon decrypts at injection time.
- **Bypassing the resolver to write Docker compose by hand.**
  Drifts from `omnitron.config.ts` cause reconciler thrashing.

## Readiness before provisioning {#readiness-before-provisioning}

Use `omnitron stack diagnose <project> <stack>` or **Stacks → Diagnose** before
starting an environment. This is an observation, not a dry-run execution of
application hooks. It resolves the local infrastructure plan using the same
resolver as provisioning, without reserving ports or registering a new owner.

Automatically inferred database and bucket requirements survive explicit port
or credential overrides. Conflicting declarations for the same container refuse
the plan instead of silently choosing the first application's specification.
An invalid service preset fails resolution rather than falling back to a different
legacy plan. See [Console readiness reports](./console.md#stacks) for coverage and
[CLI exit codes](./cli.md#stack-management) for automation.

## See also {#see-also}

- [Configuration](./configuration.md) — where `infrastructure: { ... }` lives
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Services reference](./services-reference.md) — `OmnitronInfra` methods
- [Architecture](./architecture.md#infrastructure-subsystem) — where this fits
