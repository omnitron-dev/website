---
sidebar_position: 2
id: "vi/titan/testing/di-overrides"
slug: "/vi/docs/titan/testing/di-overrides"
title: "Ghi đè DI"
description: "Thay thế các provider cho việc kiểm thử — fake, stub, và các bản cài đặt trong bộ nhớ."
locale: "vi"
canonicalId: "titan/testing/di-overrides"
canonicalSha256: "55f8d9f003ac8e05"
---

# Ghi đè DI {#di-overrides}

Vai trò trung tâm của container giúp việc kiểm thử trở nên dễ dàng: bạn chỉ cần thay thế bất kỳ provider nào bằng một test double, và mọi consumer sẽ tự động phân giải (resolve) test double đó mà không cần sửa đổi mã nguồn. Trang này là tài liệu tham chiếu về *cách* hoán đổi một provider trong bài kiểm thử Titan — ở cấp độ container, ở cấp độ `Application.create`, và thông qua các helper của `@omnitron-dev/testing/titan`.

## Cơ chế hoạt động của việc ghi đè {#how-overriding-works}

Container của Nexus đánh khóa các bản đăng ký theo token, và **bản đăng ký sau cùng cho một token sẽ được ưu tiên (chiến thắng)**. Do đó, việc ghi đè thực chất chỉ là đăng ký lại một token với một định nghĩa provider khác sau khi bản gốc đã được thiết lập.

Một định nghĩa provider tuân theo cấu trúc chuẩn của Nexus (một trong `useClass`, `useValue`, `useFactory`, `useToken`, hoặc một constructor thuần túy — xem `Provider` trong `Provider` tại `packages/titan/src/nexus/types.ts`):

```typescript
import { Container } from '@omnitron-dev/titan/nexus';

const container = new Container();

container.register(DATABASE, { useClass: FakeDatabase });
container.register(USERS_SERVICE, { useClass: UsersService });
// UsersService resolves with FakeDatabase as its `database` dep.
```

Để ép buộc đăng ký lại đè lên một bản đăng ký đã tồn tại, hãy truyền `{ override: true }`:

```typescript
container.register(DATABASE, { useClass: RealDatabase });
container.register(DATABASE, { useClass: FakeDatabase }, { override: true });
// resolve(DATABASE) → FakeDatabase
```

`Application` cung cấp bề mặt API tương tự thông qua `app.register(token, provider, { override: true })`.

## Ghi đè thông qua `Application.create` {#overriding-through-applicationcreate}

Khi bạn khởi chạy toàn bộ ứng dụng cho một bài kiểm thử tích hợp (integration test), hãy truyền tùy chọn `providers` — một mảng gồm các **tuple** `[token, providerDefinition]`:

```typescript
import { Application } from '@omnitron-dev/titan';

const app = await Application.create({
  modules:   [AppModule],
  providers: [
    [Database, { useClass: FakeDatabase }],
    [REDIS,    { useValue: fakeRedis     }],
  ],
  disableGracefulShutdown: true,
});
```

Cấu trúc của `providers` được định nghĩa bởi `CreateOptions` trong `IModuleOptions.imports` tại `packages/titan/src/application/application.ts`:

```typescript
providers?: Array<[InjectionToken<unknown>, Provider<unknown>]>;
```

`create()` đăng ký các mục này vào container **sau khi** các module đã được kết nối (`Application.create`–288 — các module ở dòng 269–274, `providers` ngay sau đó), vì vậy định nghĩa của mỗi tuple sẽ ghi đè lên bất cứ thứ gì mà module đã khai báo cho cùng token đó. Không có tùy chọn `overrides` — `providers` chính là cơ chế ghi đè.

Định nghĩa provider của mỗi tuple sử dụng cấu trúc chuẩn của Nexus:

```typescript
providers: [
  [Database, { useClass: FakeDatabase }],          // construct a fake
  [Clock,    { useValue: { now: () => 0 } }],       // pin a value
  [Cache,    { useFactory: () => new MapCache() }], // build per resolution
]
```

Sau khi tất cả các module và provider đã được đăng ký, `create()` sẽ gọi `container.eagerlyInitialize()` (`Application.create`), nên các singleton provider — bao gồm cả các fake của bạn — sẽ được khởi tạo trước khi `create()` hoàn tất (resolve).

## Fake so với mock và stub {#fake-vs-mock-vs-stub}

Có ba phong cách, tất cả đều hợp lệ:

- **Fake** — một bản cài đặt hoạt động thực tế được hỗ trợ bởi một kho lưu trữ đơn giản hơn (cơ sở dữ liệu trong bộ nhớ, cache trong bộ nhớ). Phù hợp nhất cho các bài kiểm thử tích hợp (integration test) về việc kết nối các thành phần.
- **Mock** — một test double có thể lập trình được, dùng để ghi lại các lần gọi và trả về các phản hồi đã cấu hình (`vi.fn()`). Phù hợp nhất cho kiểm thử đơn vị (unit test) đối với logic nghiệp vụ.
- **Stub** — một phản hồi được gán cứng (hard-coded), không cần lập trình hành vi.

## Một fake chuẩn mực {#a-canonical-fake}

```typescript
import type { Database, User, NewUser } from './types.js';

export class FakeDatabase implements Database {
  private readonly users = new Map<string, User>();

  async findUser(id: string): Promise<User | null> {
    return this.users.get(id) ?? null;
  }

  async createUser(input: NewUser): Promise<User> {
    const user = { id: crypto.randomUUID(), ...input };
    this.users.set(user.id, user);
    return user;
  }

  async deleteUser(id: string): Promise<void> {
    this.users.delete(id);
  }

  /** Test affordance: wipe between tests. */
  reset(): void {
    this.users.clear();
  }
}
```

Kết nối nó thông qua `providers`, sau đó đặt lại trạng thái (reset) trong `beforeEach`:

```typescript
const app = await Application.create({
  modules:   [AppModule],
  providers: [[Database, { useClass: FakeDatabase }]],
  disableGracefulShutdown: true,
});
await app.start();

beforeEach(() => {
  (app.resolve(Database) as FakeDatabase).reset();
});
```

Cùng một fake này hoạt động tốt ở mọi cấp độ kiểm thử — unit, integration, và e2e.

## Các helper của `@omnitron-dev/testing/titan` {#the-omnitron-devtestingtitan-helpers}

Gói kiểm thử cung cấp các helper kiểm thử ở cấp độ container dưới subpath **`@omnitron-dev/testing/titan`** (mục `"./titan"` trong bảng `exports` của gói). Chúng **không** được export từ thư mục gốc (root) của gói — hãy luôn import từ subpath này:

```typescript
import {
  createTestModule,
  MockProvider,
  createMockProvider,
} from '@omnitron-dev/testing/titan';
```

Các helper này bao bọc một `TestContainer` (một lớp con của `Container`), không phải một `Application` đã khởi chạy hoàn chỉnh. Hãy sử dụng chúng khi bạn muốn thực hiện mocking, spying và ghi lại tương tác một cách chi tiết mà không cần dựng lên toàn bộ vòng đời ứng dụng.

### `createTestModule` / `TestModule` {#createtestmodule--testmodule}

`createTestModule(options)` trả về một `TestModule` (`createTestModule` trong `packages/testing/src/titan/test-module.ts`). Các tùy chọn của nó (`TestModuleOptions`, cùng tệp, dòng 11–21):

```typescript
interface TestModuleOptions {
  modules?:   IModule[];
  providers?: Array<[InjectionToken<any>, ProviderDefinition<any>]>;
  mocks?:     Array<{ token: InjectionToken<any>; mock: any; spy?: boolean }>;
  config?:    Partial<IApplicationConfig>;
  autoMock?:  boolean;
}
```

`mocks` là kênh ghi đè tại đây — mỗi mục sẽ đăng ký `{ useValue: mock }` cho token của nó (với tùy chọn bọc spy). `TestModule` cũng cung cấp một API dạng chuỗi (fluent API):

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';

const harness = createTestModule({
  providers: [[USERS_SERVICE, { useClass: UsersService }]],
  mocks:     [{ token: DATABASE, mock: new FakeDatabase() }],
});

// Fluent overrides (each returns `this`):
harness
  .override(CLOCK).useValue({ now: () => 0 })
  .mock(MAILER, { send: vi.fn() }, /* spy */ true)
  .stub(FEATURE_FLAGS, { isEnabled: true });

const users = harness.get(USERS_SERVICE);  // resolves from the test container
```

Tham chiếu các phương thức (`TestModuleBuilder.mock`–159):

| Phương thức | Tác dụng |
| ------ | ------ |
| `mock(token, mock, spy?)` | Đăng ký `mock` làm giá trị của token; tùy chọn bọc các phương thức của nó trong spy. |
| `stub(token, partial)` | Đăng ký một bản cài đặt từng phần (partial implementation). |
| `override(token)` | Trả về `{ useValue, useClass, useFactory }` — chọn một trong số đó. |
| `spy(token, method)` | Đặt spy lên một phương thức của instance đã được đăng ký trước đó. |
| `get(token)` | Phân giải (resolve) từ test container. |
| `resetMocks()` / `clearMocks()` / `restore()` | Kiểm soát vòng đời của mock. |
| `cleanup()` | Dừng ứng dụng (nếu `createApplication()` đã được gọi) và khôi phục container. |

> `TestModule.createApplication()` khởi tạo một `Application` và gắn test container vào, nhưng **không gọi `start()`** — phương thức này dành cho các bài kiểm thử phân giải container, không dành cho kiểm thử vòng đời. Để kiểm tra vòng đời thực tế (`onStart`, thứ tự module, các hook), hãy khởi chạy bằng `Application.create({ ..., providers: [...] })` và tự gọi `app.start()` (xem [Kiểm thử tích hợp](./integration.md)).

### `MockProvider` và `createMockProvider` {#mockprovider-and-createmockprovider}

Hai helper riêng biệt (`packages/testing/src/titan/nexus/mock-provider.ts`):

**`MockProvider`** (dòng 112–126) — bọc một đối tượng thuần túy (plain object) sao cho mọi hàm trở thành một `vi.fn()`. Truyền trực tiếp instance đó vào một `useValue` provider:

```typescript
import { MockProvider } from '@omnitron-dev/testing/titan';

const mailer = new MockProvider({
  send:  async () => ({ id: 'msg_1' }),
  flush: () => {},
});

const app = await Application.create({
  modules:   [AppModule],
  providers: [[MAILER, { useValue: mailer }]],
  disableGracefulShutdown: true,
});

// `mailer.send` is a vi.fn — assert on it directly:
expect(mailer.send).toHaveBeenCalledWith(expect.objectContaining({ to: 'ada@x.com' }));
```

**`createMockProvider(config)`** (dòng 95–97) — xây dựng một `MockProviderDI` từ một đối tượng cấu hình (`MockProviderConfig`, dòng 9–15: `{ token, value?, factory?, spy?, autoMock? }`). Gọi `.getProvider()` để lấy định nghĩa provider của Nexus:

```typescript
import { createMockProvider } from '@omnitron-dev/testing/titan';

const dbMock = createMockProvider({
  token: DATABASE,
  value: new FakeDatabase(),
});

const app = await Application.create({
  modules:   [AppModule],
  providers: [[DATABASE, dbMock.getProvider()]],  // → { useValue: ... }
  disableGracefulShutdown: true,
});
```

Với `autoMock: true` (và không có `value`/`factory`), provider sẽ là một proxy trả về một `vi.fn()` theo cơ chế lazy cho mọi thuộc tính được truy cập — rất tiện lợi cho một dependency mà bạn bắt buộc phải đáp ứng nhưng không bao giờ gọi tới.

## Ghi đè ở cấp độ module {#module-level-overrides}

Đôi khi bạn muốn ghi đè cả một *module*, chứ không chỉ một provider đơn lẻ. Hãy định nghĩa một biến thể dành cho kiểm thử và import nó thay cho module thật:

```typescript
@Module({
  providers: [{ provide: Database, useClass: FakeDatabase }],
  exports:   [Database],
})
class FakeDatabaseModule {}

@Module({
  imports: [
    FakeDatabaseModule,   // instead of DatabaseModule
    UsersModule,
    OrdersModule,
  ],
})
class TestAppModule {}

const app = await Application.create(TestAppModule, {
  disableGracefulShutdown: true,
});
```

Hữu ích khi cần hoán đổi hạ tầng (database, redis, lưu trữ tệp) sang các bản cài đặt thân thiện với kiểm thử trên nhiều bài test. Lưu ý rằng cách này sử dụng cấu trúc `{ provide, useClass }` của module decorator, khác với cấu trúc tuple của `create({ providers: [[token, def]] })`.

## Theo dõi (spy) mà không thay thế {#spying-without-replacing}

Đôi khi bạn muốn quan sát các lệnh gọi hàm mà không làm thay đổi hành vi:

```typescript
import { vi } from 'vitest';

const real = app.resolve(LoggerService);
const spy  = vi.spyOn(real, 'info');

// run code that should log
expect(spy).toHaveBeenCalledWith('ready', expect.objectContaining({ port: 3000 }));
```

Spy sẽ bọc lấy bản cài đặt gốc chứ không thay thế nó. Helper `TestModule.spy(token, method)` cũng thực hiện điều tương tự đối với test container.

## Mẫu "hai thật, một fake" {#the-two-real-one-fake-pattern}

Một thiết lập kiểm thử tích hợp phổ biến — logger thật, config thật, database fake, các service thật:

```typescript
const app = await Application.create({
  modules:   [LoggerModule, ConfigModule.forRoot({ /* ... */ }), UsersModule],
  providers: [[Database, { useClass: FakeDatabase }]],
  disableGracefulShutdown: true,
});
```

Cách này giúp phát hiện các lỗi kết nối (wiring) mà không phải tốn chi phí cho một cơ sở dữ liệu thật.

## Các anti-pattern {#anti-patterns}

- **Ghi đè quá mức.** Một bài kiểm thử mà mọi provider đều bị mock thì thực chất là đang kiểm thử chính bài test đó, chứ không phải mã nguồn. Chỉ ghi đè những gì bạn cần kiểm soát.
- **Dùng chung các fake có trạng thái thay đổi giữa các bài kiểm thử.** Hai bài kiểm thử dùng chung một `FakeDatabase` sẽ nhìn thấy dữ liệu của nhau. Hãy tạo một fake mới cho mỗi bài kiểm thử, hoặc gọi `reset()` trong `beforeEach`.
- **Kiểm thử chính framework.** Việc "container có phân giải các provider hay không?" là trách nhiệm của framework. Hãy kiểm thử mã nguồn của bạn; và tin tưởng vào framework.
