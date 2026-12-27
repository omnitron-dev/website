---
sidebar_position: 3
id: "uk/testing/integration"
slug: "/uk/docs/testing/integration"
title: "Патерни інтеграційного тестування"
description: "Реальний Application, фейкові межі — рецепти, що масштабуються."
locale: "uk"
canonicalId: "testing/integration"
canonicalSha256: "e927caed7e9f97dc"
---

# Патерни інтеграційного тестування {#integration-patterns}

На інтеграційному рівні ховається близько 70% помилок. Модулі зв'язуються разом за допомогою справжнього DI, проте зовнішні сервіси (БД, поштовий сервіс, платіжний провайдер, S3) замінюються фейками. Це рівень із найвищим співвідношенням сигналу до шуму.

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

- **`createTestModule`** збирає контейнер із ваших модулів, перевизначень провайдерів і моків. Викликайте на ньому `createApplication()`, коли тесту потрібен повний життєвий цикл `Application`, а не лише контейнер.
- **`providers`** приймає пари `[token, definition]` і замінює сервіси на зовнішніх межах фейками. `mocks` приймає записи `{ token, mock, spy? }`, коли вам потрібен мок-об'єкт замість класу.
- **`getContainer().resolve(...)`** дістає будь-що, включно з фейками, щоб тест міг перевірити, що було викликано.
- **`cleanup()`** звільняє контейнер і все, що він запустив.

Ізоляція транзакцій не є частиною цього API — організуйте її у власних `beforeEach`/`afterEach` навколо з'єднання, яке розв'язує ваш модуль, або надайте кожному воркеру власну базу даних (див. нижче).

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

Просто записує виклики. Перевіряйте `sent` за допомогою тверджень після виконання дії.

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

Використовуйте фейкові таймери для **всього, що залежить від часу** — експоненційної затримки (backoff), TTL, cron, debounce. Справжній годинник робить тести повільними й нестабільними.

### Заглушений зовнішній HTTP {#stubbed-external-http}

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

[`msw`](https://mswjs.io/) перехоплює запити на мережевому рівні без зміни коду застосунку.

## Відкіт транзакцій у деталях {#transaction-rollback-in-detail}

```typescript
app = await createTestApp({
  database: 'rollback',                  // implies wrapping
  modules:  [AppModule],
});
```

Під капотом:

```typescript
// Pseudo:
beforeEach: await db.exec('BEGIN');
afterEach:  await db.exec('ROLLBACK');
```

- Кожен тест починається з чистого стану БД.
- Жодного `TRUNCATE` між тестами — на порядки швидше.
- Ізоляція тестів справжня (транзакція бачить лише початкові дані, а потім власні записи).

**Застереження**: тести, що охоплюють кілька з'єднань, не бачитимуть записів одне одного (різні транзакції). Переносьте такі тести до E2E.

## Тест життєвого циклу {#lifecycle-test}

```typescript
it('runs onStart hooks in dependency order', async () => {
  const calls: string[] = [];

  class AModule implements OnStart {
    async onStart() { calls.push('A'); }
  }
  class BModule implements OnStart {
    async onStart() { calls.push('B'); }
  }

  const app = await createTestApp({
    modules: [
      { provide: 'A', useClass: AModule },
      { provide: 'B', useClass: BModule, dependencies: ['A'] },
    ],
  });
  await app.start();

  expect(calls).toEqual(['A', 'B']);
  await app.dispose();
});
```

Перевіряє порядок етапів життєвого циклу, спрацьовування хуків, поширення помилок.

## Інтеграція з базою даних {#database-integration}

### SQLite у пам'яті {#in-memory-sqlite}

```typescript
app = await createTestApp({
  database: 'memory',                    // sqlite :memory:
  modules:  [AppModule],
});
```

Використовуйте, коли:
- У тестах переважає читання й не задіюються специфічні можливості Postgres.
- Швидкість важливіша за реалістичність.

### Справжній Postgres {#real-postgres}

Використовуйте справжній Postgres, коли мають значення RLS, тригери, рекомендаційні блокування (advisory locks) або jsonb-запити, чи коли схема є специфічною для Postgres. Спільний тестовий стек доступний через допоміжні функції середовища:

```typescript
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

mod = createTestModule({
  modules: [AppModule],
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
  mod = createTestModule({
    modules: [AppModule],
    providers: [[DATABASE_URL_TOKEN, { useValue: `postgres://test:test@localhost:${port}/test` }]],
  });
});
```

`port: 'auto'` запитує в ОС вільний порт і саме це дає змогу запускати кілька наборів паралельно — фіксований порт призводить до конфліктів, і в повідомленні про збій фігуруватиме порт, який тест навіть не обирав.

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

Це найцінніший інтеграційний тест — справжній формат передачі даних, справжня серіалізація, справжня автентифікація, справжнє проміжне ПЗ (middleware). Він відловлює величезний клас помилок, які пропускають тести з мокнутим RPC.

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

`waitForEvents` повертає по одному корисному навантаженню на кожну назву події в запитаному порядку. Налаштовуйте очікування **до** запуску дії — без станів гонитви (race conditions). `createEventSpy(bus, 'user.created')` є альтернативою, коли вам потрібно проінспектувати все, що було згенеровано, замість очікувати на першу подію.

## Власні маршрути {#custom-routes}

Власним маршрутам поруч з RPC потрібні окремі тести:

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron.getPort('http');

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

Викличте маршрут звичайним `fetch`; перевірте статус, заголовки та тіло відповіді.

## Бюджет швидкості {#speed-budget}

Щоб набір інтеграційних тестів залишався швидким:

| Рівень | Бюджет на тест |
| ---- | --------------- |
| Голий модуль | <50 мс |
| Із БД у пам'яті | <100 мс |
| Із відкотом у Postgres | <200 мс |
| Зі справжнім HTTP-обміном | <500 мс |
| Із запуском у Docker | виключено зі спільного набору |

Якщо ви перевищуєте ці межі, ймовірно, ви тестуєте забагато в одному тесті — розділіть тест або перенесіть до E2E.

## Міркування щодо CI {#ci-considerations}

- **Паралелізм**: Vitest створює окремі процеси для кожного файлу. Тести в межах одного файлу ділять процес; тести в різних файлах — ні. Тримайте стан на рівні файлу мінімальним.
- **З'єднання з БД**: обмежуйте розмір пулу в тестовій конфігурації; багато паралельних воркерів + великий пул = вичерпання з'єднань.
- **Повторне використання контейнерів**: у CI віддавайте перевагу повторному використанню Docker-контейнерів між запусками (позначайте відомою назвою + не зупиняйте автоматично).
- **Оновлення снепшотів**: обмежуйте явним викликом `pnpm test --update` — ніколи не оновлюйте автоматично в CI.

## Найкращі практики {#best-practices}

- **Один тест — одна поведінка.** Провалений тест має вказувати на одну конкретну зміну.
- **Справжній DI в інтеграції**, а не заглушки. Заглушки DI маскують помилки зв'язування.
- **Справжній життєвий цикл Application**, а не мокнуті хуки.
- **Перевизначення на межах**: поштовий сервіс, платіжний провайдер, сторонні API. Не перевизначайте внутрішні сервіси.
- **Фейкуйте годинник**, ніколи не використовуйте sleep.

## Антипатерни {#anti-patterns}

- **Перевірки за виводом логів.** Логи змінюються; перевіряйте спостережуваний стан.
- **Перевірки приватного стану.** Використовуйте публічні API для інтроспекції.
- **Залежність від порядку тестів.** Кожен тест має працювати автономно.
- **Спільне використання застосунку між тестами** без належного скидання. Витоки стану між тестами підступні.
- **Снепшот-тести для недетермінованого виводу.** Мітки часу, ідентифікатори, хеші — виключайте або очищуйте.

## Дивіться також {#see-also}

- [Огляд тестування](./index.md)
- [Пакет тестування](./testing-package.md) — API `createTestApp`
- [Тестування React-компонентів](./react.md)
- [Крос-рантаймне тестування](./cross-runtime.md)
- [Titan / Тестування / Перевизначення DI](../titan/testing/di-overrides.md)
