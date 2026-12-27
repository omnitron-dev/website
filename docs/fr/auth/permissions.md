---
sidebar_position: 1
id: "fr/auth/permissions"
slug: "/fr/docs/auth/permissions"
title: "Autorisations"
description: "Vérifiez comment les motifs d'autorisation correspondent dans le noyau d'accès partagé et où une application doit appliquer le résultat."
locale: "fr"
canonicalId: "auth/permissions"
canonicalSha256: "371150379e38a1c6"
---

# Autorisations {#permissions}

La correspondance des autorisations est implémentée dans [le noyau d'accès partagé](./access-policy.md).
Le décorateur `@Auth({ permissions })` de Netron utilise la correspondance **explicite**. Les politiques d'application
peuvent choisir la correspondance **hiérarchique**, qui est le comportement par défaut de `access/permissions`.
Les exemples de cette page décrivent les portes de transport et les catalogues applicatifs ;
les rôles d'opérateur du superviseur restent régis par une politique distincte.

## Grammaire {#grammar}

```
<scope>.<resource>[.<action>][.<sub>]
```

| Jeton       | Exemples                                  | Remarques                                            |
|-------------|-------------------------------------------|------------------------------------------------------|
| `scope`     | `admin`, `site`, `commerce`, `org`        | Domaine de premier niveau                            |
| `resource`  | `users`, `shops`, `employees`             | Entité à l'intérieur du domaine                      |
| `action`    | `list`, `view`, `create`, `edit`, `delete`| Verbe appliqué à la ressource                        |
| `sub`       | `own`, `assigned`                         | Précision facultative (par ex. `posts.edit.own`)     |

Exemples de clés pour un registre appartenant à l'application :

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

Accorder un caractère générique autorise chaque clé correspondant au préfixe.

| Accordé              | Autorise                                                                       |
|----------------------|--------------------------------------------------------------------------------|
| `*`                  | Toutes les autorisations dans tous les domaines (réservé au rôle propriétaire) |
| `admin.*`            | Chaque clé commençant par `admin.` (`admin.users.list`, `admin.users.ban`, …)  |
| `admin.users.*`      | `admin.users.list`, `admin.users.ban`, …                                       |

Le suffixe `.*` est la forme explicite (et unique) de caractère générique : l'entrée
accordée doit se terminer par `.*` pour que l'expansion de préfixe s'applique. Un
préfixe nu sans astérisque (`admin.users`) en **mode explicite** autorise **uniquement**
la clé exacte `admin.users` — il n'accorde pas implicitement les
clés situées en dessous. Écrivez explicitement `.*` lorsque vous voulez dire « tout ce qui
se trouve ici ».

## Composition {#composition}

Une méthode qui liste deux autorisations dans `@Auth({permissions})`
exige *les deux* par défaut :

```ts
@Auth({ permissions: ['admin.orders.view', 'admin.users.view'] })
```

Pour une sémantique « l'une ou l'autre », enregistrez `BuiltInPolicies.requireAnyPermission`
sur le `PolicyEngine` et référencez-la par son nom généré. Le
champ `policies` de `@Auth` accepte des **chaînes de noms** de politiques (ou une
expression `{ all } / { any }` / `and|or|not` de celles-ci), jamais des
objets de politique en ligne :

```ts
// bootstrap
policyEngine.registerPolicy(
  BuiltInPolicies.requireAnyPermission(['admin.orders.view', 'admin.users.view']),
);

// service — the factory names itself `permission:any:admin.orders.view,admin.users.view`
@Auth({ policies: ['permission:any:admin.orders.view,admin.users.view'] })
```

Consultez [Conditions ABAC](./abac-conditions.md) pour une composition plus
riche (and / or / not, plages horaires, contrôles MFA).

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

Le comparateur se trouve dans
[`@omnitron-dev/titan/netron/auth`](../titan/netron/authentication.md)
(`netron/auth/utils.ts`). `hasPermission(grantedPermissions, required)`
l'applique sur un ensemble accordé (vrai lorsqu'au moins une entrée accordée
couvre `required`). `@Auth({ permissions })` exige **toutes** les
autorisations listées, chacune étant résolue via ce comparateur.

## Portées {#scopes}

Deux portées sont fournies prêtes à l'emploi ; toutes deux partagent le comparateur, la
structure du registre et le mécanisme de dérogation — elles ne diffèrent que par
l'emplacement où l'autorisation est stockée.

| Portée      | Stockage                                              | Décorateur                        |
|-------------|-------------------------------------------------------|-----------------------------------|
| `platform`  | `users.platformRole` + `users.customPermissions`      | `@RequirePlatformPermission(p)`   |
| `org`       | `employees.roleIds[]` + `employees.customPermissions` | `@RequireOrgPermission(p)`        |

Le décorateur de portée `org` accepte un `OrgIdResolver` afin qu'une
autorisation unique s'applique à une organisation spécifique extraite des
arguments de l'appel :

```ts
@RequireOrgPermission('org.shops.create')                          // default: args[0].organizationId
@RequireOrgPermission('org.shops.update', { argIndex: 0, field: 'orgId' })
@RequireOrgPermission('org.disputes.respond', (args) => args[0].dispute.organizationId)
```

## Validation {#validation}

Chaque clé d'autorisation référencée dans une définition de rôle est
validée par rapport au registre au moment de l'écriture :

```ts
isValidPermissionKey('admin.users.ban', PLATFORM_PERMISSIONS) // true
isValidPermissionKey('admin.users.*',   PLATFORM_PERMISSIONS) // true (wildcard, at least one key under it)
isValidPermissionKey('admin.users.lban', PLATFORM_PERMISSIONS) // false — typo refused
```

`createRole` / `updateRole` rejettent l'ensemble de la mutation dès qu'une
clé est inconnue — le registre fait office de source de vérité et les fautes de frappe
n'atteignent jamais la couche de persistance.

## Voir aussi {#see-also}

- [Dérogations par utilisateur](./overrides.md) — attributions additives sur un
  seul utilisateur sans modifier son rôle.
- [Conditions ABAC](./abac-conditions.md) — contrôles hors autorisations
  (fenêtre horaire, MFA, IP).
- [Modèle mental](./mental-model.md) — comment les couches se composent.
