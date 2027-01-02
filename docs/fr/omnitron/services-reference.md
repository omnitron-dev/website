---
sidebar_position: 6
id: "fr/omnitron/services-reference"
slug: "/fr/docs/omnitron/services-reference"
title: "Référence des services"
description: "Chaque service RPC exposé par le démon — noms, méthodes et rôles."
locale: "fr"
canonicalId: "omnitron/services-reference"
canonicalSha256: "1d214e0941c95b19"
---

# Référence des services {#services-reference}

Consultez l’identifiant de service et le nombre de méthodes publiques dans la [source indexée](../reference/api-index.mdx) ci-dessous. Les rôles, les restrictions de transport et les modules activés déterminent les appels qu’un client peut effectuer. Un administrateur local et un pair enrôlé utilisent des services différents pour examiner un transfert de flux. [Authentification du démon](./daemon.md#auth-flow)

Revérifiez cette page depuis la racine du dépôt du site web, en remplaçant le chemin d’exemple
par votre extraction source Omni obtenue séparément :

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

La vérification lit chaque classe de service et ses propres méthodes `@Public` depuis le démon et le service de santé Titan importé, puis les compare avec le tableau. Consultez les
[instructions d’extraction des sources](../community/contributing.md#work-on-the-documentation).

## Index rapide {#quick-index}

| Fichier | Identifiant de service (Netron) | Méthodes | Contrôle de rôle (typique) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | lecture du plan de contrôle (statut) ; administrateur Unix local (adresse de contrôle et publication de la Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | lecteur (permissions effectives) + administrateur (comptes) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | administrateur + session humaine active / CLI locale de confiance |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | lecteur (lecture + propres accusés de lecture) + opérateur (mutation) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | administrateur |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | mixte (5 allowAnonymous ; 2 authentifiées) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | lecteur (lecture) + administrateur (mutation) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | lecteur (historique) + opérateur (déploiement/restauration) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | lecteur |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | lecteur (abonnement, désabonnement, statistiques) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Lectures par le lecteur, inventaire et blocages de placement par l’opérateur (`drainNode`/`resumeNode`), libération hors ligne par l’administrateur |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Les opérateurs prévisualisent les graphes et soumettent des propositions de salle. Les administrateurs gèrent les activations, les livraisons et les accusés de lecture. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | L’administrateur prépare, invite, révoque, livre et vérifie l’accusé de réception du contrôleur destinataire. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Identité de service enrôlée et admission de transfert pour la sonde de pair et l’accusé de réception. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | lecteur |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 31 | Inventaire et observations de stockage par le lecteur, contrôle des conteneurs par l’opérateur, admission de stockage du plan de contrôle, gardes de refus/récupération et acquittements de validation, actions restreintes d’hôte et de passerelle |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | administrateur |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | lecteur pour les requêtes de journaux et les statistiques, `service_role` pour `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 59 | Inventaire par le lecteur, opérations de bundle par l’opérateur, réparation par l’administrateur, exercices, installation initiale Linux propre, transitions système, revalidation de préparation et mises à jour de paires utilisateur-gestionnaire Linux |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Chaque opération vérifie son identité enrôlée, sa signature ou une preuve spécifique à la cérémonie. [Récupération du propriétaire](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | administrateur + session humaine active / CLI locale de confiance |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Lectures et revues d’arrêt par le lecteur ; cycle de vie, revues de démarrage et vérifications de version par l’opérateur ; l’administrateur gère les enregistrements, les revues d’hôte/migration/placement, les rechargements de passerelle locale, les migrations de version préparées, les migrations PostgreSQL additives examinées et le protocole de destinataire d’identifiants machine |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventaire par le lecteur, prévisualisation des tests, journaux, compilation et attestation par l’opérateur, élagage et dérogations par l’administrateur |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrateur de l’instance sur le socket Unix local privé. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Actions de salle par l’opérateur, outils limités au tour et adaptateurs connectés localement. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | administrateur |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Lectures du plan de contrôle, réparation restreinte et opérations d’exercice réservées aux machines |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | lecteur |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | lecteur (lecture) ; opérateur/administrateur (ingestion) |

La participation au cluster est exposée sur les contrôleurs, les workers et les démons autonomes :

| Fichier | Identifiant de service (Netron) | Méthodes | Contrôle de rôle |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | lectures authentifiées et retrait volontaire de l’administrateur |

Ainsi que le superviseur principal :

| Fichier | Identifiant de service | Méthodes | Contrôle de rôle |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | mixte — voir [Démon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Le démon expose sa façade de métriques protégée par rôles et importe le service de santé Titan :

| Fichier | Identifiant de service | Méthodes | Contrôle de rôle |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Lectures lecteur/plan de contrôle (y compris `getStorageStatus`) ; `flush` opérateur/plan de contrôle ; `cleanup` et `evictApp` administrateur |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` et `ready` publics, les 5 méthodes détaillées exigent un accès en lecture au plan de contrôle |

`OmnitronMetrics` exige une autorisation pour chaque méthode. Utilisez `omnitron doctor` pour vérifier quelles méthodes de diagnostic un démon particulier expose à une connexion non authentifiée. Il signale l’exposition observée sous la forme `auth.anonymous-surface`.

## Convention de nommage {#naming-convention}

La plupart des identifiants de service utilisent la forme PascalCase `Omnitron<Subsystem>` sans
suffixe de version. `Health@1.0.0` fait exception, et il ne sera pas
renommé : cet identifiant correspond à la forme versionnée propre à Netron, déclarée par
`@omnitron-dev/titan-health` pour chaque application qui importe le
module, il n’appartient donc pas à Omnitron de le modifier. Interrogez-le avec le suffixe
inclus.

## Ce que liste `availableServices` {#what-availableservices-lists}

Lorsqu’un `query_interface` échoue, le démon journalise les identifiants dont il dispose.
Cette liste est un **sur-ensemble** de cette page : les applications gérées enregistrent
leurs propres services dans le même registre Netron. Une application peut
enregistrer `TransformWorker` aux côtés des propres services du démon.
La présence d’un nom dans cette liste ne prouve pas qu’il s’agit d’un service du démon, et son absence
de cette page ne prouve pas un manque.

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
entre autres) ; les services IPC internes privés du démon et du gardien sur des sockets Unix
locaux dédiés (`OmnitronBackendControl`, `OmnitronExecution`, `OmnitronSupervisor`,
`OmnitronPreservedDataOwner`) ne sont pas exposés sur le bus public du démon.

## Résumé par service {#per-service-summary}

Chaque sous-section énumère les méthodes que vous pouvez appeler directement. Pour les types complets des paramètres et des valeurs de retour, consultez `src/services/<name>.rpc-service.ts` ainsi que les types `src/shared/dto/` qu'il importe.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Règles d'alerte et diffusion pour les seuils définis par l'opérateur (une métrique dépasse une valeur, une application a planté N fois, etc.).

| Méthode | Effet |
| ------ | ------ |
| `getRules()` | Toutes les règles d'alerte |
| `createRule(...)` | Définir une nouvelle règle |
| `updateRule({id, expectedRevision?, ...})` | Modifier une règle (le paramètre optionnel `expectedRevision` protège contre les modifications concurrentes) |
| `deleteRule({id, expectedRevision?})` | Supprimer une règle (`AlertRuleTarget` avec `expectedRevision` optionnel) |
| `getEvents({ruleId?, status?, limit?})` | Événements d'alertes déclenchées |
| `acknowledgeAlert({alertId})` | Marquer comme acquittée (l'auteur de l'acquittement est déduit de la session authentifiée) |
| `getActiveAlerts({limit?, inboxFor?})` | Alertes actuellement actives et non résolues (passez `inboxFor` pour projeter l'état de lecture par utilisateur) |
| `markNotificationsRead({inboxFor, ids})` | Enregistrer les accusés de lecture de la boîte de réception des alertes par utilisateur (`viewer`+) |
| `getSummary()` | Compteurs agrégés (ouvertes / acquittées / résolues) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Authentification des utilisateurs, gestion des sessions, émission de JWT.

| Méthode | Effet |
| ------ | ------ |
| `signIn(credentials)` | Démarrer une session ; renvoie le JWT et l'identifiant de session |
| `validateToken({token})` | Vérifier un JWT ; renvoie les revendications (claims) |
| `validateSession({sessionId})` | Vérifier un identifiant de session |
| `refreshSession({sessionId})` | Renouveler l'expiration de la session |
| `signOut({sessionId})` | Fermer la session |
| `getActiveSessions()` | Lister les sessions actives de l'appelant |
| `changePassword({oldPassword, newPassword})` | Changement de mot de passe en libre-service |

`signIn`, `validateToken`, `validateSession`, `refreshSession` et `signOut` sont toutes marquées `allowAnonymous` (l'identifiant de session ou le jeton constitue l'identifiant d'authentification). `getActiveSessions` et `changePassword` sont annotées `@Public({ auth: true })` — tout appelant authentifié peut les invoquer, en opérant sur sa propre identité (sans restriction au rôle administrateur).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Sauvegarde, restauration et planification de bases de données.

| Méthode | Effet |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Sauvegarde ponctuelle d'une base de données |
| `createArtifactBackup({project, stack, kind, bucket?})` | Capturer les `storage-objects` (bucket explicite) ou les `tor-keys` d'une stack |
| `createAllBackups(...)` | Sauvegarder toutes les bases de données enregistrées |
| `createFullBackup(...)` | Sauvegarde complète incluant l'état hors base de données |
| `listBackups({database?})` | Lister les sauvegardes disponibles |
| `restoreBackup({backupId, operationId?})` | Restaurer à partir d'une sauvegarde |
| `deleteBackup({backupId})` | Supprimer un fichier de sauvegarde |
| `setSchedule({database, cron})` | Configurer des sauvegardes récurrentes |
| `getSchedule({database})` | Lire la planification actuelle |
| `listSchedules()` | Toutes les planifications configurées |
| `getBackupStatus()` | Budget effectif de transfert des bases de données, résultats des planifications, prochaines exécutions et couverture des stacks |
| `removeSchedule({database})` | Supprimer une planification |
| `listOperations()` | Reçus des opérations de sauvegarde et de restauration en attente, y compris les sauvegardes inconnues examinées |
| `getOperation({id})` | Lire un reçu d'opération conservé, ou `null` s'il est absent |
| `cancelOperation({id, revision})` | Demander l'annulation de la révision exacte de l'opération examinée |
| `reconcileOperation({id, revision})` | Inspecter les preuves d'exécution conservées après perte de possession par le backend ; ne rejoue jamais l'effet |
| `acknowledgeUnknownBackup({id, revision, reason})` | Enregistrer la décision d'un administrateur d'autoriser une nouvelle sauvegarde tout en conservant le résultat inconnu et la restriction de restauration ; disponible à partir de la version 0.4.13 |

Piloté par les commandes `omnitron backup`. Les lectures (`listBackups`, `getSchedule`, `listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) exigent le rôle `viewer` ; toute mutation requiert le rôle `admin`.

Un identifiant d'opération désigne une tentative unique ; sa réutilisation n'exécute pas de nouveau la sauvegarde ou la restauration. Lisez le dernier reçu avant toute annulation ou réconciliation : une révision modifiée est refusée. L'annulation peut renvoyer `cancelling` ou `unknown` tant que l'achèvement n'est pas confirmé, et n'annule pas les écritures en base de données déjà appliquées par une restauration. La réconciliation observe la ressource d'exécution enregistrée ; elle ne peut pas déduire un succès à partir d'un processus absent ni rejouer une opération non confirmée. L'examen administratif enregistre l'acteur authentifié et la révision exacte ; il ne certifie pas une archive et n'arrête pas un exécuteur. Consultez [l'examen des sauvegardes inconnues](./cli.md#backup-unknown-review) pour l'admission en ligne/hors ligne et l'exigence d'environnement d'exécution compatible.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Accès de compatibilité aux anciens enregistrements d'opérations par application.

| Méthode | Effet |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Refuse : utilisez le workflow de déploiement de release/stack |
| `rollback({app, deployedBy?})` | Refuse avant toute mutation ; sélectionnez la release précédente via le workflow de stack |
| `getHistory({app?, limit?})` | Anciens enregistrements d'opérations conservés ; les libellés ne constituent pas une preuve d'artefact |
| `listDeployableApps()` | Liste vide : aucun exécuteur d'artefacts par application n'est installé |

Les libellés de stratégie historiques sont conservés en tant que requêtes enregistrées, et non comme preuve d'un déploiement effectif.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Découverte des cibles gérées par Omnitron via Docker et SSH.

| Méthode | Effet |
| ------ | ------ |
| `discoverContainers()` | Analyser Docker en local |
| `discoverNodes({hosts})` | Analyser via SSH les hôtes spécifiés |
| `scanAll()` | Analyse combinée |

Utilisé par `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Bus d'événements inter-processus sur Netron. L'application web s'y abonne pour les mises à jour en direct de l'interface.

| Méthode | Effet |
| ------ | ------ |
| `subscribe({channels, ...})` | Enregistrer un abonné ; renvoie `subscriberId` |
| `unsubscribe()` | Supprimer l'abonnement appartenant à la connexion appelante |
| `getStats()` | Nombre d'abonnés |

Ces trois méthodes acceptent les utilisateurs ayant le rôle `viewer`. La publication est interne au démon.

Les constantes de canaux typées et les charges utiles d'événements sont exportées depuis `@omnitron-dev/omnitron/dto/events` (`APP_EVENTS`, `INFRA_EVENTS`, `ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`, `NODE_EVENTS`, `DAEMON_EVENTS` — incluant `DAEMON_EVENTS.INBOX_CHANGED` = `'daemon.inbox_changed'` — `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` = `'omnitron:event'`, ainsi que les types `DaemonEvent<T>` et `EventChannel`) :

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

Opérations de flotte multi-nœuds : enregistrement des nœuds, drainage, définition des rôles.

| Méthode | Effet |
| ------ | ------ |
| `listNodes()` | Tous les nœuds enregistrés |
| `getNode({nodeId})` | Inspecter un nœud |
| `getSummary()` | État de santé et compteurs agrégés |
| `registerNode(registration)` | Ajouter un nœud à la flotte |
| `removeNode({nodeId})` | Supprimer un nœud |
| `setRole({nodeId, role})` | Promouvoir / rétrograder un nœud |
| `drainNode({nodeId})` | Poser un blocage de placement sur les points de terminaison (`{ success, drainRevision }`) ; les processus en cours restent actifs |
| `resumeNode({nodeId, drainRevision})` | Lever un blocage de placement lorsque le nœud dispose d'un battement de cœur (heartbeat) récent (`<= 30s`) et d'une valeur `drainRevision` correspondante (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Lever un blocage de placement sur un nœud hors ligne et le marquer comme hors ligne (`admin`) |

Les lectures (`listNodes`, `getNode`, `getSummary`) exigent le rôle `viewer` ; les mises à jour d'inventaire et blocages de placement (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`) exigent `operator` ; `releaseOfflineNode` requiert `admin`. Le planificateur enregistre sa disponibilité locale auprès de son propre enregistrement.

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
| `getState()` | État complet de l'infrastructure (conteneurs, environnement, réseaux) |
| `listContainers({owner?}?)` | Tous les conteneurs gérés (filtre optionnel `owner`) |
| `getConnectionInfo({service, project?, stack?})` | Hôte / port / identifiants résolus pour un service logique |
| `getContainerLogs({container, expectedContainerId?, tail?})` | Afficher les dernières lignes des journaux d'un conteneur |
| `startContainer({container, expectedContainerId?})` | Démarrer un conteneur géré (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | Arrêter un conteneur géré (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Supprimer un conteneur géré (`ManagedContainerTarget`) |
| `reviewStack` | Inspecter l'infrastructure d'une stack existante en vue de sa préservation sans la réconcilier |
| `provisionStack` / `inspectHostServices` | Réconcilier ou inspecter l'infrastructure sur l'hôte d'exécution |
| `observeHostStartup` | Interroger les unités hôtes sélectionnées sans lire les lignes de commande, les journaux ni les identifiants |
| `selectGatewayModule` | Vérifier et sélectionner le module Lua examiné sur une passerelle conservée sous l'arrêt du destinataire |
| `configureHostIngress` / `getHostIngress` | Configurer la propriété de l'ingress ou lire l'état configuré/observé |
| `checkHostIngress` / `validateHostIngress` | Inspecter la modification proposée et valider les entrées de publication |
| `applyHostIngress` / `removeHostIngress` | Publier ou supprimer l'ingress d'un propriétaire avec vérifications de génération |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Restaurer un propriétaire ou annuler une reprise à l'aide de la génération attendue |
| `recoverHostIngress` | Récupérer une publication d'ingress interrompue |
| `observeStorage` / `storageActivity` | Lire les marges de stockage locales, les limites de montage (`readyDecline?`, `commitReceipts?`) et les réservations de lots de stockage actives/en pause (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `guardStorageDecline` / `guardStorageRecovery` / `readStorageRecovery` / `reserveStorage` / `submitStorage` / `settleStorage` / `acknowledgeStorageCommit` | Inspecter, protéger les refus non approuvés ou les sessions de récupération exclusives, réserver, soumettre, régler et acquitter les reçus de validation conservés pour les tickets de lots de stockage bornés du contrôleur (`CONTROL_PLANE_ROLES`) ; `storageStatus(scope)` accepte les paramètres optionnels `declineId`, `headroom`, `commitKey` et `commitSuccessor` (`StorageStatusRequest`) et renvoie `headroom`, `declineCheck`, `declineGuard`, `lastDeclineGuard`, `declineAfterMs`, `recoveryPermitDigest`, `recoveryAcquiredMs`, `outstandingRetainCommit` et `commitReceipt` ; `guardStorageDecline` empêche un contrôleur obsolète d'accepter une seconde écriture après un refus non approuvé ; `guardStorageRecovery` / `readStorageRecovery` attribuent et libèrent une session de récupération successeur par portée ; `acknowledgeStorageCommit` libère un emplacement de règlement conservé avec `retainCommit: true` après confirmation locale ; prend en charge `observedSettlement: true`, la liaison `jobVersion` / `withdrawalDigest` (`outstandingVersionDigest`, `outstandingTopology`, `declined`, `recovered`), `settleStorage({ ticket, outcome, snapshot?, recovery? })` juste après écriture, et le retrait non réclamé via `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })` |

Les utilisateurs disposant du rôle viewer peuvent lire l'inventaire et les journaux. Le démarrage, l'arrêt et la suppression de conteneurs requièrent le rôle operator ou administrator. Les détails de connexion, le provisionnement, l'inspection de l'hôte et la sélection de passerelle acceptent les opérateurs, les administrateurs et les machines authentifiées. La configuration de l'ingress, l'annulation de reprise et la récupération requièrent `admin` ou `service_role`. Un identifiant de service n'accorde l'accès qu'aux méthodes qui l'admettent.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Intégration Kubernetes.

| Méthode | Effet |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Lister les pods |
| `getPod({name, namespace?})` | Récupérer un pod |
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
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtrer les journaux |
| `getLogStats()` | Taille des journaux et statistiques de rotation par application |
| `getIngestionStats()` | Totaux ingérés / abandonnés et profondeur du tampon |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | Les `tail` dernières entrées, de la plus ancienne à la plus récente (100 par défaut) |
| `readLocalLaunchLogs({handles, ...})` | Paginer les lignes locales au destinataire dans la base de données `logs` (`nodeId IS NULL`) pour les handles confirmés et la fenêtre de lancement (`service_role`) |

`omnitron logs` appelle `queryLogs` ou `streamLogs`. Notez que le
filtre plein texte est `search`, et non `grep`, et que `streamLogs` repose sur une
interrogation périodique (polling) : il renvoie une page s'arrêtant à l'instant présent sans maintenir de
souscription ouverte.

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
| Récupération d'étape passive | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Installation Linux initiale (admin) | `installInitialNode({nodeId, id})`, `getInitialNodeInstall({nodeId})` (`InitialNodeInstall` ; nécessite un build de contrôleur propre et audite `node.initial.<phase>`) |
| Livraison et activation système | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `completeSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `sealSystemPreparation`, `revalidateSystemPreparation`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`) |
| Mises à jour de paires de gestionnaire d'utilisateurs (admin) | `inspectUserEnrollment`, `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| Mises à niveau | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Déploiement du backend géré | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` (exposant `preflightSelectionRevision` sur `KernelRolloutTarget`) |

Inclut la logique de barre de disponibilité que l'application web utilise pour tracer
les barres de disponibilité vertes, jaunes et rouges.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Automatisation Xec et shell, partagée par Console, la CLI et le serveur MCP local. À partir d'Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` et les identifiants d'exécution stables générés par l'appelant partagent un même contrat d'exécution durable. Toutes les méthodes requièrent le rôle `admin` ; toute session humaine est revalidée à la frontière du service. Les mutations doivent enregistrer une intention d'audit avant de prendre effet.

| Méthode | Effet |
| ------ | ------ |
| `createPipeline(definition)` | Définir un pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Remplacer conditionnellement la définition examinée, tout en conservant son identifiant et son historique d'exécution |
| `getPipeline({id, workspace?})` | Lire un pipeline, sa révision et sa capacité de mise à jour conditionnelle |
| `listPipelines(query?)` | Lister les définitions enregistrées (requête optionnelle de pagination et de filtrage) |
| `listWorkspace({project, stack?, limit?})` | Renvoyer les définitions et les résumés d'historique d'exécution pour l'espace de travail sélectionné. Les définitions utilisent leurs cibles actuelles et les exécutions utilisent les cibles enregistrées lors de l'admission. |
| `deletePipeline({id})` | Supprimer un pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Persister une requête stable sans l'exécuter |
| `startRun({runId, expectedDigest, params?})` | Prendre en charge une seule fois la requête examinée, ou récupérer son reçu existant |
| `resumeRun({runId, expectedDigest, params?})` | Poursuivre le point de contrôle examiné, en préservant le travail accompli et en bloquant les effets incertains |
| `reconcileRun({runId})` | Inspecter les reçus de lancement distants sans déclencher d'envoi, en conservant la convergence de cible ou un résultat inconnu |
| `executePipeline({runId, id, expectedRevision, params?})` | Préparer et démarrer via le même contrat d'identifiant d'exécution stable |
| `cancelRun({runId})` | Demander l'annulation et attendre l'exécution détenue, en renvoyant `{ success, status?, unconfirmed? }` |
| `getRunStatus({runId})` | Une exécution avec une sortie bornée par étape, `remoteOutcome?: 'completed' \| 'unconfirmed'` et des diagnostics |
| `listRuns({pipelineId?, limit?})` | Résumés d'historique bornés ; exclut les sorties d'étapes et les paramètres |
| `inspectPhysicalRestore({project, stack, ...})` | Inspecter une répétition de restauration physique PostgreSQL et ses preuves enregistrées |

Consultez [Automatisation Xec](./automation.md) pour les limites d'exécution, l'examen des révisions, l'annulation et la reprise sur erreur. Une étape `kind: "release"` porte un `PipelineReleaseTarget` : projet enregistré, pile, application, identité de l'artefact producteur et point d'entrée compilé relatif au paquet. Le propriétaire résident vérifié fournit l'exécutable. Les enregistrements `PipelineReleaseExecution` par tentative conservent les preuves d'installation et de propriétaire observées séparément de la définition enregistrée. Consultez [étapes de release épinglées](./automation.md#execute-a-pinned-release). Un processus fils ne constitue pas un bac à sable pour du code d'agent non fiable.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` est réservée aux administrateurs : elle
capture les déclarations d'amorçage dans des processus enfants bornés et conserve le
dernier instantané réussi. Elle renvoie `refreshed` ainsi que `failures` par
application, tout en conservant les métadonnées précédentes en cas d'échec. Les méthodes
de consultation `getTopology` et `getTopologyWorkspace` signalent la source de
déclaration, l'heure de capture et les avertissements de couverture sans importer de code
d'amorçage. Voir [couverture des déclarations](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` est une opération de consultation explicite. Elle compare les hachages et les tailles en octets des archives conservées avec le catalogue des versions, signale les points d'entrée installés modifiés ainsi que les métadonnées de build du framework, et ne crée jamais de reçus de lancement. Son équivalent côté nœud, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, accepte des clés d'inventaire canoniques du propriétaire et autorise les lecteurs humains ainsi que les identités de service de cluster authentifiées. Les deux opérations sont en lecture seule, bornées et exclues de l'interrogation périodique d'état. Voir [preuves de version](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` est une opération de consultation. Elle renvoie des
vérifications de prérequis horodatées, les changements planifiés et la couverture
explicitement non vérifiée sans provisionner ni importer les amorçages d'application. Les
noms de configuration importés sont résolus vers la même portée d'exécution que Start ; le
rapport conserve les noms publics du projet et de la pile. Les lecteurs concurrents
partagent une inspection en cours. Voir [état de préparation avant le démarrage](./console.md#stacks).

Le registre des projets et des piles expose les vérifications de version, les opérations sur les comptes, la propriété de l'infrastructure et les reçus de cycle de vie par nœud.

| Catégorie de méthodes | Méthodes |
| --------------------- | -------- |
| Projets | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Applications de projet et topologie | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Espace de travail cible | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Inventaire des piles | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Cycle de vie | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Propriété de l'infrastructure | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Configuration de l'hôte | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Comptes de pile | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Arrêt et reprise du destinataire | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Routage et transfert du destinataire | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Placement | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Préparation des versions | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migration et reprise | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Déploiement | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` et `migrateRelease` (réservées aux administrateurs) révisent et exécutent les migrations de version locales préparées sur les liaisons PostgreSQL conservées avec des registres par programme (rejetés par `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (réservée aux administrateurs) associe des compteurs de tentatives de contrôleur à usage unique pour l'envoi de version pouvant être repris, `checkRelease`/`deployReviewedRelease` acceptent `applicationChange` (`{ add }` ou `{ returnOf }`) sous `infrastructure: 'preserve'`, et `stackMaintenance` prend également en charge les actions de maintenance révisées par paire d'utilisateurs `'review' | 'hold' | 'verify' | 'release'` avec `userHold` (renvoyant `UserMaintenanceReceipt` et `holdReview`).

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
est réservée aux administrateurs. Sans `review`, elle prévisualise un rechargement de la
passerelle de l'arbre de travail local pour une seule modification `lua/*.lua` entre deux
commits Git distincts de 40 caractères par rapport au checkout monté et au conteneur
préservé (`operation: 'reload'` ou `'adopt'`). Le passage de `retainedStop` (l'UUID v4 en
minuscules de l'arrêt `--keep-infrastructure` actuellement terminé sur une pile locale
désactivée) révise une passerelle de checkout à froid sans lancer d'applications
(`savedStart: null`, `launch: 'separate-review-required'`). Le passage du condensat
SHA-256 `review` de 64 caractères renvoyé applique cette transition exacte et audite
`project.infrastructure.reload-gateway` (y compris `retainedStop` lorsqu'il est présent)
sans enregistrer les chemins locaux, le contenu des fichiers ni les observations des
workers.

`reviewGatewayPreparation` et `retryPublishedApplications` (toutes deux réservées aux
administrateurs) coordonnent la reprise révisée après le refus d'un téléversement direct
vers la passerelle. `reviewGatewayPreparation` vérifie les deux arborescences
d'applications installées, le sélecteur direct, la génération en service et la preuve de
refus sous un bail d'hôte, et renvoie `{ gatewayReview }`. Le passage de `gatewayReview`
à `retryPublishedApplications` effectue une unique nouvelle tentative purement statique
sans réinstaller les applications, modifier le sélecteur ni recharger la passerelle.

`updateProject({ name, path })` modifie l'emplacement enregistré tout en conservant le nom
du projet, l'historique d'enregistrement, les paramètres des piles activées et l'espace
de noms de l'espace de travail. Le nom de base du répertoire ne constitue pas une demande
de renommage. Arrêtez les piles en cours d'exécution ou de démarrage avant de déplacer un
projet vers un autre répertoire de version. La configuration est rechargée depuis le
nouveau chemin lors du démarrage suivant. Un chemin rejeté laisse l'enregistrement
inchangé. Utilisez un répertoire de version immuable pour les mises à jour ; un lien
symbolique mutable `current` pourrait sinon créer une divergence entre les définitions de
processus et les identités des paquets installés.

Rôles : toutes les lectures (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) exigent
`viewer` ; `startStack`, `stopStack` et `resumeInstalledStack` exigent `operator` ; le
CRUD de projet (`addProject`, `updateProject`, `removeProject`) et le CRUD de pile
(`createStack`, `deleteStack`) exigent `admin`. Les mutations cibles
(`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) nécessitent également
`admin`. Elles enregistrent l'intention cible, et non une configuration de déploiement
exécutable. Voir le [contrat d'espace de travail](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` et
`stopStack({ project, stack, review?, keepInfrastructure? })` partagent le même mode
booléen strict. Omis ou à `false`, il supprime les conteneurs de la pile après l'arrêt
des applications ; à `true`, il les conserve ainsi que leur propriété. Les chaînes de
caractères, les nombres et `null` sont invalides. Ce mode fait partie du condensat de
révision, du plan de nœud et du permis de cluster signé ; en changer invalide la révision.
Un reçu de conservation confirmé enregistre `keepInfrastructure: true`, `keptContainers` et
une liste `removedContainers` vide. La propriété publique
`stopOperation.keepInfrastructure` conserve le mode sélectionné lors des rechargements de
page et de backend. La conservation préserve la sélection de version mais désactive le
démarrage automatique des applications, tout comme un arrêt complet. Elle n'ajoute pas de
chemin d'exécution réservé aux administrateurs et n'accorde aucune autorisation de
mutation à un rôle `viewer`.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD des secrets chiffrés.

| Méthode | Effet |
| ------- | ----- |
| `get({key})` | Déchiffrer et lire un secret |
| `set({key, value})` | Chiffrer et stocker |
| `delete({key})` | Supprimer |
| `list()` | Lister les clés (valeurs masquées) |
| `generate({key, bytes?, encoding?})` | Générer et stocker un secret aléatoire sans renvoyer son texte en clair |
| `copy({from, to})` | Copier un secret entre des clés du coffre sans exposer son texte en clair |

Toujours restreint au rôle `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Synchronisation d'état inter-démons (service à service, utilisée en mode cluster).

| Méthode | Effet |
| ------- | ----- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Extraire les données de synchronisation en attente |
| `issueAlertDrill()` | Mettre en file d'attente un incident de test marqué sur le worker pour le contrôleur authentifié |
| `inspectAlertDrill(ticket)` | Lire les preuves du worker pour le ticket d'origine. Les deux méthodes d'exercice nécessitent `service_role`. |
| `ackDrained({ids, receipt?})` | Acquitter ce que l'appelant a pris en charge de manière durable |
| `getSyncStatus()` | État actuel de la synchronisation |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Lire une page bornée de métriques historiques conservées ; administrateur ou identité de service |
| `acknowledgeReconciliation({proofs})` | Régler les preuves conservées par rapport aux preuves en base de données liées à la charge utile (identité de service uniquement) |

`drainBuffer` et `readUnverifiedMetrics` acceptent les administrateurs et les machines authentifiées. Seul `service_role` peut acquitter un lot extrait ou régler des preuves historiques. Les administrateurs inspectent et réparent les enregistrements via `OmnitronNodes.reconcileNodeMetrics` sur le contrôleur. L'inspection est le comportement par défaut. Passez `restore: true` pour réparer. Le contrôleur lie chaque lot à sa connexion de nœud authentifiée. Tous les rôles de lecture de la Console ainsi que la machine authentifiée peuvent appeler `getSyncStatus`.

La réplication en production utilise la connexion maillée authentifiée du maître pour
extraire les lots `drainBuffer` depuis chaque esclave. Le maître ingère un lot avant
d'appeler `ackDrained` ; les entrées en attente restent disponibles pour une nouvelle
tentative jusqu'à leur acquittement. Les entrées rejetées restent en attente. Les entrées
définitivement écartées sont journalisées en tant qu'erreurs et acquittées explicitement.

Inspectez les entrées en attente, le dernier acquittement, l'accessibilité du nœud et les
journaux du maillage lors du diagnostic de la réplication. Une lecture indisponible
signifie un état inconnu, et non une file d'attente vide.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inventaire de l'hôte.

| Méthode | Effet |
| ------- | ----- |
| `getSnapshot({ fresh?, section? }?)` | CPU de l'hôte, mémoire, points de montage, interfaces externes, conteneurs et démon en cours d'exécution. Une lecture à jour attend une collecte partagée lorsque l'instantané mis en cache a expiré ; passez `{ fresh: true, section: 'disks' }` pour un `DiskSnapshot` léger. |

L'application web utilise ceci pour la carte d'informations de l'hôte.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Méthode | Rôle | Effet |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Statistiques de relais pour les lecteurs autorisés et les pairs machine sur le nœud maître |
| `previewReset({ scope })` | `admin` | Prévisualise les tailles des tables concernées (`TelemetryResetPreview`) et émet un UUID de révision à usage unique valable 2 minutes |
| `resetHistory({ scope, review })` | `admin` | Vérifie la révision associée, tronque la ou les tables sélectionnées et valide le reçu d'audit `telemetry.reset` en une seule transaction (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Recherche le `TelemetryResetResult` validé (ou `null`) après une perte de réponse de confirmation |

Les workers utilisent le protocole authentifié `OmnitronSync` pour la réplication
des journaux et des métriques ; un contrôleur acquitte les données validées (voir
[preuves de réplication](./cluster.md)).

Les opérations de réinitialisation nécessitent un contrôleur PostgreSQL avec
stockage d'audit activé (les workers/esclaves et les daemons utilisant uniquement
SQLite les rejettent). Chaque révision est liée à `userId`, `sessionId`,
`scope` (`'metrics' | 'logs' | 'both'`) de l'appelant ainsi qu'à l'identité de
la base de données et de la table (`oid` et `pg_relation_filenode`), expire
après 120 secondes et est consommée avant le début de l'exécution en base de
données.

Les DTO partagés et les gardes de type à l'exécution sont exportés depuis
`@omnitron-dev/omnitron/dto/services` : `ITelemetryResetService`,
`TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`,
`TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`,
`isTelemetryReview`, `isTelemetryResetPreview` et `isTelemetryResetResult`.
Voir [`omnitron telemetry reset`](./cli.md#telemetry-reset) et
[Réinitialisation de l'historique de télémétrie](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Les contrôleurs, les workers et les daemons autonomes signalent leur participation. Un contrôleur inscrit signale en outre son bail PostgreSQL.

| Méthode | Effet |
| --- | --- |
| `getClusterState()` | Autorité, motif, époque durable, fraîcheur du bail, leader observé et nombre de pairs |
| `stepDown()` | Rétrograde localement et libère l'époque de ce contrôleur |
| `isLeader()` | Indique si ce nœud détient un bail frais confirmé |

Toutes les lectures nécessitent le rôle viewer/operator/admin ou une identité de
service du plan de contrôle. La rétrogradation (`stepDown`) nécessite un
administrateur. Les anciennes méthodes anonymes de vote et de battement de cœur
ont été supprimées. L'observation d'un bail ne constitue pas une barrière
d'isolation pour les effets distants ; voir
[coordination du cluster](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Ingestion et interrogation des traces distribuées.

| Méthode | Effet |
| ------ | ------ |
| `ingestSpan(span)` | Envoie un seul span |
| `ingestBatch({spans})` | Envoie plusieurs spans |
| `getTrace({traceId})` | Récupère une trace |
| `queryTraces(filter)` | Filtre par service / opération / durée / étiquettes / plage horaire |
| `getServiceMap()` | Topologie dérivée des appels entre services |

## Récapitulatif des rôles d'authentification {#auth-role-recap}

| Rôle        | Membres                            | Capacité typique |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Inspection en lecture seule |
| `operator`  | `operator`, `admin`                | Cycle de vie + mise à l'échelle |
| `admin`     | `admin` uniquement                 | Exécution arbitraire, automatisation, SSH, arrêt, secrets, changements de rôle |
| anonyme     | toute personne ayant accès au socket | `ping` et points de terminaison publics de connexion/session |

Les méthodes d'un même service peuvent varier en termes de rôle :
- `OmnitronAuth.signIn` est anonyme ;
  `OmnitronAuth.getActiveSessions` requiert tout appelant authentifié
  (`@Public({ auth: true })`) et opère sur l'identité propre de l'appelant
  — sans restriction au rôle admin.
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

Le même code fonctionne avec un daemon distant en remplaçant l'URL
(`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` exporte également des
utilitaires partagés du plan de contrôle, notamment `isLostRpcAcknowledgement`
(qui distingue une perte de transport ambiguë d'un rejet RPC confirmé),
`LONG_REQUEST_TIMEOUT`, `FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`,
`runtimeRoleVersions`, `defaultProjectStarterNeeds`, `isProjectStarterNeeds` et
`projectStarterOptions`.

### Déclarations d'amorçage en mode requête uniquement — `defineRequestOnly` {#define-request-only}

Lorsqu'un artefact d'amorçage scellé doit accepter des requêtes sur un décalage
de port tout en différant les tâches d'arrière-plan à effets de bord jusqu'à une
vérification explicite, exportez sa définition avec `defineRequestOnly(input, spec)`
depuis `@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Cela
filtre les modules exclusivement d'arrière-plan sans ports d'écoute ni topologie
exposée, applique `spec.portOffset` et scelle les hooks de cycle de vie afin que
les lecteurs de métadonnées et les propriétaires de processus ordinaires ne
puissent pas démarrer accidentellement des workers différés.

## Pratiques à éviter {#anti-patterns}

- **Appeler des méthodes de mutation sur le plan TCP public sans RBAC.** Les
  méthodes de niveau opérateur modifient l'état des applications — ne les
  exposez que derrière une authentification appropriée.
- **Effectuer des appels de longue durée via RPC.** Certaines méthodes
  (déploiement, restauration de sauvegarde) peuvent durer plusieurs minutes —
  privilégiez des modèles « fire-and-forget » (lancer l'exécution, puis interroger
  l'état) plutôt qu'un appel RPC maintenu ouvert longtemps.
- **Envoyer de la télémétrie non authentifiée au daemon.** Les workers gérés conservent les entrées de réplication dans leur boîte d'envoi. Surveillez la livraison via le nœud enregistré et ses reçus de persistance.
- **Traiter `OmnitronSync` comme une API publique.** Il s'agit d'une mécanique
  interne entre daemons. Sa structure peut changer d'une version à l'autre sans
  préavis.

## Services de publication et d'audit {#release-and-audit-services}

`OmnitronRelease` fournit `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` et
`deployments`. Les opérateurs peuvent utiliser `previewTests` pour inspecter une
sélection de tests à la révision du projet demandée avant de lancer un build ;
`projectCommit` et `testBase` acceptent tous deux des OID Git complets en
minuscules au format SHA-1 sur 40 caractères ou SHA-256 sur 64 caractères et
doivent partager le même format d'objet. `prune` (réservé aux administrateurs)
accepte une portée `project` facultative, protège les sélections de piles actives
(`selectedRelease`, `launchConfirmation`,
`deploymentOperation.release`/`rollbackRelease`, ainsi que les preuves des workers
ou des consommateurs) parallèlement à l'historique d'audit, rejette l'ancien
paramètre `apply: true` et exige le condensat hexadécimal de 64 caractères
`review` renvoyé par son aperçu avant de supprimer des artefacts. Dans le dépôt
privé de releases par défaut du contrôleur (lorsque `OMNITRON_RELEASES_DIR`
n'est pas défini et qu'aucun build n'est actif ou en file d'attente), les
déploiements d'applications confirmés retirent également automatiquement les
archives d'applications obsolètes non référencées tout en préservant les cibles
de rollback, les chemins de passerelle `statics/`, l'identité du manifeste et
les journaux de préparation (en enregistrant des entrées d'audit
`release.retention.archived` ou `release.retention.deferred`). L'exécution des
builds et l'état des artefacts sont distincts de l'historique des déploiements.
Voir [Releases et vérification](./releases.md) pour le workflow.

`OmnitronAudit` exposes `available` et `list`, toutes deux restreintes aux
administrateurs. Vérifiez la disponibilité avant d'interpréter un résultat vide
comme la preuve qu'aucune opération n'a eu lieu. La piste d'audit enregistre qui
a demandé des modifications du plan de contrôle et leurs résultats.

## Administration de la console et SSH {#console-administration-and-ssh}

`OmnitronAccess` : `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Voir [Accès à la console](./access.md) pour les transactions, l'audit et la révocation.

`OmnitronTerminal` : `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Voir [Espace de travail SSH](./terminal.md) pour la propriété, la vérification d'hôte et les E/S binaires bornées. Ces deux services sont enregistrés sur un nœud maître ; ce ne sont pas des API de gestion des utilisateurs applicatifs.

## Méthodes supplémentaires des services du daemon {#additional-daemon-service-methods}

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


## Services de l'espace de travail de fichiers {#file-workspace-services}

| Fichier | Identifiant de service | Méthodes | Contrôle de rôle |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + session humaine active / CLI locale de confiance |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 2 | identité de service du maillage authentifiée |

`OmnitronFiles` est l'API d'administration réservée au nœud maître : `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Chaque appel revalide l'autorité humaine ; les mutations et les lectures de contenu nécessitent une intention d'audit.

`OmnitronFileNode` s'exécute sur chaque nœud et expose `invoke` (le protocole de fichiers typé v1 pour l'accès au système de fichiers, le staging privé et les reçus d'écriture durables) et `confirmArchiveRetirement` (notification de réception réservée aux esclaves vérifiant les archives de transfert retirées après une promotion de release confirmée) exclusivement pour les pairs de service du plan de contrôle authentifiés (`service_role`). Il ne s'agit pas d'un proxy RPC de navigateur ou d'application. Voir [Espace de travail de fichiers](./files.md).


Les opérations d'arrêt, de reprise, de routage et de transfert côté destinataire dans `OmnitronProject` n'acceptent qu'un identifiant machine authentifié.
`stopStack` et `resumeInstalledStack` les coordonnent au nom d'un opérateur.
Les nœuds vérifient la propriété et l'admission avant d'appliquer un effet. Leurs reçus
durables sont disponibles pour le contrôleur après une interruption de transport.

`OmnitronProject` coordonne également les migrations PostgreSQL additives révisées
via six méthodes (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), en déléguant l'isolation des
écritures et la persistance durable des résultats au service local indépendant sur
socket Unix `OmnitronPreservedDataOwner` du destinataire (`serveMigrationDataOwner`
depuis `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` expose en
outre `markNotificationsRead` (et `inboxFor` sur `notifications`) parallèlement à
`OmnitronAlerts.markNotificationsRead` pour synchroniser les accusés de lecture de
la boîte de réception privée via Netron (`daemon.inbox_changed`). Les mutations de
conteneurs sur `OmnitronInfra` acceptent `ManagedContainerTarget`
(`expectedContainerId`) afin qu'une action obsolète ne puisse pas agir sur un
conteneur recréé. Voir
[Migrations PostgreSQL additives révisées](./migrations.md#reviewed-additive-postgres-migrations).

## Voir aussi {#see-also}

- [Daemon](./daemon.md) — le service `OmnitronDaemon` + modèle d'authentification
- [Architecture](./architecture.md) — où résident ces services
- [CLI](./cli.md) — la plupart des commandes correspondent directement à une méthode ici
- [Console](./console.md) — l'application web utilise les mêmes services
