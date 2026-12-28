---
sidebar_position: 2
id: "ru/titan/application/lifecycle"
slug: "/ru/docs/titan/application/lifecycle"
title: "Жизненный цикл"
description: "OnInit, OnStart, OnStop, OnDestroy — когда срабатывает каждый хук, в каком порядке и что в нём размещать."
locale: "ru"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "c0e808edbfef529f"
---

# Жизненный цикл {#lifecycle}

Каждый провайдер в контейнере может участвовать в жизненном цикле приложения. Предусмотрены четыре интерфейса хуков с типизированными контрактами, которые вызываются в порядке зависимостей.

## Четыре хука {#the-four-hooks}

| Интерфейс   | Метод         | Когда срабатывает                                                           |
| ----------- | ------------- | --------------------------------------------------------------------------- |
| `OnInit`    | `onInit()`    | После разрешения провайдера контейнером; до `onStart`                       |
| `OnStart`   | `onStart()`   | После завершения всех `onInit`; при переходе приложения в рабочее состояние |
| `OnStop`    | `onStop()`    | При вызове `app.stop()`; в **обратном** порядке зависимостей                |
| `OnDestroy` | `onDestroy()` | Финальная фаза очистки; после `onStop`                                      |

На диаграмме ниже показаны фазы хуков относительно публичной оси `ApplicationState` (`created → starting → started → stopping → stopped`, а также `failed`). Хук `onInit` выполняется во время перехода `starting` (в основном при жадной инициализации — см. [Начальная загрузка](./bootstrap.md)):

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

Реализуйте только те хуки, которые вам нужны. Провайдер без хуков вполне допустим — он создаётся и используется без выполнения какого-либо кода жизненного цикла.

## Когда какой хук использовать {#when-to-use-which}

- **`onInit`** — работа, формирующая состояние, от которого зависят *потребители вашего конструктора*. Прогрев кэша, валидация схем, предварительная компиляция декодеров. Выполняется до того, как любой зависящий от вас сервис сможет завершить *свой* `onInit`.
- **`onStart`** — работа, открывающая внешние ресурсы или запускающая фоновую активность. Пул подключений к базе данных, клиент Redis, регистрация задач по расписанию, наблюдатель за файлами.
- **`onStop`** — закрытие того, что было открыто в `onStart`. Завершение текущих операций. Отмена таймеров.
- **`onDestroy`** — финальная очистка. Сброс буферов. Запись последнего состояния на диск. **Не запускайте здесь новых задач.**

## Сигнатуры хуков {#hook-signatures}

```typescript
import { Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import type { OnInit, OnStart, OnStop, OnDestroy } from '@omnitron-dev/titan/application';

@Service({ name: 'Users', version: '1.0.0' })
export class UsersService
  implements OnInit, OnStart, OnStop, OnDestroy
{
  async onInit(): Promise<void> {
    await this.cache.warm();
  }

  async onStart(): Promise<void> {
    await this.db.connect();
  }

  async onStop(): Promise<void> {
    await this.db.disconnect();
  }

  async onDestroy(): Promise<void> {
    await this.metricsBuffer.flush();
  }
}
```

Все четыре метода могут быть `async`. Фреймворк дожидается завершения каждого из них. Их сигнатуры имеют вид `() => void | Promise<void>`.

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

`@PostConstruct` эквивалентен `OnInit.onInit()`; `@PreDestroy` эквивалентен `OnDestroy.onDestroy()`. Для `OnStart` и `OnStop` используйте форму с интерфейсами — для них намеренно не предусмотрены декораторы, поскольку граница запуска и остановки семантически выделена, а интерфейс делает этот выбор явным.

## Гарантии порядка зависимостей {#dependency-order-guarantees}

Допустим, заданы следующие зависимости:

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

Порядок выполнения жизненного цикла будет следующим:

| Фаза        | Порядок                                                                            |
| ----------- | ---------------------------------------------------------------------------------- |
| `onInit`    | `A`, затем `B` и `D` параллельно, затем `C`                                        |
| `onStart`   | Так же, как в `onInit`                                                             |
| `onStop`    | `C`, затем `B` и `D` параллельно, затем `A`                                        |
| `onDestroy` | В обратном порядке; поэтапная координация — см. [Завершение работы](./shutdown.md) |

**Гарантия.** Ваш метод `onInit` не будет вызван до тех пор, пока каждый провайдер, от которого зависит ваш конструктор, не завершит свой `onInit`. Ваш метод `onStop` будет вызван до того, как `onStop` будет вызван у любого провайдера, от которого зависит ваш конструктор.

## Семантика ошибок {#failure-semantics}

- **Ошибка в `onInit` или `onStart`** — запуск прерывается. Модули, которые уже завершили `onStart`, откатываются через вызов их `onStop` в обратном порядке, контейнер освобождается, приложение переходит в состояние `Failed`, а `start()` отклоняется с исходной ошибкой (ошибки модулей оборачиваются с указанием имени модуля и фазы, в которой произошёл сбой).
- **Ошибка в `onStop`** — завершение работы продолжается. Ошибка записывается в журнал с именем отказавшего провайдера, после чего выполняется `onStop` следующего провайдера. Сбой в `onStop` не должен оставлять заблокированными ресурсы других провайдеров.
- **Ошибка в `onDestroy`** — аналогично `onStop`. В любом случае у поэтапного завершения работы есть жёсткий таймаут; см. [Завершение работы](./shutdown.md).

## Хуки жизненного цикла на уровне приложения {#application-level-lifecycle-hooks}

Интерфейс `IApplication` также предоставляет простые методы регистрации разовых хуков (не привязанных к конкретному провайдеру):

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Они удобны для настройки на уровне всего приложения, которая не относится ни к одному отдельному модулю (например, при подключении стороннего SDK).

## Антипаттерны {#anti-patterns}

- **Циклы ожидания с задержкой в хуках жизненного цикла.** Если вы пишете `while (!this.ready) await sleep(100)`, значит, вы инвертируете зависимость. Сделайте источник готовности зависимостью этого провайдера — фреймворк сам выстроит нужную последовательность.
- **Обращение к состоянию других провайдеров в `onInit`.** Чтение состояния другого провайдера во время `onInit` приводит к неопределённому поведению — другой провайдер может ещё не завершить свой собственный `onInit`. Если вам всё же нужно межпровайдерное состояние, используйте `onStart`.
- **Выброс исключений при временных ошибках, допускающих повторную попытку.** Выброшенная ошибка прерывает запуск. Если база данных кратковременно недоступна при старте, лучше организовать повторные попытки в `onStart` с экспоненциальной задержкой (используйте вспомогательную функцию `computeBackoff` из `@omnitron-dev/titan/utils`), а не аварийно завершать процесс.
- **Координация остановки вне `Application`.** При запуске воркеров вне `Application` используйте `LifecycleController` из `@omnitron-dev/titan/lifecycle` напрямую — см. [Корректное завершение работы](./shutdown.md#standalone-lifecycle-controller).
- **Игнорирование `onStop`.** Всё, что вы открыли в `onStart`, должно быть закрыто в `onStop`. Фреймворк не может самостоятельно освободить файловые дескрипторы, сокеты или дескрипторы таймеров.
