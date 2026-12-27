---
sidebar_position: 1
id: "vi/titan/di/overview"
slug: "/vi/docs/titan/di/overview"
title: "Tiêm phụ thuộc (Dependency Injection)"
description: "Nexus — IoC container quản lý mọi đối tượng do Titan điều phối."
locale: "vi"
canonicalId: "titan/di/overview"
canonicalSha256: "6b9b3f56e80d89dc"
---

# Tiêm phụ thuộc (Dependency Injection) {#dependency-injection}

DI container là nguồn chân lý duy nhất (single source of truth) cho mọi đối tượng trong một ứng dụng Titan. Container này có tên là **Nexus** và được cung cấp trong subpath `@omnitron-dev/titan/nexus`.

```typescript
import { Container, createContainer } from '@omnitron-dev/titan/nexus';
```

Trang này là điểm khởi đầu. Cơ chế chi tiết được trình bày trong các trang tài liệu tham khảo riêng biệt.

## Chức năng của một DI container {#what-a-di-container-does}

Ba nhiệm vụ:

1. **Đăng ký (Registration)** — bạn cho container biết "token này ánh xạ tới provider này".
2. **Phân giải (Resolution)** — bạn yêu cầu container cung cấp một token; container sẽ khởi tạo (hoặc trả về thực thể đã lưu đệm của) bất kỳ thứ gì mà provider chỉ định.
3. **Vòng đời (Lifetime)** — container quyết định khi nào một thực thể đã khởi tạo được tái sử dụng, giới hạn phạm vi (scoped), hoặc hủy bỏ (disposed).

Trong một ứng dụng Titan, bạn hầu như không bao giờ tự gọi `container.resolve`. Bạn khai báo một lớp với các phụ thuộc trong constructor; container sẽ duyệt qua chữ ký constructor, phân giải từng phụ thuộc và tiêm (inject) chúng vào.

```typescript
@Service({ name: 'users' })
export class UsersService {
  // The container resolves Database and LoggerService from the
  // module's import graph and injects them here.
  constructor(
    private readonly db:     Database,
    private readonly logger: LoggerService,
  ) {}
}
```

## Những gì Nexus mang lại vượt ngoài một DI container cơ bản {#what-nexus-brings-beyond-a-basic-di-container}

```mermaid
flowchart LR
  subgraph Core
    Reg[Registration]
    Res[Resolution]
    Sc[Scoping]
    Lc[Lifecycle]
  end
  subgraph Advanced
    Mt[Multi-tokens]
    Cx[Contextual injection]
    Mw[DI middleware pipeline]
    Ld[Lazy / Async / Conditional]
  end
  subgraph Diagnostics
    Dt[Dependency-graph export]
    Lc2[Lifecycle observers]
  end
  Core --> Advanced
  Advanced --> Diagnostics
```

> Các mô-đun thử nghiệm Service Mesh, Distributed Tracing và trình gỡ lỗi DevTools đã bị loại bỏ (`NEXUS_FEATURES.SERVICE_MESH`, `DISTRIBUTED_TRACING` và `DEVTOOLS` đều có giá trị `false`). Tính năng xuất đồ thị phụ thuộc (dependency-graph export) và các lifecycle observer vẫn được giữ lại như các công cụ chẩn đoán ổn định — xem [DevTools](./devtools.md).

- **Multi-token** — một token duy nhất có thể chứa nhiều provider (`createMultiToken<T[]>('Validators')`).
- **Tiêm phụ thuộc theo ngữ cảnh (Contextual injection)** — `ContextManager` + các chiến lược (`RoleBasedStrategy`, `EnvironmentStrategy`, `FeatureFlagStrategy`, `TenantStrategy`) phân giải các provider khác nhau theo từng request / tenant / feature flag.
- **DI middleware** — `RetryMiddleware`, `CachingMiddleware`, `LoggingMiddleware`, `RateLimitMiddleware`, `CircuitBreakerMiddleware`, `ValidationMiddleware`, `TransactionMiddleware` bọc quanh chính quá trình phân giải.
- **Đa nền tảng (Cross-platform)** — Node, Bun, Deno, trình duyệt. Phát hiện runtime thông qua `Runtime`, `detectRuntime()`, `isBun()`, `isNode()`, `isDeno()`, `isBrowser()`.
- **Lifecycle hook** — `LifecycleManager`, `LifecycleEvent`, `LifecycleObserver`, cùng các observer tích hợp sẵn (`AuditObserver`, `MemoryObserver`, `PerformanceObserver`).

Bạn không cần phải học một mô hình tư duy mới — Nexus là "DI đúng như bạn đã biết" — nhưng các trang chuyên sâu hơn sẽ đề cập đến những phần vượt ra ngoài kiến thức cơ bản.

## Một ví dụ hoàn chỉnh {#a-complete-example}

```typescript
import {
  Container,
  createContainer,
  createToken,
  Scope,
} from '@omnitron-dev/titan/nexus';

interface ILogger {
  info(message: string): void;
}

const LOGGER = createToken<ILogger>('Logger');

class ConsoleLogger implements ILogger {
  info(message: string) { console.log(message); }
}

class UsersService {
  constructor(private readonly logger: ILogger) {}
  list() { this.logger.info('listing users'); return []; }
}

const container = createContainer();

container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(UsersService, {
  useClass: UsersService,
  inject:   [LOGGER],
  scope:    Scope.Singleton,
});

const users = container.resolve(UsersService);
users.list();
```

Trong một ứng dụng Titan, bạn không tự viết các lệnh gọi `container.register` — `@Module`, `@Service` và `@Injectable` sẽ tự động chuyển dịch thành các lệnh đăng ký tương ứng ở bên dưới.

## Những gì container đảm bảo {#what-the-container-guarantees}

| Đảm bảo                                       | Giải thích                                                     |
| --------------------------------------------- | -------------------------------------------------------------- |
| **Phân giải theo thứ tự tô-pô**               | Các phụ thuộc được khởi tạo trước các thành phần phụ thuộc vào chúng |
| **Phát hiện chu trình**                       | Ném ra `CircularDependencyError` tại thời điểm phân giải       |
| **Tính đúng đắn của phạm vi (Scope)**         | Một `Singleton` luôn trả về cùng một thực thể ở mọi lần gọi    |
| **Hủy bỏ (Disposal)**                         | `container.dispose()` chạy quy trình dọn dẹp vòng đời          |
| **An toàn kiểu (Type safety)**                | Các token được định kiểu rõ ràng; `resolve(LOGGER)` trả về `ILogger` |
| **Phân giải bất đồng bộ**                     | `resolveAsync<T>(token)` dành cho các provider bất đồng bộ     |

## Các loại lỗi được cung cấp {#error-types-exposed}

Hệ thống phân cấp lỗi của Nexus (`NexusError` → các lớp con chuyên biệt):

| Lớp lỗi                           | Khi nào xảy ra                                    |
| --------------------------------- | ------------------------------------------------- |
| `RegistrationError`               | Đăng ký provider không hợp lệ                     |
| `ResolutionError`                 | Lỗi phân giải chung                               |
| `DependencyNotFoundError`         | Provider cho token chưa được đăng ký              |
| `CircularDependencyError`         | Phát hiện chu trình trong constructor             |
| `ScopeMismatchError`              | Phạm vi hẹp hơn bị giữ lại trong phạm vi rộng hơn |
| `NotInjectableError`              | Lớp thiếu decorator `@Injectable`                 |
| `DuplicateRegistrationError`      | Có hai provider cho cùng một single token         |
| `InvalidProviderError`            | Định nghĩa provider sai cấu trúc                  |
| `InitializationError`             | Quá trình khởi tạo provider ném ra ngoại lệ       |
| `AsyncResolutionError`            | Gọi `resolve()` đồng bộ trên một provider bất đồng bộ |
| `ContainerDisposedError`          | Thực hiện phân giải sau khi container đã bị hủy (`dispose`) |
| `DisposalError`                   | Lỗi xảy ra trong quá trình dọn dẹp                |
| `NexusAggregateError`             | Nhiều lỗi được gom nhóm lại (ví dụ: hủy bỏ song song) |
| `ModuleError`                     | Lỗi cấu hình ở cấp độ mô-đun                      |

## Đọc các trang chuyên sâu {#read-the-deep-pages}

| Chủ đề                                        | Khi nào nên đọc                                           |
| --------------------------------------------- | --------------------------------------------------------- |
| [Providers](./providers.md)                   | Các loại provider và thời điểm sử dụng từng loại          |
| [Scopes](./scopes.md)                         | Transient / Singleton / Scoped / Request                  |
| [Tokens](./tokens.md)                         | Class, symbol, multi-, lazy, async, optional token        |
| [Tiêm đa thực thể (Multi-injection)](./multi-injection.md) | Các mẫu plugin, chuỗi middleware             |
| [Tiêm theo ngữ cảnh (Contextual injection)](./contextual-injection.md) | Theo từng request / từng tenant / từng môi trường |
| [Middleware](./middleware.md)                 | Bọc quanh chính quá trình phân giải                       |
| [Phụ thuộc vòng (Circular Dependencies)](./circular-dependencies.md) | Chẩn đoán và khắc phục các chu trình phụ thuộc |
| [DevTools](./devtools.md)                     | Kiểm tra container tại thời điểm chạy (runtime)           |
