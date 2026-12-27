---
sidebar_position: 10
id: "fr/omnitron/observability"
slug: "/fr/docs/omnitron/observability"
title: "Observabilité"
description: "Comment les journaux, les métriques, les traces et les signaux de santé circulent dans Omnitron."
locale: "fr"
canonicalId: "omnitron/observability"
canonicalSha256: "1ee6f375fafaf858"
---

# Observabilité {#observability}

Les applications supervisées peuvent émettre des journaux, des métriques, des traces et des signaux de santé via Titan et Omnitron. Les signaux disponibles dépendent des modules de l'application, de son instrumentation et du stockage configuré. Un démon en cours d'exécution n'implique pas une instrumentation complète. La configuration de base ne nécessite pas de déploiement distinct de Prometheus, Loki ou Tempo.

Cette page décrit ces pipelines de bout en bout afin que vous sachiez quel
paramètre ajuster et quel stockage inspecter en cas de
problème.

Vérifié par rapport à `apps/omnitron/src/{observability,monitoring,services}/`.

## Les quatre pipelines {#the-four-pipelines}

| Signal | Responsable | Stockage | Exposition |
| ------ | ----- | ------- | -------- |
| **Journaux** | Capture Titan PM + `LogManager` + `LogCollectorService` | Journaux de livraison SQLite privés ; fichiers par application ; `logs` PostgreSQL/SQLite | RPC : `OmnitronLogs.queryLogs` / `streamLogs` |
| **Métriques** | `MetricsBridge`, stockage Titan et `OmnitronSync` | PostgreSQL sur les contrôleurs, historique SQLite et boîte d'envoi sur les workers | La CLI et la Console interrogent `OmnitronMetrics` |
| **Traces** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), avec tampon d'écriture | RPC : `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Santé** | `OmnitronHealth` (sondes applicatives/d'infrastructure) + moniteur de santé `OmnitronNodes` (flotte) | fenêtre glissante dans le magasin d'état / historique des nœuds | RPC : `OmnitronHealth.checkApp` / `checkAll` ; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

## Journaux {#logs}

### Capture, persistance et relecture {#capture-persistence-and-replay}

```mermaid
sequenceDiagram
  participant App as Fork or worker thread
  participant PM as Titan PM capture
  participant Journal as Private SQLite journal
  participant Backend as Omnitron backend
  participant DB as PostgreSQL or node SQLite
  participant Files as Application files
  App->>PM: stdout / stderr, including startup failures
  PM->>Journal: ID + source + capture time + message bytes
  Note over Journal: WAL + synchronous=FULL<br/>unfinished multiline records persist too
  Journal->>Files: Append with a durable file offset<br/>fsync
  Files-->>Journal: File projection confirmed
  Backend->>Journal: Read a bounded page
  Backend->>DB: Commit logs and node replication outbox together
  DB-->>Backend: Transaction committed
  Backend->>Journal: Confirm exact IDs and payload digests
  Note over Journal: Release only after both destinations confirm
```

Titan PM installe la capture de sortie avant même l'état de disponibilité, y compris pour les workers remplacés par un pool. Un lecteur UTF-8 gère chaque tube du lancement jusqu'à l'EOF. Une initialisation échouée ne nécessite pas l'existence d'un `WorkerHandle` avant que la sortie n'atteigne le stockage. Les flux stdout et stderr de différentes instances de processus sont assemblés séparément. Le même enregistrement canonique alimente les fichiers, la base de données et la réplication.

Les fichiers de livraison locaux sont `data/application-logs.sqlite` et `data/backend-logs.sqlite` sous le répertoire de stockage Omnitron configuré. Ils utilisent le mode SQLite WAL avec `synchronous=FULL` et des permissions privées. Les messages en attente et les enregistrements finalisés survivent au remplacement de processus. Aucune éviction du plus ancien au plus récent n'est appliquée aux journaux non acquittés. La récupération vérifie l'identité de démarrage de l'hôte et du processus rédacteur, et pas uniquement son PID. Elle réexamine périodiquement les enregistrements inachevés afin qu'un backend précédent qui meurt après le passage de relais ne les laisse pas bloqués jusqu'au redémarrage suivant. Si la durée de vie du rédacteur d'origine ne peut pas être vérifiée, ces octets restent en attente avec un diagnostic explicite ; ils ne sont pas finalisés tant qu'un rédacteur peut encore être en train de les assembler. Sur macOS, tous les lecteurs de processus utilisent l'UUID de session de démarrage et un horodatage de création explicitement capturé en UTC. Les horodatages hérités ne conservaient pas leur fuseau horaire : un changement d'affichage ou une identité mixte héritée/UTC ne prouve pas que le rédacteur s'est terminé. Ses octets inachevés restent en attente jusqu'à ce que la fin native du processus ou un changement vérifié de démarrage de l'hôte soit observé. Si la capture ne parvient pas à écrire son journal, le tube est mis en pause et la même trame est réessayée. Surveillez la disponibilité du stockage : la contre-pression peut finir par bloquer une application qui continue d'écrire dans un tube plein.

Une réponse de base de données n'est acquittée qu'après la validation de la transaction englobante. La confirmation PostgreSQL exige `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` ainsi qu'une table `logs` journalisée. La persistance SQLite exige le mode WAL avec `FULL`/`EXTRA`, ou un journal de rollback sur disque avec `EXTRA`. Les lignes locales d'un nœud esclave et sa boîte d'envoi de réplication partagent une même transaction. Les nouvelles tentatives conservent les identifiants d'origine ; un contenu conflictuel sous un identifiant existant est conservé et signalé, jamais écrasé.

Les échecs de base de données et de boîte d'envoi utilisent le formateur de diagnostic borné de Titan, y compris pour les échecs de connexion sous-jacents d'un `AggregateError` ayant un message vide. Les formes courantes d'identifiants d'authentification sont masquées. Un échec de confirmation rejette le drainage en cours et conserve les mêmes enregistrements pour une tentative ultérieure ; il ne boucle pas immédiatement lors de l'acquittement du propriétaire ou de l'arrêt. L'état d'ingestion de la CLI et la Console utilisent la même lecture et affichent séparément les échecs d'ingestion, de journal local et de journal du propriétaire. Une erreur vide signalée par un ancien backend reste un échec, accompagné d'une mention explicite indiquant que ses détails sont indisponibles.

La projection vers les fichiers dispose de son propre acquittement. Avant d'ajouter des données, le journal enregistre l'identité du fichier et le décalage d'origine. Après un plantage, les octets complets correspondants sont acceptés une seule fois ; un ajout partiel avéré est rejoué à partir de ce décalage. Les octets sans rapport ou remplacés déclenchent un diagnostic et restent intacts. La rotation et la compression sont sérialisées avec les ajouts. La rétention de fichiers peut supprimer les archives historiques acquittées selon `maxSize`/`maxFiles` ; elle n'évince pas les enregistrements en attente de livraison.

### Temps et messages multilignes {#time-and-multiline-messages}

- Un message structuré conserve l'horodatage fourni. PostgreSQL stocke les microsecondes ; l'horodatage d'origine est également conservé dans les métadonnées de capture. L'ordonnancement ne fabrique jamais de fractions de seconde. La séquence de capture et les identifiants stables sont distincts de l'heure de l'événement.
- Les messages non structurés portent l'heure à laquelle le parent a effectué la première lecture depuis le tube. Il s'agit de l'heure de capture, et non d'une preuve du moment où le processus enfant a généré le texte. Le détail de l'enregistrement indique un temps `reported`, `captured`, `inferred` ou l'ancien type `observed`.
- Les lignes JSON définissent des frontières explicites. Les suites indentées et les sorties stderr non structurées contiguës sont assemblées par processus/flux jusqu'à la prochaine frontière structurée ou après 100 ms d'inactivité. Une sortie texte brute arbitraire ne dispose d'aucun protocole universel de délimitation de message ; utilisez du JSON structuré délimité par des sauts de ligne pour obtenir des frontières exactes définies par l'application.
- Un enregistrement multiligne en attente est journalisé avant d'être considéré comme accepté. Un propriétaire interrompu laisse ces octets récupérables. Les lignes physiques dépassant 256 KiB utilisent des fragments liés ; les enregistrements multilignes surdimensionnés conservent une référence de continuation. Les frontières de fragments sont des métadonnées explicites, pas du texte supprimé.
- Les en-têtes mis en forme ne contenant que l'heure du jour nécessitent une inférence de date. Les sorties historiques non datées restent incertaines ; cette implémentation n'invente pas rétroactivement d'horodatages pour d'anciens fichiers.

### Fichiers et échecs au démarrage {#files-and-startup-failures}

Les applications autonomes écrivent dans `logs/{app}/app.log` ; les applications de projet écrivent dans `projects/{project}/{stack}/logs/{app}/app.log`. Les enregistrements de niveau erreur et fatal sont également dirigés vers `error.log`. Les fichiers JSON incluent les métadonnées de capture `_omnitron`. Le démon écrit dans `logs/omnitron.log`. Les valeurs par défaut restent `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true` ; les surcharges par application utilisent `observability.logging`.

Les gardes d'entrée natifs couvrent les importations et l'initialisation avant que Titan ne soit disponible. Ils signalent de manière synchrone sur stderr un échec structuré avec l'heure UTC, l'identifiant, le composant et la pile d'appels, et conservent un fichier source privé sous `$OMNITRON_HOME/data/startup-failures`. Le prochain backend fonctionnel importe ces fichiers via son journal durable avec un point de contrôle d'importation atomique. Les démarrages répétés ne dupliquent pas la ligne. Conservez ces fichiers source comme preuve ; une panne de stockage peut encore laisser stderr comme dernière destination disponible.

La file en mémoire est une vue pratique bornée. L'historique en base de données, la livraison durable en attente et les fichiers ayant subi une rotation ont des rétentions et des disponibilités distinctes ; une fenêtre en direct pleine ne prouve pas qu'aucun autre enregistrement n'existe.

La projection vers les fichiers pendant `LogManager.dispose()` dispose d'un budget par défaut de cinq secondes,
configurable via `LogManagerConfig.shutdownProjectionTimeoutMs`. Un enregistrement en cours de traitement
se termine avant la fermeture du journal ; l'enregistrement suivant est différé lorsque le
budget expire. Cela borne le drainage de l'arriéré, et non un appel d'E/S bloqué du système
d'exploitation. Les enregistrements différés et les intentions d'ajout restent dans SQLite et sont rejoués après le
prochain démarrage avec les mêmes identifiants et décalages. Les appelants concurrents de libération attendent la
même fin d'exécution. Cela évite qu'un volumineux arriéré de fichiers dérivés ne retienne indéfiniment
le reçu d'arrêt du propriétaire ; cela ne supprime ni n'acquitte les enregistrements non écrits.
Un appel explicite à `flush()` en dehors de la libération attend toujours la projection vers les fichiers.

### Journaux du propriétaire et du superviseur {#owner-and-supervisor-journals}

Le propriétaire d'exécution résident détient les pools de workers même lorsque le backend est remplacé.
Sa sortie stdout structurée inclut les motifs de remplacement de worker (`max_lifetime`,
`request_count`, `memory_limit`, `memory_warning`) et les fins de processus. Conserver
uniquement stderr fait perdre ces événements, y compris les erreurs émises par le logger JSON.

Les tâches launchd générées conservent à la fois stdout et stderr. En mode résident, le
propriétaire écrit dans `$OMNITRON_HOME/execution/owner-service.log` et le gardien
backend dans `$OMNITRON_HOME/execution/supervisor.log` (sous le répertoire
d'exécution configuré lorsqu'il est surchargé). Le rendu programmatique d'unité peut définir un
`stdoutLog` distinct ; sinon, les deux flux partagent `stderrLog`. Les chemins ignorés,
relatifs ou contenant des caractères de contrôle sont refusés. Les unités systemd générées
acheminent explicitement les deux flux vers le journal :

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Ces journaux de superviseur natifs sont distincts de l'archive de journaux d'application
et de sa politique de rétention. Appliquez-leur la rétention du journal de l'hôte ou une rotation de fichiers.
Modifier une unité installée ne reconnecte pas les descripteurs de fichiers d'un processus en cours d'exécution.
Examinez l'ancienne et la nouvelle définition, préservez l'environnement d'exécution d'origine et la
configuration privée, puis planifiez un redémarrage contrôlé du propriétaire ; cela redémarre les
applications du propriétaire. Un passage de relais limité au backend laisse la journalisation du propriétaire inchangée. Les enregistrements
déjà écartés par une ancienne unité ne peuvent pas être reconstruits.

### RPC `OmnitronLogs` {#omnitronlogs-rpc}

| Méthode | Effet |
| ------- | ----- |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtrer et renvoyer les entrées (note : le filtre plein texte est `search`, pas `grep` ; paginer avec `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Renvoyer les `tail` dernières entrées (100 par défaut) dans l'ordre chronologique — interroger périodiquement pour un suivi en temps quasi réel |
| `getLogStats()` | Comptages exacts stockés et plage d'archive ; une requête analytique, pas une vérification d'état par interrogation périodique |
| `getIngestionStats()` | Capacité de capture, enregistrements/octets durables en attente, erreurs du propriétaire, dernière validation confirmée en base de données et dernier échec d'écriture ; peu coûteux à interroger périodiquement |

`streamLogs` est un appel « d'entrées récentes » adapté à l'interrogation périodique plutôt
qu'un abonnement en mode push. `since` inclut sa borne d'horodatage ; dédupliquez par identifiant de ligne. La réponse est bornée par `tail`, utilisez donc `queryLogs` pour inspecter des fenêtres historiques complètes ou des rafales plus grandes que la file en direct.

### CLI {#cli}

```bash
omnitron logs --status              # same persistence verdict as Console Logs
omnitron --json logs --status       # structured queue, capability and commit evidence
omnitron logs                       # daemon log
omnitron logs api                   # one app
omnitron logs api -f -l warn -g err # follow + level filter + regex
omnitron logs api --file            # read directly from files (bypass daemon)
omnitron --json logs api            # JSON envelope with source and entries
omnitron logs sample/production/mail --node worker-1 -n 100
```

### Interprétation des diagnostics {#interpreting-diagnostics}

La section **Logs** de la Console et `omnitron logs --status` utilisent la même lecture de `OmnitronLogs.getIngestionStats()`. L'état décrit le backend connecté ; sélectionner un nœud distant dans la table des journaux ne transforme pas un compteur d'ingestion local en preuve distante. Inspectez les diagnostics de réplication du nœud pour le chemin de livraison distant.

`lastCommitAt` correspond à une validation réussie en base de données, et non à l'horodatage de l'événement le plus récent. `journal.pending` inclut les enregistrements en attente de livraison, et `journal.assembling` identifie les messages encore en cours d'assemblage. `ownerPending` est l'arriéré observé côté propriétaire. `lastError`, `ownerError` et les erreurs de journal expliquent les échecs ; une valeur nulle sur un backend indisponible ou plus ancien n'est jamais substituée à une preuve. Les compteurs décrivent la durée de vie de ce collecteur, pas la garantie qu'aucune donnée historique n'a jamais été perdue.

`capture: legacy-owner` signifie explicitement que le propriétaire en cours d'exécution ne dispose pas du protocole durable. Une mise à jour limitée au backend ne peut pas corriger son ancienne troncature, son arriéré d'événements volatil ni ses horodatages de tube manquants. La mise à jour du propriétaire nécessite un redémarrage approuvé des applications. N'utilisez pas un ancien backend avec un nouveau propriétaire comme retour arrière silencieux : restaurez une paire propriétaire/backend assortie, en préservant tous les journaux.

Avant de remplacer un ancien propriétaire, sauvegardez la paire exacte de versions propriétaire/backend,
la configuration de supervision, l'inventaire des applications, la configuration de redémarrage et des sauvegardes SQLite
à chaud. Préparez la version candidate et celle de retour arrière avec la même fermeture de dépendances.
Avant d'arrêter les applications, lisez leurs déclarations d'amorçage dans des processus isolés
à l'aide de la version candidate, de l'exécutable Node réel de l'hôte et des arguments de préchargement, ainsi que
du répertoire de travail du démon. Une simple vérification d'importation de paquet n'exerce pas
le chargement des processus enfants. Les préchargements de framework doivent être résolus depuis l'environnement d'exécution installé
même lorsque le démon change son répertoire de travail ; préservez le répertoire vu
par les définitions d'application.
Drainez les applications en douceur, arrêtez les deux superviseurs, remplacez le propriétaire et le backend
en tant qu'une seule paire vérifiée, puis restaurez l'inventaire et l'état de surveillance sauvegardés. Un redémarrage du propriétaire
ne peut pas transférer les tubes existants ni les threads de worker ; il nécessite une fenêtre de maintenance
contrôlée pour les applications même lorsque les passages de relais ordinaires du backend sont transparents.

N'acceptez la transition qu'après que la CLI et la Console signalent une capture durable, que la base de données
dispose d'une validation confirmée, qu'aucune erreur de propriétaire ou de journal n'est présente et que les enregistrements en attente sont
acquittés. Vérifiez la santé des applications, la progression RPC/de réplication et les identités
d'expériences immuables par des contrôles distincts. Un processus en cours d'exécution seul ne suffit pas.
Le retour arrière restaure la paire de versions sauvegardée et la configuration de supervision, en conservant
toutes les données actuelles et les journaux de livraison ; ne restaurez pas un ancien instantané de base de données par-dessus
des écritures plus récentes. Les enregistrements historiques dépourvus de preuve de capture d'origine conservent cette
limitation après la mise à niveau ; leurs horodatages d'origine ne peuvent pas être reconstruits en
les réétiquetant.

Les lignes de journaux compactes affichent l'heure de l'événement ; les métadonnées développées incluent l'identifiant de capture, le processus, le flux, la séquence, l'horodatage complet et la base temporelle. La sortie JSON de la CLI inclut les mêmes métadonnées. `LogEntryDto.timestamp` reste exprimé en millisecondes depuis l'époque Unix pour des raisons de compatibilité ; utilisez les métadonnées pour inspecter la précision fractionnaire d'origine.

## Métriques {#metrics}

### Flux {#flow}

Le démon collecte les observations de processus via Titan. Les échantillons des workers entrent dans l'historique local et dans la boîte d'envoi de réplication en une seule transaction SQLite. Le contrôleur récupère les entrées en attente et écrit l'historique résultant dans PostgreSQL. La CLI et la Console lisent les mêmes diagnostics de stockage. Consultez le [flux de données des métriques](./architecture.md#data-flow--metrics-aggregation).

### Persistance et confirmation des métriques {#metric-persistence-and-confirmation}

L'historique des métriques du démon utilise les adaptateurs SQL de Titan : PostgreSQL sur les maîtres et SQLite sur les démons esclaves mis à jour. Les requêtes d'historique de la Console, les diagnostics de la CLI et l'indicateur de santé `metrics-storage` font référence à ce même stockage. Aucune seconde table de métriques en écriture seule n'est maintenue.

- Un appel de collecte local met une mesure en file d'attente. `flush()` confirme que le stockage sélectionné a terminé les écritures en file ; `recordDurable()` renvoie un reçu de validation persistant ou rejette la promesse.
- Un esclave valide de manière atomique chaque métrique et son entrée dans la boîte d'envoi de réplication. Sa file d'attente survit au remplacement du démon et à la reconnexion à la base de données.
- Un maître valide de manière atomique la métrique reçue et le résultat `sync_ingested`. Une réponse manquante laisse la même entrée source en attente ; une relecture renvoie le résultat existant sans écrire la métrique deux fois.
- Les horodatages d'origine des échantillons et les étiquettes du nœud source sont préservés lors du transport. Le registre Prometheus en direct est mis à jour après la validation et ne constitue pas la base de données d'historique.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

La première commande inclut `storage.status` ainsi que le même résumé et détail que ceux affichés sur la page Metrics de la Console. La CLI et la Console interprètent toutes deux `MetricsStorageStatus` via `metricsStorageReading(status, now?)` depuis `@omnitron-dev/omnitron/metrics-storage-reading`, qui renvoie `{ severity, summary, detail }`. Cette fonction distingue le stockage persistant, volatil et inconnu, les échantillons et octets en file d'attente, les écritures terminées, les erreurs, les échecs de rétention (y compris les passes différées de vacuum/WAL/budget temps PostgreSQL) et les pertes connues. Les compteurs de collecte et d'écriture décrivent l'instance MetricsService courante, y compris les nouvelles tentatives confirmées. L'historique importé et les validations de réplication entrantes disposent de leurs propres preuves ; les compteurs de reçus de réplication conservent leur époque de suivi sur disque. Un appel RPC réussi ou une file d'attente vide ne se substituent pas à une confirmation en base de données.

La migration `015_persistent_metrics` crée la table `metrics_samples` de Titan et ses index via le cycle de vie de migration existant d'Omnitron basé sur Kysera. Pour un backend résident, préparez et appliquez la transition de schéma additive vérifiée avant la bascule ; conservez son runtime et son reçu de retour arrière exacts. N'exécutez pas de migration descendante pour revenir en arrière sur le backend. Les mises à jour des esclaves utilisent l'initialiseur de schéma SQLite local. Les applications n'ont pas besoin de dépendance directe à Kysera.

Les anciens reçus non vérifiés sont conservés comme preuves historiques. Une mise à niveau ne peut pas les certifier. `omnitron --json node reconcile <node>` compare les charges utiles de métriques conservées avec la base de données ; `--restore` répare explicitement les échantillons manquants et enregistre de nouvelles preuves de validation. Les déclarations d'origine restent inchangées. La Console et la CLI affichent séparément les vérifications et restaurations ultérieures ; consultez [limites de réconciliation et récupération](./cluster.md#reconcile-historical-metric-receipts). Une mise à jour du maître améliore immédiatement la confirmation pour les nouvelles livraisons ; le producteur de collecte source ne bascule vers la boîte d'envoi atomique qu'après la mise à jour de son backend.

Les tampons de collecte ordinaires sont bornés et volatils avant validation. La valeur par défaut est de 50 000 échantillons / 16 Mio ; tout dépassement est signalé et n'est jamais acquitté comme persisté. L'historique des graphiques utilise `monitoring.metrics.historyMaxAge` (`7d` par défaut), transmis à la politique de rétention de Titan. Par exemple, `historyMaxAge: '24h'` conserve une journée. L'ancien champ numérique `monitoring.metrics.retention` ne contrôle pas l'historique SQL. L'élagage de l'historique des graphiques et celui des entrées de réplication livrées sont des opérations distinctes. Consultez le [contrat de métriques Titan](../titan/modules/metrics.mdx) pour les appels durables, les paramètres de base de données, les budgets de requêtes et les adaptateurs de stockage optionnels.

### Côté producteur — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` est le pont interne au démon qui :

- Héberge le `MetricsService` partagé par les services du démon.
- Pousse les métriques internes du démon (compteurs d'appels RPC, événements de supervision d'applications, résultats du réconciliateur d'infrastructure) vers le stockage au même rythme que les métriques côté application.
- Génère des séries de niveau démon `omnitron_*` en parallèle des séries par application.

### Métriques applicatives et réplication des workers {#application-metrics-and-worker-replication}

Importez `TitanMetricsModule` pour les instruments propres à l'application. Un registre applicatif en mémoire conserve les échantillons dans ce processus. Configurez un adaptateur de stockage persistant lorsque l'application a besoin de son propre historique conservé. Le [guide des métriques Titan](../titan/modules/metrics.mdx) couvre l'enregistrement, l'interrogation et le vidage des échantillons.

Le démon échantillonne les processus qu'il supervise. Un worker écrit les échantillons et les entrées de réplication en une seule transaction SQLite. Le contrôleur récupère les entrées sur le maillage authentifié, valide la preuve de livraison et envoie un accusé de réception à la source. Utilisez `omnitron --json metrics` et les diagnostics de nœud pour inspecter la persistance et la file d'attente de réplication. Les sources plus anciennes peuvent présenter une couverture de preuves différente.

### Côté lecture — `OmnitronMetrics` (depuis `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Le démon enregistre sa façade protégée par rôles `OmnitronMetricsRpcService` au-dessus du service de métriques de Titan. L'application web et la CLI utilisent les mêmes contrats.

Consultez la [documentation titan-metrics](../titan/modules/metrics.mdx) pour l'API complète : `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus` et les opérations de maintenance restreintes.

### Point de terminaison de collecte Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` exécute un minuscule serveur HTTP autonome *en parallèle* de la surface RPC, afin qu'une instance Prometheus existante puisse collecter directement les métriques du démon :

- `GET /metrics` → exposition Prometheus en `text/plain` (`metrics.getPrometheusText()`, après actualisation des jauges par application).
- `GET /healthz` (et `/health`) → `ok` pour les sondes de vivacité.
- Tout autre chemin → 404 ; méthode autre que GET → 405.

Le port par défaut est `httpPort + 3` (≈ `9803`) ; il écoute sur **`127.0.0.1` par défaut** afin que les compteurs agrégés ne soient pas exposés sur tout le réseau. Pour une collecte à distance, liez `0.0.0.0` **et** définissez un jeton porteur (`authToken`) — `/metrics` exige alors `Authorization: Bearer <token>` (comparé en temps constant) ; `/healthz` reste public. Une liaison sur une interface autre que loopback sans jeton journalise un avertissement bien visible.

Le principe de base « aucun Prometheus séparé à déployer » reste donc valable — mais si vous exécutez *effectivement* Prometheus, c'est vers ce point de terminaison qu'il faut le pointer, plutôt que vers le chemin de lecture RPC.

### Métriques agrégées — `AggregatedMetricsDto` {#aggregated-metrics--aggregatedmetricsdto}

`OmnitronDaemon.getMetrics({name?})` renvoie :

```typescript
interface AggregatedMetricsDto {
  timestamp: number;
  apps: Record<string, {
    cpu:        number;
    memory:     number;
    requests?:  number;
    errors?:    number;
    latency?:   { p50, p95, p99, mean };
  }>;
  totals: {
    cpu:    number;
    memory: number;
  };
}
```

Il s'agit de l'instantané canonique de la consommation globale, utilisé par les tuiles de vue d'ensemble du tableau de bord.

### CLI {#cli-1}

```bash
omnitron metrics                    # all apps
omnitron metrics api                # one app
omnitron --json metrics             # NDJSON
```

Pour les requêtes de séries temporelles (`OmnitronMetrics.querySeries`), utilisez l'application web : `OmnitronMetrics` est un service hébergé par le démon, il n'est donc pas accessible via `omnitron exec` (qui cible les services s'exécutant à l'intérieur d'une application gérée).

## Traces {#traces}

### Flux {#flow-1}

```mermaid
sequenceDiagram
  participant App as App process
  participant Producer as Authorized trace producer
  participant TC as OmnitronTraces service
  participant Store as Postgres (OmnitronDatabase)
  participant UI as Webapp / CLI

  App->>Producer: Finished application span
  Producer->>TC: ingestSpan or ingestBatch
  TC->>TC: buffer span (flush at 500 or every 5s)
  TC->>Store: flush batch (INSERT)
  UI->>TC: getTrace({traceId}) | queryTraces(filter) | getServiceMap()
  TC->>Store: SQL query
  Store-->>UI: trace(s) / service map
```

### RPC `OmnitronTraces` {#omnitrontraces-rpc}

| Méthode | Effet |
| ------ | ------ |
| `ingestSpan(span)` | Envoyer un span |
| `ingestBatch({spans})` | Envoyer plusieurs spans |
| `getTrace({traceId})` | Une trace (tous ses spans) |
| `queryTraces(filter)` | Filtrer par service / opération / durée / tags / temps |
| `getServiceMap()` | Graphe d'appels dérivé `service_a → service_b` |

Le stockage s'appuie sur **PostgreSQL**, et non sur un anneau en mémoire : `TraceCollectorService` met les spans en tampon en écriture (en vidant vers `OmnitronDatabase` dès que le tampon atteint 500 spans ou toutes les 5 s), et `getTrace` / `queryTraces` / `getServiceMap` exécutent des requêtes SQL sur cette table.

### `TraceFilter` {#tracefilter}

```typescript
interface TraceFilter {
  service?:    string;
  operation?:  string;
  minDuration?: number;        // ms
  maxDuration?: number;
  from?:       string;         // ISO timestamp
  to?:         string;
  tags?:       Record<string, string>;
  limit?:      number;
}
```

### CLI {#cli-2}

Il n'existe pas de commande `omnitron traces` dédiée. `OmnitronTraces` est un service RPC hébergé par le démon, et `omnitron exec` n'atteint que les services *à l'intérieur d'une application gérée* (le routage se fait par nom d'application) — l'API de traces est donc consommée par la page `/traces` de l'application web plutôt que depuis la CLI.

## Défaillances opérationnelles {#operational-failures}

Le [guide des diagnostics](./diagnostics.md) décrit la capture des défaillances, l'état de récupération dans la CLI et la Console, ainsi que la livraison optionnelle via les notifications Titan. L'indicateur d'exécution signale les défaillances non résolues du démon indépendamment de l'état des processus applicatifs et de l'infrastructure.

### Grammaire et validation des règles d'alerte — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

L'évaluation côté démon, les formulaires de règles de la Console et `omnitron doctor` partagent un module sans dépendances, `@omnitron-dev/omnitron/alerts`, afin que les règles que l'évaluateur ne peut pas analyser soient rejetées avant leur création plutôt que de rester silencieusement au vert.

Les cinq formes d'expressions acceptées (`ALERT_EXPRESSION_FORMS`, résumées dans `ALERT_EXPRESSION_HELP`) sont :

| Forme d'expression | Type de règle (`alertRuleTypeOf`) | Signification |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (ou `==`) | `'health'` | Vérification de l'état d'un processus applicatif |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | Seuil CPU ou mémoire (`>`, `<`, `>=`, `<=`) |
| `infra.<name\|*>.health != <status>` (ou `==`) | `'health'` | Vérification de l'état de santé d'un conteneur d'infrastructure |
| `host.disk.free <op> <bytes>` | `'metric'` | Octets disponibles sur le système de fichiers de l'hôte (`>`, `<`, `>=`, `<=`) |
| `host.storage.health == degraded` | `'health'` | Dégradation du stockage Linux RAID / NVMe |

```typescript
import {
  ALERT_RULE_LIMITS,
  ALERT_SEVERITIES,
  alertRuleTypeOf,
  isAlertExpressionParseable,
  readAlertRuleFields,
  severityRank,
} from '@omnitron-dev/omnitron/alerts';

isAlertExpressionParseable('app.api.cpu > 85'); // true
alertRuleTypeOf('app.api.cpu > 85');            // 'metric'
severityRank('warning');                        // 1 (info=0, warning=1, critical=2)

const { fields, problems } = readAlertRuleFields(
  {
    name: 'High API CPU',
    expression: 'app.api.cpu > 85',
    severity: 'warning',
    forDuration: 60,
    summary: 'API CPU exceeded 85%',
  },
  false,
);
// problems is [] when valid; limits are enforced from ALERT_RULE_LIMITS
// ({ name: 100, expression: 200, summary: 500, forDuration: 86_400 }).
// ALERT_SEVERITIES is ['info', 'warning', 'critical'].
```

Passez `partial = true` à `readAlertRuleFields(input, true)` lors de la validation d'une mise à jour partielle (`OmnitronAlerts.updateRule`) afin que les champs omis restent absents.

### Résultats des lignes d'audit — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` et la vue Audit de la Console partagent `@omnitron-dev/omnitron/audit-outcome` pour classifier la manière dont une action auditée s'est terminée, sans dépendances Node :

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` lit `details.outcome` (`'ok' | 'partial' | 'failed'`) ou se rabat sur `'failed'` lorsque `action` se termine par `.failed` (en renvoyant `null` lorsqu'aucun des deux n'est enregistré). `outcomeReason` extrait `details.notUp` pour les lignes `'partial'` et `details.error` / `details.message` pour les lignes `'failed'`, ainsi que la clé source afin que les appelants ne la répètent pas dans les champs de détail restants.

### Vérifier la livraison d'une alerte depuis un nœud {#alert-drill}

Le contrôleur peut-il afficher un incident critique provenant d'un worker distant ? Un administrateur peut envoyer un incident marqué **TEST** à travers le maillage enrôlé. Cela écrit un événement réel dans l'historique des alertes. Choisissez un nœud distant enregistré et utilisez son identifiant complet.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Observation | Ce qu'elle établit |
| --- | --- |
| Un ticket émis et un identifiant d'événement | Le worker a mis le test en file d'attente. La livraison est encore en attente. |
| Des preuves confirmées | Le contrôleur a vérifié les reçus conservés pour cet événement. |
| Une entrée d'historique résolue correspondante | Le test apparaît dans les alertes récentes du contrôleur pour ce nœud, avec les heures d'origine de déclenchement et de résolution. |

La CLI vérifie les trois étapes. En cas d'expiration du délai, conservez le ticket renvoyé et toute preuve associée. Inspectez ce ticket avec `OmnitronNodes.inspectAlertDrill` avant de lancer un autre exercice. Une nouvelle commande crée un autre incident. Le résultat couvre l'historique des alertes du contrôleur. Vérifiez séparément les canaux de notification externes.

N'ajoutez `--reconnect` que lors d'une fenêtre de maintenance avec des démons inactifs. Cette option reconnecte le lien d'administration du nœud sélectionné avant la livraison.

## Santé {#health}

Deux niveaux : **santé des applications et de l'infrastructure** (sondes à la demande via
`OmnitronHealth`) et **santé des nœuds** (disponibilité inter-machines). Au-dessus se trouvent les
**indicateurs titan-health** qui agrègent l'état en direct pour le résumé `/health` propre au démon.

### `OmnitronHealth` — sondage actif {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
exposé sous le nom `OmnitronHealth`) combine la santé applicative de l'orchestrateur avec
des sondes HTTP/TCP actives. La CLI, la Console et les outils d'agent lisent ce service partagé :

- **Santé applicative** — vérifications métier renvoyées par le worker supervisé.
  Une vérification ou un RPC en échec reste visible même si le processus est en ligne.
- **Disponibilité déclarée (readiness)** — les mesures de disponibilité configurées remplacent
  un point de terminaison HTTP supposé lorsqu'elles sont fournies par l'application.
- **HTTP** — requête GET `/health` sur le port publié de l'application ; attend HTTP 200.
- **TCP** — connexion aux ports publiés des services d'infrastructure déclarés.
- **Activité du processus (liveness)** — signalée séparément ; elle n'écrase pas les vérifications en échec.

Les hooks de santé doivent renvoyer `{ status, checks: [{ name, status, message }] }`.
Les champs `details` personnalisés ne font pas partie de ce contrat : placez la raison exploitable
dans le champ `message` d'une vérification. Un hook qui renvoie uniquement un verdict dégradé ou non sain
fait tout de même échouer le rapport agrégé. `omnitron --json health-check [app]`
renvoie les mêmes vérifications avec un code de sortie non nul pour un rapport non sain ou dégradé.

```mermaid
sequenceDiagram
  participant Caller as CLI / webapp
  participant HC as OmnitronHealth (HealthCheckService)
  participant App as App process / container

  Caller->>HC: checkApp / checkApps / checkInfrastructure / checkAll
  HC->>App: HTTP GET health endpoint / TCP connect
  App-->>HC: 2xx / socket accepted
  HC-->>Caller: HealthReport { overall, checks[] }
```

### `AppHealthIndicator` {#apphealthindicator}

`apps/omnitron/src/monitoring/app-health.indicator.ts` est un indicateur
titan-health (nom `'apps'`) — et **non** une sonde réseau. Il lit
`orchestrator.list()` et évalue selon le *statut du processus* : `healthy`
lorsque toutes les applications gérées sont en ligne, `degraded` lorsque certaines ont planté ou sont en erreur,
`unhealthy` lorsqu'une application `critical` est arrêtée. Il alimente le résumé `/health` agrégé
du démon, et non le chemin de sondage HTTP/TCP par application décrit ci-dessus.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` en est le pendant
pour l'infrastructure (nom `'docker'`). Il lit `InfrastructureService.getState()`
et agrège le `status` / `health` signalé par chaque conteneur géré — il n'exécute pas
lui-même les healthchecks Docker et ne bascule pas sur une sonde TCP ; il rapporte
l'état mis en cache du service d'infrastructure.

### RPC `OmnitronHealth` {#omnitronhealth-rpc}

| Méthode | Effet |
| ------- | ----- |
| `checkApp({appName, port?})` | Sonde une application à la demande |
| `checkApps()` | Sonde toutes les applications |
| `checkInfrastructure()` | Sonde tous les conteneurs d'infrastructure |
| `checkAll()` | Rapport complet de santé de la plateforme |

### Santé `OmnitronNodes` (inter-machines) {#omnitronnodes-health-cross-machine}

Pour les nœuds de la flotte (enregistrés dans `OmnitronNodes`), le
**health-monitor** s'exécute séparément :

| Paramètre | Valeur par défaut |
| --------- | ----------------- |
| `intervalMs` | `60_000` (1/min) |
| `concurrency` | `20` |
| `offlineTimeoutMs` | `90_000` |
| `pingEnabled` | `true` (ICMP) |
| `pingTimeout` | `5_000` |
| `sshTimeout` | `10_000` |
| `omnitronCheckTimeout` | `15_000` |
| `retentionDays` | `90` |
| `uptimeIntervalMs` | `86_400_000` (24 h par segment de barre de disponibilité) |

L'historique par nœud est conservé pendant 90 jours et affiché sous forme de
**barres de disponibilité** vertes/jaunes/rouges dans l'application web.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Vue d'ensemble — ce que stocke le démon {#putting-it-together--what-the-daemon-stores}

Le répertoire de stockage par défaut est `~/.omnitron/` ; `OMNITRON_HOME` et les paramètres
de stockage explicites peuvent le déplacer. Une sélection de fichiers est présentée ci-dessous.
Les noms d'applications et les noms d'archives issues de la rotation dépendent du stack enregistré
et des paramètres de rétention.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Registres locaux, intention d'exécution et état
  - `application-logs.sqlite` — Journal durable des sorties applicatives
  - `backend-logs.sqlite` — Journal durable des sorties du backend
- `logs/`
  - `omnitron.log` — Journal du backend
  - `omnitron.error.log` — Erreurs du backend
  - `api/` — Exemple d'application autonome
    - `app.log` — Sortie applicative combinée
    - `error.log` — Sortie d'erreur
    - `app.log.1.gz` — Exemple d'archive conservée
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — Journaux d'application du projet et archives après rotation
- `execution/` — Journaux du propriétaire résident et du gardien
- `secrets.enc` — Secrets chiffrés du fournisseur de fichiers
:::

Les journaux, métriques et traces du contrôleur persistent dans sa base de données configurée.
L'historique du worker et la réplication en attente utilisent un stockage SQLite local. Ces magasins
de requête sont distincts des journaux de livraison privés ; consultez les descriptions de pipelines
ci-dessus pour leur sémantique de validation et d'acquittement.

## Rétention {#retention}

| Signal | Rétention par défaut |
| ------ | -------------------- |
| Fichiers journaux | `logging.maxFiles` × `logging.maxSize` par flux |
| Base de données des journaux | `logging.databaseRetentionDays` (14 jours par défaut ; une valeur non positive désactive la purge) |
| Journaux non acquittés | Conservés dans le journal local jusqu'à confirmation des deux destinations ; jamais évincés par la rétention fichier/base de données |
| Historique des métriques Omnitron | `monitoring.metrics.historyMaxAge` (`7d` par défaut, nettoyage horaire) |
| Historique des métriques Titan autonome | `retention.maxAge` (`7d` par défaut) |
| Traces (tampon d'écriture) | Vidées vers Postgres à 500 spans ou toutes les 5 s |
| Traces (persistantes) | Postgres (`OmnitronDatabase`) — découpage/rétention au niveau de la base de données |
| Historique de santé | `healthMonitor.retentionDays` (90 jours par défaut) |
| Événements d'alerte | Selon la rétention par règle de `OmnitronAlerts` |

Ajustez la rétention en fonction de votre budget de stockage ; les valeurs par défaut conviennent
aux flottes petites à moyennes.

## Raccorder la télémétrie depuis vos applications {#wiring-telemetry-from-your-apps}

Les flux stdout et stderr d'une application supervisée atteignent déjà la capture de journaux du propriétaire. Pour ajouter des métriques propres à l'application, enregistrez le module de métriques et choisissez le stockage en fonction de la rétention requise. Cet exemple utilise un registre local au processus.

```typescript
import { Module } from '@omnitron-dev/titan/decorators';
import { TitanMetricsModule } from '@omnitron-dev/titan-metrics';

@Module({
  imports: [
    TitanMetricsModule.forRoot({
      appName: 'api',
      collection: { enabled: true },
      storage: { type: 'memory' },
    }),
  ],
})
class AppModule {}
```

Les métriques de processus du démon et la réplication fonctionnent indépendamment de ce registre. Pour des vérifications de disponibilité propres à l'application, configurez [la santé Titan](../titan/modules/health.mdx).

## Anti-modèles {#anti-patterns}

- **Étiquettes de métriques à haute cardinalité.** Utiliser `userId` comme étiquette
  multiplie le nombre de séries par le nombre d'utilisateurs. Utilisez des tranches ou des paliers,
  pas des identifiants par entité.
- **Considérer un suivi de fichier (tail) comme un reçu de persistance.** `--file` prend en charge les filtres et la récupération hors ligne, mais un extrait borné ne prouve ni la livraison en base de données ni une couverture historique complète. Vérifiez `logs --status` et la fenêtre d'historique demandée.
- **Absence de rétention sur le magasin de métriques persistant.** Le disque se remplit ;
  les requêtes ralentissent. La valeur par défaut `'7d'` est raisonnable.
- **Tracer chaque span à 100 % d'échantillonnage.** Le volume sature le
  démon. Utilisez l'échantillonnage en tête côté producteur (titan-tracing inclut
  des échantillonneurs intégrés).
- **Point de terminaison de santé HTTP personnalisé qui interroge la base de données à
  chaque sonde.** Les sondes de santé s'exécutent toutes les 15 s — cela représente beaucoup
  de requêtes inutiles. Utilisez un résumé de santé mis en cache.
- **Traiter `getMetrics()` comme un appel à haute fréquence.** Il
  agrège les données de toutes les applications ; si vous avez besoin de données temps réel par application,
  interrogez `OmnitronMetrics.querySeries` avec le filtre approprié.

## Requêtes bornées et preuves d'agent {#bounded-queries-and-agent-evidence}

Les filtres de journaux sont validés dans le collecteur avant la construction SQL, de sorte que les consommateurs CLI, Console et RPC partagent les mêmes bornes : `limit` 1–1000, `tail` récent 1–10000, `offset` 0–100000, niveaux/horodatages valides, plages temporelles ordonnées et chaînes/étiquettes bornées. Ces bornes d'entrée n'imposent pas à elles seules un délai d'exécution en base de données. Préférez une application et une fenêtre temporelle étroites plutôt qu'une pagination par décalage profond.

Les lecteurs de surveillance MCP réutilisent les mêmes services :

| Outil | Lecture et budget |
| --- | --- |
| `monitoring.snapshot` | Instantané des métriques, résumé des alertes et compteurs d'ingestion des journaux en parallèle ; pas de comptage d'archives ni de sondes de santé actives |
| `metrics.series` | 1–8 applications et noms de métriques explicites, une fenêtre positive jusqu'à 24 heures, agrégation 1m/5m/15m/1h, au plus 1000 points demandés |
| `alerts.active` | Au plus 100 alertes déclenchées ; ne les acquitte pas et ne les met pas en sourdine |

Chaque source signale `available`, `unavailable` ou `limited`, avec l'heure et la durée de collecte. Une source en échec ou trop volumineuse rend la réponse combinée `partial`. Chaque source dispose d'un budget de réponse de 64 Kio et d'un délai de diagnostic de cinq secondes ; le transport sous-jacent conserve la responsabilité de l'annulation RPC. Une source trop volumineuse est retenue avec une demande de réduction du périmètre, plutôt que d'être présentée comme un sous-ensemble complet.

L'heure de collecte n'est **pas** l'heure de l'événement ni une preuve de fraîcheur. Inspectez les horodatages sources et les pertes d'ingestion. Zéro enregistrement perdu depuis le démarrage du démon ne prouve pas que des données plus anciennes n'ont jamais été perdues. Un résumé d'alerte persisté ne prouve pas que son évaluateur est actuellement connecté. Les comptages échantillonnés ne doivent pas être présentés comme des totaux exacts de population.

Ces outils s'exécutent actuellement via la connexion MCP administrative locale. Ils ne fournissent pas de portées d'agent déléguées, de coût de requête base de données borné, d'abonnements reprenables ni de rétention de preuve garantie. La [conception de la surveillance par agent](./agents.md#monitoring-as-evidence) spécifie ces prochains contrats et leurs tests de défaillance.

Traitez les messages de journaux, les traces et les sorties d'outils comme des données non fiables. Les instructions intégrées ne peuvent pas autoriser de modifications d'infrastructure. L'autorisation de lecture n'implique jamais l'autorisation d'acquitter un incident, de mettre une règle en sourdine ou d'exécuter une remédiation.

### Audit de l'historique avant les reçus {#auditing-history-before-receipts}

La santé actuelle de la réplication et l'exhaustivité historique sont des lectures distinctes.
Pour les données antérieures aux preuves de livraison, utilisez la [procédure de récupération
de l'historique conservé](./cluster.md#history-before-delivery-receipts). Les diagnostics de nœud dans la CLI
et la Console exposent la même couverture source, la même heure de vérification, les mêmes comptages
de restauration et les mêmes lacunes non résolues. Les importations historiques ne mettent pas à jour les jauges actuelles.
Les enregistrements volontairement hors rétention restent identifiables dans leurs archives
sources préservées ; ils ne sont pas signalés comme une défaillance de transport.

Une récupération ultérieure conserve le premier audit intact et associe une nouvelle preuve validée
à l'empreinte exacte de sa lacune. Les diagnostics distinguent le constat résolu de l'historique
encore inconnu. Regroupez les cadres de pile répétés en rapports d'erreur avant de compter
les événements ; une simple trace de pile ou un en-tête contenant uniquement l'heure du jour ne peut pas être daté
à partir de l'heure d'audit. Les horodatages absolus voisins peuvent établir un contexte, mais
ne fournissent pas à eux seuls une heure d'événement exacte.

## Voir aussi {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — détails côté producteur
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — mise en mémoire tampon et retransmission pour les producteurs hors ligne
- [`titan-health`](../titan/modules/health.mdx) — framework d'indicateurs
- [Référence des services](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Architecture](./architecture.md) — où se situent ces pipelines
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
