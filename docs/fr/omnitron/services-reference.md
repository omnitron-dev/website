---
sidebar_position: 6
id: "fr/omnitron/services-reference"
slug: "/fr/docs/omnitron/services-reference"
title: "Référence des services"
description: "Chaque service RPC exposé par le démon : noms, méthodes et rôles."
locale: "fr"
canonicalId: "omnitron/services-reference"
canonicalSha256: "b36b1d8b8dd81c21"
---

# Référence des services {#services-reference}

Consultez ci-dessous l’identifiant de service et le nombre de méthodes publiques pour la [source indexée](../reference/api-index.mdx). Les rôles, les restrictions de transport et les modules activés déterminent les appels qu’un client peut effectuer. Un administrateur local et un pair enrôlé utilisent des services différents pour examiner un transfert de flux. [Authentification du démon](./daemon.md#auth-flow)

Revérifiez cette page depuis la racine du dépôt du site web, en remplaçant le chemin d’exemple
par votre copie locale du code source d’Omni obtenue séparément :

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

La vérification lit chaque classe de service et ses propres méthodes `@Public` depuis le démon ainsi que le service de santé Titan importé, puis les compare avec le tableau. Consultez les
[instructions de récupération du code source](../community/contributing.md#work-on-the-documentation).

## Index rapide {#quick-index}

| Fichier | Identifiant de service (Netron) | Méthodes | Contrôle de rôle (typique) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | lecture du plan de contrôle (statut) ; administrateur Unix local (adresse de contrôle et publication Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | `viewer` (permissions effectives) + `admin` (comptes) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | `admin` + session humaine active / CLI locale de confiance |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 8 | `viewer` (lecture) + `operator` (modification) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | `admin` |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | mixte (5 allowAnonymous ; 2 authentifiées) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | `viewer` (lecture) + `admin` (modification) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | `viewer` (historique) + `operator` (déploiement/retour arrière) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | `viewer` |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | `viewer` (abonnement, désabonnement, statistiques) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Lectures par `viewer` et modifications d’inventaire par `operator` |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 12 | Les opérateurs prévisualisent les graphes et soumettent des propositions de salle. Les administrateurs gèrent les activations et les livraisons. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | L’administrateur prépare, invite, révoque, livre et vérifie le reçu du contrôleur destinataire. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Identité de service enrôlée et admission de transfert pour la sonde et le reçu du pair. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | `viewer` |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Inventaire par `viewer`, contrôle des conteneurs par `operator`, actions restreintes sur l’hôte et la passerelle |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | `admin` |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | `viewer` pour les requêtes de journaux et les statistiques, `service_role` pour `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Inventaire par `viewer`, opérations de bundle par `operator`, réparation par `admin`, exercices et transitions système |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Chaque opération vérifie son identité enrôlée, sa signature ou sa preuve spécifique à la cérémonie. [Récupération du propriétaire](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | `admin` + session humaine active / CLI locale de confiance |
| `project.rpc-service.ts` | `OmnitronProject` | 82 | Lectures et révisions par `viewer`, démarrages/arrêts par `operator`, gestion par l’administrateur des enregistrements, des rechargements locaux de passerelle et du protocole de destinataire d’identifiants machine |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventaire par `viewer`, prévisualisation des tests, journaux, compilation et attestation par `operator`, nettoyage et contournements par `admin` |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrateur d’instance via le socket Unix local privé. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Actions de salle par `operator`, outils limités au tour et adaptateurs connectés localement. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | `admin` |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Lectures du plan de contrôle, réparation restreinte et opérations d’exercice réservées aux machines |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | `viewer` |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 1 | Statistiques de relais authentifiées |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | `viewer` (lecture) ; `operator`/`admin` (ingestion) |

La participation au cluster est exposée sur les contrôleurs, les workers et les démons autonomes :

| Fichier | Identifiant de service (Netron) | Méthodes | Contrôle de rôle |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | lectures authentifiées et retrait volontaire de l’administrateur |

Ainsi que le superviseur principal :

| Fichier | Identifiant de service | Méthodes | Contrôle de rôle |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | mixte — voir [Démon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Le démon expose sa façade de métriques protégée par rôle et importe le service de santé Titan :

| Fichier | Identifiant de service | Méthodes | Contrôle de rôle |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Lectures `viewer`/plan de contrôle (y compris `getStorageStatus`) ; `flush` par `operator`/plan de contrôle ; `cleanup` et `evictApp` par `admin` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` et `ready` publics, 5 méthodes détaillées nécessitent un accès en lecture au plan de contrôle |

`OmnitronMetrics` requiert une autorisation pour chaque méthode. Utilisez `omnitron doctor` pour vérifier quelles méthodes de diagnostic un démon particulier expose à une connexion non authentifiée. Il signale l’exposition observée sous la forme `auth.anonymous-surface`.

## Convention de nommage {#naming-convention}

La plupart des identifiants de service utilisent la forme PascalCase `Omnitron<Subsystem>` sans
suffixe de version. `Health@1.0.0` fait exception et ne sera pas renommé :
cet identifiant correspond au format versionné propre à Netron, déclaré par
`@omnitron-dev/titan-health` pour chaque application qui importe le
module ; il n’appartient donc pas à Omnitron de le modifier. Interrogez-le avec son suffixe
inclus.

## Ce que liste `availableServices` {#what-availableservices-lists}

Lorsqu’un `query_interface` échoue, le démon journalise les identifiants dont il dispose.
Cette liste est un **sur-ensemble** de cette page : les applications gérées enregistrent
leurs propres services dans le même registre Netron. Une application peut
enregistrer `TransformWorker` aux côtés des services propres au démon.
La présence d’un nom dans cette liste ne prouve pas qu’il s’agit d’un service du démon, et son absence
de cette page ne signifie pas qu’il y a un manque.

Interrogez les services via le mécanisme d’interface standard de Netron :

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

La CLI et l’application web procèdent exactement ainsi en interne. Les interfaces
client typées sont publiées depuis le sous-chemin `@omnitron-dev/omnitron/dto/services`
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`) ; les autres services peuvent être interrogés
sans typage via `queryInterface(serviceId)`.

## Résumé par service {#per-service-summary}

Chaque sous-section énumère les méthodes que vous pouvez appeler directement. Pour connaître
les types complets des paramètres et des retours, reportez-vous à `src/services/<name>.rpc-service.ts`
et aux types `src/shared/dto/` qu’il importe.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Règles d’alerte et distribution pour les seuils définis par l’opérateur (métrique
dépassant une valeur, application ayant planté N fois, etc.).

| Méthode | Effet |
| ------ | ------ |
| `getRules()` | Toutes les règles d’alerte |
| `createRule(...)` | Définir une nouvelle règle |
| `updateRule({id, updates})` | Mettre à jour une règle |
| `deleteRule({id})` | Supprimer une règle |
| `getEvents({ruleId?, status?, limit?})` | Événements d’alertes déclenchées |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Marquer comme acquittée |
| `getActiveAlerts()` | Alertes actuellement actives et non résolues |
| `getSummary()` | Compteurs agrégés (ouvertes / acquittées / résolues) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Authentification des utilisateurs, gestion des sessions, émission de JWT.

| Méthode | Effet |
| ------ | ------ |
| `signIn(credentials)` | Ouvrir une session ; renvoie un JWT et un identifiant de session |
| `validateToken({token})` | Vérifier un JWT ; renvoie les revendications (*claims*) |
| `validateSession({sessionId})` | Vérifier un identifiant de session |
| `refreshSession({sessionId})` | Renouveler l’expiration de la session |
| `signOut({sessionId})` | Fermer la session |
| `getActiveSessions()` | Lister les sessions actives de l’appelant |
| `changePassword({oldPassword, newPassword})` | Changement de mot de passe en libre-service |

`signIn`, `validateToken`, `validateSession`, `refreshSession` et
`signOut` sont toutes marquées `allowAnonymous` (l’identifiant de session ou le jeton fait office
d’identifiant). `getActiveSessions` et `changePassword` sont annotées
`@Public({ auth: true })` — tout appelant authentifié, agissant sur
sa propre identité (sans restriction `admin`).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Sauvegarde, restauration et planification des bases de données.

| Méthode | Effet |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Sauvegarde ponctuelle d’une base de données |
| `createArtifactBackup({project, stack, kind, bucket?})` | Capturer les `storage-objects` (bucket explicite) ou `tor-keys` d’une pile |
| `createAllBackups(...)` | Sauvegarder chaque base de données enregistrée |
| `createFullBackup(...)` | Sauvegarde complète incluant l’état hors base de données |
| `listBackups({database?})` | Lister les sauvegardes disponibles |
| `restoreBackup({backupId, operationId?})` | Restaurer à partir d’une sauvegarde |
| `deleteBackup({backupId})` | Supprimer un fichier de sauvegarde |
| `setSchedule({database, cron})` | Configurer des sauvegardes récurrentes |
| `getSchedule({database})` | Lire la planification actuelle |
| `listSchedules()` | Toutes les planifications configurées |
| `getBackupStatus()` | Budget effectif de transfert de base de données, résultats des planifications, prochaines exécutions et couverture des piles |
| `removeSchedule({database})` | Supprimer une planification |
| `listOperations()` | Reçus de sauvegarde et de restauration en attente, y compris les sauvegardes inconnues examinées |
| `getOperation({id})` | Lire un reçu d’opération conservé, ou `null` s’il est absent |
| `cancelOperation({id, revision})` | Demander l’annulation de la révision exacte de l’opération examinée |
| `reconcileOperation({id, revision})` | Inspecter les preuves d’exécution conservées après perte de possession par le backend ; ne rejoue jamais l’effet |
| `acknowledgeUnknownBackup({id, revision, reason})` | Enregistrer la décision d’un administrateur d’autoriser une nouvelle sauvegarde tout en préservant l’issue inconnue et la restriction de restauration ; disponible depuis la version 0.4.13 |

Piloté par les commandes `omnitron backup`. Les lectures (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) exigent le rôle
`viewer` ; chaque mutation requiert le rôle `admin`.

Un identifiant d’opération désigne une tentative unique ;
le réutiliser n’exécute pas de nouveau la sauvegarde ou la restauration. Lisez le dernier reçu
avant toute annulation ou réconciliation : une révision modifiée est refusée. L’annulation
peut renvoyer `cancelling` ou `unknown` tant que l’achèvement n’est pas confirmé, et n’annule
pas les écritures en base déjà appliquées par une restauration. La réconciliation observe la
ressource d’exécution enregistrée ; elle ne peut pas déduire un succès d’un processus absent ni
rejouer une opération non confirmée. L’examen administratif enregistre l’acteur authentifié
et la révision exacte ; il ne certifie pas une archive et n’arrête pas un exécuteur. Consultez
[l’examen des sauvegardes inconnues](./cli.md#backup-unknown-review) pour l’admission en ligne/hors ligne
et l’exigence d’environnement d’exécution compatible.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Accès de compatibilité aux enregistrements historiques d'opérations par application.

| Méthode | Effet |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Refuse l'opération : utilisez le flux de déploiement par release/stack |
| `rollback({app, deployedBy?})` | Refuse l'opération avant toute mutation ; sélectionnez la release précédente via le flux de stack |
| `getHistory({app?, limit?})` | Enregistrements historiques d'opérations conservés ; les libellés ne constituent pas une preuve d'artefact |
| `listDeployableApps()` | Liste vide : aucun exécuteur d'artefacts par application n'est installé |

Les libellés de stratégie historiques sont conservés en tant que requêtes enregistrées, et non comme preuve d'un déploiement effectif.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Découverte des cibles gérées par Omnitron sur Docker et SSH.

| Méthode | Effet |
| ------ | ------ |
| `discoverContainers()` | Analyser le Docker local |
| `discoverNodes({hosts})` | Analyser les hôtes indiqués via SSH |
| `scanAll()` | Analyse combinée |

Utilisé par `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Bus d'événements inter-processus sur Netron. L'application web s'y abonne pour les mises à jour de l'interface en direct.

| Méthode | Effet |
| ------ | ------ |
| `subscribe({channels, ...})` | Enregistrer un abonné ; retourne `subscriberId` |
| `unsubscribe()` | Supprimer l'abonnement détenu par la connexion appelante |
| `getStats()` | Nombre d'abonnés |

Les trois méthodes acceptent les lecteurs. La publication est interne au démon.

Les constantes de canaux typées et les charges utiles d'événements sont exportées depuis `@omnitron-dev/omnitron/dto/events` (`APP_EVENTS`, `INFRA_EVENTS`, `ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`, `NODE_EVENTS`, `DAEMON_EVENTS`, `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` = `'omnitron:event'`, ainsi que les types `DaemonEvent<T>` et `EventChannel`) :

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

Opérations de flotte multi-nœuds : enregistrement de nœuds, drainage, attribution de rôles.

| Méthode | Effet |
| ------ | ------ |
| `listNodes()` | Tous les nœuds enregistrés |
| `getNode({nodeId})` | Inspecter un nœud |
| `getSummary()` | Santé et décomptes agrégés |
| `registerNode(registration)` | Ajouter un nœud à la flotte |
| `removeNode({nodeId})` | Supprimer |
| `setRole({nodeId, role})` | Promouvoir / rétrograder un nœud |
| `drainNode({nodeId})` | Drainer les charges de travail hors d'un nœud |

Les lectures (`listNodes`, `getNode`, `getSummary`) exigent le rôle `viewer` ; les mutations (`registerNode`, `removeNode`, `setRole`, `drainNode`) exigent le rôle `operator`. L'ordonnanceur enregistre sa disponibilité locale sur son propre enregistrement.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Sondes de santé actives — exécute des vérifications HTTP / TCP / BDD à la demande.

| Méthode | Effet |
| ------ | ------ |
| `checkApp({appName, port?})` | Sonder une application |
| `checkApps()` | Sonder toutes les applications |
| `checkInfrastructure()` | Sonder Postgres / Redis / etc. |
| `checkAll()` | Rapport complet de santé de la plateforme |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inventaire de l'infrastructure provisionnée, contrôle des conteneurs et ingress géré par l'hôte.

| Méthode | Effet |
| ------ | ------ |
| `getState()` | État complet de l'infrastructure (conteneurs, variables d'environnement, réseaux) |
| `listContainers()` | Tous les conteneurs gérés |
| `getConnectionInfo({service})` | Hôte / port / identifiants résolus pour un service logique |
| `getContainerLogs({container, tail?})` | Afficher les dernières lignes de journaux d'un conteneur |
| `startContainer({container})` | Démarrer un conteneur géré |
| `stopContainer({container})` | Arrêter un conteneur géré |
| `removeContainer({container})` | Supprimer un conteneur géré |
| `reviewStack` | Inspecter l'infrastructure d'une stack existante en vue de sa préservation sans la réconcilier |
| `provisionStack` / `inspectHostServices` | Réconcilier ou inspecter l'infrastructure sur l'hôte d'exécution |
| `observeHostStartup` | Interroger les unités hôtes sélectionnées sans lire les lignes de commande, journaux ni identifiants |
| `selectGatewayModule` | Vérifier et sélectionner le module Lua audité sur une passerelle conservée pendant l'arrêt du destinataire |
| `configureHostIngress` / `getHostIngress` | Configurer la propriété de l'ingress ou lire l'état configuré/observé |
| `checkHostIngress` / `validateHostIngress` | Inspecter le changement proposé et valider les entrées de publication |
| `applyHostIngress` / `removeHostIngress` | Publier ou supprimer l'ingress d'un propriétaire avec vérification de génération |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Restaurer un propriétaire ou annuler une reprise à l'aide de la génération attendue |
| `recoverHostIngress` | Récupérer une publication d'ingress interrompue |

Les lecteurs peuvent consulter l'inventaire et les journaux. Le démarrage, l'arrêt et la suppression de conteneurs exigent un opérateur ou un administrateur. Les détails de connexion, le provisionnement, l'inspection de l'hôte et la sélection de passerelle acceptent les opérateurs, les administrateurs et les machines authentifiées. La configuration de l'ingress, l'annulation de reprise et la récupération requièrent `admin` ou `service_role`. Un identifiant de service n'accorde l'accès qu'aux méthodes qui l'acceptent.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Intégration Kubernetes.

| Méthode | Effet |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Lister les pods |
| `getPod({name, namespace?})` | Un pod |
| `deletePod({name, namespace?})` | Supprimer un pod |
| `getPodLogs({name, namespace?, tail?})` | Afficher les derniers journaux |
| `listDeployments({namespace?})` | Lister les déploiements |
| `scaleDeployment({name, replicas, namespace?})` | Mettre à l'échelle |
| `restartDeployment({name, namespace?})` | Redémarrage progressif |
| `listServices({namespace?})` | Lister les services |
| `execInPod({pod, command, namespace?})` | Exécuter une commande dans un pod |

Piloté par `omnitron k8s ...`. Chaque méthode requiert le rôle `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Requêtage et streaming de journaux.

| Méthode | Effet |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtrer les journaux |
| `getLogStats()` | Statistiques de taille et de rotation des journaux par application |
| `getIngestionStats()` | Totaux ingérés / rejetés et profondeur du tampon |
| `streamLogs({app?, level?, search?, tail?, since?})` | Dernières `tail` entrées, de la plus ancienne à la plus récente (100 par défaut) |

`omnitron logs` appelle `queryLogs` ou `streamLogs`. Notez que le filtre plein texte s'appelle `search`, et non `grep`, et que `streamLogs` fonctionne par interrogation ponctuelle (polling) — il retourne une page s'arrêtant à l'instant présent sans maintenir d'abonnement ouvert.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Utilisez `OmnitronNodes` pour vérifier une machine enregistrée, inspecter son historique de santé ou gérer ses logiciels. Consultez [Livraison et récupération Linux](./cluster.md#linux-system-delivery) pour connaître l'ordre des opérations.

| Catégorie de méthodes | Méthodes |
| --------------- | ------- |
| Inventaire | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Vérifications | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Historique | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Divers | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Démon distant | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Maillage et télémétrie | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Réparation historique (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Opérations sur les bundles | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Exercice de livraison d'alertes](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Récupération de stage passif | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Livraison et activation système | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Mises à niveau | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Déploiement du backend géré | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Inclut le mécanisme de barre de disponibilité utilisé par l'application web pour afficher les barres vert/jaune/rouge.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Automatisation Xec et shell, partagée entre Console, CLI et MCP local. À partir d'Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` et les identifiants d'exécution stables générés par l'appelant partagent un même contrat d'exécution durable. Toutes les méthodes requièrent le rôle `admin` ; toute session humaine est revalidée à la frontière du service. Les mutations doivent enregistrer une intention d'audit avant de prendre effet.

| Méthode | Effet |
| ------ | ------ |
| `createPipeline(definition)` | Définir un pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Remplacer conditionnellement la définition examinée, en conservant son identifiant et son historique d'exécution |
| `getPipeline({id})` | Lire un pipeline, sa révision et sa capacité de mise à jour conditionnelle |
| `listPipelines()` | Lister toutes les définitions enregistrées |
| `listWorkspace({project, stack?, limit?})` | Retourner les définitions et les résumés d'exécution historiques pour l'espace de travail sélectionné. Les définitions utilisent leurs cibles actuelles et les exécutions utilisent les cibles enregistrées lors de l'admission. |
| `deletePipeline({id})` | Supprimer un pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Persister une requête stable sans l'exécuter |
| `startRun({runId, expectedDigest, params?})` | Revendiquer une seule fois la requête examinée, ou récupérer son reçu existant |
| `resumeRun({runId, expectedDigest, params?})` | Reprendre au point de contrôle examiné, en préservant le travail accompli et en bloquant les effets incertains |
| `reconcileRun({runId})` | Inspecter les reçus de lancement distants sans déclencher d'exécution, en conservant la convergence cible ou le résultat inconnu |
| `executePipeline({runId, id, expectedRevision, params?})` | Préparer et démarrer via le même contrat à identifiant d'exécution stable |
| `cancelRun({runId})` | Demander l'annulation et attendre la fin de l'exécution détenue |
| `getRunStatus({runId})` | Une exécution avec sorties et diagnostics bornés par étape |
| `listRuns({pipelineId?, limit?})` | Résumés d'historique bornés ; exclut les sorties d'étapes et les paramètres |

Consultez [Automatisation Xec](./automation.md) pour les limites d'exécution, l'examen des révisions, l'annulation et la reprise sur échec. Une étape `kind: "release"` porte un `PipelineReleaseTarget` : projet enregistré, stack, application, identité de l'artefact producteur et point d'entrée compilé relatif au paquet. Le propriétaire résident vérifié fournit l'exécutable. Les enregistrements `PipelineReleaseExecution` par tentative séparent les preuves d'installation et de propriétaire observées de la définition sauvegardée. Consultez [étapes de release épinglées](./automation.md#execute-a-pinned-release). Un processus enfant ne constitue pas un bac à sable pour du code d'agent non fiable.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` est réservée aux administrateurs :
elle capture les déclarations d'amorçage dans des processus enfants bornés et
persiste le dernier instantané réussi. Elle renvoie `refreshed` ainsi que les
`failures` par application, tout en conservant les métadonnées précédentes en
cas d'échec. Les opérations de lecteur `getTopology` et `getTopologyWorkspace`
signalent la source de déclaration, l'heure de capture et les avertissements de
couverture sans importer de code d'amorçage. Consultez
[la couverture des déclarations](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` est une opération de lecteur explicite. Elle compare les hachages et les tailles en octets des archives conservées avec le catalogue de versions, signale les points d'entrée installés modifiés ainsi que les métadonnées de compilation du framework, et ne crée jamais de reçus de lancement. Son équivalent sur nœud, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, accepte les clés d'inventaire canoniques du propriétaire et autorise les lecteurs humains ainsi que les identités de service de cluster authentifiées. Les deux opérations sont en lecture seule, bornées et absentes de l'interrogation d'état. Consultez [les preuves de version](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` est une opération de lecteur. Elle renvoie des
vérifications de prérequis horodatées, les modifications planifiées et la
couverture explicitement non vérifiée sans provisionner ni importer d'amorçages
d'application. Les noms de configuration importés se résolvent vers la même
portée d'exécution que le démarrage ; le rapport conserve les noms publics du
projet et de la pile. Les lecteurs concurrents partagent une même inspection en
cours. Consultez [la préparation avant démarrage](./console.md#stacks).

Le registre des projets et des piles expose les vérifications de version, les opérations sur les comptes, la propriété de l'infrastructure et les reçus de cycle de vie par nœud.

| Catégorie de méthodes | Méthodes |
| --------------------- | -------- |
| Projets | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Applications et topologie du projet | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Espace de travail cible | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Inventaire des piles | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Cycle de vie | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Propriété de l'infrastructure | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Configuration de l'hôte | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Comptes de pile | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Arrêt et reprise sur le destinataire | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Routage et transfert sur le destinataire | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Placement | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Préparation de version | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migration et récupération | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations` |
| Déploiement | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, review? })`
est réservée aux administrateurs. Sans `review`, elle prévisualise un
rechargement local de la passerelle de l'arbre de travail pour une seule
modification `lua/*.lua` entre deux commits Git distincts de 40 caractères par
rapport à l'extraction montée et au conteneur préservé (`operation: 'reload'` ou
`'adopt'`). Le passage du condensat SHA-256 `review` de 64 caractères renvoyé
applique exactement cette transition et audite
`project.infrastructure.reload-gateway` sans enregistrer les chemins locaux, le
contenu des fichiers ni les observations des workers.

`reviewGatewayPreparation` et `retryPublishedApplications` (toutes deux réservées
aux administrateurs) coordonnent la récupération après révision à la suite d'un
refus de téléversement direct sur la passerelle. `reviewGatewayPreparation`
vérifie les deux arborescences d'applications installées, le sélecteur direct,
la génération en service et la preuve de refus sous un bail d'hôte, en renvoyant
`{ gatewayReview }`. Le passage de `gatewayReview` à `retryPublishedApplications`
effectue une unique nouvelle tentative uniquement statique sans réinstaller les
applications, ni modifier le sélecteur, ni recharger la passerelle.

`updateProject({ name, path })` modifie l'emplacement enregistré tout en
conservant le nom du projet, l'historique d'enregistrement, les paramètres de
piles activées et l'espace de noms de l'espace de travail. Le nom de base du
répertoire ne constitue pas une demande de renommage. Arrêtez les piles en cours
d'exécution ou de démarrage avant de déplacer un projet vers un autre répertoire
de version. La configuration est rechargée depuis le nouveau chemin lors du
prochain démarrage. Un chemin rejeté laisse l'enregistrement inchangé. Utilisez
un répertoire de version immuable pour les mises à jour ; un lien symbolique
mutable `current` risque sinon de créer un décalage entre les définitions de
processus et les identités des paquets installés.

Rôles : toutes les lectures (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) exigent
`viewer` ; `startStack`, `stopStack` et `resumeInstalledStack` exigent `operator` ;
les opérations CRUD sur les projets (`addProject`, `updateProject`, `removeProject`)
et les piles (`createStack`, `deleteStack`) exigent `admin`. Les mutations cibles
(`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) requièrent également
`admin`. Elles persistent l'intention cible, et non une configuration de
déploiement exécutable. Consultez le [contrat d'espace de travail](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` et
`stopStack({ project, stack, review?, keepInfrastructure? })` partagent le même
mode booléen strict. Omis ou à `false`, il supprime les conteneurs de la pile
après l'arrêt des applications ; à `true`, il les conserve ainsi que leur
propriété. Les chaînes de caractères, les nombres et `null` ne sont pas valides.
Le mode fait partie du condensat de révision, du plan de nœud et du permis de
cluster signé ; le changer invalide la révision. Un reçu de rétention confirmé
enregistre `keepInfrastructure: true`, `keptContainers` et une liste
`removedContainers` vide. Le champ public `stopOperation.keepInfrastructure`
propage le mode sélectionné à travers les rechargements de page et de backend.
La rétention préserve la sélection de version mais désactive le démarrage
automatique des applications, tout comme un arrêt complet. Elle n'ajoute pas de
chemin d'exécution réservé aux administrateurs et n'accorde pas à un lecteur la
permission d'effectuer des mutations.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD de secrets chiffrés.

| Méthode | Effet |
| ------- | ----- |
| `get({key})` | Déchiffrer et lire un secret |
| `set({key, value})` | Chiffrer et stocker |
| `delete({key})` | Supprimer |
| `list()` | Lister les clés (valeurs masquées) |

Toujours soumise au rôle `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Synchronisation d'état inter-démons (service à service, utilisée en mode
cluster).

| Méthode | Effet |
| ------- | ----- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Extraire les données de synchronisation en attente |
| `issueAlertDrill()` | Mettre en file d'attente un incident de test marqué sur le worker pour le contrôleur authentifié |
| `inspectAlertDrill(ticket)` | Lire les preuves du worker pour le ticket d'origine. Les deux méthodes d'exercice requièrent `service_role`. |
| `ackDrained({ids})` | Acquitter ce que l'appelant a durablement pris en charge |
| `getSyncStatus()` | État actuel de la synchronisation |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Lire une page bornée de métriques historiques conservées ; administrateur ou identité de service |
| `acknowledgeReconciliation({proofs})` | Régler les preuves conservées par rapport aux preuves en base de données liées à la charge utile (identité de service uniquement) |

`drainBuffer` et `readUnverifiedMetrics` acceptent les administrateurs et les machines authentifiées. Seul `service_role` peut acquitter un lot vidé ou régler des preuves historiques. Les administrateurs inspectent et réparent les enregistrements via `OmnitronNodes.reconcileNodeMetrics` sur le contrôleur. L'inspection est le comportement par défaut. Passez `restore: true` pour réparer. Le contrôleur lie chaque lot à sa connexion de nœud authentifiée. Tous les rôles de lecture de la Console ainsi que la machine authentifiée peuvent appeler `getSyncStatus`.

La réplication en production utilise la connexion maillée authentifiée du maître
pour extraire les lots `drainBuffer` de chaque esclave. Le maître ingère un lot
avant d'appeler `ackDrained` ; les entrées en attente restent disponibles pour
de nouvelles tentatives jusqu'à leur acquittement. Les entrées rejetées restent
en attente. Les entrées définitivement écartées sont journalisées en tant
qu'erreurs et acquittées explicitement.

Inspectez les entrées en attente, le dernier acquittement, l'accessibilité des
nœuds et les journaux du maillage lors du diagnostic de la réplication. Une
lecture indisponible correspond à un état inconnu, et non à un arriéré vide.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inventaire de l'hôte.

| Méthode | Effet |
| ------- | ----- |
| `getSnapshot({ fresh? }?)` | Processeur, mémoire, points de montage, interfaces externes, conteneurs et démon en cours d'exécution de l'hôte. Une lecture fraîche attend une collecte partagée lorsque l'instantané en cache a vieilli. |

L'application web l'utilise pour la carte d'informations sur l'hôte.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()` renvoie les statistiques de relais aux lecteurs autorisés et aux pairs machine sur le maître. Les workers utilisent le protocole authentifié `OmnitronSync` pour la réplication des journaux et des métriques. Un contrôleur acquitte les données validées. Consultez [les preuves de réplication](./cluster.md).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Les contrôleurs, les workers et les démons autonomes signalent leur participation. Un contrôleur inscrit signale en plus son bail PostgreSQL.

| Méthode | Effet |
| --- | --- |
| `getClusterState()` | Autorité, raison, époque durable, fraîcheur du bail, leader observé et nombre de pairs |
| `stepDown()` | Rétrograder localement et libérer l'époque de ce contrôleur |
| `isLeader()` | Indique si ce nœud détient un bail frais confirmé |

Toutes les lectures requièrent `viewer`/`operator`/`admin` ou une identité de
service du plan de contrôle. La rétrogradation requiert un administrateur. Les
anciennes méthodes anonymes de vote et de battement de cœur ont été supprimées.
L'observation d'un bail ne constitue pas une barrière d'exclusion pour les
effets distants ; consultez [la coordination de cluster](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Ingestion et interrogation des traces distribuées.

| Méthode | Effet |
| ------- | ----- |
| `ingestSpan(span)` | Envoyer un seul span |
| `ingestBatch({spans})` | En envoyer plusieurs |
| `getTrace({traceId})` | Une trace |
| `queryTraces(filter)` | Filtrer par service / durée / statut / plage temporelle |
| `getServiceMap()` | Topologie dérivée des appels entre services |

## Récapitulatif des rôles d'authentification {#auth-role-recap}

| Rôle        | Membres                            | Capacité typique |
| ----------- | ---------------------------------- | ---------------- |
| `viewer`    | `viewer`, `operator`, `admin`      | Inspection en lecture seule |
| `operator`  | `operator`, `admin`                | Cycle de vie + mise à l'échelle |
| `admin`     | `admin` uniquement                 | Exécution arbitraire, automatisation, SSH, arrêt, secrets, changements de rôle |
| anonyme     | toute personne disposant d'un accès au socket | `ping` et points de terminaison publics de connexion/session |

Les méthodes d'un même service peuvent varier en matière de rôle :
- `OmnitronAuth.signIn` est anonyme ;
  `OmnitronAuth.getActiveSessions` requiert tout appelant authentifié
  (`@Public({ auth: true })`), opérant sur la propre identité de l'appelant
  — sans restriction `admin`.
- `OmnitronProject.listProjects` est accessible à `viewer` ;
  `OmnitronProject.startStack` à `operator` ; `OmnitronProject.deleteStack`
  à `admin`.

## Interroger un service depuis votre code {#querying-a-service-from-your-code}

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
import { createNullLogger } from '@omnitron-dev/titan/module/logger';
import type {
  IProjectRpcService,
  IDaemonService,
} from '@omnitron-dev/omnitron/dto/services';

// `Netron` takes a logger — pass your application's, or
// `createNullLogger()` to discard Netron's own output. `create` also
// starts it, which `connect` requires.
const netron = await Netron.create(createNullLogger());
const peer   = await netron.connect('unix://~/.omnitron/daemon.sock');

const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();

// Services without a published interface are queried untyped:
const deploy = await peer.queryInterface('OmnitronDeploy');
const legacyOperations = await deploy.getHistory({ app: 'sample/test/api', limit: 20 });
```

Le même code fonctionne avec un démon distant en remplaçant simplement l'URL
(`tcp://server:9700`).

### Déclarations d'amorçage en mode requête uniquement — `defineRequestOnly` {#define-request-only}

Lorsqu'un artefact d'amorçage scellé doit accepter des requêtes sur un décalage de port
tout en différant les tâches d'arrière-plan à effets de bord jusqu'à une vérification explicite,
exportez sa définition avec `defineRequestOnly(input, spec)` depuis
`@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Elle
filtre les modules exécutés uniquement en arrière-plan dépourvus de ports d'écoute ou de topologie exposée,
applique `spec.portOffset` et scelle les hooks de cycle de vie afin que les lecteurs de métadonnées et les
propriétaires de processus ordinaires ne puissent pas démarrer accidentellement des workers différés.

## Anti-patrons {#anti-patterns}

- **Appeler des méthodes de mutation sur le plan TCP public sans
  RBAC.** Les méthodes de niveau opérateur modifient l'état de l'application — ne les exposez
  que derrière une authentification appropriée.
- **Effectuer des appels de longue durée en RPC.** Certaines méthodes (déploiement,
  restauration de sauvegarde) peuvent durer plusieurs minutes — privilégiez les schémas de type *fire-and-forget*
  (démarrer l'exécution ; interroger périodiquement le statut) plutôt qu'un appel RPC maintenu ouvert longtemps.
- **Envoyer de la télémétrie non authentifiée au démon.** Les workers gérés conservent les entrées de réplication dans leur boîte d'envoi (*outbox*). Surveillez la livraison via le nœud enregistré et ses accusés de persistance.
- **Traiter `OmnitronSync` comme une API publique.** Il s'agit d'un mécanisme interne de communication
  entre démons. Sa structure peut évoluer d'une version à l'autre sans
  préavis.

## Services de publication et d'audit {#release-and-audit-services}

`OmnitronRelease` fournit `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` et
`deployments`. Les opérateurs peuvent utiliser `previewTests` pour inspecter une sélection de tests à la
révision de projet demandée avant de lancer un build. L'exécution des builds et l'état des artefacts sont distincts de l'historique des
déploiements. Consultez [Publications et vérification](./releases.md) pour le workflow complet.

`OmnitronAudit` expose `available` et `list`, tous deux réservés aux administrateurs.
Vérifiez la disponibilité avant d'interpréter un résultat vide comme la preuve qu'aucune
opération n'a eu lieu. Le journal d'audit enregistre qui a demandé des modifications sur le plan de contrôle
ainsi que leur résultat.

## Administration de la Console et SSH {#console-administration-and-ssh}

`OmnitronAccess` : `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Consultez [Accès à la Console](./access.md) pour les transactions, l'audit et la révocation.

`OmnitronTerminal` : `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Consultez [Espace de travail SSH](./terminal.md) pour la propriété, la vérification d'hôte et les E/S binaires bornées. Ces deux services sont enregistrés sur un nœud maître ; ce ne sont pas des API de gestion des utilisateurs applicatifs.


## Services d'espace de travail de fichiers {#file-workspace-services}

| Fichier | Identifiant du service | Méthodes | Contrôle de rôle |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | administrateur + session humaine active / CLI locale de confiance |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | identité de service maillé authentifiée |

`OmnitronFiles` est l'API d'administration accessible uniquement sur le nœud maître : `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Chaque appel revalide l'autorité humaine ; les mutations et les lectures de contenu exigent une intention d'audit.

`OmnitronFileNode.invoke` s'exécute sur chaque nœud et n'accepte le protocole de fichiers typé v1 que pour les pairs de services authentifiés du plan de contrôle. Il implémente l'accès au système d'exploitation, le *staging* privé et les accusés d'écriture durables. Il ne s'agit pas d'un proxy RPC pour navigateur ou application. Consultez [Espace de travail de fichiers](./files.md).


Les opérations d'arrêt, de reprise, de routage et de transfert destinataires dans `OmnitronProject` n'acceptent qu'un identifiant machine authentifié.
`stopStack` et `resumeInstalledStack` les coordonnent pour le compte d'un opérateur.
Les nœuds vérifient la propriété et l'admission avant d'appliquer un effet. Leurs accusés durables
restent accessibles au contrôleur après une interruption de transport.

## Voir aussi {#see-also}

- [Démon](./daemon.md) — le service `OmnitronDaemon` et le modèle d'authentification
- [Architecture](./architecture.md) — où résident ces services
- [CLI](./cli.md) — la plupart des commandes correspondent directement à une méthode présentée ici
- [Console](./console.md) — l'application web utilise les mêmes services
