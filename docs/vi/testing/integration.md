---
sidebar_position: 3
id: "vi/testing/integration"
slug: "/vi/docs/testing/integration"
title: "Các mẫu tích hợp"
description: "Application thật, ranh giới giả lập — những công thức mở rộng hiệu quả."
locale: "vi"
canonicalId: "testing/integration"
canonicalSha256: "9e09319977dc1322"
---

# Các mẫu tích hợp {#integration-patterns}

Tầng tích hợp là nơi ẩn chứa khoảng 70% lỗi. Các module kết nối với nhau bằng DI thật, nhưng các dịch vụ bên ngoài (DB, mailer, nhà cung cấp thanh toán, S3) được giả lập. Đây là tầng có tỷ lệ tín hiệu trên nhiễu cao nhất.

## Mẫu cơ bản {#the-base-pattern}

```typescript
import { describe, beforeEach, afterEach, it, expect } from 'vitest';
import { createTestModule, type TestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

describe('user invite flow', () => {
  let mod: TestModule;

  beforeEach(() => {
    // `TestModuleOptions.modules` expects `IModule` instances (for example
    // `new AppModule()` or an object implementing `IModule`), not bare `@Module`
    // class constructors.
    mod = createTestModule({
      modules: [new AppModule()],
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

- **`createTestModule`** lắp ráp một DI container từ các module, phần ghi đè provider và mock của bạn cho các bài kiểm thử cấp container thông qua `mod.getContainer()`. Khi một bài kiểm thử cần vòng đời `Application` đầy đủ (`start()` / `stop()`, các module hook, các listener của Netron), hãy khởi tạo trực tiếp bằng `Application.create({ modules, providers, disableGracefulShutdown: true })` (xem [lưu ý về `TestModule.createApplication()`](./testing-package.md#createtestmoduleoptions--testmodule)).
- **`providers`** nhận các cặp `[token, definition]` và thay thế các dịch vụ ở ranh giới bên ngoài bằng các bản giả lập. `mocks` nhận các mục `{ token, mock, spy? }` khi bạn muốn dùng một mock object thay vì một class.
- **`getContainer().resolve(...)`** lấy ra bất kỳ thứ gì, bao gồm cả các bản giả lập, để bài kiểm thử có thể kiểm tra xem những gì đã được gọi.
- **`cleanup()`** giải phóng container và mọi thứ mà nó đã khởi chạy.

Cô lập transaction không nằm trong API này — hãy tự thiết lập nó trong `beforeEach`/`afterEach` của bạn xoay quanh kết nối mà module của bạn phân giải, hoặc cấp cho mỗi worker một cơ sở dữ liệu riêng (xem bên dưới).

## Các mẫu giả lập {#fake-patterns}

### Giả lập mailer {#fake-mailer}

```typescript
class FakeMailer implements IMailer {
  public sent: SentMessage[] = [];

  async send(msg: SentMessage) {
    this.sent.push(msg);
  }
}
```

Chỉ ghi lại các lời gọi. Kiểm chứng trên `sent` sau khi thực hiện hành động.

### Giả lập đồng hồ {#fake-clock}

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

Hãy dùng bộ đếm thời gian giả lập cho **bất kỳ thứ gì phụ thuộc vào thời gian** — backoff, TTL, cron, debounce. Đồng hồ thật khiến bài kiểm thử chậm và thiếu ổn định.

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

[`msw`](https://mswjs.io/) chặn bắt ở tầng mạng mà không cần thay đổi mã nguồn ứng dụng.

## Cô lập và dọn dẹp cơ sở dữ liệu {#transaction-rollback-in-detail}

Sử dụng `DatabaseTestingModule.forTest(...)` và `DatabaseTestingService` từ `@omnitron-dev/testing/titan` khi một bộ kiểm thử cần dọn dẹp schema lặp lại được, tạo dữ liệu mẫu (seeding) hoặc các schema cô lập theo từng bộ kiểm thử:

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
    new AppModule(),
  ],
});

// DATABASE_TESTING_SERVICE is registered with an async factory — resolve with resolveAsync()
// (synchronous `resolve()` throws AsyncResolutionError).
const dbTesting = await mod.getContainer().resolveAsync(DATABASE_TESTING_SERVICE) as DatabaseTestingService;
await dbTesting.initialize();
```

Gọi `await dbTesting.beforeEach()` và `await dbTesting.afterEach()` trong các test hook của bạn để làm sạch và tùy chọn tạo lại dữ liệu mẫu cho các bảng giữa các bài kiểm thử, và gọi `await dbTesting.afterAll()` khi dọn dẹp kết thúc (teardown). Khi một bài kiểm thử bọc các truy vấn PostgreSQL của riêng nó bên trong một transaction, `dbTesting.createSavepoint('sp1')` và `dbTesting.rollbackToSavepoint('sp1')` sẽ rollback các thay đổi lồng nhau mà không cần truncate toàn bộ cơ sở dữ liệu. `assertDatabaseHas`, `assertDatabaseMissing`, và `assertDatabaseCount` trả về `Promise<boolean>` và không bao giờ tự ném lỗi — hãy luôn bọc chúng trong `expect(await dbTesting.assertDatabaseHas(...)).toBe(true)`.

**Lưu ý**: cô lập theo phạm vi transaction chỉ áp dụng cho các truy vấn trên cùng một kết nối đó; các bài kiểm thử trải dài trên nhiều kết nối sẽ không thấy được các thao tác ghi chưa commit giữa các transaction. Hãy chuyển các bài kiểm thử đó sang E2E hoặc await `DatabaseTestingModule.createIsolatedModule()`, phương thức này trả về `Promise<{ module, service?, cleanup }>`.

## Kiểm thử vòng đời {#lifecycle-test}

```typescript
import { Application } from '@omnitron-dev/titan';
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

  const app = await Application.create({
    modules:                 [AModule, BModule],
    disableGracefulShutdown: true,
    processHandlers:         false,
  });
  await app.start();

  try {
    expect(calls).toEqual(['A', 'B']);
  } finally {
    await app.stop();
  }
});
```

Kiểm chứng thứ tự vòng đời, việc kích hoạt hook và việc giải phóng khi dọn dẹp.

## Tích hợp cơ sở dữ liệu {#database-integration}

### SQLite trong bộ nhớ {#in-memory-sqlite}

Sử dụng `createTestDatabase` hoặc `withTestDatabase` từ `@omnitron-dev/testing/titan` với `forceSqlite: true` khi bạn muốn dùng SQLite trong bộ nhớ nhanh gọn, không cần phụ thuộc ngoài:

```typescript
import { withTestDatabase, DatabaseTestingModule, createTestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

await withTestDatabase({ dialect: 'sqlite', forceSqlite: true }, async (ctx) => {
  const mod = createTestModule({
    modules: [
      DatabaseTestingModule.forTest({ connection: ctx.connection, autoClean: true }),
      new AppModule(),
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
- Tốc độ quan trọng hơn tính chân thực.

Khi không có `forceSqlite: true`, `createTestDatabase({ dialect: 'postgres' })` sẽ tự động khởi chạy một Docker container nếu có sẵn Docker và chuyển về SQLite trong bộ nhớ nếu không có (truyền `requireDocker: true` để báo lỗi thay vì chuyển về SQLite).

### Postgres thật {#real-postgres}

Sử dụng Postgres thật khi RLS, trigger, advisory lock hoặc truy vấn jsonb đóng vai trò quan trọng, hoặc khi schema mang tính đặc thù của Postgres. Ngăn xếp kiểm thử dùng chung có thể truy cập thông qua các hàm trợ giúp biến môi trường:

```typescript
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

mod = createTestModule({
  modules: [new AppModule()],
  providers: [[DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }]],
});
```

### Cơ sở dữ liệu kiểm thử do Docker quản lý {#docker-managed-test-db}

Khi một bộ kiểm thử cần một instance riêng thay vì dùng ngăn xếp chung:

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
  // Default createPostgresContainer credentials are testuser / testpass / testdb
  mod = createTestModule({
    modules: [new AppModule()],
    providers: [[DATABASE_URL_TOKEN, { useValue: `postgresql://testuser:testpass@localhost:${port}/testdb` }]],
  });
});
```

`port: 'auto'` yêu cầu hệ điều hành cấp một cổng trống và là yếu tố cho phép nhiều bộ kiểm thử chạy song song — một cổng cố định sẽ khiến chúng xung đột với nhau, và thông báo lỗi sẽ chỉ ra một cổng mà bài kiểm thử chưa từng chọn.

## Kiểm thử tích hợp Netron {#netron-integration-tests}

```typescript
import { Application } from '@omnitron-dev/titan';
import { NetronClient } from '@omnitron-dev/netron-browser';

describe('end-to-end users service', () => {
  let app: Application;
  let client: NetronClient;

  beforeEach(async () => {
    app = await Application.create({
      modules:                 [AppModule],
      disableGracefulShutdown: true,
      processHandlers:         false,
    });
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
    await app.stop();
  });

  it('returns a user over the wire', async () => {
    const users = client.service<UsersService>('users');
    const u     = await users.findById('u_42');
    expect(u.email).toBe('a@b.c');
  });
});
```

Đây là loại kiểm thử tích hợp có giá trị cao nhất — định dạng truyền tải thật, tuần tự hóa thật, xác thực thật, middleware thật. Nó bắt được rất nhiều loại lỗi mà các bài kiểm thử mock RPC thường bỏ sót.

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

`waitForEvents` resolve với một payload cho mỗi tên sự kiện, theo đúng thứ tự được yêu cầu. Hãy thiết lập việc chờ **trước khi** kích hoạt hành động — không bị race condition. `createEventSpy(bus, 'user.created')` là lựa chọn thay thế khi bạn muốn kiểm tra mọi thứ đã được phát ra thay vì chỉ chờ sự kiện đầu tiên.

## Các route tùy chỉnh {#custom-routes}

Các route tùy chỉnh đi cùng RPC cần có các bài kiểm thử riêng:

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron.transportServers.get('http')!.port!;

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

Gọi vào route bằng một lệnh `fetch` thông thường; kiểm chứng trên status, headers, body.

## Ngân sách tốc độ {#speed-budget}

Để một bộ kiểm thử tích hợp duy trì được tốc độ nhanh:

| Hạng mục | Ngân sách mỗi bài kiểm thử |
| ---- | --------------- |
| Module thuần | <50 ms |
| Với DB trong bộ nhớ | <100 ms |
| Với Postgres rollback | <200 ms |
| Với HTTP roundtrip thật | <500 ms |
| Với khởi tạo Docker | loại trừ khỏi bộ kiểm thử thông thường |

Nếu bạn vượt quá các mức này, có lẽ bạn đang kiểm thử quá nhiều thứ trong một bài — hãy tách nhỏ bài kiểm thử hoặc đẩy sang E2E.

## Các lưu ý về CI {#ci-considerations}

- **Chạy song song**: Vitest fork theo từng tệp. Các bài kiểm thử trong cùng một tệp dùng chung một tiến trình; các bài kiểm thử khác tệp thì không. Hãy giữ trạng thái ở cấp độ tệp ở mức tối thiểu.
- **Kết nối DB**: giới hạn kích thước pool trong cấu hình kiểm thử; nhiều worker chạy song song + pool lớn = cạn kiệt kết nối.
- **Tái sử dụng container**: trong CI, nên ưu tiên tái sử dụng các Docker container giữa các lần chạy (đánh dấu bằng một tên xác định + không tự động dừng).
- **Cập nhật snapshot**: kiểm soát sau lệnh `pnpm test --update` tường minh — không bao giờ tự động cập nhật trong CI.

## Thực hành tốt nhất {#best-practices}

- **Một bài kiểm thử, một hành vi.** Một bài kiểm thử thất bại nên chỉ ra một thay đổi duy nhất.
- **DI thật trong kiểm thử tích hợp**, không dùng stub. Các stub của DI sẽ che khuất lỗi kết nối dây (wiring).
- **Vòng đời `Application` thật**, không dùng hook giả lập.
- **Ghi đè ở các ranh giới**: mailer, nhà cung cấp thanh toán, API bên thứ ba. Đừng ghi đè các dịch vụ nội bộ.
- **Giả lập đồng hồ**, không bao giờ dùng sleep.

## Các phản mẫu (Anti-patterns) {#anti-patterns}

- **Kiểm chứng trên đầu ra log.** Log có thể thay đổi; hãy kiểm chứng trên trạng thái quan sát được.
- **Kiểm chứng trên trạng thái riêng tư (private state).** Hãy dùng các API công khai để kiểm tra bên trong.
- **Gắn kết thứ tự kiểm thử.** Mỗi bài kiểm thử phải hoạt động độc lập.
- **Dùng chung app giữa các bài kiểm thử** mà không reset đúng cách. Việc rò rỉ trạng thái giữa các bài kiểm thử rất khó phát hiện.
- **Kiểm thử snapshot cho đầu ra không tất định.** Dấu thời gian, ID, mã băm — hãy loại trừ hoặc chuẩn hóa (sanitise) chúng.

## Xem thêm {#see-also}

- [Tổng quan về kiểm thử](./index.md)
- [Gói kiểm thử](./testing-package.md) — `createTestModule` và API kiểm thử cơ sở dữ liệu
- [Kiểm thử component React](./react.md)
- [Kiểm thử đa runtime](./cross-runtime.md)
- [Titan / Kiểm thử / Ghi đè DI](../titan/testing/di-overrides.md)
