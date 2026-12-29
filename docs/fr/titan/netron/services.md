---
sidebar_position: 1
id: "fr/titan/netron/services"
slug: "/fr/docs/titan/netron/services"
title: "Les services"
description: "@Service, @Public, descripteurs de service et pairs."
locale: "fr"
canonicalId: "titan/netron/services"
canonicalSha256: "1e78784c7ff36bd8"
---

# Les services {#services}

Un service Netron est une classe TypeScript que le framework associe à un
identifiant nommé et versionné sur le réseau.

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

L'identifiant est `name@semver`. Ensemble, ils forment l'*identité
publique* du service — ce que les clients passent à `queryInterface`.

La version fait partie de l'identité, et non d'un simple détail d'implémentation.
`users@1.0.0` et `users@2.0.0` sont des **services distincts** qui peuvent
coexister dans la même application, exposer des signatures de méthodes différentes
et être appelés par des clients épinglés sur l'une ou l'autre version.

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

C'est la manière canonique de gérer le versionnement d'API. Les clients s'épinglent
sur la version pour laquelle ils ont été écrits ; les serveurs peuvent exécuter
plusieurs versions côte à côte jusqu'à ce que les clients migrent.

## `@Public()` — exposition explicite {#public--opt-in-exposure}

Par défaut, les méthodes sont privées au processus. `@Public()` marque une
méthode comme appelable par RPC.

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

Il s'agit d'un point de friction *délibéré*. De nombreux frameworks exposent
automatiquement chaque méthode publique ; Netron ne le fait pas. La raison :
des méthodes qui semblent sans danger à l'intérieur du processus peuvent être
dangereuses une fois exposées (opérations strictement internes, méthodes
utilitaires qui contournent la validation, routes obsolètes). `@Public()`
impose une décision explicite pour chaque méthode.

## Descripteurs de service {#service-descriptors}

Lorsque vous enregistrez une classe `@Service`, Netron extrait les *métadonnées
du service* — un enregistrement construit à partir des types de conception de
`reflect-metadata` :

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

(La réflexion enregistre les *noms de types* à l'exécution, et non des schémas
complets — par exemple `Promise`, `String`, `Object`. Les arguments de types
génériques sont effacés.)

Ces métadonnées sont ce sur quoi `queryInterface<T>()` s'appuie pour la
résolution. Le générique `<T>` correspond à votre interface TypeScript, fournie
côté client ; le réseau transporte les métadonnées ci-dessus.

Les métadonnées du descripteur sont apposées sur la classe par le décorateur
`@Service` (via `reflect-metadata`) et relues lorsque le service est exposé.
Le pair local est accessible via l'instance `Netron` en cours d'exécution :

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### Contrats typés partagés — `ServiceDescriptor.of<T>` {#shared-service-descriptor}

Plutôt que de répéter des noms sous forme de chaînes de caractères et des
génériques côté client aux deux extrémités, définissez un unique
`ServiceDescriptor` partagé dans un package de contrat à l'aide de
`@omnitron-dev/netron-protocol` et passez-le à `@Service(...)` côté serveur
ainsi qu'à `client.service(...)` / `client.invoke(...)` sur les clients navigateur
et React :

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

À l'intérieur de n'importe quel gestionnaire `@Public()`, appelez
`getCurrentInvocationContext()` depuis `@omnitron-dev/titan/netron` pour
inspecter les propriétés actives `serviceName`, `methodName`, `requestId`,
`peerId`, `transport` ainsi que le contexte vérifié `auth`, sans avoir à
inventer de décorateurs de paramètres.

La console Omnitron expose les mêmes métadonnées via le service opérateur.

## Sélection d'une version de service {#selecting-a-service-version}

Les transports Netron HTTP et persistants résolvent les noms de manière
identique. Une publication exacte non versionnée telle que `orders` a priorité
sur `orders@2.0.0` lorsque l'appelant demande `orders`. S'il n'existe aucune
publication non versionnée, une requête non qualifiée sélectionne la version
sémantique valide la plus élevée. Une requête explicite pour `orders@1.0.0`
exige cette publication exacte ; elle ne se rabat jamais sur une autre version.
L'ordre d'enregistrement ne modifie pas cette décision. La suppression d'une
publication laisse les autres versions disponibles. Utilisez des versions
explicites lorsqu'une application dépend d'un contrat réseau spécifique.

## Pairs {#peers}

Le modèle d'exécution de Netron comporte deux types de pairs :

- **`LocalPeer`** — représente le processus courant. Détient l'ensemble des
  services enregistrés. Un par `Application`.
- **`RemotePeer`** — un proxy vers un autre processus. Les appels sur le proxy
  sont sérialisés sous forme de paquets RPC.

Le `LocalPeer` de l'application est accessible via
`app.netron?.getLocalPeer()`. Vous interagissez rarement avec lui directement —
le framework câble les services pour vous.

`RemotePeer` constitue la vue côté client. `netron.connect(address)` en
renvoie un ; vous obtenez le proxy typé via sa méthode
`queryInterface<T>('name@version')`.

## Appels locaux ou distants — le même code {#local-vs-remote-calls--the-same-code}

Un service dans le même processus peut être appelé comme une méthode normale —
sans aucun RPC :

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

Le framework détecte que `users` est un fournisseur local et achemine les appels
directement. Aucune sérialisation, aucun transport, aucun middleware. Le même
code appelé depuis l'extérieur du processus passe par le réseau.

Cela signifie que **vous écrivez les services de la même manière, quel que soit
l'endroit d'où ils sont appelés**. L'optimisation entre appel local et appel
réseau est invisible.

## Plusieurs services par classe ? Non. {#multiple-services-per-class-no}

Une classe = un service = un identifiant. Si une classe possède des méthodes qui
appartiennent à différents services, scindez-la en deux classes.

C'est intentionnel. Regrouper des méthodes sans lien dans un même service rend
le contrat réseau moins cohérent et complique le versionnement.

## Autorisation au niveau du service ou de la méthode {#service-level-decorators}

`@Auth(...)` est **uniquement un décorateur de niveau méthode** dans `v0.4.43` —
il ne compile pas sur une déclaration de classe, et l'autoriseur de méthodes de
Netron ne lit jamais les métadonnées `@Auth` au niveau de la classe (ni
`AuthConfig.inherit` / `override`). Déclarez `@Auth(...)` (ou
`@Public({ auth: ... })`) sur chaque méthode `@Public()` exposée :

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

Pour appliquer des règles par défaut à l'échelle d'un service sur toutes les
méthodes (avec des surcharges facultatives par méthode via
`methodACL.__override`), enregistrez une ACL de service sur
`AuthorizationManager` et activez `authDefaultDeny: true` afin que toute méthode
dépourvue de politique explicite ou d'ACL échoue de manière sécurisée. Voir
[Authentification](./authentication.md#class-level-vs-method-level).

> `@RateLimit`, `@Cache` et les options de `@Public` s'appliquent également
> uniquement au niveau de la méthode (et notez que `@RateLimit` / `@Cache`
> provenant de `@omnitron-dev/titan/decorators` ne stockent que des
> métadonnées — voir [Middleware RPC](./middleware.md#per-method-policy-via-decorators)).

## Anti-modèles {#anti-patterns}

- **État mutable dans un service.** Les services singletons sont partagés entre
  les appels. Un état stocké dans `this` est un état partagé, avec tous les
  risques de concurrence que cela implique. Limitez l'état d'une instance de
  service à des références (base de données, cache, configuration) ; l'état
  propre à chaque appel doit résider dans des variables locales à la méthode ou
  dans un contexte de portée `Request`.
- **Décorer des méthodes privées avec `@Public`.** Les méthodes privées ne sont
  pas destinées à être appelées de l'extérieur. Si vous avez besoin d'une
  méthode publique, renommez-la et intégrez-la au contrat.
- **Mélanger plusieurs identités de services dans une même classe.**
  « UsersService » et « AdminService » doivent être deux classes distinctes,
  même s'ils partagent des utilitaires. Le contrat réseau est défini par classe.
- **Omettre la version.** `@Service('users')` laisse la version **vide** (le nom
  qualifié est simplement `users`, et non `users@1.0.0`). C'est une identité
  valide, mais les clients résolvent alors `'users'` sans épinglage de version.
  Indiquez toujours la version explicitement.
