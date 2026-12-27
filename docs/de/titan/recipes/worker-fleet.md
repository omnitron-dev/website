---
sidebar_position: 3
id: "de/titan/recipes/worker-fleet"
slug: "/de/docs/titan/recipes/worker-fleet"
title: "Worker-Flotte"
description: "Verarbeitung von Hintergrundjobs über Pods hinweg — Process Manager, verteiltes Lock, Scheduler und Metriken."
locale: "de"
canonicalId: "titan/recipes/worker-fleet"
canonicalSha256: "dccf9408940b1294"
---

# Worker-Flotte {#worker-fleet}

Nutzen Sie Scheduler-Dispatch, Redis-Leases und überwachte Worker für Hintergrundaufgaben.
Ein Lease koordiniert ein Zeitfenster; es sorgt jedoch nicht dafür, dass eine geschäftliche Auswirkung exakt einmal eintritt. Persistieren Sie Idempotenz und Abschlussstatus in dem Store, der für die jeweilige Operation zuständig ist.

## Aufbau {#shape}

- `titan-scheduler` registriert und ruft Cron-, Intervall- und Timeout-Handler auf.
- `titan-lock` kann das Koordinations-Lease des Schedulers pro Auslösung bereitstellen.
- `titan-pm` erstellt überwachte Worker oder Pools über explizite API-Aufrufe.
- `titan-metrics` erfasst explizit instrumentierte Arbeit und fragt die festgeschriebene Historie ab.

Registrieren Sie Handler bei jedem Start neu. Ein serialisierter Scheduler-Zustand kann beliebige Funktions-Closures nicht rekonstruieren. Ein Prozessneustart kann einen bereits angenommenen Job unterbrechen.

## Architektur {#architecture}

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

Fügen Sie Ihre Job-Provider zu einem Feature-Modul hinzu oder nutzen Sie `SchedulerModule.forFeature([...])`.
Das Beispiel verwendet bewusst eine flüchtige Metrik-Historie: SQL erfordert einen expliziten Adapter sowie eine explizite Verbindung und ein Schema. Auch die Redis-Persistenz des Schedulers benötigt einen explizit konstruierten Provider und macht aus Handlern keine dauerhaften Workflows.

## Eine koordinierte geplante Aufgabe {#a-scheduled-task-exactly-once}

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

Wenn `distributed.enabled` und `lockProvider` wie oben konfiguriert sind, konkurrieren geplante Auslösungen um einen Schlüssel, der aus dem Job und dem Zeitfenster abgeleitet wird. Der Scheduler hält dieses Lease bis zum Ablauf der TTL, anstatt es nach einem schnellen Handler direkt freizugeben. Ein einfaches `@WithDistributedLock` gibt das Lock bei Rückkehr frei, sodass ein späterer Pod es erwerben und innerhalb derselben Stunde erneut ausführen kann. Keiner der beiden Ansätze garantiert eine Exactly-once-Ausführung: Pausen, abgelaufene TTLs, fehlgeschlagene Seiteneffekte und ein abgestürzter Gewinner-Pod erfordern weiterhin eine Recovery-Logik. Ein manuelles `triggerJob` umgeht die Koordination geplanter Auslösungen.

## Ein CPU-gebundener Worker-Pool {#a-cpu-bound-worker-pool}

Erstellen Sie einen Pool einmalig und verwenden Sie ihn über Requests hinweg wieder. Der Pool selbst fungiert als Service-Proxy; rufen Sie die öffentliche Methode des Workers direkt darauf auf:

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

Halten Sie Worker-Klassen in importierbaren Modulen gemäß den [Anforderungen an PM-Einstiegspunkte](../modules/pm.mdx). Der Host stoppt die Annahme neuer Aufgaben und wartet auf `pm.shutdown()`, solange Abhängigkeiten noch verfügbar sind. `ProcessManagerModule` richtet diese Shutdown-Brücke nicht automatisch ein; `handleSignals: true` ist ein separates Opt-in. Erstellen Sie nicht für jeden Request einen neuen Pool.

## Hinweise zur modulübergreifenden Verdrahtung {#cross-module-wiring-notes}

| Aspekt | Erforderliches Verhalten |
| --- | --- |
| Scheduler-Koordination | Stellen Sie einen Lock-Provider bereit und aktivieren Sie den verteilten Modus; eine Redis-Verbindung allein reicht nicht aus |
| Handler-Wiederherstellung | Registrieren Sie aufrufbare Handler bei jedem Start; Persistenz kann keine Closures wiederherstellen |
| Geschäftliche Auswirkungen | Speichern Sie Idempotenz und Abschlussstatus transaktional; der Besitz eines Leases ist kein Abschlussbeleg |
| PM-Shutdown | Der Host wartet auf `shutdown`; Signal-Handler sind ein Opt-in |
| Ressourcenlimits | Überprüfen Sie die Durchsetzung des gewählten Spawners; `resources.maxCpu` ist keine CPU-Quota-Implementierung |
| Metriken | Geben Sie benutzerdefinierte `app`-Labels und explizite Instrumentierung an; konfigurieren Sie einen SQL-Adapter für Persistenz |

## Produktions-Checkliste {#production-checklist}

- Testen Sie den Pfad für geplante Auslösungen auf konkurrierenden Nodes, einschließlich eines blockierten Lease-Inhabers.
- Überprüfen Sie die Neustart-Wiederherstellung und Idempotenz für die eigentliche Geschäftsoperation.
- Registrieren Sie Handler beim Start neu und prüfen Sie, ob alle erwarteten Jobs erkannt wurden.
- Verwenden Sie Pools wieder, stoppen Sie die Annahme, warten Sie auf das PM-Shutdown und schließen Sie erst danach gemeinsame Verbindungen.
- Überprüfen Sie die Metrik-Historie über Aufzeichnung, Flush und Abfrage; prüfen Sie zudem auf Speicherfehler oder Datenverlust.
- Legen Sie Ressourcenlimits auf Host- oder Container-Ebene fest, wo eine Betriebssystem-Quota erforderlich ist.

## Siehe auch {#see-also}

- [`titan-scheduler`](../modules/scheduler.mdx) — Vollständige Scheduler-Referenz
- [`titan-lock`](../modules/lock.mdx) — Semantik verteilter Locks
- [`titan-pm`](../modules/pm.mdx) — Vollständige Process-Manager-Referenz
- [Resilienz / Retry](../resilience/retry.md) — Für vorübergehende Fehler mit Retry kombinieren
