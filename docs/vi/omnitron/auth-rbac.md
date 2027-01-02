---
sidebar_position: 14
id: "vi/omnitron/auth-rbac"
slug: "/vi/docs/omnitron/auth-rbac"
title: "Xác thực & RBAC"
description: "Xác thực, phiên làm việc, JWT, vai trò RBAC, lan truyền ngữ cảnh RLS."
locale: "vi"
canonicalId: "omnitron/auth-rbac"
canonicalSha256: "49734acffb6ae169"
---

# Xác thực & RBAC {#auth-rbac}

:::info
Trang này đề cập đến bề mặt xác thực **hướng vận hành viên**
(CLI, ứng dụng web, MCP, service-to-service). Đối với các thành phần cơ bản
về phân quyền độc lập với framework (ngữ pháp quyền hạn, ghi đè theo từng người dùng,
điều kiện ABAC, cầu nối RLS, nhật ký kiểm toán), hãy bắt đầu tại
[Xác thực & Phân quyền](../auth/index.md).
:::

Omnitron xác thực người vận hành và danh tính máy trên mặt phẳng điều khiển. Tài liệu [Truy cập Console](./access.md) mô tả luồng quản lý tài khoản đã triển khai được dùng chung giữa ứng dụng web và CLI. Các ví dụ về danh tính người dùng cuối dưới đây là các mẫu tích hợp ứng dụng; chúng không phải là phương thức đăng nhập Console bổ sung.

## Ba bề mặt danh tính {#three-identity-surfaces}

| Bề mặt | Nguồn tin cậy | Luồng xác thực |
| ------- | ------------ | --------- |
| CLI cục bộ | Quyền tệp ở cấp hệ điều hành (Unix socket `0o600`) | Quản trị viên ngầm định — không cần JWT |
| Ứng dụng web / CLI từ xa | JWT được cấp bởi `OmnitronAuth.signIn` | Peer xác thực bằng token; thẩm quyền hiện tại được kiểm tra ở mỗi lời gọi |
| Service-to-service (cluster, fleet, sync) | Khóa bí mật ký theo từng node được truy cập qua kết nối SSH đã đăng ký | JWT `service_role` ngắn hạn trên một peer đã xác thực |

Các ứng dụng trong hệ sinh thái của bạn bổ sung thêm bề mặt **thứ tư** — người dùng cuối
xác thực với một trong các ứng dụng của bạn. Mẫu được khuyến nghị
(được dùng bởi bản tham chiếu production) là:

| Bề mặt của bạn | Nguồn tin cậy | Luồng xác thực |
| ------------ | ------------ | --------- |
| Các lời gọi HTTP / WS của người dùng cuối | JWT được cấp bởi ứng dụng danh tính *của bạn* | Cùng một JWT được xác minh bởi mọi ứng dụng trong fan-out |

## Ba vai trò RBAC {#three-rbac-roles}

| Vai trò | Kế thừa | Những gì có thể làm |
| ---- | -------- | ---------------- |
| `viewer` | — | Chỉ đọc: list / inspect / status / metrics / health / logs |
| `operator` | `viewer` | Viewer + vòng đời: start / stop / restart / reload / scale |
| `admin` | `operator`, `viewer` | Operator + thực thi tùy ý, SSH, tự động hóa, shutdown / reloadConfig / secrets / setMetricsEnabled |

Việc tiếp nhận sao chép dữ liệu (replication ingestion) và xác nhận outbox (outbox acknowledgements) yêu cầu thẩm quyền quản trị viên hoặc
service. Operator có thể kiểm tra chẩn đoán nhưng không thể giả mạo bằng chứng
lưu trữ bền vững hoặc giải phóng các bản ghi đang xếp hàng.

Các phương thức khai báo danh sách vai trò tường minh thông qua `VIEWER_ROLES`, `OPERATOR_ROLES` và `ADMIN_ROLES`. Hệ thống phân cấp dùng chung trong `@omnitron-dev/access/roles` cũng hỗ trợ kiểm tra principal trực tiếp tại các ranh giới tài khoản và terminal. Các vai trò không xác định sẽ không nhận được bất kỳ quyền cấp ngầm định nào.

Việc xác thực token của người dùng trên node chủ (master) đọc vai trò tài khoản hiện tại từ PostgreSQL. Một claim vai trò trong JWT cũ không thể duy trì vai trò đã bị giáng cấp. `OmnitronAccess.describe()` suy ra danh mục UI từ các decorator của các service đang chạy và các quy tắc phân quyền của Titan. Xem [hành vi thu hồi quyền](./access.md#change-roles-and-revoke-sessions).

```typescript
// From the daemon RPC service:
@Public({ auth: { roles: CONTROL_PLANE_READ_ROLES } }) // ['admin','operator','viewer','service_role']
async list(): Promise<ProcessInfoDto[]> { /* ... */ }

@Public({ auth: { roles: OPERATOR_ROLES } }) // ['admin','operator']
async startApp(...) { /* ... */ }

@Public({ auth: { roles: ADMIN_ROLES } })    // ['admin']
async shutdown(...) { /* ... */ }

@Public({ auth: { allowAnonymous: true } })  // no token required
async ping() { /* ... */ }
```

→ Xem [Daemon / Bề mặt RPC](./daemon.md#rpc-surface--omnitrondaemon-service)
để biết bảng ánh xạ vai trò đầy đủ theo từng phương thức.

## JWT dùng chung qua các ứng dụng fan-out {#shared-jwt-across-fan-out-apps}

Một thực thể sở hữu danh tính (identity owner) cấp token người dùng; mỗi backend xác minh chữ ký của chúng
và hỏi thực thể sở hữu đó về phiên làm việc và các quyền hiện tại. Chỉ riêng tính hợp lệ của chữ ký
không thiết lập nên thẩm quyền hiện tại. Hãy giữ thông tin xác thực của người dùng và service dưới
sự kiểm soát tường minh của bên cấp phát (issuer), và cô lập khóa bí mật ký theo từng ranh giới tin cậy.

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
và truyền vào một bộ điều hợp `sessionAuthority(sessionId, userId)` do ứng dụng sở hữu.
Bên sở hữu đọc trực tiếp cơ sở dữ liệu của mình; các backend khác gọi tới
service `SessionAuthority` được bảo vệ. Chia sẻ cấu hình khởi tạo (bootstrap wiring) trong một gói workspace duy nhất,
trong khi giữ các định nghĩa chính sách ở lớp Access an toàn cho trình duyệt.

Chế độ tương thích registry hỗ trợ `sessionRedis` và `sessionLookup`, nhưng
không bao giờ tự động khôi phục các mục cache. Việc khôi phục cache và thu hồi phiên
phải dùng chung một giao thức tuần tự hóa. Một kết quả tìm thấy trong Redis (Redis hit) không chứng minh rằng một lệnh
thu hồi phiên hoặc chỉnh sửa quyền mới hơn trong cơ sở dữ liệu đã được lan truyền.

## Thẩm quyền ứng dụng không cần trùng lặp engine chính sách {#application-authority-without-duplicate-policy-engines}

Giữ ba trách nhiệm tách biệt nhau:

- **Access** đánh giá các khóa quyền hạn, hệ thống phân cấp vai trò hệ thống và chính sách phiên.
- **Titan / Titan Auth** xác thực thông tin đăng nhập, phân giải thẩm quyền hiện tại, cô lập
  ngữ cảnh lời gọi và thực thi kiểm soát truy cập ở mức transport/phương thức.
- **Ứng dụng** sở hữu tài khoản, phép gán và bản ghi tài nguyên của riêng nó. Bộ điều hợp
  chuẩn của nó đọc một snapshot cơ sở dữ liệu nhất quán và sử dụng các vị từ
  dùng chung; các cơ chế điều khiển CLI và trình duyệt tiêu thụ thẩm quyền này.

Một vai trò quyền hạn ứng dụng có thể tái sử dụng nên tham chiếu đến một định nghĩa, chứ không sao chép
các quyền của nó vào từng tài khoản. Giữ thứ hạng hệ thống tách biệt với các định nghĩa đó:
việc đổi tên một vai trò tùy chỉnh không được phép tạo ra danh tính service hay cấp bậc quản trị.
Hợp nhất các quyền áp dụng được, nhưng yêu cầu thỏa mãn **tất cả** các chính sách phiên áp dụng được. Thiếu
định nghĩa đã gán phải từ chối truy cập thay vì âm thầm gỡ bỏ các ràng buộc.

Tuần tự hóa các thay đổi gán quyền nhạy cảm cùng với chủ thể thực hiện, đối tượng đích và các định nghĩa vai trò
hiện tại. Xác minh giới hạn ủy quyền (delegation ceiling) và commit bản ghi kiểm toán trong
cùng một [giao dịch cơ sở dữ liệu Titan](../titan/modules/database.mdx). Một biểu mẫu nên
mang theo phiên bản hoặc các phép gán mà nó đã chỉnh sửa, để các thay đổi đồng thời trả về
lỗi xung đột thay vì ghi đè công việc của một quản trị viên khác.

Việc xoay vòng refresh token, gia hạn phiên và cấp phát access token cũng thuộc về
cùng một giao dịch. Lỗi ký hoặc lỗi từ kho thẩm quyền (authority store) phải giữ nguyên
thông tin xác thực làm mới (refresh credential) đã xuất trình. Các repository tham gia vào ngữ cảnh giao dịch của Titan,
nơi ủy thác hành vi transaction/savepoint cho Kysera; chúng không được khởi tạo một
giao dịch độc lập bên trong thao tác đó. Cập nhật các cache tương thích sau khi
commit, và giữ chúng tách biệt khỏi các quyết định phân quyền.

Đây là các yêu cầu tích hợp ở cấp ứng dụng. Preset shared-session không
tạo ra lược đồ gán vai trò, kho lưu trữ refresh token hay trình chỉnh sửa cho ứng dụng.

## Kích hoạt bản cập nhật phân quyền {#activate-an-authorization-update}

Xem controller, chủ thể thực thi thường trú (resident execution owner) và các runtime ứng dụng như
những thành phần (artifact) riêng biệt. Một lần bàn giao backend thành công chỉ cập nhật controller; nó không
thay thế mã nguồn đã được nạp bởi owner hoặc bởi một ứng dụng. Kiểm tra từng
artifact trước khi tuyên bố hoàn tất việc triển khai bảo mật. Việc khởi động lại owner
yêu cầu một khoảng thời gian bảo trì ứng dụng; không suy diễn việc nâng cấp owner không gián đoạn
từ `handoffSupported`.

Đối với thẩm quyền phiên dùng chung, hãy áp dụng các thay đổi lược đồ bổ sung tương thích trước,
sau đó cập nhật authority, các bên tiêu thụ nó và giao diện quản lý tài khoản. Cấu hình
endpoint của authority một cách tường minh. Cấp cho các client Netron đồng thời các
danh tính định tuyến duy nhất; một nhãn chẩn đoán dùng chung không phải là danh tính. Trước khi khởi động
một artifact, hãy xác minh rằng bộ điều hợp khởi tạo và ứng dụng của nó phân giải cùng một
runtime Titan.

So sánh `omnitron access show --json` với mục **Access** trên Console, nhưng cần tính đến
danh tính của chúng: socket cục bộ chỉ dành cho owner cấp thẩm quyền quản trị
cục bộ, trong khi trình duyệt mang vai trò của tài khoản đã đăng nhập. Xác minh một viewer
và một operator qua lớp truyền tải token thực tế, bao gồm cả các lời gọi trực tiếp tới
những phương thức bị từ chối. Chỉ ẩn một mục điều hướng không phải là kiểm tra quyền hạn. Thay đổi
vai trò của tài khoản thử nghiệm trong khi đang kết nối và xác minh việc thu hồi phiên; xóa
tài khoản tạm thời và các phiên của nó sau khi kiểm tra xong.

Giữ lại các cột bổ sung trong quá trình rollback mã nguồn. Một khi các phép gán quyền mới hoặc
các ràng buộc phiên mới đã được sử dụng, một artifact cũ hơn bỏ qua chúng không phải là mục tiêu
rollback an toàn ngay cả khi nó đọc được lược đồ. Kiểm tra cả tính tương thích dữ liệu lẫn
ngữ nghĩa phân quyền trước khi khôi phục nó.

## Cache token {#token-cache}

Preset shared-session và daemon Omnitron tắt việc lưu cache kết quả
xác thực. Việc xác minh chữ ký có thể được cache độc lập. Netron xác thực lại
các peer sử dụng token bền vững trước mỗi lời gọi, nhờ vậy một thay đổi vai trò trực tiếp
sẽ đi tới cổng kiểm tra phương thức mà không cần kết nối lại. Thời hạn hết hạn cũng giới hạn các kết quả được cache
khi một ứng dụng khác bật tính năng lưu cache một cách tường minh.

Lỗi kho thẩm quyền vẫn trả về 503. Chúng không cho phép dùng phân quyền cũ.
Các thao tác đang chạy (in-flight) giữ nguyên ngữ cảnh mà chúng đã được chấp nhận khi bắt đầu; các thao tác ghi quan trọng
bổ sung phải dùng kiểm tra quyền sở hữu và thẩm quyền ở cấp giao dịch.

## Ràng buộc token qua `cnf.fp` {#token-binding-via-cnffp}

Xác thực JWT tiêu chuẩn có một điểm yếu: một token ngắn hạn bị đánh cắp vẫn
hoạt động cho đến khi hết hạn. **`cnf.fp` ràng buộc JWT với một chuỗi
làm mới (refresh chain)** — nếu chuỗi đó xoay vòng hoặc bị thu hồi, JWT trở nên
không hợp lệ ngay lập tức ngay cả trước khi hết hạn.

Cách hoạt động:

1. Ứng dụng danh tính cấp phát một refresh token, ghi lại id `rtid` của nó.
2. Khi tạo access JWT, nó đóng dấu
   `cnf.fp = HMAC(secret, rtid)` vào các claim của JWT.
3. Mọi backend, sau khi xác minh chữ ký + phiên, cũng thực hiện:
   a. Tra cứu id refresh-token **đang hoạt động hiện tại** của phiên
      từ snapshot thẩm quyền chuẩn.
   b. Tính toán `HMAC(secret, currentRtid)`.
   c. Nếu `cnf.fp` không khớp → từ chối với mã 401.

Kết quả: nếu chuỗi làm mới xoay vòng (người dùng đăng nhập ở nơi khác)
hoặc bị thu hồi (người dùng đổi mật khẩu), JWT lập tức ngừng
hoạt động mà không cần đợi `exp`.

```typescript
createJwtAuthManager({
  // ...
  cnfHmacSecret: process.env.JWT_SECRET,  // typically the same JWT signing key
});
```

Khóa bí mật HMAC theo quy ước chính là khóa ký JWT — một
bề mặt xoay vòng duy nhất được xử lý bởi cơ chế `kid`.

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

Refresh token chỉ **dùng một lần** — việc sử dụng `rtid_N` sẽ làm mất hiệu lực nó
và sinh ra `rtid_N+1`. Việc tái sử dụng một refresh token cũ là một
dấu hiệu rõ ràng của việc token bị đánh cắp.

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

Khi cấp phát, hãy đặt `kid: 'k2025-04'` trong phần header của JWT. Các bên xác minh
chọn khóa tương ứng theo `kid`. Xoay vòng bằng cách:

1. Thêm khóa mới dưới một `kid` mới.
2. Bắt đầu ký bằng `kid` mới (trên mọi nơi — triển khai đồng bộ).
3. Chờ tất cả các token của khóa cũ hết hạn (`exp`).
4. Xóa khóa cũ khỏi `verificationKeys`.

Không gián đoạn (zero downtime), không bắt buộc đăng xuất.

## Lan truyền ngữ cảnh RLS {#rls-context-propagation}

Trình quản lý xác thực Netron điền `authContext` vào metadata của
lời gọi; **invocation wrapper** ánh xạ thông tin đó thành một phạm vi (scope) RLS của kysera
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

Một lời gọi đã xác thực sẽ cài đặt ngữ cảnh RLS của nó trong suốt thời gian thực thi lời gọi. Các repository được cấu hình với plugin RLS của Kysera sẽ đọc ngữ cảnh đó. Wrapper này cho phép các lời gọi không có ngữ cảnh xác thực đi qua tới các phương thức công khai của ứng dụng và các chính sách cơ sở dữ liệu.

:::note{title="Một wrapper, hai nơi áp dụng nó"}
`transport/http/server.ts` áp dụng nó trên từng request. Mọi transport
dựa trên socket — WebSocket, TCP, Unix — đều điều phối qua
`remote-peer.ts`, tệp này áp dụng nó trên từng lời gọi ở nhánh `CALL`
và xây dựng một bản đồ metadata có cùng cấu trúc, nên một wrapper
viết cho HTTP sẽ hoạt động nguyên vẹn không cần sửa đổi.

Cho đến gần đây chỉ có nửa HTTP tồn tại, và một lời gọi đi qua
WebSocket chạy mà **không có ngữ cảnh RLS**. Điều đó thất bại theo hướng đóng (fail closed)
thay vì mở — kysera gán cho `SELECT` một vị từ bất khả thi
và khiến `UPDATE` / `DELETE` không chạm tới hàng nào — vì vậy nó biểu hiện như một
trang realtime đơn giản là trống dữ liệu, đó là lý do lỗi tồn tại lâu như vậy:
câu trả lời sai trông giống như không có dữ liệu hơn là một lỗi.
:::

## Các mẫu phân cấp vai trò cho RBAC người dùng cuối {#role-hierarchy-patterns-for-end-user-rbac}

Đối với hệ thống vai trò riêng của ứng dụng bạn (tách biệt với các
vai trò vận hành viên ở trên), hãy khai báo một hệ thống phân cấp và để các hàm thư viện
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

Hệ thống phân cấp tập trung = không cần kiểm tra rời rạc theo từng tính năng. Khả năng hiển thị
phân tầng (kết quả tìm kiếm, xem hồ sơ) và kiểm duyệt phân tầng
(ai có thể cấm ai) đều được cấu thành từ các thành phần cơ bản này.

## Các endpoint ẩn danh và service-to-service {#anonymous-and-service-to-service-endpoints}

Ba dạng xác thực cho mỗi phương thức:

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

Luồng từ master đến node được triển khai trong `cluster/mesh-link.ts` và `cluster/slave-connector.ts`. Nó sử dụng kết nối SSH đã đăng ký của node để lấy signing secret của node đó, cấp một HS256 JWT với issuer `omnitron` và role `service_role` (thời hạn mặc định 5 phút), sau đó xác thực peer duy trì kết nối liên tục. Mỗi RPC phải cho phép danh tính đó một cách tường minh. `CONTROL_PLANE_ROLES` và `CONTROL_PLANE_READ_ROLES` giúp tái sử dụng sự phân biệt này.

Danh tính máy nằm ngoài hệ thống phân cấp vai trò của con người. Nó không cấp quyền quản trị tài khoản hoặc SSH tương tác. Không tạo tài khoản người dùng với `service_role`, không tái sử dụng phiên Console làm thông tin xác thực máy, và không suy diễn quyền truy cập của máy từ thứ bậc vai trò.

## Mô hình API key (cho tích hợp headless) {#api-key-pattern-for-headless-integrations}

Dành cho các CI agent, tích hợp đối tác, hoặc client chạy bằng script không nên đi qua luồng đăng nhập tương tác:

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

Sau đó trong auth manager của bạn, hãy chấp nhận JWT hoặc API key:

```typescript
if (token.startsWith('pk_')) return verifyApiKey(token);
return verifyJwt(token);
```

Các API key mang theo danh sách scope riêng — hẹp hơn so với các role của JWT — nên một key bị lộ chỉ mở được đúng những cánh cửa mà bạn đã cấp phép cho nó.

## Yếu tố xác thực thứ hai TOTP / WebAuthn {#totp--webauthn-second-factor}

Đối với người dùng là con người (đặc biệt là admin), hãy yêu cầu yếu tố thứ hai khi đăng nhập:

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

WebAuthn / passkey bảo mật mạnh hơn; cùng cấu trúc luồng xử lý.

Console hiện chưa có luồng đăng ký hoặc xác minh MFA. Các trường `totpEnabled` / `pgpEnabled` được lưu trữ không triển khai luồng đó. `requiresMfa` không phải là tùy chọn RPC được thực thi của Titan. Một cổng kiểm tra yếu tố thứ hai trong tương lai phải xác minh bằng chứng ở phía máy chủ, gắn kết nó với phiên hiện tại và thực thi nó trong đường dẫn phân quyền dùng chung trước khi giao diện người dùng có thể hiển thị tính năng này.

## Khôi phục tài khoản đã ghép nối với tư cách chủ sở hữu bản cài đặt {#installation-owner-recovery}

*Giao thức v1 (Omnitron 0.4.17+).* Một chủ sở hữu bản cài đặt (installation owner) đã đăng ký trước có thể thay thế mật khẩu của một tài khoản đã ghép nối trong ứng dụng tham gia sau khi mất quyền truy cập ứng dụng. Khác với việc đổi mật khẩu thông thường, chỉ riêng một vai trò daemon hoặc Unix socket cục bộ không thể thiết lập danh tính này.

### Khởi tạo ủy quyền cho bản cài đặt {#commissioning-owner-recovery}

1. **Tạo passkey cho chủ sở hữu:** mở `/auth/owner-recovery/enroll` trên HTTPS origin của Console để tạo passkey ES256 có xác minh người dùng và xuất `id`, `publicKey` (SPKI PEM) cùng `userHandle`. Giữ khóa ủy quyền Ed25519 ngoại tuyến trên máy chủ cấp phát.
2. **Ký manifest ngoại tuyến:** thiết lập các ID bất biến cho installation/owner/subject, các giá trị generation dương, các HTTPS origin chính xác, khóa công khai của controller và recipient, mô tả passkey đã xuất, và `enrollmentTokenHash` (SHA-256 viết thường của enrollment token ngẫu nhiên 32 byte mã hóa base64url được trao riêng cho chủ sở hữu):

   ```bash
   omnitron access sign-owner-recovery manifest.json \
     --key-file offline-key.pem \
     --output signed-manifest.json
   ```

3. **Cấp phát hai kho lưu trữ độc lập:** tạo hai tệp thông thường rỗng có quyền `0600` thuộc sở hữu của daemon (`databasePath` và `continuityPath`) trong các thư mục `0700` riêng biệt với chính sách sao lưu/khôi phục độc lập. SQLite sử dụng rollback super-journal trên cả hai tệp để phát hiện hành vi khôi phục snapshot trên một kho đơn lẻ.
4. **Cấu hình controller:** ghi một tệp JSON ủy quyền có quyền `0600` thuộc sở hữu của daemon chứa `commissioningPublicKey`, `signingPrivateKey` (PKCS#8 PEM), `databasePath`, `continuityPath` và `commission` (manifest đã ký), đồng thời thiết lập `ownerRecovery.authorityFile` trong `~/.omnitron/config.json` của master. Các slave không bao giờ lộ dịch vụ ủy quyền.
5. **Ghép nối khi vẫn đang đăng nhập:** chủ sở hữu bắt đầu ghép nối từ phiên ứng dụng đang hoạt động của mình, gửi enrollment token trên Console và xác minh passkey. `OmnitronOwnerRecovery.enroll` trả về **8 mã khôi phục ngoại tuyến 128-bit dùng một lần** duy nhất một lần — hãy lưu trữ chúng tách biệt khỏi trình xác thực. Dịch vụ ủy quyền giới hạn số yêu cầu đang chờ duyệt tối đa `64` và giới hạn số lần thử mã ngoại tuyến ở mức `8` lần mỗi 5 phút.

### Giao thức khôi phục runtime năm bước {#owner-recovery-runtime-protocol}

1. **Bắt đầu:** backend của ứng dụng gọi `OmnitronOwnerRecovery@1.0.0.begin` qua Netron đã xác thực, gắn kết intent digest và thời hạn 5 phút vào một phiên trình duyệt riêng tư có thời hạn hết hiệu lực.
2. **Phê duyệt:** trên HTTPS origin đã đăng ký của controller (`/auth/owner-recovery`), chủ sở hữu xác minh xác nhận WebAuthn và gửi một mã ngoại tuyến tới `approve`, tiêu thụ mã đó và giành khóa chủ thể (subject lock) một cách nguyên tử.
3. **Quay lại:** controller chỉ cấp một continuation dùng một lần, thời hạn ngắn cho trình duyệt đã chứng minh danh tính, trình duyệt này sau đó gửi POST trở lại HTTPS callback đã đăng ký của ứng dụng kèm theo kiểm tra cùng phiên trình duyệt.
4. **Nhận quyền & áp dụng:** chủ sở hữu nhập mật khẩu mới trên origin của ứng dụng; ứng dụng gọi `claim` để nhận một quyền cấp tách biệt theo miền và chạy `ApplicationOwnerRecovery@1.replaceOwnPassword`, cập nhật bộ xác minh mật khẩu, tăng session revocation epoch và ghi biên nhận đã ký trong cùng một giao dịch.
5. **Xác nhận / đối soát:** ứng dụng chuyển biên nhận đã ký tới `OmnitronOwnerRecovery.acknowledge`. Nếu phản hồi bị mất sau bước `claim`, `OmnitronOwnerRecovery.status` và `cancel` sẽ trả về các ủy quyền `receipt-query` / `fence` đã ký để ứng dụng thực thi trên dịch vụ `ApplicationOwnerRecovery@1` của chính nó (`cancel` chỉ đóng các thao tác chưa được nhận quyền; việc thử lại không thể cấp lại quyền chỉ từ một operation ID).

[Tích hợp ứng dụng](../titan/modules/auth.mdx#owner-recovery-protocol) · [Giao thức khởi tạo ủy quyền và khôi phục](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/OWNER-ACCESS-RECOVERY.md)

## Xác thực trong WebSocket {#auth-in-websockets}

Xác thực WS chỉ được kiểm tra trên **yêu cầu nâng cấp kết nối**:

```typescript
ws.on('upgrade', async (req) => {
  const token = extractBearer(req) ?? extractCookieToken(req);
  if (!token) return ws.reject(401);
  const authCtx = await authManager.verify(token);
  ws.context = authCtx;
});
```

Sau khi nâng cấp, Netron lưu giữ thông tin xác thực một cách riêng tư và kiểm tra lại quyền hạn của nó trước mỗi lần gọi. Các vai trò đã thay đổi sẽ đi tới cổng kiểm tra phương thức; thông tin xác thực bị thu hồi hoặc hết hạn sẽ bị từ chối. Thông tin xác thực không bao giờ bị lộ trong context đã tuần tự hóa.

Để xoay vòng token khi socket đang mở: client nhận sự kiện đẩy `token.expiring-soon`, làm mới token qua HTTP và kết nối lại WS. Ứng dụng cũng có thể sử dụng một tác vụ xác thực được bật tường minh; các ứng dụng chỉ dùng HTTP cookie nên giữ nguyên luồng làm mới đã thiết lập.

## Lưu trữ runtime riêng tư {#private-runtime-storage}

Trên các hệ thống POSIX, thư mục runtime được khóa quyền ở mức `0700`, còn các tệp trạng thái, sao lưu và journal ở mức `0600`. Quá trình khóa quyền mở đối tượng đích mà không đi theo symlink ở nút lá, kiểm tra loại tệp và chủ sở hữu, thay đổi quyền trên tệp đang mở đó và xác minh kết quả. Các tệp có hard-link dùng chung và chủ sở hữu không tương thích sẽ bị từ chối. Việc thay đổi quyền thất bại được coi là lỗi thao tác, chứ không phải là một bản sao lưu thành công nhưng kém an toàn.

Tệp chính phải tồn tại. Việc thiếu các tệp phụ tùy chọn `-wal`/`-shm` của SQLite được phép; các lỗi truy cập khác sẽ được truyền tiếp ra ngoài. Không sử dụng symlink thay thế cho các tệp runtime riêng tư. Các bước kiểm tra này dành riêng cho POSIX; các triển khai trên Windows cần một chính sách ACL chỉ dành cho chủ sở hữu tương đương. Chúng không biến một thư mục cha có quyền ghi thành sandbox chống lại một tiến trình cục bộ có đặc quyền cao.

## Ghi nhật ký kiểm toán {#audit-logging}

Daemon lưu trữ các sự kiện control-plane thông qua `AuditService`. Các trường truyền tải hiện tại là `action`, `resourceType`, `resourceId` và `details`; danh tính tác nhân lấy từ ngữ cảnh yêu cầu. Đọc các sự kiện thông qua trang **Audit** của Console hoặc lệnh `omnitron audit`.

Việc tạo tài khoản, thay đổi vai trò và thu hồi phiên đều ghi các dòng kiểm toán trong cùng một giao dịch PostgreSQL với thao tác thay đổi dữ liệu. Nếu ghi kiểm toán thất bại, toàn bộ giao dịch sẽ được rollback. SSH tương tác yêu cầu ghi kiểm toán thành công trước khi thay đổi độ tin cậy của host hoặc mở phiên; việc ghi nhận khi kết thúc vòng đời là nỗ lực tối đa (best effort). Nhiều đường dẫn vận hành cũ hơn vẫn dùng kiểm toán best-effort để đảm bảo tính sẵn sàng. Các mức độ đảm bảo này khác nhau và không được mô tả như một chính sách kiểm toán fail-closed phổ quát.

Token, mật khẩu, khóa SSH, lệnh và bản ghi nội dung terminal được loại trừ khỏi chi tiết kiểm toán tài khoản/terminal mới. Dấu vết trong cơ sở dữ liệu không phải là kho lưu trữ bên ngoài có khả năng chống giả mạo; các triển khai yêu cầu tính chất đó cần một đích lưu trữ kiểm toán được kiểm soát riêng biệt.

## Các mô hình cần tránh {#anti-patterns}

- **Kiểm tra xác thực trong các route HTTP tùy chỉnh yếu hơn bề mặt RPC.** Luôn gọi cùng một hàm vị từ kiểm tra quyền truy cập (`assertAccess`, `requireRole`) từ cả hai đường dẫn.
- **Đặt token trong URL.** Chúng sẽ xuất hiện trong nhật ký proxy, lịch sử trình duyệt và header referer. Luôn sử dụng `Authorization: Bearer`.
- **Thiếu `cnf.fp` trên các thao tác quan trọng.** Một JWT 15 phút là ổn cho các API đọc; đối với các hành động có tính phá hủy, hãy ưu tiên gắn kết token để việc xoay vòng làm mất hiệu lực ngay lập tức.
- **Bỏ qua RLS đối với các dịch vụ "nội bộ".** Các bên gọi nội bộ mang theo AuthContext riêng; ngay cả các truy vấn của chính ứng dụng định danh cũng được hưởng lợi từ RLS như một lớp phòng thủ theo chiều sâu.
- **API key không có scope.** Một API key không có scope thực chất là một thông tin xác thực toàn quyền trá hình. Luôn yêu cầu danh sách scope.
- **Một key cho mọi thứ.** Tách biệt từng key cho mỗi tích hợp để việc xoay vòng / thu hồi có thể thực hiện chi tiết theo từng phần.
- **Ghi log token.** Ngay cả ở mức debug, JWT trong nhật ký cho phép bất kỳ ai có quyền xem log mạo danh người dùng. Chỉ ghi `kid` + `code` khi xảy ra lỗi, tuyệt đối không ghi toàn bộ token.
- **`allowAnonymous: true` trên một endpoint thay đổi trạng thái.** Hãy khai báo tường minh; cơ chế tự động khám phá chỉ đọc thì ổn, nhưng bất cứ thứ gì ghi trạng thái đều phải yêu cầu xác thực.

## Xem thêm {#see-also}

- [Daemon / Luồng xác thực](./daemon.md#auth-flow) — cơ chế xác thực riêng của daemon
- [Quyền truy cập Console](./access.md) — quản lý tài khoản và quyền hiệu lực
- [Không gian làm việc SSH](./terminal.md) — các terminal được ghim và quyền sở hữu
- [Tham chiếu dịch vụ](./services-reference.md) — `OmnitronAuth`, `OmnitronAccess` và các phương thức terminal
- [Thực hành tốt nhất / Xác thực dùng chung](./best-practices.md#shared-authentication-across-apps)
- [`titan-auth`](../titan/modules/auth.mdx) — tài liệu tham chiếu mô-đun JWT
- [`titan-database`](../titan/modules/database.mdx) — plugin RLS
