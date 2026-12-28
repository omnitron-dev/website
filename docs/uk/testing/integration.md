---
sidebar_position: 3
id: "uk/testing/integration"
slug: "/uk/docs/testing/integration"
title: "Патерни інтеграційного тестування"
description: "Реальний застосунок, фейкові межі — рецепти, що масштабуються."
locale: "uk"
canonicalId: "testing/integration"
canonicalSha256: "1abefa63101bb562"
---

# Патерни інтеграційного тестування {#integration-patterns}

На інтеграційному рівні ховається близько 70% помилок. Модулі зв'язуються
між собою за допомогою реального DI, але зовнішні сервіси (БД, поштовий сервіс,
платіжний провайдер, S3) замінюються фейками. Це рівень із найвищим
співвідношенням сигналу до шуму.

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

- **`createTestModule`** збирає контейнер із ваших модулів,
  перевизначень провайдерів і моків. Викликайте на ньому `createApplication()`,
  коли тесту потрібен повний життєвий цикл `Application`, а не лише
  контейнер.
- **`providers`** приймає пари `[token, definition]` і замінює
  сервіси на зовнішніх межах фейками. `mocks` приймає
  записи `{ token, mock, spy? }`, коли вам потрібен мок-об'єкт замість
  класу.
- **`getContainer().resolve(...)`** дістає будь-що з контейнера, зокрема
  фейки, щоб тест міг перевірити, що саме було викликано.
- **`cleanup()`** знищує контейнер і все, що він запустив.

Ізоляція транзакцій не є частиною цього API — організуйте її самостійно у
`beforeEach`/`afterEach` навколо з'єднання, яке розв'язує ваш модуль, або
надайте кожному воркеру власну базу даних (див. нижче).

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

Використовуйте фейкові таймери для **всього, що залежить від часу** — затримок
повторних спроб (backoff), TTL, cron, debounce. Реальні годинники роблять тести
повільними й нестабільними.

### Заглушки зовнішнього HTTP {#stubbed-external-http}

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

Використовуйте `DatabaseTestingModule.forTest(...)` і `DatabaseTestingService` з
`@omnitron-dev/testing/titan`, коли набору тестів потрібне повторюване очищення схеми,
початкове наповнення (seeding) або ізольовані схеми для кожного набору тестів:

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

Викликайте `await dbTesting.beforeEach()` та `await dbTesting.afterEach()` у ваших
хуках тесту, щоб очищувати та за потреби повторно наповнювати таблиці між тестами,
а також викликайте `await dbTesting.afterAll()` під час завершення роботи (teardown).
Коли тест обгортає власні запити PostgreSQL у транзакцію,
`dbTesting.createSavepoint('sp1')` і `dbTesting.rollbackToSavepoint('sp1')`
відкочують вкладені зміни без очищення всієї бази даних, тоді як
`assertDatabaseHas`, `assertDatabaseMissing` і `assertDatabaseCount`
перевіряють збережені рядки безпосередньо.

**Застереження**: ізоляція на рівні транзакції охоплює лише запити в тому самому
з'єднанні; тести, що використовують кілька з'єднань, не бачитимуть незафіксованих
записів між транзакціями. Перенесіть такі тести до E2E або використовуйте
`DatabaseTestingModule.createIsolatedModule()`.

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

Перевіряє порядок етапів життєвого циклу, спрацювання хуків та звільнення ресурсів при очищенні.

## Інтеграція з базою даних {#database-integration}

### SQLite у пам'яті {#in-memory-sqlite}

Використовуйте `createTestDatabase` або `withTestDatabase` з `@omnitron-dev/testing/titan`
з параметром `forceSqlite: true`, коли вам потрібна швидка SQLite у пам'яті без зовнішніх залежностей:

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
- У тестах переважає читання й специфічні можливості Postgres
  не задіяні.
- Швидкість важливіша за максимальну наближеність до продакшну.

Без `forceSqlite: true` функція `createTestDatabase({ dialect: 'postgres' })`
автоматично запускає Docker-контейнер, якщо Docker доступний, або переходить
на SQLite у пам'яті в іншому разі (передайте `requireDocker: true`, щоб
отримати помилку замість переходу на SQLite).

### Реальний Postgres {#real-postgres}

Використовуйте реальний Postgres, коли мають значення RLS, тригери,
рекомендаційні блокування (advisory locks) або запити jsonb, чи коли схема
специфічна для Postgres. Спільний тестовий стек доступний через
хелпери змінних середовища:

```typescript
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

mod = createTestModule({
  modules: [new AppModule()],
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
    modules: [new AppModule()],
    providers: [[DATABASE_URL_TOKEN, { useValue: `postgres://test:test@localhost:${port}/test` }]],
  });
});
```

`port: 'auto'` запитує в ОС вільний порт — саме це дозволяє запускати кілька
наборів тестів паралельно; фіксований порт призводить до конфліктів, і в повідомленні
про помилку фігурує порт, який тест ніколи не обирав.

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

Це найцінніший інтеграційний тест — реальний мережевий формат,
реальна серіалізація, реальна автентифікація, реальні middleware. Він виявляє
величезний клас помилок, які пропускають тести з мокованим RPC.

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

`waitForEvents` повертає по одному корисному навантаженню (payload) на кожну назву
події у запитаному порядку. Налаштовуйте очікування **до** запуску дії — без станів гонитви.
`createEventSpy(bus, 'user.created')` є альтернативою, коли потрібно
перевірити все, що було згенеровано, а не лише чекати на першу подію.

## Користувацькі маршрути {#custom-routes}

Користувацькі маршрути поряд із RPC потребують власних тестів:

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron.transportServers.get('http')!.port!;

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

Звертайтеся до маршруту за допомогою звичайного `fetch`; перевіряйте статус,
заголовки й тіло відповіді.

## Бюджет швидкості {#speed-budget}

Щоб інтеграційний набір тестів залишався швидким:

| Рівень | Бюджет на тест |
| ---- | --------------- |
| Голий модуль | <50 мс |
| Із БД у пам'яті | <100 мс |
| З відкочуванням Postgres | <200 мс |
| Із реальним HTTP-запитом туди й назад | <500 мс |
| Із запуском Docker | виключено зі спільного набору |

Якщо ви виходите за ці межі, імовірно, ви перевіряєте забагато в одному
тесті — розділіть тест або перенесіть його до E2E.

## Особливості CI {#ci-considerations}

- **Паралелізм**: Vitest створює окремі процеси на кожен файл. Тести в межах одного
  файлу ділять спільний процес; тести в різних файлах — ні. Зводьте стан на рівні
  файлу до мінімуму.
- **З'єднання з БД**: обмежуйте розмір пулу в конфігурації тестів; багато
  паралельних воркерів + великий пул = вичерпання з'єднань.
- **Повторне використання контейнерів**: у CI варто повторно використовувати
  Docker-контейнери між запусками (позначайте відомою назвою + не зупиняйте автоматично).
- **Оновлення снепшотів**: обмежуйте явним запуском `pnpm test --update`
  — ніколи не оновлюйте автоматично в CI.

## Найкращі практики {#best-practices}

- **Один тест — одна поведінка.** Падіння тесту має вказувати на
  єдину зміну.
- **Реальний DI в інтеграції**, а не заглушки. Заглушки DI маскують
  помилки зв'язування.
- **Реальний життєвий цикл Application**, а не моковані хуки.
- **Перевизначайте на межах**: поштовий сервіс, платіжний провайдер, сторонні
  API. Не перевизначайте внутрішні сервіси.
- **Використовуйте фейковий годинник**, а не sleep.

## Антипатерни {#anti-patterns}

- **Перевірка виводу логів.** Логи змінюються; перевіряйте спостережуваний
  стан.
- **Перевірка приватного стану.** Використовуйте публічні API для інтроспекції.
- **Зв'язування порядку тестів.** Кожен тест має працювати автономно.
- **Спільне використання застосунку між тестами** без належного скидання.
  Витоки стану між тестами дуже підступні.
- **Снепшот-тести для недетермінованого виводу.** Мітки часу,
  ідентифікатори, хеші — виключайте або очищуйте.

## Дивіться також {#see-also}

- [Огляд тестування](./index.md)
- [Пакет для тестування](./testing-package.md) — `createTestModule` та API тестування бази даних
- [Тестування React-компонентів](./react.md)
- [Кросрантаймове тестування](./cross-runtime.md)
- [Titan / Тестування / Перевизначення DI](../titan/testing/di-overrides.md)
