---
sidebar_position: 4
id: "uk/titan/recipes/observability-stack"
slug: "/uk/docs/titan/recipes/observability-stack"
title: "Стек спостережуваності"
description: "Логи, метрики, трасування, стан справності — збирання та передача через ретранслятор телеметрії."
locale: "uk"
canonicalId: "titan/recipes/observability-stack"
canonicalSha256: "d9fc71f442e472e7"
---

# Стек спостережуваності {#observability-stack}

Збирайте сигнали, які потрібні вашому застосунку: структуровані логи, явні метрики,
контекст трасування та перевірки стану справності на основі pull-моделі. Опційний ретранслятор телеметрії
передає надані застосунком записи до приймача, визначеного застосунком. Жоден із цих
модулів не встановлює автоматично зовнішній бекенд спостережуваності.

## Структура {#shape}

| Компонент | Що отримує застосунок | Що надає застосунок |
| --- | --- | --- |
| Логер | Структуровані логи Pino, процесори та транспорти | Призначення та будь-який процесор контексту трасування |
| Метрики | Реєстр, вибірки процесу, черга історії та адаптери сховища | Інструментація бізнес-логіки/RPC, власні мітки `app` та SQL-з'єднання/схема |
| Трасування | Контекст трасування та поширення в асинхронній області видимості | Запис/експорт спанів за потреби |
| Стан справності | Результати індикаторів та опційний RPC-сервіс Netron | Маршрути HTTP-проб і будь-які власні перевірки залежностей |
| Ретранслятор | Обмежений буфер, опційний WAL, обробка повторних спроб і підтверджень | Мости від сигналів, автентифікований транспорт і надійний приймач |

## Архітектура {#architecture}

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

Стрілки, позначені як налаштовані або явні, вимагають коду застосунку. Сам лише
контекст трасування не є експортованим спаном із тривалістю; історія метрик не заповнюється
під час читання реєстру.

## `AppModule` — сторона продюсера {#appmodule--producer-side}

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

Це запускає локальне збирання даних процесу під час створення провайдера метрик.
Історія в пам'яті зникає після перезапуску. Для збереження даних надайте SQL-адаптер,
з'єднання та схему, описані в розділі [зберігання метрик](../modules/metrics.mdx#storage-and-commit-boundaries).
`collection.rpc` і `collection.custom` не керують інструментацією під час виконання.

## Підключення ретранслятора телеметрії {#wiring-the-telemetry-relay}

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

Використовуйте стабільний ідентифікатор вузла та постійний каталог. `record` спочатку приймає дані
в пам'ять; запис у WAL відбувається під час скидання буфера (flush). Збої до цієї межі, відкидання
через обмеження буфера та витіснення сегментів WAL можуть призвести до втрати записів. Перевіряйте `stats()` для виявлення цих
станів. WAL увімкнено за замовчуванням для ролей producer/both; `wal: false`
вимикає його. Ретранслятор не має вбудованого транспорту Netron або мосту для логера чи метрик.

## Под агрегатора {#aggregator-pod}

Реалізуйте `TelemetryAggregator.ingest(nodeId, entries)` і `query(filter)`, а потім
передайте об'єкт у `relay.setAggregator(...)`. Автентифікований обробник отримання
викликає `relay.receive(nodeId, entries)`; сам ретранслятор не відкриває порт.

Повертайте кількість підтверджених записів лише після виконання необхідного надійного запису. Повторно надіслані
пакети можуть повторювати записи, тому дедуплікуйте стабільні ідентифікатори записів для кожного автентифікованого
продюсера. Часткове підтвердження зберігає весь знімок для повторної спроби. У пакеті
немає готових експортерів OTLP, Loki, Tempo або Prometheus remote-write; використання
цих протоколів потребує окремої реалізації приймача.

## Поширення трасування у вашому коді {#trace-propagation-in-your-code}

```typescript
import { currentTrace, startSpan, withTrace } from '@omnitron-dev/titan/tracing';

await withTrace(startSpan(), async () => {
  const trace = currentTrace();
  logger.info({ traceId: trace?.traceId, spanId: trace?.spanId }, 'work started');
  await performWork();
});
```

`startSpan` створює контекст; `withTrace` прив'язує його до асинхронної роботи. Netron
переносить цей контекст крізь підтримувані RPC-виклики. Зчитування `currentTrace()` у
процесорі логера дає змогу узгоджено додавати ідентифікатори. Це не вимірює тривалість спану
і не надсилає трасування до зовнішнього колектора.

## Типовий інструментований сервіс {#a-typical-instrumented-service}

Цю обгортку сервіс може викликати навколо операції, яку потрібно виміряти:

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

Обмежуйте множину значень `method`. `recordTyped` записує дані як у реєстр, так і в
чергу історії; `await metrics.flush()` робить прийняті спостереження доступними для
запитів до історії. Збережені тут спостереження лічильників є приростами, тоді як
реєстр надає їхню накопичену суму. `@Metrics` — це інший шлях: підключайте
сервіс явно та очікуйте вивід лише в реєстр.

## Примітки щодо міжмодульної інтеграції {#cross-module-wiring-notes}

| Аспект | Межа відповідальності |
| --- | --- |
| Вимірювання RPC | Явна інструментація; `collection.rpc` не встановлює автоматичний обробник |
| Проби стану справності | `isAlive()` повертає true, коли метод можна викликати; `isReady()` відхиляє `unhealthy`, приймає `degraded`; маршрутизація HTTP — це код застосунку |
| Текст метрик | `getPrometheusText()` — це опційний експорт реєстру, окремий від SQL-історії |
| Ретранслятор | Застосунок викликає емітери або надає міст; автоматичної підписки на метрики/логи/спани немає |
| Доставка в SQL і через ретранслятор | Фіксація метрик і підтвердження ретранслятора є окремими операціями; використовуйте транзакційний outbox там, де важлива їхня атомарність |

## Контрольний список для продакшену {#production-checklist}

- Перевірте власне спостереження через звичайний шлях запису, скидання (flush) та запиту.
- Перевірте показники втрат/помилок черги та підтвердьте відновлення після перезапуску для вибраного сховища.
- Перевірте маршрути проб і політику доступу з реального клієнта.
- Зупиніть продюсерів перед спорожненням ретранслятора; дайте час для завершення відкладених записів.
- Протестуйте підтвердження приймача, повторні спроби та обробку дублікатів під час змодельованого збою.
- Налаштовуйте скрапер або зовнішній експортер лише тоді, коли це потрібно для розгортання.

## Дивіться також {#see-also}

- [Логування / Огляд](../logging/overview.md) та довідники окремих сторінок
- [Трасування](../tracing.md) — повний довідник примітивів трасування
- [`titan-metrics`](../modules/metrics.mdx) — повний довідник із метрик
- [`titan-health`](../modules/health.mdx) — повний довідник зі стану справності
- [`titan-telemetry-relay`](../modules/telemetry-relay.mdx) — довідник із ретранслятора
- [Найкращі практики / Спостережуваність](../best-practices/observability.md)
