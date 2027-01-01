---
sidebar_position: 4
id: "fr/auth/rls-bridge"
slug: "/fr/docs/auth/rls-bridge"
title: "Passerelle RLS"
description: "Proposition de conception pour transmettre les permissions applicatives vers une politique de sécurité au niveau des lignes PostgreSQL."
locale: "fr"
canonicalId: "auth/rls-bridge"
canonicalSha256: "44ca43323cde0b20"
---

# Passerelle RLS {#rls-bridge}

:::caution{title="Primitives fournies vs architecture applicative"}
Les primitives bas niveau de la passerelle RLS **sont déjà fournies** dans
`@omnitron-dev/titan/netron/auth` et `@omnitron-dev/titan-database/rls` :
`mapAuthToRLSAuthContext`, `mapAuthToRLSContext`, `withAuthRLSContext`,
`withSystemRLSContext`, ainsi que `getCurrentRLSAuthContext` (exporté uniquement
depuis `@omnitron-dev/titan/netron/auth`) et les décorateurs de garde
`@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`,
`@RequirePermission`, `@RequireAdmin`, `@RlsProtected` et `RlsGuardError`
(remarque : `@RequireRlsContext({ permissions })` vérifie si **AU MOINS UNE**
permission est présente via `.some(...)`, contrairement à `@Auth({ permissions })`
de Netron qui vérifie si **TOUTES** les permissions sont présentes).
Le wrapper applicatif de plus haut niveau (`createRlsInvocationWrapper`,
l'application Redis de `permVer` et le service de vidage `touchUserActivity`)
présenté ci-dessous constitue une architecture de référence que vous composez dans
votre propre package d'authentification applicatif.
:::

La couche d'authentification ci-dessus contrôle les **appels**. `@kysera/rls` contrôle
les **lignes**. Ils utilisent la même identité — le `AuthContext` de
l'utilisateur — transmise depuis le wrapper d'invocation Netron vers la portée
RLS AsyncLocalStorage de @kysera.

Cette page couvre le wrapper, la forme d'écriture des politiques et la
vérification par requête de la version des permissions (`permVer`) qui partage le
chemin critique du wrapper.

## Le wrapper partagé {#the-shared-wrapper}

Chaque backend de la flotte (par ex. `main`, `accounting`, `storage`,
`messaging`, `analytics`) branche le MÊME `createRlsInvocationWrapper` issu de
`@yourorg/auth-utils`. Le wrapper effectue **quatre** opérations sur chaque RPC
authentifié :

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

Dans `bootstrap.ts` :

```ts
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper({
    permVerRedis: deferredPermVerRedis.ref,
    activityRedis: deferredPermVerRedis.activityRef,
  }),
}
```

La référence `deferredPermVerRedis` est renseignée dans `afterCreate` une fois que
Redis peut être résolu depuis le conteneur DI ; le même client sous-jacent sert à la
fois pour la consultation de permVer et pour la collecte de l'activité utilisateur.

### Activité utilisateur {#user-activity}

L'utilitaire `touchUserActivity` exécute une opération atomique
`SET omni:activity:dirty:{userId} <iso-now> NX EX 60` — au maximum une écriture
Redis par utilisateur toutes les 60 secondes, quel que soit le volume de requêtes
sur l'ensemble des cinq backends. Un service dédié `UserActivityFlusherService`
dans `main` s'exécute à un intervalle de 30 secondes pour analyser l'espace de
noms « dirty » avec SCAN, mettre à jour par lots `users.last_active_at` via un
UPDATE FROM VALUES borné par `GREATEST()` (monotone et idempotent), puis
supprimer les clés avec UNLINK.

Le délai maximal entre « l'utilisateur a effectué une action » et
« `users.last_active_at` progresse » est de `windowSeconds + flushIntervalMs`
≈ 90 secondes. Aucun nouveau trafic RPC inter-backends — chaque backend écrit
dans l'espace de noms Redis partagé ; seul `main` le lit.

## Politiques RLS {#rls-policies}

Une politique est une règle allow/deny/filter par table qui s'exécute dans le
plugin AVANT chaque SELECT / INSERT / UPDATE / DELETE. Les constructeurs
`defineRLSSchema`, `allow`, `deny` et `filter` forment la véritable API de
`@kysera/rls`, réexportée depuis `@omnitron-dev/titan-database/rls`. La fonction
de condition reçoit un `PolicyEvaluationContext` : `ctx.auth` pour l'identité et
`ctx.row` (lecture/mise à jour/suppression) ou `ctx.data` (création) pour
l'enregistrement en cours d'évaluation :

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

`ctx.auth` (un `RLSAuthContext`) contient `userId`, `roles`, `permissions`,
`tenantId`, `attributes` et `isSystem` — la passerelle l'alimente à partir du
`AuthContext` de l'application afin que la couche base de données voie la même
identité que celle vérifiée par les gardes côté appel.

## Niveaux de plugin STRICT vs PERMISSIVE {#strict-vs-permissive-plugin-tiers}

Une instance unique de plugin configurée avec `allowUnfilteredQueries: true`
réduit historiquement le RLS à une simple indication consultative. Le schéma est
scindé en deux niveaux via deux instances de plugin :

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

| Niveau      | Tables                                                                     | Comportement                                                             |
|-------------|----------------------------------------------------------------------------|--------------------------------------------------------------------------|
| STRICT      | `audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles` | Requêtes sans contexte d'authentification → 0 ligne / refusées. Clause d'échappement `'system'`. |
| PERMISSIVE  | `posts`, `comments`, `organizations`, `employees`, `shops`, `products`, `orders`, `notifications`, `disputes` | Les lectures publiques anonymes fonctionnent. Les politiques s'appliquent aux appelants authentifiés. |

Un skipFor `'system'` est intégré à chaque politique comme voie d'échappement
légitime pour les migrations, les workers d'arrière-plan et les transactions
explicites de la couche de service.

## Compteur permVer {#permver-counter}

La clé Redis `perm-v:{userId}` est incrémentée par tout chemin de code qui modifie
l'ensemble effectif des permissions d'un utilisateur :

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

Points d'incrémentation (production) :

| Mutation                                          | Appelant                                          |
|---------------------------------------------------|---------------------------------------------------|
| Changement de rôle plateforme (`adminUpdateRole`) | `UsersService.adminUpdateRole`                    |
| Octroi / révocation de dérogation plateforme par utilisateur | `UserPermissionService.{grant,revoke,replaceAll}` |
| Octroi / révocation de dérogation d'organisation par employé | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| Transfert forcé de propriété d'organisation       | `OrganizationsService.forceTransferOwnership`     |

Le JWT transporte l'instantané dans la revendication `pv`. Le wrapper d'invocation
de chaque backend consulte le compteur en direct à chaque appel — en cas de
discordance ⇒ `PERMISSION_VERSION_STALE` (401) ⇒ le rafraîchissement côté client
émet un nouveau JWT contenant l'ensemble à jour.

## Tolérance aux pannes Redis (fail-open) {#redis-fail-open}

La vérification de permVer fonctionne au mieux (best-effort) : une panne Redis
sur GET bascule en mode fail-open avec le tag de journalisation
`auth.permver.fail_open`, à l'image de `auth.session.fail_open` (MED-2). Le
mécanisme de révocation de session côté base de données reste le coupe-circuit
faisant autorité.

## Voir aussi {#see-also}

- [Dérogations par utilisateur](./overrides.md) — ce qui déclenche une
  incrémentation.
- [Piste d'audit](./audit-trail.md) — chaque incrémentation est journalisée dans
  l'audit en même temps que la mutation qui l'a déclenchée.
- Documentation amont de `@kysera/rls` — détails d'écriture des schémas au-delà
  de la passerelle présentée ci-dessus.
