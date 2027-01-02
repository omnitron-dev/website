---
sidebar_position: 1
id: "vi/titan/application/index"
slug: "/vi/docs/titan/application"
title: "Ứng dụng"
description: "Kernel ứng dụng Titan — những gì nó sở hữu, những gì nó cung cấp ra ngoài và cách sử dụng."
locale: "vi"
canonicalId: "titan/application/index"
canonicalSha256: "0525581f3f9ee997"
---

# Ứng dụng {#application}

Đối tượng `Application` là runtime kernel. Nó sở hữu container,
vòng đời (lifecycle), module registry và event bus. Mỗi tiến trình Titan
có đúng một thể hiện duy nhất.

## API công khai {#public-surface}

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

| Ký hiệu                 | Mục đích                                                 |
| ----------------------- | -------------------------------------------------------- |
| `Application`           | Lớp điều phối (orchestrator)                             |
| `Application.create()`  | Factory **bất đồng bộ** tĩnh; đăng ký các module + các core module, trả về một ứng dụng đã được cấu hình (chưa khởi động) |
| `createApp`             | Đồng bộ `new Application(options)` — chỉ bọc constructor; **không** đăng ký module hay core module (chúng sẽ chạy lười khi gọi `start()`) |
| `createAndStartApp()`   | Khởi tạo trong một lần gọi: `createApp` + `app.use(...)` cho mỗi module + `app.start()` |
| `startApp`              | Đồng bộ `createApp` + `await app.start()`                |
| `IApplication`          | Interface công khai                                      |
| `IApplicationOptions`   | Các tùy chọn cho constructor                             |
| `ApplicationToken`      | DI token để inject ứng dụng vào một provider             |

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

1. `Application.create` xây dựng container, đăng ký `AppModule`
   và phân giải `CalculatorService` (phạm vi singleton, mặc định).
2. `app.start()` chạy các pha vòng đời cho mọi provider.
3. Ứng dụng **đang chạy**. Các lời gọi đến `CalculatorService.add` được
   điều phối thông qua container.

> **Kết nối mạng không nằm trong kernel.** Phần lõi của Titan tự thân không bind
> các transport HTTP/WebSocket/TCP/Unix. Các transport Netron được
> kết nối thông qua những module chuyên biệt (hoặc thông qua thiết lập provider của riêng bạn
> để khởi tạo `Netron` và đăng ký một transport). Xem
> [Netron RPC](../netron.md) để biết các mẫu thiết kế kết nối transport.

## `Application.create` — hai overload {#applicationcreate--two-overloads}

```typescript
// Form 1: module-first.
static create(module: ModuleInput, options?: IApplicationOptions): Promise<Application>;

// Form 2: options-only (matches the canonical README example).
static create(options?: CreateOptions): Promise<Application>;
```

`CreateOptions` kế thừa `IApplicationOptions` và bổ sung cấu hình kết nối module:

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
  processHandlers:         true,
  disableGracefulShutdown: false,
  disableCoreModules:      false,

  // Module wiring
  modules:    [AppModule],
  imports:    [],            // module tokens to import without registering classes
  providers:  [],            // [token, providerDef][] tuples for root-level providers

  // Auto-discovery (off by default)
  autoDiscovery: false,
  scanPaths:     ['./src/modules', './dist/modules', './lib/modules'], // default in Application.create(); titan() uses ['./modules', './src/modules']
  excludePaths:  [],
});
```

Tất cả các trường đều là tùy chọn. Framework sẽ chọn các giá trị mặc định hợp lý —
lời gọi không đối số vẫn trả về một ứng dụng dùng được (dù trống).

## Các core module {#core-modules}

Khi `disableCoreModules` là `false` (mặc định), framework
tự động nạp ba dịch vụ lõi:

- `ConfigModule` — cấu hình có kiểu dữ liệu với các nguồn file/env/object/argv.
  Xem [Cấu hình](../configuration/overview.md).
- `LoggerModule` — ghi log có cấu trúc dựa trên pino. Xem
  [Ghi log](../logging/overview.md).
- `Netron` (`NETRON_TOKEN`) — một thể hiện singleton Netron RPC được cấu hình từ
  `config.netron`. Xem [Netron RPC](../netron.md).

Truyền `disableCoreModules: true` nếu bạn tự cung cấp các binding
cấu hình, logger và Netron của riêng mình.

## Ứng dụng với vai trò thành phần tham gia DI {#the-application-as-a-di-participant}

Ứng dụng tự đăng ký chính nó vào container dưới token
`ApplicationToken`. Hãy inject token này ở nơi bạn cần truy cập
API công khai của ứng dụng:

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

Hầu hết các service không nên phụ thuộc trực tiếp vào `IApplication` — hãy phụ thuộc
vào service cụ thể mà bạn cần (`LoggerService`, `ConfigService`).
Chỉ sử dụng `ApplicationToken` khi bạn cần thao tác với chính kernel
(điều khiển vòng đời, đăng ký lắng nghe sự kiện, chỉ số runtime).

## Những gì kernel cung cấp {#what-the-kernel-exposes}

Đọc tài liệu tham khảo cho từng khả năng trên trang tương ứng:

| Khả năng               | Trang                                                 |
| ---------------------- | ----------------------------------------------------- |
| Khởi tạo (Bootstrap)   | [Bootstrap](./bootstrap.md)                           |
| Các hook vòng đời      | [Vòng đời](./lifecycle.md)                            |
| Tắt ứng dụng an toàn   | [Tắt ứng dụng](./shutdown.md)                         |
| Kiểm tra sức khỏe      | [Sức khỏe](./health.md)                               |
| Sự kiện                | [Sự kiện](./events.md)                                |

## Quy ước {#conventions}

- **Một Application cho mỗi tiến trình.** Việc gọi `Application.create()`
  lần thứ hai trong cùng tiến trình vẫn được hỗ trợ nhưng hiếm khi hữu ích —
  container, vòng đời và Netron registry đều có phạm vi theo tiến trình.
- **`await` ở cấp cao nhất (top-level).** `Application.create` và `start` là
  các hàm bất đồng bộ. Luôn await chúng ở cấp cao nhất.
- **Đừng bắt mọi lỗi.** Một lỗi trong `start()` nên làm sập
  tiến trình. Trình giám sát (trình điều phối Omnitron, systemd, K8s)
  sẽ khởi động lại tiến trình đó. Việc bắt lỗi rồi tiếp tục chạy sẽ để lại một tiến trình
  khởi tạo dở dang — chính xác là trạng thái mà Titan được thiết kế để tránh.

→ Tham khảo: [Ứng dụng Omnitron](../../omnitron/overview.md)
