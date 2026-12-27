---
sidebar_position: 1
id: "ru/titan/application/bootstrap"
slug: "/ru/docs/titan/application/bootstrap"
title: "Начальная загрузка"
description: "Как на самом деле работают Application.create и start."
locale: "ru"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "0fa8ebb009e6c831"
---

# Начальная загрузка {#bootstrap}

Начальная загрузка — это связующее звено между «у меня есть класс» и «у меня работает сервис». Три шага именно в таком порядке.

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

> **`createApp` — это не `Application.create`.** Функция `createApp`,
> экспортируемая из корня пакета, представляет собой тонкую синхронную
> обёртку над конструктором (`new Application(options)`). Она **не**
> регистрирует главный модуль, базовые модули и не запускает
> автообнаружение — всё это происходит внутри асинхронной фабрики
> `Application.create` (или лениво во время `start()`). Используйте
> `Application.create({ modules: [...] })`, когда вам нужна полная
> сборка зависимостей заранее. (В Simple API из
> `@omnitron-dev/titan/application` есть отдельная функция `createApp`,
> которая *действительно* привязана к `Application.create`, но
> корневой экспорт пакета — синхронный.)

Что происходит внутри `create`:

1. **Экземпляр приложения** — `new Application(options)` создаёт
   экземпляр со своим контейнером, конечным автоматом жизненного цикла,
   реестром модулей и координатором завершения работы.
2. **Регистрация главного модуля** — если вы передали класс модуля
   первым аргументом, он регистрируется.
3. **Базовые модули** — если не указано `disableCoreModules: true`,
   регистрируются `ConfigModule` и `LoggerModule`.
4. **Автообнаружение** — если задано `autoDiscovery: true` или указан
   `scanPaths`, модули обнаруживаются в файловой системе (по умолчанию
   отключено).
5. **Дополнительные модули** — далее регистрируется всё из
   `options.modules`, а всё из `options.imports` импортируется по токену.
6. **Провайдеры корневого уровня** — если задано `options.providers`,
   синтетический корневой модуль оборачивает их и регистрирует каждый
   в контейнере.
7. **Немедленная инициализация синглтонов** — выполняется
   `container.eagerlyInitialize()`, чтобы межмодульные зависимости были
   разрешимы к моменту срабатывания хуков жизненного цикла.

После возврата управления из `create` контейнер полностью собран, но
**ни один хук жизненного цикла ещё не сработал**. Состояние приложения —
`Created`.

## Шаг 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

Что происходит по порядку:

1. **Переход состояния** — `Created → Starting`. Управление переходит к
   конечному автомату жизненного цикла.
2. **Фаза `onInit`** — каждый провайдер, реализующий `OnInit` (или
   имеющий метод `@PostConstruct`), запускается в **порядке
   зависимостей**.
3. **Фаза `onStart`** — каждый провайдер, реализующий `OnStart`,
   запускается в порядке зависимостей. Именно здесь большинство модулей
   открывают внешние соединения.
4. **Переход состояния** — `Starting → Started`.

После завершения `start` у каждого провайдера уже были вызваны
`onInit` и `onStart`. Приложение **работает**.

> **Примечание о реализации.** Описанные выше фазы — это *контракт*,
> который гарантирует фреймворк, а не буквальное соответствие 1:1
> порядку вызовов внутри `_doStart`. На практике контейнер Nexus
> вызывает большинство хуков `onInit` / `@PostConstruct` провайдеров
> во время немедленной инициализации синглтонов внутри
> `Application.create` (и финального прохода `container.initialize()`
> в конце `start`), тогда как хуки модулей `onStart` выполняются во
> время `start`. На что вы можете полагаться: `onInit` провайдера
> завершается до его собственного `onStart`, и оба уважают порядок
> зависимостей. Не завязывайтесь на абсолютное чередование фаз
> несвязанных провайдеров во времени.

Сбой на любой фазе прерывает запуск, откатывает модули, дошедшие до
`onStart` (в обратном порядке), через их `onStop`, освобождает
контейнер, переводит приложение в состояние `Failed` и отклоняет промис
с исходной ошибкой.

## Шаг 3 — работа приложения {#step-3--running}

Между `start` и `stop` само приложение почти ничего не делает. Ядро
ожидает, отслеживая:

- Вызов `stop()`.
- Привязанный сигнал ОС (`SIGTERM`, `SIGINT`, `SIGHUP`).
- Неперехваченное исключение или необработанный отказ промиса
  (настраивается).

Когда срабатывает одно из этих событий, ядро переходит в состояние
`Stopping` и запускает координатор завершения работы (см.
[Завершение работы](./shutdown.md)).

## Полезные варианты {#useful-variants}

### `createAndStartApp` — когда оба вызова нужны вместе {#createandstartapp--when-you-want-both-calls-together}

```typescript
import { createAndStartApp } from '@omnitron-dev/titan';

const app = await createAndStartApp({
  name:    'my-app',
  version: '1.0.0',
  modules: [AppModule],
});
```

Сигнатура (из реального исходного кода):

```typescript
createAndStartApp(options?: {
  name?:    string;
  version?: string;
  config?:  any;
  modules?: IModule[];
}): Promise<IApplication>;
```

Эта функция вызывает `createApp(...)`, регистрирует все модули из
списка через `app.use()`, а затем ожидает `app.start()`. Используйте её,
когда вам не нужно промежуточное состояние `Created`.

### `titan()` — простейшая точка входа {#titan--the-simplest-entry-point}

Simple API в `@omnitron-dev/titan/application` (реэкспортируется как
экспорт по умолчанию этого пакета) оборачивает всё перечисленное:

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or a bare config, which builds the module for you:
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

Умные значения по умолчанию: красивое логирование в режиме разработки,
JSON в продакшене, включённое корректное завершение работы, настроенные
пути сканирования. Используйте для прототипов и небольших приложений;
для продакшен-стеков вызывайте `Application.create` явно, чтобы
конфигурация оставалась наглядной.

## Диагностика начальной загрузки {#bootstrap-diagnostics}

Задайте `debug: true` или `logging: { level: 'debug' }`, чтобы видеть
каждую фазу в структурированном логе. Для отслеживания порядка
жизненного цикла смотрите поля `phase` и `provider`.

## Антипаттерны {#anti-patterns}

- **Повторный вызов `start`.** После первого успешного запуска это
  пустая операция, но опора на идемпотентность скрывает ошибки.
- **Логирование из конструкторов.** Конструкторы выполняются во время
  разрешения зависимостей в контейнере, ещё до того, как `LoggerModule`
  полностью запустился. Используйте вместо этого `onInit` или `onStart`.
- **Открытие соединений в конструкторах.** Конструкторы должны быть
  дешёвыми. Открывайте ресурсоёмкие подключения в `onStart`.
- **Перехват ошибок `start` с продолжением работы.** Неудачный `start`
  оставляет приложение в состоянии `Failed`. Пробросьте ошибку дальше и
  позвольте супервизору перезапустить процесс.
