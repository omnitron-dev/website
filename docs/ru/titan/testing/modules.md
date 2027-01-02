---
sidebar_position: 4
id: "ru/titan/testing/modules"
slug: "/ru/docs/titan/testing/modules"
title: "Тестирование модулей"
description: "Как создавать моки для каждого модуля экосистемы в модульных и интеграционных тестах."
locale: "ru"
canonicalId: "titan/testing/modules"
canonicalSha256: "829fce8a1c9a9abf"
---

# Тестирование модулей {#testing-modules}

На страницах уровня фреймворка рассматриваются пирамида тестирования ([Обзор](./overview.md))
и создание моков через DI ([Переопределения DI](./di-overrides.md)). Эта страница
разбирает каждый модуль по отдельности: минимальный мок, позволяющий тестируемому коду
выполняться без подключения реального сервиса.

Базовый принцип не меняется: модульные тесты создают экземпляр класса
с мок-зависимостями; интеграционные тесты запускают настоящий `Application`,
заменяя тяжёлую инфраструктуру через тестовый модуль,
`app.register(token, def, { override: true })` или `createTestModule`
(см. [Переопределения DI](./di-overrides.md) — `Application.create({ providers })`
добавляет корневые провайдеры без `{ override: true }` и выбрасывает
`DuplicateRegistrationError` для токенов, уже зарегистрированных модулем).

## Встроенные модули {#built-in-modules}

### ConfigModule {#configmodule}

Большинству тестов нужны только значения конфигурации. Пропустите настоящий загрузчик и передайте
значения напрямую:

```typescript
import { ConfigService } from '@omnitron-dev/titan/module/config';

const mockConfig = {
  get: <T>(path: string, defaultValue?: T): T => {
    const map: Record<string, unknown> = {
      'database.url':  'postgres://test',
      'cache.ttlMs':   60_000,
    };
    return (map[path] ?? defaultValue) as T;
  },
  has:      () => true,
  onChange: () => () => {},   // returns an unsubscribe fn
} as unknown as ConfigService;
```

Для интеграционных тестов с настоящим `ConfigModule` используйте
источник `'object'`:

```typescript
ConfigModule.forRoot({
  sources: [{ type: 'object', data: { database: { url: 'postgres://test' } } }],
})
```

### LoggerModule {#loggermodule}

Для этого случая фреймворк поставляет `createNullLogger()`:

```typescript
import { createNullLogger } from '@omnitron-dev/titan/module/logger';

const logger = createNullLogger();   // discards everything
```

Для тестов, проверяющих вызовы логирования, используйте шпион-логгер (spying logger):

```typescript
import { vi } from 'vitest';

const logger = {
  debug: vi.fn(),
  info:  vi.fn(),
  warn:  vi.fn(),
  error: vi.fn(),
  child: vi.fn(() => logger),
} as any;

// Later:
expect(logger.info).toHaveBeenCalledWith(expect.objectContaining({ id: 'u_42' }), 'findById');
```

## Официальные модули {#official-modules}

### titan-auth {#titan-auth}

Создайте мок `JWTService`, чтобы обойти настоящую подпись:

```typescript
import type { IJWTService, IAuthContext, IJWTPayload } from '@omnitron-dev/titan-auth';

const claims: IJWTPayload = { sub: 'u_42', role: 'user' };

const fakeJwt: IJWTService = {
  verify:        vi.fn(async () => claims),
  createContext: vi.fn(
    async (): Promise<IAuthContext> => ({
      userId: 'u_42',
      role: 'user',            // singular, and a string — not `roles: string[]`
      tenantId: 't_1',
      isServiceRole: false,
      claims,
    }),
  ),
  clearCache:    vi.fn(),
  getCacheStats: () => ({ size: 0, maxSize: 1000, hits: 0, misses: 0, hitRate: 0 }),
};
```

:::caution{title="Три разных контекста аутентификации носят похожие имена"}

Фейк выше типизирован по `IAuthContext` из
`@omnitron-dev/titan-auth`: `{ userId, role, tenantId, isServiceRole,
claims }`, все поля обязательны. Существуют ещё два типа, и они не взаимозаменяемы:

| Тип | Где определён | Структура |
| --- | ------------- | --------- |
| `IAuthContext` | `@omnitron-dev/titan-auth` | `role: string`, а также `tenantId`, `isServiceRole`, `claims` — все обязательны |
| `IAuthContext` | titan `netron/interfaces/core-types` | `roles?: string[]`, `permissions?`, `claims?` — все необязательны |
| `AuthContext` | titan `netron/auth/types` | `roles: string[]`, `permissions: string[]`, `scopes?`, `token?` |

В более ранней версии этого примера использовалось `{ userId, roles: ['user'] }`
— это верно для типов netron, но ошибочно для импортированного типа. Если литерал
контекста не проходит проверку типов, проверьте, какой именно из трёх типов у вас используется,
прежде чем добавлять приведение типов; именно из-за приведения несовпадение доходит до времени выполнения.
:::

Для тестов декоратора `@RequireAuth` предоставьте мок-middleware:

```typescript
const fakeAuthMiddleware = {
  authenticate:         vi.fn(async () => fakeAuthContext),
  authenticateRequired: vi.fn(async () => fakeAuthContext),
  extractToken:         vi.fn(() => 'fake-token'),
  validateApiKey:       vi.fn(() => ({ valid: true, type: 'service' })),
};

const service = new MyService();
(service as any).__authMiddleware__ = fakeAuthMiddleware;
```

### titan-cache {#titan-cache}

Для сервисов, зависящих от кеша, большинство случаев покрывает
фейк на основе `Map`:

```typescript
class FakeCache<T> {
  private readonly store = new Map<string, T>();

  async get(key: string) { return this.store.get(key); }
  async set(key: string, value: T) { this.store.set(key, value); }
  async delete(key: string) { return this.store.delete(key); }
  async clear() { this.store.clear(); }
  async has(key: string) { return this.store.has(key); }
  async getOrSet(key: string, factory: () => Promise<T>) {
    if (!this.store.has(key)) this.store.set(key, await factory());
    return this.store.get(key)!;
  }
  async invalidateByTags() { /* ignore */ return 0; }
  // …minimal surface for your tests
}
```

Для тестирования кеширования через декораторы (`@Cacheable`) интеграционный
тест с кешем в памяти чище, чем создание моков:

```typescript
const app = await Application.create({
  modules: [TitanCacheModule.forRoot({ maxSize: 100, defaultTtl: 60 })],
  providers: [/* [MyService, { useClass: MyService }] tuples */],
});
```

### titan-redis {#titan-redis}

Для модульных тестов замените заглушкой небольшой набор методов, который использует ваш код:

```typescript
const fakeRedis = {
  get:     vi.fn(async () => null),
  set:     vi.fn(async () => 'OK'),
  del:     vi.fn(async () => 1),
  exists:  vi.fn(async () => 0),
  expire:  vi.fn(async () => 1),
  ttl:     vi.fn(async () => -2),
  ping:    vi.fn(async () => 'PONG'),
  // hash / set / list / sorted-set methods as your code needs
};
```

Для интеграционных тестов, проверяющих семантику Redis (Lua,
кластеризация), используйте `ioredis-mock` или поднимите Redis в Docker с помощью
`pnpm test:up`.

### titan-lock {#titan-lock}

Самый распространённый приём: сделать заглушку для `withLock`, чтобы она либо выполняла коллбэк,
либо пропускала его.

```typescript
import type { IDistributedLockService } from '@omnitron-dev/titan-lock';

// "Lock always available" — runs the callback unconditionally
const fakeLockUnlocked: Partial<IDistributedLockService> = {
  withLock: async (key, fn) => fn(),
  acquireLock: async () => 'fake-lock-id',
  releaseLock: async () => true,
  isLocked:    async () => false,
};

// "Lock always held" — skips the callback
const fakeLockHeld: Partial<IDistributedLockService> = {
  withLock: async (_key, _fn, opts) => {
    if (opts?.skipOnLockFailure) return undefined;
    throw new Error('LockUnavailable');
  },
  acquireLock: async () => null,
  isLocked:    async () => true,
};
```

Для тестов декоратора `@WithDistributedLock` внедрите мок под именем
`__lockService__`:

```typescript
const service = new MyScheduledTasks();
(service as any).__lockService__ = fakeLockUnlocked;
(service as any).loggerModule   = { logger: fakeLogger, child: () => fakeLogger };
await service.myJob();   // runs the body
```

### titan-database {#titan-database}

Тесты должны обращаться к **настоящей** базе данных — пусть даже к временной SQLite —
потому что большинство ошибок скрывается в SQL, а не в окружающем коде.

```typescript
TitanDatabaseModule.forRoot({
  connection: {
    dialect:    'sqlite',
    connection: ':memory:',
    migrationsPath: './migrations',
  },
})
```

Выполняйте миграции в `beforeAll`; сбрасывайте состояние между тестами через новый файл БД
или очистку в стиле `TRUNCATE`.

Для модульного тестирования сервиса, зависящего от репозитория, создайте мок
самого репозитория:

```typescript
const fakeRepo = {
  find:    vi.fn(async () => ({ id: 'u_42', email: 'ada@example.com' })),
  create:  vi.fn(async (data) => ({ id: 'new-id', ...data })),
  update:  vi.fn(async (id, patch) => ({ id, ...patch })),
  delete:  vi.fn(async () => true),
} as unknown as UsersRepository;

const service = new UsersService(fakeRepo);
```

### titan-events {#titan-events}

`EventsService` отлично работает в тестах с новым внутрипроцессным
экземпляром — мок не требуется:

```typescript
import { Application } from '@omnitron-dev/titan';
import { EventsModule } from '@omnitron-dev/titan-events';

const app = await Application.create({
  modules: [EventsModule.forRoot({ wildcard: true, history: { enabled: false } })],
  providers: [
    [MyEmitter, { useClass: MyEmitter }],
    [MyHandler, { useClass: MyHandler }],
  ],
});

await app.start();

// Trigger emission
await app.container.resolve(MyEmitter).doSomething();

// Assert handler ran
await new Promise(r => setImmediate(r));   // let async handlers flush
expect(spy).toHaveBeenCalled();
```

Используйте `events.waitFor(name, timeout)` для детерминированных проверок:

```typescript
const promise = events.waitFor('user.created', 1000);
await service.create({ /* … */ });
const payload = await promise;
expect(payload.id).toBeDefined();
```

### titan-health {#titan-health}

Зарегистрируйте мок-индикатор, возвращающий управляемый статус:

```typescript
class FakeHealthIndicator implements IHealthIndicator {
  name = 'fake';
  constructor(public status: 'healthy' | 'degraded' | 'unhealthy' = 'healthy') {}
  async check() { return { status: this.status }; }
}

const fake = new FakeHealthIndicator();
TitanHealthModule.forRoot({ enableMemoryIndicator: false });
// Register the controllable indicator instance directly on HealthService:
healthService.registerIndicator(fake);

// In test:
fake.status = 'unhealthy';
expect(await healthService.isReady()).toBe(false);
```

### titan-metrics {#titan-metrics}

Для тестов обычно достаточно сервиса метрик без побочных эффектов (no-op):

```typescript
const fakeMetrics = {
  record:      vi.fn(),
  recordBatch: vi.fn(),
  recordTyped: vi.fn(),
  getSnapshot: async () => ({ metrics: [] }),
  start:       vi.fn(),
  stop:        vi.fn(),
};
```

Для тестов, проверяющих вызовы метрик:

```typescript
expect(fakeMetrics.recordTyped).toHaveBeenCalledWith(
  'counter', 'users_created_total', { source: 'web' }, 1,
);
```

### titan-notifications {#titan-notifications}

Используйте мок-каналы, которые модуль уже экспортирует:

```typescript
import {
  NotificationsModule,
  MockEmailChannel,
  MockSMSChannel,
  MockPushChannel,
} from '@omnitron-dev/titan-notifications';

const emailMock = new MockEmailChannel();

NotificationsModule.forRoot({
  channels: [emailMock, new MockSMSChannel(), new MockPushChannel()],
  defaultChannels: ['email'],
  enableInApp: false,
});
```

Передайте тот же самый экземпляр мок-канала в `NotificationsModule.forRoot`, чтобы вы могли
проверять зафиксированные доставки в тестах:

```typescript
await notify.send(
  { id: userId, email },
  { type: 'info', title: 'Welcome', message: `Welcome, ${name}!` },
);
const sent = emailMock.getSentEmails();
expect(sent).toHaveLength(1);
expect(sent[0].to).toBe('ada@example.com');
```

### titan-pm {#titan-pm}

Установите `testing.useMockSpawner: true`, чтобы заменить настоящий спавнер на
мок, запускающий классы воркеров в том же процессе:

```typescript
ProcessManagerModule.forRoot({
  isolation: 'worker',
  testing:   { useMockSpawner: true },
})
```

Мок-спавнер запускает классы с декоратором `@Process` внутри процесса, чтобы
тесты не тратили ресурсы на потоки-воркеры.

### titan-ratelimit {#titan-ratelimit}

Для модульных тестов замените заглушкой `consume` / `enforce`:

```typescript
const fakeRate = {
  consume: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: Date.now() + 60_000 })),
  enforce: vi.fn(),
  getStatus: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: 0 })),
  reset:   vi.fn(),
};
```

Для интеграционных тестов с настоящим ограничением скорости используйте `storageType: 'memory'`
и параметр небольшого временного окна, чтобы не ждать:

```typescript
TitanRateLimitModule.forRoot({
  storageType:     'memory',
  defaultLimit:    2,
  defaultWindowMs: 100,
})

// Test:
await rate.consume('key');
await rate.consume('key');
const r = await rate.consume('key');
expect(r.allowed).toBe(false);
```

### titan-discovery {#titan-discovery}

Замените сервис заглушкой для модульных тестов:

```typescript
const fakeDiscovery = {
  registerNode:        vi.fn(async () => {}),
  deregisterNode:      vi.fn(async () => {}),
  getActiveNodes:      vi.fn(async () => [{ nodeId: 'test-node', address: 'http://localhost' }]),
  findNodesByService:  vi.fn(async () => []),
  isNodeActive:        vi.fn(async () => true),
};
```

Для интеграционных тестов укажите временный Redis (Docker Compose
или `ioredis-mock`).

### titan-scheduler {#titan-scheduler}

Оставьте `@Cron` включённым на классе задачи (установка `{ disabled: true }` в
`@Cron` полностью отключает регистрацию задачи) и отключите автоматические таймеры на уровне
модуля с помощью `SchedulerModule.forRoot({ enabled: false })`:

```typescript
@Cron(CronExpression.EVERY_HOUR)
async myJob() { /* … */ }
```

В тестах запускайте зарегистрированную задачу явно через `triggerJob(name)`:

```typescript
await scheduler.triggerJob('TaskService.myJob');   // invoke without waiting for cron
```

Либо вызывайте базовый метод напрямую — декоратор не
мешает прямым вызовам.

### titan-telemetry-relay {#titan-telemetry-relay}

Используйте режим `'aggregator'` с `TelemetryAggregator` в памяти
для проверок:

```typescript
class InMemoryAggregator implements TelemetryAggregator {
  entries: TelemetryEntry[] = [];
  async ingest(_nodeId: string, entries: TelemetryEntry[]): Promise<number> {
    this.entries.push(...entries);
    return entries.length;
  }
  async query() { return this.entries; }
}

const agg = new InMemoryAggregator();
const relay = new TelemetryRelayService({ role: 'aggregator' });
relay.setAggregator(agg);
await relay.start();

// Producer side:
await relay.receive('test-node', [
  {
    id: '1',
    nodeId: 'test-node',
    timestamp: new Date().toISOString(),
    type: 'log',
    app: 'test',
    data: { msg: 'hello' },
  },
]);

expect(agg.entries).toHaveLength(1);
```

## Общие паттерны {#generic-patterns}

### Один мок на тест, без общего состояния {#one-mock-per-test-not-shared}

Если `FakeCache` используется несколькими тестами совместно, они будут видеть данные друг друга. Используйте
`beforeEach`, чтобы выдавать каждому тесту свежий фейк.

### `processHandlers: false` и `disableGracefulShutdown: true` {#disablegracefulshutdown-true}

Интеграционные тесты запускают множество экземпляров `Application`. Задайте
`processHandlers: false`, чтобы тестовые приложения не привязывали общепроцессные
обработчики `SIGTERM`/`SIGINT`/`SIGHUP` и фатальных ошибок (которые иначе перезаписывают друг друга),
и при необходимости укажите `disableGracefulShutdown: true`, чтобы пропустить
добавление стандартных задач завершения работы Titan:

```typescript
const app = await Application.create({
  modules:                 [/* … */],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

### Кросс-рантаймовое тестирование {#cross-runtime-testing}

`@omnitron-dev/testing` решает задачи кросс-рантаймового тестирования (Node / Bun /
Deno). Если ваш модуль должен работать во всех трёх средах выполнения, прогоняйте один и тот же тестовый
файл на каждом рантайме с помощью тестовой оснастки пакета.

## Антипаттерны {#anti-patterns}

- **Мокирование всего подряд.** Тест, в котором замокана каждая зависимость, проверяет
  сам тест, а не код. Мокируйте медленные / внешние / ненадёжные зависимости;
  для остального используйте настоящие экземпляры.
- **Общее состояние фейков между тестами.** Используйте `beforeEach` для сброса.
- **Настоящий Redis / Postgres на каждый модульный тест.** Поднимайте один раз на весь набор
  тестов (`beforeAll`); сбрасывайте состояние между тестами.
- **Тестирование фреймворка.** Вопрос «Работает ли `@Inject`?» — это задача
  фреймворка. Тестируйте через него поведение вашего кода.

## См. также {#see-also}

- [Тестирование / Обзор](./overview.md) — пирамида тестирования
- [Тестирование / Переопределения DI](./di-overrides.md) — замена провайдеров
- [Тестирование / Интеграционные тесты](./integration.md) — настоящий `Application`
  с выборочными фейками
