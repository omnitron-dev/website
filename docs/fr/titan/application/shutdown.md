---
sidebar_position: 3
id: "fr/titan/application/shutdown"
slug: "/fr/docs/titan/application/shutdown"
title: "Arrêt gracieux"
description: "Arrêt en plusieurs phases avec garantie de sortie forcée."
locale: "fr"
canonicalId: "titan/application/shutdown"
canonicalSha256: "d0fad211651e770b"
---

# Arrêt gracieux {#graceful-shutdown}

Les systèmes en production doivent s'arrêter proprement dans trois situations :

1. L'orchestrateur envoie `SIGTERM` (déploiement, réduction d'échelle, redémarrage).
2. L'opérateur a appuyé sur Ctrl-C (`SIGINT`).
3. Le superviseur de processus signale un rechargement (`SIGHUP`).

Titan gère ces trois cas grâce à un coordinateur d'arrêt par phases qui
garantit une sortie forcée dans le délai imparti par `gracefulShutdownTimeout`, quel que soit
le travail en cours.

## Arrêt piloté par les hooks {#hook-driven-shutdown}

Pour la plupart des fournisseurs, vous n'enregistrez pas les tâches d'arrêt directement —
implémentez `OnDestroy` (`onDestroy()` / `dispose()` / `@PreDestroy`) sur
les fournisseurs, et `onStop(app)` sur les classes `@Module` (ou `app.onStop(...)`) pour
les opérations d'arrêt au niveau du module. (Nexus DI appelle `onDestroy()` / `dispose()` sur
les fournisseurs `@Injectable()` / `@Service()`, et non `onStop()`, et si un fournisseur
définit à la fois `dispose()` et `onDestroy()`, seul `dispose()` est exécuté.)

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnDestroy {
  async onDestroy() {
    await this.queue.drain();
    await this.metrics.flush();
  }
}
```

Le coordinateur d'arrêt draine les requêtes Netron entrantes, exécute les hooks `app.onStop()`
et les tâches d'arrêt personnalisées, libère les instances de fournisseurs DI (`onDestroy` /
`dispose`) et exécute les hooks de module `onStop` / `onDestroy` dans l'ordre inverse des
dépendances, puis applique une garantie finale de sortie forcée.

## Déclenchement de l'arrêt {#triggering-shutdown}

| Source                     | Effet                                                       |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()`         | Programmatique ; motif = `ShutdownReason.Manual`            |
| `SIGTERM`                  | Arrêt standard par l'orchestrateur ; motif = `SIGTERM`      |
| `SIGINT`                   | Ctrl-C ; motif = `SIGINT`                                   |
| `SIGHUP`                   | Rechargement ; motif = `SIGHUP`                             |
| Exception non interceptée  | motif = `UncaughtException`                                 |
| Rejet non géré             | motif = `UnhandledRejection`                                |

Motifs (issus de l'énumération `ShutdownReason`) : `Manual`, `SIGTERM`, `SIGINT`,
`SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`,
`Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## Options de `app.stop()` {#appstop-options}

`IShutdownOptions` est `{ timeout?, drainTimeout?, force?, graceful?, signal? }`
(`drainTimeout` prend `TITAN_DRAIN_TIMEOUT_MS` par défaut lorsqu'elle est définie) :

```typescript
await app.stop({
  timeout:      10_000, // override gracefulShutdownTimeout for this call
  drainTimeout: 5_000,  // bound inbound Netron drain wait
  force:        false,  // true → swallow hook/task/module errors, push to Stopped
  graceful:     true,   // false → a module-stop error aborts (unless force)
});
```

Un appel direct à `app.stop()` rapporte toujours `ShutdownReason.Manual` aux
gestionnaires de tâches d'arrêt et à l'événement `ShutdownComplete`. Les variantes de
motif (`SIGTERM`, `Maintenance`, …) proviennent du chemin d'exécution par signal ou programmatique
qui appelle l'entrée interne `shutdown(reason)`, et non d'un champ
`reason` sur `stop()`.

Lors d'un appel direct à `app.stop({ timeout })` avec un `timeout` fini positif
et `force` non défini ou `false`, Titan calcule une échéance monotone unique
(`performance.now() + timeout`) et partage ce budget restant entre chaque
phase d'arrêt gracieux : drainage Netron entrant, hooks d'arrêt dans l'ordre inverse (plafonnés à
`Math.min(remaining, hook.timeout)`), tâches d'arrêt utilisateur, démontage des instances DI,
`onStop` et `onDestroy` des modules, arrêt du transport Netron, gestionnaires de nettoyage et
tour final de vidage du journaliseur. Un blocage synchrone de la boucle d'événements qui épuise
l'échéance est détecté dès que le contrôle est rendu ; les erreurs d'échéance lors de la
libération du conteneur, du démontage des modules, de l'arrêt de Netron ou du nettoyage sont propagées au lieu
d'être ignorées, et les gestionnaires de nettoyage suivants ne démarrent pas. Passer `force: true`
conserve des délais d'attente au mieux par étape. L'arrêt déclenché par signal continue d'utiliser
`gracefulShutdownTimeout` (par défaut `30_000` ms).

## Drainage des tâches Netron {#draining-netron-work}

Avant le démontage des fournisseurs, la barrière entrante refuse les nouveaux appels, les lectures/écritures de propriétés et les tâches Netron avec `SHUTTING_DOWN`. Les opérations déjà admises restent comptabilisées jusqu'à ce que leur résultat ou leur erreur ait été écrit sur le transport. Le drainage est soumis à une échéance ; il ne peut pas promettre l'achèvement d'une opération qui se prolonge au-delà de l'arrêt.

Si une connexion disparaît en premier, les appelants en attente reçoivent `TransportLostError` avec l'identifiant du paquet au lieu d'attendre l'expiration du délai de requête. Une réponse perdue n'indique pas si une mutation a été validée. Netron ne la rejoue pas automatiquement. Réconciliez par identifiant d'opération ou par état, et ne réessayez que dans le cadre d'un contrat d'idempotence défini par l'application.

L'arrêt de Netron annule également les poignées de main inachevées et les minuteurs de reconnexion. Les flux de longue durée et les abonnements aux événements appartiennent à leur connexion d'origine et doivent être rouverts explicitement ; utilisez un journal durable ou une boîte d'envoi lorsque des messages doivent survivre à cette connexion.

## Tâches d'arrêt personnalisées {#custom-shutdown-tasks}

Pour les tâches qui n'appartiennent à aucun fournisseur particulier, enregistrez-les
directement auprès de l'application :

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

`ShutdownPriority` est une énumération numérique (plus la valeur est basse, plus l'exécution est précoce) :
`First (0)`, `VeryHigh (10)`, `High (20)`, `AboveNormal (30)`,
`Normal (50)`, `BelowNormal (70)`, `Low (80)`, `VeryLow (90)`,
`Last (100)`.

### Achèvement et échéances {#completion-and-deadlines}

Un gestionnaire d'arrêt qui rejette a terminé son exécution. S'il n'est pas critique, Titan enregistre
son échec et poursuit le nettoyage. Un gestionnaire dont l'échéance expire peut encore être
en train d'écrire ou d'utiliser des dépendances. Ce résultat constitue un arrêt incomplet, même lorsque
`critical` vaut false : les tâches suivantes et les phases de libération ne démarrent pas, et
l'arrêt rejette avec `LifecycleTimeoutError`. Un contrôleur autonome quitte
avec un code différent de zéro. Les phases en échec n'émettent pas `phase-finish`.

Les tâches parallèles déjà admises sont attendues dans les limites du budget de la phase. Les tâches
séquentielles reçoivent directement le budget restant de la phase (plafonné par tout délai
plus court propre à la tâche) en utilisant une mesure monotone `performance.now()` ; si le budget de la phase expire
avant qu'une tâche séquentielle ne commence, `LifecycleController` émet `phase-timeout`
sans `taskName` et lève `LifecycleTimeoutError`, et tout blocage synchrone dépassant la limite
d'une tâche est également signalé à la résolution. Les défaillances critiques
conservent leurs causes ; les défaillances multiples sont agrégées. Application
utilise le même résultat du contrôleur, sans second minuteur ni déduction à partir
d'événements de télémétrie. Les appelants reçoivent le même contrat d'achèvement qu'ils utilisent
le contrôleur autonome ou les tâches d'arrêt d'Application.

Une échéance ne peut ni interrompre du JavaScript arbitraire ni annuler une écriture distante.
Les hôtes embarqués doivent traiter un arrêt incomplet comme un échec et éviter de réutiliser ou
de libérer des ressources auxquelles un travail inachevé pourrait encore accéder. Une politique d'arrêt forcé explicite
est distincte de l'achèvement gracieux. Ne réessayez pas un effet métier ayant expiré
sans preuve côté récepteur ou sans contrat d'idempotence.

## `LifecycleController` autonome (`@omnitron-dev/titan/lifecycle`) {#standalone-lifecycle-controller}

Les scripts et processus worker qui ne démarrent pas une `Application` Titan complète peuvent utiliser
le même coordinateur d'arrêt par phases directement depuis `@omnitron-dev/titan/lifecycle`
(`LifecycleController`, `LifecycleTimeoutError`, `bucketOf`, `LifecycleControllerOptions`,
`LifecyclePhase`, `LifecyclePhaseEvent`) :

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

Utilisez `setExitOverride(fn)` dans vos tests afin que `LifecycleController` signale son code de
sortie au lieu de terminer le processus du lanceur de tests.

### Contrôle d'activation du travail préparé (`PreparedWork`) {#prepared-work-gating}

`@omnitron-dev/titan/lifecycle` exporte également `PreparedWork` et
`PreparedOperation` pour conditionner les tâches d'arrière-plan à effets de bord à la disponibilité
vérifiée de la génération active (utilisé par le hook de processus `activation: 'after-ready'` d'Omnitron
`hooks.prepare(app, signal)`) :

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

`PreparedWork.prepare(fn)` fournit un `AbortSignal` à `fn`, valide l'objet
`PreparedOperation` retourné (`operationId`, `claim`, `activate`, `drain`) et
draine automatiquement en cas d'échec. Appelez `await work.claim()` avant
`await work.activate()` afin que seule la génération active confirmée active
l'opération (les appels RPC répétés rejoignent le même résultat), et appelez
`await work.drain()` avant la libération des fournisseurs afin que le travail préparé ou actif
se stabilise proprement pendant l'arrêt.

## La garantie de sortie forcée {#the-hard-exit-guarantee}

Le coordinateur exécute un minuteur de surveillance pour l'ensemble de l'arrêt :

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Si le minuteur se déclenche avant la fin de l'arrêt, le processus quitte
avec un code différent de zéro. Un gestionnaire défaillant ne peut pas maintenir le processus
en vie indéfiniment.

> **Pourquoi est-ce important.** Un seul `await db.disconnect()` qui reste bloqué
> parce que la connexion est à moitié fermée peut bloquer tout le
> processus. En production, cela signifie que la boucle de redémarrage de l'orchestrateur
> s'enlise ; le déploiement reste bloqué ; l'astreinte est alertée. La sortie forcée est
> strictement préférable : un arrêt forcé est récupérable, un blocage indéfini
> ne l'est pas.

## Désactivation de la liaison automatique {#disabling-auto-binding}

Si vous embarquez Titan à l'intérieur d'un processus Node.js plus vaste (harnais de test,
autre framework, processus de rendu Electron), définissez `processHandlers: false` afin que Titan
ne lie pas `SIGTERM` / `SIGINT` / `SIGHUP` ni les gestionnaires d'erreurs fatales (vous appelez
`app.stop()` vous-même). `disableGracefulShutdown: true` est distinct : il se contente
d'ignorer l'enregistrement des tâches d'arrêt par défaut de Titan (`flushLogs` et `StateSave`).

```typescript
const app = await Application.create({
  modules:                 [AppModule],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

## Observabilité {#observability}

Le coordinateur d'arrêt émet ces événements via le bus d'événements
d'Application :

| Événement                               | Charge utile                                  |
| --------------------------------------- | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }`                         |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                                    |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`                             |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }`                         |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`                           |

Le chronométrage par phase transite par `ApplicationEvent.LifecyclePhaseEvent`
(un `LifecyclePhaseEvent` avec `phase`, `kind` et des champs de chronométrage), qui
est l'endroit approprié pour les histogrammes de durée. Abonnez-vous-y en production pour enregistrer
les résultats d'arrêt :

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

## Anti-patrons {#anti-patterns}

- **Travail de longue durée en dehors de `onStop`/`onDestroy`.** Tout ce qui
  doit être nettoyé lors de l'arrêt doit être branché via les interfaces de cycle de vie,
  et non démarré avec `setTimeout`.
- **Intercepter les erreurs dans les tâches d'arrêt et continuer.** Une tâche en échec
  doit échouer (et laisser le coordinateur poursuivre ou escalader),
  et non être étouffée silencieusement. Le coordinateur isole déjà les défaillances.
- **Lancer de nouvelles tâches asynchrones pendant l'arrêt.** Le framework ne peut pas attendre
  des promesses que vous ne retournez pas. Si vous utilisez `setTimeout` pour quelque chose
  pendant l'arrêt, cela sera tué lors de la sortie forcée.
- **Code synchrone bloquant de longue durée.** Le coordinateur ne peut appliquer de délai d'attente
  que sur du travail asynchrone. Une boucle CPU synchrone de 30 s ne sera pas interrompue.
