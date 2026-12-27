---
sidebar_position: 2
id: "uk/titan/decorators/lifecycle"
slug: "/uk/docs/titan/decorators/lifecycle"
title: "Декоратори життєвого циклу"
description: "PostConstruct, PreDestroy — і коли краще надавати перевагу інтерфейсам."
locale: "uk"
canonicalId: "titan/decorators/lifecycle"
canonicalSha256: "0e22b7c69adee179"
---

# Декоратори життєвого циклу {#lifecycle-decorators}

Логіку життєвого циклу можна оголосити двома способами: реалізувавши інтерфейси `OnInit` / `OnStart` / `OnStop` / `OnDestroy` або застосувавши декоратори `@PostConstruct` / `@PreDestroy` до методів.

Фреймворк обробляє їх однаково. Обирайте відповідно до задуму.

## `@PostConstruct()` {#postconstruct}

Виконується після того, як контейнер створить екземпляр, на етапі `onInit` у порядку залежностей. Еквівалентно реалізації `OnInit.onInit()`.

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

Кілька методів `@PostConstruct` в одному класі виконуються в порядку їхнього оголошення.

## `@PreDestroy()` {#predestroy}

Виконується під час завершення роботи на етапі `onDestroy`. Еквівалентно реалізації `OnDestroy.onDestroy()`.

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

Кілька методів `@PreDestroy` в одному класі виконуються в порядку їхнього оголошення. (Зворотний порядок вивільнення діє *між екземплярами/модулями* — залежні компоненти завершують роботу раніше за свої залежності — а не для кількох методів `@PreDestroy` у межах одного класу.)

## Коли варто надавати перевагу інтерфейсам {#when-to-prefer-the-interface-form}

Інтерфейсну форму (`implements OnInit`) рекомендовано для:

- **Одноцільової логіки життєвого циклу** — один метод на етап із сигнатурою, яку перевіряє система типів.
- **Публічного API** — клас оголошує участь у життєвому циклі у своїй сигнатурі типу, роблячи це очевидним для читачів коду.
- **Підтримки інструментарію** — IDE та фреймворк можуть виявляти інтерфейс і пропонувати краще автодоповнення чи швидкі виправлення.

```typescript
import { Service, type OnInit, type OnDestroy } from '@omnitron-dev/titan';

@Service('users@1.0.0')
class UsersService implements OnInit, OnDestroy {
  async onInit()    { await this.cache.warm(); }
  async onDestroy() { await this.queue.drain(); }
}
```

## Коли варто надавати перевагу декораторам {#when-to-prefer-decorators}

Декоратори зручні у таких випадках:

- **Кілька методів життєвого циклу одного типу** — коли потрібно виконати дві дії на етапі `onInit`, розділені для зручності читання:

  ```typescript
  @PostConstruct()
  async warmCache() { await this.cache.warm(); }

  @PostConstruct()
  async loadDictionary() { await this.dict.load(); }
  ```

- **Патерни міксинів** — базовий клас потребує поведінки життєвого циклу, не змушуючи підкласи реалізовувати інтерфейс.

## Відповідність етапам життєвого циклу {#mapping-to-lifecycle-phases}

| Декоратор         | Еквівалентний інтерфейс | Етап        |
| ----------------- | ----------------------- | ----------- |
| `@PostConstruct`  | `OnInit.onInit()`       | `onInit`    |
| —                 | `OnStart.onStart()`     | `onStart`   |
| —                 | `OnStop.onStop()`       | `onStop`    |
| `@PreDestroy`     | `OnDestroy.onDestroy()` | `onDestroy` |

Для `onStart` / `onStop` немає еквівалентних декораторів, оскільки різниця між `onInit`/`onStart` та `onStop`/`onDestroy` є семантично важливою — фреймворк заохочує обирати за етапом, а інтерфейс робить цей вибір обов'язковим.

Для логіки `onStart` / `onStop` реалізуйте відповідний інтерфейс.

## Антипатерни {#anti-patterns}

- **Змішування декораторів та інтерфейсів в одному класі.** На етапі ініціалізації ці два підходи *не* доповнюють один одного: якщо клас має хоча б один метод `@PostConstruct`, контейнер виконає саме їх і **пропустить** `onInit()`. Не покладайтеся на спрацювання обох — оберіть один стиль для класу.
- **Декоратори життєвого циклу на приватних методах.** Вони працюють, але задум стає незрозумілим. Логіка життєвого циклу є частиною публічного контракту класу, навіть якщо метод приватний.
- **Логіка життєвого циклу у звичайних методах.** Виклик `await this.warmCache()` із конструктора або з відкладеного `setImmediate` обходить гарантії порядку виконання фреймворку. Використовуйте належний хук.
