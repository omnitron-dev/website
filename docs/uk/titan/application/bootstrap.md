---
sidebar_position: 1
id: "uk/titan/application/bootstrap"
slug: "/uk/docs/titan/application/bootstrap"
title: "Початковий запуск"
description: "Як насправді працюють Application.create і start."
locale: "uk"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "e0ab2ddf1214640a"
---

# Початковий запуск {#bootstrap}

Початковий запуск — це місток між «у мене є клас» і «у мене є
запущений сервіс». Три кроки саме в такому порядку.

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
> `@omnitron-dev/titan/application` експортують ту саму тонку синхронну обгортку `createApp`
> над конструктором (`new Application(options)`). Вона **не**
> реєструє головний модуль чи базові модулі й не запускає автоматичне виявлення — усе це відбувається
> в асинхронній фабриці `Application.create` (або ліниво під час `start()`).
> Використовуйте `Application.create({ modules: [...] })`, якщо хочете отримати повне зв'язування
> одразу.

Що відбувається всередині `create`:

1. **Екземпляр застосунку** — `new Application(options)` створює
   екземпляр із його контейнером, скінченним автоматом життєвого циклу, реєстром
   модулів і координатором завершення роботи.
2. **Реєстрація головного модуля** — якщо ви передали клас модуля
   першим аргументом, його буде зареєстровано.
3. **Базові сервіси** — якщо не задано `disableCoreModules: true`,
   реєструються `ConfigModule`, `LoggerModule` **і** синглтон-екземпляр `Netron`
   (`NETRON_TOKEN`, налаштований із `config.netron`).
4. **Автоматичне виявлення** — якщо задано `autoDiscovery: true` або `scanPaths`,
   модулі виявляються у файловій системі (усталено вимкнено).
5. **Додаткові модулі** — далі реєструється все з `options.modules`;
   усе з `options.imports` імпортується за
   токеном.
6. **Провайдери кореневого рівня** — якщо задано `options.providers`, кожен
   кортеж `[token, providerDef]` реєструється безпосередньо в контейнері
   (без `{ override: true }`, тож колізія з наявним токеном модуля
   викидає `DuplicateRegistrationError`).
7. **Негайна ініціалізація синглтонів** — запускається `container.eagerlyInitialize()`
   і розв'язує нетерплячі синглтони (виконуючи їхні хуки `@PostConstruct` / `onInit()`
   просто тут — якщо `onInit()` нетерплячого провайдера викине помилку,
   сам виклик `Application.create()` завершиться відхиленням промісу ще до `app.start()`).

Після повернення з `create` контейнер уже зв'язаний, а нетерплячі провайдери
ініціалізовані, тоді як хуки модулів `onStart` ще не спрацювали. Поточний стан —
`Created`.

## Крок 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

Що відбувається по черзі:

1. **Перехід стану** — `Created → Starting`. Керування перебирає скінченний автомат
   життєвого циклу.
2. **Фаза `onInit` (провайдери)** — нетерплячі синглтон-провайдери вже виконали
   fail-fast `onInit` / `@PostConstruct` у **порядку залежностей** під час
   `eagerlyInitialize()` у `Application.create()`; наприкінці `start()`
   виклик `container.initialize()` одночасно проходить по решті неініціалізованих хуків
   через `Promise.all` (перехоплюючи та журналюючи помилки хуків без
   переривання запуску).
3. **Фаза `onStart` (модулі та хуки застосунку)** — кожен зареєстрований клас `@Module`,
   що реалізує `onStart(app)`, виконується в порядку залежностей модулів, після чого
   виконуються зворотні виклики `app.onStart()`. (Nexus DI **не** викликає `onStart()` для
   окремих провайдерів `@Injectable()` / `@Service()` — див.
   [Життєвий цикл](./lifecycle.md).)
4. **Перехід стану** — `Starting → Started`.

Після успішного завершення `start` провайдери вже виконали `onInit`, а модулі —
`onStart`. Застосунок **працює**.

> **Примітка щодо реалізації.** Fail-fast виклики `onInit` /
> `@PostConstruct` провайдерів у порядку залежностей виконуються під час `eagerlyInitialize()` у `Application.create()`,
> тоді як прохід `container.initialize()` наприкінці `start()` викликає
> решту неініціалізованих хуків одночасно через `Promise.all` і журналює
> помилки без переривання запуску. Хуки модулів `onStart(app)` виконуються послідовно
> в порядку залежностей під час `start()`. На що ви можете покладатися: нетерплячі
> синглтони завершують `onInit` у порядку залежностей ще до запуску будь-якого `onStart`
> модуля. Не покладайтеся на точне перетинання в реальному часі фаз непов'язаних
> провайдерів.

Помилка на будь-якій фазі перериває запуск, відкочує модулі, що
дійшли до `onStart` (у зворотному порядку), через їхні `onStop`, вивільняє
контейнер, переводить стан у `Failed` і відхиляє проміс із початковою
помилкою.

## Крок 3 — робота {#step-3--running}

Між `start` і `stop` сам застосунок майже нічого не
робить. Ядро очікує, прослуховуючи:

- Виклик `stop()`.
- Прив'язаний сигнал ОС (`SIGTERM`, `SIGINT`, `SIGHUP`).
- Неперехоплений виняток або необроблене відхилення промісу (налаштовується).

Коли спрацьовує будь-що з цього, ядро переходить у стан `Stopping` і
запускає координатор завершення роботи (див. [Завершення роботи](./shutdown.md)).

## Корисні варіанти {#useful-variants}

### `createAndStartApp` — коли потрібні обидва виклики разом {#createandstartapp--when-you-want-both-calls-together}

```typescript
import { createAndStartApp } from '@omnitron-dev/titan';

const app = await createAndStartApp({
  name:    'my-app',
  version: '1.0.0',
  modules: [new AppModule()], // IModule instances; for @Module classes/dynamic modules use Application.create({ modules: [AppModule] })
});
```

Сигнатура (з реального вихідного коду):

```typescript
createAndStartApp(options?: {
  name?:    string;
  version?: string;
  config?:  any;
  modules?: IModule[];
}): Promise<IApplication>;
```

Функція викликає `createApp(...)`, реєструє кожен екземпляр `IModule` зі
списку через `app.use()`, а потім очікує завершення `app.start()`. Передавайте сюди інстанційовані об'єкти `IModule`
(а не конструктори класів); для класів із декоратором `@Module` або
динамічних модулів (`forRoot()`) використовуйте `Application.create({ modules: [AppModule] })`,
а після цього `await app.start()`. Використовуйте `createAndStartApp`, коли у вас є екземпляри `IModule`
і проміжний стан `Created` не потрібен.

### `titan()` — найпростіша точка входу {#titan--the-simplest-entry-point}

Простий API у `@omnitron-dev/titan/application` (усталений експорт
`@omnitron-dev/titan/application`; корінь пакета `@omnitron-dev/titan` не має
усталеного експорту) огортає все:

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or shortcut options (normalizes port/redis/db and starts with modules: [] and autoDiscovery: true):
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

Розумні усталені налаштування: зручне форматування журналів у dev, JSON у prod, увімкнене коректне
завершення роботи (graceful shutdown), задані шляхи сканування. Використовуйте для прототипів і невеликих застосунків;
для виробничих стеків використовуйте `Application.create` явно, щоб
конфігурація залишалася прозорою.

## Діагностика початкового запуску {#bootstrap-diagnostics}

Задайте `debug: true` або `logging: { level: 'debug' }`, щоб бачити кожну фазу
в структурованому журналі. Орієнтуйтеся на поля `phase` і `provider`, щоб
відстежувати порядок життєвого циклу.

## Антипатерни {#anti-patterns}

- **Подвійний виклик `start`.** Коли `app.state === 'started'`, повторний
  виклик `app.start()` викидає `Conflict` (`409` —
  `'Application is already started or starting'`); лише конкурентні виклики, поки
  застосунок ще перебуває в `Starting`, об'єднуються на активному промісі запуску.
- **Журналювання з конструкторів.** Конструктори виконуються під час розв'язання
  в контейнері, ще до повного запуску `LoggerModule`. Використовуйте натомість `onInit`
  або `onStart`.
- **Відкриття з'єднань у конструкторах.** Конструктори мають бути
  легковаговими. Відкривайте дорогі ресурси в `onStart`.
- **Перехоплення помилок `start` із продовженням роботи.** Невдалий `start`
  залишає застосунок у стані `Failed`. Прокидайте помилку далі й дозволяйте супервізору
  перезапустити процес.
