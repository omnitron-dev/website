---
sidebar_position: 50
id: "it/titan/migrations/auth-1-to-2"
slug: "/it/docs/titan/migrations/auth-1-to-2"
title: "Migrazione Auth v1 → v2"
description: "Proposta progettuale per migrare un'applicazione al modello di autorizzazione pianificato."
locale: "it"
canonicalId: "titan/migrations/auth-1-to-2"
canonicalSha256: "92fe5050cc5cb8e8"
---

# Migrazione: Auth v1 → v2 {#migration-auth-v1-v2}

:::caution{title="RFC di progettazione"}
Questo piano di migrazione accompagna lo stack di autorizzazione pianificato documentato in [Autenticazione e autorizzazione](../../auth/index.md). Il motore unificato dei permessi, il claim `pv` e il bridge RLS rappresentano la configurazione target, non modifiche già distribuite nella build corrente di Omnitron. Considerate i passaggi seguenti come il contratto di aggiornamento da consegnare a un team di piattaforma che adotta tale stack.
:::

La superficie Auth ha ottenuto un motore unificato dei permessi, facade per i decoratori, override per utente, propagazione live di `permVer` e una suddivisione più rigorosa dei livelli RLS. La struttura del JWT a livello di trasmissione ha acquisito un nuovo claim (`pv`); tutto il resto è retrocompatibile o migrabile tramite codemod.

Questa pagina elenca le modifiche ai call-site per un'applicazione esistente che effettua l'aggiornamento dalla superficie precedente all'unificazione.

## In sintesi {#tldr}

| Prima                                                           | Dopo                                                                               |
|-----------------------------------------------------------------|------------------------------------------------------------------------------------|
| `@Public({auth:{roles:['admin','superadmin'], permissions:['admin.users.ban']}})` | `@RequirePlatformPermission('admin.users.ban', { roles: ['admin','superadmin'] })` |
| `@Public({auth:{permissions:['admin.users.list']}})`             | `@RequirePlatformPermission('admin.users.list')`                                   |
| Metodo di servizio `this.requirePermission(actor, orgId, 'shops.create')` | (gradualmente) `@RequireOrgPermission('org.shops.create')` sull'RPC; mantenere la guardia a livello di servizio come difesa in profondità |
| Frontend `user.platformRole === 'admin'`                          | `usePermission('admin.x.y')` / `<PermissionGuard permission="admin.x.y">`           |
| Frontend `<RoleGuard roles={['admin','superadmin']}>`            | `<PermissionGuard anyOf={['admin.users.list', 'admin.audit.view', …]}>`             |
| `ADMIN_ROLES = ['admin','superadmin']` inline in tre file        | `import { ADMIN_ROLES, isAdminRole } from 'src/auth/admin-roles'`                   |

## Stringhe di permesso {#permission-strings}

Le chiavi dei permessi non sono cambiate. L'insieme È CRESCIUTO (nuove voci:
`admin.users.permissions`, `admin.orgs.*`,
`admin.security.impersonate`, l'intero registro `org.*`); le vecchie
chiavi continuano a funzionare. Il matcher è ora coerente in tutti gli
scope — i caratteri jolly (`admin.*`) e le concessioni gerarchiche per prefisso
(`admin.users` concede `admin.users.ban`) funzionano allo stesso modo su
piattaforma e organizzazione.

## Facade dei decoratori {#decorator-façades}

I decoratori `@RequirePlatformPermission` e `@RequireOrgPermission`
compilano in:

| Decoratore                                    | Sottostante                                                  |
|-----------------------------------------------|--------------------------------------------------------------|
| `@RequirePlatformPermission(p)`               | `@Public({auth:{permissions:[p]}})`                          |
| `@RequirePlatformPermission(p, { roles })`    | `@Public({auth:{permissions:[p], roles}})`                   |
| `@RequireOrgPermission(p)`                    | `@Public({auth:{policies:[org-permission:p:default]}})`      |
| `@RequireOrgPermission(p, { argIndex, field })` | `@Public({auth:{policies:[org-permission:p:argIdx.field]}})` |
| `@RequireAnyOrgPermission([a, b])`            | `@Public({auth:{policies:[org-permission:any:a,b:default]}})` |
| `@RequirePlatformOrOrgPermission(plat, org)`  | Composizione OR (platform || org)                            |

La migrazione è meccanica. Il codemod predefinito (in
`scripts/migrate-auth-decorators.mjs`) gestisce entrambe le forme —
oppure è sufficiente cercare `@Public({ auth: { ` con grep e riscrivere manualmente;
la variante di piattaforma è di gran lunga la più comune.

## Claim JWT `permVer` {#permver-jwt-claim}

Il token di accesso ha acquisito un claim:

```ts
{
  sub: '<userId>',
  roles: [...],
  permissions: [...],
  pv: 7,                  // ← NEW. Snapshot of user's permission-version counter at mint time.
  // ... existing claims
}
```

I verificatori che **non** controllano `pv` continuano a funzionare; il
campo viene ignorato. I verificatori che utilizzano
`createRlsInvocationWrapper` da `@yourorg/auth-utils` ottengono
l'applicazione di `pv` out of the box una volta passato un client
`permVerRedis`.

Un handler lato client dovrebbe trattare
`PERMISSION_VERSION_STALE` (401) allo stesso modo di `TOKEN_EXPIRED` —
attivare il flusso di refresh e riprovare la chiamata. L'implementazione
canonica aggiunge tre righe alla logica esistente di refresh su 401
nel wrapper RPC di Netron.

## Override dei permessi per utente {#per-user-permission-overrides}

Nuova superficie; le applicazioni esistenti non devono eseguire alcuna migrazione —
l'adozione degli override è puramente additiva. I componenti principali:

- DB: `users.customPermissions: jsonb` (migrazione 045).
- Servizio: `UserPermissionService.{grant, revoke, replaceAll, list}`.
- RPC: `adminListUserPermissions` / `adminGrantUserPermission`
  / `adminRevokeUserPermission` / `adminSetUserPermissions`
  su `UsersService`, protetti da `admin.users.permissions`.
- Struttura identica a livello di organizzazione su `employees.customPermissions`
  tramite `EmployeePermissionService`.

Consultare [Override per utente](../../auth/overrides.md) per i
dettagli a runtime.

## Suddivisione del plugin RLS {#rls-plugin-split}

Il singolo `rlsPlugin({ allowUnfilteredQueries: true,
requireContext: false })` precedente alla correzione viene sostituito da due istanze del plugin:

```ts
const strict = rlsPlugin({ schema, bypassRoles: ['superadmin'], requireContext: true,  allowUnfilteredQueries: false });
const permissive = rlsPlugin({ schema, bypassRoles: ['superadmin'], requireContext: false, allowUnfilteredQueries: true });

for (const t of STRICT_RLS_TABLES) registerTablePlugins(t, [...existing, strict]);
for (const t of PERMISSIVE_RLS_TABLES) registerTablePlugins(t, [...existing, permissive]);
```

Se la vostra applicazione ha worker in background o script che accedono a tabelle STRICT
(`audit_logs`, `platform_roles`, `users`, `user_sessions`,
`organization_roles`) senza un contesto autenticato, DEVONO
entrare in un contesto con ruolo `'system'` — il precedente bypass
silenzioso tramite contesto mancante non esiste più.

Consultare [Bridge RLS](../../auth/rls-bridge.md) per il contratto
del bridge e la via d'uscita `'system'`.

## Frontend {#frontend}

I gate di presentazione si dividono in due primitive:

```tsx
// Capability-based (preferred for new surfaces)
<PermissionGuard permission="admin.users.ban">…</PermissionGuard>

// Any-of (for routes accessible to multiple roles via different perms)
<PermissionGuard anyOf={['admin.users.list', 'admin.audit.view']}>…</PermissionGuard>

// Role-set (kept for the rare legitimate role-set semantics)
<RoleGuard roles={['admin', 'superadmin']}>…</RoleGuard>
```

Il gate della sezione `/admin` è stata la migrazione più impattante —
in precedenza un set di ruoli hard-coded `['admin','superadmin']` che
escludeva `moderator` e `security`; ora `PermissionGuard`
con il controllo any-of sui permessi di amministrazione comuni apre la sezione a ogni
livello che possiede almeno una capacità amministrativa.

## DTO — campi actor rimossi {#dtos--removed-actor-fields}

Da ogni DTO RPC `admin*` è stato rimosso il campo `adminId: string`.
Lo stesso vale per `viewerId` su `getProfile` / `getProfileByUsername` /
`getFollowers` / `getFollowing`. Il server ricava l'actor
dal JWT verificato tramite `actorId()` — non esiste più un
modo per un client di dichiarare di agire come un altro amministratore.

Se il client inviava questi campi, i nuovi DTO li rifiutano al
confine di validazione zod; è sufficiente eliminare il campo dalla chiamata.

## Verifica rapida {#quick-sanity-check}

Dopo l'aggiornamento, ogni backend dovrebbe:

1. Avviarsi tramite omnitron senza errori.
2. Restituire `HTTP 200` su `/health`.
3. Registrare nei log una voce alla PRIMA chiamata autenticata che riporti
   o nulla (percorso nominale) OPPURE `auth.session.fail_open`
   se Redis non è raggiungibile (il tag di telemetria MED-2).

Un errore `PERMISSION_VERSION_STALE` (401) nel momento in cui un ruolo cambia è
il nuovo comportamento normale — il flusso di refresh-token del client lo gestisce
in modo trasparente.
