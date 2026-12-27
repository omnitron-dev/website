---
sidebar_position: 2
id: "de/titan/validation/contracts"
slug: "/de/docs/titan/validation/contracts"
title: "Verträge"
description: "Methodenverträge – Eingabe- und Ausgabeschemas in einer einzigen Deklaration bündeln."
locale: "de"
canonicalId: "titan/validation/contracts"
canonicalSha256: "44707a55327c4f7c"
---

# Verträge {#contracts}

Ein `Contract` bündelt Eingabe- und Ausgabeschemas (sowie optionale
Metadaten) pro Methode für einen gesamten Service. `@Contract` wendet
ihn auf die Service-**Klasse** an und ordnet jeden Methodennamen seinem
`{ input, output, … }` zu.

## Grundlegende Struktur {#basic-shape}

```typescript
import { contract } from '@omnitron-dev/titan/validation';
import { Contract } from '@omnitron-dev/titan/decorators';

// A contract is a map of method-name → MethodContract, plus metadata.
const UsersContract = contract(
  {
    findById: {
      input:  z.object({ id: z.string().uuid() }),
      output: z.union([UserSchema, z.null()]),
    },
  },
  { name: 'users', version: '1.0.0', description: 'User service' },
);

@Service('users@1.0.0')
@Contract(UsersContract)          // class-level, not per-method
class UsersService {
  @Public()
  async findById(input: { id: string }) {
    return this.repo.findById(input.id);
  }
}
```

Jeder `MethodContract` kann `input`, `output`, `errors` (ein
`Record<httpStatus, ZodSchema>`), `stream`, `options` (`ValidationOptions`)
sowie eine `http`-Erweiterung (`{ status?, contentType?, streaming?, responseHeaders?, openapi? }`)
deklarieren. Was geschieht, wenn der Vertrag angewendet wird – die
`ValidationMiddleware` umschließt jede Methode, deren Vertrag ein
`input` oder `output` deklariert (`src/validation/validation-middleware.ts`):

1. **Eingabevalidierung.** Das erste Argument wird gegen das `input`-Schema
   der Methode geparst, bevor der Methodenrumpf ausgeführt wird.
   Fehlschläge werfen einen `ValidationError` (Status 422).
2. **Ausgabevalidierung.** Der Rückgabewert wird nach der Ausführung des
   Methodenrumpfs gegen `output` geparst. Fehlschläge werfen denselben
   `ValidationError` – die Ausgabevalidierung durchläuft denselben
   `validateAsync`-Pfad wie die Eingabe. Bei einer `stream`-Methode wird
   jedes erzeugte Element gegen `output` validiert.
3. **Bereitstellung von Metadaten.** Der Decorator speichert den Vertrag
   in Reflection-Metadaten (`validation:contract`) und führt ihn in die
   `netron:service`-Metadaten des Services ein, sodass Clients (und die
   Omnitron-Konsole) ihn inspizieren können.

## Warum Verträge statt nur Schemas {#why-contracts-not-just-schemas}

Ein `@Validate(mc)` auf Methodenebene validiert eine einzelne Methode
direkt vor Ort. Ein `@Contract` auf Klassenebene ergänzt Folgendes:

- **Ein Vertragsobjekt für den gesamten Service.** Definieren Sie
  `input`/`output` jeder Methode in einer einzigen Map, importieren Sie
  sie und verwenden Sie sie auf dem Client wieder.
- **Ausgabevalidierung an der Schnittstellengrenze.** Fängt Fehler wie
  „Ich habe `undefined` zurückgegeben, obwohl ich einen `User`
  versprochen habe“ ab, bevor der Wert den Service verlässt. (Läuft
  sowohl in der Entwicklung als auch in der Produktion – siehe unten.)
- **Introspektion des Wire-Formats.** Da der Vertrag in den Metadaten
  des Services gespeichert ist, kann die Omnitron-Konsole ihn für jeden
  registrierten Service darstellen.
- **Versionierung.** Ein Vertrag enthält Metadaten einschließlich
  `version`, unabhängig neben der Service-Version.
- **Fehler-Schemas pro Statuscode.** Die `errors`-Map eines
  `MethodContract` bindet ein Zod-Schema an jeden HTTP-Status, den die
  Methode zurückgeben kann.

## Versionierung {#versioning}

Die `version` eines Vertrags liegt in seinen Metadaten, unabhängig von
der Service-Version:

```typescript
const UsersContractV2 = contract(
  {
    findById: {
      input:  z.object({ id: z.string().uuid(), include: z.array(z.string()).optional() }),
      output: UserSchemaV2,
    },
  },
  { name: 'users', version: '2.0.0' },   // contract metadata
);
```

## Vordefinierte Vertragsvorlagen {#predefined-contract-templates}

Der Namespace `Contracts` liefert vorgefertigte Strukturen mit:

```typescript
import { Contracts } from '@omnitron-dev/titan/validation';

// create/read/update/delete/list; second arg overrides the id schema
// (default z.string().uuid()). Ships 409 on create, 404 on update/delete,
// and a paginated { items, total, offset, limit } list output.
const UserContract = Contracts.crud(UserSchema);
const KeyedContract = Contracts.crud(UserSchema, z.number());

// subscribe (stream: true) + unsubscribe; second arg is the filter schema
const FeedContract = Contracts.streaming(PostSchema);

// single execute(input) -> output method
const CalcContract = Contracts.rpc(InputSchema, OutputSchema);
```

Für einen vollständig individuellen Vertrag gibt es außerdem einen
Fluent-`contractBuilder()`:
`contractBuilder().method(name, mc).withMetadata({ … }).build()`.

## Fehler-Schemas pro Statuscode {#per-status-error-schemas}

Ein `MethodContract` kann die Fehler-Payload für jeden Statuscode
deklarieren (das Feld `errors` ist ein `Record<number, ZodSchema>` –
HTTP-Status → Payload-Schema):

```typescript
const UsersContract = contract({
  create: {
    input:  CreateUserSchema,
    output: UserSchema,
    errors: {
      409: z.object({ code: z.literal('ALREADY_EXISTS'), message: z.string() }),
    },
  },
});
```

Diese Schemas sind *typisierte Verträge für die von Ihnen ausgelösten
Fehler*, kein automatischer Interceptor. Werfen Sie einen
vertragsvalidierten Fehler mit
`ContractError.create(contract, method, status, payload)` – dies sucht
das Schema für diese Methode und diesen Status heraus und parst
`payload` dagegen, sodass eine fehlerhafte Fehler-Payload sofort an der
Quelle fehlschlägt:

```typescript
import { ContractError } from '@omnitron-dev/titan/errors';

async create(input: CreateUser) {
  if (await this.repo.exists(input.email)) {
    // payload is type-checked against the 409 schema above
    throw ContractError.create(UsersContract, 'create', 409, {
      code: 'ALREADY_EXISTS',
      message: 'A user with that email already exists',
    });
  }
  return this.repo.create(input);
}
```

Der statische Typ von `payload` wird über `ContractTypes.Errors` aus dem
Vertrag abgeleitet, sodass ein nicht aufgeführter Status oder eine nicht
zum Schema passende Payload bereits zur Kompilierzeit einen Fehler
auslöst.

## Wann `@Validate` vs. `@Contract` verwenden {#when-to-use-validate-vs-contract}

Beide Decorators tragen **dieselbe `MethodContract`-Struktur** –
`@Validate` nimmt einen einzelnen `MethodContract` entgegen und
`@Contract` eine Map davon. Die Wahl hängt also nicht davon ab, *welche
Validierungsfunktionen* Sie erhalten (beide unterstützen `input`,
`output`, `errors`, `stream`, `options`), sondern *wo das Schema lebt*
und ob Sie ein einzelnes, benanntes, versioniertes und inspizierbares
Vertragsobjekt wünschen.

| `@Validate(mc)` (Methode) verwenden, wenn …                 | `@Contract(c)` (Klasse) verwenden, wenn …                    |
| ----------------------------------------------------------- | ------------------------------------------------------------ |
| Sie eine einzelne Methode direkt annotieren möchten         | Sie einen Vertrag für viele Methoden möchten                 |
| Das Schema lokal zu dieser Methode gehört                   | Sie ein einzelnes wiederverwendbares Vertragsobjekt möchten  |
| Sie keinen benannten/versionierten Vertrag benötigen        | Der Vertrag stabil und eine Versionierung sinnvoll ist       |
| Die Vertragsfläche klein / ad hoc ist                       | Clients/Konsole die gesamte API inspizieren sollen           |

`@Validate` ist der Method-Decorator pro Methode; `@Contract` ist der
serviceweite Class-Decorator. Wenn beide vorhanden sind, gewinnt für
diese Methode das `@Validate` auf Methodenebene (die Middleware prüft
`validation:method` vor dem Klassenvertrag). Die Komfort-Aliase
`@ValidateInput(schema)` und `@ValidateOutput(schema)` umschließen
`@Validate` für Fälle mit reiner Eingabe- bzw. reiner Ausgabevalidierung.

## Ausgabevalidierung {#output-validation}

Wenn ein `MethodContract` ein `output` deklariert, wird der Rückgabewert
validiert (sowohl in der Entwicklung als auch in der Produktion). Die
Kosten sind gering, aber nicht null (~1µs pro Objekt). Es gibt kein
eingebautes Umschaltfeld pro Umgebung im Vertrag; steuern Sie dies bei
Bedarf selbst (z. B. `output` außerhalb der Entwicklung weglassen oder
über `options`), falls das Profiling zeigt, dass es relevant ist. Die
Ausgabevalidierung fängt Fehler ab, die sonst als nicht
Wire-kompatible Antworten ausgeliefert würden.

## Anti-Patterns {#anti-patterns}

- **Schema inline an jeder Methode.** Definieren Sie Schemas einmalig
  (in einer Datei `schemas.ts`) und importieren Sie sie. Inline-Schemas
  führen zu Abweichungen zwischen Server und Client.
- **Ausgaben jeder Methode validieren.** Reservieren Sie Ausgabeschemas
  für `@Public`-Methoden. Interne Methoden sind durch TypeScript
  typisiert; eine Validierung zur Laufzeit ist dort Overhead ohne
  Nutzen.
