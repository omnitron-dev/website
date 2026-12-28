---
sidebar_position: 3
id: "de/titan/validation/error-handling"
slug: "/de/docs/titan/validation/error-handling"
title: "Fehlerbehandlung bei der Validierung"
description: "Was Clients sehen, wenn die Validierung fehlschlägt – und wie Sie die Ausgabe anpassen."
locale: "de"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "48a521823c61380a"
---

# Fehlerbehandlung bei der Validierung {#validation-error-handling}

Wenn die Validierung fehlschlägt, wirft das Framework einen `ValidationError`. Der
Client erhält über das Netzwerk dieselbe Klasse mit derselben Payload.
Diese Seite beschreibt den Aufbau des Fehlers und wie Sie die
Client-seitige Darstellung anpassen können.

## Standard-Fehlerformat {#default-error-shape}

Der kanonische `ValidationError` (aus `@omnitron-dev/titan/errors`)
erbt von `TitanError` und trägt daher wie jeder andere Fehler `code` / `httpStatus` / `details`. Die Validierungsprobleme befinden sich in `details.errors`, und
die Position jedes Problems ist ein **mit Punkten getrennter `path`-String**:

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
> unterscheidet sich hiervon: Dort ist `code` der String `'VALIDATION_ERROR'` und
> `statusCode` ist `422`, und seine `toJSON()`-Methode gibt `{ code, message,
> errors }` aus. Beide stellen die Probleme über ein `errors`-Array bereit, nicht
> über `fields`.

Der Statuscode `422` folgt der REST-Konvention für „syntaktisch gültig, aber
semantisch fehlerhaft“. Für Anfragen, die überhaupt nicht geparst werden können (fehlerhaftes
msgpack, unbekannter Service), verwendet das Framework `400`.

## Auf der Client-Seite {#on-the-client-side}

```typescript
import { ValidationError } from '@omnitron-dev/titan/errors';

try {
  await users.create(input);
} catch (e) {
  if (e instanceof ValidationError) {
    for (const err of e.validationErrors) {       // also at e.details.errors
      console.log(`field=${err.path}: ${err.message}`);
    }
  }
}
```

Der Fehler bleibt über das Netzwerk hinweg erhalten – Netron serialisiert den
`TitanError` und rehydriert ihn wieder als dieselbe Klasse (die Hierarchie wird
über `@omnitron-dev/netron-protocol` geteilt), sodass `code`, `httpStatus`
und `details` unverändert erhalten bleiben.

:::caution{title="In-Process-Falle durch zwei Klassen"}
Wenn Sie Validierungsfehler **in-process** (außerhalb der Netron-Wire-Deserialisierung) abfangen, werfen `ValidationEngine`, `@Validate` und `@Contract` den
leichtgewichtigen `ValidationError` aus `@omnitron-dev/titan/validation` – **nicht**
die `TitanError`-Unterklasse aus `@omnitron-dev/titan/errors`. Die Prüfung
`e instanceof ValidationError` gegen die Klasse aus `/errors` gibt in-process `false`
zurück; importieren Sie den passenden `ValidationError` aus
`@omnitron-dev/titan/validation` oder prüfen Sie
`e?.code === 'VALIDATION_ERROR' || e?.code === ErrorCode.VALIDATION_ERROR`.
:::

## Strukturierte Feldfehler {#structured-field-errors}

Jeder Eintrag in `validationErrors` (gespiegelt unter `details.errors`):

| Feld       | Typ        | Bedeutung                                      |
| ---------- | ---------- | ---------------------------------------------- |
| `path`     | `string`   | Punktgetrennter Pfad zum fehlerhaften Feld (`'address.zip'`) |
| `message`  | `string`   | Menschenlesbare Meldung (von Zod oder Überschreibung) |
| `code`     | `string`   | Zod-Issue-Code (`invalid_format`, `too_small`) |
| `expected` | `unknown?` | Was erwartet wurde (sofern zutreffend)         |
| `received` | `unknown?` | Was empfangen wurde (sofern zutreffend)        |

`path` wird durch Verknüpfen des Zod-Issue-Pfads mit `.` erstellt – verschachtelte
Felder sehen daher beispielsweise wie `'address.zip'` aus. Frontend-Formulare können dies direkt verwenden:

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

Feldspezifische Meldungen über Zod:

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

## In Client-Formate übersetzen {#translating-to-client-formats}

Der kanonische `ValidationError` bietet Hilfsmethoden für gängige
Formate und feldspezifische Abfragen:

```typescript
const e = ...; // ValidationError instance

e.getSimpleFormat();
// { code: 'VALIDATION_ERROR', message, errors: ['Invalid email format', …] }

e.getDetailedFormat();
// { code: 'VALIDATION_ERROR', message, errors: [{ path, message, code, expected?, received? }, …] }

e.hasFieldError('email');   // boolean
e.getFieldErrors('email');  // [{ message, code }, …]
```

(`getSimpleFormat` / `getDetailedFormat` eignen sich außerdem direkt für die
Rückgabe in einem API-Response-Body.)

## Validierungs- vs. Domänenfehler {#validation-vs-domain-errors}

Zwei Fehlerkategorien werden leicht verwechselt:

- **`ValidationError`** — die Eingabe entspricht nicht dem Schema. Status
  422. Der Client sollte die Eingabe korrigieren.
- **Ein Konflikt- / Domänenfehler** — die Eingabe entspricht dem Schema, kann aber
  nicht angewendet werden (E-Mail bereits vergeben, Bestellung bereits versandt).
  Status 409, geworfen über `Errors.conflict(...)` (ein `TitanError` mit
  `ErrorCode.CONFLICT`) oder einen `DomainError`. Der Client sollte es mit
  einer anderen Eingabe erneut versuchen oder eine Domänenmeldung anzeigen.

Verwenden Sie die richtige Kategorie. Wenn Sie bei „E-Mail bereits vergeben“ einen `ValidationError` werfen, signalisieren Sie dem Client „Ihre E-Mail ist fehlerhaft formatiert“, was nicht stimmt.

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

- **`ValidationError` abfangen und als `Error` erneut werfen.** Entfernt
  die strukturierten Details; der Client sieht einen nichtssagenden 500-Fehler.
- **Im Methodenkörper manuell validieren.** Macht den
  Performance-Vorteil des vorkompilierten Validators zunichte und dupliziert das
  Schema. Verwenden Sie `@Validate` oder `@Contract`.
- **Validierungsfehler als Erfolgswerte zurückgeben.** Eine 200-Antwort
  mit einem `errors`-Array zwingt den Client dazu, sowohl den HTTP-Status
  als auch den Body zu prüfen. Werfen Sie den Fehler; überlassen Sie dem Framework die Fehlersignalisierung.

→ Zurück zur [Validierungsübersicht](./overview.md).

## Abgelehnte HTTP-Uploads {#rejected-http-uploads}

Der native Node-HTTP-Transport gibt ein korreliertes `413` zurück, bevor ein
Service aufgerufen wird, wenn entweder die deklarierte Länge oder der gestreamte Body
`maxRequestSize` überschreitet. Er verwirft die verbleibende Eingabe, ohne deren Chunks zwischenzuspeichern.
Das sofortige Schließen des Sockets nach dem Senden der Ablehnung kann einen noch
laufenden Upload abbrechen, wodurch ein Client `EPIPE` oder `ECONNRESET` anstelle des
HTTP-Ergebnisses sieht. Der Transport lässt daher sowohl die Response- als auch die Request-Richtung
abschließen, bevor ein angefordertes Schließen erfolgt.

Abgelehnte Uploads bleiben durch `requestTimeout` begrenzt; falls die reguläre
Anfrageausführung dieses Timeout explizit deaktiviert hat, begrenzt weiterhin der übliche
Standardwert von 30 Sekunden das Verwerfen eines abgelehnten Bodys. Ein Client, der den
Upload nie abschließt, kann diese abgelehnte Anfrage also nicht unbegrenzt offenhalten. Zulassungsgrenzen
und Service-Validierung bleiben voneinander unabhängig.
