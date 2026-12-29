---
sidebar_position: 4
id: "vi/auth/rls-bridge"
slug: "/vi/docs/auth/rls-bridge"
title: "Cầu nối RLS"
description: "Đề xuất thiết kế để truyền quyền ứng dụng vào chính sách bảo mật cấp dòng của PostgreSQL."
locale: "vi"
canonicalId: "auth/rls-bridge"
canonicalSha256: "a77bcb064481429e"
---

# Cầu nối RLS {#rls-bridge}

:::caution{title="Các primitive đã phát hành so với kiến trúc ứng dụng"}
Các primitive cầu nối RLS ở tầng thấp **đã được phát hành sẵn** trong
`@omnitron-dev/titan/netron/auth` và `@omnitron-dev/titan-database/rls`:
`mapAuthToRLSAuthContext`, `mapAuthToRLSContext`, `withAuthRLSContext`,
`withSystemRLSContext`, `getCurrentRLSAuthContext`, cùng các decorator guard
`@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`,
`@RequirePermission`, `@RequireAdmin`, `@RlsProtected` và `RlsGuardError`
(lưu ý: `@RequireRlsContext({ permissions })` kiểm tra quyền theo điều kiện **ANY-of** qua
`.some(...)`, khác với Netron `@Auth({ permissions })` kiểm tra theo điều kiện **ALL-of**).
Wrapper ứng dụng ở tầng cao hơn (`createRlsInvocationWrapper`, cơ chế kiểm tra
`permVer` qua Redis, và bộ đẩy `touchUserActivity`) trình bày dưới đây là một
kiến trúc tham chiếu để bạn tự kết hợp trong package xác thực của ứng dụng mình.
:::

Lớp xác thực ở trên kiểm soát quyền đối với **lời gọi**. `@kysera/rls` kiểm soát quyền đối với
**dòng dữ liệu**. Cả hai sử dụng cùng một danh tính — `AuthContext` của người dùng —
được bắc cầu từ Netron invocation wrapper sang phạm vi AsyncLocalStorage của @kysera RLS.

Trang này trình bày về wrapper, cấu trúc viết chính sách, và
cơ chế kiểm tra phiên bản quyền (`permVer`) theo từng request vốn
dùng chung đường dẫn nóng (hot path) của wrapper.

## Wrapper dùng chung {#the-shared-wrapper}

Mọi backend trong hệ thống (ví dụ: `main`, `accounting`, `storage`,
`messaging`, `analytics`) đều gắn CÙNG một
`createRlsInvocationWrapper` từ `@yourorg/auth-utils`.
Wrapper thực hiện **bốn** việc trên mỗi RPC đã xác thực:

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
ngay khi có thể phân giải Redis từ DI container; cùng một
client nền tảng đó đóng vai trò kép làm nơi tra cứu permVer và
nơi ghi nhận hoạt động người dùng.

### Hoạt động người dùng {#user-activity}

Hàm trợ giúp `touchUserActivity` thực hiện một lệnh nguyên tử
`SET omni:activity:dirty:{userId} <iso-now> NX EX 60` — tối đa
một lần ghi Redis cho mỗi người dùng trong mỗi 60 giây, bất kể lưu lượng
request trên cả năm backend. Một
`UserActivityFlusherService` chuyên trách trong `main` chạy theo chu kỳ
30 giây để SCAN namespace dirty, cập nhật hàng loạt
`users.last_active_at` bằng câu lệnh UPDATE FROM VALUES được kẹp giá trị
qua `GREATEST()` (đơn điệu và lũy đẳng), sau đó UNLINK các khóa đó.

Độ trễ trong trường hợp xấu nhất từ lúc "người dùng thực hiện thao tác" đến khi "`users.last_active_at`
được cập nhật" là `windowSeconds + flushIntervalMs` ≈ 90 giây.
Không phát sinh lưu lượng RPC mới giữa các backend — mỗi backend ghi vào
namespace Redis dùng chung; chỉ có `main` thực hiện đọc.

## Các chính sách RLS {#rls-policies}

Một chính sách là một quy tắc allow/deny/filter theo từng bảng chạy bên trong
plugin TRƯỚC mỗi câu lệnh SELECT / INSERT / UPDATE / DELETE. Các builder
`defineRLSSchema`, `allow`, `deny`, `filter` là API thực tế của
`@kysera/rls`, được export lại từ
`@omnitron-dev/titan-database/rls`. Hàm điều kiện
nhận vào một `PolicyEvaluationContext`: `ctx.auth` chứa danh tính và
`ctx.row` (đọc/cập nhật/xóa) hoặc `ctx.data` (tạo mới) chứa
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

`ctx.auth` (một `RLSAuthContext`) mang các trường `userId`, `roles`,
`permissions`, `tenantId`, `attributes`, và `isSystem` — cầu nối
điền các giá trị này từ `AuthContext` của ứng dụng để
tầng DB nhìn thấy cùng một danh tính mà các cổng kiểm tra phía lời gọi sử dụng.

## Tầng plugin STRICT và PERMISSIVE {#strict-vs-permissive-plugin-tiers}

Một thực thể plugin đơn lẻ với `allowUnfilteredQueries: true`
về mặt lịch sử sẽ làm RLS bị hạ cấp thành một gợi ý mang tính tham khảo.
Schema được tách thành hai tầng thông qua hai thực thể plugin:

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

| Tầng        | Bảng                                                                       | Hành vi                                                                                  |
|-------------|----------------------------------------------------------------------------|------------------------------------------------------------------------------------------|
| STRICT      | `audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles` | Truy vấn không có auth context → trả về 0 dòng / bị từ chối. Có lối thoát `'system'`.    |
| PERMISSIVE  | `posts`, `comments`, `organizations`, `employees`, `shops`, `products`, `orders`, `notifications`, `disputes` | Các lượt đọc công khai ẩn danh vẫn hoạt động. Chính sách áp dụng cho các caller đã xác thực. |

Một `skipFor` giá trị `'system'` được tích hợp vào mọi chính sách như một
lối thoát hợp lệ cho các migration, background worker, và các
transaction tường minh ở tầng service.

## Bộ đếm permVer {#permver-counter}

Khóa Redis `perm-v:{userId}` được tăng giá trị bởi bất kỳ luồng mã nguồn nào
làm thay đổi tập quyền hiệu lực của người dùng:

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

Các điểm tăng bộ đếm (production):

| Thay đổi                                          | Bên gọi                                           |
|---------------------------------------------------|---------------------------------------------------|
| Thay đổi vai trò nền tảng (`adminUpdateRole`)     | `UsersService.adminUpdateRole`                    |
| Cấp / thu hồi ghi đè quyền nền tảng theo người dùng | `UserPermissionService.{grant,revoke,replaceAll}` |
| Cấp / thu hồi ghi đè quyền tổ chức theo nhân viên | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| Cưỡng chế chuyển quyền sở hữu tổ chức             | `OrganizationsService.forceTransferOwnership`     |

JWT mang bản chụp (snapshot) trong claim `pv`. Invocation wrapper của mỗi backend
tra cứu bộ đếm trực tiếp trên mọi lời gọi —
nếu không khớp ⇒ `PERMISSION_VERSION_STALE` (401) ⇒ thao tác refresh phía client
sẽ cấp một JWT mới với tập quyền mới nhất.

## Fail-open khi Redis gặp sự cố {#redis-fail-open}

Bước kiểm tra permVer hoạt động theo cơ chế best-effort: sự cố Redis ở thao tác GET sẽ rơi về trạng thái
fail-open kèm thẻ log `auth.permver.fail_open`, tương tự như
`auth.session.fail_open` (MED-2). Luồng thu hồi phiên phía DB
vẫn là công tắc ngắt quyền có thẩm quyền cao nhất.

## Xem thêm {#see-also}

- [Ghi đè theo người dùng](./overrides.md) — những hành động nào kích hoạt tăng bộ đếm.
- [Nhật ký kiểm toán](./audit-trail.md) — mọi lần tăng bộ đếm đều được ghi nhật ký kiểm toán
  cùng với thay đổi đã kích hoạt nó.
- Tài liệu gốc của `@kysera/rls` — chi tiết về cách viết schema
  vượt ra ngoài phạm vi cầu nối ở trên.
