---
sidebar_position: 3
id: "ko/testing/integration"
slug: "/ko/docs/testing/integration"
title: "통합 테스트 패턴"
description: "실제 Application과 페이크 경계 — 확장 가능한 레시피를 소개합니다."
locale: "ko"
canonicalId: "testing/integration"
canonicalSha256: "b2a564f1cbd886b0"
---

# 통합 테스트 패턴 {#integration-patterns}

통합 계층은 전체 버그의 약 70%가 숨어 있는 곳입니다. 모듈은 실제 DI로 연결되지만, 외부 서비스(DB, 메일러, 결제 제공자, S3)는 페이크(fake)로 대체합니다. 신호 대 잡음비(signal-to-noise)가 가장 높은 계층입니다.

## 기본 패턴 {#the-base-pattern}

```typescript
import { describe, beforeEach, afterEach, it, expect } from 'vitest';
import { Application } from '@omnitron-dev/titan';
import { AppModule } from '../src/app.module.js';

describe('user invite flow', () => {
  let app: Application;

  beforeEach(async () => {
    app = new Application({
      processHandlers: false,
      disableGracefulShutdown: true,
    });
    await app.registerModule(AppModule);
    app.register(MAILER_TOKEN, { useClass: FakeMailer }, { override: true });
    app.register(PAYMENT_PROVIDER, { useClass: FakeProvider }, { override: true });
    await app.start();
  });

  afterEach(async () => {
    await app.stop();
  });

  it('happy path', async () => {
    const users = app.resolve(UsersService);
    const mailer = app.resolve(MAILER_TOKEN) as FakeMailer;

    await users.invite({ email: 'a@b.c' });

    expect(mailer.sent).toMatchObject([{ to: 'a@b.c', template: 'invite' }]);
  });
});
```

구성 요소:

- **`registerModule`과 `app.register(..., { override: true })`를 함께 사용하는 `Application`**:
  `@Module` 데코레이터가 적용된 클래스와 `DynamicModule` 팩토리(`forRoot`, `forTest`)를 전체 DI 및 라이프사이클 훅과 함께 연결합니다. `@omnitron-dev/testing/titan`의 `createTestModule`은 일반 Nexus `IModule` 객체(예: `createModule({ name, providers, imports })`)와 컨테이너 전용 프로바이더 오버라이드에만 사용하세요. `createTestModule`은 `Container.loadModule`을 직접 호출하므로 `@Module` 데코레이터 메타데이터나 `.name` 속성이 없는 `DynamicModule` 디스크립터를 읽지 않습니다([`createTestModule` 주의 사항](./testing-package.md#createtestmoduleoptions--testmodule) 참조).
- **`app.register(token, definition, { override: true })`**:
  `app.start()` 호출 전에 외부 경계 서비스를 교체합니다. (`Application.create({ modules, providers })`에 `providers`를 전달하면 `{ override: true }` 없이 추가 루트 프로바이더가 등록되므로, 모듈이 이미 해당 토큰을 등록한 경우 `DuplicateRegistrationError`가 발생합니다.)
- **`app.resolve(...)`**:
  페이크를 포함한 모든 프로바이더를 꺼내어 테스트에서 무엇이 호출되었는지 검사할 수 있게 해 줍니다.
- **`app.stop()`**:
  컨테이너를 정리(dispose)하고 종료(teardown) 훅을 깔끔하게 실행합니다.

트랜잭션 격리는 이 API에 포함되어 있지 않습니다. 모듈이 리졸브(resolve)하는 커넥션 주변의 `beforeEach`/`afterEach`에서 직접 구성하거나, 각 워커에 자체 데이터베이스를 부여하세요(아래 참조).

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

호출 내역만 기록합니다. 작업이 끝난 뒤 `sent`를 기준으로 어서션(assert)합니다.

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

백오프(backoff), TTL, cron, 디바운스(debounce) 등 **시간에 의존하는 모든 동작**에는 페이크 타이머를 사용하세요. 실제 클록을 사용하면 테스트가 느려지고 불안정(flaky)해집니다.

### 스텁 처리된 외부 HTTP {#stubbed-external-http}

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

[`msw`](https://mswjs.io/)는 애플리케이션 코드를 변경하지 않고 네트워크 계층에서 요청을 가로챕니다.

## 데이터베이스 격리 및 정리 {#transaction-rollback-in-detail}

스위트에서 반복 가능한 스키마 정리, 시딩(seeding) 또는 스위트별 격리 스키마가 필요할 때는 `@omnitron-dev/testing/titan`의 `DatabaseTestingModule.forTest(...)`와 `DatabaseTestingService`를 사용하세요.

```typescript
import { Application } from '@omnitron-dev/titan';
import {
  DatabaseTestingModule,
  DATABASE_TESTING_SERVICE,
  type DatabaseTestingService,
} from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

// Load DynamicModules (`forTest` / `forRoot`) and `@Module` classes through
// `Application.create(...)`, not `createTestModule(...)`.
const app = await Application.create({
  modules: [
    DatabaseTestingModule.forTest({
      connection: { dialect: 'postgres', connection: process.env.TEST_POSTGRES_URL! },
      autoClean: true,
      preserveTables: ['migrations'],
    }),
    AppModule,
  ],
  processHandlers: false,
  disableGracefulShutdown: true,
});

// DATABASE_TESTING_SERVICE is registered with an async factory — resolve with resolveAsync()
// (synchronous `resolve()` throws AsyncResolutionError).
const dbTesting = await app.container.resolveAsync(DATABASE_TESTING_SERVICE) as DatabaseTestingService;
await dbTesting.initialize();
```

테스트 훅에서 `await dbTesting.beforeEach()`와 `await dbTesting.afterEach()`를 호출하여 테스트 간에 테이블을 정리하고 필요에 따라 다시 시딩하며, 종료 시 `await dbTesting.afterAll()`을 호출하세요. 전체 데이터베이스를 잘라내지(truncate) 않고 트랜잭션 단위로 격리하려면 테스트 본문을 `dbTesting.runInTransaction(async (trx) => ...)` 또는 `dbTesting.runWithSavepoints(async (trx) => ...)`로 감싸세요(`v0.4.48`에서는 `currentTransaction`이 설정되어 있지 않아 `createSavepoint`와 `rollbackToSavepoint`가 항상 예외를 발생시킨다는 점에 유의하세요). `assertDatabaseHas`, `assertDatabaseMissing`, `assertDatabaseCount`는 `Promise<boolean>`을 반환하며 자체적으로 예외를 던지지 않으므로, 항상 `expect(await dbTesting.assertDatabaseHas(...)).toBe(true)`로 감싸서 사용하세요.

**주의 사항**: 트랜잭션 범위 격리는 동일한 커넥션에서 실행되는 쿼리만 다룹니다. 여러 커넥션에 걸친 테스트에서는 트랜잭션 간 커밋되지 않은 쓰기를 볼 수 없습니다. 이러한 테스트는 E2E로 옮기거나 `Promise<{ module, service?, cleanup }>`를 반환하는 `DatabaseTestingModule.createIsolatedModule()`을 `await`하여 사용하세요.

## 라이프사이클 테스트 {#lifecycle-test}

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

라이프사이클 순서, 훅 실행 여부, 정리(cleanup) 폐기 동작을 검증합니다.

## 데이터베이스 통합 {#database-integration}

### 인메모리 SQLite {#in-memory-sqlite}

외부 의존성 없이 빠른 인메모리 SQLite가 필요할 때는 `@omnitron-dev/testing/titan`의 `createTestDatabase` 또는 `withTestDatabase`를 `forceSqlite: true`와 함께 사용하세요.

```typescript
import { Application } from '@omnitron-dev/titan';
import { withTestDatabase, DatabaseTestingModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

await withTestDatabase({ dialect: 'sqlite', forceSqlite: true }, async (ctx) => {
  const app = await Application.create({
    modules: [
      DatabaseTestingModule.forTest({ connection: ctx.connection, autoClean: true }),
      AppModule,
    ],
    processHandlers: false,
    disableGracefulShutdown: true,
  });
  await app.start();
  try {
    // Run assertions against ctx.connection
  } finally {
    await app.stop();
  }
});
```

다음과 같은 경우에 사용하세요:
- 테스트가 읽기 위주이고 Postgres 전용 기능을 사용하지 않는 경우.
- 현실성보다 속도가 더 중요한 경우.

`forceSqlite: true`가 없으면 `createTestDatabase({ dialect: 'postgres' })`는 Docker를 사용할 수 있을 때 자동으로 Docker 컨테이너를 시작하고, 그렇지 않으면 인메모리 SQLite로 폴백합니다(폴백 대신 실패하도록 하려면 `requireDocker: true`를 전달하세요).

### 실제 Postgres {#real-postgres}

RLS, 트리거, 어드바이저리 락(advisory locks) 또는 jsonb 쿼리가 중요하거나 스키마가 Postgres 전용인 경우 실제 Postgres를 사용하세요. 공유 테스트 스택은 환경(env) 헬퍼를 통해 접근할 수 있습니다.

```typescript
import { Application } from '@omnitron-dev/titan';
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

const app = new Application({
  processHandlers: false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }, { override: true });
await app.start();
```

### Docker로 관리되는 테스트 DB {#docker-managed-test-db}

스위트에서 공유 스택 대신 자체 인스턴스가 필요한 경우:

```typescript
import { Application } from '@omnitron-dev/titan';
import { DatabaseTestManager, type DockerContainer } from '@omnitron-dev/testing/docker';

let postgres: DockerContainer;
let app: Application;

beforeAll(async () => {
  postgres = await DatabaseTestManager.createPostgresContainer({ port: 'auto' });
}, 60_000);

afterAll(async () => {
  await postgres.cleanup();
});

beforeEach(async () => {
  const port = postgres.ports.get(5432);
  // Default createPostgresContainer credentials are testuser / testpass / testdb
  app = new Application({
    processHandlers: false,
    disableGracefulShutdown: true,
  });
  await app.registerModule(AppModule);
  app.register(
    DATABASE_URL_TOKEN,
    { useValue: `postgresql://testuser:testpass@localhost:${port}/testdb` },
    { override: true },
  );
  await app.start();
});
```

`port: 'auto'`는 OS에 사용 가능한 포트를 요청하며, 이를 통해 여러 스위트를 병렬로 실행할 수 있습니다. 고정 포트를 사용하면 스위트끼리 충돌하며, 테스트가 직접 선택하지 않은 포트 번호와 함께 실패 메시지가 출력됩니다.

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
    const port = app.netron!.transportServers.get('http')!.port!;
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

가장 가치가 높은 통합 테스트입니다. 실제 와이어 포맷, 실제 직렬화, 실제 인증, 실제 미들웨어를 모두 거칩니다. 모의(mocked) RPC 테스트가 놓치는 수많은 버그 유형을 잡아냅니다.

## 이벤트 기반 어서션 {#event-driven-assertions}

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

it('fires user.created after invite', async () => {
  const bus = app.resolve(EVENT_BUS_TOKEN);
  const users = app.resolve(UsersService);

  const eventPromise = waitForEvents(bus, ['user.created'], 2_000);
  await users.invite({ email: 'a@b.c' });

  const [user] = await eventPromise;
  expect(user.email).toBe('a@b.c');
});
```

`waitForEvents`는 요청한 순서대로 각 이벤트 이름당 하나의 페이로드를 담아 리졸브합니다. 레이스 컨디션(race condition)이 발생하지 않도록 액션을 트리거하기 **전에** 대기를 설정하세요. 첫 번째 이벤트를 기다리는 대신 발행된 모든 이벤트를 검사하고 싶다면 `createEventSpy(bus, 'user.created')`를 대안으로 사용할 수 있습니다.

## 커스텀 라우트 {#custom-routes}

RPC와 함께 동작하는 커스텀 라우트에는 별도의 테스트가 필요합니다.

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron!.transportServers.get('http')!.port!;

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

일반 `fetch`로 라우트를 호출한 뒤 상태 코드, 헤더, 본문을 검증하세요.

## 속도 예산 {#speed-budget}

통합 스위트를 빠르게 유지하기 위한 기준입니다.

| 단계 | 테스트당 예산 |
| ---- | ------------- |
| 기본 모듈 | 50ms 미만 |
| 인메모리 DB 포함 | 100ms 미만 |
| Postgres 롤백 포함 | 200ms 미만 |
| 실제 HTTP 왕복 포함 | 500ms 미만 |
| Docker 부트스트랩 포함 | 공통 스위트에서 제외 |

이 기준을 크게 초과한다면 하나의 테스트에서 너무 많은 것을 검증하고 있을 가능성이 높습니다. 테스트를 분할하거나 E2E로 옮기세요.

## CI 고려 사항 {#ci-considerations}

- **병렬성**: Vitest는 파일별로 프로세스를 포크(fork)합니다. 같은 파일 내의 테스트는 프로세스를 공유하지만 파일 간에는 공유하지 않습니다. 파일 수준의 상태는 최소화하세요.
- **DB 커넥션**: 테스트 설정에서 풀 크기를 제한하세요. 병렬 워커 수가 많은데 풀 크기까지 크면 커넥션 고갈(exhaustion)이 발생합니다.
- **컨테이너 재사용**: CI에서는 실행 간에 Docker 컨테이너를 재사용하는 것이 좋습니다(알려진 이름으로 지정하고 자동 중지를 끄세요).
- **스냅샷 업데이트**: 명시적인 `pnpm test --update` 실행 뒤에만 허용하고, CI에서는 절대 자동으로 업데이트하지 마세요.

## 모범 사례 {#best-practices}

- **하나의 테스트, 하나의 동작.** 실패한 테스트는 단일 변경 사항을 가리켜야 합니다.
- **통합 테스트에서는 스텁이 아닌 실제 DI를 사용하세요.** DI를 스텁 처리하면 연결(wiring) 버그가 가려집니다.
- **모의 훅이 아닌 실제 `Application` 라이프사이클을 사용하세요.**
- **경계 지점에서만 오버라이드하세요.** 메일러, 결제 제공자, 서드파티 API만 교체하고 내부 서비스는 오버라이드하지 마세요.
- **절대 sleep을 쓰지 말고 클록을 페이크로 대체하세요.**

## 안티패턴 {#anti-patterns}

- **로그 출력에 대한 어서션.** 로그는 바뀔 수 있으므로 관찰 가능한 상태에 대해 어서션하세요.
- **비공개(private) 상태에 대한 어서션.** 공개 API를 사용하여 내부 상태를 확인하세요.
- **테스트 순서 결합.** 모든 테스트는 독립적으로 실행될 수 있어야 합니다.
- **적절한 초기화 없이 테스트 간에 앱 공유.** 테스트 간 상태 누수는 찾기 어려운 버그를 유발합니다.
- **비결정적 출력에 대한 스냅샷 테스트.** 타임스탬프, ID, 해시 등은 제외하거나 정제(sanitise)하세요.

## 함께 보기 {#see-also}

- [테스팅 개요](./index.md)
- [테스팅 패키지](./testing-package.md) — `createTestModule` 및 데이터베이스 테스팅 API
- [React 컴포넌트 테스팅](./react.md)
- [크로스 런타임 테스팅](./cross-runtime.md)
- [Titan / 테스팅 / DI 오버라이드](../titan/testing/di-overrides.md)
