---
sidebar_position: 5
id: "vi/testing/react"
slug: "/vi/docs/testing/react"
title: "Kiểm thử React"
description: "Kiểm thử các component React gọi Netron — các mẫu sử dụng TestNetronProvider."
locale: "vi"
canonicalId: "testing/react"
canonicalSha256: "62635b61b63e3dfe"
---

# Kiểm thử React {#react-testing}

Các component được xây dựng trên `netron-react` cần mock RPC; các component Prism cần có `<PrismProvider>`. Trang này trình bày cả hai với những mẫu thiết kế có khả năng mở rộng tốt.

## TestNetronProvider + đa backend {#testnetronprovider--multi-backend}

| Provider | Khi nào dùng |
| -------- | ------------ |
| **`TestNetronProvider`** (từ `@omnitron-dev/netron-react/test`) | Kiểm thử đơn backend |
| **`MultiBackendProvider`** (từ `@omnitron-dev/netron-react`, truyền vào một mock client) | Kiểm thử đa backend |

`TestNetronProvider` tạo ra một bản thay thế cho `NetronReactClient` (thông qua `createTestClient`) để chặn các lời gọi RPC và trả về dữ liệu định sẵn từ `mocks` của nó.

## Mock đơn backend {#single-backend-mock}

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

Hai thành phần chính:

- **`testConfig.mocks`** — một mảng các mục `MockResponse`
  (`{ service, method, response?, error?, delay? }`). Phương thức `invoke`
  của test client sẽ khớp theo `service.method` và trả về `response`
  định sẵn (hoặc ném ra `error`).
- **`<TestNetronProvider testConfig={{ mocks }}>`** — bọc component
  của bạn bằng một `NetronProvider` được hậu thuẫn bởi test client. (Hãy truyền
  một instance `client` ổn định từ `createTestClient()` khi re-render xuyên suốt
  bài kiểm thử; nếu bỏ qua `client`, một client mới sẽ được khởi tạo ở mỗi lần
  render và làm đặt lại trạng thái cache.)

Để rẽ nhánh dựa trên tham số lời gọi, hãy tạo một đối tượng service bằng
**`createMockService<T>(implementations)`** (các phương thức bất đồng bộ, thuộc
bất kỳ tập con nào của interface) và điều phối tới đó từ một hàm ghi đè `client.invoke`
(`NetronReactClient` cũng cung cấp `client.service<T>()` cho các lời gọi trực tiếp,
trong khi `useService()` định tuyến mọi lời gọi qua `client.invoke` thay vì
gọi `client.service()`).

## Mock đa backend {#multi-backend-mock}

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Sử dụng trực tiếp `<MultiBackendProvider>` của bản production — truyền vào một
mock client đa backend thỏa mãn cùng hợp đồng định tuyến đó.

## Kết hợp với các component Prism {#with-prism-components}

Các component Prism cần có `<PrismProvider>` cho theme và snackbar
host. Hãy bọc một lần ở ranh giới của bài kiểm thử:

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

Đối với các bài kiểm thử sử dụng block (`<DataGridBlock>`, `<AuthBlock>`, …),
lớp bọc này là bắt buộc.

## Trạng thái đang tải và lỗi {#loading--error-states}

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

## Kiểm chứng mutation {#mutation-assertions}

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

`useMutation` cung cấp `isLoading` trong khi đang thực thi (chứ không phải
`isPending`), cùng với `isSuccess` / `isError` / `data`.

## Subscriptions {#subscriptions}

`useSubscription({ event, ... })` đăng ký lắng nghe các sự kiện WebSocket theo tên thông qua
`client.subscribe(event, handler, observer?)` (không phải một async iterable trên phương thức
của service) và chỉ đăng ký listener khi `connection.isConnected`
là `true` (`TestNetronProvider` đặt `autoConnect: false`). Vì
`useSubscription` chỉ phát hành payload sau khi có xác nhận từ máy chủ, một hàm mock
`client.subscribe` phải chấp nhận tham số thứ 3 tùy chọn là `observer` và gọi
`observer?.onStatus?.({ status: 'accepted', generation: 1 })` trước khi phát ra
các sự kiện bên trong `act(...)`:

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

## Suspense + error boundary {#suspense--error-boundary}

Suspense là tùy chọn `suspense: true` trên `useQuery` (không có
hook `useSuspenseQuery` riêng biệt) — nó ném yêu cầu đang thực thi
tới `<Suspense>` gần nhất và chuyển tiếp lỗi lên error boundary
gần nhất:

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

Các bài kiểm thử Suspense + error boundary xác minh luồng "giáng cấp duyên dáng" (graceful degradation)
mà môi trường production cần có.

## Kiểm soát cache {#cache-control}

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

Với `defaults.staleTime: 0`, mỗi lần mount sẽ tự động fetch lại — rất hữu ích để
kiểm chứng "đã fetch N lần" mà không gặp bất ngờ từ cache.

## Các export bổ sung của `@omnitron-dev/netron-react/test` {#additional-test-exports}

Ngoài `TestNetronProvider`, `createTestClient` và `createMockService`, subpath
`/test` còn export:

- `createWrapper(client?, testConfig?)` — trả về một wrapper cho `renderHook` bọc quanh `TestNetronProvider`.
- `createQueryKey(...parts)` — trả về `['test', ...parts]` cho các key kiểm thử cô lập (nó thêm tiền tố `'test'`, do đó không khớp với cache key `[serviceName, methodName, ...args]` của `useService`).
- `expectLoading(result)`, `expectSuccess(result)`, `expectError(result)` — các hàm kiểm chứng trạng thái kết quả truy vấn.
- `waitForQuery(timeout?)`, `advanceTimersAndFlush(ms)`, `nextTick()` — các hàm trợ giúp timer gọn nhẹ (lưu ý: `waitForQuery` là một độ trễ cố định chứ không phải vòng lặp polling, còn `advanceTimersAndFlush` / `nextTick` chờ `setTimeout(resolve, 0)`, vì vậy nên ưu tiên `waitFor` của Testing Library và `vi.advanceTimersByTimeAsync(ms)` của Vitest khi `vi.useFakeTimers()` đang được kích hoạt).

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

`@testing-library/user-event` mô phỏng thao tác bàn phím / chuột thực tế
— đáng tin cậy hơn nhiều so với `fireEvent`.

## Kiểm thử định tuyến {#routing-tests}

Đối với các component sử dụng `react-router-dom`:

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

`MemoryRouter` cho phép bạn thiết lập URL ban đầu và kiểm tra
lịch sử điều hướng mà không cần trình duyệt thực.

## E2E với Playwright {#e2e-with-playwright}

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

## Các thực hành tốt nhất {#best-practices}

- **Bọc một lần ở cấp cao nhất.** Xây dựng một component `TestProviders`
  chứa tất cả các provider của bạn (Prism + mock Netron + Router) và
  tái sử dụng nó.
- **Kiểm chứng thông qua DOM**, thay vì kiểm tra nội bộ mock khi có thể.
  `screen.getByText(...)` tốt hơn `expect(mock).toHaveBeenCalled()`
  khi cả hai đều khả dụng.
- **Dùng `userEvent`, không dùng `fireEvent`.** Mô phỏng thao tác nhập liệu thực tế
  giúp phát hiện nhiều lỗi hơn.
- **Dùng `findBy` cho bất đồng bộ**, `getBy` cho đồng bộ. Không sử dụng `getBy`
  trước khi một effect bất đồng bộ hoàn tất.
- **Mỗi bài kiểm thử một hành vi.** Nếu một bài kiểm thử có hai `expect`
  kiểm chứng hai mục đích khác nhau, hãy tách nó ra.

## Các mẫu nên tránh {#anti-patterns}

- **Mock trực tiếp `useService`.** Hãy dùng `TestNetronProvider` —
  nó bảo toàn đầy đủ hợp đồng của hook (loading, error, refetch,
  v.v.).
- **Bỏ qua cảnh báo `act()`.** Chúng có nghĩa là cơ chế batching của React
  đang xảy ra ngoài dự kiến của bạn; hãy sửa lại bài kiểm thử.
- **Dùng `fetch` thật trong unit test.** Hãy dùng `TestNetronProvider`.
- **Dùng chung trạng thái mock giữa các bài kiểm thử.** Hãy gọi `mockClear()` trong `beforeEach`
  hoặc khởi tạo lại.

## Xem thêm {#see-also}

- [Tổng quan về kiểm thử](./index.md)
- [Gói kiểm thử](./testing-package.md)
- [Các mẫu kiểm thử tích hợp](./integration.md)
- [Kiểm thử Netron React](../frontend/netron/testing.md) — API `TestNetronProvider`
- [Tổng quan về Prism](../frontend/prism/index.md) — Cách kết nối `<PrismProvider>`
