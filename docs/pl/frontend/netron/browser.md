---
sidebar_position: 3
id: "pl/frontend/netron/browser"
slug: "/pl/docs/frontend/netron/browser"
title: "Klient przeglądarkowy netron-browser"
description: "Klient Netron RPC zoptymalizowany pod przeglądarkę — HTTP / WebSocket / multi-backend."
locale: "pl"
canonicalId: "frontend/netron/browser"
canonicalSha256: "160e9def2ac419a2"
---

# Klient przeglądarkowy netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` to **niezależny od frameworka
klient RPC dla przeglądarki** do obsługi serwisów Titan. Zapewnia
podwójny transport (HTTP + WebSocket), typowane proxy serwisów,
potok middleware (uwierzytelnianie / logowanie / pomiar czasu /
transformacja błędów / CSRF), opcjonalny płynny interfejs HTTP do
buforowania / ponawiania / circuit breakingu, klasę `AuthenticationClient`
z synchronizacją między kartami oraz pulę wielu backendów, gdy
komunikujesz się z więcej niż jednym serwerem Netron.

> **Działa z dowolnym frontendem.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Workers, renderery Electron —
> wszędzie tam, gdzie możesz użyć `import` dla modułu ES. Nie jest powiązany z Reactem.
> Informacje o hookach / providerach / integracji z cache specyficznych dla Reacta znajdziesz w
> [netron-react](./react.md) — **opcjonalnej** warstwie zbudowanej na bazie
> tego pakietu.
>
> **Strona serwerowa** znajduje się w Titan pod ścieżką
> `@omnitron-dev/titan/netron` (ze wszystkimi czterema transportami). Połącz
> tego klienta z tamtym serwerem.

Zweryfikowano względem `packages/netron-browser/src/`.

```bash
pnpm add @omnitron-dev/netron-browser
```

## Architektura {#architecture}

```mermaid
flowchart TB
  subgraph App["Your app"]
    Code["Code calls client.service(...)"]
  end

  subgraph Client["NetronClient"]
    Proxy[Service proxy]
    MW[Middleware pipeline<br/>auth / logging / timing / CSRF]
    Auth[AuthenticationClient]
    Transport{Transport selector}
  end

  subgraph Transports
    HTTP[HttpClient<br/>fetch + retry option]
    WS[WebSocketClient<br/>persistent + reconnect]
  end

  Code --> Proxy
  Proxy --> MW
  MW --> Auth
  Auth --> Transport
  Transport -- 'http' --> HTTP
  Transport -- 'websocket' --> WS

  HTTP --> Server[(Netron server<br/>HTTP transport)]
  WS --> Server2[(Netron server<br/>WS transport)]
```

> Buforowanie, bardziej rozbudowane ponawianie prób oraz circuit breaking
> **nie** znajdują się w potoku wywołania — działają w opcjonalnym [płynnym
> interfejsie HTTP](#fluent-http-interface--caching-retry-circuit-breaking),
> do którego dostęp uzyskuje się przez `peer.queryFluentInterface(...)`.

## Szybki start {#quick-start}

```typescript
import { createClient, WebSocketClient } from '@omnitron-dev/netron-browser';

const client = createClient({
  url:       'http://localhost:3000',
  transport: 'http',
});

await client.connect();

// 1. Direct invocation
const result = await client.invoke('calculator', 'add', [2, 3]);

// 2. Type-safe proxy
interface Calculator {
  add(a: number, b: number): Promise<number>;
}

const calc = client.service<Calculator>('calculator');
const sum  = await calc.add(2, 3);

// 3. Same call over WebSocket
const ws = new WebSocketClient({ url: 'wss://api.example.com/rpc', enableServiceDiscovery: true });
await ws.connect();
try {
  const liveSum = await ws.invoke('calculator@1.0.0', 'add', [2, 3]);
  console.log(liveSum);
} finally {
  await ws.disconnect();
}
```

## Opcje klienta {#client-options}

```typescript
interface NetronClientOptions {
  url:        string;
  transport?: 'http' | 'websocket';      // default 'http'
  timeout?:   number;                     // ms
  headers?:   Record<string, string>;
  http?: {
    redirect?:   RequestRedirect;
    retry?:      boolean;
    maxRetries?: number;
  };
  websocket?: {
    protocols?:            string | string[];
    reconnect?:            boolean;
    reconnectInterval?:    number;
    maxReconnectAttempts?: number;
  };
}
```

## Transporty {#transports}

`createClient` domyślnie wybiera HTTP. Wybierz `'websocket'` dla binarnego
listenera Netron. W obu przypadkach podaj bezwzględny bazowy adres URL.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Bezpośredni klient HTTP ponawia nieudane żądanie sieciowe tylko wtedy, gdy klient ma włączone
ponawianie i dane wywołanie deklaruje `idempotent: true`. Anulowanie oraz upłynięcie terminu (`deadline`)
kończą wywołanie. Gdy serwer odpowie kodem HTTP `429` lub `503`,
`HttpClient` parsuje nagłówki `Retry-After` w formacie liczbowym lub daty RFC-UTC i dołącza
`retryAfterMs?: number` do rzucanego błędu `RefusalError`. Zarówno `HttpClient`, jak i
`WebSocketClient` przechwytują bieżącą rewizję sesji `AuthenticationClient`
przed etapem `PRE_REQUEST` i przerywają wywołanie z `DOMException('Session changed', 'AbortError')`,
jeśli sesja zmieni się przed transmisją. Ponowne połączenie WebSocket otwiera nowe
połączenie; wywołania nadal oczekujące na zamkniętym gnieździe kończą się odrzuceniem.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Zobacz [Transporty](./transports.md), aby poznać format przesyłu, uzgadnianie połączenia, zdarzenia
ponownego łączenia i polityki ponawiania. Informacje o buforowaniu pojedynczych odczytów i deduplikacji znajdziesz w sekcji
[płynny interfejs HTTP](#fluent-http-interface--caching-retry-circuit-breaking).

## Proxy serwisów — typowane RPC {#service-proxies--typed-rpc}

```typescript
interface UserService {
  findById(id: string):                    Promise<User>;
  list(filter: UserFilter):                Promise<User[]>;
  create(input: CreateUser):               Promise<User>;
  subscribe(filter: UserFilter):           AsyncIterable<UserEvent>;
}

const users = client.service<UserService>('users');

await users.findById('u_42');           // Promise<User>
await users.create({ email: '...' });   // Promise<User>

for await (const evt of users.subscribe({ tier: 'pro' })) {
  console.log(evt);                       // streamed over WS
}
```

Proxy to obiekt `Proxy`, który zamienia dowolny dostęp do właściwości w
wywołanie RPC względem nazwanego serwisu. Nie wymaga generowania kodu —
wystarczy współdzielony plik `.d.ts`.

Aby uniknąć powtarzania nazw serwisów w formie stringów oraz typów generycznych po stronie serwera i klienta,
przekaż współdzielony `ServiceDescriptor.of<T>(name, version?)` z
`@omnitron-dev/netron-protocol` bezpośrednio do `client.service(desc)` lub
`client.invoke(desc, method, args)`:

```typescript
import { ServiceDescriptor } from '@omnitron-dev/netron-protocol';
import { createClient } from '@omnitron-dev/netron-browser';

interface Catalog {
  read(id: string): Promise<string>;
}

const CatalogDesc = ServiceDescriptor.of<Catalog>('Catalog', '1.0.0');

export async function readCatalogItem(url: string, id: string) {
  const client = createClient({ url, transport: 'http' });
  await client.connect();
  return client.service(CatalogDesc).read(id);
}
```

### Deskryptor serwisu {#service-descriptor}

```typescript
const desc = await client.getServiceDescriptor('users');
// desc.methods, desc.subscriptions, desc.types, ...
```

Przydatne do budowania generycznych interfejsów użytkownika, które dokonują inspekcji serwisu w
czasie wykonania.

## Potok middleware {#middleware-pipeline}

Middleware działa wokół każdego wywołania. Trzy etapy:

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

Każde middleware ma określony `priority` — niższa wartość oznacza wcześniejsze uruchomienie w ramach swojego
etapu.

### Wbudowane middleware {#built-in-middleware}

Wszystkie wbudowane middleware są **funkcjami fabrykującymi** (`create*`):

| Middleware | Etap | Przeznaczenie |
| ---------- | ---- | ------------- |
| `createAuthMiddleware` | pre | Dołącza `Authorization: Bearer ...` z dostawcy tokenu |
| `createLoggingMiddleware` | pre + post + error | Strukturalne logowanie żądań i odpowiedzi |
| `createTimingMiddleware` | pre + post | Metryki czasu trwania pojedynczych wywołań |
| `createErrorTransformMiddleware` | error | Normalizuje błędy transportowe do spójnego formatu |
| `createCsrfMiddleware` | pre | Dołącza nagłówek CSRF double-submit (tryb cookie) |

> Nie ma middleware realizującego ponawianie (retry), buforowanie (cache) ani circuit breaker.
> Ponawianie jest opcją `HttpClient`; buforowanie i circuit breaking
> działają w [płynnym interfejsie HTTP](#fluent-http-interface--caching-retry-circuit-breaking).
> Zobacz [Middleware → To nie jest middleware](./middleware.md#not-middleware).

> `createClient(...)` zwraca `NetronClient`, który **nie** udostępnia metody `.use()`.
> Rejestruj middleware bezpośrednio na `HttpClient` lub `WebSocketClient`.

```typescript
import {
  HttpClient,
  createAuthMiddleware,
  createLoggingMiddleware,
} from '@omnitron-dev/netron-browser';

const http = new HttpClient({ url: 'https://api.example.com' });
http.use(createAuthMiddleware({ tokenProvider: { getToken: () => localStorage.getItem('token') } }));
http.use(createLoggingMiddleware({ logRequestPayload: false }));
```

### Własne middleware {#custom-middleware}

Middleware to zwykła funkcja `(ctx, next) => Promise<void>`;
rejestruje się ją za pomocą `http.use(fn, config?, stage?)` (lub `ws.use(...)`):

```typescript
import {
  HttpClient,
  type MiddlewareFunction,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

const http = new HttpClient({ url: 'https://api.example.com' });

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const start = performance.now();
  try {
    await next();
  } finally {
    console.debug(`${ctx.service}.${ctx.method}`, performance.now() - start, 'ms');
  }
};

http.use(timingMiddleware, { name: 'timing', priority: 100 }, MiddlewareStage.POST_RESPONSE);
```

Zobacz [Middleware](./middleware.md), aby poznać pełny kształt kontekstu,
etapy oraz zasady rejestracji.

## Płynny interfejs HTTP — buforowanie, ponawianie, circuit breaking {#fluent-http-interface--caching-retry-circuit-breaking}

W przypadku wywołań po transporcie HTTP możesz opcjonalnie użyć **płynnego interfejsu**,
który dodaje buforowanie na poziomie wywołania, ponawianie, deduplikację, limit czasu i
inne funkcje — bez ingerencji w potok middleware. Dostęp uzyskuje się
przez metodę `queryFluentInterface<T>(...)` peera HTTP (tylko transport HTTP;
niedostępne przez WebSocket):

```typescript
import { HttpRemotePeer } from '@omnitron-dev/netron-browser';

// `peer` is the HttpRemotePeer for an HTTP connection.
const users = await peer.queryFluentInterface<UserService>('users@1.0.0');

// Chainable per-call configuration, then call the method:
const user = await users
  .cache(60_000)              // cache for 60s (number → { maxAge })
  .retry({ attempts: 5 })     // fluent RetryOptions
  .timeout(3_000)
  .api.findById('u_42');
```

Każda metoda łańcuchowa (`.cache()`, `.retry()`, `.timeout()`,
`.priority()`, `.dedupe()`, `.transform()`, `.fallback()`, …)
zwraca konfigurowalne proxy; odwołaj się do metody przez `.api`
(lub wywołaj ją bezpośrednio na proxy), aby ją wykonać. Konfiguracja
ma zastosowanie do tego jednego wywołania.

> Prymitywy płynnego interfejsu (`FluentInterface`, `HttpCacheManager`,
> `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`,
> `CacheOptions`, `RetryOptions`) są reeksportowane z katalogu głównego
> pakietu i współdzielone z `@omnitron-dev/netron-http-core`.

### Buforowanie (cache) {#caching}

Buforowanie zapewnia `HttpCacheManager` z płynnego interfejsu,
a nie middleware. Konfiguruj je dla pojedynczego wywołania za pomocą `.cache(...)`:

```typescript
// CacheOptions:
//   { maxAge, staleWhileRevalidate?, tags?, cacheOnError?, key? }
const user = await users
  .cache({
    maxAge:               60_000,
    staleWhileRevalidate: 10_000,        // serve stale up to 10s while refreshing
    tags:                 ['user:u_42', 'tier:pro'],
  })
  .api.findById('u_42');

// Invalidate by cache-key pattern (string = exact/prefix, or a RegExp):
users.invalidate('user:u_42*');
users.clearCache();
```

Współdzieloną instancję `HttpCacheManager` można podpiąć do peera, aby każdy
tworzony przez niego płynny interfejs korzystał z tego samego cache i statystyk — a także
aby umożliwić unieważnianie według **tagu** (tablicowa forma `invalidate()`
dopasowuje tagi, a nie klucze):

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Uwaga:** Opcje `http.caching` / `http.cacheTTL`
> w `createClient` są obecnie nieaktywne — podstawowy `HttpClient` nie
> buforuje odpowiedzi. Do buforowania odpowiedzi użyj płynnego interfejsu (lub cache zapytań z netron-react —
> zobacz [Buforowanie](./caching.md)).

`LRUCache` (z `@omnitron-dev/netron-browser/utils`) to
narzędzie do ogólnego buforowania o ograniczonym rozmiarze — nie middleware
buforujący żądania.

### Ponawianie i circuit breaking {#retry--circuit-breaking}

Płynna metoda `.retry(...)` przyjmuje obiekt `RetryOptions`:

```typescript
// RetryOptions:
//   { attempts, backoff?, initialDelay?, maxDelay?, jitter?,
//     shouldRetry?, onRetry?, attemptTimeout?, factor?, idempotent? }
const user = await users
  .retry({
    attempts:     3,
    backoff:      'exponential',         // 'exponential' | 'linear' | 'constant'
    initialDelay: 500,
    maxDelay:     8_000,
    jitter:       0.1,
    idempotent:   true,                  // allow retrying ambiguous failures
  })
  .api.findById('u_42');
```

Circuit breaking konfiguruje się w `RetryManager` za pomocą
`CircuitBreakerOptions` i podpina do peera:

```typescript
import { RetryManager } from '@omnitron-dev/netron-browser';

// CircuitBreakerOptions:
//   { threshold, windowTime, cooldownTime, successThreshold? }
const retryManager = new RetryManager({
  circuitBreaker: {
    threshold:    5,           // open after 5 failures…
    windowTime:   10_000,      // …within a 10s window
    cooldownTime: 30_000,      // try half-open after 30s
  },
});

peer.setRetryManager(retryManager);
```

Gdy wyłącznik jest otwarty, wywołania kończą się szybkim niepowodzeniem z błędem `TitanError`
(`code: ErrorCode.SERVICE_UNAVAILABLE`, komunikat
`"Circuit breaker is open"`) do momentu upłynięcia czasu schłodzenia; po
tym czasie wykonywana jest jedna próba kontrolna, a jej powodzenie zamyka wyłącznik. Nie ma
klasy `CircuitOpenError` — sprawdzaj `e.code ===
ErrorCode.SERVICE_UNAVAILABLE`.

## Uwierzytelnianie {#authentication}

Właściwą klasą jest **`AuthenticationClient`** (z
`@omnitron-dev/netron-browser`) — nie ma `AuthManager`.
Utwórz jej instancję, podepnij ją do klienta transportu, a następnie steruj nią
przez `setAuth()` / `clearAuth()` / `logout()`:

```typescript
import { HttpClient } from '@omnitron-dev/netron-browser';
import { AuthenticationClient, LocalTokenStorage } from '@omnitron-dev/netron-browser';

const auth = new AuthenticationClient({
  storage:           new LocalTokenStorage('platform:token'),  // or Session/Memory/Noop
  refreshConfig:     { endpoint: '/auth/refresh' },
  inactivityConfig:  { timeout: 30 * 60_000 },                 // 30 min
  crossTabSync:      { enabled: true },                        // storage-event sync
});

// Attach to the transport (HttpClient / WebSocketClient accept `auth`):
const client = new HttpClient({ url: '/api', auth });

// On sign-in — pass the server's AuthResult:
auth.setAuth(result);

// On sign-out:
await auth.logout();   // POSTs logoutConfig.endpoint if set, then clears state
auth.clearAuth();      // local-only clear (no server call)
```

Funkcje `AuthenticationClient`:

- **Przechowywanie tokenów** — `LocalTokenStorage` / `SessionTokenStorage`
  / `MemoryTokenStorage` (domyślne) / `NoopTokenStorage` (tryb
  cookie).
- **Automatyczne odświeżanie i izolacja sesji** — planuje odświeżenie przed wygaśnięciem poprzez
  `refreshConfig`; `refreshToken()` scala wywołania dla danego tokenu odświeżania i przerywa
  zdezaktualizowane odświeżania, gdy zmieni się sesja (`getSessionRevision()`).
- **Obserwacja zakresu** — `watchAuthScope(auth, onChange)` powiadamia właścicieli cache,
  gdy zmieni się efektywna tożsamość lub uprawnienia, ignorując rutynowe odświeżenia w tym samym
  zakresie.
- **Synchronizacja między kartami** — logowanie / wylogowanie na jednej karcie propaguje się
  do wszystkich otwartych kart (poprzez zdarzenie `storage`).
- **Limit czasu bezczynności** — automatyczne `clearAuth()` po N ms braku
  aktywności (`inactivityConfig`).
- **Zdarzenia** — `auth.on('authenticated' | 'token-refreshed' |
  'unauthenticated' | 'error' | 'inactivity', cb)`.

Bieżący token odczytasz za pomocą `auth.getToken()` (synchronicznie,
`string | undefined`), a status sprawdzisz za pomocą
`auth.isAuthenticated()`. Pełną dokumentację — backendy przechowywania,
transporty tokenów, tryb cookie — znajdziesz w
[Uwierzytelnianie](./auth.md).

## Klient multi-backend {#multi-backend-client}

Gdy aplikacja komunikuje się z wieloma serwerami Netron — np. jednym do
tożsamości, drugim do mediów, a trzecim do analityki — opakuj każdy z nich w
`BackendClient` i połącz je w pulę:

```typescript
import { createMultiBackendClient } from '@omnitron-dev/netron-browser';

// Backends sit behind one origin, separated by path — a gateway with
// /auth, /media, /analytics under it. One auth client and one middleware
// chain then cover all of them.
const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:      { path: '/auth' },
    media:     { path: '/media' },
    analytics: { path: '/analytics' },
  },
  defaultBackend: 'auth',
  routing: {
    // String patterns match by prefix, not as globs.
    patterns: [
      { pattern: 'objects', backend: 'media' },
      { pattern: 'reports', backend: 'analytics' },
    ],
  },
});

const users = client.service<UserService>('users');
await users.findById('u_42');        // unrouted → defaultBackend, 'auth'
```

Wzorzec tekstowy dopasowuje po prefiksie, a nie jako glob; wszystko bardziej złożone obsługuje
`RegExp`. Wywołanie niepasujące do żadnej reguły trafia do
`defaultBackend` zamiast rzucać wyjątek. `MultiBackendClient` i `BackendPool`
udostępniają również `getQueryScopeRevision()` oraz `onQueryScopeChange(listener)` —
automatycznie obserwują skonfigurowane instancje `AuthenticationClient` przez
`watchAuthScope` i inkrementują rewizję przy aktualizacji lub
usunięciu backendów.

### Kontrola kondycji (health checks) {#health-checks}

`enableHealthChecks` (domyślnie wyłączone) oraz `healthCheckInterval`
(30s) sprawiają, że pula odpytuje swoje backendy. Nic nie przekierowuje ruchu
z dala od niesprawnego backendu — nie ma mapy przełączania awaryjnego ani polityki
`onUnhealthy`; wywołanie niedziałającego backendu kończy się błędem jak
każde inne wywołanie.

→ Zobacz [Multi-backend](./multi-backend.md), aby poznać szczegóły routingu, uwierzytelniania per
backend oraz providera React.

## Błędy {#errors}

Podklasy `TitanError` po stronie serwera docierają na klienta jako ta sama klasa —
format przesyłu zachowuje nazwę konstruktora oraz
`code`:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

try {
  await users.findById('missing');
} catch (e) {
  if (!(e instanceof TitanError)) throw e;

  switch (e.code) {
    case ErrorCode.NOT_FOUND:        return null;
    case ErrorCode.UNAUTHORIZED:     return triggerReauth();
    case ErrorCode.TOO_MANY_REQUESTS: return scheduleRetry(e);
    default:                          throw e;
  }
}
```

→ Pełną listę kodów znajdziesz w [Titan / Katalog błędów](../../titan/modules/errors-catalog.mdx).

## Podścieżki {#subpaths}

| Podścieżka | Zawartość |
| ---------- | --------- |
| `@omnitron-dev/netron-browser` | Wszystko, w tym `AuthenticationClient` oraz pomocnicze narzędzia przechowywania i transportu tokenów |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Sam `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Sam `WebSocketClient` |
| `@omnitron-dev/netron-browser/middleware` | Wszystkie wbudowane middleware |
| `@omnitron-dev/netron-browser/packet` | Pomocnicze funkcje formatu przesyłu (rzadko używane bezpośrednio) |
| `@omnitron-dev/netron-browser/errors` | Odzwierciedlenie hierarchii `TitanError` |
| `@omnitron-dev/netron-browser/utils` | Parsowanie adresów URL, normalizacja nagłówków, `LRUCache` |
| `@omnitron-dev/netron-browser/types` | Wszystkie typy publiczne |

Nie istnieją podścieżki `/core`, `/core-tasks`, `/transport` ani `/routing` — takie
wiersze opisywały strukturę, której pakiet nie posiada, a import próbujący użyć którejkolwiek
z nich nie zostanie rozwiązany. To, co było pod nimi wymienione, znajduje się w katalogu głównym lub pod `/client`.
Podobnie `AuthenticationClient` znajduje się w katalogu głównym pakietu, a nie pod podścieżką `/auth`.

## Charakterystyka wydajnościowa {#performance-characteristics}

| Operacja | Koszt |
| -------- | ----- |
| HTTP RPC w sieci LAN | 0,5–2 ms |
| WebSocket RPC po nawiązaniu połączenia | 0,1–0,5 ms |
| Ponowne połączenie WS od zera | 100 ms – 1 s (zależy od backoff) |
| Wywołanie z cache (trafienie LRU) | ~0,01 ms (bez sieci) |
| Narzut middleware na wywołanie | ~0,05 ms na każde zarejestrowane middleware |
| Dostęp przez proxy | ~0,01 ms na odczyt właściwości |

Paczka: ~20–30 kB po kompresji gzip dla importu głównego. Importy z podścieżek
pozwalają dostarczyć wyłącznie używany transport (sam HTTP: ~12 kB).

## Przykłady {#examples}

Pakiet zawiera gotowe do uruchomienia przykłady w
`packages/netron-browser/examples/`, obejmujące:

- Podstawowe użycie HTTP
- Subskrypcje WebSocket
- Przepływ uwierzytelniania
- Routing multi-backend
- Własne middleware

## Dobre praktyki {#best-practices}

- **Używaj proxy usług zamiast surowego `invoke`.** Typy przepływają automatycznie,
  a refaktoryzacja pozostaje bezpieczna.
- **Jeden klient na backend.** Nie twórz go na nowo przy każdym renderowaniu —
  traktuj klienta jako długowieczny singleton.
- **Podłącz `AuthenticationClient` raz.** Synchronizacja między kartami wymaga
  pojedynczej instancji współdzielącej stan przez zdarzenie `storage`.
- **Cachuj idempotentne odczyty, nie zapisy.** Mutacje powinny
  unieważniać pamięć podręczną według tagów, a nie ją zapisywać.
- **Circuit breaker przed ponawianiem.** `RetryManager` skonfigurowany
  z `circuitBreaker` sprawdza stan circuit breakera przed każdą próbą,
  dzięki czemu otwarty circuit breaker zapobiega zasypywaniu niedostępnego
  backendu przez pętlę ponowień.
- **Ustaw `timeout`** jawnie. Domyślne ustawienia fetch w przeglądarce
  w praktyce nie mają limitu czasu; zwracaj `TimeoutError`, aby zapewnić czysty
  UX po stronie klienta.
- **Ograniczone ponowne łączenie.** `maxReconnectAttempts` zapobiega
  nieskończonemu ponawianiu prób połączenia przez karty po trwałej awarii.

## Antywzorce {#anti-patterns}

- **Przechowywanie tokenów w ciasteczkach + localStorage.** Wybierz jedno rozwiązanie. Konteksty
  cross-site działają lepiej z ciasteczkami HttpOnly; aplikacje same-site
  działają lepiej z localStorage + `AuthenticationClient`.
- **Nowy klient przy każdym wywołaniu.** Niweczy cachowanie, psuje ponowne łączenie WS
  i marnuje połączenia.
- **Ogólne łapanie `Error`.** Tracisz typowane `code`;
  zawsze sprawdzaj `instanceof TitanError`.
- **Łączenie opcji `retry` w `HttpClient` z płynnym
  `.retry(...)`.** Podwójne ponawianie potęguje obciążenie przy awariach; wybierz jedną
  warstwę.
- **`maxReconnectAttempts: Infinity`.** Rzeczywiście niedostępny serwer
  utrzymuje otwarte połączenia z każdej karty w nieskończoność.

## Zobacz także {#see-also}

- [netron-react](./react.md) — hooki Reacta zbudowane na tym kliencie
- [Titan / Netron](../../titan/netron.md) — strona serwera
- [Titan / Katalog błędów](../../titan/modules/errors-catalog.mdx) — typowane błędy
- [Prism](../prism/index.md) — komponenty UI współpracujące z tym klientem
