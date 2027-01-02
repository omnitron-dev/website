---
sidebar_position: 6
id: "fr/omnitron/services-reference"
slug: "/fr/docs/omnitron/services-reference"
title: "Référence des services"
description: "Chaque service RPC exposé par le démon : noms, méthodes et rôles."
locale: "fr"
canonicalId: "omnitron/services-reference"
canonicalSha256: "36d60db48439cfe0"
---

# Référence des services {#services-reference}

Consultez ci-dessous l’identifiant de service et le nombre de méthodes publiques pour la [source indexée](../reference/api-index.mdx). Les rôles, les restrictions de transport et les modules activés déterminent les appels qu’un client peut effectuer. Un administrateur local et un pair enrôlé utilisent des services différents pour examiner un transfert de flux. [Authentification du démon](./daemon.md#auth-flow)

Vérifiez à nouveau cette page depuis la racine du dépôt du site web, en remplaçant le chemin d’exemple
par votre copie locale du code source Omni obtenue séparément :

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

La vérification lit chaque classe de service ainsi que ses propres méthodes `@Public` depuis le démon et le service de santé Titan importé, puis les compare avec le tableau. Consultez les
[instructions de récupération des sources](../community/contributing.md#work-on-the-documentation).

## Index rapide {#quick-index}

| Fichier | Identifiant de service (Netron) | Méthodes | Contrôle de rôle (typique) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | lecture du plan de contrôle (statut) ; administrateur Unix local (adresse de contrôle et publication de la Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | lecteur (permissions effectives) + administrateur (comptes) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | administrateur + session humaine active / CLI locale de confiance |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | lecteur (lecture + propres accusés de lecture) + opérateur (modification) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | administrateur |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | mixte (5 allowAnonymous ; 2 authentifiées) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | lecteur (lecture) + administrateur (modification) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | lecteur (historique) + opérateur (déploiement/restauration) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | lecteur |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | lecteur (abonnement, désabonnement, statistiques) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Lectures pour le lecteur, inventaire et blocages de placement (`drainNode`/`resumeNode`) pour l’opérateur, libération hors ligne pour l’administrateur |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Les opérateurs prévisualisent les graphes et soumettent des propositions de salon. Les administrateurs gèrent les activations, les livraisons et les accusés de lecture. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | L’administrateur prépare, invite, révoque, livre et vérifie l’accusé de réception du contrôleur destinataire. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Identité de service enrôlée et admission de transfert pour la sonde et l’accusé de réception entre pairs. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | lecteur |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Inventaire et observations de stockage pour le lecteur, contrôle des conteneurs pour l’opérateur, admission de stockage du plan de contrôle, actions restreintes sur l’hôte et la passerelle |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | administrateur |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | lecteur pour les requêtes de journaux et les statistiques, `service_role` pour `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 53 | Inventaire pour le lecteur, opérations sur les bundles pour l’opérateur, réparation, exercices, transitions système et mises à jour de paires de gestionnaires utilisateurs Linux pour l’administrateur |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Chaque opération vérifie son identité enrôlée, sa signature ou la preuve spécifique à la cérémonie. [Récupération du propriétaire](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | administrateur + session humaine active / CLI locale de confiance |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Lectures et examens d’arrêt pour le lecteur ; cycle de vie, examens de démarrage et vérifications de version pour l’opérateur ; l’administrateur gère les enregistrements, les examens d’hôte/migration/placement, les rechargements de passerelle locale, les migrations de version préparées, les migrations PostgreSQL additives examinées et le protocole de destinataire d’identifiants machine |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventaire pour le lecteur, aperçu des tests, journaux, compilation et attestation pour l’opérateur, élagage et dérogations pour l’administrateur |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrateur d’instance sur le socket Unix local privé. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Actions de salon pour l’opérateur, outils limités au tour et adaptateurs connectés localement. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | administrateur |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Lectures du plan de contrôle, réparation restreinte et opérations d’exercice réservées aux machines |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | lecteur |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | lecteur (lecture) ; opérateur/administrateur (ingestion) |

La participation au cluster est exposée sur les contrôleurs, les workers et les démons autonomes :

| Fichier | Identifiant de service (Netron) | Méthodes | Contrôle de rôle |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | lectures authentifiées et rétrogradation d’administrateur |

Plus le superviseur principal :

| Fichier | Identifiant de service | Méthodes | Contrôle de rôle |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | mixte — voir [Démon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Le démon expose sa façade de métriques protégée par les rôles et importe le service de santé Titan :

| Fichier | Identifiant de service | Méthodes | Contrôle de rôle |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Lectures lecteur/plan de contrôle (y compris `getStorageStatus`) ; `flush` opérateur/plan de contrôle ; `cleanup` et `evictApp` administrateur |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` et `ready` publiques, 5 méthodes détaillées nécessitent un accès en lecture au plan de contrôle |

`OmnitronMetrics` exige une autorisation pour chaque méthode. Utilisez `omnitron doctor` pour vérifier quelles méthodes de diagnostic un démon particulier expose à une connexion non authentifiée. Il signale l’exposition observée sous la forme `auth.anonymous-surface`.

## Convention de nommage {#naming-convention}

La plupart des identifiants de service utilisent la forme PascalCase `Omnitron<Subsystem>` sans
suffixe de version. `Health@1.0.0` fait exception et ne sera pas
renommé : l’identifiant correspond au format versionné propre à Netron, déclaré par
`@omnitron-dev/titan-health` pour chaque application qui importe le
module ; il n’appartient donc pas à Omnitron de le modifier. Interrogez-le en incluant le suffixe.

## Ce que liste `availableServices` {#what-availableservices-lists}

Lorsqu’un appel `query_interface` échoue, le démon journalise les identifiants dont il dispose.
Cette liste est un **sur-ensemble** de cette page : les applications gérées enregistrent
leurs propres services dans le même registre Netron. Une application peut
enregistrer `TransformWorker` aux côtés des propres services du démon.
La présence d’un nom dans cette liste ne prouve pas qu’il s’agit d’un service du démon, et son absence
sur cette page ne prouve pas qu’il y ait un manque.

Interrogez les services via le mécanisme d’interface standard de Netron :

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

La CLI et l’application web procèdent exactement ainsi en interne. Les interfaces client
typées pour les services du démon sont publiées depuis
`@omnitron-dev/omnitron/dto/services` (notamment `IDaemonService`,
`IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`,
`IOmnitronInfraService`, `IOmnitronDeployService`, `IOmnitronNodesService`,
`IOmnitronReleaseService`, `IOmnitronPipelinesService`, `IOmnitronAlertsService`,
`IOmnitronFleetService`, `IOmnitronMetricsService`, `IOmnitronFlowsService`,
`IOmnitronStudioService`, `IOmnitronFilesService`, `ITelemetryResetService`,
entre autres) ; les services IPC internes privés du démon et du gardien sur des sockets Unix locaux
dédiés (`OmnitronBackendControl`, `OmnitronExecution`, `OmnitronSupervisor`,
`OmnitronPreservedDataOwner`) ne sont pas exposés sur le bus public du démon.

## Synthèse par service {#per-service-summary}

Chaque sous-section énumère les méthodes que vous pouvez appeler directement. Pour les types complets des paramètres et des valeurs de retour, reportez-vous à `src/services/<name>.rpc-service.ts` ainsi qu'aux types `src/shared/dto/` qu'il importe.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Règles d'alerte et acheminement pour les seuils définis par l'opérateur (une métrique dépasse une valeur, une application a planté N fois, etc.).

| Méthode | Effet |
| ------ | ------ |
| `getRules()` | Toutes les règles d'alerte |
| `createRule(...)` | Définir une nouvelle règle |
| `updateRule({id, expectedRevision?, ...})` | Modifier partiellement une règle (`expectedRevision` optionnel protège contre les modifications concurrentes) |
| `deleteRule({id, expectedRevision?})` | Supprimer une règle (`AlertRuleTarget` avec `expectedRevision` optionnel) |
| `getEvents({ruleId?, status?, limit?})` | Événements d'alerte déclenchés |
| `acknowledgeAlert({alertId})` | Marquer comme acquittée (l'auteur de l'acquittement est déduit de la session authentifiée) |
| `getActiveAlerts({limit?, inboxFor?})` | Alertes actuellement actives et non résolues (passez `inboxFor` pour projeter l'état de lecture par utilisateur) |
| `markNotificationsRead({inboxFor, ids})` | Enregistrer les accusés de lecture de la boîte de réception d'alertes par utilisateur (`viewer`+) |
| `getSummary()` | Compteurs agrégés (ouvertes / acquittées / résolues) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Authentification des utilisateurs, gestion des sessions, émission de JWT.

| Méthode | Effet |
| ------ | ------ |
| `signIn(credentials)` | Démarrer une session ; renvoie un JWT et un identifiant de session |
| `validateToken({token})` | Vérifier un JWT ; renvoie les revendications (*claims*) |
| `validateSession({sessionId})` | Vérifier un identifiant de session |
| `refreshSession({sessionId})` | Renouveler l'expiration de la session |
| `signOut({sessionId})` | Fermer la session |
| `getActiveSessions()` | Lister les sessions actives de l'appelant |
| `changePassword({oldPassword, newPassword})` | Changement de mot de passe en libre-service |

`signIn`, `validateToken`, `validateSession`, `refreshSession` et `signOut` sont toutes `allowAnonymous` (l'identifiant de session ou le jeton fait office d'identifiant d'authentification). `getActiveSessions` et `changePassword` sont `@Public({ auth: true })` — tout appelant authentifié, agissant sur sa propre identité (sans restriction administrateur).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Sauvegarde, restauration et planification des bases de données.

| Méthode | Effet |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Sauvegarde ponctuelle d'une base de données |
| `createArtifactBackup({project, stack, kind, bucket?})` | Capturer les `storage-objects` (bucket explicite) ou les `tor-keys` d'une pile |
| `createAllBackups(...)` | Sauvegarder chaque base de données enregistrée |
| `createFullBackup(...)` | Sauvegarde complète incluant l'état hors base de données |
| `listBackups({database?})` | Lister les sauvegardes disponibles |
| `restoreBackup({backupId, operationId?})` | Restaurer à partir d'une sauvegarde |
| `deleteBackup({backupId})` | Supprimer un fichier de sauvegarde |
| `setSchedule({database, cron})` | Configurer des sauvegardes récurrentes |
| `getSchedule({database})` | Lire la planification actuelle |
| `listSchedules()` | Toutes les planifications configurées |
| `getBackupStatus()` | Budget effectif de transfert de base de données, résultats des planifications, prochaines exécutions et couverture des piles |
| `removeSchedule({database})` | Supprimer une planification |
| `listOperations()` | Reçus d'opérations de sauvegarde et de restauration en attente, y compris les sauvegardes inconnues examinées |
| `getOperation({id})` | Lire un reçu d'opération conservé, ou `null` s'il est absent |
| `cancelOperation({id, revision})` | Demander l'annulation de la révision d'opération exacte examinée |
| `reconcileOperation({id, revision})` | Inspecter les preuves d'exécution conservées après la perte de propriété par le backend ; ne rejoue jamais l'effet |
| `acknowledgeUnknownBackup({id, revision, reason})` | Enregistrer la décision d'un administrateur d'autoriser une nouvelle sauvegarde tout en conservant le résultat inconnu et la restriction de restauration ; disponible à partir de la version 0.4.13 |

Piloté par les commandes `omnitron backup`. Les lectures (`listBackups`, `getSchedule`, `listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) exigent `viewer` ; chaque mutation requiert `admin`.

Un identifiant d'opération identifie une tentative ; sa réutilisation n'exécute pas de nouveau la sauvegarde ou la restauration. Lisez le dernier reçu avant toute annulation ou réconciliation : une révision modifiée est refusée. L'annulation peut renvoyer `cancelling` ou `unknown` tant que l'achèvement n'est pas confirmé, et n'annule pas les écritures en base de données déjà appliquées par une restauration. La réconciliation observe la ressource d'exécution enregistrée ; elle ne peut pas déduire un succès à partir d'un processus absent ni rejouer une opération non confirmée. L'examen administratif enregistre l'acteur authentifié et la révision exacte ; il ne certifie pas une archive ni n'arrête un exécuteur. Voir l'[examen des sauvegardes inconnues](./cli.md#backup-unknown-review) pour l'admission en ligne/hors ligne et l'exigence d'un environnement d'exécution compatible.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Accès de compatibilité aux anciens enregistrements d'opérations par application.

| Méthode | Effet |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Refuse : utilisez le flux de déploiement de version/pile |
| `rollback({app, deployedBy?})` | Refuse avant toute mutation ; sélectionnez la version précédente via le flux de pile |
| `getHistory({app?, limit?})` | Anciens enregistrements d'opérations conservés ; les libellés ne constituent pas une preuve d'artefact |
| `listDeployableApps()` | Liste vide : aucun exécuteur d'artefact par application n'est installé |

Les libellés de stratégie historiques sont conservés en tant que demandes enregistrées, et non comme preuve d'un déploiement effectif.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Découverte des cibles gérées par Omnitron sur Docker et SSH.

| Méthode | Effet |
| ------ | ------ |
| `discoverContainers()` | Analyser le Docker local |
| `discoverNodes({hosts})` | Analyser en SSH les hôtes indiqués |
| `scanAll()` | Analyse combinée |

Utilisé par `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Bus d'événements inter-processus sur Netron. L'application web s'y abonne pour les mises à jour de l'interface en direct.

| Méthode | Effet |
| ------ | ------ |
| `subscribe({channels, ...})` | Enregistrer un abonné ; renvoie `subscriberId` |
| `unsubscribe()` | Supprimer l'abonnement détenu par la connexion appelante |
| `getStats()` | Nombre d'abonnés |

Ces trois méthodes admettent le rôle `viewer`. La publication est interne au démon.

Les constantes de canaux typés et les charges utiles d'événements sont exportées depuis `@omnitron-dev/omnitron/dto/events` (`APP_EVENTS`, `INFRA_EVENTS`, `ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`, `NODE_EVENTS`, `DAEMON_EVENTS` — incluant `DAEMON_EVENTS.INBOX_CHANGED` = `'daemon.inbox_changed'` — `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` = `'omnitron:event'`, ainsi que les types `DaemonEvent<T>` et `EventChannel`) :

```typescript
import {
  APP_EVENTS,
  ALERT_EVENTS,
  DAEMON_EVENT_TASK,
  type DaemonEvent,
  type EventChannel,
} from '@omnitron-dev/omnitron/dto/events';

const channels: EventChannel[] = [
  APP_EVENTS.STARTED,
  APP_EVENTS.CRASHED,
  ALERT_EVENTS.FIRED,
];

function handleDaemonEvent(event: DaemonEvent) {
  if (event.channel === ALERT_EVENTS.FIRED) {
    console.warn(`[${DAEMON_EVENT_TASK}]`, event.data);
  }
}
```

### `OmnitronFleet` — `fleet.rpc-service.ts` {#omnitronfleet--fleetrpc-servicets}

Opérations de flotte multi-nœuds : enregistrement des nœuds, drainage, attribution des rôles.

| Méthode | Effet |
| ------ | ------ |
| `listNodes()` | Tous les nœuds enregistrés |
| `getNode({nodeId})` | Inspecter un nœud |
| `getSummary()` | État de santé et compteurs agrégés |
| `registerNode(registration)` | Ajouter un nœud à la flotte |
| `removeNode({nodeId})` | Supprimer |
| `setRole({nodeId, role})` | Promouvoir / rétrograder un nœud |
| `drainNode({nodeId})` | Placer un blocage de placement de point de terminaison (`{ success, drainRevision }`) ; les processus en cours restent actifs |
| `resumeNode({nodeId, drainRevision})` | Lever un blocage de placement lorsque le nœud dispose d'un battement de cœur récent (`<= 30s`) et d'une `drainRevision` correspondante (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Lever un blocage de placement sur un nœud hors ligne et le marquer hors ligne (`admin`) |

Les lectures (`listNodes`, `getNode`, `getSummary`) exigent `viewer` ; les mises à jour d'inventaire et les blocages de placement (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`) exigent `operator` ; `releaseOfflineNode` requiert `admin`. L'ordonnanceur enregistre sa vivacité locale par rapport à son propre enregistrement.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Sondes de santé actives — exécute des vérifications HTTP / TCP / DB à la demande.

| Méthode | Effet |
| ------ | ------ |
| `checkApp({appName, port?})` | Sonder une application |
| `checkApps()` | Sonder chaque application |
| `checkInfrastructure()` | Sonder Postgres / Redis / etc. |
| `checkAll()` | Rapport complet de santé de la plateforme |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inventaire de l'infrastructure provisionnée, contrôle des conteneurs et entrée (*ingress*) gérée par l'hôte.

| Méthode | Effet |
| ------ | ------ |
| `getState()` | État complet de l'infrastructure (conteneurs, environnement, réseaux) |
| `listContainers({owner?}?)` | Tous les conteneurs gérés (filtre `owner` optionnel) |
| `getConnectionInfo({service, project?, stack?})` | Hôte / port / identifiants résolus pour un service logique |
| `getContainerLogs({container, expectedContainerId?, tail?})` | Afficher la fin des journaux d'un conteneur |
| `startContainer({container, expectedContainerId?})` | Démarrer un conteneur géré (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | Arrêter un conteneur géré (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Supprimer un conteneur géré (`ManagedContainerTarget`) |
| `reviewStack` | Inspecter l'infrastructure d'une pile existante en vue de sa préservation sans la réconcilier |
| `provisionStack` / `inspectHostServices` | Réconcilier ou inspecter l'infrastructure sur l'hôte d'exécution |
| `observeHostStartup` | Interroger les unités hôtes sélectionnées sans lire les lignes de commande, les journaux ni les identifiants |
| `selectGatewayModule` | Vérifier et sélectionner le module Lua examiné sur une passerelle conservée sous l'arrêt destinataire |
| `configureHostIngress` / `getHostIngress` | Configurer la propriété de l'entrée (*ingress*) ou lire l'état configuré/observé |
| `checkHostIngress` / `validateHostIngress` | Inspecter le changement proposé et valider les entrées de publication |
| `applyHostIngress` / `removeHostIngress` | Publier ou supprimer l'entrée (*ingress*) d'un propriétaire avec vérification de génération |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Restaurer un propriétaire ou annuler une reprise à l'aide de la génération attendue |
| `recoverHostIngress` | Récupérer une publication d'entrée (*ingress*) interrompue |
| `observeStorage` / `storageActivity` | Lire les marges de stockage locales, les limites de montage (`readyDecline?`) et les réservations de lots de stockage actives/en pause (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | Inspecter, réserver, soumettre et régler des tickets de lots de stockage bornés du contrôleur (`CONTROL_PLANE_ROLES`) ; prend en charge `observedSettlement: true`, la liaison `jobVersion` / `withdrawalDigest` (`outstandingVersionDigest`, `outstandingTopology`, `declined`, `recovered`), le `settleStorage({ ticket, outcome, snapshot?, recovery? })` récent après écriture, ainsi que le retrait non réclamé via `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, ticket? })` |

Les lecteurs (`viewer`) peuvent consulter l'inventaire et les journaux. Le démarrage, l'arrêt et la suppression des conteneurs nécessitent un opérateur ou un administrateur. Les informations de connexion, le provisionnement, l'inspection de l'hôte et la sélection de passerelle admettent les opérateurs, les administrateurs et les machines authentifiées. La configuration de l'entrée (*ingress*), l'annulation de reprise et la récupération requièrent `admin` ou `service_role`. Un identifiant de service n'accorde l'accès qu'aux méthodes qui l'admettent.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Intégration Kubernetes.

| Méthode | Effet |
| ------- | ----- |
| `listPods({namespace?, labelSelector?})` | Lister les pods |
| `getPod({name, namespace?})` | Obtenir un pod |
| `deletePod({name, namespace?})` | Supprimer un pod |
| `getPodLogs({name, namespace?, tail?})` | Consulter les derniers journaux |
| `listDeployments({namespace?})` | Lister les déploiements |
| `scaleDeployment({name, replicas, namespace?})` | Mettre à l'échelle |
| `restartDeployment({name, namespace?})` | Redémarrage progressif |
| `listServices({namespace?})` | Lister les services |
| `execInPod({pod, command, namespace?})` | Exécuter une commande dans un pod |

Piloté par `omnitron k8s ...`. Chaque méthode requiert le rôle `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Requêtage et streaming de journaux.

| Méthode | Effet |
| ------- | ----- |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtrer les journaux |
| `getLogStats()` | Taille des journaux et statistiques de rotation par application |
| `getIngestionStats()` | Totaux ingérés / abandonnés et profondeur du tampon |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | `tail` dernières entrées, de la plus ancienne à la plus récente (100 par défaut) |
| `readLocalLaunchLogs({handles, ...})` | Paginer les lignes locales au destinataire dans la base de données `logs` (`nodeId IS NULL`) pour les handles confirmés et la fenêtre de lancement (`service_role`) |

`omnitron logs` appelle `queryLogs` ou `streamLogs`. Notez que le
filtre plein texte est `search`, et non `grep`, et que `streamLogs`
fonctionne par interrogation périodique : il renvoie une page s'arrêtant à
l'instant présent sans maintenir d'abonnement ouvert.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Utilisez `OmnitronNodes` pour vérifier une machine enregistrée, inspecter son historique de santé ou gérer ses logiciels. Consultez [Livraison et reprise Linux](./cluster.md#linux-system-delivery) pour connaître l'ordre des opérations.

| Catégorie de méthodes | Méthodes |
| --------------------- | -------- |
| Inventaire | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Vérifications | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Historique | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Divers | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Démon distant | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Maillage et télémétrie | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Réparation historique (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Opérations sur les bundles | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Exercice de livraison d'alerte](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Reprise d'étape passive | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Livraison et activation système | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`) |
| Mises à jour des paires user-manager (admin) | `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| Mises à niveau | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Déploiement du backend géré | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` (exposant `preflightSelectionRevision` sur `KernelRolloutTarget`) |

Inclut le mécanisme de barre de disponibilité utilisé par l'application web
pour tracer les barres de disponibilité vertes/jaunes/rouges.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Automatisation Xec et shell, partagée entre la Console, la CLI et le serveur MCP local. À partir d'Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` ainsi que les identifiants d'exécution stables générés par l'appelant partagent un même contrat d'exécution durable. Toutes les méthodes requièrent le rôle `admin` ; toute session humaine est revalidée à la frontière du service. Les mutations doivent enregistrer une intention d'audit avant de prendre effet.

| Méthode | Effet |
| ------- | ----- |
| `createPipeline(definition)` | Définir un pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Remplacer conditionnellement la définition examinée, en conservant son identifiant et son historique d'exécution |
| `getPipeline({id, workspace?})` | Lire un pipeline, sa révision et sa capacité de mise à jour conditionnelle |
| `listPipelines(query?)` | Lister les définitions enregistrées (requête de pagination/filtrage facultative) |
| `listWorkspace({project, stack?, limit?})` | Renvoyer les définitions et les résumés d'exécution historiques pour l'espace de travail sélectionné. Les définitions utilisent leurs cibles actuelles et les exécutions utilisent les cibles enregistrées lors de l'admission. |
| `deletePipeline({id})` | Supprimer un pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Persister une requête stable sans l'exécuter |
| `startRun({runId, expectedDigest, params?})` | Prendre en charge une seule fois la requête examinée, ou récupérer son reçu existant |
| `resumeRun({runId, expectedDigest, params?})` | Poursuivre le point de contrôle examiné, en préservant le travail achevé et en bloquant les effets incertains |
| `reconcileRun({runId})` | Inspecter les reçus de lancement distants sans déclencher d'envoi, en conservant la convergence cible ou un résultat inconnu |
| `executePipeline({runId, id, expectedRevision, params?})` | Préparer et démarrer via le même contrat d'identifiant d'exécution stable |
| `cancelRun({runId})` | Demander l'annulation et attendre la fin de l'exécution détenue |
| `getRunStatus({runId})` | Obtenir une exécution avec les sorties bornées par étape et les diagnostics |
| `listRuns({pipelineId?, limit?})` | Résumés d'historique bornés ; exclut les sorties d'étape et les paramètres |
| `inspectPhysicalRestore({project, stack, ...})` | Inspecter un exercice de restauration physique PostgreSQL et ses preuves enregistrées |

Consultez [Automatisation Xec](./automation.md) pour les limites d'exécution, la revue des révisions, l'annulation et la reprise sur erreur. Une étape `kind: "release"` transporte une cible `PipelineReleaseTarget` : projet enregistré, pile, application, identité de l'artefact producteur et point d'entrée compilé relatif au paquet. Le propriétaire résident vérifié fournit l'exécutable. Les enregistrements `PipelineReleaseExecution` par tentative conservent les preuves d'installation et de propriétaire observées séparément de la définition enregistrée. Consultez [étapes de release épinglées](./automation.md#execute-a-pinned-release). Un processus enfant ne constitue pas un bac à sable pour du code d'agent non fiable.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` est réservée aux administrateurs : elle capture les déclarations d'amorçage dans des processus enfants bornés et conserve le dernier instantané réussi. Elle renvoie `refreshed` ainsi que les `failures` par application, tout en conservant les métadonnées précédentes en cas d'échec. Les méthodes `getTopology` et `getTopologyWorkspace` accessibles au rôle `viewer` signalent la source des déclarations, l'heure de capture et les avertissements de couverture sans importer de code d'amorçage. Voir [la couverture des déclarations](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` est une opération explicite accessible au rôle `viewer`. Elle compare les empreintes et les tailles en octets des archives conservées avec le catalogue des releases, signale les points d'entrée installés modifiés ainsi que les métadonnées de compilation du framework, et ne crée jamais de reçus de lancement. Son équivalent côté nœud, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, accepte les clés d'inventaire canoniques du propriétaire et autorise les lecteurs humains ainsi que les identités de service authentifiées du cluster. Toutes deux sont en lecture seule, bornées et absentes de l'interrogation périodique d'état. Voir [les preuves de release](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` est une opération accessible au rôle `viewer`. Elle renvoie des vérifications horodatées des prérequis, les changements planifiés et la couverture explicitement non vérifiée, sans provisionner ni importer les amorçages d'application. Les noms de configuration importés sont résolus vers la même portée d'exécution que le démarrage (`Start`) ; le rapport conserve les noms publics du projet et de la pile. Les lecteurs concurrents partagent une même inspection en cours. Voir [l'état de préparation avant le démarrage](./console.md#stacks).

Le registre des projets et des piles expose les vérifications de release, les opérations sur les comptes, la propriété de l'infrastructure et les reçus de cycle de vie par nœud.

| Catégorie de méthodes | Méthodes |
| --------------------- | -------- |
| Projets | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Applications du projet et topologie | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Espace de travail cible | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Inventaire des piles | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Cycle de vie | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Propriété de l'infrastructure | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Configuration de l'hôte | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Comptes de la pile | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Arrêt et reprise côté destinataire | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Routage et transfert côté destinataire | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Placement | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Préparation des releases | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migration et récupération | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Déploiement | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` et `migrateRelease` (réservées aux administrateurs) examinent et exécutent les migrations locales préparées d'une release sur les liaisons PostgreSQL conservées avec des journaux par programme (rejetées par `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (réservée aux administrateurs) lie des compteurs de tentatives à usage unique sur le contrôleur pour une distribution de release reprenable, `checkRelease`/`deployReviewedRelease` acceptent `applicationChange` (`{ add }` ou `{ returnOf }`) sous `infrastructure: 'preserve'`, et `stackMaintenance` prend également en charge les actions de maintenance examinées par paire d'utilisateurs `'review' | 'hold' | 'verify' | 'release'` avec `userHold` (renvoyant `UserMaintenanceReceipt` et `holdReview`).

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` est réservée aux administrateurs. Sans `review`, elle prévisualise un rechargement local de la passerelle depuis l'arbre de travail pour une modification unique `lua/*.lua` entre deux commits Git distincts de 40 caractères par rapport au checkout monté et au conteneur préservé (`operation: 'reload'` ou `'adopt'`). Le passage de `retainedStop` (l'UUID v4 en minuscules de l'arrêt `--keep-infrastructure` terminé en cours sur une pile locale désactivée) examine une passerelle de checkout à froid sans lancer les applications (`savedStart: null`, `launch: 'separate-review-required'`). Le passage du condensat SHA-256 `review` de 64 caractères renvoyé applique cette transition exacte et audite `project.infrastructure.reload-gateway` (y compris `retainedStop` lorsqu'il est présent) sans enregistrer les chemins locaux, le contenu des fichiers ni les observations des workers.

`reviewGatewayPreparation` et `retryPublishedApplications` (toutes deux réservées aux administrateurs) coordonnent la récupération examinée après le refus d'un envoi direct vers la passerelle. `reviewGatewayPreparation` vérifie les deux arborescences d'applications installées, le sélecteur direct, la génération en service et les preuves de refus sous un bail d'hôte, et renvoie `{ gatewayReview }`. Le passage de `gatewayReview` à `retryPublishedApplications` effectue une unique nouvelle tentative uniquement statique sans réinstaller les applications, modifier le sélecteur ni recharger la passerelle.

`updateProject({ name, path })` modifie l'emplacement enregistré tout en préservant le nom du projet, l'historique d'enregistrement, les paramètres des piles activées et l'espace de noms de l'espace de travail. Le nom de base du répertoire ne constitue pas une demande de renommage. Arrêtez les piles en cours d'exécution ou de démarrage avant de déplacer un projet vers un autre répertoire de release. La configuration est rechargée depuis le nouveau chemin lors du démarrage suivant. Un chemin rejeté laisse l'enregistrement inchangé. Utilisez un répertoire de release immuable pour les mises à jour ; un lien symbolique `current` mutable pourrait autrement entraîner une divergence entre les définitions de processus et les identités des paquets installés.

Rôles : toutes les lectures (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) exigent `viewer` ; `startStack`, `stopStack` et `resumeInstalledStack` exigent `operator` ; les opérations CRUD sur les projets (`addProject`, `updateProject`, `removeProject`) et les piles (`createStack`, `deleteStack`) exigent `admin`. Les mutations de cible (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) nécessitent également `admin`. Elles persistent l'intention cible, et non une configuration de déploiement exécutable. Voir le [contrat de l'espace de travail](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` et `stopStack({ project, stack, review?, keepInfrastructure? })` partagent le même mode booléen strict. Omis ou défini à `false`, il supprime les conteneurs de la pile après l'arrêt des applications ; défini à `true`, il les conserve ainsi que leur propriété. Les chaînes de caractères, nombres et `null` sont invalides. Ce mode fait partie du condensat de révision, du plan de nœud et du permis de cluster signé ; le modifier invalide la révision. Un reçu de rétention confirmé enregistre `keepInfrastructure: true`, `keptContainers` et une liste `removedContainers` vide. Le champ public `stopOperation.keepInfrastructure` transporte le mode sélectionné au fil des rechargements de page et du backend. La rétention préserve la sélection de release mais désactive le démarrage automatique des applications, tout comme un arrêt complet. Elle n'ajoute pas de chemin d'exécution réservé aux administrateurs et n'accorde pas au rôle `viewer` la permission d'effectuer des mutations.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Opérations CRUD sur les secrets chiffrés.

| Méthode | Effet |
| ------- | ----- |
| `get({key})` | Déchiffre et lit un secret |
| `set({key, value})` | Chiffre et stocke |
| `delete({key})` | Supprime |
| `list()` | Liste les clés (valeurs masquées) |
| `generate({key, bytes?, encoding?})` | Génère et stocke un secret aléatoire sans renvoyer sa valeur en clair |
| `copy({from, to})` | Copie un secret entre clés du coffre sans exposer sa valeur en clair |

Toujours restreint au rôle `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Synchronisation d'état inter-démons (service à service, utilisée en mode cluster).

| Méthode | Effet |
| ------- | ----- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Récupère les données de synchronisation en attente |
| `issueAlertDrill()` | Met en file d'attente un incident de test marqué sur le worker pour le contrôleur authentifié |
| `inspectAlertDrill(ticket)` | Lit les preuves côté worker pour le ticket d'origine. Les deux méthodes d'exercice exigent `service_role`. |
| `ackDrained({ids, receipt?})` | Acquitte ce que l'appelant a durablement pris en charge |
| `getSyncStatus()` | État actuel de la synchronisation |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Lit une page bornée de métriques historiques conservées ; administrateur ou identité de service |
| `acknowledgeReconciliation({proofs})` | Règle les preuves conservées par rapport aux preuves de base de données liées à la charge utile (identité de service uniquement) |

`drainBuffer` et `readUnverifiedMetrics` acceptent les administrateurs et les machines authentifiées. Seul `service_role` peut acquitter un lot drainé ou régler des preuves historiques. Les administrateurs inspectent et réparent les enregistrements via `OmnitronNodes.reconcileNodeMetrics` sur le contrôleur. L'inspection est le comportement par défaut. Passez `restore: true` pour effectuer une réparation. Le contrôleur lie chaque lot à sa connexion de nœud authentifiée. Tous les rôles de lecture de la Console ainsi que la machine authentifiée peuvent appeler `getSyncStatus`.

La réplication en production utilise la connexion maillée authentifiée du maître pour extraire des lots `drainBuffer` depuis chaque esclave. Le maître ingère un lot avant d'appeler `ackDrained` ; les entrées en attente restent disponibles pour une nouvelle tentative jusqu'à leur acquittement. Les entrées rejetées restent en attente. Les entrées définitivement écartées sont journalisées en tant qu'erreurs et acquittées explicitement.

Inspectez les entrées en attente, le dernier acquittement, l'accessibilité des nœuds et les journaux du maillage lors du diagnostic de la réplication. Une lecture indisponible correspond à un état inconnu, et non à un arriéré vide.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inventaire de l'hôte.

| Méthode | Effet |
| ------- | ----- |
| `getSnapshot({ fresh?, section? }?)` | Processeur, mémoire, points de montage, interfaces externes, conteneurs et démon en cours d'exécution de l'hôte. Une lecture fraîche attend une collecte partagée lorsque l'instantané mis en cache a expiré ; passez `{ fresh: true, section: 'disks' }` pour obtenir un `DiskSnapshot` léger. |

L'application web utilise cette méthode pour la carte d'informations de l'hôte.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Méthode | Rôle | Effet |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Statistiques de relais pour les lecteurs autorisés et les pairs machines sur le maître |
| `previewReset({ scope })` | `admin` | Prévisualiser la taille des tables affectées (`TelemetryResetPreview`) et émettre un UUID de révision à usage unique valable 2 minutes |
| `resetHistory({ scope, review })` | `admin` | Vérifier la révision associée, tronquer la ou les tables sélectionnées et valider le reçu d'audit `telemetry.reset` en une seule transaction (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Rechercher le `TelemetryResetResult` validé (ou `null`) après la perte d'une réponse de confirmation |

Les workers utilisent le protocole authentifié `OmnitronSync` pour la
réplication des journaux et des métriques ; un contrôleur acquitte les données
validées (voir [preuves de réplication](./cluster.md)).

Les opérations de réinitialisation nécessitent un contrôleur PostgreSQL avec le
stockage d'audit activé (les workers/esclaves et les démons utilisant uniquement
SQLite les rejettent). Chaque révision est liée aux propriétés `userId`,
`sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) de l'appelant, ainsi qu'à
l'identité de la base de données et de la table (`oid` et
`pg_relation_filenode`), expire après 120 secondes et est consommée avant le
début de l'exécution en base de données.

Les DTO partagés et les gardes de type à l'exécution sont exportés depuis
`@omnitron-dev/omnitron/dto/services` : `ITelemetryResetService`,
`TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`,
`TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`,
`isTelemetryReview`, `isTelemetryResetPreview` et `isTelemetryResetResult`.
Voir [`omnitron telemetry reset`](./cli.md#telemetry-reset) et
[Réinitialiser l'historique de télémétrie](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Les contrôleurs, les workers et les démons autonomes déclarent leur participation. Un contrôleur inscrit signale en plus son bail PostgreSQL.

| Méthode | Effet |
| --- | --- |
| `getClusterState()` | Autorité, raison, époque durable, fraîcheur du bail, leader observé et nombre de pairs |
| `stepDown()` | Rétrograder localement et libérer l'époque de ce contrôleur |
| `isLeader()` | Indique si ce nœud détient un bail récent confirmé |

Toutes les lectures nécessitent un rôle viewer/operator/admin ou une identité de
service du plan de contrôle. La rétrogradation nécessite un administrateur. Les
anciennes méthodes anonymes de vote et de battement de cœur ont été supprimées.
L'observation d'un bail ne constitue pas une barrière d'isolation pour les
effets distants ; voir [coordination du cluster](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Ingestion et interrogation des traces distribuées.

| Méthode | Effet |
| ------ | ------ |
| `ingestSpan(span)` | Envoyer un seul span |
| `ingestBatch({spans})` | En envoyer plusieurs |
| `getTrace({traceId})` | Une trace |
| `queryTraces(filter)` | Filtrer par service / opération / durée / tags / plage temporelle |
| `getServiceMap()` | Topologie dérivée des appels entre services |

## Récapitulatif des rôles d'authentification {#auth-role-recap}

| Rôle        | Membres                            | Capacités typiques |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Inspection en lecture seule |
| `operator`  | `operator`, `admin`                | Cycle de vie et mise à l'échelle |
| `admin`     | `admin` uniquement                 | Exécution arbitraire, automatisation, SSH, arrêt, secrets, modification des rôles |
| anonyme     | toute personne ayant accès au socket | `ping` et points de terminaison publics de connexion/session |

Les méthodes d'un même service peuvent exiger des rôles différents :
- `OmnitronAuth.signIn` est anonyme ;
  `OmnitronAuth.getActiveSessions` requiert n'importe quel appelant authentifié
  (`@Public({ auth: true })`), en opérant sur l'identité propre de l'appelant
  — sans être restreinte aux administrateurs.
- `OmnitronProject.listProjects` est accessible au rôle viewer ;
  `OmnitronProject.startStack` au rôle operator ; `OmnitronProject.deleteStack`
  au rôle admin.

## Interroger un service depuis votre code {#querying-a-service-from-your-code}

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
import { createNullLogger } from '@omnitron-dev/titan/module/logger';
import type {
  IProjectRpcService,
  IOmnitronDeployService,
} from '@omnitron-dev/omnitron/dto/services';

// `Netron` takes a logger — pass your application's, or
// `createNullLogger()` to discard Netron's own output. `create` also
// starts it, which `connect` requires.
const netron = await Netron.create(createNullLogger());
const peer   = await netron.connect('unix://~/.omnitron/daemon.sock');

const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();

const deploy = await peer.queryInterface<IOmnitronDeployService>('OmnitronDeploy');
const legacyOperations = await deploy.getHistory({ app: 'sample/test/api', limit: 20 });
```

Le même code fonctionne avec un démon distant en remplaçant simplement l'URL
(`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` exporte également des
assistants partagés du plan de contrôle, notamment `isLostRpcAcknowledgement`
(qui distingue une perte de transport ambiguë d'un rejet RPC confirmé),
`LONG_REQUEST_TIMEOUT`, `FIRST_WRITE_PHYSICAL_TIMEOUT_MS`,
`readSystemSnapshot`, `runtimeRoleVersions`, `defaultProjectStarterNeeds`,
`isProjectStarterNeeds` et `projectStarterOptions`.

### Déclarations d'amorçage en mode requête uniquement — `defineRequestOnly` {#define-request-only}

Lorsqu'un artefact d'amorçage scellé doit accepter des requêtes sur un décalage de
port tout en différant les tâches d'arrière-plan à effets de bord jusqu'à une
vérification explicite, exportez sa définition avec `defineRequestOnly(input, spec)`
depuis `@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Cela
filtre les modules fonctionnant uniquement en arrière-plan sans ports d'écoute ni
topologie exposée, applique `spec.portOffset` et scelle les hooks de cycle de vie
afin que les lecteurs de métadonnées et les propriétaires de processus ordinaires ne
puissent pas démarrer accidentellement des workers différés.

## Anti-patterns {#anti-patterns}

- **Appeler des méthodes de mutation sur le plan TCP public sans RBAC.** Les
  méthodes de niveau opérateur modifient l'état de l'application — exposez-les
  uniquement derrière une authentification appropriée.
- **Appels de longue durée en RPC.** Certaines méthodes (déploiement,
  restauration de sauvegarde) peuvent durer plusieurs minutes — privilégiez les
  modèles asynchrones sans attente (lancer l'exécution, puis interroger son
  statut) plutôt qu'un appel RPC maintenu ouvert longtemps.
- **Envoyer de la télémétrie non authentifiée au démon.** Les workers gérés conservent les entrées de réplication dans leur boîte d'envoi. Surveillez la livraison via le nœud enregistré et ses reçus de persistance.
- **Traiter `OmnitronSync` comme une API publique.** Il s'agit de plomberie
  interne de démon à démon. Sa structure peut changer d'une version à l'autre
  sans préavis.

## Services de version et d'audit {#release-and-audit-services}

`OmnitronRelease` fournit `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` et
`deployments`. Les opérateurs peuvent utiliser `previewTests` pour inspecter une
sélection de tests à la révision de projet demandée avant de lancer une compilation.
`prune` (réservée aux administrateurs) accepte une portée optionnelle `project`,
protège les sélections de piles actives (`selectedRelease`, `launchConfirmation`,
`deploymentOperation.release`/`rollbackRelease`, ainsi que les preuves de workers ou
de consommateurs) de même que l'historique d'audit, rejette l'ancien paramètre
`apply: true` et exige le condensat hexadécimal `review` de 64 caractères renvoyé
par sa prévisualisation avant de supprimer des artefacts. L'exécution des
compilations et l'état des artefacts sont distincts de l'historique de déploiement.
Voir [Versions et vérification](./releases.md) pour le flux de travail.

`OmnitronAudit` expose `available` et `list`, toutes deux réservées aux
administrateurs. Vérifiez la disponibilité avant d'interpréter un résultat vide
comme la preuve qu'aucune opération n'a eu lieu. La piste d'audit enregistre qui
a demandé des modifications du plan de contrôle ainsi que leurs résultats.

## Administration de la console et SSH {#console-administration-and-ssh}

`OmnitronAccess` : `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Voir [Accès à la console](./access.md) pour les transactions, l'audit et la révocation.

`OmnitronTerminal` : `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Voir [Espace de travail SSH](./terminal.md) pour la propriété, la vérification d'hôte et les entrées/sorties binaires bornées. Les deux services sont enregistrés sur un maître ; ce ne sont pas des API de gestion des utilisateurs applicatifs.

## Méthodes supplémentaires des services du démon {#additional-daemon-service-methods}

| Service | Méthodes publiques |
| --- | --- |
| `OmnitronBackend` (3) | `status`, `controlAddress`, `startConsole` |
| `OmnitronMetrics` (7) | `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus`, `flush`, `cleanup`, `evictApp` |
| `OmnitronOwnerRecovery` (9) | `enrollmentChallenge`, `enroll`, `begin`, `getChallenge`, `approve`, `claim`, `acknowledge`, `status`, `cancel` |
| `OmnitronRetainedBindings` (4) | `identity`, `approve`, `apply`, `revoke` |
| `OmnitronFlows` (13) | `catalog`, `preview`, `list`, `get`, `save`, `submitProposal`, `activate`, `deactivate`, `submit`, `history`, `retryDelivery`, `notifications`, `markNotificationsRead` |
| `OmnitronFlowReviews` (5) | `prepare`, `invite`, `revoke`, `incomingReceipt`, `deliver` |
| `OmnitronFlowReviewPeer` (2) | `probe`, `receive` |
| `OmnitronStudio` (18) | `workspace`, `thread`, `send`, `createTeam`, `configureTeam`, `addMember`, `retireMember`, `post`, `writeNote`, `flowProposal`, `teamTool`, `cancel`, `review`, `connectAdapter`, `nextTurn`, `heartbeat`, `finishTurn`, `disconnectAdapter` |


## Services d'espace de travail de fichiers {#file-workspace-services}

| Fichier | Identifiant du service | Méthodes | Restriction de rôle |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + session humaine active / CLI locale de confiance |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | identité de service maillé authentifiée |

`OmnitronFiles` est l'API d'administration réservée au maître : `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Chaque appel revalide l'autorité humaine ; les mutations et les lectures de contenu nécessitent une intention d'audit.

`OmnitronFileNode.invoke` s'exécute sur chaque nœud et n'accepte le protocole de fichiers typé v1 que pour les pairs de service du plan de contrôle authentifiés. Il implémente l'accès au système d'exploitation, le transit privé et les reçus d'écriture durables. Ce n'est pas un proxy RPC pour navigateur ou application. Voir [Espace de travail de fichiers](./files.md).


Les opérations d'arrêt, de reprise, de routage et de transfert côté destinataire dans `OmnitronProject` n'acceptent qu'un identifiant machine authentifié.
`stopStack` et `resumeInstalledStack` les coordonnent pour le compte d'un opérateur.
Les nœuds vérifient la propriété et l'admission avant d'appliquer un effet. Leurs
reçus durables restent accessibles au contrôleur après une interruption de transport.

`OmnitronProject` coordonne également les migrations PostgreSQL additives soumises à révision
via six méthodes (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), en déléguant l'isolation
de l'écrivain et la persistance durable des résultats au service local indépendant sur
socket Unix `OmnitronPreservedDataOwner` du destinataire (`serveMigrationDataOwner`
depuis `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` expose en
outre `markNotificationsRead` (et `inboxFor` sur `notifications`) aux côtés de
`OmnitronAlerts.markNotificationsRead` pour synchroniser les accusés de lecture
privés de boîte de réception via Netron (`daemon.inbox_changed`). Les mutations de conteneurs sur
`OmnitronInfra` acceptent `ManagedContainerTarget` (`expectedContainerId`) afin qu'une
action obsolète ne puisse pas agir sur un conteneur recréé. Voir
[Migrations PostgreSQL additives avec révision](./migrations.md#reviewed-additive-postgres-migrations).

## Voir aussi {#see-also}

- [Démon](./daemon.md) — le service `OmnitronDaemon` et le modèle d'authentification
- [Architecture](./architecture.md) — où résident ces services
- [CLI](./cli.md) — la plupart des commandes correspondent directement à une méthode décrite ici
- [Console](./console.md) — l'application web utilise les mêmes services
