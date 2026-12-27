---
sidebar_position: 1
id: "fr/titan/netron/services"
slug: "/fr/docs/titan/netron/services"
title: "Les services"
description: "@Service, @Public, descripteurs de service et pairs."
locale: "fr"
canonicalId: "titan/netron/services"
canonicalSha256: "7f4d298b51d69b57"
---

# Les services {#services}

Un service Netron est une classe TypeScript que le framework associe sur le réseau à un identifiant nommé et versionné.

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

L'identifiant suit la forme `name@semver`. Ensemble, ils forment l'*identité publique* du service — celle que les clients transmettent à `queryInterface`.

La version fait partie intégrante de l'identité et non d'un simple détail d'implémentation. `users@1.0.0` et `users@2.0.0` sont des **services distincts** qui peuvent coexister au sein d'une même application, exposer des signatures de méthodes différentes et être appelés par des clients ciblant l'une ou l'autre version.

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

C'est la manière canonique de gérer le versionnement d'API. Les clients restent figés sur la version pour laquelle ils ont été écrits ; les serveurs peuvent exécuter plusieurs versions côte à côte jusqu'à ce que les clients migrent.

## `@Public()` — exposition explicite {#public--opt-in-exposure}

Par défaut, les méthodes restent privées au processus. `@Public()` permet d'en marquer une comme appelable via RPC.

```typescript
@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(id: string): Promise<User | null> { /* exposed */ }

  @Public()
  async create(input: CreateInput): Promise<User> { /* exposed */ }

  private async hash(password: string) { /* internal — not callable */ }
}
```

Il s'agit d'un point de friction *délibéré*. De nombreux frameworks exposent automatiquement chaque méthode publique ; Netron ne le fait pas. La raison est simple : des méthodes qui paraissent anodines à l'intérieur du processus peuvent devenir dangereuses une fois exposées (opérations strictement internes, méthodes utilitaires contournant la validation, routes obsolètes). `@Public()` impose une décision explicite pour chaque méthode.

## Descripteurs de service {#service-descriptors}

Lorsque vous enregistrez une classe `@Service`, Netron extrait des *métadonnées de service* — un enregistrement construit à partir des types de conception fournis par `reflect-metadata` :

```typescript
{
  name:    'users',
  version: '1.0.0',
  methods: {
    findById: {
      type:      'Promise',                 // design:returntype name
      arguments: [{ index: 0, type: 'String' }],
    },
    create: { /* … */ },
  },
  properties: { /* @Public properties, if any */ },
}
```

(La réflexion enregistre les *noms de types* à l'exécution, et non des schémas complets — par exemple `Promise`, `String`, `Object`. Les arguments de types génériques sont effacés.)

C'est sur ces métadonnées que s'appuie `queryInterface<T>()` pour la résolution. Le paramètre générique `<T>` correspond à votre interface TypeScript, fournie côté client ; le réseau transporte les métadonnées ci-dessus.

Les métadonnées du descripteur sont apposées sur la classe par le décorateur `@Service` (via `reflect-metadata`) puis relues lorsque le service est exposé. Le pair local est accessible via l'instance `Netron` en cours d'exécution :

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

La console Omnitron expose ces mêmes métadonnées via le service opérateur.

## Sélection d'une version de service {#selecting-a-service-version}

Les transports Netron HTTP et persistants résolvent les noms de manière identique. Une publication exacte sans version telle que `orders` prime sur `orders@2.0.0` lorsque l'appelant demande `orders`. S'il n'existe aucune publication sans version, une requête non qualifiée sélectionne la version sémantique valide la plus élevée. Une requête explicite pour `orders@1.0.0` exige exactement cette publication ; elle ne se rabat jamais sur une autre version. L'ordre d'enregistrement ne modifie pas cette décision. La suppression d'une publication laisse les autres versions disponibles. Utilisez des versions explicites lorsqu'une application dépend d'un contrat réseau spécifique.

## Pairs {#peers}

Le modèle d'exécution de Netron comporte deux types de pairs :

- **`LocalPeer`** — représente le processus courant. Il détient l'ensemble des services enregistrés. Il y en a un par `Application`.
- **`RemotePeer`** — un proxy vers un autre processus. Les appels effectués sur le proxy sont sérialisés en paquets RPC.

Le `LocalPeer` de l'application est accessible via `app.netron?.getLocalPeer()`. Vous interagissez rarement directement avec lui — le framework raccorde les services pour son compte.

`RemotePeer` constitue la vue côté client. `netron.connect(address)` en retourne une instance ; vous obtenez le proxy typé via sa méthode `queryInterface<T>('name@version')`.

## Appels locaux ou distants — le même code {#local-vs-remote-calls--the-same-code}

Un service situé dans le même processus peut être appelé comme une méthode ordinaire — sans passer par du RPC :

```typescript
@Service('orders@1.0.0')
class OrdersService {
  constructor(private readonly users: UsersService) {}

  @Public()
  async create(userId: string, items: Item[]) {
    const user = await this.users.findById(userId);   // direct method call
    if (!user) throw Errors.notFound('user', userId);
    // …
  }
}
```

Le framework détecte que `users` est un fournisseur local et achemine les appels directement. Aucune sérialisation, aucun transport, aucun middleware. Le même code exécuté depuis l'extérieur du processus transite par le réseau.

Cela signifie que **vous écrivez vos services de la même manière, quel que soit l'endroit d'où ils sont appelés**. L'optimisation entre appel local et appel réseau est transparente.

## Plusieurs services par classe ? Non. {#multiple-services-per-class-no}

Une classe = un service = un identifiant. Si une classe contient des méthodes qui appartiennent à des services différents, divisez-la en deux classes.

Ce choix est intentionnel. Regrouper des méthodes sans lien dans un même service rend le contrat réseau moins cohérent et complique le versionnement.

## Décorateurs au niveau du service {#service-level-decorators}

En plus des décorateurs au niveau des méthodes, vous pouvez appliquer `@Auth` au niveau de la **classe** — il couvre alors chaque méthode `@Public` de la classe :

```typescript
import { Service, Public, Auth } from '@omnitron-dev/titan/decorators';

@Service('orders@1.0.0')
@Auth({ scopes: ['orders:read'] })                    // class-level auth
class OrdersService {
  @Public() async list() { /* … */ }
  @Public() async get(id: string) { /* … */ }
  @Public()
  @Auth({ scopes: ['orders:write'] })                 // override for this method
  async create(input: CreateInput) { /* … */ }
}
```

Un décorateur `@Auth` placé sur une méthode **remplace** la configuration de la classe pour cette méthode (utilisez les indicateurs `inherit` / `override` de `AuthConfig` pour un contrôle plus fin). Pour autoriser l'accès anonyme sur une méthode donnée, déclarez `@Auth({ allowAnonymous: true })`.

> `@Auth` est le seul décorateur qui se combine ainsi au niveau de la classe. `@RateLimit`, `@Cache` et les autres options de `@Public` s'appliquent uniquement au niveau des méthodes.

## Anti-modèles {#anti-patterns}

- **État de service mutable.** Les services singletons sont partagés entre les appels. Tout état stocké dans `this` est un état partagé, avec tous les risques de concurrence que cela implique. Limitez l'état d'instance du service aux références (base de données, cache, configuration) ; l'état propre à chaque appel doit résider dans des variables locales à la méthode ou dans un contexte de portée `Request`.
- **Décorer des méthodes privées avec `@Public`.** Les méthodes privées ne sont pas destinées à être appelées depuis l'extérieur. Si vous avez besoin d'une méthode publique, renommez-la et intégrez-la explicitement au contrat.
- **Mélanger plusieurs identités de service dans une même classe.** « UsersService » et « AdminService » doivent être deux classes distinctes, même si elles partagent des fonctions utilitaires. Le contrat réseau est défini par classe.
- **Omettre la version.** `@Service('users')` laisse la version **vide** (le nom qualifié est simplement `users`, et non `users@1.0.0`). C'est une identité valide, mais les clients résolvent alors `'users'` sans épinglage de version. Indiquez toujours la version de manière explicite.
