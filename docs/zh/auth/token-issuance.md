---
sidebar_position: 8
id: "zh/auth/token-issuance"
slug: "/zh/docs/auth/token-issuance"
title: "令牌签发与传输方式"
description: "选择签名令牌如何传达到 Netron 客户端，以及服务器如何在后续请求中对其进行验证。"
locale: "zh"
canonicalId: "auth/token-issuance"
canonicalSha256: "a59c08b76f487a0a"
---

# 令牌签发与传输方式 {#token-issuance-transports}

登录成功后令牌去往何处是一个**传输**决策，而非服务决策。无论是将令牌放在响应体中由客户端自行存储，还是放入客户端无法读取的 `HttpOnly` Cookie 中，同一个 `signin` 处理程序都能正常工作。

服务代码负责说明要签发*什么*；配置好的 `ITokenTransport` 则决定*如何*将其送达客户端。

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

对于使用 `@omnitron-dev/titan-auth` 的应用配置，该包还导出了 `createOmniCookieTransport` 和 `createOmniCompositeCookieBearer`，两者均返回 `{ transport, csrf, accessCookieName }`（如果在生产环境中配置了 `secure: false` 会快速失败，并在仅限主机的 HTTPS 生产模式下自动应用 `__Host-` 前缀——`__Host-omni_access` / `__Host-omni_refresh`）。对于非令牌类的辅助 Cookie，请使用 `issueCookie` 和 `clearCookie`；如需在处理程序内部检查传入请求的来源，请使用 `readRequestOrigin`。

## 签发 {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

请按照上述写法在响应体中返回令牌，即使在 Cookie 模式下也是如此。**Cookie 模式会在序列化之前将它们从响应体中剥离**；而 Bearer 模式则会保持响应体原样不变。核心目的在于只编写一次处理程序即可同时适配两种模式——省略响应体中令牌的处理程序无法切换为 Bearer 模式，而省略 `issueTokens` 的处理程序也无法切换为 Cookie 模式。

`issueTokens` 是幂等的：在同一次请求中以最后一次调用为准。

## 清除 {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

Cookie 模式会为每个已注册的 Cookie 下发 `Max-Age=0`。Bearer 模式则为空操作——由客户端自行清除其本地存储。

## 读取回传的 Cookie {#reading-a-cookie-back}

`readRequestCookie(name)` 会从**当前请求的 `Cookie` 请求头**中读取值，当该请求头或指定 Cookie 不存在时返回 `null`。这是服务代码获取客户端未放入请求体中的值的唯一受支持方式：

```typescript
// Note: when using `createOmniCookieTransport()` in HTTPS host-only production
// mode, cookies are prefixed `__Host-omni_refresh` / `__Host-omni_access`.
const refresh =
  request.refreshToken ??
  readRequestCookie('__Host-omni_refresh') ??
  readRequestCookie('omni_refresh');
```

这种回退顺序是刻意设计的。显式传入的请求体值优先，以便同一个处理程序可以服务于 Bearer 客户端；而 Cookie 则用于响应请求体中不携带任何凭证的 Cookie 模式客户端。

## 上下文的获取方式 {#how-the-context-is-found}

这两个辅助函数都使用 `AsyncLocalStorage` 来访问当前请求的元数据，因此 `@Public` 方法**不必**接收框架上下文参数。HTTP 传输层会在每次处理程序调用外层开启该上下文帧。

如果处于此类上下文帧之外——例如单元测试直接调用该辅助函数，或者中间件持有自己的上下文——请显式传入上下文：

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

如果在既没有环境上下文帧又没有显式传入上下文的情况下调用这两个函数中的任何一个，都会直接**抛出异常**并指明这两种解决途径。它不会静默地什么都不做，否则对于登出操作而言，这将导致用户以为会话已经关闭，而实际上并未关闭。

## 传输方式 {#the-transports}

`Netron.tokenTransport` 默认为 `BearerTokenTransport`。

| 传输方式 | `usesCookies` | `extract` 读取位置 | `issue` 写入内容 |
| ----------- | ------------- | ----------------------- | ------------------------------------ |
| `bearer` | `false` | `Authorization` 请求头 | 无——由响应体携带令牌 |
| `cookie` | `true` | `Cookie` 请求头 | `Set-Cookie`，并剥离响应体中的令牌 |
| `composite` | `true`（当任一成员使用 Cookie 时） | 按请求读取 Cookie 或 Bearer | 通过 `isBrowserRequest(req)` 为每个请求选择**唯一**通道：浏览器请求（存在 `Origin` 或 `Sec-Fetch-Site`，或者 `req === undefined`）仅设置 Cookie `Set-Cookie` 并剥离响应体；非浏览器客户端（CLI、移动端、服务间调用）仅返回 Bearer 响应体而不设置 Cookie |

`usesCookies` 并非装饰性属性：**有两个中间件依赖它来决定是否启用**——`createCsrfMiddleware`（CSRF 双重提交检查）和 `createOriginMiddleware`（来源白名单检查）。当它为 `false` 时，这两个中间件都会跳过检查，理由是 Bearer 客户端不会自动附带任何凭证，因此恶意页面无法诱导其执行操作。如果某个传输方式携带了 Cookie 却未声明这一点，就会导致这两项保护在不知不觉中被关闭。

`CompositeTokenTransport` 适用于**在同一个端点上同时通过 Cookie 服务浏览器、通过 Bearer 服务非浏览器客户端（CLI、移动端、后端服务）**的场景——并不适用于迁移现有的浏览器 Bearer 页面（浏览器请求始终会走 Cookie 分支，并从响应体中剥离令牌）。只要任一成员使用 Cookie，它就会报告 `usesCookies: true`，从而保持 CSRF 和来源保护处于激活状态。

## CSRF 防护由两部分组成，且均为可选 {#csrf-is-two-pieces-and-both-are-optional}

Cookie 模式本身不会自动开启 CSRF 防护。必须配置以下两项，且每一项默认均为未配置状态：

1. 在 `CookieTokenTransport` 上配置 `csrf` 管理器，使 `issue()` 在每次登录和刷新时下发一个 CSRF Cookie（与认证 Cookie 不同，该 Cookie 可被客户端 JS 读取），并在登出时清除它；
2. 在服务器上安装 `createCsrfMiddleware(...)`，在受保护的 RPC 上强制执行双重提交验证。

| 传输层 `csrf` | 中间件 | 结果 |
| --- | --- | --- |
| 已设置 | 已安装 | 受保护 |
| 已设置 | 未安装 | 下发了一个无人校验的 CSRF Cookie |
| 未设置 | 已安装 | **所有使用 Cookie 认证的请求均被拒绝**——由于从未下发可供提交的 Cookie，验证总是失败 |
| 未设置 | 未安装 | **没有任何 CSRF 防护**，且没有任何提示 |

第三行会立即明确地失败，这是比较理想的情况。第四行则是需要警惕的情况：在既未配置传输层 `csrf` 也未安装中间件的情况下，Cookie 模式部署表面上运行完美，直到有人将恶意页面指向它。

中间件自身的判定采用故障关闭（fail-closed）策略，其中有两个配置细节必须显式连接好：

1. **在生产环境中匹配 `accessCookieName`（同时适用于 CSRF 和 Origin 中间件）：**
   `createCsrfMiddleware` 和 `createOriginMiddleware` 默认都将 `accessCookieName` 设为 `'omni_access'`，而 `createOmniCookieTransport()` 和 `createOmniCompositeCookieBearer()` 在 HTTPS 仅限主机的生产模式下会为 Cookie 加上前缀，变成 `'__Host-omni_access'`。如果 `accessCookieName` 与传输层实际设置的 Cookie 名称不匹配，两个中间件都会把每个请求当作无 Cookie 请求处理——**从而静默绕过 CSRF 和 Origin 强制校验**。请务必从工厂函数中解构出 `{ transport, csrf, accessCookieName }`，并将同一个 `accessCookieName` 传入这两个中间件：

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

   `createOriginMiddleware` 接收 `OriginMiddlewareOptions`：
   `allowedOrigins: true | string[]`、`exempt?: string[]`、`accessCookieName?: string`（默认 `'omni_access'`）以及 `alwaysEnforce?: boolean`；当使用 Cookie 认证的浏览器请求缺少 `Origin` 时，它会以故障关闭方式拒绝请求。
2. **显式声明 `exempt`：**`exempt` 默认为 `[]`（默认没有任何方法被豁免）。如果某些未认证但会签发 Cookie 的方法（例如登录、刷新和登出）必须在 CSRF Cookie 存在之前接收请求，请将它们显式列入 `exempt`。

在默认的 `alwaysEnforce: false` 配置下，缺少 `Request` 对象的请求会收到一个空请求头集合（因此也就没有匹配的访问 Cookie），从而与 Bearer 和匿名调用方一样走非 Cookie 旁路；将 `alwaysEnforce: true` 打开后，缺少 `Request` 时会以故障关闭方式返回 `FORBIDDEN` 并记录 `auth.csrf_violation`（包含来源信息但不包含令牌字节）。当存在访问 Cookie（或 `alwaysEnforce: true`）时，验证失败会抛出 `FORBIDDEN`，且仅跳过 Bearer 传输和显式列入 `exempt` 的方法。

## 每种模式对客户端的假设 {#what-each-mode-assumes-of-the-client}

Cookie 模式意味着浏览器持有 JavaScript 无法读取的凭证——`localStorage` 中没有可被窃取的令牌，应用也无需手动附加令牌。作为交换，请求需要 CSRF 防护，因为浏览器现在会自动附带凭证。

Bearer 模式则是相反的权衡：客户端需要负责存储令牌并主动发送请求头，且不需要 CSRF 检查，因为没有任何凭证会被自动附带。
