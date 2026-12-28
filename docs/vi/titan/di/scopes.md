---
sidebar_position: 3
id: "vi/titan/di/scopes"
slug: "/vi/docs/titan/di/scopes"
title: "Phạm vi"
description: "Transient, Singleton, Scoped, Request — cách Nexus quyết định thời điểm tái sử dụng một thực thể."
locale: "vi"
canonicalId: "titan/di/scopes"
canonicalSha256: "988d770355a2a23a"
---

# Phạm vi {#scopes}

Phạm vi là câu trả lời của container cho câu hỏi "khi nào tôi cần tạo một thực thể mới?"
Nexus có bốn loại phạm vi:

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

| Phạm vi       | Tạo thực thể mới cho mỗi …                         | Dùng cho                                         |
| ------------- | -------------------------------------------------- | ------------------------------------------------ |
| `Singleton`   | Container (một thực thể cho toàn bộ ứng dụng)      | Các service phi trạng thái, hạ tầng (logger, db pool) |
| `Transient`   | Lần gọi `resolve()` (mỗi lần gọi)                  | Các đối tượng giá trị gọn nhẹ, builder           |
| `Scoped`      | Phạm vi container con                              | Trạng thái theo tính năng, factory nhận biết yêu cầu |
| `Request`     | Phạm vi yêu cầu                                    | Dữ liệu theo từng yêu cầu — người dùng hiện tại, request id |

`Singleton` là phạm vi mặc định.

## Singleton {#singleton}

Một thực thể duy nhất trong suốt vòng đời của container. Container lưu cache
kết quả của lần gọi `resolve()` đầu tiên và trả về chính thực thể đó cho mọi
lần gọi tiếp theo.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,        // default; can omit
});
```

**Dùng cho**: các service phi trạng thái, các service nắm giữ hạ tầng
dùng chung (pool, client, registry), các service có chi phí khởi tạo
tốn kém.

**Tránh dùng cho**: các service nắm giữ trạng thái theo từng yêu cầu (người dùng hiện tại,
transaction handle). Hãy dùng `Request` để thay thế.

## Transient {#transient}

Tạo một thực thể mới mỗi khi container phân giải token.

```typescript
container.register(REQUEST_BUILDER, {
  useClass: RequestBuilder,
  scope:    Scope.Transient,
});

const a = container.resolve(REQUEST_BUILDER);
const b = container.resolve(REQUEST_BUILDER);
a === b;  // false
```

**Dùng cho**: các đối tượng giá trị gọn nhẹ (builder, formatter,
bộ tính toán vòng đời ngắn) với chi phí khởi tạo thấp.

**Tránh dùng cho**: các service cấp phát tài nguyên (file handle,
socket, cache kích thước lớn). Mỗi thực thể sẽ bị rò rỉ nếu không được
giải phóng tường minh.

## Scoped {#scoped}

Một thực thể cho mỗi phạm vi container con. Được dùng để cô lập trạng thái cho một
tính năng hoặc cho một trình xử lý yêu cầu.

```typescript
container.register(FEATURE_STATE, {
  useClass: FeatureState,
  scope:    Scope.Scoped,
});
```

Trong mã nguồn Titan hằng ngày, `Scoped` có phần trùng lặp với tính đóng gói
ở cấp module; thông thường bạn có thể đạt được mức độ cô lập tương tự bằng cách
khai báo provider trong module sở hữu phạm vi đó và không
export nó ra ngoài.

## Request {#request}

Một thực thể cho mỗi phạm vi yêu cầu. Container tạo một phạm vi con
cho mỗi yêu cầu (thường là cho mỗi lần gọi Netron); các provider trong phạm vi `Request`
tồn tại đúng bằng thời gian sống của phạm vi đó.

```typescript
container.register(REQUEST_CONTEXT, {
  useClass: RequestContext,
  scope:    Scope.Request,
});
```

**Dùng cho**:
- Lưu giữ thông tin người dùng hiện tại (được thiết lập bởi auth middleware, được đọc bởi
  logic nghiệp vụ).
- Truyền tải ngữ cảnh truy vết (trace context) qua các handler trong cùng một yêu cầu.
- Các transaction handle theo từng yêu cầu trong các module cơ sở dữ liệu.

**Tránh dùng cho**: hạ tầng dùng chung. Một database pool có phạm vi `Request`
sẽ tạo ra một kết nối mới cho mỗi yêu cầu — đi ngược lại hoàn toàn mục đích
của pool.

## Kết hợp các phạm vi — quy tắc "hẹp hơn vào rộng hơn" {#mixing-scopes--the-narrower-into-wider-rule}

Một provider có phạm vi rộng hơn **không nên** phụ thuộc vào một provider có phạm vi
hẹp hơn (ví dụ: một singleton tiêm một đối tượng có phạm vi request):

```typescript
@Service({ name: 'users' })                 // Singleton (wider)
class UsersService {
  constructor(private ctx: RequestContext) {}   // Request (narrower) — avoid
}
```

Lý do: một singleton tồn tại suốt vòng đời toàn bộ ứng dụng. Nếu nó giữ tham chiếu đến một
đối tượng thuộc phạm vi request, đối tượng đó sẽ tồn tại vượt quá phạm vi của mình và các
yêu cầu tiếp theo sẽ nhận phải dữ liệu cũ.

> **Lưu ý về kiểm soát:** Mặc dù `ScopeMismatchError` được export từ
> `@omnitron-dev/titan/nexus`, container hiện **không** phát hiện hoặc
> ném lỗi này tại thời điểm chạy (runtime) khi một singleton phụ thuộc vào provider có phạm vi request.
> Hãy đảm bảo ranh giới này thông qua quá trình review code và viết kiểm thử.

Cách khắc phục: tiêm một *factory* để phân giải phạm vi hẹp hơn khi
cần, hoặc sử dụng `@Lazy` (xem [Tokens](./tokens.md)).

## Vòng đời theo phạm vi {#lifetime-by-scope}

| Phạm vi       | Thời điểm tạo                        | Thời điểm giải phóng                    |
| ------------- | ------------------------------------ | --------------------------------------- |
| `Singleton`   | Lần phân giải đầu tiên               | `container.dispose()`                   |
| `Transient`   | Mỗi lần phân giải                    | Không bao giờ (trách nhiệm của bên gọi) |
| `Scoped`      | Lần phân giải đầu tiên trong phạm vi | Khi giải phóng phạm vi con              |
| `Request`     | Lần phân giải đầu tiên trong yêu cầu | Khi kết thúc yêu cầu                    |

Các thực thể `Transient` không được container theo dõi. Nếu chúng
nắm giữ tài nguyên, bên gọi phải tự giải phóng chúng.

## Các mẫu thiết kế cần tránh {#anti-patterns}

- **Dùng `Singleton` cho trạng thái theo từng yêu cầu.** Lỗi dễ mắc phải; thường
  được khắc phục bằng cách bọc trạng thái vào một service có tiêm ngữ cảnh
  phạm vi `Request`.
- **Dùng `Transient` cho các service nắm giữ tài nguyên.** Mỗi thực thể
  sẽ gây rò rỉ tài nguyên. Hãy dùng `Singleton` hoặc cơ chế pooling tường minh.
- **Dùng `Request` cho các bộ tính toán phi trạng thái.** Gây lãng phí — tạo một
  thực thể mới cho mỗi yêu cầu mà không mang lại lợi ích gì.
