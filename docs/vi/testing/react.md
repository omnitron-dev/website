---
sidebar_position: 5
id: "vi/testing/react"
slug: "/vi/docs/testing/react"
title: "Kiểm thử React"
description: "Kiểm thử các component React gọi Netron — các mẫu sử dụng TestNetronProvider."
locale: "vi"
canonicalId: "testing/react"
canonicalSha256: "4ed7376f317035a1"
---

# Kiểm thử React {#react-testing}

Các component được xây dựng trên `netron-react` cần các mock RPC; các component Prism
cần một `<PrismProvider>`. Trang này trình bày cả hai với
những mẫu kiểm thử có khả năng mở rộng tốt.

## TestNetronProvider + đa backend {#testnetronprovider--multi-backend}

| Provider | Khi nào dùng |
| -------- | ------------ |
| **`TestNetronProvider`** (từ `@omnitron-dev/netron-react/test`) | Kiểm thử đơn backend |
| **`MultiBackendProvider`** (từ `@omnitron-dev/netron-react`, truyền vào một client mock) | Kiểm thử đa backend |

`TestNetronProvider` khởi tạo một đối tượng thay thế cho `NetronReactClient`
(thông qua `createTestClient`) để chặn các lời gọi RPC và trả về
dữ liệu mẫu có sẵn từ thuộc tính `mocks` của nó.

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

Gồm hai thành phần:

- **`testConfig.mocks`** — một mảng các mục `MockResponse`
  (`{ service, method, response?, error?, delay? }`). Phương thức `invoke` của
  test client sẽ khớp theo `service.method` và trả về
  `response` định sẵn (hoặc ném ra `error`).
- **`<TestNetronProvider testConfig={{ mocks }}>`** — bọc component
  của bạn bằng một `NetronProvider` được hỗ trợ bởi test client.

Để rẽ nhánh xử lý dựa trên tham số lời gọi, hãy tạo một đối tượng service bằng
**`createMockService<T>(implementations)`** (các phương thức bất đồng bộ, với bất kỳ
tập con nào của interface) và đưa nó vào làm service của client.

## Mock đa backend {#multi-backend-mock}

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Sử dụng trực tiếp `<MultiBackendProvider>` của môi trường production — cung cấp một
client đa backend mock đáp ứng cùng một quy ước
định tuyến.

## Kết hợp với các component Prism {#with-prism-components}

Các component Prism cần có `<PrismProvider>` để cung cấp theme và nơi hiển thị
snackbar. Hãy bọc một lần ở ranh giới ngoài cùng của bài kiểm thử:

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
wrapper này là bắt buộc.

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

`useMutation` cung cấp `isLoading` khi yêu cầu đang được thực thi (không phải
`isPending`), cùng với `isSuccess` / `isError` / `data`.

## Các subscription {#subscriptions}

Đối với các RPC dạng luồng (streaming) được tiêu thụ bởi `useSubscription`, hãy tạo một
service có phương thức trả về một async iterable bằng
`createMockService`, sau đó đưa nó vào làm service của client:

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

Hàm generator sẽ yield từng phần tử theo thứ tự — các component sử dụng
`useSubscription` sẽ nhận được chúng ngay khi dữ liệu tới.

## Suspense và error boundary {#suspense--error-boundary}

Suspense được bật thông qua tùy chọn `suspense: true` trên `useQuery` (không có
hook `useSuspenseQuery` riêng biệt) — tùy chọn này ném promise của tác vụ fetch đang chạy
lên `<Suspense>` gần nhất và chuyển tiếp lỗi lên
error boundary gần nhất:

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

Các bài kiểm thử Suspense + error boundary giúp xác minh luồng "hạ cấp mềm dẻo" (graceful degradation)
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

Với `defaults.staleTime: 0`, mỗi lần mount đều sẽ fetch lại — rất hữu ích để
kiểm chứng "đã fetch N lần" mà không gặp bất ngờ do cache.

## Các export bổ sung của `@omnitron-dev/netron-react/test` {#additional-test-exports}

Bên cạnh `TestNetronProvider`, `createTestClient` và `createMockService`,
subpath `/test` còn export:

- `createWrapper(client?, testConfig?)` — trả về một wrapper cho `renderHook` bọc quanh `TestNetronProvider`.
- `createQueryKey(service, method, ...args)` — tạo các query key đã chuẩn hóa để kiểm chứng cache.
- `expectLoading(result)`, `expectSuccess(result)`, `expectError(result)` — các hàm kiểm chứng trạng thái kết quả query.
- `waitForQuery(timeout?)`, `advanceTimersAndFlush(ms)`, `nextTick()` — các hàm tiện ích timer gọn nhẹ (lưu ý: `waitForQuery` là một khoảng trễ cố định chứ không phải vòng lặp polling, còn `advanceTimersAndFlush` / `nextTick` chờ `setTimeout(resolve, 0)`, vì vậy hãy ưu tiên dùng `waitFor` của Testing Library và `vi.advanceTimersByTimeAsync(ms)` của Vitest khi `vi.useFakeTimers()` đang bật).

## Mẫu kiểm thử form {#form-testing-pattern}

Đối với các form được xây dựng với `<Field>` + `SchemaProvider`:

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

## Kiểm thử định tuyến (routing) {#routing-tests}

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
lịch sử điều hướng mà không cần trình duyệt thật.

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

- **Bọc một lần ở cấp cao nhất.** Tạo một component `TestProviders`
  chứa tất cả provider của bạn (Prism + mock Netron + Router) và
  tái sử dụng nó.
- **Kiểm chứng thông qua DOM**, tránh kiểm tra các chi tiết nội bộ của mock khi có thể.
  `screen.getByText(...)` tốt hơn `expect(mock).toHaveBeenCalled()`
  khi cả hai đều khả dụng.
- **Dùng `userEvent`, không dùng `fireEvent`.** Mô phỏng thao tác người dùng thực tế
  giúp phát hiện nhiều lỗi hơn.
- **Dùng `findBy` cho bất đồng bộ**, `getBy` cho đồng bộ. Không dùng `getBy`
  trước khi một hiệu ứng bất đồng bộ hoàn tất.
- **Một bài kiểm thử cho một hành vi.** Nếu một bài kiểm thử có hai `expect`
  kiểm chứng hai mục đích khác nhau, hãy tách nó ra.

## Các mẫu cần tránh (anti-pattern) {#anti-patterns}

- **Mock trực tiếp `useService`.** Hãy sử dụng `TestNetronProvider` —
  nó giữ nguyên đầy đủ quy ước của hook (loading, error, refetch,
  v.v.).
- **Phớt lờ các cảnh báo `act()`.** Chúng cho thấy cơ chế gộp cập nhật (batching) của React
  đang xảy ra ngoài dự kiến; hãy sửa lại bài kiểm thử.
- **Gọi `fetch` thật trong unit test.** Hãy sử dụng `TestNetronProvider`.
- **Dùng chung trạng thái mock giữa các bài kiểm thử.** Hãy gọi `mockClear()` trong `beforeEach`
  hoặc khởi tạo lại mới.

## Xem thêm {#see-also}

- [Tổng quan về kiểm thử](./index.md)
- [Gói kiểm thử](./testing-package.md)
- [Các mẫu kiểm thử tích hợp](./integration.md)
- [Kiểm thử Netron React](../frontend/netron/testing.md) — API của `TestNetronProvider`
- [Tổng quan về Prism](../frontend/prism/index.md) — Cách kết nối `<PrismProvider>`
