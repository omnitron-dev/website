---
sidebar_position: 1
id: "vi/titan/application/bootstrap"
slug: "/vi/docs/titan/application/bootstrap"
title: "Khởi động (Bootstrap)"
description: "Cách Application.create + start thực sự hoạt động."
locale: "vi"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "889eca110e40f07d"
---

# Khởi động (Bootstrap) {#bootstrap}

Bootstrap là cầu nối giữa "Tôi có một class" và "Tôi có một
dịch vụ đang chạy". Quá trình gồm ba bước theo đúng thứ tự sau.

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

> **`createApp` không phải là `Application.create`.** Cả package root và
> `@omnitron-dev/titan/application` đều export cùng một wrapper đồng bộ mỏng `createApp`
> bọc quanh constructor (`new Application(options)`). Nó **không**
> đăng ký main module, các core module, hay chạy auto-discovery — những việc đó diễn ra
> bên trong factory bất đồng bộ `Application.create` (hoặc được thực hiện lười trong quá trình `start()`).
> Hãy dùng `Application.create({ modules: [...] })` khi bạn muốn toàn bộ hệ thống được kết nối
> ngay từ đầu.

Những gì diễn ra bên trong `create`:

1. **Khởi tạo instance `Application`** — `new Application(options)` tạo
   instance cùng với container, máy trạng thái vòng đời (lifecycle state machine), module
   registry và bộ điều phối tắt ứng dụng (shutdown coordinator).
2. **Đăng ký main module** — nếu bạn truyền một module class làm
   tham số đầu tiên, nó sẽ được đăng ký.
3. **Các core module** — trừ khi đặt `disableCoreModules: true`,
   `ConfigModule` và `LoggerModule` sẽ được đăng ký.
4. **Auto-discovery** — nếu `autoDiscovery: true` hoặc `scanPaths` được
   thiết lập, các module sẽ được tự động phát hiện từ hệ thống tệp (mặc định tắt).
5. **Các module bổ sung** — mọi thành phần trong `options.modules` được
   đăng ký tiếp theo; mọi thành phần trong `options.imports` được import theo
   token.
6. **Provider ở cấp root** — nếu `options.providers` được thiết lập, một
   root module tổng hợp sẽ bọc chúng lại và đăng ký từng provider vào
   container.
7. **Khởi tạo singleton sớm (eager singleton init)** — `container.eagerlyInitialize()` chạy
   để các dependency liên module có thể được resolve khi các lifecycle hook
   được kích hoạt.

Sau khi `create` trả về, container đã được kết nối đầy đủ nhưng **chưa có
lifecycle hook nào được kích hoạt**. Trạng thái hiện tại là `Created`.

## Bước 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

Những gì diễn ra theo thứ tự:

1. **Chuyển đổi trạng thái** — `Created → Starting`. Máy trạng thái vòng đời
   tiếp quản quá trình.
2. **Pha `onInit` (các provider)** — mọi provider triển khai `OnInit`
   (hoặc có phương thức `@PostConstruct`) đều chạy theo **thứ tự dependency**.
3. **Pha `onStart` (các module & app hook)** — mọi class `@Module` đã đăng ký
   triển khai `onStart(app)` chạy theo thứ tự dependency của module, tiếp theo là
   các callback `app.onStart()`. (Nexus DI **không** gọi `onStart()` trên
   từng provider `@Injectable()` / `@Service()` riêng lẻ — xem
   [Vòng đời (Lifecycle)](./lifecycle.md).)
4. **Chuyển đổi trạng thái** — `Starting → Started`.

Sau khi `start` hoàn tất, các provider đã chạy `onInit` và các module đã chạy
`onStart`. Ứng dụng lúc này **đang hoạt động (live)**.

> **Lưu ý về cài đặt (Implementation note).** Các pha trên là *cam kết (contract)* mà
> framework đảm bảo, không phải thứ tự gọi 1:1 theo nghĩa đen bên trong
> `_doStart`. Trên thực tế, Nexus container kích hoạt hầu hết các hook `onInit` / `@PostConstruct`
> của provider trong quá trình khởi tạo singleton sớm (eager singleton initialisation)
> chạy bên trong `Application.create` (và một lượt quét `container.initialize()` cuối cùng
> ở cuối `start`), trong khi các hook `onStart` của module chạy trong `start`. Điều bạn có thể
> tin cậy là: `onInit` của một provider luôn hoàn tất trước `onStart` của chính nó, và cả hai đều tuân theo
> thứ tự dependency. Đừng phụ thuộc vào sự xen kẽ theo thời gian thực tuyệt đối
> giữa các pha của những provider không liên quan đến nhau.

Nếu xảy ra lỗi ở bất kỳ pha nào, quá trình khởi động sẽ bị hủy, rollback các module đã
chạy đến `onStart` (theo thứ tự ngược lại) thông qua `onStop` của chúng, giải phóng (dispose)
container, chuyển sang trạng thái `Failed` và reject với lỗi gốc.

## Bước 3 — đang chạy {#step-3--running}

Giữa `start` và `stop`, bản thân ứng dụng hầu như không tự làm gì.
Kernel sẽ chờ và lắng nghe:

- Lời gọi `stop()`.
- Một tín hiệu hệ điều hành đã liên kết (`SIGTERM`, `SIGINT`, `SIGHUP`).
- Một uncaught exception hoặc unhandled rejection (có thể cấu hình).

Khi một trong các sự kiện này xảy ra, kernel chuyển sang trạng thái `Stopping` và
chạy bộ điều phối tắt ứng dụng (xem [Tắt ứng dụng (Shutdown)](./shutdown.md)).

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
thông qua `app.use()`, sau đó await `app.start()`. Hãy sử dụng khi bạn không
cần trạng thái trung gian `Created`.

### `titan()` — điểm vào đơn giản nhất {#titan--the-simplest-entry-point}

Simple API trong `@omnitron-dev/titan/application` (default export của
`@omnitron-dev/titan/application`; package root `@omnitron-dev/titan` không có
default export) bọc toàn bộ quy trình:

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or a bare config, which builds the module for you:
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

Các mặc định thông minh: pretty logging trong dev, JSON trong prod, bật graceful
shutdown, thiết lập sẵn scan paths. Dùng cho các prototype và ứng dụng nhỏ;
đối với các production stack, hãy dùng `Application.create` một cách tường minh để phần
cấu hình được rõ ràng.

## Chẩn đoán quá trình bootstrap {#bootstrap-diagnostics}

Đặt `debug: true` hoặc `logging: { level: 'debug' }` để xem từng pha
trong structured log. Hãy tìm các trường `phase` và `provider` để
truy vết thứ tự vòng đời.

## Các anti-pattern {#anti-patterns}

- **Gọi `start` hai lần.** Đây là thao tác không tác dụng (no-op) sau lần
  khởi động thành công đầu tiên, nhưng việc dựa dẫm vào tính lũy đẳng (idempotency) sẽ che giấu lỗi.
- **Ghi log từ constructor.** Constructor chạy trong quá trình resolve
  container, trước khi `LoggerModule` khởi động hoàn toàn. Hãy dùng `onInit`
  hoặc `onStart` để thay thế.
- **Mở kết nối trong constructor.** Constructor nên
  nhẹ và nhanh. Hãy mở các tài nguyên tốn kém trong `onStart`.
- **Bắt lỗi `start` rồi tiếp tục chạy.** Một lần `start` thất bại sẽ
  để ứng dụng ở trạng thái `Failed`. Hãy ném lại lỗi (re-throw) và để supervisor
  khởi động lại tiến trình.
