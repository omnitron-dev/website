---
sidebar_position: 2
id: "uk/titan/decorators/lifecycle"
slug: "/uk/docs/titan/decorators/lifecycle"
title: "Декоратори життєвого циклу"
description: "PostConstruct, PreDestroy — і коли варто надавати перевагу інтерфейсам."
locale: "uk"
canonicalId: "titan/decorators/lifecycle"
canonicalSha256: "4af71983f1b328a7"
---

# Декоратори життєвого циклу {#lifecycle-decorators}

Роботу в межах життєвого циклу можна оголосити двома способами: реалізувавши
інтерфейси `OnInit` / `OnDestroy` (експортуються з `@omnitron-dev/titan` та
`@omnitron-dev/titan/application`) й `OnStart` / `OnStop` (експортуються з
`@omnitron-dev/titan/application`, а не з кореневої точки входу), або
декорувавши методи за допомогою `@PostConstruct` / `@PreDestroy`.

Фреймворк обробляє обидва підходи однаково. Обирайте за призначенням.

## `@PostConstruct()` {#postconstruct}

Виконується після того, як контейнер створює екземпляр, у фазі `onInit` з
урахуванням порядку залежностей. Еквівалентно реалізації `OnInit.onInit()`.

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

Кілька методів `@PostConstruct` в одному класі виконуються в порядку їх
оголошення.

## `@PreDestroy()` {#predestroy}

Виконується під час завершення роботи, у фазі `onDestroy`. Еквівалентно
реалізації `OnDestroy.onDestroy()`.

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

Кілька методів `@PreDestroy` в одному класі виконуються в порядку їх
оголошення. (Зворотним є порядок звільнення ресурсів *між екземплярами й модулями* —
залежні компоненти зупиняються перед своїми залежностями, — а не порядок
кількох методів `@PreDestroy` в межах одного класу.)

## Коли варто надавати перевагу інтерфейсній формі {#when-to-prefer-the-interface-form}

Інтерфейсну форму (`implements OnInit`) рекомендовано використовувати для:

- **Одноцільової логіки життєвого циклу** — один метод на фазу з
  сигнатурою, яку контролює система типів.
- **Публічного API** — клас декларує участь у життєвому циклі у своїй
  сигнатурі типів, роблячи це явним для тих, хто читає код.
- **Підтримки інструментарію** — IDE та фреймворк можуть розпізнавати
  інтерфейс і пропонувати точніше автодоповнення та швидкі виправлення.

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

> **Провайдери не запускають `onStart` / `onStop`:** Nexus DI викликає лише
> `onInit()` / `initialize()` / `@PostConstruct` та `dispose()` / `onDestroy()`
> / `@PreDestroy` у провайдерах `@Service` та `@Injectable`. Розміщуйте
> `onStart` / `onStop` у класах `@Module` (`IModule`) або реєструйте їх через
> `app.onStart()` / `app.onStop()`.

## Коли варто надавати перевагу декораторам {#when-to-prefer-decorators}

Форма з декораторами корисна в таких випадках:

- **Кілька методів життєвого циклу одного типу** — коли ви хочете, щоб під час
  `onInit` виконувалися дві окремі дії, розділені для зручності читання:

  ```typescript
  @PostConstruct()
  async warmCache() { await this.cache.warm(); }

  @PostConstruct()
  async loadDictionary() { await this.dict.load(); }
  ```

- **Патерни міксинів** — базовий клас потребує поведінки життєвого циклу,
  не змушуючи підкласи реалізовувати інтерфейс.

## Відповідність фазам життєвого циклу {#mapping-to-lifecycle-phases}

| Декоратор         | Еквівалентний інтерфейс | Власник | Фаза |
| ----------------- | ----------------------- | ------- | ---- |
| `@PostConstruct`  | `OnInit.onInit()`       | Провайдери (`@Injectable` / `@Service`) | `onInit` |
| —                 | `IModule.onStart(app)` / `app.onStart()` | Класи `@Module` та `Application` | `onStart` |
| —                 | `IModule.onStop(app)` / `app.onStop()`   | Класи `@Module` та `Application` | `onStop` |
| `@PreDestroy`     | `OnDestroy.onDestroy()` / `dispose()`    | Провайдери (`@Injectable` / `@Service`) | `onDestroy` |

Для `onStart` / `onStop` немає еквівалента у вигляді декоратора, оскільки ці хуки
належать класам `@Module` (`IModule`) та `Application` (`app.onStart` /
`app.onStop`), а не окремим DI-провайдерам. Реалізуйте `IModule` у класі модуля
або зареєструйте хуки `app.onStart()` / `app.onStop()`.

## Антипатерни {#anti-patterns}

- **Змішування декораторів та інтерфейсів в одному класі.** Для фази
  ініціалізації ці два підходи *не* доповнюють один одного: якщо клас має хоча б
  один метод `@PostConstruct`, контейнер виконує такі методи й **пропускає**
  `onInit()`. Не покладайтеся на спрацювання обох — оберіть один стиль для класу.
- **Декоратори життєвого циклу на приватних методах.** Вони працюють, але
  намір стає нечітким. Логіка життєвого циклу є частиною публічного контракту
  класу, навіть якщо сам метод приватний.
- **Логіка життєвого циклу у звичайних методах.** Виклик `await
  this.warmCache()` із конструктора або з відкладеного `setImmediate`
  обходить гарантії порядку виконання, які надає фреймворк. Використовуйте
  відповідний хук.
