---
sidebar_position: 3
id: "ru/testing/integration"
slug: "/ru/docs/testing/integration"
title: "Паттерны интеграционного тестирования"
description: "Настоящий Application, фиктивные границы — масштабируемые рецепты тестирования."
locale: "ru"
canonicalId: "testing/integration"
canonicalSha256: "3f61bffeb4e0d74e"
---

# Паттерны интеграционного тестирования {#integration-patterns}

На интеграционном уровне скрывается ~70% ошибок. Модули связываются с помощью настоящего DI, но внешние сервисы (БД, почтовый сервис, платёжный провайдер, S3) заменяются фиктивными реализациями (фейками). Этот уровень обладает наивысшим соотношением сигнал/шум.

## Базовый паттерн {#the-base-pattern}

```typescript
import { describe, beforeEach, afterEach, it, expect } from 'vitest';
import { createTestModule, type TestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

describe('user invite flow', () => {
  let mod: TestModule;

  beforeEach(() => {
    mod = createTestModule({
      modules: [AppModule],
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

Составляющие:

- **`createTestModule`** собирает контейнер из ваших модулей, переопределений провайдеров и моков. Вызовите на нём `createApplication()`, если тесту требуется полный жизненный цикл `Application`, а не только контейнер.
- **`providers`** принимает пары `[token, definition]` и заменяет сервисы на внешних границах фейками. `mocks` принимает записи `{ token, mock, spy? }`, когда вам нужен мок-объект вместо класса.
- **`getContainer().resolve(...)`** извлекает что угодно, включая фейки, чтобы тест мог проверить, что именно вызывалось.
- **`cleanup()`** освобождает контейнер и всё, что он запустил.

Изоляция транзакций не входит в этот API — организуйте её в ваших собственных хуках `beforeEach`/`afterEach` вокруг подключения, которое разрешает ваш модуль, или выделите каждому воркеру собственную базу данных (см. ниже).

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

Просто записывает вызовы. Проверяйте `sent` после выполнения действия.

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

Используйте фиктивные таймеры для **всего, что зависит от времени** — экспоненциальной задержки (backoff), TTL, cron, debounce. Настоящие часы делают тесты медленными и нестабильными.

### Заглушка для внешнего HTTP {#stubbed-external-http}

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

[`msw`](https://mswjs.io/) перехватывает запросы на сетевом уровне без изменения кода приложения.

## Изоляция и очистка базы данных {#transaction-rollback-in-detail}

Используйте `DatabaseTestingModule.forTest(...)` и `DatabaseTestingService` из `@omnitron-dev/testing/titan`, когда набору тестов требуется повторяемая очистка схемы, наполнение тестовыми данными (seeding) или изолированные схемы для каждого набора:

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
    AppModule,
  ],
});

const dbTesting = mod.getContainer().resolve(DATABASE_TESTING_SERVICE) as DatabaseTestingService;
await dbTesting.initialize();
```

Вызывайте `await dbTesting.beforeEach()` и `await dbTesting.afterEach()` в ваших тестовых хуках для очистки и, при необходимости, повторного наполнения таблиц между тестами, а также вызывайте `await dbTesting.afterAll()` при завершении (teardown). Когда тест оборачивает свои запросы к PostgreSQL в транзакцию, `dbTesting.createSavepoint('sp1')` и `dbTesting.rollbackToSavepoint('sp1')` откатывают вложенные изменения без усечения всей базы данных, а `assertDatabaseHas`, `assertDatabaseMissing` и `assertDatabaseCount` напрямую проверяют сохранённые строки.

**Предостережение**: изоляция в рамках транзакции распространяется только на запросы в том же подключении; тесты, использующие несколько подключений, не увидят незафиксированные записи между транзакциями. Перенесите такие тесты в E2E или используйте `DatabaseTestingModule.createIsolatedModule()`.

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

Проверяет порядок этапов жизненного цикла, срабатывание хуков и освобождение ресурсов при очистке.

## Интеграция с базой данных {#database-integration}

### SQLite в памяти {#in-memory-sqlite}

Используйте `createTestDatabase` или `withTestDatabase` из `@omnitron-dev/testing/titan` с параметром `forceSqlite: true`, когда вам нужен быстрый SQLite в памяти без внешних зависимостей:

```typescript
import { withTestDatabase, DatabaseTestingModule, createTestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

await withTestDatabase({ dialect: 'sqlite', forceSqlite: true }, async (ctx) => {
  const mod = createTestModule({
    modules: [
      DatabaseTestingModule.forTest({ connection: ctx.connection, autoClean: true }),
      AppModule,
    ],
  });
  try {
    // Run assertions against ctx.connection
  } finally {
    await mod.cleanup();
  }
});
```

Когда использовать:
- В тестах преобладает чтение, а специфичные для Postgres возможности не задействуются.
- Скорость важнее реалистичности.

Без `forceSqlite: true` вызов `createTestDatabase({ dialect: 'postgres' })` автоматически запускает контейнер Docker, если Docker доступен, а в противном случае переключается на SQLite в памяти (передайте `requireDocker: true`, чтобы тест падал с ошибкой вместо переключения).

### Настоящий Postgres {#real-postgres}

Используйте настоящий Postgres, когда важны RLS, триггеры, рекомендательные блокировки (advisory locks) или запросы `jsonb`, либо когда схема специфична для Postgres. Общий тестовый стек доступен через хелперы переменных окружения:

```typescript
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

mod = createTestModule({
  modules: [AppModule],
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
    modules: [AppModule],
    providers: [[DATABASE_URL_TOKEN, { useValue: `postgres://test:test@localhost:${port}/test` }]],
  });
});
```

Параметр `port: 'auto'` запрашивает свободный порт у ОС и позволяет запускать несколько наборов тестов параллельно — фиксированный порт приводит к конфликтам, причём в сообщении об ошибке фигурирует порт, который тест даже не выбирал.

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
    mod = createTestModule({ modules: [AppModule] });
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

Это самый ценный интеграционный тест — реальный сетевой формат передачи данных, реальная сериализация, реальная аутентификация и реальный middleware. Он отлавливает огромный класс ошибок, которые пропускают тесты с замоканным RPC.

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

`waitForEvents` возвращает по одной полезной нагрузке на каждое имя события в запрошенном порядке. Настраивайте ожидание **до** запуска действия — это исключает состояние гонки (race condition). `createEventSpy(bus, 'user.created')` служит альтернативой, когда вы хотите проверить все отправленные события, а не просто дождаться первого.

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

Обращайтесь к маршруту с помощью обычного `fetch`; проверяйте статус, заголовки и тело ответа.

## Бюджет скорости {#speed-budget}

Чтобы набор интеграционных тестов оставался быстрым:

| Уровень | Бюджет на тест |
| ------- | -------------- |
| Голый модуль | <50 мс |
| С БД в памяти | <100 мс |
| С откатом в Postgres | <200 мс |
| С реальным HTTP-обменом | <500 мс |
| С запуском Docker | исключается из общего набора |

Если вы выходите за эти пределы, вероятно, в одном тесте проверяется слишком многое — разделите тест или перенесите его в E2E.

## Особенности работы в CI {#ci-considerations}

- **Параллелизм**: Vitest создаёт отдельный процесс (fork) для каждого файла. Тесты внутри одного файла делят общий процесс; тесты в разных файлах — нет. Сводите состояние на уровне файла к минимуму.
- **Подключения к БД**: ограничивайте размер пула в конфигурации тестов; множество параллельных воркеров и большой пул приведут к исчерпанию подключений.
- **Повторное использование контейнеров**: в CI предпочтительнее переиспользовать контейнеры Docker между запусками (задайте известное имя и отключите автоматическую остановку).
- **Обновление снэпшотов**: разрешайте только явным запуском `pnpm test --update` — никогда не обновляйте снэпшоты автоматически в CI.

## Лучшие практики {#best-practices}

- **Один тест — одно поведение.** Падающий тест должен указывать на одно конкретное изменение.
- **Настоящий DI в интеграционных тестах**, а не заглушки. Заглушки DI скрывают ошибки связывания модулей.
- **Настоящий жизненный цикл `Application`**, а не замоканные хуки.
- **Переопределяйте на границах**: почтовый сервис, платёжный провайдер, сторонние API. Не переопределяйте внутренние сервисы.
- **Используйте фейковые часы**, никогда не применяйте `sleep`.

## Антипаттерны {#anti-patterns}

- **Проверки по выводу логов.** Логи меняются; проверяйте наблюдаемое состояние.
- **Проверки приватного состояния.** Используйте публичные API для интроспекции.
- **Зависимость от порядка выполнения тестов.** Каждый тест должен работать автономно.
- **Переиспользование экземпляра приложения между тестами** без надлежащего сброса. Утечки состояния между тестами крайне коварны.
- **Снэпшот-тесты для недетерминированного вывода.** Временные метки, идентификаторы, хеши — исключайте их или очищайте (санитизируйте) перед сравнением.

## См. также {#see-also}

- [Обзор тестирования](./index.md)
- [Пакет тестирования](./testing-package.md) — `createTestModule` и API для тестирования базы данных
- [Тестирование React-компонентов](./react.md)
- [Кросс-рантайм тестирование](./cross-runtime.md)
- [Titan / Тестирование / Переопределения DI](../titan/testing/di-overrides.md)
