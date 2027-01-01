---
sidebar_position: 2
id: "vi/titan/testing/di-overrides"
slug: "/vi/docs/titan/testing/di-overrides"
title: "Ghi đè DI"
description: "Thay thế các provider cho kiểm thử — fake, stub và triển khai in-memory."
locale: "vi"
canonicalId: "titan/testing/di-overrides"
canonicalSha256: "0ed812e86453ad11"
---

# Ghi đè DI {#di-overrides}

Vai trò trung tâm của container giúp việc kiểm thử trở nên dễ dàng: thay thế bất kỳ provider nào bằng một test double, và mọi consumer đều resolve đúng test double đó mà không cần thay đổi mã nguồn. Trang này là tài liệu tham chiếu về *cách* hoán đổi một provider trong bài kiểm thử Titan — ở cấp độ container, ở cấp độ `Application.create`, và với các helper từ `@omnitron-dev/testing/titan`.

## Cơ chế ghi đè {#how-overriding-works}

Container Nexus đánh khóa các bản đăng ký theo token và **từ chối đăng ký trùng lặp theo mặc định** (`DuplicateRegistrationError`) trừ khi bạn truyền `{ override: true }`. Do đó, việc ghi đè đòi hỏi phải đăng ký với `{ override: true }` trước khi singleton phụ thuộc được resolve, hoặc hoán đổi module đăng ký token đó.

Định nghĩa provider tuân theo cấu trúc Nexus tiêu chuẩn (một trong các dạng `useClass`, `useValue`, `useFactory`, `useToken`, hoặc một constructor trực tiếp — xem `Provider` trong `packages/titan/src/nexus/types.ts`):

```typescript
import { Container } from '@omnitron-dev/titan/nexus';

const container = new Container();

container.register(DATABASE, { useClass: FakeDatabase });
container.register(USERS_SERVICE, { useClass: UsersService });
// UsersService resolves with FakeDatabase as its `database` dep.
```

Để thay thế một bản đăng ký hiện có trên container hoặc `Application`, hãy truyền `{ override: true }`:

```typescript
container.register(DATABASE, { useClass: RealDatabase });
container.register(DATABASE, { useClass: FakeDatabase }, { override: true });
// resolve(DATABASE) → FakeDatabase
```

`Application` cung cấp bề mặt API tương tự thông qua `app.register(token, provider, { override: true })`.

## Ghi đè trên `Application` so với `Application.create({ providers })` {#overriding-through-applicationcreate}

:::caution{title="`Application.create({ providers })` thêm provider — KHÔNG ghi đè các token của module"}
`Application.create({ modules: [AppModule], providers: [...] })` đăng ký từng tuple `[token, providerDefinition]` **mà không có `{ override: true }`** (`packages/titan/src/application/application.ts`). Nếu `AppModule` (hoặc bất kỳ module nào được import) đã đăng ký `Database`, việc truyền `providers: [[Database, { useClass: FakeDatabase }]]` sẽ ném ra lỗi `DuplicateRegistrationError`.
:::

Để ghi đè một provider đã được module đăng ký trong một integration test, hãy sử dụng một trong ba mẫu sau:

1. **Gọi `app.register(..., { override: true })` trước khi start** trên `new Application(...)`:

```typescript
import { Application } from '@omnitron-dev/titan';

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(Database, { useClass: FakeDatabase }, { override: true });
app.register(REDIS,    { useValue: fakeRedis },     { override: true });
await app.start();
```

2. **Hoán đổi module kiểm thử ở cấp độ module** (`FakeDatabaseModule` được `TestAppModule` import thay cho `DatabaseModule`, truyền vào `Application.create(TestAppModule, ...)` — xem phần [Ghi đè ở cấp độ module](#module-level-overrides) bên dưới).
3. **`createTestModule(...)`** từ `@omnitron-dev/testing/titan` (dành cho các bài kiểm thử ở cấp độ container với `.override(token).useClass(...)` / `.mock(...)` — xem bên dưới).

Sử dụng `Application.create({ modules: [UsersModule], providers: [[token, def]] })` khi cung cấp các dependency cấp root **chưa được đăng ký** (những token mà `UsersModule` kỳ vọng nhưng không tự đăng ký):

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

Sau khi tất cả module và provider đã được đăng ký, `Application.create()` gọi `container.eagerlyInitialize()`, vì vậy các singleton provider — bao gồm cả fake của bạn — sẽ được khởi tạo trước khi `create()` resolve.

## Fake so với mock và stub {#fake-vs-mock-vs-stub}

Ba phong cách đều hợp lệ:

- **Fake** — một triển khai hoạt động được hỗ trợ bởi kho lưu trữ đơn giản hơn (database in-memory, cache in-memory). Phù hợp nhất cho các integration test kiểm tra việc kết nối (wiring).
- **Mock** — một test double có thể lập trình, ghi lại các lần gọi và trả về phản hồi đã cấu hình (`vi.fn()`). Phù hợp nhất cho unit test logic nghiệp vụ.
- **Stub** — phản hồi được hard-code, không cần lập trình hành vi.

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
app.register(Database, { useClass: FakeDatabase }, { override: true });
await app.start();

beforeEach(() => {
  (app.resolve(Database) as FakeDatabase).reset();
});
```

Cùng một fake có thể dùng ở mọi cấp độ kiểm thử — unit, integration, e2e.

## Các helper của `@omnitron-dev/testing/titan` {#the-omnitron-devtestingtitan-helpers}

Gói testing cung cấp các helper kiểm thử ở cấp độ container dưới subpath **`@omnitron-dev/testing/titan`** (mục `"./titan"` trong `exports` map của package). Chúng **không** được export từ package root — luôn import từ subpath này:

```typescript
import {
  createTestModule,
  MockProvider,
  createMockProvider,
} from '@omnitron-dev/testing/titan';
```

Các helper này bọc một `TestContainer` (lớp con của `Container`), không phải một `Application` đã khởi động. Hãy sử dụng chúng khi bạn muốn mock, spy và ghi lại tương tác ở mức chi tiết mà không cần dựng toàn bộ vòng đời ứng dụng.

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

`mocks` là kênh ghi đè tại đây — mỗi mục sẽ đăng ký `{ useValue: mock }` cho token tương ứng (kèm tùy chọn bọc spy). `TestModule` cũng cung cấp một fluent API:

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

Tham chiếu phương thức (`TestModuleBuilder.mock`–159):

| Phương thức | Tác dụng |
| ----------- | -------- |
| `mock(token, mock, spy?)` | Đăng ký `mock` làm giá trị của token; tùy chọn bọc các phương thức của nó bằng spy. |
| `stub(token, partial)` | Đăng ký một triển khai một phần. |
| `override(token)` | Trả về `{ useValue, useClass, useFactory }` — chọn một trong số đó. |
| `spy(token, method)` | Spy trên một phương thức của instance đã được đăng ký trước đó. |
| `get(token)` | Resolve từ test container. |
| `resetMocks()` / `clearMocks()` / `restore()` | Điều khiển vòng đời của mock. |
| `cleanup()` | Dừng app (nếu `createApplication()` đã được gọi) và khôi phục container. |

> `TestModule.createApplication()` khởi tạo một `Application` và gắn test container vào, nhưng **không gọi `start()`** — phương thức này dành cho kiểm thử resolve container, không dành cho kiểm thử vòng đời. Để kiểm tra vòng đời thực tế (`onStart`, thứ tự module, các hook), hãy khởi động bằng `new Application({ processHandlers: false, disableGracefulShutdown: true })` + `app.registerModule(...)` + `app.register(..., { override: true })` (hoặc một test module trong `Application.create`) và tự gọi `app.start()` (xem [Kiểm thử tích hợp](./integration.md)).

### `MockProvider` và `createMockProvider` {#mockprovider-and-createmockprovider}

Hai helper riêng biệt (`packages/testing/src/titan/nexus/mock-provider.ts`):

**`MockProvider`** (dòng 112–126) — bọc một plain object sao cho mọi hàm trở thành `vi.fn()`. Truyền trực tiếp instance vào một provider `useValue`:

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

**`createMockProvider(config)`** (dòng 95–97) — tạo một `MockProviderDI` từ đối tượng cấu hình (`MockProviderConfig`, dòng 9–15: `{ token, value?, factory?, spy?, autoMock? }`). Gọi `.getProvider()` để lấy định nghĩa provider Nexus:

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

Với `autoMock: true` (và không có `value`/`factory`), provider là một proxy tự động trả về `vi.fn()` một cách lười biếng (lazily) cho mọi thuộc tính được truy cập — rất tiện cho một dependency bạn bắt buộc phải thỏa mãn nhưng không bao giờ gọi đến.

## Ghi đè ở cấp độ module {#module-level-overrides}

Đôi khi bạn muốn ghi đè cả một *module*, chứ không chỉ một provider đơn lẻ. Hãy định nghĩa một biến thể kiểm thử và import nó thay cho module thật:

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

Hữu ích khi cần hoán đổi hạ tầng (database, redis, lưu trữ tệp) sang các triển khai thân thiện với kiểm thử trên nhiều bài test. Lưu ý rằng cách này sử dụng dạng `{ provide, useClass }` trong decorator của module, khác với dạng tuple của `create({ providers: [[token, def]] })`.

## Spy mà không thay thế {#spying-without-replacing}

Đôi khi bạn muốn quan sát các lời gọi hàm mà không làm thay đổi hành vi:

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

Spy sẽ bọc lấy triển khai gốc chứ không thay thế nó. Helper `TestModule.spy(token, method)` cũng hoạt động tương tự trên test container.

## Mẫu "hai thật, một giả" {#the-two-real-one-fake-pattern}

Một thiết lập kiểm thử tích hợp phổ biến — logger thật, config thật, database giả, service thật (khi `UsersModule` không tự đăng ký `Database`, `providers` sẽ cung cấp trực tiếp token đó):

```typescript
const app = await Application.create({
  modules:                 [LoggerModule, ConfigModule.forRoot({ /* ... */ }), UsersModule],
  providers:               [[Database, { useClass: FakeDatabase }]],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

Cách này giúp phát hiện các lỗi kết nối (wiring) mà không phải trả chi phí cho một database thật.

## Các anti-pattern {#anti-patterns}

- **Ghi đè quá nhiều.** Một bài test mà mọi provider đều bị mock thực chất đang kiểm thử chính bài test đó, chứ không phải mã nguồn. Chỉ ghi đè những gì bạn thực sự cần kiểm soát.
- **Dùng chung fake có thể thay đổi trạng thái giữa các bài test.** Hai bài test dùng chung một `FakeDatabase` sẽ nhìn thấy dữ liệu của nhau. Hãy dùng một fake mới cho mỗi bài test, hoặc gọi `reset()` trong `beforeEach`.
- **Kiểm thử chính framework.** "Liệu container có resolve được các provider không?" là việc của framework. Hãy kiểm thử mã nguồn của bạn; hãy tin tưởng framework.
