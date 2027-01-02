---
sidebar_position: 3
id: "pl/frontend/netron/browser"
slug: "/pl/docs/frontend/netron/browser"
title: "netron-browser — klient przeglądarkowy"
description: "Klient RPC Netron zoptymalizowany pod kątem przeglądarki — HTTP / WebSocket / obsługa wielu backendów."
locale: "pl"
canonicalId: "frontend/netron/browser"
canonicalSha256: "433ff43a3a30ae14"
---

# netron-browser — klient przeglądarkowy {#netron-browser}

`@omnitron-dev/netron-browser` jest **niezależnym od frameworka
przeglądarkowym klientem RPC** dla usług Titan. Oferuje podwójny transport
(HTTP + WebSocket), bezpieczne typowo proxy usług, potok middleware
(uwierzytelnianie / logowanie / pomiar czasu / transformacja błędów / CSRF),
opcjonalny płynny interfejs HTTP do buforowania, ponawiania prób i obsługi
wyłącznika automatycznego, klasę `AuthenticationClient` z synchronizacją między
kartami oraz pulę wielu backendów do komunikacji z więcej niż jednym serwerem
Netron.

> **Działa z każdym frontendem.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Workers, procesy renderujące Electron —
> wszędzie tam, gdzie możesz użyć `import` dla modułu ES. Brak powiązania z Reactem.
> Hooki, dostawców i integrację pamięci podręcznej dla Reacta opisuje
> [netron-react](./react.md) — **opcjonalna** warstwa nałożona na
> ten pakiet.
>
> **Strona serwerowa** znajduje się w ramach Titan pod adresem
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

> Buforowanie, bardziej zaawansowane ponawianie prób oraz wyłącznik automatyczny **nie** znajdują się
> w potoku wywołań — działają w ramach opcjonalnego [płynnego interfejsu
> HTTP](#fluent-http-interface--caching-retry-circuit-breaking)
> dostępnego przez `peer.queryFluentInterface(...)`.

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

Bezpośredni klient HTTP ponawia próbę po błędzie sieciowym tylko wtedy, gdy klient ma włączone
ponawianie prób, a dane wywołanie deklaruje `idempotent: true`. Anulowanie i upłynięcie terminu (deadline)
przerywają wywołanie. Gdy serwer odpowie kodem HTTP `429` lub `503`, `HttpClient` akceptuje
nieskorelowane odmowy bramy (`{ success: false, error: { code, message, details? } }`
bez pól `id`/`data`/`result`), parsuje nagłówki `Retry-After` w formacie liczbowym lub daty RFC-UTC
oraz dołącza `retryAfterMs?: number` do rzucanego błędu `HttpRefusalError`
(nieustawione, gdy nagłówek `Retry-After` jest nieobecny lub nieprawidłowo sformatowany); mieszane koperty RPC
(na przykład płaskie `error: true` z Titan połączone z `id`, `success`, `data` lub
`result`) są odrzucane z błędem `InvalidResponseError`. Zarówno `HttpClient`, jak i
`WebSocketClient` przechwytują bieżącą rewizję sesji `AuthenticationClient`
przed etapem `PRE_REQUEST` i przerywają żądanie wyjątkiem `DOMException('Session changed', 'AbortError')`,
jeśli sesja zmieni się przed transmisją. Ponowne połączenie WebSocket otwiera nowe
połączenie; wywołania wciąż oczekujące na zamkniętym gnieździe są odrzucane.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Zobacz [Transporty](./transports.md), aby poznać format przesyłu, uzgadnianie połączenia, zdarzenia ponownego łączenia
oraz polityki ponawiania prób. Buforowanie i deduplikację dla pojedynczych odczytów opisano w sekcji
[płynny interfejs HTTP](#fluent-http-interface--caching-retry-circuit-breaking).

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

Proxy jest obiektem `Proxy`, który zamienia dowolny dostęp do właściwości w
wywołanie RPC `invoke(...)` zwracające obiekt `Promise` dla nazwanej usługi
(nie zwraca `AsyncIterable` — do subskrypcji wypychanych przez serwer po
WebSocket użyj `WebSocketClient.runTask(CORE_TASK_SUBSCRIBE, ...)`,
`WebSocketPeer` lub `useSubscription` z pakietu `@omnitron-dev/netron-react`). Nie jest
wymagane generowanie kodu — wystarczy współdzielony plik `.d.ts`.

Aby uniknąć powtarzania tekstowych nazw usług i typów generycznych po stronie serwera i klienta,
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
// desc.name, desc.version, desc.methods
```

Przydatne do budowania generycznych interfejsów UI, które dokonują inspekcji usługi w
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

Każde middleware ma parametr `priority` — niższa wartość uruchamia się jako pierwsza w ramach
danego etapu.

### Wbudowane middleware {#built-in-middleware}

Wszystkie wbudowane middleware to **funkcje fabrykujące** (`create*`):

| Middleware | Etap | Przeznaczenie |
| ---------- | ---- | ------------- |
| `createAuthMiddleware` | pre | Dołączanie nagłówka `Authorization: Bearer ...` od dostawcy tokenów |
| `createLoggingMiddleware` | pre + post + error | Strukturalne logowanie żądań i odpowiedzi |
| `createTimingMiddleware` | pre + post | Metryki czasu trwania poszczególnych wywołań |
| `createErrorTransformMiddleware` | error | Normalizacja błędów transportowych do spójnego kształtu |
| `createCsrfMiddleware` | pre | Dołączanie nagłówka CSRF double-submit (tryb cookie) |

> **Nie ma** middleware odpowiedzialnego za ponawianie prób, buforowanie ani wyłącznik automatyczny.
> Ponawianie prób jest opcją `HttpClient`, natomiast buforowanie i wyłącznik automatyczny
> znajdują się w [płynnym interfejsie
> HTTP](#fluent-http-interface--caching-retry-circuit-breaking).
> Zobacz [Middleware → Czym nie jest middleware](./middleware.md#not-middleware).

> `createClient(...)` zwraca obiekt `NetronClient`, który **nie** udostępnia metody `.use()`.
> Rejestruj middleware bezpośrednio na instancji `HttpClient` lub `WebSocketClient`.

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

Pełny kształt kontekstu, etapy oraz zasady rejestracji opisano w dokumencie [Middleware](./middleware.md).

## Płynny interfejs HTTP — buforowanie, ponawianie prób, wyłącznik automatyczny {#fluent-http-interface--caching-retry-circuit-breaking}

Dla wywołań przez transport HTTP możesz zdecydować się na **płynny interfejs**
(fluent interface), który dodaje buforowanie, ponawianie prób, deduplikację, limit czasu i inne funkcje
na poziomie pojedynczego wywołania — bez ingerencji w potok middleware. Dostęp do niego
uzyskuje się przez metodę `queryFluentInterface<T>(...)` obiektu peer HTTP (tylko transport HTTP;
niedostępne przez WebSocket):

```typescript
import { HttpRemotePeer } from '@omnitron-dev/netron-browser';

// `peer` is the HttpRemotePeer for an HTTP connection.
const users = await peer.queryFluentInterface<UserService>('users@1.0.0');

// Chainable per-call configuration, then invoke the method directly on the proxy:
const user = await users
  .cache(60_000)              // cache for 60s (number → { maxAge })
  .retry({ attempts: 5 })     // fluent RetryOptions
  .timeout(3_000)
  .findById('u_42');
```

Każda metoda łańcuchowa (`.cache()`, `.retry()`, `.timeout()`,
`.priority()`, `.dedupe()`, `.transform()`, `.fallback()`, …)
zwraca `ConfigurableProxy`; wywołaj metodę usługi bezpośrednio na
zwróconym proxy, aby wykonać żądanie (nie dopisuj `.api` po
wywołaniach łańcuchowych — `.api` istnieje wyłącznie w `FluentInterface` dla
wywołań bez konfiguracji; w ścisłym TypeScript zawęź skonfigurowane
proxy lub użyj `QueryBuilder`). Konfiguracja dotyczy tego jednego
wywołania.

> Prymitywy płynnego interfejsu (`FluentInterface`, `HttpCacheManager`,
> `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`,
> `CacheOptions`, `RetryOptions`) są reeksportowane z głównego punktu wejścia
> pakietu i współdzielone z `@omnitron-dev/netron-http-core`.

### Buforowanie {#caching}

Buforowanie zapewnia klasa `HttpCacheManager` płynnego interfejsu,
a nie middleware. Skonfiguruj je dla pojedynczego wywołania za pomocą `.cache(...)`:

```typescript
// CacheOptions:
//   { maxAge, staleWhileRevalidate?, tags?, cacheOnError?, key? }
const user = await users
  .cache({
    maxAge:               60_000,
    staleWhileRevalidate: 10_000,        // serve stale up to 10s while refreshing
    tags:                 ['user:u_42', 'tier:pro'],
  })
  .findById('u_42');

// Invalidate by cache-key pattern (string = exact/prefix, or a RegExp):
users.invalidate('user:u_42*');
users.clearCache();
```

Współdzieloną instancję `HttpCacheManager` można podpiąć do obiektu peer, dzięki czemu każdy
tworzony przez niego płynny interfejs korzysta z tej samej pamięci podręcznej i statystyk — a także
umożliwia unieważnianie według **tagu** (tablicowa forma metody `invalidate()`
dopasowuje tagi, a nie klucze):

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Uwaga:** `NetronClientOptions.http` (`createClient`) nie ma wbudowanych
> opcji buforowania (jedynie `{ redirect?, retry?, maxRetries? }`); wyłącznie wielobackendowe
> `HttpBackendOptions` zachowuje nieaktywne, starsze pola `caching`/`cacheTTL`/`batching`.
> Do buforowania odpowiedzi używaj płynnego interfejsu (`HttpCacheManager`) lub pamięci podręcznej zapytań z `netron-react`
> (zobacz [Buforowanie](./caching.md)).

`LRUCache` (z `@omnitron-dev/netron-browser/utils`) to
uniwersalne narzędzie ograniczonej pamięci podręcznej — nie jest to middleware
buforujące żądania.

### Ponawianie prób i wyłącznik automatyczny {#retry--circuit-breaking}

Metoda `.retry(...)` płynnego interfejsu przyjmuje obiekt `RetryOptions` (domyślna funkcja `shouldRetry`
wymaga `idempotent: true` dla HTTP `429`, a także `408`, `5xx`, resetów połączeń i
przekroczeń limitu czasu; wyłącznie błędy przed nawiązaniem połączenia, takie jak `ECONNREFUSED`/`ENOTFOUND`, są ponawiane
bez `idempotent: true`, a pole `TitanError.responseStatus` ma pierwszeństwo
przed zdekodowanymi kodami). `RetryManager` respektuje okna `retryAfterMs` /
`details.retryAfter` zwracane przez serwer (kończąc wywołanie natychmiastowym błędem, jeśli wymagany czas oczekiwania przekracza
`maxDelay` lub `2_147_483_647` ms), stosuje ruchome okno znaczników czasu z
pojedynczym próbkowaniem w stanie half-open dla wyłącznika automatycznego oraz izoluje wyjątki obserwatorów,
dzięki czemu błędy listenerów nigdy nie powodują ponownego wysłania zatwierdzonego wywołania:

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
  .findById('u_42');
```

Wyłącznik automatyczny (circuit breaker) konfiguruje się w instancji `RetryManager` za pomocą
`CircuitBreakerOptions` i podpina do obiektu peer:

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

Gdy wyłącznik jest otwarty, wywołania kończą się natychmiastowym błędem `TitanError`
(`code: ErrorCode.SERVICE_UNAVAILABLE`, komunikat
`"Circuit breaker is open"`) do czasu upłynięcia okresu wyciszenia; po
tym okresie wyłącznik przechodzi w stan `half-open` i zamyka się po
`successThreshold` kolejnych udanych wywołaniach próbnych (domyślnie `3`). Nie istnieje
klasa `CircuitOpenError` — sprawdzaj warunek `e.code ===
ErrorCode.SERVICE_UNAVAILABLE`.

## Uwierzytelnianie {#authentication}

Właściwą klasą jest **`AuthenticationClient`** (z
`@omnitron-dev/netron-browser`) — nie istnieje klasa `AuthManager`.
Utwórz jej instancję, podepnij ją do klienta transportu, a następnie steruj
nią za pomocą metod `setAuth()` / `clearAuth()` / `logout()`:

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

Funkcje klasy `AuthenticationClient`:

- **Przechowywanie tokenów** — `LocalTokenStorage` / `SessionTokenStorage`
  / `MemoryTokenStorage` (domyślne) / `NoopTokenStorage` (tryb
  cookie).
- **Automatyczne odświeżanie i izolacja sesji** — planuje odświeżenie przed wygaśnięciem poprzez
  `refreshConfig`; `refreshToken()` scala wywołania przypadające na ten sam token odświeżania i przerywa
  zastąpione odświeżenia, gdy zmieni się sesja (`getSessionRevision()`).
- **Obserwowanie zakresu** — `watchAuthScope(auth, onChange)` powiadamia właścicieli pamięci podręcznej
  o zmianie efektywnej tożsamości lub uprawnień, ignorując rutynowe odświeżenia
  w tym samym zakresie.
- **Synchronizacja między kartami** — zalogowanie lub wylogowanie w jednej karcie propaguje się
  do wszystkich otwartych kart (poprzez zdarzenie `storage`).
- **Limit czasu bezczynności** — automatyczne wywołanie `clearAuth()` po N ms braku
  aktywności (`inactivityConfig`).
- **Zdarzenia** — `auth.on('authenticated' | 'token-refreshed' |
  'unauthenticated' | 'error' | 'inactivity', cb)`.

Odczytaj bieżący token metodą `auth.getToken()` (synchroniczna, zwraca
`string | undefined`) i sprawdź status za pomocą
`auth.isAuthenticated()`. Pełną dokumentację referencyjną — backendy przechowywania,
transporty tokenów, tryb cookie — znajdziesz w dokumencie
[Uwierzytelnianie](./auth.md).

## Klient wielobackendowy {#multi-backend-client}

Gdy aplikacja komunikuje się z wieloma serwerami Netron — na przykład jednym do obsługi
tożsamości, drugim do mediów i trzecim do analityki — opakuj każdy z nich w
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

Wzorzec tekstowy (string) dopasowuje prefiksowo, a nie jako glob; wyrażenie `RegExp`
obsługuje bardziej złożone przypadki. Wywołanie niepasujące do żadnej reguły trafia do
`defaultBackend`, zamiast rzucać wyjątek. `MultiBackendClient` i `BackendPool`
udostępniają również metody `getQueryScopeRevision()` oraz `onQueryScopeChange(listener)` —
automatycznie obserwują one skonfigurowane instancje `AuthenticationClient` poprzez
`watchAuthScope` i zwiększają numer rewizji po aktualizacji lub
usunięciu backendów. Aby wstrzymać nowe wywołania kierowane do jednego nazwanego backendu, pozwalając jednocześnie na dokończenie wywołań będących w toku
(nigdy nie przekierowując ich do innego backendu), ustaw `draining: true` w jego konfiguracji
lub wywołaj `client.setBackendDraining(name, true)` i sprawdzaj stan za pomocą
`client.getBackendStatus(name)` (`BackendAdmission`: `{ draining, inFlight }`):
nowe wywołania (w tym utrzymywane proxy usług) są natychmiast odrzucane kodem `503`
`SERVICE_UNAVAILABLE` (`details: { draining: true }`) i zatrzymują ponowne próby uwierzytelniania lub sieciowe po stronie HTTP.

### Kontrole stanu (health checks) {#health-checks}

Opcje `enableHealthChecks` (domyślnie wyłączona) oraz `healthCheckInterval`
(30s) sprawiają, że pula odpytuje swoje backendy. Nic nie przekierowuje ruchu z dala
od niesprawnego backendu — nie ma mapy przełączania awaryjnego (failover) ani
polityki `onUnhealthy`; wywołanie skierowane do niedziałającego backendu kończy się błędem jak
każde inne wywołanie.

→ [Obsługa wielu backendów](./multi-backend.md) — routing, uwierzytelnianie dla poszczególnych
backendów oraz dostawca dla Reacta.

## Błędy {#errors}

Kształt błędów zależy od używanej warstwy transportowej:

- **Domyślny `HttpClient`** (`createClient({ transport: 'http' })`, `NetronReactClient({ transport: 'http' })` oraz HTTP `MultiBackendClient`) w przypadku odrzuceń po stronie serwera rzuca zwykły `Error` otypowany jako interfejs `HttpRefusalError` (`{ status?, code?, details?, retryAfterMs? }`, eksportowany wyłącznie jako typ — nie jest to klasa w czasie wykonywania), a przy przekroczeniach limitu czasu po stronie klienta i błędach sieciowych rzuca zwykły `Error` z `code: 'TIMEOUT'` lub `code: 'NETWORK_ERROR'`. W przypadku HTTP RPC pole `code` jest albo łańcuchem ze statusem HTTP (`'404'`, `'401'`), albo biznesowym kodem `details.errorCode`.
- **Binarny `WebSocketClient`** oraz niskopoziomowe, płynne API **`HttpRemotePeer` / `HttpConnection`** odtwarzają instancje `TitanError` (z numerycznym `ErrorCode`) i rzucają `NetworkError` / `TimeoutError`.

Użyj `errorStatus(e)` z `@omnitron-dev/netron-browser/middleware` (lub sprawdź `(e as HttpRefusalError).status` obok `e instanceof TitanError`), aby kod działał poprawnie zarówno dla transportu HTTP, jak i WebSocket:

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

→ Zobacz [Obsługa błędów](./errors.md) oraz [Titan / Katalog błędów](../../titan/modules/errors-catalog.mdx),
aby zapoznać się z pełną dokumentacją kodów.

## Podścieżki {#subpaths}

| Podścieżka | Zawartość |
| ---------- | --------- |
| `@omnitron-dev/netron-browser` | Wszystko, w tym `AuthenticationClient`, przechowywanie tokenów + funkcje pomocnicze transportu, `ConnectionManager` (`ConnectionManagerState`, `ManagedConnectionState`, `DEFAULT_CONNECTION_MANAGER_CONFIG` do obsługi pulowanych połączeń WebSocket, ich czasu trwania oraz ponownego nawiązywania), `LeaderStatus` oraz `calculateBackoff` |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `HttpRefusalError`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Sam `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Sam `WebSocketClient` |
| `@omnitron-dev/netron-browser/client/backend` | Sam `BackendClient` (ładuje dynamicznie tylko skonfigurowany transport przy pierwszym `connect()`/`invoke()`) |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient`, `createMultiBackendClient`, `MultiBackendClientEvent` (ładuje wyłącznie potrzebne transporty na żądanie) |
| `@omnitron-dev/netron-browser/middleware` | Wszystkie wbudowane middleware |
| `@omnitron-dev/netron-browser/packet` | Funkcje pomocnicze formatu transmisji (rzadko używane bezpośrednio) |
| `@omnitron-dev/netron-browser/errors` | Odzwierciedlenie hierarchii `TitanError` |
| `@omnitron-dev/netron-browser/utils` | Parsowanie adresów URL, normalizacja nagłówków, `LRUCache`, `calculateBackoff(attempt, baseDelay?, maxDelay?)` |
| `@omnitron-dev/netron-browser/types` | Wszystkie typy publiczne (w tym `BackendAdmission`) |

Nie istnieją podścieżki `/core`, `/core-tasks`, `/transport` ani `/routing` — takie
wiersze opisywały strukturę, której pakiet nie ma, i import według którejkolwiek
z nich zakończy się błędem rozwiązywania modułu. Wskazywane elementy znajdują się w głównym punkcie wejścia lub pod `/client`.
`AuthenticationClient` również znajduje się w głównym punkcie wejścia, a nie pod podścieżką `/auth`.

## Charakterystyka wydajności {#performance-characteristics}

| Operacja | Koszt |
| -------- | ----- |
| HTTP RPC w sieci LAN | 0,5–2 ms |
| WebSocket RPC po nawiązaniu połączenia | 0,1–0,5 ms |
| Ponowne połączenie WS od zera | 100 ms – 1 s (zależy od opóźnienia backoff) |
| Wywołanie z pamięci podręcznej (trafienie LRU) | ~0,01 ms (bez ruchu sieciowego) |
| Narzut middleware na wywołanie | ~0,05 ms na każde zarejestrowane middleware |
| Dostęp przez proxy | ~0,01 ms na odczyt właściwości |

Paczka (bundle): ~20–30 kB po kompresji gzip dla importu głównego. Importy podścieżek
pozwalają dołączyć tylko używany transport (sam HTTP: ~12 kB).

## Przykłady {#examples}

`packages/netron-browser/examples/readable-stream-example.ts` demonstruje
odczyt binarnych strumieni `ReadableStream` przez WebSocket; zobacz [Transporty](./transports.md),
[Uwierzytelnianie](./auth.md), [Multi-backend](./multi-backend.md) oraz
[Middleware](./middleware.md), aby poznać gotowe rozwiązania dla HTTP, uwierzytelniania i routingu.

## Dobre praktyki {#best-practices}

- **Używaj proxy serwisów zamiast surowego `invoke`.** Typy przepływają automatycznie,
  a refaktoryzacja pozostaje bezpieczna.
- **Jeden klient na backend.** Nie twórz go od nowa przy każdym renderowaniu —
  traktuj klienta jako długowieczny singleton.
- **Skonfiguruj `AuthenticationClient` jednorazowo.** Synchronizacja między kartami wymaga
  pojedynczej instancji współdzielącej stan przez zdarzenie `storage`.
- **Buforuj idempotentne odczyty, nie zapisy.** Mutacje powinny
  unieważniać pamięć podręczną według tagów, a nie ją wypełniać.
- **Wyłącznik automatyczny (circuit breaker) przed ponowieniami.** `RetryManager` skonfigurowany
  z `circuitBreaker` sprawdza wyłącznik przed każdą próbą,
  dzięki czemu zadziałanie wyłącznika zapobiega zasypywaniu niedziałającego backendu przez pętlę ponowień.
- **Ustawiaj `timeout` jawnie.** `HttpClient` domyślnie ustawia `timeout`
  na `30_000` ms i odrzuca żądanie zwykłym `Error`
  (`code: 'TIMEOUT'`) lub `HttpRefusalError` przy odrzuceniach transportowych
  (`WebSocketClient` i `HttpRemotePeer` odtwarzają
  `TitanError` / `TimeoutError`); dostrój limity czasu dla poszczególnych punktów końcowych,
  aby zapewnić przewidywalne działanie po stronie klienta.
- **Ograniczona liczba ponownych połączeń.** `maxReconnectAttempts` zapobiega
  nieskończonemu ponawianiu połączeń przez karty po trwałej awarii.

## Antywzorce {#anti-patterns}

- **Przechowywanie tokenów zarówno w plikach cookie, jak i w localStorage.** Wybierz jedną metodę. W kontekstach
  cross-site lepiej sprawdzają się pliki cookie HttpOnly; w aplikacjach
  same-site lepiej działa localStorage + `AuthenticationClient`.
- **Nowy klient dla każdego wywołania.** Niweczy działanie pamięci podręcznej, psuje ponowne łączenie WS
  i marnuje połączenia.
- **Ogólnikowe łapanie `Error`.** Utrata typowanych kodów lub statusów HTTP
  ukrywa błędy umożliwiające reakcję; sprawdzaj `instanceof TitanError`
  (oraz `errorStatus(e)` / `HttpRefusalError` przy bezpośrednim wywoływaniu
  `HttpClient`).
- **Łączenie opcji `retry` w `HttpClient` z płynnym
  `.retry(...)`.** Podwójne ponowienia zwielokrotniają obciążenie przy awarii; wybierz jedną
  warstwę.
- **`maxReconnectAttempts: Infinity`.** Przy trwale niedostępnym serwerze
  wszystkie otwarte karty będą próbować nawiązać połączenie w nieskończoność.

## Zobacz także {#see-also}

- [netron-react](./react.md) — hooki Reacta zbudowane na tym kliencie
- [Titan / Netron](../../titan/netron.md) — strona serwerowa
- [Titan / Katalog błędów](../../titan/modules/errors-catalog.mdx) — typowane błędy
- [Prism](../prism/index.md) — komponenty UI współpracujące z tym klientem
