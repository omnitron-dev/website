---
sidebar_position: 2
id: "fr/community/security"
slug: "/fr/docs/community/security"
title: "Politique de sécurité"
description: "Comment signaler des vulnérabilités, versions prises en charge et délais de divulgation."
locale: "fr"
canonicalId: "community/security"
canonicalSha256: "7482d9458ba08f34"
---

# Politique de sécurité {#security-policy}

## Versions prises en charge {#supported-versions}

| Version | Prise en charge |
| ------- | :-------------: |
| `0.x.x` (actuelle) | ✓ |
| Versions de développement antérieures à `0.1.0` | ✗ |

Une fois les versions stables publiées, les fenêtres de support seront les suivantes :

- **Version majeure actuelle** — correctifs de sécurité et corrections de bogues complets.
- **Version majeure précédente** — correctifs de sécurité uniquement pendant 12 mois après la publication de la version majeure suivante.

## Signaler une vulnérabilité {#reporting-a-vulnerability}

**N'ouvrez pas d'issues GitHub publiques** pour les signalements de sécurité.

Envoyez vos signalements par e-mail à : **security@omnitron.dev**

Veuillez inclure :

1. Le ou les paquets et versions concernés.
2. Une description claire de la vulnérabilité.
3. Les étapes de reproduction ou le code de preuve de concept (PoC).
4. L'évaluation de l'impact (exposition de données, RCE, DoS, etc.).
5. Une mesure d'atténuation suggérée, si vous en connaissez une.
6. Votre nom et votre affiliation (facultatif — pour figurer dans les remerciements).

Pour les éléments sensibles, utilisez le premier e-mail afin de convenir d'un canal privé et vérifiez la clé de chiffrement du destinataire avant de partager des pièces jointes.

## Et ensuite ? {#what-happens-next}

| Délai | Nos actions |
| ----- | ----------- |
| **24 heures** | Accusé de réception de votre signalement. |
| **72 heures** | Triage initial ; classification de la gravité. |
| **7 jours** | Vulnérabilité confirmée → correctif en cours de développement ; attribution d'un CVE le cas échéant. |
| **30 jours** | Publication du correctif (plus rapidement pour les failles critiques ou activement exploitées). |
| **+30 jours** | Divulgation publique avec mention de votre nom (si vous le souhaitez). |

Pour les problèmes exceptionnellement graves (exploitation active, impact massif), les délais sont raccourcis — nous coordonnons avec vous une prise en charge accélérée.

## Classification de la gravité {#severity-classification}

Nous utilisons les scores de base CVSS v3.1 :

| Score | Gravité | Délai de réponse |
| ----- | ------- | ---------------- |
| 9.0 – 10.0 | **Critique** | Correctif sous 7 jours ; divulgation coordonnée |
| 7.0 – 8.9  | **Élevée** | Correctif sous 14 jours |
| 4.0 – 6.9  | **Moyenne** | Correctif dans la prochaine version régulière (≤ 30 jours) |
| 0.1 – 3.9  | **Faible** | Correctif dans la prochaine version régulière (≤ 60 jours) |

## Divulgation {#disclosure}

Lorsqu'un correctif est publié :

1. Nous publions un **avis de sécurité** sur GitHub.
2. Les notes de version mentionnent le correctif avec une référence CVE (si un identifiant a été attribué) et remercient l'auteur du signalement.
3. Les utilisateurs sont informés via :
   - Le flux des versions sur le site de documentation.
   - GitHub Security Advisories.
   - L'avis de sécurité du paquet npm `@omnitron-dev/titan`.

## Périmètre {#scope}

Inclus dans le périmètre : chaque paquet npm sous `@omnitron-dev/*` publié depuis le dépôt [omni](https://github.com/omnitron-dev/omni).

Hors périmètre :

- Le site de documentation sur omnitron.dev (à signaler via les issues GitHub ; non sensible sur le plan de la sécurité).
- Les plugins tiers / modules communautaires — signalez-les à leurs mainteneurs.
- Les problèmes dans les dépendances amont — signalez-les d'abord à ces projets ; nous coordonnerons l'application des correctifs en aval.

## Ce que nous examinons en priorité {#what-we-look-at-first}

Zones les plus exposées :

1. **Authentification** — vérification JWT, gestion des sessions, liaison des jetons, rotation des jetons de rafraîchissement.
2. **RPC** — analyse du format filaire (MessagePack), middlewares, autorisation des routes.
3. **Base de données** — RLS, construction des requêtes, liaison des paramètres.
4. **Supervision des processus** — RBAC du démon Omnitron, stockage des secrets, isolation des processus enfants.
5. **Provisionnement d'infrastructure** — configuration des conteneurs Docker, exécution SSH sur bare-metal.

## Tableau d'honneur {#hall-of-fame}

Chercheurs ayant signalé des vulnérabilités de manière responsable (avec autorisation d'être cités) :

*Aucun pour le moment — la plateforme est encore trop récente pour établir une liste. Soyez le premier.*

## Recommandations de durcissement {#hardening-guidance}

Listes de contrôle pour le déploiement en production par module :
[Liste de contrôle de sécurité](../titan/modules/security-checklist.mdx).

Durcissement côté opérateur :
[Authentification et RBAC Omnitron](../omnitron/auth-rbac.md) et
[Bonnes pratiques](../omnitron/best-practices.md).

## Avis précédents {#past-advisories}

Consultez les [avis de sécurité du projet](https://github.com/omnitron-dev/omni/security/advisories) pour voir les signalements publiés et les versions concernées.

## Contact {#contact}

- **Signalements de vulnérabilités** : security@omnitron.dev (PGP facultatif)
- **Questions générales sur la sécurité** : échangez dans GitHub Discussions

Merci de contribuer à la sécurité de la plateforme.
