---
sidebar_position: 9
id: "de/frontend/netron/errors"
slug: "/de/docs/frontend/netron/errors"
title: "Fehlerbehandlung"
description: "Typisierte Fehler über die Leitung, Retry-Klassifizierung und Wiederherstellungsmuster."
locale: "de"
canonicalId: "frontend/netron/errors"
canonicalSha256: "7906363a7db07ca6"
---

# Fehlerbehandlung {#error-handling}

Die Fehlerstrukturen aus der Ferne unterscheiden sich zwischen dem standardmäßigen Browser-`HttpClient` und binären bzw. Peer-Transporten:

- **Standard-`HttpClient`** (`createClient({ transport: 'http' })`, `NetronReactClient({ transport: 'http' })`, HTTP-`MultiBackendClient`) wirft bei Server-Ablehnungen ein einfaches `Error`, das dem Interface `HttpRefusalError` entspricht (`{ status?, code?, details?, retryAfterMs? }`, exportiert **nur als Typ**, nicht als Runtime-Klasse), mit einem String-`code` (dem HTTP-Status-String wie `'404'` oder dem fachlichen `details.errorCode`). Timeouts und Fetch-Fehler werfen ein einfaches `Error` mit `code: 'TIMEOUT'` oder `code: 'NETWORK_ERROR'`.
- **Binärer `WebSocketClient`** sowie die Low-Level-Klassen **`HttpRemotePeer` / `HttpConnection`** rekonstruieren `TitanError`-Instanzen (mit numerischem `ErrorCode`) und lösen `NetworkError` / `TimeoutError` aus.

Verzweigen Sie anhand des HTTP-Status (`errorStatus(e)` aus `@omnitron-dev/netron-browser/middleware`) oder prüfen Sie `code`, anstatt bei HTTP-Clients von `instanceof TitanError` auszugehen.

## TitanError und `errorStatus` {#titanerror}

`TitanError` und `ErrorCode` stammen aus dem Subpath `/errors`, nicht
aus dem Paket-Root. Der Root exportiert die Transportfehler
(`NetronError`, `ConnectionError`, `TimeoutError`, …), die von
`WebSocketClient` und `HttpRemotePeer` verwendet werden, während `/errors`
`TitanError`, `ErrorCode`, die `Errors`-Factory und `toTitanError` bereitstellt.

Die Verwendung von `errorStatus(e)` funktioniert identisch über sowohl `HttpClient`
(`HttpRefusalError`) als auch `WebSocketClient` / `HttpRemotePeer` (`TitanError`):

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

Das vollständige `ErrorCode`-Enum spiegelt die HTTP-Statuscodes wider — siehe
[Titan / Fehlerkatalog](../../titan/modules/errors-catalog.mdx)
für die komplette Referenz.

## HTTP-Fehlervertrag {#http-error-contract}

Node- und Browser-HTTP-Clients teilen sich den Decoder in `netron-protocol`
(`decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs`). Peer-,
Verbindungs- und Per-Request-Hint-Pfade bewahren numerische Codes, dezimale Code-Strings
und gemeinsam genutzte symbolische Codes wie `FORBIDDEN`. Anwendungsspezifische Symbole bleiben
in `details.errorCode`; ihre numerische Kategorie ergibt sich aus dem HTTP-Status.
`TitanError.responseStatus` erfasst den tatsächlichen HTTP-Transportstatus getrennt
vom zugeordneten `httpStatus` (er wird in RPC-Wire-Envelopes weggelassen, sodass sich ein
Rate-Limit-Code in einer HTTP-503-Payload nicht als 429-Ablehnung vor der Ausführung tarnen kann). Bei HTTP-`429`- und `503`-Antworten parst `decodeHttpError`
`Retry-After` über `parseRetryAfterMs` und übernimmt das längere Zeitfenster in
`details.retryAfter`; `retryDelayFloorMs(error)` berechnet die kombinierte Millisekunden-Untergrenze
(und gibt bei fehlerhaften oder negativen Werten `Infinity` zurück, damit Retry-Aufrufer niemals
einen sofortigen Timer planen), und `TitanError.getRetryStrategy()` lehnt Verzögerungen
über `2_147_483_647` ms ab. `HttpClient` exportiert zudem das TypeScript-Interface `HttpRefusalError` (aus
`@omnitron-dev/netron-browser` und `/client`), das einfache `Error`-Ablehnungen
einschließlich nicht korrelierter HTTP-`429`/`503`-Gateway-Ablehnungen
(`{ success: false, error }` ohne `id`/`data`/`result`) mit optionalem
`retryAfterMs` repräsentiert und gleichzeitig gemischte RPC-Envelopes strikt mit
`InvalidResponseError` zurückweist.
Fehlerhafte Codes fallen auf eine Fehlerkategorie zurück, niemals auf `NaN` oder einen Erfolgsstatus.
`X-Request-Id`, `X-Correlation-Id`, `X-Trace-Id` und `X-Span-Id` bleiben für die Diagnose
auf dem Fehler verfügbar, einschließlich bei Authentifizierungs- und Rate-Limit-Fehlern.

Eine Berechtigungsablehnung bleibt 403; ein Ausfall der Autoritätsinstanz bleibt 503. Diese Unterscheidung
steuert sowohl die dem Operator angezeigte Meldung als auch die Entscheidung, die ein Agent treffen kann.
Wiederholen Sie eine abgelehnte Mutation nicht und interpretieren Sie ein Timeout nicht als Beleg für einen Abbruch.
Die Request-Deadline umfasst das Lesen des Bodys, nicht nur den Empfang der Header;
ein abgelaufener Request bricht keinen anderen Request auf derselben Verbindung ab.

## Fehler auf Transportebene {#transport-level-errors}

Fehler, die nicht aus dem `TitanError`-System des Servers stammen:

| Klasse | Wann | Behebbar? |
| ------ | ---- | :-------: |
| `NetworkError` | DNS-Fehler, Verbindung abgelehnt, Browser offline | ✓ (oft) |
| `TimeoutError` | Request hat `timeout` überschritten | ⚠ (manchmal) |
| `ConnectionError` | WS-Upgrade fehlgeschlagen; HTTP-Zertifikat ungültig | ✗ |
| `TransportError` | Allgemeiner Fehler der Transportschicht | ⚠ |

Diese werden aus dem Paket-Root zusammen mit den anderen
Netron-Fehlerklassen exportiert (`NetronError`, `ProtocolError`,
`ServiceError`, `MethodNotFoundError`, `InvalidArgumentsError`,
`SerializationError`).

> Es gibt **keine** Klasse `CircuitOpenError`. Wenn der Circuit Breaker
> der Fluent-HTTP-Schnittstelle geöffnet ist, wirft er einen `TitanError`
> mit `code: ErrorCode.SERVICE_UNAVAILABLE` (Nachricht
> `"Circuit breaker is open"`) — prüfen Sie den Code, nicht eine Klasse.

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

## Fehler in `useQuery` / `useMutation` {#errors-in-usequery--usemutation}

Fehler landen in `error`:

```tsx
const { data, error, isError } = users.getUser.useQuery([id]);

if (isError) {
  if (errorStatus(error) === ErrorCode.NOT_FOUND) {
    return <NotFoundCard />;
  }
  return <ErrorCard error={error} onRetry={() => refetch()} />;
}
```

Für Mutationen:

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

## Serverseitige Validierungsfehler {#server-side-validation-errors}

Wenn ein in `ValidationMiddleware` gekapselter Service mit `ValidationError`
(`422`) ablehnt, enthält der Fehler feldspezifische Details unter `details.errors` (beachten Sie, dass
die integrierte Netron-`@Contract`-Eingabevalidierung ohne `ValidationMiddleware`
`400 INVALID_ARGUMENT` mit einer minimalen Meldung zurückgibt — siehe
[Titan / Validierung](../../titan/validation/overview.md)):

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

Der Fehler erscheint genau wie clientseitige Fehler unter dem passenden `<Field>` —
kein spezieller UI-Pfad erforderlich.

## Retry-Klassifizierung {#retry-classification}

Das Retry der Fluent-HTTP-Schnittstelle (`RetryOptions`, über
`.retry({ ... })`) liefert standardmäßig `shouldRetry` mit, das Fehler danach
klassifiziert, ob der Request nachweislich nie den Server erreicht hat
oder ob ein *mehrdeutiger* Fehler vorliegt, bei dem er möglicherweise verarbeitet wurde.
Mehrdeutige Fehler werden **nur dann wiederholt, wenn Sie den Aufruf mit
`idempotent: true` kennzeichnen**, sodass eine Mutation niemals stillschweigend
erneut ausgeführt wird:

| Fehler | Standardmäßig wiederholt? | Warum |
| ------ | :-----------------------: | ----- |
| Verbindung abgelehnt / DNS / nicht erreichbar | ✓ | Request hat den Server nachweislich nie erreicht |
| `429 TOO_MANY_REQUESTS` | nur wenn `idempotent` | Ein Handler oder Post-Invocation-Hook kann `429` nach dem Commit eines Schreibvorgangs zurückgeben; berücksichtigt `Retry-After` (`retryDelayFloorMs`) |
| Verbindungsabbruch / Timeout | nur wenn `idempotent` | Mehrdeutig — wurde möglicherweise verarbeitet |
| `5xx` (Server) / `408` | nur wenn `idempotent` | Mehrdeutig |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | nur wenn `idempotent` | Mehrdeutig |
| Andere `4xx` (`400`/`403`/`404`/`409`/`422`) | ✗ | Deterministischer Client-Fehler — ändert sich nicht |
| `TypeError` / `ReferenceError` | ✗ | Programmierfehler |
| `401 UNAUTHORIZED` | speziell | Eine Auth-Error-Middleware aktualisiert das Token und ruft einmal erneut auf (getrennt vom Retry) |

Der Transport-`responseStatus` (sofern vorhanden) hat bei der Retry-Klassifizierung Vorrang
vor decodierten Fehlercodes, und jede `Retry-After`-Verzögerung, die `maxDelay`
oder `2_147_483_647` ms überschreitet, lehnt sofort ab, statt unbegrenzt zu warten.

Ein benutzerdefiniertes `shouldRetry` überschreibt die Prüfung vollständig — Sie übernehmen die
Entscheidung (Signatur `(error, attempt) => boolean | Promise<boolean>`):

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
  .findById(id);
```

## Integration des Circuit Breakers {#circuit-breaker-integration}

Der Circuit Breaker ist **keine** Middleware — er sitzt auf einem
`RetryManager` (der Fluent-HTTP-Schnittstelle), konfiguriert mit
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
await users.retry({ attempts: 3 }).findById(id);
```

Der Breaker wird **vor Beginn von `execute()`** geprüft (laufende
Retries prüfen `circuitRevision`, um zu erkennen, ob ein anderer Aufruf den
Breaker ausgelöst hat): Solange er geöffnet ist, schlagen Aufrufe schnell fehl — der
`RetryManager` wirft einen `TitanError` mit
`code: ErrorCode.SERVICE_UNAVAILABLE` (Nachricht `"Circuit breaker
is open"`), ohne den Request zu versuchen. Nach Ablauf von `cooldownTime`
wechselt der Breaker in `half-open` und schließt nach
`successThreshold` aufeinanderfolgenden erfolgreichen Testaufrufen (Standard `3`).
Es gibt keine Klasse `CircuitOpenError` — prüfen Sie auf den Code.

## UI-Muster für Fehler {#error-ui-patterns}

### Inline-Formularfehler (Mutationen) {#inline-formularfehler}

Moment — falscher Anchor! Lassen Sie mich `{#inline-form-errors-mutations}` exakt beibehalten.

### Inline-Formularfehler (Mutationen) {#inline-form-errors-mutations}

`FormAlert` nimmt die Meldung als **children** entgegen — es gibt kein
`error`-Prop. Dieser Unterschied ist wichtiger, als er aussieht: Die
Komponente rendert mit leeren Children, statt ausgehängt zu werden (so verursacht ein
bedingter Slot keinen Layout Shift), und sie kündigt sich mit
`role="alert"`, `aria-live="assertive"` und `aria-atomic="true"` an.
Das Übergeben des Fehlerobjekts an ein nicht existierendes Prop erzeugt daher einen Alert,
den ein Screenreader als leer vorliest — Stille genau dort, wo der Fehler stehen sollte.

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

### Toast (Hintergrundfehler) {#toast-background-failure}

```tsx
const save = useMutation({
  onError: (error) => {
    toast.error(`Save failed: ${error instanceof Error ? error.message : 'unknown'}`);
  },
});
```

Toasts für **Hintergrundereignisse** (Autosave fehlgeschlagen, Webhook
mit Fehler); seitenweite Karten für primäre Inhalte; Inline-Alerts
für Formularübermittlungen.

## Error Boundaries {#error-boundaries}

Für synchrone Render-Fehler (selten bei sauberem Datenabruf):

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

Die Boundary fängt nur **Render-Time-Fehler** ab — asynchrone Fehlschläge
durchlaufen den regulären `useQuery`-`error`-Fluss.

## Globale Fehlerbehandlung {#global-error-handling}

`NetronClient` und `HttpClient` stellen keinen `.on('error', ...)`-Listener bereit
(und `WebSocketClient` / `NetronReactClient` emittieren `'error'` nur für Socket-Verbindungsfehler
ohne RPC-Kontext). Um RPC-Fehlschläge global über alle Aufrufe hinweg zu beobachten,
registrieren Sie einen `MiddlewareStage.ERROR`-Handler (oder
`createAuthErrorMiddleware` für die Behandlung von 401/403/429):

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

Setzen Sie dies sparsam ein — die meisten Fehler sollten direkt an der Aufrufstelle
behandelt werden, wo mehr Kontext vorhanden ist.

## Meldungen an Sentry {#reporting-to-sentry}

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

Filtern Sie Rauschen heraus — melden Sie `NOT_FOUND` oder `UNAUTHORIZED` nicht,
das sind keine Bugs.

## Anti-Patterns {#anti-patterns}

- **Generisches Abfangen von `Error` ohne Prüfung von Status/Code.** Verwenden Sie `errorStatus(e)` (oder prüfen Sie `e instanceof TitanError` bei binären/Peer-Transporten und `(e as HttpRefusalError).status` beim `HttpClient`), damit 401/403/404/422/503 präzise weitergeleitet werden.
- **Jeden Fehler auf „Etwas ist schiefgelaufen“ abbilden.** Nutzer erhalten
  keine verwertbaren Informationen; prüfen Sie `code` und verzweigen Sie entsprechend.
- **Retry bei `4xx`.** Hilft nicht und kostet den Nutzer jede
  Geduld.
- **Vollständige `TitanError`-Details clientseitig protokollieren.** Server-Details
  können sensibel sein; protokollieren Sie `code` + `message`.
- **Eigene Fehlerklassen werfen, ohne sie zu registrieren.**
  Das Wire-Format erhält nur Klassen, die der Empfänger kennt;
  erweitern Sie für anwendungsspezifische Fehler `TitanError` und stellen Sie sicher,
  dass beide Seiten dieselbe Definition importieren.
- **Keine Fehler-UI für `useQuery`.** Nutzer sehen bei einem Backend-Ausfall
  einen endlosen Spinner; behandeln Sie immer `isError`.

## Best Practices {#best-practices}

- **Nach `code` verzweigen, nicht nach `message`.** Meldungen sind
  für Menschen gedacht; Codes sind stabil.
- **Feldfehler direkt neben den Feldern anzeigen**; Formularfehler
  oberhalb des Formulars; transiente/Hintergrundfehler in Toasts.
- **`sentryMiddleware` einmalig verdrahten** für globales Reporting; überlassen Sie
  die UI-Behandlung den Aufrufstellen.
- **Retry mit Circuit Breaker kombinieren.** Konfigurieren Sie den
  `RetryManager` mit `circuitBreaker`, damit Retries die Fehlerlast
  auf ein angeschlagenes Backend nicht verstärken.
- **Idempotente Aufrufe mit `idempotent: true` kennzeichnen.** Das standardmäßige
  Fluent-Retry wiederholt mehrdeutige Fehler (`429`, `5xx`, `408`,
  Reset, Timeout) nur bei idempotenten Aufrufen — Mutationen bleiben sicher.
- **`Retry-After` beachten** bei `TOO_MANY_REQUESTS` — der Fluent-`RetryManager`
  liest es automatisch aus; setzen Sie es manuell um, wenn Sie
  eine eigene Retry-Schleife schreiben.

## Siehe auch {#see-also}

- [Titan / Fehlerkatalog](../../titan/modules/errors-catalog.mdx) — vollständige serverseitige Fehlerreferenz
- [Browser-Client / Fluent-HTTP-Schnittstelle](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — Fluent-Retry & Circuit Breaking
- [Middleware / Keine Middleware](./middleware.md#not-middleware) — warum Retry/Cache/Circuit-Breaking keine Middleware sind
- [Auth / 401-Behandlung](./auth.md#auto-refresh-flow)
