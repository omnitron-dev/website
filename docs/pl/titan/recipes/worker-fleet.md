---
sidebar_position: 3
id: "pl/titan/recipes/worker-fleet"
slug: "/pl/docs/titan/recipes/worker-fleet"
title: "Flota workerów"
description: "Przetwarzanie zadań w tle między podami — menedżer procesów, rozproszona blokada, harmonogram, metryki."
locale: "pl"
canonicalId: "titan/recipes/worker-fleet"
canonicalSha256: "dccf9408940b1294"
---

# Flota workerów {#worker-fleet}

Do wykonywania pracy w tle używaj dyspozytora harmonogramu, dzierżaw Redis i nadzorowanych workerów.
Dzierżawa koordynuje okno czasowe, ale nie gwarantuje wykonania efektu biznesowego dokładnie raz.
Zapisuj idempotentność i stan ukończenia w magazynie danych, który odpowiada za daną operację.

## Struktura {#shape}

- `titan-scheduler` rejestruje i wywołuje procedury obsługi zadań cron, interwałowych oraz timeout.
- `titan-lock` może dostarczać dla harmonogramu dzierżawę koordynującą każde uruchomienie.
- `titan-pm` tworzy nadzorowanych workerów lub pule poprzez jawne wywołania API.
- `titan-metrics` rejestruje jawnie opomiarowaną pracę i odpytuje zatwierdzoną historię.

Rejestruj procedury obsługi przy każdym uruchomieniu aplikacji. Zserializowany stan harmonogramu nie potrafi odtworzyć dowolnych domknięć funkcji. Restart procesu może przerwać już przyjęte zadanie.

## Architektura {#architecture}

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

Dodaj swoich dostawców zadań do modułu funkcjonalnego lub do `SchedulerModule.forFeature([...])`.
W przykładzie celowo użyto nietrwałej historii metryk: SQL wymaga jawnej konfiguracji
adaptera, połączenia i schematu. Trwałość harmonogramu w Redis również wymaga jawnie
skonstruowanego dostawcy i nie zamienia procedur obsługi w trwałe przepływy pracy.

## Koordynowane zadanie cykliczne {#a-scheduled-task-exactly-once}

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

Przy skonfigurowanych powyżej opcjach `distributed.enabled` i `lockProvider` zaplanowane
uruchomienia rywalizują o klucz wyprowadzony z nazwy zadania oraz okna czasowego. Harmonogram
utrzymuje tę dzierżawę aż do wygaśnięcia TTL, zamiast zwalniać ją po szybkim zakończeniu
procedury obsługi. Zwykły dekorator `@WithDistributedLock` zwalnia blokadę po powrocie z metody,
przez co inny pod może ją przejąć i uruchomić zadanie ponownie w tej samej godzinie. Żadne z tych
podejść nie daje gwarancji wykonania dokładnie raz (exactly-once): pauzy procesu, wygaśnięcie TTL,
błędy efektów ubocznych oraz awaria wygrywającego poda nadal wymagają logiki odtwarzania stanu.
Ręczne wywołanie `triggerJob` omija koordynację zaplanowanych uruchomień.

## Pula workerów dla zadań obciążających CPU {#a-cpu-bound-worker-pool}

Utwórz pulę raz i używaj jej wielokrotnie między żądaniami. Sama pula pełni rolę
proxy usługi — wywołuj na niej publiczną metodę workera:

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

Umieszczaj klasy workerów w modułach możliwych do zaimportowania zgodnie z [wymaganiami
dotyczącymi punktów wejścia PM](../modules/pm.mdx). Host zatrzymuje przyjmowanie nowych zadań
i oczekuje na `pm.shutdown()`, dopóki zależności są jeszcze dostępne. `ProcessManagerModule`
nie instaluje takiego mostka zamykania automatycznie; `handleSignals: true` to osobna opcja
typu opt-in. Nie twórz nowej puli dla każdego żądania.

## Uwagi dotyczące łączenia modułów {#cross-module-wiring-notes}

| Obszar | Wymagane zachowanie |
| --- | --- |
| Koordynacja harmonogramu | Dostarcz dostawcę blokad i włącz tryb rozproszony; samo połączenie z Redis nie wystarcza |
| Odtwarzanie procedur obsługi | Rejestruj wywoływalne procedury obsługi przy każdym uruchomieniu; trwałość stanu nie odtworzy domknięć |
| Efekty biznesowe | Zapisuj idempotentność i ukończenie transakcyjnie; posiadanie dzierżawy nie jest potwierdzeniem wykonania |
| Zamykanie PM | Host oczekuje na `shutdown`; obsługa sygnałów wymaga jawnego włączenia (opt-in) |
| Limity zasobów | Zweryfikuj egzekwowanie limitów przez wybrany spawner; `resources.maxCpu` nie implementuje przydziału CPU |
| Metryki | Przekazuj własne etykiety `app` i stosuj jawną instrumentację; skonfiguruj adapter SQL dla trwałości |

## Lista kontrolna przed produkcją {#production-checklist}

- Przetestuj ścieżkę zaplanowanego uruchomienia na rywalizujących węzłach, uwzględniając przypadek zablokowanego posiadacza dzierżawy.
- Zweryfikuj odtwarzanie po restarcie oraz idempotentność samej operacji biznesowej.
- Rejestruj ponownie procedury obsługi przy uruchomieniu i upewnij się, że oczekiwane zadania zostały wykryte.
- Używaj ponownie pul, zatrzymaj przyjmowanie zadań, poczekaj na zamknięcie PM, a dopiero potem zamykaj współdzielone połączenia.
- Zweryfikuj historię metryk przez pełny cykl zapisu, opróżnienia bufora (flush) i odczytu; sprawdź obsługę błędów oraz utraty danych w magazynie.
- Ustaw limity zasobów na poziomie hosta lub kontenera tam, gdzie wymagane są limity systemu operacyjnego.

## Zobacz też {#see-also}

- [`titan-scheduler`](../modules/scheduler.mdx) — pełna dokumentacja harmonogramu
- [`titan-lock`](../modules/lock.mdx) — semantyka rozproszonej blokady
- [`titan-pm`](../modules/pm.mdx) — pełna dokumentacja menedżera procesów
- [Odporność / Ponawianie](../resilience/retry.md) — łącz z ponawianiem przy przejściowych awariach
