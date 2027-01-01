---
sidebar_position: 9
id: "pl/frontend/netron/errors"
slug: "/pl/docs/frontend/netron/errors"
title: "Obsługa błędów"
description: "Typowane błędy przesyłane przez sieć, klasyfikacja ponowień oraz wzorce odzyskiwania sprawności."
locale: "pl"
canonicalId: "frontend/netron/errors"
canonicalSha256: "7b51dcb9d11dec28"
---

# Obsługa błędów {#error-handling}

Kształty zdalnych błędów różnią się między domyślnym przeglądarkowym klientem `HttpClient` a transportami binarnymi i peerowymi:

- **Domyślny `HttpClient`** (`createClient({ transport: 'http' })`, `NetronReactClient({ transport: 'http' })`, `MultiBackendClient` w trybie HTTP) rzuca w przypadku odrzuceń przez serwer zwykły obiekt `Error` zgodny z interfejsem `HttpRefusalError` (`{ status?, code?, details?, retryAfterMs? }`, eksportowanym wyłącznie jako **typ**, a nie klasa czasu wykonania), z kodem `code` w postaci ciągu znaków (np. kodem statusu HTTP `'404'` lub biznesowym `details.errorCode`). Przekroczenia limitu czasu i błędy `fetch` rzucają zwykły `Error` z `code: 'TIMEOUT'` lub `code: 'NETWORK_ERROR'`.
- **Binarny `WebSocketClient`** oraz niższopoziomowe **`HttpRemotePeer` / `HttpConnection`** odtwarzają instancje `TitanError` (zawierające numeryczny `ErrorCode`) i zgłaszają `NetworkError` / `TimeoutError`.

Rozgałęziaj logikę na podstawie statusu HTTP (`errorStatus(e)` z `@omnitron-dev/netron-browser/middleware`) lub sprawdzaj pole `code`, zamiast zakładać `instanceof TitanError` w klientach HTTP.

## TitanError i `errorStatus` {#titanerror}

`TitanError` oraz `ErrorCode` pochodzą z podścieżki `/errors`, a nie
z głównego punktu wejścia pakietu. Główny eksport zawiera błędy warstwy transportowej
(`NetronError`, `ConnectionError`, `TimeoutError`, …) używane przez
`WebSocketClient` i `HttpRemotePeer`, natomiast `/errors` udostępnia
`TitanError`, `ErrorCode`, fabrykę `Errors` oraz `toTitanError`.

Użycie `errorStatus(e)` działa identycznie zarówno dla `HttpClient`
(`HttpRefusalError`), jak i dla `WebSocketClient` / `HttpRemotePeer` (`TitanError`):

```typescript
import { ErrorCode } from '@omnitron-dev/netron-browser/errors';
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';
import type { HttpRefusalError } from '@omnitron-dev/netron-browser/client';

try {
  await users.findById('missing');
} catch (e) {
  const details = (e as HttpRefusalError)?.details as { errors?: unknown[] } | undefined;

  switch (errorStatus(e)) {
    case ErrorCode.NOT_FOUND:           return null;
    case ErrorCode.UNAUTHORIZED:        return reauth();
    case ErrorCode.FORBIDDEN:           return showAccessDenied();
    case ErrorCode.TOO_MANY_REQUESTS:   return scheduleRetry(e);
    case ErrorCode.VALIDATION_ERROR:    return showFieldErrors(details?.errors);
    case ErrorCode.SERVICE_UNAVAILABLE: return showOutage();
    case ErrorCode.REQUEST_TIMEOUT:     return showTimeout();
    default:                            throw e;
  }
}
```

Pełne wyliczenie `ErrorCode` odzwierciedla kody statusów HTTP — zobacz
[Titan / Katalog błędów](../../titan/modules/errors-catalog.mdx),
aby zapoznać się z pełną dokumentacją.

## Kontrakt błędów HTTP {#http-error-contract}

Klienty HTTP dla Node i przeglądarki współdzielą dekoder w pakiecie `netron-protocol`
(`decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs`). Ścieżki peer,
połączeń oraz wskazówek per żądanie zachowują kody numeryczne, dziesiętne ciągi kodów
oraz współdzielone kody symboliczne, takie jak `FORBIDDEN`. Symbole specyficzne dla aplikacji pozostają
w `details.errorCode`; ich kategoria numeryczna pochodzi ze statusu HTTP.
`TitanError.responseStatus` rejestruje rzeczywisty status transportowy HTTP niezależnie
od zmapowanego `httpStatus` (jest on pomijany w kopertach RPC przesyłanych przez sieć, dzięki czemu
kod limitu przepustowości wewnątrz ładunku HTTP 503 nie może podszywać się pod odrzucenie 429
przed wykonaniem żądania). W odpowiedziach HTTP `429` i `503` funkcja `decodeHttpError` parsuje
nagłówek `Retry-After` za pomocą `parseRetryAfterMs` i scala dłuższe okno czasowe do
`details.retryAfter`; `retryDelayFloorMs(error)` wylicza łączną dolną granicę w milisekundach
(zwracając `Infinity` dla wartości niepoprawnych lub ujemnych, dzięki czemu mechanizmy ponawiania nigdy
nie zaplanują natychmiastowego timera), a `TitanError.getRetryStrategy()` odrzuca opóźnienia
przekraczające `2_147_483_647` ms. `HttpClient` eksportuje również interfejs TypeScript `HttpRefusalError` (z
`@omnitron-dev/netron-browser` oraz `/client`), reprezentujący odrzucenia jako zwykłe obiekty `Error`,
w tym nieskorelowane odrzucenia bramy HTTP `429`/`503`
(`{ success: false, error }` bez `id`/`data`/`result`) z opcjonalnym
`retryAfterMs`, przy jednoczesnym rygorystycznym odrzucaniu mieszanych kopert RPC za pomocą
`InvalidResponseError`.
Nieprawidłowe kody przechodzą na kategorię błędu, nigdy na `NaN` ani status sukcesu.
Nagłówki `X-Request-Id`, `X-Correlation-Id`, `X-Trace-Id` oraz `X-Span-Id` pozostają dostępne w
obiekcie błędu do celów diagnostycznych, również w przypadku błędów uwierzytelniania i limitów przepustowości.

Odmowa uprawnień pozostaje kodem 403; awaria organu autoryzującego pozostaje kodem 503. To rozróżnienie
decyduje zarówno o komunikacie wyświetlanym operatorowi, jak i o decyzji, jaką może podjąć agent.
Nie ponawiaj odrzuconej mutacji ani nie interpretuj przekroczenia limitu czasu jako dowodu anulowania operacji.
Limit czasu żądania obejmuje również odczyt treści odpowiedzi, a nie tylko odebranie jej nagłówków;
jedno wygasłe żądanie nie anuluje innego żądania na tym samym połączeniu.

## Błędy warstwy transportowej {#transport-level-errors}

Błędy, które nie pochodzą z serwerowego systemu `TitanError`:

| Klasa | Kiedy występuje | Możliwość odzyskania? |
| ----- | ---- | :----------: |
| `NetworkError` | Błąd DNS, odrzucenie połączenia, przeglądarka offline | ✓ (często) |
| `TimeoutError` | Żądanie przekroczyło `timeout` | ⚠ (czasami) |
| `ConnectionError` | Nieudany upgrade WS; nieprawidłowy certyfikat HTTP | ✗ |
| `TransportError` | Ogólny błąd warstwy transportowej | ⚠ |

Są one eksportowane z głównego punktu wejścia pakietu wraz z pozostałymi
klasami błędów Netron (`NetronError`, `ProtocolError`,
`ServiceError`, `MethodNotFoundError`, `InvalidArgumentsError`,
`SerializationError`).

> **Nie** istnieje klasa `CircuitOpenError`. Gdy circuit breaker w płynnym
> interfejsie HTTP jest otwarty, rzuca on `TitanError`
> z `code: ErrorCode.SERVICE_UNAVAILABLE` (komunikat
> `"Circuit breaker is open"`) — sprawdzaj kod, a nie klasę.

```typescript
import { NetworkError, TimeoutError } from '@omnitron-dev/netron-browser';
import { ErrorCode } from '@omnitron-dev/netron-browser/errors';
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

try {
  await users.findById(id);
} catch (e) {
  const code = (e as { code?: unknown })?.code;
  if (e instanceof NetworkError || code === 'NETWORK_ERROR') {
    return showOfflineBanner();
  }
  if (e instanceof TimeoutError || code === 'TIMEOUT') {
    return showSlowNetworkWarning();
  }
  // Circuit breaker open (fluent HTTP interface) or 503 outage:
  if (errorStatus(e) === ErrorCode.SERVICE_UNAVAILABLE) {
    return showServiceUnavailable();
  }
  throw e;
}
```

## Błędy w `useQuery` / `useMutation` {#errors-in-usequery--usemutation}

Błędy trafiają do właściwości `error`:

```tsx
const { data, error, isError } = users.getUser.useQuery([id]);

if (isError) {
  if (errorStatus(error) === ErrorCode.NOT_FOUND) {
    return <NotFoundCard />;
  }
  return <ErrorCard error={error} onRetry={() => refetch()} />;
}
```

Dla mutacji:

```tsx
const invite = users.invite.useMutation({
  onError: (error) => {
    const fieldErrors = (error as HttpRefusalError)?.details?.errors as
      | Array<{ path: string; message: string }>
      | undefined;
    if (errorStatus(error) === ErrorCode.VALIDATION_ERROR && fieldErrors) {
      for (const fieldErr of fieldErrors) {
        form.setError(fieldErr.path, { type: 'server', message: fieldErr.message });
      }
    } else {
      toast.error('Could not send invite');
    }
  },
});
```

## Błędy walidacji po stronie serwera {#server-side-validation-errors}

Gdy usługa opakowana w `ValidationMiddleware` odrzuca żądanie z błędem `ValidationError`
(`422`), błąd zawiera szczegóły na poziomie pól w `details.errors` (zwróć uwagę, że
wbudowana walidacja wejścia `@Contract` w Netron bez `ValidationMiddleware`
zwraca `400 INVALID_ARGUMENT` z minimalnym komunikatem — zobacz
[Titan / Walidacja](../../titan/validation/overview.md)):

```typescript
{
  code: ErrorCode.VALIDATION_ERROR,
  message: 'Validation failed',
  details: {
    errors: [
      { path: 'email',    message: 'Invalid email format',  expected: 'email', received: 'foo' },
      { path: 'password', message: 'Must be ≥ 8 characters' },
    ],
  },
}
```

Zmapuj je na pola formularza:

```tsx
catch (e) {
  const fieldErrors = (e as HttpRefusalError)?.details?.errors as
    | Array<{ path: string; message: string }>
    | undefined;
  if (errorStatus(e) === ErrorCode.VALIDATION_ERROR && fieldErrors) {
    for (const err of fieldErrors) {
      form.setError(err.path as any, { type: 'server', message: err.message });
    }
    return;
  }
  form.setError('root', { message: 'Something went wrong' });
}
```

Błąd pojawia się pod pasującym komponentem `<Field>` dokładnie tak samo jak
błędy po stronie klienta — bez specjalnej ścieżki w UI.

## Klasyfikacja ponowień {#retry-classification}

Mechanizm ponowień płynnego interfejsu HTTP (`RetryOptions`, przez
`.retry({ ... })`) dostarcza domyślną funkcję `shouldRetry`, która klasyfikuje
awarie na podstawie tego, czy żądanie w sposób pewny nigdy nie dotarło do
serwera, czy też jest to awaria *niejednoznaczna*, w której żądanie mogło zostać
przetworzone. Niejednoznaczne awarie są ponawiane **tylko wtedy, gdy oznaczysz
wywołanie jako `idempotent: true`**, dzięki czemu mutacja nigdy nie zostanie po cichu
wykonana ponownie:

| Awaria | Ponawiana domyślnie? | Dlaczego |
| ------- | :-----------------: | --- |
| Połączenie odrzucone / DNS / nieosiągalny host | ✓ | Żądanie w sposób pewny nigdy nie dotarło do serwera |
| `429 TOO_MANY_REQUESTS` | tylko jeśli `idempotent` | Handler lub hook po wywołaniu może zwrócić `429` po zatwierdzeniu zapisu; respektuje `Retry-After` (`retryDelayFloorMs`) |
| Reset połączenia / przekroczenie limitu czasu | tylko jeśli `idempotent` | Niejednoznaczne — mogło zostać przetworzone |
| `5xx` (serwer) / `408` | tylko jeśli `idempotent` | Niejednoznaczne |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | tylko jeśli `idempotent` | Niejednoznaczne |
| Inne `4xx` (`400`/`403`/`404`/`409`/`422`) | ✗ | Deterministyczny błąd klienta — nic się nie zmieni |
| `TypeError` / `ReferenceError` | ✗ | Błąd programistyczny |
| `401 UNAUTHORIZED` | specjalne | Middleware obsługi błędów uwierzytelniania odświeża token i ponawia wywołanie raz (niezależnie od retry) |

Transportowy `responseStatus` (gdy jest obecny) ma pierwszeństwo przed zdekodowanymi kodami
błędów przy klasyfikacji ponowień, a każde opóźnienie `Retry-After` przekraczające `maxDelay`
lub `2_147_483_647` ms powoduje natychmiastowe odrzucenie zamiast bezterminowego oczekiwania.

Własna funkcja `shouldRetry` całkowicie nadpisuje tę bramkę — decyzja należy wyłącznie do
Ciebie (sygnatura `(error, attempt) => boolean | Promise<boolean>`):

```typescript
const users = await peer.queryFluentInterface<UserService>('users@1.0.0');

await users
  .retry({
    attempts: 3,
    shouldRetry: (error, attempt) => {
      // Cap retries on timeout (it may have succeeded server-side):
      if (error instanceof TimeoutError && attempt >= 2) return false;
      // Retry network failures and 5xx:
      return error instanceof NetworkError ||
             (error instanceof TitanError && error.code >= 500);
    },
  })
  .api.findById(id);
```

## Integracja z circuit breakerem {#circuit-breaker-integration}

Circuit breaker **nie** jest middleware — znajduje się w
`RetryManager` (płynnym interfejsie HTTP) konfigurowanym za pomocą
`CircuitBreakerOptions`:

```typescript
import { RetryManager } from '@omnitron-dev/netron-browser';

const retryManager = new RetryManager({
  circuitBreaker: {
    threshold:    5,         // open after 5 failures…
    windowTime:   10_000,    // …within a 10s window
    cooldownTime: 30_000,    // try half-open after 30s
  },
});

peer.setRetryManager(retryManager);

const users = await peer.queryFluentInterface<UserService>('users@1.0.0');
await users.retry({ attempts: 3 }).api.findById(id);
```

Breaker jest sprawdzany **przed każdą próbą**: gdy jest otwarty,
wywołania kończą się niepowodzeniem natychmiast (fail fast) — `RetryManager` rzuca `TitanError` z
`code: ErrorCode.SERVICE_UNAVAILABLE` (komunikat `"Circuit breaker
is open"`) bez próby wysłania żądania. Po upływie `cooldownTime`
uruchamiana jest jedna próba kontrolna; sukces zamyka breakera. Nie ma klasy
`CircuitOpenError` — dopasowuj po kodzie.

## Wzorce interfejsu użytkownika dla błędów {#error-ui-patterns}

### Błędy wbudowane w formularz (mutacje) {#inline-form-errors-mutations}

`FormAlert` przyjmuje komunikat jako **children** — nie ma
propa `error`. To rozróżnienie ma większe znaczenie, niż mogłoby się wydawać:
komponent renderuje się z pustym `children` zamiast się odmontowywać (dzięki czemu
warunkowy slot nie powoduje przesunięcia układu), i ogłasza się
poprzez `role="alert"`, `aria-live="assertive"` oraz
`aria-atomic="true"`. Przekazanie obiektu błędu do nieistniejącego propa
skutkuje więc alertem, który czytnik ekranu odczytuje jako pusty — ciszą tam, gdzie powinien być komunikat o błędzie.

```tsx
<form>
  {form.formState.errors.root && (
    <FormAlert title="Couldn't sign in">
      {form.formState.errors.root.message}
    </FormAlert>
  )}
  <Field name="email" />
  <Field name="password" />
</form>
```

### Błąd na poziomie strony (niepowodzenie zapytania) {#page-level-error-query-failure}

```tsx
if (errorStatus(error) === ErrorCode.NOT_FOUND) {
  return <EmptyContent
    title="Not found"
    description="The thing you're looking for doesn't exist."
    action={<Button onClick={() => navigate('/')}>Home</Button>}
  />;
}

if (error) {
  return <EmptyContent
    title="Something broke"
    description={error.message}
    action={<Button onClick={() => refetch()}>Try again</Button>}
  />;
}
```

### Powiadomienie toast (błąd w tle) {#toast-background-failure}

```tsx
const save = useMutation({
  onError: (error) => {
    toast.error(`Save failed: ${error instanceof Error ? error.message : 'unknown'}`);
  },
});
```

Toasty stosuj dla **zdarzeń w tle** (nieudany autozapis, błąd
webhooka); karty na poziomie strony dla głównej zawartości; alerty wbudowane
dla wysyłanych formularzy.

## Granice błędów (Error boundaries) {#error-boundaries}

Dla synchronicznych błędów renderowania (rzadkich przy poprawnym pobieraniu danych):

```tsx
import Button from '@mui/material/Button';
import { EmptyContent, ErrorBoundary } from '@omnitron-dev/prism';

<ErrorBoundary
  fallback={({ error, resetErrorBoundary }) => (
    <EmptyContent
      title="Something broke"
      description={error.message}
      action={<Button onClick={resetErrorBoundary}>Reload section</Button>}
    />
  )}
  onError={(error, info) => recordRenderFailure(error, info)}
>
  <SuspectComponent />
</ErrorBoundary>
```

Granica przechwytuje wyłącznie błędy **czasu renderowania** — awarie asynchroniczne
przechodzą przez standardowy przepływ `error` z `useQuery`.

## Globalna obsługa błędów {#global-error-handling}

`NetronClient` i `HttpClient` nie udostępniają nasłuchiwacza `.on('error', ...)`
(a `WebSocketClient` / `NetronReactClient` emitują `'error'` tylko dla błędów połączenia
gniazda bez kontekstu RPC). Aby obserwować błędy RPC globalnie we wszystkich
wywołaniach, zarejestruj handler dla etapu `MiddlewareStage.ERROR` (lub
`createAuthErrorMiddleware` do obsługi 401/403/429):

```typescript
import { MiddlewareStage, type MiddlewareFunction } from '@omnitron-dev/netron-browser';
import { ErrorCode } from '@omnitron-dev/netron-browser/errors';
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

const globalErrorObserver: MiddlewareFunction = async (ctx, next) => {
  if (errorStatus(ctx.error) === ErrorCode.UNAUTHORIZED) {
    auth.clearAuth();
    navigate('/sign-in');
  } else if (ctx.error) {
    reportToSentry(ctx.error, { service: ctx.service, method: ctx.method });
  }
  await next();
};

client.use(globalErrorObserver, { name: 'global-errors', priority: 150 }, MiddlewareStage.ERROR);
```

Stosuj oszczędnie — większość błędów powinna być obsługiwana w miejscu wywołania,
gdzie dostępny kontekst jest bogatszy.

## Raportowanie do Sentry {#reporting-to-sentry}

```typescript
import {
  type MiddlewareFunction,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

const sentryMiddleware: MiddlewareFunction = async (ctx, next) => {
  Sentry.withScope((scope) => {
    scope.setTag('rpc.service', ctx.service);
    scope.setTag('rpc.method',  ctx.method);
    scope.setContext('rpc',     { args: ctx.args });
    Sentry.captureException(ctx.error);   // populated in the error stage
  });
  await next();        // re-throw
};

// Register on the error stage:
client.use(sentryMiddleware, { name: 'sentry', priority: 200 }, MiddlewareStage.ERROR);
```

Odfiltruj szum — nie raportuj `NOT_FOUND` ani `UNAUTHORIZED`,
ponieważ nie są to błędy w kodzie.

## Antywzorce {#anti-patterns}

- **Ogólne łapanie `Error` bez sprawdzania statusu/kodu.** Używaj `errorStatus(e)` (lub sprawdzaj `e instanceof TitanError` w transportach binarnych/peerowych oraz `(e as HttpRefusalError).status` w `HttpClient`), aby kody 401/403/404/422/503 były kierowane prawidłowo.
- **Mapowanie każdego błędu na „Coś poszło nie tak”.** Użytkownicy nie dostają
  żadnej użytecznej informacji; sprawdzaj `code` i reaguj odpowiednio.
- **Ponawianie przy `4xx`.** To nie pomoże; wyczerpie jedynie cierpliwość
  użytkownika.
- **Logowanie pełnych szczegółów `TitanError` po stronie klienta.** Szczegóły
  z serwera mogą być wrażliwe; loguj `code` + `message`.
- **Rzucanie własnych klas błędów bez ich rejestracji.**
  Format sieciowy zachowuje tylko klasy znane odbiorcy;
  dla błędów specyficznych dla aplikacji dziedzicz po `TitanError` i upewnij się, że obie
  strony importują tę samą definicję.
- **Brak UI błędu dla `useQuery`.** Użytkownicy widzą nieskończony spinner
  przy awarii backendu; zawsze obsługuj `isError`.

## Dobre praktyki {#best-practices}

- **Rozgałęziaj po `code`, a nie po `message`.** Komunikaty są
  przeznaczone dla ludzi; kody są stabilne.
- **Wyświetlaj błędy pól obok pól**; błędy formularza
  nad formularzem; przejściowe błędy i błędy w tle w toastach.
- **Podłącz `sentryMiddleware` raz** do globalnego raportowania; niech
  miejsca wywołań obsługują UI.
- **Łącz ponawianie z circuit breakerem.** Konfiguruj
  `RetryManager` z opcją `circuitBreaker`, aby ponowienia nie potęgowały
  obciążenia uszkodzonego backendu.
- **Oznaczaj wywołania idempotentne jako `idempotent: true`.** Domyślne
  płynne ponawianie ponawia niejednoznaczne awarie (`429`, `5xx`, `408`,
  reset, timeout) tylko dla wywołań idempotentnych — mutacje pozostają bezpieczne.
- **Respektuj `Retry-After`** przy `TOO_MANY_REQUESTS` — płynny
  `RetryManager` odczytuje go automatycznie; rób to ręcznie, jeśli
  piszesz własną pętlę ponowień.

## Zobacz także {#see-also}

- [Titan / Katalog błędów](../../titan/modules/errors-catalog.mdx) — pełna dokumentacja błędów po stronie serwera
- [Klient przeglądarkowy / Płynny interfejs HTTP](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — płynne ponawianie i circuit breaking
- [Middleware / Co nie jest middleware](./middleware.md#not-middleware) — dlaczego retry/cache/circuit-breaking nie są middleware
- [Uwierzytelnianie / Obsługa 401](./auth.md#auto-refresh-flow)
