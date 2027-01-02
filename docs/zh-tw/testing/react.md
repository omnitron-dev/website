---
sidebar_position: 5
id: "zh-tw/testing/react"
slug: "/zh-tw/docs/testing/react"
title: "React 測試"
description: "測試呼叫 Netron 的 React 元件 —— TestNetronProvider 模式。"
locale: "zh-tw"
canonicalId: "testing/react"
canonicalSha256: "62635b61b63e3dfe"
---

# React 測試 {#react-testing}

建置於 `netron-react` 之上的元件需要 RPC 模擬；Prism 元件則需要 `<PrismProvider>`。本頁透過具備擴展性的模式涵蓋這兩者的測試方法。

## TestNetronProvider + 多後端 {#testnetronprovider--multi-backend}

| 提供者 | 使用時機 |
| -------- | ---- |
| **`TestNetronProvider`**（來自 `@omnitron-dev/netron-react/test`） | 單一後端測試 |
| **`MultiBackendProvider`**（來自 `@omnitron-dev/netron-react`，傳入模擬用戶端） | 多後端測試 |

`TestNetronProvider` 會（透過 `createTestClient`）建立一個 `NetronReactClient` 替代實作，用來攔截 RPC 呼叫並回傳其 `mocks` 中預先定義的資料。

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

包含兩個部分：

- **`testConfig.mocks`** — `MockResponse` 項目陣列（`{ service, method, response?, error?, delay? }`）。測試用戶端的 `invoke` 會比對 `service.method` 並回傳預先定義的 `response`（或拋出 `error`）。
- **`<TestNetronProvider testConfig={{ mocks }}>`** — 以測試用戶端為基礎，為你的元件包裹一層 `NetronProvider`。（跨測試重新渲染時，請傳入來自 `createTestClient()` 的穩定 `client` 執行個體；若省略 `client`，每次渲染都會建構全新的用戶端並重設快取狀態。）

若要依據呼叫引數進行分支處理，請使用 **`createMockService<T>(implementations)`** 建立服務物件（包含非同步方法，可為該介面的任意子集），並從覆寫的 `client.invoke` 分派至該物件（`NetronReactClient` 亦公開了 `client.service<T>()` 以供直接呼叫，而 `useService()` 會將每次呼叫路由至 `client.invoke`，而非直接呼叫 `client.service()`）。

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

Prism 元件需要 `<PrismProvider>` 來提供佈景主題與 snackbar 宿主。在測試邊界包裹一次即可：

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

對於使用區塊（`<DataGridBlock>`、`<AuthBlock>` 等）的測試而言，這個包裹層是必要條件。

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

## Mutation 斷言 {#mutation-assertions}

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

`useMutation` 在請求進行中會公開 `isLoading`（而非 `isPending`），並提供 `isSuccess` / `isError` / `data`。

## 訂閱 {#subscriptions}

`useSubscription({ event, ... })` 會透過 `client.subscribe(event, handler, observer?)` 訂閱具名 WebSocket 事件（而非透過服務方法上的非同步可疊代物件），且僅在 `connection.isConnected` 為 `true` 時才註冊其監聽器（`TestNetronProvider` 會設定 `autoConnect: false`）。由於 `useSubscription` 僅在伺服器確認後才會發佈承載資料，因此模擬的 `client.subscribe` 必須接受可選的第三個 `observer` 引數，並在 `act(...)` 內發出事件之前先呼叫 `observer?.onStatus?.({ status: 'accepted', generation: 1 })`：

```tsx
import { createTestClient } from '@omnitron-dev/netron-react/test';
import { act, render, screen } from '@testing-library/react';

it('updates on subscription events', async () => {
  const handlers = new Map<string, (payload: unknown) => void>();
  const client = createTestClient();

  vi.spyOn(client, 'getConnectionState').mockReturnValue('connected');
  vi.spyOn(client, 'subscribe').mockImplementation((event, handler, observer) => {
    handlers.set(event, handler);
    observer?.onStatus?.({ status: 'accepted', generation: 1 });
    return () => { handlers.delete(event); };
  });

  render(
    <TestProviders client={client}>
      <OrderStream />
    </TestProviders>
  );

  act(() => {
    handlers.get('orders.updated')?.([{ type: 'created', orderId: '1' }]);
    handlers.get('orders.updated')?.([{ type: 'updated', orderId: '1', status: 'paid' }]);
  });

  await screen.findByText('1: paid');
});
```

## Suspense + 錯誤邊界 {#suspense--error-boundary}

Suspense 是透過 `useQuery` 上的 `suspense: true` 選項啟用（沒有獨立的 `useSuspenseQuery` hook）—— 它會將進行中的擷取動作拋給最近的 `<Suspense>`，並將錯誤向上升級至最近的錯誤邊界（error boundary）：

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

Suspense + 錯誤邊界測試可驗證正式環境所需的「優雅降級」路徑。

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

透過設定 `defaults.staleTime: 0`，每次掛載都會重新擷取資料 —— 這在斷言「已擷取 N 次」時非常有用，可避免快取造成的預期外結果。

## `@omnitron-dev/netron-react/test` 的其他匯出 {#additional-test-exports}

除了 `TestNetronProvider`、`createTestClient` 和 `createMockService` 之外，`/test` 子路徑還匯出了以下項目：

- `createWrapper(client?, testConfig?)` — 回傳一個包裹 `TestNetronProvider` 的 `renderHook` 包裝函式。
- `createQueryKey(...parts)` — 回傳 `['test', ...parts]` 以作為隔離的測試鍵值（由於會在前方加上 `'test'`，因此不會與 `useService` 的 `[serviceName, methodName, ...args]` 快取鍵值相符）。
- `expectLoading(result)`、`expectSuccess(result)`、`expectError(result)` — 查詢結果狀態斷言。
- `waitForQuery(timeout?)`、`advanceTimersAndFlush(ms)`、`nextTick()` — 輕量級計時器輔助函式（請注意：`waitForQuery` 是固定延遲而非輪詢迴圈，且 `advanceTimersAndFlush` / `nextTick` 會 await `setTimeout(resolve, 0)`，因此當啟用 `vi.useFakeTimers()` 時，建議優先使用 Testing Library 的 `waitFor` 與 Vitest 的 `vi.advanceTimersByTimeAsync(ms)`）。

## 表單測試模式 {#form-testing-pattern}

針對使用 `<Field>` + `SchemaProvider` 建置的表單：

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

`MemoryRouter` 讓你無需真實瀏覽器即可設定初始 URL 並檢查瀏覽歷史紀錄。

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

## 最佳實踐 {#best-practices}

- **在最頂層包裹一次。** 建立一個包含所有 Provider（Prism + Netron 模擬 + Router）的 `TestProviders` 元件並重複使用。
- **盡可能透過 DOM 進行斷言**，而非檢查模擬物件內部狀態。當兩者皆可用時，`screen.getByText(...)` 比 `expect(mock).toHaveBeenCalled()` 更佳。
- **使用 `userEvent`，而非 `fireEvent`。** 真實輸入模擬能捕捉到更多錯誤。
- **非同步使用 `findBy`，同步使用 `getBy`。** 在非同步副作用解析完成前，請勿使用 `getBy`。
- **每個測試只驗證單一行為。** 若一個測試中有兩個斷言不同意圖的 `expect`，請將其拆分為兩個測試。

## 反模式 {#anti-patterns}

- **直接模擬 `useService`。** 請改用 `TestNetronProvider` —— 它能保留完整的 hook 合約（載入、錯誤、重新擷取等）。
- **忽略 `act()` 警告。** 這代表 React 的批次處理超出了你的預期；請修正該測試。
- **在單元測試中使用真實的 `fetch`。** 請改用 `TestNetronProvider`。
- **跨測試共用模擬狀態。** 請在 `beforeEach` 中呼叫 `mockClear()` 或重新建立模擬物件。

## 延伸閱讀 {#see-also}

- [測試概覽](./index.md)
- [Testing 套件](./testing-package.md)
- [整合測試模式](./integration.md)
- [Netron React 測試](../frontend/netron/testing.md) — `TestNetronProvider` API
- [Prism 概覽](../frontend/prism/index.md) — `<PrismProvider>` 接線方式
