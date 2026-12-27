---
sidebar_position: 5
id: "fr/auth/audit-trail"
slug: "/fr/docs/auth/audit-trail"
title: "Piste d'audit"
description: "Proposition de conception pour enregistrer qui a autorisé une action applicative et comment la relier à une entrée d'audit."
locale: "fr"
canonicalId: "auth/audit-trail"
canonicalSha256: "cf930197cb3c40dd"
---

# Piste d'audit {#audit-trail}

:::caution{title="RFC de conception"}
La discipline structurée `audit_logs` + acteur issu du JWT décrite ici fait partie de la pile d'authentification planifiée. Aujourd'hui, Omnitron émet uniquement l'activité des opérateurs dans le journal du démon ; la table d'audit typée et les assistants ci-dessous sont des conceptions de référence.
:::

Chaque mutation pertinente pour l'autorisation atterrit dans la table `audit_logs` de la plateforme. Cette piste constitue le socle de responsabilité de la plateforme — sans elle, la reconstruction post-incident est impossible sur une plateforme fermée et anonyme.

## Structure {#shape}

```ts
interface NewAuditLog {
  actorId?: string;          // user.id (always from JWT — never from request body)
  actorType: 'user' | 'organization' | 'system' | 'admin';
  action: string;            // dot-separated event name
  targetType?: string;       // 'user' | 'employee' | 'organization' | 'shop' | …
  targetId?: string;
  details?: Record<string, unknown>;
  userAgent?: string;
}
```

La plateforme protège mécaniquement deux invariants :

1. **`actorId` est toujours extrait du JWT vérifié**
   (assistant `actorId()` dans `@yourorg/auth-utils`). Il n'est JAMAIS
   lu depuis un DTO de requête. Cela élimine la classe de bogues
   d'usurpation d'acteur (falsifier le DTO pour faire apparaître le nom
   de quelqu'un d'autre sur votre action).
2. **La table `audit_logs` appartient au niveau RLS STRICT**
   (`requireContext: true, allowUnfilteredQueries: false`).
   Une requête brute `sql\`SELECT …\`` sans contexte authentifié
   refuse de renvoyer des lignes — les seuls rédacteurs légitimes sont
   les chemins de code de la couche service exécutés sous un véritable JWT
   ou l'échappatoire `'system'` (migrations, workers).

## Éléments journalisés {#what-gets-logged}

| Surface | Préfixe d'action |
|---|---|
| Suspension / bannissement / changement de rôle d'un utilisateur | `admin.user.statusChanged`, `admin.user.roleChanged` |
| CRUD des rôles (plateforme) | `admin.role.created`, `admin.role.updated`, `admin.role.deleted` |
| Dérogations de permissions plateforme par utilisateur | `admin.user.permissionGranted`, `admin.user.permissionRevoked`, `admin.user.permissionsReplaced` |
| Dérogations de permissions d'organisation par employé | `org.employee.permissionGranted`, `org.employee.permissionRevoked`, `org.employee.permissionsReplaced` |
| Transfert forcé de la propriété d'une organisation (récupération admin) | `admin.org.ownership.forceTransferred` |
| Cycle de vie de l'organisation (approbation / suspension / bannissement / vérification) | `org.approved`, `org.suspended`, `org.banned`, `org.verificationUpdated` |
| Modération des boutiques | `shop.approved`, `shop.suspended`, `shop.banned`, `commerce.shop.*` |
| Litiges | `dispute.moderatorAssigned`, `dispute.resolved` |
| Authentification (actions privilégiées sur un utilisateur) | `auth.password.reset`, `auth.totp.disabled`, `auth.pgp.disabled`, `auth.sessions.revoked` |

Chaque méthode RPC côté administration qui mute une ressource
privilégiée écrit soit directement via `AuditLogRepository.log()`,
soit délègue à un service qui le fait (les services par permission
dans [Dérogations par utilisateur](./overrides.md) constituent le
modèle canonique).

## Invariant de récupération et de capture de l'acteur {#recovery--actor-capture-invariant}

La surface de récupération d'administration
(`OrganizationsService.forceTransferOwnership`) exige que
l'opérateur fournisse un `reason` (8 caractères minimum) et
l'enregistre dans le journal d'audit aux côtés de l'identifiant
de l'administrateur effectuant la récupération :

```ts
{
  actorId,                  // recovering admin (from JWT)
  actorType: 'admin',
  action: 'admin.org.ownership.forceTransferred',
  targetType: 'organization',
  targetId: orgId,
  details: { fromUserId, toUserId, reason },
}
```

Le même motif s'applique aux autres actions de type récupération ;
la justification est imposée au niveau du schéma RPC-zod afin
qu'elle ne devienne jamais facultative par convention.

## Surface de lecture {#read-surface}

L'interface d'administration lit via le service RPC `Audit` :

- `/admin/audit` — flux global, filtrable par `action`,
  `targetType`, `targetId`, plage de dates.
- Onglets d'audit par utilisateur / par organisation — même requête,
  restreinte à l'entité.

Le chemin de lecture lui-même est protégé par `admin.audit.view` et
doublement sécurisé par la politique RLS STRICT sur `audit_logs` :

```ts
audit_logs: {
  policies: [
    allow('read', (ctx) => hasPermission(ctx.auth.permissions ?? [], 'admin.audit.view'), { name: 'adminAuditRead' }),
    deny(['create', 'update', 'delete'], undefined, { name: 'systemOnlyWrite' }),
  ],
  skipFor: ['system'],
  defaultDeny: true,
}
```

`@kysera/rls` `deny(op, condition)` bloque lorsque la condition est
vraie ; appelé sans condition, il refuse **toujours**. Combiné
avec `skipFor: ['system']`, les opérations d'écriture sont refusées
pour tous les rôles sauf `'system'`, de sorte que les entrées d'audit
ne peuvent être écrites que via le chemin autorisé de la couche service
— jamais via un INSERT brut émis par un client.

## Expurgation {#redaction}

Les blocs `details` en format libre sont écrits tels quels. Deux règles :

1. **N'incluez jamais de mots de passe, de secrets ou de jetons.** Le
   format conventionnel est `{ field: 'password', changed: true }`
   — enregistrez le fait que le champ a changé, pas sa valeur.
2. **Pour les champs de texte libre** (par ex. `reason`), la valeur
   reste telle que l'opérateur l'a saisie. Le journal d'audit est interne
   aux administrateurs de la plateforme.

Un balayage d'expurgation sur les entrées historiques constitue une
tâche batch distincte — consultez la liste de contrôle de sécurité pour
connaître la procédure.

## Voir aussi {#see-also}

- [Permissions](./permissions.md) — `admin.audit.view` et le
  registre dans lequel elle se trouve.
- [Passerelle RLS](./rls-bridge.md) — garanties du niveau STRICT sur
  `audit_logs`.
- [Modèle mental](./mental-model.md) — comment l'audit relie les quatre
  couches entre elles.
