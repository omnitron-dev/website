---
sidebar_position: 3
id: "fr/omnitron/cli"
slug: "/fr/docs/omnitron/cli"
title: "Référence de la CLI"
description: "Recherchez les commandes par tâche, vérifiez ce qu'une revue autorise et trouvez le guide opérateur correspondant."
locale: "fr"
canonicalId: "omnitron/cli"
canonicalSha256: "34a13716b7d844b9"
---

# Référence de la CLI {#cli-reference}

`omnitron <command>` est le binaire unique. Les commandes de gestion utilisent Netron RPC
via `~/.omnitron/daemon.sock`. Les commandes locales de build, de configuration et de migration
s'exécutent dans le processus CLI ; les migrations d'application peuvent s'exécuter sans
démon actif.

Utilisez `omnitron <group> <command> --help` pour vérifier les options disponibles dans votre installation. Cette page suit la [révision source dans l'index de l'API](../reference/api-index.mdx). Certaines commandes nécessitent un contrôleur plus récent que celui d'un paquet publié.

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
| L'ensemble du nœud a-t-il été mis à jour ? | Comparez le paquet et le commit Git dans chaque ligne backend, owner et guardian. Un basculement du backend peut laisser les autres rôles sur un build antérieur. |
| L'observation est-elle récente ? | Vérifiez **Owner RPC**, l'âge de l'observation et l'époque du propriétaire avant d'interpréter l'état des processus. |
| Pourquoi une application en cours d'exécution n'a-t-elle pas de PID ? | Un groupe peut contenir plusieurs processus. Agrandissez votre terminal et lisez les lignes de processus indentées pour voir leurs noms, états et PID. Un tiret signifie qu'aucun PID n'a été fourni pour cette ligne. |
| L'application est-elle prête à servir des requêtes ? | Utilisez `omnitron stack status <project> <stack>` pour confirmer l'état de santé et la release. Un processus en ligne peut encore être en attente d'une dépendance. |

Les pairs plus anciens peuvent omettre une version ou des processus enfants. Considérez `not reported` comme une preuve manquante. Pour l'automatisation, exécutez `omnitron --json remote status edge` et inspectez les rôles et générations d'applications retournés.

## Inspecter une stack {#inspect-one-stack}

Choisissez une question et saisissez les noms issus de `omnitron stack list`. Ce
générateur ne formate que des commandes en lecture seule. Les noms restent dans votre navigateur.
Exécutez vous-même la commande obtenue sur le contrôleur ciblé.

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
démarre une nouvelle paire d'observations. Un dépassement de délai laisse la stack intacte.

Si un prérequis est manquant, [inspectez les changements planifiés](#stack-management)
avant de décider d'un démarrage. Pour un transfert distant, comparez l'opération
avec le [journal de déploiement](#trace-a-deployment). Vous pouvez également
[vérifier le même périmètre dans Console](./console.md#workspace-and-stack-scope).

## Options globales {#global-options}

| Option / Variable d'env.                  | Effet                                                      |
| ----------------------------------------- | ---------------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON lisible par machine ; supprime les spinners et styles |
| `--version`                               | Affiche la version de la CLI                               |
| `--help`                                  | Aide par commande                                          |

Les commandes qui prennent en charge `--json` retournent un seul résultat `{ "ok": true, "data": ... }`
sur stdout ; les erreurs utilisent `{ "ok": false, "error": ... }` sur stderr. La sortie machine
constitue un contrat d'action explicite. Les commandes non prises en charge rejettent l'option **avant
de charger ou d'exécuter leur action**, avec le code de sortie `2`, le code
`JSON_OUTPUT_UNSUPPORTED` et `outcome: "not-started"` ; elles n'effectuent pas
l'opération pour ensuite signaler une erreur de format de sortie. Cela s'applique également à
`OMNITRON_OUTPUT=json`, aux commandes imbriquées et aux alias.

Une commande JSON déclarée qui se termine sans résultat signale
`JSON_OUTPUT_CONTRACT_VIOLATION` et `outcome: "unknown"`. Son opération a peut-être
abouti : inspectez l'état avant de réessayer. Les commandes finies valident leur sortie
et vident stdout et stderr avant de quitter, afin que les exports de journaux volumineux restent complets
lorsqu'ils sont redirigés par tube vers un autre processus. Vérifiez à la fois le résultat JSON et le code de sortie.

## Index des commandes {#command-index}

| Groupe | Commandes |
| ----- | -------- |
| **Cycle de vie du démon** | `up`, `down`, `ping`, `kill` |
| **Installation et remplacement du backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Mises à jour locales du runtime** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update reserve`, `runtime update discard` |
| **Supervision du système d'exploitation** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-transition` |
| **Builds du contrôleur et releases** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Admission des releases** | `stack check-release <project> <stack> <id>` |
| **SDK de développement** | `sdk init`, `sdk dev`, `sdk status`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Projet** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topologie** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Cycle de vie des applications et surveillance** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Informations et système** | `list` (alias `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Monitoring** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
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
| **Sauvegarde** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Nœuds** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Accès et fichiers** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH et Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Application web** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Base de connaissances** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Espace de travail de topologie {#topology-workspace}

`omnitron topology refresh <project> [stack]` capture explicitement les déclarations
de dépendances d'amorçage dans un stockage SQLite privé sans démarrer les applications. Cette commande requiert les droits d'administrateur,
utilise des processus lecteurs distincts et bornés et retourne les échecs par application tout en
conservant les dernières métadonnées réussies. Les lectures de graphe restent accessibles aux utilisateurs en lecture seule.
Actualisez après des reconstructions d'applications ou de dépendances ; inspectez les horodatages source/capture et les
avertissements de couverture avec `project topology` ou `topology show`.

Utilisez `omnitron topology refresh <project> <stack> --release <id>` pour lire les
déclarations d'une candidate préparée pour une stack locale gérée de manière indépendante.
L'administrateur peut les capturer pendant que la release précédente est en cours d'exécution. Consultez
[préparation de release locale](./releases.md#pin-a-local-stack).

`omnitron topology show <project> <stack>` lit le placement configuré, souhaité et observé.
`export` écrit un fichier JSON portable ; `draft <project> <stack> <file>` enregistre un
brouillon protégé par révision ; `plan` le valide ; `apply <project> <stack> <plan-id>`
accepte cette cible. L'acceptation ne modifie pas la configuration exécutable et n'exécute pas de
migration. Consultez [revue de topologie, permissions et limites](./topology.md).

## Migrations de base de données {#database-migrations}

`omnitron migrate [status|verify|up|down]` utilise `omnitron.migrations.ts` par
défaut. `--config` sélectionne une configuration ; `--daemon` sélectionne explicitement la
base de données du démon. `up --dry-run` prévisualise, `up --to NAME` sélectionne un préfixe et
`down --steps N` annule un suffixe. `verify` se termine avec le code 2 lorsque l'intégrité est
inconnue ou incohérente. Les commandes directes `up` et `down` nécessitent une installation autonome. Pour un changement de schéma sur un contrôleur en cluster, utilisez le workflow de schéma backend soumis à revue. Consultez [configuration et récupération des migrations](./migrations.md).

## Remplacement du backend {#backend-replacement}

`backend status --json` indique si le démon en cours d'exécution prend en charge l'exécution résidente. `backend upgrade <sealed-dist> --check` valide une version candidate et son artefact de restauration. Sans `--check`, il ne remplace qu'un backend en mode résident. `backend abort <checkpoint>` annule la préparation avant le retrait ; `backend recover <checkpoint>` refuse de préempter un backend actif sans rapport ; il peut réconcilier un successeur vérifié lorsque la publication de la sélection de démarrage a été interrompue. Passez `--check` (`omnitron --json backend recover <checkpoint> --check`) pour effectuer une inspection en lecture seule d'une activation interrompue pendant que l'API publique du backend est indisponible ; `--check` n'accorde jamais le contrôle, n'écrit pas de reçus et ne démarre pas de backend. Pour une installation utilisateur macOS gérée dont la source préparée restaurée a publié un certificat de disponibilité puis s'est arrêtée sous un blocage `unconfirmed`, exécutez `omnitron --json backend recover --certified-source --check` pour inspecter l'enregistrement certifié et `omnitron --json backend recover --certified-source --review <sha256>` pour autoriser la poursuite sur la même version, sans les combiner avec un argument de point de contrôle ni d'autres options de récupération. Le passage de `--review` avec un point de contrôle positionnel est rejeté afin qu'une inspection ne puisse pas exécuter accidentellement une récupération.

`omnitron backend install <sealed-runtime>` copie une version vérifiée dans le stockage permanent sans l'activer. `omnitron backend installation --json` indique sa sélection de démarrage et toute activation inachevée. `omnitron backend select <sha256>` sélectionne une version installée uniquement lorsque le backend et le propriétaire d'exécution sont arrêtés. Les installations en cours d'exécution utilisent `backend upgrade` ; cette commande valide la sélection une fois le backend prêt et conserve l'artefact de restauration. Le lanceur stable est `$OMNITRON_HOME/runtime/bin/omnitron`.

Le lanceur suit la CLI sélectionnée tout en conservant l'amorce de gestion distincte pour la récupération. Si une mise à jour précédente a laissé le lanceur sur une ancienne version, exécutez `omnitron backend launcher --json` avec la CLI actuelle. Cela vérifie le runtime installé sélectionné et actualise atomiquement le lanceur sous le verrou d'installation. Cela ne sélectionne pas un autre backend ni ne redémarre de services ou d'applications, et refuse toute activation inachevée. Les appels courants d'aide et de version lisent la sélection privée sans répéter l'admission complète de l'artefact backend ; les démarrages et transitions du backend continuent de vérifier l'intégralité du runtime scellé.

Avant de planifier un redémarrage du propriétaire, installez la version candidate, puis exécutez sa CLI sur l'instance.

```sh
omnitron --json backend select <installed-sha256> --check
```

Le résultat identifie la version actuelle, la version proposée ainsi que la portée de la migration. Vous pouvez exécuter cette vérification pendant que les applications sont en ligne. La sélection répète les vérifications sous le verrou d'installation une fois le backend et le propriétaire arrêtés. Un worker supervisé indépendamment avec la coordination de cluster désactivée compare l'intégralité de son registre de migrations SQLite entre les deux versions. Les contrôleurs, les workers enregistrés et les installations sans rôle géré avéré comparent les deux registres. Les migrations de worker modifiées nécessitent une transition de données distincte. La réussite d'une vérification de sélection à froid n'établit pas la compatibilité avec un propriétaire actif. Utilisez `backend upgrade --check` pour prendre cette décision.

La révision du backend à chaud nécessite `backendHandoffReviewProtocol: 1` sur le contrôleur et le guardian. `backend upgrade <sealed-dist> --check --json` indique le contrôleur révisé, le condensat de configuration et les tentatives de sauvegarde exactes. L'application ne peut annuler que ces tentatives détenues via leurs révisions de journal. La version candidate valide toujours le point de contrôle figé avant le retrait ; la révision ne publie pas de certificat de récupération. Les résultats inconnus et les nouvelles tentatives de sauvegarde bloquent la transition. Une mise à niveau autonome effectue une nouvelle admission dans cette commande ; un `--check` séparé constitue une inspection, et non une approbation persistante. Les plans de flotte et local-sync conservent leur autorité révisée d'un appel à l'autre.

Pour les services indépendants pris en charge, `omnitron backend guardian prepare <sealed-runtime>` enregistre un plan de transition privé. `omnitron backend guardian apply <plan>` l'applique ou le reprend tout en conservant le propriétaire d'exécution et les processus d'application. La version existante du backend est restaurée sous le guardian mis à jour.

`omnitron backend schema prepare <sealed-runtime>` lit la base de données maître et enregistre un plan pour les ajouts compatibles explicitement révisés. `omnitron backend schema apply <plan>` l'applique ou le reprend sous le verrou de migration partagé. Après une restauration, `prepare <sealed-runtime> --from-plan <applied-plan>` lie la même extension déjà appliquée à une version candidate corrigée, en vérifiant les runtimes d'origine et l'historique exact de la base de données. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` exige exactement ce plan appliqué pour une mise à niveau ou une restauration entre ses deux versions scellées. Les ponts hérités, les définitions modifiées, les bases de données étrangères et les transitions de schéma de nœud local sont refusés.

**À partir d'Omnitron 0.4.13 :** `backend select <installed-sha256> --schema-plan <applied-plan>` admet une sélection à froid après une extension maître déjà appliquée. La commande vérifie le reçu privé publié, les versions scellées d'origine, la base de données réelle et l'historique complet des migrations. Une version candidate ultérieure doit posséder exactement la même arborescence de migrations maître et nœud que la cible du plan. La commande se contente d'inspecter la base de données ; elle n'applique aucune migration et n'approuve aucune nouvelle extension. La sélection effective nécessite toujours que le backend et le propriétaire soient arrêtés. `--check` effectue également la révision habituelle de l'infrastructure et peut refuser l'opération tant qu'une autre opération reste non résolue.

Utilisez la CLI de la version candidate pour `backend upgrade --check`. Elle vérifie les contrats de cycle de vie déclarés du propriétaire avant de drainer ou de déléguer ; un propriétaire incompatible nécessite une transition planifiée du propriétaire. `backend status --json` inclut `execution.ownerCapabilities` lorsque le backend les signale.

### Récupération après un plantage du propriétaire d'exécution {#recover-after-an-execution-owner-crash}

Un arrêt brutal du propriétaire peut laisser des processus d'application actifs. Un nouveau propriétaire ne peut pas adopter leurs descripteurs de processus natifs, et un démarrage normal refuse un reçu d'arrêt brutal issu du même démarrage système. Conservez les preuves du plantage et préparez un drainage ainsi qu'une restauration spécifiques au nœud avant d'arrêter les applications survivantes.

Sous macOS avec launchd, ou sous Linux avec les services système systemd, `omnitron backend owner-reconcile prepare <worker-pids>` scelle un plan de récupération privé. Fournissez sous forme de liste séparée par des virgules chaque PID d'application, de worker et de descendant enregistré avant le plantage, y compris les processus non-Node. Le plan lie les durées de vie des processus, le démarrage de l'hôte, les services configurés, le journal du contrôleur et le reçu d'arrêt brutal du propriétaire. Linux enregistre également les cgroups configurés ; macOS enregistre le domaine launchd, la session de démarrage native, les descendants observés et leurs groupes de processus conservés. La commande écrit uniquement des enregistrements privés de plan et de scellement ; elle n'ouvre pas SQLite, n'arrête pas les services et n'envoie aucun signal aux applications. Les plans modifiés ou les anciens plans non scellés nécessitent une nouvelle préparation.

Après le drainage approuvé séparément, `omnitron backend owner-reconcile acknowledge <absolute-plan>` exige que les anciennes identités de propriétaire soient arrêtées, que les deux services configurés soient stoppés, que les groupes de propriété observés soient vides, que chaque durée de vie enregistrée ait pris fin et que les sockets d'exécution soient absents du noyau. Des observations inconnues ou incomplètes, ou une modification de la configuration, du journal, de la session de démarrage ou du plan entraînent le refus de la récupération. Seul un socket de propriétaire dont l'obsolescence est avérée peut être supprimé. Le reçu d'arrêt brutal d'origine est archivé ; il n'est jamais modifié pour prétendre à un arrêt propre.

Sous macOS, cette preuve couvre les identités fournies, les descendants observés et les groupes de processus conservés. Les utilisateurs launchd ordinaires ne disposent d'aucun confinement équivalent aux cgroups : un processus déjà détaché et réadopté qui n'a jamais été enregistré dans cette cohorte ne peut pas être découvert de manière fiable. Incluez les descendants enregistrés indépendamment et auditez le drainage ; ne considérez pas une recherche vide par nom de processus comme une preuve. Les observations natives via `ps`, `launchctl`, `sysctl` et `lsof` doivent toutes réussir.

La barrière de démarrage macOS utilise `kern.bootsessionuuid`, partagé avec l'inspection de la durée de vie des processus. Le texte historique `kern.boottime` peut dériver alors que le même noyau continue de fonctionner ; un horodatage modifié ne prouve jamais un redémarrage. Un ancien reçu non propre nécessite une réconciliation explicite même lorsque son texte diffère. Un nouveau plan lie l'UUID actuel tout en conservant le reçu d'origine complet et son hachage. Les anciens plans basés sur le texte d'heure de démarrage doivent être préparés à nouveau. Les anciens reçus réellement propres restent éligibles pour un démarrage normal. Les identités de rédacteur de journaux héritées ou malformées restent non confirmées tant que leur PID est actif ; les diagnostics expliquent l'incertitude et la récupération ne se poursuit qu'une fois l'arrêt natif établi.

Un propriétaire de remplacement compatible consomme l'acquittement une seule fois sous un verrou noyau avant de démarrer les applications. Linux utilise `flock` ; macOS utilise son mécanisme natif `lockf`. Node conserve le descripteur de fichier verrouillé après la sortie de l'utilitaire ; la fin du processus le libère sans supprimer de fichier de verrouillage ni se fier à un PID obsolète. Un enregistrement de consommation durable empêche également toute relecture lorsque la publication finale de l'acquittement échoue. Ces enregistrements privés protègent contre les accès concurrents accidentels et les récupérations interrompues ; ils ne constituent pas des attestations contre un autre processus partageant le même UID de système de fichiers.

Un échec de démarrage nécessite un nouveau plan et de nouvelles preuves natives. Un runtime plus ancien ne disposant pas de ce contrat de récupération ne peut être restauré qu'après qu'un remplacement a effectué un arrêt réellement propre. Ne promettez pas de retour arrière inconditionnel vers un ancien binaire après un autre plantage du propriétaire. L'adoption automatique des processus orphelins n'est pas implémentée.

Voir [les prérequis, la première transition et la récupération](./backend-handoff.md).

## Mises à jour locales du runtime {#local-runtime-updates}

`omnitron runtime` gère la vérification des artefacts natifs. `omnitron runtime update`
gère une transition examinée de la supervision locale, de la Console et des stacks enregistrées.

| Commande | Résultat |
| --- | --- |
| `omnitron runtime verify <directory>` | Vérifie les fichiers scellés, les liens, les bits d'exécution et la compatibilité de l'hôte sans exécuter le candidat |
| `omnitron runtime update prepare <runtime>` | Installe le candidat vérifié et enregistre l'installation actuelle, les sélections de stacks, l'infrastructure et le plan de récupération |
| `omnitron runtime update apply <digest>` | Revérifie et applique une seule fois ce plan SHA-256 exact |
| `omnitron runtime update status [digest]` | Lit le reçu durable hors ligne. Fournir une empreinte vérifie également le candidat installé. |
| `omnitron runtime update reconcile <digest>` | Accepte un candidat actif entièrement observé sans arrêter, démarrer ni rejouer une opération |
| `omnitron runtime update recover <digest>` | Libère une admission interrompue avant l'arrêt, ou restaure et inspecte l'installation précédente après une transition de processus |
| `omnitron runtime update reserve <directory>` | Enregistre un espace de travail de build temporaire sous le verrou de nettoyage local avant la compilation |
| `omnitron runtime update discard <directory>` | Libère et supprime un espace de travail de build temporaire enregistré lorsqu'il n'est plus nécessaire |

Définissez `OMNITRON_UPDATE_PROGRESS=1` pour émettre des événements de progression délimités par des sauts de ligne sur
stderr lors de `omnitron --json runtime update`. Pour un périmètre de développement inchangé
dans un checkout Omnitron propre, `pnpm exec xec update local-auto --status`
inspecte le reçu actuel et `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
prévisualise ou applique le prochain commit qualifié via `local-sync`.

Pour suivre l'avancement d'une mise à jour locale, exécutez `omnitron runtime update status`.
Les agents peuvent utiliser `omnitron --json runtime update status --journal`
pour lire le reçu même lorsque le démon est arrêté ou que le candidat est indisponible.
`receipt.phaseEnteredAt` enregistre la première fois que l'outil de mise à jour est entré dans chaque phase.
Pour obtenir un chemin d'exécutable vérifié, demandez `omnitron --json runtime update status <digest>`.

Exécutez Xec depuis un checkout Omnitron propre pour préparer la mise à jour.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Examinez le périmètre renvoyé, les conditions de disponibilité et les limitations de récupération avant
de l'appliquer. `pnpm exec xec update local-sync --review <digest>` effectue la
transition et peut redémarrer les applications listées. Inspectez
`pnpm exec xec update local-sync --status` après une réponse interrompue ; ne
répétez pas une opération incertaine. Si le candidat sert déjà l'état
examiné, utilisez `pnpm exec xec update local-sync --review <digest> --reconcile`.
La restauration utilise `pnpm exec xec update local-sync --review <digest> --rollback`.
Le répertoire de cache doit être privé pour l'utilisateur courant. Xec réutilise un runtime
vérifié pour le même commit et le même producteur Node natif ; un checkout modifié nécessite
une nouvelle préparation. Dans le checkout de développement, il découvre également le build
de release local terminé pour ce commit, cette plateforme, cette architecture et cette version de Node exacts.
Les octets sont vérifiés localement avant utilisation, sans autre compilation, copie d'archive ni
requête CI. Un artefact sélectionné invalide échoue à la vérification au lieu de se replier silencieusement
sur un autre build. La préparation n'active pas le runtime.

**À partir d'Omnitron 0.4.13 :** la préparation sur l'hôte conserve la preuve du système
de fichiers locale au processus de sa cible vérifiée. La réutilisation contrôle l'identité, les permissions,
le propriétaire et l'heure de modification de chaque entrée sans relire les mêmes contenus. Un fichier,
lien ou manifeste modifié invalide cette preuve ; restaurer les anciens octets ne permet pas de la rétablir.
Un nouveau processus ou une copie distincte effectue la vérification indépendamment. Un chemin et un
SHA-256 sérialisés n'autorisent jamais à ignorer la vérification.

L'empaquetage copie jusqu'à quatre paquets indépendants simultanément. L'installation vide les tampons
d'écriture jusqu'à 16 fichiers réguliers ensemble, puis les répertoires après leurs descendants. Chaque
phase attend ses E/S admises avant de renvoyer un échec, et l'installation
ne publie qu'après la réussite de la vérification et de la durabilité. Ces limites réduisent
le travail séquentiel sans modifier l'admission des sauvegardes, de l'état actif ou du rollback.

Dans les builds du dépôt Omnitron contenant `1ffcb13c`, `local-stage` renvoie le
reçu d'installation dès que le runtime scellé est installé. `local-sync`
renvoie le plan préparé pour examen. Un processus distinct récupère le répertoire
de build temporaire. Conservez le même `OMNITRON_DEV_CACHE` lors de l'inspection du nettoyage.

Exécutez `pnpm exec xec update local-cleanup --status` pour voir chaque espace de travail
enregistré, sa dernière tentative de suppression et toute erreur éventuelle. Après une interruption, exécutez
`pnpm exec xec update local-cleanup` pour reprendre. Le worker vérifie l'identité
du répertoire et le verrou de build avant la suppression. Le runtime installé et le reçu
de mise à jour restent disponibles tout au long du nettoyage.

La préparation est en lecture seule par rapport au travail en cours d'exécution. Son plan nomme exactement
les tentatives de sauvegarde détenues localement que l'application de la mise à jour peut annuler. Les restaurations,
les résultats inconnus et les opérations sans propriété locale confirmée bloquent toujours
l'admission ; ils ne sont jamais considérés comme une annulation réussie.

L'état de santé de l'application préparée reste le seuil d'acceptation jusqu'à la vérification
finale. Lors de `apply`, un état de santé dégradé est refusé avant l'admission ou toute modification
de processus ; le plan examiné n'est pas remplacé par une référence plus faible. Une amélioration
seule préserve l'empreinte. D'autres changements, notamment la génération d'application,
la configuration, les rôles et l'infrastructure, nécessitent toujours les contrôles existants.
Cela ne rend pas une rotation de worker compatible avec un plan antérieur. Voir les
[limites d'implémentation et d'activation](./backend-handoff.md#choose-the-update-mechanism).

L'instantané de redémarrage privé conserve son empreinte d'intégrité complète. La comparaison de son
intention de redémarrage n'exclut que les horodatages `loadedAt` du projet, de sorte que le rechargement de définitions
identiques n'invalide pas un plan. La configuration, l'ordre de lancement, l'environnement,
les sélections de release et les identités de propriétaire/d'inventaire restent liés.

L'acceptation finale observe les rôles, les applications, l'état de santé, les surveillances de sources, les définitions
de lancement retenues, la Console et les conteneurs natifs dans un délai unique de 15 minutes.
Une observation de démarrage ou de disponibilité explicitement en attente peut se stabiliser dans ce
délai. Une intention modifiée ou une propriété étrangère provoque un refus immédiat. Une lecture perdue ou
une observation expirée enregistre `recovery-required` sans retirer automatiquement un candidat
potentiellement sain. Inspectez le reçu et réconciliez l'état de service complet,
ou demandez une récupération ; aucune de ces opérations ne répète un démarrage incertain.

Une CLI compilée avec `af43c7e3` signale le délai expiré dans `details.timeoutMs`.
Lorsqu'un sous-système a fourni une observation en attente, `details.lastObservation`
identifie son étape, sa raison et tout PID signalé. La même raison apparaît dans
`receipt.error` lorsque vous inspectez la mise à jour hors ligne. Une observation `console`
peut identifier une publication de la Console en attente. Une observation `applications` peut
nommer l'application en attente d'une nouvelle génération de processus.

L'application de l'empreinte examinée enregistre d'abord `draining`. Dans les builds contenant
`d52ccdde`, un plan avec `consolePublication` alloue le nouveau conteneur nginx
pendant que la Console et les applications actuelles assurent le service. Son ID natif, son port,
sa configuration et son build monté doivent correspondre au plan. Le reçu enregistre le début et
la fin de l'allocation dans `consoleAllocation.target`. Une fois que l'ancienne
Console libère son adresse, le contrôleur démarre ce même conteneur et lit
son marqueur de build via HTTP. Une réponse Docker perdue est réconciliée avec l'ID enregistré.

Sur une instance macOS exécutant `d52ccdde`, launchd peut finir d'arrêter le service
tandis que son conteneur nginx d'origine détient toujours le nom et le port de la Console. Dans
ce cas, la mise à jour signale `The canonical Console belongs to another
allocation` et suspend le démarrage des applications. La même erreur peut bloquer la récupération
sur ce build. Inspectez l'ID d'origine dans `plan.consolePublication.containerId`,
le reçu d'allocation et le build servi via HTTP avant de planifier
une récupération assistée par l'opérateur. Préservez le conteneur existant et sa configuration
jusqu'à ce que l'identité de service soit établie.

Le coordinateur compilé avec `d1068168` vérifie quel conteneur détient le
nom public après l'arrêt supervisé. Il libère le prédécesseur examiné
par son ID Docker complet avant de démarrer le contrôleur sélectionné. Si Docker perd
la réponse, la récupération observe cet ID à l'aide du même reçu de retrait. Un
conteneur différent sur le nom public bloque l'opération. La revérification d'une allocation
prête préserve l'heure à laquelle elle est devenue prête pour la première fois.

Lors de l'admission, le contrôleur met en pause les nouvelles sauvegardes et peut annuler les tentatives
inachevées listées dans le plan. Une tentative déjà terminée est observée sans
la rejouer. Le contrôleur
exige ensuite un certificat de récupération récent et une intention de redémarrage inchangée
avant d'arrêter tout processus. Une nouvelle tentative de sauvegarde ou une révision active modifiée
nécessite un nouvel examen. Le contrôleur actif annonce
`runtimeRestartAdmissionProtocol: 1` pour ce contrat d'admission.

La pause survit au remplacement du backend : le nouveau contrôleur lit le même reçu
de mise à jour natif avant de restaurer les planifications et d'admettre les effets de sauvegarde. Les
planifications enregistrées reprennent après la persistance de `accepted`, `rolled-back` ou `aborted`, même
si la réponse de la CLI a été perdue. Pendant la rétention, un observateur unique ciblé revérifie le
reçu après une seconde. Il n'efface jamais les revendications de sauvegarde inconnues ni ne réécrit les
planifications de l'opérateur. `omnitron backup schedules` signale la pause ; son champ JSON
`admission` inclut l'empreinte/la phase de mise à jour ou une raison `unconfirmed` si
la preuve est manquante ou invalide.

Si l'admission échoue avant l'arrêt, la mise à jour libère sa propre pause et enregistre
`aborted` ; les applications continuent sans redémarrage de rollback. Un accusé de réception de libération
perdu laisse `draining` dans le reçu. La récupération de cette phase ne fait que
libérer l'admission du même plan, sans arrêter ni restaurer les applications.
`omnitron backend status` continue de signaler toute activité et tout blocage de récupération.

Le backend de rollback doit également prendre en charge le démarrage de stack examiné, à moins que chaque stack
ne dispose déjà de l'examen exact de préservation de l'infrastructure enregistré. L'installation d'un nouveau
candidat n'ajoute pas cette capacité au runtime précédent. Pour une installation plus
ancienne, vérifiez d'abord une transition limitée au backend avec
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Une fois cette transition examinée et activée, préparez `local-sync` à nouveau.
L'étape limitée au backend préserve le propriétaire et les applications ; le plan local suivant
couvre leur redémarrage et conserve le backend mis à niveau pour le rollback du propriétaire.
Voir [transfert du backend](./backend-handoff.md) pour son périmètre et son contrat de récupération.

Les vérificateurs programmatiques importent `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` ou
`runtimeDigestRecord` depuis `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` renvoie un contrôle `assertUnchanged()` pour un instantané
vérifié du système de fichiers (`RuntimeArtifact`). Un instantané modifié invalide la
preuve ; il ne constitue pas une autorisation durable d'exécuter ou d'activer.

## Suivre un déploiement {#trace-a-deployment}

Ouvrez **Projets → Déploiements** et sélectionnez la pile cible. Faites correspondre l’identifiant de release et le destinataire à l’opération que vous suivez. Un transfert terminé confirme uniquement la livraison. Vérifiez le lancement et l’état de santé de chaque génération avant de fermer la fenêtre.

| Étape | Commande et preuve |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` écrit une définition de Pipeline pour l’émetteur choisi ainsi que les commits figés du projet et du framework. Relisez son fichier de sortie avant de l’enregistrer. |
| Inspection | `omnitron pipeline show <id>` lit une définition enregistrée, y compris les valeurs d’environnement. Conservez la sortie de manière privée. Utilisez `omnitron pipeline status <runId>` pour une exécution. |
| Vérifier la copie de restauration | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` vérifie la copie PostgreSQL et MinIO arrêtée sur les nœuds enregistrés. |
| Répéter une migration | `omnitron stack prepare-rehearsal <project> <stack> <release>` utilise l’exécution de vérification physique. Ensuite, `omnitron stack rehearse-migrations <project> <stack> <release>` exécute le registre d’applications examiné sur cette copie privée. |
| Tester un retour après écritures | `omnitron stack plan-recovery <project> <stack> <release>` produit une définition liée à la release de retour, au commit de sonde et au nœud d’assurance qualité. Son étape d’assurance qualité exécute `omnitron pipeline qualify-recovery` avec le vérificateur et l’entrée figés. |
| Vérifier l’admission | `omnitron stack check-release <project> <stack> <release>` indique si la cible accepte cette release. Examinez ses éléments bloquants avant d’arrêter quoi que ce soit. |

### Récupérer une réponse perdue {#recover-a-lost-reply}

Inspectez d’abord l’exécution d’origine avec `omnitron pipeline reconcile <runId>`. La réconciliation lit les accusés de réception. Une réponse manquante ne permet pas à elle seule de savoir si le destinataire a déjà agi.

- Pour une release sélectionnée, **confirmez les générations en cours d’exécution** avec `omnitron stack confirm-start <project> <stack>`. Fournissez l’option `--release` d’origine, l’empreinte `--manifest` et `--node-id`. Cela vérifie les applications en cours d’exécution sans lancer une autre copie.
- Pour un arrêt complet, **confirmez l’opération d’origine** avec `omnitron stack confirm-stop <project> <stack>`. Faites correspondre `--operation`, `--source-node` et `--source-host` à l’arrêt examiné.
- Pour une mise à jour locale interrompue, `omnitron runtime update resume-apps <digest> <project> <stack>` prévisualise les applications ignorées après l’échec d’un prérequis. Vérifiez la liste proposée avant de fournir `--review`.

### Inspecter une installation interrompue {#inspect-an-interrupted-installation}

Pour une étape passive interrompue, utilisez `omnitron fleet rollout inspect-stage-fence <node>` avec un inspecteur qualifié. La commande d’administration Linux correspondante est `omnitron service inspect-stage-fence`. Conservez l’observation et vérifiez l’hôte ainsi que les preuves de redémarrage avant d’utiliser `omnitron fleet rollout recover-stage-fence` ou son équivalent local `omnitron service recover-stage-fence`.

`omnitron service recover-installation` examine un programme d’installation arrêté et son bail. Ne retirez que le bail examiné sur l’instance enregistrée. L’étape interne `omnitron fleet retain-bundles` appartient au workflow géré. Conservez son accusé de réception avec l’exécution.

## Cycle de vie du démon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Démarre le démon en arrière-plan. Détecte automatiquement
`omnitron.config.ts` dans le répertoire de travail courant ou dans
tout répertoire parent.

| Option                       | Effet                                                 |
| ---------------------------- | ----------------------------------------------------- |
| `-c, --config <path>`        | Chemin explicite vers `omnitron.config.ts`            |
| `-p, --project <name>`       | Nom du projet initial (par défaut : détection automatique depuis le CWD) |
| `-f, --foreground`           | Exécute le démon attaché au terminal ou au superviseur |
| `--no-infra`                 | Ignore le provisionnement de l’infrastructure Docker  |
| `--no-watch`                 | Désactive la surveillance des fichiers à l’échelle du démon |
| `--master`                   | Premier lancement : configure en tant que master dans un cluster |
| `--slave [host:port]`        | Premier lancement : configure en tant que slave ; adresse master optionnelle |
| `--webapp` / `--no-webapp`   | Active ou désactive le démarrage automatique de l’interface console |

Le démarrage au premier plan rend le contrôle au cycle de vie du démon, et non au gestionnaire de sortie de la CLI. Le processus continue de servir les appels RPC après l’initialisation ; Titan gère son arrêt. Si le démon est déjà en cours d’exécution, un autre `up --foreground` signale cet état et se termine sans démarrer de second contrôleur.

### `omnitron down` {#omnitron-down}

Arrête le démon — arrête proprement chaque projet géré, chaque pile et
chaque conteneur d’infrastructure appartenant à cette installation autonome.
Prend en charge l’option globale `--json` et retourne un code de sortie non nul
si l’arrêt échoue ou si le démon est injoignable.

### `omnitron release preflight` {#omnitron-release-preflight}

Inspecte la disponibilité des outils de build, la capacité configurée des
builders, les tâches actives et en file d’attente, ainsi que la prise en charge
de la publication vers un stockage partagé. Prend en charge `--json` pour la CI
ou les jalons de pipeline.

### `omnitron release builds [project]` {#omnitron-release-builds}

Liste les tâches de build du contrôleur, éventuellement limitées à un
`[project]` enregistré. Prend en charge `--json` pour les agents ou les
clients CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Lit une tâche de build unique par son identifiant, y compris ses jalons, sa
progression et sa dernière erreur. Passez `--follow` pour observer les
transitions de phase jusqu’à la stabilisation de la tâche ; prend en charge
`--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Annule une tâche de build en file d’attente ou en cours d’exécution par son
identifiant sans perturber les emplacements détenus par d’autres projets. Prend
en charge `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Lit la décision d’admission au déploiement pour une pile locale ou distante en
utilisant la même méthode en lecture seule que la boîte de dialogue de
déploiement de la Console. Prend en charge `--json` et retourne un code de
sortie non nul en cas de refus.

| Option | Effet |
| --- | --- |
| `--infrastructure <mode>` | `preserve` : examine un redémarrage d’application sur le même owner et les conteneurs conservés |
| `--prepared <digest>` | Revérifie une source de remplacement préparée exacte |
| `--recovery-release <id>` | Examine une release de retour qualifiée pour les écritures sur le schéma migré |
| `--recovery-run <uuid>` | Identifiant natif de l’exécution de qualification pour la release de restauration |
| `--recovery-probe <commit>` | Commit Git complet de la sonde de restauration d’application qualifiée |
| `--first-write` | Inspecte les applications supervisées et l’admission de première écriture pour une migration additive |
| `--verify-run <uuid>` | Relit une copie physique fermée native lors de l’inspection de première écriture |

### `omnitron ping` {#omnitron-ping}

Vérifie si le démon répond sur son socket. Le code de sortie `0` signifie qu’il
est joignable ; un code non nul signifie que le démon est arrêté ou
injoignable. Prend en charge `--json`.

### `omnitron kill` {#omnitron-kill}

Tue de force le processus du démon local lorsque `omnitron down` ne répond pas.
N’effectue pas de drainage propre des applications ; inspectez ensuite les
processus en cours d’exécution et les accusés de réception de l’owner.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Enregistre les processus de la plateforme auprès du système d’exploitation. En
mode résident, l’owner maintient les applications en cours d’exécution tandis que
le guardian indépendant supervise le backend. En mode couplé, le démon possède
également les processus applicatifs, de sorte que sa défaillance peut les
interrompre. La supervision par le système d’exploitation et la supervision des
applications ont des responsabilités distinctes.

| Commande | Effet |
| ------- | ------ |
| `omnitron service install` | Enregistre la supervision OS ; le mode résident nécessite que le backend et l’owner soient arrêtés |
| `omnitron service install --prepare` | Prépare des définitions de service indépendantes owner/backend sans arrêter les processus |
| `omnitron service install --prepare --owner-runtime <sha256>` | Prépare une version installée de l’owner séparément du guardian/backend sélectionné |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Le compte de service Linux dédié publie son enregistrement de supervision vérifié et conserve le prédécesseur. |
| `omnitron service system-pair <action>` | L’administrateur hôte examine, installe ou démarre la paire systemd dédiée. L’installation et le démarrage exigent l’examen exact. |
| `omnitron service uninstall` | Arrête le démon supervisé et supprime le service |
| `omnitron service status` | Indique si le système d’exploitation assure la supervision et ce qu’il rapporte |

La préparation associe par défaut les deux rôles au runtime scellé sélectionné.
`--owner-runtime` sélectionne un autre owner déjà installé et vérifié par son
empreinte SHA-256 complète. Son exécutable natif et ses capacités déclarées
doivent satisfaire le backend sélectionné. Installez avec le même hash d’owner,
le même hash de backend sélectionné et la même portée de service après l’arrêt
examiné. Répétez `service install --prepare` à l’arrêt pour examiner différents
rôles installés. Le plan enregistré doit toujours appartenir à la même instance,
au même répertoire d’exécution, à la même portée et aux mêmes services natifs ;
son environnement privé validé est conservé à l’identique, y compris les secrets
absents du shell actuel. Les enregistrements sauvegardés invalides refusent la
préparation. L’installation maintient une correspondance stricte des rôles sous
le verrou d’opération du runtime et exige des processus arrêtés ainsi que des
services natifs au repos ; l’absence de PID seule ne suffit pas. Elle n’arrête
pas les services, ne choisit pas de solution de repli et ne met pas à niveau
automatiquement les capacités d’un ancien owner. Les mises à jour du backend
seul utilisent `backend upgrade` et conservent l’owner actuel.

| Plateforme | Portée (`--scope user\|system`) | Fichiers écrits |
| -------- | ------------------------------ | --------------- |
| macOS | `user` (par défaut pour master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` en mode résident) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` en mode résident) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` en mode résident) |
| Linux | `system` (par défaut pour slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` en mode résident) |

**Les redémarrages ne surviennent qu’en cas de plantage**, de sorte que `up` et
`down` conservent leur signification habituelle. Un `omnitron down` propre se
termine avec le code 0 et reste arrêté ; un plantage ou un `SIGKILL` se termine
anormalement et entraîne une relance (`KeepAlive={SuccessfulExit:false}` sur
launchd, `Restart=on-failure` sur systemd). L’installation du service ne vous
prive pas de `down`.

En mode couplé, le superviseur exécute le même `daemon-entry.js` que celui forké
par `omnitron up` — un seul chemin de code de démon avec deux lanceurs — et ce
point d’entrée maintient un verrou PID d’instance unique, de sorte que les deux
ne peuvent jamais se lier simultanément.

## SDK de développement {#development-sdk}

À partir d'Omnitron 0.4.9, le démarrage ou le redémarrage d'une application source
actualise ses contextes esbuild existants avant le lancement. Une installation de paquet
réparée est de nouveau résolue même lorsque les fichiers source de l'application n'ont pas changé.
La CLI et les appels RPC ne signalent un succès que pour les applications confirmées en ligne ;
inspectez un lancement échoué ou en cours avant de réessayer.

| Commande | Résultat |
| --- | --- |
| `omnitron sdk init` | Préparer le hook pnpm de l'espace de travail consommateur et le fichier de verrouillage de distribution |
| `omnitron sdk dev [checkout]` | Sélectionner un SDK local et le surveiller ; `--stack <name>` active l'actualisation des applications locales surveillées ; `--reuse-only <digest>` réutilise un build vérifié sans recompiler |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Compiler le SDK, démarrer une arborescence de travail locale arrêtée sur l'infrastructure examinée et poursuivre la surveillance. Ajoutez `--no-watch` pour une exécution unique. |
| `omnitron sdk status [--stack <name>]` | Vérifier les imports et afficher la source active. Pour une stack, comparer ses sorties SDK et les générations actuelles du propriétaire avec les reçus d'actualisation enregistrés. Prend en charge l'option globale `--json`. |
| `omnitron sdk prepare [checkout] --check` | Déterminer si la prochaine sélection de développement nécessite un instantané de récupération. Omettez `--check` pour le conserver pendant que les consommateurs sont en service. |
| `omnitron sdk reconcile --stack <name> --check` | Inspecter un lancement de SDK enregistré par rapport au propriétaire. Omettez `--check` pour confirmer un lancement acquitté. |
| `omnitron sdk adopt --stack <name> --check` | Avec les consommateurs arrêtés, passer en revue les fichiers actuels. `--review <digest>` accepte l'état examiné et conserve dans l'historique la tentative précédente incertaine. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Restaurer ou préparer une transition examinée de SDK de registre figé avec des artefacts de retour arrière explicites |
| `omnitron sdk vendored` | Restaurer les archives SDK intégrées au dépôt et vérifier l'intégrité de leur fichier de verrouillage, des fichiers installés et des paquets transitifs |
| `omnitron sdk recover [--stack <name>]` | Restaurer les octets du SDK conservés et les liaisons de dépendances sans recompiler ni réinstaller |

Chaque commande accepte `--project-dir <path>`. La sélection du développeur est locale à la machine.
L'observateur s'exécute au premier plan dans `sdk dev` ; l'enregistrement de la sélection ne crée pas
d'observateur en arrière-plan. Laissez cette commande s'exécuter ou relancez-la après sa fermeture.

`recover` nécessite une transition conservée avec une propriété de fichiers vérifiée et des applications
source arrêtées. Avec `--stack`, il vérifie également la stack locale nommée. Il refuse d'écraser
des modifications non liées ou des sorties dont la propriété n'a pas été enregistrée avant un build ou une
installation interrompus. La récupération restaure les octets et les liaisons ; elle ne redémarre pas les
applications ni ne certifie leur disponibilité. Inspectez `sdk status` et l'état examiné de la stack
avant de reprendre le travail.

À partir d'Omnitron 0.4.9, `sdk status` vérifie également les entrées de build Turbo actuelles,
le producteur Node natif et les empreintes de sortie. Il ne signale un build à jour que lorsqu'ils
correspondent au point de contrôle de build enregistré. Des sources ou dépendances modifiées, un build
incomplet ou un point de contrôle plus ancien nécessitent `sdk dev` pour recompiler ; l'inspection
n'installe, ne compile et ne redémarre jamais d'applications.

La surveillance du SDK utilise Xec Loader pour l'observation du système de fichiers. À partir d'Omnitron 0.4.9,
les répertoires surveillés et les fichiers partagés suivent le graphe de tâches Turbo ; les entrées Turbo
déterminent si une modification nécessite un build. Déclarez les entrées de build dans Turbo, y compris
les générateurs et la configuration partagée. Les racines de surveillance non prises en charge ou non bornées
produisent une erreur explicite. Les enregistrements atomiques sont détectés, les changements sont regroupés
et les modifications effectuées pendant un build sont traitées par la suite. Les sorties générées et les
dépendances installées ne déclenchent pas de boucle de recompilation. L'annulation ferme les observateurs
et attend la stabilisation du build actif.
Voir [développement SDK local et déploiements depuis un registre](./releases.md#local-sdk-development-and-registry-deployments).

## Gestion des projets {#project-management}

Un *projet* est un dépôt unique contenant plusieurs stacks nommées. Enregistrez le dépôt
une seule fois ; les configurations des sous-répertoires apportent des stacks à ce propriétaire. Voir
[projets et stacks](./projects.md) pour la composition et la consolidation sûre.

| Commande | Effet |
| ------- | ------ |
| `omnitron project add <name> <path>` | Enregistrer un dépôt une seule fois |
| `omnitron project configuration list <project>` | Lister les sources de configuration détenues |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Importer chaque stack source ; l'option facultative `--registration` conserve un ancien espace de noms |
| `omnitron project configuration detach <project> <name>` | Restaurer une source importée en tant qu'enregistrement autonome sans redémarrer les applications |
| `omnitron project topology` (projet facultatif, `--stack <name>`) | Dépendances configurées et avertissements de couverture ; prend en charge l'option globale `--json` |
| `omnitron project list` (alias `proj list`) | Lister les projets enregistrés |
| `omnitron project remove <name>` | Désinscrire (ne supprime pas les fichiers) |
| `omnitron project scan` | Analyser les amorçages d'applications et signaler leurs besoins en infrastructure |

Alias : `omnitron proj` fonctionne de la même manière que `omnitron project`.

## Gestion des stacks {#stack-management}

Une *stack* est un environnement nommé au sein d'un projet (valeurs typiques : `dev`, `staging`, `prod`). Les stacks limitent la portée des déploiements et de l'infrastructure à un sous-ensemble des applications du projet.

| Commande | Effet |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Toutes les stacks de tous les projets (filtrer avec `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Créer une nouvelle stack (`-t, --type local\|remote\|cluster`, par défaut `local` ; `-a, --apps` noms séparés par des virgules ou `all`, par défaut `all`) |
| `omnitron stack delete <project> <stack>` | Supprimer une stack |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | État par application au sein de la stack (et attente facultative de confirmation de déploiement distant) |
| `omnitron stack progress <project> [stack]` | Dernière observation de transfert distant par stack, nœud et application, incluant son identifiant d'opération et tout identifiant de release |
| `omnitron stack diagnose <project> <stack>` | Vérifications de prérequis en lecture seule et changements planifiés avant le démarrage |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | Aperçu ou confirmation administrateur des [observations de conteneurs préservés](#revalidate-local). Laisse les applications arrêtées ou en cours d'exécution telles quelles. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Aperçu ou confirmation administrateur d'un [rechargement Lua de passerelle locale](#reload-local-gateway) sur une stack locale d'arbre de travail en cours d'exécution avec des conteneurs préservés (`--revalidate` vérifie après un redémarrage Docker). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Vérifiez les modifications de la passerelle locale après un démarrage à froid sans lancer les applications.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Récupérer une release manquante depuis le magasin configuré, vérifier l'admission cible et préparer les archives sur une stack locale ou distante |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Démarrer la stack. Une release explicite devient la sélection locale durable. Les démarrages ultérieurs la réutilisent. |
| `omnitron stack start <project> <stack> --working-tree` | Démarrer une stack locale arrêtée à partir de sa source enregistrée et effacer sa sélection de release. Les stacks en release uniquement refusent cette option. |
| `omnitron stack resume <project> <stack>` | Reprendre la release conservée sur les nœuds lors d'un arrêt confirmé de cluster. Les résultats partiels et non confirmés se terminent avec un code de sortie non nul. Inspectez chaque nœud dans la sortie `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Inspecter chaque cible avec `--dry-run`. Par défaut, arrête les applications et les conteneurs tout en conservant les volumes. Ajoutez `--keep-infrastructure` pour arrêter les applications tout en préservant les conteneurs et leur propriété. Utilisez le même mode et le même condensat pour l'exécution. |
| `omnitron stack runtime <project> <stack>` | Afficher les détails d'exécution (conteneurs, ports) |

Un arrêt de maintenance portant uniquement sur les applications désactive également la reprise automatique des applications et préserve la release sélectionnée. Un redémarrage du backend ou du propriétaire ne la relance pas ; utilisez explicitement `stack start`. Les deux modes d'arrêt partagent les mêmes autorisations, la même revue, la même barrière d'exécution et les mêmes reçus par nœud. Un nœud distant hérité qui ne peut pas confirmer la rétention bloque la préparation au lieu de recevoir un repli destructif. Voir [arrêts confirmés de stack](./projects.md#confirmed-stack-stops).

### Après un redémarrage Docker local {#revalidate-local}

Si les mêmes conteneurs sont à nouveau sains mais que leur génération observée a changé, un administrateur peut examiner les preuves sur le backend en cours d'exécution. Cela nécessite une stack locale enregistrée qui possède son infrastructure, une allocation conservée et une approbation existante de démarrage avec préservation.

```bash
omnitron --json stack revalidate sample dev
```

Comparez le projet, la stack, les identifiants de conteneur et les changements dans l'aperçu. Inspectez `data.launch` avant de décider s'il faut confirmer.

| Qu'est-ce qui a changé ? | `data.launch` | Effet de la confirmation |
| --- | --- | --- |
| L'approbation correspond toujours | `unchanged` | L'approbation de lancement enregistrée reste à jour. |
| Seule l'observation native diffère | `renew` | Omnitron renouvelle l'approbation à l'aide de cette observation. |
| Le lancement précédent ne peut pas être reproduit à partir des nouvelles preuves | `separate-review-required` | La surveillance reçoit la nouvelle observation. Le lancement enregistré reste inchangé. |

Si le démarrage nécessite sa propre revue, inspectez-le avec
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Pour confirmer, passez la valeur exacte de `data.digest` à
`omnitron stack revalidate sample dev --review <digest>`. Cela inspecte à nouveau les conteneurs. Un conteneur de remplacement ou un changement de propriétaire, de configuration ou de liaison ingress bloque la confirmation. Aucune de ces deux étapes ne démarre d'applications, ne provisionne de conteneurs, ne sélectionne de release ou n'exécute de migrations.

### Recharger un module Lua de passerelle locale {#reload-local-gateway}

Sur une stack locale d'arbre de travail en cours d'exécution, détenue de manière indépendante et dotée d'un conteneur de passerelle préservé, un administrateur peut passer en revue et recharger un seul fichier `lua/*.lua` existant (mode `0644`) modifié entre deux commits Git distincts de 40 caractères sans arrêter les applications ni remplacer le conteneur.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

L'aperçu lit les deux commits depuis les objets Git locaux, vérifie que `HEAD`, l'index Git et les fichiers montés en direct correspondent à `--to`, valide les quatre montages de passerelle en lecture seule (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`) et renvoie `operation: "reload"` (ou `"adopt"` lorsqu'un rechargement précédemment confirmé attend uniquement la réconciliation du moniteur) ainsi qu'un `digest` SHA-256 de 64 caractères. Confirmez avec `--review <digest>` :

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Le rechargement teste la configuration OpenResty, enregistre un reçu d'intention privé sous `~/.omnitron/gateway-reloads/<container-id>/checkout.json`, envoie un signal `HUP`, attend les workers de remplacement sous le même processus maître et ne renouvelle l'approbation de démarrage enregistrée que lorsque `launch` vaut `renew`. Si l'accusé de réception RPC est perdu pendant la confirmation, la CLI se termine avec un code de sortie non nul et `outcome: "unknown"`, sans réessayer automatiquement ; inspectez la stack et relancez un aperçu avant d'entreprendre une autre action.

Pour une pile locale désactivée, indiquez avec `--retained-stop <uuid>` l’UUID de l’arrêt en vigueur effectué avec `--keep-infrastructure`. Omettez `--revalidate`. Vérifiez les identifiants et les heures de démarrage de tous les conteneurs conservés ainsi que les empreintes Lua. Confirmez en ajoutant `--review <digest>` avec les mêmes commits et le même UUID d’arrêt. Les applications restent arrêtées. Le reçu de la passerelle n’autorise aucune migration du SDK ou de la base.

### Redémarrer avec l'infrastructure préservée {#restart-with-preserved-infrastructure}

Pour une release conservée, inspectez le démarrage avec préservation avant l'exécution :

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Après l'arrêt passé en revue, utilisez le condensat renvoyé pour ce démarrage précis :

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Le démarrage avec préservation revérifie l'admission de la release et les preuves d'infrastructure native. Il ignore le provisionnement, la configuration initiale, les migrations, les téléversements statiques et le provisionnement d'environnement ; toute discordance refuse le démarrage. Une modification du runtime ou du chemin d'installation peut invalider le condensat précédent et nécessiter une nouvelle revue.

`stack stop --keep-infrastructure` sélectionne durablement la politique de préservation. Un démarrage simple ou un démarrage automatique ne peut pas la remplacer silencieusement par une réconciliation. L'option explicite `--infrastructure reconcile` constitue une opération de provisionnement, de configuration et de migration revue séparément. Voir [propriété de l'infrastructure](./infrastructure.md#infrastructure-ownership) pour la limite de responsabilité.

Avant un premier démarrage ou après avoir modifié un environnement :

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Le même rapport apparaît sous **Stacks → Diagnose** dans Console. La sortie JSON inclut `checkedAt`, `durationMs`, `status`, des `checks` structurés et une couverture `deferred` explicite. Le code de sortie `0` signifie que les vérifications de prérequis ont réussi, éventuellement avec des créations ou téléchargements planifiés ; `1` signifie que des éléments bloquants ont été détectés ; `2` signifie que les preuves sont incomplètes ou que la requête a échoué. Une vérification de prérequis réussie ne certifie ni les migrations de base de données ni le démarrage des applications. Aucun provisionnement ni aucune migration ne sont effectués.

Les vérifications Docker locales incluent la propriété déclarée des conteneurs, les changements de spécification, l'état de santé, la disponibilité des images et des volumes nommés, les montages liés et les conflits de ports hôtes. Les vérifications des hôtes cibles distants restent explicitement incomplètes ; `infra inspect` et `node check` fournissent des preuves complémentaires. La configuration du projet correspond à la configuration chargée par le démon ; rechargez-la après avoir modifié les fichiers de configuration du projet.

### Déplacer une stack arrêtée vers un nœud vérifié {#move-a-stopped-stack}

| Commande | Ce qu'elle établit |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Capture les déclarations de déploiement portables sur la machine de build qualifiée. |
| `omnitron stack review-host-bindings <project> <stack>` | Lit la configuration hôte publique et les condensats d'unités pour la release et le destinataire. |
| `omnitron host-config attest <profile>` et `omnitron host-config receive <ticket>` | Atteste une configuration privée installée et autorise une installation passive de courte durée sur le destinataire Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Installe les configurations hôtes passées en revue à l'aide du ticket du destinataire. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Vérifie les sous-adresses Monero mainnet émises par rapport à un portefeuille à l'aide d'empreintes salées lues depuis l'entrée standard. |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Passe en revue la release et le destinataire d'une stack arrêtée. Passer le condensat renvoyé à `--review` enregistre ce placement (la confirmation s'effectue au lancement avec `stack confirm-start --journal-run <ids...>`). |

Une décision de placement identifie la destination. Vérifiez l'état d'exécution et les données applicatives après le lancement. [Cycle de vie des releases](./releases.md)

## Cycle de vie des applications {#app-lifecycle}

`omnitron watch` contrôle l'observation des sources pour une application. Utilisez `omnitron watch status <app>` pour inspecter son enregistrement, `omnitron watch suspend <app>` pour le suspendre pendant que le processus s'exécute, et `omnitron watch resume <app> <receipt>` pour restaurer cet enregistrement en vue des modifications futures.

Ces commandes acceptent un argument `[app]`. Sans application précisée, elles s'appliquent à **toutes** les applications gérées.

`start`, `stop` et `restart` produisent uniquement une sortie texte et rejettent `--json` et `OMNITRON_OUTPUT=json` avant d'entamer une action. Utilisez `omnitron list --json` pour obtenir une observation structurée de l'état résultant des applications.

| Commande | Effet |
| ------- | ------ |
| `omnitron start [app]` | Démarrer une application nommée via le démon en cours d'exécution. Un démarrage global peut également démarrer un démon arrêté. |
| `omnitron stop [app] [-f]` | Arrêter les applications sélectionnées. Passez `--force` pour demander un arrêt forcé. |
| `omnitron restart [app]` | Arrêt + démarrage |
| `omnitron reload [app]` | Recharger une application supervisée nommée un enfant à la fois. Les applications classiques redémarrent. La commande groupée actuelle déclenche un redémarrage complet. |

Utilisez un nom d'application complet tel que `omnitron start project/test/api` ou `omnitron stop project/test/api` pour limiter la requête à un seul groupe de processus. Une application existante utilise sa définition de lancement enregistrée, y compris après un rechargement de projet. Un nom court partagé par deux stacks impose à l'opérateur de sélectionner le nom complet. Lorsqu'un handle enregistré est manquant, le démarrage et le redémarrage acceptent une déclaration issue du projet et de la stack correspondants. Si un démarrage nommé ne parvient pas à joindre le démon, il se termine avec une erreur. Le démarrage du démon avec `omnitron up` peut également démarrer ses stacks configurées. Utilisez `omnitron stop all` pour cibler toutes les applications gérées. Ces opérations nécessitent un démon réactif. Confirmez toujours l'état observé des applications avec `omnitron list --json` après un message indiquant que le démon est indisponible ou une connexion interrompue au lieu de réessayer à l'aveugle. Utilisez `omnitron down` pour un arrêt explicite du démon.

Un `stop` nommé contrôle le groupe de processus actuel ; il ne rend **pas** persistante une exclusion d'application dans une stack activée. Un démarrage ultérieur de la stack ou une récupération au démarrage peut relancer cette application. N'utilisez pas un reçu d'arrêt réussi comme une garantie qu'un port ou une identité de charge de travail reste disponible pour un remplacement. `stack stop` enregistre une intention durable pour **l'ensemble de la stack** ; il ne remplace pas l'exclusion d'une application pendant que ses pairs restent actifs. Le [contrat de propriétaire délimité](./backend-handoff.md#owner-compatibility) fournit la barrière de bas niveau, mais le cycle de vie public par application n'expose pas encore cette garantie.

## Informations {#information}

| Commande | Effet |
| ------- | ------ |
| `omnitron list` (alias `ls`) | Une ligne par application, puis une par processus de la topologie |
| `omnitron status` | Vue d'ensemble du démon (applications, disponibilité, leader, infrastructure) |
| `omnitron config [--json]` | Affiche la configuration résolue de l'écosystème |
| `omnitron init [--force]` | Génère un projet de démarrage dans le répertoire courant. L'écrasement d'une configuration existante nécessite une confirmation ou l'option explicite `--force`. |
| `omnitron init --existing --check` | Prévisualise les déclarations de framework et la configuration pour un paquet ou un espace de travail existant. |
| `omnitron init --existing` | Génère une configuration d'application et de stack vide pour l'enregistrement. |

L'annulation de l'invite d'écrasement avec Ctrl+C préserve la configuration existante et quitte avec le code d'état `130`. Le remplacement non interactif nécessite `--force`. À partir d'Omnitron 0.4.15, `--automation`, `--database` et `--service` sélectionnent des capacités indépendantes pour un nouveau [modèle de projet](./projects.md#choose-a-project). Pour les espaces de travail existants, suivez le [guide d'enregistrement](./projects.md#bring-an-existing-project).

**Lire les lignes enfants de `omnitron list`.** Chaque ligne indentée correspond à une entrée de la topologie de processus de l'application, et deux de ses colonnes indiquent une information qu'un simple nombre ne peut pas exprimer.

Une entrée de pool — c'est-à-dire déclarant `instances > 1` — exécute plusieurs processus et la ligne affiche l'un de leurs PID ; elle affiche donc également le nombre de workers actifs : `transform (worker) ×2`. Lorsque ce nombre a dérivé par rapport à ce que déclare la topologie, il apparaît sous la forme `×1/2` en jaune ; `doctor` signale cette même dérive comme une anomalie.

`RST` affiche `-`, et non `0`, lorsque rien ne comptabilise les redémarrages de cette ligne. Le superviseur maintient un compteur de redémarrages par enfant, et un pool n'est pas un enfant du superviseur : pour une ligne de pool, la réponse exacte est donc que cela n'est pas suivi. Afficher `0` rendrait « jamais redémarré » et « non comptabilisé » impossibles à distinguer.

`UPTIME` correspond à la durée d'activité du processus dont la ligne affiche le PID — et non à celle de l'application. Un enfant qui a redémarré il y a une heure au sein d'une application active depuis une semaine affichera une heure.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

La commande utilise les mêmes collecteurs bornés que la vue **System** de Console. Un nœud nommé est interrogé via le maillage authentifié. Le JSON inclut la cible, le temps de collecte, l'exhaustivité et l'instantané complet. Inspectez `snapshot.unanswered` pour identifier les échecs par collecteur. Le code de sortie 1 indique une mesure indisponible, obsolète ou partielle, ou une horloge hôte trop en avance. Le JSON contient tout de même chaque mesure réussie.

Le démarrage d'une stack expose également son résultat en JSON. `outcome: "confirmed"` exige une stack en cours d'exécution, que chaque application déclarée soit en ligne et qu'aucune infrastructure ni aucun nœud ne manque. Une réponse partielle inclut les ressources affectées et définit le code de sortie à 1. Un délai d'attente de transport dépassé laisse le résultat non confirmé. Inspectez la stack et l'historique des déploiements avant de renouveler la requête.

## Surveillance {#monitoring}

Le mode résident utilise des services gardiens indépendants pour l'owner et le backend. Consultez [remplacement du backend](./backend-handoff.md#independent-os-supervision) pour la préparation, la reprise après plantage, la portée système et les limites en cas de défaillance de l'owner.

### `omnitron logs [app]` {#omnitron-logs-app}

Affiche les journaux en continu. Omettez `[app]` pour lire le journal propre au démon.

| Option | Effet |
| ------ | ------ |
| `-f, --follow` | Diffuse les nouvelles entrées en direct |
| `-n, --lines <N>` | Affiche les N dernières entrées (par défaut `50`) |
| `-l, --level <lvl>` | Sévérité minimale parmi `trace`, `debug`, `info`, `warn`, `error` ou `fatal`. Utilisez `unknown` ou un niveau défini par l'application pour une correspondance exacte. |
| `-g, --grep <pattern>` | Filtre les messages par expression régulière |
| `--file` | Lit depuis les fichiers de journaux (bascule automatique lorsque le démon est hors ligne) |
| `--node <name-or-id>` | Lit les enregistrements répliqués depuis un nœud distant enregistré ; ne bascule jamais sur les fichiers locaux |

Utilisez l'identifiant complet de l'application pour les diagnostics en production :

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` résout un nom de nœud ou un préfixe d'identifiant unique via le registre et utilise le même contrat `OmnitronLogs.streamLogs` que Console. `--node` et `--file` sont mutuellement exclusifs. Omettez `--node` pour la machine locale. La sortie JSON enregistre la source et le nœud ; un résultat vide ne prouve pas qu'aucune requête n'a eu lieu.

### `omnitron monit` {#omnitron-monit}

Tableau de bord interactif dans le terminal affichant en direct l'état par processus, le CPU, la mémoire RSS et les compteurs de redémarrages. Appuyez sur `q` pour quitter ; refuse `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Rapport de santé composite du démon et des applications à partir des indicateurs `titan-health`. Omettez `[app]` pour obtenir le résumé complet du démon ; prend en charge `--json` et quitte avec un code non nul lorsque l'état global est dégradé ou défaillant.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Instantané du CPU, de la mémoire, de la latence, des compteurs RPC actuels et de la confirmation du stockage des métriques (`storage.status`). Prend en charge `--json`.

| Option | Effet |
| --- | --- |
| `--local-postgres-waits` | Inspecte les attentes agrégées et les compteurs de tables à l'aide du profil PostgreSQL local du plan de contrôle |

### `omnitron telemetry reset` {#telemetry-reset}

Les administrateurs peuvent effacer séparément les métriques et les journaux d’exploitation dans la CLI ou la Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Avec `--dry-run` (par défaut), les administrateurs vérifient la taille de l’historique sélectionné. `--scope` accepte `metrics`, `logs` ou `both`. La réinitialisation supprime définitivement cet historique pour toutes les applications de la base PostgreSQL du contrôleur, y compris les copies synchronisées. Les traces d’audit, les fichiers et les bases distantes sont préservés. De nouvelles entrées et celles en attente peuvent apparaître ensuite.

Confirmez une seule fois avec `--review <uuid>` dans les deux minutes, avec la même session et le même périmètre. Si la réponse se perd, consultez le reçu avec `--receipt <uuid>` et le même périmètre. Ne relancez pas la réinitialisation.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Vérifie la santé signalée par l'application, la disponibilité déclarée (`readiness`) et l'accessibilité HTTP/TCP. Un processus actif ou un code HTTP 200 ne peut pas prévaloir sur un contrôle applicatif en échec. Sans nom d'application, inclut chaque application locale et l'infrastructure de stack déclarée.

Utilisez `omnitron --json health-check [app]` pour obtenir le même rapport structuré. Les modes humain et JSON quittent tous deux avec le code d'état 1 lorsqu'une vérification est dégradée ou défaillante ; la sortie JSON conserve le détail de chaque vérification et ses motifs.

### `omnitron discover` {#omnitron-discover}

Analyse les conteneurs Docker locaux et les hôtes SSH enregistrés via `OmnitronDiscovery.scanAll` afin de faire apparaître les processus et conteneurs gérés par Omnitron qui ne sont pas encore suivis dans le registre. Utile lors de la reprise d'un parc existant.

## Mise à l'échelle {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Redimensionne un pool de processus déclaré dans une application bootstrap en cours d'exécution. Le nom du processus est obligatoire ; les applications classiques et les processus singletons ne peuvent pas être redimensionnés. Le nombre doit être un entier sûr positif. Un pool fixe accepte une valeur comprise entre 1 et son `maxInstances` configuré (la taille déclarée lorsqu'aucun maximum n'est configuré). Un pool automatique conserve sa taille initiale déclarée comme minimum et utilise son maximum configuré, ou quatre fois sa taille initiale s'il est omis.

Cette opération modifie les membres actifs jusqu'au redémarrage. Elle ne réécrit pas la configuration de l'application ; le redémarrage restaure la taille déclarée et la mise à l'échelle automatique reste active. Le résultat indique le nombre observé pour le pool sélectionné. Pour les agents, `omnitron --json scale <app> <count> --process <name>` renvoie la requête, l'observation et `lifetime: "until-restart"`. Si une requête envoyée expire ou si son issue est inconnue, inspectez ce pool avant de réessayer.

L'owner doit annoncer `processPoolResize@1`. Un owner plus ancien refuse la requête sans modifier l'application. Mettre à jour uniquement le backend n'ajoute pas cette capacité à un owner déjà en cours d'exécution.

## Diagnostics {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Effectue une passe sur l'ensemble de l'installation et signale les problèmes avec les preuves qui les identifient ainsi que la commande permettant de les corriger.

Il lit directement la base de données plutôt que de passer par le démon, car un démon dont le schéma a disparu répond encore parfaitement aux appels RPC.

**Ce qu'il examine.** L'identifiant (`id`) de chaque constat commence par le domaine dont il provient ; ce tableau reprend donc la même liste que la sortie :

| Domaine | Ce qu'il vérifie |
| ---- | ---------------- |
| `daemon` | S'il répond, à quelle vitesse, s'il a redémarré récemment, s'il agrège les métriques |
| `app` | Les applications gérées et leurs sous-processus, ainsi que les ports qu'elles revendiquent par rapport aux ports sur lesquels elles répondent |
| `disk` | L'espace libre sur le système de fichiers de l'instance et l'état RAID ou NVMe sous Linux. [Inspecter une alerte de stockage](./diagnostics.md#host-storage-health). |
| `infra` | Les conteneurs d'infrastructure, leur santé, leurs ports publiés et les conteneurs détachés de la stack |
| `db` | L'accessibilité, les tables nécessaires au démon, les migrations en attente et toute table anormalement volumineuse (bloat) plutôt que simplement grande |
| `build` | Les sources plus récentes que leur résultat de build, les sources jamais compilées et un démon plus ancien que le build qu'il exécute |
| `webapp` | Si Console est bien servie et si son proxy atteint le démon |
| `logs` | Un message dominant les erreurs de la journée ; une répétition dominante sans qu'aucun message unique ne ressorte ; des lignes stockées en double ; une opération réessayée sans limite |
| `alerts` | Les règles d'alerte activées dont l'expression ne peut jamais se déclencher |
| `metrics` | Si des relevés CPU ou mémoire arrivent effectivement |
| `project` | La configuration de chaque projet enregistré, lue depuis le fichier plutôt que depuis le démon |
| `auth` | Quelles méthodes RPC répondent sans identifiants, et si le démon est joignable depuis l'extérieur de cet hôte |
| `doctor` | Une vérification qui a elle-même échoué, afin qu'un angle mort ne passe jamais sous silence |

| Option | Effet |
| ------ | ------ |
| `--json` | Sortie exploitable par machine (voir ci-dessous) |

Le code de sortie est `1` lorsqu'un constat a la sévérité `error`, ce qui permet de l'utiliser comme barrière de contrôle en CI.

**Ce que signifie « aucun problème détecté ».** Une vérification qui ne peut pas s'exécuter est signalée séparément d'une vérification qui s'est exécutée sans rien trouver :

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Une base de données injoignable entraîne l'échec de cinq vérifications et un démon qui ne répond pas en entraîne sept. Sans cette section, un angle mort silencieux et un résultat sain s'afficheraient de la même manière, alors qu'ils orientent l'opérateur dans des directions opposées.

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

`ok` signifie « rien n'a été trouvé » ; `complete` signifie « tout a été examiné ». Une barrière qui ne lit que `ok` ne peut pas distinguer une installation saine d'une installation non examinée.

Les constats portent un `id` stable — `db.unreachable`, `app.port-unreachable`, `infra.detached`, `build.stale-sources`, `auth.anonymous-surface`, `logs.retry-loop`, `project.config-unloadable`, etc. Une entrée `skipped` mentionne l'`id` sous lequel sa vérification aurait produit un rapport, ou `prefix.*` lorsqu'une vérification en produit plusieurs.

`project.config-unloadable` mérite d'être connu avant d'en avoir besoin : le démon refuse de démarrer face à une configuration qu'il ne peut pas charger, plutôt que de démarrer sans aucune application ; ce constat indique donc ce qu'aurait révélé un `omnitron up` en échec dans le répertoire de ce projet. La vérification lit les fichiers plutôt que d'interroger le démon, car un démon conservant en mémoire une configuration chargée des heures plus tôt ne peut pas savoir que le fichier a été modifié depuis.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Diagnostics approfondis pour une application — services exposés, répartition mémoire, requêtes en attente.

| Option | Effet |
| ------ | ------ |
| `--graph` | Affiche le graphe de dépendances DI en direct au lieu de la mémoire et des services |
| `--format <mermaid|dot|json>` | Format du graphe (par défaut `mermaid`) |
| `--focus <token>` | Restreint le graphe à un jeton et à sa clôture |
| `--direction <ancestors|descendants|both>` | Direction de la clôture (par défaut `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Invoque une méthode RPC sur une application gérée :

```bash
omnitron exec api users findById u_42
```

Les arguments sont interprétés comme du JSON lorsqu'ils y ressemblent, sinon comme des chaînes de caractères.

### `omnitron env <app>` {#omnitron-env-app}

Affiche les variables d'environnement résolues pour une application (après fusion des surcharges de projet, de stack et par application), les valeurs secrètes étant masquées par défaut. Prend en charge `--json`.

| Option | Effet |
| --- | --- |
| `--reveal` | Affiche les valeurs secrètes en clair (`admin` uniquement ; appelle `OmnitronDaemon.revealEnv` et enregistre une entrée dans le journal d'audit) |

## Démons distants {#remote-daemons}

Utilisez les mêmes [vérifications des rôles et des processus](#check-a-running-node) pour les nœuds locaux et distants.

| Commande | Effet |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Enregistre un nœud distant (port par défaut `9700`) |
| `omnitron remote remove <alias>` | Supprime l'enregistrement |
| `omnitron remote list` | Liste les nœuds distants enregistrés |
| `omnitron remote status <alias>` | Inspecte les rôles actifs, les observations de l'owner et les processus applicatifs |

## Opérations de flotte {#fleet-operations}

Agrégation sur l’ensemble des nœuds distants (et du démon local).

| Commande | Effet |
| ------- | ------ |
| `omnitron fleet status` | Statut sur l’ensemble de la flotte |
| `omnitron fleet health` | État de santé sur l’ensemble de la flotte |
| `omnitron fleet metrics` | Métriques agrégées sur l’ensemble de la flotte |

Pour un système Linux enregistré, suivez [livraison et transition](./cluster.md#linux-system-delivery).
Pour les artefacts applicatifs, consultez [préparation et publication sur la passerelle](./releases.md#prepare-gateway).

## Cluster (élection du leader) {#cluster-leader-election}

| Commande | Effet |
| ------- | ------ |
| `omnitron cluster status` | Autorité confirmée, motif, fraîcheur du bail, époque et opérations cloisonnées par destinataire. Prend en charge `--json` |
| `omnitron cluster step-down` | Libère le bail actuel en tant qu’administrateur |

Les opérations de cluster nécessitent `cluster.enabled: true` dans la
configuration du démon.

## Secrets (chiffrés au repos) {#secrets-encrypted-at-rest}

| Commande | Effet |
| ------- | ------ |
| `omnitron secret set <key>` | Enregistre un secret via une saisie masquée dans le terminal ou via stdin |
| `omnitron secret set <key> --stdin` | Saisie explicite via stdin pour l’automatisation |
| `omnitron secret get <key>` | Lit un secret déchiffré |
| `omnitron secret list` | Liste toutes les clés (valeurs masquées) |
| `omnitron secret delete <key>` | Supprime un secret |

Le démon stocke une enveloppe chiffrée dans son magasin d’état SQLite ; l’ancien
fichier `~/.omnitron/secrets.enc` constitue une source de migration héritée. Un démon
en cours d’exécution détient exclusivement les écritures dans le coffre. Une écriture RPC
rejetée ne se rabat jamais sur la modification de ses fichiers.

Omettez la valeur pour la saisir sans écho dans un terminal, ou transmettez-la depuis une
source sécurisée sur stdin. L’entrée est limitée à 64 Kio ; un éventuel LF ou CRLF final
est supprimé. Les entrées vides ainsi que les sources conflictuelles (argument positionnel
et `--stdin`) sont refusées. Les valeurs positionnelles restent prises en charge, mais
émettent un avertissement car l’historique du shell et les arguments de processus peuvent
les exposer. `secret get` affiche délibérément la valeur ; ne l’utilisez que lorsque
cette sortie est souhaitée.

Conservez les références dans la configuration du projet, par exemple
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Les références limitent
l’application qui reçoit la valeur. Ne placez pas d’identifiants dans les fichiers source,
les bundles frontend ou les arguments de commande. Le chiffrement au repos ne dispense
pas de protéger la phrase secrète du coffre, les sauvegardes d’état et le compte hôte.

Le déploiement distant transmet la configuration résolue et l’environnement de migration
via le canal stdin SSH de Xec, plutôt que d’intégrer les identifiants dans les arguments de
commande. Le bail de déploiement existant continue de cloisonner ces opérations. La
configuration du nœud est matérialisée dans des fichiers privés (0600) afin que les
applications puissent redémarrer indépendamment du contrôleur ; un administrateur de cet
hôte peut la lire. La sortie de migration utilise le masqueur de diagnostic commun, mais
les applications doivent néanmoins éviter d’afficher elles-mêmes les valeurs secrètes. Les
migrations échouées ou interrompues ne sont pas relancées automatiquement : inspectez
leur journal avant de décider de les exécuter à nouveau.

## Déploiement {#deployment}

### Déploiement de projet — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` exécute soit un pipeline de déploiement en une seule étape
enregistré (vérifié par rapport à `OMNITRON_DEPLOYMENT_TARGET` — voir
[Vérifier un reçu de déploiement](./releases.md#deployment-target)), soit un remplacement
natif de release immuable validé par revue :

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

Vous pouvez également déployer ou restaurer directement une release construite via
`omnitron stack start <project> <stack> --release <id>`. Le retour à une release
précédente suit le même flux validé par revue avec l’identifiant précédent. Pour une
stack locale, consultez [Épingler une stack locale](./releases.md#pin-a-local-stack).

`omnitron deploy app` et `omnitron rollback` sont des refus conservés : ces commandes
se terminent avec un code de sortie non nul sans modifier les applications, car leur
ancien chemin par application ne permettait ni d’installer une version demandée ni de
restaurer un artefact antérieur. Les mutations RPC correspondantes refusent également
l’opération avant toute modification de base de données ou de processus.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Construit un artefact applicatif sans le distribuer ni le démarrer. Pour construire une
release incluant les commits source, les manifestes et les portes de contrôle, utilisez
`omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Affiche les adresses onion de services cachés Tor pour chaque conteneur Tor sur cette
machine, ou restreint l’affichage à un `[project]` et une `[stack]` donnés. Prend en
charge l’option globale `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infrastructure {#infrastructure}

Gère les conteneurs d’infrastructure (Postgres / Redis / MinIO /
personnalisés) provisionnés selon la configuration `omnitronConfig.infrastructure` de chaque application.

| Commande | Effet |
| ------- | ------ |
| `omnitron infra up` | Provisionne et démarre tous les services d’infrastructure |
| `omnitron infra down` | Supprime les conteneurs appartenant à la configuration autonome actuelle tout en préservant leurs volumes. L’option héritée `--volumes` est rejetée. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Inspecte cet hôte, ou résout une stack enregistrée et affiche ses conteneurs locaux ou ses observations distantes par nœud. [Lire l’inventaire](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Affiche les journaux d’un ou de tous les services d’infrastructure |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Ouvre le shell PostgreSQL de la stack locale ou exécute une requête SQL ponctuelle. La commande renvoie le code de sortie du client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Ouvre le shell Redis de la stack locale ou exécute une commande Redis dans la base de données sélectionnée. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Avec `--stack`, prévisualise (`--dry-run`), exécute (`--review` + `--request-id` après avoir arrêté les applications avec `--keep-infrastructure`) ou inspecte (`--status`) les migrations via le propriétaire de stack enregistré (`OmnitronProject`). Sans `--stack` sur un écosystème autonome, exécute les scripts `pnpm run migrate` de l’espace de travail dans l’ordre des dépendances. Voir [Migrations de base de données](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Recrée les conteneurs détenus en réutilisant leurs volumes existants. |

Les mutations directes de l’infrastructure nécessitent une installation autonome. Pour les projets déclarant des stacks nommées, utilisez le cycle de vie du projet et de la stack pour provisionner ou supprimer des conteneurs. Un nœud enrôlé nécessite une admission via le protocole de cycle de vie du cluster. Les opérations directes sur les conteneurs vérifient la propriété et utilisent l’ID Docker observé avant toute suppression.

## Pipelines (automatisation Xec) {#pipelines-xec-automation}

| Commande | Effet |
| ------- | ------ |
| `omnitron pipeline check <file>` | Valide hors ligne une définition JSON et son graphe de dépendances |
| `omnitron pipeline list` | Liste tous les pipelines |
| `omnitron pipeline show <id>` | Inspecte une définition et sa révision actuelle |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Crée une définition JSON ou remplace sa révision validée par revue sans écraser les modifications concurrentes |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | Enregistre de manière persistante une requête stable validée par revue sans l’exécuter |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Revendique et démarre une requête préparée une seule fois |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Reprend un point de contrôle validé par revue sans rejouer le travail déjà effectué |
| `omnitron pipeline reconcile <runId>` | Inspecte les reçus de lancement distants sans distribuer de nouvelles tâches |
| `omnitron pipeline run <id> [--params-file <file>]` | Lit la révision actuelle et la soumet pour exécution |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Inspecte les étapes, les tentatives, le statut, la sortie conservée et la vérification facultative du reçu shell |
| `omnitron pipeline cancel <runId>` | Demande l’annulation et attend la fin de l’exécution détenue |

Toutes les méthodes RPC de pipeline requièrent `admin`. Les paramètres sont des données, et non des substitutions de source. Les exécutions échouées, annulées ou interrompues produisent un code de sortie non nul pour la commande de statut. Consultez [Automatisation Xec](./automation.md) pour les définitions, les limites et le comportement de reprise.

## Sauvegardes {#backups}

| Commande | Effet |
| -------- | ----- |
| `omnitron backup create [database]` | Sauvegarder une base de données, ou chaque base de données de pile provisionnée localement sans argument |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Capturer le contenu actuel des objets d'un bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Capturer l'identité onion d'une pile |
| `omnitron backup full` | Parcourir les bases de données de pile, les buckets MinIO déclarés, les clés Tor et l'état du daemon sur cet hôte |
| `omnitron backup list` | Lister les sauvegardes avec leur identifiant, leur pile, leur cible et leur bucket |
| `omnitron backup restore <id>` | Restaurer vers l'origine enregistrée |
| `omnitron backup schedule <target> <cron>` | Planifier une base de données, `all` pour toutes les bases de données ou une passe `full` |
| `omnitron backup schedules` | Afficher les planifications configurées, leur dernier résultat et la prochaine exécution |
| `omnitron backup unschedule <target>` | Supprimer une planification |

Pour exclure une base de données locale d'une passe récurrente `all` ou `full`, configurez une
[exclusion de base de données planifiée](./configuration.md#scheduled-database-exclusions)
sur le daemon qui détient sa planification. `omnitron backup schedules` identifie
les bases de données disponibles uniquement pour une sauvegarde manuelle. Sa sortie JSON inclut les
`scheduledDatabaseExclusions` chargées ainsi que les `excludedDatabases` de chaque passe. Une commande manuelle
`omnitron backup create catalog/dev/cache` capture toujours la base de données sélectionnée.

Utilisez le projet et la pile explicites pour les sauvegardes de ressources. L'infrastructure conservée
pendant que les écrivains applicatifs sont arrêtés reste adressable. Le daemon vérifie
la propriété du conteneur et utilise son identifiant immuable. L'index d'archives enregistre le
projet, la pile et le bucket ; une restauration refuse une origine indisponible au lieu de
choisir une autre pile. Les archives héritées sans métadonnées d'origine nécessitent exactement
une cible locale éligible. Les archives d'objets héritées font référence au bucket `storage`.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

La création et la restauration requièrent un administrateur. Les clients CLI et Console partagent le
contrat Netron `OmnitronBackups` ; `createArtifactBackup` accepte
`{ project, stack, kind: 'storage-objects', bucket }` ou
`{ project, stack, kind: 'tor-keys' }`.

Une passe `full` signale chaque cible indépendamment, y compris les inventaires de buckets non déclarés
et les échecs. Elle couvre les ressources provisionnées sur le daemon récepteur ;
elle ne contacte pas automatiquement les daemons distants. L'inventaire des buckets MinIO provient
des `buckets` déclarés de la pile. Une capture d'artefact explicite peut désigner un autre
bucket sur ce même service provisionné.

Le contenu des objets transite en flux continu via le pipeline de sauvegarde partagé avec une concurrence bornée.
Chaque opération possède un répertoire d'identifiants privé ; les identifiants n'apparaissent pas dans
les arguments de commande de l'hôte. Un instantané n'est publié qu'après le transfert et la validation
de l'archive. Les modifications d'inventaire pendant la copie, les noms d'objets non pris en charge et les noms
qui entrent en collision sur un système de fichiers portable provoquent un échec explicite.

Ces archives d'objets préservent les octets actuels, mais pas l'historique des versions S3, les politiques,
les métadonnées d'objet ni les étiquettes. Une passe complète n'est pas un instantané atomique entre services.
Mettez les écrivains au repos lorsque la cohérence applicative est requise. La restauration écrase les
clés archivées, laisse les autres clés intactes et nécessite un bucket existant. Si la restauration
est interrompue, réconciliez la destination avant de relancer les écrivains.

Les dumps de base de données utilisent un fichier temporaire privé et une échéance unique pour le processus local,
la compression, les écritures de fichiers et la publication. Le budget de transfert par défaut d'une base de données est de
30 minutes par dump ou restauration. Configurez-le sur chaque daemon, comme décrit dans la
[politique de sauvegarde des bases de données](./configuration.md#database-backup-policy). La destination
est créée en mode exclusif ; un fichier existant n'est jamais écrasé. Le contenu du fichier et
le répertoire contenant sont synchronisés avant qu'une publication réussie ne soit acquittée. Si la publication
ou l'indexation ne peut pas être confirmée, une destination complète est conservée et l'erreur
indique le fichier ainsi que l'incertitude. Inspectez ce chemin et l'index des sauvegardes avant
de répéter l'opération.

Les enregistrements historiques `.meta.json` ne sont supprimés qu'après que l'index SQLite
a confirmé durablement la même identité et les mêmes métadonnées. Une erreur de base de données, un enregistrement en conflit ou
un échec de suppression de fichier conserve la source pour une nouvelle tentative ultérieure. Cela protège l'index ;
cela ne vérifie pas qu'une archive peut restaurer les données de son application.

Les requêtes échouées, une capture partielle et une passe de capture vide renvoient un code de sortie CLI
non nul. Les mutations de restauration et de planification nécessitent un acquittement positif.
Les commandes de lecture distinguent les données de diagnostic manquantes d'un index vide et affichent toujours
les piles non couvertes lorsqu'aucune sauvegarde ni planification n'existe. Une passe planifiée précédemment en échec
reste signalée comme avertissement dans une requête d'état par ailleurs réussie.

`omnitron backup schedules` signale le budget effectif de transfert de base de données à côté
des planifications et de leurs derniers résultats ; `--json` renvoie les mêmes données de diagnostic.
Un budget expiré correspond à une opération échouée, jamais à une sauvegarde partielle réussie.
Les restaurations PostgreSQL ignorent les fichiers de démarrage personnels de `psql` et s'arrêtent à la première erreur
SQL. Ni une erreur SQL ni un dépassement de délai n'annule les instructions déjà appliquées à
la cible : la restauration n'est pas une transaction unique. Maintenez les écrivains arrêtés et
inspectez la destination avant de décider de relancer une restauration ou de récupérer les données
d'une autre manière.

La sortie d'un client Docker local ne prouve pas que sa commande dans le conteneur s'est
arrêtée. Le pipeline signale un nettoyage non résolu au lieu d'affirmer la terminaison.
Le budget de base de données s'applique à chaque dump ou restauration PostgreSQL sur ce daemon ;
les transferts S3 et les archives Tor disposent de limites distinctes. Les surcharges par base de données et
la terminaison vérifiée d'une exécution dans le conteneur ne sont pas implémentées.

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
qui a été inspectée. Une révision obsolète échoue sans récupérer une révision plus récente pour
répéter l'action.

`reconcile` observe la même exécution ; elle ne répète jamais un dump ni une restauration.
`cancel` demande au propriétaire d'arrêter cette tentative et attend sa confirmation bornée.
Une réconciliation réussie peut renvoyer une sauvegarde **en échec** : cela signifie que l'arrêt de son
exécution a été confirmé, et non qu'une archive a été créée. Un résultat inachevé ou inconnu
renvoie un code de sortie non nul et `BACKUP_OUTCOME_UNCONFIRMED`, avec le reçu
complet dans l'erreur JSON. Une tentative non examinée conserve sa réservation de ressource. Aucune des deux commandes ne promeut
une archive incomplète ni n'invente un identifiant de conteneur lorsque sa création n'a pas été acquittée.

Dans un backend compilé avec `982499fb`, un transfert de base de données expiré porte le
code `BACKUP_DEADLINE_EXCEEDED`. Lisez son `state` avant d'agir. Un reçu `failed`
confirme que l'exécution est terminée. Un reçu `unknown` signifie que l'échéance
s'est écoulée et que l'exécution nécessite encore une réconciliation. L'UUID de l'opération relie le
reçu au diagnostic du daemon avec la phase de transfert et la taille de l'archive en
octets. Sur les versions antérieures, consultez la passe planifiée correspondante ou l'erreur du daemon
lorsqu'un reçu signale uniquement `BACKUP_FAILED`.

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
examinée dans le reçu d'origine. Son état reste `unknown` ; il n'existe aucune
preuve d'achèvement ni d'archive certifiée. Les archives existantes et les fichiers temporaires non résolus
restent intacts. L'ancien identifiant d'opération ne peut pas être relancé. Un **nouvel** identifiant de sauvegarde peut
revendiquer la base de données, tandis que la restauration et les autres opérations sur cette ressource restent bloquées
jusqu'à ce que la réconciliation native confirme que l'ancienne exécution est arrêtée ou absente.
Le contrôleur refuse l'examen tant qu'il détient encore la tentative ou prépare un
transfert d'exécution. `backup operations` continue d'afficher les tentatives inconnues examinées.

Un code de sortie nul confirme uniquement que l'examen a été validé. Après une réponse
interrompue, inspectez le reçu d'origine au lieu de répéter la décision avec une
révision plus récente. L'annulation et la réconciliation conservent leurs propres vérifications de résultat.

Pour un contrôleur antérieur à ce RPC, `--offline` utilise le même journal d'opérations.
Cela exige que tous les services gérés soient arrêtés via le cycle de vie normal, un arrêt
propre du propriétaire enregistré avec preuve du processus natif, ainsi qu'un runtime sélectionné
qui prend en charge l'examen des sauvegardes. La commande n'arrête **pas** les services elle-même. Préparez
la fenêtre de maintenance et le retour arrière avant d'emprunter cette voie ; la commande en ligne normale
ne nécessite aucun arrêt sur un contrôleur compatible.

Une fois qu'un examen est enregistré, la sélection du runtime, le remplacement du backend et la reprise
refusent tout contrôleur incapable de préserver son historique et sa restriction de restauration.
Le retour arrière doit conserver un backend compatible, même si les versions applicatives ou le
propriétaire d'exécution reviennent à leurs versions précédentes. Il s'agit d'une décision d'admission,
et non d'une réparation du reçu d'exécution manquant.

Les planifications persistent entre les redémarrages du daemon ; elles ne s'exécutent pas lorsque le daemon est arrêté.
Une capture active, une restauration et la rétention planifiée bloquent le transfert de backend. La préparation
met en pause l'admission des planifications, et un transfert avorté réarme les planifications persistées.

Omnitron 0.4.9 cloisonne également les opérations explicites `OmnitronBackups.deleteBackup`.
La suppression d'archives est asynchrone, de sorte que l'effacement de fichiers volumineux n'interrompt pas
les appels RPC ni les battements de cœur. La restauration et la suppression d'une même archive sont sérialisées ; les archives
indépendantes restent indépendantes. Une suppression n'est acquittée qu'une fois ses fichiers et son
entrée d'index supprimés. En cas d'échec, inspectez l'identifiant signalé avant de réessayer :
les fichiers peuvent déjà être absents tandis que l'index conserve un nettoyage inachevé.
Le listage ne termine jamais cette suppression implicitement.

## Kubernetes {#kubernetes}

| Commande | Effet |
| -------- | ----- |
| `omnitron k8s pods [namespace]` | Lister les pods Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Mettre à l'échelle un déploiement |

## Nœuds (machines d'infrastructure) {#nodes-infrastructure-machines}

Enregistrez des machines physiques ou virtuelles pour les opérations de flotte et
les déploiements à distance. À la différence des `remote daemons`, les nœuds sont
des cibles SSH qui peuvent ou non exécuter un démon.

| Commande | Effet |
| ------- | ------ |
| `omnitron node list` (alias `ls`) | Nœuds enregistrés et dernière connectivité observée. `--json` renvoie les identifiants complets dans `data.nodes`. |
| `omnitron node add ...` | Enregistrer un nœud (voir les options ci-dessous) |
| `omnitron node update <id> ...` | Mettre à jour un nœud |
| `omnitron node remove <id>` (alias `rm`) | Supprimer un nœud |
| `omnitron node check [id]` | Vérification de la connectivité (tous les nœuds si omis) |
| `omnitron node ssh-keys` | Lister les clés SSH disponibles dans `~/.ssh/` |
| `omnitron node reconcile <node>` | Inspecter l'historique des métriques non vérifiées ; réservé aux administrateurs |
| `omnitron node alert-drill <node> [--reconnect]` | Mettre en file et vérifier un [incident de test marqué](./observability.md#alert-drill) depuis un worker enregistré. Nécessite un administrateur. |

Utilisez `omnitron --json node list` pour l'automatisation de flotte. Chaque nœud inclut son identifiant complet, ses points de terminaison, son runtime, ses étiquettes et son statut le plus récent. Un statut nul signifie que le contrôleur ne dispose pas encore d'observation. La même commande fonctionne avec des contrôleurs plus anciens.

Les outils de navigateur et de CLI qui interprètent les résultats bruts de vérification de nœud peuvent importer
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` et les types `OmnitronCheck` /
`OmnitronFinding` depuis `@omnitron-dev/omnitron/node-check`. Cela classe
chaque observation dans `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`
afin que les délais d'expiration SSH ou les sorties mal formées ne soient jamais interprétés à tort comme `not-installed` ou
`not-running`.

Pour l'authentification par clé SSH, le registre des nœuds conserve une référence de fichier ou une clé privée chiffrée. La lecture ou la modification d'un nœud affiche **Keep stored key** pour une clé intégrée. La modification de l'hôte, du port ou du compte SSH d'un nœud nécessite un choix explicite d'identifiants. Les clés intégrées existantes sont déplacées vers le coffre-fort au démarrage. Si le coffre-fort est indisponible, l'identifiant d'origine est conservé pour la récupération et le contrôleur signale la migration en attente.

`node reconcile` est en lecture seule, sauf si `--restore` est fourni. La commande compare les
échantillons source conservés avec PostgreSQL à l'aide de l'horodatage d'origine, de la valeur et des
libellés normalisés. Les échantillons correspondants sont réutilisés ; les échantillons manquants sont restaurés via la
transaction de stockage durable de Titan. La source n'accepte la preuve qu'après cette validation.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` vaut `1` par défaut et accepte `1..2000` ; une page contient au maximum 256 entrées
et 2 Mio. La sortie JSON inclut les compteurs, les lignes source non résolues et un objet
`continuation`. Reprenez ses champs `after`, `through` et `epoch` à l'aide de `--after`, `--through` et
`--epoch`. Après un échec d'accusé de réception, réessayez avec le même curseur. Répéter une
réparation terminée ne crée aucun nouvel échantillon.

La source doit prendre en charge le protocole de réconciliation. Un nœud plus ancien sans
entrées non vérifiées répond par une opération sans effet. Pour un nœud plus ancien présentant des lacunes, préparez une
mise à jour compatible ou un worker de maintenance examiné ; la commande n'exécute pas silencieusement
de code SSH. Voir [réconciliation historique](./cluster.md#reconcile-historical-metric-receipts).

### Options de `omnitron node add` {#omnitron-node-add-flags}

| Option | Obligatoire | Par défaut |
| ---- | -------- | ------- |
| `--name <name>` | oui | — |
| `--host <host>` | oui | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key` (ou `password`) |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | Invite masquée dans le terminal, ou lecture depuis un tube |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

Avec `--ssh-secret-stdin`, un terminal interactif affiche une invite masquée : **Entrée**
valide le mot de passe ou la phrase secrète de la clé, et **Ctrl+C** annule sans modifier le nœud.
Un tube est lu jusqu'à la fin de flux (EOF) ; un éventuel saut de ligne final LF/CRLF est supprimé, tandis que les espaces sont conservés.
L'entrée est limitée à 64 Kio. Les secrets ne sont jamais passés en arguments de ligne de commande.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Lors d'un `node update`, le secret correspond à la méthode d'authentification enregistrée du nœud, sauf si
`--ssh-auth` la modifie explicitement. Ainsi, un nœud déjà configuré pour l'authentification par clé reçoit une phrase
secrète de clé sans qu'il soit nécessaire de répéter `--ssh-auth key`.

## Webapp (interface de console) {#webapp-console-ui}

| Commande | Effet |
| ------- | ------ |
| `omnitron webapp build` | Construire le bundle React + Vite |
| `omnitron webapp start [-f]` | Démarrer la Console et activer le démarrage automatique ; `-f, --force` remplace explicitement le conteneur appartenant à cette instance |
| `omnitron webapp stop` | Arrêter la Console de cette instance et désactiver le démarrage automatique |
| `omnitron webapp status` | Lire l'état du conteneur et son adresse publiée |
| `omnitron webapp open` | Ouvrir la Console, en la démarrant temporairement si nécessaire sans modifier le démarrage automatique |

Omnitron 0.4.13 fournit un cycle de vie unique pour la Console, partagé entre la CLI et le démon. Le démarrage utilise
le socket d'administration local du démon actif ainsi que ses ports configurés et sa
politique de publication. Les commandes `status` et `stop` inspectent Docker indépendamment, de sorte qu'un backend en échec
n'empêche pas d'arrêter sa Console. Une mise à jour de runtime examinée en cours
réserve les modifications de la Console jusqu'à ce que son reçu atteigne un état terminal.
Ces opérations locales de cycle de vie utilisent le verrouillage natif de macOS/Linux.

Les cinq commandes prennent en charge l'option globale `--json`. La sortie de construction inclut `distPath` et
`durationMs` ; la sortie du sous-processus de construction est capturée. Le démarrage indique les valeurs observées
`running`, `healthy`, `port`, `url` et `autoStart` ; l'arrêt indique `stopped` et
`autoStart`. Une valeur `autoStart` nulle signifie qu'aucune configuration de démon enregistrée n'existait à
mettre à jour. La commande `open` attend le lanceur de navigateur du système et indique `browserOpened`
ainsi que si elle a d'abord démarré la Console.

Les erreurs de cycle de vie distinguent `outcome: "not-started"` (par exemple, lorsque le démon
est absent), `"unknown"` (l'opération sur le conteneur a échoué et peut avoir effectué des modifications partielles),
et `"applied"` (l'action sur la Console s'est terminée, mais une étape ultérieure,
comme l'ouverture du navigateur système, a échoué). Un résultat `applied`
n'est pas un retour en arrière. Inspectez `omnitron --json webapp status` avant de réessayer.


## Base de connaissances (MCP) {#knowledge-base-mcp}

| Commande | Effet |
| ------- | ------ |
| `omnitron kb mcp` | Démarrer le serveur MCP stdio pour les assistants IA |
| `omnitron kb index [--full] [--watch]` | Réindexer la base de connaissances |
| `omnitron kb status` | Santé et statistiques de l'index de la base de connaissances |
| `omnitron kb query <question>` | Tester une requête sur la base de connaissances |

## Codes de sortie {#exit-codes}

| Code | Signification |
| ---- | ------- |
| `0`  | Succès |
| `1`  | Échec général (erreur RPC, erreur de configuration, porte de validation échouée ou élément bloquant) |
| `2`  | Démon inaccessible, `JSON_OUTPUT_UNSUPPORTED`, discordance de somme de contrôle lors de `migrate verify`, ou preuves incomplètes pour `stack diagnose` / `release status` |
| `3`  | Échec d'autorisation |
| `130` | Interrompu par `Ctrl+C` (`SIGINT`) |

Combiné à la sortie `--json`, cela suffit pour piloter n'importe quel pipeline d'intégration continue (CI) ou
d'agent.

## Astuces {#tips}

- **`omnitron --json status | jq ...`** — redirigez vers jq pour toute
  vérification scriptable.
- **`omnitron logs my-app -f --grep error`** — suivi ciblé sur un
  motif critique.
- **`omnitron exec my-app users findById '"u_42"'`** — notez la
  chaîne JSON entre guillemets pour l'argument.
- **`omnitron status` avant `up`** — vérifier ce qui est déjà en cours
  d'exécution évite un double démarrage accidentel.
- **`omnitron --json`** dans les workflows d'agents — n'analysez jamais la
  sortie stylisée ; elle n'est pas stable.

## Versions {#releases}

`omnitron release` construit et vérifie des artefacts à partir des commits du projet et du
runtime. Voir [Versions et vérification](./releases.md) pour les commandes de construction, d'attestation,
de transfert vers le dépôt d'artefacts et de rétention.

Utilisez `omnitron release status <project>` pour afficher l'état actuel des stacks, l'accessibilité des nœuds
et le nombre d'applications à côté de leurs derniers déploiements enregistrés.
`--json` transporte les mêmes preuves. Le code de sortie `2` signale une réponse incomplète,
notamment une identité de version actuelle non signalée ; il ne doit pas être interprété comme
« rien n'est déployé ». `release list` et `show` décrivent les artefacts du contrôleur
et l'historique d'audit, et ne garantissent pas que ces artefacts sont actuellement en cours d'exécution.

`omnitron release status <project> --inspect-installed` ajoute une inspection explicite en lecture seule
des archives conservées, du bootstrap et du build de framework signalé pour chaque stack.
Cela ne redémarre pas les applications et ne modifie pas leurs preuves de lancement. L'empreinte SHA-256
de l'archive et la taille en octets identifient chaque version correspondante du catalogue ; les modifications,
les correspondances ambiguës et les backends de nœuds indisponibles restent visibles. La sortie JSON conserve ces
résultats dans `installed`, séparément des reçus de lancement vérifiés et de l'historique d'audit.
Un bootstrap correspondant constitue une vérification partielle, et non la preuve de l'intégralité du code installé ou chargé.
L'opération est accessible aux observateurs et bornée par des limites de nœud, d'archive et de temps.

## Commandes opérationnelles supplémentaires {#additional-operational-commands}

| Commande | Comportement et options importantes |
| --- | --- |
| `omnitron stack account <project> <stack>` | Exécute l'outil de gestion des comptes du projet sur une stack distante. `--username` crée un compte et stocke son mot de passe généré dans le coffre-fort ; `--show` et `--census` permettent de l'inspecter. `--remove` nécessite l'identifiant du compte. Le projet fournit son modèle de rôles et l'implémentation de l'outil. |
| `omnitron stack maintenance <project> <stack> [action]` | Lit le verrou de maintenance de la passerelle par défaut. `on --minutes 15` définit un verrou limité dans le temps ; `off` le libère. |
| `omnitron remote restart <alias> <app>` | Redémarre l'application nommée sur un daemon distant enregistré. |
| `omnitron fleet rollout import <runtimes...>` | Admet des builds Linux scellés sous le compte du contrôleur. Les importations identiques réutilisent l'entrée immuable du catalogue. |
| `omnitron fleet rollout builds` | Liste les commits du catalogue, les architectures, les versions de Node et les digests. Prend en charge `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Enregistre un lot et démarre la qualification. `--stage` distribue les builds correspondants du catalogue. `--apply` soumet le plan une fois que chaque nœud est qualifié. `--wait` suit la qualification ou l'activation. Utilisez `--request-id <uuid>` pour une soumission idempotente. |
| `omnitron fleet rollout apply <id>` | Démarre la mise à jour gérée du backend préalablement examinée dans l'ordre planifié. |
| `omnitron fleet rollout status [id]` | Lit le plan enregistré et le résultat de chaque serveur. Utilisez `--wait` pour le suivre. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Vérifie un résultat incertain par rapport aux preuves actuelles du nœud (utilisez `--superseded-by` lors d'une réconciliation avec un commit scellé plus récent). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Conserve des pools de ressources statiques immuables entre les versions sur un nœud distant ou localement (`--local`). Voir [Pools de ressources statiques immuables](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Flux de travail local par socket Unix pour le dépositaire permettant l'approbation bilatérale Ed25519 + X25519 des liaisons d'infrastructure existantes. Voir [Liaisons d'infrastructure conservées](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Inspecte les CLI de fournisseurs Agent Studio installées localement et l'état de préparation de l'adaptateur. |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Connecte un adaptateur d'abonnement local à un espace de travail de projet ou à une salle de planification. Voir [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Compile et installe Omnitron sur les nœuds enregistrés. Commencez par `--dry-run` ; `--keep` contrôle les versions conservées. Une arborescence de travail modifiée nécessite `--allow-dirty`. |
| `omnitron secret generate <key>` | Génère un secret dans le coffre-fort sans afficher sa valeur. `--bytes` accepte de 16 à 1024, par défaut 32 ; `--encoding` accepte base64, base64url ou hex. |
| `omnitron secret copy <from> <to>` | Copie une valeur entre deux clés du coffre-fort sans l'afficher. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Génère un couple mot de passe RPC et valeur d'authentification bitcoind. Nécessite `--user-key` et `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Inspecte les services de l'hôte distant sans les modifier. Sélecteurs répétables facultatifs : `--unit`, `--path`, `--snap`, `--config`. Les clés de configuration contenant des identifiants sont refusées. |
| `omnitron audit` | Liste les modifications du plan de contrôle, des plus récentes aux plus anciennes. Filtrez avec `--action`, `--resource`, `--actor` et `--before`. Poursuivez une page avec `--before-id <entry-id>` ; ne combinez pas les deux options de curseur. `--limit` accepte de 1 à 500, par défaut 50. |

Les modes de nettoyage des comptes appartiennent à l'outil du projet : `--leftovers` effectue un recensement, `--leftovers rehearse` prévisualise la suppression dans des transactions annulées et `--leftovers apply` demande une suppression validée. Inspectez le recensement et la politique du projet avant d'appliquer le nettoyage.

Les reçus de plan de flotte exposent les `backupOperations` de chaque cible. La CLI et la Console affichent leurs identifiants, révisions et ressources avant d'appliquer le plan. Les archives terminées restent disponibles. Une tentative terminée n'a pas besoin d'être annulée ; les tentatives actives modifiées ou nouvelles nécessitent un nouvel examen. Le retour arrière automatique n'est pas autorisé à annuler les sauvegardes démarrées après la planification.

## Récupération de flotte et ingress de l'hôte {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` demande au nœud sélectionné de récupérer une activation de bundle à partir de son reçu. Utilisez le reçu produit par l'opération concernée ; la récupération n'est ni une nouvelle publication ni une commande permettant de déployer des fichiers arbitraires.

`omnitron infra ingress` gère l'ingress appartenant à l'hôte indépendamment des stacks applicatives. Les opérations pilotées par manifeste utilisent `expectedGeneration` pour les vérifications compare-and-swap, afin qu'un plan obsolète ne puisse pas écraser un état de propriétaire plus récent :

- `omnitron --json infra ingress configure <host.json>` — configuration immuable unique du proxy hôte
- `omnitron --json infra ingress status` — lit les générations configurées et observées, `ownerRevisions` et `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — vérification d'admission en lecture seule (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — préparation immuable + véritable `nginx -t` (`nativeConfigValidated: true`, renvoie `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — publication atomique par lien symbolique + acquittement en boucle locale (prend en charge `preparedOwnerRevision` et le `takeover` initial existant)
- `omnitron --json infra ingress remove <manifest.json>` — supprime un propriétaire `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — restaure un propriétaire à une version antérieure à l'aide de `fromGeneration`, `expectedGeneration` et `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — annule une reprise initiale d'origine existante de séquence 1 avant qu'un autre locataire ne rejoigne
- `omnitron --json infra ingress recover` — réconcilie une publication interrompue ou un journal de reprise

Voir [Ingress public appartenant à l'hôte](./infrastructure.md#host-owned-public-ingress) pour les schémas de manifeste et les prérequis de reprise.

Pour une fenêtre de maintenance contrôlée, conservez les domaines, le TLS et les ports réservés du propriétaire, et utilisez `[{ "path": "/", "deny": 503 }]` pour les emplacements de chaque route. Validez et appliquez avant de modifier ses services ou ses montages statiques. Le protocole HTTPS renvoie `503`, `Retry-After: 60` et `Cache-Control: no-store` ; les autres propriétaires conservent leurs routes. Conservez la génération précédente et la révision du propriétaire de maintenance pour `infra ingress restore`. N'ouvrez le trafic qu'après la réussite des vérifications de disponibilité privées. La restauration de l'ingress modifie le routage, pas les processus ni les données de l'application. La maintenance persiste entre les redémarrages du daemon jusqu'à une publication ou une restauration explicite.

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

Voir [Accès Console](./access.md) pour la saisie des mots de passe, la pagination des comptes et les changements de rôle atomiques. Voir [Espace de travail SSH](./terminal.md) pour les empreintes d'hôte vérifiées indépendamment, la propriété des sessions et la déconnexion par `Ctrl+]`.

| Commande | Résultat |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Signe l'inscription examinée sur l'hôte de mise en service hors ligne. Fournissez `--key-file` et `--output` pour écrire l'inscription signée publique. [Récupération du propriétaire](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Permissions RPC effectives du daemon en cours d'exécution |
| `omnitron access users` | Annuaire sécurisé des comptes, avec curseur de continuation |
| `omnitron access create` | Crée un compte avec un mot de passe lu depuis une invite masquée ou l'entrée standard |
| `omnitron access role` | Changement de rôle en mode compare-and-swap et révocation de session |
| `omnitron access revoke` | Révoque les sessions d'un compte |
| `omnitron node ssh-key` | Inspecte ou approuve explicitement l'empreinte d'un hôte |
| `omnitron node ssh` | Shell interactif via Xec |
| `omnitron terminal list` | Liste les sessions appartenant à cet appelant |
| `omnitron terminal close` | Ferme un terminal appartenant à l'appelant |

## Espace de travail fichiers {#file-workspace}

`omnitron files` partage le service de fichiers audité de la Console. Les commandes incluent `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` et `upload-abort`. Toutes prennent en charge `--json` ; les mutations vérifiées utilisent un paramètre `--version` observé. Pour un répertoire, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` choisit explicitement un fichier d'archive ou un dossier restauré ; `archive-formats --node <source> --to-node <destination>` sonde la paire de nœuds. Voir [Espace de travail fichiers](./files.md) pour les options, exemples, propriétés, limites et récupération.

Le JSON d'arrêt/statut de stack inclut une opération `stopOperation` durable avec confirmation par nœud. Une réponse perdue reste non confirmée, et la CLI se termine avec un code d'erreur tant que chaque nœud requis n'a pas accusé réception de l'arrêt. Voir [arrêts confirmés de stack](./projects.md#confirmed-stack-stops) pour les nouvelles tentatives, les liaisons d'allocation existantes et les prérequis de mise à niveau.

## Voir aussi {#see-also}

- [Architecture](./architecture.md) — rôle de chaque composant
- [Daemon](./daemon.md) — ce que font réellement `up` et `down`
- [Référence des services](./services-reference.md) — l'interface RPC ciblée par chaque commande CLI
- [Console](./console.md) — l'équivalent graphique
