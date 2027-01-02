---
sidebar_position: 2
id: "vi/titan/testing/di-overrides"
slug: "/vi/docs/titan/testing/di-overrides"
title: "Ghi đè DI"
description: "Thay thế provider phục vụ kiểm thử — fake, stub, triển khai in-memory."
locale: "vi"
canonicalId: "titan/testing/di-overrides"
canonicalSha256: "f91425284d55d6e2"
---

# Ghi đè DI {#di-overrides}

Vai trò trung tâm của container giúp việc kiểm thử trở nên dễ dàng: thay thế bất kỳ
provider nào bằng một test double, và mọi consumer đều sẽ resolve đối tượng giả lập đó
mà không cần sửa mã nguồn. Trang này là tài liệu tham chiếu về *cách* hoán đổi một
provider trong bài test của Titan — ở cấp độ container, ở cấp độ
`Application.create`, và với các helper trong `@omnitron-dev/testing/titan`.

## Cơ chế ghi đè hoạt động như thế nào {#how-overriding-works}

Container Nexus lưu các bản đăng ký theo token và **từ chối các bản đăng ký
trùng lặp theo mặc định** (`DuplicateRegistrationError`), trừ khi bạn truyền
`{ override: true }`. Do đó, việc ghi đè đòi hỏi bạn phải đăng ký kèm
`{ override: true }` trước khi singleton phụ thuộc được resolve, hoặc hoán đổi
module đã đăng ký token đó.

Một định nghĩa provider có cấu trúc Nexus chuẩn (một trong các dạng `useClass`,
`useValue`, `useFactory`, `useToken`, hoặc một constructor thuần — xem
`Provider` trong `packages/titan/src/nexus/types.ts`):

```typescript
import { Container } from '@omnitron-dev/titan/nexus';

const container = new Container();

container.register(DATABASE, { useClass: FakeDatabase });
container.register(USERS_SERVICE, { useClass: UsersService });
// UsersService resolves with FakeDatabase as its `database` dep.
```

Để thay thế một bản đăng ký đã tồn tại trên container hoặc `Application`, hãy truyền
`{ override: true }`:

```typescript
container.register(DATABASE, { useClass: RealDatabase });
container.register(DATABASE, { useClass: FakeDatabase }, { override: true });
// resolve(DATABASE) → FakeDatabase
```

`Application` cung cấp giao diện tương tự qua `app.register(token,
provider, { override: true })`.

## Ghi đè trên `Application` so với `Application.create({ providers })` {#overriding-through-applicationcreate}

:::caution{title="`Application.create({ providers })` chỉ thêm provider — KHÔNG ghi đè token của module"}
`Application.create({ modules: [AppModule], providers: [...] })` đăng ký từng
tuple `[token, providerDefinition]` **mà không có `{ override: true }`**
(`packages/titan/src/application/application.ts`). Nếu `AppModule` (hoặc bất kỳ
module nào được import) đã đăng ký `Database`, việc truyền
`providers: [[Database, { useClass: FakeDatabase }]]` sẽ ném ra lỗi
`DuplicateRegistrationError`.
:::

Để ghi đè một provider mà module đã đăng ký trong bài kiểm thử tích hợp,
hãy sử dụng một trong ba mẫu sau:

1. **Gọi `app.container.register(..., { override: true })` trước khi khởi chạy** trên `new Application(...)` (hãy dùng `app.container` khi đăng ký trực tiếp class token, vì `Application.register` / `Application.resolve` yêu cầu một `Token<T>`):

```typescript
import { Application } from '@omnitron-dev/titan';

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.container.register(Database, { useClass: FakeDatabase }, { override: true });
app.container.register(REDIS,    { useValue: fakeRedis },     { override: true });
await app.start();
```

2. **Hoán đổi ở cấp độ module cho kiểm thử** (`FakeDatabaseModule` được `TestAppModule`
   import thay cho `DatabaseModule`, rồi truyền vào `Application.create(TestAppModule, ...)`
   — xem phần [Ghi đè ở cấp độ module](#module-level-overrides) bên dưới).
3. **`createTestModule(...)`** từ `@omnitron-dev/testing/titan` (dành cho các bài test ở cấp độ
   container với `.override(token).useClass(...)` / `.mock(...)` — xem bên dưới).

Hãy dùng `Application.create({ modules: [UsersModule], providers: [[token, def]] })`
khi cung cấp các dependency ở cấp root **chưa được đăng ký** (những token mà `UsersModule`
cần đến nhưng bản thân nó không tự đăng ký):

```typescript
// CreateOptions.providers shape:
// providers?: Array<[InjectionToken<unknown>, Provider<unknown>]>;
const app = await Application.create({
  modules: [UsersModule], // expects Database, Clock, Cache — does not register them
  providers: [
    [Database, { useClass: FakeDatabase }],          // construct a fake
    [Clock,    { useValue: { now: () => 0 } }],       // pin a value
    [Cache,    { useFactory: () => new MapCache() }], // build per resolution
  ],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

Sau khi tất cả module và provider đã được đăng ký, `Application.create()` sẽ gọi
`container.eagerlyInitialize()`, nhờ đó các singleton provider — bao gồm cả các fake của bạn
— đều được khởi tạo trước khi `create()` resolve.

## Fake so với mock và stub {#fake-vs-mock-vs-stub}

Ba phong cách, tất cả đều hợp lệ:

- **Fake** — một triển khai hoạt động thực sự nhưng dựa trên kho lưu trữ đơn giản hơn
  (cơ sở dữ liệu in-memory, bộ nhớ đệm in-memory). Phù hợp nhất cho kiểm thử tích hợp
  nhằm kiểm tra việc nối kết (wiring).
- **Mock** — một đối tượng giả lập có thể lập trình để ghi nhận các lần gọi và trả về
  kết quả đã cấu hình (`vi.fn()`). Phù hợp nhất cho kiểm thử đơn vị (unit test) đối với
  logic nghiệp vụ.
- **Stub** — trả về giá trị cố định sẵn, không cần lập trình hành vi.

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

Kết nối nó với `{ override: true }` trước khi gọi `start()`, sau đó đặt lại trạng thái trong `beforeEach`:

```typescript
const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.container.register(Database, { useClass: FakeDatabase }, { override: true });
await app.start();

beforeEach(() => {
  (app.container.resolve(Database) as FakeDatabase).reset();
});
```

Cùng một fake này hoạt động tốt ở mọi cấp độ kiểm thử — unit, integration, và e2e.

## Các helper của `@omnitron-dev/testing/titan` {#the-omnitron-devtestingtitan-helpers}

Gói testing cung cấp các helper kiểm thử ở cấp độ container dưới subpath
**`@omnitron-dev/testing/titan`** (mục `"./titan"` trong bảng `exports` của
gói). Chúng **không** được export từ
gốc của gói — hãy luôn import từ subpath này:

```typescript
import {
  createTestModule,
  MockProvider,
  createMockProvider,
} from '@omnitron-dev/testing/titan';
```

Các helper này bọc quanh một `TestContainer` (lớp con của `Container`), chứ không phải một
`Application` đã khởi động. Hãy dùng chúng khi bạn muốn mock chi tiết, spy,
và ghi nhận tương tác mà không cần dựng lên toàn bộ vòng đời ứng dụng.

### `createTestModule` / `TestModule` {#createtestmodule--testmodule}

`createTestModule(options)` trả về một `TestModule`
(`createTestModule` trong `packages/testing/src/titan/test-module.ts`). Các tùy chọn của nó
(`TestModuleOptions`, cùng tệp, các dòng 11–21):

```typescript
interface TestModuleOptions {
  modules?:   IModule[];
  providers?: Array<[InjectionToken<any>, ProviderDefinition<any>]>;
  mocks?:     Array<{ token: InjectionToken<any>; mock: any; spy?: boolean }>;
  config?:    Partial<IApplicationConfig>;
  autoMock?:  boolean;
}
```

Chỉ có `.override(token).useValue/useClass/useFactory` là truyền `{ override: true }`
bên dưới. `options.mocks`, `.mock()`, và `.stub()` đăng ký **mà không có**
`{ override: true }` — hãy dùng chúng cho các token chưa được đăng ký (truyền một
token đã đăng ký sẽ ném ra `DuplicateRegistrationError`; hãy dùng `.override()`
để thay thế bản đăng ký hiện có). Cũng lưu ý rằng `.stub()` bọc các thuộc tính không phải hàm
vào trong `vi.fn(() => value)`:

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';

const harness = createTestModule({
  providers: [[USERS_SERVICE, { useClass: UsersService }]],
  mocks:     [{ token: DATABASE, mock: new FakeDatabase() }],
});

// Fluent overrides & mocks (each returns `this`):
harness
  .override(CLOCK).useValue({ now: () => 0 })
  .mock(MAILER, { send: vi.fn() }, /* spy */ true)
  .stub(FEATURE_FLAGS, { isEnabled: () => true });

const users = harness.get(USERS_SERVICE);  // resolves from the test container
```

Tham chiếu các phương thức (`TestModule`):

| Phương thức | Tác dụng |
| ----------- | -------- |
| `mock(token, mock, spy?)` | Đăng ký `mock` làm giá trị cho một token chưa đăng ký (không có `{ override: true }`); tùy chọn bọc các phương thức của nó trong spy. |
| `stub(token, partial)` | Đăng ký một triển khai từng phần cho một token chưa đăng ký (bọc các thuộc tính không phải hàm trong `vi.fn(() => value)`). |
| `override(token)` | Trả về `{ useValue, useClass, useFactory }` kèm `{ override: true }` — thay thế các bản đăng ký hiện có. |
| `spy(token, method)` | Gắn spy vào một phương thức của instance đã được đăng ký. |
| `get(token)` | Resolve từ test container. |
| `resetMocks()` / `clearMocks()` / `restore()` | Điều khiển vòng đời của mock. |
| `cleanup()` | Dọn dẹp và khôi phục test container. |

> **Cảnh báo (`v0.4.48`):** `TestModule.createApplication()` ném ra lỗi `TypeError`
> vì nó gán vào thuộc tính chỉ có getter là `Application.container`.
> Hãy dùng `harness.get(token)` cho các bài test ở cấp độ container, hoặc khởi tạo
> `new Application({ processHandlers: false, disableGracefulShutdown: true })`
> + `app.registerModule(...)` + `app.container.register(..., { override: true })`
> + `await app.start()` (hoặc một test module trong `Application.create`) cho các bài test
> đầy đủ vòng đời (xem [Kiểm thử tích hợp](./integration.md)).

### `MockProvider` và `createMockProvider` {#mockprovider-and-createmockprovider}

Hai helper riêng biệt (`packages/testing/src/titan/nexus/mock-provider.ts`):

**`MockProvider`** (các dòng 112–126) — bọc một object thuần để mọi
hàm đều trở thành một `vi.fn()`. Truyền trực tiếp instance đó vào một
provider `useValue`:

```typescript
import { MockProvider } from '@omnitron-dev/testing/titan';

const mailer = new MockProvider({
  send:  async () => ({ id: 'msg_1' }),
  flush: () => {},
});

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(MAILER, { useValue: mailer }, { override: true });
await app.start();

// `mailer.send` is a vi.fn — assert on it directly:
expect(mailer.send).toHaveBeenCalledWith(expect.objectContaining({ to: 'ada@x.com' }));
```

**`createMockProvider(config)`** (các dòng 95–97) — xây dựng một
`MockProviderDI` từ một đối tượng cấu hình
(`MockProviderConfig`, các dòng 9–15: `{ token, value?, factory?,
spy?, autoMock? }`). Gọi `.getProvider()` để lấy định nghĩa provider
của Nexus:

```typescript
import { createMockProvider } from '@omnitron-dev/testing/titan';

const dbMock = createMockProvider({
  token: DATABASE,
  value: new FakeDatabase(),
});

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(DATABASE, dbMock.getProvider(), { override: true }); // → { useValue: ... }
await app.start();
```

Với `autoMock: true` (và không có `value`/`factory`), provider là một
proxy trả về một `vi.fn()` một cách lười biếng (lazy) cho mọi thuộc tính được truy cập —
rất tiện lợi cho một dependency bạn bắt buộc phải thỏa mãn nhưng không bao giờ gọi tới.

## Ghi đè ở cấp độ module {#module-level-overrides}

Đôi khi bạn muốn ghi đè cả một *module*, chứ không chỉ một provider đơn lẻ.
Hãy định nghĩa một biến thể dành cho kiểm thử và import nó thay cho module thật:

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
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

Hữu ích khi muốn hoán đổi hạ tầng (cơ sở dữ liệu, redis, lưu trữ tệp) sang
các triển khai thân thiện với kiểm thử trên nhiều bài test. Lưu ý rằng cách này dùng dạng
`{ provide, useClass }` trong decorator của module, khác với dạng tuple
`create({ providers: [[token, def]] })`.

## Spy không thay thế {#spying-without-replacing}

Đôi khi bạn muốn quan sát các lần gọi hàm mà không làm thay đổi hành vi:

```typescript
import { vi } from 'vitest';
import { LOGGER_TOKEN } from '@omnitron-dev/titan/module/logger';

// Resolve LOGGER_TOKEN (`ILogger`) — LoggerModule does not register the
// LoggerService class token, and LoggerService itself has no `.info()` method.
const real = app.resolve(LOGGER_TOKEN);
const spy  = vi.spyOn(real, 'info');

// run code that should log
expect(spy).toHaveBeenCalledWith(expect.objectContaining({ port: 3000 }), 'ready');
```

Spy sẽ bọc quanh triển khai gốc; nó không thay thế triển khai đó. Helper
`TestModule.spy(token, method)` cũng thực hiện điều tương tự đối với test
container.

## Mẫu "hai thật, một giả" {#the-two-real-one-fake-pattern}

Một thiết lập tích hợp phổ biến — logger thật, cấu hình thật, cơ sở dữ liệu giả,
các service thật (khi bản thân `UsersModule` không tự đăng ký `Database`,
`providers` sẽ cung cấp trực tiếp token đó):

```typescript
const app = await Application.create({
  modules:                 [LoggerModule, ConfigModule.forRoot({ /* ... */ }), UsersModule],
  providers:               [[Database, { useClass: FakeDatabase }]],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

Giúp phát hiện các lỗi nối kết (wiring) mà không tốn chi phí cho một cơ sở dữ liệu thật.

## Các anti-pattern {#anti-patterns}

- **Ghi đè quá nhiều.** Một bài test mà mọi provider đều bị mock thì thực chất
  chỉ đang kiểm thử chính bài test đó, chứ không phải mã nguồn. Chỉ ghi đè những gì bạn cần
  kiểm soát.
- **Dùng chung fake có trạng thái thay đổi được giữa các bài test.** Hai bài test dùng chung một
  `FakeDatabase` sẽ nhìn thấy dữ liệu của nhau. Hãy dùng một fake mới cho mỗi bài test, hoặc
  gọi `reset()` trong `beforeEach`.
- **Kiểm thử chính framework.** "Container có resolve được các provider không?"
  là việc của framework. Hãy kiểm thử mã nguồn của bạn; và tin tưởng vào framework.
