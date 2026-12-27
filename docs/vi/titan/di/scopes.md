---
sidebar_position: 3
id: "vi/titan/di/scopes"
slug: "/vi/docs/titan/di/scopes"
title: "Phạm vi"
description: "Transient, Singleton, Scoped, Request — cách Nexus quyết định thời điểm tái sử dụng một thực thể."
locale: "vi"
canonicalId: "titan/di/scopes"
canonicalSha256: "262ad769fe9bf46b"
---

# Phạm vi {#scopes}

Phạm vi (scope) là câu trả lời của container cho câu hỏi "khi nào tôi cần tạo một thực thể mới?" Nexus có bốn loại:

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

| Phạm vi       | Thực thể mới cho mỗi …                             | Dùng cho                                                     |
| ------------- | -------------------------------------------------- | ------------------------------------------------------------ |
| `Singleton`   | Container (một cho toàn bộ ứng dụng)               | Các dịch vụ không trạng thái (stateless), hạ tầng (logger, db pool) |
| `Transient`   | Lần gọi `resolve()` (mỗi lần gọi)                  | Các đối tượng giá trị gọn nhẹ, builder                       |
| `Scoped`      | Phạm vi container con (child container scope)      | Trạng thái theo tính năng, factory nhận biết ngữ cảnh yêu cầu |
| `Request`     | Phạm vi yêu cầu (request scope)                    | Dữ liệu theo từng yêu cầu — người dùng hiện tại, request id  |

`Singleton` là giá trị mặc định.

## Singleton {#singleton}

Một thực thể duy nhất trong suốt vòng đời của container. Container lưu
cache kết quả của lần gọi `resolve()` đầu tiên và trả về chính thực thể
đó cho mọi lần gọi tiếp theo.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,        // default; can omit
});
```

**Nên dùng cho**: các dịch vụ không trạng thái (stateless), các dịch vụ
nắm giữ hạ tầng dùng chung (pool, client, registry), các dịch vụ có chi
phí khởi tạo lớn.

**Tránh dùng cho**: các dịch vụ lưu giữ trạng thái theo từng yêu cầu
(người dùng hiện tại, transaction handle). Hãy dùng `Request` để thay thế.

## Transient {#transient}

Tạo một thực thể mới mỗi khi container phân giải (resolve) token.

```typescript
container.register(REQUEST_BUILDER, {
  useClass: RequestBuilder,
  scope:    Scope.Transient,
});

const a = container.resolve(REQUEST_BUILDER);
const b = container.resolve(REQUEST_BUILDER);
a === b;  // false
```

**Nên dùng cho**: các đối tượng giá trị gọn nhẹ (builder, formatter, bộ
tính toán ngắn hạn) có chi phí khởi tạo thấp.

**Tránh dùng cho**: các dịch vụ cấp phát tài nguyên (file handle, socket,
cache kích thước lớn). Mỗi thực thể sẽ bị rò rỉ tài nguyên trừ khi được
giải phóng (dispose) một cách tường minh.

## Scoped {#scoped}

Một thực thể cho mỗi phạm vi container con (child container scope). Được
dùng để cô lập trạng thái cho một tính năng hoặc cho một trình xử lý yêu
cầu.

```typescript
container.register(FEATURE_STATE, {
  useClass: FeatureState,
  scope:    Scope.Scoped,
});
```

Trong mã nguồn Titan hằng ngày, `Scoped` có phần trùng lặp với tính đóng
gói ở cấp độ module; thông thường bạn có thể đạt được sự cô lập tương tự
bằng cách khai báo provider trong module sở hữu phạm vi đó và không
export nó ra ngoài.

## Request {#request}

Một thực thể cho mỗi phạm vi yêu cầu (request scope). Container tạo một
phạm vi con cho mỗi yêu cầu (thường là mỗi lời gọi Netron); các provider
ở phạm vi `Request` tồn tại đúng bằng thời gian sống của phạm vi đó.

```typescript
container.register(REQUEST_CONTEXT, {
  useClass: RequestContext,
  scope:    Scope.Request,
});
```

**Nên dùng cho**:
- Lưu giữ thông tin người dùng hiện tại (được thiết lập bởi auth
  middleware, được đọc bởi business logic).
- Truyền ngữ cảnh truy vết (trace context) qua các handler trong cùng một
  yêu cầu.
- Các transaction handle theo từng yêu cầu trong các module cơ sở dữ
  liệu.

**Tránh dùng cho**: hạ tầng dùng chung. Một database pool có phạm vi
`Request` sẽ tạo ra một kết nối mới cho mỗi yêu cầu — chính xác là điều
mà pool sinh ra để ngăn chặn.

## Trộn lẫn các phạm vi — quy tắc "hẹp vào rộng" {#mixing-scopes--the-narrower-into-wider-rule}

Một provider có phạm vi rộng hơn **không được phép** phụ thuộc vào một
provider có phạm vi hẹp hơn. Đây là lỗi `ScopeMismatchError`:

```typescript
@Service({ name: 'users' })                 // Singleton (wider)
class UsersService {
  constructor(private ctx: RequestContext) {}   // Request (narrower) — invalid
}
```

Lý do: một singleton tồn tại trong suốt vòng đời toàn ứng dụng. Nếu nó
giữ tham chiếu đến một đối tượng có phạm vi request, đối tượng đó sẽ tồn
tại vượt quá phạm vi của mình. Các yêu cầu tiếp theo sẽ nhìn thấy dữ liệu
cũ.

Cách khắc phục: tiêm vào một *factory* để phân giải phạm vi hẹp hơn khi
cần, hoặc sử dụng `Lazy` (xem [Token](./tokens.md)).

## Vòng đời theo phạm vi {#lifetime-by-scope}

| Phạm vi       | Được tạo lúc                       | Được giải phóng lúc                                 |
| ------------- | ---------------------------------- | --------------------------------------------------- |
| `Singleton`   | Lần resolve đầu tiên               | `container.dispose()`                               |
| `Transient`   | Mọi lần resolve                    | Không bao giờ (trách nhiệm của bên gọi)             |
| `Scoped`      | Lần resolve đầu tiên trong phạm vi | Khi giải phóng phạm vi con                          |
| `Request`     | Lần resolve đầu tiên trong yêu cầu | Khi kết thúc yêu cầu                                |

Các thực thể `Transient` không được container theo dõi. Nếu chúng nắm giữ
tài nguyên, bên gọi phải tự giải phóng chúng.

## Các anti-pattern cần tránh {#anti-patterns}

- **Dùng `Singleton` cho trạng thái theo từng yêu cầu.** Lỗi rất dễ mắc
  phải; thường được khắc phục bằng cách bọc trạng thái đó trong một dịch
  vụ có tiêm ngữ cảnh phạm vi `Request`.
- **Dùng `Transient` cho các dịch vụ nắm giữ tài nguyên.** Mỗi thực thể
  sẽ gây rò rỉ. Hãy dùng `Singleton` hoặc cơ chế pooling tường minh.
- **Dùng `Request` cho các bộ tính toán không trạng thái.** Lãng phí —
  tạo một thực thể mới cho mỗi yêu cầu mà không mang lại lợi ích gì.
