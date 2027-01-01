---
sidebar_position: 2
id: "de/titan/validation/contracts"
slug: "/de/docs/titan/validation/contracts"
title: "Verträge"
description: "Methodenverträge — Eingabe- und Ausgabeschemas als einzelne Deklaration binden."
locale: "de"
canonicalId: "titan/validation/contracts"
canonicalSha256: "effc5e2ffd288602"
---

# Verträge {#contracts}

Ein `Contract` bündelt Eingabe- und Ausgabeschemas pro Methode (sowie optionale
Metadaten) für einen gesamten Service. `@Contract` wendet ihn auf die
**Service-Klasse** an und ordnet jeden Methodennamen seinem `{ input, output, … }` zu.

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

Jeder `MethodContract` kann `input`, `output`,
`errors` (ein `Record<httpStatus, ZodSchema>`), `stream`, `options`
(`ValidationOptions`) und eine `http`-Erweiterung
(`{ status?, contentType?, streaming?, responseHeaders?, openapi? }`) deklarieren.
Was beim Anwenden des Vertrags geschieht — die `ValidationMiddleware`
umschließt jede Methode, deren Vertrag ein `input` oder `output` deklariert
(`src/validation/validation-middleware.ts`):

1. **Eingabevalidierung.** Das erste Argument wird vor der Ausführung des
   Methodenrumpfs gegen das `input`-Schema der Methode geparst. Fehler werfen
   einen `ValidationError` (Status 422).
2. **Ausgabevalidierung.** Der Rückgabewert wird nach der Ausführung des
   Methodenrumpfs gegen `output` geparst. Fehler werfen denselben
   `ValidationError` — die Ausgabevalidierung durchläuft denselben
   `validateAsync`-Pfad wie die Eingabevalidierung. Bei einer `stream`-Methode
   wird jedes erzeugte Element gegen `output` validiert.
3. **Metadaten-Bereitstellung.** Der Decorator speichert den Vertrag in den
   Reflection-Metadaten (`validation:contract`) und führt ihn mit den
   `netron:service`-Metadaten des Service zusammen, sodass Clients (und die
   Omnitron-Console) ihn introspektieren können.

## Warum Verträge statt nur Schemas {#why-contracts-not-just-schemas}

Ein `@Validate(mc)` auf Methodenebene validiert eine einzelne Methode direkt
vor Ort. Ein `@Contract` auf Klassenebene bietet zusätzlich:

- **Ein Vertragsobjekt für den gesamten Service.** Definieren Sie
  `input`/`output` jeder Methode in einer einzigen Zuordnung, importieren Sie
  diese und verwenden Sie sie auf dem Client wieder.
- **Ausgabevalidierung an der Grenze.** Fängt Fehler wie „Ich habe
  `undefined` zurückgegeben, obwohl ich einen `User` versprochen habe“ ab,
  bevor der Wert den Service verlässt. (Läuft sowohl in der Entwicklung als auch
  in der Produktion — siehe unten.)
- **Wire-Format-Introspektion.** Da der Vertrag in den Metadaten des Service
  gespeichert wird, kann die Omnitron-Console ihn für jeden registrierten
  Service darstellen.
- **Versionierung.** Ein Vertrag trägt Metadaten einschließlich `version`,
  neben der Service-Version.
- **Fehlerschemas pro Status.** Die `errors`-Zuordnung eines `MethodContract`
  bindet ein Zod-Schema an jeden HTTP-Status, den die Methode zurückgeben kann.

## Versionierung {#versioning}

Die `version` eines Vertrags liegt in seinen Metadaten, unabhängig von der
Service-Version:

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

## Rollout-Kompatibilität für Antworten (`checkResponseCompatibility`) {#response-rollout-compatibility}

Bevor Sie eine Änderung an einem Antwortschema über unabhängig bereitgestellte
Reader und Provider hinweg ausrollen oder zurückrollen, prüfen Sie die
Rollout-Reihenfolge mit `checkResponseCompatibility({ current, next })` aus
`@omnitron-dev/titan/validation` (`ResponseSamples`, `ResponseOrder`,
`ResponseCompatibility`):

```typescript
import { z, checkResponseCompatibility } from '@omnitron-dev/titan/validation';

const CurrentUser = z.object({ id: z.string(), name: z.string() });
const NextUser = z.object({ id: z.string(), name: z.string(), tier: z.string().optional() });

export async function verifyUserRollout() {
  const result = await checkResponseCompatibility({
    current: {
      accepts: (value) => CurrentUser.safeParse(value).success,
      samples: [{ id: 'u1', name: 'Ada' }],
    },
    next: {
      accepts: (value) => NextUser.safeParse(value).success,
      samples: [{ id: 'u1', name: 'Ada', tier: 'pro' }],
    },
  });
  // result.rollout / result.rollback: 'either' | 'readers-first' | 'providers-first' | 'blocked'
  // result.currentReaderRejectsNext / result.nextReaderRejectsCurrent
  return result;
}
```

Jedes Beispiel wird vor der Validierung per `structuredClone` geklont, sodass
Schemas keine Fixtures verändern können; ein Schema, das die Beispiele seiner
eigenen Version ablehnt, wirft sofort einen Fehler. Verwenden Sie `result.rollout`
und `result.rollback` in Release-Gates, um zu bestätigen, ob Reader oder
Provider zuerst deployed werden müssen oder ob eine Änderung `blocked` ist und
eine mehrstufige Erweiterung erfordert.

## Vordefinierte Vertragsvorlagen {#predefined-contract-templates}

Der Namespace `Contracts` liefert vorgefertigte Strukturen:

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

Für einen vollständig benutzerdefinierten Vertrag gibt es außerdem einen
Fluent-Builder `contractBuilder()`:
`contractBuilder().method(name, mc).withMetadata({ … }).build()`.

## Fehlerschemas pro Status {#per-status-error-schemas}

Ein `MethodContract` kann die Fehler-Payload für jeden Status deklarieren (das
Feld `errors` ist `Record<number, ZodSchema>` — HTTP-Status → Payload-Schema):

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

Diese Schemas sind *typisierte Verträge für die Fehler, die Sie ausgeben*, kein
automatischer Interceptor. Werfen Sie einen vertragsvalidierten Fehler mit
`ContractError.create(contract, method, status, payload)` — die Methode sucht
das Schema für diese Kombination aus Methode und Status heraus und parst
`payload` dagegen, sodass eine fehlerhafte Fehler-Payload bereits an der Quelle
sofort fehlschlägt:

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
Vertrag abgeleitet, sodass ein nicht aufgeführter Status oder eine nicht zum
Schema passende Payload einen Kompilierfehler verursacht.

## Wann `@Validate` und wann `@Contract` verwenden {#when-to-use-validate-vs-contract}

Beide Decorators verwenden **dieselbe `MethodContract`-Struktur** — `@Validate`
nimmt einen einzelnen `MethodContract` entgegen und `@Contract` eine Zuordnung
davon. Die Wahl hängt also nicht davon ab, *welche Validierungsfunktionen* Sie
erhalten (beide unterstützen `input`, `output`, `errors`, `stream`, `options`);
sie hängt davon ab, *wo das Schema liegt* und ob Sie ein einzelnes benanntes,
versioniertes und introspektierbares Vertragsobjekt benötigen.

| `@Validate(mc)` (Methode) verwenden, wenn …                 | `@Contract(c)` (Klasse) verwenden, wenn …                   |
| ----------------------------------------------------------- | ----------------------------------------------------------- |
| Sie eine Methode direkt vor Ort annotieren möchten          | Sie einen Vertrag für viele Methoden möchten                |
| Das Schema lokal zu dieser Methode gehört                   | Sie ein einzelnes wiederverwendbares Vertragsobjekt möchten |
| Sie keinen benannten/versionierten Vertrag benötigen        | Der Vertrag stabil und eine Versionierung sinnvoll ist      |
| Die Vertragsfläche klein / ad hoc ist                       | Clients/Console die gesamte API introspektieren sollen      |

`@Validate` ist der Methoden-Decorator für einzelne Methoden; `@Contract` ist
der serviceweite Klassen-Decorator. Wenn beide vorhanden sind, gewinnt für diese
Methode das `@Validate` auf Methodenebene (die Middleware prüft
`validation:method` vor dem Klassenvertrag). Die Komfort-Aliase
`@ValidateInput(schema)` und `@ValidateOutput(schema)` umschließen `@Validate`
für reine Eingabe- bzw. reine Ausgabefälle.

## Ausgabevalidierung {#output-validation}

Wenn ein `MethodContract` `output` deklariert, wird der Rückgabewert validiert
(sowohl in der Entwicklung als auch in der Produktion). Der Aufwand ist gering,
aber nicht null (~1 µs pro Objekt). Es gibt kein eingebautes
umgebungsabhängiges Umschaltfeld am Vertrag; steuern Sie dies bei Bedarf selbst
(z. B. `output` außerhalb der Entwicklung weglassen oder über `options`), falls
Profiling zeigt, dass es relevant ist. Die Ausgabevalidierung fängt Fehler ab,
die sonst als nicht Wire-kompatible Antworten ausgeliefert würden.

## Anti-Patterns {#anti-patterns}

- **Schema inline an jeder Methode.** Definieren Sie Schemas einmalig (in einer
  Datei `schemas.ts`) und importieren Sie sie. Inline-Schemas führen zu
  Abweichungen zwischen Server und Client.
- **Ausgaben jeder Methode validieren.** Reservieren Sie Ausgabeschemas für
  `@Public`-Methoden. Interne Methoden sind durch TypeScript typisiert;
  Runtime-Validierung verursacht dort Overhead ohne Nutzen.
