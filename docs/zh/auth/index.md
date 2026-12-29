---
sidebar_position: 0
id: "zh/auth/index"
slug: "/zh/docs/auth"
title: "认证与授权"
description: "查找已实现的访问与令牌 API，并进一步探索拟议的应用授权模型。"
locale: "zh"
canonicalId: "auth/index"
canonicalSha256: "fbae63ebf0100013"
---

# 认证与授权 {#authentication-authorisation}

:::info{title="实现状态"}
[共享访问策略](./access-policy.md)、Titan JWT/会话适配器以及 Netron 授权门控均已实现。明确标注为 Design RFC 的页面描述了额外的应用架构设计。当前的 Omnitron 守护进程内置了 JWT 签发、会话生命周期管理以及 `admin`、`operator` 和 `viewer` 角色（参见[服务参考](../omnitron/services-reference.md#omnitronauth--authrpc-servicets)中的 `OmnitronAuth`）。本系列页面描述的是更广泛的应用授权设计。有关已实现的守护进程角色检查，请参阅[操作员认证](../omnitron/auth-rbac.md)。
:::

Titan/Omnitron 的认证与授权体系划分为四个层次。每个层次均可独立组合；你可以根据自己要完成的目标选择接下来要阅读的页面。

| 如果你想要……                                                   | 从这里开始                                |
|----------------------------------------------------------------|-------------------------------------------|
| 在服务端与 UI 之间共享角色和权限                               | [共享访问策略](./access-policy.md)        |
| 验证 JWT 并解析用户                                            | [`@titan-auth` JWT 原语](../titan/modules/auth.mdx)（外加 `./preset/shared-session`、`./preset/session-authority` — 由 `service_role` + `sessions.resolve` 门控的 `SessionAuthorityService` — 以及用于离线恢复码/通行密钥恢复的 `./owner-recovery`） |
| 基于角色 / 权限 / 策略对 RPC 方法进行门控                      | [`@Auth` 装饰器与 PolicyEngine](../titan/netron/authentication.md) |
| 编写权限字符串（语法、通配符、层级结构）                       | [权限](./permissions.md)                  |
| 在用户已有角色的基础上为单个用户授予额外权限                   | [单用户覆盖](./overrides.md)              |
| 应用基于属性的条件（时间窗口、MFA、IP）                        | [ABAC 条件](./abac-conditions.md)         |
| 将认证上下文映射到 `@kysera/rls` 策略                          | [RLS 桥接](./rls-bridge.md)               |
| 捕获每一次授权决策以供审计                                     | [审计日志](./audit-trail.md)              |
| 将令牌传递到客户端 —— Cookie 或 Bearer，以及 CSRF 防护         | [令牌签发与传输](./token-issuance.md)     |
| 了解这四个层次如何协同工作                                     | [心智模型](./mental-model.md)             |
| 从 `@RequireRole(...)` 迁移到权限字符串                        | [迁移指南：auth v1 → v2](../titan/migrations/auth-1-to-2.md) |

## 初次集成者的阅读顺序 {#reading-order-for-first-time-integrators}

1. **[心智模型](./mental-model.md)** —— 一页篇幅、一张图表，说明角色 / 权限 / 条件 / RLS 如何组合协同。
2. **[权限](./permissions.md)** —— 语法、通配符与层级前缀授权。通读一次，即可随时查阅。
3. **[`@titan-auth`](../titan/modules/auth.mdx)** —— 配置 JWT 验证器与 `@Auth` 装饰器。
4. **[ABAC 条件](./abac-conditions.md)** —— 当你需要超越角色/权限的门控（如时段限制、MFA 升级认证、请求 IP、功能开关）时阅读。
5. **[RLS 桥接](./rls-bridge.md)** —— 当你的门控同时需要在数据库层面生效时阅读。
6. **[审计日志](./audit-trail.md)** —— 当你需要在事后证明某项决策为何如此做出时阅读。

每个页面都会链接回 [`recipes/api-service`](../titan/recipes/api-service.md) 和 [`recipes/multi-tenant-saas`](../titan/recipes/multi-tenant-saas.md) 中的可运行示例。
