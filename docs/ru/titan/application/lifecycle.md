---
sidebar_position: 2
id: "ru/titan/application/lifecycle"
slug: "/ru/docs/titan/application/lifecycle"
title: "Жизненный цикл"
description: "OnInit, OnStart, OnStop, OnDestroy — когда срабатывает каждый хук, в каком порядке и что в них размещать."
locale: "ru"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "ef98fa978c99b539"
---

# Жизненный цикл {#lifecycle}

Провайдеры и модули участвуют в жизненном цикле приложения через
отдельные контракты хуков:

- **Провайдеры (`@Injectable()` / `@Service()`)** — Nexus DI вызывает
  `onInit()` / `initialize()` / `@PostConstruct` при инициализации и
  `onDestroy()` / `dispose()` / `@PreDestroy` при завершении работы (если провайдер
  определяет и `dispose()`, и `onDestroy()`, **выполняется только `dispose()`**).
  Nexus DI **не** вызывает `onStart()` или `onStop()` на провайдерах.
- **Модули (`@Module` / `IModule`) и `Application`** — Titan вызывает
  `onRegister(app)`, `onStart(app)` и `onStop(app)` на зарегистрированных классах `@Module`,
  а также колбэки, зарегистрированные через `app.onStart()` и `app.onStop()`.

## Четыре хука {#the-four-hooks}

| Интерфейс / хук | Метод | Владелец | Когда срабатывает |
| ---------------- | ------ | ----- | ---------- |
| `OnInit` | `onInit()` / `initialize()` | Провайдеры (`@Injectable` / `@Service`) | После разрешения провайдера контейнером (жадные синглтоны выполняются во время `Application.create()`); до `onStart` модуля |
| `IModule` (`OnStart`) | `onStart(app)` | Классы `@Module` и `app.onStart()` | Последовательно в порядке зависимостей модулей во время `app.start()` (`onRegister(app)` выполняется во время `app.start()` непосредственно перед `onStart(app)` каждого модуля) |
| `OnDestroy` | `onDestroy()` / `dispose()` | Провайдеры (`@Injectable` / `@Service`) | Во время `app.stop()` **до** `onStop` / `onDestroy` модулей (чтобы провайдеры завершили работу, пока пулы, принадлежащие модулям, остаются открытыми) |
| `IModule` (`OnStop`) | `onStop(app)` | Классы `@Module` и `app.onStop()` | Во время `app.stop()` **после** освобождения провайдеров (`destroyInstances()`), последовательно в **обратном** порядке зависимостей модулей, с последующей остановкой Netron и очисткой |

Диаграмма ниже показывает фазы хуков относительно публичной оси
`ApplicationState` (`created → starting → started → stopping →
stopped`, плюс `failed`). Для жадных провайдеров `onInit` выполняется во время
`Application.create()` (оставшаяся инициализация добирается во время `start()`),
а во время `stop()` Titan выполняет хуки `app.onStop` → задачи завершения работы →
`onDestroy` / `dispose` провайдеров → `onStop` / `onDestroy` модулей → остановку
Netron → очистку:

```mermaid
stateDiagram-v2
  [*] --> Created: Application.create() (eager onInit)
  Created --> Starting: app.start()
  Starting --> Started: module onStart (dep order) + app.onStart
  Started --> Stopping: app.stop() | signal
  Stopping --> Stopped: app.onStop → provider onDestroy → module onStop (reverse)
  Stopped --> [*]
  Starting --> Failed: hook throws
  Started --> Failed: uncaught
  Failed --> [*]
```

```typescript
import type { OnInit, OnStart, OnStop, OnDestroy } from '@omnitron-dev/titan/application';
```

Реализуйте только те хуки, которые вам нужны. Провайдер без хуков — это
совершенно нормально: он создаётся и используется, при этом код жизненного
цикла для него не выполняется.

## Когда какой хук использовать {#when-to-use-which}

- **`onInit` (провайдер)** — работа, которая создаёт состояние, от которого зависят
  *потребители вашего конструктора*. Прогрев кэша, валидация схем, предварительная
  компиляция декодеров. Выполняется до того, как любой зависящий от вас провайдер
  сможет завершить *свой* `onInit`.
- **`onStart` (`@Module` / `app.onStart`)** — работа, открывающая внешние ресурсы
  или запускающая фоновую активность после завершения DI-связывания. Пул подключений
  к базе данных, клиент Redis, регистрация запланированных задач, наблюдатель за
  файлами.
- **`onStop` (`@Module` / `app.onStop`)** — закрытие всего, что было открыто в
  `onStart`. Завершение текущих операций. Отмена таймеров.
- **`onDestroy` / `dispose` (провайдер)** — финальная очистка ресурсов при
  уничтожении контейнера. Сброс буферов, закрытие дескрипторов. **Не запускайте здесь новую работу.**

## Сигнатуры хуков {#hook-signatures}

Провайдеры реализуют `onInit()` / `onDestroy()` (или `@PostConstruct` /
`@PreDestroy`):

```typescript
import { Module, Service } from '@omnitron-dev/titan';
import type { IApplication, OnInit, OnDestroy } from '@omnitron-dev/titan/application';
import type { IModule } from '@omnitron-dev/titan/nexus';

@Service({ name: 'Users', version: '1.0.0' })
export class UsersService implements OnInit, OnDestroy {
  async onInit(): Promise<void> {
    await this.cache.warm();
  }

  async onDestroy(): Promise<void> {
    await this.metricsBuffer.flush();
  }
}

@Module({ providers: [UsersService] })
export class UsersModule implements IModule {
  readonly name = 'UsersModule';

  async onRegister(_app: IApplication): Promise<void> {
    // optional pre-start module registration hook
  }

  async onStart(_app: IApplication): Promise<void> {
    await this.db.connect();
  }

  async onStop(_app: IApplication): Promise<void> {
    await this.db.disconnect();
  }
}
```

Все методы хуков могут быть `async`. Фреймворк ожидает завершения каждого из них.
Хуки провайдеров не принимают аргументов; модульные хуки `onRegister` / `onStart` /
`onStop` получают экземпляр `IApplication`.

## Хуки на основе декораторов {#decorator-marked-hooks}

Эквивалентами `OnInit` и `OnDestroy` на основе декораторов являются
`@PostConstruct` и `@PreDestroy`:

```typescript
import { Service, PostConstruct, PreDestroy } from '@omnitron-dev/titan';

@Service({ name: 'Users' })
export class UsersService {
  @PostConstruct()
  async warm() { /* runs once, after construction */ }

  @PreDestroy()
  async drain() { /* runs once, during destruction */ }
}
```

`@PostConstruct` эквивалентен `OnInit.onInit()`; `@PreDestroy`
эквивалентен `OnDestroy.onDestroy()` (помните: если в провайдере определён
`dispose()`, Nexus DI вызовет `dispose()` вместо `onDestroy()`). Для фаз запуска
и остановки модулей реализуйте `onStart(app)` / `onStop(app)` в вашем классе `@Module`
(или зарегистрируйте `app.onStart()` / `app.onStop()`) — эквивалентов на декораторах
для них нет, а `onStart` / `onStop` на провайдерах `@Injectable()` или `@Service()`
не вызываются Nexus DI.

## Гарантии порядка зависимостей {#dependency-order-guarantees}

Допустим:

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

Порядок жизненного цикла будет следующим:

| Фаза      | Порядок                                                        |
| --------- | -------------------------------------------------------------- |
| `onInit` (провайдеры) | Топологический порядок зависимостей (`A`, затем `B` и `D` после `A`, затем `C` после `B`) |
| `onStart` (модули)    | **Последовательный** топологический порядок модулей (`A`, затем `B`, `D`, `C`) |
| `onDestroy` / `dispose` (провайдеры) | Выполняется **до** `onStop` модулей, чтобы завершающие работу провайдеры всё ещё могли использовать пулы, принадлежащие модулям |
| `onStop` / `onDestroy` (модули) | **Последовательный** обратный топологический порядок модулей (`C`, `D`, `B`, затем `A`) |

**Гарантия.** Метод `onInit` вашего провайдера не будет вызван до тех пор, пока
каждый провайдер, от которого зависит ваш конструктор, не завершит свой `onInit`.
Во время завершения работы DI-провайдеры уничтожаются до того, как модули выполнят
`onStop` в обратном порядке зависимостей, а хуки модулей выполняются последовательно
(и никогда не вступают в гонку с соседними модулями).

## Семантика ошибок {#failure-semantics}

- **Ошибка в `onInit` или `onStart`** — жадный синглтон-провайдер, чей `onInit`
  выбрасывает исключение во время `eagerlyInitialize()` внутри `Application.create()`,
  немедленно отклоняет `Application.create()` (тогда как любые оставшиеся хуки,
  подбираемые `container.initialize()` в конце `start()`, перехватывают и логируют
  ошибки без прерывания запуска). Ошибка в `onStart` модуля или приложения
  прерывает запуск: модули, уже завершившие `onStart`, откатываются через их `onStop`
  в обратном порядке, контейнер уничтожается, приложение переходит в состояние
  `Failed`, а `start()` отклоняется с исходной ошибкой (ошибки модулей оборачиваются
  с указанием имени модуля и фазы, в которой произошёл сбой).
- **Ошибка в `onStop`** — при плавном завершении работы (по умолчанию) ошибки
  `onStop` модуля логируются, и завершение работы продолжается, чтобы сбой одного
  модуля не оставил без освобождения ресурсы, удерживаемые другими модулями. Вызов
  `app.stop({ graceful: false })` (без `force: true`) повторно выбрасывает ошибки
  `onStop` модулей.
- **Ошибка в `onDestroy`** — аналогично плавному `onStop`. Поэтапное завершение
  работы в любом случае ограничено жёстким таймаутом; см.
  [Завершение работы](./shutdown.md).

## Хуки жизненного цикла уровня приложения {#application-level-lifecycle-hooks}

Интерфейс `IApplication` также предоставляет простые методы регистрации
для разовых хуков (не привязанных к провайдеру):

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Они полезны для настройки на уровне приложения, которая не относится ни к одному
конкретному модулю (например, для подключения стороннего SDK).

## Антипаттерны {#anti-patterns}

- **Циклы ожидания (`sleep`) в хуках жизненного цикла.** Если вы пишете
  `while (!this.ready) await sleep(100)`, значит, вы инвертируете зависимость.
  Сделайте то, что обеспечивает готовность, зависимостью этого провайдера —
  фреймворк сам выстроит нужную последовательность.
- **Обращение к состоянию другого провайдера в `onInit`.** Чтение состояния
  другого провайдера во время `onInit` — неопределённое поведение: другой провайдер
  мог ещё не завершить собственный `onInit`. Если необходимо взаимодействовать с
  состоянием других провайдеров, используйте `onStart`.
- **Выброс исключений при временных ошибках, допускающих повтор.** Выброшенная
  ошибка прерывает запуск. Если база данных кратковременно недоступна при старте,
  вам нужно, чтобы `onStart` повторял попытки с отсрочкой (используйте хелпер
  `computeBackoff` из `@omnitron-dev/titan/utils`), а не завершал процесс аварийно.
- **Автономная координация завершения работы.** При запуске воркеров вне `Application`
  используйте напрямую `LifecycleController` из `@omnitron-dev/titan/lifecycle` — см.
  [Плавное завершение работы](./shutdown.md#standalone-lifecycle-controller).
- **Забытый `onStop`.** Всё, что вы открыли в `onStart`, должно быть закрыто в
  `onStop`. Фреймворк не может освободить за вас файловые дескрипторы, сокеты или
  дескрипторы таймеров.
