---
sidebar_position: 3
id: "vi/testing/integration"
slug: "/vi/docs/testing/integration"
title: "Các mẫu kiểm thử tích hợp"
description: "Application thật, ranh giới giả lập — những công thức dễ mở rộng."
locale: "vi"
canonicalId: "testing/integration"
canonicalSha256: "3f61bffeb4e0d74e"
---

# Các mẫu kiểm thử tích hợp {#integration-patterns}

Tầng tích hợp là nơi khoảng ~70% lỗi ẩn náu. Các module được kết nối
với nhau bằng DI thật, nhưng các dịch vụ bên ngoài (DB, mailer,
nhà cung cấp thanh toán, S3) được giả lập. Đây là tầng có tỷ lệ
tín hiệu trên nhiễu cao nhất.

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

- **`createTestModule`** lắp ráp một container từ các module,
  phần ghi đè provider và mock của bạn. Hãy gọi `createApplication()` trên đó
  khi bài kiểm thử cần toàn bộ vòng đời `Application` thay vì chỉ cần
  container.
- **`providers`** nhận các cặp `[token, definition]` và thay thế
  các dịch vụ ở ranh giới bên ngoài bằng bản giả lập. `mocks` nhận
  các mục `{ token, mock, spy? }` khi bạn muốn dùng một đối tượng mock thay
  vì một class.
- **`getContainer().resolve(...)`** lấy ra bất kỳ thứ gì, bao gồm cả
  các bản giả lập, để bài kiểm thử có thể kiểm tra xem những gì đã được gọi.
- **`cleanup()`** giải phóng container và mọi thứ mà nó đã khởi chạy.

Việc cô lập giao dịch không nằm trong API này — hãy tự sắp xếp nó trong
`beforeEach`/`afterEach` của bạn xung quanh kết nối mà module của bạn resolve,
hoặc cấp cho mỗi worker cơ sở dữ liệu riêng (xem bên dưới).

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

Chỉ ghi lại các lần gọi. Khẳng định trên `sent` sau khi thực hiện hành động.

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

Dùng bộ đếm thời gian giả cho **mọi thứ phụ thuộc vào thời gian** — backoff,
TTL, cron, debounce. Đồng hồ thật khiến các bài kiểm thử chạy chậm và không ổn định.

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

[`msw`](https://mswjs.io/) chặn ở tầng mạng
mà không làm thay đổi mã nguồn ứng dụng.

## Cô lập và dọn dẹp cơ sở dữ liệu {#transaction-rollback-in-detail}

Dùng `DatabaseTestingModule.forTest(...)` và `DatabaseTestingService` từ
`@omnitron-dev/testing/titan` khi một bộ kiểm thử cần dọn dẹp schema lặp lại được,
nạp dữ liệu mẫu (seeding) hoặc tạo schema cô lập cho từng bộ kiểm thử:

```typescript
import {
  createTestModule,
  DatabaseTestingModule,
  DATABASE_TESTING_SERVICE,
  type DatabaseTestingService,
} from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

const mod = createTestModule({
  modules: [
    DatabaseTestingModule.forTest({
      connection: { dialect: 'postgres', connection: process.env.TEST_POSTGRES_URL! },
      autoClean: true,
      preserveTables: ['migrations'],
    }),
    AppModule,
  ],
});

const dbTesting = mod.getContainer().resolve(DATABASE_TESTING_SERVICE) as DatabaseTestingService;
await dbTesting.initialize();
```

Gọi `await dbTesting.beforeEach()` và `await dbTesting.afterEach()` trong các
hook kiểm thử của bạn để dọn dẹp và tùy chọn nạp lại dữ liệu cho các bảng giữa các bài kiểm thử,
và gọi `await dbTesting.afterAll()` trong phần teardown. Khi một bài kiểm thử bọc các truy vấn
PostgreSQL của chính nó bên trong một giao dịch, `dbTesting.createSavepoint('sp1')` và
`dbTesting.rollbackToSavepoint('sp1')` sẽ rollback các thay đổi lồng nhau mà không cần
truncate toàn bộ cơ sở dữ liệu, trong khi `assertDatabaseHas`,
`assertDatabaseMissing` và `assertDatabaseCount` xác minh trực tiếp các dòng dữ liệu đã lưu.

**Lưu ý**: cô lập theo phạm vi giao dịch chỉ bao phủ các truy vấn trên cùng kết nối
đó; các bài kiểm thử trải dài trên nhiều kết nối sẽ không nhìn thấy các ghi chép chưa commit
giữa các giao dịch. Hãy chuyển những bài kiểm thử đó sang E2E hoặc dùng `DatabaseTestingModule.createIsolatedModule()`.

## Kiểm thử vòng đời {#lifecycle-test}

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';
import { Module } from '@omnitron-dev/titan/decorators';
import type { IModule } from '@omnitron-dev/titan/nexus';

it('runs lifecycle hooks in module order', async () => {
  const calls: string[] = [];

  @Module({ providers: [] })
  class AModule implements IModule {
    readonly name = 'A';
    async onStart() { calls.push('A'); }
  }

  @Module({ imports: [AModule], providers: [] })
  class BModule implements IModule {
    readonly name = 'B';
    async onStart() { calls.push('B'); }
  }

  const mod = createTestModule({ modules: [new AModule(), new BModule()] });
  const app = await mod.createApplication();
  await app.start();

  expect(calls).toEqual(['A', 'B']);
  await mod.cleanup();
});
```

Khẳng định thứ tự vòng đời, việc kích hoạt hook và quá trình giải phóng khi dọn dẹp.

## Tích hợp cơ sở dữ liệu {#database-integration}

### SQLite trong bộ nhớ {#in-memory-sqlite}

Dùng `createTestDatabase` hoặc `withTestDatabase` từ `@omnitron-dev/testing/titan`
với `forceSqlite: true` khi bạn muốn một SQLite trong bộ nhớ nhanh, không phụ thuộc ngoài:

```typescript
import { withTestDatabase, DatabaseTestingModule, createTestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

await withTestDatabase({ dialect: 'sqlite', forceSqlite: true }, async (ctx) => {
  const mod = createTestModule({
    modules: [
      DatabaseTestingModule.forTest({ connection: ctx.connection, autoClean: true }),
      AppModule,
    ],
  });
  try {
    // Run assertions against ctx.connection
  } finally {
    await mod.cleanup();
  }
});
```

Sử dụng khi:
- Các bài kiểm thử thiên về đọc và không sử dụng các tính năng đặc thù của Postgres.
- Tốc độ > tính sát thực tế.

Nếu không có `forceSqlite: true`, `createTestDatabase({ dialect: 'postgres' })`
sẽ tự động khởi chạy một container Docker khi có Docker và chuyển sang
SQLite trong bộ nhớ nếu không có (truyền `requireDocker: true` để báo lỗi thay vì
chuyển dự phòng).

### Postgres thật {#real-postgres}

Dùng Postgres thật khi RLS, trigger, advisory lock hoặc các truy vấn jsonb
có vai trò quan trọng, hoặc khi schema mang tính đặc thù của Postgres. Ngăn xếp
kiểm thử dùng chung có thể truy cập thông qua các helper biến môi trường:

```typescript
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

mod = createTestModule({
  modules: [AppModule],
  providers: [[DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }]],
});
```

### DB kiểm thử được quản lý bằng Docker {#docker-managed-test-db}

Khi một bộ kiểm thử cần instance riêng thay vì dùng ngăn xếp chung:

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

`port: 'auto'` yêu cầu hệ điều hành cấp một cổng trống và là cơ chế cho phép nhiều
bộ kiểm thử chạy song song — một cổng cố định sẽ khiến chúng xung đột với nhau, và
thông báo lỗi sẽ nêu tên một cổng mà bài kiểm thử chưa từng chọn.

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

Đây là bài kiểm thử tích hợp có giá trị cao nhất — định dạng truyền tải thật,
tuần tự hóa thật, xác thực thật, middleware thật. Bắt được một
lớp lỗi khổng lồ mà các bài kiểm thử dùng RPC giả lập bỏ sót.

## Khẳng định hướng sự kiện {#event-driven-assertions}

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

`waitForEvents` resolve với một payload cho mỗi tên sự kiện, theo đúng thứ tự
được yêu cầu. Hãy thiết lập việc chờ **trước khi** kích hoạt hành động — không bị race condition.
`createEventSpy(bus, 'user.created')` là phương án thay thế khi bạn muốn
kiểm tra mọi thứ đã được phát ra thay vì chỉ chờ sự kiện đầu tiên.

## Các route tùy chỉnh {#custom-routes}

Các route tùy chỉnh đi kèm RPC cần có các bài kiểm thử riêng:

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron.transportServers.get('http')!.port!;

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

Gọi vào route bằng một lệnh `fetch` thông thường; khẳng định trên status, headers,
body.

## Ngân sách tốc độ {#speed-budget}

Để một bộ kiểm thử tích hợp luôn chạy nhanh:

| Cấp độ | Ngân sách mỗi bài kiểm thử |
| ---- | --------------- |
| Module trần | <50 ms |
| Với DB trong bộ nhớ | <100 ms |
| Với rollback Postgres | <200 ms |
| Với roundtrip HTTP thật | <500 ms |
| Với khởi tạo Docker | loại trừ khỏi bộ kiểm thử chung |

Nếu bạn vượt quá các ngưỡng đó, có thể bạn đang kiểm thử quá nhiều thứ trong
một bài — hãy tách bài kiểm thử ra hoặc đẩy sang E2E.

## Các lưu ý cho CI {#ci-considerations}

- **Chạy song song**: Vitest fork theo từng tệp. Các bài kiểm thử trong cùng một tệp
  dùng chung tiến trình; các bài kiểm thử khác tệp thì không. Hãy giữ trạng thái
  ở cấp tệp ở mức tối thiểu.
- **Kết nối DB**: giới hạn kích thước pool trong cấu hình kiểm thử; nhiều
  worker chạy song song + pool lớn = cạn kiệt kết nối.
- **Tái sử dụng container**: trong CI, ưu tiên tái sử dụng các container Docker
  giữa các lần chạy (đánh dấu bằng một tên cố định + không tự động dừng).
- **Cập nhật snapshot**: yêu cầu kích hoạt tường minh qua `pnpm test --update`
  — không bao giờ tự động cập nhật trong CI.

## Thực hành tốt nhất {#best-practices}

- **Một bài kiểm thử, một hành vi.** Một bài kiểm thử thất bại nên chỉ ra một
  thay đổi duy nhất.
- **Dùng DI thật trong kiểm thử tích hợp**, không dùng stub. Stub của DI che giấu
  các lỗi kết nối phụ thuộc.
- **Vòng đời `Application` thật**, không dùng hook giả lập.
- **Ghi đè tại các ranh giới**: mailer, nhà cung cấp thanh toán, các API bên thứ
  ba. Đừng ghi đè các dịch vụ nội bộ.
- **Giả lập đồng hồ**, đừng bao giờ dùng sleep.

## Phản mẫu {#anti-patterns}

- **Khẳng định trên đầu ra log.** Log có thể thay đổi; hãy khẳng định trên
  trạng thái quan sát được.
- **Khẳng định trên trạng thái riêng tư.** Hãy dùng các API công khai để kiểm tra bên trong.
- **Gắn chặt thứ tự chạy kiểm thử.** Mỗi bài kiểm thử phải hoạt động độc lập.
- **Dùng chung app giữa các bài kiểm thử** mà không reset đúng cách. Rò rỉ trạng thái
  giữa các bài kiểm thử là lỗi rất khó phát hiện.
- **Kiểm thử snapshot cho đầu ra không tất định.** Dấu thời gian,
  ID, mã băm — hãy loại trừ hoặc chuẩn hóa trước.

## Xem thêm {#see-also}

- [Tổng quan về kiểm thử](./index.md)
- [Gói kiểm thử](./testing-package.md) — `createTestModule` và API kiểm thử cơ sở dữ liệu
- [Kiểm thử component React](./react.md)
- [Kiểm thử đa runtime](./cross-runtime.md)
- [Titan / Kiểm thử / Ghi đè DI](../titan/testing/di-overrides.md)
