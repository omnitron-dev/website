---
sidebar_position: 4
id: "vi/auth/rls-bridge"
slug: "/vi/docs/auth/rls-bridge"
title: "Cầu nối RLS"
description: "Đề xuất thiết kế để truyền quyền ứng dụng vào chính sách bảo mật cấp hàng (RLS) của PostgreSQL."
locale: "vi"
canonicalId: "auth/rls-bridge"
canonicalSha256: "0cd833488be9f571"
---

# Cầu nối RLS {#rls-bridge}

:::caution{title="Các thành phần nguyên thủy đã phát hành so với kiến trúc ứng dụng"}
Các thành phần nguyên thủy của cầu nối RLS ở tầng thấp **đã được phát hành** trong
`@omnitron-dev/titan/netron/auth` và `@omnitron-dev/titan-database/rls`:
`mapAuthToRLSAuthContext`, `mapAuthToRLSContext`, `withAuthRLSContext`,
`withSystemRLSContext`, `getCurrentRLSAuthContext`, cùng với các guard decorator
`@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`,
`@RequirePermission`, `@RequireAdmin`, `@RlsProtected` và `RlsGuardError`.
Wrapper ứng dụng ở tầng cao hơn (`createRlsInvocationWrapper`, cơ chế kiểm soát
`permVer` qua Redis, và bộ đẩy dữ liệu `touchUserActivity`) được trình bày bên dưới là
một kiến trúc tham chiếu để bạn tự kết hợp trong gói xác thực ứng dụng của riêng mình.
:::

Lớp xác thực ở trên kiểm soát quyền truy cập **lời gọi (calls)**. `@kysera/rls` kiểm soát
**các hàng dữ liệu (rows)**. Chúng sử dụng cùng một danh tính — `AuthContext` của
người dùng — được bắc cầu từ Netron invocation wrapper
vào phạm vi @kysera RLS AsyncLocalStorage.

Trang này trình bày về wrapper, cấu trúc viết chính sách, và
cơ chế kiểm soát phiên bản quyền (`permVer`) theo từng yêu cầu dùng chung
hot path của wrapper.

## Wrapper dùng chung {#the-shared-wrapper}

Mọi backend trong hệ thống (ví dụ: `main`, `accounting`, `storage`,
`messaging`, `analytics`) đều kết nối CÙNG MỘT
`createRlsInvocationWrapper` từ `@yourorg/auth-utils`.
Wrapper này thực hiện **bốn** việc trên mỗi RPC đã xác thực:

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

Tham chiếu `deferredPermVerRedis` được gán giá trị trong `afterCreate`
ngay khi Redis có thể được phân giải từ DI container; cùng một
client nền tảng đó đảm nhiệm cả vai trò tra cứu permVer lẫn
điểm ghi nhận hoạt động người dùng.

### Hoạt động người dùng {#user-activity}

Hàm trợ giúp `touchUserActivity` thực hiện một lệnh nguyên tử
`SET omni:activity:dirty:{userId} <iso-now> NX EX 60` — tối đa
một lần ghi Redis cho mỗi người dùng trong 60 giây, bất kể lưu lượng
yêu cầu trên cả năm backend. Một dịch vụ chuyên trách
`UserActivityFlusherService` trong `main` chạy theo chu kỳ 30 giây
để SCAN namespace dirty, cập nhật hàng loạt
`users.last_active_at` bằng câu lệnh UPDATE FROM VALUES có giới hạn `GREATEST()`
(đơn điệu và lũy đẳng), sau đó UNLINK các key.

Độ trễ trong trường hợp xấu nhất từ lúc "người dùng thực hiện thao tác" đến khi "`users.last_active_at`
được cập nhật" là `windowSeconds + flushIntervalMs` ≈ 90 giây.
Không phát sinh lưu lượng RPC mới giữa các backend — mỗi backend ghi vào
namespace Redis dùng chung; chỉ `main` đọc dữ liệu đó.

## Các chính sách RLS {#rls-policies}

Một chính sách là quy tắc allow/deny/filter theo từng bảng chạy bên trong
plugin TRƯỚC mọi lệnh SELECT / INSERT / UPDATE / DELETE. Các builder
`defineRLSSchema`, `allow`, `deny`, `filter` là API thực tế của
`@kysera/rls`, được re-export từ
`@omnitron-dev/titan-database/rls`. Hàm điều kiện
nhận một `PolicyEvaluationContext`: `ctx.auth` cho danh tính và
`ctx.row` (đọc/cập nhật/xóa) hoặc `ctx.data` (tạo mới) cho
bản ghi đang được đánh giá:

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

`ctx.auth` (một `RLSAuthContext`) mang theo `userId`, `roles`,
`permissions`, `tenantId`, `attributes`, và `isSystem` — cầu nối
điền dữ liệu cho nó từ `AuthContext` của ứng dụng để tầng
CSDL nhìn thấy cùng một danh tính mà các cổng kiểm soát phía lời gọi kiểm tra.

## Các tầng plugin STRICT và PERMISSIVE {#strict-vs-permissive-plugin-tiers}

Một thực thể plugin đơn lẻ với `allowUnfilteredQueries: true`
trước đây khiến RLS bị hạ cấp thành một gợi ý mang tính tham khảo.
Schema được chia thành hai tầng thông qua hai thực thể plugin:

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

| Tầng | Bảng | Hành vi |
|-------------|----------------------------------------------------------------------------|--------------------------------------------------------------------------|
| STRICT | `audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles` | Truy vấn không có ngữ cảnh xác thực → 0 hàng / bị từ chối. Có ngoại lệ `'system'`. |
| PERMISSIVE | `posts`, `comments`, `organizations`, `employees`, `shops`, `products`, `orders`, `notifications`, `disputes` | Các lượt đọc công khai ẩn danh hoạt động bình thường. Chính sách áp dụng cho người gọi đã xác thực. |

Một `skipFor` giá trị `'system'` được tích hợp sẵn vào mọi chính sách làm lối thoát
hợp lệ cho các tác vụ migration, background worker, và các transaction
tường minh ở tầng service.

## Bộ đếm permVer {#permver-counter}

Key Redis `perm-v:{userId}` được tăng lên bởi bất kỳ luồng mã nào
làm thay đổi tập quyền hiệu lực của người dùng:

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

Các điểm tăng bộ đếm (production):

| Thay đổi | Nơi gọi |
|---------------------------------------------------|---------------------------------------------------|
| Thay đổi vai trò nền tảng (`adminUpdateRole`) | `UsersService.adminUpdateRole` |
| Cấp / thu hồi quyền ghi đè nền tảng theo người dùng | `UserPermissionService.{grant,revoke,replaceAll}` |
| Cấp / thu hồi quyền ghi đè tổ chức theo nhân viên | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| Cưỡng chế chuyển quyền sở hữu tổ chức | `OrganizationsService.forceTransferOwnership` |

JWT mang ảnh chụp trong claim `pv`. Invocation wrapper của
mỗi backend đều đối chiếu bộ đếm trực tiếp trên mọi lời gọi —
không khớp ⇒ `PERMISSION_VERSION_STALE` (401) ⇒ client làm mới token
để cấp một JWT mới với tập quyền cập nhật nhất.

## Cơ chế fail-open của Redis {#redis-fail-open}

Việc kiểm tra permVer hoạt động theo cơ chế best-effort: sự cố Redis khi thực hiện GET sẽ
rơi vào trạng thái fail-open với thẻ log `auth.permver.fail_open`, tương tự như
`auth.session.fail_open` (MED-2). Luồng thu hồi phiên ở phía CSDL
vẫn là công tắc ngắt khẩn cấp có thẩm quyền cao nhất.

## Xem thêm {#see-also}

- [Ghi đè theo người dùng](./overrides.md) — những gì kích hoạt việc tăng bộ đếm.
- [Nhật ký kiểm tra](./audit-trail.md) — mọi lần tăng bộ đếm đều được ghi nhật ký kiểm tra
  cùng với thay đổi đã kích hoạt nó.
- Tài liệu gốc của `@kysera/rls` — chi tiết về cách viết schema
  nằm ngoài phạm vi cầu nối ở trên.
