---
sidebar_position: 4
id: "fr/utilities/eventemitter"
slug: "/fr/docs/utilities/eventemitter"
title: "Émetteur d'événements (eventemitter)"
description: "Émetteur d'événements asynchrone avec modèles parallèle, séquentiel et par réduction."
locale: "fr"
canonicalId: "utilities/eventemitter"
canonicalSha256: "a7726bf76cc0b42d"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

Un émetteur d'événements orienté asynchrone (implémentation personnalisée — sans
dépendance à `eventemitter3`) qui fonctionne sous Node, Bun et dans le
navigateur. Il ajoute des modèles d'émission parallèle, séquentielle et par
réduction par-dessus un émetteur synchrone standard, ainsi qu'une sous-classe
`EnhancedEventEmitter` dotée de caractères génériques, d'un historique, de
métriques et de la planification.

Vérifié par rapport à `packages/eventemitter/src/`.

## Pourquoi ne pas utiliser un simple émetteur synchrone ? {#why-not-just-a-plain-sync-emitter}

L'`EventEmitter` intégré à Node appelle les gestionnaires de manière **synchrone**
dans l'ordre d'enregistrement. Cela ne convient pas dans deux cas courants :

1. **Des gestionnaires asynchrones qui doivent s'exécuter en parallèle** — l'émission
   synchrone n'attend pas leur résolution ; les promesses passent à travers `.emit()`.
2. **Des gestionnaires asynchrones qui produisent un résultat dérivé** — il n'existe
   aucun mécanisme intégré pour effectuer une réduction.

Ce paquet résout ces deux problèmes. L'interface standard `on` / `once` / `emit` /
`off` est préservée ; les méthodes asynchrones `emit*` viennent s'y ajouter.

## Démarrage rapide {#quick-start}

```typescript
import { EventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EventEmitter();

bus.on('user.created', async (user) => {
  await sendWelcomeEmail(user);
});

await bus.emitParallel('user.created', newUser);
```

> La classe de base `EventEmitter` n'est **pas** générique sur une carte
> d'événements et utilise un typage souple `(event, ...args)`. Pour des événements
> typés par carte (`emitTyped`), des caractères génériques, un historique et des
> métriques, utilisez `EnhancedEventEmitter<TEventMap>` (ci-dessous).

## Quatre modèles d'émission {#four-emission-patterns}

| Méthode | Comportement | Cas d'usage |
| ------- | ------------ | ----------- |
| `emit(event, ...args)` | Synchrone, renvoie `boolean` | Envoi sans attente (*fire-and-forget*), gestionnaires synchrones |
| `emitParallel(event, ...args)` | Attend tous les gestionnaires simultanément ; se résout en un tableau de résultats | Effets de bord indépendants (e-mail + journalisation + analytique) |
| `emitSerial(event, ...args)` | Attend les gestionnaires un par un dans l'ordre d'enregistrement ; se résout en un tableau de résultats | Pipelines sensibles à l'ordre d'exécution |
| `emitReduce(event, ...args)` | Chaîne les gestionnaires ; chacun reçoit la valeur retournée par le précédent | Construction progressive d'un résultat via des intergiciels (*middlewares*) |
| `emitReduceRight(event, ...args)` | Comme `emitReduce`, mais dans l'ordre inverse | Pipelines associatifs à droite |

### `emitParallel` {#emitparallel}

```typescript
bus.on('order.placed', async (order) => sendConfirmation(order));
bus.on('order.placed', async (order) => updateInventory(order));
bus.on('order.placed', async (order) => trackAnalytics(order));

await bus.emitParallel('order.placed', order);
// All three handlers run concurrently; resolves when all complete.
// If any throws, the others still run; the error propagates.
```

### `emitSerial` {#emitserial}

```typescript
bus.on('migration.run', async () => createTables());
bus.on('migration.run', async () => seedDefaults());
bus.on('migration.run', async () => buildIndexes());

await bus.emitSerial('migration.run');
// Runs in order; awaits each before next.
// If one throws, subsequent handlers don't run.
```

### `emitReduce` {#emitreduce}

```typescript
bus.on('request.transform', async (req) => ({ ...req, signed: true }));
bus.on('request.transform', async (req) => ({ ...req, compressed: true }));
bus.on('request.transform', async (req) => ({ ...req, retries: 3 }));

const final = await bus.emitReduce('request.transform', initialReq);
// final = { ...initialReq, signed: true, compressed: true, retries: 3 }
```

La valeur initiale (*seed*) correspond au(x) argument(s) passé(s) après le nom
de l'événement ; chaque gestionnaire reçoit la **valeur de retour** du
précédent comme argument, à la manière d'un *middleware*.

## Contrôle de la concurrence {#concurrency-control}

```typescript
const bus = new EventEmitter(3);     // or: bus.setConcurrency(3)

bus.on('image.process', heavyTransform);

// Even if you emit 100 events in a tight loop, at most 3
// instances of heavyTransform run concurrently.
for (const img of images) {
  bus.emitParallel('image.process', img);
}
```

Utile pour éviter l'engorgement des gestionnaires qui sollicitent des ressources
limitées (connexions à une base de données, API tierces, tâches limitées par le CPU).

## Gestion des abonnements {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

`subscribe()` renvoie une fonction `() => void` — plus propre que `.off()` dans
le nettoyage d'un `useEffect` React.

## Abonnements avec caractères génériques {#wildcard-subscriptions}

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();   // wildcards on by default; delimiter '.'

bus.on('user.*', (data, metadata) => {
  // wildcard handlers receive (data, metadata); the matched event
  // name is in metadata.event
  console.log(`user event: ${metadata.event}`, data);
});

// Use emitEnhanced() / emitTyped() / emitAcknowledged() — plain sync emit()
// delegates to base EventEmitter.emit() and skips wildcards, metadata,
// history, and metrics. Note: emitEnhanced() and emitTyped() are synchronous
// and return boolean (only emitAcknowledged() returns Promise<void>).
bus.emitEnhanced('user.created', user);    // matches
bus.emitEnhanced('user.deleted', user);    // matches
bus.emitEnhanced('order.placed', order);   // doesn't match
```

`EnhancedEventEmitter<TEventMap>` (une sous-classe d'`EventEmitter`) ajoute la
gestion des caractères génériques et des espaces de noms, des cartes typées
(`onTyped`, `emitTyped`), des gestionnaires enrichis (`onEnhanced`,
`subscribeEnhanced`), la livraison avec accusé de réception (`emitAcknowledged`,
qui accepte soit un objet statique `DeliverySubscriptions`, soit un fournisseur
paresseux `() => DeliverySubscriptions` évalué une seule fois après l'exécution
des intercepteurs `before`, et qui lie son protocole de livraison à la classe
propriétaire via `Symbol.for('@omnitron-dev/eventemitter/ack-owner/v2')`), le
traitement par lots (`subscribeBatch`), des intercepteurs (`addInterceptor`),
`throttle`/`debounce`, `dispose()`, ainsi que l'historique, les métriques et la
planification. Son constructeur accepte `{ wildcard?, delimiter?, concurrency? }`
— les caractères génériques sont activés par défaut sauf si `wildcard: false` est
spécifié. Utilisez `**` pour faire correspondre plusieurs niveaux de délimiteurs.

> **Important :** Appeler simplement `.emit(event, ...args)` sur
> `EnhancedEventEmitter` ne vérifie que le `throttle`/le `debounce` et délègue
> directement à `super.emit()` — cela ne déclenche **jamais** les écouteurs avec
> caractères génériques, n'attache pas de `metadata` et n'enregistre ni
> l'historique ni les métriques. Utilisez `emitEnhanced()`, `emitTyped()` ou
> `emitAcknowledged()` pour bénéficier de ces fonctionnalités. Notez également que
> `EnhancedEventEmitter.emitReduce(event, data, initialValue, metadata?)` attend
> une signature d'arguments différente de celle de la méthode de base
> `EventEmitter.emitReduce(event, ...args)`.

## Historique {#history}

L'historique est intégré à `EnhancedEventEmitter` — activez-le, puis
interrogez-le ou rejouez-le :

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage?, metadataOnly? }

bus.emitEnhanced('user.created', user);

await bus.getHistory({ event: /^user\./ });   // EventFilter: { event?: string (substring) | RegExp, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

Il s'appuie par défaut sur `MemoryEventStorage` (un tampon borné) ; vous pouvez
passer un `storage` personnalisé implémentant l'interface `EventStorage`. Les
classes `EventHistory` et `MemoryEventStorage` sont également exportées si vous
souhaitez configurer l'historique manuellement. Définir `metadataOnly: true` sur
`enableHistory` est persistant une fois activé et omet les charges utiles des
événements dans les entrées stockées (appeler `replay()` lève alors l'erreur
`'Cannot replay metadata-only history'`). Notez également que
`EmitOptions.propagate`, `WildcardOptions.maxListeners`,
`ListenerOptions.priority`, `ListenerOptions.circuit` et
`ErrorHandlingOptions` sont déclarés dans les types comme `NOT IMPLEMENTED` dans
la version `v0.4.51`.

## Métriques {#metrics}

Les métriques sont également intégrées à `EnhancedEventEmitter` :

```typescript
const bus = new EnhancedEventEmitter();
bus.enableMetrics({ slowThreshold: 100, sampleRate: 1 });

// Some time later:
const m = bus.getMetrics();
// {
//   eventsEmitted, eventsFailed,
//   eventCounts:       Map<event, count>,
//   errorCounts:       Map<event, count>,
//   avgProcessingTime: Map<event, ms>,
//   slowestEvents:     Array<{ event, duration }>,
//   listenerCount:     Map<event, count>,
//   memoryUsage,
// }

bus.getMetricsSummary();   // human-readable string
```

Compteurs par événement, compteurs d'erreurs, latence. La classe collectrice
sous-jacente est exportée sous le nom `MetricsCollector`.

## Émissions planifiées {#scheduled-emissions}

La planification est intégrée à `EnhancedEventEmitter` via `schedule()` :

```typescript
const bus = new EnhancedEventEmitter();

// Fire once in 5 seconds:
bus.schedule('reminder.fire', { userId }, { delay: 5_000 });

// Fire at a specific time:
const id = bus.schedule('report.run', {}, { at: new Date('2026-01-01T00:00:00Z') });

// Cancel:
bus.cancelSchedule(id);
```

`ScheduleOptions` prend en charge `{ delay?, at?, cron?, retry? }`. Toutes les
émissions planifiées résident strictement en mémoire et sont perdues lors du
redémarrage du processus (un champ optionnel `persistent` existe uniquement sur
l'interface TypeScript et n'est **pas implémenté**). Notez que l'analyseur `cron`
d'`EventScheduler` est un stub minimaliste qui ne reconnaît que quatre
expressions littérales (`'* * * * *'`, `'*/5 * * * *'`, `'0 * * * *'`,
`'0 0 * * *'`) et se rabat silencieusement sur un intervalle d'une heure pour
toute autre chaîne cron — utilisez [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx)
pour les tâches cron de production. La classe autonome `EventScheduler` —
`schedule(event, data, options, emitFn)`, `cancel(id)`, `cancelAll()` — est
également exportée.

## Où il est utilisé dans la pile {#where-its-used-in-the-stack}

| Module | Usage |
| ------ | ----- |
| `titan-events` | Fondation de `EventsService` / `EventBusService` |
| `titan-telemetry-relay` | Bus interne pour les entrées de télémétrie (sous-classe d'`EventEmitter`) |
| Démon Omnitron | Signalisation inter-sous-systèmes |
| `titan-pm` | Événements du cycle de vie des processus (`process:crash`, `pool:scaled`, …) |
| `titan-discovery` | Événements du registre de nœuds |

## Quand utiliser ce paquet plutôt que `titan-events` {#when-to-use-this-vs-titan-events}

| Si vous… | Utilisez |
| -------- | -------- |
| Avez besoin d'un émetteur en processus dans une seule classe ou un seul module | Ce paquet directement |
| Avez besoin d'un module intégré à Titan avec injection de dépendances, validation de schéma et persistance | [`titan-events`](../titan/modules/events.mdx) |
| Avez besoin d'événements inter-processus avec livraison au moins une fois | [`titan-notifications`](../titan/modules/notifications.mdx) |

Ce paquet constitue la **primitive** ; `titan-events` en est l'intégration au
sein du framework.

## Performances {#performance}

| Opération | Temps |
| --------- | ----- |
| `emit()` synchrone unique | < 1 μs (recherche d'écouteurs adossée à une `Map`) |
| `emitParallel` avec N gestionnaires asynchrones | dominé par le gestionnaire le plus lent |
| `emitSerial` avec N gestionnaires asynchrones | somme de tous les gestionnaires + surcoût des `Promise` |
| Correspondance par caractère générique | O(handlers) par émission (parcours linéaire) |
| Abonnement / désabonnement | O(1) |

## Voir aussi {#see-also}

- [titan-events](../titan/modules/events.mdx) — module Titan construit sur cette base
- [common](./common.md) — utilitaire frère (`pLimit` alimente le limiteur de concurrence)
