---
sidebar_position: 5
id: "zh/testing/react"
slug: "/zh/docs/testing/react"
title: "React 测试"
description: "测试调用 Netron 的 React 组件 —— TestNetronProvider 模式。"
locale: "zh"
canonicalId: "testing/react"
canonicalSha256: "4ed7376f317035a1"
---

# React 测试 {#react-testing}

基于 `netron-react` 构建的组件需要 RPC Mock；Prism 组件需要 `<PrismProvider>`。本页将通过可扩展的测试模式同时涵盖这两部分内容。

## TestNetronProvider + 多后端 {#testnetronprovider--multi-backend}

| Provider | 适用场景 |
| -------- | -------- |
| **`TestNetronProvider`**（来自 `@omnitron-dev/netron-react/test`） | 单后端测试 |
| **`MultiBackendProvider`**（来自 `@omnitron-dev/netron-react`，传入 Mock 客户端） | 多后端测试 |

`TestNetronProvider` 会（通过 `createTestClient`）构建一个 `NetronReactClient` 替代实例，用于拦截 RPC 调用并返回其 `mocks` 中的预设数据。

## 单后端 Mock {#single-backend-mock}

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

包含两个部分：

- **`testConfig.mocks`** — 一组 `MockResponse` 条目（`{ service, method, response?, error?, delay? }`）。测试客户端的 `invoke` 会按 `service.method` 进行匹配，并返回预设的 `response`（或抛出 `error`）。
- **`<TestNetronProvider testConfig={{ mocks }}>`** — 使用由测试客户端支持的 `NetronProvider` 包裹你的组件。

若需根据调用参数进行分支处理，请使用 **`createMockService<T>(implementations)`** 构建服务对象（异步方法，可为接口的任意子集），并将其注入为客户端的服务。

## 多后端 Mock {#multi-backend-mock}

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

直接使用生产环境的 `<MultiBackendProvider>` —— 只需提供一个满足相同路由契约的 Mock 多后端客户端即可。

## 配合 Prism 组件使用 {#with-prism-components}

Prism 组件需要 `<PrismProvider>` 来提供主题和消息提示（snackbar）宿主。在测试边界处统一包裹一次即可：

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

对于使用了区块组件（`<DataGridBlock>`、`<AuthBlock>` 等）的测试，此包裹器是必需的。

## 加载与错误状态 {#loading--error-states}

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

## 变更（Mutation）断言 {#mutation-assertions}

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

`useMutation` 在请求进行期间暴露的是 `isLoading`（而非 `isPending`），此外还提供 `isSuccess` / `isError` / `data`。

## 订阅 {#subscriptions}

对于由 `useSubscription` 消费的流式 RPC，可使用 `createMockService` 构建一个方法返回异步可迭代对象（async iterable）的服务，然后将其注入为客户端的服务：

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

生成器会按顺序产出每一项 —— 使用 `useSubscription` 的组件会在数据到达时实时接收到它们。

## Suspense 与错误边界 {#suspense--error-boundary}

Suspense 通过 `useQuery` 上的 `suspense: true` 选项启用（没有单独的 `useSuspenseQuery` Hook）—— 它会将进行中的请求抛给最近的 `<Suspense>`，并将错误上报给最近的错误边界（error boundary）：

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

Suspense 与错误边界测试能够验证生产环境所需的“优雅降级”路径。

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

设置 `defaults.staleTime: 0` 后，每次挂载都会重新获取数据 —— 这在断言“已获取 N 次”且不希望受缓存干扰时非常有用。

## `@omnitron-dev/netron-react/test` 的其他导出 {#additional-test-exports}

除了 `TestNetronProvider`、`createTestClient` 和 `createMockService` 之外，`/test` 子路径还导出：

- `createWrapper(client?, testConfig?)` — 返回一个围绕 `TestNetronProvider` 的 `renderHook` 包裹器。
- `createQueryKey(service, method, ...args)` — 构建用于缓存断言的标准化查询键。
- `expectLoading(result)`、`expectSuccess(result)`、`expectError(result)` — 查询结果状态断言函数。
- `waitForQuery(timeout?)`、`advanceTimersAndFlush(ms)`、`nextTick()` — 轻量级计时器辅助函数（注意：`waitForQuery` 是固定延迟而非轮询循环，而 `advanceTimersAndFlush` / `nextTick` 会等待 `setTimeout(resolve, 0)`，因此在启用 `vi.useFakeTimers()` 时，建议优先使用 Testing Library 的 `waitFor` 和 Vitest 的 `vi.advanceTimersByTimeAsync(ms)`）。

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

`@testing-library/user-event` 模拟真实的键盘/鼠标输入 —— 比 `fireEvent` 可靠得多。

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

`MemoryRouter` 允许你在没有真实浏览器的情况下设置初始 URL 并检查历史记录。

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

- **在顶层统一包裹。** 构建一个包含所有 Provider（Prism + Netron Mock + Router）的 `TestProviders` 组件并复用它。
- **尽可能通过 DOM 进行断言**，而不是深入 Mock 内部实现。当两者都可用时，`screen.getByText(...)` 优于 `expect(mock).toHaveBeenCalled()`。
- **使用 `userEvent`，而非 `fireEvent`。** 真实输入模拟能捕获更多 Bug。
- **异步使用 `findBy`，同步使用 `getBy`。** 不要在异步副作用完成前使用 `getBy`。
- **一个测试只测一种行为。** 如果一个测试中有两个 `expect` 断言两种不同的意图，请将其拆分。

## 反模式 {#anti-patterns}

- **直接 Mock `useService`。** 请使用 `TestNetronProvider` —— 它能保留完整的 Hook 契约（加载、错误、重新获取等）。
- **忽略 `act()` 警告。** 它们意味着 React 的批处理行为超出了你的预期；请修复该测试。
- **在单元测试中使用真实的 `fetch`。** 请使用 `TestNetronProvider`。
- **在多个测试间共享 Mock 状态。** 请在 `beforeEach` 中调用 `mockClear()` 或重新创建实例。

## 另请参阅 {#see-also}

- [测试概览](./index.md)
- [Testing 包](./testing-package.md)
- [集成模式](./integration.md)
- [Netron React 测试](../frontend/netron/testing.md) — `TestNetronProvider` API
- [Prism 概览](../frontend/prism/index.md) — `<PrismProvider>` 接线方式
