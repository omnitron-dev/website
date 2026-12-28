---
sidebar_position: 5
id: "pl/frontend/netron/middleware"
slug: "/pl/docs/frontend/netron/middleware"
title: "Warstwa pośrednia (Middleware)"
description: "Trzyetapowy potok middleware, wbudowane implementacje i własne middleware."
locale: "pl"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "d075576522ac8521"
---

# Warstwa pośrednia (Middleware) {#middleware}

Potok middleware uruchamia się wokół każdego wywołania RPC —
uwierzytelnianie, logowanie, pomiar czasu, transformacja błędów, CSRF, własne hooki.
Trzy etapy, z priorytetyzacją w obrębie każdego z nich.

Middleware w `@omnitron-dev/netron-browser` to **funkcje
fabrykujące, które zwracają `MiddlewareFunction`** — nie ma tu
klas middleware. Rejestruje się je w `HttpClient` lub
`WebSocketClient` (nie w `NetronClient` — zobacz
[Rejestrowanie middleware](#registering-middleware)).

## Trzyetapowy potok {#three-stage-pipeline}

```mermaid
flowchart LR
  Inv["client.invoke(...)"] --> Pre[pre-request stage]
  Pre --> Send[transport.send]
  Send -- ok --> Post[post-response stage]
  Send -- throws --> Err[error stage]
  Post --> Out[return value]
  Err --> Out
```

| Etap | Stała | Kiedy się wykonuje | Typowe zastosowania |
| ----- | -------- | ---- | ------------ |
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | Przed wywołaniem transportu | Dołączenie nagłówka auth, dołączenie tokenu CSRF, rozpoczęcie pomiaru czasu |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | Po pomyślnym wywołaniu transportu | Logowanie/pomiar odpowiedzi, odczyt nagłówków odpowiedzi |
| `error` | `MiddlewareStage.ERROR` | Gdy transport rzuci błąd | Odświeżenie tokenu i ponowienie próby (auth), transformacja błędów |

W obrębie etapu niższa wartość `priority` wykonuje się jako pierwsza (domyślnie `100`). `HttpClient` oraz
`WebSocketClient` wykonują `PRE_REQUEST`, wywołanie transportu, `POST_RESPONSE`
oraz `ERROR` jako **oddzielne** przejścia potoku — middleware z etapu `PRE_REQUEST` nie
owija żądania sieciowego w `try { await next(); } catch`, a na etapie
`ERROR` pole `ctx.error` jest już wypełnione, podczas gdy `next()` nie rzuca wyjątku
(wyjątki rzucone wewnątrz middleware etapu `ERROR` są przechwytywane przez `HttpClient`, aby
zachować oryginalny błąd transportu). W transporcie HTTP middleware z etapu `ERROR`
sygnalizujące ponowienie próby uwierzytelniania wyzwala dokładnie **jedno** ponowne wysłanie
żądania, jeśli sesja `auth:revision` nie uległa zmianie (zobacz
[`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Ponawianie prób (retry), buforowanie (caching) i wyłączniki obwodu (circuit-breaking) **nie** są
> middleware w tym pakiecie — zobacz [Elementy niebędące middleware](#not-middleware).

## Struktura middleware {#middleware-shape}

Middleware to zwykła funkcja: `(ctx, next) => …`. Wywołaj
`await next()`, aby uruchomić dalszą część łańcucha.

```typescript
import type {
  MiddlewareFunction,
  ClientMiddlewareContext,
} from '@omnitron-dev/netron-browser';

// type MiddlewareFunction =
//   (ctx: ClientMiddlewareContext, next: () => Promise<void>)
//     => Promise<void> | void;

const myMiddleware: MiddlewareFunction = async (ctx, next) => {
  // ...before
  await next();
  // ...after
};
```

Kontekst (`ClientMiddlewareContext`):

```typescript
interface ClientMiddlewareContext {
  service: string;
  method: string;
  args: any[];

  request?: {
    headers?: Record<string, string>;
    timeout?: number;
    metadata?: Record<string, any>;
    credentials?: RequestCredentials; // cookie/hybrid mode → 'include'
  };

  response?: {
    data?: any;
    headers?: Record<string, string>;
    metadata?: Record<string, any>;
  };

  error?: Error;                       // populated in the error stage

  timing: {
    start: number;
    end?: number;
    middlewareTimes: Map<string, number>;
  };

  metadata: Map<string, any>;          // shared state across middleware
  skipRemaining?: boolean;             // set to short-circuit the chain
  transport: 'http' | 'websocket';
}
```

Konfiguracja pojedynczego middleware przekazywana do `client.use(mw, config?, stage?)` ma typ
`Partial<MiddlewareConfig>` (każde pole, łącznie z `name`, jest opcjonalne):

```typescript
interface MiddlewareConfig {
  name: string;                                       // for metrics/debug
  priority?: number;                                  // default 100; lower runs first
  condition?: (ctx: ClientMiddlewareContext) => boolean;
  onError?: (error: Error, ctx: ClientMiddlewareContext) => void;
  services?: string[] | RegExp;                       // restrict to services
  methods?: string[] | RegExp;                        // restrict to methods
}
```

## Rejestrowanie middleware {#registering-middleware}

`client.use(middleware, config?, stage?)` rejestruje middleware
i zwraca `this` (możliwość łączenia łańcuchowego). Metoda jest dostępna w `HttpClient` oraz
`WebSocketClient`. Parametr `stage` domyślnie przyjmuje wartość
`MiddlewareStage.PRE_REQUEST`.

```typescript
import { HttpClient } from '@omnitron-dev/netron-browser/client';
import {
  createAuthMiddleware,
  createLoggingMiddleware,
  StorageTokenProvider,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

const client = new HttpClient({ url: 'https://api.example.com' });

client
  .use(createAuthMiddleware({
    tokenProvider: new StorageTokenProvider(localStorage, 'token'),
  }))
  .use(createLoggingMiddleware({ logRequestPayload: true }));
```

Możesz też zbudować potok z wyprzedzeniem i przekazać go w opcjach. Opcja `middleware`
to **pojedynczy** obiekt `IMiddlewareManager` (instancja `MiddlewarePipeline`) — **nie tablica**:

```typescript
import {
  MiddlewarePipeline,
  createLoggingMiddleware,
  createTimingMiddleware,
} from '@omnitron-dev/netron-browser';

const pipeline = new MiddlewarePipeline();
pipeline.use(createLoggingMiddleware());
pipeline.use(createTimingMiddleware());

const client = new HttpClient({
  url: 'https://api.example.com',
  middleware: pipeline,
});
```

**`createClient()` / `NetronClient` nie posiada opcji middleware.** Wysokopoziomowe
API `createClient()` / `NetronClient` **nie** udostępnia opcji
middleware. Aby zarejestrować middleware, utwórz bezpośrednio instancję
`HttpClient` lub `WebSocketClient` i użyj `.use(...)` (lub
powyższej opcji potoku `middleware`).

## Wbudowane middleware {#built-in-middleware}

Większość funkcji fabrykujących można zaimportować z głównego punktu wejścia pakietu
(`@omnitron-dev/netron-browser`). Dwa helpery **błędów** uwierzytelniania
znajdują się wyłącznie w podścieżce `/middleware` — oznaczono je w tekście.

### `createAuthMiddleware` {#createauthmiddleware}

Dołącza token uwierzytelniający do wychodzących żądań na etapie **pre-request**.
Parametr `tokenProvider` jest wymagany; pozostałe są opcjonalne.
Dla trybu ciasteczek T#176 można podać strategię `transport` (bearer / cookie / hybrid);
w przypadku jej pominięcia syntetyzowany jest transport bearer ze starszych opcji `headerName` / `tokenPrefix`.

```typescript
import {
  createAuthMiddleware,
  StorageTokenProvider,
  SimpleTokenProvider,
} from '@omnitron-dev/netron-browser';

client.use(createAuthMiddleware({
  tokenProvider: new StorageTokenProvider(localStorage, 'access_token'),
  // headerName:  'Authorization',  // default
  // tokenPrefix: 'Bearer ',        // default
  skipServices: ['public'],
  skipMethods:  ['auth@1.0.0.signin'],
}));
```

| Opcja | Domyślnie | Uwagi |
| ------ | ------- | ----- |
| `tokenProvider` | — | **Wymagane.** `{ getToken(): string \| null \| Promise<string \| null>; getTokenType?(): string }` |
| `transport` | bearer (syntetyzowany) | Strategia `IClientTokenTransport`; cookie/hybrid ustawiają `credentials: 'include'` |
| `headerName` | `'Authorization'` | Starsza opcja tylko dla bearer; ignorowana po podaniu `transport` |
| `tokenPrefix` | `'Bearer '` | Starsza opcja tylko dla bearer; ignorowana po podaniu `transport` |
| `skipServices` | `[]` | Nazwy usług do pominięcia |
| `skipMethods` | `[]` | Pary `service.method` do pominięcia |

Helpery dostawcy tokenów:

- `SimpleTokenProvider(token | () => string | null)` — opakowuje
  statyczny ciąg znaków lub getter.
- `StorageTokenProvider(storage, key)` — odczytuje token z
  `localStorage` / `sessionStorage`.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> Importuj z **podścieżki `/middleware`** —
> `@omnitron-dev/netron-browser/middleware`. Te dwa helpery nie są
> reeksportowane z głównego punktu wejścia pakietu.

Middleware etapu **error** obsługujące błędy uwierzytelniania: przy kodzie 401
weryfikuje, czy `auth:revision` nadal odpowiada `authClient.getSessionRevision()`
zarówno przed, jak i po wywołaniu `refreshToken()` (dzięki czemu przeterminowany kod 401 z wcześniejszej sesji
nigdy nie wyczyści nowszej sesji ani nie ponowi w jej ramach próby) oraz sygnalizuje ponowienie (transport
HTTP ponawia wysyłkę jednokrotnie); kody 403 i 429 są przekazywane przez wywołania zwrotne (z użyciem
przeparsowanego okna `retryAfterMs` / `Retry-After` przy 429/503). Zarejestruj je na etapie
`ERROR`.

```typescript
import { AuthenticationClient } from '@omnitron-dev/netron-browser';
import {
  createAuthErrorMiddleware,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser/middleware';

const authClient = new AuthenticationClient({ autoRefresh: true });

client.use(
  createAuthErrorMiddleware({
    authClient,
    onSessionExpired: () => { window.location.href = '/login'; },
    onAccessDenied:   (details) => showNotification(details),
    onRateLimited:    (retryAfter) => warn(`Retry after ${retryAfter}s`),
    maxRetries: 1,
  }),
  { name: 'auth-error-handler', priority: 10 },
  MiddlewareStage.ERROR,
);
```

| Opcja | Domyślnie | Uwagi |
| ------ | ------- | ----- |
| `authClient` | — | **Wymagane.** `AuthenticationClient` używany do odświeżania |
| `onSessionExpired` | — | Wywoływane przy 401, gdy odświeżanie nie powiedzie się |
| `onAccessDenied` | — | Wywoływane przy 403 z `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | Wywoływane przy 429 z `retryAfter` w sekundach |
| `maxRetries` | `1` | Maksymalna liczba prób odświeżenia i ponowienia |
| `retryStatusCodes` | `[401]` | Kody wyzwalające odświeżenie i ponowienie |
| `emitEvents` | `true` | Emitowanie zdarzeń w kliencie uwierzytelniania |

Dostępny jest także wariant skrócony:

```typescript
import { createSimpleAuthErrorMiddleware } from '@omnitron-dev/netron-browser/middleware';

client.use(
  createSimpleAuthErrorMiddleware(authClient, {
    onSessionExpired: () => { window.location.href = '/login'; },
  }),
  undefined,
  MiddlewareStage.ERROR,
);
```

Podścieżka `/middleware` eksportuje również helpery klasyfikacji błędów
`errorStatus(error)`, `isAuthError(error)` oraz `isRateLimitError(error)`
(`errorStatus` i `isAuthError` są również reeksportowane z
`@omnitron-dev/prism/netron`), a także stałe nazw zdarzeń `AuthErrorEvents`
emitowanych przy `emitEvents: true`.

### `createLoggingMiddleware` {#createloggingmiddleware}

Loguje metadane żądania, odpowiedzi lub błędy w zależności od etapu, na którym jest
zarejestrowane. Ponieważ `PRE_REQUEST`, wysyłka transportem, `POST_RESPONSE` oraz
`ERROR` działają jako oddzielne przejścia potoku, rejestracja na etapie `PRE_REQUEST` loguje
przed transmisją (i nie obejmuje opóźnienia transportu); w razie potrzeby zarejestruj osobne
handlery lub przekaż je do `POST_RESPONSE` / `ERROR`.

```typescript
import {
  createLoggingMiddleware,
  ConsoleLogger,
} from '@omnitron-dev/netron-browser';

client.use(createLoggingMiddleware({
  logger: new ConsoleLogger('[netron]'),
  logRequestPayload:  true,
  logResponsePayload: false,
}));
```

| Opcja | Domyślnie | Uwagi |
| ------ | ------- | ----- |
| `logger` | `new ConsoleLogger()` | Dowolny `Logger` (`debug`/`info`/`warn`/`error`) |
| `requestLogLevel` | `'info'` | `LogLevel` |
| `responseLogLevel` | `'info'` | `LogLevel` |
| `errorLogLevel` | `'error'` | `LogLevel` |
| `logRequestPayload` | `false` | Dołącz `ctx.args` — unikaj na produkcji |
| `logResponsePayload` | `false` | Dołącz `ctx.response.data` |
| `skipServices` / `skipMethods` | `[]` | Listy pomijania |

Eksportowane są również: interfejs `Logger`, klasa `ConsoleLogger` oraz
typ `LogLevel`.

### `createTimingMiddleware` {#createtimingmiddleware}

Mierzy czas wykonania etapu middleware za pomocą API `performance`, zapisuje wyniki w
kolektorze i może oznaczać wolne wywołania. Ponieważ wykonanie transportu odbywa się pomiędzy
przejściami `PRE_REQUEST` i `POST_RESPONSE`, a nie wewnątrz `next()` etapu `PRE_REQUEST`,
użyj `ctx.timing.start` w handlerze `POST_RESPONSE`, aby zmierzyć
całkowite opóźnienie transportu (end-to-end).

```typescript
import {
  createTimingMiddleware,
  InMemoryMetricsCollector,
} from '@omnitron-dev/netron-browser';

const collector = new InMemoryMetricsCollector(1000);

client.use(createTimingMiddleware({
  collector,
  slowThreshold: 1000,
  onSlowRequest: (m) => console.warn('slow', m.service, m.method, m.duration),
  onMeasure:     (m) => analytics.record(m),
}));

collector.getAverageDuration('users', 'findById');
collector.getSlowestCalls(10);
```

| Opcja | Domyślnie | Uwagi |
| ------ | ------- | ----- |
| `collector` | — | `MetricsCollector`; dostępny jest `InMemoryMetricsCollector` |
| `onMeasure` | — | `(metrics: PerformanceMetrics) => void` dla każdego wywołania |
| `slowThreshold` | — | Próg w ms dla wywołania zwrotnego wolnych żądań |
| `onSlowRequest` | console.warn | Wywoływane, gdy `duration > slowThreshold` |
| `skipServices` / `skipMethods` | `[]` | Listy pomijania |

Eksportowane są również: typy `MetricsCollector` / `PerformanceMetrics` oraz
`InMemoryMetricsCollector` (z głównego punktu wejścia pakietu). Do obserwacji emitowanych
wpisów `performance.measure` dostępna jest także funkcja `createPerformanceObserver(cb)`,
eksportowana wyłącznie z podścieżki `/middleware`
(`@omnitron-dev/netron-browser/middleware`), a nie z głównego punktu wejścia pakietu.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Helper etapu **error**, który normalizuje błędy do spójnej
struktury `NormalizedError` i (opcjonalnie) mapuje kody na komunikaty przeznaczone dla użytkownika.
Zarejestruj go na etapie `MiddlewareStage.ERROR` (pamiętaj, że `HttpClient` i
`WebSocketClient` uruchamiają `ERROR` jako osobne przejście z już ustawionym `ctx.error`,
zamiast rzucać wyjątek z `next()`, więc podczas pisania własnego middleware etapu error sprawdzaj bezpośrednio `ctx.error`):

```typescript
import {
  createErrorTransformMiddleware,
  CommonErrorMessages,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

client.use(
  createErrorTransformMiddleware({
    errorMessages: CommonErrorMessages,
    includeStack:  false,
    onError: (normalized) => Sentry.captureException(normalized),
  }),
  undefined,
  MiddlewareStage.ERROR,
);
```

| Opcja | Domyślnie | Uwagi |
| ------ | ------- | ----- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | Wywoływane ze znormalizowanym błędem |
| `includeStack` | `true` | Dołącz `error.stack` |
| `includeContext` | `true` | Dołącz `service` / `method` |
| `errorMessages` | `{}` | Mapa kodu błędu → komunikat |
| `skipServices` / `skipMethods` | `[]` | Listy pomijania |

Eksportowane są również: `defaultErrorTransformer`, `CommonErrorMessages`
oraz strażniki typów `isRetryableError`, `isClientError`,
`isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Middleware etapu pre-request dla uwierzytelniania w trybie ciasteczek (T#176). Odczytuje
ciasteczko CSRF i odsyła je w nagłówku `X-CSRF-Token`
(double-submit). Poza przeglądarką lub przed ustawieniem ciasteczka nie wykonuje żadnej operacji.

```typescript
import { createCsrfMiddleware } from '@omnitron-dev/netron-browser';

client.use(createCsrfMiddleware({
  // cookieName: 'omni_csrf',   // default
  // headerName: 'X-CSRF-Token', // default
  skipMethods: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
}));
```

| Opcja | Domyślnie | Uwagi |
| ------ | ------- | ----- |
| `cookieName` | `'omni_csrf'` | Ciasteczko CSRF do odczytu |
| `headerName` | `'X-CSRF-Token'` | Nagłówek, w którym wartość jest odsyłana |
| `skipMethods` | `[]` | Pary `service.method` wyłączone przez serwer |

Zarejestruj je obok `createAuthMiddleware`, gdy używasz
transportu tokenów opartego na ciasteczkach; tryb bearer go nie potrzebuje.

## Własne middleware {#custom-middleware}

Zadziała każda funkcja `(ctx, next)`. Odczytuj/zapisuj `ctx.request.headers`
przed `next()`; sprawdzaj `ctx.response` / `ctx.error` po nim.

```typescript
import type { MiddlewareFunction } from '@omnitron-dev/netron-browser';

const tenantMiddleware: MiddlewareFunction = async (ctx, next) => {
  if (!ctx.request) ctx.request = {};
  if (!ctx.request.headers) ctx.request.headers = {};
  ctx.request.headers['X-Tenant-ID'] = getCurrentTenant();
  await next();
};

client.use(tenantMiddleware, { name: 'tenant', priority: 50 });
```

### Przydatne wzorce {#useful-patterns}

**Pomiń transport przy trafieniu w pamięć podręczną** (ustaw `skipRemaining` i
wypełnij `ctx.response`):

```typescript
const cacheReadMiddleware: MiddlewareFunction = async (ctx, next) => {
  const key = `${ctx.service}.${ctx.method}:${JSON.stringify(ctx.args)}`;
  const hit = memoryCache.get(key);
  if (hit !== undefined) {
    ctx.response = { data: hit };
    ctx.skipRemaining = true;     // short-circuits the chain
    return;                        // do not call next()
  }
  await next();
};
```

**Tagowanie błędów dla Sentry** (zarejestruj na etapie `ERROR` i sprawdzaj
bezpośrednio `ctx.error` — błędy transportu są dostarczane przez `ctx.error`, a nie
rzucane przez `next()`):

```typescript
import { MiddlewareStage } from '@omnitron-dev/netron-browser';

const sentryMiddleware: MiddlewareFunction = async (ctx, next) => {
  if (ctx.error) {
    Sentry.withScope((scope) => {
      scope.setTag('rpc.service', ctx.service);
      scope.setTag('rpc.method',  ctx.method);
      scope.setContext('rpc', { args: ctx.args });
      Sentry.captureException(ctx.error);
    });
  }
  await next();
};

client.use(sentryMiddleware, { name: 'sentry', priority: 200 }, MiddlewareStage.ERROR);
```

**Ogranicz do wybranych usług/metod** przez konfigurację (`methods` dopasowuje
samą nazwę metody `ctx.method`, a nie `service.method`):

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /^(create|update|delete)$/,
});
```

## Zasady kolejności wykonywania {#ordering-rules}

W obrębie etapu niższa wartość `priority` wykonuje się jako pierwsza (domyślnie `100`).
Middleware o zakresie usługi i metody są łączone z middleware globalnym,
a cały zbiór jest ponownie sortowany według priorytetu. Typowa
kolejność:

| Etap | Priorytet | Middleware | Dlaczego |
| ----- | -------- | ---------- | --- |
| pre-request | 10 | Auth | Dołączenie tokenu przed transportem |
| pre-request | 20 | CSRF | Dołączenie nagłówka CSRF (tryb ciasteczek) |
| pre-request | 30 | Timing (start) | Objęcie wywołania ramami czasowymi |
| pre-request | 50 | Tenant / kontekst | Inne atrybuty żądania |
| post-response | 30 | Logowanie | Końcowy wpis w logu |
| post-response | 50 | Timing (zapis) | Zapisanie opóźnienia |
| error | 10 | Obsługa błędów auth | Odświeżenie + ponowienie przy 401 |
| error | 100 | Transformacja błędów | Normalizacja rzuconego błędu |
| error | 200 | Sentry | Zgłoszenie, a następnie ponowne rzucenie |

## Co nie jest middleware {#not-middleware}

Niektóre możliwości, które *wyglądają* jak middleware, są konfigurowane
w innym miejscu tego pakietu — nie szukaj dla nich fabryk middleware.

### Ponawianie prób — opcja `HttpClient` {#retry--an-httpclient-option}

Ponawianie żądań **nie** jest middleware. To wbudowana opcja
`HttpClient`: ustaw `retry: true` oraz `maxRetries` i oznacz każde
wywołanie kwalifikujące się do ponowienia za pomocą `{ idempotent: true }` (`HttpClient`
nigdy nie ponawia wywołania nieidempotentnego automatycznie). Opóźnienie rośnie wykładniczo
(`2^n × 1000ms`), respektuje nagłówek HTTP `429` / `503` `Retry-After` (`retryAfterMs`)
i dotyczy **wyłącznie transportu HTTP**.

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});

// Only calls marked idempotent are retried on transient failures:
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Pełną listę opcji klienta znajdziesz w dokumencie [Klient przeglądarkowy](./browser.md).

### Circuit breaker i buforowanie — płynny interfejs HTTP {#circuit-breaking--caching--the-fluent-http-interface}

Mechanizm circuit breaker oraz buforowanie odpowiedzi znajdują się w **zaawansowanym
płynnym interfejsie HTTP** (`HttpRemotePeer` / `FluentInterface`,
ta sama powierzchnia API co w `@omnitron-dev/netron-http-core`), a nie w
potoku middleware:

- **Buforowanie** — `HttpCacheManager`, `CacheOptions` (oraz
  płynny builder `.cache({ ... })` dla pojedynczego wywołania).
- **Circuit breaker** — `CircuitBreakerOptions`.
- **Ponawianie w interfejsie fluent** — `RetryOptions` z polem `attempts`
  (np. `.retry({ attempts: 3 })`). Zwróć uwagę, że pole `attempts` jest
  opcją ponawiania *interfejsu fluent* — nie ma związku z
  opcjami `retry`/`maxRetries` klasy `HttpClient` opisanymi wyżej, a
  middleware do ponawiania prób nie istnieje.

Elementy te są eksportowane z głównego punktu wejścia pakietu do zaawansowanych zastosowań
(`HttpCacheManager`, `RetryManager`, `FluentInterface`,
`CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Są one
opisane w dokumentacji interfejsu fluent, a nie tutaj.

## Dobre praktyki {#best-practices}

- **Zawsze używaj `await next()`.** Wywołanie typu fire-and-forget zaburza kolejność wykonania
  i gubi odpowiedź lub błąd.
- **Zainicjuj `ctx.request.headers` przed zapisem.** Oba obiekty mogą mieć wartość
  `undefined` (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Rzucaj błąd ponownie w middleware błędów**, chyba że faktycznie go obsługujesz
  i przywracasz działanie — ciche pochłonięcie błędu ukrywa awarie.
- **Nadawaj nazwy swoim middleware.** Pole `config.name` pojawia się w
  metrykach potoku dla poszczególnych middleware (`getMetrics()`).
- **Nie loguj ładunków żądań na produkcji.** Pozostaw `logRequestPayload`
  wyłączone albo użyj `skipServices` / `skipMethods` dla wrażliwych wywołań.

## Zobacz też {#see-also}

- [Klient przeglądarkowy](./browser.md) — opcje `HttpClient`, w tym `retry` / `maxRetries`
- [Uwierzytelnianie](./auth.md) — `AuthenticationClient`, transporty tokenów, tryb ciasteczek
- [Obsługa błędów](./errors.md) — typy i kody błędów
- [Transporty](./transports.md) — co opakowuje middleware
