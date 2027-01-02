---
sidebar_position: 3
id: "ru/testing/integration"
slug: "/ru/docs/testing/integration"
title: "Паттерны интеграционного тестирования"
description: "Настоящий Application, фиктивные внешние границы — масштабируемые рецепты."
locale: "ru"
canonicalId: "testing/integration"
canonicalSha256: "fc0b6e3c334f3097"
---

# Паттерны интеграционного тестирования {#integration-patterns}

На интеграционном уровне скрывается ~70% всех ошибок. Модули связываются с помощью настоящего DI, однако внешние сервисы (БД, почтовый сервис, платёжный провайдер, S3) заменяются фиктивными реализациями. Это уровень с наилучшим соотношением сигнала и шума.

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

Составные части:

- **`Application` с `registerModule` + `app.register(..., { override: true })`**
  связывает классы с декоратором `@Module` и фабрики `DynamicModule` (`forRoot`,
  `forTest`) с полноценным DI и хуками жизненного цикла. Используйте `createTestModule` из
  `@omnitron-dev/testing/titan` только для обычных объектов Nexus `IModule` (например,
  `createModule({ name, providers, imports })`) и переопределения провайдеров только на уровне
  контейнера — `createTestModule` вызывает `Container.loadModule` напрямую и не считывает
  метаданные декоратора `@Module` или дескрипторы `DynamicModule` без свойства `.name` (см.
  [особенность `createTestModule`](./testing-package.md#createtestmoduleoptions--testmodule)).
- **`app.register(token, definition, { override: true })`** подменяет сервисы
  на внешних границах до вызова `app.start()`. (Передача `providers` в
  `Application.create({ modules, providers })` регистрирует дополнительные корневые
  провайдеры без `{ override: true }` и выбрасывает `DuplicateRegistrationError`,
  если модуль уже зарегистрировал этот токен.)
- **`app.resolve(...)`** извлекает любой провайдер, включая фиктивные реализации, чтобы
  тест мог проверить, какие вызовы были выполнены.
- **`app.stop()`** корректно освобождает контейнер и запускает хуки завершения работы.

Изоляция транзакций не входит в этот API — организуйте её самостоятельно в своих
`beforeEach`/`afterEach` вокруг соединения, которое разрешает ваш модуль, или
выделите каждому воркеру собственную базу данных (см. ниже).

## Паттерны фиктивных реализаций {#fake-patterns}

### Фиктивный почтовый сервис {#fake-mailer}

```typescript
class FakeMailer implements IMailer {
  public sent: SentMessage[] = [];

  async send(msg: SentMessage) {
    this.sent.push(msg);
  }
}
```

Просто записывает вызовы. Выполняйте проверки по `sent` после завершения действия.

### Фиктивные часы {#fake-clock}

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

Используйте фиктивные таймеры для **всего, что зависит от времени** — экспоненциальной задержки,
TTL, cron, debounce. Настоящие часы делают тесты медленными и нестабильными.

### Заглушка внешнего HTTP {#stubbed-external-http}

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

[`msw`](https://mswjs.io/) перехватывает запросы на сетевом уровне,
не требуя изменений в коде приложения.

## Изоляция и очистка базы данных {#transaction-rollback-in-detail}

Используйте `DatabaseTestingModule.forTest(...)` и `DatabaseTestingService` из
`@omnitron-dev/testing/titan`, когда набору тестов требуется повторяемая очистка схемы,
начальное заполнение данными (seeding) или изолированные схемы для каждого набора:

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

Вызывайте `await dbTesting.beforeEach()` и `await dbTesting.afterEach()` в своих
тестовых хуках для очистки и, при необходимости, повторного заполнения таблиц между тестами,
а также вызывайте `await dbTesting.afterAll()` при завершении работы. Для изоляции на уровне
транзакций без усечения всей базы данных оберните тело теста в
`dbTesting.runInTransaction(async (trx) => ...)` или
`dbTesting.runWithSavepoints(async (trx) => ...)` (учтите, что `createSavepoint`
и `rollbackToSavepoint` в `v0.4.51` всегда выбрасывают ошибку, так как `currentTransaction`
не задано). `assertDatabaseHas`, `assertDatabaseMissing`
и `assertDatabaseCount` возвращают `Promise<boolean>` и никогда не выбрасывают исключения сами по
себе — всегда оборачивайте их в `expect(await dbTesting.assertDatabaseHas(...)).toBe(true)`.

**Предостережение**: изоляция в рамках транзакции распространяется только на запросы
в том же соединении; тесты, затрагивающие несколько соединений, не увидят незафиксированные
записи из других транзакций. Перенесите такие тесты в E2E или используйте `await` с
`DatabaseTestingModule.createIsolatedModule()`, который возвращает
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

Проверяет порядок жизненного цикла, срабатывание хуков и корректное освобождение ресурсов.

## Интеграция с базой данных {#database-integration}

### SQLite в памяти {#in-memory-sqlite}

Используйте `createTestDatabase` или `withTestDatabase` из `@omnitron-dev/testing/titan`
с параметром `forceSqlite: true`, когда вам нужен быстрый SQLite в памяти без внешних зависимостей:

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
- Тесты в основном выполняют чтение, а специфичные для Postgres возможности
  не задействованы.
- Скорость важнее реалистичности.

Без `forceSqlite: true` вызов `createTestDatabase({ dialect: 'postgres' })`
автоматически запускает контейнер Docker, если Docker доступен, или откатывается к
SQLite в памяти в противном случае (передайте `requireDocker: true`, чтобы завершать с ошибкой
вместо отката).

### Настоящий Postgres {#real-postgres}

Используйте настоящий Postgres, когда важны RLS, триггеры, рекомендательные блокировки (advisory locks)
или запросы jsonb, либо когда схема специфична для Postgres. Общий
тестовый стек доступен через вспомогательные функции окружения:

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

`port: 'auto'` запрашивает у ОС свободный порт — именно это позволяет запускать несколько
наборов тестов параллельно; фиксированный порт приводит к конфликтам, и в сообщении об ошибке
фигурирует порт, который тест никогда не выбирал.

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
    const port = app.netron!.transportServers.get('http')!.port!;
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

Это самый ценный вид интеграционных тестов — реальный формат передачи данных,
реальная сериализация, реальная аутентификация, реальные middleware. Отлавливает огромный
класс ошибок, которые упускают тесты с мокированным RPC.

## Проверки на основе событий {#event-driven-assertions}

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

`waitForEvents` разрешается массивом полезных нагрузок (по одной на каждое имя события)
в запрошенном порядке. Настраивайте ожидание **до** запуска действия — так вы избежите
состояний гонки. `createEventSpy(bus, 'user.created')` — альтернатива для случаев, когда
нужно проверить все отправленные события, а не дожидаться только первого.

## Пользовательские маршруты {#custom-routes}

Пользовательским маршрутам, работающим рядом с RPC, нужны собственные тесты:

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron!.transportServers.get('http')!.port!;

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

Обращайтесь к маршруту обычным `fetch`; проверяйте статус, заголовки,
тело ответа.

## Бюджет скорости {#speed-budget}

Чтобы набор интеграционных тестов оставался быстрым:

| Уровень | Бюджет на тест |
| ------- | -------------- |
| Голый модуль | <50 мс |
| С БД в памяти | <100 мс |
| С откатом Postgres | <200 мс |
| С реальным HTTP-обменом | <500 мс |
| С запуском Docker | исключён из общего набора |

Если вы выходите за эти пределы, скорее всего, вы проверяете слишком много в одном
тесте — разделите его или перенесите в E2E.

## Рекомендации для CI {#ci-considerations}

- **Параллелизм**: Vitest создаёт отдельный процесс для каждого файла. Тесты внутри одного файла
  делят общий процесс; тесты из разных файлов — нет. Сводите состояние на уровне
  файла к минимуму.
- **Соединения с БД**: ограничивайте размер пула в тестовой конфигурации; большое количество
  параллельных воркеров + большой пул = исчерпание соединений.
- **Повторное использование контейнеров**: в CI старайтесь переиспользовать контейнеры Docker
  между запусками (помечайте известным именем + не останавливайте автоматически).
- **Обновление снепшотов**: запускайте только за явным флагом `pnpm test --update`
  — никогда не обновляйте автоматически в CI.

## Лучшие практики {#best-practices}

- **Один тест — одно поведение.** Упавший тест должен указывать на одно конкретное
  изменение.
- **Настоящий DI в интеграционных тестах**, а не заглушки. Заглушки DI скрывают ошибки
  связывания.
- **Настоящий жизненный цикл `Application`**, а не мокированные хуки.
- **Переопределяйте на границах**: почтовый сервис, платёжный провайдер, сторонние API.
  Не переопределяйте внутренние сервисы.
- **Подменяйте часы**, никогда не используйте задержку (sleep).

## Антипаттерны {#anti-patterns}

- **Проверки по выводу в лог.** Логи меняются; проверяйте наблюдаемое
  состояние.
- **Проверки внутреннего состояния.** Используйте публичные API для интроспекции.
- **Зависимость от порядка тестов.** Каждый тест должен работать автономно.
- **Общий экземпляр приложения между тестами** без надлежащего сброса. Утечки состояния
  между тестами коварны.
- **Снепшот-тесты для недетерминированного вывода.** Временные метки,
  идентификаторы, хэши — исключайте или нормализуйте.

## Смотрите также {#see-also}

- [Обзор тестирования](./index.md)
- [Пакет тестирования](./testing-package.md) — `createTestModule` и API тестирования баз данных
- [Тестирование компонентов React](./react.md)
- [Кросс-рантайм тестирование](./cross-runtime.md)
- [Titan / Тестирование / Переопределения DI](../titan/testing/di-overrides.md)
