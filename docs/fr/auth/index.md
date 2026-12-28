---
sidebar_position: 0
id: "fr/auth/index"
slug: "/fr/docs/auth"
title: "Authentification et autorisation"
description: "Découvrez les API d'accès et de jetons implémentées, puis explorez le modèle d'autorisation applicatif proposé."
locale: "fr"
canonicalId: "auth/index"
canonicalSha256: "6efa25094fd1dfa2"
---

# Authentification et autorisation {#authentication-authorisation}

:::info{title="État de l'implémentation"}
La [politique d'accès partagée](./access-policy.md), les adaptateurs JWT/session Titan et les contrôles d'autorisation Netron sont implémentés. Les pages explicitement marquées Design RFC décrivent une architecture applicative supplémentaire. Le démon Omnitron actuel intègre l'émission de JWT, le cycle de vie des sessions et les rôles `admin`, `operator` et `viewer` (voir `OmnitronAuth` dans [services-reference](../omnitron/services-reference.md#omnitronauth--authrpc-servicets)). Ces pages décrivent la conception globale de l'autorisation applicative. Consultez [l'authentification des opérateurs](../omnitron/auth-rbac.md) pour les vérifications de rôles implémentées dans le démon.
:::

La surface d'authentification et d'autorisation de Titan/Omnitron est divisée en quatre couches. Chaque couche est composable indépendamment ; choisissez la page suivante en fonction de votre objectif.

| Si vous souhaitez…                                                            | Commencez ici                                                                                                                               |
|-------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------|
| Partager des rôles et des permissions entre le serveur et l'interface utilisateur | [Politique d'accès partagée](./access-policy.md)                                                                                            |
| Vérifier un JWT et résoudre un utilisateur                                    | [Primitives JWT `@titan-auth`](../titan/modules/auth.mdx) (ainsi que `./preset/shared-session`, `./preset/session-authority` et `./owner-recovery`) |
| Restreindre une méthode RPC selon un rôle, une permission ou une politique    | [Décorateur `@Auth` et PolicyEngine](../titan/netron/authentication.md)                                                                     |
| Composer une chaîne de permission (grammaire, jokers, hiérarchie)             | [Permissions](./permissions.md)                                                                                                             |
| Accorder une permission à un seul utilisateur en plus de son rôle             | [Dérogations par utilisateur](./overrides.md)                                                                                               |
| Appliquer des conditions basées sur les attributs (plage horaire, MFA, IP)    | [Conditions ABAC](./abac-conditions.md)                                                                                                     |
| Projeter le contexte d'authentification sur une politique `@kysera/rls`       | [Passerelle RLS](./rls-bridge.md)                                                                                                           |
| Enregistrer chaque décision d'autorisation à des fins d'audit                 | [Piste d'audit](./audit-trail.md)                                                                                                           |
| Transmettre les jetons au client — cookies ou bearer, et CSRF                 | [Émission et transport des jetons](./token-issuance.md)                                                                                     |
| Comprendre comment les quatre couches s'articulent                            | [Modèle mental](./mental-model.md)                                                                                                          |
| Migrer de `@RequireRole(...)` vers les chaînes de permission                  | [Migration : auth v1 → v2](../titan/migrations/auth-1-to-2.md)                                                                              |

## Ordre de lecture pour une première intégration {#reading-order-for-first-time-integrators}

1. **[Modèle mental](./mental-model.md)** — une page, un diagramme,
   pour comprendre comment les rôles, permissions, conditions et RLS se combinent.
2. **[Permissions](./permissions.md)** — grammaire, jokers,
   attribution hiérarchique par préfixe. À lire une fois, à consulter toujours.
3. **[`@titan-auth`](../titan/modules/auth.mdx)** — configurez le
   vérificateur JWT et le décorateur `@Auth`.
4. **[Conditions ABAC](./abac-conditions.md)** lorsque vous avez besoin
   de contrôles au-delà des rôles et permissions (heure de la journée,
   authentification MFA renforcée, IP de la requête, drapeau de fonctionnalité).
5. **[Passerelle RLS](./rls-bridge.md)** lorsque vos contrôles doivent
   également s'appliquer au niveau de la base de données.
6. **[Piste d'audit](./audit-trail.md)** lorsque vous devez prouver,
   a posteriori, pourquoi une décision a été prise ainsi.

Chaque page renvoie vers les exemples exécutables dans
[`recipes/api-service`](../titan/recipes/api-service.md) et
[`recipes/multi-tenant-saas`](../titan/recipes/multi-tenant-saas.md).
