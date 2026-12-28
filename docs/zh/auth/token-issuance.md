---
sidebar_position: 8
id: "zh/auth/token-issuance"
slug: "/zh/docs/auth/token-issuance"
title: "令牌签发与传输"
description: "选择签名令牌如何到达 Netron 客户端，以及服务器如何在后续请求中对其进行验证。"
locale: "zh"
canonicalId: "auth/token-issuance"
canonicalSha256: "0ee3ed5b01221e26"
---

# 令牌签发与传输 {#token-issuance-transports}

登录成功后令牌的去向取决于**传输层（transport）**决策，而非服务层决策。无论是将令牌放在响应体中交由客户端自行存储，还是放入客户端不可见的 `HttpOnly` Cookie 中，同一个 `signin` 处理函数都能正常工作。

服务代码负责决定*签发什么*；配置好的 `ITokenTransport` 决定*如何*将其送达客户端。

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

对于使用 `@omnitron-dev/titan-auth` 的应用配置，该包还导出了 `createOmniCookieTransport` 和 `createOmniCompositeCookieBearer`（如果在生产环境中配置了 `secure: false`，它们会快速失败，并在仅限主机的 HTTPS 生产模式下自动应用 `__Host-` 前缀——即 `__Host-omni_access` / `__Host-omni_refresh`）。对于非令牌类的辅助 Cookie，请使用 `issueCookie` 和 `clearCookie`；如需在处理函数内部检查传入请求的来源（origin），请使用 `readRequestOrigin`。

## 签发 {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

即使在 Cookie 模式下，也请按上述方式在响应体中返回令牌。**Cookie 模式会在序列化之前将它们从响应体中剥离**；Bearer 模式则会原封不动地保留响应体。这样做的目的就是让处理函数只需编写一次即可同时适配两种模式——如果处理函数省略了响应体中的令牌，就无法切换到 Bearer 模式；如果省略了 `issueTokens`，就无法切换到 Cookie 模式。

`issueTokens` 是幂等的：在同一次请求中以最后一次调用为准。

## 清除 {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

Cookie 模式会为每个已注册的 Cookie 下发 `Max-Age=0`。Bearer 模式则是空操作——客户端需自行清理本地存储。

## 读回 Cookie {#reading-a-cookie-back}

`readRequestCookie(name)` 会从**当前请求的 `Cookie` 请求头**中读取值，当该请求头或指定 Cookie 不存在时返回 `null`。这是服务代码获取客户端未放入请求体的值的唯一受支持方式：

```typescript
// Note: when using `createOmniCookieTransport()` in HTTPS host-only production
// mode, cookies are prefixed `__Host-omni_refresh` / `__Host-omni_access`.
const refresh =
  request.refreshToken ??
  readRequestCookie('__Host-omni_refresh') ??
  readRequestCookie('omni_refresh');
```

这种回退顺序是有意设计的。显式的请求体值优先，从而使同一个处理函数可以服务于 Bearer 客户端；当请求体不携带任何内容时，则由 Cookie 为 Cookie 模式的客户端提供对应的值。

## 如何查找上下文 {#how-the-context-is-found}

这两个辅助函数都使用 `AsyncLocalStorage` 来获取当前请求的元数据，因此 `@Public` 方法**无需**接收框架上下文参数。HTTP 传输层会在每次调用处理函数时建立该执行帧。

在此类执行帧之外（例如直接调用辅助函数的单元测试，或持有自身上下文的中间件），请显式传入上下文：

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

在既没有环境执行帧又没有显式上下文的情况下调用其中任何一个函数都会**抛出异常**，并在错误信息中指明上述两种解决途径。它不会静默地什么都不做——因为如果静默忽略了退出登录操作，会导致用户以为会话已经关闭，而实际上并未关闭。

## 传输方式 {#the-transports}

`Netron.tokenTransport` 默认为 `BearerTokenTransport`。

| 传输方式    | `usesCookies` | `extract` 读取来源      | `issue` 写入内容                     |
| ----------- | ------------- | ----------------------- | ------------------------------------ |
| `bearer`    | `false`       | `Authorization` 请求头  | 无——由响应体携带令牌                 |
| `cookie`    | `true`        | `Cookie` 请求头         | 写入 `Set-Cookie`，并剥离响应体中的令牌 |
| `composite` | `true`（当任一成员使用 Cookie 时） | 按请求选择 Cookie 或 Bearer | 通过 `isBrowserRequest(req)` 为每次请求选择**单一**通道：浏览器请求（存在 `Origin` 或 `Sec-Fetch-Site`，或 `req === undefined`）仅下发 Cookie 的 `Set-Cookie` 并剥离响应体；非浏览器客户端（CLI、移动端、服务端对服务端）仅通过响应体返回 Bearer 令牌，不下发 Cookie |

`usesCookies` 并非装饰性标记：**有两个中间件依赖它进行开关控制**——`createCsrfMiddleware`（CSRF 双重提交校验）和 `createOriginMiddleware`（来源白名单校验）。当其为 `false` 时，这两个中间件都会跳过校验，原因在于 Bearer 客户端不会自动附加任何凭据，因此恶意页面无法诱导其发起有效操作。如果某个传输方式携带了 Cookie 却未声明 `usesCookies: true`，就会在无声无息中同时关闭这两项防护。

`CompositeTokenTransport` 适用于**在同一端点上通过 Cookie 服务浏览器、同时通过 Bearer 服务非浏览器客户端（CLI、移动端、后端服务）**的场景——而不适用于迁移现有的浏览器 Bearer 页面（浏览器请求始终会走 Cookie 分支，且响应体中的令牌会被剥离）。只要任意成员使用 Cookie，它就会报告 `usesCookies: true`，以确保 CSRF 和来源防护保持启用。

## CSRF 防护由两部分组成，且均为可选 {#csrf-is-two-pieces-and-both-are-optional}

Cookie 模式本身并不会自动开启 CSRF 防护。必须配置以下两项，且两者默认均未配置：

1. 在 `CookieTokenTransport` 上配置 `csrf` 管理器，使 `issue()` 在每次登录和刷新时下发一个 CSRF Cookie（与认证 Cookie 不同，该 Cookie 可被客户端 JS 读取），并在退出登录时将其清除；
2. 在服务端安装 `createCsrfMiddleware(...)`，对受保护的 RPC 强制执行双重提交校验。

| 传输层 `csrf` | 中间件 | 结果 |
| --- | --- | --- |
| 已配置 | 已安装 | 受保护 |
| 已配置 | 未安装 | 下发了一个无人校验的 CSRF Cookie |
| 未配置 | 已安装 | **所有通过 Cookie 认证的请求都会被拒绝**——因为从未签发可供提交的 CSRF Cookie，校验必然失败 |
| 未配置 | 未安装 | **没有任何 CSRF 防护**，且没有任何提示 |

第三行会立即以显式失败暴露问题，这是比较理想的情况。第四行则是需要警惕的陷阱：在两项都未配置的情况下，Cookie 模式的部署在平时表现完全正常，直到有人将恶意页面指向它时才会出事。

该中间件自身的决策采用故障关闭（fail-closed）原则，但有两项配置细节必须显式对接：

1. **在生产环境中匹配 `accessCookieName`：** `createCsrfMiddleware` 默认将 `accessCookieName` 设为 `'omni_access'`，而 `createOmniCookieTransport()` 在仅限主机的 HTTPS 生产模式下会为 Cookie 添加前缀，变成 `'__Host-omni_access'`。如果 `accessCookieName` 与传输层实际设置的 Cookie 名称不一致，`hasAccessCookie` 的求值结果就会为 `false`，中间件会将每个请求都视为无 Cookie 请求——**从而在每次请求上静默绕过 CSRF 校验**。请务必将传输层确切的访问 Cookie 名称传入 `createCsrfMiddleware({ accessCookieName, ... })`。
2. **显式声明 `exempt`：** `exempt` 默认为 `[]`（默认没有任何方法被豁免）。对于在 CSRF Cookie 存在之前就必须接受请求的未认证且会签发 Cookie 的方法（例如登录、刷新和退出登录），请显式将其列入豁免列表。

缺少 `Request` 对象的请求会得到一个空的请求头集合，而不是直接绕过校验；校验失败会抛出 `FORBIDDEN` 异常并记录 `auth.csrf_violation` 日志（其中仅包含来源信息，不含令牌字节）。该中间件仅跳过 Bearer 传输、显式列入 `exempt` 的方法，以及未携带匹配访问 Cookie 的请求（即 Bearer 调用方或匿名调用方）。

## 每种模式对客户端的假设 {#what-each-mode-assumes-of-the-client}

Cookie 模式意味着浏览器持有 JavaScript 无法读取的凭据——`localStorage` 中没有可被窃取的令牌，应用也无需手动附加令牌。作为交换，请求需要 CSRF 防护，因为此时浏览器会自动随请求附带凭据。

Bearer 模式则是相反的权衡：客户端负责存储令牌并在请求中发送请求头，且由于没有任何凭据会被自动附加，因此不需要进行 CSRF 校验。
