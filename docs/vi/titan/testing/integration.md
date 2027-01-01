---
sidebar_position: 3
id: "vi/titan/testing/integration"
slug: "/vi/docs/titan/testing/integration"
title: "Kiểm thử tích hợp"
description: "Khởi động một Application thực tế với hạ tầng giả lập."
locale: "vi"
canonicalId: "titan/testing/integration"
canonicalSha256: "564355d2937bd5e6"
---

# Kiểm thử tích hợp {#integration-tests}

Một bài kiểm thử tích hợp sẽ khởi động một `Application` Titan thực tế với
hạ tầng được giả lập có chọn lọc. Cách này giúp phát hiện các lỗi kết nối (wiring),
vòng đời và cấu thành module mà kiểm thử đơn vị thuần túy không thể bắt được.

Thay thế các provider hạ tầng trước khi gọi `app.start()` bằng cách dùng
`new Application(...)` + `app.registerModule(AppModule)` +
`app.register(token, def, { override: true })` (hoặc thay thế module hạ tầng
trong một `TestAppModule`). Lưu ý rằng `Application.create({ providers })`
đăng ký các root provider bổ sung **không có** `{ override: true }` và sẽ ném ra
`DuplicateRegistrationError` nếu một module đã đăng ký token đó rồi. Xem
[Ghi đè DI](./di-overrides.md) để nắm rõ toàn bộ cơ chế.

## Mô hình thực hiện {#the-pattern}

```typescript
import { Application } from '@omnitron-dev/titan';

describe('UsersModule (integration)', () => {
  let app: Application;
  let users: UsersService;

  beforeAll(async () => {
    app = new Application({
      processHandlers:         false,
      disableGracefulShutdown: true,
    });
    await app.registerModule(AppModule);
    app.register(Database, { useClass: FakeDatabase }, { override: true });
    app.register(REDIS,    { useValue: fakeRedis },     { override: true });
    await app.start();
    users = app.resolve(UsersService);
  });

  afterAll(async () => {
    await app.stop();
  });

  beforeEach(async () => {
    await (app.resolve(Database) as FakeDatabase).reset();   // FakeDatabase impl
  });

  it('creates a user and finds it', async () => {
    const created = await users.create({ email: 'ada@x.com' });
    const found   = await users.findById(created.id);
    expect(found).toEqual(created);
  });
});
```

## Những gì bạn nhận được từ một Application thực tế {#what-you-get-from-a-real-application}

- **Vòng đời (Lifecycle)** được thực thi: `onInit` / `onDestroy` của provider và
  `onStart` / `onStop` của `@Module`. Phát hiện các lỗi kiểu "quên await `connect()`".
- **Kết nối (Wiring)** là thật. Container phân giải các provider từ chính các
  module của bạn chứ không phải từ cấu hình test. Phát hiện các export bị thiếu
  hoặc khai báo sai kiểu.
- **Decorator** được áp dụng: các interceptor bao bọc (`@Retry`, `@Timeout`, `@Memoize`)
  và metadata của DI đều hoạt động (lưu ý rằng kiểm tra `@Auth` và `@Contract` ở tầng RPC
  chỉ chạy trên các lời gọi qua mạng Netron, còn `@RateLimit`/`@Cache` từ
  `@omnitron-dev/titan/decorators` chỉ là metadata).
- **Sự kiện (Events)** được phát ra. Các subscriber nhận được `module:registered`,
  `module:started`, `module:stopped` và các sự kiện vòng đời. Phát hiện các handler
  bị lỗi ngay khi đăng ký lắng nghe.

Những gì bạn bỏ qua:

- Tầng truyền tải (transport). Các lời gọi đi trực tiếp qua container, không đi qua mạng.
- Các backend thật (cơ sở dữ liệu, redis, API bên thứ ba). Hãy thay thế chúng
  bằng bản giả lập (fake) qua `app.register(..., { override: true })` hoặc một test module.

## Thời gian sống của fixture {#fixture-lifetime}

Ba mô hình:

### Theo từng suite — nhanh nhất {#per-suite--fastest}

```typescript
beforeAll(...);          // boot once
afterAll(...);           // shut down once
beforeEach(...);         // reset state per test
```

Phù hợp khi hầu hết các bài test dùng chung một cấu hình khởi tạo. Rủi ro: trạng thái bị rò rỉ
giữa các bài test nếu bạn quên reset trong `beforeEach`.

### Theo từng test — an toàn nhất {#per-test--safest}

```typescript
beforeEach(async () => {
  app = await Application.create(...);
  await app.start();
});

afterEach(async () => {
  await app.stop();
});
```

Chậm hơn (khởi động lại cho mỗi bài test), nhưng không bị rò rỉ trạng thái. Dùng khi các bài test
cần những cấu hình khác nhau.

### Kết hợp (Hybrid) {#hybrid}

```typescript
beforeAll(...);          // boot the heavy stuff (modules) once
beforeEach(...);         // reset light stuff (database, cache) per test
```

Điểm cân bằng hợp lý cho hầu hết các test suite.

## Các hàm hỗ trợ {#helpers}

Cấu hình test lặp đi lặp lại xứng đáng có một hàm hỗ trợ để đăng ký `AppModule` và áp dụng
các bản ghi đè với `{ override: true }` trước khi gọi `start()`:

```typescript
// test/setup.ts
import { Application } from '@omnitron-dev/titan';
import type { InjectionToken, Provider } from '@omnitron-dev/titan/nexus';

export async function bootTestApp(
  overrides: Array<[InjectionToken<unknown>, Provider<unknown>]> = [],
) {
  const app = new Application({
    processHandlers:         false,
    disableGracefulShutdown: true,
  });
  await app.registerModule(AppModule);
  app.register(Database, { useClass: FakeDatabase }, { override: true });
  for (const [token, provider] of overrides) {
    app.container.register(token, provider, { override: true });
  }
  await app.start();
  return app;
}
```

Giúp giảm code lặp lại (boilerplate) trong mỗi tệp test:

```typescript
const app = await bootTestApp([[REDIS, { useValue: fakeRedis }]]);
```

Để mock, spy và ghi lại các tương tác ở cấp độ container mà không cần
khởi động toàn bộ vòng đời, hãy sử dụng các hàm hỗ trợ của
`@omnitron-dev/testing/titan` (`createTestModule`, `MockProvider`,
`createMockProvider`) được hướng dẫn trong [Ghi đè DI](./di-overrides.md).

## Kiểm thử các hook vòng đời {#testing-lifecycle-hooks}

```typescript
it('calls onInit in dependency order', async () => {
  const order: string[] = [];

  @Injectable()
  class A implements OnInit {
    async onInit() { order.push('A'); }
  }
  @Injectable()
  class B implements OnInit {
    constructor(private a: A) {}
    async onInit() { order.push('B'); }
  }

  @Module({ providers: [A, B] })
  class TestModule {}

  const app = await Application.create(TestModule, {
    processHandlers:         false,
    disableGracefulShutdown: true,
  });
  await app.start();

  expect(order).toEqual(['A', 'B']);

  await app.stop();
});
```

## Kiểm thử lỗi khởi động bất đồng bộ {#testing-async-startup-failures}

Vì `Application.create()` chạy `container.eagerlyInitialize()`, một `onInit()` của
eager provider ném lỗi sẽ làm promise của chính `Application.create()` bị reject. Một
`onStart()` của `@Module` ném lỗi sẽ làm `app.start()` bị reject và để lại trạng thái `app.state === 'failed'`:

```typescript
it('rejects Application.create when eager onInit throws', async () => {
  @Injectable()
  class Broken implements OnInit {
    async onInit() { throw new Error('boom'); }
  }

  @Module({ providers: [Broken] })
  class TestModule {}

  await expect(
    Application.create(TestModule, {
      processHandlers:         false,
      disableGracefulShutdown: true,
    }),
  ).rejects.toThrow('boom');
});

it('aborts start and sets failed state when module onStart throws', async () => {
  @Module({})
  class BrokenStartModule {
    async onStart() { throw new Error('start boom'); }
  }

  const app = await Application.create(BrokenStartModule, {
    processHandlers:         false,
    disableGracefulShutdown: true,
  });
  await expect(app.start()).rejects.toThrow('start boom');

  // Failed start rolls back started modules and disposes the
  // container; the app settles in ApplicationState.Failed ('failed').
  expect(app.state).toBe('failed');
});
```

## Các phản mẫu (Anti-patterns) {#anti-patterns}

- **Dùng chung một app cho tất cả các suite.** Tính cô lập của test sẽ bị phá vỡ.
  Mỗi suite nên có app riêng; hoặc dùng một app và reset thật chặt chẽ.
- **Quên `processHandlers: false`.** Nếu không có `processHandlers: false`,
  mỗi test app sẽ gắn các handler `SIGTERM`/`SIGINT`/`SIGHUP` và xử lý lỗi nghiêm trọng lên
  `process`, khiến nhiều test app giẫm chân lên nhau. (Kết hợp với
  `disableGracefulShutdown: true` khi bạn cũng muốn bỏ qua các tác vụ tắt mặc định.)
- **Sử dụng các backend thật.** Các bài test sẽ trở nên chậm và dễ chập chờn (flaky). Hãy dùng fake;
  dành các bài test với backend thật cho một suite riêng chạy ít thường xuyên hơn.
- **Kiểm thử kết nối của một phương thức đơn lẻ.** Đó là việc của kiểm thử đơn vị (unit test).
  Kiểm thử tích hợp nên bao quát các tương tác ở cấp độ module.

→ Quay lại [Tổng quan về kiểm thử](./overview.md).
