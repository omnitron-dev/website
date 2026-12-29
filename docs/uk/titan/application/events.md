---
sidebar_position: 5
id: "uk/titan/application/events"
slug: "/uk/docs/titan/application/events"
title: "Події застосунку"
description: "Шина подій фреймворку — що спрацьовує, на що підписуватися і що ігнорувати."
locale: "uk"
canonicalId: "titan/application/events"
canonicalSha256: "d561ccfb09d44367"
---

# Події застосунку {#application-events}

Ядро генерує типізований набір подій через шину подій `Application`. Підписуйтеся на них, коли потрібно відстежувати поведінку фреймворку або інструментувати середовище виконання.

## API {#api}

```typescript
import { ApplicationEvent } from '@omnitron-dev/titan';

app.on(ApplicationEvent.Started, (data) => { /* … */ });
app.off(ApplicationEvent.Started, handler);
app.once(ApplicationEvent.Started, (data) => { /* … */ });
app.emit(ApplicationEvent.Custom, { type: 'user.created', id, email });
```

`on`, `once` та `off` типізовані значеннями переліку `ApplicationEvent` (тоді як `emit` та `emitAsync` приймають `ApplicationEvent | string`). Обробники отримують `(data, meta?)`, де `meta` містить метадані події. Значення, що повертаються обробниками, ігноруються.

## Події, що генеруються фреймворком {#framework-emitted-events}

| Перелік | Рядкове значення | Корисне навантаження (як генерує ядро) |
| --- | --- | --- |
| `ApplicationEvent.Starting` | `'starting'` | _(немає)_ |
| `ApplicationEvent.Started` | `'started'` | _(немає)_ |
| `ApplicationEvent.Stopping` | `'stopping'` | _(немає)_ |
| `ApplicationEvent.Stopped` | `'stopped'` | _(немає)_ |
| `ApplicationEvent.Error` | `'error'` | необроблений `Error` (або `{ error }` від шини) |
| `ApplicationEvent.ModuleRegistered` | `'module:registered'` | `{ module }` |
| `ApplicationEvent.ModuleStarted` | `'module:started'` | `{ module }` |
| `ApplicationEvent.ModuleStopped` | `'module:stopped'` | `{ module }` |
| `ApplicationEvent.ConfigChanged` | `'config:changed'` | `{ config }` (повна реконфігурація) або `{ key, value }` (`setConfig`) |
| `ApplicationEvent.HealthCheck` | `'health:check'` | _(зарезервовано; не генерується самим ядром)_ |
| `ApplicationEvent.Signal` | `'signal'` | `{ signal }` |
| `ApplicationEvent.UncaughtException` | `'uncaughtException'` | `{ error }` (або `{ error, recovered: true }`) |
| `ApplicationEvent.UnhandledRejection` | `'unhandledRejection'` | `{ reason, promise }` |
| `ApplicationEvent.StateSave` | `'state:save'` | _(немає)_ |
| `ApplicationEvent.ShutdownStart` | `'shutdown:start'` | `{ reason, details }` |
| `ApplicationEvent.ShutdownComplete` | `'shutdown:complete'` | `{ reason, success }` |
| `ApplicationEvent.ShutdownError` | `'shutdown:error'` | `{ reason, error }` |
| `ApplicationEvent.ShutdownTaskComplete` | `'shutdown:task:complete'` | `{ task }` |
| `ApplicationEvent.ShutdownTaskError` | `'shutdown:task:error'` | `{ task, error }` |
| `ApplicationEvent.LifecyclePhaseEvent` | `'lifecycle:phase'` | `LifecyclePhaseEvent` (`{ phase, kind, taskName?, error?, … }`) |
| `ApplicationEvent.ProcessExit` | `'process:exit'` | `{ code }` |
| `ApplicationEvent.Custom` | `'custom'` | залежить від джерела події |

Повний перелік експортується як `ApplicationEvent` з `@omnitron-dev/titan/application` або через кореневий barrel-файл.

## Типізовані обробники {#typed-handlers}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

Тип даних відповідає тому, що ядро фактично генерує для цієї події; точна структура полів може змінюватися між мінорними версіями, тому обробники, які читають вкладені поля, мають бути захищеними (використовуйте опціональний ланцюжок).

## Користувацькі події {#custom-events}

Модулі можуть генерувати довільні корисні навантаження для `ApplicationEvent.Custom` (або приводити власну рядкову назву події до типу `ApplicationEvent` під час підписки, оскільки `on` / `once` / `off` обмежують тип параметра значенням `ApplicationEvent`, тоді як `emit` / `emitAsync` приймають `ApplicationEvent | string`):

```typescript
app.emit(ApplicationEvent.Custom, { type: 'user.created', id, email });
app.on(ApplicationEvent.Custom, (data) => { /* … */ });

// Or with a custom string channel (requires cast on `on` in strict TS):
app.emit('user.created', { id, email });
app.on('user.created' as ApplicationEvent, (data) => { /* … */ });
```

Використовуйте помірно. Для доменних подій між сервісами надавайте перевагу модулю [`titan-events`](../modules/events) — він забезпечує валідацію схем, відкладену доставку та структуровану композицію обробників. Шина подій застосунку призначена для сигналізації *рівня фреймворку* та ситуативних легковагових сповіщень, а не для бізнес-процесів.

## Типові підписки {#common-subscriptions}

### Час запуску {#boot-timing}

`Started` не містить корисного навантаження — зчитуйте `app.uptime` (мс з моменту старту) у момент її спрацювання:

```typescript
app.on(ApplicationEvent.Started, () => {
  metrics.recordTyped('histogram', 'app_boot_ms', { app: 'my-api' }, app.uptime);
});
```

### Сигнали аварійного завершення {#crash-signals}

`Error` передає необроблений `Error` (внутрішньопроцесна шина подій може обгорнути його в `{ error }` — використовуйте захисну перевірку):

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

### Облік завершення роботи {#shutdown-bookkeeping}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

## Гарантії порядку подій {#event-ordering-guarantees}

- Події фреймворку для однієї фази спрацьовують у порядку залежностей (так само, як і самі хуки).
- Події, згенеровані зсередини обробника, ставляться в чергу; вони виконуються після завершення роботи поточного обробника.
- `emit` **не** очікує на завершення обробників. Для синхронної координації використовуйте хуки життєвого циклу.

## Антипатерни {#anti-patterns}

- **Зміна стану застосунку з обробників.** Обробники є спостерігачами. Якщо вам доводиться запускати або зупиняти провайдери з обробника, імовірно, вам потрібен хук життєвого циклу.
- **Тривала асинхронна робота в обробниках.** На завершення обробників не очікують. Обробник `async`, який виконує важку роботу, запуститься, але шина подій не затримуватиме через нього наступні події. Для тривалих завдань використовуйте заплановану задачу та запускайте її з обробника.
- **Використання користувацьких подій як транспорту.** Шина подій застосунку працює в межах одного процесу та не має гарантій доставки. Для міжпроцесних подій використовуйте `titan-events` через redis або модуль сповіщень.

У розділі [Визначення модулів](../modules-system/defining-modules.md) пояснюється, де реєструвати провайдери, які генерують та обробляють події.
