---
sidebar_position: 3
id: "fr/community/changelog"
slug: "/fr/docs/community/changelog"
title: "Notes de version"
description: "Nouveautés d'Omnitron, emplacement des sources correspondantes et planification d'une mise à niveau."
locale: "fr"
canonicalId: "community/changelog"
canonicalSha256: "43248f587d4349f1"
---

# Notes de version {#release-notes}

L'[index des API](../reference/api-index.mdx) couvre les 35 paquets d'[Omnitron 0.4.43](https://github.com/omnitron-dev/omni/tree/v0.4.43).
Cette page met en évidence les changements qui concernent la configuration, le code applicatif et l'exploitation.
Pour chaque version, consultez le [journal des modifications complet](https://github.com/omnitron-dev/omni/blob/v0.4.43/CHANGELOG.md).

## Nouveautés de la version 0.4.43 {#where-to-find-release-notes}

| Domaine | Éléments à vérifier |
| --- | --- |
| Renforcement des contrôles de santé JSON-RPC Docker et des identifiants de sonde | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) ajoute les options `boundedProbe`, `requireResult`, `probeNetrcFile` et `probeNetrcAuth` (`'basic' \| 'digest'`), associées à [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest). [`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) signale `startedAt` et `healthCheck` (`{ completedAt, exitCode }`) filtrés sur l'incarnation actuelle du conteneur. |
| Encadrement des portails de version, parallélisation de la rétention SDK et traçage des références de registre | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) définit des délais limites par portail (`1..1440` min, `120` min par défaut) épinglés à Git et revérifiés avant chaque portail. La rétention SDK copie et calcule les empreintes en parallèle avec un affichage de progression toutes les 2 secondes, [`sdk status --stack`](../omnitron/cli.md#development-sdk) vérifie les chaînes de mises à jour `local-sync` acceptées (`registrySdk`), et les [bascules de backend](../omnitron/backend-handoff.md#replace-the-backend) vérifient à la fois les artefacts candidats et de retour arrière ainsi que les points de contrôle `prepareBinding` du gardien. |
| Composition des outils MCP Lumen et annulation des colorations ou analyses obsolètes | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) attache les outils et ressources de Lumen à un `McpServer` détenu par l'application avec des limites de 128 éléments par outil et un retour arrière atomique en cas de conflit. [`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) accepte `{ signal }`, `CodeBlock` abandonne les colorations remplacées et réduit les fins non stylées, `DocumentCode` se rafraîchit de manière incrémentielle, et [`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) interrompt les analyses SQL annulées aux limites de page. |
| Renforcement des garanties de cache, de santé, de base de données, de planificateur et d'événements dans Titan | [`HealthService`](../titan/modules/health.mdx#ttl-caching) fusionne les vérifications concurrentes en cache par génération et confine les sondes de pilotes DB/Redis abandonnées. [`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) cloisonne les transactions imbriquées ou externes et limite les nouvelles tentatives de finalisation PostgreSQL aux codes directs `40001`/`40P01`. [`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) ajoute `context.preventRetry()`, `observerTimeout` et `maxPendingObservers`. [`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) ajoute `getL2TagStats()`, les écritures de débordement uniquement en L1 à partir de 50 000 paires de balises, `IL2CacheAdapter.expiresAt`, la réécriture sérialisée avec échéances absolues et le cloisonnement des décorateurs. [`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) capture les écouteurs acquittés après les intercepteurs `before` et vérifie la correspondance des versions de `@omnitron-dev/eventemitter`. |
| Isolation des lectures sensibles côté navigateur et durcissement des transports Netron | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery) (ainsi que `useNetronSensitiveQuery` dans `@omnitron-dev/prism/netron`) efface de façon synchrone les données privées lors de `pagehide`, du masquage de l'onglet ou de la perte de focus optionnelle de la fenêtre, tout en restant exclu de la déshydratation SSR. Le [`RetryManager`](../frontend/netron/errors.md#retry-classification) par défaut exige désormais `idempotent: true` pour le code HTTP `429`, la nouvelle tentative d'authentification HTTP exige `preRpc401` ou `idempotent: true`, [`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) imposent les planchers `Retry-After`, et [`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) ne chargent paresseusement que le transport configuré. |
| Allègement des bundles de routes Prism et amélioration de l'accessibilité | Prism ajoute neuf sous-chemins ciblés, notamment le mode LTR fixe [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider), les sous-chemins neutres côté serveur [`/update-monitor`](../frontend/prism/components.md#update-notices) et [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components), [`/components/markdown-view`](../frontend/prism/components.md#contentrenderer), [`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer), [`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer) et [`/components/emoji`](../frontend/prism/components.md#content) ; il ajoute [`ComparisonScale`](../frontend/prism/components.md#table) et [`iconFocusRingProps`](../frontend/prism/theme.md#mixins) ; et il charge paresseusement MapLibre, PMTiles et les champs `DateRangePicker` à la demande. |

## Nouveautés de la version 0.4.42 {#release-0-4-42}

- Lumen applique les styles rendus côté serveur avant que les composants partagés n'initialisent leurs caches. Les exemples interactifs continuent de se charger à la demande.
- Netron React et Prism peuvent partager des lectures concurrentes au sein d'une portée d'accès explicite. Titan rapporte les compteurs d'admission et observe les fenêtres de nouvelle tentative.
- Les administrateurs peuvent réinitialiser séparément les métriques et les journaux d'exploitation depuis la CLI ou Console. [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- Passez en revue une modification locale de passerelle après un démarrage à froid sans lancer les applications. [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## Nouveautés de la version 0.4.41 {#release-0-4-41}

| Tâche | Éléments à vérifier |
| --- | --- |
| Répéter une migration PostgreSQL additive avec un propriétaire de données indépendant | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) et `OmnitronProject` (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`) vérifient la version en place, la version candidate et les versions de retour compatibles auprès d'un propriétaire de données PostgreSQL dédié (`OmnitronPreservedDataOwner`) avec cloisonnement des écritures, vérifications des partitions mensuelles et reçus de reprise durables. [`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) prépare un retour de gestionnaire sur le même SDK et `reviewRegistryCliRelease` vérifie les programmes de migration historiques du registre. |
| Exécuter des tâches PostgreSQL en ligne entre des migrations validées | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) ajoute les callbacks `afterMigration` et `afterMigrationPrefix` partageant un même verrou consultatif de session, un `MigrationSqlClient` emprunté, un `db` Kysely emprunté et `advisoryLockKey` ; `HardenedMigrationRunner.upTo(target)` applique un préfixe inclusif. |
| Collaborer sur des documents en direct et des workflows de revue structurés | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) étend `LumenService` à 38 méthodes RPC réparties sur 14 migrations (`lumen_001`–`lumen_014`) : éditions de plage avec curseurs reprenables, historique et restauration des révisions, discussions ancrées et mentions, suggestions, itinéraires/étapes/quorums/rappels/escalades/rééquilibrages conditionnels de revue, flux d'aperçu et d'analytique de revue, accusés de lecture de la boîte de réception personnelle et synchronisation de sélection multi-instance via Redis (`createRedisLiveEditBus`). Les [espaces de travail de recherche Prism](../frontend/prism/research.md) ajoutent `CollaborativeResearchEditor`, `ResearchArticle`, `ResearchComparison`, `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox`, des équations et tableaux TipTap visuels ainsi que `useKnowledgeNavigation`. |
| Mapper des sélections DOM vers la source Markdown et suivre les variantes de preuves mathématiques | `@omnitron-dev/lumen-ast` ajoute `projectTextRange` pour une projection exacte source-texte en UTF-16 ([Rédaction](../lumen/authoring.md#programmatic-ast-and-ui)), et `@omnitron-dev/lumen` ajoute les publications mathématiques `CorpusGraph` et le recalcul de prise en charge multi-preuves ([Vue d'ensemble de Lumen](../lumen/overview.md#mathematical-publications)). |
| Effacer le cache obsolète lors de la révocation d'accès | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) efface les entrées de requêtes classiques et infinies ainsi que `keepPreviousData` sur les réponses finales 401/403 et annule les lectures en cours lors de `setError` ; `@omnitron-dev/netron-browser/middleware` (et `@omnitron-dev/prism/netron`) exportent `errorStatus` aux côtés de `isAuthError`. |
| Trier les alertes, flux, conteneurs, traces et tableaux de bord dans [Console](../omnitron/console.md) | Boîte de réception unifiée des notifications d'alertes et de flux (`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, `daemon.inbox_changed`, Prism `NotificationCenter` et `ReviewDialog`), gardes de révision optimistes sur les règles d'alerte (`expectedRevision`), liaison `expectedContainerId` pour les actions sur conteneur, navigation des journaux vers les traces, recherche de projets et de pipelines, expiration des états de disponibilité obsolètes et édition au clavier des tableaux de bord. |

## Nouveautés de la version 0.4.40 {#release-0-4-40}

| Tâche | Éléments à vérifier |
| --- | --- |
| Passer en revue les sauvegardes et la portée d'espace de travail dans [Console](../omnitron/console.md#backups) | La barre latérale et la palette de commandes regroupent les tâches de contrôleur et de projet en cinq sections. La nouvelle page **Sauvegardes** (`/backups`) affiche la couverture, les enregistrements d'archives interrogeables et les reçus d'opérations. La modification de la destination SSH d'un nœud efface les identifiants précédents et impose une sélection explicite. |
| Recharger un module Lua de passerelle locale | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) examine une modification `lua/*.lua` entre deux commits Git par rapport aux fichiers montés en direct et vérifie les workers OpenResty de remplacement tout en préservant le conteneur. |
| Récupérer un téléversement direct de passerelle refusé | Le destinataire écrit les archives entrantes sous le compte de service inscrit (`0600`) et valide l'identité du fichier avant publication. La [préparation de passerelle](../omnitron/releases.md#prepare-gateway) prend en charge une unique nouvelle tentative statique examinée après refus. |
| Reprendre une bascule de backend interrompue | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) inspecte en lecture seule une activation interrompue. Les installations utilisateur macOS gérées vérifient la supervision déchargée et prennent en charge [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) une fois qu'une source restaurée s'est arrêtée. |
| Borner l'arrêt gracieux dans [Titan](../titan/application/shutdown.md#appstop-options) | L'appel direct `app.stop({ timeout })` partage une même échéance monotone entre le drainage, les hooks, les tâches d'arrêt, la libération des ressources, l'arrêt de Netron et les gestionnaires de nettoyage. |
| Garder un focus et un défilement prévisibles dans l'interface | [`MobileSidenav` de Prism](../frontend/prism/layouts.md#behaviour) ferme son tiroir et libère le piège de focus et le verrouillage de défilement lorsque le mode bureau prend le relais. Le [graphe de connaissances](../frontend/prism/components.md#knowledgegraph) libelle sa boîte de dialogue étendue à partir de son titre et rend le focus au bouton d'expansion. Les [onglets Lumen](../lumen/architecture.md#static-html-and-selective-react-activation) maintiennent les panneaux focalisés actifs pendant l'hydratation et diffèrent la fermeture des panneaux lors des appuis du pointeur. |

## Nouveautés de la version 0.4.39 {#release-0-4-39}

| Tâche | Points à vérifier |
| --- | --- |
| Valider un [lot d'événements Titan](../titan/modules/events.mdx#transactions) | La validation attend désormais chaque accusé de réception et s'arrête en cas d'échec. N'utilisez chaque lot qu'une seule fois et réconciliez les effets précédents. |
| Conserver les modifications non enregistrées ouvertes | Les [avis de mise à jour Prism](../frontend/prism/components.md#update-notices) distinguent un nouveau build d'un échec de chargement de ressource. [Console](../omnitron/console.md#publishing-console-updates) propose un rechargement tout en conservant les éditeurs ouverts. |
| Diagnostiquer un redémarrage | Utilisez la [génération de lancement](../omnitron/console.md#which-launch) lors de la lecture de l'état de disponibilité. L'historique des journaux peut s'étendre sur plusieurs redémarrages. Un refus d'accès efface les instantanés concernés. |
| Améliorer le premier affichage | Les [mises en page Lumen](../lumen/this-site.md#client-asset-url) peuvent précharger une police avec empreinte et partager des URL CSS identiques. Prism positionne la page active dans la barre latérale avant l'activation. |
| Examiner une branche plus récente | [Épinglez les deux révisions sources](../omnitron/releases.md#published-source) pour une seule mise à jour. Le répertoire de travail enregistré reste en place. |
| Vérifier les preuves d'infrastructure antérieures | Les [vérifications de montage](../omnitron/backend-handoff.md#historical-mounts) peuvent valider un reçu historique complet à l'aide de la même observation Docker. La livraison native répartit le budget entre la validation et l'extraction de l'archive. |

## Nouveautés de la version 0.4.38 {#release-0-4-38}

| Tâche | Changement |
| --- | --- |
| Installer des paquets | Les postes de travail et l'intégration continue peuvent [télécharger des paquets sans connexion](../getting-started/package-registry.md). La publication nécessite toujours le service de publication géré. |
| Confirmer la livraison locale d'événements | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) permet au producteur d'attendre les écouteurs immédiats avant de marquer un élément de la boîte d'envoi comme livré. Les consommateurs doivent toujours gérer les doublons. |
| Mettre à jour une passerelle | Un [changement de passerelle](../omnitron/releases.md#prepare-gateway) examiné peut préparer un module Lua OpenResty existant sur des hôtes compatibles. La revue couvre les workers actifs, les deux arborescences et la version de retour. |
| Évaluer un lancement échoué | Le chemin de déploiement conservé vérifie de nouveaux résultats de sondes HTTP. Observer plusieurs fois le même échec mis en cache ne peut pas autoriser un retour arrière. |
| Récupérer une publication | Si seule la release GitHub est manquante, [vérifiez l'espace de travail de release d'origine](./contributing.md#browser-approval-for-a-package-batch) avant de la réparer. |

## Changements récents par tâche {#recent-changes}

- **0.4.37** a fait de la préservation de l'infrastructure le comportement par défaut pour les mises à jour de piles Xec. Les passerelles directes existantes peuvent préparer de nouvelles ressources statiques avant le basculement. Vérifiez d'abord l'[admission de release](../omnitron/releases.md).
- **0.4.35–0.4.36** ont ajouté une transition examinée du SDK de registre et la préparation d'un instantané de retour arrière pendant que les applications continuent de fonctionner.
- **0.4.32** a ajouté la copie de code source accessible au clavier dans Lumen. Netron React a ajouté la suppression de requêtes et le vidage du cache pour les vues montées.

## Nouveautés de la version 0.4.17 {#release-0-4-17}

| Domaine | Ce qui change pour vous |
| --- | --- |
| Récupération d'accès | Le propriétaire d'une installation peut enregistrer une clé d'accès et conserver des codes à usage unique hors ligne. Une application appairée peut ensuite remplacer le mot de passe du propriétaire et révoquer les sessions précédentes. [Récupération du propriétaire](../omnitron/auth-rbac.md#installation-owner-recovery) |
| SDK du projet | Une release peut exiger des archives SDK validées avec l'application. Après un développement local, restaurez cette distribution avec `omnitron sdk vendored` et vérifiez les fichiers installés avec `omnitron sdk status`. [Sélection du SDK](../omnitron/releases.md) |
| Stockage objet | Les copies S3 préservent les clés contenant des caractères Unicode, des espaces et des séquences d'échappement littérales avec pourcentage. [Opérations de stockage](../titan/modules/storage.md#operations) |

## Nouveautés de la version 0.4.16 {#release-0-4-16}

| Domaine | Ce qui change pour vous |
| --- | --- |
| Déploiements à distance | Lorsqu'une connexion est interrompue, le contrôleur peut utiliser le résultat de démarrage du nœud récepteur et les fichiers vérifiés pour réessayer. Un démarrage partiel signale les applications déjà en ligne. [Récupération de déploiement](../omnitron/releases.md) |
| Documentation | Lumen préserve les en-têtes de tableaux et l'alignement des colonnes en HTML, Markdown et PDF. Les commentaires de code restent lisibles dans les deux thèmes. Le fil d'Ariane suit le thème actif dès la première page rendue. [Lumen](../lumen/architecture.md) |
| Applications React | Prism conserve l'état des enfants lorsqu'une liste de fournisseurs est reconstruite. Netron isole les sessions mémoire par défaut par client et respecte le stockage navigateur explicite dans son client React et son fournisseur d'authentification. [Netron pour React](../frontend/netron/multi-backend.md) |
| Notifications | La fermeture de Rotif pendant le démarrage libère les éditeurs en attente. Les abonnements multi-processus préservent les motifs de canaux complets. [Notifications Titan](../titan/modules/notifications.mdx) |

## Nouveautés de la version 0.4.15 {#release-0-4-15}

| Si vous souhaitez… | Commencez ici |
| --- | --- |
| Travailler avec plusieurs agents sur un même projet | Créez une salle, choisissez un responsable et connectez des adaptateurs locaux. Les membres peuvent partager des notes et prendre en charge des tâches. [Agent Studio](../omnitron/studio.md#team-room) |
| Automatiser une opération | Dessinez un flux, prévisualisez un exemple d'événement et examinez sa prochaine révision avant activation. Un autre contrôleur enregistré peut recevoir un brouillon inactif pour sa propre revue. [Flux d'événements](../omnitron/flows.md) |
| Savoir pourquoi un nœud a déclenché une alerte de stockage | Inspectez les observations RAID et NVMe du nœud Linux émetteur dans Console. [État de santé du stockage hôte](../omnitron/diagnostics.md#host-storage-health) |
| Construire un site de documentation | Lumen cède la main entre les pages pendant le rendu parallèle et peut servir une génération publiée sans charger son moteur de rendu. [Rendu d'un grand corpus](../lumen/architecture.md#rendering-a-large-corpus) |

La release couvre également les mises à jour du contrôleur, la rétention des releases, Netron React et Prism. Pour la liste complète et les versions antérieures, consultez le [journal des modifications du dépôt](https://github.com/omnitron-dev/omni/blob/v0.4.43/CHANGELOG.md).

## Associer une installation à sa source {#versioning-policy}

1. Vérifiez le paquet installé avec `npm ls @omnitron-dev/titan`, ou remplacez-le par le paquet utilisé par votre application.
2. Ouvrez l'étiquette Git correspondante. Ses manifestes déclarent les environnements d'exécution pris en charge et les plages de dépendances paires.
3. Pour les changements décrits comme **main**, vérifiez le commit nommé avant d'en dépendre. **Design proposal** (proposition de conception) identifie une spécification dont l'implémentation reste à faire.

### Correspondance des versions de paquets {#per-package-versioning}

Le workflow de release Xec promeut les notes rédigées dans **Unreleased** vers la section versionnée lors de la préparation d'une release. Le dépôt utilise une version de release unique pour l'ensemble publié. Les projets indépendants tels que Xec et Kysera disposent de leurs propres historiques de releases. [Processus de release](./contributing.md#release-process)

### Compatibilité pré-1.0 {#pre-10-exception}

Une version mineure pré-1.0 peut modifier les contrats publics. Vérifiez ensemble votre client et votre serveur lors de la mise à niveau de services déployés indépendamment.

## Planifier une mise à niveau {#upgrade-guides}

Lisez les entrées intermédiaires du journal des modifications, épinglez votre graphe de dépendances et testez les chemins utilisés par votre projet. Une mise à jour de l'environnement d'exécution nécessite également un build d'application compatible et un chemin de récupération testé. [Compatibilité](../reference/compatibility.md) · [Mises à jour locales du runtime](../omnitron/cli.md#local-runtime-updates)

### Identifier les changements incompatibles {#breaking-change-communication}

Comparez les deux journaux des modifications étiquetés, les déclarations publiques et les notes de migration pour les chemins utilisés par votre application. Les [guides de migration](../titan/migrations/index.md) décrivent des transitions spécifiques et identifient les conceptions proposées.

### Vérifier le support {#support-windows}

Pour connaître les prérequis d'exécution, consultez [Compatibilité](../reference/compatibility.md). La [politique de sécurité](./security.md#supported-versions) identifie les branches de release prises en charge pour les signalements de vulnérabilités.

## Suivre les releases {#subscribe-to-releases}

### Dates de publication {#release-cadence}

Utilisez l'étiquette Git pour dater une release. Le [registre de paquets](../getting-started/package-registry.md) enregistre la date d'importation des archives migrées. Vérifiez la version exacte et l'intégrité du paquet lors de la comparaison de releases.

GitHub fournit l'[archive des releases](https://github.com/omnitron-dev/omni/releases) et le [flux Atom](https://github.com/omnitron-dev/omni/releases.atom). Pour vérifier un paquet indépendamment, exécutez `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Références connexes {#see-also}

Trouvez un paquet selon son rôle dans l'[index des paquets](../reference/packages.md), ou inspectez un symbole public dans l'[index de l'API](../reference/api-index.mdx).
