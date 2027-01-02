---
sidebar_position: 2
id: "uk/titan/application/lifecycle"
slug: "/uk/docs/titan/application/lifecycle"
title: "Життєвий цикл"
description: "OnInit, OnStart, OnStop, OnDestroy — коли спрацьовує кожен хук, у якому порядку та що в ньому розміщувати."
locale: "uk"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "ef98fa978c99b539"
---

# Життєвий цикл {#lifecycle}

Провайдери та модулі беруть участь у життєвому циклі застосунку через
окремі контракти хуків:

- **Провайдери (`@Injectable()` / `@Service()`)** — Nexus DI викликає
  `onInit()` / `initialize()` / `@PostConstruct` під час ініціалізації та
  `onDestroy()` / `dispose()` / `@PreDestroy` під час завершення роботи (якщо провайдер
  визначає і `dispose()`, і `onDestroy()`, **виконується лише `dispose()`**).
  Nexus DI **не** викликає `onStart()` або `onStop()` на провайдерах.
- **Модулі (`@Module` / `IModule`) та `Application`** — Titan викликає
  `onRegister(app)`, `onStart(app)` і `onStop(app)` на зареєстрованих класах `@Module`,
  а також зворотні виклики, зареєстровані через `app.onStart()` та `app.onStop()`.

## Чотири хуки {#the-four-hooks}

| Інтерфейс / Хук | Метод | Власник | Коли спрацьовує |
| ---------------- | ------ | ----- | ---------- |
| `OnInit` | `onInit()` / `initialize()` | Провайдери (`@Injectable` / `@Service`) | Після розв'язання провайдера контейнером (жадібні синглтони виконуються під час `Application.create()`); до `onStart` модуля |
| `IModule` (`OnStart`) | `onStart(app)` | Класи `@Module` та `app.onStart()` | Послідовно в порядку залежностей модулів під час `app.start()` (`onRegister(app)` виконується під час `app.start()` безпосередньо перед `onStart(app)` кожного модуля) |
| `OnDestroy` | `onDestroy()` / `dispose()` | Провайдери (`@Injectable` / `@Service`) | Під час `app.stop()` **до** `onStop` / `onDestroy` модуля (щоб провайдери могли завершити обробку, доки пули, що належать модулю, залишаються відкритими) |
| `IModule` (`OnStop`) | `onStop(app)` | Класи `@Module` та `app.onStop()` | Під час `app.stop()` **після** утилізації провайдерів (`destroyInstances()`), послідовно у **зворотному** порядку залежностей модулів, після чого відбувається зупинка Netron та очищення |

На діаграмі нижче показано фази хуків відносно публічної осі
`ApplicationState` (`created → starting → started → stopping →
stopped`, а також `failed`). Для жадібних провайдерів `onInit` виконується під час
`Application.create()` (а решта ініціалізації підхоплюється під час `start()`), а
під час `stop()` Titan запускає хуки `app.onStop` → завдання завершення роботи →
`onDestroy` / `dispose` провайдерів → `onStop` / `onDestroy` модулів → зупинка Netron →
очищення:

```mermaid
stateDiagram-v2
  [*] --> Created: Application.create() (eager onInit)
  Created --> Starting: app.start()
  Starting --> Started: module onStart (dep order) + app.onStart
  Started --> Stopping: app.stop() | signal
  Stopping --> Stopped: app.onStop → provider onDestroy → module onStop (reverse)
  Stopped --> [*]
  Starting --> Failed: hook throws
  Started --> Failed: uncaught
  Failed --> [*]
```

```typescript
import type { OnInit, OnStart, OnStop, OnDestroy } from '@omnitron-dev/titan/application';
```

Реалізуйте лише ті хуки, які вам потрібні. Провайдер без жодних хуків — це цілком нормально:
він створюється та використовується, а код життєвого циклу для нього не виконується.

## Коли який хук використовувати {#when-to-use-which}

- **`onInit` (провайдер)** — робота, яка формує стан, від якого залежать *споживачі
  вашого конструктора*. Прогрівання кешу, валідація схем, попередня компіляція
  декодерів. Виконується до того, як будь-який провайдер, що залежить від вас, зможе
  завершити *свій* `onInit`.
- **`onStart` (`@Module` / `app.onStart`)** — робота, яка відкриває зовнішні
  ресурси або запускає фонову активність після завершення зв'язування DI.
  Пул підключень до бази даних, клієнт Redis, реєстрація запланованих завдань,
  спостерігач за файлами.
- **`onStop` (`@Module` / `app.onStop`)** — закривайте те, що було відкрито в `onStart`.
  Завершуйте поточні операції в роботі. Скасовуйте таймери.
- **`onDestroy` / `dispose` (провайдер)** — фінальне очищення ресурсів під час
  утилізації контейнера. Скидайте буфери, закривайте дескриптори. **Не запускайте тут нову роботу.**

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

Усі методи хуків можуть бути `async`. Фреймворк очікує завершення кожного. Хуки провайдерів не
приймають аргументів; модульні хуки `onRegister` / `onStart` / `onStop` отримують
екземпляр `IApplication`.

## Хуки, позначені декораторами {#decorator-marked-hooks}

Декораторними еквівалентами `OnInit` і `OnDestroy` є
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

`@PostConstruct` є еквівалентом `OnInit.onInit()`; `@PreDestroy`
є еквівалентом `OnDestroy.onDestroy()` (пам'ятайте: якщо провайдер визначає
`dispose()`, Nexus DI викликає `dispose()` замість `onDestroy()`). Для фаз
запуску й зупинки модуля реалізуйте `onStart(app)` / `onStop(app)` у вашому класі `@Module`
(або зареєструйте `app.onStart()` / `app.onStop()`) — декораторних еквівалентів
для них немає, а методи `onStart` / `onStop` на провайдерах `@Injectable()` або `@Service()`
не викликаються Nexus DI.

## Гарантії порядку залежностей {#dependency-order-guarantees}

За таких умов:

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

Порядок життєвого циклу буде таким:

| Фаза     | Порядок                                                          |
| --------- | -------------------------------------------------------------- |
| `onInit` (провайдери) | Топологічний порядок залежностей (`A`, потім `B` і `D` після `A`, потім `C` після `B`) |
| `onStart` (модулі)  | **Послідовний** топологічний порядок модулів (`A`, потім `B`, `D`, `C`) |
| `onDestroy` / `dispose` (провайдери) | Виконується **до** `onStop` модулів, щоб провайдери під час завершення роботи все ще могли користуватися пулами, які належать модулям |
| `onStop` / `onDestroy` (модулі) | **Послідовний** зворотний топологічний порядок модулів (`C`, `D`, `B`, потім `A`) |

**Гарантія.** Метод `onInit` вашого провайдера не буде викликано, доки кожен провайдер,
від якого залежить ваш конструктор, не завершить свій `onInit`. Під час завершення роботи DI-провайдери
утилізуються до того, як модулі виконають `onStop` у зворотному порядку залежностей,
а хуки модулів виконуються послідовно (ніколи не конкуруючи з сусідніми модулями).

## Семантика збоїв {#failure-semantics}

- **Збій у `onInit` або `onStart`** — якщо `onInit` жадібного провайдера-синглтона
  викидає помилку під час `eagerlyInitialize()` у `Application.create()`, виклик
  `Application.create()` негайно відхиляється (тоді як будь-які решта хуків, що підхоплюються через
  `container.initialize()` наприкінці `start()`, перехоплюють і логують помилки без
  переривання запуску). Збій у `onStart` модуля або застосунку перериває запуск: модулі,
  які вже завершили `onStart`, відкочуються через їхні `onStop`
  у зворотному порядку, контейнер утилізується, застосунок переходить у стан
  `Failed`, а `start()` відхиляється з початковою помилкою (збої модулів
  обгортаються із зазначенням імені модуля та фази, на якій стався збій).
- **Збій у `onStop`** — під час коректного завершення роботи (типова поведінка) помилки в `onStop`
  модулів логуються, а завершення роботи триває, щоб несправний модуль не
  залишив без звільнення ресурси, які утримують інші модулі. Виклик `app.stop({ graceful: false })`
  (без `force: true`) повторно прокидає помилки `onStop` модулів.
- **Збій у `onDestroy`** — так само, як і за коректного `onStop`. Поетапне
  завершення роботи в будь-якому разі має жорсткий тайм-аут; див.
  [Завершення роботи](./shutdown.md).

## Хуки життєвого циклу рівня застосунку {#application-level-lifecycle-hooks}

Інтерфейс `IApplication` також надає прості методи реєстрації
для довільних хуків (не прив'язаних до провайдера):

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Вони корисні для налаштування на рівні застосунку, яке не належить жодному
окремому модулю (наприклад, зв'язування стороннього SDK).

## Антипатерни {#anti-patterns}

- **Цикли очікування (`sleep`) у хуках життєвого циклу.** Якщо ви пишете
  `while (!this.ready) await sleep(100)`, ви інвертуєте
  залежність. Зробіть компонент, який забезпечує готовність, залежністю
  цього провайдера — фреймворк сам вибудує правильну послідовність.
- **Міжпровайдерний стан в `onInit`.** Зчитування стану іншого провайдера
  під час `onInit` є невизначеною поведінкою — інший провайдер
  може ще не завершити власний `onInit`. За потреби використовуйте `onStart` для
  роботи зі станом між провайдерами.
- **Викидання винятків для умов, які можна повторити.** Викинута помилка перериває
  запуск. Якщо база даних тимчасово недоступна під час старту, варто, щоб
  `onStart` повторював спроби із затримкою (використовуйте допоміжну функцію `computeBackoff`
  з `@omnitron-dev/titan/utils`), а не аварійно завершував процес.
- **Координація завершення роботи в автономному режимі.** Під час запуску воркерів поза `Application`
  використовуйте `LifecycleController` з `@omnitron-dev/titan/lifecycle` напряму — див.
  [Коректне завершення роботи](./shutdown.md#standalone-lifecycle-controller).
- **Забутий `onStop`.** Усе, що ви відкрили в `onStart`, необхідно
  закрити в `onStop`. Фреймворк не може самостійно звільнити файлові дескриптори,
  сокети або дескриптори таймерів.
