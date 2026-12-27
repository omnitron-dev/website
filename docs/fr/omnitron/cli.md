---
sidebar_position: 3
id: "fr/omnitron/cli"
slug: "/fr/docs/omnitron/cli"
title: "Référence CLI"
description: "Recherchez les commandes par tâche, vérifiez ce qu'autorise une révision et trouvez le guide opérateur correspondant."
locale: "fr"
canonicalId: "omnitron/cli"
canonicalSha256: "3e88acbe54d411c7"
---

# Référence CLI {#cli-reference}

`omnitron <command>` est le binaire unique. Les commandes de gestion utilisent Netron RPC
via `~/.omnitron/daemon.sock`. Les commandes locales de build, de configuration et de
migration s'exécutent dans le processus de la CLI ; les migrations d'application peuvent
être exécutées sans daemon actif.

Utilisez `omnitron <group> <command> --help` pour vérifier les options de votre installation. Cette page suit la [révision source dans l'index API](../reference/api-index.mdx). Certaines commandes nécessitent un contrôleur plus récent que celui inclus dans un paquet publié.

## Vérifier un nœud en cours d'exécution {#check-a-running-node}

Commencez par des vérifications en lecture seule. Remplacez `edge` par un nom issu de la liste.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Ce que vous voulez savoir | Où regarder |
| --- | --- |
| Quel code a émis la requête ? | La version de la CLI appartient à la machine qui exécute la commande, même pour une requête distante. |
| Tout le nœud a-t-il été mis à jour ? | Comparez le paquet et le commit Git dans chaque ligne backend, owner et guardian. Un basculement du backend peut laisser les autres rôles sur un build antérieur. |
| L'observation est-elle récente ? | Vérifiez **Owner RPC**, l'ancienneté de l'observation et l'époque du owner avant d'interpréter l'état des processus. |
| Pourquoi une application en cours d'exécution n'a-t-elle pas de PID ? | Un groupe peut comporter plusieurs processus. Élargissez votre terminal et lisez les lignes de processus indentées pour connaître leurs noms, états et PID. Un tiret signifie qu'aucun PID n'a été fourni pour cette ligne. |
| L'application est-elle prête à servir des requêtes ? | Utilisez `omnitron stack status <project> <stack>` pour confirmer l'état de santé et la release. Un processus en ligne peut encore être en attente d'une dépendance. |

Les pairs plus anciens peuvent omettre une version ou des processus enfants. Traitez `not reported` comme une preuve manquante. Pour l'automatisation, demandez `omnitron --json remote status edge` et inspectez les rôles et générations d'application retournés.

## Inspecter une stack {#inspect-one-stack}

Choisissez une question et saisissez les noms issus de `omnitron stack list`. Ce
générateur ne fait que formater des commandes en lecture seule. Les noms restent dans votre navigateur.
Exécutez vous-même la commande générée sur le contrôleur ciblé.

<StackInspection hydrate="visible" locale="fr" />

Par exemple, commencez par un instantané, puis attendez deux observations saines
des mêmes processus. Remplacez `reports` et `dev` par votre projet et votre stack.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Pourquoi attendre deux fois ?** Un remplacement peut passer en ligne entre deux observations.
La CLI vérifie la génération, le PID et le compteur de redémarrages de chaque processus, ainsi
que les preuves de release, de lancement et d'infrastructure. Un changement d'identité
démarre une nouvelle paire d'observations. Un délai d'expiration laisse la stack intacte.

Si un prérequis est manquant, [inspectez les modifications planifiées](#stack-management)
avant de décider d'un démarrage. Pour un transfert distant, comparez l'opération
avec l'[enregistrement de déploiement](#trace-a-deployment). Vous pouvez également
[vérifier le même périmètre dans la Console](./console.md#workspace-and-stack-scope).

## Options globales {#global-options}

| Option / Env                              | Effet                                                                 |
| ----------------------------------------- | --------------------------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON lisible par machine ; supprime les spinners et la mise en forme  |
| `--version`                               | Afficher la version de la CLI                                         |
| `--help`                                  | Aide par commande                                                     |

Les commandes qui prennent en charge `--json` renvoient un seul résultat `{ "ok": true, "data": ... }`
sur stdout ; les erreurs utilisent `{ "ok": false, "error": ... }` sur stderr. La sortie machine
est un contrat d'action explicite. Les commandes non prises en charge rejettent l'option **avant
de charger ou d'exécuter leur action**, avec le code de sortie `2`, le code
`JSON_OUTPUT_UNSUPPORTED` et `outcome: "not-started"` ; elles n'exécutent pas
l'opération pour ensuite se plaindre de sa sortie. Cela s'applique également à
`OMNITRON_OUTPUT=json`, aux commandes imbriquées et aux alias.

Une commande JSON déclarée qui se termine sans résultat signale
`JSON_OUTPUT_CONTRACT_VIOLATION` et `outcome: "unknown"`. Son opération peut avoir
abouti : inspectez l'état avant de réessayer. Les commandes finies valident leur sortie
et vident les tampons stdout et stderr avant de quitter, afin que les exportations volumineuses
de journaux restent complètes lorsqu'elles sont redirigées via un pipe vers un autre processus.
Vérifiez à la fois le résultat JSON et le code de sortie.

## Index des commandes {#command-index}

| Groupe | Commandes |
| ----- | -------- |
| **Cycle de vie du daemon** | `up`, `down`, `ping`, `kill` |
| **Installation et remplacement du backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Builds du contrôleur** | `release build --publish --detach`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>` |
| **Admission des releases** | `stack check-release <project> <stack> <id>` |
| **SDK de développement** | `sdk init`, `sdk dev`, `sdk status`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Projet** | `project add`, `project list`, `project remove`, `project scan`, `project topology` |
| **Topologie** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime` |
| **Cycle de vie des applications** | `start`, `stop`, `restart`, `reload` |
| **Informations** | `list` (alias `ls`), `status`, `config`, `init` |
| **Supervision** | `logs`, `monit`, `health`, `metrics`, `health-check`, `discover` |
| **Mise à l'échelle** | `scale` |
| **Diagnostics** | `doctor`, `inspect`, `exec`, `env` |
| **Schéma de base de données** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Distant** | `remote add`, `remote remove`, `remote list`, `remote status` |
| **Flotte** | `fleet status`, `fleet health`, `fleet metrics`, [livraison système Linux](./cluster.md#linux-system-delivery), [préparation de la passerelle](./releases.md#prepare-gateway) |
| **Cluster** | `cluster status`, `cluster step-down` |
| **Secrets** | `secret set`, `secret get`, `secret list`, `secret delete` |
| **Déploiement** | `deploy app`, `deploy build`, `rollback` |
| **Infrastructure** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset` |
| **Pipelines** | `pipeline list`, `pipeline save`, `pipeline run`, `pipeline status`, `pipeline cancel` |
| **Sauvegarde** | `backup create`, `backup list`, `backup restore` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Nœuds** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Accès** | `access show`, `access users`, `access create`, `access role`, `access revoke` |
| **SSH** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close` |
| **Application web** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Base de connaissances** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Espace de travail de topologie {#topology-workspace}

`omnitron topology refresh <project> [stack]` capture explicitement les déclarations de dépendances
d'amorçage dans une base SQLite privée sans démarrer les applications. Cette commande requiert les
droits d'administrateur, utilise des processus de lecture séparés et bornés, et renvoie les échecs par
application tout en conservant les dernières métadonnées valides. Les lectures du graphe restent accessibles aux lecteurs.
Actualisez après une recompilation d'application ou de dépendance ; inspectez les heures de source/capture et
les avertissements de couverture avec `project topology` ou `topology show`.

Utilisez `omnitron topology refresh <project> <stack> --release <id>` pour lire les
déclarations d'un candidat préparé pour une stack locale détenue de manière indépendante.
L'administrateur peut les capturer pendant que la release précédente est en cours d'exécution. Voir la
[préparation de release locale](./releases.md#pin-a-local-stack).

`omnitron topology show <project> <stack>` lit le placement configuré, souhaité et observé.
`export` écrit du JSON portable ; `draft <project> <stack> <file>` enregistre un
brouillon protégé par révision ; `plan` le valide ; `apply <project> <stack> <plan-id>`
accepte cette cible. L'acceptation ne modifie pas la configuration exécutable et n'exécute pas de
migration. Voir [révision de topologie, permissions et limites](./topology.md).

## Migrations de base de données {#database-migrations}

`omnitron migrate [status|verify|up|down]` utilise `omnitron.migrations.ts` par
défaut. `--config` sélectionne une configuration ; `--daemon` sélectionne explicitement la
base de données du daemon. `up --dry-run` prévisualise, `up --to NAME` sélectionne un préfixe, et
`down --steps N` annule un suffixe. `verify` quitte avec le code 2 lorsque l'intégrité est
inconnue ou incohérente. Les commandes `up` et `down` directes nécessitent une installation autonome. Pour une modification de schéma sur un contrôleur en cluster, utilisez le workflow de schéma backend révisé. Voir [configuration et récupération des migrations](./migrations.md).

## Remplacement du backend {#backend-replacement}

`backend status --json` indique si le démon en cours d'exécution prend en charge
l'exécution résidente. `backend upgrade <sealed-dist> --check` valide un candidat et
un artefact de retour arrière. Sans `--check`, il ne remplace qu'un backend en mode résident.
`backend abort <checkpoint>` annule la préparation avant la mise hors service ;
`backend recover <checkpoint>` refuse de préempter un backend actif sans lien ; il peut réconcilier un successeur vérifié lorsque la publication de la sélection de démarrage a été interrompue.
Passez `--check` (`omnitron --json backend recover <checkpoint> --check`) pour effectuer
une inspection en lecture seule d'une activation interrompue tant que l'API publique du backend est
indisponible ; `--check` n'accorde jamais le contrôle, n'écrit aucun reçu et ne démarre pas de backend.
Pour une installation utilisateur macOS gérée dont la source préparée restaurée a publié un
certificat prêt puis s'est arrêtée sous une retenue `unconfirmed`, exécutez
`omnitron --json backend recover --certified-source --check` pour inspecter
l'enregistrement certifié et `omnitron --json backend recover --certified-source --review <sha256>`
pour autoriser la poursuite sur la même version sans le combiner avec un argument
de point de contrôle ni d'autres indicateurs de récupération. Le passage de `--review` avec un point de contrôle positionnel
est rejeté afin qu'une inspection ne puisse pas exécuter accidentellement une récupération.

`omnitron backend install <sealed-runtime>` copie une version vérifiée dans le stockage permanent sans activation. `omnitron backend installation --json` indique sa sélection de démarrage et son activation inachevée. `omnitron backend select <sha256>` sélectionne une version installée uniquement lorsque le backend et le propriétaire d'exécution sont arrêtés. Les installations en cours d'exécution utilisent `backend upgrade` ; cette commande valide la sélection une fois l'état prêt atteint et conserve le retour arrière. Le lanceur stable est `$OMNITRON_HOME/runtime/bin/omnitron`.

Le lanceur suit la CLI sélectionnée tout en conservant l'amorçage de gestion distinct pour la récupération. Si une mise à jour précédente a laissé le lanceur sur une version plus ancienne, exécutez `omnitron backend launcher --json` avec la CLI actuelle. Cela vérifie l'environnement d'exécution installé sélectionné et actualise atomiquement le lanceur sous le verrou d'installation. Cela ne sélectionne pas un autre backend, ne redémarre ni services ni applications, et refuse toute activation inachevée. Les appels courants d'aide et de version lisent la sélection privée sans répéter l'admission complète de l'artefact backend ; les démarrages et transitions du backend continuent de vérifier l'intégralité de l'environnement d'exécution scellé.

Avant de planifier un redémarrage du propriétaire, installez le candidat, puis exécutez sa CLI sur l'instance.

```sh
omnitron --json backend select <installed-sha256> --check
```

Le résultat identifie la version actuelle, la version proposée et la portée de la migration. Vous pouvez exécuter cette vérification pendant que les applications sont en ligne. La sélection répète les vérifications sous le verrou d'installation après l'arrêt du backend et du propriétaire. Un worker supervisé indépendamment avec la coordination de cluster désactivée compare son registre complet de migrations SQLite dans les deux versions. Les contrôleurs, les workers enrôlés et les installations sans rôle géré avéré comparent les deux registres. Les migrations de worker modifiées nécessitent une transition de données distincte. La réussite d'une vérification de sélection à froid n'établit pas la compatibilité avec un propriétaire actif. Utilisez `backend upgrade --check` pour prendre cette décision.

L'examen du backend à chaud nécessite `backendHandoffReviewProtocol: 1` sur le contrôleur
et le gardien. `backend upgrade <sealed-dist> --check --json` signale le contrôleur
examiné, le condensé de configuration et les tentatives de sauvegarde exactes. L'application ne peut
annuler que ces tentatives détenues via leurs révisions de journal. Le candidat valide toujours
le point de contrôle figé avant la mise hors service ; l'examen ne publie pas de
certificat de récupération. Les résultats inconnus et les nouvelles tentatives de sauvegarde bloquent la transition.
Une mise à niveau autonome effectue une nouvelle admission dans cette commande ; un `--check`
distinct est une inspection, et non une approbation persistante. Les plans de flotte et de synchronisation locale conservent leur
autorité examinée d'un appel à l'autre.

Pour les services indépendants pris en charge, `omnitron backend guardian prepare <sealed-runtime>` enregistre un plan de transition privé. `omnitron backend guardian apply <plan>` l'applique ou le reprend tout en conservant le propriétaire d'exécution et les processus d'application. La version existante du backend est restaurée sous le gardien mis à jour.

`omnitron backend schema prepare <sealed-runtime>` lit la base de données principale et enregistre un plan pour les ajouts compatibles explicitement examinés. `omnitron backend schema apply <plan>` l'applique ou le reprend sous le verrou de migration partagé. Après un retour arrière, `prepare <sealed-runtime> --from-plan <applied-plan>` lie la même extension déjà appliquée à un candidat corrigé, en vérifiant les environnements d'exécution d'origine et l'historique exact de la base de données. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` exige ce plan exact déjà appliqué pour une mise à niveau ou un retour arrière entre ses deux versions scellées. Les ponts hérités, les définitions modifiées, les bases de données étrangères et les transitions de schéma de nœud local sont refusés.

**À partir d'Omnitron 0.4.13 :** `backend select <installed-sha256> --schema-plan <applied-plan>` admet une sélection à froid après une extension principale déjà appliquée. La commande vérifie le reçu privé publié, les versions scellées d'origine, la base de données réelle et l'historique complet des migrations. Un candidat ultérieur doit posséder exactement la même arborescence de migrations principale et de nœud que la cible du plan. La commande se contente d'inspecter la base de données ; elle n'applique pas de migrations et n'approuve pas de nouvelle extension. La sélection effective nécessite toujours l'arrêt du backend et du propriétaire. `--check` effectue également l'examen d'infrastructure habituel et peut opposer un refus tant qu'une autre opération reste non résolue.

Utilisez la CLI du candidat pour `backend upgrade --check`. Elle vérifie les contrats de cycle de vie déclarés par le propriétaire avant le drainage ou la délégation ; un propriétaire incompatible nécessite une transition planifiée du propriétaire. `backend status --json` inclut `execution.ownerCapabilities` lorsque le backend les signale.

### Récupérer après un plantage du propriétaire d'exécution {#recover-after-an-execution-owner-crash}

Une sortie anormale du propriétaire peut laisser des processus d'application en vie. Un nouveau propriétaire ne peut pas
adopter leurs descripteurs de processus natifs, et un démarrage ordinaire refuse un reçu de sortie anormale
datant du même démarrage système. Préservez les preuves du plantage et préparez un drainage
ainsi qu'un retour arrière propres au nœud avant d'arrêter les applications survivantes.

Sous macOS avec launchd, ou sous Linux avec des services système systemd,
`omnitron backend owner-reconcile prepare <worker-pids>` scelle un plan de récupération
privé. Fournissez chaque
PID d'application, de worker et de descendant enregistré avant le plantage sous forme de liste séparée par des virgules,
y compris les processus non-Node. Le plan lie les durées de vie des processus, le démarrage
de l'hôte, les services configurés, le journal du contrôleur et le reçu de sortie anormale du propriétaire. Linux
enregistre également les cgroups configurés ; macOS enregistre le domaine launchd, la session de démarrage
native, les descendants observés et leurs groupes de processus conservés. La commande
écrit uniquement des enregistrements privés de plan et de scellement ; elle n'ouvre pas SQLite, n'arrête aucun service et
n'envoie aucun signal aux applications. Les plans modifiés ou les anciens plans non scellés nécessitent une nouvelle préparation.

Après le drainage approuvé séparément, `omnitron backend owner-reconcile acknowledge
<absolute-plan>` exige que les anciennes identités du propriétaire soient arrêtées, les deux services
configurés stoppés, les groupes de propriété observés vides, chaque durée de vie enregistrée terminée
et les sockets d'exécution absents du noyau. Des observations inconnues ou incomplètes,
ou une modification de la configuration, du journal, de la session de démarrage ou du plan entraînent le refus de la récupération. Seul un
socket de propriétaire dont l'obsolescence est avérée peut être supprimé. Le reçu de sortie anormale d'origine est archivé ; il
n'est jamais modifié pour prétendre à un arrêt propre.

Sous macOS, cette preuve couvre les identités fournies, les descendants observés et
les groupes de processus conservés. Les utilisateurs launchd ordinaires ne disposent pas d'un confinement
équivalent aux cgroups : un processus déjà détaché et réparenté qui n'a jamais été enregistré dans cette
cohorte ne peut pas être découvert de manière fiable. Incluez les descendants enregistrés indépendamment
et auditez le drainage ; ne considérez pas une recherche vide par nom de processus comme une preuve.
Les observations natives `ps`, `launchctl`, `sysctl` et `lsof` doivent toutes réussir.

La barrière de démarrage macOS utilise `kern.bootsessionuuid`, partagé avec l'inspection de la durée de vie
des processus. Le texte historique de `kern.boottime` peut dériver alors que le même noyau continue
de s'exécuter ; un horodatage modifié ne prouve jamais un redémarrage. Un reçu hérité non propre nécessite une
réconciliation explicite même lorsque son texte diffère. Un nouveau plan lie l'UUID actuel
tout en préservant l'intégralité du reçu d'origine et son hachage. Les anciens plans basés
sur le texte de l'heure de démarrage doivent être préparés à nouveau. Les reçus hérités véritablement propres restent
éligibles au démarrage normal. Les identités d'enregistreur de journaux héritées ou mal formées restent
non confirmées tant que leur PID est actif ; les diagnostics expliquent l'incertitude et
la récupération ne se poursuit qu'une fois l'arrêt natif établi.

Un propriétaire de remplacement compatible consomme l'acquittement une seule fois sous un verrou
noyau avant de démarrer les applications. Linux utilise `flock` ; macOS utilise son mécanisme natif
`lockf`. Node conserve le descripteur de fichier verrouillé après la sortie de l'assistant ; la fin du processus
le libère sans supprimer de fichier verrou ni faire confiance à un PID obsolète. Un enregistrement durable
de consommation empêche également la relecture lorsque la publication finale de l'acquittement échoue.
Ces enregistrements privés protègent contre les accès concurrents accidentels et les récupérations interrompues ;
ce ne sont pas des attestations contre un autre processus disposant du même UID de système de fichiers.

Un échec de démarrage nécessite un nouveau plan et de nouvelles preuves natives. Un environnement d'exécution plus ancien
dépourvu de ce contrat de récupération ne peut être restauré qu'après qu'un remplacement a
effectué un arrêt véritablement propre. Ne promettez pas un retour arrière inconditionnel vers un ancien binaire
après un autre plantage du propriétaire. L'adoption automatique des processus orphelins n'est pas
implémentée.

Consultez [prérequis, première transition et récupération](./backend-handoff.md).

## Mises à jour du runtime local {#local-runtime-updates}

`omnitron runtime` gère la vérification des artefacts natifs. `omnitron runtime update`
gère une transition vérifiée de la supervision locale, de Console et des stacks enregistrées.

| Commande | Résultat |
| --- | --- |
| `omnitron runtime verify <directory>` | Vérifie les fichiers scellés, les liens, les bits d'exécution et la compatibilité hôte sans exécuter le candidat |
| `omnitron runtime update prepare <runtime>` | Installe le candidat vérifié et enregistre l'installation actuelle, les sélections de stacks, l'infrastructure et le plan de récupération |
| `omnitron runtime update apply <digest>` | Revérifie et applique une seule fois ce plan SHA-256 exact |
| `omnitron runtime update status [digest]` | Lit le reçu durable hors ligne. Fournir un condensat vérifie également le candidat installé. |
| `omnitron runtime update reconcile <digest>` | Accepte un candidat en service entièrement observé sans arrêter, démarrer ni rejouer d'opération |
| `omnitron runtime update recover <digest>` | Libère une admission interrompue avant l'arrêt, ou restaure et inspecte l'installation précédente après une transition de processus |

Pour suivre la progression d'une mise à jour locale, exécutez `omnitron runtime update status`.
Les agents peuvent utiliser `omnitron --json runtime update status --journal`
pour lire le reçu même lorsque le démon est arrêté ou que le candidat est indisponible.
`receipt.phaseEnteredAt` enregistre la première fois que l'outil de mise à jour est entré dans chaque phase.
Pour obtenir un chemin exécutable vérifié, demandez `omnitron --json runtime update status <digest>`.

Exécutez Xec depuis une copie de travail Omnitron propre pour préparer la mise à jour.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Examinez le périmètre renvoyé, les conditions de disponibilité et les limites de récupération avant
de l'appliquer. `pnpm exec xec update local-sync --review <digest>` effectue la
transition et peut redémarrer les applications listées. Inspectez
`pnpm exec xec update local-sync --status` après une réponse interrompue ; ne
répétez pas une opération incertaine. Si le candidat sert déjà l'état
vérifié, utilisez `pnpm exec xec update local-sync --review <digest> --reconcile`.
La restauration utilise `pnpm exec xec update local-sync --review <digest> --rollback`.
Le répertoire de cache doit être privé à l'utilisateur courant. Xec réutilise un runtime
vérifié pour le même commit et le même producteur Node natif ; une copie de travail modifiée nécessite
une nouvelle préparation. Dans la copie de travail de développement, il découvre également le build
de release local terminé pour ce commit, cette plateforme, cette architecture et cette version de Node exacts.
Les octets sont vérifiés localement avant utilisation, sans autre build, copie d'archive ni
requête CI. Un artefact sélectionné invalide échoue à la vérification au lieu de se rabattre
silencieusement sur un autre build. La préparation n'active pas le runtime.

**À partir d'Omnitron 0.4.13 :** la préparation de l'hôte conserve la preuve de système
de fichiers locale au processus de sa cible vérifiée. La réutilisation vérifie l'identité, les permissions,
la propriété et l'heure de modification de chaque entrée sans relire le même contenu. Un fichier,
un lien ou un manifeste modifié invalide cette preuve ; restaurer les anciens octets ne peut pas la rétablir.
Un nouveau processus ou une copie distincte effectue sa vérification indépendamment. Un chemin sérialisé et un
SHA-256 n'autorisent jamais à ignorer la vérification.

L'empaquetage copie jusqu'à quatre paquets indépendants simultanément. L'installation vide les tampons
d'un maximum de 16 fichiers ordinaires à la fois, puis des répertoires après leurs descendants. Chaque
phase attend ses E/S admises avant de renvoyer un échec, et l'installation
n'est publiée qu'après la réussite de la vérification et de la durabilité. Ces limites réduisent
le travail séquentiel sans modifier l'admission des sauvegardes, de l'état actif ou des retours arrière.

Dans les builds du dépôt Omnitron contenant `1ffcb13c`, `local-stage` renvoie le
reçu d'installation dès que le runtime scellé est installé. `local-sync`
renvoie le plan préparé pour examen. Un processus séparé récupère le répertoire
de build temporaire. Conservez le même `OMNITRON_DEV_CACHE` lors de l'inspection du nettoyage.

Exécutez `pnpm exec xec update local-cleanup --status` pour voir chaque espace de travail
enregistré, sa dernière tentative de suppression et toute erreur éventuelle. Après une interruption, exécutez
`pnpm exec xec update local-cleanup` pour reprendre. Le worker vérifie l'identité du répertoire
et le verrou de build avant la suppression. Le runtime installé et le reçu de mise à jour
restent disponibles tout au long du nettoyage.

La préparation est en lecture seule vis-à-vis des tâches en cours. Son plan nomme précisément les
tentatives de sauvegarde détenues localement que l'application de la mise à jour peut annuler. Les restaurations,
les résultats inconnus et les opérations sans propriété locale confirmée bloquent toujours
l'admission ; ils ne sont jamais traités comme des annulations réussies.

L'état de santé de l'application préparée reste le seuil d'acceptation jusqu'à la vérification
finale. Lors de `apply`, un état de santé dégradé est refusé avant toute admission ou modification de
processus ; le plan examiné n'est pas remplacé par une base de référence plus faible. Une amélioration
seule préserve le condensat. Les autres changements, notamment la génération d'application, la
configuration, les rôles et l'infrastructure, nécessitent toujours les vérifications existantes.
Cela ne rend pas une rotation de worker compatible avec un plan antérieur. Consultez les
[limites d'implémentation et d'activation](./backend-handoff.md#choose-the-update-mechanism).

L'instantané de redémarrage privé conserve son condensat d'intégrité complet. La comparaison de son
intention de redémarrage n'exclut que les horodatages `loadedAt` du projet, de sorte que le rechargement de
définitions identiques n'invalide pas un plan. La configuration, l'ordre de lancement, l'environnement,
les sélections de release et les identités de propriétaire/inventaire restent liés.

L'acceptation finale observe les rôles, les applications, l'état de santé, les surveillances de sources,
les définitions de lancement conservées, Console et les conteneurs natifs dans un délai global de 15 minutes.
Un démarrage ou une observation de disponibilité explicitement en attente peut se stabiliser dans ce
délai. Une intention modifiée ou une propriété étrangère entraîne un refus immédiat. Une lecture perdue ou
une observation expirée enregistre `recovery-required` sans retirer automatiquement un
candidat potentiellement sain. Inspectez le reçu et réconciliez l'état complet
en service, ou demandez une récupération ; aucune des deux opérations ne répète un démarrage incertain.

Une CLI compilée avec `af43c7e3` signale le délai expiré dans `details.timeoutMs`.
Lorsqu'un sous-système a fourni une observation en attente, `details.lastObservation`
identifie son étape, sa raison et tout PID signalé. La même raison apparaît dans
`receipt.error` lorsque vous inspectez la mise à jour hors ligne. Une observation `console`
peut identifier une publication Console en attente. Une observation `applications` peut
nommer l'application qui attend une nouvelle génération de processus.

L'application du condensat examiné enregistre d'abord `draining`. Dans les builds contenant
`d52ccdde`, un plan avec `consolePublication` alloue le nouveau conteneur nginx
pendant que Console et les applications actuelles sont en service. Son identifiant natif, son port, sa
configuration et son build monté doivent correspondre au plan. Le reçu enregistre le début et la fin de
l'allocation dans `consoleAllocation.target`. Une fois que l'ancienne
Console libère son adresse, le contrôleur démarre ce même conteneur et lit
son marqueur de build via HTTP. Une réponse Docker perdue est réconciliée avec l'identifiant enregistré.

Sur une instance macOS exécutant `d52ccdde`, launchd peut terminer l'arrêt du service
alors que son conteneur nginx d'origine détient toujours le nom et le port de Console. Dans
ce cas, la mise à jour signale `The canonical Console belongs to another
allocation` et suspend le démarrage des applications. La même erreur peut bloquer la récupération
sur ce build. Inspectez l'identifiant d'origine dans `plan.consolePublication.containerId`,
le reçu d'allocation et le build servi via HTTP avant de planifier une
récupération assistée par l'opérateur. Préservez le conteneur existant et sa configuration
jusqu'à ce que l'identité en service ait été établie.

Le coordinateur compilé avec `d1068168` vérifie quel conteneur détient le
nom public après l'arrêt supervisé. Il libère le prédécesseur examiné
par son identifiant Docker complet avant de démarrer le contrôleur sélectionné. Si Docker perd
la réponse, la récupération observe cet identifiant à l'aide du même reçu de retrait. Un
autre conteneur associé au nom public bloque l'opération. La revérification d'une allocation
prête préserve l'heure à laquelle elle est devenue prête pour la première fois.

Lors de l'admission, le contrôleur met en pause les nouvelles sauvegardes et peut annuler les tentatives
inachevées listées dans le plan. Une tentative déjà terminée est observée sans
être rejouée. Le contrôleur
exige ensuite un nouveau certificat de récupération et une intention de redémarrage inchangée
avant d'arrêter tout processus. Une nouvelle tentative de sauvegarde ou une révision active modifiée
nécessite un nouvel examen. Le contrôleur en service annonce
`runtimeRestartAdmissionProtocol: 1` pour ce contrat d'admission.

La pause survit au remplacement du backend : le nouveau contrôleur lit le même reçu de mise à jour
natif avant de restaurer les planifications et d'admettre les effets de sauvegarde. Les planifications
enregistrées reprennent une fois que `accepted`, `rolled-back` ou `aborted` est persisté, même
si la réponse de la CLI a été perdue. Pendant le maintien de la pause, un unique observateur délimité revérifie le
reçu après une seconde. Il n'efface jamais les revendications de sauvegarde inconnues ni ne réécrit les
planifications de l'opérateur. `omnitron backup schedules` signale la pause ; son champ JSON
`admission` inclut le condensat/la phase de mise à jour ou une raison `unconfirmed` si
la preuve est manquante ou invalide.

Si l'admission échoue avant l'arrêt, la mise à jour libère sa propre pause et enregistre
`aborted` ; les applications continuent sans redémarrage de retour arrière. Un acquittement de libération
perdu laisse `draining` dans le reçu. La récupération de cette phase libère uniquement
l'admission du même plan, sans arrêter ni restaurer les applications.
`omnitron backend status` continue de signaler toute activité et tout élément bloquant la récupération.

Le backend de retour arrière doit également prendre en charge le démarrage vérifié des stacks, à moins que chaque stack
ne dispose déjà de l'examen exact enregistré de préservation de l'infrastructure. L'installation d'un nouveau
candidat n'ajoute pas cette capacité au runtime précédent. Pour une installation plus ancienne,
vérifiez d'abord une transition du backend seul avec
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Une fois cette transition examinée et activée, préparez à nouveau `local-sync`.
L'étape du backend seul préserve le propriétaire et les applications ; le plan local suivant
couvre leur redémarrage et conserve le backend mis à niveau pour le retour arrière du propriétaire.
Consultez le [transfert de backend](./backend-handoff.md) pour son périmètre et son contrat de récupération.

Les vérificateurs programmatiques importent `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` ou
`runtimeDigestRecord` depuis `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` renvoie une vérification `assertUnchanged()` pour un instantané de système
de fichiers vérifié (`RuntimeArtifact`). Un instantané modifié invalide la
preuve ; il ne constitue pas une autorisation durable d'exécuter ou d'activer.

## Suivre un déploiement {#trace-a-deployment}

Ouvrez **Projets → Déploiements** et sélectionnez la pile cible. Faites correspondre l'identifiant de version et le destinataire à l'opération que vous suivez. Un transfert terminé confirme uniquement la livraison. Vérifiez le lancement et l'état de santé de chaque génération avant de fermer la fenêtre.

| Étape | Commande et éléments de preuve |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` écrit une définition de pipeline pour l'émetteur choisi ainsi que les commits épinglés du projet et du framework. Examinez son fichier de sortie avant de l'enregistrer. |
| Inspection | `omnitron pipeline show <id>` lit une définition enregistrée, y compris les variables d'environnement. Gardez la sortie confidentielle. Utilisez `omnitron pipeline status <runId>` pour une exécution. |
| Vérifier la copie de reprise | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` vérifie la copie PostgreSQL et MinIO arrêtée sur les nœuds enregistrés. |
| Répéter une migration | `omnitron stack prepare-rehearsal <project> <stack> <release>` utilise l'exécution de vérification physique. Ensuite, `omnitron stack rehearse-migrations <project> <stack> <release>` exécute le registre d'applications examiné sur cette copie privée. |
| Tester un retour arrière après écritures | `omnitron stack plan-recovery <project> <stack> <release>` produit une définition liée à la version de retour, au commit de sonde et au nœud QA. Son étape QA exécute `omnitron pipeline qualify-recovery` avec le vérificateur et l'entrée épinglés. |
| Vérifier l'admission | `omnitron stack check-release <project> <stack> <release>` indique si la cible accepte cette version. Examinez ses facteurs bloquants avant d'arrêter quoi que ce soit. |

### Récupérer une réponse perdue {#recover-a-lost-reply}

Inspectez d'abord l'exécution d'origine avec `omnitron pipeline reconcile <runId>`. La réconciliation lit les accusés de réception. Une réponse manquante ne permet pas à elle seule de savoir si le destinataire a déjà agi.

- Pour une version sélectionnée, **confirmez les générations en cours d'exécution** avec `omnitron stack confirm-start <project> <stack>`. Fournissez le `--release`, le condensat `--manifest` et le `--node-id` d'origine. Cela vérifie les applications en cours d'exécution sans lancer une autre copie.
- Pour un arrêt complet, **confirmez l'opération d'origine** avec `omnitron stack confirm-stop <project> <stack>`. Faites correspondre `--operation`, `--source-node` et `--source-host` à l'arrêt examiné.
- Pour une mise à jour locale interrompue, `omnitron runtime update resume-apps <digest> <project> <stack>` donne un aperçu des applications ignorées après l'échec d'un prérequis. Vérifiez la liste proposée avant de fournir `--review`.

### Inspecter une installation interrompue {#inspect-an-interrupted-installation}

Pour une étape passive interrompue, utilisez `omnitron fleet rollout inspect-stage-fence <node>` avec un inspecteur qualifié. La commande administrateur Linux correspondante est `omnitron service inspect-stage-fence`. Conservez l'observation et vérifiez les preuves liées à l'hôte et au redémarrage avant d'utiliser `omnitron fleet rollout recover-stage-fence` ou son équivalent local `omnitron service recover-stage-fence`.

`omnitron service recover-installation` examine un programme d'installation arrêté de manière anormale et son bail. Ne retirez que le bail examiné sur l'instance enregistrée. L'étape interne `omnitron fleet retain-bundles` appartient au flux géré. Conservez son accusé de réception avec l'exécution.

## Cycle de vie du démon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Démarre le démon en arrière-plan. Détecte automatiquement `omnitron.config.ts` dans le répertoire de travail courant ou dans tout répertoire parent.

| Option | Effet |
| ---------------------------- | ----------------------------------------------------- |
| `-c, --config <path>` | Chemin explicite vers `omnitron.config.ts` |
| `-p, --project <name>` | Nom du projet initial (par défaut : détection automatique depuis le répertoire courant) |
| `-f, --foreground` | Exécute le démon rattaché au terminal ou au superviseur |
| `--no-infra` | Ignore le provisionnement de l'infrastructure Docker |
| `--no-watch` | Désactive la surveillance de fichiers à l'échelle du démon |
| `--master` | Premier lancement : configure en tant que maître dans un cluster |
| `--slave [host:port]` | Premier lancement : configure en tant qu'esclave ; adresse du maître facultative |
| `--webapp` / `--no-webapp` | Active ou désactive le démarrage automatique de l'interface Console |

Le démarrage au premier plan rend le contrôle au cycle de vie du démon, et non au gestionnaire de sortie de la CLI. Le processus continue de servir les appels RPC après l'initialisation ; Titan gère son arrêt. Si le démon est déjà en cours d'exécution, une autre commande `up --foreground` signale cet état et se termine sans démarrer un second contrôleur.

### `omnitron down` {#omnitron-down}

Arrête le démon — arrête proprement chaque projet géré, chaque pile et chaque conteneur d'infrastructure appartenant à cette installation autonome. Prend en charge l'option globale `--json` et quitte avec un code de retour non nul si l'arrêt échoue ou si le démon est inaccessible.

### `omnitron release preflight` {#omnitron-release-preflight}

Inspecte la disponibilité des outils de build, la capacité configurée des builders, les tâches actives et en file d'attente, ainsi que la prise en charge de la publication vers le stockage partagé. Prend en charge `--json` pour les portes d'intégration continue ou de pipeline.

### `omnitron release builds [project]` {#omnitron-release-builds}

Liste les tâches de build du contrôleur, éventuellement restreintes à un `[project]` enregistré. Prend en charge `--json` pour les clients d'agent ou de CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Lit une tâche de build unique par identifiant, y compris ses portes, sa progression et sa dernière erreur. Passez `--follow` pour observer les transitions de phase jusqu'à ce que la tâche se stabilise ; prend en charge `--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Annule une tâche de build en file d'attente ou en cours d'exécution par identifiant sans perturber les emplacements détenus par d'autres projets. Prend en charge `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Lit la décision d'admission de déploiement pour une pile locale ou distante à l'aide de la même méthode en lecture seule que la boîte de dialogue de déploiement de la Console. Prend en charge `--json` et quitte avec un code de retour non nul en cas de refus.

| Option | Effet |
| --- | --- |
| `--infrastructure <mode>` | `preserve` : examine un redémarrage d'application sur le même propriétaire et des conteneurs conservés |
| `--prepared <digest>` | Revérifie une source de remplacement préparée exacte |
| `--recovery-release <id>` | Examine une version de retour qualifiée pour les écritures sur le schéma migré |
| `--recovery-run <uuid>` | Identifiant d'exécution de qualification natif pour la version de reprise |
| `--recovery-probe <commit>` | Commit Git complet de la sonde de reprise d'application qualifiée |
| `--first-write` | Inspecte les applications supervisées et l'admission en première écriture pour une migration additive |
| `--verify-run <uuid>` | Relit une copie physique fermée native lors de l'inspection en première écriture |

### `omnitron ping` {#omnitron-ping}

Vérifie si le démon répond sur son socket. Un code de sortie `0` signifie qu'il est joignable ; un code non nul signifie que le démon est arrêté ou inaccessible. Prend en charge `--json`.

### `omnitron kill` {#omnitron-kill}

Tue de force le processus du démon local lorsque `omnitron down` ne répond pas. N'effectue pas de drainage propre des applications ; inspectez ensuite les processus en cours d'exécution et les accusés de réception du propriétaire.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Enregistre les processus de la plateforme auprès du système d'exploitation. En mode résident, le propriétaire maintient les applications en cours d'exécution tandis que le gardien indépendant supervise le backend. En mode couplé, le démon possède également les processus applicatifs, de sorte que sa défaillance peut les interrompre. La supervision par le système d'exploitation et la supervision des applications ont des responsabilités distinctes.

| Commande | Effet |
| ------- | ------ |
| `omnitron service install` | Enregistre la supervision par le système d'exploitation ; le mode résident exige que le backend et le propriétaire soient arrêtés |
| `omnitron service install --prepare` | Prépare les définitions de service indépendantes du propriétaire et du backend sans arrêter les processus |
| `omnitron service install --prepare --owner-runtime <sha256>` | Prépare une version installée du propriétaire séparément du gardien/backend sélectionné |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Le compte de service Linux dédié publie son enregistrement de supervision vérifié et conserve le prédécesseur. |
| `omnitron service system-pair <action>` | L'administrateur hôte examine, installe ou démarre la paire systemd dédiée. L'installation et le démarrage exigent la révision exacte. |
| `omnitron service uninstall` | Arrête le démon supervisé et supprime le service |
| `omnitron service status` | Indique si le système d'exploitation supervise le service et ce qu'il signale |

Par défaut, la préparation assigne les deux rôles au runtime scellé sélectionné. `--owner-runtime` sélectionne un autre propriétaire déjà installé et vérifié par son SHA-256 complet. Son exécutable natif et ses capacités déclarées doivent satisfaire le backend sélectionné. Installez avec le même hachage de propriétaire, le hachage de backend sélectionné et la même portée de service après l'arrêt examiné. Répétez `service install --prepare` à l'arrêt pour examiner différents rôles installés. Le plan enregistré doit toujours appartenir à la même instance, au même répertoire d'exécution, à la même portée et aux mêmes services natifs ; son environnement privé validé est conservé à l'identique, y compris les secrets absents du shell courant. Des enregistrements sauvegardés invalides refusent la préparation. L'installation maintient une correspondance stricte des rôles sous le verrou d'opération du runtime et exige des processus arrêtés ainsi que des services natifs au repos ; l'absence de PID ne suffit pas à elle seule. Elle n'arrête pas les services, ne choisit pas de solution de repli et ne met pas automatiquement à niveau les capacités d'un ancien propriétaire. Les mises à jour du backend uniquement utilisent `backend upgrade` et conservent le propriétaire actuel.

| Plateforme | Ce qui est écrit |
| -------- | --------------- |
| macOS | LaunchAgent dans `~/Library/LaunchAgents/dev.omnitron.daemon.plist` |
| Linux | Unité utilisateur systemd dans `~/.config/systemd/user/omnitron-daemon.service` |

**Les redémarrages ne surviennent qu'en cas de plantage**, de sorte que `up` et `down` conservent leur signification d'origine. Un `omnitron down` propre quitte avec le code 0 et reste arrêté ; un plantage ou un `SIGKILL` quitte anormalement et provoque un relancement (`KeepAlive={SuccessfulExit:false}` sous launchd, `Restart=on-failure` sous systemd). L'installation du service ne vous prive pas de `down`.

En mode couplé, le superviseur exécute le même fichier `daemon-entry.js` que celui forké par `omnitron up` — un seul chemin de code de démon avec deux lanceurs — et ce point d'entrée détient un verrou PID d'instance unique, si bien que les deux ne peuvent jamais s'exécuter simultanément.

## SDK de développement {#development-sdk}

À partir d'Omnitron 0.4.9, le démarrage ou le redémarrage d'une application source actualise
ses contextes esbuild existants avant le lancement. Une installation de paquet réparée est
résolue de nouveau même lorsque les fichiers source de l'application n'ont pas changé. La CLI et le RPC
ne signalent un succès que pour les applications confirmées en ligne ; inspectez un lancement échoué ou
en cours avant de réessayer.

| Commande | Résultat |
| --- | --- |
| `omnitron sdk init` | Prépare le hook pnpm de l'espace de travail consommateur et le fichier de verrouillage de distribution |
| `omnitron sdk dev [checkout]` | Sélectionne un SDK local et le surveille ; `--stack <name>` active l'actualisation des applications locales surveillées |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Compile le SDK, démarre un arbre de travail local arrêté sur une infrastructure examinée et poursuit la surveillance. Ajoutez `--no-watch` pour une exécution unique. |
| `omnitron sdk status [--stack <name>]` | Vérifie les importations et affiche la source active. Pour une pile, compare ses sorties SDK et les générations de propriétaires actuelles avec les reçus d'actualisation enregistrés. Prend en charge l'option globale `--json`. |
| `omnitron sdk prepare [checkout] --check` | Détermine si la prochaine sélection de développement nécessite un instantané de récupération. Omettez `--check` pour le conserver pendant que les consommateurs sont en service. |
| `omnitron sdk reconcile --stack <name> --check` | Inspecte un lancement SDK enregistré par rapport au propriétaire. Omettez `--check` pour confirmer un lancement acquitté. |
| `omnitron sdk adopt --stack <name> --check` | Avec les consommateurs arrêtés, examine les fichiers actuels. `--review <digest>` accepte l'état examiné et conserve la tentative incertaine précédente dans l'historique. |
| `omnitron sdk registry` | Restaure l'installation figée du registre |
| `omnitron sdk vendored` | Restaure les archives SDK validées dans le dépôt et vérifie l'intégrité de leur fichier de verrouillage, les fichiers installés et les paquets transitifs |
| `omnitron sdk recover [--stack <name>]` | Restaure les octets SDK conservés et les liaisons de dépendances sans recompiler ni installer |

Chaque commande accepte `--project-dir <path>`. La sélection du développeur est locale à la machine.
L'observateur s'exécute au premier plan de `sdk dev` ; enregistrer la sélection ne
crée pas d'observateur en arrière-plan. Laissez cette commande en cours d'exécution ou relancez-la après sa fermeture.

`recover` nécessite une transition conservée avec une propriété des fichiers vérifiée et des
applications source arrêtées. Avec `--stack`, il vérifie également la pile locale nommée. Il
refuse d'écraser des modifications non liées ou des sorties dont la propriété n'a pas été enregistrée
avant une compilation ou une installation interrompue. La récupération restaure les octets et les liaisons ; elle
ne redémarre pas les applications ni ne certifie leur disponibilité. Inspectez `sdk status`
et l'état examiné de la pile avant de reprendre le travail.

À partir d'Omnitron 0.4.9, `sdk status` vérifie également les entrées de build Turbo
actuelles, le producteur Node natif et les empreintes de sortie. Il ne signale un build à jour que
lorsqu'ils correspondent au point de contrôle de build enregistré. Des sources ou dépendances modifiées, un
build incomplet ou un point de contrôle plus ancien nécessitent `sdk dev` pour recompiler ; l'inspection
n'installe, ne compile et ne redémarre jamais les applications.

La surveillance du SDK utilise Xec Loader pour l'observation du système de fichiers. À partir d'Omnitron 0.4.9, les répertoires surveillés et les fichiers partagés suivent le graphe de tâches Turbo ; les entrées Turbo déterminent si une modification nécessite un build. Déclarez les entrées de build dans Turbo, y compris les générateurs et la configuration partagée. Les racines de surveillance non prises en charge ou non bornées produisent une erreur explicite. Les enregistrements atomiques sont détectés, les modifications sont fusionnées et les éditions effectuées pendant un build sont traitées par la suite. Les sorties générées et les dépendances installées ne déclenchent pas de boucle de recompilation. L'annulation ferme les observateurs et attend la fin du build actif.
Consultez [développement SDK local et déploiements de registre](./releases.md#local-sdk-development-and-registry-deployments).

## Gestion de projets {#project-management}

Un *projet* est un dépôt unique contenant plusieurs piles nommées. Enregistrez le dépôt
une seule fois ; les configurations des sous-répertoires fournissent des piles à ce propriétaire. Consultez
[projets et piles](./projects.md) pour la composition et la consolidation sûre.

| Commande | Effet |
| ------- | ------ |
| `omnitron project add <name> <path>` | Enregistre un dépôt une seule fois |
| `omnitron project configuration list <project>` | Liste les sources de configuration détenues |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Importe chaque pile source ; l'option `--registration` préserve un espace de noms plus ancien |
| `omnitron project configuration detach <project> <name>` | Restaure une source importée en tant qu'enregistrement autonome sans redémarrer les applications |
| `omnitron project topology` (projet optionnel, `--stack <name>`) | Dépendances configurées et avertissements de couverture ; prend en charge l'option globale `--json` |
| `omnitron project list` (alias `proj list`) | Liste les projets enregistrés |
| `omnitron project remove <name>` | Désenregistre le projet (ne supprime pas les fichiers) |
| `omnitron project scan` | Analyse les amorçages d'applications et signale leurs exigences d'infrastructure |

Alias : `omnitron proj` fonctionne de la même manière que `omnitron project`.

## Gestion des stacks {#stack-management}

Une *stack* est un environnement nommé au sein d'un projet (valeurs
typiques : `dev`, `staging`, `prod`). Les stacks délimitent les déploiements et
l'infrastructure à un sous-ensemble des applications du projet.

| Commande | Effet |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Toutes les stacks de tous les projets (filtrez avec `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Créer une nouvelle stack (`-t, --type local\|remote\|cluster`, par défaut `local` ; `-a, --apps` noms séparés par des virgules ou `all`, par défaut `all`) |
| `omnitron stack delete <project> <stack>` | Supprimer une stack |
| `omnitron stack status <project> <stack>` | État par application au sein de la stack |
| `omnitron stack progress <project> [stack]` | Dernière observation de transfert distant par stack, nœud et application, incluant son identifiant d'opération et tout identifiant de release |
| `omnitron stack diagnose <project> <stack>` | Vérifications préalables en lecture seule et modifications planifiées avant le démarrage |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | Aperçu ou confirmation administrateur des [observations de conteneurs préservés](#revalidate-local). Laisse les applications arrêtées ou en cours d'exécution telles quelles. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--review <digest>]` | Aperçu ou confirmation administrateur d'un [rechargement Lua de passerelle locale](#reload-local-gateway) sur une stack locale en cours d'exécution issue de l'arbre de travail avec des conteneurs préservés. |
| `omnitron stack prepare-release <project> <stack> <release>` | Récupérer une release manquante depuis le dépôt configuré, vérifier l'admission sur la cible et préparer les archives sur une stack locale |
| `omnitron stack start <project> <stack> [--release <id>]` | Démarrer la stack. Une release explicite devient la sélection locale durable. Les démarrages suivants la réutilisent. |
| `omnitron stack start <project> <stack> --working-tree` | Démarrer une stack locale arrêtée à partir de sa source enregistrée et effacer sa sélection de release. Les stacks uniquement basées sur des releases refusent cette option. |
| `omnitron stack resume <project> <stack>` | Reprendre la release conservée sur les nœuds lors d'un arrêt confirmé du cluster. Les résultats partiels et non confirmés se terminent avec un code de sortie non nul. Inspectez chaque nœud dans la sortie `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--dry-run] [--review <digest>]` | Inspecter chaque cible avec `--dry-run`. Le comportement par défaut arrête les applications et les conteneurs en conservant les volumes. Ajoutez `--keep-infrastructure` pour arrêter les applications tout en préservant les conteneurs et leur propriété. Utilisez le même mode et le même digest pour l'exécution. |
| `omnitron stack runtime <project> <stack>` | Afficher les détails d'exécution (conteneurs, ports) |

Un arrêt de maintenance limité aux applications désactive également la reprise
automatique des applications et préserve la release sélectionnée. Un redémarrage
du backend ou du propriétaire ne la relance pas ; utilisez explicitement
`stack start`. Les deux modes d'arrêt partagent les mêmes permissions, la même
revue, la même barrière d'exécution et les mêmes reçus par nœud. Un nœud distant
hérité qui ne peut pas confirmer la rétention bloque la préparation au lieu de
recevoir un repli destructif. Consultez
[arrêts confirmés de stack](./projects.md#confirmed-stack-stops).

### Après un redémarrage Docker local {#revalidate-local}

Si les mêmes conteneurs sont à nouveau sains mais que leur génération observée
a changé, un administrateur peut examiner les preuves sur le backend en cours
d'exécution. Cela nécessite une stack locale enregistrée qui possède sa propre
infrastructure, une allocation conservée et une approbation de démarrage en mode
préservation existante.

```bash
omnitron --json stack revalidate sample dev
```

Comparez le projet, la stack, les identifiants de conteneurs et les
modifications dans l'aperçu. Inspectez `data.launch` avant de décider de
confirmer.

| Ce qui a changé | `data.launch` | Effet de la confirmation |
| --- | --- | --- |
| L'approbation correspond toujours | `unchanged` | L'approbation de lancement enregistrée reste active. |
| Seule l'observation native diffère | `renew` | Omnitron renouvelle l'approbation à l'aide de cette observation. |
| Le lancement précédent ne peut pas être reproduit à partir des nouvelles preuves | `separate-review-required` | La surveillance reçoit la nouvelle observation. Le lancement enregistré reste inchangé. |

Si le démarrage nécessite sa propre revue, inspectez-le avec
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Pour confirmer, transmettez le `data.digest` exact à
`omnitron stack revalidate sample dev --review <digest>`. Cela inspecte à
nouveau les conteneurs. Un conteneur de remplacement ou une modification de
propriétaire, de configuration ou de liaison d'entrée bloque la confirmation.
Aucune des deux étapes ne démarre les applications, ne provisionne de
conteneurs, ne sélectionne de release ni n'exécute de migrations.

### Recharger un module Lua de passerelle locale {#reload-local-gateway}

Sur une stack locale issue de l'arbre de travail en cours d'exécution, détenue
de manière indépendante et disposant d'un conteneur de passerelle préservé, un
administrateur peut examiner et recharger un unique fichier `lua/*.lua` existant
(mode `0644`) modifié entre deux commits Git distincts de 40 caractères, sans
arrêter les applications ni remplacer le conteneur.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

L'aperçu lit les deux commits depuis les objets Git locaux, vérifie que HEAD,
l'index Git et les fichiers montés en direct correspondent à `--to`, valide les
quatre montages en lecture seule de la passerelle (`nginx.conf`,
`docker-entrypoint.sh`, `maintenance.html`, `lua`), et retourne
`operation: "reload"` (ou `"adopt"` lorsqu'un rechargement précédemment confirmé
attend seulement une réconciliation du moniteur) accompagné d'un `digest`
SHA-256 de 64 caractères. Confirmez avec `--review <digest>` :

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Le rechargement teste la configuration OpenResty, enregistre un reçu d'intention
privé sous `~/.omnitron/gateway-reloads/<container-id>/checkout.json`, envoie un
signal `HUP`, attend les processus workers de remplacement sous le même
processus maître et ne renouvelle l'approbation de démarrage enregistrée que
lorsque `launch` vaut `renew`. Si l'accusé de réception RPC est perdu pendant la
confirmation, la CLI se termine avec un code de sortie non nul et
`outcome: "unknown"`, et ne réessaie pas automatiquement ; inspectez la stack
et relancez l'aperçu avant d'entreprendre une autre action.

### Redémarrer avec une infrastructure préservée {#restart-with-preserved-infrastructure}

Pour une release conservée, inspectez le démarrage avec préservation avant
l'exécution :

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Après l'arrêt examiné, utilisez le digest retourné pour ce démarrage exact :

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Le démarrage avec préservation revérifie l'admission de la release et les
preuves natives de l'infrastructure. Il ignore le provisionnement, la
configuration initiale, les migrations, les téléversements statiques et le
provisionnement d'environnement ; toute discordance refuse le démarrage. Une
modification du runtime ou du chemin installé peut invalider le digest
précédent, nécessitant une nouvelle revue.

`stack stop --keep-infrastructure` sélectionne durablement la politique de
préservation. Un simple démarrage ou un démarrage automatique ne peut pas la
remplacer silencieusement par une réconciliation. L'option explicite
`--infrastructure reconcile` constitue une opération distincte de
provisionnement, de configuration et de migration soumise à revue. Consultez
[propriété de l'infrastructure](./infrastructure.md#infrastructure-ownership)
pour la délimitation des responsabilités.

Avant un premier démarrage ou après avoir modifié un environnement :

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Le même rapport apparaît sous **Stacks → Diagnose** dans Console. Le format JSON
inclut `checkedAt`, `durationMs`, `status`, les vérifications structurées
`checks` et la couverture explicite `deferred`. Le code de sortie `0` signifie
que les vérifications préalables ont réussi, éventuellement avec des créations
ou téléchargements planifiés ; `1` signifie que des éléments bloquants ont été
détectés ; `2` signifie que les preuves sont incomplètes ou que la requête a
échoué. Une vérification préalable réussie ne certifie ni les migrations de base
de données ni le démarrage des applications. Aucun provisionnement ni aucune
migration n'est effectué.

Les vérifications Docker locales incluent la propriété déclarée des conteneurs,
les changements de spécification, l'état de santé, la disponibilité des images
et des volumes nommés, les montages de liaison (bind mounts) et les conflits de
ports sur l'hôte. Les vérifications sur les hôtes cibles distants restent
explicitement incomplètes ; `infra inspect` et `node check` fournissent des
preuves complémentaires. La configuration du projet correspond à la
configuration chargée par le démon ; rechargez-la après avoir modifié les
fichiers de configuration du projet.

### Déplacer une stack arrêtée vers un nœud examiné {#move-a-stopped-stack}

| Commande | Ce que cela établit |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Capturer des déclarations de déploiement portables sur la machine de compilation qualifiée. |
| `omnitron stack review-host-bindings <project> <stack>` | Lire la configuration publique de l'hôte et les digests d'unités pour la release et le destinataire. |
| `omnitron host-config attest <profile>` et `omnitron host-config receive <ticket>` | Attester une configuration privée installée et autoriser une installation passive à durée limitée sur le destinataire Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Installer les configurations d'hôte examinées à l'aide du ticket du destinataire. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Vérifier les sous-adresses Monero mainnet émises par rapport à un portefeuille à l'aide d'empreintes salées lues depuis l'entrée standard. |
| `omnitron stack select-placement <project> <stack>` | Examiner la release et le destinataire d'une stack arrêtée. Transmettre le digest retourné à `--review` enregistre ce placement. |

Une décision de placement identifie la destination. Vérifiez la santé de
l'exécution et les données applicatives après le lancement.
[Cycle de vie des releases](./releases.md)

## Cycle de vie des applications {#app-lifecycle}

`omnitron watch` contrôle l'observation des sources pour une application. Utilisez `omnitron watch status <app>` pour inspecter son enregistrement, `omnitron watch suspend <app>` pour le suspendre pendant que le processus s'exécute, et `omnitron watch resume <app> <receipt>` pour rétablir cet enregistrement en vue des modifications futures.

Ces commandes acceptent un argument `[app]`. Sans application spécifiée, elles
agissent sur **toutes** les applications gérées.

`start`, `stop` et `restart` utilisent une sortie texte en version 0.4.9. Elles
rejettent `--json` et `OMNITRON_OUTPUT=json` avant de démarrer une action.
Utilisez `omnitron list --json` pour obtenir une observation structurée de
l'état résultant des applications.

| Commande | Effet |
| ------- | ------ |
| `omnitron start [app]` | Démarrer une application nommée via le démon en cours d'exécution. Un démarrage global peut également démarrer un démon arrêté. |
| `omnitron stop [app] [-f]` | Arrêter les applications sélectionnées. Passez `--force` pour demander un arrêt forcé. |
| `omnitron restart [app]` | Arrêt + démarrage |
| `omnitron reload [app]` | Recharger une application supervisée nommée, un processus enfant à la fois. Les applications classiques redémarrent. La commande groupée actuelle déclenche un redémarrage complet. |

Utilisez un nom d'application complet tel que `omnitron start project/test/api` ou `omnitron stop project/test/api` pour limiter la requête à un seul groupe de processus. Une application existante utilise sa définition de lancement enregistrée, y compris après un rechargement du projet. Un nom court partagé par deux stacks oblige l'opérateur à sélectionner le nom complet. Lorsqu'un handle enregistré est manquant, start et restart acceptent une déclaration provenant du projet et de la stack correspondants. Si un démarrage nommé ne parvient pas à joindre le démon, il se termine avec une erreur. Le démarrage du démon avec `omnitron up` peut également démarrer ses stacks configurées. Utilisez `omnitron stop all` pour cibler chaque application gérée. Ces opérations nécessitent un démon réactif. Les commandes start et stop signalent un échec de connexion par un code de sortie non nul. En version 0.4.9, restart peut retourner le code de sortie 0 après avoir signalé un démon indisponible ; confirmez l'état observé de l'application au lieu de vous fier uniquement à ce code de sortie. Si la connexion est interrompue après l'envoi de la requête, inspectez `omnitron list` avant de réessayer. Utilisez `omnitron down` pour un arrêt explicite du démon.

Un `stop` nommé contrôle le groupe de processus actuel ; il ne persiste **pas**
d'exclusion d'application dans une stack activée. Un démarrage ultérieur de la
stack ou une récupération au démarrage peut relancer cette application.
N'utilisez pas un reçu d'arrêt réussi comme une garantie qu'un port ou une
identité de charge de travail reste disponible pour un remplacement.
`stack stop` enregistre une intention durable pour **l'ensemble de la stack** ;
il ne remplace pas l'exclusion d'une seule application pendant que ses voisines
restent actives. Le
[contrat de propriétaire délimité](./backend-handoff.md#owner-compatibility)
fournit la barrière de plus bas niveau, mais le cycle de vie public par
application n'expose pas encore cette garantie.

## Informations {#information}

| Commande | Effet |
| -------- | ----- |
| `omnitron list` (alias `ls`) | Une ligne par application, puis une par processus de topologie |
| `omnitron status` | Vue d'ensemble du démon (applications, temps de fonctionnement, leader, infrastructure) |
| `omnitron config [--json]` | Afficher la configuration résolue de l'écosystème |
| `omnitron init [--force]` | Écrire un modèle de démarrage dans le répertoire courant. L'écrasement d'une configuration existante nécessite une confirmation ou l'option explicite `--force`. |
| `omnitron init --existing --check` | Prévisualiser les déclarations de framework et la configuration pour un paquet ou un espace de travail existant. |
| `omnitron init --existing` | Écrire une configuration d'application et de pile vide pour l'enregistrement. |

L'annulation de l'invite d'écrasement avec Ctrl+C préserve la configuration existante et quitte avec le statut `130`. Le remplacement non interactif nécessite `--force`. À partir d'Omnitron 0.4.15, `--automation`, `--database` et `--service` sélectionnent des capacités indépendantes pour un nouveau [projet de démarrage](./projects.md#choose-a-project). Pour les espaces de travail existants, suivez le [guide d'enregistrement](./projects.md#bring-an-existing-project).

**Lire les lignes enfants de `omnitron list`.** Chaque ligne indentée correspond à une entrée de la topologie de processus de l'application, et deux de ses colonnes expriment quelque chose qu'un simple nombre ne peut pas indiquer.

Une entrée de pool — qui déclare `instances > 1` — exécute plusieurs processus et la ligne affiche l'un de leurs PID ; elle affiche donc également son nombre de workers actifs : `transform (worker) ×2`. Lorsque ce nombre a dérivé par rapport à ce que déclare la topologie, il apparaît sous la forme `×1/2` en jaune ; `doctor` signale cette même dérive comme un constat.

`RST` affiche `-`, et non `0`, lorsque rien ne comptabilise les redémarrages de cette ligne. Le superviseur conserve un compteur de redémarrages par enfant, et un pool n'est pas un enfant du superviseur ; pour une ligne de pool, la réponse exacte est donc que ce n'est pas suivi. Afficher `0` rendrait « jamais redémarré » et « non comptabilisé » impossibles à distinguer.

`UPTIME` correspond au temps de fonctionnement du processus dont la ligne affiche le PID — et non à celui de l'application. Un enfant ayant redémarré il y a une heure sous une application active depuis une semaine affiche une heure.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

La commande utilise les mêmes collecteurs bornés que **System** dans la Console. Un nœud nommé est interrogé via le maillage authentifié. La sortie JSON inclut la cible, les mesures temporelles de collecte, l'exhaustivité et l'instantané complet. Inspectez `snapshot.unanswered` pour identifier les échecs par collecteur. Le code de sortie 1 indique une mesure indisponible, obsolète ou partielle, ou une horloge hôte trop en avance. Le JSON contient tout de même chaque mesure réussie.

Le démarrage d'une pile expose également son résultat en JSON. `outcome: "confirmed"` exige une pile en cours d'exécution, chaque application déclarée en ligne et aucune infrastructure ni aucun nœud manquant. Une réponse partielle inclut les ressources affectées et définit le code de sortie à 1. Un dépassement de délai de transport laisse le résultat non confirmé. Inspectez la pile et l'historique des déploiements avant de renouveler la requête.

## Surveillance {#monitoring}

Le mode résident utilise des services de propriétaire et de gardien de backend indépendants. Consultez [remplacement du backend](./backend-handoff.md#independent-os-supervision) pour la préparation, la reprise après plantage, la portée système et les limites en cas de défaillance du propriétaire.

### `omnitron logs [app]` {#omnitron-logs-app}

Suivre les journaux. Omettez `[app]` pour lire le journal du démon lui-même.

| Option | Effet |
| ------ | ----- |
| `-f, --follow` | Diffuser les nouvelles entrées en continu |
| `-n, --lines <N>` | Afficher les N dernières entrées (`50` par défaut) |
| `-l, --level <lvl>` | Une gravité minimale pour `trace`, `debug`, `info`, `warn`, `error` ou `fatal`. Utilisez `unknown` ou un niveau défini par l'application pour une correspondance exacte. |
| `-g, --grep <pattern>` | Filtrer par expression régulière sur le message |
| `--file` | Lire depuis les fichiers journaux (bascule automatique lorsque le démon est hors ligne) |
| `--node <name-or-id>` | Lire les enregistrements répliqués depuis un nœud distant enregistré ; ne bascule jamais vers les fichiers locaux |

Utilisez l'identifiant complet de l'application pour les diagnostics en production :

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` résout un nom de nœud ou un préfixe d'identifiant unique via le registre et utilise le même contrat `OmnitronLogs.streamLogs` que la Console. `--node` et `--file` sont mutuellement exclusifs. Omettez `--node` pour la machine locale. La sortie JSON consigne la source et le nœud ; un résultat vide ne prouve pas qu'aucune requête n'a eu lieu.

### `omnitron monit` {#omnitron-monit}

Tableau de bord interactif dans le terminal affichant en direct l'état par processus, le CPU, la mémoire RSS et le nombre de redémarrages. Appuyez sur `q` pour quitter ; refuse `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Rapport composite sur la santé du démon et des applications à partir des indicateurs `titan-health`. Omettez `[app]` pour obtenir le résumé complet du démon ; prend en charge `--json` et se termine avec un code non nul lorsque l'état global est dégradé ou défaillant.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Instantané du CPU, de la mémoire, de la latence, des compteurs RPC actuels et de la confirmation du stockage des métriques (`storage.status`). Prend en charge `--json`.

| Option | Effet |
| --- | --- |
| `--local-postgres-waits` | Inspecter les attentes agrégées et les compteurs de tables à l'aide du profil PostgreSQL local du plan de contrôle |

### `omnitron health-check [app]` {#omnitron-health-check-app}

Vérifie la santé signalée par l'application, la disponibilité déclarée et l'accessibilité HTTP/TCP. Un processus actif ou un code HTTP 200 ne peut pas outrepasser un contrôle applicatif en échec. Sans nom d'application, inclut chaque application locale et l'infrastructure de pile déclarée.

Utilisez `omnitron --json health-check [app]` pour obtenir le même rapport structuré. Les modes humain et JSON se terminent tous deux avec le statut 1 lorsqu'un contrôle quelconque est dégradé ou défaillant ; la sortie JSON conserve les contrôles individuels et leurs motifs.

### `omnitron discover` {#omnitron-discover}

Analyse les conteneurs Docker locaux et les hôtes SSH enregistrés via `OmnitronDiscovery.scanAll` afin de faire ressortir les processus et conteneurs gérés par Omnitron qui ne sont pas encore suivis dans le registre. Utile lors de l'adoption d'un parc existant.

## Mise à l'échelle {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Redimensionne un pool de processus déclaré dans une application bootstrap en cours d'exécution. Le nom du processus est requis ; les applications classiques et les processus singleton ne peuvent pas être redimensionnés. Le nombre doit être un entier sûr positif. Un pool fixe accepte une valeur comprise entre 1 et son `maxInstances` configuré (la taille déclarée lorsqu'aucun maximum n'est configuré). Un pool automatique conserve sa taille initiale déclarée comme minimum et utilise son maximum configuré, ou quatre fois sa taille initiale en cas d'omission.

Cela modifie la composition à l'exécution jusqu'au redémarrage. Cela ne réécrit pas la configuration de l'application ; le redémarrage restaure la taille déclarée et la mise à l'échelle automatique reste active. Le résultat signale le nombre observé pour le pool sélectionné. Pour les agents, `omnitron --json scale <app> <count> --process <name>` renvoie la requête, l'observation et `lifetime: "until-restart"`. Si une requête envoyée expire ou si son issue est inconnue, inspectez ce pool avant de réessayer.

Le propriétaire doit annoncer `processPoolResize@1`. Un propriétaire plus ancien refuse la requête sans modifier l'application. La mise à jour du backend seul n'ajoute pas cette capacité à un propriétaire en cours d'exécution.

## Diagnostics {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Une passe sur l'ensemble de l'installation, signalant les problèmes accompagnés des preuves qui les identifient et de la commande permettant de les corriger.

Elle lit la base de données directement plutôt que de passer par le démon, car un démon dont le schéma a disparu répond encore parfaitement aux appels RPC.

**Ce qu'elle examine.** Chaque `id` de constat commence par le domaine dont il provient ; ce tableau correspond donc exactement à la liste utilisée dans la sortie :

| Domaine | Ce qui est vérifié |
| ------- | ------------------ |
| `daemon` | S'il répond, à quelle vitesse, s'il a redémarré récemment, s'il agrège les métriques |
| `app` | Les applications gérées et leurs sous-processus, ainsi que les ports qu'elles revendiquent par rapport aux ports sur lesquels elles répondent |
| `disk` | L'espace libre sur le système de fichiers de l'instance et l'état RAID Linux ou NVMe. [Inspecter une alerte de stockage](./diagnostics.md#host-storage-health). |
| `infra` | Les conteneurs d'infrastructure, leur état de santé, leurs ports publiés et les conteneurs détachés de la pile |
| `db` | L'accessibilité, les tables dont le démon a besoin, les migrations en attente et toute table anormalement gonflée plutôt que simplement volumineuse |
| `build` | Les sources plus récentes que leur sortie de build, les sources jamais compilées et un démon plus ancien que le build qu'il exécute |
| `webapp` | Si la console est servie et si son proxy atteint le démon |
| `logs` | Un message dominant les erreurs du jour ; une répétition dominante sans qu'aucun message unique ne prédomine ; des lignes stockées en double ; une opération réessayée sans limite |
| `alerts` | Les règles d'alerte activées dont l'expression ne peut jamais se déclencher |
| `metrics` | Si une quelconque mesure de CPU ou de mémoire arrive effectivement |
| `project` | La configuration de chaque projet enregistré, lue depuis le fichier plutôt que depuis le démon |
| `auth` | Quelles méthodes RPC répondent sans identifiants, et si le démon est joignable depuis l'extérieur de cet hôte |
| `doctor` | Un contrôle qui a échoué pour son propre compte, afin qu'un angle mort ne soit jamais silencieux |

| Option | Effet |
| ------ | ----- |
| `--json` | Sortie lisible par machine (voir ci-dessous) |

Le code de sortie est `1` lorsqu'un constat quelconque a une gravité `error`, ce qui permet de l'utiliser comme barrière CI.

**Ce que signifie « aucun problème détecté ».** Un contrôle qui ne peut pas s'exécuter est signalé séparément d'un contrôle qui s'est exécuté et n'a rien trouvé :

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Une base de données inaccessible entraîne cinq contrôles dans sa chute et un démon qui ne répond pas en entraîne sept. Sans cette section, un angle mort silencieux et un résultat sain s'afficheraient à l'identique, alors qu'ils orientent l'opérateur dans des directions opposées.

Avec `--json`, la même distinction repose sur deux champs :

```json
{
  "ok": false,
  "complete": false,
  "worst": "error",
  "findings": [ { "id": "db.unreachable", "severity": "error", "title": "…",
                  "evidence": ["…"], "remedy": "…" } ],
  "skipped":  [ { "id": "logs.*", "reason": "not checked: … — the database stopped answering" } ]
}
```

`ok` signifie « rien n'a été détecté » ; `complete` signifie « tout a été examiné ». Une barrière qui ne lit que `ok` ne peut pas distinguer une installation saine d'une installation non examinée.

Les constats portent un `id` stable — `db.unreachable`, `app.port-unreachable`, `infra.detached`, `build.stale-sources`, `auth.anonymous-surface`, `logs.retry-loop`, `project.config-unloadable`, etc. Une entrée `skipped` indique l'`id` sous lequel son contrôle aurait signalé un constat, ou `prefix.*` lorsqu'un contrôle en signale plusieurs.

`project.config-unloadable` mérite d'être connu avant que vous n'en ayez besoin : le démon refuse de démarrer avec une configuration qu'il ne peut pas charger, plutôt que de démarrer sans aucune application ; ce constat correspond donc à ce qu'un `omnitron up` en échec dans le répertoire de ce projet vous aurait indiqué. Le contrôle lit les fichiers plutôt que d'interroger le démon, car un démon conservant une configuration chargée des heures plus tôt ne peut pas vous dire que le fichier a été modifié depuis.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Diagnostics approfondis pour une application — services exposés, répartition de la mémoire, requêtes en attente.

| Option | Effet |
| ------ | ----- |
| `--graph` | Afficher le graphe de dépendances DI en direct plutôt que la mémoire ou les services |
| `--format <mermaid|dot|json>` | Format du graphe (`mermaid` par défaut) |
| `--focus <token>` | Restreindre le graphe à un jeton et à sa clôture |
| `--direction <ancestors|descendants|both>` | Direction de la clôture (`both` par défaut) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Invoquer une méthode RPC sur une application gérée :

```bash
omnitron exec api users findById u_42
```

Les arguments sont analysés en JSON lorsqu'ils ressemblent à du JSON, sinon comme des chaînes de caractères.

### `omnitron env <app>` {#omnitron-env-app}

Afficher les variables d'environnement résolues pour une application (après fusion des surcharges de projet, de pile et par application), avec les valeurs secrètes masquées par défaut. Prend en charge `--json`.

| Option | Effet |
| --- | --- |
| `--reveal` | Afficher les valeurs secrètes en clair (`admin` uniquement ; appelle `OmnitronDaemon.revealEnv` et enregistre une entrée dans le journal d'audit) |

## Démons distants {#remote-daemons}

Utilisez les mêmes [vérifications de rôles et de processus](#check-a-running-node) pour les nœuds locaux et distants.

| Commande | Effet |
| -------- | ----- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Enregistrer un hôte distant (port `9700` par défaut) |
| `omnitron remote remove <alias>` | Supprimer l'enregistrement |
| `omnitron remote list` | Lister les hôtes distants enregistrés |
| `omnitron remote status <alias>` | Inspecter les rôles actifs, les observations du propriétaire et les processus d'application |

## Opérations de flotte {#fleet-operations}

Agrège les données sur l'ensemble des nœuds distants (et le démon local).

| Commande | Effet |
| -------- | ----- |
| `omnitron fleet status` | État sur l'ensemble de la flotte |
| `omnitron fleet health` | Santé sur l'ensemble de la flotte |
| `omnitron fleet metrics` | Métriques agrégées sur l'ensemble de la flotte |

Pour un système Linux enregistré, suivez [livraison et transition](./cluster.md#linux-system-delivery).
Pour les artefacts d'application, consultez [préparation et publication sur la passerelle](./releases.md#prepare-gateway).

## Cluster (élection du leader) {#cluster-leader-election}

| Commande | Effet |
| -------- | ----- |
| `omnitron cluster status` | Autorité confirmée, raison, fraîcheur du bail, époque et opérations cloisonnées par destinataire. Prend en charge `--json` |
| `omnitron cluster step-down` | Libère le bail actuel en tant qu'administrateur |

Les opérations de cluster nécessitent `cluster.enabled: true` dans la
configuration du démon.

## Secrets (chiffrés au repos) {#secrets-encrypted-at-rest}

| Commande | Effet |
| -------- | ----- |
| `omnitron secret set <key>` | Enregistre un secret via une saisie masquée dans le terminal ou sur stdin |
| `omnitron secret set <key> --stdin` | Saisie explicite sur stdin pour l'automatisation |
| `omnitron secret get <key>` | Lit un secret déchiffré |
| `omnitron secret list` | Liste toutes les clés (valeurs masquées) |
| `omnitron secret delete <key>` | Supprime un secret |

Le démon stocke une enveloppe chiffrée dans sa base d'état SQLite ; l'ancien
fichier `~/.omnitron/secrets.enc` sert uniquement de source de migration héritée. Un démon en cours d'exécution
détient l'exclusivité des écritures dans le coffre-fort. Une écriture RPC rejetée ne se rabat jamais sur la modification de ses fichiers.

Omettez la valeur pour la saisir sans affichage dans un terminal, ou transmettez-la depuis une source
sécurisée sur stdin. L'entrée est limitée à 64 Kio ; un saut de ligne final LF ou CRLF est supprimé.
Les entrées vides et les sources conflictuelles (argument positionnel et `--stdin`) sont refusés. Les valeurs
positionnelles restent prises en charge, mais émettent un avertissement car l'historique du shell et les arguments
de processus peuvent les exposer. `secret get` affiche délibérément la valeur ; ne l'utilisez
que lorsque cette sortie est souhaitée.

Conservez les références dans la configuration du projet, par exemple
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Les références restreignent
quelle application reçoit la valeur. Ne placez pas d'identifiants dans les fichiers sources,
les bundles frontend ou les arguments de commande. Le chiffrement au repos ne dispense pas de
protéger la phrase secrète du coffre-fort, les sauvegardes d'état et le compte hôte.

Le déploiement distant transmet la configuration résolue et l'environnement de migration via
le canal stdin SSH de Xec, plutôt que d'intégrer les identifiants dans les arguments de commande.
Le bail de déploiement existant continue de cloisonner ces opérations. La configuration du nœud
est matérialisée dans des fichiers privés (0600) afin que les applications puissent redémarrer indépendamment
du contrôleur ; un administrateur de cet hôte peut les lire. La sortie de migration
utilise le dispositif commun de masquage des diagnostics, mais les applications doivent néanmoins éviter d'afficher
elles-mêmes les valeurs secrètes. Les migrations échouées ou interrompues ne sont pas relancées automatiquement :
inspectez leur journal avant de décider de les exécuter à nouveau.

## Déploiement {#deployment}

### Déploiement de pile et retour arrière {#stack-deployment-and-rollback}

Déployez une release construite avec `omnitron stack start <project> <stack> --release <id>`.
Revenir à une release précédente suit le même flux avec l'identifiant précédent
validé. L'admission, les vérifications de transfert applicables et la disponibilité restent exigées. Pour une pile locale, consultez [Épingler une pile locale](./releases.md#pin-a-local-stack) pour la préparation, le basculement contrôlé et le retour arrière.

`omnitron deploy app` et `omnitron rollback` sont des refus conservés : elles se terminent
avec un code de sortie non nul sans modifier les applications. Leur ancien chemin par application pouvait redémarrer
le code actuel, mais ne pouvait ni installer une version demandée ni restaurer un artefact
antérieur. Les mutations RPC correspondantes refusent également avant toute modification de la base de données ou des
processus. Aucun déploiement progressif, blue-green ou canari n'est impliqué par l'acceptation
d'une étiquette de stratégie dans un enregistrement historique.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Construit un artefact d'application sans l'expédier ni le démarrer. Pour construire une release
incluant les commits sources, les manifestes et les portes de validation, utilisez `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Affiche les adresses onion des services cachés Tor pour chaque conteneur Tor sur cette machine,
ou restreint l'affichage à un `[project]` et une `[stack]` uniques. Prend en charge l'option globale `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infrastructure {#infrastructure}

Gère les conteneurs d'infrastructure (Postgres / Redis / MinIO /
personnalisés) provisionnés selon `omnitronConfig.infrastructure` de chaque application.

| Commande | Effet |
| -------- | ----- |
| `omnitron infra up` | Provisionne et démarre tous les services d'infrastructure |
| `omnitron infra down` | Supprime les conteneurs appartenant à la configuration autonome actuelle et préserve leurs volumes. L'ancienne option `--volumes` est rejetée. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Inspecte cet hôte, ou résout une pile enregistrée et affiche ses conteneurs locaux ou les observations distantes par nœud. [Lire l'inventaire](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Affiche les journaux d'un ou de tous les services d'infrastructure |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Ouvre le shell PostgreSQL de la pile locale ou exécute une requête SQL ponctuelle. La commande renvoie le code de sortie du client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Ouvre le shell Redis de la pile locale ou exécute une commande Redis dans la base sélectionnée. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Avec `--stack`, examine (`--dry-run`), exécute (`--review` + `--request-id` après arrêt des applications avec `--keep-infrastructure`) ou inspecte (`--status`) les migrations via le propriétaire enregistré de la pile (`OmnitronProject`). Sans `--stack` sur un écosystème autonome, exécute les scripts `pnpm run migrate` de l'espace de travail dans l'ordre des dépendances. Voir [Migrations de base de données](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Recrée les conteneurs gérés en réutilisant leurs volumes existants. |

Les mutations directes d'infrastructure nécessitent une installation autonome. Pour les projets déclarant des piles nommées, utilisez le cycle de vie du projet et de la pile pour provisionner ou supprimer les conteneurs. Un nœud enrôlé requiert une admission via le protocole de cycle de vie du cluster. Les opérations directes sur les conteneurs vérifient la propriété et utilisent l'ID Docker observé avant toute suppression.

## Pipelines (automatisation Xec) {#pipelines-xec-automation}

| Commande | Effet |
| -------- | ----- |
| `omnitron pipeline check <file>` | Valide hors ligne une définition JSON et son graphe de dépendances. |
| `omnitron pipeline list` | Liste tous les pipelines |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Crée une définition JSON, ou remplace sa révision examinée sans écraser les modifications concurrentes |
| `omnitron pipeline run <id> [--params-file <file>]` | Lit la révision actuelle et la soumet pour exécution |
| `omnitron pipeline status <runId> [--json] [--output]` | Inspecte les étapes, les tentatives, le statut et éventuellement la sortie conservée |
| `omnitron pipeline cancel <runId>` | Demande l'annulation et attend la fin de l'exécution gérée |

Toutes les méthodes RPC de pipeline nécessitent le rôle `admin`. Les paramètres sont des données, pas des substitutions de code source. Les exécutions échouées, annulées et interrompues produisent un code de sortie non nul pour la commande de statut. Consultez [Automatisation Xec](./automation.md) pour les définitions, les limites et le comportement de reprise.

## Sauvegardes {#backups}

| Commande | Effet |
| ------- | ------ |
| `omnitron backup create [database]` | Sauvegarde une base de données, ou toutes les bases de données des stacks provisionnées localement sans argument |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Capture le contenu actuel des objets d'un bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Capture l'identité onion d'une stack |
| `omnitron backup full` | Parcourt les bases de données de la stack, les buckets MinIO déclarés, les clés Tor et l'état du daemon sur cet hôte |
| `omnitron backup list` | Liste les sauvegardes avec leur ID, stack, cible et bucket |
| `omnitron backup restore <id>` | Restaure vers l'origine enregistrée |
| `omnitron backup schedule <target> <cron>` | Planifie une base de données, `all` (toutes les bases) ou une passe `full` (complète) |
| `omnitron backup schedules` | Affiche les planifications configurées, leur dernier résultat et leur prochaine exécution |
| `omnitron backup unschedule <target>` | Supprime une planification |

Pour exclure une base de données locale d'une passe récurrente `all` ou `full`, configurez une
[exclusion de base de données planifiée](./configuration.md#scheduled-database-exclusions)
sur le daemon qui détient sa planification. `omnitron backup schedules` identifie
les bases de données disponibles uniquement pour une sauvegarde manuelle. Sa sortie JSON inclut les
`scheduledDatabaseExclusions` chargées et les `excludedDatabases` de chaque passe. Une commande manuelle
`omnitron backup create catalog/dev/cache` capture toujours la base de données sélectionnée.

Utilisez le projet et la stack explicites pour les sauvegardes de ressources. L'infrastructure conservée
pendant que les processus d'écriture applicatifs sont arrêtés reste adressable. Le daemon vérifie
la propriété du conteneur et utilise son ID immuable. L'index d'archives enregistre le
projet, la stack et le bucket ; une restauration refuse une origine indisponible au lieu de
choisir une autre stack. Les archives héritées sans métadonnées d'origine nécessitent exactement
une cible locale éligible. Les archives d'objets héritées font référence au bucket `storage`.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

La création et la restauration nécessitent un administrateur. Les clients CLI et Console partagent le
contrat Netron `OmnitronBackups` ; `createArtifactBackup` accepte
`{ project, stack, kind: 'storage-objects', bucket }` ou
`{ project, stack, kind: 'tor-keys' }`.

Une passe `full` rapporte chaque cible indépendamment, y compris les inventaires de buckets non déclarés
et les échecs. Elle couvre les ressources provisionnées sur le daemon récepteur ;
elle ne contacte pas automatiquement les daemons distants. L'inventaire des buckets MinIO provient
des `buckets` déclarés de la stack. Une capture d'artefact explicite peut nommer un autre
bucket sur ce même service provisionné.

Le contenu des objets transite en flux continu via le pipeline de sauvegarde partagé avec une concurrence bornée.
Chaque opération dispose d'un répertoire d'identifiants privé ; les identifiants n'apparaissent pas dans
les arguments de commande de l'hôte. Un instantané n'est publié qu'après le transfert et la validation de
l'archive. Les changements d'inventaire pendant la copie, les noms d'objets non pris en charge et les noms
qui entrent en collision sur un système de fichiers portable provoquent un échec explicite.

Ces archives d'objets préservent les octets actuels, pas l'historique des versions S3, les politiques,
les métadonnées d'objet ni les balises. Une passe complète n'est pas un instantané atomique entre services.
Mettez les processus d'écriture au repos lorsque la cohérence applicative est requise. La restauration écrase les
clés archivées, laisse les autres clés intactes et nécessite un bucket existant. Si la restauration
est interrompue, réconciliez la destination avant de relancer les processus d'écriture.

Les dumps de bases de données utilisent un fichier de transit privé et une échéance unique pour le processus local,
la compression, les écritures de fichiers et la publication. Le budget de transfert par défaut d'une base de données est de
30 minutes par dump ou restauration. Configurez-le sur chaque daemon, comme décrit dans la
[politique de sauvegarde des bases de données](./configuration.md#database-backup-policy). La destination
est créée en mode exclusif ; un fichier existant n'est jamais écrasé. Le contenu du fichier et
le répertoire parent sont synchronisés avant qu'une publication réussie ne soit acquittée. Si la publication
ou l'indexation ne peut pas être confirmée, une destination complète est conservée et l'erreur
indique le fichier et l'incertitude. Inspectez ce chemin et l'index des sauvegardes avant de
répéter l'opération.

Les enregistrements `.meta.json` historiques ne sont supprimés qu'après que l'index SQLite a
confirmé de manière durable la même identité et les mêmes métadonnées. Une erreur de base de données, un enregistrement conflictuel ou
un échec de suppression de fichier conserve la source pour une nouvelle tentative ultérieure. Cela protège l'index ;
cela ne vérifie pas qu'une archive peut restaurer les données de son application.

Les requêtes échouées, les captures partielles et une passe de capture vide retournent un code de sortie CLI
non nul. La restauration et les mutations de planification nécessitent un acquittement positif.
Les commandes de lecture distinguent les données de diagnostic manquantes d'un index vide et
continuent d'afficher les stacks non couvertes lorsqu'aucune sauvegarde ou planification n'existe. Une passe
planifiée précédemment échouée reste un avertissement dans une requête de statut par ailleurs réussie.

`omnitron backup schedules` rapporte le budget effectif de transfert de base de données à côté
des planifications et de leurs derniers résultats ; `--json` retourne les mêmes données de diagnostic.
Un budget expiré est une opération échouée, jamais une sauvegarde partielle réussie.
Les restaurations PostgreSQL ignorent les fichiers de démarrage `psql` personnels et s'arrêtent à la première erreur
SQL. Ni une erreur SQL ni un dépassement de délai n'annule les instructions déjà appliquées à la
cible : la restauration n'est pas une transaction unique. Gardez les processus d'écriture arrêtés et
inspectez la destination avant de décider de restaurer à nouveau ou de récupérer les données
d'une autre manière.

La sortie d'un client Docker local ne prouve pas que sa commande dans le conteneur s'est
arrêtée. Le pipeline signale un nettoyage non résolu au lieu de prétendre à une terminaison.
Le budget de base de données s'applique à chaque dump ou restauration PostgreSQL sur ce daemon ;
les transferts S3 et les archives Tor ont des limites distinctes. Les surcharges par base de données et
la terminaison vérifiée des exécutions dans le conteneur ne sont pas implémentées.

### Inspecter et réconcilier une opération {#backup-operation-recovery}

**Disponible à partir d'Omnitron 0.4.13.** Ces commandes exposent le contrat d'opération
`OmnitronBackups` existant. Elles utilisent les mêmes reçus que le contrôleur ;
il n'existe pas de registre de tâches CLI distinct.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` liste les tentatives de sauvegarde et de restauration non terminées. Avec un UUID complet, elle
lit cette tentative, y compris son historique terminal. L'inspection est en lecture seule.
L'annulation et la réconciliation nécessitent un administrateur et la révision exacte
qui a été inspectée. Une révision obsolète échoue sans récupérer une version plus récente ni
répéter l'action.

`reconcile` observe la même exécution ; elle ne répète jamais un dump ou une restauration.
`cancel` demande au propriétaire d'arrêter cette tentative et attend sa confirmation bornée.
Une réconciliation réussie peut retourner une sauvegarde **échouée** (`failed`) : cela signifie que son exécution
arrêtée a été confirmée, et non qu'une archive a été créée. Un résultat non terminé ou inconnu
retourne un code de sortie non nul et `BACKUP_OUTCOME_UNCONFIRMED`, avec le reçu
complet dans l'erreur JSON. Une tentative non examinée conserve sa revendication de ressource. Aucune des deux commandes ne promeut
une archive incomplète ni n'invente un ID de conteneur lorsque sa création n'a pas été acquittée.

Dans un backend compilé avec `982499fb`, un transfert de base de données expiré porte le
code `BACKUP_DEADLINE_EXCEEDED`. Lisez son champ `state` avant d'agir. Un reçu `failed`
confirme que l'exécution est terminée. Un reçu `unknown` signifie que l'échéance est
dépassée et que l'exécution nécessite encore une réconciliation. L'UUID d'opération relie le
reçu au diagnostic du daemon avec la phase de transfert et le nombre d'octets de
l'archive. Sur les versions antérieures, consultez la passe planifiée correspondante ou l'erreur du daemon
lorsqu'un reçu ne rapporte que `BACKUP_FAILED`.

### Examiner une sauvegarde inconnue {#backup-unknown-review}

**Disponible à partir d'Omnitron 0.4.13.** Lorsque la réconciliation de l'exécuteur ne peut pas établir le
résultat d'une sauvegarde de base de données, un administrateur peut utiliser `omnitron backup acknowledge`
pour autoriser une nouvelle sauvegarde sans affirmer que l'ancienne a réussi, échoué ou s'est arrêtée :

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

La commande enregistre l'acteur authentifié, le motif, l'horodatage et la révision
examinée dans le reçu d'origine. Son état reste `unknown` ; il n'y a aucune
preuve d'achèvement ni d'archive certifiée. Les archives existantes et les fichiers de transit non résolus
restent intacts. L'ancien ID d'opération ne peut pas s'exécuter à nouveau. Un **nouvel** ID de sauvegarde peut
revendiquer la base de données, tandis que la restauration et les autres effets sur cette ressource restent bloqués
jusqu'à ce que la réconciliation native confirme que l'ancienne exécution est arrêtée ou absente.
Le contrôleur refuse l'examen tant qu'il possède encore la tentative ou prépare une
passation de runtime. `backup operations` continue d'afficher les tentatives inconnues examinées.

Un statut de sortie nul confirme uniquement que l'examen a été validé. Après une réponse
interrompue, inspectez le reçu d'origine au lieu de répéter la décision avec une
révision plus récente. L'annulation et la réconciliation conservent leurs propres vérifications de résultat.

Pour un contrôleur antérieur à ce RPC, `--offline` utilise le même journal d'opérations.
Il nécessite que tous les services gérés soient arrêtés via le cycle de vie normal, l'arrêt
propre du propriétaire enregistré et des preuves de processus natives, ainsi qu'un runtime sélectionné
qui prend en charge l'examen des sauvegardes. La commande n'arrête **pas** les services elle-même. Préparez
la fenêtre de maintenance et le retour arrière avant d'emprunter cette voie ; la commande en ligne normale
ne nécessite aucun arrêt sur un contrôleur compatible.

Une fois un examen enregistré, la sélection de runtime, le remplacement de backend et la récupération
refusent un contrôleur qui ne peut pas préserver son historique et sa restriction de restauration.
Le retour arrière doit conserver un backend compatible, même si les versions d'applications ou le
propriétaire d'exécution reviennent à leurs versions précédentes. Il s'agit d'une décision d'admission,
pas d'une réparation du reçu d'exécution manquant.

Les planifications persistent entre les redémarrages du daemon ; elles ne s'exécutent pas pendant que le daemon est arrêté.
Une capture, une restauration ou une rétention planifiée active bloque la passation de backend. La préparation
met en pause l'admission des planifications, et une passation abandonnée réarme les planifications persistées.

Omnitron 0.4.9 isole également les opérations explicites `OmnitronBackups.deleteBackup`.
La suppression d'archive est asynchrone, de sorte que la suppression de gros fichiers n'interrompt pas
les RPC ni les battements de cœur. La restauration et la suppression d'une même archive sont sérialisées ; les archives
indépendantes restent indépendantes. Une suppression n'est acquittée qu'après la suppression de ses fichiers et de son
entrée d'index. En cas d'échec, inspectez l'ID signalé avant de réessayer :
les fichiers peuvent déjà être absents tandis que l'index conserve un nettoyage non terminé.
Le listage ne termine jamais cette suppression implicitement.

## Kubernetes {#kubernetes}

| Commande | Effet |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Liste les pods Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Met à l'échelle un déploiement |

## Nœuds (machines d'infrastructure) {#nodes-infrastructure-machines}

Enregistrez des machines physiques ou virtuelles pour les opérations de flotte et les déploiements à distance. À la différence de `remote daemons`, les nœuds sont des cibles SSH qui peuvent exécuter un démon ou non.

| Commande | Effet |
| -------- | ----- |
| `omnitron node list` (alias `ls`) | Nœuds enregistrés et dernière connectivité observée. `--json` renvoie les identifiants complets dans `data.nodes`. |
| `omnitron node add ...` | Enregistre un nœud (voir les options ci-dessous). |
| `omnitron node update <id> ...` | Met à jour un nœud. |
| `omnitron node remove <id>` (alias `rm`) | Supprime un nœud. |
| `omnitron node check [id]` | Vérifie la connectivité (tous les nœuds si omis). |
| `omnitron node ssh-keys` | Liste les clés SSH disponibles dans `~/.ssh/`. |
| `omnitron node reconcile <node>` | Inspecte l'historique des métriques non vérifiées ; réservé aux administrateurs. |
| `omnitron node alert-drill <node> [--reconnect]` | Met en file d'attente et vérifie un [incident de test marqué](./observability.md#alert-drill) depuis un worker enregistré. Nécessite un administrateur. |

Utilisez `omnitron --json node list` pour l'automatisation de flotte. Chaque nœud inclut son identifiant complet, ses points de terminaison, son environnement d'exécution, ses étiquettes et son statut le plus récent. Un statut nul signifie que le contrôleur ne dispose d'aucune observation pour le moment. La même commande fonctionne avec les contrôleurs plus anciens.

Les outils navigateur et CLI qui interprètent les résultats bruts de vérification de nœud peuvent importer `omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` et les types `OmnitronCheck` / `OmnitronFinding` depuis `@omnitron-dev/omnitron/node-check`. Ce module classe chaque observation dans `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'` afin que les expirations de délai SSH ou les sorties mal formées ne soient jamais interprétées à tort comme `not-installed` ou `not-running`.

Pour l'authentification par clé SSH, le registre des nœuds conserve une référence de fichier ou une clé privée chiffrée. La lecture ou la modification d'un nœud affiche **Keep stored key** pour une clé intégrée. La modification de l'hôte, du port ou du compte SSH d'un nœud nécessite un choix explicite d'identifiant. Les clés intégrées existantes sont déplacées vers le coffre-fort au démarrage. Si le coffre-fort est indisponible, l'identifiant d'origine est conservé pour la récupération et le contrôleur signale la migration en attente.

`node reconcile` est en lecture seule, sauf si `--restore` est fourni. La commande compare les échantillons source conservés avec PostgreSQL en utilisant l'horodatage d'origine, la valeur et les étiquettes normalisées. Les échantillons correspondants sont réutilisés ; les échantillons manquants sont restaurés via la transaction de stockage durable de Titan. La source n'accepte la preuve qu'après cette validation.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` vaut `1` par défaut et accepte `1..2000` ; une page contient au maximum 256 entrées et 2 Mio. La sortie JSON inclut les compteurs, les lignes source non résolues et un objet `continuation`. Reprenez ses valeurs `after`, `through` et `epoch` à l'aide de `--after`, `--through` et `--epoch`. Après un échec d'acquittement, réessayez avec le même curseur. Répéter une réparation déjà terminée ne crée aucun nouvel échantillon.

La source doit prendre en charge le protocole de réconciliation. Un nœud plus ancien sans entrées non vérifiées répond sans effectuer d'opération. Pour un nœud plus ancien présentant des lacunes, préparez une mise à jour compatible ou un worker de maintenance validé ; la commande n'exécute pas silencieusement de code SSH. Consultez la section [réconciliation historique](./cluster.md#reconcile-historical-metric-receipts).

### Options de `omnitron node add` {#omnitron-node-add-flags}

| Option | Requis | Par défaut |
| ------ | ------ | ---------- |
| `--name <name>` | oui | — |
| `--host <host>` | oui | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key` (ou `password`) |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | Invite de terminal masquée, ou lecture depuis un tube |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

Avec `--ssh-secret-stdin`, un terminal interactif affiche une invite masquée : **Entrée** valide le mot de passe ou la phrase secrète de la clé, et **Ctrl+C** annule sans modifier le nœud. Un tube est lu jusqu'à EOF ; un dernier saut de ligne LF/CRLF est supprimé, tandis que les espaces sont préservés. L'entrée est limitée à 64 Kio. Les secrets ne sont jamais passés en arguments de ligne de commande.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Avec `node update`, le secret correspond à la méthode d'authentification enregistrée pour le nœud, sauf si `--ssh-auth` la modifie explicitement. Ainsi, un nœud existant authentifié par clé reçoit une phrase secrète de clé sans qu'il soit nécessaire de répéter `--ssh-auth key`.

## Webapp (interface Console) {#webapp-console-ui}

| Commande | Effet |
| -------- | ----- |
| `omnitron webapp build` | Compile le bundle React + Vite |
| `omnitron webapp start [-f]` | Démarre la Console et active le démarrage automatique ; `-f, --force` remplace explicitement le conteneur détenu par cette instance |
| `omnitron webapp stop` | Arrête la Console de cette instance et désactive le démarrage automatique |
| `omnitron webapp status` | Lit l'état du conteneur et l'adresse publiée |
| `omnitron webapp open` | Ouvre la Console, en la démarrant temporairement si nécessaire sans modifier le démarrage automatique |

Omnitron 0.4.13 fournit un cycle de vie unique pour la Console, partagé entre la CLI et le démon. Le démarrage utilise le socket d'administrateur local du démon actif ainsi que ses ports configurés et sa politique de publication. Les commandes de statut et d'arrêt inspectent Docker indépendamment, de sorte qu'une défaillance du backend n'empêche pas d'arrêter sa Console. Une mise à jour du runtime active et validée réserve les modifications de la Console jusqu'à ce que son reçu atteigne un état terminal. Ces opérations locales de cycle de vie utilisent le verrouillage natif macOS/Linux.

Les cinq commandes prennent en charge l'option globale `--json`. La sortie de compilation inclut `distPath` et `durationMs` ; la sortie du sous-processus de compilation est capturée. Le démarrage indique les valeurs observées `running`, `healthy`, `port`, `url` et `autoStart` ; l'arrêt indique `stopped` et `autoStart`. Une valeur `autoStart` nulle signifie qu'aucune configuration de démon enregistrée n'existait pour être mise à jour. L'ouverture attend le lanceur du navigateur système et indique `browserOpened` ainsi que si la Console a été démarrée au préalable.

Les erreurs de cycle de vie distinguent `outcome: "not-started"` (par exemple, le démon est absent), `"unknown"` (l'opération sur le conteneur a échoué et peut avoir effectué des modifications partielles) et `"applied"` (l'action sur la Console a réussi, mais une étape ultérieure, comme l'ouverture du navigateur système, a échoué). Un résultat `applied` n'est pas un retour en arrière. Inspectez `omnitron --json webapp status` avant de réessayer.


## Base de connaissances (MCP) {#knowledge-base-mcp}

| Commande | Effet |
| -------- | ----- |
| `omnitron kb mcp` | Démarre le serveur stdio MCP pour les assistants IA |
| `omnitron kb index [--full] [--watch]` | Réindexe la base de connaissances |
| `omnitron kb status` | État de santé et statistiques de l'index de la base de connaissances |
| `omnitron kb query <question>` | Teste une requête sur la base de connaissances |

## Codes de sortie {#exit-codes}

| Code | Signification |
| ---- | ------------- |
| `0`  | Succès |
| `1`  | Échec général (erreur RPC, erreur de configuration, etc.) |
| `2`  | Démon inaccessible |
| `3`  | Échec d'autorisation |

Combiné à la sortie `--json`, cela suffit pour piloter n'importe quel pipeline CI ou d'agent.

## Conseils {#tips}

- **`omnitron --json status | jq ...`** — redirigez vers `jq` pour toute vérification scriptable.
- **`omnitron logs my-app -f --grep error`** — ciblez le suivi en continu sur un motif fréquent.
- **`omnitron exec my-app users findById '"u_42"'`** — notez les guillemets JSON autour de l'argument.
- **`omnitron status` avant `up`** — vérifier ce qui est déjà en cours d'exécution évite les démarrages en double accidentels.
- **`omnitron --json`** dans les workflows d'agents — n'analysez jamais la sortie stylisée ; elle n'est pas stable.

## Versions {#releases}

`omnitron release` compile et vérifie les artefacts à partir des commits de projet et d'environnement d'exécution. Consultez [Versions et vérification](./releases.md) pour les commandes de compilation, d'attestation, de transfert vers le magasin d'artefacts et de rétention.

Utilisez `omnitron release status <project>` pour voir les états actuels des stacks, l'accessibilité des nœuds et le nombre d'applications à côté de leurs derniers déploiements enregistrés. `--json` transporte les mêmes preuves. Le code de sortie `2` signale une réponse incomplète, y compris une identité de version actuelle non signalée ; il ne doit pas être interprété comme « rien n'est déployé ». `release list` et `show` décrivent les artefacts du contrôleur et l'historique d'audit, et ne garantissent pas que ces artefacts sont actuellement en cours d'exécution.

`omnitron release status <project> --inspect-installed` ajoute une inspection explicite en lecture seule des archives conservées, du bootstrap et du build de framework signalé pour chaque stack. Elle ne redémarre pas les applications et ne modifie pas leurs preuves de lancement. Le condensat SHA-256 de l'archive et sa taille en octets identifient chaque version correspondante du catalogue ; les modifications, les correspondances ambiguës et les backends de nœuds indisponibles restent visibles. Le format JSON conserve ces résultats dans `installed`, séparés des reçus de lancement vérifiés et de l'historique d'audit. Un bootstrap correspondant est une vérification partielle, et non la preuve de l'ensemble du code installé ou chargé. L'opération est accessible aux observateurs et bornée par des limites de nœuds, d'archives et de temps.

## Commandes opérationnelles supplémentaires {#additional-operational-commands}

| Commande | Comportement et options importantes |
| --- | --- |
| `omnitron stack account <project> <stack>` | Exécute l'outil de gestion de comptes du projet sur une stack distante. `--username` crée un compte et stocke son mot de passe généré dans le coffre-fort ; `--show` et `--census` l'inspectent. `--remove` requiert l'identifiant du compte. Le projet fournit son modèle de rôles et l'implémentation de l'outil. |
| `omnitron stack maintenance <project> <stack> [action]` | Lit par défaut le verrou de maintenance de la passerelle. `on --minutes 15` définit un verrou borné dans le temps ; `off` le libère. |
| `omnitron remote restart <alias> <app>` | Redémarre l'application nommée sur un démon distant enregistré. |
| `omnitron fleet rollout import <runtimes...>` | Admet des builds Linux scellés sous le compte du contrôleur. Les importations identiques réutilisent l'entrée immuable du catalogue. |
| `omnitron fleet rollout builds` | Liste les commits, architectures, versions de Node et condensats du catalogue. Prend en charge `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Enregistre un lot et démarre la qualification. `--stage` distribue les builds correspondants du catalogue. `--apply` soumet le plan une fois tous les nœuds qualifiés. `--wait` suit la qualification ou l'activation. Utilisez `--request-id <uuid>` pour une soumission idempotente. |
| `omnitron fleet rollout apply <id>` | Démarre la mise à jour gérée et validée du backend dans l'ordre planifié. |
| `omnitron fleet rollout status [id]` | Lit le plan enregistré et le résultat de chaque serveur. Utilisez `--wait` pour le suivre. |
| `omnitron fleet rollout reconcile <id>` | Vérifie un résultat incertain par rapport aux preuves actuelles du nœud. |
| `omnitron fleet upgrade [nodes...]` | Compile et installe Omnitron sur les nœuds enregistrés. Commencez par `--dry-run` ; `--keep` contrôle le nombre de versions conservées. Une arborescence de travail modifiée nécessite `--allow-dirty`. |
| `omnitron secret generate <key>` | Génère un secret dans le coffre-fort sans afficher sa valeur. `--bytes` accepte de 16 à 1024, par défaut 32 ; `--encoding` accepte base64, base64url ou hex. |
| `omnitron secret copy <from> <to>` | Copie une valeur entre deux clés du coffre-fort sans l'afficher. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Génère une paire mot de passe RPC et valeur d'authentification bitcoind. Nécessite `--user-key` et `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Inspecte les services d'un hôte distant sans les modifier. Sélecteurs répétables optionnels : `--unit`, `--path`, `--snap`, `--config`. Les clés de configuration d'identifiants sont refusées. |
| `omnitron audit` | Liste les modifications du plan de contrôle, de la plus récente à la plus ancienne. Filtrez avec `--action`, `--resource`, `--actor` et `--before`. Poursuivez la pagination avec `--before-id <entry-id>` ; ne combinez pas les deux options de curseur. `--limit` accepte de 1 à 500, par défaut 50. |

Les modes de nettoyage de comptes appartiennent à l'outil du projet : `--leftovers` effectue un recensement, `--leftovers rehearse` prévisualise la suppression dans des transactions annulées, et `--leftovers apply` demande une suppression validée. Inspectez le recensement et la politique du projet avant d'appliquer un nettoyage.

Les reçus de plan de flotte exposent le champ `backupOperations` de chaque cible. La CLI et la Console affichent leurs identifiants, révisions et ressources avant d'appliquer le plan. Les archives terminées restent disponibles. Une tentative terminée n'a pas besoin d'être annulée ; les tentatives actives modifiées ou nouvelles nécessitent une nouvelle validation. Le retour en arrière automatique ne dispose d'aucune autorisation pour annuler les sauvegardes démarrées après la planification.

## Restauration de flotte et ingress d'hôte {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` demande au nœud sélectionné de restaurer l'activation d'un bundle à partir de son reçu. Utilisez le reçu produit par l'opération correspondante ; la restauration n'est ni une nouvelle release ni une commande permettant de déployer des fichiers arbitraires.

`omnitron infra ingress` gère l'ingress appartenant à l'hôte indépendamment des stacks applicatives. `status` lit la génération configurée et la génération observée ; `recover` rétablit une publication interrompue. Les opérations pilotées par manifeste utilisent la génération attendue pour les vérifications compare-and-swap, afin qu'un plan obsolète ne puisse pas écraser l'état plus récent d'un propriétaire. Consultez `omnitron infra ingress --help` pour connaître les opérations disponibles et fournissez le manifeste JSON appartenant à l'hôte et au propriétaire visés.

Pour une fenêtre de maintenance contrôlée, conservez les domaines, le TLS et les ports réservés du propriétaire et utilisez `[{ "path": "/", "deny": 503 }]` pour les emplacements de chaque route. Validez et appliquez la configuration avant de modifier ses services ou ses montages statiques. HTTPS renvoie `503`, `Retry-After: 60` et `Cache-Control: no-store` ; les autres propriétaires conservent leurs routes. Conservez la génération précédente et la révision de maintenance du propriétaire pour `infra ingress restore`. N'ouvrez le trafic qu'une fois les vérifications privées de disponibilité réussies. La restauration de l'ingress modifie le routage, pas les processus ni les données applicatives. L'état de maintenance persiste d'un redémarrage du daemon à l'autre jusqu'à une publication ou une restauration explicite.

## Accès Console et SSH interactif {#console-access-and-interactive-ssh}

`omnitron access` et `omnitron terminal` utilisent les mêmes services et les mêmes politiques que Console.

```bash
omnitron access show
omnitron access users
omnitron access create observer --role viewer --password-stdin
omnitron access role <id> operator --expect viewer
omnitron access revoke <id>
omnitron node ssh-key edge-1
omnitron node ssh edge-1
omnitron terminal list
omnitron terminal close <id>
```

Consultez [Accès Console](./access.md) pour la saisie des mots de passe, la pagination des comptes et les changements de rôle atomiques. Consultez [Espace de travail SSH](./terminal.md) pour les empreintes d'hôte vérifiées de manière indépendante, la propriété des sessions et la déconnexion avec `Ctrl+]`.

| Commande | Résultat |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Signe l'enrôlement examiné sur l'hôte de mise en service hors ligne. Fournissez `--key-file` et `--output` pour écrire l'enrôlement signé public. [Récupération du propriétaire](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Permissions RPC effectives depuis le daemon en cours d'exécution |
| `omnitron access users` | Répertoire des comptes sécurisé, avec curseur de continuation |
| `omnitron access create` | Crée un compte avec un mot de passe lu depuis une invite masquée ou stdin |
| `omnitron access role` | Changement de rôle compare-and-swap et révocation de session |
| `omnitron access revoke` | Révoque les sessions d'un compte |
| `omnitron node ssh-key` | Inspecte ou approuve explicitement l'empreinte d'un hôte |
| `omnitron node ssh` | Shell interactif via Xec |
| `omnitron terminal list` | Liste les sessions appartenant à cet appelant |
| `omnitron terminal close` | Ferme un terminal détenu |

## Espace de travail de fichiers {#file-workspace}

`omnitron files` partage le service de fichiers audité de Console. Les commandes incluent `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` et `upload-abort`. Toutes prennent en charge `--json` ; les mutations vérifiées utilisent un `--version` observé. Pour un répertoire, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` choisit explicitement un fichier d'archive ou un dossier restauré ; `archive-formats --node <source> --to-node <destination>` sonde la paire de nœuds. Consultez [Espace de travail de fichiers](./files.md) pour les options, les exemples, la propriété, les limites et la restauration.

Le JSON d'arrêt/état de stack inclut un champ durable `stopOperation` avec confirmation par nœud. Une réponse perdue reste non confirmée, et la CLI se termine en échec tant que chaque nœud requis n'a pas accusé réception de l'arrêt. Consultez [arrêts de stack confirmés](./projects.md#confirmed-stack-stops) pour les tentatives de réessai, les liaisons d'allocation existantes et les prérequis de mise à niveau.

## Voir aussi {#see-also}

- [Architecture](./architecture.md) — le rôle de chaque composant
- [Daemon](./daemon.md) — ce que font réellement `up` / `down`
- [Référence des services](./services-reference.md) — la surface RPC ciblée par chaque commande CLI
- [Console](./console.md) — l'équivalent graphique
