---
sidebar_position: 3
id: "ru/testing/integration"
slug: "/ru/docs/testing/integration"
title: "Паттерны интеграционного тестирования"
description: "Реальный Application и фиктивные границы — масштабируемые рецепты тестирования."
locale: "ru"
canonicalId: "testing/integration"
canonicalSha256: "1abefa63101bb562"
---

# Паттерны интеграционного тестирования {#integration-patterns}

На уровне интеграции скрывается около 70% всех ошибок. Модули связываются друг с другом через настоящий DI, однако внешние сервисы (БД, почтовый сервис, платёжный провайдер, S3) заменяются фиктивными реализациями. Именно этот уровень даёт наилучшее соотношение сигнала к шуму.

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

Основные элементы:

- **`createTestModule`** собирает контейнер из ваших модулей, переопределений провайдеров и моков. Вызовите на нём `createApplication()`, если тесту нужен полный жизненный цикл `Application`, а не только контейнер.
- **`providers`** принимает пары `[token, definition]` и заменяет сервисы на внешних границах фиктивными реализациями. `mocks` принимает записи вида `{ token, mock, spy? }`, когда вам нужен мок-объект вместо класса.
- **`getContainer().resolve(...)`** извлекает из контейнера любую зависимость, включая фиктивные реализации, чтобы тест мог проверить, что именно было вызвано.
- **`cleanup()`** освобождает контейнер и всё, что было им запущено.

Изоляция транзакций не входит в этот API — организуйте её самостоятельно в хуках `beforeEach`/`afterEach` вокруг соединения, которое разрешает ваш модуль, либо выделите каждому воркеру собственную базу данных (см. ниже).

## Паттерны для фиктивных зависимостей {#fake-patterns}

### Фиктивный почтовый сервис {#fake-mailer}

```typescript
class FakeMailer implements IMailer {
  public sent: SentMessage[] = [];

  async send(msg: SentMessage) {
    this.sent.push(msg);
  }
}
```

Он просто записывает вызовы. После выполнения действия проверьте содержимое `sent`.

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

Используйте фиктивные таймеры для **всего, что зависит от времени** — экспоненциальной задержки (backoff), TTL, cron, устранения дребезга (debounce). Настоящие часы делают тесты медленными и нестабильными.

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

[`msw`](https://mswjs.io/) перехватывает запросы на сетевом уровне без каких-либо изменений в коде приложения.

## Изоляция и очистка базы данных {#transaction-rollback-in-detail}

Используйте `DatabaseTestingModule.forTest(...)` и `DatabaseTestingService` из `@omnitron-dev/testing/titan`, когда набору тестов требуется воспроизводимая очистка схемы, заполнение начальными данными или изолированные схемы для каждого набора:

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

Вызывайте `await dbTesting.beforeEach()` и `await dbTesting.afterEach()` в тестовых хуках для очистки и, при необходимости, повторного заполнения таблиц между тестами, а также `await dbTesting.afterAll()` при завершении работы. Когда тест оборачивает собственные запросы к PostgreSQL в транзакцию, методы `dbTesting.createSavepoint('sp1')` и `dbTesting.rollbackToSavepoint('sp1')` откатывают вложенные изменения без полной очистки всей базы данных, а `assertDatabaseHas`, `assertDatabaseMissing` и `assertDatabaseCount` позволяют напрямую проверять сохранённые строки.

**Ограничение**: изоляция на уровне транзакции охватывает только запросы в рамках того же соединения; тесты, использующие несколько соединений, не увидят незафиксированные записи из других транзакций. Перенесите такие сценарии в E2E-тесты или используйте `DatabaseTestingModule.createIsolatedModule()`.

## Тест жизненного цикла {#lifecycle-test}

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';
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

  const mod = createTestModule({ modules: [new AModule(), new BModule()] });
  const app = await mod.createApplication();
  await app.start();

  expect(calls).toEqual(['A', 'B']);
  await mod.cleanup();
});
```

Проверяет порядок этапов жизненного цикла, срабатывание хуков и корректное освобождение ресурсов при очистке.

## Интеграция с базой данных {#database-integration}

### SQLite в памяти {#in-memory-sqlite}

Используйте `createTestDatabase` или `withTestDatabase` из `@omnitron-dev/testing/titan` с параметром `forceSqlite: true`, когда вам нужна быстрая база SQLite в памяти без внешних зависимостей:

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

Используйте этот вариант, когда:
- В тестах преобладает чтение и специфичные для Postgres возможности не задействуются.
- Скорость важнее реалистичности.

Без `forceSqlite: true` вызов `createTestDatabase({ dialect: 'postgres' })` автоматически запускает контейнер Docker, если Docker доступен, и переключается на SQLite в памяти в противном случае (передайте `requireDocker: true`, чтобы завершать тест с ошибкой вместо такого переключения).

### Настоящий Postgres {#real-postgres}

Используйте настоящий Postgres, когда важны RLS, триггеры, рекомендательные блокировки или запросы к jsonb, либо когда схема специфична для Postgres. Общий тестовый стек доступен через вспомогательные функции окружения:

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
  mod = createTestModule({
    modules: [new AppModule()],
    providers: [[DATABASE_URL_TOKEN, { useValue: `postgres://test:test@localhost:${port}/test` }]],
  });
});
```

Параметр `port: 'auto'` запрашивает у ОС свободный порт и именно это позволяет запускать несколько наборов тестов параллельно — фиксированный порт приведёт к конфликтам, причём в сообщении об ошибке будет указан порт, который тест даже не выбирал.

## Интеграционные тесты Netron {#netron-integration-tests}

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';
import { NetronClient } from '@omnitron-dev/netron-browser';
import type { Application } from '@omnitron-dev/titan';

describe('end-to-end users service', () => {
  let mod: TestModule;
  let app: Application;
  let client: NetronClient;

  beforeEach(async () => {
    mod = createTestModule({ modules: [new AppModule()] });
    app = await mod.createApplication();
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
    await mod.cleanup();
  });

  it('returns a user over the wire', async () => {
    const users = await client.service<UsersService>('users');
    const u     = await users.findById('u_42');
    expect(u.email).toBe('a@b.c');
  });
});
```

Это наиболее ценный вид интеграционных тестов — реальный формат передачи данных, реальная сериализация, реальная аутентификация и реальный middleware. Он выявляет огромный класс ошибок, которые упускают тесты с моками RPC.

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

`waitForEvents` возвращает по одной полезной нагрузке на каждое имя события в запрошенном порядке. Настраивайте ожидание **до** запуска действия — это исключает состояние гонки. Альтернативой служит `createEventSpy(bus, 'user.created')`, когда вам нужно проверить все отправленные события, а не дожидаться только первого.

## Пользовательские маршруты {#custom-routes}

Пользовательские маршруты, работающие наряду с RPC, требуют отдельных тестов:

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron.transportServers.get('http')!.port!;

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

Обратитесь к маршруту через обычный `fetch` и проверьте статус ответа, заголовки и тело.

## Бюджет скорости {#speed-budget}

Чтобы набор интеграционных тестов оставался быстрым:

| Уровень | Бюджет на один тест |
| ------- | ------------------- |
| Голый модуль | <50 мс |
| С БД в памяти | <100 мс |
| С откатом транзакций Postgres | <200 мс |
| С реальным HTTP-обменом | <500 мс |
| С запуском Docker | исключается из общего набора |

Если вы выходите за эти пределы, вероятно, вы проверяете слишком много в одном тесте — разделите его или перенесите сценарий в E2E.

## Особенности работы в CI {#ci-considerations}

- **Параллелизм**: Vitest создаёт отдельный процесс (fork) для каждого файла. Тесты внутри одного файла разделяют общий процесс, а тесты в разных файлах — нет. Старайтесь минимизировать состояние на уровне файла.
- **Соединения с БД**: ограничивайте размер пула в конфигурации тестов; множество параллельных воркеров с большим пулом быстро исчерпают лимит соединений.
- **Повторное использование контейнеров**: в CI старайтесь переиспользовать контейнеры Docker между запусками (задайте им известное имя и отключите автоматическую остановку).
- **Обновление снимков**: разрешайте обновление только по явной команде `pnpm test --update` — никогда не обновляйте снимки автоматически в CI.

## Лучшие практики {#best-practices}

- **Один тест — одно поведение.** Упавший тест должен указывать на одно конкретное изменение.
- **Настоящий DI в интеграционных тестах**, а не заглушки. Заглушки вместо DI скрывают ошибки связывания зависимостей.
- **Настоящий жизненный цикл Application**, а не замоканные хуки.
- **Переопределяйте зависимости на границах**: почтовый сервис, платёжный провайдер, сторонние API. Не переопределяйте внутренние сервисы.
- **Используйте фиктивные часы**, никогда не вызывайте sleep.

## Антипаттерны {#anti-patterns}

- **Проверки по выводу в лог.** Логи меняются; проверяйте наблюдаемое состояние.
- **Проверки приватного состояния.** Для интроспекции используйте публичные API.
- **Зависимость от порядка выполнения тестов.** Каждый тест должен работать автономно.
- **Общий экземпляр приложения между тестами** без надлежащего сброса. Утечки состояния между тестами крайне коварны.
- **Снимки для недетерминированного вывода.** Временные метки, идентификаторы, хеши — исключайте их или очищайте перед сравнением.

## Смотрите также {#see-also}

- [Обзор тестирования](./index.md)
- [Пакет тестирования](./testing-package.md) — `createTestModule` и API для тестирования баз данных
- [Тестирование React-компонентов](./react.md)
- [Кросс-рантайм тестирование](./cross-runtime.md)
- [Titan / Тестирование / Переопределения DI](../titan/testing/di-overrides.md)
