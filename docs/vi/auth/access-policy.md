---
id: "vi/auth/access-policy"
slug: "/vi/docs/auth/access-policy"
title: "Chính sách truy cập dùng chung"
description: "Các vai trò và quyền gọn nhẹ, linh hoạt được chia sẻ giữa bên cấp phát, máy chủ và giao diện."
locale: "vi"
canonicalId: "auth/access-policy"
canonicalSha256: "d0a2dde153e8d4b2"
---

# Chính sách truy cập dùng chung {#shared-access-policy}

`@omnitron-dev/access` là phần lõi chính sách đã được triển khai và không có phụ thuộc ngoài. Nó chạy trên trình duyệt, máy chủ và worker. Bạn có thể dùng bộ từ vựng vai trò và danh mục quyền của riêng mình, hoặc import preset nền tảng tùy chọn. Xác thực, lưu trữ bền vững, quyền sở hữu tài nguyên và hạ tầng vẫn là những lựa chọn tách biệt.

Cài đặt từ [registry gói Omnitron](../getting-started/package-registry.md):

```bash
pnpm add @omnitron-dev/access
```

## Chọn chính xác phần bạn cần {#choose-exactly-what-you-need}

| Điểm đầu vào | Bao gồm |
| --- | --- |
| `@omnitron-dev/access` | Factory vai trò và các thành phần nguyên thủy về quyền |
| `@omnitron-dev/access/roles` | `createRoleHierarchy`, `RoleDefinition`, `RoleHierarchy` |
| `@omnitron-dev/access/permissions` | So khớp, kiểm tra đã biên dịch, hàm hỗ trợ danh mục và kiểu dữ liệu |
| `@omnitron-dev/access/platform` | Preset tùy chọn `user` → `superadmin` |
| `@omnitron-dev/access/session-policy` | `evaluateSessionPolicy`, `SessionPolicy`, `SessionFacts`, `SessionPolicyDecision` |
| `@omnitron-dev/titan-auth/access` | Facade tương thích cho phần lõi và preset nền tảng |

Gói phát hành dưới dạng ESM và file khai báo kiểu với `sideEffects: false`. Nó không import bất kỳ module tích hợp nào của Node, thư viện JWT, Titan container, React hay network client. Cả import hẹp theo subpath lẫn named import từ root đều hỗ trợ tree shaking. Việc import các hàm hỗ trợ quyền không khởi tạo hệ thống phân cấp của nền tảng.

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

Thứ bậc và kế thừa trả lời hai câu hỏi khác nhau. `level` sắp xếp thứ tự hiển thị, kiểm duyệt và gán vai trò. `inherits` bổ sung tường minh các năng lực. Một người duyệt bài có thứ bậc cao hơn tác giả nhưng không kế thừa quyền tác giả. Các vai trò nghiên cứu và khách hàng có cùng thứ bậc vẫn có thể độc lập với nhau. Quan hệ kế thừa phải không có chu trình; parent không xác định, thứ bậc không hợp lệ và định nghĩa rỗng sẽ báo lỗi ngay trong lúc khởi tạo.

Các định nghĩa được sao chép và các phép mở rộng kế thừa được tính toán trước. Mảng trả về không thể làm biến đổi chính sách. Các ứng dụng độc lập có thể tái sử dụng tên vai trò mà không cần cấu hình toàn cục hay trạng thái dùng chung.

| Thao tác | Quy ước |
| --- | --- |
| `rolePriority(role)` | Thứ bậc đã biết; `-1` nếu không xác định, null hoặc undefined |
| `effectiveLevel(roles)` | Thứ bậc cao nhất được công nhận; `-1` nếu không có vai trò nào hợp lệ |
| `canSeeRole(actorRoles, targetRole)` | Vai trò đích đã biết có thứ bậc bằng hoặc thấp hơn vai trò của chủ thể |
| `canModerateRole(actorRoles, targetRole)` | Vai trò đích đã biết có thứ bậc thấp hơn hẳn vai trò của chủ thể |
| `visibleRolesFor(actorRoles, candidates)` | Lọc danh sách ứng viên theo quyền hiển thị |
| `assignableRolesFor(actorRoles, candidates, currentRole?)` | Các ứng viên đã biết, có thể gán trong phạm vi thứ bậc; loại trừ vai trò hiện tại được truyền vào |
| `expandRoles(role)` / `expandRoleSet(roles)` | Mở rộng kế thừa ổn định và khử trùng lặp |
| `priorities` | Bảng tra cứu đóng băng, không có prototype dùng cho các adapter như sinh câu lệnh SQL |

Các vai trò không xác định không bao giờ trở thành đối tượng hiển thị, kiểm duyệt hoặc gán vai trò. Phép mở rộng vẫn giữ lại các claim không xác định cho những ứng dụng dùng vai trò độc lập; việc giữ lại một chuỗi không đồng nghĩa với việc xác lập thẩm quyền cho chuỗi đó. Hãy xác thực chủ thể trước khi gọi chính sách và kiểm tra tính hợp lệ của các quyền đã lưu dựa trên danh mục của bạn.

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

`PermissionDefinition<Scope>` bảo toàn bộ từ vựng phạm vi của ứng dụng. `domain`, `category`, `label`, `description` và `risk` phục vụ cho giao diện quản trị; chúng không làm thay đổi cơ chế so khớp. Hãy giới hạn danh mục trong phạm vi liên quan trước khi kiểm tra tính hợp lệ của một quyền cấp mới. `*` được trình kiểm tra chấp nhận, vì vậy hãy kiểm soát riêng xem ai được phép ủy quyền ký tự đại diện này.

## Chọn ngữ nghĩa so khớp một cách tường minh {#select-matching-semantics-explicitly}

| Quyền được cấp → yêu cầu | `explicit` | `hierarchical` (mặc định) |
| --- | --- | --- |
| `documents.read` → `documents.read` | true | true |
| `documents` → `documents.read` | false | true |
| `documents.*` → `documents.read` | true | true |
| `documents.*` → `documents` | false | false |
| `documents.*` → `documents.` | true, tương thích truyền tải | false |
| `document` → `documents.read` | false | false |
| `research` → `research:read` | false | false |
| `*` → bất kỳ khóa nào | true | true |

Dấu chấm định nghĩa phân cấp; dấu hai chấm là ký tự nguyên văn. Không có ngôn ngữ glob hay regex tổng quát nào ở đây. Chỉ có `*` đứng riêng lẻ và hậu tố `.*` mang ý nghĩa ký tự đại diện. Hãy ưu tiên sử dụng các khóa cụ thể, không rỗng và đã được kiểm tra hợp lệ trong danh mục của ứng dụng.

`permissionGrants` so sánh một quyền được cấp đơn lẻ. `hasPermission` duyệt qua một danh sách để kiểm tra một khóa yêu cầu. `createPermissionChecker` tạo bản chụp các quyền được cấp một lần, sử dụng phép tra cứu Set chính xác và dò theo các ranh giới dấu chấm của khóa yêu cầu. Nhờ vậy, các lần kiểm tra lặp lại không phải duyệt toàn bộ mọi quyền được cấp. Hãy khởi tạo lại checker sau khi thay đổi chủ thể hoặc các quyền được cấp; không giữ một checker toàn cục xuyên suốt nhiều request.

`hasAllPermissions` và `hasAnyPermission` biên dịch một lần cho mỗi lần gọi. Danh sách yêu cầu rỗng sẽ thỏa mãn điều kiện tất cả và không thỏa mãn điều kiện bất kỳ. `resolvePermissions` trả về các khóa hiệu lực được công nhận theo đúng thứ tự trong danh mục. `expandWildcards` là hàm hỗ trợ tương thích: nó mở rộng các ký tự đại diện nhưng giữ nguyên văn các quyền cụ thể, kể cả những quyền chưa đăng ký trong danh mục.

## Kết hợp xác thực và thực thi quyền {#compose-authentication-and-enforcement}

- Với session mờ, hãy tải tài khoản và các quyền được cấp từ session adapter của bạn, sau đó đánh giá chính sách thuần. Không cần đến JWT và Titan Auth.
- Với [preset shared-session](../titan/modules/shared-session.md), hãy truyền `roleExpander: rolePolicy.expandRoleSet`. Sử dụng cùng một định nghĩa trong cả quá trình cấp phát và xác minh token. Giữ chính sách về bên cấp phát, namespace của session và thu hồi token trong adapter xác thực.
- Với gate `@Auth` của Netron, phép so khớp quyền vẫn giữ chế độ **explicit**. Các hàm hỗ trợ hiện có của nó giờ ủy quyền cho phần lõi này mà không làm thay đổi giao ước truyền tải đó.
- Trong giao diện người dùng, hãy dùng cùng danh mục và bộ so khớp để quyết định hiển thị hành động nào. Mọi thao tác thay đổi dữ liệu vẫn bắt buộc phải có quyết định từ máy chủ đối chiếu với thẩm quyền hiện tại.

Trước khi gán một vai trò, hãy kiểm tra xem chủ thể có quyền kiểm duyệt vai trò hiện tại của đối tượng đích hay không, xác thực vai trò được yêu cầu đối chiếu với các lựa chọn cho phép, và thực thi các quy tắc tự chỉnh sửa cũng như quy tắc theo tenant. Riêng danh sách lựa chọn trong một dropdown không phải là cổng kiểm soát truy cập. Đối với lọc bằng SQL, hãy loại bỏ các thứ bậc đích không xác định trước khi so sánh cấp độ: chỉ dùng `-1 <= 3` sẽ làm lộ nhầm các vai trò không xác định. Khi tra cứu chính sách thất bại, hãy từ chối truy cập; một danh sách loại trừ rỗng tương đương với việc cấp quyền không giới hạn.

Danh tính dịch vụ tách biệt với thứ bậc vai trò của con người. Một claim có tên `service_role` tự nó không xác thực cho một máy hay bỏ qua chính sách tài nguyên. Chỉ một ranh giới xác thực đáng tin cậy mới có thể xác lập danh tính đó.

## Đánh giá các ràng buộc chính sách phiên {#evaluate-session-policy}

Sử dụng `@omnitron-dev/access/session-policy` để thực thi các ràng buộc độc lập với tầng truyền tải và lưu trữ trên một session đã được xác thực:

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

`evaluateSessionPolicy` áp dụng cơ chế fail-closed đối với khóa không xác định, thời lượng không hợp lệ, khung thời gian sai định dạng (tối đa 64 khung, tên múi giờ IANA hợp lệ), hoặc mốc thời gian `createdAt` nằm trong tương lai. Các khung thời gian qua đêm (`startHour > endHour`) kéo dài từ `startHour` của mỗi ngày được liệt kê cho đến `endHour` của ngày hôm sau theo múi giờ của khung đó. Truyền `null` sẽ cho phép session một cách tường minh mà không kèm ràng buộc bổ sung.

## Preset nền tảng tùy chọn và lộ trình di chuyển {#optional-platform-preset-and-migration}

Preset này export `PLATFORM_ROLES`, `PlatformRole`, `ROLE_PRIORITY`, `rolePriority`, `effectiveLevel`, `canSeeUserWithRole`, `canModerateUserWithRole`, `visibleRolesFor`, `assignableRolesFor`, `expandRoles` và `expandRoleSet`.

Các thứ bậc của nó gồm `user: 0`, `moderator: 1`, `security: 2`, `admin: 3`, `superadmin: 4`. Vai trò security chỉ kế thừa user; admin kết hợp cả quyền kiểm duyệt và bảo mật. Claim `boss` đã ngừng sử dụng được mở rộng thành `user` để tương thích nhưng không có thứ bậc độc lập hay khả năng được gán. Các claim không xác định đi qua phép mở rộng mà không trở thành vai trò nền tảng có thể gán.

Các đường dẫn import `titan-auth/access` hiện có vẫn tiếp tục được hỗ trợ. Các chính sách dùng chung mới giữa UI/server nên import trực tiếp `access/permissions` cùng với `access/roles` hoặc `access/platform`. Điểm siết chặt đáng chú ý là các vai trò đích không xác định đều bị từ chối. Các vai trò nền tảng hợp lệ và mẫu quyền hiện có vẫn giữ nguyên hành vi. Hãy chủ động giữ nguyên chế độ explicit của Netron và chế độ hierarchical của ứng dụng khi thực hiện di chuyển.

## Kiểm chứng và ngân sách build {#verification-and-build-budget}

Chạy `pnpm --filter @omnitron-dev/access test` và `pnpm --filter @omnitron-dev/access check:bundle` trong workspace mã nguồn. Lệnh kiểm tra bundle sẽ biên dịch ESM cho trình duyệt, từ chối các module runtime bên ngoài và các preset vai trò không mong muốn, đồng thời áp đặt ngân sách 8 KiB sau minify cho mỗi điểm đầu vào được kiểm tra. Với esbuild 0.28.2, fixture kiểm tra quyền có kích thước 328 byte sau minify / 242 byte gzip; fixture role-factory là 1.651 / 797 byte. Đây là các fixture độc lập, không phải kích thước bundle của toàn ứng dụng hay số đo độ trễ.

Bộ kiểm thử hồi quy bao quát các hệ thống phân cấp độc lập, chu trình, tên mang hình dạng prototype, vai trò không xác định, bản chụp bất biến và sự thống nhất toàn diện giữa cơ chế so khớp đã biên dịch và so khớp quyền đơn lẻ ở cả hai chế độ. Kiểm thử ở phía ứng dụng tiêu thụ cũng phải bao gồm quyền sở hữu tenant, thu hồi token/session và thực thi ở tầng cơ sở dữ liệu.
