---
sidebar_position: 2
id: "uk/titan/application/lifecycle"
slug: "/uk/docs/titan/application/lifecycle"
title: "Життєвий цикл"
description: "OnInit, OnStart, OnStop, OnDestroy — коли спрацьовує кожен із них, у якому порядку та що в кожному розміщувати."
locale: "uk"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "a667f3c504f9638b"
---

# Життєвий цикл {#lifecycle}

Провайдери та модулі беруть участь у життєвому циклі застосунку через
окремі контракти хуків:

- **Провайдери (`@Injectable()` / `@Service()`)** — Nexus DI викликає
  `onInit()` / `initialize()` / `@PostConstruct` під час ініціалізації та
  `onDestroy()` / `dispose()` / `@PreDestroy` під час завершення роботи (якщо провайдер
  визначає одночасно і `dispose()`, і `onDestroy()`, **виконується лише `dispose()`**).
  Nexus DI **не** викликає `onStart()` або `onStop()` для провайдерів.
- **Модулі (`@Module` / `IModule`) та `Application`** — Titan викликає
  `onRegister(app)`, `onStart(app)` і `onStop(app)` для зареєстрованих класів `@Module`,
  а також зворотні виклики, зареєстровані через `app.onStart()` та `app.onStop()`.

## Чотири хуки {#the-four-hooks}

| Інтерфейс / Хук | Метод | Власник | Коли спрацьовує |
| --------------- | ----- | ------- | --------------- |
| `OnInit` | `onInit()` / `initialize()` | Провайдери (`@Injectable` / `@Service`) | Після того як контейнер розв'яже провайдер; до `onStart` модуля |
| `IModule` (`OnStart`) | `onStart(app)` | Класи `@Module` та `app.onStart()` | Після `onInit` невідкладних провайдерів; коли застосунок переходить у стан виконання (`onRegister(app)` виконується раніше під час реєстрації) |
| `IModule` (`OnStop`) | `onStop(app)` | Класи `@Module` та `app.onStop()` | Коли виконується `app.stop()`; у **зворотному** порядку залежностей модулів |
| `OnDestroy` | `onDestroy()` / `dispose()` | Провайдери (`@Injectable` / `@Service`) | Фінальна фаза вивільнення DI-контейнера; після `onStop` |

Діаграма нижче показує фази хуків на публічній осі
`ApplicationState` (`created → starting → started → stopping →
stopped`, плюс `failed`). `onInit` виконується в межах переходу `starting`
(переважно під час невідкладної ініціалізації — див. [Початкове завантаження](./bootstrap.md)):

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

Реалізуйте лише ті хуки, які вам потрібні. Провайдер без жодних хуків — це цілком нормально:
він створюється та використовується, і жоден код життєвого циклу для нього не виконується.

## Коли який використовувати {#when-to-use-which}

- **`onInit` (провайдер)** — робота, яка формує стан, від якого залежать *споживачі
  вашого конструктора*. Прогрівання кешу, валідація схем, попередня компіляція
  декодерів. Виконується до того, як будь-який провайдер, що залежить від вас, зможе
  завершити *свій* `onInit`.
- **`onStart` (`@Module` / `app.onStart`)** — робота, що відкриває зовнішні
  ресурси або запускає фонову активність після завершення DI-зв'язування.
  Пул з'єднань із базою даних, Redis-клієнт, реєстрація запланованих завдань,
  спостерігач за файлами.
- **`onStop` (`@Module` / `app.onStop`)** — закриття всього, що було відкрито в `onStart`.
  Завершення поточних операцій у процесі виконання. Скасування таймерів.
- **`onDestroy` / `dispose` (провайдер)** — фінальне очищення ресурсів під час
  вивільнення контейнера. Скидання буферів, закриття дескрипторів. **Не запускайте тут нову роботу.**

## Сигнатури хуків {#hook-signatures}

Провайдери реалізують `onInit()` / `onDestroy()` (або `@PostConstruct` /
`@PreDestroy`):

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

Усі методи хуків можуть бути `async`. Фреймворк очікує завершення кожного з них. Хуки провайдерів
не приймають аргументів; модульні хуки `onRegister` / `onStart` / `onStop` отримують
екземпляр `IApplication`.

## Хуки, позначені декораторами {#decorator-marked-hooks}

Еквівалентами декораторів для `OnInit` та `OnDestroy` є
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
еквівалентний `OnDestroy.onDestroy()` (пам'ятайте: якщо провайдер визначає
`dispose()`, Nexus DI викликає `dispose()` замість `onDestroy()`). Для фаз
запуску та зупинки модуля реалізуйте `onStart(app)` / `onStop(app)` у вашому класі `@Module`
(або зареєструйте `app.onStart()` / `app.onStop()`) — еквівалентів у вигляді декораторів немає,
а `onStart` / `onStop` у провайдерах `@Injectable()` або `@Service()`
не викликаються Nexus DI.

## Гарантії порядку залежностей {#dependency-order-guarantees}

За умови:

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

Порядок життєвого циклу такий:

| Фаза | Порядок |
| ---- | ------- |
| `onInit` | `A`, потім `B` та `D` паралельно, потім `C` |
| `onStart` | Так само, як `onInit` |
| `onStop` | `C`, потім `B` та `D` паралельно, потім `A` |
| `onDestroy` | Зворотний порядок; поетапна координація — див. [Завершення роботи](./shutdown.md) |

**Гарантія.** Ваш `onInit` не буде викликано, доки кожен провайдер,
від якого залежить ваш конструктор, не завершить `onInit`. Ваш `onStop` буде
викликано до того, як будь-який провайдер, від якого залежить ваш конструктор, отримає виклик
свого `onStop`.

## Семантика збоїв {#failure-semantics}

- **Збій у `onInit` або `onStart`** — запуск переривається. Модулі,
  які вже завершили `onStart`, відкочуються через їхні `onStop`
  у зворотному порядку, контейнер вивільняється, застосунок переходить у стан
  `Failed`, а `start()` відхиляється з початковою помилкою (помилки модулів
  огортаються із зазначенням імені модуля та фази, на якій стався збій).
- **Збій у `onStop`** — завершення роботи продовжується. Збій
  логується з іменем провайдера, у якому сталася помилка; далі виконується `onStop`
  наступного провайдера. Невдалий `onStop` не повинен блокувати звільнення ресурсів, які утримуються
  іншими провайдерами.
- **Збій у `onDestroy`** — так само, як у `onStop`. Поетапне
  завершення роботи в будь-якому разі має жорсткий тайм-аут; див.
  [Завершення роботи](./shutdown.md).

## Хуки життєвого циклу на рівні застосунку {#application-level-lifecycle-hooks}

Інтерфейс `IApplication` також надає прості методи реєстрації
для разових (ad-hoc) хуків (не прив'язаних до конкретного провайдера):

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Вони корисні для налаштування на рівні застосунку, яке не належить жодному
окремому модулю (наприклад, підключення стороннього SDK).

## Антипатерни {#anti-patterns}

- **Цикли очікування (sleep loops) у хуках життєвого циклу.** Якщо ви ловите себе на написанні
  `while (!this.ready) await sleep(100)`, ви інвертуєте
  залежність. Зробіть так, щоб компонент, який забезпечує готовність, був залежністю
  цього провайдера; фреймворк сам вибудує правильну послідовність.
- **Міжпровайдерний стан у `onInit`.** Читання стану іншого провайдера
  під час `onInit` є невизначеною поведінкою — інший провайдер
  може ще не завершити власний `onInit`. За потреби роботи з міжпровайдерним станом
  використовуйте `onStart`.
- **Викидання винятків для умов, які можна повторити.** Викинута помилка перериває
  запуск. Якщо база даних тимчасово недоступна під час старту, варто,
  щоб `onStart` виконував повторні спроби із затримкою (використовуйте допоміжну функцію `computeBackoff`
  у `@omnitron-dev/titan/utils`), а не завершував процес аварійно.
- **Автономна координація завершення роботи.** Під час запуску воркерів поза `Application`
  використовуйте `LifecycleController` із `@omnitron-dev/titan/lifecycle` напряму — див.
  [Коректне завершення роботи](./shutdown.md#standalone-lifecycle-controller).
- **Ігнорування `onStop`.** Усе, що ви відкрили в `onStart`, має бути
  закрите в `onStop`. Фреймворк не може звільнити файлові дескриптори,
  сокети або дескриптори таймерів замість вас.
