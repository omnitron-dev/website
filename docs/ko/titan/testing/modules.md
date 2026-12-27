---
sidebar_position: 4
id: "ko/titan/testing/modules"
slug: "/ko/docs/titan/testing/modules"
title: "모듈 테스트"
description: "단위 테스트와 통합 테스트에서 각 에코시스템 모듈을 모킹하는 방법을 안내합니다."
locale: "ko"
canonicalId: "titan/testing/modules"
canonicalSha256: "e79be9c2d6a74279"
---

# 모듈 테스트 {#testing-modules}

프레임워크 수준의 문서에서는 테스트 피라미드([개요](./overview.md))와
DI 기반 모킹([DI 오버라이드](./di-overrides.md))을 다룹니다. 이 문서에서는
모듈별로 살펴봅니다. 즉, 실제 백엔드 없이도 테스트 대상 코드가 실행될 수 있게
하는 가장 작은 단위의 모크를 다룹니다.

기본 원칙은 동일합니다. 단위 테스트에서는 모크 의존성으로 클래스를
인스턴스화하고, 통합 테스트에서는 `Application.create`의 `providers:` 튜플
배열을 통해 무거운 인프라를 오버라이드한 실제 `Application`을 부팅합니다
([DI 오버라이드](./di-overrides.md) 참고 — `overrides:` 옵션은 없습니다).

## 내장 모듈 {#built-in-modules}

### ConfigModule {#configmodule}

대부분의 테스트는 단순히 설정값만 필요합니다. 실제 로더는 건너뛰고 값을
직접 제공하세요.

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

실제 `ConfigModule`을 사용하는 통합 테스트에서는 `'object'` 소스를
사용하세요.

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

로그 호출을 검증하는 테스트에서는 스파이 로거를 사용하세요.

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

실제 서명을 우회하려면 `JWTService`를 모킹하세요.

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

:::caution{title="서로 다른 세 가지 인증 컨텍스트가 이 이름을 공유합니다"}

위의 페이크 객체는 `@omnitron-dev/titan-auth`의 `IAuthContext` 타입인
`{ userId, role, tenantId, isServiceRole, claims }`에 맞추어 작성되었으며,
이 필드들은 모두 필수입니다. 동일한 이름을 가진 다른 두 가지 타입이 존재하며
서로 호환되지 않습니다.

| 타입 | 위치 | 형태 |
| ---- | ----- | ----- |
| `IAuthContext` | `@omnitron-dev/titan-auth` | `role: string`과 `tenantId`, `isServiceRole`, `claims` — 모두 필수 |
| `IAuthContext` | titan `netron/interfaces/core-types` | `roles?: string[]`, `permissions?`, `claims?` — 모두 선택 사항 |
| `AuthContext` | titan `netron/auth/types` | `roles: string[]`, `permissions: string[]`, `scopes?`, `token?` |

이 예제의 이전 버전에서는 `{ userId, roles: ['user'] }`로 작성되어
있었는데, 이는 netron 형태에는 맞지만 실제로 임포트한 타입에는 맞지 않는
잘못된 예시였습니다. 컨텍스트 리터럴의 타입 체크가 통과하지 않는다면 타입
캐스트를 추가하기 전에 세 가지 중 어느 타입을 사용하고 있는지 먼저 확인하세요.
성급한 캐스트는 타입 불일치를 런타임까지 끌고 가게 됩니다.
:::

`@RequireAuth` 데코레이터 테스트에는 모크 미들웨어를 제공하세요.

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

캐시에 의존하는 서비스의 경우 `Map` 기반 페이크로 대부분의 경우를 커버할 수
있습니다.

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

데코레이터 기반 캐싱(`@Cacheable`)을 테스트할 때는 모킹하는 것보다 인메모리
캐시로 통합 테스트를 작성하는 편이 더 깔끔합니다.

```typescript
const app = await Application.create({
  modules: [TitanCacheModule.forRoot({ maxSize: 100, defaultTtl: 60 })],
  providers: [/* your service */],
});
```

### titan-redis {#titan-redis}

단위 테스트에서는 코드가 사용하는 작은 인터페이스만 스텁으로 대체하세요.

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

Redis 시맨틱(Lua, 클러스터링)을 검증하는 통합 테스트에서는 `ioredis-mock`을
사용하거나 `pnpm test:up`을 통해 Docker에서 Redis를 실행하세요.

### titan-lock {#titan-lock}

가장 일반적인 패턴은 `withLock`을 스텁 처리하여 콜백을 실행하거나
건너뛰도록 하는 것입니다.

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

`@WithDistributedLock` 데코레이터 테스트에서는 `__lockService__` 아래에
모크를 주입하세요.

```typescript
const service = new MyScheduledTasks();
(service as any).__lockService__ = fakeLockUnlocked;
(service as any).loggerModule   = { getLogger: () => fakeLogger };
await service.myJob();   // runs the body
```

### titan-database {#titan-database}

대부분의 버그는 주변 코드가 아니라 SQL에 존재하므로, 테스트는 일시적인 SQLite라
하더라도 **실제** 데이터베이스를 대상으로 실행해야 합니다.

```typescript
TitanDatabaseModule.forRoot({
  connection: {
    dialect:    'sqlite',
    connection: ':memory:',
    migrationsPath: './migrations',
  },
})
```

`beforeAll`에서 마이그레이션을 실행하고, 테스트 사이에는 새 DB 파일이나
`TRUNCATE` 방식의 정리로 상태를 초기화하세요.

리포지토리에 의존하는 서비스를 단위 테스트할 때는 리포지토리를 직접
모킹하세요.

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

`EventsService`는 테스트에서 새로운 인프로세스 인스턴스로도 문제없이 동작하므로
모크가 필요하지 않습니다.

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

결정적인 어서션을 위해서는 `events.waitFor(name, timeout)`을 사용하세요.

```typescript
const promise = events.waitFor('user.created', 1000);
await service.create({ /* … */ });
const payload = await promise;
expect(payload.id).toBeDefined();
```

### titan-health {#titan-health}

제어 가능한 상태를 반환하는 모크 인디케이터를 등록하세요.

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

메트릭 호출을 검증하는 테스트에서는 다음과 같이 작성하세요.

```typescript
expect(fakeMetrics.recordTyped).toHaveBeenCalledWith(
  'counter', 'users.created.total', { source: 'web' }, 1,
);
```

### titan-notifications {#titan-notifications}

모듈에서 이미 내보내는 모크 채널을 사용하세요.

```typescript
import { MockEmailChannel, MockSMSChannel, MockPushChannel }
  from '@omnitron-dev/titan-notifications';

NotificationsModule.forRoot({
  channels: [new MockEmailChannel(), new MockSMSChannel(), new MockPushChannel()],
  enableInApp: false,
})
```

모크 채널은 모든 전송 내역을 기록하므로 테스트에서 검증할 수 있습니다.

```typescript
const emailMock = new MockEmailChannel();
await notify.send({ userId, email }, { template: 'welcome', data: { name } });
expect(emailMock.deliveries).toHaveLength(1);
expect(emailMock.deliveries[0].to).toBe('ada@example.com');
```

### titan-pm {#titan-pm}

`testing.useMockSpawner: true`를 설정하면 실제 스포너를 동일한 프로세스에서
워커 클래스를 실행하는 모크로 교체합니다.

```typescript
ProcessManagerModule.forRoot({
  isolation: 'worker',
  testing:   { useMockSpawner: true },
})
```

모크 스포너는 `@Process` 데코레이터가 적용된 클래스를 인프로세스로 실행하므로
테스트에서 워커 스레드 비용을 지불하지 않아도 됩니다.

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

실제 속도 제한을 적용하는 통합 테스트에서는 대기 시간을 피하기 위해
`storageType: 'memory'`와 짧은 윈도우 옵션을 사용하세요.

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

통합 테스트에서는 일시적인 Redis(Docker compose 또는 `ioredis-mock`)를
가리키도록 설정하세요.

### titan-scheduler {#titan-scheduler}

스케줄러는 자동 시작 없이 등록만 수행할 수 있도록 작업별 `disabled: true`
옵션을 지원합니다.

```typescript
@Cron(CronExpression.EVERY_HOUR, { disabled: true })
async myJob() { /* … */ }
```

테스트에서는 등록된 작업을 수동으로 호출하세요.

```typescript
const job = scheduler.getJob('TaskService.myJob');
await job!.handler();   // invoke without waiting for cron
```

또는 기본 메서드를 직접 호출해도 됩니다. 데코레이터는 직접 호출을 막지
않습니다.

### titan-telemetry-relay {#titan-telemetry-relay}

어서션을 위해서는 인메모리 `TelemetryAggregator`와 함께 `'aggregator'` 모드를
사용하세요.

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

### 테스트마다 공유하지 않는 개별 모크 사용 {#one-mock-per-test-not-shared}

여러 테스트 간에 공유된 `FakeCache`는 서로의 데이터를 보게 됩니다.
`beforeEach`를 사용하여 각 테스트마다 새로운 페이크 인스턴스를 제공하세요.

### `disableGracefulShutdown: true` {#disablegracefulshutdown-true}

통합 테스트는 많은 `Application` 인스턴스를 부팅합니다. 이 플래그가 없으면
모든 테스트가 SIGTERM 핸들러를 설치하여 서로 덮어쓰게 됩니다.

```typescript
const app = await Application.create({
  modules: [/* … */],
  disableGracefulShutdown: true,
});
```

### 크로스 런타임 테스트 {#cross-runtime-testing}

`@omnitron-dev/testing`은 크로스 런타임 환경(Node / Bun / Deno)을
지원합니다. 모듈이 세 가지 런타임 모두에 배포되어야 한다면 이 패키지의
하네스를 통해 각 런타임에서 동일한 테스트 파일을 실행하세요.

## 안티패턴 {#anti-patterns}

- **모든 것을 모킹하기.** 모든 의존성을 모킹한 테스트는 코드가 아니라
  테스트 자체를 테스트할 뿐입니다. 느리거나 외부에 있거나 불안정한 요소만
  모킹하고, 나머지는 실제 인스턴스를 사용하세요.
- **테스트 간 페이크 상태 공유.** `beforeEach`를 사용하여 초기화하세요.
- **단위 테스트마다 실제 Redis / Postgres 구동.** 테스트 스위트당 한 번만
  (`beforeAll`) 실행하고, 테스트 사이에는 상태만 초기화하세요.
- **프레임워크 자체를 테스트하기.** "`@Inject`가 동작하는가?"는
  프레임워크의 책임입니다. 이를 통해 여러분의 코드 동작을 테스트하세요.

## 참고 자료 {#see-also}

- [테스트 / 개요](./overview.md) — 테스트 피라미드
- [테스트 / DI 오버라이드](./di-overrides.md) — 프로바이더 교체
- [테스트 / 통합 테스트](./integration.md) — 선택적 페이크를 사용한 실제 `Application`
