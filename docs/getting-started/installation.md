---
id: "getting-started/installation"
slug: "/docs/getting-started/installation"
sidebar_position: 1
title: Installation
description: Install only what you need. Server-side Netron ships inside Titan; the browser client is a separate package.
---

# Installation

[Set the project registry](./package-registry.md#project) to `https://registry.omnitron.dev/`. It serves Omnitron packages and proxies third-party dependencies. You can install them without signing in.

Choose a package below or run the [quickstart](./quickstart.md).

| Task | Package | What you get |
| --- | --- | --- |
| Run a service | `@omnitron-dev/titan` | Server-side Netron over HTTP, WebSocket, TCP and Unix sockets |
| Call it from a browser | `@omnitron-dev/netron-browser` | A client usable with any UI framework |
| Add React hooks | `@omnitron-dev/netron-react` | Providers, hooks and cache integration for the browser client |
| Manage processes and stacks | `@omnitron-dev/omnitron` | The CLI and daemon |

## Prerequisites {#prerequisites}

| Tool | Version | Why |
| ---- | ------- | --- |
| **Node.js for Titan** | 22+ | Runs core Titan services in the quickstart. |
| **Node.js for Lumen, `netron-react` & `testing`** | 22.12+ | Declared `engines.node: ">=22.12.0"` on Lumen packages, `titan-lumen`, `netron-react` and `@omnitron-dev/testing`. |
| **Node.js for Omnitron** | 22.14+ on 22.x, 23.6+ on 23.x, or 24+ | The daemon and CLI use SQLite through a native Node-API 10 binding. |
| **pnpm** | 12.31.0 | Use the platform checkout’s `packageManager` pin. The documentation site has its own pin. The quickstart uses npm. |
| **TypeScript** | 7.x native compiler | Source builds use native `tsc`. Libraries that consume the Compiler API use the pinned TypeScript 6 compatibility package. |
| **Bun** (optional) | 1.2+ | Titan apps (`engines.bun: ">=1.2.0"`) may run on Bun; Omnitron daemon needs Node |
| **Deno** (optional) | 2.x | Titan apps may run on Deno; Omnitron daemon needs Node |
| **Docker** (optional) | latest | Required for `omnitron infra` provisioning |

## Backend — `@omnitron-dev/titan` {#backend--omnitron-devtitan}

The backend framework. **This is the only package required to
build a Titan service.** Server-side Netron — including every
transport — is already inside.

```bash
pnpm add @omnitron-dev/titan
```

Subpath imports (use any of these — they're all part of the
single `@omnitron-dev/titan` package):

```typescript
// Core framework:
import { Application, Module, Service, Injectable }
  from '@omnitron-dev/titan';

// Lifecycle interfaces. The root exports OnInit and OnDestroy only;
// the other two come from the application subpath:
import { OnInit, OnDestroy }   from '@omnitron-dev/titan';
import { OnStart, OnStop }     from '@omnitron-dev/titan/application';

// Server-side Netron API. The auth managers live under their own
// subpath — `netron` itself does not re-export them:
import { Netron } from '@omnitron-dev/titan/netron';
import { AuthenticationManager, AuthorizationManager }
  from '@omnitron-dev/titan/netron/auth';

// Per-transport server (each can be enabled independently):
import { HttpTransport }      from '@omnitron-dev/titan/netron/transport/http';
import { WebSocketTransport } from '@omnitron-dev/titan/netron/transport/websocket';
import { TcpTransport }       from '@omnitron-dev/titan/netron/transport/tcp';
import { UnixTransport }      from '@omnitron-dev/titan/netron/transport/unix';

// Server-side HTTP middleware. Authentication is a factory, and the
// built-ins (rate limiting among them) are static methods on one class:
import { createAuthMiddleware, NetronBuiltinMiddleware }
  from '@omnitron-dev/titan/netron/transport/http/middleware';

// Multi-backend (server-side):
import { MultiBackendClient, createMultiBackendClient }
  from '@omnitron-dev/titan/netron/multi-backend';

// Built-in modules:
import { ConfigModule } from '@omnitron-dev/titan/module/config';
import { LoggerModule } from '@omnitron-dev/titan/module/logger';

// DI container primitives (advanced):
import { Container, createToken } from '@omnitron-dev/titan/nexus';

// Validation (`@Validate` is a decorator — see below):
import { z, Contract } from '@omnitron-dev/titan/validation';

// Typed errors:
import { Errors, ErrorCode, TitanError } from '@omnitron-dev/titan/errors';

// Decorators. The root re-exports only the nine DI ones; every
// other decorator — @Public, @Validate, @Auth, @Cache,
// @RateLimit, @Memoize, @Retry — is available ONLY from here:
import { Public, Validate, Memoize, Retry, Timeout }
  from '@omnitron-dev/titan/decorators';
```

For a descriptor shared with browser or React clients, add `@omnitron-dev/netron-protocol` to the contract package and import `ServiceDescriptor` from it. The descriptor pairs the wire name and version with the service interface. [Service contracts](../titan/netron/services.md)

Public Titan entry points include the following.

| Subpath | Contains |
| ------- | -------- |
| `@omnitron-dev/titan` | `Application`, `startApp` / `createApp` / `createModule` / `defineModule` / `createToken`, and exactly nine decorators re-exported from `/decorators`: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy`. **Not** a root import for everything — `@Public`, `@Validate`, `@Auth`, `@Cache`, `@RateLimit`, `@Memoize` and the rest are only in `/decorators` |
| `@omnitron-dev/titan/application` | `Application.create`, and the `OnInit` / `OnStart` / `OnStop` / `OnDestroy` interfaces |
| `@omnitron-dev/titan/lifecycle` | The lifecycle *machinery*: `LifecycleController`, `LifecycleTimeoutError`, `PreparedWork`, `PreparedOperation`, `bucketOf`, `LifecyclePhase`. The interfaces you implement are in `/application` |
| `@omnitron-dev/titan/decorators` | All core decorators (`@Service`, `@Public`, `@Validate`, `@Memoize`, etc.) |
| `@omnitron-dev/titan/netron` | **Server Netron API** — peers, services, descriptors |
| `@omnitron-dev/titan/netron/transport/http` | HTTP server transport |
| `@omnitron-dev/titan/netron/transport/websocket` | WebSocket server transport |
| `@omnitron-dev/titan/netron/transport/tcp` | TCP server transport |
| `@omnitron-dev/titan/netron/transport/unix` | Unix-socket server transport |
| `@omnitron-dev/titan/netron/transport/http/middleware` | HTTP-transport middleware (auth, rate-limit, …) |
| `@omnitron-dev/titan/netron/auth` | `AuthenticationManager`, JWT verify, RLS context mapping |
| `@omnitron-dev/titan/netron/multi-backend` | Multi-backend server-side routing |
| `@omnitron-dev/titan/nexus` | DI container primitives |
| `@omnitron-dev/titan/validation` | zod re-export (`z`), `Contract` / `contract` / `ContractBuilder`, `checkResponseCompatibility`, `ValidationEngine`, `ValidationMiddleware`. `@Validate` is in `/decorators` |
| `@omnitron-dev/titan/module/config` | `ConfigModule` (built-in) |
| `@omnitron-dev/titan/module/logger` | `LoggerModule` (built-in) |
| `@omnitron-dev/titan/module/rls` | RLS decorators |
| `@omnitron-dev/titan/errors` | `Errors` factories + `TitanError` |
| `@omnitron-dev/titan/diagnostics` | Runtime diagnostic snapshots and inspection helpers |
| `@omnitron-dev/titan/types` | Public type-only exports |
| `@omnitron-dev/titan/utils` | Internal utilities |
| `@omnitron-dev/titan/tracing` | OpenTelemetry-style tracing primitives |

Tree-shaking works on every subpath. Production bundles import
the smallest scope they need.

## Optional backend modules {#backend-modules-optional-14-packages}

Install the modules your application uses and keep them on the release selected for Titan. For example, an application that exposes readiness probes and records time series can install the health and metrics modules together.

```bash
pnpm add @omnitron-dev/titan-health @omnitron-dev/titan-metrics
```

The [Titan module catalog](../titan/modules) lists the published packages, their integration points and any additional drivers they require.

## Browser client — `@omnitron-dev/netron-browser` {#browser-client--omnitron-devnetron-browser}

**Framework-agnostic RPC client for the browser.** Works with
any frontend — vanilla JS, React, Vue, Svelte, Solid, Angular,
Lit, plain JS in a Web Worker, Electron renderer, etc.

```bash
pnpm add @omnitron-dev/netron-browser
```

Use directly (no framework):

```typescript
import { createClient } from '@omnitron-dev/netron-browser';

const client = createClient({
  url:       'https://api.example.com',
  transport: 'http',                       // 'http' | 'websocket'
});

await client.connect();

// Type-safe service proxy (type from your shared types package):
import type { UsersService } from '@your-app/contracts';
const users = client.service<UsersService>('users');
const user  = await users.findById('u_42');
```

Carries:

- HTTP + WebSocket transports with auto-reconnect.
- Middleware pipeline (auth, auth-error, CSRF, logging, timing, error-transform).
- `AuthenticationClient` with token refresh, cross-tab sync.
- `BackendPool` for multi-backend routing.
- LRU cache with stale-while-revalidate.
- Typed errors that round-trip from the server intact.

Subpaths:

| Subpath | Contains |
| ------- | -------- |
| `@omnitron-dev/netron-browser` | Root — `createClient`, `watchAuthScope`, `AuthenticationClient`, token storage and transports |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `HttpRefusalError`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/backend` | `BackendClient` with lazy per-transport loading |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient` and `createMultiBackendClient` with lazy per-transport loading |
| `@omnitron-dev/netron-browser/client/http` | `HttpClient` standalone HTTP transport client |
| `@omnitron-dev/netron-browser/client/websocket` | `WebSocketClient` standalone WebSocket transport client |
| `@omnitron-dev/netron-browser/middleware` | All built-in middleware and `errorStatus` |
| `@omnitron-dev/netron-browser/errors` | Typed error hierarchy (`NetronError`, `TitanError`, `ErrorCode`, `Errors`, `toTitanError`; `HttpRefusalError` is exported as a type from root and `/client`) |
| `@omnitron-dev/netron-browser/packet` | Wire packet encoders/decoders and types |
| `@omnitron-dev/netron-browser/types` | Client, auth, transport and multi-backend TypeScript types |
| `@omnitron-dev/netron-browser/utils` | Browser client helpers |

→ Full reference: [netron-browser](../frontend/netron/browser.md).

### When you'd skip this {#when-youd-skip-this}

- Your client isn't a browser. Inside another Titan app (Node /
  Bun / Deno), use `@omnitron-dev/titan/netron` directly —
  server and Node-client APIs share the same shape.

## React bindings — `@omnitron-dev/netron-react` (only for React apps) {#react-bindings--omnitron-devnetron-react-only-for-react-apps}

**React hooks, providers, and cache integration on top of
`netron-browser`.** Install **only** if your frontend uses
React.

```bash
pnpm add @omnitron-dev/netron-react
```

`@omnitron-dev/netron-react` declares `@omnitron-dev/netron-browser` as a direct
dependency (and `react` / `react-dom` `>=18.0.0 || >=19.0.0` as peer
dependencies). Add `@omnitron-dev/netron-browser` to your own `package.json` as
well whenever your application imports from it directly (for example
`AuthenticationClient` or transport subpaths).

```tsx
import { NetronReactClient, NetronProvider, useService }
  from '@omnitron-dev/netron-react';

const client = new NetronReactClient({ url: 'https://api.example.com' });

function App() {
  return <NetronProvider client={client}>...</NetronProvider>;
}

function UserCard({ id }: { id: string }) {
  const users = useService<UsersService>('users');
  const { data, isLoading } = users.findById.useQuery([id]);
  return isLoading ? <Skeleton /> : <div>{data?.email}</div>;
}
```

Provides:

- `useQuery` / `useMutation` / `useSubscription` /
  `useInfiniteQuery` / `useQueries` / `useService`
- `<NetronProvider>` / `<MultiBackendProvider>`
- `<AuthProvider>` + `<AuthGuard>` + `<GuestGuard>` + `useAuth` (exported from `@omnitron-dev/netron-react/auth`)
- `<NetronDevtools>` (currently a `null`-returning placeholder exported from `@omnitron-dev/netron-react/devtools`)
- `TestNetronProvider` for testing (exported from `@omnitron-dev/netron-react/test`)

→ Full reference: [netron-react](../frontend/netron/react.md).

### For Vue / Svelte / Solid / Angular / Lit {#for-vue--svelte--solid--angular--lit}

Use `@omnitron-dev/netron-browser` directly. The client object
has identical methods regardless of framework — wrap them in
your framework's reactivity primitives (e.g., Vue's
`reactive`, Svelte stores, Solid signals).

Community `netron-vue` / `netron-svelte` packages could mirror
`netron-react`'s API exactly. Until they ship, the direct API
from `netron-browser` works in any framework.

## Design system — `@omnitron-dev/prism` (optional, React) {#design-system--omnitron-devprism-optional-react}

50+ MUI v9 components, schema-aware forms, theme. **React-only**
because MUI v9 is React.

```bash
pnpm add @omnitron-dev/prism
```

→ Full reference: [Prism](../frontend/prism).

## Documentation publishing — Lumen (optional) {#documentation-publishing--lumen}

```bash
pnpm add @omnitron-dev/lumen @omnitron-dev/lumen-ast @omnitron-dev/lumen-ui
# Optional Docusaurus migration CLI and Titan-hosted document services:
pnpm add -D @omnitron-dev/lumen-migrate
pnpm add @omnitron-dev/titan-lumen
```

→ Full reference: [Lumen overview](../lumen/overview.md).

## Utilities (optional) {#utilities-optional}

Six framework-agnostic packages used internally and reusable:

```bash
pnpm add @omnitron-dev/access         # dependency-free roles, permission catalogs and compiled checks
pnpm add @omnitron-dev/common         # type predicates, promise helpers, data structures
pnpm add @omnitron-dev/cuid           # collision-resistant URL-safe IDs
pnpm add @omnitron-dev/eventemitter   # async event emitter (parallel/serial/reduce)
pnpm add @omnitron-dev/msgpack        # MessagePack + native JS types (Date, Map, Set, …)
pnpm add @omnitron-dev/kb             # knowledge-base framework (server-side)
```

→ Full reference: [Utilities](../utilities).

## Testing utilities (dev-only) {#testing-utilities-dev-only}

```bash
pnpm add -D @omnitron-dev/testing
```

Cross-runtime testing primitives — Node + Bun + Deno from one
source. → [Testing](../testing).

## Supervisor (opt-in) — `@omnitron-dev/omnitron` {#supervisor-opt-in--omnitron-devomnitron}

The application supervisor + CLI + web console + MCP server.
**Optional.** Install only when you outgrow a single Titan
app — see
[Titan vs Omnitron](../foundations/titan-vs-omnitron.md).

For a project-local CLI, install the package in the configured workspace. Check the version before starting any services.

```bash
pnpm add -D @omnitron-dev/omnitron
pnpm exec omnitron --version
```

For a global command, name the registry explicitly.

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --version
```

→ Full reference: [Omnitron](../omnitron/overview.md).

## Install matrices — common setups {#install-matrices--common-setups}

### Backend-only service (RPC server, no frontend) {#backend-only-service-rpc-server-no-frontend}

```bash
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth
```

Server-side Netron with HTTP + WS + TCP + Unix transports is
already inside `titan` — no extra install.

### Backend + browser client (any frontend framework) {#backend--browser-client-any-frontend-framework}

```bash
# Backend:
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth

# Browser (works for Vue / Svelte / Solid / Angular / Lit / vanilla):
pnpm add @omnitron-dev/netron-browser
```

### Backend + React frontend {#backend--react-frontend}

```bash
# Backend:
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth

# Frontend (React-specific):
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react @omnitron-dev/prism
```

### Full operator-supervised platform {#full-operator-supervised-platform}

```bash
pnpm add -D @omnitron-dev/omnitron
```

### Service-to-service (one Titan app calling another) {#service-to-service-one-titan-app-calling-another}

No client package needed. Use `@omnitron-dev/titan/netron`
directly in the caller — same API:

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
import { createNullLogger } from '@omnitron-dev/titan/module/logger';

// A logger is required; `create` also starts it, which `connect` needs.
const netron = await Netron.create(createNullLogger());
const peer   = await netron.connect('tcp://other-service:4001');
const users  = await peer.queryInterface<UsersService>('users@1.0.0');
```

## Verify {#verify}

```bash
pnpm list @omnitron-dev/titan --depth 0
node --input-type=module -e "import { Application } from '@omnitron-dev/titan'; console.log(Application.name)"
```

For Omnitron:

```bash
omnitron --version
omnitron ping
```
