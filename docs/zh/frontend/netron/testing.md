---
sidebar_position: 10
id: "zh/frontend/netron/testing"
slug: "/zh/docs/frontend/netron/testing"
title: "测试"
description: "TestNetronProvider、集成模式与确定性测试夹具。"
locale: "zh"
canonicalId: "frontend/netron/testing"
canonicalSha256: "23f559c95b0d2b2c"
---

# 测试 {#testing}

`netron-react` 提供了测试工具（位于 `@omnitron-dev/netron-react/test`），使你无需真实后端即可驱动组件。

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

无需真实传输层——`TestNetronProvider` 会通过 `createTestClient` 构建一个测试客户端，其 `invoke` 调用会被 `mocks` 数组拦截。各 Hook（`useQuery`、`useMutation`、`useService`）的行为完全一致。

每个 mock 条目都是一个 `MockResponse`：`{ service, method, response?, error?, delay? }`。提供 `error` 可使匹配的调用 reject，提供 `delay` 则用于模拟延迟。

`TestNetronProvider` / `createTestClient` 的关键细节：
- 当省略 `client` 时，`TestNetronProvider` 会在每次渲染时创建一个**新的** `createTestClient(testConfig)`——只要测试会触发重渲染且期望保留查询缓存状态，就应传入一个稳定的 `client` prop。
- `mocks` 中重复的 `service.method` 条目会在查找映射中覆盖先前的条目（如需按顺序返回不同响应，请自定义覆写 `client.invoke`）。
- `mock.delay` 不监听 `AbortSignal`，且 `createTestClient` 仅拦截 `invoke`（不拦截 `subscribe`）。

`@omnitron-dev/netron-react/test` 还导出了 `createWrapper(client?, testConfig?)`（一个 `renderHook` 包装器）、`createQueryKey(...parts)`（在头部添加 `'test'`，返回 `['test', ...parts]` 以生成隔离的测试键），以及查询状态辅助函数 `expectLoading(result)`、`expectSuccess(result)` 和 `expectError(result)`。

## 自定义 mock 响应 {#custom-mock-responses}

`mocks` 中的每个条目都会针对单个 `service.method` 返回一个**静态的** `response`。如需根据参数分支处理，只需覆写客户端的 `invoke`——它本身就是一个普通方法。`createMockService` 可以构建一个包含异步方法实现的对象供你分发调用：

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

`createMockService(implementations)` 返回一个包含异步方法的普通对象。它**不会**自动接入 Provider——请按上述方式通过 `invoke` 分发调用（或传入 `vi.fn()` 实现以便对调用进行断言）。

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

为单个 mock 配置 `delay`（或使用 `testConfig.defaultDelay`），可让你在响应落地前对中间的加载状态进行断言。

## 多后端测试 {#multi-backend-tests}

对于多后端应用，请在测试配置中围绕模拟的多后端客户端构建 `MultiBackendProvider`——测试工具主要面向单客户端路径；多后端 Hook（`useBackendService` 等）会从你提供的任意 `<MultiBackendProvider>` 中读取上下文。

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

关于模拟客户端必须满足的生产环境 `MultiBackendProvider` API，请参阅[多后端](./multi-backend.md)。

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

`createTestClient(config?)` 用于构建客户端；请将 `staleTime` 和 `cacheTime` 等查询默认值传入 `config.defaults`（而非用于配置 `maxEntries`、`maxConcurrent` 和 `maxQueued` 等容量限制的 `config.cache`）。将 `staleTime` 设为 `0` 时，每次挂载都会重新发起请求——这非常适合用来断言“请求了 N 次”，避免缓存带来意外干扰。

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

## 变更断言 {#mutation-assertions}

监听客户端的 `invoke` 方法，以断言变更操作使用了正确的参数触发——代理会调用 `invoke(service, method, args)`：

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

在变更请求进行期间，`useMutation` 会暴露 `isLoading`（以及 `isSuccess` / `isError` / `data`）。

## Suspense 与错误边界测试 {#suspense--error-boundary-tests}

Suspense 对应 `useQuery` 上的 `suspense: true` 选项——它会使该 Hook 将进行中的请求抛给最近的 `<Suspense>`，并将错误上报至最近的错误边界：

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
          {/* SuspenseUserCard calls useQuery({ queryKey: [...], queryFn, suspense: true }) or users.getUser.useQuery([userId], { suspense: true }) */}
          <SuspenseUserCard userId="1" />
        </Suspense>
      </ErrorBoundary>
    </TestNetronProvider>
  );

  return waitFor(() => expect(screen.getByText('caught')).toBeInTheDocument());
});
```

## 针对真实后端的集成测试 {#integration-tests-against-a-real-backend}

为获得更高的测试置信度，可将测试指向正在运行的 Titan 开发服务器：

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

与 `omnitron` 守护进程的 `test` 服务栈并行运行：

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

当启用 `vi.useFakeTimers()` 时，优先使用 `vi.advanceTimersByTimeAsync(ms)`（旧版辅助函数 `advanceTimersAndFlush(ms)` 和 `nextTick()` 会等待 `setTimeout(..., 0)`，如果 `setTimeout` 被 mock 则会卡死；同理，`waitForQuery(timeout)` 是固定计时器延迟而非轮询辅助函数，因此断言请使用 Testing Library 的 `waitFor` / `findBy*`）。

## 最佳实践 {#best-practices}

- **按测试文件独立配置 mock**，而非全局配置。跨测试共享 mock 会导致执行顺序依赖。
- **重置 mock**：如果需要在多个 `it` 块之间共享 mock，请在 `beforeEach` 中执行 `vi.clearAllMocks()`。
- **同时断言调用与 UI**。仅验证 mock 被调用并不足够，用户可见的结果才是最终依据。
- 在测试中使用 **`staleTime: 0`** 以保证可预测性。
- **每个测试对应一种行为**，而非对应单个方法。“先显示加载中，再显示数据”与“失败时显示错误”应当分为两个测试。
- **集成测试**用于覆盖核心正常路径；带 mock 的单元测试用于覆盖边界情况。

## 反模式 {#anti-patterns}

- **直接 mock `fetch`。** 这会绕过客户端逻辑；请改用 `TestNetronProvider`。
- **跨测试共享陈旧的 mock。** 这会导致状态泄漏和难以排查的失败。
- **测试实现细节。** 断言“调用了 `cache.set`”非常脆弱，而断言“显示更新后的值”才足够稳健。
- **在单元测试中使用真实后端。** 速度慢、不稳定且难以构造测试数据——请将其留给集成测试套件。

## 另请参阅 {#see-also}

- [netron-react](./react.md) — 被测 Hook
- [多后端](./multi-backend.md) — `MultiBackendProvider`
- [缓存](./caching.md) — 测试中的 `staleTime` 调优
