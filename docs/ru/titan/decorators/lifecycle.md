---
sidebar_position: 2
id: "ru/titan/decorators/lifecycle"
slug: "/ru/docs/titan/decorators/lifecycle"
title: "Декораторы жизненного цикла"
description: "PostConstruct, PreDestroy — и когда предпочтительнее интерфейсы."
locale: "ru"
canonicalId: "titan/decorators/lifecycle"
canonicalSha256: "4af71983f1b328a7"
---

# Декораторы жизненного цикла {#lifecycle-decorators}

Операции жизненного цикла можно объявить двумя способами: реализовать интерфейсы `OnInit` / `OnDestroy` (экспортируются из `@omnitron-dev/titan` и `@omnitron-dev/titan/application`) и `OnStart` / `OnStop` (экспортируются из `@omnitron-dev/titan/application`, а не из корневой точки входа) либо декорировать методы с помощью `@PostConstruct` / `@PreDestroy`.

Фреймворк обрабатывает оба варианта одинаково. Выбирайте подход по смыслу.

## `@PostConstruct()` {#postconstruct}

Выполняется после того, как контейнер создаст экземпляр, в фазе `onInit` с учётом порядка зависимостей. Эквивалентно реализации `OnInit.onInit()`.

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

Выполняется при завершении работы в фазе `onDestroy`. Эквивалентно реализации `OnDestroy.onDestroy()`.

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

Несколько методов `@PreDestroy` в одном классе выполняются в порядке объявления. (В обратном порядке — когда зависимые компоненты освобождаются раньше своих зависимостей — происходит уничтожение *между экземплярами/модулями*, а не между несколькими методами `@PreDestroy` внутри одного класса.)

## Когда предпочтительнее интерфейсы {#when-to-prefer-the-interface-form}

Использование интерфейсов (`implements OnInit`) рекомендуется в следующих случаях:

- **Единственная задача жизненного цикла** — один метод на фазу с сигнатурой, которую контролирует система типов.
- **Публичный API** — класс объявляет участие в жизненном цикле прямо в своей сигнатуре типа, делая это очевидным для читателей кода.
- **Поддержка инструментов** — IDE и фреймворк могут распознать интерфейс и предложить более точное автодополнение и быстрые исправления.

```typescript
import { Module, Service, type OnInit, type OnDestroy } from '@omnitron-dev/titan';
import type { IApplication } from '@omnitron-dev/titan/application';
import type { IModule } from '@omnitron-dev/titan/nexus';

// Providers run OnInit / OnDestroy (or @PostConstruct / @PreDestroy):
@Service('users@1.0.0')
class UsersService implements OnInit, OnDestroy {
  async onInit()    { await this.cache.warm(); }
  async onDestroy() { await this.queue.drain(); }
}

// Modules (and app.onStart / app.onStop) run onStart / onStop:
@Module({ providers: [UsersService] })
class UsersModule implements IModule {
  readonly name = 'UsersModule';
  async onStart(_app: IApplication) { /* open listeners or background loops */ }
  async onStop(_app: IApplication)  { /* stop accepting work */ }
}
```

> **Провайдеры не выполняют `onStart` / `onStop`:** Nexus DI вызывает только `onInit()` / `initialize()` / `@PostConstruct` и `dispose()` / `onDestroy()` / `@PreDestroy` у провайдеров `@Service` и `@Injectable`. Размещайте `onStart` / `onStop` в классах `@Module` (`IModule`) или регистрируйте их через `app.onStart()` / `app.onStop()`.

## Когда предпочтительнее декораторы {#when-to-prefer-decorators}

Использование декораторов удобно в следующих случаях:

- **Несколько методов жизненного цикла одного типа** — вам нужно выполнить два действия на этапе `onInit`, разделённых для лучшей читаемости:

  ```typescript
  @PostConstruct()
  async warmCache() { await this.cache.warm(); }

  @PostConstruct()
  async loadDictionary() { await this.dict.load(); }
  ```

- **Паттерны миксинов (mixin)** — базовому классу нужно поведение жизненного цикла, не вынуждая подклассы реализовывать интерфейс.

## Соответствие фазам жизненного цикла {#mapping-to-lifecycle-phases}

| Декоратор         | Эквивалентный интерфейс                  | Владелец                               | Фаза        |
| ----------------- | ---------------------------------------- | -------------------------------------- | ----------- |
| `@PostConstruct`  | `OnInit.onInit()`                        | Провайдеры (`@Injectable` / `@Service`) | `onInit`    |
| —                 | `IModule.onStart(app)` / `app.onStart()` | Классы `@Module` и `Application`       | `onStart`   |
| —                 | `IModule.onStop(app)` / `app.onStop()`   | Классы `@Module` и `Application`       | `onStop`    |
| `@PreDestroy`     | `OnDestroy.onDestroy()` / `dispose()`    | Провайдеры (`@Injectable` / `@Service`) | `onDestroy` |

Для `onStart` / `onStop` нет эквивалентов в виде декораторов, поскольку эти хуки принадлежат классам `@Module` (`IModule`) и `Application` (`app.onStart` / `app.onStop`), а не отдельным DI-провайдерам. Реализуйте `IModule` в классе модуля или зарегистрируйте хуки `app.onStart()` / `app.onStop()`.

## Антипаттерны {#anti-patterns}

- **Смешивание декораторов и интерфейсов в одном классе.** Для фазы инициализации эти два механизма *не* дополняют друг друга: если у класса есть хотя бы один метод `@PostConstruct`, контейнер выполнит именно его и **пропустит** `onInit()`. Не рассчитывайте, что сработают оба варианта — придерживайтесь одного стиля в пределах класса.
- **Декораторы жизненного цикла на приватных методах.** Технически они работают, но намерение становится неясным. Логика жизненного цикла — это часть публичного контракта класса, даже если сам метод объявлен как приватный.
- **Логика жизненного цикла в обычных методах.** Вызов `await this.warmCache()` из конструктора или через отложенный `setImmediate` обходит гарантии порядка, предоставляемые фреймворком. Используйте соответствующий хук.
