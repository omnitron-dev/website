---
sidebar_position: 10
id: "vi/frontend/netron/testing"
slug: "/vi/docs/frontend/netron/testing"
title: "Kiểm thử"
description: "TestNetronProvider, các mẫu kiểm thử tích hợp và dữ liệu giả lập xác định."
locale: "vi"
canonicalId: "frontend/netron/testing"
canonicalSha256: "23f559c95b0d2b2c"
---

# Kiểm thử {#testing}

netron-react đi kèm các tiện ích kiểm thử (nằm trong
`@omnitron-dev/netron-react/test`) cho phép bạn chạy và kiểm tra component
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

Không cần tầng truyền tải thực — `TestNetronProvider` khởi tạo một test client
(thông qua `createTestClient`) có phương thức `invoke` được chặn và xử lý bởi mảng
`mocks`. Các hook hoạt động giống hệt bình thường (`useQuery`,
`useMutation`, `useService`).

Mỗi mục mock là một `MockResponse`: `{ service, method, response?,
error?, delay? }`. Truyền `error` để khiến lời gọi tương ứng
bị reject, và `delay` để mô phỏng độ trễ mạng.

Các điểm cần lưu ý về `TestNetronProvider` / `createTestClient`:
- Khi bỏ qua `client`, `TestNetronProvider` sẽ tạo một `createTestClient(testConfig)` **mới**
  ở mỗi lần render — hãy truyền một prop `client` ổn định
  bất cứ khi nào bài kiểm thử render lại và kỳ vọng trạng thái cache của query được giữ nguyên.
- Các mục `service.method` trùng lặp trong `mocks` sẽ ghi đè lên các mục trước đó trong
  bảng tra cứu (hãy ghi đè `client.invoke` tùy chỉnh nếu cần trả về các phản hồi tuần tự).
- `mock.delay` không lắng nghe `AbortSignal`, và `createTestClient` chỉ chặn
  `invoke` (không chặn `subscribe`).

`@omnitron-dev/netron-react/test` cũng export `createWrapper(client?, testConfig?)`
(một wrapper cho `renderHook`), `createQueryKey(...parts)` (thêm `'test'` vào đầu,
trả về `['test', ...parts]` để tạo query key cô lập cho kiểm thử), cùng các hàm trợ giúp trạng thái query
`expectLoading(result)`, `expectSuccess(result)` và `expectError(result)`.

## Phản hồi mock tùy chỉnh {#custom-mock-responses}

Mỗi mục trong `mocks` trả về một `response` **tĩnh** cho một
`service.method`. Để phân nhánh dựa trên đối số truyền vào, hãy ghi đè phương thức
`invoke` của client — đây chỉ là một phương thức thông thường. `createMockService` tạo một
object chứa các hàm triển khai bất đồng bộ để bạn điều phối tới đó:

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

`createMockService(implementations)` trả về một object thuần chứa
các phương thức bất đồng bộ. Nó **không** tự động gắn vào provider —
hãy điều phối tới nó qua `invoke` như trên (hoặc truyền các hàm triển khai `vi.fn()`
để bạn có thể kiểm tra số lần và tham số gọi).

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

Đối với ứng dụng đa backend, hãy dựng một `MultiBackendProvider` bọc quanh một
multi-backend client giả lập trong phần thiết lập kiểm thử — các tiện ích kiểm thử
tập trung vào luồng single-client; còn các hook đa backend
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

Xem [Đa backend](./multi-backend.md) để biết API `MultiBackendProvider` ở môi trường production
mà mock client phải đáp ứng.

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

`createTestClient(config?)` khởi tạo client; hãy truyền các giá trị mặc định cho query như
`staleTime` và `cacheTime` trong `config.defaults` (không phải `config.cache`, vốn dùng để
cấu hình giới hạn dung lượng như `maxEntries`, `maxConcurrent` và `maxQueued`).
Với `staleTime: 0`, mỗi lần mount sẽ fetch lại — rất hữu ích để kiểm tra "đã fetch N
lần" mà không gặp bất ngờ từ bộ nhớ đệm.

## Trạng thái đang tải + lỗi {#loading--error-states}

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

## Kiểm tra mutation {#mutation-assertions}

Theo dõi (spy) phương thức `invoke` của client để kiểm tra một mutation đã được gọi với
đúng các đối số — proxy sẽ gọi `invoke(service, method, args)`:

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

`useMutation` cung cấp `isLoading` trong khi mutation đang chạy
(cùng với `isSuccess` / `isError` / `data`).

## Kiểm thử Suspense + error boundary {#suspense--error-boundary-tests}

Suspense được kích hoạt qua tùy chọn `suspense: true` trên `useQuery` — tùy chọn này khiến
hook ném tiến trình fetch đang chạy lên `<Suspense>` gần nhất,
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
          {/* SuspenseUserCard calls useQuery({ queryKey: [...], queryFn, suspense: true }) or users.getUser.useQuery([userId], { suspense: true }) */}
          <SuspenseUserCard userId="1" />
        </Suspense>
      </ErrorBoundary>
    </TestNetronProvider>
  );

  return waitFor(() => expect(screen.getByText('caught')).toBeInTheDocument());
});
```

## Kiểm thử tích hợp với backend thực {#integration-tests-against-a-real-backend}

Để có độ tin cậy cao hơn, hãy trỏ bài kiểm thử tới một Titan dev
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

## Đồng hồ xác định {#deterministic-clock}

Đối với các hành vi nhạy cảm với thời gian (`refetchInterval`, cơ chế thử lại,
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

Hãy ưu tiên `vi.advanceTimersByTimeAsync(ms)` khi `vi.useFakeTimers()` đang bật
(các hàm trợ giúp cũ `advanceTimersAndFlush(ms)` và `nextTick()` đợi
`setTimeout(..., 0)` nên sẽ bị treo nếu `setTimeout` đang bị mock; tương tự,
`waitForQuery(timeout)` chỉ là một khoảng trễ timer cố định chứ không phải hàm polling, vì vậy
hãy dùng `waitFor` / `findBy*` của Testing Library để kiểm tra kết quả).

## Thực hành tốt nhất {#best-practices}

- **Mock theo từng tệp kiểm thử**, không mock toàn cục. Việc dùng chung mock giữa các
  bài kiểm thử gây ra sự phụ thuộc vào thứ tự chạy.
- **Đặt lại mock** (`vi.clearAllMocks()`) trong `beforeEach` nếu bạn
  dùng chung giữa các khối `it`.
- **Kiểm tra cả lời gọi lẫn UI**. Chỉ gọi được mock chưa phải là bằng chứng;
  kết quả hiển thị cho người dùng mới là điều quan trọng.
- **Đặt `staleTime: 0`** trong kiểm thử để đảm bảo tính dự đoán được.
- **Một bài kiểm thử cho mỗi hành vi**, không phải cho mỗi phương thức. "Hiển thị trạng thái đang tải,
  sau đó hiện dữ liệu" + "hiển thị lỗi khi thất bại" là hai bài kiểm thử riêng.
- **Kiểm thử tích hợp** cho luồng chính quan trọng; kiểm thử đơn vị
  với mock cho các trường hợp biên.

## Phản mẫu cần tránh {#anti-patterns}

- **Mock trực tiếp `fetch`.** Làm bỏ qua logic của client;
  hãy dùng `TestNetronProvider`.
- **Dùng chung mock cũ giữa các bài kiểm thử.** Rò rỉ trạng thái; gây ra các lỗi
  khó hiểu.
- **Kiểm thử chi tiết triển khai nội bộ.** "Gọi `cache.set`"
  rất dễ vỡ; "hiển thị giá trị đã cập nhật" mới bền vững.
- **Dùng backend thực trong kiểm thử đơn vị.** Chậm, thiếu ổn định, khó khởi tạo dữ liệu mẫu —
  hãy dành cho bộ kiểm thử tích hợp.

## Xem thêm {#see-also}

- [netron-react](./react.md) — các hook được kiểm thử
- [Đa backend](./multi-backend.md) — `MultiBackendProvider`
- [Bộ nhớ đệm](./caching.md) — tinh chỉnh `staleTime` cho kiểm thử
