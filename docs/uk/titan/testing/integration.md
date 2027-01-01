---
sidebar_position: 3
id: "uk/titan/testing/integration"
slug: "/uk/docs/titan/testing/integration"
title: "Інтеграційні тести"
description: "Запуск реального Application із фіктивною інфраструктурою."
locale: "uk"
canonicalId: "titan/testing/integration"
canonicalSha256: "564355d2937bd5e6"
---

# Інтеграційні тести {#integration-tests}

Інтеграційний тест запускає реальний `Application` у Titan із вибірково
підміненою інфраструктурою. Він виявляє помилки зв'язування залежностей,
життєвого циклу та композиції модулів, які неможливо знайти за допомогою
чистих модульних тестів.

Замінюйте інфраструктурні провайдери перед `app.start()` за допомогою
`new Application(...)` + `app.registerModule(AppModule)` +
`app.register(token, def, { override: true })` (або підмініть інфраструктурний
модуль у `TestAppModule`). Зверніть увагу, що `Application.create({ providers })`
реєструє додаткові кореневі провайдери **без** `{ override: true }` і викидає
`DuplicateRegistrationError`, якщо якийсь модуль уже зареєстрував цей токен.
Повний опис механізму дивіться в розділі [Перевизначення DI](./di-overrides.md).

## Патерн {#the-pattern}

```typescript
import { Application } from '@omnitron-dev/titan';

describe('UsersModule (integration)', () => {
  let app: Application;
  let users: UsersService;

  beforeAll(async () => {
    app = new Application({
      processHandlers:         false,
      disableGracefulShutdown: true,
    });
    await app.registerModule(AppModule);
    app.register(Database, { useClass: FakeDatabase }, { override: true });
    app.register(REDIS,    { useValue: fakeRedis },     { override: true });
    await app.start();
    users = app.resolve(UsersService);
  });

  afterAll(async () => {
    await app.stop();
  });

  beforeEach(async () => {
    await (app.resolve(Database) as FakeDatabase).reset();   // FakeDatabase impl
  });

  it('creates a user and finds it', async () => {
    const created = await users.create({ email: 'ada@x.com' });
    const found   = await users.findById(created.id);
    expect(found).toEqual(created);
  });
});
```

## Що дає реальний Application {#what-you-get-from-a-real-application}

- **Життєвий цикл** виконується: спрацьовують `onInit` / `onDestroy`
  провайдерів та `onStart` / `onStop` декоратора `@Module`. Це виявляє помилки
  на кшталт «я забув викликати `await connect()`».
- **Зв'язування залежностей** є реальним. Контейнер розв'язує провайдери з ваших
  модулів, а не з тестового налаштування. Це виявляє відсутні або неправильно
  типізовані експорти.
- **Декоратори** застосовуються: перехоплювачі-обгортки (`@Retry`, `@Timeout`,
  `@Memoize`) та метадані DI є активними (зверніть увагу, що перевірки
  `@Auth` і `@Contract` на рівні RPC виконуються під час мережевих викликів
  Netron, а `@RateLimit`/`@Cache` з `@omnitron-dev/titan/decorators` містять
  лише метадані).
- **Події** генеруються. Підписники отримують `module:registered`,
  `module:started`, `module:stopped` та події життєвого циклу. Це виявляє
  обробники, які падають під час підписки.

Що ви пропускаєте:

- Транспорт. Виклики проходять безпосередньо через контейнер, а не через
  мережу.
- Реальні бекенди (базу даних, redis, сторонні API). Замініть їх фіктивними
  реалізаціями через `app.register(..., { override: true })` або тестовий модуль.

## Час життя фікстур {#fixture-lifetime}

Три підходи:

### На набір тестів — найшвидший {#per-suite--fastest}

```typescript
beforeAll(...);          // boot once
afterAll(...);           // shut down once
beforeEach(...);         // reset state per test
```

Добре підходить, коли більшість тестів використовують однакове налаштування.
Ризик: витік стану між тестами, якщо ви забудете скинути його в `beforeEach`.

### На кожен тест — найбезпечніший {#per-test--safest}

```typescript
beforeEach(async () => {
  app = await Application.create(...);
  await app.start();
});

afterEach(async () => {
  await app.stop();
});
```

Повільніше (запуск на кожен тест), зате без витоку стану. Використовуйте, коли
тестам потрібні різні конфігурації.

### Гібридний {#hybrid}

```typescript
beforeAll(...);          // boot the heavy stuff (modules) once
beforeEach(...);         // reset light stuff (database, cache) per test
```

Оптимальний баланс для більшості наборів тестів.

## Допоміжні утиліти {#helpers}

Спільне налаштування тестів варто винести в допоміжну функцію, яка реєструє
`AppModule` і застосовує перевизначення з `{ override: true }` перед `start()`:

```typescript
// test/setup.ts
import { Application } from '@omnitron-dev/titan';
import type { InjectionToken, Provider } from '@omnitron-dev/titan/nexus';

export async function bootTestApp(
  overrides: Array<[InjectionToken<unknown>, Provider<unknown>]> = [],
) {
  const app = new Application({
    processHandlers:         false,
    disableGracefulShutdown: true,
  });
  await app.registerModule(AppModule);
  app.register(Database, { useClass: FakeDatabase }, { override: true });
  for (const [token, provider] of overrides) {
    app.container.register(token, provider, { override: true });
  }
  await app.start();
  return app;
}
```

Це зменшує кількість шаблонного коду в кожному тестовому файлі:

```typescript
const app = await bootTestApp([[REDIS, { useValue: fakeRedis }]]);
```

Для мокування, шпигунства та запису взаємодій на рівні контейнера без запуску
повного життєвого циклу використовуйте допоміжні засоби
`@omnitron-dev/testing/titan` (`createTestModule`, `MockProvider`,
`createMockProvider`), описані в розділі [Перевизначення DI](./di-overrides.md).

## Тестування хуків життєвого циклу {#testing-lifecycle-hooks}

```typescript
it('calls onInit in dependency order', async () => {
  const order: string[] = [];

  @Injectable()
  class A implements OnInit {
    async onInit() { order.push('A'); }
  }
  @Injectable()
  class B implements OnInit {
    constructor(private a: A) {}
    async onInit() { order.push('B'); }
  }

  @Module({ providers: [A, B] })
  class TestModule {}

  const app = await Application.create(TestModule, {
    processHandlers:         false,
    disableGracefulShutdown: true,
  });
  await app.start();

  expect(order).toEqual(['A', 'B']);

  await app.stop();
});
```

## Тестування асинхронних збоїв запуску {#testing-async-startup-failures}

Оскільки `Application.create()` виконує `container.eagerlyInitialize()`, виняток
в `onInit()` нетерплячого провайдера відхиляє сам виклик `Application.create()`.
Виняток у `onStart()` декоратора `@Module` відхиляє `app.start()` і залишає
`app.state === 'failed'`:

```typescript
it('rejects Application.create when eager onInit throws', async () => {
  @Injectable()
  class Broken implements OnInit {
    async onInit() { throw new Error('boom'); }
  }

  @Module({ providers: [Broken] })
  class TestModule {}

  await expect(
    Application.create(TestModule, {
      processHandlers:         false,
      disableGracefulShutdown: true,
    }),
  ).rejects.toThrow('boom');
});

it('aborts start and sets failed state when module onStart throws', async () => {
  @Module({})
  class BrokenStartModule {
    async onStart() { throw new Error('start boom'); }
  }

  const app = await Application.create(BrokenStartModule, {
    processHandlers:         false,
    disableGracefulShutdown: true,
  });
  await expect(app.start()).rejects.toThrow('start boom');

  // Failed start rolls back started modules and disposes the
  // container; the app settles in ApplicationState.Failed ('failed').
  expect(app.state).toBe('failed');
});
```

## Антипатерни {#anti-patterns}

- **Спільне використання одного екземпляра застосунку між усіма наборами тестів.**
  Це порушує ізоляцію тестів. Кожен набір повинен мати власний екземпляр, або ж
  використовуйте один і ретельно скидайте стан.
- **Забутий параметр `processHandlers: false`.** Без `processHandlers: false`
  кожен тестовий застосунок прив'язує обробники `SIGTERM`/`SIGINT`/`SIGHUP` та
  фатальних помилок до `process`, через що кілька тестових застосунків заважають
  один одному. (Поєднуйте з `disableGracefulShutdown: true`, якщо також потрібно
  пропустити типові завдання завершення роботи.)
- **Використання реальних бекендів.** Тести стають повільними й нестабільними.
  Використовуйте фіктивні реалізації, а тести зі справжніми бекендами виділіть в
  окремий набір, який запускається рідше.
- **Перевірка зв'язування одного методу.** Це завдання модульного тесту.
  Інтеграційні тести мають охоплювати взаємодію на рівні модулів.

→ Назад до [Огляду тестування](./overview.md).
