---
sidebar_position: 3
id: "pl/titan/netron/middleware"
slug: "/pl/docs/titan/netron/middleware"
title: "Middleware RPC"
description: "Opakowywanie pojedynczych wywołań dla zagadnień przekrojowych."
locale: "pl"
canonicalId: "titan/netron/middleware"
canonicalSha256: "dcd77b3bb2a25a96"
---

# Middleware RPC {#rpc-middleware}

Middleware RPC opakowuje wywołania Netron przesyłane przez HTTP. Działa po
stronie serwera, wokół warstwy dispatch. Używaj go do zagadnień przekrojowych,
które stosuje się jednolicie — sprawdzania uwierzytelniania, ograniczania
liczby żądań, śledzenia, logowania i metryk.

Middleware to **funkcja transportu HTTP**. Potok znajduje się w
`netron/transport/http/middleware/`, a rzeczywisty interfejs stanowi klasa
`MiddlewarePipeline` (`MiddlewarePipeline` w `netron/transport/http/middleware/pipeline.ts`) —
nie ma interfejsu `INetronMiddleware` ani metody `netron.use()`. Transporty
trwałe (WebSocket / TCP / Unix) **nie** tworzą instancji tego potoku.
Wywołują one przy obsłudze pakietu tę samą funkcję autoryzacji wywołania, z której
korzysta middleware uwierzytelniania HTTP: zarejestrowane listy ACL, zadeklarowane
wymagania metod oraz opcjonalne domyślne odrzucanie. Wrapper wywołania otrzymuje
wynikowy kontekst uprawnień. Wzorce opisane na tej stronie mają więc zastosowanie
podczas serwowania przez HTTP. (Używany poniżej, niezależny od transportu typ
*kontekstu* `NetronMiddlewareContext` jest zdefiniowany raz jako
`NetronMiddlewareContext` w `netron/transport/http/middleware/types.ts` i ponownie
wykorzystywany przez rozszerzenie specyficzne dla HTTP.)

> Nie mylić z **middleware DI**, które opakowuje rozwiązywanie zależności w
> kontenerze. Zobacz [Middleware DI](../di/middleware.md), aby poznać różnicę.

## Funkcja middleware {#the-middleware-function}

Middleware jest zwykłą funkcją, a nie klasą z metodą `handle()`:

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
- `serviceName` / `methodName` — informacje o tym, co jest wywoływane.
- `input` — dane wejściowe wywołania; `result` — wartość zwracana (ustawiana wokół `next()`).
- `error` — ustawiany, jeśli warstwa dispatch rzuciła wyjątek.
- `metadata` — mapa `Map<string, unknown>` na dane pojedynczego wywołania;
  tutaj znajdują się kontekst uwierzytelniania oraz nagłówek autoryzacji
  (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `skipRemaining` — ustaw na `true`, aby przerwać wykonywanie reszty etapu.

Specyficzny dla HTTP typ `HttpMiddlewareContext` rozszerza ten kontekst o `request`,
`response`, `route`, `params`, `query`, `body`, `cookies`.

`next()` wywołuje kolejne middleware (lub warstwę dispatch). Zwraca
`Promise<void>` — nie zwraca żadnego wyniku; zamiast tego należy odczytywać
i modyfikować `ctx.result`.

## Rejestrowanie middleware {#registering-middleware}

Middleware rejestruje się w `MiddlewarePipeline` serwera HTTP, a nie w
`Netron`. Potok udostępnia:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Każda rejestracja przyjmuje opcjonalny obiekt `MiddlewareConfig`
(`{ name, priority?, condition?, onError?, services?, methods? }`) oraz
`MiddlewareStage`. W praktyce serwer HTTP konfiguruje własne wartości
domyślne (identyfikator żądania, wyodrębnianie tokenu, `NetronAuthMiddleware`);
kod inicjalizujący aplikację dodaje niestandardowe middleware w miejscu
tworzenia transportu.

## Etapy i kolejność {#stages-and-order}

Potok wykonuje się w pięciu **etapach** (`MiddlewareStage`), a w obrębie
jednego etapu middleware jest uporządkowane według wartości `priority` (niższa
wartość wykonuje się wcześniej, domyślnie `100`):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — najwcześniejszy etap; serwer HTTP rejestruje tu
  identyfikator żądania oraz wyodrębnianie tokenu.
- **`PRE_INVOKE`** — przed uruchomieniem metody; tu należą
  uwierzytelnianie/autoryzacja (`NetronAuthMiddleware`), ograniczanie liczby
  żądań i walidacja.
- **`POST_INVOKE` / `POST_PROCESS`** — po wykonaniu dispatch; kształtowanie
  odpowiedzi, kompresja, logowanie.
- **`ERROR`** — uruchamiany, gdy dowolny etap rzuci wyjątek.

Umieszczaj tańsze sprawdzenia przed kosztowniejszymi (sprawdzenie limitu
żądań przed ciężkim parsowaniem), nadając im niższy `priority`.

## Niestandardowe middleware — pomiar czasu {#a-custom-middleware--timing}

```typescript
import { type MiddlewareFunction, MiddlewareStage } from '@omnitron-dev/titan/netron/transport/http/middleware';

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  try {
    await next();
    metrics.histogram('rpc.duration_ms', {
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'ok',
    }).observe(performance.now() - t0);
  } catch (e) {
    metrics.histogram('rpc.duration_ms', {
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'error',
    }).observe(performance.now() - t0);
    throw e;
  }
};

pipeline.use(timingMiddleware, { name: 'timing', priority: 5 }, MiddlewareStage.PRE_INVOKE);
```

Titan dostarcza również gotowe fabryki middleware w `NetronBuiltinMiddleware`
oraz `HttpBuiltinMiddleware` (`@omnitron-dev/titan/netron/transport/http`):

| Przestrzeń nazw | Gotowe helpery middleware |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware` |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## Polityka dla pojedynczych metod poprzez dekoratory {#per-method-policy-via-decorators}

Dekoratory metod (`@Auth`, `@RateLimit`, `@Cache`) **nie** są klasami
middleware — zapisują one `reflect-metadata` bezpośrednio na metodzie
(dekorator `Auth` w `decorators/core.ts`, `:805`, `:822`, przechowujący
`METHOD_AUTH` / `METHOD_RATE_LIMIT` / `METHOD_CACHE`). Middleware uwierzytelniania
(oraz ścieżka dispatch wbudowana dla WS/TCP) odczytuje te metadane i je egzekwuje:

```typescript
@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, window: 60_000 })
async dangerousOp() { /* … */ }
```

Tę samą politykę można wyrazić bezpośrednio w `@Public`
(`@Public({ auth: { roles: ['admin'] }, rateLimit: { limit: 5, window: 60_000 } })`);
osobne dekoratory jedynie wizualnie oddzielają poszczególne zagadnienia.

W obu przypadkach egzekwowanie odbywa się *wewnątrz* kroku
uwierzytelniania/ograniczania liczby żądań w potoku (lub bezpośrednio na
ścieżce WS/TCP) — nie powstaje osobna instancja middleware dla każdej metody.
Globalny krok wykonuje cięższą pracę (walidację tokenu, ustalenie użytkownika),
natomiast metadane dekoratora dostarczają konkretnej polityki.

## Ograniczanie zasięgu middleware do wybranych metod {#scoping-middleware-to-specific-methods}

Nie istnieje dekorator `@Skip`. Aby ograniczyć (lub wykluczyć) middleware, użyj
filtrów rejestracji w `MiddlewareConfig` — `services` / `methods` (lista
ciągów znaków lub `RegExp`) oraz `condition`:

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

Wbudowane middleware uwierzytelniania (`createAuthMiddleware` /
`NetronAuthMiddleware`) przyjmuje również opcje `skipServices` / `skipMethods`
(`AuthMiddlewareOptions`), a dowolne middleware może ustawić `ctx.skipRemaining`,
aby przerwać resztę swojego etapu (jest to respektowane przez potok przy
sprawdzaniu `ctx.skipRemaining` w `MiddlewarePipeline`).

## Modyfikowanie żądania {#modifying-the-request}

Middleware może modyfikować `ctx.input` przed wywołaniem `next()` — na
przykład w celu normalizacji danych wejściowych lub wstrzyknięcia danych
pochodnych:

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

Modyfikuj dane oszczędnie. Walidacja na poziomie konkretnej metody lepiej
sprawdza się w przypadku reguł dotyczących zawartości; middleware powinno
obsługiwać transformacje przekrojowe (normalizację, przycinanie białych znaków,
konwersję do postaci kanonicznej).

## Modyfikowanie odpowiedzi {#modifying-the-response}

`next()` uruchamia warstwę dispatch i wypełnia `ctx.result`; zmodyfikuj ten
wynik po jej zakończeniu:

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  await next();
  if (typeof ctx.result === 'object' && ctx.result !== null) {
    ctx.result = { ...ctx.result, _serverTimeMs: Date.now() };
  }
};
```

Przydaje się to przy obwolutach odpowiedzi, dodawaniu znaczników wersji czy
redagowaniu danych.

## Przechwytywanie błędów {#error-interception}

Błędy warstwy dispatch objawiają się jako wyjątek rzucony przez `next()` (a
także są zapisywane w `ctx.error`). Typowy wzorzec:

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

Unikaj wyciszania błędów. Błędy stłumione przez middleware zamieniają się w
ciche awarie — klient otrzymuje odpowiedź oznaczoną jako udaną, ale pozbawioną
rzeczywistego wyniku.

## Antywzorce {#anti-patterns}

- **Wielokrotne wywoływanie `next()`.** Wynik jest niezdefiniowany. Część
  middleware w łańcuchu wykona się dwukrotnie, a klient może otrzymać dwie
  odpowiedzi lub odpowiedź uszkodzoną.
- **Pomijanie `next()` na podstawie warunku.** Jeśli omijasz wykonanie metody,
  musisz dostarczyć wartość zwracaną. Ominięcie jest właściwym wzorcem dla
  middleware buforującego (zwrócenie wartości z pamięci podręcznej); w
  przypadku strażników zamiast tego rzuć błąd.
- **Długotrwałe operacje asynchroniczne.** Każde middleware wydłuża czas
  trwania wywołania. Dbaj o to, by middleware było szybkie, albo wykonuj pracę
  asynchronicznie po powrocie z `next()` (np. asynchroniczne logowanie).
- **Współdzielenie stanu między middleware poprzez zmienne globalne.** Używaj
  `ctx.metadata` — jest przypisane do pojedynczego wywołania i odizolowane.
