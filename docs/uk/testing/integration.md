---
sidebar_position: 3
id: "uk/testing/integration"
slug: "/uk/docs/testing/integration"
title: "Патерни інтеграції"
description: "Реальний застосунок, фейкові межі — рецепти, які масштабуються."
locale: "uk"
canonicalId: "testing/integration"
canonicalSha256: "9e09319977dc1322"
---

# Патерни інтеграції {#integration-patterns}

На інтеграційному шарі ховається ~70% помилок. Модулі зв'язуються разом за допомогою реального DI, але зовнішні сервіси (БД, поштовий сервіс, платіжний провайдер, S3) замінюються фейками. Це шар із найвищим співвідношенням сигнал/шум.

## Базовий патерн {#the-base-pattern}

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

Складові:

- **`createTestModule`** збирає DI-контейнер із ваших модулів, перевизначень провайдерів та моків для тестів на рівні контейнера через `mod.getContainer()`. Коли тесту потрібен повний життєвий цикл `Application` (`start()` / `stop()`, хуки модулів, слухачі Netron), створюйте його напряму через `Application.create({ modules, providers, disableGracefulShutdown: true })` (див. [застереження щодо `TestModule.createApplication()`](./testing-package.md#createtestmoduleoptions--testmodule)).
- **`providers`** приймає пари `[token, definition]` і замінює сервіси на зовнішніх межах фейками. `mocks` приймає записи `{ token, mock, spy? }`, коли вам потрібен мок-об'єкт замість класу.
- **`getContainer().resolve(...)`** дістає будь-що з контейнера, зокрема й фейки, щоб тест міг перевірити, що саме було викликано.
- **`cleanup()`** звільняє контейнер і все, що він запустив.

Ізоляція транзакцій не є частиною цього API — організуйте її у власних `beforeEach`/`afterEach` навколо з'єднання, яке розв'язує ваш модуль, або виділіть кожному воркеру власну базу даних (див. нижче).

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

Просто записує виклики. Після виконання дії перевіряйте `sent`.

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

Використовуйте фейкові таймери для **всього, що залежить від часу** — backoff, TTL, cron, debounce. Реальний час робить тести повільними та нестабільними.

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

[`msw`](https://mswjs.io/) перехоплює запити на мережевому рівні без змін у коді застосунку.

## Ізоляція та очищення бази даних {#transaction-rollback-in-detail}

Використовуйте `DatabaseTestingModule.forTest(...)` і `DatabaseTestingService` із `@omnitron-dev/testing/titan`, коли набору тестів потрібне відтворюване очищення схеми, заповнення початковими даними або ізольовані схеми для кожного набору:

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

Викликайте `await dbTesting.beforeEach()` і `await dbTesting.afterEach()` у ваших тестових хуках, щоб очищати й за потреби повторно заповнювати таблиці між тестами, а `await dbTesting.afterAll()` — під час завершення. Коли тест обгортає власні запити PostgreSQL у транзакцію, `dbTesting.createSavepoint('sp1')` та `dbTesting.rollbackToSavepoint('sp1')` відкочують вкладені зміни без очищення всієї бази даних. `assertDatabaseHas`, `assertDatabaseMissing` і `assertDatabaseCount` повертають `Promise<boolean>` і ніколи не викидають помилок самостійно — завжди обгортайте їх у `expect(await dbTesting.assertDatabaseHas(...)).toBe(true)`.

**Застереження**: ізоляція в межах транзакції охоплює лише запити на тому самому з'єднанні; тести, які використовують кілька з'єднань, не бачитимуть незафіксовані записи між транзакціями. Перенесіть такі тести в E2E або використовуйте `await DatabaseTestingModule.createIsolatedModule()`, який повертає `Promise<{ module, service?, cleanup }>`.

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

Перевіряє порядок етапів життєвого циклу, спрацьовування хуків і звільнення ресурсів під час очищення.

## Інтеграція з базою даних {#database-integration}

### SQLite у пам'яті {#in-memory-sqlite}

Використовуйте `createTestDatabase` або `withTestDatabase` із `@omnitron-dev/testing/titan` із параметром `forceSqlite: true`, коли вам потрібна швидка база SQLite у пам'яті без зовнішніх залежностей:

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

Використовуйте, коли:
- У тестах переважає читання й не використовуються специфічні для Postgres можливості.
- Швидкість важливіша за реалістичність.

Без `forceSqlite: true` виклик `createTestDatabase({ dialect: 'postgres' })` автоматично запускає контейнер Docker, якщо Docker доступний, а інакше переходить на SQLite у пам'яті (передайте `requireDocker: true`, щоб завершувати з помилкою замість переходу на SQLite).

### Справжній Postgres {#real-postgres}

Використовуйте справжній Postgres, коли важливі RLS, тригери, advisory-блокування чи запити jsonb, або коли схема є специфічною для Postgres. Спільний тестовий стек доступний через хелпери змінних середовища:

```typescript
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

mod = createTestModule({
  modules: [new AppModule()],
  providers: [[DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }]],
});
```

### Тестова БД під керуванням Docker {#docker-managed-test-db}

Коли набору тестів потрібен власний екземпляр замість спільного стека:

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

`port: 'auto'` запитує в ОС вільний порт, що дає змогу запускати кілька наборів тестів паралельно — фіксований порт призводить до конфліктів, і в повідомленні про помилку фігурує порт, якого тест навіть не обирав.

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

Це найцінніший тип інтеграційного тесту — реальний мережевий формат, реальна серіалізація, реальна автентифікація, реальне проміжне ПЗ. Він виловлює величезний клас помилок, які пропускають тести з мокованим RPC.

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

`waitForEvents` повертає по одному корисному навантаженню на кожну назву події в запитаному порядку. Налаштовуйте очікування **до** запуску дії — так не виникне стану гонитви. Альтернативою є `createEventSpy(bus, 'user.created')`, коли потрібно перевірити все, що було згенеровано, а не лише дочекатися першої події.

## Власні маршрути {#custom-routes}

Власні маршрути поруч із RPC потребують окремих тестів:

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron.transportServers.get('http')!.port!;

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

Зверніться до маршруту звичайним `fetch`; перевірте статус, заголовки та тіло відповіді.

## Бюджет швидкості {#speed-budget}

Щоб інтеграційний набір тестів залишався швидким:

| Рівень | Бюджет на тест |
| ---- | --------------- |
| Базовий модуль | <50 мс |
| Із БД у пам'яті | <100 мс |
| Із відкотом у Postgres | <200 мс |
| Із реальним HTTP-запитом | <500 мс |
| Із запуском Docker | виключено зі звичайного набору |

Якщо ви перевищуєте ці межі, імовірно, перевіряєте забагато в одному тесті — розділіть його або перенесіть до E2E.

## Особливості для CI {#ci-considerations}

- **Паралелізм**: Vitest створює окремі процеси для кожного файлу. Тести в межах одного файлу спільно використовують процес; тести в різних файлах — ні. Мінімізуйте стан на рівні файлу.
- **З'єднання з БД**: обмежуйте розмір пулу в тестовій конфігурації; велика кількість паралельних воркерів + великий пул = вичерпання з'єднань.
- **Повторне використання контейнерів**: у CI віддавайте перевагу повторному використанню контейнерів Docker між запусками (позначайте відомим іменем + не зупиняйте автоматично).
- **Оновлення знімків**: обмежуйте їх явним запуском `pnpm test --update` — ніколи не оновлюйте знімки автоматично в CI.

## Найкращі практики {#best-practices}

- **Один тест — одна поведінка.** Падіння тесту має вказувати на одну конкретну зміну.
- **Реальний DI в інтеграції**, а не заглушки. Заглушки DI приховують помилки зв'язування.
- **Реальний життєвий цикл Application**, а не змоковані хуки.
- **Перевизначайте на межах**: поштовий сервіс, платіжний провайдер, сторонні API. Не перевизначайте внутрішні сервіси.
- **Імітуйте годинник**, ніколи не використовуйте затримку.

## Антипатерни {#anti-patterns}

- **Перевірка виводу в логи.** Логи змінюються; перевіряйте спостережуваний стан.
- **Перевірка приватного стану.** Використовуйте публічні API для інтроспекції.
- **Прив'язка до порядку виконання тестів.** Кожен тест має працювати автономно.
- **Спільне використання застосунку між тестами** без належного скидання стану. Витоки стану між тестами дуже підступні.
- **Тести зі знімками для недетермінованого виводу.** Мітки часу, ідентифікатори, хеші — виключайте або очищуйте перед порівнянням.

## Див. також {#see-also}

- [Огляд тестування](./index.md)
- [Пакет тестування](./testing-package.md) — `createTestModule` та API тестування бази даних
- [Тестування React-компонентів](./react.md)
- [Крос-рантаймне тестування](./cross-runtime.md)
- [Titan / Тестування / Перевизначення DI](../titan/testing/di-overrides.md)
