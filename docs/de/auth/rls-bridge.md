---
sidebar_position: 4
id: "de/auth/rls-bridge"
slug: "/de/docs/auth/rls-bridge"
title: "RLS-Bridge"
description: "Designvorschlag zur Übertragung von Anwendungsberechtigungen in eine PostgreSQL-Row-Level-Security-Policy."
locale: "de"
canonicalId: "auth/rls-bridge"
canonicalSha256: "6d0b5a60e9e4e0dc"
---

# RLS-Bridge {#rls-bridge}

:::caution{title="Design-RFC"}
Der hier dokumentierte RLS-Bridge-Stack (Wrapper, `permVer`-Durchsetzung, generische Policy-Projektion) ist eine geplante Architektur und nicht das, was Omnitron heute ausliefert. Betrachten Sie die Code-Auszüge als Referenzmuster, die Sie in Ihrem eigenen Auth-Utils-Paket implementieren würden.
:::

Die Auth-Schicht darüber schützt **Aufrufe**. `@kysera/rls` schützt
**Zeilen**. Beide verwenden dieselbe Identität — den
`AuthContext` des Benutzers — überbrückt vom Netron-Aufruf-Wrapper
in den AsyncLocalStorage-Scope von @kysera RLS.

Diese Seite behandelt den Wrapper, die Struktur zur Policy-Erstellung und
die pro Anfrage ausgeführte Durchsetzung der Berechtigungsversion (`permVer`), die
denselben Hot Path wie der Wrapper nutzt.

## Der gemeinsame Wrapper {#the-shared-wrapper}

Jedes Backend in der Flotte (z. B. `main`, `accounting`, `storage`,
`messaging`, `analytics`) bindet DENSELBEN
`createRlsInvocationWrapper` aus `@yourorg/auth-utils` ein. Der
Wrapper führt bei jedem authentifizierten RPC **vier** Aufgaben aus:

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
zugrunde liegende Client dient sowohl für die permVer-Abfrage als auch als
Activity-Touch-Sink.

### Benutzeraktivität {#user-activity}

Der Helper `touchUserActivity` führt ein atomares
`SET omni:activity:dirty:{userId} <iso-now> NX EX 60` aus — höchstens
ein Redis-Schreibvorgang pro Benutzer alle 60 Sekunden, unabhängig vom
Anfragevolumen über alle fünf Backends hinweg. Ein dedizierter
`UserActivityFlusherService` in `main` läuft in einem 30-Sekunden-Intervall,
um den Dirty-Namespace per SCAN zu durchlaufen,
`users.last_active_at` per Batch mit einem durch `GREATEST()` begrenzten UPDATE FROM
VALUES zu aktualisieren (monoton und idempotent) und die Keys anschließend per UNLINK zu entfernen.

Die Verzögerung im ungünstigsten Fall von „Benutzer hat etwas getan“ bis „`users.last_active_at`
rückt vor“ beträgt `windowSeconds + flushIntervalMs` ≈ 90 Sekunden.
Es entsteht kein neuer RPC-Datenverkehr zwischen den Backends — jedes Backend schreibt in den
gemeinsamen Redis-Namespace; nur `main` liest.

## RLS-Policies {#rls-policies}

Eine Policy ist eine Allow-/Deny-/Filter-Regel pro Tabelle, die innerhalb des
Plugins VOR jedem SELECT / INSERT / UPDATE / DELETE ausgeführt wird. Die
Builder `defineRLSSchema`, `allow`, `deny` und `filter` bilden die
echte `@kysera/rls`-API, re-exportiert über
`@omnitron-dev/titan-database/rls`. Die Bedingungsfunktion
erhält einen `PolicyEvaluationContext`: `ctx.auth` für die Identität und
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
Bridge befüllt es aus dem `AuthContext` der Anwendung, sodass die
DB-Schicht dieselbe Identität sieht, die auch die aufrufseitigen Gates prüfen.

## Plugin-Stufen STRICT vs. PERMISSIVE {#strict-vs-permissive-plugin-tiers}

Eine einzelne Plugin-Instanz mit `allowUnfilteredQueries: true`
reduziert RLS in der Praxis auf einen unverbindlichen Hinweis. Das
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

| Stufe       | Tabellen                                                                     | Verhalten                                                                |
|-------------|----------------------------------------------------------------------------|--------------------------------------------------------------------------|
| STRICT      | `audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles` | Abfragen ohne Auth-Kontext → 0 Zeilen / abgelehnt. `'system'`-Ausnahme. |
| PERMISSIVE  | `posts`, `comments`, `organizations`, `employees`, `shops`, `products`, `orders`, `notifications`, `disputes` | Anonyme öffentliche Lesezugriffe funktionieren. Policies gelten für authentifizierte Aufrufer. |

Ein `'system'`-skipFor ist in jede Policy als legitime
Ausnahme für Migrationen, Hintergrund-Worker und explizite
Service-Layer-Transaktionen eingebaut.

## permVer-Zähler {#permver-counter}

Der Redis-Key `perm-v:{userId}` wird von jedem Codepfad hochgezählt,
der das effektive Berechtigungsset eines Benutzers verändert:

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

Auslöser für das Hochzählen (Produktion):

| Mutation                                          | Aufrufer                                            |
|---------------------------------------------------|---------------------------------------------------|
| Änderung der Plattformrolle (`adminUpdateRole`)   | `UsersService.adminUpdateRole`                    |
| Erteilung / Entzug einer Plattform-Überschreibung pro Benutzer | `UserPermissionService.{grant,revoke,replaceAll}` |
| Erteilung / Entzug einer Organisations-Überschreibung pro Mitarbeiter | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| Erzwungene Übertragung der Organisationsinhaberschaft | `OrganizationsService.forceTransferOwnership`     |

Das JWT trägt den Snapshot im `pv`-Claim. Der Aufruf-Wrapper jedes Backends
fragt bei jedem Aufruf den Live-Zähler ab —
bei Abweichung ⇒ `PERMISSION_VERSION_STALE` (401) ⇒ ein Client-Refresh
stellt ein neues JWT mit dem aktuellen Set aus.

## Redis-Fail-Open {#redis-fail-open}

Die permVer-Prüfung erfolgt nach dem Best-Effort-Prinzip: Ein Redis-Ausfall beim GET
fällt mit dem Log-Tag `auth.permver.fail_open` in den Fail-Open-Modus zurück, analog zu
`auth.session.fail_open` (MED-2). Der DB-seitige Pfad zum Widerrufen von Sessions
bleibt der maßgebliche Kill-Switch.

## Siehe auch {#see-also}

- [Benutzerspezifische Überschreibungen](./overrides.md) — was ein Hochzählen auslöst.
- [Audit-Trail](./audit-trail.md) — jedes Hochzählen wird zusammen mit der
  auslösenden Mutation im Audit-Log erfasst.
- `@kysera/rls`-Upstream-Dokumentation — Details zur Schema-Erstellung
  über die oben beschriebene Bridge hinaus.
