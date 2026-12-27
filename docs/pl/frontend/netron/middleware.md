---
sidebar_position: 5
id: "pl/frontend/netron/middleware"
slug: "/pl/docs/frontend/netron/middleware"
title: "Oprogramowanie pośredniczące (Middleware)"
description: "Trzyetapowy potok middleware, wbudowane fabryki oraz własne middleware."
locale: "pl"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "924548cf75b1793b"
---

# Oprogramowanie pośredniczące (Middleware) {#middleware}

Potok middleware uruchamia się wokół każdego wywołania RPC —
uwierzytelniania, logowania, pomiaru czasu, transformacji błędów, CSRF oraz własnych hooków.
Składa się z trzech etapów z priorytetami w obrębie każdego z nich.

Middleware w `@omnitron-dev/netron-browser` to **funkcje
fabrykujące zwracające `MiddlewareFunction`** — nie ma tu
klas middleware. Rejestruje się je na obiekcie `HttpClient` lub
`WebSocketClient` (nie na `NetronClient` — zobacz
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

| Etap | Stała | Kiedy działa | Typowe zastosowania |
| ----- | -------- | ---- | ------------ |
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | Przed wywołaniem transportu | Dołączenie nagłówka auth, dołączenie tokena CSRF, rozpoczęcie pomiaru czasu |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | Po udanym wywołaniu transportu | Logowanie/pomiar odpowiedzi, odczyt nagłówków odpowiedzi |
| `error` | `MiddlewareStage.ERROR` | Gdy transport rzuci błąd | Odświeżenie tokena i ponowienie (auth), transformacja błędów |

W obrębie etapu niższa wartość `priority` uruchamia się jako pierwsza (domyślnie `100`). Etap
błędów uruchamia Twoje middleware błędów; w transporcie HTTP
middleware sygnalizujące ponowienie próby uwierzytelnienia wyzwala dokładnie **jedno**
ponowne wysłanie żądania (zobacz
[`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Ponawianie prób (retry), buforowanie (caching) i wyłącznik (circuit breaking) **nie są** middleware w
> tym pakiecie — zobacz [Co nie jest middleware](#not-middleware).

## Struktura middleware {#middleware-shape}

Middleware to zwykła funkcja: `(ctx, next) => …`. Wywołaj
`await next()`, aby uruchomić pozostałą część łańcucha.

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

Konfiguracja pojedynczego middleware (`MiddlewareConfig`, wszystkie pola opcjonalne oprócz
`name`):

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
i zwraca `this` (można łączyć wywołania w łańcuch). Dostępne w `HttpClient` oraz
`WebSocketClient`. `stage` domyślnie przyjmuje wartość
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

Możesz też zbudować potok z góry i przekazać go do klienta. Opcja `middleware`
to **pojedynczy** obiekt `IMiddlewareManager` (instancja `MiddlewarePipeline`) — **a nie tablica**:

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

**`createClient()` / `NetronClient` nie posiada opcji `middleware`.**
Wysokopoziomowe API `createClient()` / `NetronClient` **nie** udostępnia
opcji `middleware`. Aby zarejestrować middleware, utwórz bezpośrednio instancję
`HttpClient` lub `WebSocketClient` i użyj `.use(...)` (albo
opcji potoku `middleware` opisanej powyżej).

## Wbudowane middleware {#built-in-middleware}

Większość fabryk można zaimportować z głównego punktu wejścia pakietu
(`@omnitron-dev/netron-browser`). Dwa narzędzia pomocnicze **błędów** uwierzytelniania
znajdują się wyłącznie w podścieżce `/middleware` — zaznaczono to poniżej.

### `createAuthMiddleware` {#createauthmiddleware}

Dołącza token uwierzytelniania do żądań wychodzących w etapie **pre-request**.
Parametr `tokenProvider` jest wymagany; cała reszta jest opcjonalna.
Dla trybu ciasteczkowego T#176 można przekazać strategię `transport` (bearer / cookie / hybrid);
w razie jej pominięcia na podstawie starszych opcji `headerName` / `tokenPrefix` tworzony jest syntetyczny transport typu bearer.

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
| `transport` | bearer (syntetyczny) | Strategia `IClientTokenTransport`; tryby cookie/hybrid ustawiają `credentials: 'include'` |
| `headerName` | `'Authorization'` | Starsza opcja tylko dla bearer; ignorowana, gdy podano `transport` |
| `tokenPrefix` | `'Bearer '` | Starsza opcja tylko dla bearer; ignorowana, gdy podano `transport` |
| `skipServices` | `[]` | Nazwy usług do pominięcia |
| `skipMethods` | `[]` | Pary `service.method` do pominięcia |

Narzędzia pomocnicze dla dostawcy tokenów:

- `SimpleTokenProvider(token | () => string | null)` — opakowuje
  statyczny ciąg znaków lub funkcję pobierającą (getter).
- `StorageTokenProvider(storage, key)` — odczytuje token z
  `localStorage` / `sessionStorage`.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> Importuj z **podścieżki `/middleware`** —
> `@omnitron-dev/netron-browser/middleware`. Te dwa narzędzia pomocnicze nie są
> reeksportowane z głównego punktu wejścia pakietu.

Middleware etapu **error** obsługujące błędy uwierzytelniania: przy kodzie 401
odświeża token za pomocą `AuthenticationClient` i sygnalizuje
ponowienie próby (transport HTTP wysyła żądanie ponownie jeden raz); kody 403 i 429 są przekazywane
przez wywołania zwrotne (callbacki). Zarejestruj je na etapie `ERROR`.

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
| `onSessionExpired` | — | Wywoływane przy kodzie 401, gdy odświeżenie się nie powiedzie |
| `onAccessDenied` | — | Wywoływane przy kodzie 403 z `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | Wywoływane przy kodzie 429 z `retryAfter` w sekundach |
| `maxRetries` | `1` | Maksymalna liczba prób odświeżenia i ponowienia |
| `retryStatusCodes` | `[401]` | Kody statusu wyzwalające odświeżenie i ponowienie |
| `emitEvents` | `true` | Emitowanie zdarzeń na kliencie auth |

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

Podścieżka `/middleware` eksportuje również funkcje klasyfikujące `isAuthError(error)`
oraz `isRateLimitError(error)`, a także stałe nazw zdarzeń `AuthErrorEvents`
emitowanych, gdy `emitEvents: true`.

### `createLoggingMiddleware` {#createloggingmiddleware}

Loguje żądania, odpowiedzi i błędy. Opakowuje wszystkie trzy etapy
wokół `next()`.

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
| `logRequestPayload` | `false` | Dołącza `ctx.args` — unikaj na produkcji |
| `logResponsePayload` | `false` | Dołącza `ctx.response.data` |
| `skipServices` / `skipMethods` | `[]` | Listy pominięć |

Eksportowane są również: interfejs `Logger`, klasa `ConsoleLogger` oraz
typ `LogLevel`.

### `createTimingMiddleware` {#createtimingmiddleware}

Mierzy czas trwania wywołania za pomocą API `performance`, zapisuje dane w
kolektorze i może oznaczać wolne wywołania.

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
| `collector` | — | `MetricsCollector`; w pakiecie dostarczony jest `InMemoryMetricsCollector` |
| `onMeasure` | — | `(metrics: PerformanceMetrics) => void` dla każdego wywołania |
| `slowThreshold` | — | Próg w ms dla callbacka wolnego wywołania |
| `onSlowRequest` | console.warn | Wywoływane, gdy `duration > slowThreshold` |
| `skipServices` / `skipMethods` | `[]` | Listy pominięć |

Eksportowane są także: typy `MetricsCollector` / `PerformanceMetrics` oraz
`InMemoryMetricsCollector` (z głównego punktu wejścia pakietu). Do obserwowania emitowanych
wpisów `performance.measure` służy również `createPerformanceObserver(cb)`,
który jest eksportowany wyłącznie z podścieżki `/middleware`
(`@omnitron-dev/netron-browser/middleware`), a nie z głównego punktu wejścia pakietu.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Middleware etapu **error**, które normalizuje rzucane błędy do spójnej
struktury `NormalizedError` i (opcjonalnie) mapuje kody na
komunikaty zrozumiałe dla użytkownika.

```typescript
import {
  createErrorTransformMiddleware,
  CommonErrorMessages,
} from '@omnitron-dev/netron-browser';

client.use(createErrorTransformMiddleware({
  errorMessages: CommonErrorMessages,
  includeStack:  false,
  onError: (normalized) => Sentry.captureException(normalized),
}));
```

| Opcja | Domyślnie | Uwagi |
| ------ | ------- | ----- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | Wywoływane ze znormalizowanym błędem |
| `includeStack` | `true` | Dołącza `error.stack` |
| `includeContext` | `true` | Dołącza `service` / `method` |
| `errorMessages` | `{}` | Mapa kod błędu → komunikat |
| `skipServices` / `skipMethods` | `[]` | Listy pominięć |

Eksportowane są także: `defaultErrorTransformer`, `CommonErrorMessages`
oraz strażniki typów `isRetryableError`, `isClientError`,
`isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Middleware etapu pre-request dla uwierzytelniania w trybie ciasteczkowym (T#176). Odczytuje
ciasteczko CSRF i powiela je w nagłówku `X-CSRF-Token`
(wzorzec double-submit). Poza przeglądarką lub przed ustawieniem ciasteczka nie wykonuje żadnej operacji (no-op).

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
| `headerName` | `'X-CSRF-Token'` | Nagłówek, w którym ma zostać powielone |
| `skipMethods` | `[]` | Pary `service.method` zwolnione przez serwer |

Zarejestruj je razem z `createAuthMiddleware`, gdy używasz
transportu tokenów w ciasteczkach; tryb bearer go nie potrzebuje.

## Własne middleware {#custom-middleware}

Działa dowolna funkcja `(ctx, next)`. Odczytuj/zapisuj `ctx.request.headers`
przed `next()`, a po nim sprawdzaj `ctx.response` / `ctx.error`.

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

**Pominięcie transportu przy trafieniu w pamięć podręczną** (ustaw `skipRemaining` i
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

**Tagowanie błędów dla Sentry** (zarejestruj na etapie `ERROR`):

```typescript
import { MiddlewareStage } from '@omnitron-dev/netron-browser';

const sentryMiddleware: MiddlewareFunction = async (ctx, next) => {
  try {
    await next();
  } catch (error) {
    Sentry.withScope((scope) => {
      scope.setTag('rpc.service', ctx.service);
      scope.setTag('rpc.method',  ctx.method);
      scope.setContext('rpc', { args: ctx.args });
      Sentry.captureException(error);
    });
    throw error;                   // re-throw
  }
};

client.use(sentryMiddleware, { name: 'sentry', priority: 200 }, MiddlewareStage.ERROR);
```

**Ograniczenie do określonych usług/metod** przez konfigurację:

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /\.(create|update|delete)$/,
});
```

## Reguły kolejności wykonywania {#ordering-rules}

W obrębie etapu niższa wartość `priority` uruchamia się jako pierwsza (domyślnie `100`).
Middleware przypisane do usług i metod są łączone z globalnymi
middleware, a cały zbiór jest ponownie sortowany według priorytetu. Typowa
kolejność:

| Etap | Priorytet | Middleware | Dlaczego |
| ----- | -------- | ---------- | --- |
| pre-request | 10 | Auth | Dołącza token przed transportem |
| pre-request | 20 | CSRF | Dołącza nagłówek CSRF (tryb ciasteczkowy) |
| pre-request | 30 | Timing (start) | Obejmuje wywołanie w nawias czasowy |
| pre-request | 50 | Tenant / context | Inne atrybuty żądania |
| post-response | 30 | Logging | Końcowy wpis w logu |
| post-response | 50 | Timing (record) | Rejestruje opóźnienie |
| error | 10 | Auth error handler | Odświeża i ponawia przy 401 |
| error | 100 | Error transform | Normalizuje rzucony błąd |
| error | 200 | Sentry | Raportuje, a następnie rzuca ponownie |

## Co nie jest middleware {#not-middleware}

Niektóre mechanizmy, które *wyglądają* jak middleware, są skonfigurowane
w innym miejscu tego pakietu — nie szukaj dla nich fabryk
middleware.

### Ponawianie prób — opcja `HttpClient` {#retry--an-httpclient-option}

Ponawianie żądań (retry) **nie jest** middleware. To wbudowana
opcja `HttpClient`: ustaw `retry: true` oraz `maxRetries`. Opóźnienie (backoff)
rośnie wykładniczo (`2^n × 1000ms`) i dotyczy **wyłącznie transportu HTTP**.

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});
```

Zobacz [Klient przeglądarkowy](./browser.md), aby poznać pełny zestaw opcji klienta.

### Wyłącznik (circuit breaker) i buforowanie — płynny interfejs HTTP {#circuit-breaking--caching--the-fluent-http-interface}

Wyłącznik (circuit-breaking) i buforowanie odpowiedzi (caching) znajdują się w **zaawansowanym
płynnym (fluent) interfejsie HTTP** (`HttpRemotePeer` / `FluentInterface`,
ta sama powierzchnia API co w `@omnitron-dev/netron-http-core`), a nie w
potoku middleware:

- **Buforowanie** — `HttpCacheManager`, `CacheOptions` (oraz
  płynny builder `.cache({ ... })` dla pojedynczego wywołania).
- **Wyłącznik (circuit breaking)** — `CircuitBreakerOptions`.
- **Płynne ponawianie prób** — `RetryOptions` z polem `attempts`
  (np. `.retry({ attempts: 3 })`). Zwróć uwagę, że pole `attempts` to
  opcja *płynnego* ponawiania prób — nie ma ono związku z opcjami
  `retry`/`maxRetries` klienta `HttpClient` powyżej, a middleware ponawiania prób nie istnieje.

Są one eksportowane z głównego punktu wejścia pakietu do zaawansowanych zastosowań
(`HttpCacheManager`, `RetryManager`, `FluentInterface`,
`CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Są one
opisane przy płynnym interfejsie, a nie tutaj.

## Dobre praktyki {#best-practices}

- **Zawsze używaj `await next()`.** Wywołanie typu fire-and-forget psuje kolejność i
  powoduje utratę odpowiedzi lub błędu.
- **Zainicjuj `ctx.request.headers` przed zapisem.** Oba obiekty mogą mieć wartość
  `undefined` (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Rzucaj błąd ponownie w middleware błędów**, chyba że faktycznie go obsługujesz i odzyskujesz stan —
  połknięcie błędu ukrywa awarie.
- **Nazywaj swoje middleware.** `config.name` pojawia się w
  metrykach poszczególnych middleware w potoku (`getMetrics()`).
- **Nie loguj ładunków (payloads) na produkcji.** Pozostaw `logRequestPayload`
  wyłączone albo użyj `skipServices` / `skipMethods` dla wrażliwych wywołań.

## Zobacz też {#see-also}

- [Klient przeglądarkowy](./browser.md) — opcje `HttpClient`, w tym `retry` / `maxRetries`
- [Uwierzytelnianie](./auth.md) — `AuthenticationClient`, transporty tokenów, tryb ciasteczkowy
- [Obsługa błędów](./errors.md) — typy i kody błędów
- [Transporty](./transports.md) — co opakowuje middleware
