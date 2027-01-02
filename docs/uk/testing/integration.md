---
sidebar_position: 3
id: "uk/testing/integration"
slug: "/uk/docs/testing/integration"
title: "Патерни інтеграції"
description: "Справжній Application, фейкові межі — рецепти, що масштабуються."
locale: "uk"
canonicalId: "testing/integration"
canonicalSha256: "9ff23f65c284854f"
---

# Патерни інтеграції {#integration-patterns}

На інтеграційному рівні ховається близько ~70% багів. Модулі зв'язуються між собою через справжній DI, але зовнішні сервіси (БД, мейлер, платіжний провайдер, S3) замінюються фейками. Це рівень із найвищим співвідношенням сигналу до шуму.

## Базовий патерн {#the-base-pattern}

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

Складові:

- **`Application` з `registerModule` + `app.register(..., { override: true })`**
  зв'язує класи з декоратором `@Module` та фабрики `DynamicModule` (`forRoot`,
  `forTest`) із повним DI та хуками життєвого циклу. Використовуйте `createTestModule` з
  `@omnitron-dev/testing/titan` лише для звичайних Nexus-об'єктів `IModule` (наприклад,
  `createModule({ name, providers, imports })`) і перевизначень провайдерів тільки
  на рівні контейнера — `createTestModule` викликає `Container.loadModule` напряму
  й не зчитує метадані декоратора `@Module` або дескриптори `DynamicModule`
  без властивості `.name` (див.
  [застереження щодо `createTestModule`](./testing-package.md#createtestmoduleoptions--testmodule)).
- **`app.register(token, definition, { override: true })`** замінює
  сервіси на зовнішніх межах перед `app.start()`. (Передавання `providers` до
  `Application.create({ modules, providers })` реєструє додаткові кореневі
  провайдери без `{ override: true }` і викидає `DuplicateRegistrationError`,
  якщо якийсь модуль уже зареєстрував цей токен.)
- **`app.resolve(...)`** дістає будь-який провайдер, включно з фейками, щоб тест міг
  перевірити, що саме було викликано.
- **`app.stop()`** вивільняє контейнер і коректно виконує хуки завершення роботи.

Ізоляція транзакцій не є частиною цього API — налаштуйте її у власних
`beforeEach`/`afterEach` навколо з'єднання, яке резолвить ваш модуль, або
виділіть кожному воркеру власну базу даних (див. нижче).

## Патерни фейків {#fake-patterns}

### Фейковий мейлер {#fake-mailer}

```typescript
class FakeMailer implements IMailer {
  public sent: SentMessage[] = [];

  async send(msg: SentMessage) {
    this.sent.push(msg);
  }
}
```

Просто записує виклики. Перевіряйте `sent` за допомогою асерцій після дії.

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

Використовуйте фейкові таймери для **всього, що залежить від часу** — backoff,
TTL, cron, debounce. Справжні годинники роблять тести повільними й нестабільними.

### Заглушка зовнішнього HTTP {#stubbed-external-http}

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

Використовуйте `DatabaseTestingModule.forTest(...)` та `DatabaseTestingService` з
`@omnitron-dev/testing/titan`, коли набору тестів потрібне повторюване очищення схеми,
початкове заповнення даними (seeding) або ізольовані схеми на кожен набір:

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

Викликайте `await dbTesting.beforeEach()` та `await dbTesting.afterEach()` у ваших
тестових хуках, щоб очищати й за потреби повторно наповнювати таблиці між тестами, а також
`await dbTesting.afterAll()` на етапі завершення. Для транзакційної ізоляції без
очищення всієї бази даних обгорніть тіло тесту в
`dbTesting.runInTransaction(async (trx) => ...)` або
`dbTesting.runWithSavepoints(async (trx) => ...)` (зверніть увагу, що `createSavepoint`
і `rollbackToSavepoint` завжди викидають помилку у `v0.4.49`, оскільки `currentTransaction`
не встановлено). `assertDatabaseHas`, `assertDatabaseMissing`
та `assertDatabaseCount` повертають `Promise<boolean>` і ніколи не викидають помилку
самостійно — завжди обгортайте їх у `expect(await dbTesting.assertDatabaseHas(...)).toBe(true)`.

**Застереження**: ізоляція на рівні транзакції охоплює лише запити на тому самому
з'єднанні; тести, що використовують кілька з'єднань, не бачитимуть незакомічених записів
між транзакціями. Переносьте такі тести до E2E або викликайте через `await`
`DatabaseTestingModule.createIsolatedModule()`, який повертає
`Promise<{ module, service?, cleanup }>`.

## Тест життєвого циклу {#lifecycle-test}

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

Перевіряє порядок життєвого циклу, спрацьовування хуків і очищення ресурсів при зупинці.

## Інтеграція з базою даних {#database-integration}

### SQLite у пам'яті {#in-memory-sqlite}

Використовуйте `createTestDatabase` або `withTestDatabase` з `@omnitron-dev/testing/titan`
із `forceSqlite: true`, коли вам потрібна швидка SQLite у пам'яті без зовнішніх залежностей:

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

Використовуйте, коли:
- У тестах переважає читання й не використовуються специфічні для Postgres можливості.
- Швидкість > реалістичність.

Без `forceSqlite: true` виклик `createTestDatabase({ dialect: 'postgres' })`
автоматично запускає Docker-контейнер, якщо Docker доступний, і перемикається на
SQLite у пам'яті в іншому разі (передайте `requireDocker: true`, щоб завершувати з помилкою
замість перемикання).

### Справжня Postgres {#real-postgres}

Використовуйте справжню Postgres, коли мають значення RLS, тригери, advisory locks або
jsonb-запити, або коли схема є специфічною для Postgres. Спільний
тестовий стек доступний через допоміжні утиліти змінних середовища:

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

### Тестова БД під керуванням Docker {#docker-managed-test-db}

Коли набору тестів потрібен власний екземпляр замість спільного стеку:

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

`port: 'auto'` запитує в ОС вільний порт і саме це дозволяє запускати кілька
наборів паралельно — фіксований порт призводить до колізій, і помилка
вказуватиме на порт, якого тест ніколи не обирав.

## Інтеграційні тести Netron {#netron-integration-tests}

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

Це найцінніший інтеграційний тест — реальний мережевий формат,
реальна серіалізація, реальна автентифікація, реальні middleware. Він виявляє
величезний клас багів, які пропускають тести з замоканим RPC.

## Асерції на основі подій {#event-driven-assertions}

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

`waitForEvents` резолвиться з одним корисним навантаженням на кожну назву події, у
запитаному порядку. Налаштовуйте очікування **до** запуску дії — без станів гонитви.
`createEventSpy(bus, 'user.created')` є альтернативою, коли ви хочете
проінспектувати все, що було надіслано, а не лише дочекатися першої події.

## Власні маршрути {#custom-routes}

Власні маршрути поруч з RPC потребують окремих тестів:

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron!.transportServers.get('http')!.port!;

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

Звертайтеся до маршруту звичайним `fetch`; перевіряйте статус, заголовки,
тіло відповіді.

## Бюджет швидкодії {#speed-budget}

Щоб інтеграційний набір залишався швидким:

| Рівень | Бюджет на тест |
| ------ | -------------- |
| Голий модуль | <50 мс |
| Із БД у пам'яті | <100 мс |
| Із відкотом у Postgres | <200 мс |
| Зі справжнім HTTP roundtrip | <500 мс |
| Зі стартом Docker | виключено зі спільного набору |

Якщо ви виходите за ці межі, імовірно, ви тестуєте занадто багато в одному тесті —
розділіть тест або перенесіть його до E2E.

## Міркування щодо CI {#ci-considerations}

- **Паралелізм**: Vitest створює окремий процес (fork) на файл. Тести в межах одного
  файлу ділять процес; тести в різних файлах — ні. Тримайте стан на рівні файлу
  мінімальним.
- **З'єднання з БД**: обмежуйте розмір пулу в тестовій конфігурації; багато
  паралельних воркерів + великий пул = вичерпання з'єднань.
- **Повторне використання контейнерів**: у CI віддавайте перевагу повторному використанню
  Docker-контейнерів між запусками (позначайте відомим ім'ям + не зупиняйте автоматично).
- **Оновлення снепшотів**: прив'язуйте їх до явного `pnpm test --update`
  — ніколи не оновлюйте автоматично в CI.

## Найкращі практики {#best-practices}

- **Один тест — одна поведінка.** Падіння тесту має вказувати на
  одиночну зміну.
- **Справжній DI в інтеграції**, а не заглушки. Заглушки DI маскують баги
  зв'язування.
- **Справжній життєвий цикл Application**, а не замокані хуки.
- **Перевизначайте на межах**: мейлер, платіжний провайдер, сторонні
  API. Не перевизначайте внутрішні сервіси.
- **Фейкайте годинник**, ніколи не використовуйте `sleep`.

## Антипатерни {#anti-patterns}

- **Асерції на вивід логів.** Логи змінюються; перевіряйте спостережуваний
  стан.
- **Асерції на приватний стан.** Використовуйте публічні API для інспектування.
- **Зв'язаність порядку тестів.** Кожен тест має працювати самостійно.
- **Спільний застосунок між тестами** без належного скидання. Витоки стану
  між тестами підступні.
- **Снепшот-тести для недетермінованого виводу.** Мітки часу,
  ID, хеші — виключайте або очищуйте.

## Див. також {#see-also}

- [Огляд тестування](./index.md)
- [Пакет тестування](./testing-package.md) — `createTestModule` і API тестування бази даних
- [Тестування React-компонентів](./react.md)
- [Крос-рантаймове тестування](./cross-runtime.md)
- [Titan / Тестування / Перевизначення DI](../titan/testing/di-overrides.md)
