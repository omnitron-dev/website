---
sidebar_position: 4
id: "vi/titan/netron/authentication"
slug: "/vi/docs/titan/netron/authentication"
title: "Xác thực"
description: "AuthenticationManager, AuthorizationManager, BuiltInPolicies và AuthConfig."
locale: "vi"
canonicalId: "titan/netron/authentication"
canonicalSha256: "3b6208d830934c84"
---

# Xác thực {#authentication}

:::info
Trang này là tài liệu tham chiếu ở lớp Netron cho `AuthConfig`,
PolicyEngine và thư viện `BuiltInPolicies`. Để xem tổng quan đầu cuối về
phân quyền (cú pháp quyền, ghi đè theo từng người dùng, cầu nối RLS, kiểm toán), hãy bắt đầu tại
[Xác thực & Phân quyền](../../auth/index.md). Để xem
các decorator lớp façade bậc cao hơn được biên dịch sang dạng
`@Auth({policies})` bên dưới, hãy xem [Quyền →
Phạm vi (Scopes)](../../auth/permissions.md#scopes).
:::

Netron tách biệt **xác thực** (ai là người gọi?) khỏi
**phân quyền** (người gọi này có được phép thực hiện thao tác này không?). Hai
trình quản lý, một policy engine dùng chung, các chính sách có thể kết hợp.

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
| `AuthenticationManager`  | Xác thực thông tin đăng nhập, tạo ra ngữ cảnh xác thực      |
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

Khi khởi động ứng dụng, hãy truyền các trình quản lý xác thực và phân quyền vào `netron.configureAuth`. [Hướng dẫn về phiên (session)](../../tutorial/03-auth.md#wire-the-module) kết nối preset dùng chung phiên tới PostgreSQL và gắn cả hai trình quản lý trước khi trình lắng nghe HTTP bắt đầu chạy.

## Một quyết định gọi thống nhất trên các transport {#one-invocation-decision-across-transports}

HTTP và các transport Netron bền vững sử dụng cùng một quyết định phân quyền:
ACL dịch vụ đã đăng ký, tiếp theo là các yêu cầu phương thức được khai báo, rồi đến tùy chọn
`authDefaultDeny`. Việc thiếu trình quản lý xác thực hoặc phân quyền không bao giờ vô hiệu hóa
một phương thức được bảo vệ tường minh. Hãy cấu hình các trình cung cấp danh tính và chính sách bắt buộc;
các yêu cầu không đủ thẩm quyền sẽ bị từ chối trước khi phương thức được thực thi.

Với `authDefaultDeny: true`, một phương thức được công bố cần có một ACL hoặc một khai báo
phân quyền tường minh. Chỉ gắn `@Public()` đơn thuần là công khai hiển thị (exposure), không phải là cấp quyền. Hãy khai báo
tường minh quyền truy cập ẩn danh có chủ đích. Một instance dịch vụ không khả dụng hoặc thiếu
metadata phân quyền sẽ trả về lỗi dịch vụ không khả dụng thay vì bỏ qua
kiểm tra. Pipeline HTTP yêu cầu peer logger trong quá trình cấu hình để các kiểm tra thất bại
có luồng chẩn đoán thông thường.

Việc chọn dịch vụ diễn ra trước bước phân quyền. Danh tính dịch vụ được công bố chính xác
sẽ được dùng để đánh giá ACL và chính sách, bao gồm cả các lời gọi HTTP theo lô (batch). Việc chọn một phiên bản
không bao giờ đánh giá quyền của một phiên bản khác.

## Chuyển tiếp qua gateway {#forwarding-through-a-gateway}

Việc công bố một `Interface` từ xa tại một endpoint Netron khác sẽ tạo ra một ranh giới
ủy quyền (delegation boundary). Hãy đăng ký một ACL của `AuthorizationManager` cho dịch vụ hoặc
phương thức được chuyển tiếp tại gateway đó. Netron kiểm tra người gọi thực tế đang gửi yêu cầu tới dựa trên
ACL đó trước khi chuyển tiếp; thông tin xác thực upstream của gateway không tự động cấp quyền truy cập
cho các client của nó. Việc thiếu ACL sẽ từ chối yêu cầu, bao gồm cả yêu cầu ẩn danh
và các ngoại lệ xác thực HTTP. Việc thu hồi ACL áp dụng cho các lời gọi tiếp theo
và các thao tác thuộc tính trên những kết nối đang tồn tại.

Dịch vụ upstream vẫn áp dụng các guard riêng của nó. Các định nghĩa chỉ mang theo ràng buộc về
transport chứ không phải chính sách phân quyền thực thi được, vì vậy gateway phải tự khai báo
chính sách ủy quyền riêng của mình. Các lời gọi cục bộ đáng tin cậy thông qua một interface vẫn giữ nguyên
hợp đồng nội bộ trong tiến trình của chúng. Hãy ưu tiên cấp quyền hẹp theo phương thức và chỉ định rõ phiên bản dịch vụ.

## Ngữ cảnh xác thực {#auth-context}

Mọi lời gọi đã xác thực đều mang theo một ngữ cảnh xác thực gồm:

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
  inherit?:      boolean;      // declared on type; not evaluated at runtime in v0.4.43
  override?:     boolean;      // declared on type; not evaluated at runtime in v0.4.43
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

## `BuiltInPolicies` — các định nghĩa chính sách có thể tái sử dụng {#builtinpolicies--reusable-policy-definitions}

Namespace `BuiltInPolicies` tạo ra các định nghĩa chính sách mà bạn có thể
đăng ký với policy engine:

```typescript
import { BuiltInPolicies } from '@omnitron-dev/titan/netron/auth';

const policies = [
  BuiltInPolicies.requireRole('admin'),
  BuiltInPolicies.requireAnyRole(['admin', 'support']),
  BuiltInPolicies.requireAllRoles(['user', 'verified']),
  BuiltInPolicies.requirePermission('users:read'),
  // 21 built-in helpers in v0.4.43: requireAuth, requireAnyPermission,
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

Tên chính sách tuân theo quy ước được thể hiện trong hàm helper
(`role:admin`, `role:any:admin,support`, v.v.) — quá trình đăng ký
sẽ đặt tên dựa trên logic của hàm helper.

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
**không có** DI hook nào trên ngữ cảnh — hãy dùng closure để nắm giữ các dependency mà chính sách
của bạn cần. Bên trong bất kỳ phương thức dịch vụ `@Public()` nào, hãy đọc thông tin xác thực đã xác minh và metadata yêu cầu của
lời gọi hiện tại thông qua
`getCurrentInvocationContext()` từ `@omnitron-dev/titan/netron`.

## Ghi nhật ký kiểm toán, phiên, kiểm tra origin và xác thực WebSocket {#audit-sessions-origin-and-ws-auth}

Ngoài policy engine, `@omnitron-dev/titan/netron/auth` và
`@omnitron-dev/titan/netron/transport/websocket` còn export các khối xây dựng bảo mật
đi kèm sau:

| Thành phần export | Điểm nhập (Entry point) | Vai trò |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | Ghi nhật ký kiểm toán xác thực/RPC có cấu trúc với sink ra tệp hoặc trong bộ nhớ |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | Theo dõi phiên phía máy chủ và kiểm tra thu hồi phiên |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | Xác minh chính xác `Origin` cho các yêu cầu trình duyệt xác thực bằng cookie |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | Chấp nhận cookie HTTP-only hoặc token `Authorization: Bearer` |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | Xác thực quá trình bắt tay nâng cấp (upgrade handshake) và xác thực lại thông tin WS theo từng lời gọi |
| `Netron.setTransportAuthContext(transportName, context)` | `@omnitron-dev/titan/netron` | Gắn một `AuthContext` cố định sẵn cho một transport cục bộ đáng tin cậy (ví dụ: Unix socket `0600`) |
| `@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`, `@RequirePermission`, `@RequireAdmin`, `@RlsProtected`, `RlsGuardError`, `withSystemRLSContext`, `mapAuthToRLSContext`, `mapAuthToRLSAuthContext` | `@omnitron-dev/titan/netron/auth` & `@omnitron-dev/titan/module/rls` | Các decorator bảo vệ RLS và hàm ánh xạ ngữ cảnh auth sang RLS |

## ACL cấp dịch vụ so với `@Auth` cấp phương thức {#class-level-vs-method-level}

:::warning{title="`@Auth` chỉ áp dụng ở cấp phương thức trong `v0.4.43`"}
**Không** đặt `@Auth(...)` lên khai báo class `@Service`: `@Auth` được
định kiểu là một method decorator, và bộ phân quyền của Netron chỉ kiểm tra
metadata `METHOD_AUTH` ở cấp phương thức (nó không bao giờ đọc `@Auth` ở cấp class hoặc
`AuthConfig.inherit` / `override`).
:::

Để áp dụng một chính sách mặc định cho mọi phương thức của một dịch vụ đồng thời vẫn ghi đè được
từng phương thức riêng lẻ, hãy đăng ký một ACL cấp dịch vụ trên `AuthorizationManager` (sử dụng
`__override: true` trên ACL của một phương thức để thay thế mặc định của dịch vụ) và bật
`authDefaultDeny: true` trên `netron.configureAuth(...)`:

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

## Cài đặt quyền hạn HTTP trước khi lắng nghe {#install-http-authority-before-listening}

Hãy cấu hình xác thực gốc và bảo mật cookie trước khi khởi động transport
HTTP. Không can thiệp vào pipeline middleware nội bộ của transport từ bên trong một
hook `afterStart`: tại thời điểm đó socket đã có thể tiếp nhận các yêu cầu rồi.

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

Máy chủ HTTP cài đặt các cổng kiểm soát (gate) này trong quá trình ràng buộc peer, trước `listen`, cho
cả lời gọi đơn lẫn lời gọi theo lô. Việc cấu hình bảo mật HTTP sau khi transport
đã khởi động sẽ bị từ chối. Miễn trừ một lần đăng nhập ban đầu khỏi kiểm tra CSRF double-submit không đồng nghĩa với việc
miễn trừ nó khỏi cổng kiểm soát Origin.

`httpSecurity.authenticateEndpoint` điều khiển endpoint tích hợp sẵn `/netron/authenticate`.
Giá trị mặc định là `'enabled'` để tương thích với các client hiện có. Các ứng dụng có
dịch vụ đăng nhập gốc riêng nên đặt giá trị này thành `'disabled'`: khi đó route tích hợp sẵn
sẽ trả về 404 mà không thực thi credential provider hay trả về ngữ cảnh xác thực.
Khi được bật, nó áp dụng chính sách Origin đã cấu hình ngay cả khi không có cookie nào được gửi kèm.
Danh sách miễn trừ CSRF cho RPC không miễn trừ endpoint này khỏi bước kiểm tra hợp lệ Origin.

Transport HTTP của Node từ chối các phần thân yêu cầu (được khai báo hoặc truyền dạng stream) vượt quá
`maxRequestSize` bằng mã HTTP 413 trước khi gọi dịch vụ. Sự từ chối này không được phép thoát ra khỏi
callback yêu cầu của Node hay làm sập máy chủ. Việc client ngắt kết nối cũng hủy bỏ
stream phản hồi đang chờ xử lý, bao gồm cả trường hợp phản hồi sẵn sàng sau khi
kết nối đã đóng.

Trình xác minh thông tin đăng nhập có thể phân giải một phiên mờ (opaque session) dựa vào cơ sở dữ liệu; không bắt buộc phải dùng JWT.
Hãy tắt bộ nhớ đệm token xác thực nếu việc thu hồi vai trò/phiên
phải có hiệu lực ngay ở yêu cầu kế tiếp và không có giao thức vô hiệu hóa cache tường minh nào.
Các quá trình chuyển đổi trạng thái nhạy cảm nên kiểm tra lại quyền sở hữu phiên bên trong
cùng một transaction thực hiện thay đổi thông tin đăng nhập.

`issueTokens` và `clearTokens` phát hành cookie thông qua phạm vi yêu cầu gốc.
Không bao giờ chấp nhận metadata cấp phát token hoặc `authContext` từ client. Transport
HTTP tái tạo lại quyền hạn từ thông tin đăng nhập đã được xác minh. Một dịch vụ sử dụng
`withAuthRLSContext` có thể đọc phạm vi máy chủ hiện tại thông qua
`getCurrentRLSAuthContext()`; các lời gọi ẩn danh phải nhận phạm vi rỗng riêng của chúng
thay vì kế thừa từ một tác nhân bao ngoài.

## Lỗi xác minh so với lỗi dịch vụ {#verification-failure-versus-service-failure}

Thông tin đăng nhập bị từ chối và trình xác minh thông tin đăng nhập không khả dụng mang ý nghĩa khác nhau.
Hãy trả về kết quả thông tin đăng nhập không hợp lệ thông thường đối với một token mà
trình xác minh đã kiểm tra thành công và từ chối. Hãy ném ra `AuthenticationUnavailableError`
khi gặp sự cố cơ sở dữ liệu, nhà cung cấp danh tính hoặc hạ tầng xác minh tương đương.
Timeout của xác thực gốc cũng sử dụng cùng kết quả không khả dụng này.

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
`authentication_unavailable`; nó không thực thi handler ẩn danh hay xóa
cookie. Sự phân biệt này được giữ nguyên trong các yêu cầu đơn lẻ cũng như cả các lô (batch) tuần tự
và song song. Điều này cho phép một trình soạn thảo giữ lại bản nháp trong thời gian gián đoạn hệ thống mà không
cấp quyền từ một danh tính trình duyệt được lưu đệm. Phản hồi công khai sẽ lược bỏ
lỗi cơ sở dữ liệu/nhà cung cấp bên dưới.

## Ngữ nghĩa lỗi {#failure-semantics}

Luồng thực thi kiểm soát của Netron ném ra một `TitanError` thuần túy mang theo một
**mã (code)** lỗi (chứ không phải các lớp con `AuthError`/`PermissionError`):

| Lỗi                                | Lỗi được ném                                 | Mã lỗi / Trạng thái HTTP     |
| ---------------------------------- | -------------------------------------------- | ---------------------------- |
| Không có thông tin đăng nhập       | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Token không hợp lệ                 | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Đã xác thực nhưng chính sách từ chối | `TitanError`                               | `FORBIDDEN` / 403            |

Hãy phân biệt dựa trên **mã lỗi**, không dựa trên lớp — ví dụ:
`err.code === ErrorCode.UNAUTHORIZED` so với `ErrorCode.FORBIDDEN` (hoặc trạng thái
HTTP 401/403). Các lớp `AuthError` / `PermissionError` có
tồn tại trong module errors (cả hai đều kế thừa `HttpError` vốn kế thừa từ
`TitanError`), nhưng lớp xác thực không khởi tạo chúng, vì vậy
`instanceof AuthError` sẽ không khớp với một lỗi xác thực được ném ra.

## Các anti-pattern {#anti-patterns}

- **Kiểm tra xác thực/phân quyền bên trong thân phương thức.** Làm mất tác dụng của framework chính sách.
  Hãy dùng `@Auth(...)`. Các kiểm tra nội tuyến sẽ lặp lại chính sách và dần lệch khỏi
  phần còn lại của codebase.
- **Một siêu phạm vi duy nhất (`'admin'`).** Mô hình phạm vi phẳng sẽ sụp đổ
  khi hệ thống phình to. Hãy ưu tiên các phạm vi phân cấp (`orders:*`,
  `orders:read`, `orders:write`) để có thể cấp quyền tối thiểu (least privilege).
- **Chỉ dùng xác thực/phân quyền làm bước kiểm tra duy nhất.** Auth chỉ cho biết *ai* có thể gọi. Nó không cho biết
  *dữ liệu đầu vào có hợp lệ hay không* hoặc *tài nguyên có đang ở
  đúng trạng thái hay không*. Hãy kết hợp với `@Validate` và các kiểm tra nghiệp vụ miền (domain checks).
