---
sidebar_position: 4
id: "ru/titan/recipes/observability-stack"
slug: "/ru/docs/titan/recipes/observability-stack"
title: "Стек наблюдаемости"
description: "Логи, метрики, трассировки, проверки состояния — сбор и отправка через ретранслятор телеметрии."
locale: "ru"
canonicalId: "titan/recipes/observability-stack"
canonicalSha256: "d9fc71f442e472e7"
---

# Стек наблюдаемости {#observability-stack}

Скомпонуйте нужные вашему приложению сигналы: структурированные логи, явные метрики,
контекст трассировки и pull-проверки состояния. Опциональный ретранслятор телеметрии
передаёт предоставленные приложением записи в предоставленный приложением приёмник. Ни один
из этих модулей не устанавливает автоматически внешний бэкенд наблюдаемости.

## Структура {#shape}

| Компонент | Что получает приложение | Что предоставляет приложение |
| --- | --- | --- |
| Логгер | Структурированные логи Pino, процессоры и транспорты | Назначения вывода и любой процессор контекста трассировки |
| Метрики | Реестр, выборки процесса, очередь истории и адаптеры хранилища | Бизнес-/RPC-инструментирование, пользовательские метки `app` и подключение/схема SQL |
| Трассировка | Контекст трассировки и распространение асинхронной области видимости | Запись и экспорт спанов при необходимости |
| Проверки состояния | Результаты индикаторов и опциональный RPC-сервис Netron | HTTP-маршруты проб и любые пользовательские проверки зависимостей |
| Ретранслятор | Ограниченный буфер, опциональный WAL, обработка повторов и подтверждений | Мосты от сигналов, аутентифицированный транспорт и надёжный приёмник |

## Архитектура {#architecture}

```mermaid
flowchart LR
  App[Application] --> Logs[Logger]
  App --> Metrics[MetricsService]
  App --> Context[Trace context]
  App --> Health[HealthService]
  Logs -- configured transport --> Dest[Log destination]
  Metrics -- flush --> History[(Metric storage)]
  History -- querySeries --> Charts[Application charts]
  App -- explicit emit calls --> Relay[Telemetry relay]
  Relay -- configured WAL and transport --> Sink[Application sink]
```

Стрелки, помеченные как настраиваемые или явные (`configured` / `explicit`), требуют
кода приложения. Один лишь контекст трассировки не является экспортируемым спаном
с длительностью; история метрик не заполняется при чтении реестра.

## `AppModule` — сторона производителя {#appmodule--producer-side}

```typescript
import { Module } from '@omnitron-dev/titan';
import { LoggerModule } from '@omnitron-dev/titan/module/logger';
import { TitanMetricsModule } from '@omnitron-dev/titan-metrics';
import { TitanHealthModule } from '@omnitron-dev/titan-health';

@Module({
  imports: [
    LoggerModule.forRoot({ level: 'info', redact: ['password', 'token'] }),
    TitanMetricsModule.forRoot({
      appName: 'my-service',
      collection: { enabled: true, process: true, system: false, interval: 10_000 },
      storage: { type: 'memory', batchSize: 500, flushInterval: 10_000 },
      retention: { maxAge: '24h' },
    }),
    TitanHealthModule.forRoot({
      enableMemoryIndicator: true,
      enableEventLoopIndicator: true,
      timeout: 3_000,
      enableCaching: true,
      cacheTtl: 1_000,
    }),
  ],
})
export class AppModule {}
```

Это запускает локальный сбор метрик процесса при создании провайдера метрик. История
в памяти исчезает при перезапуске. Для сохранения данных предоставьте SQL-адаптер,
подключение и схему, описанные в разделе [хранилище метрик](../modules/metrics.mdx#storage-and-commit-boundaries).
Параметры `collection.rpc` и `collection.custom` не управляют инструментированием во время выполнения.

## Подключение ретранслятора телеметрии {#wiring-the-telemetry-relay}

```typescript
import { TelemetryRelayService } from '@omnitron-dev/titan-telemetry-relay';

const relay = new TelemetryRelayService({
  role: 'producer',
  nodeId: 'service-node-1',
  buffer: { maxBufferSize: 10_000, flushIntervalMs: 5_000, maxBatchSize: 500 },
  wal: { directory: './data/telemetry-wal', maxSizeBytes: 10 * 1024 * 1024, maxSegments: 7 },
});
relay.setTransport(myAuthenticatedTransport); // application implementation
await relay.start();
relay.emitMetric('jobs_completed_total', 1, { queue: 'default' }, 'my-service');
// After stopping all producers:
await relay.stop();
```

Используйте стабильный идентификатор узла и постоянный каталог. Метод `record` сначала
принимает данные в память; запись в WAL происходит при сбросе (flush). Сбои до этой
границы, отбрасывание при переполнении ограниченного буфера и вытеснение сегментов WAL
могут привести к потере записей. Отслеживайте эти состояния с помощью `stats()`. Для ролей
producer/both WAL включён по умолчанию; параметр `wal: false` отключает его. У ретранслятора
нет встроенного транспорта Netron или моста к логгеру/метрикам.

## Под агрегатора {#aggregator-pod}

Реализуйте `TelemetryAggregator.ingest(nodeId, entries)` и `query(filter)`, затем
передайте объект в `relay.setAggregator(...)`. Аутентифицированный обработчик приёма
вызывает `relay.receive(nodeId, entries)`; сам ретранслятор порт не открывает.

Возвращайте количество подтверждённых записей только после выполнения требуемой надёжной
записи. Повторно отправляемые пакеты могут дублировать записи, поэтому выполняйте дедупликацию
по стабильным идентификаторам записей в разрезе каждого аутентифицированного производителя.
Частичное подтверждение сохраняет весь снимок для повторной отправки. В комплекте нет готовых
экспортёров OTLP, Loki, Tempo или Prometheus remote-write; для использования этих протоколов
требуется отдельная реализация приёмника.

## Распространение трассировки в вашем коде {#trace-propagation-in-your-code}

```typescript
import { currentTrace, startSpan, withTrace } from '@omnitron-dev/titan/tracing';

await withTrace(startSpan(), async () => {
  const trace = currentTrace();
  logger.info({ traceId: trace?.traceId, spanId: trace?.spanId }, 'work started');
  await performWork();
});
```

Функция `startSpan` создаёт контекст; `withTrace` ограничивает его область действия
асинхронной задачей. Netron переносит этот контекст через поддерживаемые RPC-вызовы.
Чтение `currentTrace()` в процессоре логгера позволяет согласованно прикреплять
идентификаторы. Это не измеряет длительность спана и не отправляет трассировку во
внешний коллектор.

## Типичный инструментированный сервис {#a-typical-instrumented-service}

Эту обёртку сервис может вызывать вокруг операции, которую необходимо измерить:

```typescript
import type { IMetricsService } from '@omnitron-dev/titan-metrics';

export async function measure<T>(
  metrics: IMetricsService,
  method: string,
  operation: () => Promise<T>,
): Promise<T> {
  const started = performance.now();
  const labels = { app: 'my-service', method };
  try {
    const result = await operation();
    metrics.recordTyped('counter', 'work_completed_total', labels, 1);
    return result;
  } catch (error) {
    metrics.recordTyped('counter', 'work_errors_total', labels, 1);
    throw error;
  } finally {
    metrics.recordTyped('histogram', 'work_duration_seconds', labels,
      (performance.now() - started) / 1000);
  }
}
```

Ограничивайте множество значений `method`. `recordTyped` записывает данные как в реестр,
так и в очередь истории; `await metrics.flush()` делает принятые наблюдения доступными
для запросов к истории. Сохраняемые здесь наблюдения счётчика представляют собой приращения,
тогда как реестр отдаёт их накопительную сумму. Декоратор `@Metrics` работает иначе:
подключайте сервис явно и учитывайте, что вывод идёт только в реестр.

## Заметки по межмодульной интеграции {#cross-module-wiring-notes}

| Аспект | Граница ответственности |
| --- | --- |
| Измерение RPC | Явное инструментирование; `collection.rpc` не устанавливает автоматический обработчик |
| Пробы состояния | `isAlive()` возвращает true при возможности вызова; `isReady()` отклоняет `unhealthy` и принимает `degraded`; HTTP-маршрутизация остаётся в коде приложения |
| Текстовый формат метрик | `getPrometheusText()` — опциональный экспорт реестра, отдельный от истории в SQL |
| Ретранслятор | Приложение само вызывает эмиттеры или предоставляет мост; автоматической подписки на метрики/логи/спаны нет |
| Доставка в SQL и через ретранслятор | Фиксация метрик и подтверждение ретранслятора — разные операции; используйте транзакционный outbox там, где важна их атомарность |

## Чек-лист перед выходом в продакшен {#production-checklist}

- Проверьте прохождение пользовательского наблюдения через обычный путь записи, сброса (flush) и запроса.
- Проверьте показатели потерь и ошибок очереди и подтвердите восстановление после перезапуска для выбранного хранилища.
- Проверьте маршруты проб и политику доступа со стороны реального клиента.
- Останавливайте производителей перед дренированием ретранслятора; оставляйте время для завершения ожидающих записей.
- Протестируйте подтверждение приёмника, повторные попытки и обработку дубликатов во время имитации сбоя.
- Настраивайте скрапер или внешний экспортёр только тогда, когда это действительно требуется для развёртывания.

## Смотрите также {#see-also}

- [Логирование / Обзор](../logging/overview.md) и справочники по отдельным страницам
- [Трассировка](../tracing.md) — полный справочник примитивов трассировки
- [`titan-metrics`](../modules/metrics.mdx) — полный справочник по метрикам
- [`titan-health`](../modules/health.mdx) — полный справочник по проверкам состояния
- [`titan-telemetry-relay`](../modules/telemetry-relay.mdx) — справочник по ретранслятору
- [Лучшие практики / Наблюдаемость](../best-practices/observability.md)
