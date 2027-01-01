---
sidebar_position: 3
id: "uk/titan/application/shutdown"
slug: "/uk/docs/titan/application/shutdown"
title: "Коректне завершення роботи"
description: "Поетапне завершення роботи з гарантією примусового виходу."
locale: "uk"
canonicalId: "titan/application/shutdown"
canonicalSha256: "d0fad211651e770b"
---

# Коректне завершення роботи {#graceful-shutdown}

Продакшн-системи мають коректно завершувати роботу за трьох умов:

1. Оркестратор надсилає `SIGTERM` (розгортання, масштабування вниз, перезапуск).
2. Оператор натиснув Ctrl-C (`SIGINT`).
3. Супервізор процесів сигналізує про перезавантаження (`SIGHUP`).

Titan обробляє всі три сценарії за допомогою поетапного координатора завершення роботи, який гарантує примусовий вихід у межах `gracefulShutdownTimeout`, незалежно від поточної активної роботи.

## Завершення роботи через хуки {#hook-driven-shutdown}

Для більшості провайдерів вам не потрібно реєструвати завдання завершення роботи напряму — реалізуйте `OnDestroy` (`onDestroy()` / `dispose()` / `@PreDestroy`) у провайдерах, а також `onStop(app)` у класах `@Module` (або `app.onStop(...)`) для зупинки на рівні модуля. (Nexus DI викликає `onDestroy()` / `dispose()` у провайдерів `@Injectable()` / `@Service()`, а не `onStop()`, і якщо провайдер визначає одночасно `dispose()` та `onDestroy()`, виконується лише `dispose()`.)

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnDestroy {
  async onDestroy() {
    await this.queue.drain();
    await this.metrics.flush();
  }
}
```

Координатор завершення роботи дочікується завершення вхідної роботи Netron, запускає хуки `app.onStop()` і власні завдання завершення роботи, звільняє екземпляри DI-провайдерів (`onDestroy` / `dispose`) та виконує модульні хуки `onStop` / `onDestroy` у зворотному порядку залежностей, після чого забезпечує фінальну гарантію примусового виходу.

## Ініціювання завершення роботи {#triggering-shutdown}

| Джерело                    | Ефект                                                       |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()`         | Програмне завершення; причина = `ShutdownReason.Manual`     |
| `SIGTERM`                  | Стандартна зупинка оркестратором; причина = `SIGTERM`       |
| `SIGINT`                   | Ctrl-C; причина = `SIGINT`                                  |
| `SIGHUP`                   | Перезавантаження; причина = `SIGHUP`                        |
| Неперехоплений виняток     | причина = `UncaughtException`                               |
| Необроблене відхилення     | причина = `UnhandledRejection`                              |

Причини (з переліку `ShutdownReason`): `Manual`, `SIGTERM`, `SIGINT`, `SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`, `Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## Параметри `app.stop()` {#appstop-options}

`IShutdownOptions` має вигляд `{ timeout?, drainTimeout?, force?, graceful?, signal? }` (`drainTimeout` за замовчуванням бере значення `TITAN_DRAIN_TIMEOUT_MS`, якщо воно задане):

```typescript
await app.stop({
  timeout:      10_000, // override gracefulShutdownTimeout for this call
  drainTimeout: 5_000,  // bound inbound Netron drain wait
  force:        false,  // true → swallow hook/task/module errors, push to Stopped
  graceful:     true,   // false → a module-stop error aborts (unless force)
});
```

Прямий виклик `app.stop()` завжди передає `ShutdownReason.Manual` до обробників завдань завершення роботи та події `ShutdownComplete`. Інші варіанти причин (`SIGTERM`, `Maintenance`, …) надходять через сигнальний або програмний шлях, який викликає внутрішню точку входу `shutdown(reason)`, а не з поля `reason` у `stop()`.

Під час прямого виклику `app.stop({ timeout })` зі скінченним додатним значенням `timeout` і не заданим або `false` параметром `force`, Titan обчислює єдиний монотонний дедлайн (`performance.now() + timeout`) і розподіляє цей залишковий бюджет між усіма етапами коректної зупинки: завершенням вхідної роботи Netron, хуками зупинки у зворотному порядку (обмеженими `Math.min(remaining, hook.timeout)`), користувацькими завданнями завершення роботи, демонтажем екземплярів DI, модульними `onStop` та `onDestroy`, зупинкою транспорту Netron, обробниками очищення та фінальним тактом скидання буфера логера. Синхронне блокування циклу подій, яке вичерпує дедлайн, виявляється одразу після повернення керування; помилки перевищення дедлайну під час звільнення контейнера, демонтажу модулів, зупинки Netron або очищення прокидаються назовні, а не поглинаються, і наступні обробники очищення не запускаються. Передача `force: true` зберігає тайм-аути на рівні окремих кроків за принципом best-effort. Завершення роботи за сигналом і далі використовує `gracefulShutdownTimeout` (за замовчуванням `30_000` мс).

## Завершення поточної роботи Netron {#draining-netron-work}

Перед демонтажем провайдерів вхідний шлюз відхиляє нові виклики, читання/запис властивостей і завдання Netron із помилкою `SHUTTING_DOWN`. Уже прийнята робота залишається в обліку, доки її результат або помилку не буде записано в транспорт. Етап завершення роботи має дедлайн; він не може гарантувати виконання операції, яка триває довше за саме завершення роботи.

Якщо з'єднання зникає раніше, очікувані викликачі отримують `TransportLostError` з ідентифікатором пакета замість очікування тайм-ауту запиту. Втрачена відповідь не дає змоги з'ясувати, чи була зафіксована мутація. Netron не повторює її автоматично. Звіряйте стан за ідентифікатором операції або за станом і виконуйте повторні спроби лише в межах визначеного застосунком контракту ідемпотентності.

Зупинка Netron також скасовує незавершені рукостискання й таймери повторного підключення. Довготривалі потоки та підписки на події належать до свого початкового з'єднання й мають бути відкриті повторно явно; використовуйте надійний журнал або outbox, якщо повідомлення повинні пережити це з'єднання.

## Власні завдання завершення роботи {#custom-shutdown-tasks}

Завдання, які не належать жодному конкретному провайдеру, реєструйте безпосередньо в застосунку:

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

`ShutdownPriority` — це числовий перелік (менше значення = виконується раніше): `First (0)`, `VeryHigh (10)`, `High (20)`, `AboveNormal (30)`, `Normal (50)`, `BelowNormal (70)`, `Low (80)`, `VeryLow (90)`, `Last (100)`.

### Завершення та дедлайни {#completion-and-deadlines}

Обробник завершення роботи, який повернув відхилення, вважається завершеним. Якщо він некритичний, Titan фіксує його збій і продовжує очищення. Натомість обробник, у якого сплив дедлайн, може досі виконувати запис або використовувати залежності. Такий результат є неповним завершенням роботи, навіть коли `critical` має значення false: наступні завдання та етапи звільнення ресурсів не запускаються, а завершення роботи відхиляється з помилкою `LifecycleTimeoutError`. Автономний контролер виходить із ненульовим кодом. Невдалі етапи не генерують подію `phase-finish`.

Уже запущені паралельні завдання очікуються разом у межах бюджету етапу. Послідовні завдання отримують залишковий бюджет етапу напряму (обмежений будь-яким меншим тайм-аутом завдання) з використанням монотонного відліку `performance.now()`; якщо бюджет етапу спливає до початку послідовного завдання, `LifecycleController` генерує подію `phase-timeout` без `taskName` і викидає `LifecycleTimeoutError`, а про синхронне блокування понад ліміт завдання так само повідомляється після завершення. Критичні збої зберігають свої причини; множинні збої агрегуються. Application використовує той самий результат контролера без другого таймера чи висновків із подій телеметрії. Викликачі отримують однаковий контракт завершення незалежно від того, чи використовують вони автономний контролер, чи завдання завершення роботи Application.

Дедлайн не може перервати довільний JavaScript-код або відкликати віддалений запис. Вбудовані хости мають трактувати неповне завершення роботи як збій і уникати повторного використання або звільнення ресурсів, до яких незавершена робота все ще може звертатися. Політика явної примусової зупинки відокремлена від коректного завершення. Не повторюйте бізнес-операцію, яка завершилася за тайм-аутом, без підтвердження від отримувача або контракту ідемпотентності.

## Автономний `LifecycleController` (`@omnitron-dev/titan/lifecycle`) {#standalone-lifecycle-controller}

Скрипти й робочі процеси, які не запускають повноцінний `Application` Titan, можуть використовувати той самий поетапний координатор завершення роботи безпосередньо з `@omnitron-dev/titan/lifecycle` (`LifecycleController`, `LifecycleTimeoutError`, `bucketOf`, `LifecycleControllerOptions`, `LifecyclePhase`, `LifecyclePhaseEvent`):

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

Використовуйте `setExitOverride(fn)` у тестах, щоб `LifecycleController` повідомляв свій код виходу замість того, щоб завершувати процес тест-раннера.

### Керування підготовленою роботою (`PreparedWork`) {#prepared-work-gating}

`@omnitron-dev/titan/lifecycle` також експортує `PreparedWork` та `PreparedOperation` для запуску фонової роботи з побічними ефектами лише після підтвердження готовності покоління обслуговування (використовується хуком процесу `hooks.prepare(app, signal)` в Omnitron з параметром `activation: 'after-ready'`):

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

`PreparedWork.prepare(fn)` передає `AbortSignal` у `fn`, валідує повернутий `PreparedOperation` (`operationId`, `claim`, `activate`, `drain`) та автоматично виконує вичерпання (drain) у разі збою. Викликайте `await work.claim()` перед `await work.activate()`, щоб операцію активувало лише підтверджене покоління обслуговування (повторні RPC-виклики приєднуються до того самого результату), а також викликайте `await work.drain()` перед звільненням провайдерів, щоб підготовлена або активна робота коректно завершилася під час зупинки.

## Гарантія примусового виходу {#the-hard-exit-guarantee}

Координатор запускає сторожовий таймер на все завершення роботи:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Якщо таймер спрацьовує до завершення зупинки, процес завершується із ненульовим кодом. Некоректний обробник не зможе утримувати процес живим нескінченно.

> **Чому це важливо.** Один виклик `await db.disconnect()`, що завис через напівзакрите з'єднання, може заблокувати весь процес. У продакшні це означає, що цикл перезапуску оркестратора зупиняється, розгортання зависає, а черговий інженер отримує тривожне сповіщення. Примусовий вихід однозначно кращий: після примусового виходу систему можна відновити, а після нескінченного зависання — ні.

## Вимкнення автоматичної прив'язки {#disabling-auto-binding}

Якщо ви вбудовуєте Titan у більший процес Node.js (тестове середовище, інший фреймворк, Electron renderer), встановіть `processHandlers: false`, щоб Titan не прив'язував обробники `SIGTERM` / `SIGINT` / `SIGHUP` або фатальних помилок (у такому разі ви самі викликаєте `app.stop()`). Параметр `disableGracefulShutdown: true` діє окремо: він лише пропускає початкове додавання стандартних завдань завершення роботи Titan (`flushLogs` та `StateSave`).

```typescript
const app = await Application.create({
  modules:                 [AppModule],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

## Спостережуваність {#observability}

Координатор завершення роботи надсилає такі події через шину подій Application:

| Подія                                | Корисне навантаження                          |
| ------------------------------------ | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart`     | `{ reason, details }`                         |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                                 |
| `ApplicationEvent.ShutdownTaskError` | `{ task, error }`                             |
| `ApplicationEvent.ShutdownComplete`  | `{ reason, success }`                         |
| `ApplicationEvent.ShutdownError`     | `{ reason, error }`                           |

Таймінги кожного етапу передаються через `ApplicationEvent.LifecyclePhaseEvent` (подію `LifecyclePhaseEvent` із полями `phase`, `kind` і полями часу), куди саме і варто спрямовувати гістограми тривалості. Підписуйтеся на них у продакшні, щоб фіксувати результати завершення роботи:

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

- **Тривала робота поза `onStop`/`onDestroy`.** Усе, що потрібно очистити під час завершення роботи, слід підключати через інтерфейси життєвого циклу, а не запускати через `setTimeout`.
- **Перехоплення помилок у завданнях завершення роботи з подальшим продовженням.** Завдання, яке зазнало збою, має завершитися з помилкою (і дозволити координатору рухатися далі або ескалювати її), а не мовчки поглинати виняток. Координатор уже ізолює збої.
- **Запуск нової асинхронної роботи під час завершення.** Фреймворк не може очікувати на проміси, які ви не повертаєте. Якщо ви плануєте щось через `setTimeout` під час завершення роботи, його буде примусово зупинено під час примусового виходу.
- **Тривалий блокуючий синхронний код.** Координатор може обмежити за тайм-аутом лише асинхронну роботу. 30-секундний синхронний CPU-цикл не буде перервано.
