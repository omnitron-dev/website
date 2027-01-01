---
sidebar_position: 2
id: "it/titan/validation/contracts"
slug: "/it/docs/titan/validation/contracts"
title: "Contratti"
description: "Contratti di metodo — associa schemi di input e output in un'unica dichiarazione."
locale: "it"
canonicalId: "titan/validation/contracts"
canonicalSha256: "effc5e2ffd288602"
---

# Contratti {#contracts}

Un `Contract` raggruppa gli schemi di input/output per singolo metodo (oltre a
metadati opzionali) per un intero servizio. `@Contract` lo applica alla
**classe** del servizio, mappando il nome di ciascun metodo al relativo `{ input, output, … }`.

## Struttura di base {#basic-shape}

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

Ogni `MethodContract` può dichiarare `input`, `output`,
`errors` (un `Record<httpStatus, ZodSchema>`), `stream`, `options`
(`ValidationOptions`) e un'estensione `http`
(`{ status?, contentType?, streaming?, responseHeaders?, openapi? }`).
Cosa succede quando il contratto viene applicato — `ValidationMiddleware`
avvolge ogni metodo il cui contratto dichiara un `input` o un `output`
(`src/validation/validation-middleware.ts`):

1. **Validazione dell'input.** Il primo argomento viene analizzato rispetto
   all'`input` del metodo prima che il corpo del metodo venga eseguito. I fallimenti generano
   `ValidationError` (stato 422).
2. **Validazione dell'output.** Il valore restituito viene analizzato rispetto
   a `output` dopo l'esecuzione del corpo del metodo. I fallimenti generano lo stesso
   `ValidationError` — la validazione dell'output segue lo stesso identico
   percorso `validateAsync` dell'input. Per un metodo `stream`, ogni elemento
   prodotto viene validato rispetto a `output`.
3. **Esposizione dei metadati.** Il decoratore memorizza il contratto nei
   metadati di reflection (`validation:contract`) e lo fonde nei
   metadati `netron:service` del servizio, così che i client (e la console
   Omnitron) possano ispezionarlo.

## Perché usare i contratti, non solo gli schemi {#why-contracts-not-just-schemas}

Un decoratore `@Validate(mc)` a livello di metodo valida un singolo metodo sul posto. Un
`@Contract` a livello di classe aggiunge:

- **Un unico oggetto contratto per l'intero servizio.** Definisci `input`/`output` di ogni metodo
  in un'unica mappa, importalo e riutilizzalo sul client.
- **Validazione dell'output al confine.** Intercetta bug del tipo "Ho restituito
  `undefined` quando avevo promesso un `User`" prima che il valore lasci
  il servizio. (Viene eseguita sia in dev che in prod — vedi sotto.)
- **Introspezione del formato wire.** Poiché il contratto è memorizzato nei
  metadati del servizio, la console Omnitron può visualizzarlo per qualsiasi
  servizio registrato.
- **Versioning.** Un contratto trasporta metadati incluso `version`,
  insieme alla versione del servizio.
- **Schemi di errore per singolo stato.** La mappa `errors` di un `MethodContract`
  associa uno schema Zod a ciascuno stato HTTP che il metodo può restituire.

## Versioning {#versioning}

La `version` di un contratto risiede nei suoi metadati, indipendentemente dalla
versione del servizio:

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

## Compatibilità di rollout delle risposte (`checkResponseCompatibility`) {#response-rollout-compatibility}

Prima di distribuire o eseguire il rollback di una modifica allo schema di risposta tra
lettori e provider distribuiti in modo indipendente, verifica l'ordine di rollout con
`checkResponseCompatibility({ current, next })` da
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

Ogni campione viene clonato tramite `structuredClone` prima della validazione in modo che gli schemi non possano
mutare le fixture; uno schema che rifiuta i campioni della propria versione genera immediatamente
un errore. Usa `result.rollout` e `result.rollback` nei gate di rilascio per
confermare se debbano essere distribuiti prima i lettori o i provider, oppure se una modifica sia
`blocked` e richieda un'espansione in più passaggi.

## Modelli di contratto predefiniti {#predefined-contract-templates}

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

Per un contratto completamente personalizzato è disponibile anche il builder fluido `contractBuilder()`:
`contractBuilder().method(name, mc).withMetadata({ … }).build()`.

## Schemi di errore per singolo stato {#per-status-error-schemas}

Un `MethodContract` può dichiarare il payload di errore per ciascuno stato (il
campo `errors` è `Record<number, ZodSchema>` — stato HTTP → schema
del payload):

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

Questi schemi sono *contratti tipizzati per gli errori che emetti*, non un
interceptor automatico. Lancia un errore validato dal contratto con
`ContractError.create(contract, method, status, payload)` — cerca
lo schema per quel metodo+stato e analizza `payload` rispetto a esso,
così un payload di errore malformato fallisce subito all'origine:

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

Il tipo statico di `payload` viene inferito dal contratto tramite
`ContractTypes.Errors`, quindi uno stato non elencato o un payload che non
corrisponde allo schema costituisce un errore a tempo di compilazione.

## Quando usare `@Validate` vs `@Contract` {#when-to-use-validate-vs-contract}

Entrambi i decoratori utilizzano la **stessa struttura `MethodContract`** — `@Validate`
accetta un singolo `MethodContract` e `@Contract` ne accetta una mappa. Quindi la
scelta non riguarda *quali funzionalità di validazione* ottieni (entrambi supportano
`input`, `output`, `errors`, `stream`, `options`); riguarda *dove
risiede lo schema* e se desideri un unico oggetto contratto nominato, versionato e
ispezionabile.

| Usa `@Validate(mc)` (metodo) quando …                | Usa `@Contract(c)` (classe) quando …                 |
| ---------------------------------------------------- | ---------------------------------------------------- |
| Vuoi annotare un singolo metodo sul posto            | Vuoi un unico contratto che copra molti metodi       |
| Lo schema è locale a quel metodo                     | Vuoi un singolo oggetto contratto riutilizzabile     |
| Non ti serve un contratto nominato/versionato        | Il contratto è stabile e merita il versioning        |
| La superficie del contratto è ridotta / ad hoc       | I client/la console devono ispezionare l'intera API  |

`@Validate` è il decoratore per singolo metodo; `@Contract` è il
decoratore di classe a livello di servizio. Quando entrambi sono presenti,
`@Validate` a livello di metodo prevale per quel metodo (il middleware controlla
`validation:method` prima del contratto di classe). Gli alias di comodo
`@ValidateInput(schema)` e `@ValidateOutput(schema)` incapsulano `@Validate`
per i casi solo input / solo output.

## Validazione dell'output {#output-validation}

Quando un `MethodContract` dichiara `output`, il valore restituito viene
validato (sia in dev che in prod). Il costo è ridotto ma non nullo
(~1µs per oggetto). Non esiste un campo toggle per ambiente integrato
nel contratto; gestiscilo manualmente (ad es. omettendo `output` fuori da dev, oppure
tramite `options`) se il profiling mostra che fa la differenza. La validazione dell'output
intercetta bug che altrimenti verrebbero rilasciati come risposte incompatibili sul formato wire.

## Anti-pattern {#anti-patterns}

- **Schemi inline su ogni metodo.** Definisci gli schemi una volta sola (in un
  file `schemas.ts`) e importali. Gli schemi inline portano a divergenze
  tra server e client.
- **Validare gli output di ogni metodo.** Riserva gli schemi di output ai
  metodi `@Public`. I metodi interni sono tipizzati da TypeScript;
  la validazione a runtime lì è solo overhead senza alcun beneficio.
