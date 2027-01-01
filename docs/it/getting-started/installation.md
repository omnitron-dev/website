---
sidebar_position: 1
id: "it/getting-started/installation"
slug: "/it/docs/getting-started/installation"
title: "Installazione"
description: "Installa solo ciò che ti serve. Netron lato server è incluso in Titan; il client per browser è un pacchetto separato."
locale: "it"
canonicalId: "getting-started/installation"
canonicalSha256: "5f273109719e1ae2"
---

# Installazione {#installation}

[Imposta il registro del progetto](./package-registry.md#project) su `https://registry.omnitron.dev/`. Questo fornisce i pacchetti Omnitron e funge da proxy per le dipendenze di terze parti. Puoi installarli senza effettuare l'accesso.

Scegli un pacchetto qui sotto oppure segui la [guida rapida](./quickstart.md).

| Attività | Pacchetto | Cosa ottieni |
| --- | --- | --- |
| Eseguire un servizio | `@omnitron-dev/titan` | Netron lato server su HTTP, WebSocket, TCP e socket Unix |
| Chiamarlo da un browser | `@omnitron-dev/netron-browser` | Un client utilizzabile con qualsiasi framework UI |
| Aggiungere hook React | `@omnitron-dev/netron-react` | Provider, hook e integrazione della cache per il client browser |
| Gestire processi e stack | `@omnitron-dev/omnitron` | La CLI e il demone |

## Prerequisiti {#prerequisites}

| Strumento | Versione | Motivo |
| ---- | ------- | --- |
| **Node.js per Titan** | 22+ | Esegue i servizi Titan principali nella guida rapida. |
| **Node.js per Lumen, `netron-react` e `testing`** | 22.12+ | `engines.node: ">=22.12.0"` dichiarato sui pacchetti Lumen, `titan-lumen`, `netron-react` e `@omnitron-dev/testing`. |
| **Node.js per Omnitron** | 22.14+ su 22.x, 23.6+ su 23.x o 24+ | Il demone e la CLI usano SQLite tramite un binding nativo Node-API 10. |
| **pnpm** | 12.31.0 | Usa il pin `packageManager` del checkout della piattaforma. Il sito della documentazione ha il proprio pin. La guida rapida usa npm. |
| **TypeScript** | Compilatore nativo 7.x | Le build da sorgente usano `tsc` nativo. Le librerie che utilizzano la Compiler API usano il pacchetto di compatibilità TypeScript 6 bloccato alla versione prevista. |
| **Bun** (opzionale) | 1.2+ | Le app Titan (`engines.bun: ">=1.2.0"`) possono essere eseguite su Bun; il demone Omnitron richiede Node |
| **Deno** (opzionale) | 2.x | Le app Titan possono essere eseguite su Deno; il demone Omnitron richiede Node |
| **Docker** (opzionale) | latest | Necessario per il provisioning tramite `omnitron infra` |

## Backend — `@omnitron-dev/titan` {#backend--omnitron-devtitan}

Il framework backend. **Questo è l'unico pacchetto necessario per
creare un servizio Titan.** Netron lato server — inclusi tutti i
trasporti — è già al suo interno.

```bash
pnpm add @omnitron-dev/titan
```

Importazioni tramite subpath (puoi usare una qualsiasi di queste — fanno tutte parte
dell'unico pacchetto `@omnitron-dev/titan`):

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

Per un descrittore condiviso con client browser o React, aggiungi `@omnitron-dev/netron-protocol` al pacchetto dei contratti e importa `ServiceDescriptor` da esso. Il descrittore associa il nome sul wire e la versione all'interfaccia del servizio. [Contratti di servizio](../titan/netron/services.md)

Gli entry point pubblici di Titan includono i seguenti.

| Subpath | Contiene |
| ------- | -------- |
| `@omnitron-dev/titan` | `Application`, `startApp` / `createApp` / `createModule` / `defineModule` / `createToken`, ed esattamente nove decoratori riesportati da `/decorators`: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy`. **Non** è un'importazione root per tutto — `@Public`, `@Validate`, `@Auth`, `@Cache`, `@RateLimit`, `@Memoize` e tutti gli altri sono solo in `/decorators` |
| `@omnitron-dev/titan/application` | `Application.create` e le interfacce `OnInit` / `OnStart` / `OnStop` / `OnDestroy` |
| `@omnitron-dev/titan/lifecycle` | I *meccanismi* del ciclo di vita: `LifecycleController`, `LifecycleTimeoutError`, `PreparedWork`, `PreparedOperation`, `bucketOf`, `LifecyclePhase`. Le interfacce da implementare si trovano in `/application` |
| `@omnitron-dev/titan/decorators` | Tutti i decoratori principali (`@Service`, `@Public`, `@Validate`, `@Memoize`, ecc.) |
| `@omnitron-dev/titan/netron` | **API Netron server** — peer, servizi, descrittori |
| `@omnitron-dev/titan/netron/transport/http` | Trasporto server HTTP |
| `@omnitron-dev/titan/netron/transport/websocket` | Trasporto server WebSocket |
| `@omnitron-dev/titan/netron/transport/tcp` | Trasporto server TCP |
| `@omnitron-dev/titan/netron/transport/unix` | Trasporto server su socket Unix |
| `@omnitron-dev/titan/netron/transport/http/middleware` | Middleware per trasporto HTTP (autenticazione, rate-limit, …) |
| `@omnitron-dev/titan/netron/auth` | `AuthenticationManager`, verifica JWT, mappatura del contesto RLS |
| `@omnitron-dev/titan/netron/multi-backend` | Routing multi-backend lato server |
| `@omnitron-dev/titan/nexus` | Primitive del container DI |
| `@omnitron-dev/titan/validation` | Riesportazione di zod (`z`), `Contract` / `contract` / `ContractBuilder`, `checkResponseCompatibility`, `ValidationEngine`, `ValidationMiddleware`. `@Validate` si trova in `/decorators` |
| `@omnitron-dev/titan/module/config` | `ConfigModule` (integrato) |
| `@omnitron-dev/titan/module/logger` | `LoggerModule` (integrato) |
| `@omnitron-dev/titan/module/rls` | Decoratori RLS |
| `@omnitron-dev/titan/errors` | Factory `Errors` + `TitanError` |
| `@omnitron-dev/titan/diagnostics` | Snapshot diagnostici a runtime e helper di ispezione |
| `@omnitron-dev/titan/types` | Esportazioni pubbliche di soli tipi |
| `@omnitron-dev/titan/utils` | Utilità interne |
| `@omnitron-dev/titan/tracing` | Primitive di tracing in stile OpenTelemetry |

Il tree-shaking funziona su ogni subpath. I bundle di produzione importano
solo la porzione minima di cui hanno bisogno.

## Moduli backend opzionali {#backend-modules-optional-14-packages}

Installa i moduli utilizzati dalla tua applicazione e mantienili sulla stessa release selezionata per Titan. Ad esempio, un'applicazione che espone probe di readiness e registra serie temporali può installare insieme i moduli health e metrics.

```bash
pnpm add @omnitron-dev/titan-health @omnitron-dev/titan-metrics
```

Il [catalogo dei moduli Titan](../titan/modules) elenca i pacchetti pubblicati, i rispettivi punti di integrazione e gli eventuali driver aggiuntivi richiesti.

## Client browser — `@omnitron-dev/netron-browser` {#browser-client--omnitron-devnetron-browser}

**Client RPC indipendente dal framework per il browser.** Funziona con
qualsiasi frontend — vanilla JS, React, Vue, Svelte, Solid, Angular,
Lit, semplice JS in un Web Worker, renderer Electron, ecc.

```bash
pnpm add @omnitron-dev/netron-browser
```

Usa direttamente (senza framework):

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

Include:

- Trasporti HTTP + WebSocket con riconnessione automatica.
- Pipeline middleware (auth, retry, cache, circuit breaker, tracing).
- `AuthenticationClient` con aggiornamento del token e sincronizzazione tra schede.
- `BackendPool` per il routing multi-backend.
- Cache LRU con stale-while-revalidate.
- Errori tipizzati che viaggiano dal server e ritornano intatti.

Subpath:

| Subpath | Contiene |
| ------- | -------- |
| `@omnitron-dev/netron-browser` | Root — `createClient`, `watchAuthScope`, `AuthenticationClient`, archiviazione token e trasporti |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `HttpRefusalError`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/backend` | `BackendClient` con caricamento lazy per singolo trasporto |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient` e `createMultiBackendClient` con caricamento lazy per singolo trasporto |
| `@omnitron-dev/netron-browser/client/http` | `HttpClient` client di trasporto HTTP standalone |
| `@omnitron-dev/netron-browser/client/websocket` | `WebSocketClient` client di trasporto WebSocket standalone |
| `@omnitron-dev/netron-browser/middleware` | Tutti i middleware integrati e `errorStatus` |
| `@omnitron-dev/netron-browser/errors` | Gerarchia di errori tipizzati (`RefusalError`, `NetronError`, `TitanError`, `ErrorCode`) |
| `@omnitron-dev/netron-browser/packet` | Encoder/decoder dei pacchetti wire e relativi tipi |
| `@omnitron-dev/netron-browser/types` | Tipi TypeScript per client, auth, trasporti e multi-backend |
| `@omnitron-dev/netron-browser/utils` | Helper per il client browser |

→ Riferimento completo: [netron-browser](../frontend/netron/browser.md).

### Quando evitarlo {#when-youd-skip-this}

- Il tuo client non è un browser. All'interno di un'altra app Titan (Node /
  Bun / Deno), usa direttamente `@omnitron-dev/titan/netron` —
  le API server e quelle client per Node condividono la stessa forma.

## Binding React — `@omnitron-dev/netron-react` (solo per app React) {#react-bindings--omnitron-devnetron-react-only-for-react-apps}

**Hook React, provider e integrazione della cache basati su
`netron-browser`.** Installa **solo** se il tuo frontend utilizza
React.

```bash
pnpm add @omnitron-dev/netron-react
```

`@omnitron-dev/netron-react` dichiara `@omnitron-dev/netron-browser` come dipendenza
diretta (e `react` / `react-dom` `>=18.0.0 || >=19.0.0` come peer
dependency). Aggiungi `@omnitron-dev/netron-browser` anche al tuo `package.json`
ogni volta che l'applicazione importa direttamente da esso (ad esempio
`AuthenticationClient` o i subpath dei trasporti).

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

Fornisce:

- `useQuery` / `useMutation` / `useSubscription` /
  `useInfiniteQuery` / `useQueries` / `useService`
- `<NetronProvider>` / `<MultiBackendProvider>`
- `<AuthProvider>` + `<AuthGuard>` + `<GuestGuard>` + `useAuth`
- `<NetronDevtools>` (pannello in stile React DevTools)
- `TestNetronProvider` per i test

→ Riferimento completo: [netron-react](../frontend/netron/react.md).

### Per Vue / Svelte / Solid / Angular / Lit {#for-vue--svelte--solid--angular--lit}

Usa direttamente `@omnitron-dev/netron-browser`. L'oggetto client
ha metodi identici indipendentemente dal framework — avvolgili nelle
primitive di reattività del tuo framework (ad es., `reactive` di Vue,
store di Svelte, signal di Solid).

Eventuali pacchetti della community `netron-vue` / `netron-svelte` potrebbero rispecchiare
esattamente l'API di `netron-react`. Finché non saranno disponibili, l'API diretta
di `netron-browser` funziona in qualsiasi framework.

## Design system — `@omnitron-dev/prism` (opzionale, React) {#design-system--omnitron-devprism-optional-react}

Oltre 50 componenti MUI v9, form basati su schemi, tema. **Solo per React**
perché MUI v9 è basato su React.

```bash
pnpm add @omnitron-dev/prism
```

→ Riferimento completo: [Prism](../frontend/prism).

## Pubblicazione della documentazione — Lumen (opzionale) {#documentation-publishing--lumen}

```bash
pnpm add @omnitron-dev/lumen @omnitron-dev/lumen-ast @omnitron-dev/lumen-ui
# Optional Docusaurus migration CLI and Titan-hosted document services:
pnpm add -D @omnitron-dev/lumen-migrate
pnpm add @omnitron-dev/titan-lumen
```

→ Riferimento completo: [Panoramica di Lumen](../lumen/overview.md).

## Utilità (opzionale) {#utilities-optional}

Sei pacchetti indipendenti dal framework utilizzati internamente e riutilizzabili:

```bash
pnpm add @omnitron-dev/access         # dependency-free roles, permission catalogs and compiled checks
pnpm add @omnitron-dev/common         # type predicates, promise helpers, data structures
pnpm add @omnitron-dev/cuid           # collision-resistant URL-safe IDs
pnpm add @omnitron-dev/eventemitter   # async event emitter (parallel/serial/reduce)
pnpm add @omnitron-dev/msgpack        # MessagePack + native JS types (Date, Map, Set, …)
pnpm add @omnitron-dev/kb             # knowledge-base framework (server-side)
```

→ Riferimento completo: [Utilità](../utilities).

## Utilità di test (solo per sviluppo) {#testing-utilities-dev-only}

```bash
pnpm add -D @omnitron-dev/testing
```

Primitive di test cross-runtime — Node + Bun + Deno da un unico
sorgente. → [Test](../testing).

## Supervisore (opt-in) — `@omnitron-dev/omnitron` {#supervisor-opt-in--omnitron-devomnitron}

Il supervisore di applicazioni + CLI + console web + server MCP.
**Opzionale.** Installalo solo quando una singola app Titan non ti basta più —
consulta
[Titan vs Omnitron](../foundations/titan-vs-omnitron.md).

Per una CLI locale al progetto, installa il pacchetto nel workspace configurato. Verifica la versione prima di avviare qualsiasi servizio.

```bash
pnpm add -D @omnitron-dev/omnitron
pnpm exec omnitron --version
```

Per un comando globale, specifica esplicitamente il registro.

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --version
```

→ Riferimento completo: [Omnitron](../omnitron/overview.md).

## Matrici di installazione — configurazioni comuni {#install-matrices--common-setups}

### Servizio solo backend (server RPC, nessun frontend) {#backend-only-service-rpc-server-no-frontend}

```bash
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth
```

Netron lato server con trasporti HTTP + WS + TCP + Unix è
già incluso in `titan` — nessuna installazione aggiuntiva.

### Backend + client browser (qualsiasi framework frontend) {#backend--browser-client-any-frontend-framework}

```bash
# Backend:
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth

# Browser (works for Vue / Svelte / Solid / Angular / Lit / vanilla):
pnpm add @omnitron-dev/netron-browser
```

### Backend + frontend React {#backend--react-frontend}

```bash
# Backend:
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth

# Frontend (React-specific):
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react @omnitron-dev/prism
```

### Piattaforma completa gestita dal supervisore {#full-operator-supervised-platform}

```bash
pnpm add -D @omnitron-dev/omnitron
```

### Da servizio a servizio (un'app Titan che ne chiama un'altra) {#service-to-service-one-titan-app-calling-another}

Non serve alcun pacchetto client. Usa `@omnitron-dev/titan/netron`
direttamente nel chiamante — stessa API:

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
import { createNullLogger } from '@omnitron-dev/titan/module/logger';

// A logger is required; `create` also starts it, which `connect` needs.
const netron = await Netron.create(createNullLogger());
const peer   = await netron.connect('tcp://other-service:4001');
const users  = await peer.queryInterface<UsersService>('users@1.0.0');
```

## Verifica {#verify}

```bash
pnpm list @omnitron-dev/titan --depth 0
node --input-type=module -e "import { Application } from '@omnitron-dev/titan'; console.log(Application.name)"
```

Per Omnitron:

```bash
omnitron --version
omnitron ping
```
