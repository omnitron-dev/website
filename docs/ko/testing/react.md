---
sidebar_position: 5
id: "ko/testing/react"
slug: "/ko/docs/testing/react"
title: "React 테스팅"
description: "Netron을 호출하는 React 컴포넌트를 테스트하기 위한 TestNetronProvider 패턴을 설명합니다."
locale: "ko"
canonicalId: "testing/react"
canonicalSha256: "4ed7376f317035a1"
---

# React 테스팅 {#react-testing}

`netron-react` 기반으로 구축된 컴포넌트에는 RPC 목(mock)이 필요하며, Prism 컴포넌트에는 `<PrismProvider>`가 필요합니다. 이 페이지에서는 확장 가능한 패턴으로 두 가지를 모두 다룹니다.

## TestNetronProvider + 멀티 백엔드 {#testnetronprovider--multi-backend}

| 프로바이더 | 사용 시점 |
| -------- | ---- |
| **`TestNetronProvider`** (`@omnitron-dev/netron-react/test`에서 제공) | 단일 백엔드 테스트 |
| **`MultiBackendProvider`** (`@omnitron-dev/netron-react`에서 제공, 목 클라이언트 전달) | 멀티 백엔드 테스트 |

`TestNetronProvider`는 `createTestClient`를 통해 `NetronReactClient` 대체체를 생성하여 RPC 호출을 가로채고 `mocks`에 정의된 사전 데이터를 반환합니다.

## 단일 백엔드 목 {#single-backend-mock}

```tsx
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { TestNetronProvider } from '@omnitron-dev/netron-react/test';
import { UserCard } from './UserCard.js';

describe('UserCard', () => {
  it('renders user email', async () => {
    render(
      <TestNetronProvider
        testConfig={{
          mocks: [
            { service: 'users', method: 'getUser', response: { id: '1', email: 'a@b.c' } },
          ],
        }}
      >
        <UserCard userId="1" />
      </TestNetronProvider>
    );

    await screen.findByText('a@b.c');
  });
});
```

두 가지 요소로 구성됩니다:

- **`testConfig.mocks`** — `MockResponse` 항목의 배열(`{ service, method, response?, error?, delay? }`)입니다. 테스트 클라이언트의 `invoke`는 `service.method`와 일치하는 항목을 찾아 준비된 `response`를 반환하거나 `error`를 발생시킵니다.
- **`<TestNetronProvider testConfig={{ mocks }}>`** — 테스트 클라이언트로 뒷받침되는 `NetronProvider`로 컴포넌트를 감쌉니다.

호출 인자에 따라 분기하려면 **`createMockService<T>(implementations)`**(비동기 메서드, 인터페이스의 임의 부분집합)로 서비스 객체를 생성하고 클라이언트의 서비스로 주입하세요.

## 멀티 백엔드 목 {#multi-backend-mock}

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

프로덕션용 `<MultiBackendProvider>`를 직접 사용합니다. 동일한 라우팅 계약을 충족하는 목 멀티 백엔드 클라이언트를 전달하세요.

## Prism 컴포넌트와 함께 사용하기 {#with-prism-components}

Prism 컴포넌트에는 테마와 스낵바 호스트를 위한 `<PrismProvider>`가 필요합니다. 테스트 경계에서 한 번 감싸 주세요:

```tsx
import { PrismProvider } from '@omnitron-dev/prism/core';

import { TestNetronProvider, type TestClientConfig }
  from '@omnitron-dev/netron-react/test';
import type { NetronReactClient } from '@omnitron-dev/netron-react';

function TestProviders({ children, testConfig, client }: {
  children: React.ReactNode;
  testConfig?: TestClientConfig;
  client?: NetronReactClient;
}) {
  return (
    <PrismProvider defaultSettings={{ mode: 'light' }}>
      <TestNetronProvider client={client} testConfig={testConfig}>
        {children}
      </TestNetronProvider>
    </PrismProvider>
  );
}

// In a test:
render(
  <TestProviders testConfig={{ mocks: [{ service: 'users', method: 'list', response: users }] }}>
    <UsersPage />
  </TestProviders>
);
```

블록(`<DataGridBlock>`, `<AuthBlock>`, …)을 사용하는 테스트에서는 이 래퍼가 필수입니다.

## 로딩 및 오류 상태 {#loading--error-states}

```tsx
it('shows skeleton while loading', async () => {
  render(
    <TestNetronProvider
      testConfig={{
        mocks: [{ service: 'users', method: 'getUser', response: user, delay: 100 }],
      }}
    >
      <UserCard userId="1" />
    </TestNetronProvider>
  );

  expect(screen.getByTestId('skeleton')).toBeInTheDocument();
  await screen.findByText('a@b.c');
  expect(screen.queryByTestId('skeleton')).not.toBeInTheDocument();
});

it('shows error on NOT_FOUND', async () => {
  render(
    <TestNetronProvider
      testConfig={{
        mocks: [{
          service: 'users',
          method:  'getUser',
          error:   new TitanError({ code: ErrorCode.NOT_FOUND, message: 'not found' }),
        }],
      }}
    >
      <UserCard userId="missing" />
    </TestNetronProvider>
  );

  await screen.findByText(/not found/i);
});
```

## 뮤테이션 단언 {#mutation-assertions}

```tsx
import { createTestClient, createMockService } from '@omnitron-dev/netron-react/test';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

it('calls invite on submit', async () => {
  const user   = userEvent.setup();
  const invite = vi.fn(async () => ({ id: 'new', email: 'x@y.z' }));
  const usersMock = createMockService<UserService>({ invite });

  const client = createTestClient();
  client.service = (() => usersMock) as never;   // inject the mock service

  render(
    <TestProviders client={client}>
      <InviteForm />
    </TestProviders>
  );

  await user.type(screen.getByLabelText('Email'), 'x@y.z');
  await user.click(screen.getByRole('button', { name: 'Invite' }));

  await waitFor(() => {
    expect(invite).toHaveBeenCalledWith({ email: 'x@y.z' });
  });
});
```

`useMutation`은 요청이 진행 중일 때(`isPending`이 아닌) `isLoading`을 노출하며, `isSuccess` / `isError` / `data`도 함께 제공합니다.

## 구독 {#subscriptions}

`useSubscription`이 소비하는 스트리밍 RPC의 경우, `createMockService`를 사용해 비동기 이터러블을 반환하는 메서드를 가진 서비스를 만든 다음 클라이언트의 서비스로 주입하세요:

```tsx
import { createTestClient, createMockService } from '@omnitron-dev/netron-react/test';
import { render, screen } from '@testing-library/react';

it('updates on stream events', async () => {
  const orders = createMockService<OrderService>({
    watchAll: async function* () {
      yield { type: 'created', orderId: '1' };
      yield { type: 'updated', orderId: '1', status: 'paid' };
    },
  });

  const client = createTestClient();
  client.service = (() => orders) as never;

  render(
    <TestProviders client={client}>
      <OrderStream />
    </TestProviders>
  );

  await screen.findByText('1: created');
  await screen.findByText('1: paid');
});
```

제너레이터는 각 항목을 순서대로 yield하며, `useSubscription`을 사용하는 컴포넌트는 항목이 도착하는 대로 이를 확인합니다.

## Suspense + 오류 경계 {#suspense--error-boundary}

Suspense는 `useQuery`의 `suspense: true` 옵션으로 동작하며(별도의 `useSuspenseQuery` 훅은 없습니다), 진행 중인 fetch를 가장 가까운 `<Suspense>`로 던지고 오류를 가장 가까운 오류 경계(error boundary)로 전파합니다:

```tsx
it('catches render error via boundary', async () => {
  render(
    <TestProviders
      testConfig={{
        mocks: [{ service: 'users', method: 'getUser', error: new Error('boom') }],
      }}
    >
      <ErrorBoundary fallback={() => <div>caught</div>}>
        <Suspense fallback={<div>loading</div>}>
          {/* SuspenseUserCard calls useQuery([...], { suspense: true }) */}
          <SuspenseUserCard userId="1" />
        </Suspense>
      </ErrorBoundary>
    </TestProviders>
  );

  await waitFor(() => expect(screen.getByText('caught')).toBeInTheDocument());
});
```

Suspense + 오류 경계 테스트는 프로덕션에 필요한 "우아한 성능 저하(graceful degradation)" 경로를 검증합니다.

## 캐시 제어 {#cache-control}

```tsx
import { createTestClient } from '@omnitron-dev/netron-react/test';
import { NetronProvider } from '@omnitron-dev/netron-react';

const client = createTestClient({
  mocks:  [{ service: 'users', method: 'getUser', response: user }],
  config: { defaults: { staleTime: 0, cacheTime: 0 } },   // disable cache via `defaults`
});

render(
  <NetronProvider client={client}>
    <App />
  </NetronProvider>
);
```

`defaults.staleTime: 0`을 설정하면 마운트될 때마다 다시 가져오므로, 캐시로 인한 예기치 않은 결과 없이 "N번 호출됨"을 단언할 때 유용합니다.

## 추가 `@omnitron-dev/netron-react/test` 내보내기 {#additional-test-exports}

`TestNetronProvider`, `createTestClient`, `createMockService` 외에도 `/test` 하위 경로는 다음을 내보냅니다:

- `createWrapper(client?, testConfig?)` — `TestNetronProvider`를 감싸는 `renderHook` 래퍼를 반환합니다.
- `createQueryKey(service, method, ...args)` — 캐시 단언을 위한 정규화된 쿼리 키를 생성합니다.
- `expectLoading(result)`, `expectSuccess(result)`, `expectError(result)` — 쿼리 결과 상태 단언 유틸리티입니다.
- `waitForQuery(timeout?)`, `advanceTimersAndFlush(ms)`, `nextTick()` — 경량 타이머 헬퍼입니다(`waitForQuery`는 폴링 루프가 아니라 고정 지연이며, `advanceTimersAndFlush` / `nextTick`은 `setTimeout(resolve, 0)`을 대기하므로, `vi.useFakeTimers()`가 활성화된 경우에는 Testing Library의 `waitFor`와 Vitest의 `vi.advanceTimersByTimeAsync(ms)`를 사용하는 것이 좋습니다).

## 폼 테스트 패턴 {#form-testing-pattern}

`<Field>` + `SchemaProvider`로 구축된 폼의 경우:

```tsx
import { userEvent } from '@testing-library/user-event';

it('validates email on blur', async () => {
  const user = userEvent.setup();

  render(<TestProviders><SignInForm /></TestProviders>);

  const email = screen.getByLabelText('Email');
  await user.type(email, 'not-an-email');
  await user.tab();                              // blur

  await screen.findByText(/invalid email/i);
});

it('submits on Enter', async () => {
  const onSubmit = vi.fn();
  render(<TestProviders><SignInForm onSubmit={onSubmit} /></TestProviders>);

  await userEvent.type(screen.getByLabelText('Email'),    'a@b.c');
  await userEvent.type(screen.getByLabelText('Password'), 'correct-horse{Enter}');

  await waitFor(() => {
    expect(onSubmit).toHaveBeenCalledWith({ email: 'a@b.c', password: 'correct-horse' });
  });
});
```

`@testing-library/user-event`는 실제 키보드/마우스 입력을 시뮬레이션하므로 `fireEvent`보다 훨씬 신뢰할 수 있습니다.

## 라우팅 테스트 {#routing-tests}

`react-router-dom`을 사용하는 컴포넌트의 경우:

```tsx
import { MemoryRouter } from 'react-router-dom';

render(
  <MemoryRouter initialEntries={['/users/u_42']}>
    <TestProviders testConfig={{ mocks: [{ service: 'users', method: 'getUser', response: user }] }}>
      <Routes>
        <Route path="/users/:id" element={<UserPage />} />
      </Routes>
    </TestProviders>
  </MemoryRouter>
);
```

`MemoryRouter`를 사용하면 실제 브라우저 없이도 초기 URL을 설정하고 히스토리를 검사할 수 있습니다.

## Playwright를 사용한 E2E {#e2e-with-playwright}

브라우저 기반 테스트의 경우:

```typescript
// e2e/sign-in.spec.ts
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('http://localhost:5173');
});

test('signs in', async ({ page }) => {
  await page.getByLabel('Email').fill('a@b.c');
  await page.getByLabel('Password').fill('correct-horse');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText('a@b.c')).toBeVisible();
});
```

Playwright E2E 스위트는 `packages/prism/tests/e2e/` 및 `packages/netron-browser/tests/e2e/`에 위치해 있습니다.

## 모범 사례 {#best-practices}

- **최상단에서 한 번만 감싸세요.** 모든 프로바이더(Prism + Netron 목 + Router)를 포함한 `TestProviders` 컴포넌트를 만들어 재사용하세요.
- **가능하면 목 내부 상태가 아니라 DOM을 통해 단언하세요.** 두 가지를 모두 사용할 수 있다면 `expect(mock).toHaveBeenCalled()`보다 `screen.getByText(...)`가 더 좋습니다.
- **`fireEvent` 대신 `userEvent`를 사용하세요.** 실제 입력 시뮬레이션이 더 많은 버그를 잡아냅니다.
- **비동기에는 `findBy`, 동기에는 `getBy`를 사용하세요.** 비동기 효과가 완료되기 전에 `getBy`를 사용하지 마세요.
- **테스트당 하나의 동작만 검증하세요.** 하나의 테스트에 서로 다른 의도를 단언하는 `expect`가 두 개 있다면 테스트를 분리하세요.

## 안티패턴 {#anti-patterns}

- **`useService`를 직접 모킹하기.** `TestNetronProvider`를 사용하세요. 로딩, 오류, 재조회 등 전체 훅 계약을 그대로 유지합니다.
- **`act()` 경고 무시하기.** React의 배칭이 예상과 다르게 동작했음을 의미하므로 테스트를 수정하세요.
- **단위 테스트에서 실제 `fetch` 사용하기.** `TestNetronProvider`를 사용하세요.
- **테스트 간에 목 상태 공유하기.** `beforeEach`에서 `mockClear()`를 호출하거나 새로 생성하세요.

## 함께 보기 {#see-also}

- [테스팅 개요](./index.md)
- [테스팅 패키지](./testing-package.md)
- [통합 패턴](./integration.md)
- [Netron React 테스팅](../frontend/netron/testing.md) — `TestNetronProvider` API
- [Prism 개요](../frontend/prism/index.md) — `<PrismProvider>` 연결 방법
