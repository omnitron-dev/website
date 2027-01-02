---
sidebar_position: 4
id: "fr/omnitron/daemon"
slug: "/fr/docs/omnitron/daemon"
title: "Démon"
description: "Le superviseur de longue durée — son cycle de vie, son état et sa surface RPC."
locale: "fr"
canonicalId: "omnitron/daemon"
canonicalSha256: "a21a76ec61fea635"
---

# Démon {#daemon}

Le backend dessert la CLI, Console et le maillage. Dans le mode couplé par défaut, il
possède également les processus applicatifs. L'exécution résidente optionnelle maintient ces processus
dans un propriétaire distinct afin que le backend puisse être remplacé sans les redémarrer.
Consultez [remplacement du backend](./backend-handoff.md) pour la fenêtre de maintenance initiale,
les environnements pris en charge, la validation des artefacts et la reprise.

Le cycle de vie ci-dessous décrit le mode couplé. En mode résident, le retrait du backend
préserve le propriétaire ; un arrêt explicite arrête toujours les applications.

Vérifié par rapport à `src/daemon/` :

:::filetree{title="daemon/"}
- `daemon.ts` — classe principale du démon
- `daemon.rpc-service.ts` — service exposé à Netron
- `daemon.module.ts` — câblage du module Titan
- `daemon-client.ts` — client RPC typé (utilisé par la CLI)
- `daemon-entry.ts` — point d'entrée autonome
- `daemon-scheduler.ts` — planificateur de tâches périodiques
- `pid-manager.ts` — verrou de fichier PID et vérification d'activité
- `daemon-state-store.service.ts` — stockage d'état SQLite transactionnel
- `state-store.ts` — instantanés d'application et intention d'exécution
- `execution-owner.ts` — propriétaire d'application indépendant
- `backend-supervisor.ts` — gardien du backend
- `backend-upgrade.ts` — transfert validé du backend
:::

## Cycle de vie {#lifecycle}

```mermaid
sequenceDiagram
  participant Init as omnitron up
  participant PM as PID manager
  participant SS as State store
  participant N as Netron bus
  participant SVC as RPC services
  participant Orch as Orchestrator
  participant Apps

  Init->>PM: acquire ~/.omnitron/daemon.pid
  alt lock held by live process
    PM-->>Init: error — already running
    Init->>Init: exit 1
  end
  Init->>SS: open durable state and project registry
  Init->>Init: register cleanup before signal handlers
  Init->>N: bind Unix socket + [TCP / HTTP]
  Init->>SVC: register all services
  Init->>Orch: read registered projects and enabled stacks
  loop per enabled stack
    Orch->>Apps: resume selected release or development configuration
  end
  Init-->>Init: ready
  Note over Init: serve indefinitely
  Note over Init: SIGTERM
  Init->>Init: cancel remaining startup steps, join in-flight work
  Init->>Orch: stopAll (coupled mode)
  Init->>SS: persist final state
  Init->>PM: release lock
  Init->>Init: exit 0
```

## Démarrage et diagnostics de nœud {#startup-and-node-diagnostics}

Un maître prépare sa base de données de plan de contrôle avant que Titan n'initialise avidement
les fournisseurs. La CLI au premier plan, la CLI détachée et la supervision native partagent ce chemin.
Une variable `OMNITRON_DATABASE_URL` configurée utilise la base de données fournie sans créer de
conteneur PostgreSQL local. `--no-infra` ignore le provisionnement Docker, mais initialise tout de même
le schéma du maître via l'exécuteur de migrations Kysera partagé. Un esclave
conserve son cycle de vie SQLite et ne se connecte pas à PostgreSQL.

Lors du transfert du backend, cette étape vérifie uniquement la compatibilité du schéma ; elle ne
provisionne ni ne migre. Les échecs de base de données ou de migration interrompent le démarrage avant de
revendiquer le propriétaire résident ou de publier les écouteurs, tout en préservant la cause concrète
dans le diagnostic de démarrage. Préparez les modifications de schéma avant de remplacer un backend.

`omnitron up` lance un démon détaché et libère à la fois les références du processus enfant
et celles de la boucle d'événements IPC. La CLI se termine après ses vérifications de disponibilité tandis que
le démon continue de s'exécuter. La sortie stderr du démarrage est ajoutée au journal de démarrage signalé
par la commande, y compris les échecs survenus avant que le RPC ne soit disponible.

L'API Nodes expose `getNodeDaemonStatus`, `getNodeDaemonHealth` et
`getNodeDaemonMetrics` pour chaque nœud enregistré. Les requêtes locales utilisent les mêmes
lecteurs de démon en direct que la CLI ; les requêtes distantes passent par le maillage authentifié.
`reachable: false` inclut la raison de l'échec sans aucune réponse. Il ne s'agit pas d'un
verdict de santé, et un échec distant ne se rabat jamais sur les données du nœud local.

### Arrêt pendant le démarrage {#shutdown-during-startup}

Le démon enregistre le nettoyage avant que Titan n'installe ses gestionnaires de signaux. Si
`SIGTERM` ou `SIGINT` arrive pendant le démarrage, il cesse d'entamer de nouvelles phases de démarrage
et de nouvelles piles activées. La première tâche d'arrêt de Titan attend l'opération de démarrage
en cours ainsi que tout lancement ou redémarrage en cours du moniteur de santé avant que le
nettoyage ne ferme leurs ressources. Le délai limite d'arrêt existant de Titan s'applique toujours :
une opération qui ne peut pas se terminer est signalée comme un échec d'arrêt, et non comme
un nettoyage réussi.

Un démarrage interrompu n'annonce ni `daemon.started` ni la disponibilité d'un backend de
remplacement. Le diagnostic de démarrage reste une erreur si une opération réelle a échoué
pendant que l'arrêt était en attente. Les applications d'un propriétaire résident
continuent de s'exécuter lorsque seul son backend se termine ; un appel explicite à `omnitron down`
demande toujours l'arrêt des applications. La surveillance de la boucle d'événements et le gestionnaire
de signal de rechargement sont libérés avec le backend.

## Gestionnaire de PID — `pid-manager.ts` {#pid-manager--pid-managerts}

Gère le fichier de verrouillage du démon `~/.omnitron/daemon.pid`. Responsabilités :

- **Acquisition** au démarrage : écrit `process.pid` dans le fichier via une
  ouverture exclusive. Si le fichier existe et que le PID qu'il contient est toujours
  actif, l'opération est annulée.
- **Vérification de signature.** Le fichier PID enregistre `${process.pid}\n${process.argv[1]}\n`
  (PID suivi du chemin du script de point d'entrée, `PidManager.currentSignature()`). Avant
  d'envoyer un signal à un processus en cours d'exécution (`SIGTERM`/`SIGKILL`), `PidManager` vérifie sa
  durée de vie réelle au niveau du système d'exploitation (`readProcessLifetime(pid)`) afin qu'un PID recyclé ne
  reçoive jamais de signal par erreur.
- **Nettoyage à la demande des verrous obsolètes.** `cleanupStale(socketPath)` vérifie à la demande l'activité
  et l'accessibilité du socket (par exemple lors de `omnitron up` et `awaitExit`)
  et récupère le verrou si son détenteur précédent a planté sans le libérer.
- **Libération** lors de `SIGTERM` / `SIGINT` / d'une sortie normale.

Lorsque `omnitron up` signale « daemon already running », c'est cette
vérification qui s'est déclenchée.

## Magasin d'état — `state-store.ts` {#state-store--state-storets}

Persiste l'intention du démon dans une ligne clé/valeur **adossée à SQLite**
(`DaemonStateStore`, clé `state_kv` `orchestrator:persisted-state`),
colocalisée avec les autres surfaces d'état du démon (verrou PID,
registre des projets, registre des nœuds, index des sauvegardes). Les transactions SQLite en mode WAL
éliminent le risque d'écriture partielle contre lequel l'ancienne
recette JSON `fsync` + renommage atomique prémunissait. Les écritures sont
sérialisées via une chaîne de promesses interne afin que des appels `save()` consécutifs
ne s'entrelacent jamais ; les appelants utilisent une API synchrone
et l'écriture effective est attendue en arrière-plan.

Chaque entrée d'application persistée enregistre `name`, `pid`, `status`,
`mode` (`classic` | `bootstrap`), `startedAt`, `restarts` et
`port` :

| Mode        | Quand                                                               | Organisation                                               |
| ----------- | ------------------------------------------------------------------- | ---------------------------------------------------------- |
| `classic`   | L'application a été lancée via le lanceur classique (fork unique)   | Un PID et un statut par application                        |
| `bootstrap` | L'application a été lancée via le superviseur PM (par processus)    | Un PID et un statut par processus, agrégés par l'application parente |

**Migration héritée.** Lors du premier démarrage du code adossé à SQLite,
si un ancien fichier `~/.omnitron/state.json` existe, il est lu une seule fois,
migré dans la ligne SQLite, puis supprimé. Après cela, le fichier JSON
ne réapparaît jamais.

L'état est persisté à chaque transition de statut (démarrage, arrêt,
plantage, redémarrage). Un plantage du démon lui-même laisse la ligne dans un
état cohérent — au démarrage suivant, le démon se réhydrate et
relance ce qui était en cours d'exécution.

### Permissions de fichiers et verrous SQLite {#file-permissions-and-sqlite-locks}

L'état, les certificats de reprise et le journal des logs utilisent des répertoires (`0700`)
et des fichiers (`0600`) réservés au propriétaire sur les systèmes POSIX. Les vérifications de permissions sur une
base de données SQLite ouverte inspectent les métadonnées sans ouvrir ni fermer un autre descripteur.
La fermeture de tout descripteur pour le même inode peut annuler les verrous SQLite du processus,
y compris lorsque le descripteur n'a été ouvert que pour restreindre les permissions
([recommandations sur le verrouillage SQLite](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)).

Si des permissions existantes doivent être réparées, Omnitron exécute l'opération sans suivi des liens et
avec vérification du propriétaire dans un processus Node distinct de courte durée, puis vérifie le
résultat. Les bases de données déjà privées ne nécessitent aucun sous-processus. Les liens symboliques et
les liens matériels supplémentaires sont rejetés. La protection équivalente sous Windows dépend des
ACL du système d'exploitation ; les modes POSIX n'établissent pas de contrôle d'accès sous Windows.

Utilisez l'API de sauvegarde en ligne de SQLite pour les bases de données actives. Ne copiez, ne remplacez ni ne
supprimez les fichiers WAL/SHM d'une base de données active. Un statut de reprise conservé en mémoire ne constitue pas une
preuve suffisante pour l'activation : les transitions de schéma exigent un certificat actuel,
lisible de manière durable, identifiant le backend et le propriétaire en cours d'exécution.
`pnpm --filter @omnitron-dev/omnitron test:private-storage` vérifie l'exclusion des rédacteurs
inter-processus, les lectures répétées, la visibilité des validations et les permissions de fichiers
par rapport au runtime compilé ; le build CI l'exécute avant d'accepter des modifications.
Les planificateurs de lots de confiance utilisant [`openStorageJournal`](./infrastructure.md#trusted-storage-jobs)
appliquent les mêmes invariants de lien unique `0700`/`0600` ainsi que le mode défensif de SQLite
(`enableDefensive`).

## Planificateur du démon — `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

Un petit ensemble de tâches périodiques enregistrées auprès de `titan-scheduler`
et liées au cycle de vie du démon. `registerDaemonJobs()` câble :

| Tâche                | Cadence                                                | Notes                                        |
| -------------------- | ------------------------------------------------------ | -------------------------------------------- |
| `metrics-collection` | `monitoring.metrics.interval` (5 s par défaut)         | Interroge l'état des applications et enregistre les données via `titan-metrics` (sur les maîtres gérés dotés de `storageRoots` virtuels, contrôlé par [`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection)) |
| `log-rotation`       | 60 s                                                   | `LogManager.checkRotation`                   |
| `session-cleanup`    | 5 min                                                  | Maître uniquement (nécessite le service d'authentification / PG) |
| `alert-evaluation`   | `monitoring.healthCheck.interval` (15 s par défaut)    | Maître et esclave (s'exécute immédiatement à l'admission, puis selon `healthCheckInterval`) |
| `fleet-heartbeat`    | `monitoring.healthCheck.interval` (15 s par défaut)    | Maître uniquement (nécessite PG)             |

Les tâches réservées au maître sont ignorées dans une configuration autonome à nœud unique
où les services d'authentification / d'alerte / de flotte ne sont pas câblés.

## Configuration du daemon {#daemon-configuration}

La configuration propre au daemon (et non celle du projet ou de l'écosystème) réside dans
l'objet `DEFAULT_DAEMON_CONFIG` — la plupart des opérateurs n'y touchent
jamais. Valeurs :

| Champ                                | Valeur par défaut                                         |
| ------------------------------------ | --------------------------------------------------------- |
| `socketPath`                         | `~/.omnitron/daemon.sock`                                 |
| `port` (TCP)                         | `9700`                                                    |
| `host` (TCP)                         | `127.0.0.1`                                               |
| `httpPort`                           | `9800`                                                    |
| `pidFile`                            | `~/.omnitron/daemon.pid`                                  |
| `stateFile`                          | `~/.omnitron/state.json`                                  |
| `logDir`                             | `~/.omnitron/logs`                                        |
| `role`                               | `master`                                                  |
| `cluster.enabled`                    | `false`                                                   |
| `cluster.discovery`                  | `postgres`                                                |
| `cluster.clusterId`                  | `'default'`                                               |
| `cluster.leaseTtlMs`                 | `15 000 ms`                                               |
| `cluster.heartbeatInterval`          | `2 000 ms`                                                |
| `secrets.provider`                   | `file` (coffre actif dans SQLite `daemon-state.db`)       |
| `secrets.path`                       | `~/.omnitron/secrets.enc` (ancien chemin d'importation)   |
| `healthMonitor.intervalMs`           | `60 000` (1/min)                                          |
| `healthMonitor.concurrency`          | `20`                                                      |
| `healthMonitor.offlineTimeoutMs`     | `90 000`                                                  |
| `healthMonitor.startupTimeoutMs`     | `120 000`                                                 |
| `healthMonitor.pingEnabled`          | `true` (`pingTimeout` `5 000`, `sshTimeout` `10 000`, `omnitronCheckTimeout` `15 000`) |
| `healthMonitor.retentionDays`        | `90` (historique de disponibilité)                        |
| `healthMonitor.uptimeIntervalMs`     | `86 400 000` (24 h par segment de barre)                  |

Surchargez ces valeurs via les options CLI de `omnitron up` ou via le fichier
de configuration du daemon (usage avancé — ne fait pas partie de la configuration
d'écosystème du projet).

### Limites de requêtes de la Console {#console-request-limits}

Le daemon partage un seul limiteur Netron entre HTTP et WebSocket. Configurez `requestRateLimit` dans les paramètres du daemon. Ses valeurs par défaut sont de 3 000 requêtes par client et 6 000 au total par fenêtre de 60 secondes. Changer de transport ou ouvrir un autre onglet consomme le même quota. L'ancien paramètre `httpRateLimit` couvre les deux écouteurs. Si les deux paramètres existent, `requestRateLimit` est prioritaire.

La passerelle Console écrase `X-Forwarded-For` et `X-Real-IP` sur HTTP et WebSocket. Avec la valeur par défaut `trustProxy: false`, les clients situés derrière un même proxy partagent le quota de son adresse de socket. Ne définissez `trustProxy: true` que lorsque l'accès aux écouteurs en amont est restreint à ce proxy de confiance. Le socket Unix d'administration local dispose de sa propre frontière d'accès au niveau du système d'exploitation. [Budgets de requêtes Netron](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)

## Surface RPC — service `OmnitronDaemon` {#rpc-surface--omnitrondaemon-service}

Le daemon enregistre `@Service({ name: 'OmnitronDaemon' })` sur
le bus Netron. Vérifié depuis
[`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/src/daemon/daemon.rpc-service.ts).

Le daemon vérifie ces rôles pour chaque requête.

| Rôle         | Membres                              | Méthodes                                                                 |
| ------------ | ------------------------------------ | ------------------------------------------------------------------------ |
| Lecture du plan de contrôle | `viewer`, `operator`, `admin`, `service_role` authentifié | `list`, `getApp`, `status`, `getMetrics`, `getHealth`, `getLogs`, `inspect`, `inspectInstalledArtifacts`, `getDependencyGraph`, `getWatchStatus`, `inspectSourceWatch` |
| Opération du plan de contrôle | `operator`, `admin`, `service_role` authentifié | `getEnv` (valeurs masquées), `attestApplicationOwner` |
| `operator`   | `operator`, `admin`                  | `startApp`, `startAll`, `stopApp`, `stopAll`, `restartApp`, `restartAfterChange`, `restartAll`, `reloadApp`, `scale`, `enableWatch`, `disableWatch`, `suspendSourceWatch`, `resumeSourceWatch` |
| `admin`      | `admin` uniquement                   | `shutdown`, `reloadConfig`, `setMetricsEnabled`, `exec`, `revealEnv` |
| anonyme      | toute personne ayant accès au socket | `ping` (allowAnonymous) |

### Méthodes, par intention {#methods-by-intent}

#### Cycle de vie des applications (`operator`) {#app-lifecycle-operator}

| Méthode                                                         | Retour                           |
| --------------------------------------------------------------- | -------------------------------- |
| `startApp({ name })`                                            | `ProcessInfoDto`                 |
| `startAll()`                                                    | `ProcessInfoDto[]`               |
| `stopApp({ name, force?, timeout? })`                           | `{ success: boolean }`           |
| `stopAll({ force? })`                                           | `{ count: number }`              |
| `restartApp({ name })`                                          | `ProcessInfoDto`                 |
| `restartAfterChange({ name, generation, definitionRevision })`   | `SourceRefreshReceipt`           |
| `restartAll()`                                                  | `ProcessInfoDto[]`               |
| `reloadApp({ name })`                                           | `ProcessInfoDto`                 |
| `scale({ name, process, instances })`                           | `ProcessInfoDto`                 |

`scale` exige un processus de pool explicitement déclaré et un entier sûr positif.
Elle renvoie le `ProcessInfoDto` existant ; lisez `processes` pour obtenir les
`instances` observées du pool sélectionné et `declaredInstances` inchangé. Le redimensionnement dure jusqu'au
redémarrage et laisse la mise à l'échelle automatique activée. Le propriétaire applique les
bornes configurées du pool et doit annoncer `processPoolResize@1` ; un propriétaire plus ancien
refuse avant toute mutation. Cette capacité optionnelle n'empêche pas une mise à jour du backend
lorsque le propriétaire reste inchangé.

`restartAfterChange` est l'opération automatique de rafraîchissement des sources utilisée par le mode
watch du SDK. Fournissez le nom canonique de l'application, la génération et la révision de déclaration
observés dans `getWatchStatus()`. Le propriétaire d'exécution doit annoncer
`sourceRefresh@1` ; il refuse les liaisons obsolètes, la surveillance désactivée et les applications sur une release épinglée
avant de redémarrer. La réponse correspond au `SourceRefreshReceipt` exact du propriétaire :
`{ process, source }`. `process` confirme une nouvelle génération
en ligne ; `source` transporte cette même génération avec ses champs `name`, `directory` et
`definitionRevision`. Une lecture ultérieure de l'inventaire ne doit pas remplacer cet
accusé de réception. Un build réussi ne prouve pas à lui seul qu'une application
l'a chargé. Les sondes de santé de l'application restent distinctes du reçu de rafraîchissement.

#### Inspection (`viewer`) {#inspection-viewer}

| Méthode                                                         | Retour                           |
| --------------------------------------------------------------- | -------------------------------- |
| `list()`                                                        | `ProcessInfoDto[]`               |
| `getApp({ name })`                                              | `ProcessInfoDto`                 |
| `status()`                                                      | `DaemonStatusDto`                |
| `getMetrics({ name? })`                                         | `AggregatedMetricsDto`           |
| `getHealth({ name? })`                                          | `AggregatedHealthDto` (les entrées par application incluent un champ `observedAt` optionnel) |
| `getLogs({ name?, lines? })`                                    | `LogEntryDto[]`                  |
| `inspect({ name })`                                             | `AppDiagnosticsDto`              |
| `inspectInstalledArtifacts({ names })`                          | Preuves d'artefacts installés par application |
| `getDependencyGraph({ name })`                                  | Objet graphe                     |
| `inspectSourceWatch({ name })` | L'observation source actuelle de l'application et le dernier reçu du propriétaire |
| `getWatchStatus()`                                              | `{ enabled, watching, apps: WatchedApplication[] }` |

#### Inspection du propriétaire et de l'environnement {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })` renvoie
l'estampille de build propre du propriétaire observé. Le nœud vérifie son bail de contrôleur
actif. Pour un propriétaire hérité, il vérifie le processus supervisé et le runtime scellé
avant de revérifier le bail. L'interrogation normale de l'état n'effectue aucune analyse disque.
Voir [admission de release d'application](./releases.md#build-and-inspect).

`getEnv({ name })` renvoie les valeurs d'environnement masquées. `revealEnv({ name })`
requiert un administrateur et ne divulgue les valeurs en clair qu'après que la base de données d'audit
a confirmé l'écriture. Un nœud sans stockage d'audit peut tout de même renvoyer des valeurs masquées.

#### Contrôle de la surveillance (`operator`) {#watch-control-operator}

| Méthode                                                         | Retour                           |
| --------------------------------------------------------------- | -------------------------------- |
| `enableWatch({ apps? })`                                        | `{ watching: WatchedApplication[] }` |
| `suspendSourceWatch` | Suspend l'observation pour une application et renvoie son reçu |
| `resumeSourceWatch` | Restaure l'enregistrement identifié par ce reçu |
| `disableWatch()`                                                | `{ success: boolean }`           |

#### Administration (`admin`) {#admin-admin}

| Méthode                                                         | Retour                           |
| --------------------------------------------------------------- | -------------------------------- |
| `shutdown({ force? })`                                          | `{ success: boolean }`           |
| `reloadConfig()`                                                | `{ success: boolean }`           |
| `setMetricsEnabled({ name?, enabled })`                         | `{ success: boolean }`           |

#### Signal de vie (anonyme) {#heartbeat-anonymous}

| Méthode                                                         | Retour                           |
| --------------------------------------------------------------- | -------------------------------- |
| `ping()`                                                        | `{ uptime, version, pid }`       |

#### Plomberie RPC (`admin`) {#rpc-plumbing-admin}

| Méthode                                                         | Retour                           |
| --------------------------------------------------------------- | -------------------------------- |
| `exec({ name, service, method, args })`                         | `unknown` (tout ce que renvoie la méthode appelée) |

`exec` est le point de passage utilisé par `omnitron exec api users findById u_42`.
Cette méthode est **réservée aux administrateurs** — invoquer des méthodes arbitraires sur une
application gérée est une opération privilégiée.

## Flux d'authentification {#auth-flow}

L'authentification est intentionnellement séparée selon les transports :

```mermaid
flowchart LR
  CLI[CLI command]
  Webapp[Webapp]
  Remote[Remote daemon]

  CLI -- Unix socket<br/>OS-level identity --> AuthBypass[implicit admin]
  Webapp -- HTTP + JWT --> JWT
  Remote -- TCP + JWT --> JWT

  JWT[Verify JWT<br/>read roles]
  JWT --> RoleCheck{Role enough<br/>for method?}
  RoleCheck -- yes --> Invoke[Run method]
  RoleCheck -- no --> Reject[403 / FORBIDDEN]
```

Le contournement d'authentification sur le socket Unix est **délibéré** : le mode de fichier `0o600`
signifie que seul l'UID du daemon peut l'ouvrir. Si le système d'exploitation vous autorise à
écrire sur le socket, le daemon fait confiance à la requête. TCP et HTTP
exigent toujours un JWT.

## Client du démon — `daemon-client.ts` {#daemon-client--daemon-clientts}

L'API opérateur expose le client local typé via
`@omnitron-dev/omnitron/operations`. Il se connecte au socket Unix du
propriétaire du démon et dispose des mêmes privilèges que la CLI locale.
Conservez-le sur l'hôte opérateur, et non dans du code navigateur.

```typescript
import { createDaemonClient } from '@omnitron-dev/omnitron/operations';

const client = createDaemonClient();
try {
  await client.ping();
  await client.startApp({ name: 'api' });
  const metrics = await client.getMetrics({ name: 'api' });
  console.log(metrics);
} finally {
  await client.disconnect();
}
```

Les clients locaux et TCP de flotte partagent la même gestion du cycle de vie
des connexions. Les appels concurrents partagent une même tentative de connexion ;
les descripteurs de service conservés se reconnectent après un remplacement du
backend. La connexion, l'accessibilité et la fermeture ont des délais limites
distincts. Une réponse perdue en cours de vol rejette l'appel sans le rejouer.
`@omnitron-dev/omnitron/operations` exporte également `LONG_REQUEST_TIMEOUT`,
`assertExecutionCapabilities`, `PLATFORM_PROBE`, `parsePlatformProbe`,
`planProvisioning`, `summariseProvisioning`, `compileCustomRoutes` et
`verifyLocalAssets` (`LocalAssetProof`) pour l'automatisation des hôtes, la
vérification des ressources statiques et le contrôle des capacités. Consultez
[les clients RPC à longue durée de vie](./backend-handoff.md#long-lived-rpc-clients)
avant de mettre à niveau une application qui conserve un client entre deux
remplacements du backend.

## Redémarrage automatique et temporisation {#auto-restart-and-backoff}

Les applications héritent des paramètres `supervision` de l'écosystème.
Surchargez-les pour une application spécifique avec `apps[].restartPolicy`. Par
défaut, jusqu'à cinq redémarrages automatiques peuvent démarrer dans une fenêtre
glissante de 60 secondes. La première nouvelle tentative attend 1 s. Les
tentatives suivantes dans la même fenêtre utilisent une temporisation
exponentielle plafonnée à 30 s. Définissez `maxRestarts: 0` ou `enabled: false`
dans la politique de redémarrage de l'application pour désactiver les relances
automatiques.

Si un script classique épuise ses tentatives et échoue à nouveau, le propriétaire
le marque comme `crashed`, émet `app:escalated` et attend dix minutes avant de
réessayer avec un nouveau quota. Pour les enfants supervisés par Titan, un quota
épuisé met fin à la récupération automatique de cet enfant. La défaillance d'un
enfant critique remonte vers son superviseur.

Utilisez `omnitron stop <app>` pendant la temporisation ou la période de
refroidissement pour annuler le lancement en attente. L'application reste
arrêtée jusqu'à ce qu'un nouveau démarrage soit demandé. Lorsque vous êtes prêt,
exécutez `omnitron start <app>`. Pour une pile arrêtée, utilisez
`omnitron stack start <project> <stack>` afin de restaurer l'ensemble de ses
applications.

## Scénarios de panne {#failure-scenarios}

| Scénario                                                     | Comportement du démon                                                                                                                                                               |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Une application classique se termine lors d'un arrêt demandé | Marque l'application comme arrêtée                                                                                                                                                  |
| Une application classique se termine de manière inattendue   | Enregistre la sortie et applique la politique de redémarrage configurée                                                                                                             |
| Un processus enfant se bloque (aucun signal de vie)          | La sonde de santé échoue ; redémarre après le délai de grâce                                                                                                                        |
| Le démon lui-même plante                                     | systemd / launchd le relance ; l'état SQLite persisté est réhydraté                                                                                                                 |
| Le PID du fichier de verrou est actif mais le démon est figé | `omnitron kill` supprime le verrou de force                                                                                                                                         |
| Deux `omnitron up` en concurrence                            | Le second perd le verrou PID et se termine avec une erreur                                                                                                                          |
| Échec de stockage lors de la persistance de l'état           | Journalise en erreur ; l'état en mémoire continue ; la prochaine écriture réessaie                                                                                                  |
| Disque plein                                                 | La persistance de l'état et les journaux échouent explicitement                                                                                                                     |
| Partition du cluster (cluster.enabled)                       | Le contrôleur partitionné perd son autorité de bail PostgreSQL et rétrograde en suiveur ; les workers refusent les opérations non clôturées ou à époque obsolète (voir [Basculement du cluster](./cluster.md#connectivity-loss-and-database-failover)) |

## Procédures d'exploitation {#operating-runbook}

| Objectif                                               | Commande                                                                                                 |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| Le démon est-il actif ?                                | `omnitron ping`                                                                                          |
| Qu'est-ce qui tourne en ce moment ?                    | `omnitron status` / `omnitron --json status`                                                             |
| Forcer l'arrêt                                         | `omnitron down` (gracieux) ou `omnitron kill` (forcé)                                                    |
| Appliquer une politique de démarrage modifiée du démon | Préparer et vérifier un [remplacement du backend](./backend-handoff.md), ou planifier un redémarrage      |
| Voir le détenteur du verrou                            | `cat ~/.omnitron/daemon.pid`                                                                             |
| Inspecter l'état de remplacement/récupération          | `omnitron backend status`                                                                                |

Ne supprimez pas `daemon-state.db` pour réinitialiser un processus : ce fichier
contient les enregistrements des projets et des nœuds, le coffre de secrets
chiffré (`state_kv`), l'intention d'exécution ainsi que l'index des sauvegardes
(tout ancien fichier `secrets.enc` est importé dans `daemon-state.db` et
supprimé au premier chargement). Restaurez ces magasins uniquement à partir
d'une sauvegarde vérifiée, accompagnée d'un plan validé de perte de données et
de retour arrière. Utilisez les commandes habituelles de cycle de vie des
applications et des piles pour modifier les processus.

## Pratiques à éviter {#anti-patterns}

- **Modifier la base d'état du démon à la main.** L'état persisté réside dans
  une base SQLite (`~/.omnitron/data/daemon-state.db`), et non dans un fichier
  JSON modifiable manuellement. Le schéma peut évoluer ; y toucher directement
  expose le prochain redémarrage à une panne. Utilisez plutôt la CLI pour
  piloter les changements d'état.
- **Exécuter deux démons sur le même répertoire `~/.omnitron/`.** Ils se
  disputent le verrou. Plusieurs démons nécessitent des répertoires personnels
  distincts.
- **Exposer le port TCP sans secret JWT.** Toute personne atteignant ce port
  peut au minimum inspecter le système, et même opérer ou administrer avec les
  rôles par défaut. Configurez l'authentification avant d'ouvrir le port `9700`.
- **Traiter `kill` comme une opération courante.** L'arrêt forcé contourne
  l'arrêt gracieux : les journaux en attente peuvent être perdus et les
  processus enfants peuvent être rattachés à init. Utilisez `down` en premier.
- **Supprimer le fichier de verrou pendant que le démon s'exécute.** Cela
  provoque un état incohérent dans lequel deux démons peuvent ensuite démarrer.

## Mettre à jour un runtime source {#updating-a-source-runtime}

En mode couplé, le démon supervise directement les processus applicatifs. Son
remplacement nécessite une fenêtre de maintenance contrôlée. Un propriétaire
résident peut conserver les applications en cours d'exécution lors d'une mise à
jour du backend. Vérifiez le mode d'exécution signalé avant de choisir la
[procédure de passation](./backend-handoff.md).

1. Relevez le build actif, les piles activées, les états des applications et
   les identifiants de processus des nœuds distants. Sauvegardez la
   configuration du démon, la base de comptes, le registre des projets, les
   dépendances d'exécution et les builds nécessaires pour un retour arrière.
   Préservez les volumes de données persistants et les enregistrements
   d'expériences existants.
2. Compilez et validez séparément la révision cible. Utilisez la version exacte
   de `packageManager` du dépôt et testez les dépendances natives avec
   l'exécutable Node utilisé par le service installé. Conservez le gestionnaire
   de paquets dans un chemin permanent accessible à ce service.
3. Déchargez le superviseur du système d'exploitation avant de remplacer une
   copie de travail surveillée. Attendez l'arrêt des processus applicatifs
   détenus. Effectuez une avance rapide des copies de travail propres et
   installez les dépendances à partir des fichiers de verrouillage vérifiés ;
   préservez les autres branches et la configuration locale.
4. Installez l'adaptateur et Titan de chaque application source à partir de son
   fichier de verrouillage figé. Ils doivent résoudre vers un unique paquet
   Titan physique. Le démon peut utiliser son propre SDK. Vérifiez les
   capacités du propriétaire actif lors de la mise à niveau d'une installation
   plus ancienne. Les déploiements publiés utilisent leurs artefacts de framework
   épinglés.
5. Compilez le démon et la Console à partir de la même révision, puis restaurez
   la supervision du système d'exploitation. Vérifiez chaque pile activée et ses
   processus enfants par rapport à la référence enregistrée. Un démon qui
   répond ne signifie pas que ses applications ont fini de démarrer.
6. Rechargez la Console et vérifiez les [contrôles d'accès](./access.md),
   [l'identité d'hôte SSH et les sessions](./terminal.md), l'état de santé des
   applications ainsi que les journaux d'audit. Confirmez que les processus des
   nœuds distants restent inchangés dans le cadre d'une mise à niveau locale.

Conservez intacts les manifestes d'expériences immuables lorsque leurs
arborescences de paquets enregistrées sont indisponibles. Restaurez
l'environnement d'origine ou créez une expérience enregistrée séparément ;
modifier d'anciens hachages invaliderait leur reproductibilité.


### Passation d'exécution : frontière architecturale {#execution-handoff-architecture-boundary}

En mode couplé, le démon de contrôle détient les superviseurs Titan PM, les
canaux IPC de fork, les threads worker et le routage applicatif. Les workers
forkés se terminent lors de la déconnexion du parent ; le chien de garde de mort
du parent et le nettoyeur de démarrage à froid appliquent cette appartenance.
Désactiver simplement `stopAll` ou réutiliser les PID entraînerait soit la perte
des workers en processus, soit la création de processus non gérés.

En mode résident, un propriétaire d'exécution supervisé séparément utilise Titan
PM pour gérer les processus applicatifs, les threads, la politique de
redémarrage, la capture des journaux, les métriques et le registre des enfants
d'un remplacement du backend à l'autre. Omnitron conserve l'orchestration des
projets et le RBAC, en communiquant via Netron RPC local et authentifié. Un
socket privé et une identité d'hôte persistante doivent être vérifiés avant
qu'un contrôleur puisse s'y attacher ; la seule existence d'un PID ne constitue
pas une preuve d'identité.

Le transfert de propriété nécessite une époque de clôture monotone et un seul
écrivain actif. Préparez le nouveau contrôleur, réconciliez sa configuration
souhaitée avec le registre réel de l'hôte, puis transférez atomiquement le bail
d'écriture. Les commandes transportent l'époque et l'identité de l'opération ;
l'hôte rejette les anciens écrivains et déduplique les nouvelles tentatives.
Une panne du contrôleur laisse le travail existant supervisé, tandis que les
nouvelles mutations s'interrompent jusqu'à ce que l'autorisation et la
propriété puissent être vérifiées. La télémétrie dispose d'un tampon borné et
observable, et reprend avec des accusés de réception plutôt qu'une perte
silencieuse.

Utilisez la [procédure de passation du backend](./backend-handoff.md) pour
inspecter les capacités, préparer le candidat, basculer les contrôleurs et
vérifier le retour arrière. La migration des workers couplés existants
nécessite un redémarrage contrôlé ; seuls les workers déjà détenus par l'hôte
d'exécution peuvent survivre aux mises à jour ultérieures du démon de contrôle.
Les runtimes applicatifs immuables et les enregistrements d'expériences doivent
rester séparés des mises à niveau du contrôleur.

## Voir aussi {#see-also}

- [Architecture](./architecture.md) — où le démon s'inscrit dans la vue d'ensemble
- [Orchestrateur](./orchestrator.md) — ce à quoi le démon confie les applications
- [Référence des services](./services-reference.md) — les 35 services RPC du démon (36 en incluant `Health` importé, plus `OmnitronPreservedDataOwner` local à l'hôte)
- [CLI](./cli.md) — toutes les commandes qui communiquent avec ce démon
