---
sidebar_position: 5
id: "pl/frontend/netron/middleware"
slug: "/pl/docs/frontend/netron/middleware"
title: "Warstwa middleware"
description: "Trzyfazowy potok middleware, wbudowane moduły oraz własne middleware."
locale: "pl"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "01f93642297bb9e7"
---

# Warstwa middleware {#middleware}

Potok middleware otacza każde wywołanie RPC — obsługuje uwierzytelnianie, logowanie, pomiar czasu, transformację błędów, ochronę CSRF oraz własne hooki. Składa się z trzech etapów, w ramach których funkcje wykonywane są według priorytetu.

Middleware w `@omnitron-dev/netron-browser` to **funkcje fabrykujące zwracające `MiddlewareFunction`** — nie ma tu klas middleware. Rejestruje się je w instancji `HttpClient` lub `WebSocketClient` (a nie w `NetronClient` — zobacz [Rejestrowanie middleware](#registering-middleware)).

## Trzyfazowy potok {#three-stage-pipeline}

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
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | Przed wywołaniem transportu | Dołączanie nagłówka uwierzytelniania, dołączanie tokenu CSRF, rozpoczęcie pomiaru czasu |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | Po udanym wywołaniu transportu | Logowanie i pomiar odpowiedzi, odczyt nagłówków odpowiedzi |
| `error` | `MiddlewareStage.ERROR` | Gdy transport rzuci wyjątek | Odświeżanie tokenu i ponowienie (uwierzytelnianie), transformacja błędów |

W ramach jednego etapu niższa wartość `priority` oznacza wcześniejsze wykonanie (domyślnie `100`). `HttpClient` oraz `WebSocketClient` wykonują `PRE_REQUEST`, wywołanie transportu, `POST_RESPONSE` i `ERROR` jako **osobne** przebiegi potoku — middleware z etapu `PRE_REQUEST` nie opakowuje żądania sieciowego w `try { await next(); } catch`, a w etapie `ERROR` pole `ctx.error` jest już wypełnione, natomiast `next()` nie rzuca wyjątków (wyjątki rzucone wewnątrz middleware etapu `ERROR` są przechwytywane przez `HttpClient`, aby zachować oryginalny błąd transportu). W transporcie HTTP middleware z etapu `ERROR`, które sygnalizuje ponowienie uwierzytelniania, wyzwala co najwyżej **jedno** ponowne wysłanie żądania, gdy sesja `auth:revision` nie uległa zmianie **oraz** serwer zwrócił jawną kopertę Titan 401 sprzed wykonania RPC (bez pól `id`, `success` ani `data`) lub wywołanie zostało oznaczone jako `idempotent: true`. Pusty kod HTTP 401 lub błąd RPC wymaga `idempotent: true`, a błąd rzucony w middleware etapu `POST_RESPONSE` nigdy nie ponawia udanego wywołania RPC (zobacz [`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Ponowne próby (retry), buforowanie (caching) i wyłączniki obwodowe (circuit breaking) **nie** są w tym pakiecie realizowane jako middleware — zobacz [Co nie jest middleware](#not-middleware).

## Struktura middleware {#middleware-shape}

Middleware to zwykła funkcja: `(ctx, next) => …`. Wywołanie `await next()` uruchamia dalszą część łańcucha.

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

Konfiguracja pojedynczego middleware przekazywana do `client.use(mw, config?, stage?)` ma typ `Partial<MiddlewareConfig>` (każde pole, włącznie z `name`, jest opcjonalne):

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

`client.use(middleware, config?, stage?)` rejestruje middleware i zwraca `this` (umożliwiając łączenie wywołań w łańcuch). Metoda jest dostępna w `HttpClient` oraz `WebSocketClient`. Parametr `stage` przyjmuje domyślnie wartość `MiddlewareStage.PRE_REQUEST`.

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

Możesz też zbudować potok wcześniej i przekazać go w opcjach. Opcja `middleware` to **pojedynczy** obiekt `IMiddlewareManager` (instancja `MiddlewarePipeline`) — **nie tablica**:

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

**`createClient()` / `NetronClient` nie ma opcji `middleware`.** Wysokopoziomowe API `createClient()` / `NetronClient` nie udostępnia **żadnej** opcji middleware. Aby zarejestrować middleware, utwórz bezpośrednio `HttpClient` lub `WebSocketClient` i użyj `.use(...)` (albo powyższej opcji potoku `middleware`).

## Wbudowane middleware {#built-in-middleware}

Większość funkcji fabrykujących można zaimportować z głównego punktu wejścia pakietu (`@omnitron-dev/netron-browser`). Dwa moduły pomocnicze dla **błędów** uwierzytelniania znajdują się wyłącznie pod podścieżką `/middleware` — jest to wyraźnie zaznaczone w ich opisach.

### `createAuthMiddleware` {#createauthmiddleware}

Dołącza token uwierzytelniania do żądań wychodzących na etapie **pre-request**. Parametr `tokenProvider` jest wymagany; wszystkie pozostałe opcje są opcjonalne. Można przekazać strategię `transport` (bearer / cookie / hybrid) dla trybu ciasteczkowego T#176; w przypadku jej pominięcia strategia bearer jest tworzona automatycznie na podstawie starszych opcji `headerName` / `tokenPrefix`.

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
| ------ | ------- | ----- |
| `tokenProvider` | — | **Wymagane.** `{ getToken(): string \| null \| Promise<string \| null>; getTokenType?(): string }` |
| `transport` | bearer (syntetyzowany) | Strategia `IClientTokenTransport`; tryby cookie/hybrid ustawiają `credentials: 'include'` |
| `headerName` | `'Authorization'` | Starsza opcja tylko dla trybu bearer; ignorowana po podaniu `transport` |
| `tokenPrefix` | `'Bearer '` | Starsza opcja tylko dla trybu bearer; ignorowana po podaniu `transport` |
| `skipServices` | `[]` | Nazwy usług do pominięcia |
| `skipMethods` | `[]` | Pary `service.method` do pominięcia |

Moduły pomocnicze dostawców tokenów:

- `SimpleTokenProvider(token | () => string | null)` — opakowuje statyczny ciąg znaków lub funkcję pobierającą.
- `StorageTokenProvider(storage, key)` — odczytuje token z `localStorage` / `sessionStorage`.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> Importuj z **podścieżki `/middleware`** — `@omnitron-dev/netron-browser/middleware`. Te dwa moduły pomocnicze nie są reeksportowane z głównego punktu wejścia pakietu.

Middleware etapu **error** obsługujące błędy uwierzytelniania: przy kodzie 401 sprawdza, czy `auth:revision` nadal odpowiada `authClient.getSessionRevision()` zarówno przed, jak i po wywołaniu `refreshToken()` (dzięki czemu przeterminowane 401 z wcześniejszej sesji nigdy nie wyczyści nowszej sesji ani nie ponowi żądania w jej kontekście), a następnie sygnalizuje ponowienie. Transport HTTP wysyła żądanie ponownie tylko raz i wyłącznie wtedy, gdy błąd był jawną kopertą Titan 401 sprzed wykonania RPC albo wywołanie zawiera `idempotent: true` (puste odpowiedzi HTTP 401 oraz błędy RPC wymagają `idempotent: true`, a błędy z etapu `POST_RESPONSE` nigdy nie powtarzają zatwierdzonego wywołania). Kod 403 wywołuje `onAccessDenied`, a 429 wywołuje `onRateLimited` (odczytując `error.details?.retryAfter` w sekundach lub `ctx.response?.headers?.['retry-after']`, z wartością domyślną `60` s; funkcja nie uruchamia się dla `503` ani nie odczytuje `error.retryAfterMs`). Zarejestruj je w etapie `ERROR`.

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
| ------ | ------- | ----- |
| `authClient` | — | **Wymagane.** `AuthenticationClient` używany do odświeżania |
| `onSessionExpired` | — | Wywoływane przy 401, gdy odświeżanie się nie powiedzie |
| `onAccessDenied` | — | Wywoływane przy 403 z `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | Wywoływane przy 429 z liczbą sekund `retryAfter` |
| `maxRetries` | `1` | Maksymalna liczba prób odświeżenia i ponowienia |
| `retryStatusCodes` | `[401]` | Kody statusu wyzwalające odświeżenie i ponowienie |
| `emitEvents` | `true` | Emitowanie zdarzeń w kliencie uwierzytelniania |

Dostępny jest również skrót:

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

Podścieżka `/middleware` eksportuje ponadto funkcje klasyfikujące `errorStatus(error)` (sprawdzającą `TitanError.responseStatus` przed zmapowanym `httpStatus`), `isAuthError(error)` oraz `isRateLimitError(error)` (`errorStatus` i `isAuthError` są też reeksportowane z `@omnitron-dev/prism/netron`), a także stałe nazw zdarzeń `AuthErrorEvents` emitowanych przy `emitEvents: true`.

### `createLoggingMiddleware` {#createloggingmiddleware}

Rejestruje metadane żądań, odpowiedzi lub błędy w zależności od fazy wykonania, w której zostanie dodane. Fazy `PRE_REQUEST`, wywołanie transportu, `POST_RESPONSE` oraz `ERROR` działają jako osobne przebiegi potoku, dlatego rejestracja w `PRE_REQUEST` zapisuje log jeszcze przed wysłaniem żądania (i nie obejmuje czasu trwania transportu); w razie potrzeby zarejestruj osobne funkcje obsługi lub przypnij je do `POST_RESPONSE` / `ERROR`.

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
| ------ | ------- | ----- |
| `logger` | `new ConsoleLogger()` | Dowolny `Logger` (`debug`/`info`/`warn`/`error`) |
| `requestLogLevel` | `'info'` | `LogLevel` |
| `responseLogLevel` | `'info'` | `LogLevel` |
| `errorLogLevel` | `'error'` | `LogLevel` |
| `logRequestPayload` | `false` | Dołącz `ctx.args` — unikaj na produkcji |
| `logResponsePayload` | `false` | Dołącz `ctx.response.data` |
| `skipServices` / `skipMethods` | `[]` | Listy pominięć |

Eksportowane są również: interfejs `Logger`, klasa `ConsoleLogger` oraz typ `LogLevel`.

### `createTimingMiddleware` {#createtimingmiddleware}

Mierzy czas wykonania fazy middleware za pomocą interfejsu `performance` API, zapisuje wyniki w kolektorze i może oznaczać wolne wywołania. Ponieważ wykonanie transportu odbywa się pomiędzy przebiegami `PRE_REQUEST` i `POST_RESPONSE`, a nie wewnątrz `next()` w `PRE_REQUEST`, użyj `ctx.timing.start` w funkcji obsługi `POST_RESPONSE`, aby zmierzyć pełne opóźnienie transportu (end-to-end).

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
| ------ | ------- | ----- |
| `collector` | — | `MetricsCollector`; dostępny jest `InMemoryMetricsCollector` |
| `onMeasure` | — | `(metrics: PerformanceMetrics) => void` dla każdego wywołania |
| `slowThreshold` | — | Próg w ms dla callbacku wolnego żądania |
| `onSlowRequest` | console.warn | Wywoływane, gdy `duration > slowThreshold` |
| `skipServices` / `skipMethods` | `[]` | Listy pominięć |

Eksportowane są również: typy `MetricsCollector` / `PerformanceMetrics` oraz `InMemoryMetricsCollector` (z głównego punktu wejścia pakietu). Do obserwacji emitowanych wpisów `performance.measure` służy ponadto `createPerformanceObserver(cb)`, eksportowane wyłącznie z podścieżki `/middleware` (`@omnitron-dev/netron-browser/middleware`), a nie z głównego punktu wejścia pakietu.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Funkcja pomocnicza w stylu wrappera, która normalizuje rzucone błędy wewnątrz `try { return await next(); } catch (error)` do spójnej struktury `NormalizedError` i (opcjonalnie) mapuje kody na komunikaty przeznaczone dla użytkownika.

:::warning{title="Tylko dla potoków w stylu wrappera"}
`createErrorTransformMiddleware` przechwytuje błędy rzucone przez `next()` i **nie** odczytuje `ctx.error`. Ponieważ `HttpClient` i `WebSocketClient` wykonują `MiddlewareStage.ERROR` jako osobny przebieg z już wypełnionym `ctx.error` (odrzucając błędy rzucone przez funkcje obsługi `ERROR` i rzucając ponownie oryginalny błąd transportu), zarejestrowanie `createErrorTransformMiddleware` w `HttpClient` lub `WebSocketClient` nie przyniesie żadnego efektu. W tych klientach napisz funkcję obsługi dla `MiddlewareStage.ERROR`, która bezpośrednio odczytuje `ctx.error` (na przykład w celu raportowania do Sentry) i wywołuje `defaultErrorTransformer(ctx.error, { service: ctx.service, method: ctx.method, transport: ctx.transport })`.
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
| ------ | ------- | ----- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | Wywoływane ze znormalizowanym błędem |
| `includeStack` | `true` | Dołącz `error.stack` |
| `includeContext` | `true` | Dołącz `service` / `method` |
| `errorMessages` | `{}` | Mapa kodu błędu → komunikat |
| `skipServices` / `skipMethods` | `[]` | Listy pominięć |

Eksportowane są również: `defaultErrorTransformer`, `CommonErrorMessages` oraz strażniki typów `isRetryableError`, `isClientError`, `isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Middleware etapu `pre-request` dla uwierzytelniania opartego na ciasteczkach (T#176). Odczytuje ciasteczko CSRF i przesyła je z powrotem w nagłówku `X-CSRF-Token` (wzorzec double-submit). Poza przeglądarką lub przed ustawieniem ciasteczka nie wykonuje żadnej akcji.

```typescript
import { createCsrfMiddleware } from '@omnitron-dev/netron-browser';

client.use(createCsrfMiddleware({
  // cookieName: 'omni_csrf',   // default
  // headerName: 'X-CSRF-Token', // default
  skipMethods: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
}));
```

| Opcja | Wartość domyślna | Uwagi |
| ------ | ------- | ----- |
| `cookieName` | `'omni_csrf'` | Nazwa odczytywanego ciasteczka CSRF |
| `headerName` | `'X-CSRF-Token'` | Nagłówek, w którym wartość jest odsyłana |
| `skipMethods` | `[]` | Pary `service.method` wyłączone z tej reguły po stronie serwera |

Zarejestruj je razem z `createAuthMiddleware`, gdy korzystasz z transportu tokenów opartego na ciasteczkach; tryb bearer go nie wymaga.

## Własne middleware {#custom-middleware}

Zadziała dowolna funkcja `(ctx, next)`. Odczytuj i modyfikuj `ctx.request.headers` przed wywołaniem `next()`; sprawdzaj `ctx.response` / `ctx.error` po jego zakończeniu.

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

**Tagowanie błędów dla Sentry** (zarejestruj w etapie `ERROR` i odczytaj `ctx.error` bezpośrednio — błędy transportu są przekazywane przez `ctx.error`, a nie rzucane przez `next()`):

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

W ramach jednego etapu najpierw uruchamiane jest middleware o niższym `priority` (domyślnie `100`). Middleware przypisane do zakresu usługi lub metody jest łączone z middleware globalnym, a cały zestaw jest ponownie sortowany według priorytetu. Typowa kolejność:

| Etap | Priorytet | Middleware | Cel |
| ---- | --------- | ---------- | --- |
| pre-request | 10 | Auth | Dołączenie tokenu przed warstwą transportu |
| pre-request | 20 | CSRF | Dołączenie nagłówka CSRF (tryb cookie) |
| pre-request | 30 | Pomiar czasu (start) | Objęcie wywołania pomiarem |
| pre-request | 50 | Najemca / kontekst | Pozostałe atrybuty żądania |
| post-response | 30 | Logowanie | Końcowy wpis w logu |
| post-response | 50 | Pomiar czasu (zapis) | Zapisanie opóźnienia |
| error | 10 | Obsługa błędów Auth | Odświeżenie i ponowienie przy kodzie 401 |
| error | 100 | Transformacja błędu | Normalizacja rzuconego błędu |
| error | 200 | Sentry | Zgłoszenie, a następnie ponowne rzucenie błędu |

## Elementy niebędące middleware {#not-middleware}

Niektóre mechanizmy, które *wyglądają* jak middleware, konfiguruje się w innym miejscu tego pakietu — nie szukaj dla nich fabryk middleware.

### Ponawianie żądań — opcja klienta `HttpClient` {#retry--an-httpclient-option}

Ponawianie żądań **nie jest** middleware. To wbudowana opcja klienta `HttpClient`: ustaw `retry: true` oraz `maxRetries` i oznacz każde wywołanie nadające się do ponowienia za pomocą `{ idempotent: true }` (`HttpClient` nigdy automatycznie nie ponawia wywołania nieidempotentnego). `HttpClient` ponawia **wyłącznie błędy `fetch()` na poziomie sieci**, stosując wykładnicze opóźnienie (`Math.min(2 ** attempt * 1000, 30_000)` ms); nie ponawia odpowiedzi HTTP `429`/`503` ani nie odczytuje `retryAfterMs`. Aby uzyskać ponawianie uwzględniające kody stanu `429`/`503` oraz minimalne czasy oczekiwania z `Retry-After` (`retryAfterMs`), użyj interfejsu fluent HTTP (`RetryManager` / `.retry({ ... })`) opisanego poniżej.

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

### Circuit breaking i buforowanie — interfejs fluent HTTP {#circuit-breaking--caching--the-fluent-http-interface}

Mechanizm wyłącznika obwodu (circuit breaking) oraz buforowanie odpowiedzi znajdują się w **zaawansowanym interfejsie fluent HTTP** (`HttpRemotePeer` / `FluentInterface`, tej samej powierzchni API co `@omnitron-dev/netron-http-core`), a nie w potoku middleware:

- **Buforowanie** — `HttpCacheManager`, `CacheOptions` (oraz budowniczy fluent `.cache({ ... })` na poziomie pojedynczego wywołania).
- **Wyłącznik obwodu (circuit breaking)** — `CircuitBreakerOptions`.
- **Ponawianie w trybie fluent** — `RetryOptions` z polem `attempts` (np. `.retry({ attempts: 3 })`). Zwróć uwagę, że pole `attempts` dotyczy ponawiania w trybie *fluent* — nie jest ono powiązane z opcjami `retry`/`maxRetries` klienta `HttpClient` opisanymi powyżej i nie istnieje żadne middleware do ponawiania żądań.

Symbole te są eksportowane z głównego punktu wejścia pakietu do zaawansowanych zastosowań (`HttpCacheManager`, `RetryManager`, `FluentInterface`, `CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Są one udokumentowane przy interfejsie fluent, a nie tutaj.

## Dobre praktyki {#best-practices}

- **Zawsze wywołuj `await next()`.** Wywołanie typu fire-and-forget zaburza kolejność wykonania i powoduje utratę odpowiedzi lub błędu.
- **Zainicjalizuj `ctx.request.headers` przed zapisem.** Oba obiekty mogą mieć wartość `undefined` (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Obserwuj `ctx.error` w `MiddlewareStage.ERROR` bez oczekiwania jego podmiany.** `HttpClient` i `WebSocketClient` odrzucają błędy rzucone przez middleware na etapie `ERROR` i po zakończeniu tego etapu ponownie rzucają oryginalny błąd transportu.
- **Nadawaj nazwy swoim middleware.** Wartość `config.name` pojawia się w metrykach potoku dla poszczególnych middleware (`getMetrics()`).
- **Nie loguj ładunków żądań na produkcji.** Pozostaw opcję `logRequestPayload` wyłączoną lub użyj `skipServices` / `skipMethods` dla wrażliwych wywołań.

## Zobacz też {#see-also}

- [Klient przeglądarkowy](./browser.md) — opcje `HttpClient`, w tym `retry` / `maxRetries`
- [Uwierzytelnianie](./auth.md) — `AuthenticationClient`, transporty tokenów, tryb cookie
- [Obsługa błędów](./errors.md) — typy i kody błędów
- [Transporty](./transports.md) — co opakowuje middleware
