---
sidebar_position: 1
id: "de/auth/permissions"
slug: "/de/docs/auth/permissions"
title: "Berechtigungen"
description: "Erfahren Sie, wie Berechtigungsmuster im gemeinsamen Access-Core abgeglichen werden und wo eine Anwendung das Ergebnis durchsetzen muss."
locale: "de"
canonicalId: "auth/permissions"
canonicalSha256: "371150379e38a1c6"
---

# Berechtigungen {#permissions}

Der Abgleich von Berechtigungen ist im [gemeinsamen Access-Core](./access-policy.md) implementiert.
`@Auth({ permissions })` von Netron verwendet einen **expliziten** Abgleich. Anwendungs-Policies
können einen **hierarchischen** Abgleich wählen, der Standard von `access/permissions`.
Die Beispiele auf dieser Seite beschreiben Transport-Gates und Anwendungskataloge;
die Operator-Rollen des Supervisors bleiben eine separate Policy.

## Grammatik {#grammar}

```
<scope>.<resource>[.<action>][.<sub>]
```

| Token       | Beispiele                                 | Hinweise                                      |
|-------------|-------------------------------------------|-----------------------------------------------|
| `scope`     | `admin`, `site`, `commerce`, `org`        | Top-Level-Domäne                              |
| `resource`  | `users`, `shops`, `employees`             | Entität innerhalb des Scopes                  |
| `action`    | `list`, `view`, `create`, `edit`, `delete`| Verb für die Ressource                        |
| `sub`       | `own`, `assigned`                         | Optionale Verfeinerung (z. B. `posts.edit.own`) |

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

| Vergeben             | Autorisiert                                                         |
|----------------------|---------------------------------------------------------------------|
| `*`                  | Jede Berechtigung in jedem Scope (reserviert für die Owner-Rolle)   |
| `admin.*`            | Jeden Schlüssel, der mit `admin.` beginnt (`admin.users.list`, `admin.users.ban`, …) |
| `admin.users.*`      | `admin.users.list`, `admin.users.ban`, …                            |

Das nachgestellte `.*` ist die explizite (und einzige) Wildcard-Form: Der
vergebene Eintrag muss auf `.*` enden, damit die Präfix-Erweiterung greift. Ein
bloßes Präfix ohne Stern (`admin.users`) autorisiert im **expliziten Modus** **nur**
den exakten Schlüssel `admin.users` — es gewährt nicht implizit die
darunterliegenden Schlüssel. Geben Sie `.*` explizit an, wenn Sie „alles darunter“
meinen.

## Komposition {#composition}

Eine Methode, die zwei Berechtigungen in `@Auth({permissions})` auflistet,
erfordert standardmäßig *beide*:

```ts
@Auth({ permissions: ['admin.orders.view', 'admin.users.view'] })
```

Für eine *Entweder-oder*-Semantik registrieren Sie `BuiltInPolicies.requireAnyPermission`
in der `PolicyEngine` und referenzieren sie über ihren generierten Namen. Das
Feld `policies` von `@Auth` akzeptiert Policy-**Namensstrings** (oder einen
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

Siehe [ABAC-Bedingungen](./abac-conditions.md) für weitergehende
Kompositionsmöglichkeiten (and / or / not, Tageszeit, MFA-Gates).

## Matcher {#matcher}

`permissionMatches(granted, required)` gibt true zurück, wenn:

1. `granted === '*'` (vollständige Wildcard)
2. `granted === required` (exakte Übereinstimmung)
3. `granted` auf `.*` endet und `required` mit dem Präfix beginnt
   (z. B. deckt `admin.users.*` auch `admin.users.ban` ab)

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
wendet ihn auf eine Menge vergebener Berechtigungen an (true, wenn ein vergebener Eintrag
`required` abdeckt). `@Auth({ permissions })` erfordert **alle** der
aufgelisteten Berechtigungen, wobei jede über diesen Matcher aufgelöst wird.

## Scopes {#scopes}

Zwei Scopes werden standardmäßig mitgeliefert; beide teilen sich den Matcher, die
Registry-Struktur und den Override-Mechanismus — sie unterscheiden sich nur darin,
wo die Berechtigung gespeichert wird.

| Scope       | Speicherung                                    | Dekorator                         |
|-------------|------------------------------------------------|-----------------------------------|
| `platform`  | `users.platformRole` + `users.customPermissions` | `@RequirePlatformPermission(p)`   |
| `org`       | `employees.roleIds[]` + `employees.customPermissions` | `@RequireOrgPermission(p)`        |

Der Org-Scope-Dekorator akzeptiert einen `OrgIdResolver`, sodass eine einzelne
Berechtigung für eine bestimmte Organisation gilt, die aus den
Argumenten des Aufrufs extrahiert wird:

```ts
@RequireOrgPermission('org.shops.create')                          // default: args[0].organizationId
@RequireOrgPermission('org.shops.update', { argIndex: 0, field: 'orgId' })
@RequireOrgPermission('org.disputes.respond', (args) => args[0].dispute.organizationId)
```

## Validierung {#validation}

Jeder in einer Rollendefinition referenzierte Berechtigungsschlüssel wird
beim Schreiben gegen die Registry validiert:

```ts
isValidPermissionKey('admin.users.ban', PLATFORM_PERMISSIONS) // true
isValidPermissionKey('admin.users.*',   PLATFORM_PERMISSIONS) // true (wildcard, at least one key under it)
isValidPermissionKey('admin.users.lban', PLATFORM_PERMISSIONS) // false — typo refused
```

`createRole` / `updateRole` lehnen die gesamte Mutation bei jedem
unbekannten Schlüssel ab — die Registry ist die Single Source of Truth und Tippfehler
gelangen niemals in die Persistenzschicht.

## Siehe auch {#see-also}

- [Benutzerspezifische Overrides](./overrides.md) — additive Berechtigungen für einen
  einzelnen Benutzer, ohne dessen Rolle hochzustufen.
- [ABAC-Bedingungen](./abac-conditions.md) — berechtigungsunabhängige Gates
  (Zeitfenster, MFA, IP).
- [Mentales Modell](./mental-model.md) — wie die Schichten zusammenspielen.
