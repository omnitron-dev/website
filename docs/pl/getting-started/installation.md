---
sidebar_position: 1
id: "pl/getting-started/installation"
slug: "/pl/docs/getting-started/installation"
title: "Instalacja"
description: "Zainstaluj tylko to, czego potrzebujesz. Serwerowy Netron jest częścią pakietu Titan; klient przeglądarkowy to osobny pakiet."
locale: "pl"
canonicalId: "getting-started/installation"
canonicalSha256: "9ab10df9e6546e83"
---

# Instalacja {#installation}

[Ustaw rejestr projektu](./package-registry.md#project) na `https://registry.omnitron.dev/`. Udostępnia on pakiety Omnitron i pośredniczy w dostępie do zależności zewnętrznych. Możesz je zainstalować bez logowania.

Wybierz pakiet poniżej lub przejdź do [szybkiego startu](./quickstart.md).

| Zadanie | Pakiet | Co otrzymujesz |
| --- | --- | --- |
| Uruchomienie usługi | `@omnitron-dev/titan` | Serwerowy Netron przez HTTP, WebSocket, TCP i gniazda Unix |
| Wywołanie z przeglądarki | `@omnitron-dev/netron-browser` | Klient współpracujący z dowolnym frameworkiem UI |
| Dodanie hooków Reacta | `@omnitron-dev/netron-react` | Providery, hooki i integracja cache dla klienta przeglądarkowego |
| Zarządzanie procesami i stosami | `@omnitron-dev/omnitron` | Narzędzie CLI i demon |

## Wymagania wstępne {#prerequisites}

| Narzędzie | Wersja | Dlaczego |
| ---- | ------- | --- |
| **Node.js dla Titan** | 22+ | Uruchamia usługę w szybkim starcie. |
| **Node.js dla Omnitron** | 22.14+ w linii 22.x, 23.6+ w linii 23.x lub 24+ | Demon i CLI korzystają z SQLite poprzez natywne wiązanie Node-API 10. |
| **pnpm** | 12.16.1 | Użyj wersji przypiętej w `packageManager` repozytorium platformy. Strona dokumentacji ma własne przypięcie. Szybki start korzysta z npm. |
| **TypeScript** | natywny kompilator 7.x | Budowanie ze źródeł używa natywnego `tsc`. Biblioteki korzystające z Compiler API używają przypiętego pakietu zgodności TypeScript 6. |
| **Bun** (opcjonalnie) | 1.x | Aplikacje Titan mogą działać na Bun; demon Omnitron wymaga Node |
| **Deno** (opcjonalnie) | 2.x | Aplikacje Titan mogą działać na Deno; demon Omnitron wymaga Node |
| **Docker** (opcjonalnie) | najnowsza | Wymagany do provisioningu przez `omnitron infra` |

## Backend — `@omnitron-dev/titan` {#backend--omnitron-devtitan}

Framework backendowy. **To jedyny pakiet wymagany do zbudowania usługi Titan.** Serwerowy Netron — wraz ze wszystkimi transportami — jest już w środku.

```bash
pnpm add @omnitron-dev/titan
```

Importy podścieżek (używaj dowolnego z nich — wszystkie są częścią pojedynczego pakietu `@omnitron-dev/titan`):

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

Aby współdzielić deskryptor z klientami przeglądarkowymi lub Reactowymi, dodaj `@omnitron-dev/netron-protocol` do pakietu kontraktów i zaimportuj z niego `ServiceDescriptor`. Deskryptor łączy nazwę sieciową (wire name) i wersję z interfejsem usługi. [Kontrakty usług](../titan/netron/services.md)

Publiczne punkty wejścia pakietu Titan obejmują:

| Podścieżka | Zawartość |
| ------- | -------- |
| `@omnitron-dev/titan` | `Application`, `startApp` / `createApp` / `createModule` / `defineModule` / `createToken` oraz dokładnie dziewięć dekoratorów reeksportowanych z `/decorators`: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy`. **Nie** jest to główny import dla wszystkiego — `@Public`, `@Validate`, `@Auth`, `@Cache`, `@RateLimit`, `@Memoize` i pozostałe znajdują się wyłącznie w `/decorators` |
| `@omnitron-dev/titan/application` | `Application.create` oraz interfejsy `OnInit` / `OnStart` / `OnStop` / `OnDestroy` |
| `@omnitron-dev/titan/lifecycle` | *Mechanika* cyklu życia: `LifecycleController`, `LifecycleTimeoutError`, `bucketOf`, `LifecyclePhase`. Interfejsy, które implementujesz, znajdują się w `/application` |
| `@omnitron-dev/titan/decorators` | Wszystkie podstawowe dekoratory (`@Service`, `@Public`, `@Validate`, `@Memoize` itp.) |
| `@omnitron-dev/titan/netron` | **Serwerowe API Netron** — peery, usługi, deskryptory |
| `@omnitron-dev/titan/netron/transport/http` | Transport serwerowy HTTP |
| `@omnitron-dev/titan/netron/transport/websocket` | Transport serwerowy WebSocket |
| `@omnitron-dev/titan/netron/transport/tcp` | Transport serwerowy TCP |
| `@omnitron-dev/titan/netron/transport/unix` | Transport serwerowy przez gniazda Unix |
| `@omnitron-dev/titan/netron/transport/http/middleware` | Middleware transportu HTTP (uwierzytelnianie, rate-limit, …) |
| `@omnitron-dev/titan/netron/auth` | `AuthenticationManager`, weryfikacja JWT, mapowanie kontekstu RLS |
| `@omnitron-dev/titan/netron/multi-backend` | Routing serwerowy multi-backend |
| `@omnitron-dev/titan/nexus` | Prymitywy kontenera DI |
| `@omnitron-dev/titan/validation` | Reeksport zod (`z`), `Contract` / `contract` / `ContractBuilder`, `ValidationEngine`, `ValidationMiddleware`. Dekorator `@Validate` znajduje się w `/decorators` |
| `@omnitron-dev/titan/module/config` | `ConfigModule` (wbudowany) |
| `@omnitron-dev/titan/module/logger` | `LoggerModule` (wbudowany) |
| `@omnitron-dev/titan/module/rls` | Dekoratory RLS |
| `@omnitron-dev/titan/errors` | Fabryki `Errors` + `TitanError` |
| `@omnitron-dev/titan/diagnostics` | Migawki diagnostyczne czasu wykonania i narzędzia inspekcji |
| `@omnitron-dev/titan/types` | Publiczne eksporty wyłącznie typów |
| `@omnitron-dev/titan/utils` | Wewnętrzne narzędzia pomocnicze |
| `@omnitron-dev/titan/tracing` | Prymitywy śledzenia w stylu OpenTelemetry |

Tree-shaking działa na każdej podścieżce. Pakiety produkcyjne importują najmniejszy potrzebny zakres.

## Opcjonalne moduły backendowe {#backend-modules-optional-14-packages}

Zainstaluj moduły używane przez Twoją aplikację i utrzymuj je w tej samej wersji wydania, która została wybrana dla Titan. Na przykład aplikacja udostępniająca sondy gotowości (readiness probes) i rejestrująca szeregi czasowe może zainstalować razem moduły health i metrics.

```bash
pnpm add @omnitron-dev/titan-health @omnitron-dev/titan-metrics
```

[Katalog modułów Titan](../titan/modules) zawiera listę opublikowanych pakietów, ich punktów integracji oraz ewentualnych dodatkowych sterowników, których wymagają.

## Klient przeglądarkowy — `@omnitron-dev/netron-browser` {#browser-client--omnitron-devnetron-browser}

**Niezależny od frameworka klient RPC dla przeglądarki.** Działa z dowolnym frontendem — czystym JS, Reactem, Vue, Svelte, Solid, Angularem, Lit, zwykłym JS w Web Workerze, rendererze Electron itp.

```bash
pnpm add @omnitron-dev/netron-browser
```

Użycie bezpośrednie (bez frameworka):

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

- Transporty HTTP i WebSocket z automatycznym ponownym łączeniem.
- Potok middleware (uwierzytelnianie, ponawianie prób, cache, circuit breaker, tracing).
- `AuthenticationClient` z odświeżaniem tokenów i synchronizacją między kartami.
- `BackendPool` do routingu multi-backend.
- Pamięć podręczną LRU z obsługą stale-while-revalidate.
- Typowane błędy przekazywane z serwera w nienaruszonym stanie.

Podścieżki:

| Podścieżka | Zawartość |
| ------- | -------- |
| `@omnitron-dev/netron-browser` | Główny punkt wejścia — `createClient`, `watchAuthScope`, `AuthenticationClient`, przechowywanie tokenów i transporty |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Samodzielny klient transportu HTTP `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Samodzielny klient transportu WebSocket `WebSocketClient` |
| `@omnitron-dev/netron-browser/middleware` | Wszystkie wbudowane middleware oraz `errorStatus` |
| `@omnitron-dev/netron-browser/errors` | Hierarchia typowanych błędów (`RefusalError`, `NetronError`, `TitanError`, `ErrorCode`) |
| `@omnitron-dev/netron-browser/packet` | Kodery/dekodery pakietów sieciowych i ich typy |
| `@omnitron-dev/netron-browser/types` | Typy TypeScript dla klienta, uwierzytelniania, transportów i multi-backendu |
| `@omnitron-dev/netron-browser/utils` | Narzędzia pomocnicze klienta przeglądarkowego |

→ Pełna dokumentacja referencyjna: [netron-browser](../frontend/netron/browser.md).

### Kiedy możesz pominąć ten pakiet {#when-youd-skip-this}

- Twój klient nie działa w przeglądarce. Wewnątrz innej aplikacji Titan (Node / Bun / Deno) używaj bezpośrednio `@omnitron-dev/titan/netron` — API serwera i klienta Node mają taki sam kształt.

## Wiązania dla Reacta — `@omnitron-dev/netron-react` (tylko dla aplikacji React) {#react-bindings--omnitron-devnetron-react-only-for-react-apps}

**Hooki Reacta, providery oraz integracja cache zbudowane na bazie `netron-browser`.** Zainstaluj **tylko** wtedy, gdy Twój frontend korzysta z Reacta.

```bash
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react
```

Pakiet `netron-react` wymaga `netron-browser` jako zależności równorzędnej (peer dependency) — zainstaluj oba.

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

- `useQuery` / `useMutation` / `useSubscription` / `useInfiniteQuery` / `useQueries` / `useService`
- `<NetronProvider>` / `<MultiBackendProvider>`
- `<AuthProvider>` + `<AuthGuard>` + `<GuestGuard>` + `useAuth`
- `<NetronDevtools>` (panel w stylu React DevTools)
- `TestNetronProvider` do testów

→ Pełna dokumentacja referencyjna: [netron-react](../frontend/netron/react.md).

### Dla Vue / Svelte / Solid / Angular / Lit {#for-vue--svelte--solid--angular--lit}

Używaj bezpośrednio `@omnitron-dev/netron-browser`. Obiekt klienta udostępnia identyczne metody niezależnie od frameworka — opakuj je w prymitywy reaktywności swojego frameworka (np. `reactive` w Vue, store w Svelte, sygnały w Solid).

Społecznościowe pakiety `netron-vue` / `netron-svelte` mogą dokładnie odzwierciedlać API `netron-react`. Dopóki nie zostaną wydane, bezpośrednie API z `netron-browser` działa w każdym frameworku.

## System projektowy — `@omnitron-dev/prism` (opcjonalnie, React) {#design-system--omnitron-devprism-optional-react}

Ponad 50 komponentów MUI v9, formularze oparte na schematach oraz motyw. **Wyłącznie dla Reacta**, ponieważ MUI v9 działa w React.

```bash
pnpm add @omnitron-dev/prism
```

→ Pełna dokumentacja referencyjna: [Prism](../frontend/prism).

## Narzędzia (opcjonalnie) {#utilities-optional}

Pięć niezależnych od frameworka pakietów używanych wewnętrznie i gotowych do ponownego wykorzystania:

```bash
pnpm add @omnitron-dev/common         # type predicates, promise helpers, data structures
pnpm add @omnitron-dev/cuid           # collision-resistant URL-safe IDs
pnpm add @omnitron-dev/eventemitter   # async event emitter (parallel/serial/reduce)
pnpm add @omnitron-dev/msgpack        # MessagePack + native JS types (Date, Map, Set, …)
pnpm add @omnitron-dev/kb             # knowledge-base framework (server-side)
```

→ Pełna dokumentacja referencyjna: [Narzędzia](../utilities).

## Narzędzia testowe (tylko dev) {#testing-utilities-dev-only}

```bash
pnpm add -D @omnitron-dev/testing
```

Międzyśrodowiskowe prymitywy testowe — Node + Bun + Deno z jednego źródła. → [Testowanie](../testing).

## Nadzorca (opcjonalny) — `@omnitron-dev/omnitron` {#supervisor-opt-in--omnitron-devomnitron}

Nadzorca aplikacji + CLI + konsola webowa + serwer MCP. **Opcjonalny.** Zainstaluj dopiero wtedy, gdy pojedyncza aplikacja Titan przestanie wystarczać — zobacz [Titan a Omnitron](../foundations/titan-vs-omnitron.md).

Aby używać CLI lokalnie w projekcie, zainstaluj pakiet w skonfigurowanym obszarze roboczym. Sprawdź wersję przed uruchomieniem jakichkolwiek usług.

```bash
pnpm add -D @omnitron-dev/omnitron
pnpm exec omnitron --version
```

W przypadku instalacji globalnej wskaż rejestr jawnie.

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --version
```

→ Pełna dokumentacja referencyjna: [Omnitron](../omnitron/overview.md).

## Zestawy instalacyjne — typowe konfiguracje {#install-matrices--common-setups}

### Usługa wyłącznie backendowa (serwer RPC, bez frontendu) {#backend-only-service-rpc-server-no-frontend}

```bash
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth
```

Serwerowy Netron z transportami HTTP + WS + TCP + Unix znajduje się już w pakiecie `titan` — bez dodatkowej instalacji.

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

Nie jest potrzebny żaden pakiet kliencki. Użyj `@omnitron-dev/titan/netron` bezpośrednio po stronie wywołującego — to samo API:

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
