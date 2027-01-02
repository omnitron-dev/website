---
sidebar_position: 3
id: "vi/testing/integration"
slug: "/vi/docs/testing/integration"
title: "Các mẫu kiểm thử tích hợp"
description: "Application thật, ranh giới giả lập — những công thức mở rộng hiệu quả."
locale: "vi"
canonicalId: "testing/integration"
canonicalSha256: "b2a564f1cbd886b0"
---

# Các mẫu kiểm thử tích hợp {#integration-patterns}

Tầng tích hợp là nơi ~70% lỗi ẩn náu. Các module liên kết với nhau bằng DI thật, nhưng các dịch vụ bên ngoài (DB, mailer, nhà cung cấp thanh toán, S3) được giả lập. Đây là tầng có tỷ lệ tín hiệu trên nhiễu cao nhất.

## Mẫu cơ bản {#the-base-pattern}

```typescript
import { describe, beforeEach, afterEach, it, expect } from 'vitest';
import { Application } from '@omnitron-dev/titan';
import { AppModule } from '../src/app.module.js';

describe('user invite flow', () => {
  let app: Application;

  beforeEach(async () => {
    app = new Application({
      processHandlers: false,
      disableGracefulShutdown: true,
    });
    await app.registerModule(AppModule);
    app.register(MAILER_TOKEN, { useClass: FakeMailer }, { override: true });
    app.register(PAYMENT_PROVIDER, { useClass: FakeProvider }, { override: true });
    await app.start();
  });

  afterEach(async () => {
    await app.stop();
  });

  it('happy path', async () => {
    const users = app.resolve(UsersService);
    const mailer = app.resolve(MAILER_TOKEN) as FakeMailer;

    await users.invite({ email: 'a@b.c' });

    expect(mailer.sent).toMatchObject([{ to: 'a@b.c', template: 'invite' }]);
  });
});
```

Các thành phần:

- **`Application` với `registerModule` + `app.register(..., { override: true })`**
  liên kết các lớp được gắn decorator `@Module` và các factory `DynamicModule` (`forRoot`,
  `forTest`) với đầy đủ DI và các lifecycle hook. Chỉ sử dụng `createTestModule` từ
  `@omnitron-dev/testing/titan` cho các đối tượng Nexus `IModule` thuần (ví dụ
  `createModule({ name, providers, imports })`) và việc ghi đè provider chỉ ở cấp
  container — `createTestModule` gọi trực tiếp `Container.loadModule` và không đọc
  metadata của decorator `@Module` hoặc các descriptor `DynamicModule` không có
  thuộc tính `.name` (xem
  [lưu ý về `createTestModule`](./testing-package.md#createtestmoduleoptions--testmodule)).
- **`app.register(token, definition, { override: true })`** thay thế các dịch vụ
  ở ranh giới bên ngoài trước khi gọi `app.start()`. (Việc truyền `providers` vào
  `Application.create({ modules, providers })` sẽ đăng ký các provider gốc bổ sung
  mà không có `{ override: true }` và ném lỗi `DuplicateRegistrationError` nếu một
  module đã đăng ký token đó.)
- **`app.resolve(...)`** lấy ra bất kỳ provider nào, bao gồm cả các bản giả lập, để
  bài kiểm thử có thể kiểm tra những gì đã được gọi.
- **`app.stop()`** hủy container và chạy các hook dọn dẹp một cách gọn gàng.

Cô lập giao dịch (transaction isolation) không thuộc API này — hãy tự sắp xếp
trong `beforeEach`/`afterEach` của bạn xung quanh kết nối mà module của bạn resolve,
hoặc cấp cho mỗi worker một cơ sở dữ liệu riêng (xem bên dưới).

## Các mẫu giả lập {#fake-patterns}

### Trình gửi email giả lập {#fake-mailer}

```typescript
class FakeMailer implements IMailer {
  public sent: SentMessage[] = [];

  async send(msg: SentMessage) {
    this.sent.push(msg);
  }
}
```

Chỉ cần ghi lại các lượt gọi. Kiểm chứng trên `sent` sau khi thực hiện hành động.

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

Hãy dùng fake timer cho **bất kỳ thứ gì phụ thuộc vào thời gian** — backoff,
TTL, cron, debounce. Đồng hồ thật khiến các bài kiểm thử chạy chậm và thiếu ổn định.

### Giả lập HTTP bên ngoài (Stub) {#stubbed-external-http}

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

## Cô lập và dọn dẹp cơ sở dữ liệu {#transaction-rollback-in-detail}

Sử dụng `DatabaseTestingModule.forTest(...)` và `DatabaseTestingService` từ
`@omnitron-dev/testing/titan` khi một bộ kiểm thử cần dọn dẹp schema lặp lại được,
tạo dữ liệu mẫu (seeding) hoặc các schema cô lập theo từng bộ kiểm thử:

```typescript
import { Application } from '@omnitron-dev/titan';
import {
  DatabaseTestingModule,
  DATABASE_TESTING_SERVICE,
  type DatabaseTestingService,
} from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

// Load DynamicModules (`forTest` / `forRoot`) and `@Module` classes through
// `Application.create(...)`, not `createTestModule(...)`.
const app = await Application.create({
  modules: [
    DatabaseTestingModule.forTest({
      connection: { dialect: 'postgres', connection: process.env.TEST_POSTGRES_URL! },
      autoClean: true,
      preserveTables: ['migrations'],
    }),
    AppModule,
  ],
  processHandlers: false,
  disableGracefulShutdown: true,
});

// DATABASE_TESTING_SERVICE is registered with an async factory — resolve with resolveAsync()
// (synchronous `resolve()` throws AsyncResolutionError).
const dbTesting = await app.container.resolveAsync(DATABASE_TESTING_SERVICE) as DatabaseTestingService;
await dbTesting.initialize();
```

Gọi `await dbTesting.beforeEach()` và `await dbTesting.afterEach()` trong các hook
kiểm thử của bạn để làm sạch và tùy chọn tạo lại dữ liệu mẫu cho các bảng giữa các
bài test, và gọi `await dbTesting.afterAll()` khi dọn dẹp cuối cùng. Để cô lập theo
giao dịch mà không xóa toàn bộ cơ sở dữ liệu, hãy bọc phần thân bài test bằng
`dbTesting.runInTransaction(async (trx) => ...)` hoặc
`dbTesting.runWithSavepoints(async (trx) => ...)` (lưu ý rằng `createSavepoint`
và `rollbackToSavepoint` luôn ném lỗi trong `v0.4.48` vì `currentTransaction`
chưa được thiết lập). `assertDatabaseHas`, `assertDatabaseMissing`,
và `assertDatabaseCount` trả về `Promise<boolean>` và không tự ném lỗi — luôn
bọc chúng trong `expect(await dbTesting.assertDatabaseHas(...)).toBe(true)`.

**Lưu ý**: cô lập trong phạm vi giao dịch chỉ bao phủ các truy vấn trên cùng kết nối
đó; các bài test trải dài trên nhiều kết nối sẽ không thấy các thao tác ghi chưa commit
giữa các giao dịch. Hãy chuyển những bài test đó sang E2E hoặc await
`DatabaseTestingModule.createIsolatedModule()`, hàm này trả về
`Promise<{ module, service?, cleanup }>`.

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

Kiểm chứng thứ tự vòng đời, việc kích hoạt hook và quá trình dọn dẹp khi hủy.

## Tích hợp cơ sở dữ liệu {#database-integration}

### SQLite trong bộ nhớ {#in-memory-sqlite}

Sử dụng `createTestDatabase` hoặc `withTestDatabase` từ `@omnitron-dev/testing/titan`
với `forceSqlite: true` khi bạn muốn SQLite trong bộ nhớ nhanh chóng, không phụ thuộc:

```typescript
import { Application } from '@omnitron-dev/titan';
import { withTestDatabase, DatabaseTestingModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

await withTestDatabase({ dialect: 'sqlite', forceSqlite: true }, async (ctx) => {
  const app = await Application.create({
    modules: [
      DatabaseTestingModule.forTest({ connection: ctx.connection, autoClean: true }),
      AppModule,
    ],
    processHandlers: false,
    disableGracefulShutdown: true,
  });
  await app.start();
  try {
    // Run assertions against ctx.connection
  } finally {
    await app.stop();
  }
});
```

Sử dụng khi:
- Các bài test thiên về đọc và không sử dụng các tính năng đặc thù của Postgres.
- Tốc độ > tính thực tế.

Nếu không có `forceSqlite: true`, `createTestDatabase({ dialect: 'postgres' })` sẽ
tự động khởi chạy một container Docker khi có Docker và chuyển sang dùng SQLite
trong bộ nhớ nếu không có (truyền `requireDocker: true` để báo lỗi thay vì fallback).

### Postgres thật {#real-postgres}

Sử dụng Postgres thật khi RLS, trigger, advisory lock hoặc truy vấn jsonb đóng vai
trò quan trọng, hoặc khi schema mang tính đặc thù của Postgres. Có thể kết nối tới
stack kiểm thử dùng chung thông qua các helper biến môi trường:

```typescript
import { Application } from '@omnitron-dev/titan';
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

const app = new Application({
  processHandlers: false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }, { override: true });
await app.start();
```

### Cơ sở dữ liệu kiểm thử quản lý bằng Docker {#docker-managed-test-db}

Khi một bộ kiểm thử cần instance riêng thay vì stack dùng chung:

```typescript
import { Application } from '@omnitron-dev/titan';
import { DatabaseTestManager, type DockerContainer } from '@omnitron-dev/testing/docker';

let postgres: DockerContainer;
let app: Application;

beforeAll(async () => {
  postgres = await DatabaseTestManager.createPostgresContainer({ port: 'auto' });
}, 60_000);

afterAll(async () => {
  await postgres.cleanup();
});

beforeEach(async () => {
  const port = postgres.ports.get(5432);
  // Default createPostgresContainer credentials are testuser / testpass / testdb
  app = new Application({
    processHandlers: false,
    disableGracefulShutdown: true,
  });
  await app.registerModule(AppModule);
  app.register(
    DATABASE_URL_TOKEN,
    { useValue: `postgresql://testuser:testpass@localhost:${port}/testdb` },
    { override: true },
  );
  await app.start();
});
```

`port: 'auto'` yêu cầu hệ điều hành cấp một cổng trống và là cơ chế cho phép nhiều
bộ kiểm thử chạy song song — cổng cố định sẽ khiến chúng xung đột, và thông báo lỗi
sẽ nêu tên một cổng mà bài test chưa từng chọn.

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
    const port = app.netron!.transportServers.get('http')!.port!;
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

Đây là bài kiểm thử tích hợp có giá trị cao nhất — định dạng truyền tải thật,
tuần tự hóa thật, xác thực thật, middleware thật. Nó bắt được rất nhiều loại lỗi
mà các bài test giả lập RPC thường bỏ sót.

## Kiểm chứng hướng sự kiện {#event-driven-assertions}

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

it('fires user.created after invite', async () => {
  const bus = app.resolve(EVENT_BUS_TOKEN);
  const users = app.resolve(UsersService);

  const eventPromise = waitForEvents(bus, ['user.created'], 2_000);
  await users.invite({ email: 'a@b.c' });

  const [user] = await eventPromise;
  expect(user.email).toBe('a@b.c');
});
```

`waitForEvents` resolve với một payload cho mỗi tên sự kiện, theo đúng thứ tự
đã yêu cầu. Hãy thiết lập việc chờ **trước khi** kích hoạt hành động — để tránh
race condition. `createEventSpy(bus, 'user.created')` là phương án thay thế khi
bạn muốn kiểm tra mọi thứ đã được phát ra thay vì chỉ chờ sự kiện đầu tiên.

## Các route tùy chỉnh {#custom-routes}

Các route tùy chỉnh đi kèm với RPC cần có bài kiểm thử riêng:

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron!.transportServers.get('http')!.port!;

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

Gọi route bằng `fetch` thông thường; kiểm chứng mã trạng thái, header và body.

## Ngân sách tốc độ {#speed-budget}

Để một bộ kiểm thử tích hợp luôn chạy nhanh:

| Hạng mục | Ngân sách mỗi test |
| -------- | ------------------ |
| Module thuần | <50 ms |
| Có DB trong bộ nhớ | <100 ms |
| Có rollback Postgres | <200 ms |
| Có vòng lặp HTTP thật | <500 ms |
| Có khởi tạo Docker | loại trừ khỏi bộ test thông thường |

Nếu bạn vượt quá các ngưỡng này, rất có thể bạn đang kiểm thử quá nhiều thứ trong
một bài test — hãy chia nhỏ bài test hoặc đẩy lên E2E.

## Các lưu ý cho CI {#ci-considerations}

- **Chạy song song**: Vitest fork tiến trình theo từng tệp. Các bài test trong cùng
  một tệp dùng chung một tiến trình; các bài test giữa các tệp khác nhau thì không.
  Hãy giữ trạng thái ở cấp tệp ở mức tối thiểu.
- **Kết nối DB**: giới hạn kích thước pool trong cấu hình kiểm thử; nhiều worker
  song song + pool lớn = cạn kiệt kết nối.
- **Tái sử dụng container**: trong CI, ưu tiên tái sử dụng container Docker qua
  các lượt chạy (đánh dấu bằng tên xác định + không tự động dừng).
- **Cập nhật snapshot**: chỉ cho phép qua lệnh tường minh `pnpm test --update`
  — không bao giờ tự động cập nhật trong CI.

## Thực hành tốt nhất {#best-practices}

- **Một bài test, một hành vi.** Một bài test thất bại nên chỉ ra một thay đổi duy nhất.
- **DI thật trong tích hợp**, không dùng stub. Stub của DI che giấu các lỗi kết nối
  (wiring).
- **Vòng đời `Application` thật**, không mock các hook.
- **Ghi đè ở ranh giới**: mailer, nhà cung cấp thanh toán, API bên thứ ba. Không
  ghi đè các dịch vụ nội bộ.
- **Giả lập đồng hồ**, không bao giờ dùng sleep.

## Các mẫu phản tác dụng (Anti-pattern) {#anti-patterns}

- **Kiểm chứng trên đầu ra log.** Log thay đổi thường xuyên; hãy kiểm chứng trên
  trạng thái quan sát được.
- **Kiểm chứng trên trạng thái riêng tư (private state).** Hãy dùng các API công
  khai để kiểm tra bên trong.
- **Gắn kết thứ tự chạy test.** Mỗi bài test phải chạy được độc lập.
- **Dùng chung app giữa các bài test** mà không reset đúng cách. Việc rò rỉ trạng
  thái giữa các bài test rất khó lường.
- **Kiểm thử snapshot cho đầu ra không tất định.** Dấu thời gian, ID, mã băm —
  hãy loại trừ hoặc chuẩn hóa trước.

## Xem thêm {#see-also}

- [Tổng quan kiểm thử](./index.md)
- [Gói kiểm thử](./testing-package.md) — `createTestModule` và API kiểm thử cơ sở dữ liệu
- [Kiểm thử component React](./react.md)
- [Kiểm thử đa runtime](./cross-runtime.md)
- [Titan / Kiểm thử / Ghi đè DI](../titan/testing/di-overrides.md)
