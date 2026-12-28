---
sidebar_position: 10
id: "vi/frontend/netron/testing"
slug: "/vi/docs/frontend/netron/testing"
title: "Kiểm thử"
description: "TestNetronProvider, các mẫu kiểm thử tích hợp và fixture có tính tất định."
locale: "vi"
canonicalId: "frontend/netron/testing"
canonicalSha256: "68d7181aa4b402dd"
---

# Kiểm thử {#testing}

netron-react cung cấp các tiện ích kiểm thử (nằm trong
`@omnitron-dev/netron-react/test`) cho phép bạn chạy các component
mà không cần backend thật.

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

Không cần tầng truyền tải thật — `TestNetronProvider` tạo một test client
(thông qua `createTestClient`) có phương thức `invoke` được chặn xử lý bởi
mảng `mocks`. Các hook hoạt động hoàn toàn giống nhau (`useQuery`,
`useMutation`, `useService`).

Mỗi phần tử mock là một `MockResponse`: `{ service, method, response?,
error?, delay? }`. Truyền `error` để làm cho lời gọi khớp bị từ chối (reject),
và truyền `delay` để mô phỏng độ trễ.

## Phản hồi mock tùy chỉnh {#custom-mock-responses}

Mỗi phần tử trong `mocks` trả về một `response` **tĩnh** cho một
`service.method`. Để rẽ nhánh theo tham số, hãy ghi đè `invoke` của
client — đó là một phương thức thông thường. `createMockService` tạo một
đối tượng gồm các hàm triển khai bất đồng bộ mà bạn có thể điều phối tới:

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

`createMockService(implementations)` trả về một đối tượng thuần chứa các
phương thức bất đồng bộ. Nó **không** tự động được gắn vào provider —
hãy điều phối tới nó thông qua `invoke` như trên (hoặc truyền vào các hàm triển khai
`vi.fn()` để bạn có thể kiểm chứng các lần gọi).

## Mô phỏng độ trễ {#mock-latency}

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

Thuộc tính `delay` cho từng mock (hoặc `testConfig.defaultDelay`) cho phép bạn
kiểm chứng các trạng thái đang tải trung gian trước khi phản hồi hoàn tất.

## Kiểm thử đa backend {#multi-backend-tests}

Đối với các ứng dụng đa backend, hãy dựng một `MultiBackendProvider` bọc quanh
một mock multi-backend client trong phần thiết lập kiểm thử của bạn — các tiện ích kiểm thử
tập trung vào luồng một client duy nhất; các hook đa backend
(`useBackendService`, …) sẽ đọc từ bất kỳ `<MultiBackendProvider>` nào
bạn cung cấp.

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Xem [Đa backend](./multi-backend.md) để biết API
`MultiBackendProvider` ở môi trường production mà mock client phải đáp ứng.

## Kiểm soát bộ nhớ đệm trong kiểm thử {#cache-control-in-tests}

```tsx
import { createTestClient, TestNetronProvider }
  from '@omnitron-dev/netron-react/test';

const client = createTestClient({
  mocks:  [{ service: 'users', method: 'getUser', response: user }],
  config: { defaults: { staleTime: 0, cacheTime: 0 } },   // disable cache for predictability
});

render(<TestNetronProvider client={client}><App /></TestNetronProvider>);
```

`createTestClient(config?)` tạo client; truyền các giá trị mặc định cho truy vấn như
`staleTime` và `cacheTime` dưới `config.defaults` (không phải `config.cache`, vốn
dùng để cấu hình giới hạn dung lượng như `maxEntries`, `maxConcurrent` và `maxQueued`).
Với `staleTime: 0`, mỗi lần mount đều tải lại dữ liệu — hữu ích để kiểm chứng
"đã fetch N lần" mà không bị bất ngờ bởi bộ nhớ đệm.

## Trạng thái tải + lỗi {#loading--error-states}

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

## Kiểm chứng mutation {#mutation-assertions}

Theo dõi (spy) phương thức `invoke` của client để kiểm chứng một mutation đã được kích hoạt với
đúng tham số — proxy sẽ gọi `invoke(service, method, args)`:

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

`useMutation` cung cấp `isLoading` trong khi mutation đang được thực thi
(cùng với `isSuccess` / `isError` / `data`).

## Kiểm thử Suspense + error boundary {#suspense--error-boundary-tests}

Suspense là tùy chọn `suspense: true` trên `useQuery` — nó khiến
hook ném tác vụ fetch đang chạy tới `<Suspense>` gần nhất,
và chuyển tiếp lỗi tới error boundary gần nhất:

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

## Kiểm thử tích hợp với backend thật {#integration-tests-against-a-real-backend}

Để có độ tin cậy cao hơn, hãy trỏ các bài kiểm thử tới một dev server Titan
đang chạy:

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

Chạy song song với stack `test` của daemon omnitron:

```bash
omnitron stack start my-project test
pnpm test:integration
omnitron stack stop my-project test
```

## Đồng hồ tất định {#deterministic-clock}

Đối với các hành vi phụ thuộc vào thời gian (`refetchInterval`, thử lại,
debounce):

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

Ưu tiên `vi.advanceTimersByTimeAsync(ms)` khi `vi.useFakeTimers()` đang bật
(các hàm hỗ trợ cũ `advanceTimersAndFlush(ms)` và `nextTick()` đợi
`setTimeout(..., 0)` và sẽ bị treo nếu `setTimeout` bị mock; tương tự,
`waitForQuery(timeout)` là một khoảng trễ hẹn giờ cố định chứ không phải hàm polling, vì vậy
hãy dùng `waitFor` / `findBy*` của Testing Library cho các câu lệnh kiểm chứng).

## Thực hành tốt nhất {#best-practices}

- **Mock theo từng tệp kiểm thử**, không mock toàn cục. Việc chia sẻ mock giữa
  các bài kiểm thử gây ra sự phụ thuộc vào thứ tự chạy.
- **Đặt lại mock** (`vi.clearAllMocks()`) trong `beforeEach` nếu bạn
  dùng chung giữa các khối `it`.
- **Kiểm chứng cả lệnh gọi + UI**. Việc gọi được mock chưa phải bằng chứng;
  kết quả hiển thị cho người dùng mới là bằng chứng.
- **`staleTime: 0`** trong kiểm thử để đảm bảo tính dự đoán được.
- **Mỗi bài kiểm thử một hành vi**, không phải một phương thức. "Hiển thị đang tải,
  rồi hiển thị dữ liệu" + "hiển thị lỗi khi thất bại" là hai bài kiểm thử.
- **Kiểm thử tích hợp** cho luồng thành công quan trọng; kiểm thử
  đơn vị với mock cho các trường hợp biên.

## Các mẫu cần tránh {#anti-patterns}

- **Mock trực tiếp `fetch`.** Bỏ qua logic của client;
  hãy dùng `TestNetronProvider`.
- **Mock cũ bị chia sẻ giữa các bài kiểm thử.** Rò rỉ trạng thái; gây lỗi
  khó hiểu.
- **Kiểm thử chi tiết triển khai.** "Gọi `cache.set`"
  rất dễ vỡ; "hiển thị giá trị đã cập nhật" mới bền vững.
- **Dùng backend thật trong kiểm thử đơn vị.** Chậm, thiếu ổn định, khó khởi tạo dữ liệu mẫu —
  hãy dành cho bộ kiểm thử tích hợp.

## Xem thêm {#see-also}

- [netron-react](./react.md) — các hook đang được kiểm thử
- [Đa backend](./multi-backend.md) — `MultiBackendProvider`
- [Bộ nhớ đệm](./caching.md) — tinh chỉnh `staleTime` cho kiểm thử
