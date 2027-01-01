---
sidebar_position: 3
id: "uk/titan/application/shutdown"
slug: "/uk/docs/titan/application/shutdown"
title: "Плавне завершення роботи"
description: "Поетапне завершення роботи з гарантіями примусового виходу."
locale: "uk"
canonicalId: "titan/application/shutdown"
canonicalSha256: "a4f7299161014eb5"
---

# Плавне завершення роботи {#graceful-shutdown}

Продакшн-системи повинні коректно завершувати роботу за трьох умов:

1. Оркестратор надсилає `SIGTERM` (розгортання, масштабування вниз, перезапуск).
2. Оператор натиснув Ctrl-C (`SIGINT`).
3. Супервізор процесів сигналізує перезавантаження (`SIGHUP`).

Titan обробляє всі три сценарії за допомогою координатора поетапного завершення роботи, який гарантує примусовий вихід у межах `gracefulShutdownTimeout`, незалежно від операцій, що виконуються в цей момент.

## Завершення роботи на основі хуків {#hook-driven-shutdown}

Для більшості провайдерів вам не потрібно реєструвати задачі завершення роботи напряму — реалізуйте `OnDestroy` (`onDestroy()` / `dispose()` / `@PreDestroy`) у провайдерах та `onStop(app)` у класах `@Module` (або `app.onStop(...)`) для зупинки на рівні модуля. (Nexus DI викликає `onDestroy()` / `dispose()` для провайдерів `@Injectable()` / `@Service()`, а не `onStop()`, і якщо провайдер визначає обидва методи — `dispose()` та `onDestroy()`, виконується лише `dispose()`.)

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnDestroy {
  async onDestroy() {
    await this.queue.drain();
    await this.metrics.flush();
  }
}
```

Координатор завершення роботи виконує дренаж вхідної роботи Netron, запускає хуки `app.onStop()` і користувацькі задачі завершення роботи, звільняє екземпляри DI-провайдерів (`onDestroy` / `dispose`) та виконує модульні хуки `onStop` / `onDestroy` у зворотному порядку залежностей, після чого забезпечує фінальну гарантію примусового виходу.

## Ініціювання завершення роботи {#triggering-shutdown}

| Джерело                        | Ефект                                                                                                               |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| `await app.stop()`             | Програмна зупинка; причина = `ShutdownReason.Manual`                                                                |
| `SIGTERM`                      | Стандартна зупинка оркестратором; причина = `SIGTERM`                                                               |
| `SIGINT`                       | Ctrl-C; причина = `SIGINT`                                                                                          |
| `SIGHUP`                       | Перезавантаження; причина = `ShutdownReason.Reload` в `Application` (автономний `LifecycleController` використовує `'SIGHUP'`) |
| Неперехоплений виняток         | причина = `UncaughtException`                                                                                       |
| Необроблене відхилення промісу | причина = `UnhandledRejection`                                                                                      |

Причини (з переліку `ShutdownReason`): `Manual`, `SIGTERM`, `SIGINT`,
`SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`,
`Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## Параметри `app.stop()` {#appstop-options}

`IShutdownOptions` має вигляд `{ timeout?, drainTimeout?, force?, graceful?, signal? }`
(`drainTimeout` за замовчуванням дорівнює `TITAN_DRAIN_TIMEOUT_MS`, якщо цю змінну встановлено):

```typescript
await app.stop({
  timeout:      10_000, // override gracefulShutdownTimeout for this call
  drainTimeout: 5_000,  // bound inbound Netron drain wait
  force:        false,  // true → swallow hook/task/module errors, push to Stopped
  graceful:     true,   // false → a module-stop error aborts (unless force)
});
```

Прямий виклик `app.stop()` завжди передає `ShutdownReason.Manual` до обробників задач завершення роботи та події `ShutdownComplete`. Інші варіанти причини (`SIGTERM`, `Maintenance`, …) надходять із сигнального або програмного шляху, що викликає внутрішню точку входу `shutdown(reason)`, а не з поля `reason` у `stop()`.

Коли `app.stop({ timeout })` викликається напряму зі скінченним додатним значенням `timeout`, а `force` не задано або дорівнює `false`, Titan обчислює єдиний монотонний дедлайн (`performance.now() + timeout`) і розподіляє цей залишковий бюджет часу між усіма фазами плавної зупинки: дренажем вхідної роботи Netron, хуками зупинки у зворотному порядку (обмеженими значенням `Math.min(remaining, hook.timeout)`), користувацькими задачами завершення роботи, деактивацією екземплярів DI, методами `onStop` і `onDestroy` модулів, зупинкою транспорту Netron, обробниками очищення та фінальним циклом скидання буферів логера. Синхронне блокування циклу подій, яке вичерпує дедлайн, виявляється одразу після повернення керування; помилки перевищення дедлайну під час звільнення контейнера, демонтажу модулів, зупинки Netron або очищення прокидаються назовні замість того, щоб бути поглинутими, а наступні обробники очищення не запускаються. Передача `force: true` зберігає таймаути для кожного кроку за принципом максимальних зусиль (best-effort). Завершення роботи за сигналом продовжує використовувати `gracefulShutdownTimeout` (за замовчуванням `30_000` мс).

## Дренаж роботи Netron {#draining-netron-work}

Перед демонтажем провайдерів вхідний шлюз відхиляє нові виклики, читання/запис властивостей і задачі Netron із кодом `SHUTTING_DOWN`. Вже прийняті в обробку операції залишаються на обліку, доки їхній результат або помилку не буде записано в транспорт. Дренаж має дедлайн; він не може гарантувати завершення операції, яка триває довше за процес завершення роботи.

Якщо з'єднання зникає першим, клієнти, що очікують на відповідь, отримують `TransportLostError` із ідентифікатором пакета замість очікування таймауту запиту. Втрачена відповідь не дає змоги дізнатися, чи було зафіксовано мутацію. Netron не повторює її автоматично. Звіряйте стан за ідентифікатором операції або поточним станом і виконуйте повторні спроби лише в межах визначеного застосунком контракту ідемпотентності.

Зупинка Netron також скасовує незавершені рукостискання (handshakes) і таймери повторного підключення. Довготривалі потоки та підписки на події прив'язані до свого початкового з'єднання і мають відкриватися повторно явно; використовуйте надійний журнал або патерн outbox, якщо повідомлення повинні переживати розрив такого з'єднання.

## Користувацькі задачі завершення роботи {#custom-shutdown-tasks}

Для задач, які не належать жодному окремому провайдеру, реєструйте їх безпосередньо в застосунку:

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

Обробник завершення роботи, який відхилив проміс (rejected), уже завершив виконання. Якщо він не є критичним, Titan фіксує його збій і продовжує очищення. Натомість обробник, дедлайн якого вичерпався, все ще може виконувати запис або використовувати залежності. Такий результат вважається неповним завершенням роботи, навіть коли `critical` має значення `false`: наступні задачі та фази звільнення ресурсів не запускаються, а завершення роботи відхиляється з помилкою `LifecycleTimeoutError`. Автономний контролер завершує процес із ненульовим кодом виходу. Фази, що завершилися з помилкою, не генерують подію `phase-finish`.

Вже прийняті паралельні задачі очікуються (joined) у межах бюджету фази. Послідовні задачі отримують безпосередньо залишок бюджету фази (обмежений будь-яким коротшим таймаутом самої задачі) з використанням монотонного відліку часу `performance.now()`; якщо бюджет фази вичерпується до початку послідовної задачі, `LifecycleController` генерує подію `phase-timeout` без `taskName` і викидає `LifecycleTimeoutError`, а синхронне блокування понад ліміт задачі так само фіксується після завершення виконання. Критичні збої зберігають свої першопричини (`cause`); множинні збої агрегуються. Application використовує той самий результат контролера — без другого таймера чи висновків на основі подій телеметрії. Викликачі отримують однаковий контракт завершення незалежно від того, використовують вони автономний контролер чи задачі завершення роботи Application.

Дедлайн не може примусово перервати довільний JavaScript-код або відкликати віддалений запис. Вбудовані хости повинні трактувати неповне завершення роботи як збій і уникати повторного використання або звільнення ресурсів, до яких усе ще може звертатися незавершена операція. Політика явної примусової зупинки відокремлена від плавного завершення. Не повторюйте бізнес-операцію, яка перевищила таймаут, без підтвердження з боку отримувача або контракту ідемпотентності.

## Автономний `LifecycleController` (`@omnitron-dev/titan/lifecycle`) {#standalone-lifecycle-controller}

Скрипти та воркер-процеси, які не запускають повноцінний `Application` у Titan, можуть використовувати той самий координатор поетапного завершення роботи безпосередньо з `@omnitron-dev/titan/lifecycle`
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

Передайте `exitOverride: (code) => false` у `new LifecycleController({ exitOverride: (code) => false })` в тестах, щоб `LifecycleController` повертав код виходу замість завершення процесу виконавця тестів.

### Керування підготовленою роботою (`PreparedWork`) {#prepared-work-gating}

`@omnitron-dev/titan/lifecycle` також експортує `PreparedWork` і `PreparedOperation` для допуску фонової роботи з побічними ефектами лише після підтвердженої готовності покоління обслуговування (використовується хуком процесу Omnitron `hooks.prepare(app, signal)` з режимом `activation: 'after-ready'`):

```typescript
import { PreparedWork, type PreparedOperation } from '@omnitron-dev/titan/lifecycle';

export async function runPreparedPoller(operationId: string) {
  const work = await PreparedWork.prepare(async (): Promise<PreparedOperation> => ({
    operationId,
    claim:    async () => 'claimed',
    activate: async () => { /* start polling once all workers & probes pass */ },
    drain:    async () => { /* stop accepting work & await active cycle */ },
  }));

  await work.claim();
  await work.activate();
  await work.drain();
}
```

`PreparedWork.prepare(fn)` передає `AbortSignal` у функцію `fn`, валідує повернутий об'єкт `PreparedOperation` (`operationId`, `claim`, `activate`, `drain`) і автоматично виконує дренаж у разі збою. Викликайте `await work.claim()` перед `await work.activate()`, щоб операцію активувало лише підтверджене покоління обслуговування (повторні RPC-виклики приєднуються до того самого результату), та викликайте `await work.drain()` перед звільненням провайдерів, щоб підготовлена або активна робота коректно завершилася під час вимкнення.

## Гарантія примусового виходу {#the-hard-exit-guarantee}

Координатор запускає сторожовий таймер (watchdog) для всього процесу завершення роботи:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Якщо таймер спрацьовує раніше, ніж завершиться зупинка, процес завершується з ненульовим кодом виходу. Некоректний обробник не зможе утримувати процес активним нескінченно довго.

> **Чому це важливо.** Один виклик `await db.disconnect()`, що завис через напівзакрите з'єднання, може заблокувати весь процес. У продакшні це призводить до застрягання циклу перезапуску оркестратора, зависання розгортання та спрацювання тривоги для чергового інженера. Примусовий вихід однозначно кращий: після аварійного завершення процес можна відновити, а після безкінечного зависання — ні.

## Вимкнення автоматичного прив'язування {#disabling-auto-binding}

Якщо ви вбудовуєте Titan у більший процес Node.js (тестовий стенд, інший фреймворк, рендерер Electron), встановіть `processHandlers: false`, щоб Titan не прив'язував обробники `SIGTERM` / `SIGINT` / `SIGHUP` або критичних помилок (у такому разі ви викликаєте `app.stop()` самостійно). Параметр `disableGracefulShutdown: true` працює окремо: він лише пропускає додавання трьох стандартних задач завершення роботи Titan (`flush-logs` із пріоритетом `ShutdownPriority.Last`, `close-connections` із пріоритетом `ShutdownPriority.High` та `save-state` із пріоритетом `ShutdownPriority.VeryHigh`).

```typescript
const app = await Application.create({
  modules:                 [AppModule],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

## Спостережуваність {#observability}

Координатор завершення роботи надсилає такі події через шину подій Application:

| Подія                                   | Корисне навантаження  |
| --------------------------------------- | --------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }` |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`            |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`     |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }` |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`   |

Часові метрики кожної фази надходять через `ApplicationEvent.LifecyclePhaseEvent`
(подія `LifecyclePhaseEvent` із полями `phase`, `kind` і полями часу), де й доречно будувати гістограми тривалості. Підписуйтеся на ці події в продакшні, щоб фіксувати результати завершення роботи:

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

- **Тривала робота поза `onStop`/`onDestroy`.** Усе, що потребує очищення під час завершення роботи, має бути підключене через інтерфейси життєвого циклу, а не запускатися через `setTimeout`.
- **Перехоплення помилок у задачах завершення роботи з подальшим продовженням.** Задача, що зазнала збою, має завершитися помилкою (даючи координатору змогу рухатися далі або ескалювати проблему), а не мовчки поглинати виняток. Координатор уже ізолює збої.
- **Запуск нової асинхронної роботи під час завершення.** Фреймворк не може очікувати проміси, які ви не повертаєте. Якщо ви заплануєте щось через `setTimeout` під час вимкнення, це буде перервано примусовим виходом.
- **Довгий блокувальний синхронний код.** Координатор може обмежити таймаутом лише асинхронну роботу. 30-секундний синхронний CPU-цикл перервано не буде.
