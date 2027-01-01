---
sidebar_position: 3
id: "fr/titan/di/scopes"
slug: "/fr/docs/titan/di/scopes"
title: "Portées"
description: "Transient, Singleton, Scoped, Request — comment Nexus décide quand réutiliser une instance."
locale: "fr"
canonicalId: "titan/di/scopes"
canonicalSha256: "605aed8b6f093a03"
---

# Portées {#scopes}

Une portée est la réponse du conteneur à la question « quand dois-je créer une nouvelle instance ? »
Nexus en propose quatre :

```typescript
import { Scope } from '@omnitron-dev/titan/nexus';

Scope.Transient   // 'transient'
Scope.Singleton   // 'singleton'  (default)
Scope.Scoped      // 'scoped'
Scope.Request     // 'request'
```

```mermaid
flowchart LR
  Resolve[container.resolve]
  Resolve --> CheckScope{Scope?}
  CheckScope -->|Singleton| GlobalCache[(Global instance cache)]
  CheckScope -->|Transient| New[Construct fresh]
  CheckScope -->|Scoped| ChildCache[(Child-container cache)]
  CheckScope -->|Request| ReqCache[(Per-request cache)]
  GlobalCache --> Return
  New --> Return
  ChildCache --> Return
  ReqCache --> Return
```

| Portée        | Nouvelle instance par …                            | Utilisation                                              |
| ------------- | -------------------------------------------------- | -------------------------------------------------------- |
| `Singleton`   | Conteneur (une pour toute l'application)           | Services sans état, infrastructure (logger, pool de BDD) |
| `Transient`   | Appel à `resolve()` (à chaque fois)                | Objets valeur légers, builders                           |
| `Scoped`      | Portée de conteneur enfant                         | État par fonctionnalité, fabriques liées à la requête    |
| `Request`     | Portée de requête                                  | Données par requête — utilisateur courant, ID de requête |

`Singleton` est la portée par défaut. L'ordre de priorité des portées est : `scope` explicite du fournisseur > métadonnées du décorateur de classe > options d'enregistrement (`useValue` renvoie toujours la valeur fournie). Les résolutions asynchrones concurrentes partitionnent les promesses en cours par `(scopeId, registration)` afin que des portées différentes ne partagent jamais de promesses en attente.

## Singleton {#singleton}

Une seule instance pour toute la durée de vie du conteneur. Le conteneur met en cache le résultat du premier `resolve()` et le renvoie à chaque appel suivant.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,        // default; can omit
});
```

**À utiliser pour** : les services sans état, les services qui gèrent une infrastructure partagée (pool, client, registre), les services dont la construction est coûteuse.

**À éviter pour** : les services qui conservent un état par requête (utilisateur courant, descripteur de transaction). Utilisez plutôt `Request`.

## Transient {#transient}

Une nouvelle instance à chaque fois que le conteneur résout le jeton.

```typescript
container.register(REQUEST_BUILDER, {
  useClass: RequestBuilder,
  scope:    Scope.Transient,
});

const a = container.resolve(REQUEST_BUILDER);
const b = container.resolve(REQUEST_BUILDER);
a === b;  // false
```

**À utiliser pour** : les objets valeur légers (builders, formateurs, calculateurs éphémères) dont l'instanciation est peu coûteuse.

**À éviter pour** : les services qui allouent des ressources (descripteurs de fichiers, sockets, caches volumineux). Chaque instance provoque une fuite si elle n'est pas explicitement libérée.

## Scoped {#scoped}

Une instance par portée de conteneur enfant. Utilisée pour isoler l'état d'une fonctionnalité ou d'un gestionnaire de requêtes.

```typescript
container.register(FEATURE_STATE, {
  useClass: FeatureState,
  scope:    Scope.Scoped,
});
```

Dans le code Titan au quotidien, `Scoped` recoupe l'encapsulation au niveau du module ; vous pouvez généralement obtenir la même isolation en déclarant le fournisseur dans le module propriétaire de la portée sans l'exporter.

## Request {#request}

Une instance par portée de requête. Le conteneur crée une portée enfant par requête (typiquement par appel Netron) ; les fournisseurs en portée `Request` vivent exactement aussi longtemps que cette portée.

```typescript
container.register(REQUEST_CONTEXT, {
  useClass: RequestContext,
  scope:    Scope.Request,
});
```

**À utiliser pour** :
- Conserver l'utilisateur courant (défini par le middleware d'authentification, lu par la logique métier).
- Transporter le contexte de trace à travers les gestionnaires au sein d'une même requête.
- Les descripteurs de transaction par requête dans les modules de base de données.

**À éviter pour** : l'infrastructure partagée. Un pool de base de données en portée `Request` créerait une nouvelle connexion par requête — exactement ce que le pool est censé éviter.

## Mélanger les portées — la règle « plus étroit dans plus large » {#mixing-scopes--the-narrower-into-wider-rule}

Un fournisseur à portée plus large **ne doit pas** dépendre d'un fournisseur à portée plus étroite (par exemple, un singleton injectant un objet en portée de requête) :

```typescript
@Service({ name: 'users' })                 // Singleton (wider)
class UsersService {
  constructor(private ctx: RequestContext) {}   // Request (narrower) — avoid
}
```

Pourquoi : un singleton vit pendant toute la durée de l'application. S'il capture un objet en portée de requête, cet objet survit à sa portée et les requêtes suivantes voient des données périmées.

> **Note sur l'application de la règle :** Bien que `ScopeMismatchError` soit exporté depuis `@omnitron-dev/titan/nexus`, le conteneur ne le détecte et ne le lève **pas** actuellement à l'exécution lorsqu'un singleton dépend d'un fournisseur en portée de requête. Veillez à faire respecter cette frontière par des revues de code et des tests.

La solution : injectez une *fabrique* qui résout la portée la plus étroite à la demande, ou utilisez `@Lazy` (voir [Jetons](./tokens.md)).

## Durée de vie par portée {#lifetime-by-scope}

| Portée        | Création                            | Libération                                          |
| ------------- | ----------------------------------- | --------------------------------------------------- |
| `Singleton`   | Première résolution                 | `container.dispose()`                               |
| `Transient`   | Chaque résolution                   | Jamais (à la charge de l'appelant)                  |
| `Scoped`      | Première résolution dans la portée  | Libération de la portée enfant                      |
| `Request`     | Première résolution dans la requête | Fin de la requête                                   |

Les instances `Transient` ne sont pas suivies par le conteneur. Si elles détiennent des ressources, l'appelant doit les libérer.

## Anti-patrons {#anti-patterns}

- **`Singleton` pour un état par requête.** Erreur courante ; généralement corrigée en encapsulant l'état dans un service qui injecte un contexte en portée `Request`.
- **`Transient` pour des services détenant des ressources.** Chaque instance provoque une fuite. Utilisez `Singleton` ou un pooling explicite.
- **`Request` pour des calculateurs sans état.** Gaspillage — une nouvelle instance par requête, sans aucun avantage.
