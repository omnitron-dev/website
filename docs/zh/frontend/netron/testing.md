---
sidebar_position: 10
id: "zh/frontend/netron/testing"
slug: "/zh/docs/frontend/netron/testing"
title: "测试"
description: "TestNetronProvider、集成模式与确定性测试夹具。"
locale: "zh"
canonicalId: "frontend/netron/testing"
canonicalSha256: "68d7181aa4b402dd"
---

# 测试 {#testing}

netron-react 内置了一套测试工具（位于 `@omnitron-dev/netron-react/test` 下），可让你在不依赖真实后端的情况下驱动组件进行测试。

## `TestNetronProvider` {#testnetronprovider}

```tsx
import { TestNetronProvider } from '@omnitron-dev/netron-react/test';
import { render, screen } from '@testing-library/react';

render(
  <TestNetronProvider
    testConfig={{
      mocks: [
        { service: 'users', method: 'getUser', response: { id: '1', email: 'a@b.c' } },
        { service: 'users', method: 'list',    response: [{ id: '1', email: 'a@b.c' }] },
      ],
    }}
  >
    <UserCard userId="1" />
  </TestNetronProvider>
);

await screen.findByText('a@b.c');
```

无需真实传输层——`TestNetronProvider` 会（通过 `createTestClient`）创建一个测试客户端，其 `invoke` 调用会被 `mocks` 数组拦截。各 Hook 的行为保持完全一致（`useQuery`、`useMutation`、`useService`）。

每个模拟项都是一个 `MockResponse`：`{ service, method, response?, error?, delay? }`。提供 `error` 可使匹配的调用返回拒绝（reject），提供 `delay` 则可模拟网络延迟。

## 自定义模拟响应 {#custom-mock-responses}

`mocks` 中的每一项都会为某个 `service.method` 返回**静态**的 `response`。如果需要根据参数进行分支处理，可以覆盖客户端的 `invoke`——它只是一个普通方法。`createMockService` 会构建一个包含异步方法实现的对象，供你进行分发调用：

```tsx
import { createTestClient, createMockService, TestNetronProvider }
  from '@omnitron-dev/netron-react/test';
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

const usersMock = createMockService<UserService>({
  getUser: async (id: string) => {
    if (id === 'missing') {
      throw new TitanError({ code: ErrorCode.NOT_FOUND, message: 'not found' });
    }
    return { id, email: `${id}@example.com` };
  },
});

const client = createTestClient();
// Dispatch every call to the mock service object:
client.invoke = (async (_service, method, args) =>
  (usersMock as Record<string, (...a: unknown[]) => Promise<unknown>>)[method](...args)
) as typeof client.invoke;

render(
  <TestNetronProvider client={client}>
    <UserCard userId="missing" />
  </TestNetronProvider>
);
```

`createMockService(implementations)` 返回一个包含异步方法的普通对象。它**不会**自动绑定到 Provider 中——请如上所示通过 `invoke` 进行分发（或者传入 `vi.fn()` 实现，以便对调用进行断言）。

## 模拟延迟 {#mock-latency}

```tsx
render(
  <TestNetronProvider
    testConfig={{
      mocks: [
        { service: 'orders', method: 'getOrder', response: order, delay: 100 },
      ],
    }}
  >
    <OrderCard orderId="1" />
  </TestNetronProvider>
);
```

为单个模拟项配置 `delay`（或使用 `testConfig.defaultDelay`），可让你在响应完成之前对中间加载状态进行断言。

## 多后端测试 {#multi-backend-tests}

对于多后端应用，可以在测试配置中基于模拟的多后端客户端构建一个 `MultiBackendProvider`——测试工具主要针对单客户端路径；而多后端 Hook（`useBackendService` 等）会从你提供的任意 `<MultiBackendProvider>` 中读取上下文。

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

请参阅[多后端](./multi-backend.md)，了解模拟客户端必须满足的生产环境 `MultiBackendProvider` API。

## 测试中的缓存控制 {#cache-control-in-tests}

```tsx
import { createTestClient, TestNetronProvider }
  from '@omnitron-dev/netron-react/test';

const client = createTestClient({
  mocks:  [{ service: 'users', method: 'getUser', response: user }],
  config: { defaults: { staleTime: 0, cacheTime: 0 } },   // disable cache for predictability
});

render(<TestNetronProvider client={client}><App /></TestNetronProvider>);
```

`createTestClient(config?)` 用于构建客户端；请将 `staleTime` 和 `cacheTime` 等查询默认配置传入 `config.defaults`（而不是 `config.cache`，后者用于配置 `maxEntries`、`maxConcurrent` 和 `maxQueued` 等容量限制）。当 `staleTime: 0` 时，每次挂载都会重新获取数据——这在断言“已获取 N 次”且不希望受缓存意外干扰时非常有用。

## 加载与错误状态 {#loading--error-states}

```tsx
import { render, screen } from '@testing-library/react';
import { TestNetronProvider } from '@omnitron-dev/netron-react/test';
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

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

it('shows error on failure', async () => {
  render(
    <TestNetronProvider
      testConfig={{
        mocks: [{
          service: 'users',
          method:  'getUser',
          error:   new TitanError({ code: ErrorCode.NOT_FOUND }),
        }],
      }}
    >
      <UserCard userId="1" />
    </TestNetronProvider>
  );

  await screen.findByText(/not found/i);
});
```

## Mutation 断言 {#mutation-assertions}

监听（spy）客户端的 `invoke` 方法，即可断言某次 mutation 是否以正确的参数触发——代理层会调用 `invoke(service, method, args)`：

```tsx
it('calls invite on submit', async () => {
  const user   = userEvent.setup();
  const client = createTestClient({
    mocks: [{ service: 'users', method: 'invite', response: { id: 'new', email: 'x@y.z' } }],
  });
  const invokeSpy = vi.spyOn(client, 'invoke');

  render(
    <TestNetronProvider client={client}>
      <InviteForm />
    </TestNetronProvider>
  );

  await user.type(screen.getByLabelText('Email'), 'x@y.z');
  await user.click(screen.getByRole('button', { name: 'Invite' }));

  await waitFor(() => {
    expect(invokeSpy).toHaveBeenCalledWith('users', 'invite', ['x@y.z'], expect.anything());
  });
});
```

`useMutation` 在 mutation 执行期间会暴露 `isLoading`（以及 `isSuccess` / `isError` / `data`）。

## Suspense 与错误边界测试 {#suspense--error-boundary-tests}

Suspense 对应 `useQuery` 中的 `suspense: true` 选项——它会让 Hook 将正在进行的请求抛出至最近的 `<Suspense>`，并将错误向上传递至最近的错误边界：

```tsx
it('falls back to error boundary on render error', () => {
  render(
    <TestNetronProvider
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
    </TestNetronProvider>
  );

  return waitFor(() => expect(screen.getByText('caught')).toBeInTheDocument());
});
```

## 针对真实后端的集成测试 {#integration-tests-against-a-real-backend}

若需更高的测试置信度，可将测试指向正在运行的 Titan 开发服务器：

```tsx
import { NetronReactClient, NetronProvider } from '@omnitron-dev/netron-react';

const realClient = new NetronReactClient({
  url:       process.env.TEST_API_URL ?? 'http://localhost:3001',
  transport: 'http',
});

beforeAll(async () => {
  await realClient.connect();
  // Seed test data via direct RPC
  await realClient.invoke('test-utils', 'reset', []);
});

afterAll(() => realClient.disconnect());

it('full flow', async () => {
  render(<NetronProvider client={realClient}><SignInForm /></NetronProvider>);
  // ...
});
```

配合 omnitron 守护进程的 `test` 栈一起运行：

```bash
omnitron stack start my-project test
pnpm test:integration
omnitron stack stop my-project test
```

## 确定性时钟 {#deterministic-clock}

对于时间敏感的行为（`refetchInterval`、重试、防抖）：

```tsx
import { render, screen } from '@testing-library/react';
import { createTestClient, TestNetronProvider }
  from '@omnitron-dev/netron-react/test';

vi.useFakeTimers();

const client = createTestClient({ /* ... */ });
render(<TestNetronProvider client={client}><Polling /></TestNetronProvider>);

await vi.waitFor(() => expect(screen.getByText('initial')).toBeInTheDocument());

// Use Vitest's async timer advancement under fake timers — the package helper
// `advanceTimersAndFlush` awaits a real `setTimeout(resolve, 0)`, which stalls
// when `setTimeout` itself is faked.
await vi.advanceTimersByTimeAsync(30_000);

await vi.waitFor(() => expect(screen.getByText('refreshed')).toBeInTheDocument());

vi.useRealTimers();
```

在启用 `vi.useFakeTimers()` 时，优先使用 `vi.advanceTimersByTimeAsync(ms)`（旧版的 `advanceTimersAndFlush(ms)` 和 `nextTick()` 辅助函数会等待 `setTimeout(..., 0)`，如果 `setTimeout` 被模拟就会发生卡死；同样地，`waitForQuery(timeout)` 是一个固定定时器延迟而非轮询辅助函数，因此请使用 Testing Library 的 `waitFor` / `findBy*` 进行断言）。

## 最佳实践 {#best-practices}

- **按测试文件进行模拟**，不要全局模拟。在多个测试间共享模拟会导致执行顺序依赖。
- 如果在多个 `it` 块之间共享模拟，请在 `beforeEach` 中**重置模拟**（`vi.clearAllMocks()`）。
- **同时断言调用与 UI**。仅调用了模拟对象并不足以证明逻辑正确，用户可见的界面结果才是关键。
- 在测试中设置 **`staleTime: 0`**，以保证行为可预测。
- **每个测试只验证一种行为**，而非针对单个方法测试。“显示加载中，随后显示数据”与“失败时显示错误”应当分为两个测试。
- 关键正常路径使用**集成测试**；边界情况则使用带模拟对象的单元测试。

## 反模式 {#anti-patterns}

- **直接模拟 `fetch`。** 这会绕过客户端逻辑；请使用 `TestNetronProvider`。
- **在多个测试间共享过时的模拟状态。** 会导致状态泄漏和难以排查的随机失败。
- **测试实现细节。** 断言“调用了 `cache.set`”十分脆弱；断言“显示了更新后的值”才稳健。
- **在单元测试中使用真实后端。** 速度慢、不稳定且难以构造测试数据——请将其留给集成测试套件。

## 另请参阅 {#see-also}

- [netron-react](./react.md) — 待测试的 Hooks
- [多后端](./multi-backend.md) — `MultiBackendProvider`
- [缓存](./caching.md) — 用于测试的 `staleTime` 调优
