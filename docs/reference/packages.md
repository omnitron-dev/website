---
id: "reference/packages"
slug: "/docs/reference/packages"
sidebar_position: 1
title: Package Index
description: Every package shipped from the monorepo, grouped by role.
---

# Package Index

These packages come from the [private Omnitron registry](../getting-started/package-registry.md). Configure your project and check read access before running the install commands.

Choose a package by the part of the system you are building. The [API index](./api-index.mdx) lists the public entry points and symbol declarations at the indexed commit. For a source SDK or a mixed-version application, check the [compatibility guide](./compatibility.md) and [composition boundaries](../foundations/composition.md).

## Server-side / Backend {#server-side--backend}

### Core framework {#core-framework}

| Package | What | Required? |
| ------- | ---- | :-------: |
| [`@omnitron-dev/titan`](../titan/overview.md) | Backend framework — DI, modules, lifecycle, **server-side Netron with all 4 transports (HTTP/WS/TCP/Unix) built in**, validation, errors | ✓ |

`@omnitron-dev/titan` is **self-sufficient**. Server-side
Netron — including every transport — ships inside it as subpath
exports (`@omnitron-dev/titan/netron`,
`@omnitron-dev/titan/netron/transport/{http,websocket,tcp,unix}`).
No extra package is needed for the server.

### Backend modules (opt-in) {#backend-modules-opt-in}

Separately installable packages from the same workspace release. Install declared
peers and optional drivers for the selected backend; do not infer independent
version compatibility from the package boundary.

| Package | Purpose |
| ------- | ------- |
| [`@omnitron-dev/titan-auth`](../titan/modules/auth.mdx) | JWT/JWKS authentication (HS256 / RS256 / ES256), shared-session, session-authority and `service-token` presets, cookie/bearer token transports and owner recovery |
| [`@omnitron-dev/titan-cache`](../titan/modules/cache.mdx) | LRU/LFU and optional caller-supplied L2 adapter |
| [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) | Kysely + migrations + RLS plugin |
| [`@omnitron-dev/titan-discovery`](../titan/modules/discovery.mdx) | Redis-backed service discovery + heartbeats |
| [`@omnitron-dev/titan-events`](../titan/modules/events.mdx) | In-process event bus with history |
| [`@omnitron-dev/titan-health`](../titan/modules/health.mdx) | Health + readiness probes (k8s-shaped) |
| [`@omnitron-dev/titan-lock`](../titan/modules/lock.mdx) | Distributed Redis locks (Lua scripts, UUID ownership) |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Titan-hosted document services, access filtering, live editing and MCP adapter |
| [`@omnitron-dev/titan-mailer`](../titan/modules/mailer.mdx) | SMTP service, templates and optional durable SQL outbox worker |
| [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx) | Native counters / gauges / histograms and time-series storage; optional text export |
| [`@omnitron-dev/titan-notifications`](../titan/modules/notifications.mdx) | Multi-channel delivery + DLQ + rotif messaging |
| [`@omnitron-dev/titan-pm`](../titan/modules/pm.mdx) | Process manager / worker pools / autoscaling |
| [`@omnitron-dev/titan-ratelimit`](../titan/modules/ratelimit.mdx) | Token-bucket / sliding-window / fixed-window |
| [`@omnitron-dev/titan-redis`](../titan/modules/redis.mdx) | Redis client (clusters, sentinel, named instances) |
| [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) | Local and S3 object adapters |
| [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) | Cron / interval / timeout with persistence |
| [`@omnitron-dev/titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) | Store-and-forward telemetry (WAL-backed) |

## Browser-side / Frontend {#browser-side--frontend}

| Package | Framework | Required when |
| ------- | --------- | ------------- |
| [`@omnitron-dev/netron-browser`](../frontend/netron/browser.md) | **Framework-agnostic** — vanilla JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | You build a browser client that calls a Titan backend |
| [`@omnitron-dev/netron-react`](../frontend/netron/react.md) | **React-only** — optional layer on top of netron-browser | Your frontend uses React |
| [`@omnitron-dev/prism`](../frontend/prism/index.md) | **React-only** — MUI v9 design system | Your frontend uses React and you want pre-built components |

**Use matrix:**

| Frontend stack | Install |
| -------------- | ------- |
| Vanilla JS / TypeScript | `netron-browser` only |
| Vue 3 | `netron-browser` only (wrap in `reactive`/`ref`) |
| Svelte | `netron-browser` only (wrap in stores) |
| Solid | `netron-browser` only (wrap in signals) |
| Angular | `netron-browser` only (wrap in services / RxJS) |
| Lit | `netron-browser` only |
| React 19 (Prism) | `netron-browser` + `netron-react` (+ optional `prism`) |
| Web Worker | `netron-browser` only |

## Documentation and publishing (Lumen) {#documentation-and-publishing-lumen}

| Package | Role |
| ------- | ---- |
| [`@omnitron-dev/lumen`](../lumen/overview.md) | Static documentation compiler, corpus graph, verification gates, Pagefind search and CLI |
| [`@omnitron-dev/lumen-ast`](../lumen/authoring.md) | Markdown/PDX parser, typed AST, HTML/Markdown/Typst transforms, highlighting, diagrams and MCP contract |
| [`@omnitron-dev/lumen-ui`](../lumen/this-site.md) | Documentation layouts, localized search dialog and selective island hydration runtime |
| [`@omnitron-dev/lumen-migrate`](../lumen/this-site.md#layout-search-and-migration-packages) | Docusaurus content migration and route/anchor contract comparison |

## Supervisor (opt-in) {#supervisor-opt-in}

| Package | What |
| ------- | ---- |
| [`@omnitron-dev/omnitron`](../omnitron/overview.md) | Application supervisor + CLI + web console + MCP server. Optional. See [Titan vs Omnitron](../foundations/titan-vs-omnitron.md). |

## Shared utilities (framework-agnostic) {#shared-utilities-framework-agnostic}

Focused packages. Used internally by everything
above; reusable in non-Omnitron projects.

| Package | Purpose |
| ------- | ------- |
| [`@omnitron-dev/access`](../auth/access-policy.md) | Dependency-free roles, permission catalogs and compiled checks |
| [`@omnitron-dev/common`](../utilities/common.md) | Type predicates, promise helpers, object tools, data structures |
| [`@omnitron-dev/cuid`](../utilities/cuid.md) | Collision-resistant URL-safe unique IDs |
| [`@omnitron-dev/eventemitter`](../utilities/eventemitter.md) | Async event emitter with parallel/serial/reduce |
| [`@omnitron-dev/msgpack`](../utilities/msgpack.md) | Extensible MessagePack with native JS types (Date, Map, Set, BigInt, Error) |
| [`@omnitron-dev/kb`](../utilities/kb.md) | Knowledge-base framework (backs `omnitron kb mcp`) |
| [`@omnitron-dev/testing`](../testing/testing-package.md) | Cross-runtime testing utilities (Node + Bun + Deno) |

### Shared internals {#shared-internals}

Two more packages exist and are published, but you install
neither: `titan` and `netron-browser` both depend on them, and
that is the point — each is a single definition that used to be a
pair of copies drifting apart on either side of the wire.

| Package | Purpose |
| ------- | ------- |
| [`@omnitron-dev/netron-protocol`](./protocol.md) | Wire packets, service definitions, identifiers and the shared error hierarchy. Dependency-free |
| [`@omnitron-dev/netron-http-core`](./protocol.md) | Environment-neutral HTTP primitives — cache manager, retry manager, query builder, configurable request proxy |

Their versions move with the packages that consume them; pin
those, not these.

See [Protocol and HTTP primitives](./protocol.md) for these packages and
[API index](./api-index.mdx) for all declared entry points.

## License {#license}

MIT across every package.

## Install matrices {#install-matrices}

### Backend service only {#backend-service-only}

```bash
pnpm add @omnitron-dev/titan
# + any titan-* modules you need
```

### Backend + browser client (any framework) {#backend--browser-client-any-framework}

```bash
# Backend (server Netron + 4 transports already inside):
pnpm add @omnitron-dev/titan

# Browser (works with any framework):
pnpm add @omnitron-dev/netron-browser
```

### Backend + React frontend {#backend--react-frontend}

```bash
# Backend:
pnpm add @omnitron-dev/titan

# React frontend:
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react @omnitron-dev/prism
```

### Full Omnitron-supervised platform {#full-omnitron-supervised-platform}

```bash
pnpm add @omnitron-dev/titan
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react
pnpm add -D @omnitron-dev/omnitron
```

## See also {#see-also}

- [Installation](../getting-started/installation.md) — detailed install paths + subpath imports
- [Titan vs Omnitron](../foundations/titan-vs-omnitron.md) — what runs without Omnitron
- [Architecture](../foundations/architecture.md) — how the layers compose
- [Comparison](../comparison.md) — vs alternative stacks
