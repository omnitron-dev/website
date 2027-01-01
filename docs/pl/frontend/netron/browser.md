---
sidebar_position: 3
id: "pl/frontend/netron/browser"
slug: "/pl/docs/frontend/netron/browser"
title: "Klient RPC netron-browser"
description: "Klient RPC Netron zoptymalizowany pod kątem przeglądarki — HTTP / WebSocket / obsługa wielu backendów."
locale: "pl"
canonicalId: "frontend/netron/browser"
canonicalSha256: "532689123ac67d99"
---

# netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` to **niezależny od frameworka
klient RPC dla przeglądarki** przeznaczony do usług Titan. Zapewnia podwójny transport
(HTTP + WebSocket), typowane proxy usług, potok middleware
(uwierzytelnianie / logowanie / pomiar czasu / transformacja błędów / CSRF),
opcjonalny interfejs fluent HTTP do buforowania / ponawiania / wyłącznika automatycznego (circuit breaking),
`AuthenticationClient` z synchronizacją między kartami oraz
pulę wielu backendów przy komunikacji z więcej niż jednym serwerem Netron.

> **Działa z dowolnym frontendem.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Workers, procesy renderujące Electron —
> wszędzie tam, gdzie można użyć `import` modułu ES. Nie jest powiązany z Reactem.
> Informacje o hookach, providerach i integracji bufora specyficznych dla Reacta znajdują się w
> [netron-react](./react.md) — jest to **opcjonalna** warstwa nad
> tym pakietem.
>
> **Strona serwera** znajduje się w ramach Titan w
> `@omnitron-dev/titan/netron` (ze wszystkimi czterema transportami). Połącz
> tego klienta z tym serwerem.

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

> Buforowanie, bardziej zaawansowane ponawianie prób oraz wyłącznik automatyczny (circuit breaking) **nie** znajdują się w
> potoku wywołań — działają one w opcjonalnym [interfejsie fluent
> HTTP](#fluent-http-interface--caching-retry-circuit-breaking)
> dostępnym przez `peer.queryFluentInterface(...)`.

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
nasłuchiwacza Netron. W obu przypadkach podaj bezwzględny bazowy adres URL.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Bezpośredni klient HTTP ponawia próbę po błędzie sieciowym tylko wtedy, gdy klient ma włączone
ponawianie prób, a dane wywołanie deklaruje `idempotent: true`. Anulowanie i przekroczenie terminu (deadline)
kończą wywołanie. Gdy serwer odpowiada kodem HTTP `429` lub `503`, `HttpClient` akceptuje
nieskorelowane odmowy bramy (`{ success: false, error: { code, message, details? } }`
bez `id`/`data`/`result`), parsuje nagłówki `Retry-After` w formacie liczbowym lub daty RFC-UTC
i dołącza `retryAfterMs?: number` do rzucanego wyjątku `HttpRefusalError`
(nieustawione, gdy `Retry-After` jest nieobecny lub niepoprawny); mieszane koperty RPC (na
przykład płaskie `error: true` Titan połączone z `id`, `success`, `data` lub
`result`) są odrzucane z błędem `InvalidResponseError`. Zarówno `HttpClient`, jak i
`WebSocketClient` przechwytują bieżącą rewizję sesji `AuthenticationClient`
przed `PRE_REQUEST` i przerywają wywołanie z `DOMException('Session changed', 'AbortError')`,
jeśli sesja zmieni się przed transmisją. Ponowne połączenie WebSocket otwiera nowe
połączenie; wywołania wciąż oczekujące na zamkniętym gnieździe zostają odrzucone.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Zobacz [Transporty](./transports.md), aby poznać format przesyłu, uzgadnianie połączenia (handshake), zdarzenia ponownego łączenia
oraz polityki ponawiania prób. Informacje o buforowaniu i deduplikacji na poziomie pojedynczego odczytu znajdziesz w opisie
[interfejsu fluent HTTP](#fluent-http-interface--caching-retry-circuit-breaking).

## Proxy usług — typowane RPC {#service-proxies--typed-rpc}

```typescript
interface UserService {
  findById(id: string):      Promise<User>;
  list(filter: UserFilter):  Promise<User[]>;
  create(input: CreateUser): Promise<User>;
}

const users = client.service<UserService>('users');

await users.findById('u_42');           // Promise<User>
await users.create({ email: '...' });   // Promise<User>
```

Proxy to obiekt `Proxy`, który rozwiązuje każdy dostęp do właściwości na
wywołanie RPC `invoke(...)` zwracające `Promise` dla wskazanej usługi
(nie zwraca `AsyncIterable` — do subskrypcji wypychanych przez serwer przez
WebSocket użyj `WebSocketClient.runTask(CORE_TASK_SUBSCRIBE, ...)`,
`WebSocketPeer` lub `useSubscription` z `@omnitron-dev/netron-react`). Nie wymaga
generowania kodu — wystarczy współdzielony plik `.d.ts`.

Aby uniknąć powtarzania nazw usług w postaci ciągów znaków oraz typów generycznych między serwerem a klientem,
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

### Deskryptor usługi {#service-descriptor}

```typescript
const desc = await client.getServiceDescriptor('users');
// desc.name, desc.version, desc.methods
```

Przydatne do budowania generycznych interfejsów użytkownika, które dokonują inspekcji usługi w
czasie wykonywania.

## Potok middleware {#middleware-pipeline}

Middleware uruchamia się wokół każdego wywołania. Trzy etapy:

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

Każde middleware ma parametr `priority` — mniejsza wartość uruchamia się wcześniej w obrębie swojego
etapu.

### Wbudowane middleware {#built-in-middleware}

Wszystkie wbudowane middleware są **funkcjami fabrykującymi** (`create*`):

| Middleware | Etap | Przeznaczenie |
| ---------- | ---- | ------------- |
| `createAuthMiddleware` | pre | Dołącza nagłówek `Authorization: Bearer ...` od dostawcy tokenu |
| `createLoggingMiddleware` | pre + post + error | Strukturalne logowanie żądań i odpowiedzi |
| `createTimingMiddleware` | pre + post | Metryki czasu trwania dla każdego wywołania |
| `createErrorTransformMiddleware` | error | Normalizuje błędy transportu do spójnej postaci |
| `createCsrfMiddleware` | pre | Dołącza nagłówek CSRF double-submit (tryb ciasteczek) |

> **Nie** ma middleware do ponawiania prób, buforowania ani wyłącznika automatycznego.
> Ponawianie prób jest opcją `HttpClient`; buforowanie i wyłącznik automatyczny
> działają w [interfejsie fluent
> HTTP](#fluent-http-interface--caching-retry-circuit-breaking).
> Zobacz [Middleware → Co nie jest middleware](./middleware.md#not-middleware).

> `createClient(...)` zwraca `NetronClient`, który **nie** udostępnia `.use()`.
> Rejestruj middleware bezpośrednio w `HttpClient` lub `WebSocketClient`.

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
zarejestruj ją za pomocą `http.use(fn, config?, stage?)` (lub `ws.use(...)`):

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

## Interfejs fluent HTTP — buforowanie, ponawianie, wyłącznik automatyczny {#fluent-http-interface--caching-retry-circuit-breaking}

W przypadku wywołań przez transport HTTP możesz skorzystać z **interfejsu fluent**,
który dodaje buforowanie na poziomie wywołania, ponawianie prób, deduplikację, limit czasu (timeout) oraz
inne mechanizmy — bez ingerencji w potok middleware. Dostęp do niego uzyskuje się
przez `queryFluentInterface<T>(...)` na peerze HTTP (tylko transport HTTP;
niedostępny przez WebSocket):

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
dotyczy tego jednego wywołania.

> Prymitywy fluent (`FluentInterface`, `HttpCacheManager`,
> `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`,
> `CacheOptions`, `RetryOptions`) są reeksportowane z głównego poziomu pakietu
> i współdzielone z `@omnitron-dev/netron-http-core`.

### Buforowanie {#caching}

Buforowanie zapewnia należący do interfejsu fluent `HttpCacheManager`,
a nie middleware. Skonfiguruj je dla wywołania za pomocą `.cache(...)`:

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

Współdzielony `HttpCacheManager` można podpiąć do peera, aby każdy
tworzony przez niego interfejs fluent korzystał z tego samego bufora i statystyk — a także po to,
by można było unieważniać wpisy według **tagu** (postać tablicowa `invalidate()`
dopasowuje tagi, a nie klucze):

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Uwaga:** `NetronClientOptions.http` (`createClient`) nie ma wbudowanych
> opcji buforowania (tylko `{ redirect?, retry?, maxRetries? }`); wyłącznie wielobackendowy
> `HttpBackendOptions` zachowuje nieaktywne, przestarzałe pola `caching`/`cacheTTL`/`batching`.
> Do buforowania odpowiedzi używaj interfejsu fluent (`HttpCacheManager`) lub bufora zapytań `netron-react`
> (zobacz [Buforowanie](./caching.md)).

`LRUCache` (z `@omnitron-dev/netron-browser/utils`) to
narzędzie bufora ograniczonego rozmiaru ogólnego przeznaczenia — a nie middleware
buforujące żądania.

### Ponawianie prób i wyłącznik automatyczny {#retry--circuit-breaking}

Metoda `.retry(...)` z interfejsu fluent przyjmuje `RetryOptions` (domyślne `shouldRetry`
wymaga `idempotent: true` dla kodów HTTP `429`, a także `408`, `5xx`, resetów połączenia oraz
przekroczeń czasu; jedynie błędy przed nawiązaniem połączenia, takie jak `ECONNREFUSED`/`ENOTFOUND`, są ponawiane
bez `idempotent: true`, a `TitanError.responseStatus` ma pierwszeństwo przed
zdekodowanymi kodami). `RetryManager` respektuje przekazane przez serwer okna `retryAfterMs` /
`details.retryAfter` (kończąc niepowodzeniem natychmiast, jeśli wymagany czas oczekiwania przekracza
`maxDelay` lub `2_147_483_647` ms), używa kroczącego okna znaczników czasu z
pojedynczą próbą w stanie półotwartym (half-open) dla wyłącznika automatycznego oraz izoluje wyjątki obserwatorów,
dzięki czemu błędy nasłuchiwaczy nigdy nie powodują powtórzenia zatwierdzonego wywołania:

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

Wyłącznik automatyczny (circuit breaker) konfiguruje się w `RetryManager` za pomocą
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

Gdy wyłącznik jest otwarty, wywołania natychmiast kończą się błędem `TitanError`
(`code: ErrorCode.SERVICE_UNAVAILABLE`, komunikat
`"Circuit breaker is open"`) do momentu upłynięcia czasu schłodzenia (cooldown); po
tym czasie wykonywana jest jedna próba, a jej powodzenie zamyka wyłącznik. Nie ma
klasy `CircuitOpenError` — sprawdzaj `e.code ===
ErrorCode.SERVICE_UNAVAILABLE`.

## Uwierzytelnianie {#authentication}

Właściwą klasą jest **`AuthenticationClient`** (z
`@omnitron-dev/netron-browser`) — nie ma klasy `AuthManager`.
Utwórz jej instancję, podepnij ją do klienta transportu, a następnie steruj nią
za pomocą `setAuth()` / `clearAuth()` / `logout()`:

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
  ciasteczek).
- **Automatyczne odświeżanie i izolacja sesji** — planuje odświeżenie przed wygaśnięciem poprzez
  `refreshConfig`; `refreshToken()` scala wywołania dla danego tokenu odświeżania i przerywa
  zastąpione odświeżenia, gdy zmieni się sesja (`getSessionRevision()`).
- **Obserwowanie zakresu (scope)** — `watchAuthScope(auth, onChange)` powiadamia właścicieli bufora,
  gdy zmieni się efektywna tożsamość lub uprawnienia, ignorując rutynowe odświeżenia
  w ramach tego samego zakresu.
- **Synchronizacja między kartami** — logowanie / wylogowanie w jednej karcie rozpropagowuje się
  do wszystkich otwartych kart (poprzez zdarzenie `storage`).
- **Limit czasu bezczynności** — automatyczne `clearAuth()` po N ms braku
  aktywności (`inactivityConfig`).
- **Zdarzenia** — `auth.on('authenticated' | 'token-refreshed' |
  'unauthenticated' | 'error' | 'inactivity', cb)`.

Odczytaj bieżący token za pomocą `auth.getToken()` (synchronicznie,
`string | undefined`) i sprawdź status za pomocą
`auth.isAuthenticated()`. Pełną dokumentację — mechanizmy przechowywania,
transporty tokenów, tryb ciasteczek — znajdziesz w
[Uwierzytelnianie](./auth.md).

## Klient wielobackendowy {#multi-backend-client}

Gdy aplikacja komunikuje się z wieloma serwerami Netron — np. jednym dla
tożsamości, jednym dla mediów i jednym dla analityki — opakuj każdy z nich w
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

Wzorzec tekstowy dopasowuje po prefiksie, a nie jako glob; `RegExp`
obsługuje bardziej złożone przypadki. Wywołanie niepasujące do żadnej reguły trafia do
`defaultBackend`, zamiast rzucać błąd. `MultiBackendClient` i `BackendPool`
udostępniają także `getQueryScopeRevision()` oraz `onQueryScopeChange(listener)` —
automatycznie obserwują skonfigurowane instancje `AuthenticationClient` przez
`watchAuthScope` i zwiększają numer rewizji, gdy backendy są aktualizowane lub
usuwane. Aby wstrzymać nowe wywołania do jednego nazwanego backendu, pozwalając jednocześnie dokończyć wywołania w toku
(nigdy nie przekierowując ich do innego backendu), ustaw `draining: true` w jego konfiguracji
lub wywołaj `client.setBackendDraining(name, true)` i sprawdź
`client.getBackendStatus(name)` (`BackendAdmission`: `{ draining, inFlight }`):
nowe wywołania (w tym utrzymywane proxy usług) są natychmiast odrzucane z kodem `503`
`SERVICE_UNAVAILABLE` (`details: { draining: true }`) i zatrzymują ponawianie prób uwierzytelniania/sieciowych HTTP.

### Kontrole kondycji (health checks) {#health-checks}

`enableHealthChecks` (domyślnie wyłączone) oraz `healthCheckInterval`
(30s) sprawiają, że pula odpytuje swoje backendy. Nic nie przekierowuje ruchu z dala
od niesprawnego backendu — nie ma mapy przełączania awaryjnego (failover) ani
polityki `onUnhealthy`; wywołanie niedziałającego backendu kończy się błędem jak
każde inne wywołanie.

→ [Wiele backendów](./multi-backend.md), aby poznać szczegóły trasowania, uwierzytelniania per backend
oraz providera React.

## Błędy {#errors}

Struktura błędów zależy od używanej warstwy transportowej:

- **Domyślny `HttpClient`** (`createClient({ transport: 'http' })`, `NetronReactClient({ transport: 'http' })` oraz `MultiBackendClient` w trybie HTTP) w przypadku odrzucenia żądania przez serwer rzuca zwykły obiekt `Error` otypowany interfejsem `HttpRefusalError` (`{ status?, code?, details?, retryAfterMs? }`, eksportowanym wyłącznie jako typ — nie jest to klasa dostępna w czasie wykonania), a przy przekroczeniu limitu czasu po stronie klienta lub błędach sieciowych rzuca zwykły `Error` z `code: 'TIMEOUT'` albo `code: 'NETWORK_ERROR'`. W przypadku HTTP RPC pole `code` zawiera status HTTP jako ciąg znaków (`'404'`, `'401'`) lub biznesowy kod `details.errorCode`.
- **Binarny `WebSocketClient`** oraz niskopoziomowe interfejsy typu fluent **`HttpRemotePeer` / `HttpConnection`** odtwarzają instancje `TitanError` (z numerycznym `ErrorCode`) i rzucają `NetworkError` / `TimeoutError`.

Użyj funkcji `errorStatus(e)` z `@omnitron-dev/netron-browser/middleware` (lub sprawdź `(e as HttpRefusalError).status` obok `e instanceof TitanError`), aby kod działał poprawnie zarówno z transportem HTTP, jak i WebSocket:

```typescript
import { ErrorCode } from '@omnitron-dev/netron-browser/errors';
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

try {
  await users.findById('missing');
} catch (e) {
  switch (errorStatus(e)) {
    case ErrorCode.NOT_FOUND:         return null;
    case ErrorCode.UNAUTHORIZED:      return triggerReauth();
    case ErrorCode.TOO_MANY_REQUESTS: return scheduleRetry(e);
    default:                          throw e;
  }
}
```

→ Pełną dokumentację kodów błędów znajdziesz w sekcjach [Obsługa błędów](./errors.md) oraz [Titan / Katalog błędów](../../titan/modules/errors-catalog.mdx).

## Podścieżki {#subpaths}

| Podścieżka | Zawartość |
| ---------- | --------- |
| `@omnitron-dev/netron-browser` | Cały pakiet, w tym `AuthenticationClient`, obsługa przechowywania tokenów i pomocniki transportowe, `ConnectionManager` (`ConnectionManagerState`, `ManagedConnectionState`, `DEFAULT_CONNECTION_MANAGER_CONFIG` do obsługi puli połączeń WebSocket i ponownego łączenia) oraz `calculateBackoff` |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `HttpRefusalError`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Sam `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Sam `WebSocketClient` |
| `@omnitron-dev/netron-browser/client/backend` | Sam `BackendClient` (dynamicznie ładuje wyłącznie skonfigurowany transport przy pierwszym wywołaniu `connect()`/`invoke()`) |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient`, `createMultiBackendClient`, `MultiBackendClientEvent` (ładuje wyłącznie potrzebne transporty na żądanie) |
| `@omnitron-dev/netron-browser/middleware` | Wszystkie wbudowane middleware |
| `@omnitron-dev/netron-browser/packet` | Pomocniki formatu binarnego (rzadko używane bezpośrednio) |
| `@omnitron-dev/netron-browser/errors` | Odzwierciedlenie hierarchii `TitanError` |
| `@omnitron-dev/netron-browser/utils` | Parsowanie adresów URL, normalizacja nagłówków, `LRUCache`, `calculateBackoff(attempt, baseDelay?, maxDelay?)` |
| `@omnitron-dev/netron-browser/types` | Wszystkie typy publiczne (w tym `BackendAdmission`, `LeaderStatus`) |

Nie istnieją podścieżki `/core`, `/core-tasks`, `/transport` ani `/routing` — taki
układ nie występuje w tym pakiecie, więc próba importu z którejkolwiek z nich
zakończy się błędem rozwiązywania modułu. Wskazywane elementy znajdują się w głównym punkcie wejścia lub pod `/client`.
`AuthenticationClient` również znajduje się w głównym eksporcie, a nie pod `/auth`.

## Charakterystyka wydajności {#performance-characteristics}

| Operacja | Koszt |
| -------- | ----- |
| HTTP RPC w sieci LAN | 0,5–2 ms |
| WebSocket RPC po nawiązaniu połączenia | 0,1–0,5 ms |
| Ponowne połączenie WS od zera | 100 ms – 1 s (zależnie od opóźnienia backoff) |
| Wywołanie z pamięci podręcznej (trafienie LRU) | ~0,01 ms (bez ruchu sieciowego) |
| Narzut middleware na wywołanie | ~0,05 ms na każde zarejestrowane middleware |
| Dostęp przez proxy | ~0,01 ms na odczyt właściwości |

Rozmiar paczki: ~20–30 kB po kompresji gzip dla głównego importu. Importy z podścieżek
pozwalają dołączyć wyłącznie używany transport (sam HTTP: ~12 kB).

## Przykłady {#examples}

Plik `packages/netron-browser/examples/readable-stream-example.ts` pokazuje
konsumpcję binarnego strumienia `ReadableStream` przez WebSocket; receptury dla HTTP,
uwierzytelniania i routingu znajdują się w sekcjach [Transporty](./transports.md),
[Uwierzytelnianie](./auth.md), [Wiele backendów](./multi-backend.md) oraz
[Middleware](./middleware.md).

## Dobre praktyki {#best-practices}

- **Używaj proxy usług zamiast surowego `invoke`.** Typy są automatycznie
  propagowane, a refaktoryzacja pozostaje bezpieczna.
- **Jeden klient na backend.** Nie twórz klienta ponownie przy każdym
  renderze — traktuj go jako długowieczny singleton.
- **Skonfiguruj `AuthenticationClient` raz.** Synchronizacja między kartami
  wymaga pojedynczej instancji współdzielącej stan przez zdarzenie `storage`.
- **Buforuj idempotentne odczyty, nie zapisy.** Mutacje powinny
  unieważniać wpisy po tagach, a nie trafiać do pamięci podręcznej.
- **Wyłącznik (circuit breaker) przed ponowieniem.** `RetryManager` skonfigurowany
  z `circuitBreaker` sprawdza stan wyłącznika przed każdą próbą,
  dzięki czemu otwarty wyłącznik chroni martwy backend przed zasypywaniem
  żądaniami z pętli ponowień.
- **Jawnie ustawiaj `timeout`.** Domyślne zachowanie `fetch` w przeglądarce
  praktycznie nie ma limitu czasu; jawne zwracanie `TimeoutError` zapewnia
  spójną obsługę po stronie klienta.
- **Ogranicz liczbę ponownych połączeń.** Parametr `maxReconnectAttempts` zapobiega
  nieskończonym próbom łączenia z kart przeglądarki po trwałej awarii.

## Antywzorce {#anti-patterns}

- **Przechowywanie tokenów jednocześnie w ciasteczkach i localStorage.** Wybierz jedno podejście.
  Konteksty cross-site lepiej współpracują z ciasteczkami HttpOnly, a aplikacje
  same-site z `localStorage` i `AuthenticationClient`.
- **Tworzenie nowego klienta przy każdym wywołaniu.** Niweczy buforowanie, psuje ponowne łączenie WS
  i marnuje połączenia.
- **Ogólne przechwytywanie `Error`.** Powoduje utratę typowanego pola `code`;
  zawsze sprawdzaj `instanceof TitanError`.
- **Łączenie opcji `retry` w `HttpClient` z metodą
  `.retry(...)`.** Podwójne ponowienia zwielokrotniają obciążenie przy awariach; wybierz jedną
  warstwę.
- **`maxReconnectAttempts: Infinity`.** Gdy serwer jest trwale niedostępny,
  każda otwarta karta będzie w nieskończoność utrzymywać próby połączenia.

## Zobacz też {#see-also}

- [netron-react](./react.md) — hooki Reacta zbudowane na bazie tego klienta
- [Titan / Netron](../../titan/netron.md) — warstwa serwerowa
- [Titan / Katalog błędów](../../titan/modules/errors-catalog.mdx) — typowane błędy
- [Prism](../prism/index.md) — komponenty UI współpracujące z tym klientem
