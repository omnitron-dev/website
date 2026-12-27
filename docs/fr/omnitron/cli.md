---
sidebar_position: 3
id: "fr/omnitron/cli"
slug: "/fr/docs/omnitron/cli"
title: "Référence de la CLI"
description: "Recherchez les commandes par tâche, inspectez ce qu'autorise une révision et trouvez le guide opérateur correspondant."
locale: "fr"
canonicalId: "omnitron/cli"
canonicalSha256: "3c996c27c565c637"
---

# Référence de la CLI {#cli-reference}

`omnitron <command>` est le binaire unique. Les commandes de gestion utilisent
Netron RPC via `~/.omnitron/daemon.sock`. Les commandes locales de compilation,
de configuration et de migration s'exécutent dans le processus de la CLI ; les
migrations d'applications peuvent s'exécuter sans démon actif.

Utilisez `omnitron <group> <command> --help` pour vérifier les options de votre installation. Cette page suit la [révision source dans l'index des API](../reference/api-index.mdx). Certaines commandes nécessitent un contrôleur plus récent que celui d'un paquet publié.

## Vérifier un nœud en cours d'exécution {#check-a-running-node}

Commencez par des vérifications en lecture seule. Remplacez `edge` par un nom de la liste.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Ce que vous souhaitez savoir | Où regarder |
| --- | --- |
| Quel code a émis la requête ? | La version de la CLI appartient à la machine qui exécute la commande, même pour une requête distante. |
| L'ensemble du nœud a-t-il été mis à jour ? | Comparez le paquet et le commit Git sur chaque ligne de backend, de propriétaire et de gardien. Un transfert du backend peut laisser les autres rôles sur une version précédente. |
| L'observation est-elle récente ? | Vérifiez **Owner RPC**, l'ancienneté de l'observation et l'époque du propriétaire avant d'interpréter l'état d'un processus. |
| Pourquoi une application active n'a-t-elle pas de PID ? | Un groupe peut comporter plusieurs processus. Agrandissez votre terminal et consultez les lignes de processus indentées pour voir leurs noms, états et PID. Un tiret signifie qu'aucun PID n'a été fourni pour cette ligne. |
| L'application est-elle prête à servir des requêtes ? | Utilisez `omnitron stack status <project> <stack>` pour confirmer l'état de santé et la release. Un processus en ligne peut toujours être en attente d'une dépendance. |

Les pairs plus anciens peuvent omettre une version ou des processus enfants. Traitez `not reported` comme une preuve manquante. Pour l'automatisation, demandez `omnitron --json remote status edge` et inspectez les rôles et les générations d'applications retournés.

## Inspecter une stack {#inspect-one-stack}

Choisissez une question et saisissez les noms issus de `omnitron stack list`. Ce
générateur formate uniquement des commandes en lecture seule. Les noms restent
dans votre navigateur. Exécutez vous-même la commande générée sur le contrôleur
cible.

<StackInspection hydrate="visible" locale="fr" />

Par exemple, commencez par un instantané, puis attendez deux observations saines
des mêmes processus. Remplacez `reports` et `dev` par votre projet et votre stack.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Pourquoi attendre deux fois ?** Un remplacement peut passer en ligne entre deux
observations. La CLI vérifie la génération, le PID et le compteur de redémarrages
de chaque processus, ainsi que les preuves de release, de lancement et
d'infrastructure. Un changement d'identité démarre une nouvelle paire
d'observations. Un dépassement de délai laisse la stack intacte.

Si un prérequis est manquant, [inspectez les changements prévus](#stack-management)
avant de décider d'un démarrage. Pour un transfert distant, comparez l'opération
avec le [journal de déploiement](#trace-a-deployment). Vous pouvez également
[vérifier le même périmètre dans Console](./console.md#workspace-and-stack-scope).

## Options globales {#global-options}

| Option / Env                              | Effet                                                                                 |
| ----------------------------------------- | ------------------------------------------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON lisible par machine ; supprime les indicateurs de progression et le style        |
| `--version`                               | Affiche la version de la CLI                                                          |
| `--help`                                  | Aide par commande                                                                     |

Les commandes qui prennent en charge `--json` retournent un résultat unique
`{ "ok": true, "data": ... }` sur stdout ; les erreurs utilisent
`{ "ok": false, "error": ... }` sur stderr. La sortie machine est un contrat
d'action explicite. Les commandes non prises en charge rejettent le drapeau
**avant de charger ou d'exécuter leur action**, avec le code de sortie `2`, le
code `JSON_OUTPUT_UNSUPPORTED` et `outcome: "not-started"` ; elles n'exécutent
pas l'opération pour ensuite se plaindre de sa sortie. Cela s'applique également
à `OMNITRON_OUTPUT=json`, aux commandes imbriquées et aux alias.

Une commande JSON déclarée qui retourne sans résultat signale
`JSON_OUTPUT_CONTRACT_VIOLATION` et `outcome: "unknown"`. Son opération a
peut-être abouti : inspectez l'état avant de réessayer. Les commandes finies
valident leur sortie et vident stdout et stderr avant de quitter, de sorte que
les exports de journaux volumineux restent complets lorsqu'ils sont redirigés
dans un tube vers un autre processus. Vérifiez à la fois le résultat JSON et le
statut de sortie.

## Index des commandes {#command-index}

| Groupe | Commandes |
| ------ | --------- |
| **Cycle de vie du démon** | `up`, `down`, `ping`, `kill` |
| **Installation et remplacement du backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Builds du contrôleur** | `release build --publish --detach`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>` |
| **Admission des releases** | `stack check-release <project> <stack> <id>` |
| **SDK de développement** | `sdk init`, `sdk dev`, `sdk status`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Projet** | `project add`, `project list`, `project remove`, `project scan`, `project topology` |
| **Topologie** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime` |
| **Cycle de vie des applications** | `start`, `stop`, `restart`, `reload` |
| **Informations** | `list` (alias `ls`), `status`, `config`, `init` |
| **Supervision** | `logs`, `monit`, `health`, `metrics`, `health-check`, `discover` |
| **Mise à l'échelle** | `scale` |
| **Diagnostics** | `doctor`, `inspect`, `exec`, `env` |
| **Schéma de base de données** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Distant** | `remote add`, `remote remove`, `remote list`, `remote status` |
| **Flotte** | `fleet status`, `fleet health`, `fleet metrics`, [livraison système Linux](./cluster.md#linux-system-delivery), [préparation de passerelle](./releases.md#prepare-gateway) |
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

`omnitron topology refresh <project> [stack]` capture explicitement les
déclarations de dépendances d'amorçage dans SQLite privé sans démarrer les
applications. Cette commande nécessite les droits admin, utilise des processus
lecteurs séparés et bornés, et retourne les échecs par application tout en
conservant les dernières métadonnées réussies. Les lectures de graphe restent
accessibles aux observateurs. Actualisez après une recompilation d'application
ou de dépendance ; inspectez les horodatages source/capture et les
avertissements de couverture avec `project topology` ou `topology show`.

Utilisez `omnitron topology refresh <project> <stack> --release <id>` pour lire
les déclarations d'un candidat préparé pour une stack locale détenue de manière
indépendante. L'administrateur peut les capturer pendant que la release précédente
est en cours d'exécution. Voir
[préparation de release locale](./releases.md#pin-a-local-stack).

`omnitron topology show <project> <stack>` lit le placement configuré, souhaité
et observé. `export` écrit du JSON portable ; `draft <project> <stack> <file>`
enregistre un brouillon protégé par révision ; `plan` le valide ;
`apply <project> <stack> <plan-id>` accepte cette cible. L'acceptation ne
modifie pas la configuration exécutable et n'exécute pas de migration. Voir
[révision de topologie, permissions et limites](./topology.md).

## Migrations de base de données {#database-migrations}

`omnitron migrate [status|verify|up|down]` utilise `omnitron.migrations.ts` par
défaut. `--config` sélectionne une configuration ; `--daemon` sélectionne
explicitement la base de données du démon. `up --dry-run` prévisualise,
`up --to NAME` sélectionne un préfixe et `down --steps N` annule un suffixe.
`verify` quitte avec le code 2 lorsque l'intégrité est inconnue ou non
concordante. Les commandes directes `up` et `down` nécessitent une installation
autonome. Pour un changement de schéma d'un contrôleur en cluster, utilisez le
flux de travail révisé du schéma backend. Voir
[configuration et reprise des migrations](./migrations.md).

## Remplacement du backend {#backend-replacement}

`backend status --json` indique si le démon en cours d'exécution prend en charge l'exécution en mode résident. `backend upgrade <sealed-dist> --check` valide un candidat et un artefact de retour arrière. Sans `--check`, la commande remplace uniquement un backend en mode résident. `backend abort <checkpoint>` annule la préparation avant la mise hors service ; `backend recover <checkpoint>` refuse de préempter un backend actif non lié ; elle peut réconcilier un successeur vérifié lorsque la publication de la sélection de démarrage a été interrompue.

`omnitron backend install <sealed-runtime>` copie une version vérifiée dans le stockage permanent sans l'activer. `omnitron backend installation --json` indique sa sélection de démarrage et toute activation inachevée. `omnitron backend select <sha256>` sélectionne une version installée uniquement lorsque le backend et le propriétaire d'exécution sont arrêtés. Les installations en cours d'exécution utilisent `backend upgrade` ; celle-ci valide la sélection une fois prête et préserve le retour arrière. Le lanceur stable est `$OMNITRON_HOME/runtime/bin/omnitron`.

Le lanceur suit la CLI sélectionnée tout en conservant le bootstrap de gestion distinct pour la récupération. Si une mise à jour précédente a laissé le lanceur sur une version antérieure, exécutez `omnitron backend launcher --json` avec la CLI actuelle. Cela vérifie le runtime installé sélectionné et actualise atomiquement le lanceur sous le verrou d'installation. La commande ne sélectionne pas un autre backend, ne redémarre ni les services ni les applications, et refuse une activation inachevée. Les appels courants d'aide et de version lisent la sélection privée sans répéter l'admission complète de l'artefact backend ; les démarrages et transitions du backend continuent de vérifier l'intégralité du runtime scellé.

Avant de planifier le redémarrage d'un propriétaire, installez le candidat, puis exécutez sa CLI sur l'instance.

```sh
omnitron --json backend select <installed-sha256> --check
```

Le résultat identifie les versions actuelle et proposée ainsi que la portée des migrations. Vous pouvez exécuter cette vérification pendant que les applications sont en ligne. La sélection répète les vérifications sous le verrou d'installation après l'arrêt du backend et du propriétaire. Un worker supervisé de manière indépendante dont la coordination de cluster est désactivée compare son registre complet de migrations SQLite dans les deux versions. Les contrôleurs, les workers enrôlés et les installations sans rôle géré avéré comparent les deux registres. Des migrations de worker modifiées nécessitent une transition de données distincte. Une vérification de sélection à froid réussie n'établit pas la compatibilité avec le propriétaire actif. Utilisez `backend upgrade --check` pour prendre cette décision.

La révision à chaud du backend nécessite `backendHandoffReviewProtocol: 1` sur le contrôleur et le gardien. `backend upgrade <sealed-dist> --check --json` signale le contrôleur examiné, le condensat de configuration et les tentatives de sauvegarde exactes. L'application ne peut annuler que ces tentatives détenues via leurs révisions de journal. Le candidat valide toujours le point de contrôle figé avant la mise hors service ; la révision ne publie pas de certificat de récupération. Les résultats inconnus et les nouvelles tentatives de sauvegarde bloquent la transition. Une mise à niveau autonome effectue une nouvelle admission dans cette commande ; un `--check` séparé constitue une inspection, et non une approbation persistante. Les plans de flotte et local-sync conservent leur autorité examinée d'un appel à l'autre.

Pour les services indépendants pris en charge, `omnitron backend guardian prepare <sealed-runtime>` enregistre un plan de transition privé. `omnitron backend guardian apply <plan>` l'applique ou le reprend tout en conservant le propriétaire d'exécution et les processus applicatifs. La version existante du backend est restaurée sous le gardien mis à jour.

`omnitron backend schema prepare <sealed-runtime>` lit la base de données maître et enregistre un plan pour des ajouts compatibles explicitement examinés. `omnitron backend schema apply <plan>` l'applique ou le reprend sous le verrou de migration partagé. Après un retour arrière, `prepare <sealed-runtime> --from-plan <applied-plan>` lie la même extension déjà appliquée à un candidat corrigé, en vérifiant les runtimes d'origine et l'historique exact de la base de données. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` exige ce plan appliqué exact pour une mise à niveau ou un retour arrière entre ses deux versions scellées. Les ponts hérités, les définitions modifiées, les bases de données étrangères et les transitions de schéma de nœud local sont refusés.

**À partir d'Omnitron 0.4.13 :** `backend select <installed-sha256> --schema-plan <applied-plan>` admet une sélection à froid après une extension maître déjà appliquée. Elle vérifie le reçu privé publié, les versions scellées d'origine, la base de données réelle et l'historique complet des migrations. Un candidat ultérieur doit posséder exactement la même arborescence de migrations maître et nœud que la cible du plan. La commande se contente d'inspecter la base de données ; elle n'applique pas de migrations et n'approuve aucune nouvelle extension. La sélection effective nécessite toujours un backend et un propriétaire arrêtés. `--check` effectue également la révision d'infrastructure ordinaire et peut refuser tant qu'une autre opération reste non résolue.

Utilisez la CLI du candidat pour `backend upgrade --check`. Elle vérifie les contrats de cycle de vie déclarés du propriétaire avant le drainage ou la délégation ; un propriétaire incompatible nécessite une transition de propriétaire planifiée. `backend status --json` inclut `execution.ownerCapabilities` lorsque le backend les signale.

### Récupération après un crash du propriétaire d'exécution {#recover-after-an-execution-owner-crash}

Une sortie anormale du propriétaire peut laisser des processus applicatifs en vie. Un nouveau propriétaire ne peut pas adopter leurs descripteurs de processus natifs, et un démarrage ordinaire refuse un reçu anormal du même démarrage système. Préservez les preuves du crash et préparez un drainage et un retour arrière spécifiques au nœud avant d'arrêter les applications survivantes.

Sur macOS avec launchd, ou sur Linux avec des services système systemd, `omnitron backend owner-reconcile prepare <worker-pids>` scelle un plan de récupération privé. Fournissez chaque PID d'application, de worker et de descendant enregistré avant le crash sous forme de liste séparée par des virgules, y compris les processus non-Node. Le plan lie les durées de vie des processus, le démarrage de l'hôte, les services configurés, le journal du contrôleur et le reçu de propriétaire anormal. Linux enregistre également les cgroups configurés ; macOS enregistre le domaine launchd, la session de démarrage native, les descendants observés et leurs groupes de processus conservés. La commande écrit uniquement des enregistrements privés de plan et de sceau ; elle n'ouvre pas SQLite, n'arrête aucun service et n'envoie aucun signal aux applications. Les plans modifiés ou hérités non scellés nécessitent une nouvelle préparation.

Après le drainage approuvé séparément, `omnitron backend owner-reconcile acknowledge <absolute-plan>` exige que les anciennes identités du propriétaire soient mortes, que les deux services configurés soient arrêtés, que les groupes de propriété observés soient vides, que chaque durée de vie enregistrée ait disparu et que les sockets d'exécution soient absents du noyau. Des observations inconnues ou incomplètes, une configuration, un journal, une session de démarrage ou un plan modifiés refusent la récupération. Seul un socket de propriétaire manifestement obsolète peut être supprimé. Le reçu anormal d'origine est archivé ; il n'est jamais modifié pour prétendre à un arrêt propre.

Sur macOS, cette preuve couvre les identités fournies, les descendants observés et les groupes de processus conservés. Les utilisateurs ordinaires de launchd ne disposent pas d'un confinement équivalent aux cgroups : un processus déjà détaché et reparenté qui n'a jamais été enregistré dans cette cohorte ne peut pas être découvert de manière fiable. Incluez les descendants enregistrés indépendamment et auditez le drainage ; ne considérez pas une recherche vide par nom de processus comme une preuve. Les observations natives `ps`, `launchctl`, `sysctl` et `lsof` doivent toutes réussir.

La barrière de démarrage macOS utilise `kern.bootsessionuuid`, partagé avec l'inspection de la durée de vie des processus. Le texte historique `kern.boottime` peut dériver alors que le même noyau continue de s'exécuter ; un horodatage modifié ne prouve jamais un redémarrage. Un reçu hérité incohérent nécessite une réconciliation explicite même lorsque son texte diffère. Un nouveau plan lie l'UUID actuel tout en préservant l'intégralité du reçu d'origine et son hachage. Les anciens plans basés sur le texte de l'heure de démarrage doivent être préparés à nouveau. Les reçus hérités véritablement propres restent éligibles à un démarrage normal. Les identités de rédacteur de journaux héritées ou mal formées restent non confirmées tant que leur PID est actif ; les diagnostics expliquent l'incertitude et la récupération ne se poursuit qu'après l'établissement de la mort native.

Un propriétaire de remplacement compatible consomme l'acquittement une seule fois sous un verrou noyau avant de démarrer les applications. Linux utilise `flock` ; macOS utilise son `lockf` natif. Node conserve le descripteur de fichier verrouillé après la sortie de l'assistant ; la mort du processus le libère sans supprimer de fichier de verrouillage ni faire confiance à un PID obsolète. Un enregistrement de consommation durable empêche également toute réexécution lorsque la publication finale de l'acquittement échoue. Ces enregistrements privés protègent contre les accès concurrents accidentels et les récupérations interrompues ; ils ne constituent pas des attestations contre un autre processus disposant du même UID système de fichiers.

Un échec de démarrage nécessite un nouveau plan et de nouvelles preuves natives. Un runtime plus ancien dépourvu de ce contrat de récupération ne peut être restauré qu'après qu'un remplaçant a effectué un arrêt véritablement propre. Ne promettez pas de retour arrière inconditionnel vers un ancien binaire après un autre crash du propriétaire. L'adoption automatique des processus orphelins n'est pas implémentée.

Voir [exigences, première transition et récupération](./backend-handoff.md).

## Mises à jour locales du runtime {#local-runtime-updates}

`omnitron runtime` gère la vérification des artefacts natifs. `omnitron runtime update`
gère une transition examinée de la supervision locale, de la Console et des stacks enregistrées.

| Commande | Résultat |
| --- | --- |
| `omnitron runtime verify <directory>` | Vérifier les fichiers scellés, les liens, les droits d'exécution et la compatibilité de l'hôte sans exécuter le candidat |
| `omnitron runtime update prepare <runtime>` | Installer le candidat vérifié et enregistrer l'installation actuelle, les sélections de stacks, l'infrastructure et le plan de reprise |
| `omnitron runtime update apply <digest>` | Revérifier et appliquer ce plan SHA-256 exact en une seule fois |
| `omnitron runtime update status [digest]` | Lire le reçu persistant hors ligne. Fournir une empreinte vérifie également le candidat installé. |
| `omnitron runtime update reconcile <digest>` | Accepter un candidat en service entièrement observé sans arrêter, démarrer ni rejouer d'opération |
| `omnitron runtime update recover <digest>` | Libérer une admission interrompue avant l'arrêt, ou restaurer et inspecter l'installation précédente après une transition de processus |

Pour suivre l'avancement d'une mise à jour locale, exécutez `omnitron runtime update status`.
Les agents peuvent utiliser `omnitron --json runtime update status --journal`
pour lire le reçu même lorsque le démon est arrêté ou que le candidat est indisponible.
`receipt.phaseEnteredAt` enregistre la première fois où le programme de mise à jour est entré dans chaque phase.
Pour obtenir un chemin d'exécutable vérifié, demandez `omnitron --json runtime update status <digest>`.

Exécutez Xec depuis une copie de travail Omnitron propre pour préparer la mise à jour.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Examinez le périmètre retourné, les conditions de disponibilité et les limites de reprise avant
de l'appliquer. `pnpm exec xec update local-sync --review <digest>` effectue la
transition et peut redémarrer les applications listées. Inspectez
`pnpm exec xec update local-sync --status` après une réponse interrompue ; ne
répétez pas une opération incertaine. Si le candidat sert déjà l'état
examiné, utilisez `pnpm exec xec update local-sync --review <digest> --reconcile`.
La restauration utilise `pnpm exec xec update local-sync --review <digest> --rollback`.
Le répertoire de cache doit être privé pour l'utilisateur courant. Xec réutilise un
runtime vérifié pour le même commit et le même producteur Node natif ; une copie de travail modifiée nécessite
une nouvelle préparation. Dans la copie de travail de développement, il découvre également le
build de release local terminé pour exactement ce commit, cette plateforme, cette architecture et cette version de Node.
Les octets sont vérifiés localement avant utilisation, sans autre build, copie d'archive ni
requête CI. Un artefact sélectionné invalide échoue à la vérification au lieu de se
rabattre silencieusement sur un autre build. La préparation n'active pas le runtime.

**À partir d'Omnitron 0.4.13 :** la préparation sur l'hôte conserve la preuve du système
de fichiers locale au processus de sa cible vérifiée. La réutilisation vérifie l'identité, les permissions,
la propriété et l'heure de modification de chaque entrée sans relire le même contenu. Un fichier,
lien ou manifeste modifié invalide cette preuve ; restaurer les anciens octets ne permet pas de la réactiver.
Un nouveau processus ou une copie distincte effectue sa vérification indépendamment. Un chemin sérialisé et un
SHA-256 n'autorisent jamais à ignorer la vérification.

L'empaquetage copie jusqu'à quatre paquets indépendants ensemble. L'installation vide les tampons
d'un maximum de 16 fichiers ordinaires à la fois, puis des répertoires après leurs descendants. Chaque
phase attend ses E/S admises avant de retourner un échec, et l'installation ne
publie qu'une fois la vérification et la durabilité réussies. Ces limites réduisent le
travail séquentiel sans modifier l'admission des sauvegardes, de l'état actif ou des retours arrière.

Dans les builds du dépôt Omnitron contenant `1ffcb13c`, `local-stage` retourne le
reçu d'installation dès que le runtime scellé est installé. `local-sync`
retourne le plan préparé pour examen. Un processus distinct récupère le répertoire
de build temporaire. Conservez la même variable `OMNITRON_DEV_CACHE` lors de l'inspection du nettoyage.

Exécutez `pnpm exec xec update local-cleanup --status` pour afficher chaque espace de travail
enregistré, sa dernière tentative de suppression et toute erreur éventuelle. Après une interruption, exécutez
`pnpm exec xec update local-cleanup` pour reprendre. Le worker vérifie l'identité du
répertoire et le verrou de build avant la suppression. Le runtime installé et le reçu
de mise à jour restent disponibles tout au long du nettoyage.

La préparation est en lecture seule vis-à-vis des tâches en cours. Son plan nomme exactement les
tentatives de sauvegarde détenues localement que l'application de la mise à jour peut annuler. Les restaurations,
les résultats inconnus et les opérations sans propriété locale confirmée bloquent toujours
l'admission ; ils ne sont jamais traités comme une annulation réussie.

L'état de santé de l'application préparée reste le seuil d'acceptation jusqu'à la vérification
finale. Lors de `apply`, une dégradation de l'état de santé est refusée avant toute admission ou modification
de processus ; le plan examiné n'est pas remplacé par une base de référence plus faible. Une amélioration
seule conserve l'empreinte. D'autres changements, notamment la génération d'application,
la configuration, les rôles et l'infrastructure, nécessitent toujours les vérifications existantes.
Cela ne rend pas une rotation de worker compatible avec un plan antérieur. Consultez les
[limites d'implémentation et d'activation](./backend-handoff.md#choose-the-update-mechanism).

L'instantané de redémarrage privé conserve son empreinte d'intégrité complète. La comparaison de son
intention de redémarrage exclut uniquement les horodatages `loadedAt` du projet, de sorte que le rechargement
de définitions identiques n'invalide pas un plan. La configuration, l'ordre de lancement, l'environnement,
les sélections de release et les identités de propriétaire/d'inventaire restent liés.

L'acceptation finale observe les rôles, les applications, l'état de santé, les surveillances de sources, les
définitions de lancement conservées, la Console et les conteneurs natifs dans un délai global de 15 minutes.
Une observation de démarrage ou de disponibilité explicitement en attente peut se stabiliser dans ce
délai. Une intention modifiée ou une propriété étrangère entraîne un refus immédiat. Une lecture perdue ou une
observation expirée enregistre `recovery-required` sans retirer automatiquement un candidat
potentiellement sain. Inspectez le reçu et réconciliez l'état de service
complet, ou demandez une reprise ; aucune de ces opérations ne répète un démarrage incertain.

Une CLI compilée avec `af43c7e3` signale le délai expiré dans `details.timeoutMs`.
Lorsqu'un sous-système a fourni une observation en attente, `details.lastObservation`
identifie son étape, sa raison et tout PID signalé. La même raison apparaît dans
`receipt.error` lorsque vous inspectez la mise à jour hors ligne. Une observation `console`
peut identifier une publication de Console en attente. Une observation `applications` peut
nommer l'application en attente d'une nouvelle génération de processus.

L'application de l'empreinte examinée enregistre d'abord `draining`. Dans les builds contenant
`d52ccdde`, un plan doté de `consolePublication` alloue le nouveau conteneur nginx
pendant que la Console et les applications actuelles sont en service. Son identifiant natif, son port,
sa configuration et son build monté doivent correspondre au plan. Le reçu enregistre le début et la fin
de l'allocation dans `consoleAllocation.target`. Une fois que l'ancienne
Console libère son adresse, le contrôleur démarre ce même conteneur et lit
son marqueur de build via HTTP. Une réponse Docker perdue est réconciliée avec l'identifiant enregistré.

Sur une instance macOS exécutant `d52ccdde`, launchd peut terminer l'arrêt du service
alors que son conteneur nginx d'origine détient toujours le nom et le port de la Console. Dans
ce cas, la mise à jour signale `The canonical Console belongs to another
allocation` et suspend le démarrage des applications. La même erreur peut bloquer la reprise
sur ce build. Inspectez l'identifiant d'origine dans `plan.consolePublication.containerId`,
le reçu d'allocation et le build servi via HTTP avant de planifier une
reprise assistée par l'opérateur. Préservez le conteneur existant et sa configuration
jusqu'à ce que l'identité en service ait été établie.

Le coordinateur compilé avec `d1068168` vérifie quel conteneur détient le
nom public après l'arrêt supervisé. Il libère le prédécesseur examiné
par son identifiant Docker complet avant de démarrer le contrôleur sélectionné. Si Docker perd
la réponse, la reprise observe cet identifiant à l'aide du même reçu de retrait. Un
conteneur différent portant le nom public bloque l'opération. La revérification d'une
allocation prête préserve l'heure à laquelle elle est devenue prête pour la première fois.

Lors de l'admission, le contrôleur met en pause les nouvelles sauvegardes et peut annuler les
tentatives inachevées listées dans le plan. Une tentative déjà terminée est observée sans
la rejouer. Le contrôleur
exige ensuite un certificat de reprise récent et une intention de redémarrage inchangée
avant d'arrêter tout processus. Une nouvelle tentative de sauvegarde ou une révision active modifiée
nécessite un nouvel examen. Le contrôleur en service annonce
`runtimeRestartAdmissionProtocol: 1` pour ce contrat d'admission.

La mise en pause survit au remplacement du backend : le nouveau contrôleur lit le même reçu
de mise à jour natif avant de restaurer les planifications et d'admettre les effets de sauvegarde. Les
planifications enregistrées reprennent après la persistance de `accepted`, `rolled-back` ou `aborted`, même
si la réponse CLI a été perdue. Pendant le maintien, un observateur unique à portée limitée revérifie le
reçu après une seconde. Il n'efface jamais les revendications de sauvegarde inconnues ni ne réécrit les
planifications de l'opérateur. `omnitron backup schedules` signale la mise en pause ; son champ JSON
`admission` inclut l'empreinte/la phase de mise à jour ou une raison `unconfirmed` si
la preuve est manquante ou invalide.

Si l'admission échoue avant l'arrêt, la mise à jour libère sa propre mise en pause et enregistre
`aborted` ; les applications continuent sans redémarrage par retour arrière. Un accusé de réception de libération
perdu laisse `draining` dans le reçu. La reprise de cette phase libère uniquement
l'admission du même plan, sans arrêter ni restaurer les applications.
`omnitron backend status` continue de signaler toute activité et tout blocage de reprise.

Le backend de retour arrière doit également prendre en charge le démarrage examiné des stacks, à moins que chaque stack
ne dispose déjà de l'examen exact de préservation d'infrastructure enregistré. L'installation d'un nouveau
candidat n'ajoute pas cette capacité au runtime précédent. Pour une installation plus
ancienne, vérifiez d'abord une transition du backend uniquement avec
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Une fois cette transition examinée et activée, préparez à nouveau `local-sync`.
L'étape portant uniquement sur le backend préserve le propriétaire et les applications ; le plan local suivant
couvre leur redémarrage et conserve le backend mis à niveau pour le retour arrière du propriétaire.
Consultez [passage de relais du backend](./backend-handoff.md) pour connaître son périmètre et son contrat de reprise.

Les vérificateurs programmatiques importent `verifyRuntimeArtifact` ou `inspectRuntimeArtifact`
depuis `@omnitron-dev/omnitron/runtime-artifact`. Cette dernière retourne une vérification
`assertUnchanged()` pour un instantané vérifié du système de fichiers. Un instantané modifié
invalide la preuve ; ce n'est pas une autorisation durable d'exécuter ou d'activer.

## Tracer un déploiement {#trace-a-deployment}

Ouvrez **Projets → Déploiements** et sélectionnez la pile cible. Faites correspondre l'identifiant de version et le destinataire à l'opération que vous suivez. Un transfert terminé ne confirme que la livraison. Vérifiez le lancement et l'état de santé de chaque génération avant de fermer la fenêtre.

| Étape | Commande et preuves |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` écrit une définition de Pipeline pour l'émetteur choisi ainsi que les commits épinglés du projet et du framework. Vérifiez le fichier généré avant de l'enregistrer. |
| Inspection | `omnitron pipeline show <id>` lit une définition enregistrée, y compris les valeurs d'environnement. Gardez la sortie confidentielle. Utilisez `omnitron pipeline status <runId>` pour une exécution. |
| Vérifier la copie de reprise | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` vérifie la copie PostgreSQL et MinIO arrêtée sur les nœuds enregistrés. |
| Répéter une migration | `omnitron stack prepare-rehearsal <project> <stack> <release>` utilise l'exécution de vérification physique. Ensuite, `omnitron stack rehearse-migrations <project> <stack> <release>` exécute le registre d'applications vérifié sur cette copie privée. |
| Tester un retour après écritures | `omnitron stack plan-recovery <project> <stack> <release>` produit une définition liée à la version de retour, au commit de sonde et au nœud d'assurance qualité. Son étape d'assurance qualité exécute `omnitron pipeline qualify-recovery` avec le vérificateur et les entrées épinglés. |
| Vérifier l'admission | `omnitron stack check-release <project> <stack> <release>` indique si la cible accepte cette version. Examinez ses éléments bloquants avant d'arrêter quoi que ce soit. |

### Récupérer une réponse perdue {#recover-a-lost-reply}

Inspectez d'abord l'exécution d'origine avec `omnitron pipeline reconcile <runId>`. La réconciliation lit les reçus. L'absence de réponse ne permet pas à elle seule de savoir si le destinataire a déjà agi.

- Pour une version sélectionnée, **confirmez les générations en cours d'exécution** avec `omnitron stack confirm-start <project> <stack>`. Fournissez l'option `--release`, le condensat `--manifest` et le `--node-id` d'origine. Cela vérifie les applications en cours d'exécution sans en lancer une autre copie.
- Pour un arrêt complet, **confirmez l'opération d'origine** avec `omnitron stack confirm-stop <project> <stack>`. Faites correspondre `--operation`, `--source-node` et `--source-host` à l'arrêt vérifié.
- Pour une mise à jour locale interrompue, `omnitron runtime update resume-apps <digest> <project> <stack>` donne un aperçu des applications ignorées après l'échec d'un prérequis. Vérifiez la liste proposée avant de fournir `--review`.

### Inspecter une installation interrompue {#inspect-an-interrupted-installation}

Pour une étape passive interrompue, utilisez `omnitron fleet rollout inspect-stage-fence <node>` avec un inspecteur qualifié. La commande d'administration Linux correspondante est `omnitron service inspect-stage-fence`. Conservez l'observation et vérifiez l'hôte ainsi que les preuves de redémarrage avant d'utiliser `omnitron fleet rollout recover-stage-fence` ou son équivalent local `omnitron service recover-stage-fence`.

`omnitron service recover-installation` examine un programme d'installation arrêté et son bail. Ne révoquez que le bail vérifié sur l'instance enregistrée. L'étape interne `omnitron fleet retain-bundles` appartient au flux de travail géré. Conservez son reçu avec l'exécution.

## Cycle de vie du démon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Démarre le démon en arrière-plan. Détecte automatiquement
`omnitron.config.ts` dans le répertoire de travail courant ou tout
répertoire parent.

| Option                       | Effet                                                                                 |
| ---------------------------- | ------------------------------------------------------------------------------------- |
| `-c, --config <path>`        | Chemin explicite vers `omnitron.config.ts`                                            |
| `-p, --project <name>`       | Nom du projet initial (par défaut : détection automatique depuis le répertoire courant) |
| `-f, --foreground`           | Exécute le démon attaché au terminal ou au superviseur                                |
| `--no-infra`                 | Ignore le provisionnement de l'infrastructure Docker                                  |
| `--no-watch`                 | Désactive la surveillance de fichiers à l'échelle du démon                            |
| `--master`                   | Premier démarrage : configure en tant que nœud maître dans un cluster                 |
| `--slave [host:port]`        | Premier démarrage : configure en tant que nœud esclave ; adresse maître facultative   |
| `--webapp` / `--no-webapp`   | Active ou désactive le démarrage automatique de l'interface Console                   |

Le démarrage au premier plan rend le contrôle au cycle de vie du démon, et non au gestionnaire de sortie de la CLI. Le processus continue de servir les appels RPC après l'initialisation ; Titan gère son arrêt. Si le démon est déjà en cours d'exécution, un autre `up --foreground` signale cet état et se termine sans démarrer un second contrôleur.

### `omnitron down` {#omnitron-down}

Arrête le démon — arrête proprement chaque projet, pile et
conteneur d'infrastructure.

### `omnitron release preflight` {#omnitron-release-preflight}

Inspecte la disponibilité des outils, la capacité configurée du générateur, les tâches actives et en file d'attente, ainsi que la prise en charge de la publication vers un stockage partagé. Utilisez `--json` dans un pipeline.

### `omnitron release builds` {#omnitron-release-builds}

Liste les tâches du contrôleur, éventuellement restreintes à un seul projet. Utilisez `--json` dans un agent ou un client CI.

### `omnitron release job` {#omnitron-release-job}

Lit une tâche unique par son identifiant. Utilisez `--follow` pour observer les phases jusqu'à sa stabilisation.

### `omnitron release stop-build` {#omnitron-release-stop-build}

Annule la tâche spécifiée en file d'attente ou en cours d'exécution. Les autres projets conservent leurs emplacements.

### `omnitron stack check-release` {#omnitron-stack-check-release}

Vérifie l'admission pour un projet, une pile et un identifiant de version spécifiés. Cette commande utilise la même méthode en lecture seule que la boîte de dialogue de déploiement de la Console. Le code de sortie est non nul en cas de refus.

### `omnitron ping` {#omnitron-ping}

Vérifie si le démon est actif. Code de sortie `0` = actif, non nul =
inactif.

### `omnitron kill` {#omnitron-kill}

Force l'arrêt du processus du démon. À utiliser uniquement lorsque `down` ne répond
pas.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Enregistre les processus de la plateforme auprès du système d'exploitation. En mode résident,
le propriétaire maintient les applications en cours d'exécution tandis que le gardien indépendant supervise
le backend. En mode couplé, le démon possède également les processus d'application, de sorte que sa
défaillance peut les interrompre. La supervision par le système d'exploitation et la supervision des applications ont
des responsabilités distinctes.

| Commande | Effet |
| -------- | ----- |
| `omnitron service install` | Enregistre la supervision par le système d'exploitation ; le mode résident nécessite un backend et un propriétaire arrêtés |
| `omnitron service install --prepare` | Prépare des définitions de service indépendantes pour le propriétaire et le backend sans arrêter les processus |
| `omnitron service install --prepare --owner-runtime <sha256>` | Prépare une version installée du propriétaire séparément du gardien/backend sélectionné |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Le compte de service Linux dédié publie son enregistrement de supervision vérifié et conserve le prédécesseur. |
| `omnitron service system-pair <action>` | L'administrateur de l'hôte examine, installe ou démarre la paire systemd dédiée. L'installation et le démarrage exigent l'examen exact. |
| `omnitron service uninstall` | Arrête le démon supervisé et supprime le service |
| `omnitron service status` | Indique si le système d'exploitation assure la supervision et ce qu'il rapporte |

La préparation associe par défaut les deux rôles à l'environnement d'exécution scellé sélectionné. `--owner-runtime`
sélectionne un autre propriétaire déjà installé et vérifié par son empreinte SHA-256 complète. Son exécutable
natif et ses capacités déclarées doivent satisfaire le backend sélectionné. Procédez à l'installation
avec le même hachage de propriétaire, le même hachage de backend sélectionné et la même portée de service après l'arrêt
vérifié. Répétez `service install --prepare` à l'arrêt pour examiner différents
rôles installés. Le plan enregistré doit toujours appartenir à la même instance, au même répertoire
d'exécution, à la même portée et aux mêmes services natifs ; son environnement privé validé est conservé
à l'identique, y compris les secrets absents du shell actuel. Les enregistrements sauvegardés invalides
entraînent le refus de la préparation. L'installation maintient une correspondance stricte des rôles sous le verrou
d'opération d'exécution et exige des processus arrêtés ainsi que des services natifs au repos ; l'absence
de PID ne suffit pas. Elle n'arrête pas les services, ne choisit pas de solution de repli et ne
met pas à niveau automatiquement les capacités d'un ancien propriétaire. Les mises à jour du backend seul utilisent `backend upgrade` et conservent
le propriétaire actuel.

| Plateforme | Ce qui est écrit |
| ---------- | ---------------- |
| macOS | LaunchAgent à l'emplacement `~/Library/LaunchAgents/dev.omnitron.daemon.plist` |
| Linux | Unité utilisateur systemd à l'emplacement `~/.config/systemd/user/omnitron-daemon.service` |

**Les redémarrages n'ont lieu qu'en cas de plantage**, de sorte que `up` et `down` conservent leur signification
habituelle. Un arrêt propre via `omnitron down` se termine avec le code 0 et reste arrêté ; un
plantage ou un `SIGKILL` provoque une sortie anormale et entraîne un redémarrage
(`KeepAlive={SuccessfulExit:false}` sous launchd, `Restart=on-failure`
sous systemd). L'installation du service ne vous prive pas de `down`.

En mode couplé, le superviseur exécute le même `daemon-entry.js` que celui forké par `omnitron up`
— un seul chemin de code de démon avec deux lanceurs — et ce point
d'entrée maintient une protection par PID à instance unique, empêchant ainsi les deux de s'exécuter
simultanément.

## SDK de développement {#development-sdk}

À partir d'Omnitron 0.4.9, le démarrage ou le redémarrage d'une application source actualise
ses contextes esbuild existants avant le lancement. Une installation de paquet réparée est
résolue à nouveau même lorsque les fichiers sources de l'application n'ont pas changé. La CLI et le RPC
ne signalent un succès que pour les applications confirmées en ligne ; inspectez un lancement échoué ou
en cours avant de réessayer.

| Commande | Résultat |
| --- | --- |
| `omnitron sdk init` | Préparer le hook pnpm de l'espace de travail consommateur et le fichier de verrouillage de distribution |
| `omnitron sdk dev [checkout]` | Sélectionner un SDK local et le surveiller ; `--stack <name>` active l'actualisation des applications locales surveillées |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Compiler le SDK, démarrer une arborescence de travail locale arrêtée sur l'infrastructure examinée et poursuivre la surveillance. Ajoutez `--no-watch` pour une exécution unique. |
| `omnitron sdk status [--stack <name>]` | Vérifier les imports et afficher la source active. Pour une stack, comparer ses sorties SDK et les générations de propriétaire actuelles avec les reçus d'actualisation enregistrés. Prend en charge l'option globale `--json`. |
| `omnitron sdk prepare [checkout] --check` | Déterminer si la prochaine sélection de développement nécessite un instantané de récupération. Omettez `--check` pour le conserver pendant que les consommateurs servent. |
| `omnitron sdk reconcile --stack <name> --check` | Inspecter un lancement SDK enregistré auprès du propriétaire. Omettez `--check` pour confirmer un lancement acquitté. |
| `omnitron sdk adopt --stack <name> --check` | Avec les consommateurs arrêtés, examiner les fichiers actuels. `--review <digest>` accepte l'état examiné et conserve la tentative incertaine précédente dans l'historique. |
| `omnitron sdk registry` | Restaurer l'installation figée du registre |
| `omnitron sdk vendored` | Restaurer les archives SDK commitées et vérifier l'intégrité de leur fichier de verrouillage, les fichiers installés et les paquets transitifs |
| `omnitron sdk recover [--stack <name>]` | Restaurer les octets SDK conservés et les liaisons de dépendances sans recompiler ni réinstaller |

Chaque commande accepte `--project-dir <path>`. La sélection développeur est locale à la machine.
L'observateur s'exécute au premier plan de `sdk dev` ; l'enregistrement de la sélection ne
crée pas d'observateur en arrière-plan. Laissez cette commande en cours d'exécution ou relancez-la après sa fermeture.

`recover` nécessite une transition conservée avec une propriété de fichiers vérifiée et des
applications sources arrêtées. Avec `--stack`, il vérifie également la stack locale nommée. Il
refuse d'écraser des modifications non liées ou des sorties dont la propriété n'a pas été enregistrée
avant une compilation ou une installation interrompue. La récupération restaure les octets et les liaisons ; elle
ne redémarre pas les applications et ne certifie pas leur disponibilité. Inspectez `sdk status`
et l'état examiné de la stack avant de reprendre le travail.

À partir d'Omnitron 0.4.9, `sdk status` vérifie également les entrées de build Turbo actuelles,
le producteur Node natif et les empreintes de sortie. Il ne signale un build à jour que
lorsqu'ils correspondent au point de contrôle de build enregistré. Des sources ou dépendances modifiées, un
build incomplet ou un point de contrôle plus ancien nécessitent `sdk dev` pour recompiler ; l'inspection
n'installe, ne compile et ne redémarre jamais d'applications.

La surveillance du SDK utilise Xec Loader pour l'observation du système de fichiers. À partir d'Omnitron 0.4.9, les répertoires surveillés et les fichiers partagés suivent le graphe de tâches Turbo ; les entrées Turbo déterminent si une modification nécessite une compilation. Déclarez les entrées de build dans Turbo, y compris les générateurs et la configuration partagée. Les racines de surveillance non prises en charge ou non bornées produisent une erreur explicite. Les enregistrements atomiques sont détectés, les changements sont fusionnés et les modifications effectuées pendant une compilation sont traitées par la suite. Les sorties générées et les dépendances installées ne déclenchent pas de boucle de recompilation. L'annulation ferme les observateurs et attend que le build actif se stabilise.
Voir [le développement SDK local et les déploiements de registre](./releases.md#local-sdk-development-and-registry-deployments).

## Gestion des projets {#project-management}

Un *projet* est un dépôt contenant plusieurs stacks nommées. Enregistrez le dépôt
une seule fois ; les configurations des sous-répertoires fournissent des stacks à ce propriétaire. Voir
[projets et stacks](./projects.md) pour la composition et la consolidation sûre.

| Commande | Effet |
| ------- | ------ |
| `omnitron project add <name> <path>` | Enregistrer un dépôt une seule fois |
| `omnitron project configuration list <project>` | Lister les sources de configuration détenues |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Importer chaque stack source ; l'option `--registration` préserve un espace de noms plus ancien |
| `omnitron project configuration detach <project> <name>` | Restaurer une source importée en tant qu'enregistrement autonome sans redémarrer les applications |
| `omnitron project topology` (projet facultatif, `--stack <name>`) | Dépendances configurées et avertissements de couverture ; prend en charge l'option globale `--json` |
| `omnitron project list` (alias `proj list`) | Lister les projets enregistrés |
| `omnitron project remove <name>` | Désinscrire (ne supprime pas les fichiers) |
| `omnitron project scan` | Analyser les amorçages d'applications et signaler leurs besoins en infrastructure |

Alias : `omnitron proj` fonctionne de la même manière que `omnitron project`.

## Gestion des stacks {#stack-management}

Une *stack* est un environnement nommé au sein d'un projet (valeurs
typiques : `dev`, `staging`, `prod`). Les stacks limitent la portée des déploiements et de
l'infrastructure à un sous-ensemble des applications du projet.

| Commande | Effet |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Toutes les stacks de tous les projets (filtrer avec `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Créer une nouvelle stack (`-t, --type local\|remote\|cluster`, `local` par défaut ; `-a, --apps` noms séparés par des virgules ou `all`, `all` par défaut) |
| `omnitron stack delete <project> <stack>` | Supprimer une stack |
| `omnitron stack status <project> <stack>` | Statut par application dans la stack |
| `omnitron stack progress <project> [stack]` | Dernière observation de transfert distant par stack, nœud et application, incluant son identifiant d'opération et tout identifiant de release |
| `omnitron stack diagnose <project> <stack>` | Vérifications de prérequis en lecture seule et changements prévus avant le démarrage |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | Aperçu administrateur ou confirmation des [observations de conteneurs préservés](#revalidate-local). Laisse les applications arrêtées ou en cours d'exécution telles quelles. |
| `omnitron stack prepare-release <project> <stack> <release>` | Récupérer une release manquante depuis le dépôt configuré, vérifier l'admission cible et préparer les archives sur une stack locale |
| `omnitron stack start <project> <stack> [--release <id>]` | Démarrer la stack. Une release explicite devient la sélection locale durable. Les démarrages suivants la réutilisent. |
| `omnitron stack start <project> <stack> --working-tree` | Démarrer une stack locale arrêtée depuis sa source enregistrée et effacer sa sélection de release. Les stacks en release uniquement refusent cette option. |
| `omnitron stack resume <project> <stack>` | Reprendre la release conservée sur les nœuds lors d'un arrêt de cluster confirmé. Les résultats partiels et non confirmés se terminent avec un code non nul. Inspectez chaque nœud dans la sortie `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--dry-run] [--review <digest>]` | Inspecter chaque cible avec `--dry-run`. Le comportement par défaut arrête les applications et les conteneurs en conservant les volumes. Ajoutez `--keep-infrastructure` pour arrêter les applications tout en préservant les conteneurs et leur propriété. Utilisez le même mode et la même empreinte pour l'exécution. |
| `omnitron stack runtime <project> <stack>` | Afficher les détails d'exécution (conteneurs, ports) |

Un arrêt de maintenance des applications seules désactive également la reprise automatique des applications
et préserve la release sélectionnée. Un redémarrage du backend ou du propriétaire ne la relance
pas ; utilisez un `stack start` explicite. Les deux modes d'arrêt partagent les mêmes permissions,
la même revue, la même barrière d'exécution et les mêmes reçus par nœud. Un nœud distant hérité qui ne peut pas
confirmer la conservation bloque la préparation au lieu de recevoir un repli destructeur.
Voir [les arrêts de stack confirmés](./projects.md#confirmed-stack-stops).

### Après un redémarrage Docker local {#revalidate-local}

Si les mêmes conteneurs sont à nouveau sains mais que leur génération observée
a changé, un administrateur peut examiner les preuves sur le backend en cours d'exécution.
Cela nécessite une stack locale enregistrée qui détient son infrastructure, une
allocation conservée et une approbation existante de démarrage avec préservation.

```bash
omnitron --json stack revalidate sample dev
```

Comparez le projet, la stack, les identifiants de conteneur et les changements dans l'aperçu.
Inspectez `data.launch` avant de décider de confirmer.

| Qu'est-ce qui a changé ? | `data.launch` | Effet de la confirmation |
| --- | --- | --- |
| L'approbation correspond toujours | `unchanged` | L'approbation de lancement enregistrée reste à jour. |
| Seule l'observation native diffère | `renew` | Omnitron renouvelle l'approbation à l'aide de cette observation. |
| Le lancement précédent ne peut pas être reproduit à partir des nouvelles preuves | `separate-review-required` | La surveillance reçoit la nouvelle observation. Le lancement enregistré reste inchangé. |

Si le démarrage nécessite sa propre revue, inspectez-le avec
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Pour confirmer, passez le `data.digest` exact à
`omnitron stack revalidate sample dev --review <digest>`. Cela inspecte à nouveau
les conteneurs. Un conteneur de remplacement ou un changement de propriétaire, de configuration
ou de liaison d'entrée bloque la confirmation. Aucune des deux étapes ne démarre d'applications,
ne provisionne de conteneurs, ne sélectionne de release ou n'exécute de migrations.

### Redémarrer avec l'infrastructure préservée {#restart-with-preserved-infrastructure}

Pour une release conservée, inspectez le démarrage avec préservation avant l'exécution :

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Après l'arrêt examiné, utilisez l'empreinte renvoyée pour ce démarrage exact :

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Le démarrage avec préservation revérifie l'admission de la release et les preuves d'infrastructure natives.
Il ignore le provisionnement, la configuration initiale, les migrations, les téléversements statiques et le provisionnement
d'environnement ; une divergence refuse le démarrage. Un changement d'environnement d'exécution ou de chemin installé
peut invalider l'empreinte précédente, nécessitant une nouvelle revue.

`stack stop --keep-infrastructure` sélectionne durablement la politique de préservation. Un démarrage
simple ou un démarrage automatique ne peut pas la remplacer silencieusement par une réconciliation. L'option explicite
`--infrastructure reconcile` est une opération de provisionnement, de configuration et de
migration examinée séparément. Voir [la propriété de l'infrastructure](./infrastructure.md#infrastructure-ownership)
pour la délimitation des responsabilités.

Avant un premier démarrage ou après modification d'un environnement :

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Le même rapport apparaît sous **Stacks → Diagnose** dans Console. Le JSON inclut
`checkedAt`, `durationMs`, `status`, des `checks` structurés et une couverture `deferred`
explicite. Le code de sortie `0` signifie que les vérifications préalables ont réussi, éventuellement avec des
créations ou téléchargements prévus ; `1` signifie que des bloquants ont été détectés ; `2` signifie que les preuves sont incomplètes
ou que la requête a échoué. Une vérification préalable réussie ne certifie pas les migrations de base de données
ni le démarrage des applications. Aucun provisionnement ni aucune migration n'est effectué.

Les vérifications Docker locales incluent la propriété déclarée des conteneurs, les modifications de spécification,
l'état de santé, la disponibilité des images et des volumes nommés, les montages bind et les conflits de ports hôtes.
Les vérifications d'hôtes cibles distants restent explicitement incomplètes ; `infra inspect` et
`node check` fournissent des preuves complémentaires. La configuration du projet correspond à la configuration chargée
par le démon ; rechargez-la après avoir modifié les fichiers de configuration du projet.

### Déplacer une stack arrêtée vers un nœud examiné {#move-a-stopped-stack}

| Commande | Ce qu'elle établit |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Capturer des déclarations de déploiement portables sur la machine de build qualifiée. |
| `omnitron stack review-host-bindings <project> <stack>` | Lire la configuration d'hôte publique et les empreintes d'unités pour la release et le destinataire. |
| `omnitron host-config attest <profile>` et `omnitron host-config receive <ticket>` | Attester une configuration privée installée et autoriser une installation passive de courte durée sur le destinataire Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Installer les configurations d'hôte examinées à l'aide du ticket du destinataire. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Vérifier les sous-adresses Monero mainnet émises par rapport à un portefeuille à l'aide d'empreintes salées lues depuis l'entrée standard. |
| `omnitron stack select-placement <project> <stack>` | Examiner la release et le destinataire d'une stack arrêtée. Passer l'empreinte renvoyée à `--review` enregistre ce placement. |

Une décision de placement identifie la destination. Vérifiez l'état de santé à l'exécution et les données applicatives après le lancement. [Cycle de vie des releases](./releases.md)

## Cycle de vie des applications {#app-lifecycle}

`omnitron watch` contrôle l'observation des sources pour une application. Utilisez `omnitron watch status <app>` pour inspecter son enregistrement, `omnitron watch suspend <app>` pour le suspendre pendant que le processus s'exécute, et `omnitron watch resume <app> <receipt>` pour rétablir cet enregistrement en vue des modifications futures.

Ces commandes acceptent un argument `[app]`. Sans application précisée, elles
s'appliquent à **toutes** les applications gérées.

`start`, `stop` et `restart` utilisent une sortie texte en version 0.4.9. Elles rejettent `--json` et
`OMNITRON_OUTPUT=json` avant de démarrer une action. Utilisez `omnitron list --json`
pour obtenir une observation structurée de l'état résultant des applications.

| Commande | Effet |
| -------- | ----- |
| `omnitron start [app]` | Démarre une application nommée via le démon en cours d'exécution. Un démarrage à l'échelle de la flotte peut également démarrer un démon arrêté. |
| `omnitron stop [app] [-f]` | Arrête les applications sélectionnées. Passez `--force` pour demander un arrêt forcé. |
| `omnitron restart [app]` | Arrêt + démarrage |
| `omnitron reload [app]` | Recharge une application supervisée nommée un enfant à la fois. Les applications classiques redémarrent. La commande groupée actuelle déclenche un redémarrage complet. |

Utilisez un nom d'application complet tel que `omnitron start project/test/api` ou `omnitron stop project/test/api` pour limiter la requête à un seul groupe de processus. Une application existante utilise sa définition de lancement enregistrée, y compris après un rechargement de projet. Un nom court partagé par deux stacks oblige l'opérateur à sélectionner le nom complet. Lorsqu'un identifiant enregistré est manquant, start et restart acceptent une déclaration provenant du projet et du stack correspondants. Si un démarrage nommé ne parvient pas à joindre le démon, il se termine avec une erreur. Démarrer le démon avec `omnitron up` peut également démarrer ses stacks configurés. Utilisez `omnitron stop all` pour cibler toutes les applications gérées. Ces opérations nécessitent un démon réactif. Start et stop signalent un échec de connexion par un code de sortie non nul. En version 0.4.9, restart peut renvoyer le code de sortie 0 après avoir signalé un démon indisponible ; confirmez l'état observé de l'application plutôt que de vous fier uniquement à ce code de sortie. Si la connexion est coupée après l'envoi de la requête, inspectez `omnitron list` avant de réessayer. Utilisez `omnitron down` pour un arrêt explicite du démon.

Un `stop` nommé contrôle le groupe de processus actuel ; il ne persiste **pas**
d'exclusion d'application dans un stack activé. Un démarrage ultérieur du stack ou une reprise au démarrage
peut relancer cette application. N'utilisez pas un accusé d'arrêt réussi comme une
garantie qu'un port ou une identité de charge de travail reste disponible pour un remplacement.
`stack stop` enregistre une intention durable pour **l'ensemble du stack** ; cela ne remplace
pas l'exclusion d'une seule application pendant que ses pairs restent actifs. Le
[contrat de propriétaire délimité](./backend-handoff.md#owner-compatibility) fournit la
barrière de bas niveau, mais le cycle de vie public par application n'expose pas encore
cette garantie.

## Informations {#information}

| Commande | Effet |
| -------- | ----- |
| `omnitron list` (alias `ls`) | Une ligne par application, puis une par processus de la topologie |
| `omnitron status` | Vue d'ensemble du démon (applications, disponibilité, leader, infrastructure) |
| `omnitron config [--json]` | Affiche la configuration résolue de l'écosystème |
| `omnitron init [--force]` | Écrit un modèle de démarrage dans le répertoire courant. L'écrasement d'une configuration existante nécessite une confirmation ou l'option explicite `--force`. |
| `omnitron init --existing --check` | Prévisualise les déclarations de framework et la configuration pour un paquet ou un espace de travail existant. |
| `omnitron init --existing` | Écrit une configuration d'application et de stack vide pour l'enregistrement. |

L'annulation de l'invite d'écrasement avec Ctrl+C préserve la configuration existante et se termine avec le statut `130`. Un remplacement non interactif nécessite `--force`. À partir d'Omnitron 0.4.15, `--automation`, `--database` et `--service` sélectionnent des capacités indépendantes pour un nouveau [modèle de projet](./projects.md#choose-a-project). Pour les espaces de travail existants, suivez le [guide d'enregistrement](./projects.md#bring-an-existing-project).

**Lecture des lignes enfants de `omnitron list`.** Chaque ligne indentée correspond à
une entrée de la topologie de processus de l'application, et deux de ses colonnes indiquent
quelque chose qu'un simple nombre ne peut pas exprimer.

Une entrée de pool — déclarant `instances > 1` — exécute plusieurs
processus et la ligne affiche l'un de leurs PID ; elle affiche donc aussi
son nombre de workers actifs : `transform (worker) ×2`. Lorsque ce nombre s'écarte
de ce que déclare la topologie, il apparaît sous la forme `×1/2` en
jaune ; `doctor` signale cette même dérive en tant que constat.

`RST` affiche `-`, et non `0`, lorsque rien ne comptabilise les redémarrages de cette ligne.
Le superviseur conserve un compteur de redémarrages par enfant, et un pool n'est pas un
enfant du superviseur ; ainsi, pour une ligne de pool, la réponse exacte est qu'il n'est
pas suivi. Afficher `0` rendrait indiscernables « jamais redémarré » et « non comptabilisé ».

`UPTIME` correspond à la durée de disponibilité du processus dont la ligne affiche le PID —
et non à celle de l'application. Un enfant ayant redémarré il y a une heure sous une application
active depuis une semaine affiche une heure.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

La commande utilise les mêmes collecteurs bornés que **System** dans la Console. Un nœud nommé est interrogé via le maillage authentifié. Le JSON inclut la cible, les temps de collecte, l'exhaustivité et l'instantané complet. Inspectez `snapshot.unanswered` pour connaître les échecs par collecteur. Le code de sortie 1 indique une lecture indisponible, obsolète ou partielle, ou une horloge hôte trop en avance. Le JSON contient tout de même chaque mesure réussie.

Un démarrage de stack expose également son résultat en JSON. `outcome: "confirmed"` exige un stack en cours d'exécution, chaque application signalée en ligne et aucune infrastructure ni aucun nœud manquant. Une réponse partielle inclut les ressources concernées et définit le code de sortie 1. Un délai d'expiration du transport laisse le résultat non confirmé. Inspectez le stack et l'historique de déploiement avant de répéter la requête.

## Supervision {#monitoring}

Le mode résident utilise des services indépendants de propriétaire et de gardien backend. Consultez [remplacement du backend](./backend-handoff.md#independent-os-supervision) pour la préparation, la reprise après plantage, la portée système et les limites en cas de défaillance du propriétaire.

### `omnitron logs [app]` {#omnitron-logs-app}

Affiche les journaux en continu. Omettez `[app]` pour lire le propre journal du démon.

| Option | Effet |
| ------ | ----- |
| `-f, --follow` | Diffuse les nouvelles entrées en continu |
| `-n, --lines <N>` | Affiche les N dernières entrées (par défaut `50`) |
| `-l, --level <lvl>` | Sévérité minimale pour `trace`, `debug`, `info`, `warn`, `error` ou `fatal`. Utilisez `unknown` ou un niveau défini par l'application pour une correspondance exacte. |
| `-g, --grep <pattern>` | Filtre selon une expression régulière sur le message |
| `--file` | Lit depuis les fichiers journaux (repli automatique lorsque le démon est hors ligne) |
| `--node <name-or-id>` | Lit les enregistrements répliqués depuis un nœud distant enregistré ; ne se replie jamais sur les fichiers locaux |

Utilisez l'identifiant complet de l'application pour les diagnostics en production :

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` résout un nom de nœud ou un préfixe d'identifiant unique via le registre et utilise
le même contrat `OmnitronLogs.streamLogs` que la Console. `--node` et `--file`
sont mutuellement exclusifs. Omettez `--node` pour la machine locale. La sortie JSON consigne
la source et le nœud ; un résultat vide n'établit pas qu'aucune requête n'a eu lieu.

### `omnitron monit` {#omnitron-monit}

Tableau de bord TUI en direct — application en terminal affichant en temps réel le CPU /
la RSS / le nombre de redémarrages par processus. Quittez avec `q`.

### `omnitron health [app]` {#omnitron-health-app}

Rapport de santé composite issu des indicateurs `titan-health`.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Instantané des compteurs actuels de CPU / mémoire / latence / RPC.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Vérifie l'état de santé signalé par l'application, la disponibilité déclarée (readiness) et la joignabilité HTTP/TCP.
Un processus actif ou un code HTTP 200 ne peut pas supplanter un échec de vérification applicative. Sans
nom d'application, inclut chaque application locale et l'infrastructure déclarée des stacks.

Utilisez `omnitron --json health-check [app]` pour obtenir le même rapport structuré. Les modes
texte et JSON se terminent tous deux avec le statut 1 lorsqu'une vérification est dégradée ou défaillante ;
la sortie JSON conserve les vérifications individuelles et leurs motifs.

### `omnitron discover` {#omnitron-discover}

Analyse Docker + SSH sur les hôtes connus à la recherche de processus gérés par Omnitron
qui ne figurent pas encore dans le registre. Utile lors de la migration d'une flotte
existante.

## Mise à l'échelle {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Redimensionne un pool de processus déclaré dans une application bootstrap en cours d'exécution. Le nom
du processus est obligatoire ; les applications classiques et les processus singletons ne peuvent pas être redimensionnés.
Le nombre doit être un entier sûr positif. Un pool fixe accepte une valeur de 1 jusqu'à son
`maxInstances` configuré (la taille déclarée lorsqu'aucun maximum n'est configuré).
Un pool automatique conserve sa taille initiale déclarée comme minimum et utilise son
maximum configuré, ou quatre fois sa taille initiale lorsque celui-ci est omis.

Cela modifie la composition à l'exécution jusqu'au redémarrage. Cela ne réécrit pas la configuration
de l'application ; le redémarrage restaure la taille déclarée et la mise à l'échelle automatique reste
active. Le résultat indique le nombre observé pour le pool sélectionné. Pour les agents,
`omnitron --json scale <app> <count> --process <name>` renvoie la requête,
l'observation et `lifetime: "until-restart"`. Si une requête envoyée expire ou
si son issue est inconnue, inspectez ce pool avant de réessayer.

Le propriétaire doit annoncer `processPoolResize@1`. Un propriétaire plus ancien refuse la requête
sans modifier l'application. Mettre à jour uniquement le backend n'ajoute pas cette
capacité à un propriétaire en cours d'exécution.

## Diagnostics {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Effectue une passe complète sur toute l'installation et signale les
problèmes accompagnés des éléments qui les identifient et de la commande
permettant de les corriger.

Cette commande lit directement la base de données plutôt que de passer
par le démon, car un démon dont le schéma a disparu continue de répondre
parfaitement aux appels RPC.

**Ce qu'elle examine.** L'`id` de chaque résultat commence par le domaine
dont il provient ; ce tableau correspond donc exactement à la liste
utilisée dans la sortie :

| Domaine | Ce qu'il vérifie |
| ------- | ---------------- |
| `daemon` | S'il répond, à quelle vitesse, s'il a redémarré récemment, s'il agrège les métriques |
| `app` | Les applications gérées et leurs sous-processus, ainsi que les ports déclarés par rapport aux ports sur lesquels elles répondent |
| `disk` | L'espace libre sur le système de fichiers de l'instance et l'état du RAID Linux ou des disques NVMe. [Inspecter une alerte de stockage](./diagnostics.md#host-storage-health). |
| `infra` | Les conteneurs d'infrastructure, leur état de santé, leurs ports publiés et les conteneurs détachés de la stack |
| `db` | L'accessibilité, les tables dont le démon a besoin, les migrations en attente et toute table anormalement gonflée plutôt que simplement volumineuse |
| `build` | Les sources plus récentes que leur sortie de build, les sources jamais compilées et un démon plus ancien que le build qu'il exécute |
| `webapp` | Si la console est servie et si son proxy atteint le démon |
| `logs` | Un message dominant les erreurs du jour ; une répétition dominante sans qu'aucun message unique ne ressorte ; des lignes stockées en double ; une opération relancée indéfiniment |
| `alerts` | Les règles d'alerte activées dont l'expression ne peut jamais se déclencher |
| `metrics` | Si des mesures de CPU ou de mémoire arrivent effectivement |
| `project` | La configuration de chaque projet enregistré, lue depuis le fichier plutôt que depuis le démon |
| `auth` | Quelles méthodes RPC répondent sans identifiants et si le démon est joignable depuis l'extérieur de cet hôte |
| `doctor` | Une vérification qui a elle-même échoué, afin qu'un angle mort ne passe jamais inaperçu |

| Option | Effet |
| ------ | ----- |
| `--json` | Sortie lisible par machine (voir ci-dessous) |

Le code de sortie est `1` dès qu'un résultat a la sévérité `error`, ce qui
permet de l'utiliser comme garde-fou en CI.

**Ce que signifie « aucun problème trouvé ».** Une vérification qui n'a
pas pu s'exécuter est signalée séparément d'une vérification qui s'est
exécutée sans rien trouver :

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Une base de données injoignable entraîne l'échec de cinq vérifications et
un démon qui ne répond pas en entraîne sept. Sans cette section, un angle
mort silencieux et un résultat sain produiraient exactement le même
affichage, alors qu'ils orientent l'opérateur dans des directions
opposées.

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

`ok` signifie « rien n'a été trouvé » ; `complete` signifie « tout a été
examiné ». Un contrôle automatisé qui ne lit que `ok` ne peut pas
distinguer une installation saine d'une installation non inspectée.

Les résultats portent un `id` stable — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable`, etc. Une entrée `skipped` indique l'identifiant
sous lequel la vérification aurait émis son résultat, ou `prefix.*`
lorsqu'une vérification peut en signaler plusieurs.

Il vaut la peine de connaître `project.config-unloadable` avant d'y être
confronté : le démon refuse de démarrer avec une configuration qu'il ne
peut pas charger, plutôt que de démarrer sans aucune application ; ce
résultat correspond donc à ce qu'un échec d'`omnitron up` dans le
répertoire de ce projet vous aurait indiqué. La vérification lit
directement les fichiers au lieu d'interroger le démon, car un démon qui
conserve une configuration chargée plusieurs heures plus tôt ne peut pas
vous signaler que le fichier a été modifié depuis.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Diagnostics approfondis d'une application — services exposés,
répartition de la mémoire, requêtes en attente.

| Option | Effet |
| ------ | ----- |
| `--graph` | Afficher le graphe de dépendances DI actif au lieu de la mémoire et des services |
| `--format <mermaid|dot|json>` | Format du graphe (`mermaid` par défaut) |
| `--focus <token>` | Restreindre le graphe à un jeton et à sa clôture |
| `--direction <ancestors|descendants|both>` | Direction de la clôture (`both` par défaut) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Invoquer une méthode RPC sur une application gérée :

```bash
omnitron exec api users findById u_42
```

Les arguments sont analysés en tant que JSON lorsqu'ils ressemblent à du
JSON, sinon comme des chaînes de caractères.

### `omnitron env <app>` {#omnitron-env-app}

Affiche les variables d'environnement résolues pour une application
(après fusion des surcharges au niveau du projet, de la stack et de
l'application).

## Démons distants {#remote-daemons}

Utilisez les mêmes [vérifications de rôles et de processus](#check-a-running-node) pour les nœuds locaux et distants.

| Commande | Effet |
| -------- | ----- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Enregistrer un hôte distant (port `9700` par défaut) |
| `omnitron remote remove <alias>` | Supprimer l'enregistrement |
| `omnitron remote list` | Lister les hôtes distants enregistrés |
| `omnitron remote status <alias>` | Inspecter les rôles actifs, les observations du propriétaire et les processus applicatifs |

## Opérations sur la flotte {#fleet-operations}

Agrège les informations sur l'ensemble des hôtes distants (et le démon local).

| Commande | Effet |
| -------- | ----- |
| `omnitron fleet status` | État de l'ensemble de la flotte |
| `omnitron fleet health` | Santé de l'ensemble de la flotte |
| `omnitron fleet metrics` | Métriques agrégées de toute la flotte |

Pour un système Linux enregistré, suivez [la livraison et la transition](./cluster.md#linux-system-delivery).
Pour les ressources applicatives, consultez [la préparation et la publication sur la passerelle](./releases.md#prepare-gateway).

## Cluster (élection de leader) {#cluster-leader-election}

| Commande | Effet |
| -------- | ----- |
| `omnitron cluster status` | Autorité confirmée, motif, fraîcheur du bail, époque et opérations cloisonnées par destinataire. Prend en charge `--json` |
| `omnitron cluster step-down` | Libérer le bail actuel en tant qu'administrateur |

Les opérations de cluster nécessitent `cluster.enabled: true` dans la
configuration du démon.

## Secrets (chiffrés au repos) {#secrets-encrypted-at-rest}

| Commande | Effet |
| -------- | ----- |
| `omnitron secret set <key>` | Enregistrer un secret via une saisie masquée dans le terminal ou sur l'entrée standard |
| `omnitron secret set <key> --stdin` | Saisie explicite sur l'entrée standard pour l'automatisation |
| `omnitron secret get <key>` | Lire un secret déchiffré |
| `omnitron secret list` | Lister toutes les clés (valeurs masquées) |
| `omnitron secret delete <key>` | Supprimer un secret |

Le démon stocke une enveloppe chiffrée dans son magasin d'état SQLite ;
l'ancien fichier `~/.omnitron/secrets.enc` sert uniquement de source de
migration historique. Un démon en cours d'exécution détient exclusivement
les écritures dans le coffre-fort. Une écriture RPC rejetée ne se rabat
jamais sur une modification directe de ses fichiers.

Omettez la valeur pour la saisir sans écho dans un terminal, ou
fournissez-la depuis une source sécurisée sur l'entrée standard.
L'entrée est limitée à 64 Kio ; un saut de ligne final LF ou CRLF est
supprimé. Les entrées vides ainsi que les sources conflictuelles entre
argument positionnel et `--stdin` sont refusés. Les valeurs
positionnelles restent prises en charge, mais émettent un avertissement
car l'historique du shell et les arguments des processus peuvent les
exposer. `secret get` affiche volontairement la valeur en clair ; ne
l'utilisez que lorsque cette sortie est souhaitée.

Conservez les références dans la configuration du projet, par exemple
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Les
références restreignent quelle application reçoit la valeur. Ne placez
jamais d'identifiants dans les fichiers sources, les bundles frontend ou
les arguments de commande. Le chiffrement au repos ne dispense pas de
protéger la phrase secrète du coffre-fort, les sauvegardes d'état et le
compte hôte.

Le déploiement distant envoie la configuration résolue et
l'environnement de migration via le canal SSH stdin de Xec, plutôt que
d'intégrer les identifiants dans les arguments de commande. Le bail de
déploiement existant continue de cloisonner ces opérations. La
configuration du nœud est matérialisée dans des fichiers privés (0600)
afin que les applications puissent redémarrer indépendamment du
contrôleur ; un administrateur de cet hôte peut la lire. La sortie des
migrations passe par le caviardeur de diagnostic commun, mais les
applications doivent néanmoins éviter d'afficher elles-mêmes des valeurs
secrètes. Les migrations échouées ou interrompues ne sont pas relancées
automatiquement : inspectez leur journal avant de décider de les exécuter
à nouveau.

## Déploiement {#deployment}

### Déploiement et restauration de stack {#stack-deployment-and-rollback}

Déployez une release compilée avec `omnitron stack start <project> <stack> --release <id>`.
Le retour à une release précédente suit exactement le même flux de
travail avec l'identifiant précédent validé. L'admission, les contrôles
de transfert applicables et la disponibilité restent exigés. Pour une
stack locale, consultez [Épingler une stack locale](./releases.md#pin-a-local-stack)
concernant la préparation, le basculement contrôlé et la restauration.

`omnitron deploy app` et `omnitron rollback` sont des commandes
conservées en tant que refus explicites : elles quittent avec un code
non nul sans modifier les applications. Leur ancien parcours par
application pouvait redémarrer le code courant, mais ne savait ni
installer une version demandée ni restaurer un artefact antérieur. Les
mutations RPC correspondantes refusent également l'opération avant toute
modification de la base de données ou des processus. L'acceptation d'un
libellé de stratégie dans un enregistrement historique n'implique aucun
déploiement progressif, bleu-vert ou canari.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Compile un artefact d'application sans l'expédier ni le démarrer. Pour
construire une release incluant les commits sources, les manifestes et
les contrôles, utilisez `omnitron release build`.

## Tor {#tor}

### `omnitron tor` {#omnitron-tor}

Affiche les adresses onion des services cachés Tor pour la stack en cours
d'exécution. Commande de premier niveau ; sans options.

## Infrastructure {#infrastructure}

Gère les conteneurs d'infrastructure (Postgres / Redis / MinIO /
personnalisés) provisionnés selon la configuration
`omnitronConfig.infrastructure` de chaque application.

| Commande | Effet |
| -------- | ----- |
| `omnitron infra up` | Provisionner et démarrer tous les services d'infrastructure |
| `omnitron infra down` | Supprimer les conteneurs détenus par la configuration autonome courante tout en conservant leurs volumes. L'ancienne option `--volumes` est rejetée. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Inspecter cet hôte, ou résoudre une stack enregistrée et afficher ses conteneurs locaux ou ses observations distantes par nœud. [Lire l'inventaire](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Afficher les journaux d'un ou de tous les services d'infrastructure |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Ouvrir le shell PostgreSQL de la stack locale ou exécuter une requête SQL ponctuelle. La commande renvoie le code de sortie du client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Ouvrir le shell Redis de la stack locale ou exécuter une commande Redis dans la base de données sélectionnée. |
| `omnitron infra migrate [app] [--dry-run]` | Dans un écosystème autonome, résoudre les applications sélectionnées vers les scripts de migration des paquets et exécuter chaque paquet une fois dans l'ordre des dépendances. Prévisualisez les paquets avec `--dry-run`. Un script en échec arrête la séquence et identifie son application. |
| `omnitron infra reset --yes` | Recréer les conteneurs détenus en réutilisant leurs volumes existants. |

Les mutations directes d'infrastructure nécessitent une installation
autonome. Pour les projets déclarant des stacks nommées, utilisez le cycle
de vie du projet et de la stack pour provisionner ou supprimer des
conteneurs. Un nœud enrôlé nécessite une admission via le protocole de
cycle de vie du cluster. Les opérations directes sur les conteneurs
vérifient la propriété et utilisent l'identifiant Docker observé avant
toute suppression.

## Pipelines (automatisation Xec) {#pipelines-xec-automation}

| Commande | Effet |
| -------- | ----- |
| `omnitron pipeline check <file>` | Valider hors ligne une définition JSON et son graphe de dépendances. |
| `omnitron pipeline list` | Lister tous les pipelines |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Créer une définition JSON ou remplacer sa révision examinée sans écraser les modifications concurrentes |
| `omnitron pipeline run <id> [--params-file <file>]` | Lire la révision courante et la soumettre pour exécution |
| `omnitron pipeline status <runId> [--json] [--output]` | Inspecter les étapes, les tentatives, le statut et éventuellement la sortie conservée |
| `omnitron pipeline cancel <runId>` | Demander l'annulation et attendre la fin de l'exécution détenue |

Toutes les méthodes RPC liées aux pipelines exigent le rôle `admin`. Les
paramètres sont des données, et non des substitutions de source. Les
exécutions échouées, annulées et interrompues produisent un code de
sortie non nul pour la commande de statut. Consultez [Automatisation Xec](./automation.md)
pour les définitions, les limites et le comportement de reprise.

## Sauvegardes {#backups}

| Commande | Effet |
| ------- | ------ |
| `omnitron backup create [database]` | Sauvegarder une base de données, ou chaque base de données de stack provisionnée localement sans argument |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Capturer le contenu objet actuel d'un bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Capturer l'identité onion d'un stack |
| `omnitron backup full` | Parcourir les bases de données de stack, les buckets MinIO déclarés, les clés Tor et l'état du démon sur cet hôte |
| `omnitron backup list` | Lister les sauvegardes avec leur identifiant, stack, cible et bucket |
| `omnitron backup restore <id>` | Restaurer vers l'origine enregistrée |
| `omnitron backup schedule <target> <cron>` | Planifier une base de données, `all` (toutes les bases de données) ou une passe `full` |
| `omnitron backup schedules` | Afficher les planifications configurées, leur dernier résultat et leur prochaine exécution |
| `omnitron backup unschedule <target>` | Supprimer une planification |

Pour omettre une base de données locale d'une passe récurrente `all` ou `full`, configurez une
[exclusion de base de données planifiée](./configuration.md#scheduled-database-exclusions)
sur le démon propriétaire de sa planification. `omnitron backup schedules` identifie
les bases de données disponibles uniquement pour une sauvegarde manuelle. Sa sortie JSON inclut les
`scheduledDatabaseExclusions` chargées ainsi que les `excludedDatabases` de chaque passe. Une commande manuelle
`omnitron backup create catalog/dev/cache` capture tout de même la base de données sélectionnée.

Utilisez le projet et le stack explicites pour les sauvegardes de ressources. L'infrastructure conservée
pendant que les processus d'écriture applicatifs sont arrêtés reste adressable. Le démon vérifie
la propriété du conteneur et utilise son ID immuable. L'index des archives enregistre le
projet, le stack et le bucket ; une restauration refuse une origine indisponible au lieu de
choisir un autre stack. Les archives héritées sans métadonnées d'origine nécessitent exactement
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

Une passe `full` rapporte chaque cible indépendamment, y compris les inventaires de buckets non
déclarés et les échecs. Elle couvre les ressources provisionnées sur le démon récepteur ;
elle ne contacte pas automatiquement les démons distants. L'inventaire des buckets MinIO provient
des `buckets` déclarés du stack. Une capture d'artefact explicite peut nommer un autre
bucket sur ce même service provisionné.

Le contenu des objets transite en flux continu via le pipeline de sauvegarde partagé avec une concurrence bornée.
Chaque opération possède un répertoire d'identifiants privé ; les identifiants n'apparaissent pas dans
les arguments de commande sur l'hôte. Un instantané n'est publié qu'après le transfert et la validation
de l'archive. Les modifications d'inventaire pendant la copie, les noms d'objets non pris en charge et les noms
qui entrent en collision sur un système de fichiers portable provoquent un échec explicite.

Ces archives d'objets conservent les octets actuels, mais pas l'historique des versions S3, les politiques,
les métadonnées d'objets ni les balises. Une passe complète ne constitue pas un instantané atomique entre les services.
Mettez les processus d'écriture au repos lorsque la cohérence applicative est requise. La restauration écrase les
clés archivées, laisse les autres clés intactes et nécessite un bucket existant. Si la restauration
est interrompue, réconciliez la destination avant de relancer les processus d'écriture.

Les dumps de base de données utilisent un fichier de transit privé et une échéance unique pour le processus local,
la compression, les écritures de fichiers et la publication. Le budget de transfert de base de données par défaut est de
30 minutes par dump ou restauration. Configurez-le sur chaque démon, comme décrit dans la
[politique de sauvegarde des bases de données](./configuration.md#database-backup-policy). La destination
est créée de manière exclusive ; un fichier existant n'est jamais écrasé. Le contenu du fichier et
le répertoire parent sont synchronisés avant qu'une publication réussie ne soit acquittée. Si la publication
ou l'indexation ne peut pas être confirmée, une destination complète est conservée et l'erreur
indique le fichier ainsi que l'incertitude. Inspectez ce chemin et l'index des sauvegardes avant de
répéter l'opération.

Les enregistrements historiques `.meta.json` ne sont supprimés qu'après que l'index SQLite a durablement
confirmé la même identité et les mêmes métadonnées. Une erreur de base de données, un enregistrement conflictuel ou
un échec de suppression de fichier conserve la source pour une tentative ultérieure. Cela protège l'index ;
cela ne vérifie pas qu'une archive peut restaurer les données de son application.

Les requêtes en échec, les captures partielles et les passes de capture vides renvoient un code de sortie CLI
non nul. Les mutations de restauration et de planification nécessitent un acquittement positif.
Les commandes de lecture distinguent les données de diagnostic manquantes d'un index vide et affichent
toujours les stacks non couverts lorsqu'aucune sauvegarde ni planification n'existe. Une passe
planifiée précédemment en échec reste affichée comme un avertissement dans une requête de statut par ailleurs réussie.

`omnitron backup schedules` indique le budget effectif de transfert de base de données à côté
des planifications et de leurs derniers résultats ; `--json` renvoie les mêmes données de diagnostic.
Un budget expiré constitue une opération en échec, jamais une sauvegarde partielle réussie.
Les restaurations PostgreSQL ignorent les fichiers de démarrage `psql` personnels et s'arrêtent à la première erreur
SQL. Ni une erreur SQL ni un dépassement de délai n'annule les instructions déjà appliquées à
la cible : la restauration ne s'effectue pas en une seule transaction. Maintenez les processus d'écriture arrêtés et
inspectez la destination avant de décider de restaurer à nouveau ou de récupérer les données
autrement.

La fin d'un client Docker local ne prouve pas que sa commande dans le conteneur s'est
arrêtée. Le pipeline signale un nettoyage non résolu au lieu de prétendre que l'exécution est terminée.
Le budget de base de données s'applique à chaque dump ou restauration PostgreSQL sur ce démon ;
les transferts S3 et les archives Tor disposent de limites distinctes. Les surcharges par base de données et
la vérification de l'arrêt d'une exécution dans le conteneur ne sont pas implémentées.

### Inspecter et réconcilier une opération {#backup-operation-recovery}

**Disponible à partir d'Omnitron 0.4.13.** Ces commandes exposent le contrat
d'opération `OmnitronBackups` existant. Elles utilisent les mêmes reçus que le contrôleur ;
il n'existe pas de registre de tâches CLI distinct.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` liste les tentatives de sauvegarde et de restauration non terminées. Avec un UUID complet, elle
lit cette tentative, y compris son historique terminal. L'inspection est en lecture seule.
L'annulation et la réconciliation nécessitent un administrateur ainsi que la révision exacte
qui a été inspectée. Une révision obsolète échoue sans récupérer une révision plus récente ni
répéter l'action.

`reconcile` observe la même exécution ; elle ne répète jamais un dump ou une restauration.
`cancel` demande au propriétaire d'arrêter cette tentative et attend sa confirmation bornée.
Une réconciliation réussie peut renvoyer une sauvegarde **en échec** : cela signifie que l'arrêt de son
exécution a été confirmé, et non qu'une archive a été créée. Un résultat non terminé ou inconnu
renvoie un code de sortie non nul et `BACKUP_OUTCOME_UNCONFIRMED`, avec le reçu complet
dans l'erreur JSON. Une tentative non examinée conserve sa réservation sur la ressource. Aucune des deux commandes ne promeut
une archive incomplète ni n'invente un ID de conteneur lorsque sa création n'a pas été acquittée.

Dans un backend compilé avec `982499fb`, un transfert de base de données expiré porte le
code `BACKUP_DEADLINE_EXCEEDED`. Lisez son `state` avant d'agir. Un reçu `failed`
confirme que l'exécution est terminée. Un reçu `unknown` signifie que l'échéance est
dépassée et que l'exécution nécessite encore une réconciliation. L'UUID de l'opération relie le
reçu au diagnostic du démon contenant la phase de transfert et la taille en octets
de l'archive. Sur les versions antérieures, consultez la passe planifiée correspondante ou l'erreur du démon
lorsqu'un reçu ne signale que `BACKUP_FAILED`.

### Examiner une sauvegarde inconnue {#backup-unknown-review}

**Disponible à partir d'Omnitron 0.4.13.** Lorsque la réconciliation de l'exécuteur ne parvient pas à établir le
résultat d'une sauvegarde de base de données, un administrateur peut utiliser `omnitron backup acknowledge`
pour autoriser une nouvelle sauvegarde sans affirmer que l'ancienne a réussi, échoué ou s'est arrêtée :

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

La commande enregistre l'acteur authentifié, la raison, l'horodatage et la révision
examinée dans le reçu d'origine. Son état reste `unknown` ; il n'existe ni preuve
d'achèvement ni archive certifiée. Les archives existantes et les fichiers de transit non résolus
restent intacts. L'ancien ID d'opération ne peut plus être exécuté. Un **nouvel** ID de sauvegarde peut
réserver la base de données, tandis que la restauration et les autres effets sur cette ressource restent bloqués
jusqu'à ce que la réconciliation native confirme que l'ancienne exécution est arrêtée ou absente.
Le contrôleur refuse l'examen tant qu'il possède encore la tentative ou qu'il prépare un
transfert d'exécution. `backup operations` continue d'afficher les tentatives inconnues examinées.

Un code de sortie zéro confirme uniquement que l'examen a été validé. Après une réponse
interrompue, inspectez le reçu d'origine au lieu de répéter la décision avec une
révision plus récente. L'annulation et la réconciliation conservent leurs propres vérifications de résultat.

Pour un contrôleur antérieur à ce RPC, `--offline` utilise le même journal d'opérations.
Il exige que tous les services gérés soient arrêtés via le cycle de vie normal, un arrêt
propre du propriétaire enregistré accompagné d'une preuve de processus native, ainsi qu'un runtime sélectionné
prenant en charge l'examen des sauvegardes. La commande n'arrête **pas** les services elle-même. Préparez
la fenêtre de maintenance et le retour arrière avant d'emprunter cette voie ; la commande en ligne normale
ne nécessite aucun arrêt sur un contrôleur compatible.

Une fois un examen enregistré, la sélection du runtime, le remplacement du backend et la récupération
refusent tout contrôleur qui ne peut pas préserver son historique et sa restriction de restauration.
Le retour arrière doit conserver un backend compatible, même si les versions applicatives ou le
propriétaire d'exécution reviennent à leurs versions précédentes. Il s'agit d'une décision d'admission,
et non d'une réparation du reçu d'exécution manquant.

Les planifications persistent entre les redémarrages du démon ; elles ne s'exécutent pas lorsque le démon est arrêté.
Une capture active, une restauration ou une rétention planifiée bloque le transfert du backend. La préparation
met en pause l'admission des planifications, et un transfert abandonné réarme les planifications persistées.

Omnitron 0.4.9 isole également les opérations explicites `OmnitronBackups.deleteBackup`.
La suppression d'archive est asynchrone, de sorte que l'effacement de fichiers volumineux n'interrompt pas
les RPC ni les battements de cœur. La restauration et la suppression d'une même archive sont sérialisées ; les archives
indépendantes restent indépendantes. Une suppression n'est acquittée qu'une fois ses fichiers et
son entrée d'index supprimés. En cas d'échec, inspectez l'ID signalé avant de réessayer :
les fichiers peuvent déjà être absents tandis que l'index conserve un nettoyage non terminé.
Le listage n'achève jamais cette suppression implicitement.

## Kubernetes {#kubernetes}

| Commande | Effet |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Lister les pods Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Mettre à l'échelle un déploiement |

## Nœuds (machines d'infrastructure) {#nodes-infrastructure-machines}

Enregistrez des machines physiques ou virtuelles pour les opérations sur la flotte et
les déploiements distants. À la différence des `remote daemons`, les nœuds sont des cibles SSH
qui peuvent exécuter ou non un démon.

| Commande | Effet |
| ------- | ------ |
| `omnitron node list` (alias `ls`) | Nœuds enregistrés et dernière connectivité observée. `--json` renvoie les identifiants complets dans `data.nodes`. |
| `omnitron node add ...` | Enregistre un nœud (voir les options ci-dessous) |
| `omnitron node update <id> ...` | Met à jour un nœud |
| `omnitron node remove <id>` (alias `rm`) | Supprime un nœud |
| `omnitron node check [id]` | Vérification de connectivité (tous les nœuds si omis) |
| `omnitron node ssh-keys` | Liste les clés SSH disponibles depuis `~/.ssh/` |
| `omnitron node reconcile <node>` | Inspecte les métriques historiques non vérifiées ; réservé aux administrateurs |
| `omnitron node alert-drill <node> [--reconnect]` | Met en file d'attente et vérifie un [incident de test marqué](./observability.md#alert-drill) depuis un worker enregistré. Nécessite un administrateur. |

Utilisez `omnitron --json node list` pour l'automatisation de flotte. Chaque nœud inclut son identifiant complet, ses points de terminaison, son runtime, ses étiquettes et son statut le plus récent. Un statut nul signifie que le contrôleur ne dispose pas encore d'observation. La même commande fonctionne avec les contrôleurs plus anciens.

Pour l'authentification par clé SSH, le registre des nœuds conserve une référence de fichier ou une clé privée chiffrée. La lecture ou la modification d'un nœud affiche **Keep stored key** pour une clé intégrée. La modification de l'hôte, du port ou du compte SSH d'un nœud nécessite un choix explicite d'identifiant. Les clés intégrées existantes sont déplacées vers le coffre-fort lors du démarrage. Si le coffre-fort est indisponible, l'identifiant d'origine est conservé pour la récupération et le contrôleur signale la migration en attente.

`node reconcile` est en lecture seule, sauf si `--restore` est fourni. Elle compare les échantillons sources conservés
avec PostgreSQL à l'aide de l'horodatage d'origine, de la valeur et des étiquettes normalisées.
Les échantillons correspondants sont réutilisés ; les échantillons manquants sont restaurés via la transaction de stockage durable de Titan.
La source n'accepte la preuve qu'après cette validation.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` vaut `1` par défaut et accepte `1..2000` ; une page contient au maximum 256 entrées
et 2 MiB. La sortie JSON inclut les compteurs, les lignes sources non résolues et un objet `continuation`.
Reprenez ses valeurs `after`, `through` et `epoch` à l'aide de `--after`, `--through` et
`--epoch`. Après un échec d'accusé de réception, réessayez avec le même curseur. Répéter une
réparation terminée ne génère aucun nouvel échantillon.

La source doit prendre en charge le protocole de réconciliation. Un nœud plus ancien sans
entrées non vérifiées répond par une opération nulle. Pour un nœud plus ancien présentant des lacunes, préparez une
mise à jour compatible ou un worker de maintenance examiné ; la commande n'exécute pas silencieusement
de code SSH. Voir [réconciliation historique](./cluster.md#reconcile-historical-metric-receipts).

### Options de `omnitron node add` {#omnitron-node-add-flags}

| Option | Obligatoire | Valeur par défaut |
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

Avec `--ssh-secret-stdin`, un terminal interactif affiche une invite masquée : **Entrée**
soumet le mot de passe ou la phrase secrète de la clé, et **Ctrl+C** annule sans modifier le nœud.
Un tube est lu jusqu'à EOF ; un dernier LF/CRLF est supprimé, tandis que les espaces sont conservés.
L'entrée est limitée à 64 KiB. Les secrets ne sont jamais passés en arguments de ligne de commande.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Avec `node update`, le secret appartient à la méthode d'authentification enregistrée du nœud, à moins que
`--ssh-auth` ne la modifie explicitement. Ainsi, un nœud existant authentifié par clé reçoit une phrase secrète de clé
sans avoir à répéter `--ssh-auth key`.

## Webapp (interface Console) {#webapp-console-ui}

| Commande | Effet |
| ------- | ------ |
| `omnitron webapp build` | Compile le bundle React + Vite |
| `omnitron webapp start [-f]` | Démarre la Console et active le démarrage automatique ; `-f, --force` remplace explicitement le conteneur appartenant à cette instance |
| `omnitron webapp stop` | Arrête la Console de cette instance et désactive le démarrage automatique |
| `omnitron webapp status` | Lit l'état du conteneur et l'adresse publiée |
| `omnitron webapp open` | Ouvre la Console, en la démarrant temporairement si nécessaire sans modifier le démarrage automatique |

Omnitron 0.4.13 fournit un cycle de vie unique de la Console pour la CLI et le démon. Le démarrage utilise
le socket d'administration local du démon serveur ainsi que ses ports configurés et sa politique
de publication. Les commandes status et stop inspectent Docker indépendamment, de sorte qu'un backend
défaillant n'empêche pas d'arrêter sa Console. Une mise à jour du runtime examinée et active
réserve les modifications de la Console jusqu'à ce que son reçu atteigne un état terminal.
Ces opérations locales de cycle de vie utilisent le verrouillage natif macOS/Linux.

Les cinq commandes prennent en charge l'option globale `--json`. La sortie de build inclut `distPath` et
`durationMs` ; la sortie du sous-processus de compilation est capturée. Le démarrage indique les valeurs observées
`running`, `healthy`, `port`, `url` et `autoStart` ; l'arrêt indique `stopped` et
`autoStart`. Une valeur `autoStart` nulle signifie qu'aucune configuration de démon enregistrée n'existait à
mettre à jour. La commande d'ouverture attend le lanceur de navigateur du système et indique `browserOpened`
ainsi que si elle a démarré la Console au préalable.

Les erreurs de cycle de vie distinguent `outcome: "not-started"` (par exemple, le démon
est absent), `"unknown"` (l'opération sur le conteneur a échoué et peut avoir effectué des modifications
partielles) et `"applied"` (l'action sur la Console s'est terminée, mais une étape ultérieure,
telle que l'ouverture du navigateur système, a échoué). Un résultat appliqué
n'est pas un retour arrière. Inspectez `omnitron --json webapp status` avant de réessayer.


## Base de connaissances (MCP) {#knowledge-base-mcp}

| Commande | Effet |
| ------- | ------ |
| `omnitron kb mcp` | Démarre le serveur stdio MCP pour les assistants IA |
| `omnitron kb index [--full] [--watch]` | Réindexe la base de connaissances |
| `omnitron kb status` | État de santé et statistiques de l'index KB |
| `omnitron kb query <question>` | Teste une requête sur la KB |

## Codes de sortie {#exit-codes}

| Code | Signification |
| ---- | ------- |
| `0`  | Succès |
| `1`  | Échec général (erreur RPC, erreur de configuration, etc.) |
| `2`  | Démon inaccessible |
| `3`  | Échec d'autorisation |

Combiné à la sortie `--json`, cela suffit pour piloter n'importe quel pipeline CI ou
d'agent.

## Astuces {#tips}

- **`omnitron --json status | jq ...`** — redirigez vers jq pour toute
  vérification scriptable.
- **`omnitron logs my-app -f --grep error`** — suivi ciblé sur un
  motif fréquent.
- **`omnitron exec my-app users findById '"u_42"'`** — notez la
  chaîne JSON entre guillemets pour l'argument.
- **`omnitron status` avant `up`** — vérifier ce qui est déjà en cours
  d'exécution évite un double démarrage accidentel.
- **`omnitron --json`** dans les workflows d'agents — n'analysez jamais la
  sortie stylisée ; elle n'est pas stable.

## Versions {#releases}

`omnitron release` compile et vérifie les artefacts à partir des commits du projet et du runtime.
Voir [Versions et vérification](./releases.md) pour les commandes de compilation, d'attestation,
de transfert vers le magasin d'artefacts et de rétention.

Utilisez `omnitron release status <project>` pour voir les états actuels des stacks, l'accessibilité
des nœuds et les nombres d'applications à côté de leurs derniers déploiements enregistrés.
`--json` transporte les mêmes preuves. Le code de sortie `2` signale une réponse incomplète,
y compris une identité de version actuelle non signalée ; il ne doit pas être interprété comme
« rien de déployé ». `release list` et `show` décrivent les artefacts du contrôleur
et l'historique d'audit, et non l'assurance que ces artefacts sont actuellement en cours d'exécution.

`omnitron release status <project> --inspect-installed` ajoute une inspection explicite en lecture seule
des archives conservées de chaque stack, du bootstrap et du build de framework signalé.
Elle ne redémarre pas les applications et ne modifie pas leurs preuves de lancement. Le SHA-256 et le nombre
d'octets de l'archive identifient chaque version correspondante du catalogue ; les modifications,
les correspondances ambiguës et les backends de nœuds indisponibles restent visibles. Le JSON conserve ces
résultats dans `installed`, séparés des reçus de lancement vérifiés et de l'historique d'audit.
Un bootstrap correspondant est une vérification partielle, pas une preuve de tout le code installé ou chargé.
L'opération est disponible pour les lecteurs et encadrée par des limites de nœud, d'archive et de temps.

## Commandes opérationnelles supplémentaires {#additional-operational-commands}

| Commande | Comportement et options importantes |
| --- | --- |
| `omnitron stack account <project> <stack>` | Exécute l'outil de compte du projet sur un stack distant. `--username` crée un compte et enregistre son mot de passe généré dans le coffre-fort ; `--show` et `--census` l'inspectent. `--remove` nécessite l'identifiant du compte. Le projet fournit son modèle de rôles et l'implémentation de l'outil. |
| `omnitron stack maintenance <project> <stack> [action]` | Lit le verrou de maintenance de la passerelle par défaut. `on --minutes 15` définit un verrou borné ; `off` le libère. |
| `omnitron remote restart <alias> <app>` | Redémarre l'application nommée sur un démon distant enregistré. |
| `omnitron fleet rollout import <runtimes...>` | Admet des builds Linux scellés sous le compte du contrôleur. Les importations identiques réutilisent l'entrée immuable du catalogue. |
| `omnitron fleet rollout builds` | Liste les commits du catalogue, architectures, versions de Node et empreintes. Prend en charge `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Enregistre un lot et démarre la qualification. `--stage` distribue les builds du catalogue correspondants. `--apply` soumet le plan après qualification de chaque nœud. `--wait` suit la qualification ou l'activation. Utilisez `--request-id <uuid>` pour une soumission idempotente. |
| `omnitron fleet rollout apply <id>` | Démarre la mise à jour gérée du backend examinée dans l'ordre planifié. |
| `omnitron fleet rollout status [id]` | Lit le plan enregistré et le résultat de chaque serveur. Utilisez `--wait` pour le suivre. |
| `omnitron fleet rollout reconcile <id>` | Vérifie un résultat incertain par rapport aux preuves actuelles du nœud. |
| `omnitron fleet upgrade [nodes...]` | Compile et installe Omnitron sur les nœuds enregistrés. Commencez par `--dry-run` ; `--keep` contrôle les versions conservées. Une arborescence de travail modifiée nécessite `--allow-dirty`. |
| `omnitron secret generate <key>` | Génère un secret dans le coffre-fort sans afficher sa valeur. `--bytes` accepte 16–1024, 32 par défaut ; `--encoding` accepte base64, base64url ou hex. |
| `omnitron secret copy <from> <to>` | Copie une valeur entre clés du coffre-fort sans l'afficher. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Génère un couple mot de passe RPC et valeur d'authentification bitcoind. Nécessite `--user-key` et `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Inspecte les services de l'hôte distant sans les modifier. Sélecteurs répétables facultatifs : `--unit`, `--path`, `--snap`, `--config`. Les clés de configuration d'identifiants sont refusées. |
| `omnitron audit` | Liste les modifications du plan de contrôle, de la plus récente à la plus ancienne. Filtrez avec `--action`, `--resource`, `--actor` et `--before`. Poursuivez une page avec `--before-id <entry-id>` ; ne combinez pas les deux options de curseur. `--limit` accepte 1–500, 50 par défaut. |

Les modes de nettoyage de compte appartiennent à l'outil du projet : `--leftovers` effectue un
recensement, `--leftovers rehearse` prévisualise la suppression dans des transactions annulées,
et `--leftovers apply` demande une suppression validée. Inspectez le recensement et
la politique du projet avant d'appliquer le nettoyage.

Les reçus de plan de flotte exposent le champ `backupOperations` de chaque cible. La CLI et la Console
affichent leurs identifiants, révisions et ressources avant d'appliquer le plan. Les archives terminées
restent disponibles. Une tentative terminée ne nécessite aucune annulation ; les tentatives actives modifiées ou
nouvelles exigent un nouvel examen. Le retour arrière automatique n'est pas autorisé
à annuler les sauvegardes démarrées après la planification.

## Récupération de flotte et ingress hôte {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` demande au nœud sélectionné de récupérer
l'activation d'un bundle à partir de son reçu. Utilisez le reçu produit par l'opération
concernée ; la récupération n'est ni une nouvelle publication ni une commande permettant de déployer des fichiers arbitraires.

`omnitron infra ingress` gère l'ingress appartenant à l'hôte indépendamment des piles
applicatives. `status` lit la génération configurée et la génération observée ; `recover` récupère une
publication interrompue. Les opérations pilotées par manifeste utilisent la génération attendue
pour les vérifications compare-and-swap, afin qu'un plan obsolète ne puisse pas écraser un état propriétaire plus récent.
Consultez `omnitron infra ingress --help` pour connaître les opérations disponibles et fournissez
le manifeste JSON appartenant à l'hôte et au propriétaire visés.

Pour une fenêtre de maintenance contrôlée, conservez les domaines, la configuration TLS et
les ports réservés du propriétaire, et utilisez `[{ "path": "/", "deny": 503 }]` pour les emplacements de chaque route.
Validez et appliquez avant de modifier ses services ou ses montages statiques. HTTPS renvoie
`503`, `Retry-After: 60` et `Cache-Control: no-store` ; les autres propriétaires conservent leurs
routes. Conservez la génération précédente ainsi que la révision du propriétaire en maintenance pour
`infra ingress restore`. N'ouvrez le trafic qu'une fois que les vérifications privées de disponibilité ont réussi.
La restauration de l'ingress modifie le routage, et non les processus ou les données de l'application. La maintenance
persiste d'un redémarrage du daemon à l'autre jusqu'à une publication ou une restauration explicite.

## Accès à Console et SSH interactif {#console-access-and-interactive-ssh}

`omnitron access` et `omnitron terminal` utilisent les mêmes services et la même politique que Console.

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

Consultez [Accès à Console](./access.md) pour la saisie des mots de passe, la pagination des comptes et les changements de rôle atomiques. Consultez [Espace de travail SSH](./terminal.md) pour les empreintes d'hôte vérifiées de manière indépendante, la propriété des sessions et la déconnexion par `Ctrl+]`.

| Commande | Résultat |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Signe l'enrôlement vérifié sur l'hôte de mise en service hors ligne. Fournissez `--key-file` et `--output` pour écrire l'enrôlement public signé. [Récupération du propriétaire](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Permissions RPC effectives issues du daemon en cours d'exécution |
| `omnitron access users` | Annuaire de comptes sécurisé, avec curseur de continuation |
| `omnitron access create` | Crée un compte avec un mot de passe lu depuis une invite masquée ou stdin |
| `omnitron access role` | Changement de rôle compare-and-swap et révocation de session |
| `omnitron access revoke` | Révoque les sessions d'un compte |
| `omnitron node ssh-key` | Inspecte ou approuve explicitement l'empreinte d'un hôte |
| `omnitron node ssh` | Shell interactif via Xec |
| `omnitron terminal list` | Liste les sessions appartenant à cet appelant |
| `omnitron terminal close` | Ferme un terminal détenu |

## Espace de travail de fichiers {#file-workspace}

`omnitron files` partage le service de fichiers audité de Console. Les commandes incluent `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` et `upload-abort`. Toutes prennent en charge `--json` ; les mutations vérifiées utilisent une option `--version` observée. Pour un répertoire, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` choisit explicitement un fichier d'archive ou un dossier restauré ; `archive-formats --node <source> --to-node <destination>` sonde la paire de nœuds. Consultez [Espace de travail de fichiers](./files.md) pour les options, les exemples, la propriété, les limites et la récupération.

Le JSON d'arrêt et de statut de pile inclut un champ durable `stopOperation` avec confirmation par nœud.
Une réponse perdue n'est pas confirmée, et la CLI se termine en échec tant que chaque nœud requis
n'a pas accusé réception de l'arrêt. Consultez [arrêts de pile confirmés](./projects.md#confirmed-stack-stops)
pour les nouvelles tentatives, les liaisons d'allocation existantes et les prérequis de mise à niveau.

## Voir aussi {#see-also}

- [Architecture](./architecture.md) — ce que fait chaque composant
- [Daemon](./daemon.md) — ce que font réellement `up` / `down`
- [Référence des services](./services-reference.md) — la surface RPC ciblée par chaque commande CLI
- [Console](./console.md) — l'équivalent en interface graphique
