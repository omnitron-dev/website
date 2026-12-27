---
sidebar_position: 4
id: "ru/titan/testing/modules"
slug: "/ru/docs/titan/testing/modules"
title: "Тестирование модулей"
description: "Как мокать каждый модуль экосистемы в модульных и интеграционных тестах."
locale: "ru"
canonicalId: "titan/testing/modules"
canonicalSha256: "e79be9c2d6a74279"
---

# Тестирование модулей {#testing-modules}

Страницы уровня фреймворка охватывают пирамиду тестирования ([Обзор](./overview.md))
и мокирование через DI ([Переопределения DI](./di-overrides.md)). Эта страница
разбирает каждый модуль по отдельности: минимальный мок, позволяющий запускать
тестируемый код без реального бэкенда.

Общее правило остаётся прежним: модульные тесты создают экземпляр класса
с мок-зависимостями; интеграционные тесты поднимают реальное приложение `Application`
с тяжёлой инфраструктурой, переопределённой через массив кортежей `providers:`
в `Application.create` (см.
[Переопределения DI](./di-overrides.md) — опции `overrides:` не существует).

## Встроенные модули {#built-in-modules}

### ConfigModule {#configmodule}

Большинству тестов нужны только значения конфигурации. Пропустите реальный загрузчик и передайте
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

Для интеграционных тестов с реальным `ConfigModule` используйте
источник `'object'`:

```typescript
ConfigModule.forRoot({
  sources: [{ type: 'object', data: { database: { url: 'postgres://test' } } }],
})
```

### LoggerModule {#loggermodule}

Фреймворк поставляет `createNullLogger()` специально для этого случая:

```typescript
import { createNullLogger } from '@omnitron-dev/titan/module/logger';

const logger = createNullLogger();   // discards everything
```

Для тестов, проверяющих вызовы логирования, используйте логгер-шпион:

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

Замокайте `JWTService`, чтобы обойти реальную подпись:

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

:::caution{title="Три разных контекста аутентификации используют эти имена"}

Фейковая реализация выше типизирована по `IAuthContext` из
`@omnitron-dev/titan-auth`: `{ userId, role, tenantId, isServiceRole,
claims }`, все поля обязательны. Существуют ещё два других типа, и они не взаимозаменяемы:

| Тип | Где | Структура |
| ---- | ----- | ----- |
| `IAuthContext` | `@omnitron-dev/titan-auth` | `role: string`, а также `tenantId`, `isServiceRole`, `claims` — все обязательны |
| `IAuthContext` | titan `netron/interfaces/core-types` | `roles?: string[]`, `permissions?`, `claims?` — все необязательны |
| `AuthContext`  | titan `netron/auth/types` | `roles: string[]`, `permissions: string[]`, `scopes?`, `token?` |

Более ранняя версия этого примера использовала `{ userId, roles: ['user'] }`
— это верно для структур netron, но неверно для импортированного типа. Если
литерал контекста не проходит проверку типов, выясните, какой именно из трёх типов у вас используется,
прежде чем добавлять приведение типа; именно через него несоответствие попадает во время выполнения.
:::

Для тестов декоратора `@RequireAuth` предоставьте мок middleware:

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

Для сервисов, зависящих от кэша, фейковая реализация на основе `Map` покрывает
большинство случаев:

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

Для тестирования кэширования на основе декораторов (`@Cacheable`) интеграционный
тест с кэшем в памяти чище, чем мокирование:

```typescript
const app = await Application.create({
  modules: [TitanCacheModule.forRoot({ maxSize: 100, defaultTtl: 60 })],
  providers: [/* your service */],
});
```

### titan-redis {#titan-redis}

Для модульных тестов сделайте заглушку для небольшого набора методов, которые использует ваш код:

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

Самый распространённый паттерн: сделать заглушку для `withLock`, которая либо выполняет колбэк,
либо пропускает его.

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
(service as any).loggerModule   = { getLogger: () => fakeLogger };
await service.myJob();   // runs the body
```

### titan-database {#titan-database}

Тесты должны обращаться к **реальной** базе данных — пусть даже к временной SQLite —
потому что большинство ошибок кроется в SQL, а не в окружающем коде.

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

Для модульного тестирования сервиса, зависящего от репозитория, замокайте
репозиторий напрямую:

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

`EventsService` отлично работает в тестах со свежим внутрипроцессным
экземпляром — мок не требуется:

```typescript
import { EventsModule } from '@omnitron-dev/titan-events';

const app = await Application.create({
  modules: [EventsModule.forRoot({ wildcard: true, history: { enabled: false } })],
  providers: [MyEmitter, MyHandler],
});

await app.start();

// Trigger emission
await app.resolve(MyEmitter).doSomething();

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
TitanHealthModule.forRoot({
  enableMemoryIndicator: false,
  indicators: [class extends FakeHealthIndicator {}],   // or register at runtime
});

// In test:
fake.status = 'unhealthy';
expect(await healthService.isReady()).toBe(false);
```

### titan-metrics {#titan-metrics}

Для тестов обычно достаточно пустого (no-op) сервиса метрик:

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
  'counter', 'users.created.total', { source: 'web' }, 1,
);
```

### titan-notifications {#titan-notifications}

Используйте мок-каналы, которые модуль уже экспортирует:

```typescript
import { MockEmailChannel, MockSMSChannel, MockPushChannel }
  from '@omnitron-dev/titan-notifications';

NotificationsModule.forRoot({
  channels: [new MockEmailChannel(), new MockSMSChannel(), new MockPushChannel()],
  enableInApp: false,
})
```

Мок-каналы записывают каждую доставку, чтобы вы могли проверить её в тестах:

```typescript
const emailMock = new MockEmailChannel();
await notify.send({ userId, email }, { template: 'welcome', data: { name } });
expect(emailMock.deliveries).toHaveLength(1);
expect(emailMock.deliveries[0].to).toBe('ada@example.com');
```

### titan-pm {#titan-pm}

Установите `testing.useMockSpawner: true`, чтобы заменить реальный спавнер на
мок, который запускает классы воркеров в том же процессе:

```typescript
ProcessManagerModule.forRoot({
  isolation: 'worker',
  testing:   { useMockSpawner: true },
})
```

Мок-спавнер запускает классы с декоратором `@Process` внутри текущего процесса, поэтому
тестам не приходится нести накладные расходы на рабочие потоки.

### titan-ratelimit {#titan-ratelimit}

Сделайте заглушку для `consume` / `enforce` в модульных тестах:

```typescript
const fakeRate = {
  consume: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: Date.now() + 60_000 })),
  enforce: vi.fn(),
  getStatus: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: 0 })),
  reset:   vi.fn(),
};
```

Для интеграционных тестов с реальным ограничением скорости используйте `storageType: 'memory'`
и опцию короткого окна, чтобы не ждать:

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

Сделайте заглушку сервиса для модульных тестов:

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

Планировщик принимает опцию `disabled: true` для каждой задачи, чтобы зарегистрировать её
без автоматического запуска:

```typescript
@Cron(CronExpression.EVERY_HOUR, { disabled: true })
async myJob() { /* … */ }
```

В тестах вызывайте зарегистрированную задачу вручную:

```typescript
const job = scheduler.getJob('TaskService.myJob');
await job!.handler();   // invoke without waiting for cron
```

Или вызывайте базовый метод напрямую — декоратор не
препятствует прямым вызовам.

### titan-telemetry-relay {#titan-telemetry-relay}

Используйте режим `'aggregator'` с `TelemetryAggregator` в памяти
для проверок:

```typescript
class InMemoryAggregator implements TelemetryAggregator {
  entries: TelemetryEntry[] = [];
  async write(entries: TelemetryEntry[]) { this.entries.push(...entries); }
  async query() { return this.entries; }
}

const agg = new InMemoryAggregator();
const relay = new TelemetryRelayService({ role: 'aggregator' });
relay.setAggregator(agg);
await relay.start();

// Producer side:
await relay.receive('test-node', [
  { id: '1', timestamp: Date.now(), type: 'log', app: 'test', data: { msg: 'hello' } },
]);

expect(agg.entries).toHaveLength(1);
```

## Общие паттерны {#generic-patterns}

### Один мок на тест, а не общий {#one-mock-per-test-not-shared}

Общий экземпляр `FakeCache`, используемый в нескольких тестах, позволит им видеть данные друг друга. Используйте
`beforeEach`, чтобы создавать для каждого теста свежий фейк.

### `disableGracefulShutdown: true` {#disablegracefulshutdown-true}

Интеграционные тесты поднимают множество экземпляров `Application`. Без этого
флага каждый тест устанавливает обработчики SIGTERM — они мешают друг
другу.

```typescript
const app = await Application.create({
  modules: [/* … */],
  disableGracefulShutdown: true,
});
```

### Кросс-рантайм тестирование {#cross-runtime-testing}

`@omnitron-dev/testing` охватывает вопросы кросс-рантайм работы (Node / Bun /
Deno). Если ваш модуль должен поставляться для всех трёх сред, запускайте один и тот же
тестовый файл в каждом рантайме с помощью тестовой обвязки пакета.

## Антипаттерны {#anti-patterns}

- **Мокирование всего подряд.** Тест, в котором замокана каждая зависимость, тестирует
  сам тест, а не код. Мокайте медленное / внешнее / ненадёжное;
  для остального используйте реальные экземпляры.
- **Общее состояние фейков между тестами.** Используйте `beforeEach` для сброса.
- **Реальный Redis / Postgres для каждого модульного теста.** Поднимайте один раз на весь набор
  тестов (`beforeAll`); сбрасывайте состояние между тестами.
- **Тестирование фреймворка.** Вопрос «работает ли `@Inject`?» — это задача
  фреймворка. Тестируйте через него поведение своего кода.

## Смотрите также {#see-also}

- [Тестирование / Обзор](./overview.md) — пирамида тестирования
- [Тестирование / Переопределения DI](./di-overrides.md) — замена провайдеров
- [Тестирование / Интеграционное](./integration.md) — реальное приложение `Application`
  с выборочными фейками
