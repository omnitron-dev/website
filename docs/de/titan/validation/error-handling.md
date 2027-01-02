---
sidebar_position: 3
id: "de/titan/validation/error-handling"
slug: "/de/docs/titan/validation/error-handling"
title: "Fehlerbehandlung bei der Validierung"
description: "Was Clients sehen, wenn eine Validierung fehlschlägt – und wie Sie die Fehlerausgabe gestalten."
locale: "de"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "a9fb770b00921c71"
---

# Fehlerbehandlung bei der Validierung {#validation-error-handling}

Validierungsfehler nehmen je nach ausgeführter Schicht eines von zwei Fehlerformaten an:

- **Die automatische Netron-RPC-`@Contract`-Eingabevalidierung (`validateMethodInput`)**
  wirft einen `TitanError` mit `code: ErrorCode.INVALID_ARGUMENT` (`400`),
  `message: 'Input validation failed'` und `details.fields`, die **nur** dann
  befüllt werden, wenn `NODE_ENV === 'development'` gilt (minimale Details in
  der Produktion verhindern die Offenlegung des Schemas).
- **`ValidationEngine` / `ValidationMiddleware` (die `@Validate` oder `@Contract` explizit umschließen)**
  werfen `ValidationError` (Status `422`) mit strukturierten Fehlern pro Feld.

Diese Seite behandelt beide Fehlerformate und zeigt, wie Sie clientseitige
Validierungsmeldungen anpassen können.

## Standard-Fehlerformat {#default-error-shape}

### Automatischer Netron-RPC-`@Contract`-Fehler (`400 INVALID_ARGUMENT`) {#automatic-netron-rpc-contract-failure-400-invalidargument}

Wenn der integrierte RPC-Dispatcher von Netron ein ungültiges `@Contract`-`input`-Argument
ablehnt, erhalten Clients einen `TitanError` (`400`) statt eines `ValidationError`
(`422`):

```typescript
{
  name:       'TitanError',
  code:       400,                       // ErrorCode.INVALID_ARGUMENT
  httpStatus: 400,
  message:    'Input validation failed',
  details: {
    message: 'Request data does not match expected format',
    // fields is a string[] of dotted field paths, included ONLY when NODE_ENV === 'development'
    fields:  ['email'],
  },
}
```

### `ValidationError` (`422`) aus `@omnitron-dev/titan/errors` und `ValidationMiddleware` {#validationerror-422-from-omnitron-dev-titan-errors-and-validationmiddleware}

Der kanonische `ValidationError` (aus `@omnitron-dev/titan/errors`)
erweitert `TitanError` und trägt daher wie jeder andere Fehler `code` / `httpStatus` / `details`.
Die Validierungsprobleme befinden sich in `details.errors`, und der Ort jedes Problems
ist ein **punktgetrennter `path`-String**:

```typescript
{
  name:       'ValidationError',
  code:       422,                       // ErrorCode.VALIDATION_ERROR
  httpStatus: 422,
  message:    'Validation failed',
  details: {
    errors: [
      { path: 'email', message: 'Invalid email address', code: 'invalid_format' },
      { path: 'age',   message: 'Too small: expected number to be >=13', code: 'too_small' },
    ],
  },
  timestamp:  1747339200000,
}
```

> Der leichtgewichtige `ValidationError` aus
> `@omnitron-dev/titan/validation` (verwendet von `ValidationEngine`)
> weicht davon ab: Dort ist `code` der String `'VALIDATION_ERROR'`,
> `statusCode` ist `422` und `toJSON()` gibt `{ code, message, errors }` aus.
> Beide stellen die Probleme über ein `errors`-Array bereit, nicht über
> `fields`.

Der Statuscode `422` folgt der REST-Konvention für „syntaktisch gültig, aber
semantisch falsch“. Für Anfragen, die überhaupt nicht geparst werden können
(fehlerhaftes msgpack, unbekannter Service), verwendet das Framework `400`.

## Auf der Client-Seite {#on-the-client-side}

Prüfen Sie sowohl auf `ValidationError` (`422`, wenn Ihr Service einen kanonischen
`ValidationError` wirft oder mit `ValidationMiddleware` umschließt) als auch auf
`ErrorCode.INVALID_ARGUMENT` (`400`, wenn die automatische `@Contract`-Eingabeprüfung
von Netron einen Aufruf ablehnt):

```typescript
import { ErrorCode, TitanError, ValidationError } from '@omnitron-dev/titan/errors';

try {
  await users.create(input);
} catch (e) {
  if (e instanceof ValidationError) {
    for (const err of e.validationErrors) {       // also at e.details.errors
      console.log(`field=${err.path}: ${err.message}`);
    }
  } else if (e instanceof TitanError && e.code === ErrorCode.INVALID_ARGUMENT) {
    console.log('Invalid RPC input:', e.message);
  }
}
```

Wenn ein Service den kanonischen `ValidationError` aus
`@omnitron-dev/titan/errors` (oder einen `TitanError` aus der automatischen
`@Contract`-Prüfung von Netron) wirft, serialisiert Netron den `TitanError`,
rehydriert ihn auf binären Peers (und bildet ihn bei HTTP auf HTTP-Status + JSON-Body ab),
wobei `code`, `httpStatus` und `details` erhalten bleiben.

:::caution{title="In-Process-Falle durch zwei Fehlerklassen"}
Wenn Sie Validierungsfehler **in-process** aus `ValidationEngine` oder
`ValidationMiddleware` (die `@Validate` / `@Contract` umschließen) abfangen,
ist das geworfene Objekt der leichtgewichtige `ValidationError` aus `@omnitron-dev/titan/validation` –
**nicht** die `TitanError`-Unterklasse aus `@omnitron-dev/titan/errors`.
Ein Test `e instanceof ValidationError` gegen die Klasse aus `/errors` liefert
in-process `false`; importieren Sie den passenden `ValidationError` aus
`@omnitron-dev/titan/validation` oder prüfen Sie
`e?.code === 'VALIDATION_ERROR' || e?.code === ErrorCode.VALIDATION_ERROR`.
:::

## Strukturierte Feldfehler {#structured-field-errors}

Jeder Eintrag in `validationErrors` (gespiegelt unter `details.errors`):

| Feld       | Typ        | Bedeutung                                                   |
| ---------- | ---------- | ----------------------------------------------------------- |
| `path`     | `string`   | Punktgetrennter Pfad zum fehlerhaften Feld (`'address.zip'`) |
| `message`  | `string`   | Menschenlesbare Meldung (von Zod oder überschrieben)        |
| `code`     | `string`   | Zod-Problemcode (`invalid_format`, `too_small`)             |
| `expected` | `unknown?` | Was erwartet wurde (falls zutreffend)                       |
| `received` | `unknown?` | Was empfangen wurde (falls zutreffend)                      |

`path` wird gebildet, indem der Zod-Problempfad mit `.` verbunden wird – verschachtelte
Felder sehen also z. B. wie `'address.zip'` aus. Frontend-Formulare können diesen Wert direkt verwenden:

```typescript
catch (e) {
  if (e instanceof ValidationError) {
    e.validationErrors.forEach((err) => {
      form.setFieldError(err.path, err.message);
    });
  }
}
```

## Meldungen anpassen {#customising-messages}

Meldungen pro Feld über Zod:

```typescript
const Schema = z.object({
  email: z.string().email({ message: 'Please enter a valid email address.' }),
  age:   z.number().int().min(13, { message: 'You must be 13 or older.' }),
});
```

Oder global über eine benutzerdefinierte Error-Map:

```typescript
import { z } from '@omnitron-dev/titan/validation';

// zod 4: the map takes ONE argument. A second parameter makes the function
// unassignable to `$ZodErrorMap`, and there is no `ctx.defaultError` — return
// `undefined` to fall through to zod's own message.
z.setErrorMap((issue) => {
  if (issue.code === 'invalid_format' && issue.format === 'email') {
    return { message: 'Bad email.' };
  }
  return undefined;
});
```

## In Client-Formate umwandeln {#translating-to-client-formats}

Der kanonische `ValidationError` bietet Hilfsmethoden für gängige
Formate und Abfragen pro Feld:

```typescript
const e = ...; // ValidationError instance

e.getSimpleFormat();
// { code: 'VALIDATION_ERROR', message, errors: ['Invalid email format', …] }

e.getDetailedFormat();
// { code: 'VALIDATION_ERROR', message, errors: [{ path, message, code, expected?, received? }, …] }

e.hasFieldError('email');   // boolean
e.getFieldErrors('email');  // [{ message, code }, …]
```

(`getSimpleFormat` / `getDetailedFormat` eignen sich auch direkt für den Body einer API-Antwort.)

## Validierungs- vs. Domänenfehler {#validation-vs-domain-errors}

Zwei Fehlerkategorien werden leicht miteinander verwechselt:

- **`ValidationError`** — die Eingabe entspricht nicht dem Schema. Status
  422. Der Client sollte die Eingabe korrigieren.
- **Ein Konflikt- / Domänenfehler** — die Eingabe entspricht zwar dem Schema,
  kann aber nicht angewendet werden (E-Mail bereits vergeben, Bestellung bereits versandt).
  Status 409, geworfen über `Errors.conflict(...)` (ein `TitanError` mit
  `ErrorCode.CONFLICT`) oder ein `DomainError`. Der Client sollte es mit einer
  anderen Eingabe erneut versuchen oder eine fachliche Meldung anzeigen.

Verwenden Sie den richtigen Fehlertyp. Wenn Sie bei „E-Mail bereits vergeben“
einen `ValidationError` werfen, signalisieren Sie dem Client „Ihre E-Mail-Adresse
ist ungültig formatiert“, was falsch ist.

```typescript
@Public()
@Validate({ input: CreateUserSchema })
async create(input: z.infer<typeof CreateUserSchema>) {
  const existing = await this.repo.findByEmail(input.email);
  if (existing) throw Errors.conflict('email already registered', { email: input.email });
  // … create user
}
```

## Anti-Patterns {#anti-patterns}

- **`ValidationError` abfangen und als `Error` erneut werfen.** Dadurch gehen
  die strukturierten Details verloren; der Client sieht nur einen nichtssagenden 500-Fehler.
- **Manuelle Validierung im Methodenkörper.** Macht den Performance-Vorteil
  des vorkompilierten Validators zunichte und dupliziert das Schema. Nutzen Sie `@Validate` oder `@Contract`.
- **Validierungsfehler als Erfolgswerte zurückgeben.** Eine 200-Antwort mit einem
  `errors`-Array zwingt den Client dazu, sowohl den HTTP-Status als auch den Body
  zu prüfen. Werfen Sie den Fehler und überlassen Sie es dem Framework, den Fehlschlag zu signalisieren.

→ Zurück zur [Validierungsübersicht](./overview.md).

## Abgelehnte HTTP-Uploads {#rejected-http-uploads}

Der native Node-HTTP-Transport gibt vor dem Aufruf eines Services ein korreliertes
`413` zurück, wenn entweder die deklarierte Länge oder der gestreamte Body
`maxRequestSize` überschreitet. Er verwirft die verbleibende Eingabe, ohne ihre
Chunks zu behalten. Ein sofortiges Schließen des Sockets nach dem Senden der
Ablehnung kann einen noch laufenden Upload zurücksetzen, wodurch ein Client
`EPIPE` oder `ECONNRESET` statt des HTTP-Ergebnisses sieht. Der Transport lässt
daher sowohl die Antwort- als auch die Anfragerichtung zu Ende laufen, bevor ein
angefordertes Schließen erfolgt.

Abgelehnte Uploads bleiben weiterhin durch `requestTimeout` begrenzt; wenn die
reguläre Anfrageausführung dieses Timeout explizit deaktiviert hat, begrenzt
dennoch der normale Standardwert von 30 Sekunden das Verwerfen eines abgelehnten
Bodys. Ein Client, der den Upload nie abschließt, kann diese abgelehnte Anfrage
nicht unbegrenzt am Leben halten. Zulassungsgrenzen und Service-Validierung
bleiben voneinander unabhängig.
