---
sidebar_position: 1
id: "vi/titan/netron/services"
slug: "/vi/docs/titan/netron/services"
title: "Dịch vụ"
description: "@Service, @Public, bộ mô tả dịch vụ và các peer."
locale: "vi"
canonicalId: "titan/netron/services"
canonicalSha256: "1e78784c7ff36bd8"
---

# Dịch vụ {#services}

Một dịch vụ Netron là một class TypeScript mà framework gắn với một định danh có tên và phiên bản trên đường truyền (wire).

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

Định danh có dạng `name@semver`. Kết hợp lại, chúng tạo nên *danh tính công khai* (public identity) của dịch vụ — thứ mà client truyền vào `queryInterface`.

Phiên bản là một phần của danh tính, không phải chi tiết triển khai. `users@1.0.0` và `users@2.0.0` là **hai dịch vụ tách biệt**, có thể cùng tồn tại trong một ứng dụng, cung cấp các chữ ký phương thức khác nhau, và được gọi bởi các client gắn cố định với phiên bản này hoặc phiên bản kia.

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

Đây là cách chuẩn mực để quản lý phiên bản API. Client gắn với phiên bản mà chúng được viết cho; server có thể chạy song song nhiều phiên bản cho đến khi các client hoàn tất nâng cấp.

## `@Public()` — công khai theo cơ chế chủ động {#public--opt-in-exposure}

Mặc định, các phương thức chỉ mang tính riêng tư trong nội bộ tiến trình. `@Public()` đánh dấu một phương thức là có thể gọi qua RPC.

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

Đây là một điểm ma sát *có chủ đích*. Nhiều framework tự động công khai mọi phương thức public; Netron thì không. Lý do là các phương thức trông ổn khi gọi trong nội bộ tiến trình có thể trở nên nguy hiểm khi phơi bày ra ngoài (các thao tác chỉ dùng nội bộ, phương thức trợ giúp bỏ qua bước xác thực đầu vào, hoặc các route đã lỗi thời). `@Public()` buộc bạn phải đưa ra quyết định rõ ràng cho từng phương thức.

## Bộ mô tả dịch vụ {#service-descriptors}

Khi bạn đăng ký một class `@Service`, Netron trích xuất *metadata dịch vụ* — một bản ghi được dựng từ các design type của `reflect-metadata`:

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

(Reflection ghi lại *tên kiểu* tại runtime, chứ không phải toàn bộ schema — ví dụ `Promise`, `String`, `Object`. Các tham số kiểu generic sẽ bị xóa bỏ.)

Metadata này là cơ sở để `queryInterface<T>()` phân giải. Generic `<T>` là interface TypeScript của bạn được cung cấp ở phía client; còn trên đường truyền sẽ mang metadata nói trên.

Metadata của bộ mô tả được gắn lên class bởi decorator `@Service` (thông qua `reflect-metadata`) và được đọc lại khi dịch vụ được công khai. Peer cục bộ có thể truy cập thông qua instance `Netron` đang chạy:

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### Contract định kiểu dùng chung — `ServiceDescriptor.of<T>` {#shared-service-descriptor}

Thay vì lặp lại tên chuỗi và generic phía client ở cả hai đầu, hãy định nghĩa một `ServiceDescriptor` dùng chung trong một gói contract bằng `@omnitron-dev/netron-protocol`, rồi truyền nó vào `@Service(...)` trên server và `client.service(...)` / `client.invoke(...)` trên trình duyệt và các client React:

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

Bên trong bất kỳ handler `@Public()` nào, hãy gọi `getCurrentInvocationContext()` từ `@omnitron-dev/titan/netron` để kiểm tra `serviceName`, `methodName`, `requestId`, `peerId`, `transport` và ngữ cảnh `auth` đã xác thực đang hoạt động mà không cần tự đặt thêm parameter decorator.

Bảng điều khiển Omnitron cũng cung cấp chính metadata này thông qua dịch vụ operator.

## Chọn phiên bản dịch vụ {#selecting-a-service-version}

Các transport Netron qua HTTP và kết nối bền vững (persistent) phân giải tên giống hệt nhau. Một bản công bố chính xác không gắn phiên bản như `orders` được ưu tiên hơn `orders@2.0.0` khi bên gọi yêu cầu `orders`. Nếu không có bản công bố không gắn phiên bản nào tồn tại, một yêu cầu không chỉ rõ phiên bản sẽ chọn semantic version hợp lệ cao nhất. Một yêu cầu tường minh cho `orders@1.0.0` bắt buộc phải có đúng bản công bố đó; nó không bao giờ fallback sang phiên bản khác. Thứ tự đăng ký không làm thay đổi quyết định này. Việc gỡ bỏ một bản công bố vẫn giữ nguyên khả năng truy cập các phiên bản còn lại. Hãy dùng phiên bản tường minh khi một ứng dụng phụ thuộc vào một wire contract cụ thể.

## Peer {#peers}

Mô hình runtime của Netron có hai loại peer:

- **`LocalPeer`** — đại diện cho tiến trình hiện tại. Sở hữu tập các dịch vụ đã đăng ký. Mỗi `Application` có một `LocalPeer`.
- **`RemotePeer`** — một proxy trỏ tới tiến trình khác. Các lời gọi trên proxy được đóng gói thành các gói tin RPC.

`LocalPeer` của ứng dụng có thể truy cập qua `app.netron?.getLocalPeer()`. Bạn hiếm khi tương tác trực tiếp với nó — framework tự động kết nối các dịch vụ thay cho bạn.

`RemotePeer` là góc nhìn từ phía client. `netron.connect(address)` trả về một `RemotePeer`; bạn lấy proxy định kiểu thông qua `queryInterface<T>('name@version')`.

## Gọi cục bộ so với gọi từ xa — cùng một đoạn mã {#local-vs-remote-calls--the-same-code}

Một dịch vụ nằm trong cùng tiến trình có thể được gọi như một phương thức bình thường — không cần thông qua RPC:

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

Framework phát hiện `users` là một provider cục bộ và định tuyến trực tiếp lời gọi. Không tuần tự hóa (serialisation), không transport, không middleware. Cùng đoạn mã đó khi gọi từ bên ngoài tiến trình sẽ đi qua đường truyền.

Điều này có nghĩa là **bạn viết các dịch vụ theo cùng một cách bất kể chúng được gọi từ đâu**. Tối ưu hóa giữa gọi qua đường truyền và gọi cục bộ là hoàn toàn trong suốt.

## Nhiều dịch vụ trong một class? Không. {#multiple-services-per-class-no}

Một class = một dịch vụ = một định danh. Nếu một class có các phương thức thuộc về những dịch vụ khác nhau, hãy tách nó thành hai class.

Đây là thiết kế có chủ đích. Việc gom các phương thức không liên quan vào cùng một dịch vụ làm wire contract thiếu mạch lạc và khiến việc quản lý phiên bản trở nên phức tạp.

## Phân quyền cấp dịch vụ so với cấp phương thức {#service-level-decorators}

`@Auth(...)` **chỉ là decorator cấp phương thức** trong `v0.4.43` — nó không biên dịch được trên khai báo class, và bộ phân quyền phương thức của Netron cũng không bao giờ đọc metadata `@Auth` cấp class (hay `AuthConfig.inherit` / `override`). Hãy khai báo `@Auth(...)` (hoặc `@Public({ auth: ... })`) trên từng phương thức `@Public()` được công khai:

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

Để áp dụng các quy tắc mặc định trên toàn dịch vụ cho mọi phương thức (kèm ghi đè tùy chọn theo từng phương thức qua `methodACL.__override`), hãy đăng ký một service ACL trên `AuthorizationManager` và bật `authDefaultDeny: true` để bất kỳ phương thức nào thiếu chính sách hoặc ACL tường minh đều bị từ chối mặc định (fail closed). Xem [Xác thực](./authentication.md#class-level-vs-method-level).

> `@RateLimit`, `@Cache`, và các tùy chọn của `@Public` cũng chỉ hoạt động ở cấp phương thức (và lưu ý rằng `@RateLimit` / `@Cache` từ `@omnitron-dev/titan/decorators` chỉ lưu metadata — xem [RPC Middleware](./middleware.md#per-method-policy-via-decorators)).

## Các anti-pattern cần tránh {#anti-patterns}

- **Trạng thái dịch vụ có thể thay đổi (mutable state).** Các dịch vụ singleton được dùng chung giữa nhiều lời gọi. Trạng thái lưu trong `this` là trạng thái dùng chung, kéo theo mọi rủi ro về đồng thời (concurrency). Hãy giữ trạng thái trên instance dịch vụ ở mức các tham chiếu (cơ sở dữ liệu, cache, cấu hình); trạng thái theo từng lời gọi thuộc về biến cục bộ trong phương thức hoặc ngữ cảnh theo phạm vi `Request`.
- **Gắn `@Public` cho các phương thức riêng tư.** Các phương thức riêng tư không được thiết kế để gọi từ bên ngoài. Nếu bạn cần một phương thức công khai, hãy đổi tên nó và đưa nó thành một phần của contract.
- **Trộn lẫn nhiều danh tính dịch vụ trong một class.** "UsersService" và "AdminService" nên là hai class riêng biệt, ngay cả khi chúng dùng chung các hàm trợ giúp. Wire contract được gắn theo từng class.
- **Bỏ qua phiên bản.** `@Service('users')` để **trống** phần phiên bản (tên đầy đủ chỉ là `users`, không phải `users@1.0.0`). Đó vẫn là một danh tính hợp lệ, nhưng client khi đó sẽ phân giải `'users'` mà không gắn chặt phiên bản. Luôn ghi rõ phiên bản tường minh.
