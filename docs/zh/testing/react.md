---
sidebar_position: 5
id: "zh/testing/react"
slug: "/zh/docs/testing/react"
title: "React 测试"
description: "测试调用 Netron 的 React 组件 —— TestNetronProvider 模式。"
locale: "zh"
canonicalId: "testing/react"
canonicalSha256: "9749a60b5c8a57f2"
---

# React 测试 {#react-testing}

基于 `netron-react` 构建的组件需要模拟 RPC；Prism 组件则需要 `<PrismProvider>`。本页介绍这两种场景的可扩展测试模式。

## TestNetronProvider 与多后端 {#testnetronprovider--multi-backend}

| Provider 组件 | 适用场景 |
| -------- | ---- |
| **`TestNetronProvider`**（来自 `@omnitron-dev/netron-react/test`） | 单后端测试 |
| **`MultiBackendProvider`**（来自 `@omnitron-dev/netron-react`，传入模拟客户端） | 多后端测试 |

`TestNetronProvider` 会构造一个 `NetronReactClient` 替代实现（通过 `createTestClient`），用于拦截 RPC 调用并返回其 `mocks` 中的预设数据。

## 单后端模拟 {#single-backend-mock}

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

包含两个核心部分：

- **`testConfig.mocks`** —— 由 `MockResponse` 条目（`{ service, method, response?, error?, delay? }`）组成的数组。测试客户端的 `invoke` 会按 `service.method` 进行匹配，并返回预设的 `response`（或抛出 `error`）。
- **`<TestNetronProvider testConfig={{ mocks }}>`** —— 使用由测试客户端驱动的 `NetronProvider` 包裹你的组件。（在单次测试中需要多次重渲染时，请传入来自 `createTestClient()` 的稳定 `client` 实例；若省略 `client`，每次渲染都会构造一个新的客户端并重置缓存状态。）

若要根据调用参数进行分支处理，可使用 **`createMockService<T>(implementations)`** 构建一个服务对象（支持异步方法及接口的任意子集），并在 `client.invoke` 覆盖实现中将请求分发给它（`NetronReactClient` 会将每次 `useService` 调用都路由到 `client.invoke`，并且不暴露 `.service` 属性）。

## 多后端模拟 {#multi-backend-mock}

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

直接使用生产环境的 `<MultiBackendProvider>` —— 传入满足相同路由契约的模拟多后端客户端即可。

## 搭配 Prism 组件 {#with-prism-components}

Prism 组件需要 `<PrismProvider>` 来提供主题和通知条（snackbar）宿主。在测试边界处包裹一次即可：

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

对于使用块组件（`<DataGridBlock>`、`<AuthBlock>` 等）的测试，必须添加此包裹器。

## 加载中与错误状态 {#loading--error-states}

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

## 变更断言 {#mutation-assertions}

```tsx
import { createTestClient, createMockService } from '@omnitron-dev/netron-react/test';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

it('calls invite on submit', async () => {
  const user   = userEvent.setup();
  const invite = vi.fn(async () => ({ id: 'new', email: 'x@y.z' }));
  const usersMock = createMockService<UserService>({ invite });

  const client = createTestClient();
  client.invoke = (async (_service, method, args) =>
    (usersMock as Record<string, (...a: unknown[]) => Promise<unknown>>)[method](...args)
  ) as typeof client.invoke;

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

`useMutation` 在请求进行中时暴露 `isLoading`（而非 `isPending`），同时提供 `isSuccess` / `isError` / `data`。

## 订阅 {#subscriptions}

`useSubscription({ event, ... })` 通过 `client.subscribe(event, handler)` 订阅具名 WebSocket 事件（而非服务方法上的异步可迭代对象），且仅在 `connection.isConnected` 为 `true` 时才注册监听器（`TestNetronProvider` 默认设置 `autoConnect: false`）。要测试订阅组件，请在已连接的测试客户端上模拟 `client.subscribe`，并在 `act(...)` 内触发测试事件：

```tsx
import { createTestClient } from '@omnitron-dev/netron-react/test';
import { act, render, screen } from '@testing-library/react';

it('updates on subscription events', async () => {
  const handlers = new Map<string, (payload: unknown) => void>();
  const client = createTestClient();

  vi.spyOn(client, 'getConnectionState').mockReturnValue({
    state: 'connected',
    isConnected: true,
    isConnecting: false,
    isDisconnected: false,
    reconnectAttempts: 0,
  });
  vi.spyOn(client, 'subscribe').mockImplementation((event, handler) => {
    handlers.set(event, handler);
    return () => { handlers.delete(event); };
  });

  render(
    <TestProviders client={client}>
      <OrderStream />
    </TestProviders>
  );

  act(() => {
    handlers.get('orders.updated')?.({ type: 'created', orderId: '1' });
    handlers.get('orders.updated')?.({ type: 'updated', orderId: '1', status: 'paid' });
  });

  await screen.findByText('1: paid');
});
```

## Suspense 与错误边界 {#suspense--error-boundary}

Suspense 通过 `useQuery` 上的 `suspense: true` 选项启用（不存在单独的 `useSuspenseQuery` hook）—— 它会将进行中的请求抛给最近的 `<Suspense>`，并将错误上报给最近的错误边界：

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
          {/* SuspenseUserCard calls useQuery({ queryKey: [...], queryFn, suspense: true }) or users.getUser.useQuery([userId], { suspense: true }) */}
          <SuspenseUserCard userId="1" />
        </Suspense>
      </ErrorBoundary>
    </TestProviders>
  );

  await waitFor(() => expect(screen.getByText('caught')).toBeInTheDocument());
});
```

Suspense 与错误边界测试用于验证生产环境所需的“优雅降级”路径。

## 缓存控制 {#cache-control}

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

设置 `defaults.staleTime: 0` 后，每次挂载都会重新请求 —— 非常适合用来断言“共请求了 N 次”，而不会受到缓存影响。

## `@omnitron-dev/netron-react/test` 的其他导出 {#additional-test-exports}

除 `TestNetronProvider`、`createTestClient` 和 `createMockService` 外，`/test` 子路径还导出了以下内容：

- `createWrapper(client?, testConfig?)` —— 返回一个围绕 `TestNetronProvider` 构建的 `renderHook` 包裹器。
- `createQueryKey(...parts)` —— 返回 `['test', ...parts]` 作为隔离的测试键（由于前缀为 `'test'`，它不会匹配 `useService` 的 `[serviceName, methodName, ...args]` 缓存键）。
- `expectLoading(result)`、`expectSuccess(result)`、`expectError(result)` —— 查询结果状态断言。
- `waitForQuery(timeout?)`、`advanceTimersAndFlush(ms)`、`nextTick()` —— 轻量级定时器辅助函数（注意：`waitForQuery` 是固定延迟而非轮询循环，`advanceTimersAndFlush` / `nextTick` 会等待 `setTimeout(resolve, 0)`，因此建议优先使用 Testing Library 的 `waitFor`，并在启用 `vi.useFakeTimers()` 时使用 Vitest 的 `vi.advanceTimersByTimeAsync(ms)`）。

## 表单测试模式 {#form-testing-pattern}

对于使用 `<Field>` + `SchemaProvider` 构建的表单：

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

`@testing-library/user-event` 会模拟真实的键盘 / 鼠标输入 —— 比 `fireEvent` 可靠得多。

## 路由测试 {#routing-tests}

对于使用 `react-router-dom` 的组件：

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

`MemoryRouter` 让你无需真实浏览器即可设置初始 URL 并检查历史记录。

## 使用 Playwright 进行端到端测试 {#e2e-with-playwright}

对于浏览器驱动的测试：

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

Playwright 端到端测试套件位于 `packages/prism/tests/e2e/` 和 `packages/netron-browser/tests/e2e/`。

## 最佳实践 {#best-practices}

- **在最外层包裹一次。** 构建一个包含所有 Provider（Prism + Netron 模拟 + Router）的 `TestProviders` 组件并复用它。
- **尽量通过 DOM 进行断言**，而非断言模拟对象的内部细节。当两者皆可用时，`screen.getByText(...)` 优于 `expect(mock).toHaveBeenCalled()`。
- **使用 `userEvent`，而非 `fireEvent`。** 真实的输入模拟能捕获更多缺陷。
- **异步用 `findBy`，同步用 `getBy`。** 不要在异步副作用完成前使用 `getBy`。
- **每个测试只验证一种行为。** 如果一个测试中有两个 `expect` 分别断言两个不同意图，请将其拆分。

## 反模式 {#anti-patterns}

- **直接模拟 `useService`。** 请使用 `TestNetronProvider` —— 它能保留完整的 hook 契约（加载中、错误、重新请求等）。
- **忽略 `act()` 警告。** 这意味着 React 的批处理超出了你的预期；请修复测试。
- **在单元测试中发起真实 `fetch`。** 请使用 `TestNetronProvider`。
- **在测试之间共享模拟状态。** 请在 `beforeEach` 中调用 `mockClear()` 或重新创建实例。

## 另请参阅 {#see-also}

- [测试概览](./index.md)
- [测试包](./testing-package.md)
- [集成模式](./integration.md)
- [Netron React 测试](../frontend/netron/testing.md) —— `TestNetronProvider` API
- [Prism 概览](../frontend/prism/index.md) —— `<PrismProvider>` 装配
