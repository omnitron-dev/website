---
sidebar_position: 8
id: "zh/titan/recipes/oauth-callback"
slug: "/zh/docs/titan/recipes/oauth-callback"
title: "OAuth 回调"
description: "围绕 Titan 认证原语的应用程序自持 OAuth 状态与会话边界。"
locale: "zh"
canonicalId: "titan/recipes/oauth-callback"
canonicalSha256: "c2f59dd45203e8f3"
---

# OAuth 回调 {#oauth-callback}

Titan 提供了 JWT 验证、签名资源令牌、限流以及存储等基础构建块。它并不实现完整的 OAuth 客户端或一次性 OAuth 状态存储。本页介绍围绕这些原语所需的应用程序边界；仅导入相关模块并不能建立起可用且防重放的登录流程。

## 整体形态 {#shape}

- 生成随机 state 与 PKCE 校验器（verifier）；在授权请求中仅发送质询值（challenge）。
- 将 state 绑定到发起请求的浏览器/会话，并在进行过期检查的同时以原子方式将其消费。
- 在已配置的身份提供方处使用授权码换取令牌；依据该提供方的密钥和声明（claims）验证身份令牌。
- 通过应用程序的会话管理权威（session authority）及选定的 Cookie 策略创建本地会话。

`titan-cache` 不提供原子性的比较并消费（compare-and-consume）API。分别调用 `get` 和 `delete` 存在竞态条件，且无法将请求绑定到特定浏览器。签名资源令牌包含过期时间和唯一 ID，但没有内置的一次性消费存储。

## 架构 {#architecture}

```mermaid
sequenceDiagram
  participant Browser
  participant App
  participant State as Application state store
  participant IDP as Identity provider
  Browser->>App: start login
  App->>State: save state + browser binding + verifier + expiry
  App-->>Browser: provider redirect with state and challenge
  Browser->>IDP: authenticate
  IDP-->>Browser: authorization callback
  Browser->>App: code, state and browser session
  App->>State: atomically validate binding/expiry and consume
  State-->>App: verifier or rejected state
  App->>IDP: exchange code with verifier
  IDP-->>App: provider tokens
  App->>App: verify identity and create local session
  App-->>Browser: session cookie and redirect
```

## 配置 {#setup}

请针对身份提供方实际使用的算法、JWKS URL、签发方（issuer）和受众（audience）配置 JWT 验证器。本地会话所使用的对称密钥并非外部提供方的验证密钥。请勿将同一套验证器配置复用于不相关的签发方或受众。

应用程序还需自行提供具备原子消费能力的权威状态存储、HTTP 路由与 Cookie、提供方配置、令牌交换以及本地会话创建逻辑。当回调请求可能路由到其他副本时，请将状态持久化到共享存储中。LRU 缓存可能会驱逐状态，且无法保证跨副本的一致性消费。

请将限流策略应用到实际的 HTTP/RPC 处理程序上。仅注册 `TitanRateLimitModule` 并不能保护未接入限流的端点。

## 实现 {#implementation}

PKCE 的生成由应用程序代码使用 Node 的加密原语完成：

```typescript
import { createHash, randomBytes } from 'node:crypto';

export function createAuthorizationAttempt() {
  const state = randomBytes(32).toString('base64url');
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  return { state, verifier, challenge };
}
```

以下内容属于**应用程序自持契约**，并非由 Titan 导出：

```typescript
interface OAuthStateStore {
  save(attempt: {
    state: string;
    browserBinding: string;
    verifier: string;
    expiresAt: number;
  }): Promise<void>;
  // One storage operation: verify browser binding and expiry, then consume.
  // Exactly one competing caller may receive a verifier.
  consume(state: string, browserBinding: string): Promise<string | null>;
}
```

请在所选数据库或 Redis 脚本中实现并测试上述原子操作。如果未查找到对应结果，回调应在令牌交换之前即予以拒绝。无论是先调用 `get` 再调用 `delete`，还是使用 `createSignedToken`，均无法实现这一契约。

完成令牌交换后，请在签发本地会话之前验证提供方的身份令牌以及应用程序特定的声明。`JWTService.createSignedToken` 用于对资源载荷（`resourceId`、`resourcePath`、`operation` 及可选的 `transform`）进行签名，它并非通用的登录或会话签发 API。如果应用程序采用引导链接（bootstrap link）方案，则必须额外存储并以原子方式消费其一次性授权凭证。仅靠较短的过期时间并不足以防止重复使用。

## 跨模块集成说明 {#cross-module-wiring-notes}

| 关注点 | 边界职责 |
| --- | --- |
| 状态（State）与 PKCE | 由应用程序生成、绑定浏览器，并在共享存储中设置过期时间与实现原子消费 |
| 提供方 JWT | 使用针对提供方的密钥、签发方和受众配置调用 `JWTService.verify`；完整的 OAuth 客户端行为仍由应用程序代码实现 |
| 状态缓存 | 缓存 TTL 与 `get`/`delete` 操作无法确保一次性使用语义 |
| 签名资源令牌 | 仅提供签名与过期校验，不负责会话创建或防重放 |
| 限流 | 需实际应用到发起授权与回调的处理程序上 |
| 会话（Session） | 由应用程序权威组件验证身份并创建或吊销会话 |
| 刷新令牌（Refresh tokens） | 保存在应用程序受保护的服务端存储中 |

## 生产环境检查清单 {#production-checklist}

- 测试并发回调：确保同一浏览器绑定的状态只能被消费一次。
- 拒绝已过期的状态，以及来自非发起方浏览器/会话的回调请求。
- 在创建本地会话前，验证所选提供方的身份令牌。
- 将重定向 URI 和提供方端点保存在受信任的应用程序配置中。
- 验证在多副本部署及服务重启场景下的回调路由与状态存储可靠性。
- 如果使用了引导授权凭证（bootstrap grants），请将原子消费与防重放拒绝机制与签名验证分开进行独立测试。

## 另请参阅 {#see-also}

- [`titan-auth`](../modules/auth.mdx) — JWT 与签名 URL
- [`titan-cache`](../modules/cache.mdx) — 状态存储
- [`titan-ratelimit`](../modules/ratelimit.mdx) — 保护发起与回调两个端点
- [API 服务栈](./api-service.md) — 用户通过认证后的运行时处理栈
