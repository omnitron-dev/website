---
id: "vi/titan/modules/rls"
slug: "/vi/docs/titan/modules/rls"
title: "Các guard ngữ cảnh RLS"
description: "Các decorator guard ngữ cảnh được cung cấp sẵn, cơ chế bỏ qua kiểm tra (bypass) và ranh giới với các chính sách cơ sở dữ liệu."
locale: "vi"
canonicalId: "titan/modules/rls"
canonicalSha256: "6810cb8b32351c96"
---

# Các guard ngữ cảnh RLS {#rls-context-guards}

`@omnitron-dev/titan/module/rls` là điểm truy cập công khai cho các decorator guard. Dù đường dẫn có tên như vậy, module này không export `RlsModule` để đăng ký. Các decorator đọc trực tiếp ngữ cảnh `@kysera/rls` hiện tại.

```typescript
import { RequireRlsContext } from '@omnitron-dev/titan/module/rls';

class TenantReports {
  @RequireRlsContext({ requireUser: true, requireTenant: true })
  async list() {
    // Query a repository whose row policies are configured separately.
    return [];
  }
}
```

Hãy thiết lập một ngữ cảnh đáng tin cậy trước khi gọi phương thức. Một ngữ cảnh được cung cấp từ dữ liệu request chưa được xác minh không phải là ranh giới phân quyền.

## Các guard và hành vi {#guards-and-behaviour}

| Export | Kiểm tra |
| --- | --- |
| `RequireRlsContext(options?)` | Ngữ cảnh tồn tại, cùng với các yêu cầu được chọn về user, tenant, role và permission |
| `RequireUser()` | Ngữ cảnh có một user |
| `RequireTenant()` | Ngữ cảnh có một tenant |
| `RequireRole(role)` | Ngữ cảnh có một user và role được chỉ định |
| `RequirePermission(permission)` | Ngữ cảnh có một user và permission được chỉ định |
| `RequireAdmin()` | Ngữ cảnh được đánh dấu tường minh là `auth.isSystem`; chỉ riêng chuỗi role `admin` là không đủ |
| `RlsProtected(message?)` | Có bất kỳ ngữ cảnh RLS nào hiện diện |
| `getRlsGuardRequirements(target, key)` | Đọc metadata guard đã khai báo |
| `RlsGuardError` | Lỗi được ném ra khi yêu cầu của guard không được đáp ứng |
| `RLS_GUARD_METADATA_KEY` | Key metadata chứa các yêu cầu đã khai báo |

`RequireRlsContextOptions` nhận `requireUser`, `requireTenant`, `roles`, `permissions` và `message`. Bên trong `roles` và `permissions`, phần triển khai chấp nhận **bất kỳ** mục nào khớp. Nếu truyền cả hai nhóm thì cả hai nhóm đều phải đạt. Một ngữ cảnh đáng tin cậy có `auth.isSystem` sẽ **bỏ qua các kiểm tra này**.

Wrapper hoạt động bất đồng bộ. Hãy await các phương thức được gắn guard và kiểm thử cả các lời gọi được chấp nhận lẫn bị từ chối.

## Ba ranh giới tách biệt {#three-separate-boundaries}

1. [Xác thực RPC](../netron/authentication.md) thiết lập danh tính.
2. Guard ngữ cảnh kiểm soát xem một phương thức có được phép thực thi trong ngữ cảnh đó hay không.
3. [RLS ở cấp cơ sở dữ liệu](./database.mdx) giới hạn các hàng được đọc hoặc ghi.

Chỉ riêng decorator không tự cài đặt các chính sách hàng trong cơ sở dữ liệu, không mở transaction và không lan truyền danh tính qua lời gọi từ xa. Hãy kiểm thử khả năng cô lập tenant tại ranh giới repository, bao gồm cả trường hợp thiếu ngữ cảnh và trường hợp request xuyên tenant.

[Cầu nối RLS](../../auth/rls-bridge.md) rộng hơn là một đề xuất thiết kế cho việc kết hợp các thành phần. Các phần mở rộng về phiên bản quyền và theo dõi hoạt động của nó tách biệt với các guard được cung cấp sẵn này.
