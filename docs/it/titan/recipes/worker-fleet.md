---
sidebar_position: 3
id: "it/titan/recipes/worker-fleet"
slug: "/it/docs/titan/recipes/worker-fleet"
title: "Flotta di worker"
description: "Elaborazione di job in background tra pod — process manager, lock distribuito, scheduler e metriche."
locale: "it"
canonicalId: "titan/recipes/worker-fleet"
canonicalSha256: "dccf9408940b1294"
---

# Flotta di worker {#worker-fleet}

Usa il dispatch dello scheduler, i lease Redis e i worker supervisionati per il lavoro in background. Un lease coordina una finestra temporale; non rende un effetto di business exactly-once. Persisti l'idempotenza e il completamento nello store che detiene l'operazione.

## Struttura {#shape}

- `titan-scheduler` registra e invoca handler per cron, intervalli e timeout.
- `titan-lock` può fornire il lease di coordinamento per singola attivazione dello scheduler.
- `titan-pm` crea worker o pool supervisionati tramite chiamate API esplicite.
- `titan-metrics` registra il lavoro strumentato esplicitamente e interroga lo storico consolidato.

Registra gli handler a ogni avvio. Lo stato serializzato dello scheduler non può ricostruire closure di funzioni arbitrarie. Un riavvio del processo può interrompere un job già ammesso.

## Architettura {#architecture}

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

Aggiungi i provider dei tuoi job a un modulo di funzionalità, oppure usa `SchedulerModule.forFeature([...])`. L'esempio utilizza intenzionalmente uno storico delle metriche volatile: SQL richiede esplicitamente un adapter, una connessione e uno schema. Anche la persistenza dello scheduler su Redis richiede un provider costruito esplicitamente e non trasforma gli handler in workflow durevoli.

## Un task pianificato coordinato {#a-scheduled-task-exactly-once}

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

Con `distributed.enabled` e `lockProvider` configurati come sopra, le attivazioni pianificate competono per una chiave derivata dal job e dalla finestra temporale. Lo scheduler mantiene quel lease fino alla scadenza del TTL invece di rilasciarlo subito dopo un handler rapido. Un semplice `@WithDistributedLock` rilascia il lock al ritorno della funzione, quindi un pod successivo può acquisirlo ed eseguire nuovamente il job nella stessa ora. Nessuno dei due approcci garantisce una semantica exactly-once: pause, scadenza del TTL, side effect falliti e crash del nodo vincitore richiedono comunque una logica di ripristino. La chiamata manuale a `triggerJob` aggira il coordinamento delle attivazioni pianificate.

## Un worker pool CPU-bound {#a-cpu-bound-worker-pool}

Crea un pool una sola volta e riutilizzalo tra le richieste. Il pool stesso funge da proxy del servizio; invoca su di esso il metodo pubblico del worker:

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

Mantieni le classi dei worker in moduli importabili seguendo i [requisiti degli entry point PM](../modules/pm.mdx). L'host interrompe l'ammissione di nuovo lavoro e attende `pm.shutdown()` mentre le dipendenze sono ancora disponibili. `ProcessManagerModule` non installa quel bridge di shutdown; `handleSignals: true` è un'opzione separata da abilitare esplicitamente. Non creare un nuovo pool per ogni richiesta.

## Note sul cablaggio tra moduli {#cross-module-wiring-notes}

| Aspetto | Comportamento richiesto |
| --- | --- |
| Coordinamento dello scheduler | Fornisci un lock provider e abilita la modalità distribuita; una connessione Redis da sola non è sufficiente |
| Ripristino degli handler | Registra gli handler richiamabili a ogni avvio; la persistenza non può ripristinare le closure |
| Effetti di business | Salva idempotenza e completamento in modo transazionale; il possesso del lease non attesta il completamento |
| Shutdown del PM | L'host attende `shutdown`; i gestori dei segnali sono opt-in |
| Limiti di risorse | Verifica l'applicazione effettiva da parte dello spawner scelto; `resources.maxCpu` non implementa una quota CPU |
| Metriche | Fornisci etichette `app` personalizzate e una strumentazione esplicita; configura un adapter SQL per la persistenza |

## Checklist per la produzione {#production-checklist}

- Collauda il percorso delle attivazioni pianificate su nodi in competizione, incluso il caso di un detentore del lease bloccato.
- Verifica il ripristino al riavvio e l'idempotenza dell'operazione di business stessa.
- Registra nuovamente gli handler all'avvio e verifica che i job attesi siano stati rilevati.
- Riutilizza i pool, arresta l'ammissione, attendi lo shutdown del PM e solo dopo chiudi le connessioni condivise.
- Verifica lo storico delle metriche attraverso registrazione, flush e query; controlla eventuali errori o perdite dello storage.
- Imposta i limiti di risorse a livello di host o container laddove sia necessaria una quota del sistema operativo.

## Vedi anche {#see-also}

- [`titan-scheduler`](../modules/scheduler.mdx) — riferimento completo dello scheduler
- [`titan-lock`](../modules/lock.mdx) — semantica dei lock distribuiti
- [`titan-pm`](../modules/pm.mdx) — riferimento completo del process manager
- [Resilienza / Retry](../resilience/retry.md) — da abbinare ai retry per i guasti transitori
