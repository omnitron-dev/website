---
sidebar_position: 8
id: "zh/auth/token-issuance"
slug: "/zh/docs/auth/token-issuance"
title: "令牌签发与传输"
description: "选择已签名令牌如何传递到 Netron 客户端，以及服务器如何在后续请求中对其进行验证。"
locale: "zh"
canonicalId: "auth/token-issuance"
canonicalSha256: "1402fbfac8db168c"
---

# 令牌签发与传输 {#token-issuance-transports}

登录成功后令牌如何传递到客户端是一个**传输层**决策，而非服务层决策。无论令牌是通过响应体由客户端自行存储，还是通过客户端无法读取的 `HttpOnly` Cookie 传输，同一个 `signin` 处理程序都能正常工作。

服务代码决定签发*什么*；配置好的 `ITokenTransport` 决定*如何*将其送达客户端。

```typescript
import { issueTokens, clearTokens, readRequestCookie } from '@omnitron-dev/titan/netron/auth';
```

## 签发 {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

即使在 Cookie 模式下，也应如上所示在响应体中返回令牌。**Cookie 模式会在序列化前将其从响应体中移除**；Bearer 模式则会原样保留响应体。这样只需编写一次处理程序即可同时兼容两种模式——如果省略响应体中的令牌，就无法切换到 Bearer 模式；如果省略 `issueTokens`，就无法切换到 Cookie 模式。

`issueTokens` 是幂等的：同一次请求中的最后一次调用生效。

## 清除 {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

Cookie 模式会为每个已注册的 Cookie 下发 `Max-Age=0`。Bearer 模式则不执行任何操作——由客户端自行清理其本地存储。

## 回读 Cookie {#reading-a-cookie-back}

`readRequestCookie(name)` 会从**当前请求的 `Cookie` 请求头**中读取指定值，若该请求头或对应 Cookie 不存在则返回 `null`。这是服务代码获取客户端未放入请求体中的值的唯一受支持方式：

```typescript
const refresh = request.refreshToken ?? readRequestCookie('omni_refresh');
```

这种回退顺序是刻意设计的。显式的请求体值优先，从而使同一个处理程序能够服务 Bearer 客户端；而在 Cookie 模式下，当客户端请求体中不携带任何内容时，则由 Cookie 提供该值。

## 上下文查找方式 {#how-the-context-is-found}

这两个辅助函数都使用 `AsyncLocalStorage` 来访问当前请求的元数据，因此 `@Public` 方法**无需**接收框架上下文参数。HTTP 传输层会在每次调用处理程序时开启该上下文帧。

如果处于此类上下文帧之外——例如单元测试直接调用该辅助函数，或中间件自行持有上下文——请显式传入上下文：

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

如果在既无环境上下文帧又未显式传入上下文的情况下调用这两个函数中的任何一个，都会**抛出异常**，并指明上述两种解决方式。它不会静默地什么都不做——否则在退出登录场景下，用户会误以为会话已经关闭。

## 传输方式 {#the-transports}

`Netron.tokenTransport` 默认为 `BearerTokenTransport`。

| 传输方式    | `usesCookies` | `extract` 读取         | `issue` 写入                         |
| ----------- | ------------- | ---------------------- | ------------------------------------ |
| `bearer`    | `false`       | `Authorization` 请求头 | 无——由响应体携带令牌                 |
| `cookie`    | `true`        | `Cookie` 请求头        | `Set-Cookie`，并移除响应体中的令牌   |
| `composite` | 任一启用即为 true | 按顺序读取两者       | 委托处理                             |

`usesCookies` 并非装饰性属性：**有两个中间件依赖它进行门控**——CSRF 双重提交校验和来源（Origin）校验。当该属性为 `false` 时，两者都会跳过，原因在于 Bearer 客户端不会自动附加任何凭据，因此无法被恶意页面诱导发起操作。如果某个传输方式携带了 Cookie 却未声明该属性，就会在无声无息中同时关闭这两项防护。

`composite` 用于迁移过渡：在客户端迁移期间同时接受两种方式，之后再去掉其中一种。只要任一成员的 `usesCookies` 为 `true`，它就会报告为 `true`，从而确保在整个迁移窗口期内持续启用 CSRF 校验，而不仅限于其中需要校验的那一半。

## CSRF 防护由两部分组成，且均为可选 {#csrf-is-two-pieces-and-both-are-optional}

Cookie 模式本身并不会自动开启 CSRF 防护。必须配置以下两项，且每项默认均为未配置状态：

1. 在 `CookieTokenTransport` 上配置 `csrf` 管理器，使 `issue()` 在每次登录和刷新时签发一个 CSRF Cookie（与认证 Cookie 不同，该 Cookie 可被客户端 JS 读取），并在退出登录时将其清除；
2. 在服务端安装 `createCsrfMiddleware(...)`，用于在受保护的 RPC 上强制执行双重提交校验。

| 传输方式 `csrf` | 中间件 | 结果 |
| --- | --- | --- |
| 已配置 | 已安装 | 受保护 |
| 已配置 | 未安装 | 生成了无人校验的 CSRF Cookie |
| 未配置 | 已安装 | **所有基于 Cookie 认证的请求均被拒绝**——从未签发可用于提交的 Cookie，因此验证总是失败 |
| 未配置 | 未安装 | **无 CSRF 防护**，且没有任何提示 |

第三行配置会立即以显式报错的方式失败，这是理想的安全表现。第四行则是需要警惕的情况：在既未配置 `csrf` 又未安装中间件的 Cookie 模式部署中，系统在平时表现完全正常，直到有人将恶意页面指向它时才会暴露风险。

该中间件自身的各项决策均采用失效关闭（fail-closed）策略。如果请求的 `Request` 对象缺失，它不会绕过校验，而是将其视为空请求头集合；验证失败时会抛出 `FORBIDDEN`，并记录包含来源但无令牌字节内容的 `auth.csrf_violation` 日志。它仅在不可能适用 CSRF 的场景下跳过校验：Bearer 传输方式、豁免列表（登录、刷新、退出登录——这些调用尚未持有 Cookie），以及完全未携带访问 Cookie 的请求（即 Bearer 请求或匿名请求）。

## 各模式对客户端的前提假设 {#what-each-mode-assumes-of-the-client}

Cookie 模式意味着由浏览器保存 JavaScript 无法读取的凭据——`localStorage` 中没有可被窃取的令牌，应用也无需手动附加令牌。作为交换，请求需要启用 CSRF 防护，因为此时浏览器会自动随请求附加凭据。

Bearer 模式则是相反的权衡：由客户端负责存储并发送请求头，且无需 CSRF 校验，因为没有任何凭据会被自动附加。
