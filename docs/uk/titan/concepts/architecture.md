---
sidebar_position: 2
id: "uk/titan/concepts/architecture"
slug: "/uk/docs/titan/concepts/architecture"
title: "Архітектура"
description: "Підсистеми, межі між ними та розподіл відповідальності під час виконання."
locale: "uk"
canonicalId: "titan/concepts/architecture"
canonicalSha256: "69e1df91671c893a"
---

# Архітектура {#architecture}

Titan — це оркестратор над дев'ятьма сфокусованими підсистемами. Кожна підсистема
має одну зону відповідальності, одну точку входу та типізований контракт з
іншими. Розуміння цих меж робить фреймворк значно простішим для осмислення.

## Дев'ять підсистем {#the-nine-subsystems}

```mermaid
flowchart TB
  Client[Client / CLI / Console]

  subgraph App["Application Kernel"]
    direction TB
    Bootstrap["Bootstrap<br/>(create + start)"]
    Lifecycle["Lifecycle State Machine"]
    EventBus["Event Bus"]
    ModuleRegistry["Module Registry"]
    ConfigStore["Config Store"]
    HealthAggregator["Health Aggregator"]
    ShutdownCoord["Shutdown Coordinator"]
    ProcessHost["Process Host<br/>(signals, exit)"]
    ServiceExposer["Service Exposer<br/>(Netron binding)"]
  end

  subgraph DI["Nexus DI Container"]
    Providers[Providers]
    Scopes[Scopes]
    Middleware[DI Middleware]
  end

  subgraph Netron["Netron RPC"]
    Services["@Service classes"]
    Transports[Transports]
    NetMiddleware[RPC Middleware]
  end

  Client --> Transports
  Bootstrap --> ModuleRegistry --> DI
  Lifecycle --> ModuleRegistry
  ServiceExposer --> Netron
  DI --> Services
  Transports --> NetMiddleware --> Services
```

Кожен блок на діаграмі є реальним типом із задокументованим публічним
інтерфейсом. Жоден із них не знає про інші інакше, ніж через
контракти, оголошені в `src/types/`.

## Відповідальність підсистем {#subsystem-responsibilities}

### Початкове завантаження (`Application.create`, `.start`, `.stop`) {#bootstrap-applicationcreate-start-stop}

Рівень початкового завантаження є єдиною точкою входу. Він виконує три дії та
нічого більше:

1. Будує **контейнер** (див. DI нижче).
2. Розв'язує та створює екземпляр **реєстру модулів** (див. Модулі нижче).
3. Передає керування скінченному автомату **життєвого циклу**.

Після завершення початкового завантаження об'єкт `Application` є фасадом — він
зберігає посилання на інші підсистеми та надає їхні можливості через невеликий
публічний інтерфейс (`use`, `resolve`, `on`, `emit`, `config`).

→ Довідка: [Початкове завантаження застосунку](../application/bootstrap.md)

### Скінченний автомат життєвого циклу {#lifecycle-state-machine}

Керує переходами між станами (`created → starting → started →
stopping → stopped`) та викликає хуки в **порядку залежностей** на кожному
переході. Відповідає за тайм-аути, правила паралелізму та гарантію
примусового завершення.

Стани. Публічна властивість `app.state` повертає перелік **`ApplicationState`** —
шість значень, грубу вісь станів, через які проходить ядро:

| `ApplicationState` | Значення                                                                   |
| ------------------ | -------------------------------------------------------------------------- |
| `created`          | Контейнер побудовано, жодного хука ще не викликано                         |
| `starting`         | Виконується послідовність запуску (хуки `onStart` + запуск модулів)        |
| `started`          | Запуск завершено; сервісні інтерфейси активні                              |
| `stopping`         | Виконується послідовність зупинки (у зворотному порядку залежностей)       |
| `stopped`          | Зупинку завершено                                                          |
| `failed`           | На одній із фаз виникла помилка; застосунок перебуває в пошкодженому стані |

Окремий, детальніший перелік **`LifecycleState`** (`created`,
`initializing`, `initialized`, `starting`, `running`, `stopping`,
`stopped`, `shuttingDown`, `error`) надається через
`getProcessMetrics().state` для діагностики. Не плутайте ці два переліки:
`app.state` має тип `ApplicationState`.

→ Довідка: [Життєвий цикл](../application/lifecycle.md), [Завершення роботи](../application/shutdown.md)

### Шина подій {#event-bus}

Розсилає події фреймворку (`module:registered`, `config:changed`,
`lifecycle:phase`, `shutdown:complete` тощо) підписникам, зареєстрованим
через `app.on(event, handler)`. Назви подій походять із переліку
`ApplicationEvent`; повний список і корисне навантаження кожної з них див. у
розділі [Події застосунку](../application/events.md).

→ Довідка: [Події застосунку](../application/events.md)

### Реєстр модулів {#module-registry}

Знає про кожен модуль, завантажений у застосунок. Обчислює граф
залежностей між модулями. Виявляє циклічні імпорти. Керує
впорядкованою ініціалізацією.

Модуль — це статичний або динамічний дескриптор:

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

→ Довідка: [Модулі](../modules-system/defining-modules.md), [Динамічні модулі](../modules-system/dynamic-modules.md)

### Сховище конфігурації {#config-store}

Типізоване, багатошарове джерело конфігурації з підтримкою гарячого перезавантаження. Кілька джерел
об'єднуються із семантикою глибокого злиття; для кожного ключа перемагає останнє джерело.
Валідатори застосовуються на рівні окремого джерела або глобально.

→ Довідка: [Конфігурація](../configuration/overview.md)

### Агрегатор стану здоров'я {#health-aggregator}

Агрегує перевірки стану від зареєстрованих індикаторів (база даних, redis,
місце на диску, користувацькі). Повертає єдиний статус `IHealthStatus` (`healthy |
degraded | unhealthy`) разом із деталями щодо кожного індикатора. Використовується кінцевою точкою `/healthz`,
балансувальниками навантаження та оркестратором Omnitron.

→ Довідка: [Стан здоров'я](../application/health.md)

### Координатор завершення роботи {#shutdown-coordinator}

Поетапне коректне завершення роботи. Задачі оголошують пріоритет, тайм-аут і
прапорець критичності; пріоритет розподіляється в одну з трьох фаз
(`pre-stop → stop-runtime → dispose`). Якщо спливає термін виконання будь-якої фази чи задачі,
`LifecycleController` негайно перериває завершення роботи з помилкою `LifecycleTimeoutError`,
не переходячи до наступних фаз, тоді як глобальний сторожовий таймер забезпечує
примусовий вихід.

→ Довідка: [Завершення роботи](../application/shutdown.md)

### Хост процесу {#process-host}

Прив'язує сигнали ОС (`SIGTERM`, `SIGINT`, `SIGHUP`), налаштовує обробники неперехоплених
винятків і необроблених відхилень промісів, а також надає метрики часу виконання
(`uptime`, `memoryUsage`, `cpuUsage`, `pid`). Вимкніть прив'язку сигналів ОС і фатальних
помилок за допомогою `processHandlers: false`, якщо ви вбудовуєте Titan у більший процес або
тестове середовище (параметр `disableGracefulShutdown: true` є окремим і лише пропускає
додавання стандартних задач завершення роботи).

### Публікатор сервісів {#service-exposer}

Міст між DI-контейнером і Netron. Коли розв'язується провайдер, позначений
декоратором `@Service`, публікатор сервісів реєструє його в запущеному
`LocalPeer` Netron, щоб його методи `@Public` ставали доступними для виклику по мережі.

→ Довідка: [Сервіси Netron](../netron/services.md)

## Два рівні RPC {#the-two-rpc-layers}

Netron має два рівні проміжного ПЗ, які легко сплутати:

- **Проміжне ПЗ DI** — обгортає **розв'язання в контейнері**. Виконується під час
  конструювання. Використовується для наскрізних задач графа об'єктів
  (логування створення екземплярів, повторні спроби в разі помилки конструювання,
  кешування розв'язаних екземплярів).
- **Проміжне ПЗ RPC** — обгортає **виклики Netron**. Виконується для кожного виклику.
  Використовується для наскрізних мережевих задач (автентифікація, обмеження частоти запитів,
  трасування, налаштування серіалізації).

Вони незалежні одне від одного. Типовий застосунок не використовує жодного, використовує одне
або обидва — залежно від потреб.

→ Довідка: [Проміжне ПЗ DI](../di/middleware.md), [Проміжне ПЗ RPC](../netron/middleware.md)

## Де що знаходиться {#what-lives-where}

| Призначення                                                                                                            | Підшлях                                       |
| ---------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| Застосунок і хуки життєвого циклу (`OnInit`, `OnStart`, `OnStop`, `OnDestroy`)                                         | `@omnitron-dev/titan/application`             |
| Поетапне завершення роботи й контроль підготовленої роботи (`LifecycleController`, `LifecycleTimeoutError`, `bucketOf`, `PreparedWork`) | `@omnitron-dev/titan/lifecycle`               |
| Спільні базові інтерфейси (`ILifecycle`, `IApplication`, `IApplicationOptions`)                                        | `@omnitron-dev/titan/types`                   |
| DI-контейнер (Nexus)                                                                                                   | `@omnitron-dev/titan/nexus`                   |
| Декоратори                                                                                                             | `@omnitron-dev/titan/decorators`              |
| Валідація                                                                                                              | `@omnitron-dev/titan/validation`              |
| Помилки                                                                                                                | `@omnitron-dev/titan/errors`                  |
| Netron RPC                                                                                                             | `@omnitron-dev/titan/netron`                  |
| Транспорти (підшляхи всередині netron)                                                                                 | `…/netron/transport/{http,websocket,tcp,unix}` |
| Автентифікація (підшлях всередині netron)                                                                              | `…/netron/auth`                               |
| Мультибекенд                                                                                                           | `…/netron/multi-backend`                      |
| Модуль конфігурації                                                                                                    | `@omnitron-dev/titan/module/config`           |
| Модуль логування                                                                                                       | `@omnitron-dev/titan/module/logger`           |
| Модуль RLS і гарди                                                                                                     | `@omnitron-dev/titan/module/rls`              |
| Діагностика                                                                                                            | `@omnitron-dev/titan/diagnostics`             |
| Трасування                                                                                                             | `@omnitron-dev/titan/tracing`                 |
| Стійкість до відмов і утиліти часу виконання                                                                           | `@omnitron-dev/titan/utils`                   |

Ці підшляхи є стабільними. Кореневий імпорт (без підшляху) повторно експортує
навмисно невеликий набір — декоратори DI, `Application`,
`startApp`/`createApp`, токени — і **не** містить решти. `@Public`,
`@Validate`, `@Timeout`, `@RateLimit` та `@Cache` входять до числа
вісімнадцяти декораторів, доступних лише з `@omnitron-dev/titan/decorators`;
`OnStart`/`OnStop` імпортуються з `@omnitron-dev/titan/application`. Насамперед
звертайтеся до підшляху: саме там фактично розташований символ, і це
робить збірку компактнішою.

## Межі між підсистемами {#boundaries-between-subsystems}

Ці межі — не просто архітектурні діаграми, а конкретні
правила, яких дотримується фреймворк:

- **Ядро Application ніколи не володіє бізнес-станом.** Воно володіє
  метаданими про модулі, провайдери та життєвий цикл. Бізнес-стан
  зберігається у ваших сервісах, якими володіє контейнер.
- **Контейнер нічого не знає про Netron.** Сервіси, позначені
  декоратором `@Service`, додатково реєструються в Netron, але
  контейнер розглядає їх як звичайні провайдери.
- **Netron нічого не знає про вашу бізнес-логіку.** Він лише маршрутизує
  виклики до методів. Самі методи написані звичайним TypeScript і
  не знають, що їх викликають по мережі.
- **Модулі ніколи не викликають один одного напряму.** Модулі імпортують та
  експортують *провайдери*. Саме провайдери підлягають впровадженню. Екземпляр
  модуля — це пасивний дескриптор, а не адресований об'єкт.

Саме завдяки цим межам Titan легко тестувати: ви можете замінити будь-яку
підсистему ізольовано. Ви можете замокати контейнер. Ви можете запуститися
без Netron. Ви можете підключити фіктивний транспорт для наскрізних тестів
без використання сокетів.
