---
sidebar_position: 2
id: "de/auth/overrides"
slug: "/de/docs/auth/overrides"
title: "Benutzerspezifische Overrides"
description: "Entwurfsvorschlag für das Gewähren oder Entziehen einzelner Berechtigungen zusätzlich zu Rollenstandards."
locale: "de"
canonicalId: "auth/overrides"
canonicalSha256: "ec1dfd6e8b4ff9d0"
---

# Benutzerspezifische Overrides {#per-user-overrides}

:::caution{title="Entwurfs-RFC"}
Benutzerspezifische Berechtigungs-Overrides zusätzlich zu Rollenstandards sind Teil des geplanten Autorisierungs-Stacks. Derzeit speichert Omnitron ausschließlich `(user, role)`; die unten aufgeführte Override-Tabelle und die Merge-Regeln beschreiben das angestrebte Zieldesign.
:::

Die **effektive Berechtigungsmenge** eines Benutzers ist die Vereinigungsmenge aus:

1. den Standardberechtigungen jeder Rolle, die er innehat, UND
2. allen **benutzerdefinierten Berechtigungen**, die ihm direkt gewährt wurden.

Die Override-Schicht ist strikt additiv — Overrides können ausschließlich HINZUFÜGEN; um eine aus einer Rolle abgeleitete Berechtigung zu entfernen, ändern Sie die Rolle des Benutzers, anstatt einen einzelnen Eintrag zu negieren. Dadurch bleibt der Auflösungspfad („Resolve“) eine einfache Vereinigungsmenge ohne unerwartete Subtraktionssemantik.

## Warum es Overrides gibt {#why-overrides-exist}

Ohne Overrides bestünde die einzige Möglichkeit, einem Moderator eine einzelne zusätzliche Fähigkeit — etwa `admin.security.alerts` — zu gewähren, darin, ihn auf die Stufe `security` hochzustufen, die das gesamte `admin.security.*`-Paket mitbringt. Overrides drücken diese engere Absicht ohne die Nebeneffekte aus.

## Zwei Scopes, identische Struktur {#two-scopes-identical-shape}

| Scope        | Speicherspalte                              | Service                                  |
|--------------|---------------------------------------------|------------------------------------------|
| Plattform    | `users.customPermissions: string[]`          | `UserPermissionService`                  |
| Organisation | `employees.customPermissions: string[]`      | `EmployeePermissionService`              |

Jeder Service stellt dieselben drei Operationen bereit:

```ts
service.grant(targetId, permission, actorId)
service.revoke(targetId, permission, actorId)
service.replaceAll(targetId, permissions, actorId)
```

Jede Mutation führt drei Schritte atomar aus:

1. **Validieren** des Berechtigungsschlüssels gegen die kanonische Registry (`isValidPlatformPermission` / `isValidOrgPermission`). Tippfehler werden abgelehnt.
2. **Schreiben eines Audit-Log-Eintrags** (`actorType: 'admin'`, `targetType: 'user'|'employee'`, `details: { permission }`).
3. **Erhöhen der Berechtigungsversion des Ziels**, sodass jedes aktive Access-Token, das der Benutzer hält, beim nächsten Request veraltet ist und der Refresh-Flow ein neues Token mit der aktualisierten Berechtigungsmenge ausstellt.

## Auflösung {#resolution}

`auth.service.signin` / `refresh` liest sowohl die aus Rollen abgeleitete Menge als auch die Overrides aus und bettet die Vereinigungsmenge in das JWT ein:

```ts
const rolePerms = await rbacService.resolvePermissions(user.platformRole);
const overrides = parseUserOverrides(user.customPermissions);
const effective = rbacService.resolveEffectivePermissions(
  user.platformRole,
  overrides,
  rolePerms,
);
const accessToken = await createAccessToken(user.id, user.platformRole, effective, …);
```

Dieselbe Struktur gilt im Organisations-Scope über `DynamicPolicyService.loadPermissions`.

## Live-Propagierung {#live-propagation}

Eine Gewährung oder ein Entzug löst `AuthService.bumpPermissionVersion(userId)` aus, wodurch der Zähler `omni:perm-v:{userId}` in Redis inkrementiert wird. Bei jedem authentifizierten Aufruf vergleicht der Invocation-Wrapper ([RLS-Bridge → permVer-Durchsetzung](./rls-bridge.md)) den `pv`-Claim des JWT mit dem Live-Zähler:

- Gleich → der Request wird fortgesetzt.
- Token-Snapshot älter → `PERMISSION_VERSION_STALE` (401). Der Refresh-Token-Flow des Clients stellt ein neues JWT mit der aktuellen Berechtigungsmenge aus; der ursprüngliche Request wird automatisch wiederholt. Keine erneute Anmeldung erforderlich.

Das Propagierungsfenster ist durch einen einzigen RPC-Roundtrip begrenzt.

## Admin-RPC-Oberfläche {#admin-rpc-surface}

Die plattformseitigen Endpunkte befinden sich auf `UsersService` und sind durch `admin.users.permissions` geschützt (in der Registry als `critical` deklariert — eine generische `admin`-Rolle erhält sie standardmäßig NICHT, sondern der Operator gewährt sie explizit):

```
adminListUserPermissions({ userId }): { permissions: string[] }
adminGrantUserPermission({ userId, permission })
adminRevokeUserPermission({ userId, permission })
adminSetUserPermissions({ userId, permissions: string[] })
```

Die organisationsseitigen Endpunkte befinden sich auf `Organizations` und verwenden dieselbe Berechtigung `org.roles.assign` wie die Rollenzuweisung (mitarbeiterspezifische Overrides gehören innerhalb einer Organisation zur selben Autoritätsebene wie die Rollenzuweisung):

```
grantEmployeePermission({ employeeId, permission })
revokeEmployeePermission({ employeeId, permission })
setEmployeePermissions({ employeeId, permissions: string[] })
```

## Siehe auch {#see-also}

- [Berechtigungen](./permissions.md) — Registry, Grammatik, Matcher.
- [RLS-Bridge](./rls-bridge.md) — permVer-Zähler + Invocation-Wrapper.
- [Audit-Trail](./audit-trail.md) — was jede Mutation protokolliert.
