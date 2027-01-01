---
sidebar_position: 3
id: "fr/community/changelog"
slug: "/fr/docs/community/changelog"
title: "Notes de version"
description: "Ce qui a été livré dans Omnitron, où trouver le code source correspondant et comment planifier une mise à niveau."
locale: "fr"
canonicalId: "community/changelog"
canonicalSha256: "86d8b82d626d596d"
---

# Notes de version {#release-notes}

L'[index des API](../reference/api-index.mdx) couvre les 35 paquets d'[Omnitron 0.4.45](https://github.com/omnitron-dev/omni/tree/v0.4.45).
Cette page met en avant les changements qui concernent l'installation, le code applicatif et l'exploitation.
Pour chaque version, consultez le [journal complet des modifications](https://github.com/omnitron-dev/omni/blob/v0.4.45/CHANGELOG.md).

## Nouveautés de la version 0.4.45 {#where-to-find-release-notes}

| Domaine | Ce qu'il faut vérifier |
| --- | --- |
| Durcissement de l'admission du stockage local, des sondes natives et de la récupération Docker | [`omnitron storage roots`](../omnitron/cli.md#omnitron-doctor) et [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) / [`/runtime-space`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) régulent la croissance concurrente du disque et de MinIO via des réservations persistantes côté contrôleur ; [`omnitron doctor --volumes-only` / `--compare-volumes`](../omnitron/cli.md#omnitron-doctor) inspectent les volumes montés à la demande ; les sondes Docker natives (`probe-unverified`) ainsi que **Check space** / **Not ready** dans la Console vérifient les contrôles de santé des nouveaux conteneurs ; la récupération locale sur code de sortie 255 de Docker et [`stack revalidate --checkout-restart`](../omnitron/cli.md#stack-management) rétablissent les passerelles de checkout. |
| Politique de capacité de cluster, blocages de placement Fleet et améliorations des workflows de la Console | [`IStackConfig.capacity`](../omnitron/configuration.md#istackconfig) et [`omnitron topology capacity`](../omnitron/topology.md#cli-parity) calculent les budgets de réplicas et mettent en pause les mises à jour progressives avant de franchir la capacité de réserve. [`omnitron fleet list \| drain \| resume \| release-offline`](../omnitron/cluster.md#operations) gèrent les blocages de placement sur point de terminaison exact (`OmnitronFleet` : 9 méthodes). La [Console](../omnitron/console.md) ajoute des groupes repliables **By project** dans le tableau de bord, des liens `?tab=` ajoutables aux favoris dans Settings et Backups, un lecteur partagé d'historique des métriques, **Replica capacity**, **Remove registration**, une action ciblée **Releases → Prune** avec condensats de révision, ainsi que l'isolation des brouillons Studio par conversation. |
| Unification des déploiements autonomes, des mises à niveau Linux directes et de la réattestation SDK | [`xec update deploy`](../community/contributing.md#managed-controller-updates) et `xec update host-auto` coordonnent les remplacements directs à froid A→C de systèmes Linux (y compris systemd 249 et la récupération `observe-prepare`/`observe` via `service system-preview` et `fleet rollout system-preview`). [`omnitron sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) et `sdk status --explain` confirment les lancements préservés et les modifications de `staticCheckoutFiles` sur des reçus à UUID APFS. [`omnitron infra migrate --release --ledger`](../omnitron/migrations.md#preview-and-diagnosis) valide les migrations de versions locales préparées, et `--add-application` / `--return-expansion` permettent des extensions réversibles à une seule application. |
| Renforcement du basculement Titan, des échéances, des flux, des métriques, du stockage et du PM | [`MultiBackendClient`](../titan/netron/multi-backend.md#failover) n'effectue désormais qu'une seule tentative par défaut et exige `hints.idempotent: true` par appel pour le basculement ; il ajoute `setBackendDraining`, `hints.signal` et `getBackendCallFailure`. Les transports HTTP appliquent des échéances `min(requestTimeout, hints.timeout)` avec `AbortSignal`, [`@omnitron-dev/titan-auth/preset/service-token`](../titan/modules/auth.mdx#server-to-server-http-reads) ajoute des jetons de lecture ES256 limités par méthode, [`PreparedWork`](../titan/application/shutdown.md) conditionne `activation: 'after-ready'`, et [`checkResponseCompatibility`](../titan/validation/contracts.md) vérifie l'ordre de déploiement. [`titan-metrics`](../titan/modules/metrics.mdx) ajoute `maxSeries` borné (`getSeriesStatus()`), `METRICS_POSTGRES_SCHEMA_V2`, des budgets de libellés pré-tampon et des droits durcis pour `MetricsRpcService` ; [`titan-storage`](../titan/modules/storage.md) corrige la propagation d'erreur de `S3Adapter.exists()` et ajoute `AbortSignal` ainsi que `getReadMetrics()` ; [`titan-pm`](../titan/modules/pm.mdx) implémente `heartbeat.maxMissed` et le transfert en cas de lancement non confirmé ; [`titan-notifications`](../titan/modules/notifications.mdx) ajoute `NotificationWorkerService.onDestroy()` ; [`titan-discovery`](../titan/modules/discovery.mdx) ferme le Redis autonome géré par le module lors de la destruction. |
| Confirmation des abonnements Netron, révisions de lecture et durcissement de Prism/Lumen | [`netron-react`](../frontend/netron/react.md) ajoute `QueryRead` (`lastReadRevision`, `isReadConfirmed`), des observateurs `useQuery` passifs désactivés sans `queryFn`, ainsi que le WebSocket natif confirmé `useSubscription` (`status`, `generation`, `gap`, `onGap`, `backend`). [`netron-browser`](../frontend/netron/transports.md) ajoute la mise en drainage de backends nommés, `HttpRefusalError`, le cadrage positionnel `WebSocketPeer` et une élection de leader multi-onglets durcie (transfert sur `pagehide`/`freeze`, battements de cœur, `fallback: 'single-tab'`). [`prism`](../frontend/prism/index.md) restreint les nouvelles tentatives HTTP par défaut aux méthodes sûres (`GET`/`HEAD`/`OPTIONS`) et rejette les réponses JSON illisibles, réexporte `EmptyConfig`/`DashboardBlockLabels` depuis `/blocks`, ajoute `/components/field/upload`, `/components/image` (`ImageAction`), `PrismProvider.muiLocale`, `createPrismThemeWithLocale`, `Table.rowGroup`, `Tabs.compactBelow` réactif, `ConfirmDialog.mobileSheet`, `Markdown.math`, `placeMapLabels` et `SettingsDrawer.labels`. [`lumen-ui`](../lumen/this-site.md) valide les ancres de recherche et signale les traductions de chapitres manquantes (`resolveSearchSelection`). |

## Nouveautés de la version 0.4.44 {#release-0-4-44}

- **0.4.44** a introduit les réservations bornées par lots pour le stockage local (`storage-batch`, `runtime-space`), `omnitron storage roots`, `omnitron fleet list/drain/resume/release-offline`, `omnitron topology capacity`, `omnitron sdk reattest`, `xec update deploy` / `host-auto` / `local-cleanup --installed`, `activation: 'after-ready'` (`PreparedWork`), `checkResponseCompatibility`, `@omnitron-dev/titan-auth/preset/service-token`, les nouvelles tentatives HTTP Prism limitées aux méthodes sûres, les abonnements WebSocket natifs confirmés et les révisions `QueryRead`. **0.4.45** a achevé le chemin de déploiement direct Linux A→C, les migrations de versions locales préparées (`infra migrate --release --ledger`), les reçus SDK par UUID de volume APFS macOS, le regroupement **By project** et les diagnostics **Check space** / **Not ready** dans la Console, et a mis à niveau les versions épinglées de l'espace de travail vers pnpm `12.31.0`, Xec `^0.13.11` et Kysera `0.10.8`.

## Nouveautés de la version 0.4.43 {#release-0-4-43}

| Domaine | Ce qu'il faut vérifier |
| --- | --- |
| Durcissement des contrôles de santé JSON-RPC Docker et des identifiants de sonde | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) ajoute les options `boundedProbe`, `requireResult`, `probeNetrcFile` et `probeNetrcAuth` (`'basic' \| 'digest'`), associées à [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest). [`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) signale `startedAt` et `healthCheck` (`{ completedAt, exitCode }`) filtrés sur l'incarnation courante du conteneur. |
| Bornage des jalons de publication, parallélisation de la rétention SDK et traçage des références de registre | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) définit des délais limites par jalon (`1..1440` min, par défaut `120` min) liés à Git et revérifiés avant chaque jalon. La rétention SDK copie et calcule les empreintes en parallèle avec une progression toutes les 2 secondes, [`sdk status --stack`](../omnitron/cli.md#development-sdk) vérifie les chaînes de mises à jour `local-sync` acceptées (`registrySdk`), et les [transferts de backend](../omnitron/backend-handoff.md#replace-the-backend) vérifient à la fois les artefacts candidats et de retour arrière ainsi que les points de contrôle `prepareBinding` du guardian. |
| Composition des outils MCP Lumen et annulation des colorations syntaxiques ou analyses obsolètes | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) attache les outils et ressources de Lumen à un `McpServer` géré par l'application avec des limites de 128 éléments par outil et une annulation atomique en cas de conflit. [`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) accepte `{ signal }`, `CodeBlock` interrompt les colorations remplacées et replie les fins non stylées, `DocumentCode` se rafraîchit de manière incrémentielle, et [`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) interrompt les analyses SQL annulées aux limites de page. |
| Renforcement des garanties de cache, de santé, de base de données, de planificateur et d'événements Titan | [`HealthService`](../titan/modules/health.mdx#ttl-caching) fusionne les vérifications en cache concurrentes par génération et confine les sondes de pilotes DB/Redis abandonnées. [`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) isole les transactions imbriquées ou externes et restreint les nouvelles tentatives de finalisation PostgreSQL aux codes directs `40001`/`40P01`. [`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) ajoute `context.preventRetry()`, `observerTimeout` et `maxPendingObservers`. [`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) ajoute `getL2TagStats()`, les écritures de débordement en L1 uniquement à partir de 50 000 paires de balises, `IL2CacheAdapter.expiresAt`, la réécriture sérialisée avec échéances absolues et le cloisonnement des décorateurs. [`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) capture un instantané des écouteurs acquittés après les intercepteurs `before` et vérifie la correspondance des versions d'`@omnitron-dev/eventemitter`. |
| Isolation des lectures sensibles côté navigateur et durcissement des transports Netron | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery) (et `useNetronSensitiveQuery` dans `@omnitron-dev/prism/netron`) effacent de façon synchrone les données privées lors de `pagehide`, du masquage d'onglet ou du flou optionnel de fenêtre, et restent exclus de la déshydratation SSR. Le [`RetryManager`](../frontend/netron/errors.md#retry-classification) par défaut exige désormais `idempotent: true` pour le code HTTP `429`, la nouvelle tentative d'authentification HTTP exige `preRpc401` ou `idempotent: true`, [`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) imposent les planchers `Retry-After`, et [`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) ne chargent à la demande que le transport configuré. |
| Allègement des paquets de routes Prism et amélioration de l'accessibilité | Prism ajoute neuf sous-chemins ciblés dont [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider) à direction LTR fixe, [`/update-monitor`](../frontend/prism/components.md#update-notices) et [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components) neutres côté serveur, [`/components/markdown-view`](../frontend/prism/components.md#contentrenderer), [`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer), [`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer) et [`/components/emoji`](../frontend/prism/components.md#content) ; ajoute [`ComparisonScale`](../frontend/prism/components.md#table) et [`iconFocusRingProps`](../frontend/prism/theme.md#mixins) ; et charge à la demande MapLibre, PMTiles et les champs `DateRangePicker`. |

## Nouveautés de la version 0.4.42 {#release-0-4-42}

- Lumen applique les styles rendus côté serveur avant que les composants partagés n'initialisent leurs caches. Les exemples interactifs continuent de se charger à la demande.
- Netron React et Prism peuvent partager des lectures concurrentes dans un périmètre d'accès explicite. Titan rapporte des compteurs d'admission et observe les fenêtres de nouvelle tentative.
- Les administrateurs peuvent réinitialiser séparément les métriques et les journaux opérationnels dans la CLI ou la Console. [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- Vérifiez une modification de passerelle locale après un démarrage à froid sans lancer d'applications. [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## Nouveautés de la version 0.4.41 {#release-0-4-41}

| Tâche | Points à vérifier |
| --- | --- |
| Simuler une migration PostgreSQL additive avec un propriétaire de données indépendant | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) et `OmnitronProject` (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`) vérifient les versions en place, candidates et de retour compatibles par rapport à un propriétaire de données PostgreSQL dédié (`OmnitronPreservedDataOwner`) avec isolation d'écriture (*writer fencing*), vérifications de partitions mensuelles et reçus de reprise durables. [`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) prépare un retour de gestionnaire sur le même SDK et `reviewRegistryCliRelease` vérifie les programmes historiques de migration de registre. |
| Exécuter des opérations PostgreSQL en ligne entre des migrations validées | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) ajoute les rappels `afterMigration` et `afterMigrationPrefix` partageant un même verrou consultatif de session, un `MigrationSqlClient` emprunté, un `db` Kysely emprunté et `advisoryLockKey` ; `HardenedMigrationRunner.upTo(target)` applique un préfixe inclusif. |
| Collaborer sur des documents en direct et des workflows de révision structurés | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) étend `LumenService` à 38 méthodes RPC réparties sur 14 migrations (`lumen_001`–`lumen_014`) : modifications par plage avec curseurs reprenables, historique et restauration de révisions, discussions ancrées et mentions, suggestions, parcours, étapes, quorums, rappels, escalades et rééquilibrages de révision conditionnels, flux de vue d'ensemble et d'analytique de révision, accusés de lecture de boîte de réception personnelle et synchronisation de sélection Redis multi-instance (`createRedisLiveEditBus`). Les [espaces de recherche Prism](../frontend/prism/research.md) ajoutent `CollaborativeResearchEditor`, `ResearchArticle`, `ResearchComparison`, `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox`, les équations et tableaux visuels TipTap ainsi que `useKnowledgeNavigation`. |
| Associer les sélections DOM à la source Markdown et suivre les variantes de preuves mathématiques | `@omnitron-dev/lumen-ast` ajoute `projectTextRange` pour une projection exacte source-vers-texte en UTF-16 ([Rédaction](../lumen/authoring.md#programmatic-ast-and-ui)), et `@omnitron-dev/lumen` ajoute les publications mathématiques `CorpusGraph` ainsi que le recalcul de prise en charge multi-preuves ([Présentation de Lumen](../lumen/overview.md#mathematical-publications)). |
| Vider le cache obsolète lors de la révocation d'accès | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) efface les entrées de requêtes classiques et infinies ainsi que `keepPreviousData` sur les réponses 401/403 définitives et annule les lectures en attente lors d'un appel à `setError` ; `@omnitron-dev/netron-browser/middleware` (et `@omnitron-dev/prism/netron`) exportent `errorStatus` aux côtés de `isAuthError`. |
| Trier les alertes, flux, conteneurs, traces et tableaux de bord dans [Console](../omnitron/console.md) | Boîte de réception unifiée des notifications d'alertes et de flux (`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, `daemon.inbox_changed`, `NotificationCenter` et `ReviewDialog` de Prism), gardes de révision optimistes sur les règles d'alerte (`expectedRevision`), liaison `expectedContainerId` pour les actions sur les conteneurs, navigation des journaux vers les traces, recherche de projets et de pipelines, expiration de disponibilité obsolète et édition de tableaux de bord au clavier. |

## Nouveautés de la version 0.4.40 {#release-0-4-40}

| Tâche | Points à vérifier |
| --- | --- |
| Consulter les sauvegardes et le périmètre de l'espace de travail dans [Console](../omnitron/console.md#backups) | La barre latérale et la palette de commandes regroupent les tâches du contrôleur et des projets en cinq sections. La nouvelle page **Sauvegardes** (`/backups`) affiche la couverture, les enregistrements d'archives consultables et les reçus d'opérations. La modification de la destination SSH d'un nœud efface les identifiants précédents et impose une sélection explicite. |
| Recharger un module Lua d'une passerelle locale | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) examine une modification `lua/*.lua` entre deux commits Git par rapport aux fichiers montés en direct et vérifie les workers OpenResty de remplacement tout en préservant le conteneur. |
| Récupérer un téléversement direct de passerelle refusé | Le destinataire écrit les archives entrantes sous le compte de service enregistré (`0600`) et valide l'identité du fichier avant publication. La [préparation de passerelle](../omnitron/releases.md#prepare-gateway) prend en charge une nouvelle tentative unique examinée portant uniquement sur les fichiers statiques après un refus. |
| Reprendre un transfert de backend interrompu | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) inspecte une activation interrompue en lecture seule. Les installations utilisateur macOS gérées vérifient la supervision déchargée et prennent en charge [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) après l'arrêt d'une source restaurée. |
| Borner l'arrêt gracieux dans [Titan](../titan/application/shutdown.md#appstop-options) | Un appel direct à `app.stop({ timeout })` partage une échéance monotone unique entre le drainage, les hooks, les tâches d'arrêt, la libération des ressources, l'arrêt de Netron et les gestionnaires de nettoyage. |
| Maintenir un focus et un défilement prévisibles dans l'interface | [`MobileSidenav` de Prism](../frontend/prism/layouts.md#behaviour) ferme son tiroir et libère le piège de focus ainsi que le verrouillage du défilement lorsque l'affichage bureau prend le relais. Le [graphe de connaissances](../frontend/prism/components.md#knowledgegraph) étiquette sa boîte de dialogue étendue à partir de son titre et replace le focus sur le bouton d'extension. Les [onglets Lumen](../lumen/architecture.md#static-html-and-selective-react-activation) maintiennent les panneaux focalisés actifs pendant l'hydratation et diffèrent le repliement des panneaux lors des pressions du pointeur. |

## Nouveautés de la version 0.4.39 {#release-0-4-39}

| Tâche | Points à vérifier |
| --- | --- |
| Valider un [lot d'événements Titan](../titan/modules/events.mdx#transactions) | La validation attend désormais chaque accusé de réception et s'interrompt en cas d'échec. Utilisez chaque lot une seule fois et réconciliez les effets antérieurs. |
| Conserver le travail non enregistré ouvert | Les [avis de mise à jour Prism](../frontend/prism/components.md#update-notices) distinguent une nouvelle compilation d'un échec de chargement de ressource. [Console](../omnitron/console.md#publishing-console-updates) propose un rechargement tout en conservant les éditeurs. |
| Diagnostiquer un redémarrage | Utilisez la [génération de lancement](../omnitron/console.md#which-launch) lors de la lecture de l'état de disponibilité. L'historique des journaux peut s'étendre sur plusieurs redémarrages. Un refus d'accès efface les instantanés concernés. |
| Améliorer le premier affichage | Les [mises en page Lumen](../lumen/this-site.md#client-asset-url) peuvent précharger une police avec empreinte et partager des URL CSS identiques. Prism positionne la page active dans la barre latérale avant l'activation. |
| Examiner une branche plus récente | [Épinglez les deux révisions sources](../omnitron/releases.md#published-source) pour une même mise à jour. L'extraction enregistrée reste en place. |
| Vérifier les preuves d'infrastructure antérieures | Les [vérifications de montage](../omnitron/backend-handoff.md#historical-mounts) peuvent valider un reçu historique complet à l'aide de la même observation Docker. La livraison native alloue un budget temps à la fois pour la validation et l'extraction de l'archive. |

## Nouveautés de la version 0.4.38 {#release-0-4-38}

| Tâche | Changement |
| --- | --- |
| Installer des paquets | Les postes de travail et l'intégration continue peuvent [télécharger des paquets sans connexion](../getting-started/package-registry.md). La publication nécessite toujours le serveur de publication géré. |
| Confirmer la livraison locale d'événements | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) permet au producteur d'attendre les écouteurs immédiats avant de marquer un élément de la boîte d'envoi comme livré. Les consommateurs doivent toujours gérer les doublons. |
| Mettre à jour une passerelle | Une [modification de passerelle](../omnitron/releases.md#prepare-gateway) examinée peut préparer un module Lua OpenResty existant sur les hôtes compatibles. L'examen couvre les workers en cours d'exécution, les deux arborescences et la version de retour. |
| Évaluer un lancement échoué | Le chemin de déploiement conservé vérifie des résultats récents de sondes HTTP. Observer plusieurs fois le même échec mis en cache ne peut pas autoriser un retour arrière. |
| Récupérer une publication | Si seule la release GitHub est manquante, [vérifiez l'espace de travail de publication d'origine](./contributing.md#browser-approval-for-a-package-batch) avant de la réparer. |

## Changements récents par tâche {#recent-changes}

- **0.4.37** a fait de la préservation de l'infrastructure le comportement par défaut pour les mises à jour de pile Xec. Les passerelles directes existantes peuvent préparer les nouvelles ressources statiques avant la bascule. Consultez d'abord l'[admission des versions](../omnitron/releases.md).
- **0.4.35–0.4.36** a ajouté une transition examinée du SDK de registre et la préparation d'un instantané de retour arrière pendant que les applications continuent de fonctionner.
- **0.4.32** a ajouté la copie de source accessible au clavier dans Lumen. Netron React a ajouté la suppression de requêtes et le vidage du cache pour les vues montées.

## Nouveautés de la version 0.4.17 {#release-0-4-17}

| Domaine | Ce qui change pour vous |
| --- | --- |
| Récupération d'accès | Un propriétaire d'installation peut enregistrer une clé d'accès et conserver des codes à usage unique hors ligne. Une application appairée peut ensuite remplacer le mot de passe du propriétaire et révoquer les sessions précédentes. [Récupération du propriétaire](../omnitron/auth-rbac.md#installation-owner-recovery) |
| SDK de projet | Une version peut exiger des archives SDK validées avec l'application. Après le développement local, restaurez cette distribution avec `omnitron sdk vendored` et vérifiez les fichiers installés avec `omnitron sdk status`. [Sélection du SDK](../omnitron/releases.md) |
| Stockage objet | Les copies S3 préservent les clés contenant de l'Unicode, des espaces et des échappements pourcentage littéraux. [Opérations de stockage](../titan/modules/storage.md#operations) |

## Nouveautés de la version 0.4.16 {#release-0-4-16}

| Domaine | Ce qui change pour vous |
| --- | --- |
| Déploiements distants | Lorsqu'une connexion est interrompue, le contrôleur peut utiliser le résultat de démarrage du nœud récepteur et les fichiers vérifiés pour réessayer. Un démarrage partiel signale les applications déjà en ligne. [Récupération de déploiement](../omnitron/releases.md) |
| Documentation | Lumen préserve les en-têtes de tableaux et l'alignement des colonnes entre HTML, Markdown et PDF. Les commentaires de code restent lisibles dans les deux thèmes. Les fils d'Ariane suivent le thème actif dès la première page rendue. [Lumen](../lumen/architecture.md) |
| Applications React | Prism conserve l'état des enfants lorsqu'une liste de fournisseurs est reconstruite. Netron isole les sessions mémoire par défaut par client et respecte le stockage navigateur explicite dans son client React et son fournisseur d'authentification. [Netron pour React](../frontend/netron/multi-backend.md) |
| Notifications | La fermeture de Rotif pendant le démarrage libère les éditeurs en attente. Les abonnements multi-processus préservent les motifs de canaux complets. [Notifications Titan](../titan/modules/notifications.mdx) |

## Nouveautés de la version 0.4.15 {#release-0-4-15}

| Si vous souhaitez… | Commencez ici |
| --- | --- |
| Travailler avec plusieurs agents dans un même projet | Créez un salon, choisissez un responsable et connectez des adaptateurs locaux. Les membres peuvent partager des notes et prendre en charge des tâches. [Agent Studio](../omnitron/studio.md#team-room) |
| Automatiser une opération | Dessinez un flux, prévisualisez un événement d'exemple et examinez sa prochaine révision avant activation. Un autre contrôleur enregistré peut recevoir un brouillon inactif pour son propre examen. [Flux d'événements](../omnitron/flows.md) |
| Découvrir pourquoi un nœud a déclenché une alerte de stockage | Inspectez les observations RAID et NVMe du nœud Linux émetteur dans Console. [Santé du stockage hôte](../omnitron/diagnostics.md#host-storage-health) |
| Construire un site de documentation | Lumen cède la main entre les pages pendant le rendu parallèle et peut servir une génération publiée sans charger son moteur de rendu. [Rendu d'un corpus volumineux](../lumen/architecture.md#rendering-a-large-corpus) |

Cette version couvre également les mises à jour du contrôleur, la rétention des versions, Netron React et Prism. Pour la liste complète et les versions antérieures, consultez le [journal des modifications du dépôt](https://github.com/omnitron-dev/omni/blob/v0.4.45/CHANGELOG.md).

## Associer une installation à sa source {#versioning-policy}

1. Vérifiez le paquet installé avec `npm ls @omnitron-dev/titan`, ou remplacez-le par le paquet utilisé par votre application.
2. Ouvrez le tag Git correspondant. Ses manifestes déclarent les environnements d'exécution pris en charge et les plages de dépendances paires.
3. Pour les changements décrits comme **main**, vérifiez le commit mentionné avant d'en dépendre. **Proposition de conception** identifie une spécification comportant des travaux encore à implémenter.

### Alignement des versions des paquets {#per-package-versioning}

Le workflow de publication Xec promeut les notes rédigées sous **Unreleased** dans la section versionnée lors de la préparation d'une version. Le dépôt utilise une seule version de publication pour l'ensemble publié. Les projets indépendants tels que Xec et Kysera ont leurs propres historiques de versions. [Processus de publication](./contributing.md#release-process)

### Compatibilité pré-1.0 {#pre-10-exception}

Une version mineure pré-1.0 peut modifier les contrats publics. Vérifiez conjointement votre client et votre serveur lors de la mise à niveau de services déployés indépendamment.

## Planifier une mise à niveau {#upgrade-guides}

Consultez les entrées intermédiaires du journal des modifications, figez votre graphe de dépendances et testez les chemins utilisés par votre projet. Une mise à jour de l'environnement d'exécution nécessite également un build applicatif compatible et une procédure de récupération testée. [Compatibilité](../reference/compatibility.md) · [Mises à jour de l'environnement d'exécution](../omnitron/cli.md#local-runtime-updates)

### Identifier les changements incompatibles {#breaking-change-communication}

Comparez les deux journaux de modifications tagués, les déclarations publiques et les notes de migration pour les chemins utilisés par votre application. Les [guides de migration](../titan/migrations/index.md) décrivent les transitions spécifiques et identifient les conceptions proposées.

### Vérifier la prise en charge {#support-windows}

Pour les prérequis d'environnement d'exécution, consultez [Compatibilité](../reference/compatibility.md). La [politique de sécurité](./security.md#supported-versions) précise les branches de versions prises en charge pour les signalements de vulnérabilités.

## Suivre les versions {#subscribe-to-releases}

### Dates de publication {#release-cadence}

Utilisez le tag Git pour dater une version. Le [registre de paquets](../getting-started/package-registry.md) enregistre l'heure d'importation des archives migrées. Vérifiez la version exacte et l'intégrité du paquet lorsque vous comparez des versions.

GitHub fournit l'[archive des versions](https://github.com/omnitron-dev/omni/releases) et le [flux Atom](https://github.com/omnitron-dev/omni/releases.atom). Pour vérifier un paquet indépendamment, exécutez `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Références associées {#see-also}

Recherchez un paquet par son rôle dans l'[index des paquets](../reference/packages.md), ou inspectez un symbole public dans l'[index de l'API](../reference/api-index.mdx).
