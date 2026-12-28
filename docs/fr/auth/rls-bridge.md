---
sidebar_position: 4
id: "fr/auth/rls-bridge"
slug: "/fr/docs/auth/rls-bridge"
title: "Passerelle RLS"
description: "Proposition de conception pour propager les permissions applicatives dans une politique de sécurité au niveau des lignes PostgreSQL."
locale: "fr"
canonicalId: "auth/rls-bridge"
canonicalSha256: "0cd833488be9f571"
---

# Passerelle RLS {#rls-bridge}

:::caution{title="Primitives livrées vs architecture applicative"}
Les primitives bas niveau de la passerelle RLS sont **déjà livrées** dans
`@omnitron-dev/titan/netron/auth` et `@omnitron-dev/titan-database/rls` :
`mapAuthToRLSAuthContext`, `mapAuthToRLSContext`, `withAuthRLSContext`,
`withSystemRLSContext`, `getCurrentRLSAuthContext`, ainsi que les décorateurs de garde
`@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`,
`@RequirePermission`, `@RequireAdmin`, `@RlsProtected` et `RlsGuardError`.
Le wrapper applicatif de plus haut niveau (`createRlsInvocationWrapper`, le contrôle
`permVer` dans Redis et le mécanisme de vidage `touchUserActivity`) présenté ci-dessous constitue une
architecture de référence que vous assemblez dans votre propre package d'authentification applicatif.
:::

La couche d'authentification ci-dessus contrôle les **appels**. `@kysera/rls` contrôle les
**lignes**. Ils utilisent la même identité — l'`AuthContext` de
l'utilisateur — relayée depuis le wrapper d'invocation Netron
vers la portée AsyncLocalStorage RLS de @kysera.

Cette page décrit le wrapper, la forme d'écriture des politiques et
le contrôle par requête de la version de permission (`permVer`) qui
partage le chemin critique du wrapper.

## Le wrapper partagé {#the-shared-wrapper}

Chaque backend de la flotte (par ex. `main`, `accounting`, `storage`,
`messaging`, `analytics`) branche le MÊME
`createRlsInvocationWrapper` depuis `@yourorg/auth-utils`. Le
wrapper effectue **quatre** opérations sur chaque RPC authentifié :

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

La référence `deferredPermVerRedis` est renseignée dans `afterCreate`
une fois que Redis peut être résolu depuis le conteneur d'injection de dépendances (DI) ; le même
client sous-jacent sert à la fois pour la consultation de permVer et pour le
collecteur d'activité (activity-touch).

### Activité utilisateur {#user-activity}

L'assistant `touchUserActivity` exécute une commande atomique
`SET omni:activity:dirty:{userId} <iso-now> NX EX 60` — au maximum
une écriture Redis par utilisateur toutes les 60 secondes, quel que soit le
volume de requêtes sur l'ensemble des cinq backends. Un service dédié
`UserActivityFlusherService` dans `main` s'exécute toutes les
30 secondes pour effectuer un SCAN de l'espace de noms dirty, mettre à jour par lot
`users.last_active_at` à l'aide d'un UPDATE FROM VALUES borné par `GREATEST()`
(monotone et idempotent), puis exécuter UNLINK sur les clés.

Dans le pire des cas, le délai entre « l'utilisateur a effectué une action » et
« `users.last_active_at` progresse » est de `windowSeconds + flushIntervalMs` ≈ 90 secondes.
Aucun nouveau trafic RPC inter-backends — chaque backend écrit dans
l'espace de noms Redis partagé ; seul `main` lit.

## Politiques RLS {#rls-policies}

Une politique est une règle allow/deny/filter par table qui s'exécute dans le
plugin AVANT chaque SELECT / INSERT / UPDATE / DELETE. Les
constructeurs `defineRLSSchema`, `allow`, `deny`, `filter` constituent la
véritable API `@kysera/rls`, réexportée depuis
`@omnitron-dev/titan-database/rls`. La fonction de condition
reçoit un `PolicyEvaluationContext` : `ctx.auth` pour l'identité et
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

`ctx.auth` (un `RLSAuthContext`) transporte `userId`, `roles`,
`permissions`, `tenantId`, `attributes` et `isSystem` — la
passerelle le remplit à partir de l'`AuthContext` de l'application afin que la
couche base de données voie la même identité que celle vérifiée par les gardes côté appel.

## Niveaux de plugin STRICT vs PERMISSIVE {#strict-vs-permissive-plugin-tiers}

Une instance unique de plugin avec `allowUnfilteredQueries: true`
réduit historiquement RLS à une simple indication consultative. Le
schéma est scindé en deux niveaux via deux instances de plugin :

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

| Niveau      | Tables                                                                     | Comportement                                                              |
|-------------|----------------------------------------------------------------------------|---------------------------------------------------------------------------|
| STRICT      | `audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles` | Requêtes sans contexte d'authentification → 0 ligne / refusées. Échappatoire `'system'`. |
| PERMISSIVE  | `posts`, `comments`, `organizations`, `employees`, `shops`, `products`, `orders`, `notifications`, `disputes` | Les lectures publiques anonymes fonctionnent. Les politiques s'appliquent aux appelants authentifiés. |

Un skipFor `'system'` est intégré dans chaque politique comme porte de sortie
légitime pour les migrations, les workers en arrière-plan et les
transactions explicites de la couche service.

## Compteur permVer {#permver-counter}

La clé Redis `perm-v:{userId}` est incrémentée par tout chemin de code
qui modifie l'ensemble effectif des permissions d'un utilisateur :

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

Sites d'incrémentation (production) :

| Mutation                                              | Appelant                                              |
|-------------------------------------------------------|-------------------------------------------------------|
| Changement de rôle plateforme (`adminUpdateRole`)     | `UsersService.adminUpdateRole`                        |
| Attribution / révocation de dérogation plateforme par utilisateur | `UserPermissionService.{grant,revoke,replaceAll}`     |
| Attribution / révocation de dérogation d'organisation par employé | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| Transfert forcé de propriété d'organisation           | `OrganizationsService.forceTransferOwnership`         |

Le JWT transporte l'instantané dans la revendication `pv`. Le wrapper
d'invocation de chaque backend consulte le compteur en direct à chaque appel —
en cas de divergence ⇒ `PERMISSION_VERSION_STALE` (401) ⇒ le rafraîchissement côté client
émet un nouveau JWT avec l'ensemble à jour.

## Mode fail-open Redis {#redis-fail-open}

La vérification de permVer est effectuée au mieux (best-effort) : une panne Redis sur GET passe
en mode fail-open avec l'étiquette de journalisation `auth.permver.fail_open`, à l'image de
`auth.session.fail_open` (MED-2). Le chemin de révocation de session côté base de données
reste le coupe-circuit faisant autorité.

## Voir aussi {#see-also}

- [Dérogations par utilisateur](./overrides.md) — ce qui déclenche une incrémentation.
- [Piste d'audit](./audit-trail.md) — chaque incrémentation est journalisée dans l'audit
  en même temps que la mutation qui l'a déclenchée.
- Documentation amont de `@kysera/rls` — détails sur l'écriture des schémas
  au-delà de la passerelle ci-dessus.
