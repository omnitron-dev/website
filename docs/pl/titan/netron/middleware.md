---
sidebar_position: 3
id: "pl/titan/netron/middleware"
slug: "/pl/docs/titan/netron/middleware"
title: "Middleware RPC"
description: "Opakowywanie pojedynczych wywołań dla zagadnień przekrojowych."
locale: "pl"
canonicalId: "titan/netron/middleware"
canonicalSha256: "a5b6c4846798488b"
---

# Middleware RPC {#rpc-middleware}

Middleware RPC opakowuje wywołania Netron przez HTTP. Działa po stronie serwera, wokół mechanizmu dyspozycji (dispatch). Używaj go do zagadnień przekrojowych stosowanych jednolicie — sprawdzania uwierzytelniania, ograniczania przepustowości (rate limiting), śledzenia (tracing), logowania czy metryk.

Middleware jest **funkcją transportu HTTP**. Potok (pipeline) znajduje się w `netron/transport/http/middleware/`, a właściwą powierzchnią API jest klasa `MiddlewarePipeline` (`MiddlewarePipeline` w `netron/transport/http/middleware/pipeline.ts`) — nie ma interfejsu `INetronMiddleware` ani metody `netron.use()`. Transporty trwałe (WebSocket / TCP / Unix) **nie** tworzą instancji tego potoku. Podczas dyspozycji pakietów wywołują tę samą funkcję autoryzacji wywołań, której używa middleware uwierzytelniania HTTP: zarejestrowane listy ACL, zadeklarowane wymagania metod oraz opcjonalne domyślne odrzucanie (default-deny). Wrapper wywołania otrzymuje wynikowy kontekst uprawnień. Wzorce opisane na tej stronie mają więc zastosowanie wtedy, gdy obsługujesz ruch przez HTTP. (Niezależny od transportu typ *kontekstu* używany poniżej, `NetronMiddlewareContext`, jest zdefiniowany jednokrotnie jako `NetronMiddlewareContext` w `netron/transport/http/middleware/types.ts` i ponownie wykorzystywany przez rozszerzenie specyficzne dla HTTP.)

> Nie należy tego mylić z **middleware DI**, które opakowuje rozwiązywanie zależności w kontenerze. Zobacz [Middleware DI](../di/middleware.md), aby poznać różnicę.

## Funkcja middleware {#the-middleware-function}

Middleware to zwykła funkcja, a nie klasa z metodą `handle()`:

```typescript
import {
  type MiddlewareFunction,
  type NetronMiddlewareContext,
  MiddlewareStage,
} from '@omnitron-dev/titan/netron/transport/http/middleware';

const timing: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  await next();                       // returns void; result lives on ctx.result
  record(ctx.serviceName, ctx.methodName, performance.now() - t0);
};
```

`ctx` (`NetronMiddlewareContext`) zawiera:

- `peer` — `LocalPeer | RemotePeer` obsługujący wywołanie.
- `serviceName` / `methodName` — nazwa wywoływanej usługi i metody.
- `input` — dane wejściowe wywołania; `result` — wartość zwracana (ustawiana wokół wywołania `next()`).
- `error` — ustawiane, jeśli dyspozycja rzuciła wyjątek.
- `metadata` — mapa `Map<string, unknown>` na dane powiązane z pojedynczym wywołaniem; znajdują się tu kontekst uwierzytelniania i nagłówek autoryzacji (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `skipRemaining` — ustaw na `true`, aby pominąć (short-circuit) pozostałą część etapu.

Specyficzny dla HTTP typ `HttpMiddlewareContext` rozszerza ten kontekst o pola `request`, `response`, `route`, `params`, `query`, `body`, `cookies`.

`next()` wywołuje kolejne middleware (lub dyspozycję). Zwraca `Promise<void>` — nie ma żadnego wyniku do zwrócenia; zamiast tego odczytuj i zapisuj `ctx.result`.

## Rejestrowanie middleware {#registering-middleware}

Middleware rejestruje się w `MiddlewarePipeline` serwera HTTP (`httpServer.globalPipeline`), a nie w `Netron`. Potok udostępnia:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Każda rejestracja przyjmuje opcjonalną konfigurację `MiddlewareConfig` (`{ name, priority?, condition?, onError?, services?, methods? }`) oraz `MiddlewareStage`. W praktyce serwer HTTP podłącza własne domyślne middleware (identyfikator żądania, ekstrakcja tokenu, `NetronAuthMiddleware`), natomiast kod inicjalizujący aplikację dodaje niestandardowe middleware w miejscu tworzenia transportu.

## Etapy i kolejność wykonywania {#stages-and-order}

Potok działa w pięciu **etapach** (`MiddlewareStage`), a w obrębie jednego etapu middleware są uporządkowane według `priority` (niższa wartość uruchamia się wcześniej, domyślnie `100`):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — najwcześniejszy etap; serwer HTTP rejestruje tu generowanie identyfikatora żądania i ekstrakcję tokenu.
- **`PRE_INVOKE`** — przed uruchomieniem metody; tu należą uwierzytelnianie/autoryzacja (`NetronAuthMiddleware`), ograniczanie przepustowości i walidacja.
- **`POST_INVOKE` / `POST_PROCESS`** — po dyspozycji; formatowanie odpowiedzi, kompresja, logowanie.
- **`ERROR`** — uruchamia się, gdy któryś z etapów rzuci wyjątek.

Umieszczaj tańsze sprawdzenia przed kosztownymi (np. sprawdzenie limitu zapytań przed ciężkim parsowaniem), nadając im niższą wartość `priority`.

## Niestandardowe middleware — pomiar czasu {#a-custom-middleware--timing}

```typescript
import { type MiddlewareFunction, MiddlewareStage } from '@omnitron-dev/titan/netron/transport/http/middleware';

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  try {
    await next();
    metrics.recordTyped('histogram', 'rpc_duration_ms', {
      app:     'my-api',
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'ok',
    }, performance.now() - t0);
  } catch (e) {
    metrics.recordTyped('histogram', 'rpc_duration_ms', {
      app:     'my-api',
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'error',
    }, performance.now() - t0);
    throw e;
  }
};

pipeline.use(timingMiddleware, { name: 'timing', priority: 5 }, MiddlewareStage.PRE_INVOKE);
```

Titan dostarcza także gotowe fabryki middleware w `NetronBuiltinMiddleware` oraz `HttpBuiltinMiddleware` (`@omnitron-dev/titan/netron/transport/http`):

| Przestrzeń nazw | Gotowe helpery middleware |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware`, `authenticationMiddleware`, `authorizationMiddleware`, `compressionMiddleware` (oraz aliasy `*Middleware`) |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## Polityki dla poszczególnych metod poprzez dekoratory {#per-method-policy-via-decorators}

Dekoratory metod (`@Auth`, `@RateLimit`, `@Cache`) z `@omnitron-dev/titan/decorators` **nie** są klasami middleware — zapisują one metadane `reflect-metadata` na metodzie (`METHOD_AUTH`, `METHOD_RATE_LIMIT`, `METHOD_CACHE`).

- **`@Auth` (oraz `@Public({ auth })`)** SĄ egzekwowane automatycznie przez middleware uwierzytelniania HTTP w Netron oraz przez ścieżkę dyspozycji inline dla WebSocket / TCP / Unix.
- **`@RateLimit` i `@Cache` z `@omnitron-dev/titan/decorators`** w wersji `v0.4.43` wyłącznie dołączają metadane — dyspozytor Netron **nie** egzekwuje ich automatycznie. Do ograniczania przepustowości na poziomie pojedynczych metod użyj `@RateLimit` z [`@omnitron-dev/titan-ratelimit`](../modules/ratelimit.mdx) lub `BuiltInPolicies.rateLimit` wewnątrz `@Auth({ policies })`; dla budżetów żądań na poziomie całego nasłuchiwacza skonfiguruj `TransportRequestLimiter` / `options.rateLimit` na serwerze transportowym.

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';
import { RateLimit } from '@omnitron-dev/titan-ratelimit';

@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, windowMs: 60_000 })
async dangerousOp() { /* … */ }
```

Politykę autoryzacji można również wyrazić bezpośrednio w samym dekoratorze `@Public` (`@Public({ auth: { roles: ['admin'], scopes: ['write:users'] } })`).

## Zawężanie middleware do konkretnych metod {#scoping-middleware-to-specific-methods}

Nie istnieje dekorator `@Skip`. Aby ograniczyć (lub wykluczyć) middleware, użyj filtrów rejestracji w `MiddlewareConfig` — `services` / `methods` (lista ciągów znaków lub `RegExp`) oraz `condition`:

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

Wbudowane middleware uwierzytelniania (`createAuthMiddleware` / `NetronAuthMiddleware`) akceptuje również opcje `skipServices` / `skipMethods` (`AuthMiddlewareOptions`), a dowolne middleware może ustawić `ctx.skipRemaining`, aby przerwać wykonywanie pozostałej części swojego etapu (jest to respektowane przez potok poprzez sprawdzanie `ctx.skipRemaining` w `MiddlewarePipeline`).

## Modyfikowanie żądania {#modifying-the-request}

Middleware może mutować `ctx.input` przed wywołaniem `next()` — na przykład w celu normalizacji danych wejściowych lub wstrzyknięcia danych pochodnych:

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

Stosuj mutacje oszczędnie. Walidacja na poziomie pojedynczych metod lepiej sprawdza się przy regułach dotyczących treści; middleware powinno obsługiwać transformacje przekrojowe (normalizację, przycinanie białych znaków, konwersję do postaci kanonicznej).

## Modyfikowanie odpowiedzi {#modifying-the-response}

`next()` uruchamia dyspozycję i wypełnia `ctx.result`; przekształć wynik po jego powrocie:

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  await next();
  if (typeof ctx.result === 'object' && ctx.result !== null) {
    ctx.result = { ...ctx.result, _serverTimeMs: Date.now() };
  }
};
```

Przydatne do opakowywania odpowiedzi (response envelopes), dodawania wersji lub redagowania wrażliwych danych.

## Przechwytywanie błędów {#error-interception}

Błędy dyspozycji ujawniają się jako wyjątek rzucony przez `next()` (oraz są ustawiane w `ctx.error`). Typowy wzorzec:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

const mapErrors: MiddlewareFunction = async (ctx, next) => {
  try {
    await next();
  } catch (e) {
    if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
      // Convert framework NOT_FOUND error to project-specific shape.
      throw new ProjectNotFoundError(e.message, { /* … */ });
    }
    throw e;
  }
};
```

Unikaj połykania wyjątków. Błędy stłumione przez middleware stają się cichymi awariami; klient otrzymuje pozornie udaną odpowiedź bez rzeczywistego wyniku.

## Antywzorce {#anti-patterns}

- **Wielokrotne wywołanie `next()`.** Rezultat jest niezdefiniowany. Część middleware w łańcuchu wykona się dwukrotnie; klient może otrzymać dwie odpowiedzi lub odpowiedź uszkodzoną.
- **Pomijanie `next()` na podstawie warunku.** Jeśli omijasz metodę, musisz dostarczyć wartość zwracaną. Ominięcie to właściwy wzorzec dla middleware buforującego (zwrócenie wartości z pamięci podręcznej); w przypadku strażników (guards) zamiast tego rzuć błąd.
- **Długotrwałe operacje asynchroniczne.** Każde middleware wydłuża czas trwania wywołania. Dbaj o to, by middleware było szybkie, albo wykonuj pracę asynchronicznie po powrocie z `next()` (np. asynchroniczne logowanie).
- **Współdzielenie stanu między middleware przez zmienne globalne.** Używaj `ctx.metadata` — jest ono izolowane i przypisane do pojedynczego wywołania.
