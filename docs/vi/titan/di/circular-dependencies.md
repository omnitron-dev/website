---
sidebar_position: 8
id: "vi/titan/di/circular-dependencies"
slug: "/vi/docs/titan/di/circular-dependencies"
title: "Phụ thuộc vòng"
description: "Phát hiện, chẩn đoán và phá vỡ các chu trình phụ thuộc trong đồ thị DI."
locale: "vi"
canonicalId: "titan/di/circular-dependencies"
canonicalSha256: "4b3ec005aa876c7d"
---

# Phụ thuộc vòng {#circular-dependencies}

Phụ thuộc vòng (circular dependency) là một chu trình trong đồ thị constructor: constructor của A cần B, còn constructor của B lại cần A. Container không thể khởi tạo một trong hai nếu cái còn lại chưa được khởi tạo. Nexus phát hiện tình trạng này và ném ra lỗi `CircularDependencyError`.

```typescript
import { CircularDependencyError, forwardRef } from '@omnitron-dev/titan/nexus';
```

## Những gì bạn thấy {#what-you-see}

```
CircularDependencyError: Circular dependency detected: UsersService
  The dependency chain forms a cycle:
  UsersService -> SessionService -> AuthService -> UsersService
```

Thông báo lỗi (được tạo bởi trình định dạng lỗi có hướng dẫn hành động của Nexus) liệt kê tên từng nút trong chu trình theo đúng thứ tự, đồng thời đưa ra các cách khắc phục — tách một service dùng chung, sử dụng inject trễ (lazy injection), chuyển sang property injection hoặc dùng `forwardRef()`.

## Vì sao phụ thuộc vòng có hại {#why-cycles-are-bad}

Ngoài việc "container không thể thực hiện công việc của mình":

- **Thứ tự khởi tạo không xác định.** Nếu cả A và B đều có thể được khởi tạo theo một thứ tự nào đó, thứ tự ấy sẽ rò rỉ vào ngữ nghĩa lúc chạy (runtime). Test chạy qua theo thứ tự này nhưng lại thất bại theo thứ tự khác.
- **Tái cấu trúc (refactoring) rất mong manh.** Chỉ cần chuyển một phương thức từ A sang B là chu trình đột ngột khép kín. Bản build bị hỏng mà không ai biết lý do.
- **Dấu hiệu kiến trúc có vấn đề.** Hai module phụ thuộc lẫn nhau thường chia sẻ một khái niệm chung mà cả hai đều cần biết đến. Tách khái niệm đó ra gần như luôn là bước đi đúng đắn.

## Ba cách phá vỡ một chu trình {#three-ways-to-break-a-cycle}

### 1. Tách khái niệm dùng chung {#1-extract-the-shared-concept}

Hầu hết các chu trình đều che giấu một khái niệm thứ ba đáng lẽ nên nằm trong module riêng của nó.

```typescript
// Before — cycle:
//   UsersService → AuthService
//   AuthService  → UsersService

// After — extract:
class UsersDirectory { /* read-only user lookup */ }

class UsersService { constructor(private dir: UsersDirectory, private auth: AuthService) {} }
class AuthService  { constructor(private dir: UsersDirectory) {} }
// Now AuthService no longer depends on UsersService.
```

Đây là cách khắc phục sạch sẽ nhất. Khái niệm thứ ba này thường là một "directory", "registry", "context" hoặc "core" của domain.

### 2. Đảo ngược sự phụ thuộc {#2-invert-the-dependency}

Nếu A và B thực sự cần nhau lúc chạy, hãy tái cấu trúc để sự phụ thuộc ở constructor chỉ đi theo một chiều:

```typescript
// Before:
class A { constructor(private b: B) {} foo() { this.b.bar(); } }
class B { constructor(private a: A) {} bar() { this.a.foo(); } }

// After: B publishes a callback, A injects nothing from B.
interface BarHandler { bar(): void; }

class A {
  private barHandler?: BarHandler;
  registerBarHandler(h: BarHandler) { this.barHandler = h; }
  foo() { this.barHandler?.bar(); }
}

class B {
  constructor(private a: A) { a.registerBarHandler(this); }
  bar() { /* … */ }
}
```

### 3. Phân giải trễ với `@Lazy` hoặc `resolveLazy` {#3-lazy-resolution-with-forwardref}

Sử dụng **property decorator** `@Lazy(() => Token)` từ `@omnitron-dev/titan/decorators` (hoặc `container.resolveLazy(token)`) để trì hoãn việc phân giải provider cho đến lần truy cập thuộc tính đầu tiên:

```typescript
import { Lazy } from '@omnitron-dev/titan/decorators';

class UsersService {
  @Lazy(() => AuthService)
  private auth!: AuthService;
}
```

> **`forwardRef()` chỉ dành cho `imports` của module.** Trong Nexus,
> `forwardRef(() => OtherModule)` trả về chính arrow function đó và chỉ
> được trình nạp module giải bọc bên trong `@Module({ imports: [...] })`.
> Việc truyền `forwardRef(() => AuthService)` vào `@Inject(...)` sẽ đăng ký arrow
> function như một DI token nguyên văn và thất bại với lỗi `DependencyNotFoundError` lúc
> chạy. Thay vào đó, hãy dùng `@Lazy(() => AuthService)` trên thuộc tính hoặc
> `container.resolveLazy(token)` (kết hợp với `createLazyToken`) cho các chu trình
> giữa provider.

Chỉ nên dùng phân giải trễ một cách tiết chế — nó che giấu cách kết nối các thành phần và khiến đồ thị phụ thuộc khó theo dõi hơn so với việc tách một service dùng chung.

## Chu trình giữa các module và chu trình giữa các provider {#cycles-between-modules-vs-cycles-between-providers}

| Lỗi                          | Vị trí                         | Cách phát hiện                         |
| ---------------------------- | ------------------------------ | -------------------------------------- |
| Chu trình import module      | `@Module({ imports: [...] })`  | Khám phá module (lúc khởi động)        |
| Chu trình constructor provider | Chữ ký constructor           | Phân tích đồ thị container             |

Cả hai đều ném lỗi lúc khởi động. Cả hai đều chỉ rõ tên chu trình. Cả hai đều có chung ba cách khắc phục.

## Tránh chu trình ngay từ khâu thiết kế {#avoiding-cycles-in-design}

### Phân lớp các module của bạn {#layer-your-modules}

Sắp xếp các module thành các lớp: core (không phụ thuộc domain), domain (phụ thuộc vào core), feature (phụ thuộc vào domain). Một chu trình đồng nghĩa với việc vi phạm phân lớp.

| Lớp | Ví dụ module | Hướng phụ thuộc |
| --- | --- | --- |
| Feature | `BillingModule`, `UsersModule`, `OrdersModule` | Domain và core |
| Domain | `AuthModule` | Core |
| Core | `LoggerModule`, `ConfigModule`, `DatabaseModule` | Hạ tầng dùng chung |

Các lớp cao hơn có thể import các lớp thấp hơn, nhưng không bao giờ theo chiều ngược lại.

### Đặt các kiểu domain trong module riêng {#domain-types-in-their-own-module}

Nếu cả `UsersModule` và `OrdersModule` đều cần kiểu `User`, hãy đặt kiểu đó vào một `UsersTypesModule` (hoặc một tệp `domain/users.types` dùng chung chỉ export các kiểu mà không có provider nào). Cả hai module đều import các kiểu đó mà không phải phụ thuộc vào phần triển khai của nhau.

## Chẩn đoán chu trình trong một đồ thị lớn {#diagnosing-a-cycle-in-a-large-graph}

Khi đường dẫn chu trình quá dài, hãy sử dụng [DevTools](./devtools.md) để kết xuất toàn bộ đồ thị container và xác định vị trí chu trình một cách trực quan.
