---
sidebar_position: 5
id: "vi/testing/react"
slug: "/vi/docs/testing/react"
title: "Kiểm thử React"
description: "Kiểm thử các thành phần React gọi Netron — các mẫu sử dụng TestNetronProvider."
locale: "vi"
canonicalId: "testing/react"
canonicalSha256: "9749a60b5c8a57f2"
---

# Kiểm thử React {#react-testing}

Các thành phần xây dựng trên `netron-react` cần mock RPC; các thành phần Prism cần có `<PrismProvider>`. Trang này trình bày cả hai nội dung đó với các mẫu có khả năng mở rộng tốt.

## TestNetronProvider + đa backend {#testnetronprovider--multi-backend}

| Provider | Khi nào sử dụng |
| -------- | --------------- |
| **`TestNetronProvider`** (từ `@omnitron-dev/netron-react/test`) | Kiểm thử một backend |
| **`MultiBackendProvider`** (từ `@omnitron-dev/netron-react`, nhận vào một mock client) | Kiểm thử đa backend |

`TestNetronProvider` tạo ra một bản thay thế cho `NetronReactClient` (thông qua `createTestClient`) nhằm chặn các lệnh gọi RPC và trả về dữ liệu mẫu từ `mocks` của nó.

## Mock một backend {#single-backend-mock}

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

Gồm hai phần:

- **`testConfig.mocks`** — một mảng các mục `MockResponse` (`{ service, method, response?, error?, delay? }`). Hàm `invoke` của test client sẽ khớp theo `service.method` và trả về `response` được cấu hình sẵn (hoặc ném ra `error`).
- **`<TestNetronProvider testConfig={{ mocks }}>`** — bọc thành phần của bạn bằng một `NetronProvider` được hỗ trợ bởi test client. (Hãy truyền một thực thể `client` ổn định từ `createTestClient()` khi thực hiện re-render xuyên suốt một bài kiểm thử; việc bỏ qua `client` sẽ tạo ra một client mới ở mỗi lần render và đặt lại trạng thái bộ nhớ đệm.)

Để rẽ nhánh theo tham số lời gọi, hãy tạo một đối tượng service bằng **`createMockService<T>(implementations)`** (các phương thức bất đồng bộ, bất kỳ tập con nào của interface) và điều phối tới nó từ phần ghi đè `client.invoke` (`NetronReactClient` định tuyến mọi lệnh gọi `useService` qua `client.invoke` và không cung cấp thuộc tính `.service`).

## Mock đa backend {#multi-backend-mock}

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Sử dụng trực tiếp `<MultiBackendProvider>` của môi trường production — cung cấp một mock multi-backend client đáp ứng cùng hợp đồng định tuyến.

## Với các thành phần Prism {#with-prism-components}

Các thành phần Prism cần có `<PrismProvider>` cho theme và snackbar host. Hãy bọc một lần ở ranh giới kiểm thử:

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

Đối với các bài kiểm thử sử dụng block (`<DataGridBlock>`, `<AuthBlock>`, …), trình bọc này là bắt buộc.

## Trạng thái đang tải + lỗi {#loading--error-states}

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

## Khẳng định mutation {#mutation-assertions}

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

`useMutation` cung cấp `isLoading` khi yêu cầu đang được thực thi (không phải `isPending`), cùng với `isSuccess` / `isError` / `data`.

## Đăng ký sự kiện (Subscriptions) {#subscriptions}

`useSubscription({ event, ... })` đăng ký lắng nghe các sự kiện WebSocket theo tên thông qua `client.subscribe(event, handler)` (không phải một async iterable trên phương thức service) và chỉ đăng ký listener khi `connection.isConnected` là `true` (`TestNetronProvider` đặt `autoConnect: false`). Để kiểm thử một thành phần sử dụng subscription, hãy mock `client.subscribe` trên một test client đã kết nối và phát các sự kiện kiểm thử bên trong `act(...)`:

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

## Suspense + ranh giới lỗi {#suspense--error-boundary}

Suspense là tùy chọn `suspense: true` trên `useQuery` (không có hook `useSuspenseQuery` riêng biệt) — tùy chọn này ném thao tác tải dữ liệu đang chạy tới `<Suspense>` gần nhất và đẩy lỗi lên ranh giới lỗi gần nhất:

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

Các bài kiểm thử Suspense + ranh giới lỗi giúp xác minh luồng "giảm cấp nhẹ nhàng" (graceful degradation) cần thiết trên production.

## Kiểm soát bộ nhớ đệm {#cache-control}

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

Với `defaults.staleTime: 0`, mỗi lần mount đều tải lại dữ liệu — rất hữu ích để khẳng định "đã tải N lần" mà không gặp bất ngờ từ bộ nhớ đệm.

## Các export bổ sung từ `@omnitron-dev/netron-react/test` {#additional-test-exports}

Bên cạnh `TestNetronProvider`, `createTestClient` và `createMockService`, subpath `/test` còn export:

- `createWrapper(client?, testConfig?)` — trả về một wrapper cho `renderHook` bao quanh `TestNetronProvider`.
- `createQueryKey(...parts)` — trả về `['test', ...parts]` cho các khóa kiểm thử cô lập (hàm này thêm `'test'` vào đầu, vì vậy nó không khớp với các khóa bộ nhớ đệm `[serviceName, methodName, ...args]` của `useService`).
- `expectLoading(result)`, `expectSuccess(result)`, `expectError(result)` — các hàm khẳng định trạng thái kết quả query.
- `waitForQuery(timeout?)`, `advanceTimersAndFlush(ms)`, `nextTick()` — các hàm hỗ trợ timer gọn nhẹ (lưu ý: `waitForQuery` là một khoảng trễ cố định chứ không phải vòng lặp thăm dò, còn `advanceTimersAndFlush` / `nextTick` chờ `setTimeout(resolve, 0)`, vì vậy nên ưu tiên `waitFor` của Testing Library và `vi.advanceTimersByTimeAsync(ms)` của Vitest khi `vi.useFakeTimers()` đang bật).

## Mẫu kiểm thử biểu mẫu {#form-testing-pattern}

Đối với các biểu mẫu được xây dựng với `<Field>` + `SchemaProvider`:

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

`@testing-library/user-event` mô phỏng thao tác bàn phím / chuột thực tế — đáng tin cậy hơn nhiều so với `fireEvent`.

## Kiểm thử định tuyến {#routing-tests}

Đối với các thành phần sử dụng `react-router-dom`:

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

`MemoryRouter` cho phép bạn thiết lập URL ban đầu và kiểm tra lịch sử điều hướng mà không cần trình duyệt thật.

## Kiểm thử E2E với Playwright {#e2e-with-playwright}

Đối với các bài kiểm thử chạy trên trình duyệt:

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

Các bộ kiểm thử E2E bằng Playwright nằm tại `packages/prism/tests/e2e/` và `packages/netron-browser/tests/e2e/`.

## Thực hành tốt nhất {#best-practices}

- **Bọc một lần ở tầng trên cùng.** Xây dựng một thành phần `TestProviders` chứa tất cả các provider của bạn (Prism + mock Netron + Router) và tái sử dụng nó.
- **Khẳng định thông qua DOM**, thay vì các thành phần nội bộ của mock bất cứ khi nào có thể. `screen.getByText(...)` tốt hơn `expect(mock).toHaveBeenCalled()` khi cả hai đều khả dụng.
- **Dùng `userEvent`, không dùng `fireEvent`.** Mô phỏng thao tác người dùng thực giúp phát hiện nhiều lỗi hơn.
- **Dùng `findBy` cho bất đồng bộ**, `getBy` cho đồng bộ. Không dùng `getBy` trước khi một hiệu ứng bất đồng bộ hoàn tất.
- **Mỗi bài kiểm thử một hành vi.** Nếu một bài kiểm thử có hai `expect` khẳng định hai mục đích khác nhau, hãy tách nó ra.

## Các mẫu cần tránh {#anti-patterns}

- **Mock trực tiếp `useService`.** Hãy dùng `TestNetronProvider` — nó bảo toàn đầy đủ hợp đồng của hook (loading, error, refetch, v.v.).
- **Bỏ qua cảnh báo `act()`.** Chúng có nghĩa là cơ chế gộp cập nhật (batching) của React đã diễn ra ngoài dự kiến của bạn; hãy sửa bài kiểm thử.
- **Gọi `fetch` thật trong unit test.** Hãy dùng `TestNetronProvider`.
- **Dùng chung trạng thái mock giữa các bài kiểm thử.** Hãy gọi `mockClear()` trong `beforeEach` hoặc khởi tạo lại.

## Xem thêm {#see-also}

- [Tổng quan về kiểm thử](./index.md)
- [Gói kiểm thử](./testing-package.md)
- [Các mẫu kiểm thử tích hợp](./integration.md)
- [Kiểm thử Netron React](../frontend/netron/testing.md) — API `TestNetronProvider`
- [Tổng quan về Prism](../frontend/prism/index.md) — Kết nối `<PrismProvider>`
