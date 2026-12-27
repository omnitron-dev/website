---
sidebar_position: 3
id: "uk/testing/integration"
slug: "/uk/docs/testing/integration"
title: "Інтеграційні патерни"
description: "Справжній Application, фіктивні межі — рецепти, що масштабуються."
locale: "uk"
canonicalId: "testing/integration"
canonicalSha256: "3f61bffeb4e0d74e"
---

# Інтеграційні патерни {#integration-patterns}

На інтеграційному рівні приховується близько 70% помилок. Модулі
з’єднуються між собою за допомогою справжнього DI, але зовнішні сервіси
(БД, поштовий сервіс, платіжний провайдер, S3) замінюються фейками. Це рівень
із найвищим співвідношенням корисного сигналу до шуму.

## Базовий патерн {#the-base-pattern}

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

Складові:

- **`createTestModule`** збирає контейнер із ваших модулів,
  перевизначень провайдерів і моків. Викличте на ньому `createApplication()`,
  коли тесту потрібен повний життєвий цикл `Application`, а не лише
  контейнер.
- **`providers`** приймає пари `[token, definition]` і замінює
  сервіси на зовнішніх межах фейками. `mocks` приймає записи
  `{ token, mock, spy? }`, коли вам потрібен мок-об’єкт замість
  класу.
- **`getContainer().resolve(...)`** дістає будь-що з контейнера, включно з
  фейками, щоб тест міг перевірити, що саме було викликано.
- **`cleanup()`** знищує контейнер і все, що він запустив.

Ізоляція транзакцій не входить до цього API — налаштуйте її у власних
`beforeEach`/`afterEach` навколо з’єднання, яке повертає ваш модуль, або
виділіть кожному воркеру окрему базу даних (див. нижче).

## Патерни фейків {#fake-patterns}

### Фейковий поштовий сервіс {#fake-mailer}

```typescript
class FakeMailer implements IMailer {
  public sent: SentMessage[] = [];

  async send(msg: SentMessage) {
    this.sent.push(msg);
  }
}
```

Просто записує виклики. Перевіряйте `sent` після виконання дії.

### Фейковий годинник {#fake-clock}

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

Використовуйте фейкові таймери для **всього, що залежить від часу** — відкладених
повторів (backoff), TTL, cron, debounce. Справжній годинник робить тести
повільними та нестабільними.

### Заглушки для зовнішнього HTTP {#stubbed-external-http}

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

[`msw`](https://mswjs.io/) перехоплює запити на мережевому рівні
без зміни коду застосунку.

## Ізоляція та очищення бази даних {#transaction-rollback-in-detail}

Використовуйте `DatabaseTestingModule.forTest(...)` і `DatabaseTestingService` із
`@omnitron-dev/testing/titan`, коли набору тестів потрібне повторюване очищення схеми,
початкове наповнення (seeding) або ізольовані схеми для кожного набору:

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

Викликайте `await dbTesting.beforeEach()` і `await dbTesting.afterEach()` у ваших
тестових хуках, щоб очищати й за потреби повторно наповнювати таблиці між тестами,
а також `await dbTesting.afterAll()` на етапі завершення. Коли тест обгортає власні
запити PostgreSQL у транзакцію, `dbTesting.createSavepoint('sp1')` і
`dbTesting.rollbackToSavepoint('sp1')` відкочують вкладені зміни без
очищення всієї бази даних, тоді як `assertDatabaseHas`,
`assertDatabaseMissing` і `assertDatabaseCount` безпосередньо перевіряють збережені рядки.

**Застереження**: ізоляція на рівні транзакції охоплює лише запити в межах
того самого з’єднання; тести, що використовують кілька з’єднань, не бачитимуть
незафіксованих записів між транзакціями. Перенесіть такі тести в E2E або
використовуйте `DatabaseTestingModule.createIsolatedModule()`.

## Тест життєвого циклу {#lifecycle-test}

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

Перевіряє порядок життєвого циклу, спрацьовування хуків і звільнення ресурсів під час очищення.

## Інтеграція з базою даних {#database-integration}

### SQLite у пам’яті {#in-memory-sqlite}

Використовуйте `createTestDatabase` або `withTestDatabase` із `@omnitron-dev/testing/titan`
з параметром `forceSqlite: true`, коли вам потрібна швидка SQLite у пам’яті без зовнішніх залежностей:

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

Використовуйте, коли:
- Тести переважно читають дані й специфічні можливості Postgres не
  задіяні.
- Швидкість важливіша за реалістичність.

Без `forceSqlite: true` виклик `createTestDatabase({ dialect: 'postgres' })`
автоматично запускає Docker-контейнер, якщо Docker доступний, і перемикається
на SQLite у пам’яті в іншому разі (передайте `requireDocker: true`, щоб тест
завершувався помилкою замість перемикання).

### Справжній Postgres {#real-postgres}

Використовуйте справжній Postgres, коли важливі RLS, тригери, рекомендаційні
блокування (advisory locks) або запити jsonb, чи коли схема є специфічною для Postgres.
Спільний тестовий стек доступний через допоміжні змінні середовища:

```typescript
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

mod = createTestModule({
  modules: [AppModule],
  providers: [[DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }]],
});
```

### Тестова БД під керуванням Docker {#docker-managed-test-db}

Коли набору тестів потрібен власний екземпляр замість спільного стеку:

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

`port: 'auto'` запитує в ОС вільний порт і дає змогу запускати кілька
наборів тестів паралельно — фіксований порт призводить до конфліктів, і в
повідомленні про помилку фігурує порт, який тест ніколи не обирав.

## Інтеграційні тести Netron {#netron-integration-tests}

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

Це найцінніший інтеграційний тест — справжній мережевий формат,
справжня серіалізація, справжня автентифікація, справжні middleware. Він
виявляє величезний клас помилок, які пропускають тести з мокованим RPC.

## Перевірки на основі подій {#event-driven-assertions}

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

`waitForEvents` завершується з одним корисним навантаженням на кожну назву події
у замовленому порядку. Налаштовуйте очікування **до** запуску дії — без стану гонитви.
`createEventSpy(bus, 'user.created')` є альтернативою, коли вам потрібно
перевірити все, що було надіслано, а не лише чекати на першу подію.

## Власні маршрути {#custom-routes}

Власні маршрути поруч з RPC потребують окремих тестів:

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron.transportServers.get('http')!.port!;

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

Звертайтеся до маршруту звичайним `fetch`; перевіряйте статус, заголовки,
тіло відповіді.

## Бюджет швидкості {#speed-budget}

Щоб інтеграційний набір тестів залишався швидким:

| Рівень | Бюджет на один тест |
| ------ | ------------------- |
| Чистий модуль | <50 мс |
| Із БД у пам’яті | <100 мс |
| Із відкотом транзакції Postgres | <200 мс |
| Зі справжнім HTTP-обміном | <500 мс |
| Із запуском Docker | виключено із загального набору |

Якщо ви виходите за ці межі, імовірно, тест перевіряє занадто багато
водночас — розділіть його або перенесіть до E2E.

## Рекомендації для CI {#ci-considerations}

- **Паралельність**: Vitest створює окремий процес для кожного файлу. Тести
  в межах одного файлу ділять спільний процес; тести в різних файлах — ні.
  Мінімізуйте стан на рівні файлу.
- **З’єднання з БД**: обмежуйте розмір пулу в конфігурації тестів; велика
  кількість паралельних воркерів разом із великим пулом вичерпує з’єднання.
- **Повторне використання контейнерів**: у CI краще повторно використовувати
  Docker-контейнери між запусками (позначайте відомою назвою та не вимикайте автоматично).
- **Оновлення снепшотів**: виконуйте лише за явною командою `pnpm test --update`
  — ніколи не оновлюйте автоматично в CI.

## Найкращі практики {#best-practices}

- **Один тест — одна поведінка.** Невдалий тест має вказувати на
  одну конкретну зміну.
- **Справжній DI в інтеграційних тестах**, а не заглушки. Заглушки DI
  маскують помилки зв’язування.
- **Справжній життєвий цикл `Application`**, а не моковані хуки.
- **Перевизначайте на межах**: поштовий сервіс, платіжний провайдер, сторонні
  API. Не перевизначайте внутрішні сервіси.
- **Імітуйте годинник**, ніколи не використовуйте `sleep`.

## Антипатерни {#anti-patterns}

- **Перевірки за виводом у логах.** Логи змінюються; перевіряйте спостережуваний
  стан.
- **Перевірки приватного стану.** Використовуйте публічні API для інтроспекції.
- **Залежність від порядку тестів.** Кожен тест має працювати автономно.
- **Спільний застосунок між тестами** без належного скидання. Витоки стану
  між тестами дуже підступні.
- **Снепшот-тести для недетермінованого виводу.** Часові мітки,
  ідентифікатори, хеші — виключайте або очищайте.

## Дивіться також {#see-also}

- [Огляд тестування](./index.md)
- [Пакет тестування](./testing-package.md) — `createTestModule` та API для тестування баз даних
- [Тестування React-компонентів](./react.md)
- [Тестування у різних середовищах виконання](./cross-runtime.md)
- [Titan / Тестування / Перевизначення DI](../titan/testing/di-overrides.md)
