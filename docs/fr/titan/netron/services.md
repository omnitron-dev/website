---
sidebar_position: 1
id: "fr/titan/netron/services"
slug: "/fr/docs/titan/netron/services"
title: "Les services"
description: "@Service, @Public, descripteurs de service et pairs."
locale: "fr"
canonicalId: "titan/netron/services"
canonicalSha256: "f52fadc8dd30394e"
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

L'identifiant suit la forme `name@semver`. Ensemble, ils forment l'*identité publique* du service — ce que les clients passent à `queryInterface`.

La version fait partie intégrante de l'identité, et non d'un détail d'implémentation. `users@1.0.0` et `users@2.0.0` sont des **services distincts** qui peuvent coexister sur la même application, exposer des signatures de méthodes différentes et être appelés par des clients qui ciblent l'une ou l'autre version.

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

C'est la méthode canonique pour versionner une API. Les clients restent figés sur la version pour laquelle ils ont été écrits ; les serveurs peuvent exécuter plusieurs versions côte à côte jusqu'à ce que les clients migrent.

## `@Public()` — exposition explicite {#public--opt-in-exposure}

Par défaut, les méthodes restent privées au processus. `@Public()` en marque une comme appelable via RPC.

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

Il s'agit d'un point de friction *délibéré*. Beaucoup de frameworks exposent automatiquement chaque méthode publique ; Netron ne le fait pas. La raison : des méthodes qui semblent inoffensives au sein du processus peuvent devenir dangereuses une fois exposées (opérations strictement internes, méthodes utilitaires qui contournent la validation, routes dépréciées). `@Public()` impose une décision explicite pour chaque méthode.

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

(La réflexion enregistre les *noms de types* à l'exécution, et non les schémas complets — par exemple `Promise`, `String`, `Object`. Les arguments de types génériques sont effacés.)

C'est sur ces métadonnées que `queryInterface<T>()` effectue sa résolution. Le générique `<T>` correspond à votre interface TypeScript, fournie côté client ; le réseau transporte les métadonnées ci-dessus.

Les métadonnées du descripteur sont inscrites sur la classe par le décorateur `@Service` (via `reflect-metadata`) et relues lorsque le service est exposé. Le pair local est accessible via l'instance `Netron` en cours d'exécution :

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### Contrats typés partagés — `ServiceDescriptor.of<T>` {#shared-service-descriptor}

Au lieu de répéter les noms sous forme de chaînes et les génériques côté client aux deux extrémités, définissez un unique `ServiceDescriptor` partagé dans un paquet de contrat à l'aide de `@omnitron-dev/netron-protocol` et passez-le à `@Service(...)` côté serveur ainsi qu'à `client.service(...)` / `client.invoke(...)` sur les clients navigateur et React :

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

À l'intérieur de tout gestionnaire `@Public()`, appelez `getCurrentInvocationContext()` depuis `@omnitron-dev/titan/netron` pour inspecter le `serviceName`, `methodName`, `requestId`, `peerId`, `transport` actifs et le contexte `auth` vérifié sans inventer de décorateurs de paramètres.

La console Omnitron expose ces mêmes métadonnées via le service opérateur.

## Sélection d'une version de service {#selecting-a-service-version}

Les transports Netron HTTP et persistants résolvent les noms de manière identique. Une publication exacte sans version telle que `orders` prime sur `orders@2.0.0` lorsque l'appelant demande `orders`. S'il n'existe aucune publication sans version, une requête non qualifiée sélectionne la version sémantique valide la plus élevée. Une requête explicite pour `orders@1.0.0` exige cette publication exacte ; elle ne se rabat jamais sur une autre version. L'ordre d'enregistrement ne modifie pas cette décision. La suppression d'une publication laisse les autres versions disponibles. Utilisez des versions explicites lorsqu'une application dépend d'un contrat réseau précis.

## Pairs {#peers}

Le modèle d'exécution de Netron comporte deux types de pairs :

- **`LocalPeer`** — représente le processus courant. Détient l'ensemble des services enregistrés. Un par `Application`.
- **`RemotePeer`** — un proxy vers un autre processus. Les appels sur le proxy sont sérialisés sous forme de paquets RPC.

Le `LocalPeer` de l'application est accessible via `app.netron?.getLocalPeer()`. Vous interagissez rarement avec lui directement — le framework câble les services à sa place.

`RemotePeer` correspond à la vue côté client. `netron.connect(address)` en retourne un ; vous obtenez le proxy typé via sa méthode `queryInterface<T>('name@version')`.

## Appels locaux vs distants — le même code {#local-vs-remote-calls--the-same-code}

Un service situé dans le même processus s'appelle comme une méthode normale — aucun RPC n'intervient :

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

Le framework détecte que `users` est un fournisseur local et achemine les appels directement. Pas de sérialisation, pas de transport, pas de middleware. Le même code appelé depuis l'extérieur du processus passe par le réseau.

Cela signifie que **vous écrivez les services de la même manière quel que soit l'endroit d'où ils sont appelés**. L'optimisation réseau vs local est invisible.

## Plusieurs services par classe ? Non. {#multiple-services-per-class-no}

Une classe = un service = un identifiant. Si une classe contient des méthodes appartenant à différents services, divisez-la en deux classes.

C'est intentionnel. Regrouper des méthodes sans rapport dans un même service rend le contrat réseau moins cohérent et complique le versionnage.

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

Un `@Auth` au niveau d'une méthode **remplace** la configuration de niveau classe pour cette méthode (utilisez les options `inherit` / `override` sur `AuthConfig` pour un contrôle plus fin). Pour autoriser l'accès anonyme sur une méthode, déclarez `@Auth({ allowAnonymous: true })`.

> `@Auth` est le seul décorateur qui se combine ainsi au niveau de la classe. `@RateLimit`, `@Cache` et les autres options de `@Public` s'appliquent uniquement au niveau des méthodes.

## Anti-patrons {#anti-patterns}

- **État mutable dans le service.** Les services singleton sont partagés entre les appels. Un état stocké dans `this` est un état partagé, avec tous les risques de concurrence que cela implique. Limitez l'état d'instance du service à des références (base de données, cache, configuration) ; l'état propre à un appel doit résider dans des variables locales à la méthode ou dans un contexte de portée `Request`.
- **Décorer des méthodes privées avec `@Public`.** Les méthodes privées ne sont pas censées être appelées de l'extérieur. Si vous avez besoin d'une méthode publique, renommez-la et intégrez-la au contrat.
- **Mélanger plusieurs identités de service dans une même classe.** « UsersService » et « AdminService » doivent être deux classes distinctes, même s'ils partagent des utilitaires. Le contrat réseau est défini par classe.
- **Omettre la version.** `@Service('users')` laisse la version **vide** (le nom qualifié est simplement `users`, et non `users@1.0.0`). C'est une identité valide, mais les clients résolvent alors `'users'` sans épinglage de version. Indiquez toujours la version explicite.
