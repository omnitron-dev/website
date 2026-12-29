---
sidebar_position: 5
id: "zh-tw/testing/react"
slug: "/zh-tw/docs/testing/react"
title: "React 測試"
description: "測試呼叫 Netron 的 React 元件 —— TestNetronProvider 模式。"
locale: "zh-tw"
canonicalId: "testing/react"
canonicalSha256: "9749a60b5c8a57f2"
---

# React 測試 {#react-testing}

建置於 `netron-react` 之上的元件需要 RPC 模擬；Prism 元件則需要 `<PrismProvider>`。本頁將以可擴充的模式涵蓋這兩者的測試方法。

## TestNetronProvider 與多後端 {#testnetronprovider--multi-backend}

| Provider | 使用時機 |
| -------- | -------- |
| **`TestNetronProvider`**（來自 `@omnitron-dev/netron-react/test`） | 單一後端測試 |
| **`MultiBackendProvider`**（來自 `@omnitron-dev/netron-react`，傳入模擬用戶端） | 多後端測試 |

`TestNetronProvider` 會（透過 `createTestClient`）建立一個 `NetronReactClient` 替代實作，用來攔截 RPC 呼叫並從其 `mocks` 回傳預先定義的資料。

## 單一後端模擬 {#single-backend-mock}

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

兩個組成部分：

- **`testConfig.mocks`** —— `MockResponse` 項目陣列（`{ service, method, response?, error?, delay? }`）。測試用戶端的 `invoke` 會比對 `service.method` 並回傳預先定義的 `response`（或拋出 `error`）。
- **`<TestNetronProvider testConfig={{ mocks }}>`** —— 使用由測試用戶端支援的 `NetronProvider` 包裹你的元件。（在單一測試中跨多次重新渲染時，請傳入來自 `createTestClient()` 的穩定 `client` 執行個體；省略 `client` 會在每次渲染時建構新的用戶端並重設快取狀態。）

若要根據呼叫引數進行分支處理，請使用 **`createMockService<T>(implementations)`**（支援非同步方法及介面的任意子集）建立服務物件，並從覆寫的 `client.invoke` 分派呼叫至該物件（`NetronReactClient` 會將每個 `useService` 呼叫路由至 `client.invoke`，且不會公開 `.service` 屬性）。

## 多後端模擬 {#multi-backend-mock}

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

直接使用正式環境的 `<MultiBackendProvider>` —— 只需提供符合相同路由合約的模擬多後端用戶端即可。

## 搭配 Prism 元件 {#with-prism-components}

Prism 元件需要 `<PrismProvider>` 來提供佈景主題與 snackbar 宿主容器。在測試邊界處包裹一次即可：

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

對於使用區塊元件（`<DataGridBlock>`、`<AuthBlock>` 等）的測試而言，此包裹器為必填項目。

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

## 變更（Mutation）斷言 {#mutation-assertions}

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

`useMutation` 在請求執行期間會公開 `isLoading`（而非 `isPending`），此外還提供 `isSuccess` / `isError` / `data`。

## 訂閱 {#subscriptions}

`useSubscription({ event, ... })` 會透過 `client.subscribe(event, handler)` 訂閱具名的 WebSocket 事件（而非服務方法上的非同步可疊代物件），且僅在 `connection.isConnected` 為 `true` 時才註冊其監聽器（`TestNetronProvider` 會設定 `autoConnect: false`）。若要測試訂閱元件，請在已連線的測試用戶端上模擬 `client.subscribe`，並在 `act(...)` 內發出測試事件：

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

## Suspense 與錯誤邊界 {#suspense--error-boundary}

Suspense 對應的是 `useQuery` 上的 `suspense: true` 選項（沒有獨立的 `useSuspenseQuery` hook）—— 它會將執行中的擷取動作拋給最近的 `<Suspense>`，並將錯誤向上呈報至最近的錯誤邊界：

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

Suspense 與錯誤邊界測試能驗證正式環境所需的「優雅降級」路徑。

## 快取控制 {#cache-control}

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

設定 `defaults.staleTime: 0` 後，每次掛載都會重新擷取資料 —— 這在斷言「已擷取 N 次」時非常實用，可避免快取造成的非預期行為。

## 額外的 `@omnitron-dev/netron-react/test` 匯出項目 {#additional-test-exports}

除了 `TestNetronProvider`、`createTestClient` 與 `createMockService` 之外，`/test` 子路徑還匯出了：

- `createWrapper(client?, testConfig?)` —— 回傳包裹 `TestNetronProvider` 的 `renderHook` 包裹器。
- `createQueryKey(...parts)` —— 回傳用於隔離測試鍵值的 `['test', ...parts]`（因為會在開頭加上 `'test'`，所以不會與 `useService` 的 `[serviceName, methodName, ...args]` 快取鍵值相符）。
- `expectLoading(result)`、`expectSuccess(result)`、`expectError(result)` —— 查詢結果狀態斷言函式。
- `waitForQuery(timeout?)`、`advanceTimersAndFlush(ms)`、`nextTick()` —— 輕量級計時器輔助函式（注意：`waitForQuery` 是固定延遲而非輪詢迴圈，而 `advanceTimersAndFlush` / `nextTick` 會等待 `setTimeout(resolve, 0)`，因此當啟用 `vi.useFakeTimers()` 時，建議優先使用 Testing Library 的 `waitFor` 與 Vitest 的 `vi.advanceTimersByTimeAsync(ms)`）。

## 表單測試模式 {#form-testing-pattern}

針對使用 `<Field>` 與 `SchemaProvider` 建置的表單：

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

`@testing-library/user-event` 能模擬真實的鍵盤與滑鼠輸入 —— 遠比 `fireEvent` 可靠。

## 路由測試 {#routing-tests}

針對使用 `react-router-dom` 的元件：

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

`MemoryRouter` 讓你在不需要真實瀏覽器的情況下設定初始 URL 並檢查歷史紀錄。

## 使用 Playwright 進行 E2E 測試 {#e2e-with-playwright}

針對瀏覽器驅動的測試：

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

Playwright E2E 測試套件位於 `packages/prism/tests/e2e/` 與 `packages/netron-browser/tests/e2e/`。

## 最佳實務 {#best-practices}

- **在最頂層包裹一次。** 建立一個包含所有 Provider（Prism + Netron 模擬 + Router）的 `TestProviders` 元件並重複使用。
- **透過 DOM 進行斷言**，盡可能不要斷言模擬物件的內部實作。在兩者皆可行時，`screen.getByText(...)` 優於 `expect(mock).toHaveBeenCalled()`。
- **使用 `userEvent`，而非 `fireEvent`。** 真實的輸入模擬能捕捉更多錯誤。
- **非同步使用 `findBy`**，同步使用 `getBy`。不要在非同步副作用完成前使用 `getBy`。
- **每個測試對應單一行為。** 如果一個測試中有兩個 `expect` 在斷言兩種不同的意圖，請將其拆開。

## 反模式 {#anti-patterns}

- **直接模擬 `useService`。** 請改用 `TestNetronProvider` —— 它能保留完整的 hook 合約（loading、error、refetch 等）。
- **忽略 `act()` 警告。** 這代表 React 的批次更新行為超出了你的預期；請修正該測試。
- **在單元測試中使用真實的 `fetch`。** 請改用 `TestNetronProvider`。
- **跨測試共用模擬狀態。** 請在 `beforeEach` 中呼叫 `mockClear()` 或重新建立執行個體。

## 延伸閱讀 {#see-also}

- [測試概觀](./index.md)
- [測試套件](./testing-package.md)
- [整合模式](./integration.md)
- [Netron React 測試](../frontend/netron/testing.md) —— `TestNetronProvider` API
- [Prism 概觀](../frontend/prism/index.md) —— `<PrismProvider>` 接線方式
