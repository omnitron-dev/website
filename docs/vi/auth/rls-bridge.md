---
sidebar_position: 4
id: "vi/auth/rls-bridge"
slug: "/vi/docs/auth/rls-bridge"
title: "Cầu nối RLS"
description: "Đề xuất thiết kế để truyền quyền ứng dụng vào chính sách bảo mật cấp dòng (RLS) của PostgreSQL."
locale: "vi"
canonicalId: "auth/rls-bridge"
canonicalSha256: "6d0b5a60e9e4e0dc"
---

# Cầu nối RLS {#rls-bridge}

:::caution{title="RFC thiết kế"}
Ngăn xếp cầu nối RLS được tài liệu hóa ở đây (wrapper, thực thi `permVer`, ánh xạ chính sách tổng quát) là một kiến trúc dự kiến, không phải những gì Omnitron cung cấp sẵn hiện tại. Hãy xem các đoạn mã như hình mẫu tham khảo để bạn tự triển khai trong gói auth-utils của mình.
:::

Lớp xác thực ở trên kiểm soát **các lời gọi**. `@kysera/rls` kiểm soát **các dòng dữ liệu**. Chúng sử dụng cùng một danh tính — `AuthContext` của người dùng — được bắc cầu từ invocation wrapper của Netron vào phạm vi AsyncLocalStorage của @kysera RLS.

Trang này trình bày về wrapper, cấu trúc viết chính sách và cơ chế thực thi phiên bản quyền theo từng yêu cầu (`permVer`) dùng chung đường dẫn nóng (hot path) của wrapper.

## Wrapper dùng chung {#the-shared-wrapper}

Mỗi backend trong hệ thống (ví dụ `main`, `accounting`, `storage`, `messaging`, `analytics`) đều kết nối CÙNG một `createRlsInvocationWrapper` từ `@yourorg/auth-utils`. Wrapper thực hiện **bốn** việc trên mọi RPC đã xác thực:

```ts
// packages/auth-utils/src/rls-invocation-wrapper.ts
export function createRlsInvocationWrapper(options) {
  return async (metadata, fn) => {
    const authCtx = metadata.get('authContext');
    if (!authCtx) return fn();                               // 1. anon → no RLS scope

    // 2. permVer check (stale-permissions defence)
    if (options.permVerRedis) {
      const tokenPv = authCtx.metadata?.pv ?? 0;
      const currentPv = parseInt(await options.permVerRedis.get(`perm-v:${authCtx.userId}`) ?? '0', 10);
      if (currentPv > tokenPv) {
        throw Object.assign(new Error('Permission version stale'), {
          code: 'PERMISSION_VERSION_STALE',
          statusCode: 401,
        });
      }
    }

    // 3. User-activity touch — debounced Redis marker that
    //    the flusher worker in `main` batches into
    //    `users.last_active_at`. Fire-and-forget; a Redis
    //    hiccup must never delay the request.
    if (options.activityRedis) {
      void touchUserActivity(options.activityRedis, authCtx.userId).catch(() => undefined);
    }

    // 4. RLS context propagation
    const rlsCtx = mapAuthToRLSContext(authCtx, { defaultTenantId: authCtx.metadata?.tenantId ?? 'default' });
    return rlsContext.runAsync(rlsCtx, fn);
  };
}
```

Trong `bootstrap.ts`:

```ts
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper({
    permVerRedis: deferredPermVerRedis.ref,
    activityRedis: deferredPermVerRedis.activityRef,
  }),
}
```

Tham chiếu `deferredPermVerRedis` được gán giá trị trong `afterCreate` ngay khi có thể phân giải Redis từ DI container; cùng một client nền tảng đó vừa đóng vai trò tra cứu permVer vừa làm điểm ghi nhận hoạt động người dùng.

### Hoạt động người dùng {#user-activity}

Hàm trợ giúp `touchUserActivity` thực thi lệnh nguyên tử `SET omni:activity:dirty:{userId} <iso-now> NX EX 60` — tối đa một lần ghi Redis cho mỗi người dùng trong mỗi 60 giây, bất kể lưu lượng yêu cầu trên cả năm backend. Một `UserActivityFlusherService` chuyên trách trong `main` chạy theo chu kỳ 30 giây để SCAN không gian tên dirty, cập nhật hàng loạt `users.last_active_at` bằng câu lệnh UPDATE FROM VALUES được giới hạn bởi `GREATEST()` (đơn điệu và lũy đẳng), sau đó UNLINK các khóa đó.

Độ trễ trong trường hợp xấu nhất từ lúc "người dùng thực hiện thao tác" đến khi "`users.last_active_at` tăng lên" là `windowSeconds + flushIntervalMs` ≈ 90 giây. Không phát sinh lưu lượng RPC mới giữa các backend — mỗi backend chỉ ghi vào không gian tên Redis dùng chung; chỉ `main` đọc dữ liệu đó.

## Chính sách RLS {#rls-policies}

Một chính sách là quy tắc allow/deny/filter theo từng bảng, chạy bên trong plugin TRƯỚC mọi lệnh SELECT / INSERT / UPDATE / DELETE. Các builder `defineRLSSchema`, `allow`, `deny`, `filter` là API thực tế của `@kysera/rls`, được xuất lại từ `@omnitron-dev/titan-database/rls`. Hàm điều kiện nhận vào một `PolicyEvaluationContext`: `ctx.auth` cho danh tính và `ctx.row` (đọc/cập nhật/xóa) hoặc `ctx.data` (tạo mới) cho bản ghi đang được đánh giá:

```ts
// rls-schema.ts
import { defineRLSSchema, allow } from '@omnitron-dev/titan-database/rls';

export const platformRLSSchema = defineRLSSchema<Database>({
  users: {
    policies: [
      allow('read', () => true, { name: 'publicProfiles' }),
      allow('update', (ctx) => ctx.auth.userId === ctx.row?.id, { name: 'ownUpdate' }),
      allow('update', (ctx) => {
        const targetRole = (ctx.row?.platformRole as string) ?? 'user';
        return canModerateUserWithRole(ctx.auth.roles, targetRole);
      }, { name: 'tieredAdminUpdate' }),
    ],
    skipFor: ['system'],
    defaultDeny: false,
  },
  // …
});
```

`ctx.auth` (một `RLSAuthContext`) mang các trường `userId`, `roles`, `permissions`, `tenantId`, `attributes` và `isSystem` — cầu nối điền các giá trị này từ `AuthContext` của ứng dụng để tầng DB nhìn thấy cùng một danh tính mà các cổng kiểm tra ở phía lời gọi đã xác minh.

## Các tầng plugin STRICT và PERMISSIVE {#strict-vs-permissive-plugin-tiers}

Một thực thể plugin đơn lẻ với `allowUnfilteredQueries: true` từ trước đến nay làm giảm RLS xuống chỉ còn như một gợi ý tham khảo. Lược đồ được chia thành hai tầng thông qua hai thực thể plugin:

```ts
// modules/rbac/rls-plugins.ts
const strict = rlsPlugin({
  schema: platformRLSSchema,
  bypassRoles: ['superadmin'],
  requireContext: true,         // fail closed on missing context
  allowUnfilteredQueries: false, // fail closed on missing filters
});

const permissive = rlsPlugin({
  schema: platformRLSSchema,
  bypassRoles: ['superadmin'],
  requireContext: false,         // anonymous reads OK
  allowUnfilteredQueries: true,
});

for (const t of STRICT_RLS_TABLES) registerTablePlugins(t, […existing, strict]);
for (const t of PERMISSIVE_RLS_TABLES) registerTablePlugins(t, […existing, permissive]);
```

| Tầng        | Bảng                                                                       | Hành vi                                                                  |
|-------------|----------------------------------------------------------------------------|--------------------------------------------------------------------------|
| STRICT      | `audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles` | Truy vấn không có ngữ cảnh xác thực → 0 dòng / bị từ chối. Lối thoát `'system'`. |
| PERMISSIVE  | `posts`, `comments`, `organizations`, `employees`, `shops`, `products`, `orders`, `notifications`, `disputes` | Truy vấn đọc công khai ẩn danh vẫn hoạt động. Chính sách áp dụng cho các bên gọi đã xác thực. |

Một `skipFor` giá trị `'system'` được tích hợp sẵn vào mọi chính sách làm lối thoát hợp lệ cho các tác vụ migration, worker chạy nền và các giao dịch tầng dịch vụ tường minh.

## Bộ đếm permVer {#permver-counter}

Khóa Redis `perm-v:{userId}` được tăng lên bởi bất kỳ luồng mã nào làm thay đổi tập quyền hiệu lực của người dùng:

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

Các điểm tăng bộ đếm (production):

| Thay đổi                                          | Bên gọi                                           |
|---------------------------------------------------|---------------------------------------------------|
| Thay đổi vai trò nền tảng (`adminUpdateRole`)     | `UsersService.adminUpdateRole`                    |
| Cấp / thu hồi ghi đè quyền nền tảng theo từng người dùng | `UserPermissionService.{grant,revoke,replaceAll}` |
| Cấp / thu hồi ghi đè quyền tổ chức theo từng nhân viên | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| Chuyển giao cưỡng bức quyền sở hữu tổ chức        | `OrganizationsService.forceTransferOwnership`     |

JWT mang theo ảnh chụp nhanh (snapshot) trong claim `pv`. Invocation wrapper của mọi backend đều tra cứu bộ đếm trực tiếp trên mỗi lời gọi — nếu không khớp ⇒ `PERMISSION_VERSION_STALE` (401) ⇒ quá trình làm mới phía client sẽ cấp một JWT mới với tập quyền cập nhật nhất.

## Cơ chế fail-open của Redis {#redis-fail-open}

Việc kiểm tra permVer hoạt động theo nguyên tắc nỗ lực tối đa (best-effort): khi Redis gặp sự cố lúc thực hiện GET, hệ thống sẽ fail open với thẻ log `auth.permver.fail_open`, tương tự như `auth.session.fail_open` (MED-2). Luồng thu hồi phiên ở phía DB vẫn là công tắc ngắt có thẩm quyền cao nhất.

## Xem thêm {#see-also}

- [Ghi đè theo từng người dùng](./overrides.md) — những thao tác nào kích hoạt việc tăng bộ đếm.
- [Nhật ký kiểm toán](./audit-trail.md) — mọi lần tăng bộ đếm đều được ghi nhật ký kiểm toán cùng với thao tác thay đổi đã kích hoạt nó.
- Tài liệu gốc của `@kysera/rls` — chi tiết về cách định nghĩa lược đồ ngoài phần cầu nối ở trên.
