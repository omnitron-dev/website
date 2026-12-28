---
sidebar_position: 0
id: "zh/auth/index"
slug: "/zh/docs/auth"
title: "身份认证与授权"
description: "查找已实现的访问控制和令牌 API，并探索拟议的应用授权模型。"
locale: "zh"
canonicalId: "auth/index"
canonicalSha256: "6efa25094fd1dfa2"
---

# 身份认证与授权 {#authentication-authorisation}

:::info{title="实现状态"}
[共享访问策略](./access-policy.md)、Titan JWT/会话适配器以及 Netron 授权守卫均已实现。明确标注为“Design RFC”（设计提案）的页面描述了额外的应用架构。当前版本的 Omnitron 守护进程内置了 JWT 签发、会话生命周期管理以及 `admin`、`operator` 和 `viewer` 角色（参见 [services-reference](../omnitron/services-reference.md#omnitronauth--authrpc-servicets) 中的 `OmnitronAuth`）。本组页面介绍更广泛的应用层授权设计。关于守护进程中已实现的角色检查，请参阅[操作员身份认证](../omnitron/auth-rbac.md)。
:::

Titan/Omnitron 的认证与授权体系划分为四个层级。每一层均可独立组合；你可以根据当前的具体需求选择接下来要阅读的页面。

| 如果你需要…                                                | 从这里开始                                |
|----------------------------------------------------------------|-------------------------------------------|
| 在服务端与 UI 之间共享角色和权限 | [共享访问策略](./access-policy.md) |
| 验证 JWT 并解析用户                                | [`@titan-auth` JWT 原语](../titan/modules/auth.mdx)（以及 `./preset/shared-session`、`./preset/session-authority` 和 `./owner-recovery`） |
| 基于角色 / 权限 / 策略控制 RPC 方法的访问             | [`@Auth` 装饰器与 PolicyEngine](../titan/netron/authentication.md) |
| 编写权限字符串（语法、通配符、层级结构）    | [权限](./permissions.md)           |
| 在角色权限之外为单个用户授予权限       | [单用户覆盖](./overrides.md)      |
| 应用基于属性的访问控制条件（时间窗口、MFA、IP）        | [ABAC 条件](./abac-conditions.md)   |
| 将认证上下文映射到 `@kysera/rls` 策略           | [RLS 桥接](./rls-bridge.md)             |
| 记录每一次授权决策以供审计                 | [审计日志](./audit-trail.md)           |
| 向客户端下发令牌——Cookie 或 Bearer，以及 CSRF 防护          | [令牌签发与传输](./token-issuance.md) |
| 理解这四个层级如何协同工作                    | [心智模型](./mental-model.md)         |
| 从 `@RequireRole(...)` 迁移到权限字符串         | [迁移指南：auth v1 → v2](../titan/migrations/auth-1-to-2.md) |

## 首次集成的推荐阅读顺序 {#reading-order-for-first-time-integrators}

1. **[心智模型](./mental-model.md)** — 一页篇幅、一张图表，说明角色 / 权限 / 条件 / RLS 如何组合生效。
2. **[权限](./permissions.md)** — 语法规范、通配符以及层级前缀授权。通读一次，随时查阅。
3. **[`@titan-auth`](../titan/modules/auth.mdx)** — 配置 JWT 验证器与 `@Auth` 装饰器。
4. **[ABAC 条件](./abac-conditions.md)** — 当你需要超越角色和权限的精细控制（如访问时段、MFA 增强认证、请求 IP、特性开关）时阅读。
5. **[RLS 桥接](./rls-bridge.md)** — 当你的访问控制还需要下沉到数据库层执行时阅读。
6. **[审计日志](./audit-trail.md)** — 当你需要在事后证明某项授权决策是如何做出的时阅读。

每个页面均链接回 [`recipes/api-service`](../titan/recipes/api-service.md) 和 [`recipes/multi-tenant-saas`](../titan/recipes/multi-tenant-saas.md) 中的可运行示例。
