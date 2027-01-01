---
sidebar_position: 9
id: "de/frontend/netron/errors"
slug: "/de/docs/frontend/netron/errors"
title: "Fehlerbehandlung"
description: "Typisierte Fehler über die Leitung, Retry-Klassifizierung und Wiederherstellungsmuster."
locale: "de"
canonicalId: "frontend/netron/errors"
canonicalSha256: "7a62a57e6b259680"
---

# Fehlerbehandlung {#error-handling}

Remote-Fehler verwenden `TitanError` und einen stabilen numerischen `code`. Binäres RPC kann einen registrierten Konstruktor wiederherstellen; HTTP-Clients garantieren jedoch nicht die ursprüngliche serverseitige Unterklasse. Verzweigen Sie anhand von `code`, nicht anhand eines Konstruktornamens oder einer Fehlermeldung.

## TitanError {#titanerror}

`TitanError` und `ErrorCode` stammen aus dem Subpath `/errors`, nicht aus dem Paket-Root. Der Paket-Root exportiert die Fehler der Transportebene (`NetronError`, `ConnectionError`, `TimeoutError`, …) – also jene, die vom Client selbst ausgelöst werden –, während `/errors` das bereitstellt, was der Server gesendet hat, einschließlich `ErrorCode`, der `Errors`-Factory und `toTitanError`.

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

Das vollständige `ErrorCode`-Enum bildet HTTP-Statuscodes ab – die vollständige Referenz finden Sie im [Titan / Fehlerkatalog](../../titan/modules/errors-catalog.mdx).

## HTTP-Fehlervertrag {#http-error-contract}

Node- und Browser-HTTP-Clients teilen sich den Decoder in `netron-protocol` (`decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs`). Peer-, Verbindungs- und Per-Request-Hint-Pfade bewahren numerische Codes, dezimale Code-Strings und gemeinsame symbolische Codes wie `FORBIDDEN`. Anwendungsspezifische Symbole verbleiben in `details.errorCode`; ihre numerische Kategorie ergibt sich aus dem HTTP-Status. `TitanError.responseStatus` zeichnet den tatsächlichen HTTP-Transportstatus getrennt vom zugeordneten `httpStatus` auf (er wird in RPC-Wire-Envelopes weggelassen, damit ein Rate-Limit-Code in einer HTTP-503-Payload sich nicht als Pre-Execution-429-Ablehnung ausgeben kann). Bei HTTP-`429`- und `503`-Antworten parst `decodeHttpError` `Retry-After` über `parseRetryAfterMs` und führt das längere Zeitfenster in `details.retryAfter` zusammen; `retryDelayFloorMs(error)` berechnet die kombinierte Untergrenze in Millisekunden (und gibt bei fehlerhaften oder negativen Werten `Infinity` zurück, damit Retry-Aufrufer niemals einen sofortigen Timer planen), und `TitanError.getRetryStrategy()` lehnt Verzögerungen über `2_147_483_647` ms ab. `HttpClient` exportiert außerdem `HttpRefusalError` (aus `@omnitron-dev/netron-browser` und `/client`), der unkorrelierte HTTP-`429`/`503`-Gateway-Ablehnungen (`{ success: false, error }` ohne `id`/`data`/`result`) mit optionalem `retryAfterMs` akzeptiert, während gemischte RPC-Envelopes strikt mit `InvalidResponseError` abgelehnt werden.
Fehlerhafte Codes fallen auf eine Fehlerkategorie zurück, niemals auf `NaN` oder einen Erfolgsstatus. `X-Request-Id`, `X-Correlation-Id`, `X-Trace-Id` und `X-Span-Id` bleiben für die Diagnose auf dem Fehlerobjekt verfügbar, einschließlich Authentifizierungs- und Rate-Limit-Fehlern.

Eine Berechtigungsverweigerung bleibt 403; ein Ausfall der Autorität bleibt 503. Diese Unterscheidung steuert sowohl die Meldung, die einem Operator angezeigt wird, als auch die Entscheidung, die ein Agent treffen kann. Wiederholen Sie eine abgelehnte Mutation nicht und interpretieren Sie ein Timeout nicht als Beweis für einen Abbruch. Die Request-Deadline schließt das Lesen des Bodys ein, nicht nur den Empfang der Header; ein abgelaufener Request bricht keinen anderen Request auf derselben Verbindung ab.

## Fehler auf Transportebene {#transport-level-errors}

Fehler, die nicht aus dem `TitanError`-System des Servers stammen:

| Klasse | Wann | Behebbar? |
| ------ | ---- | :-------: |
| `NetworkError` | DNS-Fehler, Verbindung abgelehnt, Browser offline | ✓ (oft) |
| `TimeoutError` | Request hat `timeout` überschritten | ⚠ (manchmal) |
| `ConnectionError` | WS-Upgrade fehlgeschlagen; HTTP-Zertifikat ungültig | ✗ |
| `TransportError` | Allgemeiner Fehler auf der Transportschicht | ⚠ |

Diese werden zusammen mit den anderen Netron-Fehlerklassen (`NetronError`, `ProtocolError`, `ServiceError`, `MethodNotFoundError`, `InvalidArgumentsError`, `SerializationError`) aus dem Paket-Root exportiert.

> Es gibt **keine** Klasse `CircuitOpenError`. Wenn der Circuit Breaker der Fluent-HTTP-Schnittstelle geöffnet ist, wirft er einen `TitanError` mit `code: ErrorCode.SERVICE_UNAVAILABLE` (Nachricht `"Circuit breaker is open"`) – prüfen Sie den Code, nicht eine Klasse.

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

## Fehler in `useQuery` / `useMutation` {#errors-in-usequery--usemutation}

Fehler landen auf `error`:

```tsx
const { data, error, isError } = users.getUser.useQuery([id]);

if (isError) {
  if (error instanceof TitanError && error.code === ErrorCode.NOT_FOUND) {
    return <NotFoundCard />;
  }
  return <ErrorCard error={error} onRetry={() => refetch()} />;
}
```

Für Mutationen:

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

## Serverseitige Validierungsfehler {#server-side-validation-errors}

Wenn `@Validate({ input: schema })` auf dem Server ablehnt, enthält der Fehler Details auf Feldebene:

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

Ordnen Sie diese den Formularfeldern zu:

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

Der Fehler erscheint unter dem passenden `<Field>` genau wie clientseitige Fehler – kein spezieller UI-Pfad nötig.

## Retry-Klassifizierung {#retry-classification}

Die Retry-Funktion der Fluent-HTTP-Schnittstelle (`RetryOptions`, über `.retry({ ... })`) liefert ein Standard-`shouldRetry`, das Fehler danach klassifiziert, ob der Request den Server nachweislich nie erreicht hat oder ob es sich um einen *mehrdeutigen* Fehler handelt, bei dem der Request möglicherweise verarbeitet wurde. Mehrdeutige Fehler werden **nur dann wiederholt, wenn Sie den Aufruf mit `idempotent: true` markieren**, sodass eine Mutation niemals stillschweigend erneut ausgeführt wird:

| Fehler | Standardmäßig wiederholt? | Warum |
| ------ | :-----------------------: | ----- |
| Verbindung abgelehnt / DNS / nicht erreichbar | ✓ | Request hat den Server nachweislich nie erreicht |
| `429 TOO_MANY_REQUESTS` | nur bei `idempotent` | Ein Handler oder Post-Invocation-Hook kann `429` nach dem Commit eines Schreibvorgangs zurückgeben; berücksichtigt `Retry-After` (`retryDelayFloorMs`) |
| Verbindungsreset / Timeout | nur bei `idempotent` | Mehrdeutig – wurde möglicherweise verarbeitet |
| `5xx` (Server) / `408` | nur bei `idempotent` | Mehrdeutig |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | nur bei `idempotent` | Mehrdeutig |
| Andere `4xx` (`400`/`403`/`404`/`409`/`422`) | ✗ | Deterministischer Client-Fehler – ändert sich nicht |
| `TypeError` / `ReferenceError` | ✗ | Programmierfehler |
| `401 UNAUTHORIZED` | speziell | Eine Auth-Error-Middleware aktualisiert das Token und ruft einmal erneut auf (getrennt vom Retry) |

Der Transport-`responseStatus` hat (sofern vorhanden) bei der Klassifizierung von Retries Vorrang vor decodierten Fehlercodes, und jede `Retry-After`-Verzögerung, die `maxDelay` oder `2_147_483_647` ms überschreitet, lehnt sofort ab, statt unbegrenzt zu warten.

Ein benutzerdefiniertes `shouldRetry` überschreibt die Prüfung vollständig – Sie übernehmen die Entscheidung selbst (Signatur `(error, attempt) => boolean | Promise<boolean>`):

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

## Circuit-Breaker-Integration {#circuit-breaker-integration}

Der Circuit Breaker ist **keine** Middleware – er befindet sich in einem `RetryManager` (der Fluent-HTTP-Schnittstelle), der mit `CircuitBreakerOptions` konfiguriert wird:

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

Der Breaker wird **vor jedem Versuch** geprüft: Solange er geöffnet ist, schlagen Aufrufe sofort fehl – der `RetryManager` wirft einen `TitanError` mit `code: ErrorCode.SERVICE_UNAVAILABLE` (Nachricht `"Circuit breaker is open"`), ohne den Request zu versuchen. Nach `cooldownTime` wird ein Testaufruf ausgeführt; bei Erfolg schließt sich der Breaker. Es gibt keine Klasse `CircuitOpenError` – prüfen Sie auf den Code.

## UI-Muster für Fehler {#error-ui-patterns}

### Inline-Formularfehler (Mutationen) {#inline-form-errors-mutations}

`FormAlert` nimmt die Nachricht als **children** entgegen – es gibt kein `error`-Prop. Dieser Unterschied ist wichtiger, als er aussieht: Die Komponente rendert mit leeren Children, anstatt ausgehängt (unmounted) zu werden (sodass ein bedingter Slot keinen Layout-Shift verursacht), und sie kündigt sich mit `role="alert"`, `aria-live="assertive"` und `aria-atomic="true"` an. Das Übergeben des Fehlerobjekts an ein nicht existierendes Prop führt daher zu einer Warnmeldung, die ein Screenreader als leer vorliest – Stille dort, wo der Fehler stehen sollte.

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

### Seitenweiter Fehler (Query-Fehlschlag) {#page-level-error-query-failure}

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

### Toast (Hintergrundfehler) {#toast-background-failure}

```tsx
const save = useMutation({
  onError: (error) => {
    toast.error(`Save failed: ${error instanceof TitanError ? error.message : 'unknown'}`);
  },
});
```

Toasts für **Hintergrundereignisse** (Autosave fehlgeschlagen, Webhook fehlerhaft); seitenweite Cards für primäre Inhalte; Inline-Alerts für Formularübermittlungen.

## Error Boundaries {#error-boundaries}

Für synchrone Render-Fehler (selten bei sauberem Data-Fetching):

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

Die Boundary fängt nur Fehler zur **Render-Zeit** ab – asynchrone Fehler durchlaufen den standardmäßigen `useQuery`-`error`-Flow.

## Globale Fehlerbehandlung {#global-error-handling}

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

Sparsam einsetzen – die meisten Fehler sollten direkt an der Aufrufstelle behandelt werden, wo der Kontext reichhaltiger ist.

## Meldung an Sentry {#reporting-to-sentry}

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

Rauschen herausfiltern – melden Sie `NOT_FOUND` oder `UNAUTHORIZED` nicht, das sind keine Bugs.

## Anti-Patterns {#anti-patterns}

- **Generisches Abfangen von `Error`.** Verliert die typisierte Identität; prüfen Sie immer auf `instanceof TitanError`.
- **Jeden Fehler auf „Etwas ist schiefgelaufen“ abbilden.** Nutzer erhalten keine umsetzbaren Informationen; prüfen Sie `code` und leiten Sie entsprechend weiter.
- **Retry bei `4xx`.** Hilft nicht weiter; zehrt nur an der Geduld der Nutzer.
- **Vollständige `TitanError`-Details clientseitig protokollieren.** Serverdetails können sensibel sein; protokollieren Sie `code` + `message`.
- **Benutzerdefinierte Fehlerklassen werfen, ohne sie zu registrieren.** Das Wire-Format bewahrt nur Klassen, die der Empfänger kennt; erweitern Sie für anwendungsspezifische Fehler `TitanError` und stellen Sie sicher, dass beide Seiten dieselbe Definition importieren.
- **Keine Fehler-UI für `useQuery`.** Nutzer sehen bei einem Backend-Ausfall einen endlosen Spinner; behandeln Sie immer `isError`.

## Best Practices {#best-practices}

- **Verzweigen Sie über `code`, nicht über `message`.** Meldungen sind für Menschen lesbar; Codes sind stabil.
- **Zeigen Sie Fehler auf Feldebene direkt neben den Feldern**; formularweite Fehler oberhalb des Formulars; vorübergehende/Hintergrundfehler in Toasts.
- **Binden Sie `sentryMiddleware` einmalig** für globale Meldungen ein; lassen Sie die Aufrufstellen die UI übernehmen.
- **Kombinieren Sie Retry mit einem Circuit Breaker.** Konfigurieren Sie den `RetryManager` mit `circuitBreaker`, damit Retries die Fehlerlast auf einem angeschlagenen Backend nicht noch verstärken.
- **Markieren Sie idempotente Aufrufe mit `idempotent: true`.** Der standardmäßige Fluent-Retry wiederholt mehrdeutige Fehler (`429`, `5xx`, `408`, Reset, Timeout) nur bei idempotenten Aufrufen – Mutationen bleiben sicher.
- **Berücksichtigen Sie `Retry-After`** bei `TOO_MANY_REQUESTS` – der Fluent-`RetryManager` liest den Header automatisch aus; setzen Sie dies manuell um, wenn Sie eine eigene Retry-Schleife schreiben.

## Siehe auch {#see-also}

- [Titan / Fehlerkatalog](../../titan/modules/errors-catalog.mdx) — vollständige serverseitige Fehlerreferenz
- [Browser-Client / Fluent-HTTP-Schnittstelle](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — Fluent-Retry & Circuit Breaking
- [Middleware / Keine Middleware](./middleware.md#not-middleware) — warum Retry, Caching und Circuit Breaking keine Middleware sind
- [Auth / 401-Behandlung](./auth.md#auto-refresh-flow)
