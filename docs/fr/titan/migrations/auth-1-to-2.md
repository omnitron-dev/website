---
sidebar_position: 50
id: "fr/titan/migrations/auth-1-to-2"
slug: "/fr/docs/titan/migrations/auth-1-to-2"
title: "Migration Auth v1 → v2"
description: "Proposition de conception pour migrer une application vers le modèle d'autorisation prévu."
locale: "fr"
canonicalId: "titan/migrations/auth-1-to-2"
canonicalSha256: "92fe5050cc5cb8e8"
---

# Migration : Auth v1 → v2 {#migration-auth-v1-v2}

:::caution{title="RFC de conception"}
Ce plan de migration accompagne la pile d'autorisation prévue documentée dans [Authentification et autorisation](../../auth/index.md). Le moteur de permissions unifié, le claim `pv` et le pont RLS sont des architectures cibles — et non des changements déjà déployés dans la version actuelle d'Omnitron. Considérez les étapes ci-dessous comme le contrat de mise à niveau que vous remettriez à une équipe plateforme adoptant cette pile.
:::

La surface Auth a été enrichie d'un moteur de permissions unifié, de façades de décorateurs, de dérogations par utilisateur, d'une propagation en direct de `permVer` et d'une hiérarchisation RLS plus stricte. La structure du JWT sur le fil a gagné un nouveau claim (`pv`) ; tout le reste est rétrocompatible ou automatisable via codemod.

Cette page répertorie les changements aux sites d'appel pour une application existante effectuant une mise à niveau depuis la surface antérieure à l'unification.

## En bref {#tldr}

| Avant                                                           | Après                                                                              |
|-----------------------------------------------------------------|------------------------------------------------------------------------------------|
| `@Public({auth:{roles:['admin','superadmin'], permissions:['admin.users.ban']}})` | `@RequirePlatformPermission('admin.users.ban', { roles: ['admin','superadmin'] })` |
| `@Public({auth:{permissions:['admin.users.list']}})`             | `@RequirePlatformPermission('admin.users.list')`                                   |
| Méthode de service `this.requirePermission(actor, orgId, 'shops.create')` | (progressivement) `@RequireOrgPermission('org.shops.create')` sur le RPC ; conservez le garde au niveau du service comme défense en profondeur |
| Frontend `user.platformRole === 'admin'`                          | `usePermission('admin.x.y')` / `<PermissionGuard permission="admin.x.y">`           |
| Frontend `<RoleGuard roles={['admin','superadmin']}>`            | `<PermissionGuard anyOf={['admin.users.list', 'admin.audit.view', …]}>`             |
| `ADMIN_ROLES = ['admin','superadmin']` en ligne dans trois fichiers | `import { ADMIN_ROLES, isAdminRole } from 'src/auth/admin-roles'`                   |

## Chaînes de permission {#permission-strings}

Les clés de permission n'ont pas changé. L'ensemble S'EST ÉTOFFÉ (nouvelles entrées :
`admin.users.permissions`, `admin.orgs.*`,
`admin.security.impersonate`, ainsi que tout le registre `org.*`) ; les anciennes
clés fonctionnent toujours. Le mécanisme de correspondance est désormais cohérent sur toutes
les portées — les jokers (`admin.*`) et les attributions hiérarchiques par préfixe
(`admin.users` accorde `admin.users.ban`) fonctionnent à l'identique au niveau
plateforme et organisation.

## Façades de décorateurs {#decorator-façades}

Les décorateurs `@RequirePlatformPermission` et `@RequireOrgPermission`
se compilent en :

| Décorateur                                    | Sous-jacent                                                  |
|-----------------------------------------------|--------------------------------------------------------------|
| `@RequirePlatformPermission(p)`               | `@Public({auth:{permissions:[p]}})`                          |
| `@RequirePlatformPermission(p, { roles })`    | `@Public({auth:{permissions:[p], roles}})`                   |
| `@RequireOrgPermission(p)`                    | `@Public({auth:{policies:[org-permission:p:default]}})`      |
| `@RequireOrgPermission(p, { argIndex, field })` | `@Public({auth:{policies:[org-permission:p:argIdx.field]}})` |
| `@RequireAnyOrgPermission([a, b])`            | `@Public({auth:{policies:[org-permission:any:a,b:default]}})` |
| `@RequirePlatformOrOrgPermission(plat, org)`  | Composite OU (platform || org)                               |

La migration est mécanique. Le codemod prêt à l'emploi (dans
`scripts/migrate-auth-decorators.mjs`) gère les deux formes —
ou effectuez simplement un grep sur `@Public({ auth: { ` et réécrivez à la main ;
la variante plateforme est de loin la plus courante.

## Claim JWT `permVer` {#permver-jwt-claim}

Le jeton d'accès a gagné un claim :

```ts
{
  sub: '<userId>',
  roles: [...],
  permissions: [...],
  pv: 7,                  // ← NEW. Snapshot of user's permission-version counter at mint time.
  // ... existing claims
}
```

Les vérificateurs qui ne contrôlent **pas** `pv` continuent de fonctionner ; le
champ est ignoré. Les vérificateurs qui consomment
`createRlsInvocationWrapper` depuis `@yourorg/auth-utils` bénéficient
de l'application de `pv` prête à l'emploi dès qu'ils passent un client
`permVerRedis`.

Un gestionnaire côté client doit traiter
`PERMISSION_VERSION_STALE` (401) de la même manière que `TOKEN_EXPIRED` —
déclencher le flux de rafraîchissement et réessayer l'appel. L'implémentation
canonique ajoute trois lignes à la logique existante de rafraîchissement sur 401
dans votre wrapper RPC Netron.

## Dérogations de permission par utilisateur {#per-user-permission-overrides}

Nouvelle surface ; les applications existantes n'ont aucune migration à effectuer — l'adoption
des dérogations est purement additive. Les éléments concernés :

- Base de données : `users.customPermissions: jsonb` (migration 045).
- Service : `UserPermissionService.{grant, revoke, replaceAll, list}`.
- RPC : `adminListUserPermissions` / `adminGrantUserPermission`
  / `adminRevokeUserPermission` / `adminSetUserPermissions`
  sur `UsersService`, protégés par `admin.users.permissions`.
- Forme identique à la portée de l'organisation sur `employees.customPermissions`
  via `EmployeePermissionService`.

Consultez [Dérogations par utilisateur](../../auth/overrides.md) pour le
fonctionnement à l'exécution.

## Séparation du plugin RLS {#rls-plugin-split}

L'unique `rlsPlugin({ allowUnfilteredQueries: true,
requireContext: false })` antérieur au correctif est remplacé par deux instances de plugin :

```ts
const strict = rlsPlugin({ schema, bypassRoles: ['superadmin'], requireContext: true,  allowUnfilteredQueries: false });
const permissive = rlsPlugin({ schema, bypassRoles: ['superadmin'], requireContext: false, allowUnfilteredQueries: true });

for (const t of STRICT_RLS_TABLES) registerTablePlugins(t, [...existing, strict]);
for (const t of PERMISSIVE_RLS_TABLES) registerTablePlugins(t, [...existing, permissive]);
```

Si votre application comporte des workers en arrière-plan ou des scripts qui accèdent aux tables
STRICT (`audit_logs`, `platform_roles`, `users`, `user_sessions`,
`organization_roles`) sans contexte authentifié, ils
DOIVENT entrer dans un contexte de rôle `'system'` — le contournement silencieux
précédent dû à l'absence de contexte a disparu.

Consultez [Pont RLS](../../auth/rls-bridge.md) pour le contrat du pont
et la porte de sortie `'system'`.

## Frontend {#frontend}

Les gardes de présentation se divisent en deux primitives :

```tsx
// Capability-based (preferred for new surfaces)
<PermissionGuard permission="admin.users.ban">…</PermissionGuard>

// Any-of (for routes accessible to multiple roles via different perms)
<PermissionGuard anyOf={['admin.users.list', 'admin.audit.view']}>…</PermissionGuard>

// Role-set (kept for the rare legitimate role-set semantics)
<RoleGuard roles={['admin', 'superadmin']}>…</RoleGuard>
```

Le garde de section `/admin` a constitué la migration la plus impactante —
auparavant un ensemble de rôles codé en dur `['admin','superadmin']` qui
excluait `moderator` et `security` ; désormais, `PermissionGuard`
avec la liste `anyOf` des permissions d'administration courantes ouvre la section à chaque
niveau qui détient au moins une capacité d'administration.

## DTO — champs d'acteur supprimés {#dtos--removed-actor-fields}

Chaque DTO RPC `admin*` s'est vu retirer son champ `adminId: string`.
Il en va de même pour `viewerId` sur `getProfile` / `getProfileByUsername` /
`getFollowers` / `getFollowing`. Le serveur déduit l'acteur
à partir du JWT vérifié via `actorId()` — il n'existe plus aucun
moyen pour un client de prétendre agir en tant qu'un autre administrateur.

Si votre client envoyait ces champs, les nouveaux DTO les rejettent à
la frontière zod ; supprimez simplement le champ de l'appel.

## Vérification rapide {#quick-sanity-check}

Après la mise à niveau, chaque backend devrait :

1. Démarrer via omnitron sans erreur.
2. Retourner `HTTP 200` sur `/health`.
3. Journaliser une entrée lors du PREMIER appel authentifié indiquant
   soit rien (cas nominal), soit `auth.session.fail_open`
   si Redis est inaccessible (le tag de télémétrie MED-2).

Une erreur `PERMISSION_VERSION_STALE` (401) au moment où un rôle change constitue
la nouvelle norme — le flux de rafraîchissement de jeton côté client la gère
de manière transparente.
