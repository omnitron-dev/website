---
sidebar_position: 3
id: "ru/testing/integration"
slug: "/ru/docs/testing/integration"
title: "Паттерны интеграционного тестирования"
description: "Настоящее Application, фейковые границы — масштабируемые рецепты."
locale: "ru"
canonicalId: "testing/integration"
canonicalSha256: "e927caed7e9f97dc"
---

# Паттерны интеграционного тестирования {#integration-patterns}

На интеграционном уровне скрывается около 70% всех ошибок. Модули связываются друг с другом через настоящий DI, но внешние сервисы (БД, почтовый сервис, платёжный провайдер, S3) заменяются фейками. Именно этот слой даёт наилучшее соотношение сигнал/шум.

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

Основные элементы:

- **`createTestModule`** собирает контейнер из ваших модулей, переопределений провайдеров и моков. Вызывайте на нём `createApplication()`, когда тесту нужен полный жизненный цикл `Application`, а не только контейнер.
- **`providers`** принимает пары `[token, definition]` и подменяет сервисы на внешних границах фейками. `mocks` принимает записи `{ token, mock, spy? }`, когда вам нужен мок-объект вместо класса.
- **`getContainer().resolve(...)`** извлекает любой сервис, включая фейки, чтобы тест мог проверить, что именно было вызвано.
- **`cleanup()`** освобождает контейнер и всё, что он запустил.

Изоляция транзакций не входит в этот API — настройте её самостоятельно в `beforeEach`/`afterEach` вокруг подключения, которое разрешает ваш модуль, либо выделите каждому воркеру собственную базу данных (см. ниже).

## Паттерны фейковых зависимостей {#fake-patterns}

### Фейковый почтовый клиент {#fake-mailer}

```typescript
class FakeMailer implements IMailer {
  public sent: SentMessage[] = [];

  async send(msg: SentMessage) {
    this.sent.push(msg);
  }
}
```

Просто записывает вызовы. После выполнения действия проверьте массив `sent`.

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

Используйте фейковые таймеры для **всего, что зависит от времени** — backoff, TTL, cron, debounce. Настоящие часы делают тесты медленными и нестабильными.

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

[`msw`](https://mswjs.io/) перехватывает запросы на сетевом уровне без изменения кода приложения.

## Подробнее об откате транзакций {#transaction-rollback-in-detail}

```typescript
app = await createTestApp({
  database: 'rollback',                  // implies wrapping
  modules:  [AppModule],
});
```

Что происходит под капотом:

```typescript
// Pseudo:
beforeEach: await db.exec('BEGIN');
afterEach:  await db.exec('ROLLBACK');
```

- Каждый тест начинается с чистого состояния БД.
- Между тестами не выполняется `TRUNCATE` — это на порядки быстрее.
- Изоляция тестов реальная (транзакция видит только начальные seed-данные, а затем собственные записи).

**Ограничение**: тесты, использующие несколько подключений, не увидят записи друг друга (разные транзакции). Такие сценарии лучше выносить в E2E.

## Тест жизненного цикла {#lifecycle-test}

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

Проверяет порядок этапов жизненного цикла, срабатывание хуков и распространение ошибок.

## Интеграция с базами данных {#database-integration}

### SQLite в памяти {#in-memory-sqlite}

```typescript
app = await createTestApp({
  database: 'memory',                    // sqlite :memory:
  modules:  [AppModule],
});
```

Используйте, когда:
- В тестах преобладает чтение и не задействованы возможности, специфичные для Postgres.
- Скорость важнее реалистичности.

### Настоящий Postgres {#real-postgres}

Используйте настоящий Postgres, когда важны RLS, триггеры, рекомендательные блокировки (advisory locks) или запросы к `jsonb`, либо когда схема ориентирована на Postgres. Общий тестовый стек доступен через вспомогательные функции окружения:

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

Параметр `port: 'auto'` запрашивает у ОС свободный порт и позволяет запускать несколько наборов тестов параллельно — фиксированный порт привёл бы к конфликтам, и в сообщении об ошибке фигурировал бы порт, который тест даже не выбирал.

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

Это наиболее ценный вид интеграционных тестов — настоящий формат передачи по сети, настоящая сериализация, настоящая аутентификация, настоящие middleware. Он отлавливает огромный класс ошибок, которые пропускают тесты с замоканным RPC.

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

`waitForEvents` завершается с массивом полезных нагрузок — по одной на каждое имя события в запрошенном порядке. Настраивайте ожидание **до** запуска действия — это исключает состояния гонки. Когда нужно проверить всё, что было отправлено, а не только дождаться первого события, используйте альтернативу `createEventSpy(bus, 'user.created')`.

## Пользовательские маршруты {#custom-routes}

Пользовательским маршрутам, работающим рядом с RPC, нужны отдельные тесты:

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron.getPort('http');

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

Обращайтесь к маршруту через обычный `fetch`; проверяйте статус, заголовки и тело ответа.

## Бюджет времени выполнения {#speed-budget}

Чтобы набор интеграционных тестов оставался быстрым:

| Уровень | Бюджет на один тест |
| ------- | ------------------- |
| Голый модуль | <50 мс |
| С БД в памяти | <100 мс |
| С откатом транзакций Postgres | <200 мс |
| С реальным HTTP-запросом | <500 мс |
| С запуском Docker | исключён из общего набора |

Если вы выходите за эти пределы, скорее всего, в одном тесте проверяется слишком много — разделите тест или перенесите его в E2E.

## Особенности запуска в CI {#ci-considerations}

- **Параллелизм**: Vitest запускает отдельные процессы для каждого файла. Тесты внутри одного файла делят процесс; тесты из разных файлов — нет. Сводите состояние на уровне файла к минимуму.
- **Подключения к БД**: ограничивайте размер пула в тестовой конфигурации; множество параллельных воркеров и большой пул приведут к исчерпанию подключений.
- **Переиспользование контейнеров**: в CI старайтесь переиспользовать Docker-контейнеры между запусками (задайте известное имя и не останавливайте их автоматически).
- **Обновление снапшотов**: выполняйте только через явный запуск `pnpm test --update` — никогда не обновляйте снапшоты автоматически в CI.

## Лучшие практики {#best-practices}

- **Один тест — одно поведение.** Упавший тест должен указывать на одно конкретное изменение.
- **Настоящий DI в интеграционных тестах**, а не заглушки. Заглушки вместо DI маскируют ошибки связывания зависимостей.
- **Настоящий жизненный цикл Application**, а не замоканные хуки.
- **Переопределяйте на границах**: почтовый клиент, платёжный провайдер, сторонние API. Не переопределяйте внутренние сервисы.
- **Используйте фейковые часы**, никогда не вызывайте `sleep`.

## Антипаттерны {#anti-patterns}

- **Проверки по выводу в лог.** Логи меняются; проверяйте наблюдаемое состояние.
- **Проверки приватного состояния.** Для интроспекции используйте публичные API.
- **Зависимость от порядка выполнения тестов.** Каждый тест должен работать независимо.
- **Переиспользование экземпляра приложения между тестами** без надлежащего сброса. Утечки состояния между тестами коварны.
- **Снапшот-тесты для недетерминированного вывода.** Временные метки, идентификаторы, хеши необходимо исключать или нормализовать.

## Смотрите также {#see-also}

- [Обзор тестирования](./index.md)
- [Пакет для тестирования](./testing-package.md) — API `createTestApp`
- [Тестирование React-компонентов](./react.md)
- [Кросс-рантайм тестирование](./cross-runtime.md)
- [Titan / Тестирование / Переопределения DI](../titan/testing/di-overrides.md)
