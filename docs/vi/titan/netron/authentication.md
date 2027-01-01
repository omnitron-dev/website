---
sidebar_position: 4
id: "vi/titan/netron/authentication"
slug: "/vi/docs/titan/netron/authentication"
title: "Xác thực"
description: "Tham chiếu AuthenticationManager, AuthorizationManager, BuiltInPolicies và AuthConfig."
locale: "vi"
canonicalId: "titan/netron/authentication"
canonicalSha256: "85a28f3d0fd66101"
---

# Xác thực {#authentication}

:::info
Trang này là tài liệu tham chiếu ở lớp Netron cho `AuthConfig`,
PolicyEngine và thư viện `BuiltInPolicies`. Để xem tổng quan
toàn diện về cơ chế phân quyền (cú pháp quyền, ghi đè theo từng người dùng,
cầu nối RLS, nhật ký kiểm toán), hãy bắt đầu tại
[Xác thực & Phân quyền](../../auth/index.md). Để xem các decorator façade
cấp cao hơn được biên dịch sang dạng `@Auth({policies})` bên dưới, hãy xem
[Quyền hạn → Phạm vi](../../auth/permissions.md#scopes).
:::

Netron tách biệt **xác thực** (bên gọi là ai?) khỏi
**phân quyền** (bên gọi này có được phép thực hiện thao tác này không?). Hai
trình quản lý, một engine chính sách dùng chung, cùng các chính sách có thể kết hợp.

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
| --- | --- |
| `AuthenticationManager` | Xác thực thông tin đăng nhập, tạo ngữ cảnh xác thực |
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

Khi khởi động ứng dụng, truyền trình quản lý xác thực và phân quyền vào `netron.configureAuth`. [Hướng dẫn về phiên](../../tutorial/03-auth.md#wire-the-module) kết nối cấu hình sẵn cho phiên dùng chung với PostgreSQL và gắn cả hai trình quản lý trước khi trình lắng nghe HTTP bắt đầu chạy.

## Một quyết định gọi hàm thống nhất trên các transport {#one-invocation-decision-across-transports}

HTTP và các transport kết nối bền vững của Netron sử dụng cùng một quyết định phân quyền:
ACL của dịch vụ đã đăng ký, tiếp theo là các yêu cầu được khai báo trên phương thức, rồi đến tùy chọn
`authDefaultDeny`. Việc thiếu trình quản lý xác thực hoặc phân quyền không bao giờ vô hiệu hóa
một phương thức được bảo vệ tường minh. Hãy cấu hình các trình cung cấp danh tính và chính sách bắt buộc;
các yêu cầu không đủ thẩm quyền sẽ bị từ chối trước khi phương thức thực thi.

Với `authDefaultDeny: true`, một phương thức được công bố cần có một ACL hoặc một khai báo
phân quyền tường minh. Một decorator `@Public()` đứng một mình chỉ là sự công khai giao diện, không phải cấp quyền. Hãy khai báo
tường minh quyền truy cập ẩn danh có chủ đích. Một thực thể dịch vụ không khả dụng hoặc thiếu
siêu dữ liệu phân quyền sẽ trả về lỗi dịch vụ không khả dụng thay vì bỏ qua bước kiểm tra.
Pipeline HTTP yêu cầu peer logger trong quá trình cấu hình để các lần kiểm tra thất bại
vẫn đi qua luồng chẩn đoán thông thường.

Việc chọn dịch vụ diễn ra trước bước phân quyền. Danh tính dịch vụ được công bố chính xác
sẽ được dùng để đánh giá ACL và chính sách, bao gồm cả các lời gọi HTTP theo lô (batch). Việc chọn một phiên bản
không bao giờ đánh giá quyền hạn của một phiên bản khác.

## Chuyển tiếp qua gateway {#forwarding-through-a-gateway}

Việc công bố một `Interface` từ xa tại một điểm cuối Netron khác sẽ tạo ra một ranh giới
ủy quyền (delegation boundary). Hãy đăng ký một ACL của `AuthorizationManager` cho dịch vụ hoặc
phương thức được chuyển tiếp tại gateway đó. Netron kiểm tra bên gọi thực tế đi vào dựa trên
ACL đó trước khi chuyển tiếp; thông tin xác thực thượng nguồn của gateway không tự động cấp quyền truy cập
cho các client của nó. Việc thiếu ACL sẽ từ chối yêu cầu, bao gồm cả các yêu cầu ẩn danh
và các ngoại lệ xác thực HTTP. Việc thu hồi ACL áp dụng cho các lời gọi tiếp theo
và các thao tác thuộc tính trên các kết nối đang tồn tại.

Dịch vụ thượng nguồn vẫn áp dụng các cơ chế bảo vệ của riêng nó. Các định nghĩa chỉ mang các ràng buộc
ở tầng transport, chứ không mang chính sách phân quyền có thể thực thi, vì vậy gateway phải tự khai báo
chính sách ủy quyền của riêng mình. Các lời gọi cục bộ đáng tin cậy thông qua một interface vẫn giữ nguyên
hợp đồng trong cùng tiến trình (in-process). Hãy ưu tiên cấp quyền hẹp theo từng phương thức và chỉ định rõ phiên bản dịch vụ.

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

Đây là dữ liệu mà các chính sách trong `AuthConfig` dùng để đối chiếu. (`userId`, `roles`
và `permissions` là các trường bắt buộc; `scopes`, `claims`, `token` và `metadata` là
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
  inherit?:      boolean;      // declared on type; not evaluated at runtime in v0.4.45
  override?:     boolean;      // declared on type; not evaluated at runtime in v0.4.45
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

Cấu hình tương tự cũng được chấp nhận trực tiếp qua `@Public`:

```typescript
@Public({ auth: { scopes: ['orders:read'] } })
async list() { /* … */ }
```

Hãy chọn một phong cách thống nhất cho mỗi dự án.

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
  // 21 built-in helpers in v0.4.45: requireAuth, requireAnyPermission,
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

Tên chính sách tuân theo quy ước hiển thị trong hàm hỗ trợ
(`role:admin`, `role:any:admin,support`, v.v.) — quá trình đăng ký
sẽ đặt tên dựa trên logic của hàm hỗ trợ đó.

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
Lưu ý rằng **không** có `context.args` (hãy dùng `context.method?.args`) và
**không** có hook DI trên ngữ cảnh — hãy dùng closure để nắm giữ các dependency mà
chính sách của bạn cần. Bên trong bất kỳ phương thức dịch vụ `@Public()` nào, bạn có thể đọc
thông tin xác thực đã xác minh và siêu dữ liệu yêu cầu của lời gọi hiện tại thông qua
`getCurrentInvocationContext()` từ `@omnitron-dev/titan/netron`.

## Ghi nhật ký kiểm toán, phiên, kiểm tra Origin và xác thực WebSocket {#audit-sessions-origin-and-ws-auth}

Bên cạnh engine chính sách, `@omnitron-dev/titan/netron/auth` và
`@omnitron-dev/titan/netron/transport/websocket` còn xuất các khối thành phần bảo mật
đi kèm:

| Thành phần xuất | Điểm nhập | Vai trò |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | Ghi nhật ký kiểm toán xác thực/RPC có cấu trúc ra tệp hoặc bộ nhớ |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | Theo dõi phiên phía máy chủ và kiểm tra thu hồi phiên |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | Xác minh chính xác `Origin` cho các yêu cầu trình duyệt xác thực bằng cookie |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | Chấp nhận cả HTTP-only cookie hoặc token `Authorization: Bearer` |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | Xác thực handshake nâng cấp kết nối và xác thực lại thông tin WS theo từng lần gọi |
| `Netron.setTransportAuthContext(transportName, context)` | `@omnitron-dev/titan/netron` | Gán một `AuthContext` mặc định cố định cho một transport cục bộ đáng tin cậy (ví dụ: một Unix socket `0600`) |
| `@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`, `@RequirePermission`, `@RequireAdmin`, `@RlsProtected`, `RlsGuardError`, `withSystemRLSContext`, `mapAuthToRLSContext`, `mapAuthToRLSAuthContext` | `@omnitron-dev/titan/netron/auth` & `@omnitron-dev/titan/module/rls` | Các decorator bảo vệ RLS và hàm ánh xạ ngữ cảnh xác thực sang RLS |

## ACL cấp dịch vụ so với `@Auth` cấp phương thức {#class-level-vs-method-level}

:::warning{title="`@Auth` chỉ áp dụng ở cấp phương thức trong `v0.4.45`"}
**Không** đặt `@Auth(...)` trên khai báo lớp `@Service`: `@Auth` được
định kiểu là một decorator cho phương thức, và bộ phân quyền của Netron chỉ kiểm tra siêu dữ liệu
`METHOD_AUTH` ở cấp phương thức (nó không bao giờ đọc `@Auth` ở cấp lớp hay
`AuthConfig.inherit` / `override`).
:::

Để áp đặt một chính sách mặc định trên mọi phương thức của dịch vụ trong khi vẫn ghi đè được
từng phương thức riêng lẻ, hãy đăng ký một ACL dịch vụ trên `AuthorizationManager` (sử dụng
`__override: true` trên ACL của một phương thức để thay thế cấu hình mặc định của dịch vụ) và bật
`authDefaultDeny: true` trên `netron.configureAuth(...)` — hoặc truyền trực tiếp
`{ authDefaultDeny: true }` vào `new AuthorizationManager(logger, { authDefaultDeny: true })`
cho các kiểm tra ACL độc lập (yêu cầu phải có ACL khớp trước khi áp dụng ngoại lệ super-admin;
`AuthorizationManager` độc lập không kiểm tra các decorator trên phương thức):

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

## Cài đặt thẩm quyền HTTP trước khi lắng nghe kết nối {#install-http-authority-before-listening}

Hãy cấu hình xác thực gốc (native authentication) và bảo mật cookie trước khi khởi động
transport HTTP. Không can thiệp vào pipeline middleware nội bộ của transport từ một hook
`afterStart`: tại thời điểm đó socket đã có thể tiếp nhận yêu cầu rồi.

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

Máy chủ HTTP cài đặt các cổng kiểm tra này trong quá trình gắn kết peer, trước `listen`, cho
cả lời gọi đơn lẻ lẫn lời gọi theo lô. Việc cấu hình bảo mật HTTP sau khi transport đã khởi động
sẽ bị từ chối. Miễn trừ một lần đăng nhập ban đầu khỏi cơ chế double-submit CSRF không đồng nghĩa với việc
miễn trừ nó khỏi cổng kiểm tra Origin.

`httpSecurity.authenticateEndpoint` điều khiển điểm cuối tích hợp sẵn `/netron/authenticate`.
Giá trị mặc định là `'enabled'` cho các client hiện có. Các ứng dụng có dịch vụ đăng nhập
gốc riêng nên đặt thành `'disabled'`: khi đó tuyến đường tích hợp sẵn sẽ trả về 404 mà không
thực thi trình cung cấp thông tin xác thực hay trả về ngữ cảnh xác thực.
Khi được bật, nó áp dụng chính sách Origin đã cấu hình ngay cả khi không có cookie nào được gửi kèm.
Danh sách miễn trừ RPC CSRF không miễn trừ điểm cuối này khỏi việc xác thực Origin.

Transport HTTP trên Node từ chối các phần thân yêu cầu (được khai báo trước hoặc truyền theo luồng) vượt quá
`maxRequestSize` bằng mã HTTP 413 trước khi gọi dịch vụ. Việc từ chối không được thoát ra ngoài
callback yêu cầu của Node hoặc làm sập máy chủ. Việc client ngắt kết nối cũng hủy bỏ
một luồng phản hồi đang chờ, kể cả khi phản hồi trở nên sẵn sàng sau khi kết nối đã đóng.

Trình xác minh thông tin xác thực có thể phân giải một phiên mờ (opaque session) từ cơ sở dữ liệu; không bắt buộc phải dùng
JWT. `AuthenticationManager` mặc định lưu đệm các token đã xác minh
(TTL `60_000` ms, tối đa `10_000` mục), sao chép nông `AuthContext` cho mỗi lần tiếp nhận
(`bindToken`) để hai token hoặc hai thiết bị dùng chung một danh tính vẫn độc lập trong
`contextTokens`, truyền `{ transport, serviceName, methodName }` do máy chủ phân giải
vào `validateToken(token, target)` đối với các token dịch vụ giới hạn theo phương thức, và trả về
`AuthenticationUnavailableError` (HTTP `503`) nếu thao tác vô hiệu hóa bộ nhớ đệm tranh chấp với
một lần kiểm tra đang diễn ra. Sau khi thu hồi một phiên tại nguồn, hãy vô hiệu hóa bộ nhớ đệm cục bộ
trên **mọi** thực thể đang phục vụ (`netron.revokeToken` /
`netron.revokeUserSessions`, xác nhận thay đổi ở nguồn trước khi vô hiệu hóa) —
hoặc tắt bộ nhớ đệm token xác thực nếu việc thu hồi cần có hiệu lực ngay ở
lời gọi HTTP hoặc WebSocket trực tiếp kế tiếp mà không cần vô hiệu hóa liên thực thể.
Các bước chuyển trạng thái nhạy cảm nên kiểm tra lại quyền sở hữu phiên trong
cùng một giao dịch thay đổi thông tin xác thực.

`issueTokens` và `clearTokens` phát hành cookie thông qua phạm vi yêu cầu gốc.
Không bao giờ chấp nhận siêu dữ liệu cấp phát token hoặc `authContext` từ client. Transport HTTP
tái tạo thẩm quyền từ thông tin xác thực đã được xác minh. Một dịch vụ sử dụng
`withAuthRLSContext` có thể đọc phạm vi máy chủ hiện tại thông qua
`getCurrentRLSAuthContext()`; các lời gọi ẩn danh phải nhận được phạm vi rỗng riêng của chúng
thay vì kế thừa từ tác nhân bao bọc bên ngoài.

## Lỗi xác minh so với lỗi dịch vụ {#verification-failure-versus-service-failure}

Thông tin xác thực bị từ chối và trình xác minh thông tin xác thực không khả dụng mang hai ý nghĩa
khác nhau. Hãy trả về kết quả thông báo thông tin xác thực không hợp lệ thông thường đối với một token mà
trình xác minh đã kiểm tra thành công và từ chối. Hãy ném ra `AuthenticationUnavailableError`
khi gặp sự cố cơ sở dữ liệu, nhà cung cấp danh tính hoặc hạ tầng xác minh tương đương.
Thời gian chờ (timeout) của xác thực gốc cũng sử dụng kết quả không khả dụng tương tự.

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
cookie. Sự phân biệt này được bảo toàn trong các yêu cầu đơn lẻ cũng như cả lô tuần tự
và lô song song. Nó cho phép trình soạn thảo giữ lại bản nháp trong thời gian mất kết nối mà không
cấp thẩm quyền từ danh tính trình duyệt đã lưu trong bộ nhớ đệm. Phản hồi công khai sẽ lược bỏ
lỗi cơ sở dữ liệu hoặc nhà cung cấp bên dưới.

## Ngữ nghĩa lỗi {#failure-semantics}

Luồng thực thi kiểm tra của Netron ném ra một `TitanError` thuần mang theo
một **mã** lỗi (không phải các lớp con `AuthError`/`PermissionError`):

| Lỗi                                  | Ngoại lệ được ném                            | Mã / Trạng thái              |
| ------------------------------------ | -------------------------------------------- | ---------------------------- |
| Không có thông tin xác thực          | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Token không hợp lệ                   | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Đã xác thực nhưng chính sách từ chối | `TitanError`                                 | `FORBIDDEN` / 403            |

Hãy phân biệt dựa trên **mã lỗi** (code), không phải lớp (class) — ví dụ:
`err.code === ErrorCode.UNAUTHORIZED` so với `ErrorCode.FORBIDDEN` (hoặc
mã trạng thái HTTP 401/403). Các lớp `AuthError` / `PermissionError` có
tồn tại trong module lỗi (cả hai đều kế thừa `HttpError`, và `HttpError` kế thừa
`TitanError`), nhưng tầng xác thực không khởi tạo chúng, vì vậy
`instanceof AuthError` sẽ không khớp với lỗi xác thực được ném ra.

## Các anti-pattern {#anti-patterns}

- **Kiểm tra xác thực bên trong thân phương thức.** Làm mất tác dụng của framework chính sách.
  Hãy dùng `@Auth(...)`. Việc kiểm tra nội tuyến sẽ làm trùng lặp chính sách và dần
  lệch khỏi phần còn lại của codebase.
- **Chỉ dùng một super-scope duy nhất (`'admin'`).** Mô hình scope phẳng sẽ nhanh chóng
  sụp đổ khi hệ thống mở rộng. Hãy ưu tiên các scope phân cấp (`orders:*`,
  `orders:read`, `orders:write`) để có thể cấp quyền tối thiểu (least privilege).
- **Chỉ kiểm tra xác thực làm điều kiện duy nhất.** Xác thực chỉ cho biết *ai* được phép gọi.
  Nó không cho biết *dữ liệu đầu vào có hợp lệ hay không* hoặc *tài nguyên có đang ở
  đúng trạng thái hay không*. Hãy kết hợp với `@Validate` và các bước kiểm tra nghiệp vụ.
