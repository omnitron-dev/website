---
sidebar_position: 3
id: "fr/titan/concepts/mental-model"
slug: "/fr/docs/titan/concepts/mental-model"
title: "Modèle mental"
description: "Comment appréhender une application Titan en cours d'exécution."
locale: "fr"
canonicalId: "titan/concepts/mental-model"
canonicalSha256: "f99bc149764d3fb8"
---

# Modèle mental {#mental-model}

Une représentation d'une application Titan en cours d'exécution, selon trois points de vue :

## Point de vue 1 — Depuis l'extérieur du processus {#viewpoint-1--from-outside-the-process}

Vu depuis le réseau, un service Titan est **un ensemble de méthodes nommées
derrière un identifiant versionné**. L'identifiant suit la forme `name@semver`, les
méthodes sont celles marquées `@Public`, et le format de transport sur le réseau est
Netron — libre à vous de choisir votre protocole de transport.

```
http://localhost:3000  → service "users@1.0.0":
                          findById(id: string): Promise<User|null>
                          create(input: CreateInput): Promise<User>
                          remove(id: string): Promise<void>
```

Un client ne se soucie pas de savoir quel conteneur d'injection de dépendances (DI) a instancié le service,
quel module l'a déclaré ou quelle phase du cycle de vie est en cours. Il ne se soucie
que du contrat réseau. **Le contrat réseau est l'interface TypeScript.**

## Point de vue 2 — Depuis l'intérieur d'une méthode de service {#viewpoint-2--from-inside-a-service-method}

À l'intérieur du corps d'une méthode, votre service est une classe TypeScript ordinaire :

```typescript
import { Inject } from '@omnitron-dev/titan';
import { Contract, Public, Service } from '@omnitron-dev/titan/decorators';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';
import { contract } from '@omnitron-dev/titan/validation';

const OrdersContract = contract({ findById: { input: IdSchema } });

@Contract(OrdersContract)
@Service('orders@1.0.0')
export class OrdersService {
  constructor(
    private readonly db:    Database,                       // injected
    private readonly cache: CacheService,                   // injected
    @Inject(LOGGER_TOKEN) private readonly logger: ILogger, // injected
  ) {}

  @Public()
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

- Le conteneur a instancié cet objet exactement une fois (portée par défaut :
  Singleton) et le réutilise pour chaque appel.
- `this.logger` provient de `LoggerModule` (et peut être scopé via
  `logger.child({ service: 'orders' })` ou `@Logger('orders')`).
- Comme `@Contract(OrdersContract)` se trouve au-dessus de `@Service`, Netron valide
  l'argument `id` par rapport à `IdSchema` *avant* l'exécution du corps de la méthode (en levant
  `TitanError` `400 INVALID_ARGUMENT` en cas de non-conformité ; pour `@Validate` ou la validation de `output`
  avec `422 ValidationError`, encapsulez avec `ValidationMiddleware`).
- Si vous installez `@omnitron-dev/titan/tracing` dans votre middleware d'entrée
  (`extractTraceparent` + `withTrace`), `currentTrace()` reste lié tout au long de la
  portée asynchrone (notez que Netron ne propage pas automatiquement les en-têtes `traceparent` dans la version
  `v0.4.48` — transmettez explicitement les en-têtes sortants via `formatTraceparent`).
- Le comportement des erreurs sur le réseau dépend du transport :
  - Une `TitanError` (y compris les sous-classes telles que `NetronError`, `HttpError`,
    `ValidationError`) transite intacte avec ses propriétés `code`, `httpStatus`, `message`
    et `details` sur tous les transports.
  - Une simple erreur `Error` / `TypeError` levée sur **HTTP** passe par
    `toTitanError` et est renvoyée sous forme de `500 INTERNAL_ERROR`. Sur les **transports
    binaires** (WebSocket, TCP, Unix), le sérialiseur msgpack encode
    les sous-classes standard de `Error` via l'extension `126`, en préservant l'identité de la classe et le
    message tout en supprimant par défaut les traces de pile (voir
    [Sérialisation](../netron/serialization.md)).

  Ce détail importe pour le contenu de vos messages : sur les transports binaires, **le
  message transite tel quel**, donc `throw new Error(\`bad password for ${user}\`)`
  envoie cette chaîne à l'appelant. Levez une `TitanError` avec un message
  délibérément destiné au client pour les erreurs attendues, et journalisez les détails sensibles
  séparément.

Vous écrivez la méthode comme si tout cela n'existait pas. Le framework se charge
de l'intégrer.

## Point de vue 3 — Du point de vue du cycle de vie {#viewpoint-3--from-the-lifecycles-perspective}

La machine à états du cycle de vie perçoit l'application comme **un ensemble de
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

Topological order for onDestroy (reverse):
  PaymentsService → OrdersService → CacheService → Database → LoggerService → ConfigService
```

Le framework garantit les points suivants :

- La méthode `onInit` d'un fournisseur n'est appelée qu'une fois que le `onInit` de chacune
  de ses dépendances a été résolu.
- Les fournisseurs sont démontés (`onDestroy` / `dispose` / `@PreDestroy`) avant que
  leurs modules propriétaires n'exécutent `onStop` / `onDestroy` dans l'ordre inverse des
  dépendances entre modules.
- Un échec lors d'un `onInit` immédiat (eager) rejette `Application.create()` ; un échec
  pendant le `onStart` d'un module annule les modules déjà démarrés via `onStop` et libère
  le conteneur.
- Un échec lors de `onStop` / `onDestroy` (sans expiration de délai) est journalisé et
  le nettoyage se poursuit pour les modules et fournisseurs restants.

C'est la même garantie que celle offerte par les frameworks DI modernes (Spring, Guice,
Dagger). L'implémentation de l'état du cycle de vie est disponible dans le
[dépôt source](https://github.com/omnitron-dev/omni/blob/v0.4.48/packages/titan/src/application/_internal/lifecycle-state.ts).
Ce fichier source ne constitue pas un import de paquet pris en charge ; utilisez les
[API d'application et de cycle de vie](../../reference/api-index.mdx) publiques.

## Trois principes à assimiler {#three-things-to-internalise}

### 1. Le conteneur est tout votre univers {#1-the-container-is-the-world}

Lorsque vous vous demandez « d'où vient X ? », la réponse est toujours : « le
conteneur l'a résolu à partir d'un fournisseur déclaré dans un module. » Toujours.
Il n'y a aucune variable globale. Il n'y a aucun singleton stocké sur `Object` ni
importé depuis un fichier `state.ts`. Si vous vous surprenez à vouloir recourir à un
état au niveau du module, vous sortez du modèle de Titan.

### 2. Les méthodes sont de simples méthodes {#2-methods-are-just-methods}

Une méthode `@Public` ne diffère en rien d'une méthode privée, si ce n'est que
Netron peut y acheminer des appels. Vous pouvez appeler `this.findById(...)` depuis
l'intérieur de la même classe ; c'est un appel de méthode normal. Vous pouvez appeler
`other.findById(...)` depuis un autre service dans le même processus ; c'est un
appel de méthode normal. Ce n'est que lorsque l'appel traverse le réseau que Netron
intervient — et l'intervention de Netron est invisible pour le corps de la
méthode.

C'est pourquoi tester des services Titan est simple : instanciez la classe avec
des dépendances simulées (mocks), puis appelez directement les méthodes. Aucun « client de test » n'est nécessaire,
à moins que vous ne testiez la couche réseau elle-même.

### 3. Le framework s'efface pendant l'exécution {#3-the-framework-gets-out-of-the-way}

Une fois qu'une `Application` a démarré, le framework ne fait presque rien
pendant une requête. Netron décode un paquet, recherche un service dans une
table (`Map`), valide les paramètres, appelle la méthode et encode le résultat. Le
conteneur n'est pas consulté à chaque appel (les services sont des singletons par
défaut ; leurs instances sont déjà en mémoire). Le cycle de vie n'est pas
consulté (il a terminé `onStart` et attend `onStop`).

Vous exécutez une méthode TypeScript sur un processus Node.js. Le
framework constitue l'échafaudage environnant, pas un interpréteur sollicité à chaque appel.

## Conséquences sur les performances {#what-this-means-for-performance}

Le chemin critique d'un service Titan est le suivant :

1. Le transport reçoit des octets.
2. msgpack désérialise les données en une requête.
3. Recherche du descripteur de service (une recherche dans une `Map`).
4. Validation des paramètres (validateur Zod précompilé).
5. Invocation de la méthode.
6. Sérialisation du résultat.
7. Le transport envoie des octets.

Les étapes 3 à 6 relèvent du code du framework. Elles s'exécutent en O(1) par appel. Le conteneur DI
ne se trouve pas sur le chemin critique. Le cycle de vie n'est pas sur le chemin critique. Le
bus d'événements n'est pas sur le chemin critique.

Lorsque vous optimisez Titan pour le débit, vous optimisez le corps de votre méthode,
vos schémas de validation et votre configuration de transport. Le
framework lui-même est pratiquement invisible à l'exécution.

Consultez la page sur le [démarrage de l'application](../application/bootstrap.md) pour connaître l'ordre dans lequel Titan construit le conteneur et démarre les transports.
