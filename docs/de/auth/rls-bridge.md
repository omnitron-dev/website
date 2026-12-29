---
sidebar_position: 4
id: "de/auth/rls-bridge"
slug: "/de/docs/auth/rls-bridge"
title: "RLS-Bridge"
description: "Designvorschlag zur Übertragung von Anwendungsberechtigungen in eine PostgreSQL-Row-Level-Security-Policy."
locale: "de"
canonicalId: "auth/rls-bridge"
canonicalSha256: "a77bcb064481429e"
---

# RLS-Bridge {#rls-bridge}

:::caution{title="Mitgelieferte Primitive vs. Anwendungsarchitektur"}
Die Low-Level-Primitive der RLS-Bridge werden **bereits** in
`@omnitron-dev/titan/netron/auth` und `@omnitron-dev/titan-database/rls` mitgeliefert:
`mapAuthToRLSAuthContext`, `mapAuthToRLSContext`, `withAuthRLSContext`,
`withSystemRLSContext`, `getCurrentRLSAuthContext` sowie die Guard-Decorators
`@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`,
`@RequirePermission`, `@RequireAdmin`, `@RlsProtected` und `RlsGuardError`
(Hinweis: `@RequireRlsContext({ permissions })` prüft **ANY-of**-Berechtigungen über
`.some(...)`, im Gegensatz zu Netron `@Auth({ permissions })`, das **ALL-of** prüft).
Der unten gezeigte übergeordnete Anwendungs-Wrapper (`createRlsInvocationWrapper`, Redis-`permVer`-Durchsetzung
und `touchUserActivity`-Flusher) ist eine Referenzarchitektur, die Sie in Ihrem eigenen
Anwendungs-Auth-Paket zusammenstellen.
:::

Die obige Auth-Schicht steuert den Zugriff auf **Aufrufe**. `@kysera/rls` steuert den Zugriff auf
**Zeilen**. Beide verwenden dieselbe Identität — den
`AuthContext` des Benutzers —, die vom Netron-Invocation-Wrapper
in den AsyncLocalStorage-Scope von @kysera RLS überbrückt wird.

Diese Seite behandelt den Wrapper, die Struktur der Policy-Erstellung sowie
die Durchsetzung der Berechtigungsversion pro Anfrage (`permVer`), die sich
den Hot Path des Wrappers teilt.

## Der gemeinsame Wrapper {#the-shared-wrapper}

Jedes Backend in der Flotte (z. B. `main`, `accounting`, `storage`,
`messaging`, `analytics`) bindet DENSELBEN
`createRlsInvocationWrapper` aus `@yourorg/auth-utils` ein. Der
Wrapper übernimmt bei jedem authentifizierten RPC **vier** Aufgaben:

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
sobald Redis über den DI-Container aufgelöst werden kann; derselbe
zugrundeliegende Client dient sowohl als permVer-Lookup als auch als
Senke für Aktivitäts-Updates.

### Benutzeraktivität {#user-activity}

Der Helper `touchUserActivity` führt ein atomares
`SET omni:activity:dirty:{userId} <iso-now> NX EX 60` aus — höchstens
ein Redis-Schreibvorgang pro Benutzer alle 60 Sekunden, unabhängig vom Anfragevolumen
über alle fünf Backends hinweg. Ein dedizierter
`UserActivityFlusherService` in `main` läuft im 30-Sekunden-Intervall,
um den Dirty-Namespace per SCAN zu durchsuchen,
`users.last_active_at` per Batch mit einem durch `GREATEST()` begrenzten UPDATE FROM
VALUES (monoton und idempotent) zu aktualisieren und anschließend die Keys per UNLINK zu entfernen.

Die maximale Verzögerung zwischen „Benutzer hat etwas getan“ und „`users.last_active_at`
wird aktualisiert“ beträgt `windowSeconds + flushIntervalMs` ≈ 90 Sekunden.
Es entsteht kein neuer RPC-Datenverkehr zwischen Backends — jedes Backend schreibt in den
gemeinsamen Redis-Namespace; nur `main` liest daraus.

## RLS-Policies {#rls-policies}

Eine Policy ist eine tabellenbezogene Allow-/Deny-/Filter-Regel, die im
Plugin VOR jedem SELECT / INSERT / UPDATE / DELETE ausgeführt wird. Die Builder
`defineRLSSchema`, `allow`, `deny`, `filter` stammen aus der
echten `@kysera/rls`-API und werden aus
`@omnitron-dev/titan-database/rls` re-exportiert. Die Bedingungsfunktion
erhält einen `PolicyEvaluationContext`: `ctx.auth` für die Identität sowie
`ctx.row` (Lesen/Aktualisieren/Löschen) oder `ctx.data` (Erstellen) für den
zu prüfenden Datensatz:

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
Bridge befüllt ihn aus dem `AuthContext` der Anwendung, sodass die
DB-Schicht dieselbe Identität sieht, die auch die aufrufseitigen Gates prüfen.

## Plugin-Stufen STRICT vs. PERMISSIVE {#strict-vs-permissive-plugin-tiers}

Eine einzelne Plugin-Instanz mit `allowUnfilteredQueries: true`
reduziert RLS historisch gesehen auf einen unverbindlichen Hinweis. Das
Schema wird über zwei Plugin-Instanzen in zwei Stufen aufgeteilt:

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

| Stufe       | Tabellen                                                                   | Verhalten                                                                |
|-------------|----------------------------------------------------------------------------|--------------------------------------------------------------------------|
| STRICT      | `audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles` | Abfragen ohne Auth-Kontext → 0 Zeilen / abgelehnt. `'system'`-Ausnahme. |
| PERMISSIVE  | `posts`, `comments`, `organizations`, `employees`, `shops`, `products`, `orders`, `notifications`, `disputes` | Anonyme öffentliche Lesezugriffe funktionieren. Policies gelten für authentifizierte Aufrufer. |

Ein `'system'`-skipFor ist in jede Policy als legitime
Ausnahme für Migrationen, Background-Worker und explizite
Service-Layer-Transaktionen eingebaut.

## permVer-Zähler {#permver-counter}

Der Redis-Key `perm-v:{userId}` wird von jedem Codepfad hochgezählt,
der die effektive Berechtigungsmenge eines Benutzers verändert:

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

Auslösestellen (Produktion):

| Änderung                                          | Aufrufer                                          |
|---------------------------------------------------|---------------------------------------------------|
| Änderung der Plattformrolle (`adminUpdateRole`)   | `UsersService.adminUpdateRole`                    |
| Benutzerspezifische Plattform-Override-Erteilung / -Entziehung | `UserPermissionService.{grant,revoke,replaceAll}` |
| Mitarbeiterspezifische Org-Override-Erteilung / -Entziehung | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| Erzwungene Übertragung der Org-Inhaberschaft      | `OrganizationsService.forceTransferOwnership`     |

Das JWT trägt den Snapshot im Claim `pv`. Der Invocation-Wrapper jedes Backends
prüft bei jedem Aufruf den Live-Zähler — bei einer Abweichung folgt
`PERMISSION_VERSION_STALE` (401) ⇒ ein Client-Refresh
stellt ein neues JWT mit der aktuellen Berechtigungsmenge aus.

## Redis Fail-Open {#redis-fail-open}

Die permVer-Prüfung erfolgt nach dem Best-Effort-Prinzip: Ein Redis-Ausfall beim GET fällt
offen durch (Fail-Open) mit dem Log-Tag `auth.permver.fail_open`, analog zu
`auth.session.fail_open` (MED-2). Der DB-seitige Pfad zum Widerrufen von Sitzungen
bleibt der maßgebliche Kill-Switch.

## Siehe auch {#see-also}

- [Benutzerspezifische Overrides](./overrides.md) — was eine Erhöhung des Zählers auslöst.
- [Audit-Trail](./audit-trail.md) — jede Erhöhung wird zusammen mit der
  auslösenden Änderung im Audit-Log protokolliert.
- Upstream-Dokumentation von `@kysera/rls` — Details zur Schema-Erstellung,
  die über die obige Bridge hinausgehen.
