---
sidebar_position: 3
id: "ru/titan/testing/integration"
slug: "/ru/docs/titan/testing/integration"
title: "Интеграционные тесты"
description: "Запуск реального Application с фиктивной инфраструктурой."
locale: "ru"
canonicalId: "titan/testing/integration"
canonicalSha256: "8214c6829901c034"
---

# Интеграционные тесты {#integration-tests}

Интеграционный тест запускает реальный экземпляр Titan `Application` с выборочно подменённой инфраструктурой. Такой подход выявляет ошибки связывания зависимостей, жизненного цикла и композиции модулей, которые не способны отловить чистые модульные тесты.

Фиктивные реализации передаются через опцию `providers` — массив кортежей `[token, providerDefinition]`, который `Application.create` регистрирует после ваших модулей, благодаря чему они перекрывают собственные провайдеры модулей. Подробное описание механизма смотрите в разделе [Переопределение DI](./di-overrides.md).

## Паттерн {#the-pattern}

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

## Что даёт реальный Application {#what-you-get-from-a-real-application}

- **Работает жизненный цикл.** Для каждого провайдера выполняются `onInit` и `onStart`. Это помогает ловить ошибки вида «я забыл дождаться `connect()`».
- **Связывание реальное.** Контейнер разрешает провайдеры из ваших модулей, а не из тестовой обвязки. Это выявляет отсутствующие или неверно типизированные экспорты.
- **Применяются декораторы.** Все `@Cache`, `@RateLimit`, `@Auth`, `@Validate` выполняются как в работе. Это помогает находить ошибки порядка применения декораторов.
- **Отправляются события.** Подписчики получают `module:initialized` и события жизненного цикла. Это позволяет выявлять обработчики, падающие при подписке.

Что пропускается:

- Транспортный уровень. Вызовы идут напрямую через контейнер, без передачи по сети.
- Реальные бэкенды (база данных, Redis, сторонние API). Подменяйте их через массив кортежей `providers`.

## Время жизни фикстур {#fixture-lifetime}

Три подхода:

### На весь набор тестов — самый быстрый вариант {#per-suite--fastest}

```typescript
beforeAll(...);          // boot once
afterAll(...);           // shut down once
beforeEach(...);         // reset state per test
```

Подходит, когда большинство тестов используют общую конфигурацию. Риск: утечка состояния между тестами, если вы забудете сбрасывать его в `beforeEach`.

### На каждый тест — самый безопасный вариант {#per-test--safest}

```typescript
beforeEach(async () => {
  app = await Application.create(...);
  await app.start();
});

afterEach(async () => {
  await app.stop();
});
```

Медленнее (запуск перед каждым тестом), но без утечек состояния. Используйте, когда тестам требуются разные конфигурации.

### Гибридный подход {#hybrid}

```typescript
beforeAll(...);          // boot the heavy stuff (modules) once
beforeEach(...);         // reset light stuff (database, cache) per test
```

Оптимальный баланс для большинства наборов тестов.

## Вспомогательные функции {#helpers}

Типовая настройка тестов заслуживает отдельной вспомогательной функции. Опция `providers` типизирована как `Array<[InjectionToken<unknown>, Provider<unknown>]>` (`CreateOptions`, `IModuleOptions.imports` в `packages/titan/src/application/application.ts`), поэтому функция запуска для набора тестов просто разворачивает дополнительные кортежи:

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

Сокращает шаблонный код в каждом тестовом файле:

```typescript
const app = await bootTestApp([[REDIS, { useValue: fakeRedis }]]);
```

Для мокирования на уровне контейнера, шпионов и записи взаимодействий без запуска полного жизненного цикла используйте вспомогательные инструменты `@omnitron-dev/testing/titan` (`createTestModule`, `MockProvider`, `createMockProvider`), описанные в разделе [Переопределение DI](./di-overrides.md).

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

  const app = await Application.create(TestModule, { disableGracefulShutdown: true });
  await app.start();

  expect(order).toEqual(['A', 'B']);

  await app.stop();
});
```

## Тестирование асинхронных ошибок запуска {#testing-async-startup-failures}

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

## Антипаттерны {#anti-patterns}

- **Использование одного приложения для всех наборов тестов.** Это нарушает изоляцию тестов. Каждый набор должен создавать собственное приложение, либо используйте одно, но со строгим сбросом состояния.
- **Пропуск `disableGracefulShutdown`.** Без этой настройки каждое тестовое приложение устанавливает обработчики SIGTERM; несколько тестовых приложений начинают мешать друг другу.
- **Использование реальных бэкендов.** Тесты становятся медленными и нестабильными. Используйте фиктивные реализации, а тесты с реальными бэкендами вынесите в отдельный, реже запускаемый набор.
- **Проверка связывания одного метода.** Это задача модульного теста. Интеграционные тесты должны охватывать взаимодействия на уровне модулей.

→ Назад к [Обзору тестирования](./overview.md).
