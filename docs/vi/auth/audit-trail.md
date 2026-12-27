---
sidebar_position: 5
id: "vi/auth/audit-trail"
slug: "/vi/docs/auth/audit-trail"
title: "Nhật ký kiểm toán"
description: "Đề xuất thiết kế về việc ghi nhận ai đã ủy quyền một hành động trong ứng dụng và cách truy vết hành động đó tới một bản ghi kiểm toán."
locale: "vi"
canonicalId: "auth/audit-trail"
canonicalSha256: "cf930197cb3c40dd"
---

# Nhật ký kiểm toán {#audit-trail}

:::caution{title="RFC thiết kế"}
Quy tắc kết hợp bảng `audit_logs` có cấu trúc và việc lấy tác nhân từ JWT được mô tả tại đây là một phần của hệ thống xác thực theo kế hoạch. Omnitron hiện tại chỉ xuất hoạt động của người vận hành vào nhật ký daemon; bảng kiểm toán định kiểu và các hàm trợ giúp bên dưới là thiết kế tham chiếu.
:::

Mọi thao tác thay đổi dữ liệu liên quan đến phân quyền đều được ghi vào bảng `audit_logs` của nền tảng. Nhật ký kiểm toán là nền tảng cho khả năng giải trình của hệ thống — nếu thiếu nó, việc tái dựng lại sự việc sau sự cố là bất khả thi trên một nền tảng khép kín và ẩn danh.

## Cấu trúc {#shape}

```ts
interface NewAuditLog {
  actorId?: string;          // user.id (always from JWT — never from request body)
  actorType: 'user' | 'organization' | 'system' | 'admin';
  action: string;            // dot-separated event name
  targetType?: string;       // 'user' | 'employee' | 'organization' | 'shop' | …
  targetId?: string;
  details?: Record<string, unknown>;
  userAgent?: string;
}
```

Hai bất biến được nền tảng bảo vệ một cách cơ học:

1. **`actorId` luôn được lấy từ JWT đã xác thực** (hàm trợ giúp `actorId()` trong `@yourorg/auth-utils`). Giá trị này KHÔNG BAO GIỜ được đọc từ DTO của yêu cầu. Điều này triệt tiêu nhóm lỗi giả mạo tác nhân (làm giả DTO để gán tên người khác vào hành động của bạn).
2. **Bảng `audit_logs` nằm ở tầng RLS STRICT** (`requireContext: true, allowUnfilteredQueries: false`). Một câu lệnh `sql\`SELECT …\`` thuần túy không có ngữ cảnh đã xác thực sẽ bị từ chối trả về dữ liệu — các luồng ghi hợp lệ duy nhất là những đường dẫn mã ở tầng dịch vụ chạy dưới một JWT thực hoặc cơ chế ngoại lệ `'system'` (migration, worker).

## Những gì được ghi nhận {#what-gets-logged}

| Bề mặt | Tiền tố hành động |
|-----------------------------------------------|------------------------------------------|
| Đình chỉ / cấm / đổi vai trò người dùng | `admin.user.statusChanged`, `admin.user.roleChanged` |
| CRUD vai trò (nền tảng) | `admin.role.created`, `admin.role.updated`, `admin.role.deleted` |
| Ghi đè quyền cấp nền tảng theo từng người dùng | `admin.user.permissionGranted`, `admin.user.permissionRevoked`, `admin.user.permissionsReplaced` |
| Ghi đè quyền cấp tổ chức theo từng nhân viên | `org.employee.permissionGranted`, `org.employee.permissionRevoked`, `org.employee.permissionsReplaced` |
| Cưỡng chế chuyển quyền sở hữu tổ chức (khôi phục bởi quản trị viên) | `admin.org.ownership.forceTransferred` |
| Vòng đời tổ chức (phê duyệt / đình chỉ / cấm / xác minh) | `org.approved`, `org.suspended`, `org.banned`, `org.verificationUpdated` |
| Kiểm duyệt cửa hàng | `shop.approved`, `shop.suspended`, `shop.banned`, `commerce.shop.*` |
| Tranh chấp | `dispute.moderatorAssigned`, `dispute.resolved` |
| Xác thực (hành động đặc quyền trên người dùng) | `auth.password.reset`, `auth.totp.disabled`, `auth.pgp.disabled`, `auth.sessions.revoked` |

Mọi phương thức RPC phía quản trị làm thay đổi một tài nguyên đặc quyền đều ghi trực tiếp thông qua `AuditLogRepository.log()` hoặc ủy quyền cho một dịch vụ thực hiện việc đó (các dịch vụ xử lý quyền riêng lẻ trong [Ghi đè theo từng người dùng](./overrides.md) là mẫu chuẩn).

## Bất biến khôi phục + ghi nhận tác nhân {#recovery--actor-capture-invariant}

Bề mặt khôi phục quản trị (`OrganizationsService.forceTransferOwnership`) yêu cầu người vận hành cung cấp `reason` (tối thiểu 8 ký tự) và ghi lại thông tin này vào nhật ký kiểm toán cùng với ID của quản trị viên thực hiện khôi phục:

```ts
{
  actorId,                  // recovering admin (from JWT)
  actorType: 'admin',
  action: 'admin.org.ownership.forceTransferred',
  targetType: 'organization',
  targetId: orgId,
  details: { fromUserId, toUserId, reason },
}
```

Mẫu tương tự được áp dụng cho các hành động mang tính khôi phục khác; lý do được ràng buộc bắt buộc ở cấp độ lược đồ RPC-zod để nó không bao giờ trở thành tùy chọn theo thói quen.

## Bề mặt đọc {#read-surface}

Giao diện quản trị đọc dữ liệu thông qua dịch vụ RPC `Audit`:

- `/admin/audit` — luồng dữ liệu toàn cục, có thể lọc theo `action`, `targetType`, `targetId` và khoảng thời gian.
- Các tab kiểm toán theo từng người dùng / từng tổ chức — cùng một truy vấn nhưng được giới hạn phạm vi theo thực thể.

Bản thân luồng đọc này được bảo vệ bởi quyền `admin.audit.view` và được bảo vệ hai lớp bởi chính sách STRICT RLS trên `audit_logs`:

```ts
audit_logs: {
  policies: [
    allow('read', (ctx) => hasPermission(ctx.auth.permissions ?? [], 'admin.audit.view'), { name: 'adminAuditRead' }),
    deny(['create', 'update', 'delete'], undefined, { name: 'systemOnlyWrite' }),
  ],
  skipFor: ['system'],
  defaultDeny: true,
}
```

Hàm `deny(op, condition)` của `@kysera/rls` sẽ chặn khi điều kiện đúng; khi được gọi không có điều kiện, nó **luôn luôn** từ chối. Khi kết hợp với `skipFor: ['system']`, các thao tác ghi bị từ chối đối với mọi vai trò ngoại trừ `'system'`, nhờ đó các bản ghi kiểm toán chỉ có thể được ghi thông qua luồng tầng dịch vụ được cấp quyền — không bao giờ qua một lệnh INSERT thuần do phía client gửi lên.

## Ẩn thông tin nhạy cảm {#redaction}

Các khối dữ liệu tự do `details` được ghi nguyên trạng. Có hai quy tắc:

1. **Không bao giờ đưa mật khẩu, bí mật hoặc token vào.** Định dạng quy ước là `{ field: 'password', changed: true }` — chỉ ghi nhận rằng trường đó đã thay đổi, không ghi giá trị của nó.
2. **Đối với các trường văn bản tự do** (ví dụ: `reason`), giá trị được giữ nguyên như người vận hành đã nhập. Nhật ký kiểm toán chỉ phục vụ nội bộ cho các quản trị viên của nền tảng.

Việc rà soát và ẩn thông tin nhạy cảm trên các bản ghi lịch sử là một tác vụ chạy theo lô riêng biệt — hãy xem danh sách kiểm tra bảo mật để biết quy trình thực hiện.

## Xem thêm {#see-also}

- [Quyền hạn](./permissions.md) — `admin.audit.view` và sổ đăng ký chứa nó.
- [Cầu nối RLS](./rls-bridge.md) — các đảm bảo ở tầng STRICT trên `audit_logs`.
- [Mô hình tư duy](./mental-model.md) — cách nhật ký kiểm toán gắn kết bốn tầng lại với nhau.
