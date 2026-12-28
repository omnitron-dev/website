---
sidebar_position: 3
id: "fr/titan/di/scopes"
slug: "/fr/docs/titan/di/scopes"
title: "Portées"
description: "Transient, Singleton, Scoped, Request — comment Nexus décide quand réutiliser une instance."
locale: "fr"
canonicalId: "titan/di/scopes"
canonicalSha256: "988d770355a2a23a"
---

# Portées {#scopes}

Une portée est la réponse du conteneur à la question « quand créer une nouvelle instance ? ».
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

| Portée        | Nouvelle instance par…                             | Usage recommandé                                 |
| ------------- | -------------------------------------------------- | ------------------------------------------------ |
| `Singleton`   | Conteneur (une seule pour toute l'application)     | Services sans état, infrastructure (logger, pool BD) |
| `Transient`   | Appel à `resolve()` (à chaque fois)                | Objets valeur légers, builders                   |
| `Scoped`      | Portée de conteneur enfant                         | État par fonctionnalité, fabriques liées à une requête |
| `Request`     | Portée de requête                                  | Données par requête — utilisateur courant, ID de requête |

`Singleton` est la portée par défaut.

## Singleton {#singleton}

Une seule instance pour toute la durée de vie du conteneur. Le conteneur met
en cache le résultat du premier `resolve()` et le renvoie à chaque appel
suivant.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,        // default; can omit
});
```

**À utiliser pour** : les services sans état, les services qui gèrent une
infrastructure partagée (pool, client, registre), les services dont la
construction est coûteuse.

**À éviter pour** : les services qui conservent un état par requête
(utilisateur courant, handle de transaction). Utilisez `Request` à la place.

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

**À utiliser pour** : les objets valeur légers (builders, formateurs,
calculateurs éphémères) dont l'instanciation est peu coûteuse.

**À éviter pour** : les services qui allouent des ressources (descripteurs
de fichiers, sockets, caches volumineux). Chaque instance fuit à moins
d'être explicitement libérée.

## Scoped {#scoped}

Une instance par portée de conteneur enfant. Utilisée pour isoler l'état
d'une fonctionnalité ou d'un gestionnaire de requêtes.

```typescript
container.register(FEATURE_STATE, {
  useClass: FeatureState,
  scope:    Scope.Scoped,
});
```

Dans le code Titan courant, `Scoped` recoupe l'encapsulation au niveau du
module ; vous pouvez généralement obtenir la même isolation en déclarant le
fournisseur dans le module propriétaire de la portée et en ne l'exportant pas.

## Request {#request}

Une instance par portée de requête. Le conteneur crée une portée enfant par
requête (typiquement par appel Netron) ; les fournisseurs de portée
`Request` vivent exactement aussi longtemps que cette portée.

```typescript
container.register(REQUEST_CONTEXT, {
  useClass: RequestContext,
  scope:    Scope.Request,
});
```

**À utiliser pour** :
- Conserver l'utilisateur courant (défini par le middleware
  d'authentification, lu par la logique métier).
- Transporter le contexte de trace entre les gestionnaires au sein d'une
  même requête.
- Les handles de transaction par requête dans les modules de base de
  données.

**À éviter pour** : l'infrastructure partagée. Un pool de base de données de
portée `Request` créerait une nouvelle connexion par requête — exactement ce
que le pool est censé éviter.

## Mélanger les portées — la règle du « plus étroit dans plus large » {#mixing-scopes--the-narrower-into-wider-rule}

Un fournisseur à portée plus large **ne doit pas** dépendre d'un fournisseur
à portée plus étroite (par exemple, un singleton injectant un objet de
portée requête) :

```typescript
@Service({ name: 'users' })                 // Singleton (wider)
class UsersService {
  constructor(private ctx: RequestContext) {}   // Request (narrower) — avoid
}
```

Pourquoi : un singleton vit pendant toute la durée de vie de
l'application. S'il capture un objet de portée requête, cet objet survit à
sa portée et les requêtes suivantes voient des données obsolètes.

> **Note d'application :** Bien que `ScopeMismatchError` soit exportée
> depuis `@omnitron-dev/titan/nexus`, le conteneur ne la détecte et ne la
> lève **pas** actuellement à l'exécution lorsqu'un singleton dépend d'un
> fournisseur de portée requête. Faites respecter cette frontière par la
> revue de code et les tests.

La solution : injectez une *fabrique* qui résout la portée la plus étroite
à la demande, ou utilisez `@Lazy` (voir [Jetons](./tokens.md)).

## Durée de vie par portée {#lifetime-by-scope}

| Portée        | Création                              | Libération                                          |
| ------------- | ------------------------------------- | --------------------------------------------------- |
| `Singleton`   | Première résolution                   | `container.dispose()`                               |
| `Transient`   | Chaque résolution                     | Jamais (à la charge de l'appelant)                  |
| `Scoped`      | Première résolution dans la portée    | Libération de la portée enfant                      |
| `Request`     | Première résolution dans la requête   | Fin de la requête                                   |

Les instances `Transient` ne sont pas suivies par le conteneur. Si elles
détiennent des ressources, l'appelant doit les libérer.

## Anti-patrons {#anti-patterns}

- **`Singleton` pour un état par requête.** Erreur fréquente ; généralement
  corrigée en encapsulant l'état dans un service qui injecte un contexte de
  portée `Request`.
- **`Transient` pour les services détenant des ressources.** Chaque instance
  fuit. Utilisez `Singleton` ou un pooling explicite.
- **`Request` pour les calculateurs sans état.** Gaspillage — une nouvelle
  instance par requête, sans aucun avantage.
