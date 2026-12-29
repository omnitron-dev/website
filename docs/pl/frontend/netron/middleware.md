---
sidebar_position: 5
id: "pl/frontend/netron/middleware"
slug: "/pl/docs/frontend/netron/middleware"
title: "Oprogramowanie pośredniczące (Middleware)"
description: "Trzyetapowy potok middleware, wbudowane funkcje i własne middleware."
locale: "pl"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "dac719923927a666"
---

# Oprogramowanie pośredniczące (Middleware) {#middleware}

Potok middleware działa wokół każdego wywołania RPC — obsługuje
uwierzytelnianie, logowanie, pomiar czasu, transformację błędów, CSRF i własne
hooki. Obejmuje trzy etapy, z priorytetyzacją wewnątrz każdego z nich.

Middleware w `@omnitron-dev/netron-browser` to **funkcje fabrykujące
zwracające `MiddlewareFunction`** — nie ma tu klas middleware. Rejestruje się
je w instancji `HttpClient` lub `WebSocketClient` (nie w `NetronClient` —
zobacz [Rejestrowanie middleware](#registering-middleware)).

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
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | Przed wywołaniem transportu | Dołączanie nagłówka uwierzytelniania, dołączanie tokenu CSRF, rozpoczęcie pomiaru czasu |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | Po udanym wywołaniu transportu | Logowanie/pomiar odpowiedzi, odczyt nagłówków odpowiedzi |
| `error` | `MiddlewareStage.ERROR` | Po rzuceniu błędu przez transport | Odświeżenie tokenu i ponowienie próby (uwierzytelnianie), transformacja błędów |

W ramach jednego etapu niższa wartość `priority` uruchamia się jako pierwsza
(domyślnie `100`). `HttpClient` i `WebSocketClient` wykonują `PRE_REQUEST`,
wywołanie transportu, `POST_RESPONSE` oraz `ERROR` jako **osobne** przebiegi
potoku — middleware w etapie `PRE_REQUEST` nie otacza żądania sieciowego blokiem
`try { await next(); } catch`, a w etapie `ERROR` pole `ctx.error` jest już
wypełnione, natomiast `next()` nie rzuca wyjątku (wyjątki rzucone wewnątrz
middleware etapu `ERROR` są przechwytywane przez `HttpClient`, aby zachować
oryginalny błąd transportu). W transporcie HTTP middleware z etapu `ERROR`
sygnalizujące ponowienie próby uwierzytelnienia wyzwala co najwyżej **jedno**
ponowne wysłanie żądania, gdy sesja `auth:revision` nie uległa zmianie
**oraz** serwer zwrócił jawną kopertę Titan 401 sprzed RPC (bez pól `id`,
`success` ani `data`) albo wywołanie zostało oznaczone jako `idempotent: true`.
Pusta odpowiedź HTTP 401 lub błąd RPC wymaga `idempotent: true`, a błąd
rzucony w middleware etapu `POST_RESPONSE` nigdy nie powtarza udanego wywołania
RPC (zobacz [`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Ponawianie prób (retry), buforowanie (caching) oraz wyłącznik awaryjny
> (circuit breaking) **nie są** w tym pakiecie realizowane jako middleware —
> zobacz [Co nie jest middleware](#not-middleware).

## Struktura middleware {#middleware-shape}

Middleware to zwykła funkcja: `(ctx, next) => …`. Wywołaj `await next()`, aby
uruchomić dalszą część łańcucha.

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

Konfiguracja pojedynczego middleware przekazywana do
`client.use(mw, config?, stage?)` ma typ `Partial<MiddlewareConfig>` (każde
pole, w tym `name`, jest opcjonalne):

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

`client.use(middleware, config?, stage?)` rejestruje middleware i zwraca `this`
(umożliwia łączenie wywołań łańcuchowo). Metoda jest dostępna w `HttpClient`
oraz `WebSocketClient`. Argument `stage` domyślnie przyjmuje wartość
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

Możesz też zbudować potok z góry i przekazać go w opcjach. Opcja `middleware`
to **pojedynczy** obiekt `IMiddlewareManager` (instancja `MiddlewarePipeline`)
— **a nie tablica**:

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
Wysokopoziomowe API `createClient()` / `NetronClient` **nie** przyjmuje żadnej
opcji middleware. Aby zarejestrować middleware, utwórz bezpośrednio
`HttpClient` lub `WebSocketClient` i użyj `.use(...)` (albo powyższej opcji
potoku `middleware`).

## Wbudowane middleware {#built-in-middleware}

Większość funkcji fabrykujących można importować z głównego punktu wejścia
pakietu (`@omnitron-dev/netron-browser`). Dwa helpery **błędów**
uwierzytelniania znajdują się wyłącznie w podścieżce `/middleware` — oznaczono
to poniżej przy ich opisie.

### `createAuthMiddleware` {#createauthmiddleware}

Dołącza token uwierzytelniający do wychodzących żądań w etapie **pre-request**.
Opcja `tokenProvider` jest wymagana; wszystkie pozostałe są opcjonalne. Możesz
przekazać strategię `transport` (bearer / cookie / hybrid) dla trybu cookie
T#176; w przypadku jej pominięcia zostanie utworzony transport bearer na
podstawie starszych opcji `headerName` / `tokenPrefix`.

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
| `transport` | bearer (syntetyzowany) | Strategia `IClientTokenTransport`; tryb cookie/hybrid ustawia `credentials: 'include'` |
| `headerName` | `'Authorization'` | Starsza opcja tylko dla trybu bearer; ignorowana po podaniu `transport` |
| `tokenPrefix` | `'Bearer '` | Starsza opcja tylko dla trybu bearer; ignorowana po podaniu `transport` |
| `skipServices` | `[]` | Nazwy usług do pominięcia |
| `skipMethods` | `[]` | Pary `service.method` do pominięcia |

Helpery dostawców tokenów:

- `SimpleTokenProvider(token | () => string | null)` — opakowuje statyczny
  ciąg znaków lub funkcję pobierającą.
- `StorageTokenProvider(storage, key)` — odczytuje token z `localStorage` /
  `sessionStorage`.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> Importuj z **podścieżki `/middleware`** —
> `@omnitron-dev/netron-browser/middleware`. Te dwa helpery nie są
> reeksportowane z głównego punktu wejścia pakietu.

Middleware etapu **error** obsługujące błędy uwierzytelniania: przy statusie 401
weryfikuje, czy `auth:revision` nadal odpowiada wartości
`authClient.getSessionRevision()` zarówno przed, jak i po wywołaniu
`refreshToken()` (dzięki czemu nieaktualne 401 z wcześniejszej sesji nigdy nie
czyści nowszej sesji ani nie ponawia w niej wywołania), po czym sygnalizuje
ponowienie. Transport HTTP wysyła żądanie ponownie dokładnie raz tylko wtedy,
gdy błąd był jawną kopertą Titan 401 sprzed RPC albo wywołanie ma ustawione
`idempotent: true` (puste odpowiedzi HTTP 401 oraz błędy RPC wymagają
`idempotent: true`, a błędy z etapu `POST_RESPONSE` nigdy nie powtarzają
zatwierdzonego wywołania). Statusy 403 i 429 są przekazywane przez callbacki
(z użyciem sparsowanego okna `retryAfterMs` / `Retry-After` dla 429/503).
Rejestruj je w etapie `ERROR`.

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
| `onSessionExpired` | — | Wywoływana przy 401, gdy odświeżenie się nie powiedzie |
| `onAccessDenied` | — | Wywoływana przy 403 z `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | Wywoływana przy 429 z `retryAfter` w sekundach |
| `maxRetries` | `1` | Maksymalna liczba prób odświeżenia i ponowienia |
| `retryStatusCodes` | `[401]` | Kody statusu wyzwalające odświeżenie i ponowienie |
| `emitEvents` | `true` | Emitowanie zdarzeń na kliencie uwierzytelniania |

Dostępny jest również wariant skrócony:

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

Podścieżka `/middleware` eksportuje także helpery klasyfikacji błędów:
`errorStatus(error)` (który sprawdza `TitanError.responseStatus` przed
zmapowanym `httpStatus`), `isAuthError(error)` oraz `isRateLimitError(error)`
(`errorStatus` i `isAuthError` są również reeksportowane z
`@omnitron-dev/prism/netron`), a także stałe nazw zdarzeń `AuthErrorEvents`
emitowanych przy `emitEvents: true`.

### `createLoggingMiddleware` {#createloggingmiddleware}

Loguje metadane żądań, odpowiedzi lub błędy w zależności od etapu, w którym
zostanie zarejestrowane. Ponieważ `PRE_REQUEST`, wysyłka transportowa,
`POST_RESPONSE` i `ERROR` działają jako osobne przebiegi potoku, rejestracja
w `PRE_REQUEST` loguje przed transmisją (i nie obejmuje opóźnienia
transportu); w razie potrzeby zarejestruj osobne handlery lub przekaż je do
`POST_RESPONSE` / `ERROR`.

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
| `skipServices` / `skipMethods` | `[]` | Listy pominięć |

Eksportowane są również: interfejs `Logger`, klasa `ConsoleLogger` oraz typ
`LogLevel`.

### `createTimingMiddleware` {#createtimingmiddleware}

Mierzy wykonanie etapów middleware za pomocą API `performance`, zapisuje wyniki
w kolektorze i potrafi oznaczać długie czasy wykonania. Ponieważ wywołanie
transportu odbywa się pomiędzy przebiegami `PRE_REQUEST` i `POST_RESPONSE`, a
nie wewnątrz `next()` w `PRE_REQUEST`, przy pomiarze pełnego opóźnienia
transportu (end-to-end) użyj `ctx.timing.start` w handlerze etapu
`POST_RESPONSE`.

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
| `collector` | — | `MetricsCollector`; wbudowany jest `InMemoryMetricsCollector` |
| `onMeasure` | — | `(metrics: PerformanceMetrics) => void` dla każdego wywołania |
| `slowThreshold` | — | Próg w ms dla callbacku wolnego wywołania |
| `onSlowRequest` | console.warn | Wywoływana, gdy `duration > slowThreshold` |
| `skipServices` / `skipMethods` | `[]` | Listy pominięć |

Eksportowane są również: typy `MetricsCollector` / `PerformanceMetrics` oraz
`InMemoryMetricsCollector` (z głównego punktu wejścia pakietu). Do obserwowania
emitowanych wpisów `performance.measure` służy funkcja
`createPerformanceObserver(cb)`, eksportowana wyłącznie z podścieżki
`/middleware` (`@omnitron-dev/netron-browser/middleware`), a nie z głównego
punktu wejścia pakietu.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Helper etapu **error**, który normalizuje błędy do spójnej struktury
`NormalizedError` oraz (opcjonalnie) mapuje kody na komunikaty przyjazne dla
użytkownika. Rejestruj go w etapie `MiddlewareStage.ERROR` (pamiętaj, że
`HttpClient` i `WebSocketClient` uruchamiają `ERROR` jako osobny przebieg z
już ustawionym `ctx.error` zamiast rzucania wyjątku z `next()`, więc podczas
pisania własnego middleware etapu błędów sprawdzaj bezpośrednio `ctx.error`):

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

| Opcja | Wartość domyślna | Uwagi |
| ----- | ---------------- | ----- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | Wywoływana ze znormalizowanym błędem |
| `includeStack` | `true` | Dołączaj `error.stack` |
| `includeContext` | `true` | Dołączaj `service` / `method` |
| `errorMessages` | `{}` | Mapa kod błędu → komunikat |
| `skipServices` / `skipMethods` | `[]` | Listy pominięć |

Eksportowane są również: `defaultErrorTransformer`, `CommonErrorMessages` oraz
strażnicy typów `isRetryableError`, `isClientError`, `isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Middleware etapu pre-request dla uwierzytelniania opartego na plikach cookie
(T#176). Odczytuje plik cookie CSRF i odsyła jego wartość w nagłówku
`X-CSRF-Token` (double-submit). Poza przeglądarką lub przed ustawieniem pliku
cookie nie wykonuje żadnej operacji.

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
| `skipMethods` | `[]` | Pary `service.method` wyłączone po stronie serwera |

Rejestruj je razem z `createAuthMiddleware`, gdy korzystasz z transportu
opartego na plikach cookie; tryb bearer nie wymaga tego middleware.

## Własne middleware {#custom-middleware}

Działa każda funkcja o sygnaturze `(ctx, next)`. Odczytuj i modyfikuj
`ctx.request.headers` przed wywołaniem `next()`; po powrocie sprawdzaj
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

**Tagowanie błędów dla Sentry** (zarejestruj w etapie `ERROR` i sprawdzaj
bezpośrednio `ctx.error` — błędy transportu są przekazywane przez `ctx.error`,
a nie rzucane przez `next()`):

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

**Ograniczenie do konkretnych usług/metod** poprzez konfigurację (`methods`
dopasowuje samą nazwę metody `ctx.method`, a nie `service.method`):

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /^(create|update|delete)$/,
});
```

## Zasady kolejności wykonywania {#ordering-rules}

W ramach jednego etapu niższa wartość `priority` uruchamia się jako pierwsza
(domyślnie `100`). Middleware przypisane do usług i metod są łączone z
globalnym middleware, a cały zbiór jest ponownie sortowany według priorytetu.
Typowa kolejność:

| Etap | Priorytet | Middleware | Powód |
| ---- | --------- | ---------- | ----- |
| pre-request | 10 | Auth | Dołączenie tokenu przed transportem |
| pre-request | 20 | CSRF | Dołączenie nagłówka CSRF (tryb cookie) |
| pre-request | 30 | Timing (start) | Rozpoczęcie pomiaru wywołania |
| pre-request | 50 | Tenant / context | Pozostałe atrybuty żądania |
| post-response | 30 | Logging | Końcowy wpis w logach |
| post-response | 50 | Timing (record) | Zapisanie opóźnienia |
| error | 10 | Auth error handler | Odświeżenie + ponowienie przy 401 |
| error | 100 | Error transform | Normalizacja rzuconego błędu |
| error | 200 | Sentry | Zgłoszenie, a następnie ponowne rzucenie |

## Co nie jest middleware {#not-middleware}

Niektóre możliwości, które *wyglądają* jak middleware, są konfigurowane
w innym miejscu tego pakietu — nie szukaj dla nich fabryk middleware.

### Ponawianie żądań — opcja `HttpClient` {#retry--an-httpclient-option}

Ponawianie żądań **nie** jest middleware. Jest to wbudowana opcja
`HttpClient`: ustaw `retry: true` oraz `maxRetries` i oznacz każde
wywołanie kwalifikujące się do ponowienia za pomocą `{ idempotent: true }` (`HttpClient` nigdy nie ponawia automatycznie
wywołania nieidempotentnego). Opóźnienie między próbami rośnie wykładniczo
(`2^n × 1000ms`), respektuje nagłówek HTTP `429` / `503` `Retry-After` (`retryAfterMs`)
i ma zastosowanie **wyłącznie do transportu HTTP**.

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});

// Only calls marked idempotent are retried on transient failures:
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Zobacz [Klient przeglądarkowy](./browser.md), aby zapoznać się z pełną listą opcji klienta.

### Circuit-breaking i buforowanie — płynny interfejs HTTP {#circuit-breaking--caching--the-fluent-http-interface}

Mechanizm circuit-breaking oraz buforowanie odpowiedzi znajdują się w **zaawansowanym
płynnym interfejsie HTTP** (`HttpRemotePeer` / `FluentInterface`,
tej samej warstwie co `@omnitron-dev/netron-http-core`), a nie w
potoku middleware:

- **Buforowanie** — `HttpCacheManager`, `CacheOptions` (oraz
  płynny kreator dla pojedynczego wywołania `.cache({ ... })`).
- **Circuit breaking** — `CircuitBreakerOptions`.
- **Płynne ponawianie** — `RetryOptions` z polem `attempts`
  (np. `.retry({ attempts: 3 })`). Zwróć uwagę, że to pole `attempts` jest
  opcją *płynnego* ponawiania — nie jest ono powiązane z powyższymi
  opcjami `retry`/`maxRetries` w `HttpClient` i nie istnieje
  middleware do ponawiania żądań.

Są one eksportowane z głównego modułu pakietu do zaawansowanych zastosowań
(`HttpCacheManager`, `RetryManager`, `FluentInterface`,
`CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Są one
udokumentowane przy płynnym interfejsie, a nie tutaj.

## Dobre praktyki {#best-practices}

- **Zawsze używaj `await next()`.** Wywołanie typu fire-and-forget psuje kolejność i
  gubi odpowiedź lub błąd.
- **Zainicjuj `ctx.request.headers` przed zapisem.** Oba pola mogą mieć wartość
  `undefined` (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Ponownie rzucaj błędy w middleware obsługi błędów**, chyba że faktycznie je obsługujesz —
  połykanie błędu ukrywa awarie.
- **Nadawaj nazwy swoim middleware.** `config.name` pojawia się w
  metrykach poszczególnych middleware w potoku (`getMetrics()`).
- **Nie loguj ładunków (payloadów) na produkcji.** Pozostaw `logRequestPayload`
  wyłączone lub użyj `skipServices` / `skipMethods` dla wrażliwych wywołań.

## Zobacz także {#see-also}

- [Klient przeglądarkowy](./browser.md) — opcje `HttpClient`, w tym `retry` / `maxRetries`
- [Uwierzytelnianie](./auth.md) — `AuthenticationClient`, transporty tokenów, tryb cookie
- [Obsługa błędów](./errors.md) — typy i kody błędów
- [Transporty](./transports.md) — co opakowuje middleware
