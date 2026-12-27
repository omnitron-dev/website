---
sidebar_position: 3
id: "fr/community/changelog"
slug: "/fr/docs/community/changelog"
title: "Notes de version"
description: "Les nouveautés livrées dans Omnitron, où trouver le code source correspondant et comment planifier une mise à niveau."
locale: "fr"
canonicalId: "community/changelog"
canonicalSha256: "75ff28cdcdad8bd1"
---

# Notes de version {#release-notes}

L'[index de l'API](../reference/api-index.mdx) couvre les 35 paquets d'[Omnitron 0.4.39](https://github.com/omnitron-dev/omni/tree/v0.4.39).
Cette page met en évidence les changements qui concernent la configuration, le code applicatif et l'exploitation.
Pour chaque version, consultez le [journal des modifications complet](https://github.com/omnitron-dev/omni/blob/v0.4.39/CHANGELOG.md).

## Nouveautés de la version 0.4.39 {#where-to-find-release-notes}

| Tâche | Points à vérifier |
| --- | --- |
| Valider un [lot d'événements Titan](../titan/modules/events.mdx#transactions) | La validation attend désormais chaque accusé de réception et s'arrête en cas d'échec. Utilisez chaque lot une seule fois et réconciliez les effets antérieurs. |
| Conserver le travail non enregistré ouvert | Les [notifications de mise à jour Prism](../frontend/prism/components.md#update-notices) distinguent une nouvelle compilation d'un échec de chargement de ressource. [Console](../omnitron/console.md#publishing-console-updates) propose un rechargement tout en conservant les éditeurs. |
| Diagnostiquer un redémarrage | Utilisez la [génération de lancement](../omnitron/console.md#which-launch) lors de la lecture de l'état de disponibilité. L'historique des journaux peut s'étendre sur plusieurs redémarrages. Un refus d'accès efface les instantanés concernés. |
| Améliorer le premier affichage | Les [mises en page Lumen](../lumen/this-site.md#client-asset-url) peuvent précharger une police dotée d'une empreinte et partager des URL CSS identiques. Prism positionne la page active dans la barre latérale avant l'activation. |
| Passer en revue une branche plus récente | [Épinglez les deux révisions sources](../omnitron/releases.md#published-source) pour une seule mise à jour. Le dépôt local enregistré reste en place. |
| Vérifier les preuves d'infrastructure antérieures | Les [vérifications de montage](../omnitron/backend-handoff.md#historical-mounts) peuvent valider un reçu historique complet à l'aide de la même observation Docker. La livraison native prend en compte à la fois la validation et l'extraction de l'archive. |

## Nouveautés de la version 0.4.38 {#release-0-4-38}

| Tâche | Changement |
| --- | --- |
| Installer des paquets | Les postes de travail et l'intégration continue peuvent [télécharger des paquets sans connexion](../getting-started/package-registry.md). La publication nécessite toujours l'éditeur géré. |
| Confirmer la livraison locale d'événements | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) permet au producteur d'attendre les écouteurs immédiats avant de marquer un élément de la boîte d'envoi comme livré. Les consommateurs doivent toujours gérer les doublons. |
| Mettre à jour une passerelle | Un [changement de passerelle](../omnitron/releases.md#prepare-gateway) examiné peut préparer un module Lua OpenResty existant sur les hôtes compatibles. L'examen couvre les workers en cours d'exécution, les deux arborescences et la version de retour. |
| Évaluer un lancement échoué | Le chemin de déploiement conservé vérifie les résultats récents des sondes HTTP. Observer plusieurs fois le même échec mis en cache ne peut pas autoriser un retour arrière. |
| Rétablir une publication | Si seule la version GitHub est manquante, [vérifiez l'espace de travail de publication d'origine](./contributing.md#browser-approval-for-a-package-batch) avant de la réparer. |

## Changements récents par tâche {#recent-changes}

- **0.4.37** a fait de la préservation de l'infrastructure le comportement par défaut pour les mises à jour de piles Xec. Les passerelles directes existantes peuvent préparer de nouvelles ressources statiques avant de basculer. Vérifiez d'abord l'[admission de version](../omnitron/releases.md).
- **0.4.35–0.4.36** ont ajouté une transition contrôlée du SDK du registre et la préparation d'un instantané de retour arrière pendant que les applications continuent de fonctionner.
- **0.4.32** a ajouté la copie de code source accessible au clavier dans Lumen. Netron React a ajouté la suppression de requêtes et l'effacement du cache pour les vues montées.

## Nouveautés de la version 0.4.17 {#release-0-4-17}

| Domaine | Ce qui change pour vous |
| --- | --- |
| Récupération d'accès | Un propriétaire d'installation peut enregistrer une clé d'accès et conserver des codes à usage unique hors ligne. Une application appairée peut ensuite remplacer le mot de passe du propriétaire et révoquer les sessions précédentes. [Récupération du propriétaire](../omnitron/auth-rbac.md#installation-owner-recovery) |
| SDK du projet | Une version peut exiger des archives SDK validées avec l'application. Après le développement local, restaurez cette distribution avec `omnitron sdk vendored` et vérifiez les fichiers installés avec `omnitron sdk status`. [Sélection du SDK](../omnitron/releases.md) |
| Stockage objet | Les copies S3 préservent les clés contenant de l'Unicode, des espaces et des séquences d'échappement pourcent littérales. [Opérations de stockage](../titan/modules/storage.md#operations) |

## Nouveautés de la version 0.4.16 {#release-0-4-16}

| Domaine | Ce qui change pour vous |
| --- | --- |
| Déploiements distants | Lorsqu'une connexion est interrompue, le contrôleur peut utiliser le résultat de démarrage du nœud récepteur et les fichiers vérifiés pour réessayer. Un démarrage partiel signale les applications déjà en ligne. [Reprise de déploiement](../omnitron/releases.md) |
| Documentation | Lumen préserve les en-têtes de tableaux et l'alignement des colonnes en HTML, Markdown et PDF. Les commentaires de code restent lisibles dans les deux thèmes. Le fil d'Ariane suit le thème actif dès la première page rendue. [Lumen](../lumen/architecture.md) |
| Applications React | Prism conserve l'état des enfants lorsqu'une liste de fournisseurs est reconstruite. Netron isole les sessions mémoire par défaut par client et respecte le stockage explicite du navigateur dans son client React et son fournisseur d'authentification. [Netron pour React](../frontend/netron/multi-backend.md) |
| Notifications | La fermeture de Rotif pendant le démarrage libère les éditeurs en attente. Les abonnements multi-processus préservent les motifs de canaux complets. [Notifications Titan](../titan/modules/notifications.mdx) |

## Nouveautés de la version 0.4.15 {#release-0-4-15}

| Si vous souhaitez… | Commencez ici |
| --- | --- |
| Travailler avec plusieurs agents sur un même projet | Créez une salle, choisissez un responsable et connectez des adaptateurs locaux. Les membres peuvent partager des notes et prendre des affectations. [Agent Studio](../omnitron/studio.md#team-room) |
| Automatiser une opération | Dessinez un flux, prévisualisez un exemple d'événement et passez en revue sa prochaine révision avant l'activation. Un autre contrôleur enregistré peut recevoir un brouillon inactif pour sa propre relecture. [Flux d'événements](../omnitron/flows.md) |
| Découvrir pourquoi un nœud a déclenché une alerte de stockage | Inspectez les observations RAID et NVMe du nœud Linux émetteur dans Console. [Santé du stockage hôte](../omnitron/diagnostics.md#host-storage-health) |
| Construire un site de documentation | Lumen rend la main entre les pages pendant le rendu parallèle et peut servir une génération publiée sans charger son moteur de rendu. [Rendu d'un large corpus](../lumen/architecture.md#rendering-a-large-corpus) |

Cette version couvre également les mises à jour du contrôleur, la rétention des versions, Netron React et Prism. Pour la liste complète et les versions antérieures, consultez le [journal des modifications du dépôt](https://github.com/omnitron-dev/omni/blob/v0.4.15/CHANGELOG.md).

## Associer une installation à son code source {#versioning-policy}

1. Vérifiez le paquet installé avec `npm ls @omnitron-dev/titan`, ou remplacez-le par le paquet utilisé par votre application.
2. Ouvrez l'étiquette Git correspondante. Ses manifestes déclarent les environnements d'exécution pris en charge et les plages de dépendances paires.
3. Pour les changements décrits comme **main**, vérifiez le commit indiqué avant d'en dépendre. **Design proposal** identifie une spécification comportant encore des travaux à implémenter.

### Comment les versions de paquets s'alignent {#per-package-versioning}

Le flux de publication Xec promeut les notes rédigées sous **Unreleased** dans la section versionnée lors de la préparation d'une version. Le dépôt utilise une seule version de publication pour l'ensemble publié. Les projets indépendants tels que Xec et Kysera possèdent leur propre historique de versions. [Processus de publication](./contributing.md#release-process)

### Compatibilité pré-1.0 {#pre-10-exception}

Une version mineure pré-1.0 peut modifier les contrats publics. Vérifiez votre client et votre serveur ensemble lors de la mise à niveau de services déployés indépendamment.

## Planifier une mise à niveau {#upgrade-guides}

Lisez les entrées intermédiaires du journal des modifications, épinglez votre graphe de dépendances et testez les chemins utilisés par votre projet. Une mise à jour de l'environnement d'exécution nécessite également une compilation d'application compatible et un chemin de récupération testé. [Compatibilité](../reference/compatibility.md) · [Mises à jour de l'environnement d'exécution](../omnitron/cli.md#local-runtime-updates)

### Identifier les changements incompatibles {#breaking-change-communication}

Comparez les deux journaux des modifications étiquetés, les déclarations publiques et les notes de migration pour les chemins utilisés par votre application. Les [guides de migration](../titan/migrations/index.md) décrivent des transitions spécifiques et identifient les conceptions proposées.

### Vérifier la prise en charge {#support-windows}

Pour connaître les prérequis d'exécution, consultez [Compatibilité](../reference/compatibility.md). La [politique de sécurité](./security.md#supported-versions) identifie les branches de version prises en charge pour les signalements de vulnérabilités.

## Suivre les publications {#subscribe-to-releases}

### Dates de publication {#release-cadence}

Utilisez l'étiquette Git pour dater une version. Le [registre de paquets](../getting-started/package-registry.md) enregistre l'heure d'importation des archives migrées. Vérifiez la version exacte du paquet et son intégrité lors de la comparaison des versions.

GitHub fournit les [archives des versions](https://github.com/omnitron-dev/omni/releases) et le [flux Atom](https://github.com/omnitron-dev/omni/releases.atom). Pour vérifier un paquet indépendamment, exécutez `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Références associées {#see-also}

Trouvez un paquet selon son rôle dans l'[index des paquets](../reference/packages.md), ou inspectez un symbole public dans l'[index de l'API](../reference/api-index.mdx).
