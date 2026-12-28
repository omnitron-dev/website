---
id: "auth/permissions"
slug: "/docs/auth/permissions"
title: Permissions
sidebar_position: 1
description: "Check how permission patterns match in the shared access core and where an application must enforce the result."
---

# Permissions

Permission matching is implemented in [the shared access core](./access-policy.md).
Netron's `@Auth({ permissions })` uses **explicit** matching. Application policies
can choose **hierarchical** matching, the default of `access/permissions`.
The examples on this page describe transport gates and application catalogs;
the supervisor's operator roles remain a separate policy.

## Grammar {#grammar}

```
<scope>.<resource>[.<action>][.<sub>]
```

| Token       | Examples                                  | Notes                                         |
|-------------|-------------------------------------------|-----------------------------------------------|
| `scope`     | `admin`, `site`, `commerce`, `org`        | Top-level domain                              |
| `resource`  | `users`, `shops`, `employees`             | Entity inside the scope                       |
| `action`    | `list`, `view`, `create`, `edit`, `delete`| Verb on the resource                          |
| `sub`       | `own`, `assigned`                         | Optional refinement (e.g. `posts.edit.own`)   |

Example keys for an application-owned registry:

```
admin.users.list
admin.users.ban
admin.users.permissions
admin.orgs.recovery
site.posts.edit.own
org.shops.create
org.employees.invite
```

## Wildcards {#wildcards}

Granting a wildcard authorises every key matching the prefix.

| Granted              | Authorises                                                          |
|----------------------|---------------------------------------------------------------------|
| `*`                  | Every permission in every scope (reserved for the owner role)       |
| `admin.*`            | Every key starting with `admin.` (`admin.users.list`, `admin.users.ban`, …) |
| `admin.users.*`      | `admin.users.list`, `admin.users.ban`, …                             |

The trailing `.*` is the explicit (and only) wildcard form: the
granted entry must end in `.*` for prefix expansion to apply. A
bare prefix without the star (`admin.users`) in **explicit mode** authorises **only**
the exact key `admin.users` — it does not implicitly grant the
keys below it. Spell out the `.*` when you mean "everything under
here".

## Composition {#composition}

A method that lists two permissions in `@Auth({permissions})`
requires *both* by default:

```ts
@Auth({ permissions: ['admin.orders.view', 'admin.users.view'] })
```

For *either-of* semantics, register `BuiltInPolicies.requireAnyPermission`
on the `PolicyEngine` and reference it by its generated name. The
`policies` field of `@Auth` takes policy **name strings** (or an
`{ all } / { any }` / `and|or|not` expression of them), never
inline policy objects:

```ts
// bootstrap
policyEngine.registerPolicy(
  BuiltInPolicies.requireAnyPermission(['admin.orders.view', 'admin.users.view']),
);

// service — the factory names itself `permission:any:admin.orders.view,admin.users.view`
@Auth({ policies: ['permission:any:admin.orders.view,admin.users.view'] })
```

See [ABAC conditions](./abac-conditions.md) for richer
composition (and / or / not, time-of-day, MFA gates).

## Matcher {#matcher}

`permissionMatches(granted, required)` returns true when:

1. `granted === '*'` (full wildcard)
2. `granted === required` (exact match)
3. `granted` ends in `.*` and `required` starts with the prefix
   (e.g. `admin.users.*` covers `admin.users.ban`)

```ts
permissionMatches('admin.*', 'admin.users.ban')          // true
permissionMatches('admin.users.*', 'admin.users.ban')    // true
permissionMatches('admin.users', 'admin.users.ban')      // false (no trailing .*)
permissionMatches('admin.users.list', 'admin.users.ban') // false
permissionMatches('admin.*', 'site.posts.create')        // false
```

The matcher lives in
[`@omnitron-dev/titan/netron/auth`](../titan/netron/authentication.md)
(`netron/auth/utils.ts`). `hasPermission(grantedPermissions, required)`
applies it across a granted set (true when any granted entry
covers `required`). `@Auth({ permissions })` requires **all** of
the listed permissions, each resolved through this matcher.

## Scopes {#scopes}

:::caution{title="Application-owned pattern"}
`@omnitron-dev/access` and `@omnitron-dev/titan` ship the permission matcher
(`permissionMatches`, `hasPermission`, `isValidPermissionKey`) and Netron's
`@Auth({ permissions, policies })` gate. Scope-specific decorators
(`@RequirePlatformPermission`, `@RequireOrgPermission`), role tables, and
catalog constants (`PLATFORM_PERMISSIONS`) are **application-layer patterns**
you define on top of those primitives — they are not pre-packaged exports.
:::

A common multi-tenant layout defines two application scopes that share the
same matcher, registry shape, and override mechanism, differing only in where
each grant is stored:

| Scope       | Typical application storage                         | Example custom decorator         |
|-------------|-----------------------------------------------------|----------------------------------|
| `platform`  | `users.platformRole` + `users.customPermissions`    | `@RequirePlatformPermission(p)`  |
| `org`       | `employees.roleIds[]` + `employees.customPermissions` | `@RequireOrgPermission(p)`     |

When you implement an org-scope decorator in your application, have it accept
an `OrgIdResolver` so one permission key scopes to an organisation extracted
from the call's arguments:

```ts
// Example application-defined decorators (not built-in exports):
@RequireOrgPermission('org.shops.create')                          // default: args[0].organizationId
@RequireOrgPermission('org.shops.update', { argIndex: 0, field: 'orgId' })
@RequireOrgPermission('org.disputes.respond', (args) => args[0].dispute.organizationId)
```

## Validation {#validation}

Validate every permission key referenced in an application role mutation
against your application's catalog using `isValidPermissionKey` from
`@omnitron-dev/access/permissions`:

```ts
import { isValidPermissionKey } from '@omnitron-dev/access/permissions';

isValidPermissionKey('admin.users.ban', APP_PERMISSIONS) // true
isValidPermissionKey('admin.users.*',   APP_PERMISSIONS) // true (wildcard, at least one key under it)
isValidPermissionKey('admin.users.lban', APP_PERMISSIONS) // false — typo refused
```

Reject the whole role-create or role-update mutation in your application
service on any unknown key — the catalog is the source of truth so typos never
reach persistence.

## See also {#see-also}

- [Per-user overrides](./overrides.md) — additive grants on a
  single user without bumping their role.
- [ABAC conditions](./abac-conditions.md) — non-permission gates
  (time-window, MFA, IP).
- [Mental model](./mental-model.md) — how the layers compose.
