---
sidebar_position: 5
id: "pl/frontend/netron/middleware"
slug: "/pl/docs/frontend/netron/middleware"
title: "Funkcje middleware"
description: "Trzyetapowy potok middleware, wbudowane helpery oraz własne funkcje middleware."
locale: "pl"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "763816b799882ae3"
---

# Funkcje middleware {#middleware}

Potok middleware działa wokół każdego wywołania RPC — obsługuje uwierzytelnianie, logowanie, pomiar czasu, transformację błędów, ochronę CSRF oraz własne hooki. Składa się z trzech etapów, z priorytetami w obrębie każdego z nich.

Middleware w `@omnitron-dev/netron-browser` to **funkcje fabrykujące zwracające `MiddlewareFunction`** — nie ma tu klas middleware. Rejestruje się je na instancji `HttpClient` lub `WebSocketClient` (a nie na `NetronClient` — zobacz [Rejestrowanie middleware](#registering-middleware)).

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
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | Przed wywołaniem transportu | Dołączenie nagłówka uwierzytelniania, dołączenie tokenu CSRF, rozpoczęcie pomiaru czasu |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | Po pomyślnym wywołaniu transportu | Logowanie/pomiar odpowiedzi, odczyt nagłówków odpowiedzi |
| `error` | `MiddlewareStage.ERROR` | Gdy warstwa transportu rzuci błąd | Odświeżenie tokenu i ponowienie (auth), transformacja błędów |

W ramach etapu niższa wartość `priority` uruchamia się jako pierwsza (domyślnie `100`). `HttpClient` i `WebSocketClient` wykonują `PRE_REQUEST`, wywołanie transportu, `POST_RESPONSE` oraz `ERROR` jako **oddzielne** przebiegi potoku — middleware na etapie `PRE_REQUEST` nie otacza żądania sieciowego blokiem `try { await next(); } catch`, a na etapie `ERROR` pole `ctx.error` jest już wypełnione, natomiast `next()` nie rzuca wyjątku (wyjątki rzucone wewnątrz middleware etapu `ERROR` są przechwytywane przez `HttpClient`, aby zachować oryginalny błąd transportu). W transporcie HTTP middleware etapu `ERROR`, które sygnalizuje ponowienie uwierzytelniania, wyzwala co najwyżej **jedno** ponowne wysłanie żądania, o ile rewizja sesji `auth:revision` nie uległa zmianie **oraz** serwer zwrócił jawną kopertę Titan 401 przed wywołaniem RPC (bez pól `id`, `success` ani `data`) albo wywołanie zostało oznaczone jako `idempotent: true`. Pusty kod HTTP 401 lub błąd RPC wymagają `idempotent: true`, a błąd rzucony w middleware `POST_RESPONSE` nigdy nie ponawia udanego wywołania RPC (zobacz [`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Ponawianie prób (retry), buforowanie (caching) oraz przerywacze obwodu (circuit-breaking) **nie** są realizowane jako middleware w tym pakiecie — zobacz [Co nie jest middleware](#not-middleware).

## Struktura middleware {#middleware-shape}

Middleware to zwykła funkcja: `(ctx, next) => …`. Wywołaj `await next()`, aby uruchomić dalszą część łańcucha.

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

Konfiguracja przekazywana dla pojedynczego middleware do `client.use(mw, config?, stage?)` ma typ `Partial<MiddlewareConfig>` (każde pole, włącznie z `name`, jest opcjonalne):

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

`client.use(middleware, config?, stage?)` rejestruje middleware i zwraca `this` (umożliwiając łączenie wywołań w łańcuch). Metoda jest dostępna na `HttpClient` oraz `WebSocketClient`. Parametr `stage` przyjmuje domyślnie wartość `MiddlewareStage.PRE_REQUEST`.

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

Możesz też zbudować potok wcześniej i przekazać go w konfiguracji. Opcja `middleware` przyjmuje **pojedynczy** obiekt `IMiddlewareManager` (instancję `MiddlewarePipeline`) — **nie tablicę**:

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

**`createClient()` / `NetronClient` nie posiada opcji `middleware`.** Wysokopoziomowe API `createClient()` / `NetronClient` **nie** udostępnia opcji konfiguracji middleware. Aby zarejestrować middleware, utwórz bezpośrednio `HttpClient` lub `WebSocketClient` i użyj `.use(...)` (lub powyższej opcji potoku `middleware`).

## Wbudowane middleware {#built-in-middleware}

Większość funkcji fabrykujących można zaimportować z głównego punktu wejścia pakietu (`@omnitron-dev/netron-browser`). Dwa helpery **błędów** uwierzytelniania znajdują się wyłącznie w podścieżce `/middleware` — są one odpowiednio oznaczone w opisie.

### `createAuthMiddleware` {#createauthmiddleware}

Dołącza token uwierzytelniający do wychodzących żądań na etapie **pre-request**. Parametr `tokenProvider` jest wymagany; wszystkie pozostałe są opcjonalne. Strategię `transport` (bearer / cookie / hybrid) można przekazać dla trybu ciasteczek T#176; w przypadku jej pominięcia transport typu bearer jest tworzony syntetycznie na podstawie starszych opcji `headerName` / `tokenPrefix`.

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
| `transport` | bearer (syntetyczny) | Strategia `IClientTokenTransport`; tryby cookie/hybrid ustawiają `credentials: 'include'` |
| `headerName` | `'Authorization'` | Starsza opcja tylko dla trybu bearer; ignorowana po podaniu `transport` |
| `tokenPrefix` | `'Bearer '` | Starsza opcja tylko dla trybu bearer; ignorowana po podaniu `transport` |
| `skipServices` | `[]` | Nazwy usług do pominięcia |
| `skipMethods` | `[]` | Pary `service.method` do pominięcia |

Helpery dla dostawcy tokenu:

- `SimpleTokenProvider(token | () => string | null)` — opakowuje statyczny ciąg znaków lub funkcję pobierającą (getter).
- `StorageTokenProvider(storage, key)` — odczytuje token z `localStorage` / `sessionStorage`.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> Importuj z **podścieżki `/middleware`** — `@omnitron-dev/netron-browser/middleware`. Te dwa helpery nie są reeksportowane z głównego punktu wejścia pakietu.

Middleware etapu **error**, które obsługuje błędy uwierzytelniania: przy kodzie 401 weryfikuje, czy `auth:revision` nadal zgadza się z `authClient.getSessionRevision()` zarówno przed, jak i po wywołaniu `refreshToken()` (dzięki czemu przestarzała odpowiedź 401 z wcześniejszej sesji nigdy nie wyczyści ani nie ponowi żądania w nowszej sesji), a następnie sygnalizuje ponowienie próby. Transport HTTP ponawia wysyłkę tylko raz i wyłącznie wtedy, gdy niepowodzenie było jawną kopertą Titan 401 przed wywołaniem RPC lub wywołanie ma ustawione `idempotent: true` (puste odpowiedzi HTTP 401 i błędy RPC wymagają `idempotent: true`, a błędy w `POST_RESPONSE` nigdy nie ponawiają zatwierdzonego wywołania). Kod 403 wywołuje `onAccessDenied`, a 429 wywołuje `onRateLimited` (odczytując `error.details?.retryAfter` w sekundach lub `ctx.response?.headers?.['retry-after']`, z domyślnym czasem `60` s; nie uruchamia się dla `503` ani nie odczytuje `error.retryAfterMs`). Rejestruj je na etapie `ERROR`.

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
| `authClient` | — | **Wymagana.** Obiekt `AuthenticationClient` używany do odświeżania |
| `onSessionExpired` | — | Wywoływane przy 401, gdy odświeżenie tokenu zawiedzie |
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

Podścieżka `/middleware` eksportuje również funkcje pomocnicze do klasyfikacji błędów: `errorStatus(error)` (która sprawdza `TitanError.responseStatus` przed zmapowanym `httpStatus`), `isAuthError(error)` oraz `isRateLimitError(error)` (`errorStatus` i `isAuthError` są również reeksportowane z `@omnitron-dev/prism/netron`), a także stałe nazw zdarzeń `AuthErrorEvents` emitowane przy `emitEvents: true`.

### `createLoggingMiddleware` {#createloggingmiddleware}

Loguje metadane żądań i odpowiedzi za pomocą wrappera wokół `next()` (`try { await next(); } catch ...`). Ponieważ `PRE_REQUEST`, wysyłka transportowa, `POST_RESPONSE` i `ERROR` działają jako oddzielne przebiegi potoku, zarejestrowanie go na etapie `PRE_REQUEST` loguje przed transmisją (nie obejmuje więc opóźnienia transportu) i przechwytuje wyłącznie błędy rzucone przez kolejne middleware w tym samym przebiegu — nigdy nie odczytuje `ctx.error`. Aby logować błędy transportu lub RPC na etapie `MiddlewareStage.ERROR`, zarejestruj własne middleware błędów, które bezpośrednio odczytuje `ctx.error`.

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
| `logger` | `new ConsoleLogger()` | Dowolny obiekt `Logger` (`debug`/`info`/`warn`/`error`) |
| `requestLogLevel` | `'info'` | `LogLevel` |
| `responseLogLevel` | `'info'` | `LogLevel` |
| `errorLogLevel` | `'error'` | `LogLevel` |
| `logRequestPayload` | `false` | Dołącza `ctx.args` — unikaj na produkcji |
| `logResponsePayload` | `false` | Dołącza `ctx.response.data` |
| `skipServices` / `skipMethods` | `[]` | Listy pominięć |

Eksportowane są także: interfejs `Logger`, klasa `ConsoleLogger` oraz typ `LogLevel`.

### `createTimingMiddleware` {#createtimingmiddleware}

Mierzy czas wykonania etapu middleware za pomocą interfejsu `performance` API, zapisuje wyniki w kolektorze i może oznaczać wolne wywołania. Ponieważ wykonanie transportu odbywa się pomiędzy przebiegami `PRE_REQUEST` i `POST_RESPONSE`, a nie wewnątrz `next()` na etapie `PRE_REQUEST`, użyj `ctx.timing.start` w handlerze `POST_RESPONSE`, gdy chcesz zmierzyć pełne opóźnienie transportu (end-to-end).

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
| `collector` | — | `MetricsCollector`; dostępna jest implementacja `InMemoryMetricsCollector` |
| `onMeasure` | — | `(metrics: PerformanceMetrics) => void` dla każdego wywołania |
| `slowThreshold` | — | Próg w ms dla wywołania callbacka wolnego żądania |
| `onSlowRequest` | console.warn | Wywoływane, gdy `duration > slowThreshold` |
| `skipServices` / `skipMethods` | `[]` | Listy pominięć |

Eksportowane są także: typy `MetricsCollector` / `PerformanceMetrics` oraz klasa `InMemoryMetricsCollector` (z głównego punktu wejścia pakietu). Do obserwowania emitowanych wpisów `performance.measure` służy funkcja `createPerformanceObserver(cb)`, eksportowana wyłącznie z podścieżki `/middleware` (`@omnitron-dev/netron-browser/middleware`), a nie z głównego punktu wejścia.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Funkcja pomocnicza w stylu wrappera, która normalizuje rzucone błędy wewnątrz `try { return await next(); } catch (error)` do spójnego formatu `NormalizedError` oraz (opcjonalnie) mapuje kody na komunikaty zrozumiałe dla użytkownika.

:::warning{title="Tylko potoki w stylu wrappera"}
`createErrorTransformMiddleware` przechwytuje błędy rzucone przez `next()` i **nie** odczytuje `ctx.error`. Ponieważ `HttpClient` oraz `WebSocketClient` wykonują `MiddlewareStage.ERROR` jako osobny przebieg z już wypełnionym `ctx.error` (odrzucając błędy rzucone przez handlery `ERROR` i ponownie rzucając oryginalny błąd transportu), rejestracja `createErrorTransformMiddleware` w `HttpClient` lub `WebSocketClient` nie przyniesie żadnego efektu (no-op). Na tych klientach napisz handler etapu `MiddlewareStage.ERROR`, który odczytuje `ctx.error` bezpośrednio (np. aby raportować do Sentry) i wywołaj `defaultErrorTransformer(ctx.error, { service: ctx.service, method: ctx.method, transport: ctx.transport })`.
:::

```typescript
import {
  defaultErrorTransformer,
  CommonErrorMessages,
  MiddlewareStage,
  type MiddlewareFunction,
} from '@omnitron-dev/netron-browser';

const reportNormalizedError: MiddlewareFunction = async (ctx, next) => {
  if (ctx.error) {
    const normalized = defaultErrorTransformer(ctx.error, {
      service: ctx.service,
      method: ctx.method,
      transport: ctx.transport,
    });
    Sentry.captureException(normalized);
  }
  await next();
};

client.use(reportNormalizedError, { name: 'error-report', priority: 100 }, MiddlewareStage.ERROR);
```

| Opcja | Wartość domyślna | Uwagi |
| ----- | ---------------- | ----- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | Wywoływane ze znormalizowanym błędem |
| `includeStack` | `true` | Dołącza `error.stack` |
| `includeContext` | `true` | Dołącza `service` / `method` |
| `errorMessages` | `{}` | Mapa kodu błędu → komunikat |
| `skipServices` / `skipMethods` | `[]` | Listy pominięć |

Eksportowane są także: `defaultErrorTransformer`, `CommonErrorMessages` oraz predykaty typu `isRetryableError`, `isClientError` i `isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Middleware etapu `pre-request` dla uwierzytelniania w trybie ciasteczek (T#176). Odczytuje ciasteczko CSRF i przesyła jego wartość w nagłówku `X-CSRF-Token` (wzorzec double-submit). Poza przeglądarką lub przed ustawieniem ciasteczka nie wykonuje żadnej operacji (no-op).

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
| `cookieName` | `'omni_csrf'` | Nazwa odczytywanego ciasteczka CSRF |
| `headerName` | `'X-CSRF-Token'` | Nagłówek, w którym wartość jest powielana |
| `skipMethods` | `[]` | Pary `service.method` wyłączone przez serwer |

Rejestruj to middleware razem z `createAuthMiddleware`, gdy korzystasz z transportu tokenów opartego na ciasteczkach; tryb bearer go nie wymaga.

## Własne middleware {#custom-middleware}

Zadziała dowolna funkcja `(ctx, next)`. Odczytuj lub modyfikuj `ctx.request.headers` przed wywołaniem `next()`, a po nim sprawdzaj `ctx.response` / `ctx.error`.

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

**Pominięcie transportu przy trafieniu w pamięć podręczną** (ustaw `skipRemaining` i wypełnij `ctx.response`):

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

**Tagowanie błędów dla Sentry** (zarejestruj na etapie `ERROR` i odczytaj `ctx.error` bezpośrednio — błędy transportu są przekazywane przez `ctx.error`, a nie rzucane przez `next()`):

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

**Ograniczenie do konkretnych usług/metod** przez konfigurację (`methods` dopasowuje samą nazwę metody `ctx.method`, a nie `service.method`):

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /^(create|update|delete)$/,
});
```

## Reguły kolejności {#ordering-rules}

W obrębie jednego etapu jako pierwsze uruchamiane jest middleware o niższej wartości `priority` (domyślnie `100`).
Middleware przypisane do usługi i metody są scalane z middleware globalnym, a cały zestaw jest ponownie sortowany według priorytetu. Typowa kolejność:

| Etap | Priorytet | Middleware | Powód |
| ----- | -------- | ---------- | --- |
| pre-request | 10 | Auth | Dołączenie tokenu przed warstwą transportową |
| pre-request | 20 | CSRF | Dołączenie nagłówka CSRF (tryb cookie) |
| pre-request | 30 | Pomiar czasu (start) | Rozpoczęcie pomiaru wywołania |
| pre-request | 50 | Tenant / kontekst | Pozostałe atrybuty żądania |
| post-response | 30 | Logowanie | Końcowy wpis w logach |
| post-response | 50 | Pomiar czasu (zapis) | Zapisanie opóźnienia (latency) |
| error | 10 | Obsługa błędów uwierzytelniania | Odświeżenie tokenu i ponowna próba przy kodzie 401 |
| error | 100 | Transformacja błędu | Normalizacja rzuconego błędu |
| error | 200 | Sentry | Raportowanie, a następnie ponowne rzucenie błędu |

## Co nie jest middleware {#not-middleware}

Niektóre mechanizmy, które *wyglądają* jak middleware, są konfigurowane w innym miejscu tego pakietu — nie szukaj dla nich fabryk middleware.

### Ponowne próby — opcja `HttpClient` {#retry--an-httpclient-option}

Ponowne próby żądań (retry) **nie** są middleware. To wbudowana opcja `HttpClient`: ustaw `retry: true` oraz `maxRetries`, a każde wywołanie kwalifikujące się do ponowienia oznacz za pomocą `{ idempotent: true }` (`HttpClient` nigdy nie ponawia automatycznie wywołania nieidempotentnego). `HttpClient` ponawia **wyłącznie błędy funkcji `fetch()` na poziomie sieci** z wykładniczym wycofywaniem (`Math.min(2 ** attempt * 1000, 30_000)` ms); nie ponawia odpowiedzi HTTP `429`/`503` ani nie odczytuje `retryAfterMs`. Aby uzyskać obsługę ponownych prób zależną od kodów statusu `429`/`503` oraz dolnych progów `Retry-After` (`retryAfterMs`), skorzystaj z płynnego interfejsu (fluent) HTTP (`RetryManager` / `.retry({ ... })`) opisanego poniżej.

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});

// Only calls marked idempotent are retried on transient failures:
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Pełną listę opcji klienta znajdziesz w dokumentacji [Klient przeglądarkowy](./browser.md).

### Circuit breaking i buforowanie — płynny interfejs HTTP {#circuit-breaking--caching--the-fluent-http-interface}

Mechanizmy circuit breaking oraz buforowania odpowiedzi znajdują się w **zaawansowanym płynnym interfejsie HTTP** (`HttpRemotePeer` / `FluentInterface`, ta sama powierzchnia API co w `@omnitron-dev/netron-http-core`), a nie w potoku middleware:

- **Buforowanie** — `HttpCacheManager`, `CacheOptions` (oraz płynny konstruktor `.cache({ ... })` na poziomie pojedynczego wywołania).
- **Circuit breaking** — `CircuitBreakerOptions`.
- **Płynne ponowne próby** — `RetryOptions` z polem `attempts` (np. `.retry({ attempts: 3 })`). Zwróć uwagę, że pole `attempts` jest opcją *płynnych* ponownych prób — nie ma ono związku z opisanymi wyżej opcjami `retry`/`maxRetries` w `HttpClient`, a ponadto nie istnieje żadne middleware do ponownych prób.

Elementy te są eksportowane z głównego poziomu pakietu na potrzeby zaawansowanych zastosowań (`HttpCacheManager`, `RetryManager`, `FluentInterface`, `CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Są one udokumentowane razem z interfejsem płynnym, a nie w tym miejscu.

## Dobre praktyki {#best-practices}

- **Zawsze używaj `await next()`.** Wywołanie bez oczekiwania (fire-and-forget) zaburza kolejność wykonania i powoduje utratę odpowiedzi lub błędu.
- **Zainicjuj `ctx.request.headers` przed zapisem.** Oba obiekty mogą mieć wartość `undefined` (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Obserwuj `ctx.error` w `MiddlewareStage.ERROR` bez oczekiwania na podmianę błędu.** `HttpClient` i `WebSocketClient` odrzucają błędy rzucone przez middleware na etapie `ERROR` i po zakończeniu etapu ponownie rzucają oryginalny błąd transportu.
- **Nadawaj nazwy swoim middleware.** Wartość `config.name` pojawia się w metrykach potoku dla poszczególnych middleware (`getMetrics()`).
- **Nie loguj ładunków (payloads) na produkcji.** Pozostaw opcję `logRequestPayload` wyłączoną lub użyj `skipServices` / `skipMethods` dla wrażliwych wywołań.

## Zobacz także {#see-also}

- [Klient przeglądarkowy](./browser.md) — opcje `HttpClient`, w tym `retry` / `maxRetries`
- [Uwierzytelnianie](./auth.md) — `AuthenticationClient`, transporty tokenów, tryb cookie
- [Obsługa błędów](./errors.md) — typy i kody błędów
- [Transporty](./transports.md) — co jest opakowywane przez middleware
