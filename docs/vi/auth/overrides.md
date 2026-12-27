---
sidebar_position: 2
id: "vi/auth/overrides"
slug: "/vi/docs/auth/overrides"
title: "Ghi đè theo từng người dùng"
description: "Đề xuất thiết kế cho việc cấp hoặc từ chối một quyền riêng lẻ bên cạnh các quyền mặc định của vai trò."
locale: "vi"
canonicalId: "auth/overrides"
canonicalSha256: "ec1dfd6e8b4ff9d0"
---

# Ghi đè theo từng người dùng {#per-user-overrides}

:::caution{title="RFC thiết kế"}
Cơ chế ghi đè quyền theo từng người dùng bên trên các quyền mặc định của vai trò là một phần của ngăn xếp phân quyền theo kế hoạch. Omnitron hiện tại chỉ lưu trữ `(user, role)`; bảng ghi đè và các quy tắc hợp nhất bên dưới là thiết kế mục tiêu.
:::

**Tập quyền hiệu lực** của một người dùng là phép hợp của:

1. Các quyền mặc định của mọi vai trò mà họ nắm giữ, VÀ
2. Bất kỳ **quyền tùy chỉnh** nào được cấp trực tiếp cho họ.

Lớp ghi đè mang tính cộng thêm nghiêm ngặt — ghi đè chỉ có thể
THÊM (ADD); để gỡ bỏ một quyền có nguồn gốc từ vai trò, hãy thay
đổi vai trò của người dùng thay vì phủ định từng mục riêng lẻ. Điều
này giữ cho luồng "phân giải" chỉ là một phép hợp tập hợp duy nhất
mà không có ngữ nghĩa phép trừ gây bất ngờ.

## Tại sao cần cơ chế ghi đè {#why-overrides-exist}

Nếu không có cơ chế ghi đè, cách duy nhất để cấp thêm một khả
năng đơn lẻ cho một điều phối viên — chẳng hạn `admin.security.alerts`
— là nâng cấp họ lên tầng `security`, vốn mang theo toàn bộ nhóm
`admin.security.*`. Ghi đè diễn đạt ý định hẹp hơn đó mà không gây
ra tác dụng phụ.

## Hai phạm vi, cấu trúc giống hệt nhau {#two-scopes-identical-shape}

| Phạm vi  | Cột lưu trữ                                 | Service                                  |
|----------|---------------------------------------------|------------------------------------------|
| Nền tảng | `users.customPermissions: string[]`         | `UserPermissionService`                  |
| Tổ chức  | `employees.customPermissions: string[]`     | `EmployeePermissionService`              |

Mỗi service cung cấp cùng ba thao tác:

```ts
service.grant(targetId, permission, actorId)
service.revoke(targetId, permission, actorId)
service.replaceAll(targetId, permissions, actorId)
```

Mỗi thao tác thay đổi thực hiện đồng thời ba việc một cách nguyên tử:

1. **Xác thực** khóa quyền đối chiếu với registry chuẩn
   (`isValidPlatformPermission` / `isValidOrgPermission`). Mọi lỗi
   chính tả đều bị từ chối.
2. **Ghi một dòng nhật ký kiểm toán** (`actorType: 'admin'`,
   `targetType: 'user'|'employee'`, `details: { permission }`).
3. **Tăng phiên bản quyền của đối tượng mục tiêu** để mọi access
   token đang hoạt động mà họ nắm giữ trở nên cũ (stale) ở yêu cầu
   tiếp theo và luồng làm mới sẽ cấp lại token với tập quyền đã
   cập nhật.

## Phân giải quyền {#resolution}

`auth.service.signin` / `refresh` đọc cả tập quyền từ vai trò
lẫn các phần ghi đè và đưa phép hợp của chúng vào trong JWT:

```ts
const rolePerms = await rbacService.resolvePermissions(user.platformRole);
const overrides = parseUserOverrides(user.customPermissions);
const effective = rbacService.resolveEffectivePermissions(
  user.platformRole,
  overrides,
  rolePerms,
);
const accessToken = await createAccessToken(user.id, user.platformRole, effective, …);
```

Cấu trúc tương tự cũng áp dụng trong phạm vi tổ chức thông qua
`DynamicPolicyService.loadPermissions`.

## Lan truyền trực tiếp {#live-propagation}

Thao tác cấp hoặc thu hồi quyền sẽ gọi `AuthService.bumpPermissionVersion(userId)`
để tăng bộ đếm `omni:perm-v:{userId}` trong Redis. Trên mỗi lời
gọi đã xác thực, lớp bọc thực thi ([Cầu nối RLS → thực thi permVer](./rls-bridge.md))
so sánh claim `pv` của JWT với bộ đếm hiện hành:

- Bằng nhau → yêu cầu được tiếp tục xử lý.
- Bản chụp token cũ hơn → `PERMISSION_VERSION_STALE` (401).
  Luồng refresh-token ở phía client sẽ cấp một JWT mới với tập
  quyền cập nhật; yêu cầu ban đầu tự động thử lại. Không cần đăng
  nhập lại.

Khoảng thời gian lan truyền bị giới hạn trong một vòng khứ hồi RPC.

## Bề mặt Admin RPC {#admin-rpc-surface}

Các endpoint phía nền tảng nằm trên `UsersService` và được bảo vệ
bởi quyền `admin.users.permissions` (được khai báo là `critical`
trong registry — một vai trò `admin` thông thường KHÔNG tự động
nhận quyền này theo mặc định, người vận hành phải cấp tường minh):

```
adminListUserPermissions({ userId }): { permissions: string[] }
adminGrantUserPermission({ userId, permission })
adminRevokeUserPermission({ userId, permission })
adminSetUserPermissions({ userId, permissions: string[] })
```

Các endpoint phía tổ chức nằm trên `Organizations` và sử dụng cùng
quyền `org.roles.assign` mà thao tác gán vai trò sử dụng (ghi đè
theo từng nhân viên thuộc cùng phạm vi thẩm quyền với việc gán vai
trò trong một tổ chức):

```
grantEmployeePermission({ employeeId, permission })
revokeEmployeePermission({ employeeId, permission })
setEmployeePermissions({ employeeId, permissions: string[] })
```

## Xem thêm {#see-also}

- [Quyền hạn](./permissions.md) — registry, cú pháp, bộ khớp.
- [Cầu nối RLS](./rls-bridge.md) — bộ đếm permVer + lớp bọc thực
  thi.
- [Dấu vết kiểm toán](./audit-trail.md) — những gì mỗi thao tác
  thay đổi ghi lại.
