---
sidebar_position: 3
id: "pl/frontend/netron/browser"
slug: "/pl/docs/frontend/netron/browser"
title: "Klient netron-browser"
description: "Klient RPC Netron zoptymalizowany pod kątem przeglądarki — HTTP / WebSocket / obsługa wielu backendów."
locale: "pl"
canonicalId: "frontend/netron/browser"
canonicalSha256: "af0dd6a4989e9318"
---

# netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` to **niezależny od frameworka
przeglądarkowy klient RPC** dla usług Titan. Oferuje podwójny transport
(HTTP + WebSocket), typowane proxy usług, potok middleware
(uwierzytelnianie / logowanie / pomiar czasu / transformacja błędów / CSRF),
opcjonalny płynny interfejs HTTP do buforowania / ponawiania / wyłącznika obwodu
(circuit breaking), klasę `AuthenticationClient` z synchronizacją między kartami oraz
pulę wielu backendów do komunikacji z więcej niż jednym serwerem Netron.

> **Działa z dowolnym frontendem.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Workers, procesy renderujące Electron —
> wszędzie tam, gdzie można użyć `import` dla modułu ES. Nie jest powiązany z Reactem.
> Hooki, providery i integrację z pamięcią podręczną specyficzne dla Reacta znajdziesz w
> [netron-react](./react.md) — **opcjonalnej** warstwie nad tym
> pakietem.
>
> **Strona serwerowa** znajduje się w ramach Titan w
> `@omnitron-dev/titan/netron` (ze wszystkimi czterema transportami). Połącz
> tego klienta z tym serwerem.

Zweryfikowano z kodem w `packages/netron-browser/src/`.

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

> Buforowanie, bardziej zaawansowane ponawianie i wyłącznik obwodu **nie** znajdują się w
> potoku wywołań — działają w opcjonalnym [płynnym interfejsie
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

`createClient` domyślnie wybiera HTTP. Wybierz `'websocket'`, aby połączyć się z binarnym
nasłuchem Netron. W obu przypadkach podaj bezwzględny bazowy URL.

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
ponawianie i dane wywołanie deklaruje `idempotent: true`. Anulowanie i upływ terminu
kończą wywołanie. Ponowne połączenie WebSocket otwiera nowe połączenie;
wywołania nadal oczekujące na zamkniętym gnieździe zostają odrzucone.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Zobacz [Transporty](./transports.md), aby poznać format przesyłu, uzgadnianie połączenia, zdarzenia ponownego łączenia
i polityki ponawiania. Informacje o buforowaniu pojedynczych odczytów i deduplikacji znajdziesz w sekcji
[płynny interfejs HTTP](#fluent-http-interface--caching-retry-circuit-breaking).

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

Proxy to obiekt `Proxy`, który zamienia każdy dostęp do właściwości w
wywołanie RPC na wskazanej usłudze. Nie wymaga generowania kodu —
wystarczy współdzielony plik `.d.ts`.

### Deskryptor usługi {#service-descriptor}

```typescript
const desc = await client.getServiceDescriptor('users');
// desc.methods, desc.subscriptions, desc.types, ...
```

Przydatne przy budowaniu generycznych interfejsów użytkownika, które inspekcjonują usługę w
czasie wykonania.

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

Każde middleware ma parametr `priority` — mniejsza wartość wykonuje się wcześniej w ramach swojego
etapu.

### Wbudowane middleware {#built-in-middleware}

Wszystkie wbudowane middleware są **funkcjami fabrykującymi** (`create*`):

| Middleware | Etap | Przeznaczenie |
| ---------- | ---- | ------------- |
| `createAuthMiddleware` | pre | Dołącza nagłówek `Authorization: Bearer ...` z dostawcy tokenów |
| `createLoggingMiddleware` | pre + post + error | Strukturalne logowanie żądań i odpowiedzi |
| `createTimingMiddleware` | pre + post | Metryki czasu trwania pojedynczych wywołań |
| `createErrorTransformMiddleware` | error | Normalizuje błędy transportu do spójnej postaci |
| `createCsrfMiddleware` | pre | Dołącza nagłówek CSRF double-submit (tryb cookie) |

> **Nie** ma middleware odpowiedzialnego za ponawianie, buforowanie ani wyłącznik obwodu.
> Ponawianie jest opcją `HttpClient`; buforowanie i wyłącznik obwodu
> znajdują się w [płynnym interfejsie
> HTTP](#fluent-http-interface--caching-retry-circuit-breaking).
> Zobacz [Middleware → Czego nie ma w middleware](./middleware.md#not-middleware).

```typescript
import {
  createAuthMiddleware,
  createLoggingMiddleware,
} from '@omnitron-dev/netron-browser';

client.use(createAuthMiddleware({ tokenProvider: { getToken: () => localStorage.getItem('token') } }));
client.use(createLoggingMiddleware({ logRequestPayload: false }));
```

### Własne middleware {#custom-middleware}

Middleware to zwykła funkcja `(ctx, next) => Promise<void>`;
rejestruje się ją za pomocą `client.use(fn, config?, stage?)`:

```typescript
import {
  type MiddlewareFunction,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const start = performance.now();
  try {
    await next();
  } finally {
    console.debug(`${ctx.service}.${ctx.method}`, performance.now() - start, 'ms');
  }
};

client.use(timingMiddleware, { name: 'timing', priority: 100 }, MiddlewareStage.POST_RESPONSE);
```

Zobacz [Middleware](./middleware.md), aby poznać pełną strukturę kontekstu,
etapy i zasady rejestracji.

## Płynny interfejs HTTP — buforowanie, ponawianie, wyłącznik obwodu {#fluent-http-interface--caching-retry-circuit-breaking}

W przypadku wywołań przez transport HTTP możesz skorzystać z **płynnego interfejsu**,
który dodaje buforowanie per wywołanie, ponawianie, deduplikację, limit czasu i
inne mechanizmy — bez ingerencji w potok middleware. Jest on dostępny
przez metodę `queryFluentInterface<T>(...)` peera HTTP (tylko transport
HTTP; niedostępny przez WebSocket):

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
(lub wywołaj ją bezpośrednio na proxy), aby wykonać żądanie. Konfiguracja
dotyczy tylko tego jednego wywołania.

> Prymitywy płynnego interfejsu (`FluentInterface`, `HttpCacheManager`,
> `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`,
> `CacheOptions`, `RetryOptions`) są reeksportowane z głównego poziomu pakietu
> i współdzielone z `@omnitron-dev/netron-http-core`.

### Buforowanie {#caching}

Buforowanie zapewnia należąca do płynnego interfejsu klasa `HttpCacheManager`,
a nie middleware. Konfiguruje się je dla pojedynczego wywołania za pomocą `.cache(...)`:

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
utworzony przez niego płynny interfejs korzystał z tej samej pamięci podręcznej i statystyk — a także
aby umożliwić unieważnianie według **tagu** (tablicowa forma `invalidate()`
dopasowuje tagi, a nie klucze):

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Uwaga:** Opcje `http.caching` / `http.cacheTTL` w `createClient`
> są obecnie nieaktywne — podstawowy `HttpClient` nie
> buforuje odpowiedzi. Do buforowania odpowiedzi użyj płynnego interfejsu (lub pamięci podręcznej zapytań w netron-react —
> zobacz [Buforowanie](./caching.md)).

`LRUCache` (z `@omnitron-dev/netron-browser/utils`) to
narzędzie ogólnego przeznaczenia do ograniczonej pamięci podręcznej — a nie middleware
buforujące żądania.

### Ponawianie i wyłącznik obwodu {#retry--circuit-breaking}

Metoda `.retry(...)` płynnego interfejsu przyjmuje obiekt `RetryOptions`:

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

Wyłącznik obwodu konfiguruje się w `RetryManager` za pomocą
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

Gdy wyłącznik jest otwarty, wywołania kończą się natychmiastowym błędem `TitanError`
(`code: ErrorCode.SERVICE_UNAVAILABLE`, komunikat
`"Circuit breaker is open"`) aż do upłynięcia czasu wyciszenia; po
tym czasie wykonywane jest jedno wywołanie testowe, a jego powodzenie zamyka wyłącznik. Nie
istnieje klasa `CircuitOpenError` — sprawdzaj `e.code ===
ErrorCode.SERVICE_UNAVAILABLE`.

## Uwierzytelnianie {#authentication}

Właściwą klasą jest **`AuthenticationClient`** (z
`@omnitron-dev/netron-browser`) — nie ma klasy `AuthManager`.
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

Możliwości `AuthenticationClient`:

- **Przechowywanie tokenów** — `LocalTokenStorage` / `SessionTokenStorage`
  / `MemoryTokenStorage` (domyślne) / `NoopTokenStorage` (tryb
  cookie).
- **Automatyczne odświeżanie** — planuje odświeżenie przed wygaśnięciem za pomocą
  `refreshConfig`; `refreshToken()` scala współbieżne wywołania.
- **Synchronizacja między kartami** — logowanie / wylogowanie w jednej karcie propaguje się
  do wszystkich otwartych kart (przez zdarzenie `storage`).
- **Limit czasu bezczynności** — automatyczne `clearAuth()` po N ms braku
  aktywności (`inactivityConfig`).
- **Zdarzenia** — `auth.on('authenticated' | 'token-refreshed' |
  'unauthenticated' | 'error' | 'inactivity', cb)`.

Odczytaj bieżący token metodą `auth.getToken()` (synchroniczna,
`string | undefined`) i sprawdź status przez
`auth.isAuthenticated()`. Pełną dokumentację — backendy przechowywania,
transporty tokenów, tryb cookie — znajdziesz w
[Uwierzytelnianie](./auth.md).

## Klient wielu backendów {#multi-backend-client}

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

Wzorzec tekstowy dopasowuje po prefiksie, a nie jako glob; bardziej złożone reguły obsługuje `RegExp`. Wywołanie niepasujące do żadnej reguły trafia do
`defaultBackend`, zamiast rzucać wyjątek.

### Kontrole kondycji {#health-checks}

`enableHealthChecks` (domyślnie wyłączone) oraz `healthCheckInterval`
(30 s) sprawiają, że pula odpytuje swoje backendy. Nic nie przekierowuje ruchu
z dala od niezdrowego backendu — nie ma mapy przełączania awaryjnego ani
polityki `onUnhealthy`; wywołanie do niedostępnego backendu kończy się błędem jak
każde inne wywołanie.

→ [Wiele backendów](./multi-backend.md) — routing, uwierzytelnianie per backend
oraz provider dla Reacta.

## Błędy {#errors}

Podklasy `TitanError` po stronie serwera docierają na klienta jako ta sama
klasa — format przesyłu zachowuje nazwę konstruktora oraz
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
aby zapoznać się z pełną referencją kodów.

## Ścieżki podrzędne {#subpaths}

| Ścieżka podrzędna | Zawartość |
| ----------------- | --------- |
| `@omnitron-dev/netron-browser` | Wszystko, w tym `AuthenticationClient` oraz helpery do przechowywania i transportu tokenów |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Sam `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Sam `WebSocketClient` |
| `@omnitron-dev/netron-browser/middleware` | Wszystkie wbudowane middleware |
| `@omnitron-dev/netron-browser/packet` | Helpery formatu przesyłu (rzadko używane bezpośrednio) |
| `@omnitron-dev/netron-browser/errors` | Odzwierciedlenie hierarchii `TitanError` |
| `@omnitron-dev/netron-browser/utils` | Parsowanie URL, normalizacja nagłówków, `LRUCache` |
| `@omnitron-dev/netron-browser/types` | Wszystkie publiczne typy |

Nie istnieją podścieżki `/core`, `/core-tasks`, `/transport` ani `/routing` — takie
wiersze opisywały strukturę, której pakiet nie posiada, i import korzystający z którejkolwiek
z nich nie zostanie rozwiązany. To, co wskazywały, znajduje się w katalogu głównym pakietu lub pod `/client`.
`AuthenticationClient` również znajduje się na poziomie głównym, a nie pod ścieżką `/auth`.

## Charakterystyka wydajności {#performance-characteristics}

| Operacja | Koszt |
| -------- | ----- |
| HTTP RPC w sieci LAN | 0,5–2 ms |
| WebSocket RPC po nawiązaniu połączenia | 0,1–0,5 ms |
| Ponowne połączenie WS na zimno | 100 ms – 1 s (zależnie od backoffu) |
| Wywołanie z pamięci podręcznej (trafienie LRU) | ~0,01 ms (bez ruchu sieciowego) |
| Narzut middleware na wywołanie | ~0,05 ms na każde zarejestrowane middleware |
| Dostęp przez proxy | ~0,01 ms na odczyt właściwości |

Paczka: ~20–30 kB po kompresji gzip dla głównego importu. Importy ze ścieżek podrzędnych
pozwalają dołączyć wyłącznie używany transport (sam HTTP: ~12 kB).

## Przykłady {#examples}

Pakiet zawiera uruchamialne przykłady w
`packages/netron-browser/examples/`, obejmujące:

- Podstawowe użycie HTTP
- Subskrypcje WebSocket
- Przepływ uwierzytelniania
- Routing wielu backendów
- Własne middleware

## Dobre praktyki {#best-practices}

- **Używaj proxy usług, a nie surowego `invoke`.** Typy przepływają automatycznie;
  refaktoryzacje pozostają bezpieczne.
- **Jeden klient na backend.** Nie twórz go na nowo przy każdym renderowaniu —
  traktuj klienta jako długowieczny singleton.
- **Skonfiguruj `AuthenticationClient` raz.** Synchronizacja między kartami wymaga
  pojedynczej instancji współdzielącej stan przez zdarzenie `storage`.
- **Buforuj idempotentne odczyty, nie zapisy.** Mutacje powinny
  unieważniać pamięć podręczną według tagu, a nie zapisywać w niej dane.
- **Wyłącznik obwodu przed ponawianiem.** `RetryManager` skonfigurowany
  z `circuitBreaker` sprawdza wyłącznik przed każdą próbą,
  dzięki czemu zadziałanie wyłącznika chroni przed zalewaniem martwego backendu przez pętlę ponowień.
- **Ustawiaj `timeout` jawnie.** Domyślne ustawienia fetch w przeglądarce
  praktycznie nie mają limitu czasu; zwracaj `TimeoutError` dla czytelnego
  UX po stronie klienta.
- **Ograniczaj ponowne łączenie.** `maxReconnectAttempts` zapobiega
  nieskończonym próbom połączenia z kart przy trwałej awarii.

## Antywzorce {#anti-patterns}

- **Przechowywanie tokenów w plikach cookie + localStorage.** Wybierz jedno podejście. Konteksty
  cross-site działają lepiej z plikami cookie HttpOnly; aplikacje same-site
  działają lepiej z localStorage + `AuthenticationClient`.
- **Nowy klient dla każdego wywołania.** Niweczy buforowanie, psuje ponowne łączenie WS
  i marnuje połączenia.
- **Ogólne wyłapywanie `Error`.** Tracisz typowany `code`;
  zawsze sprawdzaj `instanceof TitanError`.
- **Łączenie opcji `retry` w `HttpClient` z płynnym
  `.retry(...)`.** Podwójne ponawianie potęguje obciążenie przy awariach; wybierz jedną
  warstwę.
- **`maxReconnectAttempts: Infinity`.** Naprawdę martwy serwer
  utrzymuje próby otwarcia połączeń z każdej karty w nieskończoność.

## Zobacz także {#see-also}

- [netron-react](./react.md) — hooki Reacta zbudowane na tym kliencie
- [Titan / Netron](../../titan/netron.md) — strona serwerowa
- [Titan / Katalog błędów](../../titan/modules/errors-catalog.mdx) — typowane błędy
- [Prism](../prism/index.md) — komponenty UI współpracujące z tym klientem
