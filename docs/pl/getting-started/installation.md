---
sidebar_position: 1
id: "pl/getting-started/installation"
slug: "/pl/docs/getting-started/installation"
title: "Instalacja"
description: "Zainstaluj tylko to, czego potrzebujesz. Serwerowy Netron jest częścią pakietu Titan, natomiast klient przeglądarkowy stanowi osobny pakiet."
locale: "pl"
canonicalId: "getting-started/installation"
canonicalSha256: "14a05e9d7cccf1b4"
---

# Instalacja {#installation}

[Ustaw rejestr projektu](./package-registry.md#project) na `https://registry.omnitron.dev/`. Serwuje on pakiety Omnitron i pośredniczy w pobieraniu zależności zewnętrznych. Możesz je instalować bez logowania.

Wybierz pakiet poniżej lub uruchom [szybki start](./quickstart.md).

| Zadanie | Pakiet | Co otrzymujesz |
| --- | --- | --- |
| Uruchomienie usługi | `@omnitron-dev/titan` | Serwerowy Netron obsługujący HTTP, WebSocket, TCP i gniazda Uniksa |
| Wywołanie jej z przeglądarki | `@omnitron-dev/netron-browser` | Klient możliwy do użycia z dowolnym frameworkiem UI |
| Dodanie hooków Reacta | `@omnitron-dev/netron-react` | Providery, hooki oraz integracja cache dla klienta przeglądarkowego |
| Zarządzanie procesami i stosami | `@omnitron-dev/omnitron` | CLI oraz demon |

## Wymagania wstępne {#prerequisites}

| Narzędzie | Wersja | Zastosowanie |
| ---- | ------- | --- |
| **Node.js dla Titan** | 22+ | Uruchamia usługę w szybkim starcie. |
| **Node.js dla Omnitron** | 22.14+ na linii 22.x, 23.6+ na linii 23.x lub 24+ | Demon i CLI używają SQLite poprzez natywne wiązanie Node-API 10. |
| **pnpm** | 12.16.1 | Użyj wersji przypiętej w `packageManager` repozytorium platformy. Witryna dokumentacji ma własne przypięcie wersji. Szybki start korzysta z npm. |
| **TypeScript** | kompilator natywny 7.x | Budowanie ze źródeł używa natywnego `tsc`. Biblioteki korzystające z Compiler API używają przypiętego pakietu zgodności TypeScript 6. |
| **Bun** (opcjonalnie) | 1.x | Aplikacje Titan mogą działać na Bun; demon Omnitron wymaga Node |
| **Deno** (opcjonalnie) | 2.x | Aplikacje Titan mogą działać na Deno; demon Omnitron wymaga Node |
| **Docker** (opcjonalnie) | latest | Wymagany do provisioningu za pomocą `omnitron infra` |

## Backend — `@omnitron-dev/titan` {#backend--omnitron-devtitan}

Framework backendowy. **To jedyny pakiet wymagany do zbudowania usługi Titan.** Serwerowy Netron — wraz ze wszystkimi transportami — znajduje się już w środku.

```bash
pnpm add @omnitron-dev/titan
```

Importy podścieżek (możesz użyć dowolnego z nich — wszystkie należą do jednego pakietu `@omnitron-dev/titan`):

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
| `@omnitron-dev/titan/lifecycle` | *Mechanika* cyklu życia: `LifecycleController`, `LifecycleTimeoutError`, `bucketOf`, `LifecyclePhase`. Interfejsy do implementacji znajdują się w `/application` |
| `@omnitron-dev/titan/decorators` | Wszystkie podstawowe dekoratory (`@Service`, `@Public`, `@Validate`, `@Memoize` itd.) |
| `@omnitron-dev/titan/netron` | **Serwerowe API Netron** — peery, usługi, deskryptory |
| `@omnitron-dev/titan/netron/transport/http` | Serwerowy transport HTTP |
| `@omnitron-dev/titan/netron/transport/websocket` | Serwerowy transport WebSocket |
| `@omnitron-dev/titan/netron/transport/tcp` | Serwerowy transport TCP |
| `@omnitron-dev/titan/netron/transport/unix` | Serwerowy transport gniazd Uniksa |
| `@omnitron-dev/titan/netron/transport/http/middleware` | Middleware transportu HTTP (uwierzytelnianie, ograniczanie częstości żądań, …) |
| `@omnitron-dev/titan/netron/auth` | `AuthenticationManager`, weryfikacja JWT, mapowanie kontekstu RLS |
| `@omnitron-dev/titan/netron/multi-backend` | Serwerowy routing do wielu backendów (multi-backend) |
| `@omnitron-dev/titan/nexus` | Prymitywy kontenera DI |
| `@omnitron-dev/titan/validation` | Reeksport zod (`z`), `Contract` / `contract` / `ContractBuilder`, `ValidationEngine`, `ValidationMiddleware`. `@Validate` znajduje się w `/decorators` |
| `@omnitron-dev/titan/module/config` | `ConfigModule` (wbudowany) |
| `@omnitron-dev/titan/module/logger` | `LoggerModule` (wbudowany) |
| `@omnitron-dev/titan/module/rls` | Dekoratory RLS |
| `@omnitron-dev/titan/errors` | Fabryki `Errors` + `TitanError` |
| `@omnitron-dev/titan/types` | Publiczne eksporty wyłącznie typów |
| `@omnitron-dev/titan/utils` | Narzędzia wewnętrzne |
| `@omnitron-dev/titan/tracing` | Prymitywy śledzenia w stylu OpenTelemetry |

Tree-shaking działa na każdej podścieżce. Pakiety produkcyjne importują najmniejszy potrzebny zakres.

## Opcjonalne moduły backendowe {#backend-modules-optional-14-packages}

Zainstaluj moduły używane przez Twoją aplikację i utrzymuj je w tej samej wersji wydania, która została wybrana dla Titan. Na przykład aplikacja wystawiająca sondy gotowości (readiness probes) i rejestrująca szeregi czasowe może zainstalować razem moduły health i metrics.

```bash
pnpm add @omnitron-dev/titan-health @omnitron-dev/titan-metrics
```

[Katalog modułów Titan](../titan/modules) zawiera listę opublikowanych pakietów, ich punkty integracji oraz wszelkie dodatkowe sterowniki, których wymagają.

## Klient przeglądarkowy — `@omnitron-dev/netron-browser` {#browser-client--omnitron-devnetron-browser}

**Niezależny od frameworka klient RPC dla przeglądarki.** Działa z dowolnym frontendem — czystym JS, React, Vue, Svelte, Solid, Angular, Lit, zwykłym JS w Web Workerze, rendererem Electron itp.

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

- Transporty HTTP + WebSocket z automatycznym ponownym łączeniem.
- Potok middleware (uwierzytelnianie, ponawianie, cache, wyłącznik obwodu, śledzenie).
- `AuthenticationClient` z odświeżaniem tokenów i synchronizacją między kartami.
- `BackendPool` do routingu między wieloma backendami.
- Pamięć podręczna LRU z obsługą stale-while-revalidate.
- Typowane błędy przesyłane z serwera w nienaruszonej postaci.

Podścieżki:

| Podścieżka | Zawartość |
| ------- | -------- |
| `@omnitron-dev/netron-browser` | Główny punkt wejścia — `createClient`, a także `AuthenticationClient`, przechowywanie tokenów i transporty |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/middleware` | Wszystkie wbudowane middleware |
| `@omnitron-dev/netron-browser/errors` | Hierarchia typowanych błędów |

→ Pełna dokumentacja referencyjna: [netron-browser](../frontend/netron/browser.md).

### Kiedy możesz to pominąć {#when-youd-skip-this}

- Twój klient nie jest przeglądarką. Wewnątrz innej aplikacji Titan (Node / Bun / Deno) użyj bezpośrednio `@omnitron-dev/titan/netron` — API serwera oraz klienta Node mają taki sam kształt.

## Wiązania React — `@omnitron-dev/netron-react` (tylko dla aplikacji React) {#react-bindings--omnitron-devnetron-react-only-for-react-apps}

**Hooki Reacta, providery i integracja cache zbudowane na bazie `netron-browser`.** Zainstaluj **tylko** wtedy, gdy Twój frontend używa Reacta.

```bash
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react
```

Pakiet `netron-react` deklaruje `netron-browser` jako zależność równorzędną (peer dependency) — zainstaluj oba.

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
- `TestNetronProvider` do testowania

→ Pełna dokumentacja referencyjna: [netron-react](../frontend/netron/react.md).

### Dla Vue / Svelte / Solid / Angular / Lit {#for-vue--svelte--solid--angular--lit}

Użyj bezpośrednio `@omnitron-dev/netron-browser`. Obiekt klienta udostępnia identyczne metody niezależnie od frameworka — opakuj je w prymitywy reaktywności wybranego frameworka (np. `reactive` w Vue, store w Svelte, sygnały w Solid).

Społecznościowe pakiety `netron-vue` / `netron-svelte` mogą dokładnie odwzorowywać API `netron-react`. Dopóki nie zostaną wydane, bezpośrednie API z `netron-browser` działa w każdym frameworku.

## System projektowy — `@omnitron-dev/prism` (opcjonalnie, React) {#design-system--omnitron-devprism-optional-react}

Ponad 50 komponentów MUI v9, formularze świadome schematu oraz motyw. **Tylko dla Reacta**, ponieważ MUI v9 jest oparte na React.

```bash
pnpm add @omnitron-dev/prism
```

→ Pełna dokumentacja referencyjna: [Prism](../frontend/prism).

## Narzędzia pomocnicze (opcjonalne) {#utilities-optional}

Pięć niezależnych od frameworka pakietów używanych wewnętrznie i możliwych do ponownego wykorzystania:

```bash
pnpm add @omnitron-dev/common         # type predicates, promise helpers, data structures
pnpm add @omnitron-dev/cuid           # collision-resistant URL-safe IDs
pnpm add @omnitron-dev/eventemitter   # async event emitter (parallel/serial/reduce)
pnpm add @omnitron-dev/msgpack        # MessagePack + native JS types (Date, Map, Set, …)
pnpm add @omnitron-dev/kb             # knowledge-base framework (server-side)
```

→ Pełna dokumentacja referencyjna: [Narzędzia pomocnicze](../utilities).

## Narzędzia testowe (tylko dev) {#testing-utilities-dev-only}

```bash
pnpm add -D @omnitron-dev/testing
```

Wieloplatformowe prymitywy testowe — Node + Bun + Deno z jednego źródła. → [Testowanie](../testing).

## Nadzorca (opcjonalny) — `@omnitron-dev/omnitron` {#supervisor-opt-in--omnitron-devomnitron}

Nadzorca aplikacji + CLI + konsola webowa + serwer MCP. **Opcjonalny.** Zainstaluj go dopiero wtedy, gdy wyrośniesz poza pojedynczą aplikację Titan — zobacz [Titan a Omnitron](../foundations/titan-vs-omnitron.md).

Aby korzystać z CLI lokalnego dla projektu, zainstaluj pakiet w skonfigurowanym workspace. Sprawdź wersję przed uruchomieniem jakichkolwiek usług.

```bash
pnpm add -D @omnitron-dev/omnitron
pnpm exec omnitron --version
```

W przypadku polecenia globalnego wskaż rejestr jawnie.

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

Serwerowy Netron z transportami HTTP + WS + TCP + Unix znajduje się już wewnątrz pakietu `titan` — nie wymaga dodatkowej instalacji.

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

### Komunikacja usługa-usługa (jedna aplikacja Titan wywołująca drugą) {#service-to-service-one-titan-app-calling-another}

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
