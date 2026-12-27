---
id: "vi/auth/access-policy"
slug: "/vi/docs/auth/access-policy"
title: "Chính sách truy cập dùng chung"
description: "Các vai trò và quyền hạn nhỏ gọn, có tính di động cao, được chia sẻ giữa các bên cấp phát, máy chủ và giao diện."
locale: "vi"
canonicalId: "auth/access-policy"
canonicalSha256: "0fe572dc00beb837"
---

# Chính sách truy cập dùng chung {#shared-access-policy}

`@omnitron-dev/access` là lõi chính sách đã được triển khai, không có dependency ngoài. Nó chạy được trên trình duyệt, máy chủ và worker. Bạn có thể sử dụng bộ từ vựng vai trò và danh mục quyền hạn riêng của mình, hoặc import preset nền tảng tùy chọn. Xác thực, lưu trữ bền vững, quyền sở hữu tài nguyên và hạ tầng vẫn là các lựa chọn tách biệt.

Hướng dẫn này bám sát workspace mã nguồn hiện tại. Đối với bản phát hành trên registry có bao gồm gói này, hãy cài đặt như bình thường:

```bash
pnpm add @omnitron-dev/access
```

Trước khi có bản phát hành đó, hãy build và đóng gói nó từ workspace của framework, sau đó thêm tệp lưu trữ thu được vào ứng dụng của bạn và commit tệp lockfile:

```bash
pnpm --filter @omnitron-dev/access build
pnpm --filter @omnitron-dev/access pack --pack-destination /tmp/access-package
# In the consuming application:
mkdir -p vendor
cp /tmp/access-package/omnitron-dev-access-0.3.1.tgz vendor/
pnpm add ./vendor/omnitron-dev-access-0.3.1.tgz
```

Để đảm bảo khả năng tái lập khi checkout, hãy sao chép tệp lưu trữ vào thư mục `vendor/` của ứng dụng và sử dụng dependency tương đối `file:vendor/...tgz`. Workspace của framework và phiên bản registry đã cài đặt có thể khác nhau; hãy kiểm tra `exports` của gói đã cài đặt trước khi áp dụng một entry point mới.

## Chọn chính xác những gì bạn cần {#choose-exactly-what-you-need}

| Entry point | Bao gồm |
| --- | --- |
| `@omnitron-dev/access` | Factory vai trò và các thành phần nguyên thủy về quyền hạn |
| `@omnitron-dev/access/roles` | `createRoleHierarchy`, `RoleDefinition`, `RoleHierarchy` |
| `@omnitron-dev/access/permissions` | Khớp quyền, kiểm tra đã biên dịch, các hàm hỗ trợ danh mục và kiểu dữ liệu |
| `@omnitron-dev/access/platform` | Preset tùy chọn từ `user` → `superadmin` |
| `@omnitron-dev/titan-auth/access` | Facade tương thích cho lõi và preset nền tảng |

Gói này phân phối mã ESM và các tệp khai báo kiểu với `sideEffects: false`. Nó không import bất kỳ module tích hợp nào của Node, thư viện JWT, Titan container, React hay network client nào. Cả các import thu hẹp lẫn named import từ gói gốc đều hỗ trợ tree shaking. Việc import các hàm hỗ trợ quyền hạn sẽ không khởi tạo hệ phân cấp của nền tảng.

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

Thứ bậc (rank) và tính kế thừa trả lời những câu hỏi khác nhau. `level` sắp xếp thứ tự về khả năng hiển thị, kiểm duyệt và gán vai trò. `inherits` bổ sung năng lực một cách tường minh. Một người đánh giá (reviewer) có thứ bậc cao hơn tác giả (author) nhưng không kế thừa quyền tác giả. Các vai trò nghiên cứu và khách hàng có cùng thứ bậc vẫn có thể giữ tính độc lập. Cây kế thừa phải không có chu trình; các vai trò cha không xác định, thứ bậc không hợp lệ và định nghĩa rỗng sẽ gây lỗi ngay trong quá trình khởi tạo.

Các định nghĩa được sao chép và các phép mở rộng được tính toán trước. Các mảng trả về không thể làm biến đổi chính sách. Các ứng dụng độc lập có thể tái sử dụng tên vai trò mà không cần cấu hình toàn cục hay trạng thái dùng chung.

| Thao tác | Quy ước |
| --- | --- |
| `rolePriority(role)` | Thứ bậc đã biết; trả về `-1` nếu không xác định, null hoặc undefined |
| `effectiveLevel(roles)` | Thứ bậc được nhận diện cao nhất; trả về `-1` khi không có vai trò nào |
| `canSeeRole(actorRoles, targetRole)` | Vai trò đích đã biết có thứ bậc bằng hoặc thấp hơn thứ bậc của chủ thể |
| `canModerateRole(actorRoles, targetRole)` | Vai trò đích đã biết có thứ bậc thấp hơn hẳn thứ bậc của chủ thể |
| `visibleRolesFor(actorRoles, candidates)` | Lọc các ứng viên dựa trên khả năng hiển thị |
| `assignableRolesFor(actorRoles, candidates, currentRole?)` | Các ứng viên đã biết, có thể gán trong phạm vi thứ bậc; loại trừ vai trò hiện tại được cung cấp |
| `expandRoles(role)` / `expandRoleSet(roles)` | Mở rộng kế thừa ổn định và đã loại bỏ trùng lặp |
| `priorities` | Bảng tra cứu bị đóng băng (frozen), không có prototype dành cho các adapter như sinh câu lệnh SQL |

Các vai trò không xác định không bao giờ trở thành đối tượng của khả năng hiển thị, kiểm duyệt hoặc gán vai trò. Phép mở rộng giữ nguyên các claim không xác định cho những ứng dụng có các vai trò độc lập; việc giữ lại một chuỗi không đồng nghĩa với việc xác lập thẩm quyền cho nó. Hãy xác thực chủ thể (principal) trước khi gọi chính sách và kiểm tra tính hợp lệ của các quyền đã lưu trữ dựa trên danh mục của bạn.

## Chia sẻ danh mục quyền hạn {#share-a-permission-catalog}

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

`PermissionDefinition<Scope>` bảo toàn bộ từ vựng phạm vi (scope) của một ứng dụng. `domain`, `category`, `label`, `description` và `risk` hỗ trợ cho các giao diện quản trị; chúng không làm thay đổi cơ chế khớp quyền. Hãy giới hạn danh mục về phạm vi phù hợp trước khi kiểm tra tính hợp lệ của một quyền cấp mới. Validator chấp nhận `*`, vì vậy hãy thực thi riêng việc ai được phép ủy quyền ký tự này.

## Chọn ngữ nghĩa khớp quyền một cách tường minh {#select-matching-semantics-explicitly}

| Quyền được cấp → quyền yêu cầu | `explicit` | `hierarchical` (mặc định) |
| --- | --- | --- |
| `documents.read` → `documents.read` | true | true |
| `documents` → `documents.read` | false | true |
| `documents.*` → `documents.read` | true | true |
| `documents.*` → `documents` | false | false |
| `documents.*` → `documents.` | true, tương thích tầng truyền tải | false |
| `document` → `documents.read` | false | false |
| `research` → `research:read` | false | false |
| `*` → mọi khóa bất kỳ | true | true |

Dấu chấm định nghĩa cấu trúc phân cấp; dấu hai chấm là ký tự thuần túy. Không có ngôn ngữ glob hay regex tổng quát nào. Chỉ có `*` toàn phần và hậu tố `.*` mang ý nghĩa ký tự đại diện (wildcard). Nên ưu tiên các khóa cụ thể, không rỗng và đã được kiểm tra hợp lệ trong danh mục của ứng dụng.

`permissionGrants` so sánh một quyền được cấp. `hasPermission` quét qua một danh sách để tìm một khóa yêu cầu. `createPermissionChecker` chụp nhanh (snapshot) các quyền được cấp một lần, sử dụng tra cứu Set chính xác và dò theo các ranh giới dấu chấm của khóa yêu cầu. Do đó, các lần kiểm tra lặp lại không phải quét toàn bộ danh sách quyền được cấp. Hãy khởi tạo lại checker sau khi thay đổi chủ thể hoặc các quyền được cấp; không giữ một checker toàn cục xuyên suốt các request.

`hasAllPermissions` và `hasAnyPermission` biên dịch một lần cho mỗi lần gọi. Danh sách yêu cầu rỗng sẽ thỏa mãn điều kiện tất cả (`all-of`) và thất bại ở điều kiện bất kỳ (`any-of`). `resolvePermissions` trả về các khóa hiệu lực được nhận diện theo thứ tự danh mục. `expandWildcards` là một hàm hỗ trợ tương thích: nó mở rộng các ký tự đại diện nhưng giữ nguyên từng chữ các quyền cụ thể được cấp, kể cả những quyền chưa đăng ký.

## Kết hợp xác thực và thực thi {#compose-authentication-and-enforcement}

- Với opaque session, hãy tải tài khoản và các quyền được cấp từ session adapter của bạn, sau đó đánh giá chính sách thuần túy. Không cần đến JWT và Titan Auth.
- Với [preset shared-session](../titan/modules/shared-session.md), hãy truyền `roleExpander: rolePolicy.expandRoleSet`. Sử dụng cùng một định nghĩa trong quá trình cấp phát và xác minh token. Giữ thông tin bên cấp phát (issuer), namespace phiên và chính sách thu hồi trong authentication adapter.
- Với cổng `@Auth` của Netron, việc khớp quyền vẫn giữ ở chế độ **tường minh (explicit)**. Các hàm hỗ trợ hiện có của nó nay ủy thác cho lõi này mà không làm thay đổi quy ước truyền tải đó.
- Trong giao diện người dùng (UI), hãy sử dụng cùng một danh mục và bộ khớp quyền để quyết định những hành động nào được hiển thị. Mọi thao tác thay đổi dữ liệu vẫn bắt buộc phải có quyết định từ máy chủ đối chiếu với thẩm quyền hiện tại.

Trước khi gán một vai trò, hãy kiểm tra xem chủ thể có được phép kiểm duyệt vai trò hiện tại của đối tượng đích hay không, xác thực vai trò được yêu cầu dựa trên các lựa chọn cho phép, đồng thời thực thi các quy tắc tự chỉnh sửa và quy tắc theo tenant. Chỉ riêng danh sách lựa chọn trong một dropdown không phải là cổng kiểm soát truy cập. Đối với việc lọc bằng SQL, hãy loại bỏ các thứ bậc đích không xác định trước khi so sánh cấp độ: chỉ riêng phép so sánh `-1 <= 3` sẽ vô tình làm lộ các vai trò không xác định. Khi tra cứu chính sách thất bại, hãy từ chối truy cập; một danh sách loại trừ rỗng đồng nghĩa với việc cấp quyền không giới hạn.

Danh tính dịch vụ (service identity) tách biệt với thứ bậc vai trò của con người. Một claim có tên `service_role` tự thân nó không xác thực cho một máy chủ hay vượt qua được chính sách tài nguyên. Chỉ một ranh giới xác thực đáng tin cậy mới có thể thiết lập danh tính đó.

## Bộ cấu hình nền tảng tùy chọn và quá trình chuyển đổi {#optional-platform-preset-and-migration}

Preset này export `PLATFORM_ROLES`, `PlatformRole`, `ROLE_PRIORITY`, `rolePriority`, `effectiveLevel`, `canSeeUserWithRole`, `canModerateUserWithRole`, `visibleRolesFor`, `assignableRolesFor`, `expandRoles` và `expandRoleSet`.

Thứ bậc của nó gồm `user: 0`, `moderator: 1`, `security: 2`, `admin: 3`, `superadmin: 4`. Security chỉ kế thừa user; admin kết hợp cả moderation và security. Claim `boss` đã ngừng sử dụng được mở rộng thành `user` để tương thích nhưng không có thứ bậc độc lập hay khả năng được gán. Các claim không xác định đi qua phép mở rộng mà không trở thành vai trò nền tảng có thể gán.

Các lệnh import `titan-auth/access` hiện có vẫn tiếp tục được hỗ trợ. Chính sách dùng chung mới giữa UI và máy chủ nên import trực tiếp `access/permissions` và `access/roles` hoặc `access/platform`. Điểm siết chặt đáng chú ý là các vai trò đích không xác định sẽ bị từ chối. Các vai trò nền tảng hợp lệ hiện có và các mẫu quyền hạn vẫn giữ nguyên hành vi. Hãy chủ đích duy trì chế độ tường minh của Netron và chế độ phân cấp của ứng dụng khi thực hiện chuyển đổi.

## Kiểm chứng và ngân sách bản dựng {#verification-and-build-budget}

Chạy `pnpm --filter @omnitron-dev/access test` và `pnpm --filter @omnitron-dev/access check:bundle` trong workspace mã nguồn. Bước kiểm tra bundle sẽ biên dịch ESM cho trình duyệt, từ chối các module runtime bên ngoài và các preset vai trò không mong muốn, đồng thời áp đặt ngân sách tối đa 8 KiB sau khi minify cho mỗi entry được kiểm thử. Với esbuild 0.28.2, fixture của permission-checker có kích thước 328 byte sau minify / 242 byte gzip; fixture của role-factory là 1.651 / 797 byte. Đây là các fixture độc lập, không phải kích thước bundle của toàn bộ ứng dụng hay số đo độ trễ.

Bộ kiểm thử hồi quy bao phủ các hệ phân cấp độc lập, chu trình, tên có dạng prototype, vai trò không xác định, snapshot bất biến và sự đồng nhất toàn diện giữa cơ chế khớp quyền đã biên dịch và khớp đơn lẻ ở cả hai chế độ. Các bài kiểm thử ở phía ứng dụng sử dụng cũng phải bao phủ quyền sở hữu theo tenant, thu hồi token/session và thực thi ở tầng cơ sở dữ liệu.
