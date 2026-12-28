---
sidebar_position: 1
id: "fr/auth/permissions"
slug: "/fr/docs/auth/permissions"
title: "Autorisations"
description: "Vérifiez comment les motifs d'autorisation sont mis en correspondance dans le noyau d'accès partagé et où une application doit en appliquer le résultat."
locale: "fr"
canonicalId: "auth/permissions"
canonicalSha256: "1daaac829243e36b"
---

# Autorisations {#permissions}

La mise en correspondance des autorisations est implémentée dans [le noyau d'accès partagé](./access-policy.md).
Le décorateur `@Auth({ permissions })` de Netron utilise une correspondance **explicite**. Les politiques applicatives
peuvent opter pour une correspondance **hiérarchique**, le comportement par défaut de `access/permissions`.
Les exemples de cette page décrivent des gardes de transport et des catalogues applicatifs ;
les rôles d'opérateur du superviseur restent régis par une politique distincte.

## Grammaire {#grammar}

```
<scope>.<resource>[.<action>][.<sub>]
```

| Jeton       | Exemples                                  | Remarques                                         |
|-------------|-------------------------------------------|---------------------------------------------------|
| `scope`     | `admin`, `site`, `commerce`, `org`        | Domaine de premier niveau                         |
| `resource`  | `users`, `shops`, `employees`             | Entité à l'intérieur de la portée                 |
| `action`    | `list`, `view`, `create`, `edit`, `delete`| Verbe appliqué à la ressource                     |
| `sub`       | `own`, `assigned`                         | Précision facultative (par ex. `posts.edit.own`)  |

Exemples de clés pour un registre propre à l'application :

```
admin.users.list
admin.users.ban
admin.users.permissions
admin.orgs.recovery
site.posts.edit.own
org.shops.create
org.employees.invite
```

## Caractères génériques {#wildcards}

L'attribution d'un caractère générique autorise chaque clé correspondant au préfixe.

| Autorisation accordée | Autorise                                                                      |
|-----------------------|-------------------------------------------------------------------------------|
| `*`                   | Toute autorisation dans chaque portée (réservé au rôle de propriétaire)       |
| `admin.*`             | Chaque clé commençant par `admin.` (`admin.users.list`, `admin.users.ban`, …) |
| `admin.users.*`       | `admin.users.list`, `admin.users.ban`, …                                      |

Le suffixe `.*` constitue la forme explicite (et unique) de caractère générique :
l'entrée accordée doit se terminer par `.*` pour que l'expansion de préfixe s'applique. Un
préfixe nu sans astérisque (`admin.users`) en **mode explicite** n'autorise **que**
la clé exacte `admin.users` — il n'accorde pas implicitement les
clés situées en dessous. Écrivez explicitement `.*` lorsque vous voulez désigner « tout ce qui se trouve
en dessous ».

## Composition {#composition}

Une méthode qui énumère deux autorisations dans `@Auth({permissions})`
exige *les deux* par défaut :

```ts
@Auth({ permissions: ['admin.orders.view', 'admin.users.view'] })
```

Pour une sémantique *au choix*, enregistrez `BuiltInPolicies.requireAnyPermission`
sur le `PolicyEngine` et référencez-la par son nom généré. Le
champ `policies` de `@Auth` accepte des **chaînes de noms** de politiques (ou une
expression `{ all } / { any }` / `and|or|not` de celles-ci), jamais
des objets de politique en ligne :

```ts
// bootstrap
policyEngine.registerPolicy(
  BuiltInPolicies.requireAnyPermission(['admin.orders.view', 'admin.users.view']),
);

// service — the factory names itself `permission:any:admin.orders.view,admin.users.view`
@Auth({ policies: ['permission:any:admin.orders.view,admin.users.view'] })
```

Consultez [les conditions ABAC](./abac-conditions.md) pour une composition
plus riche (`and` / `or` / `not`, plages horaires, contrôles MFA).

## Comparateur {#matcher}

`permissionMatches(granted, required)` renvoie vrai lorsque :

1. `granted === '*'` (caractère générique complet)
2. `granted === required` (correspondance exacte)
3. `granted` se termine par `.*` et `required` commence par le préfixe
   (par ex. `admin.users.*` couvre `admin.users.ban`)

```ts
permissionMatches('admin.*', 'admin.users.ban')          // true
permissionMatches('admin.users.*', 'admin.users.ban')    // true
permissionMatches('admin.users', 'admin.users.ban')      // false (no trailing .*)
permissionMatches('admin.users.list', 'admin.users.ban') // false
permissionMatches('admin.*', 'site.posts.create')        // false
```

Le comparateur réside dans
[`@omnitron-dev/titan/netron/auth`](../titan/netron/authentication.md)
(`netron/auth/utils.ts`). `hasPermission(grantedPermissions, required)`
l'applique sur un ensemble d'autorisations accordées (vrai dès qu'une entrée accordée
couvre `required`). `@Auth({ permissions })` exige **toutes**
les autorisations listées, chacune étant résolue via ce comparateur.

## Portées {#scopes}

:::caution{title="Modèle propre à l'application"}
`@omnitron-dev/access` et `@omnitron-dev/titan` fournissent le comparateur d'autorisations
(`permissionMatches`, `hasPermission`, `isValidPermissionKey`) ainsi que le
garde `@Auth({ permissions, policies })` de Netron. Les décorateurs spécifiques à une portée
(`@RequirePlatformPermission`, `@RequireOrgPermission`), les tables de rôles et les
constantes de catalogue (`PLATFORM_PERMISSIONS`) sont des **modèles de la couche applicative**
que vous définissez par-dessus ces primitives — ce ne sont pas des exports préemballés.
:::

Une architecture multi-locataire courante définit deux portées applicatives qui partagent le
même comparateur, la même forme de registre et le même mécanisme de dérogation, ne différant que par l'emplacement
où chaque autorisation accordée est stockée :

| Portée     | Stockage applicatif typique                         | Exemple de décorateur personnalisé |
|------------|-----------------------------------------------------|------------------------------------|
| `platform` | `users.platformRole` + `users.customPermissions`    | `@RequirePlatformPermission(p)`    |
| `org`      | `employees.roleIds[]` + `employees.customPermissions` | `@RequireOrgPermission(p)`       |

Lorsque vous implémentez un décorateur de portée d'organisation dans votre application, faites en sorte qu'il accepte
un `OrgIdResolver` afin qu'une clé d'autorisation s'applique à une organisation extraite
des arguments de l'appel :

```ts
// Example application-defined decorators (not built-in exports):
@RequireOrgPermission('org.shops.create')                          // default: args[0].organizationId
@RequireOrgPermission('org.shops.update', { argIndex: 0, field: 'orgId' })
@RequireOrgPermission('org.disputes.respond', (args) => args[0].dispute.organizationId)
```

## Validation {#validation}

Validez chaque clé d'autorisation référencée dans une mutation de rôle applicatif
par rapport au catalogue de votre application à l'aide de `isValidPermissionKey` issu de
`@omnitron-dev/access/permissions` :

```ts
import { isValidPermissionKey } from '@omnitron-dev/access/permissions';

isValidPermissionKey('admin.users.ban', APP_PERMISSIONS) // true
isValidPermissionKey('admin.users.*',   APP_PERMISSIONS) // true (wildcard, at least one key under it)
isValidPermissionKey('admin.users.lban', APP_PERMISSIONS) // false — typo refused
```

Rejetez l'ensemble de la mutation de création ou de mise à jour de rôle dans votre service applicatif
dès qu'une clé est inconnue — le catalogue fait foi afin qu'aucune faute de frappe
n'atteigne jamais la persistance.

## Voir aussi {#see-also}

- [Dérogations par utilisateur](./overrides.md) — autorisations additives sur un
  utilisateur unique sans modifier son rôle.
- [Conditions ABAC](./abac-conditions.md) — contrôles non liés aux autorisations
  (fenêtre horaire, MFA, IP).
- [Modèle mental](./mental-model.md) — comment les couches se composent.
