---
sidebar_position: 2
id: "uk/titan/decorators/lifecycle"
slug: "/uk/docs/titan/decorators/lifecycle"
title: "Декоратори життєвого циклу"
description: "PostConstruct, PreDestroy — і коли варто надавати перевагу інтерфейсам."
locale: "uk"
canonicalId: "titan/decorators/lifecycle"
canonicalSha256: "2d3d86a0072e66b8"
---

# Декоратори життєвого циклу {#lifecycle-decorators}

Роботу життєвого циклу можна оголосити двома способами: реалізувавши інтерфейси `OnInit` / `OnDestroy` (експортуються з `@omnitron-dev/titan` і `@omnitron-dev/titan/application`) та `OnStart` / `OnStop` (експортуються з `@omnitron-dev/titan/application`, а не з кореневої точки входу), або декорувавши методи за допомогою `@PostConstruct` / `@PreDestroy`.

Фреймворк обробляє їх однаково. Обирайте спосіб залежно від наміру.

## `@PostConstruct()` {#postconstruct}

Виконується після того, як контейнер створить екземпляр, у фазі `onInit`, впорядкованій за залежностями. Еквівалентно реалізації `OnInit.onInit()`.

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

Виконується під час завершення роботи, у фазі `onDestroy`. Еквівалентно реалізації `OnDestroy.onDestroy()`.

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

Кілька методів `@PreDestroy` в одному класі виконуються в порядку їхнього оголошення. (Зворотним є порядок вивільнення *між екземплярами/модулями* — залежні компоненти зупиняються перед своїми залежностями — а не порядок кількох методів `@PreDestroy` у межах одного класу.)

## Коли варто надавати перевагу формі інтерфейсу {#when-to-prefer-the-interface-form}

Інтерфейсна форма (`implements OnInit`) рекомендована для таких випадків:

- **Одноцільова робота життєвого циклу** — один метод на фазу із сигнатурою, яку контролює система типів.
- **Публічний API** — клас оголошує участь у життєвому циклі у своїй сигнатурі типу, роблячи це явним для читачів.
- **Підтримка інструментів** — IDE та фреймворк можуть розпізнавати інтерфейс і пропонувати краще автодоповнення та швидкі виправлення.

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

## Коли варто надавати перевагу декораторам {#when-to-prefer-decorators}

Форма з декораторами корисна, коли:

- **Кілька методів життєвого циклу одного типу** — ви хочете, щоб на етапі `onInit` виконувалися дві дії, розділені для зручності читання:

  ```typescript
  @PostConstruct()
  async warmCache() { await this.cache.warm(); }

  @PostConstruct()
  async loadDictionary() { await this.dict.load(); }
  ```

- **Патерни міксинів** — базовий клас потребує поведінки життєвого циклу без примусу підкласів реалізовувати інтерфейс.

## Відповідність фазам життєвого циклу {#mapping-to-lifecycle-phases}

| Декоратор         | Еквівалентний інтерфейс | Фаза        |
| ----------------- | ----------------------- | ----------- |
| `@PostConstruct`  | `OnInit.onInit()`       | `onInit`    |
| —                 | `OnStart.onStart()`     | `onStart`   |
| —                 | `OnStop.onStop()`       | `onStop`    |
| `@PreDestroy`     | `OnDestroy.onDestroy()` | `onDestroy` |

Для `onStart` / `onStop` немає еквівалента у вигляді декораторів, оскільки відмінність між `onInit`/`onStart` та `onStop`/`onDestroy` є семантично важливою — фреймворк спонукає вас робити вибір за фазою, а інтерфейс забезпечує цей вибір обов'язковим.

Для роботи на етапах `onStart` / `onStop` реалізуйте відповідний інтерфейс.

## Антипатерни {#anti-patterns}

- **Змішування декораторів та інтерфейсів в одному класі.** Для фази ініціалізації ці два підходи *не* доповнюють один одного: якщо клас має хоча б один метод `@PostConstruct`, контейнер виконує такі методи й **пропускає** `onInit()`. Не покладайтеся на спрацювання обох — оберіть один стиль для класу.
- **Декоратори життєвого циклу на приватних методах.** Вони працюють, але намір стає незрозумілим. Робота життєвого циклу є частиною публічного контракту класу, навіть якщо сам метод приватний.
- **Робота життєвого циклу у звичайних методах.** Виклик `await this.warmCache()` із конструктора або з відкладеного `setImmediate` обходить гарантії порядку виконання, які надає фреймворк. Використовуйте відповідний хук.
