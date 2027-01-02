---
sidebar_position: 4
id: "vi/titan/netron/authentication"
slug: "/vi/docs/titan/netron/authentication"
title: "Xác thực"
description: "Tham chiếu AuthenticationManager, AuthorizationManager, BuiltInPolicies và AuthConfig."
locale: "vi"
canonicalId: "titan/netron/authentication"
canonicalSha256: "0c81f0ef39b8f233"
---

# Xác thực {#authentication}

:::info
Trang này là tài liệu tham chiếu ở tầng Netron cho `AuthConfig`,
PolicyEngine và thư viện `BuiltInPolicies`. Để tìm hiểu toàn bộ hệ thống
phân quyền đầu-cuối (cú pháp quyền hạn, ghi đè theo người dùng, cầu nối RLS,
kiểm toán), hãy bắt đầu tại [Xác thực & Phân quyền](../../auth/index.md).
Đối với các decorator lớp ngoài ở mức cao hơn được biên dịch sang dạng
`@Auth({policies})` bên dưới, xem [Quyền hạn → Phạm vi](../../auth/permissions.md#scopes).
:::

Netron tách biệt **xác thực** (bên gọi là ai?) khỏi
**phân quyền** (bên gọi này có được phép làm điều này không?). Hai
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

| Trình quản lý | Nhiệm vụ |
| ------------------------ | ----------------------------------------------------------- |
| `AuthenticationManager`  | Xác thực thông tin đăng nhập, tạo ngữ cảnh xác thực |
| `AuthorizationManager`   | Đánh giá các chính sách dựa trên ngữ cảnh xác thực |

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

Khi khởi động ứng dụng, hãy truyền trình quản lý xác thực và trình quản lý phân quyền vào `netron.configureAuth`. [Hướng dẫn phiên làm việc](../../tutorial/03-auth.md#wire-the-module) kết nối cấu hình sẵn cho phiên dùng chung với PostgreSQL và gắn cả hai trình quản lý trước khi trình lắng nghe HTTP khởi chạy.

## Một quyết định gọi hàm thống nhất trên các transport {#one-invocation-decision-across-transports}

HTTP và các transport bền vững của Netron sử dụng cùng một quy trình quyết định phân quyền:
ACL của dịch vụ đã đăng ký, sau đó đến các yêu cầu khai báo trên phương thức, rồi tùy chọn
`authDefaultDeny`. Việc thiếu trình quản lý xác thực hoặc phân quyền không bao giờ vô hiệu hóa
một phương thức được bảo vệ tường minh. Hãy cấu hình các trình cung cấp danh tính và chính sách bắt buộc;
các yêu cầu không đủ thẩm quyền sẽ bị từ chối trước khi phương thức được thực thi.

Với `authDefaultDeny: true`, một phương thức được công bố cần có ACL hoặc một khai báo
phân quyền tường minh. Một decorator `@Public()` đứng riêng lẻ chỉ là công khai điểm gọi, không phải cấp quyền. Hãy khai báo
tường minh quyền truy cập ẩn danh có chủ đích. Một thực thể dịch vụ không khả dụng hoặc thiếu
siêu dữ liệu phân quyền sẽ trả về lỗi dịch vụ không khả dụng thay vì bỏ qua
kiểm tra. Pipeline HTTP yêu cầu phải có peer logger trong quá trình cấu hình để các kiểm tra thất bại
có đường dẫn chẩn đoán thông thường.

Việc chọn dịch vụ diễn ra trước khi phân quyền. Danh tính dịch vụ được công bố chính xác
được sử dụng để đánh giá ACL và chính sách, bao gồm cả các lệnh gọi HTTP theo lô. Việc chọn một phiên bản
không bao giờ đánh giá quyền hạn của một phiên bản khác.

## Chuyển tiếp qua gateway {#forwarding-through-a-gateway}

Việc công bố một `Interface` từ xa tại một điểm cuối Netron khác sẽ tạo ra một ranh giới
ủy quyền. Hãy đăng ký một ACL của `AuthorizationManager` cho dịch vụ hoặc phương thức được chuyển tiếp
tại gateway đó. Netron kiểm tra bên gọi đến thực tế dựa trên ACL đó
trước khi chuyển tiếp; thông tin xác thực hướng lên thượng nguồn của gateway không cấp quyền truy cập
cho các client của nó. Việc thiếu ACL sẽ từ chối yêu cầu, bao gồm cả các yêu cầu ẩn danh
và các ngoại lệ xác thực HTTP. Việc thu hồi ACL áp dụng cho các lệnh gọi tiếp theo
và các thao tác thuộc tính trên các kết nối hiện có.

Dịch vụ thượng nguồn vẫn áp dụng các bộ bảo vệ của riêng mình. Các định nghĩa chỉ mang theo
các hạn chế về transport, chứ không phải các chính sách phân quyền có thể thực thi, vì vậy gateway phải tự khai báo
chính sách ủy quyền của riêng nó. Các lệnh gọi cục bộ đáng tin cậy thông qua một interface vẫn giữ nguyên
hợp đồng nội bộ tiến trình của chúng. Hãy ưu tiên cấp quyền hẹp theo phương thức và chỉ định phiên bản dịch vụ tường minh.

## Ngữ cảnh xác thực {#auth-context}

Mọi lệnh gọi đã xác thực đều mang theo một ngữ cảnh xác thực gồm:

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

Đây là dữ liệu mà các chính sách `AuthConfig` đối chiếu. (`userId`, `roles`
và `permissions` là bắt buộc; `scopes`, `claims`, `token` và `metadata` là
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
  inherit?:      boolean;      // declared on type; not evaluated at runtime in v0.4.49
  override?:     boolean;      // declared on type; not evaluated at runtime in v0.4.49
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

Không gian tên `BuiltInPolicies` tạo ra các định nghĩa chính sách mà bạn có thể
đăng ký với engine chính sách:

```typescript
import { BuiltInPolicies } from '@omnitron-dev/titan/netron/auth';

const policies = [
  BuiltInPolicies.requireRole('admin'),
  BuiltInPolicies.requireAnyRole(['admin', 'support']),
  BuiltInPolicies.requireAllRoles(['user', 'verified']),
  BuiltInPolicies.requirePermission('users:read'),
  // 21 built-in helpers in v0.4.49: requireAuth, requireAnyPermission,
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
(`role:admin`, `role:any:admin,support`, v.v.) — quá trình đăng ký
sẽ thiết lập tên dựa trên logic của hàm trợ giúp.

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
**không có** hook DI trên ngữ cảnh — hãy dùng closure để nắm giữ các dependency mà
chính sách của bạn cần. Bên trong bất kỳ phương thức dịch vụ `@Public()` nào, hãy đọc ngữ cảnh xác thực đã xác minh
và siêu dữ liệu yêu cầu của lần gọi hiện tại thông qua
`getCurrentInvocationContext()` từ `@omnitron-dev/titan/netron`.

## Ghi log kiểm toán, phiên làm việc, kiểm tra origin và xác thực WebSocket {#audit-sessions-origin-and-ws-auth}

Ngoài engine chính sách, `@omnitron-dev/titan/netron/auth` và
`@omnitron-dev/titan/netron/transport/websocket` còn xuất ra các khối cấu phần bảo mật
đi kèm:

| Thành phần xuất | Điểm nhập | Vai trò |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | Ghi log kiểm toán xác thực/RPC có cấu trúc với sink dạng tệp hoặc trong bộ nhớ |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | Theo dõi phiên phía máy chủ và kiểm tra thu hồi |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | Xác minh chính xác `Origin` cho các yêu cầu trình duyệt xác thực bằng cookie |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | Chấp nhận cả cookie HTTP-only hoặc token `Authorization: Bearer` |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | Xác thực quá trình bắt tay nâng cấp và xác minh lại thông tin đăng nhập WS cho từng lần gọi |
| `Netron.setTransportAuthContext(transportName, context)` | `@omnitron-dev/titan/netron` | Gắn một `AuthContext` ngữ cảnh cố định vào một transport cục bộ đáng tin cậy (ví dụ: Unix socket `0600`) |
| `@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`, `@RequirePermission`, `@RequireAdmin`, `@RlsProtected`, `RlsGuardError`, `withSystemRLSContext`, `mapAuthToRLSContext`, `mapAuthToRLSAuthContext` | `@omnitron-dev/titan/netron/auth` & `@omnitron-dev/titan/module/rls` | Các decorator bảo vệ RLS và hàm ánh xạ ngữ cảnh xác thực sang RLS |

## ACL cấp dịch vụ so với `@Auth` cấp phương thức {#class-level-vs-method-level}

:::warning{title="`@Auth` chỉ áp dụng ở cấp phương thức trong `v0.4.49`"}
**Không** đặt `@Auth(...)` trên khai báo lớp `@Service`: `@Auth` được
định kiểu là một method decorator, và trình phân quyền của Netron chỉ kiểm tra siêu dữ liệu
`METHOD_AUTH` ở cấp phương thức (nó không bao giờ đọc `@Auth` ở cấp lớp hoặc
`AuthConfig.inherit` / `override`).
:::

Để áp dụng một chính sách mặc định trên mọi phương thức của một dịch vụ trong khi vẫn ghi đè
từng phương thức riêng lẻ, hãy đăng ký một ACL dịch vụ trên `AuthorizationManager` (sử dụng
`__override: true` trên ACL của phương thức để thay thế mặc định của dịch vụ) và bật
`authDefaultDeny: true` trong `NetronOptions` — thông qua
`new Netron(logger, { authDefaultDeny: true })` hoặc
`Application.create({ config: { netron: { authDefaultDeny: true } } })`
(lưu ý: `netron.configureAuth(...)` chỉ chấp nhận
`{ tokenTransport?, allowedOrigins?, httpSecurity? }` và không chấp nhận
`authDefaultDeny`). Đối với các kiểm tra ACL độc lập bên ngoài `Netron`, hãy truyền
`{ authDefaultDeny: true }` trực tiếp vào
`new AuthorizationManager(logger, { authDefaultDeny: true })` (yêu cầu một
ACL khớp trước khi bỏ qua cho super-admin; `AuthorizationManager` độc lập không
kiểm tra các decorator phương thức):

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

## Cài đặt cơ chế xác thực HTTP trước khi lắng nghe {#install-http-authority-before-listening}

Hãy cấu hình xác thực gốc và bảo mật cookie trước khi khởi chạy transport
HTTP. Không can thiệp vào pipeline middleware riêng tư của transport từ một hook
`afterStart`: socket đã có thể tiếp nhận các yêu cầu tại thời điểm đó.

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

Máy chủ HTTP cài đặt các cổng kiểm tra này trong quá trình liên kết peer, trước `listen`, cho
cả các lệnh gọi đơn lẻ và theo lô. Việc cấu hình bảo mật HTTP sau khi transport
đã khởi chạy sẽ bị từ chối. Việc miễn trừ lần đăng nhập ban đầu khỏi kiểm tra CSRF double-submit không
miễn trừ nó khỏi cổng kiểm tra Origin.

`httpSecurity.authenticateEndpoint` điều khiển điểm cuối tích hợp sẵn `/netron/authenticate`.
Nó mặc định là `'enabled'` cho các client hiện có. Các ứng dụng có dịch vụ đăng nhập gốc riêng
nên đặt nó thành `'disabled'`: route tích hợp sẵn khi đó sẽ
trả về 404 mà không thực thi trình cung cấp thông tin xác thực hoặc trả về ngữ cảnh xác thực.
Khi được bật, nó thực thi chính sách Origin đã cấu hình ngay cả khi không có cookie nào được gửi.
Danh sách miễn trừ CSRF cho RPC không miễn trừ điểm cuối này khỏi việc xác thực Origin.

Transport HTTP trên Node từ chối các thân yêu cầu được khai báo hoặc truyền theo luồng vượt quá
`maxRequestSize` bằng HTTP 413 trước khi gọi một dịch vụ. Việc từ chối không được thoát khỏi
callback yêu cầu của Node hoặc làm sập máy chủ. Việc client ngắt kết nối cũng hủy bỏ
một luồng phản hồi đang chờ, kể cả khi phản hồi sẵn sàng sau khi
kết nối đã đóng.

Trình xác minh thông tin xác thực có thể phân giải một phiên mờ (opaque session) dựa trên cơ sở dữ liệu; không bắt buộc
phải dùng JWT. `AuthenticationManager` lưu đệm các token đã xác minh theo mặc định
(TTL `60_000` ms, `10_000` mục), sao chép nông `AuthContext` cho mỗi lần cấp phép
(`bindToken`) để hai token hoặc thiết bị dùng chung một danh tính chính vẫn độc lập trong
`contextTokens`, gọi `validateToken(token)` với chuỗi token thô, và
trả về `AuthenticationUnavailableError` (HTTP `503`) nếu việc làm mất hiệu lực bộ nhớ đệm
xảy ra tranh chấp với một kiểm tra đang chạy. Sau khi thu hồi một phiên tại nguồn,
hãy làm mất hiệu lực bộ nhớ đệm cục bộ
trên **mọi** thực thể đang phục vụ (`netron.revokeToken` /
`netron.revokeUserSessions`, xác nhận thay đổi ở nguồn trước khi làm mất hiệu lực) —
hoặc tắt bộ nhớ đệm token xác thực nếu việc thu hồi phải có hiệu lực ngay ở
lần gọi HTTP hoặc WebSocket trực tiếp tiếp theo mà không cần làm mất hiệu lực giữa các thực thể.
Các bước chuyển đổi trạng thái nhạy cảm nên kiểm tra lại quyền sở hữu phiên bên trong
cùng một giao dịch thay đổi thông tin xác thực.

`issueTokens` và `clearTokens` phát hành cookie thông qua phạm vi yêu cầu gốc.
Không bao giờ chấp nhận siêu dữ liệu phát hành token hoặc `authContext` từ client. Transport
HTTP tái tạo thẩm quyền từ thông tin xác thực đã được xác minh. Một dịch vụ sử dụng
`withAuthRLSContext` có thể đọc phạm vi máy chủ hiện tại thông qua
`getCurrentRLSAuthContext()`; các lệnh gọi ẩn danh phải nhận phạm vi trống của riêng chúng
thay vì kế thừa từ tác nhân bao bọc bên ngoài.

## Lỗi xác minh so với lỗi dịch vụ {#verification-failure-versus-service-failure}

Thông tin xác thực bị từ chối và trình xác minh thông tin xác thực không khả dụng mang những
ý nghĩa khác nhau. Hãy trả về kết quả thông tin xác thực không hợp lệ thông thường đối với một token mà
trình xác minh đã kiểm tra thành công và từ chối. Hãy ném `AuthenticationUnavailableError`
cho lỗi cơ sở dữ liệu, nhà cung cấp danh tính hoặc lỗi hạ tầng xác minh tương đương.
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

Một trình xác minh không khả dụng sẽ trả về HTTP 503 với mã lỗi ổn định
`authentication_unavailable`; nó không thực thi trình xử lý ẩn danh hoặc xóa
cookie. Sự phân biệt này được bảo toàn trong các yêu cầu đơn lẻ và cả các lô tuần tự
lẫn song song. Nó cho phép một trình soạn thảo giữ lại bản nháp của mình trong thời gian gián đoạn mà không
cấp quyền từ danh tính trình duyệt đã lưu đệm. Phản hồi công khai sẽ lược bỏ
lỗi cơ sở dữ liệu/nhà cung cấp bên dưới.

## Ngữ nghĩa lỗi {#failure-semantics}

Luồng thực thi kiểm soát của Netron ném ra một `TitanError` thuần mang theo
**mã** lỗi (không phải các lớp con `AuthError`/`PermissionError`):

| Lỗi                                          | Ngoại lệ được ném                            | Mã / Trạng thái              |
| -------------------------------------------- | -------------------------------------------- | ---------------------------- |
| Không có thông tin xác thực                  | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Token không hợp lệ                           | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Đã xác thực nhưng bị từ chối bởi chính sách  | `TitanError`                                 | `FORBIDDEN` / 403            |

Hãy phân biệt dựa trên **mã**, không phải dựa trên lớp — ví dụ
`err.code === ErrorCode.UNAUTHORIZED` so với `ErrorCode.FORBIDDEN` (hoặc mã
trạng thái HTTP 401/403). Các lớp `AuthError` / `PermissionError` có
tồn tại trong module errors (cả hai đều kế thừa `HttpError`, vốn kế thừa
`TitanError`), nhưng tầng xác thực không khởi tạo chúng, vì vậy
`instanceof AuthError` sẽ không khớp với lỗi xác thực được ném ra.

## Các mẫu cần tránh {#anti-patterns}

- **Kiểm tra xác thực bên trong thân phương thức.** Làm vô hiệu hóa framework chính sách.
  Hãy dùng `@Auth(...)`. Các kiểm tra nội tuyến sẽ làm trùng lặp chính sách và dần lệch
  khỏi phần còn lại của codebase.
- **Một siêu phạm vi duy nhất (`'admin'`).** Mô hình phạm vi phẳng sẽ sụp đổ
  khi hệ thống phát triển. Hãy ưu tiên các phạm vi phân cấp (`orders:*`,
  `orders:read`, `orders:write`) để bạn có thể cấp quyền theo nguyên tắc đặc quyền tối thiểu.
- **Chỉ dựa vào kiểm tra xác thực.** Xác thực chỉ cho biết *ai* có thể gọi. Nó
  không cho biết *dữ liệu đầu vào có hợp lệ hay không* hoặc *tài nguyên có đang ở
  đúng trạng thái hay không*. Hãy kết hợp với `@Validate` và các kiểm tra nghiệp vụ miền.
