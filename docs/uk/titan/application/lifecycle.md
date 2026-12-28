---
sidebar_position: 2
id: "uk/titan/application/lifecycle"
slug: "/uk/docs/titan/application/lifecycle"
title: "Життєвий цикл"
description: "OnInit, OnStart, OnStop, OnDestroy — коли спрацьовує кожен хук, у якому порядку та що в ньому розміщувати."
locale: "uk"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "c0e808edbfef529f"
---

# Життєвий цикл {#lifecycle}

Кожен провайдер у контейнері може брати участь у життєвому циклі
застосунку. Передбачено чотири інтерфейси хуків, які викликаються
в порядку залежностей і мають типізовані контракти.

## Чотири хуки {#the-four-hooks}

| Інтерфейс     | Метод             | Коли спрацьовує                                                         |
| ------------- | ----------------- | ----------------------------------------------------------------------- |
| `OnInit`      | `onInit()`        | Після того, як контейнер розв'яже провайдер; перед `onStart`            |
| `OnStart`     | `onStart()`       | Після завершення всіх `onInit`; коли застосунок переходить у робочий стан |
| `OnStop`      | `onStop()`        | Під час виконання `app.stop()`; у **зворотному** порядку залежностей    |
| `OnDestroy`   | `onDestroy()`     | Фінальна фаза очищення; після `onStop`                                  |

Діаграма нижче показує фази хуків відносно публічної осі
`ApplicationState` (`created → starting → started → stopping →
stopped`, а також `failed`). `onInit` виконується в межах переходу
`starting` (переважно під час завчасної ініціалізації — див. [Початкове завантаження](./bootstrap.md)):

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

Реалізуйте лише ті хуки, які вам потрібні. Провайдер без жодного
хука цілком допустимий — він створюється та використовується, а код
життєвого циклу для нього не виконується.

## Коли який використовувати {#when-to-use-which}

- **`onInit`** — робота, що формує стан, від якого залежать *споживачі
  вашого конструктора*. Прогрів кешу, валідація схем, попередня
  компіляція декодерів. Виконується до того, як будь-який сервіс, що
  залежить від вас, зможе завершити *свій* `onInit`.
- **`onStart`** — робота, що відкриває зовнішні ресурси або запускає
  фонову активність. Пул з'єднань із базою даних, клієнт Redis,
  реєстрація запланованих завдань, спостерігач файлів.
- **`onStop`** — закриття всього, що було відкрито в `onStart`.
  Завершення поточної роботи в обробці. Скасування таймерів.
- **`onDestroy`** — фінальне очищення. Скидання буферів. Запис
  останнього стану на диск. **Не запускайте тут нову роботу.**

## Сигнатури хуків {#hook-signatures}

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

Усі чотири методи можуть бути `async`. Фреймворк очікує завершення
кожного з них. Їхні сигнатури: `() => void | Promise<void>`.

## Хуки з декораторами {#decorator-marked-hooks}

Еквівалентами декораторів для `OnInit` і `OnDestroy` є
`@PostConstruct` і `@PreDestroy`:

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

`@PostConstruct` еквівалентний `OnInit.onInit()`; `@PreDestroy`
еквівалентний `OnDestroy.onDestroy()`. Для `OnStart` і `OnStop`
реалізуйте інтерфейсну форму — для них немає декораторів-еквівалентів,
і це зроблено навмисно (межа запуску/зупинки семантично
відрізняється, і інтерфейс змушує зробити явний вибір).

## Гарантії порядку залежностей {#dependency-order-guarantees}

За умови:

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

Порядок життєвого циклу буде таким:

| Фаза      | Порядок                                                        |
| --------- | -------------------------------------------------------------- |
| `onInit`  | `A`, потім `B` і `D` паралельно, потім `C`                     |
| `onStart` | Так само, як `onInit`                                          |
| `onStop`  | `C`, потім `B` і `D` паралельно, потім `A`                     |
| `onDestroy` | Зворотний порядок; поетапна координація — див. [Завершення роботи](./shutdown.md) |

**Гарантія.** Ваш `onInit` не буде викликаний, доки кожен провайдер,
від якого залежить ваш конструктор, не завершить `onInit`. Ваш
`onStop` буде викликаний до того, як буде викликано `onStop` для
будь-якого провайдера, від якого залежить ваш конструктор.

## Семантика збоїв {#failure-semantics}

- **Збій в `onInit` або `onStart`** — запуск переривається. Модулі,
  які вже завершили `onStart`, відкочуються через їхні `onStop` у
  зворотному порядку, контейнер вивільняється, застосунок переходить
  у стан `Failed`, а `start()` відхиляється з вихідною помилкою
  (помилки модулів обгортаються з іменем модуля та фазою, на якій
  стався збій).
- **Збій в `onStop`** — завершення роботи продовжується. Збій
  логується з іменем проблемного провайдера; виконується `onStop`
  наступного провайдера. Помилка в `onStop` не повинна залишати
  ресурси, утримувані іншими провайдерами, незвільненими.
- **Збій в `onDestroy`** — так само, як і в `onStop`. Поетапне
  завершення роботи в будь-якому разі має жорсткий таймаут; див.
  [Завершення роботи](./shutdown.md).

## Хуки життєвого циклу на рівні застосунку {#application-level-lifecycle-hooks}

Інтерфейс `IApplication` також надає прості методи реєстрації
для довільних хуків (не прив'язаних до провайдера):

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Вони корисні для налаштування на рівні застосунку, яке не належить
жодному окремому модулю (наприклад, прив'язка стороннього SDK).

## Антипатерни {#anti-patterns}

- **Цикли очікування (sleep loops) у хуках життєвого циклу.** Якщо
  ви пишете `while (!this.ready) await sleep(100)`, ви інвертуєте
  залежність. Зробіть так, щоб джерело готовності було залежністю
  цього провайдера; фреймворк сам вибудує потрібну послідовність.
- **Стан інших провайдерів в `onInit`.** Читання стану іншого
  провайдера під час `onInit` є невизначеною поведінкою — інший
  провайдер може ще не завершити власний `onInit`. За потреби
  використовуйте `onStart` для доступу до стану інших провайдерів.
- **Викидання винятків при умовах, що допускають повторну спробу.**
  Викинута помилка перериває запуск. Якщо база даних тимчасово
  недоступна під час старту, у `onStart` варто виконувати повторні
  спроби із затримкою (використовуйте допоміжну функцію `computeBackoff`
  у `@omnitron-dev/titan/utils`), а не аварійно завершувати процес.
- **Автономна координація завершення роботи.** Коли воркери
  працюють поза `Application`, використовуйте `LifecycleController` із
  `@omnitron-dev/titan/lifecycle` напряму — див.
  [Плавне завершення роботи](./shutdown.md#standalone-lifecycle-controller).
- **Ігнорування `onStop`.** Усе, що ви відкрили в `onStart`, має бути
  закрито в `onStop`. Фреймворк не може самостійно звільнити
  файлові дескриптори, сокети або обробники таймерів.
