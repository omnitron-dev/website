---
sidebar_position: 3
id: "fr/community/changelog"
slug: "/fr/docs/community/changelog"
title: "Notes de version"
description: "Les nouveautés livrées dans Omnitron, où trouver le code source correspondant et comment planifier une mise à niveau."
locale: "fr"
canonicalId: "community/changelog"
canonicalSha256: "2f44954f8293062d"
---

# Notes de version {#release-notes}

L'[index des API](../reference/api-index.mdx) couvre les 35 paquets d'[Omnitron 0.4.42](https://github.com/omnitron-dev/omni/tree/v0.4.42).
Cette page met en avant les changements ayant un impact sur la configuration, le code applicatif et l'exploitation.
Pour consulter l'historique de chaque version, reportez-vous au [journal des modifications complet](https://github.com/omnitron-dev/omni/blob/v0.4.42/CHANGELOG.md).

## Nouveautés de la version 0.4.42 {#where-to-find-release-notes}

- Lumen applique les styles du serveur avant que les composants partagés initialisent leurs caches. Les exemples interactifs restent chargés à la demande.
- Netron React et Prism peuvent regrouper les lectures simultanées dans un périmètre d’accès explicite. Titan fournit des compteurs d’admission et respecte les délais avant une nouvelle tentative.
- Les administrateurs peuvent effacer séparément les métriques et les journaux d’exploitation dans la CLI ou la Console. [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- Vérifiez les modifications de la passerelle locale après un démarrage à froid sans lancer les applications. [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## Nouveautés de la version 0.4.41 {#release-0-4-41}

| Tâche | Points à vérifier |
| --- | --- |
| Simuler une migration PostgreSQL additive avec un propriétaire de données indépendant | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) et `OmnitronProject` (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`) vérifient les versions en place, candidates et de retour compatibles auprès d'un propriétaire de données PostgreSQL dédié (`OmnitronPreservedDataOwner`) avec isolation des écrivains, vérification des partitions mensuelles et reçus de reprise durables. [`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) prépare un retour de gestionnaire sur le même SDK et `reviewRegistryCliRelease` vérifie les programmes historiques de migration du registre. |
| Exécuter des opérations PostgreSQL en ligne entre des migrations validées | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) ajoute les callbacks `afterMigration` et `afterMigrationPrefix` partageant un verrou consultatif de session, un `MigrationSqlClient` emprunté, un `db` Kysely emprunté et un `advisoryLockKey` ; `HardenedMigrationRunner.upTo(target)` applique un préfixe inclusif. |
| Collaborer sur des documents en direct et des workflows de révision structurés | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) étend `LumenService` à 38 méthodes RPC réparties sur 14 migrations (`lumen_001`–`lumen_014`) : modifications par plage avec curseurs reprenables, historique et restauration des révisions, discussions ancrées et mentions, suggestions, circuits/étapes/quorums/rappels/escalades/rééquilibrage conditionnels de révision, flux de synthèse et d'analytique de révision, accusés de lecture de la boîte de réception personnelle et synchronisation multi-instance de la sélection via Redis (`createRedisLiveEditBus`). Les [espaces de travail de recherche Prism](../frontend/prism/research.md) ajoutent `CollaborativeResearchEditor`, `ResearchArticle`, `ResearchComparison`, `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox`, les équations et tableaux visuels TipTap ainsi que `useKnowledgeNavigation`. |
| Associer les sélections DOM à la source Markdown et suivre les variantes de preuves mathématiques | `@omnitron-dev/lumen-ast` ajoute `projectTextRange` pour la projection exacte source-vers-texte en UTF-16 ([Rédaction](../lumen/authoring.md#programmatic-ast-and-ui)), et `@omnitron-dev/lumen` ajoute les publications mathématiques `CorpusGraph` et le recalcul de prise en charge multi-preuves ([Présentation de Lumen](../lumen/overview.md#mathematical-publications)). |
| Vider le cache obsolète lors d'une révocation d'accès | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) efface les entrées de requêtes classiques et infinies ainsi que `keepPreviousData` sur les réponses 401/403 finales et annule les lectures en attente lors de `setError` ; `@omnitron-dev/netron-browser/middleware` (et `@omnitron-dev/prism/netron`) exportent `errorStatus` aux côtés de `isAuthError`. |
| Trier les alertes, flux, conteneurs, traces et tableaux de bord dans [Console](../omnitron/console.md) | Boîte de réception unifiée des notifications d'alertes et de flux (`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, `daemon.inbox_changed`, `NotificationCenter` et `ReviewDialog` de Prism), gardes de révision optimistes sur les règles d'alerte (`expectedRevision`), liaison `expectedContainerId` pour les actions sur les conteneurs, navigation des journaux vers les traces, recherche de projets et de pipelines, expiration d'état de disponibilité obsolète et édition de tableaux de bord au clavier. |

## Nouveautés de la version 0.4.40 {#release-0-4-40}

| Tâche | Points à vérifier |
| --- | --- |
| Examiner les sauvegardes et le périmètre d'espace de travail dans [Console](../omnitron/console.md#backups) | La barre latérale et la palette de commandes regroupent les tâches du contrôleur et des projets en cinq sections. La nouvelle page **Sauvegardes** (`/backups`) affiche la couverture, des enregistrements d'archives consultables et les reçus d'opérations. La modification de la destination SSH d'un nœud efface les identifiants précédents et impose une sélection explicite. |
| Recharger un module Lua de passerelle locale | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) examine une modification d'un fichier `lua/*.lua` entre deux commits Git par rapport aux fichiers montés en direct et vérifie les workers OpenResty de remplacement tout en préservant le conteneur. |
| Récupérer un téléversement direct refusé vers une passerelle | Le destinataire écrit les archives entrantes avec le compte de service enrôlé (`0600`) et valide l'identité du fichier avant publication. La [préparation de passerelle](../omnitron/releases.md#prepare-gateway) prend en charge une nouvelle tentative unique, soumise à revue et limitée aux ressources statiques, après un refus. |
| Reprendre un basculement de backend interrompu | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) inspecte une activation interrompue en lecture seule. Les installations utilisateur macOS gérées vérifient la supervision déchargée et prennent en charge [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) après l'arrêt d'une source restaurée. |
| Borner l'arrêt progressif dans [Titan](../titan/application/shutdown.md#appstop-options) | L'appel direct `app.stop({ timeout })` partage une échéance monotone unique entre le drainage, les hooks, les tâches d'arrêt, la libération des ressources, l'arrêt de Netron et les gestionnaires de nettoyage. |
| Garder un focus et un défilement prévisibles dans l'interface | [`MobileSidenav` de Prism](../frontend/prism/layouts.md#behaviour) ferme son tiroir et libère le piège de focus ainsi que le verrouillage du défilement lors du passage en affichage bureau. Le [graphe de connaissances](../frontend/prism/components.md#knowledgegraph) libelle sa boîte de dialogue étendue à partir de son titre et renvoie le focus sur le bouton Agrandir. Les [onglets Lumen](../lumen/architecture.md#static-html-and-selective-react-activation) maintiennent les panneaux ayant le focus actifs pendant l'hydratation et diffèrent la réduction des panneaux lors des appuis du pointeur. |

## Nouveautés de la version 0.4.39 {#release-0-4-39}

| Tâche | Points à vérifier |
| --- | --- |
| Valider un [lot d'événements Titan](../titan/modules/events.mdx#transactions) | La validation attend désormais chaque accusé de réception et s'arrête en cas d'échec. Utilisez chaque lot une seule fois et réconciliez les effets précédents. |
| Garder le travail non enregistré ouvert | Les [avis de mise à jour Prism](../frontend/prism/components.md#update-notices) distinguent une nouvelle compilation d'un échec de chargement de ressource. [Console](../omnitron/console.md#publishing-console-updates) propose un rechargement tout en conservant les éditeurs. |
| Diagnostiquer un redémarrage | Utilisez la [génération de lancement](../omnitron/console.md#which-launch) lors de la lecture de l'état de disponibilité. L'historique des journaux peut couvrir plusieurs redémarrages. Un refus d'accès efface les instantanés concernés. |
| Améliorer le premier affichage | Les [mises en page Lumen](../lumen/this-site.md#client-asset-url) peuvent précharger une police avec empreinte et partager des URL CSS identiques. Prism positionne la page active dans la barre latérale avant l'activation. |
| Examiner une branche plus récente | [Épinglez les deux révisions source](../omnitron/releases.md#published-source) pour une seule mise à jour. Le checkout enregistré reste en place. |
| Vérifier les preuves d'infrastructure antérieures | Les [vérifications de montage](../omnitron/backend-handoff.md#historical-mounts) peuvent valider un reçu historique complet à l'aide de la même observation Docker. La livraison native alloue un budget à la fois pour la validation de l'archive et pour son extraction. |

## Nouveautés de la version 0.4.38 {#release-0-4-38}

| Tâche | Changement |
| --- | --- |
| Installer des paquets | Les postes de travail et la CI peuvent [télécharger les paquets sans connexion](../getting-started/package-registry.md). La publication nécessite toujours l'éditeur géré. |
| Confirmer la livraison locale d'événements | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) permet au producteur d'attendre les écouteurs immédiats avant de marquer un élément de la boîte d'envoi comme livré. Les consommateurs doivent toujours gérer les doublons. |
| Mettre à jour une passerelle | Une [modification de passerelle](../omnitron/releases.md#prepare-gateway) examinée peut préparer un module Lua OpenResty existant sur des hôtes compatibles. L'examen couvre les workers en cours d'exécution, les deux arborescences et la version de retour. |
| Évaluer un lancement échoué | Le chemin de déploiement conservé vérifie les résultats de sondes HTTP récents. Constater plusieurs fois le même échec mis en cache ne peut pas autoriser un retour en arrière. |
| Récupérer une publication | Si seule la release GitHub est manquante, [vérifiez l'espace de travail de publication d'origine](./contributing.md#browser-approval-for-a-package-batch) avant de la réparer. |

## Changements récents par tâche {#recent-changes}

- **0.4.37** a fait de la préservation de l'infrastructure le comportement par défaut pour les mises à jour de piles Xec.
  Les passerelles directes existantes peuvent préparer de nouvelles ressources statiques avant de
  basculer. Consultez d'abord l'[admission des versions](../omnitron/releases.md).
- **0.4.35–0.4.36** a ajouté une transition examinée du SDK du registre et la préparation
  d'un instantané de retour en arrière pendant que les applications continuent de tourner.
- **0.4.32** a ajouté la copie de source accessible au clavier dans Lumen. Netron
  React a ajouté la suppression de requêtes et l'effacement du cache pour les vues montées.

## Nouveautés de la version 0.4.17 {#release-0-4-17}

| Domaine | Ce qui change pour vous |
| --- | --- |
| Récupération d'accès | Un propriétaire d'installation peut enregistrer une clé d'accès (passkey) et conserver des codes à usage unique hors ligne. Une application appairée peut ensuite remplacer le mot de passe du propriétaire et révoquer les sessions précédentes. [Récupération du propriétaire](../omnitron/auth-rbac.md#installation-owner-recovery) |
| SDK de projet | Une version peut exiger des archives SDK versionnées avec l'application. Après le développement local, restaurez cette distribution avec `omnitron sdk vendored` et vérifiez les fichiers installés avec `omnitron sdk status`. [Sélection du SDK](../omnitron/releases.md) |
| Stockage objet | Les copies S3 préservent les clés contenant de l'Unicode, des espaces et des séquences d'échappement pourcentage littérales. [Opérations de stockage](../titan/modules/storage.md#operations) |

## Nouveautés de la version 0.4.16 {#release-0-4-16}

| Domaine | Ce qui change pour vous |
| --- | --- |
| Déploiements distants | Lorsqu'une connexion est coupée, le contrôleur peut utiliser le résultat de démarrage du nœud récepteur et les fichiers vérifiés pour réessayer. Un démarrage partiel signale les applications déjà en ligne. [Reprise sur déploiement](../omnitron/releases.md) |
| Documentation | Lumen préserve les en-têtes de tableaux et l'alignement des colonnes entre HTML, Markdown et PDF. Les commentaires de code restent lisibles dans les deux thèmes. Le fil d'Ariane suit le thème actif dès la première page rendue. [Lumen](../lumen/architecture.md) |
| Applications React | Prism conserve l'état des composants enfants lorsqu'une liste de fournisseurs est reconstruite. Netron isole les sessions mémoire par défaut par client et respecte le stockage navigateur explicite dans son client React et son fournisseur d'authentification. [Netron pour React](../frontend/netron/multi-backend.md) |
| Notifications | La fermeture de Rotif pendant le démarrage libère les éditeurs en attente. Les abonnements multi-processus préservent les motifs de canaux complets. [Notifications Titan](../titan/modules/notifications.mdx) |

## Nouveautés de la version 0.4.15 {#release-0-4-15}

| Si vous souhaitez… | Commencez ici |
| --- | --- |
| Travailler avec plusieurs agents dans un même projet | Créez un salon, choisissez un responsable et connectez des adaptateurs locaux. Les membres peuvent partager des notes et prendre des tâches en charge. [Agent Studio](../omnitron/studio.md#team-room) |
| Automatiser une opération | Dessinez un flux, prévisualisez un exemple d'événement et examinez sa prochaine révision avant l'activation. Un autre contrôleur enrôlé peut recevoir un brouillon inactif pour son propre examen. [Flux d'événements](../omnitron/flows.md) |
| Savoir pourquoi un nœud a déclenché une alerte de stockage | Inspectez les observations RAID et NVMe du nœud Linux émetteur dans Console. [Santé du stockage hôte](../omnitron/diagnostics.md#host-storage-health) |
| Construire un site de documentation | Lumen rend la main entre les pages lors du rendu parallèle et peut servir une génération publiée sans charger son moteur de rendu. [Rendu d'un grand corpus](../lumen/architecture.md#rendering-a-large-corpus) |

Cette version couvre également les mises à jour du contrôleur, la rétention des versions, Netron React et Prism. Pour la liste complète et les versions antérieures, consultez le [journal des modifications du dépôt](https://github.com/omnitron-dev/omni/blob/v0.4.42/CHANGELOG.md).

## Faire correspondre une installation à sa source {#versioning-policy}

1. Vérifiez le paquet installé avec `npm ls @omnitron-dev/titan`, ou remplacez-le par le paquet utilisé par votre application.
2. Ouvrez le tag Git correspondant. Ses manifestes déclarent les runtimes pris en charge ainsi que les plages de dépendances paires (peer dependencies).
3. Pour les changements décrits comme **main**, vérifiez le commit mentionné avant d'en dépendre. **Proposition de conception** (**Design proposal**) identifie une spécification dont l'implémentation reste à réaliser.

### Alignement des versions des paquets {#per-package-versioning}

Le workflow de publication Xec promeut les notes rédigées sous **Unreleased** dans la section versionnée lors de la préparation d'une version. Le dépôt utilise une version de publication unique pour l'ensemble publié. Les projets indépendants tels que Xec et Kysera disposent de leur propre historique de versions. [Processus de publication](./contributing.md#release-process)

### Compatibilité pré-1.0 {#pre-10-exception}

Une version mineure pré-1.0 peut modifier les contrats publics. Vérifiez votre client et votre serveur ensemble lors de la mise à niveau de services déployés indépendamment.

## Planifier une mise à niveau {#upgrade-guides}

Lisez les entrées intermédiaires du journal des modifications, figez votre graphe de dépendances et testez les chemins utilisés par votre projet. Une mise à jour du runtime nécessite également un build applicatif compatible et une procédure de récupération éprouvée. [Compatibilité](../reference/compatibility.md) · [Mises à jour du runtime](../omnitron/cli.md#local-runtime-updates)

### Identifier les changements incompatibles {#breaking-change-communication}

Comparez les deux journaux de modifications tagués, les déclarations publiques et les notes de migration pour les chemins utilisés par votre application. Les [guides de migration](../titan/migrations/index.md) décrivent des transitions spécifiques et signalent les conceptions proposées.

### Vérifier le support {#support-windows}

Pour les prérequis de runtime, consultez [Compatibilité](../reference/compatibility.md). La [politique de sécurité](./security.md#supported-versions) indique les branches de versions prises en charge pour le signalement des vulnérabilités.

## Suivre les publications {#subscribe-to-releases}

### Dates de publication {#release-cadence}

Utilisez le tag Git pour dater une publication. Le [registre de paquets](../getting-started/package-registry.md) enregistre l'horodatage d'importation des archives migrées. Vérifiez la version exacte et l'intégrité du paquet lorsque vous comparez des publications.

GitHub met à disposition l'[archive des versions](https://github.com/omnitron-dev/omni/releases) et le [flux Atom](https://github.com/omnitron-dev/omni/releases.atom). Pour vérifier un paquet indépendamment, exécutez `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Références associées {#see-also}

Trouvez un paquet selon son rôle dans l'[index des paquets](../reference/packages.md), ou inspectez un symbole public dans l'[index des API](../reference/api-index.mdx).
