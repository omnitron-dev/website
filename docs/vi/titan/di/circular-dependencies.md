---
sidebar_position: 8
id: "vi/titan/di/circular-dependencies"
slug: "/vi/docs/titan/di/circular-dependencies"
title: "Phụ thuộc vòng"
description: "Phát hiện, chẩn đoán và phá vỡ các chu trình trong đồ thị DI."
locale: "vi"
canonicalId: "titan/di/circular-dependencies"
canonicalSha256: "00a038a7791a49a1"
---

# Phụ thuộc vòng {#circular-dependencies}

Phụ thuộc vòng (circular dependency) là một chu trình trong đồ thị constructor: constructor của A cần B, constructor của B lại cần A. Container không thể khởi tạo bất kỳ đối tượng nào nếu đối tượng kia chưa được khởi tạo. Nexus phát hiện tình trạng này và ném ra lỗi `CircularDependencyError`.

```typescript
import { CircularDependencyError, forwardRef } from '@omnitron-dev/titan/nexus';
```

## Những gì bạn thấy {#what-you-see}

```
CircularDependencyError: Circular dependency detected: UsersService
  The dependency chain forms a cycle:
  UsersService -> SessionService -> AuthService -> UsersService
```

Thông báo lỗi (được tạo bởi trình định dạng lỗi có hướng dẫn hành động của Nexus) liệt kê tên từng nút trong chu trình theo đúng thứ tự, đồng thời đưa ra các hướng khắc phục — tách thành một service dùng chung, sử dụng lazy injection, chuyển sang property injection, hoặc dùng `forwardRef()`.

## Vì sao phụ thuộc vòng gây hại {#why-cycles-are-bad}

Ngoài việc "container không thể thực hiện công việc của nó":

- **Thứ tự khởi tạo không xác định.** Nếu cả A và B đều có thể được khởi tạo theo một thứ tự nào đó, thứ tự ấy sẽ rò rỉ vào ngữ nghĩa runtime. Bài kiểm thử có thể vượt qua với thứ tự này nhưng lại thất bại với thứ tự khác.
- **Tái cấu trúc dễ bị gãy vỡ.** Chỉ cần di chuyển một phương thức từ A sang B, chu trình đột ngột khép kín. Bản build bị hỏng và không ai hiểu lý do.
- **Dấu hiệu kiến trúc kém.** Hai module phụ thuộc lẫn nhau thường ẩn chứa một khái niệm chung mà cả hai đều cần biết đến. Tách khái niệm đó ra hầu như luôn là bước đi đúng đắn.

## Ba cách phá vỡ phụ thuộc vòng {#three-ways-to-break-a-cycle}

### 1. Tách khái niệm dùng chung {#1-extract-the-shared-concept}

Hầu hết các chu trình đều che giấu một khái niệm thứ ba đáng lẽ phải là một module riêng.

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

Đây là cách khắc phục sạch sẽ nhất. Khái niệm thứ ba thường là một "directory", "registry", "context", hoặc "core" của miền nghiệp vụ (domain).

### 2. Đảo ngược sự phụ thuộc {#2-invert-the-dependency}

Nếu A và B thực sự cần nhau tại thời điểm runtime, hãy tái cấu trúc để sự phụ thuộc qua constructor chỉ đi theo một chiều:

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

### 3. Phân giải trễ với `forwardRef` {#3-lazy-resolution-with-forwardref}

`forwardRef` trì hoãn việc phân giải tham chiếu cho đến lần sử dụng đầu tiên, giúp phá vỡ chu trình tại thời điểm khởi tạo:

```typescript
import { forwardRef } from '@omnitron-dev/titan/nexus';
import { Inject } from '@omnitron-dev/titan';

class UsersService {
  constructor(
    @Inject(forwardRef(() => AuthService)) private auth: AuthService,
  ) {}
}
```

Container chỉ phân giải `AuthService` khi trường này được *truy cập* lần đầu, chứ không phải khi `UsersService` được khởi tạo. Hãy sử dụng hạn chế — cách này che khuất cấu trúc liên kết (wiring); những người đọc mã nguồn sau này sẽ gặp khó khăn khi lần theo đồ thị phụ thuộc.

Lazy token (`createLazyToken`) phục vụ cùng mục đích nhưng với một API khác.

## Chu trình giữa các module và chu trình giữa các provider {#cycles-between-modules-vs-cycles-between-providers}

| Lỗi                            | Vị trí                         | Thời điểm phát hiện                    |
| ------------------------------ | ------------------------------ | -------------------------------------- |
| Chu trình import module        | `@Module({ imports: [...] })`  | Khám phá module (lúc khởi động)        |
| Chu trình constructor provider | Chữ ký constructor             | Phân tích đồ thị container             |

Cả hai đều ném lỗi lúc khởi động. Cả hai đều chỉ rõ tên chu trình. Cả hai đều có chung ba cách khắc phục như trên.

## Tránh phụ thuộc vòng ngay từ khâu thiết kế {#avoiding-cycles-in-design}

### Phân tầng các module {#layer-your-modules}

Sắp xếp các module theo các tầng: core (không phụ thuộc vào domain), domain (phụ thuộc vào core), feature (phụ thuộc vào domain). Một chu trình đồng nghĩa với việc vi phạm phân tầng.

| Tầng | Module ví dụ | Chiều phụ thuộc |
| --- | --- | --- |
| Feature | `BillingModule`, `UsersModule`, `OrdersModule` | Domain và core |
| Domain | `AuthModule` | Core |
| Core | `LoggerModule`, `ConfigModule`, `DatabaseModule` | Hạ tầng dùng chung |

Tầng dưới có thể được import bởi tầng trên, nhưng tuyệt đối không được làm ngược lại.

### Đặt các kiểu dữ liệu domain trong module riêng {#domain-types-in-their-own-module}

Nếu cả `UsersModule` và `OrdersModule` đều cần kiểu `User`, hãy đặt kiểu đó vào một `UsersTypesModule` (hoặc một tệp dùng chung `domain/users.types` chỉ export các kiểu dữ liệu mà không có provider nào). Cả hai module sẽ import các kiểu này mà không phụ thuộc vào phần triển khai.

## Chẩn đoán chu trình trong đồ thị lớn {#diagnosing-a-cycle-in-a-large-graph}

Khi đường đi của chu trình dài, hãy sử dụng [DevTools](./devtools.md) để kết xuất toàn bộ đồ thị container và xác định vị trí chu trình một cách trực quan.
