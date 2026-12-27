---
sidebar_position: 3
id: "uk/titan/recipes/worker-fleet"
slug: "/uk/docs/titan/recipes/worker-fleet"
title: "Флот воркерів"
description: "Оброблення фонових завдань у подах — менеджер процесів, розподілене блокування, планувальник, метрики."
locale: "uk"
canonicalId: "titan/recipes/worker-fleet"
canonicalSha256: "dccf9408940b1294"
---

# Флот воркерів {#worker-fleet}

Використовуйте диспетчеризацію планувальника, лізи Redis і керовані воркери для фонової роботи. Ліз координує часове вікно; він не гарантує одноразового виконання бізнес-ефекту (exactly-once). Зберігайте стан ідемпотентності та завершення у сховищі, яке відповідає за операцію.

## Структура {#shape}

- `titan-scheduler` реєструє та викликає обробники за розкладом cron, інтервалами й таймаутами.
- `titan-lock` може надавати координаційний ліз планувальника для кожного запуску.
- `titan-pm` створює керовані воркери або пули через явні виклики API.
- `titan-metrics` записує явно інструментовану роботу та виконує запити до збереженої історії.

Реєструйте обробники під час кожного запуску. Серіалізований стан планувальника не може відновити довільні замикання функцій. Перезапуск процесу може перервати вже прийняте до виконання завдання.

## Архітектура {#architecture}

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

Додайте провайдери ваших завдань до функціонального модуля або через `SchedulerModule.forFeature([...])`. У прикладі навмисно використано енергозалежну історію метрик: для SQL потрібні явно задані адаптер, з'єднання та схема. Збереження стану планувальника в Redis також потребує явно сконструйованого провайдера й не перетворює обробники на довготривалі надійні робочі процеси (durable workflows).

## Координоване заплановане завдання {#a-scheduled-task-exactly-once}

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

За налаштованих вище `distributed.enabled` і `lockProvider` заплановані запуски конкурують за ключ, сформований на основі завдання та часового вікна. Планувальник утримує цей ліз до завершення TTL, а не звільняє його одразу після швидкого виконання обробника. Звичайний `@WithDistributedLock` звільняє блокування після повернення з методу, тому інший под пізніше може захопити його й виконатися повторно протягом тієї самої години. Жоден із цих підходів не гарантує одноразового виконання (exactly-once): паузи, закінчення TTL, збої побічних ефектів і аварійне завершення переможця все одно вимагають логіки відновлення. Ручний виклик `triggerJob` обходить координацію запланованих запусків.

## Пул воркерів для CPU-інтенсивних завдань {#a-cpu-bound-worker-pool}

Створіть пул один раз і використовуйте його повторно між запитами. Сам пул є сервісним проксі — викликайте публічний метод воркера безпосередньо на ньому:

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

Розміщуйте класи воркерів у модулях, доступних для імпорту, відповідно до [вимог до точок входу PM](../modules/pm.mdx). Хост зупиняє приймання нових завдань і очікує завершення `pm.shutdown()`, доки залежності ще доступні. `ProcessManagerModule` не встановлює такий міст завершення роботи; `handleSignals: true` є окремою явною опцією. Не створюйте новий пул для кожного запиту.

## Нотатки щодо міжмодульної інтеграції {#cross-module-wiring-notes}

| Аспект | Необхідна поведінка |
| --- | --- |
| Координація планувальника | Надайте провайдер блокувань і ввімкніть розподілений режим; самого лише підключення до Redis недостатньо |
| Відновлення обробників | Реєструйте обробники під час кожного запуску; збереження стану не може відновити замикання |
| Бізнес-ефекти | Зберігайте стан ідемпотентності та завершення транзакційно; володіння лізом не є підтвердженням завершення |
| Завершення роботи PM | Хост очікує `shutdown`; обробники сигналів вмикаються окремо (opt-in) |
| Обмеження ресурсів | Перевірте фактичне застосування обмежень обраним spawner; `resources.maxCpu` не реалізує квоту CPU |
| Метрики | Задавайте власні мітки `app` і явну інструментацію; налаштуйте SQL-адаптер для постійного збереження |

## Чекліст для продакшену {#production-checklist}

- Протестуйте шлях запланованого запуску на конкуруючих вузлах, включно зі сценарієм завислого власника лізу.
- Перевірте відновлення після перезапуску та ідемпотентність самої бізнес-операції.
- Повторно реєструйте обробники під час запуску й переконайтеся, що очікувані завдання виявлено.
- Повторно використовуйте пули, зупиняйте приймання завдань, очікуйте завершення роботи PM і лише після цього закривайте спільні з'єднання.
- Перевірте історію метрик на етапах запису, скидання буфера (flush) і запитів; перевірте поведінку в разі помилок або втрати сховища.
- Встановіть обмеження ресурсів на рівні хоста або контейнера там, де потрібна квота операційної системи.

## Дивіться також {#see-also}

- [`titan-scheduler`](../modules/scheduler.mdx) — повний довідник планувальника
- [`titan-lock`](../modules/lock.mdx) — семантика розподіленого блокування
- [`titan-pm`](../modules/pm.mdx) — повний довідник менеджера процесів
- [Стійкість / Повторні спроби](../resilience/retry.md) — поєднуйте з повторними спробами для тимчасових збоїв
