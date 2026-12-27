---
sidebar_position: 5
id: "fr/titan/application/events"
slug: "/fr/docs/titan/application/events"
title: "Événements de l'application"
description: "Le bus d'événements du framework : ce qui est émis, à quoi s'abonner et ce qu'il faut ignorer."
locale: "fr"
canonicalId: "titan/application/events"
canonicalSha256: "eef849f0b9763539"
---

# Événements de l'application {#application-events}

Le noyau émet un ensemble typé d'événements via le bus d'événements de l'`Application`. Abonnez-vous lorsque vous devez observer le comportement du framework ou instrumenter l'environnement d'exécution.

## API {#api}

```typescript
import { ApplicationEvent } from '@omnitron-dev/titan';

app.on(ApplicationEvent.Started, (data) => { /* … */ });
app.off(ApplicationEvent.Started, handler);
app.once(ApplicationEvent.Started, (data) => { /* … */ });
app.emit('user.created', { id, email });   // user events too
```

`on` accepte une valeur typée de l'énumération `ApplicationEvent` (ou une chaîne de caractères pour les événements personnalisés). Les gestionnaires reçoivent `(data, meta?)` où `meta` transporte les métadonnées de l'événement. Les valeurs de retour des gestionnaires sont ignorées.

## Événements émis par le framework {#framework-emitted-events}

| Énumération                              | Valeur chaîne             | Charge utile (telle qu'émise par le noyau)                                    |
| ---------------------------------------- | ------------------------- | ----------------------------------------------------------------------------- |
| `ApplicationEvent.Starting`              | `'starting'`              | _(aucune)_                                                                    |
| `ApplicationEvent.Started`               | `'started'`               | _(aucune)_                                                                    |
| `ApplicationEvent.Stopping`              | `'stopping'`              | _(aucune)_                                                                    |
| `ApplicationEvent.Stopped`               | `'stopped'`               | _(aucune)_                                                                    |
| `ApplicationEvent.Error`                 | `'error'`                 | l'objet `Error` brut (ou `{ error }` provenant du bus)                        |
| `ApplicationEvent.ModuleRegistered`      | `'module:registered'`     | `{ module }`                                                                  |
| `ApplicationEvent.ModuleStarted`         | `'module:started'`        | `{ module }`                                                                  |
| `ApplicationEvent.ModuleStopped`         | `'module:stopped'`        | `{ module }`                                                                  |
| `ApplicationEvent.ConfigChanged`         | `'config:changed'`        | `{ config }` (reconfiguration complète) ou `{ key, value }` (`setConfig`)     |
| `ApplicationEvent.HealthCheck`           | `'health:check'`          | _(réservé ; non émis par le noyau lui-même)_                                  |
| `ApplicationEvent.Signal`                | `'signal'`                | `{ signal }`                                                                  |
| `ApplicationEvent.UncaughtException`     | `'uncaughtException'`     | `{ error }` (ou `{ error, recovered: true }`)                                 |
| `ApplicationEvent.UnhandledRejection`    | `'unhandledRejection'`    | `{ reason, promise }`                                                         |
| `ApplicationEvent.StateSave`             | `'state:save'`            | _(aucune)_                                                                    |
| `ApplicationEvent.ShutdownStart`         | `'shutdown:start'`        | `{ reason, details }`                                                         |
| `ApplicationEvent.ShutdownComplete`      | `'shutdown:complete'`     | `{ reason, success }`                                                         |
| `ApplicationEvent.ShutdownError`         | `'shutdown:error'`        | `{ reason, error }`                                                           |
| `ApplicationEvent.ShutdownTaskComplete`  | `'shutdown:task:complete'` | `{ task }`                                                                   |
| `ApplicationEvent.ShutdownTaskError`     | `'shutdown:task:error'`   | `{ task, error }`                                                             |
| `ApplicationEvent.LifecyclePhaseEvent`   | `'lifecycle:phase'`       | `LifecyclePhaseEvent` (`{ phase, kind, taskName?, error?, … }`)               |
| `ApplicationEvent.ProcessExit`           | `'process:exit'`          | `{ code }`                                                                    |
| `ApplicationEvent.Custom`                | `'custom'`                | dépend de l'émetteur                                                          |

L'énumération complète est exportée sous le nom `ApplicationEvent` depuis `@omnitron-dev/titan/application` ou via le barrel racine.

## Gestionnaires typés {#typed-handlers}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

Le type de données correspond à ce que le noyau émet réellement pour cet événement ; la structure exacte des champs peut évoluer entre les versions mineures, les gestionnaires qui lisent des champs imbriqués doivent donc rester défensifs (utilisez le chaînage optionnel).

## Événements personnalisés {#custom-events}

Les modules peuvent émettre leurs propres événements et s'y abonner. Le nom de l'événement est une chaîne libre ; la charge utile est typée par l'émetteur.

```typescript
app.emit('user.created', { id, email });

app.on('user.created', (data) => { /* … */ });
```

À utiliser avec parcimonie. Pour les événements métier entre services, privilégiez le module [`titan-events`](../modules/events) — il vous offre la validation de schéma, la livraison planifiée et la composition structurée de gestionnaires. Le bus d'événements de l'application est destiné à la signalisation *au niveau du framework* et aux notifications légères ponctuelles, et non aux workflows métier.

## Abonnements courants {#common-subscriptions}

### Temps de démarrage {#boot-timing}

`Started` ne transporte aucune charge utile — lisez `app.uptime` (en ms depuis le démarrage) au moment où il est émis :

```typescript
app.on(ApplicationEvent.Started, () => {
  metrics.histogram('app.boot.ms').observe(app.uptime);
});
```

### Signaux de plantage {#crash-signals}

`Error` transmet l'objet `Error` brut (le bus d'événements en mémoire peut l'envelopper dans `{ error }` — restez défensif) :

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
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## Garanties d'ordre des événements {#event-ordering-guarantees}

- Les événements du framework pour une même phase sont émis dans l'ordre des dépendances (identique à celui des hooks eux-mêmes).
- Les événements émis depuis l'intérieur d'un gestionnaire sont mis en file d'attente ; ils s'exécutent une fois que le gestionnaire courant a terminé son exécution.
- `emit` n'**attend pas** les gestionnaires (`await`). Pour une coordination synchrone, utilisez plutôt les hooks de cycle de vie.

## Anti-patrons {#anti-patterns}

- **Modifier l'état de l'application depuis des gestionnaires.** Les gestionnaires sont des observateurs. Si vous vous surprenez à démarrer ou arrêter des fournisseurs depuis un gestionnaire, vous recherchez probablement un hook de cycle de vie.
- **Effectuer des traitements asynchrones longs dans les gestionnaires.** Les gestionnaires ne sont pas attendus. Un gestionnaire `async` qui réalise un travail lourd s'exécutera, mais le bus d'événements ne retardera pas les événements suivants pour lui. Pour un traitement long, utilisez une tâche planifiée et déclenchez-la depuis le gestionnaire.
- **Traiter les événements utilisateur comme un moyen de transport.** Le bus d'événements de l'application est en mémoire (in-process) et n'offre aucune garantie de livraison. Pour les événements inter-processus, utilisez `titan-events` sur Redis ou le module de notifications.

[Définir des modules](../modules-system/defining-modules.md) explique où enregistrer les fournisseurs qui émettent et gèrent les événements.
