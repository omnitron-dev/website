---
id: "zh/titan/modules/rls"
slug: "/zh/docs/titan/modules/rls"
title: "RLS 上下文守卫"
description: "已提供的上下文守卫装饰器、其绕过语义以及与数据库策略之间的边界。"
locale: "zh"
canonicalId: "titan/modules/rls"
canonicalSha256: "b14bb0622e52de14"
---

# RLS 上下文守卫 {#rls-context-guards}

`@omnitron-dev/titan/module/rls` 是守卫装饰器的公共入口点。尽管路径如此，它并未导出可供注册的 `RlsModule`。这些装饰器会直接读取当前的 `@kysera/rls` 上下文。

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

在调用该方法前，请先建立受信任的上下文。由未经验证的请求数据提供的上下文不能作为授权边界。

## 守卫与行为 {#guards-and-behaviour}

| 导出项 | 检查内容 |
| --- | --- |
| `RequireRlsContext(options?)` | 上下文存在，且满足所选的用户、租户、角色和权限要求 |
| `RequireUser()` | 上下文包含用户 |
| `RequireTenant()` | 上下文包含租户 |
| `RequireRole(role)` | 上下文包含用户及指定角色 |
| `RequirePermission(permission)` | 上下文包含用户及指定权限 |
| `RequireAdmin()` | 上下文显式标记为 `auth.isSystem`；仅凭 `admin` 角色字符串不足以通过 |
| `RlsProtected(message?)` | 存在任意 RLS 上下文 |
| `getRlsGuardRequirements(target, key)` | 读取已声明的守卫元数据 |
| `RlsGuardError` | 未满足守卫要求时抛出的错误 |
| `RLS_GUARD_METADATA_KEY` | 包含已声明要求的元数据键 |

`RequireRlsContextOptions` 接受 `requireUser`、`requireTenant`、`roles`、`permissions` 和 `message`。在 `roles` 和 `permissions` 各自内部，实现会接受**任意**匹配项。如果同时提供这两组条件，则每组都必须通过检查。具有 `auth.isSystem` 的受信任上下文**会绕过这些检查**。

该包装器是异步的。请 await 受守卫保护的方法，并对通过和被拒绝的调用同时进行测试。

## 将 Netron 认证桥接到 RLS 上下文 {#bridging-netron-auth-to-rls-context}

`@omnitron-dev/titan/netron/auth`（以及 `@omnitron-dev/titan-database/rls`）导出了运行时辅助函数，用于将已认证的 Netron `AuthContext` 映射到 `@kysera/rls` 执行作用域中：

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

当需要直接获取映射后的 `RLSContext` 对象时，请使用 `mapAuthToRLSContext(auth, options?)`；并将 `withSystemRLSContext` 限制在经过审计的内部任务中使用。

## 三个独立的边界 {#three-separate-boundaries}

1. [RPC 认证](../netron/authentication.md)负责建立身份。
2. 上下文守卫控制方法是否可以在该上下文中执行。
3. [数据库 RLS](./database.mdx) 限制所读取或写入的数据行。

仅凭装饰器本身并不会安装数据库行级策略、开启事务或在远程调用之间传播身份。请在仓储边界处测试租户隔离，包括缺失上下文和跨租户请求的场景。

更广泛的 [RLS 桥接](../../auth/rls-bridge.md)是一项关于组合架构的设计提案。其权限版本与活动追踪扩展独立于这些已提供的守卫之外。
