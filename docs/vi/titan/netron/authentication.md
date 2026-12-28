---
sidebar_position: 4
id: "vi/titan/netron/authentication"
slug: "/vi/docs/titan/netron/authentication"
title: "Xác thực"
description: "Xác thực với AuthenticationManager, AuthorizationManager, BuiltInPolicies và AuthConfig."
locale: "vi"
canonicalId: "titan/netron/authentication"
canonicalSha256: "afb248ee5b81d2e0"
---

# Xác thực {#authentication}

:::info
Đây là tài liệu tham chiếu ở tầng Netron cho `AuthConfig`,
PolicyEngine và thư viện `BuiltInPolicies`. Để nắm toàn bộ bề mặt phân quyền
đầu-cuối (cú pháp quyền, ghi đè theo từng người dùng, cầu nối RLS,
kiểm toán), hãy bắt đầu tại
[Xác thực & Phân quyền](../../auth/index.md). Với các decorator mặt tiền
ở cấp cao hơn được biên dịch sang dạng `@Auth({policies})` bên dưới,
hãy xem [Quyền → Phạm vi](../../auth/permissions.md#scopes).
:::

Netron tách biệt **xác thực** (người gọi là ai?) khỏi
**phân quyền** (người gọi này có được phép thực hiện thao tác này không?). Hai
trình quản lý, một engine chính sách dùng chung, các chính sách có thể kết hợp với nhau.

Đường dẫn import:

```typescript
import {
  AuthenticationManager,
  AuthorizationManager,
  PolicyEngine,
  BuiltInPolicies,
} from '@omnitron-dev/titan/netron/auth';
```

## Hai trình quản lý {#the-two-managers}

| Trình quản lý | Nhiệm vụ |
| ------------------------ | ----------------------------------------------------------- |
| `AuthenticationManager` | Kiểm tra thông tin xác thực, tạo ra một ngữ cảnh xác thực |
| `AuthorizationManager` | Đánh giá các chính sách dựa trên ngữ cảnh xác thực |

```mermaid
flowchart LR
  Req[Incoming RPC call]
  Req --> Authn[AuthenticationManager<br/>validate JWT / token]
  Authn -->|valid| Ctx[AuthContext<br/>userId, roles, scopes]
  Authn -->|invalid| F1[TitanError<br/>UNAUTHORIZED / 401]
  Ctx --> Authz[AuthorizationManager<br/>evaluate policies]
  Authz -->|allowed| Method[Method body]
  Authz -->|denied| F2[TitanError<br/>FORBIDDEN / 403]
```

Khi khởi động ứng dụng, hãy truyền trình quản lý xác thực và trình quản lý phân quyền vào `netron.configureAuth`. [Hướng dẫn về phiên làm việc](../../tutorial/03-auth.md#wire-the-module) kết nối cấu hình dựng sẵn cho phiên dùng chung với PostgreSQL và gắn cả hai trình quản lý trước khi trình lắng nghe HTTP bắt đầu chạy.

## Một quyết định gọi hàm thống nhất qua các transport {#one-invocation-decision-across-transports}

HTTP và các transport Netron duy trì kết nối liên tục sử dụng cùng một quyết định phân quyền:
ACL dịch vụ đã đăng ký, tiếp theo là các yêu cầu đã khai báo ở phương thức, sau đó là tùy chọn
`authDefaultDeny`. Việc thiếu trình quản lý xác thực hoặc phân quyền không bao giờ vô hiệu hóa
một phương thức được bảo vệ tường minh. Hãy cấu hình các trình cung cấp danh tính và chính sách bắt buộc;
các yêu cầu không đủ thẩm quyền sẽ bị từ chối trước khi phương thức được thực thi.

Với `authDefaultDeny: true`, một phương thức được công bố cần có một ACL hoặc một khai báo
phân quyền tường minh. Một decorator `@Public()` đơn thuần chỉ mang nghĩa công khai điểm truy cập, không phải cấp quyền. Hãy khai báo
tường minh quyền truy cập ẩn danh khi có chủ đích. Một thực thể dịch vụ không khả dụng hoặc thiếu
siêu dữ liệu phân quyền sẽ trả về lỗi dịch vụ không khả dụng thay vì bỏ qua bước kiểm tra. Pipeline HTTP yêu cầu phải có logger của peer trong quá trình cấu hình để các lần kiểm tra thất bại đi qua luồng chẩn đoán thông thường.

Việc chọn dịch vụ diễn ra trước khi phân quyền. Danh tính dịch vụ được công bố chính xác
được sử dụng để đánh giá ACL và chính sách, bao gồm cả các lời gọi HTTP theo lô (batch). Việc chọn một phiên bản
không bao giờ đánh giá quyền của một phiên bản khác.

## Chuyển tiếp qua gateway {#forwarding-through-a-gateway}

Việc công bố một `Interface` từ xa tại một điểm cuối Netron khác sẽ tạo ra một ranh giới
ủy quyền. Hãy đăng ký một ACL của `AuthorizationManager` cho dịch vụ hoặc phương thức được chuyển tiếp
tại gateway đó. Netron kiểm tra người gọi thực tế đang gửi yêu cầu đến dựa trên
ACL đó trước khi chuyển tiếp; thông tin xác thực hướng lên (upstream) của gateway không cấp quyền truy cập
cho các client của nó. Nếu thiếu ACL, yêu cầu sẽ bị từ chối, bao gồm cả các yêu cầu ẩn danh
và các ngoại lệ xác thực HTTP. Việc thu hồi ACL có hiệu lực đối với các lời gọi tiếp theo
và các thao tác thuộc tính trên các kết nối đang tồn tại.

Dịch vụ ở phía upstream vẫn áp dụng các lớp bảo vệ riêng của nó. Các định nghĩa chỉ mang theo
các ràng buộc về transport, chứ không phải các chính sách phân quyền có thể thực thi, vì vậy gateway phải tự khai báo
chính sách ủy quyền của riêng mình. Các lời gọi cục bộ đáng tin cậy thông qua một interface vẫn giữ nguyên
hợp đồng thực thi nội tiến trình của chúng. Hãy ưu tiên cấp quyền hẹp theo từng phương thức và chỉ định phiên bản dịch vụ tường minh.

## Ngữ cảnh xác thực {#auth-context}

Mọi lời gọi đã xác thực đều mang theo một ngữ cảnh xác thực với cấu trúc:

```typescript
{
  userId:       string;
  roles:        string[];
  permissions:  string[];
  scopes?:      string[];                // optional
  token?:       { /* … */ };             // optional, integration extras
  metadata?:    Record<string, any>;     // optional
}
```

Đây là dữ liệu mà các chính sách của `AuthConfig` đối chiếu để kiểm tra. (`userId`, `roles`,
và `permissions` là bắt buộc; `scopes` là tùy chọn.)

## `@Auth(config)` — cấu hình cho một phương thức {#authconfig--configuring-a-method}

`AuthConfig` (từ `@omnitron-dev/titan/decorators`):

```typescript
interface AuthConfig {
  roles?:        string[];     // ANY role grants access
  permissions?:  string[];     // ALL required
  scopes?:       string[];     // ALL OAuth2 scopes required
  policies?:     string[] | { all: string[] } | { any: string[] } | PolicyExpression;
  allowAnonymous?: boolean;
  inherit?:      boolean;      // inherit class-level policies
  override?:     boolean;      // override class-level policies
}
```

Cách sử dụng:

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';

@Service('orders@1.0.0')
class OrdersService {
  @Public()
  @Auth({ scopes: ['orders:read'] })
  async list() { /* … */ }

  @Public()
  @Auth({ roles: ['admin'] })
  async deleteAll() { /* … */ }

  @Public()
  @Auth({ allowAnonymous: true })          // explicit anonymous
  async ping() { /* … */ }

  @Public()
  @Auth({ policies: { any: ['policy:admin', 'policy:resource-owner'] } })
  async modifyResource(id: string) { /* … */ }
}
```

Cấu hình tương tự cũng được chấp nhận trực tiếp thông qua `@Public`:

```typescript
@Public({ auth: { scopes: ['orders:read'] } })
async list() { /* … */ }
```

Hãy chọn một phong cách nhất quán cho mỗi dự án.

## `BuiltInPolicies` — các định nghĩa chính sách tái sử dụng {#builtinpolicies--reusable-policy-definitions}

Namespace `BuiltInPolicies` tạo ra các định nghĩa chính sách mà bạn có thể
đăng ký với policy engine:

```typescript
import { BuiltInPolicies } from '@omnitron-dev/titan/netron/auth';

const policies = [
  BuiltInPolicies.requireRole('admin'),
  BuiltInPolicies.requireAnyRole(['admin', 'support']),
  BuiltInPolicies.requireAllRoles(['user', 'verified']),
  BuiltInPolicies.requirePermission('users:read'),
  // …~18 helpers in the source: requireAnyPermission, requireScope,
  // requireResourceOwner, requireIP, requireRateLimit, …
];

// Register them with the engine:
policyEngine.registerPolicies(policies);   // array form; single: registerPolicy(p)
```

Tham chiếu theo tên trong `AuthConfig`:

```typescript
@Auth({ policies: ['role:admin'] })
async deleteAll() { /* … */ }
```

Tên chính sách tuân theo quy ước được thể hiện trong hàm hỗ trợ
(`role:admin`, `role:any:admin,support`, v.v.) — quá trình đăng ký
sẽ thiết lập tên dựa trên logic của hàm hỗ trợ đó.

## Chính sách tùy chỉnh {#custom-policies}

Một chính sách là một `PolicyDefinition`:

```typescript
import type { PolicyDefinition } from '@omnitron-dev/titan/netron/auth';

const IsResourceOwner: PolicyDefinition = {
  name:        'resource:owner',
  description: 'Caller must own the resource referenced by the first argument',
  evaluate: async (context) => {
    const resourceId = context.method?.args?.[0];      // method args live here
    const userId = context.auth?.userId;
    if (!userId || typeof resourceId !== 'string') return { allowed: false, reason: 'Missing identity or resource' };
    const resource = await ordersRepo.findById(resourceId);
    const allowed = resource?.userId === userId;
    return {
      allowed,
      reason: allowed ? 'Owner' : 'Not owner',
    };
  },
};

policyEngine.registerPolicies([IsResourceOwner]);

class Orders {
  @Public()
  @Auth({ policies: ['resource:owner'] })
  async getOrder(orderId: string) { return ordersRepo.findById(orderId); }
}
```

Ngữ cảnh được truyền vào `evaluate` là một `ExecutionContext`
(`{ auth?, service?, method?: { name, args }, resource?, environment?, request? }`).
Lưu ý rằng **không có** `context.args` (hãy dùng `context.method?.args`) và
**không có** hook DI trên ngữ cảnh — hãy đóng gói (close over) các phụ thuộc mà
chính sách của bạn cần. Bên trong bất kỳ phương thức dịch vụ `@Public()` nào, bạn có thể đọc thông tin
xác thực đã xác minh và siêu dữ liệu yêu cầu của lần gọi hiện tại thông qua
`getCurrentInvocationContext()` từ `@omnitron-dev/titan/netron`.

## Nhật ký kiểm toán, phiên làm việc, kiểm tra Origin và xác thực WebSocket {#audit-sessions-origin-and-ws-auth}

Ngoài policy engine, `@omnitron-dev/titan/netron/auth` và
`@omnitron-dev/titan/netron/transport/websocket` còn export các khối xây dựng bảo mật
đi kèm:

| Thành phần export | Điểm nhập | Vai trò |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | Ghi nhật ký kiểm toán auth/RPC có cấu trúc với sink ra tệp hoặc bộ nhớ |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | Theo dõi phiên phía máy chủ và kiểm tra thu hồi phiên |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | Xác minh chính xác `Origin` cho các yêu cầu trình duyệt xác thực bằng cookie |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | Chấp nhận cả cookie HTTP-only hoặc token `Authorization: Bearer` |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | Xác thực quá trình bắt tay nâng cấp kết nối và xác thực lại thông tin WS theo từng lần gọi |

## Cấp lớp so với cấp phương thức {#class-level-vs-method-level}

Cả hai đều hoạt động; cấu hình ở cấp phương thức sẽ ghi đè cấp lớp đối với phương thức đó:

```typescript
@Service('orders@1.0.0')
@Auth({ scopes: ['orders:*'] })                     // class-level default
class OrdersService {
  @Public()                                          // inherits class-level
  async list() { /* … */ }

  @Public()
  @Auth({ allowAnonymous: true })                    // override
  async listPublic() { /* … */ }

  @Public()
  @Auth({ roles: ['admin'] })                        // override
  async deleteAll() { /* … */ }
}
```

Sử dụng các cờ `inherit` / `override` trong `AuthConfig` để kiểm soát
ngữ nghĩa kết hợp cho các trường hợp chi tiết.

## Cài đặt quyền HTTP trước khi lắng nghe kết nối {#install-http-authority-before-listening}

Hãy cấu hình xác thực gốc và bảo mật cookie trước khi khởi động HTTP
transport. Không can thiệp vào pipeline middleware nội bộ của transport từ một
hook `afterStart`: tại thời điểm đó socket đã có thể tiếp nhận yêu cầu rồi.

```typescript
import { CookieTokenTransport, CsrfManager } from '@omnitron-dev/titan/netron/auth';

const csrf = new CsrfManager({
  headerName: 'X-CSRF-Token',
  cookie: { name: 'app_csrf', path: '/', secure: true, sameSite: 'Lax' },
});
netron.configureAuth(authenticationManager, authorizationManager, {
  tokenTransport: new CookieTokenTransport({
    accessCookie: { name: 'app_session', path: '/', httpOnly: true, secure: true, sameSite: 'Lax' },
    csrf,
  }),
  httpSecurity: {
    authenticateEndpoint: 'disabled', // Auth.login owns the application's sign-in flow
    origin: { allowedOrigins: ['https://app.example'], alwaysEnforce: true },
    csrf: { csrf, accessCookieName: 'app_session', exempt: ['Auth.login'] },
  },
});
```

Máy chủ HTTP cài đặt các cổng kiểm soát này trong quá trình liên kết peer, trước khi gọi `listen`, cho
cả lời gọi đơn lẻ và lời gọi theo lô. Việc cấu hình bảo mật HTTP sau khi transport
đã khởi động sẽ bị từ chối. Việc miễn trừ một lần đăng nhập ban đầu khỏi bảo vệ CSRF kiểu double-submit không
miễn trừ yêu cầu đó khỏi cổng kiểm tra Origin.

`httpSecurity.authenticateEndpoint` điều khiển điểm cuối tích hợp sẵn `/netron/authenticate`.
Giá trị mặc định là `'enabled'` để hỗ trợ các client hiện có. Các ứng dụng có
dịch vụ đăng nhập gốc riêng nên đặt giá trị này thành `'disabled'`: khi đó route tích hợp sẵn
sẽ trả về 404 mà không thực thi trình cung cấp thông tin xác thực hay trả về ngữ cảnh xác thực.
Khi được bật, nó áp dụng chính sách Origin đã cấu hình ngay cả khi không có cookie nào được gửi kèm.
Danh sách miễn trừ CSRF cho RPC không miễn trừ điểm cuối này khỏi bước kiểm tra hợp lệ Origin.

Node HTTP transport từ chối các phần thân yêu cầu được khai báo hoặc truyền luồng (stream) vượt quá
`maxRequestSize` bằng mã HTTP 413 trước khi gọi dịch vụ. Sự từ chối này không được phép thoát ra ngoài
callback yêu cầu của Node hoặc làm dừng máy chủ. Việc client ngắt kết nối cũng sẽ hủy
luồng phản hồi đang chờ xử lý, bao gồm cả trường hợp phản hồi sẵn sàng sau khi
kết nối đã đóng.

Trình xác minh thông tin xác thực có thể phân giải một phiên mờ (opaque session) đối chiếu với cơ sở dữ liệu; không bắt buộc
phải dùng JWT. Hãy tắt bộ nhớ đệm token xác thực nếu việc thu hồi vai trò/phiên
phải có hiệu lực ngay ở yêu cầu tiếp theo và không có giao thức vô hiệu hóa bộ nhớ đệm tường minh nào.
Các chuyển đổi trạng thái nhạy cảm nên kiểm tra lại quyền sở hữu phiên bên trong
cùng một transaction thực hiện thay đổi thông tin xác thực.

`issueTokens` và `clearTokens` phát hành cookie thông qua phạm vi yêu cầu gốc.
Không bao giờ chấp nhận siêu dữ liệu phát hành token hoặc `authContext` từ phía client. HTTP
transport tái dựng thẩm quyền từ thông tin xác thực đã được xác minh. Một dịch vụ sử dụng
`withAuthRLSContext` có thể đọc phạm vi máy chủ hiện tại thông qua
`getCurrentRLSAuthContext()`; các lời gọi ẩn danh phải nhận được phạm vi trống của riêng chúng
thay vì kế thừa tác nhân bao bọc bên ngoài.

## Lỗi xác minh so với lỗi dịch vụ {#verification-failure-versus-service-failure}

Một thông tin xác thực bị từ chối và một trình xác minh thông tin xác thực không khả dụng mang
ý nghĩa khác nhau. Hãy trả về kết quả thông tin xác thực không hợp lệ thông thường đối với token đã được
trình xác minh kiểm tra thành công và từ chối. Hãy ném ra `AuthenticationUnavailableError`
khi xảy ra lỗi cơ sở dữ liệu, trình cung cấp danh tính hoặc hạ tầng xác minh tương đương.
Cơ chế hết thời gian chờ (timeout) của xác thực gốc cũng sử dụng cùng kết quả không khả dụng này.

```typescript
import { AuthenticationUnavailableError } from '@omnitron-dev/titan/netron/auth';

async function validateToken(token: string) {
  let session;
  try { session = await sessions.resolve(token); }
  catch (cause) {
    throw new AuthenticationUnavailableError(cause instanceof Error ? cause : undefined);
  }
  if (!session) throw new Error('invalid_session');
  return session.authContext;
}
```

Một trình xác minh không khả dụng sẽ trả về HTTP 503 với mã lỗi ổn định
`authentication_unavailable`; nó không thực thi trình xử lý ẩn danh hay xóa
cookie. Sự phân biệt này được giữ nguyên trong cả các yêu cầu đơn lẻ lẫn các lô tuần tự
và song song. Điều này cho phép trình soạn thảo giữ lại bản nháp trong thời gian gián đoạn hệ thống mà không
cấp quyền từ danh tính trình duyệt được lưu trong bộ nhớ đệm. Phản hồi công khai sẽ lược bỏ
lỗi cơ sở dữ liệu hoặc trình cung cấp bên dưới.

## Ngữ nghĩa khi thất bại {#failure-semantics}

Luồng thực thi của Netron ném ra một `TitanError` thuần mang theo một
**mã lỗi** (chứ không phải các lớp con `AuthError`/`PermissionError`):

| Lỗi | Ngoại lệ được ném | Mã lỗi / Trạng thái |
| ---------------------------------- | -------------------------------------------- | ---------------------------- |
| Không có thông tin xác thực | `TitanError` | `UNAUTHORIZED` / 401 |
| Token không hợp lệ | `TitanError` | `UNAUTHORIZED` / 401 |
| Đã xác thực nhưng bị chính sách từ chối | `TitanError` | `FORBIDDEN` / 403 |

Hãy phân biệt dựa trên **mã lỗi** (`code`), chứ không phải dựa trên lớp — ví dụ:
`err.code === ErrorCode.UNAUTHORIZED` so với `ErrorCode.FORBIDDEN` (hoặc trạng thái HTTP
401/403). Các lớp `AuthError` / `PermissionError` có tồn tại
trong mô-đun errors (cả hai đều kế thừa `HttpError` vốn kế thừa
`TitanError`), nhưng tầng xác thực không khởi tạo chúng, vì vậy
`instanceof AuthError` sẽ không khớp với một lỗi xác thực được ném ra.

## Các phản mẫu cần tránh {#anti-patterns}

- **Kiểm tra xác thực bên trong thân phương thức.** Làm mất tác dụng của framework chính sách.
  Hãy sử dụng `@Auth(...)`. Các kiểm tra nội tuyến làm trùng lặp chính sách và dễ lệch
  khỏi phần còn lại của codebase.
- **Một siêu phạm vi duy nhất (`'admin'`).** Mô hình phạm vi phẳng sẽ sụp đổ
  khi hệ thống mở rộng. Hãy ưu tiên các phạm vi phân cấp (`orders:*`,
  `orders:read`, `orders:write`) để có thể cấp quyền tối thiểu cần thiết.
- **Coi xác thực là lớp kiểm tra duy nhất.** Xác thực chỉ trả lời *ai* được phép gọi. Nó không
  cho biết *dữ liệu đầu vào có hợp lệ hay không* hoặc *tài nguyên có đang ở
  đúng trạng thái hay không*. Hãy kết hợp với `@Validate` và các kiểm tra nghiệp vụ theo miền.
