---
sidebar_position: 2
id: "fr/titan/validation/contracts"
slug: "/fr/docs/titan/validation/contracts"
title: "Contrats"
description: "Contrats de méthode — associez les schémas d'entrée et de sortie en une seule déclaration."
locale: "fr"
canonicalId: "titan/validation/contracts"
canonicalSha256: "391ed45abf57e69c"
---

# Contrats {#contracts}

Un `Contract` regroupe les schémas d'entrée/sortie par méthode (ainsi que des métadonnées optionnelles) pour tout un service. `@Contract` l'applique à la **classe** du service, en associant chaque nom de méthode à son objet `{ input, output, … }`.

## Forme de base {#basic-shape}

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

:::caution{title="L'ordre des décorateurs est important sur WebSocket / TCP / Unix"}
TypeScript exécute les décorateurs de classe de bas en haut, et `@Contract` ne fusionne dans les métadonnées `'netron:service'` que lorsque `'netron:service'` existe déjà. Placer `@Contract(...)` **en dessous** de `@Service(...)` laisse `@Service` écraser `'netron:service'` avec `contract: undefined` : HTTP se rabat sur `'validation:contract'`, mais WebSocket, TCP et Unix (`RemotePeer`) lisent uniquement `stub.definition.meta` et ignoreront silencieusement la validation. Placez toujours `@Contract(...)` **au-dessus** de `@Service(...)` ou passez `@Service({ name, version, contract })`.
:::

Chaque `MethodContract` peut déclarer `input`, `output`, `errors` (un `Record<httpStatus, ZodSchema>`), `stream`, `options` (`ValidationOptions`) et une extension `http` (`{ status?, contentType?, streaming?, responseHeaders?, openapi? }`). L'application à l'exécution se répartit sur deux couches dans la `v0.4.47` :

1. **Validation automatique des entrées RPC Netron (`validateMethodInput`).** À chaque appel RPC entrant HTTP, WebSocket, TCP et Unix, Netron analyse le premier argument par rapport au schéma `input` de la méthode avant d'invoquer le gestionnaire. Les échecs lèvent une `TitanError` avec `ErrorCode.INVALID_ARGUMENT` (statut `400`, avec `details.fields` inclus uniquement lorsque `NODE_ENV === 'development'`). Netron n'exécute **pas** automatiquement la validation `output` ou `stream`.
2. **Application complète via `ValidationMiddleware` (`applyToInstance` / `wrapService`).** L'encapsulation d'une instance de service avec `new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)` (ou `wrapService(instance, UsersContract)`) depuis `@omnitron-dev/titan/validation` applique la validation `input`, `output` et des fragments `stream` (et `wrapMethod(instance, method, middleware.getMethodContract(instance, method))` applique les décorateurs `@Validate` au niveau de la méthode), en levant une `ValidationError` (statut `422`) en cas d'échec.
3. **Exposition des métadonnées côté serveur.** `@Contract` stocke le contrat dans `validation:contract` et le fusionne dans `netron:service` pour le routage côté serveur et la génération OpenAPI HTTP. Comme les schémas Zod ne sont pas sérialisables en msgpack, `publicServiceMetadata` retire explicitement `contract` avant d'envoyer les définitions de service sur le fil binaire Netron.

## Pourquoi des contrats et pas seulement des schémas {#why-contracts-not-just-schemas}

Un décorateur de méthode `@Validate(mc)` enregistre des métadonnées pour `ValidationMiddleware` sur une seule méthode directement sur place. Un décorateur de classe `@Contract` apporte en plus :

- **Validation automatique des entrées RPC Netron.** Câblée directement dans la distribution HTTP, WebSocket, TCP et Unix sans encapsuler l'instance manuellement.
- **Un seul objet de contrat pour tout le service.** Définissez les propriétés `input`/`output` de chaque méthode dans une table unique, importez-la et réutilisez-la côté client.
- **Validation optionnelle des sorties avec `ValidationMiddleware`.** Lorsqu'il est encapsulé via `new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)` (ou `wrapService(instance, contract)`), détecte les bogues du type « j'ai renvoyé `undefined` alors que j'avais promis un `User` » avant que la valeur ne quitte le service.
- **Métadonnées OpenAPI et d'introspection côté serveur.** Stockées sur la définition du service côté serveur (retirées des définitions binaires Netron sur le réseau, car les schémas Zod ne sont pas sérialisables en msgpack).
- **Versionnement.** Un contrat transporte des métadonnées incluant `version`, parallèlement à la version du service.
- **Schémas d'erreur par statut.** La table `errors` d'un `MethodContract` associe un schéma Zod à chaque statut HTTP que la méthode peut renvoyer.

## Versionnement {#versioning}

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

Avant de déployer ou de restaurer une modification d'un schéma de réponse entre des lecteurs et des fournisseurs déployés indépendamment, vérifiez l'ordre de déploiement avec `checkResponseCompatibility({ current, next })` depuis `@omnitron-dev/titan/validation` (`ResponseSamples`, `ResponseOrder`, `ResponseCompatibility`) :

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

Chaque échantillon est cloné via `structuredClone` avant validation afin que les schémas ne puissent pas muter les jeux de test ; un schéma qui rejette les échantillons de sa propre version lève immédiatement une erreur. Utilisez `result.rollout` et `result.rollback` dans les jalons de mise en production pour confirmer si les lecteurs ou les fournisseurs doivent être déployés en premier, ou si un changement est `blocked` et nécessite une expansion en plusieurs étapes.

## Modèles de contrats prédéfinis {#predefined-contract-templates}

L'espace de noms `Contracts` fournit des formes prêtes à l'emploi :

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

Pour un contrat entièrement personnalisé, vous disposez également d'un constructeur fluide `contractBuilder()` : `contractBuilder().method(name, mc).withMetadata({ … }).build()`.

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

Ces schémas sont des *contrats typés pour les erreurs que vous émettez*, et non un intercepteur automatique. Levez une erreur validée par contrat avec `ContractError.create(contract, method, status, payload)` — elle recherche le schéma correspondant à cette méthode et ce statut et analyse `payload` par rapport à lui, de sorte qu'une charge utile d'erreur mal formée échoue immédiatement à la source :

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

Le type statique de `payload` est inféré à partir du contrat via `ContractTypes.Errors`, si bien qu'un statut non répertorié ou une charge utile qui ne correspond pas au schéma provoque une erreur à la compilation.

## Quand utiliser `@Validate` ou `@Contract` {#when-to-use-validate-vs-contract}

Les deux décorateurs portent la **même forme `MethodContract`** — `@Validate` prend un seul `MethodContract` et `@Contract` en prend une table de correspondance. Dans la `v0.4.47`, toutefois, seul le décorateur de classe **`@Contract`** est appliqué automatiquement par la distribution RPC Netron (pour `input` uniquement) ; les décorateurs de méthode **`@Validate`**, `@ValidateInput`, `@ValidateOutput` et les vérifications `output`/`stream` nécessitent une encapsulation avec `new ValidationMiddleware(new ValidationEngine())` (`applyToInstance` / `wrapService` / `wrapMethod`).

| Utiliser `@Validate(mc)` (méthode) quand … | Utiliser `@Contract(c)` (classe) quand … |
| ------------------------------------------ | ---------------------------------------- |
| Vous encapsulez le service avec `ValidationMiddleware` | Vous souhaitez une validation automatique des entrées RPC Netron |
| Vous voulez annoter une seule méthode sur place | Vous voulez un seul contrat couvrant plusieurs méthodes |
| Le schéma est local à cette méthode | Vous voulez un contrat unique, réutilisable et versionné |
| Vous avez aussi besoin d'une validation `output` ou `stream` | Vous voulez des métadonnées OpenAPI HTTP côté serveur |

`@Validate` est le décorateur de méthode par méthode ; `@Contract` est le décorateur de classe à l'échelle du service. Lorsque `ValidationMiddleware` s'exécute et que les deux sont présents, le décorateur `@Validate` au niveau de la méthode l'emporte pour cette méthode (le middleware vérifie `validation:method` avant le contrat de classe). Les alias pratiques `@ValidateInput(schema)` et `@ValidateOutput(schema)` encapsulent `@Validate` pour les cas entrée seule / sortie seule.

## Validation des sorties {#output-validation}

Lorsqu'un `MethodContract` déclare `output` **et** que le service est encapsulé avec `new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)` (ou `wrapService(instance, contract)`), la valeur de retour est validée (en développement comme en production ; la distribution RPC Netron elle-même ne valide que `input`). Le coût est faible mais non nul (~1 µs par objet). Il n'existe pas de champ intégré sur le contrat pour activer/désactiver par environnement ; filtrez-le vous-même (par exemple en omettant `output` hors développement, ou via `options`) si le profilage montre que cela compte. La validation des sorties détecte les bogues qui, autrement, seraient envoyés sous forme de réponses incompatibles sur le réseau.

## Anti-patrons {#anti-patterns}

- **Définir les schémas en ligne sur chaque méthode.** Définissez les schémas une seule fois (dans un fichier `schemas.ts`) et importez-les. Les schémas en ligne entraînent une dérive entre le serveur et le client.
- **Valider les sorties de chaque méthode.** Réservez les schémas de sortie aux méthodes `@Public`. Les méthodes internes sont typées par TypeScript ; une validation à l'exécution y représente une surcharge sans bénéfice.
