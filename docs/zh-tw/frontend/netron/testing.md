---
sidebar_position: 10
id: "zh-tw/frontend/netron/testing"
slug: "/zh-tw/docs/frontend/netron/testing"
title: "測試"
description: "TestNetronProvider、整合模式與確定性測試夾具。"
locale: "zh-tw"
canonicalId: "frontend/netron/testing"
canonicalSha256: "c8b484a3165e4eff"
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

無需真實傳輸層——`TestNetronProvider` 會建立一個測試用戶端（透過 `createTestClient`），其 `invoke` 會由 `mocks` 陣列攔截。各個 Hook（`useQuery`、`useMutation`、`useService`）的行為完全相同。

每個模擬項目皆為一個 `MockResponse`：`{ service, method, response?, error?, delay? }`。提供 `error` 可使符合的呼叫遭到拒絕（reject），提供 `delay` 則可模擬延遲。

`TestNetronProvider` 與 `createTestClient` 的關鍵細節：
- 省略 `client` 時，`TestNetronProvider` 會在每次算繪時建立一個**新的** `createTestClient(testConfig)`——每當測試重新算繪且預期保留查詢快取狀態時，請傳入穩定的 `client` 屬性。
- `mocks` 中重複的 `service.method` 項目會在查詢對應表中覆寫較早的項目（若需依序回傳不同回應，請使用自訂的 `client.invoke` 覆寫）。
- `mock.delay` 不會監聽 `AbortSignal`，且 `createTestClient` 僅會攔截 `invoke`（不會攔截 `subscribe`；直接模擬 `client.subscribe(event, handler, observer?)` 時，請在發出事件前先呼叫 `observer?.onStatus?.({ status: 'accepted', generation: 1 })`）。

`@omnitron-dev/netron-react/test` 亦匯出了 `createWrapper(client?, testConfig?)`（一個 `renderHook` 包裝函式）、`createQueryKey(...parts)`（會在開頭加上 `'test'`，回傳 `['test', ...parts]` 以提供隔離的測試鍵值），以及查詢狀態輔助函式 `expectLoading(result)`、`expectSuccess(result)` 與 `expectError(result)`。

## 自訂模擬回應 {#custom-mock-responses}

`mocks` 中的每個項目會針對單一 `service.method` 回傳**靜態** `response`。若要依據引數進行分支處理，請覆寫用戶端的 `invoke`——它只是一個普通方法。`createMockService` 會建構一個包含非同步方法實作的物件，供您分派呼叫：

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

`createMockService(implementations)` 會回傳一個包含非同步方法的純物件。它**不會**自動連接至提供者——請如上所示透過 `invoke` 分派至該物件（或傳入 `vi.fn()` 實作以便對呼叫進行斷言）。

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

透過個別模擬項目的 `delay`（或 `testConfig.defaultDelay`），您可以在回應確定（settle）之前斷言中間的載入狀態。

## 多後端測試 {#multi-backend-tests}

對於多後端應用程式，請在測試設定中圍繞模擬的多後端用戶端建構 `MultiBackendProvider`——測試公用程式著重於單一用戶端路徑；多後端 Hook（`useBackendService` 等）會從您提供的任何 `<MultiBackendProvider>` 讀取資料。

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

`createTestClient(config?)` 會建構該用戶端；請在 `config.defaults` 下傳入 `staleTime` 和 `cacheTime` 等查詢預設值（而非 `config.cache`，後者用於設定 `maxEntries`、`maxConcurrent` 與 `maxQueued` 等容量限制）。將 `staleTime` 設為 `0` 時，每次掛載皆會重新擷取——這對於斷言「擷取了 N 次」而不會遇到非預期快取行為相當實用。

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

## Mutation 斷言 {#mutation-assertions}

監視（Spy）用戶端的 `invoke`，以斷言 mutation 是否以正確引數觸發——代理程式會呼叫 `invoke(service, method, args)`：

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

當 mutation 正在執行中時，`useMutation` 會公開 `isLoading`（此外還有 `isSuccess` / `isError` / `data`）。

## Suspense 與錯誤邊界測試 {#suspense--error-boundary-tests}

Suspense 是 `useQuery` 上的 `suspense: true` 選項——它會使該 Hook 將執行中的擷取作業拋出至最近的 `<Suspense>`，並將錯誤向上傳遞至最近的錯誤邊界（error boundary）：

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

## 針對真實後端的整合測試 {#integration-tests-against-a-real-backend}

為了獲得更高的信心，請將測試指向正在執行的 Titan 開發伺服器：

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

與 omnitron 常駐程式的 `test` 堆疊並肩執行：

```bash
omnitron stack start my-project test
pnpm test:integration
omnitron stack stop my-project test
```

## 確定性時鐘 {#deterministic-clock}

針對時間敏感的行為（`refetchInterval`、重試、防彈跳（debounce））：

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

當 `vi.useFakeTimers()` 處於啟用狀態時，建議優先使用 `vi.advanceTimersByTimeAsync(ms)`（舊版的 `advanceTimersAndFlush(ms)` 與 `nextTick()` 輔助函式會等待 `setTimeout(..., 0)`，若 `setTimeout` 被模擬則會卡住；同樣地，`waitForQuery(timeout)` 是固定計時器延遲而非輪詢輔助函式，因此請使用 Testing Library 的 `waitFor` / `findBy*` 進行斷言）。

## 最佳實務 {#best-practices}

- **依測試檔案進行模擬**，而非全域模擬。跨測試共用模擬項目會導致執行順序相依性。
- 若在多個 `it` 區塊間共用模擬，請在 `beforeEach` 中**重設模擬**（`vi.clearAllMocks()`）。
- **同時斷言呼叫與 UI**。呼叫模擬函式本身並非證明；使用者可見的結果才是。
- 在測試中設定 **`staleTime: 0`** 以確保可預測性。
- **每個行為對應一個測試**，而非每個方法一個測試。「先顯示載入中，再顯示資料」與「失敗時顯示錯誤」是兩個獨立的測試。
- 關鍵正常路徑（happy path）採用**整合測試**；邊界情況則使用搭配模擬的單元測試。

## 反模式 {#anti-patterns}

- **直接模擬 `fetch`。** 這會繞過用戶端邏輯；請改用 `TestNetronProvider`。
- **跨測試共用過時的模擬項目。** 會導致狀態洩漏與難以追查的失敗。
- **測試實作細節。** 斷言「呼叫 `cache.set`」相當脆弱；斷言「顯示更新後的值」才具穩健性。
- **在單元測試中使用真實後端。** 速度慢、不穩定且難以植入初始資料——請將其保留給整合測試套件。

## 延伸閱讀 {#see-also}

- [netron-react](./react.md) — 測試中的 Hook
- [多後端](./multi-backend.md) — `MultiBackendProvider`
- [快取](./caching.md) — 測試用的 `staleTime` 調整
