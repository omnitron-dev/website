---
sidebar_position: 0
id: "fr/auth/index"
slug: "/fr/docs/auth"
title: "Authentification et autorisation"
description: "Découvrez les API d'accès et de jetons implémentées, puis explorez le modèle d'autorisation applicative proposé."
locale: "fr"
canonicalId: "auth/index"
canonicalSha256: "b4ee3486931112a4"
---

# Authentification et autorisation {#authentication-authorisation}

:::info{title="État de l'implémentation"}
La [politique d'accès partagée](./access-policy.md), les adaptateurs JWT/session de Titan et les contrôles d'autorisation de Netron sont implémentés. Les pages explicitement marquées Design RFC décrivent une architecture applicative complémentaire. Le démon Omnitron actuel embarque l'émission de jetons JWT, le cycle de vie des sessions et les rôles `admin`, `operator` et `viewer` (voir `OmnitronAuth` dans la [référence des services](../omnitron/services-reference.md#omnitronauth--authrpc-servicets)). Ces pages décrivent la conception plus large de l'autorisation applicative. Consultez [l'authentification des opérateurs](../omnitron/auth-rbac.md) pour les vérifications de rôles implémentées dans le démon.
:::

La surface d'authentification et d'autorisation Titan/Omnitron est divisée en quatre couches. Chaque couche est composable indépendamment ; la page suivante à consulter dépend de ce que vous souhaitez réaliser.

| Si vous souhaitez…                                              | Commencez ici                             |
|----------------------------------------------------------------|-------------------------------------------|
| Partager des rôles et des permissions entre le serveur et l'interface utilisateur | [Politique d'accès partagée](./access-policy.md) |
| Vérifier un JWT et résoudre un utilisateur                     | [Primitives JWT `@titan-auth`](../titan/modules/auth.mdx) (ainsi que `./preset/shared-session`, `./preset/session-authority` — `SessionAuthorityService` conditionné par `service_role` + `sessions.resolve` — `./preset/service-token` pour les jetons S2S à portée limitée `ServiceTokenPolicy`, et `./owner-recovery` pour la récupération par code hors ligne/passkey) |
| Protéger une méthode RPC par un rôle / une permission / une politique | [Décorateur `@Auth` et PolicyEngine](../titan/netron/authentication.md) |
| Composer une chaîne de permission (grammaire, caractères génériques, hiérarchie) | [Permissions](./permissions.md)           |
| Accorder une permission à un utilisateur spécifique en plus de son rôle | [Dérogations par utilisateur](./overrides.md) |
| Appliquer des conditions basées sur des attributs (plage horaire, MFA, IP) | [Conditions ABAC](./abac-conditions.md) |
| Projeter le contexte d'authentification sur une politique `@kysera/rls` | [Passerelle RLS](./rls-bridge.md)        |
| Capturer chaque décision d'autorisation à des fins d'audit     | [Piste d'audit](./audit-trail.md)         |
| Transmettre des jetons au client — cookies ou bearer, et CSRF  | [Émission et transport des jetons](./token-issuance.md) |
| Comprendre comment les quatre couches s'articulent             | [Modèle mental](./mental-model.md)        |
| Migrer de `@RequireRole(...)` vers les chaînes de permission   | [Migration : auth v1 → v2](../titan/migrations/auth-1-to-2.md) |

## Ordre de lecture pour les nouveaux intégrateurs {#reading-order-for-first-time-integrators}

1. **[Modèle mental](./mental-model.md)** — une page, un schéma, pour comprendre comment rôles, permissions, conditions et RLS se combinent.
2. **[Permissions](./permissions.md)** — grammaire, caractères génériques, attribution hiérarchique par préfixe. À lire une fois, à consulter en référence à tout moment.
3. **[`@titan-auth`](../titan/modules/auth.mdx)** — configurer le vérificateur JWT et le décorateur `@Auth`.
4. **[Conditions ABAC](./abac-conditions.md)** — lorsque vous avez besoin de contrôles allant au-delà du rôle ou de la permission (heure de la journée, MFA renforcée, IP de la requête, indicateur de fonctionnalité).
5. **[Passerelle RLS](./rls-bridge.md)** — lorsque vos contrôles doivent également s'appliquer au niveau de la base de données.
6. **[Piste d'audit](./audit-trail.md)** — lorsque vous devez prouver, a posteriori, pourquoi une décision a été prise de telle manière.

Chaque page renvoie vers les exemples exécutables dans [`recipes/api-service`](../titan/recipes/api-service.md) et [`recipes/multi-tenant-saas`](../titan/recipes/multi-tenant-saas.md).
