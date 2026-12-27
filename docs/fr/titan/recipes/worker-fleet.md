---
sidebar_position: 3
id: "fr/titan/recipes/worker-fleet"
slug: "/fr/docs/titan/recipes/worker-fleet"
title: "Flotte de workers"
description: "Traitement des tâches en arrière-plan entre pods — gestionnaire de processus, verrou distribué, ordonnanceur, métriques."
locale: "fr"
canonicalId: "titan/recipes/worker-fleet"
canonicalSha256: "dccf9408940b1294"
---

# Flotte de workers {#worker-fleet}

Utilisez la répartition par ordonnanceur, les baux Redis et les workers supervisés pour les traitements en arrière-plan.
Un bail coordonne une fenêtre temporelle ; il ne garantit pas qu'un effet métier ne s'exécute qu'une seule fois.
Enregistrez l'idempotence et l'achèvement dans le magasin de données propriétaire de l'opération.

## Structure {#shape}

- `titan-scheduler` enregistre et invoque les gestionnaires cron, d'intervalle et de délai d'expiration.
- `titan-lock` peut fournir le bail de coordination par déclenchement de l'ordonnanceur.
- `titan-pm` crée des workers ou des pools supervisés via des appels d'API explicites.
- `titan-metrics` enregistre le travail explicitement instrumenté et interroge l'historique validé.

Enregistrez les gestionnaires à chaque démarrage. L'état sérialisé de l'ordonnanceur ne peut pas reconstruire
des fermetures (closures) de fonctions arbitraires. Un redémarrage de processus peut interrompre une tâche admise.

## Architecture {#architecture}

```mermaid
flowchart TB
  subgraph "Pod A"
    SchedA[titan-scheduler<br/>cron tick]
    SchedA --> WL_A{distributed lock?}
    WL_A -- acquired --> RunA[run job]
    WL_A -- held --> SkipA[skip]
    RunA --> PoolA[titan-pm worker pool]
    PoolA --> WorkerA1[Worker]
    PoolA --> WorkerA2[Worker]
  end

  subgraph "Pod B"
    SchedB[titan-scheduler<br/>cron tick]
    SchedB --> WL_B{distributed lock?}
    WL_B -- held --> SkipB[skip]
  end

  WL_A -.atomic.-> Redis[(Redis)]
  WL_B -.atomic.-> Redis
  RunA --> Metrics[titan-metrics]
  Health[titan-health] -.indicators.-> Redis
```

## `AppModule` {#appmodule}

```typescript
import { Module } from '@omnitron-dev/titan';
import { TitanRedisModule } from '@omnitron-dev/titan-redis';
import { TitanLockModule, LOCK_SERVICE_TOKEN, type IDistributedLockService }
  from '@omnitron-dev/titan-lock';
import { SchedulerModule } from '@omnitron-dev/titan-scheduler';
import { ProcessManagerModule } from '@omnitron-dev/titan-pm';
import { TitanMetricsModule } from '@omnitron-dev/titan-metrics';

@Module({
  imports: [
    TitanRedisModule.forRoot({ config: { url: process.env.REDIS_URL } }),
    TitanLockModule.forRoot({ keyPrefix: 'worker-locks', defaultTtl: 60_000 }),
    SchedulerModule.forRootAsync({
      inject: [LOCK_SERVICE_TOKEN],
      useFactory: (lockProvider: IDistributedLockService) => ({
        enabled: true,
        timezone: 'UTC',
        distributed: { enabled: true, lockTTL: 60_000 },
        lockProvider,
        shutdownTimeout: 30_000,
      }),
    }),
    ProcessManagerModule.forRoot({ isolation: 'worker', handleSignals: false }),
    TitanMetricsModule.forRoot({ appName: 'worker-fleet', storage: { type: 'memory' } }),
  ],
})
export class AppModule {}
```

Ajoutez vos fournisseurs de tâches à un module fonctionnel, ou utilisez `SchedulerModule.forFeature([...])`.
L'exemple utilise volontairement un historique de métriques volatil : SQL nécessite un adaptateur,
une connexion et un schéma explicites. La persistance Redis de l'ordonnanceur requiert également un fournisseur
construit explicitement et ne transforme pas les gestionnaires en workflows durables.

## Une tâche planifiée coordonnée {#a-scheduled-task-exactly-once}

```typescript
import { Injectable } from '@omnitron-dev/titan';
import { Schedulable, Cron, CronExpression } from '@omnitron-dev/titan-scheduler';

@Injectable()
@Schedulable()
class CleanupTasks {
  @Cron(CronExpression.EVERY_HOUR, { name: 'cleanup:hourly', timezone: 'UTC' })
  async hourlyCleanup() {
    await deleteExpiredRecords(); // application operation with idempotent effects
  }
}
```

Avec `distributed.enabled` et `lockProvider` configurés ci-dessus, les déclenchements planifiés
entrent en concurrence pour une clé dérivée de la tâche et de la fenêtre temporelle. L'ordonnanceur conserve
ce bail jusqu'à l'expiration du TTL plutôt que de le libérer après un gestionnaire rapide. Un simple
`@WithDistributedLock` libère le verrou dès le retour de la méthode, si bien qu'un autre pod peut l'acquérir
et exécuter à nouveau la tâche dans la même heure. Aucune de ces approches ne garantit une exécution exactement une fois :
les pauses, l'expiration du TTL, les effets de bord échoués et un gagnant ayant planté nécessitent toujours une logique de reprise.
L'appel manuel à `triggerJob` contourne la coordination des déclenchements planifiés.

## Un pool de workers lié au CPU {#a-cpu-bound-worker-pool}

Créez un pool une seule fois et réutilisez-le d'une requête à l'autre. Le pool lui-même sert de proxy
de service ; appelez la méthode publique du worker directement dessus :

```typescript
import { Process, Public, ProcessManager } from '@omnitron-dev/titan-pm';

@Process({ name: 'calculation-worker' })
export class CalculationWorker {
  @Public()
  sumSquares(limit: number): number {
    if (!Number.isInteger(limit) || limit < 0 || limit > 100_000) {
      throw new RangeError('limit must be an integer from 0 to 100000');
    }
    let total = 0;
    for (let i = 0; i < limit; i++) total += i * i;
    return total;
  }
}

export async function createCalculationPool(pm: ProcessManager) {
  return pm.pool(CalculationWorker, { size: 2 });
}
```

Conservez les classes de workers dans des modules importables conformément aux [exigences
relatives aux points d'entrée PM](../modules/pm.mdx). L'hôte arrête l'admission et attend
`pm.shutdown()` tant que les dépendances sont encore disponibles. `ProcessManagerModule`
n'installe pas ce pont d'arrêt ; `handleSignals: true` est une option distincte activable sur demande.
Ne créez pas un nouveau pool pour chaque requête.

## Notes de câblage inter-modules {#cross-module-wiring-notes}

| Aspect | Comportement requis |
| --- | --- |
| Coordination de l'ordonnanceur | Fournissez un fournisseur de verrous et activez le mode distribué ; une connexion Redis seule ne suffit pas |
| Reprise des gestionnaires | Enregistrez des gestionnaires appelables à chaque démarrage ; la persistance ne peut pas restaurer les fermetures |
| Effets métier | Enregistrez l'idempotence et l'achèvement de manière transactionnelle ; la détention d'un bail ne vaut pas reçu d'achèvement |
| Arrêt de PM | L'hôte attend `shutdown` ; les gestionnaires de signaux sont activables sur demande |
| Limites de ressources | Vérifiez l'application des limites par le lanceur choisi ; `resources.maxCpu` n'est pas une implémentation de quota CPU |
| Métriques | Fournissez des libellés `app` personnalisés et une instrumentation explicite ; configurez un adaptateur SQL pour la persistance |

## Liste de vérification pour la production {#production-checklist}

- Testez le chemin de déclenchement planifié sur des nœuds concurrents, y compris avec un détenteur de bail bloqué.
- Vérifiez la reprise après redémarrage et l'idempotence pour l'opération métier elle-même.
- Réenregistrez les gestionnaires au démarrage et vérifiez que les tâches attendues ont bien été découvertes.
- Réutilisez les pools, arrêtez l'admission, attendez l'arrêt de PM, puis fermez les connexions partagées.
- Vérifiez l'historique des métriques à travers l'enregistrement, le vidage (flush) et l'interrogation ; contrôlez les erreurs et pertes de stockage.
- Définissez des limites de ressources au niveau de l'hôte ou du conteneur lorsqu'un quota du système d'exploitation est requis.

## Voir aussi {#see-also}

- [`titan-scheduler`](../modules/scheduler.mdx) — référence complète de l'ordonnanceur
- [`titan-lock`](../modules/lock.mdx) — sémantique des verrous distribués
- [`titan-pm`](../modules/pm.mdx) — référence complète du gestionnaire de processus
- [Résilience / Nouvelle tentative](../resilience/retry.md) — à combiner avec la nouvelle tentative pour les pannes transitoires
