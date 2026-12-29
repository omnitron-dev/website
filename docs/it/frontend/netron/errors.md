---
sidebar_position: 9
id: "it/frontend/netron/errors"
slug: "/it/docs/frontend/netron/errors"
title: "Gestione degli errori"
description: "Errori tipizzati sulla rete, classificazione dei retry e pattern di ripristino."
locale: "it"
canonicalId: "frontend/netron/errors"
canonicalSha256: "29a9f9e65955be99"
---

# Gestione degli errori {#error-handling}

I fallimenti remoti utilizzano `TitanError` e un `code` numerico stabile. L'RPC binario può ripristinare un costruttore registrato; i client HTTP non garantiscono la sottoclasse originale lato server. Dirama la logica in base a `code`, non al nome del costruttore o al messaggio.

## TitanError {#titanerror}

`TitanError` e `ErrorCode` provengono dal sottopercorso `/errors`, non dalla root del pacchetto. La root esporta gli errori a livello di trasporto (`NetronError`, `ConnectionError`, `TimeoutError`, …) — quelli sollevati dal client stesso — mentre `/errors` contiene ciò che ha inviato il server, inclusi `ErrorCode`, la factory `Errors` e `toTitanError`.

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

L'enum `ErrorCode` completo rispecchia i codici di stato HTTP — consulta [Titan / Catalogo degli errori](../../titan/modules/errors-catalog.mdx) per il riferimento completo.

## Contratto per gli errori HTTP {#http-error-contract}

I client HTTP per Node e per browser condividono il decoder in `netron-protocol` (`decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs`). I percorsi per peer, connessione e hint per singola richiesta preservano i codici numerici, le stringhe di codice decimali e i simboli condivisi come `FORBIDDEN`. I simboli specifici dell'applicazione rimangono in `details.errorCode`; la loro categoria numerica deriva dallo stato HTTP. `TitanError.responseStatus` registra lo stato effettivo del trasporto HTTP separatamente dal `httpStatus` mappato (viene omesso dagli envelope di rete RPC in modo che un codice di rate-limit all'interno di un payload HTTP 503 non possa mascherarsi da rifiuto 429 pre-esecuzione). Sulle risposte HTTP `429` e `503`, `decodeHttpError` analizza `Retry-After` tramite `parseRetryAfterMs` e unisce la finestra più lunga in `details.retryAfter`; `retryDelayFloorMs(error)` calcola la soglia minima combinata in millisecondi (restituendo `Infinity` per valori malformati o negativi in modo che i chiamanti in retry non pianifichino mai un timer immediato), e `TitanError.getRetryStrategy()` rifiuta ritardi superiori a `2_147_483_647` ms.
I codici malformati ricadono su una categoria di fallimento, mai su `NaN` o su uno stato di successo. `X-Request-Id`, `X-Correlation-Id`, `X-Trace-Id` e `X-Span-Id` rimangono disponibili sull'errore per la diagnostica, inclusi i fallimenti di autenticazione e di rate-limit.

Un rifiuto di autorizzazione rimane 403; un'indisponibilità dell'autorità rimane 503. Questa distinzione controlla sia il messaggio mostrato a un operatore sia la decisione che un agente può prendere. Non ripetere una mutation negata né interpretare un timeout come prova di cancellazione. La scadenza della richiesta include la lettura del body, non solo la ricezione dei suoi header; una richiesta scaduta non annulla un'altra richiesta sulla stessa connessione.

## Errori a livello di trasporto {#transport-level-errors}

Errori che non provengono dal sistema `TitanError` del server:

| Classe | Quando | Recuperabile? |
| ----- | ---- | :----------: |
| `NetworkError` | Errore DNS, connessione rifiutata, browser offline | ✓ (spesso) |
| `TimeoutError` | La richiesta ha superato `timeout` | ⚠ (a volte) |
| `ConnectionError` | Upgrade WS fallito; certificato HTTP non valido | ✗ |
| `TransportError` | Errore generico a livello di trasporto | ⚠ |

Questi sono esportati dalla root del pacchetto insieme alle altre classi di errore Netron (`NetronError`, `ProtocolError`, `ServiceError`, `MethodNotFoundError`, `InvalidArgumentsError`, `SerializationError`).

> **Non** esiste alcuna classe `CircuitOpenError`. Quando il circuit breaker dell'interfaccia HTTP fluente è aperto, lancia un `TitanError` con `code: ErrorCode.SERVICE_UNAVAILABLE` (messaggio `"Circuit breaker is open"`) — verifica il codice, non una classe.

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

Gli errori finiscono su `error`:

```tsx
const { data, error, isError } = users.getUser.useQuery([id]);

if (isError) {
  if (error instanceof TitanError && error.code === ErrorCode.NOT_FOUND) {
    return <NotFoundCard />;
  }
  return <ErrorCard error={error} onRetry={() => refetch()} />;
}
```

Per le mutation:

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

Quando `@Validate({ input: schema })` del server rifiuta l'input, l'errore contiene dettagli a livello di campo:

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

Mappa questi errori sui campi del form:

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

L'errore appare sotto il `<Field>` corrispondente esattamente come gli errori lato client — nessun percorso UI speciale.

## Classificazione dei tentativi di retry {#retry-classification}

Il retry dell'interfaccia HTTP fluente (`RetryOptions`, tramite `.retry({ ... })`) include un `shouldRetry` predefinito che classifica i fallimenti distinguendo tra richieste che sicuramente non hanno mai raggiunto il server e fallimenti *ambigui* in cui la richiesta potrebbe essere stata elaborata. I fallimenti ambigui vengono ritentati **solo quando contrassegni la chiamata con `idempotent: true`**, in modo che una mutation non venga mai rieseguita silenziosamente:

| Fallimento | Ritentato per impostazione predefinita? | Perché |
| ------- | :-----------------: | --- |
| Connessione rifiutata / DNS / irraggiungibile | ✓ | È dimostrato che la richiesta non ha mai raggiunto il server |
| `429 TOO_MANY_REQUESTS` | solo se `idempotent` | Un handler o un hook post-invocazione può restituire `429` dopo aver eseguito il commit di una scrittura; rispetta `Retry-After` (`retryDelayFloorMs`) |
| Reset della connessione / timeout | solo se `idempotent` | Ambiguo — potrebbe essere stato elaborato |
| `5xx` (server) / `408` | solo se `idempotent` | Ambiguo |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | solo se `idempotent` | Ambiguo |
| Altri `4xx` (`400`/`403`/`404`/`409`/`422`) | ✗ | Errore deterministico del client — non cambierà |
| `TypeError` / `ReferenceError` | ✗ | Bug di programmazione |
| `401 UNAUTHORIZED` | speciale | Un middleware per gli errori di autenticazione aggiorna il token e invoca nuovamente una volta (separato dal retry) |

Il `responseStatus` del trasporto (quando presente) ha la precedenza sui codici di errore decodificati nella classificazione dei retry, e qualsiasi ritardo `Retry-After` superiore a `maxDelay` o `2_147_483_647` ms rifiuta immediatamente invece di attendere indefinitamente.

Un `shouldRetry` personalizzato sovrascrive completamente questo controllo — sei tu a gestire la decisione (firma `(error, attempt) => boolean | Promise<boolean>`):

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

Il breaker viene verificato **prima di ogni tentativo**: finché è aperto, le chiamate falliscono immediatamente (fail fast) — il `RetryManager` lancia un `TitanError` con `code: ErrorCode.SERVICE_UNAVAILABLE` (messaggio `"Circuit breaker is open"`) senza tentare la richiesta. Dopo `cooldownTime` viene eseguito un tentativo sonda; il successo chiude il breaker. Non esiste alcuna classe `CircuitOpenError` — confronta in base al codice.

## Pattern UI per gli errori {#error-ui-patterns}

### Errori inline nei form (mutation) {#inline-form-errors-mutations}

`FormAlert` accetta il messaggio come **children** — non esiste alcuna prop `error`. La distinzione conta più di quanto sembri: il componente viene renderizzato con children vuoti invece di essere smontato (così uno slot condizionale non causa layout shift), e si annuncia con `role="alert"`, `aria-live="assertive"` e `aria-atomic="true"`. Passare l'oggetto errore a una prop inesistente produce quindi un avviso che uno screen reader annuncia come vuoto — silenzio proprio dove dovrebbe esserci il fallimento.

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

Toast per gli **eventi in background** (salvataggio automatico fallito, errore di un webhook); card a livello di pagina per il contenuto principale; avvisi inline per l'invio dei form.

## Error boundary {#error-boundaries}

Per gli errori di rendering sincroni (rari con un fetching dei dati corretto):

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

Il boundary cattura solo gli errori **in fase di rendering** — i fallimenti asincroni passano attraverso il flusso standard `error` di `useQuery`.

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

Usala con parsimonia — la maggior parte degli errori dovrebbe essere gestita nel punto di chiamata, dove il contesto è più ricco.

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

- **Catturare `Error` genericamente.** Perde l'identità tipizzata; verifica sempre `instanceof TitanError`.
- **Mappare ogni errore su "Qualcosa è andato storto".** Gli utenti non ottengono informazioni utili per agire; verifica `code` e instrada di conseguenza.
- **Eseguire il retry su `4xx`.** Non aiuta e mette a dura prova la pazienza dell'utente.
- **Registrare nei log tutti i dettagli di `TitanError` lato client.** I dettagli del server possono essere sensibili; registra `code` + `message`.
- **Lanciare classi di errore personalizzate senza registrarle.** Il formato di rete preserva solo le classi note al destinatario; per gli errori specifici dell'app, estendi `TitanError` e assicurati che entrambi i lati importino la stessa definizione.
- **Nessuna UI per gli errori in `useQuery`.** Gli utenti vedono uno spinner infinito in caso di fallimento del backend; gestisci sempre `isError`.

## Best practice {#best-practices}

- **Usa uno switch su `code`, non su `message`.** I messaggi sono leggibili dall'uomo; i codici sono stabili.
- **Mostra gli errori a livello di campo accanto ai campi**; gli errori a livello di form sopra il form; gli errori transitori/in background nei toast.
- **Collega `sentryMiddleware` una sola volta** per la segnalazione globale; lascia che siano i punti di chiamata a gestire la UI.
- **Abbina il retry al circuit breaker.** Configura il `RetryManager` con `circuitBreaker` in modo che i retry non amplifichino il carico dei fallimenti su un backend in difficoltà.
- **Contrassegna le chiamate idempotenti con `idempotent: true`.** Il retry fluente predefinito ritenta i fallimenti ambigui (`429`, `5xx`, `408`, reset, timeout) solo per le chiamate idempotenti — le mutation restano sicure.
- **Rispetta `Retry-After`** su `TOO_MANY_REQUESTS` — il `RetryManager` fluente lo legge automaticamente; gestiscilo manualmente se scrivi un tuo ciclo di retry.

## Vedi anche {#see-also}

- [Titan / Catalogo degli errori](../../titan/modules/errors-catalog.mdx) — riferimento completo degli errori lato server
- [Client browser / Interfaccia HTTP fluente](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — retry fluente e circuit breaking
- [Middleware / Non è middleware](./middleware.md#not-middleware) — perché retry, cache e circuit breaking non sono middleware
- [Auth / Gestione del 401](./auth.md#auto-refresh-flow)
