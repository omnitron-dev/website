---
sidebar_position: 14
id: "vi/omnitron/auth-rbac"
slug: "/vi/docs/omnitron/auth-rbac"
title: "Xác thực & RBAC"
description: "Xác thực, phiên làm việc, JWT, vai trò RBAC và lan truyền ngữ cảnh RLS."
locale: "vi"
canonicalId: "omnitron/auth-rbac"
canonicalSha256: "bddece20149e2ca4"
---

# Xác thực & RBAC {#auth-rbac}

:::info
Trang này đề cập đến bề mặt xác thực **hướng vận hành viên**
(CLI, ứng dụng web, MCP, giao tiếp giữa các dịch vụ). Đối với các thành phần nguyên thủy phân quyền
không phụ thuộc framework (ngữ pháp quyền hạn, ghi đè theo từng người dùng,
điều kiện ABAC, cầu nối RLS, nhật ký kiểm toán), hãy bắt đầu tại
[Xác thực & Phân quyền](../auth/index.md).
:::

Omnitron xác thực cả vận hành viên (con người) lẫn danh tính máy trên control plane. Tài liệu [Truy cập Console](./access.md) mô tả luồng quản lý tài khoản đã được triển khai, dùng chung giữa ứng dụng web và CLI. Các ví dụ về danh tính người dùng cuối dưới đây là các mẫu tích hợp ứng dụng; chúng không phải là các phương thức đăng nhập bổ sung vào Console.

## Ba bề mặt danh tính {#three-identity-surfaces}

| Bề mặt | Nguồn tin cậy | Luồng xác thực |
| ------ | ------------- | -------------- |
| CLI cục bộ | Quyền tệp ở cấp hệ điều hành (Unix socket `0o600`) | Quản trị viên ngầm định — không cần JWT |
| Ứng dụng web / CLI từ xa | JWT do `OmnitronAuth.signIn` cấp | Peer được xác thực bằng token; thẩm quyền hiện tại được kiểm tra ở mỗi lần gọi |
| Giao tiếp giữa các dịch vụ (cluster, fleet, sync) | Bí mật ký riêng cho từng node được truy cập qua kết nối SSH đã đăng ký | JWT `service_role` ngắn hạn trên một peer đã xác thực |

Các ứng dụng trong hệ sinh thái của bạn bổ sung thêm một bề mặt **thứ tư** — người dùng cuối
xác thực với một trong các ứng dụng của bạn. Mẫu được khuyến nghị
(được sử dụng trong tham chiếu production) là:

| Bề mặt của bạn | Nguồn tin cậy | Luồng xác thực |
| ---------------- | ------------- | -------------- |
| Lời gọi HTTP / WS của người dùng cuối | JWT do ứng dụng danh tính *của bạn* cấp | Cùng một JWT được xác minh bởi mọi ứng dụng trong fan-out |

## Ba vai trò RBAC {#three-rbac-roles}

| Vai trò | Kế thừa | Quyền hạn thực hiện |
| ------- | ------- | ------------------- |
| `viewer` | — | Chỉ đọc: list / inspect / status / metrics / health / logs |
| `operator` | `viewer` | Viewer + vòng đời: start / stop / restart / reload / scale |
| `admin` | `operator`, `viewer` | Operator + thực thi tùy ý, SSH, tự động hóa, shutdown / reloadConfig / secrets / setMetricsEnabled |

Việc tiếp nhận sao chép dữ liệu (replication ingestion) và xác nhận outbox yêu cầu thẩm quyền quản trị viên
hoặc dịch vụ. Vận hành viên có thể kiểm tra thông tin chẩn đoán nhưng không thể giả mạo bằng chứng
lưu trữ bền vững hoặc giải phóng các bản ghi đang xếp hàng.

Các phương thức khai báo danh sách vai trò tường minh thông qua `VIEWER_ROLES`, `OPERATOR_ROLES` và `ADMIN_ROLES`. Hệ thống phân cấp dùng chung trong `@omnitron-dev/access/roles` cũng hỗ trợ kiểm tra chủ thể trực tiếp tại ranh giới tài khoản và terminal. Các vai trò không xác định sẽ không nhận được bất kỳ quyền ngầm định nào.

Quá trình xác thực token của người dùng trên master sẽ đọc vai trò tài khoản hiện tại từ PostgreSQL. Một claim vai trò trong JWT cũ không thể giữ lại vai trò đã bị giáng cấp. `OmnitronAccess.describe()` suy xuất danh mục UI từ các decorator của những dịch vụ đang chạy và các quy tắc phân quyền của Titan. Xem [hành vi thu hồi quyền](./access.md#change-roles-and-revoke-sessions).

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

## Chia sẻ JWT giữa các ứng dụng fan-out {#shared-jwt-across-fan-out-apps}

Một chủ thể sở hữu danh tính duy nhất cấp token cho người dùng; mỗi backend sẽ xác minh chữ ký của chúng
và hỏi chủ thể sở hữu về phiên hiện tại cũng như các quyền được cấp. Chỉ riêng tính hợp lệ của chữ ký
không đủ để chứng minh thẩm quyền hiện tại. Hãy giữ thông tin xác thực của con người và dịch vụ dưới sự
kiểm soát rõ ràng của bên cấp phát, đồng thời cô lập khóa ký theo từng ranh giới tin cậy.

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
và triển khai một adapter `sessionAuthority(sessionId, userId)` thuộc sở hữu của ứng dụng.
Chủ thể sở hữu đọc trực tiếp cơ sở dữ liệu của mình; các backend khác gọi tới dịch vụ
`SessionAuthority` được bảo vệ. Chia sẻ cấu hình khởi tạo (bootstrap wiring) trong một package của workspace,
đồng thời giữ các định nghĩa chính sách trong lớp Access an toàn cho trình duyệt.

Chế độ tương thích registry hỗ trợ `sessionRedis` và `sessionLookup`, nhưng
không bao giờ tự động khôi phục các mục trong bộ nhớ đệm. Việc khôi phục bộ nhớ đệm và thu hồi quyền
phải dùng chung một giao thức tuần tự hóa. Một kết quả khớp trong Redis không chứng minh được rằng một lệnh
thu hồi hoặc chỉnh sửa quyền mới hơn trong cơ sở dữ liệu đã được lan truyền.

## Thẩm quyền ứng dụng mà không nhân bản bộ máy chính sách {#application-authority-without-duplicate-policy-engines}

Giữ ba trách nhiệm tách biệt nhau:

- **Access** đánh giá các khóa quyền (permission key), hệ thống phân cấp vai trò hệ thống và các chính sách phiên.
- **Titan / Titan Auth** xác thực thông tin đăng nhập, phân giải thẩm quyền hiện tại, cô lập
  ngữ cảnh lời gọi và thực thi kiểm soát truy cập ở cấp tầng truyền tải/phương thức.
- **Ứng dụng** sở hữu các bản ghi tài khoản, gán quyền và tài nguyên của riêng mình.
  Adapter chuẩn tắc của nó đọc một snapshot cơ sở dữ liệu nhất quán và sử dụng các vị từ
  dùng chung; CLI và các điều khiển trên trình duyệt đều tiêu thụ thẩm quyền này.

Một vai trò quyền ứng dụng có thể tái sử dụng nên tham chiếu tới một định nghĩa thay vì sao chép
các quyền được cấp của nó vào từng tài khoản. Giữ cấp bậc hệ thống tách biệt khỏi các định nghĩa đó:
việc đổi tên một vai trò tùy chỉnh không được phép tạo ra một danh tính dịch vụ hay cấp độ quản trị.
Hợp nhất các quyền áp dụng được, nhưng phải yêu cầu thỏa mãn **tất cả** các chính sách phiên liên quan. Các định nghĩa
được gán nhưng bị thiếu phải bị từ chối truy cập thay vì âm thầm loại bỏ các hạn chế.

Tuần tự hóa các thay đổi gán quyền nhạy cảm cùng với chủ thể thực hiện, đối tượng đích và các định nghĩa vai trò
hiện tại. Xác minh giới hạn ủy quyền và commit bản ghi kiểm toán trong cùng một
[giao dịch cơ sở dữ liệu Titan](../titan/modules/database.mdx). Biểu mẫu cần
mang theo phiên bản hoặc các bản ghi gán quyền mà nó đã chỉnh sửa, để các thay đổi đồng thời trả về lỗi
xung đột thay vì ghi đè lên công việc của một quản trị viên khác.

Việc luân chuyển refresh token, gia hạn phiên và cấp phát access token cũng phải nằm
trong một giao dịch duy nhất. Lỗi khi ký hoặc lỗi tại kho lưu trữ thẩm quyền phải giữ nguyên
refresh credential đã xuất trình. Các repository tham gia vào ngữ cảnh giao dịch của Titan —
vốn ủy thác hành vi transaction/savepoint cho Kysera; chúng không được tự khởi tạo một giao dịch
độc lập bên trong thao tác đó. Chỉ cập nhật các bộ nhớ đệm tương thích sau khi
commit, và giữ chúng tách biệt khỏi các quyết định phân quyền.

Đây là các yêu cầu tích hợp phía ứng dụng. Preset shared-session không
tự tạo schema gán vai trò, kho lưu trữ refresh token hay trình chỉnh sửa cho ứng dụng.

## Kích hoạt bản cập nhật phân quyền {#activate-an-authorization-update}

Xem controller, thực thể sở hữu thực thi thường trú (resident execution owner) và các runtime ứng dụng như những
artifact tách biệt. Một lần chuyển giao (handoff) backend thành công sẽ cập nhật controller; nó không
thay thế mã nguồn đã được tải sẵn bởi owner hoặc bởi một ứng dụng. Hãy kiểm tra từng
artifact trước khi tuyên bố hoàn tất việc triển khai bảo mật. Việc khởi động lại owner
đòi hỏi một khoảng thời gian bảo trì ứng dụng; không được suy đoán rằng có thể nâng cấp owner không gián đoạn
từ `handoffSupported`.

Đối với một thẩm quyền phiên dùng chung, hãy áp dụng các thay đổi schema bổ sung tương thích trước,
sau đó cập nhật thẩm quyền, các bên tiêu thụ nó và giao diện quản lý tài khoản. Cấu hình
endpoint thẩm quyền một cách tường minh. Cấp cho các Netron client đồng thời các danh tính định tuyến
duy nhất; một nhãn chẩn đoán dùng chung không phải là một danh tính. Trước khi khởi động
một artifact, hãy xác minh rằng bootstrap adapter và ứng dụng của nó phân giải cùng một
Titan runtime.

So sánh `omnitron access show --json` với mục **Access** trên Console, nhưng cần lưu ý
danh tính của chúng: socket cục bộ chỉ dành cho owner cấp thẩm quyền quản trị
cục bộ, trong khi trình duyệt mang vai trò của tài khoản đang đăng nhập. Xác minh một `viewer`
và một `operator` thông qua tầng truyền tải token thực tế, bao gồm cả các lời gọi trực tiếp tới
các phương thức bị từ chối. Chỉ ẩn một mục điều hướng không phải là kiểm tra quyền. Thay đổi
vai trò của tài khoản thử nghiệm khi đang kết nối và xác minh việc thu hồi phiên; xóa
tài khoản tạm thời cùng các phiên của nó sau khi kiểm tra xong.

Giữ lại các cột bổ sung trong quá trình rollback mã nguồn. Một khi các phép gán quyền mới hoặc
các hạn chế phiên mới đã được sử dụng, một artifact cũ bỏ qua chúng sẽ không còn là mục tiêu
rollback an toàn ngay cả khi nó vẫn đọc được schema. Kiểm tra cả tính tương thích dữ liệu lẫn
ngữ nghĩa phân quyền trước khi khôi phục.

## Bộ nhớ đệm token {#token-cache}

Preset shared-session và Omnitron daemon tắt tính năng lưu đệm kết quả
xác thực. Việc xác minh chữ ký có thể được lưu đệm độc lập. Netron xác thực lại
các peer dùng token bền vững trước mỗi lần gọi, nhờ đó thay đổi vai trò trực tiếp
sẽ đi tới cổng kiểm soát phương thức mà không cần kết nối lại. Thời hạn hết hạn cũng giới hạn kết quả lưu đệm
khi một ứng dụng khác bật tính năng lưu đệm một cách tường minh.

Lỗi kho lưu trữ thẩm quyền vẫn trả về 503. Chúng không cho phép sử dụng thẩm quyền cũ.
Các thao tác đang thực thi (in-flight) giữ nguyên ngữ cảnh mà chúng đã được cấp phép khi tiếp nhận; các đột biến dữ liệu quan trọng
phải bổ sung thêm các kiểm tra quyền sở hữu và thẩm quyền ở cấp giao dịch.

## Ràng buộc token qua `cnf.fp` {#token-binding-via-cnffp}

Xác thực JWT tiêu chuẩn có một điểm yếu: một token ngắn hạn bị đánh cắp
vẫn hoạt động cho đến khi hết hạn. **`cnf.fp` ràng buộc JWT vào một chuỗi
refresh** — nếu chuỗi này luân chuyển hoặc bị thu hồi, JWT sẽ trở nên
không hợp lệ ngay lập tức ngay cả khi chưa hết hạn.

Cách hoạt động:

1. Ứng dụng danh tính cấp một refresh token và ghi lại id `rtid` của nó.
2. Khi đúc access JWT, nó đóng dấu
   `cnf.fp = HMAC(secret, rtid)` vào các claim của JWT.
3. Mọi backend, sau khi xác minh chữ ký + phiên, sẽ thực hiện thêm:
   a. Tra cứu id refresh token **đang hoạt động hiện tại** của phiên
      từ snapshot thẩm quyền chuẩn tắc.
   b. Tính `HMAC(secret, currentRtid)`.
   c. Nếu `cnf.fp` không khớp → từ chối với mã 401.

Kết quả: nếu chuỗi refresh luân chuyển (người dùng đăng nhập ở nơi khác)
hoặc bị thu hồi (người dùng đổi mật khẩu), JWT lập tức ngừng
hoạt động mà không cần đợi tới `exp`.

```typescript
createJwtAuthManager({
  // ...
  cnfHmacSecret: process.env.JWT_SECRET,  // typically the same JWT signing key
});
```

Khóa bí mật HMAC theo quy ước chính là khóa ký JWT —
một bề mặt luân chuyển duy nhất được xử lý bởi cơ chế `kid`.

## Luân chuyển refresh token {#refresh-token-rotation}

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

Refresh token là loại **dùng một lần** — sử dụng `rtid_N` sẽ làm vô hiệu hóa nó
và tạo ra `rtid_N+1`. Việc tái sử dụng một refresh token cũ là một
tín hiệu mạnh mẽ cho thấy token đã bị đánh cắp.

## Xác minh JWT đa khóa (luân chuyển không gián đoạn) {#multi-key-jwt-verification-rotation-without-downtime}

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

Khi phát hành, hãy đặt `kid: 'k2025-04'` trong header của JWT. Các bên xác minh
chọn khóa tương ứng theo `kid`. Luân chuyển bằng cách:

1. Thêm khóa mới dưới một `kid` mới.
2. Bắt đầu ký bằng `kid` mới (trên toàn hệ thống — triển khai đồng bộ).
3. Chờ tất cả token dùng khóa cũ hết hạn (`exp`).
4. Xóa khóa cũ khỏi `verificationKeys`.

Không có thời gian gián đoạn, không buộc người dùng phải đăng xuất.

## Lan truyền ngữ cảnh RLS {#rls-context-propagation}

Trình quản lý xác thực Netron điền `authContext` vào metadata của lời gọi;
**invocation wrapper** ánh xạ nó thành một phạm vi RLS của kysera
để các chính sách Postgres thấy được đúng các biến phiên.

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

Một lời gọi đã xác thực sẽ cài đặt ngữ cảnh RLS của nó trong suốt thời gian của lời gọi. Các repository được cấu hình với plugin Kysera RLS sẽ đọc ngữ cảnh đó. Wrapper này cho phép các lời gọi không có ngữ cảnh xác thực đi qua để tới các phương thức công khai và các chính sách cơ sở dữ liệu của ứng dụng.

:::note{title="Một wrapper, hai nơi áp dụng"}
`transport/http/server.ts` áp dụng nó theo từng request. Mọi tầng truyền tải
socket — WebSocket, TCP, Unix — đều điều phối qua
`remote-peer.ts`, tệp này áp dụng nó theo từng lời gọi trên nhánh `CALL`
và xây dựng một bản đồ metadata có cùng cấu trúc, vì vậy một wrapper
được viết cho HTTP sẽ hoạt động không cần sửa đổi.

Cho đến gần đây chỉ mới tồn tại nửa HTTP, và một lời gọi đi qua
WebSocket chạy mà **không có ngữ cảnh RLS**. Tình huống đó thất bại theo hướng đóng (fail-closed)
thay vì mở — kysera gán cho `SELECT` một vị từ bất khả thi
và khiến `UPDATE` / `DELETE` không chạm tới hàng nào — nên nó biểu hiện dưới dạng một
trang thời gian thực hoàn toàn trống rỗng, đó là lý do lỗi tồn tại lâu: câu trả lời
sai trông giống như không có dữ liệu hơn là một lỗi.
:::

## Các mẫu phân cấp vai trò cho RBAC người dùng cuối {#role-hierarchy-patterns-for-end-user-rbac}

Đối với hệ thống vai trò riêng của ứng dụng (tách biệt với các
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

Phân cấp tập trung = không cần kiểm tra rời rạc theo từng tính năng. Khả năng hiển thị
phân tầng (kết quả tìm kiếm, xem hồ sơ) và kiểm duyệt phân tầng
(ai có thể cấm ai) đều được kết hợp từ các thành phần nguyên thủy này.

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

Luồng master-to-node được triển khai trong `cluster/mesh-link.ts` và `cluster/slave-connector.ts`. Luồng này sử dụng kết nối SSH đã đăng ký của node để lấy signing secret của node đó, phát hành một HS256 JWT với issuer `omnitron` và role `service_role` (thời hạn mặc định năm phút), sau đó xác thực peer kết nối liên tục. Mỗi RPC phải cho phép rõ ràng danh tính đó. `CONTROL_PLANE_ROLES` và `CONTROL_PLANE_READ_ROLES` giúp tái sử dụng sự phân biệt này.

Danh tính máy (machine identity) nằm ngoài hệ thống phân cấp vai trò của con người. Nó không cấp quyền quản trị tài khoản hay SSH tương tác. Không tạo tài khoản người dùng với `service_role`, không tái sử dụng phiên Console làm thông tin xác thực máy, hoặc suy diễn quyền truy cập máy từ thứ bậc vai trò.

## Mẫu API key (cho tích hợp headless) {#api-key-pattern-for-headless-integrations}

Đối với các CI agent, tích hợp đối tác hoặc client chạy script không nên đi qua luồng đăng nhập tương tác:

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

Các API key mang danh sách scope riêng — hẹp hơn so với các vai trò của JWT — nên một key bị lộ chỉ mở được những quyền mà bạn đã cấp cho nó.

## Yếu tố xác thực thứ hai TOTP / WebAuthn {#totp--webauthn-second-factor}

Đối với người dùng thực (đặc biệt là quản trị viên), yêu cầu yếu tố thứ hai khi đăng nhập:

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

WebAuthn / passkey bảo mật hơn; cùng một dạng luồng.

Hiện tại Console chưa có luồng đăng ký hoặc xác minh MFA. Các trường `totpEnabled` / `pgpEnabled` được lưu trữ không triển khai tính năng này. `requiresMfa` không phải là một tùy chọn RPC được Titan thực thi. Một lớp kiểm soát yếu tố thứ hai trong tương lai phải xác minh bằng chứng ở phía server, gắn kết nó với phiên hiện tại và thực thi trong luồng phân quyền dùng chung trước khi UI có thể hiển thị tính năng đó.

## Khôi phục tài khoản đã ghép nối với tư cách chủ sở hữu bản cài đặt {#installation-owner-recovery}

Trước khi bị mất quyền truy cập, hãy thiết lập (commission) bản cài đặt, ghép nối tài khoản ứng dụng và đăng ký chủ sở hữu trong Console. Lưu giữ các mã khôi phục ngoại tuyến tách biệt với passkey. Tính năng khôi phục chỉ khả dụng cho bản cài đặt cụ thể đó và tài khoản đã ghép nối.

Trong quá trình khôi phục, chủ sở hữu xem xét tài khoản và thao tác trong Console rồi xác nhận bằng passkey cùng một mã chưa sử dụng. Ứng dụng nhận mật khẩu thay thế, thu hồi các phiên hiện có của tài khoản và ghi nhận kết quả trong cùng một transaction. Sau khi bị mất phản hồi, các replica của ứng dụng có thể đọc biên nhận đã ký cho thao tác ban đầu. Việc hủy thao tác phải tính đến thay đổi mà ứng dụng đã commit trước đó. [Tích hợp ứng dụng](../titan/modules/auth.mdx#owner-recovery-protocol) · [Giao thức thiết lập và khôi phục](https://github.com/omnitron-dev/omni/blob/v0.4.41/apps/omnitron/OWNER-ACCESS-RECOVERY.md)

## Xác thực trong WebSockets {#auth-in-websockets}

Xác thực WS chỉ được kiểm tra trên **yêu cầu upgrade**:

```typescript
ws.on('upgrade', async (req) => {
  const token = extractBearer(req) ?? extractCookieToken(req);
  if (!token) return ws.reject(401);
  const authCtx = await authManager.verify(token);
  ws.context = authCtx;
});
```

Sau khi upgrade, Netron lưu giữ thông tin xác thực một cách riêng tư và xác thực lại thẩm quyền của nó trước mỗi lần gọi. Các vai trò đã thay đổi sẽ truyền đến lớp kiểm soát phương thức; các thông tin xác thực bị thu hồi hoặc hết hạn sẽ bị từ chối. Thông tin xác thực không bao giờ bị lộ trong context đã tuần tự hóa.

Để xoay vòng token trong khi socket đang mở: client nhận một sự kiện đẩy `token.expiring-soon`, làm mới token qua HTTP và kết nối lại WS. Ứng dụng cũng có thể sử dụng tác vụ xác thực được bật tường minh; các ứng dụng chỉ dùng HTTP cookie nên giữ nguyên luồng làm mới đã thiết lập.

## Lưu trữ runtime riêng tư {#private-runtime-storage}

Trên các hệ thống POSIX, thư mục runtime được khóa quyền về `0700`, còn các tệp trạng thái, sao lưu và journal được khóa về `0600`. Quá trình khóa quyền mở đối tượng đích mà không đi theo leaf symlink, kiểm tra loại tệp và chủ sở hữu, thay đổi quyền trên tệp đang mở đó rồi xác minh kết quả. Các tệp dùng chung qua hard-link và chủ sở hữu không tương thích sẽ bị từ chối. Việc thay đổi quyền thất bại được coi là lỗi thao tác, chứ không phải một bản sao lưu thành công nhưng kém an toàn.

Tệp chính bắt buộc phải tồn tại. Các tệp đi kèm SQLite `-wal`/`-shm` tùy chọn được phép thiếu; các lỗi truy cập khác sẽ được truyền tiếp (propagate). Không sử dụng symlink để thay thế cho các tệp runtime riêng tư. Các bước kiểm tra này dành riêng cho POSIX; các triển khai trên Windows cần chính sách ACL chỉ dành cho chủ sở hữu tương đương. Chúng không biến một thư mục cha có quyền ghi thành sandbox chống lại tiến trình cục bộ có đặc quyền cao.

## Ghi nhật ký kiểm tra (Audit logging) {#audit-logging}

Daemon lưu trữ các sự kiện control-plane thông qua `AuditService`. Các trường truyền tải hiện tại là `action`, `resourceType`, `resourceId` và `details`; danh tính tác nhân lấy từ context của yêu cầu. Bạn có thể đọc các sự kiện thông qua trang **Audit** của Console hoặc lệnh `omnitron audit`.

Việc tạo tài khoản, thay đổi vai trò và thu hồi phiên đều ghi các dòng audit của chúng trong cùng một transaction PostgreSQL với thao tác thay đổi dữ liệu. Nếu ghi audit thất bại, toàn bộ thao tác sẽ bị rollback. SSH tương tác yêu cầu ghi audit thành công trước khi thay đổi độ tin cậy của host hoặc mở phiên; việc hoàn tất vòng đời thực hiện theo cơ chế nỗ lực tối đa (best effort). Nhiều luồng vận hành cũ hơn vẫn sử dụng audit theo cơ chế nỗ lực tối đa để đảm bảo tính sẵn sàng. Các mức đảm bảo này khác nhau và không được mô tả như một chính sách audit fail-closed phổ quát.

Token, mật khẩu, SSH key, câu lệnh và bản ghi phiên terminal đều được loại trừ khỏi chi tiết audit của tài khoản/terminal mới. Dữ liệu vết trong cơ sở dữ liệu không phải là kho lưu trữ ngoài chống giả mạo; các triển khai yêu cầu thuộc tính đó cần một audit sink được kiểm soát tách biệt.

## Các anti-pattern cần tránh {#anti-patterns}

- **Kiểm tra xác thực trong các HTTP route tùy chỉnh yếu hơn bề mặt RPC.** Luôn gọi cùng một hàm kiểm tra quyền truy cập (`assertAccess`, `requireRole`) từ cả hai luồng.
- **Đặt token trong URL.** Token sẽ xuất hiện trong log proxy, lịch sử trình duyệt và header referer. Luôn sử dụng `Authorization: Bearer`.
- **Không có `cnf.fp` cho các thao tác giá trị cao.** JWT thời hạn 15 phút là ổn cho các API đọc; đối với các hành động phá hủy dữ liệu, nên ưu tiên token-binding để việc xoay vòng làm mất hiệu lực ngay lập tức.
- **Bỏ qua RLS cho các service "nội bộ".** Các caller nội bộ đều mang theo AuthContext riêng; ngay cả các truy vấn của chính ứng dụng định danh cũng hưởng lợi từ RLS như một lớp phòng thủ theo chiều sâu.
- **API key không có scope.** Một API key không có scope thực chất là thông tin xác thực toàn quyền trá hình. Luôn yêu cầu danh sách scope.
- **Dùng một key cho mọi thứ.** Tách riêng key cho từng tích hợp để việc xoay vòng / thu hồi có thể thực hiện chi tiết theo từng phần.
- **Ghi log token.** Ngay cả ở mức debug, việc có JWT trong log cho phép bất kỳ ai truy cập được log mạo danh người dùng. Hãy ghi log `kid` + `code` khi thất bại, không bao giờ ghi toàn bộ token.
- **Đặt `allowAnonymous: true` trên endpoint thay đổi trạng thái.** Hãy rõ ràng; tự động khám phá chỉ đọc thì ổn, nhưng bất cứ thứ gì ghi trạng thái đều phải yêu cầu xác thực.

## Xem thêm {#see-also}

- [Daemon / Luồng xác thực](./daemon.md#auth-flow) — cơ chế xác thực riêng của daemon
- [Truy cập Console](./access.md) — quản lý tài khoản và quyền hiệu lực
- [Không gian làm việc SSH](./terminal.md) — các terminal được ghim và quyền sở hữu
- [Tham chiếu dịch vụ](./services-reference.md) — `OmnitronAuth`, `OmnitronAccess` và các phương thức terminal
- [Thực hành tốt nhất / Xác thực dùng chung](./best-practices.md#shared-authentication-across-apps)
- [`titan-auth`](../titan/modules/auth.mdx) — tham chiếu module JWT
- [`titan-database`](../titan/modules/database.mdx) — plugin RLS
