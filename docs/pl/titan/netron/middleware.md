---
sidebar_position: 3
id: "pl/titan/netron/middleware"
slug: "/pl/docs/titan/netron/middleware"
title: "Middleware RPC"
description: "Opakowywanie wywołań na potrzeby aspektów przekrojowych."
locale: "pl"
canonicalId: "titan/netron/middleware"
canonicalSha256: "ecf71613ca05ed8b"
---

# Middleware RPC {#rpc-middleware}

Middleware RPC opakowuje wywołania Netron realizowane przez HTTP. Działa po stronie serwera, wokół mechanizmu przekazywania wywołań (dispatch). Używaj go do aspektów przekrojowych, które mają zastosowanie w sposób jednolity — weryfikacji uwierzytelniania, ograniczania liczby żądań (rate limiting), śledzenia (tracing), logowania czy zbierania metryk.

Middleware to **funkcja transportu HTTP**. Potok znajduje się w katalogu `netron/transport/http/middleware/`, a właściwym punktem wejścia jest klasa `MiddlewarePipeline` (`MiddlewarePipeline` w pliku `netron/transport/http/middleware/pipeline.ts`) — nie istnieje ani interfejs `INetronMiddleware`, ani metoda `netron.use()`. Transporty trwałe (WebSocket / TCP / Unix) **nie** tworzą instancji tego potoku. Podczas przekazywania pakietu wywołują one tę samą funkcję autoryzacji wywołania, z której korzysta middleware uwierzytelniania HTTP: zarejestrowane listy ACL, zadeklarowane wymagania metod oraz opcjonalną politykę domyślnej odmowy (default-deny). Wrapper wywołania otrzymuje wynikowy kontekst uprawnień. Wzorce opisane na tej stronie mają więc zastosowanie podczas udostępniania usług przez HTTP. (Niezależny od transportu typ *kontekstu* używany poniżej, `NetronMiddlewareContext`, jest zdefiniowany jednorazowo jako `NetronMiddlewareContext` w pliku `netron/transport/http/middleware/types.ts` i ponownie wykorzystywany przez rozszerzenie specyficzne dla HTTP.)

> Nie należy mylić z **middleware DI**, które opakowuje rozwiązywanie zależności w kontenerze. Zobacz [Middleware DI](../di/middleware.md), aby poznać różnicę.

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
- `error` — ustawiane, jeśli przekazanie wywołania rzuciło wyjątek.
- `metadata` — mapa `Map<string, unknown>` na dane specyficzne dla pojedynczego wywołania; tutaj przechowywane są kontekst uwierzytelniania i nagłówek autoryzacji (`ctx.metadata.get('authContext')`).
- `timing` — obiekt `{ start, middlewareTimes }`.
- `skipRemaining` — ustawienie `true` pozwala pominąć pozostałe middleware w bieżącym etapie.

Specyficzny dla HTTP typ `HttpMiddlewareContext` rozszerza ten kontekst o pola `request`, `response`, `route`, `params`, `query`, `body` oraz `cookies`.

Wywołanie `next()` uruchamia kolejne middleware (lub samo przekazanie wywołania). Zwraca ono `Promise<void>` — nie zwraca żadnej wartości wynikowej; zamiast tego należy odczytywać i zapisywać pole `ctx.result`.

## Rejestrowanie middleware {#registering-middleware}

Middleware rejestruje się w obiekcie `MiddlewarePipeline` serwera HTTP, a nie w `Netron`. Potok udostępnia następujące metody:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Każda rejestracja przyjmuje opcjonalną konfigurację `MiddlewareConfig` (`{ name, priority?, condition?, onError?, services?, methods? }`) oraz etap `MiddlewareStage`. W praktyce serwer HTTP podpina własne ustawienia domyślne (identyfikator żądania, ekstrakcję tokenu, `NetronAuthMiddleware`), a kod inicjalizujący aplikację dodaje niestandardowe middleware w miejscu tworzenia transportu.

## Etapy i kolejność wykonywania {#stages-and-order}

Potok działa w pięciu **etapach** (`MiddlewareStage`), a w obrębie danego etapu middleware jest sortowane według wartości `priority` (niższa wartość oznacza wcześniejsze wykonanie, wartość domyślna to `100`):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — najwcześniejszy etap; serwer HTTP rejestruje tu obsługę identyfikatora żądania i ekstrakcję tokenu.
- **`PRE_INVOKE`** — przed uruchomieniem metody; tu trafiają uwierzytelnianie/autoryzacja (`NetronAuthMiddleware`), ograniczanie liczby żądań oraz walidacja.
- **`POST_INVOKE` / `POST_PROCESS`** — po przekazaniu wywołania; formatowanie odpowiedzi, kompresja, logowanie.
- **`ERROR`** — uruchamiany, gdy któryś z etapów rzuci wyjątek.

Tańsze sprawdzenia umieszczaj przed kosztownymi (np. sprawdzanie limitu żądań przed ciężkim parsowaniem), nadając im niższe `priority`.

## Własne middleware — pomiar czasu {#a-custom-middleware--timing}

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

Titan dostarcza także gotowe fabryki w `NetronBuiltinMiddleware` (metryki, logowanie, wyłącznik obwodu, ponawianie prób, buforowanie, …) oraz w `HttpBuiltinMiddleware` (CORS, kompresja, parsowanie treści żądania, nagłówki bezpieczeństwa).

## Polityka na poziomie metody za pomocą dekoratorów {#per-method-policy-via-decorators}

Dekoratory metod (`@Auth`, `@RateLimit`, `@Cache`) **nie** są klasami middleware — zapisują one metadane `reflect-metadata` na metodzie (dekorator `Auth` w `decorators/core.ts`, `:805`, `:822`, przechowujący `METHOD_AUTH` / `METHOD_RATE_LIMIT` / `METHOD_CACHE`). Middleware uwierzytelniania (a w przypadku WS/TCP — wbudowana ścieżka przekazywania wywołań) odczytuje te metadane i egzekwuje określoną politykę:

```typescript
@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, window: 60_000 })
async dangerousOp() { /* … */ }
```

Tę samą politykę można wyrazić bezpośrednio w `@Public` (`@Public({ auth: { roles: ['admin'] }, rateLimit: { limit: 5, window: 60_000 } })`); osobne dekoratory jedynie wizualnie rozdzielają poszczególne aspekty.

W obu przypadkach egzekwowanie polityki odbywa się *wewnątrz* kroku uwierzytelniania/limitowania żądań w potoku (lub bezpośrednio na ścieżce WS/TCP) — nie istnieje osobna instancja middleware dla pojedynczej metody. Krok globalny wykonuje główną pracę (walidację tokenu, identyfikację użytkownika), a metadane dekoratora dostarczają szczegółową politykę.

## Ograniczanie zakresu middleware do wybranych metod {#scoping-middleware-to-specific-methods}

Nie istnieje dekorator `@Skip`. Aby ograniczyć (lub wykluczyć) działanie middleware, użyj filtrów rejestracji w `MiddlewareConfig` — pól `services` / `methods` (lista ciągów znaków lub `RegExp`) oraz `condition`:

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

Wbudowane middleware uwierzytelniania (`createAuthMiddleware` / `NetronAuthMiddleware`) akceptuje również opcje `skipServices` / `skipMethods` (`AuthMiddlewareOptions`), a dowolne middleware może ustawić `ctx.skipRemaining`, aby pominąć pozostałą część swojego etapu (obsługiwane przez potok za pomocą `ctx.skipRemaining` w `MiddlewarePipeline`).

## Modyfikowanie żądania {#modifying-the-request}

Middleware może zmodyfikować `ctx.input` przed wywołaniem `next()` — na przykład w celu normalizacji danych wejściowych lub wstrzyknięcia danych pochodnych:

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

Modyfikuj dane z umiarem. Do reguł dotyczących zawartości lepiej nadaje się walidacja na poziomie konkretnej metody; middleware powinno obsługiwać transformacje przekrojowe (normalizację, przycinanie białych znaków, konwersję do postaci kanonicznej).

## Modyfikowanie odpowiedzi {#modifying-the-response}

Wywołanie `next()` uruchamia przekazanie wywołania i wypełnia `ctx.result`; wynik można przekształcić po jego zakończeniu:

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  await next();
  if (typeof ctx.result === 'object' && ctx.result !== null) {
    ctx.result = { ...ctx.result, _serverTimeMs: Date.now() };
  }
};
```

Jest to przydatne przy opakowywaniu odpowiedzi (envelopes), dodawaniu znaczników wersji czy redagowaniu wrażliwych pól.

## Przechwytywanie błędów {#error-interception}

Błędy przekazania wywołania objawiają się wyjątkiem rzuconym przez `next()` (i są również zapisywane w `ctx.error`). Typowy wzorzec:

```typescript
const mapErrors: MiddlewareFunction = async (ctx, next) => {
  try {
    await next();
  } catch (e) {
    if (e instanceof NotFoundError) {
      // Convert framework error to project-specific shape.
      throw new ProjectNotFoundError(e.message, { /* … */ });
    }
    throw e;
  }
};
```

Unikaj połykania błędów. Błędy stłumione przez middleware stają się cichymi awariami; klient otrzymuje odpowiedź oznaczoną jako udaną, która nie zawiera rzeczywistego wyniku.

## Antywzorce {#anti-patterns}

- **Wielokrotne wywołanie `next()`.** Wynik takiego działania jest nieokreślony. Część middleware w łańcuchu wykona się dwukrotnie, a klient może otrzymać dwie odpowiedzi lub uszkodzoną odpowiedź.
- **Pomijanie `next()` na podstawie warunku.** Jeśli omijasz wywołanie metody, musisz dostarczyć wartość zwracaną. Pominięcie jest właściwym wzorcem dla middleware buforującego (zwrócenie wartości z pamięci podręcznej); w przypadku strażników (guards) należy zamiast tego rzucić błąd.
- **Długotrwałe operacje asynchroniczne.** Każde middleware wydłuża czas trwania wywołania. Utrzymuj middleware szybkim lub wykonuj operacje asynchronicznie po powrocie z `next()` (np. asynchroniczne logowanie).
- **Współdzielenie stanu między middleware za pomocą zmiennych globalnych.** Używaj `ctx.metadata` — jest ono przypisane do pojedynczego wywołania i odizolowane.
