---
sidebar_position: 2
id: "ru/titan/decorators/lifecycle"
slug: "/ru/docs/titan/decorators/lifecycle"
title: "Декораторы жизненного цикла"
description: "PostConstruct, PreDestroy — и когда стоит предпочесть интерфейсы."
locale: "ru"
canonicalId: "titan/decorators/lifecycle"
canonicalSha256: "0e22b7c69adee179"
---

# Декораторы жизненного цикла {#lifecycle-decorators}

Логику жизненного цикла можно объявить двумя способами: реализовать интерфейсы `OnInit` / `OnStart` / `OnStop` / `OnDestroy` или применить декораторы `@PostConstruct` / `@PreDestroy` к методам.

Фреймворк обрабатывает оба варианта одинаково. Выбирайте в зависимости от вашей задачи.

## `@PostConstruct()` {#postconstruct}

Выполняется после того, как контейнер создаст экземпляр, на фазе `onInit` с учётом порядка зависимостей. Эквивалентно реализации `OnInit.onInit()`.

```typescript
import { Service, PostConstruct } from '@omnitron-dev/titan';

@Service('users@1.0.0')
class UsersService {
  @PostConstruct()
  async warm() {
    await this.cache.warm();
  }
}
```

Несколько методов `@PostConstruct` в одном классе выполняются в порядке их объявления.

## `@PreDestroy()` {#predestroy}

Выполняется при завершении работы, на фазе `onDestroy`. Эквивалентно реализации `OnDestroy.onDestroy()`.

```typescript
import { Service, PreDestroy } from '@omnitron-dev/titan';

@Service('users@1.0.0')
class UsersService {
  @PreDestroy()
  async drain() {
    await this.queue.drain();
  }
}
```

Несколько методов `@PreDestroy` в одном классе выполняются в порядке их объявления. (В обратном порядке происходит именно освобождение *между экземплярами и модулями* — зависимые компоненты завершаются раньше своих зависимостей, — а не несколько методов `@PreDestroy` внутри одного класса.)

## Когда стоит предпочесть интерфейсы {#when-to-prefer-the-interface-form}

Использование интерфейсов (`implements OnInit`) рекомендуется в следующих случаях:

- **Единообразная обработка жизненного цикла** — один метод на фазу с сигнатурой, проверяемой системой типов.
- **Публичный API** — класс декларирует участие в жизненном цикле в своей сигнатуре типа, делая это явным для читателей кода.
- **Поддержка инструментов** — IDE и фреймворк могут распознавать интерфейс и предлагать более точное автодополнение и быстрые исправления.

```typescript
import { Service, type OnInit, type OnDestroy } from '@omnitron-dev/titan';

@Service('users@1.0.0')
class UsersService implements OnInit, OnDestroy {
  async onInit()    { await this.cache.warm(); }
  async onDestroy() { await this.queue.drain(); }
}
```

## Когда стоит предпочесть декораторы {#when-to-prefer-decorators}

Декораторы удобны в следующих случаях:

- **Несколько методов жизненного цикла одного типа** — когда вам нужно выполнить на фазе `onInit` две разные задачи, разделённые для читаемости:

  ```typescript
  @PostConstruct()
  async warmCache() { await this.cache.warm(); }

  @PostConstruct()
  async loadDictionary() { await this.dict.load(); }
  ```

- **Паттерны с примесями (миксинами)** — базовому классу требуется поведение жизненного цикла, но вы не хотите обязывать подклассы реализовывать интерфейс.

## Сопоставление с фазами жизненного цикла {#mapping-to-lifecycle-phases}

| Декоратор         | Эквивалентный интерфейс | Фаза        |
| ----------------- | ----------------------- | ----------- |
| `@PostConstruct`  | `OnInit.onInit()`       | `onInit`    |
| —                 | `OnStart.onStart()`     | `onStart`   |
| —                 | `OnStop.onStop()`       | `onStop`    |
| `@PreDestroy`     | `OnDestroy.onDestroy()` | `onDestroy` |

Для `onStart` и `onStop` нет эквивалентных декораторов, поскольку различие между `onInit`/`onStart` и `onStop`/`onDestroy` семантически важно — фреймворк требует осознанного выбора фазы, и интерфейс делает этот выбор явным.

Для логики на фазах `onStart` / `onStop` реализуйте соответствующий интерфейс.

## Антипаттерны {#anti-patterns}

- **Смешивание декораторов и интерфейсов в одном классе.** Для фазы инициализации эти механизмы *не* дополняют друг друга: если у класса есть хотя бы один метод `@PostConstruct`, контейнер выполнит такие методы и **пропустит** `onInit()`. Не рассчитывайте на вызов обоих вариантов — выбирайте один стиль для класса.
- **Декораторы жизненного цикла на приватных методах.** Они будут работать, но замысел остаётся неясным. Логика жизненного цикла — это часть публичного контракта класса, даже если сам метод объявлен приватным.
- **Логика жизненного цикла в обычных методах.** Вызов `await this.warmCache()` из конструктора или отложенного `setImmediate` обходит гарантии порядка выполнения во фреймворке. Используйте подходящий хук.
