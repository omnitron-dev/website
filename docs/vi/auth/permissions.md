---
sidebar_position: 1
id: "vi/auth/permissions"
slug: "/vi/docs/auth/permissions"
title: "Quyền hạn"
description: "Tìm hiểu cách các mẫu quyền hạn khớp trong nhân truy cập dùng chung và nơi ứng dụng cần thực thi kết quả."
locale: "vi"
canonicalId: "auth/permissions"
canonicalSha256: "1daaac829243e36b"
---

# Quyền hạn {#permissions}

Việc khớp quyền hạn được triển khai trong [nhân truy cập dùng chung](./access-policy.md).
`@Auth({ permissions })` của Netron sử dụng cơ chế khớp **tường minh**. Các chính sách ứng dụng
có thể chọn cơ chế khớp **phân cấp**, vốn là mặc định của `access/permissions`.
Các ví dụ trên trang này mô tả cổng tầng truyền tải và danh mục ứng dụng;
các vai trò vận hành viên của supervisor vẫn là một chính sách riêng biệt.

## Ngữ pháp {#grammar}

```
<scope>.<resource>[.<action>][.<sub>]
```

| Thành phần  | Ví dụ                                     | Ghi chú                                        |
|-------------|-------------------------------------------|------------------------------------------------|
| `scope`     | `admin`, `site`, `commerce`, `org`        | Miền cấp cao nhất                              |
| `resource`  | `users`, `shops`, `employees`             | Thực thể bên trong phạm vi                     |
| `action`    | `list`, `view`, `create`, `edit`, `delete`| Động từ thao tác trên tài nguyên               |
| `sub`       | `own`, `assigned`                         | Tinh chỉnh tùy chọn (ví dụ: `posts.edit.own`)  |

Các khóa ví dụ cho một sổ đăng ký thuộc sở hữu của ứng dụng:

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

Việc cấp một ký tự đại diện sẽ ủy quyền cho mọi khóa khớp với tiền tố.

| Quyền được cấp       | Ủy quyền cho                                                        |
|----------------------|---------------------------------------------------------------------|
| `*`                  | Mọi quyền hạn trong mọi phạm vi (dành riêng cho vai trò chủ sở hữu) |
| `admin.*`            | Mọi khóa bắt đầu bằng `admin.` (`admin.users.list`, `admin.users.ban`, …) |
| `admin.users.*`      | `admin.users.list`, `admin.users.ban`, …                             |

Hậu tố `.*` ở cuối là dạng ký tự đại diện tường minh (và duy nhất): mục
được cấp quyền phải kết thúc bằng `.*` để áp dụng mở rộng tiền tố. Một
tiền tố trần không có dấu sao (`admin.users`) trong **chế độ tường minh** **chỉ** ủy quyền
cho chính xác khóa `admin.users` — nó không ngầm định cấp các
khóa bên dưới nó. Hãy viết rõ `.*` khi bạn muốn chỉ "mọi thứ bên dưới
đây".

## Kết hợp {#composition}

Theo mặc định, một phương thức liệt kê hai quyền hạn trong `@Auth({permissions})`
sẽ yêu cầu *cả hai*:

```ts
@Auth({ permissions: ['admin.orders.view', 'admin.users.view'] })
```

Đối với ngữ nghĩa *một trong hai*, hãy đăng ký `BuiltInPolicies.requireAnyPermission`
trên `PolicyEngine` và tham chiếu nó bằng tên được tạo ra. Trường
`policies` của `@Auth` nhận các **chuỗi tên** chính sách (hoặc một
biểu thức `{ all } / { any }` / `and|or|not` của chúng), tuyệt đối không
nhận đối tượng chính sách nội tuyến:

```ts
// bootstrap
policyEngine.registerPolicy(
  BuiltInPolicies.requireAnyPermission(['admin.orders.view', 'admin.users.view']),
);

// service — the factory names itself `permission:any:admin.orders.view,admin.users.view`
@Auth({ policies: ['permission:any:admin.orders.view,admin.users.view'] })
```

Xem [Điều kiện ABAC](./abac-conditions.md) để biết các cách
kết hợp phong phú hơn (and / or / not, khung giờ trong ngày, cổng MFA).

## Bộ khớp {#matcher}

`permissionMatches(granted, required)` trả về true khi:

1. `granted === '*'` (ký tự đại diện toàn phần)
2. `granted === required` (khớp chính xác)
3. `granted` kết thúc bằng `.*` và `required` bắt đầu bằng tiền tố đó
   (ví dụ: `admin.users.*` bao gồm `admin.users.ban`)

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
áp dụng bộ khớp này trên một tập quyền đã cấp (trả về true khi bất kỳ mục đã cấp nào
bao phủ `required`). `@Auth({ permissions })` yêu cầu **tất cả** các
quyền hạn được liệt kê, mỗi quyền đều được phân giải thông qua bộ khớp này.

## Phạm vi {#scopes}

:::caution{title="Mẫu thiết kế thuộc sở hữu của ứng dụng"}
`@omnitron-dev/access` và `@omnitron-dev/titan` cung cấp bộ khớp quyền hạn
(`permissionMatches`, `hasPermission`, `isValidPermissionKey`) và cổng
`@Auth({ permissions, policies })` của Netron. Các decorator theo phạm vi cụ thể
(`@RequirePlatformPermission`, `@RequireOrgPermission`), bảng vai trò và
các hằng số danh mục (`PLATFORM_PERMISSIONS`) là **các mẫu thiết kế ở tầng ứng dụng**
mà bạn tự định nghĩa dựa trên những thành phần cơ bản đó — chúng không phải là các export được đóng gói sẵn.
:::

Một bố cục đa đối tượng thuê phổ biến định nghĩa hai phạm vi ứng dụng dùng chung
một bộ khớp, cấu trúc sổ đăng ký và cơ chế ghi đè, chỉ khác nhau ở nơi
lưu trữ từng quyền được cấp:

| Phạm vi     | Lưu trữ điển hình trong ứng dụng                    | Ví dụ decorator tùy chỉnh        |
|-------------|-----------------------------------------------------|----------------------------------|
| `platform`  | `users.platformRole` + `users.customPermissions`    | `@RequirePlatformPermission(p)`  |
| `org`       | `employees.roleIds[]` + `employees.customPermissions` | `@RequireOrgPermission(p)`     |

Khi bạn triển khai một decorator phạm vi tổ chức trong ứng dụng của mình, hãy để nó nhận
một `OrgIdResolver` sao cho một khóa quyền hạn được gắn phạm vi vào một tổ chức trích xuất
từ các tham số của lời gọi:

```ts
// Example application-defined decorators (not built-in exports):
@RequireOrgPermission('org.shops.create')                          // default: args[0].organizationId
@RequireOrgPermission('org.shops.update', { argIndex: 0, field: 'orgId' })
@RequireOrgPermission('org.disputes.respond', (args) => args[0].dispute.organizationId)
```

## Xác thực {#validation}

Xác thực mọi khóa quyền hạn được tham chiếu trong một thao tác thay đổi vai trò của ứng dụng
đối chiếu với danh mục của ứng dụng bằng cách sử dụng `isValidPermissionKey` từ
`@omnitron-dev/access/permissions`:

```ts
import { isValidPermissionKey } from '@omnitron-dev/access/permissions';

isValidPermissionKey('admin.users.ban', APP_PERMISSIONS) // true
isValidPermissionKey('admin.users.*',   APP_PERMISSIONS) // true (wildcard, at least one key under it)
isValidPermissionKey('admin.users.lban', APP_PERMISSIONS) // false — typo refused
```

Từ chối toàn bộ thao tác tạo vai trò hoặc cập nhật vai trò trong dịch vụ ứng dụng
của bạn khi gặp bất kỳ khóa không xác định nào — danh mục là nguồn chân lý duy nhất để lỗi đánh máy không bao giờ
lọt vào tầng lưu trữ.

## Xem thêm {#see-also}

- [Ghi đè theo từng người dùng](./overrides.md) — cấp bổ sung quyền cho một
  người dùng đơn lẻ mà không cần nâng cấp vai trò của họ.
- [Điều kiện ABAC](./abac-conditions.md) — các cổng không dựa trên quyền hạn
  (khung thời gian, MFA, IP).
- [Mô hình tư duy](./mental-model.md) — cách các tầng kết hợp với nhau.
