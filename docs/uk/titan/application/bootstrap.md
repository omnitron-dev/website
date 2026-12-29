---
sidebar_position: 1
id: "uk/titan/application/bootstrap"
slug: "/uk/docs/titan/application/bootstrap"
title: "Початкове завантаження"
description: "Як насправді виконуються Application.create і start."
locale: "uk"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "889eca110e40f07d"
---

# Початкове завантаження {#bootstrap}

Початкове завантаження (bootstrap) — це місток між станом «у мене є клас» і станом «у мене працює сервіс». Три кроки, саме в такому порядку.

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

## Крок 1 — `Application.create(...)` {#step-1--applicationcreate}

Два перевантаження:

```typescript
// Form 1: module-first.
Application.create(AppModule, options?)

// Form 2: options-only — matches the canonical README example.
Application.create({ modules: [AppModule], ...otherOptions })
```

Пов'язані допоміжні функції:

```typescript
import { createApp, createAndStartApp } from '@omnitron-dev/titan';

createApp           // sync new Application(options) — constructor only;
                    // core/extra modules register lazily on start()
createAndStartApp   // create + start in one call (see Step 2)
```

> **`createApp` — це не `Application.create`.** І корінь пакета, і
> `@omnitron-dev/titan/application` експортують ту саму тонку синхронну
> обгортку `createApp` над конструктором (`new Application(options)`). Вона **не**
> реєструє головний модуль, базові модулі та не запускає автовиявлення — усе це
> відбувається всередині асинхронної фабрики `Application.create` (або ліниво під час `start()`).
> Використовуйте `Application.create({ modules: [...] })`, коли хочете отримати повне зв'язування
> одразу на старті.

Що відбувається всередині `create`:

1. **Екземпляр застосунку** — `new Application(options)` створює
   екземпляр разом із його контейнером, скінченним автоматом життєвого циклу,
   реєстром модулів і координатором завершення роботи.
2. **Реєстрація головного модуля** — якщо ви передали клас модуля
   першим аргументом, він реєструється.
3. **Базові модулі** — якщо не задано `disableCoreModules: true`,
   реєструються `ConfigModule` і `LoggerModule`.
4. **Автовиявлення** — якщо задано `autoDiscovery: true` або `scanPaths`,
   модулі виявляються у файловій системі (за замовчуванням вимкнено).
5. **Додаткові модулі** — усе з `options.modules` реєструється
   наступним; усе з `options.imports` імпортується за токеном.
6. **Провайдери кореневого рівня** — якщо задано `options.providers`,
   синтетичний кореневий модуль обгортає їх і реєструє кожного в
   контейнері.
7. **Рання ініціалізація синглтонів** — запускається `container.eagerlyInitialize()`,
   щоб міжмодульні залежності були доступні для розв'язання під час спрацьовування
   хуків життєвого циклу.

Після завершення `create` контейнер повністю зв'язаний, але **жоден
хук життєвого циклу ще не спрацював**. Поточний стан — `Created`.

## Крок 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

Що відбувається по черзі:

1. **Перехід стану** — `Created → Starting`. Керування перебирає
   скінченний автомат життєвого циклу.
2. **Фаза `onInit` (провайдери)** — кожен провайдер, що реалізує `OnInit`
   (або має метод `@PostConstruct`), запускається в **порядку залежностей**.
3. **Фаза `onStart` (модулі та хуки застосунку)** — кожен зареєстрований клас `@Module`,
   який реалізує `onStart(app)`, запускається в порядку залежностей модулів, після чого
   виконуються колбеки `app.onStart()`. (Nexus DI **не** викликає `onStart()` для
   окремих провайдерів `@Injectable()` / `@Service()` — див.
   [Життєвий цикл](./lifecycle.md).)
4. **Перехід стану** — `Starting → Started`.

Після успішного завершення `start` провайдери виконали `onInit`, а модулі
виконали `onStart`. Застосунок **працює**.

> **Примітка щодо реалізації.** Описані вище фази — це *контракт*, який
> гарантує фреймворк, а не буквальне відтворення 1:1 порядку викликів усередині
> `_doStart`. На практиці контейнер Nexus запускає більшість хуків `onInit` / `@PostConstruct`
> провайдерів під час ранньої ініціалізації синглтонів, яка виконується
> всередині `Application.create` (і фінального проходу `container.initialize()`
> наприкінці `start`), тоді як хуки `onStart` модулів виконуються під час `start`.
> На що ви можете покладатися: `onInit` провайдера завершується до його власного `onStart`,
> і обидва дотримуються порядку залежностей. Не покладайтеся на точне
> хронологічне чергування фаз непов'язаних провайдерів.

Збій на будь-якій фазі перериває запуск, відкочує модулі, що
встигли дійти до `onStart` (у зворотному порядку), через їхній `onStop`, знищує
контейнер, переводить стан у `Failed` і відхиляє проміс із початковою
помилкою.

## Крок 3 — робота {#step-3--running}

Між `start` і `stop` сам застосунок майже нічого не робить.
Ядро очікує та прослуховує:

- Виклик `stop()`.
- Прив'язаний сигнал ОС (`SIGTERM`, `SIGINT`, `SIGHUP`).
- Неперехоплений виняток або необроблене відхилення промісу (налаштовується).

Коли спрацьовує одна з цих подій, ядро переходить у стан `Stopping` і
запускає координатор завершення роботи (див. [Завершення роботи](./shutdown.md)).

## Корисні варіанти {#useful-variants}

### `createAndStartApp` — коли потрібні обидва виклики разом {#createandstartapp--when-you-want-both-calls-together}

```typescript
import { createAndStartApp } from '@omnitron-dev/titan';

const app = await createAndStartApp({
  name:    'my-app',
  version: '1.0.0',
  modules: [AppModule],
});
```

Сигнатура (із фактичного вихідного коду):

```typescript
createAndStartApp(options?: {
  name?:    string;
  version?: string;
  config?:  any;
  modules?: IModule[];
}): Promise<IApplication>;
```

Функція викликає `createApp(...)`, реєструє всі модулі зі
списку через `app.use()`, а потім очікує `app.start()`. Використовуйте її,
коли вам не потрібен проміжний стан `Created`.

### `titan()` — найпростіша точка входу {#titan--the-simplest-entry-point}

Simple API у `@omnitron-dev/titan/application` (експорт за замовчуванням із
`@omnitron-dev/titan/application`; корінь пакета `@omnitron-dev/titan` не має
експорту за замовчуванням) обгортає все:

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or a bare config, which builds the module for you:
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

Розумні значення за замовчуванням: форматоване логування в режимі розробки (dev),
JSON у продакшені (prod), увімкнене коректне завершення роботи, налаштовані шляхи сканування.
Використовуйте для прототипів і невеликих застосунків; для продакшн-стеків
викликайте `Application.create` явно, щоб конфігурація була прозорою.

## Діагностика початкового завантаження {#bootstrap-diagnostics}

Задайте `debug: true` або `logging: { level: 'debug' }`, щоб бачити кожну фазу
в структурованому журналі. Шукайте поля `phase` і `provider`, щоб
відстежити порядок життєвого циклу.

## Антипатерни {#anti-patterns}

- **Двічі викликати `start`.** Після першого успішного запуску це не виконує
  жодної дії (no-op), але опора на ідемпотентність приховує баги.
- **Логувати з конструкторів.** Конструктори виконуються під час розв'язання
  залежностей у контейнері — ще до того, як `LoggerModule` повністю запуститься.
  Замість цього використовуйте `onInit` або `onStart`.
- **Відкривати з'єднання в конструкторах.** Конструктори мають бути
  легкими. Дорогі ресурси відкривайте в `onStart`.
- **Перехоплювати помилки `start` і продовжувати роботу.** Невдалий `start`
  залишає застосунок у стані `Failed`. Прокидайте помилку далі й дозвольте
  супервізору перезапустити процес.
