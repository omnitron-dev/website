---
sidebar_position: 3
id: "fr/titan/application/shutdown"
slug: "/fr/docs/titan/application/shutdown"
title: "Arrêt gracieux"
description: "Arrêt par phases avec garanties de sortie forcée."
locale: "fr"
canonicalId: "titan/application/shutdown"
canonicalSha256: "822c61fd9223dc66"
---

# Arrêt gracieux {#graceful-shutdown}

En production, les systèmes doivent s'arrêter proprement dans trois situations :

1. L'orchestrateur envoie `SIGTERM` (déploiement, réduction d'échelle, redémarrage).
2. L'opérateur a appuyé sur Ctrl-C (`SIGINT`).
3. Le superviseur de processus signale un rechargement (`SIGHUP`).

Titan gère ces trois cas grâce à un coordinateur d'arrêt par phases qui
garantit une sortie forcée dans le délai de `gracefulShutdownTimeout`, quel que
soit le travail en cours.

## Arrêt piloté par les hooks {#hook-driven-shutdown}

Pour la plupart des fournisseurs, vous n'enregistrez pas les tâches d'arrêt
directement — vous implémentez `OnStop` et/ou `OnDestroy` :

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnStop, OnDestroy {
  async onStop()    { await this.queue.drain(); }
  async onDestroy() { await this.metrics.flush(); }
}
```

Le coordinateur d'arrêt exécute `onStop` dans l'ordre inverse des dépendances,
puis `onDestroy` dans le même ordre, avant d'appliquer une garantie finale de
sortie forcée.

## Déclenchement de l'arrêt {#triggering-shutdown}

| Source                     | Effet                                                          |
| -------------------------- | -------------------------------------------------------------- |
| `await app.stop()`         | Programmatique ; motif = `ShutdownReason.Manual`               |
| `SIGTERM`                  | Arrêt standard par l'orchestrateur ; motif = `SIGTERM`         |
| `SIGINT`                   | Ctrl-C ; motif = `SIGINT`                                      |
| `SIGHUP`                   | Rechargement ; motif = `SIGHUP`                                |
| Exception non interceptée  | motif = `UncaughtException`                                    |
| Rejet non géré             | motif = `UnhandledRejection`                                   |

Motifs (issus de l'énumération `ShutdownReason`) : `Manual`, `SIGTERM`, `SIGINT`,
`SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`,
`Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## Options de `app.stop()` {#appstop-options}

`IShutdownOptions` correspond à `{ timeout?, force?, graceful?, signal? }` :

```typescript
await app.stop({
  timeout:  10_000,   // override gracefulShutdownTimeout for this call
  force:    false,    // true → swallow hook/task/module errors, push to Stopped
  graceful: true,     // false → a module-stop error aborts (unless force)
});
```

Un appel direct à `app.stop()` transmet toujours `ShutdownReason.Manual` aux
gestionnaires de tâches d'arrêt et à l'événement `ShutdownComplete`. Les autres
variantes de motif (`SIGTERM`, `Maintenance`, …) proviennent du chemin
d'exécution par signal ou programmatique qui appelle le point d'entrée interne
`shutdown(reason)`, et non d'un champ `reason` passé à `stop()`.

## Drainage du travail Netron {#draining-netron-work}

Avant le démontage des fournisseurs, la porte d'entrée refuse les nouveaux appels, les lectures/écritures de propriétés et les tâches Netron avec l'erreur `SHUTTING_DOWN`. Les opérations déjà admises restent comptabilisées jusqu'à ce que leur résultat ou leur erreur ait été écrit sur le transport. Le drainage est soumis à une échéance ; il ne peut pas promettre l'achèvement d'une opération qui survit à l'arrêt.

Si une connexion disparaît en premier, les appelants en attente reçoivent `TransportLostError` avec l'identifiant du paquet au lieu d'attendre l'expiration du délai de requête. Une réponse perdue n'indique pas si une mutation a été validée. Netron ne la rejoue pas automatiquement. Réconciliez l'état par identifiant d'opération ou par état, et ne réessayez que dans le cadre d'un contrat d'idempotence défini par l'application.

L'arrêt de Netron annule également les poignées de main inachevées et les minuteurs de reconnexion. Les flux de longue durée et les abonnements aux événements appartiennent à leur connexion d'origine et doivent être rouverts explicitement ; utilisez un journal durable ou une boîte d'envoi (outbox) lorsque les messages doivent survivre à cette connexion.

## Tâches d'arrêt personnalisées {#custom-shutdown-tasks}

Pour les tâches qui n'appartiennent à aucun fournisseur particulier,
enregistrez-les directement auprès de l'application :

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

`ShutdownPriority` est une énumération numérique (plus la valeur est faible,
plus la tâche s'exécute tôt) :
`First (0)`, `VeryHigh (10)`, `High (20)`, `AboveNormal (30)`,
`Normal (50)`, `BelowNormal (70)`, `Low (80)`, `VeryLow (90)`,
`Last (100)`.

### Achèvement et échéances {#completion-and-deadlines}

Un gestionnaire d'arrêt qui rejette sa promesse est considéré comme terminé.
S'il n'est pas critique, Titan consigne son échec et poursuit le nettoyage. Un
gestionnaire dont l'échéance expire peut encore être en train d'écrire ou
d'utiliser des dépendances. Ce résultat constitue un arrêt incomplet, même
lorsque `critical` est faux : les tâches suivantes et les phases de libération
ne démarrent pas, et l'arrêt échoue avec `LifecycleTimeoutError`. Un
contrôleur autonome quitte alors avec un code de sortie non nul. Les phases en
échec n'émettent pas `phase-finish`.

Les tâches parallèles déjà admises sont jointes dans le budget de la phase. Les
échecs critiques conservent leurs causes ; les échecs multiples sont agrégés.
L'Application utilise le même résultat du contrôleur, sans second minuteur ni
inférence à partir des événements de télémétrie. Les appelants reçoivent le même
contrat d'achèvement, qu'ils utilisent le contrôleur autonome ou les tâches
d'arrêt de l'Application.

Une échéance ne peut pas interrompre du JavaScript arbitraire ni annuler une
écriture distante. Les hôtes embarqués doivent traiter un arrêt incomplet comme
un échec et éviter de réutiliser ou de libérer des ressources auxquelles un
travail inachevé pourrait encore accéder. La politique d'arrêt forcé explicite
est distincte de l'achèvement gracieux. Ne réessayez pas un effet métier ayant
expiré sans preuve côté récepteur ou contrat d'idempotence.

## La garantie de sortie forcée {#the-hard-exit-guarantee}

Le coordinateur exécute un minuteur de surveillance (watchdog) pour l'ensemble
de l'arrêt :

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Si le minuteur se déclenche avant la fin de l'arrêt, le processus se termine avec
un code de sortie non nul. Un gestionnaire défaillant ne peut pas maintenir le
processus en vie indéfiniment.

> **Pourquoi c'est important.** Un seul `await db.disconnect()` qui reste bloqué
> parce que la connexion est à moitié fermée peut bloquer tout le processus. En
> production, cela signifie que la boucle de redémarrage de l'orchestrateur se
> fige, que le déploiement reste bloqué et que l'astreinte est déclenchée. La
> sortie forcée est strictement préférable : un arrêt forcé est récupérable, un
> blocage indéfini ne l'est pas.

## Désactiver la liaison automatique {#disabling-auto-binding}

Si vous embarquez Titan dans un processus Node.js plus vaste (harnais de test,
autre framework, moteur de rendu Electron), définissez
`disableGracefulShutdown: true`. Titan n'attachera pas de gestionnaires de
signaux ; vous appelez `app.stop()` vous-même.

```typescript
const app = await Application.create({
  modules: [AppModule],
  disableGracefulShutdown: true,
});
```

## Observabilité {#observability}

Le coordinateur d'arrêt émet ces événements via le bus d'événements de
l'Application :

| Événement                               | Charge utile                                  |
| --------------------------------------- | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }`                         |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                                    |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`                             |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }`                         |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`                           |

Le chronométrage par phase transite par `ApplicationEvent.LifecyclePhaseEvent`
(un `LifecyclePhaseEvent` comportant les champs `phase`, `kind` et de
chronométrage), où doivent être collectés les histogrammes de durée.
Abonnez-vous en production pour enregistrer les résultats d'arrêt :

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## Anti-patrons {#anti-patterns}

- **Travail de longue durée en dehors de `onStop`/`onDestroy`.** Tout ce qui
  doit être nettoyé lors de l'arrêt doit être raccordé via les interfaces de
  cycle de vie, et non démarré avec `setTimeout`.
- **Intercepter les erreurs dans les tâches d'arrêt et continuer.** Une tâche en
  échec doit échouer (et laisser le coordinateur poursuivre ou escalader), et
  non avaler l'erreur silencieusement. Le coordinateur isole déjà les
  défaillances.
- **Lancer de nouvelles opérations asynchrones pendant l'arrêt.** Le framework
  ne peut pas attendre des promesses que vous ne retournez pas. Si vous appelez
  `setTimeout` sur une opération pendant l'arrêt, elle sera interrompue lors de
  la sortie forcée.
- **Code synchrone bloquant de longue durée.** Le coordinateur ne peut appliquer
  un délai d'expiration qu'aux opérations asynchrones. Une boucle CPU synchrone
  de 30 s ne sera pas interrompue.
