---
sidebar_position: 3
id: "vi/titan/di/scopes"
slug: "/vi/docs/titan/di/scopes"
title: "Phạm vi"
description: "Transient, Singleton, Scoped, Request — cách Nexus quyết định thời điểm tái sử dụng một thực thể."
locale: "vi"
canonicalId: "titan/di/scopes"
canonicalSha256: "605aed8b6f093a03"
---

# Phạm vi {#scopes}

Phạm vi (scope) là câu trả lời của container cho câu hỏi "khi nào tôi nên tạo một thực thể mới?"
Nexus có bốn loại:

```typescript
import { Scope } from '@omnitron-dev/titan/nexus';

Scope.Transient   // 'transient'
Scope.Singleton   // 'singleton'  (default)
Scope.Scoped      // 'scoped'
Scope.Request     // 'request'
```

```mermaid
flowchart LR
  Resolve[container.resolve]
  Resolve --> CheckScope{Scope?}
  CheckScope -->|Singleton| GlobalCache[(Global instance cache)]
  CheckScope -->|Transient| New[Construct fresh]
  CheckScope -->|Scoped| ChildCache[(Child-container cache)]
  CheckScope -->|Request| ReqCache[(Per-request cache)]
  GlobalCache --> Return
  New --> Return
  ChildCache --> Return
  ReqCache --> Return
```

| Phạm vi       | Thực thể mới cho mỗi …                             | Dùng cho                                             |
| ------------- | -------------------------------------------------- | ---------------------------------------------------- |
| `Singleton`   | Container (một cho toàn bộ ứng dụng)               | Các service phi trạng thái, hạ tầng (logger, db pool) |
| `Transient`   | Lần gọi `resolve()` (mỗi lần)                      | Các value object gọn nhẹ, builder                    |
| `Scoped`      | Phạm vi container con                              | Trạng thái theo tính năng, factory nhận biết request |
| `Request`     | Phạm vi request                                    | Dữ liệu theo từng request — người dùng hiện tại, request id |

`Singleton` là mặc định. Thứ tự ưu tiên xác định phạm vi là `scope` được khai báo tường minh trên provider >
metadata từ class decorator > tùy chọn đăng ký (`useValue` luôn trả về giá trị
đã cung cấp). Các thao tác phân giải bất đồng bộ đồng thời phân tách các promise đang chờ xử lý theo
`(scopeId, registration)` để các phạm vi khác nhau không bao giờ dùng chung promise đang chờ.

## Singleton {#singleton}

Một thực thể duy nhất trong suốt vòng đời của container. Container lưu vào cache
kết quả của lần gọi `resolve()` đầu tiên và trả về kết quả đó trong mọi
lần gọi tiếp theo.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,        // default; can omit
});
```

**Nên dùng cho**: các service phi trạng thái, các service nắm giữ hạ tầng
dùng chung (pool, client, registry), các service có chi phí khởi tạo
lớn.

**Tránh dùng cho**: các service lưu trạng thái theo từng request (người dùng hiện tại,
transaction handle). Thay vào đó hãy dùng `Request`.

## Transient {#transient}

Tạo một thực thể mới mỗi lần container phân giải token.

```typescript
container.register(REQUEST_BUILDER, {
  useClass: RequestBuilder,
  scope:    Scope.Transient,
});

const a = container.resolve(REQUEST_BUILDER);
const b = container.resolve(REQUEST_BUILDER);
a === b;  // false
```

**Nên dùng cho**: các value object gọn nhẹ (builder, formatter,
bộ tính toán ngắn hạn) có chi phí khởi tạo thấp.

**Tránh dùng cho**: các service cấp phát tài nguyên (file handle,
socket, cache kích thước lớn). Mỗi thực thể sẽ bị rò rỉ nếu không được
giải phóng tường minh.

## Scoped {#scoped}

Một thực thể cho mỗi phạm vi container con. Dùng để cô lập trạng thái cho một
tính năng hoặc cho một trình xử lý request.

```typescript
container.register(FEATURE_STATE, {
  useClass: FeatureState,
  scope:    Scope.Scoped,
});
```

Trong code Titan hằng ngày, `Scoped` có sự giao thoa với cơ chế đóng gói ở cấp độ
module; thông thường bạn có thể đạt được mức độ cô lập tương tự bằng cách
khai báo provider trong module sở hữu phạm vi đó và không
export nó ra ngoài.

## Request {#request}

Một thực thể cho mỗi phạm vi request. Container tạo một phạm vi con
cho mỗi request (thường là mỗi lời gọi Netron); các provider ở phạm vi `Request`
tồn tại đúng bằng thời gian sống của phạm vi đó.

```typescript
container.register(REQUEST_CONTEXT, {
  useClass: RequestContext,
  scope:    Scope.Request,
});
```

**Nên dùng cho**:
- Lưu giữ người dùng hiện tại (được thiết lập bởi auth middleware, được đọc bởi
  logic nghiệp vụ).
- Truyền tải trace context xuyên suốt các handler trong cùng một request.
- Các transaction handle theo từng request trong các DB module.

**Tránh dùng cho**: hạ tầng dùng chung. Một database pool có phạm vi `Request`
sẽ tạo một kết nối mới cho mỗi request — điều mà pool được sinh ra
chính là để ngăn chặn.

## Trộn lẫn phạm vi — quy tắc "hẹp hơn vào rộng hơn" {#mixing-scopes--the-narrower-into-wider-rule}

Một provider có phạm vi rộng hơn **không nên** phụ thuộc vào một provider có phạm vi
hẹp hơn (ví dụ: một singleton inject một đối tượng có phạm vi request):

```typescript
@Service({ name: 'users' })                 // Singleton (wider)
class UsersService {
  constructor(private ctx: RequestContext) {}   // Request (narrower) — avoid
}
```

Lý do: một singleton tồn tại trong suốt vòng đời ứng dụng. Nếu nó giữ tham chiếu đến một
đối tượng có phạm vi request, đối tượng đó sẽ tồn tại vượt quá phạm vi của mình và các
request sau đó sẽ nhìn thấy dữ liệu cũ.

> **Lưu ý về thực thi:** Mặc dù `ScopeMismatchError` được export từ
> `@omnitron-dev/titan/nexus`, hiện tại container **không** phát hiện hay
> ném lỗi này lúc runtime khi một singleton phụ thuộc vào provider có phạm vi request.
> Hãy kiểm soát ranh giới này thông qua code review và kiểm thử.

Cách khắc phục: inject một *factory* để phân giải phạm vi hẹp hơn khi
cần, hoặc dùng `@Lazy` (xem [Token](./tokens.md)).

## Vòng đời theo phạm vi {#lifetime-by-scope}

| Phạm vi       | Thời điểm tạo                        | Thời điểm giải phóng                                |
| ------------- | ------------------------------------ | --------------------------------------------------- |
| `Singleton`   | Lần phân giải đầu tiên               | `container.dispose()`                               |
| `Transient`   | Mỗi lần phân giải                    | Không bao giờ (trách nhiệm của bên gọi)             |
| `Scoped`      | Lần phân giải đầu tiên trong phạm vi | Khi giải phóng phạm vi con                          |
| `Request`     | Lần phân giải đầu tiên trong request | Khi kết thúc request                                |

Các thực thể `Transient` không được container theo dõi. Nếu chúng
nắm giữ tài nguyên, bên gọi phải tự giải phóng chúng.

## Các anti-pattern {#anti-patterns}

- **Dùng `Singleton` cho trạng thái theo từng request.** Lỗi rất dễ mắc phải; thường
  được khắc phục bằng cách bọc trạng thái đó trong một service có inject một
  context thuộc phạm vi `Request`.
- **Dùng `Transient` cho các service nắm giữ tài nguyên.** Mỗi thực thể
  sẽ gây rò rỉ. Hãy dùng `Singleton` hoặc cơ chế pooling tường minh.
- **Dùng `Request` cho các bộ tính toán phi trạng thái.** Gây lãng phí — tạo một
  thực thể mới cho mỗi request mà không mang lại lợi ích gì.
