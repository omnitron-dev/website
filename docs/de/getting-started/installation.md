---
sidebar_position: 1
id: "de/getting-started/installation"
slug: "/de/docs/getting-started/installation"
title: "Installationsanleitung"
description: "Installieren Sie nur das, was Sie benötigen. Serverseitiges Netron ist direkt in Titan enthalten; der Browser-Client ist ein separates Paket."
locale: "de"
canonicalId: "getting-started/installation"
canonicalSha256: "a6b76cb4f9a99193"
---

# Installation {#installation}

[Legen Sie die Projekt-Registry](./package-registry.md#project) auf `https://registry.omnitron.dev/` fest. Sie stellt Omnitron-Pakete bereit und fungiert als Proxy für Abhängigkeiten von Drittanbietern. Sie können diese ohne Anmeldung installieren.

Wählen Sie unten ein Paket aus oder führen Sie den [Schnellstart](./quickstart.md) durch.

| Aufgabe | Paket | Was Sie erhalten |
| --- | --- | --- |
| Einen Service ausführen | `@omnitron-dev/titan` | Serverseitiges Netron über HTTP, WebSocket, TCP und Unix-Sockets |
| Aufruf aus einem Browser | `@omnitron-dev/netron-browser` | Ein Client, der mit jedem UI-Framework verwendet werden kann |
| React-Hooks hinzufügen | `@omnitron-dev/netron-react` | Provider, Hooks und Cache-Integration für den Browser-Client |
| Prozesse und Stacks verwalten | `@omnitron-dev/omnitron` | Die CLI und der Daemon |

## Voraussetzungen {#prerequisites}

| Tool | Version | Zweck |
| ---- | ------- | ----- |
| **Node.js für Titan** | 22+ | Führt zentrale Titan-Services im Schnellstart aus. |
| **Node.js für Lumen, `netron-react` & `testing`** | 22.12+ | Deklariertes `engines.node: ">=22.12.0"` für Lumen-Pakete, `titan-lumen`, `netron-react` und `@omnitron-dev/testing`. |
| **Node.js für Omnitron** | 22.14+ unter 22.x, 23.6+ unter 23.x oder 24+ | Der Daemon und die CLI verwenden SQLite über ein natives Node-API-10-Binding. |
| **pnpm** | 12.31.0 | Verwenden Sie den `packageManager`-Pin des Plattform-Checkouts. Die Dokumentationsseite hat einen eigenen Pin. Der Schnellstart verwendet npm. |
| **TypeScript** | 7.x nativer Compiler | Source-Builds verwenden das native `tsc`. Bibliotheken, die die Compiler API nutzen, verwenden das gepinnte Kompatibilitätspaket für TypeScript 6. |
| **Bun** (optional) | 1.2+ | Titan-Apps (`engines.bun: ">=1.2.0"`) können unter Bun ausgeführt werden; der Omnitron-Daemon benötigt Node |
| **Deno** (optional) | 2.x | Titan-Apps können unter Deno ausgeführt werden; der Omnitron-Daemon benötigt Node |
| **Docker** (optional) | aktuellste Version | Erforderlich für das Provisioning mit `omnitron infra` |

## Backend — `@omnitron-dev/titan` {#backend--omnitron-devtitan}

Das Backend-Framework. **Dies ist das einzige Paket, das zum
Erstellen eines Titan-Service erforderlich ist.** Serverseitiges Netron — einschließlich jedes
Transports — ist bereits enthalten.

```bash
pnpm add @omnitron-dev/titan
```

Subpath-Importe (Sie können jeden davon verwenden — sie sind alle Teil des
einzigen Pakets `@omnitron-dev/titan`):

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

Für einen Descriptor, der mit Browser- oder React-Clients geteilt wird, fügen Sie `@omnitron-dev/netron-protocol` zum Contract-Paket hinzu und importieren Sie `ServiceDescriptor` daraus. Der Descriptor verknüpft den Wire-Namen und die Version mit dem Service-Interface. [Service-Verträge](../titan/netron/services.md)

Zu den öffentlichen Einstiegspunkten von Titan gehören die folgenden:

| Subpath | Enthält |
| ------- | ------- |
| `@omnitron-dev/titan` | `Application`, `startApp` / `createApp` / `createModule` / `defineModule` / `createToken` und genau neun aus `/decorators` re-exportierte Dekoratoren: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy`. **Kein** Root-Import für alles — `@Public`, `@Validate`, `@Auth`, `@Cache`, `@RateLimit`, `@Memoize` und die übrigen befinden sich nur in `/decorators` |
| `@omnitron-dev/titan/application` | `Application.create` sowie die Interfaces `OnInit` / `OnStart` / `OnStop` / `OnDestroy` |
| `@omnitron-dev/titan/lifecycle` | Die Lifecycle-*Maschinerie*: `LifecycleController`, `LifecycleTimeoutError`, `PreparedWork`, `PreparedOperation`, `bucketOf`, `LifecyclePhase`. Die Interfaces, die Sie implementieren, befinden sich in `/application` |
| `@omnitron-dev/titan/decorators` | Alle Core-Dekoratoren (`@Service`, `@Public`, `@Validate`, `@Memoize` usw.) |
| `@omnitron-dev/titan/netron` | **Server-Netron-API** — Peers, Services, Descriptoren |
| `@omnitron-dev/titan/netron/transport/http` | HTTP-Server-Transport |
| `@omnitron-dev/titan/netron/transport/websocket` | WebSocket-Server-Transport |
| `@omnitron-dev/titan/netron/transport/tcp` | TCP-Server-Transport |
| `@omnitron-dev/titan/netron/transport/unix` | Unix-Socket-Server-Transport |
| `@omnitron-dev/titan/netron/transport/http/middleware` | HTTP-Transport-Middleware (Auth, Rate-Limit, …) |
| `@omnitron-dev/titan/netron/auth` | `AuthenticationManager`, JWT-Verifizierung, RLS-Kontext-Mapping |
| `@omnitron-dev/titan/netron/multi-backend` | Serverseitiges Multi-Backend-Routing |
| `@omnitron-dev/titan/nexus` | DI-Container-Primitive |
| `@omnitron-dev/titan/validation` | zod-Re-Export (`z`), `Contract` / `contract` / `ContractBuilder`, `checkResponseCompatibility`, `ValidationEngine`, `ValidationMiddleware`. `@Validate` befindet sich in `/decorators` |
| `@omnitron-dev/titan/module/config` | `ConfigModule` (integriert) |
| `@omnitron-dev/titan/module/logger` | `LoggerModule` (integriert) |
| `@omnitron-dev/titan/module/rls` | RLS-Dekoratoren |
| `@omnitron-dev/titan/errors` | `Errors`-Factories + `TitanError` |
| `@omnitron-dev/titan/diagnostics` | Runtime-Diagnose-Snapshots und Inspektions-Helper |
| `@omnitron-dev/titan/types` | Öffentliche Type-only-Exporte |
| `@omnitron-dev/titan/utils` | Interne Hilfsfunktionen |
| `@omnitron-dev/titan/tracing` | Tracing-Primitive im OpenTelemetry-Stil |

Tree-Shaking funktioniert bei jedem Subpath. Produktions-Bundles importieren
den kleinsten benötigten Umfang.

## Optionale Backend-Module {#backend-modules-optional-14-packages}

Installieren Sie die Module, die Ihre Anwendung verwendet, und halten Sie sie auf dem für Titan gewählten Release. Eine Anwendung, die beispielsweise Readiness-Probes bereitstellt und Zeitreihen aufzeichnet, kann die Health- und Metrics-Module gemeinsam installieren.

```bash
pnpm add @omnitron-dev/titan-health @omnitron-dev/titan-metrics
```

Der [Titan-Modulkatalog](../titan/modules) listet die veröffentlichten Pakete, ihre Integrationspunkte und alle zusätzlich benötigten Treiber auf.

## Browser-Client — `@omnitron-dev/netron-browser` {#browser-client--omnitron-devnetron-browser}

**Framework-agnostischer RPC-Client für den Browser.** Funktioniert mit
jedem Frontend — Vanilla JS, React, Vue, Svelte, Solid, Angular,
Lit, reinem JS in einem Web Worker, Electron-Renderer usw.

```bash
pnpm add @omnitron-dev/netron-browser
```

Direkte Verwendung (ohne Framework):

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

Enthält:

- HTTP- + WebSocket-Transporte mit automatischer Wiederverbindung.
- Middleware-Pipeline (Auth, Auth-Error, CSRF, Logging, Timing, Error-Transform).
- `AuthenticationClient` mit Token-Aktualisierung und Cross-Tab-Synchronisierung.
- `BackendPool` für Multi-Backend-Routing.
- LRU-Cache mit Stale-While-Revalidate.
- Typisierte Fehler, die den Round-Trip vom Server unversehrt überstehen.

Subpaths:

| Subpath | Enthält |
| ------- | ------- |
| `@omnitron-dev/netron-browser` | Root — `createClient`, `watchAuthScope`, `AuthenticationClient`, Token-Speicherung und Transporte |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `HttpRefusalError`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/backend` | `BackendClient` mit Lazy-Loading pro Transport |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient` und `createMultiBackendClient` mit Lazy-Loading pro Transport |
| `@omnitron-dev/netron-browser/client/http` | `HttpClient` als eigenständiger HTTP-Transport-Client |
| `@omnitron-dev/netron-browser/client/websocket` | `WebSocketClient` als eigenständiger WebSocket-Transport-Client |
| `@omnitron-dev/netron-browser/middleware` | Alle integrierten Middlewares und `errorStatus` |
| `@omnitron-dev/netron-browser/errors` | Typisierte Fehlerhierarchie (`NetronError`, `TitanError`, `ErrorCode`, `Errors`, `toTitanError`; `HttpRefusalError` wird als Typ vom Root und von `/client` exportiert) |
| `@omnitron-dev/netron-browser/packet` | Wire-Packet-Encoder/-Decoder und -Typen |
| `@omnitron-dev/netron-browser/types` | TypeScript-Typen für Client, Auth, Transport und Multi-Backend |
| `@omnitron-dev/netron-browser/utils` | Browser-Client-Helper |

→ Vollständige Referenz: [netron-browser](../frontend/netron/browser.md).

### Wann Sie dieses Paket überspringen können {#when-youd-skip-this}

- Ihr Client ist kein Browser. Innerhalb einer anderen Titan-App (Node /
  Bun / Deno) verwenden Sie `@omnitron-dev/titan/netron` direkt —
  die Server- und Node-Client-APIs teilen dieselbe Form.

## React-Bindings — `@omnitron-dev/netron-react` (nur für React-Apps) {#react-bindings--omnitron-devnetron-react-only-for-react-apps}

**React-Hooks, Provider und Cache-Integration auf Basis von
`netron-browser`.** Installieren Sie dieses Paket **nur**, wenn Ihr Frontend
React verwendet.

```bash
pnpm add @omnitron-dev/netron-react
```

`@omnitron-dev/netron-react` deklariert `@omnitron-dev/netron-browser` als direkte
Abhängigkeit (sowie `react` / `react-dom` `>=18.0.0 || >=19.0.0` als Peer-Dependencies).
Fügen Sie `@omnitron-dev/netron-browser` ebenfalls zu Ihrer eigenen `package.json` hinzu,
wann immer Ihre Anwendung direkt daraus importiert (beispielsweise
`AuthenticationClient` oder Transport-Subpaths).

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

- `useQuery` / `useMutation` / `useSubscription` /
  `useInfiniteQuery` / `useQueries` / `useService`
- `<NetronProvider>` / `<MultiBackendProvider>`
- `<AuthProvider>` + `<AuthGuard>` + `<GuestGuard>` + `useAuth`
- `<NetronDevtools>` (derzeit ein `null`-zurückgebender Platzhalter, exportiert aus `@omnitron-dev/netron-react/devtools`)
- `TestNetronProvider` für Tests

→ Vollständige Referenz: [netron-react](../frontend/netron/react.md).

### Für Vue / Svelte / Solid / Angular / Lit {#for-vue--svelte--solid--angular--lit}

Verwenden Sie `@omnitron-dev/netron-browser` direkt. Das Client-Objekt
verfügt unabhängig vom Framework über identische Methoden — kapseln Sie diese
in den Reaktivitätsprimitiven Ihres Frameworks (z. B. `reactive` in Vue,
Svelte-Stores, Solid-Signals).

Community-Pakete wie `netron-vue` / `netron-svelte` könnten die API von
`netron-react` exakt widerspiegeln. Bis diese verfügbar sind, funktioniert die direkte API
aus `netron-browser` in jedem Framework.

## Design-System — `@omnitron-dev/prism` (optional, React) {#design-system--omnitron-devprism-optional-react}

Über 50 MUI-v9-Komponenten, schema-bewusste Formulare, Theme. **Nur für React**,
da MUI v9 auf React basiert.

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

## Utilities (optional) {#utilities-optional}

Sechs Framework-agnostische Pakete, die intern verwendet werden und wiederverwendbar sind:

```bash
pnpm add @omnitron-dev/access         # dependency-free roles, permission catalogs and compiled checks
pnpm add @omnitron-dev/common         # type predicates, promise helpers, data structures
pnpm add @omnitron-dev/cuid           # collision-resistant URL-safe IDs
pnpm add @omnitron-dev/eventemitter   # async event emitter (parallel/serial/reduce)
pnpm add @omnitron-dev/msgpack        # MessagePack + native JS types (Date, Map, Set, …)
pnpm add @omnitron-dev/kb             # knowledge-base framework (server-side)
```

→ Vollständige Referenz: [Utilities](../utilities).

## Testing-Utilities (nur für die Entwicklung) {#testing-utilities-dev-only}

```bash
pnpm add -D @omnitron-dev/testing
```

Plattformübergreifende Testing-Primitive — Node + Bun + Deno aus einer einzigen
Quelle. → [Testing](../testing).

## Supervisor (opt-in) — `@omnitron-dev/omnitron` {#supervisor-opt-in--omnitron-devomnitron}

Der Anwendungs-Supervisor + CLI + Web-Konsole + MCP-Server.
**Optional.** Installieren Sie ihn nur, wenn Sie über eine einzelne Titan-App
hinauswachsen — siehe
[Titan vs. Omnitron](../foundations/titan-vs-omnitron.md).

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

Serverseitiges Netron mit HTTP- + WS- + TCP- + Unix-Transporten ist
bereits in `titan` enthalten — keine zusätzliche Installation nötig.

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

Kein Client-Paket erforderlich. Verwenden Sie `@omnitron-dev/titan/netron`
direkt im Aufrufer — dieselbe API:

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
import { createNullLogger } from '@omnitron-dev/titan/module/logger';

// A logger is required; `create` also starts it, which `connect` needs.
const netron = await Netron.create(createNullLogger());
const peer   = await netron.connect('tcp://other-service:4001');
const users  = await peer.queryInterface<UsersService>('users@1.0.0');
```

## Überprüfung {#verify}

```bash
pnpm list @omnitron-dev/titan --depth 0
node --input-type=module -e "import { Application } from '@omnitron-dev/titan'; console.log(Application.name)"
```

Für Omnitron:

```bash
omnitron --version
omnitron ping
```
