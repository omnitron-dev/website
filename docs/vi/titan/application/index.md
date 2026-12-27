---
sidebar_position: 1
id: "vi/titan/application/index"
slug: "/vi/docs/titan/application"
title: "Ứng dụng"
description: "Nhân ứng dụng Titan — những thành phần nó sở hữu, cung cấp và cách sử dụng."
locale: "vi"
canonicalId: "titan/application/index"
canonicalSha256: "a12eb4fe4d0be7f3"
---

# Ứng dụng {#application}

Đối tượng `Application` là nhân runtime (runtime kernel). Nó sở hữu container,
vòng đời (lifecycle), module registry và event bus. Mỗi tiến trình Titan
có duy nhất một đối tượng như vậy.

## Bề mặt API công khai {#public-surface}

```typescript
import {
  Application,
  createApp,
  createAndStartApp,
  startApp,
  ApplicationToken,
  type IApplication,
  type IApplicationOptions,
} from '@omnitron-dev/titan';
```

| Ký hiệu (Symbol)        | Mục đích                                                 |
| ----------------------- | -------------------------------------------------------- |
| `Application`           | Lớp điều phối (orchestrator class)                       |
| `Application.create()`  | Factory tĩnh **bất đồng bộ (`async`)**; đăng ký các module + module lõi, trả về một ứng dụng đã cấu hình (chưa khởi chạy) |
| `createApp`             | Đồng bộ `new Application(options)` — chỉ bọc constructor; **không** đăng ký module hay module lõi (chúng sẽ chạy lười khi gọi `start()`) |
| `createAndStartApp()`   | Khởi động chỉ với một lời gọi: `createApp` + `app.use(...)` cho từng module + `app.start()` |
| `startApp`              | Đồng bộ `createApp` + `await app.start()`                |
| `IApplication`          | Giao diện công khai (public interface)                   |
| `IApplicationOptions`   | Các tùy chọn cho constructor                             |
| `ApplicationToken`      | DI token để tiêm (inject) ứng dụng vào một provider      |

## Ứng dụng tối thiểu {#the-minimal-app}

```typescript
import { Application, Module, Injectable, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';

@Injectable()
@Service({ name: 'Calculator' })
class CalculatorService {
  @Public()
  add(a: number, b: number): number {
    return a + b;
  }
}

@Module({
  providers: [CalculatorService],
})
class AppModule {}

const app = await Application.create({ modules: [AppModule] });
await app.start();
```

Ba bước diễn ra theo thứ tự:

1. `Application.create` khởi tạo container, đăng ký `AppModule`
   và phân giải `CalculatorService` (phạm vi singleton mặc định).
2. `app.start()` chạy các pha vòng đời (lifecycle phases) cho mọi provider.
3. Ứng dụng đang **chạy**. Các lời gọi đến `CalculatorService.add` được
   điều phối thông qua container.

> **Kết nối mạng không nằm trong nhân.** Lõi của Titan tự thân không gắn kết
> các transport HTTP/WebSocket/TCP/Unix. Các transport của Netron được
> kết nối thông qua những module chuyên biệt (hoặc thông qua thiết lập provider
> của riêng bạn để khởi tạo `Netron` và đăng ký một transport). Xem
> [Netron RPC](../netron.md) để biết các mẫu gắn kết transport.

## `Application.create` — hai overload {#applicationcreate--two-overloads}

```typescript
// Form 1: module-first.
static create(module: ModuleInput, options?: IApplicationOptions): Promise<Application>;

// Form 2: options-only (matches the canonical README example).
static create(options?: CreateOptions): Promise<Application>;
```

`CreateOptions` mở rộng `IApplicationOptions` với phần kết nối module:

```typescript
const app = await Application.create({
  // From IApplicationOptions
  name:    'my-api',
  version: '2.3.1',
  container: undefined,
  config:    undefined,
  debug:     false,
  logging:   { level: 'info' },
  gracefulShutdownTimeout: 30_000,
  disableGracefulShutdown: false,
  disableCoreModules:      false,

  // Module wiring
  modules:    [AppModule],
  imports:    [],            // module tokens to import without registering classes
  providers:  [],            // [token, providerDef][] tuples for root-level providers

  // Auto-discovery (off by default)
  autoDiscovery: false,
  scanPaths:     ['./modules', './src/modules'],
  excludePaths:  [],
});
```

Tất cả các trường đều là tùy chọn. Framework chọn sẵn các giá trị mặc định hợp lý —
một lời gọi không tham số sẽ trả về một ứng dụng có thể sử dụng được (dù trống).

## Các module lõi {#core-modules}

Khi `disableCoreModules` là `false` (mặc định), framework tự động nạp
hai module:

- `ConfigModule` — cấu hình định kiểu (typed configuration) với các nguồn
  file/env/object/argv. Xem [Cấu hình](../configuration/overview.md).
- `LoggerModule` — ghi log có cấu trúc dựa trên pino. Xem
  [Ghi log](../logging/overview.md).

Truyền `disableCoreModules: true` nếu bạn tự cung cấp nguồn cấu hình và
logger riêng.

## Ứng dụng với vai trò thành phần trong DI {#the-application-as-a-di-participant}

Ứng dụng tự đăng ký chính nó vào container dưới token
`ApplicationToken`. Hãy inject token này ở nơi bạn cần truy cập API công khai
của ứng dụng:

```typescript
import { ApplicationToken, type IApplication, Inject, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';

@Service({ name: 'AdminService' })
export class AdminService {
  constructor(@Inject(ApplicationToken) private readonly app: IApplication) {}

  @Public()
  state() { return this.app.state; }

  @Public()
  uptime() { return this.app.uptime; }
}
```

Phần lớn các service không nên phụ thuộc trực tiếp vào `IApplication` — hãy phụ thuộc
vào service cụ thể bạn cần (`LoggerService`, `ConfigService`).
Chỉ dùng đến `ApplicationToken` khi bạn cần chính nhân ứng dụng
(điều khiển vòng đời, đăng ký lắng nghe sự kiện, số liệu runtime).

## Những gì nhân ứng dụng cung cấp {#what-the-kernel-exposes}

Đọc tài liệu tham chiếu từng trang cho mỗi khả năng:

| Khả năng                              | Trang                                                 |
| ------------------------------------- | ----------------------------------------------------- |
| Khởi động (Bootstrap)                 | [Bootstrap](./bootstrap.md)                           |
| Lifecycle hooks                       | [Vòng đời](./lifecycle.md)                            |
| Tắt có kiểm soát (Graceful shutdown)  | [Tắt ứng dụng](./shutdown.md)                         |
| Kiểm tra sức khỏe (Health)            | [Health](./health.md)                                 |
| Sự kiện (Events)                      | [Sự kiện](./events.md)                                |

## Quy ước {#conventions}

- **Một Application cho mỗi tiến trình.** Việc gọi `Application.create()`
  lần thứ hai trong cùng tiến trình vẫn được hỗ trợ nhưng hiếm khi hữu ích —
  container, vòng đời và Netron registry đều có phạm vi theo tiến trình.
- **`await` ở cấp cao nhất.** `Application.create` và `start` là
  bất đồng bộ (async). Luôn await chúng ở cấp cao nhất.
- **Đừng bắt mọi lỗi.** Một lỗi trong `start()` nên làm crash
  tiến trình. Bộ giám sát (Omnitron orchestrator, systemd, K8s)
  sẽ khởi động lại nó. Việc bắt lỗi và tiếp tục sẽ để lại một tiến trình
  khởi tạo dở dang — chính xác là trạng thái mà Titan được thiết kế để tránh.

→ Tham chiếu: [Ứng dụng Omnitron](../../omnitron/overview.md)
