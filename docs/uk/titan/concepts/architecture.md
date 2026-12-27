---
sidebar_position: 2
id: "uk/titan/concepts/architecture"
slug: "/uk/docs/titan/concepts/architecture"
title: "Архітектура"
description: "Підсистеми, межі та розподіл відповідальності під час виконання."
locale: "uk"
canonicalId: "titan/concepts/architecture"
canonicalSha256: "bace854d1d59d58c"
---

# Архітектура {#architecture}

Titan — це оркестратор над дев'ятьма вузькоспеціалізованими підсистемами. Кожна підсистема має одну зону відповідальності, одну точку входу та типізований контракт з іншими підсистемами. Розуміння цих меж робить роботу з фреймворком значно зрозумілішою.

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

Кожен блок на діаграмі — це реальний тип із задокументованим публічним інтерфейсом. Жоден із них не знає про інші напряму, окрім як через контракти, оголошені в `src/types/`.

## Відповідальність підсистем {#subsystem-responsibilities}

### Початкове завантаження (`Application.create`, `.start`, `.stop`) {#bootstrap-applicationcreate-start-stop}

Шар початкового завантаження є єдиною точкою входу. Він виконує три дії — і нічого більше:

1. Будує **Контейнер** (див. DI нижче).
2. Розв'язує та інстанціює **Реєстр модулів** (див. Модулі нижче).
3. Передає керування скінченному автомату **Життєвого циклу**.

Після завершення початкового завантаження об'єкт `Application` виступає фасадом — він зберігає посилання на інші підсистеми та відкриває їхні можливості через невелику публічну поверхню API (`use`, `resolve`, `on`, `emit`, `config`).

→ Довідник: [Початкове завантаження застосунку](../application/bootstrap.md)

### Скінченний автомат життєвого циклу {#lifecycle-state-machine}

Керує переходами між станами (`created → starting → started → stopping → stopped`) і викликає хуки в **порядку залежностей** на кожному переході. Відповідає за тайм-аути, правила паралельності та гарантію примусового завершення.

Стани. Публічна властивість `app.state` повертає перелік **`ApplicationState`** — шість значень, узагальнену вісь, крізь яку проходить ядро:

| `ApplicationState` | Значення                                                            |
| ------------------ | ------------------------------------------------------------------- |
| `created`          | Контейнер побудовано, жодного хука ще не викликано                  |
| `starting`         | Виконується послідовність запуску (хуки `onStart` + старт модулів)  |
| `started`          | Запуск завершено; сервісні інтерфейси активні                       |
| `stopping`         | Виконується послідовність зупинки (зворотний порядок залежностей)   |
| `stopped`          | Зупинку завершено                                                   |
| `failed`           | На одній із фаз виник виняток; застосунок у зіпсованому стані       |

Окремий, детальніший перелік **`LifecycleState`** (`created`, `initializing`, `initialized`, `starting`, `running`, `stopping`, `stopped`, `shuttingDown`, `error`) доступний через `getProcessMetrics().state` для діагностики. Не плутайте їх: `app.state` має тип `ApplicationState`.

→ Довідник: [Життєвий цикл](../application/lifecycle.md), [Завершення роботи](../application/shutdown.md)

### Шина подій {#event-bus}

Розсилає події фреймворку (`module:registered`, `config:changed`, `lifecycle:phase`, `shutdown:complete` тощо) підписникам, зареєстрованим через `app.on(event, handler)`. Назви подій беруться з переліку `ApplicationEvent`; повний список і корисне навантаження кожної події дивіться у [Події застосунку](../application/events.md).

→ Довідник: [Події застосунку](../application/events.md)

### Реєстр модулів {#module-registry}

Знає про кожен модуль, завантажений у застосунок. Обчислює граф залежностей між модулями. Виявляє циклічні імпорти. Керує впорядкованою ініціалізацією.

Модуль — це статичний або динамічний дескриптор:

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

→ Довідник: [Модулі](../modules-system/defining-modules.md), [Динамічні модулі](../modules-system/dynamic-modules.md)

### Сховище конфігурації {#config-store}

Типізоване, багатошарове джерело конфігурації з підтримкою гарячого перезавантаження. Кілька джерел об'єднуються із семантикою глибокого злиття (deep merge); для кожного ключа перемагає останнє джерело. Валідатори застосовуються до окремого джерела або глобально.

→ Довідник: [Конфігурація](../configuration/overview.md)

### Агрегатор стану справності {#health-aggregator}

Агрегує перевірки справності від зареєстрованих індикаторів (база даних, redis, місце на диску, власні індикатори). Формує єдиний `IHealthStatus` (`healthy | degraded | unhealthy`) разом із деталями щодо кожного індикатора. Використовується ендпоїнтом `/healthz`, балансувальниками навантаження та оркестратором Omnitron.

→ Довідник: [Стан справності](../application/health.md)

### Координатор завершення роботи {#shutdown-coordinator}

Поетапне коректне завершення роботи. Задачі оголошують пріоритет, тайм-аут і прапорець критичності; пріоритет розподіляється в одну з трьох фаз (`pre-stop → stop-runtime → dispose`). Координатор виконує кожну фазу до завершення (або до вичерпання тайм-ауту), після чого переходить до наступної. Після останньої фази відбувається примусовий вихід.

→ Довідник: [Завершення роботи](../application/shutdown.md)

### Хост процесу {#process-host}

Прив'язує сигнали ОС (`SIGTERM`, `SIGINT`, `SIGHUP`), налаштовує обробники неперехоплених винятків і необроблених відхилень промісів (`uncaught exception` / `unhandled rejection`) та надає метрики середовища виконання (`uptime`, `memoryUsage`, `cpuUsage`, `pid`). Вимкніть через `disableGracefulShutdown: true`, якщо ви вбудовуєте Titan у більший процес.

### Публікатор сервісів {#service-exposer}

Міст між DI-контейнером і Netron. Коли розв'язується провайдер із декоратором `@Service`, Публікатор сервісів реєструє його в активному `LocalPeer` Netron, завдяки чому його методи з декоратором `@Public` стають доступними для виклику мережею.

→ Довідник: [Сервіси Netron](../netron/services.md)

## Два шари RPC {#the-two-rpc-layers}

Netron має два шари проміжного ПЗ (middleware), які легко сплутати:

- **DI middleware** — обгортає **розв'язання в контейнері**. Виконується під час конструювання. Використовується для наскрізних задач графу об'єктів (логування інстанціювання, повторні спроби при помилці конструювання, кешування розв'язаних екземплярів).
- **RPC middleware** — обгортає **виклики Netron**. Виконується на кожен виклик. Використовується для наскрізних мережевих задач (автентифікація, обмеження частоти запитів, трасування, налаштування серіалізації).

Вони незалежні. Типовий застосунок використовує жоден, один або обидва шари залежно від своїх потреб.

→ Довідник: [DI Middleware](../di/middleware.md), [RPC Middleware](../netron/middleware.md)

## Що де розташовано {#what-lives-where}

| Призначення                              | Підшлях                                        |
| ---------------------------------------- | ---------------------------------------------- |
| Застосунок і життєвий цикл               | `@omnitron-dev/titan/application`              |
| Інтерфейси життєвого циклу               | `@omnitron-dev/titan/lifecycle`                |
| DI-контейнер (Nexus)                     | `@omnitron-dev/titan/nexus`                    |
| Декоратори                               | `@omnitron-dev/titan/decorators`               |
| Валідація                                | `@omnitron-dev/titan/validation`               |
| Помилки                                  | `@omnitron-dev/titan/errors`                   |
| Netron RPC                               | `@omnitron-dev/titan/netron`                   |
| Транспорти (підшляхи під netron)         | `…/netron/transport/{http,websocket,tcp,unix}` |
| Автентифікація (підшлях під netron)      | `…/netron/auth`                                |
| Багатобекендність                        | `…/netron/multi-backend`                       |
| Модуль конфігурації                      | `@omnitron-dev/titan/module/config`            |
| Модуль логування                         | `@omnitron-dev/titan/module/logger`            |
| Трасування                               | `@omnitron-dev/titan/tracing`                  |
| Допоміжні засоби відмовостійкості        | `@omnitron-dev/titan/utils`                    |

Ці підшляхи є стабільними. Корінь пакета (без підшляху) реекспортує навмисно обмежену поверхню API — DI-декоратори, `Application`, `startApp`/`createApp`, токени — і **не** містить решту. `@Public`, `@Validate`, `@Timeout`, `@RateLimit` і `@Cache` належать до вісімнадцяти декораторів, доступних лише з `@omnitron-dev/titan/decorators`; `OnStart`/`OnStop` походять з `@omnitron-dev/titan/application`. Обирайте підшлях першим: саме там насправді живе символ, і це робить бандл компактнішим.

## Межі між підсистемами {#boundaries-between-subsystems}

Межі — це не просто архітектурні діаграми, а конкретні правила, які фреймворк забезпечує примусово:

- **Ядро Application ніколи не володіє бізнес-станом.** Воно володіє метаданими про модулі, провайдери та життєвий цикл. Бізнес-стан зберігається у ваших сервісах, якими володіє контейнер.
- **Контейнер ніколи не знає про Netron.** Сервіси, які мають декоратор `@Service`, також реєструються в Netron, але контейнер трактує їх як звичайні провайдери.
- **Netron ніколи не знає про вашу бізнес-логіку.** Він диспетчеризує виклики до методів. Методи написані на звичайному TypeScript; вони не знають, що їх викликають мережею.
- **Модулі ніколи не викликають один одного напряму.** Модулі імпортують і експортують *провайдери*. Саме провайдери інжектуються. Екземпляр модуля — це пасивний дескриптор, а не адресований об'єкт.

Саме завдяки цим межам Titan так легко тестувати: ви можете замінити будь-яку підсистему ізольовано. Ви можете замокати контейнер. Ви можете запуститися без Netron. Ви можете підключити фіктивний транспорт для наскрізних (end-to-end) тестів без сокетів.
