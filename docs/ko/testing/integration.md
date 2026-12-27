---
sidebar_position: 3
id: "ko/testing/integration"
slug: "/ko/docs/testing/integration"
title: "통합 패턴"
description: "실제 Application과 페이크 경계 — 확장 가능한 테스트 레시피입니다."
locale: "ko"
canonicalId: "testing/integration"
canonicalSha256: "e927caed7e9f97dc"
---

# 통합 패턴 {#integration-patterns}

버그의 약 70%는 통합 계층에 숨어 있습니다. 모듈들은 실제 DI로 연결되지만, 외부 서비스(DB, 메일러, 결제 제공자, S3)는 페이크로 대체됩니다. 이 계층은 신호 대 잡음비(signal-to-noise)가 가장 높은 영역입니다.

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

- **`createTestModule`**은 모듈, 프로바이더 오버라이드, 목(mock)을 조합하여 컨테이너를 구성합니다. 테스트에 단순한 컨테이너가 아니라 전체 `Application` 생명주기가 필요한 경우 이 객체에서 `createApplication()`을 호출하세요.
- **`providers`**는 `[token, definition]` 쌍을 받아 외부 경계 서비스를 페이크로 교체합니다. 클래스 대신 목 객체를 사용하려는 경우 `mocks`에 `{ token, mock, spy? }` 항목을 전달합니다.
- **`getContainer().resolve(...)`**는 페이크를 포함한 모든 의존성을 꺼내어 테스트에서 무엇이 호출되었는지 검사할 수 있게 해 줍니다.
- **`cleanup()`**은 컨테이너와 컨테이너가 시작한 모든 리소스를 정리(dispose)합니다.

트랜잭션 격리는 이 API에 포함되어 있지 않습니다. 모듈이 resolve하는 커넥션을 기준으로 직접 `beforeEach`/`afterEach`에서 구성하거나, 각 워커에 별도의 데이터베이스를 할당하세요(아래 참조).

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

호출 내역만 기록합니다. 동작 수행 후 `sent`를 단언(assert)하세요.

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

백오프, TTL, 크론(cron), 디바운스 등 **시간에 의존하는 모든 로직**에는 페이크 타이머를 사용하세요. 실제 시계를 사용하면 테스트가 느려지고 불안정(flaky)해집니다.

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

[`msw`](https://mswjs.io/)는 애플리케이션 코드를 수정하지 않고 네트워크 계층에서 요청을 가로챕니다.

## 트랜잭션 롤백 상세 {#transaction-rollback-in-detail}

```typescript
app = await createTestApp({
  database: 'rollback',                  // implies wrapping
  modules:  [AppModule],
});
```

내부 동작 방식:

```typescript
// Pseudo:
beforeEach: await db.exec('BEGIN');
afterEach:  await db.exec('ROLLBACK');
```

- 모든 테스트가 깨끗한 DB 상태에서 시작합니다.
- 테스트 사이에 `TRUNCATE`를 실행하지 않아 훨씬 더 빠릅니다.
- 실질적인 테스트 격리가 보장됩니다(트랜잭션은 시드 데이터와 자신이 기록한 쓰기 작업만 볼 수 있습니다).

**주의 사항**: 여러 커넥션에 걸친 테스트에서는 서로 다른 트랜잭션이므로 각자의 쓰기 작업이 보이지 않습니다. 이러한 테스트는 E2E로 옮기세요.

## 생명주기 테스트 {#lifecycle-test}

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

생명주기 순서, 훅(hook) 실행, 에러 전파를 검증합니다.

## 데이터베이스 통합 {#database-integration}

### 인메모리 SQLite {#in-memory-sqlite}

```typescript
app = await createTestApp({
  database: 'memory',                    // sqlite :memory:
  modules:  [AppModule],
});
```

다음과 같은 경우에 사용하세요:
- 테스트가 읽기 위주이고 Postgres 전용 기능을 사용하지 않는 경우
- 실제 환경과의 일치성보다 속도가 중요한 경우

### 실제 Postgres {#real-postgres}

RLS, 트리거, 권고 잠금(advisory lock), jsonb 쿼리가 중요하거나 스키마가 Postgres 전용인 경우에는 실제 Postgres를 사용하세요. 공유 테스트 스택은 환경 변수 헬퍼를 통해 접근할 수 있습니다:

```typescript
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

mod = createTestModule({
  modules: [AppModule],
  providers: [[DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }]],
});
```

### Docker로 관리되는 테스트 DB {#docker-managed-test-db}

테스트 스위트가 공유 스택 대신 자체 인스턴스를 필요로 하는 경우:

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

`port: 'auto'`는 OS에 사용 가능한 포트를 요청하며, 이를 통해 여러 스위트를 병렬로 실행할 수 있습니다. 고정 포트를 사용하면 포트 충돌이 발생하고, 테스트에서 직접 선택한 적 없는 포트 때문에 실패 메시지가 출력됩니다.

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

이 방식은 실제 와이어 포맷, 실제 직렬화, 실제 인증, 실제 미들웨어를 모두 거치므로 가치가 가장 높은 통합 테스트입니다. 목 RPC 테스트에서는 놓치기 쉬운 수많은 종류의 버그를 잡아냅니다.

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

`waitForEvents`는 요청한 순서대로 이벤트 이름마다 하나의 페이로드를 반환하며 resolve됩니다. 경쟁 조건(race condition)을 피하려면 동작을 트리거하기 **전에** 대기를 설정하세요. 첫 번째 이벤트를 기다리는 대신 발행된 모든 이벤트를 검사하고 싶다면 `createEventSpy(bus, 'user.created')`를 대안으로 사용할 수 있습니다.

## 커스텀 라우트 {#custom-routes}

RPC와 함께 제공되는 커스텀 라우트에도 별도의 테스트가 필요합니다:

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron.getPort('http');

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

일반 `fetch`로 라우트를 호출하고 상태 코드, 헤더, 본문(body)을 단언하세요.

## 속도 예산 {#speed-budget}

통합 테스트 스위트를 빠르게 유지하기 위한 기준:

| 계층 | 테스트당 예산 |
| ---- | --------------- |
| 기본 모듈(Bare module) | <50 ms |
| 인메모리 DB 포함 | <100 ms |
| Postgres 롤백 포함 | <200 ms |
| 실제 HTTP 왕복 포함 | <500 ms |
| Docker 부트스트랩 포함 | 공통 스위트에서 제외 |

이 예산을 초과한다면 하나의 테스트에서 너무 많은 것을 검증하고 있을 가능성이 높습니다. 테스트를 분할하거나 E2E로 옮기세요.

## CI 고려 사항 {#ci-considerations}

- **병렬 처리**: Vitest는 파일 단위로 프로세스를 포크(fork)합니다. 같은 파일 내의 테스트는 프로세스를 공유하지만, 서로 다른 파일 간에는 공유하지 않습니다. 파일 수준 상태는 최소한으로 유지하세요.
- **DB 커넥션**: 테스트 설정에서 커넥션 풀 크기를 제한하세요. 많은 병렬 워커와 큰 커넥션 풀이 결합되면 커넥션 고갈이 발생합니다.
- **컨테이너 재사용**: CI에서는 실행 간에 Docker 컨테이너를 재사용하는 것이 좋습니다(지정된 이름으로 표시하고 자동 중지하지 않도록 설정).
- **스냅샷 업데이트**: 명시적인 `pnpm test --update` 실행으로만 허용하고, CI에서는 절대 자동으로 업데이트하지 마세요.

## 모범 사례 {#best-practices}

- **테스트 하나에 동작 하나.** 실패한 테스트는 단일 변경 사항을 가리켜야 합니다.
- **통합 테스트에서는 스텁이 아닌 실제 DI를 사용하세요.** DI 스텁은 와이어링(wiring) 버그를 가립니다.
- **목으로 대체한 훅이 아닌 실제 Application 생명주기**를 사용하세요.
- **경계 지점에서만 오버라이드하세요**: 메일러, 결제 제공자, 서드파티 API만 오버라이드하고 내부 서비스는 오버라이드하지 마세요.
- **sleep 대신 페이크 클록을 사용하세요.**

## 안티패턴 {#anti-patterns}

- **로그 출력을 단언하기.** 로그는 언제든 바뀔 수 있으므로 관찰 가능한 상태를 단언하세요.
- **비공개(private) 상태를 단언하기.** 내부 상태를 확인할 때는 공개 API를 사용하세요.
- **테스트 순서 결합하기.** 각 테스트는 독립적으로 동작해야 합니다.
- 적절한 초기화 없이 **테스트 간에 앱을 공유하기.** 테스트 간 상태 누수는 원인을 파악하기 매우 어렵습니다.
- **비결정적 출력에 대한 스냅샷 테스트.** 타임스탬프, ID, 해시 등은 제외하거나 정제(sanitise)하세요.

## 참고 자료 {#see-also}

- [테스팅 개요](./index.md)
- [테스팅 패키지](./testing-package.md) — `createTestApp` API
- [React 컴포넌트 테스팅](./react.md)
- [크로스 런타임 테스팅](./cross-runtime.md)
- [Titan / 테스팅 / DI 오버라이드](../titan/testing/di-overrides.md)
