---
sidebar_position: 1
id: "vi/titan/application/bootstrap"
slug: "/vi/docs/titan/application/bootstrap"
title: "Khởi tạo (Bootstrap)"
description: "Cách Application.create + start thực sự vận hành."
locale: "vi"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "0fa8ebb009e6c831"
---

# Khởi tạo (Bootstrap) {#bootstrap}

Bootstrap là cầu nối giữa "Tôi có một class" và "Tôi có một dịch vụ đang chạy". Quá trình này gồm ba bước, theo đúng thứ tự sau.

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

Có hai overload:

```typescript
// Form 1: module-first.
Application.create(AppModule, options?)

// Form 2: options-only — matches the canonical README example.
Application.create({ modules: [AppModule], ...otherOptions })
```

Các hàm trợ giúp liên quan:

```typescript
import { createApp, createAndStartApp } from '@omnitron-dev/titan';

createApp           // sync new Application(options) — constructor only;
                    // core/extra modules register lazily on start()
createAndStartApp   // create + start in one call (see Step 2)
```

> **`createApp` không phải là `Application.create`.** Hàm `createApp` được export
> từ root của package chỉ là một wrapper đồng bộ mỏng bọc quanh constructor
> (`new Application(options)`). Nó **không** đăng ký module chính,
> các core module, hay chạy auto-discovery — những việc đó diễn ra bên trong factory
> bất đồng bộ `Application.create` (hoặc được thực hiện trễ trong `start()`). Hãy dùng
> `Application.create({ modules: [...] })` khi bạn muốn thiết lập đầy đủ ngay
> từ đầu. (Có một hàm `createApp` riêng trong Simple API của
> `@omnitron-dev/titan/application` *thực sự* gắn với
> `Application.create` — nhưng bản export ở root-barrel là bản đồng bộ.)

Những gì diễn ra bên trong `create`:

1. **Khởi tạo instance Application** — `new Application(options)` tạo
   instance cùng với container, máy trạng thái vòng đời (lifecycle state machine),
   module registry và bộ điều phối tắt ứng dụng (shutdown coordinator).
2. **Đăng ký module chính** — nếu bạn truyền một class module làm
   đối số đầu tiên, nó sẽ được đăng ký.
3. **Các core module** — trừ khi `disableCoreModules: true`,
   `ConfigModule` và `LoggerModule` sẽ được đăng ký.
4. **Auto-discovery** — nếu `autoDiscovery: true` hoặc `scanPaths` được
   thiết lập, các module sẽ được tự động tìm nạp từ hệ thống tệp (mặc định là tắt).
5. **Các module bổ sung** — mọi phần tử trong `options.modules` được
   đăng ký tiếp theo; mọi phần tử trong `options.imports` được import theo
   token.
6. **Các provider cấp root** — nếu `options.providers` được thiết lập, một
   root module tổng hợp sẽ bọc chúng lại và đăng ký từng provider vào
   container.
7. **Khởi tạo singleton ngay lập tức (Eager singleton init)** — `container.eagerlyInitialize()` chạy
   để các dependency liên module có thể được phân giải khi các lifecycle hook
   được kích hoạt.

Sau khi `create` trả về, container đã được kết nối đầy đủ nhưng **chưa có
lifecycle hook nào được kích hoạt**. Trạng thái lúc này là `Created`.

## Bước 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

Những gì diễn ra, theo đúng thứ tự:

1. **Chuyển đổi trạng thái** — `Created → Starting`. Máy trạng thái vòng đời
   tiếp quản quyền điều khiển.
2. **Pha `onInit`** — mọi provider triển khai `OnInit` (hoặc
   có phương thức `@PostConstruct`) chạy theo **thứ tự phụ thuộc**.
3. **Pha `onStart`** — mọi provider triển khai `OnStart`
   chạy theo thứ tự phụ thuộc. Đây là nơi hầu hết các module mở
   các kết nối ra bên ngoài.
4. **Chuyển đổi trạng thái** — `Starting → Started`.

Sau khi `start` hoàn tất, mọi provider đều đã được gọi `onInit` và
`onStart`. Ứng dụng đã sẵn sàng **hoạt động (live)**.

> **Lưu ý về cài đặt.** Các pha ở trên là *cam kết* mà
> framework đảm bảo, không phải mô tả từng bước gọi 1:1 bên trong
> `_doStart`. Trên thực tế, Nexus container kích hoạt hầu hết các hook
> `onInit` / `@PostConstruct` của provider trong quá trình khởi tạo eager singleton
> chạy bên trong `Application.create` (và một lượt quét `container.initialize()`
> cuối cùng ở phần đuôi của `start`), trong khi các hook `onStart` của module
> chạy trong lúc `start`. Điều bạn có thể tin tưởng: `onInit` của một provider
> hoàn tất trước `onStart` của chính nó, và cả hai đều tuân theo
> thứ tự phụ thuộc. Đừng phụ thuộc vào thứ tự xen kẽ theo thời gian thực tuyệt đối
> giữa các pha của những provider không liên quan nhau.

Lỗi ở bất kỳ pha nào cũng sẽ hủy bỏ quá trình khởi động, rollback các module đã
chạy đến `onStart` (theo thứ tự ngược lại) thông qua `onStop` của chúng, giải phóng (dispose)
container, chuyển sang trạng thái `Failed`, và reject với lỗi
ban đầu.

## Bước 3 — đang chạy {#step-3--running}

Giữa `start` và `stop`, bản thân ứng dụng hầu như không làm gì cả.
Kernel ở trạng thái chờ và lắng nghe:

- Một lời gọi `stop()`.
- Một tín hiệu hệ điều hành đã liên kết (`SIGTERM`, `SIGINT`, `SIGHUP`).
- Một uncaught exception hoặc unhandled rejection (có thể cấu hình).

Khi một trong số này xảy ra, kernel chuyển sang trạng thái `Stopping` và
chạy bộ điều phối tắt ứng dụng (xem [Tắt ứng dụng](./shutdown.md)).

## Các biến thể hữu ích {#useful-variants}

### `createAndStartApp` — khi bạn muốn gộp cả hai lời gọi {#createandstartapp--when-you-want-both-calls-together}

```typescript
import { createAndStartApp } from '@omnitron-dev/titan';

const app = await createAndStartApp({
  name:    'my-app',
  version: '1.0.0',
  modules: [AppModule],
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

Hàm này gọi `createApp(...)`, đăng ký mọi module trong danh sách
thông qua `app.use()`, rồi await `app.start()`. Hãy dùng khi bạn không
cần đến trạng thái trung gian `Created`.

### `titan()` — điểm khởi đầu đơn giản nhất {#titan--the-simplest-entry-point}

Simple API trong `@omnitron-dev/titan/application` (được re-export làm
default export của package) gói gọn mọi thứ:

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or a bare config, which builds the module for you:
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

Các giá trị mặc định thông minh: log dạng đẹp (pretty) ở môi trường dev, JSON ở môi trường prod,
bật graceful shutdown, thiết lập sẵn scan paths. Dùng cho bản thử nghiệm (prototype) và các ứng dụng nhỏ;
với các stack production, hãy dùng `Application.create` một cách tường minh để
cấu hình được rõ ràng.

## Chẩn đoán quá trình bootstrap {#bootstrap-diagnostics}

Đặt `debug: true` hoặc `logging: { level: 'debug' }` để quan sát từng pha
trong log có cấu trúc. Hãy tìm các trường `phase` và `provider` để
truy vết thứ tự vòng đời.

## Các anti-pattern cần tránh {#anti-patterns}

- **Gọi `start` hai lần.** Sau lần khởi động thành công đầu tiên,
  lời gọi tiếp theo sẽ không làm gì (no-op), nhưng việc phụ thuộc vào tính lũy đẳng (idempotency) sẽ che giấu lỗi.
- **Ghi log bên trong constructor.** Constructor chạy trong quá trình container
  phân giải dependency, trước khi `LoggerModule` khởi động hoàn tất. Hãy dùng `onInit`
  hoặc `onStart` thay thế.
- **Mở kết nối trong constructor.** Constructor nên nhẹ và nhanh.
  Hãy mở các tài nguyên tốn kém trong `onStart`.
- **Bắt lỗi từ `start` rồi chạy tiếp.** Một lần `start` thất bại
  sẽ để ứng dụng ở trạng thái `Failed`. Hãy ném lại lỗi (re-throw) và để supervisor
  khởi động lại tiến trình.
