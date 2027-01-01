---
sidebar_position: 9
id: "it/frontend/netron/errors"
slug: "/it/docs/frontend/netron/errors"
title: "Gestione degli errori"
description: "Errori tipizzati sulla rete, classificazione dei retry, pattern di ripristino."
locale: "it"
canonicalId: "frontend/netron/errors"
canonicalSha256: "7b51dcb9d11dec28"
---

# Gestione degli errori {#error-handling}

La struttura degli errori remoti differisce tra il client predefinito del browser `HttpClient` e i trasporti binari/peer:

- **`HttpClient` predefinito** (`createClient({ transport: 'http' })`, `NetronReactClient({ transport: 'http' })`, `MultiBackendClient` HTTP) lancia un semplice `Error` conforme all'interfaccia `HttpRefusalError` (`{ status?, code?, details?, retryAfterMs? }`, esportata **solo come tipo**, non come classe a runtime) per i rifiuti del server, con `code` stringa (la stringa dello stato HTTP come `'404'` oppure `details.errorCode` di dominio). I timeout e gli errori di fetch lanciano un semplice `Error` con `code: 'TIMEOUT'` o `code: 'NETWORK_ERROR'`.
- **`WebSocketClient` binario** e i livelli inferiori **`HttpRemotePeer` / `HttpConnection`** ricostruiscono istanze di `TitanError` (con `ErrorCode` numerico) e sollevano `NetworkError` / `TimeoutError`.

Diramati in base allo stato HTTP (`errorStatus(e)` da `@omnitron-dev/netron-browser/middleware`) oppure verifica `code`, invece di dare per scontato `instanceof TitanError` sui client HTTP.

## TitanError e `errorStatus` {#titanerror}

`TitanError` ed `ErrorCode` provengono dal subpath `/errors`, non dalla root del pacchetto. La root esporta gli errori a livello di trasporto (`NetronError`, `ConnectionError`, `TimeoutError`, …) utilizzati da `WebSocketClient` e `HttpRemotePeer`, mentre `/errors` contiene `TitanError`, `ErrorCode`, la factory `Errors` e `toTitanError`.

L'uso di `errorStatus(e)` funziona in modo identico sia su `HttpClient` (`HttpRefusalError`) sia su `WebSocketClient` / `HttpRemotePeer` (`TitanError`):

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

L'enum completo `ErrorCode` rispecchia i codici di stato HTTP — consulta [Titan / Catalogo degli errori](../../titan/modules/errors-catalog.mdx) per il riferimento completo.

## Contratto degli errori HTTP {#http-error-contract}

I client HTTP Node e browser condividono il decoder in `netron-protocol` (`decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs`). I percorsi per peer, connessione e hint per singola richiesta preservano i codici numerici, le stringhe di codice decimali e i codici simbolici condivisi come `FORBIDDEN`. I simboli specifici dell'applicazione restano in `details.errorCode`; la loro categoria numerica deriva dallo stato HTTP. `TitanError.responseStatus` registra lo stato effettivo del trasporto HTTP separatamente da `httpStatus` mappato (viene omesso dagli envelope RPC sul cavo in modo che un codice di rate-limit all'interno di un payload HTTP 503 non possa mascherarsi da rifiuto 429 pre-esecuzione). Sulle risposte HTTP `429` e `503`, `decodeHttpError` analizza `Retry-After` tramite `parseRetryAfterMs` e unisce la finestra più lunga in `details.retryAfter`; `retryDelayFloorMs(error)` calcola la soglia minima combinata in millisecondi (restituendo `Infinity` su valori malformati o negativi in modo che i chiamanti in retry non pianifichino mai un timer immediato), e `TitanError.getRetryStrategy()` rifiuta ritardi superiori a `2_147_483_647` ms. `HttpClient` esporta anche l'interfaccia TypeScript `HttpRefusalError` (da `@omnitron-dev/netron-browser` e `/client`), che rappresenta rifiuti sotto forma di semplici `Error`, inclusi i rifiuti del gateway HTTP `429`/`503` non correlati (`{ success: false, error }` senza `id`/`data`/`result`) con `retryAfterMs` opzionale, rifiutando rigorosamente gli envelope RPC misti con `InvalidResponseError`.
I codici malformati ricadono su una categoria di fallimento, mai su `NaN` o su uno stato di successo.
`X-Request-Id`, `X-Correlation-Id`, `X-Trace-Id` e `X-Span-Id` rimangono disponibili sull'errore per la diagnostica, inclusi gli errori di autenticazione e di rate-limit.

Un rifiuto di autorizzazione rimane 403; un disservizio di un'authority rimane 503. Questa distinzione determina sia il messaggio mostrato a un operatore sia la decisione che un agente può prendere.
Non ripetere una mutazione negata e non interpretare un timeout come prova di annullamento.
La scadenza della richiesta include la lettura del corpo, non solo la ricezione degli header; una richiesta scaduta non annulla un'altra richiesta sulla stessa connessione.

## Errori a livello di trasporto {#transport-level-errors}

Errori che non provengono dal sistema `TitanError` del server:

| Classe | Quando | Recuperabile? |
| ------ | ------ | :-----------: |
| `NetworkError` | Errore DNS, connessione rifiutata, browser offline | ✓ (spesso) |
| `TimeoutError` | La richiesta ha superato `timeout` | ⚠ (a volte) |
| `ConnectionError` | Upgrade WS fallito; certificato HTTP non valido | ✗ |
| `TransportError` | Errore generico a livello di trasporto | ⚠ |

Questi sono esportati dalla root del pacchetto insieme alle altre classi di errore Netron (`NetronError`, `ProtocolError`, `ServiceError`, `MethodNotFoundError`, `InvalidArgumentsError`, `SerializationError`).

> **Non** esiste alcuna classe `CircuitOpenError`. Quando il circuit breaker dell'interfaccia HTTP fluente è aperto, lancia un `TitanError` con `code: ErrorCode.SERVICE_UNAVAILABLE` (messaggio `"Circuit breaker is open"`) — controlla il codice, non una classe.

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

## Errori in `useQuery` / `useMutation` {#errors-in-usequery--usemutation}

Gli errori finiscono su `error`:

```tsx
const { data, error, isError } = users.getUser.useQuery([id]);

if (isError) {
  if (errorStatus(error) === ErrorCode.NOT_FOUND) {
    return <NotFoundCard />;
  }
  return <ErrorCard error={error} onRetry={() => refetch()} />;
}
```

Per le mutazioni:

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

## Errori di validazione lato server {#server-side-validation-errors}

Quando un servizio avvolto in `ValidationMiddleware` rifiuta con `ValidationError` (`422`), l'errore contiene i dettagli a livello di campo sotto `details.errors` (nota che la validazione integrata degli input `@Contract` di Netron senza `ValidationMiddleware` restituisce `400 INVALID_ARGUMENT` con un messaggio minimo — vedi [Titan / Validazione](../../titan/validation/overview.md)):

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

Mappali sui campi del form:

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

L'errore appare sotto il `<Field>` corrispondente esattamente come gli errori lato client — nessun percorso UI speciale.

## Classificazione dei retry {#retry-classification}

Il meccanismo di retry dell'interfaccia HTTP fluente (`RetryOptions`, tramite `.retry({ ... })`) include un `shouldRetry` predefinito che classifica i fallimenti distinguendo tra una richiesta che non ha sicuramente mai raggiunto il server e un fallimento *ambiguo* in cui potrebbe essere stata elaborata. I fallimenti ambigui vengono ritentati **solo quando contrassegni la chiamata con `idempotent: true`**, in modo che una mutazione non venga mai rieseguita silenziosamente:

| Fallimento | Ritentato per default? | Motivo |
| ---------- | :--------------------: | ------ |
| Connessione rifiutata / DNS / irraggiungibile | ✓ | La richiesta non ha sicuramente mai raggiunto il server |
| `429 TOO_MANY_REQUESTS` | solo se `idempotent` | Un handler o un hook post-invocazione può restituire `429` dopo aver eseguito una scrittura; rispetta `Retry-After` (`retryDelayFloorMs`) |
| Reset della connessione / timeout | solo se `idempotent` | Ambiguo — potrebbe essere stato elaborato |
| `5xx` (server) / `408` | solo se `idempotent` | Ambiguo |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | solo se `idempotent` | Ambiguo |
| Altri `4xx` (`400`/`403`/`404`/`409`/`422`) | ✗ | Errore deterministico del client — non cambierà |
| `TypeError` / `ReferenceError` | ✗ | Bug di programmazione |
| `401 UNAUTHORIZED` | speciale | Un middleware per errori di autenticazione aggiorna il token e re-invoca una volta (separato dal retry) |

Il valore `responseStatus` del trasporto (quando presente) ha la precedenza sui codici di errore decodificati nella classificazione dei retry, e qualsiasi ritardo `Retry-After` superiore a `maxDelay` o a `2_147_483_647` ms viene rifiutato immediatamente invece di attendere indefinitamente.

Un `shouldRetry` personalizzato sovrascrive completamente il filtro — la decisione spetta interamente a te (firma `(error, attempt) => boolean | Promise<boolean>`):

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

## Integrazione del circuit breaker {#circuit-breaker-integration}

Il circuit breaker **non** è un middleware — risiede su un `RetryManager` (l'interfaccia HTTP fluente) configurato con `CircuitBreakerOptions`:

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

Il breaker viene verificato **prima di ogni tentativo**: mentre è aperto, le chiamate falliscono immediatamente (fail fast) — il `RetryManager` lancia un `TitanError` con `code: ErrorCode.SERVICE_UNAVAILABLE` (messaggio `"Circuit breaker is open"`) senza tentare la richiesta. Trascorso `cooldownTime`, viene eseguito un tentativo sonda; il successo chiude il breaker. Non esiste alcuna classe `CircuitOpenError` — verifica sul codice.

## Pattern UI per gli errori {#error-ui-patterns}

### Errori inline nei form (mutazioni) {#inline-form-errors-mutations}

`FormAlert` accetta il messaggio come **children** — non esiste alcuna prop `error`. La distinzione conta più di quanto sembri: il componente viene renderizzato con children vuoti invece di essere smontato (così uno slot condizionale non causa layout shift) e si annuncia con `role="alert"`, `aria-live="assertive"` e `aria-atomic="true"`. Passare l'oggetto errore a una prop che non esiste produce quindi un avviso che uno screen reader annuncia come vuoto — silenzio proprio dove dovrebbe esserci il fallimento.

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

### Errore a livello di pagina (fallimento di una query) {#page-level-error-query-failure}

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

### Toast (fallimento in background) {#toast-background-failure}

```tsx
const save = useMutation({
  onError: (error) => {
    toast.error(`Save failed: ${error instanceof Error ? error.message : 'unknown'}`);
  },
});
```

Usa i toast per gli **eventi in background** (salvataggio automatico fallito, errore di un webhook); card a livello di pagina per il contenuto principale; avvisi inline per l'invio dei form.

## Error boundary {#error-boundaries}

Per errori di rendering sincroni (rari con un data fetching corretto):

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

Il boundary cattura solo errori **a tempo di rendering** — i fallimenti asincroni seguono il normale flusso `error` di `useQuery`.

## Gestione globale degli errori {#global-error-handling}

`NetronClient` e `HttpClient` non espongono un listener `.on('error', ...)` (e `WebSocketClient` / `NetronReactClient` emettono `'error'` solo per errori di connessione socket senza contesto RPC). Per osservare globalmente i fallimenti RPC su tutte le chiamate, registra un handler `MiddlewareStage.ERROR` (oppure `createAuthErrorMiddleware` per gestire 401/403/429):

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

Usalo con parsimonia — la maggior parte degli errori dovrebbe essere gestita nel punto di chiamata, dove il contesto è più ricco.

## Segnalazione a Sentry {#reporting-to-sentry}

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

Filtra il rumore — non segnalare `NOT_FOUND` o `UNAUTHORIZED`, non sono bug.

## Anti-pattern {#anti-patterns}

- **Catturare `Error` genericamente senza ispezionare stato/codice.** Usa `errorStatus(e)` (oppure verifica `e instanceof TitanError` sui trasporti binari/peer e `(e as HttpRefusalError).status` su `HttpClient`) affinché 401/403/404/422/503 siano instradati con precisione.
- **Mappare ogni errore su "Qualcosa è andato storto".** Gli utenti non ottengono informazioni utili; verifica `code` e instrada di conseguenza.
- **Eseguire retry su `4xx`.** Non aiuta e fa perdere tutta la pazienza all'utente.
- **Registrare nei log lato client tutti i dettagli di `TitanError`.** I dettagli del server possono essere sensibili; registra `code` + `message`.
- **Lanciare classi di errore personalizzate senza registrarle.** Il formato sul cavo preserva solo le classi note al destinatario; per errori specifici dell'app, estendi `TitanError` e assicurati che entrambi i lati importino la stessa definizione.
- **Nessuna UI di errore per `useQuery`.** Gli utenti vedono uno spinner infinito in caso di errore del backend; gestisci sempre `isError`.

## Best practice {#best-practices}

- **Fai switch su `code`, non su `message`.** I messaggi sono leggibili dall'uomo; i codici sono stabili.
- **Mostra gli errori a livello di campo accanto ai campi**; gli errori a livello di form sopra il form; gli errori transitori/in background nei toast.
- **Collega `sentryMiddleware` una volta** per la segnalazione globale; lascia che i punti di chiamata gestiscano la UI.
- **Abbina retry e circuit breaker.** Configura `RetryManager` con `circuitBreaker` affinché i retry non amplifichino il carico dei fallimenti su un backend in difficoltà.
- **Contrassegna le chiamate idempotenti con `idempotent: true`.** Il retry fluente predefinito ritenta solo i fallimenti ambigui (`429`, `5xx`, `408`, reset, timeout) per le chiamate idempotenti — le mutazioni restano al sicuro.
- **Rispetta `Retry-After`** su `TOO_MANY_REQUESTS` — il `RetryManager` fluente lo legge automaticamente; fallo manualmente se scrivi un tuo ciclo di retry.

## Vedi anche {#see-also}

- [Titan / Catalogo degli errori](../../titan/modules/errors-catalog.mdx) — riferimento completo degli errori lato server
- [Client browser / Interfaccia HTTP fluente](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — retry fluente e circuit breaking
- [Middleware / Cosa non è middleware](./middleware.md#not-middleware) — perché retry, cache e circuit-breaking non sono middleware
- [Autenticazione / Gestione del 401](./auth.md#auto-refresh-flow)
