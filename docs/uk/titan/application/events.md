---
sidebar_position: 5
id: "uk/titan/application/events"
slug: "/uk/docs/titan/application/events"
title: "Події застосунку"
description: "Шина подій фреймворку — що спрацьовує, на що підписуватися та що ігнорувати."
locale: "uk"
canonicalId: "titan/application/events"
canonicalSha256: "eef849f0b9763539"
---

# Події застосунку {#application-events}

Ядро генерує типізований набір подій через шину подій `Application`.
Підписуйтеся, коли вам потрібно спостерігати за поведінкою фреймворку
або інструментувати середовище виконання.

## API {#api}

```typescript
import { ApplicationEvent } from '@omnitron-dev/titan';

app.on(ApplicationEvent.Started, (data) => { /* … */ });
app.off(ApplicationEvent.Started, handler);
app.once(ApplicationEvent.Started, (data) => { /* … */ });
app.emit('user.created', { id, email });   // user events too
```

`on` приймає типізоване значення переліку `ApplicationEvent` (або рядок
для власних подій). Обробники отримують `(data, meta?)`, де `meta`
містить метадані події. Значення, які повертають обробники, ігноруються.

## Події, що генеруються фреймворком {#framework-emitted-events}

| Перелік                                   | Рядкове значення         | Корисне навантаження (як генерується ядром)                         |
| ----------------------------------------- | ------------------------ | ------------------------------------------------------------------- |
| `ApplicationEvent.Starting`               | `'starting'`             | _(немає)_                                                           |
| `ApplicationEvent.Started`                | `'started'`              | _(немає)_                                                           |
| `ApplicationEvent.Stopping`               | `'stopping'`             | _(немає)_                                                           |
| `ApplicationEvent.Stopped`                | `'stopped'`              | _(немає)_                                                           |
| `ApplicationEvent.Error`                  | `'error'`                | необроблений `Error` (або `{ error }` від шини)                     |
| `ApplicationEvent.ModuleRegistered`       | `'module:registered'`    | `{ module }`                                                        |
| `ApplicationEvent.ModuleStarted`          | `'module:started'`       | `{ module }`                                                        |
| `ApplicationEvent.ModuleStopped`          | `'module:stopped'`       | `{ module }`                                                        |
| `ApplicationEvent.ConfigChanged`          | `'config:changed'`       | `{ config }` (повна переконфігурація) або `{ key, value }` (`setConfig`) |
| `ApplicationEvent.HealthCheck`            | `'health:check'`         | _(зарезервовано; не генерується самим ядром)_                       |
| `ApplicationEvent.Signal`                 | `'signal'`               | `{ signal }`                                                        |
| `ApplicationEvent.UncaughtException`      | `'uncaughtException'`    | `{ error }` (або `{ error, recovered: true }`)                      |
| `ApplicationEvent.UnhandledRejection`     | `'unhandledRejection'`   | `{ reason, promise }`                                               |
| `ApplicationEvent.StateSave`              | `'state:save'`           | _(немає)_                                                           |
| `ApplicationEvent.ShutdownStart`          | `'shutdown:start'`       | `{ reason, details }`                                               |
| `ApplicationEvent.ShutdownComplete`       | `'shutdown:complete'`    | `{ reason, success }`                                               |
| `ApplicationEvent.ShutdownError`          | `'shutdown:error'`       | `{ reason, error }`                                                 |
| `ApplicationEvent.ShutdownTaskComplete`   | `'shutdown:task:complete'` | `{ task }`                                                        |
| `ApplicationEvent.ShutdownTaskError`      | `'shutdown:task:error'`  | `{ task, error }`                                                   |
| `ApplicationEvent.LifecyclePhaseEvent`    | `'lifecycle:phase'`      | `LifecyclePhaseEvent` (`{ phase, kind, taskName?, error?, … }`)     |
| `ApplicationEvent.ProcessExit`            | `'process:exit'`         | `{ code }`                                                          |
| `ApplicationEvent.Custom`                 | `'custom'`               | залежить від джерела події                                          |

Повний перелік експортується як `ApplicationEvent` з
`@omnitron-dev/titan/application` або через кореневий barrel-файл.

## Типізовані обробники {#typed-handlers}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

Тип даних відповідає тому, що ядро фактично генерує для цієї події;
точна структура полів може змінюватися між мінорними версіями, тому
обробники, які читають вкладені поля, мають бути обачними
(використовуйте опціональне зв'язування).

## Власні події {#custom-events}

Модулі можуть генерувати власні події та підписуватися на них.
Назва події — це довільний рядок; тип корисного навантаження задається
джерелом події.

```typescript
app.emit('user.created', { id, email });

app.on('user.created', (data) => { /* … */ });
```

Використовуйте обережно. Для доменних подій між сервісами надавайте
перевагу модулю [`titan-events`](../modules/events) — він забезпечує
валідацію схем, заплановану доставку та структуровану композицію
обробників. Шина подій застосунку призначена для сигналізації
*рівня фреймворку* та ситуативних легких сповіщень, а не для
бізнес-процесів.

## Типові підписки {#common-subscriptions}

### Час запуску {#boot-timing}

`Started` не передає корисного навантаження — зчитайте `app.uptime`
(мс з моменту запуску) в момент спрацювання:

```typescript
app.on(ApplicationEvent.Started, () => {
  metrics.histogram('app.boot.ms').observe(app.uptime);
});
```

### Сигнали аварійного завершення {#crash-signals}

`Error` передає необроблений `Error` (внутрішньопроцесна шина подій
може обгортати його в `{ error }` — перевіряйте обачно):

```typescript
app.on(ApplicationEvent.Error, (data) => {
  const error = data instanceof Error ? data : (data as { error?: Error }).error;
  oncall.page({ message: 'Titan lifecycle error', error });
});
```

### Аудит змін конфігурації {#config-change-audit}

```typescript
app.on(ApplicationEvent.ConfigChanged, (data) => {
  // `{ config }` on a full reconfigure, `{ key, value }` on setConfig().
  audit.log('config.changed', data);
});
```

### Облік процесу завершення роботи {#shutdown-bookkeeping}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## Гарантії порядку подій {#event-ordering-guarantees}

- Події фреймворку для однієї фази спрацьовують у порядку залежностей
  (так само, як і самі хуки).
- Події, згенеровані зсередини обробника, ставляться в чергу; вони
  виконуються після повернення керування з поточного обробника.
- `emit` **не** очікує на завершення обробників. Для синхронної
  координації використовуйте натомість хуки життєвого циклу.

## Антипатерни {#anti-patterns}

- **Зміна стану застосунку з обробників.** Обробники є спостерігачами.
  Якщо ви запускаєте або зупиняєте провайдери з обробника, імовірно,
  вам потрібен хук життєвого циклу.
- **Тривала асинхронна робота в обробниках.** Обробники не
  очікуються. `async`-обробник, що виконує важку роботу, запуститься,
  але шина подій не затримуватиме наступні події заради нього. Для
  тривалої роботи використовуйте заплановане завдання та запускайте
  його з обробника.
- **Використання користувацьких подій як транспорту.** Шина подій
  застосунку працює в межах одного процесу й не надає гарантій
  доставки. Для міжпроцесних подій використовуйте `titan-events`
  поверх redis або модуль сповіщень.

[Визначення модулів](../modules-system/defining-modules.md) пояснює, де реєструвати провайдери, які генерують та обробляють події.
