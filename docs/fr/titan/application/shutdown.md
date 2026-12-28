---
sidebar_position: 3
id: "fr/titan/application/shutdown"
slug: "/fr/docs/titan/application/shutdown"
title: "Arrêt progressif"
description: "Arrêt par phases avec garanties de sortie forcée."
locale: "fr"
canonicalId: "titan/application/shutdown"
canonicalSha256: "f99875d408b51cd2"
---

# Arrêt progressif {#graceful-shutdown}

Les systèmes en production doivent s'arrêter proprement dans trois situations :

1. L'orchestrateur envoie `SIGTERM` (déploiement, réduction d'échelle, redémarrage).
2. L'opérateur a appuyé sur Ctrl-C (`SIGINT`).
3. Le superviseur de processus signale un rechargement (`SIGHUP`).

Titan gère ces trois cas grâce à un coordinateur d'arrêt par phases qui garantit une sortie forcée dans le délai imparti par `gracefulShutdownTimeout`, quel que soit le travail en cours.

## Arrêt piloté par les hooks {#hook-driven-shutdown}

Pour la plupart des fournisseurs, vous n'enregistrez pas directement les tâches d'arrêt — vous implémentez `OnStop` et/ou `OnDestroy` :

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnStop, OnDestroy {
  async onStop()    { await this.queue.drain(); }
  async onDestroy() { await this.metrics.flush(); }
}
```

Le coordinateur d'arrêt exécute `onStop` dans l'ordre inverse des dépendances, puis `onDestroy` dans le même ordre, et applique enfin une garantie de sortie forcée.

## Déclenchement de l'arrêt {#triggering-shutdown}

| Source                         | Effet                                                                    |
| ------------------------------ | ------------------------------------------------------------------------ |
| `await app.stop()`             | Programmatique ; raison = `ShutdownReason.Manual`                        |
| `SIGTERM`                      | Arrêt standard de l'orchestrateur ; raison = `SIGTERM`                   |
| `SIGINT`                       | Ctrl-C ; raison = `SIGINT`                                               |
| `SIGHUP`                       | Rechargement ; raison = `SIGHUP`                                         |
| Exception non interceptée      | raison = `UncaughtException`                                             |
| Rejet non géré                 | raison = `UnhandledRejection`                                            |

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

Un appel direct à `app.stop()` signale toujours `ShutdownReason.Manual` aux gestionnaires de tâches d'arrêt ainsi qu'à l'événement `ShutdownComplete`. Les autres variantes de raison (`SIGTERM`, `Maintenance`, …) proviennent du chemin signal/programmatique qui appelle le point d'entrée interne `shutdown(reason)`, et non d'un champ `reason` passé à `stop()`.

Lorsque vous appelez directement `app.stop({ timeout })` avec un `timeout` fini et positif et que `force` est omis ou vaut `false`, Titan calcule une échéance monotone unique (`performance.now() + timeout`) et partage ce budget restant entre toutes les phases de l'arrêt progressif : drainage des appels Netron entrants, hooks d'arrêt dans l'ordre inverse (plafonnés à `Math.min(remaining, hook.timeout)`), tâches d'arrêt utilisateur, démontage des instances DI, `onStop` et `onDestroy` des modules, arrêt du transport Netron, gestionnaires de nettoyage et tour final de vidage du logger. Un blocage synchrone de la boucle d'événements qui épuise le budget est détecté dès que le contrôle est rendu ; les erreurs de dépassement d'échéance survenant lors de la destruction du conteneur, du démontage des modules, de l'arrêt de Netron ou du nettoyage remontent au lieu d'être avalées, et les gestionnaires de nettoyage suivants ne démarrent pas. Passer `force: true` conserve des délais d'expiration au mieux par étape. L'arrêt déclenché par signal continue d'utiliser `gracefulShutdownTimeout` (`30_000` ms par défaut).

## Drainage des opérations Netron {#draining-netron-work}

Avant le démontage des fournisseurs, la porte d'entrée refuse les nouveaux appels, lectures/écritures de propriétés et tâches Netron avec l'erreur `SHUTTING_DOWN`. Les opérations déjà admises restent comptabilisées jusqu'à ce que leur résultat ou leur erreur ait été écrit sur le transport. Le drainage est soumis à une échéance ; il ne peut pas promettre l'achèvement d'une opération qui dépasse la durée de l'arrêt.

Si une connexion disparaît avant la fin, les appelants en attente reçoivent `TransportLostError` avec l'identifiant du paquet au lieu d'attendre le délai d'expiration de la requête. Une réponse perdue n'indique pas si une mutation a été validée. Netron ne la rejoue pas automatiquement. Réconciliez par identifiant d'opération ou par état, et ne réessayez que dans le cadre d'un contrat d'idempotence défini par l'application.

L'arrêt de Netron annule également les poignées de main inachevées et les temporisateurs de reconnexion. Les flux de longue durée et les abonnements aux événements appartiennent à leur connexion d'origine et doivent être rouverts explicitement ; utilisez un journal durable ou une boîte d'envoi (outbox) lorsque les messages doivent survivre à cette connexion.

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

`ShutdownPriority` est une énumération numérique (plus la valeur est basse, plus la tâche s'exécute tôt) :
`First (0)`, `VeryHigh (10)`, `High (20)`, `AboveNormal (30)`,
`Normal (50)`, `BelowNormal (70)`, `Low (80)`, `VeryLow (90)`,
`Last (100)`.

### Achèvement et échéances {#completion-and-deadlines}

Un gestionnaire d'arrêt qui rejette a terminé son exécution. S'il n'est pas critique, Titan consigne son échec et poursuit le nettoyage. Un gestionnaire dont l'échéance expire peut encore être en train d'écrire ou d'utiliser des dépendances. Ce cas constitue un arrêt incomplet, même lorsque `critical` vaut `false` : les tâches suivantes et les phases de destruction ne démarrent pas, et l'arrêt rejette avec `LifecycleTimeoutError`. Un contrôleur autonome se termine avec un code de sortie non nul. Les phases en échec n'émettent pas `phase-finish`.

Les tâches parallèles déjà admises sont attendues dans la limite du budget de la phase. Les tâches séquentielles reçoivent directement le budget restant de la phase (plafonné par un éventuel délai propre plus court) à l'aide d'une horloge monotone `performance.now()` ; si le budget de la phase expire avant le début d'une tâche séquentielle, `LifecycleController` émet `phase-timeout` sans `taskName` et lève `LifecycleTimeoutError`, et tout blocage synchrone dépassant la limite d'une tâche est également signalé à l'issue du règlement. Les échecs critiques conservent leurs causes ; les échecs multiples sont agrégés. `Application` utilise le même résultat du contrôleur, sans second temporisateur ni déduction à partir des événements de télémétrie. Les appelants bénéficient du même contrat d'achèvement, qu'ils utilisent le contrôleur autonome ou les tâches d'arrêt de `Application`.

Une échéance ne peut ni interrompre du JavaScript arbitraire ni annuler une écriture distante. Les hôtes embarqués doivent traiter un arrêt incomplet comme un échec et éviter de réutiliser ou de libérer des ressources auxquelles des travaux inachevés pourraient encore accéder. La politique d'arrêt forcé explicite est distincte de l'achèvement progressif. Ne réessayez pas un effet métier ayant expiré sans preuve côté destinataire ou sans contrat d'idempotence.

## `LifecycleController` autonome (`@omnitron-dev/titan/lifecycle`) {#standalone-lifecycle-controller}

Les scripts et processus worker qui ne démarrent pas une `Application` Titan complète peuvent utiliser directement le même coordinateur d'arrêt par phases depuis `@omnitron-dev/titan/lifecycle` (`LifecycleController`, `LifecycleTimeoutError`, `bucketOf`, `LifecycleControllerOptions`, `LifecyclePhase`, `LifecyclePhaseEvent`) :

```typescript
import {
  LifecycleController,
  LifecycleTimeoutError,
  bucketOf,
} from '@omnitron-dev/titan/lifecycle';

const lifecycle = new LifecycleController({
  bucketTimeoutMs: 10_000,
  totalTimeoutMs: 30_000,
  onPhaseEvent: (ev) => {
    console.info(ev.phase, ev.kind);
  },
});

const drainPhase = bucketOf(20); // maps numeric priority to its LifecyclePhase bucket
lifecycle.register({
  id: 'drain-worker',
  name: `drain-worker (${drainPhase})`,
  priority: 20,
  handler: async () => {
    // flush buffers and close connections
  },
});

lifecycle.installSignalHandlers();

export async function stopWorker() {
  try {
    await lifecycle.shutdown('manual');
  } catch (err) {
    if (err instanceof LifecycleTimeoutError) throw err;
    throw err;
  }
}
```

Utilisez `setExitOverride(fn)` dans vos tests afin que `LifecycleController` signale son code de sortie au lieu de terminer le processus du lanceur de tests.

## La garantie de sortie forcée {#the-hard-exit-guarantee}

Le coordinateur exécute un temporisateur chien de garde (watchdog) pour l'ensemble de l'arrêt :

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Si le temporisateur se déclenche avant la fin de l'arrêt, le processus se termine avec un code de sortie non nul. Un gestionnaire défaillant ne peut pas maintenir le processus en vie indéfiniment.

> **Pourquoi c'est important.** Un seul `await db.disconnect()` qui reste bloqué parce que la connexion est semi-fermée peut provoquer un blocage complet du processus. En production, cela signifie que la boucle de redémarrage de l'orchestrateur se fige, que le déploiement reste bloqué et que l'équipe d'astreinte est alertée. La sortie forcée est nettement préférable : un arrêt forcé est récupérable, un blocage infini ne l'est pas.

## Désactivation de la liaison automatique {#disabling-auto-binding}

Si vous intégrez Titan dans un processus Node.js plus vaste (harnais de test, autre framework, moteur de rendu Electron), définissez `disableGracefulShutdown: true`. Titan n'enregistrera pas de gestionnaires de signaux ; vous appelerez vous-même `app.stop()`.

```typescript
const app = await Application.create({
  modules: [AppModule],
  disableGracefulShutdown: true,
});
```

## Observabilité {#observability}

Le coordinateur d'arrêt émet ces événements sur le bus d'événements de l'application :

| Événement                               | Charge utile                                  |
| --------------------------------------- | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }`                         |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                                    |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`                             |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }`                         |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`                           |

Le minutage par phase transite par `ApplicationEvent.LifecyclePhaseEvent` (un `LifecyclePhaseEvent` contenant `phase`, `kind` et les champs de minutage), où doivent être enregistrés vos histogrammes de durée. Abonnez-vous en production pour consigner les résultats d'arrêt :

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## Anti-modèles {#anti-patterns}

- **Traitements longs en dehors de `onStop`/`onDestroy`.** Tout ce qui doit être nettoyé à l'arrêt doit être raccordé via les interfaces de cycle de vie, et non lancé avec `setTimeout`.
- **Intercepter les erreurs dans les tâches d'arrêt et continuer.** Une tâche en échec doit échouer (et laisser le coordinateur poursuivre ou escalader), pas avaler l'erreur silencieusement. Le coordinateur isole déjà les pannes.
- **Lancer de nouveaux traitements asynchrones pendant l'arrêt.** Le framework ne peut pas attendre des promesses que vous ne retournez pas. Si vous lancez un `setTimeout` pendant l'arrêt, il sera interrompu lors de la sortie forcée.
- **Code synchrone long et bloquant.** Le coordinateur ne peut appliquer de délai d'expiration qu'aux opérations asynchrones. Une boucle CPU synchrone de 30 s ne sera pas interrompue.
