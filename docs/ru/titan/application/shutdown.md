---
sidebar_position: 3
id: "ru/titan/application/shutdown"
slug: "/ru/docs/titan/application/shutdown"
title: "Плавное завершение работы"
description: "Поэтапное завершение работы с гарантией принудительного выхода."
locale: "ru"
canonicalId: "titan/application/shutdown"
canonicalSha256: "d0fad211651e770b"
---

# Плавное завершение работы {#graceful-shutdown}

Продакшен-системы должны корректно завершать работу в трёх ситуациях:

1. Оркестратор отправляет `SIGTERM` (развёртывание, уменьшение числа реплик, перезапуск).
2. Оператор нажал Ctrl-C (`SIGINT`).
3. Супервизор процессов подаёт сигнал перезагрузки (`SIGHUP`).

Titan обрабатывает все три сценария с помощью поэтапного координатора завершения работы, который гарантирует принудительный выход в пределах `gracefulShutdownTimeout`, независимо от выполняемых в данный момент операций.

## Завершение работы на основе хуков {#hook-driven-shutdown}

Для большинства провайдеров вам не нужно регистрировать задачи завершения работы напрямую — реализуйте `OnDestroy` (`onDestroy()` / `dispose()` / `@PreDestroy`) у провайдеров и `onStop(app)` у классов `@Module` (или `app.onStop(...)`) для логики остановки на уровне модуля. (Nexus DI вызывает `onDestroy()` / `dispose()` у провайдеров `@Injectable()` / `@Service()`, а не `onStop()`, причём если у провайдера определены и `dispose()`, и `onDestroy()`, выполняется только `dispose()`.)

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnDestroy {
  async onDestroy() {
    await this.queue.drain();
    await this.metrics.flush();
  }
}
```

Координатор завершения работы дренирует входящие задачи Netron, запускает хуки `app.onStop()` и пользовательские задачи завершения работы, освобождает экземпляры провайдеров DI (`onDestroy` / `dispose`) и выполняет хуки модулей `onStop` / `onDestroy` в обратном порядке зависимостей, а затем обеспечивает финальную гарантию принудительного выхода.

## Инициирование завершения работы {#triggering-shutdown}

| Источник                          | Результат                                                   |
| --------------------------------- | ----------------------------------------------------------- |
| `await app.stop()`                | Программный вызов; причина = `ShutdownReason.Manual`        |
| `SIGTERM`                         | Стандартная остановка оркестратором; причина = `SIGTERM`    |
| `SIGINT`                          | Ctrl-C; причина = `SIGINT`                                  |
| `SIGHUP`                          | Перезагрузка; причина = `SIGHUP`                            |
| Неперехваченное исключение        | причина = `UncaughtException`                               |
| Необработанное отклонение промиса | причина = `UnhandledRejection`                              |

Причины (из перечисления `ShutdownReason`): `Manual`, `SIGTERM`, `SIGINT`,
`SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`,
`Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## Параметры `app.stop()` {#appstop-options}

`IShutdownOptions` имеет вид `{ timeout?, drainTimeout?, force?, graceful?, signal? }`
(`drainTimeout` по умолчанию равен `TITAN_DRAIN_TIMEOUT_MS`, если эта переменная задана):

```typescript
await app.stop({
  timeout:      10_000, // override gracefulShutdownTimeout for this call
  drainTimeout: 5_000,  // bound inbound Netron drain wait
  force:        false,  // true → swallow hook/task/module errors, push to Stopped
  graceful:     true,   // false → a module-stop error aborts (unless force)
});
```

Прямой вызов `app.stop()` всегда передаёт `ShutdownReason.Manual` в обработчики задач завершения работы и в событие `ShutdownComplete`. Остальные варианты причин (`SIGTERM`, `Maintenance`, …) приходят из сигнального или программного пути, который вызывает внутреннюю точку входа `shutdown(reason)`, а не из поля `reason` в `stop()`.

При прямом вызове `app.stop({ timeout })` с конечным положительным `timeout` и не заданным либо равным `false` параметром `force` Titan вычисляет единый монотонный дедлайн (`performance.now() + timeout`) и распределяет оставшийся бюджет времени на все этапы плавной остановки: дренирование входящего трафика Netron, хуки остановки в обратном порядке (ограниченные значением `Math.min(remaining, hook.timeout)`), пользовательские задачи завершения работы, освобождение экземпляров DI, вызов `onStop` и `onDestroy` модулей, остановку транспорта Netron, обработчики очистки и финальный цикл сброса буфера логгера. Синхронная блокировка цикла событий, исчерпавшая дедлайн, обнаруживается сразу после возврата управления; ошибки дедлайна во время освобождения контейнера, завершения работы модулей, остановки Netron или очистки пробрасываются наружу вместо подавления, а последующие обработчики очистки не запускаются. Передача `force: true` сохраняет пошаговые таймауты по принципу наилучших усилий (best-effort). Завершение работы по сигналу продолжает использовать `gracefulShutdownTimeout` (по умолчанию `30_000` мс).

## Дренирование задач Netron {#draining-netron-work}

Перед освобождением провайдеров входной шлюз отклоняет новые вызовы, чтение/запись свойств и задачи Netron с кодом `SHUTTING_DOWN`. Уже принятые в обработку задачи продолжают учитываться до тех пор, пока их результат или ошибка не будут записаны в транспорт. У дренирования есть дедлайн; оно не может гарантировать завершение операции, которая длится дольше самого завершения работы.

Если соединение разрывается раньше, ожидающие вызывающие стороны получают `TransportLostError` с идентификатором пакета вместо ожидания таймаута запроса. Потерянный ответ не даёт информации о том, зафиксирована ли мутация. Netron не повторяет её автоматически. Выполняйте сверку по идентификатору операции или состоянию и повторяйте запрос только в рамках контракта идемпотентности, определённого приложением.

Остановка Netron также отменяет незавершённые рукопожатия и таймеры переподключения. Долгоживущие потоки и подписки на события принадлежат своему исходному соединению и должны переоткрываться явно; используйте надёжный журнал или паттерн outbox, если сообщения должны пережить разрыв этого соединения.

## Пользовательские задачи завершения работы {#custom-shutdown-tasks}

Задачи, которые не относятся ни к одному конкретному провайдеру, регистрируются напрямую в приложении:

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

`ShutdownPriority` — это числовое перечисление (меньшее значение = выполняется раньше):
`First (0)`, `VeryHigh (10)`, `High (20)`, `AboveNormal (30)`,
`Normal (50)`, `BelowNormal (70)`, `Low (80)`, `VeryLow (90)`,
`Last (100)`.

### Завершение и дедлайны {#completion-and-deadlines}

Обработчик завершения работы, завершившийся с отклонённым промисом, считается закончившим работу. Если он не является критическим, Titan фиксирует его сбой и продолжает очистку. Обработчик, у которого истёк дедлайн, всё ещё может выполнять запись или использовать зависимости. Такой исход считается незавершённым завершением работы, даже если `critical` равен false: последующие задачи и этапы освобождения ресурсов не запускаются, а процесс завершения работы завершается с ошибкой `LifecycleTimeoutError`. Автономный контроллер завершает процесс с ненулевым кодом выхода. Завершившиеся с ошибкой этапы не генерируют событие `phase-finish`.

Уже запущенные параллельные задачи ожидаются в рамках бюджета этапа. Последовательные задачи получают оставшийся бюджет этапа напрямую (с ограничением по более короткому таймауту конкретной задачи) с использованием монотонного таймера `performance.now()`; если бюджет этапа истекает до начала последовательной задачи, `LifecycleController` генерирует `phase-timeout` без `taskName` и выбрасывает `LifecycleTimeoutError`, а синхронная блокировка, превысившая лимит задачи, аналогично фиксируется при её завершении. Критические сбои сохраняют свои первопричины; множественные сбои агрегируются. `Application` использует тот же результат контроллера, без второго таймера или вывода состояния по событиям телеметрии. Вызывающий код получает один и тот же контракт завершения работы как при использовании автономного контроллера, так и при использовании задач завершения работы `Application`.

Дедлайн не может принудительно прервать произвольный код JavaScript или отменить удалённую запись. Встраивающие хосты должны рассматривать незавершённое завершение работы как сбой и избегать повторного использования или освобождения ресурсов, к которым всё ещё могут обращаться незавершённые операции. Явная политика принудительной остановки отделена от контракта плавного завершения. Не повторяйте бизнес-операцию, завершившуюся по таймауту, без подтверждения от получателя или контракта идемпотентности.

## Автономный `LifecycleController` (`@omnitron-dev/titan/lifecycle`) {#standalone-lifecycle-controller}

Скрипты и рабочие процессы, которые не запускают полноценное приложение Titan `Application`, могут использовать тот же поэтапный координатор завершения работы напрямую из `@omnitron-dev/titan/lifecycle`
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

Используйте `setExitOverride(fn)` в тестах, чтобы `LifecycleController` сообщал свой код выхода вместо завершения процесса запуска тестов.

### Контроль готовности подготовленных задач (`PreparedWork`) {#prepared-work-gating}

`@omnitron-dev/titan/lifecycle` также экспортирует `PreparedWork` и `PreparedOperation` для ограничения запуска фоновых задач с побочными эффектами до подтверждения готовности обслуживающего поколения (используется хуком процесса Omnitron `hooks.prepare(app, signal)` при `activation: 'after-ready'`):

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

`PreparedWork.prepare(fn)` передаёт `AbortSignal` в `fn`, проверяет возвращённый объект `PreparedOperation` (`operationId`, `claim`, `activate`, `drain`) и автоматически выполняет дренирование при сбое. Вызовите `await work.claim()` перед `await work.activate()`, чтобы операцию активировало только подтверждённое обслуживающее поколение (повторные RPC-вызовы присоединяются к тому же результату), и вызовите `await work.drain()` перед освобождением провайдеров, чтобы подготовленные или активные задачи корректно завершились во время остановки.

## Гарантия принудительного выхода {#the-hard-exit-guarantee}

Координатор запускает сторожевой таймер (watchdog) на всё время завершения работы:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Если таймер срабатывает до завершения остановки, процесс завершается с ненулевым кодом выхода. Некорректно работающий обработчик не сможет удерживать процесс активным бесконечно.

> **Почему это важно.** Один зависший вызов `await db.disconnect()` из-за полузакрытого соединения способен заблокировать весь процесс. В продакшене это означает, что цикл перезапуска оркестратора зависает, развёртывание останавливается, а дежурный инженер получает тревожное уведомление. Принудительный выход однозначно лучше: после него процесс можно восстановить перезапуском, а после бесконечного зависания — нет.

## Отключение автоматической привязки {#disabling-auto-binding}

Если вы встраиваете Titan в более крупный процесс Node.js (тестовый стенд, другой фреймворк, рендерер Electron), установите `processHandlers: false`, чтобы Titan не привязывался к `SIGTERM` / `SIGINT` / `SIGHUP` и обработчикам фатальных ошибок (вы будете вызывать `app.stop()` самостоятельно). Параметр `disableGracefulShutdown: true` работает отдельно: он только пропускает регистрацию стандартных задач завершения работы Titan (`flushLogs` и `StateSave`).

```typescript
const app = await Application.create({
  modules:                 [AppModule],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

## Наблюдаемость {#observability}

Координатор завершения работы публикует следующие события через шину событий `Application`:

| Событие                                 | Полезная нагрузка             |
| --------------------------------------- | ----------------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }`         |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                    |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`             |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }`         |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`           |

Замеры длительности по каждому этапу передаются через `ApplicationEvent.LifecyclePhaseEvent`
(объект `LifecyclePhaseEvent` с полями `phase`, `kind` и полями времени), куда следует подключать гистограммы длительности. Подпишитесь в продакшене для фиксации результатов завершения работы:

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

## Антипаттерны {#anti-patterns}

- **Длительная работа вне `onStop`/`onDestroy`.** Всё, что требует очистки при завершении работы, должно подключаться через интерфейсы жизненного цикла, а не запускаться через `setTimeout`.
- **Перехват ошибок в задачах завершения работы с продолжением выполнения.** Упавшая задача должна завершиться ошибкой (позволяя координатору двигаться дальше или эскалировать сбой), а не молча подавлять исключение. Координатор уже изолирует сбои.
- **Запуск новой асинхронной работы при завершении работы.** Фреймворк не сможет дождаться промисов, которые вы не возвращаете. Если вы запустите что-то через `setTimeout` во время завершения работы, оно будет прервано при принудительном выходе.
- **Длительный блокирующий синхронный код.** Координатор может ограничить по таймауту только асинхронную работу. Синхронный цикл CPU длительностью 30 с не будет прерван.
