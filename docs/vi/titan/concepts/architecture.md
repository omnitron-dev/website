---
sidebar_position: 2
id: "vi/titan/concepts/architecture"
slug: "/vi/docs/titan/concepts/architecture"
title: "Kiến trúc"
description: "Các hệ thống con, ranh giới và quyền sở hữu của từng thành phần tại runtime."
locale: "vi"
canonicalId: "titan/concepts/architecture"
canonicalSha256: "69e1df91671c893a"
---

# Kiến trúc {#architecture}

Titan là một bộ điều phối (orchestrator) trên chín hệ thống con chuyên biệt. Mỗi hệ thống con đảm nhận một trách nhiệm duy nhất, có một điểm vào duy nhất và giao tiếp với các phần còn lại thông qua hợp đồng kiểu tĩnh (typed contract). Việc nắm rõ các ranh giới này giúp việc suy luận và làm việc với framework trở nên dễ dàng hơn đáng kể.

## Chín hệ thống con {#the-nine-subsystems}

```mermaid
flowchart TB
  Client[Client / CLI / Console]

  subgraph App["Application Kernel"]
    direction TB
    Bootstrap["Bootstrap<br/>(create + start)"]
    Lifecycle["Lifecycle State Machine"]
    EventBus["Event Bus"]
    ModuleRegistry["Module Registry"]
    ConfigStore["Config Store"]
    HealthAggregator["Health Aggregator"]
    ShutdownCoord["Shutdown Coordinator"]
    ProcessHost["Process Host<br/>(signals, exit)"]
    ServiceExposer["Service Exposer<br/>(Netron binding)"]
  end

  subgraph DI["Nexus DI Container"]
    Providers[Providers]
    Scopes[Scopes]
    Middleware[DI Middleware]
  end

  subgraph Netron["Netron RPC"]
    Services["@Service classes"]
    Transports[Transports]
    NetMiddleware[RPC Middleware]
  end

  Client --> Transports
  Bootstrap --> ModuleRegistry --> DI
  Lifecycle --> ModuleRegistry
  ServiceExposer --> Netron
  DI --> Services
  Transports --> NetMiddleware --> Services
```

Mỗi khối trong sơ đồ là một kiểu thực tế với giao diện công khai (public interface) đã được tài liệu hóa. Không khối nào biết về sự tồn tại của nhau ngoại trừ thông qua các hợp đồng được khai báo trong `src/types/`.

## Trách nhiệm của từng hệ thống con {#subsystem-responsibilities}

### Lớp khởi tạo (`Application.create`, `.start`, `.stop`) {#bootstrap-applicationcreate-start-stop}

Lớp khởi tạo là điểm vào duy nhất. Nó chỉ thực hiện ba việc và không làm gì khác:

1. Xây dựng **Container** (xem phần DI bên dưới).
2. Phân giải và khởi tạo **Module Registry** (xem phần Modules bên dưới).
3. Chuyển giao quyền điều khiển cho máy trạng thái **Lifecycle**.

Sau khi quá trình khởi tạo hoàn tất, đối tượng `Application` đóng vai trò là một façade — nó giữ tham chiếu đến các hệ thống con khác và phơi bày năng lực của chúng qua một bề mặt API công khai gọn nhẹ (`use`, `resolve`, `on`, `emit`, `config`).

→ Tham khảo: [Khởi tạo ứng dụng](../application/bootstrap.md)

### Máy trạng thái vòng đời {#lifecycle-state-machine}

Điều khiển các bước chuyển đổi giữa các trạng thái (`created → starting → started → stopping → stopped`) và kích hoạt các hook theo **thứ tự phụ thuộc** tại mỗi lần chuyển trạng thái. Thành phần này quản lý timeout, các quy tắc chạy song song và cơ chế đảm bảo thoát cứng (hard-exit).

Các trạng thái. Thuộc tính công khai `app.state` trả về enum **`ApplicationState`** — gồm sáu giá trị, biểu thị trục trạng thái tổng quát mà kernel chuyển qua:

| `ApplicationState` | Ý nghĩa                                                                 |
| ------------------ | ----------------------------------------------------------------------- |
| `created`          | Container đã được dựng, chưa có hook nào được kích hoạt                 |
| `starting`         | Chuỗi khởi động đang chạy (các hook `onStart` + khởi động các module)   |
| `started`          | Khởi động hoàn tất; các giao diện dịch vụ đã sẵn sàng hoạt động         |
| `stopping`         | Chuỗi dừng đang chạy (theo thứ tự phụ thuộc ngược lại)                  |
| `stopped`          | Quá trình dừng đã hoàn tất                                              |
| `failed`           | Một pha đã ném ra lỗi; ứng dụng đang ở trạng thái lỗi (poisoned state)  |

Một enum khác chi tiết hơn là **`LifecycleState`** (`created`, `initializing`, `initialized`, `starting`, `running`, `stopping`, `stopped`, `shuttingDown`, `error`) được cung cấp thông qua `getProcessMetrics().state` để phục vụ chẩn đoán. Đừng nhầm lẫn giữa hai enum này: `app.state` là `ApplicationState`.

→ Tham khảo: [Vòng đời (Lifecycle)](../application/lifecycle.md), [Tắt ứng dụng (Shutdown)](../application/shutdown.md)

### Bộ truyền sự kiện (Event Bus) {#event-bus}

Phát tán các sự kiện của framework (`module:registered`, `config:changed`, `lifecycle:phase`, `shutdown:complete`, v.v.) tới các trình lắng nghe đã đăng ký qua `app.on(event, handler)`. Tên sự kiện lấy từ enum `ApplicationEvent`; hãy xem [Sự kiện ứng dụng](../application/events.md) để biết danh sách đầy đủ và payload tương ứng của từng sự kiện.

→ Tham khảo: [Sự kiện ứng dụng](../application/events.md)

### Bộ đăng ký Module (Module Registry) {#module-registry}

Nắm thông tin về mọi module được nạp vào ứng dụng. Tính toán đồ thị phụ thuộc giữa các module. Phát hiện import vòng (circular imports). Điều khiển việc khởi tạo theo đúng thứ tự.

Một module là một bộ mô tả tĩnh hoặc động:

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

→ Tham khảo: [Định nghĩa Modules](../modules-system/defining-modules.md), [Module động (Dynamic Modules)](../modules-system/dynamic-modules.md)

### Kho cấu hình (Config Store) {#config-store}

Một nguồn cấu hình định kiểu tĩnh, phân lớp và hỗ trợ hot-reload. Nhiều nguồn cấu hình được gộp lại theo ngữ nghĩa deep-merge; nguồn sau cùng sẽ ghi đè theo từng khóa. Các trình xác thực (validator) được áp dụng cho từng nguồn hoặc trên phạm vi toàn cục.

→ Tham khảo: [Cấu hình](../configuration/overview.md)

### Bộ tổng hợp sức khỏe (Health Aggregator) {#health-aggregator}

Tổng hợp các đầu dò kiểm tra sức khỏe từ những chỉ báo đã đăng ký (cơ sở dữ liệu, redis, dung lượng đĩa, tùy chỉnh). Cung cấp một `IHealthStatus` duy nhất (`healthy | degraded | unhealthy`) kèm chi tiết cho từng chỉ báo. Được sử dụng bởi `/healthz`, bộ cân bằng tải (load balancer) và bộ điều phối Omnitron.

→ Tham khảo: [Kiểm tra sức khỏe (Health)](../application/health.md)

### Bộ điều phối tắt ứng dụng (Shutdown Coordinator) {#shutdown-coordinator}

Tắt ứng dụng an toàn theo từng pha. Các tác vụ khai báo mức độ ưu tiên, timeout và cờ `critical`; mức độ ưu tiên được phân nhóm vào một trong ba pha (`pre-stop → stop-runtime → dispose`). Nếu bất kỳ thời hạn (deadline) nào của pha hoặc tác vụ hết hạn, `LifecycleController` sẽ hủy quá trình tắt ngay lập tức với lỗi `LifecycleTimeoutError` thay vì tiếp tục sang các pha sau, trong khi bộ giám sát toàn cục (global watchdog) đảm bảo thực thi thoát cứng.

→ Tham khảo: [Tắt ứng dụng (Shutdown)](../application/shutdown.md)

### Trình quản lý tiến trình (Process Host) {#process-host}

Gắn kết các tín hiệu hệ điều hành (`SIGTERM`, `SIGINT`, `SIGHUP`), thiết lập các trình xử lý ngoại lệ chưa bắt (uncaught exception) / promise bị từ chối chưa xử lý (unhandled rejection), và cung cấp các chỉ số runtime (`uptime`, `memoryUsage`, `cpuUsage`, `pid`). Tắt việc gắn kết tín hiệu hệ điều hành và xử lý lỗi nghiêm trọng bằng tùy chọn `processHandlers: false` nếu bạn nhúng Titan vào một tiến trình lớn hơn hoặc môi trường kiểm thử (`disableGracefulShutdown: true` là tùy chọn tách biệt và chỉ bỏ qua việc tạo sẵn các tác vụ tắt mặc định).

### Bộ xuất bản dịch vụ (Service Exposer) {#service-exposer}

Cầu nối giữa DI container và Netron. Khi một provider được đánh dấu `@Service` được phân giải, Service Exposer sẽ đăng ký nó với `LocalPeer` của Netron đang chạy để các phương thức `@Public` của nó có thể được gọi qua mạng.

→ Tham khảo: [Dịch vụ Netron](../netron/services.md)

## Hai tầng RPC {#the-two-rpc-layers}

Netron có hai tầng middleware rất dễ bị nhầm lẫn:

- **DI middleware** — bọc quanh quá trình **phân giải container**. Chạy tại thời điểm khởi tạo đối tượng. Dùng cho các mối quan tâm xuyên suốt (cross-cutting concerns) trên đồ thị đối tượng (ghi log quá trình khởi tạo, thử lại khi khởi tạo thất bại, cache các thực thể đã phân giải).
- **RPC middleware** — bọc quanh các **lời gọi Netron**. Chạy trên mỗi lời gọi. Dùng cho các mối quan tâm xuyên suốt ở tầng truyền tải (xác thực, giới hạn tốc độ, truy vết, tinh chỉnh tuần tự hóa).

Hai tầng này hoàn toàn độc lập. Một ứng dụng thông thường có thể không dùng tầng nào, dùng một tầng hoặc cả hai tùy vào nhu cầu.

→ Tham khảo: [Middleware cho DI](../di/middleware.md), [Middleware cho RPC](../netron/middleware.md)

## Vị trí các thành phần {#what-lives-where}

| Chức năng / Thành phần | Đường dẫn con (Subpath) |
| --- | --- |
| Application + các lifecycle hook (`OnInit`, `OnStart`, `OnStop`, `OnDestroy`) | `@omnitron-dev/titan/application` |
| Tắt ứng dụng theo pha & kiểm soát công việc đã chuẩn bị (`LifecycleController`, `LifecycleTimeoutError`, `bucketOf`, `PreparedWork`) | `@omnitron-dev/titan/lifecycle` |
| Các interface lõi dùng chung (`ILifecycle`, `IApplication`, `IApplicationOptions`) | `@omnitron-dev/titan/types` |
| DI container (Nexus) | `@omnitron-dev/titan/nexus` |
| Các decorator | `@omnitron-dev/titan/decorators` |
| Xác thực dữ liệu (Validation) | `@omnitron-dev/titan/validation` |
| Lỗi (Errors) | `@omnitron-dev/titan/errors` |
| Netron RPC | `@omnitron-dev/titan/netron` |
| Các transport (đường dẫn con dưới netron) | `…/netron/transport/{http,websocket,tcp,unix}` |
| Xác thực / Auth (đường dẫn con dưới netron) | `…/netron/auth` |
| Đa backend (Multi-backend) | `…/netron/multi-backend` |
| Module cấu hình (Config) | `@omnitron-dev/titan/module/config` |
| Module ghi log (Logger) | `@omnitron-dev/titan/module/logger` |
| Module RLS & các guard | `@omnitron-dev/titan/module/rls` |
| Chẩn đoán (Diagnostics) | `@omnitron-dev/titan/diagnostics` |
| Truy vết (Tracing) | `@omnitron-dev/titan/tracing` |
| Khả năng phục hồi & các tiện ích runtime | `@omnitron-dev/titan/utils` |

Các đường dẫn con (subpath) này là ổn định. Điểm nhập gốc (không có subpath) cố ý chỉ xuất lại một bề mặt API nhỏ — gồm các DI decorator, `Application`, `startApp`/`createApp`, các token — và **không** xuất phần còn lại. `@Public`, `@Validate`, `@Timeout`, `@RateLimit` và `@Cache` nằm trong số mười tám decorator chỉ khả dụng từ `@omnitron-dev/titan/decorators`; `OnStart`/`OnStop` đến từ `@omnitron-dev/titan/application`. Hãy ưu tiên import từ subpath trước: đó là nơi symbol thực sự cư trú và giúp giữ kích thước bundle gọn nhẹ hơn.

## Ranh giới giữa các hệ thống con {#boundaries-between-subsystems}

Các ranh giới này không chỉ nằm trên sơ đồ kiến trúc — chúng là những quy tắc cụ thể được framework thực thi nghiêm ngặt:

- **Kernel của Application không bao giờ sở hữu trạng thái nghiệp vụ.** Nó chỉ sở hữu metadata về các module, provider và vòng đời. Trạng thái nghiệp vụ nằm trong các service của bạn, do container sở hữu.
- **Container không bao giờ biết về Netron.** Các service được đánh dấu `@Service` cũng được đăng ký với Netron, nhưng container vẫn đối xử với chúng như những provider thông thường.
- **Netron không bao giờ biết về logic nghiệp vụ của bạn.** Nó chỉ điều phối lời gọi đến các phương thức. Các phương thức được viết bằng TypeScript thuần túy; chúng không hề biết mình đang được gọi qua mạng.
- **Các module không bao giờ gọi trực tiếp lẫn nhau.** Module import và export các *provider*. Chính provider mới là thứ được inject. Một thực thể module chỉ là một bộ mô tả thụ động, không phải một đối tượng có thể trỏ địa chỉ để gọi trực tiếp.

Chính những ranh giới này giúp Titan dễ dàng kiểm thử một cách sạch sẽ: bạn có thể thay thế cô lập bất kỳ hệ thống con nào. Bạn có thể mock container. Bạn có thể khởi động mà không cần Netron. Bạn có thể gắn một transport giả cho các bài kiểm thử end-to-end mà không cần mở socket.
