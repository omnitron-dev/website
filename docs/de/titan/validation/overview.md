---
sidebar_position: 1
id: "de/titan/validation/overview"
slug: "/de/docs/titan/validation/overview"
title: "Validierung"
description: "Schemagesteuerte Eingabevalidierung an der Service-Grenze."
locale: "de"
canonicalId: "titan/validation/overview"
canonicalSha256: "0e58df2772ad7829"
---

# Validierung {#validation}

Die Aufgabe eines Services ist es, seinen Eingaben zu vertrauen. Dafür muss
das Framework wissen, welche *Struktur* die Eingaben haben sollen. Das
Validierungssystem von Titan nutzt Zod-Schemas an der Service-Grenze —
deklarativ, schnell und typsicher.

## Was Titan validiert {#what-titan-validates}

Standardmäßig **nur das, was Sie anfordern**. Titan validiert nicht automatisch
jeden Parameter — das würde Sie zwingen, für jede Methode ein Schema zu
definieren, selbst wenn das Typsystem Ihnen diese Garantie bereits gibt.

Wo sich Validierung lohnt:

| Grenze                                                              | Validieren |
| ------------------------------------------------------------------- | ---------- |
| `@Public`-Methode, aufgerufen von einem Netron-Client               | Ja         |
| Interne Methode, in-process von einem anderen `@Service` aufgerufen | Optional   |
| Private Hilfsmethode innerhalb einer Klasse                         | Nein       |
| Konstruktorparameter                                                | Nein       |

Die allgemeine Regel lautet: Validieren Sie an *Vertrauensgrenzen* (Trust
Boundaries). Eine `@Public`-Methode ist die kanonische Vertrauensgrenze; was
über das Netzwerk (Wire) kommt, ist nicht vertrauenswürdig, bis es anhand
eines Schemas geparst wurde.

## Das Minimalbeispiel {#the-minimal-example}

Der automatische Netron-RPC-Dispatch validiert **`input`-Schemas, die über ein
`@Contract(...)` auf Klassenebene** deklariert werden, das **über** `@Service(...)`
platziert (oder als `@Service({ name, version, contract })` übergeben) wird:

```typescript
import { z, contract } from '@omnitron-dev/titan/validation';
import { Service, Public, Contract } from '@omnitron-dev/titan/decorators';

const CreateUserSchema = z.object({
  email: z.string().email(),
  name:  z.string().min(1).max(120),
  age:   z.number().int().min(13).optional(),
});

const UsersContract = contract(
  { create: { input: CreateUserSchema } },
  { name: 'users', version: '1.0.0' },
);

@Contract(UsersContract)          // must appear ABOVE @Service (or pass via @Service({ contract }))
@Service('users@1.0.0')
class UsersService {
  @Public()
  async create(input: z.infer<typeof CreateUserSchema>) {
    // The first argument is validated against CreateUserSchema before this runs.
    // The TypeScript type matches the schema exactly.
    return this.repo.create(input);
  }
}
```

Wenn die automatische `@Contract`-Eingabevalidierung bei einem Netron-RPC-Aufruf
fehlschlägt, wird der Methodenrumpf nicht ausgeführt und Netron wirft einen
`TitanError` mit dem Code `INVALID_ARGUMENT` (`400`, wobei Felddetails nur
dann enthalten sind, wenn `NODE_ENV === 'development'`, um eine Offenlegung
des Schemas zu vermeiden).

### `@Validate` auf Methodenebene und `ValidationMiddleware` {#method-level-validate-and-validationmiddleware}

Die Methodendekoratoren `@Validate({ input?, output?, options? })`,
`@ValidateInput(schema, options?)` und `@ValidateOutput(schema, options?)`
erfassen Validierungs-Metadaten an der Methode, aber **der Netron-RPC-Dispatch
ruft `ValidationMiddleware` in `v0.4.49` nicht automatisch auf**. Um `@Validate`,
`@ValidateInput`, `@ValidateOutput` oder eine Contract-Validierung für `output` /
`stream` zu erzwingen (die einen `ValidationError` mit Status `422` wirft),
instanziieren Sie `new ValidationMiddleware(new ValidationEngine())` aus
`@omnitron-dev/titan/validation` und rufen `applyToInstance(instance)` /
`wrapService(instance, contract)` auf (oder `wrapMethod(instance, method, middleware.getMethodContract(instance, method))`
für Methoden, die nur `@Validate` verwenden):

```typescript
import {
  ValidationEngine,
  ValidationMiddleware,
  z,
} from '@omnitron-dev/titan/validation';
import { Validate } from '@omnitron-dev/titan/decorators';

const CreateUserInput = z.object({ email: z.string().email() });

class UsersLocalService {
  @Validate({ input: CreateUserInput })
  async create(input: z.infer<typeof CreateUserInput>) {
    return input;
  }
}

const service = new UsersLocalService();
const validation = new ValidationMiddleware(new ValidationEngine());
const createValidated = validation.wrapMethod(
  service,
  'create',
  validation.getMethodContract(service, 'create'),
);
```

## Wie die Validierung abläuft {#how-validation-runs}

```mermaid
flowchart LR
  Wire[Bytes arrive] --> Decode[msgpack decode]
  Decode --> Lookup[Service descriptor lookup]
  Lookup --> Validate{"@Contract input check"}
  Validate -- valid --> Body[Method body runs]
  Validate -- invalid --> Err["TitanError 400<br/>(INVALID_ARGUMENT)"]
  Body --> Output[Result]
  Output --> Encode[msgpack encode]
  Err --> Encode
  Encode --> WireOut[Bytes sent]
```

Für den automatischen Netron-RPC-Dispatch:

1. Der Transport empfängt Bytes.
2. msgpack dekodiert diese in die Argumentliste des Aufrufs.
3. Netron schlägt den `@Contract`-Eintrag auf Klassenebene für die Methode nach
   (`validateMethodInput`) und parst das erste Argument gegen `contract.input`.
4. Bei Erfolg: Der geparste Wert wird an den Methodenrumpf übergeben.
5. Bei Fehlschlag: Netron wirft `TitanError` (`ErrorCode.INVALID_ARGUMENT` / `400`).
   Der Methodenrumpf wird nicht ausgeführt.

Wenn Sie außerdem möchten, dass `@Validate`-Dekoratoren, `output`-Schemas oder
`stream`-Chunk-Validierung ausgeführt werden, umhüllen Sie den Service mit
`new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)`
(oder `wrapService(instance, contract)` / `wrapMethod(...)`) — dieser Wrapper
validiert vor und nach dem Methodenrumpf und wirft `ValidationError` (`422`).
`ValidationEngine` cached kompilierte Validatoren nach der ersten Verwendung
bedingungslos.

## Was Sie ausdrücken können {#what-you-can-express}

Zod bietet Ihnen das vollständige Toolkit:

- Primitive Typen (`string`, `number`, `boolean`, `date`).
- Zusammengesetzte Typen (`object`, `array`, `tuple`, `union`, `intersection`).
- Verfeinerungen (`min`, `max`, `regex`, `email`, benutzerdefinierte Prädikate).
- Transformationen (`trim`, `toLowerCase`, benutzerdefinierte Mappings).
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

Der TypeScript-Typ `z.infer<typeof OrderSchema>` ist der Typ, den Ihr
Methodenrumpf sieht.

## Optionen für Validierungsergebnisse {#validation-result-options}

Das Verhalten wird über die `options` (`ValidationOptions`) des Contracts
gesteuert. Das Feld `mode` entscheidet, wie unbekannte Schlüssel behandelt
werden:

```typescript
@Validate({ input: Schema, options: { mode: 'strip' } })        // unknown keys dropped
@Validate({ input: Schema, options: { mode: 'passthrough' } })  // unknown keys preserved
@Validate({ input: Schema, options: { mode: 'strict' } })       // unknown keys rejected
```

Weitere aktive `ValidationOptions`-Felder sind `abortEarly`, `coerce` und
`errorFormat` (`'simple' | 'detailed'`). In `v0.4.49` existieren `cacheValidators`,
`lazyCompilation` und `errorMap` pro Aufruf zwar auf dem Typ, sind zur Runtime
jedoch No-Ops — kompilierte Validatoren werden bedingungslos gecacht, und
benutzerdefinierte Error-Maps müssen global über `z.setErrorMap(...)`
registriert werden. Das genaue Standardverhalten für unbekannte Schlüssel hängt
vom Schema ab (ein einfaches `z.object` entfernt unbekannte Schlüssel, sofern
nicht `.strict()` / `.passthrough()` angewendet wird); für Produktions-APIs
sollten Sie dies explizit festlegen.

## Weiterlesen {#read-on}

| Seite                                             | Wann Sie sie lesen sollten                                 |
| ------------------------------------------------- | ---------------------------------------------------------- |
| [Contracts](./contracts.md)                       | Input- und Output-Schemas pro Methode als Contracts        |
| [Fehlerbehandlung](./error-handling.md)           | Was Clients sehen, wenn die Validierung fehlschlägt        |
