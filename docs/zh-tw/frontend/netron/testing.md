---
sidebar_position: 10
id: "zh-tw/frontend/netron/testing"
slug: "/zh-tw/docs/frontend/netron/testing"
title: "測試"
description: "TestNetronProvider、整合模式與確定性測試夾具。"
locale: "zh-tw"
canonicalId: "frontend/netron/testing"
canonicalSha256: "68d7181aa4b402dd"
---

# 測試 {#testing}

netron-react 提供測試公用程式（位於 `@omnitron-dev/netron-react/test`），讓你在沒有真實後端的情況下驅動元件。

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

不需要真實傳輸層——`TestNetronProvider` 會（透過 `createTestClient`）建立一個測試用戶端，其 `invoke` 會被 `mocks` 陣列攔截。Hook 的行為完全相同（`useQuery`、`useMutation`、`useService`）。

每個模擬項目都是一個 `MockResponse`：`{ service, method, response?, error?, delay? }`。提供 `error` 可讓符合的呼叫拒絕（reject），提供 `delay` 則可模擬延遲。

## 自訂模擬回應 {#custom-mock-responses}

`mocks` 中的每個項目會針對單一 `service.method` 回傳**靜態的** `response`。若要依據引數進行分支處理，請覆寫用戶端的 `invoke`——它只是一般的方法。`createMockService` 會建立一個包含非同步方法實作的物件，供你分派呼叫：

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

`createMockService(implementations)` 會回傳一個包含非同步方法的一般物件。它**不會**自動連結至提供者——請如上透過 `invoke` 分派至該物件（或傳入 `vi.fn()` 實作以便對呼叫進行斷言）。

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

針對個別模擬項目的 `delay`（或 `testConfig.defaultDelay`）可讓你在回應確定前，對中間的載入狀態進行斷言。

## 多後端測試 {#multi-backend-tests}

對於多後端應用程式，請在測試設定中圍繞模擬的多後端用戶端建構一個 `MultiBackendProvider`——測試公用程式專注於單一用戶端路徑；多後端 Hook（`useBackendService` 等）會從你提供的任何 `<MultiBackendProvider>` 讀取。

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

請參閱[多後端](./multi-backend.md)，了解模擬用戶端必須滿足的正式環境 `MultiBackendProvider` API。

## 測試中的快取控制 {#cache-control-in-tests}

```tsx
import { createTestClient, TestNetronProvider }
  from '@omnitron-dev/netron-react/test';

const client = createTestClient({
  mocks:  [{ service: 'users', method: 'getUser', response: user }],
  config: { defaults: { staleTime: 0, cacheTime: 0 } },   // disable cache for predictability
});

render(<TestNetronProvider client={client}><App /></TestNetronProvider>);
```

`createTestClient(config?)` 會建立該用戶端；請將 `staleTime` 與 `cacheTime` 等查詢預設值傳遞至 `config.defaults` 下（而非用於設定 `maxEntries`、`maxConcurrent` 與 `maxQueued` 等容量限制的 `config.cache`）。將 `staleTime` 設為 `0` 時，每次掛載都會重新擷取——這對於斷言「擷取了 N 次」而不會受到快取行為意外影響非常有用。

## 載入與錯誤狀態 {#loading--error-states}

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

## 變更（Mutation）斷言 {#mutation-assertions}

監控（spy）用戶端的 `invoke`，以斷言變更是否以正確的引數觸發——該 Proxy 會呼叫 `invoke(service, method, args)`：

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

`useMutation` 會在變更執行期間公開 `isLoading`（以及 `isSuccess` / `isError` / `data`）。

## Suspense 與錯誤邊界測試 {#suspense--error-boundary-tests}

Suspense 是 `useQuery` 上的 `suspense: true` 選項——它會讓該 Hook 將進行中的擷取拋出至最近的 `<Suspense>`，並將錯誤向上傳遞至最近的錯誤邊界：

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

為了獲得更高的信心，可將測試指向正在執行的 Titan 開發伺服器：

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

與 omnitron 常駐程式（daemon）的 `test` 堆疊一起執行：

```bash
omnitron stack start my-project test
pnpm test:integration
omnitron stack stop my-project test
```

## 確定性時鐘 {#deterministic-clock}

對於時間敏感的行為（`refetchInterval`、重試、防彈跳（debounce））：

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

當啟用 `vi.useFakeTimers()` 時，建議優先使用 `vi.advanceTimersByTimeAsync(ms)`（舊版的 `advanceTimersAndFlush(ms)` 與 `nextTick()` 輔助函式會等待 `setTimeout(..., 0)`，若 `setTimeout` 已被模擬則會卡住；同樣地，`waitForQuery(timeout)` 是固定的計時器延遲而非輪詢輔助函式，因此請使用 Testing Library 的 `waitFor` / `findBy*` 來進行斷言）。

## 最佳實務 {#best-practices}

- **每個測試檔案獨立進行模擬**，不要全域共用。在測試之間共用模擬會導致執行順序相依性。
- 若你在多個 `it` 區塊之間共用模擬，請在 `beforeEach` 中**重設模擬**（`vi.clearAllMocks()`）。
- **同時斷言呼叫與 UI**。僅僅呼叫模擬並不足以證明正確性；使用者可見的結果才是關鍵。
- 在測試中設定 **`staleTime: 0`** 以確保可預測性。
- **每個行為一個測試**，而非每個方法一個測試。「顯示載入中，然後顯示資料」與「失敗時顯示錯誤」是兩個獨立的測試。
- 使用**整合測試**驗證關鍵的正常路徑（happy path）；使用搭配模擬的單元測試涵蓋邊界情況。

## 反模式 {#anti-patterns}

- **直接模擬 `fetch`。** 這會繞過用戶端邏輯；請改用 `TestNetronProvider`。
- **在測試之間共用過時的模擬。** 這會導致狀態外洩與難以排查的失敗。
- **測試實作細節。**「呼叫 `cache.set`」這類測試非常脆弱；「顯示更新後的值」則較為穩健。
- **在單元測試中使用真實後端。** 速度慢、不穩定且難以植入測試資料——請將真實後端保留給整合測試套件使用。

## 延伸閱讀 {#see-also}

- [netron-react](./react.md) — 受測的 Hook
- [多後端](./multi-backend.md) — `MultiBackendProvider`
- [快取](./caching.md) — 針對測試調整 `staleTime`
