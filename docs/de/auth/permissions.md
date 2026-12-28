---
sidebar_position: 1
id: "de/auth/permissions"
slug: "/de/docs/auth/permissions"
title: "Berechtigungen"
description: "Erfahren Sie, wie Berechtigungsmuster im gemeinsamen Access-Core abgeglichen werden und an welchen Stellen eine Anwendung das Ergebnis durchsetzen muss."
locale: "de"
canonicalId: "auth/permissions"
canonicalSha256: "1daaac829243e36b"
---

# Berechtigungen {#permissions}

Der Abgleich von Berechtigungen ist im [gemeinsamen Access-Core](./access-policy.md) implementiert.
`@Auth({ permissions })` von Netron verwendet einen **expliziten** Abgleich. Anwendungsrichtlinien
können einen **hierarchischen** Abgleich wählen, der das Standardverhalten von `access/permissions` ist.
Die Beispiele auf dieser Seite beschreiben Transport-Gates und Anwendungskataloge;
die Operator-Rollen des Supervisors bleiben eine separate Policy.

## Grammatik {#grammar}

```
<scope>.<resource>[.<action>][.<sub>]
```

| Token       | Beispiele                                 | Hinweise                                                |
|-------------|-------------------------------------------|---------------------------------------------------------|
| `scope`     | `admin`, `site`, `commerce`, `org`        | Domäne auf oberster Ebene                               |
| `resource`  | `users`, `shops`, `employees`             | Entität innerhalb des Scopes                            |
| `action`    | `list`, `view`, `create`, `edit`, `delete`| Aktion auf der Ressource                                |
| `sub`       | `own`, `assigned`                         | Optionale Verfeinerung (z. B. `posts.edit.own`)         |

Beispielschlüssel für eine anwendungseigene Registry:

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

Die Vergabe einer Wildcard autorisiert jeden Schlüssel, der dem Präfix entspricht.

| Erteilt              | Autorisiert                                                                           |
|----------------------|---------------------------------------------------------------------------------------|
| `*`                  | Jede Berechtigung in jedem Scope (reserviert für die Owner-Rolle)                     |
| `admin.*`            | Jeden Schlüssel, der mit `admin.` beginnt (`admin.users.list`, `admin.users.ban`, …)  |
| `admin.users.*`      | `admin.users.list`, `admin.users.ban`, …                                              |

Das nachgestellte `.*` ist die explizite (und einzige) Wildcard-Form: Der
erteilte Eintrag muss auf `.*` enden, damit die Präfix-Erweiterung greift. Ein
einfaches Präfix ohne Sternchen (`admin.users`) autorisiert im **expliziten Modus** **nur**
den exakten Schlüssel `admin.users` — es gewährt nicht implizit die
darunterliegenden Schlüssel. Schreiben Sie `.*` explizit aus, wenn Sie „alles
darunter“ meinen.

## Komposition {#composition}

Eine Methode, die zwei Berechtigungen in `@Auth({permissions})` aufführt,
erfordert standardmäßig *beide*:

```ts
@Auth({ permissions: ['admin.orders.view', 'admin.users.view'] })
```

Für eine *Entweder-oder*-Semantik registrieren Sie `BuiltInPolicies.requireAnyPermission`
in der `PolicyEngine` und referenzieren Sie sie über ihren generierten Namen. Das
Feld `policies` von `@Auth` akzeptiert **Policy-Namensstrings** (oder einen
`{ all } / { any }` / `and|or|not`-Ausdruck davon), niemals
Inline-Policy-Objekte:

```ts
// bootstrap
policyEngine.registerPolicy(
  BuiltInPolicies.requireAnyPermission(['admin.orders.view', 'admin.users.view']),
);

// service — the factory names itself `permission:any:admin.orders.view,admin.users.view`
@Auth({ policies: ['permission:any:admin.orders.view,admin.users.view'] })
```

Weitere Möglichkeiten zur Komposition (and / or / not, Tageszeit, MFA-Gates)
finden Sie unter [ABAC-Bedingungen](./abac-conditions.md).

## Matcher {#matcher}

`permissionMatches(granted, required)` gibt `true` zurück, wenn:

1. `granted === '*'` (vollständige Wildcard)
2. `granted === required` (exakter Treffer)
3. `granted` auf `.*` endet und `required` mit dem Präfix beginnt
   (z. B. deckt `admin.users.*` den Schlüssel `admin.users.ban` ab)

```ts
permissionMatches('admin.*', 'admin.users.ban')          // true
permissionMatches('admin.users.*', 'admin.users.ban')    // true
permissionMatches('admin.users', 'admin.users.ban')      // false (no trailing .*)
permissionMatches('admin.users.list', 'admin.users.ban') // false
permissionMatches('admin.*', 'site.posts.create')        // false
```

Der Matcher befindet sich in
[`@omnitron-dev/titan/netron/auth`](../titan/netron/authentication.md)
(`netron/auth/utils.ts`). `hasPermission(grantedPermissions, required)`
wendet ihn auf eine Menge erteilter Berechtigungen an (`true`, wenn ein erteilter Eintrag
`required` abdeckt). `@Auth({ permissions })` erfordert **alle**
aufgeführten Berechtigungen, die jeweils über diesen Matcher aufgelöst werden.

## Scopes {#scopes}

:::caution{title="Anwendungseigenes Muster"}
`@omnitron-dev/access` und `@omnitron-dev/titan` liefern den Berechtigungs-Matcher
(`permissionMatches`, `hasPermission`, `isValidPermissionKey`) sowie das
`@Auth({ permissions, policies })`-Gate von Netron mit. Scope-spezifische Decorators
(`@RequirePlatformPermission`, `@RequireOrgPermission`), Rollentabellen und
Katalogkonstanten (`PLATFORM_PERMISSIONS`) sind **Muster auf Anwendungsebene**,
die Sie auf diesen Primitiven aufbauen — sie sind keine vorgefertigten Exporte.
:::

Ein gängiges Multi-Tenant-Layout definiert zwei Anwendungs-Scopes, die denselben
Matcher, dieselbe Registry-Struktur und denselben Override-Mechanismus teilen und sich nur darin unterscheiden,
wo die jeweilige Berechtigung gespeichert wird:

| Scope       | Typischer Anwendungsspeicher                        | Beispiel für benutzerdefinierten Decorator |
|-------------|-----------------------------------------------------|--------------------------------------------|
| `platform`  | `users.platformRole` + `users.customPermissions`    | `@RequirePlatformPermission(p)`            |
| `org`       | `employees.roleIds[]` + `employees.customPermissions` | `@RequireOrgPermission(p)`               |

Wenn Sie einen Decorator für den Org-Scope in Ihrer Anwendung implementieren, lassen Sie ihn
einen `OrgIdResolver` akzeptieren, sodass ein Berechtigungsschlüssel auf eine Organisation eingegrenzt wird,
die aus den Argumenten des Aufrufs extrahiert wird:

```ts
// Example application-defined decorators (not built-in exports):
@RequireOrgPermission('org.shops.create')                          // default: args[0].organizationId
@RequireOrgPermission('org.shops.update', { argIndex: 0, field: 'orgId' })
@RequireOrgPermission('org.disputes.respond', (args) => args[0].dispute.organizationId)
```

## Validierung {#validation}

Validieren Sie jeden Berechtigungsschlüssel, der in einer Rollen-Mutation Ihrer Anwendung referenziert wird,
mithilfe von `isValidPermissionKey` aus `@omnitron-dev/access/permissions` gegen Ihren Anwendungskatalog:

```ts
import { isValidPermissionKey } from '@omnitron-dev/access/permissions';

isValidPermissionKey('admin.users.ban', APP_PERMISSIONS) // true
isValidPermissionKey('admin.users.*',   APP_PERMISSIONS) // true (wildcard, at least one key under it)
isValidPermissionKey('admin.users.lban', APP_PERMISSIONS) // false — typo refused
```

Lehnen Sie die gesamte Rollen-Erstellungs- oder Rollen-Aktualisierungs-Mutation in Ihrem Anwendungsservice
bei jedem unbekannten Schlüssel ab — der Katalog ist die Single Source of Truth, sodass Tippfehler niemals
in die Persistenz gelangen.

## Siehe auch {#see-also}

- [Benutzerspezifische Overrides](./overrides.md) — additive Berechtigungen für einen
  einzelnen Benutzer, ohne dessen Rolle hochzustufen.
- [ABAC-Bedingungen](./abac-conditions.md) — berechtigungsunabhängige Gates
  (Zeitfenster, MFA, IP).
- [Mentales Modell](./mental-model.md) — wie die Schichten zusammenwirken.
