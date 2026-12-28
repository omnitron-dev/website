---
sidebar_position: 3
id: "fr/omnitron/cli"
slug: "/fr/docs/omnitron/cli"
title: "Référence CLI"
description: "Recherchez les commandes par tâche, vérifiez ce qu'une révision autorise et trouvez le guide d'exploitation correspondant."
locale: "fr"
canonicalId: "omnitron/cli"
canonicalSha256: "01331071f3733e12"
---

# Référence CLI {#cli-reference}

`omnitron <command>` est le binaire unique. Les commandes de gestion utilisent
Netron RPC via `~/.omnitron/daemon.sock`. Les commandes locales de build, de configuration et
de migration s'exécutent dans le processus CLI ; les migrations d'application peuvent s'exécuter
sans qu'un démon soit en cours d'exécution.

Utilisez `omnitron <group> <command> --help` pour vérifier les options disponibles dans votre installation. Cette page suit la [révision source dans l'index des API](../reference/api-index.mdx). Certaines commandes nécessitent un contrôleur plus récent que celui inclus dans un paquet publié.

## Vérifier un nœud en cours d'exécution {#check-a-running-node}

Commencez par des vérifications en lecture seule. Remplacez `edge` par un nom issu de la liste.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Ce que vous voulez savoir | Où regarder |
| --- | --- |
| Quel code a émis la requête ? | La version de la CLI correspond à la machine qui exécute la commande, même pour une requête distante. |
| L'ensemble du nœud a-t-il été mis à jour ? | Comparez le paquet et le commit Git dans chaque ligne backend, owner et guardian. Un passage de relais du backend peut laisser les autres rôles sur un build antérieur. |
| L'observation est-elle récente ? | Vérifiez **Owner RPC**, l'âge de l'observation et l'époque du propriétaire avant d'interpréter l'état d'un processus. |
| Pourquoi une application en cours d'exécution n'a-t-elle pas de PID ? | Un groupe peut contenir plusieurs processus. Élargissez votre terminal et lisez les lignes de processus indentées pour voir leurs noms, états et PID. Un tiret indique qu'aucun PID n'a été fourni pour cette ligne. |
| L'application est-elle prête à traiter des requêtes ? | Utilisez `omnitron stack status <project> <stack>` pour confirmer l'état de santé et la release. Un processus en ligne peut encore être en attente d'une dépendance. |

Les pairs plus anciens peuvent omettre une version ou des processus enfants. Considérez `not reported` comme une preuve manquante. Pour l'automatisation, exécutez `omnitron --json remote status edge` et inspectez les rôles et générations d'applications retournés.

## Inspecter une pile {#inspect-one-stack}

Choisissez une question et saisissez les noms issus de `omnitron stack list`. Ce
générateur formate uniquement des commandes en lecture seule. Les noms restent dans votre navigateur.
Exécutez vous-même la commande obtenue sur le contrôleur cible.

<StackInspection hydrate="visible" locale="fr" />

Par exemple, commencez par un instantané, puis attendez deux observations saines
des mêmes processus. Remplacez `reports` et `dev` par votre projet et votre pile.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Pourquoi attendre deux fois ?** Un remplacement peut être mis en ligne entre deux observations.
La CLI vérifie la génération, le PID et le compteur de redémarrages de chaque processus, ainsi
que les preuves de release, de lancement et d'infrastructure. Un changement d'identité
démarre une nouvelle paire d'observations. Un dépassement de délai laisse la pile intacte.

Si un prérequis est manquant, [inspectez les modifications prévues](#stack-management)
avant de décider d'un démarrage. Pour un transfert distant, comparez l'opération
avec le [journal de déploiement](#trace-a-deployment). Vous pouvez également
[vérifier le même périmètre dans Console](./console.md#workspace-and-stack-scope).

## Options globales {#global-options}

| Option / Env                              | Effet                                                              |
| ----------------------------------------- | ------------------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON lisible par machine ; supprime les indicateurs de chargement et la mise en forme |
| `--version`                               | Affiche la version de la CLI                                       |
| `--help`                                  | Aide par commande                                                  |

Les commandes qui prennent en charge `--json` retournent un résultat `{ "ok": true, "data": ... }`
sur stdout ; les erreurs utilisent `{ "ok": false, "error": ... }` sur stderr. La sortie machine
constitue un contrat d'action explicite. Les commandes non prises en charge rejettent l'option **avant
de charger ou d'exécuter leur action**, avec le code de sortie `2`, le code
`JSON_OUTPUT_UNSUPPORTED` et `outcome: "not-started"` ; elles n'exécutent pas l'opération
avant de se plaindre de sa sortie. Cela s'applique également à
`OMNITRON_OUTPUT=json`, aux commandes imbriquées et aux alias.

Une commande déclarée comme compatible JSON qui se termine sans résultat signale
`JSON_OUTPUT_CONTRACT_VIOLATION` et `outcome: "unknown"`. Son opération a peut-être
abouti : inspectez l'état avant de réessayer. Les commandes finies valident leur sortie
et vident stdout et stderr avant de se terminer, afin que les exports de journaux volumineux restent complets
lorsqu'ils sont redirigés vers un autre processus. Vérifiez à la fois le résultat JSON et le code de sortie.

## Index des commandes {#command-index}

| Groupe | Commandes |
| ----- | -------- |
| **Cycle de vie du démon** | `up`, `down`, `ping`, `kill` |
| **Installation et remplacement du backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Mises à jour du runtime local** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update reserve`, `runtime update discard` |
| **Supervision OS** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-transition` |
| **Builds et releases du contrôleur** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Admission des releases** | `stack check-release <project> <stack> <id>` |
| **SDK de développement** | `sdk init`, `sdk dev`, `sdk status`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Projet** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topologie** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Pile** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Cycle de vie des applications et surveillance** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Informations et système** | `list` (alias `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Surveillance** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Mise à l'échelle** | `scale` |
| **Diagnostics** | `doctor`, `inspect`, `exec`, `env` |
| **Schéma de base de données** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Distant** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Flotte** | `fleet status`, `fleet health`, `fleet metrics`, `fleet publish-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, [livraison système Linux](./cluster.md#linux-system-delivery), [préparation de la passerelle](./releases.md#prepare-gateway) |
| **Cluster** | `cluster status`, `cluster step-down` |
| **Secrets** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth` |
| **Déploiement** | `deploy [project]`, `deploy build` |
| **Infrastructure et ingress** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **Pipelines** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline prepare`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run`, `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **Sauvegardes** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Nœuds** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Accès et fichiers** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH et Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Application web** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Base de connaissances** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Espace de travail de topologie {#topology-workspace}

`omnitron topology refresh <project> [stack]` capture explicitement les déclarations
de dépendances d'amorçage dans SQLite privé sans démarrer les applications. Cette commande
nécessite les droits d'administrateur, utilise des processus lecteurs distincts et bornés,
et retourne les échecs par application tout en conservant les dernières métadonnées valides.
La lecture du graphe reste accessible aux observateurs. Actualisez après une reconstruction
d'application ou de dépendance ; inspectez les horodatages source/capture et les avertissements
de couverture avec `project topology` ou `topology show`.

Utilisez `omnitron topology refresh <project> <stack> --release <id>` pour lire les
déclarations d'un candidat préparé pour une pile locale gérée de manière indépendante.
L'administrateur peut les capturer pendant que la release précédente est en cours d'exécution.
Consultez [préparation d'une release locale](./releases.md#pin-a-local-stack).

`omnitron topology show <project> <stack>` lit le placement configuré, souhaité et observé.
`export` écrit du JSON portable ; `draft <project> <stack> <file>` enregistre un brouillon
protégé par révision ; `plan` le valide ; `apply <project> <stack> <plan-id>` accepte
cette cible. L'acceptation ne modifie pas la configuration exécutable et ne lance pas de
migration. Consultez [révision de topologie, permissions et limites](./topology.md).

## Migrations de base de données {#database-migrations}

`omnitron migrate [status|verify|up|down]` utilise `omnitron.migrations.ts` par
défaut. `--config` sélectionne une configuration ; `--daemon` sélectionne explicitement
la base de données du démon. `up --dry-run` prévisualise, `up --to NAME` sélectionne un
préfixe et `down --steps N` annule un suffixe. `verify` se termine avec le code 2 lorsque
l'intégrité est inconnue ou incohérente. Les commandes directes `up` et `down` nécessitent
une installation autonome. Pour une modification de schéma sur un contrôleur en cluster,
utilisez le workflow révisé de schéma backend. Consultez
[configuration et récupération des migrations](./migrations.md).

## Remplacement du backend {#backend-replacement}

`backend status --json` indique si le démon en cours d'exécution prend en charge l'exécution résidente. `backend upgrade <sealed-dist> --check` valide un artefact candidat et de restauration. Sans `--check`, la commande ne remplace qu'un backend en mode résident.
`backend abort <checkpoint>` annule la préparation avant le retrait ;
`backend recover <checkpoint>` refuse de préempter un backend actif sans rapport ; il peut réconcilier un successeur vérifié lorsque la publication de la sélection de démarrage a été interrompue.
Passez `--check` (`omnitron --json backend recover <checkpoint> --check`) pour effectuer une inspection en lecture seule d'une activation interrompue pendant que l'API publique du backend est indisponible ; `--check` n'accorde jamais le contrôle, n'écrit aucun reçu et ne démarre pas de backend.
Pour une installation utilisateur macOS gérée dont la source préparée restaurée a publié un certificat prêt puis s'est arrêtée sous une suspension `unconfirmed`, exécutez
`omnitron --json backend recover --certified-source --check` pour inspecter l'enregistrement certifié et `omnitron --json backend recover --certified-source --review <sha256>`
pour autoriser la poursuite sur la même version sans la combiner avec un argument de point de contrôle ni d'autres options de récupération. Passer `--review` avec un point de contrôle positionnel est rejeté afin qu'une inspection ne puisse pas exécuter accidentellement une récupération.

`omnitron backend install <sealed-runtime>` copie une version vérifiée dans le stockage permanent sans l'activer. `omnitron backend installation --json` indique sa sélection de démarrage et son activation inachevée. `omnitron backend select <sha256>` sélectionne une version installée uniquement lorsque le backend et le propriétaire d'exécution sont arrêtés. Les installations en cours d'exécution utilisent `backend upgrade` ; cette commande valide la sélection une fois prête et préserve la version de restauration. Le lanceur stable est `$OMNITRON_HOME/runtime/bin/omnitron`.

Le lanceur suit la CLI sélectionnée tout en conservant l'amorce de gestion distincte pour la récupération. Si une mise à jour précédente a laissé le lanceur sur une ancienne version, exécutez `omnitron backend launcher --json` avec la CLI actuelle. Cela vérifie le runtime installé sélectionné et actualise atomiquement le lanceur sous le verrou d'installation. Cela ne sélectionne pas un autre backend, ne redémarre ni les services ni les applications, et refuse une activation inachevée. Les appels courants d'aide et de version lisent la sélection privée sans répéter l'admission complète des artefacts du backend ; les démarrages et les transitions du backend continuent de vérifier l'intégralité du runtime scellé.

Avant de planifier le redémarrage d'un propriétaire, installez le candidat, puis exécutez sa CLI sur l'instance.

```sh
omnitron --json backend select <installed-sha256> --check
```

Le résultat identifie la version actuelle, la version proposée et la portée de la migration. Vous pouvez exécuter cette vérification pendant que les applications sont en ligne. La sélection répète les vérifications sous le verrou d'installation après l'arrêt du backend et du propriétaire. Un worker supervisé de manière indépendante avec la coordination de cluster désactivée compare l'intégralité de son registre de migrations SQLite dans les deux versions. Les contrôleurs, les workers inscrits et les installations sans rôle géré prouvé comparent les deux registres. Les migrations de worker modifiées nécessitent une transition de données distincte. La réussite d'une vérification de sélection à froid n'établit pas la compatibilité avec le propriétaire actif. Utilisez `backend upgrade --check` pour prendre cette décision.

La révision à chaud du backend nécessite `backendHandoffReviewProtocol: 1` sur le contrôleur et le gardien. `backend upgrade <sealed-dist> --check --json` indique le contrôleur révisé, le condensat de configuration et les tentatives de sauvegarde exactes. L'application ne peut annuler que ces tentatives détenues via leurs révisions de journal. Le candidat valide toujours le point de contrôle figé avant le retrait ; la révision ne publie pas de certificat de récupération. Les résultats inconnus et les nouvelles tentatives de sauvegarde bloquent la transition. Une mise à niveau autonome effectue une nouvelle admission dans cette commande ; un `--check` séparé est une inspection, et non une approbation persistante. Les plans de flotte et de synchronisation locale conservent leur autorité révisée d'un appel à l'autre.

Pour les services indépendants pris en charge, `omnitron backend guardian prepare <sealed-runtime>` enregistre un plan de transition privé. `omnitron backend guardian apply <plan>` l'applique ou le reprend tout en conservant le propriétaire d'exécution et les processus d'application. La version existante du backend est restaurée sous le gardien mis à jour.

`omnitron backend schema prepare <sealed-runtime>` lit la base de données maître et enregistre un plan pour des ajouts compatibles explicitement révisés. `omnitron backend schema apply <plan>` l'applique ou le reprend sous le verrou de migration partagé. Après une restauration, `prepare <sealed-runtime> --from-plan <applied-plan>` lie la même extension déjà appliquée à un candidat corrigé, en vérifiant les runtimes d'origine et l'historique exact de la base de données. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` exige exactement ce plan appliqué pour une mise à niveau ou une restauration entre ses deux versions scellées. Les ponts hérités, les définitions modifiées, les bases de données étrangères et les transitions de schéma de nœud local sont refusés.

**À partir d'Omnitron 0.4.13 :** `backend select <installed-sha256> --schema-plan <applied-plan>` admet une sélection à froid après une extension maître déjà appliquée. La commande vérifie le reçu privé publié, les versions scellées d'origine, la base de données réelle et l'historique complet des migrations. Un candidat ultérieur doit posséder exactement la même arborescence de migrations maître et nœud que la cible du plan. La commande se contente d'inspecter la base de données ; elle n'applique pas de migrations et n'approuve pas de nouvelle extension. La sélection effective nécessite toujours l'arrêt du backend et du propriétaire. `--check` effectue également la révision d'infrastructure habituelle et peut refuser tant qu'une autre opération reste non résolue.

Utilisez la CLI du candidat pour `backend upgrade --check`. Elle vérifie les contrats de cycle de vie déclarés par le propriétaire avant le drainage ou la délégation ; un propriétaire incompatible nécessite une transition planifiée du propriétaire. `backend status --json` inclut `execution.ownerCapabilities` lorsque le backend les signale.

### Récupération après un plantage du propriétaire d'exécution {#recover-after-an-execution-owner-crash}

Une sortie anormale du propriétaire peut laisser des processus d'application en vie. Un nouveau propriétaire ne peut pas adopter leurs descripteurs de processus natifs, et un démarrage ordinaire refuse un reçu de sortie anormale datant du même démarrage système. Préservez les preuves du plantage et préparez un drainage et une restauration spécifiques au nœud avant d'arrêter les applications survivantes.

Sur macOS avec launchd, ou sur Linux avec des services système systemd, `omnitron backend owner-reconcile prepare <worker-pids>` scelle un plan de récupération privé. Fournissez chaque PID d'application, de worker et de descendant enregistré avant le plantage sous forme de liste séparée par des virgules, y compris les processus non-Node. Le plan lie les durées de vie des processus, le démarrage de l'hôte, les services configurés, le journal du contrôleur et le reçu de sortie anormale du propriétaire. Linux enregistre également les cgroups configurés ; macOS enregistre le domaine launchd, la session de démarrage native, les descendants observés et leurs groupes de processus conservés. La commande écrit uniquement des enregistrements privés de plan et de sceau ; elle n'ouvre pas SQLite, n'arrête aucun service et n'envoie aucun signal aux applications. Les plans modifiés ou hérités non scellés nécessitent une nouvelle préparation.

Après le drainage approuvé séparément, `omnitron backend owner-reconcile acknowledge <absolute-plan>` exige que les anciennes identités du propriétaire soient arrêtées, que les deux services configurés soient stoppés, que les groupes de propriété observés soient vides, que chaque durée de vie enregistrée ait disparu et que les sockets d'exécution soient absents du noyau. Des observations inconnues ou incomplètes, ainsi qu'une modification de la configuration, du journal, de la session de démarrage ou du plan refusent la récupération. Seul un socket de propriétaire dont l'obsolescence est prouvée peut être supprimé. Le reçu original de sortie anormale est archivé ; il n'est jamais modifié pour prétendre à un arrêt propre.

Sur macOS, cette preuve couvre les identités fournies, les descendants observés et les groupes de processus conservés. Les utilisateurs launchd ordinaires ne disposent pas d'un confinement équivalent aux cgroups : un processus déjà détaché et réparenté qui n'a jamais été enregistré dans cette cohorte ne peut pas être découvert de manière fiable. Incluez les descendants enregistrés indépendamment et auditez le drainage ; ne considérez pas une recherche vide par nom de processus comme une preuve. Les observations natives `ps`, `launchctl`, `sysctl` et `lsof` doivent toutes réussir.

La barrière de démarrage macOS utilise `kern.bootsessionuuid`, partagé avec l'inspection de la durée de vie des processus. Le texte historique `kern.boottime` peut dériver alors que le même noyau continue de fonctionner ; un horodatage modifié ne prouve jamais un redémarrage. Un reçu hérité de sortie anormale nécessite une réconciliation explicite même lorsque son texte diffère. Un nouveau plan lie l'UUID actuel tout en préservant le reçu original complet et son empreinte. Les anciens plans basés sur le texte de l'heure de démarrage doivent être préparés à nouveau. Les reçus hérités véritablement propres restent éligibles pour un démarrage normal. Les identités de rédacteur de journaux héritées ou malformées restent non confirmées tant que leur PID est actif ; les diagnostics expliquent cette incertitude et la récupération ne se poursuit qu'une fois la fin native du processus établie.

Un propriétaire de remplacement compatible consomme l'acquittement une seule fois sous un verrou noyau avant de démarrer les applications. Linux utilise `flock` ; macOS utilise son `lockf` natif. Node conserve le descripteur de fichier verrouillé après la sortie de l'assistant ; la fin du processus le libère sans supprimer de fichier de verrouillage ni se fier à un PID obsolète. Un enregistrement de consommation durable empêche également toute relecture lorsque la publication finale de l'acquittement échoue. Ces enregistrements privés protègent contre les accès concurrents accidentels et les récupérations interrompues ; ils ne constituent pas des attestations contre un autre processus partageant le même UID de système de fichiers.

Un échec de démarrage nécessite un nouveau plan et de nouvelles preuves natives. Un runtime plus ancien dépourvu de ce contrat de récupération ne peut être restauré qu'après qu'un remplaçant a effectué un arrêt véritablement propre. Ne promettez pas une restauration inconditionnelle vers un ancien binaire après un autre plantage du propriétaire. L'adoption automatique des processus orphelins n'est pas implémentée.

Consultez [prérequis, première transition et récupération](./backend-handoff.md).

## Mises à jour du runtime local {#local-runtime-updates}

`omnitron runtime` gère la vérification des artefacts natifs. `omnitron runtime update` gère une transition examinée de la supervision locale, de Console et des stacks enregistrées.

| Commande | Résultat |
| --- | --- |
| `omnitron runtime verify <directory>` | Vérifie les fichiers scellés, les liens, les bits d'exécution et la compatibilité de l'hôte sans exécuter le candidat |
| `omnitron runtime update prepare <runtime>` | Installe le candidat vérifié et enregistre l'installation actuelle, les sélections de stacks, l'infrastructure et le plan de récupération |
| `omnitron runtime update apply <digest>` | Revérifie et applique une seule fois ce plan SHA-256 exact |
| `omnitron runtime update status [digest]` | Lit le reçu durable hors ligne. Fournir un digest vérifie également le candidat installé. |
| `omnitron runtime update reconcile <digest>` | Accepte un candidat actif entièrement observé sans arrêter, démarrer ni rejouer d'opération |
| `omnitron runtime update recover <digest>` | Libère l'admission interrompue avant l'arrêt, ou restaure et inspecte l'installation précédente après une transition de processus |
| `omnitron runtime update reserve <directory>` | Enregistre un espace de travail de build temporaire sous le verrou de nettoyage local avant le build |
| `omnitron runtime update discard <directory>` | Libère et supprime un espace de travail de build temporaire enregistré dès qu'il n'est plus nécessaire |

Définissez `OMNITRON_UPDATE_PROGRESS=1` pour émettre des événements de progression délimités par des retours à la ligne sur stderr pendant `omnitron --json runtime update`. Pour un périmètre de développement inchangé dans un checkout Omnitron propre, `pnpm exec xec update local-auto --status` inspecte le reçu actuel et `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` prévisualise ou applique le prochain commit qualifié via `local-sync`.

Pour suivre la progression lors d'une mise à jour locale, exécutez `omnitron runtime update status`.
Les agents peuvent utiliser `omnitron --json runtime update status --journal`
pour lire le reçu même lorsque le démon est arrêté ou que le candidat est indisponible.
`receipt.phaseEnteredAt` enregistre la première fois que l'outil de mise à jour est entré dans chaque phase.
Pour obtenir un chemin exécutable vérifié, demandez `omnitron --json runtime update status <digest>`.

Exécutez Xec depuis un checkout Omnitron propre pour préparer la mise à jour.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Examinez le périmètre retourné, les conditions de disponibilité et les limites de récupération avant de l'appliquer. `pnpm exec xec update local-sync --review <digest>` effectue la transition et peut redémarrer les applications listées. Inspectez `pnpm exec xec update local-sync --status` après une réponse interrompue ; ne répétez pas une opération incertaine. Si le candidat sert déjà l'état examiné, utilisez `pnpm exec xec update local-sync --review <digest> --reconcile`. La restauration utilise `pnpm exec xec update local-sync --review <digest> --rollback`. Le répertoire de cache doit être privé pour l'utilisateur actuel. Xec réutilise un runtime vérifié pour le même commit et le même producteur Node natif ; un checkout modifié nécessite une nouvelle préparation. Dans le checkout de développement, il découvre également le build de release local terminé pour ce commit, cette plateforme, cette architecture et cette version de Node exacts. Les octets sont vérifiés localement avant utilisation, sans autre build, copie d'archive ou requête CI. Un artefact sélectionné invalide échoue à la vérification au lieu de se rabattre silencieusement sur un autre build. La préparation n'active pas le runtime.

**À partir d'Omnitron 0.4.13 :** la préparation de l'hôte conserve la preuve du système de fichiers locale au processus pour sa cible vérifiée. La réutilisation vérifie l'identité, les permissions, la propriété et la date de modification de chaque entrée sans relire les mêmes contenus. Un fichier, lien ou manifeste modifié invalide cette preuve ; restaurer les anciens octets ne permet pas de la rétablir. Un nouveau processus ou une copie distincte procède à une vérification indépendante. Un chemin sérialisé et un SHA-256 n'autorisent jamais à ignorer la vérification.

L'empaquetage copie jusqu'à quatre paquets indépendants ensemble. L'installation vide les tampons (flush) de jusqu'à 16 fichiers réguliers ensemble, puis les répertoires après leurs descendants. Chaque phase attend ses E/S admises avant de renvoyer un échec, et l'installation ne publie qu'une fois la vérification et la durabilité réussies. Ces bornes réduisent le travail séquentiel sans modifier l'admission des sauvegardes, de l'état actif ou du rollback.

Dans les builds du dépôt Omnitron contenant `1ffcb13c`, `local-stage` retourne le reçu d'installation dès que le runtime scellé est installé. `local-sync` retourne le plan préparé pour examen. Un processus distinct récupère le répertoire de build temporaire. Conservez le même `OMNITRON_DEV_CACHE` lors de l'inspection du nettoyage.

Exécutez `pnpm exec xec update local-cleanup --status` pour voir chaque espace de travail enregistré, sa dernière tentative de suppression et toute erreur éventuelle. Après une interruption, exécutez `pnpm exec xec update local-cleanup` pour reprendre. Le worker vérifie l'identité du répertoire et le verrou de build avant la suppression. Le runtime installé et le reçu de mise à jour restent disponibles pendant tout le nettoyage.

La préparation est en lecture seule vis-à-vis des tâches en cours. Son plan nomme les tentatives de sauvegarde exactes détenues localement que l'application de la mise à jour peut annuler. Les restaurations, les résultats inconnus et les opérations sans propriété locale confirmée continuent de bloquer l'admission ; ils ne sont jamais traités comme une annulation réussie.

La santé de l'application préparée reste le seuil d'acceptation jusqu'à la vérification finale. Lors de `apply`, une santé dégradée est refusée avant l'admission ou tout changement de processus ; le plan examiné n'est pas remplacé par une base de référence plus faible. Une amélioration seule préserve le digest. D'autres changements, notamment la génération de l'application, la configuration, les rôles et l'infrastructure, requièrent toujours les vérifications existantes. Cela ne rend pas une rotation de worker compatible avec un plan antérieur. Consultez les [limites d'implémentation et d'activation](./backend-handoff.md#choose-the-update-mechanism).

L'instantané privé de redémarrage conserve son digest d'intégrité complet. La comparaison de son intention de redémarrage exclut uniquement les horodatages `loadedAt` du projet, de sorte que le rechargement de définitions identiques n'invalide pas un plan. La configuration, l'ordre de lancement, l'environnement, les sélections de release et les identités de propriétaire/d'inventaire restent liés.

L'acceptation finale observe les rôles, les applications, la santé, les surveillances de sources, les définitions de lancement conservées, Console et les conteneurs natifs sous un délai unique de 15 minutes. Une observation de démarrage ou de disponibilité explicitement en attente peut se stabiliser dans ce budget. Une intention modifiée ou une propriété étrangère provoque un refus immédiat. Une lecture perdue ou une observation expirée enregistre `recovery-required` sans retirer automatiquement un candidat potentiellement sain. Inspectez le reçu et réconciliez l'état de service complet, ou demandez une récupération ; aucune des deux opérations ne répète un démarrage incertain.

Une CLI compilée avec `af43c7e3` signale le budget expiré dans `details.timeoutMs`. Lorsqu'un sous-système a fourni une observation en attente, `details.lastObservation` identifie son étape, sa raison et tout PID signalé. La même raison apparaît dans `receipt.error` lorsque vous inspectez la mise à jour hors ligne. Une observation `console` peut identifier une publication Console en attente. Une observation `applications` peut nommer l'application en attente d'une nouvelle génération de processus.

L'application du digest examiné enregistre d'abord `draining`. Dans les builds contenant `d52ccdde`, un plan avec `consolePublication` alloue le nouveau conteneur nginx pendant que Console et les applications actuelles assurent le service. Son identifiant natif, son port, sa configuration et son build monté doivent correspondre au plan. Le reçu enregistre le début et la fin de l'allocation dans `consoleAllocation.target`. Une fois que l'ancienne Console libère son adresse, le contrôleur démarre ce même conteneur et lit son empreinte de build via HTTP. Une réponse Docker perdue est réconciliée avec l'identifiant enregistré.

Sur une instance macOS exécutant `d52ccdde`, launchd peut finir d'arrêter le service alors que son conteneur nginx d'origine détient toujours le nom et le port de Console. Dans ce cas, la mise à jour signale `The canonical Console belongs to another allocation` et suspend le démarrage des applications. La même erreur peut bloquer la récupération sur ce build. Inspectez l'identifiant d'origine dans `plan.consolePublication.containerId`, le reçu d'allocation et le build servi via HTTP avant de planifier une récupération assistée par l'opérateur. Préservez le conteneur existant et sa configuration jusqu'à ce que l'identité active soit établie.

Le coordinateur compilé avec `d1068168` vérifie quel conteneur détient le nom public après l'arrêt supervisé. Il libère le prédécesseur examiné par son identifiant Docker complet avant de démarrer le contrôleur sélectionné. Si Docker perd la réponse, la récupération observe cet identifiant à l'aide du même reçu de retrait. Un conteneur différent sous le nom public bloque l'opération. La revérification d'une allocation prête conserve l'heure à laquelle elle est devenue prête pour la première fois.

Lors de l'admission, le contrôleur met en pause les nouvelles sauvegardes et peut annuler les tentatives inachevées listées dans le plan. Une tentative déjà terminée est observée sans être rejouée. Le contrôleur exige ensuite un certificat de récupération récent et une intention de redémarrage inchangée avant d'arrêter tout processus. Une nouvelle tentative de sauvegarde ou une révision active modifiée nécessite un nouvel examen. Le contrôleur actif annonce `runtimeRestartAdmissionProtocol: 1` pour ce contrat d'admission.

La pause survit au remplacement du backend : le nouveau contrôleur lit le même reçu de mise à jour natif avant de restaurer les planifications et d'admettre des effets de sauvegarde. Les planifications enregistrées reprennent une fois que `accepted`, `rolled-back` ou `aborted` est persisté, même si la réponse de la CLI a été perdue. Pendant le maintien de la pause, un unique observateur délimité revérifie le reçu après une seconde. Il n'efface jamais les revendications de sauvegarde inconnues et ne réécrit jamais les planifications de l'opérateur. `omnitron backup schedules` signale la pause ; son champ JSON `admission` inclut le digest/la phase de mise à jour ou une raison `unconfirmed` si la preuve est manquante ou invalide.

Si l'admission échoue avant l'arrêt, la mise à jour libère sa propre pause et enregistre `aborted` ; les applications continuent sans redémarrage de rollback. Un accusé de libération perdu laisse `draining` dans le reçu. La récupération de cette phase libère uniquement l'admission du même plan, sans arrêter ni restaurer les applications. `omnitron backend status` continue de signaler toute activité et tout blocage de récupération.

Le backend de rollback doit également prendre en charge le démarrage de stack examiné, sauf si chaque stack dispose déjà de l'examen exact de préservation d'infrastructure enregistré. L'installation d'un nouveau candidat n'ajoute pas cette capacité au runtime précédent. Pour une installation plus ancienne, vérifiez d'abord une transition limitée au backend avec `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`. Une fois cette transition examinée et activée, préparez `local-sync` à nouveau. L'étape limitée au backend préserve le propriétaire et les applications ; le plan local suivant couvre leur redémarrage et conserve le backend mis à niveau pour le rollback du propriétaire. Consultez [transfert du backend](./backend-handoff.md) pour son périmètre et son contrat de récupération.

Les vérificateurs programmatiques importent `verifyRuntimeArtifact`, `inspectRuntimeArtifact`, `sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` ou `runtimeDigestRecord` depuis `@omnitron-dev/omnitron/runtime-artifact`. `inspectRuntimeArtifact` retourne une vérification `assertUnchanged()` pour un instantané vérifié du système de fichiers (`RuntimeArtifact`). Un instantané modifié invalide la preuve ; ce n'est pas une autorisation durable d'exécuter ou d'activer.

## Tracer un déploiement {#trace-a-deployment}

Ouvrez **Projets → Déploiements** et sélectionnez la pile cible. Faites correspondre l'identifiant de version et le destinataire à l'opération que vous suivez. Un transfert terminé confirme uniquement la livraison. Vérifiez le démarrage et l'état de santé de chaque génération avant de fermer la fenêtre.

| Étape | Commande et éléments de preuve |
| --- | --- |
| Construction | `omnitron release plan-build <project> <stack>` écrit une définition de Pipeline pour l'émetteur choisi ainsi que les commits épinglés du projet et du framework. Relisez son fichier de sortie avant de l'enregistrer. |
| Inspection | `omnitron pipeline show <id>` lit une définition enregistrée, y compris les valeurs d'environnement. Conservez cette sortie confidentielle. Utilisez `omnitron pipeline status <runId>` pour une exécution. |
| Vérifier la copie de reprise | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` vérifie la copie arrêtée de PostgreSQL et MinIO sur les nœuds enregistrés. |
| Répéter une migration | `omnitron stack prepare-rehearsal <project> <stack> <release>` utilise l'exécution de vérification physique. Ensuite, `omnitron stack rehearse-migrations <project> <stack> <release>` exécute le registre d'applications validé sur cette copie privée. |
| Tester un retour arrière après écritures | `omnitron stack plan-recovery <project> <stack> <release>` produit une définition liée à la version de retour, au commit de sonde et au nœud QA. Son étape QA exécute `omnitron pipeline qualify-recovery` avec le vérificateur et l'entrée épinglés. |
| Vérifier l'admission | `omnitron stack check-release <project> <stack> <release>` indique si la cible accepte cette version. Examinez ses blocages avant d'arrêter quoi que ce soit. |

### Récupérer une réponse perdue {#recover-a-lost-reply}

Inspectez d'abord l'exécution d'origine avec `omnitron pipeline reconcile <runId>`. La réconciliation lit les accusés de réception. Une réponse manquante seule ne permet pas de savoir si le destinataire a déjà agi.

- Pour une version sélectionnée, **confirmez les générations en cours d'exécution** avec `omnitron stack confirm-start <project> <stack>`. Fournissez le `--release`, l'empreinte `--manifest` et le `--node-id` d'origine. Cela vérifie les applications en cours d'exécution sans en lancer une autre copie.
- Pour un arrêt complet, **confirmez l'opération d'origine** avec `omnitron stack confirm-stop <project> <stack>`. Faites correspondre `--operation`, `--source-node` et `--source-host` à l'arrêt validé.
- Pour une mise à jour locale interrompue, `omnitron runtime update resume-apps <digest> <project> <stack>` prévisualise les applications ignorées après l'échec d'un prérequis. Vérifiez la liste proposée avant de fournir `--review`.

### Inspecter une installation interrompue {#inspect-an-interrupted-installation}

Pour une étape passive interrompue, utilisez `omnitron fleet rollout inspect-stage-fence <node>` avec un inspecteur qualifié. La commande d'administration Linux correspondante est `omnitron service inspect-stage-fence`. Conservez l'observation et vérifiez les preuves liées à l'hôte et au redémarrage avant d'utiliser `omnitron fleet rollout recover-stage-fence` ou son équivalent local `omnitron service recover-stage-fence`.

`omnitron service recover-installation` examine un programme d'installation inactif et son bail. Ne révoquez que le bail validé sur l'instance enrôlée. L'étape interne `omnitron fleet retain-bundles` appartient au workflow géré. Conservez son accusé de réception avec l'exécution.

## Cycle de vie du démon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Démarre le démon en arrière-plan. Détecte automatiquement `omnitron.config.ts` dans le répertoire de travail courant ou dans n'importe quel répertoire parent.

| Option | Effet |
| ---------------------------- | ----------------------------------------------------- |
| `-c, --config <path>` | Chemin explicite vers `omnitron.config.ts` |
| `-p, --project <name>` | Nom initial du projet (par défaut : détection automatique depuis le répertoire courant) |
| `-f, --foreground` | Exécuter le démon attaché au terminal ou au superviseur |
| `--no-infra` | Ignorer le provisionnement de l'infrastructure Docker |
| `--no-watch` | Désactiver la surveillance de fichiers à l'échelle du démon |
| `--master` | Premier démarrage : configurer en tant que nœud maître dans un cluster |
| `--slave [host:port]` | Premier démarrage : configurer en tant que nœud esclave ; adresse du maître optionnelle |
| `--webapp` / `--no-webapp` | Activer ou désactiver le démarrage automatique de l'interface Console |

Le démarrage au premier plan rend le contrôle au cycle de vie du démon, et non au gestionnaire de sortie de la CLI. Le processus continue de servir les appels RPC après l'initialisation ; Titan gère son arrêt. Si le démon est déjà en cours d'exécution, un autre `up --foreground` signale cet état et se termine sans démarrer de second contrôleur.

### `omnitron down` {#omnitron-down}

Arrête le démon — arrête proprement chaque projet géré, chaque pile et chaque conteneur d'infrastructure appartenant à cette installation autonome. Prend en charge l'option globale `--json` et quitte avec un code non nul si l'arrêt échoue ou si le démon est inaccessible.

### `omnitron release preflight` {#omnitron-release-preflight}

Inspecte la disponibilité des outils de construction, la capacité configurée du constructeur, les tâches actives et en file d'attente, ainsi que la prise en charge de la publication vers le stockage partagé. Prend en charge `--json` pour la CI ou les jalons de pipeline.

### `omnitron release builds [project]` {#omnitron-release-builds}

Liste les tâches de construction du contrôleur, éventuellement restreintes à un `[project]` enregistré. Prend en charge `--json` pour les agents ou les clients CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Lit une tâche de construction unique par son identifiant, y compris ses jalons, sa progression et sa dernière erreur. Passez `--follow` pour observer les transitions de phase jusqu'à ce que la tâche se stabilise ; prend en charge `--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Annule une tâche de construction en file d'attente ou en cours d'exécution par son identifiant sans perturber les créneaux détenus par d'autres projets. Prend en charge `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Lit la décision d'admission au déploiement pour une pile locale ou distante à l'aide de la même méthode en lecture seule que la boîte de dialogue de déploiement de la Console. Prend en charge `--json` et quitte avec un code non nul en cas de refus.

| Option | Effet |
| --- | --- |
| `--infrastructure <mode>` | `preserve` : examiner un redémarrage d'application sur le même propriétaire et les conteneurs conservés |
| `--prepared <digest>` | Revérifier une source de remplacement préparée exacte |
| `--recovery-release <id>` | Examiner une version de retour qualifiée pour les écritures sur le schéma migré |
| `--recovery-run <uuid>` | Identifiant d'exécution de qualification natif pour la version de retour |
| `--recovery-probe <commit>` | Commit Git complet de la sonde de reprise d'application qualifiée |
| `--first-write` | Inspecter les applications supervisées et l'admission de première écriture pour une migration additive |
| `--verify-run <uuid>` | Relire une copie physique fermée native lors de l'inspection de première écriture |

### `omnitron ping` {#omnitron-ping}

Vérifie si le démon répond sur son socket. Le code de sortie `0` signifie qu'il est joignable ; un code non nul signifie que le démon est arrêté ou inaccessible. Prend en charge `--json`.

### `omnitron kill` {#omnitron-kill}

Tue de force le processus du démon local lorsque `omnitron down` ne répond pas. N'effectue pas de drainage propre des applications ; inspectez ensuite les processus en cours d'exécution et les accusés de réception du propriétaire.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Enregistre les processus de la plateforme auprès du système d'exploitation. En mode résident, le propriétaire maintient les applications en cours d'exécution pendant que le gardien indépendant supervise le backend. En mode couplé, le démon possède également les processus applicatifs, si bien que sa défaillance peut les interrompre. La supervision par le système d'exploitation et la supervision des applications ont des responsabilités distinctes.

| Commande | Effet |
| ------- | ------ |
| `omnitron service install` | Enregistrer la supervision système ; le mode résident exige un backend et un propriétaire arrêtés |
| `omnitron service install --prepare` | Préparer les définitions de service indépendantes du propriétaire et du backend sans arrêter les processus |
| `omnitron service install --prepare --owner-runtime <sha256>` | Préparer une version installée du propriétaire séparément du gardien/backend sélectionné |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Le compte de service Linux dédié publie son enregistrement de supervision vérifié et conserve le prédécesseur. |
| `omnitron service system-pair <action>` | L'administrateur de l'hôte examine, installe ou démarre la paire systemd dédiée. L'installation et le démarrage exigent la validation exacte. |
| `omnitron service uninstall` | Arrêter le démon supervisé et supprimer le service |
| `omnitron service status` | Indique si le système d'exploitation assure la supervision et ce qu'il rapporte |

La préparation attribue par défaut aux deux rôles le runtime scellé sélectionné. `--owner-runtime` sélectionne un autre propriétaire déjà installé et vérifié par son empreinte SHA-256 complète. Son exécutable natif et ses capacités déclarées doivent satisfaire le backend sélectionné. Installez avec la même empreinte de propriétaire, la même empreinte de backend sélectionnée et la même portée de service après l'arrêt validé. Répétez `service install --prepare` à l'arrêt pour examiner différents rôles installés. Le plan enregistré doit toujours appartenir à la même instance, au même répertoire d'exécution, à la même portée et aux mêmes services natifs ; son environnement privé validé est conservé à l'identique, y compris les secrets absents du shell courant. Des enregistrements sauvegardés invalides entraînent le refus de la préparation. L'installation maintient une correspondance stricte des rôles sous le verrou d'opération du runtime et exige des processus arrêtés ainsi que des services natifs au repos ; l'absence de PID ne suffit pas à elle seule. Elle n'arrête pas les services, ne choisit pas de solution de repli et ne met pas à niveau automatiquement les capacités d'un ancien propriétaire. Les mises à jour portant uniquement sur le backend utilisent `backend upgrade` et conservent le propriétaire actuel.

| Plateforme | Portée (`--scope user\|system`) | Ce qui est écrit |
| -------- | ------------------------------ | --------------- |
| macOS | `user` (par défaut pour master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` en mode résident) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` en mode résident) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` en mode résident) |
| Linux | `system` (par défaut pour slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` en mode résident) |

**Les redémarrages n'ont lieu qu'en cas de plantage**, de sorte que `up` et `down` conservent leur signification d'origine. Un `omnitron down` propre quitte avec le code 0 et reste arrêté ; un plantage ou un `SIGKILL` se termine anormalement et déclenche un redémarrage (`KeepAlive={SuccessfulExit:false}` sur launchd, `Restart=on-failure` sur systemd). L'installation du service ne vous prive pas de `down`.

En mode couplé, le superviseur exécute le même `daemon-entry.js` que celui forké par `omnitron up` — un seul chemin de code de démon avec deux lanceurs — et ce point d'entrée maintient une garde de PID à instance unique, de sorte que les deux ne peuvent jamais se lier simultanément.

## SDK de développement {#development-sdk}

À partir d'Omnitron 0.4.9, le démarrage ou le redémarrage d'une application source actualise
ses contextes esbuild existants avant le lancement. Une installation de paquet réparée est
de nouveau résolue même lorsque les fichiers source de l'application n'ont pas changé. La CLI et les RPC
ne signalent un succès que pour les applications confirmées en ligne ; inspectez un lancement échoué ou
en cours avant de réessayer.

| Commande | Résultat |
| --- | --- |
| `omnitron sdk init` | Prépare le hook pnpm de l'espace de travail consommateur et le fichier de verrouillage de distribution |
| `omnitron sdk dev [checkout]` | Sélectionne un SDK local et le surveille ; `--stack <name>` active l'actualisation des applications locales surveillées ; `--reuse-only <digest>` réutilise un build vérifié sans recompiler |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Compile le SDK, démarre une arborescence de travail locale arrêtée sur l'infrastructure passée en revue et poursuit la surveillance. Ajoutez `--no-watch` pour une exécution unique. |
| `omnitron sdk status [--stack <name>]` | Vérifie les imports et affiche la source active. Pour une stack, compare ses sorties SDK et les générations actuelles du propriétaire avec les reçus d'actualisation enregistrés. Prend en charge l'option globale `--json`. |
| `omnitron sdk prepare [checkout] --check` | Détermine si la prochaine sélection de développement nécessite un instantané de récupération. Omettez `--check` pour le conserver pendant que les consommateurs servent du trafic. |
| `omnitron sdk reconcile --stack <name> --check` | Inspecte un lancement de SDK enregistré par rapport au propriétaire. Omettez `--check` pour confirmer un lancement acquitté. |
| `omnitron sdk adopt --stack <name> --check` | Avec les consommateurs arrêtés, passe en revue les fichiers actuels. `--review <digest>` accepte l'état examiné et conserve la tentative incertaine précédente dans l'historique. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Restaure ou prépare une transition de SDK de registre figé passée en revue avec des artefacts de retour arrière explicites |
| `omnitron sdk vendored` | Restaure les archives SDK validées dans le dépôt et vérifie l'intégrité de leur fichier de verrouillage, les fichiers installés et les paquets transitifs |
| `omnitron sdk recover [--stack <name>]` | Restaure les octets du SDK et les liaisons de dépendances conservés sans recompiler ni installer |

Chaque commande accepte `--project-dir <path>`. La sélection du développeur est locale à la machine.
L'observateur s'exécute au premier plan de `sdk dev` ; l'enregistrement de la sélection ne
crée pas d'observateur en arrière-plan. Laissez cette commande en cours d'exécution ou reprenez-la après sa sortie.

`recover` nécessite une transition conservée avec une propriété de fichiers vérifiée et des applications
source arrêtées. Avec `--stack`, il vérifie également la stack locale nommée. Il
refuse d'écraser des modifications non liées ou des sorties dont la propriété n'a pas été enregistrée
avant un build ou une installation interrompue. La récupération restaure les octets et les liaisons ; elle
ne redémarre pas les applications et ne certifie pas leur disponibilité. Inspectez `sdk status`
et l'état de la stack examiné avant de reprendre le travail.

À partir d'Omnitron 0.4.9, `sdk status` vérifie également les entrées de build Turbo
actuelles, le producteur Node natif et les empreintes de sortie. Il ne signale un build à jour que
lorsqu'ils correspondent au point de contrôle de build enregistré. Des sources ou dépendances modifiées, un
build incomplet ou un point de contrôle plus ancien nécessitent `sdk dev` pour recompiler ; l'inspection
n'installe, ne compile et ne redémarre jamais les applications.

La surveillance du SDK utilise Xec Loader pour l'observation du système de fichiers. À partir d'Omnitron 0.4.9, les répertoires surveillés et les fichiers partagés suivent le graphe de tâches Turbo ; les entrées Turbo décident si une modification nécessite un build. Déclarez les entrées de build dans Turbo, y compris les générateurs et la configuration partagée. Les racines de surveillance non prises en charge ou non bornées produisent une erreur explicite. Les enregistrements atomiques sont détectés, les modifications sont fusionnées et les éditions effectuées pendant un build sont traitées par la suite. Les sorties générées et les dépendances installées ne déclenchent pas de boucle de recompilation. L'annulation ferme les observateurs et attend que le build actif se stabilise.
Voir [le développement SDK local et les déploiements de registre](./releases.md#local-sdk-development-and-registry-deployments).

## Gestion des projets {#project-management}

Un *projet* est un dépôt unique contenant plusieurs stacks nommées. Enregistrez le dépôt
une seule fois ; les configurations de sous-répertoires contribuent des stacks à ce propriétaire. Voir
[projets et stacks](./projects.md) pour la composition et la consolidation sécurisée.

| Commande | Effet |
| ------- | ------ |
| `omnitron project add <name> <path>` | Enregistre un dépôt une seule fois |
| `omnitron project configuration list <project>` | Liste les sources de configuration détenues |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Importe chaque stack source ; l'option `--registration` préserve un espace de noms plus ancien |
| `omnitron project configuration detach <project> <name>` | Restaure une source importée en tant qu'enregistrement autonome sans redémarrer les applications |
| `omnitron project topology` (projet optionnel, `--stack <name>`) | Dépendances configurées et avertissements de couverture ; prend en charge l'option globale `--json` |
| `omnitron project list` (alias `proj list`) | Liste les projets enregistrés |
| `omnitron project remove <name>` | Désenregistre (ne supprime pas les fichiers) |
| `omnitron project scan` | Analyse les amorçages d'applications et signale leurs exigences d'infrastructure |

Alias : `omnitron proj` fonctionne de la même manière que `omnitron project`.

## Gestion des stacks {#stack-management}

Une *stack* est un environnement nommé au sein d'un projet (valeurs typiques : `dev`, `staging`, `prod`). Les stacks restreignent les déploiements et l'infrastructure à un sous-ensemble des applications du projet.

| Commande | Effet |
| -------- | ----- |
| `omnitron stack list [-p project]` (alias `stacks list`) | Toutes les stacks de tous les projets (filtrer avec `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Créer une nouvelle stack (`-t, --type local\|remote\|cluster`, `local` par défaut ; `-a, --apps` noms séparés par des virgules ou `all`, `all` par défaut) |
| `omnitron stack delete <project> <stack>` | Supprimer une stack |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | État par application au sein de la stack (et attente optionnelle de confirmation de déploiement distant) |
| `omnitron stack progress <project> [stack]` | Dernière observation de transfert distant par stack, nœud et application, incluant son identifiant d'opération et tout identifiant de release |
| `omnitron stack diagnose <project> <stack>` | Vérifications préalables en lecture seule et modifications planifiées avant le démarrage |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | Aperçu administrateur ou confirmation des [observations de conteneurs préservés](#revalidate-local). Laisse les applications arrêtées ou en cours d'exécution telles quelles. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Aperçu administrateur ou confirmation d'un [rechargement Lua de passerelle locale](#reload-local-gateway) sur une stack locale en cours d'exécution issue de l'arbre de travail avec des conteneurs préservés (`--revalidate` vérifie après un redémarrage de Docker). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Examiner une modification de passerelle locale après un démarrage à froid sans lancer les applications.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Récupérer une release manquante depuis le dépôt configuré, vérifier l'admission cible et préparer les archives sur une stack locale ou distante |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Démarrer la stack. Une release explicite devient la sélection locale durable. Les démarrages suivants la réutilisent. |
| `omnitron stack start <project> <stack> --working-tree` | Démarrer une stack locale arrêtée à partir de ses sources enregistrées et effacer sa sélection de release. Les stacks basées uniquement sur des releases refusent cette option. |
| `omnitron stack resume <project> <stack>` | Reprendre la release conservée sur les nœuds lors d'un arrêt de cluster confirmé. Les résultats partiels ou non confirmés se terminent avec un code de sortie non nul. Inspectez chaque nœud dans la sortie `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Inspecter chaque cible avec `--dry-run`. Par défaut, arrête les applications et les conteneurs tout en conservant les volumes. Ajoutez `--keep-infrastructure` pour arrêter les applications tout en préservant les conteneurs et la propriété. Utilisez le même mode et le même digest pour l'exécution. |
| `omnitron stack runtime <project> <stack>` | Afficher les détails d'exécution (conteneurs, ports) |

Un arrêt de maintenance limité aux applications désactive également la reprise automatique
des applications et préserve la release sélectionnée. Un redémarrage du backend ou du
propriétaire ne la relance pas ; utilisez explicitement `stack start`. Les deux modes
d'arrêt partagent les mêmes autorisations, le même examen, le même verrou d'exécution et
les mêmes reçus par nœud. Un nœud distant hérité incapable de confirmer la rétention
bloque la préparation au lieu de recevoir une solution de repli destructive.
Consultez [les arrêts de stack confirmés](./projects.md#confirmed-stack-stops).

### Après un redémarrage local de Docker {#revalidate-local}

Si les mêmes conteneurs sont de nouveau sains mais que leur génération observée a
changé, un administrateur peut examiner les preuves sur le backend en cours
d'exécution. Cela nécessite une stack locale enregistrée propriétaire de son
infrastructure, une allocation conservée ainsi qu'une approbation de démarrage avec
préservation existante.

```bash
omnitron --json stack revalidate sample dev
```

Comparez le projet, la stack, les identifiants de conteneur et les changements dans
l'aperçu. Inspectez `data.launch` avant de décider de confirmer.

| Qu'est-ce qui a changé ? | `data.launch` | Effet de la confirmation |
| --- | --- | --- |
| L'approbation correspond toujours | `unchanged` | L'approbation de lancement enregistrée reste à jour. |
| Seule l'observation native diffère | `renew` | Omnitron renouvelle l'approbation à l'aide de cette observation. |
| Le lancement précédent ne peut pas être reproduit à partir des nouvelles preuves | `separate-review-required` | La surveillance reçoit la nouvelle observation. Le lancement enregistré reste inchangé. |

Si le démarrage nécessite son propre examen, inspectez-le avec
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Pour confirmer, passez la valeur exacte de `data.digest` à
`omnitron stack revalidate sample dev --review <digest>`. Cela inspecte à nouveau les
conteneurs. Un conteneur de remplacement ou une modification du propriétaire, de la
configuration ou de la liaison d'entrée bloque la confirmation. Aucune des deux étapes ne
démarre les applications, ne provisionne les conteneurs, ne sélectionne une release ni
n'exécute de migrations.

### Recharger un module Lua de passerelle locale {#reload-local-gateway}

Sur une stack locale issue de l'arbre de travail en cours d'exécution, détenue de
manière indépendante et dotée d'un conteneur de passerelle préservé, un administrateur
peut examiner et recharger un seul fichier `lua/*.lua` existant (mode `0644`) modifié
entre deux commits Git distincts de 40 caractères, sans arrêter les applications ni
remplacer le conteneur.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

L'aperçu lit les deux commits à partir des objets Git locaux, vérifie que HEAD, l'index
Git et les fichiers montés en direct correspondent à `--to`, valide les quatre montages
en lecture seule de la passerelle (`nginx.conf`, `docker-entrypoint.sh`,
`maintenance.html`, `lua`), et renvoie `operation: "reload"` (ou `"adopt"` lorsqu'un
rechargement précédemment confirmé n'attend plus que la réconciliation du moniteur)
accompagné d'un `digest` SHA-256 de 64 caractères. Confirmez avec `--review <digest>` :

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Le rechargement teste la configuration OpenResty, enregistre un reçu d'intention privé
sous `~/.omnitron/gateway-reloads/<container-id>/checkout.json`, envoie un signal
`HUP`, attend les processus workers de remplacement sous le même processus maître, et ne
renouvelle l'approbation de démarrage enregistrée que lorsque `launch` vaut `renew`. Si
l'accusé de réception RPC est perdu pendant la confirmation, la CLI se termine avec un
code de sortie non nul et `outcome: "unknown"` sans réessayer automatiquement ; inspectez
la stack et relancez un aperçu avant d'entreprendre une autre action.

Pour une stack locale désactivée, utilisez `--retained-stop <uuid>` avec l'arrêt `--keep-infrastructure` actuel terminé (un arrêt de passerelle à froid lorsqu'aucun moniteur d'infrastructure actif n'est en cours d'exécution définit `coldGateway: true` dans `stack stop --keep-infrastructure --dry-run` et requiert une confirmation d'inventaire indépendante ainsi qu'un `--review <digest>` explicite, en enregistrant `retainedGatewaySha256`). `--revalidate` et `--retained-stop` sont mutuellement exclusifs, et `--retained-stop` doit être un UUID v4 en minuscules. Vérifiez chaque identifiant de conteneur conservé, heure de démarrage et hachage Lua. Conservez les mêmes commits et le même UUID d'arrêt lorsque vous ajoutez `--review <digest>`. L'aperçu et la confirmation indiquent `savedStart: null` et `launch: "separate-review-required"`. Les applications restent arrêtées. Le reçu de passerelle n'autorise ni SDK, ni sauvegarde, ni migration de base de données.

### Redémarrer avec une infrastructure préservée {#restart-with-preserved-infrastructure}

Pour une release conservée, inspectez le démarrage avec préservation avant l'exécution :

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Après l'arrêt examiné, utilisez le digest renvoyé pour ce démarrage exact :

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Le démarrage avec préservation revérifie l'admission de la release et les preuves
d'infrastructure natives. Il ignore le provisionnement, la configuration initiale, les
migrations, les téléversements statiques et le provisionnement d'environnement ; toute
discordance refuse le démarrage. Une modification du runtime ou du chemin d'installation
peut invalider le digest précédent et nécessiter un nouvel examen.

`stack stop --keep-infrastructure` sélectionne durablement la politique de
préservation. Un démarrage simple ou un démarrage automatique ne peut pas la remplacer
silencieusement par une réconciliation. L'option explicite `--infrastructure reconcile`
est une opération de provisionnement, de configuration et de migration examinée
séparément. Consultez [la propriété de l'infrastructure](./infrastructure.md#infrastructure-ownership)
pour connaître la limite de responsabilité.

Avant un premier démarrage ou après avoir modifié un environnement :

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Le même rapport apparaît sous **Stacks → Diagnose** dans Console. La sortie JSON inclut
`checkedAt`, `durationMs`, `status`, les `checks` structurés et la couverture `deferred`
explicite. Le code de sortie `0` signifie que les vérifications préalables ont réussi,
éventuellement avec des créations ou téléchargements planifiés ; `1` signifie que des
éléments bloquants ont été détectés ; `2` signifie que les preuves sont incomplètes ou
que la requête a échoué. Une vérification préalable réussie ne certifie ni les migrations
de base de données ni le démarrage des applications. Aucun provisionnement ni aucune
migration n'est effectué.

Les vérifications Docker locales incluent la propriété déclarée des conteneurs, les
modifications de spécification, l'état de santé, la disponibilité des images et des
volumes nommés, les montages liés (*bind mounts*) et les conflits de ports hôtes. Les
vérifications sur les hôtes cibles distants restent explicitement incomplètes ;
`infra inspect` et `node check` fournissent des preuves complémentaires. La
configuration du projet correspond à la configuration chargée par le démon ; rechargez-la
après avoir modifié les fichiers de configuration du projet.

### Déplacer une stack arrêtée vers un nœud examiné {#move-a-stopped-stack}

| Commande | Ce qu'elle établit |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Capture les déclarations de déploiement portables sur la machine de build qualifiée. |
| `omnitron stack review-host-bindings <project> <stack>` | Lit la configuration hôte publique et les digests d'unités pour la release et le destinataire. |
| `omnitron host-config attest <profile>` et `omnitron host-config receive <ticket>` | Atteste une configuration privée installée et autorise une installation passive à durée limitée sur le destinataire Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Installe les configurations hôtes examinées à l'aide du ticket du destinataire. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Vérifie les sous-adresses Monero mainnet émises par rapport à un portefeuille à l'aide d'empreintes salées lues depuis l'entrée standard. |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Examine la release et le destinataire d'une stack arrêtée. Le passage du digest renvoyé à `--review` enregistre ce placement (confirmez les lancements avec `stack confirm-start --journal-run <ids...>`). |

Une décision de placement identifie la destination. Vérifiez l'état de santé du runtime et les données applicatives après le lancement. [Cycle de vie des releases](./releases.md)

## Cycle de vie des applications {#app-lifecycle}

`omnitron watch` contrôle l'observation des sources pour une application. Utilisez `omnitron watch status <app>` pour inspecter son enregistrement, `omnitron watch suspend <app>` pour la suspendre pendant l'exécution du processus, et `omnitron watch resume <app> <receipt>` pour rétablir cet enregistrement pour les modifications ultérieures.

Ces commandes acceptent un argument `[app]`. Sans application précisée, elles s'appliquent à **toutes** les applications gérées.

`start`, `stop` et `restart` produisent uniquement une sortie texte et rejettent `--json` ainsi que `OMNITRON_OUTPUT=json` avant de démarrer une action. Utilisez `omnitron list --json` pour obtenir une observation structurée de l'état résultant de l'application.

| Commande | Effet |
| -------- | ----- |
| `omnitron start [app]` | Démarre une application nommée via le démon en cours d'exécution. Un démarrage global de la flotte peut également démarrer un démon arrêté. |
| `omnitron stop [app] [-f]` | Arrête les applications sélectionnées. Passez `--force` pour demander un arrêt forcé. |
| `omnitron restart [app]` | Arrêt + démarrage |
| `omnitron reload [app]` | Recharge une application supervisée nommée un processus enfant à la fois. Les applications classiques redémarrent. La commande groupée actuelle déclenche un redémarrage complet. |

Utilisez un nom d'application complet tel que `omnitron start project/test/api` ou `omnitron stop project/test/api` pour limiter la requête à un seul groupe de processus. Une application existante utilise sa définition de lancement enregistrée, y compris après un rechargement du projet. Un nom court partagé par deux stacks impose à l'opérateur de sélectionner le nom complet. Lorsqu'un identifiant enregistré est absent, les opérations start et restart acceptent une déclaration issue de son projet et de sa stack correspondants. Si un démarrage nommé ne parvient pas à joindre le démon, la commande échoue avec une erreur. Le démarrage du démon avec `omnitron up` peut également démarrer ses stacks configurées. Utilisez `omnitron stop all` pour cibler toutes les applications gérées. Ces opérations nécessitent un démon réactif. Confirmez toujours l'état observé de l'application avec `omnitron list --json` après un message indiquant un démon indisponible ou une connexion interrompue au lieu de réessayer aveuglément. Utilisez `omnitron down` pour un arrêt explicite du démon.

Un `stop` nommé contrôle le groupe de processus actuel ; il ne persiste **pas** d'exclusion d'application dans une stack activée. Un démarrage ultérieur de la stack ou une reprise au démarrage peut relancer cette application. N'utilisez pas un reçu d'arrêt réussi comme une garantie qu'un port ou une identité de charge de travail reste disponible pour un remplacement. `stack stop` enregistre une intention durable pour **l'ensemble de la stack** ; cela ne remplace pas l'exclusion d'une application pendant que ses pairs restent actifs. Le [contrat de propriétaire délimité](./backend-handoff.md#owner-compatibility) fournit le verrouillage de bas niveau, mais le cycle de vie public par application n'expose pas encore cette garantie.

## Informations {#information}

| Commande | Effet |
| -------- | ----- |
| `omnitron list` (alias `ls`) | Une ligne par application, puis une par processus de la topologie |
| `omnitron status` | Vue d'ensemble à l'échelle du démon (applications, durée de fonctionnement, leader, infrastructure) |
| `omnitron config [--json]` | Affiche la configuration résolue de l'écosystème |
| `omnitron init [--force]` | Écrit un modèle de démarrage dans le répertoire courant. L'écrasement d'une configuration existante nécessite une confirmation ou l'option explicite `--force`. |
| `omnitron init --existing --check` | Prévisualise les déclarations de framework et la configuration pour un paquet ou un espace de travail existant. |
| `omnitron init --existing` | Écrit une configuration d'application et de stack vide pour l'enregistrement. |

L'annulation de l'invite d'écrasement avec Ctrl+C préserve la configuration existante et quitte avec le code de sortie `130`. Le remplacement non interactif nécessite `--force`. À partir d'Omnitron 0.4.15, `--automation`, `--database` et `--service` sélectionnent des capacités indépendantes pour un nouveau [modèle de projet](./projects.md#choose-a-project). Pour les espaces de travail existants, suivez le [guide d'enregistrement](./projects.md#bring-an-existing-project).

**Lecture des lignes enfants de `omnitron list`.** Chaque ligne indentée correspond à une entrée de la topologie de processus de l'application, et deux de ses colonnes expriment une information qu'un simple nombre ne peut pas traduire.

Une entrée de pool — déclarant `instances > 1` — exécute plusieurs processus et la ligne affiche l'un de leurs PID ; elle affiche donc également le nombre de workers actifs : `transform (worker) ×2`. Lorsque ce nombre s'écarte de ce que la topologie déclare, il apparaît sous la forme `×1/2` en jaune ; `doctor` signale cette même dérive comme une anomalie.

`RST` affiche `-`, et non `0`, lorsque rien ne comptabilise les redémarrages de cette ligne. Le superviseur conserve un compteur de redémarrages par enfant, et un pool n'est pas un enfant du superviseur ; ainsi, pour une ligne de pool, la réponse exacte est qu'il n'est pas suivi. Afficher `0` rendrait indiscernables « jamais redémarré » et « non comptabilisé ».

`UPTIME` correspond à la durée de fonctionnement du processus dont le PID est affiché sur la ligne — et non à celle de l'application. Un enfant qui a redémarré il y a une heure sous une application active depuis une semaine affiche une heure.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

La commande utilise les mêmes collecteurs bornés que **System** dans la Console. Un nœud nommé est interrogé via le maillage authentifié. Le JSON inclut la cible, la chronologie de collecte, l'exhaustivité et l'instantané complet. Inspectez `snapshot.unanswered` pour identifier les échecs par collecteur. Le code de sortie 1 indique une lecture indisponible, obsolète ou partielle, ou une horloge hôte trop en avance. Le JSON contient tout de même chaque mesure réussie.

Un démarrage de stack expose également son résultat en JSON. `outcome: "confirmed"` exige une stack en cours d'exécution, toutes les applications signalées en ligne et aucune infrastructure ni aucun nœud manquant. Une réponse partielle inclut les ressources concernées et renvoie le code de sortie 1. Un dépassement de délai de transport laisse le résultat non confirmé. Inspectez la stack et l'historique des déploiements avant de réitérer la requête.

## Surveillance {#monitoring}

Le mode résident utilise des services indépendants de propriétaire (*owner*) et de gardien de backend. Consultez [remplacement du backend](./backend-handoff.md#independent-os-supervision) pour la préparation, la reprise après plantage, la portée système et les limites en cas de défaillance du propriétaire.

### `omnitron logs [app]` {#omnitron-logs-app}

Consultez les journaux en continu. Omettez `[app]` pour lire le journal propre du démon.

| Option | Effet |
| ------ | ----- |
| `-f, --follow` | Diffuse les nouvelles entrées en flux continu |
| `-n, --lines <N>` | Affiche les N dernières entrées (`50` par défaut) |
| `-l, --level <lvl>` | Sévérité minimale pour `trace`, `debug`, `info`, `warn`, `error` ou `fatal`. Utilisez `unknown` ou un niveau défini par l'application pour une correspondance exacte. |
| `-g, --grep <pattern>` | Filtre selon une expression régulière sur le message |
| `--file` | Lit depuis les fichiers journaux (bascule automatique lorsque le démon est hors ligne) |
| `--node <name-or-id>` | Lit les enregistrements répliqués depuis un nœud distant enregistré ; ne bascule jamais vers les fichiers locaux |

Utilisez l'identifiant complet de l'application pour les diagnostics en production :

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` résout un nom de nœud ou un préfixe d'identifiant unique via le registre et utilise le même contrat `OmnitronLogs.streamLogs` que la Console. `--node` et `--file` sont mutuellement exclusifs. Omettez `--node` pour cibler la machine locale. La sortie JSON consigne la source et le nœud ; un résultat vide ne prouve pas qu'aucune requête n'a eu lieu.

### `omnitron monit` {#omnitron-monit}

Tableau de bord interactif dans le terminal affichant en direct l'état par processus, l'utilisation CPU, la mémoire RSS et le nombre de redémarrages. Appuyez sur `q` pour quitter ; rejette `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Rapport de santé composite du démon et des applications à partir des indicateurs `titan-health`. Omettez `[app]` pour obtenir le résumé complet du démon ; prend en charge `--json` et renvoie un code de sortie non nul lorsque l'état global est dégradé ou non sain.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Instantané du CPU, de la mémoire, de la latence, des compteurs RPC actuels et de la confirmation du stockage des métriques (`storage.status`). Prend en charge `--json`.

| Option | Effet |
| --- | --- |
| `--local-postgres-waits` | Inspecte les attentes agrégées et les compteurs de tables à l'aide du profil PostgreSQL local du plan de contrôle |

### `omnitron telemetry reset` {#telemetry-reset}

Les administrateurs peuvent réinitialiser séparément les métriques et les journaux opérationnels depuis la CLI ou la Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Les administrateurs peuvent prévisualiser la taille de l'historique sélectionné avec `--dry-run` (comportement par défaut). `--scope` accepte `metrics`, `logs` ou `both`. `--review` et `--receipt` requièrent un UUID v4 en minuscules et ne peuvent pas être combinés entre eux ni avec `--dry-run` ; les options `--scope`, `--review` ou `--receipt` en double ainsi que les arguments positionnels excédentaires sont rejetés. Une réinitialisation supprime définitivement cet historique pour toutes les applications dans la base de données PostgreSQL du contrôleur (`public.metrics_samples` et/ou `public.logs`), y compris les copies synchronisées. Les enregistrements d'audit, les reçus de synchronisation, les fichiers journaux, les sauvegardes et les bases de données distantes restent intacts. Des entrées en file d'attente ou de nouvelles entrées peuvent apparaître après la réinitialisation.

Confirmez une seule fois avec `--review <uuid>` dans la même session et la même portée dans un délai de deux minutes. Les échecs de validation préalables au démarrage renvoient `outcome: "not-started"`. Si la réponse de confirmation est perdue, la CLI quitte avec le code de sortie `1` et renvoie `{ scope, outcome: "unknown", receiptCommand }` ; inspectez `--receipt <uuid>` avec la même portée plutôt que de relancer la réinitialisation.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Vérifie la santé signalée par l'application, la disponibilité déclarée (*readiness*) et l'accessibilité HTTP/TCP. Un processus actif ou un code HTTP 200 ne peut pas prévaloir sur un échec de vérification applicative. Sans nom d'application, inclut chaque application locale et chaque infrastructure de stack déclarée.

Utilisez `omnitron --json health-check [app]` pour obtenir le même rapport structuré. Les modes lisible et JSON quittent tous deux avec le code de sortie 1 lorsqu'une vérification quelconque est dégradée ou non saine ; la sortie JSON conserve le détail des vérifications individuelles et leurs motifs.

### `omnitron discover` {#omnitron-discover}

Analyse les conteneurs Docker locaux et les hôtes SSH enregistrés via `OmnitronDiscovery.scanAll` afin de faire remonter les processus et conteneurs gérés par Omnitron qui ne sont pas encore suivis dans le registre. Utile lors de l'adoption d'une flotte existante.

## Mise à l'échelle {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Redimensionne un pool de processus déclaré dans une application bootstrap en cours d'exécution. Le nom du processus est obligatoire ; les applications classiques et les processus singletons ne peuvent pas être redimensionnés. Le nombre doit être un entier sûr positif. Un pool fixe accepte une valeur comprise entre 1 et sa valeur `maxInstances` configurée (la taille déclarée lorsqu'aucun maximum n'est configuré). Un pool automatique conserve sa taille initiale déclarée comme minimum et utilise son maximum configuré, ou quatre fois sa taille initiale si ce maximum est omis.

Cette opération modifie la composition à l'exécution jusqu'au redémarrage. Elle ne réécrit pas la configuration de l'application ; le redémarrage rétablit la taille déclarée et la mise à l'échelle automatique reste active. Le résultat indique le nombre observé pour le pool sélectionné. Pour les agents, `omnitron --json scale <app> <count> --process <name>` renvoie la requête, l'observation et `lifetime: "until-restart"`. Si une requête transmise expire ou si son issue est inconnue, inspectez ce pool avant de réessayer.

Le propriétaire doit annoncer `processPoolResize@1`. Un propriétaire plus ancien refuse la requête sans modifier l'application. La mise à jour du seul backend n'ajoute pas cette capacité à un propriétaire en cours d'exécution.

## Diagnostics {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Effectue une analyse complète de l'installation et signale les problèmes avec
les éléments probants qui les identifient et la commande permettant de les corriger.

La commande lit directement la base de données plutôt que de passer par le démon,
car un démon dont le schéma a disparu continue de répondre normalement aux
appels RPC.

**Ce qu'elle examine.** L'`id` de chaque résultat commence par le domaine dont il
provient ; ce tableau reprend donc la même liste que celle utilisée dans la sortie :

| Domaine | Éléments vérifiés |
| ------- | ----------------- |
| `daemon` | S'il répond, à quelle vitesse, s'il a redémarré récemment, s'il agrège les métriques |
| `app` | Les applications gérées et leurs sous-processus, ainsi que la correspondance entre les ports qu'elles revendiquent et ceux sur lesquels elles répondent |
| `disk` | L'espace libre sur le système de fichiers de l'instance et l'état du RAID Linux ou des disques NVMe. [Inspecter une alerte de stockage](./diagnostics.md#host-storage-health). |
| `infra` | Les conteneurs d'infrastructure, leur état de santé, leurs ports publiés et les conteneurs détachés de la pile |
| `db` | L'accessibilité, les tables requises par le démon, les migrations en attente, ainsi que la taille et la fragmentation des tables `public.logs` et `public.metrics_samples` (y compris l'âge de la ligne la plus ancienne et la recommandation de prévisualiser `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Les sources plus récentes que leur sortie de build, les sources jamais compilées et un démon plus ancien que le build qu'il exécute |
| `webapp` | Si la console est servie et si son proxy atteint le démon |
| `logs` | Un message dominant les erreurs du jour ; une répétition dominante sans qu'aucun message unique ne prédomine ; des lignes stockées en double ; une opération relancée indéfiniment |
| `alerts` | Les règles d'alerte activées dont l'expression ne peut jamais se déclencher |
| `metrics` | Si des mesures de CPU ou de mémoire parviennent effectivement |
| `project` | La configuration de chaque projet enregistré, lue depuis le fichier plutôt que depuis le démon |
| `auth` | Les méthodes RPC qui répondent sans identifiants et si le démon est accessible depuis l'extérieur de cet hôte |
| `doctor` | Une vérification qui a échoué par elle-même, afin qu'une lacune ne passe jamais inaperçue |

| Option | Effet |
| ------ | ----- |
| `--json` | Sortie lisible par machine (voir ci-dessous) |

Le code de sortie est `1` lorsqu'un résultat a la gravité `error`, ce qui permet
de l'utiliser comme porte de contrôle en intégration continue (CI).

**Ce que signifie « aucun problème détecté ».** Une vérification qui ne peut pas
s'exécuter est signalée séparément d'une vérification qui s'est exécutée sans rien
trouver :

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Une base de données inaccessible entraîne l'échec de cinq vérifications et un
démon qui ne répond pas en bloque sept. Sans cette section, une lacune silencieuse
et un résultat sain s'affichent à l'identique, alors qu'ils orientent l'opérateur
dans des directions opposées.

Avec `--json`, cette même distinction repose sur deux champs :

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

`ok` signifie « rien n'a été détecté » ; `complete` signifie « tout a été
examiné ». Une porte de contrôle qui ne lit que `ok` ne peut pas distinguer une
installation saine d'une installation non examinée.

Les résultats portent un `id` stable — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable`, etc. Une entrée `skipped` indique
l'identifiant sous lequel sa vérification aurait été signalée, ou `prefix.*`
lorsqu'une vérification en produit plusieurs.

Il est utile de connaître `project.config-unloadable` avant d'en avoir besoin :
le démon refuse de démarrer avec une configuration qu'il ne peut pas charger,
plutôt que de démarrer sans application ; ce résultat correspond donc à ce qu'un
échec d'`omnitron up` dans le répertoire de ce projet vous aurait indiqué. La
vérification lit les fichiers plutôt que d'interroger le démon, car un démon
conservant une configuration chargée plusieurs heures auparavant ne peut pas vous
signaler que le fichier a été modifié entre-temps.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Diagnostics approfondis pour une application — services exposés, répartition de
la mémoire, requêtes en attente.

| Option | Effet |
| ------ | ----- |
| `--graph` | Afficher le graphe de dépendances DI en direct au lieu de la mémoire et des services |
| `--format <mermaid|dot|json>` | Format du graphe (`mermaid` par défaut) |
| `--focus <token>` | Restreindre le graphe à un jeton et à sa fermeture |
| `--direction <ancestors|descendants|both>` | Sens de la fermeture (`both` par défaut) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Invoque une méthode RPC sur une application gérée :

```bash
omnitron exec api users findById u_42
```

Les arguments sont analysés comme du JSON lorsqu'ils y ressemblent, et comme des
chaînes de caractères dans le cas contraire.

### `omnitron env <app>` {#omnitron-env-app}

Affiche les variables d'environnement résolues pour une application (après
fusion des surcharges de projet, de pile et par application) avec les valeurs
secrètes masquées par défaut. Prend en charge `--json`.

| Option | Effet |
| --- | --- |
| `--reveal` | Afficher les valeurs secrètes en clair (`admin` uniquement ; appelle `OmnitronDaemon.revealEnv` et enregistre une entrée dans la piste d'audit) |

## Démons distants {#remote-daemons}

Utilisez les mêmes [vérifications de rôles et de processus](#check-a-running-node) pour les nœuds locaux et distants.

| Commande | Effet |
| -------- | ----- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Enregistrer un nœud distant (port `9700` par défaut) |
| `omnitron remote remove <alias>` | Supprimer l'enregistrement |
| `omnitron remote list` | Lister les nœuds distants enregistrés |
| `omnitron remote status <alias>` | Inspecter les rôles en cours d'exécution, les observations du propriétaire et les processus applicatifs |

## Opérations sur la flotte {#fleet-operations}

Agrège les informations sur l'ensemble des nœuds distants (ainsi que sur le démon local).

| Commande | Effet |
| -------- | ----- |
| `omnitron fleet status` | Statut de l'ensemble de la flotte |
| `omnitron fleet health` | État de santé de l'ensemble de la flotte |
| `omnitron fleet metrics` | Métriques agrégées sur l'ensemble de la flotte |

Pour un système Linux enregistré, consultez [livraison et transition](./cluster.md#linux-system-delivery).
Pour les ressources applicatives, consultez [préparation et publication sur la passerelle](./releases.md#prepare-gateway).

## Cluster (élection du leader) {#cluster-leader-election}

| Commande | Effet |
| -------- | ----- |
| `omnitron cluster status` | Autorité confirmée, motif, fraîcheur du bail, époque et opérations cloisonnées par destinataire. Prend en charge `--json` |
| `omnitron cluster step-down` | Libérer le bail actuel en tant qu'administrateur |

Les opérations de cluster nécessitent `cluster.enabled: true` dans la
configuration du démon.

## Secrets (chiffrés au repos) {#secrets-encrypted-at-rest}

| Commande | Effet |
| -------- | ----- |
| `omnitron secret set <key>` | Enregistrer un secret via une saisie masquée dans le terminal ou sur stdin |
| `omnitron secret set <key> --stdin` | Lecture explicite sur stdin pour l'automatisation |
| `omnitron secret get <key>` | Lire un secret déchiffré |
| `omnitron secret list` | Lister toutes les clés (valeurs masquées) |
| `omnitron secret delete <key>` | Supprimer un secret |

Le démon stocke une enveloppe chiffrée dans son magasin d'état SQLite ; l'ancien
fichier `~/.omnitron/secrets.enc` est une source de migration héritée. Un démon en
cours d'exécution détient l'exclusivité des écritures dans le coffre. Une écriture
RPC rejetée ne se rabat jamais sur une modification directe de ses fichiers.

Omettez la valeur pour la saisir sans affichage dans un terminal, ou
transmettez-la depuis une source sécurisée sur stdin. L'entrée est limitée à
64 Kio ; un saut de ligne final LF ou CRLF est supprimé. Les entrées vides et les
sources conflictuelles entre argument positionnel et `--stdin` sont refusées. Les
valeurs positionnelles restent prises en charge, mais émettent un avertissement
car l'historique du shell et les arguments de processus peuvent les exposer.
`secret get` affiche volontairement la valeur ; ne l'utilisez que lorsque cette
sortie est souhaitée.

Conservez des références dans la configuration du projet, par exemple
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Les références
limitent l'application qui reçoit la valeur. Ne placez pas d'identifiants dans les
fichiers sources, les bundles frontend ou les arguments de commande. Le
chiffrement au repos ne dispense pas de protéger la phrase secrète du coffre, les
sauvegardes d'état et le compte de l'hôte.

Le déploiement distant envoie la configuration résolue et l'environnement de
migration via le canal stdin SSH de Xec, plutôt que d'intégrer les identifiants
dans les arguments de commande. Le bail de déploiement existant continue de
cloisonner ces opérations. La configuration du nœud est matérialisée dans des
fichiers privés (0600) afin que les applications puissent redémarrer
indépendamment du contrôleur ; un administrateur de cet hôte peut la lire. La
sortie des migrations utilise le masqueur de diagnostic commun, mais les
applications doivent néanmoins éviter d'afficher elles-mêmes des valeurs secrètes.
Les migrations échouées ou interrompues ne sont pas relancées automatiquement :
inspectez leur journal avant de décider de les exécuter à nouveau.

## Déploiement {#deployment}

### Déploiement de projet — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` exécute soit un pipeline de déploiement enregistré en
une étape (vérifié par rapport à `OMNITRON_DEPLOYMENT_TARGET` — voir
[Vérifier un reçu de déploiement](./releases.md#deployment-target)), soit un
remplacement natif révisé par une release immuable :

```bash
# Preview or run a registered project deployment workflow
omnitron deploy sample --stack prod --dry-run
omnitron deploy sample --stack prod --prepare --run-id <uuid>
omnitron deploy sample --stack prod --review <digest> --logs

# Prepare an issuer-built release for remote staging
omnitron deploy sample --stack prod --prepare \
  --build-run <id> --source <path> --release-root <path> [--file-transfer <id>]

# Native reviewed immutable release replacement (with optional additive-migration recovery pins)
omnitron deploy sample --stack prod --release <id> --dry-run
omnitron deploy sample --stack prod --release <id> --review <digest> \
  --wait-healthy 120 \
  [--recovery-release <id> --recovery-run <run-id> --recovery-probe <sha>]
```

Vous pouvez également déployer ou restaurer directement une release compilée via
`omnitron stack start <project> <stack> --release <id>`. Le retour à une release
précédente suit le même flux de travail révisé avec l'identifiant précédent. Pour
une pile locale, consultez [Épingler une pile locale](./releases.md#pin-a-local-stack).

`omnitron deploy app` et `omnitron rollback` sont conservés comme refus
explicites : ils se terminent avec un code de sortie non nul sans modifier les
applications, car leur ancien chemin par application ne permettait ni d'installer
une version demandée ni de restaurer un artefact antérieur. Les mutations RPC
correspondantes refusent également l'opération avant toute modification de base de
données ou de processus.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Compile un artefact applicatif sans le livrer ni le démarrer. Pour compiler une
release avec les commits sources, les manifestes et les portes de validation,
utilisez `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Affiche les adresses onion des services cachés Tor pour chaque conteneur Tor sur
cette machine, ou restreint l'affichage à un `[project]` et une `[stack]` donnés.
Prend en charge l'option globale `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infrastructure {#infrastructure}

Gère les conteneurs d'infrastructure (Postgres / Redis / MinIO /
personnalisés) provisionnés selon la configuration
`omnitronConfig.infrastructure` de chaque application.

| Commande | Effet |
| -------- | ----- |
| `omnitron infra up` | Provisionner et démarrer tous les services d'infrastructure |
| `omnitron infra down` | Supprimer les conteneurs appartenant à la configuration autonome actuelle et conserver leurs volumes. L'option héritée `--volumes` est rejetée. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Inspecter cet hôte, ou résoudre une pile enregistrée et afficher ses conteneurs locaux ou ses observations distantes par nœud. [Lire l'inventaire](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Afficher les journaux d'un ou de tous les services d'infrastructure |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Ouvrir le shell PostgreSQL de la pile locale ou exécuter une requête SQL ponctuelle. La commande retourne le code de sortie du client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Ouvrir le shell Redis de la pile locale ou exécuter une commande Redis dans la base de données sélectionnée. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Avec `--stack`, réviser (`--dry-run`), exécuter (`--review` + `--request-id` après avoir arrêté les applications avec `--keep-infrastructure`) ou inspecter (`--status`) les migrations via le propriétaire de pile enregistré (`OmnitronProject`). Sans `--stack` sur un écosystème autonome, exécuter les scripts `pnpm run migrate` de l'espace de travail dans l'ordre des dépendances. Voir [Migrations de base de données](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Recréer les conteneurs gérés en conservant leurs volumes existants. |

Les mutations directes d'infrastructure nécessitent une installation autonome. Pour les projets déclarant des piles nommées, utilisez le cycle de vie du projet et de la pile pour provisionner ou supprimer les conteneurs. Un nœud enrôlé nécessite une admission via le protocole de cycle de vie du cluster. Les opérations directes sur les conteneurs vérifient la propriété et utilisent l'identifiant Docker observé avant toute suppression.

## Pipelines (automatisation Xec) {#pipelines-xec-automation}

| Commande | Effet |
| ------- | ------ |
| `omnitron pipeline check <file>` | Valider hors ligne une définition JSON et son graphe de dépendances |
| `omnitron pipeline list` | Lister tous les pipelines |
| `omnitron pipeline show <id>` | Inspecter une définition et sa révision actuelle |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Créer une définition JSON ou remplacer sa révision examinée sans écraser les modifications concurrentes |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | Enregistrer de manière persistante une requête examinée stable sans l'exécuter |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Revendiquer et démarrer une requête préparée une seule fois |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Poursuivre un point de contrôle examiné sans rejouer le travail déjà effectué |
| `omnitron pipeline reconcile <runId>` | Inspecter les reçus de lancement distants sans distribuer de nouveau travail |
| `omnitron pipeline run <id> [--params-file <file>]` | Lire la révision actuelle et la soumettre pour exécution |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Inspecter les étapes, les tentatives, l'état, la sortie conservée et la vérification facultative du reçu shell |
| `omnitron pipeline cancel <runId>` | Demander l'annulation et attendre l'exécution détenue |

Toutes les méthodes RPC de pipeline nécessitent le rôle `admin`. Les paramètres sont des données, pas des substitutions de source. Les exécutions échouées, annulées et interrompues produisent un code de sortie non nul pour la commande d'état. Consultez [Automatisation Xec](./automation.md) pour les définitions, les limites et le comportement de reprise.

## Sauvegardes {#backups}

| Commande | Effet |
| ------- | ------ |
| `omnitron backup create [database]` | Sauvegarder une base de données, ou chaque base de données de stack provisionnée localement sans argument |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Capturer le contenu objet actuel d'un bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Capturer l'identité onion d'une stack |
| `omnitron backup full` | Parcourir les bases de données de stack, les buckets MinIO déclarés, les clés Tor et l'état du démon sur cet hôte |
| `omnitron backup list` | Lister les sauvegardes avec leur identifiant, stack, cible et bucket |
| `omnitron backup restore <id>` | Restaurer vers l'origine enregistrée |
| `omnitron backup schedule <target> <cron>` | Planifier une base de données, toutes les bases de données (`all`) ou une passe complète (`full`) |
| `omnitron backup schedules` | Afficher les planifications configurées, leur dernier résultat et la prochaine exécution |
| `omnitron backup unschedule <target>` | Supprimer une planification |

Pour omettre une base de données locale d'une passe récurrente `all` ou `full`, configurez une
[exclusion de base de données planifiée](./configuration.md#scheduled-database-exclusions)
sur le démon qui détient sa planification. `omnitron backup schedules` identifie
les bases de données disponibles uniquement pour une sauvegarde manuelle. Sa sortie JSON inclut les
`scheduledDatabaseExclusions` chargées ainsi que les `excludedDatabases` de chaque passe. Une commande manuelle
`omnitron backup create catalog/dev/cache` capture toujours la base de données sélectionnée.

Utilisez le projet et la stack explicites pour les sauvegardes de ressources. L'infrastructure conservée
pendant l'arrêt des processus d'écriture applicatifs reste adressable. Le démon vérifie
la propriété du conteneur et utilise son identifiant immuable. L'index d'archive enregistre le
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
et les échecs. Elle couvre les ressources provisionnées sur le démon récepteur ;
elle ne contacte pas automatiquement les démons distants. L'inventaire des buckets MinIO provient
des `buckets` déclarés de la stack. Une capture d'artefact explicite peut nommer un autre
bucket sur ce même service provisionné.

Le contenu des objets transite en flux continu via le pipeline de sauvegarde partagé avec une concurrence bornée.
Chaque opération dispose d'un répertoire d'identifiants privé ; les identifiants n'apparaissent pas dans
les arguments de commande de l'hôte. Un instantané n'est publié qu'après le transfert et la validation
de l'archive. Les modifications d'inventaire pendant la copie, les noms d'objets non pris en charge et les noms
qui entrent en collision sur un système de fichiers portable provoquent un échec explicite.

Ces archives d'objets conservent les octets actuels, mais pas l'historique des versions S3, les politiques,
les métadonnées d'objet ou les étiquettes. Une passe complète n'est pas un instantané atomique entre les services.
Mettez les processus d'écriture au repos lorsque la cohérence applicative est requise. La restauration écrase les
clés archivées, laisse les autres clés intactes et nécessite un bucket existant. Si la restauration
est interrompue, réconciliez la destination avant de relancer les processus d'écriture.

Les dumps de base de données utilisent un fichier intermédiaire privé et une échéance unique pour le processus local,
la compression, les écritures de fichiers et la publication. Le budget de transfert de base de données par défaut est de
30 minutes par dump ou restauration. Configurez-le sur chaque démon, comme décrit dans la
[politique de sauvegarde des bases de données](./configuration.md#database-backup-policy). La destination
est créée en mode exclusif ; un fichier existant n'est jamais écrasé. Le contenu du fichier et
le répertoire contenant sont synchronisés avant qu'une publication réussie ne soit acquittée. Si la publication
ou l'indexation ne peut pas être confirmée, une destination complète est conservée et l'erreur
indique le nom du fichier ainsi que l'incertitude. Inspectez ce chemin et l'index de sauvegarde avant de
répéter l'opération.

Les enregistrements `.meta.json` historiques ne sont supprimés qu'après que l'index SQLite a confirmé de manière durable
la même identité et les mêmes métadonnées. Une erreur de base de données, un enregistrement en conflit ou
un échec de suppression de fichier conserve la source pour une nouvelle tentative ultérieure. Cela protège l'index ;
cela ne vérifie pas qu'une archive peut restaurer les données de son application.

Les requêtes échouées, une capture partielle et une passe de capture vide retournent un code de sortie CLI
non nul. Les mutations de restauration et de planification nécessitent un acquittement positif.
Les commandes de lecture distinguent les données de diagnostic manquantes d'un index vide et continuent
d'afficher les stacks non couvertes lorsqu'aucune sauvegarde ou planification n'existe. Une passe planifiée
précédemment échouée reste un avertissement dans une requête d'état par ailleurs réussie.

`omnitron backup schedules` indique le budget effectif de transfert de base de données à côté
des planifications et de leurs derniers résultats ; `--json` renvoie les mêmes données de diagnostic.
Un budget expiré constitue une opération échouée, jamais une sauvegarde partielle réussie.
Les restaurations PostgreSQL ignorent les fichiers de démarrage personnels de `psql` et s'arrêtent à la première erreur
SQL. Ni une erreur SQL ni un dépassement de délai n'annule les instructions déjà appliquées à
la cible : la restauration ne s'effectue pas dans une transaction unique. Maintenez les processus d'écriture arrêtés et
inspectez la destination avant de décider s'il faut restaurer à nouveau ou effectuer une récupération
d'une autre manière.

La sortie d'un client Docker local ne prouve pas que sa commande dans le conteneur s'est
arrêtée. Le pipeline signale un nettoyage non résolu au lieu d'affirmer la terminaison.
Le budget de base de données s'applique à chaque dump ou restauration PostgreSQL sur ce démon ;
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

`omnitron backup operations` liste les tentatives de sauvegarde et de restauration inachevées. Avec un UUID complet, elle
lit cette tentative, y compris son historique terminal. L'inspection est en lecture seule.
L'annulation et la réconciliation nécessitent un administrateur et la révision exacte
qui a été inspectée. Une révision obsolète échoue sans récupérer une révision plus récente ni
répéter l'action.

`reconcile` observe la même exécution ; elle ne répète jamais un dump ou une restauration.
`cancel` demande au propriétaire d'arrêter cette tentative et attend sa confirmation bornée.
Une réconciliation réussie peut retourner une sauvegarde **échouée** : cela signifie que l'arrêt de son
exécution a été confirmé, et non qu'une archive a été créée. Un résultat inachevé ou inconnu
retourne un code de sortie non nul et `BACKUP_OUTCOME_UNCONFIRMED`, avec le reçu complet
dans l'erreur JSON. Une tentative non examinée conserve sa réservation de ressource. Aucune des deux commandes ne promeut
une archive incomplète ni n'invente un identifiant de conteneur lorsque sa création n'a pas été acquittée.

Dans un backend compilé avec `982499fb`, un transfert de base de données expiré porte le
code `BACKUP_DEADLINE_EXCEEDED`. Lisez son `state` avant d'agir. Un reçu `failed`
confirme que l'exécution est terminée. Un reçu `unknown` signifie que l'échéance
s'est écoulée et que l'exécution nécessite encore une réconciliation. L'UUID d'opération relie le
reçu au diagnostic du démon avec la phase de transfert et la taille en octets de
l'archive. Sur les versions antérieures, consultez la passe planifiée correspondante ou l'erreur du démon
lorsqu'un reçu indique uniquement `BACKUP_FAILED`.

### Examiner une sauvegarde inconnue {#backup-unknown-review}

**Disponible à partir d'Omnitron 0.4.13.** Lorsque la réconciliation de l'exécuteur ne parvient pas à établir le
résultat d'une sauvegarde de base de données, un administrateur peut utiliser `omnitron backup acknowledge`
pour autoriser une nouvelle sauvegarde sans affirmer que l'ancienne a réussi, échoué ou s'est arrêtée :

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

La commande enregistre l'acteur authentifié, le motif, l'horodatage et la révision
examinée dans le reçu d'origine. Son état reste `unknown` ; il n'y a aucune
preuve d'achèvement ni d'archive certifiée. Les archives existantes et les fichiers intermédiaires non résolus
restent intacts. L'ancien identifiant d'opération ne peut pas être exécuté à nouveau. Un **nouvel** identifiant de sauvegarde peut
revendiquer la base de données, tandis que la restauration et les autres actions sur cette ressource restent bloquées
jusqu'à ce que la réconciliation native confirme que l'ancienne exécution est arrêtée ou absente.
Le contrôleur refuse l'examen tant qu'il détient encore la tentative ou prépare un
transfert de runtime. `backup operations` continue d'afficher les tentatives inconnues examinées.

Un code de sortie nul confirme uniquement que l'examen a été validé. Après une réponse
interrompue, inspectez le reçu d'origine au lieu de répéter la décision avec une
révision plus récente. L'annulation et la réconciliation conservent leurs propres vérifications de résultat.

Pour un contrôleur antérieur à ce RPC, `--offline` utilise le même journal des opérations.
Il exige que tous les services gérés soient arrêtés via le cycle de vie normal, un arrêt
propre du propriétaire enregistré accompagné d'une preuve de processus natif, ainsi qu'un runtime sélectionné
qui prend en charge l'examen des sauvegardes. La commande n'arrête **pas** les services elle-même. Préparez
la fenêtre de maintenance et le retour arrière avant d'emprunter cette voie ; la commande en ligne normale
ne nécessite aucun arrêt sur un contrôleur compatible.

Une fois un examen enregistré, la sélection du runtime, le remplacement du backend et la récupération
refusent tout contrôleur incapable de préserver son historique et sa restriction de restauration.
Le retour arrière doit conserver un backend compatible, même si les versions d'application ou le
propriétaire d'exécution reviennent à leurs versions précédentes. Il s'agit d'une décision d'admission,
et non d'une réparation du reçu d'exécution manquant.

Les planifications persistent entre les redémarrages du démon ; elles ne s'exécutent pas lorsque le démon est arrêté.
Une capture active, une restauration et une rétention planifiée bloquent le transfert de backend. La préparation
met en pause l'admission des planifications, et un transfert abandonné réarme les planifications persistantes.

Omnitron 0.4.9 isole également les opérations explicites `OmnitronBackups.deleteBackup`.
La suppression d'archive est asynchrone, de sorte que la suppression de gros fichiers ne bloque ni
les RPC ni les battements de cœur. La restauration et la suppression d'une même archive sont sérialisées ; les archives
indépendantes restent indépendantes. Une suppression n'est acquittée qu'après la suppression de ses fichiers et de
son entrée d'index. En cas d'échec, inspectez l'identifiant signalé avant de réessayer :
les fichiers peuvent déjà être absents alors que l'index conserve un nettoyage inachevé.
Le listage ne termine jamais cette suppression implicitement.

## Kubernetes {#kubernetes}

| Commande | Effet |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Lister les pods Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Mettre à l'échelle un déploiement |

## Nœuds (machines d'infrastructure) {#nodes-infrastructure-machines}

Enregistrez des machines physiques ou virtuelles pour les opérations de flotte et les déploiements à distance. À la différence des `remote daemons`, les nœuds sont des cibles SSH qui peuvent exécuter ou non un démon.

| Commande | Effet |
| ------- | ------ |
| `omnitron node list` (alias `ls`) | Nœuds enregistrés et dernière connectivité observée. `--json` renvoie les identifiants complets dans `data.nodes`. |
| `omnitron node add ...` | Enregistre un nœud (voir les options ci-dessous) |
| `omnitron node update <id> ...` | Met à jour un nœud |
| `omnitron node remove <id>` (alias `rm`) | Supprime un nœud |
| `omnitron node check [id]` | Vérifie la connectivité (tous les nœuds si omis) |
| `omnitron node ssh-keys` | Liste les clés SSH disponibles dans `~/.ssh/` |
| `omnitron node reconcile <node>` | Inspecte l'historique des métriques non vérifiées ; administrateur uniquement |
| `omnitron node alert-drill <node> [--reconnect]` | Met en file d'attente et vérifie un [incident de test marqué](./observability.md#alert-drill) depuis un worker inscrit. Nécessite un administrateur. |

Utilisez `omnitron --json node list` pour l'automatisation de flotte. Chaque nœud inclut son identifiant complet, ses points de terminaison, son runtime, ses étiquettes et son statut le plus récent. Un statut null signifie que le contrôleur ne dispose pas encore d'observation. La même commande fonctionne avec les contrôleurs plus anciens.

Les outils de navigateur et de CLI qui interprètent les résultats bruts de vérification des nœuds peuvent importer `omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` et les types `OmnitronCheck` / `OmnitronFinding` depuis `@omnitron-dev/omnitron/node-check`. Ce module classe chaque observation dans `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'` afin que les délais d'expiration SSH ou les sorties mal formées ne soient jamais interprétés à tort comme `not-installed` ou `not-running`.

Pour l'authentification par clé SSH, le registre des nœuds conserve une référence de fichier ou une clé privée chiffrée. La lecture ou la modification d'un nœud affiche **Conserver la clé stockée** pour une clé intégrée. La modification de l'hôte, du port ou du compte SSH d'un nœud nécessite un choix explicite d'identifiants. Les clés intégrées existantes sont déplacées vers le coffre-fort lors du démarrage. Si le coffre-fort est indisponible, l'identifiant d'origine est conservé pour la récupération et le contrôleur signale la migration en attente.

`node reconcile` est en lecture seule sauf si `--restore` est fourni. Il compare les échantillons sources conservés avec PostgreSQL en utilisant l'horodatage d'origine, la valeur et les étiquettes normalisées. Les échantillons correspondants sont réutilisés ; les échantillons manquants sont restaurés via la transaction de stockage durable de Titan. La source n'accepte la preuve qu'après cette validation.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` vaut `1` par défaut et accepte `1..2000` ; une page contient au maximum 256 entrées et 2 MiB. La sortie JSON inclut les décomptes, les lignes sources non résolues et un objet `continuation`. Reprenez ses valeurs `after`, `through` et `epoch` à l'aide de `--after`, `--through` et `--epoch`. Après un échec d'accusé de réception, réessayez avec le même curseur. Répéter une réparation déjà terminée ne crée aucun nouvel échantillon.

La source doit prendre en charge le protocole de réconciliation. Un nœud plus ancien sans entrée non vérifiée répond par une absence d'opération. Pour un nœud plus ancien présentant des lacunes, préparez une mise à jour compatible ou un worker de maintenance examiné ; la commande n'exécute pas silencieusement de code SSH. Consultez [réconciliation historique](./cluster.md#reconcile-historical-metric-receipts).

### Options de `omnitron node add` {#omnitron-node-add-flags}

| Option | Obligatoire | Par défaut |
| ---- | -------- | ------- |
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

Avec `--ssh-secret-stdin`, un terminal interactif affiche une invite masquée : **Entrée** soumet le mot de passe ou la phrase secrète de la clé, et **Ctrl+C** annule sans modifier le nœud. Un tube est lu jusqu'à EOF ; un dernier saut de ligne LF/CRLF est supprimé, tandis que les espaces sont préservés. L'entrée est limitée à 64 KiB. Les secrets ne sont jamais passés en arguments de ligne de commande.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Lors d'un `node update`, le secret appartient à la méthode d'authentification enregistrée du nœud, sauf si `--ssh-auth` la modifie explicitement. Ainsi, un nœud déjà authentifié par clé reçoit une phrase secrète de clé sans avoir besoin de répéter `--ssh-auth key`.

## Webapp (interface Console) {#webapp-console-ui}

| Commande | Effet |
| ------- | ------ |
| `omnitron webapp build` | Compile le bundle React + Vite |
| `omnitron webapp start [-f]` | Démarre la Console et active le démarrage automatique ; `-f, --force` remplace explicitement le conteneur détenu par cette instance |
| `omnitron webapp stop` | Arrête la Console de cette instance et désactive le démarrage automatique |
| `omnitron webapp status` | Lit l'état du conteneur et l'adresse publiée |
| `omnitron webapp open` | Ouvre la Console, en la démarrant temporairement si nécessaire sans modifier le démarrage automatique |

Omnitron 0.4.13 fournit un cycle de vie Console unique pour la CLI et le démon. Le démarrage utilise le socket d'administration local du démon actif ainsi que ses ports configurés et sa politique de publication. Les commandes status et stop inspectent Docker indépendamment, de sorte qu'un backend en échec n'empêche pas d'arrêter sa Console. Une mise à jour de runtime examinée en cours réserve les modifications de la Console jusqu'à ce que son reçu atteigne un état terminal. Ces opérations locales de cycle de vie utilisent le verrouillage natif macOS/Linux.

Les cinq commandes prennent en charge l'option globale `--json`. La sortie de build inclut `distPath` et `durationMs` ; la sortie du sous-processus de compilation est capturée. Start signale les valeurs observées `running`, `healthy`, `port`, `url` et `autoStart` ; stop signale `stopped` et `autoStart`. Une valeur null pour `autoStart` signifie qu'aucune configuration de démon enregistrée n'existait à mettre à jour. Open attend le lanceur de navigateur du système et signale `browserOpened` ainsi que s'il a dû démarrer la Console au préalable.

Les erreurs de cycle de vie distinguent `outcome: "not-started"` (par exemple, le démon est absent), `"unknown"` (l'opération sur le conteneur a échoué et peut avoir effectué des modifications partielles) et `"applied"` (l'action Console a réussi, mais une étape ultérieure, telle que l'ouverture du navigateur système, a échoué). Un résultat appliqué ne constitue pas un retour en arrière. Inspectez `omnitron --json webapp status` avant de réessayer.


## Base de connaissances (MCP) {#knowledge-base-mcp}

| Commande | Effet |
| ------- | ------ |
| `omnitron kb mcp` | Démarre le serveur stdio MCP pour les assistants IA |
| `omnitron kb index [--full] [--watch]` | Réindexe la base de connaissances |
| `omnitron kb status` | État de santé et statistiques de l'index de la base de connaissances |
| `omnitron kb query <question>` | Teste une requête sur la base de connaissances |

## Codes de sortie {#exit-codes}

| Code | Signification |
| ---- | ------- |
| `0`  | Succès |
| `1`  | Échec général (erreur RPC, erreur de configuration, porte de contrôle échouée ou élément bloquant) |
| `2`  | Démon injoignable, `JSON_OUTPUT_UNSUPPORTED`, divergence de somme de contrôle `migrate verify`, ou preuves `stack diagnose` / `release status` incomplètes |
| `3`  | Échec de l'autorisation |
| `130` | Interrompu par `Ctrl+C` (`SIGINT`) |

Combiné à la sortie `--json`, cela suffit pour piloter n'importe quel pipeline CI ou d'agent.

## Conseils {#tips}

- **`omnitron --json status | jq ...`** — redirigez vers jq pour toute vérification scriptable.
- **`omnitron logs my-app -f --grep error`** — restreignez le suivi en direct sur un motif ciblé.
- **`omnitron exec my-app users findById '"u_42"'`** — notez la chaîne JSON entre guillemets pour l'argument.
- **`omnitron status` avant `up`** — vérifier ce qui est déjà en cours d'exécution évite un double démarrage accidentel.
- **`omnitron --json`** dans les workflows d'agents — n'analysez jamais la sortie stylisée ; elle n'est pas stable.

## Versions (releases) {#releases}

`omnitron release` compile et vérifie les artefacts à partir des commits du projet et du runtime. Consultez [Versions et vérification](./releases.md) pour les commandes de compilation, d'attestation, de transfert de magasin d'artefacts et de rétention.

Utilisez `omnitron release status <project>` pour voir les états actuels des piles, l'accessibilité des nœuds et les nombres d'applications à côté de leurs derniers déploiements enregistrés. `--json` transporte les mêmes preuves. Un code de sortie `2` signale une réponse incomplète, y compris une identité de release actuelle non signalée ; cela ne doit pas être interprété comme « rien de déployé ». `release list` et `show` décrivent les artefacts du contrôleur et l'historique d'audit, et non une garantie que ces artefacts sont actuellement en cours d'exécution.

`omnitron release status <project> --inspect-installed` ajoute une inspection explicite en lecture seule des archives conservées, de l'amorçage et du build de framework signalé pour chaque pile. Cela ne redémarre pas les applications ni ne modifie leurs preuves de lancement. Le SHA-256 de l'archive et le nombre d'octets identifient chaque release correspondante du catalogue ; les modifications, les correspondances ambiguës et les backends de nœuds indisponibles restent visibles. Le JSON conserve ces résultats dans `installed`, séparément des reçus de lancement vérifiés et de l'historique d'audit. Un amorçage correspondant constitue une vérification partielle, et non la preuve de l'ensemble du code installé ou chargé. L'opération est accessible aux observateurs et bornée par les limites de nœud, d'archive et de temps.

## Commandes opérationnelles supplémentaires {#additional-operational-commands}

| Commande | Comportement et options importantes |
| --- | --- |
| `omnitron stack account <project> <stack>` | Exécute l'outil de gestion de comptes du projet sur une pile distante. `--username` crée un compte et stocke son mot de passe généré dans le coffre ; `--show` et `--census` permettent de l'inspecter. `--remove` nécessite l'identifiant du compte. Le projet fournit son modèle de rôles et l'implémentation de l'outil. |
| `omnitron stack maintenance <project> <stack> [action]` | Lit par défaut le verrou de maintenance de la passerelle. `on --minutes 15` définit un verrou borné ; `off` le libère. |
| `omnitron remote restart <alias> <app>` | Redémarre l'application nommée sur un démon distant enregistré. |
| `omnitron fleet rollout import <runtimes...>` | Admet des builds Linux scellés sous le compte contrôleur. Les imports identiques réutilisent l'entrée immuable du catalogue. |
| `omnitron fleet rollout builds` | Liste les commits du catalogue, les architectures, les versions de Node et les empreintes (digests). Prend en charge `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Enregistre un lot et démarre la qualification. `--stage` distribue les builds du catalogue correspondants. `--apply` soumet le plan une fois chaque nœud qualifié. `--wait` suit la qualification ou l'activation. Utilisez `--request-id <uuid>` pour une soumission idempotente. |
| `omnitron fleet rollout apply <id>` | Démarre la mise à jour gérée du backend examinée dans l'ordre planifié. |
| `omnitron fleet rollout status [id]` | Lit le plan enregistré et le résultat de chaque serveur. Utilisez `--wait` pour le suivre. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Vérifie un résultat incertain par rapport aux preuves actuelles du nœud (utilisez `--superseded-by` lors d'une réconciliation avec un commit scellé plus récent). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Conserve des pools de ressources statiques immuables d'une version à l'autre sur un nœud distant ou localement (`--local`). Voir [Pools de ressources statiques immuables](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Flux de travail de dépositaire sur socket Unix local pour l'approbation bilatérale Ed25519 + X25519 des liaisons d'infrastructure existantes. Voir [Liaisons d'infrastructure conservées](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Inspecte les CLI des fournisseurs Agent Studio installées localement et l'état de préparation des adaptateurs. |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Connecte un adaptateur d'abonnement local à un espace de travail de projet ou une salle de planification. Voir [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Compile et installe Omnitron sur les nœuds enregistrés. Commencez avec `--dry-run` ; `--keep` contrôle le nombre de versions conservées. Une arborescence de travail modifiée nécessite `--allow-dirty`. |
| `omnitron secret generate <key>` | Génère un secret dans le coffre sans afficher sa valeur. `--bytes` accepte de 16 à 1024 (32 par défaut) ; `--encoding` accepte base64, base64url ou hex. |
| `omnitron secret copy <from> <to>` | Copie une valeur entre deux clés du coffre sans l'afficher. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Génère une paire constituée d'un mot de passe RPC et d'une valeur d'authentification bitcoind. Nécessite `--user-key` et `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Inspecte les services d'un hôte distant sans les modifier. Sélecteurs répétables facultatifs : `--unit`, `--path`, `--snap`, `--config`. Les clés de configuration contenant des identifiants sont refusées. |
| `omnitron audit` | Liste les modifications du plan de contrôle, de la plus récente à la plus ancienne. Filtrez avec `--action`, `--resource`, `--actor` et `--before`. Poursuivez la pagination avec `--before-id <entry-id>` ; ne combinez pas les deux options de curseur. `--limit` accepte de 1 à 500 (50 par défaut). |

Les modes de nettoyage de comptes appartiennent à l'outil du projet : `--leftovers` effectue un
recensement, `--leftovers rehearse` prévisualise la suppression dans des transactions annulées (rollback),
et `--leftovers apply` demande la suppression validée. Inspectez le recensement et la
politique du projet avant d'appliquer le nettoyage.

Les reçus de plan de flotte exposent les `backupOperations` de chaque cible. La CLI et la Console
affichent leurs identifiants, révisions et ressources avant d'appliquer le plan. Les archives terminées
restent disponibles. Une tentative achevée n'a pas besoin d'être annulée ; les tentatives actives modifiées ou
nouvelles nécessitent un nouvel examen. Le retour arrière automatique n'est pas autorisé
à annuler les sauvegardes démarrées après la planification.

## Récupération de flotte et ingress hôte {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` demande au nœud sélectionné de récupérer
l'activation d'un paquet (bundle) à partir de son reçu. Utilisez le reçu produit par l'opération
concernée ; la récupération n'est pas une nouvelle publication ni une commande permettant de déployer des fichiers arbitraires.

`omnitron infra ingress` gère l'ingress appartenant à l'hôte indépendamment des piles
applicatives. Les opérations pilotées par manifeste utilisent `expectedGeneration` pour les vérifications
compare-and-swap, afin qu'un plan obsolète ne puisse pas écraser l'état plus récent d'un propriétaire :

- `omnitron --json infra ingress configure <host.json>` — configuration initiale immuable et unique du proxy de l'hôte
- `omnitron --json infra ingress status` — lit les générations configurées et observées, `ownerRevisions` et `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — vérification d'admission en lecture seule (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — pré-déploiement immuable + véritable `nginx -t` (`nativeConfigValidated: true`, renvoie `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — publication atomique par lien symbolique + acquittement en boucle locale (prend en charge `preparedOwnerRevision` et le `takeover` initial d'une configuration existante)
- `omnitron --json infra ingress remove <manifest.json>` — supprime un propriétaire `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — restaure un propriétaire à l'aide de `fromGeneration`, `expectedGeneration` et `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — annule une reprise initiale d'origine existante de séquence 1 avant qu'un autre locataire ne rejoigne
- `omnitron --json infra ingress recover` — réconcilie un journal de publication ou de reprise interrompu

Voir [Ingress public géré par l'hôte](./infrastructure.md#host-owned-public-ingress) pour les schémas de manifeste et les prérequis de reprise.

Pour une fenêtre de maintenance contrôlée, conservez les domaines, le TLS et les ports
réservés du propriétaire et utilisez `[{ "path": "/", "deny": 503 }]` pour les emplacements de chaque route.
Validez et appliquez avant de modifier ses services ou ses montages statiques. Le protocole HTTPS renvoie
`503`, `Retry-After: 60` et `Cache-Control: no-store` ; les autres propriétaires conservent leurs
routes. Conservez la génération précédente et la révision du propriétaire de maintenance pour
`infra ingress restore`. N'ouvrez le trafic qu'une fois les vérifications de disponibilité privées réussies.
La restauration de l'ingress modifie le routage, et non les processus applicatifs ou les données. La maintenance
persiste d'un redémarrage du démon à l'autre jusqu'à une publication ou une restauration explicite.

## Accès Console et SSH interactif {#console-access-and-interactive-ssh}

`omnitron access` et `omnitron terminal` utilisent les mêmes services et la même politique que la Console.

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

Voir [Accès Console](./access.md) pour la saisie des mots de passe, la pagination des comptes et les changements de rôle atomiques. Voir [Espace de travail SSH](./terminal.md) pour les empreintes d'hôtes vérifiées de manière indépendante, la propriété des sessions et la déconnexion par `Ctrl+]`.

| Commande | Résultat |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Signe l'enrôlement examiné sur l'hôte de mise en service hors ligne. Fournissez `--key-file` et `--output` pour écrire l'enrôlement public signé. [Récupération du propriétaire](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Permissions RPC effectives issues du démon en cours d'exécution |
| `omnitron access users` | Annuaire de comptes sécurisé, avec curseur de continuation |
| `omnitron access create` | Crée un compte avec un mot de passe lu depuis une invite masquée ou stdin |
| `omnitron access role` | Changement de rôle compare-and-swap et révocation de session |
| `omnitron access revoke` | Révoque les sessions d'un compte |
| `omnitron node ssh-key` | Inspecte ou approuve explicitement l'empreinte d'un hôte |
| `omnitron node ssh` | Shell interactif via Xec |
| `omnitron terminal list` | Liste les sessions appartenant à cet appelant |
| `omnitron terminal close` | Ferme un terminal détenu |

## Espace de travail fichiers {#file-workspace}

`omnitron files` partage le service de fichiers audité de la Console. Les commandes incluent `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` et `upload-abort`. Toutes prennent en charge `--json` ; les mutations vérifiées utilisent un paramètre `--version` observé. Pour un répertoire donné, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` choisit explicitement un fichier d'archive ou un dossier restauré ; `archive-formats --node <source> --to-node <destination>` sonde la paire de nœuds. Voir [Espace de travail fichiers](./files.md) pour les options, exemples, droits de propriété, limites et procédures de récupération.

Le JSON d'arrêt/statut de pile inclut un champ durable `stopOperation` avec confirmation par nœud.
Une réponse perdue n'est pas confirmée, et la CLI se termine avec un code d'erreur tant que chaque nœud requis
n'a pas acquitté l'arrêt. Voir [arrêts de pile confirmés](./projects.md#confirmed-stack-stops)
pour les nouvelles tentatives, les liaisons d'allocation existantes et les prérequis de mise à niveau.

## Voir aussi {#see-also}

- [Architecture](./architecture.md) — le rôle de chaque composant
- [Démon](./daemon.md) — ce que font réellement `up` / `down`
- [Référence des services](./services-reference.md) — l'interface RPC ciblée par
  chaque commande CLI
- [Console](./console.md) — l'équivalent en interface graphique
