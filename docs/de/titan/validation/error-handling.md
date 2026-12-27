---
sidebar_position: 3
id: "de/titan/validation/error-handling"
slug: "/de/docs/titan/validation/error-handling"
title: "Fehlerbehandlung bei der Validierung"
description: "Was Clients bei fehlgeschlagener Validierung sehen – und wie Sie die Ausgabe gestalten können."
locale: "de"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "5739b2e9c6766fe3"
---

# Fehlerbehandlung bei der Validierung {#validation-error-handling}

Wenn die Validierung fehlschlägt, wirft das Framework einen `ValidationError`. Der
Client erhält dieselbe Klasse mit derselben Payload über das Netzwerk.
Auf dieser Seite erfahren Sie, was im Fehler enthalten ist und wie Sie die
Ausgabe für Clients anpassen können.

## Standardmäßige Fehlerstruktur {#default-error-shape}

Der kanonische `ValidationError` (aus `@omnitron-dev/titan/errors`)
erbt von `TitanError` und enthält daher wie jeder andere Fehler `code` / `httpStatus` / `details`. Die Validierungsprobleme befinden sich in `details.errors`, und
der Ort jedes Problems ist ein **mit Punkten getrennter String `path`**:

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
> unterscheidet sich hier: Dort ist `code` der String `'VALIDATION_ERROR'`,
> `statusCode` ist `422`, und `toJSON()` gibt `{ code, message, errors }`
> aus. Beide stellen die Probleme über ein `errors`-Array bereit, nicht über
> `fields`.

Der Statuscode `422` folgt der REST-Konvention für „syntaktisch gültig, aber
semantisch falsch“. Für Anfragen, die sich überhaupt nicht parsen lassen (fehlerhaftes
`msgpack`, unbekannter Service), verwendet das Framework `400`.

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
`TitanError` und rehydriert ihn als dieselbe Klasse (die Hierarchie wird
über `@omnitron-dev/netron-protocol` geteilt), sodass `code`, `httpStatus`
und `details` vollständig erhalten bleiben.

## Strukturierte Feldfehler {#structured-field-errors}

Jeder Eintrag in `validationErrors` (gespiegelt unter `details.errors`):

| Feld       | Typ        | Bedeutung                                                        |
| ---------- | ---------- | ---------------------------------------------------------------- |
| `path`     | `string`   | Mit Punkten getrennter Pfad zum fehlerhaften Feld (`'address.zip'`) |
| `message`  | `string`   | Menschenlesbare Meldung (von Zod oder Überschreibung)            |
| `code`     | `string`   | Zod-Problemcode (`invalid_format`, `too_small`)                  |
| `expected` | `unknown?` | Was erwartet wurde (falls zutreffend)                            |
| `received` | `unknown?` | Was empfangen wurde (falls zutreffend)                           |

`path` wird erstellt, indem der Zod-Problempfad mit `.` zusammengefügt wird – verschachtelte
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

Oder global über eine benutzerdefinierte Error Map:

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

(`getSimpleFormat` / `getDetailedFormat` eignen sich auch direkt für den
API-Response-Body.)

## Validierungs- vs. Domänenfehler {#validation-vs-domain-errors}

Zwei Fehlerkategorien lassen sich leicht verwechseln:

- **`ValidationError`** – Die Eingabe entspricht nicht dem Schema. Status
  422. Der Client sollte die Eingabe korrigieren.
- **Ein Konflikt- / Domänenfehler** – Die Eingabe entspricht zwar dem Schema, kann aber
  nicht angewendet werden (E-Mail bereits vergeben, Bestellung bereits versandt).
  Status 409, geworfen über `Errors.conflict(...)` (ein `TitanError` mit
  `ErrorCode.CONFLICT`) oder einen `DomainError`. Der Client sollte es mit
  einer anderen Eingabe erneut versuchen oder eine Domänenmeldung anzeigen.

Verwenden Sie die jeweils passende Kategorie. Einen `ValidationError` für „E-Mail bereits
vergeben“ zu werfen, signalisiert dem Client „Ihre E-Mail ist syntaktisch ungültig“, was falsch ist.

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

- **`ValidationError` abfangen und erneut als `Error` werfen.** Dadurch gehen
  die strukturierten Details verloren; der Client sieht einen undurchsichtigen 500-Fehler.
- **Manuell im Methodenrumpf validieren.** Macht den
  Performance-Vorteil des vorkompilierten Validators zunichte und dupliziert das
  Schema. Verwenden Sie `@Validate` oder `@Contract`.
- **Validierungsfehler als Erfolgswerte zurückgeben.** Eine 200-Antwort
  mit einem `errors`-Array zwingt den Client dazu, sowohl den HTTP-Status
  als auch den Body zu prüfen. Werfen Sie den Fehler; überlassen Sie es dem Framework, den Fehlschlag zu signalisieren.

→ Zurück zur [Validierungsübersicht](./overview.md).

## Abgelehnte HTTP-Uploads {#rejected-http-uploads}

Der native Node-HTTP-Transport gibt ein korreliertes `413` zurück, bevor ein
Service aufgerufen wird, wenn entweder die deklarierte Länge oder der gestreamte Body
`maxRequestSize` überschreitet. Er verwirft die verbleibenden Eingabedaten, ohne deren Chunks zu speichern.
Das sofortige Schließen des Sockets nach dem Senden der Ablehnung kann einen noch laufenden
Upload zurücksetzen, sodass ein Client `EPIPE` oder `ECONNRESET` statt des
HTTP-Ergebnisses erhält. Der Transport lässt daher sowohl die Response- als auch die Request-Richtung
abschließen, bevor eine angeforderte Schließung erfolgt.

Abgelehnte Uploads bleiben durch `requestTimeout` begrenzt; falls die reguläre Request-Ausführung
dieses Timeout explizit deaktiviert hat, begrenzt weiterhin der normale Standardwert von 30 Sekunden
das Verwerfen eines abgelehnten Bodys. Ein Client, der den Upload nie abschließt,
kann diese abgelehnte Anfrage also nicht unbegrenzt offenhalten. Zulassungsgrenzen
und Service-Validierung bleiben voneinander unabhängig.
