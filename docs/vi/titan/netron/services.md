---
sidebar_position: 1
id: "vi/titan/netron/services"
slug: "/vi/docs/titan/netron/services"
title: "Dịch vụ"
description: "@Service, @Public, bộ mô tả dịch vụ và các peer."
locale: "vi"
canonicalId: "titan/netron/services"
canonicalSha256: "7f4d298b51d69b57"
---

# Dịch vụ {#services}

Một dịch vụ Netron là một lớp TypeScript được framework liên kết với một
định danh có tên và phiên bản trên đường truyền (wire).

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

Định danh có dạng `name@semver`. Kết hợp lại, chúng tạo thành
*danh tính công khai* của dịch vụ — thứ mà client truyền vào `queryInterface`.

Phiên bản là một phần của danh tính, không phải chi tiết triển khai.
`users@1.0.0` và `users@2.0.0` là **hai dịch vụ riêng biệt**, có thể
cùng tồn tại trên một ứng dụng, công bố các chữ ký phương thức khác nhau và được
gọi bởi các client ghim cố định vào phiên bản này hoặc phiên bản kia.

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

Đây là cách chuẩn mực để quản lý phiên bản API. Client ghim vào
phiên bản mà nó được viết cho; server có thể chạy song song nhiều phiên bản
cho đến khi các client di chuyển sang phiên bản mới.

## `@Public()` — chủ động mở quyền truy cập {#public--opt-in-exposure}

Theo mặc định, các phương thức chỉ có phạm vi nội bộ trong tiến trình. `@Public()` đánh dấu một
phương thức là có thể gọi qua RPC.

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

Đây là một điểm cản *có chủ đích*. Nhiều framework tự động công bố mọi
phương thức public; Netron thì không. Lý do là các phương thức
trông bình thường bên trong tiến trình có thể trở nên nguy hiểm khi công bố ra ngoài
(các thao tác chỉ dùng nội bộ, phương thức trợ giúp bỏ qua kiểm tra hợp lệ,
hoặc các route đã lỗi thời). `@Public()` yêu cầu bạn phải đưa ra quyết định rõ ràng cho từng
phương thức.

## Bộ mô tả dịch vụ {#service-descriptors}

Khi bạn đăng ký một lớp `@Service`, Netron sẽ trích xuất *siêu dữ liệu
dịch vụ* — một bản ghi được tạo từ các design type của `reflect-metadata`:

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

(Reflection chỉ ghi lại *tên kiểu* lúc runtime, không phải toàn bộ schema — ví dụ:
`Promise`, `String`, `Object`. Các tham số kiểu generic sẽ bị xóa bỏ.)

Siêu dữ liệu này là thứ mà `queryInterface<T>()` dùng để phân giải.
Generic `<T>` là interface TypeScript của bạn được cung cấp ở phía client;
còn dữ liệu truyền trên đường truyền sẽ mang siêu dữ liệu ở trên.

Siêu dữ liệu của bộ mô tả được gắn lên lớp bởi decorator `@Service`
(thông qua `reflect-metadata`) và được đọc lại khi dịch vụ được
công bố. Local peer có thể được truy cập thông qua thực thể `Netron`
đang chạy:

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

Bảng điều khiển Omnitron cũng công bố siêu dữ liệu tương tự thông qua dịch vụ
operator.

## Chọn phiên bản dịch vụ {#selecting-a-service-version}

Các transport HTTP và persistent của Netron phân giải tên theo cùng một cách. Một bản công bố
chính xác không có phiên bản như `orders` sẽ được ưu tiên hơn `orders@2.0.0`
khi bên gọi yêu cầu `orders`. Nếu không tồn tại bản công bố không có phiên bản nào, một
yêu cầu không chỉ định phiên bản sẽ chọn phiên bản ngữ nghĩa (semantic version) hợp lệ cao nhất. Một yêu cầu tường minh
cho `orders@1.0.0` đòi hỏi chính xác bản công bố đó; nó sẽ không bao giờ quay về
phiên bản khác. Thứ tự đăng ký không làm thay đổi quyết định này.
Việc gỡ bỏ một bản công bố vẫn giữ các phiên bản còn lại khả dụng. Hãy sử dụng phiên bản tường minh
khi ứng dụng phụ thuộc vào một hợp đồng đường truyền cụ thể.

## Các peer {#peers}

Mô hình runtime của Netron có hai loại peer:

- **`LocalPeer`** — đại diện cho tiến trình hiện tại. Sở hữu tập hợp các
  dịch vụ đã đăng ký. Mỗi `Application` có một thể hiện.
- **`RemotePeer`** — một proxy trỏ tới tiến trình khác. Các lời gọi trên proxy
  sẽ được đóng gói thành các gói tin RPC.

`LocalPeer` của ứng dụng có thể được truy cập qua
`app.netron?.getLocalPeer()`. Bạn hiếm khi phải tương tác trực tiếp với nó —
framework tự động kết nối các dịch vụ thay cho bạn.

`RemotePeer` là góc nhìn ở phía client. `netron.connect(address)`
trả về một thể hiện của nó; bạn lấy proxy có kiểu dữ liệu thông qua
`queryInterface<T>('name@version')`.

## Gọi nội bộ vs gọi từ xa — cùng một đoạn mã {#local-vs-remote-calls--the-same-code}

Một dịch vụ trong cùng tiến trình có thể được gọi như một phương thức thông thường —
không cần qua RPC:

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

Framework phát hiện rằng `users` là một provider nội bộ và định tuyến
lời gọi trực tiếp. Không tuần tự hóa, không transport, không middleware. Cùng
đoạn mã đó khi gọi từ bên ngoài tiến trình sẽ đi qua đường truyền.

Điều này có nghĩa là **bạn viết các dịch vụ theo cùng một cách bất kể chúng
được gọi từ đâu**. Cơ chế tối ưu hóa giữa gọi qua đường truyền và gọi nội bộ hoàn toàn vô hình với mã nguồn.

## Nhiều dịch vụ trong một lớp? Không. {#multiple-services-per-class-no}

Một lớp = một dịch vụ = một định danh. Nếu một lớp chứa các phương thức
thuộc về các dịch vụ khác nhau, hãy tách nó thành hai lớp.

Đây là thiết kế có chủ đích. Việc gộp các phương thức không liên quan vào một dịch vụ làm cho
hợp đồng đường truyền kém mạch lạc và khiến việc quản lý phiên bản trở nên phức tạp hơn.

## Các decorator ở cấp độ dịch vụ {#service-level-decorators}

Bên cạnh các decorator ở cấp độ phương thức, bạn có thể áp dụng `@Auth` ở
cấp độ **lớp** — khi đó nó sẽ bao phủ mọi phương thức `@Public` trên lớp đó:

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

`@Auth` ở cấp độ phương thức sẽ **ghi đè** cấu hình cấp độ lớp đối với
phương thức đó (sử dụng các cờ `inherit` / `override` trên `AuthConfig` để
kiểm soát chi tiết hơn). Để cho phép truy cập ẩn danh trên một phương thức, hãy khai báo
`@Auth({ allowAnonymous: true })`.

> `@Auth` là decorator duy nhất kết hợp theo cách này ở cấp độ
> lớp. `@RateLimit`, `@Cache` và các tùy chọn khác của `@Public` chỉ áp dụng
> ở cấp độ phương thức.

## Các mẫu thiết kế cần tránh {#anti-patterns}

- **Trạng thái dịch vụ có thể thay đổi.** Các dịch vụ singleton được dùng chung giữa
  các lời gọi. Trạng thái lưu trên `this` là trạng thái dùng chung, kéo theo toàn bộ
  các rủi ro về tranh chấp đồng thời. Chỉ lưu các tham chiếu trên trạng thái thực thể dịch vụ
  (cơ sở dữ liệu, cache, cấu hình); trạng thái theo từng lời gọi thuộc về
  biến cục bộ trong phương thức hoặc ngữ cảnh có phạm vi `Request`.
- **Gắn decorator `@Public` cho các phương thức private.** Các phương thức private
  không được thiết kế để gọi từ bên ngoài. Nếu bạn cần một phương thức công khai,
  hãy đổi tên nó và biến nó thành một phần của hợp đồng dịch vụ.
- **Trộn lẫn danh tính dịch vụ trong cùng một lớp.** "UsersService" và
  "AdminService" phải là hai lớp riêng biệt, ngay cả khi chúng dùng chung các hàm trợ giúp.
  Hợp đồng đường truyền được xác định theo từng lớp.
- **Bỏ qua phiên bản.** `@Service('users')` để trống phần phiên bản
  (tên đầy đủ chỉ là `users`, không phải `users@1.0.0`).
  Đó vẫn là một danh tính hợp lệ, nhưng khi đó client sẽ phân giải `'users'` mà không có
  ghim phiên bản. Luôn luôn ghi rõ phiên bản tường minh.
