---
sidebar_position: 2
id: "ru/titan/application/lifecycle"
slug: "/ru/docs/titan/application/lifecycle"
title: "Жизненный цикл"
description: "OnInit, OnStart, OnStop, OnDestroy — когда вызывается каждый хук, в каком порядке и что в нём размещать."
locale: "ru"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "fec13d8a70aa1a8c"
---

# Жизненный цикл {#lifecycle}

Провайдеры и модули участвуют в жизненном цикле приложения через раздельные контракты хуков:

- **Провайдеры (`@Injectable()` / `@Service()`)** — Nexus DI вызывает `onInit()` / `initialize()` / `@PostConstruct` при инициализации и `onDestroy()` / `dispose()` / `@PreDestroy` при завершении работы (если провайдер определяет и `dispose()`, и `onDestroy()`, **выполняется только `dispose()`**). Nexus DI **не** вызывает `onStart()` или `onStop()` у провайдеров.
- **Модули (`@Module` / `IModule`) и `Application`** — Titan вызывает `onRegister(app)`, `onStart(app)` и `onStop(app)` у зарегистрированных классов `@Module`, а также обратные вызовы, зарегистрированные через `app.onStart()` и `app.onStop()`.

## Четыре хука {#the-four-hooks}

| Интерфейс / Хук | Метод | Владелец | Когда вызывается |
| ---------------- | ------ | ----- | ---------- |
| `OnInit` | `onInit()` / `initialize()` | Провайдеры (`@Injectable` / `@Service`) | После разрешения провайдера контейнером (eager-синглтоны выполняются во время `Application.create()`); до `onStart` модулей |
| `IModule` (`OnStart`) | `onStart(app)` | Классы `@Module` и `app.onStart()` | Последовательно в порядке зависимостей модулей во время `app.start()` (`onRegister(app)` выполняется раньше, на этапе регистрации) |
| `OnDestroy` | `onDestroy()` / `dispose()` | Провайдеры (`@Injectable` / `@Service`) | Во время `app.stop()` **до** `onStop` / `onDestroy` модулей (чтобы провайдеры успели завершить текущие операции, пока пулы, принадлежащие модулям, ещё открыты) |
| `IModule` (`OnStop`) | `onStop(app)` | Классы `@Module` и `app.onStop()` | Во время `app.stop()` **после** уничтожения провайдеров (`destroyInstances()`), последовательно в **обратном** порядке зависимостей модулей, после чего выполняются остановка Netron и очистка |

На диаграмме ниже показаны фазы хуков относительно публичной шкалы `ApplicationState` (`created → starting → started → stopping → stopped`, а также `failed`). Инициализация eager-провайдеров `onInit` выполняется во время `Application.create()` (оставшаяся инициализация добирается во время `start()`), а во время `stop()` Titan запускает хуки `app.onStop` → задачи завершения работы → `onDestroy` / `dispose` провайдеров → `onStop` / `onDestroy` модулей → остановку Netron → очистку:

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

Реализуйте только те хуки, которые вам нужны. Провайдер без хуков — это нормально: он создаётся и используется без выполнения какого-либо кода жизненного цикла.

## Когда какой использовать {#when-to-use-which}

- **`onInit` (провайдер)** — работа, создающая состояние, от которого зависят *потребители вашего конструктора*. Прогрев кеша, валидация схем, предварительная компиляция декодеров. Выполняется до того, как любой зависящий от вас провайдер сможет завершить *свой* `onInit`.
- **`onStart` (`@Module` / `app.onStart`)** — работа, открывающая внешние ресурсы или запускающая фоновую активность после завершения связывания DI. Пул подключений к базе данных, клиент Redis, регистрация запланированных задач, наблюдатель за файлами.
- **`onStop` (`@Module` / `app.onStop`)** — закрытие всего, что было открыто в `onStart`. Завершение выполняющихся задач. Отмена таймеров.
- **`onDestroy` / `dispose` (провайдер)** — финальная очистка ресурсов при уничтожении контейнера. Сброс буферов, закрытие дескрипторов. **Не запускайте здесь новую работу.**

## Сигнатуры хуков {#hook-signatures}

Провайдеры реализуют `onInit()` / `onDestroy()` (или `@PostConstruct` / `@PreDestroy`):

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

Все методы хуков могут быть `async`. Фреймворк ожидает завершения каждого из них. Хуки провайдеров не принимают аргументов; хуки модулей `onRegister` / `onStart` / `onStop` получают экземпляр `IApplication`.

## Хуки, отмеченные декораторами {#decorator-marked-hooks}

Эквивалентами интерфейсов `OnInit` и `OnDestroy` в виде декораторов являются `@PostConstruct` и `@PreDestroy`:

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

`@PostConstruct` эквивалентен `OnInit.onInit()`; `@PreDestroy` эквивалентен `OnDestroy.onDestroy()` (помните: если провайдер определяет `dispose()`, Nexus DI вызывает `dispose()` вместо `onDestroy()`). Для фаз запуска и остановки модулей реализуйте `onStart(app)` / `onStop(app)` в классе `@Module` (или зарегистрируйте `app.onStart()` / `app.onStop()`) — для них нет эквивалентов в виде декораторов, а методы `onStart` / `onStop` на провайдерах `@Injectable()` или `@Service()` не вызываются Nexus DI.

## Гарантии порядка зависимостей {#dependency-order-guarantees}

Допустим, дано:

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

Порядок жизненного цикла будет следующим:

| Фаза     | Порядок                                                          |
| --------- | -------------------------------------------------------------- |
| `onInit` (провайдеры) | Топологический порядок зависимостей (`A`, затем `B` и `D` после `A`, затем `C` после `B`) |
| `onStart` (модули)  | **Последовательный** топологический порядок модулей (`A`, затем `B`, `D`, `C`) |
| `onDestroy` / `dispose` (провайдеры) | Выполняется **до** `onStop` модулей, чтобы завершающие работу провайдеры всё ещё могли использовать пулы, принадлежащие модулям |
| `onStop` / `onDestroy` (модули) | **Последовательный** обратный топологический порядок модулей (`C`, `D`, `B`, затем `A`) |

**Гарантия.** Метод `onInit` вашего провайдера не будет вызван до тех пор, пока каждый провайдер, от которого зависит ваш конструктор, не завершит свой `onInit`. При завершении работы DI-провайдеры уничтожаются до того, как модули запустят `onStop` в обратном порядке зависимостей, а хуки модулей выполняются последовательно (никогда не конкурируя с соседними модулями).

## Семантика сбоев {#failure-semantics}

- **Сбой в `onInit` или `onStart`** — запуск прерывается. Модули, которые уже завершили `onStart`, откатываются через свои методы `onStop` в обратном порядке, контейнер уничтожается, приложение переходит в состояние `Failed`, а `start()` отклоняется с исходной ошибкой (ошибки модулей оборачиваются с указанием имени модуля и фазы, на которой произошёл сбой).
- **Сбой в `onStop`** — завершение работы продолжается. Сбой записывается в журнал с именем проблемного провайдера; запускается `onStop` следующего провайдера. Ошибка в одном `onStop` не должна оставлять неуправляемыми ресурсы, удерживаемые другими провайдерами.
- **Сбой в `onDestroy`** — то же, что и для `onStop`. Поэтапное завершение работы в любом случае имеет жёсткий тайм-аут; см. [Завершение работы](./shutdown.md).

## Хуки жизненного цикла на уровне приложения {#application-level-lifecycle-hooks}

Интерфейс `IApplication` также предоставляет простые методы регистрации для произвольных хуков (не привязанных к провайдеру):

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Они полезны для настройки на уровне приложения, которая не относится ни к одному конкретному модулю (например, привязка стороннего SDK).

## Антипаттерны {#anti-patterns}

- **Циклы ожидания в хуках жизненного цикла.** Если вы пишете `while (!this.ready) await sleep(100)`, вы инвертируете зависимость. Сделайте источник состояния готовности зависимостью этого провайдера — фреймворк сам выстроит нужную последовательность.
- **Межпровайдерное состояние в `onInit`.** Чтение состояния другого провайдера во время `onInit` приводит к неопределённому поведению — другой провайдер может ещё не завершить свой собственный `onInit`. При необходимости работы с состоянием между провайдерами используйте `onStart`.
- **Выброс исключений при временных сбоях, допускающих повтор.** Выброшенная ошибка прерывает запуск. Если база данных кратковременно недоступна при старте, вам нужно, чтобы `onStart` выполнял повторные попытки с задержкой (используйте вспомогательную функцию `computeBackoff` из `@omnitron-dev/titan/utils`), а не аварийно завершал процесс.
- **Координация завершения работы вне приложения.** При запуске обработчиков вне `Application` используйте `LifecycleController` из `@omnitron-dev/titan/lifecycle` напрямую — см. [Корректное завершение работы](./shutdown.md#standalone-lifecycle-controller).
- **Забытый `onStop`.** Всё, что вы открыли в `onStart`, должно быть закрыто в `onStop`. Фреймворк не может самостоятельно освобождать файловые дескрипторы, сокеты или дескрипторы таймеров.
