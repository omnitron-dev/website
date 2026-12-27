---
sidebar_position: 5
id: "ru/titan/application/events"
slug: "/ru/docs/titan/application/events"
title: "События приложения"
description: "Шина событий фреймворка: какие события возникают, на что подписываться и что игнорировать."
locale: "ru"
canonicalId: "titan/application/events"
canonicalSha256: "eef849f0b9763539"
---

# События приложения {#application-events}

Ядро генерирует типизированный набор событий через шину событий `Application`. Подписывайтесь на них, когда вам нужно отслеживать поведение фреймворка или инструментировать среду выполнения.

## API {#api}

```typescript
import { ApplicationEvent } from '@omnitron-dev/titan';

app.on(ApplicationEvent.Started, (data) => { /* … */ });
app.off(ApplicationEvent.Started, handler);
app.once(ApplicationEvent.Started, (data) => { /* … */ });
app.emit('user.created', { id, email });   // user events too
```

`on` принимает типизированное значение перечисления `ApplicationEvent` (или строку для пользовательских событий). Обработчики получают `(data, meta?)`, где `meta` содержит метаданные события. Возвращаемые обработчиками значения игнорируются.

## События, генерируемые фреймворком {#framework-emitted-events}

| Перечисление                              | Строковое значение         | Полезная нагрузка (передаваемая ядром)                           |
| ----------------------------------------- | -------------------------- | ---------------------------------------------------------------- |
| `ApplicationEvent.Starting`               | `'starting'`               | _(нет)_                                                          |
| `ApplicationEvent.Started`                | `'started'`                | _(нет)_                                                          |
| `ApplicationEvent.Stopping`               | `'stopping'`               | _(нет)_                                                          |
| `ApplicationEvent.Stopped`                | `'stopped'`                | _(нет)_                                                          |
| `ApplicationEvent.Error`                  | `'error'`                  | необработанная ошибка `Error` (или `{ error }` от шины)          |
| `ApplicationEvent.ModuleRegistered`       | `'module:registered'`      | `{ module }`                                                     |
| `ApplicationEvent.ModuleStarted`          | `'module:started'`         | `{ module }`                                                     |
| `ApplicationEvent.ModuleStopped`          | `'module:stopped'`         | `{ module }`                                                     |
| `ApplicationEvent.ConfigChanged`          | `'config:changed'`         | `{ config }` (полная перенастройка) или `{ key, value }` (`setConfig`) |
| `ApplicationEvent.HealthCheck`            | `'health:check'`           | _(зарезервировано; не генерируется самим ядром)_                 |
| `ApplicationEvent.Signal`                 | `'signal'`                 | `{ signal }`                                                     |
| `ApplicationEvent.UncaughtException`      | `'uncaughtException'`      | `{ error }` (или `{ error, recovered: true }`)                   |
| `ApplicationEvent.UnhandledRejection`     | `'unhandledRejection'`     | `{ reason, promise }`                                            |
| `ApplicationEvent.StateSave`              | `'state:save'`             | _(нет)_                                                          |
| `ApplicationEvent.ShutdownStart`          | `'shutdown:start'`         | `{ reason, details }`                                            |
| `ApplicationEvent.ShutdownComplete`       | `'shutdown:complete'`      | `{ reason, success }`                                            |
| `ApplicationEvent.ShutdownError`          | `'shutdown:error'`         | `{ reason, error }`                                              |
| `ApplicationEvent.ShutdownTaskComplete`   | `'shutdown:task:complete'` | `{ task }`                                                       |
| `ApplicationEvent.ShutdownTaskError`      | `'shutdown:task:error'`    | `{ task, error }`                                                |
| `ApplicationEvent.LifecyclePhaseEvent`    | `'lifecycle:phase'`        | `LifecyclePhaseEvent` (`{ phase, kind, taskName?, error?, … }`)  |
| `ApplicationEvent.ProcessExit`            | `'process:exit'`           | `{ code }`                                                       |
| `ApplicationEvent.Custom`                 | `'custom'`                 | зависит от источника события                                     |

Полное перечисление экспортируется как `ApplicationEvent` из `@omnitron-dev/titan/application` или через корневой реэкспорт.

## Типизированные обработчики {#typed-handlers}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

Тип данных соответствует тому, что ядро фактически передаёт для этого события; точная структура полей может меняться между минорными версиями, поэтому обработчики, читающие вложенные поля, должны быть защищены (используйте опциональную цепочку).

## Пользовательские события {#custom-events}

Модули могут генерировать собственные события и подписываться на них. Имя события задаётся произвольной строкой; тип полезной нагрузки определяется отправителем.

```typescript
app.emit('user.created', { id, email });

app.on('user.created', (data) => { /* … */ });
```

Используйте их умеренно. Для доменных событий между сервисами предпочтительнее использовать модуль [`titan-events`](../modules/events) — он предоставляет валидацию схем, доставку по расписанию и структурированную композицию обработчиков. Шина событий приложения предназначена для сигнализации *на уровне фреймворка* и простых локальных уведомлений, а не для бизнес-процессов.

## Распространённые подписки {#common-subscriptions}

### Время запуска {#boot-timing}

`Started` не передаёт полезной нагрузки — прочитайте `app.uptime` (миллисекунды с момента запуска) в момент срабатывания события:

```typescript
app.on(ApplicationEvent.Started, () => {
  metrics.histogram('app.boot.ms').observe(app.uptime);
});
```

### Сигналы о сбоях {#crash-signals}

`Error` передаёт необработанный объект `Error` (внутрипроцессная шина событий может обернуть его в `{ error }` — предусматривайте оба варианта):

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

### Учёт этапов завершения работы {#shutdown-bookkeeping}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## Гарантии порядка событий {#event-ordering-guarantees}

- События фреймворка для одной и той же фазы срабатывают в порядке зависимостей (так же, как и сами хуки).
- События, сгенерированные внутри обработчика, ставятся в очередь; они выполняются после завершения работы текущего обработчика.
- `emit` **не** ожидает завершения обработчиков. Для синхронной координации используйте вместо этого хуки жизненного цикла.

## Антипаттерны {#anti-patterns}

- **Изменение состояния приложения из обработчиков.** Обработчики являются наблюдателями. Если вам приходится запускать или останавливать провайдеры из обработчика, скорее всего, вам нужен хук жизненного цикла.
- **Длительные асинхронные операции в обработчиках.** Ожидание выполнения обработчиков не производится. Асинхронный (`async`) обработчик с тяжёлой задачей запустится, но шина событий не будет задерживать последующие события ради него. Для длительной работы используйте задачу по расписанию и запускайте её из обработчика.
- **Использование пользовательских событий в качестве транспорта.** Шина событий приложения работает внутри одного процесса и не даёт гарантий доставки. Для межпроцессного обмена событиями используйте `titan-events` поверх Redis или модуль уведомлений.

[Определение модулей](../modules-system/defining-modules.md) объясняет, где регистрировать провайдеры, которые генерируют и обрабатывают события.
