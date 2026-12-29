---
sidebar_position: 2
id: "ru/titan/application/lifecycle"
slug: "/ru/docs/titan/application/lifecycle"
title: "Жизненный цикл"
description: "OnInit, OnStart, OnStop, OnDestroy — когда срабатывает каждый хук, в каком порядке и что в него помещать."
locale: "ru"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "a667f3c504f9638b"
---

# Жизненный цикл {#lifecycle}

Провайдеры и модули участвуют в жизненном цикле приложения через различные контракты хуков:

- **Провайдеры (`@Injectable()` / `@Service()`)** — Nexus DI вызывает `onInit()` / `initialize()` / `@PostConstruct` при инициализации и `onDestroy()` / `dispose()` / `@PreDestroy` при завершении работы (если провайдер определяет одновременно `dispose()` и `onDestroy()`, **выполняется только `dispose()`**). Nexus DI **не** вызывает `onStart()` или `onStop()` у провайдеров.
- **Модули (`@Module` / `IModule`) и `Application`** — Titan вызывает `onRegister(app)`, `onStart(app)` и `onStop(app)` у зарегистрированных классов `@Module`, а также обратные вызовы, зарегистрированные через `app.onStart()` и `app.onStop()`.

## Четыре хука {#the-four-hooks}

| Интерфейс / Хук | Метод | Владелец | Когда срабатывает |
| ---------------- | ------ | ----- | ---------- |
| `OnInit` | `onInit()` / `initialize()` | Провайдеры (`@Injectable` / `@Service`) | После разрешения провайдера контейнером; до `onStart` модуля |
| `IModule` (`OnStart`) | `onStart(app)` | Классы `@Module` и `app.onStart()` | После предварительного (eager) `onInit` провайдеров; при переходе приложения в рабочее состояние (`onRegister(app)` выполняется раньше, на этапе регистрации) |
| `IModule` (`OnStop`) | `onStop(app)` | Классы `@Module` и `app.onStop()` | При выполнении `app.stop()`; в **обратном** порядке зависимостей модулей |
| `OnDestroy` | `onDestroy()` / `dispose()` | Провайдеры (`@Injectable` / `@Service`) | Финальная фаза уничтожения DI-контейнера; после `onStop` |

На диаграмме ниже показаны фазы хуков относительно публичной оси состояний `ApplicationState` (`created → starting → started → stopping → stopped`, плюс `failed`). `onInit` выполняется в рамках перехода `starting` (в основном во время eager-инициализации — см. [Начальная загрузка](./bootstrap.md)):

```mermaid
stateDiagram-v2
  [*] --> Created: Application.create()
  Created --> Starting: app.start()
  Starting --> Started: onInit then onStart (dep order)
  Started --> Stopping: app.stop() | signal
  Stopping --> Stopped: onStop (reverse) + onDestroy
  Stopped --> [*]
  Starting --> Failed: hook throws
  Started --> Failed: uncaught
  Failed --> [*]
```

```typescript
import type { OnInit, OnStart, OnStop, OnDestroy } from '@omnitron-dev/titan/application';
```

Реализуйте только те хуки, которые вам нужны. Провайдер без хуков — это нормально: он создаётся и используется, при этом код жизненного цикла для него не выполняется.

## Когда какой хук использовать {#when-to-use-which}

- **`onInit` (провайдер)** — работа, создающая состояние, от которого зависят *потребители вашего конструктора*. Прогрев кэша, валидация схем, предварительная компиляция декодеров. Выполняется до того, как любой провайдер, зависящий от вашего, сможет завершить *свой* `onInit`.
- **`onStart` (`@Module` / `app.onStart`)** — работа, которая открывает внешние ресурсы или запускает фоновую активность после завершения связывания DI. Пул подключений к базе данных, клиент Redis, регистрация запланированных задач, наблюдатель за файлами (file watcher).
- **`onStop` (`@Module` / `app.onStop`)** — закрытие того, что было открыто в `onStart`. Завершение текущих операций (drain). Отмена таймеров.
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

Все методы хуков могут быть `async`. Фреймворк ожидает завершения каждого из них (`await`). Хуки провайдеров не принимают аргументов; хуки модулей `onRegister` / `onStart` / `onStop` получают экземпляр `IApplication`.

## Хуки на основе декораторов {#decorator-marked-hooks}

Эквивалентами `OnInit` и `OnDestroy` в виде декораторов являются `@PostConstruct` и `@PreDestroy`:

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

`@PostConstruct` эквивалентен `OnInit.onInit()`; `@PreDestroy` эквивалентен `OnDestroy.onDestroy()` (помните: если в провайдере определён метод `dispose()`, Nexus DI вызовет `dispose()` вместо `onDestroy()`). Для фаз запуска и остановки модулей реализуйте `onStart(app)` / `onStop(app)` в классе `@Module` (или зарегистрируйте `app.onStart()` / `app.onStop()`) — для них нет эквивалентов в виде декораторов, а методы `onStart` / `onStop` у провайдеров с `@Injectable()` или `@Service()` не вызываются Nexus DI.

## Гарантии порядка зависимостей {#dependency-order-guarantees}

Допустим, дано:

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

Порядок выполнения жизненного цикла будет следующим:

| Фаза      | Порядок                                                        |
| --------- | -------------------------------------------------------------- |
| `onInit`  | `A`, затем `B` и `D` параллельно, затем `C`                    |
| `onStart` | Такой же, как у `onInit`                                       |
| `onStop`  | `C`, затем `B` и `D` параллельно, затем `A`                    |
| `onDestroy` | Обратный порядок; поэтапная координация — см. [Завершение работы](./shutdown.md) |

**Гарантия.** Ваш метод `onInit` не будет вызван до тех пор, пока каждый провайдер, от которого зависит ваш конструктор, не завершит свой `onInit`. Ваш метод `onStop` будет вызван раньше, чем метод `onStop` любого провайдера, от которого зависит ваш конструктор.

## Семантика сбоев {#failure-semantics}

- **Сбой в `onInit` или `onStart`** — запуск прерывается. Модули, которые уже завершили `onStart`, откатываются с помощью их `onStop` в обратном порядке, контейнер уничтожается, приложение переходит в состояние `Failed`, а `start()` отклоняется с исходной ошибкой (сбои модулей оборачиваются с указанием имени модуля и фазы, на которой произошёл сбой).
- **Сбой в `onStop`** — завершение работы продолжается. Сбой записывается в журнал с указанием имени отказавшего провайдера; далее выполняется `onStop` следующего провайдера. Неуспешный `onStop` не должен оставлять заблокированными ресурсы, удерживаемые другими провайдерами.
- **Сбой в `onDestroy`** — аналогично `onStop`. В любом случае поэтапное завершение работы ограничено жёстким таймаутом; см. [Завершение работы](./shutdown.md).

## Хуки жизненного цикла на уровне приложения {#application-level-lifecycle-hooks}

Интерфейс `IApplication` также предоставляет простые методы регистрации для ситуативных (ad-hoc) хуков, не привязанных к конкретному провайдеру:

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Они полезны для настройки на уровне всего приложения, которая не относится ни к одному отдельному модулю (например, привязка стороннего SDK).

## Антипаттерны {#anti-patterns}

- **Циклы ожидания (sleep loops) в хуках жизненного цикла.** Если вы пишете `while (!this.ready) await sleep(100)`, вы инвертируете зависимость. Сделайте компонент, обеспечивающий готовность, зависимостью этого провайдера — фреймворк сам выстроит нужную последовательность.
- **Состояние других провайдеров в `onInit`.** Чтение состояния другого провайдера во время `onInit` приводит к неопределённому поведению — другой провайдер может ещё не завершить свой `onInit`. При необходимости работы с состоянием между провайдерами используйте `onStart`.
- **Выброс исключения при ошибках, допускающих повторную попытку.** Выброшенная ошибка прерывает запуск. Если база данных кратковременно недоступна при старте, `onStart` должен выполнять повторные попытки с задержкой (используйте вспомогательную функцию `computeBackoff` из `@omnitron-dev/titan/utils`), а не аварийно завершать процесс.
- **Автономная координация завершения работы.** При запуске воркеров вне `Application` используйте `LifecycleController` из `@omnitron-dev/titan/lifecycle` напрямую — см. [Корректное завершение работы](./shutdown.md#standalone-lifecycle-controller).
- **Отсутствие `onStop`.** Всё, что вы открыли в `onStart`, должно быть закрыто в `onStop`. Фреймворк не может самостоятельно освободить файловые дескрипторы, сокеты или дескрипторы таймеров.
