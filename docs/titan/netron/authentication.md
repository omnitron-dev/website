---
id: "titan/netron/authentication"
slug: "/docs/titan/netron/authentication"
sidebar_position: 4
title: Authentication
description: AuthenticationManager, AuthorizationManager, BuiltInPolicies, AuthConfig.
---

# Authentication

:::info
This page is the Netron-layer reference for `AuthConfig`,
PolicyEngine, and the `BuiltInPolicies` library. For the
end-to-end authorisation surface (permission grammar,
per-user overrides, RLS bridge, audit), start at
[Authentication & Authorisation](../../auth/index.md). For
the higher-level façade decorators that compile to the
`@Auth({policies})` form below, see [Permissions →
Scopes](../../auth/permissions.md#scopes).
:::

Netron separates **authentication** (who is the caller?) from
**authorisation** (is this caller allowed to do this?). Two
managers, one shared policy engine, composable policies.

Import path:

```typescript
import {
  AuthenticationManager,
  AuthorizationManager,
  PolicyEngine,
  BuiltInPolicies,
} from '@omnitron-dev/titan/netron/auth';
```

## The two managers {#the-two-managers}

| Manager                  | Job                                                         |
| ------------------------ | ----------------------------------------------------------- |
| `AuthenticationManager`  | Validate credentials, produce an auth context               |
| `AuthorizationManager`   | Evaluate policies against the auth context                  |

```mermaid
flowchart LR
  Req[Incoming RPC call]
  Req --> Authn[AuthenticationManager<br/>validate JWT / token]
  Authn -->|valid| Ctx[AuthContext<br/>userId, roles, scopes]
  Authn -->|invalid| F1[TitanError<br/>UNAUTHORIZED / 401]
  Ctx --> Authz[AuthorizationManager<br/>evaluate policies]
  Authz -->|allowed| Method[Method body]
  Authz -->|denied| F2[TitanError<br/>FORBIDDEN / 403]
```

At application startup, pass the authentication and authorization managers to `netron.configureAuth`. The [session tutorial](../../tutorial/03-auth.md#wire-the-module) connects the shared-session preset to PostgreSQL and attaches both managers before the HTTP listener starts.

## One invocation decision across transports {#one-invocation-decision-across-transports}

HTTP and the persistent Netron transports use the same authorization decision:
registered service ACLs, then declared method requirements, then optional
`authDefaultDeny`. A missing authentication or authorization manager never disables
an explicitly protected method. Configure the required identity and policy providers;
requests without sufficient authority are refused before the method executes.

With `authDefaultDeny: true`, a published method needs an ACL or an explicit
authorization declaration. A bare `@Public()` is exposure, not permission. Declare
intentional anonymous access explicitly. An unavailable service instance or missing
authorization metadata produces a service-unavailable error rather than bypassing
checks. The HTTP pipeline requires the peer logger during configuration so failed
checks have the normal diagnostic path.

Service selection happens before authorization. The exact published service identity
is used for ACL and policy evaluation, including batch HTTP calls. Selecting a version
never evaluates another version's permissions.

## Forwarding through a gateway {#forwarding-through-a-gateway}

Publishing a remote `Interface` at another Netron endpoint creates a delegation
boundary. Register an `AuthorizationManager` ACL for the forwarded service or
method at that gateway. Netron checks the actual incoming caller against that
ACL before forwarding; the gateway's upstream credentials do not grant access
to its clients. Missing ACLs refuse the request, including anonymous requests
and HTTP authentication exemptions. ACL revocation applies to subsequent calls
and property operations on existing connections.

The upstream service still applies its own guards. Definitions carry transport
restrictions, not executable authorization policies, so the gateway must declare
its own delegation policy. Trusted local calls through an interface retain their
in-process contract. Prefer narrow method grants and explicit service versions.

## Auth context {#auth-context}

Every authenticated call carries an auth context with:

```typescript
{
  userId:       string;
  roles:        string[];
  permissions:  string[];
  scopes?:      string[];                // optional
  claims?:      Record<string, unknown>; // optional token claims
  token?:       { /* … */ };             // optional, integration extras
  metadata?:    Record<string, any>;     // optional
}
```

This is what `AuthConfig` policies match against. (`userId`, `roles`,
and `permissions` are required; `scopes`, `claims`, `token`, and `metadata` are
optional.)

## `@Auth(config)` — configuring a method {#authconfig--configuring-a-method}

`AuthConfig` (from `@omnitron-dev/titan/decorators`):

```typescript
interface AuthConfig {
  roles?:        string[];     // ANY role grants access
  permissions?:  string[];     // ALL required
  scopes?:       string[];     // ALL OAuth2 scopes required
  policies?:     string[] | { all: string[] } | { any: string[] } | PolicyExpression;
  allowAnonymous?: boolean;
  inherit?:      boolean;      // declared on type; not evaluated at runtime in v0.4.48
  override?:     boolean;      // declared on type; not evaluated at runtime in v0.4.48
}
```

Usage:

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';

@Service('orders@1.0.0')
class OrdersService {
  @Public()
  @Auth({ scopes: ['orders:read'] })
  async list() { /* … */ }

  @Public()
  @Auth({ roles: ['admin'] })
  async deleteAll() { /* … */ }

  @Public()
  @Auth({ allowAnonymous: true })          // explicit anonymous
  async ping() { /* … */ }

  @Public()
  @Auth({ policies: { any: ['policy:admin', 'policy:resource-owner'] } })
  async modifyResource(id: string) { /* … */ }
}
```

The same configuration is also accepted inline through `@Public`:

```typescript
@Public({ auth: { scopes: ['orders:read'] } })
async list() { /* … */ }
```

Pick one style per project.

## `BuiltInPolicies` — reusable policy definitions {#builtinpolicies--reusable-policy-definitions}

The `BuiltInPolicies` namespace produces policy definitions you can
register with the policy engine:

```typescript
import { BuiltInPolicies } from '@omnitron-dev/titan/netron/auth';

const policies = [
  BuiltInPolicies.requireRole('admin'),
  BuiltInPolicies.requireAnyRole(['admin', 'support']),
  BuiltInPolicies.requireAllRoles(['user', 'verified']),
  BuiltInPolicies.requirePermission('users:read'),
  // 21 built-in helpers in v0.4.48: requireAuth, requireAnyPermission,
  // requirePermissionPattern, requireScope, requireAnyScope,
  // requireResourceOwner, requireTenantIsolation, requireAttribute,
  // requireEnvironment, requireFeatureFlag, requireIP, requireIPRange,
  // blockIP, requireTimeWindow, requireBusinessHours, rateLimit, …
];

// Register them with the engine:
policyEngine.registerPolicies(policies);   // array form; single: registerPolicy(p)
```

Reference by name in `AuthConfig`:

```typescript
@Auth({ policies: ['role:admin'] })
async deleteAll() { /* … */ }
```

The policy name follows the convention shown in the helper
(`role:admin`, `role:any:admin,support`, etc.) — the registration
sets the name based on the helper's logic.

## Custom policies {#custom-policies}

A policy is a `PolicyDefinition`:

```typescript
import type { PolicyDefinition } from '@omnitron-dev/titan/netron/auth';

const IsResourceOwner: PolicyDefinition = {
  name:        'resource:owner',
  description: 'Caller must own the resource referenced by the first argument',
  evaluate: async (context) => {
    const resourceId = context.method?.args?.[0];      // method args live here
    const userId = context.auth?.userId;
    if (!userId || typeof resourceId !== 'string') return { allowed: false, reason: 'Missing identity or resource' };
    const resource = await ordersRepo.findById(resourceId);
    const allowed = resource?.userId === userId;
    return {
      allowed,
      reason: allowed ? 'Owner' : 'Not owner',
    };
  },
};

policyEngine.registerPolicies([IsResourceOwner]);

class Orders {
  @Public()
  @Auth({ policies: ['resource:owner'] })
  async getOrder(orderId: string) { return ordersRepo.findById(orderId); }
}
```

The context passed to `evaluate` is an `ExecutionContext`
(`{ auth?, service?, method?: { name, args }, resource?, environment?, request? }`).
Note there is **no** `context.args` (use `context.method?.args`) and
**no** DI hook on the context — close over the dependencies your
policy needs. Inside any `@Public()` service method, read the current
invocation's verified auth and request metadata via
`getCurrentInvocationContext()` from `@omnitron-dev/titan/netron`.

## Audit logging, sessions, origin checks and WebSocket auth {#audit-sessions-origin-and-ws-auth}

Beyond the policy engine, `@omnitron-dev/titan/netron/auth` and
`@omnitron-dev/titan/netron/transport/websocket` export companion security
building blocks:

| Export | Entry point | Role |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | Structured auth/RPC audit logging with file or in-memory sinks |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | Server-side session tracking and revocation checks |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | Exact `Origin` verification for cookie-authenticated browser requests |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | Accept either HTTP-only cookies or `Authorization: Bearer` tokens |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | Authenticate upgrade handshakes and revalidate per-invocation WS credentials |
| `Netron.setTransportAuthContext(transportName, context)` | `@omnitron-dev/titan/netron` | Bind a fixed ambient `AuthContext` to a trusted local transport (for example, a `0600` Unix socket) |
| `@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`, `@RequirePermission`, `@RequireAdmin`, `@RlsProtected`, `RlsGuardError`, `withSystemRLSContext`, `mapAuthToRLSContext`, `mapAuthToRLSAuthContext` | `@omnitron-dev/titan/netron/auth` & `@omnitron-dev/titan/module/rls` | RLS guard decorators and auth-to-RLS context mappers |

## Service-level ACLs vs method-level `@Auth` {#class-level-vs-method-level}

:::warning{title="`@Auth` is method-level only in `v0.4.48`"}
Do **not** place `@Auth(...)` on a `@Service` class declaration: `@Auth` is
typed as a method decorator, and Netron's authorizer only inspects method-level
`METHOD_AUTH` metadata (it never reads class-level `@Auth` or
`AuthConfig.inherit` / `override`).
:::

To enforce a default policy across every method of a service while overriding
individual methods, register a service ACL on `AuthorizationManager` (using
`__override: true` on a method ACL to replace the service default) and enable
`authDefaultDeny: true` in `NetronOptions` — via
`new Netron(logger, { authDefaultDeny: true })` or
`Application.create({ config: { netron: { authDefaultDeny: true } } })`
(note: `netron.configureAuth(...)` only accepts
`{ tokenTransport?, allowedOrigins?, httpSecurity? }` and does not accept
`authDefaultDeny`). For standalone ACL checks outside `Netron`, pass
`{ authDefaultDeny: true }` directly to
`new AuthorizationManager(logger, { authDefaultDeny: true })` (requiring a
matching ACL before super-admin bypass; standalone `AuthorizationManager` does
not inspect method decorators):

```typescript
authorizationManager.registerServiceACL('orders@1.0.0', {
  scopes: ['orders:*'],
  methods: {
    listPublic: { allowAnonymous: true, __override: true },
    deleteAll:  { roles: ['admin'],     __override: true },
  },
});

@Service('orders@1.0.0')
class OrdersService {
  @Public()
  async list() { /* covered by service ACL */ }

  @Public()
  @Auth({ allowAnonymous: true })
  async listPublic() { /* explicit anonymous */ }

  @Public()
  @Auth({ roles: ['admin'] })
  async deleteAll() { /* requires admin role */ }
}
```

## Install HTTP authority before listening {#install-http-authority-before-listening}

Configure native authentication and cookie security before starting the HTTP
transport. Do not reach into a transport's private middleware pipeline from an
`afterStart` hook: the socket can already accept requests at that point.

```typescript
import { CookieTokenTransport, CsrfManager } from '@omnitron-dev/titan/netron/auth';

const csrf = new CsrfManager({
  headerName: 'X-CSRF-Token',
  cookie: { name: 'app_csrf', path: '/', secure: true, sameSite: 'Lax' },
});
netron.configureAuth(authenticationManager, authorizationManager, {
  tokenTransport: new CookieTokenTransport({
    accessCookie: { name: 'app_session', path: '/', httpOnly: true, secure: true, sameSite: 'Lax' },
    csrf,
  }),
  httpSecurity: {
    authenticateEndpoint: 'disabled', // Auth.login owns the application's sign-in flow
    origin: { allowedOrigins: ['https://app.example'], alwaysEnforce: true },
    csrf: { csrf, accessCookieName: 'app_session', exempt: ['Auth.login'] },
  },
});
```

The HTTP server installs these gates during peer binding, before `listen`, for
both single and batch invocations. Configuring HTTP security after transport
startup is rejected. Exempting an initial login from double-submit CSRF does not
exempt it from the Origin gate.

`httpSecurity.authenticateEndpoint` controls the built-in `/netron/authenticate`
endpoint. It defaults to `'enabled'` for existing clients. Applications with their
own native sign-in service should set it to `'disabled'`: the built-in route then
returns 404 without executing the credential provider or returning an auth context.
When enabled, it enforces the configured Origin policy even when no cookie is sent.
The RPC CSRF exemption list does not exempt this endpoint from Origin validation.

The Node HTTP transport rejects declared or streamed request bodies above
`maxRequestSize` with HTTP 413 before invoking a service. Rejection must not escape
the Node request callback or terminate the server. A client disconnect also cancels
a pending response stream, including when the response becomes ready after the
connection has already closed.

The credential verifier can resolve an opaque session against a database; a JWT
is not required. `AuthenticationManager` caches verified tokens by default
(`60_000` ms TTL, `10_000` entries), shallow-clones `AuthContext` per admission
(`bindToken`) so two tokens or devices sharing one principal stay independent in
`contextTokens`, passes server-resolved `{ transport, serviceName, methodName }`
to `validateToken(token, target)` for method-scoped service tokens, and returns
`AuthenticationUnavailableError` (HTTP `503`) if a cache invalidation races with
an in-flight check. After revoking a session at its source, invalidate the local
cache on **every** serving instance (`netron.revokeToken` /
`netron.revokeUserSessions`, committing the source change before invalidating) —
or disable the authentication token cache if revocation must take effect on the
very next HTTP or live WebSocket invocation without cross-instance invalidation.
Sensitive state transitions should recheck session ownership inside
the same transaction that changes the credential.

`issueTokens` and `clearTokens` publish cookies through the native request scope.
Never accept token-issuance metadata or `authContext` from a client. The HTTP
transport reconstructs authority from the verified credential. A service using
`withAuthRLSContext` can read the current server scope through
`getCurrentRLSAuthContext()`; anonymous invocations must receive their own empty
scope rather than inherit an enclosing actor.

## Verification failure versus service failure {#verification-failure-versus-service-failure}

A rejected credential and an unavailable credential verifier have different
meanings. Return the ordinary invalid-credential outcome for a token that the
verifier successfully checked and refused. Throw `AuthenticationUnavailableError`
for a database, identity-provider or equivalent verification infrastructure failure.
The native authentication timeout uses the same unavailable result.

```typescript
import { AuthenticationUnavailableError } from '@omnitron-dev/titan/netron/auth';

async function validateToken(token: string) {
  let session;
  try { session = await sessions.resolve(token); }
  catch (cause) {
    throw new AuthenticationUnavailableError(cause instanceof Error ? cause : undefined);
  }
  if (!session) throw new Error('invalid_session');
  return session.authContext;
}
```

An unavailable verifier returns HTTP 503 with stable error code
`authentication_unavailable`; it does not execute an anonymous handler or clear
cookies. This distinction is preserved in single requests and both sequential
and parallel batches. It lets an editor retain its draft during an outage without
granting authority from a cached browser identity. The public response omits the
underlying database/provider error.

## Failure semantics {#failure-semantics}

The Netron enforcement path throws a plain `TitanError` carrying an
error **code** (not the `AuthError`/`PermissionError` subclasses):

| Failure                            | Thrown                                       | Code / Status                |
| ---------------------------------- | -------------------------------------------- | ---------------------------- |
| No credentials                     | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Invalid token                      | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Authenticated but policy denied    | `TitanError`                                 | `FORBIDDEN` / 403            |

Discriminate on the **code**, not the class — e.g.
`err.code === ErrorCode.UNAUTHORIZED` vs `ErrorCode.FORBIDDEN` (or the
401/403 HTTP status). The `AuthError` / `PermissionError` classes do
exist in the errors module (both extend `HttpError` extends
`TitanError`), but the auth layer does not instantiate them, so
`instanceof AuthError` will not match a thrown auth error.

## Anti-patterns {#anti-patterns}

- **Auth checks in method bodies.** Defeats the policy framework.
  Use `@Auth(...)`. Inline checks duplicate the policy and drift
  from the rest of the codebase.
- **Single super-scope (`'admin'`).** A flat scope model collapses
  under growth. Prefer hierarchical scopes (`orders:*`,
  `orders:read`, `orders:write`) so you can grant least privilege.
- **Auth as the only check.** Auth says *who* can call. It does
  not say *whether the input is valid* or *whether the resource is
  in the right state*. Combine with `@Validate` and domain checks.
