---
sidebar_position: 3
id: "ko/testing/integration"
slug: "/ko/docs/testing/integration"
title: "통합 테스트 패턴"
description: "실제 Application과 페이크 경계 — 확장 가능한 레시피 모음입니다."
locale: "ko"
canonicalId: "testing/integration"
canonicalSha256: "9e09319977dc1322"
---

# 통합 테스트 패턴 {#integration-patterns}

통합 계층은 버그의 약 70%가 숨어 있는 곳입니다. 모듈은 실제 DI로 함께 연결되지만 외부 서비스(DB, 메일러, 결제 제공업체, S3)는 페이크(fake)로 대체됩니다. 이 계층은 신호 대 잡음비가 가장 높습니다.

## 기본 패턴 {#the-base-pattern}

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

구성 요소:

- **`createTestModule`** 은 `mod.getContainer()`를 통해 컨테이너 수준 테스트를 수행할 수 있도록 모듈, 프로바이더 오버라이드, 모의 객체로부터 DI 컨테이너를 조립합니다. 테스트에 전체 `Application` 수명 주기(`start()` / `stop()`, 모듈 훅, Netron 리스너)가 필요한 경우 `Application.create({ modules, providers, disableGracefulShutdown: true })`로 직접 빌드하세요([`TestModule.createApplication()` 주의 사항](./testing-package.md#createtestmoduleoptions--testmodule) 참고).
- **`providers`** 는 `[token, definition]` 쌍을 받아 외부 경계 서비스를 페이크로 대체합니다. `mocks`는 클래스 대신 모의 객체가 필요할 때 `{ token, mock, spy? }` 항목을 받습니다.
- **`getContainer().resolve(...)`** 는 페이크를 포함해 무엇이든 꺼내어 테스트에서 무엇이 호출되었는지 검사할 수 있게 해 줍니다.
- **`cleanup()`** 은 컨테이너와 그 안에서 시작된 모든 리소스를 정리합니다.

트랜잭션 격리는 이 API의 일부가 아닙니다. 모듈이 해석(resolve)하는 연결을 중심으로 직접 `beforeEach`/`afterEach`에서 구성하거나, 각 워커에 별도의 데이터베이스를 할당하세요(아래 내용 참고).

## 페이크 패턴 {#fake-patterns}

### 페이크 메일러 {#fake-mailer}

```typescript
class FakeMailer implements IMailer {
  public sent: SentMessage[] = [];

  async send(msg: SentMessage) {
    this.sent.push(msg);
  }
}
```

호출 내역을 기록할 뿐입니다. 동작 후 `sent`를 단언(assert)하세요.

### 페이크 클록 {#fake-clock}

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

백오프, TTL, 크론, 디바운스 등 **시간에 의존하는 모든 동작**에는 페이크 타이머를 사용하세요. 실제 클록은 테스트를 느리고 불안정하게 만듭니다.

### 스텁된 외부 HTTP {#stubbed-external-http}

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

[`msw`](https://mswjs.io/)는 앱 코드를 변경하지 않고 네트워크 계층에서 요청을 가로챕니다.

## 데이터베이스 격리 및 정리 {#transaction-rollback-in-detail}

테스트 스위트에 반복 가능한 스키마 정리, 시딩(seeding) 또는 스위트별 격리 스키마가 필요한 경우 `@omnitron-dev/testing/titan`의 `DatabaseTestingModule.forTest(...)`와 `DatabaseTestingService`를 사용하세요:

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

테스트 훅에서 `await dbTesting.beforeEach()`와 `await dbTesting.afterEach()`를 호출하여 테스트 사이에 테이블을 정리하고 선택적으로 다시 시딩하며, 티어다운(teardown)에서는 `await dbTesting.afterAll()`을 호출하세요. 테스트가 자체 PostgreSQL 쿼리를 트랜잭션 내부로 감싸는 경우, `dbTesting.createSavepoint('sp1')`과 `dbTesting.rollbackToSavepoint('sp1')`을 사용하면 전체 데이터베이스를 비우지 않고도 중첩된 변경 사항을 롤백할 수 있습니다. `assertDatabaseHas`, `assertDatabaseMissing`, `assertDatabaseCount`는 `Promise<boolean>`을 반환하며 자체적으로 예외를 던지지 않으므로 항상 `expect(await dbTesting.assertDatabaseHas(...)).toBe(true)`로 감싸서 사용하세요.

**주의 사항**: 트랜잭션 범위 격리는 해당 동일 연결에서 실행된 쿼리만 포괄합니다. 여러 연결에 걸친 테스트에서는 트랜잭션 간에 커밋되지 않은 쓰기를 볼 수 없습니다. 이러한 테스트는 E2E로 옮기거나 `Promise<{ module, service?, cleanup }>`를 반환하는 `DatabaseTestingModule.createIsolatedModule()`을 `await`하세요.

## 수명 주기 테스트 {#lifecycle-test}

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

수명 주기 순서, 훅 실행 및 정리(cleanup) 해제를 단언합니다.

## 데이터베이스 통합 {#database-integration}

### 인메모리 SQLite {#in-memory-sqlite}

의존성 없이 빠른 인메모리 SQLite를 원할 때는 `@omnitron-dev/testing/titan`의 `createTestDatabase` 또는 `withTestDatabase`에 `forceSqlite: true`를 전달하여 사용하세요:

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

사용 시점:
- 테스트가 읽기 위주이고 Postgres 전용 기능을 사용하지 않는 경우.
- 사실성보다 속도가 중요한 경우.

`forceSqlite: true`가 없으면 `createTestDatabase({ dialect: 'postgres' })`는 Docker를 사용할 수 있을 때 자동으로 Docker 컨테이너를 시작하고, 그렇지 않으면 인메모리 SQLite로 폴백합니다(폴백 대신 실패하게 하려면 `requireDocker: true`를 전달하세요).

### 실제 Postgres {#real-postgres}

RLS, 트리거, 어드바이저리 락(advisory locks) 또는 `jsonb` 쿼리가 중요하거나 스키마가 Postgres 전용인 경우에는 실제 Postgres를 사용하세요. 공유 테스트 스택은 환경 헬퍼를 통해 연결할 수 있습니다:

```typescript
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

mod = createTestModule({
  modules: [new AppModule()],
  providers: [[DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }]],
});
```

### Docker 기반 테스트 DB {#docker-managed-test-db}

스위트에 공유 스택 대신 자체 인스턴스가 필요한 경우:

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

`port: 'auto'`는 OS에 사용 가능한 포트를 요청하며, 여러 스위트를 병렬로 실행할 수 있게 해 줍니다. 고정 포트를 사용하면 서로 충돌하며, 실패 시 테스트가 선택하지 않은 포트 번호가 오류에 표시됩니다.

## Netron 통합 테스트 {#netron-integration-tests}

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

이 테스트는 실제 와이어 포맷, 실제 직렬화, 실제 인증, 실제 미들웨어를 모두 거치는 가장 가치 있는 통합 테스트입니다. 모의 RPC 테스트에서 놓치기 쉬운 방대한 버그 유형을 잡아냅니다.

## 이벤트 기반 단언 {#event-driven-assertions}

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

`waitForEvents`는 요청한 순서대로 이벤트 이름당 하나의 페이로드와 함께 resolve됩니다. 경쟁 상태(race)가 발생하지 않도록 동작을 트리거하기 **전에** 대기를 설정하세요. 첫 번째 이벤트를 기다리는 대신 발행된 모든 이벤트를 검사하고 싶을 때는 `createEventSpy(bus, 'user.created')`를 대안으로 사용할 수 있습니다.

## 커스텀 라우트 {#custom-routes}

RPC와 함께 제공되는 커스텀 라우트에는 별도의 테스트가 필요합니다:

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron.transportServers.get('http')!.port!;

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

일반 `fetch`로 라우트를 호출한 뒤 상태 코드, 헤더, 본문을 단언하세요.

## 속도 예산 {#speed-budget}

통합 테스트 스위트를 빠르게 유지하기 위한 기준입니다:

| 단계 | 테스트당 예산 |
| ---- | ------------- |
| 기본 모듈 | <50 ms |
| 인메모리 DB 포함 | <100 ms |
| Postgres 롤백 포함 | <200 ms |
| 실제 HTTP 왕복 포함 | <500 ms |
| Docker 부트스트랩 포함 | 공통 스위트에서 제외 |

이 기준을 초과한다면 하나의 테스트에서 너무 많은 것을 검증하고 있을 가능성이 높습니다. 테스트를 분리하거나 E2E로 옮기세요.

## CI 고려 사항 {#ci-considerations}

- **병렬성**: Vitest는 파일 단위로 포크(fork)합니다. 같은 파일 내의 테스트는 프로세스를 공유하지만, 다른 파일의 테스트는 공유하지 않습니다. 파일 수준의 상태는 최소화하세요.
- **DB 연결**: 테스트 설정에서 풀 크기를 제한하세요. 많은 병렬 워커와 큰 풀이 결합되면 연결 고갈이 발생합니다.
- **컨테이너 재사용**: CI에서는 실행 간에 Docker 컨테이너를 재사용하는 것이 좋습니다(알려진 이름으로 표시하고 자동 중지 비활성화).
- **스냅샷 업데이트**: 명시적인 `pnpm test --update` 뒤에만 실행되도록 제한하고, CI에서는 절대 자동으로 업데이트하지 마세요.

## 모범 사례 {#best-practices}

- **하나의 테스트, 하나의 동작.** 실패하는 테스트는 단일 변경 사항을 가리켜야 합니다.
- **통합 테스트에서는 스텁이 아닌 실제 DI를 사용하세요.** DI 스텁은 와이어링 버그를 가립니다.
- **모의 훅이 아닌 실제 Application 수명 주기를 사용하세요.**
- **경계 지점에서만 오버라이드하세요**: 메일러, 결제 제공업체, 서드파티 API. 내부 서비스는 오버라이드하지 마세요.
- **sleep 대신 클록을 페이크로 대체하세요.**

## 안티패턴 {#anti-patterns}

- **로그 출력에 대한 단언.** 로그는 바뀝니다. 관찰 가능한 상태에 대해 단언하세요.
- **비공개 상태에 대한 단언.** 공개 API를 사용해 내부를 확인하세요.
- **테스트 순서 결합.** 각 테스트는 독립적으로 동작해야 합니다.
- **적절한 초기화 없이 테스트 간 앱 공유.** 테스트 간 상태 누수는 찾기 매우 까다롭습니다.
- **비결정적 출력에 대한 스냅샷 테스트.** 타임스탬프, ID, 해시 등은 제외하거나 정제하세요.

## 참고 자료 {#see-also}

- [테스팅 개요](./index.md)
- [테스팅 패키지](./testing-package.md) — `createTestModule` 및 데이터베이스 테스팅 API
- [React 컴포넌트 테스팅](./react.md)
- [크로스 런타임 테스팅](./cross-runtime.md)
- [Titan / 테스팅 / DI 오버라이드](../titan/testing/di-overrides.md)
