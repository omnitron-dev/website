---
sidebar_position: 5
id: "pl/frontend/netron/middleware"
slug: "/pl/docs/frontend/netron/middleware"
title: "Oprogramowanie pośredniczące (Middleware)"
description: "Trzyetapowy potok middleware, wbudowane funkcje i własne rozszerzenia."
locale: "pl"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "18ff2a1c752fa0cf"
---

# Oprogramowanie pośredniczące (Middleware) {#middleware}

Potok middleware otacza każde wywołanie RPC — obsługuje uwierzytelnianie, logowanie, pomiar czasu, transformację błędów, ochronę CSRF oraz własne hooki. Składa się z trzech etapów, w ramach których funkcje wykonywane są według priorytetu.

Middleware w pakiecie `@omnitron-dev/netron-browser` to **funkcje fabrykujące zwracające `MiddlewareFunction`** — nie występują tu klasy middleware. Rejestruje się je na instancji `HttpClient` lub `WebSocketClient` (nie na `NetronClient` — zobacz [Rejestrowanie middleware](#registering-middleware)).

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

| Etap | Stała | Kiedy się uruchamia | Typowe zastosowania |
| ---- | ----- | ------------------- | ------------------- |
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | Przed wywołaniem transportu | Dołączenie nagłówka auth, dołączenie tokena CSRF, rozpoczęcie pomiaru czasu |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | Po udanym wywołaniu transportu | Logowanie/pomiar odpowiedzi, odczyt nagłówków odpowiedzi |
| `error` | `MiddlewareStage.ERROR` | Gdy transport rzuci wyjątek | Odświeżenie tokena i ponowienie (auth), transformacja błędów |

W obrębie danego etapu niższa wartość `priority` uruchamia się jako pierwsza (domyślnie `100`). Etap błędów uruchamia Twoje middleware obsługi błędów; w transporcie HTTP middleware sygnalizujące ponowienie uwierzytelniania wyzwala dokładnie **jedno** ponowne wysłanie żądania (zobacz [`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Ponawianie żądań, buforowanie i mechanizmy circuit-breaking **nie** są realizowane jako middleware w tym pakiecie — zobacz [Czego nie obsługuje middleware](#not-middleware).

## Struktura middleware {#middleware-shape}

Middleware to zwykła funkcja: `(ctx, next) => …`. Wywołaj `await next()`, aby uruchomić pozostałą część łańcucha.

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

Konfiguracja pojedynczego middleware (`MiddlewareConfig`, wszystkie pola opcjonalne z wyjątkiem `name`):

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

Metoda `client.use(middleware, config?, stage?)` rejestruje middleware i zwraca `this` (umożliwiając wywołania łańcuchowe). Jest dostępna w `HttpClient` oraz `WebSocketClient`. Parametr `stage` przyjmuje domyślnie wartość `MiddlewareStage.PRE_REQUEST`.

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

Możesz też zbudować potok z wyprzedzeniem i przekazać go w opcjach. Opcja `middleware` to **pojedynczy** obiekt `IMiddlewareManager` (instancja `MiddlewarePipeline`) — **nie tablica**:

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

**`createClient()` / `NetronClient` nie posiada opcji middleware.** Wysokopoziomowe API `createClient()` / `NetronClient` **nie** udostępnia opcji konfiguracji middleware. Aby zarejestrować middleware, utwórz bezpośrednio `HttpClient` lub `WebSocketClient` i użyj `.use(...)` (lub powyższej opcji potoku `middleware`).

## Wbudowane middleware {#built-in-middleware}

Większość funkcji fabrykujących można zaimportować z głównego punktu wejścia pakietu (`@omnitron-dev/netron-browser`). Dwa narzędzia pomocnicze do obsługi **błędów** uwierzytelniania znajdują się wyłącznie w podścieżce `/middleware` — oznaczono je w odpowiednich sekcjach.

### `createAuthMiddleware` {#createauthmiddleware}

Dołącza token uwierzytelniający do wychodzących żądań na etapie **pre-request**. Wymagany jest parametr `tokenProvider`; pozostałe opcje są opcjonalne. Można przekazać strategię `transport` (bearer / cookie / hybrid) dla trybu cookie (T#176); w przypadku jej pominięcia na podstawie starszych opcji `headerName` / `tokenPrefix` tworzony jest syntetyczny transport typu bearer.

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

| Opcja | Wartość domyślna | Uwagi |
| ----- | ---------------- | ----- |
| `tokenProvider` | — | **Wymagane.** `{ getToken(): string \| null \| Promise<string \| null>; getTokenType?(): string }` |
| `transport` | bearer (syntetyczny) | Strategia `IClientTokenTransport`; tryby cookie/hybrid ustawiają `credentials: 'include'` |
| `headerName` | `'Authorization'` | Starsza opcja tylko dla bearer; ignorowana, gdy podano `transport` |
| `tokenPrefix` | `'Bearer '` | Starsza opcja tylko dla bearer; ignorowana, gdy podano `transport` |
| `skipServices` | `[]` | Nazwy usług do pominięcia |
| `skipMethods` | `[]` | Pary `service.method` do pominięcia |

Narzędzia pomocnicze dla dostawców tokenów:

- `SimpleTokenProvider(token | () => string | null)` — opakowuje statyczny ciąg znaków lub funkcję pobierającą (getter).
- `StorageTokenProvider(storage, key)` — odczytuje token z `localStorage` / `sessionStorage`.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> Importuj z **podścieżki `/middleware`** — `@omnitron-dev/netron-browser/middleware`. Te dwa narzędzia pomocnicze nie są reeksportowane z głównego punktu wejścia pakietu.

Middleware etapu **error** obsługujące błędy uwierzytelniania: przy kodzie 401 odświeża token za pomocą `AuthenticationClient` i sygnalizuje ponowienie żądania (transport HTTP ponawia wysyłkę jeden raz); błędy 403 oraz 429 są przekazywane przez wywołania zwrotne (callbacks). Zarejestruj je na etapie `ERROR`.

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

| Opcja | Wartość domyślna | Uwagi |
| ----- | ---------------- | ----- |
| `authClient` | — | **Wymagane.** Instancja `AuthenticationClient` używana do odświeżania |
| `onSessionExpired` | — | Wywoływane przy 401, gdy odświeżenie tokena się nie powiedzie |
| `onAccessDenied` | — | Wywoływane przy 403 z `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | Wywoływane przy 429 z parametrem `retryAfter` w sekundach |
| `maxRetries` | `1` | Maksymalna liczba prób odświeżenia i ponowienia |
| `retryStatusCodes` | `[401]` | Kody statusu wyzwalające odświeżenie i ponowienie |
| `emitEvents` | `true` | Emitowanie zdarzeń w kliencie uwierzytelniania |

Dostępna jest również wersja skrócona:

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

Podścieżka `/middleware` eksportuje również funkcje klasyfikujące `errorStatus(error)`, `isAuthError(error)` oraz `isRateLimitError(error)` (`errorStatus` i `isAuthError` są również reeksportowane z `@omnitron-dev/prism/netron`), a także stałe nazw zdarzeń `AuthErrorEvents` emitowanych przy `emitEvents: true`.

### `createLoggingMiddleware` {#createloggingmiddleware}

Loguje żądania, odpowiedzi oraz błędy. Opakowuje wszystkie trzy etapy wokół wywołania `next()`.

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

| Opcja | Wartość domyślna | Uwagi |
| ----- | ---------------- | ----- |
| `logger` | `new ConsoleLogger()` | Dowolny `Logger` (`debug`/`info`/`warn`/`error`) |
| `requestLogLevel` | `'info'` | `LogLevel` |
| `responseLogLevel` | `'info'` | `LogLevel` |
| `errorLogLevel` | `'error'` | `LogLevel` |
| `logRequestPayload` | `false` | Dołączaj `ctx.args` — unikaj na produkcji |
| `logResponsePayload` | `false` | Dołączaj `ctx.response.data` |
| `skipServices` / `skipMethods` | `[]` | Listy wykluczeń |

Eksportowane są także: interfejs `Logger`, klasa `ConsoleLogger` oraz typ `LogLevel`.

### `createTimingMiddleware` {#createtimingmiddleware}

Mierzy czas trwania wywołania za pomocą API `performance`, zapisuje wyniki w kolektorze i może sygnalizować wolne żądania.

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

| Opcja | Wartość domyślna | Uwagi |
| ----- | ---------------- | ----- |
| `collector` | — | `MetricsCollector`; dostępny jest wbudowany `InMemoryMetricsCollector` |
| `onMeasure` | — | `(metrics: PerformanceMetrics) => void` dla każdego wywołania |
| `slowThreshold` | — | Próg w ms dla callbacka wolnych żądań |
| `onSlowRequest` | console.warn | Wywoływane, gdy `duration > slowThreshold` |
| `skipServices` / `skipMethods` | `[]` | Listy wykluczeń |

Eksportowane są również: typy `MetricsCollector` / `PerformanceMetrics` oraz `InMemoryMetricsCollector` (z głównego punktu wejścia pakietu). Do obserwowania emitowanych wpisów `performance.measure` służy funkcja `createPerformanceObserver(cb)`, która jest eksportowana wyłącznie z podścieżki `/middleware` (`@omnitron-dev/netron-browser/middleware`), a nie z głównego punktu wejścia pakietu.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Middleware etapu **error**, które normalizuje rzucane błędy do spójnej struktury `NormalizedError` oraz (opcjonalnie) mapuje kody błędów na komunikaty przeznaczone dla użytkownika.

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

| Opcja | Wartość domyślna | Uwagi |
| ----- | ---------------- | ----- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | Wywoływane ze znormalizowanym błędem |
| `includeStack` | `true` | Dołącz `error.stack` |
| `includeContext` | `true` | Dołącz `service` / `method` |
| `errorMessages` | `{}` | Mapa kod błędu → komunikat |
| `skipServices` / `skipMethods` | `[]` | Listy wykluczeń |

Eksportowane są również: `defaultErrorTransformer`, `CommonErrorMessages` oraz funkcje sprawdzające (guards) `isRetryableError`, `isClientError`, `isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Middleware etapu pre-request dla uwierzytelniania w trybie cookie (T#176). Odczytuje ciasteczko CSRF i przesyła jego wartość w nagłówku `X-CSRF-Token` (wzorzec double-submit). Poza przeglądarką lub przed ustawieniem ciasteczka nie wykonuje żadnej operacji.

```typescript
import { createCsrfMiddleware } from '@omnitron-dev/netron-browser';

client.use(createCsrfMiddleware({
  // cookieName: 'omni_csrf',   // default
  // headerName: 'X-CSRF-Token', // default
  skipMethods: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
}));
```

| Opcja | Wartość domyślna | Uwagi |
| ----- | ---------------- | ----- |
| `cookieName` | `'omni_csrf'` | Ciasteczko CSRF do odczytu |
| `headerName` | `'X-CSRF-Token'` | Nagłówek, w którym wartość jest odsyłana |
| `skipMethods` | `[]` | Pary `service.method` wyłączone po stronie serwera |

Rejestruj to middleware razem z `createAuthMiddleware`, gdy korzystasz z transportu tokenów w ciasteczkach; tryb bearer go nie potrzebuje.

## Własne middleware {#custom-middleware}

Zadziała dowolna funkcja `(ctx, next)`. Odczytuj lub modyfikuj `ctx.request.headers` przed wywołaniem `next()`; sprawdzaj `ctx.response` / `ctx.error` po jego zakończeniu.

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

**Pomiń transport przy trafieniu w pamięć podręczną (cache hit)** (ustaw `skipRemaining` i wypełnij `ctx.response`):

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

**Ogranicz działanie do konkretnych usług/metod** poprzez konfigurację:

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /\.(create|update|delete)$/,
});
```

## Zasady kolejności wykonywania {#ordering-rules}

W obrębie jednego etapu niższa wartość `priority` uruchamia się jako pierwsza (domyślnie `100`). Middleware przypisane do konkretnych usług i metod są łączone z middleware globalnymi, a cały zestaw jest ponownie sortowany według priorytetu. Typowa kolejność:

| Etap | Priorytet | Middleware | Dlaczego |
| ---- | --------- | ---------- | -------- |
| pre-request | 10 | Auth | Dołączenie tokena przed transportem |
| pre-request | 20 | CSRF | Dołączenie nagłówka CSRF (tryb cookie) |
| pre-request | 30 | Timing (start) | Objęcie wywołania pomiarem czasu |
| pre-request | 50 | Tenant / kontekst | Pozostałe atrybuty żądania |
| post-response | 30 | Logging | Końcowy wpis w logach |
| post-response | 50 | Timing (zapis) | Rejestracja opóźnienia |
| error | 10 | Obsługa błędów Auth | Odświeżenie tokena i ponowienie przy 401 |
| error | 100 | Transformacja błędów | Normalizacja rzuconego błędu |
| error | 200 | Sentry | Zgłoszenie błędu i ponowne rzucenie wyjątku |

## Czego nie obsługuje middleware {#not-middleware}

Niektóre mechanizmy, które *wyglądają* jak middleware, konfiguruje się w tym pakiecie w innym miejscu — nie szukaj dla nich funkcji fabrykujących middleware.

### Ponawianie żądań — opcja `HttpClient` {#retry--an-httpclient-option}

Ponawianie żądań **nie** jest middleware. Jest to wbudowana opcja `HttpClient`: ustaw `retry: true` oraz `maxRetries`. Czas oczekiwania rośnie wykładniczo (`2^n × 1000ms`) i dotyczy **wyłącznie transportu HTTP**.

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});
```

Pełną listę opcji klienta znajdziesz w dokumencie [Klient przeglądarkowy](./browser.md).

### Bezpieczniki i buforowanie — płynny interfejs HTTP {#circuit-breaking--caching--the-fluent-http-interface}

Mechanizm circuit-breaking oraz buforowanie odpowiedzi (caching) działają w **zaawansowanym płynnym interfejsie HTTP** (`HttpRemotePeer` / `FluentInterface`, ta sama warstwa co w `@omnitron-dev/netron-http-core`), a nie w potoku middleware:

- **Buforowanie (Caching)** — `HttpCacheManager`, `CacheOptions` (oraz wywoływany dla pojedynczych żądań płynny builder `.cache({ ... })`).
- **Circuit breaking** — `CircuitBreakerOptions`.
- **Płynne ponawianie (Fluent retry)** — `RetryOptions` z polem `attempts` (np. `.retry({ attempts: 3 })`). Pamiętaj, że pole `attempts` należy do opcji *płynnego* ponawiania — nie ma ono związku z opcjami `retry`/`maxRetries` w `HttpClient` opisanymi wyżej i nie istnieje żadne middleware do ponawiania żądań.

Są one eksportowane z głównego punktu wejścia pakietu do zaawansowanych zastosowań (`HttpCacheManager`, `RetryManager`, `FluentInterface`, `CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Zostały opisane w dokumentacji płynnego interfejsu, a nie tutaj.

## Dobre praktyki {#best-practices}

- **Zawsze używaj `await next()`.** Wywołania typu fire-and-forget zaburzają kolejność i gubią odpowiedź lub błąd.
- **Zainicjalizuj `ctx.request.headers` przed zapisem.** Oba obiekty mogą mieć wartość `undefined` (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Rzuć błąd ponownie w middleware błędów**, chyba że rzeczywiście udało Ci się go obsłużyć i naprawić — wyciszenie błędu ukrywa awarie.
- **Nadawaj nazwy swoim middleware.** Pole `config.name` pojawia się w metrykach potoku dla poszczególnych middleware (`getMetrics()`).
- **Nie loguj ładunków (payloads) na produkcji.** Pozostaw `logRequestPayload` wyłączone albo użyj `skipServices` / `skipMethods` dla wrażliwych wywołań.

## Zobacz także {#see-also}

- [Klient przeglądarkowy](./browser.md) — opcje `HttpClient`, w tym `retry` / `maxRetries`
- [Uwierzytelnianie](./auth.md) — `AuthenticationClient`, transporty tokenów, tryb cookie
- [Obsługa błędów](./errors.md) — typy i kody błędów
- [Transporty](./transports.md) — co dokładnie opakowuje middleware
