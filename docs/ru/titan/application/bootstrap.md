---
sidebar_position: 1
id: "ru/titan/application/bootstrap"
slug: "/ru/docs/titan/application/bootstrap"
title: "Начальная загрузка"
description: "Как на самом деле работают Application.create и start."
locale: "ru"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "03a8dc7481c1acf4"
---

# Начальная загрузка {#bootstrap}

Начальная загрузка — это связующее звено между состоянием «у меня есть класс» и «у меня работает сервис». Три шага в следующем порядке.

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

> **`createApp` — это не `Application.create`.** Как корень пакета, так и
> `@omnitron-dev/titan/application` экспортируют одну и ту же тонкую
> синхронную обёртку `createApp` над конструктором (`new Application(options)`).
> Она **не** регистрирует главный модуль и базовые модули и не запускает
> автообнаружение — всё это происходит внутри асинхронной фабрики
> `Application.create` (или лениво во время `start()`). Используйте
> `Application.create({ modules: [...] })`, если хотите сразу получить
> полностью настроенные зависимости.

Что происходит внутри `create`:

1. **Экземпляр приложения** — `new Application(options)` создаёт экземпляр
   вместе с его контейнером, конечным автоматом жизненного цикла, реестром
   модулей и координатором завершения работы.
2. **Регистрация главного модуля** — если вы передали класс модуля первым
   аргументом, он регистрируется.
3. **Базовые сервисы** — если не задано `disableCoreModules: true`,
   регистрируются `ConfigModule`, `LoggerModule`, **а также** синглтон-экземпляр
   `Netron` (`NETRON_TOKEN`, настраиваемый из `config.netron`).
4. **Автообнаружение** — если задано `autoDiscovery: true` или `scanPaths`,
   модули обнаруживаются в файловой системе (по умолчанию отключено).
5. **Дополнительные модули** — далее регистрируется всё из `options.modules`;
   всё из `options.imports` импортируется по токену.
6. **Провайдеры корневого уровня** — если задано `options.providers`, каждый
   кортеж `[token, providerDef]` регистрируется напрямую в контейнере (без
   `{ override: true }`, поэтому коллизия с токеном существующего модуля
   выбрасывает `DuplicateRegistrationError`).
7. **Немедленная инициализация синглтонов** — запускается
   `container.eagerlyInitialize()` и разрешает eager-синглтоны (вызывая их
   хуки `@PostConstruct` / `onInit()` прямо здесь — если `onInit()`
   eager-провайдера выбросит исключение, сам вызов `Application.create()`
   завершится ошибкой ещё до вызова `app.start()`).

После возврата из `create` контейнер уже связан, а eager-провайдеры
инициализированы, однако хуки `onStart` модулей ещё не сработали. Состояние
приложения — `Created`.

## Шаг 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

Что происходит, по порядку:

1. **Переход состояния** — `Created → Starting`. Управление переходит к
   конечному автомату жизненного цикла.
2. **Фаза `onInit` (провайдеры)** — каждый провайдер, реализующий `OnInit`
   (или имеющий метод `@PostConstruct`), выполняется в **порядке зависимостей**.
3. **Фаза `onStart` (модули и хуки приложения)** — каждый зарегистрированный
   класс `@Module`, реализующий `onStart(app)`, выполняется в порядке
   зависимостей модулей, после чего вызываются колбэки `app.onStart()`.
   (Nexus DI **не** вызывает `onStart()` у отдельных провайдеров
   `@Injectable()` / `@Service()` — см. [Жизненный цикл](./lifecycle.md).)
4. **Переход состояния** — `Starting → Started`.

После завершения `start` у провайдеров уже выполнен `onInit`, а у модулей —
`onStart`. Приложение **запущено и работает**.

> **Примечание о реализации.** Описанные выше фазы — это *контракт*,
> который гарантирует фреймворк, а не буквальное соответствие 1:1 порядку
> вызовов внутри `_doStart`. На практике контейнер Nexus вызывает
> большинство хуков `onInit` / `@PostConstruct` провайдеров во время
> немедленной инициализации синглтонов внутри `Application.create` (и
> финального прохода `container.initialize()` в конце `start`), тогда как
> хуки `onStart` модулей выполняются во время `start`. На что вы можете
> полагаться: `onInit` провайдера завершается до его собственного `onStart`,
> и обе фазы соблюдают порядок зависимостей. Не полагайтесь на точное
> временное чередование фаз несвязанных между собой провайдеров.

Сбой на любой фазе прерывает запуск, откатывает модули, дошедшие до
`onStart` (в обратном порядке), через их `onStop`, освобождает контейнер,
переводит приложение в состояние `Failed` и отклоняет промис с исходной
ошибкой.

## Шаг 3 — работа приложения {#step-3--running}

Между `start` и `stop` само приложение почти ничего не делает. Ядро
ожидает, отслеживая:

- Вызов `stop()`.
- Привязанный сигнал ОС (`SIGTERM`, `SIGINT`, `SIGHUP`).
- Неперехваченное исключение или необработанный отклонённый промис (настраивается).

При срабатывании любого из этих событий ядро переходит в состояние
`Stopping` и запускает координатор завершения работы (см.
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

Функция вызывает `createApp(...)`, регистрирует все модули из списка через
`app.use()`, затем ожидает завершения `app.start()`. Используйте её, когда
вам не нужно промежуточное состояние `Created`.

### `titan()` — простейшая точка входа {#titan--the-simplest-entry-point}

Упрощённый API (Simple API) в `@omnitron-dev/titan/application` (экспорт по
умолчанию из `@omnitron-dev/titan/application`; корень пакета
`@omnitron-dev/titan` не имеет экспорта по умолчанию) оборачивает всё это:

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or a bare config, which builds the module for you:
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

Разумные значения по умолчанию: красивое форматирование логов в dev-среде,
JSON в prod-среде, включённое корректное завершение работы (graceful
shutdown), заданные пути сканирования. Используйте для прототипов и
небольших приложений; для продакшен-стеков применяйте `Application.create`
явно, чтобы конфигурация была наглядной.

## Диагностика начальной загрузки {#bootstrap-diagnostics}

Установите `debug: true` или `logging: { level: 'debug' }`, чтобы видеть
каждую фазу в структурированном журнале. Обращайте внимание на поля `phase` и
`provider` для отслеживания порядка выполнения жизненного цикла.

## Антипаттерны {#anti-patterns}

- **Двойной вызов `start`.** Как только `app.state === 'started'`, повторный
  вызов `app.start()` выбрасывает `Conflict` (`409` —
  `'Application is already started or starting'`); объединяются с
  выполняющимся промисом запуска только конкурентные вызовы, сделанные пока
  приложение всё ещё находится в состоянии `Starting`.
- **Логирование из конструкторов.** Конструкторы выполняются при разрешении
  зависимостей в контейнере, ещё до полного запуска `LoggerModule`.
  Используйте вместо этого `onInit` или `onStart`.
- **Открытие соединений в конструкторах.** Конструкторы должны быть лёгкими.
  Открывайте ресурсоёмкие подключения в `onStart`.
- **Перехват ошибок `start` с продолжением работы.** Неудачный `start`
  оставляет приложение в состоянии `Failed`. Пробросьте ошибку дальше и
  позвольте супервизору перезапустить процесс.
