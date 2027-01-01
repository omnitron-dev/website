---
sidebar_position: 1
id: "uk/titan/application/bootstrap"
slug: "/uk/docs/titan/application/bootstrap"
title: "Початкове завантаження"
description: "Як насправді виконуються Application.create та start."
locale: "uk"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "03a8dc7481c1acf4"
---

# Початкове завантаження {#bootstrap}

Початкове завантаження — це місток між станом «у мене є клас» і станом «у мене є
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
> `@omnitron-dev/titan/application` експортують ту саму тонку синхронну
> обгортку `createApp` над конструктором (`new Application(options)`). Вона **не**
> реєструє головний модуль, модулі ядра та не запускає автовиявлення — усе це
> відбувається всередині асинхронної фабрики `Application.create` (або ліниво під час `start()`).
> Використовуйте `Application.create({ modules: [...] })`, коли вам потрібне повне
> зв'язування залежностей одразу.

Що відбувається всередині `create`:

1. **Екземпляр застосунку** — `new Application(options)` створює
   екземпляр разом із його контейнером, скінченним автоматом життєвого циклу,
   реєстром модулів і координатором завершення роботи.
2. **Реєстрація головного модуля** — якщо ви передали клас модуля як
   перший аргумент, він реєструється.
3. **Сервіси ядра** — якщо не вказано `disableCoreModules: true`,
   реєструються `ConfigModule`, `LoggerModule`, **а також** синглтон-екземпляр `Netron`
   (`NETRON_TOKEN`, налаштований із `config.netron`).
4. **Автовиявлення** — якщо встановлено `autoDiscovery: true` або `scanPaths`,
   модулі виявляються з файлової системи (типово вимкнено).
5. **Додаткові модулі** — усе з `options.modules`
   реєструється наступним; усе з `options.imports` імпортується за
   токеном.
6. **Провайдери кореневого рівня** — якщо задано `options.providers`, кожен
   кортеж `[token, providerDef]` реєструється безпосередньо в контейнері
   (без `{ override: true }`, тому колізія з наявним токеном модуля
   викидає `DuplicateRegistrationError`).
7. **Негайна ініціалізація синглтонів** — запускається `container.eagerlyInitialize()`,
   який розв'язує негайні синглтони (виконуючи їхні хуки `@PostConstruct` / `onInit()`
   безпосередньо тут — якщо `onInit()` такого провайдера викидає помилку,
   сам `Application.create()` завершується помилкою ще до виклику `app.start()`).

Після повернення з `create` контейнер уже зв'язаний, а негайні провайдери
ініціалізовані, тоді як модульні хуки `onStart` ще не спрацювали. Стан застосунку —
`Created`.

## Крок 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

Що відбувається по черзі:

1. **Перехід стану** — `Created → Starting`. Керування перебирає
   скінченний автомат життєвого циклу.
2. **Фаза `onInit` (провайдери)** — кожен провайдер, що реалізує `OnInit`
   (або має метод `@PostConstruct`), виконується в **порядку залежностей**.
3. **Фаза `onStart` (модулі та хуки застосунку)** — кожен зареєстрований клас `@Module`,
   що реалізує `onStart(app)`, виконується в порядку залежностей модулів, після чого
   запускаються колбеки `app.onStart()`. (Nexus DI **не** викликає `onStart()` для
   окремих провайдерів `@Injectable()` / `@Service()` — див.
   [Життєвий цикл](./lifecycle.md).)
4. **Перехід стану** — `Starting → Started`.

Після завершення `start` провайдери вже виконали `onInit`, а модулі —
`onStart`. Застосунок **працює**.

> **Примітка щодо реалізації.** Описані вище фази — це *контракт*, який
> гарантує фреймворк, а не буквальне відтворення 1:1 порядку викликів усередині
> `_doStart`. На практиці контейнер Nexus запускає більшість хуків
> `onInit` / `@PostConstruct` провайдерів під час негайної ініціалізації
> синглтонів усередині `Application.create` (і виконує фінальний прохід
> `container.initialize()` наприкінці `start`), тоді як модульні хуки
> `onStart` виконуються під час `start`. На що ви можете покладатися:
> `onInit` провайдера завершується до його власного `onStart`, і обидва дотримуються
> порядку залежностей. Не покладайтеся на абсолютне чергування в реальному часі
> між фазами непов'язаних провайдерів.

Збій на будь-якій фазі перериває запуск, відкочує модулі, які встигли
дійти до `onStart` (у зворотному порядку), через їхній метод `onStop`, звільняє
контейнер, переводить застосунок у стан `Failed` і відхиляє проміс із початковою
помилкою.

## Крок 3 — виконання {#step-3--running}

Між `start` і `stop` сам застосунок майже нічого не робить.
Ядро очікує, відстежуючи:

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

Сигнатура (з реального вихідного коду):

```typescript
createAndStartApp(options?: {
  name?:    string;
  version?: string;
  config?:  any;
  modules?: IModule[];
}): Promise<IApplication>;
```

Функція викликає `createApp(...)`, реєструє всі модулі зі списку
через `app.use()`, а потім очікує завершення `app.start()`. Використовуйте її,
коли вам не потрібен проміжний стан `Created`.

### `titan()` — найпростіша точка входу {#titan--the-simplest-entry-point}

Simple API в `@omnitron-dev/titan/application` (експорт за замовчуванням із
`@omnitron-dev/titan/application`; корінь пакета `@omnitron-dev/titan` не має
експорту за замовчуванням) обгортає все:

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or a bare config, which builds the module for you:
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

Розумні типові налаштування: форматоване логування в розробці, JSON у продакшені,
увімкнене коректне завершення роботи, задані шляхи сканування. Використовуйте для
прототипів і невеликих застосунків; для продакшен-стеків явно викликайте
`Application.create`, щоб конфігурація була прозорою.

## Діагностика початкового завантаження {#bootstrap-diagnostics}

Установіть `debug: true` або `logging: { level: 'debug' }`, щоб бачити кожну фазу
в структурованому журналі. Звертайте увагу на поля `phase` та `provider`, щоб
відстежувати порядок життєвого циклу.

## Антипатерни {#anti-patterns}

- **Подвійний виклик `start`.** Коли `app.state === 'started'`, повторний
  виклик `app.start()` викидає `Conflict` (`409` —
  `'Application is already started or starting'`); лише паралельні виклики,
  зроблені поки застосунок ще перебуває в стані `Starting`, об'єднуються навколо поточного промісу запуску.
- **Логування з конструкторів.** Конструктори виконуються під час розв'язання
  залежностей контейнером, ще до повного запуску `LoggerModule`. Натомість
  використовуйте `onInit` або `onStart`.
- **Відкриття з'єднань у конструкторах.** Конструктори мають бути
  легковагими. Відкривайте ресурсомісткі ресурси в `onStart`.
- **Перехоплення помилок `start` із продовженням роботи.** Невдалий `start`
  залишає застосунок у стані `Failed`. Прокидайте помилку далі та дозвольте супервізору
  перезапустити процес.
