---
sidebar_position: 5
id: "zh-tw/testing/react"
slug: "/zh-tw/docs/testing/react"
title: "React 測試"
description: "測試呼叫 Netron 的 React 元件 — TestNetronProvider 模式。"
locale: "zh-tw"
canonicalId: "testing/react"
canonicalSha256: "b7dbce9c0111b038"
---

# React 測試 {#react-testing}

建構於 `netron-react` 之上的元件需要 RPC 模擬（mock）；Prism 元件則需要 `<PrismProvider>`。本頁涵蓋這兩者的可擴展模式。

## TestNetronProvider 與多後端 {#testnetronprovider--multi-backend}

| Provider | 使用時機 |
| -------- | -------- |
| **`TestNetronProvider`**（來自 `@omnitron-dev/netron-react/test`） | 單一後端測試 |
| **`MultiBackendProvider`**（來自 `@omnitron-dev/netron-react`，傳入模擬用戶端） | 多後端測試 |

`TestNetronProvider` 會建立一個 `NetronReactClient` 替代品（透過 `createTestClient`），攔截 RPC 呼叫並從其 `mocks` 傳回預先設定的資料。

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

- **`testConfig.mocks`** — 由 `MockResponse` 項目組成的陣列（`{ service, method, response?, error?, delay? }`）。測試用戶端的 `invoke` 會比對 `service.method` 並傳回預先設定的 `response`（或擲出 `error`）。
- **`<TestNetronProvider testConfig={{ mocks }}>`** — 以測試用戶端支援的 `NetronProvider` 包裹您的元件。

若要依據呼叫引數進行分支處理，請使用 **`createMockService<T>(implementations)`** 建立服務物件（非同步方法，可為介面的任意子集），並將其作為用戶端的服務注入。

## 多後端模擬 {#multi-backend-mock}

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

直接使用正式環境的 `<MultiBackendProvider>` — 提供一個符合相同路由合約的模擬多後端用戶端即可。

## 搭配 Prism 元件 {#with-prism-components}

Prism 元件需要 `<PrismProvider>` 來提供佈景主題與 snackbar 宿主。請在測試邊界處包裹一次：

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

對於使用區塊（`<DataGridBlock>`、`<AuthBlock>` 等）的測試而言，此包裹器是必要的。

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

`useMutation` 在執行期間會公開 `isLoading`（而非 `isPending`），以及 `isSuccess` / `isError` / `data`。

## 訂閱 {#subscriptions}

對於由 `useSubscription` 取用的串流 RPC，請使用 `createMockService` 建立一個方法會傳回非同步可疊代物件的服務，然後將其作為用戶端的服務注入：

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

產生器會依序產生每個項目 — 使用 `useSubscription` 的元件會在項目到達時即時收到它們。

## Suspense 與錯誤邊界 {#suspense--error-boundary}

Suspense 是 `useQuery` 上的 `suspense: true` 選項（沒有獨立的 `useSuspenseQuery` hook）— 它會將進行中的擷取動作擲給最近的 `<Suspense>`，並將錯誤向上傳遞至最近的錯誤邊界：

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

Suspense 與錯誤邊界測試可驗證正式環境所需的「優雅降級（graceful degradation）」路徑。

## 快取控制 {#cache-control}

```tsx
import { createTestClient } from '@omnitron-dev/netron-react/test';
import { NetronProvider } from '@omnitron-dev/netron-react';

const client = createTestClient({
  mocks:  [{ service: 'users', method: 'getUser', response: user }],
  config: { cache: { staleTime: 0, cacheTime: 0 } },   // disable cache
});

render(
  <NetronProvider client={client}>
    <App />
  </NetronProvider>
);
```

設定 `staleTime: 0` 時，每次掛載都會重新擷取 — 這對於斷言「已擷取 N 次」且不受快取干擾非常有用。

## 表單測試模式 {#form-testing-pattern}

對於使用 `<Field>` 與 `SchemaProvider` 建構的表單：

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

`@testing-library/user-event` 會模擬真實的鍵盤與滑鼠輸入 — 遠比 `fireEvent` 可靠。

## 路由測試 {#routing-tests}

對於使用 `react-router-dom` 的元件：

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

`MemoryRouter` 讓您無需真實瀏覽器即可設定初始 URL 並檢查瀏覽歷史記錄。

## 使用 Playwright 進行 E2E 測試 {#e2e-with-playwright}

對於瀏覽器驅動的測試：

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

- **在頂層包裹一次。** 建立一個包含所有 provider（Prism + Netron 模擬 + Router）的 `TestProviders` 元件並重複使用它。
- **盡可能透過 DOM 進行斷言**，而非檢查模擬物件的內部狀態。當兩者皆可用時，`screen.getByText(...)` 優於 `expect(mock).toHaveBeenCalled()`。
- **使用 `userEvent`，而非 `fireEvent`。** 真實的輸入模擬能捕捉更多錯誤。
- **非同步使用 `findBy`**，同步使用 `getBy`。請勿在非同步副作用解析前使用 `getBy`。
- **每個測試只驗證一種行為。** 若一個測試中有兩個 `expect` 斷言兩種不同的意圖，請將其拆分。

## 反模式 {#anti-patterns}

- **直接模擬 `useService`。** 請改用 `TestNetronProvider` — 它會保留完整的 hook 合約（載入、錯誤、重新擷取等）。
- **忽略 `act()` 警告。** 這些警告表示 React 的批次處理超出了您的預期；請修正該測試。
- **在單元測試中使用真實的 `fetch`。** 請改用 `TestNetronProvider`。
- **在測試之間共用模擬狀態。** 請在 `beforeEach` 中呼叫 `mockClear()` 或重新建立。

## 延伸閱讀 {#see-also}

- [測試概觀](./index.md)
- [測試套件](./testing-package.md)
- [整合模式](./integration.md)
- [Netron React 測試](../frontend/netron/testing.md) — `TestNetronProvider` API
- [Prism 概觀](../frontend/prism/index.md) — `<PrismProvider>` 接線方式
