---
sidebar_position: 9
id: "pl/frontend/netron/errors"
slug: "/pl/docs/frontend/netron/errors"
title: "Obsługa błędów"
description: "Typowane błędy w komunikacji sieciowej, klasyfikacja ponowień, wzorce odzyskiwania."
locale: "pl"
canonicalId: "frontend/netron/errors"
canonicalSha256: "ebaf3bbaf26bf607"
---

# Obsługa błędów {#error-handling}

Zdalne błędy używają klasy `TitanError` oraz stabilnego numerycznego pola `code`. Binarne RPC potrafi odtworzyć zarejestrowany konstruktor; klienci HTTP nie gwarantują zachowania oryginalnej podklasy po stronie serwera. Rozgałęziaj logikę po `code`, a nie po nazwie konstruktora czy treści komunikatu.

## TitanError {#titanerror}

`TitanError` oraz `ErrorCode` pochodzą z podścieżki `/errors`, a nie z głównego punktu wejścia pakietu. Główny punkt eksportuje błędy warstwy transportowej (`NetronError`, `ConnectionError`, `TimeoutError`, …) — czyli te zgłaszane przez samego klienta — natomiast `/errors` zawiera to, co wysłał serwer, w tym `ErrorCode`, fabrykę `Errors` oraz `toTitanError`.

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

Klienci HTTP dla Node i przeglądarek współdzielą dekoder w pakiecie `netron-protocol`. Ścieżki błędów peera, połączenia oraz wskazówek per żądanie zachowują kody numeryczne, dziesiętne ciągi znaków kodów oraz współdzielone kody symboliczne, takie jak `FORBIDDEN`. Symbole specyficzne dla aplikacji pozostają w `details.errorCode`; ich kategoria numeryczna wynika ze statusu HTTP. Niepoprawnie sformatowane kody spadają do kategorii błędu, nigdy do `NaN` ani statusu sukcesu. Nagłówki `X-Request-Id`, `X-Correlation-Id`, `X-Trace-Id` oraz `X-Span-Id` pozostają dostępne na obiekcie błędu na potrzeby diagnostyki, w tym przy błędach uwierzytelniania i limitowania żądań (rate limit).

Odmowa uprawnień pozostaje kodem 403; awaria usługi autoryzującej (authority outage) pozostaje kodem 503. To rozróżnienie steruje zarówno komunikatem wyświetlanym operatorowi, jak i decyzją, jaką może podjąć agent. Nie powtarzaj odrzuconej mutacji ani nie interpretuj przekroczenia czasu (timeout) jako dowodu anulowania operacji. Limit czasu żądania obejmuje również odczyt ciała odpowiedzi (body), a nie tylko odebranie jej nagłówków; jedno wygasłe żądanie nie anuluje innego żądania na tym samym połączeniu.

## Błędy warstwy transportowej {#transport-level-errors}

Błędy, które nie pochodzą z serwerowego systemu `TitanError`:

| Klasa | Kiedy występuje | Czy odzyskiwalny? |
| ----- | --------------- | :---------------: |
| `NetworkError` | Błąd DNS, odrzucenie połączenia, przeglądarka offline | ✓ (często) |
| `TimeoutError` | Żądanie przekroczyło `timeout` | ⚠ (czasami) |
| `ConnectionError` | Nieudany upgrade WS; nieprawidłowy certyfikat HTTP | ✗ |
| `TransportError` | Ogólny błąd warstwy transportowej | ⚠ |

Są one eksportowane z głównego punktu wejścia pakietu wraz z pozostałymi klasami błędów Netron (`NetronError`, `ProtocolError`, `ServiceError`, `MethodNotFoundError`, `InvalidArgumentsError`, `SerializationError`).

> **Nie istnieje** klasa `CircuitOpenError`. Gdy circuit breaker w płynnym interfejsie HTTP (fluent HTTP interface) jest otwarty, rzuca `TitanError` z `code: ErrorCode.SERVICE_UNAVAILABLE` (komunikat `"Circuit breaker is open"`) — sprawdzaj kod, a nie klasę.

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

Błędy trafiają do pola `error`:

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

Gdy serwerowy dekorator `@Validate({ input: schema })` odrzuci dane, błąd zawiera szczegóły na poziomie poszczególnych pól:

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

Błąd pojawi się pod pasującym komponentem `<Field>` dokładnie tak samo jak błędy walidacji po stronie klienta — bez żadnej specjalnej ścieżki w UI.

## Klasyfikacja ponowień {#retry-classification}

Mechanizm ponowień w płynnym interfejsie HTTP (`RetryOptions`, przez `.retry({ ... })`) dostarcza domyślną funkcję `shouldRetry`, która klasyfikuje awarie według tego, czy żądanie z całą pewnością nigdy nie dotarło do serwera, czy też jest to awaria *niejednoznaczna*, przy której mogło już zostać przetworzone. Awarie niejednoznaczne są ponawiane **tylko wtedy, gdy oznaczysz wywołanie jako `idempotent: true`**, dzięki czemu mutacja nigdy nie zostanie po cichu wykonana ponownie:

| Awaria | Ponawiana domyślnie? | Dlaczego |
| ------ | :------------------: | -------- |
| Odrzucenie połączenia / DNS / nieosiągalny host | ✓ | Żądanie z całą pewnością nie dotarło do serwera |
| `429 TOO_MANY_REQUESTS` | ✓ | Serwer odrzucił bez przetwarzania; respektuje `Retry-After` |
| Zerwanie połączenia / timeout | tylko przy `idempotent` | Niejednoznaczna — żądanie mogło zostać przetworzone |
| `5xx` (serwer) / `408` | tylko przy `idempotent` | Niejednoznaczna |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | tylko przy `idempotent` | Niejednoznaczna |
| Inne `4xx` (`400`/`403`/`404`/`409`/`422`) | ✗ | Deterministyczny błąd klienta — ponowienie nic nie zmieni |
| `TypeError` / `ReferenceError` | ✗ | Błąd programistyczny |
| `401 UNAUTHORIZED` | specjalna | Middleware błędów uwierzytelniania odświeża token i wywołuje żądanie ponownie raz (niezależnie od retry) |

Własna funkcja `shouldRetry` całkowicie nadpisuje bramkę decyzyjną — to Ty przejmujesz pełną kontrolę (sygnatura `(error, attempt) => boolean | Promise<boolean>`):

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

Circuit breaker **nie jest** middleware — działa w ramach `RetryManager` (płynny interfejs HTTP) skonfigurowanego za pomocą `CircuitBreakerOptions`:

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

Stan wyłącznika jest sprawdzany **przed każdą próbą**: gdy jest otwarty, wywołania kończą się natychmiastowym błędem (fail fast) — `RetryManager` rzuca `TitanError` z `code: ErrorCode.SERVICE_UNAVAILABLE` (komunikat `"Circuit breaker is open"`) bez podejmowania próby wysłania żądania. Po upływie `cooldownTime` wykonywane jest jedno żądanie próbne; jego powodzenie zamyka wyłącznik. Nie ma klasy `CircuitOpenError` — dopasowuj po kodzie.

## Wzorce interfejsu użytkownika dla błędów {#error-ui-patterns}

### Błędy inline w formularzach (mutacje) {#inline-form-errors-mutations}

Komponent `FormAlert` przyjmuje treść komunikatu jako **children** — nie ma propa `error`. To rozróżnienie ma większe znaczenie, niż się wydaje: komponent renderuje się z pustym `children` zamiast się odmontowywać (dzięki czemu warunkowy slot nie powoduje przesunięcia układu — layout shift) oraz ogłasza się czytnikom ekranu za pomocą `role="alert"`, `aria-live="assertive"` i `aria-atomic="true"`. Przekazanie obiektu błędu do nieistniejącego propa skutkuje więc komunikatem, który czytnik ekranu odczytuje jako pusty — ciszą w miejscu, gdzie powinna być informacja o błędzie.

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

Toasty stosuj do **zdarzeń w tle** (nieudany autozapis, błąd webhooka); karty na poziomie strony dla głównej zawartości; alerty inline przy wysyłaniu formularzy.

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

Granica błędów przechwytuje wyłącznie błędy **czasu renderowania** — błędy asynchroniczne przechodzą przez standardowy przepływ `error` w `useQuery`.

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

Stosuj oszczędnie — większość błędów powinna być obsługiwana w miejscu wywołania, gdzie dostępny jest pełniejszy kontekst.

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

Filtruj szum — nie raportuj błędów `NOT_FOUND` ani `UNAUTHORIZED`, to nie są bugi.

## Antywzorce {#anti-patterns}

- **Ogólne łapanie `Error`.** Prowadzi do utraty typowanej tożsamości błędu; zawsze sprawdzaj `instanceof TitanError`.
- **Mapowanie każdego błędu na „Coś poszło nie tak”.** Użytkownicy nie otrzymują żadnych użytecznych informacji; sprawdzaj `code` i kieruj obsługę odpowiednio do kodu.
- **Ponawianie przy kodach `4xx`.** To nie pomoże; wyczerpie jedynie cierpliwość użytkownika.
- **Logowanie pełnych szczegółów `TitanError` po stronie klienta.** Szczegóły z serwera mogą zawierać dane wrażliwe; loguj `code` + `message`.
- **Rzucanie własnych klas błędów bez ich rejestracji.** Format przesyłowy zachowuje tylko klasy znane odbiorcy; w przypadku błędów specyficznych dla aplikacji dziedzicz po `TitanError` i upewnij się, że obie strony importują tę samą definicję.
- **Brak UI dla błędów w `useQuery`.** Użytkownicy widzą nieskończony spinner przy awarii backendu; zawsze obsługuj `isError`.

## Dobre praktyki {#best-practices}

- **Rozgałęziaj po `code`, nie po `message`.** Komunikaty są przeznaczone dla ludzi; kody są stabilne.
- **Wyświetlaj błędy na poziomie pól obok samych pól**; błędy na poziomie formularza nad formularzem; przejściowe błędy i błędy w tle w toastach.
- **Podłącz `sentryMiddleware` raz** do globalnego raportowania; obsługę UI pozostaw miejscom wywołania.
- **Łącz mechanizm retry z circuit breakerem.** Konfiguruj `RetryManager` z opcją `circuitBreaker`, aby ponowienia nie potęgowały obciążenia awariami na przeciążonym backendzie.
- **Oznaczaj wywołania idempotentne przez `idempotent: true`.** Domyślny mechanizm ponowień w płynnym interfejsie powtarza niejednoznaczne awarie (5xx / zerwanie połączenia / timeout) tylko dla wywołań idempotentnych — mutacje pozostają bezpieczne.
- **Respektuj `Retry-After`** przy `TOO_MANY_REQUESTS` — płynny `RetryManager` odczytuje ten nagłówek automatycznie; jeśli piszesz własną pętlę ponowień, zaimplementuj to ręcznie.

## Zobacz też {#see-also}

- [Titan / Katalog błędów](../../titan/modules/errors-catalog.mdx) — pełna dokumentacja błędów po stronie serwera
- [Klient przeglądarkowy / Płynny interfejs HTTP](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — płynne ponawianie i circuit breaking
- [Middleware / Co nie jest middleware](./middleware.md#not-middleware) — dlaczego retry/cache/circuit-breaking nie są middleware
- [Auth / Obsługa 401](./auth.md#auto-refresh-flow)
