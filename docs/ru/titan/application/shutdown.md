---
sidebar_position: 3
id: "ru/titan/application/shutdown"
slug: "/ru/docs/titan/application/shutdown"
title: "Плавное завершение работы"
description: "Поэтапное завершение работы с гарантией принудительного выхода."
locale: "ru"
canonicalId: "titan/application/shutdown"
canonicalSha256: "e5834d4900fc2ccc"
---

# Плавное завершение работы {#graceful-shutdown}

Продакшен-системы должны корректно завершать работу при трёх условиях:

1. Оркестратор отправляет `SIGTERM` (развёртывание, масштабирование вниз, перезапуск).
2. Оператор нажал Ctrl-C (`SIGINT`).
3. Супервизор процессов подаёт сигнал перезагрузки (`SIGHUP`).

Titan обрабатывает все три ситуации с помощью координатора поэтапного завершения работы, который гарантирует принудительный выход в пределах `gracefulShutdownTimeout` независимо от выполняемых в данный момент операций.

## Завершение работы через хуки {#hook-driven-shutdown}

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

Координатор завершения работы дренирует входящие задачи Netron, выполняет хуки `app.onStop()` и пользовательские задачи завершения работы, освобождает экземпляры DI-провайдеров (`onDestroy` / `dispose`) и запускает модульные хуки `onStop` / `onDestroy` в обратном порядке зависимостей, после чего обеспечивает финальную гарантию принудительного выхода.

## Инициация завершения работы {#triggering-shutdown}

| Источник                         | Результат                                                |
| -------------------------------- | -------------------------------------------------------- |
| `await app.stop()`               | Программный вызов; причина = `ShutdownReason.Manual`     |
| `SIGTERM`                        | Стандартная остановка оркестратором; причина = `SIGTERM` |
| `SIGINT`                         | Ctrl-C; причина = `SIGINT`                               |
| `SIGHUP`                         | Перезагрузка; причина = `SIGHUP`                         |
| Неперехваченное исключение       | причина = `UncaughtException`                            |
| Необработанное отклонение промиса | причина = `UnhandledRejection`                          |

Причины (из перечисления `ShutdownReason`): `Manual`, `SIGTERM`, `SIGINT`, `SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`, `Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## Параметры `app.stop()` {#appstop-options}

`IShutdownOptions` имеет вид `{ timeout?, drainTimeout?, force?, graceful?, signal? }` (`drainTimeout` по умолчанию равен `TITAN_DRAIN_TIMEOUT_MS`, если эта переменная задана):

```typescript
await app.stop({
  timeout:      10_000, // override gracefulShutdownTimeout for this call
  drainTimeout: 5_000,  // bound inbound Netron drain wait
  force:        false,  // true → swallow hook/task/module errors, push to Stopped
  graceful:     true,   // false → a module-stop error aborts (unless force)
});
```

Прямой вызов `app.stop()` всегда передаёт `ShutdownReason.Manual` обработчикам задач завершения работы и событию `ShutdownComplete`. Остальные варианты причин (`SIGTERM`, `Maintenance`, …) поступают из сигнального или программного пути, вызывающего внутреннюю точку входа `shutdown(reason)`, а не из поля `reason` в `stop()`.

При прямом вызове `app.stop({ timeout })` с конечным положительным значением `timeout` и не заданным либо равным `false` параметром `force` Titan вычисляет единый монотонный дедлайн (`performance.now() + timeout`) и распределяет оставшийся бюджет времени на все этапы плавной остановки: дренирование входящего трафика Netron, хуки остановки в обратном порядке (ограниченные значением `Math.min(remaining, hook.timeout)`), пользовательские задачи завершения работы, освобождение экземпляров DI, модульные `onStop` и `onDestroy`, остановку транспорта Netron, обработчики очистки и финальный цикл сброса буфера логгера. Синхронная блокировка цикла событий, исчерпавшая дедлайн, обнаруживается сразу после возврата управления; ошибки дедлайна при освобождении контейнера, завершении работы модулей, остановке Netron или очистке пробрасываются наружу вместо подавления, а последующие обработчики очистки не запускаются. Передача `force: true` сохраняет пошаговые таймауты по принципу наилучшего усилия. Завершение работы по сигналу продолжает использовать `gracefulShutdownTimeout` (по умолчанию `30_000` мс).

## Дренирование операций Netron {#draining-netron-work}

Перед освобождением провайдеров входной шлюз отклоняет новые вызовы, чтение/запись свойств и задачи Netron с ошибкой `SHUTTING_DOWN`. Уже принятая в работу нагрузка остаётся учтённой до тех пор, пока её результат или ошибка не будут записаны в транспорт. У дренирования есть дедлайн; оно не может гарантировать завершение операции, которая длится дольше времени остановки.

Если соединение разрывается раньше, ожидающие вызывающие стороны получают `TransportLostError` с идентификатором пакета вместо ожидания таймаута запроса. Потерянный ответ не даёт понять, была ли зафиксирована мутация. Netron не повторяет её автоматически. Выполняйте сверку по идентификатору операции или состоянию и повторяйте запрос только в рамках контракта идемпотентности, определённого приложением.

Остановка Netron также отменяет незавершённые рукопожатия и таймеры переподключения. Долгоживущие потоки и подписки на события принадлежат исходному соединению и должны открываться заново явным образом; используйте надёжный журнал или паттерн outbox, если сообщения должны пережить разрыв этого соединения.

## Пользовательские задачи завершения работы {#custom-shutdown-tasks}

Для задач, которые не относятся ни к одному отдельному провайдеру, регистрируйте их напрямую в приложении:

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

`ShutdownPriority` — это числовое перечисление (меньшее значение = запускается раньше): `First (0)`, `VeryHigh (10)`, `High (20)`, `AboveNormal (30)`, `Normal (50)`, `BelowNormal (70)`, `Low (80)`, `VeryLow (90)`, `Last (100)`.

### Завершение и дедлайны {#completion-and-deadlines}

Обработчик завершения работы, завершившийся отклонением промиса, считается завершившим работу. Если он не является критическим, Titan фиксирует сбой и продолжает очистку. Обработчик, чей дедлайн истёк, всё ещё может выполнять запись или использовать зависимости. Такой исход считается незавершённым остановом, даже если `critical` равно false: последующие задачи и этапы освобождения ресурсов не запускаются, а останов отклоняется с ошибкой `LifecycleTimeoutError`. Автономный контроллер завершает процесс с ненулевым кодом. Провалившиеся этапы не генерируют событие `phase-finish`.

Уже запущенные параллельные задачи ожидаются в рамках бюджета этапа. Последовательные задачи получают оставшийся бюджет этапа напрямую (с ограничением более коротким таймаутом самой задачи, если он задан), используя монотонный таймер `performance.now()`; если бюджет этапа истекает до начала последовательной задачи, `LifecycleController` генерирует `phase-timeout` без `taskName` и выбрасывает `LifecycleTimeoutError`, а синхронная блокировка, превысившая лимит задачи, аналогично фиксируется по завершении расчёта. Критические сбои сохраняют свои причины; множественные сбои агрегируются. Application использует тот же результат контроллера без второго таймера и без вывода состояния из событий телеметрии. Вызывающие стороны получают одинаковый контракт завершения независимо от того, используют ли они автономный контроллер или задачи завершения работы Application.

Дедлайн не может прервать произвольный код JavaScript или откатить удалённую запись. Встраивающие хосты должны рассматривать незавершённое завершение работы как сбой и избегать повторного использования или освобождения ресурсов, к которым всё ещё может обращаться незавершённая работа. Явная политика принудительной остановки отделена от плавного завершения. Не повторяйте бизнес-операцию, завершившуюся по таймауту, без подтверждения от получателя или контракта идемпотентности.

## Автономный `LifecycleController` (`@omnitron-dev/titan/lifecycle`) {#standalone-lifecycle-controller}

Скрипты и рабочие процессы, которые не запускают полноценное приложение Titan `Application`, могут использовать тот же координатор поэтапного завершения работы напрямую из `@omnitron-dev/titan/lifecycle` (`LifecycleController`, `LifecycleTimeoutError`, `bucketOf`, `LifecycleControllerOptions`, `LifecyclePhase`, `LifecyclePhaseEvent`):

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

Используйте `setExitOverride(fn)` в тестах, чтобы `LifecycleController` сообщал свой код выхода вместо завершения процесса тест-раннера.

## Гарантия принудительного выхода {#the-hard-exit-guarantee}

Координатор запускает сторожевой таймер на всё время завершения работы:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Если таймер срабатывает раньше завершения остановки, процесс завершается с ненулевым кодом. Некорректно работающий обработчик не сможет бесконечно удерживать процесс запущенным.

> **Почему это важно.** Единственный вызов `await db.disconnect()`, зависший из-за полузакрытого соединения, способен заблокировать весь процесс. В продакшене это приводит к зависанию цикла перезапуска в оркестраторе, остановке развёртывания и срабатыванию алертов у дежурного инженера. Принудительный выход однозначно лучше: после принудительного выхода система способна восстановиться, а после бесконечного зависания — нет.

## Отключение автоматической привязки {#disabling-auto-binding}

Если вы встраиваете Titan в более крупный процесс Node.js (тестовую обвязку, другой фреймворк, рендерер Electron), установите `processHandlers: false`, чтобы Titan не привязывал обработчики `SIGTERM` / `SIGINT` / `SIGHUP` и обработчики фатальных ошибок (вы вызываете `app.stop()` самостоятельно). Параметр `disableGracefulShutdown: true` работает отдельно: он лишь пропускает добавление стандартных задач завершения работы Titan (`flushLogs` и `StateSave`).

```typescript
const app = await Application.create({
  modules:                 [AppModule],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

## Наблюдаемость {#observability}

Координатор завершения работы публикует следующие события через шину событий Application:

| Событие                                 | Полезная нагрузка      |
| --------------------------------------- | ---------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }`  |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`             |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`      |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }`  |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`    |

Поэтапная статистика времени проходит через `ApplicationEvent.LifecyclePhaseEvent` (объект `LifecyclePhaseEvent` с полями `phase`, `kind` и полями времени) — именно здесь следует собирать гистограммы длительности. Подписывайтесь в продакшене, чтобы фиксировать результаты завершения работы:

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

- **Долгоживущая работа вне `onStop`/`onDestroy`.** Всё, что требует очистки при завершении работы, должно подключаться через интерфейсы жизненного цикла, а не запускаться с помощью `setTimeout`.
- **Перехват ошибок в задачах завершения работы с продолжением выполнения.** Упавшая задача должна завершиться ошибкой (позволив координатору перейти дальше или эскалировать сбой), а не молча подавлять её. Координатор уже изолирует сбои.
- **Запуск новой асинхронной работы при завершении.** Фреймворк не сможет дождаться промисов, которые вы не возвращаете. Если вы запустите что-то через `setTimeout` во время остановки, эта задача будет прервана при принудительном выходе.
- **Долгий блокирующий синхронный код.** Координатор умеет применять таймауты только к асинхронной работе. 30-секундный синхронный цикл на CPU прерван не будет.
