---
sidebar_position: 3
id: "ko/testing/integration"
slug: "/ko/docs/testing/integration"
title: "통합 패턴"
description: "실제 Application과 페이크 경계 — 규모에 맞게 확장되는 통합 테스트 레시피입니다."
locale: "ko"
canonicalId: "testing/integration"
canonicalSha256: "3f61bffeb4e0d74e"
---

# 통합 패턴 {#integration-patterns}

통합 계층은 버그의 약 70%가 숨어 있는 영역입니다. 모듈들은 실제 DI로 함께 연결되지만, 외부 서비스(DB, 메일러, 결제 제공자, S3)는 페이크(fake)로 대체합니다. 이 계층은 신호 대 잡음비(signal-to-noise ratio)가 가장 높은 테스트 계층입니다.

## 기본 패턴 {#the-base-pattern}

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

구성 요소:

- **`createTestModule`**은 모듈, 프로바이더 재정의(override), 목(mock)을 조합하여 컨테이너를 구성합니다. 테스트에서 단순 컨테이너가 아니라 전체 `Application` 생명주기가 필요한 경우 `createApplication()`을 호출합니다.
- **`providers`**는 `[token, definition]` 쌍을 받아 외부 경계 서비스를 페이크로 교체합니다. 클래스가 아닌 목 객체가 필요한 경우 `mocks`에 `{ token, mock, spy? }` 항목을 전달합니다.
- **`getContainer().resolve(...)`**는 페이크를 포함한 모든 항목을 컨테이너에서 꺼내므로, 테스트에서 무엇이 호출되었는지 검사할 수 있습니다.
- **`cleanup()`**은 컨테이너와 컨테이너가 시작한 모든 리소스를 정리(dispose)합니다.

트랜잭션 격리는 이 API의 일부가 아닙니다. 모듈이 resolve하는 커넥션 주위에 직접 `beforeEach`/`afterEach`로 구성하거나, 각 워커에 자체 데이터베이스를 할당하세요(아래 참조).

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

호출 내역만 기록합니다. 동작 수행 후 `sent`를 검증하세요.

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

백오프(backoff), TTL, cron, 디바운스 등 **시간에 의존하는 모든 동작**에는 페이크 타이머를 사용하세요. 실제 클록은 테스트를 느리고 불안정(flaky)하게 만듭니다.

### 외부 HTTP 스텁 {#stubbed-external-http}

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

테스트 스위트에서 반복 가능한 스키마 정리, 시딩(seeding) 또는 스위트별 격리된 스키마가 필요한 경우 `@omnitron-dev/testing/titan`의 `DatabaseTestingModule.forTest(...)`와 `DatabaseTestingService`를 사용하세요:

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
    AppModule,
  ],
});

const dbTesting = mod.getContainer().resolve(DATABASE_TESTING_SERVICE) as DatabaseTestingService;
await dbTesting.initialize();
```

테스트 훅에서 `await dbTesting.beforeEach()`와 `await dbTesting.afterEach()`를 호출하여 테스트 간에 테이블을 정리하고 선택적으로 다시 시딩하며, 정리 단계(teardown)에서 `await dbTesting.afterAll()`을 호출합니다. 테스트가 자체 PostgreSQL 쿼리를 트랜잭션 내부로 감싸는 경우, `dbTesting.createSavepoint('sp1')`과 `dbTesting.rollbackToSavepoint('sp1')`을 사용하면 전체 데이터베이스를 truncate하지 않고 중첩된 변경 사항을 롤백할 수 있으며, `assertDatabaseHas`, `assertDatabaseMissing`, `assertDatabaseCount`로 저장된 행을 직접 검증할 수 있습니다.

**주의 사항**: 트랜잭션 범위 격리는 동일한 커넥션에서 실행된 쿼리에만 적용됩니다. 여러 커넥션에 걸친 테스트에서는 트랜잭션 간 커밋되지 않은 쓰기를 볼 수 없습니다. 이러한 테스트는 E2E로 옮기거나 `DatabaseTestingModule.createIsolatedModule()`을 사용하세요.

## 생명주기 테스트 {#lifecycle-test}

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';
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

  const mod = createTestModule({ modules: [new AModule(), new BModule()] });
  const app = await mod.createApplication();
  await app.start();

  expect(calls).toEqual(['A', 'B']);
  await mod.cleanup();
});
```

생명주기 순서, 훅 실행, 그리고 cleanup 정리를 검증합니다.

## 데이터베이스 통합 {#database-integration}

### 인메모리 SQLite {#in-memory-sqlite}

외부 의존성 없이 빠르고 가벼운 인메모리 SQLite가 필요할 때는 `@omnitron-dev/testing/titan`의 `createTestDatabase` 또는 `withTestDatabase`를 `forceSqlite: true` 옵션과 함께 사용하세요:

```typescript
import { withTestDatabase, DatabaseTestingModule, createTestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

await withTestDatabase({ dialect: 'sqlite', forceSqlite: true }, async (ctx) => {
  const mod = createTestModule({
    modules: [
      DatabaseTestingModule.forTest({ connection: ctx.connection, autoClean: true }),
      AppModule,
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
- 현실성보다 속도가 중요한 경우.

`forceSqlite: true`가 없으면 `createTestDatabase({ dialect: 'postgres' })`는 Docker를 사용할 수 있을 때 자동으로 Docker 컨테이너를 시작하고, 그렇지 않으면 인메모리 SQLite로 폴백합니다(폴백 대신 실패하도록 하려면 `requireDocker: true`를 전달하세요).

### 실제 Postgres {#real-postgres}

RLS, 트리거, 어드바이저리 락(advisory lock) 또는 jsonb 쿼리가 중요하거나 스키마가 Postgres 전용인 경우에는 실제 Postgres를 사용하세요. 공유 테스트 스택은 환경 헬퍼를 통해 접근할 수 있습니다:

```typescript
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

mod = createTestModule({
  modules: [AppModule],
  providers: [[DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }]],
});
```

### Docker 기반 테스트 DB {#docker-managed-test-db}

스위트가 공유 스택 대신 자체 인스턴스를 필요로 하는 경우:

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

`port: 'auto'`는 OS에 사용 가능한 포트를 요청하며, 이를 통해 여러 스위트를 병렬로 실행할 수 있습니다. 고정 포트를 사용하면 스위트 간 충돌이 발생하며, 테스트가 직접 선택하지 않은 포트 이름으로 오류가 발생합니다.

## Netron 통합 테스트 {#netron-integration-tests}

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

이 방식은 실제 와이어 포맷, 실제 직렬화, 실제 인증, 실제 미들웨어를 모두 검증하므로 가장 가치가 높은 통합 테스트입니다. 모킹된 RPC 테스트가 놓치는 수많은 버그를 잡아냅니다.

## 이벤트 기반 어서션 {#event-driven-assertions}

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

`waitForEvents`는 요청된 순서대로 이벤트 이름당 하나의 페이로드로 resolve됩니다. 경쟁 상태(race condition)를 방지하려면 동작을 트리거하기 **전에** 대기를 설정하세요. 첫 번째 이벤트를 기다리는 대신 발행된 모든 이벤트를 검사하고 싶다면 `createEventSpy(bus, 'user.created')`를 대안으로 사용할 수 있습니다.

## 커스텀 라우트 {#custom-routes}

RPC와 함께 제공되는 커스텀 라우트는 별도의 테스트가 필요합니다:

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron.transportServers.get('http')!.port!;

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

일반 `fetch`로 라우트를 호출하고 상태 코드, 헤더, 본문을 검증하세요.

## 속도 예산 {#speed-budget}

통합 테스트 스위트를 빠르게 유지하기 위한 기준입니다:

| 단계 | 테스트당 예산 |
| ---- | ------------- |
| 기본 모듈 | <50 ms |
| 인메모리 DB 포함 | <100 ms |
| Postgres 롤백 포함 | <200 ms |
| 실제 HTTP 왕복 포함 | <500 ms |
| Docker 부트스트랩 포함 | 공통 스위트에서 제외 |

이 기준을 초과한다면 한 테스트에서 너무 많은 것을 검증하고 있을 가능성이 높습니다. 테스트를 분리하거나 E2E로 옮기세요.

## CI 고려 사항 {#ci-considerations}

- **병렬 처리**: Vitest는 파일 단위로 프로세스를 포크합니다. 같은 파일 내의 테스트는 프로세스를 공유하지만, 파일 간에는 공유하지 않습니다. 파일 수준 상태는 최소한으로 유지하세요.
- **DB 커넥션**: 테스트 설정에서 풀 크기를 제한하세요. 병렬 워커가 많고 풀 크기가 크면 커넥션이 고갈될 수 있습니다.
- **컨테이너 재사용**: CI에서는 실행 간에 Docker 컨테이너를 재사용하는 것이 좋습니다(알려진 이름으로 지정하고 자동 중지하지 않도록 설정).
- **스냅샷 업데이트**: 명시적인 `pnpm test --update`를 통해서만 허용하고, CI에서는 절대 자동으로 업데이트하지 마세요.

## 모범 사례 {#best-practices}

- **하나의 테스트, 하나의 동작.** 실패한 테스트는 단일 변경 사항을 가리켜야 합니다.
- **통합 테스트에서는 스텁이 아닌 실제 DI를 사용하세요.** DI 스텁은 연결(wiring) 버그를 가립니다.
- **모킹된 훅이 아닌 실제 `Application` 생명주기를 사용하세요.**
- **경계에서만 재정의하세요**: 메일러, 결제 제공자, 서드파티 API만 재정의하고 내부 서비스는 재정의하지 마세요.
- **클록은 페이크를 사용하고**, 절대 sleep을 호출하지 마세요.

## 안티 패턴 {#anti-patterns}

- **로그 출력으로 검증하기.** 로그는 언제든 바뀔 수 있습니다. 관찰 가능한 상태로 검증하세요.
- **비공개(private) 상태로 검증하기.** 공개 API를 사용해 내부 상태를 조회하세요.
- **테스트 순서에 의존하기.** 각 테스트는 독립적으로 동작해야 합니다.
- **적절한 초기화 없이 테스트 간에 앱 공유하기.** 테스트 간 상태 누수는 원인을 파악하기 매우 어렵습니다.
- **비결정적 출력에 대한 스냅샷 테스트.** 타임스탬프, ID, 해시 등은 제외하거나 정제(sanitise)하세요.

## 참고 문서 {#see-also}

- [테스트 개요](./index.md)
- [테스트 패키지](./testing-package.md) — `createTestModule` 및 데이터베이스 테스트 API
- [React 컴포넌트 테스트](./react.md)
- [크로스 런타임 테스트](./cross-runtime.md)
- [Titan / 테스트 / DI 재정의](../titan/testing/di-overrides.md)
