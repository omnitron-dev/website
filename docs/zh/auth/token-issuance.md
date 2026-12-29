---
sidebar_position: 8
id: "zh/auth/token-issuance"
slug: "/zh/docs/auth/token-issuance"
title: "令牌签发与传输层"
description: "选择已签名令牌如何传递到 Netron 客户端，以及服务端如何在后续请求中对其进行验证。"
locale: "zh"
canonicalId: "auth/token-issuance"
canonicalSha256: "e2772e10970507c0"
---

# 令牌签发与传输层 {#token-issuance-transports}

登录成功后令牌去往何处是一个**传输层**决策，而非服务层决策。无论是将令牌放在响应体中由客户端自行存储，还是放在客户端无法读取的 `HttpOnly` Cookie 中，同一个 `signin` 处理程序都能正常工作。

服务代码只需说明要签发*什么*；具体*如何*传递给客户端，则由所配置的 `ITokenTransport` 决定。

```typescript
import {
  issueTokens,
  clearTokens,
  issueCookie,
  clearCookie,
  readRequestCookie,
  readRequestOrigin,
  createCsrfMiddleware,
  createOriginMiddleware,
} from '@omnitron-dev/titan/netron/auth';
```

对于使用 `@omnitron-dev/titan-auth` 的应用配置，该包还导出了 `createOmniCookieTransport` 和 `createOmniCompositeCookieBearer`，两者均返回 `{ transport, csrf, accessCookieName }`（如果在生产环境中配置了 `secure: false` 会快速失败，并在仅限主机的 HTTPS 生产模式下自动应用 `__Host-` 前缀——即 `__Host-omni_access` / `__Host-omni_refresh`）。对于非令牌类的辅助 Cookie，请使用 `issueCookie` 和 `clearCookie`；如需在处理程序内部检查传入请求的来源（origin），请使用 `readRequestOrigin`。

## 签发令牌 {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

即使在 Cookie 模式下，也要如上所示在响应体中返回令牌。**Cookie 模式会在序列化之前将它们从响应体中剥离**；而 Bearer 模式则会原样保留响应体。这样做正是为了只需编写一次处理程序即可同时兼容两种模式——如果处理程序省略了响应体中的令牌，就无法切换到 Bearer 模式；如果省略了 `issueTokens`，就无法切换到 Cookie 模式。

`issueTokens` 是幂等的：在同一次请求中以最后一次调用为准。

## 清除令牌 {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

Cookie 模式会为每个已注册的 Cookie 下发 `Max-Age=0`。Bearer 模式则是空操作——由客户端自行清理存储。

## 回读 Cookie {#reading-a-cookie-back}

`readRequestCookie(name)` 会从**当前请求的 `Cookie` 请求头**中读取值；当该请求头或指定 Cookie 不存在时，返回 `null`。这是服务代码获取客户端未放入请求体中的值的唯一受支持方式：

```typescript
// Note: when using `createOmniCookieTransport()` in HTTPS host-only production
// mode, cookies are prefixed `__Host-omni_refresh` / `__Host-omni_access`.
const refresh =
  request.refreshToken ??
  readRequestCookie('__Host-omni_refresh') ??
  readRequestCookie('omni_refresh');
```

这种回退顺序是有意设计的。显式传入的请求体值优先，以便同一处理程序能够服务于 Bearer 客户端；当采用 Cookie 模式的客户端请求体中不携带该值时，则由 Cookie 提供相应的值。

## 上下文的获取方式 {#how-the-context-is-found}

这两个辅助函数都使用 `AsyncLocalStorage` 来获取当前请求的元数据，因此 `@Public` 方法**无需**显式接收框架上下文参数。HTTP 传输层会在每次调用处理程序前后自动开启这一作用域。

在没有这种作用域的环境中——例如直接调用辅助函数的单元测试，或持有自身上下文的中间件——请显式传入上下文：

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

在既无环境作用域又未显式传入上下文的情况下调用这两个函数中的任何一个，都会直接**抛出异常**，并指明上述两种解决方式。它们不会静默地什么都不做，否则在退出登录场景下，用户会误以为会话已关闭而实际上并未关闭。

## 传输方式 {#the-transports}

`Netron.tokenTransport` 默认使用 `BearerTokenTransport`。

| 传输方式 | `usesCookies` | `extract` 读取来源 | `issue` 写入内容 |
| ----------- | ------------- | ----------------------- | ------------------------------------ |
| `bearer` | `false` | `Authorization` 请求头 | 无——由响应体携带令牌 |
| `cookie` | `true` | `Cookie` 请求头 | `Set-Cookie`，并从响应体中剥离令牌 |
| `composite` | `true`（当任意成员使用 Cookie 时） | 按请求读取 Cookie 或 Bearer | 通过 `isBrowserRequest(req)` 为每次请求选择**唯一**通道：浏览器请求（存在 `Origin` 或 `Sec-Fetch-Site`，或 `req === undefined`）仅设置 Cookie `Set-Cookie` 并剥离响应体；非浏览器客户端（CLI、移动端、服务端对服务端）仅在响应体中返回 Bearer 令牌，不设置 Cookie |

`usesCookies` 并非装饰性字段：**有两个中间件依赖它来决定是否启用**——`createCsrfMiddleware`（CSRF 双重提交校验）和 `createOriginMiddleware`（Origin 允许列表校验）。当该字段为 `false` 时，这两个中间件都会跳过校验，原因在于 Bearer 客户端不会自动附带任何凭证，因此恶意页面无法诱导其发起受保护操作。反之，如果一个传输层携带了 Cookie 却未声明 `usesCookies: true`，就会悄无声息地关闭这两项安全防护。

`CompositeTokenTransport` 适用于**在同一端点上通过 Cookie 服务浏览器、同时通过 Bearer 服务非浏览器客户端（CLI、移动端、后端服务）**的场景——而不应用于迁移现有的浏览器 Bearer 页面（浏览器请求始终会走 Cookie 分支，且响应体中的令牌会被剥离）。只要任意成员使用了 Cookie，它就会报告 `usesCookies: true`，从而确保 CSRF 和 Origin 防护始终处于激活状态。

## CSRF 防护由两部分组成，且均为可选 {#csrf-is-two-pieces-and-both-are-optional}

Cookie 模式本身并不会自动开启 CSRF 防护。需要显式配置以下两项，且两者默认均未开启：

1. 在 `CookieTokenTransport` 上配置 `csrf` 管理器，使 `issue()` 在每次登录和刷新令牌时下发一个 CSRF Cookie（与认证 Cookie 不同，客户端 JS 可读取该 Cookie），并在退出登录时将其清除；
2. 在服务端安装 `createCsrfMiddleware(...)`，对受保护的 RPC 强制执行双重提交校验。

| 传输层 `csrf` | 中间件 | 结果 |
| --- | --- | --- |
| 已配置 | 已安装 | 受保护 |
| 已配置 | 未安装 | 下发了 CSRF Cookie，但无人校验 |
| 未配置 | 已安装 | **所有基于 Cookie 认证的请求都会被拒绝**——由于从未下发过可用于提交的 Cookie，校验必然失败 |
| 未配置 | 未安装 | **无任何 CSRF 防护**，且没有任何提示 |

第三行会立即以显式报错的方式失败，这是相对安全的失败情况。真正需要警惕的是第四行：在既未配置 `csrf` 也未安装中间件的情况下，Cookie 模式的部署看似一切正常，直到有人用恶意页面向其发起请求。

中间件自身的判断策略是默认拒绝（fail-closed），但有两处配置细节必须显式衔接好：

1. **在生产环境中保持 `accessCookieName` 一致（同时适用于 CSRF 和 Origin 中间件）：**
   `createCsrfMiddleware` 和 `createOriginMiddleware` 的 `accessCookieName` 默认值都是 `'omni_access'`，而 `createOmniCookieTransport()` 与 `createOmniCompositeCookieBearer()` 在仅限主机的 HTTPS 生产模式下会将 Cookie 前缀设为 `'__Host-omni_access'`。如果 `accessCookieName` 与传输层实际设置的 Cookie 名称不匹配，两个中间件都会将所有请求视为不带 Cookie 的请求——**从而静默绕过 CSRF 和 Origin 校验**。请务必从工厂函数中解构 `{ transport, csrf, accessCookieName }`，并将同一个 `accessCookieName` 传入这两个中间件：

   ```typescript
   import { createOmniCookieTransport } from '@omnitron-dev/titan-auth';
   import { createCsrfMiddleware, createOriginMiddleware } from '@omnitron-dev/titan/netron/auth';

   const { transport, csrf, accessCookieName } = createOmniCookieTransport({
     secure: true,
   });

   const csrfMiddleware = createCsrfMiddleware({
     csrf: csrf!,
     accessCookieName,
     exempt: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
   });
   const originMiddleware = createOriginMiddleware({
     allowedOrigins: ['https://app.example.com'],
     accessCookieName,
     exempt: ['auth@1.0.0.signin'],
   });
   ```

   `createOriginMiddleware` 接受 `OriginMiddlewareOptions`：
   `allowedOrigins: true | string[]`、`exempt?: string[]`、`accessCookieName?: string`（默认 `'omni_access'`）以及 `alwaysEnforce?: boolean`；当基于 Cookie 认证的浏览器请求缺少 `Origin` 时，它会执行默认拒绝（fail closed）。
2. **显式声明 `exempt`：** `exempt` 默认为 `[]`（默认没有任何方法被豁免）。如果某些未认证但会签发 Cookie 的方法（例如登录、刷新和退出登录）需要在 CSRF Cookie 尚不存在时接收请求，请将它们显式列入 `exempt`。

对于缺少 `Request` 对象的请求，中间件会使用空请求头集合而非直接放行；校验失败时会抛出 `FORBIDDEN`，并记录带有请求来源（origin）且不包含令牌字节的 `auth.csrf_violation` 日志。它仅跳过 Bearer 传输层、显式列入 `exempt` 的方法，以及未携带匹配访问 Cookie 的请求（Bearer 调用方或匿名调用方）。

## 各模式对客户端的假设 {#what-each-mode-assumes-of-the-client}

Cookie 模式意味着由浏览器持有 JavaScript 无法读取的凭证——`localStorage` 中没有可供窃取的令牌，应用也无需手动附加令牌。作为交换，请求需要 CSRF 防护，因为此时浏览器会自动附带凭证。

Bearer 模式则是相反的权衡：客户端自行负责存储令牌并在请求头中发送，由于没有任何凭证会被自动附带，因此不需要进行 CSRF 校验。
