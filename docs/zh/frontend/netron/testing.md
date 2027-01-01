---
sidebar_position: 10
id: "zh/frontend/netron/testing"
slug: "/zh/docs/frontend/netron/testing"
title: "测试"
description: "TestNetronProvider、集成测试模式与确定性测试夹具。"
locale: "zh"
canonicalId: "frontend/netron/testing"
canonicalSha256: "c8b484a3165e4eff"
---

# 测试 {#testing}

netron-react 提供了一套测试工具（位于 `@omnitron-dev/netron-react/test`），使您无需真实后端即可驱动组件运行。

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

无需真实传输层——`TestNetronProvider` 会构建一个测试客户端（通过 `createTestClient`），其 `invoke` 调用会被 `mocks` 数组拦截。各 Hook 的行为保持完全一致（`useQuery`、`useMutation`、`useService`）。

每个 Mock 条目都是一个 `MockResponse`：`{ service, method, response?, error?, delay? }`。提供 `error` 可使匹配的调用进入 reject 状态，提供 `delay` 则可模拟网络延迟。

`TestNetronProvider` / `createTestClient` 的关键细节：
- 当省略 `client` 时，`TestNetronProvider` 会在每次渲染时创建一个**新的** `createTestClient(testConfig)`——每当测试会触发重新渲染且期望保留查询缓存状态时，请传入稳定的 `client` prop。
- `mocks` 中重复的 `service.method` 条目会在查找映射中覆盖先前的条目（如需按顺序返回不同响应，请自定义覆盖 `client.invoke`）。
- `mock.delay` 不会监听 `AbortSignal`，且 `createTestClient` 仅拦截 `invoke`（不拦截 `subscribe`；直接 Mock `client.subscribe(event, handler, observer?)` 时，请在触发事件前先调用 `observer?.onStatus?.({ status: 'accepted', generation: 1 })`）。

`@omnitron-dev/netron-react/test` 还导出了 `createWrapper(client?, testConfig?)`（用于 `renderHook` 的包装器）、`createQueryKey(...parts)`（在头部添加 `'test'`，返回 `['test', ...parts]` 以生成隔离的测试缓存键），以及查询状态辅助函数 `expectLoading(result)`、`expectSuccess(result)` 和 `expectError(result)`。

## 自定义 Mock 响应 {#custom-mock-responses}

`mocks` 中的每个条目都会为单个 `service.method` 返回一个**静态** `response`。若要根据参数进行分支处理，可直接覆盖客户端的 `invoke`——它就是一个普通方法。`createMockService` 可以构建一个包含异步方法实现的对象，供您按需分发调用：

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

`createMockService(implementations)` 返回一个包含异步方法的普通对象。它**不会**自动接入 Provider——您需要像上面那样通过 `invoke` 分发到该对象（或者传入 `vi.fn()` 实现，以便对调用进行断言）。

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

针对单个 Mock 设置 `delay`（或使用 `testConfig.defaultDelay`），可让您在响应完成前断言中间加载状态。

## 多后端测试 {#multi-backend-tests}

对于多后端应用，请在测试配置中围绕一个 Mock 多后端客户端构建 `MultiBackendProvider`——内置测试工具专注于单客户端路径；多后端 Hook（如 `useBackendService` 等）会从您提供的任意 `<MultiBackendProvider>` 中读取上下文。

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

请参阅[多后端](./multi-backend.md)，了解 Mock 客户端必须满足的生产环境 `MultiBackendProvider` API。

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

`createTestClient(config?)` 用于构建客户端；请在 `config.defaults` 下传入 `staleTime` 和 `cacheTime` 等查询默认值（而非 `config.cache`，后者用于配置 `maxEntries`、`maxConcurrent` 和 `maxQueued` 等容量限制）。设置 `staleTime: 0` 后，每次挂载都会重新请求数据——非常适合用于断言“已请求 N 次”而避免缓存干扰。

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

## 变更（Mutation）断言 {#mutation-assertions}

监听客户端的 `invoke` 方法，即可断言变更操作是否以正确的参数触发——代理会调用 `invoke(service, method, args)`：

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

Suspense 对应 `useQuery` 上的 `suspense: true` 选项——它会使该 Hook 将进行中的请求抛出至最近的 `<Suspense>`，并将错误上抛至最近的错误边界：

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

为了获得更高的测试可信度，可以将测试指向正在运行的 Titan 开发服务器：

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

与 omnitron 守护进程的 `test` 栈一同运行：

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

当启用 `vi.useFakeTimers()` 时，优先使用 `vi.advanceTimersByTimeAsync(ms)`（旧版辅助函数 `advanceTimersAndFlush(ms)` 和 `nextTick()` 会等待 `setTimeout(..., 0)`，若 `setTimeout` 已被 Mock 则会导致阻塞；同理，`waitForQuery(timeout)` 是一个固定定时器延迟而非轮询辅助函数，因此断言时请使用 Testing Library 的 `waitFor` / `findBy*`）。

## 最佳实践 {#best-practices}

- **按测试文件定义 Mock**，而非全局共享。跨测试共享 Mock 会导致执行顺序依赖。
- **重置 Mock**：如果在多个 `it` 块之间共享 Mock，请在 `beforeEach` 中调用 `vi.clearAllMocks()`。
- **同时断言调用与 UI**。仅仅调用了 Mock 并不足以证明正确性，用户可见的渲染结果才是最终依据。
- 在测试中设置 **`staleTime: 0`**，以确保行为可预测。
- **每个测试聚焦一种行为**，而非按方法划分。“先显示加载态，再显示数据”与“失败时显示错误”应拆分为两个测试。
- 核心正常路径使用**集成测试**；边界情况使用带 Mock 的单元测试。

## 反模式 {#anti-patterns}

- **直接 Mock `fetch`。** 这会绕过客户端逻辑，请改用 `TestNetronProvider`。
- **跨测试共享未清理的旧 Mock。** 会引发状态泄漏以及难以排查的随机失败。
- **测试实现细节。** 验证“调用了 `cache.set`”十分脆弱，验证“显示更新后的值”才足够稳健。
- **在单元测试中使用真实后端。** 这会导致测试缓慢、不稳定且难以构造测试数据——请将真实后端保留给集成测试套件。

## 另请参阅 {#see-also}

- [netron-react](./react.md) — 被测 Hook 说明
- [多后端](./multi-backend.md) — `MultiBackendProvider`
- [缓存](./caching.md) — 测试中的 `staleTime` 调优
