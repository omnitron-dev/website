---
sidebar_position: 1
id: "pl/getting-started/installation"
slug: "/pl/docs/getting-started/installation"
title: "Instalacja"
description: "Zainstaluj tylko to, czego potrzebujesz. Serwerowy Netron jest dostarczany wewnątrz Titan; klient przeglądarkowy to osobny pakiet."
locale: "pl"
canonicalId: "getting-started/installation"
canonicalSha256: "0a8bfef38c948282"
---

# Instalacja {#installation}

[Ustaw rejestr projektu](./package-registry.md#project) na `https://registry.omnitron.dev/`. Udostępnia on pakiety Omnitron oraz pośredniczy w pobieraniu zależności zewnętrznych. Możesz je instalować bez logowania.

Wybierz pakiet poniżej lub uruchom [szybki start](./quickstart.md).

| Zadanie | Pakiet | Co otrzymujesz |
| --- | --- | --- |
| Uruchomienie usługi | `@omnitron-dev/titan` | Serwerowy Netron przez HTTP, WebSocket, TCP i gniazda Uniksa |
| Wywołanie jej z przeglądarki | `@omnitron-dev/netron-browser` | Klient działający z dowolnym frameworkiem UI |
| Dodanie hooków React | `@omnitron-dev/netron-react` | Dostawcy (providers), hooki i integracja pamięci podręcznej dla klienta przeglądarkowego |
| Zarządzanie procesami i stosami | `@omnitron-dev/omnitron` | CLI oraz demon |

## Wymagania wstępne {#prerequisites}

| Narzędzie | Wersja | Dlaczego |
| ---- | ------- | --- |
| **Node.js dla Titan** | 22+ | Uruchamia podstawowe usługi Titan w szybkim starcie. |
| **Node.js dla Lumen, `netron-react` i `testing`** | 22.12+ | Zadeklarowane `engines.node: ">=22.12.0"` w pakietach Lumen, `titan-lumen`, `netron-react` oraz `@omnitron-dev/testing`. |
| **Node.js dla Omnitron** | 22.14+ na 22.x, 23.6+ na 23.x lub 24+ | Demon i CLI korzystają z SQLite poprzez natywne wiązanie Node-API 10. |
| **pnpm** | 12.31.0 | Użyj przypiętej wersji `packageManager` z kopii roboczej platformy. Strona dokumentacji ma własną przypiętą wersję. Szybki start używa npm. |
| **TypeScript** | natywny kompilator 7.x | Budowanie ze źródeł używa natywnego `tsc`. Biblioteki korzystające z Compiler API używają przypiętego pakietu zgodności TypeScript 6. |
| **Bun** (opcjonalnie) | 1.2+ | Aplikacje Titan (`engines.bun: ">=1.2.0"`) mogą działać na Bun; demon Omnitron wymaga Node |
| **Deno** (opcjonalnie) | 2.x | Aplikacje Titan mogą działać na Deno; demon Omnitron wymaga Node |
| **Docker** (opcjonalnie) | latest | Wymagany do udostępniania infrastruktury przez `omnitron infra` |

## Backend — `@omnitron-dev/titan` {#backend--omnitron-devtitan}

Framework backendowy. **Jest to jedyny pakiet wymagany do
zbudowania usługi Titan.** Serwerowy Netron — wraz z każdym
transportem — jest już zawarty w środku.

```bash
pnpm add @omnitron-dev/titan
```

Importy podścieżek (użyj dowolnego z nich — wszystkie są częścią
pojedynczego pakietu `@omnitron-dev/titan`):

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

Aby współdzielić deskryptor z klientami przeglądarkowymi lub React, dodaj `@omnitron-dev/netron-protocol` do pakietu kontraktów i zaimportuj z niego `ServiceDescriptor`. Deskryptor łączy nazwę i wersję w protokole sieciowym z interfejsem usługi. [Kontrakty usług](../titan/netron/services.md)

Publiczne punkty wejścia Titan obejmują następujące ścieżki.

| Podścieżka | Zawiera |
| ------- | -------- |
| `@omnitron-dev/titan` | `Application`, `startApp` / `createApp` / `createModule` / `defineModule` / `createToken` oraz dokładnie dziewięć dekoratorów reeksportowanych z `/decorators`: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy`. **Nie** jest to import główny dla wszystkiego — `@Public`, `@Validate`, `@Auth`, `@Cache`, `@RateLimit`, `@Memoize` i pozostałe znajdują się wyłącznie w `/decorators` |
| `@omnitron-dev/titan/application` | `Application.create` oraz interfejsy `OnInit` / `OnStart` / `OnStop` / `OnDestroy` |
| `@omnitron-dev/titan/lifecycle` | *Mechanika* cyklu życia: `LifecycleController`, `LifecycleTimeoutError`, `PreparedWork`, `PreparedOperation`, `bucketOf`, `LifecyclePhase`. Interfejsy, które implementujesz, znajdują się w `/application` |
| `@omnitron-dev/titan/decorators` | Wszystkie podstawowe dekoratory (`@Service`, `@Public`, `@Validate`, `@Memoize` itd.) |
| `@omnitron-dev/titan/netron` | **Serwerowe API Netron** — węzły (peers), usługi, deskryptory |
| `@omnitron-dev/titan/netron/transport/http` | Transport serwerowy HTTP |
| `@omnitron-dev/titan/netron/transport/websocket` | Transport serwerowy WebSocket |
| `@omnitron-dev/titan/netron/transport/tcp` | Transport serwerowy TCP |
| `@omnitron-dev/titan/netron/transport/unix` | Transport serwerowy przez gniazda Uniksa |
| `@omnitron-dev/titan/netron/transport/http/middleware` | Middleware transportu HTTP (uwierzytelnianie, ograniczanie przepustowości, …) |
| `@omnitron-dev/titan/netron/auth` | `AuthenticationManager`, weryfikacja JWT, mapowanie kontekstu RLS |
| `@omnitron-dev/titan/netron/multi-backend` | Serwerowy routing wielobackendowy |
| `@omnitron-dev/titan/nexus` | Prymitywy kontenera DI |
| `@omnitron-dev/titan/validation` | Reeksport zod (`z`), `Contract` / `contract` / `ContractBuilder`, `checkResponseCompatibility`, `ValidationEngine`, `ValidationMiddleware`. `@Validate` znajduje się w `/decorators` |
| `@omnitron-dev/titan/module/config` | `ConfigModule` (wbudowany) |
| `@omnitron-dev/titan/module/logger` | `LoggerModule` (wbudowany) |
| `@omnitron-dev/titan/module/rls` | Dekoratory RLS |
| `@omnitron-dev/titan/errors` | Fabryki `Errors` + `TitanError` |
| `@omnitron-dev/titan/diagnostics` | Migawki diagnostyczne czasu wykonania i funkcje pomocnicze inspekcji |
| `@omnitron-dev/titan/types` | Publiczne eksporty wyłącznie typów |
| `@omnitron-dev/titan/utils` | Wewnętrzne narzędzia pomocnicze |
| `@omnitron-dev/titan/tracing` | Prymitywy śledzenia w stylu OpenTelemetry |

Tree-shaking działa na każdej podścieżce. Paczki produkcyjne importują
najmniejszy zakres, jakiego potrzebują.

## Opcjonalne moduły backendowe {#backend-modules-optional-14-packages}

Zainstaluj moduły używane przez Twoją aplikację i utrzymuj je w wydaniu wybranym dla Titan. Na przykład aplikacja udostępniająca sondy gotowości (readiness probes) i rejestrująca szeregi czasowe może zainstalować jednocześnie moduły zdrowia i metryk.

```bash
pnpm add @omnitron-dev/titan-health @omnitron-dev/titan-metrics
```

[Katalog modułów Titan](../titan/modules) zawiera listę opublikowanych pakietów, ich punktów integracji oraz wszelkich dodatkowych sterowników, których wymagają.

## Klient przeglądarkowy — `@omnitron-dev/netron-browser` {#browser-client--omnitron-devnetron-browser}

**Niezależny od frameworka klient RPC dla przeglądarki.** Działa z
dowolnym frontendem — czystym JS, React, Vue, Svelte, Solid, Angular,
Lit, zwykłym JS w Web Workerze, rendererze Electron itp.

```bash
pnpm add @omnitron-dev/netron-browser
```

Użyj bezpośrednio (bez frameworka):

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

Zawiera:

- Transporty HTTP + WebSocket z automatycznym ponownym łączeniem.
- Potok middleware (uwierzytelnianie, ponawianie prób, pamięć podręczna, wyłącznik automatyczny, śledzenie).
- `AuthenticationClient` z odświeżaniem tokenów i synchronizacją między kartami.
- `BackendPool` do routingu wielobackendowego.
- Pamięć podręczna LRU ze strategią stale-while-revalidate.
- Typowane błędy, które wracają z serwera w nienaruszonej postaci.

Podścieżki:

| Podścieżka | Zawiera |
| ------- | -------- |
| `@omnitron-dev/netron-browser` | Korzeń — `createClient`, `watchAuthScope`, `AuthenticationClient`, przechowywanie tokenów i transporty |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `HttpRefusalError`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/backend` | `BackendClient` z leniwym ładowaniem dla poszczególnych transportów |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient` oraz `createMultiBackendClient` z leniwym ładowaniem dla poszczególnych transportów |
| `@omnitron-dev/netron-browser/client/http` | Samodzielny klient transportu HTTP `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Samodzielny klient transportu WebSocket `WebSocketClient` |
| `@omnitron-dev/netron-browser/middleware` | Wszystkie wbudowane middleware i `errorStatus` |
| `@omnitron-dev/netron-browser/errors` | Typowana hierarchia błędów (`RefusalError`, `NetronError`, `TitanError`, `ErrorCode`) |
| `@omnitron-dev/netron-browser/packet` | Kodery/dekodery pakietów sieciowych i typy |
| `@omnitron-dev/netron-browser/types` | Typy TypeScript dla klienta, uwierzytelniania, transportu i obsługi wielu backendów |
| `@omnitron-dev/netron-browser/utils` | Funkcje pomocnicze klienta przeglądarkowego |

→ Pełna dokumentacja referencyjna: [netron-browser](../frontend/netron/browser.md).

### Kiedy warto to pominąć {#when-youd-skip-this}

- Twój klient nie działa w przeglądarce. Wewnątrz innej aplikacji Titan (Node /
  Bun / Deno) użyj bezpośrednio `@omnitron-dev/titan/netron` —
  API serwera i klienta Node mają ten sam kształt.

## Powiązania dla Reacta — `@omnitron-dev/netron-react` (tylko dla aplikacji React) {#react-bindings--omnitron-devnetron-react-only-for-react-apps}

**Hooki React, dostawcy (providers) i integracja pamięci podręcznej zbudowane na bazie
`netron-browser`.** Zainstaluj **wyłącznie** wtedy, gdy Twój frontend używa
Reacta.

```bash
pnpm add @omnitron-dev/netron-react
```

`@omnitron-dev/netron-react` deklaruje `@omnitron-dev/netron-browser` jako bezpośrednią
zależność (oraz `react` / `react-dom` `>=18.0.0 || >=19.0.0` jako zależności równorzędne — peer dependencies). Dodaj `@omnitron-dev/netron-browser` także do własnego pliku `package.json`,
ilekroć Twoja aplikacja importuje z niego bezpośrednio (na przykład
`AuthenticationClient` lub podścieżki transportów).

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

Zapewnia:

- `useQuery` / `useMutation` / `useSubscription` /
  `useInfiniteQuery` / `useQueries` / `useService`
- `<NetronProvider>` / `<MultiBackendProvider>`
- `<AuthProvider>` + `<AuthGuard>` + `<GuestGuard>` + `useAuth`
- `<NetronDevtools>` (obecnie element zastępczy zwracający `null`, eksportowany z `@omnitron-dev/netron-react/devtools`)
- `TestNetronProvider` do testowania

→ Pełna dokumentacja referencyjna: [netron-react](../frontend/netron/react.md).

### Dla Vue / Svelte / Solid / Angular / Lit {#for-vue--svelte--solid--angular--lit}

Użyj bezpośrednio `@omnitron-dev/netron-browser`. Obiekt klienta
ma identyczne metody niezależnie od frameworka — opakuj je w
prymitywy reaktywności swojego frameworka (np. `reactive` w Vue,
store'y Svelte, sygnały Solid).

Pakiety społecznościowe `netron-vue` / `netron-svelte` mogłyby dokładnie odzwierciedlać
API `netron-react`. Dopóki nie zostaną wydane, bezpośrednie API
z `netron-browser` działa w każdym frameworku.

## System projektowania — `@omnitron-dev/prism` (opcjonalny, React) {#design-system--omnitron-devprism-optional-react}

Ponad 50 komponentów MUI v9, formularze świadome schematów, motyw. **Tylko dla Reacta**,
ponieważ MUI v9 opiera się na Reactcie.

```bash
pnpm add @omnitron-dev/prism
```

→ Pełna dokumentacja referencyjna: [Prism](../frontend/prism).

## Publikowanie dokumentacji — Lumen (opcjonalne) {#documentation-publishing--lumen}

```bash
pnpm add @omnitron-dev/lumen @omnitron-dev/lumen-ast @omnitron-dev/lumen-ui
# Optional Docusaurus migration CLI and Titan-hosted document services:
pnpm add -D @omnitron-dev/lumen-migrate
pnpm add @omnitron-dev/titan-lumen
```

→ Pełna dokumentacja referencyjna: [Przegląd Lumen](../lumen/overview.md).

## Narzędzia pomocnicze (opcjonalne) {#utilities-optional}

Sześć niezależnych od frameworka pakietów używanych wewnętrznie i możliwych do ponownego wykorzystania:

```bash
pnpm add @omnitron-dev/access         # dependency-free roles, permission catalogs and compiled checks
pnpm add @omnitron-dev/common         # type predicates, promise helpers, data structures
pnpm add @omnitron-dev/cuid           # collision-resistant URL-safe IDs
pnpm add @omnitron-dev/eventemitter   # async event emitter (parallel/serial/reduce)
pnpm add @omnitron-dev/msgpack        # MessagePack + native JS types (Date, Map, Set, …)
pnpm add @omnitron-dev/kb             # knowledge-base framework (server-side)
```

→ Pełna dokumentacja referencyjna: [Narzędzia pomocnicze](../utilities).

## Narzędzia testowe (tylko dla środowiska deweloperskiego) {#testing-utilities-dev-only}

```bash
pnpm add -D @omnitron-dev/testing
```

Wieloplatformowe prymitywy testowe — Node + Bun + Deno z jednego
źródła. → [Testowanie](../testing).

## Supervisor (opcjonalny) — `@omnitron-dev/omnitron` {#supervisor-opt-in--omnitron-devomnitron}

Supervisor aplikacji + CLI + konsola webowa + serwer MCP.
**Opcjonalny.** Zainstaluj dopiero wtedy, gdy wyrośniesz poza pojedynczą aplikację Titan
— zobacz
[Titan vs Omnitron](../foundations/titan-vs-omnitron.md).

Dla CLI lokalnego w projekcie zainstaluj pakiet w skonfigurowanym obszarze roboczym. Sprawdź wersję przed uruchomieniem jakichkolwiek usług.

```bash
pnpm add -D @omnitron-dev/omnitron
pnpm exec omnitron --version
```

Dla polecenia globalnego wskaż rejestr wprost.

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --version
```

→ Pełna dokumentacja referencyjna: [Omnitron](../omnitron/overview.md).

## Matryce instalacji — typowe konfiguracje {#install-matrices--common-setups}

### Usługa wyłącznie backendowa (serwer RPC, bez frontendu) {#backend-only-service-rpc-server-no-frontend}

```bash
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth
```

Serwerowy Netron z transportami HTTP + WS + TCP + Unix znajduje się
już w `titan` — nie jest wymagana żadna dodatkowa instalacja.

### Backend + klient przeglądarkowy (dowolny framework frontendowy) {#backend--browser-client-any-frontend-framework}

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

### Pełna platforma nadzorowana przez operatora {#full-operator-supervised-platform}

```bash
pnpm add -D @omnitron-dev/omnitron
```

### Komunikacja między usługami (jedna aplikacja Titan wywołuje drugą) {#service-to-service-one-titan-app-calling-another}

Nie jest potrzebny żaden pakiet kliencki. Użyj `@omnitron-dev/titan/netron`
bezpośrednio w usłudze wywołującej — to samo API:

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
import { createNullLogger } from '@omnitron-dev/titan/module/logger';

// A logger is required; `create` also starts it, which `connect` needs.
const netron = await Netron.create(createNullLogger());
const peer   = await netron.connect('tcp://other-service:4001');
const users  = await peer.queryInterface<UsersService>('users@1.0.0');
```

## Weryfikacja {#verify}

```bash
pnpm list @omnitron-dev/titan --depth 0
node --input-type=module -e "import { Application } from '@omnitron-dev/titan'; console.log(Application.name)"
```

Dla Omnitron:

```bash
omnitron --version
omnitron ping
```
