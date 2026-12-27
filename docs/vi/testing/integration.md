---
sidebar_position: 3
id: "vi/testing/integration"
slug: "/vi/docs/testing/integration"
title: "Các mẫu kiểm thử tích hợp"
description: "Application thật, ranh giới giả lập — các công thức mở rộng quy mô hiệu quả."
locale: "vi"
canonicalId: "testing/integration"
canonicalSha256: "e927caed7e9f97dc"
---

# Các mẫu kiểm thử tích hợp {#integration-patterns}

Tầng tích hợp là nơi ẩn chứa khoảng 70% số lỗi. Các module kết nối với nhau bằng DI thật, nhưng các dịch vụ bên ngoài (DB, mailer, nhà cung cấp thanh toán, S3) được giả lập. Đây là tầng có tỷ lệ tín hiệu trên nhiễu cao nhất.

## Mẫu cơ bản {#the-base-pattern}

```typescript
import { describe, beforeEach, afterEach, it, expect } from 'vitest';
import { createTestModule, type TestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

describe('user invite flow', () => {
  let mod: TestModule;

  beforeEach(() => {
    mod = createTestModule({
      modules: [AppModule],
      providers: [
        [MAILER_TOKEN, { useClass: FakeMailer }],
        [PAYMENT_PROVIDER, { useClass: FakeProvider }],
      ],
    });
  });

  afterEach(async () => {
    await mod.cleanup();
  });

  it('happy path', async () => {
    const container = mod.getContainer();
    const users = container.resolve(UsersService);
    const mailer = container.resolve(MAILER_TOKEN) as FakeMailer;

    await users.invite({ email: 'a@b.c' });

    expect(mailer.sent).toMatchObject([{ to: 'a@b.c', template: 'invite' }]);
  });
});
```

Các thành phần:

- **`createTestModule`** lắp ráp một container từ các module, phần ghi đè provider và các mock của bạn. Hãy gọi `createApplication()` trên đó khi một bài test cần vòng đời `Application` đầy đủ thay vì chỉ cần container.
- **`providers`** nhận các cặp `[token, definition]` và thay thế các dịch vụ ở ranh giới bên ngoài bằng bản giả lập. `mocks` nhận các mục `{ token, mock, spy? }` khi bạn muốn dùng một mock object thay vì một class.
- **`getContainer().resolve(...)`** lấy ra bất kỳ thành phần nào, bao gồm cả các bản giả lập, để bài test có thể kiểm tra những gì đã được gọi.
- **`cleanup()`** hủy container và mọi thứ mà nó đã khởi chạy.

Tính cô lập transaction không phải là một phần của API này — hãy tự thiết lập nó trong `beforeEach`/`afterEach` của bạn xoay quanh kết nối mà module của bạn resolve, hoặc cấp cho mỗi worker một database riêng (xem bên dưới).

## Các mẫu giả lập {#fake-patterns}

### Mailer giả lập {#fake-mailer}

```typescript
class FakeMailer implements IMailer {
  public sent: SentMessage[] = [];

  async send(msg: SentMessage) {
    this.sent.push(msg);
  }
}
```

Chỉ ghi lại các lần gọi. Kiểm chứng trên `sent` sau khi thực hiện hành động.

### Đồng hồ giả lập {#fake-clock}

```typescript
import { vi } from 'vitest';

beforeEach(() => vi.useFakeTimers());
afterEach(()  => vi.useRealTimers());

it('respects backoff', async () => {
  const promise = withRetry(() => failOnce());
  await vi.advanceTimersByTimeAsync(500);
  await vi.advanceTimersByTimeAsync(1_000);
  expect(await promise).toBe('success');
});
```

Hãy dùng fake timer cho **mọi thứ phụ thuộc vào thời gian** — backoff, TTL, cron, debounce. Đồng hồ thật khiến các bài test chạy chậm và thiếu ổn định.

### Stub HTTP bên ngoài {#stubbed-external-http}

```typescript
import { setupServer } from 'msw/node';
import { http, HttpResponse } from 'msw';

const server = setupServer(
  http.get('https://api.partner.example/v1/users/:id', () =>
    HttpResponse.json({ id: 'remote-1', email: 'partner@x.com' })),
);

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(()  => server.close());
```

[`msw`](https://mswjs.io/) chặn ở tầng mạng mà không cần thay đổi mã nguồn ứng dụng.

## Chi tiết về rollback transaction {#transaction-rollback-in-detail}

```typescript
app = await createTestApp({
  database: 'rollback',                  // implies wrapping
  modules:  [AppModule],
});
```

Cơ chế bên dưới:

```typescript
// Pseudo:
beforeEach: await db.exec('BEGIN');
afterEach:  await db.exec('ROLLBACK');
```

- Mỗi bài test bắt đầu với một trạng thái DB sạch.
- Không cần `TRUNCATE` giữa các bài test — nhanh hơn nhiều bậc.
- Tính cô lập của bài test là thật (transaction chỉ nhìn thấy dữ liệu seed, sau đó là các thao tác ghi của chính nó).

**Lưu ý**: các bài test trải rộng trên nhiều kết nối sẽ không nhìn thấy thao tác ghi của nhau (khác transaction). Hãy chuyển những bài test đó sang E2E.

## Kiểm thử vòng đời {#lifecycle-test}

```typescript
it('runs onStart hooks in dependency order', async () => {
  const calls: string[] = [];

  class AModule implements OnStart {
    async onStart() { calls.push('A'); }
  }
  class BModule implements OnStart {
    async onStart() { calls.push('B'); }
  }

  const app = await createTestApp({
    modules: [
      { provide: 'A', useClass: AModule },
      { provide: 'B', useClass: BModule, dependencies: ['A'] },
    ],
  });
  await app.start();

  expect(calls).toEqual(['A', 'B']);
  await app.dispose();
});
```

Kiểm chứng thứ tự vòng đời, việc kích hoạt hook và cơ chế lan truyền lỗi.

## Tích hợp cơ sở dữ liệu {#database-integration}

### SQLite trong bộ nhớ {#in-memory-sqlite}

```typescript
app = await createTestApp({
  database: 'memory',                    // sqlite :memory:
  modules:  [AppModule],
});
```

Sử dụng khi:
- Các bài test chủ yếu thực hiện thao tác đọc và không dùng đến các tính năng đặc thù của Postgres.
- Ưu tiên tốc độ hơn tính sát thực tế.

### Postgres thật {#real-postgres}

Hãy dùng Postgres thật khi RLS, trigger, advisory lock hoặc truy vấn jsonb đóng vai trò quan trọng, hoặc khi schema mang tính đặc thù của Postgres. Stack kiểm thử dùng chung có thể được truy cập thông qua các env helper:

```typescript
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

mod = createTestModule({
  modules: [AppModule],
  providers: [[DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }]],
});
```

### DB kiểm thử do Docker quản lý {#docker-managed-test-db}

Khi một bộ test cần instance riêng thay vì dùng stack chung:

```typescript
import { DatabaseTestManager, type DockerContainer } from '@omnitron-dev/testing/docker';

let postgres: DockerContainer;

beforeAll(async () => {
  postgres = await DatabaseTestManager.createPostgresContainer({ port: 'auto' });
}, 60_000);

afterAll(async () => {
  await postgres.cleanup();
});

beforeEach(() => {
  const port = postgres.ports.get(5432);
  mod = createTestModule({
    modules: [AppModule],
    providers: [[DATABASE_URL_TOKEN, { useValue: `postgres://test:test@localhost:${port}/test` }]],
  });
});
```

`port: 'auto'` yêu cầu hệ điều hành cấp một cổng trống và là cơ chế cho phép nhiều bộ test chạy song song — dùng cổng cố định sẽ khiến chúng xung đột, và lỗi xảy ra sẽ nhắc đến một cổng mà bài test chưa từng chọn.

## Kiểm thử tích hợp Netron {#netron-integration-tests}

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';
import { NetronClient } from '@omnitron-dev/netron-browser';
import type { Application } from '@omnitron-dev/titan';

describe('end-to-end users service', () => {
  let mod: TestModule;
  let app: Application;
  let client: NetronClient;

  beforeEach(async () => {
    mod = createTestModule({ modules: [AppModule] });
    app = await mod.createApplication();
    await app.start();

    // Register the transport server with `port: 0` and read back the port
    // the OS assigned — the server reports the port it bound, not the one
    // it was asked for.
    const port = app.netron.transportServers.get('http')!.port!;
    client = new NetronClient({ url: `http://localhost:${port}` });
    await client.connect();
  });

  afterEach(async () => {
    await client.disconnect();
    await mod.cleanup();
  });

  it('returns a user over the wire', async () => {
    const users = await client.service<UsersService>('users');
    const u     = await users.findById('u_42');
    expect(u.email).toBe('a@b.c');
  });
});
```

Đây là bài test tích hợp có giá trị cao nhất — định dạng truyền tải thật, tuần tự hóa thật, xác thực thật, middleware thật. Nó bắt được một nhóm lỗi lớn mà các bài test giả lập RPC thường bỏ sót.

## Kiểm chứng hướng sự kiện {#event-driven-assertions}

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

it('fires user.created after invite', async () => {
  const container = mod.getContainer();
  const bus = container.resolve(EVENT_BUS_TOKEN);
  const users = container.resolve(UsersService);

  const eventPromise = waitForEvents(bus, ['user.created'], 2_000);
  await users.invite({ email: 'a@b.c' });

  const [user] = await eventPromise;
  expect(user.email).toBe('a@b.c');
});
```

`waitForEvents` trả về một payload cho mỗi tên sự kiện, đúng theo thứ tự đã yêu cầu. Hãy thiết lập lệnh chờ **trước khi** kích hoạt hành động — tránh hoàn toàn race condition. `createEventSpy(bus, 'user.created')` là lựa chọn thay thế khi bạn muốn kiểm tra mọi thứ đã được phát ra thay vì chỉ đợi sự kiện đầu tiên.

## Các route tùy chỉnh {#custom-routes}

Các route tùy chỉnh đi kèm với RPC cần có các bài test riêng:

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron.getPort('http');

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

Gọi route bằng một lệnh `fetch` thông thường; kiểm chứng status, headers và body.

## Ngân sách tốc độ {#speed-budget}

Để một bộ test tích hợp luôn chạy nhanh:

| Tầng | Ngân sách mỗi bài test |
| ---- | ---------------------- |
| Module thuần | <50 ms |
| Có DB trong bộ nhớ | <100 ms |
| Có rollback Postgres | <200 ms |
| Có khứ hồi HTTP thật | <500 ms |
| Có khởi tạo Docker | loại trừ khỏi bộ test thông thường |

Nếu vượt quá các ngưỡng này, có thể bạn đang kiểm thử quá nhiều thứ trong một bài test — hãy tách nhỏ bài test ra hoặc đẩy sang E2E.

## Lưu ý cho CI {#ci-considerations}

- **Chạy song song**: Vitest fork tiến trình theo từng tệp. Các bài test trong cùng một tệp dùng chung một tiến trình; các bài test ở khác tệp thì không. Hãy giữ trạng thái ở cấp độ tệp ở mức tối thiểu.
- **Kết nối DB**: giới hạn kích thước pool trong cấu hình test; nhiều worker chạy song song + pool lớn = cạn kiệt kết nối.
- **Tái sử dụng container**: trên CI, ưu tiên tái sử dụng các Docker container qua các lần chạy (đánh dấu bằng một tên cố định + không tự động dừng).
- **Cập nhật snapshot**: chỉ cho phép khi chạy rõ ràng `pnpm test --update` — không bao giờ tự động cập nhật trên CI.

## Thực hành tốt nhất {#best-practices}

- **Một bài test, một hành vi.** Một bài test thất bại nên chỉ ra đúng một thay đổi duy nhất.
- **Dùng DI thật trong kiểm thử tích hợp**, không dùng stub. Các stub của DI sẽ che giấu lỗi đấu nối (wiring).
- **Vòng đời `Application` thật**, không mock các hook.
- **Ghi đè tại các ranh giới**: mailer, nhà cung cấp thanh toán, API bên thứ ba. Không ghi đè các dịch vụ nội bộ.
- **Giả lập đồng hồ**, không bao giờ dùng sleep.

## Các phản mẫu (Anti-pattern) {#anti-patterns}

- **Kiểm chứng dựa trên đầu ra log.** Log có thể thay đổi; hãy kiểm chứng trên trạng thái quan sát được.
- **Kiểm chứng trạng thái riêng tư (private state).** Hãy dùng các public API để kiểm tra bên trong.
- **Phụ thuộc vào thứ tự chạy test.** Mỗi bài test phải hoạt động độc lập.
- **Dùng chung app giữa các bài test** mà không đặt lại đúng cách. Rò rỉ trạng thái giữa các bài test rất khó phát hiện.
- **Dùng snapshot test cho đầu ra không tất định.** Dấu thời gian, ID, mã băm — hãy loại trừ hoặc làm sạch trước khi so sánh.

## Xem thêm {#see-also}

- [Tổng quan về kiểm thử](./index.md)
- [Gói kiểm thử](./testing-package.md) — API `createTestApp`
- [Kiểm thử component React](./react.md)
- [Kiểm thử đa runtime](./cross-runtime.md)
- [Titan / Kiểm thử / Ghi đè DI](../titan/testing/di-overrides.md)
