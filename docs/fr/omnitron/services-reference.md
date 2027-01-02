---
sidebar_position: 6
id: "fr/omnitron/services-reference"
slug: "/fr/docs/omnitron/services-reference"
title: "Référence des services"
description: "Chaque service RPC exposé par le daemon : noms, méthodes et rôles."
locale: "fr"
canonicalId: "omnitron/services-reference"
canonicalSha256: "96e25077d64ae1e5"
---

# Référence des services {#services-reference}

Consultez ci-dessous l’identifiant de service et le nombre de méthodes publiques pour la [source indexée](../reference/api-index.mdx). Les rôles, les restrictions de transport et les modules activés déterminent les appels qu’un client peut effectuer. Un administrateur local et un pair enrôlé utilisent des services différents pour examiner un transfert de flux. [Authentification du daemon](./daemon.md#auth-flow)

Vérifiez de nouveau cette page depuis la racine du dépôt du site web, en remplaçant le chemin d’exemple
par votre copie locale des sources Omni obtenue séparément :

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

La vérification lit chaque classe de service et ses propres méthodes `@Public` depuis le daemon et le service de santé Titan importé, puis les compare avec le tableau. Consultez les
[instructions de récupération des sources](../community/contributing.md#work-on-the-documentation).

## Index rapide {#quick-index}

| Fichier | Id. de service (Netron) | Méthodes | Contrôle de rôle (typique) |
| ------- | ----------------------- | -------- | -------------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | lecture du plan de contrôle (statut) ; administrateur Unix local (adresse de contrôle et publication de la Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | lecteur (permissions effectives) + administrateur (comptes) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | administrateur + session humaine active / CLI locale de confiance |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | lecteur (lecture + propres accusés de lecture) + opérateur (modification) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | administrateur |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | mixte (5 allowAnonymous ; 2 authentifiées) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | lecteur (lecture) + administrateur (modification) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | lecteur (historique) + opérateur (déploiement/rollback) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | lecteur |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | lecteur (abonnement, désabonnement, statistiques) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Lectures lecteur, inventaire et retenues de placement opérateur (`drainNode`/`resumeNode`), libération hors ligne administrateur |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Les opérateurs prévisualisent les graphes et soumettent des propositions de salle. Les administrateurs gèrent les activations, les livraisons et les accusés de lecture. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | L’administrateur prépare, invite, révoque, livre et vérifie l’accusé de réception du contrôleur destinataire. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Identité de service enrôlée et admission de transfert pour la sonde et l’accusé de réception entre pairs. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | lecteur |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Inventaire lecteur et observations de stockage, contrôle des conteneurs opérateur, admission de stockage du plan de contrôle, actions restreintes sur l’hôte et la passerelle |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | administrateur |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | lecteur pour les requêtes de journaux et les statistiques, `service_role` pour `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 56 | Inventaire lecteur, opérations de bundle opérateur, réparation administrateur, exercices, transitions système et mises à jour de paires de gestionnaire d’utilisateurs Linux |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Chaque opération vérifie son identité enrôlée, sa signature ou sa preuve spécifique à la cérémonie. [Récupération du propriétaire](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | administrateur + session humaine active / CLI locale de confiance |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Lectures lecteur et examens d’arrêt ; cycle de vie opérateur, examens de démarrage et vérifications de release ; l’administrateur gère les enregistrements, les examens d’hôte/migration/placement, les rechargements locaux de passerelle, les migrations de release préparées, les migrations PostgreSQL additives examinées et le protocole de destinataire d’identifiants machine |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventaire lecteur, prévisualisation de test opérateur, journaux, build et attestation, élagage et dérogations administrateur |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrateur d’instance sur le socket Unix local privé. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Actions de salle opérateur, outils limités au tour et adaptateurs connectés localement. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | administrateur |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Lectures du plan de contrôle, réparation restreinte et opérations d’exercice réservées aux machines |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | lecteur |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | lecteur (lecture) ; opérateur/administrateur (ingestion) |

La participation au cluster est exposée sur les contrôleurs, les workers et les daemons autonomes :

| Fichier | Id. de service (Netron) | Méthodes | Contrôle de rôle |
| ------- | ----------------------- | -------- | ---------------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | lectures authentifiées et retrait de l’administrateur |

Plus le superviseur principal :

| Fichier | Id. de service | Méthodes | Contrôle de rôle |
| ------- | -------------- | -------- | ---------------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | mixte — voir [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Le daemon expose sa façade de métriques protégée par rôles et importe le service de santé Titan :

| Fichier | Id. de service | Méthodes | Contrôle de rôle |
| ------- | -------------- | -------- | ---------------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Lectures lecteur/plan de contrôle (y compris `getStorageStatus`) ; `flush` opérateur/plan de contrôle ; `cleanup` et `evictApp` administrateur |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` et `ready` publiques, 5 méthodes détaillées nécessitent un accès en lecture au plan de contrôle |

`OmnitronMetrics` exige une autorisation pour chaque méthode. Utilisez `omnitron doctor` pour vérifier quelles méthodes de diagnostic un daemon donné expose à une connexion non authentifiée. Il signale l’exposition observée sous la forme `auth.anonymous-surface`.

## Convention de nommage {#naming-convention}

La plupart des identifiants de service utilisent la forme PascalCase `Omnitron<Subsystem>` sans
suffixe de version. `Health@1.0.0` fait exception et ne sera pas
renommé : cet identifiant est la forme versionnée propre à Netron, déclarée par
`@omnitron-dev/titan-health` pour chaque application qui importe le
module ; il n’appartient donc pas à omnitron de le modifier. Interrogez-le avec le suffixe
inclus.

## Ce que liste `availableServices` {#what-availableservices-lists}

Lorsqu’un `query_interface` échoue, le daemon journalise les identifiants dont il dispose.
Cette liste est un **sur-ensemble** de cette page : les applications gérées enregistrent
leurs propres services dans le même registre Netron. Une application peut
enregistrer `TransformWorker` aux côtés des propres services du daemon.
La présence d’un nom dans cette liste ne prouve pas qu’il s’agisse d’un service du daemon, et son absence
de cette page ne prouve pas un manque.

Interrogez les services via le mécanisme d’interface standard de Netron :

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

La CLI et l’application web procèdent exactement ainsi en interne. Des interfaces clientes
typées pour les services du daemon sont publiées depuis
`@omnitron-dev/omnitron/dto/services` (notamment `IDaemonService`,
`IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`,
`IOmnitronInfraService`, `IOmnitronDeployService`, `IOmnitronNodesService`,
`IOmnitronReleaseService`, `IOmnitronPipelinesService`, `IOmnitronAlertsService`,
`IOmnitronFleetService`, `IOmnitronMetricsService`, `IOmnitronFlowsService`,
`IOmnitronStudioService`, `IOmnitronFilesService`, `ITelemetryResetService`,
entre autres) ; les services IPC internes privés daemon/guardian sur des sockets Unix
locaux dédiés (`OmnitronBackendControl`, `OmnitronExecution`, `OmnitronSupervisor`,
`OmnitronPreservedDataOwner`) ne sont pas exposés sur le bus public du daemon.

## Résumé par service {#per-service-summary}

Chaque sous-section répertorie les méthodes que vous pouvez appeler directement. Pour connaître les types complets des paramètres et des valeurs de retour, consultez `src/services/<name>.rpc-service.ts` ainsi que les types `src/shared/dto/` qu'il importe.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Règles d'alerte et acheminement pour les seuils définis par l'opérateur (une métrique dépasse une valeur, une application a planté N fois, etc.).

| Méthode | Effet |
| ------- | ----- |
| `getRules()` | Toutes les règles d'alerte |
| `createRule(...)` | Définit une nouvelle règle |
| `updateRule({id, expectedRevision?, ...})` | Modifie partiellement une règle (le paramètre optionnel `expectedRevision` protège contre les modifications concurrentes) |
| `deleteRule({id, expectedRevision?})` | Supprime une règle (`AlertRuleTarget` avec `expectedRevision` optionnel) |
| `getEvents({ruleId?, status?, limit?})` | Événements d'alertes déclenchées |
| `acknowledgeAlert({alertId})` | Marque comme acquittée (l'auteur de l'acquittement est déduit de la session authentifiée) |
| `getActiveAlerts({limit?, inboxFor?})` | Alertes actuellement actives et non résolues (passez `inboxFor` pour projeter l'état de lecture par utilisateur) |
| `markNotificationsRead({inboxFor, ids})` | Persiste les accusés de lecture de la boîte de réception d'alertes par utilisateur (`viewer`+) |
| `getSummary()` | Compteurs agrégés (ouvertes / acquittées / résolues) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Authentification des utilisateurs, gestion des sessions et émission de JWT.

| Méthode | Effet |
| ------- | ----- |
| `signIn(credentials)` | Démarre une session ; renvoie un JWT et un identifiant de session |
| `validateToken({token})` | Vérifie un JWT ; renvoie les revendications (claims) |
| `validateSession({sessionId})` | Vérifie un identifiant de session |
| `refreshSession({sessionId})` | Renouvelle l'expiration de la session |
| `signOut({sessionId})` | Ferme la session |
| `getActiveSessions()` | Liste les sessions actives de l'appelant |
| `changePassword({oldPassword, newPassword})` | Changement de mot de passe en libre-service |

`signIn`, `validateToken`, `validateSession`, `refreshSession` et `signOut` sont toutes marquées `allowAnonymous` (l'identifiant de session ou le jeton fait office d'identifiant d'authentification). `getActiveSessions` et `changePassword` portent `@Public({ auth: true })` : tout appelant authentifié peut les appeler sur sa propre identité (sans restriction au rôle `admin`).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Sauvegarde, restauration et planification des bases de données.

| Méthode | Effet |
| ------- | ----- |
| `createBackup({database, compress?, operationId?})` | Sauvegarde ponctuelle d'une base de données |
| `createArtifactBackup({project, stack, kind, bucket?})` | Capture les `storage-objects` (bucket explicite) ou `tor-keys` d'une pile |
| `createAllBackups(...)` | Sauvegarde toutes les bases de données enregistrées |
| `createFullBackup(...)` | Sauvegarde complète incluant l'état hors base de données |
| `listBackups({database?})` | Liste les sauvegardes disponibles |
| `restoreBackup({backupId, operationId?})` | Restaure à partir d'une sauvegarde |
| `deleteBackup({backupId})` | Supprime un fichier de sauvegarde |
| `setSchedule({database, cron})` | Configure des sauvegardes récurrentes |
| `getSchedule({database})` | Lit la planification actuelle |
| `listSchedules()` | Toutes les planifications configurées |
| `getBackupStatus()` | Budget effectif de transfert de base de données, résultats des planifications, prochaines exécutions et couverture des piles |
| `removeSchedule({database})` | Supprime une planification |
| `listOperations()` | Reçus des opérations de sauvegarde et de restauration en attente, y compris les sauvegardes d'issue inconnue examinées |
| `getOperation({id})` | Lit un reçu d'opération conservé, ou `null` s'il est absent |
| `cancelOperation({id, revision})` | Demande l'annulation de la révision exacte de l'opération examinée |
| `reconcileOperation({id, revision})` | Inspecte les traces d'exécution conservées après la perte de propriété du backend ; ne rejoue jamais l'effet |
| `acknowledgeUnknownBackup({id, revision, reason})` | Enregistre la décision d'un administrateur d'autoriser une nouvelle sauvegarde tout en conservant le résultat inconnu et la restriction de restauration ; disponible à partir de la version 0.4.13 |

Piloté par les commandes `omnitron backup`. Les lectures (`listBackups`, `getSchedule`, `listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) exigent le rôle `viewer` ; toute mutation requiert le rôle `admin`.

Un identifiant d'opération identifie une tentative unique ; sa réutilisation n'exécute pas de nouveau la sauvegarde ni la restauration. Lisez le dernier reçu avant toute annulation ou réconciliation : une révision modifiée est refusée. L'annulation peut renvoyer `cancelling` ou `unknown` tant que la fin de l'opération n'est pas confirmée, et n'annule pas les écritures en base de données déjà appliquées par une restauration. La réconciliation observe la ressource d'exécution enregistrée ; elle ne peut ni déduire un succès de l'absence de processus ni rejouer une opération non confirmée. La revue administrative enregistre l'acteur authentifié et la révision exacte ; elle ne certifie pas une archive et n'arrête pas un exécuteur. Consultez [la revue des sauvegardes d'issue inconnue](./cli.md#backup-unknown-review) pour l'admission en ligne/hors ligne et l'exigence d'un environnement d'exécution compatible.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Accès de compatibilité aux anciens enregistrements d'opérations par application.

| Méthode | Effet |
| ------- | ----- |
| `deployApp({app, version, strategy?, deployedBy?})` | Refuse : utilisez le workflow de déploiement de release/pile |
| `rollback({app, deployedBy?})` | Refuse avant toute mutation ; sélectionnez la release précédente via le workflow de pile |
| `getHistory({app?, limit?})` | Anciens enregistrements d'opérations conservés ; les libellés ne constituent pas une preuve d'artefact |
| `listDeployableApps()` | Liste vide : aucun exécuteur d'artefacts par application n'est installé |

Les libellés de stratégie historiques sont conservés en tant que demandes enregistrées, et non comme preuve d'un déploiement effectif.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Découverte des cibles gérées par Omnitron sur Docker et SSH.

| Méthode | Effet |
| ------- | ----- |
| `discoverContainers()` | Analyse Docker en local |
| `discoverNodes({hosts})` | Analyse les hôtes indiqués via SSH |
| `scanAll()` | Analyse combinée |

Utilisé par `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Bus d'événements inter-processus sur Netron. L'application web s'y abonne pour recevoir les mises à jour d'interface en temps réel.

| Méthode | Effet |
| ------- | ----- |
| `subscribe({channels, ...})` | Enregistre un abonné ; renvoie `subscriberId` |
| `unsubscribe()` | Supprime l'abonnement détenu par la connexion appelante |
| `getStats()` | Nombre d'abonnés |

Ces trois méthodes acceptent les utilisateurs ayant le rôle `viewer`. La publication est interne au démon.

Les constantes de canaux typées et les charges utiles d'événements sont exportées depuis `@omnitron-dev/omnitron/dto/events` (`APP_EVENTS`, `INFRA_EVENTS`, `ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`, `NODE_EVENTS`, `DAEMON_EVENTS` — y compris `DAEMON_EVENTS.INBOX_CHANGED` = `'daemon.inbox_changed'` — `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` = `'omnitron:event'`, ainsi que les types `DaemonEvent<T>` et `EventChannel`) :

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

Opérations de flotte multi-nœuds : enregistrer des nœuds, drainer, définir les rôles.

| Méthode | Effet |
| ------- | ----- |
| `listNodes()` | Tous les nœuds enregistrés |
| `getNode({nodeId})` | Inspecte un nœud |
| `getSummary()` | État de santé et compteurs agrégés |
| `registerNode(registration)` | Ajoute un nœud à la flotte |
| `removeNode({nodeId})` | Supprime un nœud |
| `setRole({nodeId, role})` | Promeut ou rétrograde un nœud |
| `drainNode({nodeId})` | Place un gel de placement de terminaison (`{ success, drainRevision }`) ; les processus en cours d'exécution restent actifs |
| `resumeNode({nodeId, drainRevision})` | Lève un gel de placement lorsque le nœud dispose d'un battement de cœur récent (`<= 30s`) et d'un `drainRevision` correspondant (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Lève un gel de placement sur un nœud hors ligne et le marque comme hors ligne (`admin`) |

Les lectures (`listNodes`, `getNode`, `getSummary`) exigent le rôle `viewer` ; les mises à jour d'inventaire et les gels de placement (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`) exigent `operator` ; `releaseOfflineNode` requiert `admin`. Le planificateur enregistre l'état de vie local sur son propre enregistrement.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Sondes de santé actives — exécute des vérifications HTTP / TCP / BD à la demande.

| Méthode | Effet |
| ------- | ----- |
| `checkApp({appName, port?})` | Sonde une application |
| `checkApps()` | Sonde chaque application |
| `checkInfrastructure()` | Sonde Postgres / Redis / etc. |
| `checkAll()` | Rapport complet sur la santé de la plateforme |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inventaire de l'infrastructure provisionnée, contrôle des conteneurs et ingress détenu par l'hôte.

| Méthode | Effet |
| ------- | ----- |
| `getState()` | État complet de l'infrastructure (conteneurs, environnement, réseaux) |
| `listContainers({owner?}?)` | Tous les conteneurs gérés (filtre `owner` optionnel) |
| `getConnectionInfo({service, project?, stack?})` | Hôte / port / identifiants résolus pour un service logique |
| `getContainerLogs({container, expectedContainerId?, tail?})` | Affiche la fin des journaux d'un conteneur |
| `startContainer({container, expectedContainerId?})` | Démarre un conteneur géré (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | Arrête un conteneur géré (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Supprime un conteneur géré (`ManagedContainerTarget`) |
| `reviewStack` | Inspecte l'infrastructure d'une pile existante en vue de sa préservation sans la réconcilier |
| `provisionStack` / `inspectHostServices` | Réconcilie ou inspecte l'infrastructure sur l'hôte exécutant |
| `observeHostStartup` | Interroge les unités hôtes sélectionnées sans lire les lignes de commande, les journaux ni les identifiants |
| `selectGatewayModule` | Vérifie et sélectionne le module Lua examiné sur une passerelle conservée sous l'arrêt destinataire |
| `configureHostIngress` / `getHostIngress` | Configure la propriété de l'ingress ou lit l'état configuré/observé |
| `checkHostIngress` / `validateHostIngress` | Inspecte la modification proposée et valide les entrées de publication |
| `applyHostIngress` / `removeHostIngress` | Publie ou supprime l'ingress d'un propriétaire avec vérification de génération |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Restaure un propriétaire ou annule une reprise à l'aide de la génération attendue |
| `recoverHostIngress` | Récupère une publication d'ingress interrompue |
| `observeStorage` / `storageActivity` | Lit les marges de stockage locales, les limites de montage (`readyDecline?`) et les réservations de lots de stockage actives ou en pause (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | Inspecte, réserve, soumet et règle les tickets bornés de lots de stockage du contrôleur (`CONTROL_PLANE_ROLES`) ; prend en charge `observedSettlement: true`, la liaison `jobVersion` / `withdrawalDigest` (`outstandingVersionDigest`, `outstandingTopology`, `declined`, `recovered`), le `settleStorage({ ticket, outcome, snapshot?, recovery? })` récent après écriture, et le retrait non réclamé via `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, ticket? })` |

Les utilisateurs ayant le rôle `viewer` peuvent lire l'inventaire et les journaux. Le démarrage, l'arrêt et la suppression de conteneurs requièrent le rôle `operator` ou `admin`. Les informations de connexion, le provisionnement, l'inspection de l'hôte et la sélection de passerelle acceptent les opérateurs, les administrateurs et les machines authentifiées. La configuration de l'ingress, l'annulation de reprise et la récupération requièrent `admin` ou `service_role`. Un identifiant de service n'accorde l'accès qu'aux méthodes qui l'admettent.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Intégration Kubernetes.

| Méthode | Effet |
| ------- | ----- |
| `listPods({namespace?, labelSelector?})` | Lister les pods |
| `getPod({name, namespace?})` | Un seul pod |
| `deletePod({name, namespace?})` | Supprimer le pod |
| `getPodLogs({name, namespace?, tail?})` | Suivre les journaux (`tail`) |
| `listDeployments({namespace?})` | Lister les déploiements |
| `scaleDeployment({name, replicas, namespace?})` | Mettre à l'échelle |
| `restartDeployment({name, namespace?})` | Redémarrage progressif |
| `listServices({namespace?})` | Lister les services |
| `execInPod({pod, command, namespace?})` | Exécuter une commande dans le pod |

Piloté par `omnitron k8s ...`. Chaque méthode requiert le rôle `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Requête et diffusion en continu des journaux.

| Méthode | Effet |
| ------- | ----- |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtrer les journaux |
| `getLogStats()` | Statistiques de taille des journaux et de rotation par application |
| `getIngestionStats()` | Totaux ingérés / abandonnés et profondeur de la mémoire tampon |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | Dernières entrées `tail`, de la plus ancienne à la plus récente (100 par défaut) |
| `readLocalLaunchLogs({handles, ...})` | Paginer les lignes de la base de données `logs` locales au destinataire (`nodeId IS NULL`) pour les handles confirmés et la fenêtre de lancement (`service_role`) |

`omnitron logs` appelle `queryLogs` ou `streamLogs`. Notez que le filtre plein texte est `search`, et non `grep`, et que `streamLogs` fonctionne par interrogation périodique : il renvoie une page se terminant à l'instant présent et ne maintient pas d'abonnement ouvert.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Utilisez `OmnitronNodes` pour vérifier une machine enregistrée, inspecter son historique de santé ou gérer ses logiciels. Consultez [Livraison et récupération Linux](./cluster.md#linux-system-delivery) pour connaître l'ordre des opérations.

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
| [Exercice de livraison d'alertes](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Récupération d'étape passive | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Livraison et activation système | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `completeSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `sealSystemPreparation`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`) |
| Mises à jour de paires de gestionnaire d'utilisateurs (admin) | `inspectUserEnrollment`, `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| Mises à niveau | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Déploiement de backend géré | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` (exposant `preflightSelectionRevision` sur `KernelRolloutTarget`) |

Inclut le mécanisme de barre de disponibilité que l'application web utilise pour tracer les barres de disponibilité vertes, jaunes et rouges.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Automatisation Xec et shell, partagée par Console, la CLI et le serveur MCP local. À partir d'Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` et les identifiants d'exécution stables générés par l'appelant partagent un même contrat d'exécution durable. Toutes les méthodes requièrent le rôle `admin` ; une session humaine est revalidée à la frontière du service. Les mutations doivent enregistrer une intention d'audit avant de prendre effet.

| Méthode | Effet |
| ------- | ----- |
| `createPipeline(definition)` | Définir un pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Remplacer conditionnellement la définition examinée, tout en conservant son identifiant et son historique d'exécution |
| `getPipeline({id, workspace?})` | Lire un pipeline, sa révision et sa capacité de mise à jour conditionnelle |
| `listPipelines(query?)` | Lister les définitions enregistrées (requête facultative de pagination ou de filtrage) |
| `listWorkspace({project, stack?, limit?})` | Renvoyer les définitions et les résumés d'exécution historiques pour l'espace de travail sélectionné. Les définitions utilisent leurs cibles actuelles et les exécutions utilisent les cibles enregistrées lors de l'admission. |
| `deletePipeline({id})` | Supprimer un pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Persister une requête stable sans l'exécuter |
| `startRun({runId, expectedDigest, params?})` | Prendre en charge la requête examinée une seule fois, ou récupérer son reçu existant |
| `resumeRun({runId, expectedDigest, params?})` | Poursuivre le point de contrôle examiné, en préservant le travail accompli et en bloquant les effets incertains |
| `reconcileRun({runId})` | Inspecter les reçus de lancement distants sans répartition, en conservant la convergence cible ou le résultat inconnu |
| `executePipeline({runId, id, expectedRevision, params?})` | Préparer et démarrer via le même contrat d'identifiant d'exécution stable |
| `cancelRun({runId})` | Demander l'annulation et attendre l'exécution détenue |
| `getRunStatus({runId})` | Une exécution avec sorties bornées par étape et diagnostics |
| `listRuns({pipelineId?, limit?})` | Résumés d'historique bornés ; exclut la sortie des étapes et les paramètres |
| `inspectPhysicalRestore({project, stack, ...})` | Inspecter une répétition de restauration physique PostgreSQL et les preuves enregistrées |

Consultez [Automatisation Xec](./automation.md) pour connaître les limites d'exécution, l'examen des révisions, l'annulation et la reprise sur incident. Une étape `kind: "release"` porte une cible `PipelineReleaseTarget` : projet enregistré, pile, application, identité de l'artefact producteur et point d'entrée compilé relatif au paquet. Le propriétaire résident vérifié fournit l'exécutable. Les enregistrements `PipelineReleaseExecution` par tentative conservent les preuves d'installation et de propriétaire observées séparément de la définition enregistrée. Consultez [les étapes de release épinglées](./automation.md#execute-a-pinned-release). Un processus enfant ne constitue pas un bac à sable pour du code d'agent non fiable.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` est réservé aux administrateurs : il capture les déclarations d'amorçage dans des processus enfants bornés et persiste le dernier instantané réussi. Il renvoie `refreshed` ainsi que les `failures` par application, tout en conservant les métadonnées précédentes en cas d'échec. Pour les lecteurs, `getTopology` et `getTopologyWorkspace` signalent la source de déclaration, l'heure de capture et les avertissements de couverture sans importer le code d'amorçage. Voir la [couverture des déclarations](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` est une opération explicite accessible aux lecteurs (`viewer`). Elle compare les hachages et les tailles en octets des archives conservées avec le catalogue des versions, signale les points d'entrée installés modifiés ainsi que les métadonnées de compilation du framework, et ne crée jamais de reçus de lancement. Son équivalent côté nœud, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, accepte les clés d'inventaire canoniques du propriétaire et admet les lecteurs humains ainsi que les identités de service authentifiées du cluster. Tous deux sont en lecture seule, bornés et absents de l'interrogation périodique d'état. Voir les [preuves de version](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` est une opération accessible aux lecteurs (`viewer`). Elle renvoie des vérifications de prérequis horodatées, les changements planifiés et la couverture explicitement non vérifiée sans provisionner ni importer les amorçages applicatifs. Les noms de configuration importés se résolvent vers la même portée d'exécution que le démarrage ; le rapport conserve les noms publics du projet et de la pile. Les lecteurs concurrents partagent une même inspection en cours. Voir l'[état de préparation avant démarrage](./console.md#stacks).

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
| Arrêt et reprise du destinataire | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Routage et transfert du destinataire | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Placement | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Préparation de version | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migration et récupération | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Déploiement | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` et `migrateRelease` (réservés aux administrateurs) examinent et exécutent les migrations locales de version préparées sur les liaisons PostgreSQL conservées avec des registres par programme (rejetés par `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (réservé aux administrateurs) lie des compteurs de tentatives à usage unique côté contrôleur pour une distribution de version reprenable, `checkRelease`/`deployReviewedRelease` acceptent `applicationChange` (`{ add }` ou `{ returnOf }`) sous `infrastructure: 'preserve'`, et `stackMaintenance` prend en outre en charge les actions de maintenance par paire d'utilisateurs examinées `'review' | 'hold' | 'verify' | 'release'` avec `userHold` (renvoyant `UserMaintenanceReceipt` et `holdReview`).

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` est réservé aux administrateurs. Sans `review`, il prévisualise un rechargement de passerelle d'arbre de travail local pour une unique modification `lua/*.lua` entre deux commits Git distincts de 40 caractères par rapport à l'extraction montée et au conteneur préservé (`operation: 'reload'` ou `'adopt'`). Le passage de `retainedStop` (l'UUID v4 en minuscules de l'arrêt `--keep-infrastructure` actuellement terminé sur une pile locale désactivée) examine une passerelle d'extraction à froid sans lancer les applications (`savedStart: null`, `launch: 'separate-review-required'`). Le passage du condensat `review` SHA-256 de 64 caractères renvoyé applique cette transition exacte et audite `project.infrastructure.reload-gateway` (y compris `retainedStop` lorsqu'il est présent) sans enregistrer les chemins locaux, le contenu des fichiers ni les observations des workers.

`reviewGatewayPreparation` et `retryPublishedApplications` (tous deux réservés aux administrateurs) coordonnent la récupération examinée après le refus d'un téléversement direct de passerelle. `reviewGatewayPreparation` vérifie les deux arborescences applicatives installées, le sélecteur direct, la génération en service et la preuve de refus sous un bail d'hôte, en renvoyant `{ gatewayReview }`. Le passage de `gatewayReview` à `retryPublishedApplications` effectue une unique nouvelle tentative uniquement statique sans réinstaller les applications, sans modifier le sélecteur ni recharger la passerelle.

`updateProject({ name, path })` modifie l'emplacement enregistré tout en conservant le nom du projet, l'historique d'enregistrement, les paramètres de piles activées et l'espace de noms de l'espace de travail. Le nom de base du répertoire ne constitue pas une demande de renommage. Arrêtez les piles en cours d'exécution ou de démarrage avant de déplacer un projet vers un autre répertoire de version. La configuration est rechargée depuis le nouveau chemin au démarrage suivant. Un chemin rejeté laisse l'enregistrement inchangé. Utilisez un répertoire de version immuable pour les mises à jour ; un lien symbolique mutable `current` risque autrement de créer un désaccord entre les définitions de processus et les identités des paquets installés.

Rôles : toutes les lectures (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) exigent `viewer` ; `startStack`, `stopStack` et `resumeInstalledStack` exigent `operator` ; les opérations CRUD sur les projets (`addProject`, `updateProject`, `removeProject`) et sur les piles (`createStack`, `deleteStack`) exigent `admin`. Les mutations de cible (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) nécessitent également `admin`. Elles persistent l'intention cible, et non une configuration de déploiement exécutable. Voir le [contrat d'espace de travail](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` et `stopStack({ project, stack, review?, keepInfrastructure? })` partagent le même mode booléen strict. Omis ou défini à `false`, il supprime les conteneurs de la pile après l'arrêt des applications ; à `true`, il les conserve ainsi que leur propriété. Les chaînes de caractères, les nombres et `null` ne sont pas valides. Ce mode fait partie du condensat de révision, du plan de nœud et du permis de cluster signé ; en changer invalide la révision. Un reçu de conservation confirmé enregistre `keepInfrastructure: true`, `keptContainers` et une liste `removedContainers` vide. Le champ public `stopOperation.keepInfrastructure` propage le mode sélectionné à travers les rechargements de page et de backend. La conservation préserve la sélection de version mais désactive le démarrage automatique des applications, tout comme un arrêt complet. Elle n'ajoute pas de chemin d'exécution réservé aux administrateurs et n'accorde pas à un lecteur la permission de muter.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD de secrets chiffrés.

| Méthode | Effet |
| ------- | ----- |
| `get({key})` | Déchiffrer et lire un secret |
| `set({key, value})` | Chiffrer et stocker |
| `delete({key})` | Supprimer |
| `list()` | Lister les clés (valeurs masquées) |
| `generate({key, bytes?, encoding?})` | Générer et stocker un secret aléatoire sans renvoyer son texte en clair |
| `copy({from, to})` | Copier un secret entre des clés du coffre sans exposer son texte en clair |

Toujours soumis au rôle `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Synchronisation d'état inter-démons (service à service, utilisée en mode cluster).

| Méthode | Effet |
| ------- | ----- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Extraire les données de synchronisation en attente |
| `issueAlertDrill()` | Mettre en file d'attente un incident de test marqué sur le worker pour le contrôleur authentifié |
| `inspectAlertDrill(ticket)` | Lire les preuves côté worker pour le ticket d'origine. Les deux méthodes d'exercice exigent `service_role`. |
| `ackDrained({ids, receipt?})` | Acquitter ce que l'appelant a récupéré de manière durable |
| `getSyncStatus()` | État actuel de la synchronisation |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Lire une page bornée de métriques historiques conservées ; administrateur ou identité de service |
| `acknowledgeReconciliation({proofs})` | Régler les preuves conservées par rapport aux preuves de base de données liées à la charge utile (identité de service uniquement) |

`drainBuffer` et `readUnverifiedMetrics` acceptent les administrateurs et les machines authentifiées. Seul `service_role` peut acquitter un lot extrait ou régler des preuves historiques. Les administrateurs inspectent et réparent les enregistrements via `OmnitronNodes.reconcileNodeMetrics` sur le contrôleur. L'inspection est le comportement par défaut. Passez `restore: true` pour effectuer une réparation. Le contrôleur lie chaque lot à sa connexion de nœud authentifiée. Tous les rôles de lecture de la Console et la machine authentifiée peuvent appeler `getSyncStatus`.

La réplication en production utilise la connexion maillée authentifiée du maître pour extraire des lots `drainBuffer` depuis chaque esclave. Le maître ingère un lot avant d'appeler `ackDrained` ; les entrées en attente restent disponibles pour de nouvelles tentatives jusqu'à leur acquittement. Les entrées rejetées restent en attente. Les entrées définitivement écartées sont journalisées comme des erreurs et acquittées explicitement.

Inspectez les entrées en attente, le dernier acquittement, l'accessibilité du nœud et les journaux du maillage lors du diagnostic de la réplication. Une lecture indisponible signifie un état inconnu, et non une file d'attente vide.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inventaire de l'hôte.

| Méthode | Effet |
| ------- | ----- |
| `getSnapshot({ fresh?, section? }?)` | CPU de l'hôte, mémoire, montages, interfaces externes, conteneurs et démon en cours d'exécution. Une lecture fraîche attend une collecte partagée lorsque l'instantané en cache a expiré ; passez `{ fresh: true, section: 'disks' }` pour obtenir un `DiskSnapshot` léger. |

L'application web utilise cette méthode pour la carte d'informations de l'hôte.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Méthode | Rôle | Effet |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Statistiques de relais pour les lecteurs autorisés et les pairs machines sur le nœud maître |
| `previewReset({ scope })` | `admin` | Prévisualiser la taille des tables affectées (`TelemetryResetPreview`) et émettre un UUID de révision à usage unique valable 2 minutes |
| `resetHistory({ scope, review })` | `admin` | Vérifier la révision liée, tronquer la ou les tables sélectionnées et valider le reçu d'audit `telemetry.reset` en une seule transaction (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Rechercher le `TelemetryResetResult` validé (ou `null`) après la perte d'une réponse de confirmation |

Les workers utilisent le protocole authentifié `OmnitronSync` pour la réplication
des journaux et des métriques ; un contrôleur acquitte les données validées (voir
[les preuves de réplication](./cluster.md)).

Les opérations de réinitialisation requièrent un contrôleur PostgreSQL avec le
stockage d'audit activé (les workers/esclaves et les démons SQLite uniquement
les rejettent). Chaque révision est liée aux champs `userId`, `sessionId`,
`scope` (`'metrics' | 'logs' | 'both'`) de l'appelant ainsi qu'à l'identité de
la base de données et de la table (`oid` et `pg_relation_filenode`), expire au
bout de 120 secondes et est consommée avant le début de l'exécution en base de
données.

Les DTO partagés et les gardes de type à l'exécution sont exportés depuis
`@omnitron-dev/omnitron/dto/services` : `ITelemetryResetService`,
`TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`,
`TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`,
`isTelemetryReview`, `isTelemetryResetPreview` et `isTelemetryResetResult`.
Voir [`omnitron telemetry reset`](./cli.md#telemetry-reset) et
[Réinitialiser l'historique de télémétrie](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Les contrôleurs, les workers et les démons autonomes signalent leur participation. Un contrôleur enrôlé signale en plus son bail PostgreSQL.

| Méthode | Effet |
| --- | --- |
| `getClusterState()` | Autorité, motif, époque durable, fraîcheur du bail, leader observé et nombre de pairs |
| `stepDown()` | Rétrograder localement et libérer l'époque de ce contrôleur |
| `isLeader()` | Indique si ce nœud détient un bail frais confirmé |

Toutes les lectures nécessitent un rôle viewer/operator/admin ou une identité de
service du plan de contrôle. La rétrogradation requiert un administrateur. Les
anciennes méthodes anonymes de vote et de battement de cœur ont été supprimées.
L'observation d'un bail ne constitue pas une barrière pour les effets distants ;
voir [la coordination de cluster](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Ingestion et interrogation de traces distribuées.

| Méthode | Effet |
| ------ | ------ |
| `ingestSpan(span)` | Envoyer un seul span |
| `ingestBatch({spans})` | Envoyer plusieurs spans |
| `getTrace({traceId})` | Récupérer une trace |
| `queryTraces(filter)` | Filtrer par service / opération / durée / étiquettes / plage temporelle |
| `getServiceMap()` | Topologie dérivée des appels entre services |

## Récapitulatif des rôles d'authentification {#auth-role-recap}

| Rôle        | Membres                            | Capacité typique |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Inspection en lecture seule |
| `operator`  | `operator`, `admin`                | Cycle de vie et mise à l'échelle |
| `admin`     | `admin` uniquement                 | Exécution arbitraire, automatisation, SSH, arrêt, secrets, changements de rôle |
| anonyme     | toute personne disposant d'un accès socket | `ping` et points d'entrée publics de connexion/session |

Les méthodes d'un même service peuvent avoir des exigences de rôle différentes :
- `OmnitronAuth.signIn` est anonyme ;
  `OmnitronAuth.getActiveSessions` exige tout appelant authentifié
  (`@Public({ auth: true })`) et opère sur l'identité propre de l'appelant
  — sans restriction aux administrateurs.
- `OmnitronProject.listProjects` nécessite `viewer` ;
  `OmnitronProject.startStack` nécessite `operator` ; `OmnitronProject.deleteStack`
  nécessite `admin`.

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

Le même code fonctionne avec un démon distant en modifiant simplement l'URL
(`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` exporte également des
utilitaires partagés du plan de contrôle, notamment `isLostRpcAcknowledgement`
(qui distingue une perte de transport ambiguë d'un rejet RPC confirmé),
`LONG_REQUEST_TIMEOUT`, `FIRST_WRITE_PHYSICAL_TIMEOUT_MS`,
`readSystemSnapshot`, `runtimeRoleVersions`, `defaultProjectStarterNeeds`,
`isProjectStarterNeeds` et `projectStarterOptions`.

### Déclarations d'amorçage en mode requête uniquement — `defineRequestOnly` {#define-request-only}

Lorsqu'un artefact d'amorçage scellé doit accepter des requêtes sur un décalage
de port tout en différant les tâches d'arrière-plan à effets de bord jusqu'à une
vérification explicite, exportez sa définition avec `defineRequestOnly(input, spec)`
depuis `@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Cela
filtre les modules exclusivement d'arrière-plan dépourvus de ports d'écoute ou de
topologie exposée, applique `spec.portOffset` et scelle les hooks de cycle de vie
afin que les lecteurs de métadonnées et les propriétaires de processus ordinaires
ne puissent pas démarrer accidentellement les workers différés.

## Anti-patrons {#anti-patterns}

- **Appeler des méthodes de mutation sur le plan TCP public sans
  RBAC.** Les méthodes de niveau opérateur modifient l'état des applications — ne
  les exposez que derrière une authentification appropriée.
- **Effectuer des appels longs via RPC.** Certaines méthodes (déploiement,
  restauration de sauvegarde) peuvent durer plusieurs minutes — privilégiez les
  schémas « fire-and-forget » (lancer l'exécution, puis interroger l'état) plutôt
  qu'un appel RPC maintenu ouvert.
- **Envoyer de la télémétrie non authentifiée au démon.** Les workers gérés conservent les entrées de réplication dans leur boîte d'envoi. Surveillez la livraison via le nœud enregistré et ses reçus de persistance.
- **Traiter `OmnitronSync` comme une API publique.** Il s'agit de plomberie
  interne entre démons. Sa forme peut évoluer d'une version à l'autre sans
  préavis.

## Services de release et d'audit {#release-and-audit-services}

`OmnitronRelease` fournit `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` et
`deployments`. Les opérateurs peuvent utiliser `previewTests` pour inspecter une
sélection de tests à la révision de projet demandée avant de lancer un build.
`prune` (réservé aux administrateurs) accepte une portée `project` facultative,
protège les sélections de piles actives (`selectedRelease`, `launchConfirmation`,
`deploymentOperation.release`/`rollbackRelease` ainsi que les preuves de workers ou
de consommateurs) en plus de l'historique d'audit, rejette l'ancien paramètre
`apply: true` et exige le condensat hexadécimal de 64 caractères `review` renvoyé
par sa prévisualisation avant de supprimer les artefacts. Dans le magasin de
releases privé par défaut du contrôleur (lorsque `OMNITRON_RELEASES_DIR` n'est
pas défini et qu'aucun build n'est actif ou en file d'attente), les déploiements
d'applications confirmés retirent également automatiquement les archives
d'applications obsolètes non référencées tout en préservant les cibles de
rollback, les chemins de passerelle `statics/`, l'identité du manifeste et les
journaux de préparation (en enregistrant des entrées d'audit
`release.retention.archived` ou `release.retention.deferred`). L'exécution des
builds et l'état des artefacts sont distincts de l'historique de déploiement.
Voir [Releases et vérification](./releases.md) pour le flux de travail.

`OmnitronAudit` expose `available` et `list`, tous deux réservés aux
administrateurs. Vérifiez la disponibilité avant d'interpréter un résultat vide
comme la preuve qu'aucune opération n'a eu lieu. La piste d'audit enregistre qui
a demandé des changements sur le plan de contrôle ainsi que leurs résultats.

## Administration de la Console et SSH {#console-administration-and-ssh}

`OmnitronAccess` : `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Voir [Accès à la Console](./access.md) pour les transactions, l'audit et la révocation.

`OmnitronTerminal` : `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Voir [Espace de travail SSH](./terminal.md) pour la propriété, la vérification d'hôte et les E/S binaires bornées. Ces deux services sont enregistrés sur un nœud maître ; il ne s'agit pas d'API de gestion des utilisateurs applicatifs.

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

| Fichier | Identifiant de service | Méthodes | Contrôle de rôle |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + session humaine active / CLI locale de confiance |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | identité de service maillée authentifiée |

`OmnitronFiles` est l'API d'administration réservée au nœud maître : `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Chaque appel revalide l'autorité humaine ; les mutations et les lectures de contenu exigent une intention d'audit.

`OmnitronFileNode.invoke` s'exécute sur chaque nœud et n'accepte le protocole de fichiers typé v1 que pour les pairs de service authentifiés du plan de contrôle. Il implémente l'accès au système d'exploitation, la mise en zone de transit privée et les reçus d'écriture durables. Il ne s'agit pas d'un proxy RPC pour navigateur ou application. Voir [Espace de travail de fichiers](./files.md).


Les opérations d'arrêt, de reprise, de routage et de transfert côté destinataire dans `OmnitronProject` n'acceptent qu'un identifiant machine authentifié.
`stopStack` et `resumeInstalledStack` les coordonnent pour le compte d'un opérateur.
Les nœuds vérifient la propriété et l'admission avant d'appliquer un effet. Leurs
reçus durables restent accessibles au contrôleur après une interruption de
transport.

`OmnitronProject` coordonne également les migrations PostgreSQL additives révisées
via six méthodes (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), en déléguant le
cloisonnement d'écriture et la persistance durable des résultats au service local
indépendant sur socket Unix `OmnitronPreservedDataOwner` du destinataire
(`serveMigrationDataOwner` depuis `@omnitron-dev/omnitron/recovery-review`).
`OmnitronFlows` expose en outre `markNotificationsRead` (et `inboxFor` sur
`notifications`) aux côtés de `OmnitronAlerts.markNotificationsRead` pour
synchroniser les accusés de lecture de boîte de réception privée sur Netron
(`daemon.inbox_changed`). Les mutations de conteneurs sur `OmnitronInfra` acceptent
`ManagedContainerTarget` (`expectedContainerId`) afin qu'une action obsolète ne
puisse pas agir sur un conteneur recréé. Voir
[Migrations PostgreSQL additives révisées](./migrations.md#reviewed-additive-postgres-migrations).

## Voir aussi {#see-also}

- [Démon](./daemon.md) — le service `OmnitronDaemon` et le modèle d'authentification
- [Architecture](./architecture.md) — où vivent ces services
- [CLI](./cli.md) — la plupart des commandes correspondent directement à une méthode ici
- [Console](./console.md) — l'application web utilise les mêmes services
