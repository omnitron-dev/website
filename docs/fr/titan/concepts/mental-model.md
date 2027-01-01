---
sidebar_position: 3
id: "fr/titan/concepts/mental-model"
slug: "/fr/docs/titan/concepts/mental-model"
title: "Modèle mental"
description: "Comment appréhender une application Titan en cours d'exécution."
locale: "fr"
canonicalId: "titan/concepts/mental-model"
canonicalSha256: "54145ccc5e8ee099"
---

# Modèle mental {#mental-model}

Une vue d'ensemble d'une application Titan en cours d'exécution, selon trois points de vue :

## Point de vue 1 — Depuis l'extérieur du processus {#viewpoint-1--from-outside-the-process}

Un service Titan, vu depuis le réseau, est **un ensemble de méthodes nommées
derrière un identifiant versionné**. L'identifiant est `name@semver`, les
méthodes sont toutes celles marquées `@Public`, et le format sur le réseau est
Netron — à vous de choisir votre transport.

```
http://localhost:3000  → service "users@1.0.0":
                          findById(id: string): Promise<User|null>
                          create(input: CreateInput): Promise<User>
                          remove(id: string): Promise<void>
```

Un client ne se soucie pas de savoir quel conteneur DI a instancié le service,
quel module l'a déclaré, ni quelle phase du cycle de vie est en cours d'exécution.
Ce qui lui importe, c'est le contrat réseau. **Le contrat réseau est
l'interface TypeScript.**

## Point de vue 2 — Depuis l'intérieur d'une méthode de service {#viewpoint-2--from-inside-a-service-method}

À l'intérieur du corps d'une méthode, votre service est une classe TypeScript ordinaire :

```typescript
@Service('orders@1.0.0')
export class OrdersService {
  constructor(
    private readonly db:    Database,    // injected
    private readonly cache: CacheService, // injected
    private readonly logger: Logger,     // injected
  ) {}

  @Public()
  @Validate({ input: IdSchema })
  async findById(id: string): Promise<Order> {
    this.logger.debug({ id }, 'findById');
    const cache = this.cache.getCache<Order>();
    const key = `order:${id}`;
    const cached = await cache.get(key);
    if (cached !== undefined) return cached;
    const order = await this.db.findOrder(id);
    await cache.set(key, order);
    return order;
  }
}
```

Ce qui n'est *pas* visible depuis le corps de la méthode — mais qui est bien réel :

- Le conteneur a instancié cet objet exactement une seule fois (portée par défaut :
  Singleton) et le réutilise à chaque appel.
- `this.logger` est lié au nom du service, de sorte que chaque ligne de journalisation
  porte automatiquement `service: 'orders'`.
- Le paramètre `id` a été validé avec `IdSchema` *avant* l'exécution du corps
  de la méthode.
- Un contexte de trace est attaché à la portée asynchrone courante ; les appels émis
  depuis cette méthode vers d'autres services le propagent.
- Tout ce que cette méthode lève comme exception parvient au client **sous sa propre classe**.
  Une `TitanError` arrive en tant que `TitanError` avec son `code`, son `message`
  et ses détails ; une simple `Error` arrive en tant que `Error`, et une `TypeError`
  en tant que `TypeError` — le sérialiseur enregistre les erreurs standard aux côtés
  de `TitanError`, de sorte que l'identité de classe survit au passage sur le réseau.
  Il n'existe ni classe `NetronError`, ni enveloppe `InternalError`.

  Cela a son importance pour ce que vous mettez dans un message : **le message traverse
  le réseau tel quel**, donc `throw new Error(\`bad password for ${user}\`)` envoie
  cette chaîne directement à l'appelant. Ce sont les traces de pile qui sont supprimées
  par défaut (voir [Sérialisation](../netron/serialization.md)) ; le message, lui, ne
  l'est pas. Levez une `TitanError` avec un message délibérément choisi pour tout ce
  qu'un client doit voir, et journalisez les détails séparément.

Vous écrivez la méthode comme si tout cela n'existait pas. Le framework se charge de
le relier automatiquement.

## Point de vue 3 — Du point de vue du cycle de vie {#viewpoint-3--from-the-lifecycles-perspective}

La machine à états du cycle de vie voit l'application comme **un ensemble de
fournisseurs ordonnés topologiquement** :

```
Container has these providers:
  ConfigService     (no deps)
  LoggerService     (depends on: ConfigService)
  Database          (depends on: ConfigService, LoggerService)
  CacheService      (depends on: ConfigService)
  OrdersService     (depends on: Database, CacheService, LoggerService)
  PaymentsService   (depends on: Database, OrdersService, LoggerService)

Topological order for onInit:
  ConfigService → LoggerService → Database → CacheService → OrdersService → PaymentsService

Topological order for onStop (reverse):
  PaymentsService → OrdersService → CacheService → Database → LoggerService → ConfigService
```

Le framework garantit que :

- La méthode `onInit` d'un fournisseur n'est appelée qu'une fois que la méthode
  `onInit` de chacune de ses dépendances a été résolue.
- La méthode `onStop` d'un fournisseur est appelée avant la méthode `onStop`
  de n'importe laquelle de ses dépendances.
- Un échec lors de `onInit` interrompt l'ensemble du démarrage ; les fournisseurs
  partiellement initialisés voient leur méthode `onStop` appelée lors du nettoyage.
- Un échec lors de `onStop` n'interrompt pas l'arrêt ; l'erreur est journalisée
  et la méthode `onStop` du fournisseur suivant s'exécute.

C'est la même garantie que celle offerte par les frameworks DI modernes (Spring, Guice, Dagger).
L'implémentation de l'état du cycle de vie est disponible dans le
[dépôt source](https://github.com/omnitron-dev/omni/blob/v0.4.46/packages/titan/src/application/_internal/lifecycle-state.ts).
Ce fichier source n'est pas un import de paquet pris en charge ; utilisez les
[API d'application et de cycle de vie](../../reference/api-index.mdx) publiques.

## Trois principes à intégrer {#three-things-to-internalise}

### 1. Le conteneur est votre univers {#1-the-container-is-the-world}

Lorsque vous vous demandez « d'où vient X ? », la réponse est : « le conteneur l'a
résolu à partir d'un fournisseur déclaré dans un module. » Toujours. Il n'y a pas
de variables globales. Il n'y a pas de singletons stockés sur `Object` ou importés
depuis un fichier `state.ts`. Si vous vous surprenez à vouloir recourir à un état au
niveau du module, c'est que vous sortez du modèle de Titan.

### 2. Les méthodes sont simplement des méthodes {#2-methods-are-just-methods}

Une méthode `@Public` ne diffère en rien d'une méthode privée, si ce n'est que
Netron peut y acheminer des appels. Vous pouvez appeler `this.findById(...)` depuis
l'intérieur de la même classe : c'est un appel de méthode normal. Vous pouvez appeler
`other.findById(...)` depuis un autre service dans le même processus : c'est un appel
de méthode normal. Ce n'est que lorsque l'appel traverse le réseau que Netron entre
en jeu — et l'intervention de Netron reste invisible pour le corps de la méthode.

C'est pourquoi tester des services Titan est si simple : instanciez la classe avec
des dépendances simulées et appelez directement les méthodes. Aucun « client de test »
n'est nécessaire, sauf si vous testez la couche réseau elle-même.

### 3. Le framework sait s'effacer {#3-the-framework-gets-out-of-the-way}

Une fois qu'une `Application` a démarré, le framework ne fait pratiquement plus rien
pendant une requête. Netron décode un paquet, recherche un service dans une table de
correspondance, valide les paramètres, appelle la méthode et encode le résultat. Le
conteneur n'est pas consulté à chaque appel (les services sont des singletons par
défaut ; leurs instances sont déjà en mémoire). Le cycle de vie n'est pas consulté
(il a terminé `onStart` et attend `onStop`).

Vous exécutez une méthode TypeScript dans un processus Node.js. Le framework n'est
que l'échafaudage qui l'entoure, pas un interpréteur exécuté à chaque appel.

## Ce que cela implique pour les performances {#what-this-means-for-performance}

Le chemin critique d'un service Titan est le suivant :

1. Le transport reçoit des octets.
2. msgpack désérialise en une requête.
3. Recherche du descripteur de service (une recherche dans une Map).
4. Validation des paramètres (validateur Zod précompilé).
5. Invocation de la méthode.
6. Sérialisation du résultat.
7. Le transport envoie des octets.

Les étapes 3 à 6 relèvent du code du framework. Elles sont en O(1) par appel. Le
conteneur DI ne se trouve pas sur le chemin critique. Le cycle de vie ne se trouve
pas sur le chemin critique. Le bus d'événements ne se trouve pas sur le chemin critique.

Lorsque vous optimisez Titan pour le débit, vous optimisez le corps de vos méthodes,
vos schémas de validation et la configuration de votre transport. Le framework lui-même
est quasiment invisible à l'exécution.

Consultez [démarrage de l'application](../application/bootstrap.md) pour connaître l'ordre dans lequel Titan construit le conteneur et démarre les transports.
