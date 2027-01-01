---
sidebar_position: 4
id: "ko/titan/testing/modules"
slug: "/ko/docs/titan/testing/modules"
title: "모듈 테스트"
description: "단위 테스트와 통합 테스트에서 각 에코시스템 모듈을 모킹하는 방법을 설명합니다."
locale: "ko"
canonicalId: "titan/testing/modules"
canonicalSha256: "88745bd128c4eec4"
---

# 모듈 테스트 {#testing-modules}

프레임워크 수준 문서에서는 테스트 피라미드([개요](./overview.md))와 DI 기반 모킹([DI 오버라이드](./di-overrides.md))을 다룹니다. 이 페이지에서는 모듈별로 실제 백엔드 없이 테스트 대상 코드를 실행할 수 있는 최소한의 목(mock) 구성 방법을 설명합니다.

기본 원칙은 동일합니다. 단위 테스트는 목 의존성을 전달해 클래스를 직접 인스턴스화하고, 통합 테스트는 테스트 모듈, `app.register(token, def, { override: true })`, 또는 `createTestModule`을 통해 무거운 인프라를 대체한 상태로 실제 `Application`을 부팅합니다([DI 오버라이드](./di-overrides.md) 참고 — `Application.create({ providers })`는 `{ override: true }` 없이 루트 프로바이더를 추가하므로, 모듈에서 이미 등록한 토큰에 대해 `DuplicateRegistrationError`를 발생시킵니다).

## 내장 모듈 {#built-in-modules}

### ConfigModule {#configmodule}

대부분의 테스트에서는 설정 값만 있으면 충분합니다. 실제 로더를 건너뛰고 값을 직접 제공하세요.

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

실제 `ConfigModule`을 사용하는 통합 테스트에서는 `'object'` 소스를 사용하세요.

```typescript
ConfigModule.forRoot({
  sources: [{ type: 'object', data: { database: { url: 'postgres://test' } } }],
})
```

### LoggerModule {#loggermodule}

프레임워크는 바로 이러한 경우를 위해 `createNullLogger()`를 제공합니다.

```typescript
import { createNullLogger } from '@omnitron-dev/titan/module/logger';

const logger = createNullLogger();   // discards everything
```

로그 호출 여부를 검증하는 테스트에서는 스파이(spy) 로거를 사용하세요.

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

## 공식 모듈 {#official-modules}

### titan-auth {#titan-auth}

실제 서명 과정을 우회하려면 `JWTService`를 모킹하세요.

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

:::caution{title="서로 다른 세 가지 인증 컨텍스트가 이 이름들을 공유합니다"}

위 페이크(fake) 객체는 `@omnitron-dev/titan-auth`의 `IAuthContext` 타입을 기준으로 작성되었습니다: `{ userId, role, tenantId, isServiceRole, claims }`이며 모두 필수 필드입니다. 이름이 같거나 비슷한 다른 두 타입이 존재하며 서로 호환되지 않습니다.

| 타입 | 위치 | 구조 |
| ---- | ----- | ----- |
| `IAuthContext` | `@omnitron-dev/titan-auth` | `role: string` 및 `tenantId`, `isServiceRole`, `claims` — 모두 필수 |
| `IAuthContext` | titan `netron/interfaces/core-types` | `roles?: string[]`, `permissions?`, `claims?` — 모두 선택 사항 |
| `AuthContext` | titan `netron/auth/types` | `roles: string[]`, `permissions: string[]`, `scopes?`, `token?` |

이 예제의 이전 버전에서는 `{ userId, roles: ['user'] }`로 작성되어 있었습니다. 이는 netron 타입에는 맞지만 실제로 임포트한 타입에는 맞지 않는 형태입니다. 컨텍스트 리터럴의 타입 검사에 실패한다면 타입 캐스팅을 추가하기 전에 세 가지 중 어떤 타입을 참조하고 있는지 먼저 확인하세요. 캐스팅을 사용하면 불일치가 런타임까지 그대로 이어지게 됩니다.
:::

`@RequireAuth` 데코레이터 테스트에서는 목 미들웨어를 제공하세요.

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

캐시에 의존하는 서비스의 경우, `Map` 기반 페이크 객체로 대부분의 사례를 다룰 수 있습니다.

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

데코레이터 기반 캐싱(`@Cacheable`)을 테스트할 때는 모킹보다 인메모리 캐시를 사용한 통합 테스트가 더 깔끔합니다.

```typescript
const app = await Application.create({
  modules: [TitanCacheModule.forRoot({ maxSize: 100, defaultTtl: 60 })],
  providers: [/* your service */],
});
```

### titan-redis {#titan-redis}

단위 테스트에서는 코드가 사용하는 작은 인터페이스만 스텁(stub)으로 대체하세요.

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

Lua 스크립트나 클러스터링 같은 Redis 동작을 검증하는 통합 테스트에서는 `ioredis-mock`을 사용하거나 `pnpm test:up`으로 Docker에서 Redis를 실행하세요.

### titan-lock {#titan-lock}

가장 일반적인 패턴은 `withLock`을 스텁 처리하여 콜백을 바로 실행하거나 건너뛰도록 하는 것입니다.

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

`@WithDistributedLock` 데코레이터 테스트에서는 `__lockService__` 키로 목을 주입하세요.

```typescript
const service = new MyScheduledTasks();
(service as any).__lockService__ = fakeLockUnlocked;
(service as any).loggerModule   = { logger: fakeLogger, child: () => fakeLogger };
await service.myJob();   // runs the body
```

### titan-database {#titan-database}

대부분의 버그는 주변 코드가 아니라 SQL에 존재하므로, 테스트는 일회성 SQLite라도 **실제** 데이터베이스를 대상으로 실행해야 합니다.

```typescript
TitanDatabaseModule.forRoot({
  connection: {
    dialect:    'sqlite',
    connection: ':memory:',
    migrationsPath: './migrations',
  },
})
```

`beforeAll`에서 마이그레이션을 실행하고, 테스트 간에는 새 DB 파일을 사용하거나 `TRUNCATE` 방식으로 초기화하세요.

리포지토리에 의존하는 서비스를 단위 테스트할 때는 리포지토리를 직접 모킹하세요.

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

`EventsService`는 테스트에서 새로운 인프로세스 인스턴스로 문제없이 동작하므로 목이 필요하지 않습니다.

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

결정적(deterministic) 검증을 위해서는 `events.waitFor(name, timeout)`을 사용하세요.

```typescript
const promise = events.waitFor('user.created', 1000);
await service.create({ /* … */ });
const payload = await promise;
expect(payload.id).toBeDefined();
```

### titan-health {#titan-health}

제어 가능한 상태를 반환하는 목 인디케이터(indicator)를 등록하세요.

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

테스트에서는 보통 아무 동작도 하지 않는(no-op) 메트릭 서비스로 충분합니다.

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

메트릭 호출을 검증해야 하는 테스트에서는 다음과 같이 구성하세요.

```typescript
expect(fakeMetrics.recordTyped).toHaveBeenCalledWith(
  'counter', 'users.created.total', { source: 'web' }, 1,
);
```

### titan-notifications {#titan-notifications}

모듈에서 이미 내보내는 목 채널을 사용하세요.

```typescript
import { MockEmailChannel, MockSMSChannel, MockPushChannel }
  from '@omnitron-dev/titan-notifications';

NotificationsModule.forRoot({
  channels: [new MockEmailChannel(), new MockSMSChannel(), new MockPushChannel()],
  enableInApp: false,
})
```

목 채널은 모든 전송 내역을 기록하므로 테스트에서 검증할 수 있습니다.

```typescript
const emailMock = new MockEmailChannel();
await notify.send({ userId, email }, { template: 'welcome', data: { name } });
expect(emailMock.deliveries).toHaveLength(1);
expect(emailMock.deliveries[0].to).toBe('ada@example.com');
```

### titan-pm {#titan-pm}

`testing.useMockSpawner: true`를 설정하면 실제 스포너(spawner)를 동일한 프로세스 내에서 워커 클래스를 실행하는 목으로 교체합니다.

```typescript
ProcessManagerModule.forRoot({
  isolation: 'worker',
  testing:   { useMockSpawner: true },
})
```

목 스포너는 `@Process` 데코레이터가 적용된 클래스를 인프로세스로 실행하므로, 테스트에서 워커 스레드 생성 비용을 들이지 않아도 됩니다.

### titan-ratelimit {#titan-ratelimit}

단위 테스트에서는 `consume` / `enforce`를 스텁 처리하세요.

```typescript
const fakeRate = {
  consume: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: Date.now() + 60_000 })),
  enforce: vi.fn(),
  getStatus: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: 0 })),
  reset:   vi.fn(),
};
```

실제 속도 제한을 검증하는 통합 테스트에서는 대기 시간을 줄이기 위해 `storageType: 'memory'`와 짧은 윈도우 옵션을 사용하세요.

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

단위 테스트에서는 서비스를 스텁 처리하세요.

```typescript
const fakeDiscovery = {
  registerNode:        vi.fn(async () => {}),
  deregisterNode:      vi.fn(async () => {}),
  getActiveNodes:      vi.fn(async () => [{ nodeId: 'test-node', address: 'http://localhost' }]),
  findNodesByService:  vi.fn(async () => []),
  isNodeActive:        vi.fn(async () => true),
};
```

통합 테스트에서는 일회성 Redis(Docker Compose 또는 `ioredis-mock`)를 연결하세요.

### titan-scheduler {#titan-scheduler}

스케줄러는 자동 시작 없이 작업만 등록할 수 있도록 작업별 `disabled: true` 옵션을 지원합니다.

```typescript
@Cron(CronExpression.EVERY_HOUR, { disabled: true })
async myJob() { /* … */ }
```

테스트에서는 등록된 작업을 수동으로 호출하세요.

```typescript
const job = scheduler.getJob('TaskService.myJob');
await job!.handler();   // invoke without waiting for cron
```

또는 기반 메서드를 직접 호출해도 됩니다. 데코레이터는 직접 호출을 막지 않습니다.

### titan-telemetry-relay {#titan-telemetry-relay}

검증을 위해 인메모리 `TelemetryAggregator`와 함께 `'aggregator'` 모드를 사용하세요.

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

## 일반 패턴 {#generic-patterns}

### 테스트마다 새 목 사용, 공유 금지 {#one-mock-per-test-not-shared}

여러 테스트 간에 공유되는 `FakeCache`는 서로의 데이터를 참조하게 됩니다. `beforeEach`를 사용해 각 테스트마다 새로운 페이크 인스턴스를 생성하세요.

### `processHandlers: false` 및 `disableGracefulShutdown: true` {#disablegracefulshutdown-true}

통합 테스트에서는 여러 `Application` 인스턴스를 부팅합니다. 테스트 앱이 프로세스 전역 `SIGTERM`/`SIGINT`/`SIGHUP` 및 치명적 오류 핸들러를 바인딩해 서로 충돌하지 않도록 `processHandlers: false`를 설정하고, 필요에 따라 Titan의 기본 종료 작업 등록을 건너뛰도록 `disableGracefulShutdown: true`를 설정하세요.

```typescript
const app = await Application.create({
  modules:                 [/* … */],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

### 크로스 런타임 테스트 {#cross-runtime-testing}

`@omnitron-dev/testing`은 크로스 런타임(Node / Bun / Deno) 테스트를 지원합니다. 모듈이 세 런타임 모두에서 동작해야 한다면 이 패키지의 테스트 하네스를 통해 각 런타임에서 동일한 테스트 파일을 실행하세요.

## 안티패턴 {#anti-patterns}

- **모든 것을 모킹하기.** 모든 의존성이 모킹된 테스트는 코드가 아니라 테스트 자체를 테스트하는 셈입니다. 느리거나 외부에 있거나 불안정한 대상만 모킹하고, 나머지는 실제 인스턴스를 사용하세요.
- **테스트 간 페이크 상태 공유.** `beforeEach`를 사용해 초기화하세요.
- **단위 테스트마다 실제 Redis / Postgres 띄우기.** 테스트 스위트당 한 번(`beforeAll`)만 실행하고 테스트 사이에는 상태만 초기화하세요.
- **프레임워크 자체를 테스트하기.** "`@Inject`가 동작하는가?"는 프레임워크가 보장해야 할 영역입니다. 프레임워크를 통해 동작하는 여러분의 코드 동작을 테스트하세요.

## 참고 항목 {#see-also}

- [테스트 / 개요](./overview.md) — 테스트 피라미드
- [테스트 / DI 오버라이드](./di-overrides.md) — 프로바이더 대체
- [테스트 / 통합 테스트](./integration.md) — 선택적 페이크를 적용한 실제 `Application`
