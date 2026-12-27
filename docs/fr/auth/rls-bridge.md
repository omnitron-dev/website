---
sidebar_position: 4
id: "fr/auth/rls-bridge"
slug: "/fr/docs/auth/rls-bridge"
title: "Passerelle RLS"
description: "Proposition d'architecture visant à propager les permissions applicatives vers une politique de sécurité au niveau des lignes (RLS) PostgreSQL."
locale: "fr"
canonicalId: "auth/rls-bridge"
canonicalSha256: "6d0b5a60e9e4e0dc"
---

# Passerelle RLS {#rls-bridge}

:::caution{title="RFC de conception"}
La pile de passerelle RLS documentée ici (enveloppe, application de `permVer`, projection générique des politiques) correspond à une architecture prévue, et non à ce qu'Omnitron fournit aujourd'hui. Considérez ces extraits de code comme des modèles de référence à implémenter dans votre propre paquet auth-utils.
:::

La couche d'authentification ci-dessus contrôle l'accès aux **appels**. `@kysera/rls` contrôle l'accès aux **lignes**. Ils utilisent la même identité — l'`AuthContext` de l'utilisateur — propagée depuis l'enveloppe d'invocation Netron vers la portée AsyncLocalStorage de @kysera RLS.

Cette page présente l'enveloppe, le format de rédaction des politiques et la vérification par requête de la version des permissions (`permVer`) qui partage le chemin critique de l'enveloppe.

## L'enveloppe partagée {#the-shared-wrapper}

Chaque backend de la flotte (par ex. `main`, `accounting`, `storage`, `messaging`, `analytics`) raccorde la MÊME fonction `createRlsInvocationWrapper` issue de `@yourorg/auth-utils`. L'enveloppe effectue **quatre** opérations à chaque RPC authentifié :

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

La référence `deferredPermVerRedis` est renseignée dans `afterCreate` une fois Redis résolu depuis le conteneur d'injection de dépendances ; le même client sous-jacent sert à la fois pour la consultation de permVer et pour l'enregistrement de l'activité.

### Activité utilisateur {#user-activity}

L'assistant `touchUserActivity` exécute une commande atomique `SET omni:activity:dirty:{userId} <iso-now> NX EX 60` — au maximum une écriture Redis par utilisateur toutes les 60 secondes, quel que soit le volume de requêtes sur l'ensemble des cinq backends. Un service dédié `UserActivityFlusherService` dans `main` s'exécute à un intervalle de 30 secondes pour effectuer un SCAN de l'espace de noms dirty, mettre à jour par lots `users.last_active_at` via un UPDATE FROM VALUES borné par `GREATEST()` (monotone et idempotent), puis exécuter un UNLINK sur les clés.

Le délai maximal entre « l'utilisateur a effectué une action » et « `users.last_active_at` progresse » est égal à `windowSeconds + flushIntervalMs` ≈ 90 secondes. Aucun nouveau trafic RPC inter-backends — chaque backend écrit dans l'espace de noms Redis partagé ; seul `main` y lit.

## Politiques RLS {#rls-policies}

Une politique est une règle d'autorisation, de refus ou de filtrage par table qui s'exécute dans le plugin AVANT chaque SELECT / INSERT / UPDATE / DELETE. Les constructeurs `defineRLSSchema`, `allow`, `deny` et `filter` forment la véritable API `@kysera/rls`, réexportée depuis `@omnitron-dev/titan-database/rls`. La fonction de condition reçoit un `PolicyEvaluationContext` : `ctx.auth` pour l'identité et `ctx.row` (lecture/mise à jour/suppression) ou `ctx.data` (création) pour l'enregistrement évalué :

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

`ctx.auth` (un `RLSAuthContext`) transporte `userId`, `roles`, `permissions`, `tenantId`, `attributes` et `isSystem` — la passerelle le remplit à partir de l'`AuthContext` applicatif afin que la couche base de données voie la même identité que celle vérifiée par les contrôles côté appel.

## Niveaux de plugin STRICT et PERMISSIVE {#strict-vs-permissive-plugin-tiers}

Une instance de plugin unique configurée avec `allowUnfilteredQueries: true` réduit historiquement le RLS à une simple indication consultative. Le schéma est divisé en deux niveaux via deux instances de plugin :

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

| Niveau      | Tables                                                                     | Comportement                                                                |
|-------------|----------------------------------------------------------------------------|--------------------------------------------------------------------------|
| STRICT      | `audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles` | Requêtes sans contexte d'authentification → 0 ligne / refusées. Porte de sortie `'system'`. |
| PERMISSIVE  | `posts`, `comments`, `organizations`, `employees`, `shops`, `products`, `orders`, `notifications`, `disputes` | Les lectures publiques anonymes fonctionnent. Les politiques s'appliquent aux appelants authentifiés. |

Une exemption skipFor `'system'` est intégrée à chaque politique comme échappatoire légitime pour les migrations, les workers en arrière-plan et les transactions explicites de la couche service.

## Compteur permVer {#permver-counter}

La clé Redis `perm-v:{userId}` est incrémentée par tout chemin d'exécution qui modifie l'ensemble effectif de permissions d'un utilisateur :

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

Points d'incrémentation (production) :

| Mutation                                          | Appelant                                          |
|---------------------------------------------------|---------------------------------------------------|
| Changement de rôle plateforme (`adminUpdateRole`) | `UsersService.adminUpdateRole`                    |
| Attribution / révocation de dérogation plateforme par utilisateur | `UserPermissionService.{grant,revoke,replaceAll}` |
| Attribution / révocation de dérogation d'organisation par employé | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| Transfert forcé de propriété d'organisation       | `OrganizationsService.forceTransferOwnership`     |

Le JWT transporte l'instantané dans le claim `pv`. L'enveloppe d'invocation de chaque backend consulte le compteur actif à chaque appel — en cas de discordance ⇒ `PERMISSION_VERSION_STALE` (401) ⇒ le rafraîchissement côté client émet un nouveau JWT avec l'ensemble à jour.

## Tolérance aux pannes Redis (fail-open) {#redis-fail-open}

La vérification permVer est effectuée au mieux (best-effort) : une panne Redis lors d'un GET échoue en mode ouvert (fail-open) avec l'étiquette de journalisation `auth.permver.fail_open`, à l'image de `auth.session.fail_open` (MED-2). Le chemin de révocation de session côté base de données reste l'interrupteur d'arrêt faisant autorité.

## Voir aussi {#see-also}

- [Dérogations par utilisateur](./overrides.md) — ce qui déclenche une incrémentation.
- [Piste d'audit](./audit-trail.md) — chaque incrémentation est journalisée dans l'audit en même temps que la mutation qui l'a déclenchée.
- Documentation amont de `@kysera/rls` — détails de rédaction de schéma au-delà de la passerelle ci-dessus.
