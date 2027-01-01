---
sidebar_position: 1
id: "vi/titan/application/index"
slug: "/vi/docs/titan/application"
title: "Ứng dụng"
description: "Nhân ứng dụng Titan — những thành phần nó sở hữu, những gì nó cung cấp và cách sử dụng."
locale: "vi"
canonicalId: "titan/application/index"
canonicalSha256: "6248245b1035aa24"
---

# Ứng dụng {#application}

Đối tượng `Application` là nhân thực thi (runtime kernel). Nó sở hữu container,
vòng đời (lifecycle), sổ đăng ký module (module registry) và event bus. Mỗi tiến trình Titan
có duy nhất một đối tượng này.

## Giao diện công khai {#public-surface}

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
| `Application`           | Lớp điều phối (orchestrator class)                       |
| `Application.create()`  | Factory **bất đồng bộ (async)** tĩnh; đăng ký các module + module lõi, trả về một ứng dụng đã cấu hình (chưa khởi chạy) |
| `createApp`             | Hàm đồng bộ `new Application(options)` — chỉ bọc constructor; **không** đăng ký module hay module lõi (chúng sẽ chạy lười khi gọi `start()`) |
| `createAndStartApp()`   | Khởi tạo trong một lần gọi: `createApp` + `app.use(...)` cho từng module + `app.start()` |
| `startApp`              | Đồng bộ `createApp` + `await app.start()`                |
| `IApplication`          | Interface công khai                                      |
| `IApplicationOptions`   | Các tùy chọn cho constructor                             |
| `ApplicationToken`      | DI token để inject ứng dụng vào một provider             |

## Ứng dụng tối giản {#the-minimal-app}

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
   và phân giải (resolve) `CalculatorService` (phạm vi singleton, mặc định).
2. `app.start()` chạy các pha vòng đời cho mọi provider.
3. Ứng dụng **đang chạy**. Các lời gọi đến `CalculatorService.add` được
   điều phối thông qua container.

> **Mạng (networking) không nằm trong nhân.** Lõi của Titan không tự gắn kết
> các transport HTTP/WebSocket/TCP/Unix. Các transport của Netron được
> kết nối thông qua các module chuyên dụng (hoặc thông qua thiết lập provider của riêng bạn
> để khởi tạo `Netron` và đăng ký một transport). Xem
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
  processHandlers:         true,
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

Tất cả các trường đều không bắt buộc. Framework tự chọn các giá trị mặc định hợp lý —
một lời gọi không đối số sẽ trả về một ứng dụng có thể sử dụng được (dù còn trống).

## Các module lõi {#core-modules}

Khi `disableCoreModules` là `false` (mặc định), framework
tự động nạp ba dịch vụ lõi:

- `ConfigModule` — cấu hình định kiểu (typed configuration) hỗ trợ nguồn từ file/env/object/argv.
  Xem [Cấu hình](../configuration/overview.md).
- `LoggerModule` — ghi log có cấu trúc dựa trên pino. Xem
  [Ghi log](../logging/overview.md).
- `Netron` (`NETRON_TOKEN`) — một thực thể Netron RPC singleton được cấu hình từ
  `config.netron`. Xem [Netron RPC](../netron.md).

Truyền `disableCoreModules: true` nếu bạn tự cung cấp các binding cấu hình,
logger và Netron của riêng mình.

## Ứng dụng với vai trò thành phần tham gia DI {#the-application-as-a-di-participant}

Ứng dụng tự đăng ký chính nó vào container dưới token
`ApplicationToken`. Hãy inject nó ở những nơi bạn cần truy cập API công khai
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

Hầu hết các service không nên phụ thuộc trực tiếp vào `IApplication` — hãy phụ thuộc
vào service cụ thể mà bạn cần (`LoggerService`, `ConfigService`).
Chỉ sử dụng `ApplicationToken` khi bạn thực sự cần tới chính nhân ứng dụng
(điều khiển vòng đời, đăng ký lắng nghe sự kiện, chỉ số thời gian chạy).

## Những gì nhân ứng dụng cung cấp {#what-the-kernel-exposes}

Xem tài liệu tham chiếu chi tiết cho từng tính năng:

| Tính năng             | Trang                                                 |
| --------------------- | ----------------------------------------------------- |
| Khởi tạo (Bootstrap)  | [Khởi tạo](./bootstrap.md)                            |
| Hook vòng đời         | [Vòng đời](./lifecycle.md)                            |
| Tắt ứng dụng an toàn  | [Tắt ứng dụng](./shutdown.md)                         |
| Tình trạng (Health)   | [Tình trạng](./health.md)                             |
| Sự kiện (Events)      | [Sự kiện](./events.md)                                |

## Quy ước {#conventions}

- **Một Application cho mỗi tiến trình.** Một lời gọi `Application.create()` thứ hai
  trong cùng tiến trình vẫn được hỗ trợ nhưng hiếm khi hữu ích —
  container, vòng đời và sổ đăng ký Netron đều có phạm vi theo tiến trình.
- **`await` ở cấp cao nhất (top-level).** `Application.create` và `start` đều là
  hàm bất đồng bộ. Luôn `await` chúng ở cấp cao nhất.
- **Không bắt (catch) mọi lỗi.** Lỗi xảy ra trong `start()` nên làm sập
  tiến trình. Trình giám sát (bộ điều phối Omnitron, systemd, K8s)
  sẽ khởi động lại tiến trình đó. Việc bắt lỗi rồi tiếp tục chạy sẽ để lại một tiến trình
  khởi tạo dở dang — chính là trạng thái mà Titan được thiết kế để ngăn chặn.

→ Tham khảo: [Ứng dụng Omnitron](../../omnitron/overview.md)
