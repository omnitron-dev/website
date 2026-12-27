---
sidebar_position: 1
id: "vi/auth/permissions"
slug: "/vi/docs/auth/permissions"
title: "Quyền hạn"
description: "Kiểm tra cách các mẫu quyền khớp trong lõi truy cập dùng chung và nơi ứng dụng phải thực thi kết quả."
locale: "vi"
canonicalId: "auth/permissions"
canonicalSha256: "371150379e38a1c6"
---

# Quyền hạn {#permissions}

Việc khớp quyền được triển khai trong [lõi truy cập dùng chung](./access-policy.md).
`@Auth({ permissions })` của Netron sử dụng cơ chế khớp **tường minh** (**explicit**). Các chính sách của ứng dụng
có thể chọn cơ chế khớp **phân cấp** (**hierarchical**), vốn là mặc định của `access/permissions`.
Các ví dụ trên trang này mô tả các cổng tầng truyền tải và danh mục ứng dụng;
các vai trò vận hành viên của supervisor vẫn là một chính sách riêng biệt.

## Ngữ pháp {#grammar}

```
<scope>.<resource>[.<action>][.<sub>]
```

| Thành phần  | Ví dụ                                     | Ghi chú                                            |
|-------------|-------------------------------------------|----------------------------------------------------|
| `scope`     | `admin`, `site`, `commerce`, `org`        | Miền cấp cao nhất                                  |
| `resource`  | `users`, `shops`, `employees`             | Thực thể bên trong `scope`                         |
| `action`    | `list`, `view`, `create`, `edit`, `delete`| Động từ thao tác trên tài nguyên                   |
| `sub`       | `own`, `assigned`                         | Chi tiết bổ sung tùy chọn (ví dụ: `posts.edit.own`) |

Các khóa ví dụ cho một registry do ứng dụng sở hữu:

```
admin.users.list
admin.users.ban
admin.users.permissions
admin.orgs.recovery
site.posts.edit.own
org.shops.create
org.employees.invite
```

## Ký tự đại diện {#wildcards}

Việc cấp một ký tự đại diện sẽ cho phép mọi khóa khớp với tiền tố đó.

| Quyền được cấp       | Cho phép                                                                   |
|----------------------|----------------------------------------------------------------------------|
| `*`                  | Mọi quyền trong mọi phạm vi (dành riêng cho vai trò chủ sở hữu)            |
| `admin.*`            | Mọi khóa bắt đầu bằng `admin.` (`admin.users.list`, `admin.users.ban`, …)  |
| `admin.users.*`      | `admin.users.list`, `admin.users.ban`, …                                   |

Phần đuôi `.*` là dạng ký tự đại diện tường minh (và duy nhất): mục được cấp
phải kết thúc bằng `.*` thì việc mở rộng tiền tố mới được áp dụng. Một
tiền tố trần không có dấu sao (`admin.users`) ở **chế độ tường minh** sẽ **chỉ** cho phép
đúng khóa `admin.users` — nó không ngầm định cấp các khóa
nằm bên dưới. Hãy ghi rõ `.*` khi bạn muốn nói "mọi thứ bên dưới
đây".

## Kết hợp {#composition}

Một phương thức liệt kê hai quyền trong `@Auth({permissions})`
sẽ yêu cầu *cả hai* theo mặc định:

```ts
@Auth({ permissions: ['admin.orders.view', 'admin.users.view'] })
```

Để có ngữ nghĩa *một trong hai* (*either-of*), hãy đăng ký `BuiltInPolicies.requireAnyPermission`
trên `PolicyEngine` và tham chiếu tới nó bằng tên được tạo ra. Trường
`policies` của `@Auth` nhận các **chuỗi tên** chính sách (hoặc một
biểu thức `{ all } / { any }` / `and|or|not` của chúng), tuyệt đối không
nhận các đối tượng chính sách nội tuyến:

```ts
// bootstrap
policyEngine.registerPolicy(
  BuiltInPolicies.requireAnyPermission(['admin.orders.view', 'admin.users.view']),
);

// service — the factory names itself `permission:any:admin.orders.view,admin.users.view`
@Auth({ policies: ['permission:any:admin.orders.view,admin.users.view'] })
```

Xem [Điều kiện ABAC](./abac-conditions.md) để biết cách kết hợp
phong phú hơn (and / or / not, khung giờ trong ngày, cổng MFA).

## Bộ khớp {#matcher}

`permissionMatches(granted, required)` trả về true khi:

1. `granted === '*'` (ký tự đại diện toàn phần)
2. `granted === required` (khớp chính xác)
3. `granted` kết thúc bằng `.*` và `required` bắt đầu bằng tiền tố đó
   (ví dụ: `admin.users.*` bao phủ `admin.users.ban`)

```ts
permissionMatches('admin.*', 'admin.users.ban')          // true
permissionMatches('admin.users.*', 'admin.users.ban')    // true
permissionMatches('admin.users', 'admin.users.ban')      // false (no trailing .*)
permissionMatches('admin.users.list', 'admin.users.ban') // false
permissionMatches('admin.*', 'site.posts.create')        // false
```

Bộ khớp nằm trong
[`@omnitron-dev/titan/netron/auth`](../titan/netron/authentication.md)
(`netron/auth/utils.ts`). `hasPermission(grantedPermissions, required)`
áp dụng nó trên một tập quyền được cấp (trả về true khi bất kỳ mục được cấp nào
bao phủ `required`). `@Auth({ permissions })` yêu cầu **tất cả** các
quyền được liệt kê, mỗi quyền được phân giải thông qua bộ khớp này.

## Phạm vi {#scopes}

Hai phạm vi được tích hợp sẵn; cả hai đều dùng chung bộ khớp, cấu trúc
registry và cơ chế ghi đè — chúng chỉ khác nhau ở nơi
lưu trữ quyền được cấp.

| Phạm vi     | Nơi lưu trữ                                         | Decorator                         |
|-------------|-----------------------------------------------------|-----------------------------------|
| `platform`  | `users.platformRole` + `users.customPermissions`    | `@RequirePlatformPermission(p)`   |
| `org`       | `employees.roleIds[]` + `employees.customPermissions` | `@RequireOrgPermission(p)`        |

Decorator phạm vi tổ chức chấp nhận một `OrgIdResolver` để một
quyền đơn lẻ áp dụng cho một tổ chức cụ thể được trích xuất từ
các đối số của lời gọi:

```ts
@RequireOrgPermission('org.shops.create')                          // default: args[0].organizationId
@RequireOrgPermission('org.shops.update', { argIndex: 0, field: 'orgId' })
@RequireOrgPermission('org.disputes.respond', (args) => args[0].dispute.organizationId)
```

## Kiểm tra hợp lệ {#validation}

Mọi khóa quyền được tham chiếu trong định nghĩa vai trò đều được
kiểm tra tính hợp lệ với registry tại thời điểm ghi:

```ts
isValidPermissionKey('admin.users.ban', PLATFORM_PERMISSIONS) // true
isValidPermissionKey('admin.users.*',   PLATFORM_PERMISSIONS) // true (wildcard, at least one key under it)
isValidPermissionKey('admin.users.lban', PLATFORM_PERMISSIONS) // false — typo refused
```

`createRole` / `updateRole` từ chối toàn bộ thao tác ghi nếu có bất kỳ
khóa không xác định nào — registry là nguồn chân lý duy nhất và lỗi chính tả
sẽ không bao giờ lọt xuống tầng lưu trữ bền vững.

## Xem thêm {#see-also}

- [Ghi đè theo từng người dùng](./overrides.md) — cấp quyền bổ sung cho một
  người dùng đơn lẻ mà không cần nâng vai trò của họ.
- [Điều kiện ABAC](./abac-conditions.md) — các cổng không dựa trên quyền
  (khung thời gian, MFA, IP).
- [Mô hình tư duy](./mental-model.md) — cách các lớp kết hợp với nhau.
