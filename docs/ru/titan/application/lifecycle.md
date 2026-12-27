---
sidebar_position: 2
id: "ru/titan/application/lifecycle"
slug: "/ru/docs/titan/application/lifecycle"
title: "Жизненный цикл"
description: "OnInit, OnStart, OnStop, OnDestroy — когда срабатывает каждый хук, в каком порядке и что в него помещать."
locale: "ru"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "b5ea167e2bb3a0c1"
---

# Жизненный цикл {#lifecycle}

Каждый провайдер в контейнере может участвовать в жизненном цикле
приложения. Предусмотрено четыре интерфейса хуков со строгой типизацией,
которые вызываются в порядке зависимостей.

## Четыре хука {#the-four-hooks}

| Интерфейс     | Метод             | Когда срабатывает                                                       |
| ------------- | ----------------- | ----------------------------------------------------------------------- |
| `OnInit`      | `onInit()`        | После разрешения провайдера контейнером; до `onStart`                   |
| `OnStart`     | `onStart()`       | После завершения всех `onInit`; при переходе приложения в рабочее состояние |
| `OnStop`      | `onStop()`        | При выполнении `app.stop()`; в **обратном** порядке зависимостей        |
| `OnDestroy`   | `onDestroy()`     | Финальная фаза очистки; после `onStop`                                  |

На диаграмме ниже показаны фазы хуков относительно публичной оси
`ApplicationState` (`created → starting → started → stopping →
stopped`, а также `failed`). Хук `onInit` выполняется в рамках перехода
`starting` (в основном во время ранней инициализации — см.
[Начальная загрузка](./bootstrap.md)):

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

Реализуйте только те хуки, которые вам нужны. Провайдер без хуков — это
нормально: он создаётся и используется, а код жизненного цикла для него
не запускается.

## Когда какой хук использовать {#when-to-use-which}

- **`onInit`** — задачи, формирующие состояние, от которого зависят
  *потребители вашего конструктора*. Прогрев кэша, валидация схем,
  предварительная компиляция декодеров. Выполняется до того, как любой
  зависящий от вас сервис сможет завершить *свой* `onInit`.
- **`onStart`** — задачи, открывающие внешние ресурсы или запускающие
  фоновую активность. Пул подключений к базе данных, клиент Redis,
  регистрация задач по расписанию, наблюдатель за файлами.
- **`onStop`** — закрытие всего, что было открыто в `onStart`.
  Завершение текущих операций. Отмена таймеров.
- **`onDestroy`** — финальная очистка. Сброс буферов. Запись последнего
  состояния на диск. **Не запускайте здесь новых операций.**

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

Все четыре метода могут быть `async`. Фреймворк ожидает завершения каждого
из них. Их сигнатуры: `() => void | Promise<void>`.

## Хуки на основе декораторов {#decorator-marked-hooks}

Эквивалентами `OnInit` и `OnDestroy` в виде декораторов являются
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

`@PostConstruct` эквивалентен `OnInit.onInit()`, а `@PreDestroy`
эквивалентен `OnDestroy.onDestroy()`. Для `OnStart` и `OnStop`
реализуйте интерфейсную форму — декораторов для них нет, и это сделано
намеренно (граница запуска и остановки семантически обособлена, и
интерфейс делает этот выбор явным).

## Гарантии порядка зависимостей {#dependency-order-guarantees}

Допустим:

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

Порядок выполнения жизненного цикла будет следующим:

| Фаза        | Порядок                                                                  |
| ----------- | ------------------------------------------------------------------------ |
| `onInit`    | `A`, затем `B` и `D` параллельно, затем `C`                              |
| `onStart`   | Такой же, как для `onInit`                                               |
| `onStop`    | `C`, затем `B` и `D` параллельно, затем `A`                              |
| `onDestroy` | В обратном порядке; поэтапная координация — см. [Завершение работы](./shutdown.md) |

**Гарантия.** Ваш метод `onInit` не будет вызван до тех пор, пока каждый
провайдер, от которого зависит ваш конструктор, не завершит свой
`onInit`. Ваш метод `onStop` будет вызван раньше, чем `onStop` любого
провайдера, от которого зависит ваш конструктор.

## Семантика сбоев {#failure-semantics}

- **Сбой в `onInit` или `onStart`** — запуск прерывается. Для модулей,
  уже завершивших `onStart`, выполняется откат через их `onStop` в
  обратном порядке, контейнер освобождается, приложение переходит в
  состояние `Failed`, а `start()` отклоняется с исходной ошибкой (ошибки
  модулей оборачиваются с указанием имени модуля и фазы, в которой
  произошёл сбой).
- **Сбой в `onStop`** — остановка продолжается. Сбой записывается в
  журнал с указанием имени проблемного провайдера; далее выполняется
  `onStop` следующего провайдера. Ошибка в одном `onStop` не должна
  приводить к зависанию ресурсов, удерживаемых другими провайдерами.
- **Сбой в `onDestroy`** — то же, что и для `onStop`. В любом случае
  поэтапное завершение работы ограничено жёстким таймаутом; см.
  [Завершение работы](./shutdown.md).

## Хуки жизненного цикла на уровне приложения {#application-level-lifecycle-hooks}

Интерфейс `IApplication` также предоставляет простые методы регистрации
для ситуативных хуков (не привязанных к конкретному провайдеру):

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Они полезны для настройки на уровне всего приложения, которая не
относится ни к одному отдельному модулю (например, привязка стороннего
SDK).

## Антипаттерны {#anti-patterns}

- **Циклы ожидания в хуках жизненного цикла.** Если вы пишете
  `while (!this.ready) await sleep(100)`, значит, вы инвертируете
  зависимость. Сделайте источник готовности зависимостью этого
  провайдера, и фреймворк сам выстроит нужную последовательность.
- **Обращение к состоянию другого провайдера в `onInit`.** Чтение
  состояния другого провайдера во время `onInit` приводит к
  неопределённому поведению — другой провайдер может ещё не завершить
  собственный `onInit`. Если вам необходимо взаимодействовать с
  состоянием другого провайдера, используйте `onStart`.
- **Выброс исключений при временных сбоях с возможностью повтора.**
  Выброшенная ошибка прерывает запуск. Если база данных кратковременно
  недоступна при старте, в `onStart` следует реализовать повторные
  попытки с задержкой (используйте вспомогательную функцию
  `computeBackoff` из `utils/backoff`), а не завершать процесс сбоем.
- **Пропуск `onStop`.** Всё, что вы открыли в `onStart`, должно быть
  закрыто в `onStop`. Фреймворк не может самостоятельно освободить
  файловые дескрипторы, сокеты или дескрипторы таймеров.
