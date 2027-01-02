---
sidebar_position: 1
id: "it/titan/validation/overview"
slug: "/it/docs/titan/validation/overview"
title: "Validazione"
description: "Validazione dell'input basata su schemi al confine del servizio."
locale: "it"
canonicalId: "titan/validation/overview"
canonicalSha256: "9a2e8d464d062b81"
---

# Validazione {#validation}

Il compito di un servizio è potersi fidare dei propri input. Per farlo, il framework
deve conoscere la *struttura* che gli input dovrebbero avere. Il sistema di
validazione di Titan utilizza gli schemi Zod al confine del servizio:
dichiarativo, veloce e type-safe.

## Cosa valida Titan {#what-titan-validates}

Per impostazione predefinita, **solo ciò che gli chiedi di validare**. Titan non valida automaticamente
ogni parametro: ciò costringerebbe ogni metodo ad avere uno schema anche
quando il type system ti fornisce già questa garanzia.

Dove conviene validare:

| Confine                                                  | Validazione |
| -------------------------------------------------------- | ----------- |
| Metodo `@Public` chiamato da un client Netron            | Sì          |
| Metodo interno chiamato da un altro `@Service` in-process | Opzionale   |
| Helper privato all'interno di una classe                 | No          |
| Parametri del costruttore                                | No          |

La regola generale è: valida ai *confini di fiducia* (*trust boundary*). Un metodo `@Public`
rappresenta il confine di fiducia canonico; ciò che viaggia in rete non è attendibile
finché non viene analizzato rispetto a uno schema.

## L'esempio minimo {#the-minimal-example}

Il dispatch automatico RPC di Netron valida gli **schemi `input` dichiarati tramite un
`@Contract(...)` a livello di classe** posizionato **sopra** `@Service(...)` (oppure passato come
`@Service({ name, version, contract })`):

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

Quando la validazione automatica dell'input di `@Contract` fallisce in una chiamata RPC Netron, il
corpo del metodo non viene eseguito e Netron lancia un `TitanError` con codice
`INVALID_ARGUMENT` (`400`, con i dettagli dei campi inclusi solo quando
`NODE_ENV === 'development'` per evitare di esporre lo schema).

### `@Validate` a livello di metodo e `ValidationMiddleware` {#method-level-validate-and-validationmiddleware}

I decoratori di metodo `@Validate({ input?, output?, options? })`,
`@ValidateInput(schema, options?)` e `@ValidateOutput(schema, options?)`
registrano i metadati di validazione sul metodo, ma **il dispatch RPC di Netron non
invoca automaticamente `ValidationMiddleware` nella `v0.4.47`**. Per applicare la validazione di
`@Validate`, `@ValidateInput`, `@ValidateOutput` oppure la validazione di `output` /
`stream` del contratto (che lancia `ValidationError`, stato `422`), istanzia
`new ValidationMiddleware(new ValidationEngine())` da
`@omnitron-dev/titan/validation` e chiama `applyToInstance(instance)` /
`wrapService(instance, contract)` (oppure `wrapMethod(instance, method, middleware.getMethodContract(instance, method))`
per i metodi che usano solo `@Validate`):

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

## Come viene eseguita la validazione {#how-validation-runs}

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

Per il dispatch automatico RPC di Netron:

1. Il trasporto riceve i byte.
2. msgpack decodifica i dati nell'elenco degli argomenti della chiamata.
3. Netron cerca la voce `@Contract` a livello di classe per il metodo
   (`validateMethodInput`) e analizza il primo argomento rispetto a `contract.input`.
4. In caso di successo: il valore analizzato viene passato al corpo del metodo.
5. In caso di fallimento: Netron lancia `TitanError` (`ErrorCode.INVALID_ARGUMENT` / `400`).
   Il corpo del metodo non viene eseguito.

Se desideri eseguire anche i decoratori `@Validate`, gli schemi `output` o la validazione
dei chunk `stream`, avvolgi il servizio con
`new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)`
(oppure `wrapService(instance, contract)` / `wrapMethod(...)`): questo wrapper
esegue la validazione prima/dopo il corpo del metodo e lancia `ValidationError` (`422`).
`ValidationEngine` memorizza nella cache i validatori compilati incondizionatamente dopo il primo utilizzo.

## Cosa puoi esprimere {#what-you-can-express}

Zod ti offre l'intero set di strumenti:

- Tipi primitivi (`string`, `number`, `boolean`, `date`).
- Tipi composti (`object`, `array`, `tuple`, `union`, `intersection`).
- Affinamenti (`min`, `max`, `regex`, `email`, predicati personalizzati).
- Trasformazioni (`trim`, `toLowerCase`, mappature personalizzate).
- Unioni discriminate (`z.discriminatedUnion`).
- Schemi ricorsivi (`z.lazy`).
- Tipi branded (`.brand<'UserId'>`).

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

Il tipo TypeScript `z.infer<typeof OrderSchema>` è il tipo che
riceve il corpo del tuo metodo.

## Opzioni del risultato di validazione {#validation-result-options}

Il comportamento è controllato dalle `options` del contratto
(`ValidationOptions`). Il campo `mode` decide come vengono
trattate le chiavi sconosciute:

```typescript
@Validate({ input: Schema, options: { mode: 'strip' } })        // unknown keys dropped
@Validate({ input: Schema, options: { mode: 'passthrough' } })  // unknown keys preserved
@Validate({ input: Schema, options: { mode: 'strict' } })       // unknown keys rejected
```

Altri campi attivi di `ValidationOptions` includono `abortEarly`, `coerce` ed
`errorFormat` (`'simple' | 'detailed'`). Nella `v0.4.47`, `cacheValidators`,
`lazyCompilation` ed `errorMap` per chiamata esistono sul tipo ma sono no-op a
runtime: i validatori compilati vengono memorizzati nella cache incondizionatamente e le mappe di errore
personalizzate devono essere registrate globalmente con `z.setErrorMap(...)`. Il comportamento predefinito esatto
per le chiavi sconosciute dipende dallo schema (un semplice `z.object` rimuove le chiavi sconosciute a meno che
non vengano applicati `.strict()` / `.passthrough()`); per le API di produzione, è bene essere espliciti.

## Approfondimenti {#read-on}

| Pagina                                            | Quando leggerla                                             |
| ------------------------------------------------- | ----------------------------------------------------------- |
| [Contratti](./contracts.md)                       | Schemi di input e output per singolo metodo come contratti  |
| [Gestione degli errori](./error-handling.md)      | Cosa vedono i client quando la validazione fallisce         |
