---
sidebar_position: 3
id: "pl/frontend/netron/browser"
slug: "/pl/docs/frontend/netron/browser"
title: "netron-browser — klient RPC dla przeglądarki"
description: "Klient RPC Netron zoptymalizowany pod kątem przeglądarki — HTTP / WebSocket / multi-backend."
locale: "pl"
canonicalId: "frontend/netron/browser"
canonicalSha256: "793f21b5d952d238"
---

# netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` to **niezależny od frameworka
przeglądarkowy klient RPC** dla usług Titan. Zapewnia podwójny transport
(HTTP + WebSocket), typowane proxy usług, potok middleware
(uwierzytelnianie / logowanie / pomiar czasu / transformacja błędów / CSRF),
opcjonalny interfejs fluent HTTP do buforowania, ponawiania prób i obsługi
wyłącznika automatycznego (circuit breaker), klasę `AuthenticationClient`
z synchronizacją między kartami oraz pulę multi-backend podczas komunikacji
z więcej niż jednym serwerem Netron.

> **Działa z każdym frontendem.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Workery, procesy renderujące Electrona —
> wszędzie tam, gdzie można wykonać `import` modułu ES. Nie jest powiązany z Reactem.
> Hooki, providery i integrację z pamięcią podręczną dla Reacta opisuje
> [netron-react](./react.md) — **opcjonalna** warstwa nad tym
> pakietem.
>
> **Strona serwerowa** znajduje się wewnątrz Titan w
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

> Buforowanie, bardziej zaawansowane ponawianie prób oraz wyłącznik automatyczny (circuit breaker) **nie** znajdują się w
> potoku wywołań — mieszkają w opcjonalnym [interfejsie fluent
> HTTP](#fluent-http-interface--caching-retry-circuit-breaking),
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
nasłuchu Netron. W obu przypadkach podaj bezwzględny bazowy adres URL.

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
ponawianie, a dane wywołanie deklaruje `idempotent: true`. Anulowanie oraz upływ terminu ważności (deadline)
kończą wywołanie. Gdy serwer odpowie kodem HTTP `429` lub `503`, `HttpClient` akceptuje
nieskorelowane odmowy bramy (`{ success: false, error: { code, message, details? } }`
bez pól `id`/`data`/`result`), parsuje nagłówki `Retry-After` w formacie liczbowym lub
daty RFC UTC i dołącza `retryAfterMs?: number` do rzucanego błędu `HttpRefusalError`
(nieustawione, gdy nagłówek `Retry-After` jest nieobecny lub niepoprawny); mieszane koperty RPC (na
przykład płaskie `error: true` z Titan połączone z `id`, `success`, `data` lub
`result`) są odrzucane z błędem `InvalidResponseError`. Zarówno `HttpClient`, jak i
`WebSocketClient` przechwytują bieżącą rewizję sesji `AuthenticationClient`
przed etapem `PRE_REQUEST` i przerywają wywołanie wyjątkiem `DOMException('Session changed', 'AbortError')`,
jeśli sesja zmieni się przed transmisją. Ponowne połączenie WebSocket otwiera nowe
połączenie; wywołania nadal oczekujące na zamkniętym gnieździe zostają odrzucone.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Zobacz [Transporty](./transports.md), aby poznać format transmisji, uzgadnianie połączenia (handshake),
zdarzenia ponownego łączenia oraz polityki ponawiania prób. Informacje o buforowaniu pojedynczych odczytów i deduplikacji znajdują się w sekcji
[interfejs fluent HTTP](#fluent-http-interface--caching-retry-circuit-breaking).

## Proxy usług — typowane RPC {#service-proxies--typed-rpc}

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

To proxy to obiekt `Proxy`, który zamienia każdy dostęp do właściwości na
wywołanie RPC wobec nazwanej usługi. Nie wymaga generowania kodu —
wystarczy współdzielony plik `.d.ts`.

Aby uniknąć powtarzania tekstowych nazw usług i typów generycznych po stronie serwera oraz klienta,
przekaż współdzielony `ServiceDescriptor.of<T>(name, version?)` z pakietu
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
// desc.methods, desc.subscriptions, desc.types, ...
```

Przydatne do budowania generycznych interfejsów użytkownika, które inspekcjonują usługę w czasie
wykonywania.

## Potok middleware {#middleware-pipeline}

Middleware wykonuje się wokół każdego wywołania. Ma trzy etapy:

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

Każde middleware ma parametr `priority` — niższa wartość oznacza wcześniejsze uruchomienie w ramach swojego
etapu.

### Wbudowane middleware {#built-in-middleware}

Wszystkie wbudowane middleware to **funkcje fabrykujące** (`create*`):

| Middleware | Etap | Przeznaczenie |
| ---------- | ---- | ------------- |
| `createAuthMiddleware` | pre | Dołącza nagłówek `Authorization: Bearer ...` od dostawcy tokenów |
| `createLoggingMiddleware` | pre + post + error | Strukturalne logowanie żądań i odpowiedzi |
| `createTimingMiddleware` | pre + post | Metryki czasu trwania poszczególnych wywołań |
| `createErrorTransformMiddleware` | error | Normalizuje błędy transportu do spójnej postaci |
| `createCsrfMiddleware` | pre | Dołącza nagłówek CSRF double-submit (tryb ciasteczek) |

> **Nie ma** middleware odpowiedzialnego za ponawianie prób, buforowanie ani wyłącznik automatyczny (circuit breaker).
> Ponawianie prób jest opcją `HttpClient`, natomiast buforowanie i wyłącznik automatyczny
> znajdują się w [interfejsie fluent
> HTTP](#fluent-http-interface--caching-retry-circuit-breaking).
> Zobacz [Middleware → Co nie jest middleware](./middleware.md#not-middleware).

> `createClient(...)` zwraca obiekt `NetronClient`, który **nie** udostępnia metody `.use()`.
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

Zobacz [Middleware](./middleware.md), aby poznać pełną strukturę kontekstu,
etapy oraz zasady rejestracji.

## Interfejs fluent HTTP — buforowanie, ponawianie prób i wyłącznik automatyczny {#fluent-http-interface--caching-retry-circuit-breaking}

Dla wywołań przez transport HTTP możesz skorzystać z **interfejsu fluent**,
który dodaje na poziomie pojedynczego wywołania buforowanie, ponawianie prób, deduplikację, limit czasu (timeout) i
inne funkcje — bez ingerencji w potok middleware. Dostęp do niego zapewnia
metoda `queryFluentInterface<T>(...)` na peerze HTTP (tylko transport HTTP;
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

Każda metoda możliwa do łączenia w łańcuch (`.cache()`, `.retry()`, `.timeout()`,
`.priority()`, `.dedupe()`, `.transform()`, `.fallback()`, …)
zwraca konfigurowalne proxy; odwołaj się do docelowej metody przez `.api`
(lub wywołaj ją bezpośrednio na proxy), aby ją wykonać. Konfiguracja
dotyczy tego jednego wywołania.

> Elementy podstawowe interfejsu fluent (`FluentInterface`, `HttpCacheManager`,
> `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`,
> `CacheOptions`, `RetryOptions`) są reeksportowane z głównego punktu wejścia
> pakietu i współdzielone z `@omnitron-dev/netron-http-core`.

### Buforowanie {#caching}

Buforowanie zapewnia `HttpCacheManager` z interfejsu fluent,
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

Współdzieloną instancję `HttpCacheManager` można podłączyć do peera, dzięki czemu każdy
tworzony przez niego interfejs fluent korzysta z tej samej pamięci podręcznej i statystyk — oraz
pozwala na unieważnianie według **tagu** (tablicowa forma `invalidate()`
dopasowuje tagi, a nie klucze):

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Uwaga:** Opcje `http.caching` oraz `http.cacheTTL` w `createClient`
> są obecnie nieaktywne — podstawowy `HttpClient` nie
> buforuje odpowiedzi. Do buforowania odpowiedzi użyj interfejsu fluent (lub pamięci podręcznej zapytań `netron-react` —
> zobacz [Buforowanie](./caching.md)).

`LRUCache` (z `@omnitron-dev/netron-browser/utils`) to
ogólnego przeznaczenia narzędzie do buforowania o ograniczonym rozmiarze — nie jest to middleware do buforowania żądań.

### Ponawianie prób i wyłącznik automatyczny {#retry--circuit-breaking}

Metoda fluent `.retry(...)` przyjmuje obiekt `RetryOptions` (domyślne `shouldRetry`
wymaga `idempotent: true` dla HTTP `429`, a także dla `408`, `5xx`, resetów połączeń i
przekroczeń czasu; jedynie błędy sprzed nawiązania połączenia, takie jak `ECONNREFUSED`/`ENOTFOUND`, są ponawiane
bez `idempotent: true`, a `TitanError.responseStatus` ma pierwszeństwo
przed zdekodowanymi kodami). `RetryManager` respektuje serwerowe okna `retryAfterMs` /
`details.retryAfter` (kończąc niepowodzeniem natychmiast, jeśli wymagany czas oczekiwania przekracza
`maxDelay` lub `2_147_483_647` ms), wykorzystuje kroczące okno znaczników czasu z
pojedynczym próbkowaniem w stanie half-open dla wyłącznika automatycznego oraz izoluje wyjątki obserwatorów,
dzięki czemu błędy w listenerach nigdy nie powodują ponownego wysłania zatwierdzonego wywołania:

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

Wyłącznik automatyczny konfiguruje się w `RetryManager` przez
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

Gdy wyłącznik jest otwarty, wywołania szybko kończą się błędem `TitanError`
(`code: ErrorCode.SERVICE_UNAVAILABLE`, komunikat
`"Circuit breaker is open"`) aż do upłynięcia czasu odpoczynku (cooldown); po
tym czasie uruchamiana jest jedna próba kontrolna, a jej powodzenie zamyka wyłącznik. Nie istnieje
klasa `CircuitOpenError` — sprawdzaj `e.code ===
ErrorCode.SERVICE_UNAVAILABLE`.

## Uwierzytelnianie {#authentication}

Rzeczywistą klasą jest **`AuthenticationClient`** (z
`@omnitron-dev/netron-browser`) — nie ma klasy `AuthManager`.
Utwórz jej instancję, podłącz ją do klienta transportu, a następnie steruj nią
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
  `refreshConfig`; `refreshToken()` scala równoległe wywołania dla tego samego tokenu odświeżania i przerywa
  nieaktualne odświeżenia, gdy zmieni się sesja (`getSessionRevision()`).
- **Obserwacja zakresu** — `watchAuthScope(auth, onChange)` powiadamia właścicieli pamięci podręcznej
  o zmianie efektywnej tożsamości lub uprawnień, ignorując rutynowe odświeżenia
  w tym samym zakresie.
- **Synchronizacja między kartami** — logowanie i wylogowanie na jednej karcie propaguje się
  do wszystkich otwartych kart (za pośrednictwem zdarzenia `storage`).
- **Limit czasu bezczynności** — automatyczne wywołanie `clearAuth()` po N ms braku
  aktywności (`inactivityConfig`).
- **Zdarzenia** — `auth.on('authenticated' | 'token-refreshed' |
  'unauthenticated' | 'error' | 'inactivity', cb)`.

Odczytaj bieżący token metodą `auth.getToken()` (synchronicznie,
`string | undefined`) i sprawdź stan za pomocą
`auth.isAuthenticated()`. Pełną dokumentację — backendy przechowywania,
transporty tokenów, tryb ciasteczek — znajdziesz w
[Uwierzytelnianie](./auth.md).

## Klient multi-backend {#multi-backend-client}

Gdy aplikacja komunikuje się z wieloma serwerami Netron — np. jednym do
obsługi tożsamości, drugim do mediów i trzecim do analityki — opakuj każdy z nich w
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

Wzorzec tekstowy dopasowuje po prefiksie, a nie jako glob; bardziej złożone reguły
obsługuje `RegExp`. Wywołanie niepasujące do żadnej reguły trafia do
`defaultBackend`, zamiast rzucać wyjątek. `MultiBackendClient` i `BackendPool`
udostępniają również `getQueryScopeRevision()` oraz `onQueryScopeChange(listener)` —
automatycznie obserwują skonfigurowane instancje `AuthenticationClient` poprzez
`watchAuthScope` i zwiększają numer rewizji po aktualizacji lub usunięciu backendów.
Aby wstrzymać nowe wywołania do jednego nazwanego backendu, pozwalając jednocześnie na dokończenie wywołań będących w toku
(nigdy nie przekierowując ich do innego backendu), ustaw `draining: true` w jego konfiguracji
lub wywołaj `client.setBackendDraining(name, true)` i sprawdzaj stan przez
`client.getBackendStatus(name)` (`BackendAdmission`: `{ draining, inFlight }`):
nowe wywołania (w tym przetrzymywane proxy usług) są natychmiast odrzucane kodem `503`
`SERVICE_UNAVAILABLE` (`details: { draining: true }`) i zatrzymują ponawianie prób uwierzytelniania
lub sieciowych HTTP.

### Kontrola stanu (health checks) {#health-checks}

Opcje `enableHealthChecks` (domyślnie wyłączona) oraz `healthCheckInterval`
(30 s) sprawiają, że pula cyklicznie odpytuje swoje backendy. Ruch nie jest przekierowywany
z niesprawnego backendu — nie ma mapy przełączania awaryjnego (failover) ani
polityki `onUnhealthy`; wywołanie niedostępnego backendu kończy się błędem jak
każde inne wywołanie.

→ [Multi-backend](./multi-backend.md) — routing, uwierzytelnianie dla poszczególnych backendów
oraz provider Reacta.

## Błędy {#errors}

Podklasy `TitanError` po stronie serwera docierają do klienta jako ta sama klasa —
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

→ Zobacz [Titan / Katalog błędów](../../titan/modules/errors-catalog.mdx),
aby uzyskać pełny wykaz kodów.

## Podścieżki {#subpaths}

| Podścieżka | Zawartość |
| ---------- | --------- |
| `@omnitron-dev/netron-browser` | Wszystko, w tym `AuthenticationClient`, narzędzia do przechowywania tokenów i transportu, `ConnectionManager` (`ConnectionManagerState`, `ManagedConnectionState`, `DEFAULT_CONNECTION_MANAGER_CONFIG` służące do obsługi połączeń w puli WebSocket i ich ponownego nawiązywania) oraz `calculateBackoff` |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `HttpRefusalError`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Wyłącznie `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Wyłącznie `WebSocketClient` |
| `@omnitron-dev/netron-browser/client/backend` | Wyłącznie `BackendClient` (ładuje dynamicznie tylko skonfigurowany transport przy pierwszym wywołaniu `connect()`/`invoke()`) |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient`, `createMultiBackendClient`, `MultiBackendClientEvent` (ładuje wyłącznie potrzebne transporty na żądanie) |
| `@omnitron-dev/netron-browser/middleware` | Wszystkie wbudowane mechanizmy middleware |
| `@omnitron-dev/netron-browser/packet` | Pomocnicze narzędzia formatu przesyłowego (rzadko używane bezpośrednio) |
| `@omnitron-dev/netron-browser/errors` | Odzwierciedlenie hierarchii `TitanError` |
| `@omnitron-dev/netron-browser/utils` | Parsowanie adresów URL, normalizacja nagłówków, `LRUCache`, `calculateBackoff(attempt, baseDelay?, maxDelay?)` |
| `@omnitron-dev/netron-browser/types` | Wszystkie typy publiczne (w tym `BackendAdmission`, `LeaderStatus`) |

Nie istnieją podścieżki `/core`, `/core-tasks`, `/transport` ani `/routing` — takie wpisy opisywały strukturę, której pakiet nie posiada, a import korzystający z którejkolwiek z nich nie zostanie rozwiązany. Wskazywane przez nie elementy znajdują się w głównym punkcie wejścia lub pod `/client`.
`AuthenticationClient` również znajduje się w głównym punkcie wejścia, a nie pod podścieżką `/auth`.

## Charakterystyka wydajności {#performance-characteristics}

| Operacja | Koszt |
| -------- | ----- |
| HTTP RPC w sieci LAN | 0,5–2 ms |
| WebSocket RPC po nawiązaniu połączenia | 0,1–0,5 ms |
| Ponowne połączenie WS na zimno | 100 ms – 1 s (zależy od backoffu) |
| Wywołanie z pamięci podręcznej (trafienie LRU) | ~0,01 ms (bez ruchu sieciowego) |
| Narzut middleware na wywołanie | ~0,05 ms na każde zarejestrowane middleware |
| Dostęp przez proxy | ~0,01 ms na odczyt właściwości |

Rozmiar paczki: ~20–30 kB po kompresji gzip dla głównego importu. Importy z podścieżek pozwalają dołączyć wyłącznie używany transport (sam HTTP: ~12 kB).

## Przykłady {#examples}

Pakiet zawiera gotowe do uruchomienia przykłady w katalogu `packages/netron-browser/examples/`, obejmujące:

- Podstawowe użycie HTTP
- Subskrypcje WebSocket
- Przepływ uwierzytelniania
- Routing między wieloma backendami
- Własne middleware

## Dobre praktyki {#best-practices}

- **Używaj proxy usług zamiast surowego `invoke`.** Typy są zachowywane w całym przepływie, a refaktoryzacja pozostaje bezpieczna.
- **Jeden klient na backend.** Nie twórz nowej instancji przy każdym renderowaniu — traktuj klienta jako długowieczny singleton.
- **Skonfiguruj `AuthenticationClient` jeden raz.** Synchronizacja między kartami wymaga pojedynczej instancji współdzielącej stan przez zdarzenie `storage`.
- **Buforuj idempotentne odczyty, nie zapisy.** Mutacje powinny unieważniać pamięć podręczną według tagu, a nie być buforowane.
- **Wyłącznik obwodu przed ponawianiem prób.** `RetryManager` skonfigurowany z `circuitBreaker` sprawdza wyłącznik przed każdą próbą, dzięki czemu zadziałanie wyłącznika zapobiega zasypywaniu niedziałającego backendu przez pętlę ponowień.
- **Ustaw `timeout` jawnie.** Domyślne zachowanie przeglądarkowego `fetch` w praktyce nie ma limitu czasu; zwracaj go jako `TimeoutError`, aby zapewnić spójny UX po stronie klienta.
- **Ograniczone ponowne łączenie.** `maxReconnectAttempts` zapobiega próbom łączenia w nieskończoność przez karty po trwałej awarii.

## Antywzorce {#anti-patterns}

- **Przechowywanie tokenów w plikach cookie i localStorage jednocześnie.** Wybierz jedno rozwiązanie. Konteksty cross-site działają lepiej z plikami cookie HttpOnly; aplikacje same-site lepiej współpracują z localStorage + `AuthenticationClient`.
- **Nowy klient dla każdego wywołania.** Niweczy działanie pamięci podręcznej, psuje ponowne łączenie WS i marnuje połączenia.
- **Ogólne łapanie `Error`.** Tracisz typowany `code`; zawsze sprawdzaj `instanceof TitanError`.
- **Łączenie opcji `retry` w `HttpClient` z płynnym wywołaniem `.retry(...)`.** Podwójne ponowienia zwielokrotniają obciążenie przy awariach; wybierz jedną warstwę.
- **`maxReconnectAttempts: Infinity`.** Trwale niedziałający serwer utrzymuje otwarte próby połączeń z każdej karty bez końca.

## Zobacz także {#see-also}

- [netron-react](./react.md) — hooki Reacta zbudowane na tym kliencie
- [Titan / Netron](../../titan/netron.md) — strona serwerowa
- [Titan / Katalog błędów](../../titan/modules/errors-catalog.mdx) — typowane błędy
- [Prism](../prism/index.md) — komponenty interfejsu użytkownika współpracujące z tym klientem
