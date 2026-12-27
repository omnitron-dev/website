---
sidebar_position: 50
id: "vi/titan/migrations/auth-1-to-2"
slug: "/vi/docs/titan/migrations/auth-1-to-2"
title: "Di chuyển Auth v1 → v2"
description: "Đề xuất thiết kế để chuyển đổi ứng dụng sang mô hình phân quyền dự kiến."
locale: "vi"
canonicalId: "titan/migrations/auth-1-to-2"
canonicalSha256: "92fe5050cc5cb8e8"
---

# Di chuyển: Auth v1 → v2 {#migration-auth-v1-v2}

:::caution{title="RFC Thiết kế"}
Kế hoạch di chuyển này đi kèm với stack xác thực & phân quyền dự kiến được tài liệu hóa tại [Xác thực & Phân quyền](../../auth/index.md). Engine phân quyền hợp nhất, claim `pv`, và cầu nối RLS là các kiến trúc mục tiêu — chưa phải là những thay đổi đã được triển khai thực tế trong bản dựng Omnitron hiện tại. Hãy coi các bước dưới đây như bản hợp đồng nâng cấp để bàn giao cho đội ngũ nền tảng khi áp dụng stack đó.
:::

Bề mặt Auth được bổ sung thêm engine phân quyền hợp nhất, các decorator façade, cơ chế ghi đè theo từng người dùng, lan truyền `permVer` trực tiếp, và phân tầng RLS chặt chẽ hơn. Cấu trúc JWT ở tầng truyền tải có thêm một claim mới (`pv`); mọi thứ còn lại đều tương thích ngược hoặc có thể chuyển đổi tự động bằng codemod.

Trang này liệt kê các thay đổi tại điểm gọi (call-site) đối với một ứng dụng hiện có khi nâng cấp từ bề mặt trước khi hợp nhất.

## Tóm tắt {#tldr}

| Trước                                                                          | Sau                                                                                                                                   |
|--------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------|
| `@Public({auth:{roles:['admin','superadmin'], permissions:['admin.users.ban']}})` | `@RequirePlatformPermission('admin.users.ban', { roles: ['admin','superadmin'] })`                                                    |
| `@Public({auth:{permissions:['admin.users.list']}})`                           | `@RequirePlatformPermission('admin.users.list')`                                                                                      |
| Phương thức service `this.requirePermission(actor, orgId, 'shops.create')`    | (dần dần chuyển sang) `@RequireOrgPermission('org.shops.create')` trên RPC; giữ lớp bảo vệ ở tầng service làm phòng vệ theo chiều sâu |
| Frontend `user.platformRole === 'admin'`                                       | `usePermission('admin.x.y')` / `<PermissionGuard permission="admin.x.y">`                                                             |
| Frontend `<RoleGuard roles={['admin','superadmin']}>`                          | `<PermissionGuard anyOf={['admin.users.list', 'admin.audit.view', …]}>`                                                               |
| Khai báo inline `ADMIN_ROLES = ['admin','superadmin']` ở ba tệp                | `import { ADMIN_ROLES, isAdminRole } from 'src/auth/admin-roles'`                                                                     |

## Chuỗi quyền {#permission-strings}

Các khóa quyền không thay đổi. Tập quyền được MỞ RỘNG (thêm các mục mới:
`admin.users.permissions`, `admin.orgs.*`,
`admin.security.impersonate`, toàn bộ danh mục `org.*`); các khóa
cũ vẫn hoạt động. Bộ so khớp hiện đã nhất quán trên mọi phạm vi —
ký tự đại diện (`admin.*`) và cấp quyền theo tiền tố phân cấp
(`admin.users` cấp quyền cho `admin.users.ban`) hoạt động giống hệt
nhau trên cả cấp nền tảng và tổ chức.

## Các decorator façade {#decorator-façades}

Các decorator `@RequirePlatformPermission` và `@RequireOrgPermission`
được biên dịch thành:

| Decorator                                       | Cấu trúc bên dưới                                            |
|-------------------------------------------------|--------------------------------------------------------------|
| `@RequirePlatformPermission(p)`                 | `@Public({auth:{permissions:[p]}})`                          |
| `@RequirePlatformPermission(p, { roles })`      | `@Public({auth:{permissions:[p], roles}})`                   |
| `@RequireOrgPermission(p)`                      | `@Public({auth:{policies:[org-permission:p:default]}})`      |
| `@RequireOrgPermission(p, { argIndex, field })` | `@Public({auth:{policies:[org-permission:p:argIdx.field]}})` |
| `@RequireAnyOrgPermission([a, b])`              | `@Public({auth:{policies:[org-permission:any:a,b:default]}})` |
| `@RequirePlatformOrOrgPermission(plat, org)`    | Kết hợp OR (platform \|\| org)                               |

Quá trình di chuyển mang tính cơ học. Codemod dựng sẵn (trong
`scripts/migrate-auth-decorators.mjs`) xử lý được cả hai dạng —
hoặc chỉ cần grep theo `@Public({ auth: { ` và viết lại thủ công;
biến thể cấp nền tảng (platform) là phổ biến nhất.

## JWT claim `permVer` {#permver-jwt-claim}

Access token có thêm một claim:

```ts
{
  sub: '<userId>',
  roles: [...],
  permissions: [...],
  pv: 7,                  // ← NEW. Snapshot of user's permission-version counter at mint time.
  // ... existing claims
}
```

Các bộ xác thực **không** kiểm tra `pv` vẫn tiếp tục hoạt động;
trường này sẽ bị bỏ qua. Các bộ xác thực sử dụng
`createRlsInvocationWrapper` từ `@yourorg/auth-utils` sẽ tự động có
cơ chế cưỡng chế `pv` ngay khi truyền vào một `permVerRedis` client.

Trình xử lý phía client nên coi
`PERMISSION_VERSION_STALE` (401) tương tự như `TOKEN_EXPIRED` —
kích hoạt luồng làm mới token và thử gọi lại. Cách triển khai chuẩn
chỉ cần thêm ba dòng vào logic refresh-on-401 hiện có trong
Netron RPC wrapper của bạn.

## Ghi đè quyền theo từng người dùng {#per-user-permission-overrides}

Đây là bề mặt mới; các ứng dụng hiện có không cần thực hiện di
chuyển — việc áp dụng cơ chế ghi đè hoàn toàn chỉ là bổ sung thêm.
Các thành phần liên quan:

- CSDL: `users.customPermissions: jsonb` (migration 045).
- Service: `UserPermissionService.{grant, revoke, replaceAll, list}`.
- RPC: `adminListUserPermissions` / `adminGrantUserPermission`
  / `adminRevokeUserPermission` / `adminSetUserPermissions`
  trên `UsersService`, được kiểm soát bởi `admin.users.permissions`.
- Cấu trúc tương tự ở phạm vi tổ chức trên `employees.customPermissions`
  thông qua `EmployeePermissionService`.

Xem [Ghi đè theo từng người dùng](../../auth/overrides.md) để biết
chi tiết về luồng thực thi.

## Tách plugin RLS {#rls-plugin-split}

Plugin đơn lẻ trước khi sửa lỗi `rlsPlugin({ allowUnfilteredQueries: true,
requireContext: false })` được thay thế bằng hai thực thể plugin:

```ts
const strict = rlsPlugin({ schema, bypassRoles: ['superadmin'], requireContext: true,  allowUnfilteredQueries: false });
const permissive = rlsPlugin({ schema, bypassRoles: ['superadmin'], requireContext: false, allowUnfilteredQueries: true });

for (const t of STRICT_RLS_TABLES) registerTablePlugins(t, [...existing, strict]);
for (const t of PERMISSIVE_RLS_TABLES) registerTablePlugins(t, [...existing, permissive]);
```

Nếu ứng dụng của bạn có các background worker hoặc script truy cập
vào các bảng STRICT (`audit_logs`, `platform_roles`, `users`,
`user_sessions`, `organization_roles`) mà không có ngữ cảnh đã xác
thực, chúng BẮT BUỘC phải đi vào ngữ cảnh vai trò `'system'` — cơ
chế bỏ qua âm thầm trước đây khi thiếu ngữ cảnh đã bị loại bỏ.

Xem [Cầu nối RLS](../../auth/rls-bridge.md) để biết hợp đồng cầu nối
và lối thoát `'system'`.

## Frontend {#frontend}

Các cổng kiểm soát hiển thị được tách thành hai primitive:

```tsx
// Capability-based (preferred for new surfaces)
<PermissionGuard permission="admin.users.ban">…</PermissionGuard>

// Any-of (for routes accessible to multiple roles via different perms)
<PermissionGuard anyOf={['admin.users.list', 'admin.audit.view']}>…</PermissionGuard>

// Role-set (kept for the rare legitimate role-set semantics)
<RoleGuard roles={['admin', 'superadmin']}>…</RoleGuard>
```

Cổng kiểm soát phân khu `/admin` là phần di chuyển có tác động lớn
nhất — trước đây sử dụng tập vai trò mã hóa cứng `['admin','superadmin']`
khiến `moderator` và `security` bị chặn; giờ đây `PermissionGuard`
với tập quyền quản trị chung theo điều kiện any-of sẽ mở phân khu
này cho mọi cấp bậc nắm giữ ít nhất một khả năng quản trị.

## DTO — loại bỏ các trường actor {#dtos--removed-actor-fields}

Mọi RPC DTO `admin*` đều đã bị loại bỏ trường `adminId: string`.
Tương tự đối với `viewerId` trên `getProfile` / `getProfileByUsername` /
`getFollowers` / `getFollowing`. Máy chủ suy ra actor từ JWT đã xác
thực thông qua `actorId()` — client không còn cách nào để tự nhận là
đang hành động với tư cách một quản trị viên khác.

Nếu client của bạn có gửi các trường này, các DTO mới sẽ từ chối
chúng ngay tại ranh giới zod; chỉ cần xóa trường đó khỏi lời gọi.

## Kiểm tra nhanh sau nâng cấp {#quick-sanity-check}

Sau khi nâng cấp, mọi backend cần:

1. Khởi động qua omnitron mà không có lỗi.
2. Trả về `HTTP 200` tại `/health`.
3. Ghi một mục log ở lần gọi xác thực ĐẦU TIÊN: hoặc không ghi gì
   (luồng chuẩn) HOẶC ghi `auth.session.fail_open` nếu không thể kết
   nối tới Redis (thẻ telemetry MED-2).

Lỗi `PERMISSION_VERSION_STALE` (401) ngay tại thời điểm một vai trò
thay đổi là hành vi chuẩn mới — luồng refresh-token phía client sẽ
xử lý việc này một cách minh bạch.
