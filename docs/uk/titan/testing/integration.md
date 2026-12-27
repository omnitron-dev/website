---
sidebar_position: 3
id: "uk/titan/testing/integration"
slug: "/uk/docs/titan/testing/integration"
title: "Інтеграційні тести"
description: "Запуск реального Application із фіктивною інфраструктурою."
locale: "uk"
canonicalId: "titan/testing/integration"
canonicalSha256: "8214c6829901c034"
---

# Інтеграційні тести {#integration-tests}

Інтеграційний тест запускає реальний `Application` у Titan із вибірково
підміненою інфраструктурою. Він виявляє помилки зв'язування, життєвого
циклу та композиції модулів, які не здатні виявити чисті модульні тести.

Фіктивні реалізації впроваджуються через опцію `providers` — масив
кортежів `[token, providerDefinition]`, які `Application.create`
реєструє після ваших модулів, тому вони мають пріоритет над власними
провайдерами модулів. Див. [Перевизначення DI](./di-overrides.md), щоб
дізнатися про повний механізм.

## Патерн {#the-pattern}

```typescript
import { Application } from '@omnitron-dev/titan';

describe('UsersModule (integration)', () => {
  let app: Application;
  let users: UsersService;

  beforeAll(async () => {
    app = await Application.create({
      modules:   [AppModule],
      providers: [
        [Database, { useClass: FakeDatabase }],
        [REDIS,    { useValue: fakeRedis     }],
      ],
      disableGracefulShutdown: true,
    });
    await app.start();
    users = await app.resolve(UsersService);
  });

  afterAll(async () => {
    await app.stop();
  });

  beforeEach(async () => {
    await (await app.resolve(Database)).reset();   // FakeDatabase impl
  });

  it('creates a user and finds it', async () => {
    const created = await users.create({ email: 'ada@x.com' });
    const found   = await users.findById(created.id);
    expect(found).toEqual(created);
  });
});
```

## Що ви отримуєте від реального Application {#what-you-get-from-a-real-application}

- **Життєвий цикл** виконується. `onInit` та `onStart` для кожного
  провайдера. Виявляє помилки на кшталт «я забув дочекатися `connect()`».
- **Зв'язування** реальне. Контейнер розв'язує провайдерів із ваших
  модулів, а не з вашої тестової конфігурації. Виявляє відсутні або
  неправильно типізовані експорти.
- **Декоратори** застосовуються. `@Cache`, `@RateLimit`, `@Auth`,
  `@Validate` — усі виконуються. Виявляє помилки порядку декораторів.
- **Події** спрацьовують. Підписники отримують `module:initialized` та
  події життєвого циклу. Виявляє обробники, які падають під час підписки.

Що ви пропускаєте:

- Транспорт. Виклики йдуть безпосередньо через контейнер, а не по
  мережі.
- Реальні бекенди (база даних, redis, сторонні API). Замінюйте їх
  фіктивними реалізаціями через масив кортежів `providers`.

## Час життя фікстур {#fixture-lifetime}

Три патерни:

### Набір тестів — найшвидший {#per-suite--fastest}

```typescript
beforeAll(...);          // boot once
afterAll(...);           // shut down once
beforeEach(...);         // reset state per test
```

Добре підходить, коли більшість тестів мають однакову конфігурацію.
Ризик: витік стану між тестами, якщо ви забудете скинути стан у
`beforeEach`.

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

Повільніший (запуск на кожен тест), але без витоку стану.
Використовуйте, коли тестам потрібні різні конфігурації.

### Гібридний {#hybrid}

```typescript
beforeAll(...);          // boot the heavy stuff (modules) once
beforeEach(...);         // reset light stuff (database, cache) per test
```

Правильний баланс для більшості наборів тестів.

## Хелпери {#helpers}

Типове налаштування тестів заслуговує на хелпер. Опція `providers`
типізована як `Array<[InjectionToken<unknown>, Provider<unknown>]>`
(`CreateOptions`, `IModuleOptions.imports` у
`packages/titan/src/application/application.ts`), тож функція запуску
на рівні набору тестів просто розгортає будь-які додаткові кортежі:

```typescript
// test/setup.ts
import { Application } from '@omnitron-dev/titan';
import type { InjectionToken, Provider } from '@omnitron-dev/titan/nexus';

export async function bootTestApp(
  extraProviders: Array<[InjectionToken<unknown>, Provider<unknown>]> = [],
) {
  const app = await Application.create({
    modules:   [AppModule],
    providers: [
      [Database, { useClass: FakeDatabase }],
      ...extraProviders,
    ],
    disableGracefulShutdown: true,
  });
  await app.start();
  return app;
}
```

Зменшує кількість шаблонного коду в кожному тестовому файлі:

```typescript
const app = await bootTestApp([[REDIS, { useValue: fakeRedis }]]);
```

Для мокування на рівні контейнера, шпигунства та запису взаємодій без
запуску повного життєвого циклу зверніться до хелперів
`@omnitron-dev/testing/titan` (`createTestModule`, `MockProvider`,
`createMockProvider`), описаних у розділі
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

  const app = await Application.create(TestModule, { disableGracefulShutdown: true });
  await app.start();

  expect(order).toEqual(['A', 'B']);

  await app.stop();
});
```

## Тестування асинхронних помилок запуску {#testing-async-startup-failures}

```typescript
it('aborts start when onInit throws', async () => {
  @Injectable()
  class Broken implements OnInit {
    async onInit() { throw new Error('boom'); }
  }

  @Module({ providers: [Broken] })
  class TestModule {}

  const app = await Application.create(TestModule, { disableGracefulShutdown: true });
  await expect(app.start()).rejects.toThrow('boom');

  // Failed start rolls back started modules and disposes the
  // container; the app settles in ApplicationState.Failed ('failed').
  expect(app.state).toBe('failed');
});
```

## Антипатерни {#anti-patterns}

- **Спільне використання одного застосунку для всіх наборів тестів.**
  Ізоляція тестів порушується. Кожен набір отримує власний або
  використовує один і ретельно скидає стан.
- **Забування `disableGracefulShutdown`.** Без нього кожен тестовий
  застосунок встановлює обробники SIGTERM; кілька тестових застосунків
  заважатимуть один одному.
- **Використання реальних бекендів.** Тести стають повільними та
  нестабільними. Використовуйте фіктивні реалізації; залиште тести з
  реальними бекендами для окремого, менш частого набору.
- **Тестування зв'язування одного методу.** Це завдання модульного
  тесту. Інтеграційні тести мають охоплювати взаємодії на рівні
  модулів.

→ Назад до [Огляду тестування](./overview.md).
