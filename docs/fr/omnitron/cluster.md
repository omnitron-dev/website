---
sidebar_position: 9
id: "fr/omnitron/cluster"
slug: "/fr/docs/omnitron/cluster"
title: "Cluster + Flotte"
description: "Omnitron multi-nœuds — élection de leader, réplication d'état, opérations de flotte."
locale: "fr"
canonicalId: "omnitron/cluster"
canonicalSha256: "75f3a77753550f1c"
---

# Cluster + flotte {#cluster-fleet}

Lorsque vous exécutez Omnitron sur plusieurs nœuds, deux sous-systèmes
les coordonnent : **cluster** (élection de leader, cohérence du plan de
contrôle) et **flotte** (inventaire des nœuds, requêtes inter-nœuds).

Cette page couvre les deux. Les opérateurs mono-nœud peuvent ignorer cette section — rien de
tout cela ne s'exécute sans `cluster.enabled: true` ni sans nœuds de flotte
enregistrés.

Vérifié par rapport à `apps/omnitron/src/cluster/` et
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Pour une présentation visuelle de l'owner, du guardian, de la topologie des nœuds et de la terminologie de la Console,
commencez par [le guide d'architecture](./architecture.md).

## Deux rôles, deux couches {#two-roles-two-layers}

| Couche | Concept | Identifiant de service |
| ------ | ------- | ---------------------- |
| Cluster | Leader / suiveur parmi un petit ensemble de démons | `OmnitronCluster` |
| Flotte | Inventaire des nœuds, opérations de flotte inter-nœuds | `OmnitronFleet`, `OmnitronNodes` |
| Synchronisation d'état | Réplication par lots de démon à démon | `OmnitronSync` |

Un démon en `role: master` constitue le plan de contrôle. Un démon en
`role: slave` fonctionne de manière autonome et se synchronise avec le maître via
`OmnitronSync`. La coordination de cluster optionnelle observe le détenteur actuel du bail de base de données via
`OmnitronCluster` ; elle ne transfère pas automatiquement la propriété des applications.

## Quand utiliser quoi {#when-to-use-what}

| Configuration | À utiliser |
| ------------- | ---------- |
| Machine unique, pas de haute disponibilité nécessaire | Aucun des deux — `role: master` par défaut, pas de cluster |
| Plusieurs machines, sans notion de leader (chaque démon est indépendant) | Flotte — enregistrer les nœuds, effectuer des requêtes sur l'ensemble |
| Plusieurs contrôleurs nécessitant une observation partagée de l'autorité | Coordination optionnelle par bail PostgreSQL ; les effets externes nécessitent toujours un cloisonnement côté destinataire (*fencing*) |
| Multi-région avec des nœuds périphériques autonomes se synchronisant vers un maître central | Flotte + modèle de rôles master-slave (aucun cluster requis) |

## Coordination faisant autorité via PostgreSQL {#postgresql-authoritative-coordination}

`LeaderElection` utilise désormais le fournisseur optionnel
`@omnitron-dev/titan-database/coordination`. Une ligne dans
`titan_database_leases` enregistre l'identité du contrôleur, une nouvelle incarnation pour
chaque durée de vie de processus, une époque décimale durable et l'expiration mesurée par PostgreSQL.
La migration `016_cluster_lease` crée cette table via la façade de migration d'Omnitron.
Le fournisseur ne crée pas de tables au démarrage.

Cela remplace l'ancienne implémentation d'élection entre pairs. `requestVote` et
`leaderHeartbeat` ne sont plus des méthodes RPC. Un appelant distant ne peut pas s'annoncer
comme leader, modifier un mandat (*term*) ni supprimer des élections. Toutes les méthodes RPC de cluster restantes
exigent une autorité authentifiée.

L'acquisition et le renouvellement sont validés de manière synchrone. Les candidats se sérialisent sur la
même ligne de base de données ; la libération d'un bail préserve l'époque plutôt que de la supprimer.
Un nouveau propriétaire reçoit une époque supérieure. Un octroi expiré ne peut pas être renouvelé, et un ancien
propriétaire ne peut pas libérer le bail de son successeur. Les chaînes décimales préservent les époques au-delà de
la plage d'entiers sûrs de JavaScript.

PostgreSQL fournit [l'insertion avec gestion des conflits](https://www.postgresql.org/docs/current/sql-insert.html),
[le verrouillage de lignes](https://www.postgresql.org/docs/current/explicit-locking.html) et
[l'horloge de la base de données](https://www.postgresql.org/docs/current/functions-datetime.html).
Tous les candidats doivent utiliser la même base de données accessible en écriture. Sa politique de reprise/basculement
doit préserver les époques validées. Il s'agit d'une coordination adossée à une base de données, et non d'un
quorum Raft indépendant ni d'un journal de commandes Omnitron répliqué.

### Autorité et cloisonnement des effets {#authority-and-effect-fencing}

Un worker n'admet l'arrêt d'une pile gérée qu'après avoir vérifié la signature Ed25519 du contrôleur
et lu le bail en cours sur le serveur PostgreSQL primaire accessible en écriture. Le
plan signé lie le cluster et le nœud enregistrés, le projet et la pile source, la révision
de l'owner, les générations d'applications, les identifiants de conteneur immuables et l'expiration. Le worker
conserve l'époque la plus élevée acceptée dans son état durable. Il vérifie à nouveau l'autorité
entre l'arrêt des applications, le retrait de l'infrastructure et la suppression des conteneurs.
La perte d'un bail peut laisser un arrêt partiel. Inspectez le résultat par nœud et obtenez un nouveau
plan auprès du leader actuel avant de continuer. Un travail admis avant un transfert peut
se terminer. Un nœud injoignable reste non confirmé.

Utilisez `PostgresLeaseStore.withLease` pour les effets à l'intérieur de la même transaction PostgreSQL.
Le protocole destinataire prend en charge `stack.stop` et `stack.resume-installed`.
La reprise lie le dernier arrêt du nœud, les générations d'applications, la release conservée, la configuration de lancement
et le placement à une nouvelle opération signée. Chaque nœud vérifie le bail
actif avant d'ouvrir son owner et avant de distribuer chaque lancement. Un lancement déjà
admis peut se terminer au travers d'un transfert de leadership. Les lancements ultérieurs exigent l'autorité
actuelle. Un plan de reprise dispose d'une fenêtre d'admission de cinq minutes. Les nouveaux déploiements et le provisionnement d'infrastructure nécessitent des adaptateurs destinataires
distincts. Voir [Reprendre les applications installées](./projects.md#resume-installed-applications). Un basculement avec état nécessite en plus
un cloisonnement (*fence*) appliqué par le service de données. Voir les [critères de livraison](./release-readiness.md).

Le contrôleur borne la fraîcheur locale **avant** sa requête à la base de données, en utilisant
une horloge monotone et une garde d'expiration basée sur l'horloge murale pour la suspension de l'hôte (et en vérifiant
`NodeLease.authorizeRenewal` avant de prolonger un bail). Une réponse retardée
ne peut pas démarrer une nouvelle durée de vie complète. Une défaillance de base de données, un renouvellement perdu ou une confirmation
expirée ramène le contrôleur au rang de suiveur. Les requêtes en attente ne peuvent pas le réactiver
après un arrêt ou un retrait demandé par un opérateur.

### Enregistrer un contrôleur ou un worker {#enroll-a-controller-or-worker}

Appliquez la migration Omnitron `016_cluster_lease` sur la base de données d'autorité partagée.
Configurez l'environnement du service démon avec `OMNITRON_CLUSTER_DATABASE_URL`.
Accordez aux contrôleurs `SELECT`, `INSERT` et `UPDATE` sur `titan_database_leases`.
Les workers n'ont besoin que de `SELECT`. Les connexions distantes exigent `sslmode=verify-full`.
Utilisez une politique de basculement de base de données qui préserve les écritures de bail acquittées.

Définissez les champs suivants dans le fichier privé `$OMNITRON_HOME/config.json` de l'instance.
Utilisez le même identifiant de cluster entre tous les participants et un identifiant de destinataire unique et stable par
installation. Épinglez le `nodeId` correspondant de chaque cible dans sa topologie de pile. L'adresse d'un nœud
peut changer indépendamment de l'identité qui a accepté une allocation.

```json
{
  "cluster": {
    "enabled": true,
    "clusterId": "west",
    "recipientId": "edge-01",
    "discovery": "postgres",
    "leaseTtlMs": 15000,
    "heartbeatInterval": 2000
  }
}
```

Les deux champs de temporisation sont optionnels. Chaque bail doit couvrir au moins trois intervalles de battement
de cœur (*heartbeat*). Les contrôleurs ont également besoin d'une identité de flotte locale pour l'élection. L'enregistrement
durable d'un worker rejette une configuration manquante ou une identité différente au redémarrage.
Les flottes ordinaires à contrôleur unique peuvent utiliser le mode désactivé par défaut.

## Service RPC `OmnitronCluster` {#omnitroncluster-rpc-service}

| Méthode | Auth | Effet |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin ou service du plan de contrôle | Coordination, motif d'autorité, époque, leader observé et fraîcheur du bail |
| `stepDown()` | administrator | Rétrograder localement, libérer cette époque et attendre un intervalle de bail avant de concourir à nouveau |
| `isLeader()` | viewer/operator/admin ou service du plan de contrôle | Indique si ce contrôleur détient actuellement un octroi frais confirmé |

```bash
omnitron cluster status
omnitron cluster step-down
```

Le statut inclut `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` et
les opérations destinataires prises en charge par ce backend dans `fencedOperations`.
Utilisez `omnitron --json cluster status` dans l'automatisation. `participant` distingue un
contrôleur, un worker enregistré et un démon autonome. Les workers signalent leur identité
enregistrée. Un pair historique dépourvu du service de diagnostics renvoie une participation inconnue
et un code de sortie CLI non nul. La vérification préalable de reprise contrôle séparément les capacités de l'owner du processus
et les preuves conservées.
`term` est une chaîne d'époque décimale, ou `null` lorsqu'aucune autorité n'a été observée.
Une observation expirée n'a pas de `leaderId`. L'ancien champ `votedFor` est supprimé.
La CLI rapporte la même autorité et les mêmes motifs que ceux renvoyés aux diagnostics de nœud de la Console.

Si la libération d'un bail ne peut pas être confirmée, le retrait (`stepDown`) signale un échec ; le contrôleur
local reste rétrogradé et le bail en base de données expire normalement. Il ne prétend
jamais qu'un autre contrôleur a déjà pris le relais. L'arrêt du processus
invalide également les résultats d'acquisition/renouvellement en attente avant de libérer l'autorité.

### Frontière de mise à niveau {#upgrade-boundary}

Préparez l'extension additive du schéma et conservez un artefact de restauration (*rollback*) vérifié
avant de remplacer un backend. Les processus master/slave existants n'ont pas besoin que la coordination de cluster
soit activée. Ne mélangez pas des contrôleurs à élection entre pairs historique et des contrôleurs à bail
dans un plan de contrôle activé : désactivez l'élection historique sur tous ses
participants avant d'admettre le nouveau mode de coordination. Ce changement seul
ne transfère pas les charges de travail en cours et ne prouve pas qu'un basculement avec état est sûr.

## Synchronisation de configuration — `ConfigSyncService` {#config-sync--configsyncservice}

Le démon crée un suivi de hachage de configuration lorsque le démarrage du cluster réussit sur un contrôleur.
Ce suivi expose des assistants de comparaison et de synchronisation. La distribution automatique
des fichiers d'écosystème entre contrôleurs n'est pas câblée dans le démarrage du démon. Provisionnez
les déclarations vérifiées sur chaque contrôleur indépendamment.

## Service RPC `OmnitronFleet` — inventaire des nœuds {#omnitronfleet-rpc-service--node-inventory}

Distinct des clusters. Une flotte est un ensemble quelconque de nœuds enregistrés ;
ils n'ont pas besoin d'élection de leader.

| Méthode | Auth | Effet |
| ------- | ---- | ----- |
| `listNodes()` | viewer | Tous les nœuds de flotte enregistrés |
| `getNode({nodeId})` | viewer | Un nœud par identifiant |
| `getSummary()` | viewer | Santé agrégée, décomptes |
| `registerNode(registration)` | operator | Ajouter un nœud à la flotte |
| `removeNode({nodeId})` | operator | Supprimer |
| `setRole({nodeId, role})` | operator | Promouvoir / rétrograder |
| `drainNode({nodeId})` | operator | Placer un blocage de placement sur le point de terminaison (`{ success, drainRevision }`) ; les processus en cours restent actifs |
| `resumeNode({nodeId, drainRevision})` | operator | Lever le blocage de placement lorsque le battement de cœur du nœud est récent (`<= 30s`) et que `drainRevision` correspond |
| `releaseOfflineNode({nodeId, drainRevision})` | admin | Lever le blocage de placement sur un nœud hors ligne et le marquer hors ligne |

### `FleetNode` {#fleetnode}

```typescript
interface FleetNode {
  id:             string;
  hostname:       string;
  address:        string;
  port:           number;
  role:           'leader' | 'follower' | 'candidate' | 'database' | 'cache' | 'gateway' | 'worker';
  status:         'online' | 'offline' | 'draining' | 'joining';
  lastHeartbeat:  string | null;
  heartbeatFresh: boolean;
  drainRevision:  string | null;
  metadata:       Record<string, unknown> | null;
  apps?:          string[];
  createdAt:      string;
}
```

`FleetSummary` rapporte également `drainingNodes` aux côtés des compteurs en ligne/hors ligne. Le drainage place un blocage d'admission sur ce point de terminaison exact (`host` insensible à la casse + `port`) afin que les nouveaux placements l'évitent tandis que les charges de travail en cours restent en ligne jusqu'à ce qu'elles soient explicitement migrées ou arrêtées.

### Vivacité de la flotte {#fleet-liveness}

L'ordonnanceur maître met à jour sa propre ligne enregistrée selon l'intervalle de contrôle de santé configuré. La santé et la connectivité distantes proviennent des vérifications effectuées sur les nœuds enregistrés et des observations authentifiées du maillage. Un appelant ne peut pas mettre à jour la vivacité d'un nœud arbitraire en fournissant son identifiant.

Le seuil de détection hors ligne de la flotte est piloté par
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`
(`90_000 ms` par défaut).

## `OmnitronNodes` — gestion étendue des nœuds {#omnitronnodes--extended-node-management}

Le service de flotte maintient le registre en direct ; `OmnitronNodes` maintient
l'**inventaire enregistré** (nœuds déclarés, identifiants SSH,
historique de santé). Ils se chevauchent mais remplissent des rôles différents.

Principales catégories de méthodes :

- **Inventaire** : `listNodes`, `getNode`, `addNode`,
  `updateNode`, `removeNode`.
- **Connectivité** : `checkNodeStatus`, `checkAllNodes`,
  `triggerNodeCheck`.
- **Historique** : `getCheckHistory`, `getUptimeBar`,
  `getNodeHealthSummaries`.
- **SSH** : `listSshKeys`.
- **Configuration des vérifications** : `getCheckConfig`, `setCheckConfig`
  (délais d'expiration ping/SSH/omnitron).
- **Déploiement et enregistrement Linux (admin)** : `inspectUserEnrollment`,
  `completeSystemReceiver`, `sealSystemPreparation` aux côtés des opérations de livraison,
  de prévisualisation, de transition et de paire d'utilisateurs (56 méthodes publiques au total).

### Barres de disponibilité {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` renvoie
l'historique de santé regroupé par segments temporels. L'application web utilise
cela pour les barres de disponibilité vert/jaune/rouge.

| Paramètre | Valeur par défaut (méthode RPC) |
| --------- | ------------------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 min par segment) |

Chaque segment rapporte la disponibilité ping / omnitron sous forme de pourcentage
`0.0–1.0`. (Le worker de surveillance de santé du démon conserve une fenêtre
de rétention plus longue — `retentionDays: 90`, `uptimeIntervalMs:
86_400_000` — mais ces paramètres régissent le stockage des vérifications, et non le fenêtrage par défaut de cette méthode.)

## Synchronisation d'état — Service `OmnitronSync` {#state-sync--omnitronsync-service}

Le mécanisme de réplication maître-esclave. Les esclaves collectent localement les métriques, les journaux, les traces et les événements d'alerte. Le maître récupère les lots via la connexion Netron authentifiée toutes les 15 secondes, les ingère, puis accuse réception des identifiants acceptés, en double ou explicitement rejetés. Les entrées en échec restent en attente.

| Méthode | Effet |
| ------- | ----- |
| `drainBuffer({limit?})` | Côté esclave : récupérer les données en attente sans attendre la synchronisation périodique |
| `ackDrained({ids, receipt?})` | Libérer atomiquement les identifiants et enregistrer leur résultat (validé, rejeté ou non vérifié) |
| `getSyncStatus()` | Taille en octets et ancienneté mesurées de la file, historique durable des accusés de réception, progression contiguë et pertes enregistrées |

Pour l'historique conservé, utilisez `readUnverifiedMetrics` et `acknowledgeReconciliation` via la [réconciliation par le contrôleur](#reconcile-historical-metric-receipts). Les méthodes réservées aux machines `issueAlertDrill` et `inspectAlertDrill` assurent le côté worker du [test de remise des alertes](./observability.md#alert-drill).

### Identifiants de connexion {#connection-credentials}

Pour les nœuds enregistrés, le contrôleur ouvre toujours un tunnel SSH Xec vers le démon et ne présente son jeton porteur qu'au listener de bouclage numérique. Un port TCP public accessible seul permet uniquement une sonde de vivacité. Le composeur de maillage intégré génère un identifiant `service_role` d'une durée de cinq minutes pour chaque nœud. Il renouvelle cet identifiant sur le même pair Netron 30 secondes avant son expiration, en regroupant les appels concurrents et les lectures de battement de cœur. Le tunnel SSH et les opérations en cours restent en place. Le nœud vérifie indépendamment l'identité signée et son expiration à chaque invocation.

Le renouvellement d'identifiant dispose d'un délai limite de dix secondes. Un échec empêche l'envoi de l'opération en attente et rétablit la connexion avec un nouvel identifiant ; il ne rejoue pas une mutation applicative. Une signature rejetée efface le secret de signature du nœud mis en cache, tandis qu'un délai d'attente de transport ne considère pas que le secret est erroné. L'état du maillage expose `credentialExpiresAt`, `credentialRefreshedAt` et `lastCredentialError`, sans aucun matériel d'identifiant. La CLI et la Console distinguent une identité expirée d'une connexion authentifiée saine.

Mettez à jour le maître avant les nœuds lors de l'introduction de l'expiration des jetons par appel : les anciens maîtres ne peuvent pas renouveler l'identité d'un pair admis. Un composeur personnalisé peut fournir `refreshCredential` et `expiresAt` ; les identifiants non renouvelables nécessitent une nouvelle connexion après expiration. Une connexion simple non authentifiée peut sonder la vivacité mais ne peut pas répliquer.

L'authentification du maillage exige que le démon distant confirme un principal `service_role` avec une expiration finie. Un ping prouve l'accessibilité. La lecture d'une version de publication pour l'admission, l'interrogation d'une boîte d'envoi et l'émission de commandes nécessitent toutes le pair authentifié. Plusieurs identifiants de nœuds enregistrés pointant vers la même adresse de démon rendent cette adresse indisponible pour le contrôle tant que l'enregistrement n'est pas sans ambiguïté.

Les déploiements de stacks utilisent le même hôte de démon enregistré, le même port et l'identifiant de nœud optionnel que le maillage. Une défaillance du registre ou du magasin de confiance arrête le déploiement avant l'envoi SSH.

Pour l'amorçage SSH, comparez l'empreinte d'hôte observée avec une copie fiable indépendante avant de l'approuver. L'automatisation utilise l'empreinte épinglée enregistrée pour l'hôte, le port SSH et l'utilisateur exacts. Sans empreinte épinglée, Xec exige une entrée correspondante existante dans le fichier `known_hosts` du compte contrôleur. Une nouvelle machine nécessite une décision de confiance explicite avant de pouvoir recevoir des identifiants. [Inspectez et approuvez une clé d'hôte.](./terminal.md#verify-the-host-before-connecting)

### Configuration de synchronisation — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

Conçu pour une réplication **cohérente à terme** :
- Les esclaves mettent en tampon les catégories de données activées dans un SQLite WAL local avec `synchronous=FULL`. Le budget d'octets configuré peut évincer les entrées non remises les plus anciennes ; ces pertes sont enregistrées.
- La récupération par le maître reprend après une reconnexion authentifiée ; les entrées en échec restent en mémoire tampon.
- Les nouvelles tentatives de connexion utilisent un backoff exponentiel ; les processus applicatifs continuent de fonctionner indépendamment.
- Lots idempotents — sûrs à réessayer.
- Résolution des conflits : l'horodatage du maître l'emporte pour la configuration ; les données des esclaves sont uniquement en ajout.

### Flux de synchronisation {#sync-flow}

```mermaid
sequenceDiagram
  participant Slave
  participant Buffer as Slave buffer
  participant Master

  loop continuously
    Slave->>Buffer: append metric/log/trace/alert
  end
  loop master heartbeat (15s default)
    Master->>Slave: drainBuffer({limit: 1000})
    Slave->>Buffer: read pending entries
    Slave-->>Master: batch (entries remain pending)
    Master->>Master: ingest with deduplication
    alt confirmed outcome
      Master->>Slave: ackDrained({ids, receipt})
      Slave->>Buffer: acknowledge confirmed IDs
    else failure
      Master->>Master: retain diagnostic cause<br/>retry later
    end
  end
```

Si le maître est hors ligne, les applications esclaves continuent indépendamment. La réplication conserve les données jusqu'à concurrence du budget de tampon configuré. Lorsque le maître revient, les données en attente sont vidées lors des passages suivants ; l'état conserve également la trace de toute perte éventuelle.

### Lecture séparée de la connexion, du retard et de la remise {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` et les détails de nœud dans la Console utilisent la même interprétation via le point d'entrée compatible navigateur `@omnitron-dev/omnitron/sync-reading` :

```typescript
import {
  PULL_OVERDUE_MS,
  syncFinding,
  inSync,
  syncSeverity,
  syncWords,
  syncProgressWords,
  historyWords,
  meshReading,
} from '@omnitron-dev/omnitron/sync-reading';
import type { IMeshNodeStatus } from '@omnitron-dev/omnitron/dto/services';

export function summarizeNodeSync(mesh: IMeshNodeStatus) {
  const reading = meshReading(mesh);
  const finding = mesh.syncStatus ? syncFinding(mesh.syncStatus) : null;
  return {
    overdueMs: PULL_OVERDUE_MS, // 60_000 ms (four missed default 15s sweeps)
    connection: reading.connection,
    replication: reading.replication,
    healthy: finding ? inSync(finding) : false,
    severity: finding ? syncSeverity(finding) : 'warning',
    summary: finding ? syncWords(finding) : reading.replication,
    frontier: finding?.evidence ? syncProgressWords(finding.evidence) : null,
    history: finding?.history?.map(historyWords) ?? [],
  };
}
```

Un canal RPC connecté prouve l'accessibilité, pas la réplication. Un état récent est requis avant que le maître ne signale une progression. Une file vide est vidée ; un accusé de réception récent avec une file jeune suit le rythme. Des données en attente anciennes sont en rattrapage, et une file sans accusé de réception récent est en retard. Les durées sont mesurées sur le nœud source afin que le décalage d'horloge de l'hôte ne crée pas de retard fictif.

Les nouveaux nœuds signalent la taille exacte des charges utiles en octets UTF-8. `bufferSize` couvre les charges utiles en attente ; `retainedBufferSize` inclut également les entrées libérées en attente de rétention. Aucune des deux valeurs ne correspond à la taille sur le système de fichiers de SQLite, de ses index ou de son WAL. Un singleton maintenu par des déclencheurs transactionnels ainsi que des recherches indexées fournissent l'état sans parcourir toute la file à chaque interrogation. Les schémas hérités utilisent une solution de repli mesurée.

L'objet optionnel `evidence` survit au remplacement du démon et à la rétention normale :

| Champ | Signification |
| ----- | ------------- |
| `epoch`, `since`, `firstTrackedId` | Portée de l'historique enregistré ; aucune garantie n'est déduite pour les données antérieures |
| `producedThrough` | Séquence locale la plus élevée générée dans ce tampon |
| `releasedThrough` | Séquence contiguë qui n'est plus en attente ; peut inclure des rejets ou des évictions |
| `committedThrough` | Accusés de réception durables et contigus de charges utiles depuis `firstTrackedId` ; s'arrête à une entrée en attente, non vérifiée ou perdue |
| `committedRows` | Entrées confirmées par une validation initiale en base de données ou par une réconciliation ultérieure liée à la charge utile |
| `discardedRows` | Entrées rejetées de façon permanente et libérées après enregistrement du refus |
| `unverifiedRows` | Entrées libérées sans preuve durable de charge utile |
| `evictedRows` | Entrées non remises supprimées en raison des limites locales du tampon |
| `lastCommittedAt`, `lastLossAt` | Horodatages persistés pour les validations confirmées et les pertes connues |
| `reconciliation` | Valeurs ultérieures `verifiedRows`, `restoredRows`, `lastReconciledAt` et portée de preuve (`master` ou `source`) |

Un compteur `unverifiedRows` à zéro couvre cette époque enregistrée à partir de `firstTrackedId`. Les lignes plus anciennes en mémoire tampon peuvent avoir `syncOutcome = NULL` parce que leur récepteur est antérieur à la comptabilisation des accusés de réception. Cette absence n'établit ni la persistance ni la perte ; elles se situent en dehors de cette frontière de réconciliation et ne sont pas certifiées silencieusement.

Ces champs de séquence sont des chaînes de caractères, préservant la précision entière. La frontière avant la première entrée suivie signifie qu'aucun accusé de réception contigu n'a encore été prouvé. Les compteurs s'appliquent à l'époque de suivi indiquée. Les pertes restent visibles même lorsque la file devient vide ; un redémarrage ou un passage de rétention ne doit pas les effacer.

Le maître persiste le résultat de chaque accusé de réception dans la même transaction que ses données. Une réponse perdue et un lot répété conservent ce résultat : un rejet précédent ne devient jamais un doublon validé. Si l'enregistrement d'un rejet échoue, la source maintient cette entrée en attente. À partir de la migration `015_persistent_metrics`, les métriques sont écrites via l'adaptateur PostgreSQL de Titan dans cette même transaction. Les accusés de réception réussis prouvent donc que la charge utile et son entrée de registre ont toutes deux été validées. L'horodatage d'origine de la mesure et le nœud source authentifié sont préservés.

Sur les démons esclaves mis à jour, l'adaptateur SQLite de Titan écrit l'historique des graphiques et la boîte d'envoi de réplication en une seule transaction. Un échec d'écriture dans la boîte d'envoi annule les deux ; les nouvelles tentatives avec les mêmes identifiants d'échantillon n'ajoutent pas de doublons dans la file. Cela remplace le filigrane d'interrogation qui pouvait ignorer des échantillons retardés. La rétention des graphiques ne supprime jamais les entrées de la boîte d'envoi non remises.

Les `unverifiedRows` historiques ne sont pas automatiquement promues lors d'une mise à niveau. Une ancienne destination en mémoire peut avoir reçu des valeurs sans persister leurs échantillons d'origine. Les nœuds plus anciens peuvent recevoir de nouveaux accusés de réception durables immédiatement, mais nécessitent leur propre mise à jour du backend pour bénéficier de la boîte d'envoi locale atomique. Les limites du tampon et les compteurs de pertes connues continuent de s'appliquer ; consultez les [diagnostics de persistance des métriques](./observability.md#metric-persistence-and-confirmation).

### Réconcilier les accusés de réception de métriques historiques {#reconcile-historical-metric-receipts}

Utilisez `omnitron --json node reconcile <node>` pour inspecter les entrées de métriques conservées et libérées. Ajoutez `--restore` lorsque vous souhaitez réparer l'historique identifié. Les pages sont bornées en entrées et en octets, fixent l'époque et la frontière source, et renvoient un curseur par jeu de clés. La collecte normale et la réplication continuent indépendamment.

Un échantillon ne correspond que lorsque le nom de sa métrique, son application, son nœud source, ses étiquettes, son horodatage d'origine et sa valeur correspondent. Les graphiques rééchantillonnés ne sont pas des échantillons sources exacts. La réutilisation d'une identité avec un contenu différent fait échouer la transaction. L'historique manquant est restauré à l'aide de la même identité d'échantillon stable et du même adaptateur PostgreSQL de Titan que lors de l'ingestion normale. La restauration d'un ancien point ne remplace pas la dernière valeur de jauge.

Le journal `sync_reconciliations` du maître enregistre une nouvelle preuve `present` ou `restored`, le hachage de la charge utile, l'identité de l'échantillon, l'époque source, le résultat d'origine du registre, l'identifiant d'accusé de réception et l'heure de vérification. Les échantillons restaurés, les preuves et les compteurs récapitulatifs sont validés ensemble. L'affirmation d'origine `sync_ingested` est préservée : une réparation effectuée aujourd'hui ne prouve pas que le récepteur hérité a validé les données lors de leur remise initiale.

Sur la source, la preuve doit correspondre à la charge utile immuable encore conservée et à l'époque. Son journal, la décrémentation de `unverifiedRows` et l'incrémentation de `committedRows` sont validés en une seule transaction SQLite WAL/FULL. L'accusé de réception réserve l'écrivain SQLite avant de lire l'instantané source, afin qu'une ingestion en direct concurrente ne puisse pas invalider une promotion différée de lecture vers écriture. Les champs d'origine `syncOutcome` et `syncedAt` restent inchangés. Les pages répétées et les réponses perdues ne peuvent pas compter ou restaurer une entrée deux fois. Réessayez avec le même curseur après un échec ; aucune réinitialisation de file ni restauration de base de données n'est nécessaire. Les autres catégories, les charges utiles élaguées, les entrées rejetées, les contenus en conflit et toute autre époque ne peuvent pas être certifiés par ce chemin de récupération de métriques.

Le journal optionnel dispose de son propre historique `sync_reconciliation_migrations` protégé par somme de contrôle, utilisant l'exécuteur de migrations public d'Omnitron via Titan/Kysera. Il ajoute deux tables et laisse le registre central inchangé. Un worker audité compilé avec le même code peut réconcilier un nœud plus ancien parallèlement à son démon en cours d'exécution, sans modifier la propriété de l'application ni les unités de service. Épinglez et vérifiez le worker, utilisez les dépendances natives existantes du nœud, et testez d'abord la réouverture de sa base de données avec l'ancien runtime. La CLI normale utilise RPC et n'installe jamais de worker implicitement.

La restauration respecte `monitoring.metrics.historyMaxAge` ; les données déjà validées et manquantes après rétention ne sont pas silencieusement ressuscitées. Une preuve enregistre une validation passée, et non une conservation illimitée de la charge utile ni la disponibilité d'un réplica ou d'une sauvegarde. Les journaux de preuves conservent les hachages et les identités indépendamment de la rétention des graphiques et des files, sans les charges utiles complètes. Tant qu'il subsiste une lacune historique non résolue ou une perte enregistrée, la frontière contiguë reste prudente et peut demeurer à sa limite précédente. Elle ne progresse au-delà de cette incertitude que lorsque toutes les lacunes sont réglées et qu'aucune perte connue ne subsiste. La CLI et la Console distinguent les compteurs vérifiés/restaurés de l'historique non résolu ; un journal de preuves illisible demeure une erreur de diagnostic explicite.

### Historique antérieur aux accusés de réception {#history-before-delivery-receipts}

Les données antérieures à `firstTrackedId` ne disposent d'aucune preuve de livraison durable d'origine. La commande ordinaire `node reconcile` reste délibérément à l'intérieur de la frontière suivie. Un audit distinct de l'historique conservé permet d'établir ce qui existe actuellement sans réécrire les déclarations initiales ni faire reculer cette frontière.

Procédez dans cet ordre pour récupérer l'historique existant :

1. Préservez des instantanés SQLite cohérents sur leurs nœuds d'origine avant que la rétention de la file d'attente ne supprime davantage de preuves. Inventoriez les instantanés plus anciens et les sauvegardes PostgreSQL ; excluez les bases de données de validation et les enregistrements synthétiques de tests de fumée.
2. Vérifiez les identités de sources qui se chevauchent par rapport à leur contenu complet. Fusionnez les instantanés répétés selon la séquence de tampon d'origine ou l'UUID du journal. Enregistrez les empreintes des fichiers sources, les bornes temporelles exactes, le nombre de lignes et toute plage de séquences manquante.
3. Inspectez les pages bornées par rapport à la destination. Une métrique doit correspondre à son nom, sa valeur, son horodatage et ses étiquettes normalisées d'origine. Une jauge rééchantillonnée n'est pas une mesure d'origine. Les anciens journaux SQLite conservaient les millisecondes plutôt que leur séquence en microsecondes transmise : comparez à la précision conservée, en incluant tous les champs structurés et le nombre d'enregistrements identiques.
4. Restaurez uniquement les enregistrements éligibles manquants. `reconcileHistoryPage` utilise l'adaptateur transactionnel PostgreSQL de Titan ; les charges utiles, les preuves de page et les compteurs de progression sont validés ensemble avec des paramètres PostgreSQL durables. Gardez le transport authentifié, le runtime natif et les budgets mémoire/pagination explicites dans le worker de maintenance audité. Le démon n'en installe ni n'en exécute jamais implicitement.
5. Répétez une comparaison de contenu en lecture seule après la récupération. Conservez les instantanés et le rapport d'audit, y compris toute plage non résolue ou limitation de précision.

Les fichiers bruts peuvent fournir des événements supplémentaires absents des instantanés de base de données. Conservez les fichiers d'origine sur leur hôte, y compris une plage d'octets fixe pour les fichiers actifs. N'importez que les enregistrements dotés d'un horodatage absolu fiable et d'une identité d'événement sans ambiguïté. Vérifiez à la fois le contenu structuré complet ainsi que l'heure et le message de l'événement existant avant d'insérer : une discordance de métadonnées constitue un cas non résolu explicite, et non une autorisation d'ajouter un doublon ou d'écraser l'ancienne ligne. Gardez archivées les lignes non datées et les entrées multilignes incomplètes ; un décompte de lignes physiques ne correspond pas à un décompte d'événements perdus.

Une collision d'heure et de message ne peut être résolue qu'avec des preuves d'identité supplémentaires. Par exemple, deux enregistrements de cycle de vie adjacents peuvent mentionner des valeurs `workerId` différentes à la même milliseconde. Comparez les lignes d'origine, leurs empreintes et tous les champs stockés avant de les traiter comme deux événements distincts. Une valeur de métadonnée différente ne suffit pas à elle seule à établir si l'événement est manquant ou si le même événement a été transformé.

Consignez une récupération vérifiée sous la forme d'un nouveau `HistoryManifest` avec `resolvesGap` : `sourceId`, `gapIndex`, `gapDigest` (issu de `historyGapDigest`), `evidenceDigest` et une `explanation` concise. La référence doit correspondre à une source déjà vérifiée sur le même nœud et dans la même catégorie, avec un nombre d'écarts positif connu égal au nombre attendu de la nouvelle source. Le manifeste d'origine et les preuves de page restent inchangés. Des comptages inconnus, des empreintes modifiées, des récupérations concurrentes et des enregistrements expirés ne peuvent pas clore un écart. Seule la transaction finale contenant chaque ligne attendue et la chaîne de hachage correcte expose la preuve de récupération distincte. Il s'agit d'opérations de maintenance contrôlées, et non d'un nouvel appel RPC acceptant des indicateurs de résolution arbitraires.

`sync_history_sources` stocke les manifestes immuables et la progression ; `sync_history_pages` stocke les empreintes de pages ordonnées et les résultats de validation. Leur historique de migration distinct, protégé par somme de contrôle, utilise l'exécuteur Omnitron/Titan/Kysera. Les pages forment une chaîne de hachage dont le condensat final et le nombre total de lignes doivent correspondre au manifeste source. Une réponse perdue peut rejouer la même page ; des données modifiées, une chaîne rompue ou une identité en conflit font échouer la transaction. Un import partiel reste explicitement partiel. L'ingestion normale, les jauges en direct, les compteurs de sources et la propriété des applications ne sont pas affectés.

Inspectez la couverture avec `omnitron node check <node>` ou développez **Historique antérieur aux accusés · couverture et écarts** dans les diagnostics du nœud de la Console. Les deux lisent le même DTO `history` : bornes temporelles de la source, lignes vérifiées/attendues, comptages présents/restaurés, heure de vérification, précision d'horodatage conservée et écarts explicites. Un écart récupéré affiche son explication, son heure de vérification et son identifiant de source distinct sous `resolved` ; les écarts non résolus restent visibles. Une plage source vérifiée ne certifie pas l'historique antérieur. Un nombre inconnu de lignes manquantes reste inconnu ; une file d'attente vide ne peut pas le transformer en zéro.

Respectez la politique de rétention configurée pendant la réparation. La récupération des métriques refuse les points au-delà de son horizon d'historique. Les journaux manquants situés hors de l'horizon de journaux sélectionné sont comptabilisés en tant que `expiredRows` et demeurent dans les archives sources préservées ; ils ne sont pas réinsérés pour être aussitôt purgés à nouveau. Les preuves de validation décrivent un audit à un instant donné, et non une conservation permanente de chaque charge utile. Les sauvegardes de base de données peuvent prouver de manière indépendante les UUID de journaux existants et leur contenu intégral sans créer une seconde copie dans la table active.

### Bundles natifs de nœuds reproductibles {#reproducible-native-node-bundles}

Préparez les mises à jour natives du démon à côté de la version en cours d'exécution. Un bundle incluant `package-lock.json` est installé avec `npm ci --omit=dev` ; l'installateur refuse toute modification de ce fichier de verrouillage avant de publier le répertoire candidat. Les bundles plus anciens sans verrou conservent leur chemin d'installation, mais les versions de leurs dépendances transitives ne sont pas figées. Incluez et validez un verrou lors de la préparation d'un déploiement reproductible sur la flotte.

L'installation et l'activation sont distinctes. L'installation vérifie l'empreinte de l'archive, installe dans un nouveau répertoire voisin, exécute sa CLI et enregistre l'arbre de dépendances obtenu. La réutilisation de cette version vérifie son reçu d'installation complet. Elle ne répare pas sur place une version en cours d'exécution. Les dépendances natives doivent être compilées et testées pour le système d'exploitation, l'architecture et le runtime Node cibles ; un runtime figé sur macOS ne constitue pas un bundle Linux.

Un démon qui détient encore des processus applicatifs nécessite un redémarrage contrôlé pour une mise à jour complète du nœud. Capturez d'abord l'inventaire exact des applications en cours d'exécution et arrêtées, la politique de démarrage du projet, la version actuelle du framework, l'unité de service, l'état privé et la file de réplication. Chaque application doit déclarer si ses dépendances sont indépendantes ou fournir un contrat de liaison au framework réversible. Vérifiez à la fois la liaison candidate et la restauration de la liaison précédente sur des copies isolées avant la maintenance. Préservez les versions d'applications, les identifiants et les données lors d'un retour arrière ; ne restaurez jamais une ancienne base de données de réplication par-dessus des entrées collectées après la sauvegarde.

Avant l'activation, Omnitron lit les déclarations d'amorçage sur disque des applications précédemment en ligne à l'aide du lecteur isolé du candidat, de l'exécutable Node serveur, des arguments de préchargement, du répertoire de travail et de l'environnement privé. Un échec de lecture refuse la transition avant qu'un processus ne soit arrêté ou qu'une dépendance ne soit reliée ; la CLI et la Console reçoivent le même échec de mise à niveau. L'environnement reste sur le nœud et n'est pas inscrit dans les reçus d'inventaire ou de récupération. Les chemins d'amorçage identiques sont vérifiés une seule fois, les applications hors ligne ne sont pas importées et les applications classiques demeurent couvertes par leurs contrats de liaison et de santé. La lecture dispose d'un délai global de deux minutes. Cela valide le chargeur par rapport aux liaisons d'application actuelles, sans remplacer le test des liaisons candidates sur des copies isolées.

Une lecture de déclaration n'importe pas chaque module worker. Avant de basculer un runtime d'application isolé ou épinglé, vérifiez son graphe physique complet de dépendances npm ainsi que les empreintes des paquets et les extensions natives. Une dépendance déclarée comme `process`, `buffer` ou `events` est un paquet npm même si Node possède un module intégré du même nom ; un manifeste qui lui substitue le module intégré peut passer une vérification d'empreinte tout en échouant sur un import tel que `process/`. Conservez le vérificateur et l'instantané des dépendances de chaque enregistrement avec ses artefacts, et rejetez les instantanés incomplets avant d'arrêter les applications.

Mettez à jour un nœud à la fois. Vérifiez l'état de santé, l'authentification RPC et la progression de la réplication de chaque application qui s'exécutait précédemment avant de passer au nœud suivant. Un démon en cours d'exécution ne suffit pas à lui seul à valider ce contrôle. Le [workflow de transfert du backend](./backend-handoff.md) ne devient disponible qu'après une transition vers un propriétaire résident préparée séparément ; une mise à niveau normale de bundle ne modifie pas silencieusement la propriété des processus ni le compte système.

### Mises à niveau progressives et remplacement de base de données {#rolling-upgrades-and-database-replacement}

Mettez à niveau le maître et les nœuds indépendamment. Les nouveaux maîtres joignent un reçu versionné contenant `committedIds` et `discardedIds` ; les anciens nœuds ignorent le champ supplémentaire. Les nouveaux nœuds continuent d'accepter les anciens acquittements en les enregistrant comme non vérifiés. Un worker qui pousse uniquement vers un récepteur personnalisé doit prendre en charge la récupération authentifiée (pull) avant la mise à niveau de son contrôleur. Vérifiez l'obtention d'un état du maillage récent et d'un nouveau reçu avant de poursuivre le déploiement.

Les identifiants en attente existants restent inchangés pendant la migration SQLite. Les nouvelles entrées ajoutées utilisent sur le réseau une époque de tampon aléatoire persistante et une séquence. Une nouvelle base de données locale ne peut donc pas entrer en collision avec les identifiants de la base précédente dans le registre du maître. Un reçu provenant d'une autre époque est refusé. Restaurer un instantané de base de données n'équivaut pas à créer une nouvelle base de données : restaurez l'intégralité de son état ensemble et coordonnez la relecture avec le maître. Ne copiez pas de tables et ne réinitialisez pas les séquences manuellement.

Les preuves SQLite utilisent l'exécuteur de migrations public d'Omnitron, adossé à Titan et Kysera. Les modifications de schéma et l'historique des migrations sont validés ensemble. La migration est additive et ne comporte pas de retour arrière automatique destructif. Les maîtres plus anciens peuvent acquitter les nouveaux lots des nœuds, mais leurs reçus restent non vérifiés. Dès qu'un nœud commence à émettre des identifiants qualifiés par époque, rétrograder son binaire nécessite un plan de compatibilité explicite : un producteur plus ancien reviendrait à des identifiants numériques et pourrait renvoyer une entrée en attente sous une clé de registre différente. Les vérifications de compatibilité du backend couvrent à la fois les registres de migration du maître et des nœuds locaux. La migration du maître `014_replication_receipts` marque les résultats historiques comme non vérifiés car les rejets antérieurs ne peuvent pas être déduits de manière fiable. Le registre de déduplication dispose d'une fenêtre de rétention ; il ne s'agit pas d'une archive « exactement une fois » illimitée.

## Livrer une mise à jour système Linux {#linux-system-delivery}

Un hôte Linux enregistré peut recevoir un opérateur qualifié et un plan d'hôte
pendant que ses services actuels continuent de fonctionner. Traitez la livraison
et l'activation comme des approbations distinctes. Utilisez un compte
administrateur et conservez les identifiants de boîte de réception d'origine,
les empreintes de manifeste et les revues pour chaque hôte.

| Étape | Commande | Preuves à conserver |
| --- | --- | --- |
| Identifier l'hôte | `omnitron fleet rollout delivery-recipient <node>` | Enregistrement administratif épinglé. Cette commande lit l'enregistrement du contrôleur sans contacter le nœud. |
| Admettre l'archive du récepteur | `omnitron fleet rollout import-receiver-catalog <directory>` | Revue du catalogue local de l'archive d'origine et preuve de qualification indépendante. |
| Lier le récepteur | `omnitron fleet rollout import-receiver <binding>` | Identifiant de boîte de réception locale et manifeste pour le destinataire sélectionné. |
| Installer le récepteur | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` renvoie une empreinte. `install` et `inspect` nécessitent cette empreinte et le manifeste d'origine. Les budgets de volume avant transfert et après décompression réservent `runtimeReserveBytes` (1/64 de la capacité, 1 à 8 Gio) plus l'archive, le vérificateur, la source, la copie et l'arrondi sur `/root` et `/root/.omnitron-maintenance/runtime/releases` (lorsque des relevés de volume complets existent, les refus pour déficit ajoutent les manques exacts en octets par rôle). Les refus de réserve confirmés avant copie enregistrent `runtime-copy-refused` (`copy-refused.json`, audit `refused-before-copy`) ; un emplacement vide au résultat inconnu enregistre `passive-receiver-vacancy` (`replayAuthorized: false`). Utilisez `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> ...` avec un inspecteur installé indépendant pour achever un récepteur passif non résolu sans rejouer l'installation d'origine. Le retrait d'un téléversement de récepteur passif enregistre un reçu durable `upload-retired.json` afin que la préparation de catalogue ultérieure n'exécute `verify-tree` que sur les emplacements retirés avant de se rabattre sur le transfert de catalogue ordinaire. L'installation laisse la sélection du runtime inchangée. |
| Importer un opérateur ou un plan | `omnitron fleet rollout delivery-import <binding>` | Une boîte de réception locale et un manifeste distincts pour chaque livraison. |
| Livrer les entrées | `omnitron fleet rollout delivery <operation> <inboxId>` | Conservez l'empreinte du destinataire issue de `review`. Utilisez-la pour `operator` ou `plan` ainsi que pour `inbox-status` ou `inspect` ultérieurement. La préparation du catalogue noyau (`stageCatalogRuntime`) réutilise le `runtime.tgz` conservé d'un récepteur passif vérifié via l'entrée standard sans téléverser à nouveau des octets identiques. |
| Examiner le basculement | `omnitron fleet rollout system-transition prepare <inboxId>` | Utilisez la boîte de réception **plan**, son manifeste, la revue du destinataire et la révision de sélection native. Vérifiez les piles renvoyées ainsi que le nombre d'applications et de conteneurs avant d'approuver. |
| Observer, sceller ou revalider un basculement direct | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|observe-external\|status` / `system-seal <review\|seal\|observe> <inboxId>` / `system-revalidate <review\|apply\|observe> <inboxId>` | `system-preview` valide les aperçus de runtime conservés et le démarrage de restauration enregistré (`coldStackAdmissionProtocol: 1`, `runtimeRestartProtocol: 1`) ; `observe-prepare` remonte un diagnostic borné `refusal-<hostReview>-<uuid>.json` en cas d'échec sans répéter la préparation ; `observe-external --review <sha256>` réconcilie une installation directe achevée indépendamment sur un plan schema-5 non tenté à l'aide de l'empreinte de reçu `runtime update status --journal` acceptée de l'hôte ; `system-seal` (ou `xec update seal-deploy`) scelle une préparation directe non confirmée via un opérateur vérifié indépendant sans démarrer de remplacement ; `system-revalidate` (ou `xec update revalidate-deploy`) renouvelle une fois une sélection de lancement à piles préservées scellée via un opérateur de renouvellement indépendant avec des entrées durables de tentative, d'acquittement et de vérification (`node.system-transition.revalidate.<op>`). |
| Paire du gestionnaire utilisateur Linux | `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Enrôlement en lecture seule (`user-enrollment`, `schema: 1`, `activationAuthorized: false`), dépôt d'une archive d'opérateur de gestionnaire utilisateur qualifiée (`xec host-operator --user-pair`), observation et livraison d'un plan `userDeploymentPolicy` schema-1, et exécution ou observation de la commande de paire utilisateur résidente approuvée (`xec update deploy <policy>` avec `kind: 'user'`). |

Il s'agit de noms de commandes. Utilisez l'option `--help` de la CLI épinglée
pour connaître les entrées requises. Seul `apply` de la transition peut demander
le basculement examiné. `apply` et `recover` exigent tous deux l'empreinte de
préparation d'origine dans `--review`, en plus de l'empreinte du destinataire
dans `--recipient-review`.

#### Mettre en service un hôte Linux vierge comme esclave résident {#commission-empty-linux-slave}

Pour un nouvel hôte Linux ne disposant pas encore de services systemd Omnitron
installés (les gestionnaires systemd système et utilisateur signalent tous deux
l'absence de `omnitron-owner.service` et `omnitron-daemon.service`), mettez en
service la paire d'unités arrêtée en trois étapes distinctes :

1. Sous le compte de service non-root dédié (avec `OMNITRON_HOME` égal à son
   `~/.omnitron`), inspectez et écrivez uniquement la politique d'esclave
   résident (`config.json` avec `executionHost.enabled: true`, suivie par
   `runtime/initial-slave.json`) :
   `omnitron --json service initialize-system-slave --check` suivi de
   `omnitron --json service initialize-system-slave <review>`.
2. Sous le même compte dédié, préparez les unités système avec
   `omnitron service install --scope system --prepare`, puis publiez le premier
   enregistrement de supervision privé (`supervision.json` et `execution/`,
   suivi par `runtime/initial-supervision.json`) :
   `omnitron --json service publish-initial-system-plan --check` suivi de
   `omnitron --json service publish-initial-system-plan <review>`.
3. En tant qu'administrateur de l'hôte (`root`, en utilisant un runtime vérifié
   indépendant dans un environnement propre avec `HOME=/root` et sans
   `OMNITRON_HOME`, `NODE_OPTIONS` ni `NODE_PATH`), examinez, installez ou
   observez la paire d'unités arrêtée dans `/etc/systemd/system` (qui écrit des
   marqueurs sous `/var/lib/omnitron-system-pair` et renvoie le code de sortie
   `1` sur `partial`) :
   `omnitron --json service system-pair-initial <review|install|observe> --publication <base64url> [--review <digest>]`.

Pour un remplacement direct à froid sans surveillance A→C des trois rôles sur
systemd Linux (y compris systemd 249, avec des arguments `systemd-run`
littéraux), utilisez `xec update deploy <policy>` ou
`xec update host-auto <policy>` lorsque le candidat C annonce
`directPairRestartProtocol: 1` (qualifié sur Node `22.23.4` ou `24.10.0` avec
deux reçus de build natif consécutifs `[A, C]`, en répétant la restauration
automatique après 3 vérifications non saines sur au moins 30 s).
`xec update deploy` persiste `acceptedUnits` (empreintes SHA-256 des unités
owner/guardian) dans `operation.json` pour le prochain enrôlement de politique,
prend en charge `releaseTrees` dans la politique pour vérifier les déplacements
approuvés d'arborescences applicatives avant la préparation, lors de
l'acceptation et lors de la restauration, et ne nettoie que les fichiers
`runtime.tgz` en double vérifiés dans la boîte de réception après une
acceptation durable (tandis que les installations ordinaires de récepteurs
successeurs avec `receiverRetentionProtocol: 1` ne retirent sous bail que les
doublons `source/` et `runtime.tgz` du téléversement précédent lorsqu'un budget
RPC suffisant subsiste, jamais lors de `inspect`, et après des mises à jour à
froid confirmées de portée système ou utilisateur sous Linux, le contrôleur
déduit automatiquement les arêtes de déploiement acceptées consécutives et
distribue un bail de rétention distinct —
`service system-transition retire --retention <hex>` ou
`service user-pair-retention --request <hex>` — vérifiant les quatre dépôts
SQLite locaux, les processus actifs et les artefacts actuels, de restauration et
d'amorçage avant de détacher et de supprimer le runtime remplacé et d'auditer
`node.runtime.retention`). Avant de transférer des artefacts volumineux,
inspectez l'utilisation disque allouée sur l'hôte avec
`pnpm exec xec host-usage --node-id <uuid> --fingerprint <pin> [--tree root|outside-service|outside-workers|producer|service-data|runtime|capacity]`
(génère un pipeline en lecture seule vérifiant l'épinglage SSH avant d'exécuter
GNU `du` borné en priorité inactive, ou `df` pour la capacité et les inodes de
`/` et `/home` avec `--tree capacity`). Pour les hôtes à gestionnaire
utilisateur Linux (`kind: 'user'`), inspectez l'hôte enrôlé en lecture seule
avec `omnitron --json fleet rollout user-enrollment <file>`, enregistrez
l'archive d'opérateur vérifiée sous
`$OMNITRON_HOME/user-pair-operators/<review>` avec
`xec host-operator <commit> ... --user-pair [--native-archive <file>]`, et
exécutez `xec update deploy <policy>` pour la préparation du backend en une
seule revue, la mise en attente/vérification/libération de la passerelle épinglée
par version et destinataire (`omnitron stack maintenance --user-hold <hex>`), le
passage de relais à la paire utilisateur résidente (`verifyManagedBoot`) et le
retrait après acceptation d'au plus une copie non publiée `.install-<token>` d'un
installateur mort précédemment retiré. Utilisez
`xec update fetch <commit> ... [--baseline-catalog <file>] [--native-archive <file>]`
pour séparer les téléchargements d'archives des verrous de lecture par rapport à
un fichier `NATIVE.json` examiné ou réutiliser une archive ZIP privée vérifiée
issue de GitHub Actions,
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run | --review <digest> [--observe]]`
pour sceller une préparation directe non confirmée sans la rejouer,
`xec update revalidate-deploy <node-id> <request-id> --pins <file> --renewal <file> [--dry-run | --review <digest> [--observe]]`
pour renouveler une fois une sélection de lancement à piles préservées scellée
via un opérateur de renouvellement indépendant,
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>]`
pour retirer une entrée `pending: 'prepare'` obsolète dans le journal local
après une installation directe acceptée ou un déplacement historique vérifié
(jamais une application incertaine), et `xec host-client` pour générer un
lanceur `0700` qui abandonne les privilèges root via `runuser` pour la CLI
sélectionnée du compte de service.

**Si une réponse est perdue**, conservez la même boîte de réception. Pour une installation par récepteur, utilisez
`receiver inspect`. Pour une livraison passive, comparez `delivery inbox-status`
avec `delivery inspect`. Pour une transition, vérifiez `system-transition status` /
`observe` ainsi que les reçus d'origine de l'instance et
de l'opérateur avant d'envisager une récupération. L'envoi d'une autre requête d'application
peut interrompre un basculement déjà en cours.

### Là où l'hôte prend le relais {#linux-host-operations}

Sur le destinataire, `omnitron service system-delivery` vérifie le point de terminaison
enrôlé, le compte et l'instance physique avant de recevoir des fichiers ;
`omnitron service receiver-completion` et `omnitron service receiver-retention`
gèrent l'achèvement du récepteur passif et le nettoyage des téléversements précédents ;
`omnitron service system-preview` lit à la fois les aperçus d'exécution conservés et les vérifications
de démarrage de retour arrière enregistrées sous le compte de service ; et
`omnitron service system-transition` (`prepare`, `apply`, `recover`,
`observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`,
`verify-forward`, `retire` avec `--retention <hex>`) supervise une transition de paire
systemd révisée (avec le service caché `omnitron service system-seal` scellant
les préparations directes non confirmées et le service caché `omnitron service system-revalidate`
renouvelant une seule fois une sélection de lancement de pile préservée et scellée). Pour la mise en service
d'un hôte vide, le compte dédié exécute `initialize-system-slave` et
`publish-initial-system-plan`, et l'administrateur root exécute
`system-pair-initial`. Pour les hôtes Linux avec gestionnaire d'utilisateurs,
`omnitron service user-enrollment` (lecture seule), `omnitron service user-operator`,
`user-pair-prepare`, `user-pair-import`, `user-pair` (`execute`, `observe`),
le worker caché `omnitron service user-pair-maintenance` et le worker caché
`omnitron service user-pair-retention` gèrent l'enrôlement en lecture seule,
le placement d'opérateur sous bail, la liaison de plan, les blocages de passerelle, l'exécution à usage unique et
le retrait des environnements d'exécution remplacés. La réconciliation côté hôte peut inspecter une opération interrompue.
Le démarrage vers l'avant après un remplacement externe nécessite un condensat `review-forward`
distinct. `omnitron service system-transition-worker` est un worker caché
lancé par le mécanisme de transition. Ne l'invoquez pas manuellement.

Consultez le [guide de mise à niveau des hôtes 0.4.49](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/HOST-UPGRADES.md),
le [guide d'achèvement du récepteur](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/docs/receiver-completion.md),
le [guide de déploiement](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/DEPLOYMENT.md) et
le [guide de capacité du cluster](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/CLUSTER-CAPACITY.md)
pour les entrées de qualification, les conditions d'admission, les politiques de capacité de réplicas et les procédures de récupération.

### Capacité du cluster et admission progressive {#cluster-capacity-and-rolling-admission}

Déclarez le champ optionnel `capacity` (`StackCapacity`) sur une pile dans `omnitron.config.ts` pour
calculer les réplicas requis (`serving + reserveNodes` à partir du pic de connexions, du pic
de requêtes par seconde et de la marge) ainsi que le coût minimal optionnel par hôte. Les déploiements
progressifs sur le cluster se mettent automatiquement en pause s'il reste moins de `required - 1` autres hôtes prêts
(avec des observations datant de `<= 30s`), donnent la priorité au propriétaire de migration suivi
des emplacements confirmés vides ou arrêtés, et figent l'allocation de la base de données Redis à l'échelle de la pile avant
la sélection par nœud. Inspectez et préparez les ajouts avec
`omnitron topology capacity <project> <stack> [--draft]`.

## Modèles multi-régions {#multi-region-patterns}

Utilisez un identifiant de cluster et une base de données d'autorité distincts par région indépendante. Un
plan de contrôle unique inter-régions exige que chaque participant atteigne le même
nœud primaire accessible en écriture dans les limites de son budget de bail. Les nœuds administrés indépendamment peuvent
utiliser l'inventaire de flotte et la réplication sans s'enrôler dans un cluster.

## Perte de connectivité et basculement de base de données {#connectivity-loss-and-database-failover}

Un contrôleur partitionné perd son autorité utilisable lorsque le renouvellement échoue ou que
l'échéance locale expire. Un worker qui ne parvient pas à lire le nœud primaire faisant autorité
refuse un nouvel effet d'arrêt. Un nœud de secours accessible en lecture ne peut pas autoriser un arrêt.
Après une récupération de base de données, comparez l'historique des baux restauré avec les époques
acceptées par les destinataires. Une époque plus ancienne ou une incarnation conflictuelle à la même
époque nécessite une réconciliation. Conservez les propriétaires d'application existants et inspectez
les reçus des nœuds avant de réessayer une opération partielle.

## Opérations {#operations}

| Objectif | Commande |
| ---- | ------- |
| Vérifier l'état du cluster | `omnitron cluster status` |
| Libérer le leadership actuel (administrateur) | `omnitron cluster step-down` |
| Enregistrer un nœud | `omnitron node add --name N --host H ...` |
| Vérifier tous les nœuds | `omnitron node check` |
| Lister les membres de la flotte et les blocages | `omnitron fleet list` |
| Placer un blocage de placement (drain) | `omnitron fleet drain <member-id> [--apply]` |
| Reprendre un membre drainé | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| Libérer un membre drainé hors ligne (admin) | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| Connectivité par nœud | `omnitron node check <id>` |
| Exercice de livraison d'alerte | `omnitron node alert-drill <node> [--reconnect]` |
| Réconcilier les métriques de worker | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| État de la flotte | `omnitron fleet status` |
| Santé de la flotte | `omnitron fleet health` |
| Métriques de la flotte | `omnitron fleet metrics` |

## Anti-modèles {#anti-patterns}

- **Considérer un leader observé comme une autorisation pour un effet ultérieur.** Exigez
  une époque courante lors de la transaction en base de données ou auprès du destinataire distant.
- **Bases de données indépendantes pour les contrôleurs d'un même espace de noms de coordination.** Tous
  les prétendants doivent utiliser une seule autorité accessible en écriture dont la récupération préserve les époques.
- **Mélanger l'ancien vote entre pairs avec les baux PostgreSQL.** Faites transiter tous les participants
  activés via un plan révisé avant d'admettre des tâches coordonnées.
- **Supprimer les lignes de bail expirées.** Cela réinitialise les époques de cloisonnement ; libérez la propriété
  sans supprimer son historique.
- **Attentes de pool ou de verrou non bornées.** Configurez des délais finis d'acquisition de pool ;
  les opérations de bail bornent déjà les requêtes SQL et les attentes de verrou.
- **Traiter `OmnitronSync` comme un RPC à faible latence.** Il s'agit d'une réplication par lots
  avec une cadence nominale d'extraction depuis le maître de 15 s. Pour la coordination
  inter-démons en temps réel, utilisez un RPC direct vers le service concerné.
- **Modifier le fichier `data/daemon-state.db` d'un esclave en s'attendant à ce qu'il se propage.**
  Les esclaves dépendent en aval de la configuration du maître. Les modifications sont écrasées lors de
  la synchronisation suivante.

## Voir aussi {#see-also}

- [Architecture](./architecture.md#cluster-subsystem) — où
  s'intègre le cluster
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Référence des services](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Démon](./daemon.md#daemon-configuration) — champs de configuration du cluster
