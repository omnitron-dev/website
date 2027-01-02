---
sidebar_position: 10
id: "fr/omnitron/observability"
slug: "/fr/docs/omnitron/observability"
title: "Observabilité"
description: "Comment les journaux, les métriques, les traces et les signaux de santé circulent dans Omnitron."
locale: "fr"
canonicalId: "omnitron/observability"
canonicalSha256: "6dfb73d10cad112c"
---

# Observabilité {#observability}

Les applications supervisées peuvent émettre des journaux, des métriques, des traces et des signaux de santé via Titan et Omnitron. Les signaux disponibles dépendent des modules de l'application, de l'instrumentation et du stockage configuré. Un démon en cours d'exécution n'implique pas une instrumentation complète. La configuration de base ne nécessite aucun déploiement séparé de Prometheus, Loki ou Tempo.

Cette page décrit ces pipelines de bout en bout afin que vous sachiez quel paramètre ajuster et quel stockage inspecter en cas de problème.

Vérifié par rapport à `apps/omnitron/src/{observability,monitoring,services}/`.

## Les quatre pipelines {#the-four-pipelines}

| Signal | Responsable | Stockage | Exposition |
| ------ | ----------- | -------- | ---------- |
| **Journaux** | Capture Titan PM + `LogManager` + `LogCollectorService` | Journaux de livraison SQLite privés ; fichiers par application ; table `logs` PostgreSQL/SQLite | RPC : `OmnitronLogs.queryLogs` / `streamLogs` |
| **Métriques** | `MetricsBridge`, stockage Titan et `OmnitronSync` | PostgreSQL sur les contrôleurs, historique SQLite et boîte d'envoi sur les workers | La CLI et la Console interrogent `OmnitronMetrics` |
| **Traces** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), mise en mémoire tampon en écriture | RPC : `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Santé** | `OmnitronHealth` (sondes app/infra) + moniteur de santé `OmnitronNodes` (flotte) | Fenêtre glissante dans le state-store / l'historique des nœuds | RPC : `OmnitronHealth.checkApp` / `checkAll` ; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

## Journaux {#logs}

### Capture, persistance et rejeu {#capture-persistence-and-replay}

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

Titan PM met en place la capture des sorties avant même que le processus ne soit prêt, y compris pour les workers remplacés par un pool. Un lecteur UTF-8 gère chaque tube depuis le lancement jusqu'à la fin de flux (EOF). En cas d'échec d'initialisation, l'existence d'un `WorkerHandle` n'est pas requise pour que la sortie atteigne le stockage. Les flux stdout et stderr provenant de différentes instances de processus sont assemblés séparément. Le même enregistrement canonique alimente les fichiers, la base de données et la réplication.

Les fichiers locaux de livraison sont `data/application-logs.sqlite` et `data/backend-logs.sqlite` sous le répertoire de stockage Omnitron configuré. Ils utilisent SQLite en mode WAL avec `synchronous=FULL` et des permissions privées. Les messages en attente et les enregistrements finalisés survivent au remplacement de processus. Aucune éviction du plus ancien au plus récent n'est appliquée aux journaux non acquittés. La récupération vérifie le démarrage de l'hôte ainsi que l'identité de démarrage du processus rédacteur, et pas uniquement son PID. Elle réexamine périodiquement les enregistrements inachevés afin qu'un précédent backend qui s'arrête après la passation ne les laisse pas bloqués jusqu'au redémarrage suivant. Si la durée de vie du rédacteur d'origine ne peut pas être vérifiée, ces octets restent en attente avec un diagnostic explicite ; ils ne sont pas finalisés tant qu'un rédacteur pourrait encore être en train de les assembler. Sur macOS, tous les lecteurs de processus utilisent l'UUID de session de démarrage et un horodatage de création explicitement capturé en UTC. Les horodatages hérités ne conservaient pas leur fuseau horaire : un changement de formatage ou une identité mixte héritée/UTC ne prouve pas que le rédacteur s'est terminé. Ses octets inachevés restent en attente jusqu'à ce qu'un arrêt natif ou un changement vérifié de démarrage de l'hôte soit observé. Si la capture ne parvient pas à écrire dans son journal, le tube est mis en pause et la même trame est réessayée. Surveillez la disponibilité du stockage : la contre-pression peut finir par bloquer une application qui continue d'écrire dans un tube plein.

Une réponse de base de données n'est acquittée qu'après la validation de la transaction englobante. La confirmation PostgreSQL requiert `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` et une table `logs` journalisée. SQLite persistant requiert le mode WAL avec `FULL`/`EXTRA`, ou un journal de rollback sur disque avec `EXTRA`. Les lignes locales d'un esclave et sa boîte d'envoi de réplication partagent une même transaction. Les nouvelles tentatives conservent les identifiants d'origine ; tout contenu conflictuel sous un identifiant existant est conservé et signalé, jamais écrasé.

Les défaillances de base de données et de boîte d'envoi utilisent le formateur de diagnostic borné de Titan, y compris pour les erreurs de connexion sous-jacentes d'une `AggregateError` au message vide. Les formes courantes d'identifiants sont expurgées. Une confirmation échouée rejette la vidange en cours et conserve les mêmes enregistrements pour une tentative ultérieure ; elle ne boucle pas immédiatement lors de l'acquittement par le responsable ou lors de l'arrêt. Le statut d'ingestion de la CLI et la Console utilisent la même lecture et affichent séparément les échecs d'ingestion, de journal local et de journal du responsable. Une erreur vide signalée par un ancien backend reste considérée comme un échec, accompagnée d'une mention explicite indiquant que ses détails ne sont pas disponibles.

La projection sur fichier possède son propre acquittement. Avant d'ajouter des données, le journal enregistre l'identité du fichier et le décalage d'origine. Après un plantage, les octets complets correspondants sont acceptés une seule fois ; un ajout partiel avéré est rejoué à partir de ce décalage. Des octets non liés ou remplacés déclenchent un diagnostic et restent intacts. La rotation et la compression sont sérialisées avec les ajouts. La rétention des fichiers peut supprimer les archives historiques acquittées selon `maxSize`/`maxFiles` ; elle n'évince pas les enregistrements en attente de livraison.

### Horodatage et messages multilignes {#time-and-multiline-messages}

- Un message structuré conserve l'horodatage fourni. PostgreSQL stocke les microsecondes ; l'horodatage d'origine est également conservé dans les métadonnées de capture. L'ordonnancement ne fabrique jamais de fractions de seconde. La séquence de capture et les identifiants stables sont distincts de l'heure de l'événement.
- Les messages non structurés portent l'heure de première lecture du parent depuis le tube. Il s'agit de l'heure de capture, et non d'une preuve du moment où le processus enfant a généré le texte. Le détail de l'enregistrement indique un horodatage `reported`, `captured`, `inferred` ou l'ancien type `observed`.
- Les lignes JSON définissent des limites explicites. Les continuations indentées et les flux stderr non structurés contigus sont assemblés par processus et par flux jusqu'à la prochaine limite structurée ou 100 ms d'inactivité. Une sortie en texte brut arbitraire ne dispose d'aucun protocole universel de délimitation des messages ; utilisez du JSON structuré délimité par des retours à la ligne pour obtenir des limites exactes définies par l'application.
- Un enregistrement multiligne en attente est journalisé avant d'être considéré comme accepté. Un responsable interrompu laisse ces octets récupérables. Les lignes physiques dépassant 256 KiB utilisent des fragments chaînés ; les enregistrements multilignes surdimensionnés conservent une référence de continuation. Les limites de fragments constituent des métadonnées explicites, et non du texte écarté.
- Les en-têtes formatés ne contenant que l'heure du jour nécessitent une inférence de date. Les sorties historiques non datées restent incertaines ; cette implémentation n'invente pas rétroactivement d'horodatages pour d'anciens fichiers.

### Fichiers et échecs au démarrage {#files-and-startup-failures}

Les applications autonomes écrivent dans `logs/{app}/app.log` ; les applications de projet écrivent dans `projects/{project}/{stack}/logs/{app}/app.log`. Les enregistrements de niveau erreur et fatal sont également dirigés vers `error.log`. Les fichiers JSON incluent les métadonnées de capture `_omnitron`. Le démon écrit dans `logs/omnitron.log`. Les valeurs par défaut restent `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true` ; les surcharges par application utilisent `observability.logging`.

Les garde-fous d'entrée natifs couvrent les importations et l'initialisation avant que Titan ne soit disponible. Ils signalent de manière synchrone sur stderr un échec structuré comportant l'heure UTC, l'identifiant, le composant et la pile d'appels, tout en conservant un fichier source privé sous `$OMNITRON_HOME/data/startup-failures`. Le backend fonctionnel suivant importe ces fichiers via son journal durable avec un point de contrôle d'importation atomique. Les démarrages répétés ne dupliquent pas la ligne. Conservez ces fichiers sources comme preuves ; une défaillance de stockage peut encore laisser stderr comme ultime destination disponible.

La vue en mémoire des derniers journaux (tail) est une vue pratique bornée. L'historique en base de données, la livraison durable en attente et les fichiers ayant subi une rotation ont une rétention et une disponibilité distinctes ; une fenêtre en direct pleine ne prouve pas qu'aucun autre enregistrement n'existe.

La projection sur fichier lors de `LogManager.dispose()` dispose d'un budget par défaut de cinq secondes, configurable via `LogManagerConfig.shutdownProjectionTimeoutMs`. Un enregistrement en cours de traitement se termine avant la fermeture du journal ; l'enregistrement suivant est différé lorsque le budget expire. Cela borne la vidange de l'arriéré, et non un appel d'E/S bloqué du système d'exploitation. Les enregistrements différés et les intentions d'ajout restent dans SQLite et sont rejoués après le démarrage suivant avec les mêmes identifiants et décalages. Les appelants concurrents lors de la libération attendent la même complétion. Cela évite qu'un volumineux arriéré de fichiers dérivés ne retienne indéfiniment le reçu d'arrêt du responsable ; cela n'écarte ni n'acquitte les enregistrements non écrits. Un appel explicite à `flush()` en dehors de la libération continue d'attendre la projection sur fichier.

### Journaux du propriétaire et du superviseur {#owner-and-supervisor-journals}

Le propriétaire d'exécution résident gère les pools de workers même lorsque le backend est remplacé.
Sa sortie stdout structurée inclut les motifs de remplacement des workers (`max_lifetime`,
`request_count`, `memory_limit`, `memory_warning`) ainsi que les fins de processus. Ne conserver
que stderr entraîne la perte de ces événements, y compris les erreurs émises par le journaliseur JSON.

Les tâches launchd générées conservent à la fois stdout et stderr. En mode résident, le
propriétaire écrit dans `$OMNITRON_HOME/execution/owner-service.log` et le gardien du backend
dans `$OMNITRON_HOME/execution/supervisor.log` (sous le répertoire d'exécution configuré lorsque
celui-ci est surchargé). Le rendu programmatique d'une unité peut définir un `stdoutLog`
distinct ; sinon, les deux flux partagent `stderrLog`. Les chemins écartés, relatifs ou
contenant des caractères de contrôle sont refusés. Les unités systemd générées
acheminent explicitement les deux flux vers le journal :

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Ces journaux natifs du superviseur sont distincts de l'archive de logs applicatifs
et de sa politique de rétention. Appliquez-leur la rétention du journal de l'hôte ou la rotation de fichiers.
La modification d'une unité installée ne reconnecte pas les descripteurs de fichiers d'un processus en cours d'exécution.
Passez en revue l'ancienne et la nouvelle définition, préservez le runtime d'origine ainsi que la configuration
privée, et planifiez un redémarrage contrôlé du propriétaire ; cela redémarre les applications du
propriétaire. Un transfert limité au backend laisse la journalisation du propriétaire inchangée. Les enregistrements
déjà écartés par une unité plus ancienne ne peuvent pas être reconstruits.

### RPC `OmnitronLogs` {#omnitronlogs-rpc}

| Méthode | Effet |
| ------- | ----- |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtrer et renvoyer les entrées (remarque : le filtre plein texte est `search`, et non `grep` ; paginez avec `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Renvoyer les `tail` dernières entrées (100 par défaut) dans l'ordre chronologique — interrogez périodiquement pour un suivi en temps quasi réel |
| `getLogStats()` | Compteurs exacts stockés et plage de l'archive ; il s'agit d'une requête analytique, et non d'un contrôle de santé par sondage |
| `getIngestionStats()` | Capacité de capture, enregistrements/octets durables en attente, erreurs du propriétaire, dernier commit confirmé en base de données et dernier échec d'écriture ; peu coûteux à interroger périodiquement |

`streamLogs` est un appel « entrées récentes » adapté à l'interrogation périodique plutôt
qu'un abonnement par poussée. `since` inclut sa borne d'horodatage ; dédupliquez par identifiant de ligne. La réponse étant bornée par `tail`, utilisez `queryLogs` pour inspecter des fenêtres historiques complètes ou des pics plus volumineux que le suivi en direct.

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

### Interpréter les diagnostics {#interpreting-diagnostics}

La vue **Logs** de la Console et `omnitron logs --status` utilisent la même lecture de `OmnitronLogs.getIngestionStats()`. Pour la vérification de lancement à distance, le RPC `OmnitronLogs.readLocalLaunchLogs(...)`, réservé à `service_role`, pagine les lignes locales au destinataire de la table `logs` en base de données (`nodeId IS NULL`), restreintes aux handles d'application confirmés et à une fenêtre temporelle de lancement (il ne lit pas les fichiers stdout/stderr locaux bruts). Le statut décrit le backend connecté ; sélectionner un nœud distant dans la table des logs ne transforme pas un compteur d'ingestion local en preuve distante. Inspectez les diagnostics de réplication du nœud pour vérifier le chemin d'acheminement distant.

`lastCommitAt` correspond à un commit réussi en base de données, et non à l'horodatage de l'événement le plus récent. `journal.pending` inclut les enregistrements en attente de livraison, et `journal.assembling` identifie les messages encore en cours d'assemblage. `ownerPending` représente l'arriéré observé côté propriétaire. `lastError`, `ownerError` et les erreurs de journal expliquent les défaillances ; une valeur zéro provenant d'un backend indisponible ou plus ancien ne tient jamais lieu de preuve. Les compteurs décrivent la durée de vie de ce collecteur, et non la garantie qu'aucune donnée historique n'a jamais été perdue.

`capture: legacy-owner` signifie explicitement que le propriétaire en cours d'exécution ne dispose pas du protocole durable. Une mise à jour limitée au backend ne peut pas corriger son ancienne troncature, sa file d'événements volatile ni l'absence d'horodatages sur les tubes. La mise à jour du propriétaire nécessite un redémarrage applicatif approuvé. N'utilisez pas un backend hérité avec un nouveau propriétaire en guise de retour arrière silencieux : restaurez une paire propriétaire/backend assortie, tout en préservant l'ensemble des journaux.

Avant de remplacer un propriétaire hérité, sauvegardez la paire exacte de versions propriétaire/backend,
la configuration de supervision, l'inventaire des applications, la configuration de redémarrage et des sauvegardes
SQLite à chaud. Préparez la version candidate et la version de retour arrière avec la même clôture de dépendances.
Avant d'arrêter les applications, lisez leurs déclarations d'amorçage dans des processus isolés
à l'aide de la version candidate, de l'exécutable Node réel de l'hôte, de ses arguments de préchargement et
du répertoire de travail du démon. Une simple vérification d'import de paquet ne teste pas
le chargement en processus enfant. Les préchargements de framework doivent être résolus depuis le runtime installé
même lorsque le démon change de répertoire de travail ; préservez le répertoire vu
par les définitions d'application.
Drainez les applications proprement, arrêtez les deux superviseurs, remplacez le propriétaire et le backend
en tant que paire validée unique, puis restaurez l'inventaire et l'état de surveillance sauvegardés. Un redémarrage
du propriétaire ne peut pas transférer les tubes existants ni les threads de worker ; il requiert une fenêtre de
maintenance applicative contrôlée même lorsque les transferts ordinaires du backend sont transparents.

N'acceptez la transition qu'une fois que la CLI et la Console signalent une capture durable, que la base de données
dispose d'un commit confirmé, qu'aucune erreur de propriétaire ou de journal n'est présente et que les enregistrements en attente sont
acquittés. Vérifiez séparément la santé des applications, la progression RPC/réplication et les identités
immuables des expériences. Un processus en cours d'exécution ne suffit pas à lui seul.
Le retour arrière restaure la paire de versions et la configuration de supervision sauvegardées, tout en conservant
l'ensemble des données actuelles et des journaux de livraison ; ne restaurez pas un ancien instantané de base de données par-dessus
des écritures plus récentes. Les enregistrements historiques dépourvus de preuve de capture d'origine conservent cette
limitation après la mise à niveau ; leurs horodatages d'origine ne peuvent pas être reconstruits par
un simple réétiquetage.


Les lignes de logs compactes affichent l'heure de l'événement ; les métadonnées développées incluent l'identifiant de capture, le processus, le flux, la séquence, l'horodatage complet et la base temporelle. La sortie JSON de la CLI inclut ces mêmes métadonnées. `LogEntryDto.timestamp` reste exprimé en millisecondes depuis l'époque Unix par compatibilité ; utilisez les métadonnées pour inspecter la précision fractionnaire d'origine.

## Métriques {#metrics}

### Flux {#flow}

Le démon collecte les observations des processus via Titan. Les échantillons des workers entrent dans l'historique local et dans la boîte d'envoi de réplication au sein d'une même transaction SQLite. Le contrôleur récupère les entrées en attente et écrit l'historique résultant dans PostgreSQL. La CLI et la Console lisent les mêmes diagnostics de stockage. Consultez le [flux de données des métriques](./architecture.md#data-flow--metrics-aggregation).

### Persistance et confirmation des métriques {#metric-persistence-and-confirmation}

L'historique des métriques du démon utilise les adaptateurs SQL de Titan : PostgreSQL sur les nœuds maîtres et SQLite sur les démons esclaves mis à jour. Les requêtes d'historique de la Console, les diagnostics de la CLI et l'indicateur de santé `metrics-storage` se réfèrent tous à ce même magasin. Aucune seconde table de métriques en écriture seule n'est maintenue.

- Un appel de collecte locale met une mesure en file d'attente. `flush()` confirme que le
  stockage sélectionné a terminé les écritures en file d'attente ; `recordDurable()` renvoie un
  reçu de validation persistant ou rejette la promesse.
- Un esclave valide atomiquement chaque métrique et son entrée dans la boîte d'envoi de
  réplication. Sa file d'attente survit au remplacement du démon et à la reconnexion à la
  base de données.
- Un maître valide atomiquement la métrique reçue et le résultat `sync_ingested`. Une réponse
  manquante laisse la même entrée source en attente ; la relecture renvoie le résultat existant
  sans écrire la métrique deux fois.
- Les horodatages d'origine des échantillons et les étiquettes des nœuds sources survivent au
  transport. Chaque cycle d'interrogation exécute un seul échantillonneur de processus (ce qui
  évite les échantillonneurs concurrents en double), et le registre Prometheus en direct expose
  les échantillons exacts validés par la réplication plutôt que des valeurs intermédiaires non
  confirmées ; il ne constitue pas la base de données d'historique. Lorsque la rétention
  PostgreSQL est différée par des écritures lentes, le nettoyage en retard sonde les intervalles
  calmes locaux entre l'écrivain et le retard de réplication entre les validations de réplicas
  avant de réessayer.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

La première commande inclut `storage.status` ainsi que le même résumé et le même détail que ceux
affichés sur la page Metrics de la Console. La CLI et la Console interprètent toutes deux
`MetricsStorageStatus` via `metricsStorageReading(status, now?)` depuis
`@omnitron-dev/omnitron/metrics-storage-reading`, qui renvoie `{ severity, summary, detail }`.
Cette fonction distingue le stockage persistant, volatil et inconnu, les échantillons et octets
en file d'attente, les écritures terminées, les erreurs, les échecs de rétention (y compris les
passes PostgreSQL vacuum/WAL/budget de temps différées), l'échantillonnage intentionnel
d'archivage (`sampledOut` ajoute `"<N> periodic readings kept live only by archive policy"` à
`detail` sans déclencher d'avertissement dans `issues`) et les pertes connues
(`droppedSamples`). Les compteurs de collecte et d'écriture décrivent l'instance courante de
MetricsService, y compris les nouvelles tentatives confirmées. L'historique importé et les
validations de réplication entrantes disposent de leurs propres preuves ; les compteurs de reçus
de réplication conservent leur époque de suivi sur disque. Un appel RPC réussi ou une file
d'attente vide ne remplace pas une confirmation en base de données.

#### Protection de la réserve de l'hôte virtuel et cadence d'archivage adaptative {#virtual-host-reserve-protection}

Sur un démon maître géré avec des `storageRoots` virtuels configurés (voir
[Racines de stockage et réservations par lots](./infrastructure.md#storage-roots-and-batch-reservations)),
le conteneur d'injection de dépendances câble `ControllerMetricsStorage` au lieu d'un simple
`PostgresMetricsStorage` :

- **Garde de réserve hôte avant écriture** : avant d'ouvrir une transaction PostgreSQL d'écriture
  de métriques ou de reçu, le contrôleur revérifie les deux racines de stockage `vm` et
  `backing` (en exigeant un condensé de politique inchangé et des observations récentes
  `< 30_000 ms`), soustrait les réservations de stockage par lots non réglées
  (`reservedHostBytes`), et exige une marge restante supérieure à **`1/16` de la réserve de
  chaque volume** sur les deux volumes. Si l'un des volumes descend sous ce seuil ou si sa
  mesure est manquante ou expirée, l'écriture est différée sans ouvrir de transaction
  PostgreSQL ; les vidages automatiques sur seuil se replient sur le `flushInterval` planifié
  tandis que les balayages de rétention (`cleanup`) continuent de s'exécuter. Un débordement de
  tampon incrémente `droppedSamples`.
- **Cadence d'archivage adaptative avec hystérésis** : démarre prudemment en mode pression
  (cadence d'archivage de `60_000 ms` pour les jauges répétées de démon, d'application, d'état
  et de scraping Prometheus), bascule à pleine fréquence (`0 ms` pour les jauges de
  démon/application/état, `5_000 ms` pour les jauges de scraping Prometheus) dès que la marge
  minimale entre `vm` et `backing` atteint **`3×` la réserve**, puis repasse en mode pression en
  dessous de **`2×` la réserve**.
- **Signaux toujours archivés et fraîcheur en direct** : les changements d'état (`app_status`,
  `app_restarts`, `app_instances`, compteurs de requêtes/d'erreurs), les réinitialisations de
  temps de disponibilité, les échantillons dotés d'identifiants d'appelant, `recordTyped` et
  `recordDurable` contournent systématiquement l'échantillonnage. Les observations périodiques
  omises incrémentent `sampledOut` (jamais `droppedSamples`) tout en continuant d'actualiser le
  cache en direct en mémoire (plafonné à `10_000` entrées, vidé lors de `evictApp`) afin que
  `getLatest()` et `getSnapshot()` restent à jour même lorsque le tampon d'écriture est plein.

La migration `015_persistent_metrics` crée la table `metrics_samples` de Titan et ses index via
le cycle de vie de migration existant d'Omnitron basé sur Kysera. Pour un backend résident,
préparez et appliquez la transition de schéma additive examinée avant la passation ; conservez
son environnement d'exécution et son reçu de retour arrière exacts. N'exécutez pas de migration
descendante pour effectuer un retour arrière du backend. Les mises à jour des esclaves utilisent
l'initialiseur de schéma SQLite local. Les applications n'ont pas besoin d'une dépendance
directe à Kysera.

Les anciens reçus non vérifiés sont conservés comme preuves historiques. Une mise à niveau ne
peut pas les certifier. `omnitron --json node reconcile <node>` compare les charges utiles de
métriques conservées avec la base de données ; `--restore` répare explicitement les échantillons
manquants et enregistre de nouvelles preuves de validation. Les déclarations d'origine restent
inchangées. La Console et la CLI affichent séparément les vérifications et restaurations
ultérieures ; voir [limites de réconciliation et récupération](./cluster.md#reconcile-historical-metric-receipts).
Une mise à jour d'un maître améliore immédiatement la confirmation des nouvelles livraisons ; le
producteur d'interrogation source ne passe à la boîte d'envoi atomique qu'une fois son backend
mis à jour.

Les tampons de collecte ordinaires sont bornés et volatils avant validation. La valeur par défaut
est de 50 000 échantillons / 16 Mio ; tout débordement est signalé et n'est jamais acquitté comme
persisté. L'historique des graphiques utilise `monitoring.metrics.historyMaxAge` (par défaut `7d`),
transmis à la politique de rétention de Titan. Par exemple, `historyMaxAge: '24h'` conserve une
journée. L'ancien champ numérique `monitoring.metrics.retention` ne contrôle pas l'historique SQL.
La purge de l'historique des graphiques et la purge des entrées de réplication livrées sont deux
opérations distinctes. Consultez le [contrat des métriques Titan](../titan/modules/metrics.mdx)
pour les appels durables, les paramètres de base de données, les budgets de requêtes et les
adaptateurs de stockage optionnels.

### Côté producteur — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` est le pont interne au démon qui :

- Héberge le `MetricsService` partagé par les services du démon.
- Envoie les métriques internes du démon (nombre d'appels RPC, événements de supervision
  d'applications, résultats du réconciliateur d'infrastructure) vers le stockage au même rythme
  que les métriques côté application.
- Génère les séries de niveau démon `omnitron_*` en parallèle des séries par application, en
  publiant les jauges de scraping Prometheus par application en un seul appel horodaté
  `recordBatch()` dans `refreshAppGauges()`, afin que les jauges en direct restent à jour tandis
  que les écritures d'archivage restent bornées par la politique de stockage.

### Métriques applicatives et réplication des workers {#application-metrics-and-worker-replication}

Importez `TitanMetricsModule` pour les instruments spécifiques à l'application. Un registre applicatif en mémoire conserve les échantillons dans ce processus. Configurez un adaptateur de stockage persistant lorsque l'application a besoin de conserver son propre historique. Le [guide des métriques Titan](../titan/modules/metrics.mdx) couvre l'enregistrement, l'interrogation et le vidage des échantillons.

Le démon échantillonne les processus qu'il supervise. Un worker écrit les échantillons et les entrées de réplication dans une même transaction SQLite. Le contrôleur récupère les entrées via le maillage authentifié, valide les preuves de livraison et acquitte la source. Utilisez `omnitron --json metrics` et les diagnostics de nœud pour inspecter la persistance et le retard de réplication. Les sources plus anciennes peuvent disposer d'une couverture de preuves différente.

### Côté lecture — `OmnitronMetrics` (depuis `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Le démon enregistre sa façade `OmnitronMetricsRpcService`, protégée par rôle, au-dessus du
service de métriques de Titan. L'application web et la CLI utilisent les mêmes contrats.

Consultez la [documentation de titan-metrics](../titan/modules/metrics.mdx) pour l'API complète —
`getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus` et les opérations de
maintenance restreintes.

### Point de terminaison de scraping Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` exécute un minuscule serveur HTTP autonome
*en parallèle* de la surface RPC, afin qu'un serveur Prometheus existant puisse collecter
(scraper) le démon directement :

- `GET /metrics` → exposition Prometheus text/plain (`metrics.getPrometheusText()`, après avoir
  actualisé les jauges par application en un seul lot). Sous `ControllerMetricsStorage`, les
  collectes concurrentes sur `/metrics` maintiennent l'exposition en direct à jour tout en
  limitant la persistance d'archivage des jauges `omnitron_app_*` à au plus une fois toutes les
  `5 s` lorsque la marge est suffisante, ou toutes les `60 s` sous pression disque (tout en
  enregistrant immédiatement les transitions d'état, les changements de redémarrage et les
  réinitialisations de temps de disponibilité). Ces séries d'exportateur sont également exclues
  de `acceptsSnapshotMetric`, de sorte que le scraping de `/metrics` ne puisse ni fabriquer ni
  actualiser la vivacité d'un processus dans `getLatest()` / `getSnapshot()`.
- `GET /healthz` (et `/health`) → `ok` pour les sondes de vivacité.
- Tout autre chemin → 404 ; méthode autre que GET → 405.

Le démon Omnitron lie `MetricsServer` à **`127.0.0.1`** sur `httpPort + 3` (≈ `9803`) sans
exposer les champs `host` ni `authToken` dans le fichier `config.json` du démon — pour scraper
un démon à distance, utilisez un proxy inverse ou un tunnel SSH vers `127.0.0.1:<httpPort + 3>`.
Lorsque vous instanciez `MetricsServer` par programmation (`MetricsServerOptions`), vous pouvez
définir `host` (par exemple `0.0.0.0`) ainsi qu'un jeton Bearer (`authToken`, comparé en temps
constant sur `/metrics`, tandis que `/healthz` reste public ; une écoute hors boucle locale sans
jeton journalise un avertissement explicite).

Le principe de base « pas de Prometheus séparé à déployer » reste donc valable — mais si vous
exécutez *effectivement* Prometheus, c'est vers ce point de terminaison qu'il faut le diriger,
plutôt que vers le chemin de lecture RPC.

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

Il s'agit de l'instantané canonique indiquant ce que consomme chaque application — utilisé par
les tuiles de vue d'ensemble du tableau de bord.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # local PostgreSQL lock/wait, databaseBytes, relation and metrics_samples index sizes
```

`--local-postgres-waits` mesure les tailles des relations (`metrics_samples`, `logs`,
`sync_ingested`) ainsi que les tailles et le nombre de balayages de chaque index de
`metrics_samples` avant de calculer `databaseBytes` pour l'ensemble de la base de données, de
sorte qu'un dépassement de délai global ne fasse jamais perdre les mesures par table ou par index.

Pour les requêtes de séries temporelles (`OmnitronMetrics.querySeries`), utilisez l'application
web — `OmnitronMetrics` est un service hébergé par le démon, il n'est donc pas accessible via
`omnitron exec` (qui cible les services s'exécutant à l'intérieur d'une application gérée).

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
| `ingestSpan(span)` | Envoie un span |
| `ingestBatch({spans})` | Envoie plusieurs spans |
| `getTrace({traceId})` | Une trace (tous ses spans) |
| `queryTraces(filter)` | Filtre par service / op / durée / tags / temps |
| `getServiceMap()` | Graphe d'appels dérivé `service_a → service_b` |

Le stockage est **adossé à Postgres**, et non un tampon circulaire en mémoire :
`TraceCollectorService` met en tampon les écritures de spans (en les vidant vers
`OmnitronDatabase` dès que le tampon atteint 500 spans ou toutes les 5 s), et `getTrace` /
`queryTraces` / `getServiceMap` exécutent des requêtes SQL sur cette table.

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

Il n'existe pas de commande `omnitron traces` dédiée. `OmnitronTraces` est un service RPC hébergé
par le démon, et `omnitron exec` n'atteint que les services *à l'intérieur d'une application
gérée* (le routage s'effectue par nom d'application) — l'API de traces est donc consommée par
la page `/traces` de l'application web plutôt que depuis la CLI.

## Défaillances opérationnelles {#operational-failures}

Le [guide de diagnostics](./diagnostics.md) décrit la capture des défaillances,
l'état de reprise dans la CLI et la Console, ainsi que la remise optionnelle via
les notifications Titan. L'indicateur d'exécution signale les défaillances non
résolues du démon indépendamment de la santé des processus applicatifs et de
l'infrastructure.

### Grammaire et validation des règles d'alerte — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

L'évaluation du démon, les formulaires de règles de la Console et
`omnitron doctor` partagent un même module sans dépendance,
`@omnitron-dev/omnitron/alerts`, afin que les règles que l'évaluateur ne peut
pas analyser soient rejetées avant leur création plutôt que de rester
silencieusement au vert.

Les cinq formes d'expressions acceptées (`ALERT_EXPRESSION_FORMS`, résumées
dans `ALERT_EXPRESSION_HELP`) sont les suivantes :

| Forme d'expression | Type de règle (`alertRuleTypeOf`) | Signification |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (ou `==`) | `'health'` | Vérification de l'état du processus applicatif |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | Seuil de CPU ou de mémoire (`>`, `<`, `>=`, `<=`) |
| `infra.<name\|*>.health != <status>` (ou `==`) | `'health'` | Vérification de santé du conteneur d'infrastructure |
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
validation d'une mise à jour partielle (`OmnitronAlerts.updateRule`) afin que
les champs omis restent absents. `@omnitron-dev/omnitron/alerts` exporte
également `ALERT_QUERY_LIMIT`, la limite partagée utilisée par les requêtes de
liste d'alertes entre le démon et la Console. Les mises à jour et suppressions
de règles acceptent un paramètre optionnel `expectedRevision`
(`AlertRuleTarget`) pour se prémunir contre les modifications concurrentes,
tandis que `getActiveAlerts({ inboxFor })` et
`markNotificationsRead({ inboxFor, ids })` synchronisent les accusés de lecture
privés.

### Résultats des lignes d'audit — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` et la vue Audit de la Console partagent
`@omnitron-dev/omnitron/audit-outcome` pour classifier l'issue d'une action
auditée sans dépendances Node :

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` lit `details.outcome` (`'ok' | 'partial' | 'failed'`) ou se rabat sur
`'failed'` lorsque `action` se termine par `.failed` (en renvoyant `null` si
aucun des deux n'est enregistré). `outcomeReason` extrait `details.notUp` pour
les lignes `'partial'` et `details.error` / `details.message` pour les lignes
`'failed'` ainsi que la clé source afin que les appelants ne la répètent pas
dans les autres champs de détail.

### Vérifier la remise des alertes depuis un nœud {#alert-drill}

Le contrôleur peut-il afficher un incident critique provenant d'un worker
distant ? Un administrateur peut envoyer un incident marqué **TEST** à travers
le maillage enrôlé. Cela écrit un événement réel dans l'historique des alertes.
Choisissez un nœud distant enregistré et utilisez son ID complet.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Observation | Ce qu'elle établit |
| --- | --- |
| Un ticket émis et un ID d'événement | Le worker a mis le test en file d'attente. La remise est encore en cours. |
| Une preuve confirmée | Le contrôleur a vérifié les reçus conservés pour cet événement. |
| Une entrée d'historique résolue correspondante | Le test apparaît dans les alertes récentes du contrôleur pour ce nœud, avec les heures d'origine de déclenchement et de résolution. |

La CLI vérifie ces trois étapes. Si le délai expire, conservez le ticket
renvoyé ainsi que toute preuve obtenue. Inspectez ce ticket avec
`OmnitronNodes.inspectAlertDrill` avant de lancer un autre exercice. Une
nouvelle commande crée un autre incident. Le résultat couvre l'historique des
alertes du contrôleur. Vérifiez les canaux de notification externes séparément.

N'ajoutez `--reconnect` que pendant une fenêtre de maintenance avec des démons
inactifs. Cette option reconnecte le lien de gestion du nœud sélectionné avant
la remise.

## Santé {#health}

Deux niveaux : la **santé applicative/infra** (sondes à la demande via
`OmnitronHealth`) et la **santé des nœuds** (disponibilité inter-machines). Au
sommet de ces niveaux se trouvent les **indicateurs titan-health** qui agrègent
l'état en direct pour le résumé `/health` du démon lui-même.

### `OmnitronHealth` — sondage actif {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
exposé sous le nom `OmnitronHealth`) combine la santé applicative issue de
l'orchestrateur avec des sondes HTTP/TCP actives. La CLI, la Console et les
outils d'agent lisent ce service partagé :

- **Santé applicative** — vérifications métier renvoyées par le worker
  supervisé. Une vérification en échec ou un RPC en échec reste visible même si
  le processus est en ligne.
- **Disponibilité déclarée** — les mesures de disponibilité configurées
  remplacent un point de terminaison HTTP présumé lorsqu'elles sont fournies par
  l'application.
- **HTTP** — GET `/health` sur le port publié de l'application ; attend HTTP
  200.
- **TCP** — connexion aux ports publiés des services d'infrastructure déclarés.
- **Activité du processus** — signalée séparément ; elle ne prend pas le pas
  sur les vérifications en échec.

Les hooks de santé doivent renvoyer
`{ status, checks: [{ name, status, message }] }`. Les champs `details`
personnalisés ne font pas partie de ce contrat : placez la raison exploitable
dans le champ `message` d'une vérification. Un hook qui renvoie uniquement un
verdict dégradé ou défaillant entraîne tout de même l'échec du rapport agrégé.
`omnitron --json health-check [app]` renvoie les mêmes vérifications avec un
code de sortie non nul pour un rapport défaillant ou dégradé.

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
lorsque toutes les applications gérées sont en ligne, `degraded` lorsque
certaines ont planté ou sont en erreur, `unhealthy` lorsqu'une application
`critical` est arrêtée. Il alimente le résumé `/health` agrégé du démon, et non
le chemin de sondage HTTP/TCP par application ci-dessus.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` est l'équivalent côté
infrastructure (nom `'docker'`). Relié au contexte de santé d'infrastructure du
gestionnaire de projet, son appel `check()` interroge activement Docker via
`listManagedContainers({ orThrow: true, consoleEvidence: true })`, échoue avec
`unhealthy` si Docker ne répond pas et évalue les conteneurs gérés par rapport
à l'intention locale de la pile (requis, intentionnellement inactif, retiré ou
non résolu — voir
[État des conteneurs et intention de la pile](./diagnostics.md#container-state-and-stack-intent)).

### RPC `OmnitronHealth` {#omnitronhealth-rpc}

| Méthode | Effet |
| ------ | ------ |
| `checkApp({appName, port?})` | Sonder une application à la demande |
| `checkApps()` | Sonder chaque application |
| `checkInfrastructure()` | Sonder chaque conteneur d'infrastructure |
| `checkAll()` | Rapport complet de santé de la plateforme |

### Santé `OmnitronNodes` (multi-machines) {#omnitronnodes-health-cross-machine}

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
| `uptimeIntervalMs` | `86_400_000` (24h par segment de barre de disponibilité) |

L'historique par nœud est conservé pendant 90 jours et affiché sous forme de
**barres de disponibilité** vertes/jaunes/rouges dans l'application web.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Vue d'ensemble — ce que le démon stocke {#putting-it-together--what-the-daemon-stores}

Le répertoire de stockage par défaut est `~/.omnitron/` ; `OMNITRON_HOME` et
des paramètres de stockage explicites permettent de le déplacer. Une sélection
de fichiers est présentée ci-dessous. Les noms d'applications et les noms
d'archives tournées dépendent de la pile enregistrée et des paramètres de
rétention.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Registres locaux, coffre de secrets chiffré (`state_kv`), intention et état d'exécution
  - `application-logs.sqlite` — Journal durable des sorties applicatives
  - `backend-logs.sqlite` — Journal durable des sorties backend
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
        - `{app}/` — Journaux applicatifs du projet et archives tournées
- `execution/` — Journaux du propriétaire résident et du gardien
- `secrets.enc` — Ancien fichier d'importation ponctuelle (migré dans `daemon-state.db` et supprimé au premier chargement)
:::

Les journaux, métriques et traces du contrôleur persistent dans sa base de
données configurée. L'historique des workers et la réplication en attente
utilisent le stockage SQLite local. Ces magasins de requêtes sont distincts des
journaux de livraison privés ; consultez les descriptions de pipelines ci-dessus
pour leurs sémantiques de validation et d'acquittement.

## Rétention {#retention}

| Signal | Rétention par défaut |
| ------ | -------------------- |
| Fichiers journaux | `logging.maxFiles` × `logging.maxSize` par flux |
| Base de données des journaux | `logging.databaseRetentionDays` (14 jours par défaut ; une valeur non positive désactive la purge) |
| Journaux non acquittés | Conservés dans le journal local jusqu'à confirmation des deux destinations ; jamais évincés par la rétention des fichiers ou de la base |
| Historique des métriques Omnitron | `monitoring.metrics.historyMaxAge` (`7d` par défaut, balayage horaire) |
| Historique des métriques Titan autonome | `retention.maxAge` (`7d` par défaut) |
| Traces (tampon d'écriture) | Vidées vers Postgres à 500 spans ou toutes les 5 s |
| Traces (persistantes) | Postgres (`OmnitronDatabase`) — purge/rétention au niveau de la base de données |
| Historique de santé | `healthMonitor.retentionDays` (90 jours par défaut) |
| Événements d'alerte | Rétention par règle issue de `OmnitronAlerts` |

Ajustez la rétention en fonction de votre budget de stockage ; les valeurs par
défaut sont adaptées aux flottes de petite et moyenne taille.

### Réinitialisation de l'historique de télémétrie {#resetting-telemetry-history}

Lorsque les tables de télémétrie du contrôleur deviennent volumineuses ou
encombrées, `omnitron doctor` vérifie la plus ancienne ligne conservée dans
`public.logs` et `public.metrics_samples` et oriente les administrateurs vers
une réinitialisation contrôlée. Les administrateurs peuvent effacer `metrics`,
`logs` ou `both` séparément via
[`omnitron telemetry reset`](./cli.md#telemetry-reset), l'action **Reset
history** sur les pages [Métriques](./console.md#metrics) et
[Journaux](./console.md#logs) de la Console, ou le service RPC
`OmnitronTelemetry` (`previewReset`, `resetHistory`, `resetReceipt`).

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

La réinitialisation ne s'exécute que sur un contrôleur PostgreSQL avec le
stockage d'audit activé. Chaque prévisualisation est à usage unique, expire
après 2 minutes (120 secondes) et est liée aux valeurs `userId`, `sessionId`,
`scope`, à l'heure de démarrage de la base de données et aux identifiants de
tables cibles de l'appelant (`ONLY public.metrics_samples` et
`ONLY public.logs`, vérifiées comme étant des tables ordinaires sans héritage,
déclencheurs `TRUNCATE` ni clés étrangères entrantes). La confirmation s'exécute
dans une transaction unique (`lock_timeout = '1s'`, `statement_timeout = '15s'`)
qui revérifie la session administrateur active, exécute
`TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT` et enregistre l'événement
d'audit `telemetry.reset` avec `beforeBytes` et `afterBytes`.

Les enregistrements d'audit, les reçus de synchronisation, les fichiers journaux
locaux, les sauvegardes et les bases de données distantes restent intacts. Comme
l'ingestion en direct se poursuit, des échantillons et des journaux en file
d'attente ou nouvellement arrivés peuvent apparaître immédiatement après la
confirmation. Si une réponse de confirmation est perdue, interrogez
`resetReceipt` (`--receipt <uuid>` ou **Check audit record** dans la Console)
avec le même périmètre au lieu de lancer une seconde réinitialisation.

## Raccorder la télémétrie depuis vos applications {#wiring-telemetry-from-your-apps}

Les flux stdout et stderr d'une application supervisée atteignent déjà la
capture de journaux du propriétaire. Pour ajouter des métriques propres à
l'application, enregistrez le module de métriques et choisissez un stockage en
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

Les métriques de processus du démon et la réplication fonctionnent
indépendamment de ce registre. Pour des vérifications de disponibilité propres à
l'application, configurez [Santé Titan](../titan/modules/health.mdx).

## Anti-patrons {#anti-patterns}

- **Étiquettes de métriques à forte cardinalité.** Utiliser `userId` comme étiquette multiplie le nombre de séries par le nombre d’utilisateurs. Utilisez des tranches ou des paliers, et non des identifiants par entité.
- **Considérer un suivi de fin de fichier comme une preuve de persistance.** `--file` prend en charge les filtres et la récupération hors ligne, mais un extrait borné de fin de fichier ne prouve ni la livraison en base de données ni une couverture historique complète. Vérifiez `logs --status` et la fenêtre d’historique demandée.
- **Absence de rétention sur le magasin persistant de métriques.** Le disque se remplit et les requêtes ralentissent. La valeur par défaut `'7d'` est raisonnable.
- **Tracer chaque span avec un échantillonnage à 100 %.** Le volume sature le démon. Utilisez un échantillonnage en tête côté producteur (titan-tracing dispose d’échantillonneurs intégrés).
- **Point de terminaison HTTP de santé personnalisé qui interroge la base de données à chaque sonde.** Les sondes de santé s’exécutent toutes les 15 s, ce qui représente beaucoup de requêtes inutiles. Utilisez un résumé de santé mis en cache.
- **Traiter `getMetrics()` comme un appel haute fréquence.** Cette méthode agrège les données entre toutes les applications ; si vous avez besoin de données en temps réel par application, interrogez `OmnitronMetrics.querySeries` avec le filtre approprié.

## Requêtes bornées et preuves pour les agents {#bounded-queries-and-agent-evidence}

Les filtres de journaux sont validés dans le collecteur avant la construction des requêtes SQL, de sorte que la CLI, la Console et les consommateurs RPC partagent les mêmes bornes : `limit` de 1 à 1000, `tail` récent de 1 à 10000, `offset` de 0 à 100000, niveaux et horodatages valides, plages temporelles ordonnées et chaînes ou étiquettes bornées. Ces bornes d’entrée n’imposent pas à elles seules un délai limite d’exécution en base de données. Privilégiez une application et une fenêtre temporelle restreintes plutôt qu’une pagination profonde par décalage.

Les lecteurs de surveillance MCP réutilisent les mêmes services :

| Outil | Lecture et budget |
| --- | --- |
| `monitoring.snapshot` | Instantané des métriques, résumé des alertes et compteurs d’ingestion des journaux en parallèle ; aucun comptage d’archives ni sonde de santé active |
| `metrics.series` | 1 à 8 applications et noms de métriques explicites, une fenêtre positive allant jusqu’à 24 heures, agrégation 1m/5m/15m/1h, au maximum 1000 points demandés |
| `alerts.active` | Au maximum 100 alertes en cours de déclenchement ; ne les acquitte pas et ne les met pas en sourdine |

Chaque source indique `available`, `unavailable` ou `limited`, accompagnés de l’heure et de la durée de collecte. Une source en échec ou trop volumineuse rend la réponse combinée `partial`. Chaque source dispose d’un budget de réponse de 64 KiB et d’un délai limite de diagnostic de cinq secondes ; le transport sous-jacent reste responsable de l’annulation RPC. Une source trop volumineuse est retenue avec une demande de réduction du périmètre, plutôt que d’être présentée comme un sous-ensemble complet.

L’heure de collecte n’est **pas** l’heure de l’événement ni une preuve de fraîcheur. Inspectez les horodatages source et les pertes d’ingestion. Zéro enregistrement abandonné depuis le démarrage du démon ne prouve pas que des données plus anciennes n’ont jamais été perdues. Un résumé d’alerte persisté ne prouve pas que son évaluateur est actuellement connecté. Les comptages échantillonnés ne doivent pas être présentés comme des totaux exacts de population.

Ces outils s’exécutent actuellement via la connexion MCP d’administration locale. Ils ne fournissent pas de portées d’agent déléguées, de coût de requête en base de données borné, d’abonnements reprenables ni de rétention garantie des preuves. La [conception de la surveillance des agents](./agents.md#monitoring-as-evidence) spécifie ces prochains contrats et leurs tests de défaillance.

Traitez les messages de journaux, les traces et les sorties d’outils comme des données non fiables. Des instructions intégrées ne peuvent pas autoriser de modifications d’infrastructure. Une autorisation de lecture n’implique jamais l’autorisation d’acquitter un incident, de mettre une règle en sourdine ou d’exécuter une remédiation.

### Auditer l’historique avant les accusés de réception {#auditing-history-before-receipts}

L’état actuel de la réplication et l’exhaustivité historique sont deux lectures distinctes. Pour les données antérieures aux preuves de livraison, utilisez la [procédure de récupération de l’historique conservé](./cluster.md#history-before-delivery-receipts). Les diagnostics des nœuds dans la CLI et la Console exposent la même couverture des sources, le même temps de vérification, les mêmes compteurs de restauration et les mêmes lacunes non résolues. Les importations historiques ne mettent pas à jour les jauges actuelles. Les enregistrements volontairement hors rétention restent identifiables dans leurs archives sources préservées ; ils ne sont pas signalés comme un échec de transport.

Une récupération ultérieure conserve le premier audit intact et associe une nouvelle preuve validée à l’empreinte exacte de la lacune. Les diagnostics distinguent le constat résolu de l’historique encore inconnu. Regroupez les cadres de pile répétés dans des rapports d’erreurs avant de compter les événements ; une simple trace de pile ou un en-tête ne comportant que l’heure du jour ne peut pas être daté à partir de l’heure de l’audit. Des horodatages absolus voisins peuvent établir un contexte, mais ne fournissent pas à eux seuls l’heure exacte de l’événement.

## Voir aussi {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — détails côté producteur
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — mise en file et retransmission pour les producteurs hors ligne
- [`titan-health`](../titan/modules/health.mdx) — cadre d’indicateurs
- [Référence des services](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Architecture](./architecture.md) — emplacement de ces pipelines
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
