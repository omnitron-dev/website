---
sidebar_position: 1
id: "ru/titan/application/bootstrap"
slug: "/ru/docs/titan/application/bootstrap"
title: "Начальная загрузка"
description: "Как на самом деле работают Application.create и start."
locale: "ru"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "889eca110e40f07d"
---

# Начальная загрузка {#bootstrap}

Начальная загрузка — это связующее звено между состоянием «у меня есть класс» и «у меня есть работающий сервис». Она состоит из трёх шагов, выполняемых в строгом порядке.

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

Доступны две перегрузки:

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
> `@omnitron-dev/titan/application` экспортируют одну и ту же тонкую
> синхронную обёртку `createApp` над конструктором (`new Application(options)`).
> Она **не** регистрирует главный модуль, базовые модули и не запускает
> автообнаружение — всё это происходит внутри асинхронной фабрики
> `Application.create` (или лениво во время вызова `start()`). Используйте
> `Application.create({ modules: [...] })`, когда вам нужно настроить все
> связи заранее.

Что происходит внутри `create`:

1. **Экземпляр приложения** — `new Application(options)` создаёт экземпляр
   вместе с его контейнером, конечным автоматом жизненного цикла, реестром
   модулей и координатором завершения работы.
2. **Регистрация главного модуля** — если вы передали класс модуля первым
   аргументом, он регистрируется.
3. **Базовые модули** — если не указано `disableCoreModules: true`,
   регистрируются `ConfigModule` и `LoggerModule`.
4. **Автообнаружение** — если заданы `autoDiscovery: true` или `scanPaths`,
   модули обнаруживаются в файловой системе (по умолчанию отключено).
5. **Дополнительные модули** — далее регистрируется всё из `options.modules`,
   а всё из `options.imports` импортируется по токену.
6. **Провайдеры корневого уровня** — если задан `options.providers`,
   создаётся синтетический корневой модуль, который оборачивает их и
   регистрирует каждый в контейнере.
7. **Немедленная инициализация синглтонов** — выполняется
   `container.eagerlyInitialize()`, чтобы межмодульные зависимости можно было
   разрешить к моменту срабатывания хуков жизненного цикла.

После возврата управления из `create` контейнер полностью настроен, однако
**ни один хук жизненного цикла ещё не сработал**. Текущее состояние —
`Created`.

## Шаг 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

Что происходит по порядку:

1. **Переход состояния** — `Created → Starting`. Управление переходит к
   конечному автомату жизненного цикла.
2. **Фаза `onInit` (провайдеры)** — каждый провайдер, реализующий `OnInit`
   (или имеющий метод `@PostConstruct`), запускается в **порядке зависимостей**.
3. **Фаза `onStart` (модули и хуки приложения)** — каждый зарегистрированный
   класс `@Module`, реализующий `onStart(app)`, запускается в порядке
   зависимостей модулей, после чего выполняются колбэки `app.onStart()`.
   (Nexus DI **не** вызывает `onStart()` у отдельных провайдеров
   `@Injectable()` / `@Service()` — подробнее см. в разделе
   [Жизненный цикл](./lifecycle.md).)
4. **Переход состояния** — `Starting → Started`.

После завершения промиса `start` провайдеры уже выполнили `onInit`, а модули
выполнили `onStart`. Приложение **запущено и работает**.

> **Примечание о реализации.** Описанные выше фазы — это *контракт*,
> который гарантирует фреймворк, а не буквальное построчное отражение
> порядка вызовов внутри `_doStart`. На практике контейнер Nexus запускает
> большинство хуков `onInit` / `@PostConstruct` у провайдеров во время
> немедленной инициализации синглтонов внутри `Application.create` (а
> финальный проход `container.initialize()` выполняется в конце `start`),
> тогда как модульные хуки `onStart` выполняются во время `start`. На что
> вы можете точно полагаться: `onInit` провайдера завершается до его
> собственного `onStart`, и обе фазы соблюдают порядок зависимостей. Не
> закладывайтесь на абсолютное чередование во времени фаз несвязанных между
> собой провайдеров.

Сбой на любой фазе прерывает запуск, откатывает модули, дошедшие до
`onStart` (в обратном порядке), через их метод `onStop`, освобождает
контейнер, переводит приложение в состояние `Failed` и отклоняет промис с
исходной ошибкой.

## Шаг 3 — работа приложения {#step-3--running}

Между `start` и `stop` само приложение практически ничего не делает. Ядро
ожидает, отслеживая:

- Вызов `stop()`.
- Связанный сигнал ОС (`SIGTERM`, `SIGINT`, `SIGHUP`).
- Непойманное исключение или необработанное отклонение промиса (настраивается).

Когда срабатывает одно из этих событий, ядро переходит в состояние `Stopping`
и запускает координатор завершения работы (см.
[Завершение работы](./shutdown.md)).

## Полезные варианты {#useful-variants}

### `createAndStartApp` — когда нужны оба вызова сразу {#createandstartapp--when-you-want-both-calls-together}

```typescript
import { createAndStartApp } from '@omnitron-dev/titan';

const app = await createAndStartApp({
  name:    'my-app',
  version: '1.0.0',
  modules: [AppModule],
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

Эта функция вызывает `createApp(...)`, регистрирует все модули из списка
через `app.use()`, а затем ожидает завершения `app.start()`. Используйте её,
когда вам не нужно промежуточное состояние `Created`.

### `titan()` — простейшая точка входа {#titan--the-simplest-entry-point}

Упрощённый API в `@omnitron-dev/titan/application` (экспорт по умолчанию из
`@omnitron-dev/titan/application`; корень пакета `@omnitron-dev/titan` не
имеет экспорта по умолчанию) оборачивает всё воедино:

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or a bare config, which builds the module for you:
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

Разумные значения по умолчанию: красивое логирование в режиме разработки,
JSON в продакшене, включённое корректное завершение работы, настроенные пути
сканирования. Используйте для прототипов и небольших приложений; для
продакшен-стеков вызывайте `Application.create` явно, чтобы конфигурация была
наглядной.

## Диагностика начальной загрузки {#bootstrap-diagnostics}

Задайте `debug: true` или `logging: { level: 'debug' }`, чтобы видеть каждую
фазу в структурированных логах. Ориентируйтесь на поля `phase` и `provider`,
чтобы отслеживать порядок выполнения жизненного цикла.

## Антипаттерны {#anti-patterns}

- **Двойной вызов `start`.** После первого успешного запуска повторный вызов
  ничего не делает, однако опора на идемпотентность скрывает ошибки.
- **Логирование из конструкторов.** Конструкторы выполняются на этапе
  разрешения зависимостей в контейнере, ещё до полноценного запуска
  `LoggerModule`. Вместо этого используйте `onInit` или `onStart`.
- **Открытие соединений в конструкторах.** Конструкторы должны быть лёгкими
  и быстрыми. Открывайте ресурсоёмкие подключения в `onStart`.
- **Перехват ошибок `start` с продолжением работы.** Неудачный вызов `start`
  оставляет приложение в состоянии `Failed`. Пробросьте ошибку дальше и
  позвольте супервизору перезапустить процесс.
