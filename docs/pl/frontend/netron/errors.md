---
sidebar_position: 9
id: "pl/frontend/netron/errors"
slug: "/pl/docs/frontend/netron/errors"
title: "Obsługa błędów"
description: "Typowane błędy przesyłane przez sieć, klasyfikacja ponowień i wzorce odzyskiwania sprawności."
locale: "pl"
canonicalId: "frontend/netron/errors"
canonicalSha256: "7a62a57e6b259680"
---

# Obsługa błędów {#error-handling}

Zdalne błędy używają `TitanError` oraz stabilnego numerycznego pola `code`. Binarne RPC potrafi odtworzyć zarejestrowany konstruktor; klienci HTTP nie gwarantują zachowania oryginalnej podklasy po stronie serwera. Rozgałęziaj logikę na podstawie `code`, a nie nazwy konstruktora czy komunikatu.

## TitanError {#titanerror}

`TitanError` oraz `ErrorCode` pochodzą z podścieżki `/errors`, a nie z głównego eksportu pakietu. Główny punkt wejścia eksportuje błędy warstwy transportowej (`NetronError`, `ConnectionError`, `TimeoutError`, …) — czyli te zgłaszane przez samego klienta — natomiast `/errors` dostarcza błędy wysłane przez serwer, w tym `ErrorCode`, fabrykę `Errors` oraz funkcję `toTitanError`.

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

try {
  await users.findById('missing');
} catch (e) {
  if (!(e instanceof TitanError)) throw e;

  switch (e.code) {
    case ErrorCode.NOT_FOUND:         return null;
    case ErrorCode.UNAUTHORIZED:      return reauth();
    case ErrorCode.FORBIDDEN:         return showAccessDenied();
    case ErrorCode.TOO_MANY_REQUESTS: return scheduleRetry(e);
    case ErrorCode.VALIDATION_ERROR:  return showFieldErrors(e.details?.errors);
    case ErrorCode.SERVICE_UNAVAILABLE: return showOutage();
    case ErrorCode.REQUEST_TIMEOUT:   return showTimeout();
    default:                          throw e;
  }
}
```

Pełny enum `ErrorCode` odwzorowuje kody statusu HTTP — kompletne zestawienie znajdziesz w [Titan / Katalog błędów](../../titan/modules/errors-catalog.mdx).

## Kontrakt błędów HTTP {#http-error-contract}

Klienci HTTP dla Node.js i przeglądarki współdzielą dekoder w `netron-protocol` (`decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs`). Ścieżki peerów, połączeń oraz wskazówek dla pojedynczych żądań zachowują kody numeryczne, dziesiętne łańcuchy kodów oraz współdzielone kody symboliczne, takie jak `FORBIDDEN`. Symbole specyficzne dla aplikacji pozostają w `details.errorCode`; ich kategoria numeryczna wynika ze statusu HTTP.
`TitanError.responseStatus` zapisuje rzeczywisty status transportu HTTP niezależnie od zmapowanego `httpStatus` (jest on pomijany w kopertach sieciowych RPC, aby kod limitu żądań wewnątrz ładunku HTTP 503 nie mógł podszywać się pod odmowę 429 przed wykonaniem żądania). W przypadku odpowiedzi HTTP `429` i `503` funkcja `decodeHttpError` parsuje nagłówek `Retry-After` za pomocą `parseRetryAfterMs` i zapisuje dłuższe okno w `details.retryAfter`; `retryDelayFloorMs(error)` wyznacza łączną dolną granicę w milisekundach (zwracając `Infinity` dla niepoprawnych lub ujemnych wartości, aby kod ponawiający nigdy nie zaplanował natychmiastowego timera), a `TitanError.getRetryStrategy()` odrzuca opóźnienia przekraczające `2_147_483_647` ms. `HttpClient` eksportuje również `HttpRefusalError` (z `@omnitron-dev/netron-browser` oraz `/client`), który obsługuje nieskorelowane odmowy bramy HTTP `429`/`503` (`{ success: false, error }` bez `id`/`data`/`result`) z opcjonalnym `retryAfterMs`, jednocześnie rygorystycznie odrzucając mieszane koperty RPC za pomocą `InvalidResponseError`.
Niepoprawne kody są kierowane do kategorii błędu — nigdy jako `NaN` ani status sukcesu.
Nagłówki `X-Request-Id`, `X-Correlation-Id`, `X-Trace-Id` oraz `X-Span-Id` pozostają dostępne w obiekcie błędu na potrzeby diagnostyki, w tym przy błędach uwierzytelniania i limitowania żądań.

Odmowa uprawnień pozostaje kodem 403; niedostępność autoryzacji pozostaje kodem 503. To rozróżnienie decyduje zarówno o komunikacie wyświetlanym operatorowi, jak i o decyzji, jaką może podjąć agent.
Nie ponawiaj odrzuconej mutacji ani nie traktuj przekroczenia czasu (timeout) jako dowodu anulowania operacji.
Limit czasu żądania obejmuje również odczyt treści odpowiedzi, a nie tylko odebranie jej nagłówków; jedno wygasłe żądanie nie anuluje innego żądania na tym samym połączeniu.

## Błędy warstwy transportowej {#transport-level-errors}

Błędy, które nie pochodzą z serwerowego systemu `TitanError`:

| Klasa | Kiedy | Możliwe odzyskanie? |
| ----- | ----- | :-----------------: |
| `NetworkError` | Błąd DNS, odrzucone połączenie, przeglądarka offline | ✓ (często) |
| `TimeoutError` | Żądanie przekroczyło `timeout` | ⚠ (czasami) |
| `ConnectionError` | Nieudany upgrade WS; nieprawidłowy certyfikat HTTP | ✗ |
| `TransportError` | Ogólny błąd warstwy transportowej | ⚠ |

Są one eksportowane z głównego punktu wejścia pakietu razem z pozostałymi klasami błędów Netron (`NetronError`, `ProtocolError`, `ServiceError`, `MethodNotFoundError`, `InvalidArgumentsError`, `SerializationError`).

> **Nie** istnieje klasa `CircuitOpenError`. Gdy circuit breaker w płynnym interfejsie HTTP jest otwarty, zgłasza on `TitanError` z `code: ErrorCode.SERVICE_UNAVAILABLE` (komunikat `"Circuit breaker is open"`) — sprawdzaj kod, a nie klasę.

```typescript
import { NetworkError, TimeoutError, ConnectionError }
  from '@omnitron-dev/netron-browser';
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

try {
  await users.findById(id);
} catch (e) {
  if (e instanceof NetworkError) {
    return showOfflineBanner();
  }
  if (e instanceof TimeoutError) {
    return showSlowNetworkWarning();
  }
  // Circuit breaker open (fluent HTTP interface):
  if (e instanceof TitanError && e.code === ErrorCode.SERVICE_UNAVAILABLE) {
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
  if (error instanceof TitanError && error.code === ErrorCode.NOT_FOUND) {
    return <NotFoundCard />;
  }
  return <ErrorCard error={error} onRetry={() => refetch()} />;
}
```

Dla mutacji:

```tsx
const invite = users.invite.useMutation({
  onError: (error) => {
    if (error instanceof TitanError && error.code === ErrorCode.VALIDATION_ERROR) {
      for (const fieldErr of error.details?.errors ?? []) {
        form.setError(fieldErr.path, { type: 'server', message: fieldErr.message });
      }
    } else {
      toast.error('Could not send invite');
    }
  },
});
```

## Błędy walidacji po stronie serwera {#server-side-validation-errors}

Gdy dekorator `@Validate({ input: schema })` po stronie serwera odrzuci dane, błąd zawiera szczegóły na poziomie poszczególnych pól:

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
  if (e instanceof TitanError && e.code === ErrorCode.VALIDATION_ERROR) {
    for (const err of e.details?.errors ?? []) {
      form.setError(err.path as any, { type: 'server', message: err.message });
    }
    return;
  }
  form.setError('root', { message: 'Something went wrong' });
}
```

Błąd pojawia się pod pasującym komponentem `<Field>` dokładnie tak samo jak błędy walidacji po stronie klienta — bez specjalnej ścieżki w UI.

## Klasyfikacja ponowień {#retry-classification}

Mechanizm ponowień w płynnym interfejsie HTTP (`RetryOptions`, konfigurowany przez `.retry({ ... })`) dostarcza domyślną funkcję `shouldRetry`, która klasyfikuje awarie na podstawie tego, czy żądanie w sposób pewny nigdy nie dotarło do serwera, czy też wystąpił błąd *niejednoznaczny*, przy którym operacja mogła zostać przetworzona. Błędy niejednoznaczne są ponawiane **tylko wtedy, gdy oznaczysz wywołanie jako `idempotent: true`**, dzięki czemu mutacja nigdy nie zostanie po cichu wykonana ponownie:

| Awaria | Ponawiana domyślnie? | Dlaczego |
| ------ | :------------------: | -------- |
| Odrzucone połączenie / DNS / nieosiągalny host | ✓ | Żądanie w sposób pewny nigdy nie dotarło do serwera |
| `429 TOO_MANY_REQUESTS` | tylko jeśli `idempotent` | Handler lub hook po wywołaniu może zwrócić `429` po zatwierdzeniu zapisu; respektuje `Retry-After` (`retryDelayFloorMs`) |
| Zerwanie połączenia / timeout | tylko jeśli `idempotent` | Niejednoznaczne — żądanie mogło zostać przetworzone |
| `5xx` (serwer) / `408` | tylko jeśli `idempotent` | Niejednoznaczne |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | tylko jeśli `idempotent` | Niejednoznaczne |
| Inne `4xx` (`400`/`403`/`404`/`409`/`422`) | ✗ | Deterministyczny błąd klienta — ponowienie nic nie zmieni |
| `TypeError` / `ReferenceError` | ✗ | Błąd programistyczny |
| `401 UNAUTHORIZED` | specjalne | Middleware błędów uwierzytelniania odświeża token i jednokrotnie ponawia wywołanie (niezależnie od mechanizmu retry) |

Status transportowy `responseStatus` (jeśli występuje) ma pierwszeństwo przed zdekodowanymi kodami błędów podczas klasyfikacji ponowień, a każde opóźnienie `Retry-After` przekraczające `maxDelay` lub `2_147_483_647` ms powoduje natychmiastowe odrzucenie zamiast bezterminowego oczekiwania.

Własna funkcja `shouldRetry` całkowicie nadpisuje tę logikę — to Ty podejmujesz decyzję (sygnatura `(error, attempt) => boolean | Promise<boolean>`):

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

Circuit breaker **nie** jest middleware — działa w ramach `RetryManager` (płynnego interfejsu HTTP) skonfigurowanego z użyciem `CircuitBreakerOptions`:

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

Wyłącznik jest sprawdzany **przed każdą próbą**: gdy jest otwarty, wywołania kończą się szybkim niepowodzeniem (fail fast) — `RetryManager` rzuca `TitanError` z `code: ErrorCode.SERVICE_UNAVAILABLE` (komunikat `"Circuit breaker is open"`) bez podejmowania próby wysłania żądania. Po upływie `cooldownTime` wykonywane jest jedno żądanie próbne; powodzenie zamyka circuit breaker. Nie istnieje klasa `CircuitOpenError` — dopasowuj błędy po kodzie.

## Wzorce interfejsu błędów {#error-ui-patterns}

### Błędy formularza inline (mutacje) {#inline-form-errors-mutations}

`FormAlert` przyjmuje komunikat jako **children** — nie ma propsa `error`. To rozróżnienie ma większe znaczenie, niż mogłoby się wydawać: komponent renderuje się z pustymi `children` zamiast się odmontowywać (dzięki czemu warunkowy slot nie powoduje przesunięć układu), a dodatkowo ogłasza się czytnikom ekranu za pomocą `role="alert"`, `aria-live="assertive"` oraz `aria-atomic="true"`. Przekazanie obiektu błędu do nieistniejącego propsa skutkuje więc komunikatem, który czytnik ekranu odczyta jako pusty — ciszą tam, gdzie powinna być informacja o błędzie.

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
if (error instanceof TitanError && error.code === ErrorCode.NOT_FOUND) {
  return <EmptyContent
    illustration="error-404"
    title="Not found"
    description="The thing you're looking for doesn't exist."
    action={<Button onClick={() => navigate('/')}>Home</Button>}
  />;
}

if (error) {
  return <EmptyContent
    illustration="error-500"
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
    toast.error(`Save failed: ${error instanceof TitanError ? error.message : 'unknown'}`);
  },
});
```

Powiadomienia toast stosuj dla **zdarzeń w tle** (nieudany autozapis, błąd webhooka); karty na poziomie strony dla głównej treści; alerty inline przy wysyłaniu formularzy.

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

Boundary przechwytuje wyłącznie błędy **czasu renderowania** — błędy asynchroniczne przechodzą przez standardowy przepływ `error` z `useQuery`.

## Globalna obsługa błędów {#global-error-handling}

```typescript
client.on('error', (error, ctx) => {
  if (error instanceof TitanError && error.code === ErrorCode.UNAUTHORIZED) {
    auth.clearAuth();
    navigate('/sign-in');
    return;
  }
  reportToSentry(error, { service: ctx.service, method: ctx.method });
});
```

Używaj oszczędnie — większość błędów należy obsługiwać w miejscu wywołania, gdzie dostępny jest pełniejszy kontekst.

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

Odfiltruj szum — nie raportuj `NOT_FOUND` ani `UNAUTHORIZED`, to nie są błędy aplikacji.

## Antywzorce {#anti-patterns}

- **Ogólne przechwytywanie `Error`.** Prowadzi do utraty typowanej tożsamości błędu; zawsze sprawdzaj `instanceof TitanError`.
- **Mapowanie każdego błędu na „Something went wrong”.** Użytkownicy nie dostają żadnych przydatnych informacji; sprawdzaj `code` i reaguj odpowiednio.
- **Ponawianie przy błędach `4xx`.** To nie pomoże, a jedynie wyczerpie cierpliwość użytkownika.
- **Logowanie pełnych szczegółów `TitanError` po stronie klienta.** Szczegóły z serwera mogą być wrażliwe; loguj `code` + `message`.
- **Rzucanie własnych klas błędów bez ich rejestracji.** Format przesyłu zachowuje wyłącznie klasy znane odbiorcy; dla błędów specyficznych dla aplikacji dziedzicz po `TitanError` i upewnij się, że obie strony importują tę samą definicję.
- **Brak UI błędu dla `useQuery`.** W razie awarii backendu użytkownicy widzą nieskończony spinner; zawsze obsługuj `isError`.

## Dobre praktyki {#best-practices}

- **Rozgałęziaj po `code`, a nie po `message`.** Komunikaty są przeznaczone dla ludzi; kody są stabilne.
- **Wyświetlaj błędy pól obok samych pól**; błędy całego formularza nad formularzem; błędy przejściowe i w tle w powiadomieniach toast.
- **Podłącz `sentryMiddleware` raz** do globalnego raportowania; obsługę UI pozostaw miejscom wywołania.
- **Łącz ponowienia z circuit breakerem.** Skonfiguruj `RetryManager` z opcją `circuitBreaker`, aby ponowienia nie potęgowały obciążenia uszkodzonego backendu.
- **Oznaczaj wywołania idempotentne jako `idempotent: true`.** Domyślny mechanizm płynnych ponowień powtarza niejednoznaczne awarie (`429`, `5xx`, `408`, reset, timeout) tylko dla wywołań idempotentnych — dzięki temu mutacje pozostają bezpieczne.
- **Respektuj `Retry-After`** przy `TOO_MANY_REQUESTS` — płynny `RetryManager` odczytuje go automatycznie; zadbaj o to ręcznie, jeśli piszesz własną pętlę ponowień.

## Zobacz także {#see-also}

- [Titan / Katalog błędów](../../titan/modules/errors-catalog.mdx) — pełna dokumentacja błędów po stronie serwera
- [Klient przeglądarkowy / Płynny interfejs HTTP](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — płynne ponowienia i circuit breaking
- [Middleware / Co nie jest middleware](./middleware.md#not-middleware) — dlaczego mechanizmy retry, cache i circuit breaking nie są middleware
- [Uwierzytelnianie / Obsługa 401](./auth.md#auto-refresh-flow)
