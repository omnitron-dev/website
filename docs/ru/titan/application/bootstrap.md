---
sidebar_position: 1
id: "ru/titan/application/bootstrap"
slug: "/ru/docs/titan/application/bootstrap"
title: "Начальная загрузка"
description: "Как на самом деле работают Application.create и start."
locale: "ru"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "e0ab2ddf1214640a"
---

# Начальная загрузка {#bootstrap}

Начальная загрузка (bootstrap) — это мост между «у меня есть класс» и «у меня
работает сервис». Три шага, именно в таком порядке.

```mermaid
sequenceDiagram
  participant Code as Your code
  participant App as Application
  participant Cont as Container
  participant Mods as Modules
  participant Prov as Providers
  participant Net as Netron / Transports

  Code->>App: Application.create({ modules: [AppModule] })
  App->>Cont: new Container()
  App->>Mods: register core + AppModule + transitive imports
  Mods->>Cont: register providers
  Cont->>Cont: analyse graph, detect cycles
  App->>Prov: eagerly init singletons
  App-->>Code: Application (state: Created)

  Code->>App: app.start()
  App->>Prov: onInit (dep order)
  App->>Prov: onStart (dep order)
  App->>Net: bind transports (if configured)
  App-->>Code: state: Started
```

## Шаг 1 — `Application.create(...)` {#step-1--applicationcreate}

Две перегрузки:

```typescript
// Form 1: module-first.
Application.create(AppModule, options?)

// Form 2: options-only — matches the canonical README example.
Application.create({ modules: [AppModule], ...otherOptions })
```

Связанные вспомогательные функции:

```typescript
import { createApp, createAndStartApp } from '@omnitron-dev/titan';

createApp           // sync new Application(options) — constructor only;
                    // core/extra modules register lazily on start()
createAndStartApp   // create + start in one call (see Step 2)
```

> **`createApp` — это не `Application.create`.** И корень пакета, и
> `@omnitron-dev/titan/application` экспортируют одну и ту же тонкую синхронную
> обёртку `createApp` над конструктором (`new Application(options)`). Она **не**
> регистрирует главный модуль, базовые модули и не запускает автообнаружение —
> всё это происходит внутри асинхронной фабрики `Application.create` (или лениво
> во время `start()`). Используйте `Application.create({ modules: [...] })`,
> когда вам нужно полное связывание сразу.

Что происходит внутри `create`:

1. **Экземпляр приложения** — `new Application(options)` создаёт экземпляр
   с его контейнером, конечным автоматом жизненного цикла, реестром модулей и
   координатором завершения работы.
2. **Регистрация главного модуля** — если вы передали класс модуля первым
   аргументом, он регистрируется.
3. **Базовые сервисы** — если не указано `disableCoreModules: true`,
   регистрируются `ConfigModule`, `LoggerModule`, **а также** синглтон-экземпляр
   `Netron` (`NETRON_TOKEN`, настроенный из `config.netron`).
4. **Автообнаружение** — если задано `autoDiscovery: true` или `scanPaths`,
   модули обнаруживаются в файловой системе (по умолчанию отключено).
5. **Дополнительные модули** — далее регистрируется всё из `options.modules`;
   всё из `options.imports` импортируется по токену.
6. **Провайдеры корневого уровня** — если задан `options.providers`, каждый
   кортеж `[token, providerDef]` регистрируется напрямую в контейнере (без
   `{ override: true }`, поэтому конфликт с токеном существующего модуля
   выбрасывает `DuplicateRegistrationError`).
7. **Немедленная инициализация синглтонов** — выполняется
   `container.eagerlyInitialize()`, который разрешает eager-синглтоны (запуская
   их хуки `@PostConstruct` / `onInit()` прямо здесь — если `onInit()`
   eager-провайдера выбрасывает ошибку, сама `Application.create()` завершается
   с отклонением промиса ещё до вызова `app.start()`).

После возврата из `create` контейнер уже связан, а eager-провайдеры
инициализированы, тогда как хуки модулей `onStart` ещё не сработали.
Состояние приложения — `Created`.

## Шаг 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

Что происходит, по порядку:

1. **Переход состояния** — `Created → Starting`. Управление берёт на себя
   конечный автомат жизненного цикла.
2. **Фаза `onInit` (провайдеры)** — eager-синглтон-провайдеры уже выполнили
   `onInit` / `@PostConstruct` по принципу fail-fast в **порядке зависимостей**
   во время `eagerlyInitialize()` внутри `Application.create()`; в конце `start()`
   вызов `container.initialize()` проходит по оставшимся неинициализированным
   хукам конкурентно через `Promise.all` (перехватывая и логируя ошибки хуков,
   не прерывая запуск).
3. **Фаза `onStart` (модули и хуки приложения)** — каждый зарегистрированный
   класс `@Module`, реализующий `onStart(app)`, запускается в порядке
   зависимостей модулей, а затем выполняются колбэки `app.onStart()`. (Nexus DI
   **не** вызывает `onStart()` у отдельных провайдеров `@Injectable()` /
   `@Service()` — см. [Жизненный цикл](./lifecycle.md).)
4. **Переход состояния** — `Starting → Started`.

После завершения `start` провайдеры выполнили `onInit`, а модули выполнили
`onStart`. Приложение **работает**.

> **Примечание о реализации.** Запуск `onInit` / `@PostConstruct` провайдеров
> в порядке зависимостей с быстрым отказом (fail-fast) выполняется во время
> `eagerlyInitialize()` в `Application.create()`, тогда как проход
> `container.initialize()` в конце `start()` вызывает все оставшиеся
> неинициализированные хуки конкурентно через `Promise.all` и логирует ошибки,
> не прерывая запуск. Хуки модулей `onStart(app)` выполняются последовательно
> в порядке зависимостей во время `start()`. На что можно полагаться:
> eager-синглтоны завершают `onInit` в порядке зависимостей до того, как
> запустится `onStart` любого модуля. Не полагайтесь на точное взаимное
> чередование по времени выполнения фаз у несвязанных провайдеров.

Сбой на любой фазе прерывает запуск, откатывает модули, дошедшие до `onStart`
(в обратном порядке), через их `onStop`, освобождает контейнер, переводит
приложение в состояние `Failed` и отклоняет промис с исходной ошибкой.

## Шаг 3 — работа приложения {#step-3--running}

Между `start` и `stop` само приложение почти ничего не делает. Ядро ожидает,
отслеживая:

- Вызов `stop()`.
- Привязанный сигнал ОС (`SIGTERM`, `SIGINT`, `SIGHUP`).
- Неперехваченное исключение или необработанный отказ промиса (настраивается).

Когда срабатывает одно из этих событий, ядро переходит в состояние `Stopping` и
запускает координатор завершения работы (см. [Завершение работы](./shutdown.md)).

## Полезные варианты {#useful-variants}

### `createAndStartApp` — когда нужны оба вызова сразу {#createandstartapp--when-you-want-both-calls-together}

```typescript
import { createAndStartApp } from '@omnitron-dev/titan';

const app = await createAndStartApp({
  name:    'my-app',
  version: '1.0.0',
  modules: [new AppModule()], // IModule instances; for @Module classes/dynamic modules use Application.create({ modules: [AppModule] })
});
```

Сигнатура (из актуального исходного кода):

```typescript
createAndStartApp(options?: {
  name?:    string;
  version?: string;
  config?:  any;
  modules?: IModule[];
}): Promise<IApplication>;
```

Эта функция вызывает `createApp(...)`, регистрирует каждый экземпляр `IModule` из
списка через `app.use()`, а затем ожидает завершения `app.start()`. Передавайте
сюда уже созданные объекты `IModule` (не конструкторы классов); для классов с
декоратором `@Module` или динамических модулей (`forRoot()`) используйте
`Application.create({ modules: [AppModule] })`, а затем `await app.start()`.
Используйте `createAndStartApp`, когда у вас есть экземпляры `IModule` и вам не
нужно промежуточное состояние `Created`.

### `titan()` — простейшая точка входа {#titan--the-simplest-entry-point}

Simple API в `@omnitron-dev/titan/application` (экспорт по умолчанию из
`@omnitron-dev/titan/application`; корень пакета `@omnitron-dev/titan` не имеет
экспорта по умолчанию) оборачивает всё воедино:

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or shortcut options (normalizes port/redis/db and starts with modules: [] and autoDiscovery: true):
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

Разумные значения по умолчанию: форматированные логи в режиме разработки, JSON в
продакшене, включённое плавное завершение работы (graceful shutdown), настроенные
пути сканирования. Используйте для прототипов и небольших приложений; для
продакшен-стеков используйте `Application.create` явно, чтобы конфигурация была
прозрачной.

## Диагностика начальной загрузки {#bootstrap-diagnostics}

Установите `debug: true` или `logging: { level: 'debug' }`, чтобы видеть каждую
фазу в структурированном журнале. Обращайте внимание на поля `phase` и
`provider` для отслеживания порядка жизненного цикла.

## Антипаттерны {#anti-patterns}

- **Двойной вызов `start`.** Когда `app.state === 'started'`, повторный вызов
  `app.start()` выбрасывает `Conflict` (`409` —
  `'Application is already started or starting'`); только конкурентные вызовы,
  пока приложение ещё находится в `Starting`, объединяются вокруг выполняющегося
  промиса запуска.
- **Логирование из конструкторов.** Конструкторы выполняются во время
  разрешения зависимостей в контейнере, ещё до полного запуска `LoggerModule`.
  Вместо этого используйте `onInit` или `onStart`.
- **Открытие соединений в конструкторах.** Конструкторы должны быть лёгкими.
  Открывайте ресурсоёмкие подключения в `onStart`.
- **Перехват ошибок `start` и продолжение работы.** Неудачный `start` оставляет
  приложение в состоянии `Failed`. Пробрасывайте ошибку дальше и позвольте
  супервизору перезапустить процесс.
