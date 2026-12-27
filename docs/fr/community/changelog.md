---
sidebar_position: 3
id: "fr/community/changelog"
slug: "/fr/docs/community/changelog"
title: "Notes de version"
description: "Ce qui a été livré dans Omnitron, où trouver les sources correspondantes et comment planifier une mise à niveau."
locale: "fr"
canonicalId: "community/changelog"
canonicalSha256: "8b146a36bbecab0d"
---

# Notes de version {#release-notes}

L'[index des API](../reference/api-index.mdx) couvre les 35 paquets d'[Omnitron 0.4.40](https://github.com/omnitron-dev/omni/tree/v0.4.40).
Cette page met en avant les changements ayant un impact sur la configuration, le code applicatif et les opérations.
Pour consulter chaque version, reportez-vous au [journal des modifications complet](https://github.com/omnitron-dev/omni/blob/v0.4.40/CHANGELOG.md).

## Nouveautés de la version 0.4.40 {#where-to-find-release-notes}

| Tâche | Points à vérifier |
| --- | --- |
| Examiner les sauvegardes et la portée de l'espace de travail dans [Console](../omnitron/console.md#backups) | La barre latérale et la palette de commandes regroupent les tâches de contrôleur et de projet en cinq sections. La nouvelle page **Backups** (`/backups`) affiche la couverture, les enregistrements d'archives consultables et les reçus d'opération. La modification de la destination SSH d'un nœud efface les identifiants précédents et exige une sélection explicite. |
| Recharger un module Lua de passerelle locale | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) examine une modification de `lua/*.lua` entre deux commits Git par rapport aux fichiers montés en direct et vérifie les travailleurs OpenResty de remplacement tout en préservant le conteneur. |
| Récupérer un téléversement direct refusé vers une passerelle | Le destinataire écrit les archives entrantes sous le compte de service enrôlé (`0600`) et valide l'identité du fichier avant la publication. La [préparation de passerelle](../omnitron/releases.md#prepare-gateway) prend en charge une unique nouvelle tentative examinée, uniquement statique, après un refus. |
| Reprendre un basculement de backend interrompu | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) inspecte une activation interrompue en lecture seule. Les installations utilisateur gérées sous macOS vérifient la supervision déchargée et prennent en charge [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) une fois qu'une source restaurée s'est arrêtée. |
| Borner l'arrêt gracieux dans [Titan](../titan/application/shutdown.md#appstop-options) | L'appel direct `app.stop({ timeout })` partage une même échéance monotone entre le drainage, les hooks, les tâches d'arrêt, la libération des ressources, l'arrêt de Netron et les gestionnaires de nettoyage. |
| Garder le focus et le défilement prévisibles dans l'interface | [`MobileSidenav` de Prism](../frontend/prism/layouts.md#behaviour) ferme son tiroir et libère le piège à focus ainsi que le verrouillage du défilement lorsque l'affichage bureau prend le relais. Le [graphe de connaissances](../frontend/prism/components.md#knowledgegraph) nomme sa boîte de dialogue étendue à partir de son titre et replace le focus sur Expand. Les [onglets Lumen](../lumen/architecture.md#static-html-and-selective-react-activation) conservent les panneaux ciblés actifs pendant l'hydratation et diffèrent la fermeture du panneau lors des pressions du pointeur. |

## Nouveautés de la version 0.4.39 {#release-0-4-39}

| Tâche | Points à vérifier |
| --- | --- |
| Valider un [lot d'événements Titan](../titan/modules/events.mdx#transactions) | La validation attend désormais chaque accusé de réception et s'interrompt en cas d'échec. Utilisez chaque lot une seule fois et réconciliez les effets antérieurs. |
| Conserver le travail non enregistré ouvert | Les [avis de mise à jour Prism](../frontend/prism/components.md#update-notices) distinguent une nouvelle compilation d'un échec de chargement de ressource. [Console](../omnitron/console.md#publishing-console-updates) propose un rechargement tout en conservant les éditeurs. |
| Diagnostiquer un redémarrage | Utilisez la [génération de lancement](../omnitron/console.md#which-launch) lors de la lecture de l'état de disponibilité. L'historique des journaux peut s'étendre sur plusieurs redémarrages. Un refus d'accès efface les instantanés concernés. |
| Améliorer le premier affichage | Les [mises en page Lumen](../lumen/this-site.md#client-asset-url) peuvent précharger une police avec empreinte et partager des URL CSS identiques. Prism positionne la page active dans la barre latérale avant l'activation. |
| Examiner une branche plus récente | [Épinglez les deux révisions sources](../omnitron/releases.md#published-source) pour une mise à jour unique. Le répertoire de travail enregistré reste en place. |
| Vérifier les preuves d'infrastructure antérieures | Les [vérifications de montage](../omnitron/backend-handoff.md#historical-mounts) peuvent valider un reçu historique complet en utilisant la même observation Docker. La livraison native alloue un budget à la fois pour la validation et l'extraction d'archive. |

## Nouveautés de la version 0.4.38 {#release-0-4-38}

| Tâche | Changement |
| --- | --- |
| Installer des paquets | Les postes de travail et l'intégration continue peuvent [télécharger des paquets sans connexion](../getting-started/package-registry.md). La publication nécessite toujours le serveur de publication géré. |
| Confirmer la livraison locale d'événements | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) permet au producteur d'attendre les écouteurs immédiats avant de marquer un élément de la boîte d'envoi comme livré. Les consommateurs doivent toujours gérer les doublons. |
| Mettre à jour une passerelle | Une [modification de passerelle](../omnitron/releases.md#prepare-gateway) examinée peut préparer un module Lua OpenResty existant sur des hôtes compatibles. L'examen couvre les travailleurs en cours d'exécution, les deux arborescences et la version de retour. |
| Évaluer un lancement échoué | Le chemin de déploiement conservé vérifie les résultats récents des sondes HTTP. Observer plusieurs fois le même échec mis en cache ne peut pas autoriser un retour en arrière. |
| Récupérer une publication | Si seule la version GitHub est manquante, [vérifiez l'espace de travail de publication d'origine](./contributing.md#browser-approval-for-a-package-batch) avant de le réparer. |

## Changements récents par tâche {#recent-changes}

- **0.4.37** a fait de la préservation de l'infrastructure le comportement par défaut pour les mises à jour de pile Xec. Les passerelles directes existantes peuvent préparer de nouvelles ressources statiques avant de basculer. Consultez d'abord l'[admission des versions](../omnitron/releases.md).
- **0.4.35–0.4.36** a ajouté une transition examinée du SDK de registre et la préparation d'un instantané de retour en arrière pendant que les applications continuent de s'exécuter.
- **0.4.32** a ajouté la copie de code source accessible au clavier dans Lumen. Netron React a ajouté la suppression de requêtes et l'effacement du cache pour les vues montées.

## Nouveautés de la version 0.4.17 {#release-0-4-17}

| Domaine | Ce qui change pour vous |
| --- | --- |
| Récupération d'accès | Un propriétaire d'installation peut enregistrer une clé d'accès et conserver des codes à usage unique hors ligne. Une application appairée peut ensuite remplacer le mot de passe du propriétaire et révoquer les sessions précédentes. [Récupération du propriétaire](../omnitron/auth-rbac.md#installation-owner-recovery) |
| SDK de projet | Une version peut exiger des archives SDK validées avec l'application. Après le développement local, restaurez cette distribution avec `omnitron sdk vendored` et vérifiez les fichiers installés avec `omnitron sdk status`. [Sélection du SDK](../omnitron/releases.md) |
| Stockage objet | Les copies S3 préservent les clés contenant de l'Unicode, des espaces et des séquences d'échappement littérales avec pourcentage. [Opérations de stockage](../titan/modules/storage.md#operations) |

## Nouveautés de la version 0.4.16 {#release-0-4-16}

| Domaine | Ce qui change pour vous |
| --- | --- |
| Déploiements distants | Lorsqu'une connexion est interrompue, le contrôleur peut utiliser le résultat de démarrage du nœud récepteur et les fichiers vérifiés pour réessayer. Un démarrage partiel signale les applications déjà en ligne. [Récupération de déploiement](../omnitron/releases.md) |
| Documentation | Lumen préserve les en-têtes de tableau et l'alignement des colonnes en HTML, Markdown et PDF. Les commentaires de code restent lisibles dans les deux thèmes. Le fil d'Ariane suit le thème actif dès la première page rendue. [Lumen](../lumen/architecture.md) |
| Applications React | Prism conserve l'état enfant lorsqu'une liste de fournisseurs est reconstruite. Netron isole les sessions mémoire par défaut par client et respecte le stockage explicite du navigateur dans son client React et son fournisseur d'authentification. [Netron pour React](../frontend/netron/multi-backend.md) |
| Notifications | La fermeture de Rotif pendant le démarrage libère les éditeurs en attente. Les abonnements multi-processus préservent les motifs de canaux complets. [Notifications Titan](../titan/modules/notifications.mdx) |

## Nouveautés de la version 0.4.15 {#release-0-4-15}

| Si vous souhaitez… | Commencez ici |
| --- | --- |
| Travailler avec plusieurs agents dans un même projet | Créez une salle, choisissez un responsable et connectez des adaptateurs locaux. Les membres peuvent partager des notes et accepter des tâches. [Agent Studio](../omnitron/studio.md#team-room) |
| Automatiser une opération | Dessinez un flux, prévisualisez un exemple d'événement et examinez sa prochaine révision avant l'activation. Un autre contrôleur enrôlé peut recevoir un brouillon inactif pour son propre examen. [Flux d'événements](../omnitron/flows.md) |
| Découvrir pourquoi un nœud a déclenché une alerte de stockage | Inspectez les observations RAID et NVMe du nœud Linux signalant dans Console. [Santé du stockage hôte](../omnitron/diagnostics.md#host-storage-health) |
| Construire un site de documentation | Lumen rend la main entre les pages pendant le rendu parallèle et peut servir une génération publiée sans charger son moteur de rendu. [Rendu d'un corpus volumineux](../lumen/architecture.md#rendering-a-large-corpus) |

La version couvre également les mises à jour de contrôleur, la rétention des versions, Netron React et Prism. Pour la liste complète et les versions antérieures, consultez le [journal des modifications du dépôt](https://github.com/omnitron-dev/omni/blob/v0.4.40/CHANGELOG.md).

## Associer une installation à sa source {#versioning-policy}

1. Vérifiez le paquet installé avec `npm ls @omnitron-dev/titan`, ou remplacez-le par le paquet utilisé par votre application.
2. Ouvrez l'étiquette Git correspondante. Ses manifestes déclarent les environnements d'exécution pris en charge et les plages de dépendances paires.
3. Pour les changements décrits comme **main**, vérifiez le commit nommé avant d'en dépendre. **Design proposal** identifie une spécification comportant des travaux restant à implémenter.

### Alignement des versions des paquets {#per-package-versioning}

Le flux de publication Xec promeut les notes rédigées sous **Unreleased** dans la section versionnée lors de la préparation d'une version. Le dépôt utilise une seule version de publication pour l'ensemble publié. Des projets indépendants tels que Xec et Kysera disposent de leurs propres historiques de versions. [Processus de publication](./contributing.md#release-process)

### Compatibilité pré-1.0 {#pre-10-exception}

Une version mineure pré-1.0 peut modifier les contrats publics. Vérifiez ensemble votre client et votre serveur lors de la mise à niveau de services déployés indépendamment.

## Planifier une mise à niveau {#upgrade-guides}

Lisez les entrées intermédiaires du journal des modifications, épinglez votre graphe de dépendances et testez les chemins utilisés par votre projet. Une mise à jour d'environnement d'exécution nécessite également une compilation applicative compatible et un chemin de récupération testé. [Compatibilité](../reference/compatibility.md) · [Mises à jour d'environnement d'exécution](../omnitron/cli.md#local-runtime-updates)

### Identifier les changements incompatibles {#breaking-change-communication}

Comparez les deux journaux des modifications étiquetés, les déclarations publiques et les notes de migration pour les chemins utilisés par votre application. Les [guides de migration](../titan/migrations/index.md) décrivent des transitions spécifiques et identifient les conceptions proposées.

### Vérifier la prise en charge {#support-windows}

Pour connaître les prérequis d'exécution, consultez [Compatibilité](../reference/compatibility.md). La [politique de sécurité](./security.md#supported-versions) identifie les branches de version prises en charge pour les signalements de vulnérabilités.

## Suivre les versions {#subscribe-to-releases}

### Dates de publication {#release-cadence}

Utilisez l'étiquette Git pour dater une version. Le [registre de paquets](../getting-started/package-registry.md) enregistre l'heure d'importation des archives migrées. Vérifiez la version exacte du paquet et son intégrité lors de la comparaison de versions.

GitHub fournit l'[archive des versions](https://github.com/omnitron-dev/omni/releases) et le [flux Atom](https://github.com/omnitron-dev/omni/releases.atom). Pour vérifier un paquet de manière indépendante, exécutez `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Références associées {#see-also}

Trouvez un paquet par son rôle dans l'[index des paquets](../reference/packages.md), ou inspectez un symbole public dans l'[index des API](../reference/api-index.mdx).
