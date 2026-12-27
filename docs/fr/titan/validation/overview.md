---
sidebar_position: 1
id: "fr/titan/validation/overview"
slug: "/fr/docs/titan/validation/overview"
title: "Validation des entrées"
description: "Validation des entrées pilotée par schémas à la frontière des services."
locale: "fr"
canonicalId: "titan/validation/overview"
canonicalSha256: "ce52c913af4b15cd"
---

# Validation {#validation}

Le rôle d'un service est de pouvoir faire confiance à ses entrées. Pour cela, le framework doit connaître la *forme* que ces entrées sont censées avoir. Le système de validation de Titan s'appuie sur des schémas Zod à la frontière des services : déclaratif, rapide et sûr du point de vue des types.

## Ce que Titan valide {#what-titan-validates}

Par défaut, **uniquement ce que vous lui demandez**. Titan ne valide pas automatiquement chaque paramètre : cela obligerait chaque méthode à définir un schéma, même lorsque le système de types vous apporte déjà cette garantie.

Où la validation est utile :

| Frontière                                                                  | Valider   |
| -------------------------------------------------------------------------- | --------- |
| Méthode `@Public` appelée depuis un client Netron                          | Oui       |
| Méthode interne appelée depuis un autre `@Service` dans le même processus  | Optionnel |
| Méthode utilitaire privée au sein d'une classe                             | Non       |
| Paramètres du constructeur                                                 | Non       |

La règle générale : validez aux *frontières de confiance*. Une méthode `@Public` constitue la frontière de confiance canonique ; tout ce qui transite par le réseau est non fiable tant qu'il n'a pas été analysé à l'aide d'un schéma.

## L'exemple minimal {#the-minimal-example}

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

`@Validate` valide le **premier argument** de la méthode par rapport à `input`. Les raccourcis `@ValidateInput(schema, options?)` et `@ValidateOutput(schema, options?)` existent pour les cas courants.

Le corps de `create` ne s'exécute que si l'entrée réussit la validation. Dans le cas contraire, l'appelant reçoit une erreur typée `ValidationError` contenant les messages d'erreur par champ issus du schéma.

## Fonctionnement de la validation {#how-validation-runs}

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

La validation s'effectue **avant** l'exécution du corps de la méthode, dans le cadre de la distribution des appels Netron :

1. La couche de transport reçoit les octets.
2. msgpack décode les données vers l'objet d'arguments de l'appel.
3. `@Validate({ input })` (ou un décorateur `@Contract` au niveau de la classe) applique le schéma sur le premier argument de la méthode.
4. En cas de succès : la valeur analysée (et éventuellement transformée) remplace l'entrée brute. Le corps de la méthode s'exécute avec cette valeur fiable.
5. En cas d'échec : une `ValidationError` est renvoyée au client. Le corps de la méthode ne s'exécute pas.

Le schéma est **précompilé** lors de l'application du décorateur, et non à chaque appel. Le surcoût de validation par appel est de l'ordre de la microseconde pour des schémas typiques.

## Ce que vous pouvez exprimer {#what-you-can-express}

Zod met à votre disposition toute sa boîte à outils :

- Types primitifs (`string`, `number`, `boolean`, `date`).
- Types composites (`object`, `array`, `tuple`, `union`, `intersection`).
- Raffinements (`min`, `max`, `regex`, `email`, prédicats personnalisés).
- Transformations (`trim`, `toLowerCase`, fonctions de mapping personnalisées).
- Unions discriminées (`z.discriminatedUnion`).
- Schémas récursifs (`z.lazy`).
- Types marqués (`.brand<'UserId'>`).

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

Le type TypeScript `z.infer<typeof OrderSchema>` est celui que reçoit le corps de votre méthode.

## Options du résultat de validation {#validation-result-options}

Le comportement est contrôlé par le champ `options` du contrat (`ValidationOptions`). Le champ `mode` détermine comment les clés inconnues sont traitées :

```typescript
@Validate({ input: Schema, options: { mode: 'strip' } })        // unknown keys dropped
@Validate({ input: Schema, options: { mode: 'passthrough' } })  // unknown keys preserved
@Validate({ input: Schema, options: { mode: 'strict' } })       // unknown keys rejected
```

Les autres options de `ValidationOptions` incluent `abortEarly`, `coerce`, `errorFormat` (`'simple' | 'detailed'`), `errorMap` et `cacheValidators`. Le comportement exact par défaut dépend du schéma (un simple `z.object` supprime les clés inconnues sauf si `.strict()`/`.passthrough()` est appliqué) ; pour les API en production, soyez explicite.

## Pour aller plus loin {#read-on}

| Page                                               | Quand la consulter                                                 |
| -------------------------------------------------- | ------------------------------------------------------------------ |
| [Contrats](./contracts.md)                         | Schémas d'entrée et de sortie par méthode sous forme de contrats   |
| [Gestion des erreurs](./error-handling.md)         | Ce que reçoivent les clients lorsque la validation échoue          |
