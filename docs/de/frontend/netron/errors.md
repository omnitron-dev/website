---
sidebar_position: 9
id: "de/frontend/netron/errors"
slug: "/de/docs/frontend/netron/errors"
title: "Fehlerbehandlung"
description: "Typisierte Fehler bei der Übertragung, Retry-Klassifizierung, Wiederherstellungsmuster."
locale: "de"
canonicalId: "frontend/netron/errors"
canonicalSha256: "7b51dcb9d11dec28"
---

# Fehlerbehandlung {#error-handling}

Remote-Fehlerformen unterscheiden sich zwischen dem standardmäßigen Browser-`HttpClient` und binären bzw. Peer-Transporten:

- **Standard-`HttpClient`** (`createClient({ transport: 'http' })`, `NetronReactClient({ transport: 'http' })`, HTTP-`MultiBackendClient`) wirft bei Server-Ablehnungen einen einfachen `Error`, der dem `HttpRefusalError`-Interface entspricht (`{ status?, code?, details?, retryAfterMs? }`, **nur als Typ** exportiert, nicht als Runtime-Klasse), mit einem String-`code` (dem HTTP-Status-String wie `'404'` oder dem fachlichen `details.errorCode`). Timeouts und Fetch-Fehler werfen einen einfachen `Error` mit `code: 'TIMEOUT'` oder `code: 'NETWORK_ERROR'`.
- **Binärer `WebSocketClient`** und die Low-Level-Klassen **`HttpRemotePeer` / `HttpConnection`** rekonstruieren `TitanError`-Instanzen (mit numerischem `ErrorCode`) und lösen `NetworkError` / `TimeoutError` aus.

Verzweigen Sie anhand des HTTP-Status (`errorStatus(e)` aus `@omnitron-dev/netron-browser/middleware`) oder prüfen Sie `code`, anstatt bei HTTP-Clients von `instanceof TitanError` auszugehen.

## TitanError und `errorStatus` {#titanerror}

`TitanError` und `ErrorCode` stammen aus dem `/errors`-Subpath, nicht
aus dem Package-Root. Der Root exportiert die Transport-Level-Fehler
(`NetronError`, `ConnectionError`, `TimeoutError`, …), die von
`WebSocketClient` und `HttpRemotePeer` verwendet werden, während `/errors`
`TitanError`, `ErrorCode`, die `Errors`-Factory und `toTitanError` bereitstellt.

Die Verwendung von `errorStatus(e)` funktioniert identisch sowohl bei `HttpClient`
(`HttpRefusalError`) als auch bei `WebSocketClient` / `HttpRemotePeer` (`TitanError`):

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

Das vollständige `ErrorCode`-Enum bildet die HTTP-Statuscodes ab – siehe
[Titan / Fehlerkatalog](../../titan/modules/errors-catalog.mdx)
für die vollständige Referenz.

## HTTP-Fehlervertrag {#http-error-contract}

Node- und Browser-HTTP-Clients teilen sich den Decoder in `netron-protocol`
(`decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs`). Peer-,
Connection- und Per-Request-Hint-Pfade erhalten numerische Codes, dezimale Code-Strings
und gemeinsame symbolische Codes wie `FORBIDDEN`. Anwendungsspezifische Symbole bleiben
in `details.errorCode`; ihre numerische Kategorie ergibt sich aus dem HTTP-Status.
`TitanError.responseStatus` erfasst den tatsächlichen HTTP-Transportstatus getrennt
vom zugeordneten `httpStatus` (er wird in RPC-Wire-Envelopes weggelassen, damit ein
Rate-Limit-Code innerhalb einer HTTP-503-Payload sich nicht als Pre-Execution-429-Ablehnung
tarnen kann). Bei HTTP-`429`- und -`503`-Antworten parst `decodeHttpError`
`Retry-After` über `parseRetryAfterMs` und führt das längere Zeitfenster in
`details.retryAfter` zusammen; `retryDelayFloorMs(error)` berechnet die kombinierte
Millisekunden-Untergrenze (und gibt bei fehlerhaften oder negativen Werten `Infinity` zurück,
sodass Retry-Aufrufer niemals einen sofortigen Timer planen), und `TitanError.getRetryStrategy()`
lehnt Verzögerungen über `2_147_483_647` ms ab. `HttpClient` exportiert außerdem das
TypeScript-Interface `HttpRefusalError` (aus `@omnitron-dev/netron-browser` und `/client`),
das einfache `Error`-Ablehnungen einschließlich unkorrelierter HTTP-`429`/`503`-Gateway-Ablehnungen
(`{ success: false, error }` ohne `id`/`data`/`result`) mit optionalem
`retryAfterMs` abbildet, während gemischte RPC-Envelopes strikt mit
`InvalidResponseError` abgelehnt werden.
Fehlerhafte Codes fallen auf eine Fehlerkategorie zurück, niemals auf `NaN` oder einen Erfolgsstatus.
`X-Request-Id`, `X-Correlation-Id`, `X-Trace-Id` und `X-Span-Id` bleiben für die Diagnose
am Fehler verfügbar, einschließlich bei Authentifizierungs- und Rate-Limit-Fehlern.

Eine Berechtigungsablehnung bleibt 403; ein Ausfall der Autorität bleibt 503. Diese Unterscheidung
steuert sowohl die dem Operator angezeigte Meldung als auch die Entscheidung, die ein Agent treffen kann.
Wiederholen Sie keine abgelehnte Mutation und interpretieren Sie einen Timeout nicht als Beweis für einen Abbruch.
Die Request-Deadline schließt das Lesen des Bodys ein, nicht nur den Empfang der Header;
ein abgelaufener Request bricht keinen anderen Request auf derselben Verbindung ab.

## Transport-Level-Fehler {#transport-level-errors}

Fehler, die nicht aus dem `TitanError`-System des Servers stammen:

| Klasse | Wann | Behebbar? |
| ----- | ---- | :----------: |
| `NetworkError` | DNS-Fehler, Verbindung abgelehnt, Browser offline | ✓ (oft) |
| `TimeoutError` | Request hat `timeout` überschritten | ⚠ (manchmal) |
| `ConnectionError` | WS-Upgrade fehlgeschlagen; HTTP-Zertifikat ungültig | ✗ |
| `TransportError` | Allgemeiner Fehler auf Transportebene | ⚠ |

Diese werden zusammen mit den anderen Netron-Fehlerklassen
(`NetronError`, `ProtocolError`, `ServiceError`, `MethodNotFoundError`,
`InvalidArgumentsError`, `SerializationError`) aus dem Package-Root exportiert.

> Es gibt **keine** `CircuitOpenError`-Klasse. Wenn der Circuit Breaker des
> fluent HTTP-Interface geöffnet ist, wirft er einen `TitanError`
> mit `code: ErrorCode.SERVICE_UNAVAILABLE` (Nachricht
> `"Circuit breaker is open"`) – prüfen Sie den Code, nicht eine Klasse.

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
(`422`) ablehnt, enthält der Fehler feldspezifische Details unter `details.errors` (beachten Sie,
dass die integrierte Netron-`@Contract`-Eingabevalidierung ohne `ValidationMiddleware`
`400 INVALID_ARGUMENT` mit einer minimalen Meldung zurückgibt – siehe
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

Der Fehler erscheint genau wie clientseitige Fehler unter dem passenden `<Field>` –
kein spezieller UI-Pfad erforderlich.

## Retry-Klassifizierung {#retry-classification}

Der Retry-Mechanismus des fluent HTTP-Interface (`RetryOptions`, über
`.retry({ ... })`) liefert ein standardmäßiges `shouldRetry` mit, das Fehler
danach klassifiziert, ob der Request den Server nachweislich nie erreicht hat
oder ob ein *mehrdeutiger* Fehler vorliegt, bei dem er möglicherweise verarbeitet wurde.
Mehrdeutige Fehler werden **nur dann wiederholt, wenn Sie den Aufruf mit `idempotent: true`
markieren**, sodass eine Mutation niemals stillschweigend erneut ausgeführt wird:

| Fehler | Standardmäßig wiederholt? | Warum |
| ------- | :-----------------: | --- |
| Verbindung abgelehnt / DNS / nicht erreichbar | ✓ | Request hat den Server nachweislich nie erreicht |
| `429 TOO_MANY_REQUESTS` | nur bei `idempotent` | Ein Handler oder Post-Invocation-Hook kann `429` zurückgeben, nachdem ein Schreibvorgang bereits committet wurde; berücksichtigt `Retry-After` (`retryDelayFloorMs`) |
| Connection Reset / Timeout | nur bei `idempotent` | Mehrdeutig – wurde möglicherweise verarbeitet |
| `5xx` (Server) / `408` | nur bei `idempotent` | Mehrdeutig |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | nur bei `idempotent` | Mehrdeutig |
| Andere `4xx` (`400`/`403`/`404`/`409`/`422`) | ✗ | Deterministischer Client-Fehler – ändert sich nicht |
| `TypeError` / `ReferenceError` | ✗ | Programmierfehler |
| `401 UNAUTHORIZED` | speziell | Eine Auth-Error-Middleware aktualisiert das Token und ruft einmal erneut auf (getrennt vom Retry) |

Der Transport-`responseStatus` hat (sofern vorhanden) Vorrang vor decodierten Fehlercodes
bei der Klassifizierung von Retries, und jede `Retry-After`-Verzögerung, die `maxDelay`
oder `2_147_483_647` ms überschreitet, lehnt sofort ab, statt unbegrenzt zu warten.

Ein benutzerdefiniertes `shouldRetry` überschreibt die Prüfung vollständig – Sie haben die volle
Kontrolle über die Entscheidung (Signatur `(error, attempt) => boolean | Promise<boolean>`):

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

Der Circuit Breaker ist **keine** Middleware – er sitzt auf einem
`RetryManager` (dem fluent HTTP-Interface), der mit
`CircuitBreakerOptions` konfiguriert wird:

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

Der Breaker wird **vor jedem Versuch** geprüft: Solange er geöffnet ist,
schlagen Aufrufe sofort fehl (Fail Fast) – der `RetryManager` wirft einen `TitanError` mit
`code: ErrorCode.SERVICE_UNAVAILABLE` (Nachricht `"Circuit breaker
is open"`), ohne den Request auszuführen. Nach `cooldownTime`
läuft ein Test-Request (Probe); bei Erfolg schließt der Breaker. Es gibt keine
`CircuitOpenError`-Klasse – prüfen Sie auf den Code.

## UI-Muster für Fehler {#error-ui-patterns}

### Inline-Formularfehler (Mutationen) {#inline-form-errors-mutations}

`FormAlert` nimmt die Meldung als **Children** entgegen – es gibt kein
`error`-Prop. Dieser Unterschied ist wichtiger, als er aussieht: Die Komponente
rendert mit leeren Children, statt ausgehängt (unmounted) zu werden (sodass ein
bedingter Slot keinen Layout-Shift verursacht), und sie kündigt sich selbst mit
`role="alert"`, `aria-live="assertive"` und `aria-atomic="true"` an. Die Übergabe
des Fehlerobjekts an ein nicht existierendes Prop erzeugt daher einen Alert, den
ein Screenreader als leer vorliest – Stille dort, wo eigentlich der Fehler stehen sollte.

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

### Fehler auf Seitenebene (Query-Fehler) {#page-level-error-query-failure}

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
fehlerhaft); Cards auf Seitenebene für primäre Inhalte; Inline-Alerts
für Formularübermittlungen.

## Error Boundaries {#error-boundaries}

Für synchrone Render-Fehler (bei sauberem Data Fetching selten):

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

Die Boundary fängt nur Fehler zur **Render-Zeit** ab – asynchrone Fehler
laufen über den regulären `useQuery`-`error`-Flow.

## Globale Fehlerbehandlung {#global-error-handling}

`NetronClient` und `HttpClient` stellen keinen `.on('error', ...)`-Listener bereit
(und `WebSocketClient` / `NetronReactClient` emittieren `'error'` nur für
Socket-Verbindungsfehler ohne RPC-Kontext). Um RPC-Fehler global über alle Aufrufe
hinweg zu beobachten, registrieren Sie einen `MiddlewareStage.ERROR`-Handler (oder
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

Sparsam einsetzen – die meisten Fehler sollten direkt an der Aufrufstelle behandelt werden,
da dort mehr Kontext vorhanden ist.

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

Rauschen herausfiltern – melden Sie `NOT_FOUND` oder `UNAUTHORIZED` nicht,
das sind keine Bugs.

## Anti-Patterns {#anti-patterns}

- **Generisches Abfangen von `Error` ohne Prüfung von Status/Code.** Verwenden Sie `errorStatus(e)` (oder prüfen Sie `e instanceof TitanError` bei binären/Peer-Transporten und `(e as HttpRefusalError).status` bei `HttpClient`), damit 401/403/404/422/503 präzise weitergeleitet werden.
- **Jeden Fehler auf „Etwas ist schiefgelaufen“ abbilden.** Nutzer erhalten
  keine verwertbaren Informationen; prüfen Sie `code` und reagieren Sie entsprechend.
- **Retry bei `4xx`.** Hilft nicht; zehrt nur die Geduld der Nutzer auf.
- **Vollständige `TitanError`-Details clientseitig protokollieren.** Server-Details
  können sensibel sein; protokollieren Sie `code` + `message`.
- **Benutzerdefinierte Fehlerklassen werfen, ohne sie zu registrieren.**
  Das Wire-Format erhält nur Klassen, die der Empfänger kennt;
  erweitern Sie für anwendungsspezifische Fehler `TitanError` und stellen Sie sicher,
  dass beide Seiten dieselbe Definition importieren.
- **Keine Fehler-UI für `useQuery`.** Nutzer sehen bei einem Backend-Ausfall
  einen endlosen Spinner; behandeln Sie immer `isError`.

## Best Practices {#best-practices}

- **Nach `code` verzweigen, nicht nach `message`.** Meldungen sind
  für Menschen lesbar; Codes sind stabil.
- **Feldspezifische Fehler neben den Feldern anzeigen**; formularweite
  Fehler über dem Formular; vorübergehende/Hintergrundfehler in Toasts.
- **`sentryMiddleware` einmalig einbinden** für globales Reporting; die UI-Behandlung
  den Aufrufstellen überlassen.
- **Retry mit Circuit Breaker kombinieren.** Konfigurieren Sie den
  `RetryManager` mit `circuitBreaker`, damit Retries die Fehlerlast
  auf ein angeschlagenes Backend nicht weiter verstärken.
- **Idempotente Aufrufe mit `idempotent: true` markieren.** Der standardmäßige
  fluent Retry wiederholt mehrdeutige Fehler (`429`, `5xx`, `408`,
  Reset, Timeout) nur bei idempotenten Aufrufen – Mutationen bleiben sicher.
- **`Retry-After` bei `TOO_MANY_REQUESTS` beachten** – der fluent
  `RetryManager` liest es automatisch aus; tun Sie dies manuell, wenn Sie
  eine eigene Retry-Schleife schreiben.

## Siehe auch {#see-also}

- [Titan / Fehlerkatalog](../../titan/modules/errors-catalog.mdx) – vollständige serverseitige Fehlerreferenz
- [Browser-Client / Fluent HTTP-Interface](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) – fluent Retry & Circuit Breaking
- [Middleware / Keine Middleware](./middleware.md#not-middleware) – warum Retry/Cache/Circuit-Breaking keine Middleware sind
- [Auth / 401-Behandlung](./auth.md#auto-refresh-flow)
