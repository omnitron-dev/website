---
sidebar_position: 9
id: "it/frontend/netron/errors"
slug: "/it/docs/frontend/netron/errors"
title: "Gestione degli errori"
description: "Errori tipizzati sul wire, classificazione dei retry e pattern di ripristino."
locale: "it"
canonicalId: "frontend/netron/errors"
canonicalSha256: "7a62a57e6b259680"
---

# Gestione degli errori {#error-handling}

I fallimenti remoti utilizzano `TitanError` e un `code` numerico stabile. L'RPC binario può
ripristinare un costruttore registrato; i client HTTP non garantiscono la sottoclasse originale
lato server. Dirama in base a `code`, non in base al nome di un costruttore o al messaggio.

## TitanError {#titanerror}

`TitanError` ed `ErrorCode` provengono dal subpath `/errors`, non dalla root del
pacchetto. La root esporta gli errori a livello di trasporto (`NetronError`,
`ConnectionError`, `TimeoutError`, …) — quelli sollevati dal client stesso — mentre
`/errors` trasporta ciò che ha inviato il server, inclusi `ErrorCode`, la factory
`Errors` e `toTitanError`.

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

L'enum `ErrorCode` completo rispecchia i codici di stato HTTP — consulta
[Titan / Catalogo degli errori](../../titan/modules/errors-catalog.mdx)
per il riferimento completo.

## Contratto degli errori HTTP {#http-error-contract}

I client HTTP Node e browser condividono il decoder in `netron-protocol`
(`decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs`). I percorsi per peer,
connessione e hint per singola richiesta preservano i codici numerici, le stringhe di
codice decimali e i codici simbolici condivisi come `FORBIDDEN`. I simboli specifici
dell'applicazione rimangono in `details.errorCode`; la loro categoria numerica deriva
dallo stato HTTP. `TitanError.responseStatus` registra lo stato effettivo del trasporto
HTTP separatamente dall'`httpStatus` mappato (viene omesso dagli envelope wire RPC
affinché un codice di rate limit all'interno di un payload HTTP 503 non possa spacciarsi
per un rifiuto 429 pre-esecuzione). Sulle risposte HTTP `429` e `503`, `decodeHttpError`
analizza `Retry-After` tramite `parseRetryAfterMs` e unisce la finestra più lunga in
`details.retryAfter`; `retryDelayFloorMs(error)` calcola la soglia minima combinata in
millisecondi (restituendo `Infinity` su valori malformati o negativi in modo che i
chiamanti di retry non pianifichino mai un timer immediato), e
`TitanError.getRetryStrategy()` rifiuta ritardi superiori a `2_147_483_647` ms.
`HttpClient` esporta anche `HttpRefusalError` (da `@omnitron-dev/netron-browser` e
`/client`), accettando rifiuti del gateway HTTP `429`/`503` non correlati
(`{ success: false, error }` senza `id`/`data`/`result`) con `retryAfterMs` opzionale,
rifiutando invece rigorosamente gli envelope RPC misti con `InvalidResponseError`.
I codici malformati ricadono su una categoria di fallimento, mai su `NaN` o su uno stato
di successo.
`X-Request-Id`, `X-Correlation-Id`, `X-Trace-Id` e `X-Span-Id` rimangono disponibili
sull'errore per la diagnostica, inclusi i fallimenti di autenticazione e di rate limit.

Un rifiuto di autorizzazione rimane 403; un'indisponibilità dell'authority rimane 503.
Questa distinzione controlla sia il messaggio mostrato all'operatore sia la decisione che
un agente può prendere.
Non ripetere una mutazione negata e non interpretare un timeout come prova di annullamento.
La deadline della richiesta include la lettura del body, non solo la ricezione degli
header; una richiesta scaduta non annulla un'altra richiesta sulla stessa connessione.

## Errori a livello di trasporto {#transport-level-errors}

Errori che non provengono dal sistema `TitanError` del server:

| Classe | Quando | Recuperabile? |
| ----- | ---- | :----------: |
| `NetworkError` | Errore DNS, connessione rifiutata, browser offline | ✓ (spesso) |
| `TimeoutError` | La richiesta ha superato `timeout` | ⚠ (a volte) |
| `ConnectionError` | Upgrade WS fallito; certificato HTTP non valido | ✗ |
| `TransportError` | Errore generico del livello di trasporto | ⚠ |

Questi vengono esportati dalla root del pacchetto insieme alle altre classi di errore
Netron (`NetronError`, `ProtocolError`, `ServiceError`, `MethodNotFoundError`,
`InvalidArgumentsError`, `SerializationError`).

> **Non esiste** alcuna classe `CircuitOpenError`. Quando il circuit breaker
> dell'interfaccia HTTP fluent è aperto, lancia un `TitanError` con
> `code: ErrorCode.SERVICE_UNAVAILABLE` (messaggio `"Circuit breaker is open"`) —
> controlla il codice, non una classe.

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

## Errori in `useQuery` / `useMutation` {#errors-in-usequery--usemutation}

Gli errori arrivano su `error`:

```tsx
const { data, error, isError } = users.getUser.useQuery([id]);

if (isError) {
  if (error instanceof TitanError && error.code === ErrorCode.NOT_FOUND) {
    return <NotFoundCard />;
  }
  return <ErrorCard error={error} onRetry={() => refetch()} />;
}
```

Per le mutazioni:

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

## Errori di validazione lato server {#server-side-validation-errors}

Quando `@Validate({ input: schema })` sul server rifiuta la richiesta, l'errore
trasporta dettagli a livello di campo:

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
  if (e instanceof TitanError && e.code === ErrorCode.VALIDATION_ERROR) {
    for (const err of e.details?.errors ?? []) {
      form.setError(err.path as any, { type: 'server', message: err.message });
    }
    return;
  }
  form.setError('root', { message: 'Something went wrong' });
}
```

L'errore appare sotto il `<Field>` corrispondente esattamente come gli errori lato
client — nessun percorso UI speciale.

## Classificazione dei retry {#retry-classification}

Il retry dell'interfaccia HTTP fluent (`RetryOptions`, tramite `.retry({ ... })`) include
una funzione `shouldRetry` predefinita che classifica i fallimenti in base al fatto che
la richiesta non abbia mai raggiunto il server in modo dimostrabile rispetto a un
fallimento *ambiguo* in cui potrebbe essere stata elaborata. I fallimenti ambigui vengono
ritentati **solo quando marchi la chiamata con `idempotent: true`**, in modo che una
mutazione non venga mai rieseguita silenziosamente:

| Fallimento | Ritentato per impostazione predefinita? | Motivo |
| ------- | :-----------------: | --- |
| Connessione rifiutata / DNS / irraggiungibile | ✓ | La richiesta non ha mai raggiunto il server in modo dimostrabile |
| `429 TOO_MANY_REQUESTS` | solo se `idempotent` | Un handler o un hook post-invocazione può restituire `429` dopo il commit di una scrittura; rispetta `Retry-After` (`retryDelayFloorMs`) |
| Reset della connessione / timeout | solo se `idempotent` | Ambiguo — potrebbe essere stata elaborata |
| `5xx` (server) / `408` | solo se `idempotent` | Ambiguo |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | solo se `idempotent` | Ambiguo |
| Altri `4xx` (`400`/`403`/`404`/`409`/`422`) | ✗ | Errore client deterministico — non cambierà |
| `TypeError` / `ReferenceError` | ✗ | Bug di programmazione |
| `401 UNAUTHORIZED` | speciale | Un middleware per errori di autenticazione aggiorna il token e reinvoca una volta (separato dal retry) |

Lo stato `responseStatus` del trasporto (quando presente) ha la precedenza sui codici di
errore decodificati durante la classificazione dei retry, e qualsiasi ritardo `Retry-After`
superiore a `maxDelay` o a `2_147_483_647` ms fallisce immediatamente anziché attendere
indefinitamente.

Una funzione `shouldRetry` personalizzata sostituisce completamente il controllo — la
decisione spetta interamente a te (firma `(error, attempt) => boolean | Promise<boolean>`):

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

Il circuit breaker **non è** un middleware — risiede su un `RetryManager` (l'interfaccia
HTTP fluent) configurato con `CircuitBreakerOptions`:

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

Il breaker viene verificato **prima di ogni tentativo**: finché è aperto, le chiamate
falliscono immediatamente (fail-fast) — il `RetryManager` lancia un `TitanError` con
`code: ErrorCode.SERVICE_UNAVAILABLE` (messaggio `"Circuit breaker is open"`) senza
tentare la richiesta. Dopo `cooldownTime` viene eseguita una sonda; il successo chiude
il breaker. Non esiste alcuna classe `CircuitOpenError` — confronta sul codice.

## Pattern UI per gli errori {#error-ui-patterns}

### Errori inline del form (mutazioni) {#inline-form-errors-mutations}

`FormAlert` accetta il messaggio come **children** — non esiste una prop `error`. La
distinzione conta più di quanto sembri: il componente viene renderizzato con children
vuoti anziché essere smontato (così uno slot condizionale non causa layout shift), e si
annuncia con `role="alert"`, `aria-live="assertive"` e `aria-atomic="true"`. Passare
l'oggetto errore a una prop inesistente produce quindi un alert che uno screen reader
annuncia come vuoto — silenzio laddove dovrebbe esserci il fallimento.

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

### Toast (fallimento in background) {#toast-background-failure}

```tsx
const save = useMutation({
  onError: (error) => {
    toast.error(`Save failed: ${error instanceof TitanError ? error.message : 'unknown'}`);
  },
});
```

Usa i toast per gli **eventi in background** (salvataggio automatico fallito, errore di
un webhook); card a livello di pagina per il contenuto principale; alert inline per
l'invio dei form.

## Error boundary {#error-boundaries}

Per errori sincroni durante il rendering (rari con un data fetching corretto):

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

Il boundary cattura solo gli errori **in fase di rendering** — i fallimenti asincroni
passano attraverso il flusso standard `error` di `useQuery`.

## Gestione globale degli errori {#global-error-handling}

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

Usala con parsimonia — la maggior parte degli errori dovrebbe essere gestita al call
site, dove il contesto è più ricco.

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

- **Catturare `Error` genericamente.** Fa perdere l'identità tipizzata; controlla sempre
  `instanceof TitanError`.
- **Mappare ogni errore su "Something went wrong".** Gli utenti non ottengono alcuna
  informazione azionabile; controlla `code` e indirizza di conseguenza.
- **Ritentare sui `4xx`.** Non serve a nulla; fa perdere la pazienza all'utente.
- **Loggare tutti i dettagli di `TitanError` lato client.** I dettagli del server possono
  essere sensibili; registra `code` + `message`.
- **Lanciare classi di errore personalizzate senza registrarle.** Il formato wire preserva
  solo le classi note al destinatario; per errori specifici dell'app, estendi
  `TitanError` e assicurati che entrambi i lati importino la stessa definizione.
- **Nessuna UI di errore per `useQuery`.** Gli utenti vedono uno spinner infinito in
  caso di fallimento del backend; gestisci sempre `isError`.

## Best practice {#best-practices}

- **Fai lo switch su `code`, non su `message`.** I messaggi sono leggibili dall'uomo;
  i codici sono stabili.
- **Mostra gli errori a livello di campo accanto ai campi**; gli errori a livello di
  form sopra il form; gli errori transitori/in background nei toast.
- **Collega `sentryMiddleware` una sola volta** per la segnalazione globale; lascia che
  i call site gestiscano la UI.
- **Abbina retry e circuit breaker.** Configura il `RetryManager` con `circuitBreaker`
  affinché i retry non amplifichino il carico di fallimenti su un backend in difficoltà.
- **Marca le chiamate idempotenti con `idempotent: true`.** Il retry fluent predefinito
  ritenta i fallimenti ambigui (`429`, `5xx`, `408`, reset, timeout) solo per le chiamate
  idempotenti — le mutazioni restano al sicuro.
- **Rispetta `Retry-After`** su `TOO_MANY_REQUESTS` — il `RetryManager` fluent lo
  legge automaticamente; fallo manualmente se scrivi un tuo ciclo di retry.

## Vedi anche {#see-also}

- [Titan / Catalogo degli errori](../../titan/modules/errors-catalog.mdx) — riferimento completo degli errori lato server
- [Client browser / Interfaccia HTTP fluent](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — retry fluent e circuit breaking
- [Middleware / Cosa non è un middleware](./middleware.md#not-middleware) — perché retry/cache/circuit-breaking non sono middleware
- [Auth / Gestione del 401](./auth.md#auto-refresh-flow)
