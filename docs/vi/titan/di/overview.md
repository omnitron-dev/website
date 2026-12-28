---
sidebar_position: 1
id: "vi/titan/di/overview"
slug: "/vi/docs/titan/di/overview"
title: "Tiêm phụ thuộc"
description: "Nexus — IoC container quản lý mọi đối tượng do Titan vận hành."
locale: "vi"
canonicalId: "titan/di/overview"
canonicalSha256: "d4c36f631f53f358"
---

# Tiêm phụ thuộc {#dependency-injection}

DI container là nguồn chân lý duy nhất cho mọi đối tượng trong một
ứng dụng Titan. Nó có tên là **Nexus** và được cung cấp trong
subpath `@omnitron-dev/titan/nexus`.

```typescript
import { Container, createContainer } from '@omnitron-dev/titan/nexus';
```

Trang này là điểm khởi đầu. Cơ chế chi tiết nằm trong từng trang tham chiếu chuyên sâu.

## DI container làm những gì {#what-a-di-container-does}

Ba nhiệm vụ:

1. **Đăng ký (Registration)** — bạn cho container biết "token này ánh xạ tới
   provider này".
2. **Phân giải (Resolution)** — bạn yêu cầu container cung cấp một token; nó khởi tạo
   (hoặc trả về instance đã được cache của) bất cứ thứ gì mà provider chỉ định.
3. **Vòng đời (Lifetime)** — container quyết định khi nào một instance đã khởi tạo
   được tái sử dụng, giới hạn theo scope, hoặc giải phóng (dispose).

Trong một ứng dụng Titan, bạn hầu như không bao giờ tự gọi `container.resolve`.
Bạn khai báo một class với các dependency trong constructor; container
sẽ duyệt qua chữ ký constructor, phân giải từng dependency, và
tiêm (inject) chúng vào.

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

## Nexus mang lại gì ngoài một DI container cơ bản {#what-nexus-brings-beyond-a-basic-di-container}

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

> Các module thử nghiệm Service Mesh, Distributed Tracing và trình gỡ lỗi DevTools
> đã bị loại bỏ (`NEXUS_FEATURES.SERVICE_MESH`,
> `DISTRIBUTED_TRACING` và `DEVTOOLS` đều là `false`). Tính năng
> xuất đồ thị phụ thuộc và các lifecycle observer vẫn được giữ lại dưới dạng công cụ chẩn đoán
> ổn định — xem [DevTools](./devtools.md).

- **Multi-token** — một token duy nhất có thể chứa nhiều provider
  (`createMultiToken<T>('Validators')`, được phân giải thông qua `resolveAll` hoặc `@InjectAll`).
- **Tiêm theo ngữ cảnh (Contextual injection)** — `ContextManager` + các chiến lược
  (`RoleBasedStrategy`, `EnvironmentStrategy`, `FeatureFlagStrategy`,
  `TenantStrategy`) phân giải các provider khác nhau theo từng request /
  tenant / feature flag.
- **DI middleware** — `RetryMiddleware`, `CachingMiddleware`,
  `LoggingMiddleware`, `RateLimitMiddleware`,
  `CircuitBreakerMiddleware`, `ValidationMiddleware`,
  `TransactionMiddleware` bọc quanh chính quá trình phân giải.
- **Đa nền tảng** — Node, Bun, Deno, trình duyệt. Phát hiện runtime
  thông qua `Runtime`, `detectRuntime()`, `isBun()`, `isNode()`, `isDeno()`,
  `isBrowser()`.
- **Lifecycle hook** — `LifecycleManager`, `LifecycleEvent`,
  `LifecycleObserver`, cùng các observer tích hợp sẵn (`AuditObserver`,
  `MemoryObserver`, `PerformanceObserver`).

Bạn không cần phải học một mô hình tư duy mới — Nexus chính là "DI như bạn
vẫn biết" — nhưng các trang chuyên sâu hơn sẽ đề cập đến những phần vượt ra ngoài
kiến thức cơ bản.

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

Trong một ứng dụng Titan, bạn không viết các lời gọi `container.register` —
`@Module`, `@Service` và `@Injectable` tự động chuyển đổi thành các lượt
đăng ký tương tự ở hậu trường.

## Những gì container đảm bảo {#what-the-container-guarantees}

| Đảm bảo                                       | Giải thích                                                      |
| --------------------------------------------- | --------------------------------------------------------------- |
| **Phân giải theo thứ tự topo**                | Các dependency được khởi tạo trước các đối tượng phụ thuộc      |
| **Phát hiện vòng lặp**                        | Ném ra `CircularDependencyError` tại thời điểm phân giải        |
| **Tính đúng đắn của scope**                   | Một `Singleton` luôn trả về cùng một instance mỗi lần gọi       |
| **Giải phóng tài nguyên (Disposal)**          | `container.dispose()` thực thi quy trình dọn dẹp vòng đời       |
| **An toàn kiểu (Type safety)**                | Các token có kiểu rõ ràng; `resolve(LOGGER)` trả về `ILogger`   |
| **Phân giải bất đồng bộ**                     | `resolveAsync<T>(token)` dành cho các async provider            |

## Các loại lỗi được cung cấp {#error-types-exposed}

Hệ thống phân cấp lỗi của Nexus (`NexusError` → các subclass chuyên biệt):

| Class lỗi                         | Khi nào xảy ra                                            |
| --------------------------------- | --------------------------------------------------------- |
| `RegistrationError`               | Đăng ký provider không hợp lệ                             |
| `ResolutionError`                 | Lỗi phân giải chung                                       |
| `DependencyNotFoundError`         | Provider cho token chưa được đăng ký                      |
| `CircularDependencyError`         | Phát hiện vòng lặp phụ thuộc trong constructor            |
| `ScopeMismatchError`              | Scope hẹp hơn bị giữ lại trong scope rộng hơn             |
| `NotInjectableError`              | Class thiếu decorator `@Injectable`                       |
| `DuplicateRegistrationError`      | Hai provider cho cùng một single token                    |
| `InvalidProviderError`            | Định nghĩa provider sai định dạng                         |
| `InitializationError`             | Quá trình khởi tạo provider ném ra ngoại lệ               |
| `AsyncResolutionError`            | Gọi `resolve()` đồng bộ trên một async provider           |
| `ContainerDisposedError`          | Phân giải sau khi container đã bị dispose                 |
| `DisposalError`                   | Lỗi trong quá trình dọn dẹp (teardown)                    |
| `NexusAggregateError`             | Nhiều lỗi được gom lại (ví dụ: dispose song song)         |
| `ModuleError`                     | Lỗi cấu hình ở cấp độ module                              |

## Đọc các trang chuyên sâu {#read-the-deep-pages}

| Chủ đề                                            | Khi nào nên đọc                                            |
| ------------------------------------------------- | ---------------------------------------------------------- |
| [Providers](./providers.md)                       | Các loại provider và khi nào nên dùng từng loại            |
| [Scopes](./scopes.md)                             | Transient / Singleton / Scoped / Request                   |
| [Tokens](./tokens.md)                             | Class, symbol, multi-, lazy, async, optional token         |
| [Tiêm nhiều thành phần](./multi-injection.md)     | Các mẫu plugin, chuỗi middleware                           |
| [Tiêm theo ngữ cảnh](./contextual-injection.md)   | Theo từng request / từng tenant / từng môi trường          |
| [Middleware](./middleware.md)                     | Bọc quanh chính quá trình phân giải                        |
| [Phụ thuộc vòng lặp](./circular-dependencies.md)  | Chẩn đoán và khắc phục các vòng lặp phụ thuộc              |
| [DevTools](./devtools.md)                         | Kiểm tra container tại thời điểm chạy (runtime)            |
