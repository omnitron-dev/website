---
sidebar_position: 3
id: "vi/titan/testing/integration"
slug: "/vi/docs/titan/testing/integration"
title: "Kiểm thử tích hợp (Integration Tests)"
description: "Khởi động một Application thực tế với hạ tầng giả lập."
locale: "vi"
canonicalId: "titan/testing/integration"
canonicalSha256: "8214c6829901c034"
---

# Kiểm thử tích hợp (Integration Tests) {#integration-tests}

Một bài kiểm thử tích hợp sẽ khởi động một Titan `Application` thực sự cùng với các thành phần hạ tầng được giả lập có chọn lọc. Cách này giúp phát hiện các lỗi về kết nối phụ thuộc (wiring), vòng đời (lifecycle) và tổ hợp module mà unit test thuần túy không thể bắt được.

Các thành phần giả lập được inject thông qua tùy chọn `providers` — một mảng gồm các tuple `[token, providerDefinition]` mà `Application.create` đăng ký sau các module của bạn, nhờ đó chúng sẽ ghi đè các provider gốc của module. Xem [Ghi đè DI (DI Overrides)](./di-overrides.md) để hiểu cơ chế đầy đủ.

## Mô hình triển khai {#the-pattern}

```typescript
import { Application } from '@omnitron-dev/titan';

describe('UsersModule (integration)', () => {
  let app: Application;
  let users: UsersService;

  beforeAll(async () => {
    app = await Application.create({
      modules:   [AppModule],
      providers: [
        [Database, { useClass: FakeDatabase }],
        [REDIS,    { useValue: fakeRedis     }],
      ],
      disableGracefulShutdown: true,
    });
    await app.start();
    users = await app.resolve(UsersService);
  });

  afterAll(async () => {
    await app.stop();
  });

  beforeEach(async () => {
    await (await app.resolve(Database)).reset();   // FakeDatabase impl
  });

  it('creates a user and finds it', async () => {
    const created = await users.create({ email: 'ada@x.com' });
    const found   = await users.findById(created.id);
    expect(found).toEqual(created);
  });
});
```

## Những gì bạn nhận được từ một Application thực tế {#what-you-get-from-a-real-application}

- **Vòng đời (Lifecycle)** được thực thi. `onInit` và `onStart` chạy cho mọi provider. Giúp bắt các lỗi kiểu "quên await `connect()`".
- **Kết nối phụ thuộc (Wiring)** là thật. Container phân giải các provider từ chính các module của bạn, không phải từ phần thiết lập test. Giúp phát hiện các export bị thiếu hoặc sai kiểu.
- **Các decorator** được áp dụng. `@Cache`, `@RateLimit`, `@Auth`, `@Validate` đều chạy. Giúp phát hiện lỗi do thứ tự đặt decorator.
- **Sự kiện (Events)** được phát ra. Các subscriber nhận được sự kiện `module:initialized` và các sự kiện vòng đời. Giúp phát hiện những handler bị lỗi khi đăng ký lắng nghe.

Những gì được bỏ qua:

- Tầng transport. Các lời gọi đi trực tiếp qua container chứ không qua mạng.
- Các backend thật (cơ sở dữ liệu, Redis, API bên thứ ba). Hãy giả lập chúng thông qua mảng tuple `providers`.

## Vòng đời của fixture {#fixture-lifetime}

Có ba mô hình:

### Theo từng suite — nhanh nhất {#per-suite--fastest}

```typescript
beforeAll(...);          // boot once
afterAll(...);           // shut down once
beforeEach(...);         // reset state per test
```

Phù hợp khi hầu hết các test dùng chung một cấu hình khởi tạo. Rủi ro: rò rỉ trạng thái giữa các test nếu bạn quên đặt lại trong `beforeEach`.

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

Chậm hơn (khởi động lại cho mỗi test), nhưng không bị rò rỉ trạng thái. Dùng khi các test cần cấu hình riêng biệt.

### Kết hợp (Hybrid) {#hybrid}

```typescript
beforeAll(...);          // boot the heavy stuff (modules) once
beforeEach(...);         // reset light stuff (database, cache) per test
```

Sự cân bằng hợp lý nhất cho phần lớn các bộ test.

## Các hàm hỗ trợ (Helpers) {#helpers}

Phần thiết lập test dùng chung nên được tách thành một hàm helper. Tùy chọn `providers` có kiểu là `Array<[InjectionToken<unknown>, Provider<unknown>]>` (`CreateOptions`, `IModuleOptions.imports` trong `packages/titan/src/application/application.ts`), vì vậy một hàm khởi động theo suite chỉ cần spread thêm các tuple bổ sung vào:

```typescript
// test/setup.ts
import { Application } from '@omnitron-dev/titan';
import type { InjectionToken, Provider } from '@omnitron-dev/titan/nexus';

export async function bootTestApp(
  extraProviders: Array<[InjectionToken<unknown>, Provider<unknown>]> = [],
) {
  const app = await Application.create({
    modules:   [AppModule],
    providers: [
      [Database, { useClass: FakeDatabase }],
      ...extraProviders,
    ],
    disableGracefulShutdown: true,
  });
  await app.start();
  return app;
}
```

Giảm bớt mã lặp lại (boilerplate) cho mỗi tệp test:

```typescript
const app = await bootTestApp([[REDIS, { useValue: fakeRedis }]]);
```

Để mock, spy và ghi lại tương tác ở cấp độ container mà không cần khởi động toàn bộ vòng đời ứng dụng, hãy sử dụng các helper trong `@omnitron-dev/testing/titan` (`createTestModule`, `MockProvider`, `createMockProvider`) được trình bày trong [Ghi đè DI (DI Overrides)](./di-overrides.md).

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

  const app = await Application.create(TestModule, { disableGracefulShutdown: true });
  await app.start();

  expect(order).toEqual(['A', 'B']);

  await app.stop();
});
```

## Kiểm thử lỗi khởi động bất đồng bộ {#testing-async-startup-failures}

```typescript
it('aborts start when onInit throws', async () => {
  @Injectable()
  class Broken implements OnInit {
    async onInit() { throw new Error('boom'); }
  }

  @Module({ providers: [Broken] })
  class TestModule {}

  const app = await Application.create(TestModule, { disableGracefulShutdown: true });
  await expect(app.start()).rejects.toThrow('boom');

  // Failed start rolls back started modules and disposes the
  // container; the app settles in ApplicationState.Failed ('failed').
  expect(app.state).toBe('failed');
});
```

## Các mẫu cần tránh (Anti-patterns) {#anti-patterns}

- **Dùng chung một ứng dụng cho tất cả các suite.** Tính cô lập của test bị phá vỡ. Mỗi suite nên có ứng dụng riêng; hoặc nếu dùng chung thì phải reset thật chặt chẽ.
- **Quên `disableGracefulShutdown`.** Nếu thiếu tùy chọn này, mỗi test app sẽ đăng ký các handler SIGTERM riêng; nhiều test app chạy cùng lúc sẽ ghi đè và xung đột với nhau.
- **Dùng backend thật.** Các bài test sẽ trở nên chậm chạp và thiếu ổn định (flaky). Hãy dùng các bản giả lập; dành kiểm thử với backend thật cho một bộ suite riêng chạy ít thường xuyên hơn.
- **Chỉ kiểm thử việc kết nối của một phương thức đơn lẻ.** Đó là việc của unit test. Kiểm thử tích hợp nên tập trung vào tương tác ở cấp độ module.

→ Quay lại [Tổng quan về kiểm thử](./overview.md).
