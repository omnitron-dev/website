---
sidebar_position: 4
id: "de/auth/rls-bridge"
slug: "/de/docs/auth/rls-bridge"
title: "RLS-Brücke"
description: "Designvorschlag zur Übertragung von Anwendungsberechtigungen in eine Row-Level-Security-Richtlinie von PostgreSQL."
locale: "de"
canonicalId: "auth/rls-bridge"
canonicalSha256: "0cd833488be9f571"
---

# RLS-Brücke {#rls-bridge}

:::caution{title="Ausgelieferte Primitiven vs. Anwendungsarchitektur"}
Die Low-Level-Primitiven der RLS-Brücke werden **bereits ausgeliefert** in
`@omnitron-dev/titan/netron/auth` und `@omnitron-dev/titan-database/rls`:
`mapAuthToRLSAuthContext`, `mapAuthToRLSContext`, `withAuthRLSContext`,
`withSystemRLSContext`, `getCurrentRLSAuthContext` sowie die Guard-Dekoratoren
`@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`,
`@RequirePermission`, `@RequireAdmin`, `@RlsProtected` und `RlsGuardError`.
Der unten gezeigte High-Level-Anwendungs-Wrapper (`createRlsInvocationWrapper`, Redis-`permVer`-Durchsetzung und `touchUserActivity`-Flusher) ist eine
Referenzarchitektur, die Sie in Ihrem eigenen Anwendungs-Auth-Paket zusammenstellen.
:::

Die obige Auth-Schicht sichert **Aufrufe** ab. `@kysera/rls` sichert
**Zeilen** ab. Beide verwenden dieselbe Identität — den
`AuthContext` des Benutzers —, die vom Netron-Invocation-Wrapper
in den AsyncLocalStorage-Scope von @kysera RLS überbrückt wird.

Diese Seite behandelt den Wrapper, die Struktur der Richtliniendefinition sowie
die pro Anfrage erfolgende Durchsetzung der Berechtigungsversion (`permVer`), die
den Hot Path des Wrappers mitnutzt.

## Der gemeinsame Wrapper {#the-shared-wrapper}

Jedes Backend in der Flotte (z. B. `main`, `accounting`, `storage`,
`messaging`, `analytics`) bindet DENSELBEN
`createRlsInvocationWrapper` aus `@yourorg/auth-utils` ein. Der
Wrapper erledigt **vier** Dinge bei jedem authentifizierten RPC:

```ts
// packages/auth-utils/src/rls-invocation-wrapper.ts
export function createRlsInvocationWrapper(options) {
  return async (metadata, fn) => {
    const authCtx = metadata.get('authContext');
    if (!authCtx) return fn();                               // 1. anon → no RLS scope

    // 2. permVer check (stale-permissions defence)
    if (options.permVerRedis) {
      const tokenPv = authCtx.metadata?.pv ?? 0;
      const currentPv = parseInt(await options.permVerRedis.get(`perm-v:${authCtx.userId}`) ?? '0', 10);
      if (currentPv > tokenPv) {
        throw Object.assign(new Error('Permission version stale'), {
          code: 'PERMISSION_VERSION_STALE',
          statusCode: 401,
        });
      }
    }

    // 3. User-activity touch — debounced Redis marker that
    //    the flusher worker in `main` batches into
    //    `users.last_active_at`. Fire-and-forget; a Redis
    //    hiccup must never delay the request.
    if (options.activityRedis) {
      void touchUserActivity(options.activityRedis, authCtx.userId).catch(() => undefined);
    }

    // 4. RLS context propagation
    const rlsCtx = mapAuthToRLSContext(authCtx, { defaultTenantId: authCtx.metadata?.tenantId ?? 'default' });
    return rlsContext.runAsync(rlsCtx, fn);
  };
}
```

In `bootstrap.ts`:

```ts
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper({
    permVerRedis: deferredPermVerRedis.ref,
    activityRedis: deferredPermVerRedis.activityRef,
  }),
}
```

Die Referenz `deferredPermVerRedis` wird in `afterCreate` befüllt,
sobald Redis aus dem DI-Container aufgelöst werden kann; derselbe
zugrunde liegende Client dient sowohl als permVer-Lookup als auch als
Activity-Touch-Sink.

### Benutzeraktivität {#user-activity}

Der Helper `touchUserActivity` führt ein atomares
`SET omni:activity:dirty:{userId} <iso-now> NX EX 60` aus — höchstens
ein Redis-Schreibvorgang pro Benutzer alle 60 Sekunden, unabhängig vom
Anfragevolumen über alle fünf Backends hinweg. Ein dedizierter
`UserActivityFlusherService` in `main` läuft in einem 30-Sekunden-Intervall,
um den Dirty-Namespace per SCAN zu durchsuchen, ein Batch-Update von
`users.last_active_at` mit einem durch `GREATEST()` begrenzten UPDATE FROM
VALUES durchzuführen (monoton und idempotent) und anschließend die Keys mit UNLINK zu entfernen.

Die maximale Verzögerung zwischen „Benutzer hat etwas getan“ und „`users.last_active_at`
wird aktualisiert“ beträgt `windowSeconds + flushIntervalMs` ≈ 90 Sekunden.
Kein neuer RPC-Traffic zwischen den Backends — jedes Backend schreibt in den
gemeinsamen Redis-Namespace; nur `main` liest.

## RLS-Richtlinien {#rls-policies}

Eine Richtlinie ist ein Allow-/Deny-/Filter-Regelwerk pro Tabelle, das im
Plugin VOR jedem SELECT / INSERT / UPDATE / DELETE ausgeführt wird. Die
Builder `defineRLSSchema`, `allow`, `deny`, `filter` sind die
echte `@kysera/rls`-API, die aus
`@omnitron-dev/titan-database/rls` re-exportiert wird. Die Bedingungsfunktion
erhält einen `PolicyEvaluationContext`: `ctx.auth` für die Identität und
`ctx.row` (Lesen/Aktualisieren/Löschen) oder `ctx.data` (Erstellen) für den
zu bewertenden Datensatz:

```ts
// rls-schema.ts
import { defineRLSSchema, allow } from '@omnitron-dev/titan-database/rls';

export const platformRLSSchema = defineRLSSchema<Database>({
  users: {
    policies: [
      allow('read', () => true, { name: 'publicProfiles' }),
      allow('update', (ctx) => ctx.auth.userId === ctx.row?.id, { name: 'ownUpdate' }),
      allow('update', (ctx) => {
        const targetRole = (ctx.row?.platformRole as string) ?? 'user';
        return canModerateUserWithRole(ctx.auth.roles, targetRole);
      }, { name: 'tieredAdminUpdate' }),
    ],
    skipFor: ['system'],
    defaultDeny: false,
  },
  // …
});
```

`ctx.auth` (ein `RLSAuthContext`) enthält `userId`, `roles`,
`permissions`, `tenantId`, `attributes` und `isSystem` — die
Brücke befüllt ihn aus dem `AuthContext` der Anwendung, sodass die
DB-Schicht dieselbe Identität sieht, die auch die aufrufseitigen Gates prüfen.

## STRICT- vs. PERMISSIVE-Plugin-Stufen {#strict-vs-permissive-plugin-tiers}

Eine einzelne Plugin-Instanz mit `allowUnfilteredQueries: true`
reduziert RLS erfahrungsgemäß auf einen unverbindlichen Hinweis. Das
Schema ist über zwei Plugin-Instanzen in zwei Stufen unterteilt:

```ts
// modules/rbac/rls-plugins.ts
const strict = rlsPlugin({
  schema: platformRLSSchema,
  bypassRoles: ['superadmin'],
  requireContext: true,         // fail closed on missing context
  allowUnfilteredQueries: false, // fail closed on missing filters
});

const permissive = rlsPlugin({
  schema: platformRLSSchema,
  bypassRoles: ['superadmin'],
  requireContext: false,         // anonymous reads OK
  allowUnfilteredQueries: true,
});

for (const t of STRICT_RLS_TABLES) registerTablePlugins(t, […existing, strict]);
for (const t of PERMISSIVE_RLS_TABLES) registerTablePlugins(t, […existing, permissive]);
```

| Stufe       | Tabellen                                                                   | Verhalten                                                                   |
|-------------|----------------------------------------------------------------------------|-----------------------------------------------------------------------------|
| STRICT      | `audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles` | Abfragen ohne Auth-Kontext → 0 Zeilen / abgelehnt. `'system'`-Ausnahme.     |
| PERMISSIVE  | `posts`, `comments`, `organizations`, `employees`, `shops`, `products`, `orders`, `notifications`, `disputes` | Anonyme öffentliche Lesezugriffe funktionieren. Richtlinien gelten für authentifizierte Aufrufer. |

Ein `'system'`-skipFor ist in jede Richtlinie als legitimer
Ausweg für Migrationen, Background-Worker und explizite
Service-Layer-Transaktionen eingebaut.

## permVer-Zähler {#permver-counter}

Der Redis-Key `perm-v:{userId}` wird durch jeden Codepfad hochgezählt,
der die effektive Berechtigungsmenge eines Benutzers verändert:

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

Inkrementierungsstellen (Produktion):

| Änderung                                                   | Aufrufer                                              |
|------------------------------------------------------------|-------------------------------------------------------|
| Änderung der Plattformrolle (`adminUpdateRole`)            | `UsersService.adminUpdateRole`                        |
| Benutzerspezifisches Plattform-Override gewähren / entziehen | `UserPermissionService.{grant,revoke,replaceAll}`     |
| Mitarbeiterspezifisches Org-Override gewähren / entziehen  | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| Übertragung der Org-Eigentümerschaft erzwingen             | `OrganizationsService.forceTransferOwnership`         |

Das JWT trägt den Snapshot im `pv`-Claim. Der Invocation-Wrapper jedes
Backends fragt bei jedem Aufruf den Live-Zähler ab —
eine Abweichung ⇒ `PERMISSION_VERSION_STALE` (401) ⇒ ein Client-Refresh
stellt ein neues JWT mit dem aktuellen Stand aus.

## Redis-Fail-Open {#redis-fail-open}

Die permVer-Prüfung erfolgt nach dem Best-Effort-Prinzip: Ein Redis-Ausfall bei GET fällt
mit dem Log-Tag `auth.permver.fail_open` offen aus, analog zu
`auth.session.fail_open` (MED-2). Der DB-seitige Session-Revoke-Pfad
bleibt der maßgebliche Kill-Switch.

## Siehe auch {#see-also}

- [Benutzerspezifische Overrides](./overrides.md) — was eine Erhöhung auslöst.
- [Audit-Trail](./audit-trail.md) — jede Erhöhung wird zusammen mit der
  auslösenden Änderung im Audit-Log protokolliert.
- `@kysera/rls` Upstream-Dokumentation — Details zur Schema-Erstellung
  über die obige Brücke hinaus.
