---
sidebar_position: 6
id: "fr/omnitron/services-reference"
slug: "/fr/docs/omnitron/services-reference"
title: "Référence des services"
description: "Chaque service RPC exposé par le démon — noms, méthodes et rôles."
locale: "fr"
canonicalId: "omnitron/services-reference"
canonicalSha256: "bca68d059464b655"
---

# Référence des services {#services-reference}

Consultez l’identifiant de service et le nombre de méthodes publiques pour la [source indexée](../reference/api-index.mdx) ci-dessous. Les rôles, les restrictions de transport et les modules activés déterminent les appels qu’un client peut effectuer. Un administrateur local et un pair enrôlé utilisent des services différents pour examiner un transfert de flux. [Authentification du démon](./daemon.md#auth-flow)

Revérifiez cette page depuis la racine du dépôt du site web, en remplaçant le chemin d’exemple
par votre copie locale obtenue séparément du code source d’Omni :

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

La vérification lit chaque classe de service ainsi que ses propres méthodes `@Public` depuis le démon et le service de santé Titan importé, puis les compare au tableau. Consultez les
[instructions de récupération des sources](../community/contributing.md#work-on-the-documentation).

## Index rapide {#quick-index}

| Fichier | Identifiant de service (Netron) | Méthodes | Contrôle de rôle (typique) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | lecture du plan de contrôle (statut) ; administrateur Unix local (adresse de contrôle et publication de la Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (permissions effectives) + admin (comptes) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + session humaine en direct / CLI locale de confiance |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (lecture + propres accusés de lecture) + operator (modification) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | mixte (5 allowAnonymous ; 2 authentifiées) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (lecture) + admin (modification) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (historique) + operator (déploiement/rollback) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (abonnement, désabonnement, statistiques) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Lectures viewer, inventaire et suspensions de placement operator (`drainNode`/`resumeNode`), libération hors ligne admin |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Les opérateurs prévisualisent les graphes et soumettent des propositions de salon. Les administrateurs gèrent les activations, les livraisons et les accusés de lecture. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | L’administrateur prépare, invite, révoque, livre et vérifie l’accusé de réception du contrôleur destinataire. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Identité de service enrôlée et admission de transfert pour la sonde et l’accusé de réception du pair. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Inventaire et observations de stockage viewer, contrôle des conteneurs operator, admission du stockage du plan de contrôle, actions restreintes sur l’hôte et la passerelle |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer pour les requêtes et statistiques de journaux, `service_role` pour `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 49 | Inventaire viewer, opérations de bundle operator, réparation, exercices et transitions système admin |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Chaque opération vérifie son identité enrôlée, sa signature ou sa preuve spécifique à la cérémonie. [Récupération du propriétaire](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + session humaine en direct / CLI locale de confiance |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Lectures et revues viewer, démarrages/arrêts operator, l’administrateur gère les enregistrements, les rechargements locaux de passerelle, les migrations de version préparées, les migrations PostgreSQL additives examinées et le protocole de destinataire d’identifiants machine |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventaire viewer, prévisualisation des tests, journaux, compilation et attestation operator, nettoyage et dérogations admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrateur de l’instance via le socket Unix local privé. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Actions de salon operator, outils limités au tour et adaptateurs connectés localement. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Lectures du plan de contrôle, réparation restreinte et opérations d’exercice réservées aux machines |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (lecture) ; operator/admin (ingestion) |

La participation au cluster est exposée sur les contrôleurs, les workers et les démons autonomes :

| Fichier | Identifiant de service (Netron) | Méthodes | Contrôle de rôle |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | lectures authentifiées et mise en retrait de l’administrateur |

Plus le superviseur principal :

| Fichier | Identifiant de service | Méthodes | Contrôle de rôle |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | mixte — voir [Démon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Le démon expose sa façade de métriques protégée par rôles et importe le service de santé Titan :

| Fichier | Identifiant de service | Méthodes | Contrôle de rôle |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Lectures viewer / plan de contrôle (y compris `getStorageStatus`) ; `flush` operator / plan de contrôle ; `cleanup` et `evictApp` admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` et `ready` publics ; 5 méthodes détaillées nécessitent un accès en lecture au plan de contrôle |

`OmnitronMetrics` exige une autorisation pour chaque méthode. Utilisez `omnitron doctor` pour vérifier quelles méthodes de diagnostic un démon donné expose à une connexion non authentifiée. Il signale l’exposition observée sous le nom `auth.anonymous-surface`.

## Convention de nommage {#naming-convention}

La plupart des identifiants de service suivent le format PascalCase `Omnitron<Subsystem>` sans
suffixe de version. `Health@1.0.0` fait exception et ne sera pas
renommé : cet identifiant correspond à la forme versionnée propre à Netron, déclarée par
`@omnitron-dev/titan-health` pour chaque application qui importe le
module ; il n’appartient donc pas à Omnitron de le modifier. Interrogez-le en incluant le suffixe.

## Ce que liste `availableServices` {#what-availableservices-lists}

Lorsqu’un appel `query_interface` échoue, le démon journalise les identifiants dont il dispose.
Cette liste constitue un **sur-ensemble** de cette page : les applications gérées enregistrent
leurs propres services dans le même registre Netron. Une application peut
enregistrer `TransformWorker` aux côtés des propres services du démon.
La présence d’un nom dans cette liste ne prouve pas qu’il s’agisse d’un service du démon, et son absence
de cette page ne prouve pas un manque.

Interrogez les services via le mécanisme d’interface standard de Netron :

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

La CLI et l’application web procèdent exactement ainsi en arrière-plan. Les interfaces client
typées sont publiées depuis le sous-chemin `@omnitron-dev/omnitron/dto/services`
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`) ; les autres services peuvent être interrogés
sans typage via `queryInterface(serviceId)`.

## Résumé par service {#per-service-summary}

Chaque sous-section répertorie les méthodes que vous pouvez appeler directement. Pour connaître les
types complets de paramètres et de retour, reportez-vous à `src/services/<name>.rpc-service.ts`
et aux types `src/shared/dto/` qu’il importe.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Règles d’alerte + notification pour les seuils définis par l’opérateur (dépassement
d’une valeur par une métrique, application ayant planté N fois, etc.).

| Méthode | Effet |
| ------ | ------ |
| `getRules()` | Toutes les règles d’alerte |
| `createRule(...)` | Définir une nouvelle règle |
| `updateRule({id, expectedRevision?, ...})` | Modifier une règle (`expectedRevision` facultatif protège contre les éditions concurrentes) |
| `deleteRule({id, expectedRevision?})` | Supprimer une règle (`AlertRuleTarget` avec `expectedRevision` facultatif) |
| `getEvents({ruleId?, status?, limit?})` | Événements d’alerte déclenchés |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Marquer comme acquittée |
| `getActiveAlerts({limit?, inboxFor?})` | Alertes actuellement actives et non résolues (passez `inboxFor` pour projeter l’état de lecture par utilisateur) |
| `markNotificationsRead({inboxFor, ids})` | Enregistrer les accusés de lecture de la boîte de réception d’alertes par utilisateur (`viewer`+) |
| `getSummary()` | Compteurs agrégés (ouvertes / acquittées / résolues) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Authentification utilisateur, gestion des sessions, émission de JWT.

| Méthode | Effet |
| ------ | ------ |
| `signIn(credentials)` | Démarrer une session ; retourne le JWT + l’identifiant de session |
| `validateToken({token})` | Vérifier un JWT ; retourne les revendications (claims) |
| `validateSession({sessionId})` | Vérifier un identifiant de session |
| `refreshSession({sessionId})` | Renouveler l’expiration de la session |
| `signOut({sessionId})` | Fermer la session |
| `getActiveSessions()` | Lister les sessions actives de l’appelant |
| `changePassword({oldPassword, newPassword})` | Changement de mot de passe en libre-service |

`signIn`, `validateToken`, `validateSession`, `refreshSession` et
`signOut` sont toutes `allowAnonymous` (l’identifiant de session / le jeton constitue
l’identifiant d’accès). `getActiveSessions` et `changePassword` sont
`@Public({ auth: true })` — accessibles à tout appelant authentifié agissant sur
sa propre identité (sans restriction `admin`).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Sauvegarde, restauration et planification des bases de données.

| Méthode | Effet |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Sauvegarde ponctuelle d’une base de données |
| `createArtifactBackup({project, stack, kind, bucket?})` | Capturer les `storage-objects` (bucket explicite) ou les `tor-keys` d’une pile |
| `createAllBackups(...)` | Sauvegarder chaque base de données enregistrée |
| `createFullBackup(...)` | Sauvegarde complète incluant l’état hors base de données |
| `listBackups({database?})` | Lister les sauvegardes disponibles |
| `restoreBackup({backupId, operationId?})` | Restaurer depuis une sauvegarde |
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
| `acknowledgeUnknownBackup({id, revision, reason})` | Enregistrer la décision d’un administrateur d’autoriser une nouvelle sauvegarde tout en préservant le résultat inconnu et la restriction de restauration ; disponible depuis la version 0.4.13 |

Piloté par les commandes `omnitron backup`. Les lectures (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) sont soumises au rôle
`viewer` ; toute modification requiert `admin`.

Un identifiant d’opération identifie une tentative ;
le réutiliser n’exécute pas la sauvegarde ou la restauration une seconde fois. Lisez le dernier reçu
avant toute annulation ou réconciliation : une révision modifiée est refusée. L’annulation
peut retourner `cancelling` ou `unknown` tant que l’achèvement n’est pas confirmé, et n’annule pas
les écritures en base de données déjà appliquées par une restauration. La réconciliation observe la
ressource d’exécution enregistrée ; elle ne peut pas déduire le succès d’un processus manquant ni
rejouer une opération non confirmée. L’examen administratif enregistre l’acteur authentifié
et la révision exacte ; il ne certifie pas une archive et n’arrête pas un exécuteur. Voir
[examen des sauvegardes inconnues](./cli.md#backup-unknown-review) pour l’admission en ligne/hors ligne
et l’exigence d’un runtime compatible.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Accès de compatibilité aux anciens enregistrements d'opérations par application.

| Méthode | Effet |
| ------- | ----- |
| `deployApp({app, version, strategy?, deployedBy?})` | Refuse : utilisez le workflow de déploiement de release/stack |
| `rollback({app, deployedBy?})` | Refuse avant toute mutation ; sélectionnez la release précédente via le workflow de stack |
| `getHistory({app?, limit?})` | Anciens enregistrements d'opérations conservés ; les libellés ne constituent pas une preuve d'artefact |
| `listDeployableApps()` | Liste vide : aucun exécuteur d'artefacts par application n'est installé |

Les libellés de stratégie historiques sont conservés en tant que requêtes enregistrées, et non comme preuve d'un déploiement effectif.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Découverte des cibles gérées par Omnitron via Docker et SSH.

| Méthode | Effet |
| ------- | ----- |
| `discoverContainers()` | Analyse le démon Docker local |
| `discoverNodes({hosts})` | Analyse les hôtes indiqués via SSH |
| `scanAll()` | Analyse combinée |

Utilisé par `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Bus d'événements inter-processus sur Netron. L'application web s'y abonne pour
recevoir les mises à jour de l'interface en temps réel.

| Méthode | Effet |
| ------- | ----- |
| `subscribe({channels, ...})` | Enregistre un abonné ; retourne `subscriberId` |
| `unsubscribe()` | Supprime l'abonnement détenu par la connexion appelante |
| `getStats()` | Nombre d'abonnés |

Les trois méthodes autorisent les lecteurs. La publication est interne au démon.

Les constantes de canaux typées et les charges utiles d'événements sont exportées depuis
`@omnitron-dev/omnitron/dto/events` (`APP_EVENTS`, `INFRA_EVENTS`,
`ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`,
`NODE_EVENTS`, `DAEMON_EVENTS` — y compris `DAEMON_EVENTS.INBOX_CHANGED` =
`'daemon.inbox_changed'` — `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` =
`'omnitron:event'`, ainsi que les types `DaemonEvent<T>` et `EventChannel`) :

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

Opérations de flotte multi-nœuds : enregistrement de nœuds, drainage, définition des rôles.

| Méthode | Effet |
| ------- | ----- |
| `listNodes()` | Tous les nœuds enregistrés |
| `getNode({nodeId})` | Inspecte un nœud |
| `getSummary()` | État de santé agrégé et compteurs |
| `registerNode(registration)` | Ajoute un nœud à la flotte |
| `removeNode({nodeId})` | Supprime un nœud |
| `setRole({nodeId, role})` | Promeut ou rétrograde un nœud |
| `drainNode({nodeId})` | Place une retenue de placement sur le point de terminaison (`{ success, drainRevision }`) ; les processus en cours restent actifs |
| `resumeNode({nodeId, drainRevision})` | Lève une retenue de placement lorsque le nœud dispose d'un battement de cœur récent (`<= 30s`) et d'un `drainRevision` correspondant (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Lève une retenue de placement sur un nœud hors ligne et le marque comme hors ligne (`admin`) |

Les lectures (`listNodes`, `getNode`, `getSummary`) requièrent `viewer` ;
les mises à jour d'inventaire et les retenues de placement (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
requièrent `operator` ; `releaseOfflineNode` exige `admin`. L'ordonnanceur enregistre sa vivacité locale sur son propre enregistrement.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Sondes de santé actives — exécute des vérifications HTTP / TCP / base de données à la demande.

| Méthode | Effet |
| ------- | ----- |
| `checkApp({appName, port?})` | Sonde une application |
| `checkApps()` | Sonde toutes les applications |
| `checkInfrastructure()` | Sonde Postgres / Redis / etc. |
| `checkAll()` | Rapport complet de santé de la plateforme |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inventaire de l'infrastructure provisionnée, contrôle des conteneurs et ingress géré par l'hôte.

| Méthode | Effet |
| ------- | ----- |
| `getState()` | État complet de l'infrastructure (conteneurs, variables d'environnement, réseaux) |
| `listContainers()` | Tous les conteneurs gérés |
| `getConnectionInfo({service})` | Hôte, port et identifiants résolus pour un service logique |
| `getContainerLogs({container, tail?})` | Affiche la fin des journaux d'un conteneur |
| `startContainer({container, expectedContainerId?})` | Démarre un conteneur géré (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?})` | Arrête un conteneur géré (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Supprime un conteneur géré (`ManagedContainerTarget`) |
| `reviewStack` | Inspecte l'infrastructure d'une stack existante en vue de sa préservation sans la réconcilier |
| `provisionStack` / `inspectHostServices` | Réconcilie ou inspecte l'infrastructure sur l'hôte d'exécution |
| `observeHostStartup` | Interroge les unités hôtes sélectionnées sans lire les lignes de commande, les journaux ni les identifiants |
| `selectGatewayModule` | Vérifie et sélectionne le module Lua examiné sur une passerelle conservée sous l'arrêt du destinataire |
| `configureHostIngress` / `getHostIngress` | Configure la propriété de l'ingress ou lit l'état configuré/observé |
| `checkHostIngress` / `validateHostIngress` | Inspecte la modification proposée et valide les entrées de publication |
| `applyHostIngress` / `removeHostIngress` | Publie ou supprime l'ingress d'un propriétaire avec vérification de génération |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Restaure un propriétaire ou annule une prise de contrôle à l'aide de la génération attendue |
| `recoverHostIngress` | Récupère une publication d'ingress interrompue |
| `observeStorage` / `storageActivity` | Lit les marges de stockage local, les limites de montage et les réservations de lots de stockage actives/en pause (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | Inspecte, réserve, soumet et règle les tickets de lots de stockage bornés du contrôleur (`CONTROL_PLANE_ROLES`) |

Les lecteurs peuvent consulter l'inventaire et les journaux. Le démarrage, l'arrêt et la suppression de conteneurs
nécessitent un rôle d'opérateur ou d'administrateur. Les détails de connexion, le provisionnement, l'inspection
de l'hôte et la sélection de passerelle autorisent les opérateurs, les administrateurs et les machines
authentifiées. La configuration de l'ingress, l'annulation de prise de contrôle et la récupération exigent `admin`
ou `service_role`. Un identifiant de service n'accorde l'accès qu'aux méthodes qui l'autorisent.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Intégration Kubernetes.

| Méthode | Effet |
| ------- | ----- |
| `listPods({namespace?, labelSelector?})` | Liste les pods |
| `getPod({name, namespace?})` | Un pod |
| `deletePod({name, namespace?})` | Supprime un pod |
| `getPodLogs({name, namespace?, tail?})` | Affiche la fin des journaux |
| `listDeployments({namespace?})` | Liste les déploiements |
| `scaleDeployment({name, replicas, namespace?})` | Met à l'échelle |
| `restartDeployment({name, namespace?})` | Redémarrage progressif |
| `listServices({namespace?})` | Liste les services |
| `execInPod({pod, command, namespace?})` | Exécute une commande dans le pod |

Piloté par `omnitron k8s ...`. Chaque méthode exige `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Interrogation et streaming des journaux.

| Méthode | Effet |
| ------- | ----- |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtre les journaux |
| `getLogStats()` | Statistiques de taille et de rotation des journaux par application |
| `getIngestionStats()` | Totaux ingérés / rejetés et profondeur de tampon |
| `streamLogs({app?, level?, search?, tail?, since?})` | Les `tail` dernières entrées, de la plus ancienne à la plus récente (100 par défaut) |
| `readLocalLaunchLogs({app, ...})` | Lit les fichiers locaux de lancement stdout/stderr (`service_role`) |

`omnitron logs` appelle `queryLogs` ou `streamLogs`. Notez que le
filtre plein texte est `search`, et non `grep`, et que `streamLogs` fonctionne par
interrogation ponctuelle — il retourne une page s'arrêtant à l'instant présent et ne maintient pas
d'abonnement ouvert.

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
| Livraison et activation système | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`) |
| Mises à niveau | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Déploiement du backend géré | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Inclut le mécanisme de barre de disponibilité utilisé par l'application web pour tracer
les barres de disponibilité vert/jaune/rouge.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Automatisation Xec et shell, partagée par la Console, la CLI et le serveur MCP local. Depuis Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` et les identifiants d'exécution stables générés par l'appelant partagent un même contrat d'exécution durable. Toutes les méthodes exigent `admin` ; une session humaine est revalidée à la frontière du service. Les mutations doivent enregistrer une intention d'audit avant de prendre effet.

| Méthode | Effet |
| ------- | ----- |
| `createPipeline(definition)` | Définit un pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Remplace conditionnellement la définition examinée, tout en conservant son identifiant et son historique d'exécution |
| `getPipeline({id})` | Lit un pipeline, sa révision et sa capacité de mise à jour conditionnelle |
| `listPipelines()` | Liste toutes les définitions enregistrées |
| `listWorkspace({project, stack?, limit?})` | Retourne les définitions et les résumés d'exécution historiques pour l'espace de travail sélectionné. Les définitions utilisent leurs cibles actuelles et les exécutions utilisent les cibles enregistrées lors de l'admission. |
| `deletePipeline({id})` | Supprime un pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Persiste une requête stable sans l'exécuter |
| `startRun({runId, expectedDigest, params?})` | Prend en charge une seule fois la requête examinée, ou récupère son reçu existant |
| `resumeRun({runId, expectedDigest, params?})` | Poursuit au point de contrôle examiné, en préservant le travail terminé et en bloquant les effets incertains |
| `reconcileRun({runId})` | Inspecte les reçus de lancement distants sans déclenchement, en conservant la convergence de cible ou un résultat inconnu |
| `executePipeline({runId, id, expectedRevision, params?})` | Prépare et démarre via le même contrat d'identifiant d'exécution stable |
| `cancelRun({runId})` | Demande l'annulation et attend l'exécution détenue |
| `getRunStatus({runId})` | Une exécution avec sortie par étape bornée et diagnostics |
| `listRuns({pipelineId?, limit?})` | Résumés d'historique bornés ; exclut la sortie des étapes et les paramètres |
| `inspectPhysicalRestore({project, stack, ...})` | Inspecte une répétition de restauration physique PostgreSQL et ses preuves enregistrées |

Consultez [Automatisation Xec](./automation.md) pour les limites d'exécution, l'examen des révisions, l'annulation et la reprise après échec. Une étape `kind: "release"` porte un `PipelineReleaseTarget` : projet enregistré, stack, application, identité de l'artefact producteur et point d'entrée compilé relatif au paquet. Le propriétaire résident vérifié fournit l'exécutable. Les enregistrements par tentative `PipelineReleaseExecution` conservent les preuves d'installation et de propriétaire observées séparément de la définition enregistrée. Consultez [étapes de release épinglées](./automation.md#execute-a-pinned-release). Un processus enfant ne constitue pas un bac à sable pour du code d'agent non fiable.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` est réservé aux administrateurs : il capture les déclarations d'amorçage dans des processus enfants bornés et persiste le dernier instantané réussi. Il retourne `refreshed` et les `failures` par application, tout en conservant les métadonnées précédentes en cas d'échec. Les méthodes de lecteur `getTopology` et `getTopologyWorkspace` signalent la source de déclaration, l'heure de capture et les avertissements de couverture sans importer le code d'amorçage. Voir la [couverture des déclarations](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` est une opération explicite de lecteur. Elle compare les empreintes et le nombre d'octets des archives conservées avec le catalogue des versions, signale les points d'entrée installés modifiés et les métadonnées de compilation du framework, et ne crée jamais de reçus de lancement. Son équivalent côté nœud, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, accepte des clés d'inventaire canoniques du propriétaire et admet les lecteurs humains ainsi que les identités de service de cluster authentifiées. Les deux opérations sont en lecture seule, bornées et absentes de l'interrogation de statut. Voir les [preuves de version](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` est une opération de lecteur. Elle retourne les vérifications de prérequis horodatées, les changements planifiés et la couverture explicitement non vérifiée sans provisionner ni importer les amorçages d'application. Les noms de configuration importés se résolvent vers la même portée d'exécution que le démarrage ; le rapport conserve les noms publics du projet et de la pile. Les lecteurs concurrents partagent une inspection en cours. Voir l'[état de préparation avant le démarrage](./console.md#stacks).

Le registre des projets et des piles expose les vérifications de version, les opérations sur les comptes, la propriété de l'infrastructure et les reçus de cycle de vie par nœud.

| Catégorie de méthode | Méthodes |
| -------------------- | -------- |
| Projets | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Applications et topologie du projet | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Espace de travail cible | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Inventaire des piles | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Cycle de vie | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Propriété de l'infrastructure | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Configuration d'hôte | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Comptes de pile | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Arrêt et reprise côté destinataire | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Routage et transfert côté destinataire | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Placement | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Préparation des versions | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migration et reprise | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Déploiement | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` et `migrateRelease` (réservées aux administrateurs) révisent et exécutent les migrations de version locale préparées sur les liaisons PostgreSQL conservées avec des journaux par programme (rejetés par `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (réservée aux administrateurs) associe des compteurs de tentatives de contrôleur à usage unique pour l'envoi de version pouvant être repris, et `checkRelease`/`deployReviewedRelease` acceptent `applicationChange` (`{ add }` ou `{ returnOf }`) sous `infrastructure: 'preserve'`.

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` est réservée aux administrateurs. Sans `review`, elle prévisualise un rechargement de passerelle d'arbre de travail local pour une seule modification `lua/*.lua` entre deux commits Git distincts de 40 caractères par rapport au checkout monté et au conteneur préservé (`operation: 'reload'` ou `'adopt'`). Le passage de `retainedStop` (l'UUID v4 en minuscules de l'arrêt `--keep-infrastructure` actuel terminé sur une pile locale désactivée) révise une passerelle de checkout à froid sans lancer d'applications (`savedStart: null`, `launch: 'separate-review-required'`). Le passage du condensé SHA-256 de 64 caractères `review` retourné applique cette transition exacte et audite `project.infrastructure.reload-gateway` (y compris `retainedStop` lorsqu'il est présent) sans enregistrer les chemins locaux, le contenu des fichiers ni les observations des travailleurs.

`reviewGatewayPreparation` et `retryPublishedApplications` (toutes deux réservées aux administrateurs) coordonnent la récupération révisée après un refus de téléversement direct vers la passerelle. `reviewGatewayPreparation` vérifie les deux arborescences d'applications installées, le sélecteur direct, la génération en service et les preuves de refus sous un bail d'hôte, en retournant `{ gatewayReview }`. Le passage de `gatewayReview` à `retryPublishedApplications` effectue une seule nouvelle tentative uniquement statique sans réinstaller les applications, modifier le sélecteur ni recharger la passerelle.

`updateProject({ name, path })` modifie l'emplacement enregistré tout en préservant le nom du projet, l'historique d'enregistrement, les paramètres des piles activées et l'espace de noms de l'espace de travail. Le nom de base du répertoire ne constitue pas une demande de renommage. Arrêtez les piles en cours d'exécution ou de démarrage avant de déplacer un projet vers un autre répertoire de version. La configuration est rechargée depuis le nouveau chemin au prochain démarrage. Un chemin rejeté laisse l'enregistrement inchangé. Utilisez un répertoire de version immuable pour les mises à jour ; un lien symbolique `current` mutable peut sinon entraîner un désaccord entre les définitions de processus et les identités de paquets installés.

Rôles : toutes les lectures (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) exigent le rôle `viewer` ; `startStack`, `stopStack` et `resumeInstalledStack` exigent `operator` ; les opérations CRUD sur les projets (`addProject`, `updateProject`, `removeProject`) et les opérations CRUD sur les piles (`createStack`, `deleteStack`) exigent `admin`. Les mutations cibles (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) nécessitent également `admin`. Elles persistent l'intention cible, et non la configuration de déploiement exécutable. Voir le [contrat d'espace de travail](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` et `stopStack({ project, stack, review?, keepInfrastructure? })` partagent le même mode booléen strict. Omis ou défini à `false`, il supprime les conteneurs de la pile après l'arrêt des applications ; défini à `true`, il les conserve ainsi que leur propriété. Les chaînes de caractères, les nombres et `null` sont invalides. Le mode fait partie du condensé de révision, du plan de nœud et du permis de cluster signé ; le changer invalide la révision. Un reçu de conservation confirmé enregistre `keepInfrastructure: true`, `keptContainers` et une liste `removedContainers` vide. Le champ public `stopOperation.keepInfrastructure` véhicule le mode sélectionné à travers les rechargements de page et de backend. La conservation préserve la sélection de version mais désactive le démarrage automatique des applications, tout comme un arrêt complet. Elle n'ajoute pas de chemin d'exécution réservé aux administrateurs et n'accorde pas à un lecteur la permission de muter.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD chiffré des secrets.

| Méthode | Effet |
| ------- | ----- |
| `get({key})` | Déchiffre et lit un secret |
| `set({key, value})` | Chiffre et stocke |
| `delete({key})` | Supprime |
| `list()` | Liste les clés (valeurs masquées) |
| `generate({key, bytes?, encoding?})` | Génère et stocke un secret aléatoire sans retourner son texte en clair |
| `copy({from, to})` | Copie un secret entre des clés du coffre sans exposer son texte en clair |

Toujours restreint au rôle `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Synchronisation d'état inter-daemons (service à service, utilisée en mode cluster).

| Méthode | Effet |
| ------- | ----- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Récupère les données de synchronisation en attente |
| `issueAlertDrill()` | Met en file d'attente un incident de test marqué sur le worker pour le contrôleur authentifié |
| `inspectAlertDrill(ticket)` | Lit les preuves du worker pour le ticket d'origine. Les deux méthodes d'exercice nécessitent `service_role`. |
| `ackDrained({ids})` | Acquitte ce que l'appelant a durablement pris en charge |
| `getSyncStatus()` | État actuel de la synchronisation |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Lit une page bornée de métriques historiques conservées ; réservé aux administrateurs ou aux identités de service |
| `acknowledgeReconciliation({proofs})` | Règle les preuves conservées par rapport aux preuves de base de données liées à la charge utile (identité de service uniquement) |

`drainBuffer` et `readUnverifiedMetrics` acceptent les administrateurs et les machines authentifiées. Seul `service_role` peut acquitter un lot vidé ou régler des preuves historiques. Les administrateurs inspectent et réparent les enregistrements via `OmnitronNodes.reconcileNodeMetrics` sur le contrôleur. L'inspection est le comportement par défaut. Passez `restore: true` pour effectuer une réparation. Le contrôleur lie chaque lot à sa connexion de nœud authentifiée. Tous les rôles de lecture de la Console ainsi que la machine authentifiée peuvent appeler `getSyncStatus`.

La réplication en production utilise la connexion maillée authentifiée du maître pour récupérer les lots `drainBuffer` de chaque esclave. Le maître ingère un lot avant d'appeler `ackDrained` ; les entrées en attente restent disponibles pour une nouvelle tentative jusqu'à leur acquittement. Les entrées rejetées restent en attente. Les entrées définitivement écartées sont journalisées en tant qu'erreurs et acquittées explicitement.

Inspectez les entrées en attente, le dernier acquittement, l'accessibilité du nœud et les journaux du maillage lors du diagnostic de la réplication. Une mesure indisponible est inconnue, et non un arriéré vide.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inventaire de l'hôte.

| Méthode | Effet |
| ------- | ----- |
| `getSnapshot({ fresh?, section? }?)` | CPU de l'hôte, mémoire, montages, interfaces externes, conteneurs et daemon en cours d'exécution. Une lecture fraîche attend une collecte partagée lorsque l'instantané en cache a vieilli ; passez `{ fresh: true, section: 'disks' }` pour un `DiskSnapshot` léger. |

L'application web utilise ceci pour la carte d'informations de l'hôte.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Méthode | Rôle | Effet |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Statistiques de relais pour les lecteurs autorisés et les pairs machines sur le maître |
| `previewReset({ scope })` | `admin` | Prévisualise la taille des tables concernées (`TelemetryResetPreview`) et émet un UUID de révision à usage unique valable 2 minutes |
| `resetHistory({ scope, review })` | `admin` | Vérifie la révision associée, tronque la ou les tables sélectionnées et valide le reçu d'audit `telemetry.reset` en une seule transaction (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Recherche le `TelemetryResetResult` validé (ou `null`) après la perte d'une réponse de confirmation |

Les workers utilisent le protocole authentifié `OmnitronSync` pour la réplication
des journaux et des métriques ; un contrôleur acquitte les données validées (voir
[les preuves de réplication](./cluster.md)).

Les opérations de réinitialisation nécessitent un contrôleur PostgreSQL avec le
stockage d'audit activé (les workers/esclaves et les démons utilisant uniquement
SQLite les rejettent). Chaque révision est liée à l'`userId`, au `sessionId` et au
`scope` (`'metrics' | 'logs' | 'both'`) de l'appelant, ainsi qu'à l'identité de la
base de données/table (`oid` et `pg_relation_filenode`), expire après 120 secondes
et est consommée avant le début de l'exécution en base de données.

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
| `stepDown()` | Rétrograde localement et libère l'époque de ce contrôleur |
| `isLeader()` | Indique si ce nœud détient un bail frais confirmé |

Toutes les lectures exigent un rôle viewer/operator/admin ou une identité de
service du plan de contrôle. La rétrogradation exige un administrateur. Les
anciennes méthodes anonymes de vote et de battement de cœur ont été supprimées.
L'observation d'un bail ne constitue pas une barrière d'isolation pour les effets à
distance ; voir [la coordination de cluster](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Ingestion et interrogation des traces distribuées.

| Méthode | Effet |
| ------ | ------ |
| `ingestSpan(span)` | Envoie un span unique |
| `ingestBatch({spans})` | Envoie plusieurs spans |
| `getTrace({traceId})` | Récupère une trace |
| `queryTraces(filter)` | Filtre par service / opération / durée / tags / plage temporelle |
| `getServiceMap()` | Topologie dérivée des appels entre services |

## Récapitulatif des rôles d'authentification {#auth-role-recap}

| Rôle        | Membres                            | Capacité typique |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Inspection en lecture seule |
| `operator`  | `operator`, `admin`                | Cycle de vie + mise à l'échelle |
| `admin`     | `admin` uniquement                 | Exécution arbitraire, automatisation, SSH, arrêt, secrets, changements de rôle |
| anonyme     | toute personne ayant accès au socket | `ping` et points de terminaison publics de connexion/session |

Les méthodes d'un même service peuvent exiger des rôles différents :
- `OmnitronAuth.signIn` est anonyme ;
  `OmnitronAuth.getActiveSessions` exige tout appelant authentifié
  (`@Public({ auth: true })`), agissant sur la propre identité de l'appelant
  — sans restriction aux administrateurs.
- `OmnitronProject.listProjects` requiert `viewer` ;
  `OmnitronProject.startStack` requiert `operator` ; `OmnitronProject.deleteStack`
  requiert `admin`.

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

Le même code fonctionne avec un démon distant en remplaçant l'URL
(`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` exporte également des
assistants partagés du plan de contrôle, notamment `isLostRpcAcknowledgement`
(distinguant une perte de transport ambiguë d'un rejet RPC confirmé),
`LONG_REQUEST_TIMEOUT`, `FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`,
`runtimeRoleVersions`, `defaultProjectStarterNeeds`, `isProjectStarterNeeds` et
`projectStarterOptions`.

### Déclarations d'amorçage en mode requête seule — `defineRequestOnly` {#define-request-only}

Lorsqu'un artefact d'amorçage scellé doit accepter des requêtes sur un décalage de
port tout en différant les tâches d'arrière-plan à effets de bord jusqu'à une
vérification explicite, exportez sa définition avec `defineRequestOnly(input, spec)`
depuis `@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Cette
fonction filtre les modules exclusivement d'arrière-plan dépourvus de ports d'écoute
ou de topologie exposée, applique `spec.portOffset` et scelle les hooks de cycle de
vie afin que les lecteurs de métadonnées et les propriétaires de processus ordinaires
ne puissent pas démarrer accidentellement les workers différés.

## Anti-patrons {#anti-patterns}

- **Appeler des méthodes de mutation sur le plan TCP public sans
  RBAC.** Les méthodes de niveau opérateur modifient l'état de l'application —
  ne les exposez que derrière une authentification appropriée.
- **Effectuer des appels de longue durée en RPC.** Certaines méthodes
  (déploiement, restauration de sauvegarde) peuvent durer plusieurs minutes —
  privilégiez les modèles « fire-and-forget » (démarrer l'exécution ; interroger
  l'état) plutôt qu'un appel RPC maintenu ouvert longtemps.
- **Envoyer de la télémétrie non authentifiée au démon.** Les workers gérés
  conservent les entrées de réplication dans leur boîte d'envoi. Surveillez
  la livraison via le nœud enregistré et ses reçus de persistance.
- **Traiter `OmnitronSync` comme une API publique.** Il s'agit de plomberie
  inter-démons. Sa structure peut changer entre les versions sans préavis.

## Services de publication et d'audit {#release-and-audit-services}

`OmnitronRelease` fournit `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` et
`deployments`. Les opérateurs peuvent utiliser `previewTests` pour inspecter une
sélection de tests à la révision de projet demandée avant de lancer un build.
`prune` (réservé aux administrateurs) accepte une portée optionnelle `project`,
protège les sélections de stacks actives (`selectedRelease`, `launchConfirmation`,
`deploymentOperation.release`/`rollbackRelease`, ainsi que les preuves de workers
ou de consommateurs) en plus de l'historique d'audit, rejette l'ancien paramètre
`apply: true` et exige le condensat hexadécimal de 64 caractères `review` renvoyé
par sa prévisualisation avant de supprimer des artefacts. L'exécution des builds
et l'état des artefacts sont distincts de l'historique des déploiements. Voir
[Releases et vérification](./releases.md) pour le flux de travail.

`OmnitronAudit` expose `available` et `list`, tous deux réservés aux administrateurs.
Vérifiez la disponibilité avant d'interpréter un résultat vide comme la preuve qu'aucune
opération n'a eu lieu. La piste d'audit enregistre qui a demandé des modifications du
plan de contrôle ainsi que leurs résultats.

## Administration de la Console et SSH {#console-administration-and-ssh}

`OmnitronAccess` : `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Voir [Accès à la Console](./access.md) pour les transactions, l'audit et la révocation.

`OmnitronTerminal` : `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Voir [Espace de travail SSH](./terminal.md) pour la propriété, la vérification d'hôte et les E/S binaires bornées. Les deux services sont enregistrés sur un maître ; ce ne sont pas des API de gestion des utilisateurs applicatifs.

## Méthodes supplémentaires des services du démon {#additional-daemon-service-methods}

| Service | Méthodes publiques |
| --- | --- |
| `OmnitronBackend` (3) | `status`, `controlAddress`, `startConsole` |
| `OmnitronMetrics` (7) | `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus`, `flush`, `cleanup`, `evictApp` |
| `OmnitronOwnerRecovery` (9) | `enrollmentChallenge`, `enroll`, `begin`, `getChallenge`, `approve`, `claim`, `acknowledge`, `status`, `cancel` |
| `OmnitronRetainedBindings` (4) | `identity`, `approve`, `apply`, `revoke` |
| `OmnitronFlows` (13) | `catalog`, `preview`, `list`, `get`, `save`, `submitProposal`, `activate`, `deactivate`, `submitEvent`, `history`, `retryDelivery`, `notifications`, `markNotificationsRead` |
| `OmnitronFlowReviews` (5) | `prepare`, `invite`, `revoke`, `incomingReceipt`, `deliver` |
| `OmnitronFlowReviewPeer` (2) | `probe`, `receive` |
| `OmnitronStudio` (18) | `list`, `thread`, `send`, `createTeam`, `configureTeam`, `addMember`, `retireMember`, `post`, `writeNote`, `flowProposal`, `teamTool`, `cancel`, `adapters`, `connectAdapter`, `nextTurn`, `heartbeat`, `finishTurn`, `disconnectAdapter` |


## Services d'espace de travail de fichiers {#file-workspace-services}

| Fichier | Identifiant de service | Méthodes | Contrôle de rôle |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + session humaine active / CLI locale de confiance |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | identité de service maillé authentifiée |

`OmnitronFiles` est l'API administrateur réservée au maître : `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Chaque appel revalide l'autorité humaine ; les mutations et les lectures de contenu exigent une intention d'audit.

`OmnitronFileNode.invoke` s'exécute sur chaque nœud et n'accepte le protocole de fichiers typé v1 que pour les pairs de services authentifiés du plan de contrôle. Il implémente l'accès au système d'exploitation, le staging privé et les reçus d'écriture durables. Ce n'est pas un proxy RPC pour navigateur ou application. Voir [Espace de travail de fichiers](./files.md).


Les opérations d'arrêt, de reprise, de routage et de passation côté destinataire dans `OmnitronProject` n'acceptent qu'un justificatif d'identité machine authentifié.
`stopStack` et `resumeInstalledStack` les coordonnent pour le compte d'un opérateur.
Les nœuds vérifient la propriété et l'admission avant d'appliquer un effet. Leurs reçus
durables restent accessibles au contrôleur après une interruption de transport.

`OmnitronProject` coordonne également les migrations PostgreSQL additives soumises
à révision via six méthodes (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), en déléguant l'isolation
d'écriture et la persistance durable des résultats au service local indépendant sur
socket Unix `OmnitronPreservedDataOwner` du destinataire (`serveMigrationDataOwner`
depuis `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` expose en outre
`markNotificationsRead` (et `inboxFor` sur `notifications`) aux côtés de
`OmnitronAlerts.markNotificationsRead` pour synchroniser les accusés de lecture de
boîte de réception privée via Netron (`daemon.inbox_changed`). Les mutations de
conteneurs sur `OmnitronInfra` acceptent `ManagedContainerTarget`
(`expectedContainerId`) afin qu'une action obsolète ne puisse pas agir sur un
conteneur recréé. Voir
[Migrations PostgreSQL additives soumises à révision](./migrations.md#reviewed-additive-postgres-migrations).

## Voir aussi {#see-also}

- [Démon](./daemon.md) — le service `OmnitronDaemon` et le modèle d'authentification
- [Architecture](./architecture.md) — où vivent ces services
- [CLI](./cli.md) — la plupart des commandes correspondent directement à une méthode ici
- [Console](./console.md) — l'application web utilise les mêmes services
