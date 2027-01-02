---
sidebar_position: 3
id: "vi/testing/integration"
slug: "/vi/docs/testing/integration"
title: "Các mẫu kiểm thử tích hợp"
description: "Application thật, ranh giới giả lập — những công thức mở rộng hiệu quả."
locale: "vi"
canonicalId: "testing/integration"
canonicalSha256: "b628d40c5a78e59e"
---

# Các mẫu kiểm thử tích hợp {#integration-patterns}

Tầng tích hợp là nơi ẩn náu của ~70% lỗi. Các module được kết nối với
nhau bằng DI thật, nhưng các dịch vụ bên ngoài (DB, mailer, nhà cung cấp
thanh toán, S3) được giả lập. Đây là tầng có tỷ lệ tín hiệu trên nhiễu
cao nhất.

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
  kết nối các lớp được trang trí `@Module` và các factory `DynamicModule`
  (`forRoot`, `forTest`) với đầy đủ DI và các lifecycle hook. Chỉ sử dụng
  `createTestModule` từ `@omnitron-dev/testing/titan` cho các đối tượng
  Nexus `IModule` thuần túy (ví dụ `createModule({ name, providers, imports })`)
  và ghi đè provider chỉ ở cấp container — `createTestModule` gọi trực tiếp
  `Container.loadModule` và không đọc metadata của decorator `@Module` hoặc
  các bộ mô tả `DynamicModule` không có thuộc tính `.name` (xem
  [lưu ý về `createTestModule`](./testing-package.md#createtestmoduleoptions--testmodule)).
- **`app.register(token, definition, { override: true })`** thay thế các
  dịch vụ ở ranh giới bên ngoài trước `app.start()`. (Việc truyền `providers`
  vào `Application.create({ modules, providers })` sẽ đăng ký thêm các
  root provider mà không có `{ override: true }` và sẽ ném ra
  `DuplicateRegistrationError` nếu một module đã đăng ký token đó rồi.)
- **`app.resolve(...)`** lấy ra bất kỳ provider nào, bao gồm cả các bản giả
  lập (fake), để bài kiểm thử có thể kiểm tra những gì đã được gọi.
- **`app.stop()`** giải phóng container và chạy các hook dọn dẹp một cách
  sạch sẽ.

Cô lập transaction không nằm trong API này — hãy tự sắp xếp trong
`beforeEach`/`afterEach` của bạn xung quanh kết nối mà module của bạn
phân giải, hoặc cấp cho mỗi worker một cơ sở dữ liệu riêng (xem bên dưới).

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

Chỉ ghi lại các lần gọi. Kiểm tra xác nhận trên `sent` sau khi thực hiện hành động.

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

Sử dụng bộ định thời giả lập (fake timer) cho **bất kỳ thứ gì phụ thuộc
vào thời gian** — backoff, TTL, cron, debounce. Đồng hồ thật khiến các bài
kiểm thử chậm và thiếu ổn định.

### Giả lập HTTP bên ngoài {#stubbed-external-http}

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

[`msw`](https://mswjs.io/) chặn ở tầng mạng mà không cần thay đổi mã nguồn
ứng dụng.

## Cô lập và dọn dẹp cơ sở dữ liệu {#transaction-rollback-in-detail}

Sử dụng `DatabaseTestingModule.forTest(...)` và `DatabaseTestingService` từ
`@omnitron-dev/testing/titan` khi một bộ kiểm thử cần dọn dẹp schema lặp lại,
khởi tạo dữ liệu mẫu (seeding) hoặc schema cô lập cho từng bộ kiểm thử:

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

Gọi `await dbTesting.beforeEach()` và `await dbTesting.afterEach()` trong
các test hook của bạn để làm sạch và tùy chọn nạp lại dữ liệu mẫu cho các
bảng giữa các bài kiểm thử, và gọi `await dbTesting.afterAll()` khi dọn dẹp
cuối cùng. Khi một bài kiểm thử bọc các truy vấn PostgreSQL của riêng nó bên
trong một transaction, `dbTesting.createSavepoint('sp1')` và
`dbTesting.rollbackToSavepoint('sp1')` sẽ rollback các thay đổi lồng nhau
mà không cần truncate toàn bộ cơ sở dữ liệu. `assertDatabaseHas`,
`assertDatabaseMissing`, và `assertDatabaseCount` trả về `Promise<boolean>`
và không bao giờ tự ném lỗi — hãy luôn bọc chúng trong
`expect(await dbTesting.assertDatabaseHas(...)).toBe(true)`.

**Lưu ý**: cơ chế cô lập theo phạm vi transaction chỉ bao phủ các truy vấn
trên cùng một kết nối đó; các bài kiểm thử trải dài trên nhiều kết nối sẽ
không nhìn thấy các ghi chép chưa commit giữa các transaction. Hãy chuyển
những bài kiểm thử đó sang E2E hoặc await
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

Kiểm tra thứ tự vòng đời, việc kích hoạt các hook và quá trình giải phóng dọn dẹp.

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
- Các bài kiểm thử đọc nhiều và không sử dụng các tính năng đặc thù của Postgres.
- Tốc độ > tính thực tế.

Nếu không có `forceSqlite: true`, `createTestDatabase({ dialect: 'postgres' })`
sẽ tự động khởi chạy một Docker container khi Docker khả dụng và lùi về SQLite
trong bộ nhớ nếu ngược lại (truyền `requireDocker: true` để báo lỗi thay vì
lùi về phương án dự phòng).

### Postgres thực tế {#real-postgres}

Sử dụng Postgres thật khi RLS, trigger, advisory lock hoặc các truy vấn
jsonb đóng vai trò quan trọng, hoặc khi schema mang tính đặc thù của
Postgres. Stack kiểm thử dùng chung có thể truy cập thông qua các hàm trợ
giúp biến môi trường:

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

### Cơ sở dữ liệu kiểm thử do Docker quản lý {#docker-managed-test-db}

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

`port: 'auto'` yêu cầu hệ điều hành cấp một cổng trống và là yếu tố cho phép
nhiều bộ kiểm thử chạy song song — một cổng cố định sẽ khiến chúng xung đột,
và lỗi xảy ra sẽ nêu tên một cổng mà bài kiểm thử chưa từng chọn.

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

Đây là bài kiểm thử tích hợp có giá trị cao nhất — định dạng truyền tải
thực tế, tuần tự hóa thực tế, xác thực thực tế, middleware thực tế. Phát hiện
được một lớp lỗi lớn mà các bài kiểm thử giả lập RPC bỏ sót.

## Xác nhận hướng sự kiện {#event-driven-assertions}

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

`waitForEvents` phân giải với một payload cho mỗi tên sự kiện, theo đúng
thứ tự được yêu cầu. Hãy thiết lập lệnh chờ **trước** khi kích hoạt hành động
— để tránh tranh chấp (race-free). `createEventSpy(bus, 'user.created')` là
lựa chọn thay thế khi bạn muốn kiểm tra mọi thứ đã được phát ra thay vì chỉ
chờ sự kiện đầu tiên.

## Các route tùy chỉnh {#custom-routes}

Các route tùy chỉnh bên cạnh RPC cần có các bài kiểm thử riêng:

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron.transportServers.get('http')!.port!;

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

Gọi route bằng `fetch` thông thường; xác nhận trên status, headers và body.

## Ngân sách tốc độ {#speed-budget}

Để một bộ kiểm thử tích hợp duy trì được tốc độ nhanh:

| Cấp độ | Ngân sách mỗi test |
| ------ | ------------------ |
| Module thuần | <50 ms |
| Có DB trong bộ nhớ | <100 ms |
| Có rollback Postgres | <200 ms |
| Có roundtrip HTTP thật | <500 ms |
| Có khởi tạo Docker | loại trừ khỏi bộ kiểm thử chung |

Nếu bạn vượt quá các ngưỡng đó, có lẽ bạn đang kiểm thử quá nhiều thứ trong
cùng một bài — hãy tách nhỏ bài kiểm thử hoặc đẩy lên tầng E2E.

## Lưu ý cho CI {#ci-considerations}

- **Tính song song**: Vitest fork theo từng tệp. Các bài kiểm thử trong cùng
  một tệp dùng chung một tiến trình; các bài kiểm thử khác tệp thì không. Hãy
  giữ trạng thái ở cấp tệp ở mức tối thiểu.
- **Kết nối DB**: giới hạn kích thước pool trong cấu hình kiểm thử; nhiều
  worker song song + pool lớn = cạn kiệt kết nối.
- **Tái sử dụng container**: trong CI, ưu tiên tái sử dụng Docker container
  qua các lần chạy (đánh dấu bằng một tên xác định + không tự động dừng).
- **Cập nhật snapshot**: chỉ cho phép sau cờ tường minh `pnpm test --update`
  — tuyệt đối không tự động cập nhật trong CI.

## Thực hành tốt nhất {#best-practices}

- **Một bài kiểm thử, một hành vi.** Một bài kiểm thử thất bại nên chỉ ra
  một thay đổi duy nhất.
- **Dùng DI thật trong kiểm thử tích hợp**, không dùng stub. Stub của DI che
  giấu các lỗi đấu nối (wiring bug).
- **Dùng vòng đời `Application` thật**, không dùng các hook được mock.
- **Ghi đè ở các ranh giới**: mailer, nhà cung cấp thanh toán, các API bên
  thứ ba. Đừng ghi đè các dịch vụ nội bộ.
- **Giả lập đồng hồ**, đừng bao giờ dùng sleep.

## Các mẫu cần tránh {#anti-patterns}

- **Xác nhận dựa trên đầu ra log.** Log có thể thay đổi; hãy xác nhận trên
  trạng thái có thể quan sát được.
- **Xác nhận trên trạng thái riêng tư (private state).** Hãy sử dụng các API
  công khai để kiểm tra nội bộ.
- **Ràng buộc thứ tự kiểm thử.** Mỗi bài kiểm thử phải hoạt động độc lập.
- **Dùng chung app giữa các bài kiểm thử** mà không reset đúng cách. Rò rỉ
  trạng thái giữa các bài kiểm thử rất khó phát hiện.
- **Kiểm thử snapshot cho đầu ra không tất định.** Dấu thời gian, ID, mã
  băm — hãy loại trừ hoặc làm sạch trước.

## Xem thêm {#see-also}

- [Tổng quan về kiểm thử](./index.md)
- [Gói kiểm thử](./testing-package.md) — `createTestModule` và API kiểm thử cơ sở dữ liệu
- [Kiểm thử thành phần React](./react.md)
- [Kiểm thử đa runtime](./cross-runtime.md)
- [Titan / Kiểm thử / Ghi đè DI](../titan/testing/di-overrides.md)
