---
sidebar_position: 5
id: "ru/titan/application/events"
slug: "/ru/docs/titan/application/events"
title: "События приложения"
description: "Шина событий фреймворка: что генерируется, на что подписываться и что стоит игнорировать."
locale: "ru"
canonicalId: "titan/application/events"
canonicalSha256: "d561ccfb09d44367"
---

# События приложения {#application-events}

Ядро генерирует типизированный набор событий через шину событий `Application`. Подписывайтесь на них, когда вам нужно отслеживать поведение фреймворка или инструментировать среду выполнения.

## API {#api}

```typescript
import { ApplicationEvent } from '@omnitron-dev/titan';

app.on(ApplicationEvent.Started, (data) => { /* … */ });
app.off(ApplicationEvent.Started, handler);
app.once(ApplicationEvent.Started, (data) => { /* … */ });
app.emit(ApplicationEvent.Custom, { type: 'user.created', id, email });
```

Методы `on`, `once` и `off` типизированы значениями перечисления `ApplicationEvent` (тогда как `emit` и `emitAsync` принимают `ApplicationEvent | string`). Обработчики получают `(data, meta?)`, где `meta` содержит метаданные события. Возвращаемые значения обработчиков игнорируются.

## События, генерируемые фреймворком {#framework-emitted-events}

| Перечисление                              | Строковое значение       | Полезная нагрузка (как её генерирует ядро)       |
| --------------------------------- | ------------------------ | ------------------------------------------------ |
| `ApplicationEvent.Starting`       | `'starting'`             | _(нет)_                                          |
| `ApplicationEvent.Started`        | `'started'`              | _(нет)_                                          |
| `ApplicationEvent.Stopping`       | `'stopping'`             | _(нет)_                                          |
| `ApplicationEvent.Stopped`        | `'stopped'`              | _(нет)_                                          |
| `ApplicationEvent.Error`          | `'error'`                | исходный объект `Error` (или `{ error }` от шины) |
| `ApplicationEvent.ModuleRegistered` | `'module:registered'`  | `{ module }`                                     |
| `ApplicationEvent.ModuleStarted`  | `'module:started'`       | `{ module }`                                     |
| `ApplicationEvent.ModuleStopped`  | `'module:stopped'`       | `{ module }`                                     |
| `ApplicationEvent.ConfigChanged`  | `'config:changed'`       | `{ config }` (полная перенастройка) или `{ key, value }` (`setConfig`) |
| `ApplicationEvent.HealthCheck`    | `'health:check'`         | _(зарезервировано; само ядро не генерирует)_     |
| `ApplicationEvent.Signal`         | `'signal'`               | `{ signal }`                                     |
| `ApplicationEvent.UncaughtException` | `'uncaughtException'` | `{ error }` (или `{ error, recovered: true }`)    |
| `ApplicationEvent.UnhandledRejection` | `'unhandledRejection'` | `{ reason, promise }`                          |
| `ApplicationEvent.StateSave`      | `'state:save'`           | _(нет)_                                          |
| `ApplicationEvent.ShutdownStart`  | `'shutdown:start'`       | `{ reason, details }`                            |
| `ApplicationEvent.ShutdownComplete` | `'shutdown:complete'`  | `{ reason, success }`                            |
| `ApplicationEvent.ShutdownError`  | `'shutdown:error'`       | `{ reason, error }`                              |
| `ApplicationEvent.ShutdownTaskComplete` | `'shutdown:task:complete'` | `{ task }`                               |
| `ApplicationEvent.ShutdownTaskError` | `'shutdown:task:error'` | `{ task, error }`                               |
| `ApplicationEvent.LifecyclePhaseEvent` | `'lifecycle:phase'`   | `LifecyclePhaseEvent` (`{ phase, kind, taskName?, error?, … }`) |
| `ApplicationEvent.ProcessExit`    | `'process:exit'`         | `{ code }`                                       |
| `ApplicationEvent.Custom`         | `'custom'`               | зависит от источника события                     |

Полное перечисление экспортируется как `ApplicationEvent` из `@omnitron-dev/titan/application` или через корневую точку входа.

## Типизированные обработчики {#typed-handlers}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

Тип данных соответствует тому, что ядро фактически передаёт для этого события; точная структура полей может меняться между минорными версиями, поэтому обработчикам, которые обращаются к вложенным полям, следует писать защитный код (используйте опциональную цепочку).

## Пользовательские события {#custom-events}

Модули могут отправлять произвольную полезную нагрузку в событии `ApplicationEvent.Custom` (либо при подписке приводить пользовательское строковое имя события к типу `ApplicationEvent`, поскольку `on` / `once` / `off` ограничивают тип параметра до `ApplicationEvent`, тогда как `emit` / `emitAsync` принимают `ApplicationEvent | string`):

```typescript
app.emit(ApplicationEvent.Custom, { type: 'user.created', id, email });
app.on(ApplicationEvent.Custom, (data) => { /* … */ });

// Or with a custom string channel (requires cast on `on` in strict TS):
app.emit('user.created', { id, email });
app.on('user.created' as ApplicationEvent, (data) => { /* … */ });
```

Используйте этот механизм умеренно. Для доменных событий между сервисами отдавайте предпочтение модулю [`titan-events`](../modules/events) — он предоставляет валидацию схем, доставку по расписанию и структурированную композицию обработчиков. Шина событий приложения предназначена для сигнализации *уровня фреймворка* и простых локальных уведомлений, а не для бизнес-процессов.

## Типичные подписки {#common-subscriptions}

### Время запуска {#boot-timing}

Событие `Started` не содержит полезной нагрузки — прочитайте `app.uptime` (время в мс с момента старта) в момент его срабатывания:

```typescript
app.on(ApplicationEvent.Started, () => {
  metrics.recordTyped('histogram', 'app_boot_ms', { app: 'my-api' }, app.uptime);
});
```

### Сигналы об аварийных сбоях {#crash-signals}

Событие `Error` передаёт исходный объект `Error` (внутрипроцессная шина событий может оборачивать его в `{ error }` — используйте защитную проверку):

```typescript
app.on(ApplicationEvent.Error, (data) => {
  const error = data instanceof Error ? data : (data as { error?: Error }).error;
  oncall.page({ message: 'Titan lifecycle error', error });
});
```

### Аудит изменений конфигурации {#config-change-audit}

```typescript
app.on(ApplicationEvent.ConfigChanged, (data) => {
  // `{ config }` on a full reconfigure, `{ key, value }` on setConfig().
  audit.log('config.changed', data);
});
```

### Учёт завершения работы {#shutdown-bookkeeping}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

## Гарантии порядка событий {#event-ordering-guarantees}

- События фреймворка для одной и той же фазы срабатывают в порядке зависимостей (так же, как и сами хуки).
- События, сгенерированные внутри обработчика, ставятся в очередь; они выполняются после завершения текущего обработчика.
- Метод `emit` **не** ожидает завершения обработчиков. Для синхронной координации используйте вместо этого хуки жизненного цикла.

## Антипаттерны {#anti-patterns}

- **Изменение состояния приложения из обработчиков.** Обработчики — это наблюдатели. Если вы запускаете или останавливаете провайдеры внутри обработчика, скорее всего, вам нужен хук жизненного цикла.
- **Длительная асинхронная работа в обработчиках.** Шина не ждёт завершения обработчиков. `async`-обработчик, выполняющий тяжёлую работу, запустится, но шина событий не будет задерживать из-за него последующие события. Для длительных задач используйте задание по расписанию и запускайте его из обработчика.
- **Использование пользовательских событий в качестве транспорта.** Шина событий приложения работает в рамках одного процесса и не даёт гарантий доставки. Для межпроцессного обмена событиями используйте `titan-events` поверх Redis или модуль уведомлений.

В разделе [Определение модулей](../modules-system/defining-modules.md) объясняется, где регистрировать провайдеры, которые генерируют и обрабатывают события.
