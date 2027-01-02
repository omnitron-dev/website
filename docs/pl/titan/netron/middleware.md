---
sidebar_position: 3
id: "pl/titan/netron/middleware"
slug: "/pl/docs/titan/netron/middleware"
title: "Middleware RPC"
description: "Opakowywanie pojedynczych wywołań dla zagadnień przekrojowych."
locale: "pl"
canonicalId: "titan/netron/middleware"
canonicalSha256: "26a1d039a205535d"
---

# Middleware RPC {#rpc-middleware}

Middleware RPC opakowuje wywołania Netron po stronie HTTP. Działa po stronie
serwera, wokół dyspozycji wywołania. Używaj go do zagadnień przekrojowych
stosowanych jednolicie — sprawdzania uwierzytelniania, ograniczania szybkości
żądań (rate limiting), śledzenia, logowania i metryk.

Middleware jest **funkcją transportu HTTP**. Potok znajduje się w
`netron/transport/http/middleware/`, a właściwy interfejs stanowi klasa
`MiddlewarePipeline` (`MiddlewarePipeline` w `netron/transport/http/middleware/pipeline.ts`) — nie ma
interfejsu `INetronMiddleware` ani metody `netron.use()`. Transporty
trwałe (WebSocket / TCP / Unix) **nie** tworzą instancji tego potoku.
Podczas dyspozycji pakietu wywołują tę samą funkcję autoryzacji wywołania,
której używa middleware uwierzytelniania HTTP: zarejestrowane listy ACL,
zadeklarowane wymagania metod oraz opcjonalną politykę domyślnej odmowy.
Wrapper wywołania otrzymuje wynikowy kontekst uprawnień. Wzorce opisane na
tej stronie mają więc zastosowanie wtedy, gdy udostępniasz usługi przez HTTP.
(Niezależny od transportu typ *kontekstu* używany poniżej,
`NetronMiddlewareContext`, jest zdefiniowany raz jako `NetronMiddlewareContext`
w `netron/transport/http/middleware/types.ts` i ponownie wykorzystywany przez
rozszerzenie specyficzne dla HTTP).

> Nie myl tego z **middleware DI**, które opakowuje rozwiązywanie zależności
> w kontenerze. Zobacz [Middleware DI](../di/middleware.md), aby poznać
> różnicę.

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
- `serviceName` / `methodName` — co jest wywoływane.
- `input` — dane wejściowe wywołania; `result` — wartość zwracana (ustawiana wokół `next()`).
- `error` — ustawiane, jeśli dyspozycja rzuciła wyjątek.
- `metadata` — mapa `Map<string, unknown>` na dane specyficzne dla wywołania;
  znajdują się tu kontekst uwierzytelniania oraz nagłówek autoryzacji
  (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `signal` / `deadline` — opcjonalny `AbortSignal` oraz lokalny termin
  wywołania `performance.now()` współdzielony z `getCurrentInvocationContext()`.
- `skipRemaining` — ustaw na `true`, aby przerwać wykonanie reszty bieżącego etapu.

Specyficzny dla HTTP typ `HttpMiddlewareContext` rozszerza ten kontekst o pola
`request`, `response`, `route`, `params`, `query`, `body`, `cookies`.

Funkcja `next()` wywołuje kolejne middleware wyłącznie w obrębie **tego samego
etapu** — `HttpServer` wykonuje `PRE_PROCESS`, `PRE_INVOKE`, dyspozycję metody,
`POST_INVOKE`, `POST_PROCESS` oraz `ERROR` jako osobne przebiegi potoku, więc
`next()` nigdy nie opakowuje samej dyspozycji metody. Zwraca `Promise<void>`
(w przypadku ładunku odpowiedzi HTTP `HttpServer` serializuje
`(ctx as { output?: unknown }).output`, a nie `ctx.result`).

## Rejestrowanie middleware {#registering-middleware}

Middleware rejestruje się w `MiddlewarePipeline` serwera HTTP
(`httpServer.globalPipeline`), a nie w obiekcie `Netron`. Potok udostępnia:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Każda rejestracja przyjmuje opcjonalną konfigurację `MiddlewareConfig`
(`{ name, priority?, condition?, onError?, services?, methods? }`) oraz
`MiddlewareStage`. W praktyce serwer HTTP samodzielnie podpina własne
domyślne elementy (identyfikator żądania, ekstrakcję tokenu,
`NetronAuthMiddleware`), a kod startowy aplikacji dodaje własne middleware
w miejscu konstruowania transportu.

## Etapy i kolejność {#stages-and-order}

Potok wykonuje się w pięciu **etapach** (`MiddlewareStage`), a w obrębie etapu
middleware są porządkowane według `priority` (niższa wartość uruchamia się
wcześniej, domyślnie `100`):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — najwcześniejszy etap; serwer HTTP rejestruje tu
  identyfikator żądania i ekstrakcję tokenu.
- **`PRE_INVOKE`** — przed uruchomieniem metody; tu należą uwierzytelnianie/autoryzacja
  (`NetronAuthMiddleware`), ograniczanie szybkości żądań (rate limiting) oraz walidacja.
- **`POST_INVOKE` / `POST_PROCESS`** — po dyspozycji; kształtowanie odpowiedzi,
  kompresja, logowanie.
- **`ERROR`** — uruchamiany, gdy któryś z etapów rzuci błąd.

Tańsze sprawdzenia umieszczaj przed kosztownymi (np. sprawdzenie limitu żądań
przed ciężkim parsowaniem), nadając im niższą wartość `priority`.

## Własne middleware — pomiar czasu {#a-custom-middleware--timing}

```typescript
import { type MiddlewareFunction, MiddlewareStage } from '@omnitron-dev/titan/netron/transport/http/middleware';

// Because each MiddlewareStage runs as a separate pass (next() does not wrap
// dispatch), measure end-to-end call duration using ctx.timing.start across
// POST_INVOKE (success) and ERROR (failure):
const recordSuccessTiming: MiddlewareFunction = async (ctx, next) => {
  metrics.recordTyped('histogram', 'rpc_duration_ms', {
    app:     'my-api',
    service: ctx.serviceName,
    method:  ctx.methodName,
    outcome: 'ok',
  }, performance.now() - ctx.timing.start);
  await next();
};

const recordErrorTiming: MiddlewareFunction = async (ctx, next) => {
  metrics.recordTyped('histogram', 'rpc_duration_ms', {
    app:     'my-api',
    service: ctx.serviceName,
    method:  ctx.methodName,
    outcome: 'error',
  }, performance.now() - ctx.timing.start);
  await next();
};

pipeline.use(recordSuccessTiming, { name: 'timing-ok', priority: 5 }, MiddlewareStage.POST_INVOKE);
pipeline.use(recordErrorTiming,   { name: 'timing-err', priority: 5 }, MiddlewareStage.ERROR);
```

Titan dostarcza także gotowe fabryki middleware w `NetronBuiltinMiddleware`
oraz `HttpBuiltinMiddleware` (`@omnitron-dev/titan/netron/transport/http`):

| Przestrzeń nazw | Gotowe helpery middleware |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware`, `authenticationMiddleware`, `authorizationMiddleware`, `compressionMiddleware` (plus aliasy `*Middleware`) |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## Polityka per metoda za pomocą dekoratorów {#per-method-policy-via-decorators}

Dekoratory metod (`@Auth`, `@RateLimit`, `@Cache`) z pakietu
`@omnitron-dev/titan/decorators` **nie** są klasami middleware — zapisują one
metadane `reflect-metadata` bezpośrednio na metodzie (`METHOD_AUTH`,
`METHOD_RATE_LIMIT`, `METHOD_CACHE`).

- **`@Auth` (oraz `@Public({ auth })`)** JEST egzekwowany automatycznie przez
  middleware uwierzytelniania HTTP w Netron oraz przez ścieżkę bezpośredniej
  dyspozycji w WebSocket / TCP / Unix.
- **`@RateLimit` i `@Cache` z `@omnitron-dev/titan/decorators`** w wersji `v0.4.51`
  jedynie dołączają metadane — dyspozytor Netron **nie** egzekwuje ich
  automatycznie. Aby ograniczać szybkość żądań per metoda, użyj `@RateLimit`
  z [`@omnitron-dev/titan-ratelimit`](../modules/ratelimit.mdx) albo
  `BuiltInPolicies.rateLimit` wewnątrz `@Auth({ policies })`; dla budżetów żądań
  na poziomie całego listenera skonfiguruj `TransportRequestLimiter` /
  `options.rateLimit` na serwerze transportu.

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';
import { RateLimit } from '@omnitron-dev/titan-ratelimit';

@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, windowMs: 60_000 })
async dangerousOp() { /* … */ }
```

Politykę autoryzacji można też zapisać bezpośrednio w samym dekoratorze `@Public`
(`@Public({ auth: { roles: ['admin'], scopes: ['write:users'] } })`).

## Ograniczanie zakresu middleware do wybranych metod {#scoping-middleware-to-specific-methods}

Nie istnieje dekorator `@Skip`. Aby ograniczyć działanie (lub wykluczyć)
middleware, użyj filtrów rejestracji w `MiddlewareConfig` — `services` /
`methods` (lista ciągów znaków lub `RegExp`) oraz `condition`:

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

Wbudowane middleware uwierzytelniania (`createAuthMiddleware` /
`NetronAuthMiddleware`) akceptuje również opcje `skipServices` / `skipMethods`
(`AuthMiddlewareOptions`), a każde middleware może ustawić `ctx.skipRemaining`,
aby pominąć resztę bieżącego etapu (respektowane przez potok przy
`ctx.skipRemaining` w `MiddlewarePipeline`).

## Modyfikowanie żądania {#modifying-the-request}

W wersji `v0.4.51` metoda `HttpServer.invokeMethod` waliduje `message.input`
po etapach `PRE_PROCESS` i `PRE_INVOKE`, nadpisuje `ctx.input` i przekazuje
zwalidowany ładunek do handlera usługi — dlatego mutowanie `ctx.input` w
middleware **nie** dociera do metody usługi. Aby przekazać wyliczone dane
żądania dalej w potoku, zapisz je w `ctx.metadata`; aby znormalizować lub
przyciąć argumenty RPC, użyj schematu Zod `.transform(...)` w kontrakcie albo
wykonaj normalizację wewnątrz handlera:

```typescript
const attachRequestMeta: MiddlewareFunction = async (ctx, next) => {
  ctx.metadata.set('receivedAt', Date.now());
  await next();
};

pipeline.use(attachRequestMeta, { name: 'request-meta' }, MiddlewareStage.PRE_INVOKE);
```

## Modyfikowanie odpowiedzi {#modifying-the-response}

Middleware kształtujące odpowiedź rejestruj w `MiddlewareStage.POST_INVOKE` (lub
`POST_PROCESS`). `HttpServer` serializuje do odpowiedzi HTTP pole
`(ctx as { output?: unknown }).output` (a nie `ctx.result`):

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  const httpCtx = ctx as { output?: unknown };
  if (typeof httpCtx.output === 'object' && httpCtx.output !== null) {
    httpCtx.output = { ...httpCtx.output, _serverTimeMs: Date.now() };
  }
  await next();
};

pipeline.use(stamp, { name: 'stamp' }, MiddlewareStage.POST_INVOKE);
```

Przydaje się to do kopert odpowiedzi, dodawania wersji lub maskowania wrażliwych pól.

## Przechwytywanie błędów {#error-interception}

Ponieważ `PRE_INVOKE` kończy się przed dyspozycją, konstrukcja
`try { await next(); } catch` w `PRE_INVOKE` nie przechwyci wyjątków rzuconych
przez handler. Zamiast tego `HttpServer` przypisuje przechwycony błąd
`TitanError` do `ctx.error` i uruchamia `MiddlewareStage.ERROR` na potrzeby
logowania, metryk i alertów (odpowiedź HTTP nadal jest formatowana z
pierwotnie przechwyconego `TitanError`, więc w `v0.4.51` etap
`MiddlewareStage.ERROR` służy do obserwacji błędów, a nie do przebudowy treści
odpowiedzi):

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

const observeErrors: MiddlewareFunction = async (ctx, next) => {
  if (ctx.error instanceof TitanError && ctx.error.code === ErrorCode.NOT_FOUND) {
    logger.warn({ service: ctx.serviceName, method: ctx.methodName }, ctx.error.message);
  }
  await next();
};

pipeline.use(observeErrors, { name: 'observe-errors' }, MiddlewareStage.ERROR);
```

## Antywzorce {#anti-patterns}

- **Wielokrotne wywoływanie `next()`.** Wynik jest niezdefiniowany.
  Niektóre middleware w łańcuchu wykonają się dwukrotnie; klient może
  otrzymać dwie odpowiedzi lub odpowiedź uszkodzoną.
- **Pomijanie `next()` na podstawie warunku.** Jeśli omijasz wywołanie
  metody, musisz dostarczyć wartość zwracaną. Pominięcie jest właściwym
  wzorcem dla middleware cache'ującego (zwrócenie wartości z pamięci podręcznej);
  w strażnikach (guards) zamiast tego rzucaj błąd.
- **Długotrwałe operacje asynchroniczne.** Każde middleware wydłuża czas
  trwania wywołania. Utrzymuj middleware szybkie albo uruchamiaj ciężką pracę
  asynchronicznie po powrocie z `next()` (np. asynchroniczne logowanie).
- **Współdzielenie stanu między middleware przez zmienne globalne.** Używaj
  `ctx.metadata` — jest odizolowane i przypisane do pojedynczego wywołania.
