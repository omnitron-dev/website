---
sidebar_position: 2
id: "it/titan/validation/contracts"
slug: "/it/docs/titan/validation/contracts"
title: "Contratti"
description: "Contratti di metodo — associa schemi di input e output in un'unica dichiarazione."
locale: "it"
canonicalId: "titan/validation/contracts"
canonicalSha256: "e53df0dfc3e42e68"
---

# Contratti {#contracts}

Un `Contract` raggruppa gli schemi di input/output per singolo metodo (più metadati opzionali) per un intero servizio. `@Contract` lo applica alla **classe** del servizio, associando ogni nome di metodo al proprio `{ input, output, … }`.

## Struttura di base {#basic-shape}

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

:::caution{title="L'ordine dei decoratori è importante su WebSocket / TCP / Unix"}
TypeScript esegue i decoratori di classe dal basso verso l'alto e `@Contract` effettua il merge nei metadati `'netron:service'` solo quando `'netron:service'` esiste già. Posizionare `@Contract(...)` **sotto** `@Service(...)` permette a `@Service` di sovrascrivere `'netron:service'` con `contract: undefined`: HTTP ripiega su `'validation:contract'`, ma WebSocket, TCP e Unix (`RemotePeer`) leggono solo `stub.definition.meta` e salteranno silenziosamente la validazione. Posiziona sempre `@Contract(...)` **sopra** `@Service(...)` oppure passa `@Service({ name, version, contract })`.
:::

Ogni `MethodContract` può dichiarare `input`, `output`, `errors` (un `Record<httpStatus, ZodSchema>`), `stream`, `options` (`ValidationOptions`) e un'estensione `http` (`{ status?, contentType?, streaming?, responseHeaders?, openapi? }`). L'applicazione a runtime si suddivide su due livelli nella `v0.4.48`:

1. **Validazione automatica dell'input RPC di Netron (`validateMethodInput`).** Su ogni chiamata RPC in ingresso via HTTP, WebSocket, TCP e Unix, Netron analizza il primo argomento rispetto allo schema `input` del metodo prima di invocare l'handler. In caso di errore viene lanciato un `TitanError` con `ErrorCode.INVALID_ARGUMENT` (stato `400`, con `details.fields` incluso solo quando `NODE_ENV === 'development'`). Netron **non** esegue automaticamente la validazione di `output` o `stream`.
2. **Applicazione completa tramite `ValidationMiddleware` (`applyToInstance` / `wrapService`).** Avvolgere un'istanza del servizio con `new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)` (o `wrapService(instance, UsersContract)`) da `@omnitron-dev/titan/validation` applica la validazione di `input`, `output` e dei chunk di `stream` (e `wrapMethod(instance, method, middleware.getMethodContract(instance, method))` applica i decoratori `@Validate` a livello di metodo), lanciando un `ValidationError` (stato `422`) in caso di errore.
3. **Esposizione dei metadati lato server.** `@Contract` memorizza il contratto in `validation:contract` e lo unisce a `netron:service` per il dispatch lato server e la generazione HTTP OpenAPI. Poiché gli schemi Zod non sono serializzabili in msgpack, `publicServiceMetadata` rimuove esplicitamente `contract` prima di inviare le definizioni dei servizi sul wire binario di Netron.

## Perché usare i contratti, non solo gli schemi {#why-contracts-not-just-schemas}

Un `@Validate(mc)` a livello di metodo registra i metadati per `ValidationMiddleware` direttamente su un singolo metodo. Un `@Contract` a livello di classe aggiunge:

- **Validazione automatica dell'input RPC di Netron.** Integrata direttamente nel dispatch HTTP, WebSocket, TCP e Unix senza dover avvolgere manualmente l'istanza.
- **Un unico oggetto contratto per l'intero servizio.** Definisci `input`/`output` di ogni metodo in una singola mappa, importala e riutilizzala sul client.
- **Validazione opzionale dell'output con `ValidationMiddleware`.** Quando il servizio è avvolto tramite `new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)` (o `wrapService(instance, contract)`), intercetta bug del tipo "ho restituito `undefined` quando avevo promesso un `User`" prima che il valore lasci il servizio.
- **Metadati OpenAPI e di introspezione lato server.** Memorizzati nella definizione del servizio lato server (rimossi dalle definizioni binarie sul wire Netron poiché gli schemi Zod non sono serializzabili in msgpack).
- **Versionamento.** Un contratto trasporta metadati che includono `version`, parallelamente alla versione del servizio.
- **Schemi di errore per stato HTTP.** La mappa `errors` di un `MethodContract` associa uno schema Zod a ogni stato HTTP che il metodo può restituire.

## Versionamento {#versioning}

La proprietà `version` di un contratto risiede nei suoi metadati, indipendentemente dalla versione del servizio:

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

## Compatibilità del rollout delle risposte (`checkResponseCompatibility`) {#response-rollout-compatibility}

Prima di distribuire (rollout) o ripristinare (rollback) una modifica allo schema di risposta tra reader e provider distribuiti in modo indipendente, verifica l'ordine di rilascio con `checkResponseCompatibility({ current, next })` da `@omnitron-dev/titan/validation` (`ResponseSamples`, `ResponseOrder`, `ResponseCompatibility`):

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

Ogni campione viene clonato tramite `structuredClone` prima della validazione in modo che gli schemi non possano mutare le fixture; uno schema che rifiuta i campioni della propria versione lancia immediatamente un errore. Usa `result.rollout` e `result.rollback` nei release gate per confermare se devono essere distribuiti prima i reader o i provider, oppure se una modifica è `blocked` e richiede un'espansione in più passaggi.

## Template di contratti predefiniti {#predefined-contract-templates}

Il namespace `Contracts` fornisce strutture pronte all'uso:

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

Per un contratto completamente personalizzato è disponibile anche l'API fluente `contractBuilder()`: `contractBuilder().method(name, mc).withMetadata({ … }).build()`.

## Schemi di errore per stato HTTP {#per-status-error-schemas}

Un `MethodContract` può dichiarare il payload di errore per ciascuno stato (il campo `errors` è `Record<number, ZodSchema>` — stato HTTP → schema del payload):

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

Questi schemi sono *contratti tipizzati per gli errori che emetti*, non un intercettore automatico. Lancia un errore validato dal contratto con `ContractError.create(contract, method, status, payload)` — cerca lo schema corrispondente a quel metodo+stato e analizza `payload` rispetto a esso, così un payload di errore malformato fallisce subito all'origine:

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

Il tipo statico di `payload` viene inferito dal contratto tramite `ContractTypes.Errors`, quindi uno stato non elencato o un payload che non corrisponde allo schema produce un errore a tempo di compilazione.

## Quando usare `@Validate` vs `@Contract` {#when-to-use-validate-vs-contract}

Entrambi i decoratori utilizzano la **stessa struttura `MethodContract`** — `@Validate` accetta un singolo `MethodContract` e `@Contract` accetta una mappa di essi. Nella `v0.4.48`, tuttavia, solo **`@Contract`** a livello di classe viene applicato automaticamente dal dispatch RPC di Netron (solo per `input`); **`@Validate`** a livello di metodo, `@ValidateInput`, `@ValidateOutput` e i controlli su `output`/`stream` richiedono di avvolgere il servizio con `new ValidationMiddleware(new ValidationEngine())` (`applyToInstance` / `wrapService` / `wrapMethod`).

| Usa `@Validate(mc)` (metodo) quando …                | Usa `@Contract(c)` (classe) quando …                     |
| ---------------------------------------------------- | -------------------------------------------------------- |
| Avvolgi il servizio con `ValidationMiddleware`       | Vuoi la validazione automatica dell'input RPC di Netron  |
| Vuoi annotare un singolo metodo sul posto            | Vuoi un unico contratto che copra più metodi             |
| Lo schema è locale a quel metodo                     | Vuoi un singolo contratto riutilizzabile e versionato    |
| Ti serve anche la validazione di `output` o `stream` | Vuoi metadati HTTP OpenAPI lato server                   |

`@Validate` è il decoratore di metodo per il singolo metodo; `@Contract` è il decoratore di classe per l'intero servizio. Quando `ValidationMiddleware` è in esecuzione e sono presenti entrambi, per quel metodo prevale `@Validate` a livello di metodo (il middleware controlla `validation:method` prima del contratto di classe). Gli alias di utilità `@ValidateInput(schema)` e `@ValidateOutput(schema)` avvolgono `@Validate` per i casi solo-input / solo-output.

## Validazione dell'output {#output-validation}

Quando un `MethodContract` dichiara `output` **e** il servizio è avvolto con `new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)` (o `wrapService(instance, contract)`), il valore restituito viene validato (sia in sviluppo sia in produzione; il dispatch RPC di Netron da solo valida unicamente `input`). Il costo è ridotto ma non nullo (~1µs per oggetto). Non esiste un campo di attivazione per ambiente integrato nel contratto; gestiscilo tu stesso (es. omettendo `output` fuori dallo sviluppo, oppure tramite `options`) se la profilazione mostra che incide. La validazione dell'output intercetta bug che altrimenti verrebbero inviati come risposte incompatibili sul wire.

## Anti-pattern {#anti-patterns}

- **Schemi inline su ogni metodo.** Definisci gli schemi una sola volta (in un file `schemas.ts`) e importali. Gli schemi inline portano a disallineamenti tra server e client.
- **Validare gli output di ogni metodo.** Riserva gli schemi di output ai metodi `@Public`. I metodi interni sono tipizzati da TypeScript; la validazione a runtime in quel caso introduce overhead senza alcun beneficio.
