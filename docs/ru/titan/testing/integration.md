---
sidebar_position: 3
id: "ru/titan/testing/integration"
slug: "/ru/docs/titan/testing/integration"
title: "Интеграционные тесты"
description: "Запуск реального Application с фиктивной инфраструктурой."
locale: "ru"
canonicalId: "titan/testing/integration"
canonicalSha256: "564355d2937bd5e6"
---

# Интеграционные тесты {#integration-tests}

Интеграционный тест запускает реальный `Application` Titan с выборочно подменённой инфраструктурой. Он выявляет ошибки связывания, жизненного цикла и композиции модулей, которые не способны обнаружить чистые модульные тесты.

Заменяйте инфраструктурные провайдеры до вызова `app.start()` с помощью `new Application(...)` + `app.registerModule(AppModule)` + `app.register(token, def, { override: true })` (или подменяйте инфраструктурный модуль в `TestAppModule`). Обратите внимание, что `Application.create({ providers })` регистрирует дополнительные корневые провайдеры **без** `{ override: true }` и выбрасывает `DuplicateRegistrationError`, если модуль уже зарегистрировал этот токен. Подробное описание механизма см. в разделе [Переопределения DI](./di-overrides.md).

## Паттерн {#the-pattern}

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

## Что даёт реальный Application {#what-you-get-from-a-real-application}

- Запускается **жизненный цикл**: `onInit` / `onDestroy` провайдера и `onStart` / `onStop` декоратора `@Module`. Позволяет отловить ошибки вида «я забыл дождаться `connect()`».
- **Связывание** реальное. Контейнер разрешает провайдеры из ваших модулей, а не из тестовой конфигурации. Выявляет отсутствующие или неверно типизированные экспорты.
- Применяются **декораторы**: оборачивающие перехватчики (`@Retry`, `@Timeout`, `@Memoize`) и метаданные DI активны (обратите внимание, что проверки RPC-уровня `@Auth` и `@Contract` выполняются при сетевых вызовах Netron, а `@RateLimit`/`@Cache` из `@omnitron-dev/titan/decorators` содержат только метаданные).
- Генерируются **события**. Подписчики получают `module:registered`, `module:started`, `module:stopped` и события жизненного цикла. Выявляет обработчики, падающие при подписке.

Что пропускается:

- Транспорт. Вызовы идут напрямую через контейнер, а не по сети.
- Реальные бэкенды (база данных, redis, сторонние API). Заменяйте их фиктивными реализациями через `app.register(..., { override: true })` или тестовый модуль.

## Время жизни фикстур {#fixture-lifetime}

Три паттерна:

### На весь набор тестов — самый быстрый {#per-suite--fastest}

```typescript
beforeAll(...);          // boot once
afterAll(...);           // shut down once
beforeEach(...);         // reset state per test
```

Подходит, когда большинство тестов используют общую настройку. Риск: утечка состояния между тестами, если вы забудете сбросить его в `beforeEach`.

### На каждый тест — самый надёжный {#per-test--safest}

```typescript
beforeEach(async () => {
  app = await Application.create(...);
  await app.start();
});

afterEach(async () => {
  await app.stop();
});
```

Медленнее (запуск перед каждым тестом), но без утечки состояния. Используйте, когда тестам требуются различные конфигурации.

### Гибридный {#hybrid}

```typescript
beforeAll(...);          // boot the heavy stuff (modules) once
beforeEach(...);         // reset light stuff (database, cache) per test
```

Оптимальный баланс для большинства наборов тестов.

## Вспомогательные функции {#helpers}

Для типовой настройки тестов стоит вынести вспомогательную функцию, которая регистрирует `AppModule` и применяет переопределения с `{ override: true }` до вызова `start()`:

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

Сокращает объём шаблонного кода в каждом тестовом файле:

```typescript
const app = await bootTestApp([[REDIS, { useValue: fakeRedis }]]);
```

Для мокирования, шпионажа и записи взаимодействий на уровне контейнера без запуска полного жизненного цикла используйте вспомогательные инструменты из `@omnitron-dev/testing/titan` (`createTestModule`, `MockProvider`, `createMockProvider`), описанные в разделе [Переопределения DI](./di-overrides.md).

## Тестирование хуков жизненного цикла {#testing-lifecycle-hooks}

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

## Тестирование асинхронных сбоев запуска {#testing-async-startup-failures}

Поскольку `Application.create()` вызывает `container.eagerlyInitialize()`, исключение в `onInit()` eager-провайдера отклоняет сам вызов `Application.create()`. Исключение в `onStart()` декоратора `@Module` отклоняет `app.start()` и оставляет `app.state === 'failed'`:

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

## Антипаттерны {#anti-patterns}

- **Общий экземпляр приложения на все наборы тестов.** Нарушается изоляция тестов. Создавайте отдельный экземпляр для каждого набора или тщательно сбрасывайте состояние.
- **Отсутствие `processHandlers: false`.** Без `processHandlers: false` каждое тестовое приложение привязывает обработчики `SIGTERM`/`SIGINT`/`SIGHUP` и фатальных ошибок к `process`, из-за чего несколько тестовых приложений мешают друг другу. (Комбинируйте с `disableGracefulShutdown: true`, если также нужно пропустить задачи штатного завершения работы.)
- **Использование реальных бэкендов.** Тесты становятся медленными и нестабильными. Используйте фиктивные реализации; тесты с реальными бэкендами выносите в отдельный, реже запускаемый набор.
- **Проверка связывания одного метода.** Это задача модульного теста. Интеграционные тесты должны охватывать взаимодействия на уровне модулей.

→ Назад к [Обзору тестирования](./overview.md).
