---
sidebar_position: 1
id: "de/getting-started/installation"
slug: "/de/docs/getting-started/installation"
title: "Installationsanleitung"
description: "Installieren Sie nur das, was Sie benötigen. Serverseitiges Netron ist bereits in Titan enthalten; der Browser-Client ist ein separates Paket."
locale: "de"
canonicalId: "getting-started/installation"
canonicalSha256: "d57af4935e37889f"
---

# Installationsanleitung {#installation}

[Konfigurieren Sie die Projekt-Registry](./package-registry.md#project) auf `https://registry.omnitron.dev/`. Sie stellt Omnitron-Pakete bereit und fungiert als Proxy für Abhängigkeiten von Drittanbietern. Sie können diese ohne Anmeldung installieren.

Wählen Sie unten ein Paket aus oder führen Sie den [Schnellstart](./quickstart.md) durch.

| Aufgabe | Paket | Leistungsumfang |
| --- | --- | --- |
| Einen Service ausführen | `@omnitron-dev/titan` | Serverseitiges Netron über HTTP, WebSocket, TCP und Unix-Sockets |
| Aus einem Browser aufrufen | `@omnitron-dev/netron-browser` | Ein Client, der mit jedem UI-Framework verwendet werden kann |
| React-Hooks hinzufügen | `@omnitron-dev/netron-react` | Provider, Hooks und Cache-Integration für den Browser-Client |
| Prozesse und Stacks verwalten | `@omnitron-dev/omnitron` | Die CLI und der Daemon |

## Voraussetzungen {#prerequisites}

| Tool | Version | Warum |
| ---- | ------- | ----- |
| **Node.js für Titan** | 22+ | Führt die zentralen Titan-Services im Schnellstart aus. |
| **Node.js für Lumen, `netron-react` & `testing`** | 22.12+ | Deklariertes `engines.node: ">=22.12.0"` in Lumen-Paketen, `titan-lumen`, `netron-react` und `@omnitron-dev/testing`. |
| **Node.js für Omnitron** | 22.14+ bei 22.x, 23.6+ bei 23.x oder 24+ | Der Daemon und die CLI verwenden SQLite über ein natives Node-API-10-Binding. |
| **pnpm** | 12.16.1 | Verwenden Sie den `packageManager`-Pin des Plattform-Checkouts. Die Dokumentations-Site hat ihren eigenen Pin. Der Schnellstart verwendet npm. |
| **TypeScript** | 7.x nativer Compiler | Source-Builds verwenden das native `tsc`. Bibliotheken, die die Compiler-API nutzen, verwenden das gepinnte TypeScript-6-Kompatibilitätspaket. |
| **Bun** (optional) | 1.2+ | Titan-Apps (`engines.bun: ">=1.2.0"`) können auf Bun laufen; der Omnitron-Daemon benötigt Node |
| **Deno** (optional) | 2.x | Titan-Apps können auf Deno laufen; der Omnitron-Daemon benötigt Node |
| **Docker** (optional) | latest | Erforderlich für die Bereitstellung mit `omnitron infra` |

## Backend — `@omnitron-dev/titan` {#backend--omnitron-devtitan}

Das Backend-Framework. **Dies ist das einzige Paket, das zum Erstellen eines Titan-Services erforderlich ist.** Serverseitiges Netron — einschließlich jedes Transports — ist bereits enthalten.

```bash
pnpm add @omnitron-dev/titan
```

Subpath-Imports (verwenden Sie beliebige davon — sie sind alle Teil des einzigen Pakets `@omnitron-dev/titan`):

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

Für einen Deskriptor, der mit Browser- oder React-Clients geteilt wird, fügen Sie `@omnitron-dev/netron-protocol` zum Contract-Paket hinzu und importieren `ServiceDescriptor` daraus. Der Deskriptor verknüpft den Wire-Namen und die Version mit der Service-Schnittstelle. [Service-Contracts](../titan/netron/services.md)

Zu den öffentlichen Titan-Einstiegspunkten gehören die folgenden.

| Subpath | Inhalt |
| ------- | ------ |
| `@omnitron-dev/titan` | `Application`, `startApp` / `createApp` / `createModule` / `defineModule` / `createToken` sowie genau neun aus `/decorators` re-exportierte Dekoratoren: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy`. **Kein** Root-Import für alles — `@Public`, `@Validate`, `@Auth`, `@Cache`, `@RateLimit`, `@Memoize` und die übrigen befinden sich ausschließlich in `/decorators` |
| `@omnitron-dev/titan/application` | `Application.create` sowie die Schnittstellen `OnInit` / `OnStart` / `OnStop` / `OnDestroy` |
| `@omnitron-dev/titan/lifecycle` | Die Lifecycle-*Mechanik*: `LifecycleController`, `LifecycleTimeoutError`, `bucketOf`, `LifecyclePhase`. Die Schnittstellen, die Sie implementieren, befinden sich in `/application` |
| `@omnitron-dev/titan/decorators` | Alle Core-Dekoratoren (`@Service`, `@Public`, `@Validate`, `@Memoize` usw.) |
| `@omnitron-dev/titan/netron` | **Server-Netron-API** — Peers, Services, Deskriptoren |
| `@omnitron-dev/titan/netron/transport/http` | HTTP-Server-Transport |
| `@omnitron-dev/titan/netron/transport/websocket` | WebSocket-Server-Transport |
| `@omnitron-dev/titan/netron/transport/tcp` | TCP-Server-Transport |
| `@omnitron-dev/titan/netron/transport/unix` | Unix-Socket-Server-Transport |
| `@omnitron-dev/titan/netron/transport/http/middleware` | HTTP-Transport-Middleware (Auth, Rate-Limit, …) |
| `@omnitron-dev/titan/netron/auth` | `AuthenticationManager`, JWT-Verifizierung, RLS-Kontext-Mapping |
| `@omnitron-dev/titan/netron/multi-backend` | Serverseitiges Multi-Backend-Routing |
| `@omnitron-dev/titan/nexus` | DI-Container-Primitive |
| `@omnitron-dev/titan/validation` | zod-Re-Export (`z`), `Contract` / `contract` / `ContractBuilder`, `ValidationEngine`, `ValidationMiddleware`. `@Validate` befindet sich in `/decorators` |
| `@omnitron-dev/titan/module/config` | `ConfigModule` (integriert) |
| `@omnitron-dev/titan/module/logger` | `LoggerModule` (integriert) |
| `@omnitron-dev/titan/module/rls` | RLS-Dekoratoren |
| `@omnitron-dev/titan/errors` | `Errors`-Factories + `TitanError` |
| `@omnitron-dev/titan/diagnostics` | Runtime-Diagnose-Snapshots und Inspektionshilfen |
| `@omnitron-dev/titan/types` | Öffentliche reine Typ-Exporte |
| `@omnitron-dev/titan/utils` | Interne Hilfsfunktionen |
| `@omnitron-dev/titan/tracing` | Tracing-Primitive im OpenTelemetry-Stil |

Tree-Shaking funktioniert bei jedem Subpath. Produktions-Bundles importieren nur den kleinsten benötigten Umfang.

## Optionale Backend-Module {#backend-modules-optional-14-packages}

Installieren Sie die Module, die Ihre Anwendung verwendet, und halten Sie diese auf demselben Release wie Titan. Beispielsweise kann eine Anwendung, die Readiness-Probes bereitstellt und Zeitreihen erfasst, das Health- und das Metrics-Modul zusammen installieren.

```bash
pnpm add @omnitron-dev/titan-health @omnitron-dev/titan-metrics
```

Der [Titan-Modulkatalog](../titan/modules) listet die veröffentlichten Pakete, deren Integrationspunkte und alle zusätzlich erforderlichen Treiber auf.

## Browser-Client — `@omnitron-dev/netron-browser` {#browser-client--omnitron-devnetron-browser}

**Framework-unabhängiger RPC-Client für den Browser.** Funktioniert mit jedem Frontend — Vanilla JS, React, Vue, Svelte, Solid, Angular, Lit, reinem JS in einem Web Worker, Electron-Renderer usw.

```bash
pnpm add @omnitron-dev/netron-browser
```

Direkt verwenden (ohne Framework):

```typescript
import { createClient } from '@omnitron-dev/netron-browser';

const client = createClient({
  url:       'https://api.example.com',
  transport: 'http',                       // 'http' | 'websocket' | 'auto'
});

await client.connect();

// Type-safe service proxy (type from your shared types package):
import type { UsersService } from '@your-app/contracts';
const users = client.service<UsersService>('users');
const user  = await users.findById('u_42');
```

Enthält:

- HTTP- + WebSocket-Transporte mit automatischem Reconnect.
- Middleware-Pipeline (Auth, Retry, Cache, Circuit Breaker, Tracing).
- `AuthenticationClient` mit Token-Aktualisierung und Tab-übergreifender Synchronisierung.
- `BackendPool` für Multi-Backend-Routing.
- LRU-Cache mit Stale-While-Revalidate.
- Typisierte Fehler, die vom Server unverändert im Round-Trip zurückgegeben werden.

Subpaths:

| Subpath | Inhalt |
| ------- | ------ |
| `@omnitron-dev/netron-browser` | Root — `createClient`, `watchAuthScope`, `AuthenticationClient`, Token-Speicher und Transporte |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/backend` | `BackendClient` mit Lazy-Loading pro Transport |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient` und `createMultiBackendClient` mit Lazy-Loading pro Transport |
| `@omnitron-dev/netron-browser/client/http` | `HttpClient` eigenständiger HTTP-Transport-Client |
| `@omnitron-dev/netron-browser/client/websocket` | `WebSocketClient` eigenständiger WebSocket-Transport-Client |
| `@omnitron-dev/netron-browser/middleware` | Alle integrierten Middlewares und `errorStatus` |
| `@omnitron-dev/netron-browser/errors` | Typisierte Fehlerhierarchie (`RefusalError`, `NetronError`, `TitanError`, `ErrorCode`) |
| `@omnitron-dev/netron-browser/packet` | Wire-Paket-Encoder/-Decoder und Typen |
| `@omnitron-dev/netron-browser/types` | TypeScript-Typen für Client, Auth, Transport und Multi-Backend |
| `@omnitron-dev/netron-browser/utils` | Hilfsfunktionen für den Browser-Client |

→ Vollständige Referenz: [netron-browser](../frontend/netron/browser.md).

### Wann Sie dies überspringen können {#when-youd-skip-this}

- Ihr Client ist kein Browser. Innerhalb einer anderen Titan-App (Node / Bun / Deno) verwenden Sie direkt `@omnitron-dev/titan/netron` — Server- und Node-Client-APIs teilen sich dieselbe Struktur.

## React-Bindings — `@omnitron-dev/netron-react` (nur für React-Apps) {#react-bindings--omnitron-devnetron-react-only-for-react-apps}

**React-Hooks, Provider und Cache-Integration auf Basis von `netron-browser`.** Installieren Sie dieses Paket **nur**, wenn Ihr Frontend React verwendet.

```bash
pnpm add @omnitron-dev/netron-react
```

`@omnitron-dev/netron-react` deklariert `@omnitron-dev/netron-browser` als direkte Abhängigkeit (sowie `react` / `react-dom` `>=18.0.0 || >=19.0.0` als Peer-Dependencies). Fügen Sie `@omnitron-dev/netron-browser` auch zu Ihrer eigenen `package.json` hinzu, wann immer Ihre Anwendung direkt daraus importiert (z. B. `AuthenticationClient` oder Transport-Subpaths).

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

Stellt bereit:

- `useQuery` / `useMutation` / `useSubscription` / `useInfiniteQuery` / `useQueries` / `useService`
- `<NetronProvider>` / `<MultiBackendProvider>`
- `<AuthProvider>` + `<AuthGuard>` + `<GuestGuard>` + `useAuth`
- `<NetronDevtools>` (Panel im Stil der React DevTools)
- `TestNetronProvider` für Tests

→ Vollständige Referenz: [netron-react](../frontend/netron/react.md).

### Für Vue / Svelte / Solid / Angular / Lit {#for-vue--svelte--solid--angular--lit}

Verwenden Sie `@omnitron-dev/netron-browser` direkt. Das Client-Objekt bietet unabhängig vom Framework identische Methoden — kapseln Sie diese in den Reaktivitätsprimitiven Ihres Frameworks (z. B. `reactive` in Vue, Svelte-Stores, Solid-Signals).

Community-Pakete wie `netron-vue` / `netron-svelte` könnten die API von `netron-react` exakt widerspiegeln. Bis diese erscheinen, funktioniert die direkte API aus `netron-browser` in jedem Framework.

## Design-System — `@omnitron-dev/prism` (optional, React) {#design-system--omnitron-devprism-optional-react}

Über 50 MUI-v9-Komponenten, schema-gestützte Formulare, Theme. **Nur für React**, da MUI v9 auf React basiert.

```bash
pnpm add @omnitron-dev/prism
```

→ Vollständige Referenz: [Prism](../frontend/prism).

## Dokumentationsveröffentlichung — Lumen (optional) {#documentation-publishing--lumen}

```bash
pnpm add @omnitron-dev/lumen @omnitron-dev/lumen-ast @omnitron-dev/lumen-ui
# Optional Docusaurus migration CLI and Titan-hosted document services:
pnpm add -D @omnitron-dev/lumen-migrate
pnpm add @omnitron-dev/titan-lumen
```

→ Vollständige Referenz: [Lumen-Übersicht](../lumen/overview.md).

## Hilfsbibliotheken (optional) {#utilities-optional}

Sechs framework-unabhängige Pakete, die intern genutzt werden und wiederverwendbar sind:

```bash
pnpm add @omnitron-dev/access         # dependency-free roles, permission catalogs and compiled checks
pnpm add @omnitron-dev/common         # type predicates, promise helpers, data structures
pnpm add @omnitron-dev/cuid           # collision-resistant URL-safe IDs
pnpm add @omnitron-dev/eventemitter   # async event emitter (parallel/serial/reduce)
pnpm add @omnitron-dev/msgpack        # MessagePack + native JS types (Date, Map, Set, …)
pnpm add @omnitron-dev/kb             # knowledge-base framework (server-side)
```

→ Vollständige Referenz: [Hilfsbibliotheken](../utilities).

## Test-Hilfsprogramme (nur für die Entwicklung) {#testing-utilities-dev-only}

```bash
pnpm add -D @omnitron-dev/testing
```

Runtime-übergreifende Test-Primitive — Node + Bun + Deno aus einer einzigen Quelle. → [Testing](../testing).

## Supervisor (opt-in) — `@omnitron-dev/omnitron` {#supervisor-opt-in--omnitron-devomnitron}

Der Application-Supervisor + CLI + Web-Konsole + MCP-Server. **Optional.** Installieren Sie dieses Paket nur, wenn Sie über eine einzelne Titan-App hinauswachsen — siehe [Titan vs. Omnitron](../foundations/titan-vs-omnitron.md).

Für eine projektlokale CLI installieren Sie das Paket im konfigurierten Workspace. Prüfen Sie die Version, bevor Sie Services starten.

```bash
pnpm add -D @omnitron-dev/omnitron
pnpm exec omnitron --version
```

Für einen globalen Befehl geben Sie die Registry explizit an.

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --version
```

→ Vollständige Referenz: [Omnitron](../omnitron/overview.md).

## Installationsmatrizen — gängige Setups {#install-matrices--common-setups}

### Reiner Backend-Service (RPC-Server, kein Frontend) {#backend-only-service-rpc-server-no-frontend}

```bash
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth
```

Serverseitiges Netron mit HTTP- + WS- + TCP- + Unix-Transporten ist bereits in `titan` enthalten — keine zusätzliche Installation erforderlich.

### Backend + Browser-Client (beliebiges Frontend-Framework) {#backend--browser-client-any-frontend-framework}

```bash
# Backend:
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth

# Browser (works for Vue / Svelte / Solid / Angular / Lit / vanilla):
pnpm add @omnitron-dev/netron-browser
```

### Backend + React-Frontend {#backend--react-frontend}

```bash
# Backend:
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth

# Frontend (React-specific):
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react @omnitron-dev/prism
```

### Vollständige Operator-überwachte Plattform {#full-operator-supervised-platform}

```bash
pnpm add -D @omnitron-dev/omnitron
```

### Service-zu-Service (eine Titan-App ruft eine andere auf) {#service-to-service-one-titan-app-calling-another}

Kein Client-Paket erforderlich. Verwenden Sie `@omnitron-dev/titan/netron` direkt im Aufrufer — dieselbe API:

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
import { createNullLogger } from '@omnitron-dev/titan/module/logger';

// A logger is required; `create` also starts it, which `connect` needs.
const netron = await Netron.create(createNullLogger());
const peer   = await netron.connect('tcp://other-service:4001');
const users  = await peer.queryInterface<UsersService>('users@1.0.0');
```

## Verifizieren {#verify}

```bash
pnpm list @omnitron-dev/titan --depth 0
node --input-type=module -e "import { Application } from '@omnitron-dev/titan'; console.log(Application.name)"
```

Für Omnitron:

```bash
omnitron --version
omnitron ping
```
