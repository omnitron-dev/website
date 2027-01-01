---
sidebar_position: 3
id: "ru/titan/application/shutdown"
slug: "/ru/docs/titan/application/shutdown"
title: "Корректное завершение работы"
description: "Поэтапное завершение работы с гарантией принудительного выхода."
locale: "ru"
canonicalId: "titan/application/shutdown"
canonicalSha256: "a4f7299161014eb5"
---

# Корректное завершение работы {#graceful-shutdown}

Производственные системы должны корректно завершать работу в трёх ситуациях:

1. Оркестратор отправляет `SIGTERM` (развёртывание, масштабирование вниз, перезапуск).
2. Оператор нажал Ctrl-C (`SIGINT`).
3. Супервизор процессов подаёт сигнал перезагрузки (`SIGHUP`).

Titan обрабатывает все три сценария с помощью поэтапного координатора завершения работы, который
гарантирует принудительный выход в пределах `gracefulShutdownTimeout`, независимо
от незавершённых операций.

## Завершение работы на основе хуков {#hook-driven-shutdown}

Для большинства провайдеров вам не нужно регистрировать задачи завершения работы напрямую —
реализуйте `OnDestroy` (`onDestroy()` / `dispose()` / `@PreDestroy`) у
провайдеров и `onStop(app)` у классов `@Module` (или `app.onStop(...)`) для
остановки на уровне модуля. (Nexus DI вызывает `onDestroy()` / `dispose()` у
провайдеров `@Injectable()` / `@Service()`, а не `onStop()`, и если провайдер
определяет одновременно `dispose()` и `onDestroy()`, выполняется только `dispose()`.)

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnDestroy {
  async onDestroy() {
    await this.queue.drain();
    await this.metrics.flush();
  }
}
```

Координатор завершения работы дренирует входящую работу Netron, запускает хуки `app.onStop()`
и пользовательские задачи завершения работы, освобождает экземпляры DI-провайдеров (`onDestroy` /
`dispose`) и выполняет модульные хуки `onStop` / `onDestroy` в обратном порядке
зависимостей, после чего обеспечивает финальную гарантию принудительного выхода.

## Инициирование завершения работы {#triggering-shutdown}

| Источник                   | Эффект                                                                                                         |
| -------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `await app.stop()`         | Программный вызов; причина = `ShutdownReason.Manual`                                                           |
| `SIGTERM`                  | Стандартная остановка оркестратором; причина = `SIGTERM`                                                       |
| `SIGINT`                   | Ctrl-C; причина = `SIGINT`                                                                                     |
| `SIGHUP`                   | Перезагрузка; причина = `ShutdownReason.Reload` в `Application` (автономный `LifecycleController` использует `'SIGHUP'`) |
| Неперехваченное исключение | причина = `UncaughtException`                                                                                  |
| Необработанное отклонение  | причина = `UnhandledRejection`                                                                                 |

Причины (из перечисления `ShutdownReason`): `Manual`, `SIGTERM`, `SIGINT`,
`SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`,
`Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## Параметры `app.stop()` {#appstop-options}

`IShutdownOptions` имеет вид `{ timeout?, drainTimeout?, force?, graceful?, signal? }`
(значение `drainTimeout` по умолчанию берётся из `TITAN_DRAIN_TIMEOUT_MS`, если оно задано):

```typescript
await app.stop({
  timeout:      10_000, // override gracefulShutdownTimeout for this call
  drainTimeout: 5_000,  // bound inbound Netron drain wait
  force:        false,  // true → swallow hook/task/module errors, push to Stopped
  graceful:     true,   // false → a module-stop error aborts (unless force)
});
```

Прямой вызов `app.stop()` всегда передаёт `ShutdownReason.Manual`
обработчикам задач завершения работы и событию `ShutdownComplete`. Остальные
варианты причин (`SIGTERM`, `Maintenance`, …) поступают из сигнального или программного
пути, который вызывает внутреннюю точку входа `shutdown(reason)`, а не из поля
`reason` в `stop()`.

При прямом вызове `app.stop({ timeout })` с конечным положительным `timeout`,
когда `force` не задан или равен `false`, Titan вычисляет единый монотонный дедлайн
(`performance.now() + timeout`) и распределяет этот оставшийся бюджет между всеми
фазами корректной остановки: дренированием входящих операций Netron, хуками остановки в обратном порядке (ограниченными
`Math.min(remaining, hook.timeout)`), пользовательскими задачами завершения работы, очисткой экземпляров DI,
модульными `onStop` и `onDestroy`, остановкой транспорта Netron, обработчиками очистки и
финальным циклом сброса буфера логгера. Синхронная блокировка цикла событий, исчерпавшая
дедлайн, обнаруживается сразу после возврата управления; ошибки дедлайна при
очистке контейнера, остановке модулей, остановке Netron или выполнении очистки пробрасываются наружу, а не
подавляются, и последующие обработчики очистки не запускаются. Передача `force: true`
сохраняет пошаговые таймауты по принципу best-effort. Завершение работы по сигналу по-прежнему использует
`gracefulShutdownTimeout` (по умолчанию `30_000` мс).

## Дренирование работы Netron {#draining-netron-work}

Перед остановкой провайдеров входной шлюз отклоняет новые вызовы, чтение/запись свойств и задачи Netron с ошибкой `SHUTTING_DOWN`. Уже принятая в работу нагрузка остаётся в счётчике до тех пор, пока её результат или ошибка не будут записаны в транспорт. У дренирования есть дедлайн; оно не может гарантировать завершение операции, время выполнения которой превышает время остановки.

Если соединение разрывается раньше, ожидающие вызывающие стороны получают `TransportLostError` с идентификатором пакета вместо ожидания таймаута запроса. Потерянный ответ не даёт информации о том, была ли зафиксирована мутация. Netron не повторяет её автоматически. Выполняйте сверку по идентификатору операции или состоянию и повторяйте запрос только при наличии контракта идемпотентности на уровне приложения.

Остановка Netron также отменяет незавершённые рукопожатия и таймеры переподключения. Долгоживущие потоки и подписки на события принадлежат исходному соединению и должны открываться заново явно; используйте надёжный журнал или паттерн outbox, если сообщения должны переживать разрыв этого соединения.

## Пользовательские задачи завершения работы {#custom-shutdown-tasks}

Задачи, не относящиеся ни к одному отдельному провайдеру, регистрируйте
непосредственно в приложении:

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

`ShutdownPriority` — это числовое перечисление (меньшее значение выполняется раньше):
`First (0)`, `VeryHigh (10)`, `High (20)`, `AboveNormal (30)`,
`Normal (50)`, `BelowNormal (70)`, `Low (80)`, `VeryLow (90)`,
`Last (100)`.

### Завершение и дедлайны {#completion-and-deadlines}

Обработчик завершения работы, который отклонил промис, считается завершённым. Если он не является критическим, Titan фиксирует
его сбой и продолжает очистку. Обработчик, чей дедлайн истёк, всё ещё может выполнять
запись или использовать зависимости. Такой исход считается неполным завершением работы, даже если
`critical` равен `false`: последующие задачи и фазы освобождения ресурсов не запускаются, а
завершение работы отклоняется с ошибкой `LifecycleTimeoutError`. Автономный контроллер завершает процесс
с ненулевым кодом. Завершившиеся сбоем фазы не генерируют событие `phase-finish`.

Уже запущенные параллельные задачи ожидаются в рамках бюджета фазы. Последовательные
задачи получают оставшийся бюджет фазы напрямую (ограниченный более коротким таймаутом
самой задачи) с использованием монотонного тайминга `performance.now()`; если бюджет фазы истекает
до начала последовательной задачи, `LifecycleController` генерирует `phase-timeout`
без `taskName` и выбрасывает `LifecycleTimeoutError`, а синхронная блокировка,
превысившая лимит задачи, аналогично фиксируется при завершении расчёта. Критические
сбои сохраняют свои первопричины; множественные сбои агрегируются. `Application`
использует тот же результат контроллера, без второго таймера или вывода состояния по
событиям телеметрии. Вызывающий код получает одинаковый контракт завершения независимо от того, использует ли он
автономный контроллер или задачи завершения работы `Application`.

Дедлайн не может прервать произвольный код JavaScript или отозвать удалённую запись.
Встраиваемые хосты должны рассматривать неполное завершение работы как сбой и избегать повторного использования или
освобождения ресурсов, к которым ещё может обращаться незавершённая работа. Явная политика принудительной остановки
отделена от корректного завершения. Не повторяйте бизнес-операцию, завершившуюся по таймауту,
без подтверждения от получателя или контракта идемпотентности.

## Автономный `LifecycleController` (`@omnitron-dev/titan/lifecycle`) {#standalone-lifecycle-controller}

Скрипты и рабочие процессы, которые не запускают полноценное приложение Titan `Application`, могут использовать
тот же поэтапный координатор завершения работы напрямую из `@omnitron-dev/titan/lifecycle`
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

Передайте `exitOverride: (code) => false` в `new LifecycleController({ exitOverride: (code) => false })`
в тестах, чтобы `LifecycleController` возвращал код выхода вместо завершения
процесса тестового раннера.

### Контроль запуска подготовленной работы (`PreparedWork`) {#prepared-work-gating}

`@omnitron-dev/titan/lifecycle` также экспортирует `PreparedWork` и
`PreparedOperation` для шлюзования фоновой работы с побочными эффектами до подтверждения
готовности обслуживающего поколения (используется хуком процесса Omnitron с `activation: 'after-ready'` —
`hooks.prepare(app, signal)`):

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

`PreparedWork.prepare(fn)` передаёт `AbortSignal` в `fn`, проверяет
возвращённый объект `PreparedOperation` (`operationId`, `claim`, `activate`, `drain`) и
автоматически выполняет дренирование при сбое. Вызывайте `await work.claim()` перед
`await work.activate()`, чтобы операцию активировало только подтверждённое обслуживающее поколение
(повторные RPC-вызовы присоединяются к тому же результату), и вызывайте
`await work.drain()` до освобождения провайдеров, чтобы подготовленная или активная работа
корректно завершилась при остановке.

## Гарантия принудительного выхода {#the-hard-exit-guarantee}

Координатор запускает сторожевой таймер на всё время завершения работы:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Если таймер срабатывает до завершения остановки, процесс завершается
с ненулевым кодом. Неисправный обработчик не сможет удерживать процесс
живым бесконечно.

> **Почему это важно.** Единственный зависший `await db.disconnect()`
> из-за полузакрытого соединения может заблокировать весь
> процесс. В продакшене это приводит к зависанию цикла перезапуска
> оркестратора, остановке развёртывания и срочному вызову дежурного инженера. Принудительный выход
> однозначно лучше: после принудительного выхода система восстанавливается, а после бесконечного зависания —
> нет.

## Отключение автоматической привязки {#disabling-auto-binding}

Если вы встраиваете Titan в более крупный процесс Node.js (тестовое окружение,
другой фреймворк, рендерер Electron), установите `processHandlers: false`, чтобы Titan
не привязывал обработчики `SIGTERM` / `SIGINT` / `SIGHUP` и фатальных ошибок (вы вызываете
`app.stop()` самостоятельно). Параметр `disableGracefulShutdown: true` работает отдельно: он лишь пропускает регистрацию трёх
стандартных задач завершения работы Titan (`flush-logs` с приоритетом `ShutdownPriority.Last`,
`close-connections` с приоритетом `ShutdownPriority.High` и `save-state` с приоритетом
`ShutdownPriority.VeryHigh`).

```typescript
const app = await Application.create({
  modules:                 [AppModule],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

## Наблюдаемость {#observability}

Координатор завершения работы публикует следующие события через шину
событий `Application`:

| Событие                                 | Полезная нагрузка      |
| --------------------------------------- | ---------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }`  |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`             |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`      |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }`  |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`    |

Тайминги по каждой фазе передаются через `ApplicationEvent.LifecyclePhaseEvent`
(объект `LifecyclePhaseEvent` с полями `phase`, `kind` и полями времени), куда
следует направлять гистограммы длительности. Подпишитесь в продакшене, чтобы записывать
результаты завершения работы:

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

- **Длительная работа вне `onStop`/`onDestroy`.** Всё, что
  требует очистки при завершении работы, должно подключаться через интерфейсы
  жизненного цикла, а не запускаться с помощью `setTimeout`.
- **Перехват ошибок в задачах завершения работы с последующим продолжением.** Сбойная
  задача должна завершиться с ошибкой (и позволить координатору двигаться дальше или эскалировать сбой),
  а не молча проглатывать исключение. Координатор уже изолирует сбои.
- **Запуск новой асинхронной работы при завершении.** Фреймворк не сможет дождаться
  промисов, которые вы не возвращаете. Если вы вызовете `setTimeout`
  во время завершения работы, задача будет оборвана при принудительном выходе.
- **Длительный блокирующий синхронный код.** Координатор может ограничивать по таймауту только
  асинхронную работу. 30-секундный синхронный цикл на CPU прерван не будет.
