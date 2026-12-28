---
sidebar_position: 14
id: "vi/omnitron/auth-rbac"
slug: "/vi/docs/omnitron/auth-rbac"
title: "Xác thực & RBAC"
description: "Xác thực, phiên đăng nhập, JWT, vai trò RBAC và lan truyền ngữ cảnh RLS."
locale: "vi"
canonicalId: "omnitron/auth-rbac"
canonicalSha256: "1f84eb822b5eb50e"
---

# Xác thực & RBAC {#auth-rbac}

:::info
Trang này đề cập đến bề mặt xác thực **hướng vận hành viên (operator)**
(CLI, ứng dụng web, MCP, giao tiếp giữa các dịch vụ). Đối với các thành phần
phân quyền cơ bản không phụ thuộc framework (ngữ pháp quyền hạn, ghi đè theo
từng người dùng, điều kiện ABAC, cầu nối RLS, nhật ký kiểm toán), hãy bắt đầu
tại [Xác thực & Phân quyền](../auth/index.md).
:::

Omnitron xác thực cả vận hành viên (con người) lẫn danh tính máy trên mặt phẳng điều khiển. Tài liệu [Truy cập Console](./access.md) mô tả luồng quản lý tài khoản đã được triển khai dùng chung giữa ứng dụng web và CLI. Các ví dụ về danh tính người dùng cuối bên dưới là các mẫu tích hợp ứng dụng; chúng không phải là các phương thức đăng nhập bổ sung vào Console.

## Ba bề mặt định danh {#three-identity-surfaces}

| Bề mặt | Nguồn tin cậy | Luồng xác thực |
| ------- | ------------ | --------- |
| CLI cục bộ | Quyền tệp ở cấp hệ điều hành (Unix socket `0o600`) | Quản trị viên ngầm định — không cần JWT |
| Ứng dụng web / CLI từ xa | JWT do `OmnitronAuth.signIn` cấp | Peer được xác thực bằng token; thẩm quyền hiện tại được kiểm tra ở mỗi lần gọi |
| Giao tiếp giữa các dịch vụ (cluster, fleet, sync) | Khóa bí mật ký riêng của từng node được tiếp cận qua kết nối SSH đã đăng ký | JWT `service_role` ngắn hạn trên một peer đã được xác thực |

Các ứng dụng trong hệ sinh thái của bạn bổ sung bề mặt **thứ tư** — người dùng cuối
xác thực với một trong các ứng dụng của bạn. Mẫu được khuyến nghị
(được sử dụng bởi hệ thống tham chiếu production) là:

| Bề mặt của bạn | Nguồn tin cậy | Luồng xác thực |
| ------------ | ------------ | --------- |
| Cuộc gọi HTTP / WS của người dùng cuối | JWT do ứng dụng định danh *của bạn* cấp | Cùng một JWT được xác minh bởi mọi ứng dụng trong luồng fan-out |

## Ba vai trò RBAC {#three-rbac-roles}

| Vai trò | Kế thừa | Quyền hạn thực hiện |
| ---- | -------- | ---------------- |
| `viewer` | — | Chỉ đọc: list / inspect / status / metrics / health / logs |
| `operator` | `viewer` | Viewer + vòng đời dịch vụ: start / stop / restart / reload / scale |
| `admin` | `operator`, `viewer` | Operator + thực thi tùy ý, SSH, tự động hóa, shutdown / reloadConfig / secrets / setMetricsEnabled |

Việc nạp dữ liệu sao chép (replication ingestion) và xác nhận outbox yêu cầu thẩm quyền quản trị viên
hoặc dịch vụ. Vận hành viên (`operator`) có thể kiểm tra chẩn đoán nhưng không thể giả mạo bằng chứng
lưu trữ bền vững hoặc giải phóng các bản ghi đang chờ trong hàng đợi.

Các phương thức khai báo danh sách vai trò tường minh thông qua `VIEWER_ROLES`, `OPERATOR_ROLES` và `ADMIN_ROLES`. Hệ thống phân cấp dùng chung trong `@omnitron-dev/access/roles` cũng hỗ trợ kiểm tra chủ thể trực tiếp tại các ranh giới tài khoản và terminal. Các vai trò không xác định sẽ không được cấp bất kỳ quyền ngầm định nào.

Việc xác thực token của người dùng trên master đọc vai trò tài khoản hiện tại từ PostgreSQL. Một claim vai trò trong JWT cũ không thể duy trì vai trò đã bị giáng cấp. `OmnitronAccess.describe()` suy xuất danh mục giao diện người dùng (UI catalog) từ các decorator của những dịch vụ đang chạy và các quy tắc phân quyền Titan. Xem [hành vi thu hồi](./access.md#change-roles-and-revoke-sessions).

```typescript
// From the daemon RPC service:
@Public({ auth: { roles: VIEWER_ROLES } })   // ['admin','operator','viewer']
async list(): Promise<ProcessInfoDto[]> { /* ... */ }

@Public({ auth: { roles: OPERATOR_ROLES } }) // ['admin','operator']
async startApp(...) { /* ... */ }

@Public({ auth: { roles: ADMIN_ROLES } })    // ['admin']
async shutdown(...) { /* ... */ }

@Public({ auth: { allowAnonymous: true } })  // no token required
async ping() { /* ... */ }
```

→ Xem [Bề mặt Daemon / RPC](./daemon.md#rpc-surface--omnitrondaemon-service)
để biết bảng ánh xạ vai trò đầy đủ theo từng phương thức.

## JWT dùng chung trên các ứng dụng fan-out {#shared-jwt-across-fan-out-apps}

Một chủ sở hữu định danh (identity owner) phát hành token người dùng; mỗi backend xác minh chữ ký
của token đó và hỏi chủ sở hữu để lấy phiên và các quyền được cấp hiện tại. Chỉ riêng tính hợp lệ
của chữ ký không đủ để xác lập thẩm quyền hiện tại. Hãy giữ thông tin xác thực của con người và dịch vụ
dưới sự kiểm soát tường minh của bên phát hành (issuer), và cô lập các khóa bí mật ký theo ranh giới tin cậy.

```mermaid
sequenceDiagram
  participant U as User
  participant App as Application backend
  participant Auth as Session authority
  participant DB as Canonical database
  U->>App: Request with access token
  App->>App: Verify signature, issuer and expiry
  App->>Auth: Authenticated session and subject lookup
  Auth->>DB: One consistent session, account and grants snapshot
  DB-->>Auth: Current authority
  Auth-->>App: Live session and permissions
  App->>App: Enforce role, permission and resource policy
  App-->>U: Response
```

## Mẫu factory xác thực dùng chung {#shared-auth-factory-pattern}

Sử dụng [preset shared-session](../titan/modules/shared-session.md) được cung cấp sẵn
và cung cấp một bộ điều hợp `sessionAuthority(sessionId, userId)` do ứng dụng sở hữu.
Bên sở hữu đọc trực tiếp cơ sở dữ liệu của mình; các backend khác gọi dịch vụ
`SessionAuthority` được bảo vệ. Chia sẻ phần đấu nối khởi tạo (bootstrap wiring) trong một gói workspace duy nhất,
đồng thời giữ các định nghĩa chính sách trong tầng Access an toàn cho trình duyệt.

Chế độ tương thích registry hỗ trợ `sessionRedis` và `sessionLookup`, nhưng
không bao giờ tự động khôi phục các mục trong bộ nhớ đệm. Việc khôi phục bộ nhớ đệm và thu hồi
phải dùng chung một giao thức tuần tự hóa (serialization). Một lần truy cập trúng Redis không chứng minh được rằng
một lần thu hồi hoặc chỉnh sửa quyền mới hơn trong cơ sở dữ liệu đã được lan truyền.

## Thẩm quyền ứng dụng không cần nhân bản engine chính sách {#application-authority-without-duplicate-policy-engines}

Giữ tách biệt ba trách nhiệm sau:

- **Access** đánh giá các khóa quyền, hệ thống phân cấp vai trò hệ thống và các chính sách phiên.
- **Titan / Titan Auth** xác thực thông tin đăng nhập, phân giải thẩm quyền hiện tại, cô lập
  ngữ cảnh lời gọi và thực thi kiểm soát truy cập ở tầng transport/phương thức.
- **Ứng dụng** sở hữu các bản ghi tài khoản, gán quyền và tài nguyên của chính nó.
  Bộ điều hợp chuẩn (canonical adapter) của ứng dụng đọc một ảnh chụp (snapshot) cơ sở dữ liệu nhất quán và sử dụng
  các vị từ dùng chung; các điều khiển trên CLI và trình duyệt tiêu thụ thẩm quyền này.

Một vai trò quyền ứng dụng có thể tái sử dụng nên tham chiếu đến một định nghĩa, chứ không sao chép
các quyền được cấp của nó vào từng tài khoản. Giữ thứ hạng hệ thống tách biệt với các định nghĩa như vậy:
việc đổi tên một vai trò tùy chỉnh không được phép tạo ra một danh tính dịch vụ hay một cấp bậc quản trị.
Hợp nhất (union) các quyền được cấp áp dụng, nhưng phải yêu cầu **tất cả** các chính sách phiên đang áp dụng.
Các định nghĩa được gán bị thiếu phải bị từ chối truy cập thay vì âm thầm loại bỏ các hạn chế.

Tuần tự hóa các thay đổi gán quyền nhạy cảm cùng với chủ thể thực hiện, đối tượng đích và các định nghĩa vai trò
hiện tại. Xác minh trần ủy quyền (delegation ceiling) và commit bản ghi kiểm toán trong
cùng một [giao dịch cơ sở dữ liệu Titan](../titan/modules/database.mdx). Một biểu mẫu nên
mang theo phiên bản hoặc các mục gán quyền mà nó đã chỉnh sửa, để các thay đổi đồng thời trả về
lỗi xung đột thay vì ghi đè lên công việc của một quản trị viên khác.

Việc xoay vòng refresh token, gia hạn phiên và phát hành access token cũng thuộc về
cùng một giao dịch. Lỗi ký hoặc lỗi kho lưu trữ thẩm quyền phải giữ nguyên
thông tin xác thực refresh đã gửi lên. Các repository tham gia vào ngữ cảnh giao dịch của Titan,
nơi ủy thác hành vi transaction/savepoint cho Kysera; chúng không được tự bắt đầu một
giao dịch độc lập bên trong thao tác. Cập nhật các bộ nhớ đệm tương thích sau khi
commit, và giữ chúng tách biệt khỏi các quyết định phân quyền.

Đây là các yêu cầu tích hợp phía ứng dụng. Preset shared-session không
tạo sẵn lược đồ gán vai trò, kho lưu trữ refresh token hay trình chỉnh sửa cho ứng dụng.

## Kích hoạt bản cập nhật phân quyền {#activate-an-authorization-update}

Hãy coi controller, execution owner thường trú và các runtime của ứng dụng là những
artifact riêng biệt. Một lần chuyển giao (handoff) backend thành công sẽ cập nhật controller; nó không
thay thế mã nguồn đã được nạp sẵn bởi owner hoặc bởi một ứng dụng. Hãy kiểm tra từng
artifact trước khi tuyên bố đợt triển khai bảo mật đã hoàn tất. Việc khởi động lại owner
đòi hỏi một khoảng thời gian bảo trì ứng dụng; đừng suy đoán khả năng nâng cấp owner không gián đoạn
từ `handoffSupported`.

Đối với một session authority dùng chung, hãy áp dụng các thay đổi lược đồ bổ sung tương thích trước,
sau đó mới cập nhật authority, các dịch vụ tiêu thụ nó và giao diện quản lý tài khoản. Cấu hình
endpoint của authority một cách tường minh. Cấp cho các client Netron đồng thời những danh tính định tuyến
duy nhất; một nhãn chẩn đoán dùng chung không phải là danh tính. Trước khi khởi chạy
một artifact, hãy xác minh rằng bộ điều hợp khởi tạo (bootstrap adapter) và ứng dụng của nó phân giải cùng một
runtime Titan.

So sánh `omnitron access show --json` với mục **Access** trên Console, nhưng cần lưu ý đến
danh tính của chúng: local socket chỉ dành cho owner cấp quyền quản trị viên cục bộ,
trong khi trình duyệt mang vai trò của tài khoản đã đăng nhập. Xác minh một `viewer`
và một `operator` thông qua giao vận token thực tế, bao gồm các lời gọi trực tiếp đến những
phương thức bị từ chối. Chỉ ẩn một mục điều hướng không phải là kiểm tra quyền. Thay đổi
vai trò của tài khoản kiểm thử khi đang kết nối và xác minh việc thu hồi phiên; xóa
tài khoản tạm thời cùng các phiên của nó sau khi kiểm tra xong.

Giữ lại các cột bổ sung trong quá trình khôi phục mã nguồn (rollback). Một khi các gán quyền mới hoặc
các hạn chế phiên đã được sử dụng, một artifact cũ hơn vốn bỏ qua chúng không phải là mục tiêu rollback
an toàn ngay cả khi nó vẫn đọc được lược đồ. Hãy kiểm tra cả tính tương thích dữ liệu lẫn
ngữ nghĩa phân quyền trước khi khôi phục.

## Bộ nhớ đệm token {#token-cache}

Preset shared-session và daemon Omnitron tắt việc lưu đệm kết quả
xác thực. Việc xác minh chữ ký có thể được lưu đệm độc lập. Netron xác thực lại
các peer sử dụng token bền bỉ trước mỗi lần gọi, nhờ đó một thay đổi vai trò trực tiếp
sẽ đi thẳng tới cổng kiểm tra phương thức mà không cần kết nối lại. Thời hạn hết hạn (`exp`) cũng giới hạn kết quả được lưu đệm
khi một ứng dụng khác bật bộ nhớ đệm một cách tường minh.

Lỗi từ kho lưu trữ thẩm quyền vẫn trả về mã 503. Chúng không cho phép sử dụng phân quyền cũ (stale authorization).
Các thao tác đang thực thi (in-flight) giữ nguyên ngữ cảnh mà chúng đã được chấp nhận khi vào; các thao tác ghi thay đổi
quan trọng bắt buộc phải bổ sung kiểm tra quyền sở hữu và thẩm quyền ở cấp độ giao dịch.

## Ràng buộc token qua `cnf.fp` {#token-binding-via-cnffp}

Xác thực JWT tiêu chuẩn có một điểm yếu: một token ngắn hạn bị đánh cắp
vẫn hoạt động cho đến khi hết hạn. **`cnf.fp` ràng buộc JWT với một chuỗi
refresh** — nếu chuỗi này xoay vòng hoặc bị thu hồi, JWT sẽ trở nên
không hợp lệ ngay lập tức kể cả trước khi hết hạn.

Cách thức hoạt động:

1. Ứng dụng định danh phát hành một refresh token và ghi nhận id `rtid` của nó.
2. Khi tạo access JWT, ứng dụng đóng dấu
   `cnf.fp = HMAC(secret, rtid)` vào các claim của JWT.
3. Mỗi backend, sau khi xác minh chữ ký + phiên, còn thực hiện thêm:
   a. Tra cứu id refresh token **đang hoạt động hiện tại** của phiên
      từ ảnh chụp thẩm quyền chuẩn (canonical authority snapshot).
   b. Tính `HMAC(secret, currentRtid)`.
   c. Nếu `cnf.fp` không khớp → từ chối với mã 401.

Kết quả: nếu chuỗi refresh xoay vòng (người dùng đăng nhập ở nơi khác)
hoặc bị thu hồi (người dùng đổi mật khẩu), JWT lập tức ngừng
hoạt động mà không cần chờ đến `exp`.

```typescript
createJwtAuthManager({
  // ...
  cnfHmacSecret: process.env.JWT_SECRET,  // typically the same JWT signing key
});
```

Khóa bí mật HMAC theo quy ước chính là khóa ký JWT
— cùng một bề mặt xoay vòng được xử lý bởi cơ chế `kid`.

## Xoay vòng refresh token {#refresh-token-rotation}

```mermaid
sequenceDiagram
  participant Client
  participant Auth as identity app

  Client->>Auth: POST /sign-in
  Auth-->>Client: { access: JWT(short), refresh: rtid_1 }
  Note over Client: rtid_1 stored in HttpOnly cookie

  loop access expires
    Client->>Auth: POST /refresh (rtid_1)
    Auth->>Auth: mark rtid_1 used<br/>create rtid_2
    Auth-->>Client: { access: JWT(cnf.fp = HMAC(rtid_2)), refresh: rtid_2 }
    Note over Client: rtid_1 now used<br/>only rtid_2 is presentable
  end

  Note over Client: token stolen and used after refresh
  Note over Auth: stolen JWT carries cnf.fp(rtid_1)<br/>session's<br/>currently-active is rtid_2 → mismatch → 401
```

Refresh token là **dùng một lần** — việc sử dụng `rtid_N` sẽ vô hiệu hóa nó
và tạo ra `rtid_N+1`. Việc tái sử dụng một refresh token cũ là một
tín hiệu mạnh mẽ cho thấy token đã bị đánh cắp.

## Xác minh JWT đa khóa (xoay vòng không gián đoạn) {#multi-key-jwt-verification-rotation-without-downtime}

```typescript
JwtModule.forRoot({
  algorithm: 'HS256',
  jwtSecret: 'current-key',                  // legacy / fallback
  verificationKeys: {
    'k2025-01': 'older-key-still-valid',
    'k2025-04': 'current-key',
    'k2025-07': 'next-key',
  },
});
```

Khi phát hành, đặt `kid: 'k2025-04'` trong phần header của JWT. Các bộ xác minh
chọn khóa tương ứng theo `kid`. Thực hiện xoay vòng theo các bước:

1. Thêm khóa mới dưới một `kid` mới.
2. Bắt đầu ký bằng `kid` mới (trên mọi nơi — triển khai đồng bộ).
3. Chờ cho tất cả token dùng khóa cũ hết hạn (`exp`).
4. Xóa khóa cũ khỏi `verificationKeys`.

Không gián đoạn dịch vụ, không buộc người dùng đăng xuất.

## Lan truyền ngữ cảnh RLS {#rls-context-propagation}

Trình quản lý xác thực của Netron điền `authContext` vào metadata của lời gọi;
**invocation wrapper** ánh xạ thông tin đó thành một phạm vi RLS của kysera
để các chính sách Postgres nhìn thấy đúng các biến phiên.

```typescript
// Shared wrapper:
import { mapAuthToRLSContext } from '@omnitron-dev/titan/netron/auth';
import { rlsContext }          from '@omnitron-dev/titan-database/rls';

export function createRlsInvocationWrapper() {
  return async (metadata: Map<string, unknown>, fn: () => Promise<unknown>) => {
    const authCtx = metadata.get('authContext') as AuthContext | undefined;
    if (authCtx) {
      const rlsCtx = mapAuthToRLSContext(authCtx);
      return rlsContext.runAsync(rlsCtx, fn);
    }
    return fn();
  };
}

// Supply this object as the auth option in the application's Netron configuration.
const auth = {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),
};
```

Một lời gọi đã xác thực sẽ cài đặt ngữ cảnh RLS của nó trong suốt thời gian thực thi cuộc gọi. Các repository được cấu hình plugin Kysera RLS sẽ đọc ngữ cảnh đó. Wrapper này cho các cuộc gọi không có ngữ cảnh xác thực đi thẳng tới phương thức công khai của ứng dụng và các chính sách cơ sở dữ liệu.

:::note{title="Một wrapper, hai nơi áp dụng"}
`transport/http/server.ts` áp dụng wrapper này trên từng yêu cầu. Mọi socket
transport — WebSocket, TCP, Unix — đều điều phối qua
`remote-peer.ts`, nơi áp dụng wrapper này trên từng lời gọi tại nhánh `CALL`
và dựng một bản đồ metadata có cùng cấu trúc, vì vậy một wrapper
viết cho HTTP sẽ hoạt động y hệt mà không cần chỉnh sửa.

Cho đến gần đây chỉ có nửa HTTP tồn tại, và một cuộc gọi đến
qua WebSocket đã chạy mà **không có ngữ cảnh RLS**. Tình huống đó thất bại theo hướng đóng (fail closed)
thay vì mở — kysera gán cho `SELECT` một vị từ bất khả thi
và khiến `UPDATE` / `DELETE` không chạm tới hàng nào — nên nó biểu hiện thành một
trang realtime trống trơn, đó là lý do lỗi tồn tại lâu: câu trả lời sai
trông giống như không có dữ liệu hơn là một lỗi.
:::

## Các mẫu phân cấp vai trò cho RBAC của người dùng cuối {#role-hierarchy-patterns-for-end-user-rbac}

Đối với hệ thống vai trò riêng của ứng dụng (tách biệt với các
vai trò operator ở trên), hãy khai báo một cấu trúc phân cấp và để các hàm thư viện
xử lý thứ tự ưu tiên:

```typescript
// packages/auth-utils/src/role-hierarchy.ts
export const ROLE_PRIORITY = {
  guest:     0,
  user:      10,
  contributor: 20,
  moderator: 50,
  admin:     100,
} as const;

export type RoleName = keyof typeof ROLE_PRIORITY;

export function effectiveLevel(roles: readonly RoleName[]): number {
  return Math.max(0, ...roles.map(r => ROLE_PRIORITY[r] ?? 0));
}

export function canModerateUserWithRole(
  actor: readonly RoleName[],
  target: readonly RoleName[],
): boolean {
  return effectiveLevel(actor) > effectiveLevel(target);
}

export function visibleRolesFor(viewerRoles: readonly RoleName[]): RoleName[] {
  const cap = effectiveLevel(viewerRoles);
  return (Object.keys(ROLE_PRIORITY) as RoleName[]).filter(r => ROLE_PRIORITY[r] <= cap);
}
```

Phân cấp tập trung = không cần kiểm tra rời rạc theo từng tính năng. Khả năng hiển thị
phân tầng (kết quả tìm kiếm, xem hồ sơ) và kiểm duyệt phân tầng
(ai có thể cấm ai) đều được cấu thành từ các thành phần cơ bản này.

## Các endpoint ẩn danh và service-to-service {#anonymous-and-service-to-service-endpoints}

Ba hình thái xác thực cho mỗi phương thức:

```typescript
// 1. Public — anyone with socket access
@Public({ auth: { allowAnonymous: true } })
async ping() { /* ... */ }

// 2. Authenticated user — any logged-in user
@Public({ auth: { roles: ['user', 'admin'] } })
async getProfile() { /* ... */ }

// 3. Recipient protocol — authenticated machine only
@Public({ auth: { roles: ['service_role'] } })
async prepareNodeStackStop(data: NodeStackStopRequest) { /* ... */ }
```

Luồng master-to-node được triển khai trong `cluster/mesh-link.ts` và `cluster/slave-connector.ts`. Nó sử dụng kết nối SSH đã đăng ký của node để lấy bí mật ký (signing secret) của node đó, cấp một HS256 JWT với issuer `omnitron` và vai trò `service_role` (thời hạn mặc định năm phút), sau đó xác thực peer kết nối liên tục. Mỗi RPC phải cho phép rõ ràng danh tính đó. `CONTROL_PLANE_ROLES` và `CONTROL_PLANE_READ_ROLES` giúp tái sử dụng sự phân biệt này.

Danh tính máy (machine identity) nằm ngoài hệ thống phân cấp vai trò của con người. Nó không cấp quyền quản trị tài khoản hay SSH tương tác. Không tạo tài khoản người dùng với `service_role`, không tái sử dụng phiên Console làm thông tin xác thực máy, hoặc suy diễn quyền truy cập máy từ thứ hạng vai trò.

## Mẫu API key (cho các tích hợp headless) {#api-key-pattern-for-headless-integrations}

Đối với các CI agent, tích hợp đối tác, hoặc client chạy script không nên đi qua luồng đăng nhập tương tác:

```typescript
// In your identity app:
async createApiKey(userId: string, scopes: string[], expiresAt?: Date) {
  const apiKey = `pk_${crypto.randomBytes(32).toString('base64url')}`;
  const hash   = await argon2.hash(apiKey);
  await db.insertInto('api_keys').values({ userId, hash, scopes, expiresAt }).execute();
  return apiKey;     // returned ONCE; not stored in plaintext anywhere
}

async verifyApiKey(presented: string): Promise<AuthContext | null> {
  // Look up by prefix (first 8 chars) for fast filter
  const candidates = await db.selectFrom('api_keys')
    .where('hashPrefix', '=', presented.slice(3, 11))
    .selectAll().execute();
  for (const row of candidates) {
    if (await argon2.verify(row.hash, presented)) {
      return buildAuthContext(row.userId, row.scopes);
    }
  }
  return null;
}
```

Sau đó trong auth manager của bạn, chấp nhận JWT hoặc API key:

```typescript
if (token.startsWith('pk_')) return verifyApiKey(token);
return verifyJwt(token);
```

API key mang danh sách scope riêng — hẹp hơn các vai trò JWT — nên một key bị lộ chỉ mở được đúng những cánh cửa bạn đã cấp cho nó.

## Yếu tố xác thực thứ hai TOTP / WebAuthn {#totp--webauthn-second-factor}

Đối với người dùng là con người (đặc biệt là quản trị viên), yêu cầu yếu tố xác thực thứ hai khi đăng nhập:

```typescript
async signIn({ email, password, totpCode }) {
  const user = await this.users.verifyPassword(email, password);
  if (!user) throw Errors.unauthorized('invalid credentials');

  if (user.totpEnabled) {
    if (!totpCode) return { requires2fa: true };
    const ok = await verifyTotp(user.totpSecret, totpCode, /* window */ 1);
    if (!ok) throw Errors.unauthorized('invalid 2FA code');
  }

  return this.createSession(user);
}
```

WebAuthn / passkey bảo mật hơn; cùng một dạng luồng xử lý.

Console hiện tại chưa có luồng đăng ký hoặc xác minh MFA. Các trường `totpEnabled` / `pgpEnabled` được lưu trữ không triển khai luồng này. `requiresMfa` không phải là tùy chọn RPC được thực thi bởi Titan. Một cổng yếu tố thứ hai trong tương lai phải xác minh bằng chứng ở phía máy chủ, gắn kết nó với phiên hiện tại và thực thi trong đường dẫn ủy quyền dùng chung trước khi giao diện UI có thể quảng bá tính năng đó.

## Khôi phục tài khoản đã ghép nối với tư cách chủ sở hữu bản cài đặt {#installation-owner-recovery}

*Giao thức v1 (Omnitron 0.4.17+).* Một chủ sở hữu bản cài đặt (installation owner) đã được đăng ký trước có thể thay thế mật khẩu của một tài khoản đã ghép nối trong một ứng dụng tham gia sau khi bị mất quyền truy cập ứng dụng. Khác với thao tác đổi mật khẩu thông thường, chỉ riêng một vai trò daemon hoặc Unix socket cục bộ không thể thiết lập danh tính này.

### Khởi tạo ủy quyền bản cài đặt {#commissioning-owner-recovery}

1. **Tạo passkey của chủ sở hữu:** mở `/auth/owner-recovery/enroll` trên origin HTTPS của Console để tạo một passkey ES256 xác minh người dùng và xuất `id`, `publicKey` (SPKI PEM) cùng `userHandle`. Giữ khóa ủy quyền Ed25519 ngoại tuyến trên máy cấp phát (provisioning host).
2. **Ký manifest ngoại tuyến:** thiết lập các ID bất biến cho bản cài đặt/chủ sở hữu/chủ thể (installation/owner/subject), các thế hệ (generation) dương, các origin HTTPS chính xác, khóa công khai của controller và bên nhận, descriptor của passkey đã xuất, và `enrollmentTokenHash` (SHA-256 chữ thường của một token đăng ký base64url 32 byte ngẫu nhiên được trao riêng cho chủ sở hữu):

   ```bash
   omnitron access sign-owner-recovery manifest.json \
     --key-file offline-key.pem \
     --output signed-manifest.json
   ```

3. **Cấp phát hai kho lưu trữ độc lập:** tạo hai tệp thông thường rỗng `0600` thuộc sở hữu của daemon (`databasePath` và `continuityPath`) trong hai thư mục `0700` riêng biệt với các chính sách sao lưu/khôi phục độc lập. SQLite sử dụng một rollback super-journal trên cả hai tệp để phát hiện tình trạng khôi phục snapshot trên một kho đơn lẻ.
4. **Cấu hình controller:** ghi một tệp JSON thẩm quyền `0600` thuộc sở hữu của daemon chứa `commissioningPublicKey`, `signingPrivateKey` (PKCS#8 PEM), `databasePath`, `continuityPath` và `commission` (manifest đã ký), đồng thời thiết lập `ownerRecovery.authorityFile` trong `~/.omnitron/config.json` của master. Các slave không bao giờ công khai dịch vụ thẩm quyền này.
5. **Ghép nối khi vẫn đang đăng nhập:** chủ sở hữu bắt đầu ghép nối từ phiên ứng dụng đang hoạt động của họ, gửi token đăng ký trên Console và xác minh passkey. `OmnitronOwnerRecovery.enroll` trả về **8 mã khôi phục ngoại tuyến 128-bit dùng một lần** duy nhất một lần — hãy lưu trữ chúng tách biệt khỏi trình xác thực (authenticator). Dịch vụ thẩm quyền giới hạn số lượng yêu cầu đang chờ duyệt ở mức `64` và giới hạn số lần thử mã ngoại tuyến ở mức `8` lần mỗi 5 phút.

### Giao thức khôi phục runtime năm bước {#owner-recovery-runtime-protocol}

1. **Begin:** backend của ứng dụng gọi `OmnitronOwnerRecovery@1.0.0.begin` qua Netron đã xác thực, gắn kết một intent digest và thời hạn 5 phút vào một phiên trình duyệt riêng tư có thời hạn.
2. **Approve:** trên origin HTTPS đã đăng ký của controller (`/auth/owner-recovery`), chủ sở hữu xác minh assertion WebAuthn và gửi một mã ngoại tuyến tới `approve`, tiêu thụ mã một cách nguyên tử (atomic) và giành khóa chủ thể (subject lock).
3. **Return:** controller cấp một continuation dùng một lần, sống ngắn chỉ cho trình duyệt đã chứng thực, trình duyệt này gửi lại về callback HTTPS đã đăng ký của ứng dụng kèm theo bước kiểm tra cùng phiên trình duyệt.
4. **Claim & apply:** chủ sở hữu nhập mật khẩu mới trên origin của ứng dụng; ứng dụng gọi `claim` để nhận một quyền cấp tách biệt theo miền (domain-separated grant) và chạy `ApplicationOwnerRecovery@1.replaceOwnPassword`, cập nhật trình xác minh mật khẩu, tăng epoch thu hồi phiên và ghi lại biên lai đã ký trong một giao dịch duy nhất.
5. **Acknowledge / reconcile:** ứng dụng gửi biên lai đã ký tới `acknowledge`. Nếu phản hồi bị mất sau bước `claim`, các bản sao (replica) đối soát thông qua `status`, `receipt` và `fence` (`cancel` chỉ đóng các thao tác chưa được `claim`; việc thử lại không thể cấp lại thẩm quyền chỉ từ một operation ID).

[Tích hợp ứng dụng](../titan/modules/auth.mdx#owner-recovery-protocol) · [Giao thức khởi tạo ủy quyền và khôi phục](https://github.com/omnitron-dev/omni/blob/v0.4.42/apps/omnitron/OWNER-ACCESS-RECOVERY.md)

## Xác thực trong WebSocket {#auth-in-websockets}

Xác thực WS chỉ được kiểm tra trên **yêu cầu nâng cấp (upgrade request)**:

```typescript
ws.on('upgrade', async (req) => {
  const token = extractBearer(req) ?? extractCookieToken(req);
  if (!token) return ws.reject(401);
  const authCtx = await authManager.verify(token);
  ws.context = authCtx;
});
```

Sau khi nâng cấp, Netron giữ kín thông tin xác thực và xác thực lại thẩm quyền của nó trước mỗi lần gọi. Các thay đổi về vai trò sẽ tới cổng phương thức; các thông tin xác thực đã bị thu hồi hoặc hết hạn sẽ bị từ chối. Thông tin xác thực không bao giờ bị lộ trong ngữ cảnh được tuần tự hóa (serialized context).

Đối với việc xoay vòng token khi socket đang mở: client nhận một thông báo đẩy `token.expiring-soon`, làm mới token qua HTTP, và kết nối lại WS. Ứng dụng cũng có thể sử dụng một tác vụ xác thực được bật tường minh; các ứng dụng chỉ dùng cookie HTTP nên giữ nguyên luồng làm mới đã thiết lập của mình.

## Lưu trữ runtime riêng tư {#private-runtime-storage}

Trên các hệ thống POSIX, các thư mục runtime được niêm phong ở quyền `0700` còn các tệp trạng thái, sao lưu và nhật ký ở quyền `0600`. Quá trình niêm phong mở mục tiêu mà không đi theo symlink lá (leaf symlink), kiểm tra loại tệp và chủ sở hữu, thay đổi quyền trên tệp đang mở đó và xác minh kết quả. Các tệp hard-link dùng chung và chủ sở hữu không tương thích đều bị từ chối. Việc thay đổi quyền thất bại là một lỗi thao tác, chứ không phải một bản sao lưu không an toàn thành công.

Tệp chính phải tồn tại. Các tệp đi kèm SQLite `-wal`/`-shm` tùy chọn bị thiếu được phép bỏ qua; các lỗi truy cập khác được lan truyền tiếp. Không sử dụng symlink để thay thế cho các tệp runtime riêng tư. Các kiểm tra này đặc thù cho POSIX; các bản triển khai Windows cần chính sách ACL chỉ dành cho chủ sở hữu tương đương. Chúng không biến một thư mục cha có thể ghi thành một sandbox chống lại một tiến trình cục bộ có đặc quyền.

## Ghi nhật ký kiểm toán {#audit-logging}

Daemon lưu trữ các sự kiện control-plane thông qua `AuditService`. Các trường truyền tải (wire fields) hiện tại là `action`, `resourceType`, `resourceId` và `details`; danh tính tác nhân đến từ ngữ cảnh yêu cầu. Đọc các sự kiện thông qua trang **Audit** của Console hoặc `omnitron audit`.

Việc tạo tài khoản, thay đổi vai trò và thu hồi phiên ghi các dòng kiểm toán của chúng trong cùng giao dịch PostgreSQL với thao tác thay đổi dữ liệu. Lỗi ghi kiểm toán sẽ rollback chúng. SSH tương tác yêu cầu ghi kiểm toán thành công trước khi thay đổi độ tin cậy máy chủ (host trust) hoặc mở phiên; việc hoàn tất vòng đời là nỗ lực tối đa (best effort). Nhiều đường dẫn vận hành cũ hơn vẫn sử dụng ghi kiểm toán nỗ lực tối đa để duy trì tính sẵn sàng. Các đảm bảo này khác nhau và không được mô tả như một chính sách kiểm toán fail-closed phổ quát.

Token, mật khẩu, khóa SSH, lệnh và bản ghi phiên terminal được loại trừ khỏi chi tiết kiểm toán tài khoản/terminal mới. Dấu vết trong cơ sở dữ liệu không phải là một kho lưu trữ bên ngoài chống giả mạo; các bản triển khai yêu cầu thuộc tính đó cần một kênh nhận kiểm toán (audit sink) được kiểm soát tách biệt.

## Các phản mẫu (anti-pattern) {#anti-patterns}

- **Kiểm tra xác thực trong các route HTTP tùy chỉnh yếu hơn bề mặt RPC.** Luôn gọi cùng một hàm kiểm tra quyền truy cập (`assertAccess`, `requireRole`) từ cả hai đường dẫn.
- **Đưa token vào URL.** Chúng sẽ xuất hiện trong log proxy, lịch sử trình duyệt, header referer. Luôn dùng `Authorization: Bearer`.
- **Không có `cnf.fp` trên các thao tác giá trị cao.** Một JWT 15 phút là ổn cho các API đọc; đối với các hành động phá hủy, hãy ưu tiên ràng buộc token (token-binding) để việc xoay vòng vô hiệu hóa ngay lập tức.
- **Bỏ qua RLS cho các dịch vụ "nội bộ".** Các caller nội bộ mang AuthContext riêng của chúng; ngay cả các truy vấn của chính ứng dụng danh tính cũng hưởng lợi từ RLS như một lớp phòng thủ theo chiều sâu.
- **API key không có scope.** Một API key không có scope là một thông tin xác thực toàn quyền trá hình. Luôn yêu cầu danh sách scope.
- **Dùng một key cho mọi thứ.** Tách biệt key theo từng tích hợp để việc xoay vòng / thu hồi có độ chi tiết cao.
- **Ghi log token.** Ngay cả ở mức debug, JWT trong log cho phép bất kỳ ai có quyền đọc log mạo danh người dùng. Hãy ghi log `kid` + `code` khi thất bại, không bao giờ ghi toàn bộ token.
- **`allowAnonymous: true` trên một endpoint thay đổi dữ liệu.** Hãy rõ ràng; tự động khám phá chỉ đọc thì ổn, nhưng bất kỳ thứ gì ghi trạng thái đều phải yêu cầu xác thực.

## Xem thêm {#see-also}

- [Daemon / Luồng xác thực](./daemon.md#auth-flow) — cơ chế xác thực của chính daemon
- [Truy cập Console](./access.md) — quản lý tài khoản và quyền hiệu lực
- [Không gian làm việc SSH](./terminal.md) — các terminal được ghim và quyền sở hữu
- [Tham chiếu dịch vụ](./services-reference.md) — `OmnitronAuth`, `OmnitronAccess` và các phương thức terminal
- [Thực hành tốt nhất / Xác thực dùng chung](./best-practices.md#shared-authentication-across-apps)
- [`titan-auth`](../titan/modules/auth.mdx) — tham chiếu mô-đun JWT
- [`titan-database`](../titan/modules/database.mdx) — plugin RLS
