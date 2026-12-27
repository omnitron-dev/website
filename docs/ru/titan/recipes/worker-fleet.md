---
sidebar_position: 3
id: "ru/titan/recipes/worker-fleet"
slug: "/ru/docs/titan/recipes/worker-fleet"
title: "Парк воркеров"
description: "Обработка фоновых задач между подами — менеджер процессов, распределённая блокировка, планировщик, метрики."
locale: "ru"
canonicalId: "titan/recipes/worker-fleet"
canonicalSha256: "dccf9408940b1294"
---

# Парк воркеров {#worker-fleet}

Используйте диспетчеризацию планировщика, аренду (leases) в Redis и управляемых воркеров для фоновой работы.
Аренда координирует временное окно; она не гарантирует однократное выполнение бизнес-эффекта.
Сохраняйте признаки идемпотентности и завершения в хранилище, которому принадлежит операция.

## Структура {#shape}

- `titan-scheduler` регистрирует и вызывает обработчики cron, интервалов и таймаутов.
- `titan-lock` может предоставлять координационную аренду для каждого запуска планировщика.
- `titan-pm` создаёт управляемых воркеров или пулы через явные вызовы API.
- `titan-metrics` записывает явно инструментированную работу и запрашивает зафиксированную историю.

Регистрируйте обработчики при каждом запуске. Сериализованное состояние планировщика не может восстановить
произвольные замыкания функций. Перезапуск процесса может прервать принятую к выполнению задачу.

## Архитектура {#architecture}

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

Добавьте ваших поставщиков задач в функциональный модуль или в `SchedulerModule.forFeature([...])`.
В примере намеренно используется энергонезависимая история метрик: для SQL требуются явно
заданные адаптер, подключение и схема. Персистентность планировщика в Redis также требует
явно сконструированного провайдера и не превращает обработчики в надёжные рабочие процессы.

## Координированная запланированная задача {#a-scheduled-task-exactly-once}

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

При настроенных выше `distributed.enabled` и `lockProvider` запланированные запуски
конкурируют за ключ, сформированный из задачи и временного окна. Планировщик удерживает
эту аренду до истечения TTL, а не освобождает её после быстрого обработчика. Обычный
`@WithDistributedLock` снимает блокировку при возврате управления, поэтому другой под может захватить её
и выполниться снова в течение того же часа. Ни один из подходов не даёт гарантии ровно однократного выполнения:
паузы, истечение TTL, сбои побочных эффектов и падение победившего узла всё равно требуют логики восстановления.
Ручной вызов `triggerJob` обходит координацию запланированных запусков.

## Пул воркеров для ресурсоёмких вычислений {#a-cpu-bound-worker-pool}

Создавайте пул один раз и переиспользуйте его между запросами. Сам пул выступает прокси-объектом
сервиса; вызывайте на нём публичный метод воркера:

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

Храните классы воркеров в импортируемых модулях согласно [требованиям к точкам входа
PM](../modules/pm.mdx). Хост прекращает приём задач и ожидает завершения
`pm.shutdown()`, пока зависимости ещё доступны. `ProcessManagerModule`
не устанавливает этот мост завершения работы; `handleSignals: true` включается отдельно.
Не создавайте новый пул для каждого запроса.

## Замечания по связыванию модулей {#cross-module-wiring-notes}

| Аспект | Требуемое поведение |
| --- | --- |
| Координация планировщика | Предоставьте провайдер блокировок и включите распределённый режим; одного подключения к Redis недостаточно |
| Восстановление обработчиков | Регистрируйте вызываемые обработчики при каждом запуске; персистентность не может восстановить замыкания |
| Бизнес-эффекты | Сохраняйте идемпотентность и факт завершения транзакционно; владение арендой не является подтверждением завершения |
| Завершение работы PM | Хост ожидает `shutdown`; обработчики сигналов подключаются опционально |
| Ограничения ресурсов | Проверяйте соблюдение ограничений выбранным механизмом запуска; `resources.maxCpu` не является реализацией квоты CPU |
| Метрики | Передавайте пользовательские метки `app` и используйте явную инструментацию; настройте SQL-адаптер для персистентности |

## Чек-лист для продакшена {#production-checklist}

- Протестируйте сценарий запланированного запуска на конкурирующих узлах, включая зависшего владельца аренды.
- Проверьте восстановление после перезапуска и идемпотентность самой бизнес-операции.
- Повторно регистрируйте обработчики при запуске и убеждайтесь, что ожидаемые задачи обнаружены.
- Переиспользуйте пулы, останавливайте приём задач, дожидайтесь завершения работы PM и затем закрывайте общие подключения.
- Проверьте историю метрик на этапах записи, сброса и запроса; проверьте обработку ошибок и потерь хранилища.
- Задайте ограничения ресурсов на уровне хоста или контейнера там, где требуется квота операционной системы.

## См. также {#see-also}

- [`titan-scheduler`](../modules/scheduler.mdx) — полный справочник по планировщику
- [`titan-lock`](../modules/lock.mdx) — семантика распределённых блокировок
- [`titan-pm`](../modules/pm.mdx) — полный справочник по менеджеру процессов
- [Отказоустойчивость / Повторные попытки](../resilience/retry.md) — используйте вместе с retry при временных сбоях
