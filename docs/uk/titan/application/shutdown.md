---
sidebar_position: 3
id: "uk/titan/application/shutdown"
slug: "/uk/docs/titan/application/shutdown"
title: "Коректне завершення роботи"
description: "Поетапне завершення роботи з гарантіями примусового виходу."
locale: "uk"
canonicalId: "titan/application/shutdown"
canonicalSha256: "e5834d4900fc2ccc"
---

# Коректне завершення роботи {#graceful-shutdown}

Продакшн-системи повинні коректно завершувати роботу за трьох умов:

1. Оркестратор надсилає `SIGTERM` (розгортання, зменшення масштабу, перезапуск).
2. Оператор натиснув Ctrl-C (`SIGINT`).
3. Супервізор процесів сигналізує про перезавантаження (`SIGHUP`).

Titan обробляє всі три сценарії за допомогою координатора поетапного завершення роботи, який гарантує примусовий вихід у межах `gracefulShutdownTimeout`, незалежно від операцій, що ще виконуються.

## Завершення роботи на основі хуків {#hook-driven-shutdown}

Для більшості провайдерів вам не потрібно реєструвати завдання завершення роботи напряму — реалізуйте `OnDestroy` (`onDestroy()` / `dispose()` / `@PreDestroy`) на провайдерах і `onStop(app)` на класах `@Module` (або `app.onStop(...)`) для зупинки на рівні модуля. (Nexus DI викликає `onDestroy()` / `dispose()` на провайдерах `@Injectable()` / `@Service()`, а не `onStop()`, і якщо провайдер визначає одночасно `dispose()` і `onDestroy()`, виконується лише `dispose()`.)

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnDestroy {
  async onDestroy() {
    await this.queue.drain();
    await this.metrics.flush();
  }
}
```

Координатор завершення роботи завершує вхідні операції Netron, запускає хуки `app.onStop()` та користувацькі завдання завершення роботи, вивільняє екземпляри DI-провайдерів (`onDestroy` / `dispose`) і виконує модульні хуки `onStop` / `onDestroy` у зворотному порядку залежностей, після чого забезпечує фінальну гарантію примусового виходу.

## Ініціювання завершення роботи {#triggering-shutdown}

| Джерело                    | Результат                                                   |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()`         | Програмна зупинка; причина = `ShutdownReason.Manual`        |
| `SIGTERM`                  | Стандартна зупинка оркестратором; причина = `SIGTERM`       |
| `SIGINT`                   | Ctrl-C; причина = `SIGINT`                                  |
| `SIGHUP`                   | Перезавантаження; причина = `SIGHUP`                        |
| Неперехоплений виняток     | причина = `UncaughtException`                               |
| Необроблене відхилення     | причина = `UnhandledRejection`                              |

Причини (з переліку `ShutdownReason`): `Manual`, `SIGTERM`, `SIGINT`,
`SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`,
`Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## Параметри `app.stop()` {#appstop-options}

`IShutdownOptions` має вигляд `{ timeout?, drainTimeout?, force?, graceful?, signal? }`
(`drainTimeout` за замовчуванням береться з `TITAN_DRAIN_TIMEOUT_MS`, якщо його задано):

```typescript
await app.stop({
  timeout:      10_000, // override gracefulShutdownTimeout for this call
  drainTimeout: 5_000,  // bound inbound Netron drain wait
  force:        false,  // true → swallow hook/task/module errors, push to Stopped
  graceful:     true,   // false → a module-stop error aborts (unless force)
});
```

Прямий виклик `app.stop()` завжди передає `ShutdownReason.Manual` до обробників завдань завершення роботи та події `ShutdownComplete`. Інші варіанти причини (`SIGTERM`, `Maintenance`, …) надходять із сигнального або програмного шляху, що викликає внутрішню точку входу `shutdown(reason)`, а не з поля `reason` у `stop()`.

Якщо викликати `app.stop({ timeout })` напряму зі скінченним додатним `timeout` і незаданим або `false` значенням `force`, Titan обчислює єдиний монотонний дедлайн (`performance.now() + timeout`) і розподіляє цей залишковий бюджет між усіма етапами коректної зупинки: завершенням вхідних операцій Netron, хуками зупинки у зворотному порядку (обмеженими значенням `Math.min(remaining, hook.timeout)`), користувацькими завданнями завершення роботи, знищенням екземплярів DI, модульними `onStop` та `onDestroy`, зупинкою транспорту Netron, обробниками очищення та фінальним циклом скидання буфера логера. Синхронне блокування циклу подій, яке вичерпує дедлайн, виявляється щойно повертається керування; помилки дедлайну під час вивільнення контейнера, демонтажу модулів, зупинки Netron або очищення прокидаються назовні замість того, щоб бути поглинутими, а наступні обробники очищення не запускаються. Передавання `force: true` зберігає таймаути на рівні окремих кроків за принципом найкращих зусиль. Завершення роботи за сигналом і надалі використовує `gracefulShutdownTimeout` (за замовчуванням `30_000` мс).

## Завершення вхідних операцій Netron {#draining-netron-work}

Перед демонтажем провайдерів вхідний шлюз відхиляє нові виклики, читання/запис властивостей і завдання Netron із помилкою `SHUTTING_DOWN`. Робота, яка вже була прийнята до виконання, залишається в обліку, доки її результат або помилка не буде записана в транспорт. Етап завершення вхідних операцій має дедлайн; він не може гарантувати виконання операції, яка триває довше за процес зупинки.

Якщо з'єднання зникає першим, клієнти, які очікують на відповідь, отримують `TransportLostError` з ідентифікатором пакета замість очікування таймауту запиту. Втрачена відповідь не дає змоги дізнатися, чи зафіксувалася мутація. Netron не повторює її автоматично. Звіряйте стан за ідентифікатором операції або за станом системи та повторюйте виклик лише в межах визначеного застосунком контракту ідемпотентності.

Зупинка Netron також скасовує незавершені рукостискання та таймери повторного підключення. Довготривалі потоки та підписки на події належать своєму початковому з'єднанню і мають бути відкриті заново явно; використовуйте надійний журнал або outbox, коли повідомлення повинні пережити втрату такого з'єднання.

## Користувацькі завдання завершення роботи {#custom-shutdown-tasks}

Для завдань, які не належать жодному окремому провайдеру, реєструйте їх напряму в застосунку:

```typescript
import { ShutdownPriority } from '@omnitron-dev/titan';

app.registerShutdownTask({
  id:       'audit.flush',
  name:     'Flush audit log',
  priority: ShutdownPriority.High,
  timeout:  5_000,
  handler:  async () => {
    await auditClient.flush();
  },
});

// Later, if you no longer want this task:
app.unregisterShutdownTask('audit.flush');
```

`ShutdownPriority` — це числовий перелік (менше значення = виконується раніше):
`First (0)`, `VeryHigh (10)`, `High (20)`, `AboveNormal (30)`,
`Normal (50)`, `BelowNormal (70)`, `Low (80)`, `VeryLow (90)`,
`Last (100)`.

### Завершення та дедлайни {#completion-and-deadlines}

Обробник завершення роботи, проміс якого відхилився, вважається завершеним. Якщо він не критичний, Titan фіксує його збій і продовжує очищення. Обробник, дедлайн якого сплив, усе ще може виконувати запис або використовувати залежності. Такий результат є неповним завершенням роботи, навіть коли `critical` дорівнює `false`: наступні завдання та етапи вивільнення не запускаються, а завершення роботи відхиляється з `LifecycleTimeoutError`. Автономний контролер завершує процес із ненульовим кодом виходу. Етапи, що завершилися збоєм, не генерують подію `phase-finish`.

Уже прийняті паралельні завдання очікуються разом у межах бюджету етапу. Послідовні завдання отримують залишковий бюджет етапу напряму (обмежений будь-яким коротшим таймаутом завдання) з використанням монотонного відліку часу `performance.now()`; якщо бюджет етапу спливає до початку послідовного завдання, `LifecycleController` генерує `phase-timeout` без `taskName` і викидає `LifecycleTimeoutError`, а синхронне блокування поза межами ліміту завдання так само фіксується при завершенні. Критичні збої зберігають свої першопричини; численні збої агрегуються. `Application` використовує той самий результат контролера без другого таймера чи висновків із подій телеметрії. Сторони виклику отримують однаковий контракт завершення незалежно від того, чи використовують вони автономний контролер, чи завдання завершення роботи `Application`.

Дедлайн не може перервати довільний JavaScript-код або відкликати віддалений запис. Вбудовані хости мають трактувати неповне завершення роботи як збій і уникати повторного використання або вивільнення ресурсів, до яких незавершена робота все ще може звертатися. Політика явної примусової зупинки відокремлена від коректного завершення. Не повторюйте бізнес-операцію, для якої сплив таймаут, без підтвердження від отримувача або контракту ідемпотентності.

## Автономний `LifecycleController` (`@omnitron-dev/titan/lifecycle`) {#standalone-lifecycle-controller}

Скрипти та воркер-процеси, які не запускають повний `Application` Titan, можуть використовувати той самий координатор поетапного завершення роботи напряму з `@omnitron-dev/titan/lifecycle`
(`LifecycleController`, `LifecycleTimeoutError`, `bucketOf`, `LifecycleControllerOptions`,
`LifecyclePhase`, `LifecyclePhaseEvent`):

```typescript
import {
  LifecycleController,
  LifecycleTimeoutError,
  bucketOf,
} from '@omnitron-dev/titan/lifecycle';

const lifecycle = new LifecycleController({
  bucketTimeoutMs: 10_000,
  totalTimeoutMs: 30_000,
  onPhaseEvent: (ev) => {
    console.info(ev.phase, ev.kind);
  },
});

const drainPhase = bucketOf(20); // maps numeric priority to its LifecyclePhase bucket
lifecycle.register({
  id: 'drain-worker',
  name: `drain-worker (${drainPhase})`,
  priority: 20,
  handler: async () => {
    // flush buffers and close connections
  },
});

lifecycle.installSignalHandlers();

export async function stopWorker() {
  try {
    await lifecycle.shutdown('manual');
  } catch (err) {
    if (err instanceof LifecycleTimeoutError) throw err;
    throw err;
  }
}
```

Використовуйте `setExitOverride(fn)` у тестах, щоб `LifecycleController` повідомляв свій код виходу замість завершення процесу виконавця тестів.

## Гарантія примусового виходу {#the-hard-exit-guarantee}

Координатор запускає сторожовий таймер для всього процесу завершення роботи:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Якщо таймер спрацьовує до завершення роботи, процес виходить із ненульовим кодом. Проблемний обробник не зможе утримувати процес активним нескінченно довго.

> **Чому це важливо.** Один-єдиний виклик `await db.disconnect()`, що завис через напівзакрите з'єднання, може заблокувати весь процес. У продакшні це означає, що цикл перезапуску оркестратора зупиняється, розгортання зависає, а черговий інженер отримує сповіщення. Примусовий вихід однозначно кращий: примусове завершення можна відновити, а нескінченне зависання — ні.

## Вимкнення автоматичної прив'язки {#disabling-auto-binding}

Якщо ви вбудовуєте Titan у більший процес Node.js (тестове середовище, інший фреймворк, рендерер Electron), установіть `processHandlers: false`, щоб Titan не прив'язував обробники `SIGTERM` / `SIGINT` / `SIGHUP` або критичних помилок (у цьому разі ви викликаєте `app.stop()` самостійно). Параметр `disableGracefulShutdown: true` є окремим: він лише пропускає додавання стандартних завдань завершення роботи Titan (`flushLogs` і `StateSave`).

```typescript
const app = await Application.create({
  modules:                 [AppModule],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

## Спостережуваність {#observability}

Координатор завершення роботи генерує такі події через шину подій `Application`:

| Подія                                   | Корисне навантаження                          |
| --------------------------------------- | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }`                         |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                                    |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`                             |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }`                         |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`                           |

Відомості про тривалість окремих етапів надходять через `ApplicationEvent.LifecyclePhaseEvent` (об'єкт `LifecyclePhaseEvent` із полями `phase`, `kind` і полями часу) — саме туди варто спрямовувати гістограми тривалості. Підпишіться на ці події в продакшні, щоб фіксувати результати завершення роботи:

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

## Антипатерни {#anti-patterns}

- **Довготривала робота поза `onStop`/`onDestroy`.** Усе, що потребує очищення під час завершення роботи, має підключатися через інтерфейси життєвого циклу, а не запускатися через `setTimeout`.
- **Перехоплення помилок у завданнях завершення роботи з подальшим продовженням.** Завдання, яке зазнало збою, має завершитися з помилкою (і дозволити координатору рухатися далі або ескалювати проблему), а не тихо поглинати її. Координатор уже ізолює збої.
- **Запуск нової асинхронної роботи під час завершення.** Фреймворк не може очікувати на проміси, які ви не повертаєте. Якщо ви плануєте щось через `setTimeout` під час завершення роботи, це буде перервано примусовим виходом.
- **Довгий блокувальний синхронний код.** Координатор може обмежити за часом лише асинхронну роботу. Синхронний CPU-цикл тривалістю 30 с не буде перервано.
