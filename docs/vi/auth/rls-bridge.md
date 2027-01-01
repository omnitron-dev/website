---
sidebar_position: 4
id: "vi/auth/rls-bridge"
slug: "/vi/docs/auth/rls-bridge"
title: "Cầu nối RLS"
description: "Đề xuất thiết kế để truyền quyền ứng dụng vào chính sách bảo mật cấp dòng (RLS) của PostgreSQL."
locale: "vi"
canonicalId: "auth/rls-bridge"
canonicalSha256: "44ca43323cde0b20"
---

# Cầu nối RLS {#rls-bridge}

:::caution{title="Các primitive có sẵn so với kiến trúc ứng dụng"}
Các primitive cấp thấp của cầu nối RLS **đã được tích hợp sẵn** trong
`@omnitron-dev/titan/netron/auth` và `@omnitron-dev/titan-database/rls`:
`mapAuthToRLSAuthContext`, `mapAuthToRLSContext`, `withAuthRLSContext`,
`withSystemRLSContext`, cùng với `getCurrentRLSAuthContext` (chỉ được export từ
`@omnitron-dev/titan/netron/auth`) và các guard decorator
`@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`,
`@RequirePermission`, `@RequireAdmin`, `@RlsProtected` và `RlsGuardError`
(lưu ý: `@RequireRlsContext({ permissions })` kiểm tra quyền theo kiểu **ANY-of** thông qua
`.some(...)`, khác với `@Auth({ permissions })` của Netron kiểm tra theo kiểu **ALL-of**).
Wrapper ở tầng ứng dụng cấp cao hơn (`createRlsInvocationWrapper`, cơ chế kiểm tra
`permVer` qua Redis, và bộ đẩy `touchUserActivity`) trình bày dưới đây là một
kiến trúc tham chiếu để bạn tự kết hợp trong package xác thực của ứng dụng mình.
:::

Lớp xác thực ở trên kiểm soát quyền gọi **hàm/API**. `@kysera/rls` kiểm soát quyền truy cập
**dòng dữ liệu**. Cả hai sử dụng chung một danh tính — `AuthContext` của người dùng
— được truyền qua cầu nối từ wrapper lời gọi Netron
vào phạm vi AsyncLocalStorage của @kysera RLS.

Trang này trình bày về wrapper, cấu trúc khai báo chính sách, và
cơ chế kiểm tra phiên bản quyền (`permVer`) trên từng yêu cầu dùng chung
hot path của wrapper.

## Wrapper dùng chung {#the-shared-wrapper}

Mỗi backend trong hệ thống (ví dụ: `main`, `accounting`, `storage`,
`messaging`, `analytics`) đều gắn CÙNG một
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
ngay khi Redis có thể được resolve từ DI container; cùng một
client bên dưới đó vừa dùng để tra cứu `permVer` vừa làm
đầu ghi nhận hoạt động của người dùng.

### Hoạt động của người dùng {#user-activity}

Hàm trợ giúp `touchUserActivity` thực hiện một lệnh nguyên tử
`SET omni:activity:dirty:{userId} <iso-now> NX EX 60` — tối đa
một lần ghi Redis cho mỗi người dùng trong mỗi 60 giây, bất kể lưu lượng
yêu cầu trên cả năm backend lớn đến đâu. Một
`UserActivityFlusherService` chuyên trách trong `main` chạy theo chu kỳ 30 giây
để SCAN namespace dirty, cập nhật hàng loạt
`users.last_active_at` bằng câu lệnh UPDATE FROM VALUES được kẹp giá trị qua `GREATEST()`
(tăng đơn điệu và lũy đẳng), sau đó UNLINK các key đó.

Độ trễ tối đa trong trường hợp xấu nhất từ lúc "người dùng thực hiện thao tác" đến lúc "`users.last_active_at`
được cập nhật" là `windowSeconds + flushIntervalMs` ≈ 90 giây.
Không phát sinh thêm lưu lượng RPC giữa các backend — mỗi backend chỉ ghi vào
namespace Redis dùng chung; chỉ có `main` mới đọc.

## Các chính sách RLS {#rls-policies}

Một chính sách là các quy tắc allow/deny/filter theo từng bảng, chạy bên trong
plugin TRƯỚC mỗi câu lệnh SELECT / INSERT / UPDATE / DELETE. Các builder
`defineRLSSchema`, `allow`, `deny`, `filter` là
API thực tế của `@kysera/rls`, được re-export từ
`@omnitron-dev/titan-database/rls`. Hàm điều kiện
nhận vào một `PolicyEvaluationContext`: `ctx.auth` cho danh tính và
`ctx.row` (đọc/cập nhật/xóa) hoặc `ctx.data` (tạo mới) cho bản ghi đang được đánh giá:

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
nạp dữ liệu cho nó từ `AuthContext` của ứng dụng để lớp
CSDL nhìn thấy cùng một danh tính mà các cổng kiểm tra ở phía lời gọi đang kiểm tra.

## Hai tầng plugin STRICT và PERMISSIVE {#strict-vs-permissive-plugin-tiers}

Một instance plugin duy nhất với `allowUnfilteredQueries: true`
trước đây khiến RLS chỉ còn mang tính khuyến nghị. Schema
được tách thành hai tầng thông qua hai instance plugin:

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

| Tầng        | Các bảng                                                                   | Hành vi                                                                  |
|-------------|----------------------------------------------------------------------------|--------------------------------------------------------------------------|
| STRICT      | `audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles` | Truy vấn không có auth context → 0 dòng / bị từ chối. Có lối thoát `'system'`. |
| PERMISSIVE  | `posts`, `comments`, `organizations`, `employees`, `shops`, `products`, `orders`, `notifications`, `disputes` | Truy vấn đọc công khai ẩn danh vẫn hoạt động. Chính sách áp dụng cho người gọi đã xác thực. |

Một `skipFor` dành cho `'system'` được tích hợp sẵn trong mọi chính sách như một
cơ chế ngoại lệ hợp lệ cho các migration, background worker và các
transaction tường minh ở tầng service.

## Bộ đếm permVer {#permver-counter}

Key Redis `perm-v:{userId}` được tăng lên bởi bất kỳ nhánh mã nào
làm thay đổi tập quyền hiệu lực của người dùng:

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

Các điểm tăng bộ đếm (production):

| Thao tác thay đổi                                 | Nơi gọi                                           |
|---------------------------------------------------|---------------------------------------------------|
| Thay đổi vai trò nền tảng (`adminUpdateRole`)     | `UsersService.adminUpdateRole`                    |
| Cấp / thu hồi ghi đè quyền nền tảng theo người dùng | `UserPermissionService.{grant,revoke,replaceAll}` |
| Cấp / thu hồi ghi đè quyền tổ chức theo nhân viên | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| Chuyển giao bắt buộc quyền sở hữu tổ chức        | `OrganizationsService.forceTransferOwnership`     |

JWT mang theo ảnh chụp phiên bản trong claim `pv`. Wrapper lời gọi của mọi backend
đều tra cứu bộ đếm trực tiếp trên mỗi lần gọi —
nếu không khớp ⇒ `PERMISSION_VERSION_STALE` (401) ⇒ quá trình làm mới ở client
sẽ cấp lại JWT mới với tập quyền cập nhật nhất.

## Cơ chế fail-open của Redis {#redis-fail-open}

Việc kiểm tra permVer mang tính nỗ lực tối đa (best-effort): khi Redis gặp sự cố lúc GET, hệ thống sẽ
fail-open kèm thẻ log `auth.permver.fail_open`, tương tự như
`auth.session.fail_open` (MED-2). Nhánh thu hồi phiên (session-revoke) ở phía CSDL
vẫn là công tắc ngắt có thẩm quyền cao nhất.

## Xem thêm {#see-also}

- [Ghi đè theo từng người dùng](./overrides.md) — những thao tác nào kích hoạt tăng bộ đếm.
- [Nhật ký kiểm toán](./audit-trail.md) — mọi lần tăng bộ đếm đều được ghi nhật ký kiểm toán
  cùng với thao tác thay đổi đã kích hoạt nó.
- Tài liệu gốc của `@kysera/rls` — chi tiết về cách viết schema
  ngoài phần cầu nối ở trên.
