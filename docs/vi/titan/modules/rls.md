---
id: "vi/titan/modules/rls"
slug: "/vi/docs/titan/modules/rls"
title: "Các guard ngữ cảnh RLS"
description: "Các decorator guard ngữ cảnh được phát hành sẵn, ngữ nghĩa bỏ qua kiểm tra của chúng và ranh giới với các chính sách cơ sở dữ liệu."
locale: "vi"
canonicalId: "titan/modules/rls"
canonicalSha256: "b14bb0622e52de14"
---

# Các guard ngữ cảnh RLS {#rls-context-guards}

`@omnitron-dev/titan/module/rls` là điểm truy cập công khai cho các decorator
guard. Mặc dù có đường dẫn như vậy, nó không export `RlsModule` để đăng ký.
Các decorator đọc trực tiếp ngữ cảnh `@kysera/rls` hiện tại.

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

Hãy thiết lập ngữ cảnh đáng tin cậy trước khi gọi phương thức. Ngữ cảnh được
cung cấp từ dữ liệu yêu cầu chưa được xác minh không phải là ranh giới phân quyền.

## Các guard và hành vi {#guards-and-behaviour}

| Export | Kiểm tra |
| --- | --- |
| `RequireRlsContext(options?)` | Ngữ cảnh tồn tại, cùng các yêu cầu về user, tenant, vai trò và quyền đã chọn |
| `RequireUser()` | Ngữ cảnh có user |
| `RequireTenant()` | Ngữ cảnh có tenant |
| `RequireRole(role)` | Ngữ cảnh có user và vai trò được chỉ định |
| `RequirePermission(permission)` | Ngữ cảnh có user và quyền được chỉ định |
| `RequireAdmin()` | Ngữ cảnh được đánh dấu tường minh là `auth.isSystem`; chỉ riêng chuỗi vai trò `admin` là không đủ |
| `RlsProtected(message?)` | Có bất kỳ ngữ cảnh RLS nào hiện diện |
| `getRlsGuardRequirements(target, key)` | Đọc metadata guard đã khai báo |
| `RlsGuardError` | Lỗi được ném ra khi một yêu cầu của guard không được đáp ứng |
| `RLS_GUARD_METADATA_KEY` | Khóa metadata chứa các yêu cầu đã khai báo |

`RequireRlsContextOptions` chấp nhận `requireUser`, `requireTenant`,
`roles`, `permissions` và `message`. Trong `roles` và `permissions`,
phần triển khai chấp nhận **bất kỳ** mục nào khớp. Nếu cung cấp cả hai nhóm,
từng nhóm đều phải đạt yêu cầu. Một ngữ cảnh đáng tin cậy có `auth.isSystem`
**sẽ bỏ qua các kiểm tra này**.

Wrapper hoạt động bất đồng bộ. Hãy await các phương thức được gắn guard
và kiểm thử cả các lời gọi được chấp nhận lẫn bị từ chối.

## Kết nối xác thực Netron với ngữ cảnh RLS {#bridging-netron-auth-to-rls-context}

`@omnitron-dev/titan/netron/auth` (và `@omnitron-dev/titan-database/rls`)
export các hàm trợ giúp runtime để ánh xạ một `AuthContext` của Netron đã được xác thực vào
phạm vi thực thi `@kysera/rls`:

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

Sử dụng `mapAuthToRLSContext(auth, options?)` khi bạn cần trực tiếp đối tượng `RLSContext`
đã ánh xạ, và giới hạn `withSystemRLSContext` cho các tác vụ nội bộ đã được kiểm định.

## Ba ranh giới tách biệt {#three-separate-boundaries}

1. [Xác thực RPC](../netron/authentication.md) thiết lập danh tính.
2. Guard ngữ cảnh kiểm soát việc một phương thức có được phép thực thi trong ngữ cảnh đó hay không.
3. [RLS cơ sở dữ liệu](./database.mdx) giới hạn các dòng dữ liệu được đọc hoặc ghi.

Chỉ riêng decorator không tự cài đặt các chính sách dòng trong cơ sở dữ liệu, không bắt đầu
giao dịch hay lan truyền danh tính qua lời gọi từ xa. Hãy kiểm thử khả năng cô lập
tenant ở ranh giới repository, bao gồm trường hợp thiếu ngữ cảnh và yêu cầu
xuyên tenant.

Tài liệu [Cầu nối RLS](../../auth/rls-bridge.md) mở rộng là một đề xuất thiết kế
cho việc kết hợp. Các phần mở rộng theo dõi hoạt động và phiên bản quyền của nó
tách biệt với các guard được phát hành sẵn này.
