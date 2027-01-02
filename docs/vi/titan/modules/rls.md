---
id: "vi/titan/modules/rls"
slug: "/vi/docs/titan/modules/rls"
title: "Các guard ngữ cảnh RLS"
description: "Các decorator guard ngữ cảnh được cung cấp sẵn, cơ chế bỏ qua kiểm tra của chúng và ranh giới với chính sách cơ sở dữ liệu."
locale: "vi"
canonicalId: "titan/modules/rls"
canonicalSha256: "52b0a5767a2f1024"
---

# Các guard ngữ cảnh RLS {#rls-context-guards}

`@omnitron-dev/titan/module/rls` là điểm truy cập công khai cho các decorator
guard. Mặc dù có đường dẫn như vậy, nó không export một `RlsModule` để đăng ký.
Các decorator sẽ đọc trực tiếp ngữ cảnh `@kysera/rls` hiện tại.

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

Hãy thiết lập một ngữ cảnh đáng tin cậy trước khi gọi phương thức. Một ngữ cảnh
được cung cấp từ dữ liệu yêu cầu chưa được xác minh không phải là ranh giới phân quyền.

## Các guard và hành vi {#guards-and-behaviour}

| Export | Kiểm tra |
| --- | --- |
| `RequireRlsContext(options?)` | Ngữ cảnh tồn tại, cùng các yêu cầu về người dùng, tenant, vai trò và quyền được chọn |
| `RequireUser()` | Ngữ cảnh có người dùng |
| `RequireTenant()` | Ngữ cảnh có tenant |
| `RequireRole(role)` | Ngữ cảnh có người dùng và vai trò được chỉ định |
| `RequirePermission(permission)` | Ngữ cảnh có người dùng và quyền được chỉ định |
| `RequireAdmin()` | Ngữ cảnh được đánh dấu tường minh là `auth.isSystem`; chỉ riêng chuỗi vai trò `admin` là không đủ |
| `RlsProtected(message?)` | Có bất kỳ ngữ cảnh RLS nào hiện diện |
| `getRlsGuardRequirements(target, key)` | Đọc metadata guard đã khai báo |
| `RlsGuardError` | Lỗi được ném ra khi một yêu cầu của guard không được đáp ứng |
| `RLS_GUARD_METADATA_KEY` | Khóa metadata chứa các yêu cầu đã khai báo |

`RequireRlsContextOptions` chấp nhận `requireUser`, `requireTenant`,
`roles`, `permissions` và `message`. Trong `roles` và `permissions`,
phần triển khai chấp nhận **bất kỳ** mục nào khớp. Nếu cung cấp cả hai nhóm,
từng nhóm đều phải đạt. Một ngữ cảnh đáng tin cậy có `auth.isSystem`
**sẽ bỏ qua các kiểm tra này**.

Lớp bọc hoạt động bất đồng bộ. Hãy await các phương thức được bảo vệ bằng guard và kiểm thử cả các lời gọi được chấp nhận lẫn bị từ chối.

## Cầu nối xác thực Netron sang ngữ cảnh RLS {#bridging-netron-auth-to-rls-context}

`@omnitron-dev/titan/netron/auth` export các hàm trợ giúp runtime để ánh xạ
một `AuthContext` của Netron đã được xác thực vào một phạm vi thực thi `@kysera/rls`
(`@omnitron-dev/titan-database/rls` cũng tái export `mapAuthToRLSContext`,
`withAuthRLSContext`, `withSystemRLSContext`, và `RlsGuardError`, trong khi
`getCurrentRLSAuthContext` và `type AuthContext` chỉ được export từ
`@omnitron-dev/titan/netron/auth`):

```typescript
import {
  mapAuthToRLSContext,
  withAuthRLSContext,
  withSystemRLSContext,
  getCurrentRLSAuthContext,
  RlsGuardError,
  type AuthContext,
} from '@omnitron-dev/titan/netron/auth';

export async function runTenantQuery<T>(
  auth: AuthContext,
  run: () => Promise<T>,
): Promise<T> {
  try {
    return await withAuthRLSContext(auth, async () => {
      const current = getCurrentRLSAuthContext();
      if (!current) throw new Error('Missing RLS context');
      return run();
    });
  } catch (error) {
    if (error instanceof RlsGuardError) {
      throw new Error(`RLS guard denied: ${error.message}`);
    }
    throw error;
  }
}

// Explicit system scope for trusted background maintenance (bypasses RLS guards):
export async function runSystemMaintenance<T>(run: () => Promise<T>, tenantId?: string) {
  return withSystemRLSContext(run, tenantId);
}
```

Hãy dùng `mapAuthToRLSContext(auth, options?)` khi bạn cần trực tiếp đối tượng
`RLSContext` đã ánh xạ, và giới hạn việc sử dụng `withSystemRLSContext` cho các tác vụ nội bộ đã được kiểm toán.

## Ba ranh giới tách biệt {#three-separate-boundaries}

1. [Xác thực RPC](../netron/authentication.md) thiết lập danh tính.
2. Guard ngữ cảnh kiểm soát xem một phương thức có được phép thực thi trong ngữ cảnh đó hay không.
3. [RLS cơ sở dữ liệu](./database.mdx) giới hạn các hàng dữ liệu được đọc hoặc ghi.

Chỉ riêng một decorator không cài đặt các chính sách hàng trong cơ sở dữ liệu, không khởi tạo
giao dịch và cũng không lan truyền danh tính qua lời gọi từ xa. Hãy kiểm thử cơ chế cô lập
tenant ở ranh giới repository, bao gồm trường hợp thiếu ngữ cảnh và
yêu cầu xuyên tenant.

[Cầu nối RLS](../../auth/rls-bridge.md) rộng hơn là một đề xuất thiết kế
cho khả năng kết hợp. Các phần mở rộng về phiên bản quyền và theo dõi hoạt động của nó
tách biệt với các guard được cung cấp sẵn này.
