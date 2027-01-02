---
sidebar_position: 1
id: "vi/titan/netron/services"
slug: "/vi/docs/titan/netron/services"
title: "Dịch vụ"
description: "@Service, @Public, bộ mô tả dịch vụ và các peer."
locale: "vi"
canonicalId: "titan/netron/services"
canonicalSha256: "057a6905ff1fb17d"
---

# Dịch vụ {#services}

Một dịch vụ Netron là một lớp TypeScript mà framework gắn kết với một
định danh có tên và có phiên bản trên đường truyền.

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

Định danh có dạng `name@semver`. Cả hai kết hợp lại tạo thành *danh tính
công khai* (public identity) của dịch vụ — giá trị mà client truyền vào
`queryInterface`.

Phiên bản là một phần của danh tính, không phải chi tiết triển khai.
`users@1.0.0` và `users@2.0.0` là **các dịch vụ riêng biệt**, có thể
cùng tồn tại trên một ứng dụng, công khai các chữ ký phương thức khác nhau,
và được gọi bởi các client ghim vào phiên bản tương ứng.

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

> **Yêu cầu class-token cho việc tự động công khai:** `ServiceExposer` kiểm tra
> `container.has(serviceClass)` khi gắn kết các lớp `@Service` vào `LocalPeer`.
> Hãy đăng ký mọi lớp `@Service` được tự động công khai dưới chính class token của nó
> (ví dụ `providers: [UsersServiceV1]`) — nếu lớp đó **chỉ** được đăng ký dưới một
> symbol token (`{ provide: USERS_TOKEN, useClass: UsersServiceV1 }`), cơ chế tự động
> công khai sẽ bỏ qua nó. Nếu bạn cũng muốn có một symbol token, hãy tạo bí danh cho nó bằng
> `useExisting: UsersServiceV1`.

Đây là cách chuẩn mực để quản lý phiên bản API. Client ghim vào phiên bản
mà nó được viết cho; server có thể chạy song song nhiều phiên bản cho đến khi
các client hoàn tất di chuyển.

## `@Public()` — công khai có chủ đích {#public--opt-in-exposure}

Mặc định, các phương thức chỉ có phạm vi nội bộ trong tiến trình. `@Public()`
đánh dấu một phương thức là có thể gọi qua RPC.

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

Đây là một điểm kiểm soát *có chủ đích*. Nhiều framework tự động công khai mọi
phương thức public; Netron thì không. Lý do: các phương thức trông vô hại bên trong
tiến trình có thể trở nên nguy hiểm khi bị công khai ra ngoài (các tác vụ chỉ dùng nội bộ,
phương thức hỗ trợ bỏ qua bước kiểm tra hợp lệ, các route đã lỗi thời). `@Public()`
yêu cầu một quyết định rõ ràng cho từng phương thức.

## Bộ mô tả dịch vụ {#service-descriptors}

Khi bạn đăng ký một lớp `@Service`, Netron sẽ trích xuất *siêu dữ liệu
dịch vụ* — một bản ghi được dựng từ các design type của `reflect-metadata`:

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

(Cơ chế reflection chỉ ghi lại *tên kiểu* tại runtime chứ không phải toàn bộ schema —
ví dụ `Promise`, `String`, `Object`. Các tham số kiểu generic bị xóa bỏ.)

Siêu dữ liệu này là cơ sở để `queryInterface<T>()` phân giải. Kiểu generic
`<T>` là interface TypeScript của bạn được cung cấp ở phía client;
đường truyền chỉ mang siêu dữ liệu nêu trên.

Siêu dữ liệu bộ mô tả được decorator `@Service` gắn lên lớp (thông qua
`reflect-metadata`) và được đọc lại khi dịch vụ được công khai. Local peer
có thể được truy cập thông qua thực thể `Netron` đang chạy:

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### Hợp đồng kiểu dùng chung — `ServiceDescriptor.of<T>` {#shared-service-descriptor}

Thay vì lặp lại tên chuỗi và kiểu generic phía client ở cả hai đầu, hãy định nghĩa
một `ServiceDescriptor` dùng chung trong một gói hợp đồng bằng
`@omnitron-dev/netron-protocol` rồi truyền nó vào `@Service(...)` trên server
và `client.service(...)` / `client.invoke(...)` trên các client trình duyệt và React:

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

Bên trong bất kỳ handler `@Public()` nào, hãy gọi `getCurrentInvocationContext()` từ
`@omnitron-dev/titan/netron` để kiểm tra `serviceName`, `methodName`,
`requestId`, `peerId`, `transport` đang hoạt động và ngữ cảnh `auth` đã xác minh
mà không cần tạo thêm các decorator tham số.

Console của Omnitron cũng cung cấp siêu dữ liệu tương tự thông qua operator
service.

## Chọn phiên bản dịch vụ {#selecting-a-service-version}

Các transport HTTP và persistent của Netron phân giải tên theo cách giống hệt nhau.
Một bản công bố không gắn phiên bản khớp chính xác như `orders` sẽ được ưu tiên hơn
`orders@2.0.0` khi bên gọi yêu cầu `orders`. Nếu không có bản công bố không gắn
phiên bản nào tồn tại, một yêu cầu không chỉ định phiên bản sẽ chọn phiên bản semantic
hợp lệ cao nhất. Một yêu cầu tường minh cho `orders@1.0.0` đòi hỏi đúng bản công bố đó;
nó không bao giờ quay về phiên bản khác. Thứ tự đăng ký không làm thay đổi quyết định này.
Việc gỡ bỏ một bản công bố vẫn giữ nguyên khả năng truy cập các phiên bản khác. Hãy dùng
phiên bản tường minh khi ứng dụng phụ thuộc vào một hợp đồng đường truyền cụ thể.

## Các peer {#peers}

Mô hình runtime của Netron có hai loại peer:

- **`LocalPeer`** — đại diện cho tiến trình hiện tại. Sở hữu tập các dịch vụ
  đã đăng ký. Mỗi `Application` có một thực thể.
- **`RemotePeer`** — một proxy trỏ tới tiến trình khác. Các lệnh gọi trên proxy
  sẽ được đóng gói thành các gói tin RPC.

`LocalPeer` của ứng dụng có thể truy cập qua `app.netron?.getLocalPeer()`.
Bạn hiếm khi cần tương tác trực tiếp với nó — framework sẽ tự kết nối các
dịch vụ thay cho bạn.

`RemotePeer` là góc nhìn ở phía client. `netron.connect(address)` trả về
một thực thể `RemotePeer`; bạn lấy proxy có kiểu thông qua phương thức
`queryInterface<T>('name@version')` của nó.

## Lời gọi cục bộ và từ xa — cùng một mã nguồn {#local-vs-remote-calls--the-same-code}

Một dịch vụ trong cùng tiến trình có thể được gọi như một phương thức bình thường —
không qua RPC:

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

Framework phát hiện rằng `users` là một provider cục bộ và định tuyến trực tiếp
các lời gọi. Không tuần tự hóa (serialisation), không transport, không middleware.
Cùng đoạn mã đó khi gọi từ bên ngoài tiến trình sẽ đi qua đường truyền.

Điều này có nghĩa là **bạn viết các dịch vụ theo cùng một cách bất kể chúng
được gọi từ đâu**. Sự tối ưu hóa giữa gọi qua đường truyền và gọi cục bộ là
hoàn toàn trong suốt.

## Nhiều dịch vụ trên một lớp? Không. {#multiple-services-per-class-no}

Một lớp = một dịch vụ = một định danh. Nếu một lớp có các phương thức thuộc về
các dịch vụ khác nhau, hãy tách nó thành hai lớp.

Đây là thiết kế có chủ đích. Việc gộp các phương thức không liên quan vào cùng một
dịch vụ làm hợp đồng đường truyền thiếu nhất quán và gây phức tạp cho việc quản lý phiên bản.

## Phân quyền cấp dịch vụ và cấp phương thức {#service-level-decorators}

`@Service` khám phá các trường thực thể `@Public()` từ siêu dữ liệu prototype
(`netron:public-fields`) mà không cần khởi tạo lớp tại thời điểm import, đồng thời
các lớp con kế thừa và có thể ghi đè siêu dữ liệu trường mà không làm biến đổi lớp cha.
Các tác vụ đường truyền cốt lõi của Netron (`CORE_TASK_*`) được đăng ký với tên
đường truyền tường minh (`TaskManager.addTask(fn, wireName)`), nhờ đó quá trình rút gọn
mã (minification) không bao giờ làm hỏng định tuyến.

Trong `v0.4.51`, `@Auth(...)` **chỉ là một decorator cấp phương thức** — nó không
biên dịch được trên khai báo lớp, và bộ phân quyền phương thức của Netron không bao giờ
đọc siêu dữ liệu `@Auth` cấp lớp (hay `AuthConfig.inherit` / `override`). Hãy khai báo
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

Để áp dụng các quy tắc mặc định trên toàn bộ dịch vụ cho mọi phương thức (kèm khả năng
ghi đè theo từng phương thức thông qua `methodACL.__override`), hãy đăng ký một ACL dịch vụ
trên `AuthorizationManager` và bật `authDefaultDeny: true` để mọi phương thức thiếu
chính sách hoặc ACL tường minh đều bị từ chối mặc định (fail closed). Xem
[Xác thực](./authentication.md#class-level-vs-method-level).

> `@RateLimit`, `@Cache` và các tùy chọn của `@Public` cũng chỉ áp dụng ở cấp phương thức
> (và lưu ý rằng `@RateLimit` / `@Cache` từ `@omnitron-dev/titan/decorators`
> chỉ lưu siêu dữ liệu — xem [Middleware RPC](./middleware.md#per-method-policy-via-decorators)).

## Các mẫu thiết kế cần tránh {#anti-patterns}

- **Trạng thái dịch vụ có thể thay đổi.** Các dịch vụ singleton được dùng chung giữa
  các lời gọi. Trạng thái lưu trong `this` là trạng thái dùng chung, kéo theo mọi
  rủi ro về đồng thời (concurrency). Hãy giới hạn trạng thái của thực thể dịch vụ ở
  các tham chiếu (cơ sở dữ liệu, cache, cấu hình); trạng thái theo từng lời gọi
  thuộc về biến cục bộ của phương thức hoặc ngữ cảnh phạm vi `Request`.
- **Gắn decorator `@Public` cho các phương thức private.** Các phương thức private
  không được thiết kế để gọi từ bên ngoài. Nếu bạn cần một phương thức công khai,
  hãy đổi tên nó và đưa nó vào hợp đồng dịch vụ.
- **Trộn lẫn danh tính dịch vụ trong một lớp.** "UsersService" và "AdminService"
  nên là hai lớp riêng biệt, ngay cả khi chúng dùng chung các hàm hỗ trợ.
  Hợp đồng đường truyền được xác định theo từng lớp.
- **Bỏ qua phiên bản.** `@Service('users')` để trống phần phiên bản
  (tên đầy đủ chỉ là `users`, không phải `users@1.0.0`).
  Đó là một danh tính hợp lệ, nhưng khi đó client sẽ phân giải `'users'` mà không
  ghim phiên bản. Hãy luôn ghi rõ phiên bản tường minh.
