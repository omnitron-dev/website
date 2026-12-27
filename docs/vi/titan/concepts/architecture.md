---
sidebar_position: 2
id: "vi/titan/concepts/architecture"
slug: "/vi/docs/titan/concepts/architecture"
title: "Kiến trúc"
description: "Các hệ thống con, ranh giới giữa chúng và thành phần nào quản lý gì tại runtime."
locale: "vi"
canonicalId: "titan/concepts/architecture"
canonicalSha256: "bace854d1d59d58c"
---

# Kiến trúc {#architecture}

Titan là bộ điều phối trên chín hệ thống con chuyên biệt. Mỗi hệ thống con đảm nhiệm một trách nhiệm duy nhất, có một điểm vào (entry point) và một giao ước có định kiểu (typed contract) với các hệ thống con còn lại. Việc nắm rõ các ranh giới này giúp bạn suy luận và làm việc với framework dễ dàng hơn đáng kể.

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

Mỗi khối trong sơ đồ là một kiểu dữ liệu thực tế với giao diện công khai được tài liệu hóa. Không thành phần nào biết trực tiếp về thành phần khác ngoại trừ thông qua các giao ước được khai báo trong `src/types/`.

## Trách nhiệm của các hệ thống con {#subsystem-responsibilities}

### Khởi tạo (`Application.create`, `.start`, `.stop`) {#bootstrap-applicationcreate-start-stop}

Lớp khởi tạo (bootstrap) là điểm vào duy nhất. Nó chỉ thực hiện đúng ba việc sau:

1. Xây dựng **Container** (xem phần DI bên dưới).
2. Phân giải và khởi tạo **Module Registry** (xem phần Modules bên dưới).
3. Bàn giao quyền điều khiển cho máy trạng thái **Lifecycle**.

Sau khi quá trình khởi tạo hoàn tất, đối tượng `Application` đóng vai trò là một façade — nó nắm giữ tham chiếu đến các hệ thống con khác và phơi bày khả năng của chúng thông qua một bề mặt công khai gọn nhẹ (`use`, `resolve`, `on`, `emit`, `config`).

→ Tham khảo: [Khởi tạo ứng dụng](../application/bootstrap.md)

### Máy trạng thái vòng đời {#lifecycle-state-machine}

Điều khiển quá trình chuyển đổi giữa các trạng thái (`created → starting → started → stopping → stopped`) và kích hoạt các hook theo **thứ tự phụ thuộc** tại mỗi lần chuyển đổi. Thành phần này quản lý các timeout, quy tắc chạy song song và cơ chế đảm bảo thoát cứng (hard-exit).

Các trạng thái. Thuộc tính công khai `app.state` trả về enum **`ApplicationState`** — gồm sáu giá trị, biểu diễn trục trạng thái tổng quát mà kernel đi qua:

| `ApplicationState` | Ý nghĩa                                                                  |
| ------------------ | ------------------------------------------------------------------------ |
| `created`          | Container đã được xây dựng, chưa có hook nào được kích hoạt              |
| `starting`         | Chuỗi khởi động đang chạy (các hook `onStart` + khởi động các module)    |
| `started`          | Khởi động hoàn tất; các bề mặt dịch vụ đã sẵn sàng hoạt động             |
| `stopping`         | Chuỗi dừng đang chạy (theo thứ tự phụ thuộc đảo ngược)                   |
| `stopped`          | Dừng hoàn tất                                                            |
| `failed`           | Một pha đã ném ra lỗi; ứng dụng đang ở trạng thái lỗi không thể phục hồi |

Một enum riêng biệt và chi tiết hơn là **`LifecycleState`** (`created`, `initializing`, `initialized`, `starting`, `running`, `stopping`, `stopped`, `shuttingDown`, `error`) được cung cấp thông qua `getProcessMetrics().state` để phục vụ chẩn đoán. Đừng nhầm lẫn giữa hai loại này: `app.state` có kiểu `ApplicationState`.

→ Tham khảo: [Vòng đời ứng dụng](../application/lifecycle.md), [Tắt ứng dụng](../application/shutdown.md)

### Event Bus {#event-bus}

Phát tán các sự kiện của framework (`module:registered`, `config:changed`, `lifecycle:phase`, `shutdown:complete`, v.v.) tới những subscriber đã đăng ký qua `app.on(event, handler)`. Tên sự kiện lấy từ enum `ApplicationEvent`; xem [Sự kiện ứng dụng](../application/events.md) để biết danh sách đầy đủ cùng payload mà mỗi sự kiện mang theo.

→ Tham khảo: [Sự kiện ứng dụng](../application/events.md)

### Module Registry {#module-registry}

Nắm thông tin về mọi module được nạp vào ứng dụng. Tính toán đồ thị phụ thuộc giữa các module. Phát hiện import vòng (circular imports). Điều khiển quá trình khởi tạo theo đúng thứ tự.

Một module là một bộ mô tả (descriptor) tĩnh hoặc động:

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

→ Tham khảo: [Modules](../modules-system/defining-modules.md), [Dynamic Modules](../modules-system/dynamic-modules.md)

### Config Store {#config-store}

Một nguồn cấu hình có định kiểu, phân tầng và hỗ trợ nạp lại nóng (hot-reload). Nhiều nguồn cấu hình được gộp lại theo ngữ nghĩa deep-merge; nguồn sau cùng sẽ ghi đè theo từng khóa. Các trình xác thực (validator) được áp dụng cho từng nguồn hoặc trên phạm vi toàn cục.

→ Tham khảo: [Cấu hình](../configuration/overview.md)

### Health Aggregator {#health-aggregator}

Tổng hợp các kiểm tra tình trạng (health probe) từ các chỉ báo đã đăng ký (cơ sở dữ liệu, redis, dung lượng đĩa, tùy chỉnh). Trả về một `IHealthStatus` duy nhất (`healthy | degraded | unhealthy`) kèm chi tiết của từng chỉ báo. Được sử dụng bởi `/healthz`, bộ cân bằng tải và bộ điều phối Omnitron.

→ Tham khảo: [Kiểm tra sức khỏe hệ thống](../application/health.md)

### Shutdown Coordinator {#shutdown-coordinator}

Tắt ứng dụng tuần tự theo từng pha (phased graceful shutdown). Các tác vụ khai báo mức độ ưu tiên, timeout và cờ `critical`; mức độ ưu tiên được phân vào một trong ba pha (`pre-stop → stop-runtime → dispose`). Bộ điều phối chạy từng pha cho đến khi hoàn tất (hoặc hết timeout), rồi chuyển sang pha tiếp theo. Sau pha cuối cùng sẽ thực hiện thoát cứng.

→ Tham khảo: [Tắt ứng dụng](../application/shutdown.md)

### Process Host {#process-host}

Gắn kết với các tín hiệu hệ điều hành (`SIGTERM`, `SIGINT`, `SIGHUP`), thiết lập các trình xử lý uncaught exception / unhandled rejection và cung cấp các chỉ số runtime (`uptime`, `memoryUsage`, `cpuUsage`, `pid`). Tắt tính năng này bằng `disableGracefulShutdown: true` nếu bạn nhúng Titan vào một tiến trình lớn hơn.

### Service Exposer {#service-exposer}

Cầu nối giữa DI container và Netron. Khi một provider được đánh dấu `@Service` được phân giải, Service Exposer sẽ đăng ký nó với `LocalPeer` của Netron đang chạy để các phương thức `@Public` của nó có thể được gọi từ xa qua mạng.

→ Tham khảo: [Netron Services](../netron/services.md)

## Hai lớp RPC {#the-two-rpc-layers}

Netron có hai lớp middleware rất dễ bị nhầm lẫn:

- **DI middleware** — bọc quanh quá trình **phân giải container**. Chạy tại thời điểm khởi tạo đối tượng. Dùng cho các tác vụ cắt ngang trên đồ thị đối tượng (ghi log quá trình khởi tạo, thử lại khi khởi tạo thất bại, lưu cache các instance đã phân giải).
- **RPC middleware** — bọc quanh **các lời gọi Netron**. Chạy trên mỗi lời gọi. Dùng cho các tác vụ cắt ngang trên đường truyền (xác thực, giới hạn tốc độ, truy vết, tinh chỉnh tuần tự hóa).

Hai lớp này độc lập với nhau. Một ứng dụng thông thường có thể không dùng lớp nào, dùng một trong hai hoặc dùng cả hai tùy vào nhu cầu.

→ Tham khảo: [DI Middleware](../di/middleware.md), [RPC Middleware](../netron/middleware.md)

## Thành phần nào nằm ở đâu {#what-lives-where}

| Thành phần / Mối quan tâm                 | Đường dẫn con (Subpath)                        |
| ----------------------------------------- | ---------------------------------------------- |
| Ứng dụng + vòng đời                       | `@omnitron-dev/titan/application`              |
| Các interface vòng đời                    | `@omnitron-dev/titan/lifecycle`                |
| DI container (Nexus)                      | `@omnitron-dev/titan/nexus`                    |
| Decorators                                | `@omnitron-dev/titan/decorators`               |
| Xác thực dữ liệu (Validation)             | `@omnitron-dev/titan/validation`               |
| Xử lý lỗi (Errors)                        | `@omnitron-dev/titan/errors`                   |
| Netron RPC                                | `@omnitron-dev/titan/netron`                   |
| Transport (đường dẫn con thuộc netron)    | `…/netron/transport/{http,websocket,tcp,unix}` |
| Xác thực (đường dẫn con thuộc netron)     | `…/netron/auth`                                |
| Đa backend (Multi-backend)                | `…/netron/multi-backend`                       |
| Module cấu hình                           | `@omnitron-dev/titan/module/config`            |
| Module ghi log                            | `@omnitron-dev/titan/module/logger`            |
| Truy vết (Tracing)                        | `@omnitron-dev/titan/tracing`                  |
| Các tiện ích phục hồi (Resilience helpers)| `@omnitron-dev/titan/utils`                    |

Các đường dẫn con (subpath) này đều ổn định. Điểm gốc (không có subpath) cố ý chỉ re-export một bề mặt nhỏ — bao gồm các DI decorator, `Application`, `startApp`/`createApp`, các token — và **không** export phần còn lại. `@Public`, `@Validate`, `@Timeout`, `@RateLimit` và `@Cache` nằm trong số mười tám decorator chỉ có từ `@omnitron-dev/titan/decorators`; `OnStart`/`OnStop` đến từ `@omnitron-dev/titan/application`. Hãy ưu tiên import từ subpath trước: đó là nơi thực sự chứa biểu tượng (symbol) và giúp giữ kích thước bundle gọn nhẹ hơn.

## Ranh giới giữa các hệ thống con {#boundaries-between-subsystems}

Các ranh giới này không chỉ nằm trên sơ đồ kiến trúc — chúng là những quy tắc cụ thể mà framework thực thi:

- **Kernel của Application không bao giờ sở hữu trạng thái nghiệp vụ.** Nó chỉ quản lý metadata về các module, provider và vòng đời. Trạng thái nghiệp vụ nằm trong các service của bạn, do container quản lý.
- **Container không bao giờ biết đến Netron.** Các service được đánh dấu `@Service` cũng được đăng ký với Netron, nhưng container vẫn coi chúng như những provider thông thường.
- **Netron không bao giờ biết đến logic nghiệp vụ của bạn.** Nó chỉ điều phối lời gọi đến các phương thức. Các phương thức được viết bằng TypeScript thuần túy; chúng không hề biết mình đang được gọi qua mạng.
- **Các module không bao giờ gọi trực tiếp lẫn nhau.** Các module import và export *provider*. Provider mới là thứ được inject. Một instance của module chỉ là một bộ mô tả thụ động, không phải một đối tượng có thể định địa chỉ để gọi.

Chính những ranh giới này giúp Titan dễ dàng viết kiểm thử sạch sẽ: bạn có thể thay thế riêng lẻ bất kỳ hệ thống con nào. Bạn có thể mock container. Bạn có thể khởi động mà không cần Netron. Bạn có thể gắn một transport giả lập cho các bài kiểm thử end-to-end mà không cần đến socket.
