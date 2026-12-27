---
sidebar_position: 4
id: "vi/titan/netron/authentication"
slug: "/vi/docs/titan/netron/authentication"
title: "Xác thực"
description: "Quản lý xác thực với AuthenticationManager, AuthorizationManager, BuiltInPolicies và AuthConfig."
locale: "vi"
canonicalId: "titan/netron/authentication"
canonicalSha256: "c2b89a9f809f6372"
---

# Xác thực {#authentication}

:::info
Trang này là tài liệu tham chiếu ở tầng Netron cho `AuthConfig`,
PolicyEngine và thư viện `BuiltInPolicies`. Đối với bề mặt phân quyền
đầu-cuối (ngữ pháp quyền, ghi đè theo người dùng, cầu nối RLS, kiểm toán),
hãy bắt đầu tại [Xác thực & Phân quyền](../../auth/index.md). Đối với
các decorator façade ở tầng cao hơn được biên dịch sang dạng
`@Auth({policies})` bên dưới, xem [Quyền hạn → Phạm vi](../../auth/permissions.md#scopes).
:::

Netron tách biệt **xác thực** (bên gọi là ai?) khỏi
**phân quyền** (bên gọi này có được phép thực hiện thao tác này không?). Hai
trình quản lý, một policy engine dùng chung, các policy có thể kết hợp.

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
| `AuthenticationManager`  | Xác thực thông tin đăng nhập, tạo ra một auth context       |
| `AuthorizationManager`   | Đánh giá các policy dựa trên auth context                   |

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

Khi khởi động ứng dụng, truyền trình quản lý xác thực và trình quản lý phân quyền vào `netron.configureAuth`. [Hướng dẫn về session](../../tutorial/03-auth.md#wire-the-module) kết nối preset shared-session với PostgreSQL và gắn cả hai trình quản lý trước khi trình lắng nghe HTTP khởi chạy.

## Một quyết định gọi thống nhất trên các transport {#one-invocation-decision-across-transports}

HTTP và các transport Netron bền vững sử dụng cùng một quyết định phân quyền:
các ACL dịch vụ đã đăng ký, sau đó là các yêu cầu phương thức đã khai báo, rồi đến tùy chọn
`authDefaultDeny`. Việc thiếu trình quản lý xác thực hoặc phân quyền không bao giờ vô hiệu hóa
một phương thức được bảo vệ tường minh. Hãy cấu hình các provider danh tính và policy bắt buộc;
các yêu cầu không đủ thẩm quyền sẽ bị từ chối trước khi phương thức thực thi.

Với `authDefaultDeny: true`, một phương thức được công bố cần có ACL hoặc một khai báo
phân quyền tường minh. Một `@Public()` đứng một mình chỉ là sự phơi bày (exposure), không phải sự cấp phép. Hãy khai báo
tường minh quyền truy cập ẩn danh có chủ đích. Một instance dịch vụ không khả dụng hoặc thiếu
metadata phân quyền sẽ trả về lỗi dịch vụ không khả dụng thay vì bỏ qua
kiểm tra. Pipeline HTTP yêu cầu peer logger trong quá trình cấu hình để các kiểm tra thất bại
có đường dẫn chẩn đoán thông thường.

Việc chọn dịch vụ diễn ra trước khi phân quyền. Danh tính dịch vụ được công bố chính xác
được sử dụng để đánh giá ACL và policy, bao gồm cả các lời gọi HTTP theo lô (batch). Việc chọn một phiên bản
không bao giờ đánh giá quyền của một phiên bản khác.

## Chuyển tiếp qua gateway {#forwarding-through-a-gateway}

Việc công bố một `Interface` từ xa tại một endpoint Netron khác sẽ tạo ra một ranh giới
ủy quyền (delegation boundary). Hãy đăng ký một ACL của `AuthorizationManager` cho dịch vụ hoặc
phương thức được chuyển tiếp tại gateway đó. Netron kiểm tra bên gọi thực tế đi vào dựa trên
ACL đó trước khi chuyển tiếp; thông tin xác thực thượng nguồn (upstream) của gateway không cấp quyền truy cập
cho các client của nó. Việc thiếu ACL sẽ từ chối yêu cầu, bao gồm cả yêu cầu ẩn danh
và các ngoại lệ xác thực HTTP. Việc thu hồi ACL áp dụng cho các lời gọi tiếp theo
và các thao tác thuộc tính trên những kết nối hiện có.

Dịch vụ thượng nguồn vẫn áp dụng các guard riêng của nó. Các định nghĩa mang theo ràng buộc
transport chứ không phải các policy phân quyền thực thi được, vì vậy gateway phải khai báo
policy ủy quyền của riêng mình. Các lời gọi cục bộ đáng tin cậy thông qua một interface vẫn giữ nguyên
hợp đồng nội tiến trình (in-process) của chúng. Hãy ưu tiên cấp quyền hẹp theo phương thức và phiên bản dịch vụ tường minh.

## Ngữ cảnh xác thực {#auth-context}

Mọi lời gọi đã xác thực đều mang theo một auth context gồm:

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

Đây là dữ liệu mà các policy của `AuthConfig` đối chiếu. (`userId`, `roles`,
và `permissions` là bắt buộc; `scopes` là tùy chọn.)

## `@Auth(config)` — cấu hình phương thức {#authconfig--configuring-a-method}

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

Cấu hình tương tự cũng được chấp nhận nội tuyến thông qua `@Public`:

```typescript
@Public({ auth: { scopes: ['orders:read'] } })
async list() { /* … */ }
```

Hãy chọn một phong cách nhất quán cho mỗi dự án.

## `BuiltInPolicies` — các định nghĩa policy tái sử dụng được {#builtinpolicies--reusable-policy-definitions}

Namespace `BuiltInPolicies` tạo ra các định nghĩa policy mà bạn có thể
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

Tên policy tuân theo quy ước minh họa trong hàm trợ giúp
(`role:admin`, `role:any:admin,support`, v.v.) — việc đăng ký
thiết lập tên dựa trên logic của hàm trợ giúp.

## Policy tùy chỉnh {#custom-policies}

Một policy là một `PolicyDefinition`:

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

Ngữ cảnh truyền vào `evaluate` là một `ExecutionContext`
(`{ auth?, service?, method?: { name, args }, resource?, environment?, request? }`).
Lưu ý rằng **không có** `context.args` (hãy dùng `context.method?.args`) và
**không có** DI hook trên ngữ cảnh — hãy đóng gói (close over) các dependency mà
policy của bạn cần. Các cấu trúc chính xác nằm trong `netron/auth/policy-engine.ts`
và `netron/auth/types.ts`.

## Cấp lớp so với cấp phương thức {#class-level-vs-method-level}

Cả hai đều hoạt động; cấp phương thức sẽ ghi đè cấp lớp đối với phương thức đó:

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

## Cài đặt thẩm quyền HTTP trước khi lắng nghe {#install-http-authority-before-listening}

Hãy cấu hình xác thực gốc (native) và bảo mật cookie trước khi khởi động transport
HTTP. Không can thiệp vào pipeline middleware nội bộ của transport từ một
hook `afterStart`: socket có thể đã chấp nhận các yêu cầu tại thời điểm đó.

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

Máy chủ HTTP cài đặt các cổng kiểm soát này trong quá trình ràng buộc peer, trước khi `listen`, cho
cả lời gọi đơn lẻ và theo lô. Việc cấu hình bảo mật HTTP sau khi khởi động transport
sẽ bị từ chối. Việc miễn trừ một lần đăng nhập ban đầu khỏi double-submit CSRF không
miễn trừ nó khỏi cổng kiểm tra Origin.

`httpSecurity.authenticateEndpoint` điều khiển endpoint `/netron/authenticate`
tích hợp sẵn. Nó mặc định là `'enabled'` cho các client hiện có. Các ứng dụng có
dịch vụ đăng nhập gốc riêng nên đặt giá trị này thành `'disabled'`: route tích hợp sẵn khi đó
sẽ trả về 404 mà không thực thi credential provider hay trả về auth context.
Khi được bật, nó thực thi chính sách Origin đã cấu hình ngay cả khi không có cookie nào được gửi.
Danh sách miễn trừ CSRF cho RPC không miễn trừ endpoint này khỏi bước xác thực Origin.

Transport Node HTTP từ chối các body yêu cầu được khai báo hoặc truyền luồng (streamed) vượt quá
`maxRequestSize` bằng mã HTTP 413 trước khi gọi một dịch vụ. Việc từ chối không được thoát khỏi
callback yêu cầu của Node hoặc làm dừng máy chủ. Việc ngắt kết nối từ client cũng hủy
luồng phản hồi đang chờ xử lý, bao gồm cả khi phản hồi trở nên sẵn sàng sau khi
kết nối đã đóng.

Trình xác minh thông tin đăng nhập có thể phân giải một session mờ (opaque session) qua cơ sở dữ liệu; không bắt buộc
phải dùng JWT. Hãy tắt bộ nhớ đệm token xác thực nếu việc thu hồi vai trò/session
phải có hiệu lực ngay ở yêu cầu tiếp theo và không có giao thức vô hiệu hóa cache
tường minh. Các chuyển đổi trạng thái nhạy cảm nên kiểm tra lại quyền sở hữu session bên trong
cùng một transaction thực hiện thay đổi thông tin xác thực.

`issueTokens` và `clearTokens` công bố cookie thông qua phạm vi yêu cầu gốc (native request scope).
Không bao giờ chấp nhận metadata cấp phát token hoặc `authContext` từ client. Transport HTTP
tái tạo thẩm quyền từ thông tin đăng nhập đã được xác minh. Một dịch vụ sử dụng
`withAuthRLSContext` có thể đọc phạm vi máy chủ hiện tại thông qua
`getCurrentRLSAuthContext()`; các lời gọi ẩn danh phải nhận một phạm vi rỗng của riêng chúng
thay vì kế thừa một actor bao quanh.

## Lỗi xác minh so với lỗi dịch vụ {#verification-failure-versus-service-failure}

Thông tin đăng nhập bị từ chối và trình xác minh thông tin đăng nhập không khả dụng có
ý nghĩa khác nhau. Trả về kết quả thông tin đăng nhập không hợp lệ thông thường đối với token mà
trình xác minh đã kiểm tra thành công và từ chối. Ném ra `AuthenticationUnavailableError`
khi gặp sự cố cơ sở dữ liệu, nhà cung cấp danh tính hoặc hạ tầng xác minh tương đương.
Thời gian chờ (timeout) của xác thực gốc cũng sử dụng cùng kết quả không khả dụng này.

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

Một trình xác minh không khả dụng trả về HTTP 503 với mã lỗi ổn định
`authentication_unavailable`; nó không thực thi trình xử lý ẩn danh hoặc xóa
cookie. Sự phân biệt này được giữ nguyên trong các yêu cầu đơn lẻ và cả lô tuần tự
lẫn lô song song. Nó cho phép trình chỉnh sửa giữ lại bản nháp trong thời gian gián đoạn mà không
cấp thẩm quyền từ danh tính trình duyệt được lưu đệm. Phản hồi công khai lược bỏ
lỗi cơ sở dữ liệu/nhà cung cấp bên dưới.

## Ngữ nghĩa lỗi {#failure-semantics}

Đường dẫn thực thi kiểm soát của Netron ném ra một `TitanError` thuần túy mang theo một
**mã** lỗi (không phải các lớp con `AuthError`/`PermissionError`):

| Lỗi                                       | Đối tượng ném ra                             | Mã / Trạng thái              |
| ----------------------------------------- | -------------------------------------------- | ---------------------------- |
| Không có thông tin đăng nhập              | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Token không hợp lệ                        | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Đã xác thực nhưng policy từ chối          | `TitanError`                                 | `FORBIDDEN` / 403            |

Hãy phân biệt dựa trên **mã lỗi** (`code`), không dựa trên lớp — ví dụ:
`err.code === ErrorCode.UNAUTHORIZED` so với `ErrorCode.FORBIDDEN` (hoặc trạng thái
HTTP 401/403). Các lớp `AuthError` / `PermissionError` có tồn tại
trong module lỗi (cả hai đều kế thừa `HttpError`, vốn kế thừa
`TitanError`), nhưng tầng xác thực không khởi tạo chúng, nên
`instanceof AuthError` sẽ không khớp với một lỗi xác thực được ném ra.

## Các anti-pattern {#anti-patterns}

- **Kiểm tra xác thực bên trong thân phương thức.** Làm vô hiệu hóa framework policy.
  Hãy dùng `@Auth(...)`. Kiểm tra nội tuyến làm trùng lặp policy và bị lệch
  so với phần còn lại của codebase.
- **Một super-scope duy nhất (`'admin'`).** Mô hình scope phẳng sẽ sụp đổ
  khi hệ thống phát triển. Hãy ưu tiên các scope phân cấp (`orders:*`,
  `orders:read`, `orders:write`) để có thể cấp quyền tối thiểu.
- **Xác thực là bước kiểm tra duy nhất.** Xác thực chỉ cho biết *ai* được phép gọi. Nó không
  cho biết *dữ liệu đầu vào có hợp lệ hay không* hoặc *tài nguyên có đang ở
  đúng trạng thái hay không*. Hãy kết hợp với `@Validate` và các kiểm tra nghiệp vụ miền.
