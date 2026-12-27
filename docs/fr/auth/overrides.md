---
sidebar_position: 2
id: "fr/auth/overrides"
slug: "/fr/docs/auth/overrides"
title: "Surcharges par utilisateur"
description: "Proposition de conception pour accorder ou refuser une permission individuelle en complément des permissions par défaut d'un rôle."
locale: "fr"
canonicalId: "auth/overrides"
canonicalSha256: "ec1dfd6e8b4ff9d0"
---

# Surcharges par utilisateur {#per-user-overrides}

:::caution{title="RFC de conception"}
Les surcharges de permissions par utilisateur au-dessus des valeurs par défaut des rôles font partie de la pile d'autorisation prévue. Aujourd'hui, Omnitron ne stocke que `(user, role)` ; la table de surcharge et les règles de fusion ci-dessous constituent l'architecture cible.
:::

L'**ensemble effectif de permissions** d'un utilisateur correspond à l'union de :

1. Les permissions par défaut de chaque rôle qu'il détient, ET
2. Toutes les **permissions personnalisées** qui lui sont accordées directement.

La couche de surcharge est strictement additive : les surcharges peuvent uniquement AJOUTER des permissions ; pour retirer une permission dérivée d'un rôle, modifiez le rôle de l'utilisateur plutôt que d'annuler une entrée individuelle. Cela maintient le chemin de « résolution » sous la forme d'une simple union ensembliste, sans sémantique de soustraction inattendue.

## Pourquoi les surcharges existent {#why-overrides-exist}

Sans surcharges, le seul moyen d'accorder à un modérateur une seule capacité supplémentaire — par exemple `admin.security.alerts` — serait de le promouvoir au niveau `security`, qui embarque l'ensemble du lot `admin.security.*`. Les surcharges expriment cette intention plus restreinte sans effets de bord.

## Deux portées, une structure identique {#two-scopes-identical-shape}

| Portée       | Colonne de stockage                         | Service                                  |
|--------------|---------------------------------------------|------------------------------------------|
| Plateforme   | `users.customPermissions: string[]`         | `UserPermissionService`                  |
| Organisation | `employees.customPermissions: string[]`     | `EmployeePermissionService`              |

Chaque service expose les trois mêmes opérations :

```ts
service.grant(targetId, permission, actorId)
service.revoke(targetId, permission, actorId)
service.replaceAll(targetId, permissions, actorId)
```

Chaque mutation effectue trois opérations de manière atomique :

1. **Valider** la clé de permission par rapport au registre canonique (`isValidPlatformPermission` / `isValidOrgPermission`). Les fautes de frappe sont refusées.
2. **Écrire une ligne dans le journal d'audit** (`actorType: 'admin'`, `targetType: 'user'|'employee'`, `details: { permission }`).
3. **Incrémenter la version de permission de la cible** afin que chaque jeton d'accès actif qu'elle détient devienne obsolète dès la requête suivante et que le flux de rafraîchissement en émette un nouveau avec l'ensemble mis à jour.

## Résolution {#resolution}

`auth.service.signin` / `refresh` lit à la fois l'ensemble dérivé des rôles et les surcharges, puis intègre leur union dans le JWT :

```ts
const rolePerms = await rbacService.resolvePermissions(user.platformRole);
const overrides = parseUserOverrides(user.customPermissions);
const effective = rbacService.resolveEffectivePermissions(
  user.platformRole,
  overrides,
  rolePerms,
);
const accessToken = await createAccessToken(user.id, user.platformRole, effective, …);
```

La même structure s'applique dans la portée organisation via `DynamicPolicyService.loadPermissions`.

## Propagation en direct {#live-propagation}

Une attribution ou une révocation déclenche `AuthService.bumpPermissionVersion(userId)`, ce qui incrémente le compteur `omni:perm-v:{userId}` dans Redis. Lors de chaque appel authentifié, l'enveloppe d'invocation ([Pont RLS → application de permVer](./rls-bridge.md)) compare la revendication `pv` du JWT au compteur en direct :

- Égalité → la requête se poursuit.
- Instantané du jeton plus ancien → `PERMISSION_VERSION_STALE` (401). Le flux de rafraîchissement du jeton côté client émet un nouveau JWT avec l'ensemble à jour ; la requête d'origine est réessayée automatiquement. Aucune reconnexion requise.

La fenêtre de propagation est bornée par un aller-retour RPC.

## Surface RPC d'administration {#admin-rpc-surface}

Les points de terminaison côté plateforme se trouvent sur `UsersService` et sont protégés par `admin.users.permissions` (déclarée `critical` dans le registre — un rôle `admin` générique ne l'inclut PAS par défaut ; l'opérateur l'accorde explicitement) :

```
adminListUserPermissions({ userId }): { permissions: string[] }
adminGrantUserPermission({ userId, permission })
adminRevokeUserPermission({ userId, permission })
adminSetUserPermissions({ userId, permissions: string[] })
```

Les points de terminaison côté organisation se trouvent sur `Organizations` et utilisent la même permission `org.roles.assign` que l'attribution de rôles (les surcharges par employé relèvent de la même surface d'autorité que l'attribution de rôles au sein d'une organisation) :

```
grantEmployeePermission({ employeeId, permission })
revokeEmployeePermission({ employeeId, permission })
setEmployeePermissions({ employeeId, permissions: string[] })
```

## Voir aussi {#see-also}

- [Permissions](./permissions.md) — registre, grammaire, comparateur.
- [Pont RLS](./rls-bridge.md) — compteur permVer et enveloppe d'invocation.
- [Piste d'audit](./audit-trail.md) — ce que chaque mutation écrit.
