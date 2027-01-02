---
sidebar_position: 3
id: "ru/testing/integration"
slug: "/ru/docs/testing/integration"
title: "Паттерны интеграционного тестирования"
description: "Реальный Application, поддельные границы — масштабируемые рецепты."
locale: "ru"
canonicalId: "testing/integration"
canonicalSha256: "b628d40c5a78e59e"
---

# Паттерны интеграционного тестирования {#integration-patterns}

На интеграционном уровне скрывается около 70% всех ошибок. Модули связываются с помощью настоящего DI, а внешние сервисы (БД, почтовый сервис, платёжный провайдер, S3) заменяются заглушками. Именно этот уровень даёт наилучшее соотношение сигнал/шум.

## Базовый паттерн {#the-base-pattern}

```typescript
import { describe, beforeEach, afterEach, it, expect } from 'vitest';
import { Application } from '@omnitron-dev/titan';
import { AppModule } from '../src/app.module.js';

describe('user invite flow', () => {
  let app: Application;

  beforeEach(async () => {
    app = new Application({
      processHandlers: false,
      disableGracefulShutdown: true,
    });
    await app.registerModule(AppModule);
    app.register(MAILER_TOKEN, { useClass: FakeMailer }, { override: true });
    app.register(PAYMENT_PROVIDER, { useClass: FakeProvider }, { override: true });
    await app.start();
  });

  afterEach(async () => {
    await app.stop();
  });

  it('happy path', async () => {
    const users = app.resolve(UsersService);
    const mailer = app.resolve(MAILER_TOKEN) as FakeMailer;

    await users.invite({ email: 'a@b.c' });

    expect(mailer.sent).toMatchObject([{ to: 'a@b.c', template: 'invite' }]);
  });
});
```

Основные элементы:

- **`Application` с `registerModule` + `app.register(..., { override: true })`**
  связывает классы с декоратором `@Module` и фабрики `DynamicModule` (`forRoot`,
  `forTest`) с полноценным DI и хуками жизненного цикла. Используйте `createTestModule` из
  `@omnitron-dev/testing/titan` только для обычных объектов Nexus `IModule` (например,
  `createModule({ name, providers, imports })`) и переопределений провайдеров
  исключительно на уровне контейнера — `createTestModule` вызывает `Container.loadModule`
  напрямую и не считывает метаданные декоратора `@Module` или дескрипторы `DynamicModule`
  без свойства `.name` (подробнее см.
  [предупреждение о `createTestModule`](./testing-package.md#createtestmoduleoptions--testmodule)).
- **`app.register(token, definition, { override: true })`** подменяет
  сервисы на внешних границах до вызова `app.start()`. (Передача `providers` в
  `Application.create({ modules, providers })` регистрирует дополнительные корневые
  провайдеры без `{ override: true }` и выбрасывает `DuplicateRegistrationError`,
  если модуль уже зарегистрировал этот токен.)
- **`app.resolve(...)`** извлекает любой провайдер, включая заглушки, чтобы тест мог
  проверить, что именно вызывалось.
- **`app.stop()`** освобождает контейнер и корректно выполняет хуки завершения.

Изоляция транзакций не входит в этот API — организуйте её в собственных
`beforeEach`/`afterEach` вокруг соединения, которое разрешает ваш модуль, либо
выделите каждому воркеру собственную базу данных (см. ниже).

## Паттерны заглушек {#fake-patterns}

### Заглушка почтового сервиса {#fake-mailer}

```typescript
class FakeMailer implements IMailer {
  public sent: SentMessage[] = [];

  async send(msg: SentMessage) {
    this.sent.push(msg);
  }
}
```

Просто записывает вызовы. После выполнения действия проверяйте содержимое `sent`.

### Поддельные часы {#fake-clock}

```typescript
import { vi } from 'vitest';

beforeEach(() => vi.useFakeTimers());
afterEach(()  => vi.useRealTimers());

it('respects backoff', async () => {
  const promise = withRetry(() => failOnce());
  await vi.advanceTimersByTimeAsync(500);
  await vi.advanceTimersByTimeAsync(1_000);
  expect(await promise).toBe('success');
});
```

Используйте поддельные таймеры для **всего, что зависит от времени** — экспоненциальной задержки,
TTL, cron, debounce. Настоящие часы делают тесты медленными и нестабильными.

### Заглушки для внешнего HTTP {#stubbed-external-http}

```typescript
import { setupServer } from 'msw/node';
import { http, HttpResponse } from 'msw';

const server = setupServer(
  http.get('https://api.partner.example/v1/users/:id', () =>
    HttpResponse.json({ id: 'remote-1', email: 'partner@x.com' })),
);

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(()  => server.close());
```

[`msw`](https://mswjs.io/) перехватывает запросы на сетевом уровне
без изменения кода приложения.

## Изоляция и очистка базы данных {#transaction-rollback-in-detail}

Используйте `DatabaseTestingModule.forTest(...)` и `DatabaseTestingService` из
`@omnitron-dev/testing/titan`, когда набору тестов требуется воспроизводимая очистка схемы,
заполнение начальными данными (seeding) или изолированные схемы на каждый набор тестов:

```typescript
import { Application } from '@omnitron-dev/titan';
import {
  DatabaseTestingModule,
  DATABASE_TESTING_SERVICE,
  type DatabaseTestingService,
} from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

// Load DynamicModules (`forTest` / `forRoot`) and `@Module` classes through
// `Application.create(...)`, not `createTestModule(...)`.
const app = await Application.create({
  modules: [
    DatabaseTestingModule.forTest({
      connection: { dialect: 'postgres', connection: process.env.TEST_POSTGRES_URL! },
      autoClean: true,
      preserveTables: ['migrations'],
    }),
    AppModule,
  ],
  processHandlers: false,
  disableGracefulShutdown: true,
});

// DATABASE_TESTING_SERVICE is registered with an async factory — resolve with resolveAsync()
// (synchronous `resolve()` throws AsyncResolutionError).
const dbTesting = await app.container.resolveAsync(DATABASE_TESTING_SERVICE) as DatabaseTestingService;
await dbTesting.initialize();
```

Вызывайте `await dbTesting.beforeEach()` и `await dbTesting.afterEach()` в
тестовых хуках, чтобы очищать и при необходимости заново заполнять таблицы между тестами,
а в завершении вызывайте `await dbTesting.afterAll()`. Когда тест оборачивает собственные запросы
к PostgreSQL в транзакцию, `dbTesting.createSavepoint('sp1')` и
`dbTesting.rollbackToSavepoint('sp1')` откатывают вложенные изменения без
очистки всей базы данных. Методы `assertDatabaseHas`, `assertDatabaseMissing`
и `assertDatabaseCount` возвращают `Promise<boolean>` и сами по себе никогда не выбрасывают
исключений — всегда оборачивайте их в `expect(await dbTesting.assertDatabaseHas(...)).toBe(true)`.

**Предупреждение**: изоляция на уровне транзакции охватывает только запросы в том же
соединении; тесты, использующие несколько соединений, не увидят незафиксированные записи
между транзакциями. Перенесите такие тесты в E2E или используйте
`await DatabaseTestingModule.createIsolatedModule()`, который возвращает
`Promise<{ module, service?, cleanup }>`.

## Тест жизненного цикла {#lifecycle-test}

```typescript
import { Application } from '@omnitron-dev/titan';
import { Module } from '@omnitron-dev/titan/decorators';
import type { IModule } from '@omnitron-dev/titan/nexus';

it('runs lifecycle hooks in module order', async () => {
  const calls: string[] = [];

  @Module({ providers: [] })
  class AModule implements IModule {
    readonly name = 'A';
    async onStart() { calls.push('A'); }
  }

  @Module({ imports: [AModule], providers: [] })
  class BModule implements IModule {
    readonly name = 'B';
    async onStart() { calls.push('B'); }
  }

  const app = await Application.create({
    modules:                 [AModule, BModule],
    disableGracefulShutdown: true,
    processHandlers:         false,
  });
  await app.start();

  try {
    expect(calls).toEqual(['A', 'B']);
  } finally {
    await app.stop();
  }
});
```

Проверяет порядок этапов жизненного цикла, срабатывание хуков и освобождение ресурсов при завершении.

## Интеграция с базой данных {#database-integration}

### SQLite в памяти {#in-memory-sqlite}

Используйте `createTestDatabase` или `withTestDatabase` из `@omnitron-dev/testing/titan`
с параметром `forceSqlite: true`, если вам нужен быстрый SQLite в памяти без внешних зависимостей:

```typescript
import { Application } from '@omnitron-dev/titan';
import { withTestDatabase, DatabaseTestingModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

await withTestDatabase({ dialect: 'sqlite', forceSqlite: true }, async (ctx) => {
  const app = await Application.create({
    modules: [
      DatabaseTestingModule.forTest({ connection: ctx.connection, autoClean: true }),
      AppModule,
    ],
    processHandlers: false,
    disableGracefulShutdown: true,
  });
  await app.start();
  try {
    // Run assertions against ctx.connection
  } finally {
    await app.stop();
  }
});
```

Используйте, когда:
- Тесты в основном выполняют чтение и не задействуют
  специфичные возможности Postgres.
- Скорость важнее реалистичности.

Без `forceSqlite: true` вызов `createTestDatabase({ dialect: 'postgres' })`
автоматически запускает контейнер Docker, если Docker доступен, а в противном случае
переключается на SQLite в памяти (передайте `requireDocker: true`, чтобы завершаться с ошибкой
вместо такого отката).

### Настоящий Postgres {#real-postgres}

Используйте настоящий Postgres, когда важны RLS, триггеры, консультативные блокировки или запросы
jsonb, либо когда схема специфична для Postgres. К общему
тестовому стеку можно подключиться через вспомогательные функции окружения:

```typescript
import { Application } from '@omnitron-dev/titan';
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

const app = new Application({
  processHandlers: false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }, { override: true });
await app.start();
```

### Тестовая БД под управлением Docker {#docker-managed-test-db}

Когда набору тестов нужен собственный экземпляр вместо общего стека:

```typescript
import { Application } from '@omnitron-dev/titan';
import { DatabaseTestManager, type DockerContainer } from '@omnitron-dev/testing/docker';

let postgres: DockerContainer;
let app: Application;

beforeAll(async () => {
  postgres = await DatabaseTestManager.createPostgresContainer({ port: 'auto' });
}, 60_000);

afterAll(async () => {
  await postgres.cleanup();
});

beforeEach(async () => {
  const port = postgres.ports.get(5432);
  // Default createPostgresContainer credentials are testuser / testpass / testdb
  app = new Application({
    processHandlers: false,
    disableGracefulShutdown: true,
  });
  await app.registerModule(AppModule);
  app.register(
    DATABASE_URL_TOKEN,
    { useValue: `postgresql://testuser:testpass@localhost:${port}/testdb` },
    { override: true },
  );
  await app.start();
});
```

`port: 'auto'` запрашивает у ОС свободный порт, что позволяет запускать несколько
наборов тестов параллельно — фиксированный порт приведёт к конфликту, а в сообщении
об ошибке окажется порт, который тест даже не выбирал.

## Интеграционные тесты Netron {#netron-integration-tests}

```typescript
import { Application } from '@omnitron-dev/titan';
import { NetronClient } from '@omnitron-dev/netron-browser';

describe('end-to-end users service', () => {
  let app: Application;
  let client: NetronClient;

  beforeEach(async () => {
    app = await Application.create({
      modules:                 [AppModule],
      disableGracefulShutdown: true,
      processHandlers:         false,
    });
    await app.start();

    // Register the transport server with `port: 0` and read back the port
    // the OS assigned — the server reports the port it bound, not the one
    // it was asked for.
    const port = app.netron.transportServers.get('http')!.port!;
    client = new NetronClient({ url: `http://localhost:${port}` });
    await client.connect();
  });

  afterEach(async () => {
    await client.disconnect();
    await app.stop();
  });

  it('returns a user over the wire', async () => {
    const users = client.service<UsersService>('users');
    const u     = await users.findById('u_42');
    expect(u.email).toBe('a@b.c');
  });
});
```

Это наиболее ценный интеграционный тест — реальный сетевой формат,
реальная сериализация, реальная аутентификация, реальные middleware. Он отлавливает
целый класс ошибок, которые упускают тесты с замоканным RPC.

## Событийные проверки {#event-driven-assertions}

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

it('fires user.created after invite', async () => {
  const bus = app.resolve(EVENT_BUS_TOKEN);
  const users = app.resolve(UsersService);

  const eventPromise = waitForEvents(bus, ['user.created'], 2_000);
  await users.invite({ email: 'a@b.c' });

  const [user] = await eventPromise;
  expect(user.email).toBe('a@b.c');
});
```

`waitForEvents` разрешается одним массивом полезных данных на каждое имя события в запрошенном
порядке. Настраивайте ожидание **до** запуска действия — это исключает состояние гонки.
`createEventSpy(bus, 'user.created')` служит альтернативой, когда нужно
проверить все сгенерированные события, а не просто дождаться первого.

## Пользовательские маршруты {#custom-routes}

Пользовательским маршрутам, работающим наряду с RPC, нужны отдельные тесты:

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron.transportServers.get('http')!.port!;

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

Обращайтесь к маршруту с помощью обычного `fetch`; проверяйте статус, заголовки
и тело ответа.

## Бюджет времени выполнения {#speed-budget}

Чтобы интеграционный набор тестов оставался быстрым:

| Уровень | Бюджет на один тест |
| ---- | --------------- |
| Голый модуль | <50 мс |
| С БД в памяти | <100 мс |
| С откатом в Postgres | <200 мс |
| С реальным HTTP-обменом | <500 мс |
| С запуском Docker | исключён из общего набора |

Если вы выходите за эти пределы, вероятно, вы проверяете слишком много в
одном тесте — разделите его или перенесите в E2E.

## Особенности работы в CI {#ci-considerations}

- **Параллелизм**: Vitest создаёт отдельный процесс для каждого файла. Тесты внутри одного файла
  разделяют общий процесс; тесты в разных файлах — нет. Сводите состояние на уровне
  файла к минимуму.
- **Соединения с БД**: ограничивайте размер пула в тестовой конфигурации; большое количество
  параллельных воркеров плюс большой пул приводят к исчерпанию соединений.
- **Повторное использование контейнеров**: в CI старайтесь переиспользовать контейнеры Docker
  между запусками (задайте известное имя и отключите автоматическую остановку).
- **Обновление снимков**: выполняйте его только по явной команде `pnpm test --update`
  — никогда не обновляйте снимки автоматически в CI.

## Лучшие практики {#best-practices}

- **Один тест — одно поведение.** Упавший тест должен указывать на
  одно конкретное изменение.
- **Настоящий DI в интеграционных тестах**, без заглушек. Заглушки DI скрывают
  ошибки связывания.
- **Настоящий жизненный цикл Application**, а не замоканные хуки.
- **Переопределяйте на границах**: почтовый сервис, платёжный провайдер, сторонние
  API. Не переопределяйте внутренние сервисы.
- **Подменяйте часы**, никогда не используйте sleep.

## Антипаттерны {#anti-patterns}

- **Проверки по выводу в логи.** Логи меняются; проверяйте наблюдаемое
  состояние.
- **Проверки приватного состояния.** Используйте публичные API для интроспекции.
- **Зависимость от порядка тестов.** Каждый тест должен работать самостоятельно.
- **Совместное использование экземпляра приложения между тестами** без надлежащего сброса. Утечки состояния
  между тестами коварны.
- **Снимки для недетерминированного вывода.** Временные метки,
  идентификаторы, хеши — исключайте их или очищайте.

## Смотрите также {#see-also}

- [Обзор тестирования](./index.md)
- [Пакет для тестирования](./testing-package.md) — `createTestModule` и API для тестирования баз данных
- [Тестирование компонентов React](./react.md)
- [Кросс-рантайм тестирование](./cross-runtime.md)
- [Titan / Тестирование / Переопределения DI](../titan/testing/di-overrides.md)
