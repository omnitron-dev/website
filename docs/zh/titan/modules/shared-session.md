---
id: "zh/titan/modules/shared-session"
slug: "/zh/docs/titan/modules/shared-session"
title: "共享会话认证"
description: "跨后端的实时会话权威校验、吊销机制与一致性授权。"
locale: "zh"
canonicalId: "titan/modules/shared-session"
canonicalSha256: "6b51b71515d38799"
---

# 共享会话认证 {#shared-session-authentication}

`createSharedSessionAuthManager` 通过 `IJWTService` 验证 JWT，并将人工用户凭据绑定到实时会话。应用程序负责登录、持久化、角色词表和会话创建；Titan 负责声明校验与传输层强制执行；[Access](../../auth/access-policy.md) 提供纯策略规则。

## 规范权威源 {#canonical-authority}

当下一个请求必须立即反映已提交的会话、账户或角色权限变更时，请使用此模式。请从同一一致性快照中返回会话和授权信息，切勿根据缓存的 JWT 权限数组重新构造权限。

```ts
import { createSharedSessionAuthManager, type SessionAuthorityLookup }
  from '@omnitron-dev/titan-auth/preset/shared-session';

// Application adapter: one database snapshot, including account status,
// current role grants and any session-specific conditions.
declare const lookup: SessionAuthorityLookup;

const auth = createSharedSessionAuthManager({
  logger,
  jwtService,
  expectedIssuer: 'my-platform',
  sessionAuthority: lookup,
  roleExpander: applicationRoles.expandRoleSet,
});
app.netron.configureAuth(auth);
```

对于不存在或已吊销的主体，`sessionAuthority(sessionId, userId)` 返回 `undefined`；否则返回包含 `userId`、`expiresAt`、`isRevoked`、`roles` 和 `permissions` 的记录，其中也可包含 `activeRefreshTokenId`。账户停用、MFA 证明及角色条件均应在此由应用程序维护的查询逻辑中处理。该预设会校验返回结果，并拒绝主体（subject）与所有者（owner）不匹配的响应。当前的角色和权限将替换对应的 JWT 声明。

数据库或 RPC 故障会返回 503，而绝不会使请求被误判为已认证，也不会错误地断定用户已登出。缺失、已过期或已吊销的会话将被拒绝并返回 401。请勿将令牌和签名材料写入日志。

## 协同后端 {#cooperating-backends}

来自 `@omnitron-dev/titan-auth/preset/session-authority` 的 `SessionAuthorityService` 可将该查询适配到 Netron：

```ts
await app.netron.peer.exposeService(new SessionAuthorityService(lookup));
```

`SessionAuthority.resolve({ sessionId, userId })` **同时**要求具备 `service_role` 和 `sessions.resolve`。它会返回一个不包含承载凭据（bearer credentials）的最小权限快照。消费端需提供一个 `sessionAuthority` 回调，通过其已认证的 Netron 客户端调用此服务。请配置有界的超时截止时间（deadlines），并随应用程序一同释放该客户端。当权威服务不可用时，切勿回退使用过期的授权。

请先于消费端部署权威端节点。为实现高可用，请提供冗余的权威端实例以及适当的数据库故障转移策略。该查询为只读操作，重试次数必须有界。此契约可避免在每个后端重复维护一套账户模式或权限引擎。

## 注册表兼容模式 {#registry-compatibility-mode}

或者，也可以提供带有 `get(key)` 的 `sessionRedis`，以及可选的 `sessionLookup(sessionId)` 用于处理注册表未命中或不可用的情况。该查询返回 `userId`、`expiresAt`、`isRevoked` 以及可选的 `activeRefreshTokenId`。注册表正常命中时不会调用回退查询。

该预设**绝不写入 Redis**。在查询后无条件写入缓存可能会使并发吊销的会话死灰复燃。仅能通过与吊销操作串行化的适配器来恢复条目。注册表模式的时效性取决于该更新协议；若需要立即强制执行已提交状态，请使用规范模式。

## 凭据与过期机制 {#credentials-and-expiry}

人工用户令牌要求包含长度受限的字符串声明 `sub` 和 `sid`，以及有限且未过期的整数 `exp`。任何声明 `service_role` 的人工用户会话都会被拒绝。服务令牌省略 `sid`，且必须通过独立受控的服务凭据流程签发。角色继承无法将人工用户提升至该层级。

Netron 会在调用、属性访问和核心任务执行之前，重新校验基于令牌的持久对端。经过校验的上下文会绑定到该次调用，包括属性的 getter 和 setter。令牌过期时间限定了认证缓存条目的有效期。已准入的调用会保留其快照；敏感写操作还应在事务锁的保护下强制检查所有权及当前权限。

| 选项 | 含义 |
| --- | --- |
| `expectedIssuer` | 默认为 `omnitron`；设为 `null` 可显式禁用签发方校验 |
| `sessionAuthority` | 每次校验均获取实时会话与授权；启用后会绕过注册表模式 |
| `sessionKeyPrefix` | 注册表命名空间；默认为 `omni:session:` |
| `cacheTtl` | 已弃用；此预设从不缓存认证结果 |
| `cnfHmacSecret` | 根据活跃的刷新令牌 ID 校验访问令牌的确认声明 |
| `roleExpander` | 可选的应用程序角色层级结构 |

`IJWTService` 可能会缓存签名验证结果，但实时权威校验是一项独立决策。在规范模式下且配置了密钥时，若存在 `cnf.fp`，则缺少活跃刷新令牌 ID 或该 ID 发生变更都会导致凭据被拒绝。不包含刷新令牌 ID 的旧版注册表条目无法提供此项保障。签发方与校验方必须就绑定密钥和轮换协议达成一致。

## 会话条件 {#session-conditions}

来自 `@omnitron-dev/access/session-policy` 的 `evaluateSessionPolicy` 提供了一个纯评估器，用于评估 `requireMfa`、以分钟为单位的绝对 `maxSessionDuration` 以及带 IANA 时区的 `timeWindows`。请提供原始会话创建时间以及已持久化的 MFA 完成证明——仅注册 MFA 是不够的。请在每次受保护的请求及令牌续期时进行评估；续期令牌不得重置会话存活时间。未知或格式错误的条件将按“默认拒绝（fail-closed）”原则处理。

有关外围生命周期的更多信息，请参阅 [JWT 配置](./auth.mdx)、[RPC 认证](../netron/authentication.md) 和 [令牌签发](../../auth/token-issuance.md)。
