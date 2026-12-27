---
id: "zh/titan/modules/rls"
slug: "/zh/docs/titan/modules/rls"
title: "RLS 上下文守卫"
description: "内置上下文守卫装饰器、其绕过语义以及与数据库策略之间的边界。"
locale: "zh"
canonicalId: "titan/modules/rls"
canonicalSha256: "6810cb8b32351c96"
---

# RLS 上下文守卫 {#rls-context-guards}

`@omnitron-dev/titan/module/rls` 是守卫装饰器的公共入口点。尽管路径如此，它并不会导出用于注册的 `RlsModule`。这些装饰器会直接读取当前的 `@kysera/rls` 上下文。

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

在调用该方法之前，请先建立可信上下文。来自未经验证的请求数据的上下文不构成授权边界。

## 守卫与行为 {#guards-and-behaviour}

| 导出项 | 检查内容 |
| --- | --- |
| `RequireRlsContext(options?)` | 上下文存在，且满足所选的 user、tenant、role 和 permission 要求 |
| `RequireUser()` | 上下文包含 user |
| `RequireTenant()` | 上下文包含 tenant |
| `RequireRole(role)` | 上下文包含 user 且具有指定角色 |
| `RequirePermission(permission)` | 上下文包含 user 且具有指定权限 |
| `RequireAdmin()` | 上下文显式标记为 `auth.isSystem`；仅凭 `admin` 角色字符串并不足够 |
| `RlsProtected(message?)` | 存在任意 RLS 上下文 |
| `getRlsGuardRequirements(target, key)` | 读取已声明的守卫元数据 |
| `RlsGuardError` | 未满足守卫要求时抛出的错误 |
| `RLS_GUARD_METADATA_KEY` | 包含已声明要求的元数据键 |

`RequireRlsContextOptions` 接受 `requireUser`、`requireTenant`、`roles`、`permissions` 和 `message`。在 `roles` 和 `permissions` 内部，实现会接受**任意**匹配项。如果同时提供这两组条件，则每一组都必须通过校验。带有 `auth.isSystem` 的可信上下文会**绕过这些检查**。

该包装器是异步的。请对受守卫保护的方法使用 `await`，并对通过和被拒绝的调用均进行测试。

## 三个独立边界 {#three-separate-boundaries}

1. [RPC 认证](../netron/authentication.md)负责建立身份。
2. 上下文守卫控制方法是否可以在该上下文中执行。
3. [数据库 RLS](./database.mdx)限制所读取或写入的数据行。

仅靠装饰器本身不会安装数据库行级策略、开启事务或在远程调用之间传播身份。请在仓储（repository）边界处测试租户隔离，包括缺少上下文和跨租户请求的场景。

更广泛的 [RLS 桥接](../../auth/rls-bridge.md)是一项用于组合的设计提案。其权限版本控制和活动追踪扩展与这些内置守卫是相互独立的。
