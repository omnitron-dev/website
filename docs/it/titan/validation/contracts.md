---
sidebar_position: 2
id: "it/titan/validation/contracts"
slug: "/it/docs/titan/validation/contracts"
title: "Contratti"
description: "Contratti di metodo — associa schemi di input e output in un'unica dichiarazione."
locale: "it"
canonicalId: "titan/validation/contracts"
canonicalSha256: "44707a55327c4f7c"
---

# Contratti {#contracts}

Un `Contract` raggruppa gli schemi di input/output per singolo metodo (oltre a eventuali
metadati opzionali) per un intero servizio. `@Contract` lo applica alla **classe** del
servizio, mappando ogni nome di metodo al relativo `{ input, output, … }`.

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
Ecco cosa accade quando il contratto viene applicato — il `ValidationMiddleware`
avvolge ogni metodo il cui contratto dichiara un `input` o un `output`
(`src/validation/validation-middleware.ts`):

1. **Validazione dell'input.** Il primo argomento viene analizzato rispetto
   all'`input` del metodo prima dell'esecuzione del corpo del metodo. Eventuali errori
   sollevano `ValidationError` (stato 422).
2. **Validazione dell'output.** Il valore di ritorno viene analizzato rispetto
   all'`output` dopo l'esecuzione del corpo del metodo. Eventuali errori sollevano la
   stessa `ValidationError` — la validazione dell'output segue esattamente lo stesso
   percorso `validateAsync` dell'input. Per un metodo `stream`, ogni elemento
   prodotto viene validato rispetto a `output`.
3. **Esposizione dei metadati.** Il decoratore salva il contratto nei metadati
   di reflection (`validation:contract`) e lo unisce ai metadati `netron:service`
   del servizio, così che i client (e la console di Omnitron) possano
   ispezionarlo.

## Perché usare i contratti e non solo gli schemi {#why-contracts-not-just-schemas}

Un decoratore `@Validate(mc)` a livello di metodo valida un singolo metodo sul posto. Un
decoratore `@Contract` a livello di classe aggiunge:

- **Un unico oggetto contratto per l'intero servizio.** Definisci `input`/`output`
  di ogni metodo in un'unica mappa, importala e riutilizzala sul client.
- **Validazione dell'output al confine del servizio.** Intercetta bug come "ho
  restituito `undefined` quando avevo promesso un `User`" prima che il valore lasci
  il servizio. (Viene eseguita sia in sviluppo che in produzione — vedi sotto.)
- **Introspezione del formato wire.** Poiché il contratto è salvato nei metadati
  del servizio, la console di Omnitron può renderizzarlo per qualsiasi
  servizio registrato.
- **Gestione delle versioni.** Un contratto contiene metadati tra cui `version`,
  affiancati alla versione del servizio.
- **Schemi di errore per codice di stato.** La mappa `errors` di un `MethodContract`
  associa uno schema Zod a ciascuno stato HTTP che il metodo può restituire.

## Gestione delle versioni {#versioning}

La proprietà `version` di un contratto risiede nei suoi metadati, indipendentemente dalla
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

## Template di contratto predefiniti {#predefined-contract-templates}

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

Per un contratto completamente personalizzato è disponibile anche il builder fluido
`contractBuilder()`:
`contractBuilder().method(name, mc).withMetadata({ … }).build()`.

## Schemi di errore per codice di stato {#per-status-error-schemas}

Un `MethodContract` può dichiarare il payload di errore per ciascun codice di stato (il
campo `errors` è `Record<number, ZodSchema>` — stato HTTP → schema del
payload):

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
intercettore automatico. Solleva un errore validato dal contratto con
`ContractError.create(contract, method, status, payload)` — cerca lo
schema per quella coppia metodo+stato e analizza `payload` rispetto a esso,
in modo che un payload di errore malformato fallisca immediatamente alla sorgente:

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
corrisponde allo schema genera un errore in fase di compilazione.

## Quando usare `@Validate` rispetto a `@Contract` {#when-to-use-validate-vs-contract}

Entrambi i decoratori condividono la **stessa struttura `MethodContract`** — `@Validate`
accetta un singolo `MethodContract` e `@Contract` ne accetta una mappa. La scelta
non riguarda quindi *quali funzionalità di validazione* ottieni (entrambi supportano
`input`, `output`, `errors`, `stream`, `options`), ma *dove
risiede lo schema* e se desideri un unico oggetto contratto dotato di nome,
versionato e ispezionabile.

| Usa `@Validate(mc)` (metodo) quando …                  | Usa `@Contract(c)` (classe) quando …                        |
| ------------------------------------------------------ | ----------------------------------------------------------- |
| Vuoi annotare un singolo metodo sul posto              | Vuoi un unico contratto che copra più metodi                |
| Lo schema è locale a quel metodo                       | Vuoi un unico oggetto contratto riutilizzabile              |
| Non ti serve un contratto con nome o versionato        | Il contratto è stabile e merita di essere versionato        |
| La superficie del contratto è ridotta / ad hoc         | Client e console devono ispezionare l'intera API            |

`@Validate` è il decoratore per singolo metodo; `@Contract` è il
decoratore di classe valido per l'intero servizio. Quando sono presenti entrambi,
`@Validate` a livello di metodo ha la precedenza per quel metodo (il middleware controlla
`validation:method` prima del contratto di classe). Gli alias di comodo
`@ValidateInput(schema)` e `@ValidateOutput(schema)` avvolgono `@Validate`
per i casi di solo input o solo output.

## Validazione dell'output {#output-validation}

Quando un `MethodContract` dichiara `output`, il valore di ritorno viene
validato (sia in sviluppo che in produzione). Il costo è contenuto ma non nullo
(~1µs per oggetto). Non esiste un campo di attivazione integrato per ambiente
sul contratto; gestisci il controllo manualmente (ad es. omettendo `output` fuori dallo sviluppo, oppure
tramite `options`) se il profiling mostra che è rilevante. La validazione dell'output
intercetta bug che altrimenti verrebbero inviati come risposte incompatibili con il formato wire.

## Anti-pattern {#anti-patterns}

- **Schemi inline su ogni metodo.** Definisci gli schemi una sola volta (in un
  file `schemas.ts`) e importali. Gli schemi inline causano disallineamenti
  tra server e client.
- **Validare gli output di ogni metodo.** Riserva gli schemi di output ai
  metodi `@Public`. I metodi interni sono tipizzati da TypeScript;
  la validazione a runtime in quei casi aggiunge overhead senza benefici.
