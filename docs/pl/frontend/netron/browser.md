---
sidebar_position: 3
id: "pl/frontend/netron/browser"
slug: "/pl/docs/frontend/netron/browser"
title: "Klient netron-browser"
description: "Klient RPC Netron zoptymalizowany pod kątem przeglądarki — HTTP / WebSocket / obsługa wielu backendów."
locale: "pl"
canonicalId: "frontend/netron/browser"
canonicalSha256: "77feb15a449c9a08"
---

# netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` to **niezależny od frameworka
przeglądarkowy klient RPC** dla usług Titan. Oferuje podwójny transport
(HTTP + WebSocket), bezpieczne pod względem typów proxy usług, potok
middleware (uwierzytelnianie / logowanie / pomiar czasu / transformacja błędów / CSRF),
opcjonalny płynny interfejs HTTP do buforowania / ponawiania prób / circuit
breakingu, `AuthenticationClient` z synchronizacją między kartami przeglądarki
oraz pulę wielu backendów do komunikacji z więcej niż jednym serwerem Netron.

> **Działa z dowolnym frontendem.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Workers, renderery Electron — wszędzie tam,
> gdzie można użyć `import` dla modułu ES. Nie jest powiązany z Reactem.
> Hooki, providery oraz integrację z pamięcią podręczną dla Reacta znajdziesz
> w [netron-react](./react.md) — **opcjonalnej** warstwie zbudowanej
> na bazie tego pakietu.
>
> **Strona serwerowa** znajduje się w ramach Titan w pakiecie
> `@omnitron-dev/titan/netron` (ze wszystkimi czterema transportami).
> Połącz tego klienta z tamtym serwerem.

Zweryfikowano na podstawie `packages/netron-browser/src/`.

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

> Buforowanie, bardziej zaawansowane ponawianie prób oraz circuit breaking **nie**
> znajdują się w potoku wywołań — są one częścią opcjonalnego [płynnego
> interfejsu HTTP](#fluent-http-interface--caching-retry-circuit-breaking),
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

`createClient` domyślnie wybiera transport HTTP. Wybierz `'websocket'` dla
binarnego nasłuchu Netron. W obu przypadkach podaj bezwzględny adres bazowy URL.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Bezpośredni klient HTTP ponawia nieudane żądanie sieciowe tylko wtedy, gdy
klient ma włączone ponawianie prób, a dane wywołanie deklaruje `idempotent: true`.
Anulowanie lub upłynięcie terminu (deadline) kończy wywołanie. Gdy serwer
odpowie kodem HTTP `429` lub `503`, `HttpClient` parsuje nagłówki `Retry-After`
(zarówno numeryczne, jak i w formacie daty RFC-UTC) i dołącza `retryAfterMs?: number`
do rzucanego błędu `RefusalError`. Zarówno `HttpClient`, jak i `WebSocketClient`
przechwytują bieżącą rewizję sesji `AuthenticationClient` przed etapem
`PRE_REQUEST` i przerywają wywołanie z `DOMException('Session changed', 'AbortError')`,
jeśli sesja ulegnie zmianie przed transmisją. Ponowne połączenie WebSocket
otwiera nowe gniazdo; wywołania nadal oczekujące na zamkniętym gnieździe
zostają odrzucone.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Zobacz [Transporty](./transports.md), aby poznać format przesyłowy (wire format),
uzgadnianie połączenia (handshake), zdarzenia ponownego łączenia oraz polityki
ponawiania prób. Informacje o buforowaniu pojedynczych odczytów i deduplikacji
znajdziesz w sekcji [płynny interfejs HTTP](#fluent-http-interface--caching-retry-circuit-breaking).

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

Obiekt proxy to standardowe `Proxy`, które zamienia dowolny dostęp do
właściwości w wywołanie RPC względem nazwanej usługi. Nie jest wymagane
generowanie kodu — wystarczy współdzielony plik `.d.ts`.

Aby uniknąć powtarzania nazw usług w postaci ciągów znaków oraz parametrów
generycznych między serwerem a klientem, przekaż współdzielony obiekt
`ServiceDescriptor.of<T>(name, version?)` z pakietu `@omnitron-dev/netron-protocol`
bezpośrednio do `client.service(desc)` lub `client.invoke(desc, method, args)`:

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

Przydatne przy budowaniu generycznych interfejsów użytkownika, które dokonują
inspekcji usługi w czasie wykonywania.

## Potok middleware {#middleware-pipeline}

Middleware wykonuje się wokół każdego wywołania w trzech etapach:

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

Każde middleware posiada właściwość `priority` — mniejsza wartość oznacza
wcześniejsze wykonanie w obrębie danego etapu.

### Wbudowane middleware {#built-in-middleware}

Wszystkie wbudowane middleware są **funkcjami fabrykującymi** (`create*`):

| Middleware | Etap | Przeznaczenie |
| ---------- | ---- | ------------- |
| `createAuthMiddleware` | pre | Dołącza nagłówek `Authorization: Bearer ...` z dostawcy tokenów |
| `createLoggingMiddleware` | pre + post + error | Strukturalne logowanie żądań i odpowiedzi |
| `createTimingMiddleware` | pre + post | Metryki czasu trwania pojedynczych wywołań |
| `createErrorTransformMiddleware` | error | Normalizuje błędy transportu do spójnej postaci |
| `createCsrfMiddleware` | pre | Dołącza nagłówek CSRF typu double-submit (tryb ciasteczkowy) |

> Nie ma **żadnego** middleware do ponawiania prób, buforowania ani circuit
> breakera. Ponawianie prób jest opcją `HttpClient`, natomiast buforowanie
> i circuit breaking działają w [płynnym interfejsie
> HTTP](#fluent-http-interface--caching-retry-circuit-breaking).
> Zobacz [Middleware → Czego nie ma w middleware](./middleware.md#not-middleware).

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
zarejestruj ją przez `http.use(fn, config?, stage?)` (lub `ws.use(...)`):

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

Zobacz [Middleware](./middleware.md), aby zapoznać się z pełną strukturą
kontekstu, etapami oraz zasadami rejestracji.

## Płynny interfejs HTTP — buforowanie, ponawianie, circuit breaking {#fluent-http-interface--caching-retry-circuit-breaking}

Dla wywołań po transporcie HTTP możesz opcjonalnie skorzystać z **płynnego
interfejsu (fluent interface)**, który dodaje buforowanie per wywołanie,
ponawianie prób, deduplikację, limity czasu i wiele innych funkcji — bez
ingerencji w potok middleware. Dostęp do niego uzyskuje się przez metodę
peera HTTP `queryFluentInterface<T>(...)` (tylko transport HTTP; niedostępne
przez WebSocket):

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

Każda metoda łańcuchowa (`.cache()`, `.retry()`, `.timeout()`, `.priority()`,
`.dedupe()`, `.transform()`, `.fallback()`, …) zwraca konfigurowalne proxy;
uzyskaj dostęp do metody przez `.api` (lub wywołaj ją bezpośrednio na proxy),
aby wykonać żądanie. Konfiguracja dotyczy tego jednego konkretnego wywołania.

> Prymitywy płynnego interfejsu (`FluentInterface`, `HttpCacheManager`,
> `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`, `CacheOptions`,
> `RetryOptions`) są reeksportowane z głównego punktu wejścia pakietu i
> współdzielone z `@omnitron-dev/netron-http-core`.

### Buforowanie {#caching}

Buforowanie zapewnia należący do płynnego interfejsu `HttpCacheManager`,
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

Do peera można podpiąć współdzielony `HttpCacheManager`, dzięki czemu każdy
utworzony przez niego płynny interfejs będzie korzystać z tej samej pamięci
podręcznej oraz statystyk — a także umożliwi unieważnianie po **tagu**
(wariant tablicowy funkcji `invalidate()` dopasowuje tagi, a nie klucze):

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Uwaga:** Opcje `http.caching` / `http.cacheTTL` w `createClient` są
> obecnie nieaktywne — podstawowy `HttpClient` nie buforuje odpowiedzi.
> Do buforowania odpowiedzi użyj płynnego interfejsu (lub pamięci podręcznej
> zapytań w netron-react — zobacz [Buforowanie](./caching.md)).

`LRUCache` (z `@omnitron-dev/netron-browser/utils`) to narzędzie pamięci
podręcznej ogólnego przeznaczenia o ograniczonym rozmiarze — nie jest to
middleware do buforowania żądań.

### Ponawianie prób i circuit breaking {#retry--circuit-breaking}

Płynna metoda `.retry(...)` przyjmuje obiekt `RetryOptions` (domyślna funkcja
`shouldRetry` wymaga `idempotent: true` dla HTTP `429`, jak również dla `408`,
`5xx`, resetów połączenia oraz przekroczeń limitu czasu; jedynie błędy sprzed
nawiązania połączenia, takie jak `ECONNREFUSED`/`ENOTFOUND`, są ponawiane bez
`idempotent: true`, a `TitanError.responseStatus` ma pierwszeństwo przed
zdekodowanymi kodami). `RetryManager` respektuje serwerowe okna `retryAfterMs` /
`details.retryAfter` (zwracając błąd natychmiast, jeśli wymagany czas oczekiwania
przekracza `maxDelay` lub `2_147_483_647` ms), używa kroczącego okna znaczników
czasu z pojedynczą sondą w stanie półotwartym (half-open) do obsługi circuit
breakingu oraz izoluje wyjątki obserwatorów, tak aby błędy w listenerach nigdy
nie spowodowały ponownego wykonania zatwierdzonego już wywołania:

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

Circuit breaking konfiguruje się w `RetryManager` poprzez `CircuitBreakerOptions`
i przypina do peera:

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

Gdy obwód jest otwarty, wywołania kończą się natychmiastowym błędem `TitanError`
(`code: ErrorCode.SERVICE_UNAVAILABLE`, komunikat `"Circuit breaker is open"`)
aż do upłynięcia czasu wyciszenia (cooldown); po tym czasie uruchamiana jest
jedna próba testowa, a jej sukces zamyka obwód. Nie istnieje osobna klasa
`CircuitOpenError` — sprawdzaj `e.code === ErrorCode.SERVICE_UNAVAILABLE`.

## Uwierzytelnianie {#authentication}

Właściwą klasą jest **`AuthenticationClient`** (z `@omnitron-dev/netron-browser`)
— nie ma klasy `AuthManager`. Utwórz jej instancję, podepnij ją do klienta
transportu, a następnie steruj nią metodami `setAuth()` / `clearAuth()` / `logout()`:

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

Możliwości `AuthenticationClient`:

- **Przechowywanie tokenów** — `LocalTokenStorage` / `SessionTokenStorage`
  / `MemoryTokenStorage` (domyślne) / `NoopTokenStorage` (tryb ciasteczkowy).
- **Automatyczne odświeżanie i izolacja sesji** — planuje odświeżenie przed
  wygaśnięciem tokenu poprzez `refreshConfig`; metoda `refreshToken()` łączy
  równoległe wywołania dla tego samego tokenu odświeżającego i przerywa
  zastąpione odświeżania przy zmianie sesji (`getSessionRevision()`).
- **Obserwowanie zakresu (scope watching)** — `watchAuthScope(auth, onChange)`
  powiadamia właścicieli pamięci podręcznej o zmianie efektywnej tożsamości
  lub uprawnień, ignorując rutynowe odświeżenia w tym samym zakresie.
- **Synchronizacja między kartami** — zalogowanie lub wylogowanie w jednej
  karcie propaguje się do wszystkich otwartych kart (poprzez zdarzenie `storage`).
- **Limit czasu bezczynności** — automatyczne wywołanie `clearAuth()` po N ms
  braku aktywności (`inactivityConfig`).
- **Zdarzenia** — `auth.on('authenticated' | 'token-refreshed' |
  'unauthenticated' | 'error' | 'inactivity', cb)`.

Bieżący token odczytasz synchronicznie za pomocą `auth.getToken()`
(`string | undefined`), a status sprawdzisz przez `auth.isAuthenticated()`.
Pełną dokumentację — mechanizmy przechowywania, transporty tokenów oraz tryb
ciasteczkowy — znajdziesz w sekcji [Uwierzytelnianie](./auth.md).

## Klient wielobackendowy {#multi-backend-client}

Gdy aplikacja komunikuje się z wieloma serwerami Netron — np. jednym do
tożsamości, drugim do mediów, a trzecim do analityki — opakuj każdy z nich
w `BackendClient` i połącz je w pulę:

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

Wzorzec w postaci ciągu znaków dopasowuje prefiks, a nie wyrażenie typu glob;
do bardziej złożonych reguł służy `RegExp`. Wywołanie niepasujące do żadnej
reguły trafia do `defaultBackend` zamiast rzucać błąd. `MultiBackendClient`
oraz `BackendPool` udostępniają również metody `getQueryScopeRevision()`
i `onQueryScopeChange(listener)` — automatycznie obserwują skonfigurowane
instancje `AuthenticationClient` za pomocą `watchAuthScope` i zwiększają
rewizję przy aktualizacji lub usunięciu backendów.

### Kontrole stanu (health checks) {#health-checks}

Opcje `enableHealthChecks` (domyślnie wyłączona) oraz `healthCheckInterval`
(30 s) sprawiają, że pula cyklicznie odpytuje swoje backendy. Nic nie
przekierowuje ruchu z dala od niesprawnego backendu — nie ma mapy przełączania
awaryjnego (failover) ani polityki `onUnhealthy`; wywołanie niedziałającego
backendu kończy się błędem jak każde inne wywołanie.

→ Zobacz [Klient wielobackendowy](./multi-backend.md), aby poznać zasady
routingu, uwierzytelnianie per backend oraz provider dla Reacta.

## Błędy {#errors}

Podklasy `TitanError` po stronie serwera docierają do klienta jako ta sama
klasa — format przesyłowy (wire format) zachowuje nazwę konstruktora oraz `code`:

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

→ Pełny katalog kodów błędów znajdziesz w [Titan / Katalog błędów](../../titan/modules/errors-catalog.mdx).

## Podścieżki importu {#subpaths}

| Podścieżka | Zawartość |
| ---------- | --------- |
| `@omnitron-dev/netron-browser` | Wszystko, w tym `AuthenticationClient`, pomocniki przechowywania i transportu tokenów, `ConnectionManager` (`ConnectionManagerState`, `ManagedConnectionState`, `DEFAULT_CONNECTION_MANAGER_CONFIG` do obsługi puli połączeń WebSocket oraz ich ponownego nawiązywania), a także `calculateBackoff` |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Sam `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Sam `WebSocketClient` |
| `@omnitron-dev/netron-browser/client/backend` | Sam `BackendClient` (dynamicznie ładuje wyłącznie skonfigurowany transport przy pierwszym `connect()`/`invoke()`) |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient`, `createMultiBackendClient`, `MultiBackendClientEvent` (ładuje wyłącznie potrzebne transporty na żądanie) |
| `@omnitron-dev/netron-browser/middleware` | Wszystkie wbudowane middleware |
| `@omnitron-dev/netron-browser/packet` | Pomocniki formatu przesyłowego (rzadko używane bezpośrednio) |
| `@omnitron-dev/netron-browser/errors` | Odzwierciedlenie hierarchii `TitanError` |
| `@omnitron-dev/netron-browser/utils` | Parsowanie URL, normalizacja nagłówków, `LRUCache`, `calculateBackoff(attempt, baseDelay?, maxDelay?)` |
| `@omnitron-dev/netron-browser/types` | Wszystkie typy publiczne |

Nie ma podścieżek `/core`, `/core-tasks`, `/transport` ani `/routing` — wiersze
te opisywały strukturę, której pakiet nie posiada, i import korzystający z
którąkolwiek z nich nie zostanie rozwiązany. Wszystko, do czego się odnosiły,
znajduje się w głównym punkcie wejścia lub pod `/client`. Podobnie
`AuthenticationClient` jest dostępny w głównym punkcie wejścia, a nie pod
podścieżką `/auth`.

## Charakterystyka wydajności {#performance-characteristics}

| Operacja | Koszt |
| -------- | ----- |
| HTTP RPC w sieci LAN | 0,5–2 ms |
| WebSocket RPC po nawiązaniu połączenia | 0,1–0,5 ms |
| Ponowne połączenie WS od zera | 100 ms – 1 s (zależnie od strategii backoff) |
| Wywołanie z pamięci podręcznej (trafienie LRU) | ~0,01 ms (bez ruchu sieciowego) |
| Narzut middleware na wywołanie | ~0,05 ms na każdy zarejestrowany middleware |
| Dostęp przez proxy | ~0,01 ms na odczyt właściwości |

Rozmiar paczki (bundle): ~20–30 kB po kompresji gzip dla importu głównego. Importy podścieżek
mogą dostarczać wyłącznie używany transport (samo HTTP: ~12 kB).

## Przykłady {#examples}

Pakiet zawiera gotowe do uruchomienia przykłady w katalogu
`packages/netron-browser/examples/`, obejmujące:

- Podstawowe użycie HTTP
- Subskrypcje WebSocket
- Przepływ uwierzytelniania
- Routing między wieloma backendami
- Własne middleware

## Dobre praktyki {#best-practices}

- **Używaj proxy usług, a nie surowego `invoke`.** Typy są automatycznie
  przekazywane, dzięki czemu refaktoryzacja pozostaje bezpieczna.
- **Jeden klient na backend.** Nie twórz klienta ponownie przy każdym renderowaniu —
  traktuj go jako trwały singleton.
- **Podłącz `AuthenticationClient` raz.** Synchronizacja między kartami wymaga
  pojedynczej instancji do współdzielenia stanu przez zdarzenie `storage`.
- **Buforuj idempotentne odczyty, nie zapisy.** Mutacje powinny
  unieważniać wpisy po tagach, a nie trafiać do pamięci podręcznej.
- **Wyłącznik automatyczny (circuit breaker) przed ponowieniem.** `RetryManager` skonfigurowany
  z `circuitBreaker` sprawdza stan wyłącznika przed każdą próbą,
  więc otwarty wyłącznik zapobiega zalewaniu niedziałającego backendu przez pętlę ponowień.
- **Jawnie ustawiaj `timeout`.** Domyślne ustawienia `fetch` w przeglądarce
  praktycznie nie mają limitu czasu; zwracaj błąd jako `TimeoutError`, aby zapewnić czysty
  UX po stronie klienta.
- **Ogranicz liczbę ponownych połączeń.** `maxReconnectAttempts` zapobiega
  nieskończonym próbom łączenia z kart przeglądarki po trwałej awarii.

## Antywzorce {#anti-patterns}

- **Przechowywanie tokenów jednocześnie w ciasteczkach i localStorage.** Wybierz jedną metodę.
  Konteksty cross-site lepiej działają z ciasteczkami HttpOnly; aplikacje same-site
  lepiej współpracują z localStorage + `AuthenticationClient`.
- **Tworzenie nowego klienta przy każdym wywołaniu.** Niweczy działanie cache, psuje ponowne
  łączenie WS i marnuje połączenia.
- **Ogólne przechwytywanie `Error`.** Tracisz wtedy typowane pole `code`;
  zawsze sprawdzaj `instanceof TitanError`.
- **Łączenie opcji `retry` w `HttpClient` z płynnym wywołaniem `.retry(...)`.**
  Podwójne ponowienia potęgują obciążenie podczas awarii; wybierz jedną warstwę.
- **`maxReconnectAttempts: Infinity`.** Naprawdę martwy serwer
  utrzymuje wtedy otwarte próby połączeń z każdej karty w nieskończoność.

## Zobacz także {#see-also}

- [netron-react](./react.md) — hooki Reacta zbudowane na bazie tego klienta
- [Titan / Netron](../../titan/netron.md) — strona serwerowa
- [Titan / Katalog błędów](../../titan/modules/errors-catalog.mdx) — typowane błędy
- [Prism](../prism/index.md) — komponenty UI współpracujące z tym klientem
