---
sidebar_position: 6
id: "fr/auth/mental-model"
slug: "/fr/docs/auth/mental-model"
title: "Modèle mental"
description: "Suivez le cheminement d'une décision d'accès applicative proposée, d'un acteur authentifié jusqu'à une permission et une ressource."
locale: "fr"
canonicalId: "auth/mental-model"
canonicalSha256: "50b7a311ca757997"
---

# Modèle mental {#mental-model}

:::caution{title="RFC de conception"}
Cette page décrit le modèle d'autorisation cible. Omnitron ne fournit aujourd'hui que la surface d'authentification de base ; la superposition rôles/permissions/conditions/RLS présentée ci-dessous constitue une référence de conception.
:::

```mermaid
flowchart TB
  Token["Verified JWT: sub, roles, permissions, pv, sid, cnf.fp"]
  Counter[("Permission version in Redis")]
  Invocation["Netron invocation wrapper"]
  Context["Admitted AuthContext"]
  Token --> Invocation
  Counter -->|Check permission version| Invocation
  Invocation -->|Admit request| Context
  Context --> Gate["Authorization gate"]
  Context --> RLS["Kysera row-level policies"]
  Context --> Policy["Organization policy"]
  Context --> Service["Service permission checks"]
  Gate --> Audit["Privileged-action audit"]
  RLS --> Audit
  Policy --> Audit
  Service --> Audit
```

Quatre couches. Elles partagent **une** identité (le `AuthContext`
résolu depuis le JWT), **un** comparateur de permissions (`permissionMatches` /
`hasPermission` dans `netron/auth/utils.ts`), **un** compteur
(`perm-v:{userId}`) et **un** collecteur d'audit (`audit_logs`).

## Couche 1 — Rôles {#layer-1--roles}

Un utilisateur possède un ou plusieurs rôles. Chaque rôle désigne un
jeu de permissions par défaut. Les rôles sont à granularité large — moins
de dix à l'échelle de la plateforme et une poignée par organisation. Les
prédicats de niveau (`canModerateUserWithRole`) résident dans
`@yourorg/auth-utils/role-hierarchy` et sont les seuls consommateurs des
numéros de priorité des rôles ; les contrôles d'accès portant sur des
capacités spécifiques vérifient des **permissions**, et non des rôles.

## Couche 2 — Permissions {#layer-2--permissions}

Des chaînes issues du registre canonique, évaluées par `permissionMatches`,
intégrées au JWT lors de son émission. Le caractère générique `.*` s'étend
à l'ensemble des clés situées sous son préfixe (un préfixe nu sans astérisque
n'est *pas* un octroi hiérarchique — il ne correspond qu'à la clé exacte).
Le comparateur constitue la **source de vérité unique** pour répondre à
la question « cet ensemble accordé autorise-t-il cette permission requise ? » —
utilisé tel quel tant pour les portées plateforme et organisation que dans le
décorateur serveur `@Auth`, dans le contexte de politique @kysera/rls et côté
frontend avec `<PermissionGuard>` / `usePermission()`.

## Couche 3 — Conditions ABAC {#layer-3--abac-conditions}

Lorsque rôle + permission ne suffisent pas, une `PolicyDefinition`
attache un test d'attribut : fenêtre horaire, authentification MFA renforcée
récente, adresse IP de la requête, indicateur de fonctionnalité, limitation
de débit. Des fabriques intégrées couvrent les cas courants ; les politiques
personnalisées sont de simples objets enregistrés auprès du `PolicyEngine`.
La composition s'effectue via `{and|or|not}`.

## Couche 4 — RLS {#layer-4--rls}

Les politiques @kysera/rls s'exécutent à chaque requête en base de données et
consomment le MÊME `AuthContext` que celui vu par les contrôles applicatifs.
Le niveau STRICT (`audit_logs`, `platform_roles`, `users`,
`user_sessions`, `organization_roles`) échoue de manière fermée en l'absence
de contexte d'authentification — une requête SQL brute sans contexte ne peut
pas fuiter. Les autres tables fonctionnent en mode permissif pour les lectures
anonymes.

## Propagation en direct {#live-propagation}

Toute mutation de l'ensemble effectif de permissions d'un utilisateur incrémente
`perm-v:{userId}`. L'enveloppe d'invocation compare à chaque appel l'instantané
`pv` du JWT au compteur en direct ; une divergence ⇒ flux de rafraîchissement
de jeton ⇒ nouveau JWT contenant l'ensemble mis à jour. La fenêtre de propagation
est bornée par un seul aller-retour RPC — aucune reconnexion nécessaire.

## Pourquoi un seul modèle mental ? {#why-one-mental-model}

Avant l'unification :

- Le comparateur à l'échelle de la plateforme (`shared/permissions.ts`)
  n'acceptait que les jokers `.*`.
- Le comparateur à l'échelle de l'organisation (`dynamic-policy.service.ts`)
  parcourait les jokers par segment ET honorait les octrois hiérarchiques par préfixe.
- Deux registres (`shared/permissions.ts` + le JSON des rôles d'organisation)
  pouvaient diverger.
- Trois copies frontend de `ADMIN_ROLES = ['admin','superadmin']`
  dérivaient les unes des autres.
- `audit_logs` disposait d'une politique RLS transparente (sans filtrage effectif).
- La route `/admin` reposait sur un ensemble de rôles codé en dur qui
  excluait silencieusement les niveaux modérateur et sécurité.

Chacun de ces points constituait un véritable bogue. L'architecture ci-dessus
les corrige en faisant reposer les couches sur un socle commun — il n'existe
plus qu'un seul endroit à inspecter lorsqu'une autorisation est accordée (ou
refusée) de manière inattendue.

## Voir aussi {#see-also}

- [Permissions](./permissions.md) — grammaire, comparateur, registre.
- [Surcharges par utilisateur](./overrides.md) — octrois additifs et
  propagation en direct.
- [Conditions ABAC](./abac-conditions.md) — contrôles hors permissions.
- [Pont RLS](./rls-bridge.md) — application au niveau base de données +
  câblage de permVer.
- [Piste d'audit](./audit-trail.md) — couche de traçabilité.
