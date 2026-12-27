---
sidebar_position: 1
id: "de/titan/validation/overview"
slug: "/de/docs/titan/validation/overview"
title: "Validierung"
description: "Schemagetriebene Eingabevalidierung an der Service-Grenze."
locale: "de"
canonicalId: "titan/validation/overview"
canonicalSha256: "ce52c913af4b15cd"
---

# Validierung {#validation}

Die Aufgabe eines Services besteht darin, seinen Eingaben vertrauen zu können. Dafür muss das Framework wissen, welche *Struktur* die Eingaben haben sollen. Das Validierungssystem von Titan verwendet Zod-Schemas an der Service-Grenze — deklarativ, schnell und typsicher.

## Was Titan validiert {#what-titan-validates}

Standardmäßig **nur das, was Sie festlegen**. Titan validiert nicht automatisch jeden Parameter — das würde für jede Methode ein Schema erzwingen, selbst wenn das Typsystem diese Garantie bereits bietet.

Wo sich Validierung lohnt:

| Grenze                                                                         | Validieren |
| ------------------------------------------------------------------------------ | ---------- |
| Von einem Netron-Client aufgerufene `@Public`-Methode                          | Ja         |
| Von einem anderen `@Service` innerhalb desselben Prozesses aufgerufene interne Methode | Optional   |
| Private Hilfsmethode innerhalb einer Klasse                                    | Nein       |
| Konstruktorparameter                                                           | Nein       |

Die allgemeine Regel lautet: Validieren Sie an *Vertrauensgrenzen*. Eine `@Public`-Methode ist die kanonische Vertrauensgrenze; alles, was über das Netzwerk kommt, ist nicht vertrauenswürdig, bis es anhand eines Schemas geparst wurde.

## Das Minimalbeispiel {#the-minimal-example}

```typescript
import { z } from '@omnitron-dev/titan/validation';
import { Validate } from '@omnitron-dev/titan/decorators';

const CreateUserSchema = z.object({
  email: z.string().email(),
  name:  z.string().min(1).max(120),
  age:   z.number().int().min(13).optional(),
});

@Service('users@1.0.0')
class UsersService {
  // @Validate is a METHOD decorator taking a MethodContract
  // ({ input, output?, options? }) — not a parameter decorator.
  @Public()
  @Validate({ input: CreateUserSchema })
  async create(input: z.infer<typeof CreateUserSchema>) {
    // The first argument is parsed and trusted here.
    // The TypeScript type matches the schema exactly.
    return this.repo.create(input);
  }
}
```

`@Validate` validiert das **erste Argument** der Methode gegen `input`. Für die gängigen Fälle stehen die Kurzformen `@ValidateInput(schema, options?)` und `@ValidateOutput(schema, options?)` zur Verfügung.

Der Rumpf von `create` wird nur ausgeführt, wenn die Eingabe die Validierung besteht. Andernfalls erhält der Aufrufer einen typisierten `ValidationError` mit den feldspezifischen Fehlermeldungen des Schemas.

## Wie die Validierung abläuft {#how-validation-runs}

```mermaid
flowchart LR
  Wire[Bytes arrive] --> Decode[msgpack decode]
  Decode --> Lookup[Service descriptor lookup]
  Lookup --> Validate{"@Validate / @Contract"}
  Validate -- valid --> Body[Method body runs]
  Validate -- invalid --> Err[ValidationError 422]
  Body --> Output[Result]
  Output --> Encode[msgpack encode]
  Err --> Encode
  Encode --> WireOut[Bytes sent]
```

Die Validierung erfolgt **vor** der Ausführung des Methodenrumpfs als Teil des Netron-Aufruf-Dispatching:

1. Der Transport empfängt Bytes.
2. msgpack dekodiert sie in das Argumentobjekt des Aufrufs.
3. `@Validate({ input })` (oder ein `@Contract` auf Klassenebene) wendet das Schema auf das erste Argument der Methode an.
4. Bei Erfolg: Der geparste (und gegebenenfalls transformierte) Wert ersetzt die Roheingabe. Der Methodenrumpf wird mit dem vertrauenswürdigen Wert ausgeführt.
5. Bei Fehlschlag: Ein `ValidationError` wird an den Client zurückgesendet. Der Methodenrumpf wird nicht ausgeführt.

Das Schema wird zum Zeitpunkt der Decorator-Auswertung **vorkompiliert**, nicht bei jedem Aufruf. Der Validierungs-Overhead pro Aufruf liegt bei typischen Schemas im Mikrosekundenbereich.

## Was Sie ausdrücken können {#what-you-can-express}

Zod bietet Ihnen das vollständige Toolkit:

- Primitive Typen (`string`, `number`, `boolean`, `date`).
- Zusammengesetzte Typen (`object`, `array`, `tuple`, `union`, `intersection`).
- Verfeinerungen (`min`, `max`, `regex`, `email`, benutzerdefinierte Prädikate).
- Transformationen (`trim`, `toLowerCase`, benutzerdefinierte Abbildungen).
- Diskriminierte Unions (`z.discriminatedUnion`).
- Rekursive Schemas (`z.lazy`).
- Branded Types (`.brand<'UserId'>`).

```typescript
const OrderSchema = z.object({
  id:        z.string().uuid(),
  items:     z.array(z.object({
    productId: z.string(),
    quantity:  z.number().int().positive(),
  })).min(1),
  payment:   z.discriminatedUnion('method', [
    z.object({ method: z.literal('card'),    last4: z.string().length(4) }),
    z.object({ method: z.literal('bank'),    iban:  z.string() }),
  ]),
  metadata:  z.record(z.string(), z.unknown()).optional(),
});
```

Der TypeScript-Typ `z.infer<typeof OrderSchema>` ist der Typ, den Ihr Methodenrumpf sieht.

## Optionen für das Validierungsergebnis {#validation-result-options}

Das Verhalten wird über die `options` (`ValidationOptions`) des Contracts gesteuert. Das Feld `mode` legt fest, wie unbekannte Schlüssel behandelt werden:

```typescript
@Validate({ input: Schema, options: { mode: 'strip' } })        // unknown keys dropped
@Validate({ input: Schema, options: { mode: 'passthrough' } })  // unknown keys preserved
@Validate({ input: Schema, options: { mode: 'strict' } })       // unknown keys rejected
```

Weitere `ValidationOptions` sind `abortEarly`, `coerce`, `errorFormat` (`'simple' | 'detailed'`), `errorMap` und `cacheValidators`. Der genaue Standardwert hängt vom Schema ab (ein einfaches `z.object` entfernt unbekannte Schlüssel, sofern nicht `.strict()`/`.passthrough()` angewendet wird); für Produktions-APIs sollten Sie dies explizit angeben.

## Weiterlesen {#read-on}

| Seite                                             | Wann lesen                                                  |
| ------------------------------------------------- | ----------------------------------------------------------- |
| [Contracts](./contracts.md)                       | Eingabe- und Ausgabeschemas pro Methode als Contracts       |
| [Fehlerbehandlung](./error-handling.md)           | Was Clients sehen, wenn die Validierung fehlschlägt         |
