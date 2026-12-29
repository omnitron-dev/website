---
sidebar_position: 4
id: "it/auth/rls-bridge"
slug: "/it/docs/auth/rls-bridge"
title: "Bridge RLS"
description: "Proposta di progettazione per propagare i permessi applicativi in una policy di sicurezza a livello di riga su PostgreSQL."
locale: "it"
canonicalId: "auth/rls-bridge"
canonicalSha256: "a77bcb064481429e"
---

# Bridge RLS {#rls-bridge}

:::caution{title="Primitive integrate vs architettura applicativa"}
Le primitive di basso livello per il bridge RLS sono **già incluse** in
`@omnitron-dev/titan/netron/auth` e `@omnitron-dev/titan-database/rls`:
`mapAuthToRLSAuthContext`, `mapAuthToRLSContext`, `withAuthRLSContext`,
`withSystemRLSContext`, `getCurrentRLSAuthContext`, oltre ai decoratori guard
`@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`,
`@RequirePermission`, `@RequireAdmin`, `@RlsProtected` e `RlsGuardError`
(nota: `@RequireRlsContext({ permissions })` verifica che sia presente **ALMENO UNO** dei permessi tramite
`.some(...)`, a differenza di `@Auth({ permissions })` di Netron che verifica **TUTTI** i permessi).
Il wrapper applicativo di livello superiore (`createRlsInvocationWrapper`, verifica di
`permVer` su Redis e flusher `touchUserActivity`) mostrato di seguito è un'architettura di
riferimento da comporre nel proprio pacchetto di autenticazione applicativa.
:::

Il livello di autenticazione sopra descritto controlla l'accesso alle **chiamate**. `@kysera/rls` controlla
l'accesso alle **righe**. Entrambi utilizzano la stessa identità — l'`AuthContext` dell'utente —
propagata dal wrapper di invocazione Netron nello scope AsyncLocalStorage di @kysera RLS.

Questa pagina illustra il wrapper, la struttura di definizione delle policy e la verifica
per richiesta della versione dei permessi (`permVer`) che condivide il percorso critico (hot path) del wrapper.

## Il wrapper condiviso {#the-shared-wrapper}

Ogni backend del parco servizi (ad es. `main`, `accounting`, `storage`,
`messaging`, `analytics`) collega lo STESSO
`createRlsInvocationWrapper` da `@yourorg/auth-utils`. Il wrapper
esegue **quattro** operazioni su ogni RPC autenticata:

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

Il riferimento `deferredPermVerRedis` viene popolato in `afterCreate`
non appena Redis è risolvibile dal container DI; lo stesso
client sottostante funge sia da lookup per permVer sia da
destinazione per l'aggiornamento dell'attività.

### Attività utente {#user-activity}

L'helper `touchUserActivity` esegue un comando atomico
`SET omni:activity:dirty:{userId} <iso-now> NX EX 60` — al massimo
una scrittura su Redis per utente ogni 60 secondi, indipendentemente dal volume
di richieste su tutti e cinque i backend. Un servizio dedicato
`UserActivityFlusherService` in `main` viene eseguito a intervalli di 30 secondi
per effettuare una SCAN del namespace dirty, aggiornare in batch
`users.last_active_at` con un UPDATE FROM VALUES limitato tramite `GREATEST()`
(monotono e idempotente) e infine eseguire UNLINK sulle chiavi.

La latenza nel caso peggiore tra l'azione dell'utente e l'avanzamento di
`users.last_active_at` è `windowSeconds + flushIntervalMs` ≈ 90 secondi.
Nessun nuovo traffico RPC tra backend: ogni backend scrive nel
namespace Redis condiviso; solo `main` legge.

## Policy RLS {#rls-policies}

Una policy è una regola allow/deny/filter per singola tabella eseguita all'interno
del plugin PRIMA di ogni SELECT / INSERT / UPDATE / DELETE. I builder
`defineRLSSchema`, `allow`, `deny`, `filter` costituiscono la
vera API di `@kysera/rls`, riesportata da
`@omnitron-dev/titan-database/rls`. La funzione di condizione
riceve un `PolicyEvaluationContext`: `ctx.auth` per l'identità e
`ctx.row` (lettura/aggiornamento/eliminazione) o `ctx.data` (creazione) per il
record in valutazione:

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

`ctx.auth` (un `RLSAuthContext`) trasporta `userId`, `roles`,
`permissions`, `tenantId`, `attributes` e `isSystem` — il
bridge lo popola dall'`AuthContext` dell'applicazione in modo che il
livello DB veda la stessa identità verificata dai controlli lato chiamata.

## Livelli di plugin STRICT vs PERMISSIVE {#strict-vs-permissive-plugin-tiers}

Una singola istanza del plugin con `allowUnfilteredQueries: true`
storicamente riduce RLS a un semplice suggerimento consultivo. Lo
schema è suddiviso in due livelli tramite due istanze del plugin:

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

| Livello     | Tabelle                                                                    | Comportamento                                                            |
|-------------|----------------------------------------------------------------------------|--------------------------------------------------------------------------|
| STRICT      | `audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles` | Query senza contesto auth → 0 righe / rifiutate. Via di uscita `'system'`. |
| PERMISSIVE  | `posts`, `comments`, `organizations`, `employees`, `shops`, `products`, `orders`, `notifications`, `disputes` | Le letture pubbliche anonime funzionano. Le policy si applicano ai chiamanti autenticati. |

Uno skipFor per `'system'` è integrato in ogni policy come meccanismo
legittimo di bypass per migrazioni, worker in background e transazioni
esplicite a livello di servizio.

## Contatore permVer {#permver-counter}

La chiave Redis `perm-v:{userId}` viene incrementata da qualsiasi percorso di codice
che modifica l'insieme effettivo dei permessi di un utente:

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

Punti di incremento (produzione):

| Mutazione                                         | Chiamante                                         |
|---------------------------------------------------|---------------------------------------------------|
| Cambio ruolo di piattaforma (`adminUpdateRole`)   | `UsersService.adminUpdateRole`                    |
| Concessione / revoca override di piattaforma per utente | `UserPermissionService.{grant,revoke,replaceAll}` |
| Concessione / revoca override org per dipendente  | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| Trasferimento forzato proprietà organizzazione    | `OrganizationsService.forceTransferOwnership`     |

Il JWT trasporta lo snapshot nel claim `pv`. Il wrapper di invocazione
di ogni backend consulta il contatore live a ogni chiamata —
una mancata corrispondenza ⇒ `PERMISSION_VERSION_STALE` (401) ⇒ il refresh del client
emette un nuovo JWT con l'insieme aggiornato.

## Fail-open su Redis {#redis-fail-open}

Il controllo permVer è best-effort: un'indisponibilità di Redis su una GET va
in fail-open con il tag di log `auth.permver.fail_open`, rispecchiando
`auth.session.fail_open` (MED-2). Il percorso di revoca della sessione lato DB
rimane il kill switch autorevole.

## Vedi anche {#see-also}

- [Override per utente](./overrides.md) — cosa attiva un incremento.
- [Audit trail](./audit-trail.md) — ogni incremento viene registrato nell'audit log
  insieme alla mutazione che lo ha attivato.
- Documentazione upstream di `@kysera/rls` — dettagli sulla scrittura degli schema
  oltre al bridge descritto sopra.
