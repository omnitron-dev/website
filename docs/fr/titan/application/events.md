---
sidebar_position: 5
id: "fr/titan/application/events"
slug: "/fr/docs/titan/application/events"
title: "Événements de l'application"
description: "Le bus d'événements du framework — ce qui est émis, à quoi s'abonner et ce qu'il faut ignorer."
locale: "fr"
canonicalId: "titan/application/events"
canonicalSha256: "62090be699f21db4"
---

# Événements de l'application {#application-events}

Le noyau émet un ensemble typé d'événements via le bus d'événements
`Application`. Abonnez-vous lorsque vous devez observer le comportement du framework ou
instrumenter le runtime.

## API {#api}

```typescript
import { ApplicationEvent } from '@omnitron-dev/titan';

app.on(ApplicationEvent.Started, (data) => { /* … */ });
app.off(ApplicationEvent.Started, handler);
app.once(ApplicationEvent.Started, (data) => { /* … */ });
app.emit(ApplicationEvent.Custom, { type: 'user.created', id, email });
```

`on`, `once` et `off` sont typés sur les valeurs de l'énumération `ApplicationEvent` (tandis que
`emit` et `emitAsync` acceptent `ApplicationEvent | string`). Les gestionnaires reçoivent
`(data, meta?)` où `meta` transporte les métadonnées de l'événement. Les valeurs de retour des gestionnaires sont
ignorées.

## Événements émis par le framework {#framework-emitted-events}

| Énumération                              | Valeur textuelle           | Charge utile (telle qu'émise par le noyau)                                                                 |
| ---------------------------------------- | -------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `ApplicationEvent.Starting`              | `'starting'`               | _(aucune)_                                                                                                 |
| `ApplicationEvent.Started`               | `'started'`                | _(aucune)_                                                                                                 |
| `ApplicationEvent.Stopping`              | `'stopping'`               | _(aucune)_                                                                                                 |
| `ApplicationEvent.Stopped`               | `'stopped'`                | _(aucune)_                                                                                                 |
| `ApplicationEvent.Error`                 | `'error'`                  | l'`Error` brute (ou `{ error }` provenant du bus)                                                          |
| `ApplicationEvent.ModuleRegistered`      | `'module:registered'`      | `{ module }`                                                                                               |
| `ApplicationEvent.ModuleStarted`         | `'module:started'`         | `{ module }`                                                                                               |
| `ApplicationEvent.ModuleStopped`         | `'module:stopped'`         | `{ module }`                                                                                               |
| `ApplicationEvent.ConfigChanged`         | `'config:changed'`         | `{ config }` (reconfiguration complète) ou `{ key, value }` (`setConfig`)                                  |
| `ApplicationEvent.HealthCheck`           | `'health:check'`           | _(réservé ; non émis par le noyau lui-même)_                                                               |
| `ApplicationEvent.Signal`                | `'signal'`                 | `{ signal }`                                                                                               |
| `ApplicationEvent.UncaughtException`     | `'uncaughtException'`      | `{ error }` (ou `{ error, recovered: true }`)                                                              |
| `ApplicationEvent.UnhandledRejection`    | `'unhandledRejection'`     | `{ reason, promise }` (ou `{ reason, promise, recovered: true }` pour les rejets opérationnels récupérés) |
| `ApplicationEvent.StateSave`             | `'state:save'`             | _(aucune)_                                                                                                 |
| `ApplicationEvent.ShutdownStart`         | `'shutdown:start'`         | `{ reason, details }`                                                                                      |
| `ApplicationEvent.ShutdownComplete`      | `'shutdown:complete'`      | `{ reason, success }`                                                                                      |
| `ApplicationEvent.ShutdownError`         | `'shutdown:error'`         | `{ reason, error }`                                                                                        |
| `ApplicationEvent.ShutdownTaskComplete`  | `'shutdown:task:complete'` | `{ task }`                                                                                                 |
| `ApplicationEvent.ShutdownTaskError`     | `'shutdown:task:error'`    | `{ task, error }`                                                                                          |
| `ApplicationEvent.LifecyclePhaseEvent`   | `'lifecycle:phase'`        | `LifecyclePhaseEvent` (`{ phase, kind, taskName?, error?, … }`)                                            |
| `ApplicationEvent.ProcessExit`           | `'process:exit'`           | `{ code }`                                                                                                 |
| `ApplicationEvent.Custom`                | `'custom'`                 | dépend de l'émetteur                                                                                       |

L'énumération complète est exportée sous le nom `ApplicationEvent` depuis
`@omnitron-dev/titan/application` ou via le fichier barrel racine.

## Gestionnaires typés {#typed-handlers}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

Le type des données correspond à ce que le noyau émet réellement pour cet événement ;
la structure exacte des champs peut évoluer entre deux versions mineures, c'est pourquoi les gestionnaires
qui lisent des champs imbriqués doivent être défensifs (utilisez le chaînage optionnel).

## Événements personnalisés {#custom-events}

Les modules peuvent émettre des charges utiles personnalisées sur `ApplicationEvent.Custom` (ou transtyper un nom
d'événement textuel personnalisé vers `ApplicationEvent` lors de l'abonnement, car `on` / `once` /
`off` contraignent le type de leur paramètre à `ApplicationEvent` tandis que `emit` /
`emitAsync` acceptent `ApplicationEvent | string`) :

```typescript
app.emit(ApplicationEvent.Custom, { type: 'user.created', id, email });
app.on(ApplicationEvent.Custom, (data) => { /* … */ });

// Or with a custom string channel (requires cast on `on` in strict TS):
app.emit('user.created', { id, email });
app.on('user.created' as ApplicationEvent, (data) => { /* … */ });
```

À utiliser avec modération. Pour les événements métier entre services, privilégiez le module
[`titan-events`](../modules/events) — il vous offre la validation de
schémas, la livraison planifiée et la composition structurée de gestionnaires.
Le bus d'événements de l'application est destiné à la signalisation *au niveau du framework* et
aux notifications légères ponctuelles, pas aux workflows métier.

## Abonnements courants {#common-subscriptions}

### Temps de démarrage {#boot-timing}

`Started` ne transporte aucune charge utile — lisez `app.uptime` (ms depuis le démarrage) au
moment où il est émis :

```typescript
app.on(ApplicationEvent.Started, () => {
  metrics.recordTyped('histogram', 'app_boot_ms', { app: 'my-api' }, app.uptime);
});
```

### Signaux de plantage {#crash-signals}

`Error` transmet l'`Error` brute (le bus d'événements intra-processus peut l'envelopper
dans `{ error }` — soyez défensif) :

```typescript
app.on(ApplicationEvent.Error, (data) => {
  const error = data instanceof Error ? data : (data as { error?: Error }).error;
  oncall.page({ message: 'Titan lifecycle error', error });
});
```

### Audit des changements de configuration {#config-change-audit}

```typescript
app.on(ApplicationEvent.ConfigChanged, (data) => {
  // `{ config }` on a full reconfigure, `{ key, value }` on setConfig().
  audit.log('config.changed', data);
});
```

### Suivi de l'arrêt {#shutdown-bookkeeping}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

## Garanties d'ordre des événements {#event-ordering-guarantees}

- Les événements du framework pour une même phase sont émis dans l'ordre des dépendances
  (identique à celui des hooks eux-mêmes).
- Les événements émis depuis l'intérieur d'un gestionnaire sont distribués de manière **synchrone
  et réentrante** (il n'y a pas de file d'attente interne — les écouteurs de l'événement imbriqué
  s'exécutent immédiatement avant que `emit()` ne rende la main au gestionnaire externe).
- `emit` n'**attend pas** les gestionnaires. Pour une coordination synchrone,
  utilisez plutôt les hooks de cycle de vie.

## Anti-patrons {#anti-patterns}

- **Modifier l'état de l'application depuis des gestionnaires.** Les gestionnaires sont
  des observateurs. Si vous vous surprenez à démarrer ou arrêter des fournisseurs
  depuis un gestionnaire, vous cherchez probablement un hook de cycle de vie.
- **Effectuer des tâches asynchrones longues dans des gestionnaires.** Les gestionnaires ne sont pas
  attendus (`await`). Un gestionnaire `async` qui réalise un traitement lourd s'exécutera, mais
  le bus d'événements ne retardera pas les événements suivants pour autant. Pour un traitement
  long, utilisez une tâche planifiée et déclenchez-la depuis le gestionnaire.
- **Traiter les événements utilisateur comme un moyen de transport.** Le bus d'événements de
  l'application est intra-processus et n'offre aucune garantie de livraison. Pour
  des événements inter-processus, utilisez `titan-events` sur Redis ou le
  module de notifications.

[Définir des modules](../modules-system/defining-modules.md) explique où enregistrer les fournisseurs qui émettent et gèrent les événements.
