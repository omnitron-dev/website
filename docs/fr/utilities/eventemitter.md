---
sidebar_position: 4
id: "fr/utilities/eventemitter"
slug: "/fr/docs/utilities/eventemitter"
title: "Émetteur d'événements"
description: "Émetteur d'événements asynchrone avec des modèles d'exécution parallèle, séquentielle et par réduction."
locale: "fr"
canonicalId: "utilities/eventemitter"
canonicalSha256: "fd6ee606235d437f"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

Un émetteur d'événements conçu d'abord pour l'asynchrone (implémentation
personnalisée — sans dépendance à `eventemitter3`) qui fonctionne dans Node, Bun
et le navigateur. Il ajoute des modèles d'émission parallèle, séquentielle et par
réduction par-dessus un émetteur synchrone standard, ainsi qu'une sous-classe
`EnhancedEventEmitter` dotée de jokers, d'un historique, de métriques et de
planification.

Vérifié par rapport à `packages/eventemitter/src/`.

## Pourquoi ne pas utiliser un simple émetteur synchrone ? {#why-not-just-a-plain-sync-emitter}

Le `EventEmitter` intégré à Node appelle les gestionnaires **de manière
synchrone** dans l'ordre d'enregistrement. Cela pose problème dans deux cas
courants :

1. **Des gestionnaires asynchrones qui doivent s'exécuter en parallèle** —
   l'émission synchrone n'attend pas leur résolution ; les promesses passent à
   travers `.emit()`.
2. **Des gestionnaires asynchrones qui produisent un résultat dérivé** — il
   n'existe aucun mécanisme intégré pour effectuer une réduction.

Ce paquet résout ces deux problèmes. L'interface standard `on` / `once` /
`emit` / `off` est conservée ; les méthodes asynchrones `emit*` viennent s'y
ajouter.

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
> d'événements et utilise un typage souple `(event, ...args)`. Pour des
> événements mappés typés de manière sûre (`emitTyped`), des jokers, un
> historique et des métriques, utilisez `EnhancedEventEmitter<TEventMap>`
> (ci-dessous).

## Quatre modèles d'émission {#four-emission-patterns}

| Méthode | Comportement | Cas d'usage |
| ------- | ------------ | ----------- |
| `emit(event, ...args)` | Synchrone, renvoie un `boolean` | Envoi sans attente (*fire-and-forget*), gestionnaires synchrones |
| `emitParallel(event, ...args)` | Attend tous les gestionnaires simultanément ; se résout en un tableau de résultats | Effets de bord indépendants (e-mail + journalisation + analytique) |
| `emitSerial(event, ...args)` | Attend les gestionnaires un par un dans l'ordre d'enregistrement ; se résout en un tableau de résultats | Pipelines sensibles à l'ordre |
| `emitReduce(event, ...args)` | Chaîne les gestionnaires ; chacun reçoit la valeur de retour du précédent | Construction d'un résultat via des middlewares |
| `emitReduceRight(event, ...args)` | Comme `emitReduce` mais en ordre inverse | Pipelines associatifs à droite |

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

La valeur initiale est constituée du ou des arguments que vous passez après le
nom de l'événement ; chaque gestionnaire reçoit la **valeur de retour** du
précédent comme argument. À la manière d'un middleware.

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

Utile pour éviter une ruée de gestionnaires sollicitant des ressources
limitées (connexions à la base de données, API tierces, traitements gourmands en
CPU).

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

## Abonnements par joker {#wildcard-subscriptions}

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
// history, and metrics.
await bus.emitEnhanced('user.created', user);    // matches
await bus.emitEnhanced('user.deleted', user);    // matches
await bus.emitEnhanced('order.placed', order);   // doesn't match
```

`EnhancedEventEmitter<TEventMap>` (une sous-classe de `EventEmitter`) ajoute la
gestion des jokers et des espaces de noms, des cartes typées (`onTyped`,
`emitTyped`), des gestionnaires enrichis (`onEnhanced`, `subscribeEnhanced`), la
livraison avec accusé de réception (`emitAcknowledged`), le traitement par lots
(`subscribeBatch`), les intercepteurs (`addInterceptor`), `throttle`/`debounce`,
`dispose()`, ainsi que l'historique, les métriques et la planification. Son
constructeur accepte `{ wildcard?, delimiter?, concurrency? }` — les jokers sont
activés sauf si `wildcard: false`. Utilisez `**` pour correspondre à travers
plusieurs niveaux de délimiteurs.

> **Important :** Appeler un simple `.emit(event, ...args)` sur
> `EnhancedEventEmitter` vérifie uniquement `throttle`/`debounce` et délègue
> directement à `super.emit()` — cela ne distribue **jamais** les écouteurs
> par joker, n'attache pas `metadata` et n'enregistre ni historique ni métriques.
> Utilisez `emitEnhanced()`, `emitTyped()` ou `emitAcknowledged()` pour ces
> fonctionnalités. Notez également que
> `EnhancedEventEmitter.emitReduce(event, data, initialValue, metadata?)` prend
> une signature d'arguments différente de celle de la méthode de base
> `EventEmitter.emitReduce(event, ...args)`.

## Historique {#history}

L'historique est intégré à `EnhancedEventEmitter` — activez-le, puis interrogez
ou rejouez les événements :

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage? }

await bus.emitEnhanced('user.created', user);

await bus.getHistory({ event: 'user.*' });   // EventFilter: { event?, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

Reposant par défaut sur `MemoryEventStorage` (un tampon borné) ; passez un
`storage` personnalisé implémentant l'interface `EventStorage`. Les classes
`EventHistory` et `MemoryEventStorage` sont également exportées si vous
souhaitez câbler l'historique manuellement.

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

Compteurs par événement, compteurs d'erreurs, latence. La classe de collecte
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
émissions planifiées résident strictement en mémoire et sont perdues lors d'un
redémarrage du processus (un champ optionnel `persistent` existe uniquement sur
l'interface TypeScript et n'est **pas implémenté**). La classe autonome
`EventScheduler` — `schedule(event, data, options, emitFn)`, `cancel(id)`,
`cancelAll()` — est également exportée.

## Où il est utilisé dans la pile {#where-its-used-in-the-stack}

| Module | Usage |
| ------ | ----- |
| `titan-events` | Base de `EventsService` / `EventBusService` |
| `titan-telemetry-relay` | Bus interne pour les entrées de télémétrie (sous-classe d'EventEmitter) |
| Démon Omnitron | Signalisation inter-sous-systèmes |
| `titan-pm` | Événements du cycle de vie des processus (`process:crash`, `pool:scaled`, …) |
| `titan-discovery` | Événements du registre de nœuds |

## Quand l'utiliser par rapport à `titan-events` {#when-to-use-this-vs-titan-events}

| Si vous… | Utilisez |
| -------- | -------- |
| Avez besoin d'un émetteur intra-processus dans une seule classe ou un seul module | Ce paquet directement |
| Avez besoin d'un module intégré à Titan avec injection de dépendances, validation de schéma et persistance | [`titan-events`](../titan/modules/events.mdx) |
| Avez besoin d'événements inter-processus avec livraison au moins une fois | [`titan-notifications`](../titan/modules/notifications.mdx) |

Ce paquet est la **primitive** ; `titan-events` constitue l'intégration
framework qui l'entoure.

## Performances {#performance}

| Opération | Temps |
| --------- | ----- |
| `emit()` synchrone simple | < 1 μs (recherche des écouteurs adossée à une `Map`) |
| `emitParallel` avec N gestionnaires asynchrones | dominé par le gestionnaire le plus lent |
| `emitSerial` avec N gestionnaires asynchrones | somme de tous les gestionnaires + surcoût des `Promise` |
| Correspondance par joker | O(handlers) par émission (parcours linéaire) |
| Abonnement / désabonnement | O(1) |

## Voir aussi {#see-also}

- [titan-events](../titan/modules/events.mdx) — module Titan bâti sur ce paquet
- [common](./common.md) — utilitaire frère (`pLimit` alimente le limiteur de concurrence)
