---
sidebar_position: 1
id: "it/titan/validation/overview"
slug: "/it/docs/titan/validation/overview"
title: "Validazione"
description: "Validazione degli input basata su schemi al confine del servizio."
locale: "it"
canonicalId: "titan/validation/overview"
canonicalSha256: "ce52c913af4b15cd"
---

# Validazione {#validation}

Il compito di un servizio è potersi fidare dei propri input. Per farlo,
il framework deve conoscere la *forma* che gli input dovrebbero avere.
Il sistema di validazione di Titan utilizza schemi Zod al confine del
servizio: dichiarativo, veloce e type-safe.

## Cosa valida Titan {#what-titan-validates}

Per impostazione predefinita, **solo ciò che gli chiedi**. Titan non valida
automaticamente ogni parametro: ciò costringerebbe ogni metodo ad avere uno
schema anche quando il type system offre già le dovute garanzie.

Dove la validazione conviene:

| Confine                                                      | Valida    |
| ------------------------------------------------------------ | --------- |
| Metodo `@Public` chiamato da un client Netron                | Sì        |
| Metodo interno chiamato in-process da un altro `@Service`    | Opzionale |
| Helper privato all'interno di una classe                     | No        |
| Parametri del costruttore                                    | No        |

La regola generale: valida ai *confini di fiducia*. Un metodo `@Public`
rappresenta il confine di fiducia canonico; ciò che attraversa la rete
non è attendibile finché non viene analizzato rispetto a uno schema.

## L'esempio minimo {#the-minimal-example}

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

`@Validate` valida il **primo argomento** del metodo rispetto a
`input`. Per i casi comuni esistono le forme abbreviate
`@ValidateInput(schema, options?)` e `@ValidateOutput(schema, options?)`.

Il corpo di `create` viene eseguito solo se l'input supera la validazione.
In caso contrario, il chiamante riceve un `ValidationError` tipizzato con
i messaggi di errore a livello di campo dello schema.

## Come viene eseguita la validazione {#how-validation-runs}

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

La validazione avviene **prima** del corpo del metodo, come parte del
dispatch della chiamata Netron:

1. Il livello di trasporto riceve i byte.
2. msgpack decodifica nell'oggetto degli argomenti della chiamata.
3. `@Validate({ input })` (o un `@Contract` a livello di classe) esegue
   lo schema sul primo argomento del metodo.
4. In caso di successo: il valore analizzato (ed eventualmente trasformato)
   sostituisce l'input grezzo. Il corpo del metodo viene eseguito con il
   valore attendibile.
5. In caso di fallimento: un `ValidationError` viene restituito al client.
   Il corpo del metodo non viene eseguito.

Lo schema viene **pre-compilato** al momento del decoratore, non a ogni
chiamata. L'overhead di validazione per chiamata è dell'ordine dei
microsecondi per schemi tipici.

## Cosa puoi esprimere {#what-you-can-express}

Zod ti mette a disposizione un set completo di strumenti:

- Tipi primitivi (`string`, `number`, `boolean`, `date`).
- Tipi composti (`object`, `array`, `tuple`, `union`, `intersection`).
- Raffinamenti (`min`, `max`, `regex`, `email`, predicati personalizzati).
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

Il tipo TypeScript `z.infer<typeof OrderSchema>` è il tipo che il corpo
del metodo vede.

## Opzioni del risultato della validazione {#validation-result-options}

Il comportamento è controllato dalle `options` del contratto
(`ValidationOptions`). Il campo `mode` decide come vengono gestite le
chiavi sconosciute:

```typescript
@Validate({ input: Schema, options: { mode: 'strip' } })        // unknown keys dropped
@Validate({ input: Schema, options: { mode: 'passthrough' } })  // unknown keys preserved
@Validate({ input: Schema, options: { mode: 'strict' } })       // unknown keys rejected
```

Altre `ValidationOptions` includono `abortEarly`, `coerce`,
`errorFormat` (`'simple' | 'detailed'`), `errorMap` e
`cacheValidators`. Il comportamento predefinito esatto dipende dallo schema
(un semplice `z.object` rimuove le chiavi sconosciute a meno che non sia
applicato `.strict()`/`.passthrough()`); per le API in produzione, sii
esplicito.

## Approfondisci {#read-on}

| Pagina                                            | Quando leggerla                                                |
| ------------------------------------------------- | -------------------------------------------------------------- |
| [Contratti](./contracts.md)                       | Schemi di input e output per singolo metodo come contratti     |
| [Gestione degli errori](./error-handling.md)      | Cosa vedono i client quando la validazione fallisce            |
