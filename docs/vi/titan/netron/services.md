---
sidebar_position: 1
id: "vi/titan/netron/services"
slug: "/vi/docs/titan/netron/services"
title: "Dịch vụ"
description: "@Service, @Public, bộ mô tả dịch vụ và các peer."
locale: "vi"
canonicalId: "titan/netron/services"
canonicalSha256: "f52fadc8dd30394e"
---

# Dịch vụ {#services}

Dịch vụ Netron là một class TypeScript được framework gắn kết với một
định danh có tên và phiên bản trên giao thức truyền tải (wire).

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

Định danh có dạng `name@semver`. Chúng kết hợp lại tạo thành *danh tính
công khai* (*public identity*) của dịch vụ — giá trị mà client truyền
vào `queryInterface`.

Phiên bản là một phần của danh tính, không phải chi tiết triển khai.
`users@1.0.0` và `users@2.0.0` là **hai dịch vụ riêng biệt** có thể cùng
tồn tại trên một ứng dụng, công khai các chữ ký phương thức khác nhau và
được gọi bởi các client ghim vào phiên bản tương ứng.

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

Đây là cách chuẩn mực để đánh phiên bản API. Client ghim vào phiên bản
mà chúng được viết cho; server có thể chạy song song nhiều phiên bản cho
đến khi client nâng cấp.

## `@Public()` — công khai có chủ đích {#public--opt-in-exposure}

Mặc định, các phương thức chỉ có phạm vi nội bộ trong tiến trình.
`@Public()` đánh dấu một phương thức là có thể gọi qua RPC.

```typescript
@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(id: string): Promise<User | null> { /* exposed */ }

  @Public()
  async create(input: CreateInput): Promise<User> { /* exposed */ }

  private async hash(password: string) { /* internal — not callable */ }
}
```

Đây là một rào cản *có chủ đích*. Nhiều framework tự động công khai mọi
phương thức public; Netron thì không. Lý do là các phương thức trông ổn
khi dùng nội bộ trong tiến trình có thể trở nên nguy hiểm khi công khai
ra ngoài (các thao tác chỉ dành cho nội bộ, phương thức hỗ trợ bỏ qua
bước kiểm tra hợp lệ, các route đã lỗi thời). `@Public()` đòi hỏi một
quyết định rõ ràng cho từng phương thức.

## Bộ mô tả dịch vụ {#service-descriptors}

Khi bạn đăng ký một class `@Service`, Netron trích xuất *siêu dữ liệu
dịch vụ* (*service metadata*) — một bản ghi được tạo từ các design type
của `reflect-metadata`:

```typescript
{
  name:    'users',
  version: '1.0.0',
  methods: {
    findById: {
      type:      'Promise',                 // design:returntype name
      arguments: [{ index: 0, type: 'String' }],
    },
    create: { /* … */ },
  },
  properties: { /* @Public properties, if any */ },
}
```

(Reflection chỉ ghi lại *tên kiểu* tại runtime, không phải schema đầy đủ
— ví dụ `Promise`, `String`, `Object`. Các tham số kiểu generic bị xóa bỏ.)

Siêu dữ liệu này là thứ mà `queryInterface<T>()` dựa vào để phân giải.
Tham số generic `<T>` là interface TypeScript của bạn được cung cấp ở
phía client; đường truyền mang theo siêu dữ liệu ở trên.

Siêu dữ liệu bộ mô tả được decorator `@Service` gắn lên class (thông qua
`reflect-metadata`) và được đọc lại khi dịch vụ được công khai. Có thể
truy cập local peer thông qua instance `Netron` đang chạy:

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### Hợp đồng định kiểu dùng chung — `ServiceDescriptor.of<T>` {#shared-service-descriptor}

Thay vì lặp lại tên chuỗi và generic phía client ở cả hai đầu, hãy định
nghĩa một `ServiceDescriptor` dùng chung trong một gói hợp đồng bằng
`@omnitron-dev/netron-protocol` rồi truyền nó vào `@Service(...)` trên
server và `client.service(...)` / `client.invoke(...)` trên các client
trình duyệt và React:

```typescript
import { ServiceDescriptor } from '@omnitron-dev/netron-protocol';
import { Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { getCurrentInvocationContext } from '@omnitron-dev/titan/netron';

export interface CatalogContract {
  read(id: string): Promise<{ id: string; caller?: string }>;
}

export const CatalogServiceDesc = ServiceDescriptor.of<CatalogContract>('Catalog', '1.0.0');

@Service(CatalogServiceDesc)
export class CatalogService implements CatalogContract {
  @Public()
  async read(id: string) {
    const inv = getCurrentInvocationContext();
    return { id, caller: inv?.auth?.userId };
  }
}
```

Bên trong bất kỳ handler `@Public()` nào, hãy gọi `getCurrentInvocationContext()`
từ `@omnitron-dev/titan/netron` để kiểm tra `serviceName`, `methodName`,
`requestId`, `peerId`, `transport` đang hoạt động và ngữ cảnh `auth` đã
xác minh mà không cần tạo thêm parameter decorator.

Console của Omnitron cũng công khai siêu dữ liệu tương tự thông qua dịch
vụ operator.

## Chọn phiên bản dịch vụ {#selecting-a-service-version}

Các giao thức truyền tải HTTP và kết nối bền vững của Netron phân giải
tên giống hệt nhau. Một bản công khai không có phiên bản khớp chính xác
như `orders` được ưu tiên hơn `orders@2.0.0` khi bên gọi yêu cầu
`orders`. Nếu không tồn tại bản công khai không có phiên bản, một yêu
cầu không kèm phiên bản sẽ chọn phiên bản ngữ nghĩa (semantic version)
hợp lệ cao nhất. Yêu cầu chỉ định rõ `orders@1.0.0` bắt buộc phải có
đúng bản công khai đó; nó không bao giờ quay về phiên bản khác. Thứ tự
đăng ký không làm thay đổi quyết định này. Việc gỡ bỏ một bản công khai
vẫn giữ nguyên khả năng truy cập các phiên bản còn lại. Hãy sử dụng phiên
bản tường minh khi ứng dụng phụ thuộc vào một hợp đồng truyền tải cụ thể.

## Các peer {#peers}

Mô hình runtime của Netron có hai loại peer:

- **`LocalPeer`** — đại diện cho tiến trình hiện tại. Sở hữu tập hợp các
  dịch vụ đã đăng ký. Mỗi `Application` có một instance.
- **`RemotePeer`** — một proxy trỏ tới tiến trình khác. Các lời gọi trên
  proxy được đóng gói thành các gói tin RPC.

Có thể truy cập `LocalPeer` của ứng dụng qua
`app.netron?.getLocalPeer()`. Bạn hiếm khi tương tác trực tiếp với nó —
framework tự động kết nối các dịch vụ thay cho bạn.

`RemotePeer` là góc nhìn phía client. `netron.connect(address)` trả về
một `RemotePeer`; bạn lấy proxy đã định kiểu thông qua phương thức
`queryInterface<T>('name@version')` của nó.

## Gọi cục bộ so với gọi từ xa — cùng một mã nguồn {#local-vs-remote-calls--the-same-code}

Một dịch vụ trong cùng tiến trình có thể được gọi như một phương thức
thông thường — không cần qua RPC:

```typescript
@Service('orders@1.0.0')
class OrdersService {
  constructor(private readonly users: UsersService) {}

  @Public()
  async create(userId: string, items: Item[]) {
    const user = await this.users.findById(userId);   // direct method call
    if (!user) throw Errors.notFound('user', userId);
    // …
  }
}
```

Framework phát hiện rằng `users` là một provider cục bộ và định tuyến
trực tiếp các lời gọi. Không tuần tự hóa, không truyền tải mạng, không
middleware. Cùng đoạn mã đó khi gọi từ bên ngoài tiến trình sẽ đi qua
đường truyền mạng.

Điều này có nghĩa là **bạn viết các dịch vụ theo cùng một cách bất kể
chúng được gọi từ đâu**. Việc tối ưu hóa giữa gọi qua mạng và gọi cục bộ
hoàn toàn diễn ra ngầm.

## Nhiều dịch vụ trong một class? Không. {#multiple-services-per-class-no}

Một class = một dịch vụ = một định danh. Nếu một class chứa các phương
thức thuộc về các dịch vụ khác nhau, hãy tách nó thành hai class.

Đây là thiết kế có chủ đích. Việc gom các phương thức không liên quan
vào cùng một dịch vụ làm hợp đồng truyền tải thiếu nhất quán và khiến
việc quản lý phiên bản trở nên phức tạp.

## Decorator ở cấp độ dịch vụ {#service-level-decorators}

Bên cạnh các decorator ở cấp phương thức, bạn có thể áp dụng `@Auth` ở
cấp **class** — khi đó nó sẽ bao phủ mọi phương thức `@Public` trên
class đó:

```typescript
import { Service, Public, Auth } from '@omnitron-dev/titan/decorators';

@Service('orders@1.0.0')
@Auth({ scopes: ['orders:read'] })                    // class-level auth
class OrdersService {
  @Public() async list() { /* … */ }
  @Public() async get(id: string) { /* … */ }
  @Public()
  @Auth({ scopes: ['orders:write'] })                 // override for this method
  async create(input: CreateInput) { /* … */ }
}
```

`@Auth` ở cấp phương thức sẽ **ghi đè** cấu hình ở cấp class cho phương
thức đó (dùng các cờ `inherit` / `override` trên `AuthConfig` để kiểm
soát chi tiết hơn). Để cho phép truy cập ẩn danh ở một phương thức, hãy
khai báo `@Auth({ allowAnonymous: true })`.

> `@Auth` là decorator duy nhất kết hợp theo cách này ở cấp class.
> `@RateLimit`, `@Cache` và các tùy chọn khác của `@Public` chỉ áp dụng ở
> cấp phương thức.

## Các anti-pattern {#anti-patterns}

- **Trạng thái dịch vụ có thể thay đổi (mutable state).** Các dịch vụ
  singleton được dùng chung giữa nhiều lời gọi. Trạng thái lưu trong
  `this` là trạng thái dùng chung, kéo theo mọi rủi ro về đồng thời
  (concurrency). Chỉ giữ các tham chiếu (cơ sở dữ liệu, bộ nhớ đệm, cấu
  hình) trong trạng thái instance của dịch vụ; trạng thái cho từng lời
  gọi nên đặt trong biến cục bộ của phương thức hoặc ngữ cảnh có phạm
  vi `Request`.
- **Gắn `@Public` cho phương thức private.** Phương thức private không
  được thiết kế để gọi từ bên ngoài. Nếu bạn cần một phương thức công
  khai, hãy đổi tên nó và đưa nó thành một phần của hợp đồng.
- **Trộn lẫn danh tính dịch vụ trong một class.** "UsersService" và
  "AdminService" nên là hai class riêng biệt, ngay cả khi chúng dùng
  chung các hàm hỗ trợ. Hợp đồng truyền tải được xác định theo từng class.
- **Bỏ qua phiên bản.** `@Service('users')` sẽ để **trống** phiên bản
  (tên đầy đủ chỉ là `users`, chứ không phải `users@1.0.0`). Đó là một
  danh tính hợp lệ, nhưng khi đó client sẽ phân giải `'users'` mà không có
  ghim phiên bản. Hãy luôn ghi phiên bản một cách tường minh.
