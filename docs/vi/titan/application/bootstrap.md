---
sidebar_position: 1
id: "vi/titan/application/bootstrap"
slug: "/vi/docs/titan/application/bootstrap"
title: "Khởi tạo (Bootstrap)"
description: "Cách Application.create + start thực sự vận hành."
locale: "vi"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "e0ab2ddf1214640a"
---

# Khởi tạo (Bootstrap) {#bootstrap}

Bootstrap là cầu nối giữa "Tôi có một class" và "Tôi có một service đang chạy". Quy trình gồm ba bước, theo đúng thứ tự sau.

```mermaid
sequenceDiagram
  participant Code as Your code
  participant App as Application
  participant Cont as Container
  participant Mods as Modules
  participant Prov as Providers
  participant Net as Netron / Transports

  Code->>App: Application.create({ modules: [AppModule] })
  App->>Cont: new Container()
  App->>Mods: register core + AppModule + transitive imports
  Mods->>Cont: register providers
  Cont->>Cont: analyse graph, detect cycles
  App->>Prov: eagerly init singletons
  App-->>Code: Application (state: Created)

  Code->>App: app.start()
  App->>Prov: onInit (dep order)
  App->>Prov: onStart (dep order)
  App->>Net: bind transports (if configured)
  App-->>Code: state: Started
```

## Bước 1 — `Application.create(...)` {#step-1--applicationcreate}

Hai overload:

```typescript
// Form 1: module-first.
Application.create(AppModule, options?)

// Form 2: options-only — matches the canonical README example.
Application.create({ modules: [AppModule], ...otherOptions })
```

Các helper liên quan:

```typescript
import { createApp, createAndStartApp } from '@omnitron-dev/titan';

createApp           // sync new Application(options) — constructor only;
                    // core/extra modules register lazily on start()
createAndStartApp   // create + start in one call (see Step 2)
```

> **`createApp` không phải là `Application.create`.** Cả package root lẫn
> `@omnitron-dev/titan/application` đều export cùng một hàm bao đồng bộ mỏng
> `createApp` bọc lấy constructor (`new Application(options)`). Nó **không**
> đăng ký module chính, các module lõi, hay chạy auto-discovery — những việc
> đó diễn ra bên trong factory bất đồng bộ `Application.create` (hoặc được
> thực hiện muộn trong `start()`). Hãy dùng `Application.create({ modules: [...] })`
> khi bạn muốn toàn bộ việc kết nối được thiết lập ngay từ đầu.

Những gì diễn ra bên trong `create`:

1. **Thực thể Application** — `new Application(options)` khởi tạo
   thực thể cùng với container, state machine vòng đời, module registry,
   và bộ điều phối tắt ứng dụng (shutdown coordinator).
2. **Đăng ký module chính** — nếu bạn truyền một module class làm
   tham số đầu tiên, nó sẽ được đăng ký.
3. **Các service lõi** — trừ khi `disableCoreModules: true`,
   `ConfigModule`, `LoggerModule`, **và** một thực thể `Netron` singleton
   (`NETRON_TOKEN`, được cấu hình từ `config.netron`) sẽ được đăng ký.
4. **Auto-discovery** — nếu `autoDiscovery: true` hoặc `scanPaths` được
   thiết lập, các module sẽ được tự động tìm kiếm từ hệ thống tệp (mặc định là tắt).
5. **Các module bổ sung** — mọi thứ trong `options.modules` được đăng ký
   tiếp theo; mọi thứ trong `options.imports` được import theo token.
6. **Các provider cấp root** — nếu `options.providers` được thiết lập, mỗi
   tuple `[token, providerDef]` được đăng ký trực tiếp vào container
   (không kèm `{ override: true }`, nên việc trùng với một module token đã
   tồn tại sẽ ném ra `DuplicateRegistrationError`).
7. **Khởi tạo eager singleton** — `container.eagerlyInitialize()` chạy
   và resolve các eager singleton (chạy các hook `@PostConstruct` / `onInit()`
   của chúng ngay tại đây — nếu `onInit()` của một eager provider ném lỗi,
   chính `Application.create()` sẽ reject trước khi kịp gọi `app.start()`).

Sau khi `create` trả về, container đã được kết nối và các eager provider
đã được khởi tạo, trong khi các hook `onStart` của module vẫn chưa được
kích hoạt. Trạng thái lúc này là `Created`.

## Bước 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

Những gì diễn ra, theo thứ tự:

1. **Chuyển trạng thái** — `Created → Starting`. State machine vòng đời
   tiếp quản quyền điều khiển.
2. **Pha `onInit` (các provider)** — các eager singleton provider đã chạy
   `onInit` / `@PostConstruct` theo cơ chế fail-fast và **đúng thứ tự phụ thuộc**
   trong quá trình `eagerlyInitialize()` của `Application.create()`; ở cuối
   `start()`, `container.initialize()` quét đồng thời mọi hook còn lại chưa
   được khởi tạo thông qua `Promise.all` (bắt và ghi log lỗi của hook mà
   không làm gián đoạn quá trình khởi động).
3. **Pha `onStart` (các module & hook của app)** — mọi `@Module` class đã
   đăng ký có cài đặt `onStart(app)` sẽ chạy theo thứ tự phụ thuộc của module,
   theo sau là các callback `app.onStart()`. (Nexus DI **không** gọi `onStart()`
   trên từng provider `@Injectable()` / `@Service()` riêng lẻ — xem
   [Vòng đời](./lifecycle.md).)
4. **Chuyển trạng thái** — `Starting → Started`.

Sau khi `start` resolve, các provider đã chạy xong `onInit` và các module đã
chạy xong `onStart`. Ứng dụng đã **sẵn sàng hoạt động (live)**.

> **Lưu ý cài đặt.** Các hook `onInit` / `@PostConstruct` của provider theo
> cơ chế fail-fast và đúng thứ tự phụ thuộc chạy trong quá trình
> `eagerlyInitialize()` của `Application.create()`, trong khi đợt quét
> `container.initialize()` ở cuối `start()` gọi đồng thời mọi hook còn lại
> chưa được khởi tạo thông qua `Promise.all` và ghi log lỗi mà không hủy
> quá trình khởi động. Các hook `onStart(app)` của module chạy tuần tự theo
> thứ tự phụ thuộc trong suốt `start()`. Điều bạn có thể tin cậy: các eager
> singleton hoàn tất `onInit` theo thứ tự phụ thuộc trước khi bất kỳ `onStart`
> nào của module chạy. Đừng phụ thuộc vào thứ tự xen kẽ tuyệt đối theo thời
> gian thực giữa các pha của những provider không liên quan với nhau.

Lỗi ở bất kỳ pha nào đều làm hủy quá trình khởi động, rollback các module đã
chạy tới `onStart` (theo thứ tự đảo ngược) thông qua `onStop` của chúng, giải
phóng container, chuyển sang trạng thái `Failed`, và reject với lỗi ban đầu.

## Bước 3 — đang chạy {#step-3--running}

Giữa `start` và `stop`, bản thân ứng dụng hầu như không làm gì cả. Kernel
chờ và lắng nghe:

- Một lời gọi `stop()`.
- Một tín hiệu hệ điều hành đã gắn (`SIGTERM`, `SIGINT`, `SIGHUP`).
- Một uncaught exception hoặc unhandled rejection (có thể cấu hình).

Khi một trong số đó xảy ra, kernel chuyển sang trạng thái `Stopping` và
chạy bộ điều phối tắt ứng dụng (xem [Tắt ứng dụng](./shutdown.md)).

## Các biến thể hữu ích {#useful-variants}

### `createAndStartApp` — khi bạn muốn gọi cả hai cùng lúc {#createandstartapp--when-you-want-both-calls-together}

```typescript
import { createAndStartApp } from '@omnitron-dev/titan';

const app = await createAndStartApp({
  name:    'my-app',
  version: '1.0.0',
  modules: [new AppModule()], // IModule instances; for @Module classes/dynamic modules use Application.create({ modules: [AppModule] })
});
```

Signature (từ mã nguồn thực tế):

```typescript
createAndStartApp(options?: {
  name?:    string;
  version?: string;
  config?:  any;
  modules?: IModule[];
}): Promise<IApplication>;
```

Hàm này gọi `createApp(...)`, đăng ký từng thực thể `IModule` trong danh sách
thông qua `app.use()`, rồi await `app.start()`. Hãy truyền các đối tượng `IModule`
đã được khởi tạo tại đây (không truyền class constructor); đối với các class gắn
decorator `@Module` hoặc dynamic module (`forRoot()`), hãy dùng
`Application.create({ modules: [AppModule] })` theo sau bởi `await app.start()`.
Dùng `createAndStartApp` khi bạn đã có sẵn các thực thể `IModule` và không cần
trạng thái trung gian `Created`.

### `titan()` — điểm khởi đầu đơn giản nhất {#titan--the-simplest-entry-point}

Simple API trong `@omnitron-dev/titan/application` (default export của
`@omnitron-dev/titan/application`; package root `@omnitron-dev/titan` không
có default export) gói gọn mọi thứ:

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or shortcut options (normalizes port/redis/db and starts with modules: [] and autoDiscovery: true):
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

Các giá trị mặc định thông minh: pretty logging ở môi trường dev, JSON ở
môi trường prod, bật graceful shutdown, thiết lập sẵn scan paths. Hãy dùng
cho prototype và các ứng dụng nhỏ; đối với các stack production, hãy dùng
`Application.create` một cách tường minh để cấu hình được hiển thị rõ ràng.

## Chẩn đoán quá trình khởi tạo {#bootstrap-diagnostics}

Đặt `debug: true` hoặc `logging: { level: 'debug' }` để xem từng pha trong
structured log. Hãy tìm các trường `phase` và `provider` để truy vết thứ tự
vòng đời.

## Các anti-pattern cần tránh {#anti-patterns}

- **Gọi `start` hai lần.** Một khi `app.state === 'started'`, lời gọi
  `app.start()` thứ hai sẽ ném lỗi `Conflict` (`409` —
  `'Application is already started or starting'`); chỉ các lời gọi đồng thời
  khi ứng dụng vẫn đang ở trạng thái `Starting` mới được gộp chung vào start
  promise đang chạy.
- **Ghi log từ constructor.** Constructor chạy trong quá trình resolve của
  container, trước khi `LoggerModule` khởi động hoàn toàn. Hãy dùng `onInit`
  hoặc `onStart` thay thế.
- **Mở kết nối trong constructor.** Constructor cần nhẹ và nhanh. Hãy mở các
  tài nguyên tốn kém trong `onStart`.
- **Bắt lỗi `start` rồi tiếp tục chạy.** Một lần `start` thất bại sẽ để lại
  ứng dụng ở trạng thái `Failed`. Hãy ném lại lỗi và để supervisor khởi động
  lại tiến trình.
