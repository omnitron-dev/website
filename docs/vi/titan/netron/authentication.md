---
sidebar_position: 4
id: "vi/titan/netron/authentication"
slug: "/vi/docs/titan/netron/authentication"
title: "Xác thực"
description: "Tham chiếu xác thực và phân quyền trong Netron: AuthenticationManager, AuthorizationManager, BuiltInPolicies và AuthConfig."
locale: "vi"
canonicalId: "titan/netron/authentication"
canonicalSha256: "840d9a8e0764ad0e"
---

# Xác thực {#authentication}

:::info
Trang này là tài liệu tham chiếu ở lớp Netron cho `AuthConfig`,
PolicyEngine và thư viện `BuiltInPolicies`. Để xem tổng quan
quy trình phân quyền đầu-cuối (ngữ pháp quyền hạn,
ghi đè theo từng người dùng, cầu nối RLS, nhật ký kiểm toán), hãy bắt đầu tại
[Xác thực & Phân quyền](../../auth/index.md). Đối với
các decorator mặt tiền cấp cao hơn biên dịch xuống dạng
`@Auth({policies})` bên dưới, xem [Quyền hạn →
Phạm vi](../../auth/permissions.md#scopes).
:::

Netron tách biệt **xác thực** (ai là người gọi?) khỏi
**phân quyền** (người gọi này có được phép thực hiện hành động này không?). Hai
trình quản lý, một engine chính sách dùng chung, các chính sách có thể kết hợp.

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

| Trình quản lý            | Nhiệm vụ                                                    |
| ------------------------ | ----------------------------------------------------------- |
| `AuthenticationManager`  | Xác thực thông tin định danh, tạo ra một ngữ cảnh xác thực  |
| `AuthorizationManager`   | Đánh giá các chính sách dựa trên ngữ cảnh xác thực          |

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

Khi khởi động ứng dụng, truyền trình quản lý xác thực và trình quản lý phân quyền vào `netron.configureAuth`. [Hướng dẫn về phiên làm việc](../../tutorial/03-auth.md#wire-the-module) kết nối cấu hình mẫu phiên dùng chung với PostgreSQL và gắn cả hai trình quản lý trước khi trình lắng nghe HTTP khởi chạy.

## Một quyết định gọi hàm thống nhất trên mọi tầng truyền tải {#one-invocation-decision-across-transports}

HTTP và các tầng truyền tải bền vững của Netron sử dụng cùng một quyết định phân quyền:
các ACL dịch vụ đã đăng ký, tiếp theo là các yêu cầu phương thức đã khai báo, và sau đó là tùy chọn
`authDefaultDeny`. Việc thiếu trình quản lý xác thực hoặc phân quyền không bao giờ vô hiệu hóa
một phương thức được bảo vệ tường minh. Hãy cấu hình các trình cung cấp danh tính và chính sách bắt buộc;
các yêu cầu không đủ thẩm quyền sẽ bị từ chối trước khi phương thức thực thi.

Với `authDefaultDeny: true`, một phương thức được công bố cần có ACL hoặc một khai báo
phân quyền tường minh. Chỉ gắn `@Public()` đơn thuần là việc phơi bày phương thức, không phải cấp quyền. Hãy khai báo
tường minh quyền truy cập ẩn danh có chủ đích. Một thực thể dịch vụ không khả dụng hoặc thiếu
siêu dữ liệu phân quyền sẽ trả về lỗi dịch vụ không khả dụng thay vì bỏ qua
kiểm tra. Đường ống HTTP yêu cầu có logger của peer trong quá trình cấu hình để các lần kiểm tra thất bại
đi theo luồng chẩn đoán bình thường.

Việc chọn dịch vụ diễn ra trước khi phân quyền. Danh tính dịch vụ được công bố chính xác
được sử dụng để đánh giá ACL và chính sách, bao gồm cả các lệnh gọi HTTP theo lô. Việc chọn một phiên bản
không bao giờ đánh giá quyền hạn của một phiên bản khác.

## Chuyển tiếp qua một cổng giao tiếp {#forwarding-through-a-gateway}

Việc công bố một `Interface` từ xa tại một điểm cuối Netron khác sẽ tạo ra một ranh giới
ủy quyền. Hãy đăng ký một ACL của `AuthorizationManager` cho dịch vụ hoặc
phương thức được chuyển tiếp tại cổng giao tiếp đó. Netron kiểm tra người gọi thực tế gửi yêu cầu đến dựa trên
ACL đó trước khi chuyển tiếp; thông tin xác thực hướng lên thượng nguồn của cổng giao tiếp không cấp quyền truy cập
cho các client của nó. Việc thiếu ACL sẽ từ chối yêu cầu, bao gồm cả các yêu cầu ẩn danh
và các ngoại lệ xác thực HTTP. Việc thu hồi ACL áp dụng cho các lệnh gọi tiếp theo
và các thao tác thuộc tính trên những kết nối hiện có.

Dịch vụ thượng nguồn vẫn áp dụng các bộ bảo vệ của riêng mình. Các định nghĩa chỉ mang theo các ràng buộc
truyền tải, không phải các chính sách phân quyền thực thi được, vì vậy cổng giao tiếp phải tự khai báo
chính sách ủy quyền của riêng mình. Các lệnh gọi cục bộ đáng tin cậy thông qua một interface vẫn giữ nguyên
hợp đồng nội tiến trình của chúng. Hãy ưu tiên cấp quyền hẹp theo phương thức và chỉ định phiên bản dịch vụ tường minh.

## Ngữ cảnh xác thực {#auth-context}

Mọi lệnh gọi đã xác thực đều mang theo một ngữ cảnh xác thực với:

```typescript
{
  userId:       string;
  roles:        string[];
  permissions:  string[];
  scopes?:      string[];                // optional
  claims?:      Record<string, unknown>; // optional token claims
  token?:       { /* … */ };             // optional, integration extras
  metadata?:    Record<string, any>;     // optional
}
```

Đây là dữ liệu mà các chính sách `AuthConfig` dùng để đối chiếu. (`userId`, `roles`,
và `permissions` là bắt buộc; `scopes`, `claims`, `token`, và `metadata` là
tùy chọn.)

## `@Auth(config)` — cấu hình một phương thức {#authconfig--configuring-a-method}

`AuthConfig` (từ `@omnitron-dev/titan/decorators`):

```typescript
interface AuthConfig {
  roles?:        string[];     // ANY role grants access
  permissions?:  string[];     // ALL required
  scopes?:       string[];     // ALL OAuth2 scopes required
  policies?:     string[] | { all: string[] } | { any: string[] } | PolicyExpression;
  allowAnonymous?: boolean;
  inherit?:      boolean;      // declared on type; not evaluated at runtime in v0.4.47
  override?:     boolean;      // declared on type; not evaluated at runtime in v0.4.47
}
```

Cách dùng:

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
đăng ký với engine chính sách:

```typescript
import { BuiltInPolicies } from '@omnitron-dev/titan/netron/auth';

const policies = [
  BuiltInPolicies.requireRole('admin'),
  BuiltInPolicies.requireAnyRole(['admin', 'support']),
  BuiltInPolicies.requireAllRoles(['user', 'verified']),
  BuiltInPolicies.requirePermission('users:read'),
  // 21 built-in helpers in v0.4.47: requireAuth, requireAnyPermission,
  // requirePermissionPattern, requireScope, requireAnyScope,
  // requireResourceOwner, requireTenantIsolation, requireAttribute,
  // requireEnvironment, requireFeatureFlag, requireIP, requireIPRange,
  // blockIP, requireTimeWindow, requireBusinessHours, rateLimit, …
];

// Register them with the engine:
policyEngine.registerPolicies(policies);   // array form; single: registerPolicy(p)
```

Tham chiếu theo tên trong `AuthConfig`:

```typescript
@Auth({ policies: ['role:admin'] })
async deleteAll() { /* … */ }
```

Tên chính sách tuân theo quy ước được thể hiện trong hàm trợ giúp
(`role:admin`, `role:any:admin,support`, v.v.) — việc đăng ký
sẽ đặt tên dựa trên logic của hàm trợ giúp.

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
**không có** hook DI trên ngữ cảnh — hãy bao đóng (close over) các phụ thuộc mà
chính sách của bạn cần. Bên trong bất kỳ phương thức dịch vụ `@Public()` nào, có thể đọc siêu dữ liệu
xác thực đã kiểm chứng và yêu cầu của lần gọi hiện tại thông qua
`getCurrentInvocationContext()` từ `@omnitron-dev/titan/netron`.

## Ghi nhật ký kiểm toán, phiên làm việc, kiểm tra origin và xác thực WebSocket {#audit-sessions-origin-and-ws-auth}

Ngoài engine chính sách, `@omnitron-dev/titan/netron/auth` và
`@omnitron-dev/titan/netron/transport/websocket` xuất ra các thành phần bảo mật
bổ trợ:

| Thành phần xuất | Điểm truy cập | Vai trò |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | Ghi nhật ký kiểm toán xác thực/RPC có cấu trúc với đích lưu tệp hoặc bộ nhớ |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | Theo dõi phiên phía máy chủ và kiểm tra thu hồi phiên |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | Kiểm chứng chính xác `Origin` cho các yêu cầu trình duyệt xác thực bằng cookie |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | Chấp nhận cookie chỉ HTTP hoặc token `Authorization: Bearer` |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | Xác thực quá trình bắt tay nâng cấp và tái kiểm chứng thông tin định danh WS theo từng lần gọi |
| `Netron.setTransportAuthContext(transportName, context)` | `@omnitron-dev/titan/netron` | Gắn một `AuthContext` mặc định cố định vào một tầng truyền tải cục bộ đáng tin cậy (ví dụ: một Unix socket `0600`) |
| `@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`, `@RequirePermission`, `@RequireAdmin`, `@RlsProtected`, `RlsGuardError`, `withSystemRLSContext`, `mapAuthToRLSContext`, `mapAuthToRLSAuthContext` | `@omnitron-dev/titan/netron/auth` & `@omnitron-dev/titan/module/rls` | Các decorator bảo vệ RLS và hàm ánh xạ ngữ cảnh xác thực sang RLS |

## ACL cấp dịch vụ so với `@Auth` cấp phương thức {#class-level-vs-method-level}

:::warning{title="`@Auth` chỉ áp dụng ở cấp phương thức trong `v0.4.47`"}
**Không** đặt `@Auth(...)` lên khai báo lớp `@Service`: `@Auth` được
định kiểu là một decorator cho phương thức, và bộ phân quyền của Netron chỉ kiểm tra siêu dữ liệu
`METHOD_AUTH` ở cấp phương thức (nó không bao giờ đọc `@Auth` ở cấp lớp hoặc
`AuthConfig.inherit` / `override`).
:::

Để áp dụng một chính sách mặc định cho mọi phương thức của một dịch vụ trong khi vẫn ghi đè
từng phương thức riêng lẻ, hãy đăng ký một ACL dịch vụ trên `AuthorizationManager` (dùng
`__override: true` trên ACL phương thức để thay thế mặc định của dịch vụ) và bật
`authDefaultDeny: true` trong `NetronOptions` — thông qua
`new Netron(logger, { authDefaultDeny: true })` hoặc
`Application.create({ config: { netron: { authDefaultDeny: true } } })`
(lưu ý: `netron.configureAuth(...)` chỉ chấp nhận
`{ tokenTransport?, allowedOrigins?, httpSecurity? }` và không chấp nhận
`authDefaultDeny`). Đối với các lần kiểm tra ACL độc lập bên ngoài `Netron`, hãy truyền
`{ authDefaultDeny: true }` trực tiếp vào
`new AuthorizationManager(logger, { authDefaultDeny: true })` (yêu cầu có một
ACL khớp trước khi cho phép bỏ qua với quyền siêu quản trị; `AuthorizationManager` độc lập
không kiểm tra các decorator của phương thức):

```typescript
authorizationManager.registerServiceACL('orders@1.0.0', {
  scopes: ['orders:*'],
  methods: {
    listPublic: { allowAnonymous: true, __override: true },
    deleteAll:  { roles: ['admin'],     __override: true },
  },
});

@Service('orders@1.0.0')
class OrdersService {
  @Public()
  async list() { /* covered by service ACL */ }

  @Public()
  @Auth({ allowAnonymous: true })
  async listPublic() { /* explicit anonymous */ }

  @Public()
  @Auth({ roles: ['admin'] })
  async deleteAll() { /* requires admin role */ }
}
```

## Cài đặt thẩm quyền HTTP trước khi lắng nghe {#install-http-authority-before-listening}

Hãy cấu hình xác thực gốc và bảo mật cookie trước khi khởi chạy tầng truyền tải HTTP.
Không can thiệp vào đường ống middleware riêng tư của tầng truyền tải từ một hook
`afterStart`: tại thời điểm đó socket đã có thể tiếp nhận các yêu cầu.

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

Máy chủ HTTP cài đặt các cổng kiểm soát này trong quá trình liên kết peer, trước `listen`, cho
cả các lệnh gọi đơn lẻ và theo lô. Việc cấu hình bảo mật HTTP sau khi tầng truyền tải
đã khởi chạy sẽ bị từ chối. Việc miễn trừ lần đăng nhập ban đầu khỏi kiểm tra CSRF gửi hai lần không
miễn trừ nó khỏi cổng kiểm tra Origin.

`httpSecurity.authenticateEndpoint` điều khiển điểm cuối `/netron/authenticate`
tích hợp sẵn. Giá trị mặc định là `'enabled'` cho các client hiện có. Các ứng dụng có
dịch vụ đăng nhập gốc riêng nên đặt giá trị này thành `'disabled'`: khi đó tuyến tích hợp sẵn
trả về 404 mà không thực thi trình cung cấp thông tin định danh hoặc trả về ngữ cảnh xác thực.
Khi được bật, nó áp dụng chính sách Origin đã cấu hình ngay cả khi không có cookie nào được gửi lên.
Danh sách miễn trừ CSRF của RPC không miễn trừ điểm cuối này khỏi việc kiểm chứng Origin.

Tầng truyền tải Node HTTP từ chối các phần thân yêu cầu đã khai báo hoặc truyền theo luồng vượt quá
`maxRequestSize` bằng mã HTTP 413 trước khi gọi một dịch vụ. Việc từ chối không được phép thoát ra ngoài
callback yêu cầu của Node hoặc làm dừng máy chủ. Việc ngắt kết nối từ client cũng hủy bỏ
luồng phản hồi đang chờ, kể cả khi phản hồi sẵn sàng sau khi
kết nối đã đóng.

Trình kiểm chứng thông tin định danh có thể phân giải một phiên mờ đục dựa trên cơ sở dữ liệu; không bắt buộc phải dùng
JWT. `AuthenticationManager` mặc định lưu đệm các token đã kiểm chứng
(TTL `60_000` ms, `10_000` mục), sao chép nông `AuthContext` cho mỗi lần tiếp nhận
(`bindToken`) để hai token hoặc thiết bị dùng chung một chủ thể vẫn tách biệt trong
`contextTokens`, truyền `{ transport, serviceName, methodName }` được máy chủ phân giải
vào `validateToken(token, target)` cho các token dịch vụ giới hạn theo phương thức, và trả về
`AuthenticationUnavailableError` (HTTP `503`) nếu việc làm mất hiệu lực bộ đệm xung đột với
một lượt kiểm tra đang diễn ra. Sau khi thu hồi một phiên tại nguồn, hãy làm mất hiệu lực bộ đệm cục bộ
trên **mọi** thực thể đang phục vụ (`netron.revokeToken` /
`netron.revokeUserSessions`, xác nhận thay đổi tại nguồn trước khi làm mất hiệu lực) —
hoặc tắt bộ đệm token xác thực nếu việc thu hồi phải có hiệu lực ngay ở
lệnh gọi HTTP hoặc WebSocket đang mở tiếp theo mà không cần gửi lệnh hủy bộ đệm liên thực thể.
Các quá trình chuyển đổi trạng thái nhạy cảm nên kiểm tra lại quyền sở hữu phiên bên trong
cùng một giao dịch thay đổi thông tin định danh.

`issueTokens` và `clearTokens` phát hành cookie thông qua phạm vi yêu cầu gốc.
Không bao giờ chấp nhận siêu dữ liệu cấp phát token hoặc `authContext` từ client. Tầng truyền tải
HTTP tái tạo thẩm quyền từ thông tin định danh đã kiểm chứng. Một dịch vụ sử dụng
`withAuthRLSContext` có thể đọc phạm vi máy chủ hiện tại thông qua
`getCurrentRLSAuthContext()`; các lệnh gọi ẩn danh phải nhận một phạm vi rỗng riêng
thay vì kế thừa tác nhân bao bọc bên ngoài.

## Lỗi kiểm chứng so với lỗi dịch vụ {#verification-failure-versus-service-failure}

Thông tin định danh bị từ chối và trình kiểm chứng thông tin định danh không khả dụng mang
ý nghĩa khác nhau. Hãy trả về kết quả thông tin định danh không hợp lệ thông thường đối với một token mà
trình kiểm chứng đã kiểm tra thành công và từ chối. Hãy ném ra `AuthenticationUnavailableError`
khi gặp sự cố cơ sở dữ liệu, nhà cung cấp danh tính hoặc hạ tầng kiểm chứng tương đương.
Thời gian chờ xác thực gốc cũng sử dụng cùng kết quả không khả dụng này.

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

Một trình kiểm chứng không khả dụng sẽ trả về HTTP 503 với mã lỗi ổn định
`authentication_unavailable`; nó không thực thi trình xử lý ẩn danh hay xóa
cookie. Sự phân biệt này được bảo toàn trong các yêu cầu đơn lẻ cũng như cả các lô
tuần tự và song song. Điều này cho phép một trình soạn thảo giữ lại bản nháp trong thời gian gián đoạn mà không
cấp thẩm quyền từ danh tính trình duyệt đã lưu đệm. Phản hồi công khai lược bỏ
lỗi cơ sở dữ liệu hoặc nhà cung cấp bên dưới.

## Ngữ nghĩa lỗi {#failure-semantics}

Luồng thực thi kiểm soát của Netron ném ra một `TitanError` thuần mang theo một **mã** lỗi (không phải các lớp con `AuthError`/`PermissionError`):

| Lỗi                                | Ngoại lệ được ném                            | Mã / Trạng thái              |
| ---------------------------------- | -------------------------------------------- | ---------------------------- |
| Không có thông tin xác thực        | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Token không hợp lệ                 | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Đã xác thực nhưng bị policy từ chối | `TitanError`                                 | `FORBIDDEN` / 403            |

Hãy phân biệt dựa trên **mã** lỗi, không dựa trên lớp — ví dụ
`err.code === ErrorCode.UNAUTHORIZED` so với `ErrorCode.FORBIDDEN` (hoặc
mã trạng thái HTTP 401/403). Các lớp `AuthError` / `PermissionError` có
tồn tại trong module lỗi (cả hai đều kế thừa `HttpError`, vốn kế thừa
`TitanError`), nhưng tầng xác thực không khởi tạo chúng, vì vậy
`instanceof AuthError` sẽ không khớp với một lỗi xác thực được ném ra.

## Các anti-pattern {#anti-patterns}

- **Kiểm tra xác thực trong thân phương thức.** Làm vô hiệu hóa framework
  chính sách. Hãy dùng `@Auth(...)`. Việc kiểm tra nội tuyến sẽ nhân đôi
  chính sách và gây sai lệch so với phần còn lại của codebase.
- **Một siêu scope duy nhất (`'admin'`).** Mô hình scope phẳng sẽ sụp đổ
  khi hệ thống phát triển. Hãy ưu tiên các scope phân cấp (`orders:*`,
  `orders:read`, `orders:write`) để bạn có thể cấp quyền theo nguyên tắc
  đặc quyền tối thiểu.
- **Chỉ dùng xác thực làm bước kiểm tra duy nhất.** Xác thực chỉ cho biết *ai*
  có thể gọi. Nó không cho biết *đầu vào có hợp lệ hay không* hoặc *tài nguyên
  có đang ở đúng trạng thái hay không*. Hãy kết hợp với `@Validate` và các bước
  kiểm tra nghiệp vụ.
