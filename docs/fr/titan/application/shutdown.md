---
sidebar_position: 3
id: "fr/titan/application/shutdown"
slug: "/fr/docs/titan/application/shutdown"
title: "Arrêt progressif"
description: "Arrêt par phases avec garantie de sortie forcée."
locale: "fr"
canonicalId: "titan/application/shutdown"
canonicalSha256: "a4f7299161014eb5"
---

# Arrêt progressif {#graceful-shutdown}

Les systèmes en production doivent s'arrêter proprement dans trois situations :

1. L'orchestrateur envoie `SIGTERM` (déploiement, réduction d'échelle, redémarrage).
2. L'opérateur a appuyé sur Ctrl-C (`SIGINT`).
3. Le superviseur de processus signale un rechargement (`SIGHUP`).

Titan gère ces trois cas grâce à un coordinateur d'arrêt par phases qui garantit une sortie forcée dans le délai `gracefulShutdownTimeout`, quel que soit le travail en cours.

## Arrêt piloté par les hooks {#hook-driven-shutdown}

Pour la plupart des fournisseurs, vous n'avez pas à enregistrer directement des tâches d'arrêt : implémentez `OnDestroy` (`onDestroy()` / `dispose()` / `@PreDestroy`) sur les fournisseurs, et `onStop(app)` sur les classes `@Module` (ou `app.onStop(...)`) pour le travail d'arrêt au niveau du module. (Nexus DI appelle `onDestroy()` / `dispose()` sur les fournisseurs `@Injectable()` / `@Service()`, et non `onStop()`, et si un fournisseur définit à la fois `dispose()` et `onDestroy()`, seul `dispose()` est exécuté.)

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnDestroy {
  async onDestroy() {
    await this.queue.drain();
    await this.metrics.flush();
  }
}
```

Le coordinateur d'arrêt draine le travail entrant de Netron, exécute les hooks `app.onStop()` et les tâches d'arrêt personnalisées, libère les instances de fournisseurs DI (`onDestroy` / `dispose`) et exécute les hooks `onStop` / `onDestroy` des modules dans l'ordre inverse des dépendances, puis applique une garantie finale de sortie forcée.

## Déclenchement de l'arrêt {#triggering-shutdown}

| Source                     | Effet                                                       |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()`         | Programmatique ; raison = `ShutdownReason.Manual`           |
| `SIGTERM`                  | Arrêt standard de l'orchestrateur ; raison = `SIGTERM`      |
| `SIGINT`                   | Ctrl-C ; raison = `SIGINT`                                  |
| `SIGHUP`                   | Rechargement ; raison = `ShutdownReason.Reload` sur `Application` (le `LifecycleController` autonome utilise `'SIGHUP'`) |
| Exception non interceptée  | raison = `UncaughtException`                                |
| Rejet non géré             | raison = `UnhandledRejection`                               |

Raisons (issues de l'énumération `ShutdownReason`) : `Manual`, `SIGTERM`, `SIGINT`, `SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`, `Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## Options de `app.stop()` {#appstop-options}

`IShutdownOptions` correspond à `{ timeout?, drainTimeout?, force?, graceful?, signal? }` (`drainTimeout` prend par défaut la valeur de `TITAN_DRAIN_TIMEOUT_MS` lorsqu'elle est définie) :

```typescript
await app.stop({
  timeout:      10_000, // override gracefulShutdownTimeout for this call
  drainTimeout: 5_000,  // bound inbound Netron drain wait
  force:        false,  // true → swallow hook/task/module errors, push to Stopped
  graceful:     true,   // false → a module-stop error aborts (unless force)
});
```

Un appel direct à `app.stop()` signale toujours `ShutdownReason.Manual` aux gestionnaires de tâches d'arrêt ainsi qu'à l'événement `ShutdownComplete`. Les variantes de raison (`SIGTERM`, `Maintenance`, …) proviennent du chemin par signal ou programmatique qui appelle le point d'entrée interne `shutdown(reason)`, et non d'un champ `reason` sur `stop()`.

Lors d'un appel direct à `app.stop({ timeout })` avec un `timeout` positif fini et `force` non défini ou égal à `false`, Titan calcule une échéance monotone unique (`performance.now() + timeout`) et répartit ce budget restant sur chaque phase d'arrêt progressif : drainage entrant de Netron, hooks d'arrêt en ordre inverse (plafonnés à `Math.min(remaining, hook.timeout)`), tâches d'arrêt utilisateur, démontage des instances DI, `onStop` et `onDestroy` des modules, arrêt du transport Netron, gestionnaires de nettoyage et tour final de vidage du logger. Un blocage synchrone de la boucle d'événements qui épuise l'échéance est détecté dès que le contrôle est rendu ; les erreurs d'échéance pendant la libération du conteneur, le démontage des modules, l'arrêt de Netron ou le nettoyage remontent au lieu d'être ignorées, et les gestionnaires de nettoyage suivants ne démarrent pas. Passer `force: true` conserve des délais d'expiration au mieux par étape. L'arrêt déclenché par signal continue d'utiliser `gracefulShutdownTimeout` (`30_000` ms par défaut).

## Drainage du travail Netron {#draining-netron-work}

Avant le démontage des fournisseurs, la porte d'entrée refuse les nouveaux appels, les lectures/écritures de propriétés et les tâches Netron avec `SHUTTING_DOWN`. Le travail déjà admis reste comptabilisé jusqu'à ce que son résultat ou son erreur ait été écrit sur le transport. Le drainage est soumis à une échéance ; il ne peut pas garantir l'achèvement d'une opération qui dépasse la durée de l'arrêt.

Si une connexion disparaît en premier, les appelants en attente reçoivent `TransportLostError` avec l'identifiant du paquet au lieu d'attendre le délai d'expiration de la requête. Une réponse perdue n'indique pas si une mutation a été validée. Netron ne la rejoue pas automatiquement. Effectuez la réconciliation par identifiant d'opération ou par état, et ne réessayez que dans le cadre d'un contrat d'idempotence défini par l'application.

L'arrêt de Netron annule également les handshakes inachevés et les temporisateurs de reconnexion. Les flux de longue durée et les abonnements aux événements appartiennent à leur connexion d'origine et doivent être rouverts explicitement ; utilisez un journal durable ou une boîte d'envoi (outbox) lorsque des messages doivent survivre à cette connexion.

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

`ShutdownPriority` est une énumération numérique (plus la valeur est basse, plus la tâche s'exécute tôt) : `First (0)`, `VeryHigh (10)`, `High (20)`, `AboveNormal (30)`, `Normal (50)`, `BelowNormal (70)`, `Low (80)`, `VeryLow (90)`, `Last (100)`.

### Achèvement et délais {#completion-and-deadlines}

Un gestionnaire d'arrêt qui rejette sa promesse est terminé. S'il n'est pas critique, Titan consigne son échec et poursuit le nettoyage. Un gestionnaire dont l'échéance expire peut encore être en train d'écrire ou d'utiliser des dépendances. Ce résultat constitue un arrêt incomplet, même lorsque `critical` vaut `false` : les tâches suivantes et les phases de libération ne démarrent pas, et l'arrêt échoue avec `LifecycleTimeoutError`. Un contrôleur autonome se termine avec un code de sortie non nul. Les phases en échec n'émettent pas `phase-finish`.

Les tâches parallèles déjà admises sont attendues dans la limite du budget de la phase. Les tâches séquentielles reçoivent directement le budget restant de la phase (plafonné par tout délai d'expiration de tâche plus court) en utilisant la mesure monotone `performance.now()` ; si le budget de la phase expire avant le début d'une tâche séquentielle, `LifecycleController` émet `phase-timeout` sans `taskName` et lève `LifecycleTimeoutError`, et un blocage synchrone dépassant la limite d'une tâche est également signalé au règlement. Les échecs critiques conservent leurs causes ; les échecs multiples sont agrégés. `Application` utilise le même résultat du contrôleur, sans second temporisateur ni déduction à partir des événements de télémétrie. Les appelants bénéficient du même contrat d'achèvement, qu'ils utilisent le contrôleur autonome ou les tâches d'arrêt d'`Application`.

Une échéance ne peut ni interrompre du JavaScript arbitraire ni annuler une écriture distante. Les hôtes embarqués doivent traiter un arrêt incomplet comme un échec et éviter de réutiliser ou de libérer des ressources auxquelles un travail inachevé pourrait encore accéder. La politique d'arrêt forcé explicite est distincte de l'achèvement progressif. Ne réessayez pas un effet métier expiré sans preuve côté destinataire ou contrat d'idempotence.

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

Passez `exitOverride: (code) => false` à `new LifecycleController({ exitOverride: (code) => false })` dans les tests afin que `LifecycleController` signale son code de sortie au lieu de terminer le processus du lanceur de tests.

### Contrôle d'accès du travail préparé (`PreparedWork`) {#prepared-work-gating}

`@omnitron-dev/titan/lifecycle` exporte également `PreparedWork` et `PreparedOperation` pour conditionner le travail en arrière-plan à effets de bord à la disponibilité vérifiée de la génération de service (utilisé par le hook de processus `activation: 'after-ready'` d'Omnitron `hooks.prepare(app, signal)`) :

```typescript
import { PreparedWork, type PreparedOperation } from '@omnitron-dev/titan/lifecycle';

export async function runPreparedPoller(operationId: string) {
  const work = await PreparedWork.prepare(async (): Promise<PreparedOperation> => ({
    operationId,
    claim:    async () => 'claimed',
    activate: async () => { /* start polling once all workers & probes pass */ },
    drain:    async () => { /* stop accepting work & await active cycle */ },
  }));

  await work.claim();
  await work.activate();
  await work.drain();
}
```

`PreparedWork.prepare(fn)` fournit un `AbortSignal` à `fn`, valide l'objet `PreparedOperation` retourné (`operationId`, `claim`, `activate`, `drain`) et draine automatiquement en cas d'échec. Appelez `await work.claim()` avant `await work.activate()` afin que seule la génération de service confirmée active l'opération (les appels RPC répétés rejoignent le même résultat), et appelez `await work.drain()` avant la libération des fournisseurs pour que le travail préparé ou actif se termine proprement pendant l'arrêt.

## La garantie de sortie forcée {#the-hard-exit-guarantee}

Le coordinateur exécute un temporisateur de surveillance (watchdog) pour l'ensemble de l'arrêt :

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Si le temporisateur se déclenche avant la fin de l'arrêt, le processus se termine avec un code de sortie non nul. Un gestionnaire défaillant ne peut pas maintenir le processus en vie indéfiniment.

> **Pourquoi c'est important.** Un seul `await db.disconnect()` qui reste bloqué parce que la connexion est à moitié fermée peut provoquer un interblocage de tout le processus. En production, cela signifie que la boucle de redémarrage de l'orchestrateur se fige, que le déploiement reste bloqué et que l'astreinte est alertée. La sortie forcée est strictement préférable : une sortie forcée est récupérable, un blocage indéfini ne l'est pas.

## Désactivation de la liaison automatique {#disabling-auto-binding}

Si vous intégrez Titan dans un processus Node.js plus large (harnais de test, autre framework, processus de rendu Electron), définissez `processHandlers: false` afin que Titan ne lie pas `SIGTERM` / `SIGINT` / `SIGHUP` ni les gestionnaires d'erreurs fatales (vous appelez alors `app.stop()` vous-même). `disableGracefulShutdown: true` est distinct : il ignore uniquement l'enregistrement initial des trois tâches d'arrêt par défaut de Titan (`flush-logs` à `ShutdownPriority.Last`, `close-connections` à `ShutdownPriority.High` et `save-state` à `ShutdownPriority.VeryHigh`).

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

Le chronométrage par phase transite par `ApplicationEvent.LifecyclePhaseEvent` (un `LifecyclePhaseEvent` contenant `phase`, `kind` et les champs de durée), où doivent être alimentés les histogrammes de durée. Abonnez-vous en production pour enregistrer les résultats d'arrêt :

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

- **Travail de longue durée hors de `onStop`/`onDestroy`.** Tout ce qui doit être nettoyé lors de l'arrêt doit être raccordé via les interfaces de cycle de vie, et non démarré avec `setTimeout`.
- **Intercepter les erreurs dans les tâches d'arrêt et continuer.** Une tâche en échec doit échouer (et laisser le coordinateur poursuivre ou escalader), et non masquer l'erreur silencieusement. Le coordinateur isole déjà les échecs.
- **Lancer de nouveaux traitements asynchrones pendant l'arrêt.** Le framework ne peut pas attendre des promesses que vous ne retournez pas. Si vous déclenchez un `setTimeout` pendant l'arrêt, il sera interrompu lors de la sortie forcée.
- **Code synchrone bloquant de longue durée.** Le coordinateur ne peut appliquer un délai d'expiration qu'au travail asynchrone. Une boucle CPU synchrone de 30 s ne sera pas interrompue.
