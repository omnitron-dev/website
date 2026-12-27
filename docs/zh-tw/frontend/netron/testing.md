---
sidebar_position: 10
id: "zh-tw/frontend/netron/testing"
slug: "/zh-tw/docs/frontend/netron/testing"
title: "測試"
description: "TestNetronProvider、整合測試模式與確定性測試夾具。"
locale: "zh-tw"
canonicalId: "frontend/netron/testing"
canonicalSha256: "239d51edac2924f8"
---

# 測試 {#testing}

netron-react 隨附測試公用程式（位於 `@omnitron-dev/netron-react/test`），讓您無需真實後端即可驅動元件。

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

不需使用真實傳輸層 — `TestNetronProvider` 會建立一個測試用戶端（透過 `createTestClient`），其 `invoke` 呼叫會由 `mocks` 陣列攔截。Hook 的行為完全相同（`useQuery`、`useMutation`、`useService`）。

每個模擬項目都是一個 `MockResponse`：`{ service, method, response?, error?, delay? }`。提供 `error` 可使符合的呼叫遭到拒絕（reject），提供 `delay` 則可模擬網路延遲。

## 自訂模擬回應 {#custom-mock-responses}

`mocks` 中的每個項目都會針對單一 `service.method` 回傳**靜態的** `response`。若要根據參數進行分支處理，請覆寫用戶端的 `invoke` — 它是一個純粹的方法。`createMockService` 會建立一個包含非同步方法實作的物件，供您分派呼叫：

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

`createMockService(implementations)` 會回傳一個包含非同步方法的純物件。它**不會**自動連結至 Provider — 請如上所示透過 `invoke` 分派給它（或傳入 `vi.fn()` 實作，以便對呼叫進行斷言）。

## 模擬延遲 {#mock-latency}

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

個別模擬項目的 `delay`（或 `testConfig.defaultDelay`）可讓您在回應確定前，對中間的載入狀態進行斷言。

## 多後端測試 {#multi-backend-tests}

對於多後端應用程式，請在測試設定中圍繞模擬的多後端用戶端建立 `MultiBackendProvider` — 測試公用程式專注於單一用戶端路徑；多後端 Hook（`useBackendService` 等）會從您提供的任何 `<MultiBackendProvider>` 讀取資料。

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

請參閱[多後端](./multi-backend.md)，了解模擬用戶端必須符合的正式環境 `MultiBackendProvider` API。

## 測試中的快取控制 {#cache-control-in-tests}

```tsx
import { createTestClient, TestNetronProvider }
  from '@omnitron-dev/netron-react/test';

const client = createTestClient({
  mocks:  [{ service: 'users', method: 'getUser', response: user }],
  config: { cache: { staleTime: 0, cacheTime: 0 } },   // disable cache for predictability
});

render(<TestNetronProvider client={client}><App /></TestNetronProvider>);
```

`createTestClient(config?)` 會建立用戶端；請透過 `config` 傳遞快取調整設定。將 `staleTime` 設為 `0`（`staleTime: 0`）時，每次掛載都會重新擷取 — 這在斷言「已擷取 N 次」時非常實用，可避免非預期的快取影響。

## 載入與錯誤狀態 {#loading--error-states}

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

## Mutation 斷言 {#mutation-assertions}

監視（Spy）用戶端的 `invoke`，以斷言變更操作（mutation）是否以正確的參數觸發 — 代理物件會呼叫 `invoke(service, method, args)`：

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

`useMutation` 會在變更操作執行期間公開 `isLoading`（以及 `isSuccess` / `isError` / `data`）。

## Suspense 與錯誤邊界測試 {#suspense--error-boundary-tests}

Suspense 即為 `useQuery` 上的 `suspense: true` 選項 — 它會使 Hook 將進行中的擷取動作拋給最近的 `<Suspense>`，並將錯誤向上呈報至最近的錯誤邊界（error boundary）：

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

## 針對真實後端的整合測試 {#integration-tests-against-a-real-backend}

為了獲得更高的測試信心，可將測試指向正在執行的 Titan 開發伺服器：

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

搭配 omnitron 守護程序的 `test` 堆疊執行：

```bash
omnitron stack start my-project test
pnpm test:integration
omnitron stack stop my-project test
```

## 確定性時鐘 {#deterministic-clock}

針對時間敏感的行為（`refetchInterval`、重試、防彈跳（debounce））：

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

`advanceTimersAndFlush(ms)` 會推進 vitest 假計時器並清空待處理的微任務；`nextTick()` 則會等待單一 tick。

## 最佳實踐 {#best-practices}

- **依測試檔案進行模擬**，而非全域模擬。跨測試共用模擬會導致執行順序相依性。
- 若您在多個 `it` 區塊之間共用模擬，請在 `beforeEach` 中**重設模擬**（`vi.clearAllMocks()`）。
- **同時斷言呼叫與 UI**。僅呼叫模擬並不足以作為證明；使用者可見的結果才是關鍵。
- 在測試中設定 **`staleTime: 0`** 以確保可預測性。
- **每個行為一個測試**，而非每個方法一個測試。「先顯示載入中，再顯示資料」與「失敗時顯示錯誤」應為兩個獨立測試。
- 使用**整合測試**驗證關鍵正常路徑；使用搭配模擬的**單元測試**處理邊界情況。

## 反模式 {#anti-patterns}

- **直接模擬 `fetch`。** 這會繞過用戶端邏輯；請改用 `TestNetronProvider`。
- **跨測試共用過時的模擬。** 這會導致狀態外洩與難以排查的失敗。
- **測試實作細節。** 斷言「呼叫了 `cache.set`」非常脆弱；斷言「顯示更新後的值」才具穩健性。
- **在單元測試中使用真實後端。** 執行緩慢、不穩定且難以預先植入測試資料 — 請保留給整合測試套件使用。

## 延伸閱讀 {#see-also}

- [netron-react](./react.md) — 受測的 Hook
- [多後端](./multi-backend.md) — `MultiBackendProvider`
- [快取](./caching.md) — 用於測試的 `staleTime` 調整
