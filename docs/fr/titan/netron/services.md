---
sidebar_position: 1
id: "fr/titan/netron/services"
slug: "/fr/docs/titan/netron/services"
title: "Les services"
description: "@Service, @Public, descripteurs de service et pairs."
locale: "fr"
canonicalId: "titan/netron/services"
canonicalSha256: "28f576d92a033162"
---

# Les services {#services}

Un service Netron est une classe TypeScript que le framework associe à un identifiant nommé et versionné sur le réseau.

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

L'identifiant suit la forme `name@semver`. Ensemble, ces deux éléments forment l'*identité publique* du service — ce que les clients passent à `queryInterface`.

La version fait partie intégrante de l'identité, et non d'un simple détail d'implémentation. `users@1.0.0` et `users@2.0.0` sont des **services distincts** qui peuvent coexister sur la même application, exposer des signatures de méthodes différentes et être appelés par des clients épinglés sur l'une ou l'autre version.

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

C'est l'approche canonique pour le versionnage d'API. Les clients s'épinglent sur la version pour laquelle ils ont été écrits ; les serveurs peuvent exécuter plusieurs versions côte à côte jusqu'à ce que les clients migrent.

## `@Public()` — exposition explicite {#public--opt-in-exposure}

Par défaut, les méthodes sont privées au processus. `@Public()` marque une méthode comme appelable par RPC.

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

Il s'agit d'un point de friction *délibéré*. De nombreux frameworks exposent automatiquement chaque méthode publique ; Netron ne le fait pas. La raison : des méthodes qui semblent sans danger à l'intérieur du processus peuvent devenir dangereuses une fois exposées (opérations strictement internes, méthodes utilitaires qui contournent la validation, routes dépréciées). `@Public()` impose une décision explicite pour chaque méthode.

## Descripteurs de service {#service-descriptors}

Lorsque vous enregistrez une classe `@Service`, Netron extrait les *métadonnées du service* — un enregistrement construit à partir des types de conception de `reflect-metadata` :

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

(La réflexion enregistre les *noms de types* à l'exécution, et non des schémas complets — par exemple `Promise`, `String`, `Object`. Les arguments de type génériques sont effacés.)

C'est sur ces métadonnées que `queryInterface<T>()` s'appuie lors de la résolution. Le paramètre générique `<T>` correspond à votre interface TypeScript, fournie côté client ; le réseau transporte les métadonnées ci-dessus.

Les métadonnées du descripteur sont apposées sur la classe par le décorateur `@Service` (via `reflect-metadata`) et relues lorsque le service est exposé. Le pair local est accessible via l'instance `Netron` en cours d'exécution :

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### Contrats typés partagés — `ServiceDescriptor.of<T>` {#shared-service-descriptor}

Plutôt que de répéter des noms en chaînes de caractères et des génériques côté client aux deux extrémités, définissez un unique `ServiceDescriptor` partagé dans un package de contrat à l'aide de `@omnitron-dev/netron-protocol`, puis passez-le à `@Service(...)` côté serveur ainsi qu'à `client.service(...)` / `client.invoke(...)` dans les clients navigateur et React :

```typescript
import { ServiceDescriptor } from '@omnitron-dev/netron-protocol';
import { Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { getCurrentInvocationContext } from '@omnitron-dev/titan/netron';

export interface CatalogContract {
  read(id: string): Promise<{ id: string; caller?: string }>;
}

export const CatalogServiceDesc = ServiceDescriptor.of<CatalogContract>('Catalog', '1.0.0');

@Service(CatalogServiceDesc)
export class CatalogService implements CatalogContract {
  @Public()
  async read(id: string) {
    const inv = getCurrentInvocationContext();
    return { id, caller: inv?.auth?.userId };
  }
}
```

À l'intérieur de n'importe quel gestionnaire `@Public()`, appelez `getCurrentInvocationContext()` depuis `@omnitron-dev/titan/netron` pour inspecter le `serviceName`, le `methodName`, le `requestId`, le `peerId`, le `transport` et le contexte `auth` vérifié actifs, sans avoir à inventer de décorateurs de paramètres.

La console Omnitron expose ces mêmes métadonnées via le service opérateur.

## Sélection d'une version de service {#selecting-a-service-version}

Les transports Netron HTTP et persistants résolvent les noms de manière identique. Une publication exacte sans version telle que `orders` a priorité sur `orders@2.0.0` lorsque l'appelant demande `orders`. S'il n'existe aucune publication sans version, une requête non qualifiée sélectionne la version sémantique valide la plus élevée. Une requête explicite pour `orders@1.0.0` exige cette publication exacte ; elle ne se rabat jamais sur une autre version. L'ordre d'enregistrement ne modifie pas cette décision. La suppression d'une publication laisse les autres versions disponibles. Utilisez des versions explicites lorsqu'une application dépend d'un contrat réseau spécifique.

## Pairs {#peers}

Le modèle d'exécution de Netron comporte deux types de pairs :

- **`LocalPeer`** — représente le processus courant. Détient l'ensemble des services enregistrés. Un par `Application`.
- **`RemotePeer`** — un proxy vers un autre processus. Les appels sur le proxy sont sérialisés sous forme de paquets RPC.

Le `LocalPeer` de l'application est accessible via `app.netron?.getLocalPeer()`. Vous interagissez rarement directement avec lui — le framework câble les services pour vous.

`RemotePeer` correspond à la vue côté client. `netron.connect(address)` en retourne un ; vous obtenez le proxy typé via son `queryInterface<T>('name@version')`.

## Appels locaux ou distants — le même code {#local-vs-remote-calls--the-same-code}

Un service dans le même processus peut être appelé comme une méthode normale — aucun RPC n'intervient :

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

Le framework détecte que `users` est un fournisseur local et achemine les appels directement. Aucune sérialisation, aucun transport, aucun middleware. Le même code appelé depuis l'extérieur du processus passe par le réseau.

Cela signifie que **vous écrivez les services de la même manière, quel que soit l'endroit d'où ils sont appelés**. L'optimisation entre appel réseau et appel local est transparente.

## Plusieurs services par classe ? Non. {#multiple-services-per-class-no}

Une classe = un service = un identifiant. Si une classe contient des méthodes qui appartiennent à différents services, divisez-la en deux classes.

C'est intentionnel. Regrouper des méthodes sans lien entre elles dans un même service rend le contrat réseau moins cohérent et complique le versionnage.

## Autorisation au niveau du service ou de la méthode {#service-level-decorators}

`@Service` découvre les champs d'instance `@Public()` à partir des métadonnées de prototype (`netron:public-fields`) sans instancier la classe au moment de l'importation, et les sous-classes héritent des métadonnées de champ et peuvent les surcharger sans muter leur classe parente. Les tâches réseau principales de Netron (`CORE_TASK_*`) sont enregistrées avec des noms réseau explicites (`TaskManager.addTask(fn, wireName)`), de sorte que la minification ne casse jamais le routage.

`@Auth(...)` est **uniquement un décorateur au niveau de la méthode** dans la `v0.4.46` — il ne compile pas sur une déclaration de classe, et l'autorisateur de méthodes de Netron ne lit jamais les métadonnées `@Auth` au niveau de la classe (ni `AuthConfig.inherit` / `override`). Déclarez `@Auth(...)` (ou `@Public({ auth: ... })`) sur chaque méthode `@Public()` exposée :

```typescript
import { Service, Public, Auth } from '@omnitron-dev/titan/decorators';

@Service('orders@1.0.0')
class OrdersService {
  @Public()
  @Auth({ scopes: ['orders:read'] })
  async list() { /* … */ }

  @Public()
  @Auth({ scopes: ['orders:read'] })
  async get(id: string) { /* … */ }

  @Public()
  @Auth({ scopes: ['orders:write'] })
  async create(input: CreateInput) { /* … */ }
}
```

Pour appliquer des règles par défaut à l'échelle du service sur toutes les méthodes (avec des surcharges facultatives par méthode via `methodACL.__override`), enregistrez une ACL de service sur `AuthorizationManager` et activez `authDefaultDeny: true` afin que toute méthode dépourvue de politique ou d'ACL explicite échoue de manière sécurisée (*fail-closed*). Consultez [Authentification](./authentication.md#class-level-vs-method-level).

> `@RateLimit`, `@Cache` et les options de `@Public` s'appliquent également uniquement au niveau de la méthode (et notez que `@RateLimit` / `@Cache` provenant de `@omnitron-dev/titan/decorators` stockent uniquement des métadonnées — consultez [Middleware RPC](./middleware.md#per-method-policy-via-decorators)).

## Anti-patterns {#anti-patterns}

- **État de service mutable.** Les services singletons sont partagés entre les appels. Un état stocké dans `this` est un état partagé, avec tous les risques de concurrence que cela implique. Limitez l'état d'instance d'un service aux références (base de données, cache, configuration) ; l'état par appel appartient aux variables locales de la méthode ou à un contexte de portée `Request`.
- **Décorer des méthodes privées avec `@Public`.** Les méthodes privées ne sont pas destinées à être appelées de l'extérieur. Si vous avez besoin d'une méthode publique, renommez-la et intégrez-la au contrat.
- **Mélanger plusieurs identités de service dans une même classe.** « UsersService » et « AdminService » doivent être deux classes distinctes, même s'ils partagent des utilitaires. Le contrat réseau est défini par classe.
- **Omettre la version.** `@Service('users')` laisse la version **vide** (le nom qualifié est simplement `users`, et non `users@1.0.0`). C'est une identité valide, mais les clients résolvent alors `'users'` sans épinglage de version. Indiquez toujours la version explicite.
