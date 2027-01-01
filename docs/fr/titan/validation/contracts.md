---
sidebar_position: 2
id: "fr/titan/validation/contracts"
slug: "/fr/docs/titan/validation/contracts"
title: "Contrats"
description: "Contrats de méthode — liez les schémas d'entrée et de sortie en une seule déclaration."
locale: "fr"
canonicalId: "titan/validation/contracts"
canonicalSha256: "effc5e2ffd288602"
---

# Contrats {#contracts}

Un `Contract` regroupe les schémas d'entrée et de sortie par méthode (ainsi que des métadonnées optionnelles) pour l'ensemble d'un service. `@Contract` l'applique à la **classe** du service, en associant chaque nom de méthode à son objet `{ input, output, … }`.

## Structure de base {#basic-shape}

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

Chaque `MethodContract` peut déclarer `input`, `output`, `errors` (un `Record<httpStatus, ZodSchema>`), `stream`, `options` (`ValidationOptions`) et une extension `http` (`{ status?, contentType?, streaming?, responseHeaders?, openapi? }`). Voici ce qui se produit lorsque le contrat est appliqué — le `ValidationMiddleware` enveloppe chaque méthode dont le contrat déclare un `input` ou un `output` (`src/validation/validation-middleware.ts`) :

1. **Validation des entrées.** Le premier argument est analysé selon le schéma `input` de la méthode avant l'exécution du corps de celle-ci. En cas d'échec, une erreur `ValidationError` (statut 422) est levée.
2. **Validation des sorties.** La valeur de retour est analysée selon `output` après l'exécution du corps de la méthode. En cas d'échec, la même erreur `ValidationError` est levée — la validation des sorties suit exactement le même chemin `validateAsync` que celle des entrées. Pour une méthode `stream`, chaque élément produit est validé par rapport à `output`.
3. **Exposition des métadonnées.** Le décorateur enregistre le contrat dans les métadonnées de réflexion (`validation:contract`) et le fusionne dans les métadonnées `netron:service` du service, afin que les clients (et la console Omnitron) puissent l'introspecter.

## Pourquoi utiliser des contrats plutôt que de simples schémas {#why-contracts-not-just-schemas}

Un décorateur de méthode `@Validate(mc)` valide une méthode sur place. Un décorateur de classe `@Contract` apporte en plus :

- **Un objet contrat unique pour tout le service.** Définissez les schémas `input`/`output` de chaque méthode dans un seul dictionnaire, importez-le et réutilisez-le côté client.
- **Validation des sorties à la frontière.** Intercepte les bugs du type « j'ai renvoyé `undefined` alors que j'avais promis un `User` » avant que la valeur ne quitte le service. (S'exécute en développement comme en production — voir ci-dessous.)
- **Introspection du format filaire.** Comme le contrat est stocké dans les métadonnées du service, la console Omnitron peut l'afficher pour n'importe quel service enregistré.
- **Gestion de version.** Un contrat transporte des métadonnées, dont `version`, indépendamment de la version du service.
- **Schémas d'erreur par statut.** Le champ `errors` d'un `MethodContract` associe un schéma Zod à chaque statut HTTP que la méthode peut renvoyer.

## Gestion de version {#versioning}

La propriété `version` d'un contrat réside dans ses métadonnées, indépendamment de la version du service :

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

## Compatibilité de déploiement des réponses (`checkResponseCompatibility`) {#response-rollout-compatibility}

Avant de déployer ou d'annuler un changement de schéma de réponse entre des lecteurs et des fournisseurs déployés indépendamment, vérifiez l'ordre de déploiement avec `checkResponseCompatibility({ current, next })` depuis `@omnitron-dev/titan/validation` (`ResponseSamples`, `ResponseOrder`, `ResponseCompatibility`) :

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

Chaque échantillon est cloné via `structuredClone` avant validation afin que les schémas ne puissent pas muter les données de test ; un schéma qui rejette les échantillons de sa propre version lève immédiatement une erreur. Utilisez `result.rollout` et `result.rollback` dans les contrôles de mise en production pour confirmer si les lecteurs ou les fournisseurs doivent être déployés en premier, ou si un changement est `blocked` et nécessite une extension en plusieurs étapes.

## Modèles de contrats prédéfinis {#predefined-contract-templates}

L'espace de noms `Contracts` fournit des structures prêtes à l'emploi :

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

Pour un contrat entièrement personnalisé, vous disposez également d'une interface fluide `contractBuilder()` : `contractBuilder().method(name, mc).withMetadata({ … }).build()`.

## Schémas d'erreur par statut {#per-status-error-schemas}

Un `MethodContract` peut déclarer la charge utile d'erreur pour chaque statut (le champ `errors` est de type `Record<number, ZodSchema>` — statut HTTP → schéma de charge utile) :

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

Ces schémas sont des *contrats typés pour les erreurs que vous émettez*, et non un intercepteur automatique. Levez une erreur validée par contrat avec `ContractError.create(contract, method, status, payload)` — cette méthode recherche le schéma correspondant à cette méthode et à ce statut, puis analyse `payload` avec celui-ci, de sorte qu'une charge utile d'erreur mal formée échoue immédiatement à la source :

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

Le type statique de `payload` est inféré depuis le contrat via `ContractTypes.Errors`, de sorte qu'un statut non répertorié ou une charge utile ne correspondant pas au schéma provoque une erreur à la compilation.

## Quand utiliser `@Validate` ou `@Contract` {#when-to-use-validate-vs-contract}

Les deux décorateurs reposent sur **la même structure `MethodContract`** — `@Validate` prend un seul `MethodContract` et `@Contract` en prend un dictionnaire. Le choix ne porte donc pas sur *les fonctionnalités de validation* disponibles (les deux prennent en charge `input`, `output`, `errors`, `stream`, `options`), mais sur *l'emplacement du schéma* et sur le fait que vous souhaitiez ou non un objet contrat unique, nommé, versionné et introspectable.

| Utilisez `@Validate(mc)` (méthode) quand…                 | Utilisez `@Contract(c)` (classe) quand…               |
| --------------------------------------------------- | ----------------------------------------------- |
| Vous voulez annoter une méthode sur place            | Vous voulez un contrat unique couvrant plusieurs méthodes     |
| Le schéma est local à cette méthode                  | Vous voulez un seul objet contrat réutilisable       |
| Vous n'avez pas besoin d'un contrat nommé/versionné           | Le contrat est stable et mérite d'être versionné      |
| La surface du contrat est réduite / ponctuelle              | Les clients/la console doivent introspecter toute l'API  |

`@Validate` est le décorateur de méthode au niveau de chaque méthode ; `@Contract` est le décorateur de classe à l'échelle du service. Lorsque les deux sont présents, `@Validate` au niveau de la méthode l'emporte pour cette méthode (le middleware vérifie `validation:method` avant le contrat de classe). Les alias pratiques `@ValidateInput(schema)` et `@ValidateOutput(schema)` encapsulent `@Validate` pour les cas entrée seule / sortie seule.

## Validation des sorties {#output-validation}

Lorsqu'un `MethodContract` déclare `output`, la valeur de retour est validée (en développement comme en production). Le coût est faible mais non nul (~1µs par objet). Il n'existe pas de champ intégré permettant de l'activer ou de la désactiver par environnement sur le contrat ; gérez-le vous-même (par exemple en omettant `output` hors développement, ou via `options`) si le profilage montre que cela a un impact. La validation des sorties intercepte des bugs qui seraient autrement expédiés sous forme de réponses incompatibles sur le réseau.

## Anti-patrons {#anti-patterns}

- **Schéma en ligne sur chaque méthode.** Définissez les schémas une seule fois (dans un fichier `schemas.ts`) et importez-les. Les schémas en ligne entraînent une dérive entre le serveur et le client.
- **Valider les sorties de toutes les méthodes.** Réservez les schémas de sortie aux méthodes `@Public`. Les méthodes internes sont typées par TypeScript ; la validation à l'exécution y ajoute une surcharge sans bénéfice.
