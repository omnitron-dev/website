---
sidebar_position: 1
id: "pl/getting-started/installation"
slug: "/pl/docs/getting-started/installation"
title: "Instalacja"
description: "Instaluj tylko to, czego potrzebujesz. Serwerowy Netron jest wbudowany w Titan; klient przeglądarkowy to osobny pakiet."
locale: "pl"
canonicalId: "getting-started/installation"
canonicalSha256: "5f273109719e1ae2"
---

# Instalacja {#installation}

[Skonfiguruj rejestr projektu](./package-registry.md#project) na `https://registry.omnitron.dev/`. Udostępnia on pakiety Omnitron i pośredniczy w dostępie do zależności zewnętrznych. Możesz je instalować bez logowania.

Wybierz pakiet poniżej lub uruchom [szybki start](./quickstart.md).

| Zadanie | Pakiet | Co otrzymujesz |
| --- | --- | --- |
| Uruchomienie usługi | `@omnitron-dev/titan` | Serwerowy Netron przez HTTP, WebSocket, TCP i gniazda Uniksowe |
| Wywołanie z przeglądarki | `@omnitron-dev/netron-browser` | Klient do użycia z dowolnym frameworkiem UI |
| Dodanie hooków React | `@omnitron-dev/netron-react` | Providery, hooki i integracja cache dla klienta przeglądarkowego |
| Zarządzanie procesami i stosami | `@omnitron-dev/omnitron` | CLI oraz demon |

## Wymagania wstępne {#prerequisites}

| Narzędzie | Wersja | Dlaczego |
| ---- | ------- | ------- |
| **Node.js dla Titan** | 22+ | Uruchamia podstawowe usługi Titan w szybkim starcie. |
| **Node.js dla Lumen, `netron-react` i `testing`** | 22.12+ | Zadeklarowane `engines.node: ">=22.12.0"` w pakietach Lumen, `titan-lumen`, `netron-react` oraz `@omnitron-dev/testing`. |
| **Node.js dla Omnitron** | 22.14+ na 22.x, 23.6+ na 23.x lub 24+ | Demon i CLI używają SQLite przez natywne wiązanie Node-API 10. |
| **pnpm** | 12.31.0 | Użyj przypiętej wersji `packageManager` z repozytorium platformy. Witryna dokumentacji ma własne przypięcie wersji. Szybki start używa npm. |
| **TypeScript** | natywny kompilator 7.x | Budowanie ze źródeł wykorzystuje natywny `tsc`. Biblioteki korzystające z Compiler API używają przypiętego pakietu zgodności TypeScript 6. |
| **Bun** (opcjonalnie) | 1.2+ | Aplikacje Titan (`engines.bun: ">=1.2.0"`) mogą działać na Bun; demon Omnitron wymaga Node |
| **Deno** (opcjonalnie) | 2.x | Aplikacje Titan mogą działać na Deno; demon Omnitron wymaga Node |
| **Docker** (opcjonalnie) | najnowszy | Wymagany do provisioningu za pomocą `omnitron infra` |

## Backend — `@omnitron-dev/titan` {#backend--omnitron-devtitan}

Framework backendowy. **To jedyny pakiet wymagany do zbudowania usługi Titan.** Serwerowy Netron — wraz ze wszystkimi transportami — jest już w środku.

```bash
pnpm add @omnitron-dev/titan
```

Importy podścieżek (użyj dowolnego z nich — wszystkie są częścią pojedynczego pakietu `@omnitron-dev/titan`):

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

Aby współdzielić deskryptor z klientami przeglądarkowymi lub React, dodaj `@omnitron-dev/netron-protocol` do pakietu kontraktów i zaimportuj z niego `ServiceDescriptor`. Deskryptor łączy nazwę i wersję przesyłową z interfejsem usługi. [Kontrakty usług](../titan/netron/services.md)

Publiczne punkty wejścia Titan obejmują:

| Podścieżka | Zawartość |
| ------- | -------- |
| `@omnitron-dev/titan` | `Application`, `startApp` / `createApp` / `createModule` / `defineModule` / `createToken` oraz dokładnie dziewięć dekoratorów reeksportowanych z `/decorators`: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy`. **Nie** jest to główny punkt importu dla wszystkiego — `@Public`, `@Validate`, `@Auth`, `@Cache`, `@RateLimit`, `@Memoize` i pozostałe znajdują się wyłącznie w `/decorators` |
| `@omnitron-dev/titan/application` | `Application.create` oraz interfejsy `OnInit` / `OnStart` / `OnStop` / `OnDestroy` |
| `@omnitron-dev/titan/lifecycle` | *Mechanika* cyklu życia: `LifecycleController`, `LifecycleTimeoutError`, `PreparedWork`, `PreparedOperation`, `bucketOf`, `LifecyclePhase`. Interfejsy, które implementujesz, znajdują się w `/application` |
| `@omnitron-dev/titan/decorators` | Wszystkie podstawowe dekoratory (`@Service`, `@Public`, `@Validate`, `@Memoize` itd.) |
| `@omnitron-dev/titan/netron` | **Serwerowe API Netron** — peery, usługi, deskryptory |
| `@omnitron-dev/titan/netron/transport/http` | Transport serwerowy HTTP |
| `@omnitron-dev/titan/netron/transport/websocket` | Transport serwerowy WebSocket |
| `@omnitron-dev/titan/netron/transport/tcp` | Transport serwerowy TCP |
| `@omnitron-dev/titan/netron/transport/unix` | Transport serwerowy dla gniazd Uniksowych |
| `@omnitron-dev/titan/netron/transport/http/middleware` | Middleware transportu HTTP (uwierzytelnianie, rate-limit, …) |
| `@omnitron-dev/titan/netron/auth` | `AuthenticationManager`, weryfikacja JWT, mapowanie kontekstu RLS |
| `@omnitron-dev/titan/netron/multi-backend` | Routing po stronie serwera dla wielu backendów |
| `@omnitron-dev/titan/nexus` | Prymitywy kontenera DI |
| `@omnitron-dev/titan/validation` | Reeksport zod (`z`), `Contract` / `contract` / `ContractBuilder`, `checkResponseCompatibility`, `ValidationEngine`, `ValidationMiddleware`. `@Validate` znajduje się w `/decorators` |
| `@omnitron-dev/titan/module/config` | `ConfigModule` (wbudowany) |
| `@omnitron-dev/titan/module/logger` | `LoggerModule` (wbudowany) |
| `@omnitron-dev/titan/module/rls` | Dekoratory RLS |
| `@omnitron-dev/titan/errors` | Fabryki `Errors` + `TitanError` |
| `@omnitron-dev/titan/diagnostics` | Migawki diagnostyczne czasu wykonania i funkcje pomocnicze inspekcji |
| `@omnitron-dev/titan/types` | Publiczne eksporty wyłącznie typów |
| `@omnitron-dev/titan/utils` | Narzędzia wewnętrzne |
| `@omnitron-dev/titan/tracing` | Prymitywy śledzenia w stylu OpenTelemetry |

Tree-shaking działa na każdej podścieżce. Pakiety produkcyjne importują najmniejszy potrzebny zakres.

## Opcjonalne moduły backendowe {#backend-modules-optional-14-packages}

Zainstaluj moduły używane przez Twoją aplikację i utrzymuj je w wydaniu wybranym dla Titan. Na przykład aplikacja wystawiająca sondy gotowości i rejestrująca szeregi czasowe może zainstalować razem moduły health i metrics.

```bash
pnpm add @omnitron-dev/titan-health @omnitron-dev/titan-metrics
```

[Katalog modułów Titan](../titan/modules) zawiera listę opublikowanych pakietów, ich punkty integracji oraz wszelkie dodatkowe sterowniki, których wymagają.

## Klient przeglądarkowy — `@omnitron-dev/netron-browser` {#browser-client--omnitron-devnetron-browser}

**Niezależny od frameworka klient RPC dla przeglądarki.** Działa z dowolnym frontendem — czystym JS, React, Vue, Svelte, Solid, Angular, Lit, zwykłym JS w Web Workerze, rendererze Electrona itd.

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
- Potok middleware (uwierzytelnianie, ponawianie prób, cache, wyłącznik automatyczny, śledzenie).
- `AuthenticationClient` z odświeżaniem tokenów i synchronizacją między kartami.
- `BackendPool` do routingu między wieloma backendami.
- Cache LRU ze strategią stale-while-revalidate.
- Typowane błędy, które przechodzą w obie strony z serwera w nienaruszonej postaci.

Podścieżki:

| Podścieżka | Zawartość |
| ------- | -------- |
| `@omnitron-dev/netron-browser` | Główny punkt wejścia — `createClient`, `watchAuthScope`, `AuthenticationClient`, przechowywanie tokenów i transporty |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `HttpRefusalError`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/backend` | `BackendClient` z leniwym ładowaniem dla poszczególnych transportów |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient` i `createMultiBackendClient` z leniwym ładowaniem dla poszczególnych transportów |
| `@omnitron-dev/netron-browser/client/http` | `HttpClient` — samodzielny klient transportu HTTP |
| `@omnitron-dev/netron-browser/client/websocket` | `WebSocketClient` — samodzielny klient transportu WebSocket |
| `@omnitron-dev/netron-browser/middleware` | Wszystkie wbudowane middleware oraz `errorStatus` |
| `@omnitron-dev/netron-browser/errors` | Hierarchia typowanych błędów (`RefusalError`, `NetronError`, `TitanError`, `ErrorCode`) |
| `@omnitron-dev/netron-browser/packet` | Kodery/dekodery pakietów przesyłowych oraz typy |
| `@omnitron-dev/netron-browser/types` | Typy TypeScript dla klienta, uwierzytelniania, transportu i obsługi wielu backendów |
| `@omnitron-dev/netron-browser/utils` | Funkcje pomocnicze klienta przeglądarkowego |

→ Pełna dokumentacja referencyjna: [netron-browser](../frontend/netron/browser.md).

### Kiedy go pominąć {#when-youd-skip-this}

- Twój klient nie działa w przeglądarce. Wewnątrz innej aplikacji Titan (Node / Bun / Deno) użyj bezpośrednio `@omnitron-dev/titan/netron` — interfejsy API serwera i klienta Node mają ten sam kształt.

## Wiązania React — `@omnitron-dev/netron-react` (tylko dla aplikacji React) {#react-bindings--omnitron-devnetron-react-only-for-react-apps}

**Hooki React, providery i integracja cache zbudowane na bazie `netron-browser`.** Instaluj **tylko** wtedy, gdy Twój frontend używa Reacta.

```bash
pnpm add @omnitron-dev/netron-react
```

`@omnitron-dev/netron-react` deklaruje `@omnitron-dev/netron-browser` jako bezpośrednią zależność (a `react` / `react-dom` `>=18.0.0 || >=19.0.0` jako zależności równorzędne). Dodaj `@omnitron-dev/netron-browser` także do własnego pliku `package.json`, jeśli Twoja aplikacja importuje z niego bezpośrednio (na przykład `AuthenticationClient` lub podścieżki transportów).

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

Udostępnia:

- `useQuery` / `useMutation` / `useSubscription` / `useInfiniteQuery` / `useQueries` / `useService`
- `<NetronProvider>` / `<MultiBackendProvider>`
- `<AuthProvider>` + `<AuthGuard>` + `<GuestGuard>` + `useAuth`
- `<NetronDevtools>` (panel w stylu React DevTools)
- `TestNetronProvider` do testów

→ Pełna dokumentacja referencyjna: [netron-react](../frontend/netron/react.md).

### Dla Vue / Svelte / Solid / Angular / Lit {#for-vue--svelte--solid--angular--lit}

Użyj bezpośrednio `@omnitron-dev/netron-browser`. Obiekt klienta ma identyczne metody niezależnie od frameworka — opakuj je w prymitywy reaktywności swojego frameworka (np. `reactive` w Vue, stores w Svelte, sygnały w Solid).

Społecznościowe pakiety `netron-vue` / `netron-svelte` mogłyby dokładnie odwzorowywać API pakietu `netron-react`. Dopóki nie zostaną wydane, bezpośrednie API z `netron-browser` działa w każdym frameworku.

## System projektowy — `@omnitron-dev/prism` (opcjonalnie, React) {#design-system--omnitron-devprism-optional-react}

Ponad 50 komponentów MUI v9, formularze oparte na schematach, motyw. **Tylko dla Reacta**, ponieważ MUI v9 jest oparte na React.

```bash
pnpm add @omnitron-dev/prism
```

→ Pełna dokumentacja referencyjna: [Prism](../frontend/prism).

## Publikowanie dokumentacji — Lumen (opcjonalnie) {#documentation-publishing--lumen}

```bash
pnpm add @omnitron-dev/lumen @omnitron-dev/lumen-ast @omnitron-dev/lumen-ui
# Optional Docusaurus migration CLI and Titan-hosted document services:
pnpm add -D @omnitron-dev/lumen-migrate
pnpm add @omnitron-dev/titan-lumen
```

→ Pełna dokumentacja referencyjna: [Przegląd Lumen](../lumen/overview.md).

## Narzędzia (opcjonalnie) {#utilities-optional}

Sześć niezależnych od frameworka pakietów używanych wewnętrznie i gotowych do ponownego wykorzystania:

```bash
pnpm add @omnitron-dev/access         # dependency-free roles, permission catalogs and compiled checks
pnpm add @omnitron-dev/common         # type predicates, promise helpers, data structures
pnpm add @omnitron-dev/cuid           # collision-resistant URL-safe IDs
pnpm add @omnitron-dev/eventemitter   # async event emitter (parallel/serial/reduce)
pnpm add @omnitron-dev/msgpack        # MessagePack + native JS types (Date, Map, Set, …)
pnpm add @omnitron-dev/kb             # knowledge-base framework (server-side)
```

→ Pełna dokumentacja referencyjna: [Narzędzia](../utilities).

## Narzędzia testowe (tylko do celów deweloperskich) {#testing-utilities-dev-only}

```bash
pnpm add -D @omnitron-dev/testing
```

Międzyśrodowiskowe prymitywy testowe — Node + Bun + Deno z jednego źródła. → [Testowanie](../testing).

## Nadzorca (opcjonalny) — `@omnitron-dev/omnitron` {#supervisor-opt-in--omnitron-devomnitron}

Nadzorca aplikacji + CLI + konsola webowa + serwer MCP. **Opcjonalny.** Zainstaluj dopiero wtedy, gdy wyrośniesz poza pojedynczą aplikację Titan — zobacz [Titan vs Omnitron](../foundations/titan-vs-omnitron.md).

Aby korzystać z lokalnego CLI projektu, zainstaluj pakiet w skonfigurowanej przestrzeni roboczej. Sprawdź wersję przed uruchomieniem jakichkolwiek usług.

```bash
pnpm add -D @omnitron-dev/omnitron
pnpm exec omnitron --version
```

Aby zainstalować polecenie globalnie, wskaż rejestr jawnie.

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --version
```

→ Pełna dokumentacja referencyjna: [Omnitron](../omnitron/overview.md).

## Macierze instalacji — typowe konfiguracje {#install-matrices--common-setups}

### Usługa wyłącznie backendowa (serwer RPC, bez frontendu) {#backend-only-service-rpc-server-no-frontend}

```bash
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth
```

Serwerowy Netron z transportami HTTP + WS + TCP + Unix znajduje się już w pakiecie `titan` — nie wymaga dodatkowej instalacji.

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

### Komunikacja usługa-usługa (jedna aplikacja Titan wywołuje drugą) {#service-to-service-one-titan-app-calling-another}

Nie jest potrzebny żaden pakiet kliencki. Użyj `@omnitron-dev/titan/netron` bezpośrednio po stronie wywołującej — to samo API:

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
