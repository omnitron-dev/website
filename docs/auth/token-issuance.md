---
id: "auth/token-issuance"
slug: "/docs/auth/token-issuance"
title: Token issuance & transports
sidebar_position: 8
description: "Choose how a signed token reaches a Netron client and how the server verifies it on subsequent requests."
---

# Token issuance & transports

Where the tokens go after a successful sign-in is a **transport** decision, not
a service one. The same `signin` handler works whether tokens travel in the
response body for the client to store, or in `HttpOnly` cookies the client
never sees.

Service code says *what* to issue; the configured `ITokenTransport` decides
*how* it reaches the client.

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

For application setups using `@omnitron-dev/titan-auth`, the package also
exports `createOmniCookieTransport` and `createOmniCompositeCookieBearer`, each
returning `{ transport, csrf, accessCookieName }` (failing fast if
`secure: false` is configured in production and automatically applying the
`__Host-` prefix — `__Host-omni_access` / `__Host-omni_refresh` — in host-only
HTTPS production mode). Use `issueCookie` and `clearCookie` for auxiliary
non-token cookies, and `readRequestOrigin` to inspect the incoming request
origin inside handlers.

## Issuing {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

Return the tokens in the body as written above, even in cookie mode. **Cookie
mode strips them from the body before serialisation**; bearer mode leaves the
body untouched. Writing the handler once, for both, is the point — a handler
that omits them cannot be switched to bearer, and one that omits `issueTokens`
cannot be switched to cookies.

`issueTokens` is idempotent: the last call in a request wins.

## Clearing {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

Cookie mode emits `Max-Age=0` for every registered cookie. Bearer mode is a
no-op — the client clears its own storage.

## Reading a cookie back {#reading-a-cookie-back}

`readRequestCookie(name)` reads from the **current request's `Cookie` header**
and returns `null` when the header, or that cookie, is absent. It is the only
supported way for service code to see a value the client never put in the body:

```typescript
// Note: when using `createOmniCookieTransport()` in HTTPS host-only production
// mode, cookies are prefixed `__Host-omni_refresh` / `__Host-omni_access`.
const refresh =
  request.refreshToken ??
  readRequestCookie('__Host-omni_refresh') ??
  readRequestCookie('omni_refresh');
```

That fallback order is deliberate. An explicit body value wins so the same
handler serves a bearer client; the cookie answers for a cookie-mode client
whose body carries nothing.

## How the context is found {#how-the-context-is-found}

Both helpers use `AsyncLocalStorage` to reach the current request's metadata,
so a `@Public` method does **not** have to accept a framework context argument.
The HTTP transport opens that frame around every handler invocation.

Outside such a frame — a unit test calling the helper directly, or middleware
holding its own context — pass the context explicitly:

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

Calling either with no ambient frame and no explicit context **throws**, naming
the two ways out. It does not silently do nothing, which for a sign-out would
mean a session the user believes is closed.

## The transports {#the-transports}

`Netron.tokenTransport` defaults to `BearerTokenTransport`.

| Transport   | `usesCookies` | `extract` reads         | `issue` writes                       |
| ----------- | ------------- | ----------------------- | ------------------------------------ |
| `bearer`    | `false`       | `Authorization` header  | nothing — the body carries the tokens |
| `cookie`    | `true`        | the `Cookie` header     | `Set-Cookie`, and strips the body     |
| `composite` | `true` (when any member uses cookies) | cookie or bearer per request | selects **one** channel per request via `isBrowserRequest(req)`: browser requests (`Origin` or `Sec-Fetch-Site` present, or `req === undefined`) get cookie `Set-Cookie` only with body stripped; non-browser clients (CLI, mobile, server-to-server) get bearer body only with no cookies |

`usesCookies` is not decoration: **two middlewares gate on it** —
`createCsrfMiddleware` (CSRF double-submit check) and
`createOriginMiddleware` (origin allowlist check). Both skip when it is false,
on the reasoning that a bearer client attaches nothing automatically and so
cannot be made to act by a hostile page. A transport that carries cookies
without declaring it would therefore turn off both protections in silence.

`CompositeTokenTransport` is for serving **browsers over cookies and
non-browser clients (CLI, mobile, services) over bearer on the same endpoint** —
not for migrating an existing browser bearer page (browser requests always take
the cookie branch and have tokens stripped from the response body). It reports
`usesCookies: true` whenever any member uses cookies so CSRF and origin
protections stay active.

## CSRF is two pieces, and both are optional {#csrf-is-two-pieces-and-both-are-optional}

Cookie mode does not turn CSRF protection on by itself. Two things have to be
configured, and each defaults to absent:

1. a `csrf` manager on `CookieTokenTransport`, which makes `issue()` emit a
   CSRF cookie (readable by client JS, unlike the auth cookies) on every
   sign-in and refresh, and clear it on sign-out;
2. `createCsrfMiddleware(...)` installed on the server, which enforces
   double-submit on protected RPCs.

| transport `csrf` | middleware | result |
| --- | --- | --- |
| set | installed | protected |
| set | absent | a CSRF cookie nobody checks |
| absent | installed | **every cookie-authenticated request rejected** — no cookie is ever issued to submit, so verification always fails |
| absent | absent | **no CSRF protection**, and nothing says so |

The third row fails loudly and immediately, which is the good case. The fourth
is the one to watch: a cookie-mode deployment with neither piece behaves
perfectly until somebody points a hostile page at it.

The middleware's own decisions are fail-closed, with two configuration details
you must wire explicitly:

1. **Match `accessCookieName` in production (for both CSRF and Origin middleware):**
   both `createCsrfMiddleware` and `createOriginMiddleware` default
   `accessCookieName` to `'omni_access'`, whereas `createOmniCookieTransport()`
   and `createOmniCompositeCookieBearer()` prefix the cookie as
   `'__Host-omni_access'` in HTTPS host-only production mode. If
   `accessCookieName` does not match the cookie your transport actually sets,
   both middlewares treat every request as cookie-less — **silently bypassing
   both CSRF and Origin enforcement**. Always destructure
   `{ transport, csrf, accessCookieName }` from the factory and forward the
   same `accessCookieName` into both middlewares:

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

   `createOriginMiddleware` accepts `OriginMiddlewareOptions`:
   `allowedOrigins: true | string[]`, `exempt?: string[]`,
   `accessCookieName?: string` (default `'omni_access'`), and
   `alwaysEnforce?: boolean`; it fails closed when `Origin` is missing on
   cookie-authenticated browser requests.
2. **Declare `exempt` explicitly:** `exempt` defaults to `[]` (no methods are
   exempt by default). List unauthenticated cookie-issuing methods (such as
   sign-in, refresh, and sign-out) explicitly if they must accept requests
   before a CSRF cookie exists.

With the default `alwaysEnforce: false`, a request whose `Request` object is
missing receives an empty header set (and therefore no matching access cookie),
so it takes the non-cookie bypass path alongside bearer and anonymous callers;
set `alwaysEnforce: true` so a missing `Request` fails closed with `FORBIDDEN`
and logs `auth.csrf_violation` (with the origin and no token bytes). When an
access cookie is present (or `alwaysEnforce: true`), verification failure
throws `FORBIDDEN` and skips only bearer transports and explicitly `exempt`
methods.

## What each mode assumes of the client {#what-each-mode-assumes-of-the-client}

Cookie mode means the browser holds credentials the JavaScript cannot read — no
token in `localStorage` to steal, and no token for the app to attach by hand.
In exchange the request needs CSRF protection, because the browser now attaches
credentials on its own.

Bearer mode is the reverse trade: the client is responsible for storage and for
sending the header, and no CSRF check is required because nothing is attached
automatically.
