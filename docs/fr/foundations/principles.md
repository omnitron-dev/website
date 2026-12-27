---
sidebar_position: 1
id: "fr/foundations/principles"
slug: "/fr/docs/foundations/principles"
title: "Principes"
description: "Confidentialité, maîtrise des données, contrats partagés et exploitation responsable sur l'ensemble de la pile."
locale: "fr"
canonicalId: "foundations/principles"
canonicalSha256: "c70e19e0e5eac7e5"
---

# Principes {#principles}

Omnitron réunit le code applicatif et les opérations au sein d'un même système que vous pouvez héberger et inspecter. La confidentialité, la sécurité et la fiabilité d'exploitation en définissent les frontières.

## Garder une maîtrise explicite {#keep-ownership-explicit}

L'opérateur choisit où le système s'exécute, où ses données sont stockées et qui peut le contrôler. Aucun plan de contrôle fournisseur n'est requis. La télémétrie opérationnelle sert l'opérateur via les stockages et les connexions de flotte configurés.

Documentez les connexions externes, distinguez l'autorité applicative de l'autorité de l'opérateur, et rendez visibles les résultats des déploiements et des reprises. Il s'agit de contrats d'ingénierie, et non d'une promesse que l'auto-hébergement suffit à lui seul à sécuriser un système. Le [guide de confidentialité et de maîtrise](./privacy.md) décrit ces limites en détail.

## Partager les contrats {#share-contracts}

Les clients Netron peuvent compiler directement avec les interfaces de service sans générer de SDK client. Conservez ces types dans un paquet partagé ou utilisez des importations de types uniquement. Versionnez le contrat lorsque des appelants déployés indépendamment ont besoin de comportements différents.

Une signature TypeScript est une contrainte au moment de la compilation. À l'exécution, validez les entrées, authentifiez les appelants et autorisez chaque opération protégée. La sérialisation ne remplace pas ces vérifications.

## Composer explicitement {#compose-explicitly}

Déclarez les fournisseurs, les importations et les exportations dans les modules. Utilisez des jetons d'injection lorsque les implémentations varient. La configuration et la journalisation sont enregistrées par défaut en tant que modules centraux ; les capacités supplémentaires sont activées à la demande.

Les dépendances entre modules restent essentielles. Un verrou distribué nécessite Redis ; un module de base de données nécessite un pilote et une connexion active. Consultez la [carte des modules](../titan/modules/module-map.mdx) avant de composer un système.

Titan prend en charge une découverte optionnelle sur le système de fichiers, mais l'enregistrement explicite des modules facilite l'audit des dépendances au démarrage.

## Rendre le cycle de vie observable {#make-lifecycle-observable}

Les services acquièrent des ressources lors de l'initialisation et du démarrage, puis les libèrent lors de l'arrêt. Définissez des délais d'expiration et sécurisez l'arrêt pour les traitements en cours. Testez les échecs de démarrage et les arrêts interrompus tout autant que le scénario nominal.

La [référence du cycle de vie](../titan/application/lifecycle.md) décrit cet ordonnancement. Évitez de dépendre de l'entrelacement exact de fournisseurs sans lien entre eux.

## Séparer l'exécution de la supervision {#separate-runtime-from-supervision}

Une application Titan est un processus standard. Utilisez un superviseur de processus adapté à votre déploiement. Ajoutez Omnitron lorsque vous avez besoin de son modèle de projet, de sa gestion d'infrastructure, de son flux de publication ou de ses opérations à distance.

La CLI et la console web utilisent les services RPC du démon. L'accès opérationnel possède sa propre identité et ses propres permissions ; partager un transport n'accorde pas la même autorité à tous les appelants.

## Rendre compte de ce qui s'est passé {#report-what-happened}

Renvoyez des erreurs typées, journalisez suffisamment de contexte pour diagnostiquer les pannes et excluez les informations sensibles des réponses publiques. L'état prêt, le démarrage réussi d'un processus et la réussite d'un déploiement sont des garanties distinctes. Vérifiez chacune d'elles à la couche qui en est responsable.

Pour les pratiques de déploiement, poursuivez avec [Préparation à la production](../deployment/production-readiness.md).
