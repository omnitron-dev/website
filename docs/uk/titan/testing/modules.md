---
sidebar_position: 4
id: "uk/titan/testing/modules"
slug: "/uk/docs/titan/testing/modules"
title: "Тестування модулів"
description: "Як мокувати кожен модуль екосистеми в модульних та інтеграційних тестах."
locale: "uk"
canonicalId: "titan/testing/modules"
canonicalSha256: "829fce8a1c9a9abf"
---

# Тестування модулів {#testing-modules}

На сторінках рівня фреймворку розглянуто піраміду тестування ([Огляд](./overview.md))
та мокування на основі DI ([Перевизначення DI](./di-overrides.md)). На цій сторінці
подано інструкції для кожного окремого модуля: найменший мок, який дозволяє
вашому тестованому коду працювати без реального бекенду.

Загальне правило залишається незмінним: модульні тести створюють екземпляр класу
з мок-залежностями; інтеграційні тести запускають реальний `Application`,
де важка інфраструктура замінена через тестовий модуль,
`app.register(token, def, { override: true })` або `createTestModule`
(див. [Перевизначення DI](./di-overrides.md) — `Application.create({ providers })`
додає кореневі провайдери без `{ override: true }` і викидає
`DuplicateRegistrationError` для токенів, уже зареєстрованих модулем).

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

Для цього випадку фреймворк надає `createNullLogger()`:

```typescript
import { createNullLogger } from '@omnitron-dev/titan/module/logger';

const logger = createNullLogger();   // discards everything
```

Для тестів, які перевіряють виклики логера, використовуйте логер-шпигун:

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

Замокуйте `JWTService`, щоб обійти реальне підписання:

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

:::caution{title="Три різні контексти автентифікації мають однакові назви"}

Наведений вище фейк типізовано відповідно до `IAuthContext` із
`@omnitron-dev/titan-auth`: `{ userId, role, tenantId, isServiceRole,
claims }`, усі поля обов'язкові. Існують ще два інші типи, і вони не є взаємозамінними:

| Тип | Де | Структура |
| ---- | ----- | ----- |
| `IAuthContext` | `@omnitron-dev/titan-auth` | `role: string`, а також `tenantId`, `isServiceRole`, `claims` — усі обов'язкові |
| `IAuthContext` | titan `netron/interfaces/core-types` | `roles?: string[]`, `permissions?`, `claims?` — усі необов'язкові |
| `AuthContext`  | titan `netron/auth/types` | `roles: string[]`, `permissions: string[]`, `scopes?`, `token?` |

У попередній версії цього прикладу було написано `{ userId, roles: ['user'] }`
— це правильно для структур netron, але неправильно для імпортованого типу. Якщо
літерал контексту не проходить перевірку типів, перед додаванням приведення типу перевірте, який саме з трьох типів ви використовуєте; приведення типу лише переносить невідповідність у час виконання.
:::

Для тестів декоратора `@RequireAuth` надайте мок-проміжний обробник:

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

Для сервісів, що залежать від кешу, фейк на основі `Map` покриває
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
тест із кешем у пам'яті є чистішим рішенням, ніж мокування:

```typescript
const app = await Application.create({
  modules: [TitanCacheModule.forRoot({ maxSize: 100, defaultTtl: 60 })],
  providers: [/* [MyService, { useClass: MyService }] tuples */],
});
```

### titan-redis {#titan-redis}

Для модульних тестів створіть заглушку для невеликої частини API, яку використовує ваш код:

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
кластеризація), використовуйте `ioredis-mock` або запустіть Redis у Docker через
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

Для тестів декоратора `@WithDistributedLock` впровадьте мок під
іменем `__lockService__`:

```typescript
const service = new MyScheduledTasks();
(service as any).__lockService__ = fakeLockUnlocked;
(service as any).loggerModule   = { logger: fakeLogger, child: () => fakeLogger };
await service.myJob();   // runs the body
```

### titan-database {#titan-database}

Тести мають звертатися до **реальної** бази даних — навіть тимчасової SQLite —
оскільки більшість помилок ховається в SQL, а не в навколишньому коді.

```typescript
TitanDatabaseModule.forRoot({
  connection: {
    dialect:    'sqlite',
    connection: ':memory:',
    migrationsPath: './migrations',
  },
})
```

Запускайте міграції в `beforeAll`; скидайте стан між тестами через новий файл БД
або очищення у стилі `TRUNCATE`.

Для модульного тестування сервісу, що залежить від репозиторію, мокуйте
репозиторій напряму:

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

`EventsService` чудово працює в тестах зі свіжим внутрішньопроцесним
екземпляром — мок не потрібен:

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
TitanHealthModule.forRoot({ enableMemoryIndicator: false });
// Register the controllable indicator instance directly on HealthService:
healthService.registerIndicator(fake);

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

Для тестів, які перевіряють виклики метрик:

```typescript
expect(fakeMetrics.recordTyped).toHaveBeenCalledWith(
  'counter', 'users_created_total', { source: 'web' }, 1,
);
```

### titan-notifications {#titan-notifications}

Використовуйте мок-канали, які модуль уже експортує:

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

Передайте той самий екземпляр мок-каналу в `NotificationsModule.forRoot`, щоб у тестах можна
було перевіряти зафіксовані доставки:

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

Встановіть `testing.useMockSpawner: true`, щоб замінити реальний spawner на
мок, який запускає класи воркерів у тому самому процесі:

```typescript
ProcessManagerModule.forRoot({
  isolation: 'worker',
  testing:   { useMockSpawner: true },
})
```

Мок-spawner запускає класи з декоратором `@Process` у межах одного процесу, тож
тести не витрачають ресурси на потоки воркерів.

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
та опцію малого вікна, щоб уникнути очікування:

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

Створіть заглушку сервісу для модульних тестів:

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

Залиште `@Cron` увімкненим на класі задачі (встановлення `{ disabled: true }` у
`@Cron` взагалі пропускає реєстрацію задачі) і вимкніть автоматичні таймери на
рівні модуля за допомогою `SchedulerModule.forRoot({ enabled: false })`:

```typescript
@Cron(CronExpression.EVERY_HOUR)
async myJob() { /* … */ }
```

У тестах запускайте зареєстровану задачу явно через `triggerJob(name)`:

```typescript
await scheduler.triggerJob('TaskService.myJob');   // invoke without waiting for cron
```

Або викликайте базовий метод напряму — декоратор не
перешкоджає прямим викликам.

### titan-telemetry-relay {#titan-telemetry-relay}

Використовуйте режим `'aggregator'` із `TelemetryAggregator` у пам'яті
для перевірок:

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

## Загальні патерни {#generic-patterns}

### Один мок на тест, без спільного стану {#one-mock-per-test-not-shared}

`FakeCache`, спільний між тестами, призведе до того, що тести бачитимуть дані одне одного. Використовуйте
`beforeEach`, щоб надавати кожному тесту новий фейк.

### `processHandlers: false` та `disableGracefulShutdown: true` {#disablegracefulshutdown-true}

Інтеграційні тести запускають багато екземплярів `Application`. Встановлюйте
`processHandlers: false`, щоб тестові застосунки не прив'язували глобальні для процесу обробники
`SIGTERM`/`SIGINT`/`SIGHUP` і фатальних помилок (які інакше заважатимуть
одне одному), і за потреби встановлюйте `disableGracefulShutdown: true`, щоб пропустити
початкове додавання стандартних задач завершення роботи Titan:

```typescript
const app = await Application.create({
  modules:                 [/* … */],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

### Кросрантайм-тестування {#cross-runtime-testing}

`@omnitron-dev/testing` охоплює кросрантайм-аспекти (Node / Bun /
Deno). Якщо ваш модуль має постачатися для всіх трьох середовищ виконання, запускайте той самий тестовий
файл у кожному з них через тестовий рушій пакета.

## Антипатерни {#anti-patterns}

- **Мокування всього підряд.** Тест, у якому замокована кожна залежність, тестує
  сам тест, а не код. Мокуйте повільні, зовнішні або ненадійні компоненти;
  для решти використовуйте реальні екземпляри.
- **Спільний стан фейків між тестами.** Використовуйте `beforeEach` для скидання.
- **Окремий реальний Redis / Postgres для кожного модульного тесту.** Запускайте один раз на набір
  тестів (`beforeAll`); скидайте стан між тестами.
- **Тестування фреймворку.** «Чи працює `@Inject`?» — це
  завдання фреймворку. Тестуйте поведінку вашого коду через нього.

## Дивіться також {#see-also}

- [Тестування / Огляд](./overview.md) — піраміда тестування
- [Тестування / Перевизначення DI](./di-overrides.md) — заміна провайдерів
- [Тестування / Інтеграційні тести](./integration.md) — реальний `Application`
  із вибірковими фейками
