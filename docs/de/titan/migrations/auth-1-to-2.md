---
sidebar_position: 50
id: "de/titan/migrations/auth-1-to-2"
slug: "/de/docs/titan/migrations/auth-1-to-2"
title: "Migration von Auth v1 → v2"
description: "Entwurfsvorschlag für die Umstellung einer Anwendung auf das geplante Autorisierungsmodell."
locale: "de"
canonicalId: "titan/migrations/auth-1-to-2"
canonicalSha256: "92fe5050cc5cb8e8"
---

# Migration: Auth v1 → v2 {#migration-auth-v1-v2}

:::caution{title="Entwurfs-RFC"}
Dieser Migrationsplan begleitet den geplanten Autorisierungs-Stack, der unter [Authentifizierung & Autorisierung](../../auth/index.md) dokumentiert ist. Die vereinheitlichte Berechtigungs-Engine, der Claim `pv` und die RLS-Bridge sind Zielzustände – keine Änderungen, die der aktuelle Omnitron-Build bereits ausgerollt hat. Betrachten Sie die folgenden Schritte als den Upgrade-Vertrag, den Sie einem Plattformteam bei der Einführung dieses Stacks an die Hand geben würden.
:::

Die Auth-Schnittstelle hat eine vereinheitlichte Berechtigungs-Engine, Decorator-Fassaden, benutzerspezifische Überschreibungen, eine Live-Propagierung von `permVer` sowie eine strengere RLS-Abstufung erhalten. Das JWT-Format auf Übertragungsebene wurde um einen neuen Claim (`pv`) erweitert; alles andere ist abwärtskompatibel oder per Codemod migrierbar.

Auf dieser Seite sind die Änderungen an den Aufrufstellen für eine bestehende Anwendung aufgeführt, die von der Schnittstelle vor der Vereinheitlichung aktualisiert wird.

## Kurzübersicht (TL;DR) {#tldr}

| Vorher                                                          | Nachher                                                                            |
|-----------------------------------------------------------------|------------------------------------------------------------------------------------|
| `@Public({auth:{roles:['admin','superadmin'], permissions:['admin.users.ban']}})` | `@RequirePlatformPermission('admin.users.ban', { roles: ['admin','superadmin'] })` |
| `@Public({auth:{permissions:['admin.users.list']}})`             | `@RequirePlatformPermission('admin.users.list')`                                   |
| Service-Methode `this.requirePermission(actor, orgId, 'shops.create')` | (schrittweise) `@RequireOrgPermission('org.shops.create')` am RPC; Guard auf Service-Ebene als Defense-in-Depth beibehalten |
| Frontend `user.platformRole === 'admin'`                          | `usePermission('admin.x.y')` / `<PermissionGuard permission="admin.x.y">`           |
| Frontend `<RoleGuard roles={['admin','superadmin']}>`            | `<PermissionGuard anyOf={['admin.users.list', 'admin.audit.view', …]}>`             |
| Inline `ADMIN_ROLES = ['admin','superadmin']` in drei Dateien    | `import { ADMIN_ROLES, isAdminRole } from 'src/auth/admin-roles'`                   |

## Berechtigungs-Strings {#permission-strings}

Die Berechtigungsschlüssel haben sich nicht geändert. Der Umfang ist jedoch GEWACHSEN (neue Einträge: `admin.users.permissions`, `admin.orgs.*`, `admin.security.impersonate` sowie die gesamte `org.*`-Registry); alte Schlüssel funktionieren weiterhin. Der Matcher verhält sich nun über alle Scopes hinweg konsistent – Wildcards (`admin.*`) und hierarchische Präfix-Berechtigungen (`admin.users` gewährt `admin.users.ban`) funktionieren auf Plattform- und Organisationsebene identisch.

## Decorator-Fassaden {#decorator-façades}

Die Decorators `@RequirePlatformPermission` und `@RequireOrgPermission` kompilieren zu:

| Decorator                                     | Zugrunde liegende Form                                       |
|-----------------------------------------------|--------------------------------------------------------------|
| `@RequirePlatformPermission(p)`               | `@Public({auth:{permissions:[p]}})`                          |
| `@RequirePlatformPermission(p, { roles })`    | `@Public({auth:{permissions:[p], roles}})`                   |
| `@RequireOrgPermission(p)`                    | `@Public({auth:{policies:[org-permission:p:default]}})`      |
| `@RequireOrgPermission(p, { argIndex, field })` | `@Public({auth:{policies:[org-permission:p:argIdx.field]}})` |
| `@RequireAnyOrgPermission([a, b])`            | `@Public({auth:{policies:[org-permission:any:a,b:default]}})` |
| `@RequirePlatformOrOrgPermission(plat, org)`  | ODER-Verknüpfung (platform || org)                           |

Die Migration ist rein mechanisch. Der vorgefertigte Codemod (in `scripts/migrate-auth-decorators.mjs`) deckt beide Formen ab – alternativ können Sie auch einfach nach `@Public({ auth: { ` suchen und manuell umschreiben; die Plattform-Variante ist mit Abstand die häufigste.

## JWT-Claim `permVer` {#permver-jwt-claim}

Das Access-Token wurde um einen Claim erweitert:

```ts
{
  sub: '<userId>',
  roles: [...],
  permissions: [...],
  pv: 7,                  // ← NEW. Snapshot of user's permission-version counter at mint time.
  // ... existing claims
}
```

Verifier, die `pv` **nicht** prüfen, funktionieren weiterhin; das Feld wird ignoriert. Verifier, die `createRlsInvocationWrapper` aus `@yourorg/auth-utils` verwenden, erhalten die Durchsetzung von `pv` automatisch, sobald sie einen `permVerRedis`-Client übergeben.

Ein clientseitiger Handler sollte `PERMISSION_VERSION_STALE` (401) genauso behandeln wie `TOKEN_EXPIRED` – also den Refresh-Flow auslösen und den Aufruf wiederholen. Die kanonische Implementierung ergänzt die bestehende Refresh-on-401-Logik in Ihrem Netron-RPC-Wrapper um drei Zeilen.

## Benutzerspezifische Berechtigungs-Overrides {#per-user-permission-overrides}

Neue Schnittstelle; für bestehende Anwendungen ist keine Migration erforderlich – die Übernahme von Overrides ist rein additiv. Die relevanten Bestandteile:

- DB: `users.customPermissions: jsonb` (Migration 045).
- Service: `UserPermissionService.{grant, revoke, replaceAll, list}`.
- RPC: `adminListUserPermissions` / `adminGrantUserPermission` / `adminRevokeUserPermission` / `adminSetUserPermissions` auf `UsersService`, abgesichert über `admin.users.permissions`.
- Identische Struktur auf Organisations-Scope für `employees.customPermissions` über `EmployeePermissionService`.

Siehe [Benutzerspezifische Overrides](../../auth/overrides.md) für die Details zum Runtime-Verhalten.

## Aufteilung des RLS-Plugins {#rls-plugin-split}

Das bisherige einzelne `rlsPlugin({ allowUnfilteredQueries: true, requireContext: false })` wird durch zwei Plugin-Instanzen ersetzt:

```ts
const strict = rlsPlugin({ schema, bypassRoles: ['superadmin'], requireContext: true,  allowUnfilteredQueries: false });
const permissive = rlsPlugin({ schema, bypassRoles: ['superadmin'], requireContext: false, allowUnfilteredQueries: true });

for (const t of STRICT_RLS_TABLES) registerTablePlugins(t, [...existing, strict]);
for (const t of PERMISSIVE_RLS_TABLES) registerTablePlugins(t, [...existing, permissive]);
```

Wenn Ihre Anwendung Background-Worker oder Skripte enthält, die ohne authentifizierten Kontext auf STRICT-Tabellen (`audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles`) zugreifen, MÜSSEN diese in einen `'system'`-Rollenkontext wechseln – die bisherige stillschweigende Umgehung bei fehlendem Kontext existiert nicht mehr.

Siehe [RLS-Bridge](../../auth/rls-bridge.md) für den Bridge-Vertrag und die `'system'`-Ausnahmeregelung.

## Frontend {#frontend}

Die Darstellungs-Gates teilen sich in zwei Primitive auf:

```tsx
// Capability-based (preferred for new surfaces)
<PermissionGuard permission="admin.users.ban">…</PermissionGuard>

// Any-of (for routes accessible to multiple roles via different perms)
<PermissionGuard anyOf={['admin.users.list', 'admin.audit.view']}>…</PermissionGuard>

// Role-set (kept for the rare legitimate role-set semantics)
<RoleGuard roles={['admin', 'superadmin']}>…</RoleGuard>
```

Das Gate für den Bereich `/admin` war die tiefgreifendste Migration – zuvor schloss eine fest kodierte Rollenmenge `['admin','superadmin']` die Rollen `moderator` und `security` aus; nun öffnet `PermissionGuard` mit der gemeinsamen `anyOf`-Prüfung auf Admin-Berechtigungen den Bereich für jede Stufe, die über mindestens eine Admin-Fähigkeit verfügt.

## DTOs – entfernte Akteur-Felder {#dtos--removed-actor-fields}

Bei jedem `admin*`-RPC-DTO wurde das Feld `adminId: string` entfernt. Dasselbe gilt für `viewerId` bei `getProfile` / `getProfileByUsername` / `getFollowers` / `getFollowing`. Der Server leitet den Akteur über `actorId()` aus dem verifizierten JWT ab – es gibt für einen Client keine Möglichkeit mehr, vorzugeben, als ein anderer Admin zu handeln.

Falls Ihr Client diese Felder gesendet hat, lehnen die neuen DTOs sie an der Zod-Grenze ab; entfernen Sie das Feld einfach aus dem Aufruf.

## Schnelle Funktionsprüfung {#quick-sanity-check}

Nach dem Upgrade sollte jedes Backend:

1. Fehlerfrei über omnitron starten.
2. Bei `/health` den Status `HTTP 200` zurückgeben.
3. Beim ERSTEN authentifizierten Aufruf entweder nichts protokollieren (Normalfall) ODER `auth.session.fail_open`, falls Redis nicht erreichbar ist (das MED-2-Telemetrie-Tag).

Ein `PERMISSION_VERSION_STALE` (401) unmittelbar bei einer Rollenänderung ist der neue Normalfall – der clientseitige Refresh-Token-Flow behandelt dies transparent.
