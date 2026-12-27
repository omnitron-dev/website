---
sidebar_position: 5
id: "vi/testing/react"
slug: "/vi/docs/testing/react"
title: "Kiểm thử React"
description: "Kiểm thử các React component gọi Netron — các mẫu sử dụng TestNetronProvider."
locale: "vi"
canonicalId: "testing/react"
canonicalSha256: "b7dbce9c0111b038"
---

# Kiểm thử React {#react-testing}

Các component xây dựng trên `netron-react` cần RPC mock; các Prism
component cần một `<PrismProvider>`. Trang này trình bày cả hai cùng
những mẫu thiết kế có khả năng mở rộng.

## TestNetronProvider + multi-backend {#testnetronprovider--multi-backend}

| Provider | Khi nào dùng |
| -------- | ------------ |
| **`TestNetronProvider`** (từ `@omnitron-dev/netron-react/test`) | Kiểm thử một backend (single-backend) |
| **`MultiBackendProvider`** (từ `@omnitron-dev/netron-react`, truyền vào một mock client) | Kiểm thử nhiều backend (multi-backend) |

`TestNetronProvider` tạo một bản thay thế cho `NetronReactClient`
(thông qua `createTestClient`) để chặn các lời gọi RPC và trả về
dữ liệu mẫu từ danh sách `mocks` của nó.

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

- **`testConfig.mocks`** — một mảng các mục `MockResponse`
  (`{ service, method, response?, error?, delay? }`). Phương thức
  `invoke` của test client khớp theo `service.method` và trả về
  `response` đã cấu hình sẵn (hoặc ném ra `error`).
- **`<TestNetronProvider testConfig={{ mocks }}>`** — bọc component
  của bạn bằng một `NetronProvider` được hỗ trợ bởi test client.

Để rẽ nhánh theo tham số lời gọi, hãy tạo một service object với
**`createMockService<T>(implementations)`** (các phương thức async,
bất kỳ tập con nào của interface) và inject nó làm service của client.

## Mock nhiều backend {#multi-backend-mock}

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Sử dụng trực tiếp `<MultiBackendProvider>` của bản production — cung cấp
một mock multi-backend client đáp ứng cùng hợp đồng định tuyến.

## Với các Prism component {#with-prism-components}

Các Prism component cần một `<PrismProvider>` cho theme + snackbar
host. Bọc một lần ở ranh giới kiểm thử:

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

Đối với các bài kiểm thử sử dụng các block (`<DataGridBlock>`, `<AuthBlock>`, …),
wrapper này là bắt buộc.

## Trạng thái tải + lỗi {#loading--error-states}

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

`useMutation` cung cấp `isLoading` khi yêu cầu đang được xử lý (không phải
`isPending`), cùng với `isSuccess` / `isError` / `data`.

## Subscriptions {#subscriptions}

Đối với các RPC dạng stream được sử dụng bởi `useSubscription`, hãy tạo một
service có phương thức trả về một async iterable với
`createMockService`, sau đó inject nó làm service của client:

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

Generator sẽ yield từng phần tử theo thứ tự — các component sử dụng
`useSubscription` sẽ nhận được chúng ngay khi dữ liệu tới.

## Suspense + error boundary {#suspense--error-boundary}

Suspense chính là tùy chọn `suspense: true` trên `useQuery` (không có
hook `useSuspenseQuery` riêng) — nó ném tiến trình fetch đang chạy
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

Các bài kiểm thử Suspense + error boundary xác minh luồng "giảm cấp nhẹ nhàng"
(graceful degradation) mà môi trường production cần có.

## Kiểm soát cache {#cache-control}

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

Với `staleTime: 0`, mỗi lần mount đều gọi fetch lại — hữu ích cho việc
kiểm chứng "đã fetch N lần" mà không gặp bất ngờ từ cache.

## Mẫu kiểm thử biểu mẫu {#form-testing-pattern}

Đối với các biểu mẫu xây dựng với `<Field>` + `SchemaProvider`:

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

`@testing-library/user-event` mô phỏng thao tác bàn phím / chuột
thực tế — đáng tin cậy hơn nhiều so với `fireEvent`.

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

`MemoryRouter` cho phép bạn đặt URL ban đầu và kiểm tra
history mà không cần trình duyệt thật.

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

Các bộ kiểm thử Playwright E2E nằm tại `packages/prism/tests/e2e/` và `packages/netron-browser/tests/e2e/`.

## Thực hành tốt nhất {#best-practices}

- **Bọc một lần ở cấp cao nhất.** Tạo một component `TestProviders`
  chứa tất cả các provider của bạn (Prism + Netron mocks + Router) và
  tái sử dụng nó.
- **Kiểm chứng thông qua DOM**, không kiểm tra chi tiết nội bộ của mock khi có thể.
  `screen.getByText(...)` tốt hơn `expect(mock).toHaveBeenCalled()`
  khi cả hai đều khả dụng.
- **Dùng `userEvent`, không dùng `fireEvent`.** Mô phỏng thao tác người dùng thực
  giúp phát hiện nhiều lỗi hơn.
- **Dùng `findBy` cho tác vụ bất đồng bộ**, `getBy` cho đồng bộ. Không dùng `getBy`
  trước khi một effect bất đồng bộ hoàn tất.
- **Mỗi bài kiểm thử một hành vi.** Nếu một bài kiểm thử có hai `expect`
  kiểm chứng hai mục đích khác nhau, hãy tách nó ra.

## Các mẫu cần tránh {#anti-patterns}

- **Mock trực tiếp `useService`.** Hãy dùng `TestNetronProvider` —
  nó bảo toàn toàn bộ hợp đồng của hook (loading, error, refetch,
  v.v.).
- **Bỏ qua cảnh báo `act()`.** Chúng cho thấy cơ chế batching của React
  đang hoạt động ngoài dự đoán của bạn; hãy sửa bài kiểm thử.
- **Gọi `fetch` thật trong unit test.** Hãy dùng `TestNetronProvider`.
- **Dùng chung trạng thái mock giữa các bài kiểm thử.** Gọi `mockClear()` trong `beforeEach`
  hoặc khởi tạo lại.

## Xem thêm {#see-also}

- [Tổng quan kiểm thử](./index.md)
- [Gói kiểm thử](./testing-package.md)
- [Các mẫu kiểm thử tích hợp](./integration.md)
- [Kiểm thử Netron React](../frontend/netron/testing.md) — API của `TestNetronProvider`
- [Tổng quan Prism](../frontend/prism/index.md) — cách đấu nối `<PrismProvider>`
