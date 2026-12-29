---
sidebar_position: 3
id: "fr/titan/application/shutdown"
slug: "/fr/docs/titan/application/shutdown"
title: "Arrêt gracieux"
description: "Arrêt par phases avec garanties de sortie forcée."
locale: "fr"
canonicalId: "titan/application/shutdown"
canonicalSha256: "e5834d4900fc2ccc"
---

# Arrêt gracieux {#graceful-shutdown}

Les systèmes en production doivent s'arrêter proprement dans trois situations :

1. L'orchestrateur envoie `SIGTERM` (déploiement, réduction d'échelle, redémarrage).
2. L'opérateur appuie sur Ctrl-C (`SIGINT`).
3. Le superviseur de processus signale un rechargement (`SIGHUP`).

Titan gère ces trois cas grâce à un coordinateur d'arrêt par phases qui garantit une sortie forcée dans le délai `gracefulShutdownTimeout`, quel que soit le travail en cours.

## Arrêt piloté par hooks {#hook-driven-shutdown}

Pour la plupart des fournisseurs, vous n'enregistrez pas directement de tâches d'arrêt — implémentez `OnDestroy` (`onDestroy()` / `dispose()` / `@PreDestroy`) sur les fournisseurs, et `onStop(app)` sur les classes `@Module` (ou `app.onStop(...)`) pour les opérations d'arrêt au niveau du module. (Nexus DI invoque `onDestroy()` / `dispose()` sur les fournisseurs `@Injectable()` / `@Service()`, pas `onStop()`, et si un fournisseur définit à la fois `dispose()` et `onDestroy()`, seule `dispose()` est exécutée.)

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnDestroy {
  async onDestroy() {
    await this.queue.drain();
    await this.metrics.flush();
  }
}
```

Le coordinateur d'arrêt draine le trafic entrant Netron, exécute les hooks `app.onStop()` et les tâches d'arrêt personnalisées, libère les instances de fournisseurs DI (`onDestroy` / `dispose`) et exécute les hooks `onStop` / `onDestroy` des modules dans l'ordre inverse des dépendances, puis applique une garantie finale de sortie forcée.

## Déclenchement de l'arrêt {#triggering-shutdown}

| Source                     | Effet                                                       |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()`         | Programmatique ; motif = `ShutdownReason.Manual`            |
| `SIGTERM`                  | Arrêt standard par l'orchestrateur ; motif = `SIGTERM`      |
| `SIGINT`                   | Ctrl-C ; motif = `SIGINT`                                   |
| `SIGHUP`                   | Rechargement ; motif = `SIGHUP`                             |
| Exception non interceptée  | motif = `UncaughtException`                                 |
| Rejet non géré             | motif = `UnhandledRejection`                                |

Motifs (issus de l'énumération `ShutdownReason`) : `Manual`, `SIGTERM`, `SIGINT`, `SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`, `Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## Options de `app.stop()` {#appstop-options}

`IShutdownOptions` a la forme `{ timeout?, drainTimeout?, force?, graceful?, signal? }` (`drainTimeout` prend par défaut la valeur de `TITAN_DRAIN_TIMEOUT_MS` lorsqu'elle est définie) :

```typescript
await app.stop({
  timeout:      10_000, // override gracefulShutdownTimeout for this call
  drainTimeout: 5_000,  // bound inbound Netron drain wait
  force:        false,  // true → swallow hook/task/module errors, push to Stopped
  graceful:     true,   // false → a module-stop error aborts (unless force)
});
```

Un appel direct à `app.stop()` signale toujours `ShutdownReason.Manual` aux gestionnaires de tâches d'arrêt et à l'événement `ShutdownComplete`. Les autres variantes de motifs (`SIGTERM`, `Maintenance`, …) proviennent du chemin de signal ou programmatique qui appelle le point d'entrée interne `shutdown(reason)`, et non d'un champ `reason` sur `stop()`.

Lorsque vous appelez `app.stop({ timeout })` directement avec un `timeout` positif fini et `force` non défini ou à `false`, Titan calcule une échéance monotone unique (`performance.now() + timeout`) et répartit ce budget restant sur chaque phase d'arrêt gracieux : drainage Netron entrant, hooks d'arrêt dans l'ordre inverse (plafonnés à `Math.min(remaining, hook.timeout)`), tâches d'arrêt utilisateur, démontage des instances DI, `onStop` et `onDestroy` des modules, arrêt du transport Netron, gestionnaires de nettoyage et tour final de vidage du logger. Tout blocage synchrone de la boucle d'événements qui épuise l'échéance est détecté dès que le contrôle revient ; les erreurs d'échéance survenant lors de la libération du conteneur, du démontage des modules, de l'arrêt de Netron ou du nettoyage remontent au lieu d'être avalées, et les gestionnaires de nettoyage suivants ne démarrent pas. Passer `force: true` conserve des délais d'attente au mieux par étape. L'arrêt déclenché par signal continue d'utiliser `gracefulShutdownTimeout` (`30_000` ms par défaut).

## Drainage du travail Netron {#draining-netron-work}

Avant le démontage des fournisseurs, la barrière entrante refuse les nouveaux appels, les lectures/écritures de propriétés et les tâches Netron avec l'erreur `SHUTTING_DOWN`. Les opérations déjà admises restent comptabilisées jusqu'à ce que leur résultat ou leur erreur ait été écrit sur le transport. Le drainage dispose d'une échéance ; il ne peut pas promettre l'achèvement d'une opération qui dépasse la durée de l'arrêt.

Si une connexion disparaît auparavant, les appelants en attente reçoivent une erreur `TransportLostError` avec l'identifiant du paquet au lieu d'attendre le délai d'expiration de la requête. Une réponse perdue n'indique pas si une mutation a été validée. Netron ne la rejoue pas automatiquement. Réconciliez par identifiant d'opération ou par état, et ne réessayez que dans le cadre d'un contrat d'idempotence défini par l'application.

L'arrêt de Netron annule également les poignées de main inachevées et les minuteurs de reconnexion. Les flux longue durée et les abonnements aux événements appartiennent à leur connexion d'origine et doivent être rouverts explicitement ; utilisez un journal durable ou une boîte d'envoi (*outbox*) lorsque des messages doivent survivre à cette connexion.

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

`ShutdownPriority` est une énumération numérique (plus la valeur est basse, plus elle s'exécute tôt) :
`First (0)`, `VeryHigh (10)`, `High (20)`, `AboveNormal (30)`, `Normal (50)`, `BelowNormal (70)`, `Low (80)`, `VeryLow (90)`, `Last (100)`.

### Achèvement et échéances {#completion-and-deadlines}

Un gestionnaire d'arrêt qui rejette sa promesse est terminé. S'il n'est pas critique, Titan enregistre son échec et poursuit le nettoyage. Un gestionnaire dont l'échéance expire peut encore être en train d'écrire ou d'utiliser des dépendances. Ce résultat constitue un arrêt incomplet, même lorsque `critical` vaut `false` : les tâches et phases de libération suivantes ne démarrent pas, et l'arrêt rejette avec `LifecycleTimeoutError`. Un contrôleur autonome quitte avec un code non nul. Les phases en échec n'émettent pas `phase-finish`.

Les tâches parallèles déjà admises sont attendues dans les limites du budget de la phase. Les tâches séquentielles reçoivent directement le budget restant de la phase (plafonné par tout délai de tâche plus court) à l'aide d'une horloge monotone `performance.now()` ; si le budget de la phase expire avant le début d'une tâche séquentielle, `LifecycleController` émet `phase-timeout` sans `taskName` et lève `LifecycleTimeoutError`, et tout blocage synchrone dépassant la limite d'une tâche est également signalé à sa résolution. Les échecs critiques conservent leurs causes ; les échecs multiples sont agrégés. `Application` utilise le même résultat du contrôleur, sans second minuteur ni déduction à partir des événements de télémétrie. Les appelants reçoivent le même contrat d'achèvement, qu'ils utilisent le contrôleur autonome ou les tâches d'arrêt d'`Application`.

Une échéance ne peut ni interrompre du JavaScript arbitraire ni annuler une écriture distante. Les hôtes embarqués doivent traiter un arrêt incomplet comme un échec et éviter de réutiliser ou de libérer des ressources auxquelles un travail inachevé pourrait encore accéder. La politique d'arrêt forcé explicite est distincte de l'achèvement gracieux. Ne réessayez pas un effet métier expiré sans preuve côté destinataire ou sans contrat d'idempotence.

## `LifecycleController` autonome (`@omnitron-dev/titan/lifecycle`) {#standalone-lifecycle-controller}

Les scripts et processus travailleurs qui ne démarrent pas une `Application` Titan complète peuvent utiliser directement le même coordinateur d'arrêt par phases depuis `@omnitron-dev/titan/lifecycle` (`LifecycleController`, `LifecycleTimeoutError`, `bucketOf`, `LifecycleControllerOptions`, `LifecyclePhase`, `LifecyclePhaseEvent`) :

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

Utilisez `setExitOverride(fn)` dans vos tests afin que `LifecycleController` signale son code de sortie au lieu de terminer le processus d'exécution des tests.

## La garantie de sortie forcée {#the-hard-exit-guarantee}

Le coordinateur exécute un minuteur de garde (*watchdog*) pour l'ensemble de l'arrêt :

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Si le minuteur expire avant la fin de l'arrêt, le processus quitte avec un code non nul. Un gestionnaire défaillant ne peut pas maintenir le processus en vie indéfiniment.

> **Pourquoi c'est important.** Un simple `await db.disconnect()` qui reste bloqué parce que la connexion est à moitié fermée peut provoquer un interblocage sur tout le processus. En production, cela signifie que la boucle de redémarrage de l'orchestrateur se fige, le déploiement reste bloqué et l'équipe d'astreinte est alertée. La sortie forcée est strictement préférable : un arrêt forcé est récupérable, un blocage indéfini ne l'est pas.

## Désactivation de la liaison automatique {#disabling-auto-binding}

Si vous embarquez Titan dans un processus Node.js plus vaste (harnais de test, autre framework, processus de rendu Electron), définissez `processHandlers: false` afin que Titan ne lie pas `SIGTERM` / `SIGINT` / `SIGHUP` ni les gestionnaires d'erreurs fatales (vous appelez alors `app.stop()` vous-même). `disableGracefulShutdown: true` est distinct : cette option évite uniquement d'initialiser les tâches d'arrêt par défaut de Titan (`flushLogs` et `StateSave`).

```typescript
const app = await Application.create({
  modules:                 [AppModule],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

## Observabilité {#observability}

Le coordinateur d'arrêt émet ces événements via le bus d'événements d'`Application` :

| Événement                               | Charge utile                                  |
| --------------------------------------- | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }`                         |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                                    |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`                             |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }`                         |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`                           |

Les mesures temporelles par phase transitent par `ApplicationEvent.LifecyclePhaseEvent` (un `LifecyclePhaseEvent` comportant `phase`, `kind` et des champs de chronométrage), où doivent être enregistrés les histogrammes de durée. Abonnez-vous en production pour enregistrer les résultats d'arrêt :

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

## Anti-patterns {#anti-patterns}

- **Travail de longue durée hors de `onStop`/`onDestroy`.** Tout ce qui doit être nettoyé lors de l'arrêt doit être branché via les interfaces de cycle de vie, et non lancé avec `setTimeout`.
- **Intercepter les erreurs dans les tâches d'arrêt et continuer.** Une tâche en échec doit échouer (et laisser le coordinateur poursuivre ou escalader), pas avaler l'erreur silencieusement. Le coordinateur isole déjà les pannes.
- **Lancer de nouveaux traitements asynchrones pendant l'arrêt.** Le framework ne peut pas attendre des promesses que vous ne retournez pas. Si vous déclenchez quelque chose avec `setTimeout` pendant l'arrêt, cela sera tué lors de la sortie forcée.
- **Code synchrone bloquant de longue durée.** Le coordinateur ne peut interrompre par délai d'attente que du travail asynchrone. Une boucle CPU synchrone de 30 s ne sera pas interrompue.
