---
id: "vi/auth/access-policy"
slug: "/vi/docs/auth/access-policy"
title: "Chính sách truy cập dùng chung"
description: "Các vai trò và quyền gọn nhẹ, khả chuyển được dùng chung giữa bên cấp phát, máy chủ và giao diện."
locale: "vi"
canonicalId: "auth/access-policy"
canonicalSha256: "b823d8583659c913"
---

# Chính sách truy cập dùng chung {#shared-access-policy}

`@omnitron-dev/access` là lõi chính sách đã được triển khai, không có dependency ngoài. Thư viện chạy trên trình duyệt, máy chủ và worker. Bạn có thể sử dụng bộ từ vựng vai trò và danh mục quyền của riêng mình, hoặc import preset nền tảng tùy chọn. Xác thực, lưu trữ bền vững, quyền sở hữu tài nguyên và hạ tầng vẫn là những lựa chọn tách biệt.

Cài đặt từ [registry gói Omnitron](../getting-started/package-registry.md):

```bash
pnpm add @omnitron-dev/access
```

## Chọn đúng những gì bạn cần {#choose-exactly-what-you-need}

| Điểm đầu vào | Thành phần bao gồm |
| --- | --- |
| `@omnitron-dev/access` | Role factory và các primitive về quyền |
| `@omnitron-dev/access/roles` | `createRoleHierarchy`, `RoleDefinition`, `RoleHierarchy` |
| `@omnitron-dev/access/permissions` | Khớp quyền, kiểm tra đã biên dịch, các helper danh mục và kiểu dữ liệu |
| `@omnitron-dev/access/platform` | Preset `user` → `superadmin` tùy chọn |
| `@omnitron-dev/access/session-policy` | `evaluateSessionPolicy`, `SessionPolicy`, `SessionFacts`, `SessionPolicyDecision` |
| `@omnitron-dev/titan-auth/access` | Lớp facade tương thích cho lõi và preset nền tảng |

Gói này cung cấp mã ESM và file declaration với `sideEffects: false`. Nó không import bất kỳ module built-in nào của Node, thư viện JWT, Titan container, React hay network client. Cả import theo đường dẫn hẹp (narrow import) lẫn named import từ root đều hỗ trợ tree shaking. Việc import các helper về quyền sẽ không khởi tạo hệ phân cấp nền tảng.

## Định nghĩa chính sách vai trò {#define-a-role-policy}

```ts
import { createRoleHierarchy } from '@omnitron-dev/access/roles';

export const rolePolicy = createRoleHierarchy({
  reader: { level: 0 },
  author: { level: 10, inherits: ['reader'] },
  reviewer: { level: 20, inherits: ['reader'] },
  editor: { level: 30, inherits: ['author', 'reviewer'] },
  owner: { level: 40, inherits: ['editor'], assignable: false },
});

rolePolicy.expandRoles('reviewer'); // ['reader', 'reviewer']
rolePolicy.canSeeRole(['editor'], 'editor'); // true: visible peers
rolePolicy.canModerateRole(['editor'], 'editor'); // false: strictly higher rank required
rolePolicy.assignableRolesFor(['owner'], ['reader', 'editor', 'owner']);
// ['reader', 'editor']; nonassignable roles stay out of selection lists
```

Cấp bậc (rank) và kế thừa trả lời hai câu hỏi khác nhau. `level` sắp xếp thứ tự về khả năng hiển thị, kiểm duyệt và gán vai trò. `inherits` bổ sung năng lực một cách tường minh. Một reviewer có cấp bậc cao hơn author nhưng không kế thừa quyền tác giả. Các vai trò research và customer có cùng cấp bậc vẫn có thể độc lập với nhau. Quan hệ kế thừa phải không có chu trình (acyclic); các vai trò cha không xác định, cấp bậc không hợp lệ và định nghĩa rỗng sẽ gây lỗi ngay trong quá trình khởi tạo.

Các định nghĩa được sao chép và phần mở rộng được tính toán trước. Mảng trả về không thể làm biến đổi chính sách. Các ứng dụng độc lập có thể tái sử dụng tên vai trò mà không cần cấu hình toàn cục hay trạng thái dùng chung.

| Thao tác | Quy ước (Contract) |
| --- | --- |
| `rolePriority(role)` | Cấp bậc đã biết; `-1` cho vai trò không xác định, null hoặc undefined |
| `effectiveLevel(roles)` | Cấp bậc được nhận diện cao nhất; `-1` khi không có vai trò nào hợp lệ |
| `canSeeRole(actorRoles, targetRole)` | Vai trò đích đã biết có cấp bậc nhỏ hơn hoặc bằng cấp bậc của chủ thể |
| `canModerateRole(actorRoles, targetRole)` | Vai trò đích đã biết có cấp bậc nhỏ hơn hẳn cấp bậc của chủ thể |
| `visibleRolesFor(actorRoles, candidates)` | Lọc các ứng viên theo quy tắc hiển thị |
| `assignableRolesFor(actorRoles, candidates, currentRole?)` | Các ứng viên đã biết, có thể gán và nằm trong giới hạn cấp bậc; loại trừ vai trò hiện tại được truyền vào |
| `expandRoles(role)` / `expandRoleSet(roles)` | Mở rộng kế thừa ổn định và đã loại bỏ trùng lặp |
| `priorities` | Bảng tra cứu bất biến (frozen), không có prototype dành cho các adapter như sinh câu lệnh SQL |

Các vai trò không xác định không bao giờ trở thành đối tượng của thao tác hiển thị, kiểm duyệt hay gán vai trò. Quá trình mở rộng giữ nguyên các claim không xác định cho những ứng dụng có vai trò độc lập; việc giữ nguyên một chuỗi không đồng nghĩa với việc xác lập thẩm quyền cho chuỗi đó. Hãy xác thực chủ thể (principal) trước khi gọi chính sách và kiểm tra tính hợp lệ của các quyền đã lưu trữ đối chiếu với danh mục của bạn.

## Chia sẻ danh mục quyền {#share-a-permission-catalog}

```ts
import {
  definePermission, isValidPermissionKey, createPermissionChecker, resolvePermissions,
} from '@omnitron-dev/access/permissions';

export const catalog = [
  definePermission('workspace.documents.read', 'workspace', 'documents', 'content',
    'Read documents', 'Read documents in the current workspace'),
  definePermission('workspace.documents.edit', 'workspace', 'documents', 'content',
    'Edit documents', 'Change documents in the current workspace', 'high'),
];

isValidPermissionKey('workspace.documents.*', catalog); // true
const allows = createPermissionChecker(['workspace.documents.*'], 'explicit');
allows('workspace.documents.edit'); // true
resolvePermissions(['workspace.documents.*'], catalog, 'explicit');
// ['workspace.documents.read', 'workspace.documents.edit']
```

`PermissionDefinition<Scope>` giữ nguyên bộ từ vựng phạm vi (scope) của ứng dụng. `domain`, `category`, `label`, `description` và `risk` phục vụ các giao diện quản trị; chúng không làm thay đổi logic khớp quyền. Hãy thu hẹp danh mục về phạm vi phù hợp trước khi xác thực một quyền cấp mới. Validator chấp nhận `*`, vì vậy cần kiểm soát riêng xem ai được phép ủy quyền giá trị này.

## Lựa chọn ngữ nghĩa khớp quyền một cách tường minh {#select-matching-semantics-explicitly}

| Quyền được cấp → quyền yêu cầu | `explicit` | `hierarchical` (mặc định) |
| --- | --- | --- |
| `documents.read` → `documents.read` | true | true |
| `documents` → `documents.read` | false | true |
| `documents.*` → `documents.read` | true | true |
| `documents.*` → `documents` | false | false |
| `documents.*` → `documents.` | true, tương thích lớp truyền tải | false |
| `document` → `documents.read` | false | false |
| `research` → `research:read` | false | false |
| `*` → khóa bất kỳ | true | true |

Dấu chấm (`.`) định nghĩa cấu trúc phân cấp; dấu hai chấm (`:`) là ký tự thông thường. Không có ngôn ngữ glob hay regex tổng quát nào được hỗ trợ. Chỉ có toàn bộ `*` và hậu tố `.*` mang ý nghĩa wildcard. Nên ưu tiên các khóa cụ thể, không rỗng và đã được xác thực trong danh mục của ứng dụng.

`permissionGrants` so sánh một quyền được cấp. `hasPermission` quét một danh sách để tìm một khóa yêu cầu. `createPermissionChecker` chụp nhanh (snapshot) các quyền một lần, sử dụng tra cứu Set chính xác và dò theo các ranh giới dấu chấm của khóa yêu cầu. Nhờ đó, các lần kiểm tra lặp lại không phải quét toàn bộ danh sách quyền. Hãy tạo lại checker sau khi thay đổi chủ thể hoặc quyền được cấp; không giữ một checker toàn cục xuyên suốt các request.

`hasAllPermissions` và `hasAnyPermission` biên dịch một lần cho mỗi lần gọi. Danh sách yêu cầu rỗng sẽ thỏa mãn điều kiện tất cả (all-of) và không thỏa mãn điều kiện bất kỳ (any-of). `resolvePermissions` trả về các khóa hiệu lực được nhận diện theo thứ tự trong danh mục. `expandWildcards` là một helper tương thích: nó mở rộng các wildcard nhưng giữ nguyên từng chữ đối với các quyền cụ thể, kể cả những quyền chưa được đăng ký.

## Kết hợp xác thực và thực thi quyền {#compose-authentication-and-enforcement}

- Với opaque session, hãy tải tài khoản và các quyền được cấp từ session adapter của bạn, sau đó đánh giá chính sách thuần túy. Không cần đến JWT và Titan Auth.
- Với [preset shared-session](../titan/modules/shared-session.md), hãy truyền `roleExpander: rolePolicy.expandRoleSet`. Sử dụng cùng một định nghĩa trong quá trình cấp phát và xác minh token. Giữ thông tin bên cấp phát (issuer), namespace phiên và chính sách thu hồi (revocation) trong authentication adapter.
- Với gate `@Auth` của Netron, việc khớp quyền vẫn ở chế độ **explicit** (tường minh). Các helper hiện có của nó giờ đây ủy quyền xuống lõi này mà không làm thay đổi quy ước truyền tải đó.
- Trong giao diện người dùng (UI), sử dụng cùng danh mục và bộ khớp để quyết định những hành động nào được hiển thị. Mọi thao tác thay đổi dữ liệu (mutation) vẫn bắt buộc phải có quyết định từ máy chủ dựa trên thẩm quyền hiện tại.

Trước khi gán vai trò, hãy kiểm tra xem chủ thể có quyền kiểm duyệt vai trò hiện tại của đối tượng đích hay không, xác thực vai trò được yêu cầu đối chiếu với các lựa chọn hợp lệ, đồng thời thực thi các quy tắc tự chỉnh sửa và quy tắc theo tenant. Chỉ riêng danh sách lựa chọn trong dropdown không phải là cổng kiểm soát truy cập. Khi lọc bằng SQL, hãy loại bỏ các cấp bậc đích không xác định trước khi so sánh level: chỉ kiểm tra `-1 <= 3` sẽ làm lộ nhầm các vai trò không xác định. Nếu tra cứu chính sách thất bại, hãy từ chối truy cập; một danh sách loại trừ rỗng tương đương với việc cấp quyền không giới hạn.

Danh tính dịch vụ (service identity) tách biệt với cấp bậc vai trò của con người. Một claim mang tên `service_role` tự nó không xác thực cho một máy hay vượt qua chính sách tài nguyên. Chỉ một ranh giới xác thực đáng tin cậy mới có thể xác lập danh tính đó.

## Đánh giá các ràng buộc chính sách phiên {#evaluate-session-policy}

Sử dụng `@omnitron-dev/access/session-policy` để thực thi các ràng buộc độc lập với lớp truyền tải và lưu trữ trên một phiên đã được xác thực:

```typescript
import {
  evaluateSessionPolicy,
  type SessionPolicy,
  type SessionFacts,
} from '@omnitron-dev/access/session-policy';

const policy: SessionPolicy = {
  requireMfa: true,
  maxSessionDuration: 480, // absolute age in minutes; token refresh does not reset it
  timeWindows: [
    { days: [1, 2, 3, 4, 5], startHour: 8, endHour: 20, timezone: 'UTC' },
  ],
};

const facts: SessionFacts = {
  hasMfa: true,
  createdAt: Date.now() - 60_000,
};

const decision = evaluateSessionPolicy(policy, facts);
// { allowed: true } or { allowed: false, reason: 'invalid_policy' | 'mfa_required' | 'session_expired' | 'outside_time_window' }
```

`evaluateSessionPolicy` mặc định từ chối (fail closed) khi gặp khóa không xác định, thời lượng không hợp lệ, khung thời gian sai định dạng (tối đa 64 khung, tên múi giờ IANA hợp lệ), hoặc mốc thời gian `createdAt` ở tương lai (được kiểm tra bất cứ khi nào `maxSessionDuration` được thiết lập). Các khung thời gian qua đêm (`startHour > endHour`) kéo dài từ `startHour` của mỗi ngày được liệt kê cho đến `endHour` của ngày hôm sau theo múi giờ của khung thời gian đó. Truyền `null` sẽ cho phép phiên hoạt động một cách tường minh mà không có ràng buộc bổ sung.

## Preset nền tảng tùy chọn và di chuyển hệ thống {#optional-platform-preset-and-migration}

Preset này export `PLATFORM_ROLES`, `PlatformRole`, `ROLE_PRIORITY`, `rolePriority`, `effectiveLevel`, `canSeeUserWithRole`, `canModerateUserWithRole`, `visibleRolesFor`, `assignableRolesFor`, `expandRoles` và `expandRoleSet`.

Các cấp bậc của preset gồm `user: 0`, `moderator: 1`, `security: 2`, `admin: 3`, `superadmin: 4`. `security` chỉ kế thừa `user`; `admin` kết hợp cả quyền kiểm duyệt và bảo mật. Claim `boss` đã ngừng sử dụng sẽ được mở rộng thành `user` để đảm bảo tương thích nhưng không có cấp bậc độc lập hay khả năng được gán. Các claim không xác định đi qua bước mở rộng sẽ được giữ nguyên mà không trở thành vai trò nền tảng có thể gán.

Các câu lệnh import `titan-auth/access` hiện tại vẫn được hỗ trợ. Chính sách dùng chung mới giữa UI/máy chủ nên import trực tiếp `access/permissions` cùng với `access/roles` hoặc `access/platform`. Điểm siết chặt đáng chú ý là các vai trò đích không xác định sẽ bị từ chối. Các vai trò nền tảng hợp lệ và mẫu quyền hiện có vẫn giữ nguyên hành vi. Hãy chủ động duy trì chế độ explicit của Netron và chế độ hierarchical của ứng dụng khi thực hiện di chuyển.

## Kiểm chứng và ngân sách kích thước bản build {#verification-and-build-budget}

Chạy `pnpm --filter @omnitron-dev/access test` và `pnpm --filter @omnitron-dev/access check:bundle` trong workspace mã nguồn. Bước kiểm tra bundle sẽ biên dịch ESM cho trình duyệt, loại bỏ các module runtime bên ngoài cùng các preset vai trò không mong muốn, đồng thời áp đặt giới hạn 8 KiB sau minify cho mỗi entry được kiểm tra. Với esbuild 0.28.2, fixture kiểm tra quyền có kích thước 328 byte sau minify / 242 byte gzip; fixture role-factory là 1.651 / 797 byte. Đây là các fixture cô lập, không phải kích thước bundle của ứng dụng hoàn chỉnh hay số đo độ trễ.

Bộ kiểm thử hồi quy bao phủ các hệ phân cấp độc lập, chu trình, tên có dạng prototype, vai trò không xác định, snapshot bất biến và sự đồng nhất toàn diện giữa khớp quyền đã biên dịch với khớp từng quyền đơn lẻ ở cả hai chế độ. Các bài kiểm thử ở phía ứng dụng sử dụng thư viện cũng phải bao phủ quyền sở hữu tenant, thu hồi token/phiên và thực thi ở tầng cơ sở dữ liệu.
