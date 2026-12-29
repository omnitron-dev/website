---
sidebar_position: 9
id: "pl/frontend/netron/errors"
slug: "/pl/docs/frontend/netron/errors"
title: "Obsługa błędów"
description: "Typowane błędy przesyłane po sieci, klasyfikacja ponowień, wzorce odzyskiwania."
locale: "pl"
canonicalId: "frontend/netron/errors"
canonicalSha256: "29a9f9e65955be99"
---

# Obsługa błędów {#error-handling}

Zdalne błędy używają klasy `TitanError` oraz stabilnego numerycznego kodu `code`. Binarne RPC potrafi odtworzyć zarejestrowany konstruktor; klienci HTTP nie gwarantują zachowania oryginalnej podklasy po stronie serwera. Rozgałęziaj logikę na podstawie `code`, a nie nazwy konstruktora czy komunikatu.

## TitanError {#titanerror}

`TitanError` i `ErrorCode` pochodzą ze ścieżki podrzędnej `/errors`, a nie z głównego punktu wejścia pakietu. Główny punkt wejścia eksportuje błędy warstwy transportowej (`NetronError`, `ConnectionError`, `TimeoutError`, …) — czyli te zgłaszane przez samego klienta — natomiast `/errors` zawiera to, co wysłał serwer, w tym `ErrorCode`, fabrykę `Errors` oraz `toTitanError`.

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

Pełny typ wyliczeniowy `ErrorCode` odzwierciedla kody statusów HTTP — zobacz [Titan / Katalog błędów](../../titan/modules/errors-catalog.mdx), aby zapoznać się z pełną dokumentacją.

## Kontrakt błędów HTTP {#http-error-contract}

Klienci HTTP dla Node i przeglądarki współdzielą dekoder w `netron-protocol` (`decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs`). Ścieżki peer, połączenia oraz wskazówek dla pojedynczych żądań zachowują kody numeryczne, dziesiętne ciągi znaków reprezentujące kody oraz współdzielone kody symboliczne, takie jak `FORBIDDEN`. Symbole specyficzne dla aplikacji pozostają w `details.errorCode`; ich kategoria numeryczna pochodzi ze statusu HTTP.
`TitanError.responseStatus` rejestruje rzeczywisty status transportowy HTTP niezależnie od zmapowanego `httpStatus` (jest on pomijany w kopertach sieciowych RPC, dzięki czemu kod limitowania żądań wewnątrz ładunku HTTP 503 nie może podszywać się pod odrzucenie 429 przed wykonaniem). Dla odpowiedzi HTTP `429` i `503` funkcja `decodeHttpError` parsuje nagłówek `Retry-After` przez `parseRetryAfterMs` i scala dłuższe okno z `details.retryAfter`; `retryDelayFloorMs(error)` oblicza łączną dolną granicę w milisekundach (zwracając `Infinity` dla nieprawidłowych lub ujemnych wartości, aby wywołujący ponowienia nigdy nie zaplanował natychmiastowego timera), a `TitanError.getRetryStrategy()` odrzuca opóźnienia przekraczające `2_147_483_647` ms.
Nieprawidłowe kody spadają do kategorii błędu, nigdy do `NaN` ani statusu sukcesu.
`X-Request-Id`, `X-Correlation-Id`, `X-Trace-Id` oraz `X-Span-Id` pozostają dostępne w obiekcie błędu na potrzeby diagnostyki, w tym przy błędach uwierzytelniania i przekroczeniach limitów żądań.

Odmowa uprawnień pozostaje statusem 403; awaria autorytetu pozostaje statusem 503. To rozróżnienie determinuje zarówno komunikat wyświetlany operatorowi, jak i decyzję, jaką może podjąć agent.
Nie powtarzaj odrzuconej mutacji ani nie interpretuj przekroczenia czasu (timeout) jako dowodu anulowania operacji.
Limit czasu żądania obejmuje odczytanie treści (body), a nie tylko odebranie nagłówków; jedno wygasłe żądanie nie anuluje innego żądania na tym samym połączeniu.

## Błędy warstwy transportowej {#transport-level-errors}

Błędy niepochodzące z systemu `TitanError` serwera:

| Klasa | Kiedy występuje | Możliwy odzysk? |
| ----- | --------------- | :-------------: |
| `NetworkError` | Błąd DNS, odrzucenie połączenia, przeglądarka offline | ✓ (często) |
| `TimeoutError` | Żądanie przekroczyło `timeout` | ⚠ (czasami) |
| `ConnectionError` | Niepowodzenie uaktualnienia WS; nieprawidłowy certyfikat HTTP | ✗ |
| `TransportError` | Ogólny błąd warstwy transportowej | ⚠ |

Są one eksportowane z głównego punktu wejścia pakietu wraz z pozostałymi klasami błędów Netron (`NetronError`, `ProtocolError`, `ServiceError`, `MethodNotFoundError`, `InvalidArgumentsError`, `SerializationError`).

> Klasa `CircuitOpenError` **nie** istnieje. Gdy wyłącznik automatyczny (circuit breaker) płynnego interfejsu HTTP jest otwarty, zgłasza on `TitanError` z `code: ErrorCode.SERVICE_UNAVAILABLE` (komunikat `"Circuit breaker is open"`) — sprawdzaj kod, a nie klasę.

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

Gdy dekorator `@Validate({ input: schema })` po stronie serwera odrzuci żądanie, błąd zawiera szczegóły na poziomie poszczególnych pól:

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

Błąd pojawia się pod pasującym komponentem `<Field>` dokładnie tak samo jak błędy po stronie klienta — bez żadnej specjalnej ścieżki w UI.

## Klasyfikacja ponowień {#retry-classification}

Mechanizm ponowień płynnego interfejsu HTTP (`RetryOptions`, przez `.retry({ ... })`) dostarcza domyślną funkcję `shouldRetry`, która klasyfikuje awarie pod kątem tego, czy żądanie w sposób pewny nigdy nie dotarło do serwera, czy też wystąpił błąd *niejednoznaczny*, w którym mogło już zostać przetworzone. Awarie niejednoznaczne są ponawiane **wyłącznie wtedy, gdy oznaczysz wywołanie jako `idempotent: true`**, dzięki czemu mutacja nigdy nie zostanie po cichu wykonana ponownie:

| Awaria | Ponawiana domyślnie? | Dlaczego |
| ------ | :------------------: | -------- |
| Odrzucenie połączenia / DNS / nieosiągalność | ✓ | Żądanie w sposób pewny nigdy nie dotarło do serwera |
| `429 TOO_MANY_REQUESTS` | tylko gdy `idempotent` | Handler lub hook po wywołaniu może zwrócić `429` po zatwierdzeniu zapisu; respektuje `Retry-After` (`retryDelayFloorMs`) |
| Zerwanie połączenia / przekroczenie czasu | tylko gdy `idempotent` | Niejednoznaczne — mogło zostać przetworzone |
| `5xx` (serwer) / `408` | tylko gdy `idempotent` | Niejednoznaczne |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | tylko gdy `idempotent` | Niejednoznaczne |
| Pozostałe `4xx` (`400`/`403`/`404`/`409`/`422`) | ✗ | Deterministyczny błąd klienta — wynik się nie zmieni |
| `TypeError` / `ReferenceError` | ✗ | Błąd programistyczny |
| `401 UNAUTHORIZED` | specjalnie | Middleware obsługujący błędy uwierzytelniania odświeża token i wywołuje żądanie ponownie raz (niezależnie od retry) |

Status transportowy `responseStatus` (gdy jest obecny) ma pierwszeństwo przed zdekodowanymi kodami błędów podczas klasyfikacji ponowień, a każde opóźnienie `Retry-After` przekraczające `maxDelay` lub `2_147_483_647` ms jest natychmiast odrzucane zamiast oczekiwać w nieskończoność.

Własna funkcja `shouldRetry` całkowicie nadpisuje tę bramkę — decyzja należy w pełni do Ciebie (sygnatura `(error, attempt) => boolean | Promise<boolean>`):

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

## Integracja z wyłącznikiem automatycznym (circuit breaker) {#circuit-breaker-integration}

Wyłącznik automatyczny (circuit breaker) **nie** jest middleware — rezyduje on w `RetryManager` (płynnym interfejsie HTTP) skonfigurowanym za pomocą `CircuitBreakerOptions`:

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

Stan wyłącznika jest sprawdzany **przed każdą próbą**: gdy jest otwarty, wywołania kończą się szybkim błędem (fail fast) — `RetryManager` zgłasza `TitanError` z `code: ErrorCode.SERVICE_UNAVAILABLE` (komunikat `"Circuit breaker is open"`) bez podejmowania próby wysłania żądania. Po upływie `cooldownTime` uruchamiane jest jedno żądanie sondujące; jego powodzenie zamyka wyłącznik. Klasa `CircuitOpenError` nie istnieje — dopasowuj po kodzie błędu.

## Wzorce UI dla błędów {#error-ui-patterns}

### Błędy inline w formularzach (mutacje) {#inline-form-errors-mutations}

Komponent `FormAlert` przyjmuje komunikat jako **children** — nie posiada właściwości `error`. To rozróżnienie ma większe znaczenie, niż mogłoby się wydawać: komponent renderuje się z pustym `children` zamiast odmontowywania (dzięki czemu warunkowy slot nie powoduje przesunięcia układu strony — layout shift) oraz ogłasza się atrybutami `role="alert"`, `aria-live="assertive"` i `aria-atomic="true"`. Przekazanie obiektu błędu do nieistniejącego propa skutkuje więc alertem, który czytnik ekranu ogłasza jako pusty — ciszą tam, gdzie powinien znaleźć się opis błędu.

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

### Błąd na poziomie strony (awaria zapytania) {#page-level-error-query-failure}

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

### Powiadomienie toast (awaria w tle) {#toast-background-failure}

```tsx
const save = useMutation({
  onError: (error) => {
    toast.error(`Save failed: ${error instanceof TitanError ? error.message : 'unknown'}`);
  },
});
```

Powiadomienia toast stosuj do **zdarzeń w tle** (nieudany autozapis, błąd webhooka); karty na poziomie strony do głównej treści; alerty inline przy wysyłaniu formularzy.

## Granice błędów (Error boundaries) {#error-boundaries}

Dla synchronicznych błędów renderowania (rzadkich przy prawidłowym pobieraniu danych):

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

Granica błędów przechwytuje wyłącznie błędy występujące **w czasie renderowania** — awarie asynchroniczne przechodzą przez standardowy przepływ `error` z `useQuery`.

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

Używaj oszczędnie — większość błędów należy obsługiwać w miejscu wywołania, gdzie dostępny kontekst jest bogatszy.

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

Filtruj szum — nie raportuj błędów `NOT_FOUND` ani `UNAUTHORIZED`, ponieważ nie są to błędy w kodzie.

## Antywzorce {#anti-patterns}

- **Ogólne przechwytywanie `Error`.** Prowadzi do utraty typowanej tożsamości błędu; zawsze sprawdzaj `instanceof TitanError`.
- **Mapowanie każdego błędu na „Coś poszło nie tak”.** Użytkownicy nie otrzymują żadnych przydatnych informacji; sprawdzaj `code` i reaguj odpowiednio.
- **Ponawianie żądań dla kodów `4xx`.** To nie pomoże, a jedynie wyczerpie cierpliwość użytkownika.
- **Logowanie pełnych szczegółów `TitanError` po stronie klienta.** Szczegóły z serwera mogą być wrażliwe; loguj `code` + `message`.
- **Zgłaszanie własnych klas błędów bez ich rejestracji.** Format sieciowy zachowuje wyłącznie klasy znane odbiorcy; w przypadku błędów specyficznych dla aplikacji dziedzicz po `TitanError` i upewnij się, że obie strony importują tę samą definicję.
- **Brak UI błędu dla `useQuery`.** W razie awarii backendu użytkownicy widzą nieskończony spinner; zawsze obsługuj `isError`.

## Dobre praktyki {#best-practices}

- **Rozgałęziaj na podstawie `code`, a nie `message`.** Komunikaty są przeznaczone dla ludzi; kody są stabilne.
- **Wyświetlaj błędy pól obok odpowiednich pól**; błędy całego formularza nad formularzem; przejściowe błędy i awarie w tle w powiadomieniach toast.
- **Podepnij `sentryMiddleware` raz** do globalnego raportowania; obsługę UI pozostaw miejscom wywołania.
- **Łącz ponowienia z wyłącznikiem automatycznym.** Skonfiguruj `RetryManager` z opcją `circuitBreaker`, aby ponowienia nie potęgowały obciążenia niesprawnego backendu.
- **Oznaczaj wywołania idempotentne jako `idempotent: true`.** Domyślny mechanizm ponowień płynnego interfejsu ponawia niejednoznaczne błędy (`429`, `5xx`, `408`, zerwanie połączenia, timeout) wyłącznie dla wywołań idempotentnych — mutacje pozostają bezpieczne.
- **Respektuj `Retry-After`** przy `TOO_MANY_REQUESTS` — płynny `RetryManager` odczytuje ten nagłówek automatycznie; jeśli piszesz własną pętlę ponowień, rób to ręcznie.

## Zobacz też {#see-also}

- [Titan / Katalog błędów](../../titan/modules/errors-catalog.mdx) — pełna dokumentacja błędów po stronie serwera
- [Klient przeglądarkowy / Płynny interfejs HTTP](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — płynne ponowienia i wyłącznik automatyczny
- [Middleware / Nie middleware](./middleware.md#not-middleware) — dlaczego ponowienia, cache i wyłącznik automatyczny nie są middleware
- [Uwierzytelnianie / Obsługa 401](./auth.md#auto-refresh-flow)
