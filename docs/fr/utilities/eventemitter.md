---
sidebar_position: 4
id: "fr/utilities/eventemitter"
slug: "/fr/docs/utilities/eventemitter"
title: "Émetteur d'événements"
description: "Émetteur d'événements asynchrone avec motifs parallèle, séquentiel et de réduction."
locale: "fr"
canonicalId: "utilities/eventemitter"
canonicalSha256: "68f3d536b02008db"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

Un émetteur d'événements pensé d'abord pour l'asynchrone (implémentation personnalisée — sans dépendance à `eventemitter3`) qui fonctionne dans Node, Bun et le navigateur. Il ajoute des motifs d'émission parallèle, séquentielle et par réduction par-dessus un émetteur synchrone standard, ainsi qu'une sous-classe `EnhancedEventEmitter` dotée de jokers, d'un historique, de métriques et d'une planification.

Vérifié par rapport à `packages/eventemitter/src/`.

## Pourquoi ne pas utiliser un simple émetteur synchrone ? {#why-not-just-a-plain-sync-emitter}

L'`EventEmitter` intégré à Node appelle les gestionnaires de façon **synchrone** dans leur ordre d'enregistrement. Cela pose problème dans deux cas courants :

1. **Des gestionnaires asynchrones qui doivent s'exécuter en parallèle** — l'émission synchrone n'attend pas leur résolution ; les promesses passent à travers `.emit()`.
2. **Des gestionnaires asynchrones qui produisent un résultat dérivé** — il n'existe aucun mécanisme intégré pour effectuer une réduction.

Ce paquet résout ces deux problèmes. L'interface standard `on` / `once` / `emit` / `off` est conservée ; les méthodes asynchrones `emit*` viennent s'y ajouter.

## Démarrage rapide {#quick-start}

```typescript
import { EventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EventEmitter();

bus.on('user.created', async (user) => {
  await sendWelcomeEmail(user);
});

await bus.emitParallel('user.created', newUser);
```

> La classe de base `EventEmitter` n'est **pas** générique sur une table d'événements et utilise un typage souple `(event, ...args)`. Pour des événements mappés à typage sûr (`emitTyped`), des jokers, un historique et des métriques, utilisez `EnhancedEventEmitter<TEventMap>` (ci-dessous).

## Quatre motifs d'émission {#four-emission-patterns}

| Méthode | Comportement | Cas d'usage |
| ------- | ------------ | ----------- |
| `emit(event, ...args)` | Synchrone, renvoie un `boolean` | Envoi sans attente (« fire-and-forget »), gestionnaires synchrones |
| `emitParallel(event, ...args)` | Attend tous les gestionnaires simultanément ; se résout en un tableau de résultats | Effets de bord indépendants (e-mail + journalisation + analytique) |
| `emitSerial(event, ...args)` | Attend les gestionnaires un par un dans l'ordre d'enregistrement ; se résout en un tableau de résultats | Pipelines sensibles à l'ordre d'exécution |
| `emitReduce(event, ...args)` | Chaîne les gestionnaires ; chacun reçoit la valeur de retour du précédent | Construction progressive d'un résultat via des middlewares |
| `emitReduceRight(event, ...args)` | Comme `emitReduce`, mais en ordre inverse | Pipelines associatifs à droite |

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

La valeur initiale correspond à l'argument (ou aux arguments) que vous passez après le nom de l'événement ; chaque gestionnaire reçoit en argument la **valeur de retour** du précédent, à la manière d'un middleware.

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

Utile pour éviter une ruée de gestionnaires sollicitant des ressources limitées (connexions à une base de données, API tierces, traitements intensifs pour le processeur).

## Gestion des abonnements {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

`subscribe()` renvoie une fonction `() => void` — plus propre que `.off()` pour le nettoyage dans un `useEffect` React.

## Abonnements avec jokers {#wildcard-subscriptions}

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();   // wildcards on by default; delimiter '.'

bus.on('user.*', (data, metadata) => {
  // wildcard handlers receive (data, metadata); the matched event
  // name is in metadata.event
  console.log(`user event: ${metadata.event}`, data);
});

bus.emit('user.created', user);    // matches
bus.emit('user.deleted', user);    // matches
bus.emit('order.placed', order);   // doesn't match
```

`EnhancedEventEmitter` (une sous-classe de `EventEmitter`) ajoute la prise en charge des jokers et des espaces de noms, ainsi que l'historique, les métriques et la planification. Son constructeur accepte `{ wildcard?, delimiter?, concurrency? }` — les jokers sont activés par défaut, sauf si `wildcard: false` est précisé. Utilisez `**` pour correspondre à plusieurs niveaux de délimiteur.

## Historique {#history}

L'historique est intégré à `EnhancedEventEmitter` — activez-le, puis interrogez-le ou rejouez des événements :

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage? }

bus.emit('user.created', user);

await bus.getHistory({ event: 'user.*' });   // EventFilter: { event?, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

Il s'appuie par défaut sur `MemoryEventStorage` (un tampon borné) ; vous pouvez passer un `storage` personnalisé implémentant l'interface `EventStorage`. Les classes `EventHistory` et `MemoryEventStorage` sont également exportées si vous souhaitez assembler l'historique manuellement.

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

Compteurs par événement, compteurs d'erreurs et latence. La classe collectrice sous-jacente est exportée sous le nom `MetricsCollector`.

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

`ScheduleOptions` correspond à `{ delay?, at?, cron?, retry?, persistent? }`. La classe autonome `EventScheduler` — `schedule(event, data, options, emitFn)`, `cancel(id)`, `cancelAll()` — est également exportée.

## Où il est utilisé dans la pile {#where-its-used-in-the-stack}

| Module | Rôle |
| ------ | ---- |
| `titan-events` | Fondation de `EventsService` / `EventBusService` |
| `titan-telemetry-relay` | Bus interne pour les entrées de télémétrie (sous-classe d'`EventEmitter`) |
| Démon Omnitron | Signalisation inter-sous-systèmes |
| `titan-pm` | Événements de cycle de vie des processus (`process:crash`, `pool:scaled`, …) |
| `titan-discovery` | Événements du registre de nœuds |

## Quand utiliser ce paquet plutôt que `titan-events` {#when-to-use-this-vs-titan-events}

| Si vous… | Utilisez |
| -------- | -------- |
| Avez besoin d'un émetteur intra-processus dans une seule classe ou un seul module | Ce paquet directement |
| Avez besoin d'un module intégré à Titan avec injection de dépendances, validation de schémas et persistance | [`titan-events`](../titan/modules/events.mdx) |
| Avez besoin d'événements inter-processus avec garantie de livraison « au moins une fois » | [`titan-notifications`](../titan/modules/notifications.mdx) |

Ce paquet constitue la **primitive** ; `titan-events` est l'intégration au framework bâtie autour.

## Performances {#performance}

| Opération | Temps |
| --------- | ----- |
| `emit()` synchrone simple | < 1 μs (recherche des écouteurs adossée à une `Map`) |
| `emitParallel` avec N gestionnaires asynchrones | dominé par le gestionnaire le plus lent |
| `emitSerial` avec N gestionnaires asynchrones | somme de tous les gestionnaires + surcoût des `Promise` |
| Correspondance par joker | O(handlers) par émission (parcours linéaire) |
| Abonnement / désabonnement | O(1) |

## Voir aussi {#see-also}

- [titan-events](../titan/modules/events.mdx) — Module Titan fondé sur ce paquet
- [common](./common.md) — Utilitaire frère (`pLimit` alimente le limiteur de concurrence)
