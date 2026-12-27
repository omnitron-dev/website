---
sidebar_position: 10
id: "vi/frontend/netron/testing"
slug: "/vi/docs/frontend/netron/testing"
title: "Kiểm thử"
description: "TestNetronProvider, các mẫu kiểm thử tích hợp, fixture tất định."
locale: "vi"
canonicalId: "frontend/netron/testing"
canonicalSha256: "239d51edac2924f8"
---

# Kiểm thử {#testing}

netron-react cung cấp sẵn các tiện ích kiểm thử (trong
`@omnitron-dev/netron-react/test`) cho phép bạn điều khiển các component
mà không cần backend thực.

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

Không cần tầng truyền tải thực — `TestNetronProvider` tạo một test client
(thông qua `createTestClient`) mà lời gọi `invoke` của nó được chặn xử lý bởi
mảng `mocks`. Các hook hoạt động hoàn toàn giống nhau (`useQuery`,
`useMutation`, `useService`).

Mỗi mục mock là một `MockResponse`: `{ service, method, response?,
error?, delay? }`. Cung cấp `error` để làm cho lời gọi khớp với mục đó
bị reject, và `delay` để mô phỏng độ trễ.

## Phản hồi mock tùy chỉnh {#custom-mock-responses}

Mỗi mục trong `mocks` trả về một `response` **tĩnh** cho một
`service.method`. Để rẽ nhánh theo tham số, hãy ghi đè `invoke` của
client — đó là một phương thức thông thường. `createMockService` tạo một
đối tượng gồm các hàm triển khai phương thức bất đồng bộ mà bạn có thể điều phối tới:

```tsx
import { createTestClient, createMockService, TestNetronProvider }
  from '@omnitron-dev/netron-react/test';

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
phương thức bất đồng bộ. Nó **không** được tự động nối dây vào provider —
hãy điều phối tới nó thông qua `invoke` như trên (hoặc truyền các triển khai `vi.fn()`
để bạn có thể kiểm tra các lời gọi).

## Độ trễ mock {#mock-latency}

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

Thuộc tính `delay` trên từng mock (hoặc `testConfig.defaultDelay`) cho phép bạn kiểm tra
các trạng thái đang tải trung gian trước khi phản hồi hoàn tất.

## Kiểm thử đa backend {#multi-backend-tests}

Đối với các ứng dụng đa backend, hãy dựng một `MultiBackendProvider` bao quanh một
mock multi-backend client trong phần thiết lập kiểm thử của bạn — các tiện ích kiểm thử
chỉ tập trung vào luồng một client; các hook đa backend
(`useBackendService`, …) sẽ đọc từ bất kỳ
`<MultiBackendProvider>` nào bạn cung cấp.

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Xem [Đa backend](./multi-backend.md) để biết API
`MultiBackendProvider` trên môi trường production mà mock client phải đáp ứng.

## Kiểm soát bộ nhớ đệm trong kiểm thử {#cache-control-in-tests}

```tsx
import { createTestClient, TestNetronProvider }
  from '@omnitron-dev/netron-react/test';

const client = createTestClient({
  mocks:  [{ service: 'users', method: 'getUser', response: user }],
  config: { cache: { staleTime: 0, cacheTime: 0 } },   // disable cache for predictability
});

render(<TestNetronProvider client={client}><App /></TestNetronProvider>);
```

`createTestClient(config?)` tạo ra client; hãy truyền cấu hình tinh chỉnh bộ nhớ đệm
qua `config`. Với `staleTime: 0`, mỗi lần mount đều sẽ tải lại dữ liệu —
rất hữu ích khi cần kiểm tra khẳng định "đã tải N lần" mà không bị bộ nhớ đệm gây bất ngờ.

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

## Kiểm tra mutation {#mutation-assertions}

Đặt spy lên `invoke` của client để kiểm tra một mutation đã được kích hoạt với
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

`useMutation` cung cấp `isLoading` trong khi mutation đang thực thi
(cùng với `isSuccess` / `isError` / `data`).

## Kiểm thử Suspense + error boundary {#suspense--error-boundary-tests}

Suspense là tùy chọn `suspense: true` trên `useQuery` — nó khiến
hook ném tiến trình tải đang chạy lên `<Suspense>` gần nhất,
và chuyển tiếp lỗi lên error boundary gần nhất:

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

## Kiểm thử tích hợp với backend thực {#integration-tests-against-a-real-backend}

Để có độ tin cậy cao hơn, hãy trỏ các bài kiểm thử tới một Titan dev
server đang chạy:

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
import { createTestClient, advanceTimersAndFlush }
  from '@omnitron-dev/netron-react/test';

vi.useFakeTimers();

const client = createTestClient({ /* ... */ });
render(<NetronProvider client={client}><Polling /></NetronProvider>);

await screen.findByText('initial');

await advanceTimersAndFlush(30_000);    // trigger refetch interval + flush microtasks

await screen.findByText('refreshed');

vi.useRealTimers();
```

`advanceTimersAndFlush(ms)` đẩy nhanh fake timer của vitest và
xả các microtask đang chờ; `nextTick()` đợi một tick đơn lẻ.

## Thực hành tốt nhất {#best-practices}

- **Mock theo từng tệp kiểm thử**, không mock toàn cục. Việc chia sẻ mock giữa
  các bài kiểm thử sẽ gây ra sự phụ thuộc vào thứ tự chạy.
- **Đặt lại mock** (`vi.clearAllMocks()`) trong `beforeEach` nếu bạn
  dùng chung giữa các khối `it`.
- **Kiểm tra cả lời gọi + UI**. Chỉ gọi được mock không phải là bằng chứng;
  kết quả hiển thị cho người dùng mới là điều cần xác thực.
- Dùng **`staleTime: 0`** trong kiểm thử để đảm bảo tính dự đoán được.
- **Một bài kiểm thử cho mỗi hành vi**, không phải cho mỗi phương thức. "Hiển thị đang tải,
  sau đó là dữ liệu" + "hiển thị lỗi khi thất bại" là hai bài kiểm thử riêng.
- Dùng **kiểm thử tích hợp** cho các luồng chuẩn (happy path) quan trọng; dùng kiểm
  thử đơn vị với mock cho các trường hợp biên.

## Các mẫu cần tránh {#anti-patterns}

- **Mock trực tiếp `fetch`.** Cách này bỏ qua logic của client;
  hãy dùng `TestNetronProvider`.
- **Dùng chung mock cũ giữa các bài kiểm thử.** Rò rỉ trạng thái; gây ra các lỗi
  khó hiểu.
- **Kiểm thử chi tiết cài đặt.** Kiểm tra "gọi `cache.set`"
  rất dễ vỡ; kiểm tra "hiển thị giá trị đã cập nhật" mới bền vững.
- **Dùng backend thực trong kiểm thử đơn vị.** Chậm, thiếu ổn định, khó khởi tạo dữ liệu —
  hãy dành riêng cho bộ kiểm thử tích hợp.

## Xem thêm {#see-also}

- [netron-react](./react.md) — các hook được kiểm thử
- [Đa backend](./multi-backend.md) — `MultiBackendProvider`
- [Bộ nhớ đệm](./caching.md) — tinh chỉnh `staleTime` cho kiểm thử
