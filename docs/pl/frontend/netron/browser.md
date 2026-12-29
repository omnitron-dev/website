---
sidebar_position: 3
id: "pl/frontend/netron/browser"
slug: "/pl/docs/frontend/netron/browser"
title: "Klient przeglądarkowy netron-browser"
description: "Zoptymalizowany pod przeglądarki klient RPC Netron — HTTP / WebSocket / obsługa wielu backendów."
locale: "pl"
canonicalId: "frontend/netron/browser"
canonicalSha256: "dd62e7df2871113a"
---

# Klient przeglądarkowy netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` to **niezależny od frameworka
przeglądarkowy klient RPC** dla usług Titan. Oferuje podwójny transport
(HTTP + WebSocket), bezpieczne typowo proxy serwisów, potok middleware
(uwierzytelnianie / logowanie / pomiar czasu / transformacja błędów / CSRF),
opcjonalny interfejs fluent HTTP do buforowania / ponawiania prób /
circuit breakingu, klasę `AuthenticationClient` z synchronizacją między
kartami oraz pulę wielu backendów do komunikacji z więcej niż jednym
serwerem Netron.

> **Działa z dowolnym frontendem.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Workery, procesy renderujące Electrona —
> wszędzie tam, gdzie możesz wykonać `import` modułu ES. Brak powiązania
> z Reactem. Hooki, providery i integrację z pamięcią podręczną
> specyficzne dla Reacta znajdziesz w [netron-react](./react.md) —
> **opcjonalnej** warstwie nad tym pakietem.
>
> **Strona serwerowa** znajduje się w ramach Titan pod
> `@omnitron-dev/titan/netron` (ze wszystkimi czterema transportami).
> Połącz tego klienta z tym serwerem.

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

> Buforowanie, bardziej zaawansowane ponawianie prób i circuit breaking
> **nie** znajdują się w potoku wywołań — działają w opcjonalnym
> [interfejsie fluent HTTP](#fluent-http-interface--caching-retry-circuit-breaking),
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

`createClient` domyślnie wybiera transport HTTP. Wybierz `'websocket'`
dla binarnego listenera Netron. W obu przypadkach podaj bezwzględny
bazowy URL.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Bezpośredni klient HTTP ponawia próbę po błędzie sieciowym tylko wtedy,
gdy klient ma włączone ponawianie prób, a dane wywołanie deklaruje
`idempotent: true`. Anulowanie i upływ terminu (deadline) kończą
wywołanie. Gdy serwer odpowie kodem HTTP `429` lub `503`, `HttpClient`
parsuje nagłówki `Retry-After` w formacie liczbowym lub daty RFC-UTC
i dołącza `retryAfterMs?: number` do rzucanego błędu `RefusalError`.
Zarówno `HttpClient`, jak i `WebSocketClient` zapisują bieżącą rewizję
sesji `AuthenticationClient` przed etapem `PRE_REQUEST` i przerywają
wykonanie wyjątkiem `DOMException('Session changed', 'AbortError')`,
jeśli sesja ulegnie zmianie przed transmisją. Ponowne połączenie
WebSocket otwiera nowe gniazdo; wywołania nadal oczekujące na
zamkniętym połączeniu zostają odrzucone.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Zobacz [Transporty](./transports.md), aby poznać format transmisji,
handshake, zdarzenia ponownego łączenia oraz polityki ponawiania prób.
Informacje o buforowaniu pojedynczych odczytów i deduplikacji znajdziesz
w opisie [interfejsu fluent HTTP](#fluent-http-interface--caching-retry-circuit-breaking).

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

Proxy to obiekt `Proxy`, który rozwiązuje każdy dostęp do właściwości
jako wywołanie RPC wobec wskazanego serwisu. Nie wymaga generowania kodu
— wystarczy współdzielony plik `.d.ts`.

Aby uniknąć powtarzania nazw serwisów jako ciągów znaków oraz typów
generycznych między serwerem a klientem, przekaż współdzielony obiekt
`ServiceDescriptor.of<T>(name, version?)` z `@omnitron-dev/netron-protocol`
bezpośrednio do `client.service(desc)` lub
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

Przydatne przy budowaniu generycznych interfejsów UI, które dokonują
inspekcji serwisu w czasie wykonania.

## Potok middleware {#middleware-pipeline}

Middleware wykonuje się wokół każdego wywołania. Występują trzy etapy:

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

Każde middleware ma wartość `priority` — niższa wartość wykonuje się
wcześniej w ramach danego etapu.

### Wbudowane middleware {#built-in-middleware}

Wszystkie wbudowane middleware to **funkcje fabrykujące** (`create*`):

| Middleware | Etap | Przeznaczenie |
| ---------- | ---- | ------------- |
| `createAuthMiddleware` | pre | Dołącza nagłówek `Authorization: Bearer ...` z dostawcy tokenów |
| `createLoggingMiddleware` | pre + post + error | Strukturalne logowanie żądań i odpowiedzi |
| `createTimingMiddleware` | pre + post | Metryki czasu trwania dla poszczególnych wywołań |
| `createErrorTransformMiddleware` | error | Normalizuje błędy transportu do spójnego formatu |
| `createCsrfMiddleware` | pre | Dołącza nagłówek CSRF typu double-submit (tryb cookie) |

> **Nie ma** middleware odpowiedzialnego za ponawianie prób, buforowanie
> ani circuit breaker. Ponawianie prób to opcja klasy `HttpClient`,
> natomiast buforowanie i circuit breaking działają w
> [interfejsie fluent HTTP](#fluent-http-interface--caching-retry-circuit-breaking).
> Zobacz [Middleware → To nie jest middleware](./middleware.md#not-middleware).

> `createClient(...)` zwraca obiekt `NetronClient`, który **nie**
> udostępnia metody `.use()`. Rejestruj middleware bezpośrednio na
> instancji `HttpClient` lub `WebSocketClient`.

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
rejestrujesz ją za pomocą `http.use(fn, config?, stage?)` (lub
`ws.use(...)`):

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

Zobacz [Middleware](./middleware.md), aby poznać pełną strukturę
kontekstu, etapy oraz zasady rejestracji.

## Interfejs fluent HTTP — buforowanie, ponawianie prób i circuit breaking {#fluent-http-interface--caching-retry-circuit-breaking}

Dla wywołań przez transport HTTP możesz włączyć **interfejs fluent**,
który dodaje buforowanie dla pojedynczego wywołania, ponawianie prób,
deduplikację, limity czasu i inne funkcje — bez ingerencji w potok
middleware. Dostęp do niego uzyskuje się przez metodę
`queryFluentInterface<T>(...)` peera HTTP (wyłącznie dla transportu HTTP;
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

Każda metoda możliwa do łączenia w łańcuch (`.cache()`, `.retry()`,
`.timeout()`, `.priority()`, `.dedupe()`, `.transform()`, `.fallback()`, …)
zwraca konfigurowalne proxy; aby wykonać wywołanie, odwołaj się do
metody przez `.api` (lub wywołaj ją bezpośrednio na proxy).
Konfiguracja dotyczy wyłącznie tego jednego wywołania.

> Prymitywy interfejsu fluent (`FluentInterface`, `HttpCacheManager`,
> `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`,
> `CacheOptions`, `RetryOptions`) są reeksportowane z głównego punktu
> wejścia pakietu i współdzielone z `@omnitron-dev/netron-http-core`.

### Buforowanie {#caching}

Buforowanie zapewnia `HttpCacheManager` z interfejsu fluent, a nie
middleware. Konfiguruj je dla pojedynczego wywołania przez
`.cache(...)`:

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

Współdzieloną instancję `HttpCacheManager` można podpiąć do peera,
dzięki czemu każdy tworzony przez niego interfejs fluent korzysta z tej
samej pamięci podręcznej i statystyk — a ponadto możesz unieważniać wpisy
według **tagu** (postać tablicowa `invalidate()` dopasowuje tagi, a nie
klucze):

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Uwaga:** opcje `http.caching` / `http.cacheTTL` w `createClient` są
> obecnie nieaktywne — podstawowy `HttpClient` nie buforuje odpowiedzi.
> Do buforowania odpowiedzi użyj interfejsu fluent (lub pamięci podręcznej
> zapytań z netron-react — zobacz [Buforowanie](./caching.md)).

`LRUCache` (z `@omnitron-dev/netron-browser/utils`) to narzędzie ogólnego
przeznaczenia do ograniczonej pamięci podręcznej — a nie middleware
buforujące żądania.

### Ponawianie prób i circuit breaking {#retry--circuit-breaking}

Metoda `.retry(...)` w interfejsie fluent przyjmuje obiekt `RetryOptions`
(domyślne `shouldRetry` wymaga `idempotent: true` dla kodów HTTP `429`,
a także `408`, `5xx`, resetów połączenia i przekroczeń limitu czasu;
wyłącznie błędy przed nawiązaniem połączenia, takie jak
`ECONNREFUSED`/`ENOTFOUND`, są ponawiane bez `idempotent: true`, a
`TitanError.responseStatus` ma pierwszeństwo przed zdekodowanymi kodami).
`RetryManager` respektuje okna `retryAfterMs` / `details.retryAfter`
zwracane przez serwer (kończąc niepowodzeniem natychmiast, jeśli wymagany
czas oczekiwania przekracza `maxDelay` lub `2_147_483_647` ms),
wykorzystuje przesuwne okno znaczników czasu z pojedynczym próbkowaniem
w stanie half-open na potrzeby circuit breakingu oraz izoluje wyjątki
obserwatorów, dzięki czemu błędy w listenerach nigdy nie powodują
powtórzenia zatwierdzonego wywołania:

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

Circuit breaking konfiguruje się w instancji `RetryManager` za pomocą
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

Gdy wyłącznik jest otwarty, wywołania kończą się szybkim niepowodzeniem
z błędem `TitanError` (`code: ErrorCode.SERVICE_UNAVAILABLE`, komunikat
`"Circuit breaker is open"`) aż do upłynięcia czasu wyciszenia
(cooldown); po tym czasie wykonywane jest jedno wywołanie próbne, a jego
sukces zamyka wyłącznik. Nie istnieje klasa `CircuitOpenError` —
sprawdzaj `e.code === ErrorCode.SERVICE_UNAVAILABLE`.

## Uwierzytelnianie {#authentication}

Właściwą klasą jest **`AuthenticationClient`** (z
`@omnitron-dev/netron-browser`) — klasa `AuthManager` nie istnieje.
Utwórz jej instancję, podepnij ją do klienta transportowego, a następnie
steruj nią przez `setAuth()` / `clearAuth()` / `logout()`:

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

- **Przechowywanie tokenów** — `LocalTokenStorage` /
  `SessionTokenStorage` / `MemoryTokenStorage` (domyślne) /
  `NoopTokenStorage` (tryb cookie).
- **Automatyczne odświeżanie i izolacja sesji** — planuje odświeżenie
  przed wygaśnięciem poprzez `refreshConfig`; `refreshToken()` łączy
  równoległe wywołania dla tego samego tokena odświeżania i przerywa
  nieaktualne odświeżenia, gdy zmieni się sesja
  (`getSessionRevision()`).
- **Obserwowanie zakresu (scope watching)** — `watchAuthScope(auth, onChange)`
  powiadamia właścicieli pamięci podręcznej o zmianie efektywnej
  tożsamości lub uprawnień, ignorując rutynowe odświeżenia w tym samym
  zakresie.
- **Synchronizacja między kartami** — logowanie / wylogowanie w jednej
  karcie propaguje się do wszystkich otwartych kart (poprzez zdarzenie
  `storage`).
- **Limit czasu bezczynności** — automatyczne wywołanie `clearAuth()` po
  N ms braku aktywności (`inactivityConfig`).
- **Zdarzenia** — `auth.on('authenticated' | 'token-refreshed' |
  'unauthenticated' | 'error' | 'inactivity', cb)`.

Bieżący token odczytasz za pomocą `auth.getToken()` (synchronicznie,
`string | undefined`), a status sprawdzisz przez
`auth.isAuthenticated()`. Pełną dokumentację — backendy
przechowywania, transporty tokenów, tryb cookie — znajdziesz w
[Uwierzytelnianie](./auth.md).

## Klient wielobackendowy {#multi-backend-client}

Gdy aplikacja komunikuje się z wieloma serwerami Netron — np. jednym do
obsługi tożsamości, drugim do mediów i trzecim do analityki — opakuj
każdy z nich w `BackendClient` i połącz je w pulę:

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

Wzorzec w postaci ciągu znaków dopasowuje po prefiksie, a nie jako glob;
bardziej złożone dopasowania obsłuży `RegExp`. Wywołanie niepasujące do
żadnej reguły trafia do `defaultBackend`, zamiast rzucać wyjątek.
`MultiBackendClient` oraz `BackendPool` udostępniają także metody
`getQueryScopeRevision()` i `onQueryScopeChange(listener)` — automatycznie
obserwują skonfigurowane instancje `AuthenticationClient` przez
`watchAuthScope` i zwiększają numer rewizji po aktualizacji lub
usunięciu backendów.

### Kontrole kondycji (health checks) {#health-checks}

`enableHealthChecks` (domyślnie wyłączone) oraz `healthCheckInterval`
(30 s) sprawiają, że pula cyklicznie odpytuje swoje backendy. Nic nie
przekierowuje ruchu z niezdrowego backendu — nie ma mapy failover ani
polityki `onUnhealthy`; wywołanie do niedostępnego backendu kończy się
błędem tak jak każde inne wywołanie.

→ Zobacz [Obsługa wielu backendów](./multi-backend.md), aby poznać
zasady routingu, uwierzytelniania per backend oraz providera dla Reacta.

## Błędy {#errors}

Podklasy `TitanError` po stronie serwera docierają do klienta jako ta
sama klasa — format transmisji zachowuje nazwę konstruktora oraz `code`:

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
aby uzyskać pełną listę kodów.

## Podścieżki eksportu {#subpaths}

| Podścieżka | Zawartość |
| ---------- | --------- |
| `@omnitron-dev/netron-browser` | Wszystko, w tym `AuthenticationClient` oraz helpery przechowywania i transportu tokenów |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Sam `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Sam `WebSocketClient` |
| `@omnitron-dev/netron-browser/client/backend` | Sam `BackendClient` (ładuje dynamicznie tylko skonfigurowany transport przy pierwszym `connect()`/`invoke()`) |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient`, `createMultiBackendClient`, `MultiBackendClientEvent` (ładuje tylko potrzebne transporty na żądanie) |
| `@omnitron-dev/netron-browser/middleware` | Wszystkie wbudowane middleware |
| `@omnitron-dev/netron-browser/packet` | Helpery formatu transmisji (rzadko używane bezpośrednio) |
| `@omnitron-dev/netron-browser/errors` | Odzwierciedlenie hierarchii `TitanError` |
| `@omnitron-dev/netron-browser/utils` | Parsowanie URL, normalizacja nagłówków, `LRUCache` |
| `@omnitron-dev/netron-browser/types` | Wszystkie publiczne typy |

Nie istnieją podścieżki `/core`, `/core-tasks`, `/transport` ani
`/routing` — te wiersze opisywały strukturę, której pakiet nie posiada,
a import z którejkolwiek z nich nie zostanie rozwiązany. Elementy te
znajdują się w głównym punkcie wejścia lub pod `/client`. Podobnie
`AuthenticationClient` jest eksportowany z głównego punktu wejścia,
a nie spod podścieżki `/auth`.

## Charakterystyka wydajności {#performance-characteristics}

| Operacja | Koszt |
| -------- | ----- |
| HTTP RPC w sieci LAN | 0,5–2 ms |
| WebSocket RPC po nawiązaniu połączenia | 0,1–0,5 ms |
| Ponowne połączenie WS od zera | 100 ms – 1 s (zależy od backoff) |
| Wywołanie z pamięci podręcznej (trafienie LRU) | ~0,01 ms (bez ruchu sieciowego) |
| Narzut middleware na wywołanie | ~0,05 ms na zarejestrowane middleware |
| Dostęp przez proxy | ~0,01 ms na odczyt właściwości |

Rozmiar paczki: ~20–30 kB po kompresji gzip dla głównego importu. Importy podścieżek
mogą zawierać wyłącznie używany transport (samo HTTP: ~12 kB).

## Przykłady {#examples}

Pakiet zawiera gotowe do uruchomienia przykłady w katalogu
`packages/netron-browser/examples/`, obejmujące:

- Podstawowe użycie HTTP
- Subskrypcje WebSocket
- Przepływ uwierzytelniania
- Routing między wieloma backendami
- Niestandardowe middleware

## Dobre praktyki {#best-practices}

- **Używaj proxy serwisów zamiast surowego `invoke`.** Typy przepływają automatycznie,
  a refaktoryzacje pozostają bezpieczne.
- **Jeden klient na backend.** Nie twórz go na nowo przy każdym renderowaniu —
  traktuj klienta jako długowieczny singleton.
- **Skonfiguruj `AuthenticationClient` raz.** Synchronizacja między kartami wymaga
  pojedynczej instancji współdzielącej stan przez zdarzenie `storage`.
- **Cachuj idempotentne odczyty, nie zapisy.** Mutacje powinny
  unieważniać wpisy po tagach, a nie trafiać do pamięci podręcznej.
- **Circuit breaker przed ponawianiem prób.** `RetryManager` skonfigurowany
  z opcją `circuitBreaker` sprawdza bezpiecznik przed każdą próbą,
  więc wyzwolony circuit breaker zapobiega zasypywaniu niedziałającego backendu
  przez pętlę ponowień.
- **Ustaw `timeout`** jawnie. Domyślne ustawienia fetch w przeglądarce
  w praktyce nie mają limitu czasu; zwracaj `TimeoutError` dla czytelnego
  UX po stronie klienta.
- **Ograniczaj ponowne łączenie.** `maxReconnectAttempts` zapobiega próbom
  łączenia się kart w nieskończoność po trwałej awarii.

## Antywzorce {#anti-patterns}

- **Przechowywanie tokenów jednocześnie w ciasteczkach i localStorage.** Wybierz jedną opcję. Konteksty
  cross-site lepiej działają z ciasteczkami HttpOnly; aplikacje same-site
  lepiej działają z localStorage + `AuthenticationClient`.
- **Nowy klient przy każdym wywołaniu.** Niweczy działanie pamięci podręcznej, psuje ponowne łączenie WS
  i marnuje połączenia.
- **Ogólne przechwytywanie `Error`.** Tracisz typowane pole `code`;
  zawsze sprawdzaj `instanceof TitanError`.
- **Łączenie opcji `retry` w `HttpClient` z wywołaniem
  `.retry(...)`.** Podwójne ponawianie potęguje obciążenie przy awariach; wybierz jedną
  warstwę.
- **`maxReconnectAttempts: Infinity`.** Naprawdę martwy serwer
  skutkuje otwartymi połączeniami z każdej karty w nieskończoność.

## Zobacz także {#see-also}

- [netron-react](./react.md) — hooki Reacta zbudowane na bazie tego klienta
- [Titan / Netron](../../titan/netron.md) — strona serwerowa
- [Titan / Katalog błędów](../../titan/modules/errors-catalog.mdx) — typowane błędy
- [Prism](../prism/index.md) — komponenty UI współpracujące z tym klientem
