---
sidebar_position: 3
id: "pl/titan/netron/middleware"
slug: "/pl/docs/titan/netron/middleware"
title: "Middleware RPC"
description: "Opakowywanie pojedynczych wywołań dla zagadnień przekrojowych."
locale: "pl"
canonicalId: "titan/netron/middleware"
canonicalSha256: "86e93258517c74f9"
---

# Middleware RPC {#rpc-middleware}

Middleware RPC opakowuje wywołania Netron po HTTP. Działa po stronie serwera,
wokół mechanizmu dispatch. Używaj go do zagadnień przekrojowych stosowanych
jednolicie — sprawdzania uwierzytelniania, ograniczania liczby żądań (rate limiting),
śledzenia (tracing), logowania czy metryk.

Middleware jest **funkcją transportu HTTP**. Potok (pipeline) znajduje się w
`netron/transport/http/middleware/`, a właściwą powierzchnią API jest klasa
`MiddlewarePipeline` (`MiddlewarePipeline` w `netron/transport/http/middleware/pipeline.ts`) —
nie ma interfejsu `INetronMiddleware` ani metody `netron.use()`. Transporty
trwałe (WebSocket / TCP / Unix) **nie** tworzą instancji tego potoku. Podczas
obsługi pakietów wywołują tę samą funkcję autoryzacji wywołania, z której
korzysta middleware uwierzytelniania HTTP: zarejestrowane listy ACL,
zadeklarowane wymagania metod oraz opcjonalne domyślne odrzucanie (default-deny).
Wrapper wywołania otrzymuje wynikowy kontekst uprawnień. Dlatego wzorce
opisane na tej stronie mają zastosowanie wtedy, gdy udostępniasz usługi po
HTTP. (Używany poniżej niezależny od transportu typ *kontekstu*,
`NetronMiddlewareContext`, jest zdefiniowany raz jako `NetronMiddlewareContext`
w `netron/transport/http/middleware/types.ts` i ponownie wykorzystywany przez
rozszerzenie specyficzne dla HTTP.)

> Nie należy go mylić z **middleware DI**, które opakowuje rozwiązywanie
> zależności w kontenerze. Zobacz [Middleware DI](../di/middleware.md), aby
> poznać różnicę.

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

Obiekt `ctx` (`NetronMiddlewareContext`) zawiera:

- `peer` — obiekt `LocalPeer | RemotePeer` obsługujący wywołanie.
- `serviceName` / `methodName` — nazwa wywoływanej usługi i metody.
- `input` — dane wejściowe wywołania; `result` — wartość zwracana (ustawiana wokół wywołania `next()`).
- `error` — ustawiane, jeśli dispatch rzucił wyjątek.
- `metadata` — mapa `Map<string, unknown>` na dane powiązane z pojedynczym
  wywołaniem; znajdują się tu kontekst uwierzytelniania oraz nagłówek
  autoryzacji (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `signal` / `deadline` — opcjonalny sygnał `AbortSignal` oraz lokalny termin
  wykonania wywołania z `performance.now()` współdzielony z
  `getCurrentInvocationContext()`.
- `skipRemaining` — ustaw na `true`, aby pominąć resztę bieżącego etapu.

Specyficzny dla HTTP typ `HttpMiddlewareContext` rozszerza ten obiekt o pola
`request`, `response`, `route`, `params`, `query`, `body`, `cookies`.

`next()` wywołuje kolejne middleware (lub dispatch). Zwraca `Promise<void>` —
nie zwraca żadnej wartości wynikowej; zamiast tego należy odczytywać i
zapisywać `ctx.result`.

## Rejestrowanie middleware {#registering-middleware}

Middleware rejestruje się w obiekcie `MiddlewarePipeline` serwera HTTP
(`httpServer.globalPipeline`), a nie bezpośrednio w `Netron`. Potok udostępnia:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Każda rejestracja przyjmuje opcjonalną konfigurację `MiddlewareConfig`
(`{ name, priority?, condition?, onError?, services?, methods? }`) oraz etap
`MiddlewareStage`. W praktyce serwer HTTP podłącza własne domyślne middleware
(request-id, ekstrakcja tokenu, `NetronAuthMiddleware`); kod startowy aplikacji
dodaje niestandardowe middleware w miejscu tworzenia transportu.

## Etapy i kolejność wykonywania {#stages-and-order}

Potok działa w pięciu **etapach** (`MiddlewareStage`), a w obrębie jednego etapu
middleware są uporządkowane według `priority` (niższa wartość wykonuje się
wcześniej, domyślnie `100`):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — najwcześniejszy etap; serwer HTTP rejestruje tu obsługę
  request-id oraz ekstrakcję tokenu.
- **`PRE_INVOKE`** — przed uruchomieniem metody; tu trafia uwierzytelnianie i
  autoryzacja (`NetronAuthMiddleware`), ograniczanie liczby żądań oraz walidacja.
- **`POST_INVOKE` / `POST_PROCESS`** — po zakończeniu dispatch; kształtowanie
  odpowiedzi, kompresja, logowanie.
- **`ERROR`** — uruchamia się, gdy któryś z etapów rzuci wyjątek.

Umieszczaj tańsze sprawdzenia przed bardziej kosztownymi (np. sprawdzanie
limitu żądań przed ciężkim parsowaniem), nadając im niższy `priority`.

## Własne middleware — pomiar czasu {#a-custom-middleware--timing}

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

Titan dostarcza również gotowe fabryki middleware w `NetronBuiltinMiddleware`
oraz `HttpBuiltinMiddleware` (`@omnitron-dev/titan/netron/transport/http`):

| Przestrzeń nazw | Gotowe helpery middleware |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware`, `authenticationMiddleware`, `authorizationMiddleware`, `compressionMiddleware` (oraz aliasy `*Middleware`) |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## Polityki dla poszczególnych metod przez dekoratory {#per-method-policy-via-decorators}

Dekoratory metod (`@Auth`, `@RateLimit`, `@Cache`) z
`@omnitron-dev/titan/decorators` **nie** są klasami middleware — zapisują one na
metodzie metadane `reflect-metadata` (`METHOD_AUTH`, `METHOD_RATE_LIMIT`,
`METHOD_CACHE`).

- **`@Auth` (oraz `@Public({ auth })`)** SĄ egzekwowane automatycznie przez
  middleware uwierzytelniania HTTP w Netron oraz przez wbudowaną ścieżkę
  dispatch w transportach WebSocket / TCP / Unix.
- **`@RateLimit` i `@Cache` z `@omnitron-dev/titan/decorators`** w wersji
  `v0.4.46` jedynie dołączają metadane — dispatcher Netron **nie** egzekwuje
  ich automatycznie. Aby ograniczać liczbę żądań na poziomie pojedynczej metody,
  użyj `@RateLimit` z [`@omnitron-dev/titan-ratelimit`](../modules/ratelimit.mdx)
  lub `BuiltInPolicies.rateLimit` wewnątrz `@Auth({ policies })`; dla limitów
  żądań na poziomie całego nasłuchującego serwera skonfiguruj
  `TransportRequestLimiter` / `options.rateLimit` w serwerze transportu.

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';
import { RateLimit } from '@omnitron-dev/titan-ratelimit';

@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, windowMs: 60_000 })
async dangerousOp() { /* … */ }
```

Politykę autoryzacji można też wyrazić bezpośrednio na samym dekoratorze
`@Public` (`@Public({ auth: { roles: ['admin'], scopes: ['write:users'] } })`).

## Ograniczanie zasięgu middleware do wybranych metod {#scoping-middleware-to-specific-methods}

Nie ma dekoratora `@Skip`. Aby zawęzić (lub wykluczyć) działanie middleware,
użyj filtrów rejestracji w `MiddlewareConfig` — `services` / `methods` (lista
ciągów znaków lub `RegExp`) oraz `condition`:

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

Wbudowane middleware uwierzytelniania (`createAuthMiddleware` /
`NetronAuthMiddleware`) akceptuje również opcje `skipServices` / `skipMethods`
(`AuthMiddlewareOptions`), a dowolne middleware może ustawić
`ctx.skipRemaining`, aby pominąć resztę swojego etapu (jest to respektowane
przez potok poprzez sprawdzanie `ctx.skipRemaining` w `MiddlewarePipeline`).

## Modyfikowanie żądania {#modifying-the-request}

Middleware może modyfikować `ctx.input` przed wywołaniem `next()` — na przykład
w celu normalizacji danych wejściowych lub wstrzyknięcia danych pochodnych:

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

Modyfikuj dane oszczędnie. Reguły dotyczące konkretnej treści lepiej realizować
przez walidację dla danej metody; middleware powinno obsługiwać przekrojowe
transformacje (normalizację, przycinanie białych znaków, konwersję do postaci
kanonicznej).

## Modyfikowanie odpowiedzi {#modifying-the-response}

`next()` uruchamia dispatch i wypełnia `ctx.result`; zmodyfikuj tę wartość po
jego wykonaniu:

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  await next();
  if (typeof ctx.result === 'object' && ctx.result !== null) {
    ctx.result = { ...ctx.result, _serverTimeMs: Date.now() };
  }
};
```

Przydaje się to przy otaczaniu odpowiedzi kopertą (response envelope),
dodawaniu wersji czy cenzurowaniu wrażliwych pól.

## Przechwytywanie błędów {#error-interception}

Błędy z etapu dispatch objawiają się jako wyjątek rzucony przez `next()` (są
również zapisywane w `ctx.error`). Typowy wzorzec:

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

Unikaj połykania błędów. Błędy stłumione przez middleware stają się cichymi
awariami; klient otrzymuje wtedy odpowiedź oznaczoną jako udaną, która nie
zawiera rzeczywistego wyniku.

## Antywzorce {#anti-patterns}

- **Wielokrotne wywołanie `next()`.** Skutek jest nieokreślony. Część
  middleware w łańcuchu wykona się dwukrotnie; klient może otrzymać dwie
  odpowiedzi albo odpowiedź uszkodzoną.
- **Pomijanie `next()` na podstawie warunku.** Jeśli omijasz wykonanie metody,
  musisz dostarczyć wartość zwracaną. Pominięcie wywołania jest właściwym
  wzorcem dla middleware pamięci podręcznej (zwrócenie wartości z cache); w
  przypadku strażników (guards) zamiast tego rzuć błąd.
- **Długotrwałe operacje asynchroniczne.** Każde middleware wydłuża czas
  trwania wywołania. Dbaj o to, aby middleware było szybkie, albo uruchamiaj
  zadania asynchronicznie po powrocie z `next()` (np. asynchroniczne logowanie).
- **Współdzielenie stanu między middleware przez zmienne globalne.** Używaj
  `ctx.metadata` — jest ono przypisane do pojedynczego wywołania i odizolowane.
