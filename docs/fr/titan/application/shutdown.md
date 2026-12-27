---
sidebar_position: 3
id: "fr/titan/application/shutdown"
slug: "/fr/docs/titan/application/shutdown"
title: "Arrêt gracieux"
description: "Arrêt par phases avec garanties de sortie forcée."
locale: "fr"
canonicalId: "titan/application/shutdown"
canonicalSha256: "62ecab78fe7b508c"
---

# Arrêt gracieux {#graceful-shutdown}

Les systèmes en production doivent s'arrêter proprement dans trois situations :

1. L'orchestrateur envoie `SIGTERM` (déploiement, réduction d'échelle, redémarrage).
2. L'opérateur appuie sur Ctrl-C (`SIGINT`).
3. Le superviseur de processus signale un rechargement (`SIGHUP`).

Titan gère ces trois cas grâce à un coordinateur d'arrêt par phases qui garantit une sortie forcée dans le délai `gracefulShutdownTimeout`, quel que soit le travail en cours.

## Arrêt piloté par les hooks {#hook-driven-shutdown}

Pour la plupart des fournisseurs, vous n'enregistrez pas directement de tâches d'arrêt — vous implémentez `OnStop` et/ou `OnDestroy` :

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnStop, OnDestroy {
  async onStop()    { await this.queue.drain(); }
  async onDestroy() { await this.metrics.flush(); }
}
```

Le coordinateur d'arrêt exécute `onStop` dans l'ordre inverse des dépendances, puis `onDestroy` dans le même ordre, avant d'appliquer une garantie finale de sortie forcée.

## Déclenchement de l'arrêt {#triggering-shutdown}

| Source                     | Effet                                                       |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()`         | Programmatique ; raison = `ShutdownReason.Manual`           |
| `SIGTERM`                  | Arrêt standard par l'orchestrateur ; raison = `SIGTERM`     |
| `SIGINT`                   | Ctrl-C ; raison = `SIGINT`                                  |
| `SIGHUP`                   | Rechargement ; raison = `SIGHUP`                            |
| Exception non interceptée  | raison = `UncaughtException`                                |
| Rejet non géré             | raison = `UnhandledRejection`                               |

Raisons (issues de l'énumération `ShutdownReason`) : `Manual`, `SIGTERM`, `SIGINT`, `SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`, `Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## Options de `app.stop()` {#appstop-options}

`IShutdownOptions` correspond à `{ timeout?, force?, graceful?, signal? }` :

```typescript
await app.stop({
  timeout:  10_000,   // override gracefulShutdownTimeout for this call
  force:    false,    // true → swallow hook/task/module errors, push to Stopped
  graceful: true,     // false → a module-stop error aborts (unless force)
});
```

Un appel direct à `app.stop()` signale toujours `ShutdownReason.Manual` aux gestionnaires de tâches d'arrêt et à l'événement `ShutdownComplete`. Les autres variantes de raison (`SIGTERM`, `Maintenance`, …) proviennent du chemin signal/programmatique qui appelle le point d'entrée interne `shutdown(reason)`, et non d'un champ `reason` passé à `stop()`.

Lors d'un appel direct à `app.stop({ timeout })` avec un `timeout` positif fini et `force` non défini ou égal à `false`, Titan calcule une échéance monotone unique (`performance.now() + timeout`) et répartit ce budget restant sur chaque phase de l'arrêt gracieux : purge des requêtes Netron entrantes, hooks d'arrêt dans l'ordre inverse (plafonnés à `Math.min(remaining, hook.timeout)`), tâches d'arrêt utilisateur, démontage des instances d'injection de dépendances (DI), `onStop` et `onDestroy` des modules, arrêt du transport Netron, gestionnaires de nettoyage et dernier cycle de vidage du journaliseur. Un blocage synchrone de la boucle d'événements qui épuise l'échéance est détecté dès que le contrôle est rendu ; les erreurs d'échéance survenant lors de la libération du conteneur, du démontage des modules, de l'arrêt de Netron ou du nettoyage sont propagées au lieu d'être interceptées silencieusement, et les gestionnaires de nettoyage suivants ne démarrent pas. Passer `force: true` conserve des délais d'expiration au mieux par étape. L'arrêt déclenché par signal continue d'utiliser `gracefulShutdownTimeout` (`30_000` ms par défaut).

## Purge des tâches Netron {#draining-netron-work}

Avant le démontage des fournisseurs, la barrière entrante refuse les nouveaux appels, les lectures/écritures de propriétés et les tâches Netron avec l'erreur `SHUTTING_DOWN`. Les opérations déjà admises restent comptabilisées jusqu'à ce que leur résultat ou leur erreur soit écrit sur le transport. La purge est soumise à une échéance ; elle ne peut pas garantir l'achèvement d'une opération qui dépasse la durée de l'arrêt.

Si une connexion disparaît avant la fin, les appelants en attente reçoivent `TransportLostError` accompagné de l'identifiant du paquet au lieu d'attendre le délai d'expiration de la requête. Une réponse perdue n'indique pas si une mutation a été validée. Netron ne la rejoue pas automatiquement. Réconciliez par identifiant d'opération ou par état, et ne réessayez que dans le cadre d'un contrat d'idempotence défini par l'application.

L'arrêt de Netron annule également les poignées de main inachevées et les minuteurs de reconnexion. Les flux longue durée et les abonnements aux événements appartiennent à leur connexion d'origine et doivent être rouverts explicitement ; utilisez un journal durable ou une boîte d'envoi (outbox) lorsque les messages doivent survivre à cette connexion.

## Tâches d'arrêt personnalisées {#custom-shutdown-tasks}

Pour les tâches qui n'appartiennent à aucun fournisseur particulier, enregistrez-les directement auprès de l'application :

```typescript
import { ShutdownPriority } from '@omnitron-dev/titan';

app.registerShutdownTask({
  id:       'audit.flush',
  name:     'Flush audit log',
  priority: ShutdownPriority.High,
  timeout:  5_000,
  handler:  async () => {
    await auditClient.flush();
  },
});

// Later, if you no longer want this task:
app.unregisterShutdownTask('audit.flush');
```

`ShutdownPriority` est une énumération numérique (plus la valeur est basse, plus l'exécution est précoce) : `First (0)`, `VeryHigh (10)`, `High (20)`, `AboveNormal (30)`, `Normal (50)`, `BelowNormal (70)`, `Low (80)`, `VeryLow (90)`, `Last (100)`.

### Achèvement et échéances {#completion-and-deadlines}

Un gestionnaire d'arrêt qui rejette sa promesse est considéré comme terminé. S'il n'est pas critique, Titan enregistre son échec et poursuit le nettoyage. En revanche, un gestionnaire dont l'échéance expire peut encore être en train d'écrire ou d'utiliser des dépendances. Ce résultat constitue un arrêt incomplet, même lorsque `critical` vaut `false` : les tâches et phases de libération suivantes ne démarrent pas, et l'arrêt est rejeté avec `LifecycleTimeoutError`. Un contrôleur autonome se termine alors avec un code de sortie non nul. Les phases en échec n'émettent pas `phase-finish`.

Les tâches parallèles déjà admises sont attendues dans la limite du budget de la phase. Les tâches séquentielles reçoivent directement le budget restant de la phase (plafonné par tout délai d'expiration de tâche plus court) à l'aide du minutage monotone `performance.now()` ; si le budget de la phase expire avant qu'une tâche séquentielle ne commence, `LifecycleController` émet `phase-timeout` sans `taskName` et lève `LifecycleTimeoutError`, et un blocage synchrone dépassant la limite d'une tâche est également signalé à l'issue de son exécution. Les échecs critiques conservent leurs causes ; les échecs multiples sont agrégés. Application utilise le même résultat du contrôleur, sans second minuteur ni déduction à partir des événements de télémétrie. Les appelants bénéficient du même contrat d'achèvement, qu'ils utilisent le contrôleur autonome ou les tâches d'arrêt d'Application.

Une échéance ne peut ni interrompre du code JavaScript arbitraire, ni annuler une écriture distante. Les hôtes embarqués doivent traiter un arrêt incomplet comme un échec et éviter de réutiliser ou de libérer des ressources auxquelles des travaux inachevés pourraient encore accéder. La politique d'arrêt forcé explicite est distincte de l'achèvement gracieux. Ne réessayez jamais un effet métier expiré sans preuve côté récepteur ou sans contrat d'idempotence.

## La garantie de sortie forcée {#the-hard-exit-guarantee}

Le coordinateur exécute un minuteur de surveillance (watchdog) pour l'ensemble de l'arrêt :

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Si le minuteur se déclenche avant la fin de l'arrêt, le processus se termine avec un code non nul. Un gestionnaire défaillant ne peut pas maintenir le processus en vie indéfiniment.

> **Pourquoi c'est important.** Un simple `await db.disconnect()` qui reste bloqué parce que la connexion est à moitié fermée peut bloquer l'ensemble du processus. En production, cela signifie que la boucle de redémarrage de l'orchestrateur se fige, que le déploiement reste suspendu et que l'équipe d'astreinte est alertée. La sortie forcée est nettement préférable : un arrêt forcé est récupérable, un blocage indéfini ne l'est pas.

## Désactivation de la liaison automatique des signaux {#disabling-auto-binding}

Si vous embarquez Titan dans un processus Node.js plus large (banc de test, autre framework, processus de rendu Electron), définissez `disableGracefulShutdown: true`. Titan n'attachera pas de gestionnaires de signaux ; vous appellerez `app.stop()` vous-même.

```typescript
const app = await Application.create({
  modules: [AppModule],
  disableGracefulShutdown: true,
});
```

## Observabilité {#observability}

Le coordinateur d'arrêt émet les événements suivants via le bus d'événements d'Application :

| Événement                               | Charge utile           |
| --------------------------------------- | ---------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }`  |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`             |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`      |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }`  |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`    |

Le minutage par phase transite via `ApplicationEvent.LifecyclePhaseEvent` (un `LifecyclePhaseEvent` contenant `phase`, `kind` et les champs de minutage), où les histogrammes de durée ont leur place. Abonnez-vous-y en production pour enregistrer les résultats des arrêts :

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## Anti-modèles {#anti-patterns}

- **Travaux de longue durée en dehors de `onStop`/`onDestroy`.** Tout ce qui doit être nettoyé lors de l'arrêt doit être raccordé via les interfaces de cycle de vie, et non démarré avec `setTimeout`.
- **Intercepter les erreurs dans les tâches d'arrêt et continuer.** Une tâche en échec doit échouer (et laisser le coordinateur poursuivre ou escalader), et non avaler l'erreur silencieusement. Le coordinateur isole déjà les défaillances.
- **Lancer de nouveaux travaux asynchrones pendant l'arrêt.** Le framework ne peut pas attendre les promesses que vous ne retournez pas. Si vous lancez quelque chose avec `setTimeout` pendant l'arrêt, cela sera interrompu lors de la sortie forcée.
- **Code synchrone bloquant de longue durée.** Le coordinateur ne peut appliquer un délai d'expiration qu'aux travaux asynchrones. Une boucle CPU synchrone de 30 s ne sera pas interrompue.
