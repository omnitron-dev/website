---
sidebar_position: 3
id: "uk/testing/integration"
slug: "/uk/docs/testing/integration"
title: "Патерни інтеграційного тестування"
description: "Справжній Application, підмінені межі — рецепти, які масштабуються."
locale: "uk"
canonicalId: "testing/integration"
canonicalSha256: "b628d40c5a78e59e"
---

# Патерни інтеграційного тестування {#integration-patterns}

На інтеграційному рівні приховується приблизно 70% помилок. Модулі звʼязуються між собою через справжній DI, але зовнішні сервіси (БД, поштовий сервіс, платіжний провайдер, S3) підмінюються. Це рівень із найвищим співвідношенням сигналу до шуму.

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

- **`Application` із `registerModule` + `app.register(..., { override: true })`**
  звʼязує класи з декоратором `@Module` і фабрики `DynamicModule` (`forRoot`,
  `forTest`) із повноцінним DI та хуками життєвого циклу. Використовуйте
  `createTestModule` із `@omnitron-dev/testing/titan` лише для звичайних
  обʼєктів Nexus `IModule` (наприклад, `createModule({ name, providers, imports })`)
  і перевизначень провайдерів виключно на рівні контейнера — `createTestModule`
  викликає `Container.loadModule` напряму й не зчитує метадані декоратора
  `@Module` або дескриптори `DynamicModule` без властивості `.name` (див.
  [застереження щодо `createTestModule`](./testing-package.md#createtestmoduleoptions--testmodule)).
- **`app.register(token, definition, { override: true })`** замінює
  сервіси на зовнішніх межах до виклику `app.start()`. (Передавання `providers` до
  `Application.create({ modules, providers })` реєструє додаткові кореневі
  провайдери без `{ override: true }` і викидає `DuplicateRegistrationError`,
  якщо модуль уже зареєстрував цей токен.)
- **`app.resolve(...)`** дістає будь-який провайдер, зокрема імітації, щоб тест
  міг перевірити, що саме було викликано.
- **`app.stop()`** коректно звільняє ресурси контейнера й виконує хуки завершення.

Ізоляція транзакцій не є частиною цього API — налаштовуйте її у власних
`beforeEach`/`afterEach` навколо зʼєднання, яке розвʼязує ваш модуль, або
надавайте кожному воркеру окрему базу даних (див. нижче).

## Патерни підміни {#fake-patterns}

### Імітований поштовий сервіс {#fake-mailer}

```typescript
class FakeMailer implements IMailer {
  public sent: SentMessage[] = [];

  async send(msg: SentMessage) {
    this.sent.push(msg);
  }
}
```

Просто записує виклики. Після дії перевіряйте `sent`.

### Імітований годинник {#fake-clock}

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

Використовуйте імітовані таймери для **всього, що залежить від часу** — backoff,
TTL, cron, debounce. Справжні годинники роблять тести повільними й нестабільними.

### Заглушка для зовнішнього HTTP {#stubbed-external-http}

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

[`msw`](https://mswjs.io/) перехоплює запити на мережевому рівні,
не змінюючи код застосунку.

## Ізоляція та очищення бази даних {#transaction-rollback-in-detail}

Використовуйте `DatabaseTestingModule.forTest(...)` і `DatabaseTestingService` із
`@omnitron-dev/testing/titan`, коли набору тестів потрібне повторюване очищення
схеми, наповнення даними або ізольовані схеми для кожного набору:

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

Викликайте `await dbTesting.beforeEach()` і `await dbTesting.afterEach()` у ваших
тестових хуках, щоб очищати й за потреби повторно наповнювати таблиці між тестами,
та викликайте `await dbTesting.afterAll()` на етапі завершення. Коли тест обгортає
власні запити PostgreSQL у транзакцію, `dbTesting.createSavepoint('sp1')` і
`dbTesting.rollbackToSavepoint('sp1')` відкочують вкладені зміни без очищення
всієї бази даних. `assertDatabaseHas`, `assertDatabaseMissing` і
`assertDatabaseCount` повертають `Promise<boolean>` і ніколи не викидають
помилку самостійно — завжди обгортайте їх у
`expect(await dbTesting.assertDatabaseHas(...)).toBe(true)`.

**Застереження**: ізоляція на рівні транзакції охоплює лише запити в межах
того самого зʼєднання; тести, що використовують кілька зʼєднань, не бачитимуть
незафіксовані записи між транзакціями. Перенесіть такі тести в E2E або викличте
`await DatabaseTestingModule.createIsolatedModule()`, що повертає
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

Перевіряє порядок життєвого циклу, спрацьовування хуків і звільнення ресурсів
під час очищення.

## Інтеграція з базою даних {#database-integration}

### SQLite у памʼяті {#in-memory-sqlite}

Використовуйте `createTestDatabase` або `withTestDatabase` із
`@omnitron-dev/testing/titan` з опцією `forceSqlite: true`, коли вам потрібна
швидка база SQLite у памʼяті без зовнішніх залежностей:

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
- Тести здебільшого читають дані, а специфічні можливості Postgres не
  задіюються.
- Швидкість > реалістичність.

Без `forceSqlite: true` виклик `createTestDatabase({ dialect: 'postgres' })`
автоматично запускає контейнер Docker, якщо Docker доступний, а інакше переходить
на SQLite у памʼяті (передайте `requireDocker: true`, щоб завершувати з помилкою
замість відкату).

### Справжній Postgres {#real-postgres}

Використовуйте справжній Postgres, коли важливі RLS, тригери, advisory locks або
запити jsonb, чи коли схема специфічна для Postgres. Спільний тестовий стек
доступний через допоміжні утиліти змінних середовища:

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

Коли набору тестів потрібен власний екземпляр замість спільного стека:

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

`port: 'auto'` запитує в ОС вільний порт і саме це дозволяє кільком наборам
тестів працювати паралельно — фіксований порт призводить до конфліктів, а збій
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

Це найцінніший інтеграційний тест — справжній формат передавання даних, справжня
серіалізація, справжня автентифікація, справжнє middleware. Виявляє величезний
клас помилок, які пропускають тести з підміненим RPC.

## Перевірки на основі подій {#event-driven-assertions}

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

`waitForEvents` завершується з одним корисним навантаженням на кожну назву події
в запитаному порядку. Налаштовуйте очікування **до** запуску дії — без стану
гонитви. `createEventSpy(bus, 'user.created')` є альтернативою, коли ви хочете
перевірити все, що було надіслано, а не чекати лише на першу подію.

## Власні маршрути {#custom-routes}

Власні маршрути поряд з RPC потребують окремих тестів:

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron.transportServers.get('http')!.port!;

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

Звертайтеся до маршруту звичайним `fetch`; перевіряйте статус, заголовки та тіло
відповіді.

## Бюджет швидкодії {#speed-budget}

Щоб інтеграційний набір тестів залишався швидким:

| Рівень | Бюджет на тест |
| ------ | -------------- |
| Порожній модуль | <50 мс |
| Із БД у памʼяті | <100 мс |
| Із відкотом у Postgres | <200 мс |
| Зі справжнім HTTP roundtrip | <500 мс |
| Із запуском Docker | виключено зі спільного набору |

Якщо ви перевищуєте ці межі, імовірно, ви тестуєте забагато в одному тесті —
розділіть тест або перенесіть його в E2E.

## Особливості CI {#ci-considerations}

- **Паралелізм**: Vitest створює окремий процес для кожного файлу. Тести в межах
  одного файлу поділяють процес; тести в різних файлах — ні. Тримайте стан на
  рівні файлу мінімальним.
- **Зʼєднання з БД**: обмежуйте розмір пулу в тестовій конфігурації; багато
  паралельних воркерів + великий пул = вичерпання зʼєднань.
- **Повторне використання контейнерів**: у CI краще повторно використовувати
  контейнери Docker між запусками (позначайте відомим іменем + не зупиняйте
  автоматично).
- **Оновлення знімків (snapshots)**: обмежуйте явним запуском `pnpm test --update`
  — ніколи не оновлюйте автоматично в CI.

## Найкращі практики {#best-practices}

- **Один тест — одна поведінка.** Провалений тест має вказувати на одну зміну.
- **Справжній DI в інтеграції**, а не заглушки. Заглушки DI маскують помилки
  звʼязування залежностей.
- **Справжній життєвий цикл `Application`**, а не імітовані хуки.
- **Перевизначайте на межах**: поштовий сервіс, платіжний провайдер, сторонні
  API. Не перевизначайте внутрішні сервіси.
- **Імітуйте годинник**, ніколи не використовуйте `sleep`.

## Антипатерни {#anti-patterns}

- **Перевірка виводу логів.** Логи змінюються; перевіряйте спостережуваний стан.
- **Перевірка приватного стану.** Використовуйте публічні API для інтроспекції.
- **Звʼязування порядку тестів.** Кожен тест має працювати автономно.
- **Спільне використання застосунку між тестами** без належного скидання.
  Витоки стану між тестами підступні.
- **Тести знімків для недетермінованого виводу.** Мітки часу, ID, хеші —
  виключайте або очищуйте.

## Дивіться також {#see-also}

- [Огляд тестування](./index.md)
- [Пакет тестування](./testing-package.md) — `createTestModule` та API тестування баз даних
- [Тестування React-компонентів](./react.md)
- [Кросрантаймове тестування](./cross-runtime.md)
- [Titan / Тестування / Перевизначення DI](../titan/testing/di-overrides.md)
