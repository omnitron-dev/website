---
sidebar_position: 4
id: "fr/utilities/eventemitter"
slug: "/fr/docs/utilities/eventemitter"
title: "Émetteur d'événements"
description: "Émetteur d'événements asynchrone avec modèles parallèle, sériel et de réduction."
locale: "fr"
canonicalId: "utilities/eventemitter"
canonicalSha256: "229fd88cc6dbcfda"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

Un émetteur d'événements conçu avant tout pour l'asynchrone (implémentation personnalisée — sans dépendance à `eventemitter3`) qui fonctionne sous Node, Bun et dans le navigateur. Il ajoute des modèles d'émission en parallèle, en série et par réduction par-dessus un émetteur synchrone standard, ainsi qu'une sous-classe `EnhancedEventEmitter` dotée de jokers, d'un historique, de métriques et de planification.

Vérifié par rapport à `packages/eventemitter/src/`.

## Pourquoi ne pas utiliser un simple émetteur synchrone ? {#why-not-just-a-plain-sync-emitter}

L'`EventEmitter` intégré de Node appelle les gestionnaires de façon **synchrone**, dans l'ordre d'enregistrement. Ce comportement est inadapté dans deux cas courants :

1. **Des gestionnaires asynchrones devant s'exécuter en parallèle** — l'émission synchrone n'attend pas ; les promesses passent à travers `.emit()`.
2. **Des gestionnaires asynchrones produisant un résultat dérivé** — il n'existe aucun mécanisme intégré de réduction.

Ce paquet résout ces deux problèmes. L'interface standard `on` / `once` / `emit` / `off` est conservée ; les méthodes asynchrones `emit*` s'y ajoutent.

## Démarrage rapide {#quick-start}

```typescript
import { EventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EventEmitter();

bus.on('user.created', async (user) => {
  await sendWelcomeEmail(user);
});

await bus.emitParallel('user.created', newUser);
```

> La classe de base `EventEmitter` n'est **pas** générique sur une table d'événements et utilise un typage souple `(event, ...args)`. Pour des événements typés de manière sûre (`emitTyped`), des jokers, un historique et des métriques, utilisez `EnhancedEventEmitter<TEventMap>` (ci-dessous).

## Quatre modèles d'émission {#four-emission-patterns}

| Méthode | Comportement | Cas d'usage |
| ------- | ------------ | ----------- |
| `emit(event, ...args)` | Synchrone, renvoie un `boolean` | Fire-and-forget, gestionnaires synchrones |
| `emitParallel(event, ...args)` | Attend tous les gestionnaires simultanément ; se résout en un tableau de résultats | Effets de bord indépendants (e-mail + journalisation + analytique) |
| `emitSerial(event, ...args)` | Attend les gestionnaires un par un dans l'ordre d'enregistrement ; se résout en un tableau de résultats | Pipelines sensibles à l'ordre d'exécution |
| `emitReduce(event, ...args)` | Enchaîne les gestionnaires ; chacun reçoit la valeur de retour du précédent | Construction d'un résultat via des middlewares |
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

La valeur initiale correspond aux arguments que vous passez après le nom de l'événement ; chaque gestionnaire reçoit la **valeur de retour** du précédent en argument, à la manière d'un middleware.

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

Utile pour éviter une ruée de gestionnaires sollicitant des ressources limitées (connexions à la base de données, API tierces, traitements intensifs en CPU).

## Gestion des abonnements {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

`subscribe()` renvoie une fonction `() => void` — plus propre que `.off()` dans la fonction de nettoyage d'un `useEffect` React.

## Abonnements avec jokers {#wildcard-subscriptions}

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

`EnhancedEventEmitter<TEventMap>` (une sous-classe d'`EventEmitter`) ajoute la gestion des jokers et des espaces de noms, des tables typées (`onTyped`, `emitTyped`), des gestionnaires enrichis (`onEnhanced`, `subscribeEnhanced`), la livraison avec accusé de réception (`emitAcknowledged`, acceptant soit un `DeliverySubscriptions` statique, soit un fournisseur paresseux `() => DeliverySubscriptions` évalué une seule fois après l'exécution des intercepteurs `before`, et liant son protocole de livraison à la classe propriétaire via `Symbol.for('@omnitron-dev/eventemitter/ack-owner/v2')`), le traitement par lots (`subscribeBatch`), les intercepteurs (`addInterceptor`), `throttle`/`debounce`, `dispose()`, ainsi que l'historique, les métriques et la planification. Son constructeur accepte `{ wildcard?, delimiter?, concurrency? }` — les jokers sont activés sauf si `wildcard: false`. Utilisez `**` pour correspondre à travers plusieurs niveaux de délimiteur.

> **Important :** Appeler directement `.emit(event, ...args)` sur `EnhancedEventEmitter` vérifie uniquement `throttle`/`debounce` et délègue directement à `super.emit()` — cela ne distribue **jamais** les écouteurs avec jokers, n'attache pas `metadata` et n'enregistre ni historique ni métriques. Utilisez `emitEnhanced()`, `emitTyped()` ou `emitAcknowledged()` pour bénéficier de ces fonctionnalités. Notez également que `EnhancedEventEmitter.emitReduce(event, data, initialValue, metadata?)` prend une signature d'arguments différente de celle de la classe de base `EventEmitter.emitReduce(event, ...args)`.

## Historique {#history}

L'historique est intégré à `EnhancedEventEmitter` — activez-le, puis interrogez-le ou rejouez les événements :

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage?, metadataOnly? }

bus.emitEnhanced('user.created', user);

await bus.getHistory({ event: 'user.*' });   // EventFilter: { event?, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

S'appuie par défaut sur `MemoryEventStorage` (un tampon borné) ; passez un `storage` personnalisé implémentant l'interface `EventStorage`. Les classes `EventHistory` et `MemoryEventStorage` sont également exportées si vous souhaitez assembler l'historique manuellement. Définir `metadataOnly: true` sur `enableHistory` reste persistant une fois activé et omet les charges utiles des événements dans les entrées stockées (appeler `replay()` lève alors `'Cannot replay metadata-only history'`). Notez également que `EmitOptions.propagate`, `WildcardOptions.maxListeners`, `ListenerOptions.priority`, `ListenerOptions.circuitBreaker` et `ErrorHandlingOptions` sont déclarés dans les types comme `NOT IMPLEMENTED` en `v0.4.46`.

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

Compteurs par événement, compteurs d'erreurs et latence. La classe de collecte sous-jacente est exportée sous le nom `MetricsCollector`.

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

`ScheduleOptions` prend en charge `{ delay?, at?, cron?, retry? }`. Toutes les émissions planifiées résident strictement en mémoire et sont perdues lors du redémarrage du processus (un champ optionnel `persistent` existe uniquement dans l'interface TypeScript et n'est **pas implémenté**). Notez que l'analyseur `cron` d'`EventScheduler` est un stub minimal ne reconnaissant que quatre expressions littérales (`'* * * * *'`, `'*/5 * * * *'`, `'0 * * * *'`, `'0 0 * * *'`) et se rabattant silencieusement sur un intervalle d'une heure pour toute autre chaîne cron — utilisez [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) pour les tâches cron en production. La classe autonome `EventScheduler` — `schedule(event, data, options, emitFn)`, `cancel(id)`, `cancelAll()` — est également exportée.

## Où est-il utilisé dans la pile {#where-its-used-in-the-stack}

| Module | Usage |
| ------ | ----- |
| `titan-events` | Base de `EventsService` / `EventBusService` |
| `titan-telemetry-relay` | Bus interne pour les entrées de télémétrie (sous-classe d'`EventEmitter`) |
| Démon Omnitron | Signalisation inter-sous-systèmes |
| `titan-pm` | Événements du cycle de vie des processus (`process:crash`, `pool:scaled`, …) |
| `titan-discovery` | Événements du registre de nœuds |

## Quand utiliser ce paquet plutôt que `titan-events` {#when-to-use-this-vs-titan-events}

| Si vous… | Utilisez |
| -------- | -------- |
| Avez besoin d'un émetteur en processus dans une seule classe / un seul module | Ce paquet directement |
| Avez besoin d'un module intégré à Titan avec injection de dépendances, validation de schéma et persistance | [`titan-events`](../titan/modules/events.mdx) |
| Avez besoin d'événements inter-processus avec livraison au moins une fois | [`titan-notifications`](../titan/modules/notifications.mdx) |

Ce paquet est la **primitive** ; `titan-events` est l'intégration au framework qui l'entoure.

## Performances {#performance}

| Opération | Temps |
| --------- | ----- |
| `emit()` synchrone unique | < 1 μs (recherche d'écouteurs adossée à une `Map`) |
| `emitParallel` avec N gestionnaires asynchrones | dominé par le gestionnaire le plus lent |
| `emitSerial` avec N gestionnaires asynchrones | somme de tous les gestionnaires + surcoût des `Promise` |
| Correspondance par joker | O(gestionnaires) par émission (balayage linéaire) |
| Abonnement / désabonnement | O(1) |

## Voir aussi {#see-also}

- [titan-events](../titan/modules/events.mdx) — module Titan construit sur ce paquet
- [common](./common.md) — utilitaire frère (`pLimit` alimente le limiteur de concurrence)
