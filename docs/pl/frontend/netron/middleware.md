---
sidebar_position: 5
id: "pl/frontend/netron/middleware"
slug: "/pl/docs/frontend/netron/middleware"
title: "Oprogramowanie pośredniczące (Middleware)"
description: "Trzyetapowy potok middleware, wbudowane funkcje pośredniczące i własny middleware."
locale: "pl"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "3e036e78e9d56e14"
---

# Oprogramowanie pośredniczące (Middleware) {#middleware}

Potok middleware otacza każde wywołanie RPC — odpowiada za
uwierzytelnianie, logowanie, pomiar czasu, transformację błędów,
ochronę CSRF oraz własne hooki. Składa się z trzech etapów, w
ramach których obowiązuje priorytetyzacja.

Middleware w pakiecie `@omnitron-dev/netron-browser` to **funkcje
fabrykujące zwracające `MiddlewareFunction`** — nie występują tu klasy
middleware. Rejestruje się je w instancji `HttpClient` lub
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

| Etap | Stała | Kiedy działa | Typowe zastosowania |
| ---- | ----- | ------------ | ------------------- |
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | Przed wywołaniem transportu | Dołączenie nagłówka uwierzytelniania, dołączenie tokena CSRF, rozpoczęcie pomiaru czasu |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | Po udanym wywołaniu transportu | Logowanie/pomiar odpowiedzi, odczyt nagłówków odpowiedzi |
| `error` | `MiddlewareStage.ERROR` | Gdy transport rzuci wyjątek | Odświeżenie tokena i ponowienie próby (auth), transformacja błędów |

W obrębie danego etapu niższa wartość `priority` wykonywana jest jako
pierwsza (domyślnie `100`). Etap błędów uruchamia zarejestrowane
middleware obsługi błędów; w transporcie HTTP middleware sygnalizujący
ponowienie uwierzytelniania wyzwala dokładnie **jedno** ponowne wysłanie
żądania (zobacz
[`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Ponawianie prób, buforowanie (caching) oraz wyłączniki automatyczne
> (circuit-breaking) **nie** są w tym pakiecie realizowane jako
> middleware — zobacz [Co nie jest middleware](#not-middleware).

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

Konfiguracja pojedynczego middleware (`MiddlewareConfig`, wszystkie pola
opcjonalne poza `name`):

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

Metoda `client.use(middleware, config?, stage?)` rejestruje middleware i
zwraca `this` (umożliwiając łączenie wywołań w łańcuch). Jest dostępna
w `HttpClient` oraz `WebSocketClient`. Parametr `stage` przyjmuje
domyślnie wartość `MiddlewareStage.PRE_REQUEST`.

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

Możesz też zbudować potok z góry i przekazać go jako opcję. Opcja
`middleware` przyjmuje **pojedynczy** obiekt `IMiddlewareManager`
(instancję `MiddlewarePipeline`) — **nie tablicę**:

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

**`createClient()` / `NetronClient` nie udostępnia opcji middleware.**
Wysokopoziomowe API `createClient()` / `NetronClient` **nie** zawiera
opcji middleware. Aby zarejestrować middleware, utwórz bezpośrednio
instancję `HttpClient` lub `WebSocketClient` i użyj `.use(...)` (albo
powyższej opcji potoku `middleware`).

## Wbudowane middleware {#built-in-middleware}

Większość funkcji fabrykujących można zaimportować z głównego punktu
wejścia pakietu (`@omnitron-dev/netron-browser`). Dwa helpery
obsługujące **błędy** uwierzytelniania znajdują się wyłącznie w
podścieżce `/middleware` — są one oznaczone poniżej.

### `createAuthMiddleware` {#createauthmiddleware}

Dołącza token uwierzytelniania do wychodzących żądań na etapie
**pre-request**. Parametr `tokenProvider` jest wymagany; wszystkie
pozostałe są opcjonalne. Można przekazać strategię `transport`
(bearer / cookie / hybrid) dla trybu cookie (T#176); w przypadku jej
braku transport bearer jest syntetyzowany na podstawie starszych opcji
`headerName` / `tokenPrefix`.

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
| `tokenProvider` | — | **Wymagana.** `{ getToken(): string \| null \| Promise<string \| null>; getTokenType?(): string }` |
| `transport` | bearer (syntetyzowany) | Strategia `IClientTokenTransport`; tryby cookie/hybrid ustawiają `credentials: 'include'` |
| `headerName` | `'Authorization'` | Starsza opcja tylko dla bearer; ignorowana, gdy podano `transport` |
| `tokenPrefix` | `'Bearer '` | Starsza opcja tylko dla bearer; ignorowana, gdy podano `transport` |
| `skipServices` | `[]` | Nazwy usług do pominięcia |
| `skipMethods` | `[]` | Pary `service.method` do pominięcia |

Helpery dostawcy tokenów:

- `SimpleTokenProvider(token | () => string | null)` — opakowuje
  statyczny ciąg znaków lub funkcję pobierającą.
- `StorageTokenProvider(storage, key)` — odczytuje token z
  `localStorage` / `sessionStorage`.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> Importuj z **podścieżki `/middleware`** —
> `@omnitron-dev/netron-browser/middleware`. Te dwa helpery nie są
> ponownie eksportowane z głównego punktu wejścia pakietu.

Middleware etapu **error**, które obsługuje błędy uwierzytelniania: przy
kodzie 401 odświeża token za pomocą `AuthenticationClient` i sygnalizuje
ponowienie (transport HTTP ponawia wysłanie raz); kody 403 oraz 429 są
przekazywane przez wywołania zwrotne (callbacki). Zarejestruj je na
etapie `ERROR`.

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
| `authClient` | — | **Wymagana.** `AuthenticationClient` używany do odświeżania |
| `onSessionExpired` | — | Wywoływana przy kodzie 401, gdy odświeżenie się nie powiedzie |
| `onAccessDenied` | — | Wywoływana przy kodzie 403 z `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | Wywoływana przy kodzie 429 z parametrem `retryAfter` w sekundach |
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

### `createLoggingMiddleware` {#createloggingmiddleware}

Loguje żądania, odpowiedzi oraz błędy. Obejmuje wszystkie trzy etapy
wokół wywołania `next()`.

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
| `logRequestPayload` | `false` | Dołącza `ctx.args` — unikaj na produkcji |
| `logResponsePayload` | `false` | Dołącza `ctx.response.data` |
| `skipServices` / `skipMethods` | `[]` | Listy wykluczeń |

Eksportowane są również: interfejs `Logger`, klasa `ConsoleLogger` oraz
typ `LogLevel`.

### `createTimingMiddleware` {#createtimingmiddleware}

Mierzy czas trwania wywołania za pomocą interfejsu `performance` API,
zapisuje metryki w kolektorze i może oznaczać wolne żądania.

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
| `collector` | — | `MetricsCollector`; dostępny jest `InMemoryMetricsCollector` |
| `onMeasure` | — | `(metrics: PerformanceMetrics) => void` dla każdego wywołania |
| `slowThreshold` | — | Próg w ms dla wywołania zwrotnego wolnych żądań |
| `onSlowRequest` | console.warn | Wywoływana, gdy `duration > slowThreshold` |
| `skipServices` / `skipMethods` | `[]` | Listy wykluczeń |

Eksportowane są również: typy `MetricsCollector` / `PerformanceMetrics`
oraz klasa `InMemoryMetricsCollector` (z głównego punktu wejścia
pakietu). Do obserwowania emitowanych wpisów `performance.measure`
służy dodatkowo `createPerformanceObserver(cb)`, który jest eksportowany
wyłącznie z podścieżki `/middleware`
(`@omnitron-dev/netron-browser/middleware`), a nie z głównego punktu
wejścia pakietu.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Middleware etapu **error**, które normalizuje rzucone błędy do spójnej
struktury `NormalizedError` i (opcjonalnie) mapuje kody na komunikaty
przeznaczone dla użytkownika.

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
| `onError` | — | Wywoływana ze znormalizowanym błędem |
| `includeStack` | `true` | Dołącza `error.stack` |
| `includeContext` | `true` | Dołącza `service` / `method` |
| `errorMessages` | `{}` | Mapa kodu błędu → komunikat |
| `skipServices` / `skipMethods` | `[]` | Listy wykluczeń |

Eksportowane są również: `defaultErrorTransformer`,
`CommonErrorMessages` oraz funkcje zabezpieczające (type guards)
`isRetryableError`, `isClientError` i `isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Middleware etapu pre-request dla uwierzytelniania w trybie cookie
(T#176). Odczytuje plik cookie CSRF i odsyła jego wartość w nagłówku
`X-CSRF-Token` (wzorzec double-submit). Poza przeglądarką lub przed
ustawieniem pliku cookie nie wykonuje żadnej operacji (no-op).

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
| `cookieName` | `'omni_csrf'` | Plik cookie CSRF do odczytu |
| `headerName` | `'X-CSRF-Token'` | Nagłówek, w którym wartość jest odsyłana |
| `skipMethods` | `[]` | Pary `service.method` wyłączone przez serwer |

Zarejestruj je razem z `createAuthMiddleware`, gdy korzystasz z
transportu tokenów w trybie cookie; tryb bearer go nie potrzebuje.

## Własne middleware {#custom-middleware}

Działa każda funkcja o sygnaturze `(ctx, next)`. Odczytuj i zapisuj
`ctx.request.headers` przed wywołaniem `next()`; po nim sprawdzaj
`ctx.response` / `ctx.error`.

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

**Pominięcie transportu przy trafieniu w pamięć podręczną** (ustaw
`skipRemaining` i wypełnij `ctx.response`):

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

**Ograniczenie do konkretnych usług/metod** za pomocą konfiguracji:

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /\.(create|update|delete)$/,
});
```

## Zasady kolejności wykonywania {#ordering-rules}

W obrębie jednego etapu niższa wartość `priority` wykonywana jest jako
pierwsza (domyślnie `100`). Middleware przypisane do usług i metod są
łączone z middleware globalnymi, a cały zestaw jest ponownie sortowany
według priorytetu. Typowa kolejność:

| Etap | Priorytet | Middleware | Dlaczego |
| ---- | --------- | ---------- | -------- |
| pre-request | 10 | Auth | Dołączenie tokena przed wywołaniem transportu |
| pre-request | 20 | CSRF | Dołączenie nagłówka CSRF (tryb cookie) |
| pre-request | 30 | Timing (start) | Objęcie pomiarem całego wywołania |
| pre-request | 50 | Tenant / context | Inne atrybuty żądania |
| post-response | 30 | Logging | Końcowy wpis w logach |
| post-response | 50 | Timing (record) | Zapisanie czasu opóźnienia |
| error | 10 | Auth error handler | Odświeżenie i ponowienie próby przy 401 |
| error | 100 | Error transform | Normalizacja rzuconego błędu |
| error | 200 | Sentry | Raportowanie, a następnie ponowne rzucenie błędu |

## Co nie jest middleware {#not-middleware}

Niektóre mechanizmy, które *wyglądają* jak middleware, są w tym
pakiecie konfigurowane w innych miejscach — nie szukaj dla nich funkcji
fabrykujących middleware.

### Ponawianie prób — opcja `HttpClient` {#retry--an-httpclient-option}

Ponawianie żądań **nie** jest middleware. Jest to wbudowana opcja
`HttpClient`: ustaw `retry: true` oraz `maxRetries`. Opóźnienie rośnie
wykładniczo (`2^n × 1000ms`) i dotyczy **wyłącznie transportu HTTP**.

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});
```

Pełną listę opcji klienta znajdziesz w dokumencie
[Klient przeglądarkowy](./browser.md).

### Wyłącznik automatyczny (circuit breaker) i buforowanie — płynny interfejs HTTP {#circuit-breaking--caching--the-fluent-http-interface}

Wyłącznik automatyczny oraz buforowanie odpowiedzi znajdują się w
**zaawansowanym płynnym interfejsie HTTP** (`HttpRemotePeer` /
`FluentInterface`, ta sama powierzchnia API co w
`@omnitron-dev/netron-http-core`), a nie w potoku middleware:

- **Buforowanie** — `HttpCacheManager`, `CacheOptions` (oraz
  konfigurator wywołania `.cache({ ... })` w płynnym interfejsie).
- **Wyłącznik automatyczny** — `CircuitBreakerOptions`.
- **Płynne ponawianie prób** — `RetryOptions` z polem `attempts`
  (np. `.retry({ attempts: 3 })`). Zwróć uwagę, że to pole `attempts`
  jest opcją *płynnego* ponawiania prób — nie ma ono związku z
  opcjami `retry`/`maxRetries` klasy `HttpClient` opisanymi wyżej i nie
  istnieje osobne middleware do ponawiania prób.

Elementy te są eksportowane z głównego punktu wejścia pakietu do
zaawansowanych zastosowań (`HttpCacheManager`, `RetryManager`,
`FluentInterface`, `CircuitBreakerOptions`, `CacheOptions`,
`RetryOptions`). Są one udokumentowane przy płynnym interfejsie, nie
tutaj.

## Dobre praktyki {#best-practices}

- **Zawsze używaj `await next()`.** Wywołanie typu fire-and-forget
  zaburza kolejność i powoduje utratę odpowiedzi/błędu.
- **Zainicjuj `ctx.request.headers` przed zapisem.** Oba pola mogą mieć
  wartość `undefined` (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Ponownie rzucaj wyjątek w middleware błędów**, chyba że faktycznie
  go obsługujesz i naprawiasz — połknięcie błędu ukrywa awarie.
- **Nazywaj swoje middleware.** `config.name` pojawia się w metrykach
  poszczególnych middleware w potoku (`getMetrics()`).
- **Nie loguj ładunków (payload) na produkcji.** Pozostaw
  `logRequestPayload` wyłączone lub użyj `skipServices` / `skipMethods`
  dla wrażliwych wywołań.

## Zobacz też {#see-also}

- [Klient przeglądarkowy](./browser.md) — opcje `HttpClient`, w tym `retry` / `maxRetries`
- [Uwierzytelnianie](./auth.md) — `AuthenticationClient`, transporty tokenów, tryb cookie
- [Obsługa błędów](./errors.md) — typy i kody błędów
- [Transporty](./transports.md) — warstwa otaczana przez middleware
