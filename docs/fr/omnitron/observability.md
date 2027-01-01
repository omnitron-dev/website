---
sidebar_position: 10
id: "fr/omnitron/observability"
slug: "/fr/docs/omnitron/observability"
title: "Observabilité"
description: "Comment les journaux, les métriques, les traces et les signaux de santé circulent dans Omnitron."
locale: "fr"
canonicalId: "omnitron/observability"
canonicalSha256: "a427b6977d7e6e9b"
---

# Observabilité {#observability}

Les applications supervisées peuvent émettre des journaux, des métriques, des traces et des signaux de santé via Titan et Omnitron. Les signaux disponibles dépendent des modules de l'application, de l'instrumentation et du stockage configuré. Un démon en cours d'exécution n'implique pas une instrumentation complète. La configuration de base ne nécessite pas de déploiement distinct de Prometheus, Loki ou Tempo.

Cette page décrit ces pipelines de bout en bout afin que vous sachiez quel paramètre ajuster et quel stockage inspecter en cas de problème.

Vérifié par rapport à `apps/omnitron/src/{observability,monitoring,services}/`.

## Les quatre pipelines {#the-four-pipelines}

| Signal | Responsable | Stockage | Exposition |
| ------ | ----- | ------- | -------- |
| **Journaux** | Capture Titan PM + `LogManager` + `LogCollectorService` | Journaux de remise SQLite privés ; fichiers par application ; table `logs` PostgreSQL/SQLite | RPC : `OmnitronLogs.queryLogs` / `streamLogs` |
| **Métriques** | `MetricsBridge`, stockage Titan et `OmnitronSync` | PostgreSQL sur les contrôleurs, historique SQLite et boîte d'envoi sur les workers | La CLI et la Console interrogent `OmnitronMetrics` |
| **Traces** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), avec mise en mémoire tampon en écriture | RPC : `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Santé** | `OmnitronHealth` (sondes app/infra) + moniteur de santé `OmnitronNodes` (flotte) | fenêtre glissante dans le magasin d'état / l'historique du nœud | RPC : `OmnitronHealth.checkApp` / `checkAll` ; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM installe la capture de sortie avant que l'application ne soit prête, y compris pour les workers remplacés par un pool. Un lecteur UTF-8 gère chaque tube (pipe) depuis le lancement jusqu'à l'EOF. Une initialisation échouée n'exige pas l'existence d'un `WorkerHandle` avant que la sortie n'atteigne le stockage. Stdout et stderr issus de différentes instances de processus sont assemblés séparément. Le même enregistrement canonique alimente les fichiers, la base de données et la réplication.

Les fichiers de remise locaux sont `data/application-logs.sqlite` et `data/backend-logs.sqlite` sous le répertoire de stockage Omnitron configuré. Ils utilisent SQLite WAL avec `synchronous=FULL` et des permissions privées. Les messages en attente et les enregistrements finalisés survivent au remplacement du processus. Aucune éviction du plus ancien en premier n'est appliquée aux journaux non acquittés. La récupération vérifie le démarrage de l'hôte et l'identité de démarrage du processus rédacteur, pas seulement son PID. Elle réexamine périodiquement les enregistrements inachevés, de sorte qu'un backend précédent qui s'arrête après un transfert de relais ne les laisse pas bloqués jusqu'au redémarrage suivant. Si la durée de vie du rédacteur d'origine ne peut pas être vérifiée, ces octets restent en attente avec un diagnostic explicite ; ils ne sont pas finalisés tant qu'un rédacteur pourrait encore être en train de les assembler. Sur macOS, tous les lecteurs de processus utilisent l'UUID de la session de démarrage et un horodatage de création explicitement capturé en UTC. Les horodatages historiques ne conservaient pas leur fuseau horaire : un changement de rendu ou une identité mixte héritée/UTC ne prouve pas que le rédacteur s'est terminé. Ses octets inachevés restent en attente jusqu'à la détection de la fin native du processus ou d'un changement avéré de démarrage de l'hôte. Si la capture ne peut pas écrire dans son journal, le tube est mis en pause et la même trame est réessayée. Surveillez la disponibilité du stockage : la contre-pression (backpressure) peut finir par bloquer une application qui continue d'écrire dans un tube plein.

Une réponse de base de données n'est acquittée qu'après la validation (commit) de la transaction englobante. La confirmation PostgreSQL nécessite `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` et une table `logs` journalisée. SQLite persistant nécessite le mode WAL avec `FULL`/`EXTRA`, ou un journal de restauration sur disque avec `EXTRA`. Les lignes locales d'un nœud secondaire (slave) et sa boîte d'envoi de réplication partagent une même transaction. Les nouvelles tentatives conservent les identifiants d'origine ; un contenu en conflit sous un identifiant existant est conservé et signalé, jamais écrasé.

Les défaillances de la base de données et de la boîte d'envoi utilisent le formateur de diagnostic borné de Titan, y compris pour les erreurs de connexion sous-jacentes d'une `AggregateError` ayant un message vide. Les formes courantes d'identifiants d'authentification sont masquées. Une confirmation échouée rejette le vidage en cours et conserve les mêmes enregistrements pour une nouvelle tentative ultérieure ; elle ne boucle pas immédiatement lors de l'acquittement par le responsable ou de l'arrêt. Le statut d'ingestion de la CLI et la Console utilisent la même lecture et affichent séparément les défaillances d'ingestion, du journal local et du journal du responsable. Une erreur vide signalée par un ancien backend reste une défaillance, accompagnée d'une mention explicite indiquant que ses détails ne sont pas disponibles.

La projection vers les fichiers dispose de son propre acquittement. Avant d'ajouter des données, le journal enregistre l'identité du fichier et le décalage (offset) d'origine. Après un plantage, les octets complets correspondants sont acceptés une fois ; un ajout partiel avéré est rejoué à partir de ce décalage. Les octets sans rapport ou remplacés déclenchent un diagnostic et restent intacts. La rotation et la compression sont sérialisées avec les ajouts. La rétention des fichiers peut supprimer les archives historiques acquittées selon `maxSize`/`maxFiles` ; elle n'évince pas les enregistrements en attente de remise.

### Horodatage et messages multilignes {#time-and-multiline-messages}

- Un message structuré conserve l'horodatage fourni. PostgreSQL stocke les microsecondes ; l'horodatage d'origine est également préservé dans les métadonnées de capture. L'ordonnancement ne fabrique jamais de fractions de seconde. La séquence de capture et les identifiants stables sont distincts de l'heure de l'événement.
- Les messages non structurés portent l'heure de la première lecture effectuée par le parent depuis le tube. Il s'agit de l'heure de capture, et non d'une preuve du moment où le processus enfant a généré le texte. Le détail de l'enregistrement identifie un temps `reported`, `captured`, `inferred` ou l'ancien type `observed`.
- Les lignes JSON définissent des frontières explicites. Les suites indentées et les sorties stderr contiguës non structurées sont assemblées par processus/flux jusqu'à la prochaine frontière structurée ou après 100 ms d'inactivité. Les sorties en texte brut arbitraire n'ont pas de protocole universel de délimitation des messages ; utilisez du JSON structuré délimité par des sauts de ligne pour obtenir des frontières exactes définies par l'application.
- Un enregistrement multiligne en attente est journalisé avant d'être considéré comme accepté. Un responsable interrompu laisse ces octets récupérables. Les lignes physiques dépassant 256 KiB utilisent des fragments chaînés ; les enregistrements multilignes surdimensionnés conservent une référence de continuation. Les frontières de fragments constituent des métadonnées explicites, pas du texte ignoré.
- Les en-têtes formatés ne contenant que l'heure du jour nécessitent une inférence de date. Les sorties historiques non datées restent incertaines ; cette implémentation n'invente pas rétroactivement d'horodatages pour les anciens fichiers.

### Fichiers et échecs au démarrage {#files-and-startup-failures}

Les applications autonomes écrivent dans `logs/{app}/app.log` ; les applications de projet écrivent dans `projects/{project}/{stack}/logs/{app}/app.log`. Les enregistrements de niveau error et fatal vont également dans `error.log`. Les fichiers JSON incluent les métadonnées de capture `_omnitron`. Le démon écrit dans `logs/omnitron.log`. Les valeurs par défaut restent `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true` ; les surcharges par application utilisent `observability.logging`.

Les gardes d'entrée natifs couvrent les importations et l'initialisation avant que Titan ne soit disponible. Ils signalent de manière synchrone sur stderr une défaillance structurée avec l'heure UTC, l'identifiant, le composant et la trace de pile, et conservent un fichier source privé sous `$OMNITRON_HOME/data/startup-failures`. Le prochain backend opérationnel importe ces fichiers via son journal durable avec un point de contrôle d'importation atomique. Un redémarrage répété ne duplique pas la ligne. Conservez ces fichiers source comme preuve ; une panne de stockage peut encore laisser stderr comme dernière destination disponible.

La file en mémoire (tail) est une vue de commodité bornée. L'historique en base de données, les remises durables en attente et les fichiers ayant subi une rotation ont une rétention et une disponibilité distinctes ; une fenêtre en direct pleine ne prouve pas qu'aucun autre enregistrement n'existe.

La projection vers les fichiers lors de `LogManager.dispose()` dispose d'un budget par défaut de cinq secondes, configurable via `LogManagerConfig.shutdownProjectionTimeoutMs`. Un enregistrement en cours de traitement se termine avant la fermeture du journal ; l'enregistrement suivant est différé lorsque le budget expire. Cela borne le vidage de l'arriéré, et non un appel d'E/S bloqué du système d'exploitation. Les enregistrements différés et les intentions d'ajout restent dans SQLite et sont rejoués après le prochain démarrage avec les mêmes identifiants et décalages. Les appelants concurrents à la libération attendent la même complétion. Cela évite qu'un volumineux arriéré de fichiers dérivés ne retienne indéfiniment le reçu d'arrêt du responsable ; cela n'écarte ni n'acquitte les enregistrements non écrits. Un appel explicite à `flush()` en dehors de la libération continue d'attendre la projection vers les fichiers.

### Journaux du propriétaire d'exécution et du superviseur {#owner-and-supervisor-journals}

Le propriétaire d'exécution résident détient les pools de workers même lors du remplacement du backend. Sa sortie standard structurée inclut les motifs de remplacement des workers (`max_lifetime`, `request_count`, `memory_limit`, `memory_warning`) ainsi que les arrêts de processus. Ne conserver que stderr entraîne la perte de ces événements, y compris des erreurs émises par le logger JSON.

Les tâches launchd générées conservent à la fois stdout et stderr. En mode résident, le propriétaire écrit dans `$OMNITRON_HOME/execution/owner-service.log` et le gardien du backend dans `$OMNITRON_HOME/execution/supervisor.log` (dans le répertoire d'exécution configuré s'il est surchargé). Le rendu programmatique d'une unité peut définir un `stdoutLog` distinct ; sinon, les deux flux partagent `stderrLog`. Les chemins ignorés, relatifs ou contenant des caractères de contrôle sont refusés. Les unités systemd générées acheminent explicitement les deux flux vers le journal :

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Ces journaux natifs de superviseur sont distincts de l'archive des journaux d'application et de sa politique de rétention. Appliquez-leur la rétention du journal de l'hôte ou une rotation de fichiers. Modifier une unité installée ne reconnecte pas les descripteurs de fichiers d'un processus en cours d'exécution. Passez en revue l'ancienne et la nouvelle définition, préservez l'environnement d'exécution d'origine ainsi que la configuration privée, puis planifiez un redémarrage contrôlé du propriétaire ; cela redémarre les applications du propriétaire. Un basculement limité au backend laisse la journalisation du propriétaire inchangée. Les enregistrements déjà écartés par une unité plus ancienne ne peuvent pas être reconstruits.

### RPC `OmnitronLogs` {#omnitronlogs-rpc}

| Méthode | Effet |
| ------- | ----- |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtre et renvoie les entrées (remarque : le filtre plein texte est `search`, pas `grep` ; paginez avec `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Renvoie les dernières `tail` entrées (100 par défaut) dans l'ordre chronologique — interrogez périodiquement pour un suivi en quasi-temps réel |
| `getLogStats()` | Décomptes exacts stockés et plage de l'archive ; une requête analytique, et non un contrôle de santé par interrogation périodique |
| `getIngestionStats()` | Capacité de capture, enregistrements/octets durables en attente, erreurs du propriétaire, dernier commit confirmé en base de données et dernier échec d'écriture ; peu coûteuse à interroger périodiquement |

`streamLogs` est un appel « entrées récentes » adapté à l'interrogation périodique plutôt qu'un abonnement par push. `since` inclut sa borne d'horodatage ; dédupliquez par identifiant de ligne. La réponse est bornée par `tail` : utilisez donc `queryLogs` pour inspecter des fenêtres historiques complètes ou des rafales dépassant la file en direct.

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

La section **Logs** de la Console et `omnitron logs --status` utilisent la même lecture de `OmnitronLogs.getIngestionStats()`. Les fichiers locaux stdout/stderr de lancement peuvent également être lus via `OmnitronLogs.readLocalLaunchLogs(...)`. Le statut décrit le backend connecté ; sélectionner un nœud distant dans le tableau des journaux ne transforme pas un compteur d'ingestion local en preuve distante. Inspectez les diagnostics de réplication du nœud pour connaître l'état du chemin de livraison distant.

`lastCommitAt` correspond à un commit réussi en base de données, et non à l'horodatage de l'événement le plus récent. `journal.pending` inclut les enregistrements en attente de livraison, et `journal.assembling` identifie les messages encore en cours de réassemblage. `ownerPending` représente le retard observé côté propriétaire. `lastError`, `ownerError` et les erreurs de journal expliquent les défaillances ; un zéro sur un backend indisponible ou plus ancien ne tient jamais lieu de preuve. Les compteurs décrivent la durée de vie de ce collecteur, sans prouver qu'aucune donnée historique n'a jamais été perdue.

`capture: legacy-owner` signifie explicitement que le propriétaire en cours d'exécution ne dispose pas du protocole durable. Une mise à jour limitée au backend ne peut pas corriger son ancienne troncature, sa file d'attente d'événements volatile ni l'absence d'horodatages sur les tubes. La mise à jour du propriétaire nécessite un redémarrage approuvé des applications. N'utilisez pas un backend hérité avec un nouveau propriétaire en guise de retour arrière silencieux : restaurez une paire propriétaire/backend concordante, en préservant tous les journaux.

Avant de remplacer un propriétaire hérité, sauvegardez la paire exacte de versions propriétaire/backend, la configuration de supervision, l'inventaire des applications, la configuration de redémarrage ainsi que des sauvegardes SQLite à chaud. Préparez la version candidate et la version de retour arrière avec la même clôture de dépendances. Avant d'arrêter les applications, lisez leurs déclarations d'amorçage dans des processus isolés à l'aide de la version candidate, de l'exécutable Node réel de l'hôte et de ses arguments de préchargement, ainsi que du répertoire de travail du démon. Une simple vérification d'importation de paquet n'exerce pas le chargement en processus enfant. Les préchargements de framework doivent se résoudre depuis l'environnement d'exécution installé même lorsque le démon change de répertoire de travail ; préservez le répertoire vu par les définitions d'application.

Drainez les applications proprement, arrêtez les deux superviseurs, remplacez le propriétaire et le backend en tant que paire validée unique, puis restaurez l'inventaire sauvegardé et l'état de surveillance. Un redémarrage du propriétaire ne peut pas transférer les tubes existants ni les threads de workers ; il nécessite une fenêtre de maintenance applicative contrôlée même lorsque les basculements ordinaires du backend sont transparents.

N'acceptez la transition qu'après que la CLI et la Console signalent une capture durable, que la base de données dispose d'un commit confirmé, que les erreurs de propriétaire et de journal sont absentes et que les enregistrements en attente ont été acquittés. Vérifiez la santé des applications, la progression RPC/réplication et les identités immuables d'expérience par des contrôles distincts. Un processus en cours d'exécution ne suffit pas à lui seul. Le retour arrière restaure la paire de versions et la configuration de supervision sauvegardées, tout en conservant l'ensemble des données actuelles et des journaux de livraison ; ne restaurez pas un ancien instantané de base de données par-dessus des écritures plus récentes. Les enregistrements historiques dépourvus de preuve de capture d'origine conservent cette limitation après la mise à niveau ; leurs horodatages d'origine ne peuvent pas être reconstruits en les réétiquetant.

Les lignes de journal compactes affichent l'heure de l'événement ; les métadonnées étendues incluent l'identifiant de capture, le processus, le flux, la séquence, l'horodatage complet et la base temporelle. La sortie JSON de la CLI inclut ces mêmes métadonnées. `LogEntryDto.timestamp` reste exprimé en millisecondes epoch pour des raisons de compatibilité ; utilisez les métadonnées pour inspecter la précision fractionnaire d'origine.

## Métriques {#metrics}

### Flux {#flow}

Le démon collecte les observations de processus via Titan. Les échantillons des workers entrent dans l'historique local et dans la boîte d'envoi de réplication au sein d'une même transaction SQLite. Le contrôleur récupère les entrées en attente et écrit l'historique résultant dans PostgreSQL. La CLI et la Console lisent les mêmes diagnostics de stockage. Consultez le [flux de données des métriques](./architecture.md#data-flow--metrics-aggregation).

### Persistance et confirmation des métriques {#metric-persistence-and-confirmation}

L'historique des métriques du démon utilise les adaptateurs SQL de Titan : PostgreSQL sur les nœuds maîtres et SQLite sur les démons esclaves mis à jour. Les requêtes d'historique de la Console, les diagnostics de la CLI et l'indicateur de santé `metrics-storage` font référence à ce même stockage. Aucune seconde table de métriques en écriture seule n'est maintenue.

- Un appel de collecte local met une mesure en file d'attente. `flush()` confirme que le stockage sélectionné a terminé les écritures en file d'attente ; `recordDurable()` renvoie un reçu de validation persistant ou rejette l'opération.
- Un esclave valide chaque métrique et son entrée dans la boîte d'envoi de réplication de manière atomique. Sa file d'attente survit au remplacement du démon et à la reconnexion à la base de données.
- Un maître valide la métrique reçue et le résultat `sync_ingested` de manière atomique. Une réponse manquante laisse la même entrée source en attente ; la relecture renvoie le résultat existant sans écrire la métrique deux fois.
- Les horodatages d'origine des échantillons et les étiquettes des nœuds sources sont préservés lors du transport. Chaque cycle d'interrogation exécute un seul échantillonneur de processus (ce qui évite les échantillonneurs concurrents en double), et le registre Prometheus actif expose les échantillons exacts validés par la réplication plutôt que des valeurs intermédiaires non confirmées ; il ne constitue pas la base de données d'historique. Lorsque la rétention PostgreSQL est différée par des écritures lentes, le nettoyage en retard sonde les intervalles calmes du rédacteur local et du backlog entre les validations des réplicas avant de réessayer.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

La première commande inclut `storage.status` ainsi que le même résumé et les mêmes détails que ceux affichés sur la page Metrics de la Console. La CLI et la Console interprètent toutes deux `MetricsStorageStatus` via `metricsStorageReading(status, now?)` depuis `@omnitron-dev/omnitron/metrics-storage-reading`, qui renvoie `{ severity, summary, detail }`. Cette fonction distingue le stockage persistant, volatil et inconnu, les échantillons/octets en file d'attente, les écritures terminées, les erreurs, les échecs de rétention (y compris les passes PostgreSQL de vacuum/WAL/budget temporel différées) et les pertes connues. Les compteurs de collecte et d'écriture décrivent l'instance courante de MetricsService, y compris les nouvelles tentatives confirmées. L'historique importé et les validations de réplication entrantes disposent de leurs propres preuves ; les compteurs de reçus de réplication conservent leur époque de suivi sur disque. Un appel RPC réussi ou une file d'attente vide ne se substituent pas à une confirmation en base de données.

La migration `015_persistent_metrics` crée la table `metrics_samples` et les index de Titan via le cycle de vie de migration existant d'Omnitron basé sur Kysera. Pour un backend résident, préparez et appliquez la transition de schéma additive approuvée avant le transfert ; conservez son environnement d'exécution et son reçu de restauration exacts. N'exécutez pas de migration descendante pour revenir en arrière sur le backend. Les mises à jour des esclaves utilisent l'initialiseur de schéma SQLite local. Les applications n'ont pas besoin d'une dépendance directe à Kysera.

Les anciens reçus non vérifiés sont conservés comme preuves historiques. Une mise à niveau ne peut pas les certifier. `omnitron --json node reconcile <node>` compare les charges utiles de métriques conservées avec la base de données ; `--restore` répare explicitement les échantillons manquants et enregistre de nouvelles preuves de validation. Les déclarations d'origine restent inchangées. La Console et la CLI affichent séparément les vérifications et restaurations ultérieures ; consultez [les limites de réconciliation et la récupération](./cluster.md#reconcile-historical-metric-receipts). Une mise à jour du maître améliore immédiatement la confirmation pour les nouvelles livraisons ; le producteur d'interrogation source ne passe à la boîte d'envoi atomique qu'après la mise à jour de son backend.

Les tampons de collecte ordinaires sont bornés et volatils avant validation. La valeur par défaut est de 50 000 échantillons / 16 Mio ; tout dépassement est signalé et n'est jamais acquitté comme persisté. L'historique des graphiques utilise `monitoring.metrics.historyMaxAge` (`7d` par défaut), transmis à la politique de rétention de Titan. Par exemple, `historyMaxAge: '24h'` conserve une journée. L'ancien champ numérique `monitoring.metrics.retention` ne contrôle pas l'historique SQL. L'élagage de l'historique des graphiques et l'élagage des entrées de réplication livrées sont des opérations distinctes. Consultez le [contrat de métriques Titan](../titan/modules/metrics.mdx) pour les appels durables, les paramètres de base de données, les budgets de requêtes et les adaptateurs de stockage optionnels.

### Côté producteur — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` est le pont intégré au démon qui :

- Héberge le `MetricsService` partagé par les services du démon.
- Envoie les métriques internes du démon (compteurs d'appels RPC, événements de supervision d'applications, résultats du réconciliateur d'infrastructure) vers le stockage au même rythme que les métriques applicatives.
- Génère des séries `omnitron_*` au niveau du démon en parallèle des séries par application.

### Métriques applicatives et réplication des workers {#application-metrics-and-worker-replication}

Importez `TitanMetricsModule` pour les instruments spécifiques à l'application. Un registre applicatif en mémoire conserve les échantillons dans ce processus. Configurez un adaptateur de stockage persistant lorsque l'application a besoin de son propre historique conservé. Le [guide des métriques Titan](../titan/modules/metrics.mdx) couvre l'enregistrement, l'interrogation et le vidage des échantillons.

Le démon échantillonne les processus qu'il supervise. Un worker écrit les échantillons et les entrées de réplication dans une seule transaction SQLite. Le contrôleur récupère les entrées via le maillage authentifié, valide les preuves de livraison et acquitte la source. Utilisez `omnitron --json metrics` et les diagnostics de nœud pour inspecter la persistance et le backlog de réplication. Les sources plus anciennes peuvent disposer d'une couverture de preuves différente.

### Côté lecture — `OmnitronMetrics` (depuis `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Le démon enregistre sa façade `OmnitronMetricsRpcService` protégée par rôles par-dessus le service de métriques de Titan. L'application web et la CLI utilisent les mêmes contrats.

Consultez la [documentation titan-metrics](../titan/modules/metrics.mdx) pour l'API complète — `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus` et les opérations de maintenance restreintes.

### Point de terminaison de collecte Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` exécute un petit serveur HTTP autonome *en parallèle* de la surface RPC, afin qu'une instance Prometheus existante puisse collecter directement les métriques du démon :

- `GET /metrics` → exposition Prometheus en text/plain (`metrics.getPrometheusText()`, après actualisation des jauges par application).
- `GET /healthz` (et `/health`) → `ok` pour les sondes de vivacité.
- Tout autre chemin → 404 ; toute méthode autre que GET → 405.

Le port par défaut est `httpPort + 3` (≈ `9803`) ; il s'attache à **`127.0.0.1` par défaut** afin que les compteurs agrégés ne soient pas exposés sur l'ensemble du réseau. Pour effectuer une collecte à distance, attachez-le à `0.0.0.0` **et** définissez un jeton porteur (`authToken`) — `/metrics` exige alors `Authorization: Bearer <token>` (comparé en temps constant) ; `/healthz` reste public. Un attachement sur une interface autre que loopback sans jeton journalise un avertissement bien visible.

Ainsi, le principe de base « aucun serveur Prometheus séparé à déployer » reste valable — mais si vous exécutez *effectivement* Prometheus, c'est vers ce point de terminaison qu'il faut le pointer, plutôt que vers le chemin de lecture RPC.

### Métriques agrégées — `AggregatedMetricsDto` {#aggregated-metrics--aggregatedmetricsdto}

`OmnitronDaemon.getMetrics({name?})` renvoie :

```typescript
interface AggregatedMetricsDto {
  timestamp: number;
  apps: Record<string, {
    cpu:           number;
    memory:        number;
    traffic:       'measured' | 'not-reported';
    requests?:     number;
    errors?:       number;
    clientErrors?: number;
    probes?:       number;
    held?:         number;
    latency?: {
      p50: number; p95: number; p99: number;
      mean: number; max: number; count: number; windowMs: number;
    } | null;
  }>;
  totals: {
    cpu:    number;
    memory: number;
  };
}
```

Il s'agit de l'instantané canonique indiquant ce que chacun consomme — utilisé par les tuiles de vue d'ensemble du tableau de bord.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # local PostgreSQL lock/wait, databaseBytes, relation and metrics_samples index sizes
```

`--local-postgres-waits` mesure la taille des relations (`metrics_samples`, `logs`, `sync_ingested`) ainsi que la taille et le nombre de balayages de chaque index de `metrics_samples` avant de calculer `databaseBytes` pour l'ensemble de la base de données, de sorte qu'un dépassement de délai sur la base complète n'écarte jamais les mesures par table ou par index.

Pour les requêtes de séries temporelles (`OmnitronMetrics.querySeries`), utilisez l'application web — `OmnitronMetrics` est un service hébergé par le démon, il n'est donc pas accessible via `omnitron exec` (qui cible les services exécutés à l'intérieur d'une application gérée).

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
| ------- | ----- |
| `ingestSpan(span)` | Envoyer un span |
| `ingestBatch({spans})` | Envoyer plusieurs spans |
| `getTrace({traceId})` | Une trace (tous ses spans) |
| `queryTraces(filter)` | Filtrer par service / opération / durée / tags / temps |
| `getServiceMap()` | Graphe d'appels dérivé `service_a → service_b` |

Le stockage est **adossé à Postgres**, et non à un tampon circulaire en mémoire : `TraceCollectorService` met en tampon les spans en écriture (les vidant vers `OmnitronDatabase` dès que le tampon atteint 500 spans ou toutes les 5 s), et `getTrace` / `queryTraces` / `getServiceMap` exécutent des requêtes SQL sur cette table.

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

Il n'existe pas de commande `omnitron traces` dédiée. `OmnitronTraces` est un service RPC hébergé par le démon, et `omnitron exec` n'atteint que les services *à l'intérieur d'une application gérée* (il effectue le routage par nom d'application) — l'API de traces est donc consommée par la page `/traces` de l'application web plutôt que depuis la CLI.

## Défaillances opérationnelles {#operational-failures}

Le [guide de diagnostic](./diagnostics.md) décrit la capture des défaillances,
l'état de reprise dans la CLI et la Console, ainsi que la livraison optionnelle
via les notifications Titan. L'indicateur d'exécution signale les défaillances
non résolues du démon indépendamment de la santé des processus applicatifs et
de l'infrastructure.

### Grammaire et validation des règles d'alerte — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

L'évaluation par le démon, les formulaires de règles de la Console et
`omnitron doctor` partagent un même module sans dépendances,
`@omnitron-dev/omnitron/alerts`, afin que les règles que l'évaluateur ne peut
pas analyser soient rejetées avant leur création plutôt que de rester
silencieusement au vert.

Les cinq formes d'expression acceptées (`ALERT_EXPRESSION_FORMS`, résumées dans
`ALERT_EXPRESSION_HELP`) sont :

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

Passez `partial = true` à `readAlertRuleFields(input, true)` lors de la
validation d'une mise à jour partielle (`OmnitronAlerts.updateRule`) afin que les
champs omis restent absents. `@omnitron-dev/omnitron/alerts` exporte également
`ALERT_QUERY_LIMIT`, la limite partagée utilisée par les requêtes de liste
d'alertes entre le démon et la Console. Les mises à jour et suppressions de
règles acceptent un paramètre optionnel `expectedRevision` (`AlertRuleTarget`)
pour éviter les modifications concurrentes, tandis que
`getActiveAlerts({ inboxFor })` et `markNotificationsRead({ inboxFor, ids })`
synchronisent les accusés de lecture privés.

### Résultats des lignes d'audit — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` et la vue Audit de la Console partagent
`@omnitron-dev/omnitron/audit-outcome` pour classifier la manière dont une
action auditée s'est terminée sans dépendances Node :

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` lit `details.outcome` (`'ok' | 'partial' | 'failed'`) ou se rabat sur
`'failed'` lorsque `action` se termine par `.failed` (en retournant `null` si
aucun des deux n'est enregistré). `outcomeReason` extrait `details.notUp` pour
les lignes `'partial'` et `details.error` / `details.message` pour les lignes
`'failed'`, ainsi que la clé source afin que les appelants ne la répètent pas
dans les autres champs de détail.

### Vérifier la livraison des alertes depuis un nœud {#alert-drill}

Le contrôleur peut-il afficher un incident critique provenant d'un worker
distant ? Un administrateur peut envoyer un incident marqué **TEST** à travers
le maillage enrôlé. Cela écrit un véritable événement dans l'historique des
alertes. Choisissez un nœud distant enregistré et utilisez son identifiant
complet.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Observation | Ce que cela établit |
| --- | --- |
| Un ticket émis et un identifiant d'événement | Le worker a mis le test en file d'attente. La livraison est toujours en attente. |
| Preuve confirmée | Le contrôleur a vérifié les accusés de réception conservés pour cet événement. |
| Une entrée d'historique résolue correspondante | Le test apparaît dans les alertes récentes du contrôleur pour ce nœud, avec les heures d'origine de déclenchement et de résolution. |

La CLI vérifie les trois étapes. En cas d'expiration du délai, conservez le
ticket retourné ainsi que toute preuve éventuelle. Inspectez ce ticket avec
`OmnitronNodes.inspectAlertDrill` avant de lancer un autre exercice. Une
nouvelle commande crée un autre incident. Le résultat couvre l'historique des
alertes du contrôleur. Vérifiez séparément les canaux de notification externes.

N'ajoutez `--reconnect` que lors d'une fenêtre de maintenance avec des démons
inactifs. Cette option reconnecte le lien de gestion du nœud sélectionné avant
la livraison.

## Santé {#health}

Deux niveaux : la **santé app/infra** (sondes à la demande via
`OmnitronHealth`) et la **santé des nœuds** (disponibilité inter-machines).
Au-dessus se trouvent les **indicateurs titan-health** qui agrègent l'état en
direct pour le résumé `/health` du démon lui-même.

### `OmnitronHealth` — sondage actif {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
exposé en tant que `OmnitronHealth`) combine la santé applicative issue de
l'orchestrateur avec des sondes HTTP/TCP actives. La CLI, la Console et les
outils d'agent lisent ce service partagé :

- **Santé applicative** — vérifications métier retournées par le worker
  supervisé. Une vérification en échec ou un RPC en échec reste visible même si
  le processus est en ligne.
- **Disponibilité déclarée (readiness)** — les mesures de disponibilité
  configurées remplacent un point de terminaison HTTP supposé lorsqu'elles sont
  fournies par l'application.
- **HTTP** — requête GET `/health` sur le port publié de l'application ; un code
  HTTP 200 est attendu.
- **TCP** — connexion aux ports publiés des services d'infrastructure déclarés.
- **Vivacité du processus (liveness)** — signalée séparément ; elle ne prend pas
  le pas sur les vérifications en échec.

Les hooks de santé doivent retourner `{ status, checks: [{ name, status, message }] }`.
Les champs `details` personnalisés ne font pas partie de ce contrat : placez la
raison exploitable dans le champ `message` d'une vérification. Un hook qui ne
retourne qu'un verdict dégradé ou malsain entraîne tout de même l'échec du
rapport agrégé. `omnitron --json health-check [app]` retourne les mêmes
vérifications avec un code de sortie non nul pour un rapport malsain ou dégradé.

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
`orchestrator.list()` et évalue selon *l'état du processus* : `healthy` lorsque
toutes les applications gérées sont en ligne, `degraded` lorsque certaines ont
planté ou sont en erreur, `unhealthy` lorsqu'une application `critical` est
arrêtée. Il alimente le résumé `/health` agrégé du démon, et non le chemin de
sondage HTTP/TCP par application ci-dessus.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` est son équivalent
pour l'infrastructure (nom `'docker'`). Raccordé au contexte de santé
d'infrastructure du gestionnaire de projets, sa méthode `check()` interroge
activement Docker via `listManagedContainers({ orThrow: true, consoleEvidence: true })`,
échoue en état `unhealthy` si Docker ne répond pas, et évalue les conteneurs
gérés par rapport à l'intention de la pile locale (requis, intentionnellement
inactif, retiré ou non résolu — voir
[État des conteneurs et intention de la pile](./diagnostics.md#container-state-and-stack-intent)).

### RPC `OmnitronHealth` {#omnitronhealth-rpc}

| Méthode | Effet |
| ------- | ----- |
| `checkApp({appName, port?})` | Sonder une application à la demande |
| `checkApps()` | Sonder toutes les applications |
| `checkInfrastructure()` | Sonder tous les conteneurs d'infrastructure |
| `checkAll()` | Rapport complet de santé de la plateforme |

### Santé `OmnitronNodes` (inter-machines) {#omnitronnodes-health-cross-machine}

Pour les nœuds de la flotte (enregistrés dans `OmnitronNodes`), le
**health-monitor** s'exécute séparément :

| Paramètre | Valeur par défaut |
| --------- | ----------------- |
| `intervalMs` | `60_000` (1/min) |
| `concurrency` | `20` |
| `offlineTimeoutMs` | `90_000` |
| `startupTimeoutMs` | `120_000` |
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

## Vue d'ensemble — ce que le démon stocke {#putting-it-together--what-the-daemon-stores}

Le répertoire de stockage par défaut est `~/.omnitron/` ; `OMNITRON_HOME` et les
paramètres de stockage explicites peuvent le déplacer. Une sélection de fichiers
est présentée ci-dessous. Les noms des applications et des archives ayant subi
une rotation dépendent de la pile enregistrée et des paramètres de rétention.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Registres locaux, coffre-fort de secrets chiffré (`state_kv`), intention et état d'exécution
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
- `secrets.enc` — Ancien fichier d'importation unique (migré dans `daemon-state.db` et dissocié au premier chargement)
:::

Les journaux, métriques et traces du contrôleur persistent dans sa base de
données configurée. L'historique du worker et la réplication en attente utilisent
un stockage SQLite local. Ces magasins de requêtes sont distincts des journaux
de livraison privés ; consultez les descriptions des pipelines ci-dessus pour
leur sémantique de validation et d'acquittement.

## Rétention {#retention}

| Signal | Rétention par défaut |
| ------ | -------------------- |
| Fichiers journaux | `logging.maxFiles` × `logging.maxSize` par flux |
| Base de données des journaux | `logging.databaseRetentionDays` (14 jours par défaut ; une valeur non positive désactive la purge) |
| Journaux non acquittés | Conservés dans le journal local jusqu'à confirmation des deux destinations ; jamais évincés par la rétention des fichiers ou de la base de données |
| Historique des métriques Omnitron | `monitoring.metrics.historyMaxAge` (`7d` par défaut, balayage horaire) |
| Historique des métriques Titan autonome | `retention.maxAge` (`7d` par défaut) |
| Traces (tampon d'écriture) | vidées vers Postgres à 500 spans ou toutes les 5 s |
| Traces (persistantes) | Postgres (`OmnitronDatabase`) — élagage/rétention au niveau de la base de données |
| Historique de santé | `healthMonitor.retentionDays` (90 jours par défaut) |
| Événements d'alerte | selon la rétention par règle de `OmnitronAlerts` |

Ajustez la rétention en fonction de votre budget de stockage ; les valeurs par
défaut conviennent aux flottes de petite à moyenne taille.

### Réinitialiser l'historique de télémétrie {#resetting-telemetry-history}

Lorsque les tables de télémétrie du contrôleur deviennent volumineuses ou
fragmentées, `omnitron doctor` vérifie la ligne la plus ancienne conservée dans
`public.logs` et `public.metrics_samples` et oriente les administrateurs vers
une réinitialisation vérifiée. Les administrateurs peuvent effacer `metrics`,
`logs` ou `both` séparément via
[`omnitron telemetry reset`](./cli.md#telemetry-reset), l'action **Reset history**
sur les pages [Métriques](./console.md#metrics) et [Journaux](./console.md#logs)
de la Console, ou le service RPC `OmnitronTelemetry` (`previewReset`,
`resetHistory`, `resetReceipt`).

```typescript
import {
  isTelemetryResetScope,
  isTelemetryResetPreview,
  telemetryResetKinds,
  type ITelemetryResetService,
  type TelemetryResetScope,
  type TelemetryResetPreview,
  type TelemetryResetResult,
} from '@omnitron-dev/omnitron/dto/services';

const scope: TelemetryResetScope = 'metrics';
if (isTelemetryResetScope(scope)) {
  const kinds = telemetryResetKinds(scope); // ['metrics']
  console.log(kinds);
}
```

La réinitialisation s'exécute uniquement sur un contrôleur PostgreSQL avec le
stockage d'audit activé. Chaque prévisualisation est à usage unique, expire
après 2 minutes (120 secondes) et est liée à `userId`, `sessionId`, `scope` de
l'appelant, à l'heure de démarrage de la base de données et aux identifiants des
tables cibles (`ONLY public.metrics_samples` et `ONLY public.logs`, vérifiées
comme étant des tables ordinaires sans héritage, déclencheurs de troncature ni
clés étrangères entrantes). La confirmation s'exécute au sein d'une transaction
unique (`lock_timeout = '1s'`, `statement_timeout = '15s'`) qui revérifie la
session administrateur active, exécute `TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT`
et enregistre l'événement d'audit `telemetry.reset` avec `beforeBytes` et
`afterBytes`.

Les enregistrements d'audit, les accusés de synchronisation, les fichiers
journaux locaux, les sauvegardes et les bases de données distantes restent
intacts. Comme l'ingestion en direct se poursuit, des échantillons et journaux
en file d'attente ou nouvellement arrivés peuvent apparaître immédiatement après
la confirmation. Si une réponse de confirmation est perdue, interrogez
`resetReceipt` (`--receipt <uuid>` ou **Check audit record** dans la Console)
avec la même portée au lieu de lancer une seconde réinitialisation.

## Raccorder la télémétrie depuis vos applications {#wiring-telemetry-from-your-apps}

Les flux stdout et stderr d'une application supervisée atteignent déjà la
capture des journaux du propriétaire. Pour ajouter des métriques spécifiques à
l'application, enregistrez le module de métriques et choisissez le stockage en
fonction de la rétention requise. Cet exemple utilise un registre local au
processus.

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

Les métriques du processus démon et la réplication fonctionnent indépendamment
de ce registre. Pour les vérifications de disponibilité spécifiques à
l'application, configurez [Titan health](../titan/modules/health.mdx).

## Anti-patrons {#anti-patterns}

- **Étiquettes de métriques à forte cardinalité.** Utiliser `userId` comme étiquette
  multiplie le nombre de séries par le nombre d'utilisateurs. Utilisez des tranches ou des paliers,
  et non des identifiants par entité.
- **Considérer la fin d'un fichier comme un accusé de persistance.** `--file` prend en charge les filtres et la récupération hors ligne, mais un extrait borné de fin de fichier ne prouve ni la remise en base de données ni la couverture complète de l'historique. Vérifiez `logs --status` et la fenêtre d'historique demandée.
- **Aucune rétention sur le magasin persistant de métriques.** Le disque se remplit ;
  les requêtes ralentissent. La valeur par défaut `'7d'` est raisonnable.
- **Tracer chaque span avec un échantillonnage à 100 %.** Le volume sature le
  démon. Utilisez un échantillonnage en amont côté producteur (titan-tracing dispose
  d'échantillonneurs intégrés).
- **Point de terminaison HTTP de santé personnalisé qui interroge la base de données à
  chaque sonde.** Les sondes de santé s'exécutent toutes les 15 s — cela représente beaucoup de
  requêtes inutiles. Utilisez un résumé de santé mis en cache.
- **Traiter `getMetrics()` comme un appel à haute fréquence.** Cette méthode
  agrège les données entre toutes les applications ; si vous avez besoin de données en temps réel par application,
  interrogez `OmnitronMetrics.querySeries` avec le filtre approprié.

## Requêtes bornées et preuves pour les agents {#bounded-queries-and-agent-evidence}

Les filtres de journaux sont validés dans le collecteur avant la construction SQL, afin que les consommateurs CLI, Console et RPC partagent les mêmes bornes : `limit` de 1 à 1000, `tail` récent de 1 à 10000, `offset` de 0 à 100000, niveaux/horodatages valides, plages temporelles ordonnées et chaînes/étiquettes bornées. Ces bornes d'entrée n'imposent pas à elles seules de délai maximal d'exécution en base de données. Privilégiez une application et une fenêtre temporelle restreintes plutôt qu'une pagination profonde par décalage.

Les lecteurs de surveillance MCP réutilisent les mêmes services :

| Outil | Lecture et budget |
| --- | --- |
| `monitoring.snapshot` | Instantané des métriques, résumé des alertes et compteurs d'ingestion des journaux en parallèle ; sans comptage d'archives ni sondes de santé actives |
| `metrics.series` | 1 à 8 applications et noms de métriques explicites, une fenêtre positive allant jusqu'à 24 heures, agrégation 1m/5m/15m/1h, au maximum 1000 points demandés |
| `alerts.active` | Au maximum 100 alertes actives ; ne les acquitte pas et ne les met pas en sourdine |

Chaque source signale `available`, `unavailable` ou `limited`, avec l'heure et la durée de collecte. Une source en échec ou dépassant la taille limite rend la réponse combinée `partial`. Chaque source dispose d'un budget de réponse de 64 Kio et d'un délai de diagnostic de cinq secondes ; le transport sous-jacent reste maître de l'annulation RPC. Une source trop volumineuse est retenue avec une demande de réduction du périmètre, plutôt que d'être présentée comme un sous-ensemble complet.

L'heure de collecte n'est **pas** l'heure de l'événement ni une preuve de fraîcheur. Inspectez les horodatages des sources et les pertes à l'ingestion. L'absence d'enregistrements abandonnés depuis le démarrage du démon ne prouve pas que des données plus anciennes n'ont jamais été perdues. Un résumé d'alerte persisté ne prouve pas que son évaluateur est actuellement connecté. Les comptages échantillonnés ne doivent pas être présentés comme des totaux exacts de la population.

Ces outils s'exécutent actuellement via la connexion MCP d'administration locale. Ils ne fournissent pas de portées d'agent déléguées, de coût de requête en base de données borné, d'abonnements reprenables ni de rétention garantie des preuves. La [conception de la surveillance pour les agents](./agents.md#monitoring-as-evidence) spécifie ces prochains contrats ainsi que leurs tests de défaillance.

Traitez les messages de journaux, les traces et les sorties d'outils comme des données non fiables. Des instructions intégrées ne peuvent en aucun cas autoriser des modifications d'infrastructure. L'autorisation de lecture n'implique jamais l'autorisation d'acquitter un incident, de mettre une règle en sourdine ou d'exécuter une remédiation.

### Auditer l'historique avant les accusés de réception {#auditing-history-before-receipts}

L'état actuel de la réplication et l'exhaustivité de l'historique sont deux lectures distinctes.
Pour les données antérieures aux preuves de remise, utilisez la [procédure de récupération
de l'historique conservé](./cluster.md#history-before-delivery-receipts). Les diagnostics de nœud dans la CLI
et la Console exposent la même couverture des sources, heure de vérification, compteurs de
restauration et lacunes non résolues. Les importations historiques ne mettent pas à jour les jauges actuelles.
Les enregistrements volontairement hors rétention restent identifiables dans leurs archives
sources préservées ; ils ne sont pas signalés comme un échec de transport.

Une récupération ultérieure conserve le premier audit intact et associe une nouvelle preuve validée à
l'empreinte exacte de sa lacune. Les diagnostics distinguent le constat résolu de
l'historique toujours inconnu. Regroupez les cadres de pile répétés dans des rapports d'erreurs avant
de compter les événements ; une simple trace de pile ou un en-tête ne comportant que l'heure du jour ne peut pas être daté
à partir de l'heure d'audit. Des horodatages absolus voisins peuvent établir un contexte, mais
ne fournissent pas à eux seuls une heure d'événement exacte.

## Voir aussi {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — détail côté producteur
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — mise en attente et retransmission pour les producteurs hors ligne
- [`titan-health`](../titan/modules/health.mdx) — cadre d'indicateurs
- [Référence des services](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Architecture](./architecture.md) — où se situent ces pipelines
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
