---
sidebar_position: 14
id: "vi/omnitron/auth-rbac"
slug: "/vi/docs/omnitron/auth-rbac"
title: "Xác thực & RBAC"
description: "Xác thực, phiên làm việc, JWT, các vai trò RBAC, lan truyền ngữ cảnh RLS."
locale: "vi"
canonicalId: "omnitron/auth-rbac"
canonicalSha256: "9dd26c1a9e7b96ec"
---

# Xác thực & RBAC {#auth-rbac}

:::info
Trang này trình bày bề mặt xác thực **theo hướng vận hành**
(CLI, ứng dụng web, MCP, giao tiếp giữa các dịch vụ). Đối với các thành phần
phân quyền độc lập với framework (ngữ pháp quyền hạn,
ghi đè theo từng người dùng, điều kiện ABAC, cầu nối RLS, nhật ký
kiểm toán), hãy bắt đầu tại [Xác thực & Phân quyền](../auth/index.md).
:::

Omnitron xác thực người vận hành và danh tính máy trên control plane. [Truy cập Console](./access.md) mô tả chi tiết quy trình quản lý tài khoản đã được triển khai, dùng chung giữa ứng dụng web và CLI. Các ví dụ về danh tính người dùng cuối bên dưới là các mẫu tích hợp ứng dụng; chúng không phải là phương thức đăng nhập bổ sung cho Console.

## Ba bề mặt danh tính {#three-identity-surfaces}

| Bề mặt | Nguồn tin cậy | Quy trình xác thực |
| ------- | ------------ | --------- |
| CLI cục bộ | Quyền tệp ở cấp hệ điều hành (Unix socket `0o600`) | Admin ngầm định — không cần JWT |
| Ứng dụng web / CLI từ xa | JWT được cấp bởi `OmnitronAuth.signIn` | Peer xác thực bằng token; thẩm quyền hiện tại được kiểm tra ở mỗi lần gọi |
| Giao tiếp giữa các dịch vụ (cluster, fleet, sync) | Khóa bí mật ký theo từng node được truy cập qua kết nối SSH đã đăng ký | `service_role` JWT ngắn hạn trên một peer đã xác thực |

Các ứng dụng trong hệ sinh thái của bạn bổ sung thêm một bề mặt **thứ tư** — người dùng cuối
xác thực với một trong các ứng dụng của bạn. Mẫu được
khuyến nghị (được sử dụng bởi bản tham chiếu production) là:

| Bề mặt của bạn | Nguồn tin cậy | Quy trình xác thực |
| ------------ | ------------ | --------- |
| Cuộc gọi HTTP / WS của người dùng cuối | JWT được cấp bởi ứng dụng danh tính *của bạn* | Cùng một JWT được xác minh bởi mọi ứng dụng trong fan-out |

## Ba vai trò RBAC {#three-rbac-roles}

| Vai trò | Kế thừa | Khả năng thực hiện |
| ---- | -------- | ---------------- |
| `viewer` | — | Chỉ đọc: list / inspect / status / metrics / health / logs |
| `operator` | `viewer` | Viewer + vòng đời: start / stop / restart / reload / scale |
| `admin` | `operator`, `viewer` | Operator + thực thi tùy ý, SSH, tự động hóa, shutdown / reloadConfig / secrets / setMetricsEnabled |

Quá trình tiếp nhận sao chép dữ liệu (replication ingestion) và xác nhận outbox yêu cầu quyền quản trị viên hoặc
quyền dịch vụ. Operator có thể kiểm tra chẩn đoán nhưng không thể giả mạo bằng chứng
lưu trữ bền vững hoặc giải phóng các bản ghi đang nằm trong hàng đợi.

Các phương thức khai báo danh sách vai trò tường minh thông qua `VIEWER_ROLES`, `OPERATOR_ROLES` và `ADMIN_ROLES`. Hệ thống phân cấp dùng chung trong `@omnitron-dev/access/roles` cũng hỗ trợ kiểm tra principal trực tiếp tại ranh giới tài khoản và terminal. Các vai trò không xác định sẽ không được cấp quyền ngầm định nào.

Việc xác thực token của người dùng trên master đọc vai trò tài khoản hiện tại từ PostgreSQL. Một claim vai trò trong JWT cũ không thể giữ lại vai trò đã bị hạ cấp. `OmnitronAccess.describe()` suy xuất danh mục UI từ các decorator của các dịch vụ đang chạy và các quy tắc phân quyền của Titan. Xem [hành vi thu hồi phiên](./access.md#change-roles-and-revoke-sessions).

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

→ Xem [Bề mặt Daemon / RPC](./daemon.md#rpc-surface--omnitrondaemon-service)
để biết bảng ánh xạ vai trò đầy đủ theo từng phương thức.

## Dùng chung JWT giữa các ứng dụng fan-out {#shared-jwt-across-fan-out-apps}

Một chủ sở hữu danh tính duy nhất cấp token người dùng; mỗi backend tự xác minh chữ ký của chúng
và truy vấn chủ sở hữu để lấy phiên hiện tại cùng các quyền được cấp. Chỉ riêng tính hợp lệ của chữ ký
không chứng minh được thẩm quyền hiện tại. Hãy giữ thông tin xác thực của người dùng và dịch vụ dưới
sự kiểm soát rõ ràng của bên phát hành, đồng thời cô lập thông tin xác thực dùng để ký theo ranh giới tin cậy.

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

## Mẫu auth factory dùng chung {#shared-auth-factory-pattern}

Sử dụng [preset shared-session](../titan/modules/shared-session.md) được cung cấp sẵn
và cung cấp một adapter `sessionAuthority(sessionId, userId)` do ứng dụng sở hữu.
Bên sở hữu đọc trực tiếp cơ sở dữ liệu của mình; các backend khác gọi dịch vụ
`SessionAuthority` được bảo vệ. Chia sẻ phần đấu nối khởi tạo (bootstrap wiring) trong một workspace package duy nhất,
trong khi giữ các định nghĩa chính sách ở tầng Access an toàn cho trình duyệt.

Chế độ tương thích registry hỗ trợ `sessionRedis` và `sessionLookup`, nhưng
không bao giờ tự động khôi phục các mục cache. Việc khôi phục cache và thu hồi
phải dùng chung một giao thức tuần tự hóa (serialization). Một lần cache hit trên Redis không chứng minh rằng một lệnh
thu hồi hoặc chỉnh sửa quyền mới hơn trong cơ sở dữ liệu đã được lan truyền.

## Thẩm quyền ứng dụng không cần trùng lặp policy engine {#application-authority-without-duplicate-policy-engines}

Giữ ba trách nhiệm tách biệt nhau:

- **Access** đánh giá các khóa quyền hạn, phân cấp vai trò hệ thống và chính sách phiên.
- **Titan / Titan Auth** xác thực thông tin đăng nhập, phân giải thẩm quyền hiện tại, cô lập
  ngữ cảnh lời gọi và thực thi kiểm soát truy cập ở tầng transport/method.
- **Ứng dụng** sở hữu các bản ghi tài khoản, gán quyền và tài nguyên của mình.
  Adapter chuẩn của ứng dụng đọc một snapshot cơ sở dữ liệu nhất quán và sử dụng các
  vị từ dùng chung; CLI và các điều khiển trình duyệt tiêu thụ thẩm quyền này.

Một vai trò quyền hạn ứng dụng có thể tái sử dụng nên tham chiếu tới một định nghĩa, thay vì sao chép
các quyền được cấp của nó vào từng tài khoản. Giữ cấp bậc hệ thống tách biệt khỏi các định nghĩa đó:
việc đổi tên một vai trò tùy chỉnh không được tạo ra danh tính dịch vụ hoặc cấp quản trị.
Hợp nhất các quyền được cấp áp dụng, nhưng yêu cầu **tất cả** các chính sách phiên áp dụng đều phải thỏa mãn. Các định nghĩa
được gán bị thiếu phải từ chối truy cập thay vì âm thầm gỡ bỏ các ràng buộc.

Tuần tự hóa các thay đổi gán quyền nhạy cảm cùng với actor hiện tại, đối tượng đích và các định nghĩa
vai trò. Xác minh giới hạn ủy quyền và commit bản ghi kiểm toán trong
cùng một [giao dịch cơ sở dữ liệu Titan](../titan/modules/database.mdx). Biểu mẫu cần
mang theo phiên bản hoặc các lượt gán mà nó đã chỉnh sửa, để các thay đổi đồng thời trả về
lỗi xung đột thay vì ghi đè lên công việc của quản trị viên khác.

Việc xoay vòng refresh token, gia hạn phiên và cấp phát access token cũng thuộc về
cùng một giao dịch. Lỗi khi ký hoặc lỗi ở kho thẩm quyền phải bảo toàn
thông tin xác thực refresh đã trình diện. Các repository tham gia vào ngữ cảnh giao dịch của Titan,
vốn ủy thác hành vi transaction/savepoint cho Kysera; chúng không được tự khởi tạo một
giao dịch độc lập bên trong thao tác. Cập nhật các cache tương thích sau khi
commit, và giữ chúng tách biệt khỏi các quyết định phân quyền.

Đây là các yêu cầu tích hợp ở phía ứng dụng. Preset shared-session không
tạo sẵn lược đồ gán vai trò, kho lưu trữ refresh token hay trình chỉnh sửa cho ứng dụng.

## Kích hoạt bản cập nhật phân quyền {#activate-an-authorization-update}

Hãy coi controller, chủ sở hữu thực thi thường trú (resident execution owner) và các runtime ứng dụng như những
artifact tách biệt. Một quá trình bàn giao backend thành công sẽ cập nhật controller; nó không
thay thế mã đã được tải sẵn bởi owner hoặc bởi một ứng dụng. Kiểm tra từng
artifact trước khi tuyên bố hoàn tất triển khai bảo mật. Việc khởi động lại owner
đòi hỏi một cửa sổ bảo trì ứng dụng; đừng suy đoán khả năng nâng cấp owner không gián đoạn
từ `handoffSupported`.

Đối với thẩm quyền phiên dùng chung, hãy áp dụng các thay đổi lược đồ bổ sung tương thích trước,
sau đó cập nhật authority, các dịch vụ tiêu thụ nó và giao diện quản lý tài khoản. Cấu hình
tường minh endpoint của authority. Cấp cho các client Netron chạy đồng thời những
danh tính định tuyến duy nhất; một nhãn chẩn đoán dùng chung không phải là danh tính. Trước khi khởi động
một artifact, hãy xác minh rằng bootstrap adapter và ứng dụng của nó phân giải cùng một
Titan runtime.

So sánh `omnitron access show --json` với Console **Access**, nhưng cần tính đến
danh tính của chúng: socket cục bộ chỉ dành cho owner cấp thẩm quyền quản trị
cục bộ, trong khi trình duyệt mang vai trò của tài khoản đang đăng nhập. Xác minh một viewer
và một operator qua transport token thực tế, bao gồm cả các lời gọi trực tiếp tới
các phương thức bị từ chối. Chỉ ẩn một mục điều hướng không phải là kiểm tra quyền. Thay đổi
vai trò của tài khoản kiểm thử khi đang kết nối và xác minh việc thu hồi phiên; xóa
tài khoản tạm thời cùng các phiên của nó sau khi kiểm tra xong.

Giữ lại các cột bổ sung trong quá trình rollback mã nguồn. Một khi các lượt gán quyền mới hoặc
ràng buộc phiên mới đã được sử dụng, một artifact cũ bỏ qua chúng sẽ không còn là
mục tiêu rollback an toàn ngay cả khi nó đọc được lược đồ. Kiểm tra cả tính tương thích dữ liệu lẫn
ngữ nghĩa phân quyền trước khi khôi phục.

## Bộ nhớ đệm token {#token-cache}

Preset shared-session và Omnitron daemon tắt cơ chế lưu đệm kết quả xác thực.
Việc xác minh chữ ký có thể được lưu đệm độc lập. Netron xác thực lại
các peer dùng token bền vững trước mỗi lần gọi, nhờ đó thay đổi vai trò trực tiếp
tới được cổng kiểm tra phương thức mà không cần kết nối lại. Thời hạn hết hạn cũng giới hạn kết quả được lưu đệm
khi một ứng dụng khác chủ động bật tính năng lưu đệm.

Lỗi ở kho thẩm quyền vẫn trả về 503. Chúng không cho phép sử dụng kết quả phân quyền cũ.
Các thao tác đang thực thi giữ nguyên ngữ cảnh mà chúng được tiếp nhận; các thao tác ghi
quan trọng phải sử dụng thêm bước kiểm tra quyền sở hữu và thẩm quyền ở cấp giao dịch.

## Ràng buộc token qua `cnf.fp` {#token-binding-via-cnffp}

Xác thực JWT tiêu chuẩn có một điểm yếu: một token ngắn hạn bị đánh cắp vẫn
hoạt động cho đến khi hết hạn. **`cnf.fp` ràng buộc JWT vào một chuỗi
refresh** — nếu chuỗi này xoay vòng hoặc bị thu hồi, JWT sẽ trở nên
mất hiệu lực ngay lập tức ngay cả trước thời điểm hết hạn.

Cách hoạt động:

1. Ứng dụng danh tính cấp phát một refresh token và ghi lại id `rtid` của nó.
2. Khi tạo access JWT, nó đóng dấu
   `cnf.fp = HMAC(secret, rtid)` vào các claim của JWT.
3. Mọi backend, sau khi xác minh chữ ký + phiên, cũng đồng thời:
   a. Tra cứu refresh-token id **hiện đang hoạt động** của phiên
      từ snapshot thẩm quyền chuẩn.
   b. Tính `HMAC(secret, currentRtid)`.
   c. Nếu `cnf.fp` không khớp → từ chối với mã 401.

Kết quả: nếu chuỗi refresh xoay vòng (người dùng đăng nhập ở nơi khác)
hoặc bị thu hồi (người dùng đổi mật khẩu), JWT lập tức ngừng
hoạt động mà không cần đợi đến `exp`.

```typescript
import { createSharedSessionAuthManager } from '@omnitron-dev/titan-auth/preset/shared-session';

const authManager = createSharedSessionAuthManager({
  logger,
  jwtService,
  sessionAuthority,
  cnfHmacSecret: process.env.JWT_SECRET,  // typically the same JWT signing key
});
```

Theo quy ước, khóa bí mật HMAC chính là khóa ký JWT —
một bề mặt xoay vòng duy nhất được xử lý bởi cơ chế `kid`.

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

Refresh token chỉ **dùng một lần** — sử dụng `rtid_N` sẽ làm mất hiệu lực chính nó
và tạo ra `rtid_N+1`. Việc tái sử dụng một refresh token cũ là một
dấu hiệu rõ ràng của hành vi đánh cắp token.

## Xác minh JWT đa khóa (xoay vòng không gián đoạn) {#multi-key-jwt-verification-rotation-without-downtime}

```typescript
import { TitanAuthModule } from '@omnitron-dev/titan-auth';

TitanAuthModule.forRoot({
  algorithm: 'HS256',
  jwtSecret: 'current-key',                  // legacy / fallback
  verificationKeys: {
    'k2025-01': 'older-key-still-valid',
    'k2025-04': 'current-key',
    'k2025-07': 'next-key',
  },
});
```

Khi phát hành, hãy đặt `kid: 'k2025-04'` trong header của JWT. Bên xác minh sẽ
chọn khóa tương ứng theo `kid`. Thực hiện xoay vòng bằng cách:

1. Thêm khóa mới dưới một `kid` mới.
2. Bắt đầu ký bằng `kid` mới (trên toàn hệ thống — triển khai đồng bộ).
3. Chờ tất cả các token dùng khóa cũ hết hạn (`exp`).
4. Xóa khóa cũ khỏi `verificationKeys`.

Không có thời gian chết, không bắt buộc người dùng đăng xuất hàng loạt.

## Lan truyền ngữ cảnh RLS {#rls-context-propagation}

Trình quản lý xác thực của Netron điền `authContext` vào metadata của lời gọi;
**invocation wrapper** ánh xạ thông tin đó vào một phạm vi RLS của kysera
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

Một lời gọi đã xác thực sẽ cài đặt ngữ cảnh RLS của nó trong suốt thời gian thực thi cuộc gọi. Các repository được cấu hình với plugin Kysera RLS sẽ đọc ngữ cảnh đó. Wrapper này cho phép các lời gọi không có ngữ cảnh xác thực đi qua tới các phương thức công khai và các chính sách cơ sở dữ liệu của ứng dụng.

:::note{title="Một wrapper, hai nơi áp dụng"}
`transport/http/server.ts` áp dụng nó theo từng request. Mọi socket
transport — WebSocket, TCP, Unix — đều điều phối qua
`remote-peer.ts`, nơi áp dụng nó theo từng lời gọi trên nhánh `CALL`
và dựng một metadata map có cấu trúc tương tự, vì vậy một wrapper
viết cho HTTP có thể hoạt động nguyên vẹn không cần sửa đổi.

Cho đến gần đây chỉ tồn tại nửa HTTP, và một lời gọi đi qua
WebSocket chạy mà **không có ngữ cảnh RLS**. Tình huống đó thất bại theo hướng đóng (fail closed)
thay vì mở — kysera gán cho `SELECT` một vị từ bất khả thi
và khiến `UPDATE` / `DELETE` không chạm tới dòng nào — vì vậy nó biểu hiện thành một
trang realtime đơn giản là trống rỗng, đó là lý do lỗi tồn tại lâu như vậy: câu trả lời
sai trông giống như không có dữ liệu hơn là một lỗi.
:::

## Mẫu phân cấp vai trò cho RBAC người dùng cuối {#role-hierarchy-patterns-for-end-user-rbac}

Đối với hệ thống vai trò riêng của ứng dụng (tách biệt với các
vai trò vận hành ở trên), hãy khai báo một hệ thống phân cấp và để các hàm thư viện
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

Phân cấp tập trung = không cần kiểm tra rời rạc theo từng tính năng. Khả năng hiển thị theo cấp độ
(kết quả tìm kiếm, lượt xem hồ sơ) và kiểm duyệt theo cấp độ
(ai có thể cấm ai) đều được cấu thành từ các thành phần cơ bản này.

## Các endpoint ẩn danh và service-to-service {#anonymous-and-service-to-service-endpoints}

Ba dạng xác thực cho mỗi method:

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

Luồng master-to-node được triển khai trong `cluster/mesh-link.ts` và `cluster/slave-connector.ts`. Luồng này sử dụng kết nối SSH đã đăng ký của node để lấy signing secret của node đó, cấp một HS256 JWT với issuer `omnitron` và vai trò `service_role` (thời hạn mặc định năm phút), sau đó xác thực peer kết nối liên tục. Mỗi RPC phải cho phép danh tính đó một cách tường minh. `CONTROL_PLANE_ROLES` và `CONTROL_PLANE_READ_ROLES` giúp tái sử dụng sự phân biệt này.

Danh tính máy (machine identity) nằm ngoài hệ thống phân cấp vai trò của người dùng. Nó không cấp quyền quản trị tài khoản hoặc SSH tương tác. Không tạo tài khoản người dùng với `service_role`, không tái sử dụng phiên Console làm thông tin xác thực máy, hoặc suy diễn quyền truy cập của máy từ thứ bậc vai trò.

## Mô hình API key (cho các tích hợp headless) {#api-key-pattern-for-headless-integrations}

Đối với các CI agent, tích hợp đối tác, hoặc client chạy script không nên đi qua quy trình đăng nhập tương tác:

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

API key mang danh sách scope riêng — hẹp hơn so với các vai trò JWT — nhờ đó một key bị lộ chỉ mở ra đúng những quyền bạn đã cấp cho nó.

## Xác thực hai yếu tố TOTP / WebAuthn {#totp--webauthn-second-factor}

Đối với người dùng (đặc biệt là quản trị viên), hãy yêu cầu yếu tố xác thực thứ hai khi đăng nhập:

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

WebAuthn / passkey bảo mật hơn; cùng cấu trúc luồng.

Console hiện chưa có luồng đăng ký hoặc xác minh MFA. Các trường `totpEnabled` / `pgpEnabled` được lưu trữ không triển khai luồng đó. `requiresMfa` không phải là một tùy chọn Titan RPC được thực thi. Một cổng xác thực yếu tố thứ hai trong tương lai phải xác minh bằng chứng ở phía server, gắn kết nó với phiên hiện tại và thực thi trong đường dẫn phân quyền dùng chung trước khi UI có thể hiển thị tính năng này.

## Khôi phục tài khoản đã ghép nối với tư cách chủ sở hữu cài đặt {#installation-owner-recovery}

*Giao thức v1 (Omnitron 0.4.17+).* Một chủ sở hữu cài đặt đã đăng ký trước có thể thay thế mật khẩu của một tài khoản đã ghép nối trong một ứng dụng tham gia sau khi bị mất quyền truy cập ứng dụng. Khác với các lần đổi mật khẩu thông thường, chỉ riêng vai trò daemon hoặc Unix socket cục bộ không thể xác lập danh tính này.

### Khởi tạo ủy quyền cho một bản cài đặt {#commissioning-owner-recovery}

1. **Tạo passkey của chủ sở hữu:** mở `/auth/owner-recovery/enroll` trên origin HTTPS của Console để tạo một passkey ES256 xác minh người dùng và xuất `id`, `publicKey` (SPKI PEM) cùng `userHandle`. Giữ khóa ủy quyền Ed25519 ngoại tuyến trên máy chủ cấp phát (provisioning host).
2. **Ký manifest ngoại tuyến:** thiết lập các ID cài đặt/chủ sở hữu/đối tượng bất biến, các giá trị generation dương, các origin HTTPS chính xác, khóa công khai của controller và bên nhận, bộ mô tả passkey đã xuất, và `enrollmentTokenHash` (chuỗi SHA-256 chữ thường của một token đăng ký base64url 32-byte ngẫu nhiên được trao riêng cho chủ sở hữu):

   ```bash
   omnitron access sign-owner-recovery manifest.json \
     --key-file offline-key.pem \
     --output signed-manifest.json
   ```

3. **Cấp phát hai kho lưu trữ độc lập:** tạo hai tệp thông thường rỗng có quyền `0600` thuộc sở hữu của daemon (`databasePath` và `continuityPath`) trong các thư mục `0700` tách biệt với chính sách sao lưu/khôi phục độc lập. SQLite sử dụng rollback super-journal trên cả hai tệp để phát hiện việc khôi phục snapshot chỉ ở một kho.
4. **Cấu hình controller:** ghi một tệp JSON authority có quyền `0600` thuộc sở hữu của daemon chứa `commissioningPublicKey`, `signingPrivateKey` (PKCS#8 PEM), `databasePath`, `continuityPath` và `commission` (manifest đã ký), đồng thời thiết lập `ownerRecovery.authorityFile` trong `~/.omnitron/config.json` của master. Các slave không bao giờ công khai dịch vụ authority.
5. **Ghép nối khi vẫn đang đăng nhập:** chủ sở hữu bắt đầu ghép nối từ phiên ứng dụng đang hoạt động của họ, gửi token đăng ký trên Console và xác minh passkey. `OmnitronOwnerRecovery.enroll` trả về **8 mã khôi phục ngoại tuyến 128-bit dùng một lần** duy nhất một lần — hãy lưu trữ chúng tách biệt với trình xác thực. Authority giới hạn số lượt xem xét đang chờ ở mức `64` và giới hạn số lần thử mã ngoại tuyến ở mức `8` lần mỗi 5 phút.

### Giao thức khôi phục runtime năm bước {#owner-recovery-runtime-protocol}

1. **Bắt đầu (Begin):** backend của ứng dụng gọi `OmnitronOwnerRecovery@1.0.0.begin` qua Netron đã xác thực, gắn kết một intent digest và thời hạn 5 phút vào một phiên trình duyệt riêng tư có thời hạn.
2. **Phê duyệt (Approve):** trên origin HTTPS đã đăng ký của controller (`/auth/owner-recovery`), chủ sở hữu xác minh assertion WebAuthn và gửi một mã ngoại tuyến tới `approve`, tiêu thụ mã đó một cách nguyên tử và chiếm giữ khóa đối tượng (subject lock).
3. **Quay lại (Return):** controller chỉ cấp một continuation ngắn hạn, dùng một lần cho trình duyệt vừa chứng minh, trình duyệt này gửi POST ngược về callback HTTPS đã đăng ký của ứng dụng kèm theo bước kiểm tra phiên cùng trình duyệt.
4. **Nhận quyền & áp dụng (Claim & apply):** chủ sở hữu nhập mật khẩu mới trên origin của ứng dụng; ứng dụng gọi `claim` để lấy một grant tách biệt theo miền (domain-separated grant) và chạy `ApplicationOwnerRecovery@1.replaceOwnPassword`, cập nhật bộ xác minh mật khẩu, tăng epoch thu hồi phiên và ghi biên nhận đã ký trong cùng một giao dịch.
5. **Xác nhận / đối soát (Acknowledge / reconcile):** ứng dụng gửi biên nhận đã ký tới `OmnitronOwnerRecovery.acknowledge`. Nếu phản hồi bị mất sau bước `claim`, `OmnitronOwnerRecovery.status` và `cancel` trả về các ủy quyền `receipt-query` / `fence` đã ký để ứng dụng tự thực thi trên dịch vụ `ApplicationOwnerRecovery@1` của chính mình (`cancel` chỉ đóng các thao tác chưa được claim; việc thử lại không thể cấp lại quyền chỉ từ một operation ID).

[Tích hợp ứng dụng](../titan/modules/auth.mdx#owner-recovery-protocol) · [Giao thức khởi tạo ủy quyền và khôi phục](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/OWNER-ACCESS-RECOVERY.md)

## Xác thực trong WebSockets {#auth-in-websockets}

Xác thực WS chỉ được xác minh trên **yêu cầu nâng cấp (upgrade request)**:

```typescript
ws.on('upgrade', async (req) => {
  const token = extractBearer(req) ?? extractCookieToken(req);
  if (!token) return ws.reject(401);
  const authCtx = await authManager.verify(token);
  ws.context = authCtx;
});
```

Sau khi nâng cấp, Netron giữ lại thông tin xác thực một cách riêng tư và xác thực lại thẩm quyền của nó trước mỗi lần gọi. Các vai trò đã thay đổi sẽ đi tới cổng kiểm tra method; các thông tin xác thực bị thu hồi hoặc hết hạn sẽ bị từ chối. Thông tin xác thực không bao giờ bị lộ trong context đã tuần tự hóa.

Đối với việc xoay vòng token khi socket đang mở: client nhận thông báo đẩy `token.expiring-soon`, làm mới token qua HTTP, và kết nối lại WS. Ứng dụng cũng có thể sử dụng một tác vụ xác thực được bật tường minh; các ứng dụng chỉ dùng cookie HTTP nên giữ nguyên luồng làm mới đã thiết lập của mình.

## Lưu trữ runtime riêng tư {#private-runtime-storage}

Trên các hệ thống POSIX, các thư mục runtime được khóa quyền ở mức `0700` và các tệp trạng thái, sao lưu và journal ở mức `0600`. Quá trình khóa quyền mở tệp đích mà không đi theo symlink ở nút lá, kiểm tra loại và chủ sở hữu của tệp, thay đổi quyền trên tệp đang mở đó và xác minh kết quả. Các tệp hard-link dùng chung và chủ sở hữu không tương thích sẽ bị từ chối. Việc thay đổi quyền thất bại được coi là một lỗi thao tác, không phải là một bản sao lưu kém an toàn thành công.

Tệp chính phải tồn tại. Các tệp đi kèm tùy chọn của SQLite là `-wal`/`-shm` có thể vắng mặt; các lỗi truy cập khác sẽ được truyền ra ngoài. Không dùng symlink thay thế cho các tệp runtime riêng tư. Các kiểm tra này đặc thù cho POSIX; các bản triển khai trên Windows cần một chính sách ACL chỉ dành cho chủ sở hữu tương đương. Chúng không biến một thư mục cha có quyền ghi thành sandbox chống lại một tiến trình cục bộ có đặc quyền.

## Ghi nhật ký kiểm toán (Audit logging) {#audit-logging}

Daemon lưu trữ các sự kiện control-plane thông qua `AuditService`. Các trường truyền tải hiện tại là `action`, `resourceType`, `resourceId` và `details`; danh tính tác nhân đến từ ngữ cảnh yêu cầu. Đọc các sự kiện qua trang **Audit** của Console hoặc `omnitron audit`.

Việc tạo tài khoản, thay đổi vai trò và thu hồi phiên ghi các dòng audit của chúng trong cùng giao dịch PostgreSQL với thao tác thay đổi dữ liệu. Nếu ghi audit thất bại, toàn bộ thay đổi sẽ bị rollback. SSH tương tác yêu cầu ghi audit thành công trước khi thay đổi độ tin cậy của host hoặc mở phiên; việc hoàn tất vòng đời được thực hiện theo cơ chế best effort. Nhiều luồng vận hành cũ hơn vẫn sử dụng audit best-effort để duy trì tính sẵn sàng. Các mức đảm bảo này khác nhau và không được mô tả như một chính sách audit fail-closed phổ quát.

Token, mật khẩu, khóa SSH, lệnh và bản ghi terminal được loại trừ khỏi phần chi tiết audit tài khoản/terminal mới. Dấu vết cơ sở dữ liệu không phải là một kho lưu trữ bên ngoài chống giả mạo; các bản triển khai yêu cầu đặc tính đó cần một audit sink được kiểm soát riêng biệt.

## Các mô hình cần tránh (Anti-patterns) {#anti-patterns}

- **Kiểm tra xác thực trong các route HTTP tùy chỉnh yếu hơn so với bề mặt RPC.** Luôn gọi cùng một hàm kiểm tra quyền truy cập (`assertAccess`, `requireRole`) từ cả hai đường dẫn.
- **Đặt token trong URL.** Sẽ bị lộ trong nhật ký proxy, lịch sử trình duyệt, header referer. Luôn dùng `Authorization: Bearer`.
- **Không có `cnf.fp` trên các thao tác giá trị cao.** Một JWT có hạn 15 phút là ổn cho các API đọc; đối với hành động phá hủy dữ liệu, hãy ưu tiên gắn kết token (token-binding) để việc xoay vòng vô hiệu hóa ngay lập tức.
- **Bỏ qua RLS cho các dịch vụ "nội bộ".** Các caller nội bộ mang theo AuthContext riêng của chúng; ngay cả các truy vấn của chính ứng dụng danh tính cũng được hưởng lợi từ RLS như một lớp phòng thủ theo chiều sâu.
- **API key không có scope.** Một API key không có scope thực chất là một thông tin xác thực toàn quyền trá hình. Luôn yêu cầu danh sách scope.
- **Dùng chung một key cho mọi thứ.** Tách riêng key cho từng tích hợp để việc xoay vòng / thu hồi có độ chi tiết cao.
- **Ghi log token.** Ngay cả ở mức debug, việc có JWT trong log cho phép bất kỳ ai truy cập được log mạo danh người dùng. Chỉ ghi log `kid` + `code` khi thất bại, không bao giờ ghi toàn bộ token.
- **`allowAnonymous: true` trên một endpoint thay đổi trạng thái.** Hãy tường minh; việc tự động khám phá chỉ đọc thì ổn, nhưng bất kỳ thứ gì ghi trạng thái đều phải yêu cầu xác thực.

## Xem thêm {#see-also}

- [Daemon / Luồng xác thực](./daemon.md#auth-flow) — cơ chế xác thực của chính daemon
- [Quyền truy cập Console](./access.md) — quản lý tài khoản và quyền hiệu lực
- [Không gian làm việc SSH](./terminal.md) — các terminal được ghim và quyền sở hữu
- [Tham chiếu dịch vụ](./services-reference.md) — `OmnitronAuth`, `OmnitronAccess` và các method terminal
- [Thực hành tốt nhất / Xác thực dùng chung](./best-practices.md#shared-authentication-across-apps)
- [`titan-auth`](../titan/modules/auth.mdx) — tài liệu tham chiếu mô-đun JWT
- [`titan-database`](../titan/modules/database.mdx) — plugin RLS
