---
sidebar_position: 2
id: "ru/titan/decorators/lifecycle"
slug: "/ru/docs/titan/decorators/lifecycle"
title: "Декораторы жизненного цикла"
description: "PostConstruct, PreDestroy — и когда лучше предпочесть интерфейсы."
locale: "ru"
canonicalId: "titan/decorators/lifecycle"
canonicalSha256: "2d3d86a0072e66b8"
---

# Декораторы жизненного цикла {#lifecycle-decorators}

Действия жизненного цикла можно объявить двумя способами: реализовать интерфейсы `OnInit` / `OnDestroy` (экспортируются из `@omnitron-dev/titan` и `@omnitron-dev/titan/application`) и `OnStart` / `OnStop` (экспортируются из `@omnitron-dev/titan/application`, а не из корневой точки входа), либо декорировать методы с помощью `@PostConstruct` / `@PreDestroy`.

Фреймворк обрабатывает оба варианта одинаково. Выбирайте в зависимости от намерения.

## `@PostConstruct()` {#postconstruct}

Выполняется после того, как контейнер создаст экземпляр, на этапе `onInit` в порядке зависимостей. Эквивалентно реализации `OnInit.onInit()`.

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

Несколько методов `@PostConstruct` в одном классе выполняются в порядке объявления.

## `@PreDestroy()` {#predestroy}

Выполняется при завершении работы, на этапе `onDestroy`. Эквивалентно реализации `OnDestroy.onDestroy()`.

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

Несколько методов `@PreDestroy` в одном классе выполняются в порядке объявления. (В обратном порядке происходит освобождение ресурсов *между экземплярами/модулями* — зависимые компоненты уничтожаются раньше своих зависимостей — а не несколько методов `@PreDestroy` внутри одного класса.)

## Когда предпочесть интерфейсную форму {#when-to-prefer-the-interface-form}

Интерфейсная форма (`implements OnInit`) рекомендуется для:

- **Целевая логика жизненного цикла** — один метод на этап с сигнатурой, которую проверяет система типов.
- **Публичный API** — класс объявляет участие в жизненном цикле в своей сигнатуре типа, делая это явным для читателей кода.
- **Поддержка инструментария** — IDE и фреймворк могут распознать интерфейс и предложить более точное автодополнение и быстрые исправления.

```typescript
import { Service, type OnInit, type OnDestroy } from '@omnitron-dev/titan';
import type { OnStart, OnStop } from '@omnitron-dev/titan/application';

@Service('users@1.0.0')
class UsersService implements OnInit, OnStart, OnStop, OnDestroy {
  async onInit()    { await this.cache.warm(); }
  async onStart()   { /* open listeners or background loops */ }
  async onStop()    { /* stop accepting work */ }
  async onDestroy() { await this.queue.drain(); }
}
```

## Когда предпочесть декораторы {#when-to-prefer-decorators}

Форма с декораторами полезна, когда:

- **Несколько методов жизненного цикла одного типа** — вам нужно выполнить два разных действия на этапе `onInit`, разделённых для удобства чтения:

  ```typescript
  @PostConstruct()
  async warmCache() { await this.cache.warm(); }

  @PostConstruct()
  async loadDictionary() { await this.dict.load(); }
  ```

- **Паттерны примесей (mixin)** — базовому классу требуется поведение жизненного цикла без принуждения подклассов к реализации интерфейса.

## Соответствие этапам жизненного цикла {#mapping-to-lifecycle-phases}

| Декоратор         | Эквивалентный интерфейс | Этап        |
| ----------------- | ----------------------- | ----------- |
| `@PostConstruct`  | `OnInit.onInit()`       | `onInit`    |
| —                 | `OnStart.onStart()`     | `onStart`   |
| —                 | `OnStop.onStop()`       | `onStop`    |
| `@PreDestroy`     | `OnDestroy.onDestroy()` | `onDestroy` |

Для `onStart` / `onStop` нет эквивалентов в виде декораторов, поскольку различие между `onInit`/`onStart` и `onStop`/`onDestroy` важно семантически — фреймворк требует осознанного выбора этапа, и интерфейс делает этот выбор обязательным.

Для задач на этапах `onStart` / `onStop` реализуйте соответствующий интерфейс.

## Антипаттерны {#anti-patterns}

- **Смешивание декораторов и интерфейсов в одном классе.** На этапе инициализации они *не* дополняют друг друга: если у класса есть хотя бы один метод `@PostConstruct`, контейнер выполнит именно их и **пропустит** `onInit()`. Не рассчитывайте на вызов обоих — выберите один стиль для класса.
- **Декораторы жизненного цикла на приватных методах.** Они работают, но намерение остаётся неясным. Работа с жизненным циклом является частью публичного контракта класса, даже если сам метод приватный.
- **Логика жизненного цикла в обычных методах.** Вызов `await this.warmCache()` из конструктора или из отложенного `setImmediate` обходит гарантии порядка выполнения во фреймворке. Используйте соответствующий хук.
