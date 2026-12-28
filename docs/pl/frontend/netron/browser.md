---
sidebar_position: 3
id: "pl/frontend/netron/browser"
slug: "/pl/docs/frontend/netron/browser"
title: "Klient przeglądarkowy netron-browser"
description: "Klient RPC Netron zoptymalizowany pod kątem przeglądarki — HTTP / WebSocket / wiele backendów."
locale: "pl"
canonicalId: "frontend/netron/browser"
canonicalSha256: "467472481e7dc56a"
---

# netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` to **niezależny od frameworka przeglądarkowy klient RPC** dla usług Titan. Oferuje podwójny transport (HTTP + WebSocket), typowane proxy usług, potok middleware (uwierzytelnianie / logowanie / pomiar czasu / transformacja błędów / CSRF), opcjonalny płynny interfejs HTTP do buforowania / ponawiania prób / circuit breakera, klienta `AuthenticationClient` z synchronizacją między kartami oraz pulę wielu backendów do komunikacji z więcej niż jednym serwerem Netron.

> **Działa z dowolnym frontendem.** Vanilla JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers, procesy renderujące Electrona — wszędzie tam, gdzie możesz użyć `import` dla modułu ES. Nie jest powiązany z Reactem. Hooki, providery i integrację z pamięcią podręczną specyficzne dla Reacta znajdziesz w [netron-react](./react.md) — **opcjonalnej** warstwie nad tym pakietem.
>
> **Strona serwerowa** znajduje się w Titanie pod `@omnitron-dev/titan/netron` (ze wszystkimi czterema transportami). Połącz tego klienta z tamtym serwerem.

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

> Buforowanie, bardziej rozbudowane ponawianie prób oraz circuit breaker **nie** znajdują się w potoku wywołań — działają w opcjonalnym [płynnym interfejsie HTTP](#fluent-http-interface--caching-retry-circuit-breaking) dostępnym przez `peer.queryFluentInterface(...)`.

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

`createClient` domyślnie wybiera HTTP. Wybierz `'websocket'` dla binarnego nasłuchiwacza Netron. W obu przypadkach podaj bezwzględny bazowy URL.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Bezpośredni klient HTTP ponawia próbę po błędzie sieciowym tylko wtedy, gdy klient ma włączone ponawianie prób, a dane wywołanie deklaruje `idempotent: true`. Anulowanie oraz upływ terminu (deadline) kończą wywołanie. Ponowne połączenie WebSocket otwiera nowe połączenie; wywołania wciąż oczekujące na zamkniętym gnieździe zostają odrzucone.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Zobacz [Transporty](./transports.md), aby poznać format transmisji, uzgadnianie połączenia (handshake), zdarzenia ponownego łączenia i polityki ponowień. Informacje o buforowaniu pojedynczych odczytów i deduplikacji znajdziesz w sekcji [płynny interfejs HTTP](#fluent-http-interface--caching-retry-circuit-breaking).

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

Proxy to obiekt `Proxy`, który zamienia każdy dostęp do właściwości na wywołanie RPC dla wskazanej usługi. Generowanie kodu nie jest wymagane — wystarczy współdzielony plik `.d.ts`.

Aby uniknąć powtarzania tekstowych nazw usług i typów generycznych między serwerem a klientem, przekaż współdzielony `ServiceDescriptor.of<T>(name, version?)` z `@omnitron-dev/netron-protocol` bezpośrednio do `client.service(desc)` lub `client.invoke(desc, method, args)`:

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

Przydatne przy budowaniu generycznych interfejsów użytkownika, które inspekcjonują usługę w czasie wykonania.

## Potok middleware {#middleware-pipeline}

Middleware wykonuje się wokół każdego wywołania. Trzy etapy:

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

Każde middleware ma swój `priority` — niższa wartość wykonuje się jako pierwsza w ramach swojego etapu.

### Wbudowane middleware {#built-in-middleware}

Wszystkie wbudowane middleware to **funkcje fabrykujące** (`create*`):

| Middleware | Etap | Przeznaczenie |
| ---------- | ---- | ------------- |
| `createAuthMiddleware` | pre | Dołącza nagłówek `Authorization: Bearer ...` od dostawcy tokenów |
| `createLoggingMiddleware` | pre + post + error | Strukturalne logowanie żądań i odpowiedzi |
| `createTimingMiddleware` | pre + post | Metryki czasu trwania pojedynczych wywołań |
| `createErrorTransformMiddleware` | error | Normalizuje błędy transportowe do spójnej postaci |
| `createCsrfMiddleware` | pre | Dołącza nagłówek CSRF typu double-submit (tryb ciasteczek) |

> Nie ma middleware do ponawiania prób, buforowania ani circuit breakera. Ponawianie prób jest opcją `HttpClient`; buforowanie i circuit breaker działają w [płynnym interfejsie HTTP](#fluent-http-interface--caching-retry-circuit-breaking). Zobacz [Middleware → Poza zakresem middleware](./middleware.md#not-middleware).

> `createClient(...)` zwraca `NetronClient`, który **nie** udostępnia metody `.use()`. Rejestruj middleware bezpośrednio na instancji `HttpClient` lub `WebSocketClient`.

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

Middleware to zwykła funkcja `(ctx, next) => Promise<void>`; zarejestruj ją za pomocą `http.use(fn, config?, stage?)` (lub `ws.use(...)`):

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

Pełny kształt kontekstu, etapy oraz zasady rejestracji znajdziesz w dokumentacji [Middleware](./middleware.md).

## Płynny interfejs HTTP — buforowanie, ponawianie prób, circuit breaker {#fluent-http-interface--caching-retry-circuit-breaking}

Dla wywołań przez transport HTTP możesz skorzystać z **płynnego interfejsu** (fluent interface), który dodaje buforowanie na poziomie wywołania, ponawianie prób, deduplikację, limity czasu (timeout) i inne funkcje — bez ingerowania w potok middleware. Dostęp do niego uzyskuje się przez `queryFluentInterface<T>(...)` na peerze HTTP (tylko transport HTTP; niedostępne przez WebSocket):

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

Każda metoda łańcuchowa (`.cache()`, `.retry()`, `.timeout()`, `.priority()`, `.dedupe()`, `.transform()`, `.fallback()`, …) zwraca konfigurowalne proxy; odwołaj się do metody przez `.api` (lub wywołaj ją bezpośrednio na proxy), aby ją wykonać. Konfiguracja dotyczy tego jednego wywołania.

> Prymitywy płynnego interfejsu (`FluentInterface`, `HttpCacheManager`, `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`) są reeksportowane z głównego punktu wejścia pakietu i współdzielone z `@omnitron-dev/netron-http-core`.

### Buforowanie {#caching}

Buforowanie zapewnia `HttpCacheManager` z płynnego interfejsu, a nie middleware. Konfiguruj je dla pojedynczego wywołania za pomocą `.cache(...)`:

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

Współdzielony `HttpCacheManager` można podłączyć do peera, dzięki czemu każdy tworzony przez niego płynny interfejs korzysta z tej samej pamięci podręcznej i statystyk — a także możesz unieważniać wpisy po **tagach** (wariant tablicowy `invalidate()` dopasowuje tagi, a nie klucze):

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Uwaga:** Opcje `http.caching` / `http.cacheTTL` w `createClient` są obecnie nieaktywne — podstawowy `HttpClient` nie buforuje odpowiedzi. Do buforowania odpowiedzi używaj płynnego interfejsu (lub pamięci podręcznej zapytań z netron-react — zobacz [Buforowanie](./caching.md)).

`LRUCache` (z `@omnitron-dev/netron-browser/utils`) to ogólnego przeznaczenia narzędzie ograniczonej pamięci podręcznej — a nie middleware buforujący żądania.

### Ponawianie prób i circuit breaker {#retry--circuit-breaking}

Płynne `.retry(...)` przyjmuje obiekt `RetryOptions`:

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

Circuit breaker konfiguruje się w `RetryManager` za pomocą `CircuitBreakerOptions` i podłącza do peera:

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

Gdy obwód jest otwarty, wywołania kończą się szybkim błędem `TitanError` (`code: ErrorCode.SERVICE_UNAVAILABLE`, komunikat `"Circuit breaker is open"`) do momentu upłynięcia czasu schłodzenia (cooldown); po jego upływie wykonywana jest jedna próba kontrolna, a jej powodzenie zamyka obwód. Nie ma klasy `CircuitOpenError` — sprawdzaj `e.code === ErrorCode.SERVICE_UNAVAILABLE`.

## Uwierzytelnianie {#authentication}

Rzeczywista klasa to **`AuthenticationClient`** (z `@omnitron-dev/netron-browser`) — nie istnieje `AuthManager`. Utwórz jej instancję, podłącz ją do klienta transportowego, a następnie steruj nią za pomocą `setAuth()` / `clearAuth()` / `logout()`:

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

- **Przechowywanie tokenów** — `LocalTokenStorage` / `SessionTokenStorage` / `MemoryTokenStorage` (domyślnie) / `NoopTokenStorage` (tryb ciasteczek).
- **Automatyczne odświeżanie** — planuje odświeżenie przed wygaśnięciem poprzez `refreshConfig`; `refreshToken()` łączy współbieżne wywołania.
- **Synchronizacja między kartami** — logowanie / wylogowanie na jednej karcie propaguje się do wszystkich otwartych kart (poprzez zdarzenie `storage`).
- **Limit czasu bezczynności** — automatyczne `clearAuth()` po N ms braku aktywności (`inactivityConfig`).
- **Zdarzenia** — `auth.on('authenticated' | 'token-refreshed' | 'unauthenticated' | 'error' | 'inactivity', cb)`.

Odczytaj bieżący token za pomocą `auth.getToken()` (synchronicznie, `string | undefined`) i sprawdź status przez `auth.isAuthenticated()`. Pełną dokumentację — backendy przechowywania, transporty tokenów, tryb ciasteczek — znajdziesz w [Uwierzytelnianie](./auth.md).

## Klient wielobackendowy {#multi-backend-client}

Gdy aplikacja komunikuje się z wieloma serwerami Netron — np. jednym do tożsamości, jednym do mediów, jednym do analityki — owiń każdy w `BackendClient` i połącz je w pulę:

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

Wzorzec tekstowy (string) dopasowuje po prefiksie, a nie jako glob; do bardziej złożonych reguł służy `RegExp`. Wywołanie niepasujące do żadnej reguły trafia do `defaultBackend`, zamiast rzucać wyjątek.

### Kontrole kondycji (health checks) {#health-checks}

`enableHealthChecks` (domyślnie wyłączone) oraz `healthCheckInterval` (30s) sprawiają, że pula odpytuje swoje backendy. Nic nie przekierowuje ruchu z dala od niesprawnego backendu — nie ma mapy przełączania awaryjnego (failover) ani polityki `onUnhealthy`; wywołanie do niedostępnego backendu kończy się błędem jak każde inne wywołanie.

→ [Wiele backendów](./multi-backend.md) — routing, uwierzytelnianie per backend oraz provider dla Reacta.

## Błędy {#errors}

Podklasy `TitanError` po stronie serwera docierają do klienta jako ta sama klasa — format transmisji zachowuje nazwę konstruktora oraz `code`:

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

→ Pełny katalog kodów znajdziesz w [Titan / Katalog błędów](../../titan/modules/errors-catalog.mdx).

## Ścieżki podrzędne (subpaths) {#subpaths}

| Ścieżka podrzędna | Zawartość |
| ----------------- | --------- |
| `@omnitron-dev/netron-browser` | Wszystko, w tym `AuthenticationClient` oraz pomocniki przechowywania i transportu tokenów |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Sam `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Sam `WebSocketClient` |
| `@omnitron-dev/netron-browser/middleware` | Wszystkie wbudowane middleware |
| `@omnitron-dev/netron-browser/packet` | Pomocniki formatu transmisji (rzadko używane bezpośrednio) |
| `@omnitron-dev/netron-browser/errors` | Odzwierciedlenie hierarchii `TitanError` |
| `@omnitron-dev/netron-browser/utils` | Parsowanie URL, normalizacja nagłówków, `LRUCache` |
| `@omnitron-dev/netron-browser/types` | Wszystkie typy publiczne |

Nie istnieją ścieżki podrzędne `/core`, `/core-tasks`, `/transport` ani `/routing` — te wiersze opisywały strukturę, której pakiet nie ma, i import zgodny z którąkolwiek z nich nie zostanie rozwiązany. To, co opisywały, znajduje się w głównym punkcie wejścia lub pod `/client`. `AuthenticationClient` również znajduje się w głównym punkcie wejścia, a nie pod ścieżką `/auth`.

## Charakterystyka wydajności {#performance-characteristics}

| Operacja | Koszt |
| -------- | ----- |
| HTTP RPC w sieci LAN | 0.5–2 ms |
| WebSocket RPC po nawiązaniu połączenia | 0.1–0.5 ms |
| Ponowne połączenie WS od zera | 100 ms – 1 s (zależy od backoffu) |
| Wywołanie z pamięci podręcznej (trafienie LRU) | ~0.01 ms (bez sieci) |
| Narzut middleware na wywołanie | ~0.05 ms na zarejestrowane middleware |
| Dostęp przez proxy | ~0.01 ms na odczyt właściwości |

Rozmiar paczki (bundle): ~20–30 kB po kompresji gzip dla głównego importu. Importy ze ścieżek podrzędnych pozwalają dołączyć tylko używany transport (tylko HTTP: ~12 kB).

## Przykłady {#examples}

Pakiet zawiera uruchamialne przykłady w katalogu `packages/netron-browser/examples/`, obejmujące:

- Podstawowe użycie HTTP
- Subskrypcje WebSocket
- Przepływ uwierzytelniania
- Routing między wieloma backendami
- Własne middleware

## Dobre praktyki {#best-practices}

- **Używaj proxy usług, a nie surowego `invoke`.** Typy przechodzą automatycznie; refaktoryzacje pozostają bezpieczne.
- **Jeden klient na backend.** Nie twórz go na nowo przy każdym renderze — traktuj klienta jako długowieczny singleton.
- **Podłącz `AuthenticationClient` raz.** Synchronizacja między kartami wymaga pojedynczej instancji współdzielącej stan przez zdarzenie `storage`.
- **Buforuj idempotentne odczyty, a nie zapisy.** Mutacje powinny unieważniać pamięć podręczną po tagach, a nie buforować wyniki.
- **Circuit breaker przed ponawianiem prób.** `RetryManager` skonfigurowany z `circuitBreaker` sprawdza stan obwodu przed każdą próbą, dzięki czemu otwarty obwód zapobiega zalewaniu martwego backendu przez pętlę ponowień.
- **Ustaw `timeout` jawnie.** Domyślne ustawienia `fetch` w przeglądarce praktycznie nie mają limitu czasu; wystawiaj błędy jako `TimeoutError`, aby zapewnić przejrzysty UX po stronie klienta.
- **Ogranicz ponowne łączenie.** `maxReconnectAttempts` zapobiega temu, aby karty próbowały łączyć się w nieskończoność po trwałej awarii.

## Antywzorce {#anti-patterns}

- **Przechowywanie tokenów jednocześnie w ciasteczkach i `localStorage`.** Wybierz jedną metodę. Konteksty cross-site działają lepiej z ciasteczkami HttpOnly; aplikacje same-site lepiej współgrają z `localStorage` + `AuthenticationClient`.
- **Nowy klient dla każdego wywołania.** Niweczy buforowanie, psuje ponowne łączenie WS i marnuje połączenia.
- **Ogólne łapanie `Error`.** Tracisz typowany `code`; zawsze sprawdzaj `instanceof TitanError`.
- **Łączenie opcji `retry` w `HttpClient` z płynnym `.retry(...)`.** Podwójne ponawianie prób zwielokrotnia obciążenie w razie awarii; wybierz jedną warstwę.
- **`maxReconnectAttempts: Infinity`.** Rzeczywiście martwy serwer będzie miał otwarte próby połączeń ze wszystkich kart w nieskończoność.

## Zobacz też {#see-also}

- [netron-react](./react.md) — hooki Reacta zbudowane na bazie tego klienta
- [Titan / Netron](../../titan/netron.md) — strona serwerowa
- [Titan / Katalog błędów](../../titan/modules/errors-catalog.mdx) — typowane błędy
- [Prism](../prism/index.md) — komponenty UI współpracujące z tym klientem
