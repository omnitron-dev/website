---
sidebar_position: 3
id: "vi/titan/testing/integration"
slug: "/vi/docs/titan/testing/integration"
title: "Kiểm thử tích hợp"
description: "Khởi chạy một Application thực với hạ tầng giả lập."
locale: "vi"
canonicalId: "titan/testing/integration"
canonicalSha256: "313574dcbdff8939"
---

# Kiểm thử tích hợp {#integration-tests}

Một bài kiểm thử tích hợp sẽ khởi chạy một Titan `Application` thực với hạ tầng
được giả lập có chọn lọc. Cách này giúp phát hiện các lỗi đấu nối (wiring),
vòng đời và cấu thành module mà kiểm thử đơn vị thuần túy không thể bắt được.

Thay thế các provider hạ tầng trước khi gọi `app.start()` bằng cách sử dụng
`new Application(...)` + `app.registerModule(AppModule)` +
`app.container.register(token, def, { override: true })` (hãy dùng `app.container`
khi truyền các class constructor, vì `Application.register` / `resolve`
yêu cầu một `Token<T>`; hoặc hoán đổi module hạ tầng trong một `TestAppModule`).
Lưu ý rằng `Application.create({ providers })` đăng ký thêm các root
provider **mà không có** `{ override: true }` và sẽ ném ra
`DuplicateRegistrationError` nếu một module đã đăng ký token đó trước đó. Xem
[Ghi đè DI](./di-overrides.md) để nắm rõ toàn bộ cơ chế.

## Mô hình {#the-pattern}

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
    app.container.register(Database, { useClass: FakeDatabase }, { override: true });
    app.container.register(REDIS,    { useValue: fakeRedis },     { override: true });
    await app.start();
    users = app.container.resolve(UsersService);
  });

  afterAll(async () => {
    await app.stop();
  });

  beforeEach(async () => {
    await (app.container.resolve(Database) as FakeDatabase).reset();   // FakeDatabase impl
  });

  it('creates a user and finds it', async () => {
    const created = await users.create({ email: 'ada@x.com' });
    const found   = await users.findById(created.id);
    expect(found).toEqual(created);
  });
});
```

## Những gì bạn nhận được từ một Application thực {#what-you-get-from-a-real-application}

- **Vòng đời** được thực thi: `onInit` / `onDestroy` của provider và `onStart` /
  `onStop` của `@Module`. Phát hiện được các lỗi dạng "tôi quên await `connect()`".
- **Đấu nối (wiring)** là thật. Container phân giải các provider từ các module
  của bạn, chứ không phải từ cấu hình thiết lập test. Phát hiện các export bị thiếu
  hoặc sai kiểu.
- **Decorator** được áp dụng: các interceptor bao bọc (`@Retry`, `@Timeout`, `@Memoize`)
  và metadata DI đều hoạt động (lưu ý rằng các kiểm tra `@Auth` và `@Contract` ở tầng RPC
  chỉ chạy trên các lời gọi qua đường truyền Netron, và `@RateLimit`/`@Cache` từ
  `@omnitron-dev/titan/decorators` chỉ là metadata).
- **Sự kiện** được phát ra. Các subscriber nhận được `module:registered`, `module:started`,
  `module:stopped`, và các sự kiện vòng đời. Phát hiện các handler bị sập khi
  đăng ký nhận sự kiện.

Những gì bạn bỏ qua:

- Tầng truyền tải. Các lời gọi đi trực tiếp qua container, không đi qua
  mạng (wire).
- Các backend thực (cơ sở dữ liệu, redis, API bên thứ ba). Hãy thay thế chúng
  bằng các bản giả lập thông qua `app.register(..., { override: true })` hoặc một test module.

## Vòng đời fixture {#fixture-lifetime}

Có ba mô hình:

### Theo suite — nhanh nhất {#per-suite--fastest}

```typescript
beforeAll(...);          // boot once
afterAll(...);           // shut down once
beforeEach(...);         // reset state per test
```

Phù hợp khi hầu hết các test dùng chung một thiết lập. Rủi ro: trạng thái bị rò rỉ
giữa các test nếu bạn quên đặt lại trong `beforeEach`.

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

Chậm hơn (khởi chạy lại cho mỗi test), nhưng không bị rò rỉ trạng thái. Dùng khi các test cần
những cấu hình khác nhau.

### Kết hợp {#hybrid}

```typescript
beforeAll(...);          // boot the heavy stuff (modules) once
beforeEach(...);         // reset light stuff (database, cache) per test
```

Là sự cân bằng hợp lý cho hầu hết các bộ test.

## Các hàm hỗ trợ {#helpers}

Phần thiết lập test dùng chung xứng đáng có một hàm hỗ trợ để đăng ký `AppModule` và áp dụng
các ghi đè với `{ override: true }` trước khi gọi `start()`:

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
  app.container.register(Database, { useClass: FakeDatabase }, { override: true });
  for (const [token, provider] of overrides) {
    app.container.register(token, provider, { override: true });
  }
  await app.start();
  return app;
}
```

Giảm bớt mã lặp lại trong từng tệp test:

```typescript
const app = await bootTestApp([[REDIS, { useValue: fakeRedis }]]);
```

Để mock, spy và ghi lại tương tác ở cấp độ container
mà không cần khởi chạy toàn bộ vòng đời, hãy dùng các hàm hỗ trợ từ
`@omnitron-dev/testing/titan` (`createTestModule`,
`MockProvider`, `createMockProvider`) được hướng dẫn trong
[Ghi đè DI](./di-overrides.md).

## Kiểm thử các lifecycle hook {#testing-lifecycle-hooks}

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

Vì `Application.create()` chạy `container.eagerlyInitialize()`, một eager provider
ném lỗi trong `onInit()` sẽ làm reject chính `Application.create()`. Một `@Module`
ném lỗi trong `onStart()` sẽ làm reject `app.start()` và để lại `app.state === 'failed'`:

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

## Các anti-pattern {#anti-patterns}

- **Dùng chung một app cho tất cả các suite.** Tính cô lập của test bị phá vỡ.
  Mỗi suite nên có app riêng; hoặc dùng một app và đặt lại trạng thái một cách nghiêm ngặt.
- **Quên `processHandlers: false`.** Nếu không có `processHandlers: false`,
  mỗi test app đều gắn các handler `SIGTERM`/`SIGINT`/`SIGHUP` và fatal-error lên
  `process`, khiến nhiều test app giẫm lên nhau. (Kết hợp với
  `disableGracefulShutdown: true` khi bạn cũng muốn bỏ qua các tác vụ tắt mặc định.)
- **Dùng các backend thực.** Test trở nên chậm và dễ chập chờn (flaky). Hãy dùng các bản giả lập;
  dành các bài test với backend thực cho một bộ test riêng, chạy ít thường xuyên hơn.
- **Kiểm thử cách đấu nối của một phương thức đơn lẻ.** Đó là việc của kiểm thử đơn vị.
  Kiểm thử tích hợp nên bao phủ các tương tác ở cấp độ module.

→ Quay lại [Tổng quan về kiểm thử](./overview.md).
