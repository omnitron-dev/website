---
sidebar_position: 1
id: "vi/titan/netron/services"
slug: "/vi/docs/titan/netron/services"
title: "Dịch vụ"
description: "@Service, @Public, bộ mô tả dịch vụ và các peer."
locale: "vi"
canonicalId: "titan/netron/services"
canonicalSha256: "bf43f26276eca9bc"
---

# Dịch vụ {#services}

Một dịch vụ Netron là một lớp TypeScript được framework gắn kết với một
định danh có tên và phiên bản trên đường truyền (wire).

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

Định danh có dạng `name@semver`. Chúng kết hợp với nhau để tạo thành
*danh tính công khai* (public identity) của dịch vụ — thứ mà client truyền vào `queryInterface`.

Phiên bản là một phần của danh tính, không phải chi tiết triển khai.
`users@1.0.0` và `users@2.0.0` là **hai dịch vụ riêng biệt**, có thể
cùng tồn tại trên một ứng dụng, cung cấp các chữ ký phương thức khác nhau, và được
gọi bởi các client gắn cố định vào phiên bản tương ứng.

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

Đây là cách chuẩn mực để quản lý phiên bản API. Client gắn cố định với
phiên bản mà chúng được viết cho; server có thể chạy song song nhiều phiên bản
cho đến khi client hoàn tất nâng cấp.

## `@Public()` — công khai có chủ đích {#public--opt-in-exposure}

Mặc định các phương thức đều ở trạng thái riêng tư trong tiến trình. `@Public()` đánh dấu một
phương thức có thể được gọi qua RPC.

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

Đây là một rào cản *có chủ ý*. Nhiều framework tự động công khai mọi
phương thức public; Netron thì không. Lý do là: các phương thức trông ổn
bên trong tiến trình có thể trở nên nguy hiểm khi bị công khai ra ngoài
(các tác vụ chỉ dùng nội bộ, các phương thức trợ giúp bỏ qua bước xác thực,
hoặc các route đã lỗi thời). `@Public()` đòi hỏi một quyết định rõ ràng cho từng
phương thức.

## Bộ mô tả dịch vụ {#service-descriptors}

Khi bạn đăng ký một lớp `@Service`, Netron trích xuất *siêu dữ liệu
dịch vụ* (service metadata) — một bản ghi được dựng từ các kiểu thiết kế của `reflect-metadata`:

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

(Reflection chỉ ghi lại *tên kiểu* tại runtime, chứ không phải toàn bộ schema — ví dụ:
`Promise`, `String`, `Object`. Các tham số kiểu generic sẽ bị xóa bỏ.)

Siêu dữ liệu này chính là thứ mà `queryInterface<T>()` phân giải dựa vào.
Generic `<T>` là interface TypeScript của bạn, được cung cấp ở phía client;
đường truyền chỉ mang theo siêu dữ liệu ở trên.

Siêu dữ liệu của bộ mô tả được gắn lên lớp bởi decorator `@Service`
(thông qua `reflect-metadata`) và được đọc lại khi dịch vụ được
công khai. Peer cục bộ có thể truy cập thông qua thực thể `Netron`
đang chạy:

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### Hợp đồng kiểu dùng chung — `ServiceDescriptor.of<T>` {#shared-service-descriptor}

Thay vì lặp lại tên chuỗi và các kiểu generic phía client ở cả hai đầu, hãy định nghĩa
một `ServiceDescriptor` dùng chung trong một gói hợp đồng (contract package) bằng
`@omnitron-dev/netron-protocol` và truyền nó vào `@Service(...)` trên server
cũng như `client.service(...)` / `client.invoke(...)` trên các client trình duyệt và React:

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

Bên trong bất kỳ trình xử lý `@Public()` nào, hãy gọi `getCurrentInvocationContext()` từ
`@omnitron-dev/titan/netron` để kiểm tra `serviceName`, `methodName`,
`requestId`, `peerId`, `transport` hiện tại và ngữ cảnh `auth` đã xác minh mà không cần
tạo thêm các decorator cho tham số.

Console của Omnitron cũng cung cấp cùng siêu dữ liệu này thông qua dịch vụ
operator.

## Chọn phiên bản dịch vụ {#selecting-a-service-version}

Các transport Netron qua HTTP và kết nối bền vững phân giải tên giống hệt nhau. Một bản
phát hành không gắn phiên bản khớp chính xác như `orders` được ưu tiên hơn `orders@2.0.0`
khi bên gọi yêu cầu `orders`. Nếu không có bản phát hành không gắn phiên bản nào, một
yêu cầu không chỉ định phiên bản sẽ chọn phiên bản ngữ nghĩa (semantic version) hợp lệ cao nhất. Một yêu cầu
chỉ định rõ `orders@1.0.0` đòi hỏi đúng bản phát hành đó; nó không bao giờ quay về
phiên bản khác. Thứ tự đăng ký không làm thay đổi quyết định này.
Việc gỡ bỏ một bản phát hành vẫn giữ nguyên các phiên bản khác khả dụng. Hãy sử dụng
phiên bản tường minh khi ứng dụng phụ thuộc vào một hợp đồng đường truyền cụ thể.

## Các peer {#peers}

Mô hình runtime của Netron có hai loại peer:

- **`LocalPeer`** — đại diện cho tiến trình hiện tại. Sở hữu tập hợp các
  dịch vụ đã đăng ký. Mỗi `Application` có một `LocalPeer`.
- **`RemotePeer`** — một proxy trỏ tới tiến trình khác. Các lời gọi trên proxy
  được đóng gói (marshal) thành các gói RPC.

`LocalPeer` của ứng dụng có thể truy cập qua
`app.netron?.getLocalPeer()`. Bạn hiếm khi cần tương tác trực tiếp với nó —
framework tự kết nối các dịch vụ thay cho bạn.

`RemotePeer` là góc nhìn phía client. `netron.connect(address)`
trả về một `RemotePeer`; bạn lấy proxy có định kiểu thông qua phương thức
`queryInterface<T>('name@version')` của nó.

## Gọi cục bộ so với gọi từ xa — cùng một mã nguồn {#local-vs-remote-calls--the-same-code}

Một dịch vụ trong cùng tiến trình có thể được gọi như một phương thức thông thường —
không liên quan đến RPC:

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
lời gọi trực tiếp. Không tuần tự hóa (serialisation), không transport, không middleware. Cùng
đoạn mã đó khi gọi từ bên ngoài tiến trình sẽ đi qua đường truyền.

Điều này có nghĩa là **bạn viết dịch vụ theo cùng một cách bất kể chúng được
gọi từ đâu**. Việc tối ưu giữa gọi qua đường truyền hay gọi cục bộ diễn ra hoàn toàn ẩn danh.

## Nhiều dịch vụ trên một lớp? Không. {#multiple-services-per-class-no}

Một lớp = một dịch vụ = một định danh. Nếu một lớp có các phương thức
thuộc về các dịch vụ khác nhau, hãy tách nó thành hai lớp.

Đây là thiết kế có chủ đích. Việc gộp các phương thức không liên quan vào một dịch vụ làm
hợp đồng đường truyền kém mạch lạc và khiến việc quản lý phiên bản trở nên phức tạp.

## Phân quyền cấp dịch vụ so với cấp phương thức {#service-level-decorators}

`@Service` phát hiện các trường thực thể `@Public()` từ siêu dữ liệu prototype
(`netron:public-fields`) mà không cần khởi tạo lớp tại thời điểm import, và
các lớp con kế thừa cũng như có thể ghi đè siêu dữ liệu trường mà không làm biến đổi lớp
cha của chúng. Các tác vụ đường truyền lõi của Netron (`CORE_TASK_*`) được đăng ký với tên đường truyền
tường minh (`TaskManager.addTask(fn, wireName)`), vì vậy quá trình minification không bao giờ làm hỏng việc định tuyến.

`@Auth(...)` **chỉ là decorator cấp phương thức** trong `v0.4.45` — nó không
biên dịch trên khai báo lớp, và trình phân quyền phương thức của Netron không bao giờ đọc
siêu dữ liệu `@Auth` cấp lớp (hay `AuthConfig.inherit` / `override`). Hãy khai báo
`@Auth(...)` (hoặc `@Public({ auth: ... })`) trên từng phương thức `@Public()` được công khai:

```typescript
import { Service, Public, Auth } from '@omnitron-dev/titan/decorators';

@Service('orders@1.0.0')
class OrdersService {
  @Public()
  @Auth({ scopes: ['orders:read'] })
  async list() { /* … */ }

  @Public()
  @Auth({ scopes: ['orders:read'] })
  async get(id: string) { /* … */ }

  @Public()
  @Auth({ scopes: ['orders:write'] })
  async create(input: CreateInput) { /* … */ }
}
```

Đối với các quy tắc mặc định trên toàn bộ dịch vụ áp dụng cho mọi phương thức (kèm tùy chọn
ghi đè theo từng phương thức thông qua `methodACL.__override`), hãy đăng ký một ACL dịch vụ trên
`AuthorizationManager` và bật `authDefaultDeny: true` để mọi phương thức thiếu
chính sách hoặc ACL tường minh đều tự động từ chối (fail closed). Xem
[Xác thực](./authentication.md#class-level-vs-method-level).

> `@RateLimit`, `@Cache`, và các tùy chọn của `@Public` cũng chỉ áp dụng ở cấp phương thức
> (và lưu ý rằng `@RateLimit` / `@Cache` từ `@omnitron-dev/titan/decorators`
> chỉ lưu trữ siêu dữ liệu — xem [RPC Middleware](./middleware.md#per-method-policy-via-decorators)).

## Các anti-pattern {#anti-patterns}

- **Trạng thái dịch vụ có thể thay đổi (mutable).** Các dịch vụ singleton được dùng chung giữa
  các lời gọi. Trạng thái lưu trong `this` là trạng thái dùng chung, kéo theo toàn bộ
  các rủi ro đồng thời (concurrency). Chỉ giữ các tham chiếu trong trạng thái thực thể dịch vụ
  (cơ sở dữ liệu, cache, cấu hình); trạng thái theo từng lời gọi thuộc về
  các biến cục bộ trong phương thức hoặc ngữ cảnh phạm vi `Request`.
- **Gắn decorator `@Public` cho phương thức private.** Các phương thức private không
  được thiết kế để gọi từ bên ngoài. Nếu bạn cần một phương thức công khai,
  hãy đổi tên nó và đưa nó vào hợp đồng dịch vụ.
- **Trộn lẫn danh tính dịch vụ trong một lớp.** "UsersService" và
  "AdminService" phải là hai lớp riêng biệt, ngay cả khi chúng dùng chung các hàm trợ giúp.
  Hợp đồng đường truyền gắn theo từng lớp.
- **Bỏ qua phiên bản.** `@Service('users')` để trống phần phiên bản
  (tên đầy đủ chỉ là `users`, chứ không phải `users@1.0.0`).
  Đó vẫn là một danh tính hợp lệ, nhưng client khi đó sẽ phân giải `'users'` mà không
  gắn cố định phiên bản. Luôn ghi rõ phiên bản tường minh.
