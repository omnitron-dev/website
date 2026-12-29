---
sidebar_position: 3
id: "ru/testing/integration"
slug: "/ru/docs/testing/integration"
title: "Паттерны интеграционного тестирования"
description: "Настоящее Application, фейковые границы — рецепты, которые масштабируются."
locale: "ru"
canonicalId: "testing/integration"
canonicalSha256: "9e09319977dc1322"
---

# Паттерны интеграционного тестирования {#integration-patterns}

На интеграционном слое прячется ~70% всех багов. Модули связываются
между собой через настоящий DI, но внешние сервисы (БД, почтовый сервис,
платёжный провайдер, S3) заменяются фейками. Это слой с наилучшим
соотношением сигнала к шуму.

## Базовый паттерн {#the-base-pattern}

```typescript
import { describe, beforeEach, afterEach, it, expect } from 'vitest';
import { createTestModule, type TestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

describe('user invite flow', () => {
  let mod: TestModule;

  beforeEach(() => {
    // `TestModuleOptions.modules` expects `IModule` instances (for example
    // `new AppModule()` or an object implementing `IModule`), not bare `@Module`
    // class constructors.
    mod = createTestModule({
      modules: [new AppModule()],
      providers: [
        [MAILER_TOKEN, { useClass: FakeMailer }],
        [PAYMENT_PROVIDER, { useClass: FakeProvider }],
      ],
    });
  });

  afterEach(async () => {
    await mod.cleanup();
  });

  it('happy path', async () => {
    const container = mod.getContainer();
    const users = container.resolve(UsersService);
    const mailer = container.resolve(MAILER_TOKEN) as FakeMailer;

    await users.invite({ email: 'a@b.c' });

    expect(mailer.sent).toMatchObject([{ to: 'a@b.c', template: 'invite' }]);
  });
});
```

Составные части:

- **`createTestModule`** собирает DI-контейнер из ваших модулей,
  переопределений провайдеров и моков для тестов на уровне контейнера через `mod.getContainer()`.
  Когда тесту требуется полный жизненный цикл `Application` (`start()` / `stop()`,
  хуки модулей, слушатели Netron), создавайте его напрямую с помощью
  `Application.create({ modules, providers, disableGracefulShutdown: true })`
  (см. [оговорку о `TestModule.createApplication()`](./testing-package.md#createtestmoduleoptions--testmodule)).
- **`providers`** принимает пары `[token, definition]` и подменяет
  сервисы на внешних границах фейками. `mocks` принимает
  записи вида `{ token, mock, spy? }`, когда вам нужен мок-объект вместо
  класса.
- **`getContainer().resolve(...)`** извлекает любой компонент, включая
  фейки, чтобы тест мог проверить, что именно было вызвано.
- **`cleanup()`** освобождает контейнер и всё, что он запустил.

Изоляция транзакций не входит в этот API — настройте её самостоятельно в
`beforeEach`/`afterEach` вокруг соединения, которое разрешает ваш модуль, либо
выделите каждому воркеру собственную базу данных (см. ниже).

## Паттерны фейков {#fake-patterns}

### Фейковый почтовый сервис {#fake-mailer}

```typescript
class FakeMailer implements IMailer {
  public sent: SentMessage[] = [];

  async send(msg: SentMessage) {
    this.sent.push(msg);
  }
}
```

Просто записывает вызовы. После действия проверьте содержимое `sent`.

### Фейковые часы {#fake-clock}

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

Используйте фейковые таймеры для **всего, что зависит от времени** — backoff,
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
`@omnitron-dev/testing/titan`, когда набору тестов нужна повторяемая очистка схемы,
наполнение начальными данными (seeding) или изолированные схемы для каждого набора:

```typescript
import {
  createTestModule,
  DatabaseTestingModule,
  DATABASE_TESTING_SERVICE,
  type DatabaseTestingService,
} from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

const mod = createTestModule({
  modules: [
    DatabaseTestingModule.forTest({
      connection: { dialect: 'postgres', connection: process.env.TEST_POSTGRES_URL! },
      autoClean: true,
      preserveTables: ['migrations'],
    }),
    new AppModule(),
  ],
});

// DATABASE_TESTING_SERVICE is registered with an async factory — resolve with resolveAsync()
// (synchronous `resolve()` throws AsyncResolutionError).
const dbTesting = await mod.getContainer().resolveAsync(DATABASE_TESTING_SERVICE) as DatabaseTestingService;
await dbTesting.initialize();
```

Вызывайте `await dbTesting.beforeEach()` и `await dbTesting.afterEach()` в своих
хуках тестов для очистки и при необходимости повторного заполнения таблиц между тестами, а
`await dbTesting.afterAll()` — при завершении работы. Когда тест оборачивает собственные запросы PostgreSQL
в транзакцию, `dbTesting.createSavepoint('sp1')` и
`dbTesting.rollbackToSavepoint('sp1')` откатывают вложенные изменения без
очистки всей базы данных. `assertDatabaseHas`, `assertDatabaseMissing`
и `assertDatabaseCount` возвращают `Promise<boolean>` и никогда не выбрасывают исключения сами по себе —
всегда оборачивайте их в `expect(await dbTesting.assertDatabaseHas(...)).toBe(true)`.

**Предостережение**: изоляция в рамках транзакции покрывает только запросы в том же
соединении; тесты, использующие несколько соединений, не увидят незафиксированные записи
между транзакциями. Перенесите такие тесты в E2E или вызовите с `await` метод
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

Проверяет порядок этапов жизненного цикла, срабатывание хуков и освобождение ресурсов при очистке.

## Интеграция с базой данных {#database-integration}

### SQLite в памяти {#in-memory-sqlite}

Используйте `createTestDatabase` или `withTestDatabase` из `@omnitron-dev/testing/titan`
с параметром `forceSqlite: true`, когда вам нужен быстрый SQLite в памяти без внешних зависимостей:

```typescript
import { withTestDatabase, DatabaseTestingModule, createTestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

await withTestDatabase({ dialect: 'sqlite', forceSqlite: true }, async (ctx) => {
  const mod = createTestModule({
    modules: [
      DatabaseTestingModule.forTest({ connection: ctx.connection, autoClean: true }),
      new AppModule(),
    ],
  });
  try {
    // Run assertions against ctx.connection
  } finally {
    await mod.cleanup();
  }
});
```

Используйте, когда:
- В тестах преобладает чтение и специфичные для Postgres возможности не
  задействуются.
- Скорость > реалистичность.

Без `forceSqlite: true` вызов `createTestDatabase({ dialect: 'postgres' })`
автоматически запускает Docker-контейнер, если Docker доступен, или откатывается
на SQLite в памяти в противном случае (передайте `requireDocker: true`, чтобы завершаться с ошибкой вместо
отката).

### Настоящий Postgres {#real-postgres}

Используйте настоящий Postgres, когда важны RLS, триггеры, рекомендательные блокировки (advisory locks) или jsonb-запросы,
либо когда схема специфична для Postgres. Общий тестовый стек
доступен через хелперы переменных окружения:

```typescript
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

mod = createTestModule({
  modules: [new AppModule()],
  providers: [[DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }]],
});
```

### Тестовая БД под управлением Docker {#docker-managed-test-db}

Когда набору тестов нужен собственный экземпляр вместо общего стека:

```typescript
import { DatabaseTestManager, type DockerContainer } from '@omnitron-dev/testing/docker';

let postgres: DockerContainer;

beforeAll(async () => {
  postgres = await DatabaseTestManager.createPostgresContainer({ port: 'auto' });
}, 60_000);

afterAll(async () => {
  await postgres.cleanup();
});

beforeEach(() => {
  const port = postgres.ports.get(5432);
  // Default createPostgresContainer credentials are testuser / testpass / testdb
  mod = createTestModule({
    modules: [new AppModule()],
    providers: [[DATABASE_URL_TOKEN, { useValue: `postgresql://testuser:testpass@localhost:${port}/testdb` }]],
  });
});
```

`port: 'auto'` запрашивает у ОС свободный порт — именно это позволяет нескольким
наборам тестов выполняться параллельно: фиксированный порт приводит к конфликтам, причём
в сообщении об ошибке указывается порт, который тест даже не выбирал.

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

Это наиболее ценный вид интеграционных тестов — настоящий сетевой формат,
настоящая сериализация, настоящая аутентификация, настоящие middleware. Отлавливает
огромный класс ошибок, которые упускают тесты с замоканным RPC.

## Проверки на основе событий {#event-driven-assertions}

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

it('fires user.created after invite', async () => {
  const container = mod.getContainer();
  const bus = container.resolve(EVENT_BUS_TOKEN);
  const users = container.resolve(UsersService);

  const eventPromise = waitForEvents(bus, ['user.created'], 2_000);
  await users.invite({ email: 'a@b.c' });

  const [user] = await eventPromise;
  expect(user.email).toBe('a@b.c');
});
```

`waitForEvents` разрешается массивом полезных нагрузок — по одной на каждое имя события, в том же
порядке, в котором они были запрошены. Настраивайте ожидание **до** запуска действия — это исключает состояние гонки.
`createEventSpy(bus, 'user.created')` служит альтернативой, когда вам нужно
проинспектировать все испущенные события, а не дожидаться только первого.

## Пользовательские маршруты {#custom-routes}

Пользовательские маршруты наряду с RPC нуждаются в собственных тестах:

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron.transportServers.get('http')!.port!;

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

Отправляйте запрос на маршрут обычным `fetch`; проверяйте статус, заголовки,
тело ответа.

## Бюджет скорости {#speed-budget}

Чтобы интеграционный набор тестов оставался быстрым:

| Уровень | Бюджет на тест |
| ------- | -------------- |
| Чистый модуль | <50 мс |
| С БД в памяти | <100 мс |
| С откатом в Postgres | <200 мс |
| С реальным HTTP-обменом | <500 мс |
| С запуском Docker | исключено из общего набора |

Если вы выходите за эти рамки, скорее всего, вы проверяете слишком много в
одном тесте — разделите его или перенесите в E2E.

## Особенности работы в CI {#ci-considerations}

- **Параллелизм**: Vitest создаёт форк для каждого файла. Тесты внутри одного файла
  разделяют общий процесс; тесты в разных файлах — нет. Сводите состояние уровня файла
  к минимуму.
- **Соединения с БД**: ограничивайте размер пула в тестовой конфигурации; большое число
  параллельных воркеров + крупный пул = исчерпание соединений.
- **Повторное использование контейнеров**: в CI предпочтительнее переиспользовать Docker-контейнеры
  между запусками (помечайте их известным именем и отключайте автоостановку).
- **Обновление снапшотов**: закрывайте его за явным флагом `pnpm test --update`
  — никогда не обновляйте снапшоты автоматически в CI.

## Лучшие практики {#best-practices}

- **Один тест — одно поведение.** Упавший тест должен указывать на
  единственное изменение.
- **Настоящий DI в интеграционных тестах**, а не заглушки. Заглушки для DI скрывают
  ошибки связывания зависимостей.
- **Настоящий жизненный цикл Application**, а не замоканные хуки.
- **Переопределяйте на границах**: почтовый сервис, платёжный провайдер, сторонние
  API. Не переопределяйте внутренние сервисы.
- **Используйте фейковые часы**, никогда не прибегайте к задержкам (sleep).

## Антипаттерны {#anti-patterns}

- **Проверки по выводу в логи.** Логи меняются; проверяйте наблюдаемое
  состояние.
- **Проверки приватного состояния.** Используйте публичные API для интроспекции.
- **Связывание порядка тестов.** Каждый тест должен работать независимо.
- **Совместное использование приложения между тестами** без надлежащего сброса. Утечки состояния
  между тестами крайне коварны.
- **Снапшот-тесты для недетерминированного вывода.** Временные метки,
  идентификаторы, хеши — исключайте или нормализуйте.

## Смотрите также {#see-also}

- [Обзор тестирования](./index.md)
- [Пакет тестирования](./testing-package.md) — `createTestModule` и API для тестирования БД
- [Тестирование React-компонентов](./react.md)
- [Кросс-рантайм тестирование](./cross-runtime.md)
- [Titan / Тестирование / Переопределение DI](../titan/testing/di-overrides.md)
