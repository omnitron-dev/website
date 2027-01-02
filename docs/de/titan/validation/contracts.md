---
sidebar_position: 2
id: "de/titan/validation/contracts"
slug: "/de/docs/titan/validation/contracts"
title: "Verträge"
description: "Methodenverträge — Input- und Output-Schemas in einer einzigen Deklaration binden."
locale: "de"
canonicalId: "titan/validation/contracts"
canonicalSha256: "e53df0dfc3e42e68"
---

# Verträge {#contracts}

Ein `Contract` bündelt Input-/Output-Schemas pro Methode (sowie optionale
Metadaten) für einen gesamten Service. `@Contract` wendet ihn auf die Service-**Klasse**
an und ordnet jeden Methodennamen seinem `{ input, output, … }` zu.

## Grundlegende Struktur {#basic-shape}

```typescript
import { contract, z } from '@omnitron-dev/titan/validation';
import { Contract, Public, Service } from '@omnitron-dev/titan/decorators';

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

@Contract(UsersContract)          // place ABOVE @Service, or pass @Service({ name: 'users', version: '1.0.0', contract: UsersContract })
@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(input: { id: string }) {
    return this.repo.findById(input.id);
  }
}
```

:::caution{title="Die Reihenfolge der Decorators ist bei WebSocket / TCP / Unix entscheidend"}
TypeScript führt Klassen-Decorators von unten nach oben aus, und `@Contract` wird nur
dann in die `'netron:service'`-Metadaten zusammengeführt, wenn `'netron:service'` bereits
existiert. Wenn Sie `@Contract(...)` **unterhalb** von `@Service(...)` platzieren,
überschreibt `@Service` `'netron:service'` mit `contract: undefined`: HTTP greift
als Fallback auf `'validation:contract'` zurück, aber WebSocket, TCP und Unix (`RemotePeer`)
lesen ausschließlich `stub.definition.meta` und überspringen die Validierung stillschweigend.
Platzieren Sie `@Contract(...)` daher immer **oberhalb** von `@Service(...)` oder übergeben
Sie `@Service({ name, version, contract })`.
:::

Jeder `MethodContract` kann `input`, `output`,
`errors` (ein `Record<httpStatus, ZodSchema>`), `stream`, `options`
(`ValidationOptions`) sowie eine `http`-Erweiterung
(`{ status?, contentType?, streaming?, responseHeaders?, openapi? }`) deklarieren.
Die Durchsetzung zur Laufzeit teilt sich in `v0.4.48` auf zwei Ebenen auf:

1. **Automatische Netron-RPC-Input-Validierung (`validateMethodInput`).** Bei jedem
   eingehenden HTTP-, WebSocket-, TCP- und Unix-RPC-Aufruf parst Netron das erste
   Argument gegen das `input`-Schema der Methode, bevor der Handler aufgerufen wird.
   Fehlschläge werfen einen `TitanError` mit `ErrorCode.INVALID_ARGUMENT` (Status `400`,
   wobei `details.fields` nur enthalten ist, wenn `NODE_ENV === 'development'`).
   Netron führt `output`- oder `stream`-Validierungen **nicht** automatisch aus.
2. **Vollständige Durchsetzung über `ValidationMiddleware` (`applyToInstance` / `wrapService`).**
   Das Umschließen einer Service-Instanz mit
   `new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)`
   (oder `wrapService(instance, UsersContract)`) aus
   `@omnitron-dev/titan/validation` erzwingt die Validierung von `input`, `output` und
   `stream`-Chunks (und `wrapMethod(instance, method, middleware.getMethodContract(instance, method))`
   erzwingt `@Validate`-Decorators auf Methodenebene) und wirft im Fehlerfall einen
   `ValidationError` (Status `422`).
3. **Serverseitige Bereitstellung von Metadaten.** `@Contract` speichert den Vertrag in
   `validation:contract` und führt ihn für das serverseitige Dispatching und die
   HTTP-OpenAPI-Generierung in `netron:service` zusammen. Da Zod-Schemas nicht
   mit msgpack serialisierbar sind, entfernt `publicServiceMetadata` explizit `contract`,
   bevor Service-Definitionen über das binäre Netron-Protokoll gesendet werden.

## Warum Verträge statt nur Schemas {#why-contracts-not-just-schemas}

Ein `@Validate(mc)` auf Methodenebene erfasst Metadaten für `ValidationMiddleware` direkt
an einer einzelnen Methode. Ein `@Contract` auf Klassenebene ergänzt dies um:

- **Automatische Netron-RPC-Input-Validierung.** Direkt in das HTTP-, WebSocket-,
  TCP- und Unix-Dispatching integriert, ohne dass die Instanz manuell umschlossen werden muss.
- **Ein Vertragsobjekt für den gesamten Service.** Definieren Sie `input`/`output`
  jeder Methode in einer einzigen Map, importieren Sie sie und verwenden Sie sie auf dem Client wieder.
- **Optionale Output-Validierung mit `ValidationMiddleware`.** Bei Umschließung über
  `new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)`
  (oder `wrapService(instance, contract)`) werden Fehler vom Typ „Ich habe `undefined`
  zurückgegeben, obwohl ich einen `User` versprochen habe“ abgefangen, bevor der Wert den Service verlässt.
- **Serverseitige OpenAPI- und Introspektions-Metadaten.** Serverseitig in der Service-Definition
  gespeichert (aus binären Netron-Wire-Definitionen entfernt, da
  Zod-Schemas nicht msgpack-serialisierbar sind).
- **Versionierung.** Ein Vertrag trägt Metadaten einschließlich `version` –
  unabhängig von der Service-Version.
- **Fehler-Schemas pro Statuscode.** Die `errors`-Map eines `MethodContract`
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

## Rollout-Kompatibilität von Responses (`checkResponseCompatibility`) {#response-rollout-compatibility}

Bevor Sie eine Änderung am Response-Schema über unabhängig deployte Reader und
Provider hinweg ausrollen oder zurückrollen, prüfen Sie die Rollout-Reihenfolge mit
`checkResponseCompatibility({ current, next })` aus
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

Jedes Sample wird vor der Validierung mittels `structuredClone` geklont, sodass Schemas
keine Fixtures mutieren können; ein Schema, das die Samples seiner eigenen Version ablehnt,
wirft sofort einen Fehler. Verwenden Sie `result.rollout` und `result.rollback` in Release-Gates,
um zu bestätigen, ob Reader oder Provider zuerst deployt werden müssen oder ob eine Änderung
`blocked` ist und eine mehrstufige Erweiterung erfordert.

## Vordefinierte Vertragsvorlagen {#predefined-contract-templates}

Der Namespace `Contracts` liefert fertige Strukturen mit:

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

Für einen vollständig benutzerdefinierten Vertrag gibt es außerdem das Fluent-API `contractBuilder()`:
`contractBuilder().method(name, mc).withMetadata({ … }).build()`.

## Fehler-Schemas pro Statuscode {#per-status-error-schemas}

Ein `MethodContract` kann die Fehler-Payload für jeden Status deklarieren (das
Feld `errors` ist ein `Record<number, ZodSchema>` — HTTP-Status → Payload-Schema):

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

Diese Schemas sind *typisierte Verträge für die von Ihnen ausgelösten Fehler*, kein
automatischer Interceptor. Werfen Sie einen vertragsvalidierten Fehler mit
`ContractError.create(contract, method, status, payload)` — diese Methode schlägt
das Schema für diese Kombination aus Methode und Status nach und parst `payload` dagegen,
sodass eine fehlerhafte Fehler-Payload sofort an der Quelle fehlschlägt:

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

Der statische Typ von `payload` wird über `ContractTypes.Errors` aus dem Vertrag
abgeleitet, sodass ein nicht aufgeführter Status oder eine Payload, die nicht dem
Schema entspricht, zu einem Compile-Time-Fehler führt.

## Wann `@Validate` vs. `@Contract` verwenden {#when-to-use-validate-vs-contract}

Beide Decorators verwenden **dieselbe `MethodContract`-Struktur** — `@Validate`
nimmt einen einzelnen `MethodContract` entgegen und `@Contract` eine Map davon. In `v0.4.48`
wird jedoch nur **`@Contract`** auf Klassenebene automatisch vom Netron-RPC-Dispatching
durchgesetzt (und zwar nur für `input`); **`@Validate`**, `@ValidateInput`,
`@ValidateOutput` auf Methodenebene sowie `output`/`stream`-Prüfungen erfordern das Umschließen mit
`new ValidationMiddleware(new ValidationEngine())` (`applyToInstance` /
`wrapService` / `wrapMethod`).

| Verwenden Sie `@Validate(mc)` (Methode), wenn …        | Verwenden Sie `@Contract(c)` (Klasse), wenn …            |
| ------------------------------------------------------ | -------------------------------------------------------- |
| Sie den Service mit `ValidationMiddleware` umschließen | Sie automatische Netron-RPC-Input-Validierung wünschen   |
| Sie eine einzelne Methode direkt vor Ort annotieren möchten | Sie einen einzigen Vertrag für viele Methoden möchten |
| Das Schema lokal zu dieser Methode gehört              | Sie einen einzelnen wiederverwendbaren, versionierten Vertrag möchten |
| Sie zusätzlich `output`- oder `stream`-Validierung benötigen | Sie serverseitige HTTP-OpenAPI-Metadaten wünschen   |

`@Validate` ist der Methoden-Decorator für einzelne Methoden; `@Contract` ist der
serviceweite Klassen-Decorator. Wenn `ValidationMiddleware` ausgeführt wird und beide
vorhanden sind, gewinnt `@Validate` auf Methodenebene für diese Methode (die Middleware
prüft `validation:method` vor dem Klassenvertrag). Die Komfort-Aliase
`@ValidateInput(schema)` und `@ValidateOutput(schema)` umschließen `@Validate`
für reine Input- bzw. reine Output-Fälle.

## Output-Validierung {#output-validation}

Wenn ein `MethodContract` `output` deklariert **und** der Service mit
`new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)`
(oder `wrapService(instance, contract)`) umschlossen ist, wird der Rückgabewert validiert
(sowohl in Dev als auch in Prod; das Netron-RPC-Dispatching selbst validiert nur `input`). Die Kosten sind
gering, aber ungleich null (~1µs pro Objekt). Es gibt kein eingebautes Umgebungs-Toggle-Feld
am Vertrag; steuern Sie dies bei Bedarf selbst (z. B. `output` außerhalb von Dev weglassen
oder über `options`), falls Profiling zeigt, dass es relevant ist. Die Output-Validierung fängt Fehler ab,
die sonst als protokollinkompatible Responses ausgeliefert würden.

## Anti-Patterns {#anti-patterns}

- **Schemas inline an jeder Methode definieren.** Definieren Sie Schemas einmalig (in einer
  `schemas.ts`-Datei) und importieren Sie sie. Inline-Schemas führen zu Abweichungen
  zwischen Server und Client.
- **Outputs jeder Methode validieren.** Beschränken Sie Output-Schemas auf
  `@Public`-Methoden. Interne Methoden sind durch TypeScript typisiert;
  Laufzeitvalidierung erzeugt dort Overhead ohne Nutzen.
