---
sidebar_position: 4
id: "it/auth/rls-bridge"
slug: "/it/docs/auth/rls-bridge"
title: "Bridge RLS"
description: "Proposta di progettazione per propagare i permessi dell'applicazione in una policy di sicurezza a livello di riga di PostgreSQL."
locale: "it"
canonicalId: "auth/rls-bridge"
canonicalSha256: "6d0b5a60e9e4e0dc"
---

# Bridge RLS {#rls-bridge}

:::caution{title="RFC di progettazione"}
Lo stack RLS-bridge documentato in questa pagina (wrapper, verifica `permVer`, proiezione generica delle policy) è un'architettura pianificata, non ciò che Omnitron distribuisce attualmente. Considerate gli estratti di codice come schemi di riferimento da implementare nel vostro pacchetto auth-utils.
:::

Il livello auth descritto sopra controlla l'accesso alle **chiamate**. `@kysera/rls` controlla l'accesso alle
**righe**. Entrambi utilizzano la stessa identità — l'`AuthContext`
dell'utente — propagata tramite bridge dal wrapper di invocazione Netron
nello scope AsyncLocalStorage di @kysera RLS.

Questa pagina tratta il wrapper, la struttura per la definizione delle policy e
l'enforcement per singola richiesta della versione dei permessi (`permVer`) che
condivide il percorso critico del wrapper.

## Il wrapper condiviso {#the-shared-wrapper}

Ogni backend nella flotta (ad es. `main`, `accounting`, `storage`,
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
una volta che Redis è risolvibile dal container DI; lo stesso
client sottostante funge sia da lookup per permVer sia da
sink per l'aggiornamento dell'attività.

### Attività utente {#user-activity}

L'helper `touchUserActivity` esegue un comando atomico
`SET omni:activity:dirty:{userId} <iso-now> NX EX 60` — al massimo
una scrittura Redis per utente ogni 60 secondi, indipendentemente dal volume
di richieste su tutti e cinque i backend. Un
`UserActivityFlusherService` dedicato in `main` viene eseguito a intervalli
di 30 secondi per eseguire una SCAN del namespace dirty, aggiornare in batch
`users.last_active_at` con un'istruzione UPDATE FROM VALUES limitata tramite `GREATEST()`
(monotonica e idempotente), quindi eseguire UNLINK sulle chiavi.

La latenza nel caso peggiore dal momento in cui "l'utente ha fatto qualcosa" a quando "`users.last_active_at`
avanza" è `windowSeconds + flushIntervalMs` ≈ 90 secondi.
Nessun nuovo traffico RPC tra backend — ciascun backend scrive nel
namespace Redis condiviso; solo `main` legge.

## Policy RLS {#rls-policies}

Una policy è una regola allow/deny/filter per tabella che viene eseguita all'interno del
plugin PRIMA di ogni SELECT / INSERT / UPDATE / DELETE. I
builder `defineRLSSchema`, `allow`, `deny`, `filter` costituiscono la
reale API `@kysera/rls`, riesportata da
`@omnitron-dev/titan-database/rls`. La funzione di condizione
riceve un `PolicyEvaluationContext`: `ctx.auth` per l'identità e
`ctx.row` (lettura/aggiornamento/eliminazione) oppure `ctx.data` (creazione) per il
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

`ctx.auth` (un `RLSAuthContext`) contiene `userId`, `roles`,
`permissions`, `tenantId`, `attributes` e `isSystem` — il
bridge lo popola a partire dall'`AuthContext` dell'applicazione in modo che il
livello DB veda la stessa identità verificata dai gate sul lato chiamata.

## Livelli di plugin STRICT e PERMISSIVE {#strict-vs-permissive-plugin-tiers}

Una singola istanza del plugin con `allowUnfilteredQueries: true`
riduce storicamente l'RLS a un semplice suggerimento consultivo. Lo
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
| STRICT      | `audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles` | Query senza auth context → 0 righe / rifiutate. Via d'uscita `'system'`. |
| PERMISSIVE  | `posts`, `comments`, `organizations`, `employees`, `shops`, `products`, `orders`, `notifications`, `disputes` | Le letture pubbliche anonime funzionano. Le policy si applicano ai chiamanti autenticati. |

Un skipFor per `'system'` è integrato in ogni policy come via d'uscita
legittima per migrazioni, worker in background e transazioni
esplicite del livello di servizio.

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
| Cambio ruolo di piattaforma (`adminUpdateRole`)   | `UsersService.adminUpdateRole`                    |
| Concessione / revoca override di piattaforma per utente | `UserPermissionService.{grant,revoke,replaceAll}` |
| Concessione / revoca override org per dipendente  | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| Trasferimento forzato proprietà org               | `OrganizationsService.forceTransferOwnership`     |

Il JWT trasporta lo snapshot nel claim `pv`. Il wrapper di invocazione
di ogni backend consulta il contatore live a ogni chiamata —
una discrepanza ⇒ `PERMISSION_VERSION_STALE` (401) ⇒ il refresh del client
emette un nuovo JWT con l'insieme aggiornato.

## Fail-open di Redis {#redis-fail-open}

La verifica di permVer è best-effort: un'indisponibilità di Redis su GET opera in modalità fail-open
con un tag di log `auth.permver.fail_open`, rispecchiando
`auth.session.fail_open` (MED-2). Il percorso di revoca della sessione lato DB
rimane l'interruttore di blocco autorevole.

## Vedi anche {#see-also}

- [Override per utente](./overrides.md) — cosa attiva un incremento.
- [Traccia di audit](./audit-trail.md) — ogni incremento viene registrato nell'audit log
  insieme alla mutazione che lo ha attivato.
- Documentazione upstream di `@kysera/rls` — dettagli sulla definizione dello schema
  oltre al bridge descritto sopra.
