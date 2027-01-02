---
sidebar_position: 3
id: "uk/titan/testing/integration"
slug: "/uk/docs/titan/testing/integration"
title: "Інтеграційні тести"
description: "Запуск реального Application із фейковою інфраструктурою."
locale: "uk"
canonicalId: "titan/testing/integration"
canonicalSha256: "313574dcbdff8939"
---

# Інтеграційні тести {#integration-tests}

Інтеграційний тест запускає реальний Titan `Application` із вибірково
заміненою на фейки інфраструктурою. Він виявляє помилки зв'язування
залежностей, життєвого циклу та композиції модулів, які неможливо
зловити суто модульними тестами.

Замінюйте провайдери інфраструктури перед викликом `app.start()` за допомогою
`new Application(...)` + `app.registerModule(AppModule)` +
`app.container.register(token, def, { override: true })` (використовуйте
`app.container`, коли передаєте конструктори класів, оскільки
`Application.register` / `resolve` вимагають `Token<T>`; або ж замініть
інфраструктурний модуль у `TestAppModule`). Зверніть увагу, що
`Application.create({ providers })` реєструє додаткові кореневі провайдери
**без** `{ override: true }` і викидає `DuplicateRegistrationError`, якщо
якийсь модуль уже зареєстрував цей токен. Повний опис механізму дивіться в
розділі [Перевизначення DI](./di-overrides.md).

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
    app.container.register(Database, { useClass: FakeDatabase }, { override: true });
    app.container.register(REDIS,    { useValue: fakeRedis },     { override: true });
    await app.start();
    users = app.container.resolve(UsersService);
  });

  afterAll(async () => {
    await app.stop();
  });

  beforeEach(async () => {
    await (app.container.resolve(Database) as FakeDatabase).reset();   // FakeDatabase impl
  });

  it('creates a user and finds it', async () => {
    const created = await users.create({ email: 'ada@x.com' });
    const found   = await users.findById(created.id);
    expect(found).toEqual(created);
  });
});
```

## Що дає реальний Application {#what-you-get-from-a-real-application}

- **Життєвий цикл** виконується повністю: `onInit` / `onDestroy`
  провайдерів та `onStart` / `onStop` у `@Module`. Це виявляє помилки на
  кшталт «я забув дочекатися `connect()`».
- **Зв'язування залежностей** є реальним. Контейнер розв'язує провайдери з
  ваших модулів, а не з тестової конфігурації. Це виявляє відсутні або
  неправильно типізовані експорти.
- **Декоратори** застосовуються: перехоплювачі-обгортки (`@Retry`,
  `@Timeout`, `@Memoize`) і метадані DI активні (зверніть увагу, що
  перехоплювачі... перепрошую — перевірки `@Auth` і `@Contract` рівня RPC
  спрацьовують під час мережевих викликів Netron, а `@RateLimit`/`@Cache` з
  `@omnitron-dev/titan/decorators` містять лише метадані).
- **Події** генеруються. Підписники отримують `module:registered`,
  `module:started`, `module:stopped` та події життєвого циклу. Це виявляє
  обробники, що падають під час підписки.

Що пропускається:

- Транспортний рівень. Виклики проходять безпосередньо через контейнер, а
  не через мережу.
- Реальні бекенди (база даних, redis, сторонні API). Замінюйте їх фейками
  через `app.register(..., { override: true })` або тестовий модуль.

## Час життя фікстури {#fixture-lifetime}

Три підходи:

### Набір тестів (per-suite) — найшвидший {#per-suite--fastest}

```typescript
beforeAll(...);          // boot once
afterAll(...);           // shut down once
beforeEach(...);         // reset state per test
```

Добре підходить, коли більшість тестів використовують спільне
налаштування. Ризик: витік стану між тестами, якщо забути скидання в
`beforeEach`.

### Окремий тест (per-test) — найбезпечніший {#per-test--safest}

```typescript
beforeEach(async () => {
  app = await Application.create(...);
  await app.start();
});

afterEach(async () => {
  await app.stop();
});
```

Повільніший (запуск на кожен тест), але без витоку стану. Використовуйте,
коли тестам потрібні різні конфігурації.

### Гібридний {#hybrid}

```typescript
beforeAll(...);          // boot the heavy stuff (modules) once
beforeEach(...);         // reset light stuff (database, cache) per test
```

Оптимальний баланс для більшості тестових наборів.

## Допоміжні функції {#helpers}

Спільне тестове налаштування варто винести в допоміжну функцію, яка
реєструє `AppModule` та застосовує перевизначення з `{ override: true }`
до виклику `start()`:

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
  app.container.register(Database, { useClass: FakeDatabase }, { override: true });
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

Для мокування, шпигунства та запису взаємодій на рівні контейнера без
запуску повного життєвого циклу використовуйте допоміжні засоби
`@omnitron-dev/testing/titan` (`createTestModule`, `MockProvider`,
`createMockProvider`), описані в розділі
[Перевизначення DI](./di-overrides.md).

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

Оскільки `Application.create()` викликає `container.eagerlyInitialize()`,
помилка в `onInit()` завчасного (eager) провайдера відхиляє проміс самого
`Application.create()`. Помилка в `onStart()` модуля `@Module` відхиляє
проміс `app.start()` і залишає `app.state === 'failed'`:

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

- **Спільний застосунок для всіх наборів тестів.** Ізоляція тестів
  порушується. Кожен набір повинен мати власний екземпляр, або ж
  використовуйте один і ретельно скидайте стан.
- **Відсутність `processHandlers: false`.** Без `processHandlers: false`
  кожен тестовий застосунок прив'язує обробники `SIGTERM`/`SIGINT`/`SIGHUP`
  і критичних помилок до `process`, тож кілька тестових застосунків
  заважають один одному. (Поєднуйте з `disableGracefulShutdown: true`,
  якщо також потрібно пропустити стандартні завдання коректного завершення
  роботи.)
- **Використання реальних бекендів.** Тести стають повільними та
  нестабільними. Використовуйте фейки, а тести з реальними бекендами
  винесіть в окремий набір, який запускається рідше.
- **Тестування зв'язування одного методу.** Це завдання модульних тестів.
  Інтеграційні тести мають охоплювати взаємодію на рівні модулів.

→ Повернутися до [Огляду тестування](./overview.md).
