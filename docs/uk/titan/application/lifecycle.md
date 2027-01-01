---
sidebar_position: 2
id: "uk/titan/application/lifecycle"
slug: "/uk/docs/titan/application/lifecycle"
title: "Життєвий цикл"
description: "OnInit, OnStart, OnStop, OnDestroy — коли спрацьовує кожен хук, у якому порядку та що в ньому розміщувати."
locale: "uk"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "fec13d8a70aa1a8c"
---

# Життєвий цикл {#lifecycle}

Провайдери та модулі беруть участь у життєвому циклі застосунку через
окремі контракти хуків:

- **Провайдери (`@Injectable()` / `@Service()`)** — Nexus DI викликає
  `onInit()` / `initialize()` / `@PostConstruct` під час ініціалізації та
  `onDestroy()` / `dispose()` / `@PreDestroy` під час завершення роботи (якщо
  провайдер визначає і `dispose()`, і `onDestroy()`, **виконується лише `dispose()`**).
  Nexus DI **не** викликає `onStart()` або `onStop()` у провайдерів.
- **Модулі (`@Module` / `IModule`) і `Application`** — Titan викликає
  `onRegister(app)`, `onStart(app)` та `onStop(app)` у зареєстрованих класах
  `@Module`, а також зворотні виклики, зареєстровані через `app.onStart()` та
  `app.onStop()`.

## Чотири хуки {#the-four-hooks}

| Інтерфейс / Хук | Метод | Власник | Коли спрацьовує |
| ---------------- | ------ | ----- | ---------- |
| `OnInit` | `onInit()` / `initialize()` | Провайдери (`@Injectable` / `@Service`) | Після того як контейнер розв'яже провайдера (жадібні синглтони запускаються під час `Application.create()`); перед `onStart` модуля |
| `IModule` (`OnStart`) | `onStart(app)` | Класи `@Module` і `app.onStart()` | Послідовно в порядку залежностей модулів під час `app.start()` (`onRegister(app)` виконується раніше під час реєстрації) |
| `OnDestroy` | `onDestroy()` / `dispose()` | Провайдери (`@Injectable` / `@Service`) | Під час `app.stop()` **перед** `onStop` / `onDestroy` модуля (щоб провайдери завершили роботу, поки пули, що належать модулям, залишаються відкритими) |
| `IModule` (`OnStop`) | `onStop(app)` | Класи `@Module` і `app.onStop()` | Під час `app.stop()` **після** звільнення провайдерів (`destroyInstances()`), послідовно у **зворотному** порядку залежностей модулів, після чого виконується зупинка Netron та очищення |

На діаграмі нижче показано фази хуків відносно публічної осі
`ApplicationState` (`created → starting → started → stopping →
stopped`, а також `failed`). Жадібна ініціалізація провайдерів `onInit`
виконується під час `Application.create()` (решта ініціалізації завершується
під час `start()`), а під час `stop()` Titan послідовно виконує хуки
`app.onStop` → завдання завершення роботи → `onDestroy` / `dispose` провайдерів →
`onStop` / `onDestroy` модулів → зупинка Netron → очищення:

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

Реалізуйте лише ті хуки, які вам потрібні. Провайдер без жодного хука —
це цілком нормально: він створюється та використовується, а код життєвого
циклу для нього не виконується.

## Коли який хук використовувати {#when-to-use-which}

- **`onInit` (провайдер)** — робота, яка формує стан, від якого залежать
  *споживачі вашого конструктора*. Прогрівання кешу, валідація схем,
  попередня компіляція декодерів. Виконується до того, як будь-який провайдер,
  що залежить від вас, зможе завершити *свій* `onInit`.
- **`onStart` (`@Module` / `app.onStart`)** — робота, що відкриває зовнішні
  ресурси або запускає фонову активність після завершення зв'язування DI.
  Пул з'єднань до бази даних, клієнт Redis, реєстрація запланованих завдань,
  спостерігач за файлами.
- **`onStop` (`@Module` / `app.onStop`)** — закриття всього, що було відкрито
  в `onStart`. Завершення поточних операцій у виконанні. Скасування таймерів.
- **`onDestroy` / `dispose` (провайдер)** — фінальне очищення ресурсів під час
  звільнення контейнера. Скидання буферів, закриття дескрипторів.
  **Не запускайте тут нову роботу.**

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

Усі методи хуків можуть бути `async`. Фреймворк очікує завершення кожного
з них. Хуки провайдерів не приймають аргументів; модульні хуки
`onRegister` / `onStart` / `onStop` отримують екземпляр `IApplication`.

## Хуки на основі декораторів {#decorator-marked-hooks}

Еквівалентами `OnInit` та `OnDestroy` у вигляді декораторів є
`@PostConstruct` та `@PreDestroy`:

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
запуску й зупинки модуля реалізуйте `onStart(app)` / `onStop(app)` у класі
`@Module` (або зареєструйте `app.onStart()` / `app.onStop()`) — для них немає
декораторів-еквівалентів, а `onStart` / `onStop` у провайдерах `@Injectable()`
або `@Service()` не викликаються через Nexus DI.

## Гарантії порядку залежностей {#dependency-order-guarantees}

Нехай маємо:

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

Порядок життєвого циклу буде таким:

| Фаза      | Порядок                                                        |
| --------- | -------------------------------------------------------------- |
| `onInit` (провайдери) | Топологічний порядок залежностей (`A`, потім `B` і `D` після `A`, потім `C` після `B`) |
| `onStart` (модулі)  | **Послідовний** топологічний порядок модулів (`A`, потім `B`, `D`, `C`) |
| `onDestroy` / `dispose` (провайдери) | Виконується **перед** `onStop` модуля, щоб провайдери під час завершення роботи все ще могли використовувати пули, які належать модулям |
| `onStop` / `onDestroy` (модулі) | **Послідовний** зворотний топологічний порядок модулів (`C`, `D`, `B`, потім `A`) |

**Гарантія.** Метод `onInit` вашого провайдера не буде викликаний, доки
кожен провайдер, від якого залежить ваш конструктор, не завершить свій
`onInit`. Під час завершення роботи DI-провайдери звільняються до того, як
модулі виконають `onStop` у зворотному порядку залежностей, а хуки модулів
виконуються послідовно (без стану гонитви між сусідніми модулями).

## Семантика збоїв {#failure-semantics}

- **Збій у `onInit` або `onStart`** — запуск переривається. Модулі, які вже
  завершили `onStart`, відкочуються через виклик їхнього `onStop` у
  зворотному порядку, контейнер звільняється, застосунок переходить у стан
  `Failed`, а `start()` відхиляється з першопричинною помилкою (збої модулів
  обгортаються із зазначенням імені модуля та фази, у якій стався збій).
- **Збій у `onStop`** — завершення роботи триває. Помилка записується в
  журнал із зазначенням імені провайдера, у якого стався збій; далі
  виконується `onStop` наступного провайдера. Невдалий `onStop` не повинен
  залишати заблокованими ресурси, які утримують інші провайдери.
- **Збій у `onDestroy`** — так само, як і в `onStop`. Поетапне завершення
  роботи в будь-якому разі має жорсткий тайм-аут; див.
  [Завершення роботи](./shutdown.md).

## Хуки життєвого циклу на рівні застосунку {#application-level-lifecycle-hooks}

Інтерфейс `IApplication` також надає прості методи реєстрації для
разових (ad-hoc) хуків (не прив'язаних до конкретного провайдера):

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Вони корисні для налаштування на рівні застосунку, яке не належить
жодному окремому модулю (наприклад, зв'язування стороннього SDK).

## Антипатерни {#anti-patterns}

- **Цикли очікування (sleep loops) у хуках життєвого циклу.** Якщо ви пишете
  `while (!this.ready) await sleep(100)`, ви інвертуєте залежність. Зробіть
  компонент, який забезпечує готовність, залежністю цього провайдера —
  фреймворк сам вибудує потрібну послідовність.
- **Спільний стан між провайдерами в `onInit`.** Читання стану іншого
  провайдера під час `onInit` є невизначеною поведінкою — інший провайдер
  може ще не завершити власний `onInit`. За потреби роботи зі станом між
  провайдерами використовуйте `onStart`.
- **Викидання винятків для умов, які допускають повторну спробу.** Викинута
  помилка перериває запуск. Якщо база даних тимчасово недоступна під час
  старту, у `onStart` слід повторювати спроби з відстроченням (використовуйте
  допоміжну функцію `computeBackoff` із `@omnitron-dev/titan/utils`), а не
  аварійно завершувати процес.
- **Координація автономного завершення роботи.** Під час запуску воркерів поза
  `Application` використовуйте `LifecycleController` із
  `@omnitron-dev/titan/lifecycle` напряму — див.
  [Плавне завершення роботи](./shutdown.md#standalone-lifecycle-controller).
- **Забутий `onStop`.** Усе, що ви відкрили в `onStart`, потрібно закрити в
  `onStop`. Фреймворк не може самостійно звільнити файлові дескриптори,
  сокети або дескриптори таймерів.
