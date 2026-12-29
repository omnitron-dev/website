---
sidebar_position: 9
id: "de/frontend/netron/errors"
slug: "/de/docs/frontend/netron/errors"
title: "Fehlerbehandlung"
description: "Typisierte Fehler bei der Übertragung, Retry-Klassifizierung, Wiederherstellungsmuster."
locale: "de"
canonicalId: "frontend/netron/errors"
canonicalSha256: "29a9f9e65955be99"
---

# Fehlerbehandlung {#error-handling}

Entfernte Fehler verwenden `TitanError` und einen stabilen numerischen `code`. Binäres RPC kann
einen registrierten Konstruktor wiederherstellen; HTTP-Clients garantieren nicht die ursprüngliche
serverseitige Unterklasse. Verzweigen Sie anhand von `code`, nicht anhand eines Konstruktornamens oder einer Meldung.

## TitanError {#titanerror}

`TitanError` und `ErrorCode` stammen aus dem Subpath `/errors`, nicht
aus dem Paket-Root. Der Root exportiert die Fehler auf Transportebene
(`NetronError`, `ConnectionError`, `TimeoutError`, …) — also jene, die
vom Client selbst ausgelöst werden —, während `/errors` das bereitstellt, was der
Server gesendet hat, einschließlich `ErrorCode`, der `Errors`-Factory und
`toTitanError`.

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

Das vollständige `ErrorCode`-Enum spiegelt HTTP-Statuscodes wider — siehe
[Titan / Fehlerkatalog](../../titan/modules/errors-catalog.mdx)
für die komplette Referenz.

## HTTP-Fehlervertrag {#http-error-contract}

Node- und Browser-HTTP-Clients teilen sich den Decoder in `netron-protocol`
(`decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs`). Peer-,
Verbindungs- und Request-Hint-Pfade bewahren numerische Codes, dezimale Code-Strings
und gemeinsame symbolische Codes wie `FORBIDDEN`. Anwendungsspezifische Symbole bleiben
in `details.errorCode`; ihre numerische Kategorie ergibt sich aus dem HTTP-Status.
`TitanError.responseStatus` erfasst den tatsächlichen HTTP-Transportstatus getrennt
vom zugeordneten `httpStatus` (er wird in RPC-Wire-Envelopes weggelassen, sodass ein
Rate-Limit-Code innerhalb einer HTTP-503-Nutzlast nicht als Pre-Execution-429-Ablehnung
getarnt werden kann). Bei HTTP-`429`- und `503`-Antworten parst `decodeHttpError`
`Retry-After` über `parseRetryAfterMs` und führt das längere Zeitfenster in
`details.retryAfter` zusammen; `retryDelayFloorMs(error)` berechnet die kombinierte
Millisekunden-Untergrenze (und gibt bei fehlerhaften oder negativen Werten `Infinity` zurück,
sodass Retry-Aufrufer niemals einen sofortigen Timer planen), und `TitanError.getRetryStrategy()`
lehnt Verzögerungen über `2_147_483_647` ms ab.
Fehlerhafte Codes fallen auf eine Fehlerkategorie zurück, niemals auf `NaN` oder einen Erfolgsstatus.
`X-Request-Id`, `X-Correlation-Id`, `X-Trace-Id` und `X-Span-Id` bleiben für
Diagnosezwecke am Fehler verfügbar, einschließlich Authentifizierungs- und Rate-Limit-Fehlern.

Eine Berechtigungsverweigerung bleibt 403; ein Ausfall der Autoritätsinstanz bleibt 503. Diese Unterscheidung
steuert sowohl die dem Operator angezeigte Meldung als auch die Entscheidung, die ein Agent treffen kann.
Wiederholen Sie keine abgelehnte Mutation und interpretieren Sie ein Timeout nicht als Beweis für einen Abbruch.
Die Request-Deadline umfasst das Lesen des Bodys, nicht nur den Empfang seiner Header;
ein abgelaufener Request bricht keinen anderen Request auf derselben Verbindung ab.

## Fehler auf Transportebene {#transport-level-errors}

Fehler, die nicht aus dem `TitanError`-System des Servers stammen:

| Klasse | Wann | Behebbar? |
| ----- | ---- | :----------: |
| `NetworkError` | DNS-Fehler, Verbindung abgelehnt, Browser offline | ✓ (oft) |
| `TimeoutError` | Request hat `timeout` überschritten | ⚠ (manchmal) |
| `ConnectionError` | WS-Upgrade fehlgeschlagen; HTTP-Zertifikat ungültig | ✗ |
| `TransportError` | Allgemeiner Fehler auf Transportebene | ⚠ |

Diese werden vom Paket-Root zusammen mit den anderen
Netron-Fehlerklassen exportiert (`NetronError`, `ProtocolError`,
`ServiceError`, `MethodNotFoundError`, `InvalidArgumentsError`,
`SerializationError`).

> Es gibt **keine** `CircuitOpenError`-Klasse. Wenn der Circuit Breaker
> der Fluent-HTTP-Schnittstelle offen ist, wirft er einen `TitanError`
> mit `code: ErrorCode.SERVICE_UNAVAILABLE` (Meldung
> `"Circuit breaker is open"`) — prüfen Sie den Code, nicht eine Klasse.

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

Wenn `@Validate({ input: schema })` auf dem Server ablehnt, trägt der Fehler
feldspezifische Details:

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

Der Fehler erscheint unter dem passenden `<Field>` genau wie
clientseitige Fehler — kein spezieller UI-Pfad.

## Retry-Klassifizierung {#retry-classification}

Das Retry-Verhalten der Fluent-HTTP-Schnittstelle (`RetryOptions`, über
`.retry({ ... })`) liefert ein Standard-`shouldRetry`, das
Fehler danach klassifiziert, ob der Request nachweislich nie den
Server erreicht hat, im Gegensatz zu einem *mehrdeutigen* Fehler, bei dem er möglicherweise
verarbeitet wurde. Mehrdeutige Fehler werden **nur dann wiederholt, wenn Sie
den Aufruf mit `idempotent: true` markieren**, sodass eine Mutation niemals stillschweigend
erneut ausgeführt wird:

| Fehler | Standardmäßig wiederholt? | Warum |
| ------- | :-----------------: | --- |
| Verbindung abgelehnt / DNS / nicht erreichbar | ✓ | Request hat den Server nachweislich nie erreicht |
| `429 TOO_MANY_REQUESTS` | nur wenn `idempotent` | Ein Handler oder Post-Invocation-Hook kann `429` zurückgeben, nachdem ein Schreibvorgang committet wurde; berücksichtigt `Retry-After` (`retryDelayFloorMs`) |
| Verbindungsabbruch (Reset) / Timeout | nur wenn `idempotent` | Mehrdeutig — wurde möglicherweise verarbeitet |
| `5xx` (Server) / `408` | nur wenn `idempotent` | Mehrdeutig |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | nur wenn `idempotent` | Mehrdeutig |
| Andere `4xx` (`400`/`403`/`404`/`409`/`422`) | ✗ | Deterministischer Clientfehler — ändert sich nicht |
| `TypeError` / `ReferenceError` | ✗ | Programmierfehler |
| `401 UNAUTHORIZED` | speziell | Eine Auth-Error-Middleware aktualisiert das Token und ruft einmalig erneut auf (getrennt vom Retry) |

Der Transport-`responseStatus` (sofern vorhanden) hat Vorrang vor dekodierten Fehlercodes
bei der Klassifizierung von Retries, und jede `Retry-After`-Verzögerung, die `maxDelay`
oder `2_147_483_647` ms überschreitet, schlägt sofort fehl, statt unbegrenzt zu warten.

Ein benutzerdefiniertes `shouldRetry` überschreibt die Prüfung vollständig — Sie treffen die
Entscheidung selbst (Signatur `(error, attempt) => boolean | Promise<boolean>`):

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

Der Circuit Breaker ist **keine** Middleware — er befindet sich auf einem
`RetryManager` (der Fluent-HTTP-Schnittstelle), der mit
`CircuitBreakerOptions` konfiguriert ist:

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

Der Breaker wird **vor jedem Versuch** geprüft: Solange er offen ist,
schlagen Aufrufe sofort fehl („Fail Fast“) — der `RetryManager` wirft einen `TitanError` mit
`code: ErrorCode.SERVICE_UNAVAILABLE` (Meldung `"Circuit breaker
is open"`), ohne den Request zu versuchen. Nach `cooldownTime`
wird eine Probe ausgeführt; bei Erfolg schließt sich der Breaker. Es gibt keine
`CircuitOpenError`-Klasse — prüfen Sie auf den Code.

## UI-Muster für Fehler {#error-ui-patterns}

### Inline-Formularfehler (Mutationen) {#inline-form-errors-mutations}

`FormAlert` nimmt die Meldung als **children** entgegen — es gibt kein
`error`-Prop. Dieser Unterschied ist wichtiger, als er aussieht: Die
Komponente rendert mit leeren Children, statt ausgehängt (unmounted) zu werden (sodass
ein bedingter Slot kein Layout-Shift verursacht), und kündigt sich
mit `role="alert"`, `aria-live="assertive"` und
`aria-atomic="true"` an. Die Übergabe des Fehlerobjekts an ein Prop, das
nicht existiert, erzeugt daher eine Warnmeldung, die ein Screenreader
als leer vorliest — Stille dort, wo der Fehler stehen sollte.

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

### Seitenfehler (Query-Fehlschlag) {#page-level-error-query-failure}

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

Toasts für **Hintergrundereignisse** (Autosave fehlgeschlagen, Webhook
fehlerhaft); Karten auf Seitenebene für primäre Inhalte; Inline-Alerts
für Formularübermittlungen.

## Error Boundaries {#error-boundaries}

Für synchrone Render-Fehler (selten bei sauberem Data Fetching):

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

Die Boundary fängt nur **Render-Time**-Fehler ab — asynchrone Fehler
durchlaufen den regulären `useQuery`-`error`-Flow.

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

Sparsam verwenden — die meisten Fehler sollten direkt an der Aufrufstelle
behandelt werden, wo der Kontext reichhaltiger ist.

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

Rauschen herausfiltern — melden Sie keine `NOT_FOUND`- oder `UNAUTHORIZED`-Fehler,
das sind keine Bugs.

## Anti-Pattern {#anti-patterns}

- **Generisches Abfangen von `Error`.** Verliert die typisierte Identität;
  prüfen Sie immer mit `instanceof TitanError`.
- **Jeden Fehler auf „Etwas ist schiefgelaufen“ abbilden.** Nutzer erhalten
  keine umsetzbaren Informationen; prüfen Sie `code` und verzweigen Sie entsprechend.
- **Retry bei `4xx`.** Hilft nicht; zehrt nur die Geduld des
  Nutzers auf.
- **Vollständige `TitanError`-Details clientseitig loggen.** Serverdetails
  können sensibel sein; loggen Sie `code` + `message`.
- **Benutzerdefinierte Fehlerklassen werfen, ohne sie zu registrieren.**
  Das Wire-Format bewahrt nur Klassen, die dem Empfänger bekannt sind;
  erweitern Sie für anwendungsspezifische Fehler `TitanError` und stellen Sie sicher, dass beide
  Seiten dieselbe Definition importieren.
- **Keine Fehler-UI für `useQuery`.** Nutzer sehen einen endlosen Spinner
  bei einem Backend-Ausfall; behandeln Sie immer `isError`.

## Best Practices {#best-practices}

- **Verzweigen Sie anhand von `code`, nicht anhand von `message`.** Meldungen sind
  menschenlesbar; Codes sind stabil.
- **Zeigen Sie feldspezifische Fehler neben Feldern an**; formularweite
  Fehler über dem Formular; vorübergehende/Hintergrundfehler in Toasts.
- **Binden Sie `sentryMiddleware` einmalig ein** für globale Meldungen; überlassen Sie
  den Aufrufstellen die UI-Darstellung.
- **Kombinieren Sie Retry mit einem Circuit Breaker.** Konfigurieren Sie den
  `RetryManager` mit `circuitBreaker`, damit Retries die Fehlerlast
  auf einem angeschlagenen Backend nicht verstärken.
- **Markieren Sie idempotente Aufrufe mit `idempotent: true`.** Das Standard-Fluent-Retry
  wiederholt mehrdeutige Fehler (`429`, `5xx`, `408`,
  Reset, Timeout) nur bei idempotenten Aufrufen — Mutationen bleiben sicher.
- **Berücksichtigen Sie `Retry-After`** bei `TOO_MANY_REQUESTS` — der Fluent-`RetryManager`
  liest den Header automatisch aus; tun Sie dies manuell, wenn Sie
  eine eigene Retry-Schleife schreiben.

## Siehe auch {#see-also}

- [Titan / Fehlerkatalog](../../titan/modules/errors-catalog.mdx) — vollständige serverseitige Fehlerreferenz
- [Browser-Client / Fluent-HTTP-Schnittstelle](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — Fluent-Retry & Circuit Breaking
- [Middleware / Keine Middleware](./middleware.md#not-middleware) — warum Retry/Cache/Circuit-Breaking keine Middleware sind
- [Auth / 401-Behandlung](./auth.md#auto-refresh-flow)
