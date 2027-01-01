---
sidebar_position: 4
id: "uk/titan/testing/modules"
slug: "/uk/docs/titan/testing/modules"
title: "Тестування модулів"
description: "Як створювати моки для кожного модуля екосистеми в модульних та інтеграційних тестах."
locale: "uk"
canonicalId: "titan/testing/modules"
canonicalSha256: "88745bd128c4eec4"
---

# Тестування модулів {#testing-modules}

Сторінки рівня фреймворку охоплюють піраміду тестування ([Огляд](./overview.md))
та створення моків через DI ([Перевизначення DI](./di-overrides.md)). Ця сторінка
розглядає кожен модуль окремо: найменший мок, який дозволяє вашому тестованому коду
працювати без реального бекенду.

Загальне правило залишається незмінним: модульні тести створюють екземпляр класу
з мок-залежностями; інтеграційні тести запускають реальний `Application`,
де важку інфраструктуру замінено через тестовий модуль,
`app.register(token, def, { override: true })` або `createTestModule`
(див. [Перевизначення DI](./di-overrides.md) — `Application.create({ providers })`
додає кореневі провайдери без `{ override: true }` та викидає
`DuplicateRegistrationError` для токенів, які вже зареєстровані модулем).

## Вбудовані модулі {#built-in-modules}

### ConfigModule {#configmodule}

Більшості тестів потрібні лише значення конфігурації. Пропустіть реальний завантажувач і передайте
значення напряму:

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

Для інтеграційних тестів із реальним `ConfigModule` використовуйте
джерело `'object'`:

```typescript
ConfigModule.forRoot({
  sources: [{ type: 'object', data: { database: { url: 'postgres://test' } } }],
})
```

### LoggerModule {#loggermodule}

Фреймворк надає `createNullLogger()` саме для цього випадку:

```typescript
import { createNullLogger } from '@omnitron-dev/titan/module/logger';

const logger = createNullLogger();   // discards everything
```

Для тестів, які перевіряють виклики логування, використовуйте шпигунський (spying) логер:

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

## Офіційні модулі {#official-modules}

### titan-auth {#titan-auth}

Створіть мок для `JWTService`, щоб оминути реальне підписування:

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

:::caution{title="Три різні контексти автентифікації мають спільні назви"}

Наведена вище заглушка типізована відповідно до `IAuthContext` із
`@omnitron-dev/titan-auth`: `{ userId, role, tenantId, isServiceRole,
claims }`, усі поля є обов'язковими. Існують ще два типи, і вони не є взаємозамінними:

| Тип | Де знаходиться | Структура |
| ---- | ----- | ----- |
| `IAuthContext` | `@omnitron-dev/titan-auth` | `role: string`, а також `tenantId`, `isServiceRole`, `claims` — усі обов'язкові |
| `IAuthContext` | titan `netron/interfaces/core-types` | `roles?: string[]`, `permissions?`, `claims?` — усі необов'язкові |
| `AuthContext`  | titan `netron/auth/types` | `roles: string[]`, `permissions: string[]`, `scopes?`, `token?` |

У попередній версії цього прикладу було написано `{ userId, roles: ['user'] }`
— це правильно для структур netron, але неправильно для тієї, яку було імпортовано. Якщо
літерал контексту не проходить перевірку типів, перевірте, який саме з трьох типів ви використовуєте,
перш ніж додавати приведення типів (`cast`), адже саме через приведення невідповідність потрапляє у час виконання.
:::

Для тестів декоратора `@RequireAuth` надайте мок-проміжний обробник (middleware):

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

Для сервісів, що залежать від кешу, заглушка на основі `Map` покриває
більшість випадків:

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

Для тестування кешування на основі декораторів (`@Cacheable`) інтеграційний
тест із кешем у пам'яті є чистішим рішенням, ніж створення моків:

```typescript
const app = await Application.create({
  modules: [TitanCacheModule.forRoot({ maxSize: 100, defaultTtl: 60 })],
  providers: [/* your service */],
});
```

### titan-redis {#titan-redis}

Для модульних тестів створіть заглушку лише для тієї невеликої частини API, яку використовує ваш код:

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

Для інтеграційних тестів, що перевіряють семантику Redis (Lua,
кластеризацію), використовуйте `ioredis-mock` або запустіть Redis у Docker через
`pnpm test:up`.

### titan-lock {#titan-lock}

Найпоширеніший патерн: створити заглушку для `withLock`, щоб вона або виконувала колбек,
або пропускала його.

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

Для тестів декоратора `@WithDistributedLock` впровадьте мок під ключем
`__lockService__`:

```typescript
const service = new MyScheduledTasks();
(service as any).__lockService__ = fakeLockUnlocked;
(service as any).loggerModule   = { logger: fakeLogger, child: () => fakeLogger };
await service.myJob();   // runs the body
```

### titan-database {#titan-database}

Тести мають звертатися до **реальної** бази даних — навіть тимчасової SQLite —
оскільки більшість помилок ховається саме в SQL, а не в коді навколо нього.

```typescript
TitanDatabaseModule.forRoot({
  connection: {
    dialect:    'sqlite',
    connection: ':memory:',
    migrationsPath: './migrations',
  },
})
```

Запускайте міграції в `beforeAll`; скидайте стан між тестами за допомогою нового файлу БД
або очищення у стилі `TRUNCATE`.

Для модульного тестування сервісу, що залежить від репозиторію, створіть мок
самого репозиторію напряму:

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

`EventsService` чудово працює в тестах зі свіжим екземпляром у межах процесу —
мок не потрібен:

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

Використовуйте `events.waitFor(name, timeout)` для детермінованих перевірок:

```typescript
const promise = events.waitFor('user.created', 1000);
await service.create({ /* … */ });
const payload = await promise;
expect(payload.id).toBeDefined();
```

### titan-health {#titan-health}

Зареєструйте мок-індикатор, який повертає керований статус:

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

Для тестів зазвичай достатньо сервісу метрик без побічних ефектів (no-op):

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

Для тестів, що перевіряють виклики метрик:

```typescript
expect(fakeMetrics.recordTyped).toHaveBeenCalledWith(
  'counter', 'users.created.total', { source: 'web' }, 1,
);
```

### titan-notifications {#titan-notifications}

Використовуйте мок-канали, які модуль уже експортує:

```typescript
import { MockEmailChannel, MockSMSChannel, MockPushChannel }
  from '@omnitron-dev/titan-notifications';

NotificationsModule.forRoot({
  channels: [new MockEmailChannel(), new MockSMSChannel(), new MockPushChannel()],
  enableInApp: false,
})
```

Мок-канали записують кожне доставлення, щоб ви могли перевіряти їх у тестах:

```typescript
const emailMock = new MockEmailChannel();
await notify.send({ userId, email }, { template: 'welcome', data: { name } });
expect(emailMock.deliveries).toHaveLength(1);
expect(emailMock.deliveries[0].to).toBe('ada@example.com');
```

### titan-pm {#titan-pm}

Установіть `testing.useMockSpawner: true`, щоб замінити реальний спавнер на
мок, який запускає класи воркерів у тому ж процесі:

```typescript
ProcessManagerModule.forRoot({
  isolation: 'worker',
  testing:   { useMockSpawner: true },
})
```

Мок-спавнер запускає класи з декоратором `@Process` у межах поточного процесу, тому
тести не витрачають ресурси на створення потоків воркерів.

### titan-ratelimit {#titan-ratelimit}

Створіть заглушки для `consume` / `enforce` у модульних тестах:

```typescript
const fakeRate = {
  consume: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: Date.now() + 60_000 })),
  enforce: vi.fn(),
  getStatus: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: 0 })),
  reset:   vi.fn(),
};
```

Для інтеграційних тестів із реальним обмеженням частоти використовуйте `storageType: 'memory'`
та опцію короткого вікна, щоб не чекати:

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

Створіть заглушку для сервісу в модульних тестах:

```typescript
const fakeDiscovery = {
  registerNode:        vi.fn(async () => {}),
  deregisterNode:      vi.fn(async () => {}),
  getActiveNodes:      vi.fn(async () => [{ nodeId: 'test-node', address: 'http://localhost' }]),
  findNodesByService:  vi.fn(async () => []),
  isNodeActive:        vi.fn(async () => true),
};
```

Для інтеграційних тестів підключайтеся до тимчасового Redis (Docker Compose
або `ioredis-mock`).

### titan-scheduler {#titan-scheduler}

Планувальник приймає опцію `disabled: true` для окремого завдання, щоб зареєструвати його
без автоматичного запуску:

```typescript
@Cron(CronExpression.EVERY_HOUR, { disabled: true })
async myJob() { /* … */ }
```

У тестах викликайте зареєстроване завдання вручну:

```typescript
const job = scheduler.getJob('TaskService.myJob');
await job!.handler();   // invoke without waiting for cron
```

Або викликайте базовий метод напряму — декоратор не
перешкоджає прямим викликам.

### titan-telemetry-relay {#titan-telemetry-relay}

Використовуйте режим `'aggregator'` із `TelemetryAggregator` у пам'яті
для перевірок:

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

## Загальні патерни {#generic-patterns}

### Окремий мок для кожного тесту без спільного стану {#one-mock-per-test-not-shared}

Спільний для кількох тестів `FakeCache` бачитиме дані інших тестів. Використовуйте
`beforeEach`, щоб надавати кожному тесту нову заглушку.

### `processHandlers: false` та `disableGracefulShutdown: true` {#disablegracefulshutdown-true}

Інтеграційні тести запускають багато екземплярів `Application`. Установіть
`processHandlers: false`, щоб тестові застосунки не прив'язували глобальні для процесу
обробники `SIGTERM`/`SIGINT`/`SIGHUP` та фатальних помилок (які інакше заважатимуть
один одному), і за потреби встановіть `disableGracefulShutdown: true`, щоб пропустити
початкове додавання стандартних завдань завершення роботи Titan:

```typescript
const app = await Application.create({
  modules:                 [/* … */],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

### Тестування в різних середовищах виконання {#cross-runtime-testing}

`@omnitron-dev/testing` охоплює аспекти роботи в різних середовищах виконання (Node / Bun /
Deno). Якщо ваш модуль має постачатися для всіх трьох, запускайте один і той самий тестовий
файл у кожному середовищі виконання за допомогою інструментарію цього пакета.

## Антипатерни {#anti-patterns}

- **Мокування всього підряд.** Тест, де кожна залежність замінена моком, тестує
  сам тест, а не код. Мокуйте повільні, зовнішні або ненадійні компоненти;
  для всього іншого використовуйте реальні екземпляри.
- **Спільний стан заглушок між тестами.** Використовуйте `beforeEach` для скидання стану.
- **Окремий реальний Redis / Postgres для кожного модульного тесту.** Запускайте один раз на весь
  набір тестів (`beforeAll`); скидайте стан між тестами.
- **Тестування фреймворку.** Питання «чи працює `@Inject`?» — це відповідальність
  фреймворку. Тестуйте через нього поведінку вашого власного коду.

## Дивіться також {#see-also}

- [Тестування / Огляд](./overview.md) — піраміда тестування
- [Тестування / Перевизначення DI](./di-overrides.md) — заміна провайдерів
- [Тестування / Інтеграційне тестування](./integration.md) — реальний `Application`
  із вибірковими заглушками
