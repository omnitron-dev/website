---
sidebar_position: 4
id: "it/auth/rls-bridge"
slug: "/it/docs/auth/rls-bridge"
title: "Bridge RLS"
description: "Proposta architetturale per propagare i permessi applicativi in una policy di sicurezza a livello di riga su PostgreSQL."
locale: "it"
canonicalId: "auth/rls-bridge"
canonicalSha256: "44ca43323cde0b20"
---

# Bridge RLS {#rls-bridge}

:::caution{title="Primitive già disponibili rispetto all'architettura applicativa"}
Le primitive di basso livello del bridge RLS sono **già disponibili** in
`@omnitron-dev/titan/netron/auth` e `@omnitron-dev/titan-database/rls`:
`mapAuthToRLSAuthContext`, `mapAuthToRLSContext`, `withAuthRLSContext`,
`withSystemRLSContext`, oltre a `getCurrentRLSAuthContext` (esportata solo da
`@omnitron-dev/titan/netron/auth`) e ai decoratori di guardia
`@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`,
`@RequirePermission`, `@RequireAdmin`, `@RlsProtected` e `RlsGuardError`
(nota: `@RequireRlsContext({ permissions })` verifica i permessi in modalità **ANY-of** tramite
`.some(...)`, a differenza di `@Auth({ permissions })` di Netron che verifica in modalità **ALL-of**).
Il wrapper applicativo di livello superiore (`createRlsInvocationWrapper`, l'enforcement
di `permVer` su Redis e il flusher `touchUserActivity`) mostrato di seguito rappresenta
un'architettura di riferimento da comporre nel proprio pacchetto di autenticazione applicativo.
:::

Il livello di autenticazione sopra descritto controlla l'accesso alle **chiamate**. `@kysera/rls` controlla l'accesso alle
**righe**. Entrambi utilizzano la stessa identità — l'`AuthContext` dell'utente — propagata dal wrapper di invocazione Netron
nello scope `AsyncLocalStorage` di @kysera RLS.

Questa pagina illustra il wrapper, la struttura per la definizione delle policy e
l'enforcement per singola richiesta della versione dei permessi (`permVer`) che
condivide il percorso critico (hot path) del wrapper.

## Il wrapper condiviso {#the-shared-wrapper}

Ogni backend della flotta (ad es. `main`, `accounting`, `storage`,
`messaging`, `analytics`) collega lo STESSO
`createRlsInvocationWrapper` da `@yourorg/auth-utils`. Il
wrapper esegue **quattro** operazioni su ogni RPC autenticata:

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
sink per l'aggiornamento dell'attività.

### Attività dell'utente {#user-activity}

L'helper `touchUserActivity` esegue un'operazione atomica
`SET omni:activity:dirty:{userId} <iso-now> NX EX 60` — al massimo
una scrittura su Redis per utente ogni 60 secondi, indipendentemente dal volume
di richieste su tutti e cinque i backend. Un servizio dedicato
`UserActivityFlusherService` in `main` viene eseguito a intervalli di 30 secondi
per effettuare una SCAN del namespace dirty, aggiornare in batch
`users.last_active_at` con una UPDATE FROM VALUES limitata tramite `GREATEST()`
(monotonica e idempotente), quindi eseguire UNLINK sulle chiavi.

La latenza nel caso peggiore dal momento in cui "l'utente ha eseguito un'azione" all'avanzamento di "`users.last_active_at`"
è pari a `windowSeconds + flushIntervalMs` ≈ 90 secondi.
Nessun nuovo traffico RPC tra backend — ciascun backend scrive nel
namespace Redis condiviso; solo `main` legge.

## Policy RLS {#rls-policies}

Una policy è una regola per singola tabella di tipo allow/deny/filter che viene eseguita all'interno del
plugin PRIMA di ogni SELECT / INSERT / UPDATE / DELETE. I builder
`defineRLSSchema`, `allow`, `deny`, `filter` costituiscono la
reale API di `@kysera/rls`, riesportata da
`@omnitron-dev/titan-database/rls`. La funzione di condizione
riceve un `PolicyEvaluationContext`: `ctx.auth` per l'identità e
`ctx.row` (lettura/aggiornamento/eliminazione) oppure `ctx.data` (creazione) per il
record in fase di valutazione:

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

`ctx.auth` (un `RLSAuthContext`) contiene `userId`, `roles`,
`permissions`, `tenantId`, `attributes` e `isSystem` — il
bridge lo popola a partire dall'`AuthContext` dell'applicazione in modo che il
livello DB veda la stessa identità verificata dai gate sul lato chiamata.

## Livelli di plugin STRICT e PERMISSIVE {#strict-vs-permissive-plugin-tiers}

Una singola istanza di plugin con `allowUnfilteredQueries: true`
storicamente riduce l'RLS a un semplice suggerimento non vincolante. Lo
schema viene suddiviso in due livelli tramite due istanze di plugin:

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
| STRICT      | `audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles` | Le query senza contesto di autenticazione → 0 righe / rifiutate. Via d'uscita `'system'`. |
| PERMISSIVE  | `posts`, `comments`, `organizations`, `employees`, `shops`, `products`, `orders`, `notifications`, `disputes` | Le letture pubbliche anonime funzionano. Le policy si applicano ai chiamanti autenticati. |

Un skipFor per `'system'` è integrato in ogni policy come via d'uscita
legittima per migrazioni, worker in background e transazioni esplicite
a livello di servizio.

## Contatore permVer {#permver-counter}

La chiave Redis `perm-v:{userId}` viene incrementata da qualsiasi percorso di codice
che modifichi l'insieme effettivo dei permessi di un utente:

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

Punti di incremento (produzione):

| Mutazione                                         | Chiamante                                         |
|---------------------------------------------------|---------------------------------------------------|
| Cambio di ruolo a livello di piattaforma (`adminUpdateRole`) | `UsersService.adminUpdateRole`                    |
| Concessione / revoca override di piattaforma per singolo utente | `UserPermissionService.{grant,revoke,replaceAll}` |
| Concessione / revoca override organizzazione per singolo dipendente | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| Trasferimento forzato della proprietà dell'organizzazione | `OrganizationsService.forceTransferOwnership`     |

Il JWT trasporta lo snapshot nel claim `pv`. Il wrapper di invocazione
di ogni backend consulta il contatore live a ogni chiamata —
una discrepanza ⇒ `PERMISSION_VERSION_STALE` (401) ⇒ il refresh lato client
emette un nuovo JWT con l'insieme aggiornato.

## Fail-open di Redis {#redis-fail-open}

La verifica di permVer è best-effort: un'indisponibilità di Redis in fase di GET va in
fail-open con il tag di log `auth.permver.fail_open`, rispecchiando
`auth.session.fail_open` (MED-2). Il percorso di revoca della sessione lato DB
rimane il kill switch autorevole.

## Vedi anche {#see-also}

- [Override per singolo utente](./overrides.md) — cosa attiva un incremento.
- [Audit trail](./audit-trail.md) — ogni incremento viene registrato nei log di audit
  insieme alla mutazione che lo ha generato.
- Documentazione upstream di `@kysera/rls` — dettagli sulla scrittura degli schema
  oltre al bridge illustrato sopra.
