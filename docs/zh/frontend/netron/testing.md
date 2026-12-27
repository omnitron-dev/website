---
sidebar_position: 10
id: "zh/frontend/netron/testing"
slug: "/zh/docs/frontend/netron/testing"
title: "测试"
description: "TestNetronProvider、集成模式与确定性测试夹具。"
locale: "zh"
canonicalId: "frontend/netron/testing"
canonicalSha256: "239d51edac2924f8"
---

# 测试 {#testing}

netron-react 内置了测试工具（位于 `@omnitron-dev/netron-react/test` 下），让你无需真实后端即可驱动组件运行。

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

无真实传输层——`TestNetronProvider` 会通过 `createTestClient` 构建一个测试客户端，其 `invoke` 调用会被 `mocks` 数组拦截。各 Hook 的行为保持一致（`useQuery`、`useMutation`、`useService`）。

每个 mock 条目都是一个 `MockResponse`：`{ service, method, response?, error?, delay? }`。提供 `error` 可使匹配的调用 reject，提供 `delay` 可模拟延迟。

## 自定义 Mock 响应 {#custom-mock-responses}

`mocks` 中的每个条目都会为单个 `service.method` 返回一个**静态** `response`。若要根据参数进行分支处理，请覆写客户端的 `invoke`——它只是一个普通方法。`createMockService` 可以构建一个由异步方法实现组成的对象，供你分发调用：

```tsx
import { createTestClient, createMockService, TestNetronProvider }
  from '@omnitron-dev/netron-react/test';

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

`createMockService(implementations)` 返回一个包含异步方法的普通对象。它**不会**自动挂载到 Provider 中——需要像上面那样通过 `invoke` 分发调用（或者传入 `vi.fn()` 实现以便断言调用情况）。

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

为单个 mock 配置 `delay`（或通过 `testConfig.defaultDelay` 配置），可以让你在响应完成前对中间加载状态进行断言。

## 多后端测试 {#multi-backend-tests}

对于多后端应用，请在测试配置中围绕一个 mock 多后端客户端构建 `MultiBackendProvider`——测试工具集聚焦于单客户端路径；多后端 Hook（`useBackendService` 等）会从你提供的任意 `<MultiBackendProvider>` 中读取数据。

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

关于 mock 客户端必须满足的生产环境 `MultiBackendProvider` API，请参阅[多后端](./multi-backend.md)。

## 测试中的缓存控制 {#cache-control-in-tests}

```tsx
import { createTestClient, TestNetronProvider }
  from '@omnitron-dev/netron-react/test';

const client = createTestClient({
  mocks:  [{ service: 'users', method: 'getUser', response: user }],
  config: { cache: { staleTime: 0, cacheTime: 0 } },   // disable cache for predictability
});

render(<TestNetronProvider client={client}><App /></TestNetronProvider>);
```

`createTestClient(config?)` 用于构建客户端；可通过 `config` 传入缓存调优参数。当 `staleTime: 0` 时，每次挂载都会重新请求——这在断言“已请求 N 次”而无需担心缓存干扰时非常有用。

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

对客户端的 `invoke` 进行 spy 监听，即可断言 mutation 是否以正确的参数触发——代理层会调用 `invoke(service, method, args)`：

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

`useMutation` 会在请求进行期间暴露 `isLoading`（以及 `isSuccess` / `isError` / `data`）。

## Suspense 与错误边界测试 {#suspense--error-boundary-tests}

Suspense 对应 `useQuery` 上的 `suspense: true` 选项——它会使 Hook 将进行中的请求抛出给最近的 `<Suspense>`，并将错误向上传递至最近的错误边界：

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

如需更高置信度的验证，可将测试指向正在运行的 Titan 开发服务器：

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

配合 omnitron 守护进程的 `test` 技术栈运行：

```bash
omnitron stack start my-project test
pnpm test:integration
omnitron stack stop my-project test
```

## 确定性时钟 {#deterministic-clock}

针对时间敏感的行为（`refetchInterval`、重试、防抖）：

```tsx
import { render, screen } from '@testing-library/react';
import { createTestClient, advanceTimersAndFlush }
  from '@omnitron-dev/netron-react/test';

vi.useFakeTimers();

const client = createTestClient({ /* ... */ });
render(<NetronProvider client={client}><Polling /></NetronProvider>);

await screen.findByText('initial');

await advanceTimersAndFlush(30_000);    // trigger refetch interval + flush microtasks

await screen.findByText('refreshed');

vi.useRealTimers();
```

`advanceTimersAndFlush(ms)` 会推进 vitest 的伪造定时器并刷新待处理的微任务；`nextTick()` 会等待单个 tick。

## 最佳实践 {#best-practices}

- **按测试文件编写 Mock**，而非全局共享。跨测试共享 mock 会导致执行顺序依赖。
- 如果在多个 `it` 用例块间共享 mock，请在 `beforeEach` 中**重置 Mock**（`vi.clearAllMocks()`）。
- **同时断言调用与 UI**。仅调用了 mock 并不足以证明功能正常，用户可见的渲染结果才是关键。
- 在测试中设置 **`staleTime: 0`** 以保证可预测性。
- **每个行为对应一个测试**，而不是每个方法一个测试。“显示加载中，然后显示数据”与“失败时显示错误”是两个独立的测试。
- 关键主路径使用**集成测试**；边界情况使用带 mock 的单元测试。

## 反模式 {#anti-patterns}

- **直接 mock `fetch`。** 这会绕过客户端逻辑；请改用 `TestNetronProvider`。
- **跨测试共享陈旧的 mock。** 会造成状态泄漏，引发难以排查的随机失败。
- **测试实现细节。** “调用了 `cache.set`”这类断言很脆弱；“显示更新后的值”才足够稳健。
- **在单元测试中连接真实后端。** 速度慢、稳定性差且难以构造测试数据——请将其留给集成测试套件。

## 另请参阅 {#see-also}

- [netron-react](./react.md) — 待测试的 Hook
- [多后端](./multi-backend.md) — `MultiBackendProvider`
- [缓存](./caching.md) — 测试中的 `staleTime` 调优
