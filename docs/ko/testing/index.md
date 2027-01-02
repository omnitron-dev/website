---
sidebar_position: 1
id: "ko/testing/index"
slug: "/ko/docs/testing"
title: "개요"
description: "이 스택을 기반으로 구축된 앱을 테스트하는 방법 — 단위, 통합, 크로스 런타임, E2E 테스트."
locale: "ko"
canonicalId: "testing/index"
canonicalSha256: "2c441cd0d97d1988"
---

# 테스트 {#testing}

이 스택에서 테스트를 수행하기 위한 실용적인 가이드입니다. 단일 클래스의 단위 테스트부터 실제 Netron 클라이언트를 통해 실제 React 앱을 구동하는 E2E 테스트까지 네 가지 수준을 다룹니다.

## 테스트 피라미드 {#the-pyramid}

```mermaid
flowchart TB
  E2E[E2E — Playwright<br/>real browser, real daemon, real DB]
  Integration[Integration — Vitest<br/>real Application, in-memory infra]
  Module[Module — Vitest<br/>real DI container, mocked deps]
  Unit[Unit — Vitest<br/>plain classes, no DI]

  Unit --> Module --> Integration --> E2E

  style Unit fill:#e8f5e9,stroke:#43a047,color:#1b5e20
  style Module fill:#fff8e1,stroke:#fb8c00,color:#e65100
  style Integration fill:#f3e5f5,stroke:#8e24aa,color:#4a148c
  style E2E fill:#fce4ec,stroke:#d81b60,color:#880e4f
```

| 수준 | 대상 | 도구 | 속도 | 사용 시점 |
| ----- | ---- | ---- | ----- | ---- |
| **단위(Unit)** | 단일 클래스 / 함수 | Vitest | μs–ms | 순수 로직 |
| **모듈(Module)** | DI 그래프 + 모의 객체(Mock) | Vitest + `Container` / `createTestModule` | ms | 서비스 간 상호작용 |
| **통합(Integration)** | 실제 앱, 인메모리 인프라 | Vitest + Titan 테스트 유틸리티 | 수십 ms | 모듈 간 흐름 |
| **E2E** | 실제 데몬, 실제 클라이언트 | Vitest / Playwright | 초 단위 | 전체 시스템 |

## 도구 {#tooling}

| 패키지 | 역할 |
| ------- | ---- |
| [`vitest`](https://vitest.dev/) | 테스트 러너. 네이티브 ESM, TypeScript 지원, 빠른 실행 속도. |
| [`@omnitron-dev/testing`](./testing-package.md) | 크로스 런타임 헬퍼 + 비동기 프리미티브 + Titan 전용 테스트 연결 유틸리티 |
| [`@playwright/test`](https://playwright.dev/) | E2E 브라우저 자동화. 웹 앱에서 사용합니다. |
| [`@omnitron-dev/netron-react/test`](../frontend/netron/testing.md) | Netron을 호출하는 React 컴포넌트용 `TestNetronProvider` |
| 테스트 픽스처 데이터베이스 | 실제 애플리케이션 마이그레이션이 적용된 전용 PostgreSQL 데이터베이스이며, 실행 중인 데몬 데이터베이스는 절대 사용하지 않습니다 |

Omnitron SQL 통합 테스트 스위트는 테스트 PostgreSQL 서버에 스위트별 데이터베이스를 생성하고 완료 후 삭제합니다. `pnpm test:ci`는 전체 워크스페이스 실행을 위한 테스트 서비스를 관리합니다. 테스트 서버가 없는 경우 사유와 함께 건너뜀(skip)으로 보고되며, 이는 SQL 동작이 통과했음을 의미하지 않습니다.

## 테스트 파일 위치 {#what-lives-where}

- **단위 + 모듈 테스트**는 소스 코드 옆에 위치합니다: `src/foo.ts` +
  `src/__tests__/foo.test.ts`.
- **통합 테스트**는 `<package>/test/` 또는 `<app>/test/`에 위치합니다.
- **E2E 테스트**는 `<app>/e2e/`에 위치합니다(관례상 Playwright 사용).
- **성능 + 부하 테스트**는 `<package>/benchmark/`에 위치합니다.

## 네 개의 주요 문서 {#the-four-pages}

| 문서 | 다루는 내용 |
| ---- | -------------- |
| [테스트 패키지 레퍼런스](./testing-package.md) | `@omnitron-dev/testing` API — 비동기 헬퍼, 런타임 어댑터, 모의(Mock) 프리미티브 |
| [통합 테스트 패턴](./integration.md) | `createTestModule`, `Application.create()`, 인메모리 DB, 가짜 타이머(Fake clock), 데이터베이스 정리 |
| [크로스 런타임 테스트](./cross-runtime.md) | Node + Bun + Deno에서 동일한 테스트 소스 실행 |
| [React 컴포넌트 테스트](./react.md) | `TestNetronProvider`, `createMockService`, Suspense, 에러 바운더리 |

이와 함께 모듈별 테스트 레퍼런스도 참고하세요:
[Titan / Testing / Modules](../titan/testing/modules.md) —
해당 페이지에서 다루는 모듈의 모의 객체 작성 레시피를 제공합니다.

## 빠른 참조 — 수준별 테스트 예시 {#quick-reference--one-test-per-level}

### 단위 {#unit}

```typescript
import { describe, it, expect } from 'vitest';
import { calculateInvoiceTotal } from './invoice.js';

describe('calculateInvoiceTotal', () => {
  it('sums line items with tax', () => {
    expect(calculateInvoiceTotal([
      { qty: 2, price: '10.00', taxRate: 0.08 },
      { qty: 1, price: '5.00',  taxRate: 0.08 },
    ])).toBe('27.00');
  });
});
```

DI도, 비동기 처리도, 모의 객체도 없이 오직 함수와
기대값(expectation)만 검증합니다.

### 모듈 {#module}

```typescript
import { describe, it, expect, vi } from 'vitest';
import { Container } from '@omnitron-dev/titan/nexus';
import { UsersService } from './users.service.js';

describe('UsersService', () => {
  it('reads from the repo', async () => {
    const container = new Container();
    const fakeRepo  = { findById: vi.fn().mockResolvedValue(MOCK_USER) };

    // Container.register takes the token separately — the { provide, … }
    // form is for a module's `providers` array, not for this call.
    container.register(UserRepo, { useValue: fakeRepo });
    container.register(UsersService);          // a bare class is its own token

    const service = await container.resolveAsync(UsersService);
    const user    = await service.findById('u_42');

    expect(user).toEqual(MOCK_USER);
    expect(fakeRepo.findById).toHaveBeenCalledWith('u_42');
  });
});
```

DI 컨테이너는 실제 인스턴스를 사용하고, 의존성은 오버라이드(override)
메커니즘을 통해 모의 객체로 대체합니다.

### 통합 {#integration}

```typescript
import { describe, it, expect } from 'vitest';
import { Application } from '@omnitron-dev/titan';
import { AppModule } from './app.module.js';
import { FakeMailer } from './test/fakes.js';
import { MAILER_TOKEN } from './tokens.js';

describe('user invite flow', () => {
  it('creates a user and queues a welcome email', async () => {
    const app = new Application({
      disableGracefulShutdown: true,
      processHandlers:         false,
    });
    await app.registerModule(AppModule);
    app.register(MAILER_TOKEN, { useClass: FakeMailer }, { override: true });
    await app.start();

    try {
      const users  = app.container.resolve(UsersService);
      const mailer = app.resolve(MAILER_TOKEN) as FakeMailer;

      await users.invite({ email: 'a@b.c', tier: 'pro' });

      expect(mailer.sent).toEqual([
        { to: 'a@b.c', template: 'welcome', data: { tier: 'pro' } },
      ]);
    } finally {
      await app.stop();
    }
  });
});
```

실제 `Application`, 실제 DI, 실제 모듈 간 흐름을 사용하며 가장 바깥쪽 통합 지점(메일러)만
가짜 객체로 대체합니다. (`app.resolve()`는 동기식이므로,
비동기 팩토리 프로바이더에는 `await app.resolveAsync()`를 사용하세요.)

### E2E {#e2e}

```typescript
// e2e/sign-in.spec.ts (Playwright)
import { test, expect } from '@playwright/test';

test('user signs in', async ({ page }) => {
  await page.goto('http://localhost:5173');
  await page.getByLabel('Email').fill('a@b.c');
  await page.getByLabel('Password').fill('correct-horse-battery');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL('http://localhost:5173/');
  await expect(page.getByText('a@b.c')).toBeVisible();
});
```

실제 데몬, 실제 React 앱, 실제 브라우저를 사용합니다. 가장 느린 계층이므로
꼭 필요한 경우에만 실행하세요.

## 모듈별 모의 객체 구성 {#per-module-mocking}

17개의 독립형 Titan 모듈 각각에 대해 가장 간편하게 모의 객체를 구성하는 방법은
[Titan / Testing / Modules](../titan/testing/modules.md)에 나와 있습니다.
주요 링크는 다음과 같습니다:

| 모듈 | 패턴 |
| ------ | ------- |
| `ConfigModule` | `get: () => ...`가 포함된 `useValue` ConfigService |
| `LoggerModule` | `@omnitron-dev/titan/module/logger`의 `createNullLogger()` |
| `TitanDatabaseModule` | 인메모리 SQLite 또는 트랜잭션 롤백 방식의 Postgres |
| `TitanCacheModule` | 인메모리 L1 전용 |
| `TitanRedisModule` | `ioredis-mock` |
| `TitanAuthModule` | 미리 정의된 클레임을 반환하는 `useValue` JWT 서비스 |
| `TitanMetricsModule` | `'memory'` 스토리지; `recordTyped` 스파이(spy)를 통해 검증 |
| `TitanHealthModule` | `'healthy'`를 반환하는 단일 헬스 인디케이터 |

각 모듈의 페이지에는 "Smallest mock(최소 모의 구성)" 코드 스니펫이 제공됩니다.

## 모범 사례 {#best-practices}

- **동작을 증명할 수 있는 가장 낮은 수준에서 테스트하세요.** 동일한 검증에 대해
  단위 테스트가 모듈 테스트보다, 모듈 테스트가 통합 테스트보다
  1000배 더 빠릅니다.
- **동작 의도당 하나의 테스트를 작성하세요.** 여러 개의 `expect`를 사용하는 것은
  괜찮지만, 하나의 테스트에 여러 의도가 섞이면 실패 원인을 파악하기 어려워집니다.
- **모듈 테스트에는 실제 DI를 사용하세요.** 컨테이너를 모의 객체로 대체하면
  프로덕션에서 발생할 와이어링(wiring) 버그를 놓치게 됩니다.
- **통합 테스트에는 실제 Application을 사용하세요.** 생명주기(lifecycle)를
  모의 처리하면 실행 순서 관련 버그가 가려집니다.
- **DB 테스트에는 트랜잭션 롤백을 사용하세요.** 더 빠르고 격리되며,
  정리(cleanup)용 보일러플레이트 코드가 필요 없습니다.
- **테스트용 `Application.create`에서 `processHandlers: false`를 설정하세요** (필요에 따라 `disableGracefulShutdown: true`와 함께 사용).
  `SIGINT`/`SIGTERM` 시그널 핸들러 등록을 건너뛸 수 있습니다.
- **테스트를 병렬로 실행하세요.** Vitest는 기본적으로 병렬 실행을 수행하므로,
  테스트 간 독립성을 유지해야 합니다(공유 모듈 상태나 공유 DB 행 사용 금지).

## 안티패턴 {#anti-patterns}

- **프레임워크 모의 처리.** `Application`이나 `Container`를 모의 객체로 대체하면
  자신의 코드가 아니라 모의 객체를 테스트하게 됩니다.
- **비동기 처리를 위한 sleep 사용.** Vitest 가짜 타이머(fake timers)나
  `await someEvent`를 사용하세요 — `await delay(100)`은 간헐적 실패(flaky test)의 원인입니다.
- **E2E 테스트에만 의존.** E2E는 통합 버그를 잡아내지만
  개발 피드백 루프를 느리게 만듭니다. 검증은 피라미드 아래 계층으로 내리세요.
- **`dist/` 옆에 테스트 파일 배치.** 테스트는 소스 코드에서 직접 실행해야 하며,
  컴파일된 테스트는 최신 상태와 어긋날 수 있습니다.

## 참고 자료 {#see-also}

- [테스트 패키지 레퍼런스](./testing-package.md) — `@omnitron-dev/testing` API
- [Titan / Testing](../titan/testing/overview.md) — 프레임워크 수준 가이드
- [Titan / Testing / Modules](../titan/testing/modules.md) — 모듈별 모의 객체 레시피
- [Netron React 테스트](../frontend/netron/testing.md) — `TestNetronProvider`
