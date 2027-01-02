---
sidebar_position: 1
id: "fr/titan/validation/overview"
slug: "/fr/docs/titan/validation/overview"
title: "Validation des entrées"
description: "Validation des entrées pilotée par schémas à la frontière des services."
locale: "fr"
canonicalId: "titan/validation/overview"
canonicalSha256: "1b2435235b6d89b9"
---

# Validation {#validation}

Le rôle d'un service est de pouvoir faire confiance à ses entrées. Pour cela, le framework doit connaître la *forme* que ces entrées sont censées avoir. Le système de validation de Titan s'appuie sur des schémas Zod à la frontière du service — une approche déclarative, rapide et sûre vis-à-vis des types.

## Ce que Titan valide {#what-titan-validates}

Par défaut, **uniquement ce que vous lui demandez**. Titan ne valide pas automatiquement chaque paramètre — cela vous obligerait à définir un schéma pour chaque méthode, même lorsque le système de types vous offre déjà cette garantie.

Là où la validation est utile :

| Frontière                                                                       | Valider   |
| ------------------------------------------------------------------------------- | --------- |
| Méthode `@Public` appelée depuis un client Netron                               | Oui       |
| Méthode interne appelée depuis un autre `@Service` dans le même processus       | Optionnel |
| Méthode utilitaire privée à l'intérieur d'une classe                            | Non       |
| Paramètres du constructeur                                                      | Non       |

La règle générale : validez aux *frontières de confiance*. Une méthode `@Public` constitue la frontière de confiance canonique ; tout ce qui transite sur le réseau n'est pas digne de confiance tant qu'il n'a pas été analysé à l'aide d'un schéma.

## L'exemple minimal {#the-minimal-example}

La répartition RPC automatique de Netron valide les **schémas `input` déclarés via un décorateur de classe `@Contract(...)`** placé **au-dessus** de `@Service(...)` (ou passé via `@Service({ name, version, contract })`) :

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

Lorsque la validation automatique d'entrée `@Contract` échoue lors d'un appel RPC Netron, le corps de la méthode n'est pas exécuté et Netron lève une erreur `TitanError` avec le code `INVALID_ARGUMENT` (`400`, les détails des champs n'étant inclus que lorsque `NODE_ENV === 'development'` afin d'éviter toute divulgation du schéma).

### `@Validate` au niveau méthode et `ValidationMiddleware` {#method-level-validate-and-validationmiddleware}

Les décorateurs de méthode `@Validate({ input?, output?, options? })`, `@ValidateInput(schema, options?)` et `@ValidateOutput(schema, options?)` enregistrent des métadonnées de validation sur la méthode, mais **la répartition RPC de Netron n'invoque pas automatiquement `ValidationMiddleware` dans la version `v0.4.48`**. Pour appliquer `@Validate`, `@ValidateInput`, `@ValidateOutput`, ou la validation `output` / `stream` d'un contrat (qui lève une `ValidationError`, statut `422`), instanciez `new ValidationMiddleware(new ValidationEngine())` depuis `@omnitron-dev/titan/validation` et appelez `applyToInstance(instance)` / `wrapService(instance, contract)` (ou `wrapMethod(instance, method, middleware.getMethodContract(instance, method))` pour les méthodes utilisant uniquement `@Validate`) :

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

## Déroulement de la validation {#how-validation-runs}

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

Pour la répartition RPC automatique de Netron :

1. La couche transport reçoit des octets.
2. msgpack les décode en la liste d'arguments de l'appel.
3. Netron recherche l'entrée `@Contract` de niveau classe pour la méthode (`validateMethodInput`) et analyse le premier argument par rapport à `contract.input`.
4. En cas de succès : la valeur analysée est transmise au corps de la méthode.
5. En cas d'échec : Netron lève `TitanError` (`ErrorCode.INVALID_ARGUMENT` / `400`). Le corps de la méthode n'est pas exécuté.

Si vous souhaitez également exécuter les décorateurs `@Validate`, les schémas `output` ou la validation des fragments `stream`, encapsulez le service avec `new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)` (ou `wrapService(instance, contract)` / `wrapMethod(...)`) — cet enrobage valide avant et après le corps de la méthode et lève une `ValidationError` (`422`). `ValidationEngine` met en cache les validateurs compilés de manière inconditionnelle après la première utilisation.

## Ce que vous pouvez exprimer {#what-you-can-express}

Zod vous offre la boîte à outils complète :

- Types primitifs (`string`, `number`, `boolean`, `date`).
- Types composites (`object`, `array`, `tuple`, `union`, `intersection`).
- Raffinements (`min`, `max`, `regex`, `email`, prédicats personnalisés).
- Transformations (`trim`, `toLowerCase`, transformations personnalisées).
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

Le type TypeScript `z.infer<typeof OrderSchema>` correspond au type reçu par le corps de votre méthode.

## Options de résultat de validation {#validation-result-options}

Le comportement est contrôlé par le champ `options` (`ValidationOptions`) du contrat. Le champ `mode` détermine comment les clés inconnues sont traitées :

```typescript
@Validate({ input: Schema, options: { mode: 'strip' } })        // unknown keys dropped
@Validate({ input: Schema, options: { mode: 'passthrough' } })  // unknown keys preserved
@Validate({ input: Schema, options: { mode: 'strict' } })       // unknown keys rejected
```

Parmi les autres champs actifs de `ValidationOptions` figurent `abortEarly`, `coerce` et `errorFormat` (`'simple' | 'detailed'`). Dans la version `v0.4.48`, `cacheValidators`, `lazyCompilation` et `errorMap` par appel existent dans la définition de type, mais sont sans effet à l'exécution — les validateurs compilés sont mis en cache de manière inconditionnelle et les tables d'erreurs personnalisées doivent être enregistrées globalement avec `z.setErrorMap(...)`. Le comportement par défaut exact pour les clés inconnues dépend du schéma (un `z.object` standard supprime les clés inconnues sauf si `.strict()` / `.passthrough()` est appliqué) ; pour les API en production, soyez explicite.

## Pour aller plus loin {#read-on}

| Page                                                   | Quand la consulter                                                   |
| ------------------------------------------------------ | -------------------------------------------------------------------- |
| [Contrats](./contracts.md)                             | Schémas d'entrée et de sortie par méthode sous forme de contrats     |
| [Gestion des erreurs](./error-handling.md)             | Ce que reçoivent les clients lorsque la validation échoue            |
