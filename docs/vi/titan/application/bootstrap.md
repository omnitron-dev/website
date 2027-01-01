---
sidebar_position: 1
id: "vi/titan/application/bootstrap"
slug: "/vi/docs/titan/application/bootstrap"
title: "Khởi động (Bootstrap)"
description: "Cách Application.create + start thực sự vận hành."
locale: "vi"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "03a8dc7481c1acf4"
---

# Khởi động (Bootstrap) {#bootstrap}

Bootstrap (khởi động) là cầu nối giữa "tôi có một class" và "tôi có một
service đang chạy". Gồm ba bước, theo đúng thứ tự sau.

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

Các hàm hỗ trợ liên quan:

```typescript
import { createApp, createAndStartApp } from '@omnitron-dev/titan';

createApp           // sync new Application(options) — constructor only;
                    // core/extra modules register lazily on start()
createAndStartApp   // create + start in one call (see Step 2)
```

> **`createApp` không phải là `Application.create`.** Cả root của package lẫn
> `@omnitron-dev/titan/application` đều export cùng một wrapper đồng bộ mỏng
> `createApp` bọc bên ngoài constructor (`new Application(options)`). Nó **không**
> đăng ký main module, các core module, hay chạy auto-discovery — những việc đó
> diễn ra bên trong factory bất đồng bộ `Application.create` (hoặc được thực hiện lười
> trong quá trình `start()`). Hãy dùng `Application.create({ modules: [...] })` khi bạn muốn
> toàn bộ việc kết nối được thiết lập ngay từ đầu.

Những gì diễn ra bên trong `create`:

1. **Khởi tạo instance Application** — `new Application(options)` xây dựng
   instance cùng với container, state machine vòng đời, module
   registry và shutdown coordinator của nó.
2. **Đăng ký main module** — nếu bạn truyền một module class làm
   tham số đầu tiên, nó sẽ được đăng ký.
3. **Các core service** — trừ khi đặt `disableCoreModules: true`,
   `ConfigModule`, `LoggerModule`, **và** một instance singleton `Netron`
   (`NETRON_TOKEN`, được cấu hình từ `config.netron`) sẽ được đăng ký.
4. **Auto-discovery** — nếu `autoDiscovery: true` hoặc `scanPaths` được
   thiết lập, các module sẽ được tự động tìm kiếm từ filesystem (mặc định tắt).
5. **Các module bổ sung** — mọi thứ trong `options.modules` sẽ được
   đăng ký tiếp theo; mọi thứ trong `options.imports` sẽ được import theo
   token.
6. **Các provider ở cấp root** — nếu `options.providers` được thiết lập, mỗi
   tuple `[token, providerDef]` sẽ được đăng ký trực tiếp vào container
   (không có `{ override: true }`, vì vậy nếu trùng với một module token đã tồn tại
   sẽ ném ra `DuplicateRegistrationError`).
7. **Khởi tạo eager singleton** — `container.eagerlyInitialize()` chạy
   và resolve các eager singleton (chạy các hook `@PostConstruct` / `onInit()`
   của chúng ngay tại đây — nếu `onInit()` của một eager provider ném lỗi,
   chính `Application.create()` sẽ bị reject trước khi kịp gọi tới `app.start()`).

Sau khi `create` trả về, container đã được kết nối xong và các eager provider
đã được khởi tạo, trong khi các hook `onStart` của module vẫn chưa chạy. Trạng thái
lúc này là `Created`.

## Bước 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

Những gì diễn ra, theo đúng thứ tự:

1. **Chuyển đổi trạng thái** — `Created → Starting`. State machine
   vòng đời tiếp quản quá trình.
2. **Pha `onInit` (các provider)** — mọi provider cài đặt `OnInit`
   (hoặc có phương thức `@PostConstruct`) đều chạy theo **thứ tự phụ thuộc**.
3. **Pha `onStart` (các module & hook của app)** — mọi class `@Module` đã đăng ký
   cài đặt `onStart(app)` chạy theo thứ tự phụ thuộc của module, tiếp theo là
   các callback `app.onStart()`. (Nexus DI **không** gọi `onStart()` trên
   từng provider `@Injectable()` / `@Service()` riêng lẻ — xem
   [Vòng đời](./lifecycle.md).)
4. **Chuyển đổi trạng thái** — `Starting → Started`.

Sau khi `start` resolve, các provider đã chạy xong `onInit` và các module đã chạy xong
`onStart`. Ứng dụng lúc này đã **sẵn sàng hoạt động**.

> **Lưu ý cài đặt.** Các pha trên là *cam kết (contract)* mà
> framework đảm bảo, chứ không phải ánh xạ 1:1 theo từng dòng thứ tự lời gọi bên trong
> `_doStart`. Trên thực tế, Nexus container kích hoạt phần lớn các hook
> `onInit` / `@PostConstruct` của provider trong quá trình khởi tạo eager
> singleton diễn ra bên trong `Application.create` (và một lượt quét
> `container.initialize()` cuối cùng ở phần đuôi của `start`), trong khi các hook
> `onStart` của module chạy trong `start`. Điều bạn có thể tin cậy là:
> `onInit` của một provider luôn hoàn tất trước `onStart` của chính nó, và cả hai đều tuân thủ
> thứ tự phụ thuộc. Đừng phụ thuộc vào sự xen kẽ thời gian thực tuyệt đối
> giữa các pha của những provider không liên quan đến nhau.

Nếu có lỗi xảy ra ở bất kỳ pha nào, quá trình khởi động sẽ bị hủy, rollback các module đã
đạt tới `onStart` (theo thứ tự ngược lại) thông qua `onStop` của chúng, hủy
container, chuyển sang trạng thái `Failed` và reject với lỗi gốc.

## Bước 3 — Đang chạy {#step-3--running}

Giữa `start` và `stop`, bản thân ứng dụng hầu như không làm gì
cả. Kernel chỉ chờ và lắng nghe:

- Một lời gọi `stop()`.
- Một tín hiệu OS được gắn kết (`SIGTERM`, `SIGINT`, `SIGHUP`).
- Một uncaught exception hoặc unhandled rejection (có thể cấu hình).

Khi một trong các sự kiện này xảy ra, kernel chuyển sang trạng thái `Stopping` và
chạy shutdown coordinator (xem [Tắt ứng dụng](./shutdown.md)).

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

Chữ ký hàm (từ mã nguồn thực tế):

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

Simple API trong `@omnitron-dev/titan/application` (export mặc định của
`@omnitron-dev/titan/application`; root của package `@omnitron-dev/titan` không
có export mặc định) bọc gọn mọi thứ:

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or a bare config, which builds the module for you:
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

Các giá trị mặc định thông minh: log đẹp mắt ở môi trường dev, JSON ở prod,
bật graceful shutdown, thiết lập sẵn scan paths. Dùng cho các prototype và ứng dụng nhỏ;
với các stack production, hãy dùng `Application.create` một cách tường minh để
cấu hình luôn rõ ràng.

## Chẩn đoán quá trình khởi động {#bootstrap-diagnostics}

Đặt `debug: true` hoặc `logging: { level: 'debug' }` để xem từng pha
trong log có cấu trúc. Hãy tìm các trường `phase` và `provider` để
theo dõi thứ tự vòng đời.

## Các anti-pattern cần tránh {#anti-patterns}

- **Gọi `start` hai lần.** Một khi `app.state === 'started'`, lời gọi
  `app.start()` thứ hai sẽ ném lỗi `Conflict` (`409` —
  `'Application is already started or starting'`); chỉ các lời gọi đồng thời trong khi
  ứng dụng vẫn đang ở trạng thái `Starting` mới được gộp vào start promise đang chạy.
- **Ghi log bên trong constructor.** Constructor chạy trong quá trình resolve
  container, trước khi `LoggerModule` khởi động hoàn tất. Hãy dùng `onInit`
  hoặc `onStart` để thay thế.
- **Mở kết nối trong constructor.** Constructor cần phải nhẹ
  và nhanh. Hãy mở các tài nguyên tốn kém trong `onStart`.
- **Bắt lỗi `start` rồi tiếp tục chạy.** Một lần `start` thất bại
  sẽ để lại ứng dụng ở trạng thái `Failed`. Hãy ném lại lỗi và để supervisor
  khởi động lại tiến trình.
