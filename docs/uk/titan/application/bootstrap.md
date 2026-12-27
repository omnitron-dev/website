---
sidebar_position: 1
id: "uk/titan/application/bootstrap"
slug: "/uk/docs/titan/application/bootstrap"
title: "Початкове завантаження"
description: "Як насправді працюють Application.create та start."
locale: "uk"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "0fa8ebb009e6c831"
---

# Початкове завантаження {#bootstrap}

Початкове завантаження — це місток між «у мене є клас» і «у мене працює сервіс». Три кроки саме в такому порядку.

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

> **`createApp` — це не `Application.create`.** Функція `createApp`,
> експортована з кореня пакета, є тонкою синхронною обгорткою над
> конструктором (`new Application(options)`). Вона **не** реєструє
> головний модуль, базові модулі й не запускає автоматичне виявлення —
> усе це відбувається в асинхронній фабриці `Application.create` (або
> ліниво під час `start()`). Використовуйте
> `Application.create({ modules: [...] })`, коли вам потрібне повне
> зв'язування одразу. (У Simple API з `@omnitron-dev/titan/application`
> є окрема `createApp`, яка *дійсно* прив'язана до
> `Application.create`, проте кореневий реекспорт — синхронний.)

Що відбувається всередині `create`:

1. **Екземпляр застосунку** — `new Application(options)` створює
   екземпляр із контейнером, скінченним автоматом життєвого циклу,
   реєстром модулів і координатором завершення роботи.
2. **Реєстрація головного модуля** — якщо ви передали клас модуля як
   перший аргумент, він реєструється.
3. **Базові модулі** — якщо не встановлено `disableCoreModules: true`,
   реєструються `ConfigModule` та `LoggerModule`.
4. **Автоматичне виявлення** — якщо задано `autoDiscovery: true` або
   `scanPaths`, модулі виявляються у файловій системі (вимкнено за
   замовчуванням).
5. **Додаткові модулі** — далі реєструється все, що зазначено в
   `options.modules`; усе з `options.imports` імпортується за токеном.
6. **Провайдери кореневого рівня** — якщо задано `options.providers`,
   синтетичний кореневий модуль обгортає їх і реєструє кожен у
   контейнері.
7. **Енергійна ініціалізація синглтонів** — запускається
   `container.eagerlyInitialize()`, щоб міжмодульні залежності можна
   було розв'язати під час спрацьовування хуків життєвого циклу.

Після повернення з `create` контейнер повністю зв'язаний, але **жоден
хук життєвого циклу ще не спрацював**. Стан — `Created`.

## Крок 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

Що відбувається, по порядку:

1. **Перехід стану** — `Created → Starting`. Керування перебирає
   скінченний автомат життєвого циклу.
2. **Фаза `onInit`** — кожен провайдер, що реалізує `OnInit` (або має
   метод `@PostConstruct`), виконується в **порядку залежностей**.
3. **Фаза `onStart`** — кожен провайдер, що реалізує `OnStart`,
   виконується в порядку залежностей. Саме тут більшість модулів
   відкривають зовнішні з'єднання.
4. **Перехід стану** — `Starting → Started`.

Після того як `start` завершиться, для кожного провайдера вже було
викликано `onInit` і `onStart`. Застосунок **працює**.

> **Примітка щодо реалізації.** Описані вище фази — це *контракт*,
> який гарантує фреймворк, а не буквальна відповідність 1:1 порядку
> викликів усередині `_doStart`. На практиці контейнер Nexus запускає
> більшість хуків `onInit` / `@PostConstruct` провайдерів під час
> енергійної ініціалізації синглтонів у `Application.create` (а також
> фінальний прохід `container.initialize()` наприкінці `start`), тоді
> як хуки `onStart` модулів виконуються під час `start`. На що ви
> можете покладатися: `onInit` провайдера завершується до його
> власного `onStart`, і обидва дотримуються порядку залежностей. Не
> покладайтеся на абсолютне часове чергування фаз непов'язаних
> провайдерів.

Збій на будь-якій фазі перериває запуск, відкочує модулі, які дійшли
до `onStart` (у зворотному порядку), через їхній `onStop`, вивільняє
контейнер, переводить стан у `Failed` та відхиляє проміс із
початковою помилкою.

## Крок 3 — виконання {#step-3--running}

Між `start` і `stop` сам застосунок майже нічого не робить. Ядро
очікує, прослуховуючи:

- Виклик `stop()`.
- Прив'язаний сигнал ОС (`SIGTERM`, `SIGINT`, `SIGHUP`).
- Неперехоплений виняток або необроблене відхилення промісу
  (налаштовується).

Коли спрацьовує одна з цих подій, ядро переходить у стан `Stopping` і
запускає координатор завершення роботи (див. [Завершення
роботи](./shutdown.md)).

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
через `app.use()`, а потім очікує завершення `app.start()`.
Використовуйте її, коли вам не потрібен проміжний стан `Created`.

### `titan()` — найпростіша точка входу {#titan--the-simplest-entry-point}

Simple API в `@omnitron-dev/titan/application` (реекспортований як
експорт за замовчуванням цього пакета) обгортає все:

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or a bare config, which builds the module for you:
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

Розумні налаштування за замовчуванням: форматоване логування в
dev-режимі, JSON у prod, увімкнене коректне завершення роботи, задані
шляхи сканування. Використовуйте для прототипів і невеликих
застосунків; для продакшен-стеків явно використовуйте
`Application.create`, щоб конфігурація була наочною.

## Діагностика початкового завантаження {#bootstrap-diagnostics}

Встановіть `debug: true` або `logging: { level: 'debug' }`, щоб
бачити кожну фазу в структурованому журналі. Шукайте поля `phase` і
`provider`, щоб відстежити порядок життєвого циклу.

## Антипатерни {#anti-patterns}

- **Повторний виклик `start`.** Після першого успішного запуску він
  нічого не робить, але покладання на ідемпотентність приховує
  помилки.
- **Логування з конструкторів.** Конструктори виконуються під час
  розв'язання залежностей у контейнері, ще до повного запуску
  `LoggerModule`. Замість цього використовуйте `onInit` або
  `onStart`.
- **Відкриття з'єднань у конструкторах.** Конструктори мають бути
  легковагими. Відкривайте ресурсомісткі ресурси в `onStart`.
- **Перехоплення помилок `start` із продовженням роботи.** Невдалий
  `start` залишає застосунок у стані `Failed`. Прокиньте помилку далі
  та дозвольте супервізору перезапустити процес.
